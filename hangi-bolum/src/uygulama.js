import { SIKAYETLER, TEHLIKELER, KRONIK, BOLUMLER, SEVIYELER } from './kurallar.js';
import { metniOku, ilacSorusu } from './metin.js';
import { degerlendir, sorulariGetir, hekimOzeti, hataBildirimi } from './motor.js';
import { KAYNAKLAR, ILAC_KAYNAK, SAYFA, KURUM, BELGELI } from './kaynaklar.js';
import { TESTLER, BELGELER, testBul, tahlilDegerlendir } from './tahlil.js';
import { metniCoz } from './rapor.js';
import { pdfOku } from './pdf.js';
import { karsilastir, KARSILASTIRMA_KAYNAK } from './karsilastir.js';

const ekran = document.getElementById('ekran');
const cubuk = document.getElementById('ilerleme');
const kacir = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const $ = (s) => ekran.querySelector(s);
const $$ = (s) => [...ekran.querySelectorAll(s)];

// Bilerek yalnızca bellekte: sağlık verisi localStorage'a yazılmaz.
const bos = () => ({ adim: 'giris', metin: '', sikayetler: [], tehlikeler: [], profil: { yas: '', cinsiyet: '', gebe: undefined, kronik: [], ilac: '' }, cevaplar: {}, soru: 0, rapor: '', satirlar: [], okunan: 0, atlanan: [], tarih: '', eski: null });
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

const ORNEK_RAPOR = `Hemoglobin (HGB)  10,2  g/dL  12 - 16
Trombosit (PLT)  250  10^3/µL  150 - 400
Glukoz (Açlık)  112  mg/dL  70 - 100
Kreatinin  0,8  mg/dL  0,5 - 0,9
Potasyum  6,1  mmol/L  3,5 - 5,1
Ferritin  6  ng/mL  13 - 150`;

const secimGrubu = (ad, secenekler, secili) => `<div class="cipler" data-grup="${ad}">${secenekler.map(([k, v]) => `<button type="button" data-k="${k}" aria-pressed="${secili === k}">${v}</button>`).join('')}</div>`;
const CINS = [['kadin', 'Kadın'], ['erkek', 'Erkek'], ['belirtmedi', 'Belirtmek istemiyorum']];
const GEBELIK = [['hayir', 'Hayır'], ['evet', 'Evet'], ['belki', 'Olabilir']];
const gebelikSorulur = (p, yas) => p.cinsiyet && p.cinsiyet !== 'erkek' && !(Number(yas) > 55);
const bag = (url, ad) => `<a href="${url}" target="_blank" rel="noopener">${kacir(ad)}</a>`;

// Rapor satırı düzenleyicisi: yeni ve eski sonuç ekranları ortak kullanır.
const rakam = (x) => kacir(x ?? '');
const satirHtml = (x, i, sabit) => { const t = testBul(x.test); return `<fieldset class="satir${x.uyari ? ' dikkat' : ''}" data-i="${i}"><legend class="gizli">${t.ad}</legend>
  <label class="g2">Test<select data-a="test">${(sabit ? TESTLER.filter((y) => sabit.includes(y.id)) : TESTLER).map((y) => `<option value="${y.id}" ${y.id === x.test ? 'selected' : ''}>${y.ad}</option>`).join('')}</select></label>
  <label>Sonuç<input type="text" inputmode="decimal" data-a="deger" value="${rakam(x.deger)}"></label>
  <label>Birim<select data-a="birim">${t.birimler.map((b, j) => `<option value="${j}" ${j === x.birim ? 'selected' : ''}>${b.ad || 'birimsiz'}</option>`).join('')}</select></label>
  <label>Aralık, alt<input type="text" inputmode="decimal" data-a="alt" value="${rakam(x.alt)}"></label>
  <label>Aralık, üst<input type="text" inputmode="decimal" data-a="ust" value="${rakam(x.ust)}"></label>
  <button type="button" class="sil" data-sil="${i}">Kaldır</button>
  ${x.ham ? `<div class="okundu">${x.uyari ? `<p class="dikkatyazi">${kacir(x.uyari)}</p>` : ''}<p>Raporda okuduğumuz: ${kacir(x.ham)}</p><label><input type="checkbox" data-onay ${x.onay ? 'checked' : ''}>${t.ad}: raporumla aynı</label></div>` : ''}</fieldset>`; };
