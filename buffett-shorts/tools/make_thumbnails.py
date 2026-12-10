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
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
THUMB_DIR = ROOT / "assets" / "thumbnails"
BG_DIR = ROOT / "assets" / "bg"
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


# Named visual "looks" so that different videos of the SAME person (or
# different people) don't all get the same cover with just different text.
# Each look controls: photo framing (zoom/vertical focus), a duotone color
# tint (or None for full color), where the headline sits, and where/how the
# stamp badge is angled. "classic" is the original ch1 look — kept as-is.
LOOKS = {
    "classic": dict(
        zoom=1.0, focus_y=0.5, tint=None,
        headline_anchor="top", headline_margin=140, headline_color=GOLD_LIGHT,
        stamp_cx=0.76, stamp_cy=0.86, stamp_angle=-14,
    ),
    "duotone_red": dict(
        zoom=1.18, focus_y=0.32, tint=((22, 6, 8), (255, 214, 196)),
        headline_anchor="bottom", headline_margin=430, headline_color=(255, 238, 230),
        stamp_cx=0.26, stamp_cy=0.14, stamp_angle=10,
    ),
    "duotone_gold_warm": dict(
        zoom=1.0, focus_y=0.55, tint=((24, 16, 4), (255, 226, 160)),
        headline_anchor="top", headline_margin=140, headline_color=(255, 255, 255),
        stamp_cx=0.24, stamp_cy=0.86, stamp_angle=-8,
    ),
    "cool_teal_closeup": dict(
        zoom=1.28, focus_y=0.30, tint=((4, 16, 16), (196, 238, 228)),
        headline_anchor="bottom", headline_margin=360, headline_color=(222, 255, 248),
        stamp_cx=0.78, stamp_cy=0.15, stamp_angle=12,
    ),
    "mono_noir": dict(
        zoom=1.0, focus_y=0.5, tint=((6, 6, 8), (228, 228, 232)),
        headline_anchor="bottom", headline_margin=420, headline_color=GOLD_LIGHT,
        stamp_cx=0.25, stamp_cy=0.15, stamp_angle=-10,
    ),
    "sepia_vintage": dict(
        zoom=0.94, focus_y=0.45, tint=((22, 16, 8), (236, 210, 164)),
        headline_anchor="top", headline_margin=160, headline_color=(255, 255, 255),
        stamp_cx=0.78, stamp_cy=0.86, stamp_angle=9,
    ),
    "duotone_navy_ice": dict(
        zoom=1.1, focus_y=0.38, tint=((8, 12, 22), (206, 222, 240)),
        headline_anchor="top", headline_margin=150, headline_color=(224, 236, 250),
        stamp_cx=0.25, stamp_cy=0.86, stamp_angle=-11,
    ),
    "full_color_bold_closeup": dict(
        zoom=1.32, focus_y=0.28, tint=None,
        headline_anchor="bottom", headline_margin=380, headline_color=(255, 255, 255),
        stamp_cx=0.5, stamp_cy=0.15, stamp_angle=-6,
    ),
}


def cover_fit_zoom(img, w, h, zoom=1.0, focus_y=0.5):
    img = img.convert("RGB")
    src_w, src_h = img.size
    scale = max(w / src_w, h / src_h) * zoom
    new_w, new_h = max(1, round(src_w * scale)), max(1, round(src_h * scale))
    img = img.resize((new_w, new_h), Image.LANCZOS)
    left = (new_w - w) // 2
    top = int((new_h - h) * focus_y)
    top = max(0, min(top, new_h - h))
    return img.crop((left, top, left + w, top + h))


def duotone(img, shadow, highlight):
    gray = ImageOps.grayscale(img)
    gray = ImageOps.autocontrast(gray, cutoff=1)
    return ImageOps.colorize(gray, black=shadow, white=highlight).convert("RGB")


def thumb_bg(photo_path: Path, look):
    img = cover_fit_zoom(Image.open(photo_path), W, H, zoom=look["zoom"], focus_y=look["focus_y"])
    if look["tint"]:
        img = duotone(img, *look["tint"])
    overlay = Image.new("L", (W, H), 0)
    od = ImageDraw.Draw(overlay)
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


def draw_headline(img, text, color=GOLD_LIGHT, fontsize=92, anchor="top", margin=140, max_width_frac=0.86):
    d = ImageDraw.Draw(img, "RGBA")
    font = ImageFont.truetype(FONT_BOLD, fontsize)
    max_w = int(W * max_width_frac)
    lines = wrap_text(d, text.upper(), font, max_w)
    line_boxes = [d.textbbox((0, 0), line, font=font) for line in lines]
    line_heights = [b[3] - b[1] for b in line_boxes]
    total_h = sum(line_heights) + 20 * (len(lines) - 1)
    y = margin if anchor == "top" else (H - margin - total_h)
    for line, bbox, th in zip(lines, line_boxes, line_heights):
        tw = bbox[2] - bbox[0]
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


