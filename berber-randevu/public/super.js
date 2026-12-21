// Operator panel: every shop, its subscription state, and buttons to record a payment.
let rows = [];
let price = 0;
let filter = 'all';
const STATE = {
  managed: ['Süresiz', '#555'], trial: ['Deneme', '#1f6feb'], active: ['Ödendi', '#1a8f4a'],
  grace: ['Ödeme gecikti', '#c77700'], expired: ['Kapandı', '#c8102e'],
};
const fmt = (ms) => (ms ? new Date(ms).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

async function load() {
  try {
    const r = await api('/api/super/businesses');
    rows = r.businesses;
    price = r.price;
  } catch (e) {
    $('#app').classList.add('hidden');
    $('#login').classList.remove('hidden');
    if (e.status === 404) $('#err').innerHTML = '<div class="err">Yönetim paneli kapalı. Bilgisayarda <b>npm run super-password</b> ile şifre belirleyin.</div>';
    return;
  }
  $('#login').classList.add('hidden');
  $('#app').classList.remove('hidden');
  render();
}

function render() {
  const n = (s) => rows.filter((b) => b.state === s).length;
  const paying = n('active');
  $('#sum').innerHTML = [
    ['İşletme', rows.filter((b) => !b.isDemo).length], ['Denemede', n('trial')], ['Ödeyen', paying],
    ['Bekleyen', n('grace') + n('expired')], ['Aylık gelir', `${(paying * price).toLocaleString('tr-TR')} ₺`],
  ].map(([k, v]) => `<div class="stat"><b>${esc(v)}</b><span>${esc(k)}</span></div>`).join('');
  const show = rows.filter((b) => filter === 'all' || (filter === 'due' ? ['grace', 'expired'].includes(b.state) || (b.state === 'trial' && b.daysLeft <= 5) : b.state === filter));
  $('#list').innerHTML = show.map((b) => {
    const [label, color] = STATE[b.state];
    const left = b.state === 'managed' ? '' : b.daysLeft > 0 ? `${b.daysLeft} gün kaldı · ${fmt(b.paidUntil)}` : `${fmt(b.paidUntil)} bitti`;
    return `<div class="card" style="margin:10px 0">
      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <div><b>${esc(b.name)}</b>${b.isDemo ? ' <span class="badge">demo</span>' : ''} <a class="small" href="/${esc(b.slug)}" target="_blank">/${esc(b.slug)}</a><br>
          <span class="small muted">${esc(b.phone || '')} ${b.email ? '· ' + esc(b.email) : ''} · kayıt ${esc((b.createdAt || '').slice(0, 10))} · son 30 gün ${b.appts30} randevu</span></div>
        <div style="text-align:right"><span class="badge" style="background:${color};color:#fff">${label}</span><br><span class="small muted">${esc(left)}</span></div>
      </div>
      ${b.isDemo ? '' : `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">
        <button class="btn sm" data-ext="${b.id}" data-days="30">+1 ay (ödeme geldi)</button>
        <button class="btn sm ghost" data-ext="${b.id}" data-days="365">+1 yıl</button>
        <button class="btn sm ghost" data-ext="${b.id}" data-days="7">+7 gün deneme</button>
        <button class="btn sm ghost" data-bill="${b.id}" data-managed="${b.state === 'managed' ? 0 : 1}">${b.state === 'managed' ? 'Ödeme takibini aç' : 'Süresiz yap'}</button>
        ${b.phone ? `<a class="btn sm ghost" target="_blank" rel="noopener" href="https://wa.me/${esc(b.phone.replace(/\D/g, ''))}">💬 WhatsApp</a>` : ''}
      </div>
      <input class="input small" data-note="${b.id}" value="${esc(b.note || '')}" placeholder="Not (ör. 18 Ara 399 ₺ havale geldi)" style="margin-top:8px">`}
    </div>`;
  }).join('') || '<p class="muted">Bu filtrede işletme yok.</p>';
}

$('#list').addEventListener('click', async (e) => {
  const ext = e.target.closest('[data-ext]');
  const bill = e.target.closest('[data-bill]');
  try {
    if (ext) {
      const b = rows.find((x) => x.id === Number(ext.dataset.ext));
      if (!confirm(`${b.name}: ${ext.dataset.days} gün eklensin mi?`)) return;
      await api(`/api/super/businesses/${b.id}/extend`, { method: 'POST', body: { days: Number(ext.dataset.days) } });
      toast('Süre uzatıldı');
      load();
    } else if (bill) {
      const managed = bill.dataset.managed === '1';
      if (!confirm(managed ? 'Bu işletme süresiz olsun mu? (Ödeme takibi kapanır)' : 'Ödeme takibi açılsın mı?')) return;
      await api(`/api/super/businesses/${bill.dataset.bill}/billing`, { method: 'POST', body: { managed } });
      load();
    }
  } catch (ex) { toast(ex.message); }
});
$('#list').addEventListener('change', async (e) => {
  const note = e.target.closest('[data-note]');
  if (!note) return;
  try { await api(`/api/super/businesses/${note.dataset.note}/note`, { method: 'POST', body: { note: note.value } }); toast('Not kaydedildi'); } catch (ex) { toast(ex.message); }
});
document.querySelectorAll('.f').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.f').forEach((x) => x.classList.toggle('on', x === b));
  filter = b.dataset.f;
  render();
}));
$('#loginForm').onsubmit = async (e) => {
  e.preventDefault();
  $('#err').innerHTML = '';
  try {
    await api('/api/super/login', { method: 'POST', body: { password: $('#pw').value } });
    $('#pw').value = '';
    load();
  } catch (ex) { $('#err').innerHTML = `<div class="err">${esc(ex.message)}</div>`; }
};
$('#logout').onclick = async () => { await api('/api/super/logout', { method: 'POST' }); location.reload(); };
load();
