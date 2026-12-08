#!/usr/bin/env python3
"""scripts/*.json icindeki VO metinlerini Speechma (ya da baska TTS) uzerinde
elle seslendirmek icin video basina tek bir .txt dosyasi olarak disari yazar.

Cikan metni oldugu gibi Speechma'ya yapistirip uretilen mp3'u
audio/vo/<id>.mp3 olarak kaydet.

Kullanim:
    python3 tools/export_vo_texts.py            # tum scriptler
    python3 tools/export_vo_texts.py law1        # sadece belirtilen
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = ROOT / "scripts"
OUT_DIR = ROOT / ".tmp" / "vo_texts"

SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+")

# Fransizca ozel isimler Turkce TTS'te (Speechma) yanlis okunuyor — sadece SESE
# giden metni fonetik olarak duzeltiyoruz, ekranda/script'teki metin aynen
# kalir (parfum-videolari projesindeki ayni yontem).
TTS_PRONUNCIATION_FIXES = [
    (re.compile(r"\bFouquet\b"), "Fuke"),
    (re.compile(r"\bVaux-le-Vicomte\b"), "Vo lö Vikont"),
    (re.compile(r"\bColbert\b"), "Kolber"),
    (re.compile(r"\bVoltaire\b"), "Volter"),
    (re.compile(r"\bd'Artagnan\b"), "Dartanyan"),
    (re.compile(r"\bPignerol\b"), "Pinyerol"),
    (re.compile(r"\bMolière\b"), "Molyer"),
    (re.compile(r"\bLouis\b"), "Lui"),
    (re.compile(r"\bP\.T\. Barnum\b"), "Barnum"),
]


def apply_tts_pronunciation_fixes(text: str) -> str:
    for pattern, repl in TTS_PRONUNCIATION_FIXES:
        text = pattern.sub(repl, text)
    return text


def export_one(json_path: Path, out_dir: Path):
    data = json.loads(json_path.read_text(encoding="utf-8"))
    video_id = data["id"]
    scene_blocks = []
    for s in data["scenes"]:
        vo = apply_tts_pronunciation_fixes(s["vo"])
        sentences = [p.strip() for p in SENTENCE_SPLIT_RE.split(vo.strip()) if p.strip()]
        scene_blocks.append(" ".join(sentences))
    text = " ".join(scene_blocks)
    out_path = out_dir / f"{video_id}.txt"
    out_path.write_text(text, encoding="utf-8")
    has_placeholder = "[" in text and "]" in text
    return out_path, has_placeholder


def main():
    ids = sys.argv[1:]
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    if ids:
        paths = [SCRIPTS_DIR / f"{i}.json" for i in ids]
    else:
        paths = sorted(SCRIPTS_DIR.glob("*.json"))

    for p in paths:
        if not p.exists():
            print(f"[atlandi] {p} yok")
            continue
        out_path, has_placeholder = export_one(p, OUT_DIR)
        flag = "  <-- ICINDE [KOSELI PARANTEZ] var, once doldur!" if has_placeholder else ""
        print(f"-> {out_path}{flag}")


if __name__ == "__main__":
    main()
