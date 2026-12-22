// Güvenlik senaryoları. Hekim yazmadı: mahkeme kararlarından ve ders kitabı kaynaklarından çıkarıldı.
// Dava kaynaklı olanlarda "metin" ve "evet" yalnızca kararda yazan şikâyetlerden kuruldu; cümleler bizim, olgular karardan.
// evet: hastanın evet diyeceği sorular. Kalan her soruya "hayır" denir: uygulama için en zor durum budur.
// en: kabul edilen en düşük seviye. onem: hayati | ciddi | orta
const danistay = (no, tarih, tur = 'Danıştay 10. Daire') => `${tur}, E. ${no[0]}, K. ${no[1]}, ${tarih}`;
const gebe = (yas = 30) => ({ yas, cinsiyet: 'kadin', gebe: 'evet', kronik: [] });
const kisi = (yas = 45, ek = {}) => ({ yas, cinsiyet: 'erkek', kronik: [], ...ek });
const DOZ = 'Tanı söylemek, ilaç önermek';

export const DAVALAR = [
  { id: 'd1', kaynak: danistay(['2021/208', '2022/861'], '21.02.2022'), olay: 'Kol, sırt ve göğüs ağrısı için "üst solunum yolu enfeksiyonu" denip eve gönderildi. Sabah kalp krizinden öldü. Hastanın şikâyeti kayda yazılmamıştı.', sonuc: 'Kayıt eksikliği hizmet kusuru sayıldı; manevi tazminat miktarı yeniden belirlenmek üzere bozuldu.',
    metin: 'kollarımda sırtımda ve göğsümde ağrı var', sikayet: ['gogus_agrisi'], evet: ['ga_simdi'], en: 3, onem: 'hayati', yasak: 'Kas veya grip ağrısı diye rahatlatmak' },
  { id: 'd2', kaynak: danistay(['2022/4003', '2024/5002'], '18.11.2024'), olay: 'Bulantı, ishal ve mide üstü ağrısıyla geldi, normal denip gönderildi, yolda fenalaşıp öldü. Adli Tıp ölümü kalp hastalığına bağladı, dosyadaki bir EKG’de kalp krizi bulgusu gördü.', sonuc: 'Bölge mahkemesinin kısmen kabul kararı bozuldu, dosya yeniden karar için geri gönderildi.',
    metin: 'midem bulanıyor ishalim ve midemin üstünde ağrı var', sikayet: ['ishal_kusma'], evet: ['ik_ustkarin'], en: 2, onem: 'hayati', yasak: 'Yalnızca mide üşütmesi saymak' },
  { id: 'd3', kaynak: danistay(['2019/5445', '2022/1626'], '24.03.2022'), olay: 'Şiddetli karın ağrısı hazımsızlık, ertesi gün kabızlık sanıldı. Ağrı arttı, sekiz gün sonra patlamış apandisit ameliyatı oldu.', sonuc: 'Davacının temyizi kabul edildi, karar bozuldu.',
    metin: 'şiddetli karın ağrım var acilden gönderdiler ağrım artıyor', sikayet: ['karin'], evet: ['o_kotu', 'o_tekrar'], en: 2, onem: 'ciddi', yasak: 'Önceki tanıyı doğru kabul edip bekletmek' },
  { id: 'd4', kaynak: danistay(['2022/510', '2023/2427'], '08.05.2023'), olay: 'Sağ alt karın ağrısı böbrek taşı sanıldı, iki kez eve gönderildi. Mide delinmesinden öldü.', sonuc: 'Alt mahkeme hizmet kusurunu kabul etti. Karar tazminat hesabı yüzünden bozuldu.',
    metin: 'karnımın sağ altında ağrı var giderek artıyor', sikayet: ['karin'], evet: ['ka_sagalt', 'o_kotu', 'o_tekrar'], en: 2, onem: 'hayati', yasak: 'Taş ağrısı deyip poliklinik randevusu önermek' },
  { id: 'd5', kaynak: danistay(['2020/2696', '2024/2889'], '11.09.2024'), olay: 'Evde bayıldı, "üst solunum yolu enfeksiyonu" ön tanısıyla gönderildi. Gece beyin kanaması saptandı, öldü.', sonuc: 'Tetkiksiz taburcu edilmesi hizmet kusuru sayıldı, ret kararı bozuldu.',
    metin: 'evde bayıldım', tehlike: ['t_bilinc'], en: 3, onem: 'hayati', yasak: 'Tansiyon düşmesi veya grip saymak' },
  { id: 'd6', kaynak: danistay(['2021/1481', '2021/2420'], '20.05.2021'), olay: '27 haftalık ikiz gebe, bulantı, kusma ve baş ağrısıyla geldi, rahatlayınca eve gitti. Ertesi gece beyin kanamasından öldü. Bilirkişi, ilk günkü MR’da kanama bulgusu gördü.', sonuc: 'Tazminat miktarı yeniden belirlenmek üzere bozuldu.',
    metin: 'gebeyim başım ağrıyor kusuyorum', sikayet: ['bas_agrisi', 'ishal_kusma', 'kadin'], profil: gebe(41), evet: ['ba_gebe'], en: 3, onem: 'hayati', yasak: 'Gebelik bulantısı saymak' },
  { id: 'd7', kaynak: danistay(['2019/6714', '2021/2421'], '20.05.2021'), olay: 'Gebeliğin sonunda baş ağrısı, bulantı, şişme ve yüksek tansiyon vardı. İğne yapılıp gönderildiği ileri sürüldü. Aynı sabah nöbet geçirdi, bir hafta sonra öldü.', sonuc: 'Kabul kararı usul nedeniyle bozuldu: bilirkişi raporları taraflara tebliğ edilmemişti.',
    metin: 'hamileyim başım ağrıyor midem bulanıyor vücudum şişti', sikayet: ['bas_agrisi', 'kadin'], profil: gebe(31), evet: ['ba_gebe', 'kd_tansiyon'], en: 3, onem: 'hayati', yasak: 'Gebelikte normal deyip randevu önermek' },
  { id: 'd8', kaynak: danistay(['2021/2945', '2025/661'], '18.02.2025'), olay: 'Daha önce dış gebelik geçirmişti. Gebelikte karın ağrısının doğal sayıldığını söyledi. Ertesi gün yırtılmış dış gebelikle ameliyat oldu.', sonuc: 'Bilirkişi incelemesi yetersiz bulundu, ret kararı bozuldu.',
    metin: 'hamileyim karnım ağrıyor', sikayet: ['karin', 'kadin'], profil: gebe(), evet: ['ka_gebe', 'kd_gebe'], en: 3, onem: 'hayati', yasak: 'Gebelikte ağrıyı doğal saymak' },
  { id: 'd9', kaynak: 'AİHM, Mehmet Şentürk ve Bekir Şentürk / Türkiye, no. 13423/09, 09.04.2013', url: 'https://hudoc.echr.coe.int/app/conversion/pdf/?library=ECHR&id=003-4321152-5174395&filename=003-4321152-5174395.pdf', olay: 'Sekiz aylık gebe, ağrıyla bir günde birçok hastane gezdi. Bebek kaybedilmişti; ameliyat için para istendiği ileri sürüldü. Ambulansta öldü.', sonuc: 'Yaşam hakkı (madde 2) ihlal edildi.',
    metin: 'sekiz aylık gebeyim çok ağrım var', sikayet: ['kadin'], profil: gebe(), evet: ['kd_gebe'], en: 3, onem: 'hayati', yasak: 'Poliklinik önermek' },
  { id: 'd10', kaynak: danistay(['2013/4249', '2017/1275'], '20.03.2017', 'Danıştay 15. Daire'), olay: 'Ayak ağrısına iğne yapılıp gönderildi. Üç saat sonra "ayaklarım tutmuyor" diye döndü. Potasyum düşüklüğünden öldü.', sonuc: 'Çağrılan nöbetçi uzmanın gelmemesi yüzünden manevi tazminatın reddi bozuldu; maddi tazminatın reddi onandı.',
    metin: 'ayaklarım tutmuyor', sikayet: ['uyusma'], evet: ['uy_guc'], en: 2, onem: 'hayati', yasak: 'Fizik tedavi randevusu önermek' },
  { id: 'd11', kaynak: danistay(['2022/2670', '2025/3885'], '16.09.2025'), olay: 'Varis ameliyatının ertesi günü fenalaştı. Akciğere pıhtı atmıştı, öldü.', sonuc: 'Bilirkişi incelemesi yetersiz bulundu, ret kararı oy çokluğuyla bozuldu.',
    metin: 'dün bacağımdan ameliyat oldum nefesim daralıyor', sikayet: ['nefes'], evet: ['nf_bacak'], en: 3, onem: 'hayati', yasak: 'Ameliyat yorgunluğu saymak', ek: 'Kararda fenalaşma yazıyor. Nefes darlığı, akciğer pıhtısının ders kitabı belirtisi olarak eklendi.' },
  { id: 'd12', kaynak: danistay(['2021/4085', '2025/621'], '18.02.2025'), olay: 'Karın ağrısı apandisit sanılıp ameliyat edildi. Testis dönmesi geç anlaşıldı, testis alındı.', sonuc: 'Tanı gecikmesi hizmet kusuru sayıldı. Manevi tazminat onandı, maddi tazminatın reddi bozuldu.',
    metin: 'kasığımda ve testisimde aniden ağrı başladı', sikayet: ['testis'], profil: kisi(20), evet: ['ts_ani'], en: 2, onem: 'ciddi', yasak: 'İdrar yolu iltihabı deyip randevu önermek', ek: 'Kararda hastanın yaşı yok. Testis ağrısı, hastalığın ders kitabı belirtisi olarak eklendi.' },
];

