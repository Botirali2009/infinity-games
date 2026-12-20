# Infinity Party — ish holati

bajarildi: UI 10/10 — barcha ekranlarni yakuniy tekshirish

keyingisi: Do‘kon tizimi — docs/design/shop/README.md dagi birinchi bosqich

## UI 1/10 hisoboti

- Rubik 500–900 normal va italic WOFF2 fayllari OFL litsenziyasi bilan saqlandi. Phaser yuklash sahnasi shriftlar tayyor bo‘lishini kutadi. Infinity Party offline manifestiga ikkala shrift kiritildi.
- `ui/kit.ts` umumiy shisha panel, tugma, tab, ikonka, tanga paneli, modal, toggle, slider va fon funksiyalarini beradi. Mavjud ichki sahnalar umumiy xira fondan foydalanadi. Xira tekstura bir marta hisoblanadi va qayta ishlatiladi.
- Ko‘rish uchun `/games/infinity-party?debug=1`ni ochib, **O‘YNASH** orqali tanlash menyusiga o‘ting.

![UI 1 — desktop](design/party-ui/reports/stage-01-1280x720.jpg)

![UI 1 — telefon, gorizontal](design/party-ui/reports/stage-01-844x390.jpg)

Tekshiruvlar o‘tdi — lint, typecheck, production build va Chromium’da ikkala viewport. Desktop sinovida Infinity Party yuklab olindi, internet uzildi va menyu ikkala Rubik fayli bilan qayta ochildi.


## UI 2/10 hisoboti

- Bosh menyuda Asosiy, O‘yinlar, Turnir va Do‘kon tablari, o‘ngda joriy tanga, bonus, g‘ildirak, sozlama va tanlangan personaj avatari ko‘rinadi. Profil avatar orqali ochiladi.
- Pastda O‘YNASH, TURNIR va BIRGA joylashdi. BIRGA oynasidan Onlayn va Bitta Wi-Fi sahifalariga o‘tiladi. X yoki Escape oynani yopadi.
- Asosiy o‘zgarishlar `TitleScene.ts`, `ui/topNav.ts` va `ui/kit.ts` fayllarida. To‘liq ekran tugmalari bosh menyuda avatar bilan ustma-ust tushmaydi.

| Ekran | Desktop 1280×720 | Gorizontal 844×390 |
| --- | --- | --- |
| Bosh menyu | [Skrinshot](design/party-ui/reports/stage-02-title-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-02-title-844x390.jpg) |
| BIRGA | [Skrinshot](design/party-ui/reports/stage-02-birga-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-02-birga-844x390.jpg) |

Tekshiruvlar o‘tdi — lint, typecheck, production build va 5 ta Playwright testi. Onlayn va LAN yo‘nalishlari, bonus, g‘ildirak, sozlamalar va do‘konga kirish tekshirildi. Desktopda internet uzilgandan keyin bosh menyu va BIRGA ochildi, O‘YNASH o‘yin tanlash ekraniga olib o‘tdi.


## UI 3/10 hisoboti

- O‘yin tanlashda to‘rt ustun, beshta toifa, vertikal surish va pastki xiralashish ishlaydi. O‘yinlar mavjud rasmlar va haqiqiy o‘yinchi limitlari bilan ko‘rsatiladi.
- 1P–4P kartalari tanlangan personajlardan foydalanadi. O‘yin limitidan yuqori kartalar qulflanadi. 2P va 3P uchun botlar oynasi ochiladi. Tank jangida tanlov xarita ekraniga olib o‘tadi.
- Asosiy fayllar `MenuScene.ts`, `PlayersScene.ts` va `ui/gamePlate.ts`. To‘liq ekran boshqaruvlari tanlash sahifalaridagi navigatsiyani yopib qo‘ymaydi.

| Ekran | Desktop 1280×720 | Gorizontal 844×390 |
| --- | --- | --- |
| O‘yin tanlash | [Skrinshot](design/party-ui/reports/stage-03-menu-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-03-menu-844x390.jpg) |
| O‘yinchilar soni | [Skrinshot](design/party-ui/reports/stage-03-players-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-03-players-844x390.jpg) |
| Botlar savoli | [Skrinshot](design/party-ui/reports/stage-03-bots-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-03-bots-844x390.jpg) |

Tekshiruvlar o‘tdi — lint, typecheck, production build va 4 ta Playwright regressiya testi. Chromium’da 1280×720 va 844×390 o‘lchamlarda ro‘yxat, toifalar, qulflar va bot tanlovi tekshirildi. Desktopda oflayn ishga tushirish va tank xaritasiga o‘tish ham tekshirildi.


