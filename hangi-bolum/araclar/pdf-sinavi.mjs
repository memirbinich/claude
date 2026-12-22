// PDF okuma sınavı: sentetik rapor üretir, gerçek PDF'e basar, uygulamanın okuyucusuyla okur.
// Kullanım: node araclar/pdf-sinavi.mjs [düzen başına rapor=20] [ilk tohum=1]
import { createRequire } from 'node:module';
import { DUZEN, raporUret, sayfaHtml, puanla } from './ornek-raporlar.mjs';
import { sayfalariAl } from '../src/pdf.js';
import { tabloyuCoz } from '../src/rapor.js';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const kitaplik = await import('../vendor/pdfjs/pdf.min.js');
kitaplik.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.js', import.meta.url).href;
const adet = Number(process.argv[2] ?? 20); const ilk = Number(process.argv[3] ?? 1);
const b = await pw.chromium.launch(); const ALAN = ['beklenen', 'dogru', 'eksik', 'uyarili', 'sessiz', 'fazla', 'aralik', 'gereksiz'];
const toplam = Object.fromEntries(ALAN.map((a) => [a, 0])); const tablo = {}; let tarihYanlis = 0;
await Promise.all(Object.keys(DUZEN).map(async (duzen, di) => {
  const s = await b.newPage(); const t = tablo[duzen] = Object.fromEntries(ALAN.map((a) => [a, 0])); const ornek = [];
  for (let i = 0; i < adet; i++) {
    const rapor = raporUret(ilk * 100000 + di * 1000 + i);
    await s.setContent(sayfaHtml(duzen, rapor));
    const pdf = await s.pdf({ format: 'A4', margin: { top: '12mm', bottom: '12mm', left: '10mm', right: '10mm' }, preferCSSPageSize: false });
    const o = tabloyuCoz(await sayfalariAl(new Uint8Array(pdf), kitaplik)); const p = puanla(rapor, o.satirlar, duzen);
    if (o.tarih !== '2026-11-12') tarihYanlis++;
    for (const a of ALAN) { t[a] += p[a]; toplam[a] += p[a]; }
    ornek.push(...p.ornek);
  }
  if (ornek.length && process.env.AYRINTI) console.log(duzen, [...new Set(ornek)].slice(0, 12));
}));
console.table({ ...tablo, TOPLAM: toplam }); console.log('tarihi yanlış rapor:', tarihYanlis);
await b.close(); process.exit(0);
