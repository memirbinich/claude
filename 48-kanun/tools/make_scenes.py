#!/usr/bin/env python3
"""48 Kanun serisi icin sahne arka planlari uretir (PIL ile cizilmis, duz
vektor-tarzi illustrasyonlar — stok gorsel/gercek kisi kullanilmiyor).

Palet: lacivert/siyah + altin — "guc/kraliyet" temasi.

Cikti: assets/bg/scene_*.png (1080x1920)
Kullanim: python3 tools/make_scenes.py
"""
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
BG_DIR = ROOT / "assets" / "bg"
W, H = 1080, 1920

GOLD = (205, 165, 70)
GOLD_LIGHT = (235, 205, 130)

random.seed(7)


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


def draw_ornate_frame(draw, margin=56, color=GOLD, width=3):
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


def draw_crown(draw, cx, cy, scale=1.0, color=GOLD, cracked=False):
    s = scale
    base_w = 180 * s
    base_h = 60 * s
    draw.rectangle([cx - base_w / 2, cy, cx + base_w / 2, cy + base_h], fill=color)
    n_points = 5
    pts_top = []
    for i in range(n_points):
        px = cx - base_w / 2 + base_w * i / (n_points - 1)
        ph = base_h * (1.8 if i % 2 == 0 else 1.1)
        pts_top.append((px, cy - ph))
    poly = [(cx - base_w / 2, cy)]
    for i, (px, ph) in enumerate(pts_top):
        poly.append((px, ph))
    poly.append((cx + base_w / 2, cy))
    draw.polygon(poly, fill=color)
    for px, py in pts_top[::2]:
        r = 10 * s
        draw.ellipse([px - r, py - r, px + r, py + r], fill=GOLD_LIGHT)
    if cracked:
        crack = [(cx - 14 * s, cy - 70 * s), (cx + 6 * s, cy - 20 * s), (cx - 10 * s, cy + 10 * s), (cx + 16 * s, cy + base_h)]
        draw.line(crack, fill=(20, 16, 14), width=max(2, int(5 * s)))


def draw_horizon_glow(img, base_y, color=(90, 70, 40), band_h=420, alpha=140):
    """base_y cizgisinin uzerine, siluetlerin one cikmasi icin yatay bir
    'ufuk isigi' bandi ekler (arka plan ile siluet arasindaki kontrasti saglar)."""
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    top = base_y - band_h
    for i in range(band_h):
        yy = top + i
        t = i / band_h
        a = int(alpha * (t ** 1.6))
        gd.line([(0, yy), (W, yy)], fill=(*color, a))
    glow = glow.filter(ImageFilter.GaussianBlur(50))
    base = img.convert("RGBA")
    base.alpha_composite(glow)
    return base.convert("RGB")


def draw_chateau_silhouette(draw, base_y, color=(4, 3, 5), seed=1):
    cx = W / 2
    main_w, main_h = 560, 320
    draw.rectangle([0, base_y, W, H], fill=color)
    draw.rectangle([cx - main_w / 2, base_y - main_h, cx + main_w / 2, base_y], fill=color)
    for side in (-1, 1):
        twx = cx + side * (main_w / 2 + 50)
        tw_w, tw_h = 110, 440
        draw.rectangle([twx - tw_w / 2, base_y - tw_h, twx + tw_w / 2, base_y], fill=color)
        draw.polygon([
            (twx - tw_w / 2 - 14, base_y - tw_h),
            (twx + tw_w / 2 + 14, base_y - tw_h),
            (twx, base_y - tw_h - 95),
        ], fill=color)
    draw.polygon([(cx - main_w / 2 - 24, base_y - main_h), (cx + main_w / 2 + 24, base_y - main_h), (cx, base_y - main_h - 120)], fill=color)
    return main_w, main_h