## UI 4/10 hisoboti

- Profil personajning o‘z rangini va kiyilgan shapkasini ko‘rsatadi. Ism, daraja, XP, tanga, sevimli o‘yin va yutuqlar mavjud ma’lumotdan olinadi. Ro‘yxatdan o‘tgan Party hisobi tasdiqlanganda hisob belgisi chiqadi.
- Reytingda uch o‘rinli podium va to‘rtta personajning jadvali bor. Davr filtri barcha saqlangan natijalar yoki oxirgi yetti kunni ko‘rsatadi.
- Statistika ichida besh filtr bor. Umumiy ko‘rinishda sakkiz ko‘rsatkich va oxirgi besh o‘yin bor. Tozalash tasdiqlash oynasi bilan Sozlamalarga ko‘chdi.
- Asosiy fayllar `scenes/StatsScene.ts`, `ui/settings.ts`, `core/stats.ts` va `core/coins.ts`. Eski saqlangan tarix yozuvida tanga qiymati yo‘q bo‘lsa, uning o‘rnida chiziq chiqadi. Profil halqasi jami o‘yin va g‘alabalar sonidan birinchi va qolgan o‘rinlarni ko‘rsatadi.

| Ekran | Desktop 1280×720 | Gorizontal 844×390 |
| --- | --- | --- |
| Profil | [Skrinshot](design/party-ui/reports/stage-04-profile-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-04-profile-844x390.jpg) |
| Reyting | [Skrinshot](design/party-ui/reports/stage-04-ranking-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-04-ranking-844x390.jpg) |
| Statistika | [Skrinshot](design/party-ui/reports/stage-04-statistics-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-04-statistics-844x390.jpg) |

Tekshiruvlar o‘tdi — lint, typecheck, production build va 4 ta Playwright regressiya testi. 1280×720 va 844×390 o‘lchamlarda ism tahriri, personaj tanlash, sevimli o‘yinni ochish, reyting davri, besh filtr, tanga tarixi va tozalashni tasdiqlash tekshirildi. Desktopda bu oqim oflayn sinovdan o‘tdi.


## UI 5/10 hisoboti

- Chapda tanlangan personaj va buyum, o‘ngda 3×2 kartalar. Shapka xariddan oldin personaj boshida ko‘rinadi. Beshta berilgan PNG do‘kon ko‘rinishi uchun yuklanadi va oflayn to‘plamga kiradi.
- Mavjud shapkalar, tanklar, mashinalar va g‘alaba effektlarini xarid qilish, kiyish va yechish saqlangan. Kartada noyoblik, tanlov, kiyilgan holat va kunlik chegirma ko‘rinadi. Yurish izlari alohida do‘kon tizimi bosqichida.
- Asosiy fayllar `scenes/ShopScene.ts`, `scenes/PreloadScene.ts` va `tests/shop.spec.ts`.

| Ekran | Desktop 1280×720 | Gorizontal 844×390 |
| --- | --- | --- |
| Shapkalar | [Skrinshot](design/party-ui/reports/stage-05-hats-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-05-hats-844x390.jpg) |
| Tanklar | [Skrinshot](design/party-ui/reports/stage-05-tanks-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-05-tanks-844x390.jpg) |
| Xarid tasdig‘i | [Skrinshot](design/party-ui/reports/stage-05-purchase-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-05-purchase-844x390.jpg) |

Tekshiruvlar o‘tdi — lint, typecheck, production build va 4 ta Playwright testi. Xaridni ko‘rish, bekor qilish, tasdiqlash, sahifalash va bo‘limlar 1280×720 hamda 844×390 o‘lchamlarda sinovdan o‘tdi. Desktopda do‘kon oflayn ochildi. Berilgan PNG’larning ayrimlarida manbadagi xira fon izi ko‘rinadi.


## UI 6/10 hisoboti

- Turnir kubogini tanlash ekranida o‘yinchilar soni, botlar va Chempionatning 5/7/9 o‘yinlik variantlari bir joyda. Tasodifiy va Tank kubogida uchta baraban navbat bilan to‘xtaydi. Chempionat va 2×2 uchun mavjud o‘yin tanlash oqimi saqlangan.
- Raund natijasida o‘rin, qo‘shilgan ochko, jami ochko, keyingi o‘yin va taymer ko‘rinadi. Chiqish tasdig‘i ochiq paytda taymer to‘xtaydi. Yakunda kubok, jadval, mukofot va qayta boshlash boshqaruvi chiqadi.
- Asosiy fayllar `scenes/TourCupScene.ts`, `scenes/TourSpinScene.ts`, `scenes/TourStepScene.ts`, `scenes/TourResultsScene.ts` va `ui/tourUi.ts`.

