'use strict';
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert');

// Isolated DB and outbox for every run.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'berber-test-'));
process.env.DB_PATH = path.join(dir, 'test.db');
process.env.SESSION_SECRET = 'test-secret';
process.env.OUTBOX_DIR = path.join(dir, 'outbox');
process.env.UPLOAD_DIR = path.join(dir, 'uploads');
// Empty, not deleted: loadEnvFile only fills unset keys, so deleting it would let a real .env's
// SMTP_HOST back in and the tests would send real mail.
process.env.SMTP_HOST = '';
process.env.OPERATOR_EMAIL = 'operator@example.com';

const { createBusiness } = require('../scripts/lib');
const { app, normalizePhone } = require('../src/server');
const { resetLimits, passwordProblem } = require('../src/security');
const { nowLocal, addDays, dayKey } = require('../src/time');

let base;
let server;
const slug = 'test-berber';
test.before(async () => {
  createBusiness({ slug, name: 'Test Berber', password: 'sifre12345', ownerEmail: 'owner@example.com' });
  createBusiness({ slug: 'kilit-berber', name: 'Kilit Berber', password: 'dogruSifre2026' });
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const j = async (url, opts = {}) => {
  const res = await fetch(base + url, { ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) }, body: opts.body && JSON.stringify(opts.body) });
  return { status: res.status, body: await res.json(), headers: res.headers };
};
// Next open day after today (default hours: Sunday closed).
function openDay() {
  let d = addDays(nowLocal().date, 1);
  while (dayKey(d) === 'sunday') d = addDays(d, 1);
  return d;
}

test('phone normalisation', () => {
  assert.equal(normalizePhone('0532 111 22 33'), '+905321112233');
  assert.equal(normalizePhone('+90 532 111 2233'), '+905321112233');
  assert.equal(normalizePhone('5321112233'), '+905321112233');
  assert.equal(normalizePhone('0212 111 22 33'), null);
});

test('booking flow: create, block double booking, overlap, cancel', async () => {
  const { body: svc } = await j(`/api/b/${slug}/services`);
  const haircut = svc.services.find((s) => s.duration === 30);
  const combo = svc.services.find((s) => s.duration === 45);
  const date = openDay();

  const ok = await j(`/api/b/${slug}/appointments`, { method: 'POST', body: { serviceId: haircut.id, date, time: '14:00', name: 'Ali Veli', phone: '05321112233', email: 'ali@example.com', terms: true } });
  assert.equal(ok.status, 201);
  assert.ok(ok.body.appointment.token);

  const dup = await j(`/api/b/${slug}/appointments`, { method: 'POST', body: { serviceId: haircut.id, date, time: '14:00', name: 'Başka Biri', phone: '05329998877', terms: true } });
  assert.equal(dup.status, 409);

  const slots = (await j(`/api/b/${slug}/slots?date=${date}&serviceId=${combo.id}`)).body.slots;
  const at = (t) => slots.find((s) => s.time === t).status;
  assert.equal(at('13:00'), 'available');
  assert.equal(at('13:30'), 'busy'); // 13:30-14:15 overlaps 14:00
  assert.equal(at('14:30'), 'available');
  assert.equal(at('20:30'), 'closed'); // would end after 21:00

  const cancel = await j(`/api/r/${ok.body.appointment.token}/cancel`, { method: 'POST' });
  assert.equal(cancel.status, 200);
  const after = (await j(`/api/b/${slug}/slots?date=${date}&serviceId=${haircut.id}`)).body.slots;
  assert.equal(after.find((s) => s.time === '14:00').status, 'available');
});

test('validation errors', async () => {
  const { body: svc } = await j(`/api/b/${slug}/services`);
  const date = openDay();
  const r = await j(`/api/b/${slug}/appointments`, { method: 'POST', body: { serviceId: svc.services[0].id, date, time: '15:00', name: 'Ali Veli', phone: '123', terms: true } });
  assert.equal(r.status, 400);
  const noTerms = await j(`/api/b/${slug}/appointments`, { method: 'POST', body: { serviceId: svc.services[0].id, date, time: '15:00', name: 'Ali Veli', phone: '05321112233' } });
  assert.equal(noTerms.status, 400);
});

