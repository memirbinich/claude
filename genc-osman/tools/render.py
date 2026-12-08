#!/usr/bin/env python3
"""Genç Osman türküsü animasyon videosunu derler.

4 dörtlük, gerçek sözler (kullanıcıdan alındı), 4 el-çizimi sahne (bkz.
make_scenes.py), gerçek türkü kaydı. Zamanlama, şarkının vokal-bant RMS
zarfından çıkarılan tahmini satır/dörtlük sınırlarına dayanıyor — KESİN
DEĞİL, kullanıcının kulaktan onayı/düzeltmesi bekleniyor (ilk taslak).

Kullanım: python3 tools/render.py
Çıktı: output/genc_osman.mp4
"""
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BG_DIR = ROOT / "assets" / "bg"
OUT_DIR = ROOT / "output"
TMP_DIR = ROOT / ".tmp"
AUDIO = ROOT / "genc_osman.mp3"

W, H, FPS = 1080, 1920, 30
FONT = "Inter ExtraBold"
OUTRO_EXTRA = 6.0  # sarki bittikten sonra tarihsel bilgi karti icin ek sure

# Tahmini dortluk/satir sinirlari (vokal-bant RMS zarfi uzerinden, +-1-2s
# hata payi olabilir; kullanicinin kulaktan dogrulamasi/ duzeltmesi gerekiyor).
VERSES = [
    {
        "bg": "scene1.png",
        "bounds": (1.3, 11.8, 28.0),
        "lines": [
            "Genç Osman dediğin bir küçük uşak",
            "Beline bağlamış ibrişim kuşak",
            "Askerin içinde birinci uşak",
            "Allah Allah deyip geçer Genç Osman of of",
        ],
    },
    {
        "bg": "scene2.png",
        "bounds": (28.0, 50.0, 74.0),
        "lines": [
            "Bağdadın içine girilmez yastan",
            "Her ana doğurmaz böyle bir aslan",
            "Kelle koltuğunda geliyor Kars'tan",
            "Allah Allah deyip geçer Genç Osman of of",
        ],
    },
    {
        "bg": "scene3.png",
        "bounds": (74.0, 96.0, 118.0),
        "lines": [
            "Bağdadın kapısın Genç Osman açtı",
            "Düşmanın cümlesi önünden kaçtı",
            "Kelle koltuğunda üç gün savaştı",
            "Allah Allah deyip geçer Genç Osman of of",
        ],
    },
    {
        "bg": "scene4.png",
        "bounds": (118.0, 140.0, None),  # None -> sarkinin gercek bitisiyle degistirilecek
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
    v4_end = song_duration
    VERSES[3]["bounds"] = (VERSES[3]["bounds"][0], VERSES[3]["bounds"][1], v4_end)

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
            esc = text.replace("'", "\\'")
            lines_out.append(
                f"Dialogue: 0,{ass_time(s)},{ass_time(e)},Lyric,,0,0,0,,{{\\fad(120,120)}}{esc}\n"
            )

    # kapanis tarihsel bilgi karti (sarki bittikten sonra)
    lines_out.append(
        f"Dialogue: 0,{ass_time(song_duration + 0.3)},{ass_time(song_duration + OUTRO_EXTRA)},History,,0,0,0,,"
        f"{{\\fad(400,400)}}{HISTORY_NOTE}\n"
    )

    path.write_text("".join(lines_out), encoding="utf-8")


def build_background(path: Path, song_duration: float):
    total = song_duration + OUTRO_EXTRA
    inputs = []
    filters = []
    for i, verse in enumerate(VERSES):
        start, _, end = verse["bounds"]
        end = end if end is not None else song_duration
        dur = end - start
        if i == len(VERSES) - 1:
            dur += OUTRO_EXTRA  # son sahne, tarihsel kart suresince de ekranda kalsin
        img = BG_DIR / verse["bg"]
        inputs += ["-loop", "1", "-t", f"{dur:.3f}", "-i", str(img)]
        filters.append(
            f"[{i}:v]scale={W}:{H}:force_original_aspect_ratio=increase,"
            f"crop={W}:{H},fps={FPS},format=yuv420p[v{i}]"
        )
    concat_inputs = "".join(f"[v{i}]" for i in range(len(VERSES)))
    filters.append(f"{concat_inputs}concat=n={len(VERSES)}:v=1:a=0[outv]")
    filter_complex = ";".join(filters)

    cmd = [
        "ffmpeg", "-y", "-v", "error",
        *inputs,
        "-filter_complex", filter_complex,
        "-map", "[outv]",
        "-t", f"{total:.3f}",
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

    bg_video = TMP_DIR / "bg.mp4"
    build_background(bg_video, song_duration)
    print(f"-> {bg_video}")

    out_path = OUT_DIR / "genc_osman.mp4"
    mux_final(bg_video, ass_path, song_duration, out_path)
    print(f"-> {out_path}")


if __name__ == "__main__":
    main()
