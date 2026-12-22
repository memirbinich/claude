// Rapor okuma: yapıştırılan metin ve PDF tablosu. Yorum yapmaz, yalnızca satır çıkarır.
// İlke: emin olunmayan satır sessizce geçmez, "uyari" taşır. Okunamayan satır "atlanan" listesine düşer.
import { sadelestir } from './metin.js';
import { TESTLER, temelDeger } from './tahlil.js';

const SAYI = '\\d+(?:[.,]\\d+)*';
const BINLER = /10\s*[\^*x]?\s*[³39]\s*\/|x\s*10\S*/g;
const ADDAKI = /hba?1c|a1c|b\s?-?12|25\s*-?\s*\(?(oh|hidroksi)\)?|\bd3/g;
const kucuk = (s) => s.toLocaleLowerCase('tr').replace(/μ/g, 'µ').replace(/−|–|—/g, '-');
const tarihsiz = (s) => s.replace(/\d{1,2}[./]\d{1,2}[./]\d{4}|\d{4}-\d\d-\d\d|\b\d{1,2}:\d\d(:\d\d)?\b/g, ' ');
// Adı benzeyen ama başka olan testler: PDW, G6PD, aktif D vitamini, non-HDL, TSH reseptör antikoru...
const BENZER = /\b(oran|orani|ratio|idrar|spot|gaita|dagilim|dehidrogenaz|dehydrogenase|g6pd|tolerans|ogtt|yukleme|reseptor|receptor|antikor\w*|elektroforez\w*|klirens\w*|kinaz|iyonize|non hdl|duzeltilmis|baglama|eritrosit|24 saat\w*|hba|bos)\b|\b(ldl|kolesterol) hdl\b|^(ldl|ast|na|crp) (hdl|alt|k|alb\w*)\b|^p lc[rc]\b|^hb [aefs]\b|^hb a2\b|\b1 25 (oh|di)|\bd3? 1 25\b|\b(1|2|3) saat\b/;
const testiBul = (ad) => {
  const s = sadelestir(ad.replace(/^[\s*•-]*(\d{3,}[.\s-]+)?/, ''));
  return BENZER.test(s) ? undefined : TESTLER.find((x) => x.desen.test(s));
};

/** Referans hücresinden alt ve üst sınır. Birden çok aralık varsa seçim kullanıcınındır. */
export function aralikOku(yazi) {
  const g = kucuk(yazi);
  const cift = [...g.matchAll(new RegExp(`(${SAYI})\\s*-\\s*(${SAYI})`, 'g'))];
  const kalan = g.replace(new RegExp(`${SAYI}\\s*-\\s*${SAYI}`, 'g'), ' ');
  const tek = [...kalan.matchAll(new RegExp(`([<≤>≥])\\s*=?\\s*(${SAYI})`, 'g'))];
  const n = cift.length + tek.length;
  if (n > 1) return { alt: '', ust: '', uyari: 'Raporda birden çok referans aralığı var. Sana uygun olanı yaz.' };
  if (cift.length) return { alt: cift[0][1], ust: cift[0][2] };
  if (tek.length) return /[<≤]/.test(tek[0][1]) ? { alt: '', ust: tek[0][2] } : { alt: tek[0][2], ust: '' };
  return { alt: '', ust: '' };
}

const birimSade = (s) => kucuk(s).replace(/³/g, '3').replace(/µ/g, 'u').replace(/[^a-z0-9%/]/g, '');
const ESDEGER = { 'g/dL': ['g/dl', 'gr/dl', 'g/100ml'], 'mg/dL': ['mg/dl', '%mg'], 'mmol/L': ['mmol/l', 'meq/l'], 'U/L': ['u/l', 'iu/l'], 'mg/L': ['mg/l'], '%': ['%'], 'mIU/L (µIU/mL)': ['miu/l', 'uiu/ml', 'mu/l', 'uu/ml'], 'ng/mL (µg/L)': ['ng/ml', 'ug/l'], 'pg/mL (ng/L)': ['pg/ml', 'ng/l'], '10³/µL': ['103/ul', '10e3/ul', 'x103/ul', '103ul', 'k/ul', 'bin/ul', '109/l', 'x109/l', '103/mm3', 'x103/mm3', '10e9/l'] };
function birimBul(t, yazi) {
  yazi = yazi.replace(/(^|\s)(normal|yüksek|düşük)(?=\s|$)/gi, ' ');
  const g = kucuk(yazi).trim(); const s = birimSade(yazi);
  if (t.id === 'inr') return { birim: 0 };
  if (!s) return { birim: 0, uyari: 'Raporda birim okuyamadık. Birimi kontrol et.' };
  const i = t.birimler.findIndex((b) => b.es && b.ad !== '10³/µL' && b.es.test(g));
  if (i > 0) return { birim: i };
  const ilk = t.birimler[0].ad;
  if ((ESDEGER[ilk] ?? []).some((x) => s.startsWith(x)) || (ilk === '10³/µL' && t.birimler[0].es.test(g))) return { birim: 0 };
  return null; // Tanımadığımız birim: yanlış birimle yorumlamaktansa satırı hiç alma.
}

