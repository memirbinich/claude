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

## TTS — güncel durum (bu oturumda değişti)

Yukarıdaki edge-tts planı bu ortamda ÇALIŞMIYOR: edge-tts WebSocket upgrade
kullanıyor, bu proxy'de WebSocket upgrade desteklenmiyor (rapor edilir,
etrafından dolanılmaz). Kullanıcı kendi VO'sunu sağlamadığında/ElevenLabs'e
yapıştırmadığında varsayılan üretim yolu artık `tools/synthesize_vo.py`
(Piper, yerel/offline/ücretsiz): İngilizce `en_US-ryan-high`, Türkçe
`tr_TR-dfki-medium` (`.tts_models/`, gitignore'da — model dosyaları commit
edilmez). Kullanım: `python3 tools/synthesize_vo.py <video_id>` (id `_tr` ile
bitiyorsa otomatik TR modeli seçer) — audio/vo/<id>.mp3 üretir, render.py'nin
sessizlik-tabanlı senkronuyla uyumlu ~0.9sn sahne arası sessizlik bırakır.

**Kadın ses şikayeti ve ch1-ch7 durumu (bu oturumda bulundu):** ch1-ch6
(Buffett ×4, Bogle, Dalio) hâlâ eski gTTS sesiyle üretilmiş (24000 Hz,
~50kbps — ffprobe imzası); gTTS'in İngilizce varsayılan sesi ve bu projenin
daha önce belgelediği Türkçe sesi kadın. ch7 (Kiyosaki — Rich Dad Poor Dad)
de aynı eski gTTS sesindeydi, kullanıcı "6'dan sonrakiler" dediği için bu
oturumda Piper'a geçirildi (yeniden synthesize + render edildi). ch8'den
itibaren (Kiyosaki bankruptcy ve sonrası) zaten Piper kullanıyordu. Yani
kullanıcı onay verirse ch1-ch6'nın da aynı şekilde Piper'a geçirilmesi
gerekiyor — audio/vo ve output/ gitignore'da olduğu için bu sadece
`tools/synthesize_vo.py <id>` + `python3 render.py <id>` çalıştırmak, kod
değişikliği gerektirmiyor.

## Yayın paketi — HER yeni bölüm için otomatik (bu oturumda eklendi)

Kullanıcı iste­di: her yeni bölüm (EN+TR) render edildikten sonra, SORULMADAN,
şu üçü de otomatik üretilir:

