/* global $, esc, api, DAY_TR, DAY_SHORT, MONTH_SHORT, DAYS, dayKeyOf, addDays, trLong, money, stars, openState, toast, toMin, L */
const slug = location.pathname.split('/').filter(Boolean)[0];
let biz;
let services = [];
const state = { step: 0, service: null, staffId: null, date: null, time: null, form: {} };
const staffName = () => biz.staff?.find((p) => p.id === state.staffId)?.name;
const staffQ = () => (state.staffId ? `&staffId=${state.staffId}` : '');

init().catch((e) => { $('#main').innerHTML = `<div class="card"><h2>Sayfa yüklenemedi</h2><p class="muted">${esc(e.message)}</p></div>`; });

async function init() {
  const [b, s, r] = await Promise.all([
    api(`/api/b/${slug}`), api(`/api/b/${slug}/services`), api(`/api/b/${slug}/reviews`),
  ]);
  biz = b.business;
  services = s.services;
  document.documentElement.style.setProperty('--accent', biz.accent || '#c8102e');
  document.title = `${biz.name} – Online Randevu`;
  document.querySelector('meta[name=description]').content = `${biz.name} için online randevu. ${biz.district || ''} ${biz.city || ''}`.trim();
  if (biz.photos.cover) {
    const hero = $('.hero');
    hero.classList.add('has-cover');
    hero.style.backgroundImage = `url("${biz.photos.cover}")`;
  }
  renderPage(r.reviews);
  renderSeo();
  $('#cta').classList.remove('hidden');
  $('#ctaBtn').onclick = () => openWizard();
  $('#shareBtn').onclick = share;
  $('#themeBtn').onclick = toggleTheme;
  $('#backBtn').onclick = back;
  $('#closeBtn').onclick = closeWizard;
  addEventListener('popstate', () => { if (!$('#sheet').classList.contains('hidden')) closeWizard(true); });
}

