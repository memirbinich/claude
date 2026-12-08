#!/usr/bin/env python3
"""Genç Osman türküsü için 4 sahne arka planı + bir asker figürü üretir.
Hepsi düz vektör-tarzı şekillerden (PIL ile çizilmiş), stok görüntü ya da
gerçek bir kişinin görseli kullanılmıyor — telif sorunu olmayan, kendi
çizdiğimiz 2D illüstrasyonlar (parfüm projesindeki ikon/stage-bg tekniğinin
aynısı: düz gradyan + yumuşak glow + basit siluetler).

Çıktılar: assets/bg/scene1..4.png (1080x1920), assets/char/soldier.png
Kullanım: python3 tools/make_scenes.py
"""
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
BG_DIR = ROOT / "assets" / "bg"
CHAR_DIR = ROOT / "assets" / "char"
W, H = 1080, 1920

random.seed(42)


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


def draw_stars(draw, n, y_max, seed):
    rng = random.Random(seed)
    for _ in range(n):
        x = rng.uniform(0, W)
        y = rng.uniform(0, y_max)
        r = rng.uniform(1, 2.6)
        a = rng.randint(120, 230)
        draw.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 240, a))


def draw_crescent_moon(img, cx, cy, r=90, color=(255, 248, 225)):
    moon_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(moon_layer)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(*color, 255))
    d.ellipse([cx - r + r * 0.55, cy - r, cx + r + r * 0.55, cy + r], fill=(0, 0, 0, 0))
    # kesme islemi icin ayri bir mask ile cikart
    mask = Image.new("L", (W, H), 0)
    md = ImageDraw.Draw(mask)
    md.ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
    md.ellipse([cx - r + r * 0.65, cy - r * 0.9, cx + r + r * 0.65, cy + r * 0.9], fill=0)
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([cx - r * 2, cy - r * 2, cx + r * 2, cy + r * 2], fill=(*color, 40))
    glow = glow.filter(ImageFilter.GaussianBlur(60))
    base = img.convert("RGBA")
    base.alpha_composite(glow)
    solid = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    solid.paste(Image.new("RGBA", (W, H), (*color, 255)), (0, 0), mask)
    base.alpha_composite(solid)
    return base.convert("RGB")


def city_skyline(draw, base_y, color, seed, n_buildings=7, dome=True):
    rng = random.Random(seed)
    x = -40
    while x < W + 40:
        bw = rng.uniform(90, 160)
        bh = rng.uniform(140, 320)
        draw.rectangle([x, base_y - bh, x + bw, base_y + 40], fill=color)
        if dome and rng.random() > 0.35:
            dome_r = bw * 0.42
            cx = x + bw / 2
            draw.ellipse([cx - dome_r, base_y - bh - dome_r * 1.3, cx + dome_r, base_y - bh + dome_r * 0.5], fill=color)
            draw.rectangle([cx - 3, base_y - bh - dome_r * 1.3 - 36, cx + 3, base_y - bh - dome_r * 1.3], fill=color)
        x += bw * 0.78
    draw.rectangle([0, base_y, W, H], fill=color)


def mountains(draw, base_y, color, seed, amplitude=140):
    rng = random.Random(seed)
    pts = [(0, base_y)]
    x = 0
    while x < W:
        x += rng.uniform(80, 160)
        y = base_y - rng.uniform(amplitude * 0.3, amplitude)
        pts.append((min(x, W), y))
    pts.append((W, base_y))
    pts.append((W, H))
    pts.append((0, H))
    draw.polygon(pts, fill=color)


