"""Allen Carr - Sigarayı Bırakmanın Kolay Yolu: sesli özet videosu.
HTML slaytlar -> PNG (Node Playwright) -> Türkçe TTS (edge-tts) -> MP4 (ffmpeg)."""
import os, subprocess, html, asyncio, certifi

OUT = os.path.dirname(os.path.abspath(__file__))
FR = os.path.join(OUT, "frames")
VO = os.path.join(FR, "vo")
os.makedirs(VO, exist_ok=True)
e = html.escape

CSS = """
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1920px;font-family:'DejaVu Sans',sans-serif;color:#fff;overflow:hidden;
 background:radial-gradient(circle at 25% 15%,var(--c1) -45%,#0b1a17 50%,#040807 100%)}
.wrap{position:absolute;inset:0;padding:120px 80px;display:flex;flex-direction:column}
.acc{color:var(--c1)}
.glass{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.15);border-radius:36px;padding:50px 54px}
.tag{display:inline-block;padding:14px 30px;border-radius:999px;background:var(--c1);color:#04110d;font-weight:bold;font-size:32px;letter-spacing:4px}
.orb{position:absolute;border-radius:50%;filter:blur(70px);opacity:.3;background:var(--c1)}
li{list-style:none;font-size:56px;line-height:1.35;margin:0 0 60px 0;padding-left:76px;position:relative}
li:before{content:'✓';position:absolute;left:0;color:var(--c1);font-weight:bold}
li.x:before{content:'✗';color:#ff6b6b}
"""

def page(body, c1="#3ddc97"):
    return f"""<!DOCTYPE html><html><head><meta charset="utf-8"><style>{CSS}:root{{--c1:{c1}}}</style></head><body>
    <div class="orb" style="width:650px;height:650px;right:-250px;top:-200px"></div>
    <div class="orb" style="width:520px;height:520px;left:-220px;bottom:-120px"></div>
    <div class="wrap">{body}</div></body></html>"""

def chapter(no, emoji, title, bullets, box=None, c1="#3ddc97", cross=False):
    lis = "".join(f"<li class='{'x' if cross else ''}'>{e(b)}</li>" for b in bullets)
    boxh = (f"<div class='glass' style='margin-top:auto;border-color:var(--c1)'>"
            f"<div style='font-size:32px;letter-spacing:4px;opacity:.7'>💡 BENZETME</div>"
            f"<div style='font-size:54px;line-height:1.4;margin-top:18px' class='acc'>{e(box)}</div></div>") if box else ""
    return page(f"""
     <div style="display:flex;justify-content:space-between;align-items:center">
      <span class="tag">BÖLÜM {no}</span><span style="font-size:36px;opacity:.55">Allen Carr • Kolay Yol</span></div>
     <div style="font-size:210px;margin-top:90px">{emoji}</div>
     <div style="font-size:{112 if len(title) < 18 else 96}px;font-weight:bold;line-height:1.08;margin-top:20px">{e(title)}</div>
     <ul style="margin-top:90px">{lis}</ul>{boxh}""", c1)

S = []  # (html, anlatım)

S.append((page("""
 <div style="margin-top:220px;text-align:center">
  <div style="font-size:170px">🚭</div>
  <div style="font-size:44px;letter-spacing:12px;margin-top:40px" class="acc">SESLİ KİTAP ÖZETİ</div>
  <div style="font-size:112px;font-weight:bold;line-height:1.08;margin-top:40px">Sigarayı<br>Bırakmanın<br>Kolay Yolu</div>
  <div style="font-size:58px;margin-top:50px;opacity:.9">Allen Carr</div>
 </div>
 <div style="margin-top:auto;text-align:center;font-size:40px;opacity:.7">İrade gerektirmeyen yöntemin özü</div>"""),
 "Allen Carr'ın milyonlarca kişiye sigarayı bıraktıran kitabı: Sigarayı Bırakmanın Kolay Yolu. "
 "Bu videoda kitabın temel fikirlerini birkaç dakikada özetliyoruz."))

