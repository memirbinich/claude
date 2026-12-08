#!/usr/bin/env python3
"""kitap-videolari serisi icin sahne arka planlari uretir (PIL ile cizilmis,
duz vektor-tarzi illustrasyonlar — stok gorsel/gercek kisi kullanilmiyor,
gercek kitap kapagi varsa assets/source/<kitap>_cover.png'den okunur).

Palet: lacivert/siyah + altin (48-kanun ile ayni "guc/kaynak" temasi,
marka tutarliligi icin).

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


def cover_fit(img, w, h):
    """Goruntuyu w x h'yi tam kaplayacak sekilde buyutup ortadan kirpar."""
    img = img.convert("RGB")
    src_w, src_h = img.size
    scale = max(w / src_w, h / src_h)
    new_w, new_h = max(1, round(src_w * scale)), max(1, round(src_h * scale))
    img = img.resize((new_w, new_h), Image.LANCZOS)
    left = (new_w - w) // 2
    top = (new_h - h) // 2
    return img.crop((left, top, left + w, top + h))


def photo_bg_finish(img, darken=0.30, grad_from=0.46):
    """Zaten W x H kompoze edilmis bir goruntuye altyazi-gradyani +
    vinyet + tane ekler (photo_bg'nin ortak kuyruk kismi)."""
    overlay = Image.new("L", (W, H), 0)
    od = ImageDraw.Draw(overlay)
    top_y = int(H * grad_from)
    for y in range(top_y, H):
        t = (y - top_y) / max(1, (H - top_y))
        od.line([(0, y), (W, y)], fill=int(235 * (t ** 1.3)))
    black = Image.new("RGB", (W, H), (4, 4, 6))
    img = Image.composite(black, img, overlay)
    if darken:
        wash = Image.new("RGB", (W, H), (4, 4, 6))
        img = Image.blend(img, wash, darken)
    img = add_vignette(img, 0.42)
    img = add_grain(img, 0.02)
    return img


def photo_bg(path, darken=0.30, grad_from=0.46, tint=None, tint_amt=0.12):
    """Gercek fotografi tam ekran arka plan yapar: alta altyazi icin koyu
    gradyan, hafif genel karartma, isteğe bagli renk dokusu, sonra
    projenin diger sahneleriyle ayni vinyet/tane dokusu."""
    img = cover_fit(Image.open(path), W, H)
    if tint:
        wash = Image.new("RGB", (W, H), tint)
        img = Image.blend(img, wash, tint_amt)
    return photo_bg_finish(img, darken=darken, grad_from=grad_from)


def backlight_figure(img, cx, head_cy, body_bottom, color=(255, 170, 90), alpha=120):
    cy = (head_cy + body_bottom) / 2
    ry = (body_bottom - head_cy) / 2 + 60
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([cx - ry * 0.85, cy - ry, cx + ry * 0.85, cy + ry], fill=(*color, alpha))
    glow = glow.filter(ImageFilter.GaussianBlur(90))
    base = img.convert("RGBA")
    base.alpha_composite(glow)
    return base.convert("RGB")


def draw_horizon_glow(img, base_y, color=(90, 70, 40), band_h=420, alpha=140):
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
    photo = SOURCE_DIR / "nyse_wall_street.jpg"
    if photo.exists():
        img = photo_bg(photo, darken=0.32, tint=(120, 20, 20), tint_amt=0.16)
        d = ImageDraw.Draw(img, "RGBA")
        arrow_x, base_y = W * 0.84, H * 0.30
        d.line([(arrow_x, base_y - 100), (arrow_x, base_y + 100)], fill=(225, 70, 65), width=12)
        d.polygon([(arrow_x - 26, base_y + 60), (arrow_x + 26, base_y + 60), (arrow_x, base_y + 110)], fill=(225, 70, 65))
        img = add_grain(img, 0.015)
        save(img, BG_DIR / "scene_modern_bad.png")
        return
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
    photo = SOURCE_DIR / "brattleboro_vermont.jpg"
    if photo.exists():
        img = photo_bg(photo, darken=0.30, tint=(60, 50, 10), tint_amt=0.12)
        d = ImageDraw.Draw(img, "RGBA")
        star_cx, star_cy, r1, r2 = W * 0.82, H * 0.26, 36, 16
        pts = []
        for i in range(10):
            ang = -math.pi / 2 + i * math.pi / 5
            r = r1 if i % 2 == 0 else r2
            pts.append((star_cx + r * math.cos(ang), star_cy + r * math.sin(ang)))
        d.polygon(pts, fill=GOLD_LIGHT)
        img = add_grain(img, 0.015)
        save(img, BG_DIR / "scene_modern_good.png")
        return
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


