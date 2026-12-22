// DDXPlus (CC BY 4.0) sentetik hastalarıyla aciliyet sınavı. Veri depoda durmaz:
//   https://huggingface.co/datasets/aai530-group6/ddxplus  (test.csv, release_conditions.json)
// Kullanım: node araclar/ddx-sinavi.mjs <klasör> gelistirme|ayrilmis [kaçan hastalık adı]
// Kural değişikliği yalnızca "gelistirme" yarısına bakılarak yapılır; "ayrilmis" son ölçümdür.
import { createReadStream, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { degerlendir, sorulariGetir } from '../src/motor.js';
import { SIKAYETLER } from '../src/kurallar.js';

const [klasor, yari, incele] = process.argv.slice(2);
const HASTALIK = JSON.parse(readFileSync(`${klasor}/release_conditions.json`));
const V = (...n) => n.map((x) => `V_${x}`);
const YER = {
  gogus: V(29, 101, 55, 56), karin: V(87, 88, 103, 104, 187, 197, 16, 17, 153, 84, 85), bas: V(89, 166, 167, 62, 124, 25), sirt: V(38, 39, 40, 26, 170, 171, 37),
  yayilim: V(121, 30, 31, 27, 28, 194, 195, 127, 128, 170, 171, 39), bogaz: V(20, 21, 148, 129, 130, 115, 137, 122, 108, 109, 33), goz: V(125, 126), dis: V(57, 58, 59, 60, 90, 91, 121),
  bacak: V(119, 120, 51, 52, 34, 35, 72, 73, 149, 150, 172, 173), kol: V(30, 31, 27, 28, 194, 195, 92, 93, 45, 46, 99, 100, 76, 77, 74, 75, 175, 176), agiz: V(116, 117, 188, 189, 162, 61, 148, 32, 33),
};

function hasta(satir) {
  // CSV: AGE,"DIFF",SEX,PATHOLOGY,"EVIDENCES",INITIAL
  const m = satir.match(/^(\d+),".*?\]\]",([MF]),(.*?),"(\[.*?\])",(E_\d+.*)$/);
  if (!m) return null;
  const k = new Set(); const d = {};
  for (const x of m[4].match(/E_\d+(?:_@_\w+)?/g)) { const [a, b] = x.split('_@_'); k.add(a); if (b) (d[a] ??= []).push(b); }
  return { yas: +m[1], cinsiyet: m[2] === 'F' ? 'kadin' : 'erkek', hastalik: m[3].replace(/^"|"$/g, ''), k, d, ilk: m[5].split('_@_')[0].replace(/"/g, '') };
}

function cevir({ k, d, ilk, yas, cinsiyet }) {
  const v = (...l) => l.some((x) => k.has(`E_${x}`));
  const yer = (ad, e = 'E_55') => (d[e] ?? []).some((x) => YER[ad].includes(x));
  const n = (e) => Number(d[e]?.[0] ?? 0);
  const gogus = yer('gogus');
  const ustKarin = (d.E_55 ?? []).includes('V_197');
  const sis = (ad) => yer(ad, 'E_152');
  const kasilma = v(15, 147) && v(192, 193, 180, 168, 205);
  const bacakSis = sis('bacak');
  // Belirti -> şikâyet. Kullanıcı en fazla üç şikâyet seçer; ilki veri kümesindeki başvuru nedeni.
  const S = {
    gogus_agrisi: gogus && ['E_53', 'E_55', 'E_14', 'E_220', 'E_218'], nefes: v(66, 64, 67, 75, 128, 214, 194) && ['E_66', 'E_64', 'E_67', 'E_75', 'E_128', 'E_214', 'E_194', 'E_217', 'E_13'],
    oksuruk: v(201, 77, 45, 203, 202) && ['E_201', 'E_77', 'E_45', 'E_203', 'E_202', 'E_166', 'E_112'], carpinti: v(155, 164) && ['E_155', 'E_164'],
    bas_agrisi: yer('bas') && ['E_53', 'E_55'], bas_donmesi: v(76, 82) && ['E_76', 'E_82'], uyusma: v(93, 157, 84, 83, 176, 193, 90, 180) && ['E_93', 'E_157', 'E_84', 'E_83', 'E_176', 'E_193', 'E_90', 'E_180'],
    karin: (yer('karin') || v(30)) && ['E_53', 'E_55', 'E_30'], mide: v(173) && ['E_173', 'E_215'], ishal_kusma: v(51, 148, 211) && ['E_51', 'E_148', 'E_211'], makat: v(179, 140) && ['E_179', 'E_140'],
    bel: yer('sirt') && !gogus && ['E_53', 'E_55'], eklem: (yer('kol') || yer('bacak')) && !gogus && ['E_53', 'E_55', 'E_216'], bacak: bacakSis && ['E_151', 'E_152'],
    cilt: v(129) && ['E_129', 'E_133', 'E_130', 'E_136'], kbb: (v(97, 181, 182, 212, 65, 103, 169) || yer('bogaz')) && ['E_97', 'E_181', 'E_182', 'E_212', 'E_65', 'E_103', 'E_169', 'E_190'],
    goz: (v(127, 170, 74, 52, 172) || yer('goz')) && ['E_127', 'E_170', 'E_74', 'E_52', 'E_172'], dis: (yer('dis') || v(38, 205)) && !gogus && ['E_38', 'E_205'],
    ates: v(91, 94) && ['E_91', 'E_94'], halsizlik: v(89, 88, 175, 162, 174, 144, 161, 154) && ['E_89', 'E_88', 'E_175', 'E_162', 'E_174', 'E_144', 'E_161', 'E_154'], ruh: v(16, 111, 114, 171) && ['E_16', 'E_111', 'E_114', 'E_171'],
  };
  const olan = Object.keys(S).filter((s) => S[s]);
  olan.sort((a, b) => S[b].includes(ilk) - S[a].includes(ilk));
  const tehlikeler = [
    v(75) && 't_nefes', gogus && ((d.E_54 ?? []).includes('V_183') || yer('yayilim', 'E_57')) && 't_gogus', v(156, 63) && 't_inme', v(159, 43) && 't_bilinc',
    v(210) && 't_kanama', sis('agiz') && 't_alerji',
  ].filter(Boolean);
  // Veri kümesinde karşılığı olmayan her soru "hayır" sayılır: sonuç olduğundan iyi görünmesin.
  const E = {
    ga_simdi: v(14), ga_eslik: v(66, 148, 50, 155, 76, 82), ga_efor: v(218), ga_nefesle: v(220),
    nf_dinlen: v(75, 128), nf_yatinca: v(217, 67) || bacakSis, nf_bacak: bacakSis || v(196, 110, 109), nf_hirilti: v(214, 194), nf_stridor: v(194), nf_gogus: gogus, nf_ani: v(75, 128), nf_alerji: v(129) || sis('agiz'), kb_yutzor: v(65), ik_alerji: v(92) || (v(42) && v(129)) || (v(129) && v(155, 76, 82)),
    ok_kan: v(45), ok_ates: v(91), ok_nefes: v(66, 64), ok_dinlen: v(75, 128), ok_uzun: v(162, 174), ok_balgam: v(77), ok_kalp: v(106, 217) || bacakSis,
    cr_bayil: v(159, 82), cr_bas: v(76, 82, 50), cr_gogus: gogus || v(66), cr_aile: v(105, 104, 69, 71, 106, 139, 22), cr_tiroid: v(162),
    ba_ani: n('E_59') >= 8 && n('E_56') >= 9, ba_ense: v(91) && v(192), ba_noro: v(52, 156, 63, 39, 84), ba_sinus: v(181, 182), ba_goz: yer('goz') && n('E_56') >= 8 && v(74),
    bd_noro: v(52, 156, 63), bd_bayil: v(159, 155) || gogus, bd_nefes: v(66, 84), bd_ates: v(91), uy_ani: v(156), uy_ilerle: v(93) && v(84), uy_guc: v(84, 176), uy_yut: v(65, 52, 63),
    ka_ani: n('E_59') >= 8, ka_kanama: v(210, 140, 179), ka_sagalt: (d.E_55 ?? []).includes('V_87') && v(216), ka_ates: v(91), ka_kanser: v(34, 37), ka_gebe: true, ka_gogus: gogus || v(66),
    mi_efor: v(218), mi_kan: v(210, 140), mi_yut: v(65, 162, 211), ik_kan: v(210, 179, 140), ik_ates: v(91), ik_agri: yer('karin') && n('E_56') >= 7, mk_siyah: v(140), mk_kan: v(179), mk_kilo: v(162),
    bl_guc: v(84), bl_ates: v(91, 162), bc_nefes: v(66) || gogus, bc_ates: v(91), cl_nefes: v(66, 76, 82, 211) || sis('agiz'), kb_yut: v(190, 205), kb_nefes: v(66, 194), kb_ates: v(91) && v(9),
    bl_kalp: v(50, 148, 66) || gogus, ek_kalp: v(50, 148, 66) || gogus, uy_ilac: kasilma, ds_ilac: kasilma, bl_ilac: kasilma, gz_ilac: kasilma,
    gz_cift: v(52), ds_ates: v(91), at_ense: v(39, 192), at_nefes: v(66, 39), at_bagisik: true, at_kronik: true, at_seyahat: (d.E_204 ?? ['V_10'])[0] !== 'V_10',
    ik_kalp: gogus, ik_ustkarin: ustKarin, ka_ustkarin: ustKarin && v(148, 50, 89), ka_aort: yer('karin') && yer('sirt', 'E_57'), mi_kalp: v(148, 50, 66),
    hl_nefes: v(66, 159) || gogus, hl_bas: v(76, 82, 39), hl_kilo: v(162), hl_kan: v(140, 178, 179),
  };
  const kronik = [v(69) && 'seker', v(104) && 'tansiyon', v(105, 106, 139, 22) && 'kalp', v(124, 123, 31) && 'akciger', v(227, 2, 34, 37) && 'bagisiklik', v(146) && 'sulandirici'].filter(Boolean);
  const profil = { yas, cinsiyet, gebe: cinsiyet === 'kadin' && yas <= 55 ? (v(167) ? 'evet' : 'hayir') : undefined, kronik };
  const sikayetler = olan.slice(0, 3);
  const cevaplar = Object.fromEntries(sorulariGetir(sikayetler, profil).map((q) => [q.id, q.tip === 'secim' ? q.secenekler[0].id : E[q.id] ? 'evet' : 'hayir']));
  return { sikayetler, tehlikeler, profil, cevaplar };
}

const t = {}; let i = 0; let atlanan = 0;
for await (const satir of createInterface({ input: createReadStream(`${klasor}/test.csv`) })) {
  if (!i++) continue;
  if ((i % 2 === 0) !== (yari === 'gelistirme')) continue;
  const h = hasta(satir);
  if (!h) { atlanan++; continue; }
  if (h.yas < 18) continue;
  const g = cevir(h);
  const r = degerlendir(g);
  const s = (t[h.hastalik] ??= { onem: HASTALIK[h.hastalik].severity, n: 0, d: [0, 0, 0, 0] });
  s.n++; s.d[r.seviye]++;
  if (h.hastalik === incele && r.seviye < 2 && s.d[0] + s.d[1] <= 6) console.log(r.seviye, h.yas, g.sikayetler.join(), [...h.k].join(' '));
}
if (atlanan) console.log('Okunamayan satır:', atlanan);
const topla = (f) => { const l = Object.values(t).filter(f); const n = l.reduce((a, x) => a + x.n, 0); return [n, [0, 1, 2, 3].map((j) => `${(100 * l.reduce((a, x) => a + x.d[j], 0) / n).toFixed(1)}%`)]; };
const yaz = (ad, f) => { const [n, d] = topla(f); console.log(`${ad.padEnd(34)} n=${String(n).padEnd(6)} randevu ${d[0]}  1-2 gün ${d[1]}  acil servis ${d[2]}  112 ${d[3]}`); };
console.log(`DDXPlus, ${yari} yarısı, 18 yaş ve üzeri, ${SIKAYETLER.length} şikâyetlik kural seti`);
yaz('En ağır (önem 1)', (x) => x.onem === 1); yaz('Ağır (önem 2)', (x) => x.onem === 2); yaz('Orta (önem 3)', (x) => x.onem === 3); yaz('Hafif (önem 4-5)', (x) => x.onem >= 4);
for (const [h, x] of Object.entries(t).sort((a, b) => a[1].onem - b[1].onem || (a[1].d[0] + a[1].d[1]) / a[1].n - (b[1].d[0] + b[1].d[1]) / b[1].n)) {
  console.log(`${x.onem}  ${h.padEnd(42)} n=${String(x.n).padEnd(5)} acile veya 112’ye giden %${(100 * (x.d[2] + x.d[3]) / x.n).toFixed(1).padEnd(6)} dağılım ${x.d.join('/')}`);
}
