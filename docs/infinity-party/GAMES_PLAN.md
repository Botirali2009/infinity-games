# INFINITY PARTY: mini-o'yinlar rejasi

Manba: Stickman Party'dagi o'yinlar ro'yxati (fan sayt va do'kon tavsiflari, ~50 ta). Hammasi bizning
personajlar (Bolt, Ray, Blaze, Mint) va uslubga moslab qayta o'ylangan — nusxa emas.

Holat belgilari: **tayyor** · **assetsiz qilsa bo'ladi** (mavjud rasmlar/chizish yetadi) · **asset kerak**.

## Tayyor (14)

| # | O'yin | Ko'rinish | Odam | Qisqacha |
|---|---|---|---|---|
| 1 | Crazy Run | yon | 1–2 | to'siqli poyga |
| 2 | Chicken Catch | tepa | 1–4 | tovuqlarni qo'raga |
| 3 | Tank Battle | tepa | 1–4 | tanklar jangi |
| 4 | Bounce Arena | yon | 1–2 | batut, tanga |
| 5 | Mini Football | yon | 1–2 | bosh bilan futbol 2v2 |
| 6 | Micro Rally | tepa | 1–4 | kart poygasi |
| 7 | Color Rush | tepa | 1–4 | hudud bo'yash |
| 8 | Sumo Push | tepa | 1–4 | orolchadan itarish |
| 9 | Bomb Tag | tepa | 1–4 | bomba o'tkazish |
| 10 | Floor Fall | tepa | 1–4 | tushib ketadigan pol |
| 11 | Meteor Rain | tepa | 1–4 | osmondan bomba |
| 12 | Snake Arena | tepa | 1–4 | ilon |
| 13 | Lava Rise | yon | 1–2 | lavadan qochib yuqoriga |
| 14 | Snow Brawl | tepa | 1–4 | qorbo'ron |

## Keyingilar

### Assetsiz qilsa bo'ladi
| O'yin | G'oya | Ishlatiladigan narsa |
|---|---|---|
| Gold Rush (TAYYOR) | tanga va oltin yig'ish, bombalardan qochish (tepa) | tanga, yulduz, bomba |
| Laser Trap (TAYYOR) | aylanuvchi lazerlar orolchada, tegsang chiqasan | orolcha, chizilgan nur |
| Hot Floor (Color Run) (TAYYOR) | faqat o'z rangingdagi plitkada turish mumkin, ranglar almashadi | bo'yoq plitkalari |
| Shrinking Arena (TAYYOR) | arena asta kichrayadi + Sumo zarba | orolcha |
| Speed Tap | tugmani tez bosib poyga | yon personaj, trek |
| Air Hockey (TAYYOR) | 2–4 kishi, shayba (tepa) | chizilgan stol |
| Magnets | magnit bilan metall sharlar, bombalardan qoch | chizilgan |
| Treasure Hunt (TAYYOR) | qutilarni ochib xazina topish, ba'zisida bomba | quti, tanga, bomba |
| Zombie Chase (TAYYOR) | bitta o'yinchi "zombi", tekkanini yuqtiradi | personajlar (yashil rang filtri) |
| Falling Blocks (TAYYOR) | tepadan tushayotgan bloklardan qochish (yon) | platforma bloklari |

### Asset kerak
| O'yin | G'oya | Kerakli rasmlar |
|---|---|---|
| Pirate Island | aylanuvchi to'plar bilan otishma | kema/orol, to'p, o'q |
| Fishing | baliq ovlash, katta baliq ko'p ball | ko'l, qarmoq, 5 xil baliq |
| Basketball | yon ko'rinishda basketbol 2v2 | halqa, to'p, zal foni |
| Balloon Pop | sharlarni yorish | rangli sharlar, igna effekti |
| Whack-a-Mole | chuqurdan chiqqan hayvonni urish | chuqur, hayvon, bolg'a |
| Fast Boats | qayiq poygasi | 4 qayiq (tepa), suv |
| Rocket Race | raketalar, asteroidlardan qochish | 4 raketa, asteroid, kosmos foni |
| River Crossing | yog'ochlar ustidan daryodan o'tish | daryo, yog'och, tosh |
| Robot Fight | robotlar mushtlashuvi | 4 robot (tepa) |
| Wild West | duel: signalda birinchi otgan yutadi | g'arb foni, to'pponcha |
| Archery | nishonga kamon | kamon, o'q, nishon |
| Ice Cream Stack | muzqaymoq sharlarini ushlab minora | vafli, sharlar |
| Planes | samolyotlar it jangi | 4 samolyot (tepa), bulutlar |
| Dino Run | dinozavrdan qochib yugurish | dinozavr, tosh davri foni |

## Asset promptlari (tayyorlanganda yuboring)

Umumiy qism (har promptga qo'shiladi):
```
Style: same as the Infinity Party assets — bright 2D cartoon game art, soft 3D-like shading, glossy highlights, no black outlines, saturated colors (blue #1769FF, red #F04452, yellow #FFCC00, green #22CC4D, purple #7B4BD6).
Output: TRANSPARENT background PNG. Every item separate with large empty space between items, nothing overlapping, nothing touching the edges. NO text, NO labels, NO numbers, NO UI.
```

**Pirate Island** (tepadan):
```
EXACT top-down view. A small round tropical island with sand and palm trees seen from above; a wooden pirate cannon seen from above (barrel pointing up) in 4 color variants (blue, red, yellow, green trim); a black cannonball; a splash effect on water; a seamless water tile 256x256.
```

**Fishing** (yondan):
```
Side view. A wooden fishing dock, a fishing rod with line and hook, 5 cartoon fish of different sizes and colors (small blue, medium orange, big green, rare golden, tiny pink), an old boot (junk), a bubble effect, and a wide 3:1 lake background panorama with sky and hills, bottom half underwater.
```

**Basketball** (yondan):
```
Side view. A basketball hoop on a pole facing right (backboard with infinity logo), an orange basketball, a wooden court floor strip (tileable 512x96), and a wide 3:1 indoor arena background with crowd stands, no players.
```

**Balloon Pop** (tepadan):
```
EXACT top-down view. Shiny balloons in blue, red, yellow, green, purple and a golden balloon, each with a short string; a pop/burst effect with small rubber pieces; a spiky bomb balloon (black).
```

**Rocket Race** (tepadan):
```
EXACT top-down view, facing up. Four small cartoon rockets in blue, red, yellow, green with flame at the bottom; 3 asteroids of different sizes; a star pickup; and a seamless space tile 512x512 with stars and nebula.
```

**Whack-a-Mole** (tepadan, biroz qiya):
```
3/4 top view. A dirt hole in grass, a cute mole popping out, a golden mole, a bomb popping out, and a big wooden toy hammer. Same lighting for all.
```

## Navbat (tavsiya)
1. Gold Rush, Laser Trap, Hot Floor — assetsiz, tez.
2. Pirate Island va Basketball — rasmlar kelganda.
3. Online xonalar (VPS tayyor bo'lganda) — barcha o'yinlar uchun host-authoritative.
