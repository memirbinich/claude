"""Parfüm muadil rehberi videosu: HTML slaytları -> PNG (Playwright) -> MP4 (ffmpeg)."""
import os, subprocess, html

OUT = os.path.dirname(os.path.abspath(__file__))
FR = os.path.join(OUT, "frames")
os.makedirs(FR, exist_ok=True)

SEASONS = {
    "yaz":  {"title": "YAZ",  "emoji": "☀️", "c1": "#00c2c7", "c2": "#0a3d62", "sub": "Ferah • Narenciye • Serin"},
    "gece": {"title": "GECE", "emoji": "🌙", "c1": "#a66cff", "c2": "#1b0b3a", "sub": "Tatlı • Baharatlı • İddialı"},
    "kis":  {"title": "KIŞ",  "emoji": "❄️", "c1": "#e0a050", "c2": "#3a1d0b", "sub": "Kahve • Vanilya • Sıcak"},
}

# (sezon, isim, ev, muadil, not, kalıcılık/10, yayılım/10, kalıcılık metni, yayılım metni, notalar, ipucu)
P = [
 ("yaz","Turathi Blue","Afnan","Bvlgari Tygar","Bazıları Bleu de Chanel'e de benzetir",
  6,6,"6–8 saat","Orta","Greyfurt • Mandalina • Amber • Odunsu",
  "Ofis ve gündüz için güvenli, iltifat alan bir tercih."),
 ("yaz","Hawas Ice","Rasasi","Rasasi Hawas (daha serin yorum)","Hawas'ın DNA'sı Invictus Aqua havasında",
  6,7,"6–8 saat","Orta-Güçlü (ilk 2-3 saat)","Elma • Limon • Bergamot • Misk • Amber",
  "Çok sıcak havada bol sıkılabilen buzlu-meyveli bir koku."),
 ("yaz","Vulcan Feu","French Avenue","SHL 777 – God of Fire","Bazı kaynaklar Xerjoff Deified diyor",
  8,8,"8–10+ saat","Güçlü","Mango • Kırmızı meyve • Tatlı amber",
  "Yaz akşamları ve tatil için; 2-3 fıs yeterli."),
 ("gece","9PM","Afnan","JPG Ultra Male","Pek çok kişi %80-90 benzer bulur",
  7,8,"7–9 saat","Güçlü (ilk 3-4 saat)","Elma • Tarçın • Lavanta • Vanilya",
  "Gece dışarı çıkışları ve serin havalar için klasik."),
 ("gece","Supremacy Not Only Intense","Afnan","Nishane Hacivat","Aventus ile de karşılaştırılır • Extrait",
  9,8,"10+ saat","Güçlü","Ananas • Bergamot • Meşe yosunu • Odunsu",
  "Extrait konsantrasyon: az sık, kıyafette günler kalabilir."),
 ("gece","Spectre Ghost","French Avenue","Nishane Ani","Ani'nin en yakın uygun fiyatlı alternatiflerinden",
  8,7,"8–10+ saat","Orta-Güçlü","Zencefil • Vanilya • Baharat • Misk",
  "Akşam yemeği, randevu: sıcak, sarmalayıcı vanilya."),
 ("gece","Supremacy Collector's Ed.","Afnan","Creed Absolu Aventus","Aventus DNA'sı; bazıları CDNIM'e benzetir",
  8,8,"8–10 saat","Güçlü","Ananas • Meyveli • Dumanlı • Odunsu",
  "Gece + özel gün; daha koyu, daha olgun Aventus tarzı."),
 ("kis","Khamrah Qahwa","Lattafa","Kilian Angels' Share (kahveli yorum)","Khamrah = Angels' Share; Qahwa kahve ekler",
  9,9,"8–12 saat","Çok güçlü","Kahve • Tarçın • Hurma • Vanilya • Praline",
  "Soğukta mükemmel; 1-2 fıs bile odayı doldurur."),
 ("kis","Liquid Brun","French Avenue","Parfums de Marly Althaïr","En çok övülen Althaïr muadillerinden",
  8,8,"8–10 saat","Güçlü","Kakule • Portakal çiçeği • Praline • Vanilya",
  "Kışın gündüz de giyilebilecek kadar şık bir gourmand."),
 ("kis","Musamam Black Intense","Lattafa","Net klon değil","Ultra Male / Sauvage Elixir havası hatırlatır",
  9,8,"8–10+ saat","Güçlü","Baharat • Tatlı amber • Odunsu • Vanilya",
  "Kalın mont + soğuk hava için yoğun, koyu bir koku."),
]