test('admin requires login and can manage', async () => {
  assert.equal((await j('/api/admin/me')).status, 401);
  assert.equal((await j('/api/admin/login', { method: 'POST', body: { slug, password: 'yanlis' } })).status, 401);
  const login = await j('/api/admin/login', { method: 'POST', body: { slug, password: 'sifre12345' } });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const me = await j('/api/admin/me', { headers: { cookie } });
  assert.equal(me.body.business.slug, slug);
  const forged = await j('/api/admin/me', { headers: { cookie: cookie.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')) } });
  assert.equal(forged.status, 401);

  const date = openDay();
  const blk = await j('/api/admin/blocks', { method: 'POST', headers: { cookie }, body: { date, start: '12:00', end: '13:00', reason: 'Öğle arası' } });
  assert.equal(blk.status, 201);
  const { body: svc } = await j(`/api/b/${slug}/services`);
  const slots = (await j(`/api/b/${slug}/slots?date=${date}&serviceId=${svc.services[0].id}`)).body.slots;
  assert.equal(slots.find((s) => s.time === '12:30').status, 'closed');
});

test('confirmation + cancellation e-mails go to customer and owner', async () => {
  await new Promise((r) => setTimeout(r, 300));
  const files = fs.readdirSync(process.env.OUTBOX_DIR).sort();
  const to = (addr) => files.filter((f) => f.includes(addr)).length;
  assert.equal(to('ali@example.com'), 2); // confirmed + cancelled
  assert.equal(to('owner@example.com'), 2); // new booking + customer cancelled
  const customerMails = files.filter((f) => f.includes('ali@')).map((f) => fs.readFileSync(path.join(process.env.OUTBOX_DIR, f), 'utf8'));
  assert.ok(customerMails.some((m) => m.includes('text/calendar')), 'confirmation carries an .ics invite');
});

test('security headers and CSP are set', async () => {
  const res = await fetch(`${base}/${slug}`);
  const csp = res.headers.get('content-security-policy');
  assert.match(csp, /script-src 'self'/);
  assert.doesNotMatch(csp, /script-src[^;]*unsafe-inline/);
  assert.equal(res.headers.get('x-frame-options'), 'SAMEORIGIN');
  const html = await res.text();
  assert.doesNotMatch(html, /onclick=|<script>(?!\s*<\/script>)/, 'no inline scripts');
});

test('cross-site writes are rejected (CSRF)', async () => {
  const r = await j('/api/admin/login', { method: 'POST', headers: { origin: 'https://evil.example' }, body: { slug, password: 'sifre12345' } });
  assert.equal(r.status, 403);
});

test('account locks after 5 wrong passwords, even across IPs', async () => {
  resetLimits();
  // The owner signed in on this device before, so it holds a trusted-device cookie.
  const first = await j('/api/admin/login', { method: 'POST', body: { slug: 'kilit-berber', password: 'dogruSifre2026' } });
  assert.equal(first.status, 200);
  const device = first.headers.getSetCookie().find((c) => c.startsWith('dev=')).split(';')[0];
  for (let i = 0; i < 5; i++) {
    const r = await j('/api/admin/login', { method: 'POST', body: { slug: 'kilit-berber', password: 'yanlis' + i } });
    assert.equal(r.status, 401);
  }
  resetLimits(); // simulate a new IP: per-business lock must still hold
  const locked = await j('/api/admin/login', { method: 'POST', body: { slug: 'kilit-berber', password: 'dogruSifre2026' } });
  assert.equal(locked.status, 429);
  assert.match(locked.body.error, /kilitli/);

  // A forged device cookie does not bypass the lock.
  const fake = await j('/api/admin/login', { method: 'POST', headers: { cookie: device.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')) }, body: { slug: 'kilit-berber', password: 'dogruSifre2026' } });
  assert.equal(fake.status, 429);
  // A stranger's wrong guesses must not lock the real owner out of a device they used before.
  const owner = await j('/api/admin/login', { method: 'POST', headers: { cookie: device }, body: { slug: 'kilit-berber', password: 'dogruSifre2026' } });
  assert.equal(owner.status, 200);
});

test('bookings outside the booking window are rejected', async () => {
  resetLimits();
  const { body: svc } = await j(`/api/b/${slug}/services`);
  const far = addDays(nowLocal().date, 400);
  const r = await j(`/api/b/${slug}/appointments`, { method: 'POST', body: { serviceId: svc.services[0].id, date: far, time: '14:00', name: 'Uzak Gelecek', phone: '05325556677', terms: true } });
  assert.equal(r.status, 400);
});

test('password change revokes old sessions', async () => {
  resetLimits();
  const login = await j('/api/admin/login', { method: 'POST', body: { slug, password: 'sifre12345' } });
  const oldCookie = login.headers.get('set-cookie').split(';')[0];
  const second = await j('/api/admin/login', { method: 'POST', body: { slug, password: 'sifre12345' } });
  const otherDevice = second.headers.get('set-cookie').split(';')[0];
  assert.equal((await j('/api/admin/me', { headers: { cookie: oldCookie } })).body.business.weakPassword, false);

  const weak = await j('/api/admin/password', { method: 'POST', headers: { cookie: oldCookie }, body: { current: 'sifre12345', next: '1234567890' } });
  assert.equal(weak.status, 400);
  const wrong = await j('/api/admin/password', { method: 'POST', headers: { cookie: oldCookie }, body: { current: 'nope', next: 'YeniSifre2027' } });
  assert.equal(wrong.status, 401);
  const ok = await j('/api/admin/password', { method: 'POST', headers: { cookie: oldCookie }, body: { current: 'sifre12345', next: 'YeniSifre2027' } });
  assert.equal(ok.status, 200);
  const fresh = ok.headers.get('set-cookie').split(';')[0];
  assert.equal((await j('/api/admin/me', { headers: { cookie: otherDevice } })).status, 401, 'other devices logged out');
  assert.equal((await j('/api/admin/me', { headers: { cookie: fresh } })).status, 200, 'this device stays in');
});

test('password rules', () => {
  assert.ok(passwordProblem('demo1234'));
  assert.ok(passwordProblem('1234567890'));
  assert.ok(passwordProblem('aaaaaaaaaaaa'));
  assert.equal(passwordProblem('Makas-Tarak-42'), null);
});

test('malformed JSON gives 400, not 500', async () => {
  const res = await fetch(`${base}/api/admin/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' });
  assert.equal(res.status, 400);
});

test('KVKK: lookup, export and erase a customer', async () => {
  resetLimits();
  const { body: svc } = await j(`/api/b/${slug}/services`);
  const date = openDay();
  const made = await j(`/api/b/${slug}/appointments`, { method: 'POST', body: { serviceId: svc.services[0].id, date, time: '16:00', name: 'Zeynep Kaya', phone: '05551112233', email: 'z@example.com', notes: 'alerji var', terms: true } });
  assert.equal(made.status, 201);
  const login = await j('/api/admin/login', { method: 'POST', body: { slug, password: 'YeniSifre2027' } });
  const cookie = login.headers.get('set-cookie').split(';')[0];

  const look = await j('/api/admin/privacy/lookup?phone=0555%20111%2022%2033', { headers: { cookie } });
  assert.equal(look.body.appointments, 1);
  const exp = await j('/api/admin/privacy/export?phone=05551112233', { headers: { cookie } });
  assert.equal(exp.body.randevular[0].not, 'alerji var');
  assert.match(exp.headers.get('content-disposition'), /attachment/);

  const er = await j('/api/admin/privacy/erase', { method: 'POST', headers: { cookie }, body: { phone: '05551112233' } });
  assert.equal(er.body.erased, 1);
  assert.equal((await j('/api/admin/privacy/lookup?phone=05551112233', { headers: { cookie } })).body.appointments, 0);
  assert.equal((await j('/api/admin/privacy/lookup?phone=05551112233')).status, 401, 'requires login');
});

test('KVKK: retention anonymises old appointments only', () => {
  const { db } = require('../src/db');
  const { applyRetention } = require('../src/privacy');
  const bizId = db.prepare('SELECT id FROM businesses WHERE slug = ?').get(slug).id;
  const ins = db.prepare("INSERT INTO appointments (business_id, service_name, date, start_min, end_min, name, phone, email, token) VALUES (?, 'Saç', ?, 600, 630, ?, '+905550000000', 'eski@example.com', ?)");
  ins.run(bizId, addDays(nowLocal().date, -400), 'Eski Müşteri', 'tok-old');
  ins.run(bizId, addDays(nowLocal().date, -30), 'Yeni Müşteri', 'tok-new');
  applyRetention();
  const rows = db.prepare("SELECT token, name, phone, email FROM appointments WHERE token IN ('tok-old','tok-new') ORDER BY token").all();
  assert.deepEqual(rows.map((r) => [r.token, r.name]), [['tok-new', 'Yeni Müşteri'], ['tok-old', 'Anonim']]);
  assert.equal(rows[1].email, '');
});

test('KVKK page is served per business', async () => {
  const res = await fetch(`${base}/${slug}/kvkk`);
  assert.equal(res.status, 200);
  assert.match(await res.text(), /kvkk\.js/);
});

test('reminders: day-before and soon mails are sent once, at the right time', async () => {
  const { db } = require('../src/db');
  const { sendDueReminders } = require('../src/reminders');
  const bizId = db.prepare('SELECT id FROM businesses WHERE slug = ?').get(slug).id;
  const before = fs.readdirSync(process.env.OUTBOX_DIR).length;
  // Appointment on "day X" at 15:00, booked long ago.
  const day = '2030-06-10';
  db.prepare(`INSERT INTO appointments (business_id, service_name, date, start_min, end_min, name, phone, email, token, created_at)
    VALUES (?, 'Saç', ?, 900, 930, 'Hatırla Beni', '+905551230000', 'hatirla@example.com', 'tok-rem', '2030-06-01 10:00:00')`).run(bizId, day);
  const count = () => fs.readdirSync(process.env.OUTBOX_DIR).filter((f) => f.includes('hatirla@')).length;

  assert.equal(await sendDueReminders({ date: '2030-06-09', minutes: 10 * 60 }), 0, 'too early (29 h before)');
  assert.equal(await sendDueReminders({ date: '2030-06-09', minutes: 16 * 60 }), 1, '23 h before → day reminder');
  assert.equal(await sendDueReminders({ date: '2030-06-09', minutes: 17 * 60 }), 0, 'not twice');
  assert.equal(await sendDueReminders({ date: '2030-06-10', minutes: 13 * 60 + 30 }), 1, '90 min before → soon reminder');
  assert.equal(await sendDueReminders({ date: '2030-06-10', minutes: 14 * 60 }), 0, 'not twice');
  assert.equal(count(), 2);
  assert.ok(fs.readdirSync(process.env.OUTBOX_DIR).length >= before + 2);
});

test('no-show blocklist stops online booking after the limit', async () => {
  resetLimits();
  const { db } = require('../src/db');
  const bizId = db.prepare('SELECT id FROM businesses WHERE slug = ?').get(slug).id;
  const ins = db.prepare("INSERT INTO appointments (business_id, service_name, date, start_min, end_min, name, phone, status, token) VALUES (?, 'Saç', '2020-01-01', 600, 630, 'Gelmez', '+905557770000', 'no_show', ?)");
  for (let i = 0; i < 3; i++) ins.run(bizId, `tok-ns-${i}`);
  const { body: svc } = await j(`/api/b/${slug}/services`);
  const r = await j(`/api/b/${slug}/appointments`, { method: 'POST', body: { serviceId: svc.services[0].id, date: openDay(), time: '17:00', name: 'Gelmez Bey', phone: '05557770000', terms: true } });
  assert.equal(r.status, 403);
  assert.match(r.body.error, /işletmeyi arayın/);
});

test('photos: upload strips GPS, rejects fakes, delete removes file', async () => {
  resetLimits();
  const sharp = require('sharp');
  const login = await j('/api/admin/login', { method: 'POST', body: { slug, password: 'YeniSifre2027' } });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  // A JPEG carrying EXIF with GPS coordinates, like a phone photo.
  const jpeg = await sharp({ create: { width: 900, height: 700, channels: 3, background: '#884422' } })
    .jpeg().withExif({ IFD0: { Make: 'TestPhone' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '38/1 27/1 0/1' } }).toBuffer();
  assert.ok((await sharp(jpeg).metadata()).exif, 'fixture has EXIF');

  const up = async (kind, body, type = 'image/jpeg') => {
    const res = await fetch(`${base}/api/admin/photos?kind=${kind}`, { method: 'POST', headers: { cookie, 'Content-Type': type }, body });
    return { status: res.status, body: await res.json() };
  };
  const g = await up('gallery', jpeg);
  assert.equal(g.status, 201);
  const item = g.body.photos.gallery[0];
  const served = await fetch(base + item.url);
  assert.equal(served.headers.get('content-type'), 'image/webp');
  const meta = await sharp(Buffer.from(await served.arrayBuffer())).metadata();
  assert.equal(meta.format, 'webp');
  assert.equal(meta.exif, undefined, 'EXIF/GPS stripped');

  const fake = await up('gallery', Buffer.from('<html><script>alert(1)</script></html>'), 'image/png');
  assert.equal(fake.status, 400);
  assert.equal((await up('banner', jpeg)).status, 400);
  assert.equal((await fetch(`${base}/api/admin/photos?kind=logo`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: jpeg })).status, 401);

  const logo1 = await up('logo', jpeg);
  const logo2 = await up('logo', jpeg);
  assert.notEqual(logo1.body.photos.logo, logo2.body.photos.logo, 'logo replaced');
  assert.equal((await fetch(base + logo1.body.photos.logo)).status, 404, 'old logo file removed');

  const pub = (await j(`/api/b/${slug}`)).body.business.photos;
  assert.equal(pub.gallery.length, 1);
  assert.ok(pub.logo);

  const del = await j(`/api/admin/photos/${item.id}`, { method: 'DELETE', headers: { cookie } });
  assert.equal(del.status, 200);
  assert.equal((await fetch(base + item.url)).status, 404);
});

test('legal pages, business details and verified review flag', async () => {
  const terms = await fetch(`${base}/${slug}/kosullar`);
  assert.equal(terms.status, 200);
  assert.match(await terms.text(), /kosullar\.js/);
  assert.equal((await fetch(`${base}/olmayan-berber/kosullar`)).status, 404);
  const biz = (await j(`/api/b/${slug}`)).body.business;
  for (const k of ['legalName', 'taxInfo', 'publicEmail', 'noShowLimit', 'isDemo']) assert.ok(k in biz, k);
  const { db } = require('../src/db');
  const bizId = db.prepare('SELECT id FROM businesses WHERE slug = ?').get(slug).id;
  db.prepare("INSERT INTO reviews (business_id, service_name, customer_name, rating) VALUES (?, 'Saç', 'Elle Yazılmış', 5)").run(bizId);
  const reviews = (await j(`/api/b/${slug}/reviews`)).body.reviews;
  assert.equal(reviews[0].verified, 0, 'reviews without a real appointment are not marked verified');
});

test('landing page, site info and poster page are served', async () => {
  const home = await fetch(`${base}/`);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Telefona bakmadan/);
  const site = await j('/api/site');
  assert.equal(site.body.ok, true);
  assert.equal(typeof site.body.whatsapp, 'string');
  assert.equal((await fetch(`${base}/admin/afis`)).status, 200);
  assert.equal((await fetch(`${base}/sw.js`)).status, 200);
  assert.equal((await fetch(`${base}/manifest.webmanifest`)).status, 200);
});

test('forgot password: one-time link by e-mail, no account probing', async () => {
  resetLimits();
  createBusiness({ slug: 'sifre-berber', name: 'Sifre Berber', password: 'eskiSifre2026', ownerEmail: 'sahip@example.com' });
  const outbox = () => (fs.existsSync(process.env.OUTBOX_DIR) ? fs.readdirSync(process.env.OUTBOX_DIR) : []);
  const mails = () => outbox().filter((f) => f.includes('sahip@'));

  // Same answer for a missing shop and a real one.
  const none = await j('/api/admin/forgot', { method: 'POST', body: { slug: 'yok-boyle-berber' } });
  const real = await j('/api/admin/forgot', { method: 'POST', body: { slug: 'sifre-berber' } });
  assert.equal(none.status, 200);
  assert.deepEqual(none.body, real.body);
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(mails().length, 1);

  // A second request right away does not send another mail.
  await j('/api/admin/forgot', { method: 'POST', body: { slug: 'sifre-berber' } });
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(mails().length, 1);

  const eml = fs.readFileSync(path.join(process.env.OUTBOX_DIR, mails()[0]), 'utf8').replace(/=\r?\n/g, '').replace(/=3D/g, '=');
  const token = decodeURIComponent(eml.match(/#reset=([A-Za-z0-9_%-]+)/)[1]);

  assert.equal((await j('/api/admin/reset', { method: 'POST', body: { token: 'yanlis-token', password: 'yeniSifre2027' } })).status, 400);
  assert.equal((await j('/api/admin/reset', { method: 'POST', body: { token, password: 'kisa1' } })).status, 400);
  const ok = await j('/api/admin/reset', { method: 'POST', body: { token, password: 'yeniSifre2027' } });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.slug, 'sifre-berber');
  // The link works only once, and the old password no longer does.
  assert.equal((await j('/api/admin/reset', { method: 'POST', body: { token, password: 'baskaSifre2028' } })).status, 400);
  resetLimits();
  assert.equal((await j('/api/admin/login', { method: 'POST', body: { slug: 'sifre-berber', password: 'eskiSifre2026' } })).status, 401);
  assert.equal((await j('/api/admin/login', { method: 'POST', body: { slug: 'sifre-berber', password: 'yeniSifre2027' } })).status, 200);
});

test('push subscriptions and QR need a session; only real push services are accepted', async () => {
  resetLimits();
  assert.equal((await fetch(`${base}/api/admin/qr.svg`)).status, 401);
  assert.equal((await j('/api/admin/push', { method: 'POST', body: {} })).status, 401);
  createBusiness({ slug: 'bildirim-berber', name: 'Bildirim Berber', password: 'bildirim2026' });
  const login = await j('/api/admin/login', { method: 'POST', body: { slug: 'bildirim-berber', password: 'bildirim2026' } });
  const cookie = login.headers.get('set-cookie').split(';')[0];

  const qr = await fetch(`${base}/api/admin/qr.svg`, { headers: { cookie } });
  assert.equal(qr.status, 200);
  assert.match(await qr.text(), /^<svg/);

  const info = await j('/api/admin/push', { headers: { cookie } });
  assert.ok(info.body.publicKey.length > 40);
  const keys = { p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', auth: 'tBHItJI5svbpez7KI4CCXg' };
  // An attacker-chosen address (e.g. an internal service) is refused.
  for (const endpoint of ['http://127.0.0.1:3000/x', 'https://evil.example/push', 'https://fcm.googleapis.com.evil.example/x']) {
    assert.equal((await j('/api/admin/push', { method: 'POST', headers: { cookie }, body: { subscription: { endpoint, keys } } })).status, 400, endpoint);
  }
  const good = await j('/api/admin/push', { method: 'POST', headers: { cookie }, body: { subscription: { endpoint: 'https://fcm.googleapis.com/fcm/send/abc123', keys } } });
  assert.equal(good.status, 200);
  assert.equal((await j('/api/admin/push', { headers: { cookie } })).body.devices, 1);
  await j('/api/admin/push', { method: 'DELETE', headers: { cookie }, body: { endpoint: 'https://fcm.googleapis.com/fcm/send/abc123' } });
  assert.equal((await j('/api/admin/push', { headers: { cookie } })).body.devices, 0);
});

test('staff: own calendars, "any usta" fills everyone, staff blocks and safe delete', async () => {
  resetLimits();
  createBusiness({ slug: 'usta-berber', name: 'Usta Berber', password: 'ustaSifre2026' });
  const login = await j('/api/admin/login', { method: 'POST', body: { slug: 'usta-berber', password: 'ustaSifre2026' } });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const add = (name) => j('/api/admin/staff', { method: 'POST', headers: { cookie }, body: { name } });
  const ahmet = (await add('Ahmet Usta')).body.id;
  const mehmet = (await add('Mehmet Usta')).body.id;
  assert.equal((await add('x')).status, 400);

  const pub = (await j('/api/b/usta-berber')).body.business;
  assert.deepEqual(pub.staff.map((p) => p.name), ['Ahmet Usta', 'Mehmet Usta']);

  const svc = (await j('/api/b/usta-berber/services')).body.services.find((s) => s.duration === 30);
  const date = openDay();
  const slot = async (staffId, t = '14:00') => (await j(`/api/b/usta-berber/slots?date=${date}&serviceId=${svc.id}${staffId ? `&staffId=${staffId}` : ''}`)).body.slots.find((s) => s.time === t).status;
  const book = (phone, staffId, time = '14:00') => j('/api/b/usta-berber/appointments', { method: 'POST', body: { serviceId: svc.id, staffId, date, time, name: 'Müşteri Bir', phone, terms: true } });

  // Booking Ahmet fills only Ahmet's 14:00.
  const a1 = await book('05320000001', ahmet);
  assert.equal(a1.status, 201);
  assert.equal(a1.body.appointment.staff_name, 'Ahmet Usta');
  assert.equal(await slot(ahmet), 'busy');
  assert.equal(await slot(mehmet), 'available');
  assert.equal(await slot(null), 'available');
  assert.equal((await book('05320000002', ahmet)).status, 409);

  // "Fark etmez" goes to the free usta; then the hour is full for everyone.
  const a2 = await book('05320000003', null);
  assert.equal(a2.status, 201);
  assert.equal(a2.body.appointment.staff_name, 'Mehmet Usta');
  assert.equal(await slot(null), 'busy');
  assert.equal((await book('05320000004', null)).status, 409);

  // An unknown or other shop's usta is refused.
  assert.equal((await j(`/api/b/usta-berber/slots?date=${date}&serviceId=${svc.id}&staffId=999999`)).status, 404);
  assert.equal((await book('05320000005', 999999, '15:00')).status, 400);

  // Mehmet's day off closes only his calendar.
  await j('/api/admin/blocks', { method: 'POST', headers: { cookie }, body: { date, start: '15:00', end: '17:00', reason: 'İzin', staffId: mehmet } });
  assert.equal(await slot(mehmet, '15:00'), 'closed');
  assert.equal(await slot(ahmet, '15:00'), 'available');
  assert.equal(await slot(null, '15:00'), 'available');
  // A whole-shop block closes everyone.
  await j('/api/admin/blocks', { method: 'POST', headers: { cookie }, body: { date, start: '18:00', end: '19:00' } });
  assert.equal(await slot(ahmet, '18:00'), 'closed');
  assert.equal(await slot(null, '18:00'), 'closed');

  // A walk-in without an usta takes the free one; the panel list shows who.
  await j('/api/admin/appointments', { method: 'POST', headers: { cookie }, body: { serviceId: svc.id, date, time: '16:00', name: 'Kapıdan' } });
  const list = (await j(`/api/admin/appointments?from=${date}&to=${date}`, { headers: { cookie } })).body.appointments;
  assert.equal(list.find((a) => a.start === '16:00').staff_name, 'Ahmet Usta'); // Mehmet is off at 16:00

  // An usta with upcoming bookings can be neither deleted nor deactivated.
  assert.equal((await j(`/api/admin/staff/${ahmet}`, { method: 'DELETE', headers: { cookie } })).status, 409);
  assert.equal((await j(`/api/admin/staff/${ahmet}`, { method: 'PUT', headers: { cookie }, body: { active: false } })).status, 409);
  // Another shop cannot touch these ustas.
  const other = (await j('/api/admin/login', { method: 'POST', body: { slug: 'bildirim-berber', password: 'bildirim2026' } })).headers.get('set-cookie').split(';')[0];
  assert.equal((await j(`/api/admin/staff/${mehmet}`, { method: 'PUT', headers: { cookie: other }, body: { name: 'Hack' } })).status, 404);
  assert.equal((await j(`/api/admin/staff/${mehmet}`, { method: 'DELETE', headers: { cookie: other } })).status, 404);
});

test('shops without staff keep the old single-calendar behaviour', async () => {
  const pub = (await j(`/api/b/${slug}`)).body.business;
  assert.deepEqual(pub.staff, []);
});

// ---------- SaaS: sign-up, subscription, operator panel ----------
const cookieOf = (res, name) => res.headers.getSetCookie().map((c) => c.split(';')[0]).find((c) => c.startsWith(`${name}=`));
const signupBody = (o = {}) => ({ name: 'Yeni Usta Berber', slug: 'yeni-usta', phone: '0532 444 55 66', email: 'yeni@example.com', password: 'guvenliSifre42', terms: true, ...o });

test('self-service sign-up opens a 30-day trial and signs the owner in', async () => {
  resetLimits();
  const check = await j('/api/signup/slug?name=Yeni%20Usta%20Berber');
  assert.equal(check.body.slug, 'yeni-usta-berber');
  assert.equal(check.body.available, true);
  assert.equal((await j('/api/signup/slug?slug=admin')).body.available, false);
  assert.equal((await j(`/api/signup/slug?slug=${slug}`)).body.available, false);

  assert.equal((await j('/api/signup', { method: 'POST', body: signupBody({ terms: false }) })).status, 400);
  assert.equal((await j('/api/signup', { method: 'POST', body: signupBody({ password: 'kisa1' }) })).status, 400);
  resetLimits();
  assert.equal((await j('/api/signup', { method: 'POST', body: signupBody({ website: 'http://spam' }) })).status, 400);
  assert.equal((await j('/api/signup', { method: 'POST', body: signupBody({ slug: 'kayit' }) })).status, 409);

  resetLimits();
  const ok = await j('/api/signup', { method: 'POST', body: signupBody() });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.slug, 'yeni-usta');
  const cookie = cookieOf(ok, 'sid');
  const me = (await j('/api/admin/me', { headers: { cookie } })).body;
  assert.equal(me.business.slug, 'yeni-usta');
  assert.equal(me.business.phone, '+905324445566');
  assert.equal(me.subscription.state, 'trial');
  assert.equal(me.subscription.daysLeft, 30);
  assert.ok(me.subscription.price > 0);
  assert.equal((await j('/api/b/yeni-usta')).body.business.bookingOpen, true);
  assert.ok(fs.readdirSync(process.env.OUTBOX_DIR).some((f) => f.includes('yeni@example.com')), 'welcome mail written');

  resetLimits();
  const sameMail = await j('/api/signup', { method: 'POST', body: signupBody({ slug: 'baska-adres' }) });
  assert.equal(sameMail.status, 409, 'one trial per e-mail');
  // Shops made by hand (CLI) are not billed.
  createBusiness({ slug: 'elle-berber', name: 'Elle Berber', password: 'elleSifre2026' });
  const manual = (await j('/api/admin/login', { method: 'POST', body: { slug: 'elle-berber', password: 'elleSifre2026' } }));
  const mine = (await j('/api/admin/me', { headers: { cookie: cookieOf(manual, 'sid') } })).body;
  assert.equal(mine.subscription.state, 'managed');
  resetLimits();
});

test('an unpaid shop keeps a grace period, then stops taking bookings', async () => {
  const { db } = require('../src/db');
  const { DAY } = require('../src/accounts');
  createBusiness({ slug: 'borclu-berber', name: 'Borçlu Berber', password: 'borcluSifre77', trial: true });
  const svc = (await j('/api/b/borclu-berber/services')).body.services[0];
  const date = openDay();
  const book = (time, phone) => j('/api/b/borclu-berber/appointments', { method: 'POST', body: { serviceId: svc.id, date, time, name: 'Ali Veli', phone, terms: true } });

  db.prepare('UPDATE businesses SET paid_until = ? WHERE slug = ?').run(Date.now() - DAY, 'borclu-berber'); // 1 day late: grace
  resetLimits();
  assert.equal((await book('11:00', '05321110001')).status, 201);

  db.prepare('UPDATE businesses SET paid_until = ? WHERE slug = ?').run(Date.now() - 5 * DAY, 'borclu-berber'); // past grace
  const closed = await book('12:00', '05321110002');
  assert.equal(closed.status, 403);
  assert.equal((await j('/api/b/borclu-berber')).body.business.bookingOpen, false);
  const slots = (await j(`/api/b/borclu-berber/slots?date=${date}&serviceId=${svc.id}`)).body;
  assert.equal(slots.closed, true);
  assert.deepEqual(slots.slots, []);
  assert.equal((await j(`/api/b/borclu-berber/first-slot?serviceId=${svc.id}`)).body.slot, null);
  resetLimits();
});

test('expiry notice mail goes out once, 3 days before the end', async () => {
  const { db } = require('../src/db');
  const { DAY } = require('../src/accounts');
  const { sendExpiryNotices } = require('../src/jobs');
  createBusiness({ slug: 'bitecek-berber', name: 'Bitecek Berber', password: 'biteSifre123', ownerEmail: 'bitecek@example.com', trial: true });
  db.prepare('UPDATE businesses SET paid_until = ? WHERE slug = ?').run(Date.now() + 2 * DAY, 'bitecek-berber');
  assert.equal(sendExpiryNotices(), 1);
  assert.equal(sendExpiryNotices(), 0, 'not twice for the same period');
});

test('operator panel: off without a password, then login, list and extend', async () => {
  const { hashPassword } = require('../src/auth');
  const superFile = path.join(dir, 'super.json');
  resetLimits();
  assert.equal((await j('/api/super/login', { method: 'POST', body: { password: 'x' } })).status, 404);
  assert.equal((await j('/api/super/businesses')).status, 401);
  fs.writeFileSync(superFile, JSON.stringify({ hash: hashPassword('yonetimSifresi2026!') }));
  assert.equal((await j('/api/super/login', { method: 'POST', body: { password: 'yanlis-sifre-1' } })).status, 401);
  const ok = await j('/api/super/login', { method: 'POST', body: { password: 'yonetimSifresi2026!' } });
  assert.equal(ok.status, 200);
  const cookie = cookieOf(ok, 'sup');
  // A shop owner's session is not an operator session.
  assert.equal((await j('/api/super/businesses', { headers: { cookie: cookie.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')) } })).status, 401);

  const list = (await j('/api/super/businesses', { headers: { cookie } })).body.businesses;
  const late = list.find((b) => b.slug === 'borclu-berber');
  assert.equal(late.state, 'expired');
  const ext = await j(`/api/super/businesses/${late.id}/extend`, { method: 'POST', headers: { cookie }, body: { days: 30 } });
  assert.equal(ext.body.subscription.state, 'active');
  assert.equal(ext.body.subscription.daysLeft, 30, 'counted from today, not from the old end');
  assert.equal((await j('/api/b/borclu-berber')).body.business.bookingOpen, true);
  assert.equal((await j(`/api/super/businesses/${late.id}/extend`, { method: 'POST', headers: { cookie }, body: { days: 9999 } })).status, 400);

  const free = await j(`/api/super/businesses/${late.id}/billing`, { method: 'POST', headers: { cookie }, body: { managed: true } });
  assert.equal(free.body.subscription.state, 'managed');

  // A new password ends old operator sessions.
  fs.writeFileSync(superFile, JSON.stringify({ hash: hashPassword('baskaYonetim2027!') }));
  assert.equal((await j('/api/super/businesses', { headers: { cookie } })).status, 401);
  fs.unlinkSync(superFile);
  resetLimits();
});

test('sign-up, operator and terms pages are served', async () => {
  for (const p of ['/kayit', '/yonetim', '/sartlar', '/signup.js', '/super.js']) {
    assert.equal((await fetch(base + p)).status, 200, p);
  }
  const site = (await j('/api/site')).body;
  assert.ok(site.price > 0 && site.trialDays > 0);
});