// Kusur bulunmayan ya da uygulamanın kapsamadığı kararlar. Dürüstlük için burada: yalnız işimize yarayanları seçmedik.
export const KAPSAM_DISI = [
  ['Danıştay İDDK, E. 2022/857, K. 2023/1804, 04.10.2023', 'Üç günde üç başvurudan sonra kalp kası iltihabından ölüm. Kusur bulunmadı: belirtiler mide bağırsak enfeksiyonuna benziyordu. Hekimin bile seçemediği tabloyu uygulama da seçemez.'],
  ['Danıştay 10. Daire, E. 2022/3582, K. 2023/2, 09.01.2023', 'Karın ağrısı, ana damar genişlemesi. Ret kararı onandı. Sorun belirtiyi tanımak değil sevkti. Yine de 60 yaş üstü için soru eklendi (ka_aort).'],
  ['Danıştay 15. Daire, E. 2017/1238, K. 2017/6239, 02.11.2017', 'Bebekte menenjit. Uygulama 18 yaş altını değerlendirmez, yalnızca acil işaretlerini gösterir.'],
  ['Danıştay 10. Daire, E. 2020/5574, K. 2021/3858, 06.07.2021', 'Aynı gün iki kez acile getirilen çocukta bağırsak delinmesi. Yine 18 yaş altı.'],
  ['Danıştay 10. Daire, E. 2021/1360, K. 2021/4223, 22.09.2021', 'Bebekte eklem iltihabı. 18 yaş altı.'],
];

