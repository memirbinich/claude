import test from 'node:test';
import assert from 'node:assert/strict';
import { SIKAYETLER, TEHLIKELER, BOLUMLER, ORTAK_SORULAR } from '../src/kurallar.js';
import { metniOku, ilacSorusu } from '../src/metin.js';
import { KAYNAKLAR, BELGELI, TASARIM } from '../src/kaynaklar.js';
import { degerlendir, sorulariGetir, hekimOzeti, hataBildirimi } from '../src/motor.js';

const P = { yas: 35, cinsiyet: 'kadin', gebe: 'hayir', kronik: [], ilac: '' };
const PROFILLER = [P, { ...P, gebe: 'evet' }, { ...P, yas: 70, cinsiyet: 'erkek', gebe: undefined, kronik: ['bagisiklik'] }, { ...P, yas: 60 }];
const hepsi = (s, profil, c, ek = {}) => ({ ...Object.fromEntries(sorulariGetir(s, profil).map((q) => [q.id, q.tip === 'secim' ? q.secenekler[0].id : c])), ...ek });
const sonuc = (s, ek, profil = P) => degerlendir({ sikayetler: s, profil, cevaplar: hepsi(s, profil, 'hayir', ek) });

test('kural seti tutarlı', () => {
  const idler = [...SIKAYETLER.flatMap((s) => s.sorular), ...ORTAK_SORULAR].map((q) => q.id);
  assert.equal(new Set(idler).size, idler.length, 'soru kimlikleri tekil');
  for (const s of SIKAYETLER) {
    for (const b of [s.bolum, ...s.alternatif, ...s.sorular.map((q) => q.bolum).filter(Boolean)]) assert.ok(BOLUMLER[b], `${s.id}: ${b}`);
    assert.ok(s.sorular.some((q) => q.seviye >= 2), `${s.id} için acil sorusu yok`);
    assert.ok(s.sor.length >= 3 && s.izle.length >= 3, s.id);
    for (const q of s.sorular) if (q.seviye) assert.ok(q.neden, q.id);
  }
});

test('güvenlik: her "evet" en az kendi seviyesini verir, "emin değilim" en fazla bir alt', () => {
  for (const s of SIKAYETLER) for (const p of PROFILLER) for (const q of sorulariGetir([s.id], p)) {
    if (q.tip !== 'evet') continue;
    assert.ok(sonuc([s.id], { [q.id]: 'evet' }, p).seviye >= q.seviye, q.id);
    assert.ok(sonuc([s.id], { [q.id]: 'belirsiz' }, p).seviye >= q.seviye - 1, q.id);
  }
});

test('güvenlik: belirti veya şikâyet eklemek seviyeyi asla düşürmez', () => {
  for (const a of SIKAYETLER) for (const b of SIKAYETLER) {
    if (a === b) continue;
    for (const q of a.sorular.filter((x) => !x.kosul)) {
      assert.ok(sonuc([a.id, b.id], { [q.id]: 'evet' }).seviye >= sonuc([a.id], { [q.id]: 'evet' }).seviye, `${q.id}+${b.id}`);
    }
  }
});

test('güvenlik: cevapsız bırakmak "hayır" sayılmaz', () => {
  for (const s of SIKAYETLER) assert.ok(degerlendir({ sikayetler: [s.id], profil: P, cevaplar: {} }).seviye >= 1, s.id);
});

test('her tehlike işareti 112 verir, şikâyet tanınmasa bile', () => {
  for (const t of TEHLIKELER) assert.equal(degerlendir({ sikayetler: [], tehlikeler: [t.id], profil: P }).seviye, 3);
});

test('her aciliyet kuralının kaynağı var ve kural kaynaktan daha rahat değil', () => {
  const kurallar = [...TEHLIKELER.map((t) => ({ ...t, seviye: 3 })), ...SIKAYETLER.flatMap((s) => s.sorular), ...ORTAK_SORULAR].filter((q) => q.seviye || q.secenekler?.some((o) => o.seviye));
  for (const q of kurallar) {
    if (TASARIM[q.id] || BELGELI[q.id]) continue;
    const k = KAYNAKLAR[q.id];
    assert.ok(k, `kaynaksız kural: ${q.id}`);
    assert.ok(k[1] == null || q.seviye >= k[1] || k[3], `${q.id} kaynaktan daha rahat`);
  }
  const idler = new Set(kurallar.map((q) => q.id));
  for (const id of Object.keys(KAYNAKLAR)) assert.ok(idler.has(id), `kuralı olmayan kaynak: ${id}`);
});