S.append((chapter(1, "👤", "Allen Carr kimdir?", [
  "Otuz yılı aşkın tiryaki bir muhasebeci",
  "Günde yüze yakın sigara içtiği dönemler oldu",
  "1983'te bıraktı, yöntemini geliştirdi",
  "Kitap 1985'te çıktı, dünyada çok sattı"]),
 "Allen Carr, otuz yılı aşkın süre sigara içmiş bir muhasebeciydi. Bazı dönemlerde günde yüze yakın sigara içiyordu. "
 "Defalarca bırakmayı denedi, olmadı. 1983'te bıraktı ve kendi yöntemini geliştirdi. Bu kitap da o yöntemi anlatıyor."))

S.append((chapter(2, "💪", "İrade yöntemi neden zor?", [
  "İradeyle bırakan, bir şeyden vazgeçtiğini sanır",
  "Bu yüzden kendini mahrum ve mutsuz hisseder",
  "Asıl sorun sigara değil, sigara isteğidir",
  "İstek yok olunca iradeye gerek kalmaz"]),
 "Kitabın çıkış noktası şu: İrade yöntemiyle bırakan kişi, değerli bir şeyden fedakârlık ettiğine inanır. "
 "Bu yüzden kendini mahrum ve mutsuz hisseder, ilk zor anda geri döner. Carr'a göre çözüm, sigara isteğini ortadan kaldırmaktır. "
 "İstemediğin bir şeyi bırakmak için iradeye ihtiyacın yoktur."))

S.append((chapter(3, "🪤", "Nikotin tuzağı", [
  "Her sigara, bir öncekinin yarattığı boşluğu doldurur",
  "Hissedilen 'rahatlama' aslında yoksunluğun bitmesi",
  "İçmeyen biri o boşluğu hiç yaşamaz"],
  box="Bütün gün dar ayakkabı giyip akşam çıkarınca rahatlamak gibi."),
 "Nikotin tuzağı şöyle işler: Her sigara vücuda nikotin verir, nikotin azalınca hafif bir boşluk hissi oluşur. "
 "Bir sonraki sigara bu boşluğu doldurur ve sen bunu keyif sanırsın. Oysa sadece sigaranın yarattığı sorunu yine sigarayla gidermişsindir. "
 "Carr bunu bütün gün dar ayakkabı giyip, akşam çıkarınca rahatlamaya benzetir."))

S.append((chapter(4, "🐛", "Küçük canavar", [
  "Fiziksel nikotin yoksunluğu",
  "Acı vermez: hafif boşluk, huzursuzluk hissi",
  "Birkaç günde zayıflar, haftalar içinde biter",
  "Onu büyüten şey zihnimizdeki korkudur"], c1="#7ee0b5"),
 "Carr bağımlılığı iki canavara benzetir. Birincisi küçük canavar, yani fiziksel nikotin yoksunluğu. "
 "Sanıldığı kadar güçlü değildir: acı vermez, sadece hafif bir boşluk ve huzursuzluk hissidir. "
 "Birkaç gün içinde zayıflar ve kısa sürede tamamen kaybolur."))

S.append((chapter(5, "🧠", "Büyük canavar", [
  "Asıl bağımlılık zihindedir: beyin yıkama",
  "Reklamlar, filmler, çevre, alışkanlıklar",
  "'Sigara keyif verir, destek olur' inancı",
  "Bu inanç yıkılınca bırakmak kolaylaşır"], c1="#7ee0b5"),
 "İkincisi büyük canavar: Beyin yıkama. Yıllar boyunca reklamlardan, filmlerden ve çevremizden "
 "sigaranın keyif verdiğini, bize destek olduğunu öğreniriz. Asıl bağımlılık bu inançtır. "
 "Kitabın amacı da bu inancı adım adım yıkmaktır."))

