'use strict';
const fs = require('node:fs');
const path = require('node:path');
const nodemailer = require('nodemailer');
const { toHHMM, trDate, TZ } = require('./time');

const OUTBOX = process.env.OUTBOX_DIR || path.join(__dirname, '..', 'data', 'outbox');
const BASE_URL = (process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/$/, '');

// Real SMTP when configured, otherwise every mail is written to data/outbox/*.eml.
const transport = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    })
  : nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'unix' });

const FROM = process.env.MAIL_FROM || process.env.SMTP_USER || 'randevu@localhost';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function layout(biz, title, body, footer) {
  return `<!doctype html><html><body style="margin:0;background:#f4f1ec;font-family:Arial,Helvetica,sans-serif;color:#1c1c1c">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table width="100%" style="max-width:520px;background:#fff;border-radius:14px;overflow:hidden">
<tr><td style="background:#16181d;color:#fff;padding:20px 24px;font-size:18px;font-weight:bold">${esc(biz.name)}</td></tr>
<tr><td style="padding:24px"><h2 style="margin:0 0 12px;font-size:20px">${esc(title)}</h2>${body}</td></tr>
<tr><td style="padding:14px 24px;background:#faf8f5;color:#777;font-size:12px">${footer ?? `${esc(biz.address)} · ${esc(biz.phone)}<br>
Bu e-posta randevunuzla ilgili bilgilendirme amacıyla gönderilmiştir. <a href="${BASE_URL}/${biz.slug}/kvkk" style="color:#777">KVKK Aydınlatma Metni</a>`}</td></tr>
</table></td></tr></table></body></html>`;
}

function detailsTable(a) {
  const row = (k, v) => `<tr><td style="padding:6px 0;color:#777">${k}</td><td style="padding:6px 0;font-weight:bold;text-align:right">${esc(v)}</td></tr>`;
  return `<table width="100%" style="border-top:1px solid #eee;border-bottom:1px solid #eee;margin:12px 0">
${row('Hizmet', a.service_name)}${a.staff_name ? row('Usta', a.staff_name) : ''}${row('Tarih', trDate(a.date))}${row('Saat', toHHMM(a.start_min) + ' – ' + toHHMM(a.end_min))}
${a.price != null ? row('Ücret', a.price + ' ₺') : ''}${row('Ad Soyad', a.name)}${row('Telefon', a.phone)}</table>`;
}

const btn = (href, label, color = '#c8102e') =>
  `<a href="${href}" style="display:inline-block;background:${color};color:#fff;text-decoration:none;padding:11px 18px;border-radius:10px;font-weight:bold;margin:6px 6px 0 0">${label}</a>`;

/** Minimal iCalendar invite so the customer can add it to their calendar. */
function ics(biz, a) {
  const stamp = (date, min) => `${date.replace(/-/g, '')}T${toHHMM(min).replace(':', '')}00`;
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//berber-randevu//TR', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${a.token}@berber-randevu`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART;TZID=${TZ}:${stamp(a.date, a.start_min)}`, `DTEND;TZID=${TZ}:${stamp(a.date, a.end_min)}`,
    `SUMMARY:${a.service_name} - ${biz.name}`, `LOCATION:${biz.address}`, 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
}

async function send(biz, msg) {
  const info = await transport.sendMail({ from: { name: biz.name, address: FROM }, ...msg });
  if (!process.env.SMTP_HOST) {
    fs.mkdirSync(OUTBOX, { recursive: true });
    const file = path.join(OUTBOX, `${Date.now()}-${String(msg.to).replace(/[^a-z0-9@.]/gi, '_')}.eml`);
    fs.writeFileSync(file, info.message);
    console.log(`[mail] SMTP ayarlı değil, e-posta dosyaya yazıldı: ${file}`);
  } else {
    console.log(`[mail] gönderildi → ${msg.to} (${info.messageId})`);
  }
}

// Mail failures must never break a booking, so they are logged and swallowed.
const safe = (fn) => async (...args) => { try { await fn(...args); } catch (e) { console.error('[mail] hata:', e.message); } };

