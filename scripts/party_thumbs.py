"""Menyudagi mini-o'yin kartochkalari uchun rasmlar: assetlardan yig'iladi.
Chiqish: public/party/thumbs/<id>.jpg (480x300)

Ishlatish:  python3 scripts/party_thumbs.py
"""
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
P = ROOT / "public" / "party"
OUT = P / "thumbs"
W, H = 480, 300


def img(rel: str) -> Image.Image:
    return Image.open(P / rel).convert("RGBA")


def fit(im: Image.Image, h: int | None = None, w: int | None = None) -> Image.Image:
    if h:
        return im.resize((max(1, round(im.width * h / im.height)), h), Image.LANCZOS)
    return im.resize((w, max(1, round(im.height * w / im.width))), Image.LANCZOS)


def cover(rel: str, focus=0.5, vfocus=0.5) -> Image.Image:
    im = img(rel)
    k = max(W / im.width, H / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    x = round((im.width - W) * focus)
    y = round((im.height - H) * vfocus)
    return im.crop((x, y, x + W, y + H))


def tiled(rel: str, size=96) -> Image.Image:
    t = img(rel).resize((size, size), Image.LANCZOS)
    c = Image.new("RGBA", (W, H))
    for y in range(0, H, size):
        for x in range(0, W, size):
            c.alpha_composite(t, (x, y))
    return c


def put(c: Image.Image, im: Image.Image, cx: int, cy: int, rot: float = 0, shadow=True):
    if rot:
        im = im.rotate(rot, expand=True, resample=Image.BICUBIC)
    if shadow:
        sh = Image.new("RGBA", im.size, (0, 0, 0, 0))
        sh.putalpha(im.getchannel("A").point(lambda a: a * 0.35))
        sh = sh.filter(ImageFilter.GaussianBlur(4))
        c.alpha_composite(sh, (cx - im.width // 2 + 4, cy - im.height // 2 + 6))
    c.alpha_composite(im, (cx - im.width // 2, cy - im.height // 2))


def char_top(cid: str, size=70) -> Image.Image:
    return fit(img(f"td/char_{cid}/full.png"), h=size)


def save(c: Image.Image, name: str):
    OUT.mkdir(parents=True, exist_ok=True)
    c.convert("RGB").save(OUT / f"{name}.jpg", quality=86, optimize=True)
    print(name)


def main():
    save(cover("preview/crazy-run.jpg", 0.45, 0.85), "crazy-run")

    c = cover("assets/bg.jpg", 0.3)
    put(c, fit(img("td/football/field.png"), w=520), 240, 285, shadow=False)
    for x in (110, 370):
        put(c, fit(img("assets/spring.png"), h=60), x, 228)
    put(c, fit(img("assets/coin.png"), h=40), 180, 110)
    put(c, fit(img("assets/coin.png"), h=40), 300, 80)
    put(c, fit(img("assets/star.png"), h=48), 240, 140)
    put(c, fit(img("characters/ray/body.png"), h=90), 120, 150)
    put(c, fit(img("characters/blaze/body.png"), h=90), 360, 175)
    save(c, "bounce-arena")

    c = tiled("td/tiles/grass.png")
    put(c, fit(img("td/chicken/arena.png"), h=260), 240, 150)
    for (x, y), pen in zip(((48, 48), (432, 48), (48, 252), (432, 252)), ("yellow", "blue", "red", "green")):
        put(c, fit(img(f"td/chicken/pen_{pen}.png"), h=90), x, y)
    for x, y, r in ((200, 130, 10), (250, 170, -20), (290, 120, 40), (230, 100, -60), (270, 210, 80)):
        put(c, fit(img("td/chicken/chicken.png"), h=52), x, y, r)
    put(c, fit(img("td/chicken/gold.png"), h=56), 300, 175, 20)
    put(c, char_top("bolt", 74), 150, 200, -30)
    put(c, char_top("blaze", 70), 340, 90, 40)
    save(c, "chicken-catch")

    c = tiled("td/tiles/dirt.png")
    for x in range(0, W, 48):
        put(c, fit(img("td/tank/steel.png"), h=48), x + 24, 24, shadow=False)
        put(c, fit(img("td/tank/steel.png"), h=48), x + 24, H - 24, shadow=False)
    for x, y in ((200, 110), (248, 110), (232, 190)):
        put(c, fit(img("td/tank/brick.png"), h=48), x, y)
    put(c, fit(img("td/tank/crate.png"), h=46), 330, 120)
    put(c, fit(img("td/tank/bush.png"), h=60), 120, 240)
    for color, x, y, r in (("blue", 110, 120, -45), ("red", 370, 210, 135)):
        put(c, fit(img(f"td/tank/hull_{color}.png"), h=76), x, y, r)
        put(c, fit(img(f"td/tank/tur_{color}.png"), h=70), x, y, r, shadow=False)
    put(c, fit(img("td/tank/boom.png"), h=110), 290, 200, shadow=False)
    save(c, "tank-battle")

    c = Image.open(ROOT / "scripts/party_src/bg_stadium.png").convert("RGBA")
    k = max(W / c.width, H / c.height)
    c = c.resize((round(c.width * k), round(c.height * k)), Image.LANCZOS)
    c = c.crop(((c.width - W) // 2, 0, (c.width - W) // 2 + W, H))
    put(c, fit(img("td/football/goal.png"), h=150), 380, 200)
    put(c, fit(img("td/football/ball.png"), h=70), 210, 150)
    put(c, fit(img("characters/bolt/body.png"), h=90), 110, 230)
    save(c, "mini-football")

    c = tiled("td/rtiles/grass.png", 150)
    road = fit(img("td/rtiles/straight.png"), h=300).rotate(90, expand=True)
    put(c, road, 240, 150, shadow=False)
    put(c, fit(img("td/rally/finish.png"), w=300).rotate(90, expand=True), 330, 150, shadow=False)
    for color, x, y in (("blue", 200, 120), ("red", 270, 180), ("yellow", 150, 190)):
        put(c, fit(img(f"td/rally/kart_{color}.png"), h=90), x, y, -90)
    put(c, fit(img("td/rally/cone.png"), h=40), 420, 60)
    save(c, "micro-rally")

    c = tiled("td/paint/tile.png", 80)
    for (x, y), col in zip(((40, 40), (120, 40), (40, 120), (360, 180), (440, 180), (440, 260), (360, 260), (200, 260)), ("blue", "blue", "blue", "red", "red", "red", "yellow", "green")):
        put(c, fit(img(f"td/paint/tile_{col}.png"), h=80), x, y, shadow=False)
    put(c, fit(img("td/paint/splat_green.png"), h=90), 300, 90)
    put(c, fit(img("td/paint/roller.png"), h=100), 230, 150, -20)
    save(c, "color-rush")

    for name, item in (("sumo-push", None), ("bomb-tag", "bomb")):
        c = Image.new("RGBA", (W, H), (0, 0, 0, 255))
        sky = cover("assets/bg.jpg", 0.6).filter(ImageFilter.GaussianBlur(3))
        c.alpha_composite(sky)
        put(c, fit(img("td/sumo/arena.png"), h=280), 240, 150)
        put(c, char_top("bolt", 70), 200, 150, 60)
        put(c, char_top("ray", 70), 290, 140, -120)
        put(c, char_top("mint", 64), 250, 220, 160)
        if item:
            put(c, fit(img("td/sumo/bomb.png"), h=80), 300, 110, 15)
        save(c, name)


def extra():
    from PIL import ImageDraw

    # FLOOR FALL: osmon ustida plitkalar, ba'zilari tushgan
    c = cover("assets/bg.jpg", 0.4).filter(ImageFilter.GaussianBlur(2))
    import random

    random.seed(3)
    for r in range(4):
        for col in range(7):
            if random.random() < 0.22:
                continue
            key = "td/paint/tile_red.png" if random.random() < 0.15 else ("td/paint/tile.png" if (r + col) % 2 else "td/paint/tile_blue.png")
            put(c, fit(img(key), h=62), 50 + col * 64, 60 + r * 64, shadow=False)
    put(c, char_top("bolt", 70), 180, 120, -20)
    put(c, char_top("ray", 66), 340, 190, 150)
    save(c, "floor-fall")

    # METEOR RAIN: qum, qizil doiralar, bomba va portlash
    c = tiled("td/tiles/sand.png")
    ov = Image.new("RGBA", (W, H))
    d = ImageDraw.Draw(ov)
    for x, y in ((150, 110), (330, 200)):
        d.ellipse([x - 55, y - 55, x + 55, y + 55], outline=(255, 59, 59, 255), width=5, fill=(255, 59, 59, 60))
    c.alpha_composite(ov)
    put(c, fit(img("td/sumo/bomb.png"), h=70), 150, 80)
    put(c, fit(img("td/tank/boom.png"), h=150), 330, 190, shadow=False)
    put(c, char_top("blaze", 66), 240, 150, 30)
    put(c, char_top("mint", 62), 90, 230, -40)
    save(c, "meteor-rain")

    # SNAKE ARENA: o't, ilon (doiralar) va tangalar
    c = tiled("td/tiles/grass.png")
    d = ImageDraw.Draw(c)
    import math

    for k, (col, ox, oy, ph) in enumerate((((23, 105, 255), 60, 200, 0.0), ((240, 68, 82), 120, 80, 2.0))):
        pts = [(ox + i * 16, oy + math.sin(i / 3 + ph) * 26) for i in range(18)]
        for x, y in reversed(pts):
            d.ellipse([x - 13, y - 9, x + 13, y + 17], fill=(0, 0, 0, 50))
            d.ellipse([x - 13, y - 13, x + 13, y + 13], fill=col + (255,))
        hx, hy = pts[-1]
        head = fit(img(f"td/char_{'bolt' if k == 0 else 'ray'}/body.png"), h=40).rotate(-90, expand=True)
        put(c, head, int(hx) + 8, int(hy), shadow=False)
    for x, y in ((380, 70), (420, 230), (250, 260), (90, 60)):
        put(c, fit(img("assets/coin.png"), h=30), x, y)
    save(c, "snake-arena")

    # LAVA RISE: osmon, platformalar, lava
    c = cover("assets/bg.jpg", 0.7)
    for x, y, k in ((120, 230, "plank"), (300, 170, "metal"), (160, 100, "plank"), (380, 60, "metal")):
        put(c, fit(img(f"assets/{k}.png"), w=150), x, y)
    lava = Image.new("RGBA", (W, 90), (215, 38, 30, 255))
    d = ImageDraw.Draw(lava)
    for x in range(0, W, 40):
        d.ellipse([x - 10, -18, x + 40, 22], fill=(255, 122, 26, 255))
    c.alpha_composite(lava, (0, H - 70))
    put(c, fit(img("characters/blaze/body.png"), h=74), 300, 120)
    put(c, fit(img("characters/bolt/body.png"), h=74), 130, 190)
    save(c, "lava-rise")

    # SNOW BRAWL: qorli maydon, qutilar, qor to'plari
    c = tiled("td/tiles/sand.png")
    white = Image.new("RGBA", (W, H), (236, 246, 255, 215))
    c.alpha_composite(white)
    for x, y in ((240, 110), (240, 190)):
        put(c, fit(img("td/tank/crate.png"), h=62), x, y)
    put(c, char_top("bolt", 70), 110, 150, 90)
    put(c, char_top("mint", 70), 380, 150, -90)
    d = ImageDraw.Draw(c)
    for x, y in ((170, 145), (320, 120), (345, 200)):
        d.ellipse([x - 11, y - 11, x + 11, y + 11], fill=(255, 255, 255, 255), outline=(188, 216, 240, 255), width=3)
    save(c, "snow-brawl")

    # LASER TRAP: orolcha, markazdan pushti nurlar
    import math as _m

    c = cover("assets/bg.jpg", 0.4).filter(ImageFilter.GaussianBlur(3))
    put(c, fit(img("td/sumo/arena.png"), h=H - 20), W // 2, H // 2, shadow=False)
    ov = Image.new("RGBA", (W, H))
    d = ImageDraw.Draw(ov)
    cx, cy = W // 2, H // 2
    for a in (0.5, 0.5 + _m.pi):
        x2, y2 = cx + _m.cos(a) * 150, cy + _m.sin(a) * 120
        d.line([cx, cy, x2, y2], fill=(255, 45, 111, 70), width=26)
        d.line([cx, cy, x2, y2], fill=(255, 79, 163, 170), width=12)
        d.line([cx, cy, x2, y2], fill=(255, 255, 255, 255), width=4)
    d.ellipse([cx - 20, cy - 20, cx + 20, cy + 20], fill=(61, 34, 128, 255), outline=(255, 79, 163, 255), width=5)
    c.alpha_composite(ov)
    put(c, char_top("ray", 60), cx - 110, cy + 20, 100)
    put(c, char_top("mint", 60), cx + 90, cy - 60, -80)
    save(c, "laser-trap")

    # GOLD RUSH: o't, tangalar, yulduz, mina
    random.seed(7)
    c = tiled("td/tiles/grass.png")
    for _ in range(11):
        put(c, fit(img("assets/coin.png"), h=30), random.randint(40, W - 40), random.randint(40, H - 40))
    put(c, fit(img("assets/star.png"), h=54), 250, 110)
    ov = Image.new("RGBA", (W, H))
    ImageDraw.Draw(ov).ellipse([330, 170, 450, 290], outline=(255, 59, 59, 255), width=4, fill=(255, 59, 59, 50))
    c.alpha_composite(ov)
    put(c, fit(img("td/tank/mine.png"), h=44), 390, 230)
    put(c, char_top("bolt", 66), 150, 170, 40)
    put(c, char_top("blaze", 62), 320, 90, -60)
    save(c, "gold-rush")

    # HOT FLOOR: rangli plitkalar, ba'zilari tushgan
    c = cover("assets/bg.jpg", 0.4).filter(ImageFilter.GaussianBlur(3))
    cols = ["blue", "red", "yellow", "green"]
    random.seed(11)
    for r in range(4):
        for col in range(7):
            k = random.choice(cols)
            if k != "yellow" and random.random() < 0.35:
                continue
            put(c, fit(img(f"td/paint/tile_{k}.png"), h=62), 50 + col * 64, 50 + r * 66, shadow=False)
    put(c, char_top("mint", 64), 180, 120, 20)
    put(c, char_top("ray", 60), 340, 190, -140)
    save(c, "hot-floor")

    # ZOMBIE CHASE: tuproq, qutilar, yashil zombi
    c = tiled("td/tiles/dirt.png")
    for x, y in ((150, 90), (330, 210), (240, 150)):
        put(c, fit(img("td/tank/crate.png"), h=60), x, y)
    z = char_top("ray", 70)
    zr, zg, zb, za = z.split()
    from PIL import ImageOps

    gray = ImageOps.grayscale(Image.merge("RGB", (zr, zg, zb)))
    z = Image.merge("RGBA", (gray.point(lambda v: int(v * 0.55)), gray.point(lambda v: min(255, int(v * 1.05 + 40))), gray.point(lambda v: int(v * 0.45)), za))
    put(c, z, 110, 220, -30)
    put(c, char_top("bolt", 66), 390, 90, 150)
    put(c, char_top("mint", 64), 400, 230, 100)
    save(c, "zombie-chase")

    # AIR HOCKEY: stol, shayba
    c = Image.new("RGBA", (W, H), (42, 27, 90, 255))
    d = ImageDraw.Draw(c)
    d.rounded_rectangle([18, 18, W - 18, H - 18], 24, fill=(233, 243, 255, 255))
    d.line([W // 2, 18, W // 2, H - 18], fill=(155, 92, 255, 255), width=5)
    d.ellipse([W // 2 - 50, H // 2 - 50, W // 2 + 50, H // 2 + 50], outline=(155, 92, 255, 255), width=5)
    d.rectangle([4, H // 2 - 60, 18, H // 2 + 60], fill=(23, 105, 255, 255))
    d.rectangle([W - 18, H // 2 - 60, W - 4, H // 2 + 60], fill=(240, 68, 82, 255))
    d.ellipse([280, 120, 320, 160], fill=(26, 16, 51, 255))
    d.ellipse([285, 125, 315, 155], fill=(255, 79, 163, 255))
    put(c, char_top("bolt", 70), 150, 150, 90)
    put(c, char_top("ray", 70), 380, 170, -90)
    save(c, "air-hockey")

    # TREASURE HUNT: qum, sandiqlar, tangalar
    c = tiled("td/tiles/sand.png")
    for x, y in ((100, 90), (240, 90), (380, 90), (100, 220), (380, 220)):
        put(c, fit(img("assets/crate.png"), h=58), x, y)
    put(c, fit(img("assets/star.png"), h=50), 240, 200)
    for dx in (-40, 40):
        put(c, fit(img("assets/coin.png"), h=28), 240 + dx, 230)
    put(c, char_top("blaze", 62), 170, 160, 20)
    put(c, char_top("mint", 60), 320, 160, -20)
    save(c, "treasure-hunt")

    # SHRINKING ARENA: orolcha, qizil kichrayuvchi doira
    c = cover("assets/bg.jpg", 0.4).filter(ImageFilter.GaussianBlur(3))
    put(c, fit(img("td/sumo/arena.png"), h=H - 20), W // 2, H // 2, shadow=False)
    ov = Image.new("RGBA", (W, H))
    d = ImageDraw.Draw(ov)
    d.rectangle([0, 0, W, H], fill=(18, 6, 31, 150))
    d.ellipse([W // 2 - 95, H // 2 - 85, W // 2 + 95, H // 2 + 85], fill=(0, 0, 0, 0))
    c.alpha_composite(ov)
    inner = cover("assets/bg.jpg", 0.4).filter(ImageFilter.GaussianBlur(3))
    put(inner, fit(img("td/sumo/arena.png"), h=H - 20), W // 2, H // 2, shadow=False)
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).ellipse([W // 2 - 95, H // 2 - 85, W // 2 + 95, H // 2 + 85], fill=255)
    c.paste(inner, (0, 0), mask)
    ImageDraw.Draw(c).ellipse([W // 2 - 95, H // 2 - 85, W // 2 + 95, H // 2 + 85], outline=(255, 59, 59, 255), width=5)
    put(c, char_top("blaze", 56), W // 2 - 40, H // 2, 0)
    put(c, char_top("ray", 56), W // 2 + 40, H // 2 - 10, 180)
    save(c, "shrinking-arena")

    # FALLING BLOCKS: osmon, yer, taxlangan qutilar, tushayotgan quti
    c = cover("assets/bg.jpg", 0.5)
    ground = fit(img("assets/ground_m.png"), h=50)
    for x in range(0, W, ground.width):
        c.alpha_composite(ground, (x, H - 50))
    for col, h in ((1, 2), (2, 1), (5, 3), (6, 1)):
        for k in range(h):
            put(c, fit(img("assets/crate.png" if k % 2 == 0 else "assets/metal.png"), h=44).resize((44, 44)), col * 46 + 60, H - 72 - k * 44, shadow=False)
    ImageDraw.Draw(c).rectangle([180, 140, 224, 184], outline=(255, 59, 59, 255), width=4)
    put(c, fit(img("assets/crate.png"), h=44).resize((44, 44)), 202, 60)
    put(c, fit(img("characters/bolt/body.png"), h=64), 202, H - 88)
    put(c, fit(img("characters/mint/body.png"), h=64), 410, H - 88)
    save(c, "falling-blocks")

    # PIRATE ISLAND: suv, 2 orol, to'plar, o'q
    c = tiled("pirate/water.jpg", 160)
    for (x, y, col, rot) in ((120, 200, "blue", -40), (360, 100, "red", 140)):
        put(c, fit(img("pirate/island.png"), h=170), x, y)
        put(c, fit(img(f"pirate/cannon_{col}.png"), h=70), x, y, rot)
    put(c, fit(img("pirate/cannonball.png"), h=22), 245, 150)
    put(c, fit(img("pirate/splash.png"), h=60), 420, 240, shadow=False)
    save(c, "pirate-island")

    # FISHING: ko'l paneli, baliqlar, qarmoq
    c = cover("fishing/lake_bg.jpg")
    put(c, fit(img("fishing/fish_gold.png"), h=70), 330, 220)
    put(c, fit(img("fishing/fish_green.png"), h=56), 140, 245)
    put(c, fit(img("fishing/fish_blue.png"), h=34), 400, 160)
    put(c, fit(img("fishing/rod.png"), h=110), 120, 80)
    put(c, fit(img("lobby/mint.png"), h=80), 60, 90)
    save(c, "fishing")

    # BALLOON POP: o't, sharlar, bomba
    c = tiled("td/tiles/grass.png")
    random.seed(5)
    for col, x, y in (("blue", 80, 120), ("red", 190, 80), ("yellow", 300, 140), ("green", 410, 90), ("purple", 140, 220), ("gold", 360, 230)):
        put(c, fit(img(f"balloon/balloon_{col}.png"), h=96), x, y, random.randint(-12, 12))
    put(c, fit(img("balloon/bomb.png"), h=80), 250, 230)
    put(c, char_top("ray", 60), 240, 150, 30)
    save(c, "balloon-pop")

    # WHACK-A-MOLE
    c = tiled("td/tiles/grass.png")
    put(c, fit(img("mole/hole.png"), h=80), 90, 210)
    put(c, fit(img("mole/mole.png"), h=110), 240, 190)
    put(c, fit(img("mole/mole_gold.png"), h=100), 400, 210)
    put(c, fit(img("mole/bomb.png"), h=90), 110, 90)
    put(c, fit(img("mole/hammer.png"), h=120), 340, 80, -20)
    save(c, "whack-a-mole")

    # ROCKET RUSH
    c = tiled("rocket/space.jpg", 300)
    put(c, fit(img("rocket/asteroid_big.png"), h=100), 360, 80)
    put(c, fit(img("rocket/asteroid_mid.png"), h=60), 110, 70)
    put(c, fit(img("rocket/star.png"), h=40), 250, 110)
    for col, x, y in (("blue", 140, 210), ("red", 250, 230), ("green", 360, 220)):
        put(c, fit(img(f"rocket/rocket_{col}.png"), h=90), x, y)
    save(c, "rocket-rush")

    # BASKETBALL
    c = cover("basketball/arena_bg.jpg")
    put(c, fit(img("basketball/hoop.png"), h=230), 380, 160)
    put(c, fit(img("basketball/ball.png"), h=46), 300, 70)
    put(c, fit(img("lobby/bolt.png"), h=90), 140, 220)
    put(c, fit(img("lobby/ray.png"), h=90), 240, 225)
    save(c, "basketball")


if __name__ == "__main__":
    main()
    extra()
