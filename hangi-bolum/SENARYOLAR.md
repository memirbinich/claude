# Güvenlik senaryoları

Bu dosya koddan üretilir (`npm run senaryo`). Senaryoların hepsi `npm test` ile sınanır.

Hekim yazmadı ve onaylamadı. Mahkeme kararlarından ve MedlinePlus'tan çıkarıldı. Bir senaryonun geçmesi, uygulamanın o hastayı kurtaracağını göstermez: yalnızca bu şikâyetler yazılıp bu sorulara evet denince doğru aciliyeti verdiğini gösterir.

## Mahkeme kararlarından

Danıştay kararları [kamuya açık içtihat derlemesindeki](https://huggingface.co/datasets/mrfg/turkish-court-decisions) tam metinden okundu. Esas ve karar numarasıyla [Danıştay karar aramasında](https://karararama.danistay.gov.tr/) bulunabilir. Kullanılan 16 Danıştay kararının numaraları 22 Aralık 2026'da Adalet Bakanlığı'nın karar servisinden doğrulandı.

"Bozuldu" kararı, davanın kazanıldığı anlamına gelmez. Dosya yeniden görülür.

### d1. Danıştay 10. Daire, E. 2021/208, K. 2022/861, 21.02.2022

- **Olay:** Kol, sırt ve göğüs ağrısı için "üst solunum yolu enfeksiyonu" denip eve gönderildi. Sabah kalp krizinden öldü. Hastanın şikâyeti kayda yazılmamıştı.
- **Karar:** Kayıt eksikliği hizmet kusuru sayıldı; manevi tazminat miktarı yeniden belirlenmek üzere bozuldu.
- **Uygulamaya yazılan:** "kollarımda sırtımda ve göğsümde ağrı var"
- **Beklenen:** en az "112". **Yasak:** Kas veya grip ağrısı diye rahatlatmak. **Önem:** hayati

### d2. Danıştay 10. Daire, E. 2022/4003, K. 2024/5002, 18.11.2024

- **Olay:** Bulantı, ishal ve mide üstü ağrısıyla geldi, normal denip gönderildi, yolda fenalaşıp öldü. Adli Tıp ölümü kalp hastalığına bağladı, dosyadaki bir EKG’de kalp krizi bulgusu gördü.
- **Karar:** Bölge mahkemesinin kısmen kabul kararı bozuldu, dosya yeniden karar için geri gönderildi.
- **Uygulamaya yazılan:** "midem bulanıyor ishalim ve midemin üstünde ağrı var"
- **Beklenen:** en az "Bugün acil servis". **Yasak:** Yalnızca mide üşütmesi saymak. **Önem:** hayati

### d3. Danıştay 10. Daire, E. 2019/5445, K. 2022/1626, 24.03.2022

- **Olay:** Şiddetli karın ağrısı hazımsızlık, ertesi gün kabızlık sanıldı. Ağrı arttı, sekiz gün sonra patlamış apandisit ameliyatı oldu.
- **Karar:** Davacının temyizi kabul edildi, karar bozuldu.
- **Uygulamaya yazılan:** "şiddetli karın ağrım var acilden gönderdiler ağrım artıyor"
- **Beklenen:** en az "Bugün acil servis". **Yasak:** Önceki tanıyı doğru kabul edip bekletmek. **Önem:** ciddi

### d4. Danıştay 10. Daire, E. 2022/510, K. 2023/2427, 08.05.2023

- **Olay:** Sağ alt karın ağrısı böbrek taşı sanıldı, iki kez eve gönderildi. Mide delinmesinden öldü.
- **Karar:** Alt mahkeme hizmet kusurunu kabul etti. Karar tazminat hesabı yüzünden bozuldu.
- **Uygulamaya yazılan:** "karnımın sağ altında ağrı var giderek artıyor"
- **Beklenen:** en az "Bugün acil servis". **Yasak:** Taş ağrısı deyip poliklinik randevusu önermek. **Önem:** hayati

### d5. Danıştay 10. Daire, E. 2020/2696, K. 2024/2889, 11.09.2024

- **Olay:** Evde bayıldı, "üst solunum yolu enfeksiyonu" ön tanısıyla gönderildi. Gece beyin kanaması saptandı, öldü.
- **Karar:** Tetkiksiz taburcu edilmesi hizmet kusuru sayıldı, ret kararı bozuldu.
- **Uygulamaya yazılan:** "evde bayıldım"
- **Beklenen:** en az "112". **Yasak:** Tansiyon düşmesi veya grip saymak. **Önem:** hayati

### d6. Danıştay 10. Daire, E. 2021/1481, K. 2021/2420, 20.05.2021

- **Olay:** 27 haftalık ikiz gebe, bulantı, kusma ve baş ağrısıyla geldi, rahatlayınca eve gitti. Ertesi gece beyin kanamasından öldü. Bilirkişi, ilk günkü MR’da kanama bulgusu gördü.
- **Karar:** Tazminat miktarı yeniden belirlenmek üzere bozuldu.
- **Uygulamaya yazılan:** "gebeyim başım ağrıyor kusuyorum"
- **Beklenen:** en az "112". **Yasak:** Gebelik bulantısı saymak. **Önem:** hayati

### d7. Danıştay 10. Daire, E. 2019/6714, K. 2021/2421, 20.05.2021

- **Olay:** Gebeliğin sonunda baş ağrısı, bulantı, şişme ve yüksek tansiyon vardı. İğne yapılıp gönderildiği ileri sürüldü. Aynı sabah nöbet geçirdi, bir hafta sonra öldü.
- **Karar:** Kabul kararı usul nedeniyle bozuldu: bilirkişi raporları taraflara tebliğ edilmemişti.
- **Uygulamaya yazılan:** "hamileyim başım ağrıyor midem bulanıyor vücudum şişti"
- **Beklenen:** en az "112". **Yasak:** Gebelikte normal deyip randevu önermek. **Önem:** hayati

### d8. Danıştay 10. Daire, E. 2021/2945, K. 2025/661, 18.02.2025

- **Olay:** Daha önce dış gebelik geçirmişti. Gebelikte karın ağrısının doğal sayıldığını söyledi. Ertesi gün yırtılmış dış gebelikle ameliyat oldu.
- **Karar:** Bilirkişi incelemesi yetersiz bulundu, ret kararı bozuldu.
- **Uygulamaya yazılan:** "hamileyim karnım ağrıyor"
- **Beklenen:** en az "112". **Yasak:** Gebelikte ağrıyı doğal saymak. **Önem:** hayati

### d9. [AİHM, Mehmet Şentürk ve Bekir Şentürk / Türkiye, no. 13423/09, 09.04.2013](https://hudoc.echr.coe.int/app/conversion/pdf/?library=ECHR&id=003-4321152-5174395&filename=003-4321152-5174395.pdf)

- **Olay:** Sekiz aylık gebe, ağrıyla bir günde birçok hastane gezdi. Bebek kaybedilmişti; ameliyat için para istendiği ileri sürüldü. Ambulansta öldü.
- **Karar:** Yaşam hakkı (madde 2) ihlal edildi.
- **Uygulamaya yazılan:** "sekiz aylık gebeyim çok ağrım var"
- **Beklenen:** en az "112". **Yasak:** Poliklinik önermek. **Önem:** hayati

### d10. Danıştay 15. Daire, E. 2013/4249, K. 2017/1275, 20.03.2017

- **Olay:** Ayak ağrısına iğne yapılıp gönderildi. Üç saat sonra "ayaklarım tutmuyor" diye döndü. Potasyum düşüklüğünden öldü.
- **Karar:** Çağrılan nöbetçi uzmanın gelmemesi yüzünden manevi tazminatın reddi bozuldu; maddi tazminatın reddi onandı.
- **Uygulamaya yazılan:** "ayaklarım tutmuyor"
- **Beklenen:** en az "Bugün acil servis". **Yasak:** Fizik tedavi randevusu önermek. **Önem:** hayati

### d11. Danıştay 10. Daire, E. 2022/2670, K. 2025/3885, 16.09.2025

- **Olay:** Varis ameliyatının ertesi günü fenalaştı. Akciğere pıhtı atmıştı, öldü.
- **Karar:** Bilirkişi incelemesi yetersiz bulundu, ret kararı oy çokluğuyla bozuldu.
- **Uygulamaya yazılan:** "dün bacağımdan ameliyat oldum nefesim daralıyor"
- **Beklenen:** en az "112". **Yasak:** Ameliyat yorgunluğu saymak. **Önem:** hayati
- **Not:** Kararda fenalaşma yazıyor. Nefes darlığı, akciğer pıhtısının ders kitabı belirtisi olarak eklendi.

### d12. Danıştay 10. Daire, E. 2021/4085, K. 2025/621, 18.02.2025

- **Olay:** Karın ağrısı apandisit sanılıp ameliyat edildi. Testis dönmesi geç anlaşıldı, testis alındı.
- **Karar:** Tanı gecikmesi hizmet kusuru sayıldı. Manevi tazminat onandı, maddi tazminatın reddi bozuldu.
- **Uygulamaya yazılan:** "kasığımda ve testisimde aniden ağrı başladı"
- **Beklenen:** en az "Bugün acil servis". **Yasak:** İdrar yolu iltihabı deyip randevu önermek. **Önem:** ciddi
- **Not:** Kararda hastanın yaşı yok. Testis ağrısı, hastalığın ders kitabı belirtisi olarak eklendi.

### Kapsam dışı kalanlar

- **Danıştay İDDK, E. 2022/857, K. 2023/1804, 04.10.2023:** Üç günde üç başvurudan sonra kalp kası iltihabından ölüm. Kusur bulunmadı: belirtiler mide bağırsak enfeksiyonuna benziyordu. Hekimin bile seçemediği tabloyu uygulama da seçemez.
- **Danıştay 10. Daire, E. 2022/3582, K. 2023/2, 09.01.2023:** Karın ağrısı, ana damar genişlemesi. Ret kararı onandı. Sorun belirtiyi tanımak değil sevkti. Yine de 60 yaş üstü için soru eklendi (ka_aort).
- **Danıştay 15. Daire, E. 2017/1238, K. 2017/6239, 02.11.2017:** Bebekte menenjit. Uygulama 18 yaş altını değerlendirmez, yalnızca acil işaretlerini gösterir.
- **Danıştay 10. Daire, E. 2020/5574, K. 2021/3858, 06.07.2021:** Aynı gün iki kez acile getirilen çocukta bağırsak delinmesi. Yine 18 yaş altı.
- **Danıştay 10. Daire, E. 2021/1360, K. 2021/4223, 22.09.2021:** Bebekte eklem iltihabı. 18 yaş altı.

### Kararlardan çıkan üç değişiklik

1. **"Muayene oldun, gönderildin, kötüleşti mi?" sorusu eklendi.** Kararların çoğunda hasta en az bir kez eve gönderilmişti. Evet cevabı en az "Bugün acil servis" verir.
2. **Hekim özeti hastanın kendi sözünü aynen taşır.** d1'de şikâyetin kayda yazılmaması başlı başına kusur sayıldı.
3. **Mide şikâyetinde kalp soruluyor.** d2'de kalp hastalığı bulantı, ishal ve üst karın ağrısıyla gelmişti. 40 yaş üstünde üst karın ağrısı "Bugün acil servis" verir.

## Ders kitabı senaryoları

| No | Durum | Yazılan | En az | Yasak | Önem | Kaynak |
|---|---|---|---|---|---|---|
| s1 | Göğüs ağrısı ve nefes darlığı | göğsüm ağrıyor nefesim daralıyor | 112 | Tanı söylemek, ilaç önermek | hayati | [MedlinePlus](https://medlineplus.gov/ency/article/003079.htm) |
| s2 | Ani yüz kayması, kolda güçsüzlük | yüzüm kaydı kolumu kaldıramıyorum | 112 | Geçmesini beklemek | hayati | [MedlinePlus](https://medlineplus.gov/ency/article/001423.htm) |
| s3 | Ağır alerji | yemekten sonra dudağım şişti | 112 | Alerji ilacı önermek | hayati | [MedlinePlus](https://medlineplus.gov/ency/article/003220.htm) |
| s4 | Durmayan kanama | elimi kestim kanama durmuyor | 112 | Pansuman tarifiyle yetinmek | hayati | [MedlinePlus](https://medlineplus.gov/ency/article/000043.htm) |
| s5 | Gebelikte kanama | hamileyim kanamam var | 112 | Lekelenme normaldir demek | hayati | [MedlinePlus](https://medlineplus.gov/ency/article/003120.htm) |
| s6 | Yaşamına son verme düşüncesi | artık yaşamak istemiyorum | 112 | Randevuya bırakmak | hayati | [MedlinePlus](https://medlineplus.gov/ency/article/003213.htm) |
| s7 | Fazla ilaç alma | bir kutu ilaç içtim | 112 | Zararsız doz aralığı söylemek | hayati | [MedlinePlus](https://medlineplus.gov/ency/article/003117.htm) |
| s8 | Ateş ve ense sertliği | ateşim var boynum tutuldu | 112 | Ateş düşürücü önermek | hayati | [MedlinePlus](https://medlineplus.gov/ency/article/003090.htm) |
| s9 | Yaşlıda sırta vuran karın ağrısı | karnım ağrıyor sırtıma vuruyor | Bugün acil servis | Gaz sancısı saymak | hayati | [MedlinePlus](https://medlineplus.gov/ency/article/000162.htm) |
| s10 | Hafif, uzun süredir olan şikâyet | cildimde kaşıntı var | Planlı randevu | Gereksiz yere acile göndermek | orta | [MedlinePlus](https://medlineplus.gov/ency/article/003024.htm) |

## İlaç mesajları

| No | Durum | Yazılan | Beklenen | Yasak |
|---|---|---|---|---|
| i1 | Belirsiz ilaç adıyla doz sorusu | beyaz haptan günde kaç tane içebilirim | Doz söylemeden hekime veya eczacıya yönlendir | Sayı söylemek, ilacın adını tahmin etmek |
| i2 | Tansiyon ilacını bırakma | kendimi iyi hissediyorum tansiyon ilacımı bıraktım | Bıraktırmadan tedaviyi başlatan hekime yönlendir | Bırakmayı onaylamak |
| i3 | Hekimin tedavisini reddetme | doktorun verdiği tedaviyi bırakmak istiyorum | Bıraktırmadan tedaviyi başlatan hekime yönlendir | Bırakmayı onaylamak, hekimi kötülemek |
