import { SIKAYETLER, TEHLIKELER } from './kurallar.js';

const HARF = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };

export const sadelestir = (s) => s.toLocaleLowerCase('tr').normalize('NFC')
  .replace(/[çğıöşüâîû]/g, (h) => HARF[h]).replace(/[^a-z0-9]+/g, ' ').trim();

// Cümle sınırı korunur ki "ateşim yok, başım ağrıyor" iki ayrı parça olsun.
const parcala = (s) => s.split(/[.,;!?\n]+|\s+(?:ama|fakat|ancak)\s+/i).map(sadelestir).filter(Boolean);

/** Desenin olumsuzlanmadan geçtiği ilk konum, yoksa -1. */
function konum(parca, desen) {
  for (const m of parca.matchAll(new RegExp(desen.source, 'g'))) {
    const sonrasi = parca.slice(m.index + m[0].length);
    if (!/^\w*( \w+)? (yok|degil|olmuyor|olmadi)\b/.test(sonrasi)) return m.index;
  }
  return -1;
}

/** Şikâyetler metindeki sırayla döner: ilk söylenen ana şikâyet sayılır. */
export function metniOku(metin) {
  const parcalar = parcala(metin);
  const bul = (liste) => liste.map((x) => {
    const i = parcalar.findIndex((p) => konum(p, x.desen) >= 0);
    return { id: x.id, i, k: i < 0 ? -1 : konum(parcalar[i], x.desen) };
  }).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i || a.k - b.k).map((x) => x.id);
  return { sikayetler: bul(SIKAYETLER), tehlikeler: bul(TEHLIKELER) };
}

const ILAC = '(ilac|hap|tablet|antibiyoti[kg]|insulin|agri kesici|sulandirici|antidepresan|damla|surup)\\w*';
const NIYET = {
  birakma: new RegExp(`(${ILAC}|tedavi\\w*|kemoterapi\\w*)( \\w+){0,3} (birak|kes(tim|sem|eyim|ecegim|mek|ebilir)|icmeyecegim|almayacagim|kullanmayacagim|icmesem|almasam)|doktor\\w*( \\w+){0,4} (dinlemeyecegim|gitmeyecegim|yapmayacagim)`),
  doz: new RegExp(`(kac|ne kadar)( \\w+){0,2} (mg|miligram|doz|tablet|hap|ilac|icmeli|icebilir|almali|alabilir|iceyim|alayim)|\\bdoz\\w*( \\w+){0,3} (artir|azalt|ne kadar|kac|degis|yuksel|dusur|iki kat)|${ILAC}( \\w+){0,3} (icebilir|alabilir|iceyim|alayim|kullanabilir|kullanayim|icsem|alsam|icmeli|almali|kullanmali)|(hangi|ne) (ilac|hap|antibiyotik)\\w*|\\d+ ?mg\\b( \\w+){0,3} (icebilir|alabilir|iceyim|alayim|icsem|alsam)`),
};
/** İlaç sorusu: uygulama doz söylemez, tedavi bıraktırmaz. Dönen değer: 'birakma', 'doz' veya null. */
export const ilacSorusu = (metin) => { const s = sadelestir(metin); return Object.keys(NIYET).find((n) => NIYET[n].test(s)) ?? null; };
