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
delete process.env.SMTP_HOST;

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
  for (let i = 0; i < 5; i++) {
    const r = await j('/api/admin/login', { method: 'POST', body: { slug: 'kilit-berber', password: 'yanlis' + i } });
    assert.equal(r.status, 401);
  }
  resetLimits(); // simulate a new IP: per-business lock must still hold
  const locked = await j('/api/admin/login', { method: 'POST', body: { slug: 'kilit-berber', password: 'dogruSifre2026' } });
  assert.equal(locked.status, 429);
  assert.match(locked.body.error, /kilitli/);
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
