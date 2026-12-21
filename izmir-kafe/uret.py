"""Videodaki gibi kafe gönderileri: Gemini ile fotogerçekçi ürün fotoğrafı + ürün adı bandı.
Çalıştır: python3 izmir-kafe/uret.py   (Gemini anahtarı ağ proxy'si tarafından eklenir)"""
import json, base64, re, os, subprocess, urllib.request, pathlib
ROOT = pathlib.Path(__file__).parent
RAW, OUT = ROOT/'foto'/'ham', ROOT/'foto'
RAW.mkdir(parents=True, exist_ok=True)
URL = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'
MODEL = os.environ.get('MODEL', 'gemini-3.1-flash-image')
STYLE = ('Professional, appetizing food photography for a cafe Instagram post. Natural window light, '
         'shallow depth of field, cozy Turkish neighborhood cafe interior softly blurred behind, '
         'square 1:1 composition, product centered. Absolutely no text, letters, logos or watermarks.')
# (kafe, ürün etiketi, alt yazı, rozet, İngilizce sahne tarifi)
POSTS = [
 ('Şirin Cafe','Türk Kahvesi','Bugün de sizi bekliyor','', 'Turkish coffee in a small porcelain cup with thick foam, a glass of water and a piece of Turkish delight on a copper tray'),
 ('Şirin Cafe','Kaşarlı Tost','Sıcacık, çıtır çıtır','YENİ', 'golden grilled cheese toast cut in half with melted kashar cheese stretching, pickles and tomatoes on side, on a wooden board'),
 ('Şirin Cafe','Latte','Sabahın ilk kahvesi','', 'latte with heart latte art in a white ceramic cup on a marble table'),
 ('Kahve Kutusu','Cheesecake','Misafirlerimizin favorisi','', 'slice of creamy New York cheesecake with berry sauce on a white plate, fork beside it'),
 ('Kahve Kutusu','Iced Latte','Serinlemenin en kısa yolu','YENİ', 'tall glass of iced latte with milk swirling into espresso, ice cubes, condensation'),
 ('Kahve Kutusu','Brownie','Sıcak servis','', 'warm chocolate brownie with a scoop of vanilla ice cream melting on top'),
 ('Kafe Bisquitte','Bisquitte Ekmeği','Fırından yeni çıktı','', 'freshly baked rustic buttered bread loaf sliced, butter melting, on a linen cloth'),
 ('Kafe Bisquitte','Serpme Kahvaltı','Hafta sonu sofrası','', 'overhead shot of Turkish breakfast spread: cheeses, olives, tomatoes, cucumbers, honey, jam, eggs, simit, tea glasses'),
 ('Kafe Bisquitte','Cappuccino','Köpüğü bol','', 'cappuccino with thick foam and cocoa dusting in a ceramic cup with saucer'),
 ('Cafe Rezine','Flat White','Süvari\'de bir mola','', 'flat white with rosetta latte art in a matte black cup on a wooden counter'),
 ('Cafe Rezine','San Sebastian','Akışkan kalbiyle','YENİ', 'slice of burnt Basque San Sebastian cheesecake with creamy molten center and caramelized top'),
 ('Cafe Rezine','Omlet','Güne güzel başla','', 'fluffy folded omelette with herbs, tomato and cucumber slices on a plate, cafe breakfast'),
 ('Vibe Coffee Co','Çilekli Limonata','Arka bahçede, gölgede','YENİ', 'strawberry lemonade in a tall glass with fresh strawberries, mint and ice, in a sunny green garden'),
 ('Vibe Coffee Co','Çilekli Milkshake','Bugün de sizi bekliyor','', 'strawberry milkshake topped with whipped cream and a strawberry in a tall glass'),
 ('Vibe Coffee Co','Ev Yapımı Tatlı','Her gün taze','', 'homemade chocolate layer cake slice on a rustic plate in a garden cafe'),
 ('The Doors Coffee','V60 Filtre','Günün çekirdeği','', 'pour-over V60 coffee being brewed into a glass server, coffee beans and gooseneck kettle, moody dark cafe'),
 ('The Doors Coffee','Cookie Latte','Kurabiye tadında','YENİ', 'iced cookie latte topped with whipped cream and crushed chocolate chip cookie, cookie on the rim'),
 ('The Doors Coffee','Mocha','Çikolata + espresso','', 'hot mocha with chocolate drizzle and whipped cream in a glass mug, dark cozy setting'),
]
slug = lambda s: re.sub(r'[^a-z0-9]+','-', s.lower().translate(str.maketrans('şçğıöüİ','scgiouI'))).strip('-')

def find_image(obj):
    s = json.dumps(obj)
    m = re.search(r'data:image/[a-z]+;base64,([A-Za-z0-9+/=]+)', s) or re.search(r'"(?:b64_json|data)":\s*"([A-Za-z0-9+/=]{2000,})"', s)
    return base64.b64decode(m.group(1)) if m else None

def generate(prompt, dest):
    body = json.dumps({'model': MODEL, 'messages': [{'role':'user','content':'Generate an image. '+prompt+'. '+STYLE}]}).encode()
    req = urllib.request.Request(URL, body, {'Content-Type':'application/json','Authorization':'Bearer proxy-injected'})
    try:
        data = json.load(urllib.request.urlopen(req, timeout=180))
    except urllib.error.HTTPError as e:
        raise SystemExit(f'API hatası {e.code}: {e.read()[:300].decode(errors="ignore")}')
    img = find_image(data)
    if not img: raise SystemExit('Yanıtta görsel yok: ' + json.dumps(data)[:400])
    dest.write_bytes(img)

for cafe, label, sub, badge, scene in POSTS:
    f = RAW/f'{slug(cafe)}-{slug(label)}.png'
    if not f.exists():
        print('üretiliyor:', f.name); generate(scene, f)
json.dump([dict(cafe=c,label=l,sub=s,badge=b,raw=f'ham/{slug(c)}-{slug(l)}.png',out=f'{slug(c)}-{slug(l)}.jpg') for c,l,s,b,_ in POSTS],
          open(OUT/'posts.json','w'), ensure_ascii=False, indent=1)
subprocess.run(['node', str(ROOT/'bant.js'), str(OUT)], check=True)
print('Bitti →', OUT)
