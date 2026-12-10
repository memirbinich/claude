#!/usr/bin/env python3
"""MES Pilates demo v2: stüdyonun kendi Instagram görüntüleri + stok hook + Türkçe AI seslendirme.

Gereken dosyalar: klipler/mes1.mp4 … mes5.mp4 (@mes.pilatess'ten indirilen videolar; repoya girmez).
Stok klipler Mixkit'ten otomatik iner. Çıktı: mes-pilates-hook-A/B/C.mp4
Kullanım: python3 mes-demo-v2.py [A B C]   (varsayılan: hepsi)
"""
import asyncio, os, subprocess, sys, tempfile, pathlib

BURASI = pathlib.Path(__file__).resolve().parent
KLIP = BURASI / "klipler"
PUAN, IG, SEMT = "4.9", "@mes.pilatess", "Erzene"   # görüşmeden önce doğrulayın
SES, HIZ, GAP, SON_EK = "tr-TR-EmelNeural", "+12%", 0.22, 1.3

# Kaynak türleri: "yatay" = yatay HD (9:16 kırpılır), "dikey" = 9:16 kaynak,
# "kutu" = düşük çözünürlüklü yatay (bulanık arka plan + büyük orta kadraj)
KAYNAK = {
    "s49482": ("mixkit:49482", "yatay"), "s9117": ("mixkit:9117", "yatay"),
    "s4745": ("mixkit:4745", "yatay"), "s45746": ("mixkit:45746", "yatay"),
    "m1": (KLIP / "mes1.mp4", "dikey"), "m3": (KLIP / "mes3.mp4", "dikey"),
    "m4": (KLIP / "mes4.mp4", "kutu"), "m5": (KLIP / "mes5.mp4", "kutu"),
}
# (konuşma, ekran yazısı, [(kaynak, başlangıç sn, kırpma merkezi 0-1), ...])
KONUM = ("Erzene'de, meydana yürüme mesafesinde bir stüdyo buldum.", f"{SEMT} · meydana yürüme mesafesi", [("m3", 26.0, .5), ("m1", 6.0, .5)])
ESNEME = ("Sadece esneme sanıyordum, bacaklarım titredi.", "sadece esneme sanıyordum", [("m1", 21.0, .5), ("m1", 29.0, .5)])
KANIT = ("Yorumlara baktım, herkes aynı şeyi söylüyor.", f"★ {PUAN}", [("m5", 21.0, .55), ("m4", 9.0, .45)])
SAMIMI = ("Hoca da ekip de çok samimi, kimse kendini yabancı hissetmiyor.", "", [("m5", 30.0, .45), ("m5", 33.0, .5)])
VARYANTLAR = {
  "A": [  # masa başı / tez yazanlar
    ("Tez yazan, masa başında çalışan herkes bunu kaydetsin.", r"masa başı çalışanlar\Nkaydet ↓", [("s49482", 3.5, .58)]),
    ("Altı ayda boynum beton oldu.", "boyun: beton", [("s9117", 3.0, .75)]),
    ("YouTube'dan egzersiz denedim, iki gün sürdü.", "", [("s9117", 6.0, .75)]),
    KONUM,
    ("Grup küçük, hoca tek tek düzeltiyor.", "", [("m1", 11.0, .5), ("m1", 30.0, .5)]),
    ESNEME,
    ("Ama ertesi sabah boynum ilk defa hafifti.", "", [("m1", 27.0, .5)]),
    KANIT, SAMIMI,
    ("Bornova'daysan bir deneme dersine git.", f"{SEMT} · {IG}", [("m1", 32.0, .5)]),
  ],
  "B": [  # reformer'a ilk biniş
    ("Reformer'a ilk bindiğim an:", "reformer'a ilk bindiğim an:", [("m1", 19.0, .5)]),
    ("Araba bir kaydı, kalbim durdu.", "", [("m1", 2.0, .5)]),
    ("Ama hoca bir saniye bile yanımdan ayrılmadı.", "hoca: hep yanında", [("m1", 11.0, .5), ("m1", 30.0, .5)]),
    KONUM,
    ESNEME,
    ("Bir ay sonra duruşum bile değişti.", "1 ay sonra", [("m1", 27.0, .5)]),
    KANIT, SAMIMI,
    ("Hiç denemediysen, ilk dersin burada olsun.", f"{SEMT} · {IG}", [("m1", 32.0, .5)]),
  ],
  "C": [  # nöbetçi sağlık çalışanları
    ("Nöbetten çıktım. Eve değil, buraya geliyorum.", r"nöbet çıkışı →", [("s4745", 1.0, .5), ("m4", 13.0, .5)]),
    ("On iki saat ayaktayım, belim bitmiş.", "12 saat ayakta", [("s45746", 2.0, .5)]),
    ("Spor salonuna gidecek enerjim yok, ama burası başka.", "ama burası başka", [("m1", 4.0, .5)]),
    KONUM,
    ("Grup küçük, hoca tek tek düzeltiyor.", "", [("m1", 11.0, .5), ("m1", 30.0, .5)]),
    ESNEME,
    ("Ama ertesi gün belim ilk defa rahattı.", "", [("m1", 27.0, .5)]),
    KANIT, SAMIMI,
    ("Nöbetçiler, bir deneme dersine gelin.", f"{SEMT} · {IG}", [("m1", 32.0, .5)]),
  ],
}

