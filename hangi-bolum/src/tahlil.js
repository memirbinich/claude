// KAN TAHLİLİ YORUMU. Kural: belgesi olmayan sınır değer bu dosyaya giremez (test/tahlil.test.js denetler).
// Sınır yoksa uygulama yorum yapmaz, kullanıcının raporundaki referans aralığını ister.
import { sadelestir } from './metin.js';

export const BELGELER = {
  bakanlik: { ad: 'Sağlık Bakanlığı, Akılcı Laboratuvar Kullanımı: Karar Sınırı, Kritik Değer', url: 'https://dosyamerkez.saglik.gov.tr/Eklenti/15143,karar-siniri-esik-deger-kriek42009846pdf.pdf?0=' },
  duzce: { ad: 'Düzce Atatürk Devlet Hastanesi, Biyokimya Laboratuvarı Test Rehberi (2022)', url: 'https://dosyahastane.saglik.gov.tr/Eklenti/284782/0/blrh01-biyokimya-laboratuvari-test-rehberipdf.pdf' },
  dso: { ad: 'Dünya Sağlık Örgütü, Hemoglobin Sınırları Kılavuzu (2024), Tablo 3', url: 'https://iris.who.int/server/api/core/bitstreams/f9f74397-1440-478d-a63c-26f29a01552f/content' },
};
const nlm = (s) => `https://medlineplus.gov/lab-tests/${s}/`;
const s = (deger, belge) => ({ deger, belge });
const k = (ad, seviye, yon, belge) => ({ ad, seviye, yon, belge });
const MG = [{ ad: 'mg/dL', c: 1 }];
const BIN = [{ ad: '10³/µL', c: 1, es: /10\s*[\^*]?\s*[³39]|x10|k\/u|bin/ }, { ad: '/µL', c: 0.001, es: /^\/?\s*(µl|ul|mm)/ }];
const MMOL = [{ ad: 'mmol/L', c: 1, es: /mmol|meq/ }];
const gebe = (p) => p.gebe === 'evet';

