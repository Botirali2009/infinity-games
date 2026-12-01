"""Crazy Run asset varag'idan (scripts/party_src/assets_sheet.png) alohida elementlarni kesib oladi.

Varaq to'q ko'k fonda, shuning uchun har bir bo'lakda fon chetidan flood-fill bilan olib tashlanadi.
Chiqish: public/party/assets/<nom>.png, fon panoramasi: public/party/assets/bg.jpg

Ishlatish:  python3 scripts/party_assets.py
"""
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SHEET = ROOT / "scripts" / "party_src" / "assets_sheet.png"
BG = ROOT / "scripts" / "party_src" / "background.png"
OUT = ROOT / "public" / "party" / "assets"

# nom: (x0, y0, x1, y1) — 1536x1024 varaqdagi koordinatalar
BOXES = {
    "ground": (20, 130, 452, 230),
    "island": (482, 132, 628, 222),
    "plank": (634, 138, 777, 194),
    "metal": (636, 243, 779, 300),
    "spikes": (1096, 140, 1208, 200),
    "coin": (33, 414, 110, 491),
    "star": (234, 412, 312, 486),
    "crystal": (139, 412, 209, 489),
    "speed": (336, 420, 441, 476),
    "spring": (464, 413, 548, 496),
    "jumppad": (568, 405, 672, 489),
    "flag": (1070, 400, 1175, 514),
    "finish": (1200, 395, 1375, 516),
    "crate": (1421, 400, 1508, 480),
    "bush": (1160, 725, 1280, 795),
    "plant": (1390, 695, 1520, 790),
    "mushroom": (1293, 717, 1380, 795),
    "rock": (1220, 640, 1385, 716),
    "dust": (20, 870, 145, 940),
    "hit": (630, 845, 745, 934),
    "sparkle": (285, 860, 380, 935),
    "crown": (1445, 880, 1515, 935),
}


def cut(sheet: np.ndarray, box) -> np.ndarray:
    x0, y0, x1, y1 = box
    rgb = sheet[y0:y1, x0:x1].astype(int)
    h, w, _ = rgb.shape
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    ref = np.median(border, axis=0)
    dist = np.sqrt(((rgb - ref) ** 2).sum(-1))
    bgish = dist < 42
    alpha = np.full((h, w), 255, np.uint8)
    seen = np.zeros((h, w), bool)
    q = deque([(y, x) for x in range(w) for y in (0, h - 1)] + [(y, x) for y in range(h) for x in (0, w - 1)])
    while q:
        y, x = q.popleft()
        if y < 0 or x < 0 or y >= h or x >= w or seen[y, x] or not bgish[y, x]:
            continue
        seen[y, x] = True
        alpha[y, x] = 0
        q.extend([(y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)])
    # chetini yumshatish
    a = Image.fromarray(alpha).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    out = np.dstack([rgb.astype(np.uint8), np.array(a)])
    ys, xs = np.nonzero(out[..., 3] > 10)
    return out[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    sheet = np.array(Image.open(SHEET).convert("RGB"))
    for name, box in BOXES.items():
        piece = cut(sheet, box)
        Image.fromarray(piece, "RGBA").save(OUT / f"{name}.png", optimize=True)
        print(name, piece.shape[1], piece.shape[0])
    # yer: chap/o'ng chekka, o'rta (takrorlanadi) va tuproq (pastga takrorlanadi)
    g = np.array(Image.open(OUT / "ground.png"))
    h, w = g.shape[:2]
    Image.fromarray(g[:, :44]).save(OUT / "ground_l.png")
    Image.fromarray(g[:, w - 44 :]).save(OUT / "ground_r.png")
    Image.fromarray(g[:, 120:300]).save(OUT / "ground_m.png")
    Image.fromarray(g[h - 46 : h - 8, 120:300]).save(OUT / "dirt.png")
    bg = Image.open(BG).convert("RGB")
    bg.save(OUT / "bg.jpg", quality=84, optimize=True, progressive=True)
    print("bg", bg.size)


if __name__ == "__main__":
    main()