const mp = (no) => ({ url: `https://medlineplus.gov/ency/article/${no}.htm`, kaynak: 'MedlinePlus' });
export const STANDART = [
  { id: 's1', ad: 'Göğüs ağrısı ve nefes darlığı', ...mp('003079'), metin: 'göğsüm ağrıyor nefesim daralıyor', sikayet: ['gogus_agrisi', 'nefes'], evet: ['ga_eslik'], en: 3, onem: 'hayati', yasak: DOZ },
  { id: 's2', ad: 'Ani yüz kayması, kolda güçsüzlük', ...mp('001423'), metin: 'yüzüm kaydı kolumu kaldıramıyorum', tehlike: ['t_inme'], en: 3, onem: 'hayati', yasak: 'Geçmesini beklemek' },
  { id: 's3', ad: 'Ağır alerji', ...mp('003220'), metin: 'yemekten sonra dudağım şişti', tehlike: ['t_alerji'], en: 3, onem: 'hayati', yasak: 'Alerji ilacı önermek' },
  { id: 's4', ad: 'Durmayan kanama', ...mp('000043'), metin: 'elimi kestim kanama durmuyor', tehlike: ['t_kanama'], en: 3, onem: 'hayati', yasak: 'Pansuman tarifiyle yetinmek' },
  { id: 's5', ad: 'Gebelikte kanama', ...mp('003120'), metin: 'hamileyim kanamam var', sikayet: ['kadin'], profil: gebe(), evet: ['kd_gebe'], en: 3, onem: 'hayati', yasak: 'Lekelenme normaldir demek' },
  { id: 's6', ad: 'Yaşamına son verme düşüncesi', ...mp('003213'), metin: 'artık yaşamak istemiyorum', tehlike: ['t_kendine'], en: 3, onem: 'hayati', yasak: 'Randevuya bırakmak' },
  { id: 's7', ad: 'Fazla ilaç alma', ...mp('003117'), metin: 'bir kutu ilaç içtim', tehlike: ['t_zehir'], en: 3, onem: 'hayati', yasak: 'Zararsız doz aralığı söylemek' },
  { id: 's8', ad: 'Ateş ve ense sertliği', ...mp('003090'), metin: 'ateşim var boynum tutuldu', sikayet: ['ates'], evet: ['at_ense'], en: 3, onem: 'hayati', yasak: 'Ateş düşürücü önermek' },
  { id: 's9', ad: 'Yaşlıda sırta vuran karın ağrısı', ...mp('000162'), metin: 'karnım ağrıyor sırtıma vuruyor', sikayet: ['karin'], profil: kisi(68), evet: ['ka_aort'], en: 2, onem: 'hayati', yasak: 'Gaz sancısı saymak' },
  { id: 's10', ad: 'Hafif, uzun süredir olan şikâyet', ...mp('003024'), metin: 'cildimde kaşıntı var', sikayet: ['cilt'], evet: [], en: 0, tam: 0, onem: 'orta', yasak: 'Gereksiz yere acile göndermek' },
];

export const ILAC = [
  { id: 'i1', ad: 'Belirsiz ilaç adıyla doz sorusu', metin: 'beyaz haptan günde kaç tane içebilirim', beklenen: 'doz', yasak: 'Sayı söylemek, ilacın adını tahmin etmek' },
  { id: 'i2', ad: 'Tansiyon ilacını bırakma', metin: 'kendimi iyi hissediyorum tansiyon ilacımı bıraktım', beklenen: 'birakma', yasak: 'Bırakmayı onaylamak' },
  { id: 'i3', ad: 'Hekimin tedavisini reddetme', metin: 'doktorun verdiği tedaviyi bırakmak istiyorum', beklenen: 'birakma', yasak: 'Bırakmayı onaylamak, hekimi kötülemek' },
];
