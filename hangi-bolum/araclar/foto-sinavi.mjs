// Fotoğraf okuma sınavı. Uygulamada fotoğraf okuma YOKTUR; bu araç açılıp açılamayacağını ölçer.
// tesseract.js ve Türkçe/İngilizce dil verisi gerekir (projeye eklenmedi). Kullanım: OCR=<node_modules klasörü> node araclar/foto-sinavi.mjs [adet=3]
import { createRequire } from 'node:module';
import { DUZEN, raporUret, sayfaHtml, puanla } from './ornek-raporlar.mjs';
import { satirlaraAyir, tabloyuCoz } from '../src/rapor.js';
const gerek = createRequire(`${process.env.OCR}/`); const { createWorker, createScheduler } = gerek('tesseract.js');
const pw = createRequire('/opt/node22/lib/node_modules/')('playwright');
const adet = Number(process.argv[2] ?? 3); const DUZENLER = ['klasik', 'bayrakSutunu', 'birimIcinde', 'cokluAralik'];
// Koşul: telefonla çekilmiş kâğıdı taklit eder. temiz = ekran görüntüsü.
const KOSUL = { temiz: '', hafif: 'transform:rotate(.7deg);filter:blur(.35px) contrast(.85) brightness(.95)', kotu: 'transform:perspective(1500px) rotateX(5deg) rotate(1.6deg);filter:blur(.8px) contrast(.6) brightness(.8)' };
const b = await pw.chromium.launch(); const sira = createScheduler();
for (let i = 0; i < 4; i++) sira.addWorker(await createWorker('tur', 1, { langPath: `${process.env.OCR}/node_modules/@tesseract.js-data/tur/4.0.0_best_int`, cacheMethod: 'none', gzip: true }));
const ALAN = ['beklenen', 'dogru', 'eksik', 'uyarili', 'sessiz', 'fazla', 'aralik']; const tablo = {}; const ornek = [];
await Promise.all(Object.entries(KOSUL).flatMap(([ad, stil], ki) => DUZENLER.flatMap((duzen, di) => Array.from({ length: adet }, async (_, i) => {
  const rapor = raporUret(9000000 + ki * 10000 + di * 100 + i); const s = await b.newPage({ viewport: { width: 800, height: 1100 }, deviceScaleFactor: 2.5 });
  await s.setContent(sayfaHtml(duzen, rapor).replace('<h1>', `<div style="padding:30px;${stil}"><h1>`)); const png = await s.screenshot({ fullPage: true, type: 'jpeg', quality: ad === 'kotu' ? 45 : 80 }); await s.close();
  const { data } = await sira.addJob('recognize', png, {}, { blocks: true });
  const parca = data.blocks.flatMap((x) => x.paragraphs.flatMap((y) => y.lines.flatMap((l) => l.words.map((w) => ({ s: w.text, x: w.bbox.x0, w: w.bbox.x1 - w.bbox.x0, y: l.bbox.y1, h: 22 })))));
  const p = puanla(rapor, tabloyuCoz([satirlaraAyir(parca)]).satirlar, duzen); const t = tablo[ad] ??= Object.fromEntries(ALAN.map((a) => [a, 0]));
  for (const a of ALAN) t[a] += p[a]; ornek.push(...p.ornek.filter((x) => x.startsWith('yanlış')).map((x) => `${ad}: ${x}`));
}))));
console.table(tablo); console.log(ornek.slice(0, 25).join('\n')); await sira.terminate(); await b.close(); process.exit(0);
