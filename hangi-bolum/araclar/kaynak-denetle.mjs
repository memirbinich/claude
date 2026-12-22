// Kurallardaki her alıntının kaynak sayfada birebir geçtiğini ağdan denetler: npm run kaynak
import { KAYNAKLAR, ILAC_KAYNAK, SAYFA } from '../src/kaynaklar.js';
import { KARSILASTIRMA_KAYNAK } from '../src/karsilastir.js';
import { TESTLER } from '../src/tahlil.js';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const cek = promisify(execFile);
const VARLIK = { amp: '&', nbsp: ' ', deg: '°', rsquo: '’', quot: '"', '#39': "'" };
const duz = (h) => h.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&(#?\w+);/g, (m, a) => VARLIK[a] ?? m).replace(/\s+/g, ' ').replace(/ ([.,;)])/g, '$1').toLowerCase();
const alintilar = [...Object.entries(KAYNAKLAR).map(([id, [no, , a]]) => [id, SAYFA(no), a]), ...Object.entries(ILAC_KAYNAK).map(([id, [no, a]]) => [id, SAYFA(no), a]), ['karsilastirma', KARSILASTIRMA_KAYNAK.url, KARSILASTIRMA_KAYNAK.alinti]];
const lab = TESTLER.map((t) => [t.id, `https://medlineplus.gov/lab-tests/${t.nlm}/`, 'What do the results mean']);
const adresler = [...new Set([...alintilar, ...lab].map((x) => x[1]))];
const metin = {};
for (let i = 0; i < adresler.length; i += 12) {
  await Promise.all(adresler.slice(i, i + 12).map(async (u) => { metin[u] = duz((await cek('curl', ['-sL', '-m', '25', u], { maxBuffer: 1e8 })).stdout); }));
}
const kotu = [...alintilar, ...lab].filter(([, u, a]) => !metin[u].includes(a.replace(/\s+/g, ' ').toLowerCase()));
for (const [id, u, a] of kotu) console.log('BULUNAMADI', id, u, '|', a);
console.log(`${alintilar.length} kural alıntısı, ${lab.length} tahlil sayfası, ${adresler.length} ayrı sayfa denetlendi. Bulunamayan: ${kotu.length}`);
process.exitCode = kotu.length ? 1 : 0;
