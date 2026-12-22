import { SIKAYETLER, TEHLIKELER, ORTAK_SORULAR, KRONIK, BOLUMLER, SEVIYELER, SURUM } from './kurallar.js';

const sikayetBul = (id) => SIKAYETLER.find((s) => s.id === id);
const uygun = (soru, profil) => !soru.kosul || soru.kosul(profil);

/** Seçilen şikâyetler için sorulacak sorular: en tehlikelisi önce. */
export function sorulariGetir(sikayetler, profil) {
  const ozel = sikayetler.flatMap((id) => sikayetBul(id).sorular).filter((s) => uygun(s, profil));
  return [...ozel.sort((a, b) => b.seviye - a.seviye), ...ORTAK_SORULAR];
}

/** Tek cevabın etkisi. Cevapsız soru "emin değilim" sayılır: eksik bilgi asla rahatlatıcı olmaz. */
export function cevapEtkisi(soru, cevap) {
  if (soru.tip === 'secim') {
    const s = soru.secenekler.find((x) => x.id === cevap);
    return { seviye: s?.seviye ?? 0, neden: s?.neden };
  }
  if (cevap === 'evet') return { seviye: soru.seviye, neden: soru.neden, bolum: soru.bolum };
  if (cevap === 'hayir') return { seviye: 0 };
  const seviye = Math.max(0, soru.seviye - 1);
  return { seviye, neden: seviye ? `${soru.neden} (emin değilsin)` : undefined };
}

/**
 * girdi: { metin, sikayetler[], tehlikeler[], profil:{yas,cinsiyet,gebe,kronik[],ilac}, cevaplar:{} }
 * En yüksek seviye kazanır; hiçbir cevap seviyeyi düşüremez.
 */
export function degerlendir({ sikayetler, tehlikeler = [], profil, cevaplar = {}, tahlil }) {
  // Kan tahlilinin aciliyeti de bir etkidir: hafif şikâyet kritik sonucu gölgeleyemez.
  const etkiler = tahlil?.seviye ? [{ seviye: tahlil.seviye, neden: `Kan tahlilin: ${tahlil.baslik.toLocaleLowerCase('tr')}` }] : [];
  const puan = {};
  const ekle = (b, p) => { if (b) puan[b] = (puan[b] ?? 0) + p; };

  for (const id of tehlikeler) etkiler.push({ id, seviye: 3, neden: TEHLIKELER.find((t) => t.id === id).metin });

  sikayetler.map(sikayetBul).forEach((s, sira) => {
    if (s.taban) etkiler.push({ seviye: s.taban, neden: `${s.ad} bekletilmemeli` });
    ekle(s.bolum, 2 - sira * 0.1);
    s.alternatif.forEach((b, i) => ekle(b, 0.5 - i * 0.1));
  });
  // Tehlike işaretlendiyse sorular atlanır; cevapsızlar ayrıca hesaba katılmaz.
  if (!tehlikeler.length) {
    for (const soru of sorulariGetir(sikayetler, profil)) {
      const etki = { id: soru.id, ...cevapEtkisi(soru, cevaplar[soru.id]) };
      etkiler.push(etki);
      ekle(etki.bolum, 3);
    }
  }
  // Tanınmayan şikâyet: en geniş kapı aile hekimi.
  if (!sikayetler.length) { ekle('aile', 2); ekle('dahiliye', 1); }

  const seviye = Math.max(0, ...etkiler.map((x) => x.seviye));
  const nedenler = [...new Set(etkiler.filter((x) => x.seviye === seviye && seviye > 0 && x.neden).map((x) => x.neden))];
  const sirali = Object.entries(puan).sort((a, b) => b[1] - a[1]).map(([b]) => b);
  const secilen = sikayetler.map(sikayetBul);
  const tekil = (alan, n) => [...new Set(secilen.flatMap((s) => s[alan]))].slice(0, n);

  return {
    seviye,
    nedenler,
    dayanak: seviye ? etkiler.filter((x) => x.seviye === seviye && x.id).map((x) => x.id) : [],
    bolum: sirali[0],
    digerBolumler: sirali.slice(1, 3),
    kendineZarar: tehlikeler.includes('t_kendine') || cevaplar.rh_zarar === 'evet',
    sor: secilen.length ? tekil('sor', 5) : ['Şikâyetimin nedeni ne olabilir?', 'Hangi tahliller gerekiyor?', 'Hangi bölüme yönlendirirsiniz?'],
    izle: secilen.length ? tekil('izle', 5) : ['Nefes darlığı veya göğüs ağrısı', 'Bayılma', 'Aniden kötüleşme'],
  };
}