function renderPage(reviews) {
  const st = openState(biz);
  const today = dayKeyOf(biz.today);
  const tel = biz.phone.replace(/\s/g, '');
  const wa = (biz.whatsapp || biz.phone).replace(/\D/g, '');
  const mapsUrl = biz.lat != null
    ? `https://www.google.com/maps/dir/?api=1&destination=${biz.lat},${biz.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${biz.name} ${biz.address} ${biz.district} ${biz.city}`)}`;
  const loc = [biz.address, biz.district, biz.city].filter(Boolean).join(', ');

  $('#main').innerHTML = `
    <section class="profile">
      <div class="avatar">${biz.photos.logo ? `<img src="${esc(biz.photos.logo)}" alt="${esc(biz.name)} logosu">` : esc((biz.name.trim()[0] || '✂').toLocaleUpperCase('tr'))}</div>
      <h1>${esc(biz.name)}</h1>
      <div class="meta">
        ${biz.rating.count ? `<span><span class="stars">★</span> <b>${biz.rating.average.toFixed(1)}</b> <a href="#reviews" class="muted">(${biz.rating.count} değerlendirme)</a></span>` : ''}
        <span class="${st.open ? 'open' : 'closed'}"><span class="dot"></span>${esc(st.text)}</span>
      </div>
      ${loc ? `<div class="meta muted">📍 ${esc(biz.district || biz.city ? [biz.district, biz.city].filter(Boolean).join(', ') : loc)}</div>` : ''}
      ${biz.tagline ? `<p style="margin:10px 0 0">${esc(biz.tagline)}</p>` : ''}
    </section>
    ${biz.isDemo ? '<div class="err" role="note" style="margin-top:14px">Bu bir <b>demo</b> sayfadır; işletme, fiyatlar ve yorumlar örnektir.</div>' : ''}
    ${biz.bookingOpen === false ? '<div class="err" role="note" style="margin-top:14px">Bu işletme şu an <b>online randevu almıyor</b>. Randevu için lütfen arayın veya WhatsApp\'tan yazın.</div>' : ''}

    <div class="actions">
      <a class="chip" href="tel:${esc(tel)}">📞 Ara</a>
      <a class="chip" href="https://wa.me/${esc(wa)}?text=${encodeURIComponent('Merhaba, randevu hakkında bilgi almak istiyorum.')}" target="_blank" rel="noopener">💬 WhatsApp</a>
      <a class="chip" href="${esc(mapsUrl)}" target="_blank" rel="noopener">🧭 Yol tarifi</a>
    </div>

    <section class="card">
      <h2 style="text-align:center">Hizmet Seçin</h2>
      <p class="muted small" style="text-align:center;margin:0">${services.length} hizmet</p>
      <div id="serviceList">${services.map(serviceCard).join('')}</div>
    </section>

    ${biz.photos.gallery.length ? `
    <section class="card">
      <div class="section-title">📸 Çalışmalarımız</div>
      <div class="gallery">${biz.photos.gallery.map((g, i) => `<button class="g-item" data-g="${i}" aria-label="Fotoğrafı büyüt">
        <img src="${esc(g.thumb)}" alt="${esc(g.caption || biz.name)}" loading="lazy"></button>`).join('')}</div>
    </section>` : ''}

    ${reviews.length ? `
    <section class="card" id="reviews">
      <div class="section-title">⭐ Değerlendirmeler <span class="muted small">${biz.rating.average.toFixed(1)} (${biz.rating.count})</span></div>
      ${reviews.slice(0, 6).map((r) => `
        <div class="review">
          <div style="display:flex;justify-content:space-between"><b>${esc(r.customer_name)}${r.verified ? ' <span class="badge confirmed" title="Bu kişi randevusuna gelmiş gerçek bir müşteridir">✓ Randevulu müşteri</span>' : ''}</b>
            <span class="stars" role="img" aria-label="5 üzerinden ${r.rating} yıldız">${stars(r.rating)}</span></div>
          <div class="small muted">${esc(r.service_name)} · ${new Date(r.created_at + 'Z').toLocaleDateString('tr-TR')}</div>
          ${r.comment ? `<div style="margin-top:4px">${esc(r.comment)}</div>` : ''}
        </div>`).join('')}
    </section>` : ''}

    <section class="card">
      <div class="section-title">📍 Konumumuz</div>
      <div id="map">${biz.lat == null ? '<span class="muted small">Konum eklenmemiş</span>' : ''}</div>
      <a class="btn ghost block" style="margin-top:10px" href="${esc(mapsUrl)}" target="_blank" rel="noopener">Yol Tarifi Al</a>

      <div class="section-title" style="margin-top:20px">☎️ İletişim</div>
      ${biz.phone ? `<div><a href="tel:${esc(tel)}">${esc(biz.phone)}</a></div>` : ''}
      ${loc ? `<div class="muted">${esc(loc)}</div>` : ''}
      ${biz.instagram ? `<div><a href="https://instagram.com/${esc(biz.instagram.replace('@', ''))}" target="_blank" rel="noopener">Instagram: @${esc(biz.instagram.replace('@', ''))}</a></div>` : ''}

      <div class="section-title" style="margin-top:20px">🕒 Çalışma Saatlerimiz</div>
      <table class="hours">
        ${['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((k) => {
          const h = biz.hours[k];
          return `<tr class="${k === today ? 'today' : ''}"><td><span class="dot" style="background:${h.isOpen ? 'var(--ok)' : 'var(--line)'}"></span>${DAY_TR[k]}</td>
            <td>${h.isOpen ? `${h.start} - ${h.end}` : '<span class="closed">Kapalı</span>'}</td></tr>`;
        }).join('')}
      </table>
    </section>
    <footer>
      <div><b>${esc(biz.legalName || biz.name)}</b></div>
      ${loc ? `<div>${esc(loc)}</div>` : ''}
      <div>${[biz.phone && esc(biz.phone), biz.publicEmail && esc(biz.publicEmail), biz.taxInfo && esc(biz.taxInfo)].filter(Boolean).join(' · ')}</div>
      <nav aria-label="Yasal" style="margin-top:8px">
        <a href="/${esc(biz.slug)}/kvkk">Gizlilik ve Çerezler (KVKK)</a> ·
        <a href="/${esc(biz.slug)}/kosullar">Kullanım ve Randevu Koşulları</a>
      </nav>
      <div style="margin-top:6px">© ${new Date().getFullYear()} ${esc(biz.name)}</div>
    </footer>`;

  document.querySelectorAll('[data-service]').forEach((el) => { el.onclick = () => openWizard(Number(el.dataset.service)); });
  document.querySelectorAll('[data-g]').forEach((el) => { el.onclick = () => lightbox(Number(el.dataset.g)); });
  drawMap();
}

function serviceCard(s) {
  const featured = s.original_price && s.original_price > s.price;
  return `<button class="service ${featured ? 'featured' : ''}" data-service="${s.id}">
    <div class="ic">${featured ? '👑' : '✂️'}</div>
    <div class="body">
      <div class="name">${esc(s.name)}</div>
      ${s.description ? `<div class="desc">${esc(s.description)}</div>` : ''}
      <div class="row">🕒 ${s.duration} dk ${featured ? `<span class="save">${money(s.original_price - s.price)} kazanç</span>` : ''}</div>
    </div>
    ${s.price != null ? `<div class="price">${featured ? `<span class="old">${money(s.original_price)}</span>` : ''}${money(s.price)}</div>` : ''}
  </button>`;
}

// The map is click-to-load: OpenStreetMap tiles are a third-party request that would
// share the visitor's IP address, so nothing is fetched until the visitor asks for it.
function drawMap() {
  if (biz.lat == null) return;
  if (localStorage.getItem('map_ok') === '1') return loadMap();
  $('#map').innerHTML = `<div style="text-align:center;padding:16px">
    <button class="btn sm" id="mapBtn">🗺️ Haritayı göster</button>
    <p class="small muted" style="margin:8px 0 0">Harita OpenStreetMap'ten yüklenir; bu sırada IP adresiniz OpenStreetMap'e iletilir.</p>
    <label class="check small" style="justify-content:center;margin:6px 0 0"><input type="checkbox" id="mapRemember"><span>Bu tercihi hatırla</span></label></div>`;
  $('#mapBtn').onclick = () => {
    if ($('#mapRemember').checked) localStorage.setItem('map_ok', '1');
    loadMap();
  };
}
function loadMap() {
  if (typeof L === 'undefined') { $('#map').innerHTML = '<span class="muted small">Harita yüklenemedi</span>'; return; }
  $('#map').innerHTML = '';
  const map = L.map('map', { scrollWheelZoom: false }).setView([biz.lat, biz.lng], 15);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(map);
  L.marker([biz.lat, biz.lng]).addTo(map).bindPopup(esc(biz.name));
}

function lightbox(start) {
  const items = biz.photos.gallery;
  let i = start;
  const box = document.createElement('div');
  box.className = 'lightbox';
  box.innerHTML = `<button class="icon-btn lb-close" aria-label="Kapat">✕</button>
    <button class="icon-btn lb-prev" aria-label="Önceki">‹</button><figure><img alt=""><figcaption></figcaption></figure>
    <button class="icon-btn lb-next" aria-label="Sonraki">›</button>`;
  const show = () => {
    const g = items[(i + items.length) % items.length];
    box.querySelector('img').src = g.url;
    box.querySelector('img').alt = g.caption || biz.name;
    box.querySelector('figcaption').textContent = g.caption || '';
  };
  const close = () => { box.remove(); removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') { i++; show(); } if (e.key === 'ArrowLeft') { i--; show(); } };
  box.onclick = (e) => {
    if (e.target.closest('.lb-prev')) { i--; show(); } else if (e.target.closest('.lb-next')) { i++; show(); } else if (e.target === box || e.target.closest('.lb-close')) close();
  };
  let x0 = null;
  box.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) { i += dx < 0 ? 1 : -1; show(); } x0 = null; });
  addEventListener('keydown', onKey);
  document.body.append(box);
  show();
}

function renderSeo() {
  const where = [biz.district, biz.city].filter(Boolean).join(', ');
  const list = services.map((s) => `${s.name.toLowerCase()}${s.price != null ? ` (${money(s.price)})` : ''}`).join(', ');
  const faq = [
    ['Online randevu nasıl alabilirim?', `Bu sayfadan istediğiniz hizmeti seçin, uygun tarih ve saati belirleyin, iletişim bilgilerinizi girin. Randevunuz anında oluşturulur${' '}ve e-posta adresinizi verdiyseniz onay e-postası gönderilir.`],
    ['Hangi hizmetleri sunuyorsunuz?', `${list} hizmetlerimiz bulunmaktadır.`],
    [`${biz.name} nerede?`, `${[biz.address, where].filter(Boolean).join(', ') || 'Adres bilgisi için bizi arayabilirsiniz'}. Haritadan yol tarifi alabilirsiniz.`],
    ['Randevumu nasıl iptal ederim?', 'Onay e-postasındaki bağlantıdan randevunuzu tek tıkla iptal edebilir ya da bizi arayabilirsiniz. Mümkün olduğunca erken bildirmeniz rica olunur.'],
  ];
  $('#seoInner').innerHTML = `
    <h2>${esc(biz.name)}${where ? ` – ${esc(where)} Berber` : ''}</h2>
    ${biz.about ? `<p>${esc(biz.about)}</p>` : ''}
    <p>Online randevu sistemi sayesinde telefonla aramanıza gerek yok: size uyan saati seçip hemen randevunuzu oluşturabilirsiniz.</p>
    <h2>Sıkça Sorulan Sorular</h2>
    ${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p style="margin-top:6px">${esc(a)}</p></details>`).join('')}`;
  $('#seo').classList.remove('hidden');
  const ld = {
    '@context': 'https://schema.org', '@type': 'BarberShop', name: biz.name, telephone: biz.phone, url: location.href,
    ...(biz.photos.logo ? { logo: location.origin + biz.photos.logo } : {}),
    ...(biz.photos.cover || biz.photos.gallery[0] ? { image: location.origin + (biz.photos.cover || biz.photos.gallery[0].url) } : {}),
    address: { '@type': 'PostalAddress', streetAddress: biz.address, addressLocality: biz.district, addressRegion: biz.city, addressCountry: 'TR' },
    ...(biz.lat != null ? { geo: { '@type': 'GeoCoordinates', latitude: biz.lat, longitude: biz.lng } } : {}),
    ...(biz.rating.count ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: biz.rating.average, reviewCount: biz.rating.count } } : {}),
    mainEntity: { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  };
  const sc = document.createElement('script');
  sc.type = 'application/ld+json';
  sc.textContent = JSON.stringify(ld);
  document.head.append(sc);
}

