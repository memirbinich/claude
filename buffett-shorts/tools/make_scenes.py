#!/usr/bin/env python3
"""Generates assets/bg/<id>.png scene backgrounds for buffett-shorts.

Palette: dark navy/charcoal + gold accent ("money"/finance identity),
teal-green for the winning side of a comparison, muted red for the losing
side. Real photos used wherever a real, named person is involved (Warren
Buffett's own portrait); everything else is a simple, honestly-labeled
chart or icon card — never a fabricated "real" photo for something we
don't actually have (e.g. no invented photo of his house).

Output: assets/bg/scene_*.png (1080x1920)
Usage: python3 tools/make_scenes.py
"""
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
BG_DIR = ROOT / "assets" / "bg"
SOURCE_DIR = ROOT / "assets" / "source"
W, H = 1080, 1920

NAVY_DARK = (8, 12, 20)
NAVY_MID = (14, 20, 32)
GOLD = (214, 173, 90)
TEAL = (70, 200, 170)
MUTED_RED = (190, 90, 80)

np.random.seed(7)


def vgrad(top, mid, bottom, mid_t=0.5):
    top = np.array(top, dtype=np.float64)
    mid = np.array(mid, dtype=np.float64)
    bottom = np.array(bottom, dtype=np.float64)
    t = np.linspace(0.0, 1.0, H)
    rise = np.clip(t / mid_t, 0, 1)
    rise = rise * rise * (3 - 2 * rise)
    fall = np.clip((t - mid_t) / (1 - mid_t), 0, 1)
    fall = fall * fall * (3 - 2 * fall)
    col = top[None, :] + (mid - top)[None, :] * rise[:, None]
    col = col + (bottom - mid)[None, :] * fall[:, None]
    arr = np.repeat(col[:, None, :], W, axis=1)
    dither = np.random.default_rng(3).uniform(-1.0, 1.0, size=(H, W, 1))
    arr = np.clip(arr + dither, 0, 255).astype(np.uint8)
    return Image.fromarray(arr, "RGB")


def add_grain(img, amt=0.02):
    rng = np.random.default_rng(5)
    noise = rng.normal(128, 20, size=(H, W)).clip(0, 255).astype(np.uint8)
    noise_rgb = Image.fromarray(noise, "L").convert("RGB")
    return Image.blend(img, noise_rgb, amt)


def add_vignette(img, strength=0.5):
    vig = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(vig)
    d.ellipse([-W * 0.5, -H * 0.3, W * 1.5, H * 1.2], fill=255)
    vig = vig.filter(ImageFilter.GaussianBlur(240))
    black = Image.new("RGB", (W, H), (0, 0, 0))
    mask = vig.point(lambda v: 255 - v).point(lambda v: int(v * strength))
    return Image.composite(black, img, mask)


def cover_fit(img, w, h):
    img = img.convert("RGB")
    src_w, src_h = img.size
    scale = max(w / src_w, h / src_h)
    new_w, new_h = max(1, round(src_w * scale)), max(1, round(src_h * scale))
    img = img.resize((new_w, new_h), Image.LANCZOS)
    left = (new_w - w) // 2
    top = (new_h - h) // 2
    return img.crop((left, top, left + w, top + h))


def photo_bg_finish(img, darken=0.25, grad_from=0.50):
    overlay = Image.new("L", (W, H), 0)
    od = ImageDraw.Draw(overlay)
    top_y = int(H * grad_from)
    for y in range(top_y, H):
        t = (y - top_y) / max(1, (H - top_y))
        od.line([(0, y), (W, y)], fill=int(235 * (t ** 1.3)))
    black = Image.new("RGB", (W, H), NAVY_DARK)
    img = Image.composite(black, img, overlay)
    if darken:
        wash = Image.new("RGB", (W, H), NAVY_DARK)
        img = Image.blend(img, wash, darken)
    img = add_vignette(img, 0.42)
    img = add_grain(img, 0.02)
    return img


def photo_bg(path):
    img = cover_fit(Image.open(path), W, H)
    return photo_bg_finish(img)


