# Rasm yasash uchun promptlar

Har bir uslub uchun bitta asosiy jumla bor. Uni o'zgartirmang — faqat oldiga **nima chizilishini** yozing. Shunda hamma rasm bir-biriga mos chiqadi.
Fon kerak bo'lmagan buyumlar oq fonda chiziladi, keyin fon olib tashlanadi (shaffof PNG).

---

## 1. Zamonaviy uslub (asosiy menyu, do'kon, mini-o'yin assetlari)

Hozirgi personajlar, bosh rasm va do'kon shapkalari shu uslubda.

**Asosiy jumla:**
```
Glossy 3D cartoon game asset, soft studio lighting, bright saturated colors, smooth plastic-like render like a modern mobile party game, clean shapes, centered, isolated on plain pure white background, no text, no shadow.
```

**Misollar:**
- Buyum: `A red baseball cap with white front panel and a small yellow star. ` + asosiy jumla
- Personaj: `A cute round blue ball character with orange-rimmed aviator goggles on the head, white gloves, navy sneakers, white infinity symbol on the belly, determined face, full body. ` + asosiy jumla
- Iz effekti (do'kon): `A short glowing trail of small golden stars and sparkles fading out, seen from above. ` + asosiy jumla
- Fon / arena (oq fonsiz, butun kadr):
```
Colorful 3D cartoon party game arena seen from a slightly high angle, bright sunny lighting, floating grassy islands, flags and banners, stadium crowd in the distance, smooth stylized render, vivid saturated colors, no text, no characters.
```
- O'yin muqovasi (16:9 yoki 3:2): `Game cover scene: <nima bo'layotgani>. ` + `Colorful 3D cartoon render, bright lighting, round ball characters in blue, red, yellow and green, vivid saturated colors, dynamic composition, no text.`

---

## 2. Akvarel uslubi (Sarguzasht rejimi)

**Asosiy jumla:**
```
Hand-painted watercolor illustration on textured cream paper, loose dark ink outlines drawn with a dip pen, soft pigment blooms and color bleeding, visible brush strokes, storybook style, bright cheerful palette.
```

**Buyum (oq fonda):**
```
Single game item icon: <buyum tavsifi>, hand-painted watercolor with loose dark ink outline, soft color bleeding, storybook style, bright colors, centered, isolated on plain pure white background, no text.
```

**Personaj:**
```
Single cute cartoon mascot character, hand-painted watercolor illustration with loose dark ink outlines from a dip pen, soft color bleeding, visible brush strokes, storybook style. <personaj tavsifi>, full body. Centered, isolated on a plain pure white background, no shadow, no text.
```

**Xarita qismi (16:9, butun kadr):**
```
Flat scanned illustration, straight top-down view filling the entire frame edge to edge: <zona> section of a board game map. A wide dirt trail enters at the left edge middle, winds through the scene and exits at the right edge middle. <atrofdagi narsalar>. Hand-painted watercolor with loose dark ink outlines, storybook style. Flat image only: no table, no paper edges, no perspective, no photo, no tiles, no characters, no text.
```
Muhim: yo'l har doim chap chetdan kirib o'ng chetdan chiqsin — shunda qismlar bir-biriga ulanadi. "no table, no paper edges, no photo" yozilmasa, model ba'zan rasmni stol ustidagi qog'oz qilib chizadi.

---

## Fonni olib tashlash
Oq fonli rasmlardan fonni olib tashlash: chetdan boshlab oq rangni "flood fill" qilish (ichidagi oq joylar — ko'z, qo'lqop — saqlanib qoladi), keyin chetini 0,7 px yumshatish. Repodagi assetlar shu usulda tayyorlangan.