async function share() {
  const data = { title: biz.name, text: `${biz.name} – online randevu`, url: location.href };
  if (navigator.share) return navigator.share(data).catch(() => {});
  await navigator.clipboard?.writeText(location.href);
  toast('Bağlantı kopyalandı');
}

// ---------------- Wizard ----------------
function openWizard(serviceId) {
  state.service = services.find((s) => s.id === serviceId) || null;
  state.date = null;
  state.time = null;
  state.staffId = null;
  lastFocus = document.activeElement;
  $('#sheet').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  ['#main', '#seo', '#cta', '.hero'].forEach((q) => { $(q).inert = true; }); // keep focus inside the dialog
  history.pushState({ wizard: true }, '');
  go(state.service ? 1 : 0);
}
let lastFocus = null;
function closeWizard(fromPop) {
  $('#sheet').classList.add('hidden');
  document.body.style.overflow = '';
  ['#main', '#seo', '#cta', '.hero'].forEach((q) => { $(q).inert = false; });
  if (!fromPop && history.state?.wizard) history.back();
  lastFocus?.focus?.();
}
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('#sheet').classList.contains('hidden') && !document.querySelector('.modal, .lightbox')) closeWizard();
});
function back() {
  if (state.step === 0 || state.step === 4) return closeWizard();
  go(state.step - 1);
}
function go(step) {
  state.step = step;
  [...$('#steps').children].forEach((el, i) => {
    el.classList.toggle('on', i <= step);
    if (i === step) el.setAttribute('aria-current', 'step'); else el.removeAttribute('aria-current');
  });
  $('#sheetTitle').textContent = ['Hizmet Seçin', 'Tarih ve Saat', 'Bilgileriniz', 'Onaylayın', 'Randevunuz Hazır'][step];
  $('#backBtn').style.visibility = step === 4 ? 'hidden' : 'visible';
  $('#sheet').scrollTop = 0;
  [stepService, stepDate, stepInfo, stepConfirm][step]?.();
  $('#sheetTitle').focus({ preventScroll: true }); // announce the new step to screen readers
}

