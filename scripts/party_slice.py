"""Personaj rasmlarini (tana | qo'lqop | krossovka) qismlarga ajratadi va rig o'lchamlarini hisoblaydi.

Kirish: scripts/party_src/<id>.png (bitta gorizontal rasmda 3 qism). Bolt uchun mavjud qismlar ishlatiladi.
Chiqish: public/party/characters/<id>/{body,glove,shoe}.png va src/games/infinity-party/config/rig.generated.ts

Ishlatish:  python3 scripts/party_slice.py
"""
import json
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "scripts" / "party_src"
OUT = ROOT / "public" / "party" / "characters"
TS = ROOT / "src" / "games" / "infinity-party" / "config" / "rig.generated.ts"

# tana asosiy rangi (hue oralig'i, daraja) — shar konturini topish uchun
HUES = {"bolt": (195, 255), "ray": (340, 15), "blaze": (40, 60), "mint": (85, 150)}


def remove_light_bg(rgb: np.ndarray) -> np.ndarray:
    """Oq/och kulrang fonni chetdan flood-fill bilan olib tashlaydi (alfa yo'q rasmlar uchun)."""
    h, w, _ = rgb.shape
    mx = rgb.max(-1).astype(int)
    mn = rgb.min(-1).astype(int)
    bgish = (mn > 228) & (mx - mn < 14)
    alpha = np.full((h, w), 255, np.uint8)
    seen = np.zeros((h, w), bool)
    q = deque()
    for x in range(w):
        q.extend([(0, x), (h - 1, x)])
    for y in range(h):
        q.extend([(y, 0), (y, w - 1)])
    while q:
        y, x = q.popleft()
        if y < 0 or x < 0 or y >= h or x >= w or seen[y, x] or not bgish[y, x]:
            continue
        seen[y, x] = True
        alpha[y, x] = 0
        q.extend([(y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)])
    return alpha


def components(mask: np.ndarray, min_px=4000):
    """4-bog'langan komponentlar: (bbox, maydon) ro'yxati."""
    h, w = mask.shape
    lab = np.zeros((h, w), np.int32)
    out = []
    cur = 0
    ys, xs = np.nonzero(mask)
    for sy, sx in zip(ys, xs):
        if lab[sy, sx]:
            continue
        cur += 1
        q = deque([(sy, sx)])
        lab[sy, sx] = cur
        y0 = y1 = sy
        x0 = x1 = sx
        n = 0
        while q:
            y, x = q.popleft()
            n += 1
            y0, y1, x0, x1 = min(y0, y), max(y1, y), min(x0, x), max(x1, x)
            for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not lab[ny, nx]:
                    lab[ny, nx] = cur
                    q.append((ny, nx))
        if n >= min_px:
            out.append(((x0, y0, x1 + 1, y1 + 1), n, cur))
    return out, lab


def hue_mask(img: np.ndarray, rng) -> np.ndarray:
    rgb = img[..., :3].astype(float) / 255
    mx, mn = rgb.max(-1), rgb.min(-1)
    d = mx - mn
    s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    dd = np.maximum(d, 1e-6)
    h = np.where(mx == r, (g - b) / dd, np.where(mx == g, 2 + (b - r) / dd, 4 + (r - g) / dd))
    h = (h * 60) % 360
    lo, hi = rng
    inh = (h >= lo) & (h <= hi) if lo < hi else (h >= lo) | (h <= hi)
    return inh & (s > 0.4) & (mx > 0.25) & (img[..., 3] > 128)


def fit_sphere(img: np.ndarray, rng):
    """Shar pastki yoyining nuqtalariga aylana moslaydi → (cx, cy, r) piksellarda."""
    m = hue_mask(img, rng)
    ys, xs = np.nonzero(m)
    top, bot = ys.min(), ys.max()
    pts = []
    for x in range(xs.min(), xs.max() + 1):
        col = np.nonzero(m[:, x])[0]
        if len(col) and col.max() > bot - 0.33 * (bot - top):
            pts.append((x, col.max()))
    p = np.array(pts, float)
    A = np.c_[2 * p[:, 0], 2 * p[:, 1], np.ones(len(p))]
    bvec = (p ** 2).sum(1)
    cx, cy, c = np.linalg.lstsq(A, bvec, rcond=None)[0]
    r = float(np.sqrt(c + cx * cx + cy * cy))
    return float(cx), float(cy), r


