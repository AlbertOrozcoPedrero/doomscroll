"""Generate app icon + splash. Run: python3 scripts/make_icons.py"""
from PIL import Image, ImageDraw, ImageFilter

S = 1024


def gradient(size, c1, c2):
    w, h = size
    img = Image.new("RGB", size)
    px = img.load()
    for y in range(h):
        for x in range(w):
            t = (x + y) / (w + h)
            px[x, y] = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
    return img


def draw_mark(img, scale=1.0, cx=S // 2, cy=S // 2):
    """Phone with stacked feed cards, a heart, and a swipe arrow."""
    d = ImageDraw.Draw(img, "RGBA")
    pw, ph = int(440 * scale), int(720 * scale)
    x0, y0 = cx - pw // 2, cy - ph // 2
    # shadow
    sh = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle(
        [x0 + 18, y0 + 30, x0 + pw + 18, y0 + ph + 30], radius=int(70 * scale), fill=(0, 0, 0, 110)
    )
    img.paste(sh.filter(ImageFilter.GaussianBlur(24 * scale)), (0, 0), sh.filter(ImageFilter.GaussianBlur(24 * scale)))
    d = ImageDraw.Draw(img, "RGBA")
    d.rounded_rectangle([x0, y0, x0 + pw, y0 + ph], radius=int(70 * scale), fill=(14, 14, 22, 255))
    m = int(26 * scale)
    sx0, sy0, sx1, sy1 = x0 + m, y0 + m, x0 + pw - m, y0 + ph - m
    d.rounded_rectangle([sx0, sy0, sx1, sy1], radius=int(48 * scale), fill=(36, 30, 60, 255))
    # feed cards
    card_h = int(190 * scale)
    gap = int(22 * scale)
    colors = [(255, 210, 63), (255, 61, 127), (124, 92, 255)]
    y = sy0 + int(40 * scale)
    for i, c in enumerate(colors):
        alpha = 255 if i == 1 else 120
        d.rounded_rectangle(
            [sx0 + int(28 * scale), y, sx1 - int(28 * scale), y + card_h],
            radius=int(28 * scale),
            fill=c + (alpha,),
        )
        y += card_h + gap
    # heart on middle card
    hy = sy0 + int(40 * scale) + card_h + gap + card_h // 2
    hx = cx
    r = int(42 * scale)
    d.ellipse([hx - 2 * r + 14, hy - r - 10, hx + 14, hy + r - 10], fill=(255, 255, 255, 255))
    d.ellipse([hx - 14, hy - r - 10, hx + 2 * r - 14, hy + r - 10], fill=(255, 255, 255, 255))
    d.polygon([(hx - 2 * r + 16, hy + 2), (hx + 2 * r - 16, hy + 2), (hx, hy + int(2.1 * r))], fill=(255, 255, 255, 255))
    # swipe-up arrow on the right of the phone
    ax = x0 + pw + int(70 * scale)
    d.line([(ax, cy + int(220 * scale)), (ax, cy - int(200 * scale))], fill=(255, 255, 255, 255), width=int(30 * scale))
    d.polygon(
        [(ax - int(55 * scale), cy - int(170 * scale)), (ax + int(55 * scale), cy - int(170 * scale)), (ax, cy - int(260 * scale))],
        fill=(255, 255, 255, 255),
    )


icon = gradient((S, S), (255, 61, 127), (124, 92, 255))
draw_mark(icon, 1.0, cx=S // 2 - 50)
icon.convert("RGB").save("assets/icon.png")  # iOS: no alpha channel

splash = Image.new("RGBA", (S, S), (0, 0, 0, 0))
splash_bg = gradient((S, S), (255, 61, 127), (124, 92, 255)).convert("RGBA")
mask = Image.new("L", (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([112, 112, S - 112, S - 112], radius=180, fill=255)
splash.paste(splash_bg.resize((S, S)), (0, 0), mask)
tmp = Image.new("RGBA", (S, S), (0, 0, 0, 0))
draw_mark(tmp, 0.72, cx=S // 2 - 36)
splash = Image.alpha_composite(splash, tmp)
splash.save("assets/splash-icon.png")

fav = icon.resize((48, 48), Image.LANCZOS)
fav.save("assets/favicon.png")

# Android adaptive icon layers (kept so `eas build -p android` works later)
fg = Image.new("RGBA", (S, S), (0, 0, 0, 0))
draw_mark(fg, 0.62, cx=S // 2 - 30)
fg.save("assets/android-icon-foreground.png")
gradient((S, S), (255, 61, 127), (124, 92, 255)).save("assets/android-icon-background.png")
mono = Image.new("RGBA", (S, S), (0, 0, 0, 0))
draw_mark(mono, 0.62, cx=S // 2 - 30)
r, g, b, a = mono.split()
Image.merge("RGBA", (Image.new("L", (S, S), 255),) * 3 + (a,)).save("assets/android-icon-monochrome.png")
print("icons written")
