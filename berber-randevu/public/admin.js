/* global $, esc, api, DAY_TR, addDays, trLong, money, toast */
let me;
let services = [];
let viewDate;
const STATUS = { confirmed: 'Onaylı', cancelled: 'İptal', completed: 'Tamamlandı', no_show: 'Gelmedi' };
const WEEK = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

boot();

async function boot() {
  try {
    me = (await api('/api/admin/me')).business;
  } catch {
    $('#login').classList.remove('hidden');
    $('#lSlug').value = localStorage.getItem('admin_slug') || '';
    return;
  }
  document.documentElement.style.setProperty('--accent', me.accent);
  $('#app').classList.remove('hidden');
  $('#bizName').textContent = me.name;
  $('#viewPage').href = `/${me.slug}`;
  viewDate = viewDate || me.today;
  services = (await api('/api/admin/services')).services;
  renderAppts();
  renderServices();
  renderSettings();
  renderSecurity();
  renderPhotos();
  $('#weakBanner').classList.toggle('hidden', !me.weakPassword);
}

$('#loginForm').onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api('/api/admin/login', { method: 'POST', body: { slug: $('#lSlug').value.trim(), password: $('#lPass').value } });
    localStorage.setItem('admin_slug', $('#lSlug').value.trim());
    $('#login').classList.add('hidden');
    boot();
  } catch (err) {
    $('#lErr').innerHTML = `<div class="err">${esc(err.message)}</div>`;
  }
};
$('#themeBtn').onclick = toggleTheme;
$('#weakLink').onclick = (e) => { e.preventDefault(); showTab('security'); };
$('#logout').onclick = async () => { await api('/api/admin/logout', { method: 'POST' }); location.reload(); };
function showTab(t) {
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  ['appts', 'services', 'photos', 'settings', 'security'].forEach((x) => $(`#tab-${x}`).classList.toggle('hidden', x !== t));
}
$('#tabs').onclick = (e) => { if (e.target.dataset.tab) showTab(e.target.dataset.tab); };

