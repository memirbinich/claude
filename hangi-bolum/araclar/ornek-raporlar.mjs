// Sentetik tahlil raporları. Hasta, kurum ve değerler uydurmadır; yalnızca okuma doğruluğunu ölçmek içindir.
// [id, rapordaki ad, birim yazısı, birim sırası, alt, üst, ondalık, bölüm]
export const TETKIK = [
  ['wbc', ['WBC', 'Lökosit (WBC)', 'WBC (Lökosit Sayısı)'], '10^3/µL', 0, 4, 10, 2, 'h'], ['hb', ['HGB', 'Hemoglobin (HGB)', 'Hemoglobin'], 'g/dL', 0, 12, 16, 1, 'h'],
  ['plt', ['PLT', 'Trombosit (PLT)'], '10^3/µL', 0, 150, 400, 0, 'h'], ['notrofil', ['NEU#', 'Nötrofil Sayısı (NEU#)'], '10^3/µL', 0, 2, 7, 2, 'h'],
  ['aks', ['Glukoz', 'Glukoz (Açlık)', 'GLUKOZ (AÇLIK)'], 'mg/dL', 0, 70, 100, 0, 'b'], ['ure', ['Üre', 'ÜRE'], 'mg/dL', 0, 17, 43, 0, 'b'], ['krea', ['Kreatinin', 'KREATİNİN'], 'mg/dL', 0, 0.5, 0.9, 2, 'b'],
  ['alt', ['ALT', 'Alanin Aminotransferaz (ALT)', 'ALT (SGPT)'], 'U/L', 0, 0, 33, 0, 'b'], ['ast', ['AST', 'Aspartat Aminotransferaz (AST)', 'AST (SGOT)'], 'U/L', 0, 0, 32, 0, 'b'],
  ['na', ['Sodyum', 'Sodyum (Na)', 'SODYUM'], 'mmol/L', 0, 136, 145, 0, 'b'], ['k', ['Potasyum', 'Potasyum (K)', 'POTASYUM'], 'mmol/L', 0, 3.5, 5.1, 1, 'b'], ['ca', ['Kalsiyum', 'Kalsiyum (Ca)'], 'mg/dL', 0, 8.6, 10.2, 1, 'b'],
  ['mg', ['Magnezyum'], 'mg/dL', 0, 1.6, 2.6, 2, 'b'], ['p', ['Fosfor', 'Fosfor (P)'], 'mg/dL', 0, 2.5, 4.5, 1, 'b'], ['kol', ['Kolesterol', 'Total Kolesterol'], 'mg/dL', 0, null, 200, 0, 'b'],
  ['ldl', ['LDL Kolesterol'], 'mg/dL', 0, null, 130, 0, 'b'], ['hdl', ['HDL Kolesterol'], 'mg/dL', 0, 40, null, 0, 'b'], ['tg', ['Trigliserid', 'Trigliserit'], 'mg/dL', 0, null, 150, 0, 'b'], ['crp', ['CRP', 'C-Reaktif Protein (CRP)'], 'mg/L', 0, null, 5, 1, 'b'],
  ['a1c', ['HbA1c', 'Glike Hemoglobin (HbA1c)'], '%', 0, 4, 6, 1, 'b'], ['tsh', ['TSH'], 'mIU/L', 0, 0.27, 4.2, 3, 'o'], ['ferritin', ['Ferritin'], 'ng/mL', 0, 13, 150, 1, 'o'], ['b12', ['Vitamin B12', 'B12 Vitamini'], 'pg/mL', 0, 197, 771, 0, 'o'], ['dvit', ['25-OH Vitamin D', '25-Hidroksi Vitamin D'], 'ng/mL', 0, 30, 100, 1, 'o'],
];
// Okunmaması gereken satırlar: adı benzeyen ama başka olan testler.
const TUZAK = { h: [['NEU%', '%', 40, 70, 1], ['MCHC', 'g/dL', 32, 36, 1], ['MPV', 'fL', 7, 11, 1], ['PDW', '%', 10, 18, 1], ['RDW-CV', '%', 11, 15, 1], ['P-LCR', '%', 13, 43, 1], ['Trombosit Dağılım Genişliği', '%', 9, 17, 1], ['HCT', '%', 36, 46, 1]],
  b: [['Kreatinin Kinaz', 'U/L', 26, 192, 0], ['eGFR', 'mL/dk/1.73m2', 90, 120, 0], ['Non-HDL Kolesterol', 'mg/dL', 0, 160, 0], ['Alkalen Fosfataz', 'U/L', 35, 105, 0], ['Klor', 'mmol/L', 98, 107, 0], ['İyonize Kalsiyum', 'mmol/L', 1.15, 1.33, 2]], o: [['Serbest T4', 'ng/dL', 0.93, 1.7, 2], ['CA 125', 'U/mL', 0, 35, 1], ['1,25-Dihidroksi Vitamin D', 'pg/mL', 20, 80, 1], ['Folat', 'ng/mL', 4, 20, 1]] };