def draw_window_lights(draw, base_y, main_w, main_h, color=(255, 196, 110)):
    cx = W / 2
    for row in range(2):
        for i in range(7):
            wx = cx - main_w / 2 + main_w * (i + 0.5) / 7
            wy = base_y - main_h * (0.72 - row * 0.34)
            draw.rectangle([wx - 10, wy - 15, wx + 10, wy + 15], fill=color)


def draw_fireworks(draw, rng, n=6, y_max_frac=0.4):
    colors = [(255, 210, 120), (235, 180, 230), (160, 220, 255), (255, 235, 180)]
    for _ in range(n):
        cx = rng.uniform(W * 0.1, W * 0.9)
        cy = rng.uniform(H * 0.08, H * y_max_frac)
        color = rng.choice(colors)
        n_rays = rng.randint(10, 16)
        r1 = rng.uniform(26, 44)
        r2 = r1 + rng.uniform(40, 70)
        for i in range(n_rays):
            ang = 2 * math.pi * i / n_rays
            x1 = cx + r1 * math.cos(ang)
            y1 = cy + r1 * math.sin(ang)
            x2 = cx + r2 * math.cos(ang)
            y2 = cy + r2 * math.sin(ang)
            draw.line([(x1, y1), (x2, y2)], fill=color, width=3)
        draw.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=(255, 255, 240))


def draw_court_figure(draw, cx, base_y, scale=1.0, color=(10, 9, 14), rim=GOLD,
                       wig=True, gesture="still"):
    """17. yy saray mensubu SILUETI: peruk + uzun kaftan, tek duz renk + ince
    altin kenar isigi (arka planin ufuk isigina karsi siluet olarak okunur)."""
    s = scale
    head_r = 24 * s
    head_cy = base_y - 240 * s
    if wig:
        wig_w = head_r * 2.5
        draw.ellipse([cx - wig_w / 2, head_cy - head_r * 1.15, cx + wig_w / 2, head_cy + head_r * 0.7], fill=color)
        for side in (-1, 1):
            tx = cx + side * wig_w * 0.42
            draw.ellipse([tx - 16 * s, head_cy + head_r * 0.1, tx + 16 * s, head_cy + head_r * 3.4], fill=color)
    else:
        draw.ellipse([cx - head_r, head_cy - head_r, cx + head_r, head_cy + head_r], fill=color)
    body_top = head_cy + head_r * 1.0
    body_w = 150 * s
    body_h = 300 * s
    draw.polygon([
        (cx - body_w * 0.38, body_top),
        (cx + body_w * 0.38, body_top),
        (cx + body_w * 0.6, body_top + body_h),
        (cx - body_w * 0.6, body_top + body_h),
    ], fill=color)
    draw.line([(cx, body_top + 10 * s), (cx, body_top + body_h * 0.85)], fill=rim, width=max(1, int(2 * s)))
    edge_side = 1 if gesture != "point" else -1
    draw.line([(cx - edge_side * body_w * 0.38, body_top), (cx - edge_side * body_w * 0.6, body_top + body_h)],
              fill=rim, width=max(1, int(2 * s)))
    if gesture == "point":
        draw.line([(cx + body_w * 0.35, body_top + 30 * s), (cx + body_w * 1.1, body_top - 50 * s)],
                   fill=color, width=max(2, int(13 * s)))
        draw.line([(cx + body_w * 0.35, body_top + 30 * s), (cx + body_w * 1.1, body_top - 50 * s)],
                   fill=rim, width=1)