def book_cover_scene(path, accent=None, box_frac=0.60, cy_frac=0.40):
    """Shows the real book cover art (whole cover, not cropped) on a card
    background, so a scene that talks about a specific book shows that
    book's actual cover instead of a generic icon."""
    img = base_card(accent=accent)
    cover = Image.open(path).convert("RGB")
    cw, ch = cover.size
    box_w, box_h = int(W * box_frac), int(H * box_frac)
    scale = min(box_w / cw, box_h / ch)
    new_w, new_h = max(1, round(cw * scale)), max(1, round(ch * scale))
    cover = cover.resize((new_w, new_h), Image.LANCZOS)
    cx, cy = W // 2, int(H * cy_frac)
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    pad = 26
    sd.rectangle(
        [cx - new_w / 2 - pad, cy - new_h / 2 - pad,
         cx + new_w / 2 + pad, cy + new_h / 2 + pad],
        fill=(0, 0, 0, 160),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(40))
    base = img.convert("RGBA")
    base.alpha_composite(shadow)
    base.paste(cover, (int(cx - new_w / 2), int(cy - new_h / 2)))
    img = base.convert("RGB")
    d = ImageDraw.Draw(img)
    d.rectangle(
        [cx - new_w / 2, cy - new_h / 2, cx + new_w / 2, cy + new_h / 2],
        outline=(255, 255, 255), width=4,
    )
    return img


def base_card(accent=None):
    img = vgrad(NAVY_MID, NAVY_DARK, (2, 3, 6), mid_t=0.4)
    if accent:
        glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        gd = ImageDraw.Draw(glow)
        gd.ellipse([W * 0.5 - 300, H * 0.32 - 300, W * 0.5 + 300, H * 0.32 + 300], fill=(*accent, 70))
        glow = glow.filter(ImageFilter.GaussianBlur(130))
        base = img.convert("RGBA")
        base.alpha_composite(glow)
        img = base.convert("RGB")
    img = add_vignette(img, 0.45)
    img = add_grain(img)
    return img


def save(img, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path)
    print(f"-> {path}")


def draw_dollar_icon(img, cx, cy, r=90, color=GOLD):
    d = ImageDraw.Draw(img)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=color, width=6)
    from PIL import ImageFont
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", int(r * 1.2))
    except Exception:
        font = ImageFont.load_default()
    text = "$"
    bbox = d.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    d.text((cx - tw / 2 - bbox[0], cy - th / 2 - bbox[1]), text, fill=color, font=font)
    return img


def draw_percent_icon(img, cx, cy, r=90, color=MUTED_RED):
    d = ImageDraw.Draw(img)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=color, width=6)
    from PIL import ImageFont
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", int(r))
    except Exception:
        font = ImageFont.load_default()
    text = "%"
    bbox = d.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    d.text((cx - tw / 2 - bbox[0], cy - th / 2 - bbox[1]), text, fill=color, font=font)
    return img


def draw_card_icon(img, cx, cy, r=90, color=GOLD):
    d = ImageDraw.Draw(img)
    cw, ch = r * 1.9, r * 1.2
    x0, y0 = cx - cw / 2, cy - ch / 2
    x1, y1 = cx + cw / 2, cy + ch / 2
    d.rounded_rectangle([x0, y0, x1, y1], radius=16, outline=color, width=6)
    stripe_y0 = y0 + ch * 0.28
    stripe_y1 = y0 + ch * 0.42
    d.rectangle([x0, stripe_y0, x1, stripe_y1], fill=color)
    return img


def draw_house_icon(img, cx, cy, r=90, color=GOLD):
    d = ImageDraw.Draw(img)
    w, h = r * 1.7, r * 1.3
    x0, y0 = cx - w / 2, cy - h / 2 + r * 0.25
    x1, y1 = cx + w / 2, cy + h / 2 + r * 0.25
    d.rectangle([x0, y0, x1, y1], outline=color, width=6)
    roof_h = r * 0.85
    d.line([(x0 - 14, y0), (cx, y0 - roof_h), (x1 + 14, y0)], fill=color, width=6, joint="curve")
    door_w, door_h = w * 0.26, h * 0.5
    d.rectangle([cx - door_w / 2, y1 - door_h, cx + door_w / 2, y1], outline=color, width=5)
    return img


def draw_ring_icon(img, cx, cy, r=70, color=GOLD):
    d = ImageDraw.Draw(img)
    offset = r * 0.55
    d.ellipse([cx - offset - r, cy - r, cx - offset + r, cy + r], outline=color, width=7)
    d.ellipse([cx + offset - r, cy - r, cx + offset + r, cy + r], outline=color, width=7)
    return img


def draw_check_icon(img, cx, cy, r=90, color=TEAL):
    d = ImageDraw.Draw(img)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=color, width=6)
    d.line([(cx - r * 0.45, cy + r * 0.05), (cx - r * 0.1, cy + r * 0.4), (cx + r * 0.5, cy - r * 0.35)],
           fill=color, width=10, joint="curve")
    return img


