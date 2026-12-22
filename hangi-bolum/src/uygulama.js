import { SIKAYETLER, TEHLIKELER, KRONIK, BOLUMLER, SEVIYELER } from './kurallar.js';
import { metniOku } from './metin.js';
import { degerlendir, sorulariGetir, hekimOzeti } from './motor.js';

const ekran = document.getElementById('ekran');
const cubuk = document.getElementById('ilerleme');
const kacir = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const $ = (s) => ekran.querySelector(s);
const $$ = (s) => [...ekran.querySelectorAll(s)];

// Bilerek yalnızca bellekte: sağlık verisi localStorage'a yazılmaz.
const bos = () => ({ adim: 'giris', metin: '', sikayetler: [], tehlikeler: [], profil: { yas: '', cinsiyet: '', gebe: undefined, kronik: [], ilac: '' }, cevaplar: {}, soru: 0 });
let d = bos();

function goster(html, yuzde) {
  ekran.innerHTML = html;
  cubuk.hidden = yuzde == null;
  cubuk.firstElementChild.style.width = `${yuzde ?? 0}%`;
  cubuk.setAttribute('aria-valuenow', Math.round(yuzde ?? 0));
  scrollTo(0, 0);
}
function git(adim) { d.adim = adim; EKRANLAR[adim](); ekran.focus({ preventScroll: true }); }
const tikla = (secici, f) => $$(secici).forEach((b) => b.addEventListener('click', () => f(b)));
const dugmeler = (ana, geri = true) => `<div class="dugmeler">${geri ? '<button type="button" class="geri" id="geri">Geri</button>' : ''}<button class="ana" id="devam">${ana}</button></div>`;

const CIZGILER = [['#d3202e', 'Kardiyoloji', 60], ['#1557c0', 'Nöroloji', 135], ['#16181d', 'Kulak Burun Boğaz', 210], ['#7a2d8f', 'Göz Hastalıkları', 285], ['#0b7a75', 'Dahiliye', 360]];
const zeminCizgileri = () => `<svg viewBox="0 0 600 420" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Hastane zeminindeki renkli çizgiler bölümlere ayrılıyor">${CIZGILER.map(([renk, ad, y], i) => {
  const x = 150 - i * 26;
  return `<path d="M${x} 440V${y + 24}Q${x} ${y} ${x + 24} ${y}H250" fill="none" stroke="${renk}" stroke-width="14"/><path d="M246 ${y - 18}l26 18-26 18z" fill="${renk}"/><text x="288" y="${y + 10}" font-size="29" font-weight="800" fill="#16181d">${ad}</text>`;
}).join('')}</svg>`;

const ORNEKLER = ['Başım dönüyor', 'Karnım ağrıyor', 'Döküntüm var', 'İdrarda yanma', 'Çarpıntım var'];

