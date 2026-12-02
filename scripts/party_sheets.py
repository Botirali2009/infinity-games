"""Tepadan ko'rinadigan o'yinlar va boshqa mini-o'yinlar uchun asset varaqlarini kesadi.

Har varaqda elementlar avtomatik topiladi (alfa kanal bo'yicha bog'langan bo'laklar), keyin
berilgan taxminiy chap-yuqori nuqtaga eng yaqin bo'lakka nom beriladi.
Chiqish: public/party/td/<varaq>/<nom>.png

Ishlatish:  python3 scripts/party_sheets.py
"""
import colorsys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "scripts" / "party_src"
OUT = ROOT / "public" / "party" / "td"

# varaq: (fayl, fon alfasi, kengaytirish, [(nom, x0, y0), ...])
SHEETS = {
    "chicken": ("chicken_top_sheet.png", 70, 4, [
        ("arena", 3, 11), ("chicken", 664, 21), ("foot", 1044, 163), ("gold", 1319, 22), ("tree", 1721, 18),
        ("pen_blue", 610, 397), ("pen_red", 829, 397), ("pen_yellow", 1052, 397), ("pen_green", 1276, 397),
        ("log", 1503, 412), ("hay", 1740, 420), ("feathers", 1950, 420),
    ]),
    "char_bolt": ("bolt_top.png", 0, 6, [("body", 72, 94), ("glove", 668, 216), ("shoe", 1038, 204), ("full", 1414, 52)]),
    "char_ray": ("ray_top.png", 0, 6, [("body", 60, 110), ("glove", 700, 240), ("shoe", 1080, 200), ("full", 1450, 90)]),
    "char_blaze": ("blaze_top.png", 0, 6, [("body", 40, 70), ("glove", 700, 240), ("shoe", 1080, 200), ("full", 1450, 40)]),
    "char_mint": ("mint_top.png", 0, 6, [("body", 90, 70), ("glove", 700, 240), ("shoe", 1080, 200), ("full", 1450, 40)]),
    "tank": ("tank_sheet.png", 142, 10, [
        ("hull_blue", 50, 51), ("hull_red", 292, 51), ("hull_yellow", 529, 51), ("hull_green", 767, 51),
        ("tur_blue", 53, 341), ("tur_red", 261, 341), ("tur_yellow", 471, 341), ("tur_green", 679, 341),
        ("shell", 1038, 124), ("flash", 1206, 72), ("boom", 1395, 16),
        ("scorch", 879, 376), ("crate", 1112, 382), ("brick", 1315, 382), ("steel", 1534, 381),
        ("bush", 62, 601), ("mine", 379, 622), ("p_shield", 639, 613), ("p_speed", 905, 611), ("p_triple", 1172, 612), ("p_heart", 1439, 613),
    ]),
    "tiles": ("tank_tiles.png", 0, 6, [("grass", 14, 95), ("dirt", 555, 96), ("sand", 1094, 96), ("concrete", 1635, 94)]),
    "paint": ("paint_sheet.png", 0, 3, [
        ("tile", 24, 84), ("tile_blue", 375, 82), ("tile_red", 720, 82), ("tile_yellow", 1065, 82), ("tile_green", 1410, 82),
        ("splat_blue", 21, 484), ("splat_red", 300, 484), ("splat_yellow", 581, 488), ("splat_green", 837, 486),
        ("bucket", 1121, 470), ("roller", 1442, 480),
    ]),
    "sumo": ("sumo_top_sheet.png", 0, 6, [("arena", 194, 0), ("bomb", 1244, 177)]),
    "football": ("football_sheet.png", 0, 6, [("crowd", 51, 665), ("field", 56, 451), ("ball", 406, 86), ("goal", 835, 4)]),
    "rally": ("rally_sheet.png", 0, 6, [
        ("tires", 39, 460), ("finish", 54, 753), ("kart_blue", 83, 15), ("cone", 312, 486), ("kart_red", 507, 15),
        ("boost", 563, 474), ("oil", 883, 504), ("kart_yellow", 928, 15), ("bush", 1233, 485), ("kart_green", 1352, 16), ("crate", 1513, 479),
    ]),
    "rtiles": ("rally_tiles.png", 0, 6, [("straight", 32, 109), ("curve", 568, 108), ("grass", 1103, 108), ("sand", 1641, 108)]),
}

TS = ROOT / "src" / "games" / "infinity-party" / "config" / "td-rig.generated.ts"