def to_yellow(arr: np.ndarray) -> np.ndarray:
    """Yashil piksellarni sariq (#FFCC00) ga o'tkazadi, soyani saqlaydi."""
    out = arr.copy()
    m = hue_mask(arr, HUES["mint"])
    rgb = arr[..., :3].astype(float)[m] / 255
    v = rgb.max(-1, keepdims=True) / np.percentile(rgb.max(-1), 70)
    out[..., :3][m] = np.clip(np.array([1.0, 0.8, 0.0]) * v * 255, 0, 255).astype(np.uint8)
    return out


def crop(img: np.ndarray, box, pad=6) -> np.ndarray:
    x0, y0, x1, y1 = box
    h, w = img.shape[:2]
    return img[max(0, y0 - pad) : min(h, y1 + pad), max(0, x0 - pad) : min(w, x1 + pad)]


def slice_sheet(cid: str) -> dict:
    im = Image.open(SRC / f"{cid}.png")
    if im.mode != "RGBA" or np.array(im.convert("RGBA"))[..., 3].min() == 255:
        rgb = np.array(im.convert("RGB"))
        alpha = remove_light_bg(rgb)
        arr = np.dstack([rgb, alpha])
    else:
        arr = np.array(im.convert("RGBA"))
        arr[..., 3] = np.where(arr[..., 3] > 128, 255, 0).astype(np.uint8)
    mask = arr[..., 3] > 0
    comps, lab = components(mask)
    comps = sorted(sorted(comps, key=lambda c: -c[1])[:3], key=lambda c: c[0][0])
    parts = {}
    for name, (box, _, idx) in zip(("body", "glove", "shoe"), comps):
        piece = arr.copy()
        piece[..., 3] = np.where(lab == idx, piece[..., 3], 0)
        parts[name] = crop(piece, box)
    return parts


def main():
    metrics = {}
    for cid in ("bolt", "ray", "mint", "blaze"):
        d = OUT / cid
        d.mkdir(parents=True, exist_ok=True)
        if cid == "bolt":
            parts = {k: np.array(Image.open(d / f"{k}.png").convert("RGBA")) for k in ("body", "glove", "shoe")}
        else:
            parts = slice_sheet(cid)
            if cid == "blaze":
                # Blaze rasmi oq fonda: oq qo'lqop va krossovka tagligi fon bilan qo'shilib ketadi.
                # Qo'lqop hammada bir xil → Ray'niki; krossovka → Mint'nikini sariqqa o'tkazamiz.
                parts["glove"] = np.array(Image.open(OUT / "ray" / "glove.png").convert("RGBA"))
                parts["shoe"] = to_yellow(np.array(Image.open(OUT / "mint" / "shoe.png").convert("RGBA")))
            for k, a in parts.items():
                Image.fromarray(a, "RGBA").save(d / f"{k}.png", optimize=True)
        b = parts["body"]
        cx, cy, r = fit_sphere(b, HUES[cid])
        metrics[cid] = {
            "body": {"w": b.shape[1], "h": b.shape[0], "cx": round(cx, 1), "cy": round(cy, 1), "r": round(r, 1)},
            "glove": {"w": parts["glove"].shape[1], "h": parts["glove"].shape[0]},
            "shoe": {"w": parts["shoe"].shape[1], "h": parts["shoe"].shape[0]},
        }
        print(cid, metrics[cid])
    TS.write_text(
        "// scripts/party_slice.py tomonidan yaratilgan. Qo'lda o'zgartirmang.\n"
        "// body: rasm o'lchami va shar markazi/radiusi (piksel).\n"
        f"export const RIG_METRICS = {json.dumps(metrics, indent=2)} as const;\n"
    )


if __name__ == "__main__":
    main()