1. **Başlık önerisi** — YouTube Shorts VE TikTok için ayrı ayrı, ilk ~40
   karakterde merak/çelişki kuran bir hook ("X yaptı... ama Y oldu" tarzı),
   videonun içeriğiyle birebir örtüşen (yanıltıcı başlık YASAK — izlenme
   süresini düşürüp algoritmayı cezalandırır). EN+TR ayrı yazılır, birebir
   çeviri değil, her dilde kendi başına çalışan bir hook olmalı.
   **KURAL (netleştirildi — c5'ten itibaren, bu oturumda pekiştirildi):**
   başlıklar sadece script JSON'un `title` alanında sessizce durmaz —
   kullanıcıya episode'u teslim ederken sohbette HER ZAMAN hem İngilizce
   hem Türkçe başlık açıkça yazılı olarak gösterilir (dil fark etmeksizin,
   video EN veya TR olsun, ikisi de verilir). Bu adım unutulduğunda
   kullanıcı tekrar istemek zorunda kalıyor — atlanmaz.
2. **Hashtag seti** — geniş/trend (ör. #moneytok #financetok #personalfinance)
   + konuya özel (ör. #robertkiyosaki #richdadpoordad) karışımı, 4-6 etiket.
   Trend etiketler zamanla değişir — her seferinde körü körüne aynı listeyi
   kopyalamak yerine, büyük bir kampanya öncesi hızlı bir WebSearch ile hâlâ
   aktif olup olmadığı teyit edilir.
3. **Thumbnail** — `tools/make_thumbnails.py` (gerçek kaynak fotoğraf/portre
   üzerine koca kalın başlık + köşede renkli "damga" rozeti, ör. "BANKRUPT",
   "MYTH?"). Yeni bölüm eklerken bu script'e yeni bir `make(...)` çağrısı
   eklenir (id, portre/fotoğraf dosyası, headline, damga metni). Çıktı:
   `assets/thumbnails/<id>.png` (1080x1920, Shorts/TikTok kapak oranı).

Bu üçü de episode'un render'ı tamamlandıktan HEMEN SONRA, kullanıcı ayrıca
istemeden yapılır ve kullanıcıya iletilir.

## Thumbnail çeşitliliği — standart kural (bu oturumda eklendi)

Kullanıcı istedi: AYNI kişinin birden fazla videosu varsa (ör. Buffett'ın
ch1-ch4'ü), her birinin kapağı sadece farklı başlık metniyle değil,
GÖRSEL olarak da birbirinden farklı olmalı — aynı tam-renkli fotoğraf +
aynı düzen + sadece metin değişikliği YETERSİZ.

`tools/make_thumbnails.py`'de bunun için bir `LOOKS` ön-ayar sözlüğü var
(duoton renk tonu, fotoğraf zoom/kadraj odağı, başlık üstte/altta, damga
rozetinin konumu/açısı). `make(video_id, photo_file, headline, stamp_text,
stamp_color, look="...")` çağrısına `look=` parametresiyle bir ön-ayar adı
verilir — her ön-ayar adı sadece BİR videoda kullanılır, aynı kişinin
başka bir videosunda farklı bir ön-ayar seçilir. Mevcut ön-ayarlar:
`classic` (ch1, değiştirilmedi — referans/orijinal görünüm), `duotone_red`,
`duotone_gold_warm`, `cool_teal_closeup`, `mono_noir`, `sepia_vintage`,
`duotone_navy_ice`, `full_color_bold_closeup`. Gerekirse `LOOKS` sözlüğüne
yeni bir ön-ayar eklenebilir (aynı mantıkla: zoom, focus_y, tint, headline
anchor/margin/color, stamp cx/cy/angle).

Gerçek fotoğrafı olmayan konular için `make_icon(...)` kullanılır (o kişinin
sahne ikon arka planı — ör. `icon_dollar_teal`, `icon_book_gold` — üzerine
başlık+damga); bunlar da `headline_anchor`, `headline_margin`, `stamp_cx`,
`stamp_cy`, `stamp_angle` parametreleriyle birbirinden görsel olarak
farklılaştırılır (ör. başlık üstte vs altta, damga döndürülmüş vs düz).

Bu kural her yeni bölüm grubunda otomatik uygulanır — kullanıcı ayrıca
"farklı yap" demeden, SORULMADAN.

## Kitap kapakları — standart kural (bu oturumda eklendi, kullanıcı TEKRARLADI)

Kullanıcı KESİN KURAL: bir sahne (video içinde) veya bir thumbnail belirli bir
KİTAPTAN bahsediyorsa / o kitabı konu alıyorsa, jenerik `icon_book_gold`
ikonu/animasyonu YERİNE o kitabın GERÇEK kapak görseli kullanılır. Telif
kaygısı bu kuralı geçersiz kılmaz — kullanıcı açıkça "telif önemli değil" dedi.
Bu, kişi portreleri için zaten var olan "gerçek fotoğraf varsa kullan" kuralının
kitaplara uzantısıdır.

Uygulama: `tools/make_scenes.py`'de `book_cover_scene(path, accent, box_frac,
cy_frac)` yardımcı fonksiyonu kitabın TAM kapağını (kırpmadan, `box_frac`
oranında küçültülmüş, gölgeli, beyaz çerçeveli) bir kart arka planının
üzerine yerleştirir — `photo_bg()`'nin aksine (ki o, portreler için tam ekran
kırpar), kapaktaki başlık/metin kırpılıp kaybolmasın diye TAM kapak gösterilir.
Her kitap için `assets/source/<kitap>_cover.jpg` + `scene_<kitap>_cover()`
fonksiyonu eklenir (ör. `scene_rich_dad_cover`, `scene_think_and_grow_rich_cover`,
`scene_barefoot_investor_cover`, `scene_simple_path_cover`). Script JSON'da o
kitabın ismen geçtiği sahnelerin `bg` alanı bu yeni sahneye çevrilir.

Thumbnail'lerde de aynı kural: `tools/make_thumbnails.py`'de kitap içerikli
bölümler için `make_icon(..., "icon_book_gold", ...)` YERİNE `make(video_id,
"<kitap>_cover.jpg", ...)` kullanılır (kapak `assets/source/`'a konur, portre
fotoğrafı gibi `cover_fit_zoom` ile işlenir).

Kapak görseli bulma sırası: önce Wikipedia/Commons (`en.wikipedia.org`,
`upload.wikimedia.org` — ama sadece kitabın KENDİ Wikipedia sayfası varsa ve
oraya adil kullanım kapak resmi yüklenmişse; `prop=pageimages` çoğu zaman boş
döner çünkü kapak resimleri genelde telifli/adil-kullanım sayılır ve
`pageimages` bunları hariç tutar — bunun yerine `prop=images` ile sayfadaki
dosyaları listele, `File:...jpg` bulursan `prop=imageinfo&iiprop=url` ile
doğrudan URL'sini al). Kitabın kendi Wikipedia sayfası yoksa (çoğu modern
kişisel finans kitabı gibi): Open Library kapak API'si
(`https://covers.openlibrary.org/b/isbn/<ISBN>-M.jpg`, ISBN'i WebSearch ile
bul) — ama bu her seferinde FARKLI, RASTGELE bir `ia######.us.archive.org`
ayna sunucusuna 302 yönlendirme yapıyor (proxy izin listesinde yok), bu yüzden
her denemede yeni bir host eklemek gerekebilir (`update_environment` ile,
kullanıcıya tek seferlik onaylattırarak) — birkaç denemeden sonra genelde
zaten izinli bir ayna host'una denk gelip çalışıyor.

Hiçbir kaynaktan gerçek kapak bulunamazsa (nadiren): mevcut no-fabrication
kuralına göre `icon_book_gold`'a geri dönülür, ama bu SADECE gerçekten hiçbir
kaynak yoksa — ilk tercih her zaman gerçek kapak.