def draw_dollar_emblem(draw, cx, cy, scale=1.0, color=GOLD):
    s = scale
    r = 85 * s
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=color, width=max(2, int(6 * s)))
    font = ImageFont.truetype(FONT_BOLD, int(110 * s))
    bbox = draw.textbbox((0, 0), "$", font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.text((cx - tw / 2 - bbox[0], cy - th / 2 - bbox[1]), "$", font=font, fill=color)


def scene_book(cover_candidates=None, out_name="scene_book.png"):
    """'Kitap' sahnesi: gercek kapak varsa (assets/source/ icindeki aday
    dosyalardan ilk bulunani) onu kullanir, yoksa jenerik altin kitap cizer.
    Her kitap kendi gercek kapagini kullanmali (genel kural)."""
    if cover_candidates is None:
        cover_candidates = ["psychology_of_money_cover.png", "book_cover.png"]
    img = vgrad((10, 14, 12), (7, 10, 9), (3, 4, 4), mid_t=0.45)
    img = add_glow(img, W * 0.5, H * 0.46, (120, 170, 110), radius=340, alpha=110, blur=150)
    d = ImageDraw.Draw(img, "RGBA")
    cover_path = None
    for cand in cover_candidates:
        p = SOURCE_DIR / cand
        if p.exists():
            cover_path = p
            break
    if cover_path:
        cover = Image.open(cover_path).convert("RGB")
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
        w, h = 260, 360
        cx, cy = W // 2, int(H * 0.46)
        d.rectangle([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2], fill=(14, 28, 22))
        d.rectangle([cx - w / 2 + 14, cy - h / 2 + 14, cx + w / 2 - 14, cy + h / 2 - 14], outline=GOLD, width=2)
        draw_dollar_emblem(d, cx, cy - 20, scale=1.0)
    draw_ornate_frame(d)
    img = add_vignette(img, 0.45)
    img = add_grain(img)
    save(img, BG_DIR / out_name)


def scene_cycling_bad():
    photo = SOURCE_DIR / "wiggins_track.jpg"
    if photo.exists():
        img = photo_bg(photo, darken=0.45, tint=(40, 50, 70), tint_amt=0.35)
        img = Image.blend(img, img.convert("L").convert("RGB"), 0.6)
        img = photo_bg_finish(img, darken=0.08, grad_from=0.46)
        save(img, BG_DIR / "scene_cycling_bad.png")
        return
    img = vgrad((14, 14, 18), (9, 9, 12), (3, 3, 5), mid_t=0.45)
    img = add_vignette(img, 0.5)
    img = add_grain(img)
    save(img, BG_DIR / "scene_cycling_bad.png")


def scene_cycling_good():
    photo = SOURCE_DIR / "laoshan_velodrome.jpg"
    if photo.exists():
        img = photo_bg(photo, darken=0.26, tint=(190, 160, 60), tint_amt=0.14)
        d = ImageDraw.Draw(img, "RGBA")
        star_cx, star_cy, r1, r2 = W * 0.82, H * 0.24, 36, 16
        pts = []
        for i in range(10):
            ang = -math.pi / 2 + i * math.pi / 5
            r = r1 if i % 2 == 0 else r2
            pts.append((star_cx + r * math.cos(ang), star_cy + r * math.sin(ang)))
        d.polygon(pts, fill=GOLD_LIGHT)
        img = add_grain(img, 0.015)
        save(img, BG_DIR / "scene_cycling_good.png")
        return
    img = vgrad((10, 14, 12), (7, 11, 10), (3, 5, 4), mid_t=0.45)
    img = add_vignette(img, 0.5)
    img = add_grain(img)
    save(img, BG_DIR / "scene_cycling_good.png")


def scene_brailsford():
    photo = SOURCE_DIR / "dave_brailsford.jpg"
    if photo.exists():
        img = photo_bg(photo, darken=0.30, grad_from=0.42, tint=(60, 50, 15), tint_amt=0.10)
        save(img, BG_DIR / "scene_brailsford.png")
        return
    scene_book(out_name="scene_brailsford.png")


def scene_marginal_gains():
    photo = SOURCE_DIR / "wiggins_track.jpg"
    if photo.exists():
        src = Image.open(photo).convert("RGB")
        sw, sh = src.size
        src = src.crop((0, 0, sw, int(sh * 0.7)))
        img = cover_fit(src, W, H)
        img = Image.blend(img, Image.new("RGB", (W, H), (210, 170, 60)), 0.12)
        img = photo_bg_finish(img, darken=0.26, grad_from=0.44)
        d = ImageDraw.Draw(img, "RGBA")
        draw_dollar_emblem(d, W * 0.84, H * 0.22, scale=0.55)
        save(img, BG_DIR / "scene_marginal_gains.png")
        return
    img = vgrad((12, 15, 14), (8, 11, 10), (3, 4, 4), mid_t=0.45)
    img = add_vignette(img, 0.5)
    img = add_grain(img)
    save(img, BG_DIR / "scene_marginal_gains.png")


def scene_velodrome():
    photo = SOURCE_DIR / "laoshan_velodrome.jpg"
    if photo.exists():
        img = photo_bg(photo, darken=0.24, grad_from=0.44, tint=(200, 170, 60), tint_amt=0.10)
        save(img, BG_DIR / "scene_velodrome.png")
        return
    scene_cycling_good()


def scene_tour_win():
    photo = SOURCE_DIR / "wiggins_tour2012.jpg"
    if photo.exists():
        img = photo_bg(photo, darken=0.24, grad_from=0.44, tint=(220, 190, 50), tint_amt=0.14)
        save(img, BG_DIR / "scene_tour_win.png")
        return
    scene_cycling_good()


def draw_house_row(draw, base_y, color, seed=1):
    rng = random.Random(seed)
    x = 0
    while x < W:
        w = rng.uniform(110, 190)
        h = rng.uniform(140, 260)
        draw.rectangle([x, base_y - h, x + w, base_y], fill=color)
        draw.polygon([(x - 8, base_y - h), (x + w + 8, base_y - h), (x + w / 2, base_y - h - 60)], fill=color)
        x += w + rng.uniform(10, 40)


def draw_gas_station(draw, cx, base_y, color=GOLD):
    canopy_w, canopy_h = 320, 26
    draw.rectangle([cx - canopy_w / 2, base_y - 260, cx + canopy_w / 2, base_y - 260 + canopy_h], fill=color)
    for dx in (-120, 120):
        draw.rectangle([cx + dx - 8, base_y - 260 + canopy_h, cx + dx + 8, base_y], fill=(10, 9, 8))
    for dx in (-40, 40):
        draw.rectangle([cx + dx - 16, base_y - 150, cx + dx + 16, base_y], fill=(16, 14, 12))
        draw.rectangle([cx + dx - 10, base_y - 150, cx + dx + 10, base_y - 140], fill=color)


def scene_smalltown():
    photo = SOURCE_DIR / "brattleboro_vermont.jpg"
    if photo.exists():
        img = photo_bg(photo, darken=0.34, tint=(40, 35, 15), tint_amt=0.10, grad_from=0.40)
        save(img, BG_DIR / "scene_smalltown.png")
        return
    img = vgrad((16, 14, 22), (10, 9, 15), (3, 3, 6), mid_t=0.42)
    base_y = H * 0.70
    img = draw_horizon_glow(img, base_y, color=(255, 175, 90), band_h=400, alpha=120)
    d = ImageDraw.Draw(img, "RGBA")
    draw_house_row(d, base_y, (6, 5, 8), seed=6)
    draw_gas_station(d, W * 0.5, base_y, color=GOLD)
    img = add_glow(img, W * 0.5, base_y - 120, (255, 190, 110), radius=200, alpha=80, blur=100)
    img = add_vignette(img, 0.5)
    img = add_grain(img)
    save(img, BG_DIR / "scene_smalltown.png")


def scene_investing():
    photo = SOURCE_DIR / "stock_board.jpg"
    if photo.exists():
        img = photo_bg(photo, darken=0.22, tint=(10, 40, 30), tint_amt=0.10)
        d = ImageDraw.Draw(img, "RGBA")
        draw_dollar_emblem(d, W * 0.80, H * 0.28, scale=0.85)
        img = add_grain(img, 0.015)
        save(img, BG_DIR / "scene_investing.png")
        return
    img = vgrad((10, 14, 16), (6, 10, 11), (2, 4, 4), mid_t=0.45)
    img = add_glow(img, W * 0.5, H * 0.45, (90, 170, 140), radius=300, alpha=90, blur=130)
    d = ImageDraw.Draw(img, "RGBA")
    pts_x0, y0 = W * 0.15, H * 0.62
    n = 9
    rng = random.Random(14)
    pts = [(pts_x0, y0)]
    x, y = pts_x0, y0
    for i in range(n):
        x += (W * 0.7) / n
        y -= rng.uniform(30, 90)
        pts.append((x, y))
    d.line(pts, fill=GOLD, width=8, joint="curve")
    for px, py in pts:
        d.ellipse([px - 7, py - 7, px + 7, py + 7], fill=GOLD_LIGHT)
    draw_dollar_emblem(d, W * 0.78, H * 0.30, scale=0.9)
    img = add_vignette(img, 0.45)
    img = add_grain(img)
    save(img, BG_DIR / "scene_investing.png")


def draw_building(draw, cx, base_y, w, h, color, cross=False):
    draw.rectangle([cx - w / 2, base_y - h, cx + w / 2, base_y], fill=color)
    draw.polygon([(cx - w / 2 - 14, base_y - h), (cx + w / 2 + 14, base_y - h), (cx, base_y - h - 60)], fill=color)
    if cross:
        bar = 10
        ccx, ccy = cx, base_y - h - 90
        draw.rectangle([ccx - bar / 2, ccy - 30, ccx + bar / 2, ccy + 30], fill=GOLD)
        draw.rectangle([ccx - 30, ccy - bar / 2, ccx + 30, ccy + bar / 2], fill=GOLD)


def scene_donation():
    hosp_p = SOURCE_DIR / "brattleboro_hospital.jpg"
    lib_p = SOURCE_DIR / "brooks_library.jpg"
    if hosp_p.exists() and lib_p.exists():
        from PIL import ImageOps
        half_w = W // 2
        left = cover_fit(Image.open(hosp_p), half_w, H).convert("L")
        right = cover_fit(Image.open(lib_p), half_w, H).convert("L")
        gray = Image.new("L", (W, H))
        gray.paste(left, (0, 0))
        gray.paste(right, (half_w, 0))
        img = ImageOps.colorize(gray, black=(18, 14, 8), white=(235, 205, 150), mid=(120, 100, 60))
        d = ImageDraw.Draw(img, "RGBA")
        d.line([(half_w, 0), (half_w, H)], fill=(*GOLD, 160), width=4)
        img = photo_bg_finish(img, darken=0.20, grad_from=0.46)
        save(img, BG_DIR / "scene_donation.png")
        return
    img = vgrad((12, 15, 14), (8, 11, 10), (3, 4, 4), mid_t=0.45)
    base_y = H * 0.68
    img = draw_horizon_glow(img, base_y, color=(255, 185, 100), band_h=380, alpha=120)
    d = ImageDraw.Draw(img, "RGBA")
    draw_building(d, W * 0.32, base_y, 240, 300, (6, 5, 8), cross=True)
    draw_building(d, W * 0.72, base_y, 220, 260, (6, 5, 8))
    for dx in (-0.08, 0, 0.08):
        draw_dollar_emblem(d, W * 0.72 + dx * W, base_y - 330, scale=0.4)
    img = add_glow(img, W * 0.5, base_y - 60, (255, 195, 120), radius=220, alpha=70, blur=100)
    img = add_vignette(img, 0.45)
    img = add_grain(img)
    save(img, BG_DIR / "scene_donation.png")


def scene_lesson():
    img = vgrad((12, 15, 14), (8, 11, 10), (3, 4, 4), mid_t=0.5)
    d = ImageDraw.Draw(img, "RGBA")
    img = add_glow(img, W * 0.5, H * 0.32, (160, 190, 90), radius=260, alpha=70, blur=140)
    d = ImageDraw.Draw(img, "RGBA")
    draw_ornate_frame(d)
    d.line([(W * 0.42, H * 0.70), (W * 0.62, H * 0.56)], fill=(230, 224, 210), width=5)
    d.polygon([(W * 0.60, H * 0.56), (W * 0.66, H * 0.50), (W * 0.63, H * 0.58)], fill=(230, 224, 210))
    d.rectangle([W * 0.30, H * 0.72, W * 0.70, H * 0.80], fill=(224, 214, 190))
    img = add_vignette(img, 0.45)
    img = add_grain(img)
    save(img, BG_DIR / "scene_lesson.png")


def scene_lawcard():
    img = vgrad((14, 18, 16), (8, 11, 10), (3, 4, 4), mid_t=0.5)
    d = ImageDraw.Draw(img, "RGBA")
    img = add_glow(img, W * 0.5, H * 0.35, (130, 170, 80), radius=260, alpha=70, blur=140)
    d = ImageDraw.Draw(img, "RGBA")
    draw_ornate_frame(d)
    draw_dollar_emblem(d, W * 0.5, H * 0.30, scale=1.1)
    img = add_vignette(img, 0.45)
    img = add_grain(img)
    save(img, BG_DIR / "scene_lawcard.png")


def scene_cta():
    img = vgrad((14, 18, 16), (8, 11, 10), (3, 4, 4), mid_t=0.5)
    d = ImageDraw.Draw(img, "RGBA")
    img = add_glow(img, W * 0.5, H * 0.42, (140, 180, 90), radius=280, alpha=110, blur=130)
    d = ImageDraw.Draw(img, "RGBA")
    draw_dollar_emblem(d, W * 0.5, H * 0.40, scale=1.4)
    draw_ornate_frame(d)
    img = add_vignette(img, 0.45)
    img = add_grain(img)
    save(img, BG_DIR / "scene_cta.png")


def save(img, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path)
    print(f"-> {path}")


def main():
    scene_modern_bad()
    scene_modern_good()
    scene_book(["psychology_of_money_cover.png", "book_cover.png"], "scene_book.png")
    scene_book(["atomic_habits_cover.png", "book_cover.png"], "scene_book_atomic_habits.png")
    scene_smalltown()
    scene_investing()
    scene_donation()
    scene_cycling_bad()
    scene_cycling_good()
    scene_brailsford()
    scene_marginal_gains()
    scene_velodrome()
    scene_tour_win()
    scene_lesson()
    scene_lawcard()
    scene_cta()


if __name__ == "__main__":
    main()
