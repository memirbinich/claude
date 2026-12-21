'use strict';
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');

const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const express = require('express');
const { db, tx } = require('./db');
const { slotsFor, firstAvailable, isBookable, assignStaff, activeStaff } = require('./slots');
const mail = require('./mail');
const { nowLocal, toMin, toHHMM, isDate, addDays, DAY_KEYS, trDate } = require('./time');
const { verifyPassword, hashPassword } = require('./auth');
const privacy = require('./privacy');
const photos = require('./photos');
const push = require('./push');
const QRCode = require('qrcode');
const accounts = require('./accounts');
const { securityHeaders, sameOrigin, rateLimit, passwordProblem, HTTPS } = require('./security');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.SESSION_SECRET) {
  if (String(process.env.BASE_URL || '').startsWith('https://')) {
    console.error('[hata] Yayında SESSION_SECRET zorunludur. .env dosyasına uzun rastgele bir değer yazın.');
    process.exit(1);
  }
  console.warn('[uyarı] SESSION_SECRET ayarlı değil; yeniden başlatınca panel oturumları düşer.');
}

app.disable('x-powered-by');
// Only trust X-Forwarded-For when we are really behind a reverse proxy (e.g. TRUST_PROXY=1 on Render/Nginx);
// otherwise a client could spoof its IP and dodge the rate limits.
app.set('trust proxy', process.env.TRUST_PROXY ? (Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY) : false);
app.use(securityHeaders);
app.use('/api', sameOrigin);
app.use(express.json({ limit: '50kb' }));
app.use(express.static(path.join(__dirname, '..', 'public'), { index: false, maxAge: '1h' }));
// Uploaded photos: random names, immutable content, never executable.
app.use('/u', express.static(photos.UPLOAD_DIR, {
  maxAge: '30d', immutable: true, index: false, dotfiles: 'deny',
  setHeaders: (res) => res.set({ 'Content-Type': 'image/webp', 'Content-Security-Policy': "default-src 'none'" }),
}));
app.use('/vendor/leaflet', express.static(path.join(__dirname, '..', 'node_modules', 'leaflet', 'dist'), { maxAge: '7d' }));

// ---------- helpers ----------
const { RESERVED } = accounts;
const bySlug = db.prepare('SELECT * FROM businesses WHERE slug = ?');
const byId = db.prepare('SELECT * FROM businesses WHERE id = ?');
const clean = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const bad = (res, msg, code = 400) => res.status(code).json({ ok: false, error: msg });

function loadBiz(req, res, next) {
  const biz = bySlug.get(String(req.params.slug || '').toLowerCase());
  if (!biz) return bad(res, 'İşletme bulunamadı', 404);
  req.biz = biz;
  next();
}

function publicBiz(b) {
  const stats = db.prepare('SELECT COUNT(*) n, ROUND(AVG(rating), 1) avg FROM reviews WHERE business_id = ?').get(b.id);
  return {
    slug: b.slug, name: b.name, tagline: b.tagline, about: b.about, phone: b.phone, whatsapp: b.whatsapp,
    address: b.address, city: b.city, district: b.district, lat: b.lat, lng: b.lng, accent: b.accent,
    instagram: b.instagram, terms: b.terms, publicEmail: b.public_email, legalName: b.legal_name, taxInfo: b.tax_info, noShowLimit: b.no_show_limit, isDemo: Boolean(b.is_demo), retentionMonths: b.retention_months, hours: JSON.parse(b.hours_json), slotInterval: b.slot_interval,
    bookingDays: b.booking_days, today: nowLocal().date, now: nowLocal().minutes,
    rating: { count: stats.n, average: stats.avg || 0 },
    photos: photos.photosFor(b.id),
    staff: activeStaff(b.id),
    bookingOpen: accounts.subscription(b).open,
  };
}

/** "staffId" from a request: null for "any usta", a valid active usta id, or false when invalid. */
function staffParam(biz, raw) {
  if (raw == null || raw === '' || raw === 'any') return null;
  const id = Number(raw);
  return activeStaff(biz.id).some((p) => p.id === id) ? id : false;
}

function normalizePhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('90')) d = d.slice(2);
  if (d.startsWith('0')) d = d.slice(1);
  return /^5\d{9}$/.test(d) ? `+90${d}` : null;
}

// Signed session cookie: "<businessId>.<sessionVersion>.<expiry>.<hmac>".
// Bumping businesses.session_version (password change, "log out everywhere") revokes every cookie.
const SESSION_DAYS = 7;
const sign = (v) => crypto.createHmac('sha256', SECRET).update(v).digest('base64url');
const COOKIE = { httpOnly: true, sameSite: 'strict', secure: HTTPS, path: '/' };
function issueSession(res, biz) {
  const v = `${biz.id}.${biz.session_version}.${Date.now() + SESSION_DAYS * 864e5}`;
  res.cookie('sid', `${v}.${sign(v)}`, { ...COOKIE, maxAge: SESSION_DAYS * 864e5 });
}
function readSession(req) {
  const raw = (req.headers.cookie || '').split(';').map((c) => c.trim()).find((c) => c.startsWith('sid='));
  if (!raw) return null;
  let val;
  try { val = decodeURIComponent(raw.slice(4)); } catch { return null; }
  const i = val.lastIndexOf('.');
  if (i <= 0) return null;
  const body = val.slice(0, i);
  const expected = Buffer.from(sign(body));
  const given = Buffer.from(val.slice(i + 1));
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  const [id, ver, exp] = body.split('.').map(Number);
  return exp > Date.now() ? { id, ver } : null;
}
// "Trusted device" cookie, set on every successful login. A device that has signed in before
// skips the per-business lock, so a stranger typing wrong passwords cannot lock the real owner out.
// It is bound to session_version, so "log out everywhere" and password changes revoke it too.
const DEVICE = { ...COOKIE, path: '/api/admin', maxAge: 365 * 864e5 };
function issueDevice(res, biz) {
  const v = `${biz.id}.${biz.session_version}.${crypto.randomBytes(9).toString('base64url')}`;
  res.cookie('dev', `${v}.${sign(`dev.${v}`)}`, DEVICE);
}
function trustedDevice(req, biz) {
  const raw = (req.headers.cookie || '').split(';').map((c) => c.trim()).find((c) => c.startsWith('dev='));
  if (!raw || !biz) return false;
  let val;
  try { val = decodeURIComponent(raw.slice(4)); } catch { return false; }
  const i = val.lastIndexOf('.');
  if (i <= 0) return false;
  const body = val.slice(0, i);
  const expected = Buffer.from(sign(`dev.${body}`));
  const given = Buffer.from(val.slice(i + 1));
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return false;
  const [id, ver] = body.split('.').map(Number);
  return id === biz.id && ver === biz.session_version;
}