def draw_musketeer(draw, cx, base_y, scale=1.0, color=(8, 8, 11), plume=(150, 20, 30)):
    """Kapotlu genis kenarli saplo + tuy sorguc + pelerin — SILUET olarak."""
    s = scale
    head_r = 22 * s
    head_cy = base_y - 230 * s
    brim_w = head_r * 3.4
    draw.ellipse([cx - brim_w / 2, head_cy - head_r * 0.3, cx + brim_w / 2, head_cy + head_r * 0.55], fill=color)
    draw.pieslice([cx - head_r * 1.3, head_cy - head_r * 1.5, cx + head_r * 1.3, head_cy + head_r * 0.4],
                  180, 360, fill=color)
    feather_pts = []
    for i in range(14):
        t = i / 13
        fx = cx + brim_w * 0.42 + 46 * s * math.sin(t * 2.6)
        fy = head_cy - head_r * 0.6 - t * 95 * s
        feather_pts.append((fx, fy))
    if len(feather_pts) > 1:
        draw.line(feather_pts, fill=plume, width=max(2, int(7 * s)))
    body_top = head_cy + head_r * 1.3
    body_w = 130 * s
    body_h = 280 * s
    draw.polygon([
        (cx - body_w * 0.42, body_top), (cx + body_w * 0.42, body_top),
        (cx + body_w * 0.68, body_top + body_h), (cx - body_w * 0.68, body_top + body_h),
    ], fill=color)
    cape_side = -1
    draw.polygon([
        (cx, body_top - 5 * s),
        (cx + cape_side * body_w * 0.85, body_top + body_h * 0.75),
        (cx + cape_side * body_w * 0.35, body_top + body_h),
    ], fill=color)
    sword_x = cx + body_w * 0.72
    sword_y0 = body_top + 30 * s
    draw.line([(sword_x, sword_y0), (sword_x + 26 * s, sword_y0 + body_h * 1.05)], fill=(205, 205, 215), width=max(1, int(4 * s)))
    draw.ellipse([sword_x - 9 * s, sword_y0 - 9 * s, sword_x + 9 * s, sword_y0 + 9 * s], fill=color)


def backlight_figure(img, cx, head_cy, body_bottom, color=(255, 170, 90), alpha=120):
    """Siluetin TAMAMININ arkasina (bas dahil) dogrudan isik koyar, boylece
    figur arka planla ayni tona dusup kaybolmaz."""
    cy = (head_cy + body_bottom) / 2
    ry = (body_bottom - head_cy) / 2 + 60
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([cx - ry * 0.85, cy - ry, cx + ry * 0.85, cy + ry], fill=(*color, alpha))
    glow = glow.filter(ImageFilter.GaussianBlur(90))
    base = img.convert("RGBA")
    base.alpha_composite(glow)
    return base.convert("RGB")


def draw_candle(draw, cx, cy, scale=1.0):
    s = scale
    draw.rectangle([cx - 6 * s, cy, cx + 6 * s, cy + 40 * s], fill=(230, 220, 190))
    draw.polygon([(cx - 4 * s, cy), (cx + 4 * s, cy), (cx, cy - 16 * s)], fill=(255, 200, 90))


def save(img, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path)
    print(f"-> {path}")


def scene_hook():
    img = vgrad((18, 14, 10), (10, 8, 14), (4, 3, 6), mid_t=0.4)
    d = ImageDraw.Draw(img, "RGBA")
    img = add_glow(img, W * 0.5, H * 0.38, (220, 170, 70), radius=300, alpha=100, blur=130)
    d = ImageDraw.Draw(img, "RGBA")
    draw_crown(d, W * 0.5, H * 0.40, scale=1.9, color=GOLD, cracked=True)
    img = add_vignette(img, 0.55)
    img = add_grain(img)
    save(img, BG_DIR / "scene_hook.png")


def scene_lawcard():
    img = vgrad((14, 12, 20), (8, 7, 14), (3, 3, 6), mid_t=0.5)
    d = ImageDraw.Draw(img, "RGBA")
    img = add_glow(img, W * 0.5, H * 0.35, (180, 140, 60), radius=260, alpha=70, blur=140)
    d = ImageDraw.Draw(img, "RGBA")
    draw_ornate_frame(d)
    draw_crown(d, W * 0.5, H * 0.30, scale=1.1, color=GOLD)
    img = add_vignette(img, 0.45)
    img = add_grain(img)
    save(img, BG_DIR / "scene_lawcard.png")