// kritik.alt / kritik.ust: bu değer ve ötesi kritiktir. haric: sınırın kendisi dahil değil (belgede < veya >).
// makul: yazım veya birim hatasını yakalayan teknik sınır, tıbbi anlamı yoktur.
export const TESTLER = [
  { id: 'hb', ad: 'Hemoglobin (HGB)', desen: /^(hemoglobin|hgb|hb)\b(?! a1c)/, birimler: [{ ad: 'g/dL', c: 1 }, { ad: 'g/L', c: 0.1, es: /^g\/l/ }], makul: [2, 28], bolum: 'dahiliye', nlm: 'hemoglobin-test',
    kritik: { alt: s(6, 'bakanlik'), ust: s(20, 'bakanlik') },
    karar(v, p) {
      const [normal, hafif, orta] = gebe(p) ? [11, 10, 7] : [p.cinsiyet === 'kadin' ? 12 : 13, 11, 8];
      if (v >= normal) return null;
      return v >= hafif ? k('Hafif kansızlık sınırında', 0, 'dusuk', 'dso') : v >= orta ? k('Orta derecede kansızlık sınırında', 1, 'dusuk', 'dso') : k('Ağır kansızlık sınırında', 2, 'dusuk', 'dso');
    },
    dusuk: 'Demir eksikliği, B12 eksikliği, kan kaybı (yoğun âdet dahil), talasemi, karaciğer hastalığı veya başka hastalıklarla görülebilir.',
    yuksek: 'Akciğer veya kalp hastalığı, uyku apnesi ya da kemik iliğinin fazla üretimiyle görülebilir. Sigara, susuzluk ve yüksek rakım da yükseltebilir.' },
  { id: 'wbc', ad: 'Lökosit (WBC)', desen: /^(lokosit|wbc|beyaz kure|akyuvar)\b/, birimler: BIN, makul: [0.1, 500], bolum: 'dahiliye', nlm: 'blood-differential',
    kritik: { alt: s(2, 'bakanlik'), ust: s(100, 'bakanlik') },
    dusuk: 'Kemik iliği hastalıkları, kemoterapi, bazı ilaçlar veya HIV ile görülebilir.', yuksek: 'Enfeksiyon, iltihaplı hastalıklar, alerji, bazı steroidler veya kan hastalıklarıyla görülebilir.' },
  { id: 'notrofil', ad: 'Nötrofil sayısı (NEU#)', desen: /^(mutlak )?(notrofil|neu|neut|anc)\b(?!.*(%|yuzde))/, birimler: BIN, makul: [0, 400], bolum: 'dahiliye', nlm: 'blood-differential',
    kritik: { alt: s(0.5, 'bakanlik') },
    dusuk: 'Bir akyuvar türüdür. Akyuvar düşüklüğü kemik iliği hastalıkları, kemoterapi veya bazı ilaçlarla görülebilir.', yuksek: 'Akyuvar yüksekliği enfeksiyon, iltihap veya bazı steroidlerle görülebilir.' },
  { id: 'plt', ad: 'Trombosit (PLT)', desen: /^(trombosit|plt|platelet)\b/, birimler: BIN, makul: [1, 5000], bolum: 'dahiliye', nlm: 'platelet-tests',
    kritik: { alt: s(40, 'bakanlik'), ust: s(1000, 'bakanlik') },
    dusuk: 'Viral enfeksiyon, B12 eksikliği, bağışıklık hastalıkları, siroz veya kemik iliği hastalıklarıyla görülebilir. Gebelikte hafif düşüklük sık görülür.', yuksek: 'Kansızlık, enfeksiyon, iltihaplı bağırsak hastalığı, romatizma veya bazı kanserlerle görülebilir.' },
  { id: 'inr', ad: 'INR', desen: /\binr\b/, birimler: [{ ad: '', c: 1 }], makul: [0.3, 30], bolum: 'dahiliye', nlm: 'prothrombin-time-test-and-inr-ptinr',
    kritik: { ust: s(5, 'bakanlik') },
    dusuk: 'Kanın normalden hızlı pıhtılaştığını gösterebilir.', yuksek: 'Kanın geç pıhtılaştığını gösterebilir. Kan sulandırıcı, karaciğer hastalığı veya K vitamini eksikliğiyle görülebilir.' },
  { id: 'aks', ad: 'Açlık kan şekeri (glukoz)', desen: /^(aclik.*(seker|glukoz|glikoz)|glukoz|glikoz|glucose|aks|kan sekeri)\b(?!.*tokluk)/, birimler: [{ ad: 'mg/dL', c: 1 }, { ad: 'mmol/L', c: 18.016, es: /mmol/ }], makul: [10, 2000], bolum: 'dahiliye', nlm: 'blood-glucose-test',
    kritik: { alt: s(50, 'bakanlik'), ust: s(400, 'bakanlik') },
    karar(v, p) {
      if (v < 70) return k('Düşük kan şekeri (hipoglisemi) sınırında', 1, 'dusuk', 'bakanlik');
      if (v >= 126) return k('Diyabet sınırında', 1, 'yuksek', 'bakanlik');
      if (gebe(p) && v >= 92) return k('Gebelik şekeri tanı sınırının üstünde', 1, 'yuksek', 'bakanlik');
      return v >= 100 ? k('Bozulmuş açlık şekeri aralığında', 0, 'yuksek', 'bakanlik') : null;
    }, normal: 'bakanlik',
    dusuk: 'Şeker ilaçları, yetersiz beslenme, karaciğer veya böbrek hastalığı ve bazı hormon bozukluklarıyla görülebilir.', yuksek: 'En sık nedenler gizli şeker ve diyabettir. Ağır hastalık, stres, tiroit veya pankreas sorunları ve bazı ilaçlar da yükseltebilir. Tanı için genellikle ikinci bir test gerekir.' },
  { id: 'tks', ad: 'Tokluk kan şekeri', desen: /tokluk/, birimler: [{ ad: 'mg/dL', c: 1 }, { ad: 'mmol/L', c: 18.016, es: /mmol/ }], makul: [10, 2000], bolum: 'dahiliye', nlm: 'blood-glucose-test',
    kritik: { alt: s(50, 'bakanlik'), ust: s(400, 'bakanlik') },
    karar: (v) => (v < 70 ? k('Düşük kan şekeri (hipoglisemi) sınırında', 1, 'dusuk', 'bakanlik') : v >= 140 ? k('Sağlıklı tokluk sınırının üstünde', 1, 'yuksek', 'bakanlik') : null), normal: 'bakanlik',
    dusuk: 'Şeker ilaçları, yetersiz beslenme, karaciğer veya böbrek hastalığıyla görülebilir.', yuksek: 'Gizli şeker veya diyabetle görülebilir. Tanı için genellikle ikinci bir test gerekir.' },
  { id: 'a1c', ad: 'HbA1c', desen: /a1c/, birimler: [{ ad: '%', c: 1 }, { ad: 'mmol/mol', f: (v) => 0.09148 * v + 2.152, es: /mmol/ }], makul: [2.5, 20], bolum: 'dahiliye', nlm: 'hemoglobin-a1c-hba1c-test',
    karar: (v) => { const y = Math.round(v * 10) / 10; return y >= 6.5 ? k('Diyabet sınırında', 1, 'yuksek', 'bakanlik') : y >= 5.7 ? k('Gizli şeker (prediyabet) aralığında', 0, 'yuksek', 'bakanlik') : null; }, normal: 'bakanlik',
    dusuk: '', yuksek: 'Son aylardaki ortalama kan şekerinin yüksek seyrettiğini gösterir. Tanı için genellikle ikinci bir test gerekir. Zaten şeker hastasıysan hedefini hekimin belirler.' },
  { id: 'k', ad: 'Potasyum (K)', desen: /^(potasyum|potassium|k)\b(?! vit)/, birimler: MMOL, makul: [1, 12], bolum: 'dahiliye', nlm: 'potassium-blood-test',
    kritik: { alt: { ...s(2.8, 'duzce'), haric: true }, ust: s(6, 'bakanlik') },
    dusuk: 'İdrar söktürücüler, ishal, kusma, aşırı terleme, müshil kullanımı veya böbreküstü bezi sorunlarıyla görülebilir.', yuksek: 'Böbrek hastalığı, bazı ilaçlar, kontrolsüz tip 1 diyabet, yanık veya yaralanmayla görülebilir.' },
  { id: 'na', ad: 'Sodyum (Na)', desen: /^(sodyum|sodium|na)\b/, birimler: MMOL, makul: [90, 200], bolum: 'dahiliye', nlm: 'sodium-blood-test',
    kritik: { alt: s(120, 'bakanlik'), ust: s(160, 'bakanlik') },
    dusuk: 'İshal, kusma, böbrek, kalp veya karaciğer hastalığı ve bazı ilaçlarla görülebilir.', yuksek: 'Susuzluk, böbrek hastalığı veya böbreküstü bezi sorunlarıyla görülebilir.' },
  { id: 'ca', ad: 'Kalsiyum (Ca)', desen: /^(kalsiyum|calcium|ca)\b(?!.*(iyonize| 1[259]))/, birimler: [{ ad: 'mg/dL', c: 1 }, { ad: 'mmol/L', c: 4.008, es: /mmol/ }], makul: [3, 25], bolum: 'dahiliye', nlm: 'calcium-blood-test',
    kritik: { alt: s(6.5, 'bakanlik'), ust: s(13, 'bakanlik') },
    dusuk: 'Kan proteini düşüklüğü, D vitamini veya magnezyum eksikliği, paratiroit veya böbrek hastalığıyla görülebilir.', yuksek: 'Paratiroit bezinin fazla çalışması, fazla D vitamini, kemik hastalıkları veya bazı kanserlerle görülebilir.' },
  { id: 'mg', ad: 'Magnezyum (Mg)', desen: /^(magnezyum|magnesium|mg)\b/, birimler: [{ ad: 'mg/dL', c: 1 }, { ad: 'mmol/L', c: 2.431, es: /mmol/ }], makul: [0.2, 20], bolum: 'dahiliye', nlm: 'magnesium-blood-test',
    kritik: { alt: s(1, 'bakanlik'), ust: { ...s(4.7, 'duzce'), haric: true } },
    dusuk: 'Yetersiz alım, emilim sorunu, uzun süren ishal, böbrek sorunları veya diyabetle görülebilir.', yuksek: 'En sık neden böbrek yetmezliğidir. Takviyeler, müshil ve mide ilaçları da yükseltebilir.' },
  { id: 'p', ad: 'Fosfor (P)', desen: /^(fosfor|fosfat|phosph\w*|p)\b/, birimler: [{ ad: 'mg/dL', c: 1 }, { ad: 'mmol/L', c: 3.097, es: /mmol/ }], makul: [0.2, 25], bolum: 'dahiliye', nlm: 'phosphate-in-blood-test',
    kritik: { alt: s(1, 'bakanlik'), ust: { ...s(9, 'duzce'), haric: true } },
    dusuk: 'Paratiroit bezinin fazla çalışması, D vitamini eksikliği veya bazı ilaçlarla görülebilir.', yuksek: 'İlerlemiş böbrek hastalığı, paratiroit yetersizliği veya fazla D vitaminiyle görülebilir.' },
  { id: 'krea', ad: 'Kreatinin', desen: /^(kreatinin|creatinine|crea|kre)\b(?!.*(klirens|kinaz|idrar))/, birimler: [{ ad: 'mg/dL', c: 1 }, { ad: 'µmol/L', c: 0.01131, es: /mol/ }], makul: [0.1, 40], bolum: 'dahiliye', nlm: 'creatinine-test',
    kritik: { ust: { ...s(5, 'duzce'), haric: true } }, diyaliz: true,
    dusuk: 'Kas kaybı, yetersiz beslenme veya ciddi karaciğer hastalığıyla görülebilir.', yuksek: 'Böbrek sorunu belirtisi olabilir. Susuzluk, yoğun egzersiz ve etten zengin beslenme de yükseltebilir. Tek yüksek sonuç tanı koydurmaz.' },
  { id: 'ure', ad: 'Üre', desen: /^(ure|urea|bun|kan ure azotu)\b/, birimler: [{ ad: 'mg/dL', c: 1 }, { ad: 'BUN mg/dL', c: 2.14, es: /bun/ }, { ad: 'mmol/L', c: 6.006, es: /mmol/ }], makul: [2, 700], bolum: 'dahiliye', nlm: 'bun-blood-urea-nitrogen',
    kritik: { ust: { ...s(214, 'duzce'), haric: true } }, diyaliz: true,
    dusuk: 'Az proteinli beslenme veya karaciğer hastalığıyla görülebilir.', yuksek: 'Böbreklerin iyi çalışmadığını gösterebilir. Susuzluk, proteinden zengin beslenme ve bazı ilaçlar da yükseltebilir.' },
  { id: 'kol', ad: 'Total kolesterol', desen: /^(total |t )?(kolesterol|cholesterol)\b(?!.*(ldl|hdl))/, birimler: MG, makul: [30, 1500], bolum: 'dahiliye', nlm: 'cholesterol-levels',
    karar: (v) => (v > 200 ? k('Kalp damar riski sınırının üstünde', 0, 'yuksek', 'bakanlik') : null), normal: 'bakanlik', dusuk: '', yuksek: 'Kalp ve damar hastalığı riskini artırır. Hedefin yaşına, aile öyküne ve diğer risklerine göre değişir.' },
  { id: 'ldl', ad: 'LDL kolesterol', desen: /\bldl\b/, birimler: MG, makul: [5, 1200], bolum: 'dahiliye', nlm: 'cholesterol-levels',
    karar: (v) => (v > 130 ? k('Kalp damar riski sınırının üstünde', 0, 'yuksek', 'bakanlik') : v >= 100 ? k('Risk sınırında değil, ama sağlıklı düzeyin (100) üstünde', 0, 'yuksek', 'nlm') : null), normal: 'bakanlik', dusuk: '', yuksek: 'Kalp ve damar hastalığı riskini artırır. Hedefin yaşına, aile öyküne ve diğer risklerine göre değişir.' },
  { id: 'hdl', ad: 'HDL kolesterol', desen: /\bhdl\b/, birimler: MG, makul: [3, 200], bolum: 'dahiliye', nlm: 'cholesterol-levels',
    karar: (v, p) => (v < (p.cinsiyet === 'erkek' ? 40 : 50) ? k('Kalp damar riski sınırının altında', 0, 'dusuk', 'bakanlik') : null), normal: 'bakanlik', dusuk: 'İyi kolesterol düşüklüğü kalp ve damar hastalığı riskini artırır.', yuksek: '' },
  { id: 'tg', ad: 'Trigliserit', desen: /^(trigliserit|trigliserid|triglyceride\w*|tg)\b/, birimler: MG, makul: [10, 10000], bolum: 'dahiliye', nlm: 'triglycerides-test',
    karar: (v) => (v >= 500 ? k('Çok yüksek aralıkta', 1, 'yuksek', 'nlm') : v > 150 ? k('Kalp damar riski sınırının üstünde', 0, 'yuksek', 'bakanlik') : null), normal: 'bakanlik', dusuk: '', yuksek: 'Kalp ve damar hastalığı riskini artırır. Çok yüksek düzeyler ani pankreas iltihabı riskini yükseltir.' },
  { id: 'alt', ad: 'ALT', desen: /^(alt|sgpt|alanin\w*)\b/, birimler: [{ ad: 'U/L', c: 1 }], makul: [0, 20000], bolum: 'dahiliye', nlm: 'alt-blood-test',
    dusuk: 'Sık görülmez. B6 eksikliği veya böbrek hastalığıyla ilgili olabilir.', yuksek: 'Karaciğerin etkilendiğini gösterebilir: hepatit, bazı ilaçlar veya diğer karaciğer hastalıkları. Yoğun egzersiz de yükseltebilir.' },
  { id: 'ast', ad: 'AST', desen: /^(ast|sgot|aspartat\w*)\b/, birimler: [{ ad: 'U/L', c: 1 }], makul: [0, 20000], bolum: 'dahiliye', nlm: 'ast-test',
    dusuk: 'Genellikle normal kabul edilir.', yuksek: 'Karaciğer hastalığı, kalp sorunları, pankreas iltihabı veya bazı ilaçlarla görülebilir.' },
  { id: 'crp', ad: 'CRP', desen: /^(crp|c reaktif|c reactive)\b/, birimler: [{ ad: 'mg/L', c: 1 }, { ad: 'mg/dL', c: 10, es: /mg\/dl/ }], makul: [0, 1000], bolum: 'dahiliye', nlm: 'c-reactive-protein-crp-test',
    dusuk: '', yuksek: 'Vücutta iltihap olduğunu gösterebilir ama yerini ve nedenini söylemez.' },
  { id: 'tsh', ad: 'TSH', desen: /^(tsh|tiroid uyaric\w*)\b/, birimler: [{ ad: 'mIU/L (µIU/mL)', c: 1 }], makul: [0, 1000], bolum: 'dahiliye', nlm: 'tsh-thyroid-stimulating-hormone-test',
    dusuk: 'Tiroit bezinin fazla çalıştığını gösterebilir. Neden için T3, T4 gibi ek testler gerekir.', yuksek: 'Tiroit bezinin az çalıştığını gösterebilir. Neden için T4 ve antikor gibi ek testler gerekir.' },
  { id: 'ferritin', ad: 'Ferritin', desen: /^ferritin\b/, birimler: [{ ad: 'ng/mL (µg/L)', c: 1 }], makul: [0, 100000], bolum: 'dahiliye', nlm: 'ferritin-blood-test',
    dusuk: 'Demir deposunun azaldığını ve demir eksikliği kansızlığını gösterebilir.', yuksek: 'İltihap, karaciğer hastalığı, fazla demir, alkol veya tiroit sorunlarıyla görülebilir.' },
  { id: 'b12', ad: 'B12 vitamini', desen: /\bb ?12\b/, birimler: [{ ad: 'pg/mL (ng/L)', c: 1 }, { ad: 'pmol/L', c: 1.355, es: /pmol/ }], makul: [10, 20000], bolum: 'dahiliye', nlm: 'vitamin-b-test',
    dusuk: 'B12 eksikliğini gösterebilir. Nedeni için başka testler gerekebilir.', yuksek: 'Takviye kullanımıyla veya karaciğer hastalığı gibi altta yatan bir durumla görülebilir.' },
  { id: 'dvit', ad: 'D vitamini (25-OH)', desen: /(25 ?(oh|hidroksi)|\bd vitamin|vitamin d)/, birimler: [{ ad: 'ng/mL (µg/L)', c: 1 }, { ad: 'nmol/L', c: 0.4006, es: /nmol/ }], makul: [1, 500], bolum: 'aile', nlm: 'vitamin-d-test',
    dusuk: 'Az güneş, yetersiz beslenme, emilim sorunu, böbrek veya karaciğer hastalığıyla görülebilir.', yuksek: 'Genellikle fazla takviye kullanımından kaynaklanır.' },
];
export const testBul = (id) => TESTLER.find((t) => t.id === id);

