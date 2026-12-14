# Infinity Party — yangi UI dizaynini kodga o'tkazish

Bu papkada Infinity Party menyulari uchun tasdiqlangan yangi dizayn bor (zamonaviy uslub).
Vazifa: shu dizaynni Phaser sahnalariga va LAN/onlayn React sahifalariga ko'chirish.
O'yinlarning o'zi (gameplay sahnalari) **o'zgarmaydi**.

- `screens/` — har bir ekranning aniq ko'rinishi (1280×720, o'yinning o'z o'lchami bilan bir xil).
- `assets/` — do'kon uchun yangi shapka rasmlari (shaffof PNG).

## 0. Qoidalar

- Faqat `dev` branch. `main`ga tegilmaydi.
- Har commitdan oldin `npm run lint`, `npm run typecheck`, `npm run build` xatosiz o'tsin.
- Fayl o'chirilmaydi (AGENTS.md). Eskisi kerak bo'lmasa, ishlatilmay qoladi.
- Emoji va stiker yo'q. Faqat chizilgan ikonka (mavjud `core/icons.ts` uslubida) va rasm.
- Ekranda tushuntirish matni yo'q (dasturchi uchun izohlar, "serverda saqlanadi" kabilar). Faqat qisqa nom va son.
- HUD'da "jon" kabi so'z yo'q — faqat ikonka.
- Offline (PWA) ishlashi buzilmasin: yangi shrift va rasmlar lokal fayl bo'lsin va offline keshga qo'shilsin. Google Fonts CDN ishlatilmaydi.
- Skrinshotdagi sonlar va ismlar (128 o'yin, Aziz, K7Q2…) **namuna**. Haqiqiy ma'lumot `core/stats.ts`, `core/coins.ts` va boshqalardan olinadi.
- Sir (token, parol) kodga yozilmaydi.

## 1. Dizayn tokenlari

| Narsa | Qiymat |
|---|---|
| Asosiy fon | `#141233` |
| Ichki fon (orqa) | bosh rasm (`preview/title.jpg`) kuchli xiralashtirilgan + ustidan `rgba(20,18,51,.72→.9)` vertikal gradient |
| Shisha panel | to'ldirish `rgba(16,18,48,.58)`, chegara 1px `rgba(255,255,255,.14)`, soya pastga yumshoq, burchak 20–28 |
| Modal oyna | to'ldirish `#1d1a45`, chegara `rgba(255,255,255,.16)`, burchak 30, orqasi `rgba(10,9,30,.62)` + xira |
| Asosiy tugma (CTA) | gradient `#ffe45c → #ffb31a`, matn `#1a1230`, ustida 1px oq chiziq, pastida to'q ichki soya, atrofida sariq nur |
| Ikkinchi darajali tugma | shisha panel uslubida |
| Faol tab | oq fon `#ffffff`, matn `#141233`, to'liq yumaloq (pill) |
| Matn | oq; ikkinchi darajali `rgba(255,255,255,.65–.75)` |
| O'yinchi ranglari | P1 `#3b6dff`, P2 `#ff4d5e`, P3 `#ffb800`, P4 `#22c55e` |
| Noyoblik ranglari | oddiy `#9aa4b8`, nodir `#4f8bff`, epik `#b06bff`, afsonaviy `#ffc21a` |
| O'rin belgilari | 1 `#ffd23f`, 2 `#d7dbe6`, 3 `#e8964f` |
| Yashil (yoqilgan) | `#2fd36b` |

**Shrift:** Rubik (500–900). Sarlavha va katta tugmalar — 900, *italic*, KATTA HARF. Kichik sarlavhalar ("cap") — 12px, 700, harf oralig'i 1.6, katta harf, `rgba(255,255,255,.6)`.
Rubik'ni `public/fonts/` ga woff2 qilib qo'shing (OFL litsenziya), `@font-face` bilan yuklang, Phaser matnlari yaratilishidan oldin `document.fonts.load` bilan kuting. Hozirgi `FONT` (`ui/button.ts`) Rubik'ga o'tadi.

**Phaser'da shisha effekti:** `backdrop-filter` yo'q. Yechim: har sahna foni bitta oldindan xiralashtirilgan tekstura (title.jpg dan bir marta `preFX` blur yoki tayyor xira JPG), panellar esa yarim shaffof to'ldirish + chegara. Har kadrda blur qilinmasin.

## 2. Umumiy UI to'plami (avval shu)

Yangi `ui/kit.ts` (yoki mavjud `ui/` fayllarini kengaytiring), hamma sahna shundan foydalansin:

- `sceneBackdrop(scene, kind)` — `art` (bosh rasm to'liq), `blur` (xira bosh rasm + gradient), `dark` (radial `#2c2670 → #141233`, turnir/natija ekranlari uchun nurlar bilan).
- `glassPanel(scene, x, y, w, h, radius)`
- `ctaButton(scene, x, y, w, h, label, onTap, {icon})` — sariq, bosilganda bir oz pastga tushadi, hover'da ko'tariladi.
- `ghostButton(...)` — shisha uslubida.
- `pillTabs(scene, x, y, labels, active, onChange)`
- `iconButton(scene, x, y, icon | textureKey, onTap, {badge})` — doira, shisha; `badge` qizil nuqta.
- `coinPill(scene, x, y)` — tanga rasmi + son + yashil "+" .
- `topNav(scene, active)` — pastdagi 3-band.
- `modal(scene, w, h, title, onClose)` — orqa fon qorong'ilashadi, X tugmasi.
- `toggle(scene, x, y, on, onChange)`, `slider(...)`, `segmented(...)`.

## 3. Yuqori navigatsiya (`topNav`)

`screens/01-bosh-menyu.jpg` tepasi:
- O'rtada pill tablar: **Asosiy, O'yinlar, Turnir, Do'kon**. "Profil" tabi **yo'q** — profilga faqat o'ng tepadagi avatar orqali kiriladi.
- O'ngda: tanga, kunlik bonus (sovg'a, bonus olinmagan bo'lsa qizil nuqta), omad g'ildiragi (tayyor bo'lsa qizil nuqta), sozlamalar, avatar (P1 personaji, oq halqa).
- Tepada "INFINITY PARTY" yozuvi **yo'q** (logotip bosh rasmda bor).

## 4. Ekranlar va sahnalar

| Rasm | Sahna / fayl | Nima qilish |
|---|---|---|
| `01-bosh-menyu` | `TitleScene` | Fon — bosh rasm to'liq. Pastda o'rtada katta **O'YNASH** (420×112, ichida yarim shaffof oq doira va to'q sariq uchburchak — qora doira emas), chapda **TURNIR**, o'ngda **BIRGA** ("Onlayn yoki Wi-Fi"). Boshqa kartalar yo'q. |
| `09-birga-oynasi` | `TitleScene` modal | BIRGA bosilganda: **Onlayn** (→ `/games/infinity-party/online`) va **Bitta Wi-Fi** (→ `/games/infinity-party/lan`) |
| `02-oyin-tanlash` | `MenuScene` | Sarlavha + o'ngda toifa tablari (Hammasi, Jang, Sport, Poyga, Arkada). 4 ustunli katta kartalar: rasm, nom, o'yinchi soni. Vertikal surish (inertsiya bilan), pastki qator xiralashib yo'qoladi. Kartaga bosish → o'yinchilar ekrani. Qidiruv, yon panel **yo'q**. |
| `03-oyinchilar-soni` | `PlayersScene` | "NECHTA O'YINCHI?" 4 ta katta karta (1P–4P), har biri o'yinchi rangida, ichida shuncha personaj. O'yin maksimumidan katta kartalar qulflangan (xira + qulf). 1P yoki 4P → darhol boshlanadi. Tank → `TankPickScene`. |
| `04-botlar-savoli` | `PlayersScene` modal | Faqat 2P va 3P'da: "BOTLAR QO'SHILSINMI?" — "Ha, botlar bilan" / "Yo'q, faqat biz". Jamoaviy o'yinda toq odam bo'lsa — hozirgi qoida saqlanadi. |
| `05-profil` | `StatsScene` (PROFIL) | 7 ta tab o'rniga **3 ta: Profil, Reyting, Statistika**. Chapda personaj kartasi (o'z rangida, kiyilgan shapka bilan), ism (tahrirlash), daraja va XP. O'ngda 4 kichik karta, sevimli o'yin, g'alaba ulushi halqasi, yutuqlar. Tepada "Hisob ulangan" belgisi. **UID, sync navbati ko'rsatilmaydi.** |
| `06-profil-reyting` | `StatsScene` (REYTING) | Chapda podium (1–3), o'ngda jadval. "Barcha vaqt / Shu hafta". |
| `07-profil-statistika` | `StatsScene` | Eski UMUMIY, PERSONAJLAR, O'YINLAR, TURNIR, ONLAYN — endi shu tab ichidagi kichik filtrlar. Chapda 8 ko'rsatkich, o'ngda oxirgi 5 o'yin (o'rni va tangasi). "O'ynalgan vaqt" hisoblanmasa — bu kartani qo'ymang. **"TOZALASH" tugmasi bu yerdan olib tashlanadi** (sozlamalarga ko'chadi). |
| `08-dokon` | `ShopScene` | Chapda personaj, tanlangan buyum darhol boshida; pastda nom va narx/KIYISH tugmasi. O'ngda tablar (Shapkalar, Tanklar, **Izlar**) va 3×2 kartalar, noyoblik rangida nur. Yangi rasmlar: `assets/hat_*.png` → `public/party/shop/`. Do'kon mantiqi o'zgarmaydi, faqat ko'rinish. **Muhim:** uchinchi tab — g'alaba effekti emas, **iz (trail)**: o'yinchi yurganda orqasida qolib, asta yo'qoladigan iz (uchqunlar, yulduzchalar, olov, pufakchalar va h.k.). Mini-o'yinlarda personaj harakatlanganda chiziladi. |
| `10-onlayn-xona` | `app/games/infinity-party/online` | Xona kodi (katta), Nusxa / Ulashish; 4 o'rin (bo'sh — punktir, "Kutilmoqda"); o'ngda o'yin, almashtirish, botlar, BOSHLASH. |
| `11-bitta-wifi` | `app/games/infinity-party/lan` (`LanPlay.tsx`) | "Xona ochish / Skaner qilish" tanlovi, oq fonda QR, ostida bitta qisqa jumla; o'ngda o'yinchilar ro'yxati, o'yin, BOSHLASH. LAN mantiqi o'zgarmaydi. |
| `12-turnir-kubok` | `TourCupScene` (+ `PlayersScene` tour rejimi) | Tepada **avval** o'yinchilar soni (1P–4P) va Botlar; keyin 4 kubok kartasi. Chempionat kartasi ichida 5/7/9. Pastda xulosa satri va BOSHLASH. |
| `13-turnir-baraban` | `TourSpinScene` | 3 baraban, to'xtaganida sariq hoshiya va nom. Tepada kubok va nomi. |
| `14-turnir-bosqich` | `TourStepScene` | 2×2 bo'lak, o'yinchi rangida: o'rin, +ochko, jami. 1-o'rinda tanga yomg'iri, oxirgisida pomidor/dog'. Tepada "3/7" va nuqtalar progressi, pastda keyingi o'yin + taymer halqasi + DAVOM. |
| `15-turnir-yakun` | `TourResultsScene` | Nurli fon, chempion kubok bilan, o'ngda yakuniy jadval, mukofot, uy tugmasi + YANA TURNIR. |
| `16-oyin-natijasi` | `core/match.ts` `showResults` | "G'OLIB!", tojli g'olib, tanga va XP; pastda qolganlar; tugmalar: uy, "Boshqa o'yin", YANA. |
| `17-tank-tanlash` | `TankPickScene` | 3 rejim kartasi (ikonka + bir qator izoh), "Xarita" + Tasodifiy, 4×2 xarita kartalari (mavjud `drawTankMinimap`), pastda xulosa + BOSHLASH. |
| `18-sozlamalar` | `ui/settings.ts` | Ovoz va musiqa slayderlari, bot darajasi (Oson/O'rta/Qiyin), Tebranish, To'liq ekran, pastda qizil "Statistikani tozalash" (tasdiqlash oynasi bilan). |
| `19-kunlik-bonus` | `ui/rewards.ts` | 5 kun kartasi: olingan (yashil belgi), bugun (sariq hoshiya), qulflangan (xira); 5-kun katta sovg'a. OLISH tugmasi. |
| `20-omad-gildiragi` | `ui/rewards.ts` | 8 bo'lakli rangli g'ildirak (qiymatlar o'yindagidek), tepada ko'rsatkich, o'rtada tanga. O'ngda nom, qisqa izoh, holat va AYLANTIRISH. |

## 5. Ish tartibi (har bosqich — alohida commit, `[skip netlify]`)

1. Rubik shrifti (lokal) + `ui/kit.ts` + fon funksiyalari.
2. `topNav` + `TitleScene` + BIRGA modal.
3. `MenuScene` + `PlayersScene` + botlar savoli.
4. `StatsScene` → 3 tab (Profil, Reyting, Statistika).
5. `ShopScene` ko'rinishi.
6. Turnir: `TourCupScene`, `TourSpinScene`, `TourStepScene`, `TourResultsScene`.
7. `showResults`, `TankPickScene`.
8. Sozlamalar, kunlik bonus, g'ildirak panellari.
9. Onlayn va LAN sahifalari (React).
10. Tekshiruv: har ekranni `?debug=1` bilan Playwright'da 1280×720 va telefon (gorizontal 844×390) o'lchamida skrinshot qilib, `screens/` dagi rasm bilan yonma-yon solishtiring. Offline rejimda ham ochib ko'ring. Har bosqich oxirida skrinshotlarni hisobotga qo'ying.

Har bosqichdan keyin: nima o'zgardi, qaysi fayllar, skrinshotlar va qolgan muammolar.