def scene_fouquet():
    img = vgrad((26, 20, 14), (16, 13, 12), (6, 5, 6), mid_t=0.45)
    img = draw_horizon_glow(img, H * 0.95, color=(160, 110, 40), band_h=560, alpha=150)
    scale = 1.4
    base_y = H * 0.93
    head_cy = base_y - 240 * scale
    body_bottom = base_y + 300 * scale
    img = backlight_figure(img, W * 0.5, head_cy, body_bottom, color=(255, 185, 100), alpha=130)
    d = ImageDraw.Draw(img, "RGBA")
    draw_candle(d, W * 0.20, H * 0.60, scale=1.7)
    draw_candle(d, W * 0.80, H * 0.60, scale=1.7)
    img = add_glow(img, W * 0.20, H * 0.585, (255, 190, 100), radius=130, alpha=150, blur=70)
    img = add_glow(img, W * 0.80, H * 0.585, (255, 190, 100), radius=130, alpha=150, blur=70)
    d = ImageDraw.Draw(img, "RGBA")
    draw_court_figure(d, W * 0.5, base_y, scale=scale, color=(10, 8, 7), rim=GOLD)
    img = add_vignette(img, 0.5)
    img = add_grain(img)
    save(img, BG_DIR / "scene_fouquet.png")


def scene_party():
    img = vgrad((16, 14, 30), (22, 16, 26), (6, 5, 10), mid_t=0.4)
    d = ImageDraw.Draw(img, "RGBA")
    rng = random.Random(21)
    draw_fireworks(d, rng, n=7, y_max_frac=0.42)
    base_y = H * 0.70
    img = draw_horizon_glow(img, base_y, color=(255, 170, 90), band_h=380, alpha=130)
    d = ImageDraw.Draw(img, "RGBA")
    main_w, main_h = draw_chateau_silhouette(d, base_y, color=(5, 4, 6), seed=3)
    draw_window_lights(d, base_y, main_w, main_h)
    img = add_glow(img, W * 0.5, base_y - 40, (255, 190, 110), radius=220, alpha=70, blur=100)
    img = add_vignette(img, 0.4)
    img = add_grain(img)
    save(img, BG_DIR / "scene_party.png")


def scene_colbert():
    img = vgrad((8, 10, 14), (5, 6, 10), (2, 2, 4), mid_t=0.5)
    img = draw_horizon_glow(img, H * 0.93, color=(120, 100, 50), band_h=560, alpha=140)
    scale = 1.35
    cx = W * 0.40
    base_y = H * 0.92
    head_cy = base_y - 240 * scale
    body_bottom = base_y + 300 * scale
    img = backlight_figure(img, cx, head_cy, body_bottom, color=(255, 190, 100), alpha=135)
    d = ImageDraw.Draw(img, "RGBA")
    draw_candle(d, W * 0.72, H * 0.62, scale=1.5)
    img = add_glow(img, W * 0.72, H * 0.605, (255, 190, 100), radius=150, alpha=140, blur=80)
    d = ImageDraw.Draw(img, "RGBA")
    draw_court_figure(d, cx, base_y, scale=scale, color=(9, 8, 11), rim=(170, 170, 180), gesture="point")
    img = add_vignette(img, 0.6)
    img = add_grain(img, 0.035)
    save(img, BG_DIR / "scene_colbert.png")


def scene_arrest():
    img = vgrad((10, 10, 18), (7, 7, 12), (3, 3, 6), mid_t=0.45)
    chateau_base_y = H * 0.62
    img = draw_horizon_glow(img, chateau_base_y, color=(255, 150, 70), band_h=380, alpha=120)
    d = ImageDraw.Draw(img, "RGBA")
    draw_chateau_silhouette(d, chateau_base_y, color=(4, 3, 5), seed=9)
    fig_base_y = H * 0.95
    scale_m, scale_c = 1.35, 1.25
    cx_m, cx_f = W * 0.66, W * 0.32
    img = backlight_figure(img, cx_m, fig_base_y - 230 * scale_m, fig_base_y + 280 * scale_m,
                            color=(255, 160, 70), alpha=140)
    img = backlight_figure(img, cx_f, fig_base_y - 240 * scale_c, fig_base_y + 300 * scale_c,
                            color=(255, 160, 70), alpha=140)
    d = ImageDraw.Draw(img, "RGBA")
    draw_musketeer(d, cx_m, fig_base_y, scale=scale_m, color=(8, 8, 11))
    draw_court_figure(d, cx_f, fig_base_y, scale=scale_c, color=(12, 9, 9), rim=(170, 70, 65), wig=True)
    img = add_vignette(img, 0.55)
    img = add_grain(img, 0.035)
    save(img, BG_DIR / "scene_arrest.png")


