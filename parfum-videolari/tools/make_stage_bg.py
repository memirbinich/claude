#!/usr/bin/env python3
"""Spotlight/stage arka planı üretir: koyu lacivert-siyah gradyan + yumuşak
bokeh daireleri + ürünün oturacağı yerde yukarıdan düşen ışık huzmesi.
Çıktı: assets/bg/stage_bg.png (1080x1920)
"""
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "bg" / "stage_bg.png"
W, H = 1080, 1920

random.seed(7)


def lerp(a, b, t):
    return a + (b - a) * t


def smoothstep(t):
    return t * t * (3 - 2 * t)


def make_base_gradient():
    top = np.array([14, 12, 22], dtype=np.float64)
    mid = np.array([22, 17, 30], dtype=np.float64)
    bottom = np.array([7, 6, 12], dtype=np.float64)

    t = np.linspace(0.0, 1.0, H)
    rise = np.clip(t / 0.45, 0.0, 1.0)
    rise = rise * rise * (3 - 2 * rise)
    fall = np.clip((t - 0.45) / 0.55, 0.0, 1.0)
    fall = fall * fall * (3 - 2 * fall)

    c_up = top[None, :] + (mid - top)[None, :] * rise[:, None]
    col = c_up + (bottom - mid)[None, :] * fall[:, None]  # (H,3)

    arr = np.repeat(col[:, None, :], W, axis=1)  # (H,W,3)
    # bant oluşmasın diye yumuşak dither gürültüsü ekle
    dither = np.random.default_rng(7).uniform(-1.2, 1.2, size=(H, W, 1))
    arr = np.clip(arr + dither, 0, 255).astype(np.uint8)
    return Image.fromarray(arr, mode="RGB")


def add_spotlight(img):
    """Ürünün duracağı bölgeye (ekranın orta-üst kısmı) yukarıdan düşen hafif ışık huzmesi."""
    spot = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(spot)
    cx = W / 2
    apex_y = -200
    base_y = H * 0.75
    top_half_w = 60
    base_half_w = 430
    d.polygon(
        [
            (cx - top_half_w, apex_y),
            (cx + top_half_w, apex_y),
            (cx + base_half_w, base_y),
            (cx - base_half_w, base_y),
        ],
        fill=70,
    )
    spot = spot.filter(ImageFilter.GaussianBlur(100))
    glow_color = (255, 221, 170)
    colored = Image.new("RGB", (W, H), glow_color)
    img = Image.composite(colored, img, spot.point(lambda v: int(v * 0.28)))

    core = Image.new("L", (W, H), 0)
    dc = ImageDraw.Draw(core)
    dc.ellipse(
        [cx - 220, H * 0.28 - 220, cx + 220, H * 0.28 + 220], fill=55
    )
    core = core.filter(ImageFilter.GaussianBlur(130))
    colored2 = Image.new("RGB", (W, H), (255, 232, 196))
    img = Image.composite(colored2, img, core.point(lambda v: int(v * 0.35)))
    return img


def add_vignette(img):
    vig = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(vig)
    d.ellipse([-W * 0.5, -H * 0.3, W * 1.5, H * 1.2], fill=255)
    vig = vig.filter(ImageFilter.GaussianBlur(260))
    black = Image.new("RGB", (W, H), (0, 0, 0))
    mask = vig.point(lambda v: 255 - v)
    mask = mask.point(lambda v: int(v * 0.6))
    return Image.composite(black, img, mask)


def add_bokeh(img):
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    palette = [
        (255, 196, 110), (255, 160, 90), (255, 230, 180),
        (200, 160, 255), (150, 190, 255), (255, 255, 255),
    ]
    for _ in range(34):
        r = random.uniform(14, 85)
        blur = r * 0.28
        pad = blur * 3  # blur kırpılmasın diye tuval genişi
        canvas = int(r * 2 + pad * 2)
        x = random.uniform(-r, W + r)
        y = random.uniform(-r, H + r)
        color = random.choice(palette)
        alpha = int(random.uniform(10, 42))
        blob = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
        bd = ImageDraw.Draw(blob)
        bd.ellipse([pad, pad, pad + r * 2, pad + r * 2], fill=(*color, alpha))
        blob = blob.filter(ImageFilter.GaussianBlur(blur))
        overlay.alpha_composite(blob, (int(x - r - pad), int(y - r - pad)))
    base = img.convert("RGBA")
    base.alpha_composite(overlay)
    return base.convert("RGB")


def add_grain(img):
    rng = np.random.default_rng(11)
    noise = rng.normal(128, 22, size=(H, W)).clip(0, 255).astype(np.uint8)
    noise_rgb = Image.fromarray(noise, mode="L").convert("RGB")
    return Image.blend(img, noise_rgb, 0.02)


def main():
    img = make_base_gradient()
    img = add_spotlight(img)
    img = add_bokeh(img)
    img = add_vignette(img)
    img = add_grain(img)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, quality=95)
    print(f"-> {OUT}")


if __name__ == "__main__":
    main()