CSS = """
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1920px;font-family:'DejaVu Sans',sans-serif;color:#fff;overflow:hidden;
 background:radial-gradient(circle at 30% 20%,var(--c1) -40%,var(--c2) 55%,#05050a 100%);}
.wrap{position:absolute;inset:0;padding:110px 80px;display:flex;flex-direction:column}
.gold{color:#f3d28b}
.glass{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.15);border-radius:36px;padding:60px 56px}
.tag{display:inline-block;padding:14px 30px;border-radius:999px;background:var(--c1);color:#05050a;font-weight:bold;font-size:34px;letter-spacing:4px}
.bar{height:44px;border-radius:22px;background:rgba(255,255,255,.12);overflow:hidden;margin-top:14px}
.bar>div{height:100%;border-radius:15px;background:linear-gradient(90deg,var(--c1),#f3d28b)}
.lbl{display:flex;justify-content:space-between;font-size:48px;margin-top:56px}
.orb{position:absolute;border-radius:50%;filter:blur(60px);opacity:.35;background:var(--c1)}
"""

def page(season, body):
    s = SEASONS[season] if season else {"c1": "#f3d28b", "c2": "#2a1f0e"}
    return f"""<!DOCTYPE html><html><head><meta charset="utf-8"><style>{CSS}
    :root{{--c1:{s['c1']};--c2:{s['c2']}}}</style></head><body>
    <div class="orb" style="width:600px;height:600px;right:-200px;top:-150px"></div>
    <div class="orb" style="width:500px;height:500px;left:-200px;bottom:-100px"></div>
    <div class="wrap">{body}</div></body></html>"""

slides = []  # (html, seconds)
e = html.escape

slides.append((page(None, """
 <div style="margin-top:300px;text-align:center">
  <div style="font-size:120px">🧴</div>
  <div style="font-size:54px;letter-spacing:12px;margin-top:40px" class="gold">MUADİL REHBERİ</div>
  <div style="font-size:130px;font-weight:bold;line-height:1.05;margin-top:30px">10 Parfüm<br>3 Mevsim</div>
  <div style="font-size:44px;margin-top:60px;opacity:.85">Neyin muadili?<br>Kalıcılık & yayılım nasıl?</div>
 </div>
 <div style="margin-top:auto;display:flex;justify-content:center;gap:30px;font-size:44px">
  <span>☀️ Yaz</span><span>🌙 Gece</span><span>❄️ Kış</span></div>"""), 4.0))

prev = None
for i, (sz, name, house, dupe, note, kl, yy, klt, yyt, notes, tip) in enumerate(P, 1):
    if sz != prev:
        s = SEASONS[sz]
        n = sum(1 for p in P if p[0] == sz)
        slides.append((page(sz, f"""
         <div style="margin:auto;text-align:center">
          <div style="font-size:220px">{s['emoji']}</div>
          <div style="font-size:200px;font-weight:bold;letter-spacing:10px">{s['title']}</div>
          <div style="font-size:48px;margin-top:30px;opacity:.85">{s['sub']}</div>
          <div class="tag" style="margin-top:70px">{n} PARFÜM</div>
         </div>"""), 2.6))
        prev = sz
    slides.append((page(sz, f"""
     <div style="display:flex;justify-content:space-between;align-items:center">
      <span class="tag">{SEASONS[sz]['emoji']} {SEASONS[sz]['title']}</span>
      <span style="font-size:40px;opacity:.6">{i:02d} / 10</span></div>
     <div style="font-size:46px;margin-top:70px;opacity:.75;letter-spacing:6px">{e(house.upper())}</div>
     <div style="font-size:{120 if len(name)<16 else 96}px;font-weight:bold;line-height:1.05;margin-top:10px">{e(name)}</div>
     <div class="glass" style="margin-top:60px">
      <div style="font-size:36px;opacity:.7;letter-spacing:4px">MUADİLİ</div>
      <div class="gold" style="font-size:76px;font-weight:bold;margin-top:16px;line-height:1.15">≈ {e(dupe)}</div>
      <div style="font-size:40px;margin-top:22px;opacity:.75">{e(note)}</div>
     </div>
     <div class="glass" style="margin-top:40px">
      <div class="lbl" style="margin-top:0"><span>⏳ Kalıcılık</span><b>{klt}</b></div>
      <div class="bar"><div style="width:{kl*10}%"></div></div>
      <div class="lbl"><span>🌬️ Yayılım</span><b>{yyt}</b></div>
      <div class="bar"><div style="width:{yy*10}%"></div></div>
     </div>
     <div style="font-size:46px;margin-top:70px;line-height:1.4;opacity:.85">🎼 {e(notes)}</div>
     <div style="font-size:50px;margin-top:auto;line-height:1.35" class="gold">💡 {e(tip)}</div>
    """), 5.5))

