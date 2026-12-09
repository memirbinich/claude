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


def _render_bar_chart(bars, out_png):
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
    ax.set_title("Annualized return, 2008–2017", fontsize=18, color="#9AA4B2", pad=14)
    fig.tight_layout(pad=1.5)
    fig.savefig(out_png, transparent=True)
    plt.close(fig)


def scene_chart_step1():
    chart_png = ROOT / ".tmp" / "chart_step1.png"
    chart_png.parent.mkdir(parents=True, exist_ok=True)
    _render_bar_chart([("S&P 500\nIndex Fund", 7.1, "#46C8AA")], chart_png)
    img = base_card()
    chart = Image.open(chart_png).convert("RGBA")
    scale = (W * 0.82) / chart.width
    chart = chart.resize((int(chart.width * scale), int(chart.height * scale)), Image.LANCZOS)
    img = img.convert("RGBA")
    pos = ((W - chart.width) // 2, int(H * 0.30 - chart.height / 2))
    img.alpha_composite(chart, pos)
    save(img.convert("RGB"), BG_DIR / "scene_chart_step1.png")


def scene_chart_step2():
    chart_png = ROOT / ".tmp" / "chart_step2.png"
    chart_png.parent.mkdir(parents=True, exist_ok=True)
    _render_bar_chart([
        ("S&P 500\nIndex Fund", 7.1, "#46C8AA"),
        ("Hand-picked\nHedge Funds", 2.2, "#BE5A50"),
    ], chart_png)
    img = base_card()
    chart = Image.open(chart_png).convert("RGBA")
    scale = (W * 0.90) / chart.width
    chart = chart.resize((int(chart.width * scale), int(chart.height * scale)), Image.LANCZOS)
    img = img.convert("RGBA")
    pos = ((W - chart.width) // 2, int(H * 0.30 - chart.height / 2))
    img.alpha_composite(chart, pos)
    save(img.convert("RGB"), BG_DIR / "scene_chart_step2.png")


def main():
    scene_hook()
    scene_buffett_portrait()
    scene_fees()
    scene_chart_step1()
    scene_chart_step2()


if __name__ == "__main__":
    main()
