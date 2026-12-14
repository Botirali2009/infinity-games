# Infinity Party — ish holati

bajarildi: UI 2/10 — yuqori navigatsiya, bosh menyu va BIRGA oynasi

keyingisi: UI 3/10 — MenuScene, PlayersScene va botlar savoli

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
