# INFINITY PARTY: PHASE 1 hisoboti

## 1. Mavjud framework va arxitektura
- Next.js 15.5 (App Router), React 19, TypeScript. Netlify GitHub `main` dan avtomatik deploy qiladi.
- O'yinlar `public/arcade/<id>/` da, metadata `src/lib/games.ts` da, `/play/[id]` sahifasida sandbox iframe orqali ishga tushadi.
- Global holat (sevimlilar, oxirgi o'yinlar, sozlamalar): `src/lib/store.tsx`, localStorage.

## 2. Routing
- `/` bosh sahifa, `/games/[id]` o'yin tafsiloti, `/play/[id]` o'yinchi, `/discover`, `/multiplayer`, `/offline`, `/my-games`, `/admin` va boshqalar.
- `/games/infinity-party` statik yo'l: Next'da `[id]` dinamik yo'lidan ustun turadi.

## 3. Modul joylashuvi
- O'yin kodi: `src/games/infinity-party/` (`config`, `core`, `scenes`, `shared`).
- Sahifa: `src/app/games/infinity-party/` (Phaser'ni dynamic import bilan faqat shu sahifada yuklaydi).
- Assetlar: `public/party/`.
- Server: `server/party-server/` (PHASE 5).

## 4. Qayta ishlatiladigan narsalar
- Shell, `.pbar`, `.stage-w`, to'liq ekran va chiqish tugmalari, `useStore` (oxirgi o'yinlar, toast).
- Bolt qismlari (tana, qo'lqop, krossovka) va rig demosi.

## 5. Integratsiya ziddiyatlari va yechimlar
| Ziddiyat | Yechim |
|---|---|
| `/games/infinity-party` va `/games/[id]` | Statik yo'l; `[id]` static params'dan `route` bor o'yinlar chiqarildi |
| `/play/infinity-party` | `route` ga redirect |
| Phaser hajmi (~1.2 MB) | Faqat shu sahifada, dynamic import |
| SSR | Phaser faqat `useEffect` ichida yuklanadi, unmountda `game.destroy(true)` |

## 6. Bajarilgan (PHASE 1)
- `phaser@3.90.0`.
- Konfiguratsiya: 4 personaj, 8 animatsiya (38 kadr), 6 mini-o'yin (hammasi `planned`), P1/P2 boshqaruv.
- Sahnalar: Boot → Preload (haqiqiy yuklanish foizi) → Menu (klaviatura bilan personaj tanlash, mini-o'yinlar holati).
- Socket.IO protokol turlari (`shared/protocol.ts`).
- Katalogda "Tez orada" kartochka, `.env.example`.

## 7. Spetsifikatsiyadagi ochiq masalalar
1. **38 kadrli sprite vs rig.** Rig (qismlardan animatsiya) silliqroq va yengilroq. Taklif: rig ishlatish, kerak bo'lsa undan kadr eksport qilish.
2. **Qayta bo'yash uchun assetlar.** Hozirgi tana to'liq ko'k bo'yalgan. Kerak: neytral (oq/kulrang) tana qatlami + alohida ko'z/∞ qatlami + 4 aksessuar (ko'zoynak, quloqchin, ko'k kepka, yulduzli kepka).
3. **Tepadan ko'rinadigan o'yinlar** (futbol, rally, color rush, chicken catch) uchun tepadan yoki 3/4 ko'rinishdagi personaj, mashina va tovuq assetlari kerak.
4. **Mobil sensor boshqaruv** spetsifikatsiyada yo'q.
5. **Turnir ballari** (o'rinlar uchun ball) aniqlanmagan.
6. **VPS server:** domen + TLS (wss) va deploy ruxsati kerak.

## 8. Keyingi bosqich (tasdiqdan keyin)
PHASE 2: Bolt rig'ini Phaser'ga o'tkazish (8 animatsiya), fizika bilan yugurish/sakrash, local 2P test maydoni.

---

## Yangilanish (2026-12-02): Crazy Run o'ynasa bo'ladi
- 4 personajning haqiqiy qismlari (`scripts/party_src/*.png` → `scripts/party_slice.py`). Shar markazi/radiusi avtomatik topiladi: `config/rig.generated.ts`.
- Rig animatsiyasi (`core/Runner.ts`): idle, run, jump, fall, land, hit, win, lose.
- Crazy Run (`minigames/crazy-run/`): 9 platforma, 2 harakatlanuvchi platforma, 5 bolg'a, tikanlar, tezlatkichlar, 8 checkpoint, marra, 2:00 vaqt, natijalar.
- Rejimlar: yakka (3 bot), 2 kishi bitta klaviaturada (+2 bot). Telefon uchun sensor tugmalar.
- Konsept rasmlar: `public/party/preview/` (sahifadagi galereya, katalog muqovasi, menyu foni).
- Qolgani: 5 mini-o'yin, online xonalar (VPS + domen + TLS kerak).

## Yangilanish: Bounce Arena
- `minigames/bounce-arena/`: bitta ekranli arena, 6 ta bir tomonlama platforma, 2 batut, tangalar (+1) va yulduz (+3), raqibning boshiga sakrash (u 1 ball yo'qotadi), 60 soniya.
- Umumiy qismlar `core/match.ts` ga chiqarildi: kirish (klaviatura + sensor), 3-2-1, natijalar oynasi.
- Menyuda mini-o'yin tanlash: bosish yoki W / S.

## Yangilanish: assetlar va telefon
- Asset varag'i va fon: `scripts/party_src/` → `scripts/party_assets.py` → `public/party/assets/`.
- Crazy Run: fon panoramasi, o'tli yer, metall/yog'och platformalar, qizil tikanlar, tezlik yo'laklari, bayroqlar, marra arkasi, bezaklar, zarba va checkpoint effektlari.
- Bounce Arena: fon, tanga/yulduz, prujinali batutlar, yog'och/metall platformalar.
- Tuzatildi: kamera surilgan Crazy Run'da natijalar tugmalari bosilmasdi (`pinToScreen`).
- Telefon: to'liq ekranda gorizontal holatga qulflanadi; tik holatda "Telefonni yotqizing" oynasi.

## Yangilanish: joystik va pauza
- Telefon: suzuvchi joystik (chap yarmida barmoq qo'yilgan joyda paydo bo'ladi) va sakrash tugmasi, 1-o'yinchi rangida, tutqichda uning yuzi. Tutqichni yuqoriga tortish ham sakratadi.
- Pauza: yuqoridagi ⏸ tugmasi, Esc yoki P. Davom etish / Qayta boshlash / Menyu. Ilova fonga o'tsa o'zi to'xtaydi. O'yin soati pauzada to'xtaydi (sahna o'z `clock`ini yuritadi).

## Yangilanish: tepadan ko'rinishli o'yinlar va yangi menyu
- Assetlar: `scripts/party_sheets.py` (varaqlarni avtomatik kesadi) → `public/party/td/`; kartochkalar `scripts/party_thumbs.py` → `public/party/thumbs/`.
- `core/TopDownPlayer.ts`: tepadan ko'rinadigan rig (tana, qo'lqop, krossovka, yurish animatsiyasi). Ray/Blaze/Mint hozircha Bolt'dan qayta bo'yalgan — o'z aksessuarli rasmlari kelsa almashtiriladi.
- `core/MatchScene.ts`: umumiy asos (soat, pauza, 3-2-1, natijalar, joylar). 1–4 odam, qolgani botlar.
- Joystiklar: 1 kishi — butun ekran, 2 — yarimlar, 3–4 — burchaklar; analog yo'nalish.
- Chicken Catch: arena, 4 qo'ra, 3 tagacha ko'tarish, oltin tovuq (+3), turtib tushirish, 60 s.
- Tank Battle: 20x11 xarita, po'lat/g'isht/quti, butalar, bonuslar (qalqon, tezlik, uchtalik o'q, jon), 4 jon, 90 s, botlar BFS bilan yuradi.
- Menyu: 9 ta kartochka (rasm, nom, o'yinchilar soni, "tez orada"), keyin sozlash sahifasi (o'yinchilar soni, personajlar).

## Yangilanish: qolgan 5 mini-o'yin
- Color Rush: 18x10 plitka, chelak (3x3) va valik (5 s tez va keng), 60 s, eng katta maydon.
- Sumo Push: orolcha, zarba (Space / joystikni oxirigacha), 3 jon, 75 s.
- Bomb Tag: tegsang bomba o'tadi, fitil 9–15 s, portlaganda ushlagan chiqadi, raundlar oxirgi qolguncha.
- Micro Rally: 22 katakli trassa (to'g'ri/burilish plitkalari), 3 davra, o'tda sekinlashish, tezlatkich, moy, botlar trassa bo'ylab.
- Mini Football: yon ko'rinish, 2v2 (P1 chap, P2 o'ng jamoa), 5 gol yoki 90 s, to'p qisilib qolsa markazdan qayta.

## Yangilanish: tuzatishlar (foydalanuvchi sinovidan)
- Ray/Blaze/Mint tepadan ko'rinishli o'z rasmlari; shar markazi/radiusi `config/td-rig.generated.ts`.
- Qiyinlik: Oson / O'rta / Qiyin (sozlash sahifasi, Q tugmasi) — barcha botlar `botSkill()`.
- Tank: otish tugmalari sozlashda va o'yinda yozilgan; oson/o'rta botlar faqat ko'rib turgan dushmanni biladi; qayta tug'ilganda 3 s himoya va botlar nishonga olmaydi.
- Chicken Catch: devorli arena (4 kirish), ochiq burchakli qo'ralar, 16+1 tovuq (ko'paymaydi), bitta tovuq qo'lda, hammasi tutilsa yoki 2 daqiqada tugaydi.
- Bounce Arena: tanga cheksiz ko'payishi tuzatildi; ko'k strelkali platformalar konveyer.
- Mini Football: darvoza rasmi va fizikasi mos; o'yinchilar darvoza ichiga kirmaydi; to'sin faqat to'p uchun.

## PWA va offline (dev branch)

- `public/sw.js`: service worker. Versiya `/sw.js?v=<BUILD_ID>` manzilidan olinadi.
- `scripts/offline-manifest.mjs`: `npm run build` oxirida `.next/static/offline/<BUILD_ID>.json` yozadi (qobiq fayllari, har o'yin fayllari, hajmi va xeshlari).
- `src/lib/pwa.ts`: ro'yxatdan o'tkazish, yuklash, yangilanish belgisi, o'rnatish.
- Yangi build → tepada yashil yangilash belgisi → bosilganda yangi versiya faollashadi, yuklangan o'yinlarning faqat o'zgargan fayllari qayta yuklanadi, yangi o'yinlar "Yangi" bo'lib chiqadi.
- `netlify.toml`: build buyrug'i `npm run build` (manifest yozilishi uchun).