// ---------- Appointments ----------
async function renderAppts() {
  const [list, stats] = await Promise.all([
    api(`/api/admin/appointments?from=${viewDate}&to=${viewDate}`), api('/api/admin/stats'),
  ]);
  const active = list.appointments.filter((a) => a.status !== 'cancelled');
  $('#tab-appts').innerHTML = `
    <div class="stats">
      <div class="stat"><span class="small muted">Bugün</span><b>${stats.today.n}</b><span class="small muted">${money(stats.today.revenue)}</span></div>
      <div class="stat"><span class="small muted">7 gün</span><b>${stats.week.n}</b><span class="small muted">${money(stats.week.revenue)}</span></div>
      <div class="stat"><span class="small muted">Bu ay</span><b>${stats.month.n}</b><span class="small muted">${money(stats.month.revenue)}</span></div>
    </div>
    <div class="card">
      <div style="display:flex;align-items:center;gap:8px">
        <button class="btn sm ghost" id="prevDay">←</button>
        <input type="date" class="input" id="dayPick" aria-label="Gün seç" value="${viewDate}" style="flex:1">
        <button class="btn sm ghost" id="nextDay">→</button>
        <button class="btn sm ghost" id="todayBtn">Bugün</button>
      </div>
      <div class="small muted" style="margin:10px 0 4px">${esc(trLong(viewDate))} · ${active.length} randevu · ${money(active.reduce((s, a) => s + (a.price || 0), 0))}</div>
      ${list.appointments.length ? list.appointments.map(apptRow).join('') : '<p class="muted">Bu gün için randevu yok.</p>'}
      ${list.blocks.length ? `<div class="section-title" style="margin-top:14px">⛔ Kapatılan saatler</div>${list.blocks.map((b) =>
        `<div style="display:flex;justify-content:space-between;padding:6px 0"><span>${b.start} – ${b.end} ${esc(b.reason)}</span>
         <button class="btn sm ghost" data-unblock="${b.id}">Kaldır</button></div>`).join('')}` : ''}
    </div>
    <div class="grid2">
      <div class="card">
        <div class="section-title">➕ Elden randevu ekle</div>
        <form id="walkin">
          <select id="wService" aria-label="Hizmet">${services.filter((s) => s.active).map((s) => `<option value="${s.id}">${esc(s.name)} (${s.duration} dk)</option>`).join('')}</select>
          <div class="grid2"><input class="input" type="time" id="wTime" aria-label="Saat" required step="300" style="margin-top:8px"><input class="input" id="wName" aria-label="Müşteri adı soyadı" placeholder="Ad Soyad" style="margin-top:8px"></div>
          <input class="input" id="wPhone" aria-label="Telefon" placeholder="Telefon (isteğe bağlı)" style="margin-top:8px">
          <button class="btn block sm" style="margin-top:8px">Ekle</button>
        </form>
      </div>
      <div class="card">
        <div class="section-title">⛔ Saat kapat (mola, izin)</div>
        <form id="blockForm">
          <div class="grid2"><input class="input" type="time" id="bStart" aria-label="Başlangıç saati" required><input class="input" type="time" id="bEnd" aria-label="Bitiş saati" required></div>
          <input class="input" id="bReason" aria-label="Sebep" placeholder="Sebep (isteğe bağlı)" style="margin-top:8px">
          <button class="btn block sm" style="margin-top:8px">Kapat</button>
        </form>
      </div>
    </div>`;

  const setDay = (d) => { viewDate = d; renderAppts(); };
  $('#prevDay').onclick = () => setDay(addDays(viewDate, -1));
  $('#nextDay').onclick = () => setDay(addDays(viewDate, 1));
  $('#todayBtn').onclick = () => setDay(me.today);
  $('#dayPick').onchange = (e) => e.target.value && setDay(e.target.value);
  document.querySelectorAll('[data-status]').forEach((el) => {
    el.onclick = async () => {
      const [id, status] = el.dataset.status.split(':');
      if (status === 'cancelled' && !confirm('Randevu iptal edilsin mi? Müşterinin e-postası varsa bilgilendirilir.')) return;
      await api(`/api/admin/appointments/${id}`, { method: 'PATCH', body: { status } });
      toast(status === 'completed' ? 'Tamamlandı – değerlendirme e-postası gönderildi' : 'Güncellendi');
      renderAppts();
    };
  });
  document.querySelectorAll('[data-unblock]').forEach((el) => {
    el.onclick = async () => { await api(`/api/admin/blocks/${el.dataset.unblock}`, { method: 'DELETE' }); renderAppts(); };
  });
  $('#walkin').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api('/api/admin/appointments', { method: 'POST', body: { serviceId: $('#wService').value, date: viewDate, time: $('#wTime').value, name: $('#wName').value, phone: $('#wPhone').value } });
      toast('Randevu eklendi');
      renderAppts();
    } catch (err) { toast(err.message); }
  };
  $('#blockForm').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api('/api/admin/blocks', { method: 'POST', body: { date: viewDate, start: $('#bStart').value, end: $('#bEnd').value, reason: $('#bReason').value } });
      toast('Saatler kapatıldı');
      renderAppts();
    } catch (err) { toast(err.message); }
  };
}

