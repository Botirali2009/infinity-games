"""Yangi o'yinlar uchun asset sheetlarini kesish (Pirate Island, Fishing, Balloon Pop, Basketball, Rocket Race, Whack-a-Mole).

Manba: scripts/party_src/sheets/<nom>.png (shaffof fonli, 2172x724).
Natija: public/party/<o'yin>/<narsa>.png va fonlar uchun .jpg.

Ishlatish: python3 scripts/party_new_assets.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "scripts/party_src/sheets"
OUT = ROOT / "public/party"

# (nom, quti x0, y0, x1, y1) — quti ichidagi eng katta narsa olinadi
ITEMS = {
    "pirate": [
        ("island", 40, 20, 612, 565),
        ("cannon_blue", 660, 0, 955, 340),
        ("cannon_red", 1035, 0, 1328, 340),
        ("cannon_yellow", 1408, 0, 1702, 340),
        ("cannon_green", 1783, 0, 2078, 340),
        ("cannonball", 688, 445, 898, 662),
        ("splash", 1020, 365, 1405, 692),
    ],
    "fishing": [
        ("dock", 10, 0, 598, 348),
        ("rod", 594, 20, 928, 312),
        ("fish_blue", 952, 100, 1132, 250),
        ("fish_orange", 1128, 70, 1362, 262),
        ("fish_green", 1360, 38, 1656, 284),
        ("fish_gold", 1645, 0, 1978, 306),
        ("fish_pink", 1978, 108, 2132, 236),
        ("boot", 16, 418, 276, 682),
        ("bubbles", 314, 418, 540, 668),
    ],
    "balloon": [
        ("balloon_blue", 120, 0, 404, 368),
        ("balloon_red", 452, 0, 736, 368),
        ("balloon_yellow", 780, 0, 1064, 368),
        ("balloon_green", 1108, 0, 1392, 368),
        ("balloon_purple", 1436, 0, 1722, 368),
        ("balloon_gold", 1764, 0, 2054, 368),
        ("pop", 692, 366, 1048, 686),
        ("bomb", 1114, 340, 1458, 724),
    ],
    "basketball": [
        ("ball", 534, 58, 796, 326),
    ],
    "rocket": [
        ("rocket_blue", 130, 0, 408, 390),
        ("rocket_red", 498, 0, 778, 390),
        ("rocket_yellow", 868, 0, 1146, 390),
        ("rocket_green", 1236, 0, 1514, 390),
        ("asteroid_big", 106, 374, 484, 724),
        ("asteroid_mid", 542, 418, 808, 690),
        ("asteroid_small", 874, 466, 1070, 656),
        ("star", 1168, 416, 1452, 690),
    ],
    "mole": [
        ("hole", 24, 260, 442, 578),
        ("mole", 448, 185, 862, 582),
        ("mole_gold", 856, 168, 1288, 586),
        ("bomb", 1294, 132, 1708, 578),
        ("hammer", 1728, 88, 2156, 616),
    ],
}

# Bo'laklardan iborat effektlar: quti ichidagi hammasi olinadi
SCATTERED = {"pop", "splash", "bubbles"}

# Fonlar va plitkalar: to'rtburchak qilib kesiladi (yumaloq burchaklar ichkariga qisqartiriladi)
BACKGROUNDS = {
    "pirate": [("water", 1581, 357, 1934, 708, 8, True)],
    "fishing": [("lake_bg", 562, 328, 2159, 711, 22, False)],
    "basketball": [("floor", 845, 100, 2115, 285, 6, False), ("arena_bg", 285, 375, 2160, 695, 24, False)],
    "rocket": [("space", 1579, 84, 2132, 636, 30, True)],
}


def clean_alpha(img: Image.Image) -> np.ndarray:
    """Fondagi xira shovqinni olib tashlaydi, deyarli to'liq ko'rinadigan piksellarni to'liq qiladi."""
    a = np.array(img.convert("RGBA"))
    al = a[..., 3].astype(np.int32)
    al[al < 28] = 0
    al[al > 236] = 255
    a[..., 3] = al.astype(np.uint8)
    return a