def scene_lesson():
    img = vgrad((12, 10, 18), (8, 7, 13), (3, 3, 6), mid_t=0.5)
    d = ImageDraw.Draw(img, "RGBA")
    img = add_glow(img, W * 0.5, H * 0.32, (200, 160, 80), radius=260, alpha=70, blur=140)
    d = ImageDraw.Draw(img, "RGBA")
    draw_ornate_frame(d)
    # tuy kalem + parsomen
    d.line([(W * 0.42, H * 0.70), (W * 0.62, H * 0.56)], fill=(230, 224, 210), width=5)
    d.polygon([(W * 0.60, H * 0.56), (W * 0.66, H * 0.50), (W * 0.63, H * 0.58)], fill=(230, 224, 210))
    d.rectangle([W * 0.30, H * 0.72, W * 0.70, H * 0.80], fill=(224, 214, 190))
    img = add_vignette(img, 0.45)
    img = add_grain(img)
    save(img, BG_DIR / "scene_lesson.png")


def scene_cta():
    img = vgrad((14, 12, 20), (8, 7, 14), (3, 3, 6), mid_t=0.5)
    d = ImageDraw.Draw(img, "RGBA")
    img = add_glow(img, W * 0.5, H * 0.42, (210, 170, 80), radius=280, alpha=110, blur=130)
    d = ImageDraw.Draw(img, "RGBA")
    draw_crown(d, W * 0.5, H * 0.40, scale=1.4, color=GOLD)
    draw_ornate_frame(d)
    img = add_vignette(img, 0.45)
    img = add_grain(img)
    save(img, BG_DIR / "scene_cta.png")


def draw_spotlight(img, cx, top_y, floor_y, half_w_top=40, half_w_bottom=260, color=(255, 210, 140), alpha=90):
    cone = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(cone)
    gd.polygon([
        (cx - half_w_top, top_y), (cx + half_w_top, top_y),
        (cx + half_w_bottom, floor_y), (cx - half_w_bottom, floor_y),
    ], fill=(*color, alpha))
    cone = cone.filter(ImageFilter.GaussianBlur(35))
    base = img.convert("RGBA")
    base.alpha_composite(cone)
    img2 = base.convert("RGB")
    return add_glow(img2, cx, floor_y, color, radius=220, alpha=120, blur=100)


def draw_crowd_line(draw, base_y, n, color=(6, 5, 8), x0=0.08, x1=0.92, min_h=70, max_h=150, seed=4):
    rng = random.Random(seed)
    for i in range(n):
        t = i / max(n - 1, 1)
        cx = W * (x0 + (x1 - x0) * t) + rng.uniform(-14, 14)
        h = rng.uniform(min_h, max_h)
        w = h * 0.42
        head_r = w * 0.38
        head_cy = base_y - h
        draw.ellipse([cx - head_r, head_cy - head_r, cx + head_r, head_cy + head_r], fill=color)
        draw.polygon([
            (cx - w / 2, base_y), (cx + w / 2, base_y),
            (cx + w * 0.35, head_cy + head_r * 0.3), (cx - w * 0.35, head_cy + head_r * 0.3),
        ], fill=color)