function requireAdmin(req, res, next) {
  const sess = readSession(req);
  const biz = sess && byId.get(sess.id);
  if (!biz || biz.session_version !== sess.ver) return bad(res, 'Oturum gerekli', 401);
  req.biz = biz;
  next();
}

// Appointment row with its usta's name (staff_name is null in shops without staff).
const apptSql = 'SELECT a.*, s.name AS staff_name FROM appointments a LEFT JOIN staff s ON s.id = a.staff_id';

function apptView(a) {
  return { ...a, start: toHHMM(a.start_min), end: toHHMM(a.end_min), token: undefined };
}

// ---------- public API ----------
app.get('/api/b/:slug', loadBiz, (req, res) => res.json({ ok: true, business: publicBiz(req.biz) }));

app.get('/api/b/:slug/services', loadBiz, (req, res) => {
  const services = db.prepare('SELECT id, name, description, price, original_price, duration FROM services WHERE business_id = ? AND active = 1 ORDER BY sort, id').all(req.biz.id);
  res.json({ ok: true, services });
});

app.get('/api/b/:slug/reviews', loadBiz, (req, res) => {
  const mask = (n) => n.split(/\s+/).map((w) => w[0] + '*'.repeat(Math.max(1, w.length - 1))).join(' ');
  const rows = db.prepare('SELECT service_name, customer_name, rating, comment, created_at, appointment_id IS NOT NULL AS verified FROM reviews WHERE business_id = ? ORDER BY id DESC LIMIT 30').all(req.biz.id);
  res.json({ ok: true, reviews: rows.map((r) => ({ ...r, customer_name: mask(r.customer_name) })) });
});

function serviceFor(biz, id) {
  return db.prepare('SELECT * FROM services WHERE id = ? AND business_id = ? AND active = 1').get(Number(id), biz.id);
}

app.get('/api/b/:slug/slots', loadBiz, (req, res) => {
  const { date, serviceId } = req.query;
  const svc = serviceFor(req.biz, serviceId);
  if (!svc) return bad(res, 'Hizmet bulunamadı', 404);
  if (!isDate(date)) return bad(res, 'Geçersiz tarih');
  const today = nowLocal().date;
  if (date < today || date > addDays(today, req.biz.booking_days - 1)) return bad(res, 'Bu tarih için randevu alınamaz');
  const staffId = staffParam(req.biz, req.query.staffId);
  if (staffId === false) return bad(res, 'Usta bulunamadı', 404);
  if (!accounts.subscription(req.biz).open) return res.json({ ok: true, date, slots: [], closed: true });
  res.json({ ok: true, date, ...slotsFor(req.biz, date, svc.duration, nowLocal(), staffId) });
});

app.get('/api/b/:slug/first-slot', loadBiz, (req, res) => {
  const svc = serviceFor(req.biz, req.query.serviceId);
  if (!svc) return bad(res, 'Hizmet bulunamadı', 404);
  const staffId = staffParam(req.biz, req.query.staffId);
  if (staffId === false) return bad(res, 'Usta bulunamadı', 404);
  if (!accounts.subscription(req.biz).open) return res.json({ ok: true, slot: null });
  res.json({ ok: true, slot: firstAvailable(req.biz, svc.duration, staffId) });
});

