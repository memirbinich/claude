// Kural setinden, hekimin satır satır onaylayacağı dokümanı üretir.
import { writeFileSync } from 'node:fs';
import { SIKAYETLER, TEHLIKELER, ORTAK_SORULAR, BOLUMLER, SEVIYELER, SURUM } from '../src/kurallar.js';
import { KAYNAKLAR, SAYFA, BELGELI, TASARIM } from '../src/kaynaklar.js';
import { TESTLER, BELGELER } from '../src/tahlil.js';
const GUC = { 3: 'acil numara', 2: 'acil servis veya hemen yardım', 1: 'hekime hemen ulaş', 0: 'hekime görün' };
const kaynak = (id) => {
  if (BELGELI[id]) return `[Sağlık Bakanlığı](${BELGELER[BELGELI[id]].url})`;
  const k = KAYNAKLAR[id];
  if (!k) return TASARIM[id] ? `Tasarım kararı: ${TASARIM[id]}` : '';
  return `["${k[2]}"](${SAYFA(k[0])}) (${k[1] == null ? '**aciliyeti biz belirledik**' : `kaynağın istediği: ${GUC[k[1]]}`})${k[3] ? ` **Sapma:** ${k[3]}` : ''}`;
};
const sinir = (x, ek) => (x ? `${x.haric ? ek[0] : ek[1]}${x.deger} ([${x.belge === 'duzce' ? 'Düzce' : 'Bakanlık'}](${BELGELER[x.belge].url}))` : '');
const sv = (n) => SEVIYELER[n].kisa;
const satir = (s) => (s.tip === 'secim'
  ? s.secenekler.map((o) => `| ${s.metin} ${o.ad} | ${sv(o.seviye ?? 0)} | | | ${o.seviye ? kaynak(s.id) : ''} | ☐ |`).join('\n')
  : `| ${s.metin} | ${s.seviye ? sv(s.seviye) : 'Aciliyeti etkilemez'} | ${s.bolum ? BOLUMLER[s.bolum] : ''} | ${s.kosulAd ?? ''} | ${kaynak(s.id)} | ☐ |`);
const BASLIK = '| Soru ("Evet" cevabı) | Aciliyet | Öne çıkan bölüm | Kime sorulur | Dayanak | Onay |\n|---|---|---|---|---|---|';
writeFileSync(new URL('../HEKIM-INCELEME.md', import.meta.url), `# Hekim inceleme dokümanı (kural seti ${SURUM})

Bu dosya koddan üretilir, elle düzenleme: \`npm run hekim\`.

**İnceleyen hekim:** ____________________ **Uzmanlık:** ____________________ **Tarih:** ____________

Her satır için şunu değerlendirin: soru anlaşılır mı, aciliyet doğru mu, bölüm doğru mu? Eksik gördüğünüz tehlike işaretlerini not edin.

Aciliyet basamakları: ${SEVIYELER.map((s) => s.ad).join(' → ')}. En yüksek basamak kazanır. "Emin değilim" bir basamak altı sayılır.

## Kan tahlili

Kritik sınırlar iki listeden daha temkinli olanıdır. Aşağıdakiler **bizim kararımızdır**, lütfen özellikle inceleyin:

- Kritik sınır ve ağır kansızlık (DSÖ): bugün hekime ulaş, ulaşamazsan acil servis.
- Kritik listesindeki bir test yalnızca rapor aralığının dışındaysa: 1-2 gün. Diğer testlerde: planlı randevu.
- Diyabet sınırı, düşük şeker, orta kansızlık, trigliserit 500 ve üstü: 1-2 gün.
- Normal aralık yazılmamışsa ve belgeli sınır yoksa yorum yapılmaz.

| Test | Birim | Kritik düşük | Kritik yüksek | Düşükse yazılan | Yüksekse yazılan | Onay |
|---|---|---|---|---|---|---|
${TESTLER.map((t) => `| [${t.ad}](https://medlineplus.gov/lab-tests/${t.nlm}/) | ${t.birimler[0].ad} | ${sinir(t.kritik?.alt, ['<', '≤'])} | ${sinir(t.kritik?.ust, ['>', '≥'])} | ${t.dusuk} | ${t.yuksek} | ☐ |`).join('\n')}

Karar sınırları: açlık şekeri 70, 100, 126; tokluk 140; HbA1c 5,7 ve 6,5; total kolesterol 200; LDL 130; HDL 40 (erkek), 50 (kadın); trigliserit 150 ([Bakanlık](${BELGELER.bakanlik.url})). Hemoglobin: erkek 13, 11, 8; kadın 12, 11, 8; gebe 11, 10, 7 ([DSÖ](${BELGELER.dso.url})).

## Herkese sorulan tehlike işaretleri (hepsi 112)

${TEHLIKELER.map((t) => `- ☐ ${t.metin}. ${kaynak(t.id)}`).join('\n')}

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