def load(path: Path, bg_alpha: int) -> np.ndarray:
    a = np.array(Image.open(path).convert("RGBA")).astype(float)
    alpha = a[..., 3]
    if bg_alpha > 0:
        # yarim shaffof oq fon: alfani qayta masshtablaymiz va oqqa yaqin fonni o'chiramiz
        alpha = np.clip((alpha - bg_alpha - 20) / (255 - bg_alpha - 20), 0, 1) * 255
    a[..., 3] = alpha
    return a


def extract(name: str, file: str, bg_alpha: int, dil: int, items):
    arr = load(SRC / file, bg_alpha)
    mask = arr[..., 3] > 128
    lab, _ = ndimage.label(ndimage.binary_dilation(mask, iterations=dil))
    boxes = []
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        if sl is None:
            continue
        area = (mask[sl] & (lab[sl] == i)).sum()
        if area > 1200:
            boxes.append((sl[1].start, sl[0].start, i, sl))
    out = OUT / name
    out.mkdir(parents=True, exist_ok=True)
    used = set()
    for item, x0, y0 in items:
        best = min((b for b in boxes if b[2] not in used), key=lambda b: (b[0] - x0) ** 2 + (b[1] - y0) ** 2)
        used.add(best[2])
        sl = best[3]
        piece = arr[sl].copy()
        piece[..., 3] = np.where(lab[sl] == best[2], piece[..., 3], 0)
        Image.fromarray(piece.round().astype(np.uint8), "RGBA").save(out / f"{item}.png", optimize=True)
        print(f"{name}/{item}", piece.shape[1], piece.shape[0])


def recolor(src: Path, dst: Path, target: str):
    a = np.array(Image.open(src).convert("RGBA")).astype(float) / 255
    rgb = a[..., :3]
    mx, mn = rgb.max(-1), rgb.min(-1)
    d = mx - mn
    s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    dd = np.maximum(d, 1e-6)
    h = np.where(mx == r, (g - b) / dd, np.where(mx == g, 2 + (b - r) / dd, 4 + (r - g) / dd)) * 60 % 360
    m = (h > 195) & (h < 255) & (s > 0.35) & (a[..., 3] > 0.05)
    th, ts, tv = colorsys.rgb_to_hsv(*(int(target[i : i + 2], 16) / 255 for i in (1, 3, 5)))
    v = mx[m]
    vref = np.percentile(v, 70) if v.size else 1
    nv = np.clip(v / vref * tv, 0, 1)
    ns = np.clip(s[m] / max(np.percentile(s[m], 50), 1e-6) * ts, 0, 1) if v.size else v
    out = np.array([colorsys.hsv_to_rgb(th, si, vi) for si, vi in zip(ns, nv)])
    if out.size:
        rgb[m] = out
    Image.fromarray((a * 255).round().astype(np.uint8), "RGBA").save(dst, optimize=True)


def main():
    for name, (file, bga, dil, items) in SHEETS.items():
        extract(name, file, bga, dil, items)
    # plitkalar: to'lqinsimon chetini kesib, choksiz kvadrat qoldiramiz
    for t in ("grass", "dirt", "sand", "concrete"):
        p = OUT / "tiles" / f"{t}.png"
        im = Image.open(p)
        w, h = im.size
        im.crop((int(w * 0.08), int(h * 0.08), int(w * 0.92), int(h * 0.92))).resize((256, 256), Image.LANCZOS).save(p, optimize=True)
    # personajlar: shar markazi va radiusi (pastki yoy bo'yicha) — aksessuarlar o'lchamni buzmasligi uchun
    import json
    import sys

    sys.path.insert(0, str(Path(__file__).parent))
    from party_slice import HUES, fit_sphere

    metrics = {}
    for cid in ("bolt", "ray", "blaze", "mint"):
        b = np.array(Image.open(OUT / f"char_{cid}" / "body.png").convert("RGBA"))
        # tepadan ko'rinishda sariqning soyasi to'q sariqqa yaqin: oraliq kengroq
        hue = (28, 62) if cid == "blaze" else HUES[cid]
        cx, cy, r = fit_sphere(b, hue)
        metrics[cid] = {"w": b.shape[1], "h": b.shape[0], "cx": round(cx, 1), "cy": round(cy, 1), "r": round(r, 1)}
        print(cid, metrics[cid])
    TS.write_text(
        "// scripts/party_sheets.py tomonidan yaratilgan. Qo'lda o'zgartirmang.\n"
        "// Tepadan ko'rinadigan tana: rasm o'lchami va shar markazi/radiusi (piksel).\n"
        f"export const TD_RIG = {json.dumps(metrics, indent=2)} as const;\n"
    )
    print("ok")


if __name__ == "__main__":
    main()
