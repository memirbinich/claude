#!/usr/bin/env python3
"""Generates a 1080x1920 thumbnail (YouTube Shorts / TikTok cover) per video,
from its real source portrait photo + a bold hook headline + a stamp badge.

Output: assets/thumbnails/<id>.png
Usage: python3 tools/make_thumbnails.py
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_scenes import (  # noqa: E402
    W, H, GOLD, TEAL, MUTED_RED, NAVY_DARK,
    SOURCE_DIR, cover_fit, add_vignette, add_grain,
)

GOLD_LIGHT = (240, 214, 150)
from PIL import Image, ImageDraw, ImageFilter, ImageFont  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
THUMB_DIR = ROOT / "assets" / "thumbnails"
BG_DIR = ROOT / "assets" / "bg"
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def thumb_bg(photo_path: Path):
    img = cover_fit(Image.open(photo_path), W, H)
    overlay = Image.new("L", (W, H), 0)
    od = ImageDraw.Draw(overlay)
    top_y = int(H * 0.0)
    for y in range(H):
        t = y / H
        # darker at top (for headline) and bottom (for safe margin), lighter mid
        band = max(0.55 - abs(t - 0.22) * 1.1, 0.0) + max(0.55 - abs(t - 0.92) * 2.2, 0.0)
        od.line([(0, y), (W, y)], fill=int(255 * min(band, 1.0)))
    black = Image.new("RGB", (W, H), NAVY_DARK)
    img = Image.composite(black, img, overlay)
    img = add_vignette(img, 0.40)
    img = add_grain(img, 0.02)
    return img


def wrap_text(draw, text, font, max_width):
    words = text.split()
    lines, cur = [], ""
    for w in words:
        trial = (cur + " " + w).strip()
        if draw.textbbox((0, 0), trial, font=font)[2] <= max_width:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def draw_headline(img, text, color=GOLD_LIGHT, fontsize=92, top_y=140, max_width_frac=0.86):
    d = ImageDraw.Draw(img, "RGBA")
    font = ImageFont.truetype(FONT_BOLD, fontsize)
    max_w = int(W * max_width_frac)
    lines = wrap_text(d, text.upper(), font, max_w)
    y = top_y
    for line in lines:
        bbox = d.textbbox((0, 0), line, font=font)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        x = (W - tw) // 2
        # thick dark outline for readability over any photo
        for ox, oy in [(-5, -5), (5, -5), (-5, 5), (5, 5), (-5, 0), (5, 0), (0, -5), (0, 5)]:
            d.text((x + ox - bbox[0], y + oy - bbox[1]), line, font=font, fill=(6, 6, 8, 255))
        d.text((x - bbox[0], y - bbox[1]), line, font=font, fill=color)
        y += th + 20
    return img, y


def draw_stamp(img, text, color=MUTED_RED, cx=None, cy=None, angle=-14, fontsize=46):
    cx = cx if cx is not None else int(W * 0.76)
    cy = cy if cy is not None else int(H * 0.86)
    font = ImageFont.truetype(FONT_BOLD, fontsize)
    tmp = Image.new("RGBA", (520, 180), (0, 0, 0, 0))
    td = ImageDraw.Draw(tmp)
    bbox = td.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    pad_x, pad_y = 34, 20
    bw, bh = tw + pad_x * 2, th + pad_y * 2
    bx, by = (tmp.width - bw) // 2, (tmp.height - bh) // 2
    td.rounded_rectangle([bx, by, bx + bw, by + bh], radius=10, outline=color, width=7)
    td.text((bx + pad_x - bbox[0], by + pad_y - bbox[1]), text, font=font, fill=color)
    tmp = tmp.rotate(angle, resample=Image.BICUBIC, expand=True)
    base = img.convert("RGBA")
    base.alpha_composite(tmp, (cx - tmp.width // 2, cy - tmp.height // 2))
    return base.convert("RGB")


def save(img, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path)
    print(f"-> {path}")


def make(video_id, photo_file, headline, stamp_text, stamp_color=MUTED_RED):
    img = thumb_bg(SOURCE_DIR / photo_file)
    img, _ = draw_headline(img, headline)
    img = draw_stamp(img, stamp_text, color=stamp_color)
    save(img, THUMB_DIR / f"{video_id}.png")


def make_icon(video_id, bg_name, headline, stamp_text, stamp_color=MUTED_RED):
    # For subjects with no available real photo (no-fabrication rule): reuse
    # the scene's own icon-card background instead of faking a portrait.
    img = Image.open(BG_DIR / f"{bg_name}.png").convert("RGB")
    img, _ = draw_headline(img, headline, top_y=780)
    img = draw_stamp(img, stamp_text, color=stamp_color)
    save(img, THUMB_DIR / f"{video_id}.png")


def main():
    make(
        "ch1_index_fund_bet", "buffett_portrait.jpg",
        "He Bet $1,000,000 Against Wall Street",
        "HE WON", stamp_color=TEAL,
    )
    make(
        "ch2_credit_card_18pct", "buffett_portrait.jpg",
        "His Credit Card Warning Will Shock You",
        "18%", stamp_color=MUTED_RED,
    )
    make(
        "ch3_mcdonalds_breakfast", "buffett_portrait.jpg",
        "The Market Decided His Breakfast",
        "$150B+", stamp_color=GOLD,
    )
    make(
        "ch4_1958_house", "buffett_portrait.jpg",
        "He Never Left This $31,500 House",
        "$150B+", stamp_color=GOLD,
    )
    make(
        "ch8_kiyosaki_bankruptcy", "kiyosaki_portrait.jpg",
        "His Company Went Bankrupt — Owing $24M",
        "BANKRUPT", stamp_color=MUTED_RED,
    )
    make(
        "ch8_kiyosaki_bankruptcy_tr", "kiyosaki_portrait.jpg",
        "Şirketi 24 Milyon Dolar Borçla İflas Etti",
        "İFLAS", stamp_color=MUTED_RED,
    )
    make(
        "ch9_napoleon_hill_myth", "hill_portrait.jpg",
        "Is This Famous Origin Story Fake?",
        "MYTH?", stamp_color=GOLD,
    )
    make(
        "ch9_napoleon_hill_myth_tr", "hill_portrait.jpg",
        "Bu Kuruluş Hikayesi Uydurma mı?",
        "EFSANE?", stamp_color=GOLD,
    )
    make(
        "ch10_ramsey_bankruptcy", "ramsey_portrait.jpg",
        "The Debt-Free Guru Went Bankrupt Himself",
        "BANKRUPT", stamp_color=MUTED_RED,
    )
    make(
        "ch10_ramsey_bankruptcy_tr", "ramsey_portrait.jpg",
        "Borçsuz Yaşam Gurusu Kendisi İflas Etmişti",
        "İFLAS", stamp_color=MUTED_RED,
    )
    make_icon(
        "ch11_mustache_retirement", "icon_dollar_teal",
        "He Retired at 30 — No Lottery, No Startup Exit",
        "$600K", stamp_color=TEAL,
    )
    make_icon(
        "ch11_mustache_retirement_tr", "icon_dollar_teal",
        "30 Yaşında Emekli Oldu — Piyango Yok",
        "600K$", stamp_color=TEAL,
    )
    make(
        "ch12_orman_broker_loss", "orman_portrait.jpg",
        "She Lost $50,000 Before Becoming a Money Icon",
        "SHE LOST IT ALL", stamp_color=MUTED_RED,
    )
    make(
        "ch12_orman_broker_loss_tr", "orman_portrait.jpg",
        "Ünlü Olmadan Önce 50.000 Dolar Kaybetti",
        "HER ŞEYİNİ KAYBETTİ", stamp_color=MUTED_RED,
    )
    make_icon(
        "ch13_pape_barefoot_investor", "icon_book_gold",
        "Australia's Best-Selling Book Is About Money",
        "#1 BESTSELLER", stamp_color=GOLD,
    )
    make_icon(
        "ch13_pape_barefoot_investor_tr", "icon_book_gold",
        "Avustralya'nın En Çok Satan Kitabı Para Üzerine",
        "ÇOK SATAN #1", stamp_color=GOLD,
    )


if __name__ == "__main__":
    main()
