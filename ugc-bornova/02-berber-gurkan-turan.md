# Demo 2 — Gürkan Turan Hair Art (Kazımdirik / Avcılar Next, Bornova)

> Spec çalışma. Kaynak: gurkanturan.com (erkek kuaförü, Pzt-Cmt 10:00-22:00). `[...]` alanlarını görüşmeden önce doğrulayın.

## Girdi formu (doldurulmuş)
- **Ürün/Hizmet:** Erkek saç kesimi (fade, skin fade), sakal tasarımı, bakım. Teklif: `[ÖĞRENCİ İNDİRİMİ VAR MI? / İLK GELİŞ İNDİRİMİ?]`
- **Hedef kitle:** 18-32 yaş erkekler. Ege Üniversitesi öğrencileri (özellikle İzmir'e yeni taşınanlar), Bornova'da çalışan beyaz yakalılar.
- **Acı noktası:** "Yeni şehirde saçımı kime emanet edeceğim?" Fotoğraf göstersen bile istediğin kesimin çıkmaması. Ders veya iş sonrası akşam açık iyi berber bulamamak (bu işletmenin 22:00'ye kadar açık olması bir avantaj, saatleri doğrulayın).
- **Üretim modu:** Hibrit
- **Platform/Süre:** TikTok (öncelikli) ve Reels, 9:16, 18-22 sn

---

## 1) 3 Hook (ilk 3 saniye)

| # | Konuşma / ekran yazısı | Görsel aksiyon | Neden çalışır |
|---|---|---|---|
| A | **"İzmir'e taşındığımdan beri 3 berber değiştirdim. Bu dördüncüsü."** | Genç adam koltukta, saçı dağınık ve uzamış, kameraya bıkkın bakış. | Yeni gelen öğrencinin gerçek derdi. Sonunda ne olacağı merak edilir, izleme süresi artar. |
| B | **"Berbere 'kısa olsun ama çok da kısa olmasın' dedim."** | Ayna yansıması, berber makineyle başlıyor. Adam gözlerini kapatıyor (komik gerilim). | Herkesin söylediği bir cümle, bu yüzden yorum ve paylaşım tetikler. |
| C | **(Konuşmasız) Hızlı öncesi → sonrası geçişi, bas düşüşüyle (beat drop)** | 0.5 sn dağınık saç → el şaklatma geçişi → keskin fade, yandan profil. | TikTok'ta dönüşüm geçişleri en çok yeniden izlenen format. |

---

## 2) Sahne sahne senaryo (~20 sn, Hook A)

| Sahne | Süre | Görüntü | Konuşma | Ekran yazısı |
|---|---|---|---|---|
| 1 · Hook | 0-3 sn | Koltukta dağınık saç, el kamerası (arkadaşı çekiyor) | "İzmir'e taşındığımdan beri 3 berber değiştirdim. Bu dördüncüsü." | 4. berber. son şans. |
| 2 · Problem | 3-6 sn | Telefonda eski kötü kesim fotoğrafları kaydırılıyor | "Hepsine aynı fotoğrafı gösterdim, hepsi başka bir şey yaptı." | gösterdiğim vs aldığım 💀 |
| 3 · Keşif | 6-12 sn | Berber fotoğrafa bakıp soru soruyor, makine yakın çekimi, fade geçişinin detayı, sakal hattında jilet | "Bu adam önce 10 dakika soru sordu. 'Okulda mı, işte mi, kaç haftada bir geliyorsun?' diye. Sonra başladı." | önce danışma, sonra makine |
| 4 · Sonuç | 12-16 sn | Berber aynayı arkaya tutuyor, adam başını çeviriyor, profil ve ense yakın çekimi, gülümseme | "...Tamam. Kardeşim tamam. Fotoğraftaki bu." | 🎯 |
| 5 · Sosyal kanıt | 16-18 sn | Dükkanda sırada bekleyen başka müşteriler ya da gerçek Google yorumu ekran görüntüsü | "Akşam 9'da bile sıra vardı, boşuna değilmiş." | `[GERÇEK PUAN / YORUM]` |
| 6 · CTA | 18-20 sn | Dışarıda, dükkan önünde selfie | "Bornova'daysan, Avcılar Next'te. Akşam ders çıkışı bile gidebiliyorsun." | 📍 Avcılar Next · 22:00'ye kadar · #reklam |

**Caption:**
> 4 berber sonra nihayet 🙏 Ege'liler buraya gelsin #reklam #bornova #izmirberber #fade #egeüniversitesi #bornovaberber

---

## 3) Teknik promptlar

### A) AI video promptları (pitch demosu)
**Not:** Dönüşüm videolarında öncesi ve sonrası **aynı yüz** olmalı. Tek bir karakter görseli üretin, "öncesi" ve "sonrası" saç stillerini image edit ile (Nano Banana / Flux Kontext) aynı görselden türetin, sonra her ikisini de image-to-video'ya verin.

**Karakter referansı:**
```
Candid smartphone photo, Turkish man, 21, university student, olive skin with natural texture and a few blemishes, thick dark hair grown out and messy, light stubble, wearing a black oversized hoodie, sitting in a barber chair, warm tungsten barbershop light, mirror behind, iPhone back camera, slight grain, unretouched
```
**"Sonrası" görsel düzenlemesi:**
```
Same man, same clothes and lighting, hair now a sharp mid skin fade with textured crop on top, clean beard line, keep face identical
```

**Sahne 1 — Hook (Kling / Seedance, i2v, 3 sn):**
```
Vertical 9:16 handheld phone shot filmed by a friend, the young man (reference, messy hair) sits in a barber chair and looks at camera with a tired, sarcastic expression, slight camera shake, warm barbershop lighting, background slightly busy with bottles and mirrors, authentic UGC, no logos, no text
```

**Sahne 3 — Keşif (Kling / Veo, 5 sn):**
```
Extreme close-up vertical shot, barber's hand holding clippers creating a skin fade on the side of the head, tiny hair clippings falling, then a straight razor tracing the beard line, shallow depth of field, warm practical lights, handheld micro-movement, ultra-realistic hair and skin detail
```

**Sahne 4 — Sonuç (Veo 3, sesli, 4 sn):**
```
Vertical shot, the barber holds a hand mirror behind the young man (reference, now with fresh skin fade), he turns his head left and right, breaks into a big grin and says in Turkish: "Tamam. Kardeşim tamam.", natural reaction, barbershop ambience, handheld, realistic
```

**Hook C geçişi (Seedance / Kling, 2 sn + 2 sn):** Önce "öncesi" görselinden *"he snaps his fingers toward the camera"*, sonra "sonrası" görselinden *"he turns his head to show the side profile, confident smirk"*. İki klibi parmak şaklatma karesinden birleştirin.

**Negatif prompt:** `studio lighting, plastic skin, beauty filter, logo, text, watermark, morphing face, extra ears, blurry hair`

### B) Gerçek çekim listesi
- **Model:** Gerçek bir müşteri (yazılı izinle) ya da gönüllü bir öğrenci arkadaş. Saçının 4-5 hafta uzamış olması ideal.
- **Işık:** Dükkanın kendi sıcak ışığı yeterli. Aynaya yansıyan telefonu kadraja almayın.
- **Çekim listesi:**
  1. Koltukta "öncesi" hook'u (5 tekrar)
  2. Telefon ekranında eski fotoğraflar (ekran kaydı)
  3. Danışma anı (berberin yüzü ve fotoğrafa bakışı)
  4. Makine ve fade yakın çekimi (makro mod)
  5. Jilet ve sakal hattı yakın çekimi
  6. Ayna ile gösterme ve tepki (**tek seferde, gerçek tepki**, tekrar yaptırmayın)
  7. Akşam saatinde sıranın veya kalabalığın genel planı
  8. Dükkan önünde selfie CTA
- **Hook C için:** Tripod ve sabit kadraj. Öncesi ve sonrası aynı noktadan, aynı ışıkla çekilmeli.
- **Ses:** Makine sesini ASMR olarak koruyun, ama konuşma anlarında müziği kısın.