def draw_x_icon(img, cx, cy, r=90, color=MUTED_RED):
    d = ImageDraw.Draw(img)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=color, width=6)
    k = r * 0.42
    d.line([(cx - k, cy - k), (cx + k, cy + k)], fill=color, width=10)
    d.line([(cx - k, cy + k), (cx + k, cy - k)], fill=color, width=10)
    return img


def draw_book_icon(img, cx, cy, r=90, color=GOLD):
    d = ImageDraw.Draw(img)
    w, h = r * 1.5, r * 1.9
    x0, y0 = cx - w / 2, cy - h / 2
    x1, y1 = cx + w / 2, cy + h / 2
    d.rounded_rectangle([x0, y0, x1, y1], radius=10, outline=color, width=6)
    d.line([(cx, y0 + 8), (cx, y1 - 8)], fill=color, width=5)
    return img


def scene_hook():
    img = base_card(accent=GOLD)
    img = draw_dollar_icon(img, W // 2, int(H * 0.32))
    save(img, BG_DIR / "scene_hook.png")


def scene_buffett_portrait():
    photo = SOURCE_DIR / "buffett_portrait.jpg"
    img = photo_bg(photo)
    save(img, BG_DIR / "scene_buffett_portrait.png")


def scene_fees():
    img = base_card(accent=MUTED_RED)
    img = draw_percent_icon(img, W // 2, int(H * 0.32))
    save(img, BG_DIR / "scene_fees.png")


def icon_card_scene(name, draw_fn, color):
    img = base_card(accent=color)
    img = draw_fn(img, W // 2, int(H * 0.32), color=color)
    save(img, BG_DIR / f"{name}.png")


def scene_icon_library():
    icon_card_scene("icon_card_red", draw_card_icon, MUTED_RED)
    icon_card_scene("icon_check_teal", draw_check_icon, TEAL)
    icon_card_scene("icon_dollar_red", draw_dollar_icon, MUTED_RED)
    icon_card_scene("icon_dollar_teal", draw_dollar_icon, TEAL)
    icon_card_scene("icon_house_gold", draw_house_icon, GOLD)
    icon_card_scene("icon_house_red", draw_house_icon, MUTED_RED)
    icon_card_scene("icon_ring_gold", draw_ring_icon, GOLD)
    icon_card_scene("icon_x_red", draw_x_icon, MUTED_RED)
    icon_card_scene("icon_book_gold", draw_book_icon, GOLD)
    img = base_card()
    save(img, BG_DIR / "blank_final.png")


def scene_bogle_portrait():
    img = photo_bg(SOURCE_DIR / "bogle_portrait.jpg")
    save(img, BG_DIR / "scene_bogle_portrait.png")


def scene_dalio_portrait():
    img = photo_bg(SOURCE_DIR / "dalio_portrait.jpg")
    save(img, BG_DIR / "scene_dalio_portrait.png")


def scene_kiyosaki_portrait():
    img = photo_bg(SOURCE_DIR / "kiyosaki_portrait.jpg")
    save(img, BG_DIR / "scene_kiyosaki_portrait.png")


def scene_hill_portrait():
    img = photo_bg(SOURCE_DIR / "hill_portrait.jpg")
    save(img, BG_DIR / "scene_hill_portrait.png")


def scene_ramsey_portrait():
    img = photo_bg(SOURCE_DIR / "ramsey_portrait.jpg")
    save(img, BG_DIR / "scene_ramsey_portrait.png")


def scene_orman_portrait():
    img = photo_bg(SOURCE_DIR / "orman_portrait.jpg")
    save(img, BG_DIR / "scene_orman_portrait.png")


def scene_sethi_portrait():
    img = photo_bg(SOURCE_DIR / "sethi_portrait.jpg")
    save(img, BG_DIR / "scene_sethi_portrait.png")


def scene_cramer_portrait():
    img = photo_bg(SOURCE_DIR / "cramer_portrait.jpg")
    save(img, BG_DIR / "scene_cramer_portrait.png")


def scene_rich_dad_cover():
    img = book_cover_scene(SOURCE_DIR / "rich_dad_poor_dad_cover.jpg", accent=GOLD)
    save(img, BG_DIR / "scene_rich_dad_cover.png")


def scene_think_and_grow_rich_cover():
    img = book_cover_scene(SOURCE_DIR / "think_and_grow_rich_cover.jpg", accent=GOLD)
    save(img, BG_DIR / "scene_think_and_grow_rich_cover.png")


def scene_barefoot_investor_cover():
    img = book_cover_scene(SOURCE_DIR / "barefoot_investor_cover.jpg", accent=TEAL)
    save(img, BG_DIR / "scene_barefoot_investor_cover.png")


def scene_simple_path_cover():
    img = book_cover_scene(SOURCE_DIR / "simple_path_cover.jpg", accent=GOLD)
    save(img, BG_DIR / "scene_simple_path_cover.png")


def _render_bar_chart(bars, out_png, title="Annualized return, 2008–2017"):
    """bars: list of (label, value_pct, color_hex). Renders a transparent-bg
    matplotlib bar chart sized to drop straight onto the 1080x1920 card."""
    fig, ax = plt.subplots(figsize=(8.6, 6.4), dpi=100)
    fig.patch.set_alpha(0)
    ax.set_facecolor("none")
    labels = [b[0] for b in bars]
    values = [b[1] for b in bars]
    colors = [b[2] for b in bars]
    x = np.arange(len(labels))
    bars_obj = ax.bar(x, values, color=colors, width=0.5, zorder=3)
    for rect, v in zip(bars_obj, values):
        ax.text(rect.get_x() + rect.get_width() / 2, v + 0.15, f"{v:.1f}%",
                ha="center", va="bottom", fontsize=30, fontweight="bold", color="white")
    ax.set_xticks(x)
    ax.set_xticklabels(labels, fontsize=20, color="#E8E8E8", fontweight="bold")
    ax.set_ylim(0, max(values) * 1.35 + 1)
    ax.set_yticks([])
    for spine in ax.spines.values():
        spine.set_visible(False)
    ax.tick_params(axis="x", length=0)
    ax.set_title(title, fontsize=18, color="#9AA4B2", pad=14)
    fig.tight_layout(pad=1.5)
    fig.savefig(out_png, transparent=True)
    plt.close(fig)


def _chart_scene(name, bars, width_frac, title=None):
    chart_png = ROOT / ".tmp" / f"{name}_chart.png"
    chart_png.parent.mkdir(parents=True, exist_ok=True)
    _render_bar_chart(bars, chart_png, title=title)
    img = base_card()
    chart = Image.open(chart_png).convert("RGBA")
    scale = (W * width_frac) / chart.width
    chart = chart.resize((int(chart.width * scale), int(chart.height * scale)), Image.LANCZOS)
    img = img.convert("RGBA")
    pos = ((W - chart.width) // 2, int(H * 0.30 - chart.height / 2))
    img.alpha_composite(chart, pos)
    save(img.convert("RGB"), BG_DIR / f"{name}.png")


def scene_chart_step1():
    _chart_scene("scene_chart_step1", [("S&P 500\nIndex Fund", 7.1, "#46C8AA")], 0.82)


def scene_chart_step2():
    _chart_scene("scene_chart_step2", [
        ("S&P 500\nIndex Fund", 7.1, "#46C8AA"),
        ("Hand-picked\nHedge Funds", 2.2, "#BE5A50"),
    ], 0.90)


def scene_chart_step1_tr():
    _chart_scene("scene_chart_step1_tr", [("S&P 500\nEndeks Fonu", 7.1, "#46C8AA")], 0.82,
                 title="Yıllık getiri, 2008–2017")


def scene_chart_step2_tr():
    _chart_scene("scene_chart_step2_tr", [
        ("S&P 500\nEndeks Fonu", 7.1, "#46C8AA"),
        ("Seçilmiş\nHedge Fonları", 2.2, "#BE5A50"),
    ], 0.90, title="Yıllık getiri, 2008–2017")


def main():
    scene_hook()
    scene_buffett_portrait()
    scene_fees()
    scene_chart_step1()
    scene_chart_step2()
    scene_icon_library()
    scene_chart_step1_tr()
    scene_chart_step2_tr()
    scene_bogle_portrait()
    scene_dalio_portrait()
    scene_kiyosaki_portrait()
    scene_hill_portrait()
    scene_ramsey_portrait()
    scene_orman_portrait()
    scene_sethi_portrait()
    scene_cramer_portrait()
    scene_rich_dad_cover()
    scene_think_and_grow_rich_cover()
    scene_barefoot_investor_cover()
    scene_simple_path_cover()


if __name__ == "__main__":
    main()