const bookingConfirmed = safe(async (biz, a) => {
  const link = `${BASE_URL}/r/${a.token}`;
  const tasks = [];
  if (a.email) {
    tasks.push(send(biz, {
      to: a.email,
      subject: `Randevunuz onaylandı – ${biz.name}`,
      html: layout(biz, 'Randevunuz onaylandı ✂️', `<p>Merhaba ${esc(a.name)}, randevunuz oluşturuldu.</p>${detailsTable(a)}
<p style="font-size:13px;color:#555">Gelemeyecekseniz lütfen randevunuzu iptal edin, sıradaki müşteriye yer açılsın.</p>
${btn(link, 'Randevuyu görüntüle / iptal et')}`),
      icalEvent: { filename: 'randevu.ics', method: 'PUBLISH', content: ics(biz, a) },
    }));
  }
  if (biz.owner_email) {
    tasks.push(send(biz, {
      to: biz.owner_email,
      subject: `Yeni randevu: ${a.name} – ${trDate(a.date)} ${toHHMM(a.start_min)}`,
      html: layout(biz, 'Yeni randevu geldi', `${detailsTable(a)}${a.notes ? `<p><b>Not:</b> ${esc(a.notes)}</p>` : ''}
${a.email ? `<p>E-posta: ${esc(a.email)}</p>` : ''}${btn(`${BASE_URL}/admin`, 'Panele git', '#16181d')}`),
    }));
  }
  await Promise.all(tasks);
});

const bookingCancelled = safe(async (biz, a, by) => {
  const tasks = [];
  if (a.email) {
    tasks.push(send(biz, {
      to: a.email,
      subject: `Randevunuz iptal edildi – ${biz.name}`,
      html: layout(biz, 'Randevunuz iptal edildi', `${detailsTable(a)}
<p>${by === 'business' ? 'Randevunuz işletme tarafından iptal edildi. Anlayışınız için teşekkürler.' : 'İptal talebiniz alındı.'}</p>
${btn(`${BASE_URL}/${biz.slug}`, 'Yeni randevu al')}`),
    }));
  }
  if (biz.owner_email && by === 'customer') {
    tasks.push(send(biz, {
      to: biz.owner_email,
      subject: `Randevu iptal edildi: ${a.name} – ${trDate(a.date)} ${toHHMM(a.start_min)}`,
      html: layout(biz, 'Müşteri randevusunu iptal etti', detailsTable(a)),
    }));
  }
  await Promise.all(tasks);
});

const reviewRequest = safe(async (biz, a) => {
  if (!a.email) return;
  const link = `${BASE_URL}/r/${a.token}#degerlendir`;
  await send(biz, {
    to: a.email,
    subject: `Hizmetimizi nasıl buldunuz? – ${biz.name}`,
    html: layout(biz, 'Bizi değerlendirin ⭐', `<p>Merhaba ${esc(a.name)}, bugünkü <b>${esc(a.service_name)}</b> hizmetimizden memnun kaldınız mı?
Görüşünüz bizim için çok değerli.</p>${btn(link, 'Değerlendir')}`),
  });
});

const reminder = safe(async (biz, a, kind) => {
  if (!a.email) return;
  const when = kind === 'day' ? 'yarın' : 'birazdan';
  const maps = biz.lat != null
    ? `https://www.google.com/maps/dir/?api=1&destination=${biz.lat},${biz.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${biz.name} ${biz.address} ${biz.district} ${biz.city}`)}`;
  await send(biz, {
    to: a.email,
    subject: `Hatırlatma: randevunuz ${when} saat ${toHHMM(a.start_min)} – ${biz.name}`,
    html: layout(biz, `Randevunuz ${when} ⏰`, `<p>Merhaba ${esc(a.name)}, randevunuzu hatırlatmak istedik.</p>${detailsTable(a)}
<p style="font-size:13px;color:#555">Gelemeyecekseniz lütfen iptal edin, başka bir müşterimize yer açılsın.</p>
${btn(maps, 'Yol tarifi', '#16181d')}${btn(`${BASE_URL}/r/${a.token}`, 'Randevuyu görüntüle / iptal et')}`),
  });
});

const passwordReset = safe(async (biz, token) => {
  const link = `${BASE_URL}/admin#reset=${encodeURIComponent(token)}`;
  await send(biz, {
    to: biz.owner_email,
    subject: `Panel şifrenizi yenileyin – ${biz.name}`,
    text: `${biz.name} paneli için şifre yenileme istendi.\nYeni şifre belirlemek için 30 dakika içinde bu bağlantıyı açın:\n${link}\n\nBu isteği siz yapmadıysanız bu e-postayı yok sayın, şifreniz değişmez.`,
    html: layout(biz, 'Panel şifrenizi yenileyin', `<p>${esc(biz.name)} paneli için şifre yenileme istendi. Bağlantı <b>30 dakika</b> geçerlidir.</p>
${btn(link, 'Yeni şifre belirle')}
<p style="color:#777;font-size:13px;margin-top:18px">Bu isteği siz yapmadıysanız bu e-postayı yok sayın, şifreniz değişmez.</p>`),
  });
});

