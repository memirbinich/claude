# Takip — beslenme, uyku ve antrenman

Kişisel takip uygulaması. Bilgisayarında çalışır, aynı Wi-Fi'deki telefonundan tarayıcıyla girersin.
Python + FastAPI + SQLite, sade HTML/JS (dış CDN yok, her şey yerelde).

## Kurulum ve başlatma (tek komut)

Gerekli: Python 3.10+.

1. `.env.example` dosyasını `.env` olarak kopyala ve düzenle:
   ```
   APP_PIN=senin-pinin
   ANTHROPIC_API_KEY=sk-ant-...
   ```
   API anahtarı yalnızca bu dosyada durur, koda gömülü değildir. `.env` git'e eklenmez.
2. Başlat:
   - **Windows:** `baslat.bat` dosyasına çift tıkla
   - **macOS / Linux:** `./baslat.sh`

İlk çalıştırmada `.venv` sanal ortamını kurup bağımlılıkları yükler (`.env` yoksa onu da oluşturur ve durur).
Sonra terminalde şunu görürsün:

```
  Bu bilgisayardan : http://localhost:8000
  Telefondan       : http://192.168.1.23:8000
```

Telefonda bu adresi aç, PIN'i gir. İpucu: tarayıcı menüsünden **"Ana ekrana ekle"** dersen uygulama gibi açılır.

> Telefon bağlanamıyorsa: bilgisayarın güvenlik duvarı 8000 portuna izin vermiyor olabilir.
> Windows ilk açılışta "Erişime izin ver" sorarsa **Özel ağlar** için izin ver.

Elle başlatmak istersen: `pip install -r requirements.txt` ve `python run.py`.

## Bilgisayar açılınca otomatik başlatma

**Windows**
1. `Win + R` → `shell:startup` yaz → Enter (Başlangıç klasörü açılır).
2. `baslat.bat` dosyasına sağ tık → *Kısayol oluştur* → kısayolu bu klasöre taşı.
   (Pencere görünmesin istersen: Görev Zamanlayıcı → *Temel Görev Oluştur* → Tetikleyici: *Oturum açtığımda*
   → Eylem: *Program başlat* → `baslat.bat`, "Başlama yeri" alanına proje klasörü.)

**macOS** — `~/Library/LaunchAgents/com.takip.plist` dosyası oluştur (yolu kendi klasörünle değiştir):
```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>com.takip</string>
  <key>ProgramArguments</key><array><string>/Users/KULLANICI/saglik-takip/baslat.sh</string></array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>/tmp/takip.log</string>
  <key>StandardErrorPath</key><string>/tmp/takip.log</string>
</dict></plist>
```
Sonra: `launchctl load ~/Library/LaunchAgents/com.takip.plist`

**Linux (systemd, kullanıcı servisi)** — `~/.config/systemd/user/takip.service`:
```ini
[Unit]
Description=Takip
After=network-online.target

[Service]
ExecStart=/home/KULLANICI/saglik-takip/baslat.sh
Restart=on-failure

[Install]
WantedBy=default.target
```
Sonra: `systemctl --user enable --now takip` (oturum açmadan da çalışsın istersen: `loginctl enable-linger $USER`).

Bilgisayarın uykuya geçmemesi gerekir; uykudayken telefondan erişilemez.

## Özellikler

**Yemek** — üstte kalan kcal / protein / karbonhidrat / yağ çubukları. Hedefler *Ayarlar*'dan değişir
(varsayılan 2250 kcal, 170 g protein, 235 g karbonhidrat, 70 g yağ).
- **✍️ Gram:** `250 g tavuk göğsü, 500 g pişmiş makarna, 2 yumurta` gibi yaz. Önce yerel tabloya bakılır
  (`app/foods.py`), tabloda olmayanlar Claude ile hesaplanır. Çiğ/pişmiş belirsizse varsayım sarı ile yazılır
  ve açılır listeden seçersin. Kaydetmeden önce her değer düzenlenebilir.
