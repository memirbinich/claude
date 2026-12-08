#!/usr/bin/env python3
"""Genç Osman türküsü animasyon videosunu derler.

4 dörtlük, gerçek sözler (kullanıcıdan alındı), 4 el-çizimi sahne + hareketli
asker animasyonu (yürüyüş/kılıç sallama döngüleri, bkz. make_scenes.py),
gerçek türkü kaydı. Zamanlama, kullanıcının belirttiği gerçek söz başlangıcı
(23.0s) ve şarkının vokal-bant RMS zarfından çıkarılan dörtlük sınırlarına
dayanıyor — hâlâ TAHMİNİ, kulaktan onay/düzeltme bekleniyor.

Kullanım: python3 tools/render.py
Çıktı: output/genc_osman.mp4
"""
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BG_DIR = ROOT / "assets" / "bg"
CHAR_DIR = ROOT / "assets" / "char"
OUT_DIR = ROOT / "output"
TMP_DIR = ROOT / ".tmp"
AUDIO = ROOT / "genc_osman.mp3"

W, H, FPS = 1080, 1920, 30
FONT = "Inter ExtraBold"
OUTRO_EXTRA = 6.0  # sarki bittikten sonra tarihsel bilgi karti icin ek sure

# Sozlerin gercek baslangici kullanicidan: 23.0s (mp3'te ilk mısra orada
# basliyor). Dortluk sinirlari, bu çapaya göre vokal-bant RMS zarfindaki
# (vocal_rms_db.npy) yerel minimumlardan yeniden cikarildi — yine de +-1-2s
# hata payi olabilir, kulaktan dogrulama/ düzeltme bekleniyor.
VERSES = [
    {
        "bg": "scene1.png",
        "bounds": (23.0, 34.0, 56.0),
        # Genc Osman yeniceri alayi icinde yuruyor — iki yoldasi arkada/daha
        # kucuk (grubun parcasi oldugunu gostermek icin), kendisi onde/buyuk.
        "anims": [
            {"dir": "companion_b", "fps": 8, "height": 360,
             "x": "10+(main_w-overlay_w-220)*(t/{dur:.3f})*1.05",
             "y": "980-overlay_h"},
            {"dir": "companion_a", "fps": 8, "height": 410,
             "x": "180+(main_w-overlay_w-260)*(t/{dur:.3f})*0.95",
             "y": "1040-overlay_h"},
            {"dir": "walk", "fps": 8, "height": 620,
             "x": "80+(main_w-overlay_w-160)*(t/{dur:.3f})",
             "y": "main_h-overlay_h-140"},
        ],
        "lines": [
            "Genç Osman dediğin bir küçük uşak",
            "Beline bağlamış ibrişim kuşak",
            "Askerin içinde birinci uşak",
            "Allah Allah deyip geçer Genç Osman of of",
        ],
    },
    {
        "bg": "scene2.png",
        "bounds": (56.0, 78.0, 99.0),
        # IV. Murad kusatmayi yonetiyor (on planda), uzakta ordu sutunu yuruyor.
        "anims": [
            {"dir": "walk_far", "fps": 6, "height": 300,
             "x": "(main_w-overlay_w)/2-60+40*sin(2*PI*t/6)",
             "y": "main_h*0.56-overlay_h/2"},
            {"dir": "sultan", "fps": 4, "height": 700,
             "x": "(main_w-overlay_w)/2+60",
             "y": "main_h-overlay_h-130"},
        ],
        "lines": [
            "Bağdadın içine girilmez yastan",
            "Her ana doğurmaz böyle bir aslan",
            "Kelle koltuğunda geliyor Kars'tan",
            "Allah Allah deyip geçer Genç Osman of of",
        ],
    },
    {
        "bg": "scene3.png",
        "bounds": (99.0, 123.0, 144.0),
        # Genc Osman kapida savasiyor, iki safevi askeri onunden kacisiyor.
        "anims": [
            {"dir": "flee_b", "fps": 9, "height": 340,
             "x": "main_w*0.72+120*(t/{dur:.3f})",
             "y": "main_h-overlay_h-100"},
            {"dir": "flee_a", "fps": 9, "height": 400,
             "x": "main_w*0.12-140*(t/{dur:.3f})",
             "y": "main_h-overlay_h-90"},
            {"dir": "fight", "fps": 10, "height": 760,
             "x": "(main_w-overlay_w)/2",
             "y": "main_h-overlay_h-120"},
        ],
        "lines": [
            "Bağdadın kapısın Genç Osman açtı",
            "Düşmanın cümlesi önünden kaçtı",
            "Kelle koltuğunda üç gün savaştı",
            "Allah Allah deyip geçer Genç Osman of of",
        ],
    },
    {
        "bg": "scene4.png",
        "bounds": (144.0, 161.0, None),  # None -> sarkinin gercek bitisiyle degistirilecek
        "anims": [
            {"dir": "stagger", "fps": 5, "height": 620,
             "x": "(main_w-overlay_w)/2-30*(t/{dur:.3f})",
             "y": "main_h-overlay_h-160",
             "fade_out": 8.0},
        ],
        "lines": [
            "Askerin ucu göründü Van'dan",
            "Kılıcın kabzası görünmez kandan",
            "Bağdadın içinde tozdan dumandan",
            "Toz duman içinde kaldı Genç Osman of of",
        ],
    },
]