function apptRow(a) {
  const tel = a.phone.replace(/\s/g, '');
  const actions = a.status === 'confirmed'
    ? `<button class="btn sm" data-status="${a.id}:completed">✓ Geldi</button>
       <button class="btn sm ghost" data-status="${a.id}:no_show">Gelmedi</button>
       <button class="btn sm ghost" data-status="${a.id}:cancelled">İptal</button>`
    : `<button class="btn sm ghost" data-status="${a.id}:confirmed">Geri al</button>`;
  return `<div class="appt" style="${a.status === 'cancelled' ? 'opacity:.5' : ''}">
    <div><div class="t">${a.start}</div><div class="small muted">${a.end}</div></div>
    <div style="min-width:0">
      <div><b>${esc(a.name)}</b> <span class="badge ${a.status}">${STATUS[a.status]}</span>
        ${a.no_shows ? `<span class="badge no_show" title="Bu numara daha önce randevusuna gelmedi">⚠ ${a.no_shows} kez gelmedi</span>` : ''}</div>
      <div class="small muted">${esc(a.service_name)} · ${money(a.price)}</div>
      <div class="small">${tel !== '-' ? `<a href="tel:${esc(tel)}">${esc(a.phone)}</a> · <a href="https://wa.me/${esc(tel.replace(/\D/g, ''))}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
        ${a.email ? ` · ${esc(a.email)}` : ''}</div>
      ${a.notes ? `<div class="small">📝 ${esc(a.notes)}</div>` : ''}
    </div>
    <div style="display:flex;flex-direction:column;gap:4px">${actions}</div>
  </div>`;
}

// ---------- Services ----------
function renderServices() {
  $('#tab-services').innerHTML = `<div class="card">
    <div class="section-title">Hizmetler</div>
    <p class="small muted">"Eski fiyat" doldurulursa hizmet indirimli paket olarak öne çıkar.</p>
    <div style="overflow-x:auto"><table class="list">
      <tr><th>Sıra</th><th>Ad</th><th>Açıklama</th><th>Süre (dk)</th><th>Fiyat ₺</th><th>Eski fiyat ₺</th><th>Aktif</th><th><span class="sr-only">İşlem</span></th></tr>
      ${services.map((s) => svcRow(s)).join('')}
      ${svcRow({ id: 'new', name: '', description: '', duration: 30, price: '', original_price: '', sort: services.length, active: 1 })}
    </table></div></div>`;
  document.querySelectorAll('[data-save]').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.dataset.save;
      const row = btn.closest('tr');
      const v = (k) => row.querySelector(`[name=${k}]`);
      const body = {
        name: v('name').value, description: v('description').value, duration: v('duration').value, price: v('price').value,
        original_price: v('original_price').value, sort: v('sort').value, active: v('active').checked,
      };
      try {
        await api(id === 'new' ? '/api/admin/services' : `/api/admin/services/${id}`, { method: id === 'new' ? 'POST' : 'PUT', body });
        services = (await api('/api/admin/services')).services;
        renderServices();
        renderAppts();
        toast('Kaydedildi');
      } catch (e) { toast(e.message); }
    };
  });
}
function svcRow(s) {
  const LBL = { sort: 'Sıra', name: 'Hizmet adı', description: 'Açıklama', duration: 'Süre (dk)', price: 'Fiyat', original_price: 'Eski fiyat' };
  const who = s.id === 'new' ? 'yeni hizmet' : s.name;
  const inp = (n, val, type = 'text', w = 80) => `<input class="input" style="padding:8px;min-width:${w}px" name="${n}" type="${type}" aria-label="${esc(`${LBL[n]} – ${who}`)}" value="${esc(val ?? '')}">`;
  return `<tr>
    <td>${inp('sort', s.sort, 'number', 50)}</td><td>${inp('name', s.name, 'text', 140)}</td><td>${inp('description', s.description, 'text', 160)}</td>
    <td>${inp('duration', s.duration, 'number', 60)}</td><td>${inp('price', s.price, 'number', 70)}</td><td>${inp('original_price', s.original_price, 'number', 70)}</td>
    <td><input type="checkbox" name="active" aria-label="${esc(`Aktif – ${who}`)}" ${s.active ? 'checked' : ''}></td>
    <td><button class="btn sm" data-save="${s.id}">${s.id === 'new' ? 'Ekle' : 'Kaydet'}</button></td></tr>`;
}

// ---------- Settings ----------
function renderSettings() {
  const f = (id, label, val, type = 'text', extra = '') => `<div><label for="${id}">${label}</label><input class="input" id="${id}" type="${type}" value="${esc(val ?? '')}" ${extra}></div>`;
  $('#tab-settings').innerHTML = `<form id="setForm">
    <div class="grid2">
      <div class="card">
        <div class="section-title">İşletme bilgileri</div>
        ${f('sName', 'İşletme adı', me.name)}
        ${f('sTagline', 'Kısa açıklama', me.tagline)}
        <label for="sAbout">Hakkımızda (sayfanın altında görünür)</label><textarea id="sAbout" rows="4">${esc(me.about)}</textarea>
        <div class="grid2">${f('sPhone', 'Telefon', me.phone)}${f('sWhatsapp', 'WhatsApp', me.whatsapp)}</div>
        ${f('sAddress', 'Adres', me.address)}
        <div class="grid2">${f('sDistrict', 'İlçe', me.district)}${f('sCity', 'İl', me.city)}</div>
        <div class="grid2">${f('sLat', 'Enlem', me.lat, 'number', 'step="any"')}${f('sLng', 'Boylam', me.lng, 'number', 'step="any"')}</div>
        <p class="small muted">Konum: Google Haritalar'da işletmenize sağ tıklayıp çıkan koordinatları yapıştırın.</p>
        ${f('sInstagram', 'Instagram kullanıcı adı', me.instagram)}
        ${f('sTax', 'Vergi dairesi / no veya MERSİS no (isteğe bağlı, sayfanın altında görünür)', me.taxInfo)}
        ${f('sLegal', 'Resmi unvan (KVKK metninde veri sorumlusu, ör. şahıs adı / şirket unvanı)', me.legalName)}
        ${f('sPublicEmail', 'Müşterilerin göreceği e-posta (KVKK başvuruları, isteğe bağlı)', me.publicEmail, 'email')}
        ${f('sEmail', 'Bildirim e-postası (yeni randevular buraya gelir)', me.ownerEmail, 'email')}
        ${f('sAccent', 'Tema rengi', me.accent, 'color', 'style="height:46px;padding:4px"')}
        <label for="sTerms">Randevu koşulları</label><textarea id="sTerms" rows="3">${esc(me.terms)}</textarea>
      </div>
      <div class="card">
        <div class="section-title">Çalışma saatleri</div>
        ${WEEK.map((k) => {
          const h = me.hours[k];
          return `<div class="day-row"><span>${DAY_TR[k]}</span><input type="checkbox" data-open="${k}" aria-label="${DAY_TR[k]} açık" ${h.isOpen ? 'checked' : ''}>
            <input class="input" type="time" data-start="${k}" aria-label="${DAY_TR[k]} açılış" value="${h.start || '10:00'}" style="padding:8px"><input class="input" type="time" data-end="${k}" aria-label="${DAY_TR[k]} kapanış" value="${h.end || '21:00'}" style="padding:8px"></div>`;
        }).join('')}
        <div class="section-title" style="margin-top:18px">Randevu kuralları</div>
        <div class="grid2">
          ${f('sInterval', 'Saat aralığı (dk)', me.slotInterval, 'number', 'min="5" max="120"')}
          ${f('sDays', 'Kaç gün ileriye randevu', me.bookingDays, 'number', 'min="1" max="60"')}
          ${f('sCapacity', 'Aynı anda kaç müşteri (koltuk)', me.capacity, 'number', 'min="1" max="20"')}
          ${f('sNotice', 'En az kaç dk önceden', me.minNotice, 'number', 'min="0"')}
          <div><label class="check" style="margin-top:38px"><input type="checkbox" id="sReminders" ${me.reminders ? 'checked' : ''}>
            <span>Hatırlatma e-postaları (1 gün ve 2 saat önce)</span></label></div>
          ${f('sNoShow', 'Kaç kez gelmeyen online randevu alamasın (0 = kapalı)', me.noShowLimit, 'number', 'min="0" max="20"')}
          ${f('sRetention', 'Müşteri verisi kaç ay saklansın (KVKK)', me.retentionMonths, 'number', 'min="1" max="120"')}
        </div>
      </div>
    </div>
    <button class="btn accent block" style="margin:6px 0 40px">Kaydet</button>
  </form>`;
  $('#setForm').onsubmit = async (e) => {
    e.preventDefault();
    const hours = {};
    WEEK.forEach((k) => {
      hours[k] = { isOpen: $(`[data-open=${k}]`).checked, start: $(`[data-start=${k}]`).value, end: $(`[data-end=${k}]`).value };
    });
    const v = (id) => $(`#${id}`).value;
    try {
      await api('/api/admin/business', {
        method: 'PUT',
        body: {
          name: v('sName'), tagline: v('sTagline'), about: v('sAbout'), phone: v('sPhone'), whatsapp: v('sWhatsapp'), address: v('sAddress'),
          district: v('sDistrict'), city: v('sCity'), lat: v('sLat'), lng: v('sLng'), instagram: v('sInstagram'), ownerEmail: v('sEmail'),
          accent: v('sAccent'), terms: v('sTerms'), hours, legalName: v('sLegal'), taxInfo: v('sTax'), publicEmail: v('sPublicEmail'), retentionMonths: v('sRetention'), reminders: $('#sReminders').checked, noShowLimit: v('sNoShow'), slotInterval: v('sInterval'), bookingDays: v('sDays'), capacity: v('sCapacity'), minNotice: v('sNotice'),
        },
      });
      toast('Kaydedildi');
      boot();
    } catch (err) { toast(err.message); }
  };
}