def largest_object(region: np.ndarray, keep_fragments: bool = True) -> np.ndarray:
    """Quti ichidagi asosiy narsani qoldiradi (yonidagi qo'shnining bo'laklari olib tashlanadi)."""
    from scipy import ndimage as nd

    mask = region[..., 3] > 0
    # yaqin bo'laklar (uchqun, tomchi) bitta narsa hisoblanadi
    grown = nd.binary_dilation(mask, iterations=10 if keep_fragments else 2)
    lab, n = nd.label(grown)
    if n == 0:
        return region
    sizes = nd.sum(mask, lab, range(1, n + 1))
    keep = lab == (int(np.argmax(sizes)) + 1)
    out = region.copy()
    out[..., 3] = np.where(keep, out[..., 3], 0)
    return out


def trim(a: np.ndarray, pad: int = 2) -> Image.Image:
    ys, xs = np.nonzero(a[..., 3])
    y0, y1 = max(0, ys.min() - pad), min(a.shape[0], ys.max() + 1 + pad)
    x0, x1 = max(0, xs.min() - pad), min(a.shape[1], xs.max() + 1 + pad)
    return Image.fromarray(a[y0:y1, x0:x1])


def seamless(img: Image.Image, size: int = 512) -> Image.Image:
    """Choksiz plitka: rasm yarmiga surilgan nusxasi bilan aralashtiriladi.
    Chetlarda surilgan nusxa (u yerda uzluksiz), markazda asl rasm ko'rinadi."""
    img = img.resize((size, size), Image.LANCZOS)
    a = np.asarray(img).astype(np.float32)
    rolled = np.roll(np.roll(a, size // 2, axis=0), size // 2, axis=1)
    t = np.linspace(-1, 1, size)
    edge = np.clip((1 - np.abs(t)) * 3, 0, 1)  # chetda 0, markazga yaqin 1
    w = np.minimum.outer(edge, edge)[..., None]
    out = a * w + rolled * (1 - w)
    return Image.fromarray(out.clip(0, 255).astype(np.uint8))


def opaque_box(crop: Image.Image, inset: int):
    """Faqat to'liq ko'rinadigan qismni oladi (shaffof chetlar qolmasin)."""
    al = np.asarray(crop.split()[3])
    ys, xs = np.nonzero(al > 250)
    return crop.crop((xs.min() + inset, ys.min() + inset, xs.max() + 1 - inset, ys.max() + 1 - inset))


def main():
    made = []
    for sheet, items in ITEMS.items():
        src = Image.open(SRC / f"{sheet}.png")
        a = clean_alpha(src)
        out_dir = OUT / sheet
        out_dir.mkdir(parents=True, exist_ok=True)
        for name, x0, y0, x1, y1 in items:
            region = a[y0:y1, x0:x1] if name in SCATTERED else largest_object(a[y0:y1, x0:x1])
            im = trim(region)
            im.save(out_dir / f"{name}.png", optimize=True)
            made.append((f"{sheet}/{name}.png", im.size))

    # Basketbol halqasi arena foniga tegib turadi: arena hududini kesib tashlab olamiz
    a = clean_alpha(Image.open(SRC / "basketball.png"))
    hoop = a[0:712, 0:480].copy()
    hoop[372:, 280:, 3] = 0
    im = trim(largest_object(hoop))
    im.save(OUT / "basketball/hoop.png", optimize=True)
    made.append(("basketball/hoop.png", im.size))

    for sheet, bgs in BACKGROUNDS.items():
        src = Image.open(SRC / f"{sheet}.png").convert("RGBA")
        for name, x0, y0, x1, y1, inset, tile in bgs:
            crop = opaque_box(src.crop((x0, y0, x1, y1)), inset)
            # yarim shaffof chetlar qolmasligi uchun qora fon ustiga
            flat = Image.new("RGB", crop.size, (10, 14, 24))
            flat.paste(crop, mask=crop.split()[3])
            if tile:
                flat = seamless(flat)
            flat.save(OUT / sheet / f"{name}.jpg", quality=88, optimize=True)
            made.append((f"{sheet}/{name}.jpg", flat.size))

    for path, size in made:
        print(f"{path:32s} {size[0]}x{size[1]}")


if __name__ == "__main__":
    main()