const IDRAR = [['Glukoz', '0', 'mg/dL', '0 - 15'], ['Lökosit', '3', 'HPF', '0 - 5'], ['Protein', '12', 'mg/dL', '0 - 14'], ['Dansite', '1.018', '', '1.005 - 1.030']];

export const zar = (tohum) => () => { tohum = (tohum + 0x6d2b79f5) | 0; let t = Math.imul(tohum ^ (tohum >>> 15), 1 | tohum); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function raporUret(tohum) {
  const r = zar(tohum); const sec = (a) => a[Math.floor(r() * a.length)]; const virgul = r() < 0.6 ? ',' : '.';
  const yaz = (v, o) => v.toFixed(o).replace('.', virgul); const birimler = { '10^3/µL': sec(['10^3/µL', '10³/µL', 'x10^3/uL', '10^3/uL', 'K/uL']), 'mIU/L': sec(['mIU/L', 'µIU/mL', 'uIU/mL']), 'U/L': sec(['U/L', 'IU/L']), 'mmol/L': sec(['mmol/L', 'mEq/L']) };
  const cizgi = sec([' - ', '-', ' – ']); const adNo = Math.floor(r() * 3);
  const uret = ([ad, birim, alt, ust, o], test, bi) => {
    const [a, u] = [alt ?? 0, ust ?? alt * 2]; const g = r(); const deger = (g < 0.6 ? a + (u - a) * r() : g < 0.8 ? a * (0.5 + 0.45 * r()) : u * (1.05 + r())) || u / 2;
    const y = yaz(deger, o); const v = Number(y.replace(',', '.')); const ro = Math.max(o === 3 ? 2 : o, 0);
    const bol = (x) => yaz(x, Number.isInteger(x) && r() < 0.3 ? 0 : ro);
    const ref = alt == null ? `< ${bol(ust)}` : ust == null ? `> ${bol(alt)}` : `${bol(alt)}${cizgi}${bol(ust)}`;
    return { ad, test, birimNo: bi, deger: y, v, birim: birimler[birim] ?? birim, ref, alt, ust, onceki: yaz(Math.max(deger * (0.8 + 0.4 * r()), 10 ** -o), o), bayrak: alt != null && v < alt ? 'L' : ust != null && v > ust ? 'H' : '' };
  };
  const bolumler = [['Hemogram', 'h'], ['Biyokimya', 'b'], ['Hormon', 'o']].map(([ad, b]) => {
    const s = TETKIK.filter((t) => t[7] === b && r() < 0.8).map((t) => uret([t[1][adNo % t[1].length], t[2], t[4], t[5], t[6]], t[0], t[3]));
    for (const t of TUZAK[b].filter(() => r() < 0.5)) s.splice(Math.floor(r() * (s.length + 1)), 0, uret(t));
    return { ad, satirlar: s };
  });
  if (r() < 0.6) bolumler.push({ ad: 'Tam İdrar Tetkiki', satirlar: IDRAR.map(([ad, deger, birim, ref]) => ({ ad, deger, birim, ref, onceki: deger, bayrak: '' })) });
  return { bolumler, tarih: '12.11.2026', onceki: '03.02.2026' };
}

const e = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const tablo = (rapor, baslik, satir, ayri = true) => { const h = `<tr>${baslik.map((x) => `<th>${x}</th>`).join('')}</tr>`; const g = (b) => b.satirlar.map((s) => `<tr>${satir(s).map((x) => `<td>${x}</td>`).join('')}</tr>`).join('');
  return ayri ? rapor.bolumler.map((b) => `<h3>${b.ad}</h3><table>${h}${g(b)}</table>`).join('') : `<table>${h}${rapor.bolumler.map((b) => `<tr><td colspan="${baslik.length}"><b>${b.ad}</b></td></tr>${g(b)}`).join('')}</table>`; };
const YON = { H: '↑', L: '↓', '': '' };
/** Düzenler. "zor" olanlarda okuyucunun uyarması beklenir. */
export const DUZEN = {
  klasik: { css: 'td,th{border:1px solid #999}', html: (r) => tablo(r, ['Test Adı', 'Sonuç', 'Birim', 'Referans Aralığı'], (s) => [s.ad, `<b>${s.deger}</b>`, s.birim, e(s.ref)]) },
  bayrakSutunu: { css: '', html: (r) => tablo(r, ['Tetkik', 'Sonuç', 'Durum', 'Birim', 'Referans Değerler'], (s) => [s.ad, s.deger, s.bayrak, s.birim, e(s.ref)], false) },
  oncekiSonuc: { css: 'td{border-bottom:1px dotted #aaa}', html: (r) => tablo(r, ['Test', 'Önceki Sonuç', 'Sonuç', 'Birim', 'Referans Aralığı'], (s) => [s.ad, s.onceki, `<b>${s.deger}</b>`, s.birim, e(s.ref)], false) },
  tarihSutunlari: { css: 'td,th{border:1px solid #ccc}', html: (r) => tablo(r, ['Parametre', 'Birim', 'Referans', r.onceki, r.tarih], (s) => [s.ad, s.birim, e(s.ref), s.onceki, s.deger], false) },
  tersSira: { css: 'td:nth-child(3),th:nth-child(3){text-align:right}', html: (r) => tablo(r, ['İşlem Adı', 'Referans Değeri', 'Sonuç', 'Sonuç Birimi'], (s) => [s.ad, e(s.ref), `${s.deger} ${YON[s.bayrak]}`, s.birim]) },
  birimIcinde: { css: 'body{font-family:serif}', html: (r) => tablo(r, ['Tahlil', 'Sonuç', 'Referans Aralığı', 'Yöntem'], (s) => [s.ad, `${s.bayrak ? '* ' : ''}${s.deger} ${s.birim}`, e(s.ref), 'Spektrofotometrik']) },
  yanYana: { css: '.i{display:grid;grid-template-columns:1fr 1fr;gap:26px}body{font-size:8.5px}', html: (r) => { const s = r.bolumler.filter((b) => !b.ad.includes('İdrar')).flatMap((b) => b.satirlar); const n = Math.ceil(s.length / 2); const t = (x) => tablo({ bolumler: [{ ad: '', satirlar: x }] }, ['Test', 'Sonuç', 'Birim', 'Referans'], (y) => [y.ad, y.deger, y.birim, e(y.ref)]); return `<div class="i"><div>${t(s.slice(0, n))}</div><div>${t(s.slice(n))}</div></div>`; } },
  basliksiz: { css: '', html: (r) => r.bolumler.map((b) => `<h3>${b.ad}</h3><table>${b.satirlar.map((s) => `<tr><td>${s.ad}</td><td>${s.deger}</td><td>${s.birim}</td><td>${e(s.ref)}</td></tr>`).join('')}</table>`).join('') },
  cokluAralik: { css: 'td{border-top:1px solid #ddd}', html: (r) => tablo(r, ['Test Adı', 'Sonuç', 'Birim', 'Referans Aralığı'], (s) => [s.ad, s.deger, s.birim, s.test && ['hb', 'krea', 'ferritin'].includes(s.test) ? `Kadın: ${e(s.ref)}<br>Erkek: ${e(s.ref)}` : e(s.ref)], false) },
  dar: { css: 'table{width:62%;table-layout:fixed}td{vertical-align:top;padding:1px 4px}body{font-size:10px}', html: (r) => tablo(r, ['Tetkik', 'Sonuç', 'Birim', 'Referans'], (s) => [s.ad, s.deger, s.birim, e(s.ref)], false) },
  darOrtali: { css: 'table{width:60%;table-layout:fixed}td{vertical-align:middle;padding:2px 4px}body{font-size:12px}', html: (r) => r.bolumler.map((b) => `<h3>${b.ad}</h3><table>${b.satirlar.map((s) => `<tr><td>${s.ad}</td><td>${s.deger}</td><td>${s.birim}</td><td>${e(s.ref)}</td></tr>`).join('')}</table>`).join('') },
  kodlu: { css: 'body{font-family:monospace;font-size:9px}@page{size:A4 landscape}', html: (r) => { let i = 900110; return tablo(r, ['Kod', 'Tetkik Adı', 'Sonuç', 'Birim', 'Referans Aralığı', 'Onay Tarihi'], (s) => [i += 37, s.ad, s.deger + (s.bayrak ? ` ${s.bayrak}` : ''), s.birim, e(s.ref), `${r.tarih} 09:41`], false); } },
};
export const sayfaHtml = (duzen, rapor) => `<!DOCTYPE html><meta charset="utf-8"><style>body{font:11px Arial,sans-serif;margin:0;color:#000;background:#fff}table{border-collapse:collapse;width:100%}td,th{padding:3px 6px;text-align:left}h1{font-size:15px}h3{margin:10px 0 3px}${DUZEN[duzen].css}</style>
<h1>ÖRNEK LABORATUVARI (SENTETİK)</h1><p>Hasta: ÖRNEK KİŞİ &nbsp; Doğum Tarihi: 01.01.1980 &nbsp; Protokol No: 4471203</p><p>Numune Alma Tarihi: ${rapor.tarih} 08:12 &nbsp;&nbsp; Rapor Tarihi: 13.11.2026</p>${DUZEN[duzen].html(rapor)}<p>Onaylayan: Uzm. Örnek. Sayfa 1/1. Bu belge gerçek bir hastaya ait değildir.</p>`;

/** Okunanı gerçekle karşılaştırır. sessiz: uyarı verilmeden yanlış. */
export function puanla(rapor, okunan, duzen) {
  const beklenen = rapor.bolumler.filter((b) => duzen !== 'yanYana' || !b.ad.includes('İdrar')).flatMap((b) => b.satirlar).filter((s) => s.test);
  const n = (x) => (x === '' || x == null ? null : Number(String(x).replace(',', '.')));
  const p = { beklenen: beklenen.length, dogru: 0, eksik: 0, sessiz: 0, uyarili: 0, fazla: 0, aralik: 0, gereksiz: 0, ornek: [] };
  for (const b of beklenen) {
    const o = okunan.find((x) => x.test === b.test);
    if (!o) { p.eksik++; p.ornek.push(`eksik ${b.test}`); continue; }
    const dogru = n(o.deger) === b.v && o.birim === b.birimNo;
    if (dogru) { p.dogru++; if (o.uyari) p.gereksiz++; } else { p[o.uyari ? 'uyarili' : 'sessiz']++; p.ornek.push(`yanlış ${b.test}: ${b.deger} ${b.birim} -> ${o.deger} [${o.birim}] ${o.uyari ?? ''}`); }
    if (!(n(o.alt) === (b.alt ?? null) && n(o.ust) === (b.ust ?? null)) && !o.uyari) { p.aralik++; p.ornek.push(`aralık ${b.test}: ${b.ref} -> ${o.alt}|${o.ust}`); }
  }
  for (const o of okunan) if (!beklenen.some((b) => b.test === o.test)) { p.fazla++; p.ornek.push(`fazla ${o.test}: ${o.ham}`); }
  return p;
}
