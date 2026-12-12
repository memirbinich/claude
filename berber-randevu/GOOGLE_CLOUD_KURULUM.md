# Google Cloud'a ücretsiz kurulum (Claude in Chrome için talimat)

Bu dosya, tarayıcıyı kullanabilen bir Claude oturumuna (Claude in Chrome veya
yerel Claude oturumu) verilmek için yazıldı. Amaç: berber randevu sitesini
Google Cloud'un ücretsiz e2-micro sunucusunda yayına almak.

## Kurallar (Claude için)

- **Kart, kimlik, şifre, token bilgilerini ASLA sen girme ve sohbete yazdırma.**
  Bu alanlara gelince dur ve kullanıcıya "şimdi sen gir" de.
- Ödeme/onay butonlarına (Start free trial, Activate, Upgrade) kullanıcıya
  sormadan basma.
- Ücretsiz kotaya uymayan bir ayar seçme (aşağıdaki tabloya birebir uy).
- Kullanıcı Türkçe konuşuyor, ona Türkçe ve kısa yaz.

## Adım 1 — Google Cloud hesabı

1. https://console.cloud.google.com/freetrial aç.
2. Ülke: **Türkiye**. Kart bilgilerini **kullanıcı** girer.
3. Konsol açılınca proje otomatik oluşur ("My First Project").

## Adım 2 — DuckDNS adresi

1. https://www.duckdns.org aç, kullanıcı Google ile giriş yapar.
2. Bir alt alan adı ekle (örn. `emirberber`) → **add domain**.
3. Sayfadaki **token**'ı kullanıcı kendisi bir kenara kopyalar (sen okuma/yazma).

## Adım 3 — Sunucuyu oluştur (Cloud Shell)

1. https://console.cloud.google.com/?cloudshell=true aç. "Authorize" çıkarsa
   kullanıcıya onaylat.
2. Cloud Shell'e şu komutu yapıştır ve çalıştır (soru sorarsa `Y`):

```bash
gcloud services enable compute.googleapis.com && gcloud compute instances create berber --zone=us-central1-a --machine-type=e2-micro --image-family=ubuntu-2404-lts-amd64 --image-project=ubuntu-os-cloud --boot-disk-size=30GB --boot-disk-type=pd-standard --tags=http-server,https-server; gcloud compute firewall-rules create web-izin --allow=tcp:80,tcp:443 --target-tags=http-server,https-server
```

Not: `web-izin` kuralı zaten varsa "already exists" hatası normaldir, sorun değil.

Komut çalışmazsa aynı şeyi arayüzden yap (Compute Engine → VM instances →
Create instance):

| Ayar | Değer |
|---|---|
| Name | `berber` |
| Region / Zone | `us-central1` / `us-central1-a` |
| Machine type | `e2-micro` |
| Boot disk | Ubuntu 24.04 LTS (x86/64), **Standard persistent disk**, 30 GB |
| Firewall | Allow HTTP ✔, Allow HTTPS ✔ |

## Adım 4 — Siteyi kur

1. Cloud Shell'de:

```bash
gcloud compute ssh berber --zone=us-central1-a
```

   Passphrase sorarsa iki kez boş Enter.
2. Sunucuya bağlanınca:

```bash
curl -fsSL https://raw.githubusercontent.com/memirbinich/claude/claude/hopeful-pascal-u669u6/berber-randevu/scripts/kurulum.sh | bash
```

3. Betik 6 soru sorar. **Cevapları kullanıcı yazar** (sen yazma):
   site adresi (`xxx.duckdns.org`), DuckDNS token, Gmail adresi,
   Gmail uygulama şifresi, işletme adı, panel şifresi.
4. 5–10 dakika sonra site adresi ve `/admin` panel adresi ekrana yazılır.
   Tarayıcıda açıp çalıştığını kontrol et.

## Adım 5 — Bütçe uyarısı

https://console.cloud.google.com/billing/budgets → **Create budget** →
tutar **1 $** → eşikler %50 ve %100 → kaydet.

## Hatırlatma

- 90 gün sonra Google "hesabı yükselt" der; yükseltilmezse sunucu durur.
  Yükseltince e2-micro yine ücretsiz kalır.
- Hata olursa ekrandaki hata metnini kullanıcıya göster; şifre/token içeriyorsa
  o kısmı gizle.
