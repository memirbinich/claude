#!/usr/bin/env python3
"""psikoloji-videolari serisi icin sahne arka planlari uretir.

Gercek kisi/olay soz konusu oldugunda (orn. Kral Suleyman tablosu, gercek
bir kalabalik fotografi) gercek fotograf/tablo kullanilir — bkz.
assets/source/. Soyut kavram kartlari (reveal/lesson/cta) stilize
illustrasyon olarak kalir.

Palet: koyu indigo/mor + teal (kitap serilerinden farkli, "zihin/psikoloji"
kimligi).

Cikti: assets/bg/scene_*.png (1080x1920)
Kullanim: python3 tools/make_scenes.py
"""
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

ROOT = Path(__file__).resolve().parent.parent
BG_DIR = ROOT / "assets" / "bg"
SOURCE_DIR = ROOT / "assets" / "source"
W, H = 1080, 1920

TEAL = (90, 200, 190)
TEAL_LIGHT = (160, 230, 220)
INDIGO = (90, 80, 190)

random.seed(11)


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


def add_grain(img, amt=0.025):
    rng = np.random.default_rng(5)
    noise = rng.normal(128, 20, size=(H, W)).clip(0, 255).astype(np.uint8)
    noise_rgb = Image.fromarray(noise, "L").convert("RGB")
    return Image.blend(img, noise_rgb, amt)


def add_vignette(img, strength=0.55):
    vig = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(vig)
    d.ellipse([-W * 0.5, -H * 0.3, W * 1.5, H * 1.2], fill=255)
    vig = vig.filter(ImageFilter.GaussianBlur(240))
    black = Image.new("RGB", (W, H), (0, 0, 0))
    mask = vig.point(lambda v: 255 - v).point(lambda v: int(v * strength))
    return Image.composite(black, img, mask)


def add_glow(img, cx, cy, color, radius=260, alpha=90, blur=120):
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([cx - radius, cy - radius, cx + radius, cy + radius], fill=(*color, alpha))
    glow = glow.filter(ImageFilter.GaussianBlur(blur))
    base = img.convert("RGBA")
    base.alpha_composite(glow)
    return base.convert("RGB")


def draw_ornate_frame(draw, margin=56, color=TEAL, width=3):
    draw.rectangle([margin, margin, W - margin, H - margin], outline=color, width=width)
    inset = margin + 14
    draw.rectangle([inset, inset, W - inset, H - inset], outline=color, width=1)
    corner = 34
    for cx, cy, sx, sy in [
        (margin, margin, 1, 1), (W - margin, margin, -1, 1),
        (margin, H - margin, 1, -1), (W - margin, H - margin, -1, -1),
    ]:
        draw.line([(cx, cy), (cx + sx * corner, cy)], fill=color, width=width)
        draw.line([(cx, cy), (cx, cy + sy * corner)], fill=color, width=width)


def cover_fit(img, w, h):
    img = img.convert("RGB")
    src_w, src_h = img.size
    scale = max(w / src_w, h / src_h)
    new_w, new_h = max(1, round(src_w * scale)), max(1, round(src_h * scale))
    img = img.resize((new_w, new_h), Image.LANCZOS)
    left = (new_w - w) // 2
    top = (new_h - h) // 2
    return img.crop((left, top, left + w, top + h))


def photo_bg_finish(img, darken=0.30, grad_from=0.46):
    overlay = Image.new("L", (W, H), 0)
    od = ImageDraw.Draw(overlay)
    top_y = int(H * grad_from)
    for y in range(top_y, H):
        t = (y - top_y) / max(1, (H - top_y))
        od.line([(0, y), (W, y)], fill=int(235 * (t ** 1.3)))
    black = Image.new("RGB", (W, H), (4, 4, 8))
    img = Image.composite(black, img, overlay)
    if darken:
        wash = Image.new("RGB", (W, H), (4, 4, 8))
        img = Image.blend(img, wash, darken)
    img = add_vignette(img, 0.42)
    img = add_grain(img, 0.02)
    return img


def photo_bg(path, darken=0.30, grad_from=0.46, tint=None, tint_amt=0.12):
    img = cover_fit(Image.open(path), W, H)
    if tint:
        wash = Image.new("RGB", (W, H), tint)
        img = Image.blend(img, wash, tint_amt)
    return photo_bg_finish(img, darken=darken, grad_from=grad_from)