// ---------- Security ----------
function renderSecurity() {
  $('#tab-security').innerHTML = `<div class="grid2">
    <div class="card">
      <div class="section-title">🔑 Şifre değiştir</div>
      <form id="pwForm" autocomplete="on">
        <input type="text" autocomplete="username" value="${esc(me.slug)}" hidden>
        <label for="pwCur">Mevcut şifre</label><input class="input" id="pwCur" type="password" autocomplete="current-password" required>
        <label for="pwNew">Yeni şifre</label><input class="input" id="pwNew" type="password" autocomplete="new-password" minlength="10" required>
        <label for="pwNew2">Yeni şifre (tekrar)</label><input class="input" id="pwNew2" type="password" autocomplete="new-password" minlength="10" required>
        <p class="small muted">En az 10 karakter, harf ve rakam içermeli. Şifre değişince diğer tüm cihazlardaki oturumlar kapanır.</p>
        <div id="pwErr"></div>
        <button class="btn block">Şifreyi değiştir</button>
      </form>
    </div>
    <div class="card">
      <div class="section-title">📱 Oturumlar</div>
      <p class="muted small">Paneli başka bir cihazda açık unuttuysanız veya şüpheli bir durum varsa tüm cihazlardan çıkış yapın.</p>
      <button class="btn ghost block" id="logoutAll">Tüm cihazlardan çıkış yap</button>
      <div class="section-title" style="margin-top:20px">🛡️ İpuçları</div>
      <ul class="small muted" style="padding-left:18px;margin:0">
        <li>Panel şifrenizi başka hiçbir yerde kullanmayın.</li>
        <li>5 hatalı girişte hesap 15 dakika kilitlenir.</li>
        <li>Ortak bilgisayarda işiniz bitince "Çıkış"a basın.</li>
      </ul>
    </div>
  </div>
  <div class="card">
    <div class="section-title">⚖️ KVKK – Müşteri veri talepleri</div>
    <p class="small muted">Bir müşteri verilerini görmek veya silinmesini isterse telefon numarasıyla arayın. Silme işlemi ad, telefon, e-posta ve notları
      kalıcı olarak anonimleştirir (ciro istatistikleri korunur). Kayıtlar ayrıca ${esc(me.retentionMonths)} ay sonra otomatik anonimleşir
      — süreyi "İşletme & Saatler"den değiştirebilirsiniz. <a href="/${esc(me.slug)}/kvkk" target="_blank">Aydınlatma metnini gör</a></p>
    <form id="kvkkForm" style="display:flex;gap:8px;flex-wrap:wrap">
      <input class="input" id="kPhone" type="tel" aria-label="Müşteri telefon numarası" placeholder="05XX XXX XX XX" style="flex:1;min-width:180px" required>
      <button class="btn">Ara</button>
    </form>
    <div id="kResult" style="margin-top:12px"></div>
  </div>`;
  $('#kvkkForm').onsubmit = async (e) => {
    e.preventDefault();
    const phone = $('#kPhone').value;
    try {
      const r = await api(`/api/admin/privacy/lookup?phone=${encodeURIComponent(phone)}`);
      if (!r.appointments) { $('#kResult').innerHTML = '<p class="muted">Bu numaraya ait kayıt yok.</p>'; return; }
      $('#kResult').innerHTML = `<p><b>${r.appointments}</b> randevu, <b>${r.reviews}</b> değerlendirme bulundu (${r.names.map(esc).join(', ')}).</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <a class="btn sm ghost" href="/api/admin/privacy/export?phone=${encodeURIComponent(r.phone)}">Verileri indir (JSON)</a>
          <button class="btn sm accent" id="kErase">Tüm verilerini sil</button></div>`;
      $('#kErase').onclick = async () => {
        if (!confirm('Bu müşterinin tüm kişisel verileri kalıcı olarak anonimleştirilecek. Geri alınamaz. Devam edilsin mi?')) return;
        const x = await api('/api/admin/privacy/erase', { method: 'POST', body: { phone: r.phone } });
        $('#kResult').innerHTML = `<p class="open">✓ ${x.erased} kayıt anonimleştirildi.</p>`;
      };
    } catch (err) { $('#kResult').innerHTML = `<div class="err">${esc(err.message)}</div>`; }
  };
  $('#pwForm').onsubmit = async (e) => {
    e.preventDefault();
    if ($('#pwNew').value !== $('#pwNew2').value) { $('#pwErr').innerHTML = '<div class="err" style="margin-bottom:10px">Yeni şifreler eşleşmiyor</div>'; return; }
    try {
      await api('/api/admin/password', { method: 'POST', body: { current: $('#pwCur').value, next: $('#pwNew').value } });
      toast('Şifre değiştirildi');
      me.weakPassword = false;
      $('#weakBanner').classList.add('hidden');
      $('#pwForm').reset();
      $('#pwErr').innerHTML = '';
    } catch (err) { $('#pwErr').innerHTML = `<div class="err" style="margin-bottom:10px">${esc(err.message)}</div>`; }
  };
  $('#logoutAll').onclick = async () => {
    if (!confirm('Bu cihaz dahil tüm cihazlardan çıkış yapılsın mı?')) return;
    await api('/api/admin/logout-all', { method: 'POST' });
    location.reload();
  };
}

