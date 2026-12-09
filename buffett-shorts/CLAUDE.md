# Buffett Shorts — script yazım ve prodüksiyon kuralları

Faceless, İngilizce, Warren Buffett temalı kişisel finans/yatırım short'ları.
Kaynak materyal: Berkshire Hathaway hissedar mektupları (1977+, berkshirehathaway.com)
ve CNBC Warren Buffett Archive (1994+ yıllık toplantı Q&A'ları, buffett.cnbc.com).
Bu dosya, kullanıcının verdiği prodüksiyon playbook'unun kurallarını tutar.

## ÖNEMLİ — Warren Buffett 1 Aralık 2026'da, 96 yaşında vefat etti

Playbook şimdiki zamanla yazılmıştı ("still lives", "he talks slow", "every
answer he's ever given"). Bu artık YANLIŞ. KURAL: her script GEÇMİŞ ZAMANLA
yazılır. Ölümü çok yeni (script yazım tarihi itibariyle ~1 hafta önce) —
göz ardı edilmez, her scriptte doğal bir yerde (genelde hook'un hemen
sonrasında) kısaca ve saygılı biçimde geçer ("who died earlier this month",
"before he passed away"), dramatize edilmez, istismar edilmez. Bu hem doğruluk
hem güncellik (şu an zaten gündemde) açısından doğru yaklaşım.

## Format kuralları (playbook'tan)

- Süre: 25-35 saniye. VO: 65-90 kelime.
- Açılış: izleyiciye maliyeti/sonucu olan bir cümleyle başla (hook burada).
- Buffett'ın "cevabı" (asıl rakam/alıntı) sona saklanır, son birkaç saniyede.
- Sert kesişle biter, outro YOK.
- Ses: sakin, yaşlı bir Amerikan sesi (ElevenLabs). 16 yaşında bir TikTok
  sesiyle index fonu anlatmak güveni anında kırar.
- Görsel kural: ekrandaki her klip, o anda söylenen cümleyi desteklemeli.
  Toplantı kayıtlarını ASLA klip olarak kullanma (reused-content flag riski).
  Bunun yerine: kamuya açık fotoğraflar, haber başlıkları, borsa grafikleri,
  1958 evi gibi gerçek görseller.

## Doğrulama kuralı (bu projenin no-fabrication standardı)

Her iddia en az bir bağımsız kaynaktan doğrulanır (research_note'ta
belgelenir). Kaynaklar arasında rakam/kelime farkı varsa en sağlam/tutarlı
versiyon kullanılır ve fark research_note'ta not edilir. Doğrulanamayan bir
"viral" / "en çok" / süper-latif iddia KULLANILMAZ.

## 4 Kanal

- Kanal 1 — Investing & Index Funds
- Kanal 2 — Debt, Credit Cards & Car Loans
- Kanal 3 — What Billionaires Refuse to Spend Money On
- Kanal 4 — Houses & Big Purchases

Bir açı tuttuğunda (iyi performans), aynı açı farklı hook'larla 4 kanala da
uyarlanır. Her script JSON'unda `"channel"` alanı hangi kanala ait olduğunu
belirtir.

## Görsel eşleştirme (playbook'tan)

- index funds → yükselen S&P 500 grafiği (gerçek veriden üretilmiş)
- credit cards → kart okutma / checkout ekranı
- car loans → bayi/galeri görüntüsü
- houses → anahtar teslimi / 1958 evi
- ucuz alışkanlıklar → McDonald's drive-thru, eski Cadillac

Marka/logo kullanımında dikkatli ol: gerçek ama jenerik temsiller tercih et
(ör. McDonald's'ın kendi logosunu birebir göstermek yerine jenerik bir
"fast-food drive-thru" görseli), haber/yorum amaçlı kullanım makul olsa da
gereksiz risk alınmaz.

## Ses/TTS durumu

ElevenLabs henüz bu ortamda kurulu değil (ELEVENLABS_API_KEY ve
ELEVENLABS_VOICE_ID ortam değişkenleri gerekiyor, render.py'de zincirin
başında). Onlar yoksa sırasıyla OpenAI TTS -> gTTS -> edge-tts'e düşülür.
Kullanıcı onayından sonra: ya ElevenLabs anahtarı sağlanır, ya da kullanıcı
kendi kaydettiği VO mp3'ünü audio/vo/<id>.mp3 olarak yükler (diğer
projelerdeki gibi) ve render.py onu kullanır.

İngilizce videolar: gTTS (`lang='en'`, varsayılan `translate.google.com`
host'u — `tld` override'ı KULLANMA, allowlist dışı bir host'a düşüyor).

Türkçe videolar: gTTS'in Türkçe sesi kadın, kullanıcı erkek ses istedi.
Çözüm: edge-tts + `tr-TR-AhmetNeural` (Microsoft, erkek, nötr/sakin tonlu).
Bu ortamda edge-tts'in kendi SSL context'i sertifika doğrulaması
`certifi.where()`'e sabitlenmiş (`edge_tts/network.py`), bu proxy'nin
kendi CA'sını (`/root/.ccr/ca-bundle.crt`) görmediği için elle
yamalanması gerekiyor:

```python
import ssl
import edge_tts.network as network
import edge_tts.communicate as communicate
ctx = ssl.create_default_context(cafile="/root/.ccr/ca-bundle.crt")
network.SSL_CTX = ctx
communicate.SSL_CTX = ctx
import edge_tts  # bundan SONRA kullan
```

Sahne sahne sentezleyip aralara ~0.9sn sessizlik koyup ffmpeg concat ile
birleştirme yöntemi (gTTS için de aynısı kullanılıyor) — render.py'nin
sessizlik-tabanlı sahne senkronu buna göre çalışıyor.

## Render.py

parfum-videolari'nden kopyalandı (sessizlik-tabanlı senkron, ASS karaoke
altyazı, sahne/ikon/ürün/timeline şablonları). `note_icon`, `product_image`,
`price_tag`, `timeline` alanları bu proje için kullanılmayabilir ama
pipeline'da zararsız — kullanılacaksa (ör. bir rakam karşılaştırması için
"timeline" tarzı bir animasyon) olduğu gibi çalışır.
