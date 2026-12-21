'use strict';
// Creating shops (CLI, seed and self-service sign-up) and their subscription state.
const { db } = require('./db');
const { hashPassword } = require('./auth');
const { passwordProblem } = require('./security');

const DEFAULT_HOURS = {
  monday: { isOpen: true, start: '10:00', end: '21:00' },
  tuesday: { isOpen: true, start: '10:00', end: '21:00' },
  wednesday: { isOpen: true, start: '10:00', end: '21:00' },
  thursday: { isOpen: true, start: '10:00', end: '21:00' },
  friday: { isOpen: true, start: '10:00', end: '21:00' },
  saturday: { isOpen: true, start: '10:00', end: '21:00' },
  sunday: { isOpen: false, start: '', end: '' },
};
const DEFAULT_SERVICES = [
  { name: 'Saç Kesimi', price: 500, duration: 30 },
  { name: 'Sakal Kesimi', price: 300, duration: 30 },
  { name: 'Saç & Sakal Kesimi', price: 700, duration: 45 },
  { name: 'Çocuk Saç Kesimi', price: 400, duration: 30 },
];
// Top-level paths a shop address must never take.
const RESERVED = new Set(['api', 'admin', 'r', 'u', 'assets', 'vendor', 'icons', 'healthz', 'kayit', 'yonetim', 'sartlar',
  'fiyat', 'giris', 'demo', 'destek', 'iletisim', 'blog', 'favicon.ico', 'robots.txt', 'sw.js', 'manifest.webmanifest']);

function slugify(s) {
  const map = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'c', Ğ: 'g', İ: 'i', Ö: 'o', Ş: 's', Ü: 'u' };
  return String(s || '').replace(/[çğıöşüÇĞİÖŞÜ]/g, (c) => map[c]).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40).replace(/-$/, '');
}

/** null when the address can be taken, otherwise the reason it cannot. */
function slugProblem(slug) {
  if (!slug || slug.length < 3) return 'Adres en az 3 karakter olmalı';
  if (RESERVED.has(slug)) return `"${slug}" adresi kullanılamaz`;
  if (db.prepare('SELECT 1 FROM businesses WHERE slug = ?').get(slug)) return `"${slug}" adresi zaten kullanılıyor`;
  return null;
}

const DAY = 864e5;
const TRIAL_DAYS = () => Number(process.env.TRIAL_DAYS || 30);

/**
 * o.trial = true for self-service sign-ups: billing on, free until TRIAL_DAYS from now.
 * Shops made by hand (CLI, seed) have billing off and never expire.
 */
function createBusiness(o) {
  const slug = slugify(o.slug || o.name);
  const problem = slugProblem(slug);
  if (problem) throw Object.assign(new Error(problem), { userFacing: true });
  const r = db.prepare(`INSERT INTO businesses (slug, name, tagline, about, phone, whatsapp, address, city, district, lat, lng, owner_email, admin_pass, hours_json, accent, terms, billing, paid_until)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    slug, o.name, o.tagline || `${o.name} için online randevu`, o.about || '', o.phone || '', o.whatsapp || o.phone || '', o.address || '',
    o.city || '', o.district || '', o.lat ?? null, o.lng ?? null, o.ownerEmail || '', hashPassword(o.password), JSON.stringify(o.hours || DEFAULT_HOURS),
    o.accent || '#c8102e', o.terms || 'Randevunuza en az 5 dakika önce gelmeniz rica olunur. 10 dakikadan fazla gecikmelerde randevunuz iptal edilebilir. Gelemeyecekseniz lütfen randevunuzu önceden iptal edin.',
    o.trial ? 1 : 0, o.trial ? Date.now() + TRIAL_DAYS() * DAY : 0
  );
  const ins = db.prepare('INSERT INTO services (business_id, name, description, price, original_price, duration, sort) VALUES (?,?,?,?,?,?,?)');
  (o.services || DEFAULT_SERVICES).forEach((s, i) => ins.run(r.lastInsertRowid, s.name, s.description || '', s.price ?? null, s.original_price ?? null, s.duration || 30, i));
  if (passwordProblem(o.password, [slug, o.name])) db.prepare('UPDATE businesses SET weak_password = 1 WHERE id = ?').run(r.lastInsertRowid);
  return { id: Number(r.lastInsertRowid), slug };
}

// Days after the paid period during which booking stays open (a bank transfer can take a day or two).
const GRACE_DAYS = 3;
/**
 * Subscription state of a shop.
 * state: managed (billing off, never expires) | trial | active | grace (paid period over, still open) | expired
 */
function subscription(b, now = Date.now()) {
  if (!b.billing || b.is_demo) return { state: 'managed', open: true };
  const left = b.paid_until - now;
  const daysLeft = Math.ceil(left / DAY);
  let state;
  if (left > 0) state = b.paid ? 'active' : 'trial';
  else state = left > -GRACE_DAYS * DAY ? 'grace' : 'expired';
  return { state, open: state !== 'expired', paidUntil: b.paid_until, daysLeft, graceDaysLeft: Math.ceil((b.paid_until + GRACE_DAYS * DAY - now) / DAY) };
}

/** Adds days to a shop's paid period, counting from today when it has already run out. */
function extend(id, days) {
  const b = db.prepare('SELECT * FROM businesses WHERE id = ?').get(id);
  if (!b) return null;
  const from = Math.max(b.paid_until, Date.now());
  db.prepare('UPDATE businesses SET billing = 1, paid = 1, paid_until = ? WHERE id = ?').run(from + days * DAY, id);
  return db.prepare('SELECT * FROM businesses WHERE id = ?').get(id);
}

module.exports = { createBusiness, slugify, slugProblem, subscription, extend, DEFAULT_HOURS, DEFAULT_SERVICES, RESERVED, TRIAL_DAYS, GRACE_DAYS, DAY };