const EKRANLAR = {
  giris() {
    goster(`<section class="giris"><form id="f">
      <h1>Hangi bölüme gitmeliyim?</h1>
      <label for="metin">Şikâyetini kendi cümlelerinle yaz.</label>
      <textarea id="metin" maxlength="500" placeholder="Örneğin: İki gündür başım dönüyor, midem bulanıyor">${kacir(d.metin)}</textarea>
      <div class="cipler">${ORNEKLER.map((o) => `<button type="button" data-o="${o}">${o}</button>`).join('')}</div>
      <button class="ana" id="devam">Devam et</button>
      <small>18 yaş ve üzeri için. Birkaç dakika sürer, üyelik gerekmez.</small>
    </form>${zeminCizgileri()}</section>`);
    tikla('[data-o]', (b) => { $('#metin').value = b.dataset.o; $('#metin').focus(); });
    $('#f').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const metin = $('#metin').value;
      if (metin !== d.metin || !d.metin) {
        const { sikayetler, tehlikeler } = metniOku(metin);
        Object.assign(d, { metin, sikayetler: sikayetler.slice(0, 3), tehlikeler, otomatik: tehlikeler, cevaplar: {}, soru: 0 });
      }
      git('tehlike');
    });
  },

  tehlike() {
    goster(`<form id="f" class="dar">
      <h2>Şu anda bunlardan biri var mı?</h2>
      ${d.otomatik?.length ? '<p class="uyari">Yazdıklarına göre bazılarını işaretledik. Yanlışsa kaldır.</p>' : '<p class="not">Varsa işaretle. Yoksa devam et.</p>'}
      <div class="liste tehlike">${TEHLIKELER.map((t) => `<label><input type="checkbox" id="${t.id}" value="${t.id}" ${d.tehlikeler.includes(t.id) ? 'checked' : ''}><span>${t.metin}</span></label>`).join('')}</div>
      ${dugmeler('Hiçbiri yok')}</form>`, 12);
    const yaz = () => { d.tehlikeler = $$('input:checked').map((i) => i.value); $('#devam').textContent = d.tehlikeler.length ? 'Ne yapmalıyım?' : 'Hiçbiri yok'; };
    yaz();
    $$('input').forEach((i) => i.addEventListener('change', yaz));
    $('#geri').onclick = () => git('giris');
    $('#f').addEventListener('submit', (ev) => { ev.preventDefault(); git(d.tehlikeler.length ? 'acil' : 'sikayet'); });
  },

  // Profil sorulmadan, gecikmeden.
  acil() { sonucTabelasi(degerlendir({ ...d, profil: { ...d.profil, yas: 40 } }), false); },

  sikayet() {
    const bulundu = d.sikayetler.length > 0;
    goster(`<form id="f" class="dar">
      <h2>${bulundu ? 'Şikâyetini doğru anladık mı?' : 'Şikâyetine en yakın olanı seç'}</h2>
      <p class="not">En fazla üç tane seçebilirsin. Seni en çok zorlayanı ilk seç.</p>
      <div class="cipler">${[...SIKAYETLER].sort((a, b) => d.sikayetler.includes(b.id) - d.sikayetler.includes(a.id)).map((s) => `<button type="button" data-s="${s.id}" aria-pressed="${d.sikayetler.includes(s.id)}">${s.ad}</button>`).join('')}</div>
      <p class="hata" id="hata" role="status" hidden></p>
      ${dugmeler('Devam et')}</form>`, 22);
    const yaz = () => { $('#devam').textContent = d.sikayetler.length ? 'Devam et' : 'Listede yok, devam et'; };
    yaz();
    tikla('[data-s]', (b) => {
      const id = b.dataset.s; const var_ = d.sikayetler.includes(id);
      const dolu = !var_ && d.sikayetler.length === 3;
      $('#hata').hidden = !dolu; $('#hata').textContent = dolu ? 'En fazla üç şikâyet seçebilirsin. Önce birini kaldır.' : '';
      if (dolu) return;
      d.sikayetler = var_ ? d.sikayetler.filter((x) => x !== id) : [...d.sikayetler, id];
      b.setAttribute('aria-pressed', !var_); yaz();
    });
    $('#geri').onclick = () => git('tehlike');
    $('#f').addEventListener('submit', (ev) => { ev.preventDefault(); git('profil'); });
  },

  profil() {
    const p = d.profil;
    const grup = (ad, secenekler, secili) => `<div class="cipler" data-grup="${ad}">${secenekler.map(([k, v]) => `<button type="button" data-k="${k}" aria-pressed="${secili === k}">${v}</button>`).join('')}</div>`;
    goster(`<form id="f" class="dar" novalidate>
      <h2>Seni biraz tanıyalım</h2><p class="not">Aynı belirti, yaşa ve hastalıklara göre farklı önem taşır.</p>
      <label class="etiket" for="yas">Yaşın</label><input type="number" id="yas" inputmode="numeric" min="0" max="120" value="${kacir(p.yas)}"><br><br>
      <fieldset><legend>Cinsiyetin</legend>${grup('cinsiyet', [['kadin', 'Kadın'], ['erkek', 'Erkek'], ['belirtmedi', 'Belirtmek istemiyorum']], p.cinsiyet)}</fieldset>
      <fieldset id="gebelik"><legend>Gebe misin?</legend>${grup('gebe', [['hayir', 'Hayır'], ['evet', 'Evet'], ['belki', 'Olabilir']], p.gebe)}</fieldset>
      <fieldset><legend>Sende olanlar</legend><div class="liste">${KRONIK.map((k) => `<label><input type="checkbox" id="k_${k.id}" value="${k.id}" ${p.kronik.includes(k.id) ? 'checked' : ''}>${k.ad}</label>`).join('')}</div></fieldset>
      <label class="etiket" for="ilac">Kullandığın ilaçlar ve alerjilerin (isteğe bağlı)</label><input type="text" id="ilac" maxlength="200" value="${kacir(p.ilac)}">
      <p class="hata" id="hata" role="alert" hidden></p>${dugmeler('Sorulara geç')}</form>`, 32);
    const gebelikSor = () => p.cinsiyet && p.cinsiyet !== 'erkek' && !(Number($('#yas').value) > 55);
    const tazele = () => { $('#gebelik').hidden = !gebelikSor(); };
    tazele();
    $('#yas').addEventListener('input', tazele);
    tikla('[data-grup] button', (b) => {
      p[b.parentElement.dataset.grup] = b.dataset.k;
      [...b.parentElement.children].forEach((x) => x.setAttribute('aria-pressed', x === b)); tazele();
    });
    const oku = () => { p.yas = $('#yas').value; p.kronik = $$('input:checked').map((i) => i.value); p.ilac = $('#ilac').value; };
    $('#geri').onclick = () => { oku(); git('sikayet'); };
    $('#f').addEventListener('submit', (ev) => {
      ev.preventDefault(); oku();
      const yas = Number(p.yas);
      const hata = !p.yas || !Number.isInteger(yas) || yas < 0 || yas > 120 ? 'Yaşını tam sayı olarak yaz.' : !p.cinsiyet ? 'Cinsiyet için bir seçenek işaretle.' : yas >= 18 && gebelikSor() && !p.gebe ? 'Gebelik sorusunu cevapla.' : '';
      if (hata) { $('#hata').textContent = hata; $('#hata').hidden = false; return; }
      p.yas = yas;
      if (!gebelikSor()) p.gebe = undefined;
      if (yas < 18) return git('cocuk');
      d.soru = 0; git('sorular');
    });
  },

  cocuk() {
    goster(`<div class="dar"><h2>Bu sürüm çocuklar için değil</h2>
      <p>Çocuklarda belirtiler farklı değerlendirilir. Aile hekimine ya da Çocuk Sağlığı ve Hastalıkları bölümüne başvurun.</p>
      <p>Üç aydan küçük bebekte ateş, nefes almada zorlanma, uyandırılamama, morarma veya nöbet varsa <a href="tel:112">112’yi arayın</a>.</p>
      <div class="dugmeler"><button class="geri" id="geri">Geri</button></div></div>`);
    $('#geri').onclick = () => git('profil');
  },

  sorular() {
    const liste = sorulariGetir(d.sikayetler, d.profil);
    const s = liste[d.soru];
    if (!s) return git('sonuc');
    const secenekler = s.tip === 'secim' ? s.secenekler.map((x) => [x.id, x.ad]) : [['evet', 'Evet'], ['hayir', 'Hayır'], ['belirsiz', 'Emin değilim']];
    goster(`<div class="dar"><p class="not">Soru ${d.soru + 1} / ${liste.length}</p><h2 id="soru">${s.metin}</h2>
      <div class="liste" role="group" aria-labelledby="soru">${secenekler.map(([k, v]) => `<button type="button" class="secenek" data-c="${k}" aria-pressed="${d.cevaplar[s.id] === k}">${v}</button>`).join('')}</div>
      <div class="dugmeler"><button type="button" class="geri" id="geri">Geri</button></div></div>`, 35 + 60 * d.soru / liste.length);
    tikla('[data-c]', (b) => {
      d.cevaplar[s.id] = b.dataset.c;
      // 112 gerektiren cevapta kalan sorularla vakit kaybetme.
      if (s.tip === 'evet' && s.seviye === 3 && b.dataset.c === 'evet') return git('sonuc');
      d.soru += 1; git('sorular');
    });
    $('#geri').onclick = () => { if (d.soru) { d.soru -= 1; git('sorular'); } else git('profil'); };
  },

  sonuc() { sonucTabelasi(degerlendir(d), true); },
};