S.append((chapter(6, "🎭", "Sigara mitleri", [
  "Rahatlatır, stresi azaltır",
  "Konsantrasyonu artırır",
  "Can sıkıntısını giderir",
  "Keyif verir, 'sadece bir alışkanlık'"], cross=True, c1="#ffb454"),
 "Carr, sigarayla ilgili yaygın inançları tek tek ele alır: Rahatlatır, stresi azaltır, konsantrasyonu artırır, can sıkıntısını giderir. "
 "Ona göre hepsi aynı şeyin farklı isimleridir: Yoksunluğun geçici olarak giderilmesi. "
 "Düşün: İnsan hem sıkılınca hem heyecanlanınca sigara içiyor. Birbirine zıt iki durumu aynı madde nasıl düzeltebilir?"))

S.append((chapter(7, "😨", "Korku", [
  "'Sigarasız hayatın tadı kalmaz' korkusu",
  "'Stresle baş edemem' korkusu",
  "Bu korkuyu yaratan nikotinin kendisidir",
  "İçmeyenler böyle bir korku yaşamaz"], c1="#ffb454"),
 "Peki insanları sigarada tutan nedir? Korku. Sigarasız hayatın tadının kalmayacağı, stresle baş edemeyeceğimiz korkusu. "
 "Carr'a göre bu korkuyu yaratan da nikotinin kendisidir. Hiç sigara içmemiş birinin böyle bir korkusu yoktur. "
 "Yani bırakınca bir şey kaybetmezsin; aksine bir korkudan kurtulursun."))

S.append((chapter(8, "⚠️", "Tuzağa düşme", [
  "'Sadece bir tane' diye bir şey yoktur",
  "Tek sigara seni yeniden tuzağa çeker",
  "Carr'a göre ikameler 'mahrumiyet' hissini besler",
  "Sigarayı ödül ya da kaçamak olarak görme"], c1="#ff8a65"),
 "Kitabın en net uyarısı: Sadece bir tane diye bir şey yoktur. Tek bir sigara bile seni yeniden tuzağa çeker. "
 "Carr ayrıca sakız ya da bant gibi ikamelere karşıydı; ona göre bunlar, bir şeyden mahrum kaldığın fikrini canlı tutar. "
 "Bu onun görüşüdür; ikame tedaviler hakkında doktorunla konuşmanda fayda var."))

S.append((chapter(9, "📋", "Carr'ın talimatları", [
  "Açık fikirli ol, okumaya devam et",
  "'Doğru zamanı' bekleme",
  "Sosyal ortamlardan kaçma",
  "Sigarayı düşününce üzülme, sevin",
  "Kararından asla şüphe etme"]),
 "Carr okura bazı talimatlar verir: Açık fikirli ol. Bırakmak için doğru zamanı bekleme, çünkü o zaman hiç gelmez. "
 "Arkadaş ortamlarından kaçma, hayatını normal yaşa. Aklına sigara geldiğinde üzülme; aksine, artık özgürüm diye sevin. "
 "Ve kararından asla şüphe etme."))

S.append((chapter(10, "🕊️", "Son sigara", [
  "Kararını ver ve son sigaranı bilinçli iç",
  "Söndürdüğün an artık içmeyen birisin",
  "'Bırakmış olmayı' beklemene gerek yok",
  "Mutsuzlukla değil, sevinçle başla"]),
 "Hazır olduğunda kararını ver ve son sigaranı bilinçli olarak iç. Onu söndürdüğün an artık sigara içmeyen birisin. "
 "Bir gün bırakmış olmayı beklemene gerek yok; özgürlük o anda başlar. "
 "Bu süreci bir kayıp gibi yas tutarak değil, bir kurtuluş gibi sevinçle yaşa."))