def make(video_id, photo_file, headline, stamp_text, stamp_color=MUTED_RED, look="classic"):
    cfg = LOOKS[look]
    img = thumb_bg(SOURCE_DIR / photo_file, cfg)
    img, _ = draw_headline(
        img, headline, color=cfg["headline_color"],
        anchor=cfg["headline_anchor"], margin=cfg["headline_margin"],
    )
    img = draw_stamp(
        img, stamp_text, color=stamp_color,
        cx=int(W * cfg["stamp_cx"]), cy=int(H * cfg["stamp_cy"]), angle=cfg["stamp_angle"],
    )
    save(img, THUMB_DIR / f"{video_id}.png")


def make_icon(video_id, bg_name, headline, stamp_text, stamp_color=MUTED_RED,
              headline_anchor="top", headline_margin=780, stamp_cx=0.76, stamp_cy=0.86, stamp_angle=-14):
    # For subjects with no available real photo (no-fabrication rule): reuse
    # the scene's own icon-card background instead of faking a portrait.
    img = Image.open(BG_DIR / f"{bg_name}.png").convert("RGB")
    img, _ = draw_headline(img, headline, anchor=headline_anchor, margin=headline_margin)
    img = draw_stamp(img, stamp_text, color=stamp_color,
                      cx=int(W * stamp_cx), cy=int(H * stamp_cy), angle=stamp_angle)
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
        "18%", stamp_color=MUTED_RED, look="duotone_red",
    )
    make(
        "ch3_mcdonalds_breakfast", "buffett_portrait.jpg",
        "The Market Decided His Breakfast",
        "$150B+", stamp_color=GOLD, look="duotone_gold_warm",
    )
    make(
        "ch4_1958_house", "buffett_portrait.jpg",
        "He Never Left This $31,500 House",
        "$150B+", stamp_color=TEAL, look="cool_teal_closeup",
    )
    make(
        "ch7_kiyosaki_rich_dad_poor_dad", "rich_dad_poor_dad_cover.jpg",
        "The Asset Definition That Sold 40 Million Books",
        "40M+ SOLD", stamp_color=GOLD,
    )
    make(
        "ch7_kiyosaki_rich_dad_poor_dad_tr", "rich_dad_poor_dad_cover.jpg",
        "Kırk Milyon Kopya Sattıran Tek Kelime",
        "40M+ SATIŞ", stamp_color=GOLD,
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
    make(
        "ch13_pape_barefoot_investor", "barefoot_investor_cover.jpg",
        "Australia's Best-Selling Book Is About Money",
        "#1 BESTSELLER", stamp_color=GOLD,
    )
    make(
        "ch13_pape_barefoot_investor_tr", "barefoot_investor_cover.jpg",
        "Avustralya'nın En Çok Satan Kitabı Para Üzerine",
        "ÇOK SATAN #1", stamp_color=GOLD,
    )
    make(
        "ch14_sethi_rich_life", "sethi_portrait.jpg",
        "Stop Cutting Out Your Lattes, Says This Guru",
        "RICH LIFE", stamp_color=TEAL, look="sepia_vintage",
    )
    make(
        "ch14_sethi_rich_life_tr", "sethi_portrait.jpg",
        "Lattenizi Kesmeyi Bırakın, Diyor Bu Guru",
        "ZENGİN HAYAT", stamp_color=TEAL, look="sepia_vintage",
    )
    make_icon(
        "ch15_clark_howard_travel_agent", "icon_dollar_teal",
        "He Retired at 31 — Then Accidentally Built a Finance Empire",
        "BY ACCIDENT", stamp_color=TEAL,
        headline_anchor="top", headline_margin=130,
        stamp_cx=0.5, stamp_cy=0.85, stamp_angle=0,
    )
    make_icon(
        "ch15_clark_howard_travel_agent_tr", "icon_dollar_teal",
        "31 Yaşında Emekli Oldu — Sonra Kazara Bir Finans İmparatorluğu Kurdu",
        "KAZARA", stamp_color=TEAL,
        headline_anchor="top", headline_margin=130,
        stamp_cx=0.5, stamp_cy=0.85, stamp_angle=0,
    )
    make(
        "ch16_jlcollins_daughter_letters", "simple_path_cover.jpg",
        "He Wrote Letters His Daughter Didn't Want to Read",
        "1M+ COPIES", stamp_color=GOLD,
    )
    make(
        "ch16_jlcollins_daughter_letters_tr", "simple_path_cover.jpg",
        "Kızının Okumak İstemediği Mektupları Yazdı",
        "1M+ KOPYA", stamp_color=GOLD,
    )
    make(
        "ch17_cramer_bear_stearns", "cramer_portrait.jpg",
        "A Famous Stock Picker Said Your Money Was Safe",
        "HE WAS WRONG", stamp_color=MUTED_RED, look="duotone_navy_ice",
    )
    make(
        "ch17_cramer_bear_stearns_tr", "cramer_portrait.jpg",
        "Ünlü Bir Hisse Uzmanı Paranız Güvende Dedi",
        "YANILDI", stamp_color=MUTED_RED, look="duotone_navy_ice",
    )


if __name__ == "__main__":
    main()
