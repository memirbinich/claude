# Siteyi İnternete Açma Rehberi

İki yol var. **Kolay olan Render** (sunucu bilgisi gerekmez, ~7$/ay).
**Ucuz olan VPS** (~4–5€/ay, biraz terminal bilgisi ister). İkisi de HTTPS (kilit simgesi) ile çalışır.

---

## Hazırlık (iki yol için de)

1. **Alan adı alın** (isteğe bağlı ama önerilir): ör. `berberrandevu.com`
   — Natro, İsimtescil, Cloudflare, Namecheap… Yıllık ~300–500₺.
2. **Gmail uygulama şifreniz** hazır olsun (kurulumdaki 5. adım).
3. Uzun rastgele bir **SESSION_SECRET** üretin (Render bunu kendisi üretir):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## Yol 1: Render.com (önerilen, en kolay)

1. https://render.com → GitHub hesabınızla kaydolun.
2. Sağ üstten **New → Blueprint** seçin, `memirbinich/claude` deposunu bağlayın.
   - Render deponun kökündeki `render.yaml` dosyasını otomatik bulur.
   - Dal (branch) olarak `claude/hopeful-pascal-u669u6`'yı (veya birleştirdiyseniz `main`'i) seçin.
   - Depo gizli (private) ise Render, GitHub'da bu depoya erişim izni ister: **"Only select repositories" → claude** seçip onaylayın.
3. Sizden şu değerler istenecek:
   | Ad | Değer |
   |---|---|
   | `BASE_URL` | Şimdilik Render'ın verdiği adres, ör. `https://berber-randevu.onrender.com` |
   | `SMTP_USER` | Gmail adresiniz |
   | `SMTP_PASS` | Gmail uygulama şifreniz (boşluksuz) |
   | `MAIL_FROM` | Gmail adresiniz |
4. **Apply**'a basın. 3–5 dakika içinde site açılır.
5. **İlk berberi oluşturun:** Render panelinde servisinize girin → **Shell** sekmesi → şunu yazın:

```bash
npm run new-business -- --name "Ali Usta Berber" --password "GucluSifre2026" --email aliusta@gmail.com --phone "+905321234567"
```

6. `https://...onrender.com/ali-usta-berber` adresini açın. Panel: `/admin`.

**Kendi alan adınızı bağlamak:** Render → servis → **Settings → Custom Domains → Add**. Render size bir kayıt (CNAME/A) gösterir;
alan adını aldığınız firmanın DNS ayarlarına bunu ekleyin. Sonra `BASE_URL`'i `https://alanadiniz.com` yapın.

> Not: `render.yaml` kalıcı disk kullandığı için **Starter** plan seçili. Ücretsiz planda disk olmadığından
> her yeniden başlatmada tüm randevular silinir — ücretsiz planı kullanmayın.

---

## Yol 2: Kendi sunucunuz (VPS)

Hetzner, DigitalOcean, Contabo, Turhost vb. — **Ubuntu 24.04**, en küçük paket yeterli.

1. Alan adınızın DNS'inde bir **A kaydı** oluşturup sunucunun IP adresini yazın.
2. Sunucuya bağlanın (sağlayıcı size IP ve şifre verir):

```bash
ssh root@SUNUCU_IP
```

3. Docker'ı kurun:

```bash
curl -fsSL https://get.docker.com | sh
```

4. Kodu indirin:

```bash
git clone -b claude/hopeful-pascal-u669u6 https://github.com/memirbinich/claude.git && cd claude/berber-randevu
```

5. Ayar dosyasını oluşturun ve düzenleyin:

```bash
cp .env.example .env && nano .env
```

   - `BASE_URL=https://alanadiniz.com`
   - `SESSION_SECRET=` (yukarıda ürettiğiniz değer)
   - `SMTP_...` satırları (Gmail)
   - Kaydetmek için `Ctrl+O`, Enter, çıkmak için `Ctrl+X`.

6. Başlatın (alan adınızı yazın):

```bash
DOMAIN=alanadiniz.com docker compose up -d --build
```

7. İlk berberi oluşturun:

```bash
docker compose exec app npm run new-business -- --name "Ali Usta Berber" --password "GucluSifre2026" --email aliusta@gmail.com
```

8. `https://alanadiniz.com/ali-usta-berber` hazır. HTTPS sertifikası otomatik alınır.

**Güncelleme (yeni kod geldiğinde):**

```bash
git pull && DOMAIN=alanadiniz.com docker compose up -d --build
```

**Yedekler:** Her gün otomatik alınır, `app-data` diskinde `/data/backups` klasöründe durur. Bilgisayarınıza indirmek için:

```bash
docker compose cp app:/data/backups ./yedekler
```

---

## Yayından sonra kontrol listesi

- [ ] `/healthz` adresi `{"ok":true}` gösteriyor
- [ ] Test randevusu aldım, onay maili geldi
- [ ] Panelde **Güvenlik** sekmesinden güçlü bir şifre belirledim
- [ ] **İşletme & Saatler**'de resmi unvan, adres, konum, telefon, çalışma saatleri doğru
- [ ] KVKK sayfasını (`/berber-adi/kvkk`) okudum
- [ ] Google İşletme Profili'ne ve Instagram biyografisine randevu bağlantısını ekledim
- [ ] Gmail günlük ~500 mail sınırı var; çok berber/çok randevu olursa Brevo, Mailgun gibi bir e-posta servisine geçin
  (sadece `SMTP_*` ayarlarını değiştirmek yeterli)
