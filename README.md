# INFINITY GAMES

*Play beyond limits.* Ikki kishilik va offline HTML5 o'yinlar markazi.

Holat: **Phase 1, frontend prototip.** Barcha user va admin sahifalari mock data bilan ishlaydi. Backend, akkaunt, offline yuklash, LAN multiplayer va reklama hali ulanmagan. Interfeysda ular "Demo" yoki "Not connected" deb belgilangan.

## Ishga tushirish

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run lint
npm run typecheck
```

Node.js 20+ kerak.

## Sahifalar

| Yo'l | Sahifa |
|---|---|
| `/` | Bosh sahifa: hero carousel, 2P bo'limi, ommabop, janrlar |
| `/discover` | Qidiruv va filtrlar (`?q=`, `?cat=`) |
| `/games/[id]` | O'yin tafsilotlari va boshqaruv |
| `/play/[id]` | O'yin oynasi (iframe) |
| `/multiplayer` | 2 kishilik o'yinlar, xona yaratish (demo) |
| `/offline` | Offline kutubxona (demo) |
| `/my-games` | Sevimlilar, so'nggi, saqlanganlar |
| `/profile`, `/settings` | Mehmon profili va sozlamalar |
| `/admin` | Panel |
| `/admin/games` | O'yinlar CRUD (demo, sessiyada) |
| `/admin/licenses` | Green / Yellow / Red litsenziya |
| `/admin/ads` | Reklama o'rinlari va bloklar (mockup) |
| `/admin/reports` | Shikoyatlar |

> Admin hozircha himoyalanmagan. Auth Phase 7 da qo'shiladi; ungacha public deploy qilmang.

## O'yinlar

Hozir ishlaydigan 6 ta o'yin: HexGL, 2048, Hextris, Clumsy Bird, Tower Builder, Tetris Classic.
Litsenziyalar: [`public/games/THIRD_PARTY.md`](public/games/THIRD_PARTY.md). 2 kishilik o'yinlar "Tez orada" holatida.

## O'yin qo'shish

1. O'yin kodini `public/games/<id>/` ga joylang (kirish fayli `index.html`).
2. `src/lib/games.ts` da o'sha o'yin yozuviga `entry: "/games/<id>/index.html"` qo'shing.
3. `/play/<id>` da o'yin iframe ichida ochiladi.

Batafsil: [`public/games/README.md`](public/games/README.md).

## Tuzilma

```
src/
  app/            sahifalar (App Router)
    admin/        admin sahifalari + AdminStore (demo holat)
  components/     Shell, kartochkalar, modallar, hero
  lib/
    games.ts      katalog va turlar
    cover.ts      muqova SVG va ikonkalar
    store.tsx     sevimlilar, so'nggi o'yinlar, sozlamalar (localStorage)
public/games/     o'yin kodlari
```

## Bosqichlar

0. Foundation ✅
1. Frontend prototip ✅
2. Birinchi o'yinlarni ulash ✅ (6 ta ochiq litsenziyali o'yin)
3. Bitta qurilmada 2P
4. Offline (PWA, Service Worker)
5. LAN / Hotspot
6. Multiplayer katalog
7. Backend va akkaunt (FastAPI + PostgreSQL)
8. Online multiplayer
9. Reklama
10. Public launch