S.append((chapter(11, "🎁", "Kazandıkların", [
  "Sağlık ve daha fazla enerji",
  "Cebinde kalan para",
  "Özgüven ve kontrol hissi",
  "Korkudan ve kölelikten özgürlük"], c1="#3ddc97"),
 "Kazandıkların ise çok: Daha iyi sağlık, daha fazla enerji, cebinde kalan para, özgüven. "
 "Ama Carr'a göre en büyük kazanç özgürlüktür: Artık bir maddenin kölesi değilsin."))

S.append((page("""
 <div style="font-size:96px;font-weight:bold;text-align:center;margin-top:40px">Özetle</div>
 <div class="glass" style="margin-top:80px">
  <ul>
   <li>Sigara hiçbir şey vermez, sadece kendi açtığı boşluğu doldurur</li>
   <li>Fiziksel yoksunluk hafiftir; asıl engel zihindeki inançtır</li>
   <li>Bırakmak fedakârlık değil, kurtuluştur</li>
   <li>Tek bir sigara bile yoktur</li>
   <li>Son sigarayı söndürdüğün an özgürsün</li>
  </ul></div>
 <div style="margin-top:auto;text-align:center;font-size:52px;font-weight:bold" class="acc">Bırakmak kolay olabilir. 🚭</div>"""),
 "Özetle: Sigara sana hiçbir şey vermez, sadece kendi açtığı boşluğu doldurur. Fiziksel yoksunluk hafiftir; asıl engel zihnindeki inançtır. "
 "Bırakmak bir fedakârlık değil, bir kurtuluştur. Tek bir sigara bile yoktur. Ve son sigaranı söndürdüğün an özgürsün."))

S.append((page("""
 <div style="margin:auto;text-align:center">
  <div style="font-size:110px">📖</div>
  <div style="font-size:50px;line-height:1.5;margin-top:40px">Bu video kitabın kısa bir özetidir;<br>tamamını okumak çok daha etkilidir.</div>
  <div class="glass" style="margin-top:70px">
   <div style="font-size:40px;opacity:.8">Ücretsiz destek</div>
   <div style="font-size:92px;font-weight:bold;margin-top:10px" class="acc">ALO 171</div>
   <div style="font-size:38px;margin-top:10px;opacity:.85">Sigara Bırakma Danışma Hattı</div>
  </div>
  <div style="font-size:40px;line-height:1.5;margin-top:60px;opacity:.75">Sağlık sorunun varsa veya ilaç / nikotin<br>tedavisi düşünüyorsan doktoruna danış.</div>
 </div>"""),
 "Bu video kitabın kısa bir özetidir; tamamını okumak çok daha etkilidir. "
 "Destek için Alo yüz yetmiş bir Sigara Bırakma Danışma Hattını arayabilir, doktoruna danışabilirsin. Özgürlüğe hoş geldin!"))

# ---- Kısa sürüm (YouTube Shorts, <60 sn): SHORT=1 python3 make_video.py ----
SHORT = os.environ.get("SHORT") == "1"
if SHORT:
    KISA = {
        0: "Sigarayı iradeyle değil, istemeyerek bırakmak mümkün mü? Allen Carr'ın kitabı bir dakikada.",
        3: "Her sigara, bir öncekinin yarattığı boşluğu doldurur. Hissettiğin rahatlama sadece yoksunluğun bitmesi.",
        4: "Fiziksel yoksunluk hafiftir. Acı vermez ve kısa sürede geçer.",
        5: "Asıl bağımlılık zihindedir: sigaranın keyif verdiği inancı.",
        6: "Rahatlatır, odaklar, keyif verir... Hepsi aynı yoksunluğun farklı adları.",
        8: "Ve unutma: sadece bir tane diye bir şey yoktur.",
        10: "Son sigaranı söndürdüğün an özgürsün. Bunu kayıp değil, kurtuluş olarak yaşa.",
        13: "Destek için Alo yüz yetmiş biri arayabilirsin. Kitabın tamamını mutlaka oku!",
    }
    S = [(S[i][0], t) for i, t in KISA.items()]
    import shutil; shutil.rmtree(FR, ignore_errors=True); os.makedirs(VO, exist_ok=True)