def draw_face(draw, cx, cy, scale, skin=(224, 178, 140), beard=False, mustache=True):
    """Basit duz-stil yuz: ten rengi oval + iki goz noktasi + bastik/
    biyik; sultan icin kisa sakal eklenebilir."""
    s = scale
    r = 13 * s
    draw.ellipse([cx - r, cy - r * 0.95, cx + r, cy + r * 1.05], fill=skin)
    eye_y = cy - r * 0.1
    eye_dx = r * 0.45
    eye_r = max(1.0, r * 0.14)
    for side in (-1, 1):
        ex = cx + side * eye_dx
        draw.ellipse([ex - eye_r, eye_y - eye_r, ex + eye_r, eye_y + eye_r], fill=(35, 28, 22))
    if mustache:
        mw = r * 0.85
        my = cy + r * 0.4
        mwidth = max(1, int(r * 0.22))
        draw.line([(cx - mw, my - r * 0.05), (cx, my + r * 0.12)], fill=(45, 33, 24), width=mwidth)
        draw.line([(cx, my + r * 0.12), (cx + mw, my - r * 0.05)], fill=(45, 33, 24), width=mwidth)
    if beard:
        draw.polygon([
            (cx - r * 0.75, cy + r * 0.25), (cx + r * 0.75, cy + r * 0.25),
            (cx + r * 0.45, cy + r * 1.7), (cx - r * 0.45, cy + r * 1.7),
        ], fill=(58, 46, 34))


def draw_hat(draw, faction, cx, head_cy, head_r, s):
    """Fraksiyona ozgu baslik: yeniceri boku (beyaz kece, arkada kumas
    kanadi), safevi taci (kizil taj-i haydari), ya da padisahin sorgucclu
    buyuk sarigi."""
    if faction == "safavid":
        base_w = head_r * 1.8
        draw.ellipse([cx - base_w / 2, head_cy - head_r * 0.15, cx + base_w / 2, head_cy + head_r * 0.65],
                     fill=(232, 224, 205))
        top_w = head_r * 0.95
        top_h = head_r * 2.7
        draw.polygon([
            (cx - top_w / 2, head_cy - head_r * 0.05),
            (cx + top_w / 2, head_cy - head_r * 0.05),
            (cx + top_w * 0.28, head_cy - head_r * 0.05 - top_h),
            (cx - top_w * 0.28, head_cy - head_r * 0.05 - top_h),
        ], fill=(142, 22, 24))
        for k in (0.3, 0.55, 0.8):
            yk = head_cy - head_r * 0.05 - top_h * k
            draw.line([(cx - top_w * 0.5 * (1 - k * 0.6), yk), (cx + top_w * 0.5 * (1 - k * 0.6), yk)],
                      fill=(232, 224, 205), width=max(1, int(2 * s)))
    elif faction == "sultan":
        base_w = head_r * 2.3
        turban_bottom = head_cy - head_r * 0.35  # yuzun ustunde dursun, kapatmasin
        draw.ellipse([cx - base_w / 2, head_cy - head_r * 1.75, cx + base_w / 2, turban_bottom],
                     fill=(247, 242, 228))
        draw.rectangle([cx - base_w * 0.08, turban_bottom - head_r * 0.4, cx + base_w * 0.08, turban_bottom],
                        fill=(205, 165, 40))
        plume_base = (cx + base_w * 0.22, head_cy - head_r * 1.5)
        plume_tip = (cx + base_w * 0.42, head_cy - head_r * 3.0)
        draw.line([plume_base, plume_tip], fill=(250, 250, 244), width=max(1, int(4 * s)))
        draw.ellipse([plume_base[0] - 6 * s, plume_base[1] - 6 * s, plume_base[0] + 6 * s, plume_base[1] + 6 * s],
                     fill=(60, 140, 180))
    else:  # janissary
        top_w = head_r * 1.55
        hat_h = head_r * 2.15
        hat_top = head_cy - head_r * 0.65 - hat_h
        draw.rectangle([cx - top_w / 2, hat_top, cx + top_w / 2, head_cy - head_r * 0.45], fill=(238, 233, 220))
        draw.ellipse([cx - top_w / 2, hat_top - top_w * 0.22, cx + top_w / 2, hat_top + top_w * 0.22],
                     fill=(238, 233, 220))
        # arkaya sarkan kumas kanadi (bork'un ayirt edici ozelligi)
        draw.polygon([
            (cx + top_w * 0.28, head_cy - head_r * 0.55),
            (cx + top_w * 0.52, head_cy - head_r * 0.55),
            (cx + top_w * 0.42, head_cy + head_r * 1.5),
            (cx + top_w * 0.14, head_cy + head_r * 1.2),
        ], fill=(238, 233, 220))
        draw.rectangle([cx - 3 * s, hat_top + hat_h * 0.15, cx + 3 * s, head_cy - head_r * 0.45],
                       fill=(160, 140, 70))