// ---------- Photos ----------
async function uploadPhoto(kind, file) {
  if (!file) return;
  if (file.size > 8 * 1024 * 1024) { toast('Fotoğraf en fazla 8 MB olabilir'); return; }
  const res = await fetch(`/api/admin/photos?kind=${kind}`, { method: 'POST', headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file });
  const data = await res.json().catch(() => ({ ok: false, error: 'Yükleme başarısız' }));
  if (!res.ok || !data.ok) throw new Error(data.error || 'Yükleme başarısız');
}

async function renderPhotos() {
  const { photos } = await api('/api/admin/photos');
  const logo = photos.find((p) => p.kind === 'logo');
  const cover = photos.find((p) => p.kind === 'cover');
  const gallery = photos.filter((p) => p.kind === 'gallery');
  $('#tab-photos').innerHTML = `
    <div class="grid2">
      <div class="card">
        <div class="section-title">Logo</div>
        <div style="display:flex;gap:14px;align-items:center">
          ${logo ? `<img class="preview-logo" src="${esc(logo.url)}" alt="Logo">` : '<div class="preview-logo"></div>'}
          <div style="display:flex;flex-direction:column;gap:6px">
            <label class="btn sm" style="margin:0">Logo yükle<input type="file" accept="image/*" data-up="logo" hidden></label>
            ${logo ? `<button class="btn sm ghost" data-del="${logo.id}">Kaldır</button>` : ''}
          </div>
        </div>
        <p class="small muted">Kare görsel önerilir. Otomatik kırpılır.</p>
      </div>
      <div class="card">
        <div class="section-title">Kapak fotoğrafı</div>
        ${cover ? `<img class="preview-cover" src="${esc(cover.url)}" alt="Kapak">` : '<div class="preview-cover"></div>'}
        <div style="display:flex;gap:6px;margin-top:8px">
          <label class="btn sm" style="margin:0">Kapak yükle<input type="file" accept="image/*" data-up="cover" hidden></label>
          ${cover ? `<button class="btn sm ghost" data-del="${cover.id}">Kaldır</button>` : ''}
        </div>
        <p class="small muted">Yatay fotoğraf (dükkanın içi veya dışı). Yoksa berber direği deseni görünür.</p>
      </div>
    </div>
    <div class="card">
      <div class="section-title">Galeri – Çalışmalarımız <span class="muted small">${gallery.length}/24</span></div>
      <label class="drop" id="drop">📷 Fotoğrafları buraya sürükleyin ya da <b>seçmek için tıklayın</b> (birden fazla seçebilirsiniz)
        <input type="file" accept="image/*" multiple data-up="gallery" hidden></label>
      <div id="upProgress" class="small muted" style="margin:8px 0"></div>
      <div class="ph-grid">${gallery.map((g, i) => `
        <div class="ph">
          <img src="${esc(g.thumb)}" alt="">
          <div class="ph-bar">
            <input class="input" data-cap="${g.id}" aria-label="Fotoğraf açıklaması" value="${esc(g.caption)}" placeholder="Açıklama" maxlength="120">
            ${i > 0 ? `<button class="btn sm ghost" data-move="${g.id}:${gallery[i - 1].id}" title="Sola taşı" aria-label="Sola taşı">‹</button>` : ''}
            <button class="btn sm ghost" data-del="${g.id}" title="Sil" aria-label="Fotoğrafı sil">🗑</button>
          </div>
        </div>`).join('')}</div>
      <p class="small muted">Fotoğraflar yüklenirken küçültülür ve içindeki konum (GPS) bilgisi silinir.</p>
      <div class="err" style="background:var(--soft);color:var(--ink)">⚖️ <b>Yüklemeden önce:</b> Sadece <b>kendi çektiğiniz</b> veya kullanım hakkına sahip olduğunuz
        fotoğrafları yükleyin; internetten bulunan fotoğraflar telif hakkı ihlalidir. Fotoğrafta <b>müşterinizin yüzü</b> tanınabiliyorsa bu kişisel veridir:
        paylaşmadan önce müşterinin <b>açık iznini</b> alın (tercihen yazılı / mesajla). İzni olmayan fotoğrafları yüz görünmeyecek şekilde çekin.</div>
    </div>`;

  const upload = async (kind, files) => {
    const list = [...files];
    let done = 0;
    for (const f of list) {
      $('#upProgress').textContent = `Yükleniyor… ${done + 1}/${list.length}`;
      try { await uploadPhoto(kind, f); } catch (e) { toast(`${f.name}: ${e.message}`); }
      done++;
    }
    toast('Fotoğraflar güncellendi');
    renderPhotos();
  };
  document.querySelectorAll('[data-up]').forEach((inp) => { inp.onchange = () => upload(inp.dataset.up, inp.files); });
  const drop = $('#drop');
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => upload('gallery', e.dataTransfer.files));
  document.querySelectorAll('[data-del]').forEach((b) => {
    b.onclick = async () => {
      if (!confirm('Fotoğraf silinsin mi?')) return;
      await api(`/api/admin/photos/${b.dataset.del}`, { method: 'DELETE' });
      renderPhotos();
    };
  });
  document.querySelectorAll('[data-cap]').forEach((inp) => {
    inp.onchange = async () => { await api(`/api/admin/photos/${inp.dataset.cap}`, { method: 'PATCH', body: { caption: inp.value } }); toast('Açıklama kaydedildi'); };
  });
  document.querySelectorAll('[data-move]').forEach((b) => {
    b.onclick = async () => {
      // Swap sort order with the previous photo.
      const [id, prev] = b.dataset.move.split(':').map(Number);
      const a = gallery.find((g) => g.id === id);
      const p = gallery.find((g) => g.id === prev);
      const [sa, sp] = a.sort === p.sort ? [p.sort, p.sort + 1] : [p.sort, a.sort];
      await api(`/api/admin/photos/${id}`, { method: 'PATCH', body: { sort: sa } });
      await api(`/api/admin/photos/${prev}`, { method: 'PATCH', body: { sort: sp } });
      renderPhotos();
    };
  });
}