def draw_display_case(draw, cx, base_y, w=260, h=420, color=GOLD):
    draw.rectangle([cx - w / 2, base_y - h, cx + w / 2, base_y], outline=color, width=4)
    draw.line([(cx - w / 2, base_y - h * 0.08), (cx + w / 2, base_y - h * 0.08)], fill=color, width=3)
    return (cx - w / 2, base_y - h, cx + w / 2, base_y)


def draw_mermaid_creature(draw, cx, cy, scale=1.0, color=(14, 12, 10)):
    s = scale
    draw.ellipse([cx - 34 * s, cy - 22 * s, cx + 20 * s, cy + 22 * s], fill=color)
    draw.ellipse([cx - 44 * s, cy - 14 * s, cx - 20 * s, cy + 14 * s], fill=color)
    tail_pts = [
        (cx + 16 * s, cy - 14 * s), (cx + 70 * s, cy - 46 * s), (cx + 96 * s, cy - 30 * s),
        (cx + 60 * s, cy), (cx + 96 * s, cy + 30 * s), (cx + 70 * s, cy + 46 * s), (cx + 16 * s, cy + 14 * s),
    ]
    draw.polygon(tail_pts, fill=color)
    for dx in (-30, -10):
        draw.line([(cx + dx * s, cy - 6 * s), (cx + dx * s - 10 * s, cy - 22 * s)], fill=color, width=max(1, int(3 * s)))


def scene_attn_hook():
    img = vgrad((6, 5, 10), (10, 8, 14), (3, 3, 6), mid_t=0.35)
    img = draw_spotlight(img, W * 0.5, H * 0.08, H * 0.62, half_w_top=50, half_w_bottom=320,
                          color=(255, 205, 120), alpha=100)
    d = ImageDraw.Draw(img, "RGBA")
    draw_crowd_line(d, H * 0.70, 9, color=(5, 4, 7), min_h=90, max_h=170, seed=11)
    img = add_vignette(img, 0.55)
    img = add_grain(img)
    save(img, BG_DIR / "scene_attn_hook.png")


def scene_museum():
    img = vgrad((14, 12, 22), (9, 8, 15), (3, 3, 6), mid_t=0.42)
    base_y = H * 0.66
    img = draw_horizon_glow(img, base_y, color=(255, 175, 90), band_h=420, alpha=130)
    d = ImageDraw.Draw(img, "RGBA")
    main_w, main_h = draw_chateau_silhouette(d, base_y, color=(5, 4, 6), seed=15)
    draw_window_lights(d, base_y, main_w, main_h)
    banner_w = main_w * 0.7
    d.rectangle([W / 2 - banner_w / 2, base_y - main_h * 0.95, W / 2 + banner_w / 2, base_y - main_h * 0.82], fill=GOLD)
    img = add_glow(img, W * 0.5, base_y - 30, (255, 190, 110), radius=200, alpha=70, blur=100)
    img = add_vignette(img, 0.45)
    img = add_grain(img)
    save(img, BG_DIR / "scene_museum.png")


def scene_mermaid():
    img = vgrad((10, 9, 16), (6, 6, 11), (2, 2, 4), mid_t=0.5)
    cx = W * 0.5
    base_y = H * 0.70
    img = draw_horizon_glow(img, base_y + 40, color=(255, 190, 110), band_h=500, alpha=120)
    d = ImageDraw.Draw(img, "RGBA")
    draw_display_case(d, cx, base_y, w=300, h=440, color=GOLD)
    draw_mermaid_creature(d, cx, base_y - 190, scale=1.5, color=(16, 13, 11))
    draw_crowd_line(d, base_y + 6, 7, color=(5, 4, 7), x0=0.06, x1=0.94, min_h=110, max_h=190, seed=22)
    img = add_glow(img, cx, base_y - 220, (255, 210, 140), radius=200, alpha=90, blur=90)
    img = add_vignette(img, 0.55)
    img = add_grain(img, 0.03)
    save(img, BG_DIR / "scene_mermaid.png")