def draw_character(draw, cx, base_y, scale=1.0, faction="janissary", color=None, sash_color=None,
                    leg_phase=0.0, bob=0.0, sword_angle=8.0):
    """Parametrik asker/padisah figuru — leg_phase (-1..1) bacaklari karsit
    yonde acip kapatarak yuruyus efekti verir, bob govdeyi yukari-asagi
    oynatir, sword_angle kilici/asayi omuzdan donduren aci (derece).
    faction: 'janissary' | 'safavid' | 'sultan' — baslik, renk ve yuz
    (sakal) buna gore degisir. Ayni fonksiyon tek bir kare uretir; farkli
    parametrelerle ard arda cagirip kare dizisi (dongusu) olusturulur."""
    defaults = {
        "janissary": {"color": (34, 40, 58), "sash": (190, 40, 50)},
        "safavid": {"color": (96, 28, 26), "sash": (40, 32, 26)},
        "sultan": {"color": (52, 38, 80), "sash": (205, 165, 40)},
    }[faction]
    color = color or defaults["color"]
    sash_color = sash_color or defaults["sash"]

    s = scale
    by = base_y - bob * s
    head_r = 22 * s
    head_cy = by - 150 * s

    # govde (kaftan) - once govde, sonra uzerine yuz+baslik
    body_top = head_cy + head_r * 0.8
    body_w = (58 * s) if faction == "sultan" else (48 * s)
    body_h = 150 * s
    draw.polygon([
        (cx - body_w * 0.55, body_top),
        (cx + body_w * 0.55, body_top),
        (cx + body_w * 0.85, body_top + body_h),
        (cx - body_w * 0.85, body_top + body_h),
    ], fill=color)
    if faction == "sultan":
        # alti sade, ic kafan ustune ince altin seritler (sade "suslu" izlenimi)
        for frac in (0.3, 0.6, 0.9):
            yy = body_top + body_h * frac
            draw.line([(cx - body_w * 0.8, yy), (cx + body_w * 0.8, yy)], fill=(205, 165, 40), width=max(1, int(2 * s)))
    # kusak - vurgu rengi
    sash_y = body_top + body_h * 0.62
    draw.rectangle([cx - body_w * 0.82, sash_y, cx + body_w * 0.82, sash_y + 14 * s], fill=sash_color)

    # bacaklar: kalca pivotundan donen, birbirine zit yonde sallanan iki bacak
    hip_y = body_top + body_h
    leg_len = 90 * s
    leg_w = 22 * s
    max_angle = 26.0
    for side in (-1, 1):
        ang = math.radians(leg_phase * max_angle * side)
        hip_x = cx + side * body_w * 0.32
        foot_x = hip_x + leg_len * math.sin(ang)
        foot_y = hip_y + leg_len * math.cos(ang)
        perp_x = (leg_w / 2) * math.cos(ang)
        perp_y = -(leg_w / 2) * math.sin(ang)
        draw.polygon([
            (hip_x - perp_x, hip_y - perp_y),
            (hip_x + perp_x, hip_y + perp_y),
            (foot_x + perp_x * 0.6, foot_y + perp_y * 0.6),
            (foot_x - perp_x * 0.6, foot_y - perp_y * 0.6),
        ], fill=color)

    # kilic/asa: omuzdan donen, acisi disaridan kontrol edilen tek kol/silah
    shoulder = (cx + body_w * 0.55, body_top + 8 * s)
    rad = math.radians(sword_angle)
    sword_len = (90 * s) if faction == "sultan" else (118 * s)
    tip = (shoulder[0] + sword_len * math.sin(rad), shoulder[1] + sword_len * math.cos(rad))
    blade_color = (205, 165, 40) if faction == "sultan" else (222, 222, 230)
    draw.line([shoulder, tip], fill=blade_color, width=max(1, int(7 * s)))
    hdx = 14 * s * math.cos(rad)
    hdy = -14 * s * math.sin(rad)
    draw.line([(shoulder[0] - hdx, shoulder[1] - hdy), (shoulder[0] + hdx, shoulder[1] + hdy)],
              fill=(120, 90, 50), width=max(1, int(6 * s)))

    # yuz + baslik (govdenin uzerine, en son)
    draw_face(draw, cx, head_cy + head_r * 0.1, s, beard=(faction == "sultan"))
    draw_hat(draw, faction, cx, head_cy, head_r, s)


