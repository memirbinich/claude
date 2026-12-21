// Self-service sign-up: live address check, then create the shop and go to the panel.
(async function () {
  $('.js-host').textContent = `${location.host}/`;
  api('/api/site').then((s) => {
    $('.js-trial').textContent = s.trialDays;
    $('.js-price').textContent = Number(s.price).toLocaleString('tr-TR');
  }).catch(() => {});

  const slugify = (s) => {
    const map = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'c', Ğ: 'g', İ: 'i', Ö: 'o', Ş: 's', Ü: 'u' };
    return s.replace(/[çğıöşüÇĞİÖŞÜ]/g, (c) => map[c]).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  };
  let slugTouched = false;
  let timer;
  const msg = $('#slugMsg');
  function check() {
    clearTimeout(timer);
    const slug = slugify($('#sSlug').value);
    if (!slug) { msg.textContent = ''; return; }
    timer = setTimeout(async () => {
      try {
        const r = await api(`/api/signup/slug?slug=${encodeURIComponent(slug)}`);
        if (slugify($('#sSlug').value) !== r.slug) return; // the user kept typing
        msg.innerHTML = r.available ? `<span style="color:#1a8f4a">✓ ${esc(location.host)}/${esc(r.slug)} boşta</span>` : `<span style="color:#c8102e">✗ ${esc(r.problem)}</span>`;
      } catch { msg.textContent = ''; }
    }, 300);
  }
  $('#sName').addEventListener('input', () => {
    if (!slugTouched) { $('#sSlug').value = slugify($('#sName').value); check(); }
  });
  $('#sSlug').addEventListener('input', () => { slugTouched = true; check(); });
  $('#sSlug').addEventListener('blur', () => { $('#sSlug').value = slugify($('#sSlug').value); });

  $('#signupForm').onsubmit = async (e) => {
    e.preventDefault();
    const err = $('#sErr');
    err.innerHTML = '';
    if (!$('#sTerms').checked) { err.innerHTML = '<div class="err">Kullanım şartlarını kabul etmelisiniz.</div>'; return; }
    const btn = $('#sBtn');
    btn.disabled = true;
    btn.textContent = 'Açılıyor…';
    try {
      const r = await api('/api/signup', { method: 'POST', body: {
        name: $('#sName').value.trim(), slug: slugify($('#sSlug').value), phone: $('#sPhone').value.trim(),
        email: $('#sEmail').value.trim(), password: $('#sPass').value, terms: true, website: $('#sWeb').value,
      } });
      localStorage.setItem('admin_slug', r.slug);
      location.href = '/admin#hosgeldin';
    } catch (ex) {
      err.innerHTML = `<div class="err">${esc(ex.message)}</div>`;
      btn.disabled = false;
      btn.textContent = 'Dükkanımı aç';
    }
  };
})();