def sh(*a): subprocess.run(a, check=True)
def sure(f): return float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",str(f)]))
def ts(s): return f"{int(s//3600)}:{int(s%3600//60):02d}:{s%60:05.2f}"

def tts(metin, out):
    ca = os.environ.get("SSL_CERT_FILE", "/root/.ccr/ca-bundle.crt")
    import certifi
    if os.path.exists(ca): certifi.where = lambda: ca
    import edge_tts
    asyncio.run(edge_tts.Communicate(metin, SES, rate=HIZ).save(out))

def kaynak_yolu(k, W):
    src, _ = KAYNAK[k]
    if isinstance(src, str) and src.startswith("mixkit:"):
        i = src.split(":")[1]; f = W / f"mixkit{i}.mp4"
        if not f.exists():
            for r in ("1080", "720"):
                if subprocess.run(["curl","-sf","-m","180","-o",str(f),f"https://assets.mixkit.co/videos/{i}/{i}-{r}.mp4"]).returncode == 0: break
        return f
    if not pathlib.Path(src).exists(): sys.exit(f"Eksik klip: {src}")
    return src

SALLA = "9*sin(2*PI*t*0.8)+5*sin(2*PI*t*2.1)"; SALLAY = "8*sin(2*PI*t*0.6)+4*sin(2*PI*t*1.7)"
def filtre(tur, cx):
    son = "fps=30,setsar=1,eq=saturation=0.97:contrast=1.03,noise=alls=3:allf=t,format=yuv420p"
    if tur == "yatay":
        return f"scale=-2:2040,crop=1080:1920:x='min(max(iw*{cx}-540+{SALLA},0),iw-1080)':y='60+{SALLAY}',{son}"
    if tur == "dikey":
        return f"scale=1150:2044,crop=1080:1920:x='35+{SALLA}':y='62+{SALLAY}',{son}"
    return (f"split[a][b];[a]scale=-2:1920,crop=1080:1920,boxblur=28:2,eq=brightness=-0.08[bg];"
            f"[b]scale=-2:1180,crop=1080:1180:x='min(max(iw*{cx}-540+{SALLA},0),iw-1080)':y=0[fg];"
            f"[bg][fg]overlay=0:'(H-h)/2+{SALLAY}',{son}")