- **📷 Foto:** tabak fotoğrafı yükle, Claude yemekleri ve porsiyonu tahmin eder. Sonuç **TAHMİNİ** olarak
  belirsizlik aralığıyla (örn. 1100–1400 kcal), varsayımlar ve netleştirme sorularıyla gösterilir;
  cevabını yazıp tekrar analiz ettirebilirsin. Kalemler kaydetmeden önce düzenlenebilir.
  Fotoğraf telefonda küçültülür, sunucuda saklanmaz.
- **⭐ Favori:** listedeki bir kaydın *☆ Favori* butonu ile kaydet, sonra tek dokunuşla ekle.
- Öğün öğün liste (Kahvaltı / Öğle / Akşam / Ara öğün) ve günlük toplam; kayıtlar düzenlenip silinebilir.

**Uyku** — yatış ve kalkış saati, süre otomatik hesaplanır (gece yarısını geçmeyi anlar).
Son 7 günün ortalaması ve çubuk grafik.

**Antrenman** — gün adı (Üst A / Alt A / Üst B / Alt B, Ayarlar'dan değişir), hareket, set, tekrar, ağırlık.
Hareket listesini sen oluşturursun (her hareketi istediğin günlere etiketleyebilirsin). Her set için bir önceki
seansın aynı numaralı setiyle ağırlık/tekrar farkı, ayrıca en iyi set ve toplam hacim farkı gösterilir.

**Günlük** — kilo (7 günlük ortalama ve bir önceki 7 güne göre değişim), supplement işaretleme
(listeyi Ayarlar'dan değiştir), kahve / enerji içeceği / nikotin sayacı (saatiyle).

**Özet** — bugün: kalan kalori ve protein, dün geceki uyku, bugünkü antrenman. Son 7 gün: ortalama kcal ve
protein, ortalama uyku, kilo trendi, antrenman sayısı; ayrıca her gecenin kafein/nikotin kayıtlarıyla o geceki
uykuyu yan yana gösteren tablo.

Üstteki tarih çubuğuyla (◀ ▶ ya da tarihe dokunarak) geçmiş günlere de kayıt girebilirsin.

Uygulama sağlık tavsiyesi vermez, yalnızca girdiğin veriyi ve hesaplamaları gösterir.
Tablo değerleri ve Claude tahminleri yaklaşıktır.

## Veriler ve gizlilik

- Tüm veriler `data/takip.db` (tek SQLite dosyası) içinde, yalnızca bu bilgisayarda. Yedek için bu dosyayı kopyalaman yeter.
- Dışarıya giden tek trafik Anthropic API çağrılarıdır: fotoğraf analizi ve yerel tabloda olmayan besin metinleri.
  Başka veri (uyku, kilo, antrenman vb.) gönderilmez.
- Sunucu yalnızca yerel ağda dinler; modeme port yönlendirmesi yapma. PIN ile korunur
  (5 hatalı denemede 5 dakika kilit), oturum çerezi 1 yıl geçerlidir. PIN'i değiştirirsen tüm oturumlar kapanır.
- Model `claude-opus-5-5` kullanılır; `.env` içinde `ANTHROPIC_MODEL` ile değiştirilebilir.
  Model isteği güvenlik filtresi nedeniyle reddederse, API'nin sunucu tarafı yedek model özelliği
  (`fallbacks: "default"`) devreye girer.

## Dosyalar

```
run.py            başlatıcı (0.0.0.0, yerel IP'yi yazar)
app/main.py       API uç noktaları, PIN girişi
app/db.py         SQLite şeması
app/foods.py      yerel besin tablosu + metin ayrıştırıcı (kendi besinlerini buraya ekleyebilirsin)
app/ai.py         Anthropic API (metin + fotoğraf)
app/static/       arayüz (index.html, style.css, app.js)
```