FRAME_W, FRAME_H = 360, 560
CHAR_CX, CHAR_BASE_Y = FRAME_W / 2, FRAME_H - 40


def _save_frame(canvas, out_dir, idx):
    out_dir.mkdir(parents=True, exist_ok=True)
    canvas.save(out_dir / f"frame_{idx:02d}.png")


def gen_walk_frames(n=8, scale=1.15, faction="janissary", color=None, sash_color=None,
                     ghost=1.0, out_name="walk"):
    """Yuruyus dongusu: bacaklar karsit yonde sallanir, govde iki kez
    zipliyormus gibi hafifce bobbing yapar, kilic kolu ters fazda sallanir."""
    out_dir = CHAR_DIR / out_name
    for i in range(n):
        t = i / n
        phase = math.sin(2 * math.pi * t)
        bob = (1 - abs(phase)) * 9
        arm_swing = -phase * 16
        canvas = Image.new("RGBA", (FRAME_W, FRAME_H), (0, 0, 0, 0))
        d = ImageDraw.Draw(canvas)
        draw_character(d, CHAR_CX, CHAR_BASE_Y, scale=scale, faction=faction, color=color,
                        sash_color=sash_color, leg_phase=phase, bob=bob, sword_angle=8 + arm_swing)
        if ghost < 1.0:
            canvas.putalpha(canvas.split()[-1].point(lambda a, g=ghost: int(a * g)))
        _save_frame(canvas, out_dir, i)
    print(f"-> {out_dir} ({n} kare)")


def gen_flee_frames(n=8, scale=0.8, faction="safavid", color=None, sash_color=None, out_name="flee"):
    """Panikle kacan dusman askeri: yuruyustekinden daha genis/hizli bacak
    salinimi ve daha belirgin govde bobbing'i ile 'koşuyor' hissi verir."""
    out_dir = CHAR_DIR / out_name
    for i in range(n):
        t = i / n
        phase = math.sin(2 * math.pi * t)
        bob = (1 - abs(phase)) * 14
        arm_swing = phase * 55  # kilic/kol panikle sallaniyor
        canvas = Image.new("RGBA", (FRAME_W, FRAME_H), (0, 0, 0, 0))
        d = ImageDraw.Draw(canvas)
        draw_character(d, CHAR_CX, CHAR_BASE_Y, scale=scale, faction=faction, color=color,
                        sash_color=sash_color, leg_phase=phase * 1.3, bob=bob, sword_angle=20 + arm_swing)
        _save_frame(canvas, out_dir, i)
    print(f"-> {out_dir} ({n} kare)")


def gen_fight_frames(n=8, scale=1.3, faction="janissary", color=None, sash_color=None, out_name="fight"):
    """Kilic sallama dongusu: kol genis bir yaydan ileri-geri savrulur,
    bacaklar hafifce denge icin acilir/kapanir."""
    out_dir = CHAR_DIR / out_name
    for i in range(n):
        t = i / n
        sword_angle = math.sin(2 * math.pi * t) * 75
        leg_phase = math.sin(2 * math.pi * t) * 0.3
        canvas = Image.new("RGBA", (FRAME_W, FRAME_H), (0, 0, 0, 0))
        d = ImageDraw.Draw(canvas)
        draw_character(d, CHAR_CX, CHAR_BASE_Y, scale=scale, faction=faction, color=color,
                        sash_color=sash_color, leg_phase=leg_phase, bob=0, sword_angle=sword_angle)
        _save_frame(canvas, out_dir, i)
    print(f"-> {out_dir} ({n} kare)")