app.post('/api/b/:slug/appointments', rateLimit('book', 8, 10 * 60e3), loadBiz, async (req, res) => {
  const b = req.body || {};
  if (!accounts.subscription(req.biz).open) return bad(res, 'Bu işletme şu an online randevu almıyor. Lütfen işletmeyi arayın.', 403);
  const svc = serviceFor(req.biz, b.serviceId);
  const name = clean(b.name, 80);
  const phone = normalizePhone(b.phone);
  const email = clean(b.email, 120).toLowerCase();
  const notes = clean(b.notes, 500);
  if (!svc) return bad(res, 'Hizmet bulunamadı');
  if (!isDate(b.date) || !/^\d{2}:\d{2}$/.test(b.time || '')) return bad(res, 'Tarih/saat geçersiz');
  const today = nowLocal().date;
  if (b.date < today || b.date > addDays(today, req.biz.booking_days - 1)) return bad(res, 'Bu tarih için randevu alınamaz');
  if (name.length < 3) return bad(res, 'Lütfen adınızı ve soyadınızı girin');
  if (!phone) return bad(res, 'Geçerli bir cep telefonu girin (5XX XXX XX XX)');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad(res, 'E-posta adresi geçersiz');
  if (!b.terms) return bad(res, 'Randevu koşullarını kabul etmelisiniz');
  if (b.website) return bad(res, 'Geçersiz istek'); // honeypot
  const wantStaff = staffParam(req.biz, b.staffId);
  if (wantStaff === false) return bad(res, 'Seçilen usta bulunamadı, lütfen yeniden seçin');
  if (req.biz.no_show_limit > 0) {
    const misses = db.prepare("SELECT COUNT(*) n FROM appointments WHERE business_id = ? AND phone = ? AND status = 'no_show'").get(req.biz.id, phone).n;
    if (misses >= req.biz.no_show_limit) return bad(res, 'Bu numarayla online randevu alınamıyor. Lütfen randevu için işletmeyi arayın.', 403);
  }

  const start = toMin(b.time);
  let appt;
  try {
    appt = tx(() => {
      const full = () => Object.assign(new Error('Bu saat az önce doldu, lütfen başka bir saat seçin'), { userFacing: true });
      if (!isBookable(req.biz, b.date, start, svc.duration, wantStaff)) throw full();
      const staffId = assignStaff(req.biz, b.date, start, svc.duration, wantStaff);
      if (staffId === undefined) throw full();
      // One active future booking per phone per day stops accidental double-submits.
      const dup = db.prepare("SELECT 1 FROM appointments WHERE business_id = ? AND phone = ? AND date = ? AND status = 'confirmed'").get(req.biz.id, phone, b.date);
      if (dup) throw Object.assign(new Error('Bu telefon numarasıyla o güne zaten bir randevunuz var'), { userFacing: true });
      const token = crypto.randomBytes(18).toString('base64url');
      const r = db.prepare(`INSERT INTO appointments (business_id, service_id, service_name, price, date, start_min, end_min, name, phone, email, notes, token, staff_id)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(req.biz.id, svc.id, svc.name, svc.price, b.date, start, start + svc.duration, name, phone, email, notes, token, staffId);
      return db.prepare(apptSql + ' WHERE a.id = ?').get(r.lastInsertRowid);
    });
  } catch (e) {
    if (e.userFacing) return bad(res, e.message, 409);
    throw e;
  }
  mail.bookingConfirmed(req.biz, appt);
  push.notify(req.biz.id, { title: `Yeni randevu: ${appt.name}`, body: `${trDate(appt.date)} ${toHHMM(appt.start_min)} · ${appt.service_name}${appt.staff_name ? ` · ${appt.staff_name}` : ''}` });
  res.status(201).json({ ok: true, appointment: { ...apptView(appt), token: appt.token } });
});

// Customer self-service via the private link in their e-mail.
const byToken = db.prepare(apptSql + ' WHERE a.token = ?');
app.get('/api/r/:token', rateLimit('token-read', 60, 10 * 60e3), (req, res) => {
  const a = byToken.get(req.params.token);
  if (!a) return bad(res, 'Randevu bulunamadı', 404);
  const biz = byId.get(a.business_id);
  const now = nowLocal();
  const upcoming = a.date > now.date || (a.date === now.date && a.start_min > now.minutes);
  const canReview = a.status !== 'cancelled' && !a.reviewed && !upcoming;
  res.json({ ok: true, appointment: { ...apptView(a), canCancel: a.status === 'confirmed' && upcoming, canReview }, business: publicBiz(biz) });
});

app.post('/api/r/:token/cancel', rateLimit('token', 20, 10 * 60e3), (req, res) => {
  const a = byToken.get(req.params.token);
  if (!a) return bad(res, 'Randevu bulunamadı', 404);
  const now = nowLocal();
  if (a.status !== 'confirmed' || !(a.date > now.date || (a.date === now.date && a.start_min > now.minutes))) return bad(res, 'Bu randevu iptal edilemez');
  db.prepare("UPDATE appointments SET status = 'cancelled' WHERE id = ?").run(a.id);
  mail.bookingCancelled(byId.get(a.business_id), a, 'customer');
  push.notify(a.business_id, { title: `Randevu iptal edildi: ${a.name}`, body: `${trDate(a.date)} ${toHHMM(a.start_min)} · ${a.service_name}` });
  res.json({ ok: true });
});

app.post('/api/r/:token/review', rateLimit('token', 20, 10 * 60e3), (req, res) => {
  const a = byToken.get(req.params.token);
  if (!a) return bad(res, 'Randevu bulunamadı', 404);
  const rating = Number(req.body?.rating);
  if (!(rating >= 1 && rating <= 5 && Number.isInteger(rating))) return bad(res, 'Puan 1-5 arası olmalı');
  if (a.reviewed || a.status === 'cancelled') return bad(res, 'Bu randevu için değerlendirme yapılamaz');
  const now = nowLocal();
  if (a.date > now.date || (a.date === now.date && a.start_min > now.minutes)) return bad(res, 'Randevu saatinden sonra değerlendirebilirsiniz');
  tx(() => {
    db.prepare('INSERT INTO reviews (business_id, appointment_id, service_name, customer_name, rating, comment) VALUES (?,?,?,?,?,?)')
      .run(a.business_id, a.id, a.service_name, a.name, rating, clean(req.body?.comment, 500));
    db.prepare('UPDATE appointments SET reviewed = 1 WHERE id = ?').run(a.id);
  });
  res.json({ ok: true });
});

// ---------- admin API ----------
// Login protection: per-IP limit plus a per-business lock that survives IP hopping.
// 5 wrong passwords lock the account for 15 min, doubling on each further round (max 24 h).
const LOCK_AFTER = 5;
app.post('/api/admin/login', rateLimit('login', 20, 15 * 60e3), (req, res) => {
  const biz = bySlug.get(clean(req.body?.slug, 60).toLowerCase());
  const password = String(req.body?.password || '').slice(0, 200);
  const trusted = trustedDevice(req, biz);
  if (biz && !trusted && biz.locked_until > Date.now()) {
    const mins = Math.ceil((biz.locked_until - Date.now()) / 60e3);
    return bad(res, `Çok fazla hatalı deneme. Hesap ${mins} dakika kilitli.`, 429);
  }
  if (!biz || !verifyPassword(password, biz.admin_pass)) {
    if (biz && !trusted) { // a trusted device's typos only count against its own per-IP limit
      const failed = biz.failed_logins + 1;
      const rounds = Math.floor(failed / LOCK_AFTER);
      const lock = failed % LOCK_AFTER === 0 ? Date.now() + Math.min(15 * 60e3 * 2 ** (rounds - 1), 864e5) : 0;
      db.prepare('UPDATE businesses SET failed_logins = ?, locked_until = ? WHERE id = ?').run(failed, lock, biz.id);
      if (lock) console.warn(`[güvenlik] ${biz.slug} için ${failed} hatalı giriş, hesap kilitlendi (IP ${req.ip})`);
    } else {
      verifyPassword(password, 'scrypt$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='); // equalise timing
    }
    return bad(res, 'İşletme adresi veya şifre hatalı', 401);
  }
  const weak = passwordProblem(password, [biz.slug, biz.name]) ? 1 : 0;
  db.prepare('UPDATE businesses SET failed_logins = 0, locked_until = 0, weak_password = ? WHERE id = ?').run(weak, biz.id);
  issueSession(res, biz);
  issueDevice(res, biz);
  res.json({ ok: true });
});
// Forgotten password: a one-time link (30 min) goes to the owner's e-mail. The answer is the same
// whether or not the shop exists or has an e-mail, so it cannot be used to probe accounts.
const RESET_MS = 30 * 60e3;
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
app.post('/api/admin/forgot', rateLimit('forgot', 5, 60 * 60e3), (req, res) => {
  const biz = bySlug.get(clean(req.body?.slug, 60).toLowerCase());
  if (biz && biz.owner_email && !(biz.reset_expires > Date.now() + RESET_MS - 2 * 60e3)) { // at most one mail per 2 min
    const token = crypto.randomBytes(24).toString('base64url');
    db.prepare('UPDATE businesses SET reset_hash = ?, reset_expires = ? WHERE id = ?').run(sha256(token), Date.now() + RESET_MS, biz.id);
    mail.passwordReset(biz, token);
  }
  res.json({ ok: true, message: 'Bu işletmenin kayıtlı bir e-postası varsa şifre yenileme bağlantısı gönderildi. Gelen kutunuzu (ve spam klasörünü) kontrol edin.' });
});
app.post('/api/admin/reset', rateLimit('reset', 10, 15 * 60e3), (req, res) => {
  const token = String(req.body?.token || '').slice(0, 100);
  const next = String(req.body?.password || '').slice(0, 200);
  const biz = token && db.prepare("SELECT * FROM businesses WHERE reset_hash = ? AND reset_hash != '' AND reset_expires > ?").get(sha256(token), Date.now());
  if (!biz) return bad(res, 'Bağlantı geçersiz veya süresi dolmuş. Yeniden şifre yenileme isteyin.', 400);
  const problem = passwordProblem(next, [biz.slug, biz.name]);
  if (problem) return bad(res, problem);
  db.prepare(`UPDATE businesses SET admin_pass = ?, weak_password = 0, session_version = session_version + 1, reset_hash = '', reset_expires = 0,
    failed_logins = 0, locked_until = 0 WHERE id = ?`).run(hashPassword(next), biz.id);
  const fresh = byId.get(biz.id);
  issueSession(res, fresh);
  issueDevice(res, fresh);
  res.json({ ok: true, slug: fresh.slug });
});

app.post('/api/admin/logout', (req, res) => { res.clearCookie('sid', COOKIE); res.json({ ok: true }); });

app.post('/api/admin/logout-all', requireAdmin, (req, res) => {
  db.prepare('UPDATE businesses SET session_version = session_version + 1 WHERE id = ?').run(req.biz.id);
  res.clearCookie('sid', COOKIE);
  res.json({ ok: true });
});

app.post('/api/admin/password', requireAdmin, rateLimit('pw', 10, 15 * 60e3), (req, res) => {
  const current = String(req.body?.current || '');
  const next = String(req.body?.next || '');
  if (!verifyPassword(current, req.biz.admin_pass)) return bad(res, 'Mevcut şifre hatalı', 401);
  const problem = passwordProblem(next, [req.biz.slug, req.biz.name]);
  if (problem) return bad(res, problem);
  if (current === next) return bad(res, 'Yeni şifre eskisiyle aynı olamaz');
  db.prepare('UPDATE businesses SET admin_pass = ?, weak_password = 0, session_version = session_version + 1 WHERE id = ?')
    .run(hashPassword(next), req.biz.id);
  const fresh = byId.get(req.biz.id);
  issueSession(res, fresh); // keep this device signed in, drop all others
  issueDevice(res, fresh);
  res.json({ ok: true });
});

app.get('/api/admin/me', requireAdmin, (req, res) => {
  const b = req.biz;
  res.json({ ok: true, business: { ...publicBiz(b), ownerEmail: b.owner_email, capacity: b.capacity, minNotice: b.min_notice, reminders: Boolean(b.reminders), noShowLimit: b.no_show_limit, weakPassword: Boolean(b.weak_password) }, subscription: { ...accounts.subscription(b), ...payInfo() } });
});

// Push notifications for the owner's devices.
app.get('/api/admin/push', requireAdmin, (req, res) => res.json({ ok: true, publicKey: push.publicKey, devices: push.count(req.biz.id) }));
app.post('/api/admin/push', requireAdmin, rateLimit('push', 20, 15 * 60e3), (req, res) => {
  if (!push.subscribe(req.biz.id, req.body?.subscription)) return bad(res, 'Geçersiz bildirim aboneliği');
  res.json({ ok: true });
});
app.post('/api/admin/push/test', requireAdmin, rateLimit('push-test', 10, 15 * 60e3), async (req, res) => {
  await push.notify(req.biz.id, { title: 'Bildirimler açık ✂️', body: 'Yeni randevu gelince burada göreceksiniz.' });
  res.json({ ok: true });
});
app.delete('/api/admin/push', requireAdmin, (req, res) => { push.unsubscribe(req.biz.id, req.body?.endpoint); res.json({ ok: true }); });

// QR code (SVG) of the shop's booking page, for the printable poster.
app.get('/api/admin/qr.svg', requireAdmin, async (req, res) => {
  const svg = await QRCode.toString(`${mail.BASE_URL}/${req.biz.slug}`, { type: 'svg', errorCorrectionLevel: 'M', margin: 1 });
  res.type('image/svg+xml').set('Cache-Control', 'private, no-store').send(svg);
});

app.get('/api/admin/appointments', requireAdmin, (req, res) => {
  const from = isDate(req.query.from) ? req.query.from : nowLocal().date;
  const to = isDate(req.query.to) ? req.query.to : addDays(from, 0);
  const rows = db.prepare(`SELECT a.*, st.name AS staff_name, (SELECT COUNT(*) FROM appointments x WHERE x.business_id = a.business_id AND x.phone = a.phone AND a.phone != '-'
      AND x.status = 'no_show') AS no_shows FROM appointments a LEFT JOIN staff st ON st.id = a.staff_id
      WHERE a.business_id = ? AND a.date BETWEEN ? AND ? ORDER BY a.date, a.start_min`).all(req.biz.id, from, to);
  const blocks = db.prepare(`SELECT b.id, b.date, b.start_min, b.end_min, b.reason, b.staff_id, st.name AS staff_name FROM blocks b
      LEFT JOIN staff st ON st.id = b.staff_id WHERE b.business_id = ? AND b.date BETWEEN ? AND ? ORDER BY b.date, b.start_min`).all(req.biz.id, from, to);
  res.json({ ok: true, appointments: rows.map(apptView), blocks: blocks.map((x) => ({ ...x, start: toHHMM(x.start_min), end: toHHMM(x.end_min) })) });
});

app.get('/api/admin/stats', requireAdmin, (req, res) => {
  const today = nowLocal().date;
  const q = (sql, ...a) => db.prepare(sql).get(req.biz.id, ...a);
  res.json({
    ok: true,
    today: q("SELECT COUNT(*) n, COALESCE(SUM(price),0) revenue FROM appointments WHERE business_id = ? AND date = ? AND status != 'cancelled'", today),
    week: q("SELECT COUNT(*) n, COALESCE(SUM(price),0) revenue FROM appointments WHERE business_id = ? AND date BETWEEN ? AND ? AND status != 'cancelled'", today, addDays(today, 6)),
    month: q("SELECT COUNT(*) n, COALESCE(SUM(price),0) revenue FROM appointments WHERE business_id = ? AND substr(date,1,7) = ? AND status IN ('confirmed','completed')", today.slice(0, 7)),
  });
});

app.patch('/api/admin/appointments/:id', requireAdmin, async (req, res) => {
  const a = db.prepare('SELECT * FROM appointments WHERE id = ? AND business_id = ?').get(Number(req.params.id), req.biz.id);
  if (!a) return bad(res, 'Randevu bulunamadı', 404);
  const status = req.body?.status;
  if (!['confirmed', 'cancelled', 'completed', 'no_show'].includes(status)) return bad(res, 'Geçersiz durum');
  db.prepare('UPDATE appointments SET status = ? WHERE id = ?').run(status, a.id);
  if (status === 'cancelled' && a.status !== 'cancelled') mail.bookingCancelled(req.biz, a, 'business');
  if (status === 'completed' && a.status !== 'completed') mail.reviewRequest(req.biz, a);
  res.json({ ok: true });
});

// Walk-in / phone bookings entered by the barber.
app.post('/api/admin/appointments', requireAdmin, (req, res) => {
  const b = req.body || {};
  const svc = serviceFor(req.biz, b.serviceId);
  if (!svc || !isDate(b.date) || !/^\d{2}:\d{2}$/.test(b.time || '')) return bad(res, 'Hizmet, tarih ve saat gerekli');
  const name = clean(b.name, 80) || 'Kapıdan müşteri';
  const phone = normalizePhone(b.phone) || clean(b.phone, 20) || '-';
  const start = toMin(b.time);
  const want = staffParam(req.biz, b.staffId);
  if (want === false) return bad(res, 'Usta bulunamadı');
  // The owner may overbook on purpose; "any usta" takes whoever is free, else stays unassigned.
  const staffId = want ?? (assignStaff(req.biz, b.date, start, svc.duration) || null);
  db.prepare(`INSERT INTO appointments (business_id, service_id, service_name, price, date, start_min, end_min, name, phone, email, notes, token, staff_id)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(req.biz.id, svc.id, svc.name, svc.price, b.date, start, start + svc.duration, name, phone, clean(b.email, 120), clean(b.notes, 500), crypto.randomBytes(18).toString('base64url'), staffId);
  res.status(201).json({ ok: true });
});

app.post('/api/admin/blocks', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!isDate(b.date) || !/^\d{2}:\d{2}$/.test(b.start || '') || !/^\d{2}:\d{2}$/.test(b.end || '') || toMin(b.end) <= toMin(b.start)) return bad(res, 'Geçerli tarih ve saat aralığı girin');
  const staffId = staffParam(req.biz, b.staffId);
  if (staffId === false) return bad(res, 'Usta bulunamadı');
  db.prepare('INSERT INTO blocks (business_id, date, start_min, end_min, reason, staff_id) VALUES (?,?,?,?,?,?)').run(req.biz.id, b.date, toMin(b.start), toMin(b.end), clean(b.reason, 100), staffId);
  res.status(201).json({ ok: true });
});
app.delete('/api/admin/blocks/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM blocks WHERE id = ? AND business_id = ?').run(Number(req.params.id), req.biz.id);
  res.json({ ok: true });
});

