#!/usr/bin/env python3
"""Export each scripts/*.json VO text as one .txt file (for manual ElevenLabs
generation, or word-count review), same pattern as the other projects.

Usage:
    python3 tools/export_vo_texts.py                 # all scripts
    python3 tools/export_vo_texts.py ch1_index_fund_bet  # one script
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
    scene_blocks = []
    for s in data["scenes"]:
        vo = s["vo"]
        sentences = [p.strip() for p in SENTENCE_SPLIT_RE.split(vo.strip()) if p.strip()]
        scene_blocks.append(" ".join(sentences))
    text = " ".join(scene_blocks)
    word_count = len(text.split())
    out_path = out_dir / f"{video_id}.txt"
    out_path.write_text(text, encoding="utf-8")
    has_placeholder = "[" in text and "]" in text
    return out_path, word_count, has_placeholder


def main():
    ids = sys.argv[1:]
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    if ids:
        paths = [SCRIPTS_DIR / f"{i}.json" for i in ids]
    else:
        paths = sorted(SCRIPTS_DIR.glob("*.json"))

    for p in paths:
        if not p.exists():
            print(f"[skipped] {p} not found")
            continue
        out_path, word_count, has_placeholder = export_one(p, OUT_DIR)
        flag = "  <-- has [BRACKET PLACEHOLDER], fill in first!" if has_placeholder else ""
        in_range = "OK (65-90)" if 65 <= word_count <= 90 else f"OUT OF RANGE ({word_count})"
        print(f"-> {out_path}  [{word_count} words, {in_range}]{flag}")


if __name__ == "__main__":
    main()