def gen_stagger_frames(n=8, scale=1.3, faction="janissary", color=None, sash_color=None):
    """Toz sahnesi icin agir, kisa adimli, soluk (hayalet) sendeleme dongusu."""
    out_dir = CHAR_DIR / "stagger"
    for i in range(n):
        t = i / n
        phase = math.sin(2 * math.pi * t) * 0.55
        bob = (1 - abs(phase)) * 5
        canvas = Image.new("RGBA", (FRAME_W, FRAME_H), (0, 0, 0, 0))
        d = ImageDraw.Draw(canvas)
        draw_character(d, CHAR_CX, CHAR_BASE_Y, scale=scale, faction=faction, color=color,
                        sash_color=sash_color, leg_phase=phase, bob=bob, sword_angle=14)
        canvas.putalpha(canvas.split()[-1].point(lambda a: int(a * 0.5)))
        _save_frame(canvas, out_dir, i)
    print(f"-> {out_dir} ({n} kare)")


def gen_sultan_idle_frames(n=6, scale=1.5):
    """4. Murad icin sakin, otoriter bir 'bekleme' animasyonu: hafif nefes
    alma bobbing'i + elindeki asayi yavasca one-arkaya oynatma."""
    out_dir = CHAR_DIR / "sultan"
    for i in range(n):
        t = i / n
        bob = (math.sin(2 * math.pi * t) + 1) * 2.5
        sway = math.sin(2 * math.pi * t) * 10
        canvas = Image.new("RGBA", (FRAME_W, FRAME_H), (0, 0, 0, 0))
        d = ImageDraw.Draw(canvas)
        draw_character(d, CHAR_CX, CHAR_BASE_Y, scale=scale, faction="sultan",
                        leg_phase=0.0, bob=bob, sword_angle=25 + sway)
        _save_frame(canvas, out_dir, i)
    print(f"-> {out_dir} ({n} kare)")


def save(img, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path)
    print(f"-> {path}")


def scene1_night_march():
    """V1: 'Genç Osman dediğin bir küçük uşak' - gece, ordugah, uzakta Bağdat siluveti."""
    img = vgrad((10, 14, 30), (18, 22, 44), (6, 7, 16), mid_t=0.4)
    d = ImageDraw.Draw(img, "RGBA")
    draw_stars(d, 90, H * 0.55, seed=1)
    img = draw_crescent_moon(img, W * 0.78, H * 0.16, r=70)
    d = ImageDraw.Draw(img, "RGBA")
    mountains(d, H * 0.62, (26, 28, 46), seed=11, amplitude=120)
    mountains(d, H * 0.70, (16, 17, 30), seed=12, amplitude=90)
    # uzak sehir siluveti (Bagdat)
    city_skyline(d, H * 0.60, (10, 11, 22), seed=21, n_buildings=8)
    img = add_glow(img, W * 0.5, H * 0.58, (255, 170, 90), radius=200, alpha=55, blur=100)
    img = add_vignette(img, 0.5)
    img = add_grain(img)
    save(img, BG_DIR / "scene1.png")


def scene2_siege_dawn():
    """V2: 'Bağdadın içine girilmez yastan' - safak, kusatma, kale surlari."""
    img = vgrad((255, 150, 70), (120, 70, 70), (28, 18, 28), mid_t=0.3)
    d = ImageDraw.Draw(img, "RGBA")
    # gunes
    sun_cy = H * 0.22
    img = add_glow(img, W * 0.5, sun_cy, (255, 210, 140), radius=240, alpha=140, blur=90)
    d = ImageDraw.Draw(img, "RGBA")
    d.ellipse([W * 0.5 - 85, sun_cy - 85, W * 0.5 + 85, sun_cy + 85], fill=(255, 236, 200, 255))
    mountains(d, H * 0.58, (70, 40, 40), seed=31, amplitude=100)
    # kale/sur duvari silueti (on planda, koyu)
    wall_y = H * 0.66
    d.rectangle([0, wall_y, W, H], fill=(28, 18, 22))
    city_skyline(d, wall_y, (20, 12, 16), seed=41, n_buildings=6)
    # mazgal/sur disleri
    tooth_w = 48
    x = -20
    while x < W + 20:
        d.rectangle([x, wall_y - 36, x + tooth_w * 0.55, wall_y], fill=(20, 12, 16))
        x += tooth_w
    img = add_vignette(img, 0.45)
    img = add_grain(img)
    save(img, BG_DIR / "scene2.png")


