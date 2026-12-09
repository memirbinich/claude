'use strict';
// KVKK helpers: retention-based anonymisation and per-customer erasure / export.
const { db, tx } = require('./db');
const { nowLocal, addDays } = require('./time');

const ANON = { name: 'Anonim', phone: '-', email: '', notes: '' };
const maskName = (n) => String(n).split(/\s+/).filter(Boolean).map((w) => w[0] + '***').join(' ') || 'Anonim';

function anonymiseRows(rows) {
  const upd = db.prepare('UPDATE appointments SET name = ?, phone = ?, email = ?, notes = ?, anonymized = 1 WHERE id = ?');
  const rev = db.prepare('UPDATE reviews SET customer_name = ? WHERE appointment_id = ?');
  for (const a of rows) {
    upd.run(ANON.name, ANON.phone, ANON.email, ANON.notes, a.id);
    rev.run(maskName(a.name), a.id);
  }
  return rows.length;
}

/** Anonymise appointments older than each business's retention period. Returns rows changed. */
function applyRetention(today = nowLocal().date) {
  let total = 0;
  for (const b of db.prepare('SELECT id, retention_months FROM businesses').all()) {
    const cutoff = addDays(today, -Math.round((b.retention_months || 12) * 30.44));
    const rows = db.prepare("SELECT id, name FROM appointments WHERE business_id = ? AND date < ? AND anonymized = 0").all(b.id, cutoff);
    if (rows.length) total += tx(() => anonymiseRows(rows));
  }
  return total;
}

function lookup(businessId, phone, full = false) {
  const appts = db.prepare('SELECT * FROM appointments WHERE business_id = ? AND phone = ? ORDER BY date DESC').all(businessId, phone);
  const ids = appts.map((a) => a.id);
  const reviews = ids.length
    ? db.prepare(`SELECT service_name, rating, comment, created_at FROM reviews WHERE appointment_id IN (${ids.map(() => '?').join(',')})`).all(...ids)
    : [];
  if (!full) return { appointments: appts.length, reviews: reviews.length, names: [...new Set(appts.map((a) => a.name))] };
  return {
    randevular: appts.map((a) => ({ tarih: a.date, hizmet: a.service_name, ucret: a.price, ad: a.name, eposta: a.email, not: a.notes, durum: a.status, olusturma: a.created_at })),
    degerlendirmeler: reviews,
  };
}

function eraseCustomer(businessId, phone) {
  const rows = db.prepare('SELECT id, name FROM appointments WHERE business_id = ? AND phone = ?').all(businessId, phone);
  return tx(() => anonymiseRows(rows));
}

module.exports = { applyRetention, eraseCustomer, lookup, maskName };