function summary() {
  const s = state.service;
  return `<div class="summary" id="summary"><div><div class="small muted">Seçilen hizmet</div><b>${esc(s.name)}</b>
    <div class="small muted">🕒 ${s.duration} dk${staffName() ? ` · ✂️ ${esc(staffName())}` : ''}${state.date ? ` · ${esc(trLong(state.date))}${state.time ? ` · ${state.time}` : ''}` : ''}</div></div>
    ${s.price != null ? `<div class="price">${money(s.price)}</div>` : ''}</div>`;
}

function stepService() {
  $('#stepBody').innerHTML = services.map(serviceCard).join('');
  $('#stepBody').querySelectorAll('[data-service]').forEach((el) => {
    el.onclick = () => { state.service = services.find((s) => s.id === Number(el.dataset.service)); go(1); };
  });
}

function stepDate() {
  const days = Array.from({ length: biz.bookingDays }, (_, i) => addDays(biz.today, i));
  if (!state.date) state.date = days.find((d) => biz.hours[dayKeyOf(d)]?.isOpen) || days[0];
  const team = biz.staff || [];
  $('#stepBody').innerHTML = `${summary()}
    ${team.length ? `<div class="section-title">Usta Seçin</div>
    <div class="staff-pick" id="staffPick" role="group" aria-label="Usta">
      ${[{ id: null, name: 'Fark etmez', title: 'İlk boş usta' }, ...team].map((p) => `<button type="button" class="staff-chip ${p.id === state.staffId ? 'sel' : ''}"
        data-staff="${p.id ?? ''}" aria-pressed="${p.id === state.staffId}"><span class="av">${p.id ? esc((p.name.trim()[0] || '✂').toLocaleUpperCase('tr')) : '✂️'}</span>
        <b>${esc(p.name)}</b>${p.title ? `<small>${esc(p.title)}</small>` : ''}</button>`).join('')}
    </div>` : ''}
    <div class="section-title">Tarih Seçin</div>
    <div class="dates" id="dates">${days.map((d) => {
      const dt = new Date(d + 'T12:00:00Z');
      const open = biz.hours[dayKeyOf(d)]?.isOpen;
      return `<button class="date ${d === state.date ? 'sel' : ''} ${open ? '' : 'off'}" data-date="${d}" aria-pressed="${d === state.date}" aria-label="${esc(trLong(d))}${open ? '' : ', kapalı'}">
        <span>${d === biz.today ? 'Bugün' : DAY_SHORT[dt.getUTCDay()]}</span><b>${dt.getUTCDate()}</b><span>${MONTH_SHORT[dt.getUTCMonth()]}</span></button>`;
    }).join('')}</div>
    <div id="slotArea"><div class="spinner"></div></div>
    <div id="quick"></div>`;
  $('#dates').querySelectorAll('[data-date]').forEach((el) => {
    el.onclick = () => {
      state.date = el.dataset.date;
      state.time = null;
      $('#dates').querySelectorAll('.date').forEach((x) => { x.classList.toggle('sel', x === el); x.setAttribute('aria-pressed', String(x === el)); });
      $('#summary').outerHTML = summary();
      loadSlots();
    };
  });
  $('#staffPick')?.querySelectorAll('[data-staff]').forEach((el) => {
    el.onclick = () => {
      state.staffId = el.dataset.staff ? Number(el.dataset.staff) : null;
      state.time = null;
      $('#staffPick').querySelectorAll('.staff-chip').forEach((x) => { x.classList.toggle('sel', x === el); x.setAttribute('aria-pressed', String(x === el)); });
      $('#summary').outerHTML = summary();
      loadSlots();
    };
  });
  $('#dates .sel')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  loadSlots();
}

