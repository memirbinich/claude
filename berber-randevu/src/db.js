'use strict';
const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'berber.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS businesses (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  slug          TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  tagline       TEXT DEFAULT '',
  about         TEXT DEFAULT '',
  phone         TEXT DEFAULT '',
  whatsapp      TEXT DEFAULT '',
  address       TEXT DEFAULT '',
  city          TEXT DEFAULT '',
  district      TEXT DEFAULT '',
  lat           REAL,
  lng           REAL,
  owner_email   TEXT DEFAULT '',
  admin_pass    TEXT NOT NULL,
  hours_json    TEXT NOT NULL,
  slot_interval INTEGER NOT NULL DEFAULT 30,
  booking_days  INTEGER NOT NULL DEFAULT 14,
  capacity      INTEGER NOT NULL DEFAULT 1,
  min_notice    INTEGER NOT NULL DEFAULT 30,
  accent        TEXT DEFAULT '#c8102e',
  instagram     TEXT DEFAULT '',
  terms         TEXT DEFAULT '',
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS services (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id    INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name           TEXT NOT NULL,
  description    TEXT DEFAULT '',
  price          INTEGER,
  original_price INTEGER,
  duration       INTEGER NOT NULL DEFAULT 30,
  sort           INTEGER NOT NULL DEFAULT 0,
  active         INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS appointments (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id  INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  service_id   INTEGER REFERENCES services(id) ON DELETE SET NULL,
  service_name TEXT NOT NULL,
  price        INTEGER,
  date         TEXT NOT NULL,
  start_min    INTEGER NOT NULL,
  end_min      INTEGER NOT NULL,
  name         TEXT NOT NULL,
  phone        TEXT NOT NULL,
  email        TEXT DEFAULT '',
  notes        TEXT DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'confirmed',
  token        TEXT NOT NULL UNIQUE,
  reviewed     INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_appt_day ON appointments(business_id, date);
CREATE TABLE IF NOT EXISTS blocks (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  date        TEXT NOT NULL,
  start_min   INTEGER NOT NULL,
  end_min     INTEGER NOT NULL,
  reason      TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS reviews (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id    INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  appointment_id INTEGER UNIQUE REFERENCES appointments(id) ON DELETE SET NULL,
  service_name   TEXT DEFAULT '',
  customer_name  TEXT NOT NULL,
  rating         INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment        TEXT DEFAULT '',
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);
`);

// Lightweight migrations: add columns that older databases do not have yet.
function addColumn(table, column, ddl) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  if (!cols.includes(column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
}
addColumn('businesses', 'session_version', 'INTEGER NOT NULL DEFAULT 1');
addColumn('businesses', 'failed_logins', 'INTEGER NOT NULL DEFAULT 0');
addColumn('businesses', 'locked_until', 'INTEGER NOT NULL DEFAULT 0');
addColumn('businesses', 'weak_password', 'INTEGER NOT NULL DEFAULT 0');
addColumn('businesses', 'retention_months', 'INTEGER NOT NULL DEFAULT 12');
addColumn('businesses', 'public_email', "TEXT DEFAULT ''");
addColumn('businesses', 'legal_name', "TEXT DEFAULT ''");
addColumn('businesses', 'tax_info', "TEXT DEFAULT ''");
addColumn('businesses', 'is_demo', 'INTEGER NOT NULL DEFAULT 0');
addColumn('appointments', 'anonymized', 'INTEGER NOT NULL DEFAULT 0');
addColumn('appointments', 'reminded_day', 'INTEGER NOT NULL DEFAULT 0');
addColumn('appointments', 'reminded_soon', 'INTEGER NOT NULL DEFAULT 0');
addColumn('businesses', 'reminders', 'INTEGER NOT NULL DEFAULT 1');
addColumn('businesses', 'no_show_limit', 'INTEGER NOT NULL DEFAULT 3');
db.exec('CREATE INDEX IF NOT EXISTS idx_appt_phone ON appointments(business_id, phone)');
// Password reset by email: only a SHA-256 of the one-time token is stored.
addColumn('businesses', 'reset_hash', "TEXT DEFAULT ''");
addColumn('businesses', 'reset_expires', 'INTEGER NOT NULL DEFAULT 0');
// Staff (ustalar). A shop with no active staff works as before (one calendar, "capacity" chairs).
// With staff, every appointment and staff-specific block belongs to one usta; staff_id NULL on a
// block closes the whole shop.
db.exec(`CREATE TABLE IF NOT EXISTS staff (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  title       TEXT DEFAULT '',
  sort        INTEGER NOT NULL DEFAULT 0,
  active      INTEGER NOT NULL DEFAULT 1
)`);
addColumn('appointments', 'staff_id', 'INTEGER REFERENCES staff(id) ON DELETE SET NULL');
addColumn('blocks', 'staff_id', 'INTEGER REFERENCES staff(id) ON DELETE CASCADE');
db.exec('CREATE INDEX IF NOT EXISTS idx_appt_day ON appointments(business_id, date)');
// Web push subscriptions of the owner's devices (new-booking notifications).
db.exec(`CREATE TABLE IF NOT EXISTS push_subs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  endpoint    TEXT NOT NULL UNIQUE,
  p256dh      TEXT NOT NULL,
  auth        TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
)`);
// Subscriptions (self-service sign-ups). billing = 0: shop set up by hand, never expires.
// billing = 1: open until paid_until (ms) plus a short grace period; paid = 1 once a payment came in.
addColumn('businesses', 'billing', 'INTEGER NOT NULL DEFAULT 0');
addColumn('businesses', 'paid', 'INTEGER NOT NULL DEFAULT 0');
addColumn('businesses', 'paid_until', 'INTEGER NOT NULL DEFAULT 0');
addColumn('businesses', 'expiry_notice', 'INTEGER NOT NULL DEFAULT 0'); // paid_until value the "ending soon" mail was sent for
addColumn('businesses', 'billing_note', "TEXT DEFAULT ''");
db.exec(`CREATE TABLE IF NOT EXISTS photos (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL CHECK (kind IN ('logo', 'cover', 'gallery')),
  file        TEXT NOT NULL,
  thumb       TEXT,
  caption     TEXT DEFAULT '',
  sort        INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
)`);

/** Run fn inside a write transaction (serialises concurrent bookings). */
function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

module.exports = { db, tx, DB_PATH };
