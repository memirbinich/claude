import test from 'node:test';
import assert from 'node:assert/strict';
import { TESTLER, BELGELER, satirYorumla, tahlilDegerlendir } from '../src/tahlil.js';
import { raporuOku } from '../src/rapor.js';
const E = { yas: 40, cinsiyet: 'erkek', kronik: [] }; const K = { yas: 30, cinsiyet: 'kadin', gebe: 'hayir', kronik: [] };
const y = (test, deger, p = E, ek = {}) => satirYorumla({ test, deger: String(deger).replace('.', ','), birim: 0, ...ek }, p);

test('her sınırın belgesi, her testin açıklama kaynağı var', () => {
  for (const t of TESTLER) {
    assert.ok(t.nlm, t.id);
    for (const s of Object.values(t.kritik ?? {})) assert.ok(BELGELER[s.belge], t.id);
    if (t.karar) for (let v = t.makul[0]; v < t.makul[1]; v += (t.makul[1] - t.makul[0]) / 5000) for (const p of [E, K, { ...K, gebe: 'evet' }]) {
      const r = t.karar(v, p); if (r) { assert.ok(BELGELER[r.belge] || r.belge === 'nlm', `${t.id} ${v}`); assert.ok(t[r.yon], `${t.id} ${r.yon} açıklaması`); }
    }
  }
});

// Bakanlık belgesi s.4-5 ve Düzce listesi s.28: [test, kritik olan, kritik olmayan]
const KRITIK = [['hb', 6.0, 6.1], ['hb', 20, 19.9], ['wbc', 2, 2.1], ['wbc', 100, 99], ['notrofil', 0.5, 0.6], ['plt', 40, 41], ['plt', 1000, 999], ['inr', 5, 4.9],
  ['aks', 50, 51], ['aks', 400, 399], ['k', 2.7, 2.8], ['k', 6, 5.9], ['na', 120, 121], ['na', 160, 159], ['ca', 6.5, 6.6], ['ca', 13, 12.9], ['mg', 1, 1.1], ['mg', 4.8, 4.7],
  ['p', 1, 1.1], ['p', 9.1, 9], ['krea', 5.1, 5], ['ure', 215, 214]];
test('kritik sınırlar belgelerdeki sayıyla birebir', () => {
  for (const [t, evet, hayir] of KRITIK) { assert.equal(y(t, evet).durum, 'kritik', `${t} ${evet}`); assert.notEqual(y(t, hayir).durum, 'kritik', `${t} ${hayir}`); }
});

test('DSÖ kansızlık ve Bakanlık şeker, lipit sınırları', () => {
  const b = (...a) => { const r = y(...a); return [r.durum, r.seviye]; };
  assert.deepEqual(b('hb', 13), ['belirsiz', 0]); assert.deepEqual(b('hb', 12.9), ['disinda', 0]); assert.deepEqual(b('hb', 10.9), ['disinda', 1]); assert.deepEqual(b('hb', 7.9), ['disinda', 2]);
  assert.deepEqual(b('hb', 12, K), ['belirsiz', 0]); assert.deepEqual(b('hb', 11.9, K), ['disinda', 0]);
  assert.deepEqual(b('hb', 11, { ...K, gebe: 'evet' }), ['belirsiz', 0]); assert.deepEqual(b('hb', 6.9, { ...K, gebe: 'evet' }), ['disinda', 2]);
  assert.deepEqual(b('aks', 99), ['icinde', 0]); assert.match(y('aks', 100).baslik, /Bozulmuş/); assert.match(y('aks', 125).baslik, /Bozulmuş/); assert.match(y('aks', 126).baslik, /Diyabet/); assert.match(y('aks', 69).baslik, /Düşük/);
  assert.match(y('aks', 92, { ...K, gebe: 'evet' }).baslik, /Gebelik/);
  assert.equal(y('a1c', 5.6).durum, 'icinde'); assert.match(y('a1c', 5.7).baslik, /prediyabet/); assert.match(y('a1c', 6.4).baslik, /prediyabet/); assert.match(y('a1c', 6.5).baslik, /Diyabet/);
  assert.match(y('a1c', 48, E, { birim: 1 }).baslik, /Diyabet/); assert.match(y('a1c', 39, E, { birim: 1 }).baslik, /prediyabet/);
  assert.equal(y('hdl', 45).durum, 'icinde'); assert.equal(y('hdl', 45, K).durum, 'disinda'); assert.equal(y('ldl', 99).durum, 'icinde'); assert.match(y('ldl', 130).baslik, /sağlıklı düzeyin/); assert.match(y('ldl', 131).baslik, /riski sınırının/);
});