def draw_stick_figure(draw, cx, base_y, scale=1.0, color=(10, 10, 16)):
    s = scale
    head_r = 22 * s
    head_cy = base_y - 160 * s
    draw.ellipse([cx - head_r, head_cy - head_r, cx + head_r, head_cy + head_r], fill=color)
    draw.line([(cx, head_cy + head_r), (cx, base_y - 40 * s)], fill=color, width=max(2, int(9 * s)))
    draw.line([(cx, base_y - 40 * s), (cx - 30 * s, base_y)], fill=color, width=max(2, int(9 * s)))
    draw.line([(cx, base_y - 40 * s), (cx + 30 * s, base_y)], fill=color, width=max(2, int(9 * s)))
    return head_cy, head_r


def scene_crowd():
    photo = SOURCE_DIR / "concert_crowd.jpg"
    if photo.exists():
        img = photo_bg(photo, darken=0.28, tint=(90, 60, 180), tint_amt=0.16)
        save(img, BG_DIR / "scene_crowd.png")
        return
    img = vgrad((20, 14, 30), (12, 9, 20), (4, 3, 7), mid_t=0.45)
    img = add_vignette(img, 0.5)
    img = add_grain(img)
    save(img, BG_DIR / "scene_crowd.png")


def scene_cubicle():
    photo = SOURCE_DIR / "cubicle.jpg"
    if photo.exists():
        img = photo_bg(photo, darken=0.40, tint=(20, 20, 60), tint_amt=0.22)
        img = Image.blend(img, img.convert("L").convert("RGB"), 0.35)
        img = photo_bg_finish(img, darken=0.06, grad_from=0.46)
        save(img, BG_DIR / "scene_cubicle.png")
        return
    img = vgrad((14, 14, 20), (9, 9, 14), (3, 3, 6), mid_t=0.45)
    img = add_vignette(img, 0.5)
    img = add_grain(img)
    save(img, BG_DIR / "scene_cubicle.png")


def scene_solomon():
    photo = SOURCE_DIR / "solomon_painting.jpg"
    if photo.exists():
        img = photo_bg(photo, darken=0.22, grad_from=0.44, tint=(120, 90, 30), tint_amt=0.10)
        d = ImageDraw.Draw(img, "RGBA")
        draw_ornate_frame(d, color=(205, 170, 90))
        save(img, BG_DIR / "scene_solomon.png")
        return
    img = vgrad((30, 22, 10), (18, 13, 6), (6, 4, 2), mid_t=0.45)
    img = add_vignette(img, 0.5)
    img = add_grain(img)
    save(img, BG_DIR / "scene_solomon.png")


def scene_cancel():
    img = vgrad((20, 10, 14), (13, 7, 10), (5, 3, 5), mid_t=0.45)
    img = add_glow(img, W * 0.5, H * 0.40, (190, 60, 70), radius=300, alpha=100, blur=140)
    d = ImageDraw.Draw(img, "RGBA")
    bw, bh = 440, 120
    cx, cy = W * 0.5, H * 0.40
    d.rounded_rectangle([cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2], radius=18,
                         fill=(235, 230, 225))
    font = ImageFont.truetype(FONT_BOLD, 56)
    text = "İPTAL"
    bbox = d.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    d.text((cx - tw / 2 - bbox[0], cy - th / 2 - bbox[1]), text, font=font, fill=(190, 40, 50))
    cx2, cy2 = W * 0.5, H * 0.66
    draw_stick_figure(d, cx2, cy2, scale=1.3, color=(14, 10, 14))
    img = add_vignette(img, 0.5)
    img = add_grain(img)
    save(img, BG_DIR / "scene_cancel.png")


def scene_scrolling():
    img = vgrad((8, 10, 20), (5, 6, 13), (2, 2, 5), mid_t=0.45)
    img = add_glow(img, W * 0.5, H * 0.42, (70, 110, 200), radius=320, alpha=110, blur=150)
    d = ImageDraw.Draw(img, "RGBA")
    pw, ph = 280, 540
    cx, cy = W * 0.5, H * 0.44
    d.rounded_rectangle([cx - pw / 2, cy - ph / 2, cx + pw / 2, cy + ph / 2], radius=36,
                         outline=(150, 170, 220), width=6)
    d.rounded_rectangle([cx - pw / 2 + 14, cy - ph / 2 + 14, cx + pw / 2 - 14, cy + ph / 2 - 14],
                         radius=20, fill=(20, 22, 40))
    for i in range(4):
        yy = cy - ph / 2 + 60 + i * 110
        d.rounded_rectangle([cx - pw / 2 + 30, yy, cx + pw / 2 - 30, yy + 70], radius=10,
                             fill=(60, 70, 110))
    img = add_vignette(img, 0.5)
    img = add_grain(img)
    save(img, BG_DIR / "scene_scrolling.png")


