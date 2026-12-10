# Demo 1 — Aqua Reformer Pilates Studio (Kazımdirik, Bornova)

> Spec çalışma. Kaynak: aquapilates.com.tr (reformer, mat ve hamile pilatesi; Salı-Pazar açık). `[...]` alanlarını görüşmeden önce doğrulayın.

## Girdi formu (doldurulmuş)
- **Ürün/Hizmet:** Reformer pilates grup dersleri (ayrıca mat ve hamile pilatesi). Teklif: `[İLK DENEME DERSİ — ücretsiz mi / indirimli mi?]`
- **Hedef kitle:** Bornova ve Kazımdirik'te yaşayan veya çalışan 22-45 yaş kadınlar. Masa başı çalışanlar, yeni anneler ve hamileler, spor salonundan sıkılanlar.
- **Acı noktası:** Boyun, bel ve sırt ağrısı. "Spor salonunda ne yapacağımı bilmiyorum, kendimi yabancı hissediyorum." "Pilates pahalı ve zor, bana göre değil" önyargısı.
- **Üretim modu:** Hibrit (pitch için AI demo, satıştan sonra gerçek çekim)
- **Platform/Süre:** Instagram Reels ve TikTok, 9:16, ana video 22-25 sn, kısa versiyon 15 sn

---

## 1) 3 Hook (ilk 3 saniye)

| # | Konuşma / ekran yazısı | Görsel aksiyon | Neden çalışır |
|---|---|---|---|
| A | **"Masa başında 8 saat oturan herkes bunu kaydetsin."** | Ofis masası, kadın elini boynuna götürüp başını yana yatırıyor ("çıt" anı). 1. saniyede reformer'a hızlı geçiş. | Doğrudan kitleyi çağırıyor. "Kaydet" komutu algoritmada güçlü bir sinyal. |
| B | **"Bornova'da 'reformer ne ya?' diyen tek kişi bendim."** | Telefon reformer'ın kayan arabasına konmuş, POV. Kadın ilk kez biniyor, araba kayınca gülerek "ay!" diyor. | Komik ve savunmasız an. Reklam gibi değil, "ilk deneyim" günlüğü gibi duruyor. |
| C | **"4 hafta önce yere eğilip ayakkabımı bağlayamıyordum."** | Ayna selfie'si, kadın yere eğilip rahatça ayakkabısını bağlıyor. Ekran yazısı: "4. hafta". | Sonuçla açılıyor ve izleyicide "nasıl?" merakı uyandırıyor. |

**Öneri:** A ve B'yi aynı gövde videoyla A/B testine sokun. Hamile pilatesi için ayrı bir hook: *"Hamileyken spor yapılır mı diye sordum, cevap:"*

---

## 2) Sahne sahne senaryo (ana versiyon ~24 sn, Hook B)

| Sahne | Süre | Görüntü | Konuşma (samimi, arkadaşa anlatır gibi) | Ekran yazısı |
|---|---|---|---|---|
| 1 · Hook | 0-3 sn | POV: telefon reformer'a yaslanmış, kadın ilk kez biniyor, araba kayıyor | "Bornova'da 'reformer ne ya' diyen tek kişi bendim." | reformer ne ya 😭 |
| 2 · Problem | 3-7 sn | Hızlı kesme: bilgisayar başında kambur oturuş, boyun ovma | "Bütün gün bilgisayar başındayım, boynum resmen beton olmuştu." | boyun: beton 🧱 |
| 3 · Keşif | 7-13 sn | Stüdyo girişi (el kamerası, yürüyerek), eğitmen yayı ayarlıyor, kadın ilk hareketi yapıyor | "Kazımdirik'te bir stüdyo buldum, eğitmen her şeyi tek tek gösteriyor. Grup küçük, kimse sana bakmıyor, rahatsın." | Kazımdirik'te küçük grup |
| 4 · Deneyim | 13-18 sn | Yakın çekim: bacaklar footbar'da, ter, gülümseme. Ardından ayna önü esneme. | "İlk ders bacaklarım titredi, yalan yok. Ama ertesi gün boynum ilk defa hafifti." | 1. ders vs ertesi gün |
| 5 · Sosyal kanıt / sonuç | 18-21 sn | Telefon ekranında stüdyonun **gerçek** Google yorumu ve puanı (ekran kaydı), ardından 4. hafta ayna selfie'si | "Bak yorumlar da hep böyle. `[GERÇEK YORUMDAN KISA ALINTI]`" | ⭐ `[GERÇEK PUAN]` |
| 6 · CTA | 21-24 sn | Kadın matı topluyor, kameraya dönüyor | "Bornova'daysan bir deneme dersine git, `[TEKLİF]`. Konumu yorumlara bırakıyorum." | 📍 Kazımdirik · `[TEKLİF]` · #reklam |

