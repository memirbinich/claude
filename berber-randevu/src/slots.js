'use strict';
const { db } = require('./db');
const { nowLocal, toMin, toHHMM, dayKey, addDays } = require('./time');

/**
 * Build the slot grid for one day.
 * status: 'available' | 'busy' (Dolu) | 'closed' (Kapalı / blocked) | 'past'
 */
function slotsFor(biz, date, duration, now = nowLocal()) {
  const hours = JSON.parse(biz.hours_json)[dayKey(date)];
  if (!hours || !hours.isOpen) return { open: false, slots: [] };

  const open = toMin(hours.start);
  const close = toMin(hours.end);
  const step = biz.slot_interval || 30;
  const appts = db.prepare(
    "SELECT start_min, end_min FROM appointments WHERE business_id = ? AND date = ? AND status != 'cancelled'"
  ).all(biz.id, date);
  const blocks = db.prepare('SELECT start_min, end_min FROM blocks WHERE business_id = ? AND date = ?').all(biz.id, date);

  const overlaps = (a, s, e) => a.start_min < e && a.end_min > s;
  const slots = [];
  for (let s = open; s + step <= close; s += step) {
    const e = s + duration;
    let status = 'available';
    if (date < now.date || (date === now.date && s < now.minutes + (biz.min_notice || 0))) status = 'past';
    else if (e > close || blocks.some((b) => overlaps(b, s, e))) status = 'closed';
    else {
      // Busy when any minute of [s,e) already has `capacity` overlapping bookings.
      const clashing = appts.filter((a) => overlaps(a, s, e));
      let peak = 0;
      for (let m = s; m < e; m += 5) peak = Math.max(peak, clashing.filter((a) => a.start_min <= m && a.end_min > m).length);
      if (peak >= (biz.capacity || 1)) status = 'busy';
    }
    slots.push({ time: toHHMM(s), status });
  }
  return { open: true, start: hours.start, end: hours.end, slots };
}

function firstAvailable(biz, duration) {
  const now = nowLocal();
  for (let i = 0; i < (biz.booking_days || 14); i++) {
    const date = addDays(now.date, i);
    const day = slotsFor(biz, date, duration, now);
    const hit = day.slots.find((s) => s.status === 'available');
    if (hit) return { date, time: hit.time };
  }
  return null;
}

/** True when [startMin, startMin+duration) can still be booked. */
function isBookable(biz, date, startMin, duration) {
  const day = slotsFor(biz, date, duration);
  const slot = day.slots.find((s) => toMin(s.time) === startMin);
  return Boolean(slot && slot.status === 'available');
}

module.exports = { slotsFor, firstAvailable, isBookable };
