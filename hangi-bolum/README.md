# Hangi Bölüm (çalışma adı)

Kullanıcı kan tahlilini yapıştırır; tehlikeli sınırda olan değerleri kaynağıyla görür. Ya da şikâyetini yazar, birkaç soruyu cevaplar; ne kadar acil olduğunu, hangi bölüme gidebileceğini ve hekime göstereceği özeti alır. Tanı koymaz, ilaç önermez.

> **Durum: deneme sürümü.** Tıbbi kurallar taslaktır ve hekim onayından geçmemiştir. Onaydan önce gerçek kullanıcıya açılmamalı.

## Çalıştırma

    npm start      # http://localhost:8080
    npm test       # motor ve güvenlik testleri
    npm run e2e    # gerçek tarayıcıda akış (Playwright gerekir)
    npm run kaynak # her kuralın alıntısını kaynak sayfada arar (ağ gerekir)
    npm run hekim  # HEKIM-INCELEME.md dosyasını kurallardan üretir

Derleme adımı ve bağımlılık yoktur.

## Yapı

| Dosya | Görev |
|---|---|
| `src/kurallar.js` | Tıbbi içerik: şikâyetler, sorular, aciliyetler, bölümler |
| `src/tahlil.js` | Kan tahlili: belgeli sınırlar, birim çevirme, rapor okuma, yorum |
| `src/kaynaklar.js` | Her aciliyet kuralının kaynağı ve alıntısı |
| `src/metin.js` | Türkçe serbest metni şikâyete ve tehlike işaretine çevirir |
| `src/motor.js` | Aciliyet ve bölüm kararı, hekim özeti |
| `src/uygulama.js`, `stil.css` | Arayüz |

## Değişmemesi gereken kararlar

1. **Aciliyeti sabit kurallar belirler, yapay zekâ değil.** İleride dil modeli eklenirse yalnızca metni anlamaya yardım eder; seviyeyi düşüremez.
2. **En yüksek aciliyet kazanır.** Hiçbir cevap seviyeyi düşürmez. Cevapsız soru "Emin değilim" sayılır.
3. **Sağlık verisi cihazdan çıkmaz ve saklanmaz.** Yazı tipi dışında dış istek yoktur; yayında yazı tipini de kendi sunucundan ver.
4. **Belirli bir hekime veya hastaneye yönlendirme yoktur,** yalnızca bölüm adı söylenir.

5. **Kaynağı olmayan sınır veya aciliyet kuralı eklenemez.** Testler bunu engeller. Normal aralık uydurulmaz, raporundaki aralık kullanılır.

## Ölçüm (22 Aralık 2026)

Aciliyet: [DDXPlus](https://huggingface.co/datasets/aai530-group6/ddxplus) (CC BY 4.0), kural değişikliğinde bakılmayan yarı, 54.997 yetişkin **sentetik** hasta.

| Grup | Önce: acile gitmeyen | Sonra: acile gitmeyen |
|---|---|---|
| En ağır hastalıklar | %19,1 | %0,2 |
| Ağır hastalıklar | %13,7 | %1,7 |

Hafif hastalıkta acile veya 112'ye gönderme %36,8'den %39,6'ya çıktı.

Metin anlama: sentetik Türkçe şikâyetler, ayrılmış 58 cümle. Anlaşılan %93,1'den %100'e, ilk bölümü doğru %62,1'den %65,5'e.

Sınırlar: veri gerçek hasta değil. Hastalık verisini sorularımıza biz eşledik ve yeni sorular için eşleme de genişledi. Bu sonuç klinik doğrulama sayılmaz.

## Yayından önce

- [ ] `HEKIM-INCELEME.md` acil tıp ve aile hekimliği uzmanlarınca onaylansın
- [ ] Hekimlerin yazdığı bağımsız vakalarla ölçüm: kaçırılan acil sayısı sıfır olmalı
- [ ] TİTCK açısından tıbbi cihaz sayılıp sayılmadığına dair yazılı görüş
- [ ] KVKK aydınlatma metni ve kullanım koşulları
- [ ] Marka ve alan adı araştırması