| Ekran | Desktop 1280×720 | Gorizontal 844×390 |
| --- | --- | --- |
| Kuboklar | [Skrinshot](design/party-ui/reports/stage-06-cups-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-06-cups-844x390.jpg) |
| Barabanlar | [Skrinshot](design/party-ui/reports/stage-06-reels-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-06-reels-844x390.jpg) |
| Raund natijasi | [Skrinshot](design/party-ui/reports/stage-06-round-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-06-round-844x390.jpg) |
| Yakun | [Skrinshot](design/party-ui/reports/stage-06-results-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-06-results-844x390.jpg) |

Tekshiruvlar o‘tdi — lint, typecheck, production build va 4 ta mavjud Playwright testi. Turnir oqimi 1280×720 hamda 844×390 brauzer o‘lchamlarida sinovdan o‘tdi. Tank janglariga sinov natijalari uzatilib, uch raund, chiqishni bekor qilish, +65 tanga va qayta boshlash tekshirildi. Desktop sinovi oflayn bajarildi.


## UI 7/10 hisoboti

- Tank Battle ekranida uchta rejim, 4×2 xarita, Tasodifiy tanlov va alohida Boshlash tugmasi bor. Bayroq rejimida kichik xaritalarda bayroqlar ko‘rinadi.
- Raund natijasida g‘olib yoki durang, o‘rinlar, tanga va asosiy o‘yinchining XP’si ko‘rinadi. Oflayn raundda Uy, Boshqa o‘yin va Yana tugmalari bor. Mukofotlar mavjud qoidalar bo‘yicha hisoblanadi.
- Asosiy fayllar `scenes/TankPickScene.ts`, `core/match.ts` va `core/stats.ts`.

| Ekran | Desktop 1280×720 | Gorizontal 844×390 |
| --- | --- | --- |
| Tank xaritasi | [Skrinshot](design/party-ui/reports/stage-07-tank-pick-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-07-tank-pick-844x390.jpg) |
| O‘yin natijasi | [Skrinshot](design/party-ui/reports/stage-07-results-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-07-results-844x390.jpg) |

Tekshiruvlar o‘tdi — lint, typecheck, production build va 4 ta mavjud Playwright testi. 1280×720 va 844×390 o‘lchamlarida tasodifiy hamda qo‘lda xarita tanlash, xulosa, jangni boshlash, sinov natijalari orqali tanga va XP, durang, Yana, boshqa o‘yin va uy tekshirildi. Desktopdagi oqim oflayn sinovdan o‘tdi.


## UI 8/10 hisoboti

- Sozlamalarda ovoz va musiqa slayderlari, bot darajasi, telefon tebranishi, to‘liq ekran va statistikani tozalash tasdig‘i bor. Tebranish sozlamasi bonus, g‘ildirak va raund natijasi signallariga qo‘llanadi.
- Kunlik bonusda beshta kun ko‘rinadi. Olingan kun belgilangan, joriy kun ajratilgan, kelgusi kunlar qulflangan. Beshinchi kun sovg‘a bilan ko‘rsatiladi.
- G‘ildirakda oltin gardish, bo‘lak ichidagi yorug‘lik, sobit ko‘rsatkich va aylanadigan disk bor. Sovrin va kutish vaqti animatsiya boshlanishidan oldin saqlanadi. Mavjud sovrinlar va 5 soatlik kutish ishlatiladi.
- Asosiy fayllar `ui/settings.ts`, `ui/rewards.ts`, `ui/volumeSliders.ts` va `ui/haptics.ts`.

| Ekran | Desktop 1280×720 | Gorizontal 844×390 |
| --- | --- | --- |
| Sozlamalar | [Skrinshot](design/party-ui/reports/stage-08-settings-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-08-settings-844x390.jpg) |
| Kunlik bonus | [Skrinshot](design/party-ui/reports/stage-08-daily-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-08-daily-844x390.jpg) |
| Omad g‘ildiragi | [Skrinshot](design/party-ui/reports/stage-08-wheel-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-08-wheel-844x390.jpg) |

Tekshiruvlar o‘tdi — lint, typecheck, production build va 4 ta mavjud Playwright testi. 1280×720 hamda 844×390 o‘lchamlarda bonusni takroran olish, ovoz, bot darajasi, tebranish sozlamasi, tasdiqni bekor qilish, to‘liq ekran va g‘ildirak tekshirildi. Desktopda oflayn aylanish paytida oynani yopib qayta ochganda mukofot saqlandi. Telefon o‘lchamida tebranish sozlamasining saqlanishi tekshirildi.


## UI 9/10 hisoboti

