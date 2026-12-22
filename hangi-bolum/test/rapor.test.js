import test from 'node:test';
import assert from 'node:assert/strict';
import { metniCoz, tabloyuCoz, satirlaraAyir, raporTarihi, aralikOku } from '../src/rapor.js';
import { karsilastir } from '../src/karsilastir.js';
const tek = (s) => metniCoz(s).satirlar[0];
const sayfa = (...satirlar) => satirlaraAyir(satirlar.flatMap(([y, ...h]) => h.map(([x, s]) => ({ x, y, s, w: s.length * 5, h: 10 }))));
const BAS = [0, [0, 'Test'], [200, 'Sonuç'], [260, 'Birim'], [330, 'Referans Aralığı']];

test('adı benzeyen başka testler alınmaz', () => {
  for (const s of ['Kreatinin Kinaz 152 U/L 26-192', 'Glukoz 6 Fosfat Dehidrogenaz 8 U/g', 'TSH Reseptör Antikoru 1,2 IU/L <1,75', 'Non-HDL Kolesterol 160 mg/dL', 'Trombosit Dağılım Genişliği 12 % 9-17', '1,25-Dihidroksi Vitamin D 40 pg/mL 20-80', 'İyonize Kalsiyum 1,2 mmol/L', 'CA 125 30 U/mL 0-35', 'NEU% 55 % 40-70', 'Kreatinin (İdrar) 90 mg/dL', 'LDL/HDL 2,1', 'Hb A2 2,5 %', 'P-LCR 30 % 13-43', 'OGTT Glukoz 1. saat 150 mg/dL'])
    assert.equal(tek(s), undefined, s);
});
test('tanınmayan birim yorumlanmaz, listelenir', () => {
  const o = metniCoz('Total Kolesterol 5,1 mmol/L 0-5,2\nFerritin 80 pmol/L 30-300');
  assert.equal(o.satirlar.length, 0); assert.equal(o.atlanan.length, 2);
});
test('belirsiz okuma uyarı taşır', () => {
  assert.match(tek('Ferritin 1.250 ng/mL 13-150').uyari, /binlik/);
  assert.equal(tek('Vitamin B12 1.250 pg/mL 197-771').deger, '1250'); assert.equal(tek('TSH 2.345 mIU/L 0,27-4,2').deger, '2,345');
  assert.match(tek('CRP <0,5 mg/L 0-5').uyari, /Kesin değer değil/); assert.match(tek('Potasyum 4,3').uyari, /birim/);
  assert.match(tek('Potasyum 4,3 mmol/L 3,5-5,1 6,2').uyari, /birden çok sayı/);
  assert.match(tek('Kreatinin 0,9 mg/dL Kadın: 0,5-0,9 Erkek: 0,7-1,2').uyari, /birden çok referans/);
  assert.match(metniCoz('Potasyum 4,3 mmol/L\nPotasyum 6,2 mmol/L').satirlar[0].uyari, /bir kez daha/);
  assert.deepEqual(aralikOku('Kadın 12-16 Erkek 14-18').alt, '');
});
test('idrar bölümü kan sanılmaz', () => {
  const o = metniCoz('Tam İdrar Tetkiki\nGlukoz 0 mg/dL 0-15\nBiyokimya\nGlukoz 95 mg/dL 70-100').satirlar;
  assert.deepEqual(o.map((x) => x.deger), ['95']);
});
test('tabloda önceki sonuç güncel sanılmaz, kayan ad birleşir', () => {
  const o = tabloyuCoz([sayfa([0, [0, 'Test'], [120, 'Önceki Sonuç'], [200, 'Sonuç'], [260, 'Birim'], [330, 'Referans']], [20, [0, 'Potasyum'], [120, '4,1'], [200, '6,3'], [260, 'mmol/L'], [330, '3,5-5,1']])]).satirlar;
  assert.equal(o[0].deger, '6,3');
  const k = tabloyuCoz([sayfa(BAS, [40, [0, 'Kreatinin'], [200, '152'], [260, 'U/L'], [330, '26-192']], [52, [0, 'Kinaz']], [80, [0, 'Kreatinin'], [200, '0,8'], [260, 'mg/dL'], [330, '0,5-0,9']])]);
  assert.deepEqual(k.satirlar.map((x) => x.deger), ['0,8']); assert.match(k.atlanan[0], /Kreatinin Kinaz/);
});
test('sonucu boş hücre komşu sütundan doldurulmaz', () => {
  assert.equal(tabloyuCoz([sayfa(BAS, [20, [0, 'Potasyum'], [260, 'mmol/L'], [330, '3,5-5,1']])]).satirlar.length, 0);
});
test('başlığa bitişik ilk satır başlıkla birleşmez, sonucu okunamayan test listelenir', () => {
  const o = tabloyuCoz([sayfa(BAS, [12, [0, 'Hemoglobin'], [100, 'Yöntem'], [200, '10,2'], [260, 'g/dL'], [330, '12-16']], [40, [0, 'Lökosit'], [260, '/µL'], [330, '4000-10000']])]);
  assert.deepEqual(o.satirlar.map((x) => x.deger), ['10,2']); assert.match(o.atlanan[0], /Lökosit/);
});
test('tarih: numune alınır, doğum tarihi alınmaz', () => {
  assert.equal(raporTarihi('Doğum Tarihi: 01.01.1980 Rapor Tarihi: 13.11.2026\nNumune Alma Tarihi: 12.11.2026'), '2026-11-12');
  assert.equal(raporTarihi('Doğum Tarihi: 01.01.1980'), ''); assert.equal(raporTarihi('Rapor Tarihi: 45.13.2026'), '');
});
test('uzun ve bozuk metin okuyucuyu kilitlemez', () => {
  const t = Date.now(); metniCoz(`Potasyum ${'1.'.repeat(4000)}\n${'<'.repeat(8000)}\n${'1 - '.repeat(2000)}`); assert.ok(Date.now() - t < 500);
});
test('karşılaştırma: aynı test, ortak birim, farklı laboratuvarda fark yok', () => {
  const p = { yas: 40, cinsiyet: 'erkek', kronik: [] }; const s = (test, deger, birim = 0) => ({ test, deger, birim, alt: '', ust: '' });
  const [r, ...diger] = karsilastir([s('hb', '10,2'), s('k', '4')], [s('hb', '98', 1), s('tsh', '2')], p, true);
  assert.deepEqual([r.eski, r.yeni, r.fark, r.cevrildi, diger.length], [9.8, 10.2, 0.4, true, 0]);
  assert.equal(karsilastir([s('hb', '10,2')], [s('hb', '98', 1)], p, false)[0].fark, null);
  assert.equal(karsilastir([s('hb', '10,2')], [s('hb', '98')], p, true).length, 0, 'olanaksız değer karşılaştırılmaz');
});