async function loadSlots() {
  const area = $('#slotArea');
  area.innerHTML = '<div class="spinner"></div>';
  $('#quick').innerHTML = '';
  const date = state.date;
  const who = state.staffId;
  let data;
  try {
    data = await api(`/api/b/${slug}/slots?date=${date}&serviceId=${state.service.id}${staffQ()}`);
  } catch (e) {
    area.innerHTML = `<div class="err">${esc(e.message)}</div>`;
    return;
  }
  if (date !== state.date || who !== state.staffId) return; // user already picked another day or usta
  const head = `<div class="section-title" style="margin-top:14px;justify-content:space-between">
    <span>${esc(trLong(date))}</span></div>`;
  if (!data.open) {
    area.innerHTML = `${head}<p class="muted">Bu gün kapalıyız. Lütfen başka bir gün seçin.</p>`;
    return showQuick();
  }
  const free = data.slots.filter((s) => s.status === 'available');
  const label = { available: '', busy: 'Dolu', closed: 'Kapalı', past: '' };
  area.innerHTML = `${head}<div class="small muted" style="margin:-6px 0 10px">Çalışma saatleri: ${data.start} - ${data.end}</div>
    ${free.length ? '' : `<p class="muted">${date === biz.today ? 'Bugün için müsait saat kalmadı.' : 'Bu gün için müsait saat yok.'}</p>`}
    <div class="slots">${data.slots.filter((s) => s.status !== 'past').map((s) =>
      `<button class="slot ${s.status}" ${s.status === 'available' ? '' : 'disabled'} data-time="${s.time}" aria-label="${s.time} ${({ available: 'müsait', busy: 'dolu', closed: 'kapalı' })[s.status] || ''}">${s.time}${label[s.status] ? `<small>${label[s.status]}</small>` : ''}</button>`).join('')}</div>
    <div class="legend"><span><i style="background:var(--ok-bg);border:1px solid var(--ok)"></i>Müsait</span>
      <span><i style="background:var(--busy-bg)"></i>Dolu</span><span><i style="background:var(--soft)"></i>Kapalı</span></div>`;
  area.querySelectorAll('.slot.available').forEach((el) => {
    el.onclick = () => { state.time = el.dataset.time; go(2); };
  });
  if (!free.length) showQuick();
}