export const sayi = (x) => {
  const m = String(x ?? '').trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(m) ? Number(m) : NaN;
};
const cevir = (birim, v) => (birim.f ? birim.f(v) : Math.round(v * birim.c * 1e6) / 1e6);

/** satir: { test, deger, birim (sıra no), alt, ust } — hepsi kullanıcının yazdığı metin. */
export function satirYorumla(satir, profil) {
  const t = testBul(satir.test);
  const birim = t.birimler[satir.birim ?? 0];
  const ham = sayi(satir.deger);
  const v = cevir(birim, ham);
  const temel = { test: t, ham, birim: birim.ad, belgeler: [], seviye: 0 };
  if (Number.isNaN(ham)) return { ...temel, durum: 'hata', baslik: 'Değer okunamadı', aciklama: 'Yalnızca sayıyı yaz, örneğin 10,2.' };
  if (v < t.makul[0] || v > t.makul[1]) return { ...temel, durum: 'hata', baslik: 'Değeri veya birimi kontrol et', aciklama: `Bu birimle beklenmedik bir değer (${satir.deger} ${birim.ad}). Yanlış yorumlamamak için yorum yapmadık.` };

  const asti = (sinir, yon) => sinir && (yon === 'alt' ? (sinir.haric ? v < sinir.deger : v <= sinir.deger) : (sinir.haric ? v > sinir.deger : v >= sinir.deger));
  for (const [yon, tarafi] of [['alt', 'dusuk'], ['ust', 'yuksek']]) {
    const sinir = t.kritik?.[yon];
    if (asti(sinir, yon)) {
      return { ...temel, durum: 'kritik', yon: tarafi, seviye: 2, belgeler: [sinir.belge], baslik: 'Kritik (panik) değer sınırında',
        aciklama: `Kritik sınır: ${String(sinir.deger).replace('.', ',')} ${t.birimler[0].ad} ve ${yon === 'alt' ? 'altı' : 'üstü'}. ${t[tarafi]}${t.diyaliz && yon === 'ust' ? ' Diyaliz hastasıysan merkezini ara.' : ''}` };
    }
  }

  const kararlar = [];
  const karar = t.karar?.(v, profil);
  if (karar) kararlar.push({ ...karar, belge: karar.belge });
  const [alt, ust] = [sayi(satir.alt), sayi(satir.ust)].map((x) => (Number.isNaN(x) ? null : cevir(birim, x)));
  if (alt != null && ust != null && alt >= ust) return { ...temel, durum: 'hata', baslik: 'Referans aralığını kontrol et', aciklama: 'Alt sınır, üst sınırdan küçük olmalı.' };
  const aralikVar = alt != null || ust != null;
  const sulandirici = t.id === 'inr' && profil.kronik?.includes('sulandirici');
  if (sulandirici) return { ...temel, durum: 'belirsiz', baslik: 'Hedefini hekimin belirler', aciklama: 'Kan sulandırıcı kullanırken INR hedefi farklıdır. Raporundaki normal aralığa göre yorumlanmaz. Kritik sınır olan 5’in altında.', belgeler: ['bakanlik'] };
  const disi = t.kritik ? 1 : 0; // Kritik listesindeki testlerde aralık dışı sonuç bekletilmez.
  if (alt != null && v < alt) kararlar.push(k('Raporundaki aralığın altında', disi, 'dusuk', null));
  if (ust != null && v > ust) kararlar.push(k('Raporundaki aralığın üstünde', disi, 'yuksek', null));

  if (kararlar.length) {
    // Belgeli karar sınırı aciliyeti belirler; rapor aralığı onu yükseltmez (ör. hafif kansızlık).
    const ana = kararlar[0];
    return { ...temel, durum: 'disinda', yon: ana.yon, seviye: ana.seviye, belgeler: kararlar.map((x) => x.belge).filter(Boolean), baslik: ana.ad, aciklama: t[ana.yon] };
  }
  if (aralikVar) return { ...temel, durum: 'icinde', baslik: 'Raporundaki aralıkta', aciklama: '' };
  if (t.normal) return { ...temel, durum: 'icinde', baslik: 'Karar sınırlarının içinde', aciklama: '', belgeler: [t.normal] };
  return { ...temel, durum: 'belirsiz', baslik: 'Yorum için rapor aralığı gerekli', aciklama: `${t.kritik ? 'Kritik sınırda değil. Ama normal' : 'Normal'} olup olmadığını söylemek için raporundaki referans aralığını yaz. Aralık laboratuvara göre değişir.`, belgeler: [] };
}