# ---- 1) slayt görselleri ----
for i, (h, _) in enumerate(S):
    open(os.path.join(FR, f"s{i:02d}.html"), "w").write(h)
shot = """const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1080,height:1920}});const fs=require('fs'),path=require('path');
const d=process.argv[2];for(const f of fs.readdirSync(d).filter(x=>x.endsWith('.html')).sort()){
await p.goto('file://'+path.join(d,f));await p.waitForTimeout(150);
await p.screenshot({path:path.join(d,f.replace('.html','.png'))});}await b.close();})();"""
open(os.path.join(FR, "shot.js"), "w").write(shot)
subprocess.run(["node", os.path.join(FR, "shot.js"), FR], check=True)

# ---- 2) seslendirme ----
if os.path.exists("/root/.ccr/ca-bundle.crt"):  # bulut ortamı proxy sertifikası
    certifi.where = lambda: "/root/.ccr/ca-bundle.crt"
import edge_tts
async def _tts():
    for i, (_, t) in enumerate(S):
        await edge_tts.Communicate(t, "tr-TR-AhmetNeural", rate="+10%" if SHORT else "+4%").save(os.path.join(VO, f"v{i:02d}.mp3"))
asyncio.run(_tts())
def dur(p):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p]))
LEAD, T = (0.3, 0.4) if SHORT else (0.5, 0.5)
D = [dur(os.path.join(VO, f"v{i:02d}.mp3")) + LEAD + (0.5 if SHORT else 1.0) for i in range(len(S))]

# ---- 3) video ----
inputs, filt = [], []
for i, d in enumerate(D):
    inputs += ["-loop", "1", "-t", f"{d:.2f}", "-i", os.path.join(FR, f"s{i:02d}.png")]
    fr = int(d * 30)
    filt.append(f"[{i}:v]scale=2160:3840,zoompan=z='1+0.035*on/{fr}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d={fr}:s=1080x1920:fps=30,setsar=1,format=yuv420p[v{i}]")
last, off, starts = "v0", 0.0, [0.0]
for i in range(1, len(S)):
    off += D[i - 1] - T
    starts.append(off)
    filt.append(f"[{last}][v{i}]xfade=transition={'slideleft' if i % 2 else 'fade'}:duration={T}:offset={off:.2f}[x{i}]")
    last = f"x{i}"
total = sum(D) - T * (len(S) - 1)
n = len(S)
for i in range(n):
    inputs += ["-i", os.path.join(VO, f"v{i:02d}.mp3")]
filt += [f"[{n+i}:a]aresample=44100,adelay={int((starts[i]+LEAD)*1000)}:all=1[vo{i}]" for i in range(n)]
filt.append(f"sine=f=196:d={total},volume=0.02[a1];sine=f=246.94:d={total},volume=0.014[a2];"
            f"sine=f=293.66:d={total},volume=0.012[a3];[a1][a2][a3]amix=inputs=3,aresample=44100,"
            f"tremolo=f=0.2:d=0.6,afade=t=in:d=2,afade=t=out:st={total-2}:d=2[bg]")
filt.append("".join(f"[vo{i}]" for i in range(n)) + f"[bg]amix=inputs={n+1}:normalize=0:duration=longest,alimiter=limit=0.95[aout]")
subprocess.run(["ffmpeg", "-y", *inputs, "-filter_complex", ";".join(filt),
                "-map", f"[{last}]", "-map", "[aout]", "-c:v", "libx264", "-preset", "slow", "-crf", "27" if SHORT else "25",
                "-c:a", "aac", "-b:a", "128k", "-t", f"{total:.2f}", "-movflags", "+faststart",
                os.path.join(OUT, "allen_carr_short.mp4" if SHORT else "allen_carr_ozet.mp4")], check=True, stderr=subprocess.DEVNULL)
print("ok", round(total, 1))
