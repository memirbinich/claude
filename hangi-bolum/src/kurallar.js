// TIBBİ KURAL SETİ: TASLAK. Hekim onayı alınmadan gerçek kullanıcıya açılmamalı.
// Değişiklikten sonra: npm test && npm run hekim
//
// seviye: 3 = 112'yi ara, 2 = bugün acil servis, 1 = 1-2 gün içinde muayene, 0 = planlı randevu
// evet/hayır sorusunda "Emin değilim" cevabı, sorunun seviyesinin bir altı sayılır.

export const SURUM = '0.1-taslak';

export const SEVIYELER = [
  { ad: 'Planlı randevu al', kisa: 'Planlı randevu', aciklama: 'Verdiğin cevaplarda acil bir işaret çıkmadı. Uygun ilk randevuyu alabilirsin.' },
  { ad: '1-2 gün içinde muayene ol', kisa: '1-2 gün içinde', aciklama: 'Beklemeden bir hekime görün. Randevu bulamazsan aile hekimine git.' },
  { ad: 'Bugün acil servise git', kisa: 'Bugün acil servis', aciklama: 'Randevu bekleme. Araç kullanma, biri seni götürsün. Kötüleşirsen 112’yi ara.' },
  { ad: '112’yi şimdi ara', kisa: '112', aciklama: 'Kendi başına yola çıkma. 112’yi ara, bulunduğun yeri söyle, telefonu kapatma.' },
];

export const BOLUMLER = {
  aile: 'Aile Hekimliği',
  dahiliye: 'İç Hastalıkları (Dahiliye)',
  kardiyoloji: 'Kardiyoloji',
  gogus: 'Göğüs Hastalıkları',
  noroloji: 'Nöroloji',
  kbb: 'Kulak Burun Boğaz',
  goz: 'Göz Hastalıkları',
  cildiye: 'Deri ve Zührevi Hastalıklar (Cildiye)',
  uroloji: 'Üroloji',
  kadin: 'Kadın Hastalıkları ve Doğum',
  ortopedi: 'Ortopedi ve Travmatoloji',
  ftr: 'Fiziksel Tıp ve Rehabilitasyon',
  cerrahi: 'Genel Cerrahi',
  psikiyatri: 'Ruh Sağlığı ve Hastalıkları (Psikiyatri)',
  enfeksiyon: 'Enfeksiyon Hastalıkları',
  dis: 'Diş Hekimliği',
};

// Şikâyet ne olursa olsun herkese gösterilir. Hepsi seviye 3.
export const TEHLIKELER = [
  { id: 't_nefes', metin: 'Nefes alamıyorum, konuşurken cümlemi tamamlayamıyorum', desen: /nefes(im)? (hic )?(alam|yetm|kesil)|bogulu(yor|r gibi)/ },
  { id: 't_gogus', metin: 'Göğsümde baskı, sıkışma ya da kola, çeneye, sırta yayılan ağrı var', desen: /(gogs|gogus|kalb)\w*( \w+)? (sikis|bask|eziliyor|daral)|kalp kriz/ },
  { id: 't_inme', metin: 'Yüzümde kayma, bir kolumda veya bacağımda ani güçsüzlük ya da konuşma bozukluğu var', desen: /(yuz|agz|agiz)\w*( \w+)? kay(di|iyor|ma)|konusam|konusma\w* (boz|kay)|dilim (dolan|peltek)|felc|inme gecir/ },
  { id: 't_bilinc', metin: 'Bayılma, bilinç bulanıklığı ya da nöbet geçirme oldu', desen: /bayild|bayiliyor|bayilacak|bilinc|nobet gecir|havale/ },
  { id: 't_kanama', metin: 'Durmayan kanama var, kan kusuyorum ya da çok miktarda kan geliyor', desen: /kan kus|kanama\w* durm|cok kan/ },
  { id: 't_alerji', metin: 'Dilim, dudağım veya boğazım aniden şişti', desen: /(dil|duda|bogaz)\w*( \w+)? sis(ti|iyor|me)/ },
  { id: 't_zehir', metin: 'Zehirlenme ya da yüksek dozda ilaç alma ihtimali var', desen: /zehirlen|(cok|fazla|asiri|bir kutu)( \w+)? (ilac|hap)|doz asimi/ },
  { id: 't_kendine', metin: 'Kendime zarar vermeyi ya da yaşamıma son vermeyi düşünüyorum', desen: /intihar|kendimi? (oldur|as(mak|aca)|kes)|kendime zarar|olmek isti|yasamak istemi|canima kiy|(hayat|yasam|omr|her sey)\w*( \w+){0,2} (son ver|bitir)|bitirmek isti\w* (hayat|yasam)/ },
];

export const KRONIK = [
  { id: 'seker', ad: 'Şeker hastalığı' },
  { id: 'tansiyon', ad: 'Yüksek tansiyon' },
  { id: 'kalp', ad: 'Kalp veya damar hastalığı' },
  { id: 'akciger', ad: 'Astım veya KOAH' },
  { id: 'bagisiklik', ad: 'Kanser tedavisi veya bağışıklığı baskılayan ilaç' },
  { id: 'sulandirici', ad: 'Kan sulandırıcı kullanımı' },
];

const e = (id, metin, seviye, neden, ek = {}) => ({ id, metin, tip: 'evet', seviye, neden, ...ek });
const bilgi = (id, metin, ek = {}) => ({ id, metin, tip: 'evet', seviye: 0, ...ek });
const AGRI = '(agri(?!mi|ma)|agry|aci(yor|yo|si|m)?\\b|sanci|sizi|zonkl|batiyor|batma)';
const r = (s) => new RegExp(s.replaceAll('AGRI', AGRI));

const gebeyse = { kosul: (p) => p.gebe === 'evet' || p.gebe === 'belki', kosulAd: 'Gebe veya gebelik ihtimali varsa' };
const yas = (n) => ({ kosul: (p) => p.yas >= n, kosulAd: `${n} yaş ve üzeri` });