function sonucTabelasi(r, profilVar) {
  const sv = SEVIYELER[r.seviye];
  const acil = r.seviye >= 2;
  const madde = (l) => `<ul>${l.map((x) => `<li>${kacir(x)}</li>`).join('')}</ul>`;
  const ok = '<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M8 40h58M42 14l26 26-26 26" fill="none" stroke="currentColor" stroke-width="11"/></svg>';
  goster(`<section class="tabela s${r.seviye}"><div>
      <h1>${sv.ad}</h1>
      <p>${r.kendineZarar ? 'Bunu söylemen önemli. Yalnız kalma, güvendiğin birine şimdi haber ver ve zarar verebileceğin şeylerden uzaklaş. 112’yi ara, ne hissettiğini anlat.' : sv.aciklama}</p>
      ${r.nedenler.length && !r.kendineZarar ? madde(r.nedenler) : ''}
      ${r.seviye === 3 ? '<a class="ara" href="tel:112">112’yi ara</a>' : `<div class="yon">${ok}<div><b>${acil ? 'Acil Servis' : BOLUMLER[r.bolum]}</b>${acil ? '' : `<span>Randevu bulamazsan: ${r.digerBolumler.map((b) => BOLUMLER[b]).join(' ya da ')}</span>`}</div></div>`}
    </div></section>
    <div class="sonuc">
      ${acil ? '' : `<section><h3>Hekime sorabileceklerin</h3>${madde(r.sor)}</section><section><h3>Bunlar olursa bekleme, acile git</h3>${madde(r.izle)}</section>
      <section class="tam"><h3>Randevu</h3><p>MHRS uygulamasından ya da ALO 182’den randevu alabilirsin. Kararsızsan aile hekimin de iyi bir başlangıç.</p></section>`}
      ${profilVar ? `<section class="tam ozet"><h3>${acil ? 'Sağlık ekibine göster' : 'Hekime göstereceğin özet'}</h3><pre id="ozet">${kacir(hekimOzeti(d, r))}</pre>
        <div class="dugmeler"><button class="ana" id="kopya">Özeti kopyala</button>${self === top ? '<button class="ikincil" id="yazdir">Yazdır</button>' : ''}</div><p id="durum" role="status"></p></section>` : ''}
      <div class="tam dugmeler"><button class="geri" id="geri">Cevaplara dön</button><button class="ikincil" id="yeni">Yeni şikâyet</button></div>
    </div>`);
  $('#geri').onclick = () => git(profilVar ? 'sorular' : 'tehlike');
  if (profilVar) {
    const son = sorulariGetir(d.sikayetler, d.profil).length - 1;
    d.soru = Math.min(d.soru, son);
    $('#kopya').onclick = async () => {
      try { await navigator.clipboard.writeText($('#ozet').textContent); $('#durum').textContent = 'Kopyalandı.'; } catch {
        getSelection().selectAllChildren($('#ozet')); $('#durum').textContent = 'Otomatik kopyalanamadı. Metin seçildi, elle kopyala.';
      }
    };
    if ($('#yazdir')) $('#yazdir').onclick = () => print();
  }
  $('#yeni').onclick = () => { d = bos(); git('giris'); };
}

document.getElementById('ev').onclick = () => { d = bos(); git('giris'); };
EKRANLAR.giris();