def scene_clock():
    img = vgrad((10, 14, 18), (6, 9, 12), (2, 3, 5), mid_t=0.45)
    img = add_glow(img, W * 0.5, H * 0.38, TEAL, radius=300, alpha=90, blur=140)
    d = ImageDraw.Draw(img, "RGBA")
    cx, cy, r = W * 0.5, H * 0.38, 190
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(225, 225, 215), width=8)
    for i in range(12):
        ang = i * math.pi / 6
        x0, y0 = cx + (r - 16) * math.sin(ang), cy - (r - 16) * math.cos(ang)
        x1, y1 = cx + r * math.sin(ang), cy - r * math.cos(ang)
        d.line([(x0, y0), (x1, y1)], fill=(225, 225, 215), width=4)
    d.line([(cx, cy), (cx, cy - r * 0.55)], fill=(225, 225, 215), width=8)
    d.line([(cx, cy), (cx + r * 0.35, cy + r * 0.2)], fill=(225, 225, 215), width=8)
    d.ellipse([cx - 10, cy - 10, cx + 10, cy + 10], fill=TEAL)
    img = add_vignette(img, 0.5)
    img = add_grain(img)
    save(img, BG_DIR / "scene_clock.png")


def draw_brain_emblem(draw, cx, cy, scale=1.0, color=TEAL):
    s = scale
    r = 90 * s
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=color, width=max(2, int(6 * s)))
    font = ImageFont.truetype(FONT_BOLD, int(70 * s))
    text = "?"
    bbox = draw.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.text((cx - tw / 2 - bbox[0], cy - th / 2 - bbox[1]), text, font=font, fill=color)


def scene_concept():
    img = vgrad((14, 10, 28), (9, 7, 20), (3, 3, 8), mid_t=0.45)
    img = add_glow(img, W * 0.5, H * 0.38, INDIGO, radius=320, alpha=120, blur=150)
    img = add_glow(img, W * 0.5, H * 0.38, TEAL, radius=200, alpha=90, blur=120)
    d = ImageDraw.Draw(img, "RGBA")
    draw_brain_emblem(d, W * 0.5, H * 0.34, scale=1.1)
    draw_ornate_frame(d)
    img = add_vignette(img, 0.45)
    img = add_grain(img)
    save(img, BG_DIR / "scene_concept.png")


def scene_lesson():
    img = vgrad((10, 16, 16), (6, 11, 11), (2, 4, 4), mid_t=0.5)
    img = add_glow(img, W * 0.5, H * 0.34, TEAL, radius=280, alpha=100, blur=140)
    d = ImageDraw.Draw(img, "RGBA")
    draw_ornate_frame(d)
    draw_brain_emblem(d, W * 0.5, H * 0.30, scale=0.9)
    img = add_vignette(img, 0.45)
    img = add_grain(img)
    save(img, BG_DIR / "scene_lesson.png")


def scene_cta():
    img = vgrad((16, 20, 20), (9, 12, 12), (3, 4, 4), mid_t=0.5)
    img = add_glow(img, W * 0.5, H * 0.42, TEAL, radius=300, alpha=120, blur=140)
    d = ImageDraw.Draw(img, "RGBA")
    cx, base_y = W * 0.5, H * 0.60
    draw_stick_figure(d, cx, base_y, scale=1.5, color=(10, 14, 14))
    arrow_x = cx + 150
    d.line([(arrow_x, base_y - 60), (arrow_x, base_y - 260)], fill=TEAL_LIGHT, width=10)
    d.polygon([(arrow_x - 22, base_y - 230), (arrow_x + 22, base_y - 230), (arrow_x, base_y - 270)],
              fill=TEAL_LIGHT)
    draw_ornate_frame(d)
    img = add_vignette(img, 0.45)
    img = add_grain(img)
    save(img, BG_DIR / "scene_cta.png")


def save(img, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path)
    print(f"-> {path}")


def main():
    scene_crowd()
    scene_cubicle()
    scene_solomon()
    scene_cancel()
    scene_scrolling()
    scene_clock()
    scene_concept()
    scene_lesson()
    scene_cta()


if __name__ == "__main__":
    main()