rows = "".join(
    f"<tr><td>{SEASONS[p[0]]['emoji']}</td><td><b>{e(p[1])}</b></td><td class='gold'>{e(p[3].split(' (')[0])}</td>"
    f"<td style='text-align:center'>{p[5]}</td><td style='text-align:center'>{p[6]}</td></tr>" for p in P)
slides.append((page(None, f"""
 <div style="font-size:90px;font-weight:bold;text-align:center">Özet</div>
 <div style="font-size:36px;text-align:center;opacity:.7;margin-top:10px">Kalıcılık / Yayılım (10 üzerinden)</div>
 <table style="margin-top:60px;width:100%;font-size:33px;border-collapse:collapse">
  <tr style="opacity:.6;font-size:28px"><td></td><td>PARFÜM</td><td>MUADİLİ</td><td>KAL.</td><td>YAY.</td></tr>
  {rows}</table>
 <style>td{{padding:22px 8px;border-bottom:1px solid rgba(255,255,255,.12)}}</style>
 <div style="margin-top:auto;font-size:36px;text-align:center" class="gold">
  🏆 En güçlüler: Khamrah Qahwa • Not Only Intense • Musamam Black</div>"""), 6.5))

slides.append((page(None, """
 <div style="margin:auto;text-align:center">
  <div style="font-size:100px">⚠️</div>
  <div style="font-size:52px;line-height:1.5;margin-top:40px">Muadil eşleşmeleri marka açıklaması değil,<br>kullanıcı yorumlarına dayanır.</div>
  <div style="font-size:44px;line-height:1.5;margin-top:50px;opacity:.8">Kalıcılık ve yayılım<br>cilde, havaya ve batch'e göre değişir.</div>
  <div style="font-size:70px;font-weight:bold;margin-top:90px" class="gold">Önce tester dene! ✨</div>
 </div>"""), 4.0))

for i, (h, _) in enumerate(slides):
    open(os.path.join(FR, f"s{i:02d}.html"), "w").write(h)
shot = """const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1080,height:1920}});const fs=require('fs'),path=require('path');
const d=process.argv[2];for(const f of fs.readdirSync(d).filter(x=>x.endsWith('.html')).sort()){
await p.goto('file://'+path.join(d,f));await p.waitForTimeout(150);
await p.screenshot({path:path.join(d,f.replace('.html','.png'))});}await b.close();})();"""
open(os.path.join(FR, "shot.js"), "w").write(shot)
subprocess.run(["node", os.path.join(FR, "shot.js"), FR], check=True)


