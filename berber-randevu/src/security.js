'use strict';
// Security middleware: headers, CSRF origin check, bounded rate limiting, password rules.

const HTTPS = String(process.env.BASE_URL || '').startsWith('https://');

/** Security headers, including a strict Content-Security-Policy (no inline scripts). */
function securityHeaders(req, res, next) {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'X-Frame-Options': 'SAMEORIGIN',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Content-Security-Policy': [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https://*.tile.openstreetmap.org",
      "connect-src 'self'",
      "font-src 'self'",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'self'",
      "frame-ancestors 'self'",
    ].join('; '),
  });
  if (HTTPS) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
}

/**
 * CSRF defence for cookie-authenticated writes: the browser always sends Origin on
 * cross-site POST/PUT/PATCH/DELETE, so a foreign Origin is rejected outright.
 */
function sameOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (!origin) return next(); // non-browser clients (curl, tests) send no Origin and carry no victim cookie
  let host;
  try { host = new URL(origin).host; } catch { host = ''; }
  if (host && host === req.get('host')) return next();
  return res.status(403).json({ ok: false, error: 'Geçersiz istek kaynağı' });
}

/**
 * In-memory sliding-window limiter. Old entries are swept periodically so the map
 * cannot grow without bound under a flood of distinct IPs.
 */
const buckets = new Map();
const MAX_KEYS = 50_000;
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
}, 60_000).unref();

function rateLimit(name, max, windowMs, keyFn = (req) => req.ip) {
  return (req, res, next) => {
    const key = `${name}:${keyFn(req)}`;
    const now = Date.now();
    let b = buckets.get(key);
    if (!b || b.reset < now) {
      if (buckets.size >= MAX_KEYS) buckets.clear(); // emergency valve
      b = { count: 0, reset: now + windowMs };
      buckets.set(key, b);
    }
    b.count += 1;
    if (b.count > max) {
      res.set('Retry-After', String(Math.ceil((b.reset - now) / 1000)));
      return res.status(429).json({ ok: false, error: 'Çok fazla deneme. Lütfen biraz sonra tekrar deneyin.' });
    }
    next();
  };
}
const resetLimits = () => buckets.clear();

const COMMON = new Set(['12345678', '123456789', '1234567890', 'password', 'qwerty123', 'demo1234', '11111111', '00000000', 'sifre123', 'şifre123', 'berber123', 'admin123', 'abc12345']);
/** Returns an error message, or null when the password is acceptable. */
function passwordProblem(pw, context = []) {
  if (typeof pw !== 'string' || pw.length < 10) return 'Şifre en az 10 karakter olmalı';
  if (pw.length > 200) return 'Şifre çok uzun';
  const lower = pw.toLocaleLowerCase('tr');
  if (COMMON.has(lower) || /^(.)\1+$/.test(pw)) return 'Bu şifre çok kolay tahmin edilir';
  if (context.some((c) => c && c.length >= 4 && lower.includes(String(c).toLocaleLowerCase('tr')))) return 'Şifre işletme adını veya adresini içermemeli';
  if (!/[a-zçğıöşü]/i.test(pw) || !/\d/.test(pw)) return 'Şifre en az bir harf ve bir rakam içermeli';
  return null;
}

module.exports = { securityHeaders, sameOrigin, rateLimit, resetLimits, passwordProblem, HTTPS };
