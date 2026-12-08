#!/usr/bin/env python3
"""48 Kanun video render pipeline.

scripts/<id>.json + audio/vo/<id>.mp3 -> output/<id>.mp4

Sahne sinirlari SESTEKI GERCEK DURAKLAMALARDAN tespit edilir (ffmpeg
silencedetect): her sahnenin VO metni TEK CUMLE olacak sekilde yazilmali
(script yazarken buna dikkat et — ic ice iki cumle ya da "..." TTS'te
beklenmeyen ekstra bir duraklama yaratip sahneleri kaydirir). Script'teki
sahne sayisi N ise, seste N-1 tane "uzun" (>=UZUN_DURAKLAMA_ESIGI) duraklama
bulunmasi beklenir; sayi tutmazsa eski (karakter sayisina orantili) yonteme
dusulur ve ekrana UYARI basilir — bu durumda video "kayabilir", script'i
tek-cumlelik sahnelere bolmek gerekir.

Ekran yazisi (on_screen) her sahne boyunca ekranda kalir (TikTok/Shorts tipi
"bold caption" formati), VO'nun birebir transkripti degildir.

Kullanim:
    python3 tools/render.py law1
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = ROOT / "scripts"
BG_DIR = ROOT / "assets" / "bg"
VO_DIR = ROOT / "audio" / "vo"
OUT_DIR = ROOT / "output"
TMP_DIR = ROOT / ".tmp"

W, H, FPS = 1080, 1920, 30
OUTRO_EXTRA = 1.3  # son sahnenin sonuna eklenen sessiz "nefes" suresi
SILENCE_NOISE_DB = "-30dB"
SILENCE_MIN_DUR = 0.5  # bundan kisa duraklamalar (virgul ici nefes vb.) sayilmaz


def ffprobe_duration(path: Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        capture_output=True, text=True, check=True,
    )
    return float(out.stdout.strip())


def detect_long_silences(audio_path: Path):
    out = subprocess.run(
        ["ffmpeg", "-i", str(audio_path),
         "-af", f"silencedetect=noise={SILENCE_NOISE_DB}:d={SILENCE_MIN_DUR}",
         "-f", "null", "-"],
        capture_output=True, text=True,
    )
    log = out.stderr
    starts = [float(m) for m in re.findall(r"silence_start:\s*(-?[\d.]+)", log)]
    ends = [float(m) for m in re.findall(r"silence_end:\s*([\d.]+)", log)]
    return list(zip(starts, ends))


def compute_scene_durations_proportional(scenes, total_audio_dur):
    weights = [max(len(s["vo"]), 1) for s in scenes]
    total_w = sum(weights)
    durs = [total_audio_dur * w / total_w for w in weights]
    durs[-1] += OUTRO_EXTRA
    return durs


SNAP_WINDOW = 2.0  # orantili tahminin, gercek bir duraklamaya "yapisabilecegi" azami mesafe (s)


def compute_scene_durations(scenes, total_audio_dur, audio_path: Path):
    """Once karakter-uzunluguna orantili kaba sinir tahminleri cikarilir.
    Sesteki GERCEK uzun duraklama sayisi tam beklenen sinir sayisina esitse
    (normal durum — her sahne tek cumle oldugu icin), tespit edilen
    duraklamalar SIRAYLA dogrudan sinir olarak kullanilir (en guvenilir yol).
    Sayi tutmazsa, orantili tahminler sese gore MONOTONIK (sirayi bozmadan)
    en yakin duraklamaya yapistirilir; o da bulunamazsa o tek sinir icin
    orantili tahminde kalinir."""
    expected_gaps = len(scenes) - 1
    prop_durs = compute_scene_durations_proportional(scenes, total_audio_dur)
    prop_boundaries = []
    acc = 0.0
    for d in prop_durs[:-1]:
        acc += d
        prop_boundaries.append(acc)

    silences = detect_long_silences(audio_path)
    # seste konusma bitince kalan "kuyruk sessizligi" bir sahne siniri degildir
    TAIL_MARGIN = 2.0
    silences = [(s, e) for s, e in silences if (total_audio_dur - s) > TAIL_MARGIN]
    mids = sorted((s + e) / 2 for s, e in silences)
    print(f"Tespit edilen uzun duraklama: {len(mids)} (beklenen sinir sayisi: {expected_gaps})")

    if len(mids) == expected_gaps:
        snapped = mids
    else:
        print("UYARI: duraklama sayisi tutmuyor, sirayi bozmayan en-yakin-eslestirmeye dusuluyor.")
        snapped = []
        ptr = 0
        unmatched = 0
        for pb in prop_boundaries:
            best_i, best_dist = None, None
            for i in range(ptr, len(mids)):
                dist = abs(mids[i] - pb)
                if dist < SNAP_WINDOW and (best_dist is None or dist < best_dist):
                    best_i, best_dist = i, dist
                elif best_i is not None and mids[i] - pb > SNAP_WINDOW:
                    break
            if best_i is not None:
                snapped.append(mids[best_i])
                ptr = best_i + 1
            else:
                unmatched += 1
                snapped.append(pb)
        if unmatched:
            print(f"  ({unmatched} sinir icin yakinda duraklama bulunamadi, orantili tahmine dusuldu.)")

    durs = []
    prev = 0.0
    for b in snapped:
        durs.append(max(b - prev, 0.05))
        prev = b
    durs.append(total_audio_dur - prev)
    durs[-1] += OUTRO_EXTRA
    return durs


def ass_escape(text: str) -> str:
    return text.replace("{", "(").replace("}", ")")


def build_ass(scenes, durs, path: Path):
    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Caption,Arial Black,72,&H00F2F2F2,&H000000FF,&H00141414,&H00000000,1,0,0,0,100,100,0,0,1,6,2,2,60,60,200,1
Style: LawCard,Arial Black,84,&H0050A8D8,&H000000FF,&H00141414,&H00000000,1,0,0,0,100,100,0,0,1,6,2,5,60,60,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""

    def fmt_t(t):
        h = int(t // 3600)
        m = int((t % 3600) // 60)
        s = t - h * 3600 - m * 60
        return f"{h:d}:{m:02d}:{s:05.2f}"

    lines = [header]
    t = 0.0
    for scene, dur in zip(scenes, durs):
        start, end = t, t + dur
        style = "LawCard" if scene["id"] == "law_card" else "Caption"
        text = ass_escape(scene["on_screen"]).replace("\n", "\\N")
        fade_in, fade_out = 180, 180
        lines.append(
            f"Dialogue: 0,{fmt_t(start)},{fmt_t(end)},{style},,0,0,0,,{{\\fad({fade_in},{fade_out})}}{text}\n"
        )
        t = end

    path.write_text("".join(lines), encoding="utf-8")


def build_video(scenes, durs, path: Path):
    inputs = []
    filters = []
    labels = []
    for i, (scene, dur) in enumerate(zip(scenes, durs)):
        img_path = BG_DIR / f"{scene['bg']}.png"
        inputs += ["-loop", "1", "-t", f"{dur:.3f}", "-i", str(img_path)]
        filters.append(
            f"[{i}:v]scale={W}:{H}:force_original_aspect_ratio=increase,"
            f"crop={W}:{H},fps={FPS},format=yuv420p[v{i}]"
        )
        labels.append(f"[v{i}]")
    filters.append(f"{''.join(labels)}concat=n={len(scenes)}:v=1:a=0[outv]")
    filter_complex = ";".join(filters)
    cmd = ["ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex", filter_complex, "-map", "[outv]", str(path)]
    subprocess.run(cmd, check=True)


def mux_final(bg_path: Path, ass_path: Path, audio_path: Path, out_path: Path, total_dur: float):
    filter_complex = f"[0:v]ass={ass_path}[v];[1:a]apad[a]"
    cmd = [
        "ffmpeg", "-y", "-v", "error",
        "-i", str(bg_path), "-i", str(audio_path),
        "-filter_complex", filter_complex,
        "-map", "[v]", "-map", "[a]",
        "-t", f"{total_dur:.3f}",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k",
        str(out_path),
    ]
    subprocess.run(cmd, check=True)


SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+")


def lint_scenes(scenes):
    """Her sahnenin VO'su TEK cumle olmali, yoksa TTS'te gizli bir ekstra
    duraklama olusup compute_scene_durations'in pause-sayisi beklentisini
    bozar (ses/altyazi kaymasina yol acar)."""
    problems = []
    for s in scenes:
        vo = s["vo"]
        parts = [p for p in SENTENCE_SPLIT_RE.split(vo.strip()) if p.strip()]
        if len(parts) > 1:
            problems.append(f"  {s['id']}: {len(parts)} cumle icinde gizli -> {vo!r}")
        if "..." in vo:
            problems.append(f"  {s['id']}: icinde '...' var (ekstra duraklama riski) -> {vo!r}")
    if problems:
        print("UYARI: su sahnelerin VO'su tek cumle degil, senkron kayabilir:")
        print("\n".join(problems))


def main():
    if len(sys.argv) < 2:
        print("kullanim: python3 tools/render.py <video_id>")
        sys.exit(1)
    video_id = sys.argv[1]
    data = json.loads((SCRIPTS_DIR / f"{video_id}.json").read_text(encoding="utf-8"))
    scenes = data["scenes"]
    lint_scenes(scenes)

    audio_path = VO_DIR / f"{video_id}.mp3"
    audio_dur = ffprobe_duration(audio_path)
    durs = compute_scene_durations(scenes, audio_dur, audio_path)
    total_dur = sum(durs)

    TMP_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    ass_path = TMP_DIR / f"{video_id}.ass"
    bg_path = TMP_DIR / f"{video_id}_bg.mp4"
    out_path = OUT_DIR / f"{video_id}.mp4"

    print("Sahne sureleri (s):")
    for scene, dur in zip(scenes, durs):
        print(f"  {scene['id']:<14} {dur:6.2f}")
    print(f"Toplam: {total_dur:.2f}s (ses: {audio_dur:.2f}s)")

    build_ass(scenes, durs, ass_path)
    build_video(scenes, durs, bg_path)
    mux_final(bg_path, ass_path, audio_path, out_path, total_dur)
    print(f"-> {out_path}")


if __name__ == "__main__":
    main()
