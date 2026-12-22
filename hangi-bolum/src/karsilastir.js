// Eski ve yeni sonucu yan yana koyar. Yalnızca aynı test, yalnızca birimi bilinen değer. İyi veya kötü demez.
import { testBul, temelDeger, satirYorumla } from './tahlil.js';
export const KARSILASTIRMA_KAYNAK = { url: 'https://medlineplus.gov/lab-tests/how-to-understand-your-lab-results/', alinti: "You can't compare test results from different labs" };
const yuvarla = (v) => Number(v.toPrecision(4));
export function karsilastir(yeni, eski, profil, ayniLab) {
  return yeni.flatMap((y) => {
    const e = eski.find((x) => x.test === y.test);
    if (!e || [y, e].some((x) => satirYorumla(x, profil).durum === 'hata')) return [];
    const t = testBul(y.test); const [a, b] = [e, y].map((x) => yuvarla(temelDeger(x)));
    const disi = (x) => { const s = satirYorumla(x, profil); return ['kritik', 'disinda'].includes(s.durum) ? 'sınır dışında' : s.durum === 'icinde' ? 'sınır içinde' : 'aralık yok'; };
    return [{ test: t, birim: t.birimler[0].ad, eski: a, yeni: b, eskiDurum: disi(e), yeniDurum: disi(y), cevrildi: y.birim !== e.birim || y.birim > 0, fark: ayniLab ? yuvarla(b - a) : null }];
  });
}
