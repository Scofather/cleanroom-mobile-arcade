#!/usr/bin/env python3
"""Procedural supersampled RGBA PNG launcher icon generator for Apex Shift and Abyssal Rift."""

import math
import os
import struct
import sys
import zlib


def write_png(path: str, width: int, height: int, pixels: bytearray) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)
        raw.extend(pixels[y * stride : (y + 1) * stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw), level=9)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(png)


def blend(dst, r, g, b, a):
    if a <= 0.0:
        return dst
    if a >= 1.0:
        return (r, g, b, 1.0)
    dr, dg, db, da = dst
    out_a = a + da * (1.0 - a)
    if out_a <= 1e-6:
        return (0.0, 0.0, 0.0, 0.0)
    return (
        (r * a + dr * da * (1.0 - a)) / out_a,
        (g * a + dg * da * (1.0 - a)) / out_a,
        (b * a + db * da * (1.0 - a)) / out_a,
        out_a,
    )


def dist_to_segment(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    c1 = vx * wx + vy * wy
    if c1 <= 0:
        return math.hypot(px - ax, py - ay)
    c2 = vx * vx + vy * vy
    if c2 <= c1:
        return math.hypot(px - bx, py - by)
    t = c1 / c2
    return math.hypot(px - (ax + t * vx), py - (ay + t * vy))


def render_apex_pixel(nx: float, ny: float, rounded: bool, bg_transparent: bool):
    # nx, ny in [-1, 1]
    r = math.hypot(nx, ny)
    col = (0.0, 0.0, 0.0, 0.0)

    if not bg_transparent:
        if rounded and r > 0.96:
            return col
        if not rounded and (abs(nx) > 0.95 or abs(ny) > 0.95):
            # Rounded square mask
            cx = max(0.0, abs(nx) - 0.68)
            cy = max(0.0, abs(ny) - 0.68)
            if math.hypot(cx, cy) > 0.27:
                return col
        # Carbon background gradient
        v = 1.0 - 0.35 * r
        col = (11 * v, 15 * v, 23 * v, 1.0)
        if r < 0.90 and r > 0.85:
            col = blend(col, 38, 49, 68, 0.9)

    scale = 0.68 if bg_transparent else 0.82
    sx, sy = nx / scale, ny / scale
    sr = math.hypot(sx, sy)
    ang = math.atan2(sy, sx)  # -pi..pi, 0 is right, pi/2 is bottom
    # Map angle from bottom-left (135 deg = 2.356) clockwise through top (-90 deg) to bottom-right (45 deg = 0.785)
    # Using continuous angle starting from 135 deg (0.75 * pi)
    rel = (ang - 0.75 * math.pi) % (2.0 * math.pi)
    span = 1.5 * math.pi  # 270 deg sweep

    if 0.62 < sr < 0.84 and rel <= span:
        frac = rel / span
        if frac < 0.64:
            col = blend(col, 245, 158, 11, 1.0)  # Amber RPM arc
        elif frac < 0.84:
            col = blend(col, 16, 185, 129, 1.0)  # Emerald shift zone
        else:
            col = blend(col, 239, 68, 68, 1.0)  # Crimson redline

    # Tachometer needle pointing into green shift zone (~75% = -0.35 rad)
    needle_ang = 0.75 * math.pi + 0.74 * span
    d_needle = dist_to_segment(sx, sy, 0.0, 0.0, math.cos(needle_ang) * 0.78, math.sin(needle_ang) * 0.78)
    if d_needle < 0.055:
        col = blend(col, 248, 250, 252, 1.0)
    elif d_needle < 0.095:
        col = blend(col, 239, 68, 68, 0.7)

    # Center hub + speed chevron
    if sr < 0.16:
        col = blend(col, 245, 158, 11, 1.0)
    if sr < 0.08:
        col = blend(col, 15, 23, 42, 1.0)
    if 0.28 < sy < 0.50 and abs(sx) < (0.52 - sy) * 1.4:
        col = blend(col, 14, 165, 233, 0.95)

    return col


def render_abyssal_pixel(nx: float, ny: float, rounded: bool, bg_transparent: bool):
    r = math.hypot(nx, ny)
    col = (0.0, 0.0, 0.0, 0.0)

    if not bg_transparent:
        if rounded and r > 0.96:
            return col
        if not rounded:
            cx = max(0.0, abs(nx) - 0.68)
            cy = max(0.0, abs(ny) - 0.68)
            if math.hypot(cx, cy) > 0.27:
                return col
        glow = max(0.0, 1.0 - r * 1.1)
        col = (7 + 42 * glow, 9 + 18 * glow, 14 + 8 * glow, 1.0)
        if 0.84 < r < 0.89:
            col = blend(col, 217, 119, 6, 0.85)

    scale = 0.66 if bg_transparent else 0.82
    sx, sy = nx / scale, ny / scale

    # Outer Rift Ember Halo ring
    sr = math.hypot(sx, sy)
    if 0.76 < sr < 0.88:
        col = blend(col, 220, 38, 38, 0.85)

    # Faceted Elder Rift Crystal (diamond crystal with inner light/shadow facets)
    dx = abs(sx) / 0.56
    dy = abs(sy) / 0.88
    if dx + dy <= 1.0:
        if sx < 0 and sy < 0:
            col = blend(col, 251, 191, 36, 1.0)  # Top-left bright amber highlight
        elif sx >= 0 and sy < 0:
            col = blend(col, 217, 119, 6, 1.0)  # Top-right burnished gold
        elif sx < 0 and sy >= 0:
            col = blend(col, 220, 38, 38, 1.0)  # Bottom-left crimson facet
        else:
            col = blend(col, 153, 27, 27, 1.0)  # Bottom-right deep crimson shadow

        # Inner glowing sapphire-cyan rune core
        core_d = abs(sx) / 0.22 + abs(sy) / 0.34
        if core_d <= 1.0:
            col = blend(col, 14, 165, 233, 0.95)
            if core_d <= 0.45:
                col = blend(col, 224, 242, 254, 1.0)

    return col


def render_outbreak_pixel(nx: float, ny: float, rounded: bool, bg_transparent: bool):
    r = math.hypot(nx, ny)
    col = (0.0, 0.0, 0.0, 0.0)

    if not bg_transparent:
        if rounded and r > 0.96:
            return col
        if not rounded:
            cx = max(0.0, abs(nx) - 0.68)
            cy = max(0.0, abs(ny) - 0.68)
            if math.hypot(cx, cy) > 0.27:
                return col
        glow = max(0.0, 1.0 - r * 1.05)
        col = (9 + 12 * glow, 13 + 32 * glow, 20 + 28 * glow, 1.0)
        if 0.84 < r < 0.89:
            col = blend(col, 16, 185, 129, 0.85)

    scale = 0.68 if bg_transparent else 0.82
    sx, sy = nx / scale, ny / scale
    sr = math.hypot(sx, sy)

    # Outer cyan/emerald tactical reticle ring with 4 breaks
    ang = abs(math.atan2(sy, sx))
    in_gap = (abs(ang) < 0.16) or (abs(ang - math.pi) < 0.16) or (abs(ang - math.pi * 0.5) < 0.16)
    if 0.66 < sr < 0.82 and not in_gap:
        col = blend(col, 16, 185, 129, 1.0) if sy < 0 else blend(col, 14, 165, 233, 1.0)

    # Amber crosshair ticks
    if (abs(sx) < 0.055 and 0.34 < abs(sy) < 0.90) or (abs(sy) < 0.055 and 0.34 < abs(sx) < 0.90):
        col = blend(col, 245, 158, 11, 1.0)

    # Inner diamond bio-shield core
    core_d = abs(sx) / 0.32 + abs(sy) / 0.32
    if 0.72 < core_d <= 1.0:
        col = blend(col, 245, 158, 11, 0.95)
    elif core_d <= 0.72:
        col = blend(col, 239, 68, 68, 0.95)
    if sr < 0.12:
        col = blend(col, 254, 243, 199, 1.0)

    return col


def render_blokemons_pixel(nx: float, ny: float, rounded: bool, bg_transparent: bool):
    r = math.hypot(nx, ny)
    col = (0.0, 0.0, 0.0, 0.0)

    if not bg_transparent:
        if rounded and r > 0.96:
            return col
        if not rounded:
            cx = max(0.0, abs(nx) - 0.68)
            cy = max(0.0, abs(ny) - 0.68)
            if math.hypot(cx, cy) > 0.27:
                return col
        glow = max(0.0, 1.0 - r * 1.05)
        col = (9 + 10 * glow, 15 + 34 * glow, 24 + 34 * glow, 1.0)
        if 0.84 < r < 0.89:
            col = blend(col, 14, 165, 233, 0.9)

    scale = 0.66 if bg_transparent else 0.80
    sx, sy = nx / scale, ny / scale
    sr = math.hypot(sx, sy)

    # Outer isometric city-block diamond frame in emerald + amber
    diamond = abs(sx) + abs(sy)
    if 0.82 < diamond < 0.96:
        col = blend(col, 16, 185, 129, 1.0) if sy < 0 else blend(col, 245, 158, 11, 1.0)

    # Stylized Block Orb capture emblem
    if sr < 0.60:
        if sy < -0.05:
            col = blend(col, 245, 158, 11, 1.0)  # Amber upper shell
            if sx < -0.10 and sy < -0.18 and sr > 0.25 and sr < 0.48:
                col = blend(col, 254, 243, 199, 0.72)  # glossy highlight
        elif sy > 0.05:
            col = blend(col, 226, 232, 240, 1.0)  # Crisp slate-white lower shell
        else:
            col = blend(col, 15, 23, 42, 1.0)  # Center equator band
        # Inner dark outline ring
        if 0.52 < sr < 0.60:
            col = blend(col, 15, 23, 42, 1.0)

    # Center glowing cyan energy core button
    if sr < 0.21:
        col = blend(col, 15, 23, 42, 1.0)
    if sr < 0.14:
        col = blend(col, 56, 189, 248, 1.0)
    if sr < 0.07:
        col = blend(col, 224, 242, 254, 1.0)

    return col


def generate_icon(path: str, size: int, app: str, rounded: bool, bg_transparent: bool) -> None:
    pixels = bytearray(size * size * 4)
    if app == "apexshift":
        fn = render_apex_pixel
    elif app == "outbreakprotocol":
        fn = render_outbreak_pixel
    elif app == "blokemons":
        fn = render_blokemons_pixel
    else:
        fn = render_abyssal_pixel
    for y in range(size):
        for x in range(size):
            ar = ag = ab = aa = 0.0
            for sy in (0.25, 0.75):
                for sx in (0.25, 0.75):
                    nx = ((x + sx) / size) * 2.0 - 1.0
                    ny = ((y + sy) / size) * 2.0 - 1.0
                    cr, cg, cb, ca = fn(nx, ny, rounded, bg_transparent)
                    ar += cr * ca
                    ag += cg * ca
                    ab += cb * ca
                    aa += ca
            aa /= 4.0
            idx = (y * size + x) * 4
            if aa > 1e-5:
                pixels[idx] = max(0, min(255, int(round(ar / (4.0 * aa)))))
                pixels[idx + 1] = max(0, min(255, int(round(ag / (4.0 * aa)))))
                pixels[idx + 2] = max(0, min(255, int(round(ab / (4.0 * aa)))))
                pixels[idx + 3] = max(0, min(255, int(round(aa * 255.0))))
            else:
                pixels[idx : idx + 4] = b"\x00\x00\x00\x00"
    write_png(path, size, size, pixels)


def main() -> None:
    if len(sys.argv) != 3:
        print("Usage: generate-icons.py <apexshift|abyssalrift|outbreakprotocol|blokemons> <res_dir>", file=sys.stderr)
        sys.exit(1)
    app, res_dir = sys.argv[1], sys.argv[2]
    densities = [("mdpi", 48), ("hdpi", 72), ("xhdpi", 96), ("xxhdpi", 144), ("xxxhdpi", 192)]
    for name, px in densities:
        generate_icon(os.path.join(res_dir, f"mipmap-{name}", "ic_launcher.png"), px, app, False, False)
        generate_icon(os.path.join(res_dir, f"mipmap-{name}", "ic_launcher_round.png"), px, app, True, False)
    generate_icon(os.path.join(res_dir, "drawable-xxhdpi", "ic_launcher_foreground.png"), 432, app, False, True)


if __name__ == "__main__":
    main()
