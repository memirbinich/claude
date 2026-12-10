# Demo 3 — Küçükpark Tatlıcı (Süvari Cad. No:11, Küçükpark, Bornova)

> Spec çalışma. Kaynak: mekan.com listesi (87 yorum). Bu kaynak eski olabilir, **mekanın hâlâ açık olduğunu ve menüsünü** mutlaka doğrulayın. Kapanmışsa aynı senaryo Tatlıcı Remzi Usta, Edem Dondurma Waffle veya Küçükpark'taki bir kafe için uyarlanabilir.

## Girdi formu (doldurulmuş)
- **Ürün/Hizmet:** `[İMZA TATLI — ör. künefe / sütlü tatlı / waffle; menüden doğrulayın]`. Teklif: `[ÖĞRENCİ KARTIYLA İNDİRİM? / 2. PORSİYON?]`
- **Hedef kitle:** Ege Üniversitesi ve Küçükpark çevresindeki 18-26 yaş öğrenciler, akşam yürüyüşü yapan aileler.
- **Acı noktası:** Vize ve final stresi. "Küçükpark'ta her yer aynı, pahalı ve kalabalık." Öğrenci bütçesine uygun, gerçekten doyuran bir tatlı bulmak.
- **Üretim modu:** Hibrit (yemek videosunda gerçek ürün çok önemli, mümkünse doğrudan gerçek çekimle demo yapın: 1 porsiyon alıp çekmek yeterli)
- **Platform/Süre:** TikTok ve Reels, 9:16, 15-18 sn (yemek içerikleri kısa olunca daha iyi performans gösterir)

---

## 1) 3 Hook (ilk 3 saniye)

| # | Konuşma / ekran yazısı | Görsel aksiyon | Neden çalışır |
|---|---|---|---|
| A | **"Vize haftası hayatta kalma kitim:"** | Masada açık ders notları ve fosforlu kalem, el tabağı kadraja itiyor. | Mevsimsel ve kimliğe hitap eden bir açılış. Vize ve final dönemlerinde yayınlanırsa hızla yayılır. |
| B | **"Bornova'da 4 yıl okudum, burayı son sınıfta keşfettim. Yazık oldu."** | Kaşık tatlıya batıyor (yavaş çekim), mezuniyet kepi veya öğrenci kartı masada. | Pişmanlık ve tavsiye tonu. Yeni gelen öğrenciler kaydeder. |
| C | **(ASMR, konuşma yok) İlk kesiş sesi** | Çok yakın çekim: çatalın/bıçağın tatlıyı kesmesi, şerbet ya da krema akışı, net ses. | Sesli izlemede en yüksek izlenme süresini getiren yemek formatı. |

---

## 2) Sahne sahne senaryo (~16 sn, Hook A)

| Sahne | Süre | Görüntü | Konuşma (dış ses, fısıltıya yakın, samimi) | Ekran yazısı |
|---|---|---|---|---|
| 1 · Hook | 0-3 sn | Kitaplar, kalem, tabak kadraja itiliyor | "Vize haftası hayatta kalma kitim:" | vize haftası survival kit 📚 |
| 2 · Problem | 3-5 sn | Telefonda saat 23:40, yorgun yüz, kitabı kapatma | "Gece 12'ye doğru beynim kapandı." | beyin: 0% |
| 3 · Keşif/deneyim | 5-11 sn | Küçükpark'ta yürüme (el kamerası), vitrin, tatlının servis edilişi, ilk kaşık (ASMR) | "Küçükpark'a indim, buranın `[İMZA TATLI]`'sı... ya bu porsiyon bu fiyata nasıl?" | `[İMZA TATLI]` · `[FİYAT]`₺ |
| 4 · Sosyal kanıt | 11-13 sn | Mekanda dolu masalar ya da arkadaşın tepkisi ("ver bir kaşık"). İsteğe bağlı olarak gerçek Google yorumu. | "Masaya gelen her arkadaşım bir kaşık istedi." | `[GERÇEK PUAN]` ⭐ |
| 5 · CTA | 13-16 sn | Boş tabak, kameraya göz kırpma | "Süvari Caddesi'nde. Vizeden önce git, ödülünü şimdiden ver kendine." | 📍 Küçükpark, Süvari Cd. · #reklam |

**Caption:**
> vize haftası bunu hak ediyoruz 🥲 Ege'liler kaydetsin #reklam #küçükpark #bornova #izmirtatlı #egeüniversitesi #vizehaftası

---

## 3) Teknik promptlar

### A) AI video promptları (pitch demosu)
**Önemli:** AI yemek videosu, gerçek ürüne benzemezse yerel işletmede güveni zedeler. Ürünün **gerçek fotoğrafını** referans görsel olarak verin (image-to-video) ve promptta tatlıyı tarif edin. Mekan genel planlarında logo veya tabela göstermeyin.

**Sahne 1 — Hook (Kling / Seedance, 3 sn):**
```
Top-down vertical 9:16 handheld phone shot of a messy student desk at night, open lecture notes with highlighter marks, a pen, a hand slides a plate of [DESSERT DESCRIPTION, e.g. golden kunefe with crushed pistachio] into frame, warm desk lamp light, slight camera shake, realistic, amateur UGC aesthetic, no text
```

**Sahne 3a — Küçükpark yürüyüşü (Veo 3 / Sora, 4 sn):**
```
Vertical handheld walking shot at night on a lively pedestrian street in Bornova, Izmir, small cafes with warm string lights, students walking, palm trees, slight motion blur and phone camera noise, then the camera approaches a dessert shop display window full of trays, no readable signage, no logos
```

**Sahne 3b — İlk kaşık ASMR (Kling / Seedance, i2v gerçek ürün fotoğrafıyla, 4 sn):**
```
Extreme close-up vertical macro shot, a spoon slowly breaking into the dessert from the reference image, [syrup glistening / cream oozing / cheese stretching], crumbs falling, steam rising, warm tungsten light, shallow depth of field, handheld micro-shake, hyper-real food texture
```

**Sahne 5 — CTA (Veo 3, sesli, 3 sn):**
```
Vertical selfie shot, Turkish university student, 21, hoodie, natural skin, sitting at a small outdoor cafe table at night with an empty dessert plate, winks and says in Turkish: "Vizeden önce git, ödülünü şimdiden ver kendine.", street ambience, handheld, authentic UGC
```

**Negatif prompt:** `plastic food, CGI, overly glossy, cinematic grading, logo, text, watermark, deformed spoon, extra hands`

### B) Gerçek çekim listesi (önerilen demo yolu)
- **Zaman:** Akşam 20:00-22:00. Küçükpark'ın canlı hali ve sıcak ışıklar görüntüye atmosfer katar. ASMR çekimini sakin bir saatte, ses net olsun diye ayrı yapın.
- **Çekim listesi:**
  1. Masa üstü hook (yurtta veya evde, ders notlarıyla)
  2. 23:40'ı gösteren telefon ekranı ve yorgun yüz
  3. Küçükpark'ta yürüyerek çekim (60 fps, sonra yavaşlatın)
  4. Vitrin ve servis anı (çalışandan izin alın)
  5. İlk kaşık / kesiş: makro mod, telefonu 15 cm yakında tutun, ses için telefonu tabağa yakın sabitleyin
  6. Arkadaşın "ver bir kaşık" tepkisi
  7. Boş tabak ve CTA selfie'si
- **Renk:** Filtre yok. Sadece sıcaklığı hafif artırın. Yemekte doygunluğu abartmayın.
- **Kurgu:** İlk kaşık sesi müziğin üstünde net duyulmalı. Müziği -18 dB'ye çekin.
