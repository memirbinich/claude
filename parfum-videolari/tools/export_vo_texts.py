#!/usr/bin/env python3
"""scripts/*.json icindeki VO metinlerini, Speechma (ya da baska bir TTS
sitesi) uzerinde elle seslendirmek icin, video basina tek bir .txt dosyasi
olarak disari yazar.

Cikan metni oldugu gibi Speechma'ya yapistirip uretilen mp3'u
audio/vo/<video_id>.mp3 olarak kaydet; render.py bu dosyayi bulunca
otomatik olarak sahne sahne TTS yerine onu kullanir.

Kullanim:
    python3 tools/export_vo_texts.py            # tum scriptler
    python3 tools/export_vo_texts.py M1 A2       # sadece belirtilenler
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = ROOT / "scripts"
OUT_DIR = ROOT / ".tmp" / "vo_texts"

SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+")


def export_one(json_path: Path, out_dir: Path):
    data = json.loads(json_path.read_text(encoding="utf-8"))
    video_id = data["id"]
    # Her cumleden sonra bos satir birak: Speechma noktadan sonra boşlukla
    # karşılaşınca daha belirgin, tutarlı bir duraklama veriyor (sadece
    # sahneler arasında değil, bir sahnenin içindeki her cümleden sonra da).
    scene_blocks = []
    for s in data["scenes"]:
        sentences = [p.strip() for p in SENTENCE_SPLIT_RE.split(s["vo"].strip()) if p.strip()]
        scene_blocks.append("\n\n".join(sentences))
    text = "\n\n".join(scene_blocks)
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
