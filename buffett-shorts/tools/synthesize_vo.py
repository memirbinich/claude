#!/usr/bin/env python3
"""scripts/<id>.json icindeki sahnelerin VO metnini Piper TTS ile seslendirip
audio/vo/<id>.mp3 olarak yazar.

Ingilizce id'ler (ornek: ch8_kiyosaki_bankruptcy) -> en_US-ryan-high (sakin,
olgun erkek ses). "_tr" ile biten id'ler -> tr_TR-dfki-medium (erkek, TR).

Her sahne ayri sentezlenir, aralarina ~0.9sn sessizlik eklenir, ffmpeg concat
ile birlestirilir -- render.py'nin sessizlik-tabanli sahne senkronu buna gore
calisiyor (CLAUDE.md'de belgelendigi gibi).

Kullanim:
    python3 tools/synthesize_vo.py ch8_kiyosaki_bankruptcy
    python3 tools/synthesize_vo.py ch8_kiyosaki_bankruptcy_tr
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = ROOT / "scripts"
VO_DIR = ROOT / "audio" / "vo"
TMP_DIR = ROOT / ".tmp" / "vo_build"
MODELS_DIR = ROOT / ".tts_models"

EN_MODEL = MODELS_DIR / "en_US-ryan-high.onnx"
EN_CONFIG = MODELS_DIR / "en_US-ryan-high.onnx.json"
TR_MODEL = MODELS_DIR / "tr_TR-dfki-medium.onnx"
TR_CONFIG = MODELS_DIR / "tr_TR-dfki-medium.onnx.json"

SCENE_GAP_S = 0.9

# Turkce TTS (Piper tr_TR-dfki-medium), Latin harfli yabanci ozel isim/terimleri
# Turkce fonetik kurallarla (orn. 'c' -> /dʒ/) yanlis okuyor -- sadece SESE giden
# metni fonetik olarak duzeltiyoruz, ekranda/script'teki metin aynen kalir
# (kitap-videolari / 48-kanun / parfum-videolari projelerindeki ayni yontem).
TR_TTS_FIXES = [
    (re.compile(r"\bRich Global LLC\b"), "Riç Global Elel Si"),
    (re.compile(r"\bThe Learning Annex\b"), "Dı Lörning Aneks"),
    (re.compile(r"\bChapter 7\b"), "Çeptır Sevın"),
    (re.compile(r"\bAndrew Carnegie\b"), "Endru Karnegi"),
    (re.compile(r"\bCarnegie\b"), "Karnegi"),
]


def apply_tr_tts_fixes(text: str) -> str:
    for pattern, repl in TR_TTS_FIXES:
        text = pattern.sub(repl, text)
    return text


def ffprobe_duration(path: Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        capture_output=True, text=True, check=True,
    )
    return float(out.stdout.strip())


def synth_scene(text: str, model: Path, config: Path, out_wav: Path):
    subprocess.run(
        ["piper", "-m", str(model), "-c", str(config), "--sentence-silence", "0.25", "-f", str(out_wav)],
        input=text.encode("utf-8"), check=True, capture_output=True,
    )


def make_silence(duration_s: float, out_wav: Path):
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i",
         f"anullsrc=channel_layout=mono:sample_rate=22050", "-t", f"{duration_s:.3f}", str(out_wav)],
        check=True,
    )


def main():
    if len(sys.argv) < 2:
        print("kullanim: python3 tools/synthesize_vo.py <video_id>")
        sys.exit(1)
    video_id = sys.argv[1]
    is_tr = video_id.endswith("_tr")
    model, config = (TR_MODEL, TR_CONFIG) if is_tr else (EN_MODEL, EN_CONFIG)
    if not model.exists():
        print(f"HATA: model bulunamadi: {model}")
        sys.exit(1)

    data = json.loads((SCRIPTS_DIR / f"{video_id}.json").read_text(encoding="utf-8"))
    scenes = data["scenes"]

    build_dir = TMP_DIR / video_id
    build_dir.mkdir(parents=True, exist_ok=True)
    silence_wav = build_dir / "_gap.wav"
    make_silence(SCENE_GAP_S, silence_wav)

    concat_list = build_dir / "concat.txt"
    lines = []
    for i, scene in enumerate(scenes):
        text = scene["vo"]
        if is_tr:
            text = apply_tr_tts_fixes(text)
        out_wav = build_dir / f"scene_{i:02d}.wav"
        synth_scene(text, model, config, out_wav)
        lines.append(f"file '{out_wav.resolve()}'\n")
        if i < len(scenes) - 1:
            lines.append(f"file '{silence_wav.resolve()}'\n")
    concat_list.write_text("".join(lines), encoding="utf-8")

    VO_DIR.mkdir(parents=True, exist_ok=True)
    out_mp3 = VO_DIR / f"{video_id}.mp3"
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(concat_list),
         "-c:a", "libmp3lame", "-b:a", "192k", str(out_mp3)],
        check=True,
    )
    dur = ffprobe_duration(out_mp3)
    print(f"-> {out_mp3} ({dur:.2f}s)")


if __name__ == "__main__":
    main()
