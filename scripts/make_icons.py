"""Draws the app icon (a cherry blossom on a night sky) with the stdlib only. Run: python scripts/make_icons.py"""
import math, struct, sys, zlib
from pathlib import Path

def png(path, size, px):
    raw = b"".join(b"\x00" + bytes(px[y * size * 4:(y + 1) * size * 4]) for y in range(size))
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    Path(path).write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
                           + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))

def inside_petal(x, y):
    # 5 petals: in polar coords, a rose-like outline with a notch at each tip
    r, a = math.hypot(x, y), math.atan2(y, x) + math.pi / 2
    k = (a * 5 / (2 * math.pi)) % 1  # position within a petal, 0..1
    edge = 0.78 * math.sin(math.pi * k) ** 0.55
    notch = 0.09 * max(0, 1 - abs(k - 0.5) * 14)
    return r < edge - notch, r

def render(size, rounded):
    ss = 3
    out = []
    for py in range(size):
        for px_ in range(size):
            acc = [0, 0, 0, 0]
            for sy in range(ss):
                for sx in range(ss):
                    u = (px_ + (sx + .5) / ss) / size; v = (py + (sy + .5) / ss) / size
                    x, y = (u - .5) * 2, (v - .5) * 2
                    # rounded-square mask for desktop icons
                    if rounded:
                        q = max(abs(x), abs(y))
                        cx, cy = max(abs(x) - .64, 0), max(abs(y) - .64, 0)
                        if math.hypot(cx, cy) > .3 or q > .94:
                            continue
                    t = v
                    col = (int(36 + 10 * (1 - t)), int(30 + 6 * (1 - t)), int(70 - 20 * t))
                    hit, r = inside_petal(x / .82, y / .82)
                    if hit:
                        g = max(0, 1 - r)
                        col = (int(238 + 15 * g), int(170 + 50 * g), int(196 + 30 * g))
                    if r < .17 * .82 / .82 and hit:
                        col = (232, 120, 150)
                    if r < .07:
                        col = (250, 210, 120)
                    acc = [acc[0] + col[0], acc[1] + col[1], acc[2] + col[2], acc[3] + 255]
            n = ss * ss
            a = acc[3] / n
            out += [int(acc[0] / max(1, acc[3] / 255)), int(acc[1] / max(1, acc[3] / 255)), int(acc[2] / max(1, acc[3] / 255)), int(a)] if a else [0, 0, 0, 0]
    return out

root = Path(__file__).resolve().parent.parent
pub = root / "frontend" / "public"
for size, name in [(192, "icon-192.png"), (512, "icon-512.png"), (180, "apple-touch-icon.png")]:
    png(pub / name, size, render(size, rounded=False))
(root / "desktop" / "build").mkdir(parents=True, exist_ok=True)
png(root / "desktop" / "build" / "icon.png", 512, render(512, rounded=True))
print("icons written")
