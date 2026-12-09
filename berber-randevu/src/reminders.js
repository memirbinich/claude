'use strict';
// Reminder e-mails: one the day before (~24 h) and one shortly before (~2 h) each appointment.
const { db } = require('./db');
const mail = require('./mail');
const { nowLocal } = require('./time');

const DAY = 24 * 60;
const SOON = 120;

/** Minutes from `from` ({date, minutes}) to local `date` + `minutes`. */
function minutesBetween(from, date, minutes) {
  const days = Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(from.date + 'T00:00:00Z')) / 864e5);
  return days * DAY + minutes - from.minutes;
}

/**
 * Sends due reminders and returns how many were sent.
 * - day:  appointment starts within 24 h (but more than 3 h away) and was booked at least 24 h ahead
 * - soon: appointment starts within 2 h and was booked at least 3 h ahead
 * A flag is set before sending so a crash can never cause duplicate mails.
 */
async function sendDueReminders(now = nowLocal()) {
  const rows = db.prepare(`
    SELECT a.*, b.reminders FROM appointments a JOIN businesses b ON b.id = a.business_id
    WHERE a.status = 'confirmed' AND a.email != '' AND a.anonymized = 0 AND b.reminders = 1
      AND (a.reminded_day = 0 OR a.reminded_soon = 0) AND a.date BETWEEN ? AND date(?, '+2 day')`).all(now.date, now.date);
  const bizCache = new Map();
  const biz = (id) => bizCache.get(id) || bizCache.set(id, db.prepare('SELECT * FROM businesses WHERE id = ?').get(id)).get(id);
  let sent = 0;
  for (const a of rows) {
    const until = minutesBetween(now, a.date, a.start_min);
    if (until <= 0) continue;
    const booked = nowLocal(new Date(a.created_at.replace(' ', 'T') + 'Z'));
    const leadTime = minutesBetween(booked, a.date, a.start_min);
    if (!a.reminded_soon && until <= SOON) {
      db.prepare('UPDATE appointments SET reminded_soon = 1, reminded_day = 1 WHERE id = ?').run(a.id);
      if (leadTime >= 180) { await mail.reminder(biz(a.business_id), a, 'soon'); sent++; }
    } else if (!a.reminded_day && until <= DAY && until > 180) {
      db.prepare('UPDATE appointments SET reminded_day = 1 WHERE id = ?').run(a.id);
      if (leadTime >= DAY) { await mail.reminder(biz(a.business_id), a, 'day'); sent++; }
    }
  }
  return sent;
}

module.exports = { sendDueReminders, minutesBetween };
