#!/usr/bin/env python3
"""Nota/ingredient sahneleri icin duz, marka-tutarli vektor-tarzi ikonlar
uretir (apple, flower, leaf, citrus, spice, wood, vanilla, amber) --
referans videodaki (elma/lavanta/mum gibi) sade ikon diline benzer, telif
sorunu olmayan, kendi cizdigimiz PNG'ler. assets/icons/<name>.png olarak
seffaf arka planla kaydeder (800x800).

Kullanim: python3 tools/make_note_icons.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "icons"
SIZE = 800
C = SIZE // 2

GOLD = (212, 175, 90, 255)
DEEP_RED = (176, 64, 56, 255)
GREEN = (90, 140, 95, 255)
PURPLE = (134, 104, 176, 255)
STEM_GREEN = (70, 110, 80, 255)
ORANGE = (214, 140, 60, 255)
BROWN = (92, 62, 42, 255)
LIGHT_BROWN = (150, 108, 70, 255)
CREAM = (238, 228, 205, 255)


def new_canvas():
    return Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))


def add_glow(img: Image.Image, color, radius=70, alpha=90) -> Image.Image:
    glow = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([C - 220, C - 220, C + 220, C + 220], fill=(*color[:3], alpha))
    glow = glow.filter(ImageFilter.GaussianBlur(radius))
    out = Image.alpha_composite(glow, img)
    return out


def save(img: Image.Image, name: str):
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    img.save(OUT_DIR / f"{name}.png")
    print(f"-> {OUT_DIR / f'{name}.png'}")


def make_apple():
    body = new_canvas()
    d = ImageDraw.Draw(body)
    d.ellipse([C - 160, C - 150, C + 160, C + 180], fill=DEEP_RED)
    d.ellipse([C - 90, C - 90, C - 20, C - 20], fill=(255, 255, 255, 60))
    d.line([C - 10, C - 150, C - 10, C - 210], fill=(60, 45, 35, 255), width=10)
    leaf = [(C - 10, C - 195), (C + 55, C - 230), (C + 70, C - 180), (C - 10, C - 170)]
    d.polygon(leaf, fill=GREEN)
    save(add_glow(body, DEEP_RED), "apple")


def make_flower():
    body = new_canvas()
    d = ImageDraw.Draw(body)
    stems_x = [C - 140, C - 80, C - 20, C + 40, C + 100]
    for i, sx in enumerate(stems_x):
        top = C - 60 - (i % 2) * 40
        d.line([sx, C + 220, sx, top], fill=STEM_GREEN, width=6)
        for b in range(7):
            by = top + b * 18
            w = 20 - abs(b - 3) * 2
            d.ellipse([sx - w, by - 10, sx + w, by + 10], fill=PURPLE)
    save(add_glow(body, PURPLE, alpha=70), "flower")


def make_leaf():
    body = new_canvas()
    d = ImageDraw.Draw(body)
    d.polygon(
        [(C, C - 220), (C + 140, C), (C, C + 220), (C - 140, C)],
        fill=GREEN,
    )
    d.line([C, C - 200, C, C + 200], fill=(60, 95, 65, 255), width=6)
    for k in range(-3, 4):
        y = C + k * 50
        d.line([C, y, C + 70 - abs(k) * 10, y - 25], fill=(60, 95, 65, 255), width=4)
    save(add_glow(body, GREEN, alpha=70), "leaf")


def make_citrus():
    body = new_canvas()
    d = ImageDraw.Draw(body)
    d.ellipse([C - 170, C - 170, C + 170, C + 170], fill=ORANGE)
    d.ellipse([C - 170, C - 170, C + 170, C + 170], outline=CREAM, width=14)
    for a in range(0, 360, 30):
        import math
        x = C + 150 * math.cos(math.radians(a))
        y = C + 150 * math.sin(math.radians(a))
        d.line([C, C, x, y], fill=CREAM, width=4)
    d.ellipse([C - 150, C - 150, C + 150, C + 150], fill=(*ORANGE[:3], 230))
    save(add_glow(body, ORANGE), "citrus")


def make_spice():
    body = new_canvas()
    d = ImageDraw.Draw(body)
    for dx, dy, ang in [(-40, 0, 20), (40, 0, -15)]:
        stick = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
        sd = ImageDraw.Draw(stick)
        sd.rounded_rectangle([C - 30, C - 180, C + 30, C + 180], radius=28, fill=LIGHT_BROWN)
        sd.rounded_rectangle([C - 18, C - 170, C + 18, C + 170], radius=20, outline=BROWN, width=5)
        stick = stick.rotate(ang, center=(C, C))
        off = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
        off.paste(stick, (dx, dy), stick)
        body = Image.alpha_composite(body, off)
    save(add_glow(body, LIGHT_BROWN, alpha=70), "spice")


def make_wood():
    body = new_canvas()
    d = ImageDraw.Draw(body)
    d.ellipse([C - 170, C - 170, C + 170, C + 170], fill=LIGHT_BROWN)
    for r in range(140, 20, -22):
        d.ellipse([C - r, C - r, C + r, C + r], outline=BROWN, width=5)
    d.ellipse([C - 14, C - 14, C + 14, C + 14], fill=BROWN)
    save(add_glow(body, LIGHT_BROWN, alpha=60), "wood")


def make_vanilla():
    body = new_canvas()
    d = ImageDraw.Draw(body)
    pod = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    pd = ImageDraw.Draw(pod)
    pd.rounded_rectangle([C - 45, C - 220, C + 45, C + 220], radius=45, fill=BROWN)
    pod = pod.rotate(18, center=(C, C))
    body = Image.alpha_composite(body, pod)
    d = ImageDraw.Draw(body)
    for i in range(10):
        y = C - 180 + i * 38
        x = C + int((y - C) * 0.18)
        d.ellipse([x - 8, y - 8, x + 8, y + 8], fill=CREAM)
    save(add_glow(body, BROWN, alpha=60), "vanilla")


def make_amber():
    body = new_canvas()
    d = ImageDraw.Draw(body)
    d.ellipse([C - 120, C - 120, C + 120, C + 120], fill=GOLD)
    glow = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([C - 240, C - 240, C + 240, C + 240], fill=(*GOLD[:3], 140))
    glow = glow.filter(ImageFilter.GaussianBlur(90))
    out = Image.alpha_composite(glow, body)
    save(out, "amber")


def main():
    make_apple()
    make_flower()
    make_leaf()
    make_citrus()
    make_spice()
    make_wood()
    make_vanilla()
    make_amber()


if __name__ == "__main__":
    main()