async function showQuick() {
  try {
    const { slot } = await api(`/api/b/${slug}/first-slot?serviceId=${state.service.id}${staffQ()}`);
    if (!slot) return;
    const label = slot.date === biz.today ? 'Bugün' : slot.date === addDays(biz.today, 1) ? 'Yarın' : trLong(slot.date);
    $('#quick').innerHTML = `<div class="quick"><div><div class="small muted">İlk uygun randevu</div><b>${esc(label)} ${slot.time}</b></div>
      <button class="btn sm accent" id="quickBtn">Seç</button></div>`;
    $('#quickBtn').onclick = () => { state.date = slot.date; state.time = slot.time; go(2); };
  } catch { /* optional helper */ }
}

function stepInfo() {
  const f = state.form;
  $('#stepBody').innerHTML = `${summary()}
    <form id="infoForm" novalidate>
      <label for="fName">Ad Soyad *</label>
      <input class="input" id="fName" autocomplete="name" required value="${esc(f.name || localStorage.getItem('c_name') || '')}">
      <label for="fPhone">Telefon Numarası *</label>
      <div class="phone"><span>+90</span><input class="input" id="fPhone" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="5XX XXX XX XX" required value="${esc(f.phone || localStorage.getItem('c_phone') || '')}"></div>
      <label for="fEmail">E-posta <span class="muted">(isteğe bağlı)</span></label>
      <input class="input" id="fEmail" type="email" autocomplete="email" value="${esc(f.email || localStorage.getItem('c_email') || '')}">
      <div class="small muted" style="margin-top:4px">Onay ve iptal bağlantısı bu adrese gönderilir.</div>
      <label for="fNotes">Not <span class="muted">(isteğe bağlı)</span></label>
      <textarea id="fNotes" rows="2" maxlength="500">${esc(f.notes || '')}</textarea>
      <input type="text" name="website" id="fWeb" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
      <label class="check"><input type="checkbox" id="fTerms" ${f.terms ? 'checked' : ''}>
        <span><a href="#" id="termsLink">Randevu koşullarını</a> okudum, kabul ediyorum. *</span></label>
      <label class="check"><input type="checkbox" id="fRemember" ${localStorage.getItem('c_phone') ? 'checked' : ''}>
        <span class="small">Bilgilerimi bu cihazda hatırla</span></label>
      <div id="formErr"></div>
      <button class="btn accent block" style="margin-top:18px" type="submit">Devam Et</button>
      <p class="small muted" style="text-align:center">Kişisel verileriniz <a href="/${esc(slug)}/kvkk" target="_blank" rel="noopener">KVKK Aydınlatma Metni</a> kapsamında, yalnızca randevunuz için işlenir.</p>
    </form>`;
  $('#fPhone').oninput = (e) => {
    let d = e.target.value.replace(/\D/g, '').replace(/^90/, '').replace(/^0/, '').slice(0, 10);
    e.target.value = [d.slice(0, 3), d.slice(3, 6), d.slice(6, 8), d.slice(8, 10)].filter(Boolean).join(' ');
  };
  $('#termsLink').onclick = (e) => { e.preventDefault(); showTerms(); };
  $('#infoForm').onsubmit = (e) => {
    e.preventDefault();
    const form = {
      name: $('#fName').value.trim(), phone: $('#fPhone').value.trim(), email: $('#fEmail').value.trim(),
      notes: $('#fNotes').value.trim(), terms: $('#fTerms').checked, website: $('#fWeb').value, remember: $('#fRemember').checked,
    };
    const errs = [];
    if (form.name.length < 3) errs.push('Lütfen adınızı ve soyadınızı girin.');
    if (!/^5\d{9}$/.test(form.phone.replace(/\D/g, ''))) errs.push('Telefon numarası 5XX XXX XX XX biçiminde olmalı.');
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.push('E-posta adresi geçersiz.');
    if (!form.terms) errs.push('Randevu koşullarını kabul etmelisiniz.');
    if (errs.length) { $('#formErr').innerHTML = `<div class="err">${errs.map(esc).join('<br>')}</div>`; return; }
    state.form = form;
    go(3);
  };
}

