/* global $, esc, api */
// Printable A4 poster with the shop's booking QR code.
(async function () {
  $('#printBtn').onclick = () => window.print();
  let me;
  try {
    me = (await api('/api/admin/me')).business;
  } catch {
    location.href = '/admin';
    return;
  }
  const qr = await (await fetch('/api/admin/qr.svg')).text();
  const url = `${location.origin}/${me.slug}`;
  document.documentElement.style.setProperty('--accent', me.accent || '#c8102e');
  // The QR SVG comes from our own server (qrcode library output, no user text inside), so it is inlined as-is.
  $('#sheet').innerHTML = `
    <div class="stripes" aria-hidden="true"></div>
    <div class="body">
      ${me.photos?.logo ? `<img class="logo" src="${esc(me.photos.logo)}" alt="">` : ''}
      <h1>${esc(me.name)}</h1>
      <p class="big">Sıra beklemeyin,<br><b>online randevu alın!</b></p>
      <div class="qr">${qr}</div>
      <p class="how">📱 Telefonunuzun kamerasını QR koda tutun</p>
      <p class="url">${esc(url.replace(/^https?:\/\//, ''))}</p>
      <ul class="perks">
        <li>✓ 7/24 randevu</li><li>✓ Üyelik yok</li><li>✓ 30 saniye</li>
      </ul>
      ${me.phone ? `<p class="phone">📞 ${esc(me.phone)}</p>` : ''}
    </div>
    <div class="stripes" aria-hidden="true"></div>`;
  document.title = `${me.name} – QR Afiş`;
})();
