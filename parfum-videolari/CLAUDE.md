# Parfüm videoları — script yazım kuralları

Bu dosya, `scripts/*.json` içindeki `vo`/`on_screen` metinlerini yazarken
(yeni video ya da mevcut videoyu güncellerken) uyulacak kalıcı kuralları
tutar. Yeni bir script yazmadan önce oku.

## Brif kuralı (değişmez)

Kalıcılık, sillage ve "orijinale ne kadar yakın kokuyor" gibi duyusal
iddialar ancak kullanıcının kendisi test ettiyse yazılabilir. Test
edilmemişse metne KONULMAZ; yerine `[KALICILIK]` gibi köşeli parantez
placeholder bırakılır, kullanıcı kendi verisini verene kadar doldurulmaz.
Aynı kural doğrulanmamış ticari fiyat iddiaları için de geçerli — fiyat
çekim günü teyit edilir, teyit edilene kadar `[FİYAT]` placeholder kalır.

## Nota/imza karşılaştırma kuralı (bu oturumda eklendi)

Muadil videolarında nota sahnelerinde sadece üst/orta/alt nota listesini
okumak yetmiyor — orijinal parfümle paylaşılan **imza/DNA** unsurunu da
açıkça söyle. Örnek kalıp: "[Orijinal parfüm]'ün DNA'sında olan
[imza nota/akor] burada da korunuyor" tarzı cümleler kur. Genel kural şu:

- Her nota sahnesinde (açılış/kalp/dip), o notanın orijinal parfümle
  ortak olan unsurunu isim vererek bağla. İmza nota HER PARFÜM İÇİN AYRI
  ARAŞTIRILIR ve gerçek nota piramidinden gelir — sabit/tekrar eden bir
  nota ismi (ör. hep aynı nota) prompttan veya önceki scriptlerden
  kopyalanıp başka bir parfüme yapıştırılmaz. Her video kendi gerçek
  imza notasını bulur.
- Mümkünse parfümün kendi imzasından (signature accord) veya markanın/
  ailenin DNA'sından bahset — sadece "üst nota şu, orta nota bu" demek
  yerine, "bu [marka/aile]'nin tanıdık [imza unsuru] damarını taşıyor"
  gibi bir çerçeve kur.
- Bu hâlâ brif kuralına tabi: iddia piramit/nota araştırmasına dayanmalı
  (kaynak: retailer nota piramidi sayfaları), "bana da öyle koktu" gibi
  duyusal bir iddia değil. Yani "ortak nota X var" demek serbest,
  "o yüzden aynı kokuyor" dememek gerekiyor.

Bu kural geriye dönük olarak zaten güncellenmiş videolara (örn. M1)
uygulanmadı — sadece bundan sonra yazılacak/yeniden yazılacak metinlere.

## Sahne sırası ve nota zaman çizelgesi kuralı (bu oturumda eklendi)

Kullanıcı geri bildirimi üzerine: video **önce açılış/üst nota sahnesiyle
başlar** — bu sahne aynı zamanda hook'tur, ayrı bir "hook kartı" eklenmez.
Pratikte bu, `hook_text` alanının ilk sahnenin `on_screen` metniyle BİREBİR
AYNI yazılması demektir (render.py zaten aynıysa tekrar göstermiyor).
Parfüm adı + ürün fotoğrafı sahnesi/sahneleri bundan SONRA gelir.

