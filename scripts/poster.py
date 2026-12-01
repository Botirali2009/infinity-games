"""INFINITY GAMES muqova generatori: 960x600 plakat (markaziy kvadrat xavfsiz zona).

Ishlatish: `from poster import bleed, card` (Pillow kerak). Shrift: Anton.
"""
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont
import sys
W, H = 960, 600
FONT = "/usr/share/fonts/truetype/google-fonts/ofl/anton/Anton-Regular.ttf"

def hexc(h, a=255):
    h = h.lstrip("#"); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)

def cover_fit(im, w, h):
    r = max(w / im.width, h / im.height)
    im = im.resize((int(im.width * r) + 1, int(im.height * r) + 1), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))

def vivid(im, c=1.45, k=1.12, b=1.04):
    im = ImageEnhance.Color(im).enhance(c)
    im = ImageEnhance.Contrast(im).enhance(k)
    return ImageEnhance.Brightness(im).enhance(b)

def gradient(c1, c2):
    g = Image.new("RGBA", (W, H))
    d = ImageDraw.Draw(g)
    a, b = hexc(c1), hexc(c2)
    for i in range(W + H):
        t = i / (W + H)
        col = tuple(int(a[j] + (b[j] - a[j]) * t) for j in range(3)) + (255,)
        d.line([(i, 0), (i - H, H)], fill=col, width=2)
    return g

def glow(base, xy, r, color, alpha):
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(layer).ellipse([xy[0] - r, xy[1] - r, xy[0] + r, xy[1] + r], fill=hexc(color, alpha))
    return Image.alpha_composite(base, layer.filter(ImageFilter.GaussianBlur(r * 0.45)))

def title(base, text, dark, size=118, maxw=600):
    d = ImageDraw.Draw(base)
    f = ImageFont.truetype(FONT, size)
    while d.textlength(text, font=f) > maxw and size > 40:
        size -= 4; f = ImageFont.truetype(FONT, size)
    tw = d.textlength(text, font=f)
    x, y = (W - tw) / 2, H - size * 1.28 - 26
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sh).text((x + 6, y + 10), text, font=f, fill=(0, 0, 0, 170), stroke_width=10, stroke_fill=(0, 0, 0, 170))
    base = Image.alpha_composite(base, sh.filter(ImageFilter.GaussianBlur(8)))
    ImageDraw.Draw(base).text((x, y), text, font=f, fill=(255, 255, 255, 255), stroke_width=9, stroke_fill=hexc(dark))
    return base

def bottom_fade(base, dark, h=0.55, a=225):
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    col = hexc(dark)
    top = int(H * (1 - h))
    for y in range(top, H):
        t = (y - top) / (H - top)
        d.line([(0, y), (W, y)], fill=col[:3] + (int(a * t ** 1.4),))
    return Image.alpha_composite(base, ov)

def bleed(src, box, out, text, dark, light, vivid_k=1.45):
    im = Image.open(src).convert("RGB")
    if box: im = im.crop(box)
    base = vivid(cover_fit(im, W, H), vivid_k).convert("RGBA")
    base = glow(base, (120, 80), 260, light, 70)
    base = bottom_fade(base, dark)
    base = title(base, text, dark)
    base.convert("RGB").save(out, quality=88)

def card(src, box, out, text, c1, c2, dark, rot=-6, cw=520):
    base = gradient(c1, c2)
    base = glow(base, (220, 120), 300, "#ffffff", 55)
    base = glow(base, (820, 520), 280, c2, 90)
    # nuqtali naqsh
    pat = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(pat)
    for yy in range(0, H, 28):
        for xx in range(0, W, 28): d.ellipse([xx, yy, xx + 3, yy + 3], fill=(255, 255, 255, 26))
    base = Image.alpha_composite(base, pat)
    if src:
        im = Image.open(src).convert("RGB")
        if box: im = im.crop(box)
        im = vivid(im, 1.3)
        r = cw / im.width; ch = int(im.height * r)
        if ch > 330: r = 330 / im.height; ch = 330; cw = int(im.width * r)
        im = im.resize((cw, ch), Image.LANCZOS).convert("RGBA")
        m = Image.new("L", im.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, cw - 1, ch - 1], 28, fill=255)
        frame = Image.new("RGBA", (cw + 20, ch + 20), (255, 255, 255, 255))
        fm = Image.new("L", frame.size, 0); ImageDraw.Draw(fm).rounded_rectangle([0, 0, cw + 19, ch + 19], 34, fill=255)
        frame.putalpha(fm); frame.paste(im, (10, 10), m)
        frame = frame.rotate(rot, expand=True, resample=Image.BICUBIC)
        sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        px, py = (W - frame.width) // 2, 34
        shadow = Image.new("RGBA", frame.size, (0, 0, 0, 140)); shadow.putalpha(frame.split()[3].point(lambda v: v * 0.55))
        sh.paste(shadow, (px + 10, py + 22), shadow)
        base = Image.alpha_composite(base, sh.filter(ImageFilter.GaussianBlur(16)))
        base.paste(frame, (px, py), frame)
    base = title(base, text, dark)
    base.convert("RGB").save(out, quality=88)
