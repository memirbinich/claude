// Landing page: fills the WhatsApp "try it" links and the demo links from /api/site.
(async function () {
  const year = document.querySelector('.js-year');
  if (year) year.textContent = new Date().getFullYear();

  let site = {};
  try {
    const r = await fetch('/api/site');
    site = await r.json();
  } catch { /* offline: keep defaults */ }

  if (site.price) document.querySelectorAll('.js-price').forEach((el) => { el.textContent = Number(site.price).toLocaleString('tr-TR'); });
  if (site.trialDays) document.querySelectorAll('.js-trial').forEach((el) => { el.textContent = site.trialDays; });
  const demo = `/${site.demo || 'ornek-berber'}`;
  document.querySelectorAll('.js-demo').forEach((a) => { a.href = demo; });
  const frame = document.querySelector('.js-demo-frame');
  if (frame && frame.getAttribute('src') !== demo) frame.src = demo;

  const text = encodeURIComponent('Merhaba, berber online randevu sistemini dükkanımda ücretsiz denemek istiyorum.');
  document.querySelectorAll('.js-wa').forEach((a) => {
    if (site.whatsapp) {
      a.href = `https://wa.me/${site.whatsapp}?text=${text}`;
      a.target = '_blank';
      a.rel = 'noopener';
      a.classList.remove('hidden');
    } else {
      a.remove(); // no sales number set: sign-up is the way in
    }
  });
})();