Standart sahne sırası:
1. Açılış/üst nota (hook — `on_screen`'de "(0-15 DK)" zaman etiketiyle)
2. Parfüm adı/imza + ürün fotoğrafı (bir veya iki sahne)
3. Kalp notası (`on_screen`'de "(15 DK - 4 SAAT)" zaman etiketiyle)
4. Dip nota (`on_screen`'de "(4 SAAT+)" zaman etiketiyle), fiyat etiketi burada
5. Kalıcılık/yayılım sahnesi — `"timeline": true` alanıyla işaretlenir,
   render.py bunun yerine düz metin kartı yerine hareketli bir zaman
   çizelgesi animasyonu üretir. on_screen metni zaman aralıklarını
   (0-15 dk · 15 dk-4 saat · 4 saat+) ve brif kuralı gereği her zaman
   `[KENDİ TESTİM YAKINDA]` placeholder'ını taşır — gerçek kalıcılık rakamı
   hâlâ KONULMAZ, bu sadece görsel bir zaman çizelgesi çerçevesi.
6. CTA

Not: "0-15 dk / 15 dk-4 saat / 4 saat+" etiketleri parfümerideki genel
nota-evrimi çerçevesidir (endüstri standardı), bu ürüne özgü bir kalıcılık
performans iddiası değildir — brif kuralını ihlal etmez. Buna rağmen bu
etiketlerle birlikte asla "X saat sürer" gibi ürüne özgü bir süre iddiası
EKLENMEZ.

## Sabit ikon/ürün kuralı (bu oturumda eklendi)

İkon ve ürün görselleri artık sallanmıyor (önceki sinüs tabanlı "bobbing"
animasyonu render.py'den kaldırıldı) — sahnede sabit duruyorlar. Bu bir
render.py/kod kuralı, script yazarken dikkat edilecek bir şey yok.

## Referans video görsel dili (bu oturumda eklendi — parfumlopedi.com/Hacivat incelemesinden)

Kullanıcının örnek gösterdiği bir inceleme videosu incelenip render.py'ye
şu yeni, tekrar kullanılabilir sahne bileşenleri eklendi:

- **`note_images`**: not ikonları (sabit renkli daire) yerine gerçek,
  isim etiketli malzeme fotoğrafları (Wikimedia Commons'tan, kaynağı
  belli) dairesel/yumuşak kenarlı kesim olarak gösteriliyor —
  `[{"image": "<assets/ingredients/ içindeki dosya adı>", "label":
  "ANANAS"}, ...]`. İki stil var: `"pair"` (üst nota sahnelerinde 2
  malzeme yan yana, şişe olmadan) ve `"satellite"` (kalp/dip nota
  sahnelerinde şişenin yanında tek bir malzeme baloncuğu — gerçek
  referanstaki ince eğri bağlantı çizgisi şimdilik YOK, sadece baloncuk +
  etiket).
- **`headline`**: yıl veya rakip marka adı gibi tek kelime/sayı vurguları
  için koca, kalın, tam ekran ortalanmış beyaz yazı (ör. "2017",
  "Aventus") — `on_screen`/`vo` yerine kısa bir patlama anı. Rekabet/
  karşılaştırma sahnelerinde rakip marka adını böyle vermek artık standart.
- **Şişe hareketi**: tek açıdan ürün fotoğrafımız olduğu için gerçek 3D
  döndürme yapılamıyor; ürün/stage sahnelerinde artık hafif bir dönme
  salınımı (±2°, yavaş sinüs) var — "3D döndürüyor" hissi veren ucuz ama
  gerçekçi bir yaklaşım. Kullanıcı birden fazla açıdan gerçek fotoğraf
  sağlarsa, açı-geçişli gerçek bir döndürme ileride eklenebilir.

**Henüz eklenmedi, ileride istenirse yapılabilir** (bu oturumda zaman/
kapsam nedeniyle ertelendi — CLAUDE.md'de "var" diye yazıp render.py'de
olmayan bir şey bırakmamak için burada açıkça not ediliyor): `section_label`
rozetleri, `meter_rows` (kalıcılık/yayılım/mevsim için 5 parçalı dolgu
çubuğu satırları), anket tarzı iki butonlu CTA, üst ilerleme çubuğu ve
kalıcı kanal marka şeridi. Biri istenirse ayrı bir iş olarak eklenir.

Bu kalıplar brif kuralını DEĞİŞTİRMİYOR — yalnızca zaten kaynaklı/doğrulanmış
içeriğin nasıl GÖSTERİLECEĞİNİ zenginleştiriyor. Yeni bir sayısal/performans
iddiası bu bileşenler sayesinde "görsel olarak daha iddialı görünüyor diye"
asla eklenmez.
