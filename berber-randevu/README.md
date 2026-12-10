# ✂️ Berber Online Randevu

Herhangi bir berber için kurulabilen online randevu sayfası + işletme paneli.
Tek sunucuda birden fazla berber barındırılabilir; her biri kendi adresini alır (`siteniz.com/ali-usta`).

## Özellikler

**Müşteri sayfası (`/<işletme-adresi>`)**
- İşletme kartı: puan, “şu an açık / kapalı” durumu, Ara · WhatsApp · Yol tarifi butonları
- Hizmet listesi (süre, fiyat, indirimli paketler “kazanç” etiketiyle öne çıkar)
- Değerlendirmeler, harita (OpenStreetMap), iletişim, haftalık çalışma saatleri
- SSS ve tanıtım metni + schema.org `BarberShop` verisi (Google için)
- Karanlık mod, paylaş butonu, mobil öncelikli tasarım

**Randevu akışı:** Hizmet → Tarih/Saat → Bilgi → Onay → Tamam
- 14 günlük tarih şeridi, saatler “Müsait / Dolu / Kapalı” olarak gösterilir
- Gün doluysa “İlk uygun randevu” önerisi
- Hizmet süresine göre çakışma kontrolü, aynı anda kaç koltuk çalıştığı (kapasite) ayarı
- Telefon doğrulama (+90 5XX), randevu koşulları onayı, spam için gizli alan + istek sınırı
- Aynı saate iki kişi aynı anda basarsa sadece biri alır (veritabanı işlemi ile)
- Başarı ekranında “Takvime ekle” ve randevu detay/iptal bağlantısı

**E-postalar**
- Müşteriye: onay (+ `.ics` takvim daveti ve iptal bağlantısı), iptal bildirimi, “Geldi” işaretlenince değerlendirme isteği
- İşletmeye: yeni randevu ve müşteri iptali bildirimi
- SMTP ayarlanmamışsa e-postalar `data/outbox/` klasörüne `.eml` dosyası olarak yazılır (test için)

**Müşteri randevu sayfası (`/r/<kod>`)**: detay, tek tıkla iptal, yıldızlı değerlendirme.

**İşletme paneli (`/admin`)**
- Günlük randevu listesi, günlük / haftalık / aylık sayı ve ciro
- Geldi / Gelmedi / İptal / Geri al; telefon ve WhatsApp kısayolları
- Elden (telefonla / kapıdan) randevu ekleme, mola-izin için saat kapatma
- Hizmet ekleme/düzenleme (fiyat, eski fiyat, süre, sıra, aktif)
- İşletme bilgileri, konum, tema rengi, randevu koşulları, çalışma saatleri,
  saat aralığı, kaç gün ileriye randevu, koltuk sayısı, en az kaç dk önceden

## Kurulum

Gereken: **Node.js 22.5+** (veritabanı Node'un yerleşik SQLite'ı; ayrıca veritabanı kurmak gerekmez).

```bash
cd berber-randevu
npm install
cp .env.example .env      # sonra .env dosyasını düzenleyin
npm run seed              # /ornek-berber demo işletmesini oluşturur (şifre: demo1234)
npm start                 # http://localhost:3000/ornek-berber
```

Panel: `http://localhost:3000/admin` → işletme adresi `ornek-berber`, şifre `demo1234`.

## Yeni berber ekleme

```bash
npm run new-business -- --name "Ali Usta Berber" --password "guclu-bir-sifre" \
  --phone "+905321234567" --email sahip@ornek.com --district Konak --city İzmir
```

Çıktıdaki adres (`/ali-usta-berber`) berberin müşterilerine vereceği bağlantıdır.
Hizmetler, saatler, konum ve renk panelden düzenlenir.

## Gerçek e-posta gönderimi (Gmail ile test)

1. Google Hesabı → Güvenlik → **2 Adımlı Doğrulama**'yı açın.
2. Aynı sayfada **Uygulama şifreleri** → yeni şifre oluşturun (16 haneli).
3. `.env` dosyasına yazın:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=adresiniz@gmail.com
SMTP_PASS=xxxxxxxxxxxxxxxx
MAIL_FROM=adresiniz@gmail.com
OWNER_EMAIL=adresiniz@gmail.com
```

4. Sunucuyu yeniden başlatın, sayfadan bir randevu alın: hem müşteri onayı hem işletme bildirimi gelir.

## Yayına alma

Adım adım rehber: **[YAYINLAMA.md](YAYINLAMA.md)** (Render ile tek tık ya da VPS'te Docker + otomatik HTTPS).

- `BASE_URL` gerçek alan adınız (`https://...`) olmalı; bu durumda `SESSION_SECRET` zorunludur, yoksa sunucu açılmaz.
- Veritabanı, yedekler ve e-posta kutusu `/data` (Docker) veya `data/` klasöründedir; kalıcı diskte olmalı.
- Sağlık kontrolü: `/healthz`. Sunucu kapanırken açık istekleri bitirir ve veritabanını düzgün kapatır.

## Fotoğraflar

Panel → **Fotoğraflar**: logo, kapak fotoğrafı ve en fazla 24 fotoğraflık "Çalışmalarımız" galerisi (sürükle-bırak, çoklu seçim,
açıklama, sıralama). Müşteri sayfasında galeri büyütülerek kaydırılabilir.
- Her fotoğraf sunucuda yeniden işlenir: küçültülür, WebP'ye çevrilir, **konum (GPS) ve diğer EXIF bilgileri silinir**
- Sadece gerçek JPG/PNG/WebP/HEIC kabul edilir (uzantıya değil dosyanın içeriğine bakılır), en fazla 8 MB
- Dosyalar `data/uploads/` klasöründe; günlük yedeğe dahildir