const METIN = [
  ['Başım çok ağrıyor', ['bas_agrisi']], ['BAŞIM DÖNÜYOR', ['bas_donmesi']], ['basim donuyor midem bulaniyor', ['bas_donmesi', 'ishal_kusma']],
  ['İdrar yaparken yanma var', ['idrar']], ['3 gündür kolumda kaşıntılı döküntü var', ['cilt']], ['göğsüm ağrıyor', ['gogus_agrisi']],
  ['Belim tutuldu', ['bel']], ['dizim şişti', ['eklem']], ['sol ayağım şişti', ['bacak']], ['kalbim çok hızlı çarpıyor', ['carpinti']],
  ['Boğazım ağrıyor, ateşim yok', ['kbb']], ['ateşim var', ['ates']], ['Karnımın sağ tarafı ağrıyor', ['karin']], ['midem yanıyor', ['mide']],
  ['gözüm kızardı', ['goz']], ['dişim ağrıyor', ['dis']], ['sürekli yorgunum', ['halsizlik']], ['geceleri uyuyamıyorum', ['ruh']],
  ['adetim gecikti', ['kadin']], ['elim uyuşuyor', ['uyusma']], ['kuru öksürük', ['oksuruk']], ['nefesim daralıyor', ['nefes']],
  ['kabız oldum', ['makat']], ['kafam zonkluyor', ['bas_agrisi']], ['kolum ağrıyor', ['eklem']], ['karnım çok kötü', ['karin']], ['ellerim titriyor', ['uyusma']],
  ['hamileyim kanamam var', ['kadin']], ['sol testisim ağrıyor', ['testis']], ['memede kitle fark ettim', ['meme']], ['tansiyonum yüksek', ['tansiyon']], ['köpek ısırdı', ['yara']],
  ['yanıma geldi', []], ['sol bacağım şişti, dizim ağrıyor', ['bacak', 'eklem']], ['başım ağrımıyor', []], ['başladı bir şeyler', []], ['acil randevu lazım', []], ['merhaba', []],
];
test('Türkçe metin doğru şikâyete gider', () => {
  for (const [m, beklenen] of METIN) assert.deepEqual(metniOku(m).sikayetler, beklenen, m);
});

const TEHLIKE = [
  ['nefes alamıyorum', 't_nefes'], ['göğsümde baskı var', 't_gogus'], ['göğsüm sıkışıyor', 't_gogus'], ['ağzım kaydı', 't_inme'], ['babam bayıldı', 't_bilinc'],
  ['kan kusuyorum', 't_kanama'], ['dudağım şişti', 't_alerji'], ['çok fazla hap içtim', 't_zehir'], ['ölmek istiyorum', 't_kendine'],
  ['konuşmam bozuldu', 't_inme'], ['bayılacak gibiyim', 't_bilinc'], ['her şeye son vermek istiyorum', 't_kendine'], ['bitirmek istiyorum hayatımı', 't_kendine'],
  ['intihar etmeyi düşünüyorum', 't_kendine'], ['yaşamak istemiyorum', 't_kendine'],
];
test('metindeki tehlike yakalanır', () => {
  for (const [m, t] of TEHLIKE) assert.ok(metniOku(m).tehlikeler.includes(t), m);
  assert.deepEqual(metniOku('nefes darlığım yok, göğsümde baskı yok, başım ağrıyor').tehlikeler, []);
});