function showTerms() {
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="card"><h2>Randevu Koşulları</h2><p style="white-space:pre-line">${esc(biz.terms || 'Lütfen randevu saatinizden birkaç dakika önce gelin.')}</p>
    <p class="small"><a href="/${esc(biz.slug)}/kosullar" target="_blank" rel="noopener">Tüm Kullanım ve Randevu Koşulları</a> ·
      <a href="/${esc(biz.slug)}/kvkk" target="_blank" rel="noopener">KVKK Aydınlatma Metni</a></p>
    <button class="btn block">Anladım</button></div>`;
  m.onclick = (e) => { if (e.target === m || e.target.tagName === 'BUTTON') m.remove(); };
  document.body.append(m);
}

function stepConfirm() {
  const f = state.form;
  const s = state.service;
  $('#stepBody').innerHTML = `
    <div class="card" style="margin-top:16px">
      <h2>Randevu Özeti</h2>
      <table class="kv">
        <tr><td>İşletme</td><td>${esc(biz.name)}</td></tr>
        <tr><td>Hizmet</td><td>${esc(s.name)}</td></tr>
        ${biz.staff?.length ? `<tr><td>Usta</td><td>${esc(staffName() || 'Fark etmez (ilk boş usta)')}</td></tr>` : ''}
        <tr><td>Tarih</td><td>${esc(trLong(state.date))}</td></tr>
        <tr><td>Saat</td><td>${state.time}</td></tr>
        <tr><td>Süre</td><td>${s.duration} dk</td></tr>
        ${s.price != null ? `<tr><td>Ücret</td><td>${money(s.price)}</td></tr>` : ''}
        <tr><td>Ad Soyad</td><td>${esc(f.name)}</td></tr>
        <tr><td>Telefon</td><td>+90 ${esc(f.phone)}</td></tr>
        ${f.email ? `<tr><td>E-posta</td><td>${esc(f.email)}</td></tr>` : ''}
      </table>
      <p class="small muted">Ödeme işletmede yapılır.</p>
      <div id="confirmErr"></div>
      <button class="btn accent block" id="submitBtn">Randevuyu Tamamla</button>
    </div>`;
  $('#submitBtn').onclick = submit;
}

async function submit() {
  const btn = $('#submitBtn');
  btn.disabled = true;
  btn.textContent = 'Gönderiliyor…';
  try {
    const { appointment } = await api(`/api/b/${slug}/appointments`, {
      method: 'POST',
      body: { serviceId: state.service.id, staffId: state.staffId, date: state.date, time: state.time, ...state.form },
    });
    if (state.form.remember) {
      localStorage.setItem('c_name', state.form.name);
      localStorage.setItem('c_phone', state.form.phone);
      if (state.form.email) localStorage.setItem('c_email', state.form.email); else localStorage.removeItem('c_email');
    } else {
      ['c_name', 'c_phone', 'c_email'].forEach((k) => localStorage.removeItem(k));
    }
    done(appointment);
  } catch (e) {
    $('#confirmErr').innerHTML = `<div class="err" style="margin-bottom:12px">${esc(e.message)}</div>`;
    btn.disabled = false;
    btn.textContent = 'Randevuyu Tamamla';
    if (e.status === 409) {
      $('#confirmErr').innerHTML += '<button class="btn ghost block" id="pickAgain" style="margin-bottom:10px">Başka saat seç</button>';
      $('#pickAgain').onclick = () => { state.time = null; go(1); };
    }
  }
}

function done(a) {
  go(4);
  const link = `${location.origin}/r/${a.token}`;
  const gcal = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`${a.service_name} - ${biz.name}`)}&dates=${a.date.replace(/-/g, '')}T${a.start.replace(':', '')}00/${a.date.replace(/-/g, '')}T${a.end.replace(':', '')}00&ctz=Europe/Istanbul&location=${encodeURIComponent(biz.address)}`;
  $('#stepBody').innerHTML = `<div class="success">
    <div class="big">✓</div>
    <h2>Randevunuz oluşturuldu!</h2>
    <p class="muted">${esc(trLong(a.date))}, saat <b>${a.start}</b> · ${esc(a.service_name)}${a.staff_name ? ` · ✂️ <b>${esc(a.staff_name)}</b>` : ''}</p>
    ${a.email ? `<p class="small muted">Onay e-postası <b>${esc(a.email)}</b> adresine gönderildi.</p>` : '<p class="small muted">Randevunuzu görüntülemek veya iptal etmek için aşağıdaki bağlantıyı saklayın.</p>'}
    <a class="btn block" href="${esc(gcal)}" target="_blank" rel="noopener" style="margin-top:10px">📅 Takvime ekle</a>
    <a class="btn ghost block" href="${esc(link)}" style="margin-top:10px">Randevu detayı / iptal</a>
    <button class="btn ghost block" style="margin-top:10px" id="homeBtn">Ana sayfaya dön</button>
  </div>`;
  $('#homeBtn').onclick = () => closeWizard();
}