export const SIKAYETLER = [
  {
    id: 'gogus_agrisi', ad: 'Göğüs ağrısı', bolum: 'kardiyoloji', alternatif: ['gogus', 'aile'], taban: 1,
    desen: r('\\bgog(us|s)\\w*( \\w+){0,2} (AGRI|yan)|kalb\\w* AGRI'),
    sorular: [
      e('ga_simdi', 'Ağrı şu anda sürüyor mu ve 10 dakikadan uzun mu?', 3, 'Şu anda süren, 10 dakikayı aşan göğüs ağrısı'),
      e('ga_eslik', 'Ağrıyla birlikte soğuk terleme, bulantı ya da nefes darlığı oluyor mu?', 3, 'Göğüs ağrısına terleme, bulantı veya nefes darlığı eşlik ediyor'),
      e('ga_efor', 'Merdiven çıkarken ya da hızlı yürürken gelip dinlenince geçiyor mu?', 2, 'Eforla gelen göğüs ağrısı', { bolum: 'kardiyoloji' }),
      e('ga_nefesle', 'Derin nefes alınca batar gibi artıyor mu?', 2, 'Nefesle artan göğüs ağrısı', { bolum: 'gogus' }),
      bilgi('ga_basinca', 'Göğsüne parmağınla bastırınca aynı ağrı oluyor mu?'),
    ],
    sor: ['EKG çektirmem gerekiyor mu?', 'Bu ağrı kalpten mi, kastan mı, mideden mi olabilir?', 'Hangi durumda acile gitmeliyim?'],
    izle: ['Ağrının 10 dakikadan uzun sürmesi', 'Kola, çeneye veya sırta yayılması', 'Soğuk terleme veya nefes darlığı'],
  },
  {
    id: 'nefes', ad: 'Nefes darlığı', bolum: 'gogus', alternatif: ['kardiyoloji', 'aile'], taban: 1,
    desen: /nefes\w*( \w+)? (dar|zor|tikan)|hirilti|hiriltili/,
    sorular: [
      e('nf_dinlen', 'Otururken, hareketsizken de nefesin daralıyor mu?', 3, 'Dinlenirken nefes darlığı'),
      e('nf_ani', 'Saatler içinde aniden mi başladı?', 2, 'Aniden başlayan nefes darlığı'),
      e('nf_yatinca', 'Düz yatınca artıyor mu ya da ayakların şişiyor mu?', 1, 'Yatınca artan nefes darlığı veya ayak şişmesi', { bolum: 'kardiyoloji' }),
      e('nf_bacak', 'Tek bacağında yeni şişlik veya ağrı var mı ya da yakında ameliyat, uzun yolculuk geçirdin mi?', 3, 'Nefes darlığıyla birlikte damar tıkanıklığı riski'),
      bilgi('nf_hirilti', 'Nefes alıp verirken hırıltı veya ıslık sesi oluyor mu?', { bolum: 'gogus' }),
    ],
    sor: ['Solunum testi veya akciğer filmi gerekiyor mu?', 'Kalp kaynaklı olabilir mi?', 'Kötüleşirse ne yapmalıyım?'],
    izle: ['Dinlenirken nefes darlığı', 'Dudaklarda morarma', 'Göğüs ağrısı'],
  },
  {
    id: 'oksuruk', ad: 'Öksürük', bolum: 'aile', alternatif: ['gogus', 'enfeksiyon'],
    desen: /oksur|balgam/,
    sorular: [
      e('ok_kan', 'Öksürükle kan geliyor mu?', 2, 'Öksürükle kan gelmesi', { bolum: 'gogus' }),
      e('ok_ates', '38 derecenin üstünde ateşin var mı?', 1, 'Öksürükle birlikte ateş'),
      e('ok_nefes', 'Hareket edince nefesin eskisinden çok daralıyor mu?', 2, 'Öksürükle birlikte nefes darlığı', { bolum: 'gogus' }),
      e('ok_uzun', 'Üç haftadan uzun sürdü mü, ya da istemeden kilo verdin mi, gece terliyor musun?', 1, 'Uzun süren öksürük, kilo kaybı veya gece terlemesi', { bolum: 'gogus' }),
      bilgi('ok_sigara', 'Sigara içiyor musun?'),
    ],
    sor: ['Akciğer filmi gerekiyor mu?', 'Kullandığım ilaçlardan biri öksürük yapıyor olabilir mi?', 'Ne kadar sürerse tekrar gelmeliyim?'],
    izle: ['Kanlı balgam', 'Nefes darlığı', 'Üç günü geçen ateş'],
  },
  {
    id: 'carpinti', ad: 'Çarpıntı', bolum: 'kardiyoloji', alternatif: ['dahiliye', 'aile'],
    desen: /carpinti|(kalb|kalp)\w*( \w+){0,2} (carp|atiyor|tekl)|nabz\w*( \w+)? (yuksek|hizli)/,
    sorular: [
      e('cr_bayil', 'Çarpıntı sırasında bayıldın mı ya da bayılacak gibi oldun mu?', 3, 'Çarpıntıyla bayılma veya bayılacak gibi olma'),
      e('cr_gogus', 'Göğüs ağrısı veya nefes darlığı eşlik ediyor mu?', 3, 'Çarpıntıya göğüs ağrısı veya nefes darlığı eşlik ediyor'),
      e('cr_suruyor', 'Şu anda dinlenirken de sürüyor mu?', 2, 'Dinlenirken süren çarpıntı'),
      e('cr_aile', 'Ailende genç yaşta ani ölüm ya da sende bilinen kalp hastalığı var mı?', 1, 'Kalp hastalığı veya ailede ani ölüm öyküsü'),
      bilgi('cr_tiroid', 'Kilo kaybı, el titremesi veya sıcağa dayanamama da var mı?', { bolum: 'dahiliye' }),
    ],
    sor: ['EKG veya 24 saatlik ritim takibi gerekiyor mu?', 'Tiroit ve kansızlık tahlili yapılmalı mı?', 'Kahve ve enerji içeceği etkiliyor mu?'],
    izle: ['Bayılma', 'Göğüs ağrısı', 'Dinlenirken geçmeyen çarpıntı'],
  },
  {
    id: 'bas_agrisi', ad: 'Baş ağrısı', bolum: 'noroloji', alternatif: ['aile', 'kbb'],
    desen: r('\\b(bas|kafa)(m|im|imin|imda|ima|i|in)?\\b( \\w+){0,3} (AGRI|catla)|migren|\\bbasagri'),
    sorular: [
      e('ba_ani', 'Saniyeler, dakikalar içinde başlayan, hayatının en şiddetli baş ağrısı mı?', 3, 'Aniden başlayan çok şiddetli baş ağrısı'),
      e('ba_ense', 'Ateş ve ense sertliği ya da ışığa dayanamamayla birlikte uyku hâli var mı?', 3, 'Baş ağrısıyla ateş ve ense sertliği'),
      e('ba_noro', 'Görme kaybı, çift görme, uyuşma veya denge kaybı eşlik ediyor mu?', 2, 'Baş ağrısına yeni nörolojik belirti eşlik ediyor'),
      e('ba_travma', 'Son günlerde başını çarptın mı?', 2, 'Kafa travmasından sonra baş ağrısı'),
      e('ba_gebe', 'Bulanık görme, el ve yüzde şişlik ya da yüksek tansiyon var mı?', 3, 'Gebelikte baş ağrısıyla uyarıcı belirti', gebeyse),
      e('ba_50', 'Bu, senin için yeni başlayan ve daha önce yaşamadığın bir ağrı mı?', 1, '50 yaşından sonra yeni başlayan baş ağrısı', yas(50)),
      bilgi('ba_sinus', 'Yüzünde dolgunluk, burun tıkanıklığı ve öne eğilince artan ağrı var mı?', { bolum: 'kbb' }),
    ],
    sor: ['Bu ağrının türü ne olabilir?', 'Görüntüleme gerekiyor mu?', 'Ayda kaç gün ağrı kesici kullanmam sorun olur?'],
    izle: ['Aniden başlayan çok şiddetli ağrı', 'Ateş ve ense sertliği', 'Görme veya konuşma bozukluğu'],
  },
  {
    id: 'bas_donmesi', ad: 'Baş dönmesi', bolum: 'kbb', alternatif: ['noroloji', 'dahiliye', 'aile'],
    desen: /\b(bas|kafa)(m|im|i|in)?\b( \w+){0,2} don|vertigo|dengem|denge kayb|goz\w* karar/,
    sorular: [
      e('bd_noro', 'Çift görme, yutma güçlüğü, yürüyememe ya da vücudunun bir yanında uyuşma var mı?', 3, 'Baş dönmesine inme düşündüren belirti eşlik ediyor'),
      e('bd_bayil', 'Bayıldın mı ya da göğüs ağrısı, çarpıntı oldu mu?', 2, 'Baş dönmesiyle bayılma, göğüs ağrısı veya çarpıntı', { bolum: 'kardiyoloji' }),
      e('bd_bas', 'Yakında başını çarptın mı?', 2, 'Kafa travmasından sonra baş dönmesi'),
      bilgi('bd_yatak', 'Yatakta dönünce veya başını çevirince oda dönüyor gibi mi oluyor?', { bolum: 'kbb' }),
      e('bd_kulak', 'Kulak çınlaması, dolgunluk ya da yeni işitme kaybı var mı?', 1, 'Baş dönmesiyle kulak belirtisi', { bolum: 'kbb' }),
      bilgi('bd_ayaga', 'Daha çok ayağa kalkınca gözün mü kararıyor?', { bolum: 'dahiliye' }),
    ],
    sor: ['Bu kulaktan mı, tansiyondan mı kaynaklanıyor?', 'Kan sayımı ve tansiyon takibi gerekiyor mu?', 'Araç kullanabilir miyim?'],
    izle: ['Çift görme veya konuşma bozukluğu', 'Yürüyememe', 'Bayılma'],
  },
  {
    id: 'uyusma', ad: 'Uyuşma, güçsüzlük, titreme, unutkanlık', bolum: 'noroloji', alternatif: ['ftr', 'dahiliye', 'aile'],
    desen: /uyus|karincalan|unutkan|(el|kol)\w* titr|(kol|bacag|bacak|el|ayag|ayak)\w*( \w+){0,2} (gucsuz|tutmuyor|hissetm)/,
    sorular: [
      e('uy_ani', 'Aniden mi başladı ve vücudunun tek yanında mı?', 3, 'Vücudun bir yanında ani uyuşma veya güçsüzlük'),
      e('uy_ilerle', 'Ayaklardan yukarı doğru saatler, günler içinde ilerliyor mu?', 2, 'Hızla yukarı ilerleyen uyuşma veya güçsüzlük'),
      e('uy_idrar', 'İdrar veya dışkını tutamama ya da kasık bölgesinde uyuşma var mı?', 2, 'Uyuşmayla birlikte idrar veya dışkı kontrolü sorunu'),
      bilgi('uy_gece', 'Ellerin daha çok gece mi uyuşuyor?', { bolum: 'ftr' }),
      bilgi('uy_bel', 'Bel veya boyun ağrısıyla birlikte mi?', { bolum: 'ftr' }),
    ],
    sor: ['Sinir ölçümü (EMG) gerekiyor mu?', 'B12 ve şeker tahlili yapılmalı mı?', 'Hangi hareketlerden kaçınmalıyım?'],
    izle: ['Aniden güç kaybı', 'Yüzde kayma, konuşma bozukluğu', 'İdrar kaçırma'],
  },
  {
    id: 'karin', ad: 'Karın ağrısı', bolum: 'dahiliye', alternatif: ['cerrahi', 'aile'], taban: 0,
    desen: r('(karn|karin|kasi[kg]|gobe[kg])\\w*( \\w+){0,3} (AGRI|kotu|sis)|siskin'),
    sorular: [
      e('ka_sert', 'Karnın tahta gibi sert mi ya da dokunulamayacak kadar ağrılı mı?', 3, 'Sertleşmiş, çok ağrılı karın'),
      e('ka_sagalt', 'Ağrı sağ alt tarafa yerleşti mi, yürürken veya zıplarken artıyor mu?', 2, 'Sağ alt karında hareketle artan ağrı', { bolum: 'cerrahi' }),
      e('ka_kanama', 'Kusmukta kan ya da siyah, katran gibi dışkı var mı?', 3, 'Sindirim sistemi kanaması belirtisi'),
      e('ka_gaz', 'Sürekli kusma ile birlikte gaz ve dışkı çıkaramama var mı?', 2, 'Kusma, gaz ve dışkı çıkaramama', { bolum: 'cerrahi' }),
      e('ka_ates', '38 derecenin üstünde ateş ya da gözlerinde sararma var mı?', 2, 'Karın ağrısıyla ateş veya sarılık'),
      e('ka_gebe', 'Gebelikte karın ağrısı ya da kanama yaşıyor musun?', 2, 'Gebelikte karın ağrısı', { ...gebeyse, bolum: 'kadin' }),
      bilgi('ka_yemek', 'Yağlı yemekten sonra sağ üst tarafta mı oluyor?', { bolum: 'cerrahi' }),
    ],
    sor: ['Ultrason veya kan tahlili gerekiyor mu?', 'Apandisit veya safra kesesi olabilir mi?', 'Ne yemeli, neyden kaçınmalıyım?'],
    izle: ['Ağrının giderek artması', 'Ateş', 'Kanlı kusma veya siyah dışkı'],
  },
  {
    id: 'mide', ad: 'Mide yanması, hazımsızlık', bolum: 'dahiliye', alternatif: ['aile', 'cerrahi'],
    desen: r('\\bmide\\w*( \\w+){0,2} (yan|eksi|AGRI|sis|kazin)|reflu|hazimsiz|gastrit|ulser'),
    sorular: [
      e('mi_efor', 'Yanma hareket edince mi geliyor, terleme veya kola yayılma oluyor mu?', 3, 'Mide yanması gibi hissedilen, kalp kaynaklı olabilecek belirti'),
      e('mi_kan', 'Kan kustun mu ya da dışkın siyah, katran gibi mi?', 3, 'Sindirim sistemi kanaması belirtisi'),
      e('mi_yut', 'Yutarken takılma, istemeden kilo kaybı ya da sürekli kusma var mı?', 1, 'Yutma güçlüğü, kilo kaybı veya sürekli kusma'),
      e('mi_55', 'Bu şikâyet son aylarda yeni mi başladı?', 1, '55 yaşından sonra yeni başlayan mide şikâyeti', yas(55)),
      bilgi('mi_ilac', 'Sık sık ağrı kesici kullanıyor musun?'),
    ],
    sor: ['Endoskopi gerekiyor mu?', 'Helikobakter testi yapılmalı mı?', 'Kullandığım ilaçlar mideme zarar veriyor olabilir mi?'],
    izle: ['Siyah dışkı veya kan kusma', 'Yutma güçlüğü', 'Göğse yayılan baskı'],
  },
  {
    id: 'ishal_kusma', ad: 'İshal, kusma', bolum: 'aile', alternatif: ['dahiliye', 'enfeksiyon'],
    desen: /ishal|kus(uyor|tum|ma|acak)|mide\w* bulan|bulanti/,
    sorular: [
      e('ik_kan', 'Kusmukta veya dışkıda kan var mı?', 2, 'Kanlı kusma veya dışkı'),
      e('ik_susuz', 'Ağızdan sıvı alamıyor musun ya da 8 saattir çok az mı idrara çıktın?', 2, 'Sıvı kaybı belirtisi'),
      e('ik_ates', '38,5 derecenin üstünde ateşin var mı?', 1, 'İshal veya kusmayla yüksek ateş', { bolum: 'enfeksiyon' }),
      e('ik_65', 'Bir günden uzun sürdü mü?', 1, '65 yaş üstünde bir günü geçen ishal veya kusma', yas(65)),
      bilgi('ik_gebelik', 'Âdetin gecikti mi?', { kosul: (p) => p.cinsiyet === 'kadin' && p.yas < 55 && p.gebe !== 'evet', kosulAd: '55 yaş altı kadın, gebe değilse', bolum: 'kadin' }),
    ],
    sor: ['Dışkı tahlili gerekiyor mu?', 'Sıvı kaybım var mı?', 'Düzenli ilaçlarıma devam edeyim mi?'],
    izle: ['Sıvı alamama', 'Kan görülmesi', 'Uyku hâli veya bayılacak gibi olma'],
  },
  {
    id: 'makat', ad: 'Makatta ağrı, dışkıda kan, kabızlık', bolum: 'cerrahi', alternatif: ['dahiliye', 'aile'],
    desen: /makat|hemoroid|basur|kabiz|(diski|kaka|tuvalet)\w*( \w+){0,2} kan/,
    sorular: [
      e('mk_cok', 'Kanama fazla mı, pıhtılı mı ya da başın dönüyor mu?', 3, 'Fazla miktarda makattan kanama'),
      e('mk_siyah', 'Dışkın siyah, katran gibi mi?', 2, 'Siyah dışkı'),
      e('mk_ates', 'Makat çevresinde şişlikle birlikte ateşin var mı?', 2, 'Makat çevresinde şişlik ve ateş'),
      e('mk_kilo', 'Dışkılama düzenin haftalardır değişti mi ya da istemeden kilo verdin mi?', 1, 'Dışkılama düzeninde kalıcı değişiklik veya kilo kaybı'),
      e('mk_kan', 'Dışkıda veya kâğıtta kan görüyor musun?', 1, 'Dışkıda veya kâğıtta kan'),
    ],
    sor: ['Kolonoskopi gerekiyor mu?', 'Bu hemoroit mi, çatlak mı?', 'Kan sayımı yapılmalı mı?'],
    izle: ['Kanamanın artması', 'Siyah dışkı', 'Baş dönmesi'],
  },
  {
    id: 'idrar', ad: 'İdrarda yanma, sık idrara çıkma', bolum: 'uroloji', alternatif: ['aile', 'dahiliye'],
    desen: /idrar|\bcis\w*( \w+){0,2} (yan|yap)|iserken|bobrek|sistit|prostat/,
    sorular: [
      e('id_ates', 'Ateş, titreme ya da böğür ağrısı var mı?', 2, 'İdrar şikâyetiyle ateş, titreme veya böğür ağrısı'),
      e('id_yapam', 'Saatlerdir idrarını hiç yapamıyor musun?', 2, 'İdrar yapamama'),
      e('id_kan', 'İdrarda gözle görülür kan var mı?', 1, 'İdrarda kan'),
      e('id_gebe', 'Yanma veya sık idrara çıkma son günlerde mi başladı?', 1, 'Gebelikte idrar şikâyeti', { ...gebeyse, bolum: 'kadin' }),
      bilgi('id_susama', 'Çok su içme ve kilo kaybı da var mı?', { bolum: 'dahiliye' }),
      bilgi('id_akinti', 'Cinsel organda akıntı veya yara var mı?', { bolum: 'cildiye' }),
    ],
    sor: ['İdrar tahlili ve kültürü gerekiyor mu?', 'Şeker tahlili yapılmalı mı?', 'Tekrarlamaması için ne yapabilirim?'],
    izle: ['Ateş ve titreme', 'Böğür ağrısı', 'İdrar yapamama'],
  },
  {
    id: 'kadin', ad: 'Âdet, gebelik, vajinal şikâyet', bolum: 'kadin', alternatif: ['aile'],
    desen: /\badet|regl|(hamile|gebe)\w*|vajin|rahim|menopoz|yumurtalik/,
    sorular: [
      e('kd_cok', 'Saatte bir pedi dolduracak kadar kanaman var mı?', 2, 'Çok yoğun vajinal kanama'),
      e('kd_gebe', 'Kanaman veya şiddetli kasık ağrın var mı?', 3, 'Gebelikte kanama veya şiddetli kasık ağrısı', gebeyse),
      e('kd_ates', 'Ateşle birlikte kasık ağrısı veya kötü kokulu akıntı var mı?', 2, 'Ateşle birlikte kasık ağrısı veya akıntı'),
      e('kd_menopoz', 'Menopozdan sonra yeniden kanama oldu mu?', 1, 'Menopoz sonrası kanama', yas(45)),
      bilgi('kd_gecik', 'Âdetin beklediğinden bir haftadan fazla gecikti mi?'),
    ],
    sor: ['Gebelik testi veya ultrason gerekiyor mu?', 'Hormon tahlili yapılmalı mı?', 'Smear taramam güncel mi?'],
    izle: ['Yoğun kanama', 'Bayılacak gibi olma', 'Ateşle birlikte kasık ağrısı'],
  },
  {
    id: 'bel', ad: 'Bel, sırt, boyun ağrısı', bolum: 'ftr', alternatif: ['ortopedi', 'noroloji', 'aile'],
    desen: r('\\b(bel(im|i|imde|den)?|sirt\\w*|boyn\\w*|boyun|ense\\w*)( \\w+){0,3} (AGRI|tutul)|\\bfiti[kg]|siyatik'),
    sorular: [
      e('bl_idrar', 'İdrar veya dışkını tutamama ya da kasıkta uyuşma başladı mı?', 3, 'Bel ağrısıyla idrar, dışkı kontrolü kaybı veya kasıkta uyuşma'),
      e('bl_guc', 'Bacağında veya kolunda güç kaybı var mı, ayağın takılıyor mu?', 2, 'Bel veya boyun ağrısıyla güç kaybı', { bolum: 'noroloji' }),
      e('bl_travma', 'Düşme veya kazadan sonra mı başladı?', 2, 'Travma sonrası omurga ağrısı', { bolum: 'ortopedi' }),
      e('bl_ates', 'Ateş, istemeden kilo kaybı ya da geçirilmiş kanser var mı?', 1, 'Bel ağrısıyla ateş, kilo kaybı veya kanser öyküsü', { bolum: 'dahiliye' }),
      e('bl_yirt', 'Ağrı aniden, yırtılır gibi mi başladı?', 3, 'Ani, yırtılır gibi sırt veya bel ağrısı'),
      bilgi('bl_sabah', 'Sabahları yarım saatten uzun tutukluk olup hareketle açılıyor mu?', { bolum: 'ftr' }),
    ],
    sor: ['MR gerekiyor mu?', 'Fizik tedavi uygun mu?', 'Hangi hareketleri yapmalı, hangilerinden kaçınmalıyım?'],
    izle: ['Bacakta güç kaybı', 'İdrar kaçırma veya yapamama', 'Kasıkta uyuşma'],
  },
  {
    id: 'eklem', ad: 'Eklem, kas ağrısı, burkulma', bolum: 'ortopedi', alternatif: ['ftr', 'dahiliye', 'aile'],
    desen: r('(diz|omuz|omz|kol|dirse|bile[kg]|kalca|parma[kg]|topu[kg]|eklem|kas)\\w*( \\w+){0,3} (AGRI|sis|burk)|burk(tum|uldu)|romatizma|(bacag|baldir)\\w*( \\w+){0,3} AGRI'),
    sorular: [
      e('ek_sekil', 'Kaza sonrası şekil bozukluğu var mı ya da üstüne hiç basamıyor musun?', 2, 'Kırık veya çıkık ihtimali', { bolum: 'ortopedi' }),
      e('ek_sicak', 'Tek bir eklem aniden kızarıp şişti ve ateşin var mı?', 2, 'Ateşle birlikte şiş, kızarık eklem'),
      e('ek_soguk', 'Kolunun veya bacağının ucu soğuk, soluk ya da hissiz mi?', 3, 'Kol veya bacakta dolaşım bozukluğu belirtisi'),
      bilgi('ek_cok', 'Birden çok eklemde şişlik ve uzun süren sabah tutukluğu var mı?', { bolum: 'dahiliye' }),
      bilgi('ek_travma', 'Spor veya zorlanma sonrası mı başladı?', { bolum: 'ortopedi' }),
    ],
    sor: ['Film veya MR gerekiyor mu?', 'Romatizma tahlili yapılmalı mı?', 'Ne zaman spora dönebilirim?'],
    izle: ['Üstüne basamama', 'Ateşle birlikte kızarıklık', 'Parmaklarda soğuma, morarma'],
  },
  {
    id: 'bacak', ad: 'Bacakta şişlik', bolum: 'dahiliye', alternatif: ['kardiyoloji', 'aile'], taban: 1,
    desen: /(bacak|bacag|baldir|ayak|ayag)\w*( \w+){0,2} (sis|mor)|varis/,
    sorular: [
      e('bc_nefes', 'Nefes darlığı veya göğüs ağrısı da var mı?', 3, 'Bacak şişliğiyle nefes darlığı veya göğüs ağrısı'),
      e('bc_tek', 'Şişlik tek bacakta mı, baldırın ağrılı veya sıcak mı?', 2, 'Tek bacakta ağrılı şişlik'),
      e('bc_ates', 'Kızarıklık yayılıyor ve ateşin var mı?', 2, 'Yayılan kızarıklık ve ateş'),
      bilgi('bc_iki', 'Şişlik iki bacakta ve akşamları mı artıyor?', { bolum: 'kardiyoloji' }),
    ],
    sor: ['Damar ultrasonu gerekiyor mu?', 'Kalp ve böbrek tahlillerim yapılmalı mı?', 'Varis çorabı uygun mu?'],
    izle: ['Nefes darlığı', 'Şişliğin hızla artması', 'Göğüs ağrısı'],
  },
  {
    id: 'cilt', ad: 'Döküntü, kaşıntı, ben', bolum: 'cildiye', alternatif: ['aile'],
    desen: /dokuntu|kasin(ti|iyor)|kizarik|sivilce|egzama|\bben(im|ler)?\w*( \w+){0,2} (buyu|kan|renk)|\bcil(t|d)|kurdesen|mantar|sac\w* dokul/,
    sorular: [
      e('cl_nefes', 'Döküntüyle birlikte nefes darlığı, dudak veya dil şişmesi var mı?', 3, 'Ciddi alerjik tepki belirtisi'),
      e('cl_mor', 'Bastırınca solmayan mor, kırmızı noktalar ve ateş var mı?', 3, 'Ateşle birlikte bastırınca solmayan döküntü'),
      e('cl_soyul', 'Cildin su toplayıp soyuluyor mu, ağzında veya gözünde yara var mı?', 2, 'Yaygın soyulma veya ağız, göz yaraları'),
      e('cl_yayil', 'Sıcak, ağrılı bir kızarıklık hızla yayılıyor mu?', 2, 'Hızla yayılan ağrılı kızarıklık'),
      e('cl_ben', 'Bir ben büyüyor, renk değiştiriyor veya kanıyor mu?', 1, 'Değişen veya kanayan ben'),
      bilgi('cl_ilac', 'Yeni bir ilaç, kozmetik ya da deterjan kullandın mı?'),
    ],
    sor: ['Bulaşıcı mı?', 'Alerji testi gerekiyor mu?', 'Benlerimin haritalanması gerekir mi?'],
    izle: ['Dudak, dil şişmesi veya nefes darlığı', 'Ateş', 'Hızla yayılma'],
  },
  {
    id: 'kbb', ad: 'Boğaz, kulak, burun şikâyeti', bolum: 'kbb', alternatif: ['aile'],
    desen: r('(bogaz|kula[kg]|bademci[kg])\\w*( \\w+){0,3} (AGRI|tikan|cinl|akin|yan|duy)|burn\\w*( \\w+){0,2} (tik|ak|kan)|burun|sinuzit|geniz|nezle|grip|cinlama|ses\\w* kisil'),
    sorular: [
      e('kb_yut', 'Tükürüğünü yutamıyor musun ya da ağzını açamıyor musun?', 3, 'Yutamama veya ağız açamama'),
      e('kb_duy', 'Son üç günde bir kulağında aniden duyma kaybı oldu mu?', 2, 'Ani işitme kaybı', { bolum: 'kbb' }),
      e('kb_kan', 'Burun kanaman 20 dakika bastırmana rağmen durmuyor mu?', 2, 'Durmayan burun kanaması'),
      e('kb_kulakarka', 'Kulağının arkası şiş ve ağrılı mı ya da ateşin 39’un üstünde mi?', 2, 'Kulak arkasında şişlik veya yüksek ateş'),
      e('kb_ses', 'Ses kısıklığı veya boyunda şişlik üç haftayı geçti mi?', 1, 'Üç haftayı geçen ses kısıklığı veya boyunda şişlik', { bolum: 'kbb' }),
    ],
    sor: ['Boğaz kültürü gerekiyor mu?', 'İşitme testi yapılmalı mı?', 'Antibiyotik gerçekten gerekli mi?'],
    izle: ['Yutamama', 'Nefes darlığı', 'Ani duyma kaybı'],
  },
  {
    id: 'goz', ad: 'Göz şikâyeti', bolum: 'goz', alternatif: ['aile'],
    desen: r('\\bgoz(um|umde|umun|lerim|lerimde|un|de)?\\b( \\w+){0,3} (AGRI|kizar|kasin|yan|bulan|gorm|sulan|sis|cap)|bulanik gor|goremi|gormem|arpacik|isik cak'),
    sorular: [
      e('gz_kayip', 'Görmen aniden azaldı ya da kayboldu mu?', 2, 'Ani görme kaybı'),
      e('gz_kimya', 'Göze kimyasal sıçradı ya da bir şey battı mı?', 2, 'Göze kimyasal veya yabancı cisim teması'),
      e('gz_perde', 'Işık çakması, uçuşan noktalar ya da perde inmesi yeni mi başladı?', 2, 'Yeni başlayan ışık çakması veya perde inmesi'),
      e('gz_agri', 'Gözün kızarık ve şiddetli ağrıyor, ışıkların çevresinde haleler görüyor musun?', 2, 'Şiddetli ağrılı kırmızı göz'),
      e('gz_lens', 'Kontakt lens kullanıyor musun ve gözün kızardı mı?', 1, 'Lens kullanımında kırmızı göz'),
    ],
    sor: ['Göz tansiyonum ölçülmeli mi?', 'Göz dibi muayenesi gerekiyor mu?', 'Lens takmaya devam edebilir miyim?'],
    izle: ['Görmede azalma', 'Şiddetli ağrı', 'Perde inmesi'],
  },
  {
    id: 'dis', ad: 'Diş, diş eti ağrısı', bolum: 'dis', alternatif: ['aile'],
    desen: r('\\bdis(im|ler|lerim|i|imde)?\\b( \\w+){0,3} (AGRI|kir|sis|kan)|dis et|cene\\w*( \\w+)? (AGRI|sis)|\\bapse'),
    sorular: [
      e('ds_sis', 'Yüzün veya boynun şişti ve yutkunmakta zorlanıyor musun?', 3, 'Diş enfeksiyonunun yayılma belirtisi'),
      e('ds_ates', 'Yüzünde şişlik veya ateş var mı?', 2, 'Diş ağrısıyla yüzde şişlik veya ateş'),
      e('ds_travma', 'Diş darbeyle kırıldı ya da yerinden mi çıktı?', 2, 'Travmayla diş kırılması veya çıkması'),
      e('ds_kalp', 'Çene ağrısı hareketle gelip dinlenince geçiyor mu ya da göğsüne yayılıyor mu?', 3, 'Kalp kaynaklı olabilecek çene ağrısı'),
    ],
    sor: ['Kanal tedavisi mi, dolgu mu gerekiyor?', 'Film çekilmeli mi?', 'Kullandığım ilaçlar işlem için sorun olur mu?'],
    izle: ['Yüzde şişlik', 'Ateş', 'Yutma güçlüğü'],
  },
  {
    id: 'ates', ad: 'Ateş', bolum: 'aile', alternatif: ['dahiliye', 'enfeksiyon'],
    desen: /\bates(im|i|li|len\w*)?\b|titreme|usume/,
    sorular: [
      e('at_ense', 'Ense sertliği, bilinç bulanıklığı ya da solmayan mor döküntü var mı?', 3, 'Ateşle birlikte ense sertliği, bilinç bulanıklığı veya döküntü'),
      e('at_bagisik', 'Ateşin 38 veya üstünde mi ölçüldü?', 2, 'Bağışıklığı baskılanmış kişide ateş', { kosul: (p) => p.kronik.includes('bagisiklik'), kosulAd: 'Kanser tedavisi veya bağışıklığı baskılayan ilaç' }),
      e('at_39', 'Ateşin 39,5’in üstünde mi ya da ateş düşürücüyle inmiyor mu?', 2, 'Çok yüksek veya düşmeyen ateş'),
      e('at_uc', 'Üç günden uzun sürdü mü?', 1, 'Üç günü geçen ateş', { bolum: 'enfeksiyon' }),
      e('at_65', 'Ateşle birlikte halsizlik veya iştahsızlık belirgin mi?', 1, '65 yaş üstünde ateş ve halsizlik', yas(65)),
      e('at_seyahat', 'Son haftalarda kene ısırığı, yurt dışı seyahati veya hayvanla temas oldu mu?', 2, 'Kene ısırığı, seyahat veya hayvan teması sonrası ateş', { bolum: 'enfeksiyon' }),
    ],
    sor: ['Kan ve idrar tahlili gerekiyor mu?', 'Ateşin kaynağı ne olabilir?', 'Ne zaman tekrar gelmeliyim?'],
    izle: ['Uyku hâli, bilinç bulanıklığı', 'Mor döküntü', 'Nefes darlığı'],
  },
  {
    id: 'halsizlik', ad: 'Halsizlik, yorgunluk', bolum: 'dahiliye', alternatif: ['aile', 'psikiyatri'],
    desen: /halsiz|yorgun|bitkin|enerjim yok|kilo (ver|kayb|al)|kansizlik|tiroi|guatr/,
    sorular: [
      e('hl_nefes', 'Nefes darlığı, göğüs ağrısı veya bayılma eşlik ediyor mu?', 2, 'Halsizliğe nefes darlığı, göğüs ağrısı veya bayılma eşlik ediyor'),
      e('hl_seker', 'Çok susama, sık idrara çıkma ve hızlı kilo kaybı var mı?', 1, 'Yüksek şeker belirtileri', { bolum: 'dahiliye' }),
      e('hl_kilo', 'İstemeden kilo verdin mi ya da gece terliyor musun?', 1, 'İstemsiz kilo kaybı veya gece terlemesi', { bolum: 'dahiliye' }),
      e('hl_kan', 'Siyah dışkı ya da alışılmadık kanama var mı?', 2, 'Halsizlikle birlikte kanama belirtisi'),
      bilgi('hl_ruh', 'İki haftadır çoğu gün mutsuz ya da isteksiz misin?', { bolum: 'psikiyatri' }),
    ],
    sor: ['Kan sayımı, demir, B12, tiroit ve şeker bakılmalı mı?', 'Uykumla ilgili olabilir mi?', 'İlaçlarım yorgunluk yapıyor olabilir mi?'],
    izle: ['Nefes darlığı', 'Bayılma', 'Hızlı kilo kaybı'],
  },
  {
    id: 'ruh', ad: 'Kaygı, mutsuzluk, uykusuzluk', bolum: 'psikiyatri', alternatif: ['aile'],
    desen: /kaygi|anksiyete|panik|depres|mutsuz|uyuyam|uykusuz|stres|bunal|agliyorum|takinti/,
    sorular: [
      e('rh_zarar', 'Kendine zarar vermeyi ya da yaşamına son vermeyi düşündüğün oluyor mu?', 3, 'Kendine zarar verme düşüncesi'),
      e('rh_gercek', 'Başkalarının duymadığı sesler duyma ya da takip edildiğini hissetme oluyor mu?', 2, 'Gerçeklik algısında değişme'),
      e('rh_islev', 'İşe, okula gitmekte ya da kendine bakmakta zorlanıyor musun?', 1, 'Günlük yaşamı sürdürmekte zorlanma'),
      e('rh_dogum', 'Son bir yılda doğum yaptın mı?', 1, 'Doğum sonrası dönemde ruhsal belirti', { kosul: (p) => p.cinsiyet === 'kadin' && p.yas < 55, kosulAd: '55 yaş altı kadın' }),
      bilgi('rh_fizik', 'Çarpıntı, titreme veya kilo değişimi de var mı?'),
    ],
    sor: ['İlaç mı, terapi mi, ikisi birden mi uygun?', 'Tiroit tahlili yapılmalı mı?', 'Düzelme ne kadar sürer?'],
    izle: ['Kendine zarar verme düşüncesi (hemen 112)', 'Günlerce uyuyamama', 'Yemek yiyememe'],
  },
  {
    id: 'meme', ad: 'Memede kitle, ağrı, akıntı', bolum: 'cerrahi', alternatif: ['kadin', 'aile'], taban: 1,
    desen: /\bmeme(m|mde|de|si|sinde|ler|lerim|lerimde)?\b/,
    sorular: [
      e('mm_ates', 'Memende kızarıklık, sıcaklık ve ateş var mı?', 2, 'Memede kızarıklık ve ateş'),
      e('mm_kitle', 'Elinle fark ettiğin sert bir kitle ya da ciltte çekinti var mı?', 1, 'Memede kitle veya ciltte çekinti'),
      e('mm_kan', 'Meme başından kanlı akıntı geliyor mu?', 1, 'Meme başından kanlı akıntı'),
      bilgi('mm_aile', 'Annende, kardeşinde meme veya yumurtalık kanseri var mı?'),
    ],
    sor: ['Meme ultrasonu veya mamografi gerekiyor mu?', 'Takip aralığım ne olmalı?', 'Aile öyküm riskimi artırıyor mu?'],
    izle: ['Kitlenin büyümesi', 'Kanlı akıntı', 'Kızarıklık ve ateş'],
  },
  {
    id: 'testis', ad: 'Testiste ağrı, şişlik', bolum: 'uroloji', alternatif: ['aile'], taban: 1,
    desen: /testis|yumurtalarim|hayalar|torbalarim/,
    sorular: [
      e('ts_ani', 'Ağrı son 24 saatte aniden mi başladı?', 2, 'Aniden başlayan testis ağrısı. Saatler önemlidir'),
      e('ts_ates', 'Ateş veya idrarda yanma var mı?', 2, 'Testis ağrısıyla ateş veya idrarda yanma'),
      e('ts_kitle', 'Ağrısız, sert bir şişlik fark ettin mi?', 1, 'Testiste ağrısız sertlik'),
    ],
    sor: ['Ultrason gerekiyor mu?', 'Enfeksiyon tahlili yapılmalı mı?', 'Kendi kendimi nasıl kontrol etmeliyim?'],
    izle: ['Aniden artan ağrı', 'Bulantı, kusma', 'Ateş'],
  },
  {
    id: 'tansiyon', ad: 'Tansiyon veya şeker yüksekliği', bolum: 'dahiliye', alternatif: ['aile', 'kardiyoloji'],
    desen: /tansiyon|\bseker(im|i)?\b( \w+){0,2} (yuks|cik|dus)|hipertansiyon|diyabet/,
    sorular: [
      e('tn_belirti', 'Şiddetli baş ağrısı, göğüs ağrısı, görme bozukluğu veya bilinç bulanıklığı var mı?', 3, 'Yüksek tansiyon veya şekerle birlikte ciddi belirti'),
      e('tn_180', 'Dinlenip yeniden ölçtüğünde büyük tansiyon 180, küçük 120 veya üstünde mi?', 2, 'Tekrar ölçümde çok yüksek tansiyon'),
      e('tn_seker', 'Şekerin 300’ün üstünde ya da 70’in altında mı ölçüldü?', 2, 'Çok yüksek veya düşük şeker ölçümü', { bolum: 'dahiliye' }),
      e('tn_gebe', 'Tansiyonun 140’a 90 veya üstünde mi ölçüldü?', 2, 'Gebelikte yüksek tansiyon', { ...gebeyse, bolum: 'kadin' }),
      bilgi('tn_ilac', 'Bunun için düzenli ilaç kullanıyor musun?'),
    ],
    sor: ['Evde ölçümü nasıl ve ne sıklıkla yapmalıyım?', 'İlacımın dozu uygun mu?', 'Böbrek ve göz kontrolü gerekiyor mu?'],
    izle: ['Göğüs ağrısı', 'Görme veya konuşma bozukluğu', 'Bilinç bulanıklığı'],
  },
  {
    id: 'yara', ad: 'Kesik, yanık, ısırık', bolum: 'aile', alternatif: ['cerrahi'], taban: 1,
    desen: /kesildi|kestim|\byan(ik|di|digim)|haslan|isir|sokt[u]|\byara(m|landi|landim)?\b/,
    sorular: [
      e('yr_kan', 'On dakika bastırmana rağmen kanıyor mu?', 3, 'Bastırmakla durmayan kanama'),
      e('yr_derin', 'Yara derin mi, kenarları açık mı ya da parmağını oynatamıyor musun?', 2, 'Derin yara veya hareket kaybı'),
      e('yr_isirik', 'Hayvan ısırdı veya tırmaladı mı?', 2, 'Hayvan ısırığı. Kuduz aşısı gerekebilir'),
      e('yr_yanik', 'Yanık avuç içinden büyük mü ya da yüz, el veya cinsel bölgede mi?', 2, 'Büyük ya da hassas bölgede yanık'),
      e('yr_iltihap', 'Kızarıklık yayılıyor, iltihap akıyor veya ateşin var mı?', 2, 'Yarada enfeksiyon belirtisi'),
    ],
    sor: ['Tetanos aşısı gerekiyor mu?', 'Dikiş veya pansuman gerekiyor mu?', 'Ne zaman kontrole gelmeliyim?'],
    izle: ['Yayılan kızarıklık', 'Ateş', 'Yeniden kanama'],
  },
];

// Her şikâyette sorulur.
export const ORTAK_SORULAR = [
  { id: 'o_sure', metin: 'Ne zaman başladı?', tip: 'secim', ozet: 'Süre', secenekler: [{ id: 'bugun', ad: 'Bugün' }, { id: 'gunler', ad: 'Birkaç gündür' }, { id: 'haftalar', ad: '1-3 haftadır' }, { id: 'uzun', ad: 'Üç haftadan uzun' }] },
  { id: 'o_siddet', metin: 'Seni ne kadar zorluyor?', tip: 'secim', ozet: 'Şiddet', secenekler: [{ id: 'hafif', ad: 'Hafif, günlük işimi etkilemiyor' }, { id: 'orta', ad: 'Orta, işimi zorlaştırıyor' }, { id: 'agir', ad: 'Şiddetli, işimi yapamıyorum', seviye: 1, neden: 'Günlük işi engelleyecek kadar şiddetli şikâyet' }] },
  e('o_kotu', 'Son bir günde belirgin şekilde kötüleşti mi?', 1, 'Son bir günde kötüleşme'),
];
