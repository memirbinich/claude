# Hangi Bölüm (çalışma adı)

Kullanıcı kan tahlilinin PDF'ini seçer ya da sonuçları yapıştırır; tehlikeli sınırda olan değerleri kaynağıyla görür. Ya da şikâyetini yazar, birkaç soruyu cevaplar; ne kadar acil olduğunu, hangi bölüme gidebileceğini ve hekime göstereceği özeti alır. Tanı koymaz, ilaç önermez.

> **Durum: deneme sürümü.** Tıbbi kurallar taslaktır ve hekim onayından geçmemiştir. Onaydan önce gerçek kullanıcıya açılmamalı.

## Çalıştırma

    npm start      # http://localhost:8080
    npm test       # motor ve güvenlik testleri
    npm run e2e    # gerçek tarayıcıda akış (Playwright gerekir)
    npm run kaynak # her kuralın alıntısını kaynak sayfada arar (ağ gerekir)
    npm run senaryo # SENARYOLAR.md dosyasını test senaryolarından üretir
    npm run hekim  # HEKIM-INCELEME.md dosyasını kurallardan üretir

    npm run pdf    # PDF okuma sınavı (Playwright gerekir)

Derleme adımı yoktur. Tek bağımlılık, projeye kopyalanmış pdf.js'tir (`vendor/pdfjs`, Apache-2.0); yalnızca PDF seçilince yüklenir.

## Yapı

| Dosya | Görev |
|---|---|
| `src/kurallar.js` | Tıbbi içerik: şikâyetler, sorular, aciliyetler, bölümler |
| `src/tahlil.js` | Kan tahlili: belgeli sınırlar, birim çevirme, yorum |
| `src/rapor.js`, `src/pdf.js` | Yapıştırılan metinden ve PDF tablosundan satır okuma |
| `src/karsilastir.js` | Eski ve yeni sonucu yan yana koyma |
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

| Grup | Ölçülen | İlk sürüm | 0.2 | 0.3 |
|---|---|---|---|---|
| En ağır hastalıklar | Acile gitmeyen | %19,1 | %0,2 | %0,2 |
| Ağır hastalıklar | Acile gitmeyen | %13,7 | %1,7 | %1,6 |
| Orta | Acile veya 112'ye giden | | %60,4 | %63,3 |
| Hafif | Acile veya 112'ye giden | %36,8 | %39,6 | %39,6 |

0.3 sürümünde ayrılmış yarıya bir kez daha bakıldı: ilk denemede orta grup %66,9'a çıkınca bir soru daraltıldı. Bu yüzden 0.3 sütunu tam bağımsız sayılmaz.

Senaryolar: 12 mahkeme kararı, 10 ders kitabı durumu ve 3 ilaç mesajı, hepsi geçiyor (`SENARYOLAR.md`). 0.2 kuralları bunlardan üç hastaya düşük aciliyet veriyordu (d2, d3, s9). Kurallar senaryolara bakılarak düzeltildiği için bu sonuç bağımsız ölçüm değildir.

Metin anlama: sentetik Türkçe şikâyetler, ayrılmış 58 cümle. Anlaşılan %93,1'den %100'e, ilk bölümü doğru %62,1'den %65,5'e.

### Rapor okuma

Sentetik raporlar, 12 sayfa düzeni, gerçek PDF'e basılıp uygulamanın okuyucusuyla okundu (`npm run pdf`, düzen başına 20 rapor, tohum 31):

| | Değer |
|---|---|
| Rapordaki test | 4.631 |
| Doğru okunan | 4.629 |
| Eksik kalan | 2 |
| Yanlış okunan | 0 |

Düzenleri biz yazdık ve okuyucuyu onlara bakarak düzelttik; bu sayı gerçek raporlardaki başarı değildir. İki Hint laboratuvarının yayımladığı İngilizce örnek raporda okunan değerlerin hepsi rapordakiyle aynı çıktı; bazı İngilizce adlı testler tanınmadı. Bu dosyalar da iki okuma hatasını düzeltirken kullanıldı. **Gerçek Türkçe raporla ölçüm yapılmadı.**

Fotoğraf okuma (tesseract.js, Türkçe; `araclar/foto-sinavi.mjs`, koşul başına 12 sentetik rapor):

| Görüntü | Test | Doğru | Eksik | Uyarısız yanlış |
|---|---|---|---|---|
| Temiz ekran görüntüsü | 226 | 125 | 100 | 1 (77 yerine 7) |
| Hafif eğik ve bulanık | 235 | 138 | 96 | 1 (7,4 yerine 74) |
| Kötü çekim | 226 | 0 | 226 | 0 |

Bu yüzden fotoğraf okuma uygulamada yok.

### Sınırlar

Veri gerçek hasta değil. Hastalık verisini sorularımıza biz eşledik ve yeni sorular için eşleme de genişledi. Bu sonuç klinik doğrulama sayılmaz.

## Yayından önce

- [ ] `HEKIM-INCELEME.md` acil tıp ve aile hekimliği uzmanlarınca onaylansın
- [ ] Hekimlerin yazdığı bağımsız vakalarla ölçüm: kaçırılan acil sayısı sıfır olmalı
- [ ] TİTCK açısından tıbbi cihaz sayılıp sayılmadığına dair yazılı görüş
- [ ] KVKK aydınlatma metni ve kullanım koşulları
- [ ] Marka ve alan adı araştırması