# ---- Türkçe seslendirme (slayt sırasıyla) ----
NARR = [
 "On parfüm, üç mevsim! Hangisi neyin muadili, ne kadar kalıcı? Başlıyoruz.",
 "Önce yaz kokuları.",
 "Afnan Turathi Blue: Bulgari Tygar muadili. Greyfurt ve amber. Altı sekiz saat kalıcı, yayılımı orta. Ofis için birebir.",
 "Rasasi Hawas Ice: orijinal Hawas'ın buzlu versiyonu. Altı sekiz saat kalıcı, ilk saatlerde güzel yayılıyor.",
 "French Avenue Vulcan Feu: God of Fire muadili. Mango ve tatlı amber. On saate yakın kalıcı, güçlü yayılım.",
 "Şimdi gece kokuları.",
 "Afnan Nine PM: Ultra Male muadili. Elma, tarçın, vanilya. Yedi dokuz saat, güçlü yayılım.",
 "Supremacy Not Only Intense: Nishane Hacivat'a benziyor. Extrait, on saatin üstünde kalıcı. Az sık!",
 "French Avenue Spectre Ghost: Nishane Ani muadili. Zencefil ve vanilya. Sekiz on saat kalıcı.",
 "Supremacy Collector's Edition: Creed Absolu Aventus tarzı. Dumanlı ananas, güçlü yayılım.",
 "Ve kış kokuları.",
 "Lattafa Khamrah Qahwa: Kilian Angels' Share'in kahveli hali. On iki saate kadar kalıcı, yayılımı çok güçlü.",
 "French Avenue Liquid Brun: Parfums de Marly Althaïr muadili. Kakule ve vanilya. Sekiz on saat, güçlü.",
 "Lattafa Musamam Black Intense: net bir klonu yok, Ultra Male havası taşıyor. Yoğun ve uzun ömürlü.",
 "En güçlüleri: Khamrah Qahwa, Not Only Intense ve Musamam Black.",
 "Muadiller kullanıcı yorumlarına dayanır. Almadan önce mutlaka tester dene!",
]
assert len(NARR) == len(slides), (len(NARR), len(slides))
import certifi, asyncio
if os.path.exists("/root/.ccr/ca-bundle.crt"):  # bulut ortamı proxy sertifikası
    certifi.where = lambda: "/root/.ccr/ca-bundle.crt"
import edge_tts
VO = os.path.join(FR, "vo")
os.makedirs(VO, exist_ok=True)
async def _tts():
    for i, t in enumerate(NARR):
        await edge_tts.Communicate(t, "tr-TR-AhmetNeural", rate="+12%").save(os.path.join(VO, f"v{i:02d}.mp3"))
asyncio.run(_tts())
def dur(p):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p]))
LEAD = 0.45  # ses, slayt başladıktan sonra
vdur = [dur(os.path.join(VO, f"v{i:02d}.mp3")) for i in range(len(NARR))]
slides = [(h, max(d, v + LEAD + 0.9)) for (h, d), v in zip(slides, vdur)]

# ffmpeg: her slayt hafif zoom + xfade geçişler
T = 0.5
inputs, filt = [], []
for i, (_, d) in enumerate(slides):
    inputs += ["-loop", "1", "-t", str(d), "-i", os.path.join(FR, f"s{i:02d}.png")]
    frames = int(d * 30)
    filt.append(f"[{i}:v]scale=2160:3840,zoompan=z='1+0.04*on/{frames}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d={frames}:s=1080x1920:fps=30,setsar=1,format=yuv420p[v{i}]")
last, off = "v0", 0.0
for i in range(1, len(slides)):
    off += slides[i - 1][1] - T
    filt.append(f"[{last}][v{i}]xfade=transition={'slideleft' if i % 2 else 'fade'}:duration={T}:offset={off:.2f}[x{i}]")
    last = f"x{i}"
total = sum(d for _, d in slides) - T * (len(slides) - 1)
# arka plan ambiyans + seslendirme
n = len(slides)
starts, acc = [], 0.0
for i, (_, d) in enumerate(slides):
    starts.append(acc); acc += d - T
for i in range(n):
    inputs += ["-i", os.path.join(VO, f"v{i:02d}.mp3")]
vparts = [f"[{n+i}:a]aresample=44100,adelay={int((starts[i]+LEAD)*1000)}:all=1[vo{i}]" for i in range(n)]
audio = ";".join(vparts) + ";" + (
    f"sine=f=220:d={total},volume=0.025[a1];sine=f=277.18:d={total},volume=0.018[a2];"
    f"sine=f=329.63:d={total},volume=0.015[a3];[a1][a2][a3]amix=inputs=3,aresample=44100,"
    f"tremolo=f=0.25:d=0.6,afade=t=in:d=2,afade=t=out:st={total-2}:d=2[bg];"
    + "".join(f"[vo{i}]" for i in range(n)) + f"[bg]amix=inputs={n+1}:normalize=0:duration=longest,"
    f"alimiter=limit=0.95[aout]")
cmd = ["ffmpeg", "-y", *inputs, "-filter_complex", ";".join(filt) + ";" + audio,
       "-map", f"[{last}]", "-map", "[aout]", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
       "-c:a", "aac", "-b:a", "128k", "-t", f"{total:.2f}", "-movflags", "+faststart",
       os.path.join(OUT, "parfum_muadil_rehberi.mp4")]
subprocess.run(cmd, check=True, stderr=subprocess.DEVNULL)
print("ok", total)