def scene3_gate_broken():
    """V3: 'Bağdadın kapısın Genç Osman açtı' - kapi kirilmis, ates/kivilcim, kaos."""
    img = vgrad((40, 14, 12), (70, 22, 16), (14, 6, 6), mid_t=0.45)
    d = ImageDraw.Draw(img, "RGBA")
    mountains(d, H * 0.70, (40, 16, 14), seed=51, amplitude=80)
    wall_y = H * 0.74
    wall_top = wall_y - 460
    # tas duvar govdesi (kapidan cok daha genis/uzun, govdenin parcasi gibi)
    d.rectangle([0, wall_top, W, H], fill=(30, 14, 13))
    # tas blok dokusu (duseyyatay ince cizgiler)
    rng_tex = random.Random(55)
    row_y = wall_top
    while row_y < H:
        row_h = rng_tex.uniform(55, 85)
        d.line([0, row_y, W, row_y], fill=(18, 8, 8, 160), width=3)
        x = rng_tex.uniform(-40, 10)
        while x < W:
            bw = rng_tex.uniform(100, 170)
            d.line([x, row_y, x, row_y + row_h], fill=(18, 8, 8, 120), width=3)
            x += bw
        row_y += row_h
    # mazgal/sur disleri (ust kisim)
    tooth_w = 70
    x = -20
    while x < W + 20:
        d.rectangle([x, wall_top - 34, x + tooth_w * 0.5, wall_top], fill=(30, 14, 13))
        x += tooth_w
    # acik kapi (duvarin icine oyulmus, parlak ic mekan)
    gate_w = W * 0.30
    gate_h = 300
    gx = W / 2
    gate_top = wall_y - gate_h
    d.polygon([
        (gx - gate_w / 2, wall_y),
        (gx - gate_w / 2, gate_top + 40),
        (gx, gate_top),
        (gx + gate_w / 2, gate_top + 40),
        (gx + gate_w / 2, wall_y),
    ], fill=(70, 34, 20))
    img = add_glow(img, gx, gate_top + gate_h * 0.55, (255, 150, 70), radius=190, alpha=170, blur=75)
    d = ImageDraw.Draw(img, "RGBA")
    # kapi cercevesi (tas pervaz)
    d.line([gx - gate_w / 2, wall_y, gx - gate_w / 2, gate_top + 40], fill=(16, 7, 7), width=10)
    d.line([gx + gate_w / 2, wall_y, gx + gate_w / 2, gate_top + 40], fill=(16, 7, 7), width=10)
    # kivilcim/ates parcaciklari
    rng = random.Random(61)
    for _ in range(40):
        x = rng.uniform(gx - gate_w, gx + gate_w)
        y = rng.uniform(wall_y - gate_h * 1.4, wall_y)
        r = rng.uniform(2, 6)
        d.ellipse([x - r, y - r, x + r, y + r], fill=(255, rng.randint(140, 200), 60, rng.randint(140, 220)))
    # duman
    for _ in range(6):
        cx = rng.uniform(gx - gate_w, gx + gate_w)
        cy = rng.uniform(wall_y - gate_h * 1.6, wall_y - gate_h)
        r = rng.uniform(70, 140)
        smoke = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        sd = ImageDraw.Draw(smoke)
        sd.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(90, 80, 75, 70))
        smoke = smoke.filter(ImageFilter.GaussianBlur(40))
        img = Image.alpha_composite(img.convert("RGBA"), smoke).convert("RGB")
    img = add_vignette(img, 0.5)
    img = add_grain(img)
    save(img, BG_DIR / "scene3.png")