// ---------- staff (ustalar) ----------
const staffOf = (biz, id) => db.prepare('SELECT * FROM staff WHERE id = ? AND business_id = ?').get(Number(id), biz.id);
app.get('/api/admin/staff', requireAdmin, (req, res) => {
  res.json({ ok: true, staff: db.prepare(`SELECT s.*, (SELECT COUNT(*) FROM appointments a WHERE a.staff_id = s.id AND a.status = 'confirmed' AND a.date >= ?) AS upcoming
    FROM staff s WHERE s.business_id = ? ORDER BY s.sort, s.id`).all(nowLocal().date, req.biz.id) });
});
app.post('/api/admin/staff', requireAdmin, (req, res) => {
  const name = clean(req.body?.name, 40);
  if (name.length < 2) return bad(res, 'Usta adını yazın');
  if (db.prepare('SELECT COUNT(*) n FROM staff WHERE business_id = ?').get(req.biz.id).n >= 30) return bad(res, 'En fazla 30 usta eklenebilir');
  const sort = db.prepare('SELECT COALESCE(MAX(sort), -1) + 1 s FROM staff WHERE business_id = ?').get(req.biz.id).s;
  const r = db.prepare('INSERT INTO staff (business_id, name, title, sort) VALUES (?,?,?,?)').run(req.biz.id, name, clean(req.body?.title, 40), sort);
  res.status(201).json({ ok: true, id: Number(r.lastInsertRowid) });
});
app.put('/api/admin/staff/:id', requireAdmin, (req, res) => {
  const s = staffOf(req.biz, req.params.id);
  if (!s) return bad(res, 'Usta bulunamadı', 404);
  const b = req.body || {};
  const name = b.name === undefined ? s.name : clean(b.name, 40);
  if (name.length < 2) return bad(res, 'Usta adını yazın');
  if (b.active === false && s.active) {
    const upcoming = db.prepare("SELECT COUNT(*) n FROM appointments WHERE staff_id = ? AND status = 'confirmed' AND date >= ?").get(s.id, nowLocal().date).n;
    if (upcoming) return bad(res, `Bu ustanın ${upcoming} yaklaşan randevusu var. Önce o randevuları iptal edin.`, 409);
  }
  db.prepare('UPDATE staff SET name = ?, title = ?, active = ?, sort = ? WHERE id = ?').run(
    name, b.title === undefined ? s.title : clean(b.title, 40), b.active === undefined ? s.active : (b.active ? 1 : 0),
    Number.isInteger(b.sort) ? b.sort : s.sort, s.id);
  res.json({ ok: true });
});
app.delete('/api/admin/staff/:id', requireAdmin, (req, res) => {
  const s = staffOf(req.biz, req.params.id);
  if (!s) return bad(res, 'Usta bulunamadı', 404);
  // Past bookings keep their history (staff_id becomes NULL); upcoming ones must be moved first.
  const upcoming = db.prepare("SELECT COUNT(*) n FROM appointments WHERE staff_id = ? AND status = 'confirmed' AND date >= ?").get(s.id, nowLocal().date).n;
  if (upcoming) return bad(res, `Bu ustanın ${upcoming} yaklaşan randevusu var. Önce o randevuları iptal edin ya da ustayı "pasif" yapın.`, 409);
  db.prepare('DELETE FROM staff WHERE id = ?').run(s.id);
  res.json({ ok: true });
});

