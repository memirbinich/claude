// Kural setinden, hekimin satır satır onaylayacağı dokümanı üretir.
import { writeFileSync } from 'node:fs';
import { SIKAYETLER, TEHLIKELER, ORTAK_SORULAR, BOLUMLER, SEVIYELER, SURUM } from '../src/kurallar.js';
const sv = (n) => SEVIYELER[n].kisa;
const satir = (s) => (s.tip === 'secim'
  ? s.secenekler.map((o) => `| ${s.metin} ${o.ad} | ${sv(o.seviye ?? 0)} | | | ☐ |`).join('\n')
  : `| ${s.metin} | ${s.seviye ? sv(s.seviye) : 'Aciliyeti etkilemez'} | ${s.bolum ? BOLUMLER[s.bolum] : ''} | ${s.kosulAd ?? ''} | ☐ |`);
const BASLIK = '| Soru ("Evet" cevabı) | Aciliyet | Öne çıkan bölüm | Kime sorulur | Onay |\n|---|---|---|---|---|';
writeFileSync(new URL('../HEKIM-INCELEME.md', import.meta.url), `# Hekim inceleme dokümanı (kural seti ${SURUM})

Bu dosya koddan üretilir, elle düzenleme: \`npm run hekim\`.

**İnceleyen hekim:** ____________________ **Uzmanlık:** ____________________ **Tarih:** ____________

Her satır için şunu değerlendirin: soru anlaşılır mı, aciliyet doğru mu, bölüm doğru mu? Eksik gördüğünüz tehlike işaretlerini not edin.

Aciliyet basamakları: ${SEVIYELER.map((s) => s.ad).join(' → ')}. En yüksek basamak kazanır. "Emin değilim" bir basamak altı sayılır.

## Herkese sorulan tehlike işaretleri (hepsi 112)

${TEHLIKELER.map((t) => `- ☐ ${t.metin}`).join('\n')}

## Her şikâyette sorulanlar

${BASLIK}
${ORTAK_SORULAR.map(satir).join('\n')}

${SIKAYETLER.map((s) => `## ${s.ad}

Varsayılan bölüm: **${BOLUMLER[s.bolum]}**. Diğerleri: ${s.alternatif.map((b) => BOLUMLER[b]).join(', ')}. En düşük aciliyet: ${sv(s.taban ?? 0)}.

${BASLIK}
${s.sorular.map(satir).join('\n')}

Uyarı işaretleri: ${s.izle.join('; ')}.

Hekime sorular: ${s.sor.join(' ')}
`).join('\n')}`);
console.log(`${SIKAYETLER.length} şikâyet, ${SIKAYETLER.flatMap((s) => s.sorular).length} soru yazıldı.`);