/** Parçaları doğrulanmış satıra çevirir. Değer yoksa null. */
function satirKur(t, { deger, birimYazi, ref, ad = '', ham }) {
  const uyarilar = [];
  const bulunan = birimBul(t, birimYazi);
  if (!bulunan) return null;
  let { birim } = bulunan; const { uyari } = bulunan;
  if (t.id === 'ure' && /\bbun\b|azot/.test(sadelestir(ad)) && birim !== 2) birim = 1;
  if (uyari) uyarilar.push(uyari);
  const a = aralikOku(ref);
  if (a.uyari) uyarilar.push(a.uyari);
  // "1.250" bin iki yüz elli mi, bir virgül yirmi beş mi? Tek olası okuma varsa o, yoksa kullanıcı karar verir.
  const binlik = (x) => {
    if (!x) return '';
    if (t.birimler[birim].ad === '/µL') return x.replace(/[.,](?=\d{3}(\D|$))/g, '').replace('.', ',');
    if (/[.,].*[.,]/.test(x)) { const i = Math.max(x.lastIndexOf('.'), x.lastIndexOf(',')); return x[i] === x.match(/[.,]/)[0] ? x.replace(/[.,]/g, '') : `${x.slice(0, i).replace(/[.,]/g, '')},${x.slice(i + 1)}`; }
    const duz = x.replace('.', ',');
    if (!/^[1-9]\d{0,2}[.,]\d{3}$/.test(x)) return duz;
    const bin = x.replace(/[.,]/, '');
    const olur = (y) => { const v = temelDeger({ test: t.id, birim, deger: y }); return v >= t.makul[0] && v <= t.makul[1]; };
    if (olur(duz) && olur(bin)) { if (!uyarilar.some((u) => u.includes('binlik'))) uyarilar.push(`"${x}" içindeki işaret binlik mi ondalık mı belli değil. Raporundan kontrol et.`); return duz; }
    return olur(bin) ? bin : duz;
  };
  if (deger.isaret) uyarilar.push(`Sonuç raporda "${deger.isaret}" işaretiyle yazılmış. Kesin değer değil.`);
  if (deger.cok) uyarilar.push('Satırda birden çok sayı var. Doğru sonucu seçtiğimizi kontrol et.');
  const [d, alt, ust] = [deger.sayi, a.alt, a.ust].map((x) => binlik(x ?? ''));
  return { test: t.id, deger: d, birim, alt, ust, ham: ham.trim().replace(/\s+/g, ' ').slice(0, 160), ...(uyarilar.length ? { uyari: uyarilar.join(' ') } : {}) };
}

const BASKA_NUMUNE = /\b(idrar|gaita|diski|bos|plevra|periton|eklem sivisi)\b/;
const KAN_BOLUMU = /\b(hemogram|kan sayimi|biyokimya|hormon|koagulasyon|seroloji|immunoloji|immunokimya|serum|hematoloji|kan)\b/;

/** Ortak toplayıcı: yinelenen test, başka numune bölümü, atlanan satır. */
function toplayici() {
  const satirlar = []; const atlanan = []; let baskaNumune = false;
  return {
    satirlar, atlanan,
    baslik(yazi) {
      const s = sadelestir(yazi);
      if (yazi.includes(':') || s.length > 60) return;
      if (BASKA_NUMUNE.test(s)) baskaNumune = true; else if (KAN_BOLUMU.test(s)) baskaNumune = false;
    },
    get kapali() { return baskaNumune; },
    atla(ham) { const x = ham.trim().replace(/\s+/g, ' ').slice(0, 100); if (x && atlanan.length < 60) atlanan.push(x); },
    ekle(satir) {
      const once = satirlar.find((b) => b.test === satir.test);
      if (!once) return satirlar.push(satir);
      if (once.deger !== satir.deger || once.birim !== satir.birim) {
        const not = `Raporda bu test bir kez daha geçiyor: ${satir.deger}. Güncel olanı yaz.`;
        once.uyari = once.uyari ? `${once.uyari} ${not}` : not;
      }
      return undefined;
    },
  };
}