app.get('/api/admin/services', requireAdmin, (req, res) => {
  res.json({ ok: true, services: db.prepare('SELECT * FROM services WHERE business_id = ? ORDER BY sort, id').all(req.biz.id) });
});
function serviceFields(body) {
  const num = (v) => (v === '' || v == null ? null : Math.max(0, Math.round(Number(v)) || 0));
  return {
    name: clean(body.name, 80), description: clean(body.description, 300), price: num(body.price),
    original_price: num(body.original_price), duration: Math.min(480, Math.max(5, Number(body.duration) || 30)),
    sort: Number(body.sort) || 0, active: body.active === false || body.active === 0 ? 0 : 1,
  };
}
app.post('/api/admin/services', requireAdmin, (req, res) => {
  const f = serviceFields(req.body || {});
  if (!f.name) return bad(res, 'Hizmet adı gerekli');
  db.prepare('INSERT INTO services (business_id, name, description, price, original_price, duration, sort, active) VALUES (?,?,?,?,?,?,?,?)')
    .run(req.biz.id, f.name, f.description, f.price, f.original_price, f.duration, f.sort, f.active);
  res.status(201).json({ ok: true });
});
app.put('/api/admin/services/:id', requireAdmin, (req, res) => {
  const f = serviceFields(req.body || {});
  if (!f.name) return bad(res, 'Hizmet adı gerekli');
  db.prepare('UPDATE services SET name=?, description=?, price=?, original_price=?, duration=?, sort=?, active=? WHERE id=? AND business_id=?')
    .run(f.name, f.description, f.price, f.original_price, f.duration, f.sort, f.active, Number(req.params.id), req.biz.id);
  res.json({ ok: true });
});
app.delete('/api/admin/services/:id', requireAdmin, (req, res) => {
  db.prepare('UPDATE services SET active = 0 WHERE id = ? AND business_id = ?').run(Number(req.params.id), req.biz.id);
  res.json({ ok: true });
});