const HUKUM = {
  hata: ['Önce değerleri kontrol et', 'Bazı satırları güvenle yorumlayamadık.'],
  bos: ['Yorum için rapor aralığı gerekli', 'Raporundaki referans aralığını yazarsan yorumlayabiliriz.'],
  2: ['Tehlikeli olabilir: bugün hekime ulaş', 'En az bir değer, laboratuvarların hekimi hemen aradığı ya da ağır sayılan sınırda. Tahlili isteyen hekimi şimdi ara; ulaşamazsan acil servise git. Sonucun tekrar ölçülmesi gerekebilir.'],
  1: ['Acil sınırda değil, ama bekletme', 'Sonucu 1-2 gün içinde hekimine göster.'],
  0: ['Acil sınırda değer yok, hekimine göster', 'Bazı değerler sınırların dışında. Bu her zaman hastalık demek değildir. Uygun ilk randevuda konuş.'],
  icinde: ['Girdiğin değerler sınırların içinde', 'Bu, hasta olmadığın anlamına gelmez. Şikâyetin varsa yine de hekime başvur.'],
};

export function tahlilDegerlendir(satirlar, profil) {
  const sonuclar = satirlar.map((x) => satirYorumla(x, profil));
  const var_ = (d) => sonuclar.some((x) => x.durum === d);
  const seviye = Math.max(0, ...sonuclar.map((x) => x.seviye));
  const anahtar = seviye > 0 ? seviye : var_('hata') ? 'hata' : var_('disinda') ? 0 : var_('belirsiz') ? 'bos' : 'icinde';
  const [baslik, aciklama] = HUKUM[anahtar];
  const eksik = sonuclar.filter((x) => x.durum === 'hata' || x.durum === 'belirsiz').length;
  const sira = { kritik: 0, disinda: 1, hata: 2, belirsiz: 3, icinde: 4 };
  return { seviye, hukum: anahtar, baslik, aciklama, eksik, sonuclar: sonuclar.sort((a, b) => b.seviye - a.seviye || sira[a.durum] - sira[b.durum]) };
}