def scene4_dust_fade():
    """V4: 'Toz duman içinde kaldı Genç Osman' - tozlu, soluk, figur siluet halinde kayboluyor."""
    img = vgrad((150, 120, 85), (96, 78, 60), (28, 24, 20), mid_t=0.42)
    d = ImageDraw.Draw(img, "RGBA")
    # tozun icinden suzulen soluk gunes/isik kaynagi
    img = add_glow(img, W * 0.56, H * 0.30, (255, 214, 160), radius=260, alpha=130, blur=110)
    d = ImageDraw.Draw(img, "RGBA")
    mountains(d, H * 0.64, (74, 62, 46), seed=71, amplitude=90)
    mountains(d, H * 0.72, (50, 42, 32), seed=72, amplitude=70)
    # not: asker burada artik sabit cizilmiyor — render.py bu sahnenin
    # uzerine "stagger" animasyon dongusunu hareketli overlay olarak basiyor.

    rng = random.Random(81)
    gust = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(gust)
    for _ in range(8):
        cx = rng.uniform(W * 0.1, W * 0.8)
        cy = rng.uniform(H * 0.55, H * 0.95)
        r = rng.uniform(120, 220)
        gd.ellipse([cx - r, cy - r * 0.6, cx + r, cy + r * 0.6], fill=(176, 160, 134, rng.randint(70, 110)))
    gust = gust.filter(ImageFilter.GaussianBlur(50))
    img = Image.alpha_composite(img.convert("RGBA"), gust).convert("RGB")
    d = ImageDraw.Draw(img, "RGBA")

    # on plandaki hafif toz tanecikleri (daha az blur, dusuk opaklik — siluet ezilmesin)
    dust_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dd = ImageDraw.Draw(dust_layer)
    for _ in range(20):
        cx = rng.uniform(0, W)
        cy = rng.uniform(H * 0.5, H)
        r = rng.uniform(60, 140)
        a = rng.randint(40, 75)
        dd.ellipse([cx - r, cy - r * 0.7, cx + r, cy + r * 0.7], fill=(168, 150, 124, a))
    dust_layer = dust_layer.filter(ImageFilter.GaussianBlur(30))
    img = Image.alpha_composite(img.convert("RGBA"), dust_layer).convert("RGB")

    img = add_vignette(img, 0.5)
    img = add_grain(img, 0.04)
    save(img, BG_DIR / "scene4.png")


def main():
    scene1_night_march()
    scene2_siege_dawn()
    scene3_gate_broken()
    scene4_dust_fade()

    # Genc Osman: yeniceri, kirmizi ibrisim kusagiyla grup icinde one cikan figur
    gen_walk_frames(n=8, scale=1.15, faction="janissary", sash_color=(190, 40, 50), out_name="walk")
    gen_walk_frames(n=8, scale=0.65, faction="janissary", color=(40, 44, 60), sash_color=(70, 46, 40),
                     ghost=0.85, out_name="walk_far")
    gen_fight_frames(n=8, scale=1.3, faction="janissary", sash_color=(190, 40, 50))
    gen_stagger_frames(n=8, scale=1.3, faction="janissary", sash_color=(190, 40, 50))

    # arkadaki sade yeniceri yoldaslari (kirmizi kusak yok, Genc Osman'i one cikarmak icin)
    gen_walk_frames(n=8, scale=0.95, faction="janissary", sash_color=(70, 70, 78),
                     out_name="companion_a")
    gen_walk_frames(n=8, scale=0.85, faction="janissary", sash_color=(70, 70, 78),
                     out_name="companion_b")

    # safevi dusman askeri: kapidan kacisan, kucuk/arka plandaki dusmanlar dahil
    gen_flee_frames(n=8, scale=0.75, faction="safavid", out_name="flee_a")
    gen_flee_frames(n=8, scale=0.6, faction="safavid", out_name="flee_b")

    # IV. Murad: kusatmayi yoneten padisah, sakin/otoriter bekleme animasyonu
    gen_sultan_idle_frames(n=6, scale=1.5)


if __name__ == "__main__":
    main()