const satirlariAl = (liste) => $$('.satir').map((f, i) => { const { ham, uyari } = liste[i]; return { ...Object.fromEntries([...f.querySelectorAll('[data-a]')].map((g) => [g.dataset.a, g.dataset.a === 'birim' ? Number(g.value) : g.value.trim()])), ham, uyari, onay: f.querySelector('[data-onay]')?.checked }; });
// Onaydan sonra değişen satır yeniden onay ister.
const onayTazele = () => $$('.satir').forEach((f) => f.querySelectorAll('[data-a]').forEach((g) => g.addEventListener('input', () => { const o = f.querySelector('[data-onay]'); if (o) o.checked = false; })));
const satirHatasi = (liste) => { const n = liste.filter((x) => x.ham && !x.onay).length; const idler = liste.map((x) => x.test);
  return liste.some((x) => !x.deger) ? 'Boş kalan sonuçları yaz ya da satırı kaldır.' : new Set(idler).size < idler.length ? 'Aynı test iki kez yazılmış. Birini kaldır.' : n ? `${n} değeri henüz onaylamadın. Her birini raporunla karşılaştırıp işaretle.` : ''; };
const hataGoster = (yazi, liste) => { $('#hata').textContent = yazi; $('#hata').hidden = false; const i = liste?.findIndex((x) => x.ham && !x.onay); if (yazi.includes('onaylamadın') && i >= 0) $$('.satir')[i].querySelector('[data-onay]').focus(); };
const atlananHtml = (a) => (a.length ? `<details class="atlanan"><summary>Yorumlayamadığımız ${a.length} satır</summary><p class="not">Bu testleri tanımıyoruz ya da emin olamadık. Listedeki bir testi eksik okuduysak elle ekle.</p><ul>${a.map((x) => `<li>${kacir(x)}</li>`).join('')}</ul></details>` : '');
const tarihYaz = (t) => (t ? t.split('-').reverse().join('.') : '');
const pdfAlani = (id) => `<label class="ikincil dosya">PDF seç<input type="file" id="${id}" accept="application/pdf,.pdf"></label>`;
/** Seçilen PDF'i okur. Bu sırada ekran değiştiyse sonuç atılır. */
function pdfKur(id, bitince) {
  $(`#${id}`).addEventListener('change', async (ev) => {
    const girdi = ev.target; const dosya = girdi.files[0]; if (!dosya) return;
    const durum = $('#pdfdurum'); durum.className = 'not'; durum.textContent = 'PDF okunuyor...'; girdi.disabled = true;
    try { const o = await pdfOku(dosya); if (durum.isConnected) bitince(o); } catch (x) { if (durum.isConnected) { durum.className = 'hata'; durum.textContent = x.message; } } finally { girdi.disabled = false; girdi.value = ''; }
  });
}