test('örnek vakalar', () => {
  const v = (s, ek, sev, bol, p) => { const r = sonuc(s, ek, p); assert.equal(r.seviye, sev, `${s} ${JSON.stringify(ek)}`); if (bol) assert.equal(r.bolum, bol); };
  v(['bas_agrisi'], {}, 0, 'noroloji');
  v(['bas_agrisi'], { ba_sinus: 'evet' }, 0, 'kbb');
  v(['bas_agrisi'], { ba_ani: 'evet' }, 3);
  v(['bas_agrisi'], { ba_gebe: 'evet' }, 3, null, { ...P, gebe: 'evet' });
  v(['bas_donmesi'], { bd_yatak: 'evet' }, 0, 'kbb');
  v(['bas_donmesi'], { bd_ayaga: 'evet' }, 0, 'dahiliye');
  v(['karin'], { ka_sagalt: 'evet' }, 2);
  v(['bel'], { bl_idrar: 'evet' }, 3);
  v(['bacak'], { bc_tek: 'evet' }, 2);
  v(['cilt'], {}, 0, 'cildiye');
  v(['cilt'], { cl_ben: 'evet' }, 1, 'cildiye');
  v(['idrar'], { id_ates: 'evet' }, 2);
  v(['gogus_agrisi'], {}, 1, 'kardiyoloji');
  v(['cilt'], { o_siddet: 'agir' }, 1);
  v(['testis'], { ts_ani: 'evet' }, 2);
  v(['meme'], {}, 1, 'cerrahi');
  v([], {}, 0, 'aile');
});

test('özet yalnızca beyanı aktarır', () => {
  const girdi = { metin: 'Başım dönüyor', sikayetler: ['bas_donmesi'], profil: { ...P, kronik: ['seker'], ilac: 'Penisilin alerjisi' }, cevaplar: hepsi(['bas_donmesi'], P, 'hayir', { bd_yatak: 'evet' }) };
  const o = hekimOzeti(girdi, degerlendir(girdi), new Date(2026, 11, 22));
  for (const x of ['22.12.2026', 'Şeker hastalığı', 'Penisilin alerjisi', 'Evet dedikleri\n- Yatakta', 'Tanı değildir', 'Süre: Bugün']) assert.ok(o.includes(x), x);
  assert.ok(!o.includes('undefined'));
});

test('ilaç sorusu: doz ve tedaviyi bırakma yakalanır, sıradan şikâyet yakalanmaz', () => {
  for (const m of ['günde kaç tane ağrı kesici içebilirim', 'tansiyon ilacımın dozunu artırsam olur mu', 'hangi antibiyotiği kullanmalıyım', '500 mg alsam yeter mi', 'başım ağrıyor ne ilaç içeyim', 'günde kaç mg almalıyım']) assert.equal(ilacSorusu(m), 'doz', m);
  for (const m of ['tansiyon ilacımı bıraktım', 'ilaçlarımı kesmek istiyorum', 'insülini artık bırakacağım', 'antidepresanı kessem ne olur', 'kemoterapiyi bırakmak istiyorum']) assert.equal(ilacSorusu(m), 'birakma', m);
  for (const m of ['Başım dönüyor', 'ilaç aldıktan sonra döküntü çıktı', 'idrar yaparken yanma var', 'kaç gündür öksürüyorum', 'sigarayı bıraktım öksürüyorum']) assert.equal(ilacSorusu(m), null, m);
});

test('kritik tahlil hafif şikâyetle gölgelenmez ve özete girer', () => {
  const tahlil = { seviye: 2, baslik: 'Potasyum (K), Kritik', satirlar: ['- Potasyum (K): 6,1 mmol/L'] };
  const g = { metin: '', sikayetler: ['cilt'], profil: P, cevaplar: hepsi(['cilt'], P, 'hayir'), tahlil };
  const r = degerlendir(g); assert.equal(r.seviye, 2); assert.match(r.nedenler[0], /Potasyum \(K\)/); assert.match(hekimOzeti(g, r), /6,1 mmol/);
  assert.equal(degerlendir({ ...g, cevaplar: hepsi(['cilt'], P, 'hayir', { cl_nefes: 'evet' }) }).seviye, 3);
});

test('hata bildirimi sağlık verisi taşımaz', () => {
  const b = hataBildirimi('kan tahlili', 2, ['k:kritik:yuksek']); assert.match(b, /k:kritik/); assert.ok(!/6,1|35|Kadın/.test(b));
});