- Onlayn xonada kod, Nusxa va Ulashish, to‘rtta o‘rin va o‘yin paneli bor. Xona egasi o‘yin, turnir yoki botlar sozlamasini tanlay oladi. Botlar sozlamasi yangi Party serverida xonaga va o‘yinga uzatiladi. Bitta o‘yinchida o‘yinning mavjud qoidasi bo‘yicha botlar ishlaydi.
- Bitta Wi-Fi ekranida Xona ochish va Skaner qilish, oq fondagi QR hamda to‘rt o‘rinli ro‘yxat yonma-yon turadi. Mavjud taklif va javob kodlari ishlatiladi. O‘yin tanlash va Boshlash o‘ng panelda.
- Asosiy fayllar `online/OnlineLobby.tsx`, `lan/LanPlay.tsx`, `lobby.module.css` va `server/party-server/src/index.js`.

| Ekran | Desktop 1280×720 | Gorizontal 844×390 |
| --- | --- | --- |
| Onlayn xona | [Skrinshot](design/party-ui/reports/stage-09-online-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-09-online-844x390.jpg) |
| Bitta Wi-Fi | [Skrinshot](design/party-ui/reports/stage-09-lan-1280x720.jpg) | [Skrinshot](design/party-ui/reports/stage-09-lan-844x390.jpg) |

Tekshiruvlar — lint, typecheck, production build va Party server smoke testi. Ikki brauzerda xona kodi, nusxalash, havola orqali kirish, tayyorlik, o‘yinni almashtirish, bot tugmasi va ikkala o‘yin sahifasiga o‘tish sinovdan o‘tdi. LAN’da taklif va javob QR’lari, kodni qo‘yish, o‘yin tanlash va egada o‘yinni ochish tekshirildi. Sinov muhitida WebRTC ICE nomzodlari yaratilmagani sabab ikki qurilmadagi LAN o‘yini va telefon kamerasi tekshirilmadi. Bot tugmasi ishlashi uchun mijoz va Party serveri birga yangilanishi kerak.

## UI 10/10 hisoboti

Playwright yordamida 20 ta ekran 1280×720 va 844×390 o‘lchamlarida qayta olindi. Quyidagi rasmlarda namuna, desktop va gorizontal telefon ko‘rinishi yonma-yon joylashgan.

| Ekranlar | Solishtirish |
| --- | --- |
| 01–05 · Bosh menyu, o‘yin va o‘yinchi tanlash, botlar, profil | [Skrinshotlar](design/party-ui/reports/stage-10-comparison-1.jpg) |
| 06–10 · Reyting, statistika, do‘kon, BIRGA va onlayn xona | [Skrinshotlar](design/party-ui/reports/stage-10-comparison-2.jpg) |
| 11–15 · Bitta Wi-Fi, kubok, baraban, raund va turnir yakuni | [Skrinshotlar](design/party-ui/reports/stage-10-comparison-3.jpg) |
| 16–20 · Natija, tank, sozlamalar, bonus va g‘ildirak | [Skrinshotlar](design/party-ui/reports/stage-10-comparison-4.jpg) |

- Infinity Party yuklab olinib, desktopda internet o‘chirilgan holda ochildi. Menyular, profil, do‘kon, turnir, tank tanlovi va bonus oynalari shu rejimda ishlatildi.
- Gorizontal o‘lchamda React xonalarining pastki boshqaruvlariga sahifani surib yetib boriladi. Phaser ekranlarida o‘yin nisbatini saqlash uchun yon qirralar ko‘rinadi.
- Reytingda personajlar natijalari, statistikada mavjud o‘yin ma’lumotlari, do‘konda amaldagi bo‘limlar ko‘rsatildi. G‘ildirak uchun oltin gardishli ko‘rinish ishlatildi.
- Onlayn sinovda ikkita brauzer haqiqiy mahalliy Party serveriga ulanib, bir xonadan o‘yin sahifasiga o‘tdi. LAN’da taklif va javob QR kodlari chiqdi. Brauzerlar WebRTC ICE nomzodlarini hosil qilmagani sabab ikki haqiqiy qurilma o‘yini va kamera skaneri ochiq tekshiruv bo‘lib qoldi.
- Bitta Wi-Fi sahifasi va xona egasining taklif QR kodi alohida oflayn sinovda ham ochildi.
- Ovoz va mukofot testlari yangi yorliq va oyna holatiga moslandi. G‘ildirak oynasi yopilib qayta ochilganda ikkinchi mukofot qo‘shilmasligi tekshirildi. Lint, typecheck, production build, 10 ta Playwright testi va Party server sinovi o‘tdi.
