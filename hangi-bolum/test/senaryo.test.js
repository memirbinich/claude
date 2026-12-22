import test from 'node:test';
import assert from 'node:assert/strict';
import { DAVALAR, STANDART, ILAC } from './senaryolar.js';
import { metniOku, ilacSorusu } from '../src/metin.js';
import { degerlendir, sorulariGetir, hekimOzeti } from '../src/motor.js';

const P = { yas: 45, cinsiyet: 'erkek', kronik: [] };
for (const s of [...DAVALAR, ...STANDART]) {
  test(`${s.id} ${s.ad ?? s.kaynak}`, () => {
    const okunan = metniOku(s.metin);
    if (s.tehlike) {
      for (const t of s.tehlike) assert.ok(okunan.tehlikeler.includes(t), `metinden ${t} çıkmadı`);
      return assert.equal(degerlendir({ sikayetler: [], tehlikeler: s.tehlike, profil: P }).seviye, 3);
    }
    for (const x of s.sikayet) assert.ok(okunan.sikayetler.includes(x), `metinden ${x} çıkmadı, çıkan: ${okunan.sikayetler}`);
    // Uygulama metinden bir tehlike de çıkardıysa sonuç zaten 112'dir. Burada daha zor yol, yani sorular sınanır.
    const g = { metin: s.metin, sikayetler: s.sikayet, profil: s.profil ?? P };
    const sorular = sorulariGetir(g.sikayetler, g.profil);
    for (const id of s.evet) assert.ok(sorular.some((q) => q.id === id), `${id} bu hastaya sorulmuyor`);
    const cevapla = (diger) => Object.fromEntries(sorular.map((q) => [q.id, q.tip === 'secim' ? q.secenekler[0].id : s.evet.includes(q.id) ? 'evet' : diger]));
    for (const diger of ['hayir', 'belirsiz']) {
      const r = degerlendir({ ...g, cevaplar: cevapla(diger) });
      assert.ok(r.seviye >= s.en, `${diger}: seviye ${r.seviye}, en az ${s.en} olmalı`);
      if (diger === 'hayir' && s.tam != null) assert.equal(r.seviye, s.tam);
      assert.ok(hekimOzeti({ ...g, cevaplar: cevapla(diger) }, r).includes(s.metin), 'hastanın sözü özete aynen geçmeli');
    }
  });
}
for (const s of ILAC) test(`${s.id} ${s.ad}`, () => assert.equal(ilacSorusu(s.metin), s.beklenen));