def main(v, W):
    SAHNELER = VARYANTLAR[v]; CIKTI = BURASI / f"mes-pilates-hook-{v}.mp4"
    t = 0.0; parcalar, sesler, konusma, yazilar = [], [], [], []
    for n, (metin, yazi, gorseller) in enumerate(SAHNELER, 1):
        tts(metin, W / f"l{n}.mp3")
        a = W / f"a{n}.wav"
        sh("ffmpeg","-v","error","-y","-i",str(W/f"l{n}.mp3"),"-af",
           f"silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,apad=pad_dur={GAP}",
           "-ar","48000","-ac","2",str(a))
        d = sure(a) + (SON_EK if n == len(SAHNELER) else 0)
        sesler.append(a)
        if yazi: yazilar.append((t, yazi))
        konusma.append((t, t + d, metin))
        for j, (k, ss, cx) in enumerate(gorseller):
            pd = d / len(gorseller); out = W / f"p{n}_{j}.mp4"
            sh("ffmpeg","-v","error","-y","-ss",str(ss),"-i",str(kaynak_yolu(k, W)),"-t",f"{pd:.3f}","-an",
               "-filter_complex",filtre(KAYNAK[k][1], cx),"-c:v","libx264","-preset","fast","-crf","18",str(out))
            parcalar.append(out)
        t += d; print(f"sahne {n}: {d:.2f} sn")
    (W/"v.txt").write_text("".join(f"file '{p}'\n" for p in parcalar))
    (W/"a.txt").write_text("".join(f"file '{p}'\n" for p in sesler))
    sh("ffmpeg","-v","error","-y","-f","concat","-safe","0","-i",str(W/"v.txt"),"-c","copy",str(W/"video.mp4"))
    sh("ffmpeg","-v","error","-y","-f","concat","-safe","0","-i",str(W/"a.txt"),"-c:a","pcm_s16le",str(W/"ses.wav"))
    ev = [f"Dialogue: 0,{ts(b)},{ts(yazilar[i+1][0] if i+1 < len(yazilar) else t)},Ekran,,0,0,0,,{y}" for i, (b, y) in enumerate(yazilar)]
    ev += [f"Dialogue: 1,{ts(b)},{ts(e)},Konusma,,0,0,0,,{m}" for b, e, m in konusma]
    ev.append(f"Dialogue: 0,{ts(t-1.8)},{ts(t)},Etiket,,0,0,0,,#reklam")
    (W/"y.ass").write_text("""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Ekran,DejaVu Sans,74,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,6,0,8,70,70,250,1
Style: Konusma,DejaVu Sans,56,&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,1,0,0,0,100,100,0,0,1,5,1,2,90,90,500,1
Style: Etiket,DejaVu Sans,38,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,3,0,9,40,40,60,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""" + "\n".join(ev) + "\n", encoding="utf-8")
    muzik = W/"m.mp3"
    ok = subprocess.run(["curl","-sf","-m","60","-o",str(muzik),"https://assets.mixkit.co/music/839/839.mp3"]).returncode == 0
    enc = ["-c:v","libx264","-preset","medium","-crf","23","-maxrate","6M","-bufsize","12M","-c:a","aac","-b:a","160k","-movflags","+faststart"]
    if ok:
        sh("ffmpeg","-v","error","-y","-i",str(W/"video.mp4"),"-i",str(W/"ses.wav"),"-ss","8","-i",str(muzik),"-filter_complex",
           f"[0:v]ass={W/'y.ass'}[v];[2:a]volume=0.12,afade=t=out:st={t-1.5:.2f}:d=1.5[m];[1:a]volume=1.6[s];[s][m]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]",
           "-map","[v]","-map","[a]","-t",f"{t:.3f}",*enc,str(CIKTI))
    else:
        sh("ffmpeg","-v","error","-y","-i",str(W/"video.mp4"),"-i",str(W/"ses.wav"),"-vf",f"ass={W/'y.ass'}","-map","0:v","-map","1:a",*enc,str(CIKTI))
    print(f"Hazır: {CIKTI} ({t:.1f} sn)")

if __name__ == "__main__":
    W = pathlib.Path(tempfile.mkdtemp())
    for v in (sys.argv[1:] or list(VARYANTLAR)):
        main(v.upper(), W)
