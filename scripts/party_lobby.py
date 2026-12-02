"""Lobby uchun turgan personaj rasmlari: tana + qo'lqop + oyoq kiyim -> public/party/lobby/<id>.png"""
from PIL import Image, ImageOps

for cid in ("bolt", "ray", "blaze", "mint"):
    d = f"public/party/characters/{cid}"
    body = Image.open(f"{d}/body.png").convert("RGBA")
    glove = Image.open(f"{d}/glove.png").convert("RGBA")
    shoe = Image.open(f"{d}/shoe.png").convert("RGBA")
    bw = 300
    body = body.resize((bw, round(body.height * bw / body.width)), Image.LANCZOS)
    gw = 104
    glove = glove.resize((gw, round(glove.height * gw / glove.width)), Image.LANCZOS)
    sw = 118
    shoe = shoe.resize((sw, round(shoe.height * sw / shoe.width)), Image.LANCZOS)
    W, H = 420, body.height + 70
    c = Image.new("RGBA", (W, H))
    bx, by = (W - bw) // 2, 0
    # oyoqlar tananing ostida
    sy = by + body.height - 46
    c.alpha_composite(ImageOps.mirror(shoe), (W // 2 - sw - 6, sy))
    c.alpha_composite(shoe, (W // 2 + 6, sy))
    c.alpha_composite(body, (bx, by))
    # qo'lqoplar yon tomonda, tana o'rtasidan pastroqda
    gy = by + int(body.height * 0.55)
    c.alpha_composite(ImageOps.mirror(glove), (bx - gw // 2 + 6, gy))
    c.alpha_composite(glove, (bx + bw - gw // 2 - 6, gy))
    c = c.crop(c.getbbox())
    c.save(f"public/party/lobby/{cid}.png", optimize=True)
    print(cid, c.size)