**15 sn versiyonu:** Sahne 1 → 2 → 4 → 6.

**Açıklama (caption) önerisi:**
> boynum için başladım, şimdi bırakamıyorum 🫠 Bornova'da reformer denemek isteyen? 📍Kazımdirik #reklam #bornova #izmirpilates #reformerpilates #bornovapilates

---

## 3) Teknik promptlar

### A) AI video promptları (pitch demosu için)
**Tutarlılık kuralları:** Önce 1 adet karakter referans görseli üretin (Midjourney / Flux / Nano Banana) ve her sahnede image-to-video'ya o görseli verin. Kıyafeti sabit tutun. Reformer'ı **markasız** gösterin. Promptlar İngilizce yazıldı, çünkü modeller İngilizcede daha tutarlı sonuç veriyor.

**Karakter referansı (görsel):**
```
Candid smartphone photo, Turkish woman, 29, natural wavy dark brown hair in a messy bun, light freckles, no makeup look, visible skin texture and pores, wearing sage green seamless leggings and a cream cropped sports top, standing in a small bright pilates studio with wooden floor and white walls, soft window daylight, iPhone front camera, slight grain, not retouched
```

**Sahne 1 — Hook (Kling 2.x / Seedance, image-to-video, 9:16, 4 sn):**
```
Handheld vertical smartphone POV, phone propped on the frame of an unbranded wooden reformer pilates machine, the same woman (reference) sits on the carriage for the first time, the carriage suddenly slides back, she laughs and grabs the straps, slight camera shake, natural morning daylight from a side window, realistic skin texture, amateur UGC look, no text, no logos
```

**Sahne 2 — Problem (Veo 3 / Sora, 3 sn):**
```
Vertical 9:16 handheld shot, home office desk with laptop at evening, the same woman hunched over keyboard, she stops and rubs the back of her neck with a tired expression, warm desk lamp light mixed with cool screen glow, shallow depth of field, slight handheld wobble, realistic, unpolished UGC style
```

**Sahne 3 — Keşif (Kling / Veo, 5 sn):**
```
Vertical handheld walking shot entering a small boutique pilates studio, 4 unbranded reformer machines in a row, large window with soft Izmir afternoon sunlight, a female instructor in black activewear adjusts springs and smiles at the camera, natural colors, gentle camera bob from walking, phone-camera realism, no logos, no text
```

**Sahne 4 — Deneyim (Seedance / Kling, 5 sn):**
```
Close-up vertical shot, the same woman lying on a reformer doing footwork, bare feet on the footbar pushing the carriage out and in, thighs trembling slightly, light sweat on forehead, she exhales and smiles, soft daylight, handheld micro-shake, true-to-life skin texture, 30fps phone look
```

**Sahne 6 — CTA (Veo 3, sesli, 3 sn):**
```
Vertical selfie-style shot, the same woman rolling up a mat in a sunlit studio, turns to the camera and speaks casually in Turkish: "Bornova'daysan bir deneme dersine git, konumu yorumlara bırakıyorum.", natural voice, slight background ambience, handheld, authentic UGC
```

**Ortak negatif prompt (destekleyen modellerde):** `cinematic lighting, studio lighting, plastic skin, airbrushed, logo, watermark, text, distorted hands, extra fingers, glossy commercial look`

### B) Gerçek çekim listesi (satıştan sonra)
- **Cihaz:** iPhone veya Android, 4K 30fps, ön kamera **değil** arka kamera, 1x lens. Sabitleyici kapalı ya da minimum (doğal titreme istiyoruz).
- **Işık:** Pencere ışığı, saat 10:00-12:00 veya 16:00-17:30. Tavan floresanlarını mümkünse kapatın.
- **Çekim listesi:**
  1. POV, telefon reformer'a yaslı, ilk biniş (3 tekrar alın, en doğal tepki kalsın)
  2. Masa başında boyun ovma (kendi evinizde veya ofiste)
  3. Kapıdan girişte yürüyerek çekim
  4. Eğitmenin yay ayarlarken yakın planı
  5. Footwork yakın çekimi (bacaklar ve yüz ayrı ayrı)
  6. Google yorumlarının ekran kaydı
  7. Ayna selfie'si (ders sonu)
  8. Mat toplarken CTA konuşması (5 tekrar)
- **Ses:** Yaka mikrofonu veya telefonu 50 cm yakında tutun. Arka plandaki müziği kapatın (telif riski).
- **Kurgu:** CapCut veya FFmpeg. Kesmeler 1-2 sn. Altyazı sesten otomatik, beyaz ve kalın font, siyah kenarlık. İlk karede ekran yazısı mutlaka olsun.
