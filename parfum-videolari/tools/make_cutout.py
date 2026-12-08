#!/usr/bin/env python3
"""Ürün fotoğraflarının (beyaz/açık gri stüdyo zemini) arka planını kaldırıp
yumuşak gölgeli, büyütülmüş PNG kesimler üretir.

Kullanım: python3 tools/make_cutout.py bargello_707 khamrah club_de_nuit_intense laventure

Bazı resmi marka görselleri (örn. Dior) düz beyaz yerine şişenin etrafında
yumuşak renkli bir "halo" ışığıyla geliyor; bu durumda varsayılan eşik o
halo'yu zemin saymayıp şeffaflaştıramaz. Böyle görseller için eşiği gevşet:
    python3 tools/make_cutout.py --min-level 150 --max-spread 90 dior_sauvage

Gevşetilmiş eşik, zeminin bir köşesinde ürünle bağlantısız küçük bir
gölge/yansıma adası bırakabilir; --largest-only sadece en büyük bağlı
parçayı (ürünün kendisi) tutar, geri kalan adacıkları atar.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "assets" / "products"
OUT_DIR = SRC_DIR / "cutouts"
UPSCALE = 3  # küçük kaynak görselleri büyüterek kullan (kenarlar yumuşak kalsın diye blur sonrası)


def flood_fill_background(rgb: np.ndarray, min_level: int = 228, max_spread: int = 18) -> np.ndarray:
    """Kenarlardan başlayıp birbirine bağlı, 'neredeyse beyaz/açık gri' (stüdyo
    zemini) piksellerini şeffaf yapan BFS flood-fill. Sabit bir referans renge
    değil, her pikselin kendi parlaklık+düşük-doygunluk özelliğine bakar; böylece
    hem saf beyaz hem açık gri zeminli kutu/şişe aynı fotoğrafta birlikte
    temizlenir. Ürünün içindeki beyaz vurgular/parlamalar korunur çünkü kenarla
    bağlantısı yoktur."""
    h, w, _ = rgb.shape

    bg_like_mask = (rgb.min(axis=2) >= min_level) & (
        (rgb.max(axis=2).astype(np.int16) - rgb.min(axis=2).astype(np.int16)) <= max_spread
    )

    visited = np.zeros((h, w), dtype=bool)
    mask_bg = np.zeros((h, w), dtype=bool)

    def is_bg_like(y, x):
        return bool(bg_like_mask[y, x])

    from collections import deque
    q = deque()
    border_pixels = []
    for x in range(w):
        border_pixels.append((0, x))
        border_pixels.append((h - 1, x))
    for y in range(h):
        border_pixels.append((y, 0))
        border_pixels.append((y, w - 1))

    for (y, x) in border_pixels:
        if not visited[y, x] and is_bg_like(y, x):
            visited[y, x] = True
            mask_bg[y, x] = True
            q.append((y, x))

    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx]:
                visited[ny, nx] = True
                if is_bg_like(ny, nx):
                    mask_bg[ny, nx] = True
                    q.append((ny, nx))
    return mask_bg


def keep_largest_component(mask: np.ndarray) -> np.ndarray:
    """Ön plan maskesinde (True=ürün) en büyük bağlı bileşen dışındaki her şeyi
    kaldırır. Bazı resmi marka fotoğraflarında arka plan temizliği sonrası
    zeminin köşelerinde/altında kopuk, ürünle bağlantısız küçük adacıklar
    (gölge/yansıma kalıntısı) kalabiliyor; bunlar ürün değil, atılır."""
    from collections import deque
    h, w = mask.shape
    visited = np.zeros((h, w), dtype=bool)
    best_pixels: list = []
    best_size = 0
    ys, xs = np.where(mask)
    for y0, x0 in zip(ys, xs):
        if visited[y0, x0]:
            continue
        q = deque([(y0, x0)])
        visited[y0, x0] = True
        pixels = [(y0, x0)]
        while q:
            y, x = q.popleft()
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = y + dy, x + dx
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not visited[ny, nx]:
                    visited[ny, nx] = True
                    pixels.append((ny, nx))
                    q.append((ny, nx))
        if len(pixels) > best_size:
            best_size = len(pixels)
            best_pixels = pixels
    out = np.zeros((h, w), dtype=bool)
    if best_pixels:
        yy = [p[0] for p in best_pixels]
        xx = [p[1] for p in best_pixels]
        out[yy, xx] = True
    return out


def process(name: str, min_level: int = 228, max_spread: int = 18, largest_only: bool = False):
    src = None
    for ext in (".jpg", ".jpeg", ".png"):
        p = SRC_DIR / f"{name}{ext}"
        if p.exists():
            src = p
            break
    if src is None:
        print(f"[atla] {name}: kaynak bulunamadı")
        return

    img = Image.open(src).convert("RGB")
    img = img.resize((img.width * UPSCALE, img.height * UPSCALE), Image.LANCZOS)
    rgb = np.array(img)

    bg_mask = flood_fill_background(rgb, min_level=min_level, max_spread=max_spread)
    fg_mask = ~bg_mask
    if largest_only:
        fg_mask = keep_largest_component(fg_mask)

    alpha = np.where(fg_mask, 255, 0).astype(np.uint8)
    alpha_img = Image.fromarray(alpha, mode="L")
    # kenarları yumuşat (keskin pixel-art kenar olmasın)
    alpha_img = alpha_img.filter(ImageFilter.GaussianBlur(2.2))
    alpha_img = alpha_img.point(lambda v: 255 if v > 200 else (0 if v < 40 else v))

    rgba = np.dstack([rgb, np.array(alpha_img)])
    cutout = Image.fromarray(rgba, mode="RGBA")

    # içerik kutusuna kırp (etrafındaki boş şeffaf alanı at)
    bbox = cutout.getbbox()
    if bbox:
        pad = 14
        l, t, r, b = bbox
        l = max(0, l - pad)
        t = max(0, t - pad)
        r = min(cutout.width, r + pad)
        b = min(cutout.height, b + pad)
        cutout = cutout.crop((l, t, r, b))

    # yumuşak zemin gölgesi (ürünün altında, kompozisyonda gerçekçilik için)
    shadow_pad = 90
    canvas = Image.new("RGBA", (cutout.width + shadow_pad * 2, cutout.height + shadow_pad * 2), (0, 0, 0, 0))
    shadow_alpha = np.array(cutout.split()[-1])
    shadow_img = Image.new("RGBA", cutout.size, (0, 0, 0, 0))
    shadow_solid = Image.new("L", cutout.size, 0)
    shadow_solid.paste(Image.fromarray(np.where(shadow_alpha > 40, 130, 0).astype(np.uint8)))
    shadow_rgba = Image.merge("RGBA", (
        Image.new("L", cutout.size, 0),
        Image.new("L", cutout.size, 0),
        Image.new("L", cutout.size, 0),
        shadow_solid,
    ))
    shadow_layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    shadow_offset = (shadow_pad, shadow_pad + 22)
    shadow_layer.alpha_composite(shadow_rgba, shadow_offset)
    shadow_layer = shadow_layer.filter(ImageFilter.GaussianBlur(26))

    canvas.alpha_composite(shadow_layer)
    canvas.alpha_composite(cutout, (shadow_pad, shadow_pad))

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUT_DIR / f"{name}.png"
    canvas.save(out_path)
    print(f"-> {out_path} ({canvas.width}x{canvas.height})")


def main():
    args = sys.argv[1:]
    min_level = 228
    max_spread = 18
    largest_only = False
    names = []
    i = 0
    while i < len(args):
        if args[i] == "--min-level":
            min_level = int(args[i + 1])
            i += 2
        elif args[i] == "--max-spread":
            max_spread = int(args[i + 1])
            i += 2
        elif args[i] == "--largest-only":
            largest_only = True
            i += 1
        else:
            names.append(args[i])
            i += 1
    if not names:
        print("Kullanım: make_cutout.py [--min-level N] [--max-spread N] [--largest-only] <isim1> <isim2> ...")
        sys.exit(1)
    for n in names:
        process(n, min_level=min_level, max_spread=max_spread, largest_only=largest_only)


if __name__ == "__main__":
    main()
