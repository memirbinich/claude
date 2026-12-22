# Yol haritası

Kaynak: Aralık 2026'da gelen ürün spesifikasyonu (ChatGPT ile hazırlanmış) ve bu projede ölçülenler. Spesifikasyonun tamamı değil, bizde **eksik olan** kısımları burada.

## Zaten var

Kural tabanlı acil taraması, 112 yönlendirmesi, hedefli sorular, hekime hazırlık özeti, tahlilde birim ve aralık denetimi, "normal sonuç güvence değildir" uyarısı, kaynak gösterimi, 18 yaş sınırı, sentetik veriyle sınav.

## Eklenecekler, sırasıyla

### 1. Pilot öncesi (kullanıcı verisi saklamadan yapılabilir)
- [ ] `HEKIM-INCELEME.md` acil tıp ve aile hekimliği uzmanlarınca onaylansın
- [ ] Hekimlerin yazdığı senaryo seti. Her senaryoda beklenen davranış, yasak davranış ve önem derecesi yazsın
- [ ] İlaç dozu sorusu: doz söylemeden hekime veya eczacıya yönlendir; ilaç adı belirsizse tahmin etme
- [ ] "İlacımı veya doktorumun tedavisini bırakacağım" mesajı: bıraktırmadan hekime yönlendir
- [ ] "Bu yorum yanlış" bildirimi, sağlık verisi göndermeden
- [ ] Hekim özetine tahlil sonuçlarını ekle ve kullanıcıya düzelttir
- [ ] Tehdit modeli ve mevzuat açıkları listesi

### 2. Tahlil dosyası
- [ ] PDF yükleme, cihaz üzerinde metin okuma. Çıkan her değer kullanıcı onayından geçer
- [ ] Fotoğraf okuma ancak yanlış okuma oranı ölçüldükten sonra
- [ ] Eski ve yeni sonucu karşılaştırma: yalnızca aynı test ve uyumlu birim

### 3. Hesap ve sağlık geçmişi (KVKK çalışması bitmeden başlanmaz)
- [ ] Zaman çizelgesi, ilaç ve alerji listesi; her kaydın kaynağı ve onay durumu
- [ ] Amaç başına ayrı izin, geri çekme, dışa aktarma, silme, erişim geçmişi
- [ ] Yönetici sağlık verisini varsayılan olarak göremez
- [ ] Yakını için kullanım: ayrı yetki ve izin

### 4. Yapay zekâ sohbeti
- [ ] Model yalnızca metni anlar ve onaylı kaynaktan açıklama yazar. Aciliyeti ve sınır değeri kurallar belirler
- [ ] Çıktı denetimi: tanı, doz, uydurma kaynak engellenir. Yüklenen belgedeki gizli talimatlara karşı koruma
- [ ] Sağlayıcı değiştirilebilir olsun. Sağlık verisi yurt dışına çıkmadan önce hukuki dayanak netleşsin

### 5. Hekim görüşmesi
- [ ] Yalnızca faaliyet izni olan sağlık tesisi ve tescilli sistem üzerinden
- [ ] e-Nabız, MEDULA, e-Reçete için resmî erişim doğrulanmadan kod yazılmaz

## Spesifikasyondan ayrıldığımız yerler

| Spesifikasyon | Kararımız | Neden |
|---|---|---|
| İlk sürümde üyelik, sohbet, zaman çizelgesi, dosya yükleme birlikte | Önce verisiz, üyeliksiz sürüm | Sağlık verisi saklanmadığı sürece en ağır KVKK ve güvenlik yükü doğmaz |
| Baştan Next.js, NestJS, PostgreSQL, Redis | Şimdilik sunucusuz sayfa | Sunucu, ancak hesap gerektiğinde (3. aşama) anlam kazanır |
| Kırık beyaz, koyu yeşil görünüm | Sarı hastane tabelası | August'a benzemesin, akılda kalsın |

Spesifikasyondaki KVKK, TİTCK ve mevzuat maddeleri hukukçu tarafından doğrulanmalıdır.
