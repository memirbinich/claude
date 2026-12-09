'use strict';
const path = require('node:path');
const fs = require('node:fs');
const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
const { db } = require('../src/db');
const { hashPassword } = require('../src/auth');
const { passwordProblem } = require('../src/security');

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

function slugify(s) {
  const map = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'c', Ğ: 'g', İ: 'i', Ö: 'o', Ş: 's', Ü: 'u' };
  return s.replace(/[çğıöşüÇĞİÖŞÜ]/g, (c) => map[c]).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function createBusiness(o) {
  const slug = slugify(o.slug || o.name);
  if (!slug || ['api', 'admin', 'r', 'u', 'assets', 'vendor', 'healthz'].includes(slug)) throw new Error(`"${slug}" adresi kullanılamaz`);
  if (db.prepare('SELECT 1 FROM businesses WHERE slug = ?').get(slug)) throw new Error(`"${slug}" adresi zaten kullanılıyor`);
  const r = db.prepare(`INSERT INTO businesses (slug, name, tagline, about, phone, whatsapp, address, city, district, lat, lng, owner_email, admin_pass, hours_json, accent, terms)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    slug, o.name, o.tagline || `${o.name} için online randevu`, o.about || '', o.phone || '', o.whatsapp || o.phone || '', o.address || '',
    o.city || '', o.district || '', o.lat ?? null, o.lng ?? null, o.ownerEmail || '', hashPassword(o.password), JSON.stringify(o.hours || DEFAULT_HOURS),
    o.accent || '#c8102e', o.terms || 'Randevunuza en az 5 dakika önce gelmeniz rica olunur. 10 dakikadan fazla gecikmelerde randevunuz iptal edilebilir. Gelemeyecekseniz lütfen randevunuzu önceden iptal edin.'
  );
  const ins = db.prepare('INSERT INTO services (business_id, name, description, price, original_price, duration, sort) VALUES (?,?,?,?,?,?,?)');
  (o.services || DEFAULT_SERVICES).forEach((s, i) => ins.run(r.lastInsertRowid, s.name, s.description || '', s.price ?? null, s.original_price ?? null, s.duration || 30, i));
  if (passwordProblem(o.password, [slug, o.name])) db.prepare('UPDATE businesses SET weak_password = 1 WHERE id = ?').run(r.lastInsertRowid);
  return { id: Number(r.lastInsertRowid), slug };
}

module.exports = { db, createBusiness, slugify, DEFAULT_HOURS, passwordProblem };