app.put('/api/admin/business', requireAdmin, (req, res) => {
  const b = req.body || {};
  const hours = {};
  for (const k of DAY_KEYS) {
    const h = b.hours?.[k] || {};
    const valid = /^\d{2}:\d{2}$/.test(h.start || '') && /^\d{2}:\d{2}$/.test(h.end || '') && toMin(h.end) > toMin(h.start);
    hours[k] = h.isOpen && valid ? { isOpen: true, start: h.start, end: h.end } : { isOpen: false, start: '', end: '' };
  }
  const num = (v, d, lo, hi) => { const n = Number(v); return Math.min(hi, Math.max(lo, v === '' || !Number.isFinite(n) ? d : Math.round(n))); };
  const float = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));
  const accent = /^#[0-9a-f]{6}$/i.test(b.accent || '') ? b.accent : req.biz.accent;
  db.prepare(`UPDATE businesses SET name=?, tagline=?, about=?, phone=?, whatsapp=?, address=?, city=?, district=?, lat=?, lng=?, owner_email=?,
    instagram=?, terms=?, accent=?, hours_json=?, slot_interval=?, booking_days=?, capacity=?, min_notice=?,
    public_email=?, legal_name=?, tax_info=?, retention_months=?, reminders=?, no_show_limit=? WHERE id=?`).run(
    clean(b.name, 80) || req.biz.name, clean(b.tagline, 160), clean(b.about, 2000), clean(b.phone, 20), clean(b.whatsapp, 20), clean(b.address, 200),
    clean(b.city, 60), clean(b.district, 60), float(b.lat), float(b.lng), clean(b.ownerEmail, 120), clean(b.instagram, 60), clean(b.terms, 1000), accent,
    JSON.stringify(hours), num(b.slotInterval, 30, 5, 120), num(b.bookingDays, 14, 1, 60), num(b.capacity, 1, 1, 20), num(b.minNotice, 30, 0, 1440),
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean(b.publicEmail, 120)) ? clean(b.publicEmail, 120) : '', clean(b.legalName, 160), clean(b.taxInfo, 160), num(b.retentionMonths, 12, 1, 120), b.reminders === false ? 0 : 1, num(b.noShowLimit, 3, 0, 20), req.biz.id);
  res.json({ ok: true });
});

// Photos: raw image body (no multipart parser needed); kind = logo | cover | gallery.
const rawImage = express.raw({ type: ['image/*', 'application/octet-stream'], limit: photos.MAX_BYTES + 1024 });
app.post('/api/admin/photos', requireAdmin, rateLimit('upload', 60, 15 * 60e3), rawImage, async (req, res) => {
  try {
    const id = await photos.savePhoto(req.biz.id, String(req.query.kind || ''), Buffer.isBuffer(req.body) ? req.body : null, clean(req.query.caption, 120));
    res.status(201).json({ ok: true, id, photos: photos.photosFor(req.biz.id) });
  } catch (e) {
    if (e.userFacing) return bad(res, e.message);
    throw e;
  }
});
app.patch('/api/admin/photos/:id', requireAdmin, (req, res) => {
  photos.updatePhoto(req.biz.id, Number(req.params.id), req.body || {});
  res.json({ ok: true, photos: photos.photosFor(req.biz.id) });
});
app.delete('/api/admin/photos/:id', requireAdmin, (req, res) => {
  if (!photos.deletePhoto(req.biz.id, Number(req.params.id))) return bad(res, 'Fotoğraf bulunamadı', 404);
  res.json({ ok: true, photos: photos.photosFor(req.biz.id) });
});
app.get('/api/admin/photos', requireAdmin, (req, res) => {
  const rows = db.prepare('SELECT id, kind, file, thumb, caption, sort FROM photos WHERE business_id = ? ORDER BY kind, sort, id').all(req.biz.id);
  res.json({ ok: true, photos: rows.map((r) => ({ ...r, url: `/u/${r.file}`, thumb: `/u/${r.thumb || r.file}` })) });
});

