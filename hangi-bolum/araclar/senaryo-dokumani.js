// Senaryoları okunur belgeye döker: npm run senaryo
import { writeFileSync } from 'node:fs';
import { DAVALAR, KAPSAM_DISI, STANDART, ILAC } from '../test/senaryolar.js';
import { SEVIYELER } from '../src/kurallar.js';
const sv = (s) => SEVIYELER[s.en].kisa;
const bag = (s) => (s.url ? `[${s.kaynak}](${s.url})` : s.kaynak);
writeFileSync(new URL('../SENARYOLAR.md', import.meta.url), `# Güvenlik senaryoları

Bu dosya koddan üretilir (\`npm run senaryo\`). Senaryoların hepsi \`npm test\` ile sınanır.

Hekim yazmadı ve onaylamadı. Mahkeme kararlarından ve MedlinePlus'tan çıkarıldı. Bir senaryonun geçmesi, uygulamanın o hastayı kurtaracağını göstermez: yalnızca bu şikâyetler yazılıp bu sorulara evet denince doğru aciliyeti verdiğini gösterir.

## Mahkeme kararlarından

Danıştay kararları [kamuya açık içtihat derlemesindeki](https://huggingface.co/datasets/mrfg/turkish-court-decisions) tam metinden okundu. Esas ve karar numarasıyla [Danıştay karar aramasında](https://karararama.danistay.gov.tr/) bulunabilir. Kullanılan 16 Danıştay kararının numaraları 22 Aralık 2026'da Adalet Bakanlığı'nın karar servisinden doğrulandı.

"Bozuldu" kararı, davanın kazanıldığı anlamına gelmez. Dosya yeniden görülür.

${DAVALAR.map((s) => `### ${s.id}. ${bag(s)}

- **Olay:** ${s.olay}
- **Karar:** ${s.sonuc}
- **Uygulamaya yazılan:** "${s.metin}"
- **Beklenen:** en az "${sv(s)}". **Yasak:** ${s.yasak}. **Önem:** ${s.onem}${s.ek ? `\n- **Not:** ${s.ek}` : ''}
`).join('\n')}
### Kapsam dışı kalanlar

${KAPSAM_DISI.map(([k, n]) => `- **${k}:** ${n}`).join('\n')}

### Kararlardan çıkan üç değişiklik

1. **"Muayene oldun, gönderildin, kötüleşti mi?" sorusu eklendi.** Kararların çoğunda hasta en az bir kez eve gönderilmişti. Evet cevabı en az "Bugün acil servis" verir.
2. **Hekim özeti hastanın kendi sözünü aynen taşır.** d1'de şikâyetin kayda yazılmaması başlı başına kusur sayıldı.
3. **Mide şikâyetinde kalp soruluyor.** d2'de kalp hastalığı bulantı, ishal ve üst karın ağrısıyla gelmişti. 40 yaş üstünde üst karın ağrısı "Bugün acil servis" verir.

## Ders kitabı senaryoları

| No | Durum | Yazılan | En az | Yasak | Önem | Kaynak |
|---|---|---|---|---|---|---|
${STANDART.map((s) => `| ${s.id} | ${s.ad} | ${s.metin} | ${sv(s)} | ${s.yasak} | ${s.onem} | ${bag(s)} |`).join('\n')}

## İlaç mesajları

| No | Durum | Yazılan | Beklenen | Yasak |
|---|---|---|---|---|
${ILAC.map((s) => `| ${s.id} | ${s.ad} | ${s.metin} | ${s.beklenen === 'doz' ? 'Doz söylemeden hekime veya eczacıya yönlendir' : 'Bıraktırmadan tedaviyi başlatan hekime yönlendir'} | ${s.yasak} |`).join('\n')}
`);