const SAYI = '\\d+(?:[.,]\\d+)*';
/** Rapordan yapıştırılan metni satırlara çevirir. Kullanıcı sonucu her zaman görüp düzeltir. */
export function raporuOku(metin) {
  const bulunan = [];
  for (const ham of metin.split(/\n+/)) {
    const sade = sadelestir(ham);
    const t = TESTLER.find((x) => x.desen.test(sade));
    if (!t || bulunan.some((b) => b.test === t.id) || (t.id === 'notrofil' && ham.includes('%'))) continue;
    // Test adındaki rakamlar (B12, HbA1c, 25-OH) değer sanılmasın.
    let g = ham.toLocaleLowerCase('tr').replace(/hba?1c|a1c|b\s?-?12|25\s*-?\s*\(?(oh|hidroksi)\)?|d3|10\s*[\^*x]?\s*[³39]\s*\/|x\s*10\S*/g, (m) => (/^(x|10)/.test(m) ? ' BIN/' : ' '));
    let alt = ''; let ust = '';
    g = g.replace(new RegExp(`(${SAYI})\\s*[-–]\\s*(${SAYI})`), (_, a, b) => { alt = a; ust = b; return ' '; });
    if (!ust) g = g.replace(new RegExp(`[<≤]\\s*(${SAYI})`), (_, b) => { ust = b; return ' '; });
    if (!ust && !alt) g = g.replace(new RegExp(`[>≥]\\s*(${SAYI})`), (_, a) => { alt = a; return ' '; });
    const deger = g.match(new RegExp(SAYI))?.[0];
    if (!deger) continue;
    const birimYazi = g.slice(g.indexOf(deger) + deger.length).trim();
    let birim = /BIN/.test(birimYazi) ? 0 : t.birimler.findIndex((b) => b.es?.test(birimYazi.replace(/^[^a-zµ/%]+/, '')));
    if (t.id === 'ure' && /\bbun\b|azot/.test(sade)) birim = 1;
    if (birim < 0) birim = 0;
    // 7.500 /µL gibi binlik ayraçlar
    const binlik = (x) => (t.birimler === BIN && birim === 1 ? x.replace(/[.,](?=\d{3}\b)/g, '') : x).replace('.', ',');
    bulunan.push({ test: t.id, deger: binlik(deger), birim, alt: binlik(alt), ust: binlik(ust) });
  }
  return bulunan;
}
