#!/usr/bin/env python3
"""Generate premium app icon assets (Apple HIG-oriented) with Pillow.

Concept: four ascending rounded bars (an expense/analytics mark) on a rich
diagonal violet gradient. Depth comes from front-to-back opacity, not baked
shadows (HIG: let the system draw highlights/shadows). Filled rounded shapes,
centered inside the Android adaptive safe zone. Rendered at 4x supersampling.
"""
from PIL import Image, ImageDraw
import os

BASE = 1024
SS = 4
W = BASE * SS

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")

# ---- palette (rich, deep violet for a premium feel) ----
C_TL = (155, 123, 255)   # #9B7BFF  upper-left (bright violet)
C_BR = (49, 20, 110)     # #31146E  lower-right (deep indigo)

# ---- bar geometry (in base-1024 coords; inside adaptive safe zone) ----
BASELINE = 758
BAR_W = 120
GAP = 56
N = 4
HEIGHTS = [236, 338, 442, 556]
# front-to-back opacity -> depth without shadows
ALPHAS = [140, 180, 216, 255]
RADIUS = 52


def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def make_gradient(size):
    """Diagonal violet gradient + soft top-left sheen + bottom-right vignette.
    Computed on a small grid then upscaled for speed and smoothness."""
    g = 256
    grad = Image.new("RGB", (g, g))
    px = grad.load()
    for y in range(g):
        for x in range(g):
            fx, fy = x / (g - 1), y / (g - 1)
            t = (fx + fy) / 2.0
            r, gg, b = lerp(C_TL, C_BR, t)
            d_tl = ((fx) ** 2 + (fy) ** 2) ** 0.5 / 1.414
            light = max(0.0, 1.0 - d_tl / 0.72) * 0.12
            d_br = ((1 - fx) ** 2 + (1 - fy) ** 2) ** 0.5 / 1.414
            vig = max(0.0, 1.0 - d_br / 0.85) * 0.16
            r = min(255, max(0, int(r + 255 * light - 130 * vig)))
            gg = min(255, max(0, int(gg + 255 * light - 130 * vig)))
            b = min(255, max(0, int(b + 255 * light - 130 * vig)))
            px[x, y] = (r, gg, b)
    return grad.resize((size, size), Image.BICUBIC)


def draw_mark(size, solid=False):
    """Ascending rounded bars on transparent, supersampled. Coords from 1024.
    `solid` forces full-opacity white (for the monochrome silhouette)."""
    s = size / BASE
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    total = N * BAR_W + (N - 1) * GAP
    x0 = (BASE - total) / 2.0
    for i in range(N):
        x = x0 + i * (BAR_W + GAP)
        top = BASELINE - HEIGHTS[i]
        a = 255 if solid else ALPHAS[i]
        layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        ImageDraw.Draw(layer).rounded_rectangle(
            [x * s, top * s, (x + BAR_W) * s, BASELINE * s],
            radius=RADIUS * s, fill=(255, 255, 255, a))
        img = Image.alpha_composite(img, layer)
    return img


def rounded(img, radius):
    mask = Image.new("L", img.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, img.size[0], img.size[1]], radius=radius, fill=255)
    out = img.convert("RGBA")
    out.putalpha(mask)
    return out


def down(img):
    return img.resize((BASE, BASE), Image.LANCZOS)


def main():
    grad = make_gradient(W)
    mark = draw_mark(W, solid=False)
    mark_solid = draw_mark(W, solid=True)

    # 1) icon.png  — full-bleed gradient + mark (iOS masks corners itself)
    icon = Image.alpha_composite(grad.convert("RGBA"), mark)
    icon_1024 = down(icon)
    icon_1024.convert("RGB").save(os.path.join(HERE, "icon.png"))

    # 2) adaptive-icon.png — transparent foreground (mark only), safe-zone sized
    down(mark).save(os.path.join(HERE, "adaptive-icon.png"))

    # 3) adaptive-bg.png — full-bleed gradient background for Android
    down(grad.convert("RGBA")).convert("RGB").save(os.path.join(HERE, "adaptive-bg.png"))

    # 4) adaptive-monochrome.png — white silhouette for Android themed icons
    down(mark_solid).save(os.path.join(HERE, "adaptive-monochrome.png"))

    # 5) splash-icon.png — rounded gradient badge on transparent (shows on white)
    badge_px = int(BASE * 0.70)
    badge = icon_1024.resize((badge_px, badge_px), Image.LANCZOS)
    badge = rounded(badge, int(badge_px * 0.225))
    splash = Image.new("RGBA", (BASE, BASE), (0, 0, 0, 0))
    off = (BASE - badge_px) // 2
    splash.alpha_composite(badge, (off, off))
    splash.save(os.path.join(HERE, "splash-icon.png"))

    # 6) favicon.png — 48px
    icon_1024.convert("RGB").resize((48, 48), Image.LANCZOS).save(os.path.join(HERE, "favicon.png"))

    print("generated:", ", ".join([
        "icon.png", "adaptive-icon.png", "adaptive-bg.png",
        "adaptive-monochrome.png", "splash-icon.png", "favicon.png"]))


if __name__ == "__main__":
    main()
