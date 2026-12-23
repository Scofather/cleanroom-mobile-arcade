#!/usr/bin/env python3
"""Generate Play Store 512x512 icons and 1024x500 feature graphics for all 4 games."""

import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "docs", "play-store", "assets")

GAMES = [
    {
        "slug": "blokemons",
        "title": "BLOKEMONS",
        "subtitle": "Offline Street-Map Creature Catcher",
        "badge": "16 FORMS  •  4 BIOMES  •  3V3 BATTLES",
        "bg1": (12, 34, 46),
        "bg2": (18, 84, 78),
        "accent": (72, 232, 180),
    },
    {
        "slug": "outbreakprotocol",
        "title": "OUTBREAK PROTOCOL",
        "subtitle": "One-Thumb Tactical Horde Survivor",
        "badge": "420-ENEMY SWARMS  •  6×6 EVOS  •  BOSS CAGES",
        "bg1": (28, 14, 18),
        "bg2": (88, 22, 26),
        "accent": (255, 112, 67),
    },
    {
        "slug": "apexshift",
        "title": "APEX SHIFT",
        "subtitle": "Street Drag Racing & Dyno Tuning",
        "badge": "1/4 & 1/2 MILE  •  T1–T5 CARS  •  NITROUS",
        "bg1": (14, 20, 38),
        "bg2": (24, 52, 98),
        "accent": (56, 189, 248),
    },
    {
        "slug": "abyssalrift",
        "title": "ABYSSAL RIFT",
        "subtitle": "Offline Isometric Action RPG",
        "badge": "3 HERO CLASSES  •  GEMS  •  SCALING RIFTS",
        "bg1": (24, 18, 14),
        "bg2": (78, 44, 18),
        "accent": (251, 191, 36),
    },
]


def load_font(size: int, bold: bool = False):
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def make_gradient(width: int, height: int, c1: tuple, c2: tuple) -> Image.Image:
    base = Image.new("RGB", (width, height))
    draw = ImageDraw.Draw(base)
    for x in range(width):
        t = x / max(1, width - 1)
        r = int(c1[0] + (c2[0] - c1[0]) * t)
        g = int(c1[1] + (c2[1] - c1[1]) * t)
        b = int(c1[2] + (c2[2] - c1[2]) * t)
        draw.line([(x, 0), (x, height)], fill=(r, g, b))
    return base


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    title_font = load_font(60, bold=True)
    sub_font = load_font(28, bold=False)
    badge_font = load_font(18, bold=True)

    for g in GAMES:
        icon_src = os.path.join(ROOT, "android", g["slug"], "res", "mipmap-xxxhdpi", "ic_launcher.png")
        icon = Image.open(icon_src).convert("RGBA")

        # 512x512 Play Store icon
        icon_512 = icon.resize((512, 512), Image.Resampling.LANCZOS)
        icon_bg = Image.new("RGB", (512, 512), g["bg1"])
        icon_bg.paste(icon_512, (0, 0), icon_512)
        icon_out = os.path.join(OUT_DIR, f"{g['slug']}-icon-512.png")
        icon_bg.save(icon_out, "PNG", optimize=True)

        # 1024x500 Feature graphic
        banner = make_gradient(1024, 500, g["bg1"], g["bg2"])
        draw = ImageDraw.Draw(banner, "RGBA")

        # Subtle diagonal accent stripes
        accent = g["accent"]
        draw.polygon([(780, 0), (1024, 0), (1024, 500), (640, 500)], fill=(accent[0], accent[1], accent[2], 24))
        draw.polygon([(880, 0), (1024, 0), (1024, 500), (760, 500)], fill=(accent[0], accent[1], accent[2], 18))

        # Top/bottom accent bars
        draw.rectangle([(0, 0), (1024, 6)], fill=accent)
        draw.rectangle([(0, 494), (1024, 500)], fill=accent)

        # Shadow + icon on left
        feat_icon = icon.resize((260, 260), Image.Resampling.LANCZOS)
        shadow = Image.new("RGBA", (300, 300), (0, 0, 0, 0))
        sdraw = ImageDraw.Draw(shadow)
        sdraw.rounded_rectangle([(20, 20), (280, 280)], radius=48, fill=(0, 0, 0, 140))
        shadow = shadow.filter(ImageFilter.GaussianBlur(12))
        banner.paste(shadow, (58, 128), shadow)
        banner.paste(feat_icon, (78, 120), feat_icon)

        # Text on right
        tx = 382
        draw.text((tx, 152), g["title"], font=title_font, fill=(255, 255, 255, 255))
        draw.text((tx, 232), g["subtitle"], font=sub_font, fill=(226, 232, 240, 235))

        # Pill badge
        bbox = draw.textbbox((0, 0), g["badge"], font=badge_font)
        bw = bbox[2] - bbox[0]
        pill_x1, pill_y1 = tx, 294
        pill_x2, pill_y2 = tx + bw + 32, 336
        draw.rounded_rectangle([(pill_x1, pill_y1), (pill_x2, pill_y2)], radius=21, fill=(0, 0, 0, 90), outline=accent, width=2)
        draw.text((tx + 16, 305), g["badge"], font=badge_font, fill=accent)

        draw.text((tx, 366), "100% OFFLINE  •  NO ADS  •  CLEANROOM MOBILE ARCADE", font=load_font(15, bold=True), fill=(203, 213, 225, 200))

        feat_out = os.path.join(OUT_DIR, f"{g['slug']}-feature-1024x500.png")
        banner.save(feat_out, "PNG", optimize=True)
        print(f"Generated {os.path.relpath(icon_out, ROOT)} and {os.path.relpath(feat_out, ROOT)}")


if __name__ == "__main__":
    main()