/** Metin satırları: "Potasyum 6,1 mmol/L 3,5 - 5,1" */
export function metniCoz(metin) {
  const top = toplayici();
  for (const uzun of metin.split(/\n+/)) {
    const ham = uzun.slice(0, 400);
    if (!/\d/.test(tarihsiz(ham))) { top.baslik(ham); continue; }
    const t = testiBul(ham);
    const olcum = /[a-zµ%]\s*\/\s*[a-zµ]|%|\d\s*[-–]\s*\d/i.test(tarihsiz(ham));
    if (!t || top.kapali || (t.id === 'notrofil' && ham.includes('%'))) { if (olcum) top.atla(ham); continue; }
    // Test adındaki rakamlar (B12, HbA1c, 25-OH) değer sanılmasın.
    let g = tarihsiz(kucuk(ham)).replace(ADDAKI, ' ').replace(BINLER, ' BIN/').replace(/^\s*\d{3,}\s+(?=[a-zçğıöşü])/, '');
    const refler = [];
    g = g.replace(new RegExp(`${SAYI}\\s*-\\s*${SAYI}`, 'g'), (m) => { refler.push(m); return ' '; });
    const esitsiz = [...g.matchAll(new RegExp(`[<≤>≥]\\s*=?\\s*${SAYI}`, 'g'))].map((m) => m[0]);
    const ciplak = g.replace(new RegExp(`[<≤>≥]\\s*=?\\s*${SAYI}`, 'g'), ' ').match(new RegExp(SAYI, 'g')) ?? [];
    let isaret;
    if (ciplak.length) { for (const x of esitsiz) { refler.push(x); g = g.replace(x, ' '); } } else if (esitsiz.length && (refler.length || esitsiz.length > 1)) {
      isaret = esitsiz[0][0]; for (const x of esitsiz.slice(1)) { refler.push(x); g = g.replace(x, ' '); }
    } else { top.atla(ham); continue; }
    const sayi = g.match(new RegExp(SAYI))[0];
    const kalan = g.slice(g.indexOf(sayi) + sayi.length).replace(/BIN\//g, '10^3/').replace(/^[\s()*↑↓]+/, '').replace(/^[hl]\s+(?=\S)/, '');
    const satir = satirKur(t, { deger: { sayi, isaret, cok: ciplak.length > 1 }, birimYazi: kalan.split(/\s{2,}|\s(?=[(\d])/)[0], ref: refler.join(' ; '), ad: ham, ham });
    if (satir) top.ekle(satir); else top.atla(ham);
  }
  return { satirlar: top.satirlar, atlanan: top.atlanan };
}
export const raporuOku = (metin) => metniCoz(metin).satirlar;

const TARIH = /(\d{1,2})[./](\d{1,2})[./](\d{4})|(\d{4})-(\d\d)-(\d\d)/;
const iso = (s) => {
  const m = s.match(TARIH); if (!m) return '';
  const [y, a, g] = m[3] ? [m[3], m[2], m[1]] : [m[4], m[5], m[6]];
  const t = `${y}-${a.padStart(2, '0')}-${g.padStart(2, '0')}`;
  const d = new Date(`${t}T00:00:00Z`);
  return Number.isNaN(+d) || d.toISOString().slice(0, 10) !== t || +y < 1990 ? '' : t;
};
/** Numune tarihi, yoksa rapor tarihi. Doğum tarihi asla alınmaz. */
export function raporTarihi(metin) {
  const aday = [];
  for (const m of metin.matchAll(new RegExp(TARIH, 'g'))) {
    const once = sadelestir(metin.slice(Math.max(0, m.index - 45), m.index).split('\n').pop());
    const etiket = once.match(/(dogum|numune|ornek|kabul|sonuc|rapor|onay|istem|tarih)\w*(?!.*(dogum|numune|ornek|kabul|sonuc|rapor|onay|istem))/)?.[1];
    if (/dogum|d tar/.test(once.slice(-22)) || !etiket) continue;
    const sira = ['numune', 'ornek', 'kabul', 'istem', 'sonuc', 'rapor', 'onay', 'tarih'].indexOf(etiket);
    if (iso(m[0]) && sira >= 0) aday.push([sira, iso(m[0])]);
  }
  return aday.sort((a, b) => a[0] - b[0])[0]?.[1] ?? '';
}

const SUTUN = [
  ['onceki', /onceki|eski|gecmis|previous/], ['ref', /referans|\bref\b|normal|biyolojik|aralik|araligi/], ['birim', /birim|unit/],
  ['sonuc', /\bsonuc|result|^deger/], ['durum', /durum|flag|isaret|^h l$/], ['ad', /test|tetkik|parametre|tahlil|analiz|islem/], ['diger', /yontem|metod|tarih|saat|numune|cihaz|aciklama/],
];
const turu = (h) => { if (iso(h)) return 'tarih'; const s = sadelestir(h); return SUTUN.find(([, r]) => r.test(s))?.[0]; };

const ciplakSayi = (s) => /^[*<>≤≥\s]*\d+([.,]\d+)*(\s|$)/.test(s);
const bolumBasligi = (s) => { const x = sadelestir(s); return !/\d/.test(x) && (KAN_BOLUMU.test(x) || BASKA_NUMUNE.test(x)); };
/** Hücre içinde alta kayan yazı üst satıra eklenir. Yoksa "Kreatinin / Kinaz" satırı "Kreatinin" sanılır. */
function sarilaniBirlestir(satirlar) {
  const cikti = satirlar.map((h) => ({ h, y: h.y }));
  const uyar = (l, r) => r && !sutunlariBul(l) && r.h.length > l.length && r.h.length > 2 && !l.some((c) => ciplakSayi(c.s)) && !(l.length === 1 && bolumBasligi(l[0].s))
    && Math.abs(l.y - r.y) <= 1.35 * l.boy && l.every((c) => r.h.some((k) => Math.abs(k.x - c.x) <= 3) || (c === l[0] && ciplakSayi(r.h[0].s) && c.x < r.h[0].x));
  const ekle = (l, r, once) => { for (const c of l) { const k = r.h.find((z) => Math.abs(z.x - c.x) <= 3); if (k) k.s = once ? `${c.s} ${k.s}` : `${k.s} ${c.s}`; else r.h.unshift({ ...c }); } r.y = l.y; };
  for (let i = 0; i < cikti.length; i++) {
    const l = cikti[i].h; if (cikti[i].bitti) continue;
    const ust = cikti.slice(0, i).reverse().find((x) => !x.bitti); const alt = cikti[i + 1];
    const [u, a] = [uyar(l, ust), uyar(l, alt)];
    if (!u && !a) continue;
    const yukari = u && (!a || l.y - ust.y <= alt.y - l.y + 0.5) && !(a && ciplakSayi(alt.h[0].s));
    ekle(l, yukari ? ust : alt, !yukari); if (!yukari) alt.y = alt.h.y; cikti[i].bitti = true;
  }
  return cikti.filter((x) => !x.bitti).map((x) => x.h);
}

/** parcalar: [{x, w, y, h, s}] tek sayfa, y aşağı doğru artar. Aynı hizadaki parçalar hücrelere birleşir. */
export function satirlaraAyir(parcalar) {
  const satirlar = [];
  for (const p of parcalar.filter((x) => x.s.trim()).sort((a, b) => a.y - b.y || a.x - b.x)) {
    const son = satirlar.at(-1);
    if (son && Math.abs(son.y - p.y) <= Math.max(2, 0.4 * Math.min(son.h, p.h))) son.p.push(p); else satirlar.push({ y: p.y, h: p.h, p: [p] });
  }
  return sarilaniBirlestir(satirlar.map(({ p, y, h: boy }) => {
    const h = []; h.y = y; h.boy = boy;
    for (const x of p.sort((a, b) => a.x - b.x)) {
      const son = h.at(-1); const bosluk = son ? x.x - (son.x + son.w) : 0;
      if (son && bosluk < 0.75 * x.h) { son.s += (bosluk > 0.12 * x.h || /\s$/.test(son.s) ? ' ' : '') + x.s.trim(); son.w = x.x + x.w - son.x; } else h.push({ x: x.x, w: x.w, s: x.s.trim() });
    }
    return h;
  }));
}

function sutunlariBul(hucreler) {
  const s = hucreler.map((c) => ({ x: c.x, w: c.w, tur: turu(c.s), s: c.s }));
  // "Sonuç" yerine tarih başlıkları varsa en yenisi sonuç, ötekiler önceki sonuçtur.
  const tarihler = s.filter((c) => c.tur === 'tarih');
  let tarih = '';
  if (!s.some((c) => c.tur === 'sonuc') && tarihler.length > 1) {
    tarih = tarihler.map((c) => iso(c.s)).sort().at(-1);
    for (const c of tarihler) c.tur = iso(c.s) === tarih ? 'sonuc' : 'onceki';
  }
  const var_ = (t) => s.some((c) => c.tur === t);
  if (!var_('sonuc') || !(var_('ref') || var_('birim')) || s.filter((c) => c.tur).length < 3) return null;
  if (!var_('ad')) { if (s[0].tur && s[0].tur !== 'diger') return null; s[0].tur = 'ad'; }
  // Yan yana iki tablo: her "ad" sütunu yeni tablo başlatır.
  const tablolar = [];
  for (const c of s) { if (c.tur === 'ad' || !tablolar.length) tablolar.push([]); tablolar.at(-1).push(c); }
  const dolu = tablolar.filter((t) => t.some((c) => c.tur === 'sonuc'));
  return { tablolar: dolu.length > 1 ? dolu : [s], tarih };
}
const uzaklik = (c, k) => { const o = Math.min(c.x + c.w, k.x + k.w) - Math.max(c.x, k.x); return o > 0 ? -o : -o + 0.001; };

/** sayfalar: her biri hücre satırları. Başlık satırı bulunursa sütunlara, bulunmazsa metin satırlarına göre okur. */
export function tabloyuCoz(sayfalar) {
  const metin = sayfalar.map((s) => s.map((h) => h.map((c) => c.s).join('  ')).join('\n')).join('\n');
  const top = toplayici(); let sutun = null; let tarih = ''; const son = new Map(); const basliksiz = [];
  const kayitlar = [];
  for (const sayfa of sayfalar) for (const hucreler of sayfa) {
    const yeni = sutunlariBul(hucreler);
    if (yeni) { sutun = yeni.tablolar; tarih ||= yeni.tarih; son.clear(); continue; }
    if (!sutun) { basliksiz.push(hucreler); continue; }
    if (hucreler.length === 1 && !/\d/.test(hucreler[0].s)) { kayitlar.push({ baslik: hucreler[0].s }); son.clear(); continue; }
    const tum = sutun.flatMap((t, i) => t.map((c) => ({ ...c, i })));
    const satir = sutun.map(() => ({}));
    for (const c of hucreler) {
      const k = tum.reduce((a, b) => (uzaklik(c, b) < uzaklik(c, a) ? b : a));
      const y = satir[k.i]; y[k.tur ?? 'diger'] = y[k.tur ?? 'diger'] ? `${y[k.tur ?? 'diger']}  ${c.s}` : c.s;
    }
    satir.forEach((r, i) => {
      if (r.ad && r.sonuc) { const y = { ...r }; kayitlar.push(y); son.set(i, y); } else if (r.ref && !r.sonuc && !r.birim && son.get(i)) son.get(i).ref = `${son.get(i).ref ?? ''} ; ${r.ref}`;
      else if (r.ad && !r.sonuc) { const ham = Object.values(r).join('  '); kayitlar.push(testiBul(r.ad) && /\d/.test(ham) ? { atla: ham } : { baslik: r.ad }); son.delete(i); }
    });
  }
  if (!sutun) { const m = metniCoz(metin); return { ...m, tarih: raporTarihi(metin), metin }; }
  for (const r of kayitlar) {
    if (r.atla) { top.atla(r.atla); continue; }
    if (r.baslik) { top.baslik(r.baslik); continue; }
    const ham = [r.ad, r.sonuc, r.birim, r.ref].filter(Boolean).join('  ');
    const t = testiBul(r.ad);
    if (!t || top.kapali || /idrar/.test(sadelestir(r.diger ?? ''))) { top.atla(ham); continue; }
    const g = tarihsiz(kucuk(r.sonuc)).replace(BINLER, ' BIN/');
    const sayilar = g.match(new RegExp(SAYI, 'g'));
    if (!sayilar) { top.atla(ham); continue; }
    const artik = g.slice(g.indexOf(sayilar[0]) + sayilar[0].length).replace(/BIN\//g, '10^3/').replace(/^[\s()*↑↓]+/, '').replace(/(^|\s)(h|l|yüksek|düşük)(?=\s|$)/g, ' ').trim();
    const satir = satirKur(t, { deger: { sayi: sayilar[0], isaret: g.match(/[<≤>≥]/)?.[0], cok: sayilar.length > 1 }, birimYazi: r.birim || artik, ref: r.ref ?? '', ad: r.ad, ham });
    if (satir) top.ekle(satir); else top.atla(ham);
  }
  // Başlıktan önce kalan ölçüm satırları kaybolmasın.
  for (const h of basliksiz) { const x = metniCoz(h.map((c) => c.s).join('  ')); x.satirlar.forEach((y) => top.ekle(y)); }
  return { satirlar: top.satirlar, atlanan: top.atlanan, tarih: tarih || raporTarihi(metin), metin };
}
