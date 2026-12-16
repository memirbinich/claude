'use strict';
const { db } = require('./db');
const { nowLocal, toMin, toHHMM, dayKey, addDays } = require('./time');

/** Active staff of a shop, in display order. An empty list means the shop works without staff. */
function activeStaff(bizId) {
  return db.prepare('SELECT id, name, title FROM staff WHERE business_id = ? AND active = 1 ORDER BY sort, id').all(bizId);
}

const overlaps = (a, s, e) => a.start_min < e && a.end_min > s;
/** Highest number of the given bookings running at the same time inside [s,e). */
function peak(list, s, e) {
  let p = 0;
  for (let m = s; m < e; m += 5) p = Math.max(p, list.filter((a) => a.start_min <= m && a.end_min > m).length);
  return p;
}

function dayData(biz, date) {
  return {
    appts: db.prepare("SELECT start_min, end_min, staff_id FROM appointments WHERE business_id = ? AND date = ? AND status != 'cancelled'").all(biz.id, date),
    blocks: db.prepare('SELECT start_min, end_min, staff_id FROM blocks WHERE business_id = ? AND date = ?').all(biz.id, date),
  };
}

/**
 * Who can take [s,e) on this day. Returns { status, free } where free is the list of staff ids
 * that could take it (empty in shops without staff).
 * Bookings without an usta (older or walk-ins) still use a chair, so they reduce how many ustas are left.
 */
function judge(biz, staff, data, s, e, staffId) {
  const { appts, blocks } = data;
  if (blocks.some((b) => b.staff_id == null && overlaps(b, s, e))) return { status: 'closed', free: [] };
  const clashing = appts.filter((a) => overlaps(a, s, e));

  if (!staff.length) { // shop without staff: the old "capacity" rule
    return { status: peak(clashing, s, e) >= (biz.capacity || 1) ? 'busy' : 'available', free: [] };
  }
  const working = staff.filter((p) => !blocks.some((b) => b.staff_id === p.id && overlaps(b, s, e)));
  if (!working.length || (staffId && !working.some((p) => p.id === staffId))) return { status: 'closed', free: [] };
  const idle = working.filter((p) => !clashing.some((a) => a.staff_id === p.id));
  const spare = idle.length - peak(clashing.filter((a) => a.staff_id == null), s, e);
  const wanted = staffId ? idle.filter((p) => p.id === staffId) : idle;
  if (spare <= 0 || !wanted.length) return { status: 'busy', free: [] };
  return { status: 'available', free: wanted.map((p) => p.id) };
}

/**
 * Build the slot grid for one day, for one usta (staffId) or for "any usta" (null).
 * status: 'available' | 'busy' (Dolu) | 'closed' (Kapalı / blocked) | 'past'
 */
function slotsFor(biz, date, duration, now = nowLocal(), staffId = null) {
  const hours = JSON.parse(biz.hours_json)[dayKey(date)];
  if (!hours || !hours.isOpen) return { open: false, slots: [] };

  const open = toMin(hours.start);
  const close = toMin(hours.end);
  const step = biz.slot_interval || 30;
  const staff = activeStaff(biz.id);
  const data = dayData(biz, date);
  const slots = [];
  for (let s = open; s + step <= close; s += step) {
    const e = s + duration;
    let status;
    if (date < now.date || (date === now.date && s < now.minutes + (biz.min_notice || 0))) status = 'past';
    else if (e > close) status = 'closed';
    else status = judge(biz, staff, data, s, e, staffId).status;
    slots.push({ time: toHHMM(s), status });
  }
  return { open: true, start: hours.start, end: hours.end, slots };
}

function firstAvailable(biz, duration, staffId = null) {
  const now = nowLocal();
  for (let i = 0; i < (biz.booking_days || 14); i++) {
    const date = addDays(now.date, i);
    const day = slotsFor(biz, date, duration, now, staffId);
    const hit = day.slots.find((s) => s.status === 'available');
    if (hit) return { date, time: hit.time };
  }
  return null;
}

/** True when [startMin, startMin+duration) can still be booked (for that usta, if given). */
function isBookable(biz, date, startMin, duration, staffId = null) {
  const day = slotsFor(biz, date, duration, nowLocal(), staffId);
  const slot = day.slots.find((s) => toMin(s.time) === startMin);
  return Boolean(slot && slot.status === 'available');
}

/**
 * The usta who takes a booking: the one asked for if free, otherwise (for "any") the free usta
 * with the fewest bookings that day, so work is shared out.
 * null: shop has no staff. undefined: nobody is free.
 */
function assignStaff(biz, date, startMin, duration, staffId = null) {
  const staff = activeStaff(biz.id);
  if (!staff.length) return null;
  const data = dayData(biz, date);
  const { free } = judge(biz, staff, data, startMin, startMin + duration, staffId);
  if (!free.length) return undefined;
  const load = (id) => data.appts.filter((a) => a.staff_id === id).length;
  return free.sort((a, b) => load(a) - load(b))[0];
}

module.exports = { slotsFor, firstAvailable, isBookable, assignStaff, activeStaff };