const EKRANLAR = {
  giris() {
    goster(`<section class="giris"><form id="tf">
      <h1>Kan tahlilin tehlikeli mi?</h1>
      <label for="rapor">Tahlil PDF’ini seç ya da sonuçları raporundan kopyalayıp yapıştır.</label>
      <textarea id="rapor" maxlength="8000" rows="5" placeholder="Hemoglobin  10,2  g/dL  12 - 16&#10;Potasyum  4,3  mmol/L  3,5 - 5,1">${kacir(d.rapor)}</textarea>
      <div class="dugmeler"><button class="ana" id="tdevam">Tahlilimi yorumla</button>${pdfAlani('pdf')}<button type="button" class="ikincil" id="elle">Elle gir</button></div>
      <p id="pdfdurum" class="not" role="status"></p>
      <button type="button" class="metindugme" id="ornek">Örnek raporla dene</button>
    </form>${zeminCizgileri()}</section>
    <form id="f" class="dar">
      <h2>Tahlilin yok, şikâyetin mi var?</h2>
      <label for="metin" class="not">Kendi cümlelerinle yaz. Ne kadar acil olduğunu ve hangi bölüme gideceğini söyleyelim.</label>
      <textarea id="metin" maxlength="500" placeholder="Örneğin: İki gündür başım dönüyor, midem bulanıyor">${kacir(d.metin)}</textarea>
      <div class="cipler">${ORNEKLER.map((o) => `<button type="button" data-o="${o}">${o}</button>`).join('')}</div>
      <button class="ana" id="devam">Devam et</button>
      <p class="not altnot">18 yaş ve üzeri için. Üyelik gerekmez.</p>
    </form>`);
    const tahlileGit = ({ satirlar = [], atlanan = [], tarih = '', pdf = false }) => { Object.assign(d, { rapor: pdf ? '' : $('#rapor').value, satirlar, atlanan, tarih, pdf, eski: null, okunan: satirlar.length }); git('tahlil'); };
    pdfKur('pdf', (o) => tahlileGit({ ...o, pdf: true }));
    $('#ornek').onclick = () => { $('#rapor').value = ORNEK_RAPOR; $('#rapor').focus(); };
    $('#elle').onclick = () => tahlileGit({});
    $('#tf').addEventListener('submit', (ev) => { ev.preventDefault(); tahlileGit(metniCoz($('#rapor').value)); });
    tikla('[data-o]', (b) => { $('#metin').value = b.dataset.o; $('#metin').focus(); });
    $('#f').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const metin = $('#metin').value;
      if (metin !== d.metin || !d.metin) {
        const { sikayetler, tehlikeler } = metniOku(metin);
        Object.assign(d, { metin, sikayetler: sikayetler.slice(0, 3), tehlikeler, otomatik: tehlikeler, ilac: ilacSorusu(metin), cevaplar: {}, soru: 0 });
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
    $('#f').addEventListener('submit', (ev) => { ev.preventDefault(); git(d.tehlikeler.length ? 'acil' : d.ilac ? 'ilac' : 'sikayet'); });
  },

  ilac() {
    const birak = d.ilac === 'birakma';
    goster(`<div class="dar"><h2>${birak ? 'İlacını veya tedavini kendi başına bırakma' : 'İlaç ve doz önermiyoruz'}</h2>
      <p>${birak ? 'Bırakmak istemenin nedeni önemli: yan etki, ücret, işe yaramadığını düşünmek. Bunu tedaviyi başlatan hekime söyle. Dozu değiştirmek ya da başka ilaca geçmek mümkün olabilir.' : 'Doğru doz yaşına, böbreklerine, gebeliğe ve diğer ilaçlarına göre değişir. Yanlış bir sayı söylemek yerine seni doğru kişiye yönlendiriyoruz.'}</p>
      <ul><li>Eczacına ya da ilacı yazan hekime sor.</li><li>Sorarken ilacın kutusunu, dozunu ve kullandığın diğer ilaçları göster.</li>${birak ? '<li>Hekimle konuşana kadar değişiklik yapma.</li>' : ''}</ul>
      <p><b>Fazla ilaç aldıysan ya da ilaçtan sonra nefes darlığı, yüzde şişme veya bayılma olduysa <a href="tel:112">112’yi ara</a>.</b></p>
      <p class="kaynak">Kaynak: ${bag(SAYFA(ILAC_KAYNAK[d.ilac][0]), KURUM)}</p>
      <div class="dugmeler"><button class="ana" id="devam">Şikâyetim de var</button><button class="geri" id="geri">Geri</button></div></div>`, 18);
    $('#devam').onclick = () => git('sikayet');
    $('#geri').onclick = () => git('tehlike');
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
    $('#geri').onclick = () => git(d.ilac ? 'ilac' : 'tehlike');
    $('#f').addEventListener('submit', (ev) => { ev.preventDefault(); git('profil'); });
  },

  profil() {
    const p = d.profil;
    goster(`<form id="f" class="dar" novalidate>
      <h2>Seni biraz tanıyalım</h2><p class="not">Aynı belirti, yaşa ve hastalıklara göre farklı önem taşır.</p>
      <label class="etiket" for="yas">Yaşın</label><input type="number" id="yas" inputmode="numeric" min="0" max="120" value="${kacir(p.yas)}"><br><br>
      <fieldset><legend>Cinsiyetin</legend>${secimGrubu('cinsiyet', CINS, p.cinsiyet)}</fieldset>
      <fieldset id="gebelik"><legend>Gebe misin?</legend>${secimGrubu('gebe', GEBELIK, p.gebe)}</fieldset>
      <fieldset><legend>Sende olanlar</legend><div class="liste">${KRONIK.map((k) => `<label><input type="checkbox" id="k_${k.id}" value="${k.id}" ${p.kronik.includes(k.id) ? 'checked' : ''}>${k.ad}</label>`).join('')}</div></fieldset>
      <label class="etiket" for="ilac">Kullandığın ilaçlar ve alerjilerin (isteğe bağlı)</label><input type="text" id="ilac" maxlength="200" value="${kacir(p.ilac)}">
      <p class="hata" id="hata" role="alert" hidden></p>${dugmeler('Sorulara geç')}</form>`, 32);
    const gebelikSor = () => gebelikSorulur(p, $('#yas').value);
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

  tahlil() {
    const p = d.profil;
    if (!d.satirlar.length) d.satirlar = [{ test: 'hb', deger: '', birim: 0, alt: '', ust: '' }];
    goster(`<form id="f" class="dar" novalidate>
      <h2>Değerler raporunla aynı mı?</h2>
      <p class="not">${d.okunan ? `${d.okunan} test okuduk. Her birini raporundakiyle karşılaştır, yanlışı düzelt, doğruysa işaretle.` : d.rapor.trim() || d.pdf ? 'Tanıdığımız bir test okuyamadık. Değerleri elle yaz.' : 'Raporundaki sonucu, birimi ve referans aralığını yaz.'}</p>
      ${d.pdf && d.okunan ? `<p class="uyari">Raporun sana ait olduğunu kontrol et.${d.tarih ? ` Rapordaki tarih: ${tarihYaz(d.tarih)}.` : ''}</p>` : ''}
      <div id="satirlar">${d.satirlar.map((x, i) => satirHtml(x, i)).join('')}</div>
      ${atlananHtml(d.atlanan)}
      <button type="button" class="ikincil" id="ekle">Test ekle</button>
      <h3 class="ara-baslik">Yorum için gerekenler</h3>
      <label class="etiket" for="yas">Yaşın</label><input type="number" id="yas" inputmode="numeric" min="0" max="120" value="${kacir(p.yas)}"><br><br>
      <fieldset><legend>Cinsiyetin</legend>${secimGrubu('cinsiyet', CINS, p.cinsiyet)}</fieldset>
      <fieldset id="gebelik"><legend>Gebe misin?</legend>${secimGrubu('gebe', GEBELIK, p.gebe)}</fieldset>
      <div class="liste"><label><input type="checkbox" id="suland" ${p.kronik.includes('sulandirici') ? 'checked' : ''}>Kan sulandırıcı kullanıyorum</label></div>
      <p class="hata" id="hata" role="alert" hidden></p>${dugmeler('Yorumla')}</form>`);
    const oku = () => {
      p.yas = $('#yas').value;
      p.kronik = [...p.kronik.filter((x) => x !== 'sulandirici'), ...($('#suland').checked ? ['sulandirici'] : [])];
      d.satirlar = satirlariAl(d.satirlar);
    };
    const yenile = () => { const y = scrollY; EKRANLAR.tahlil(); scrollTo(0, y); };
    onayTazele();
    const tazele = () => { $('#gebelik').hidden = !gebelikSorulur(p, $('#yas').value); };
    tazele();
    $('#yas').addEventListener('input', tazele);
    tikla('[data-grup] button', (b) => { p[b.parentElement.dataset.grup] = b.dataset.k; [...b.parentElement.children].forEach((x) => x.setAttribute('aria-pressed', x === b)); tazele(); });
    $$('[data-a=test]').forEach((x) => x.addEventListener('change', () => { oku(); const s = d.satirlar[x.closest('.satir').dataset.i]; Object.assign(s, { birim: 0, alt: '', ust: '', onay: false }); yenile(); }));
    tikla('[data-sil]', (b) => { oku(); d.satirlar.splice(Number(b.dataset.sil), 1); yenile(); });
    $('#ekle').onclick = () => { oku(); const var_ = d.satirlar.map((x) => x.test); d.satirlar.push({ test: (TESTLER.find((t) => !var_.includes(t.id)) ?? TESTLER[0]).id, deger: '', birim: 0, alt: '', ust: '' }); yenile(); };
    $('#geri').onclick = () => { oku(); git('giris'); };
    $('#f').addEventListener('submit', (ev) => {
      ev.preventDefault(); oku();
      const yas = Number(p.yas);
      const hata = satirHatasi(d.satirlar) || (!p.yas || !Number.isInteger(yas) || yas < 0 || yas > 120 ? 'Yaşını tam sayı olarak yaz.' : !p.cinsiyet ? 'Cinsiyet için bir seçenek işaretle.' : yas >= 18 && gebelikSorulur(p, yas) && !p.gebe ? 'Gebelik sorusunu cevapla.' : '');
      if (hata) { hataGoster(hata, d.satirlar); return; }
      if (!gebelikSorulur(p, yas)) p.gebe = undefined;
      git(yas < 18 ? 'cocukTahlil' : 'tahlilSonuc');
    });
  },

  eski() {
    d.eski ??= { satirlar: [], tarih: '', lab: undefined, okundu: false, metin: '' };
    const e = d.eski; const yeniler = d.satirlar.map((x) => x.test);
    const al = ({ satirlar, tarih = '' }) => { Object.assign(e, { satirlar: satirlar.filter((x) => yeniler.includes(x.test)), tarih, okundu: true, digeri: satirlar.length }); git('eski'); };
    if (!e.okundu) {
      goster(`<form id="f" class="dar"><h2>Eski sonucunu ekle</h2>
        <label for="eskirapor" class="not">Yalnızca iki raporda da olan testleri yan yana koyarız. Eski PDF’i seç ya da sonuçları yapıştır.</label>
        <textarea id="eskirapor" maxlength="8000" rows="5">${kacir(e.metin)}</textarea>
        <div class="dugmeler"><button class="ana" id="devam">Oku</button>${pdfAlani('eskipdf')}<button type="button" class="ikincil" id="eskielle">Elle gir</button><button type="button" class="geri" id="geri">Geri</button></div>
        <p id="pdfdurum" class="not" role="status"></p></form>`);
      pdfKur('eskipdf', al);
      $('#eskielle').onclick = () => al({ satirlar: [{ test: yeniler[0], deger: '', birim: 0, alt: '', ust: '' }] });
      $('#geri').onclick = () => git('tahlilSonuc');
      $('#f').addEventListener('submit', (ev) => { ev.preventDefault(); e.metin = $('#eskirapor').value; if (!e.metin.trim()) { $('#pdfdurum').className = 'hata'; $('#pdfdurum').textContent = 'Eski sonuçları yapıştır, PDF seç ya da elle gir.'; return; } al(metniCoz(e.metin)); });
      return;
    }
    goster(`<form id="f" class="dar" novalidate><h2>Eski değerler doğru mu?</h2>
      <p class="not">${e.satirlar.length ? 'Her birini eski raporundakiyle karşılaştır, doğruysa işaretle.' : 'Bu raporda yeni raporunla ortak bir test okuyamadık. Elle ekleyebilirsin.'}</p>
      <div id="satirlar">${e.satirlar.map((x, i) => satirHtml(x, i, yeniler)).join('')}</div>
      <button type="button" class="ikincil" id="ekle">Test ekle</button>
      <h3 class="ara-baslik">Raporların</h3>
      <div class="tarihler"><label class="etiket">Eski raporun tarihi<input type="date" id="et" value="${e.tarih}"></label><label class="etiket">Yeni raporun tarihi<input type="date" id="yt" value="${d.tarih}"></label></div>
      <fieldset><legend>İki sonuç aynı laboratuvardan mı?</legend>${secimGrubu('lab', [['evet', 'Evet'], ['hayir', 'Hayır'], ['bilmiyor', 'Emin değilim']], e.lab)}</fieldset>
      <p class="hata" id="hata" role="alert" hidden></p>${dugmeler('Karşılaştır')}</form>`);
    const oku = () => { e.satirlar = satirlariAl(e.satirlar); e.tarih = $('#et').value; d.tarih = $('#yt').value; };
    const yenile = () => { const y = scrollY; EKRANLAR.eski(); scrollTo(0, y); };
    onayTazele();
    tikla('[data-grup=lab] button', (b) => { e.lab = b.dataset.k; [...b.parentElement.children].forEach((x) => x.setAttribute('aria-pressed', x === b)); });
    $$('[data-a=test]').forEach((x) => x.addEventListener('change', () => { oku(); Object.assign(e.satirlar[x.closest('.satir').dataset.i], { birim: 0, alt: '', ust: '', onay: false }); yenile(); }));
    tikla('[data-sil]', (b) => { oku(); e.satirlar.splice(Number(b.dataset.sil), 1); yenile(); });
    $('#ekle').onclick = () => { oku(); const var_ = e.satirlar.map((x) => x.test); e.satirlar.push({ test: yeniler.find((t) => !var_.includes(t)) ?? yeniler[0], deger: '', birim: 0, alt: '', ust: '' }); yenile(); };
    $('#geri').onclick = () => { e.okundu = false; git('eski'); };
    $('#f').addEventListener('submit', (ev) => {
      ev.preventDefault(); oku();
      const hata = !e.satirlar.length ? 'Karşılaştırmak için en az bir test ekle.' : satirHatasi(e.satirlar) || (!e.tarih || !d.tarih ? 'İki raporun tarihini de yaz.' : e.tarih >= d.tarih ? 'Eski raporun tarihi yeni raporunkinden önce olmalı.' : !e.lab ? 'Laboratuvar sorusunu cevapla.' : '');
      if (hata) { hataGoster(hata, e.satirlar); return; }
      git('karsilastirma');
    });
  },

  karsilastirma() {
    const e = d.eski; const ayni = e.lab === 'evet';
    const l = karsilastir(d.satirlar, e.satirlar, d.profil, ayni); const tr = (v) => String(v).replace('.', ',');
    const atlanan = e.satirlar.length - l.length;
    goster(`<section class="dar"><h2>Eski ve yeni sonuçların</h2>
      <p class="uyari">Bu karşılaştırma aciliyeti değiştirmez. Değerin eskiye göre düzelmiş olsa bile yeni sonucunun yorumu geçerlidir: <b>${kacir(d.tahlil.hukum)}</b>.</p>
      ${ayni ? '<p>Küçük farklar ölçümden de kaynaklanabilir. Değişimin ne anlama geldiğini hekimin değerlendirir.</p>' : `<p>Farklı laboratuvarların sonuçları birbiriyle kıyaslanamaz. Bu yüzden değerleri yalnızca yan yana gösteriyoruz, farkı hesaplamıyoruz.</p>`}
      ${l.length ? `<table class="kars"><thead><tr><th scope="col">Test</th><th scope="col">Eski<br><small>${tarihYaz(e.tarih)}</small></th><th scope="col">Yeni<br><small>${tarihYaz(d.tarih)}</small></th>${ayni ? '<th scope="col">Fark</th>' : ''}</tr></thead><tbody>${l.map((x) => `<tr><th scope="row">${x.test.ad}<br><small>${x.birim}${x.cevrildi ? ', birim çevrildi' : ''}</small></th><td><b>${tr(x.eski)}</b><br><small>${x.eskiDurum}</small></td><td><b>${tr(x.yeni)}</b><br><small>${x.yeniDurum}</small></td>${ayni ? `<td><b>${x.fark > 0 ? '+' : ''}${tr(x.fark)}</b></td>` : ''}</tr>`).join('')}</tbody></table>` : ''}
      ${atlanan ? `<p>${atlanan} testi karşılaştıramadık. Eski ya da yeni değeri birimiyle uyuşmuyor.</p>` : ''}
      <p class="kaynak">Kaynak: ${bag(KARSILASTIRMA_KAYNAK.url, KURUM)}</p>
      <div class="dugmeler"><button class="ana" id="don">Yeni sonucumun yorumuna dön</button><button class="geri" id="geri">Eski değerleri düzelt</button></div></section>`);
    $('#don').onclick = () => git('tahlilSonuc');
    $('#geri').onclick = () => git('eski');
  },

  cocukTahlil() {
    goster(`<div class="dar"><h2>Çocuk tahlillerini yorumlamıyoruz</h2><p>Çocuklarda normal değerler yaşa göre değişir. Sonucu isteyen hekime ya da Çocuk Sağlığı ve Hastalıkları bölümüne gösterin.</p>
      <div class="dugmeler"><button class="geri" id="geri">Geri</button></div></div>`);
    $('#geri').onclick = () => git('tahlil');
  },

  tahlilSonuc() {
    const r = tahlilDegerlendir(d.satirlar, d.profil);
    d.tahlil = { seviye: r.seviye, hukum: r.baslik, baslik: r.sonuclar[0].seviye === r.seviye ? `${r.sonuclar[0].test.ad}, ${r.sonuclar[0].baslik}` : r.baslik,
      satirlar: d.satirlar.map((x) => { const t = testBul(x.test); return `- ${t.ad}: ${x.deger} ${t.birimler[x.birim].ad}${x.alt || x.ust ? ` (rapor aralığı ${x.alt || '...'} - ${x.ust || '...'})` : ''}`; }) };
    const ETIKET = { kritik: 'Tehlikeli olabilir', disinda: 'Sınır dışında', hata: 'Kontrol et', belirsiz: 'Yorumlanamadı', icinde: 'Sınır içinde' };
    const yesil = r.hukum === 'icinde';
    const kart = (x) => { const yer = d.satirlar.find((y) => y.test === x.test.id); return `<article class="deger ${x.durum}${x.durum === 'disinda' && x.seviye === 2 ? ' kritik' : ''}">
      <div class="ust"><h3>${x.test.ad}</h3><span class="rozet">${x.seviye === 2 ? ETIKET.kritik : ETIKET[x.durum]}</span></div>
      <p class="sayi"><b>${kacir(yer.deger)}</b> ${x.birim}${yer.alt || yer.ust ? ` <small>Raporundaki aralık: ${yer.alt && yer.ust ? `${kacir(yer.alt)} - ${kacir(yer.ust)}` : yer.ust ? `${kacir(yer.ust)} altı` : `${kacir(yer.alt)} üstü`}</small>` : ''}</p>
      <p><b>${x.baslik}.</b> ${x.aciklama}</p>
      <p class="kaynak">Kaynak: ${[...new Set(x.belgeler)].filter((b) => b !== 'nlm').map((b) => bag(BELGELER[b].url, BELGELER[b].ad)).concat(bag(`https://medlineplus.gov/lab-tests/${x.test.nlm}/`, KURUM)).join('; ')}</p></article>`; };
    goster(`<section class="tabela ${yesil ? 's0' : r.seviye === 2 ? 's3' : 's1'}"><div>
        <h1>${r.baslik}</h1><p>${r.aciklama}</p>
        ${r.eksik && r.hukum !== 'hata' && r.hukum !== 'bos' ? `<p class="ek">${r.eksik} değeri yorumlayamadık. Aşağıda nedeni yazıyor.</p>` : ''}
        <p class="ek"><b>Göğüs ağrısı, nefes darlığı, bayılma, kafa karışıklığı, felç belirtisi veya durmayan kanama varsa sonucu bekleme, 112’yi ara.</b></p>
        ${r.seviye === 2 ? '<a class="ara" href="tel:112">112’yi ara</a>' : ''}
      </div></section>
      <div class="sonuc tek"><section>${r.sonuclar.map(kart).join('')}</section>
      <section><h3>Bu yorum neye göre yapıldı?</h3><p>Kritik sınırlar Sağlık Bakanlığı ve bir devlet hastanesinin listesinden alındı. İkisi farklıysa daha temkinli olanı kullandık. Normal aralık laboratuvara göre değiştiği için raporundaki aralığı esas aldık. Tek bir sonuç tanı koydurmaz.</p></section>
      ${bildirimBolumu()}
      <div class="dugmeler"><button class="ana" id="sikayetim">Şikâyetim de var</button><button type="button" class="ikincil" id="karsi">Eski sonucumla karşılaştır</button><button class="geri" id="geri">Değerlere dön</button><button class="ikincil" id="yeni">Baştan başla</button></div></div>`);
    $('#geri').onclick = () => git('tahlil');
    $('#yeni').onclick = () => { d = bos(); git('giris'); };
    bildirimKur('kan tahlili', r.hukum, r.sonuclar.map((x) => `${x.test.id}:${x.durum}${x.yon ? `:${x.yon}` : ''}`));
    $('#karsi').onclick = () => git('eski');
    $('#sikayetim').onclick = () => { d.otomatik = []; git('tehlike'); };
  },

  sonuc() { sonucTabelasi(degerlendir(d), true); },
};

const bildirimBolumu = () => '<section class="tam"><details><summary>Bu yorum yanlış mı?</summary><p>Aşağıdaki metin yalnızca hangi kuralın çalıştığını içerir. Yaşın, cevapların ve tahlil değerlerin yoktur. Nedenini ekle, kopyala ve uygulamayı sana veren kişiye ilet.</p><textarea id="bildirim" rows="6" aria-label="Hata bildirimi"></textarea><div class="dugmeler"><button type="button" class="ikincil" id="bkopya">Bildirimi kopyala</button></div><p id="bdurum" role="status"></p></details></section>';
function bildirimKur(ad, sonuc, kimlikler) {
  $('#bildirim').value = hataBildirimi(ad, sonuc, kimlikler);
  $('#bkopya').onclick = async () => {
    try { await navigator.clipboard.writeText($('#bildirim').value); $('#bdurum').textContent = 'Kopyalandı.'; } catch { $('#bildirim').select(); $('#bdurum').textContent = 'Metin seçildi, elle kopyala.'; }
  };
}

/** Kararı veren kuralların ve sorulan diğer soruların kaynakları. */
function dayanakBolumu(r, profilVar) {
  const sorulan = profilVar ? sorulariGetir(d.sikayetler, d.profil) : TEHLIKELER.filter((t) => d.tehlikeler.includes(t.id)).map((t) => ({ ...t, neden: t.metin }));
  const satir = (q) => { const k = KAYNAKLAR[q.id]; const b = BELGELER[BELGELI[q.id]]; return `<li>${kacir(q.neden)}: ${b ? bag(b.url, b.ad) : bag(SAYFA(k[0]), KURUM)}</li>`; };
  const kaynakli = sorulan.filter((q) => KAYNAKLAR[q.id] || BELGELI[q.id]);
  const ana = kaynakli.filter((q) => r.dayanak.includes(q.id)); const diger = kaynakli.filter((q) => !r.dayanak.includes(q.id));
  return `<section class="tam"><h3>Kaynaklar</h3>${ana.length ? `<ul>${ana.map(satir).join('')}</ul>` : ''}${diger.length ? `<details><summary>Sorduğumuz diğer işaretlerin kaynakları (${diger.length})</summary><ul>${diger.map(satir).join('')}</ul></details>` : ''}</section>`;
}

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
      ${profilVar ? `<section class="tam ozet"><h3>${acil ? 'Sağlık ekibine göster' : 'Hekime göstereceğin özet'}</h3><p class="not">Yanlış bir şey varsa üzerine dokunup düzelt.</p><pre id="ozet" contenteditable="plaintext-only" role="textbox" aria-multiline="true" aria-label="Hekime göstereceğin özet">${kacir(hekimOzeti(d, r))}</pre>
        <div class="dugmeler"><button class="ana" id="kopya">Özeti kopyala</button>${self === top ? '<button class="ikincil" id="yazdir">Yazdır</button>' : ''}</div><p id="durum" role="status"></p></section>` : ''}
      ${dayanakBolumu(r, profilVar)}
      ${bildirimBolumu()}
      <div class="tam dugmeler"><button class="geri" id="geri">Cevaplara dön</button><button class="ikincil" id="yeni">Yeni şikâyet</button></div>
    </div>`);
  bildirimKur('şikâyet', sv.kisa, r.dayanak);
  $('#geri').onclick = () => git(profilVar ? 'sorular' : 'tehlike');
  if (profilVar) {
    const son = sorulariGetir(d.sikayetler, d.profil).length - 1;
    d.soru = Math.min(d.soru, son);
    $('#kopya').onclick = async () => {
      try { await navigator.clipboard.writeText($('#ozet').innerText); $('#durum').textContent = 'Kopyalandı.'; } catch {
        getSelection().selectAllChildren($('#ozet')); $('#durum').textContent = 'Otomatik kopyalanamadı. Metin seçildi, elle kopyala.';
      }
    };
    if ($('#yazdir')) $('#yazdir').onclick = () => print();
  }
  $('#yeni').onclick = () => { d = bos(); git('giris'); };
}

document.getElementById('ev').onclick = () => { d = bos(); git('giris'); };
EKRANLAR.giris();