const CINSIYET = { kadin: 'Kadın', erkek: 'Erkek', belirtmedi: 'Belirtilmedi' };
const GEBE = { evet: 'Gebe', belki: 'Gebelik ihtimali var', hayir: 'Gebe değil' };

/** Hekime gösterilecek düz metin. Yalnızca kullanıcının beyanını içerir, yorum katmaz. */
export function hekimOzeti(girdi, sonuc, tarih = new Date()) {
  const { metin, sikayetler, tehlikeler = [], profil, cevaplar = {}, tahlil } = girdi;
  const sorular = tehlikeler.length ? [] : sorulariGetir(sikayetler, profil);
  const grup = (c) => sorular.filter((s) => s.tip === 'evet' && cevaplar[s.id] === c).map((s) => `- ${s.metin}`);
  const blok = (baslik, satirlar) => (satirlar.length ? ['', baslik, ...satirlar] : []);
  const secimler = sorular.filter((s) => s.tip === 'secim' && cevaplar[s.id])
    .map((s) => `${s.ozet}: ${s.secenekler.find((x) => x.id === cevaplar[s.id]).ad}`);
  return [
    'MUAYENE ÖNCESİ ÖZET (hastanın kendi beyanı)',
    `Tarih: ${tarih.toLocaleDateString('tr-TR')}`,
    `Yaş: ${profil.yas}, ${CINSIYET[profil.cinsiyet]}${profil.gebe ? `, ${GEBE[profil.gebe]}` : ''}`,
    `Bilinen hastalık: ${profil.kronik.map((k) => KRONIK.find((x) => x.id === k).ad).join(', ') || 'Belirtilmedi'}`,
    `İlaç ve alerji: ${profil.ilac?.trim() || 'Belirtilmedi'}`,
    '',
    `Şikâyet: ${sikayetler.map((s) => sikayetBul(s).ad).join('; ') || 'Listede yok'}`,
    ...(metin.trim() ? [`Kendi sözleriyle: "${metin.trim()}"`] : []),
    ...secimler,
    ...blok('İşaretlediği acil belirtiler', tehlikeler.map((t) => `- ${TEHLIKELER.find((x) => x.id === t).metin}`)),
    ...blok('Evet dedikleri', grup('evet')),
    ...blok('Emin olmadıkları', grup('belirsiz')),
    ...blok('Hayır dedikleri', grup('hayir')),
    ...blok('Tahlil (hasta kendi raporundan girdi)', tahlil?.satirlar ?? []),
    '',
    `Yönlendirme: ${SEVIYELER[sonuc.seviye].kisa}${sonuc.seviye < 2 ? `, ${BOLUMLER[sonuc.bolum]}` : ''}`,
    `Hangi Bölüm ${SURUM}. Tanı değildir.`,
  ].join('\n');
}

/** Hata bildirimi: yalnızca hangi kuralın çalıştığı. Metin, yaş, cevap, tahlil değeri içermez. */
export const hataBildirimi = (ekran, sonuc, kimlikler) => [`Hangi Bölüm ${SURUM} hata bildirimi`, `Ekran: ${ekran}`, `Sonuç: ${sonuc}`, `Çalışan kurallar: ${kimlikler.join(', ') || 'yok'}`, 'Neden yanlış: '].join('\n');
