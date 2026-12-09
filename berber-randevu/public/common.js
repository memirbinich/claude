// Shared helpers for every page.
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const DAY_TR = { monday: 'Pazartesi', tuesday: 'Salı', wednesday: 'Çarşamba', thursday: 'Perşembe', friday: 'Cuma', saturday: 'Cumartesi', sunday: 'Pazar' };
const DAY_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const MONTH_SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

async function api(url, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    body: opts.body && typeof opts.body !== 'string' ? JSON.stringify(opts.body) : opts.body,
  });
  const data = await res.json().catch(() => ({ ok: false, error: 'Sunucuya ulaşılamadı' }));
  if (!res.ok || data.ok === false) throw Object.assign(new Error(data.error || 'Bir hata oluştu'), { status: res.status });
  return data;
}

const dateObj = (d) => new Date(d + 'T12:00:00Z');
const dayKeyOf = (d) => DAYS[dateObj(d).getUTCDay()];
function addDays(d, n) { const x = dateObj(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
function trLong(d) {
  return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long', timeZone: 'UTC' }).format(dateObj(d));
}
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const money = (n) => (n == null ? '' : `${Number(n).toLocaleString('tr-TR')} ₺`);
const stars = (r) => '★'.repeat(Math.round(r)) + '☆'.repeat(5 - Math.round(r));

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.append(t);
  setTimeout(() => t.remove(), 2600);
}

// Theme: remembers the visitor's choice, defaults to the OS setting.
(function initTheme() {
  const saved = localStorage.getItem('theme');
  const dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
})();
function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  localStorage.setItem('theme', next);
}

/** "Open now" / "Opens tomorrow 10:00" from the weekly hours. */
function openState(biz) {
  const day = dayKeyOf(biz.today);
  const h = biz.hours[day];
  if (h?.isOpen && biz.now >= toMin(h.start) && biz.now < toMin(h.end)) return { open: true, text: `Şu an açık · Kapanış ${h.end}` };
  if (h?.isOpen && biz.now < toMin(h.start)) return { open: false, text: `Şu an kapalı · Açılış bugün ${h.start}` };
  for (let i = 1; i <= 7; i++) {
    const d = addDays(biz.today, i);
    const nh = biz.hours[dayKeyOf(d)];
    if (nh?.isOpen) return { open: false, text: `Şu an kapalı · Açılış ${i === 1 ? 'yarın' : DAY_TR[dayKeyOf(d)]} ${nh.start}` };
  }
  return { open: false, text: 'Şu an kapalı' };
}