def scene_crowd():
    img = vgrad((16, 13, 24), (10, 9, 16), (3, 3, 6), mid_t=0.4)
    base_y = H * 0.62
    img = draw_horizon_glow(img, base_y, color=(255, 180, 100), band_h=400, alpha=140)
    d = ImageDraw.Draw(img, "RGBA")
    main_w, main_h = draw_chateau_silhouette(d, base_y, color=(5, 4, 6), seed=15)
    draw_window_lights(d, base_y, main_w, main_h)
    draw_crowd_line(d, H * 0.92, 13, color=(5, 4, 7), x0=0.04, x1=0.96, min_h=100, max_h=210, seed=31)
    img = add_glow(img, W * 0.5, base_y - 20, (255, 190, 110), radius=220, alpha=70, blur=100)
    img = add_vignette(img, 0.4)
    img = add_grain(img)
    save(img, BG_DIR / "scene_crowd.png")


def draw_book(draw, cx, cy, scale=1.0, cover=(18, 26, 48), spine=(12, 18, 36)):
    """Serinin HER videosunda ayni sekilde gorunen jenerik 'Gucun 48 Kanunu'
    kitap illustrasyonu (gercek kapak taklidi degil, orijinal tasarim)."""
    s = scale
    w, h, d = 260 * s, 360 * s, 30 * s
    draw.polygon([
        (cx - w / 2 - d, cy - h / 2 - d * 0.5), (cx + w / 2 - d, cy - h / 2 - d * 0.5),
        (cx + w / 2, cy - h / 2), (cx - w / 2, cy - h / 2),
    ], fill=spine)
    draw.polygon([
        (cx - w / 2 - d, cy - h / 2 - d * 0.5), (cx - w / 2, cy - h / 2),
        (cx - w / 2, cy + h / 2), (cx - w / 2 - d, cy + h / 2 - d * 0.5),
    ], fill=(8, 12, 24))
    draw.rectangle([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2], fill=cover)
    draw.rectangle([cx - w / 2 + 14 * s, cy - h / 2 + 14 * s, cx + w / 2 - 14 * s, cy + h / 2 - 14 * s],
                   outline=GOLD, width=max(1, int(2 * s)))
    draw_crown(draw, cx, cy - 10 * s, scale=0.55 * s, color=GOLD)
    for dx in (-1, 1):
        draw.line([(cx + dx * w * 0.32, cy + h * 0.22), (cx + dx * w * 0.32, cy + h * 0.38)],
                   fill=GOLD, width=max(1, int(2 * s)))


SOURCE_DIR = ROOT / "assets" / "source"
BOOK_COVER_PATH = SOURCE_DIR / "book_cover.png"


