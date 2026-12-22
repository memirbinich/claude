# Hangi Bölüm (çalışma adı)

Kullanıcı şikâyetini yazar, birkaç soruyu cevaplar; ne kadar acil olduğunu, hangi bölüme gidebileceğini ve hekime göstereceği özeti alır. Tanı koymaz, ilaç önermez.

> **Durum: deneme sürümü.** Tıbbi kurallar taslaktır ve hekim onayından geçmemiştir. Onaydan önce gerçek kullanıcıya açılmamalı.

## Çalıştırma

    npm start      # http://localhost:8080
    npm test       # motor ve güvenlik testleri
    npm run e2e    # gerçek tarayıcıda akış (Playwright gerekir)
    npm run hekim  # HEKIM-INCELEME.md dosyasını kurallardan üretir

Derleme adımı ve bağımlılık yoktur.

## Yapı

| Dosya | Görev |
|---|---|
| `src/kurallar.js` | Tıbbi içerik: şikâyetler, sorular, aciliyetler, bölümler |
| `src/metin.js` | Türkçe serbest metni şikâyete ve tehlike işaretine çevirir |
| `src/motor.js` | Aciliyet ve bölüm kararı, hekim özeti |
| `src/uygulama.js`, `stil.css` | Arayüz |

## Değişmemesi gereken kararlar

1. **Aciliyeti sabit kurallar belirler, yapay zekâ değil.** İleride dil modeli eklenirse yalnızca metni anlamaya yardım eder; seviyeyi düşüremez.
2. **En yüksek aciliyet kazanır.** Hiçbir cevap seviyeyi düşürmez. Cevapsız soru "Emin değilim" sayılır.
3. **Sağlık verisi cihazdan çıkmaz ve saklanmaz.** Yazı tipi dışında dış istek yoktur; yayında yazı tipini de kendi sunucundan ver.
4. **Belirli bir hekime veya hastaneye yönlendirme yoktur,** yalnızca bölüm adı söylenir.

## Yayından önce

- [ ] `HEKIM-INCELEME.md` acil tıp ve aile hekimliği uzmanlarınca onaylansın
- [ ] Hekimlerin yazdığı bağımsız vakalarla ölçüm: kaçırılan acil sayısı sıfır olmalı
- [ ] TİTCK açısından tıbbi cihaz sayılıp sayılmadığına dair yazılı görüş
- [ ] KVKK aydınlatma metni ve kullanım koşulları
- [ ] Marka ve alan adı araştırması
