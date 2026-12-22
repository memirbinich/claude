# Tehdit modeli (0.4-taslak)

Bugünkü sürüm sunucusuz bir sayfa: hesap, veri tabanı ve yapay zekâ yok. Tehditlerin çoğu bu sayede doğmuyor. Son bölüm, sonraki aşamalarda doğacakları listeler.

## Bugün geçerli olanlar

| Tehdit | Etki | Bugünkü önlem | Kalan risk |
|---|---|---|---|
| **Acil durumun kaçırılması** | Hayati | Sabit kurallar, en yüksek aciliyet kazanır, "Emin değilim" rahatlatmaz, `SENARYOLAR.md` testleri | **Yüksek.** Hekim onayı ve gerçek hasta ölçümü yok |
| Yanlış güven ("randevu al dedi, bekledim") | Hayati | Uyarı işaretleri her sonuçta yazar, "muayene oldun, gönderildin, kötüleşti mi?" sorusu | Orta |
| Gereksiz acil yönlendirmesi | Orta | Sentetik veride ölçülüyor (README) | Yüksek: hafif vakaların yaklaşık %40'ı |
| Tahlilde yanlış birim veya okuma | Ciddi | Her değer tek tek onaylanmadan yorum yok, değişen değer yeniden onay ister, tanınmayan birim alınmaz, belirsiz okuma uyarı taşır | Orta. Kullanıcı bakmadan işaretleyebilir; gerçek Türkçe raporla ölçülmedi |
| Zararlı veya dev PDF | Orta | Dosya cihazda, ayrı işçide okunur; 10 MB, 40 sayfa, 30 saniye sınırı; içerik imzası denetlenir | PDF kütüphanesi (pdf.js) güncel tutulmalı |
| Karşılaştırmanın yanlış rahatlatması | Ciddi | Aciliyeti değiştirmez, "iyileşti" demez, farklı laboratuvarda fark göstermez | Düşük |
| Başkasının tahlilini girme | Ciddi | PDF'te "sana ait mi" uyarısı ve rapor tarihi, yaş ve cinsiyet sorulur, özet "hastanın kendi beyanı" der | Orta |
| Ortak telefonda verinin görünmesi | Orta | Saklama yok, sayfa kapanınca silinir | Düşük. Kopyalanan özet panoda kalır |
| Hata bildirimiyle sağlık verisi sızması | Ciddi | Bildirim yalnızca kural adlarını taşır, otomatik gönderilmez | Kural adı da şikâyeti ele verebilir (`ts_ani` gibi). Kullanıcı eline veri yazabilir |
| Yapıştırılan metinle kod çalıştırma (XSS) | Ciddi | Kullanıcı metni ekrana kaçışlanarak yazılır | Düşük. İçerik güvenlik politikası (CSP) henüz yok |
| Yazı tipi isteğiyle IP adresinin üçüncü tarafa gitmesi | Düşük | Yok | Yayından önce yazı tipi kendi sunucumuza alınmalı |
| Sahte kopya site | Ciddi | Yok | Marka ve alan adı alınmadan yayınlanmamalı |

## Sonraki aşamalarda doğacaklar

| Aşama | Tehdit | Başlamadan önce gereken |
|---|---|---|
| 3. Hesap | Hesap ele geçirme, başkasının kaydını açma (IDOR), kayıt dosyalarına sağlık verisi düşmesi, yönetici erişimi, yanlış kişiyle paylaşım | Çok adımlı giriş, her istekte sahiplik denetimi, erişim günlüğü, sızma testi |
| 4. Yapay zekâ | Belgedeki gizli talimat (prompt injection), uydurma bilgi, doz söyleme, verinin yurt dışına çıkması | Aciliyet kurallarda kalır, çıktı denetimi, `ILAC` ve dava senaryoları modele de uygulanır |
| 5. Hekim görüşmesi | Yetkisiz sağlık hizmeti | Faaliyet izinli sağlık tesisi |

## Olay anında

Yanlış yönlendirme bildirildiğinde: sayfa yayından kaldırılır, durum yeni bir senaryo olarak `test/senaryolar.js` dosyasına yazılır, düzeltme testten geçmeden sayfa açılmaz.
