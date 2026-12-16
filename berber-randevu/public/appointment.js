/* global $, esc, api, trLong, money, toast */
const token = location.pathname.split('/')[2];
const STATUS = { confirmed: 'Onaylandı', cancelled: 'İptal edildi', completed: 'Tamamlandı', no_show: 'Gelinmedi' };
let rating = 0;

async function load() {
  try {
    const { appointment: a, business: b } = await api(`/api/r/${token}`);
    document.documentElement.style.setProperty('--accent', b.accent || '#c8102e');
    render(a, b);
  } catch (e) {
    $('#main').innerHTML = `<div class="card"><h2>Randevu bulunamadı</h2><p class="muted">${esc(e.message)}</p></div>`;
  }
}

function render(a, b) {
  $('#main').innerHTML = `
    <a href="/${esc(b.slug)}" class="muted small">← ${esc(b.name)}</a>
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center"><h2>Randevu Detayı</h2>
        <span class="badge ${a.status}">${STATUS[a.status]}</span></div>
      <table class="kv">
        <tr><td>Hizmet</td><td>${esc(a.service_name)}</td></tr>
        ${a.staff_name ? `<tr><td>Usta</td><td>${esc(a.staff_name)}</td></tr>` : ''}
        <tr><td>Tarih</td><td>${esc(trLong(a.date))}</td></tr>
        <tr><td>Saat</td><td>${a.start} – ${a.end}</td></tr>
        ${a.price != null ? `<tr><td>Ücret</td><td>${money(a.price)}</td></tr>` : ''}
        <tr><td>Ad Soyad</td><td>${esc(a.name)}</td></tr>
        <tr><td>Adres</td><td>${esc([b.address, b.district, b.city].filter(Boolean).join(', '))}</td></tr>
      </table>
      <div id="err"></div>
      ${a.canCancel ? '<button class="btn ghost block" id="cancelBtn">Randevuyu iptal et</button>' : ''}
      <a class="btn block" style="margin-top:10px" href="/${esc(b.slug)}">Yeni randevu al</a>
    </div>
    ${a.canReview ? `
    <div class="card" id="degerlendir">
      <h2 style="text-align:center">Hizmetimizi değerlendirin</h2>
      <div class="rate" id="rate">${[1, 2, 3, 4, 5].map((n) => `<button data-n="${n}" aria-label="${n} yıldız">★</button>`).join('')}</div>
      <textarea id="comment" rows="3" placeholder="Yorumunuz (isteğe bağlı)" maxlength="500" style="margin-top:10px"></textarea>
      <button class="btn accent block" id="reviewBtn" style="margin-top:10px" disabled>Gönder</button>
    </div>` : ''}`;

  $('#cancelBtn')?.addEventListener('click', async () => {
    if (!confirm('Randevunuzu iptal etmek istediğinize emin misiniz?')) return;
    try { await api(`/api/r/${token}/cancel`, { method: 'POST' }); toast('Randevunuz iptal edildi'); load(); }
    catch (e) { $('#err').innerHTML = `<div class="err" style="margin-bottom:10px">${esc(e.message)}</div>`; }
  });
  document.querySelectorAll('#rate button').forEach((btn) => btn.addEventListener('click', () => {
    rating = Number(btn.dataset.n);
    document.querySelectorAll('#rate button').forEach((x) => x.classList.toggle('on', Number(x.dataset.n) <= rating));
    $('#reviewBtn').disabled = false;
  }));
  $('#reviewBtn')?.addEventListener('click', async () => {
    try {
      await api(`/api/r/${token}/review`, { method: 'POST', body: { rating, comment: $('#comment').value } });
      $('#degerlendir').innerHTML = '<div class="success"><div class="big">♥</div><h2>Teşekkürler!</h2><p class="muted">Değerlendirmeniz kaydedildi.</p></div>';
    } catch (e) { toast(e.message); }
  });
  if (location.hash === '#degerlendir') $('#degerlendir')?.scrollIntoView();
}
load();