def scene_book():
    """'Kitap' sahnesi: kullanicinin verdigi GERCEK '48 Laws of Power' kapak
    fotografi, serinin karanlik/altin arka planina oturtulmus halde. Kapak
    dosyasi yoksa (henuz saglanmadiysa) cizilmis jenerik kitaba duser."""
    img = vgrad((12, 11, 20), (7, 7, 13), (3, 3, 6), mid_t=0.45)
    img = add_glow(img, W * 0.5, H * 0.46, (170, 140, 70), radius=340, alpha=120, blur=150)
    d = ImageDraw.Draw(img, "RGBA")
    if BOOK_COVER_PATH.exists():
        cover = Image.open(BOOK_COVER_PATH).convert("RGB")
        target_h = int(H * 0.52)
        target_w = int(cover.width * target_h / cover.height)
        cover = cover.resize((target_w, target_h), Image.LANCZOS)
        cx, cy = W // 2, int(H * 0.46)
        shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        sd = ImageDraw.Draw(shadow)
        pad = 14
        sd.rectangle([cx - target_w / 2 - pad, cy - target_h / 2 - pad,
                      cx + target_w / 2 + pad, cy + target_h / 2 + pad], fill=(0, 0, 0, 160))
        shadow = shadow.filter(ImageFilter.GaussianBlur(30))
        base = img.convert("RGBA")
        base.alpha_composite(shadow)
        base.paste(cover, (cx - target_w // 2, cy - target_h // 2))
        img = base.convert("RGB")
        d = ImageDraw.Draw(img, "RGBA")
    else:
        draw_book(d, W * 0.5, H * 0.46, scale=1.5)
    draw_ornate_frame(d)
    img = add_vignette(img, 0.45)
    img = add_grain(img)
    save(img, BG_DIR / "scene_book.png")


def draw_stick_figure(draw, cx, base_y, scale=1.0, color=(12, 10, 16)):
    s = scale
    head_r = 22 * s
    head_cy = base_y - 160 * s
    draw.ellipse([cx - head_r, head_cy - head_r, cx + head_r, head_cy + head_r], fill=color)
    draw.line([(cx, head_cy + head_r), (cx, base_y - 40 * s)], fill=color, width=max(2, int(9 * s)))
    draw.line([(cx, base_y - 40 * s), (cx - 30 * s, base_y)], fill=color, width=max(2, int(9 * s)))
    draw.line([(cx, base_y - 40 * s), (cx + 30 * s, base_y)], fill=color, width=max(2, int(9 * s)))
    return head_cy, head_r


def scene_modern_bad():
    img = vgrad((18, 10, 10), (12, 7, 8), (4, 3, 5), mid_t=0.45)
    cx = W * 0.5
    base_y = H * 0.66
    img = backlight_figure(img, cx, base_y - 180, base_y, color=(150, 40, 40), alpha=110)
    d = ImageDraw.Draw(img, "RGBA")
    draw_stick_figure(d, cx, base_y, scale=1.6, color=(10, 8, 10))
    arrow_x = cx + 140
    d.line([(arrow_x, base_y - 260), (arrow_x, base_y - 60)], fill=(210, 60, 55), width=10)
    d.polygon([(arrow_x - 22, base_y - 90), (arrow_x + 22, base_y - 90), (arrow_x, base_y - 50)], fill=(210, 60, 55))
    d.ellipse([cx - 130, base_y - 300, cx + 10, base_y - 170], outline=(210, 60, 55), width=8)
    d.line([(cx - 95, base_y - 200), (cx - 35, base_y - 260)], fill=(210, 60, 55), width=8)
    img = add_vignette(img, 0.55)
    img = add_grain(img)
    save(img, BG_DIR / "scene_modern_bad.png")


def scene_modern_good():
    img = vgrad((10, 14, 12), (7, 11, 10), (3, 5, 4), mid_t=0.45)
    cx = W * 0.5
    base_y = H * 0.66
    img = backlight_figure(img, cx, base_y - 180, base_y, color=(190, 170, 70), alpha=120)
    d = ImageDraw.Draw(img, "RGBA")
    draw_stick_figure(d, cx, base_y, scale=1.6, color=(10, 10, 8))
    arrow_x = cx + 140
    d.line([(arrow_x, base_y - 60), (arrow_x, base_y - 260)], fill=GOLD, width=10)
    d.polygon([(arrow_x - 22, base_y - 230), (arrow_x + 22, base_y - 230), (arrow_x, base_y - 270)], fill=GOLD)
    star_cx, star_cy, r1, r2 = cx - 60, base_y - 300, 34, 15
    pts = []
    for i in range(10):
        ang = -math.pi / 2 + i * math.pi / 5
        r = r1 if i % 2 == 0 else r2
        pts.append((star_cx + r * math.cos(ang), star_cy + r * math.sin(ang)))
    d.polygon(pts, fill=GOLD)
    img = add_vignette(img, 0.5)
    img = add_grain(img)
    save(img, BG_DIR / "scene_modern_good.png")


def main():
    scene_hook()
    scene_lawcard()
    scene_fouquet()
    scene_party()
    scene_colbert()
    scene_arrest()
    scene_lesson()
    scene_cta()
    scene_attn_hook()
    scene_museum()
    scene_mermaid()
    scene_crowd()
    scene_book()
    scene_modern_bad()
    scene_modern_good()


if __name__ == "__main__":
    main()