// ---------- platform mails (sign-up, subscription) ----------
const PLATFORM = { name: 'Berber Randevu', address: '', phone: '', slug: '' };
function platformLayout(title, body) {
  return layout(PLATFORM, title, body, `Berberler için online randevu · ${esc(BASE_URL.replace(/^https?:\/\//, ''))}`);
}

const welcome = safe(async (biz, trialDays) => {
  if (!biz.owner_email) return;
  await send(PLATFORM, {
    to: biz.owner_email,
    subject: `Hoş geldiniz – ${biz.name} randevu sayfanız hazır`,
    html: platformLayout('Randevu sayfanız hazır 💈', `<p>Merhaba, <b>${esc(biz.name)}</b> için online randevu sayfanız açıldı.
<b>${trialDays} gün</b> boyunca her şey ücretsiz.</p>
<p>Müşterilerinize vereceğiniz link:<br><a href="${BASE_URL}/${biz.slug}"><b>${esc(BASE_URL.replace(/^https?:\/\//, ''))}/${esc(biz.slug)}</b></a></p>
<p><b>Şimdi yapmanız gerekenler:</b></p>
<ol style="padding-left:18px;line-height:1.6"><li>Panelde hizmetlerinizi ve fiyatlarınızı düzenleyin.</li><li>Çalışma saatlerinizi ve adresinizi girin.</li>
<li>Logonuzu ve birkaç fotoğraf yükleyin.</li><li>Linki Instagram profilinize koyun, QR afişini aynaya asın.</li></ol>
<p style="font-size:13px;color:#555">Panele giriş: işletme adresiniz <b>${esc(biz.slug)}</b> ve kayıtta belirlediğiniz şifre.</p>
${btn(`${BASE_URL}/admin`, 'Panele git', '#16181d')}`),
  });
});

const trialEnding = safe(async (biz, sub, pay) => {
  if (!biz.owner_email) return;
  const what = sub.state === 'trial' ? 'Ücretsiz deneme süreniz' : 'Aboneliğiniz';
  const howTo = pay.iban
    ? `<p>Devam etmek için aylık <b>${pay.price} ₺</b> tutarını şu hesaba havale/EFT ile gönderin, açıklamaya <b>${esc(biz.slug)}</b> yazın:<br>
<b>${esc(pay.payee)}</b><br><span style="font-family:monospace">${esc(pay.iban)}</span></p>`
    : `<p>Devam etmek için aylık ücret <b>${pay.price} ₺</b>. Ödeme bilgisi için bize yazın${pay.whatsapp ? `: <a href="https://wa.me/${pay.whatsapp}">WhatsApp</a>` : ''}.</p>`;
  await send(PLATFORM, {
    to: biz.owner_email,
    subject: `${what} ${sub.daysLeft} gün içinde bitiyor – ${biz.name}`,
    html: platformLayout(`${what} bitiyor`, `<p><b>${esc(biz.name)}</b> için ${what.toLocaleLowerCase('tr')} <b>${sub.daysLeft} gün</b> içinde bitiyor.
Süre dolduktan birkaç gün sonra müşterileriniz online randevu alamaz; kayıtlarınız silinmez.</p>${howTo}
${btn(`${BASE_URL}/admin`, 'Panele git', '#16181d')}`),
  });
});

/** Short note to the operator (OPERATOR_EMAIL, or the SMTP account itself). */
const operatorNotice = safe(async (subject, text) => {
  const to = process.env.OPERATOR_EMAIL || process.env.SMTP_USER;
  if (!to) return;
  await send(PLATFORM, { to, subject, text });
});

module.exports = { reminder, bookingConfirmed, bookingCancelled, reviewRequest, passwordReset, welcome, trialEnding, operatorNotice, BASE_URL, OUTBOX };