// KVKK m.11 requests: find and anonymise every record of one customer (by phone).
app.get('/api/admin/privacy/lookup', requireAdmin, (req, res) => {
  const phone = normalizePhone(req.query.phone);
  if (!phone) return bad(res, 'Geçerli bir telefon numarası girin');
  res.json({ ok: true, phone, ...privacy.lookup(req.biz.id, phone) });
});
app.post('/api/admin/privacy/erase', requireAdmin, (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  if (!phone) return bad(res, 'Geçerli bir telefon numarası girin');
  const n = privacy.eraseCustomer(req.biz.id, phone);
  console.log(`[kvkk] ${req.biz.slug}: ${n} randevu kaydı anonimleştirildi`);
  res.json({ ok: true, erased: n });
});
app.get('/api/admin/privacy/export', requireAdmin, (req, res) => {
  const phone = normalizePhone(req.query.phone);
  if (!phone) return bad(res, 'Geçerli bir telefon numarası girin');
  res.set('Content-Disposition', `attachment; filename="musteri-verisi-${phone.slice(-4)}.json"`);
  res.json({ isletme: req.biz.name, telefon: phone, ...privacy.lookup(req.biz.id, phone, true) });
});

// ---------- SaaS: self-service sign-up and the operator panel ----------
const salesWhatsapp = () => { const wa = String(process.env.SALES_WHATSAPP || '').replace(/\D/g, '').replace(/^0/, '90'); return wa.length >= 11 ? wa : ''; };
const PRICE = () => Number(process.env.PRICE_MONTHLY || 399);
// How a shop pays (bank transfer); filled from .env so no bank detail lives in the code.
function payInfo() {
  return { price: PRICE(), iban: clean(process.env.PAY_IBAN, 40), payee: clean(process.env.PAY_NAME, 80), whatsapp: salesWhatsapp() };
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Global brake on sign-ups on top of the per-IP limit, so a botnet cannot fill the database.
let signupDay = '';
let signupCount = 0;
const SIGNUPS_PER_DAY = () => Number(process.env.SIGNUPS_PER_DAY || 50);

app.get('/api/signup/slug', rateLimit('slug-check', 120, 15 * 60e3), (req, res) => {
  const slug = accounts.slugify(clean(req.query.slug || req.query.name, 80));
  const problem = accounts.slugProblem(slug);
  res.json({ ok: true, slug, available: !problem, problem });
});

app.post('/api/signup', rateLimit('signup', 3, 60 * 60e3), (req, res) => {
  const b = req.body || {};
  if (b.website) return bad(res, 'Geçersiz istek'); // honeypot
  const name = clean(b.name, 80);
  const email = clean(b.email, 120).toLowerCase();
  const phone = normalizePhone(b.phone);
  const password = String(b.password || '').slice(0, 200);
  const slug = accounts.slugify(clean(b.slug, 60) || name);
  if (name.length < 3) return bad(res, 'İşletme adını yazın');
  if (!EMAIL_RE.test(email)) return bad(res, 'Geçerli bir e-posta adresi yazın');
  if (!phone) return bad(res, 'Geçerli bir cep telefonu yazın (5XX XXX XX XX)');
  const slugIssue = accounts.slugProblem(slug);
  if (slugIssue) return bad(res, slugIssue, 409);
  const pwIssue = passwordProblem(password, [slug, name]);
  if (pwIssue) return bad(res, pwIssue);
  if (!b.terms) return bad(res, 'Kullanım şartlarını kabul etmelisiniz');
  // One free trial per e-mail address.
  if (db.prepare('SELECT 1 FROM businesses WHERE billing = 1 AND lower(owner_email) = ?').get(email)) {
    return bad(res, 'Bu e-posta ile zaten bir işletme açılmış. Giriş yapın ya da "Şifremi unuttum"u kullanın.', 409);
  }
  const day = new Date().toISOString().slice(0, 10);
  if (day !== signupDay) { signupDay = day; signupCount = 0; }
  if (++signupCount > SIGNUPS_PER_DAY()) return bad(res, 'Bugün çok fazla kayıt oldu. Lütfen yarın tekrar deneyin ya da bize yazın.', 429);
  let created;
  try {
    created = accounts.createBusiness({ name, slug, password, phone, whatsapp: phone, ownerEmail: email, trial: true });
  } catch (e) {
    if (e.userFacing || /UNIQUE/.test(e.message)) return bad(res, e.message.includes('UNIQUE') ? `"${slug}" adresi zaten kullanılıyor` : e.message, 409);
    throw e;
  }
  const biz = byId.get(created.id);
  console.log(`[kayıt] yeni işletme: ${biz.slug} (IP ${req.ip})`);
  mail.welcome(biz, accounts.TRIAL_DAYS());
  mail.operatorNotice(`Yeni kayıt: ${biz.name}`, `${biz.name} (/${biz.slug}) kaydoldu. Telefon: ${biz.phone}. Deneme ${accounts.TRIAL_DAYS()} gün.`);
  issueSession(res, biz);
  issueDevice(res, biz);
  res.status(201).json({ ok: true, slug: biz.slug });
});

// Operator ("süper yönetici") panel. The password hash lives in data/super.json, written by
// `npm run super-password`; no hash file means the panel is off.
const SUPER_FILE = path.join(path.dirname(require('./db').DB_PATH), 'super.json');
function superHash() {
  try { return JSON.parse(fs.readFileSync(SUPER_FILE, 'utf8')).hash || ''; } catch { return ''; }
}
const SUPER_COOKIE = { ...COOKIE, path: '/api/super' };
const SUPER_HOURS = 12;
// The cookie is bound to the current hash, so setting a new password ends every operator session.
const superSig = (exp, hash) => sign(`super.${exp}.${hash.slice(-16)}`);
let superFails = 0;
let superLockedUntil = 0;
app.post('/api/super/login', rateLimit('super-login', 10, 15 * 60e3), (req, res) => {
  const hash = superHash();
  if (!hash) return bad(res, 'Yönetim paneli kapalı', 404);
  if (superLockedUntil > Date.now()) return bad(res, 'Çok fazla hatalı deneme. Biraz sonra tekrar deneyin.', 429);
  if (!verifyPassword(String(req.body?.password || '').slice(0, 200), hash)) {
    if (++superFails % 5 === 0) {
      superLockedUntil = Date.now() + 15 * 60e3;
      console.warn(`[güvenlik] yönetim paneline ${superFails} hatalı giriş, 15 dk kilit (IP ${req.ip})`);
    }
    return bad(res, 'Şifre hatalı', 401);
  }
  superFails = 0;
  const exp = Date.now() + SUPER_HOURS * 3600e3;
  res.cookie('sup', `${exp}.${superSig(exp, hash)}`, { ...SUPER_COOKIE, maxAge: SUPER_HOURS * 3600e3 });
  res.json({ ok: true });
});
function requireSuper(req, res, next) {
  const hash = superHash();
  const raw = (req.headers.cookie || '').split(';').map((c) => c.trim()).find((c) => c.startsWith('sup='));
  if (!hash || !raw) return bad(res, 'Oturum gerekli', 401);
  let val;
  try { val = decodeURIComponent(raw.slice(4)); } catch { return bad(res, 'Oturum gerekli', 401); }
  const [exp, sig] = val.split('.');
  const expected = Buffer.from(superSig(Number(exp), hash));
  const given = Buffer.from(String(sig || ''));
  if (!(Number(exp) > Date.now()) || expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return bad(res, 'Oturum gerekli', 401);
  next();
}
app.post('/api/super/logout', (req, res) => { res.clearCookie('sup', SUPER_COOKIE); res.json({ ok: true }); });
app.get('/api/super/businesses', requireSuper, (req, res) => {
  const since = addDays(nowLocal().date, -30);
  const rows = db.prepare(`SELECT b.*, (SELECT COUNT(*) FROM appointments a WHERE a.business_id = b.id AND a.date >= ?) AS appts30,
    (SELECT MAX(created_at) FROM appointments a WHERE a.business_id = b.id) AS last_appt FROM businesses b ORDER BY b.id DESC`).all(since);
  res.json({ ok: true, price: PRICE(), businesses: rows.map((b) => ({
    id: b.id, slug: b.slug, name: b.name, phone: b.phone, email: b.owner_email, createdAt: b.created_at, isDemo: Boolean(b.is_demo),
    billing: Boolean(b.billing), paid: Boolean(b.paid), note: b.billing_note, appts30: b.appts30, lastAppt: b.last_appt,
    ...accounts.subscription(b),
  })) });
});
const superBiz = (req, res) => { const b = byId.get(Number(req.params.id)); if (!b) bad(res, 'İşletme bulunamadı', 404); return b; };
app.post('/api/super/businesses/:id/extend', requireSuper, (req, res) => {
  if (!superBiz(req, res)) return;
  const days = Math.round(Number(req.body?.days));
  if (!(days >= 1 && days <= 400)) return bad(res, 'Gün sayısı 1 ile 400 arasında olmalı');
  const b = accounts.extend(Number(req.params.id), days);
  console.log(`[yönetim] ${b.slug} +${days} gün → ${new Date(b.paid_until).toISOString().slice(0, 10)}`);
  res.json({ ok: true, subscription: accounts.subscription(b) });
});
app.post('/api/super/businesses/:id/billing', requireSuper, (req, res) => {
  const b = superBiz(req, res);
  if (!b) return;
  const managed = Boolean(req.body?.managed);
  // Turning billing back on for a shop that never had a period starts it at "expired today".
  db.prepare('UPDATE businesses SET billing = ?, paid_until = CASE WHEN ? = 0 AND paid_until = 0 THEN ? ELSE paid_until END WHERE id = ?')
    .run(managed ? 0 : 1, managed ? 1 : 0, Date.now(), b.id);
  console.log(`[yönetim] ${b.slug} ödeme takibi ${managed ? 'kapatıldı (süresiz)' : 'açıldı'}`);
  res.json({ ok: true, subscription: accounts.subscription(byId.get(b.id)) });
});
app.post('/api/super/businesses/:id/note', requireSuper, (req, res) => {
  const b = superBiz(req, res);
  if (!b) return;
  db.prepare('UPDATE businesses SET billing_note = ? WHERE id = ?').run(clean(req.body?.note, 300), b.id);
  res.json({ ok: true });
});

// ---------- ops ----------
app.get('/healthz', (req, res) => {
  db.prepare('SELECT 1').get();
  res.set('Cache-Control', 'no-store').json({ ok: true });
});
app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nDisallow: /yonetim\nDisallow: /api/\nDisallow: /r/\nAllow: /\n`);
});

// ---------- pages ----------
const page = (f) => (req, res) => res.sendFile(path.join(__dirname, '..', 'public', f));
app.get('/', page('landing.html'));
// Contact number for the landing page's "try it" buttons (SALES_WHATSAPP in .env, e.g. 905xxxxxxxxx).
app.get('/api/site', (req, res) => {
  res.json({ ok: true, whatsapp: salesWhatsapp(), demo: process.env.DEMO_SLUG || 'ornek-berber', price: PRICE(), trialDays: accounts.TRIAL_DAYS() });
});
app.get('/kayit', page('signup.html'));
app.get('/yonetim', page('super.html'));
app.get('/sartlar', page('sartlar.html'));
app.get('/admin', page('admin.html'));
app.get('/admin/afis', page('poster.html'));
app.get('/r/:token', page('appointment.html'));
app.get('/:slug/kosullar', (req, res, next) => {
  if (!bySlug.get(req.params.slug.toLowerCase())) return next();
  page('kosullar.html')(req, res);
});
app.get('/:slug/kvkk', (req, res, next) => {
  if (!bySlug.get(req.params.slug.toLowerCase())) return next();
  page('kvkk.html')(req, res);
});
app.get('/:slug', (req, res, next) => {
  if (RESERVED.has(req.params.slug) || !bySlug.get(req.params.slug.toLowerCase())) return next();
  page('business.html')(req, res);
});
app.use('/api', (req, res) => bad(res, 'Bulunamadı', 404));
app.use((req, res) => res.status(404).sendFile(path.join(__dirname, '..', 'public', 'home.html')));
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  if (err.type === 'entity.too.large') return bad(res, 'Dosya çok büyük (en fazla 8 MB)', 413);
  if (err.type === 'entity.parse.failed') return bad(res, 'Geçersiz istek');
  console.error(err);
  bad(res, 'Beklenmeyen bir hata oluştu', 500);
});

if (require.main === module) {
  // HOST=127.0.0.1 when a tunnel (cloudflared, Tailscale) is the only way in, so nobody on the
  // local network can reach the app directly and spoof X-Forwarded-For past the rate limits.
  const server = app.listen(PORT, process.env.HOST || '0.0.0.0', () => console.log(`Berber randevu sistemi çalışıyor → ${mail.BASE_URL}`));
  require('./jobs').start();
  // Finish in-flight requests and close the database cleanly on deploy/restart.
  const shutdown = (sig) => {
    console.log(`[kapanış] ${sig} alındı, sunucu kapatılıyor…`);
    server.close(() => { try { db.close(); } catch { /* already closed */ } process.exit(0); });
    setTimeout(() => process.exit(0), 10_000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
module.exports = { app, normalizePhone };