## Hatırlatmalar ve gelmeyen müşteriler

- Müşteriye randevudan **1 gün** ve **2 saat önce** hatırlatma e-postası (yol tarifi + iptal bağlantısıyla). Her biri bir kez gider;
  son dakika alınan randevularda anlamsız hatırlatma gönderilmez. Panelden kapatılabilir.
- Panelde "Gelmedi" işaretlenen müşterinin yanında **"⚠ N kez gelmedi"** uyarısı görünür.
- Belirli sayıda (varsayılan 3) gelmeyen numara online randevu alamaz, "işletmeyi arayın" mesajı görür. 0 yapılırsa kapanır.

## Güvenlik

- Panel şifreleri `scrypt` ile saklanır; en az 10 karakter, harf + rakam, yaygın şifreler reddedilir
- Varsayılan/zayıf şifreyle girişte panelde uyarı çıkar; **Güvenlik** sekmesinden şifre değiştirilir
- 5 hatalı girişte hesap 15 dk kilitlenir (her turda süre ikiye katlanır, en fazla 24 saat) — IP değiştirmek işe yaramaz
- Şifre değişince / "Tüm cihazlardan çıkış" ile diğer tüm oturumlar anında geçersiz olur
- Oturum çerezi imzalı, `HttpOnly`, `SameSite=Strict`, HTTPS'te `Secure`
- Başka siteden gelen yazma istekleri reddedilir (CSRF), sıkı Content-Security-Policy (satır içi script yok), HTTPS'te HSTS
- İstek sınırlama (randevu, giriş, iptal); bellek kullanımı sınırlı
- Her gün otomatik veritabanı yedeği `data/backups/` (son 14 gün). Elle: `npm run backup`
- Ters proxy (Nginx, Render vb.) arkasında `.env` içine `TRUST_PROXY=1` yazın; aksi halde yazmayın

## KVKK

- Her işletme için otomatik **Aydınlatma Metni**: `/<işletme-adresi>/kvkk` (veri sorumlusu, amaçlar, hukuki sebep, aktarım, saklama süresi, m.11 hakları, başvuru yolu)
- Randevu formunda ve e-postalarda aydınlatma metnine bağlantı; ayrı bir "açık rıza" istenmez (randevu hizmeti m.5/2-c kapsamında)
- Müşteri bilgilerini tarayıcıda hatırlama **isteğe bağlı** ("Bilgilerimi bu cihazda hatırla")
- Saklama süresi (varsayılan 12 ay) dolan randevularda ad, telefon, e-posta ve not otomatik anonimleşir; ciro istatistikleri korunur
- Panel → Güvenlik → **KVKK**: telefon numarasıyla müşteri verisini bulma, JSON olarak indirme ve silme (anonimleştirme)
- Panelde "Resmi unvan" ve "Müşterilerin göreceği e-posta" alanlarını doldurun; metinde bunlar görünür

> Metin genel bir şablondur. Yayına almadan önce bir hukukçuya göz attırmanız önerilir.

## Yasal ve erişilebilirlik kontrol listesi

| Konu | Durum |
|---|---|
| Gizlilik politikası | KVKK Aydınlatma Metni (`/<adres>/kvkk`), otomatik oluşturulur |
| Kullanım koşulları / iade | `/<adres>/kosullar`: ödeme işletmede, online ödeme ve iade yok, iptal, gelmeme kuralı, yorum kuralları |
| Çerez politikası ve onayı | Takip/analiz çerezi yok → onay penceresi gerekmez; kullanılan her şey KVKK sayfasında listelenir |
| Form onayı | Randevu koşulları onay kutusu + aydınlatma bağlantısı; "bilgilerimi hatırla" isteğe bağlı |
| Sadece gerekli veri | Ad + telefon zorunlu, e-posta ve not isteğe bağlı; eski kayıtlar otomatik anonimleşir |
| Analitik | Yok |
| Üçüncü taraf içerik | Harita tıklayınca yüklenir (önce IP paylaşılmaz); yazı tipi/script CDN'i yok |
| Erişilebilirlik | axe-core (WCAG 2 A/AA) taramasında açık ve koyu temada **0 hata**; klavye ile kullanım, Esc, odak yönetimi, ekran okuyucu etiketleri |
| Sahte yorum | Yorum sadece gerçekleşmiş randevunun kişisel bağlantısıyla yapılır; işletme yorum yazamaz; "✓ Randevulu müşteri" rozeti |
| İşletme bilgileri (6563) | Unvan, adres, telefon, e-posta, vergi/MERSİS no sayfa altında |
| Fotoğraf telif / müşteri izni | Panelde yükleme öncesi uyarı; GPS/EXIF silinir |
| Otomatik karar (KVKK m.11) | Gelmeme engeli metinlerde açıklanır, itiraz yolu belirtilir |

Demo işletme (`npm run seed`) örnek yorumlar içerir ve sayfada **DEMO** uyarısı gösterir; gerçek işletmede asla örnek yorum eklemeyin.

> Bu metinler genel şablonlardır ve hukuki danışmanlık yerine geçmez; yayından önce bir avukata göstermeniz önerilir.

## Testler

```bash
npm test
```

Randevu oluşturma, çift randevu engeli, süre çakışması, iptal, doğrulama, panel girişi / sahte çerez, saat kapatma ve e-postalar test edilir.

## Yapı

```
src/server.js   API + sayfa yönlendirmeleri
src/slots.js    Müsait saat hesaplama
src/mail.js     E-posta şablonları ve gönderim
src/db.js       SQLite şeması
public/         Müşteri sayfası, randevu sihirbazı, panel (bağımlılıksız JS)
scripts/        seed ve yeni işletme ekleme
```