HISTORY_NOTE = (
    "Genç Osman, 1638 Bağdat Kuşatması'nda şehit düşen gerçek bir asker.\\N"
    "Bugün köyü onun adını taşıyor: Gençosman, Aksaray."
)


def ffprobe_duration(path: Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=noprint_wrappers=1:nokey=1", str(path)],
        capture_output=True, text=True, check=True,
    )
    return float(out.stdout.strip())


def ass_time(t: float) -> str:
    if t < 0:
        t = 0
    h = int(t // 3600)
    m = int((t % 3600) // 60)
    s = t % 60
    return f"{h:d}:{m:02d}:{s:05.2f}"


def split_half(lines, start, end):
    """Iki satiri, karakter sayisina orantili olarak [start,end) icine yerlestir."""
    gap = 0.15
    usable = max(end - start - gap, 0.4)
    total_chars = sum(len(l) for l in lines) or 1
    events = []
    t = start
    for i, line in enumerate(lines):
        frac = len(line) / total_chars
        dur = usable * frac
        ev_start = t
        ev_end = t + dur if i < len(lines) - 1 else end - 0.05
        events.append((ev_start, ev_end, line))
        t = ev_end + gap
    return events


def build_ass(path: Path, song_duration: float):
    VERSES[3]["bounds"] = (VERSES[3]["bounds"][0], VERSES[3]["bounds"][1], song_duration)

    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Lyric,{FONT},78,&H00FFFFFF,&H000000FF,&H00141414,&H00000000,1,0,0,0,100,100,0,0,1,6,3,2,80,80,260,1
Style: Title,{FONT},58,&H00F2E7C9,&H000000FF,&H00141414,&H00000000,1,0,0,0,100,100,2,0,1,5,2,2,80,80,900,1
Style: History,{FONT},54,&H00F2E7C9,&H000000FF,&H00141414,&H00000000,1,0,0,0,100,100,0,0,1,5,2,5,100,100,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines_out = [header]

    # acilis basligi (0 -> ilk mısra)
    first_lyric_start = VERSES[0]["bounds"][0]
    lines_out.append(
        f"Dialogue: 0,{ass_time(0)},{ass_time(first_lyric_start)},Title,,0,0,0,,"
        f"{{\\fad(200,150)}}GENÇ OSMAN TÜRKÜSÜ\\N{{\\fs36}}gerçek bir hikaye\n"
    )

    for verse in VERSES:
        start, mid, end = verse["bounds"]
        half1 = split_half(verse["lines"][0:2], start, mid)
        half2 = split_half(verse["lines"][2:4], mid, end)
        for (s, e, text) in half1 + half2:
            lines_out.append(
                f"Dialogue: 0,{ass_time(s)},{ass_time(e)},Lyric,,0,0,0,,{{\\fad(120,120)}}{text}\n"
            )

    # kapanis tarihsel bilgi karti (sarki bittikten sonra)
    lines_out.append(
        f"Dialogue: 0,{ass_time(song_duration + 0.3)},{ass_time(song_duration + OUTRO_EXTRA)},History,,0,0,0,,"
        f"{{\\fad(400,400)}}{HISTORY_NOTE}\n"
    )

    path.write_text("".join(lines_out), encoding="utf-8")


def build_video(path: Path, song_duration: float):
    """Her dortluk icin: statik arka plan + uzerine binen hareketli asker
    animasyonu (overlay, x/y zamanla degisebilir) tek bir filter_complex'te
    birlestirilip, 4 sahne art arda eklenir (concat)."""
    inputs = []
    filters = []
    n = len(VERSES)
    input_count = 0
    for i, verse in enumerate(VERSES):
        start, _, end = verse["bounds"]
        end = end if end is not None else song_duration
        eff_start = 0.0 if i == 0 else start  # ilk sahne, girisi (0->start) de kapsasin
        dur = end - eff_start
        if i == n - 1:
            dur += OUTRO_EXTRA  # son sahne, tarihsel kart suresince de ekranda kalsin

        bg_input_idx = input_count
        inputs += ["-loop", "1", "-t", f"{dur:.3f}", "-i", str(BG_DIR / verse["bg"])]
        input_count += 1

        filters.append(
            f"[{bg_input_idx}:v]scale={W}:{H}:force_original_aspect_ratio=increase,"
            f"crop={W}:{H},fps={FPS},format=yuv420p[bg{i}_0]"
        )

        # birden fazla karakter ust uste binebilir (ana figur + yoldaslar/
        # dusmanlar); her biri bir onceki katmanin uzerine overlay edilir.
        layer_label = f"bg{i}_0"
        for j, anim in enumerate(verse["anims"]):
            char_input_idx = input_count
            inputs += [
                "-stream_loop", "-1", "-framerate", str(anim["fps"]), "-t", f"{dur:.3f}",
                "-i", str(CHAR_DIR / anim["dir"] / "frame_%02d.png"),
            ]
            input_count += 1

            x_expr = anim["x"].format(dur=dur)
            y_expr = anim["y"].format(dur=dur) if "{dur" in anim["y"] else anim["y"]

            fade = ""
            if "fade_out" in anim:
                fd = anim["fade_out"]
                fst = max(dur - fd, 0.0)
                fade = f",fade=t=out:st={fst:.3f}:d={fd:.3f}:alpha=1"

            filters.append(
                f"[{char_input_idx}:v]scale=-1:{anim['height']},format=rgba{fade}[ch{i}_{j}]"
            )
            next_label = f"v{i}" if j == len(verse["anims"]) - 1 else f"bg{i}_{j + 1}"
            filters.append(
                f"[{layer_label}][ch{i}_{j}]overlay=x='{x_expr}':y='{y_expr}'[{next_label}]"
            )
            layer_label = next_label

    concat_inputs = "".join(f"[v{i}]" for i in range(n))
    filters.append(f"{concat_inputs}concat=n={n}:v=1:a=0[outv]")
    filter_complex = ";".join(filters)

    cmd = [
        "ffmpeg", "-y", "-v", "error",
        *inputs,
        "-filter_complex", filter_complex,
        "-map", "[outv]",
        str(path),
    ]
    subprocess.run(cmd, check=True)


def mux_final(bg_video: Path, ass_path: Path, song_duration: float, out_path: Path):
    total = song_duration + OUTRO_EXTRA
    cmd = [
        "ffmpeg", "-y", "-v", "error",
        "-i", str(bg_video),
        "-i", str(AUDIO),
        "-filter_complex",
        f"[0:v]ass={ass_path}[v];[1:a]apad[a]",
        "-map", "[v]", "-map", "[a]",
        "-t", f"{total:.3f}",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "medium",
        "-c:a", "aac", "-b:a", "192k",
        str(out_path),
    ]
    subprocess.run(cmd, check=True)


def main():
    TMP_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    song_duration = ffprobe_duration(AUDIO)
    print(f"sarki suresi: {song_duration:.3f}s")

    ass_path = TMP_DIR / "genc_osman.ass"
    build_ass(ass_path, song_duration)
    print(f"-> {ass_path}")

    video = TMP_DIR / "bg_char.mp4"
    build_video(video, song_duration)
    print(f"-> {video}")

    out_path = OUT_DIR / "genc_osman.mp4"
    mux_final(video, ass_path, song_duration, out_path)
    print(f"-> {out_path}")


if __name__ == "__main__":
    main()
