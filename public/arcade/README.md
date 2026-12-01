# O'yin kodlari

Har bir o'yin o'z papkasida turadi:

```
public/arcade/
  pong-duel/
    index.html     <- kirish fayli
    game.js
    assets/...
```

Qoidalar:

- Papka nomi `src/lib/games.ts` dagi `id` bilan bir xil bo'lsin.
- Barcha yo'llar **nisbiy** bo'lsin (`./game.js`, `assets/x.png`), `/game.js` emas.
- Tashqi CDN'ga bog'liqlik bo'lmasin (offline ishlashi uchun).
- O'yin `iframe` ichida ochiladi: `sandbox="allow-scripts allow-same-origin allow-pointer-lock"`.
- O'yin butun oynani egallasin (`width:100%; height:100%`) va o'lcham o'zgarishiga moslashsin.

Ulash: `games.ts` da yozuvga `entry: "/arcade/<id>/index.html"` qo'shing.