test('belge yoksa uydurmaz, rapor aralığını ister', () => {
  for (const t of ['tsh', 'ferritin', 'b12', 'dvit', 'alt', 'ast', 'crp']) assert.equal(y(t, 20).durum, 'belirsiz', t);
  assert.equal(y('k', 5.5).durum, 'belirsiz');
  assert.equal(y('tsh', 6, E, { alt: '0,27', ust: '4,2' }).yon, 'yuksek'); assert.equal(y('tsh', 2, E, { alt: '0,27', ust: '4,2' }).durum, 'icinde');
  assert.equal(y('k', 5.5, E, { alt: '3,5', ust: '5,1' }).seviye, 1);
});

test('birim ve yazım hatasında yorum yapmaz', () => {
  for (const [t, d] of [['hb', 120], ['wbc', 7500], ['k', 45], ['aks', 5.4], ['aks', '1a']]) assert.equal(y(t, d).durum, 'hata', `${t} ${d}`);
  assert.equal(y('hb', 55, E, { birim: 1 }).durum, 'kritik'); assert.equal(y('plt', 38000, E, { birim: 1 }).durum, 'kritik'); assert.equal(y('aks', 23, E, { birim: 1 }).durum, 'kritik');
  assert.equal(y('tsh', 2, E, { alt: '5', ust: '1' }).durum, 'hata');
});

test('genel hüküm en ciddi satırı izler, yorumlanamayanı saklamaz', () => {
  const g = (...l) => tahlilDegerlendir(l.map(([test, deger, alt, ust]) => ({ test, deger, birim: 0, alt, ust })), E);
  let r = g(['k', '6,4'], ['aks', '90']); assert.equal(r.seviye, 2); assert.equal(r.sonuclar[0].test.id, 'k');
  r = g(['aks', '90'], ['tsh', '3']); assert.equal(r.hukum, 'bos'); assert.equal(r.eksik, 1);
  assert.equal(g(['aks', '90'], ['a1c', '5,2']).hukum, 'icinde'); assert.equal(g(['aks', '90'], ['hb', '150']).hukum, 'hata');
  assert.equal(satirYorumla({ test: 'inr', deger: '2,5', birim: 0, alt: '0,8', ust: '1,2' }, { ...E, kronik: ['sulandirici'] }).durum, 'belirsiz');
});

test('yapıştırılan rapor doğru okunur', () => {
  const o = raporuOku(`Hemoglobin (HGB)  10,2  g/dL  12 - 16
WBC 7.500 /µL 4.000 - 10.000
PLT 250 10^3/µL 150-400
NEU% 55 % 40-70
Vitamin B12 180 pg/mL 197 - 771
HbA1c 6,1 % 4 - 5,6
25-OH Vitamin D 12 ng/mL 30-100
Glukoz (Açlık) 5.8 mmol/L
TSH 0,27 - 4,2 5,9 mIU/L
CRP 1,2 mg/dL < 0,5
LDL Kolesterol 145 mg/dL <130
Potasyum 6.1 mmol/L 3.5-5.1
BUN 18 mg/dL 6-20
Dr. Ayşe imza 2026`);
  const a = Object.fromEntries(o.map((x) => [x.test, [x.deger, x.birim, x.alt, x.ust]]));
  assert.deepEqual(a, { hb: ['10,2', 0, '12', '16'], wbc: ['7500', 1, '4000', '10000'], plt: ['250', 0, '150', '400'], b12: ['180', 0, '197', '771'], a1c: ['6,1', 0, '4', '5,6'],
    dvit: ['12', 0, '30', '100'], aks: ['5,8', 1, '', ''], tsh: ['5,9', 0, '0,27', '4,2'], crp: ['1,2', 1, '', '0,5'], ldl: ['145', 0, '', '130'], k: ['6,1', 0, '3,5', '5,1'], ure: ['18', 1, '6', '20'] });
});
