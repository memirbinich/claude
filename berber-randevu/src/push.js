'use strict';
// Web push to the owner's phone when a booking comes in or is cancelled.
// VAPID keys come from VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY, or are created once in data/vapid.json.
const fs = require('node:fs');
const path = require('node:path');
const webpush = require('web-push');
const { db, DB_PATH } = require('./db');
const { BASE_URL } = require('./mail');

function loadKeys() {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  }
  const file = path.join(path.dirname(DB_PATH), 'vapid.json');
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* first run */ }
  const keys = webpush.generateVAPIDKeys();
  fs.writeFileSync(file, JSON.stringify(keys), { mode: 0o600 });
  return keys;
}
const keys = loadKeys();
const subject = /^https:\/\//.test(BASE_URL) ? BASE_URL : 'mailto:randevu@localhost';
webpush.setVapidDetails(subject, keys.publicKey, keys.privateKey);

const ALLOWED_HOSTS = /(^|\.)(googleapis\.com|mozilla\.com|mozaws\.net|windows\.com|notify\.windows\.com|push\.apple\.com)$/;

/** Only real browser push services are accepted, so the server never posts to an address a visitor chose. */
function validSub(s) {
  try {
    const u = new URL(String(s?.endpoint || ''));
    return u.protocol === 'https:' && ALLOWED_HOSTS.test(u.hostname)
      && typeof s.keys?.p256dh === 'string' && s.keys.p256dh.length < 200
      && typeof s.keys?.auth === 'string' && s.keys.auth.length < 100;
  } catch { return false; }
}

function subscribe(businessId, s) {
  if (!validSub(s)) return false;
  db.prepare(`INSERT INTO push_subs (business_id, endpoint, p256dh, auth) VALUES (?,?,?,?)
    ON CONFLICT(endpoint) DO UPDATE SET business_id = excluded.business_id, p256dh = excluded.p256dh, auth = excluded.auth`)
    .run(businessId, s.endpoint, s.keys.p256dh, s.keys.auth);
  return true;
}
function unsubscribe(businessId, endpoint) {
  db.prepare('DELETE FROM push_subs WHERE business_id = ? AND endpoint = ?').run(businessId, String(endpoint || ''));
}
const count = (businessId) => db.prepare('SELECT COUNT(*) n FROM push_subs WHERE business_id = ?').get(businessId).n;

/** Fire-and-forget; dead subscriptions (404/410) are removed. Never throws. */
async function notify(businessId, { title, body, url = '/admin' }) {
  const subs = db.prepare('SELECT * FROM push_subs WHERE business_id = ?').all(businessId);
  const payload = JSON.stringify({ title, body, url });
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600 });
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) db.prepare('DELETE FROM push_subs WHERE id = ?').run(s.id);
      else console.error('[bildirim] hata:', e.statusCode || e.message);
    }
  }));
}

module.exports = { publicKey: keys.publicKey, subscribe, unsubscribe, notify, count, validSub };
