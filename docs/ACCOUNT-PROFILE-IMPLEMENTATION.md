# Infinity Games va Infinity Party hisoblari

## Qayta audit

GitHub audit boshida main `9ce48a8`, dev `b2d5582` edi. Lokal dev `97cb174` va commit qilinmagan profil sinxronlash ishlanmalariga ega edi. GitHub’dagi keyingi ikki dev commiti audit hujjatlaridan iborat. VPS’dagi ochiq `GET /api/account` javobi `available:false` bo‘ldi. Ochiq bosh sahifa `9ce48a8134-mxh8eyn6` build identifikatorini ko‘rsatdi. Uning Git prefiksi tekshirilgan main bilan mos. VPS’dagi checkout, fayl ruxsatlari, ma’lumot katalogi, backup va Google sozlamalarining tarkibi masofadan tasdiqlanmadi.

```mermaid
flowchart LR
  G[Sayt mehmoni] --> Guest[Mahalliy sayt kutubxonasi]
  O[Google OAuth] --> N[Next.js hisob API]
  N --> Lib[Qurilma bo‘yicha sayt kutubxonasi]
  N --> Id[Ichki userId, provider identifikatori, sessiyalar va party-links.json]
  P[Party brauzer profili] --> J[UID bo‘yicha mahalliy progress va hodisalar]
  J --> S[Party Socket.IO sessiyasi]
  S --> E[Party UID bo‘yicha hodisalar fayli]
  N <-->|Bir martalik imzolangan tasdiq| S
```

| Qism | API va saqlash |
| --- | --- |
| Global sayt | `GET/DELETE /api/account`, `GET /api/account/google/start`, `GET /api/account/google/callback`, `PUT /api/account/library`. Mehmon ma’lumoti `ig_name`, `ig_avatar`, `ig_favs`, `ig_recent`, `ig_settings`, `ig_play`. Lokal ishlanmada `ig_play:<scope>`, `ig_account_prefs:<scope>`, `ig_account_device`. Server kutubxonasi `IG_ACCOUNT_DATA_DIR` ostida. |
| Party | Socket autentifikatsiyasi `ig_uid` va `ig_token`, `account:set`, `account:login`, `stats:sync`. `DATA_DIR/users.json` va `DATA_DIR/events/<uid>.json`. Lokal Party statistikasi, tanlangan personaj, shop, hamyon va bonus holati UID bilan ajratiladi. |
| Qurilma | Offline keshlari va o‘yin ichidagi lokal saqlanmalar. Google yoki Party hisobiga avtomatik import qilinmaydi. |

**Yuqori xavf.** Hisob almashganda natijalarni yangi UID’ga yuborish, tasdiqlanmagan hodisani navbatdan tushirish va server tomonda sessiya bekor qilinmasligi.

**O‘rta xavf.** Eski snapshot, bir nechta tabda umumiy snapshot yozuvi, mijozga ishonadigan o‘yin natijalari va fayl omborining disk yuklanishi.

**Tekshirish kerak.** Haqiqiy OAuth, reverse proxy origin, restart, backup va migratsiya, ikki fizik qurilma va tor mobil ekran.

## Hisoblarni ajratish va Party sync

- Global Google scope uchun avtomatik guest import o‘chirildi. Asl guest kalitlari saqlanadi. Profil orqali rozilik bilan ismi, avatar, sevimlilar, sozlamalar va tarix import qilinadi. Import ID qurilma snapshot’ida saqlanadi. Tarix ilgari o‘sha qurilmadan eski versiyada yuborilgan bo‘lishi mumkin, shuning uchun import vaqtni qo‘shish o‘rniga qurilma qiymatini konservativ birlashtiradi.
- Party lokal statistika, jarayon navbati, personaj, coin, shop, daily va wheel holati UID bo‘yicha ajratiladi. Eski yozuvlar birinchi aniqlangan joriy mahalliy egaga nusxalanadi, asl kalitlar saqlanadi. Ularning oldingi tozaligi kuzatilmagan. Birinchi Party mehmon UID’si joriy offline mehmon yozuvlarini saqlab qoladi. Mavjud boshqa UID’ga kirishda uning ustiga mehmon yoki oldingi hisob natijasi ko‘chirilmaydi.
- Party hodisalari alohida lokal journal kalitlariga yoziladi. Server UID’ni socket sessiyasidan oladi va mijoz scope’i bilan solishtiradi. Server 500 tadan qabul qiladi, fayl atomar almashtirilgach aniq ID ro‘yxatini qaytaradi va takroriy ID’ni qayta hisoblamaydi. Client faqat tasdiqlangan ID’larni navbatdan chiqaradi. Yangilangan client eski serversiz javobni tasdiq deb qabul qilmaydi. Yangi server egasi ko‘rsatilmagan eski client yozuvini rad etadi va uning navbati saqlanadi.
- Web Locks mavjud bo‘lsa, bir xil Party scope’dagi sync tablar orasida navbatlanadi. Offline yozuvlar va UID nusxalari brauzerda saqlanadi. Tarmoq qaytishi, fokus va keyingi urinishlarda navbat qayta ishlanadi.
- Party serveri deduplikatsiya uchun ilgari qabul qilingan ID’larni hodisalar bilan saqlaydi. Eski limitdan avval o‘chirilgan ID’lar tiklanmaydi. Faylning katta akkauntlarda o‘sishi va disk sig‘imini ishlab chiqarishdan oldin yuk sinovida baholash kerak. Bir DATA_DIR’ga bitta Party server yozuvchisi kerak.

## Autentifikatsiya va bog‘lash

- Google subject asosida yaratilgan ichki userId identifikator faylida saqlanadi. Eski kutubxona manzili saqlanadi. Sayt cookie’si tasodifiy token, serverda esa uning HMAC kaliti ostida yetti kunlik sessiya yozuvi bor. Chiqish joriy sessiyani bekor qiladi. Eski imzolangan cookie’li foydalanuvchi qayta kiradi. Party chiqishi joriy qurilma token xeshini saqlashdan olib tashlaydi.
- Sayt va Party serveriga bir xil, serverga xos `IG_PARTY_LINK_SECRET` sozlanadi. Sayt userId uchun ikki daqiqalik challenge yaratadi. Party uni login va haqiqiy socket tokeni bor hisob uchun imzolaydi. Sayt tegishli sessiya va bir martalik challenge’ni tekshiradi. Bitta userId bitta UID’ga bog‘lanadi. UID ikkinchi global hisobga ulanmaydi. Unlink sayt yozuvini olib tashlaydi va Party ma’lumotiga yozmaydi.
- Fayl reyestri parallel yozuvlarni eksklyuziv lock bilan rad etadi. Process to‘xtab qolib `party-links.json.lock` qolsa, yozuv amallari bloklanadi. Operator avval yozuvchi jarayon yo‘qligini tekshirib, keyin lock holatini tiklashi kerak.
- Global UI bog‘langan Party UID va bog‘lash paytidagi ismni ko‘rsatadi. Party profilida UID, coin, navbat soni va link holati ko‘rinadi. Bog‘langan boshqa qurilmadagi Party statistikasining to‘liq xulosasi hali global profilga olib kelinmaydi.

## Progress va qolgan ishlar

Yangi match va turnirlar barqaror natija ID’sini ishlatadi. Yangi duranglar g‘alaba hisoblanmaydi. Eski hodisalardagi XP qoidasi migratsiyada saqlanadi. Lokal coin hamyonida boshlang‘ich balans va tranzaksiyalar mavjud. Takroriy match/turnir ID’si coin bermaydi. Shop, daily va lucky wheel qiymatlari saqlandi. Onlayn natija shaklini server tekshiradi. Xona egasida o‘ynaladigan simulyatsiya hali serverda to‘liq qayta hisoblanmaydi.

Qolgan tekshiruvlar va kengaytmalar:
- Haqiqiy OAuth, ikki Chrome qurilmasi, tor mobil viewport va VPS restart.
- Mijoz soati o‘zgarganida global sozlamalar uchun server reviziyasi va sayt taymerining tablararo jurnali.
- Mahalliy shop va reward yozuvlarini parallel tablarda atomar qilish, server tasdiqlagan onlayn mukofotlar va aniq audit jurnali. Onlayn match uchun to‘liq server-side verification alohida loyiha.
- VPS backup va eski client bilan rollback sinovi, katta hisoblar uchun fayl saqlash yuk sinovi, eski sessiya yozuvlari uchun rejalashtirilgan tozalash.

## Migratsiya va VPS

Aloqa konfiguratsiyasi va deploy commitini operator tekshiradi. Ishlab turgan `IG_ACCOUNT_DATA_DIR` va Party `DATA_DIR` kataloglari uchun backup yaratish va tiklash sinovi kerak. Server va sayt build’i birgalikda chiqarilishi, eski client esa yangi JS’ni olishi kerak. Lokal legacy kalitlar rollback uchun saqlanadi. Rollback qilingan eski client yangi scope yozuvlarini o‘qimaydi. Shuning uchun rollbackdan oldin yangi mahalliy yozuvlarni eksport qilish rejasi va qurilmalararo sinov kerak. Maxfiy qiymatlar logga chiqarilmaydi. Ushbu ish doirasida VPS deploy yoki ma’lumot migratsiyasi bajarilmadi.

## O‘zgargan fayllar

Asosiy sayt va autentifikatsiya

- `.env.example`
- `src/app/api/account/route.ts`
- `src/app/api/account/google/start/route.ts`
- `src/app/api/account/google/callback/route.ts`
- `src/app/api/account/library/route.ts`
- `src/app/api/account/party/route.ts`
- `src/lib/google-account.ts`
- `src/lib/useLibrary.ts`
- `src/lib/store.tsx`
- `src/lib/avatar.ts`
- `src/app/profile/page.tsx`
- `src/app/globals.css`
- `src/app/play/[id]/Player.tsx`

Party serveri va mijoz

- `server/party-server/.env.example`
- `server/party-server/src/index.js`
- `src/app/games/infinity-party/lan/LanPlay.tsx`
- `src/games/infinity-party/core/{partyStorage,coins,match,names,record,shop,stats,tournament}.ts`
- `src/games/infinity-party/core/MatchScene.ts`
- `src/games/infinity-party/minigames/bounce-arena/BounceArenaScene.ts`
- `src/games/infinity-party/minigames/crazy-run/CrazyRunScene.ts`
- `src/games/infinity-party/online/{net,statsync,sync}.ts`
- `src/games/infinity-party/scenes/{StatsScene,TourResultsScene}.ts`
- `src/games/infinity-party/ui/rewards.ts`

Testlar

- `server/party-server/test/account.js`
- `tests/global-session.spec.ts`
- `tests/party-account-isolation.spec.ts`
- `tests/library.spec.ts`
- `tests/party-settings.spec.ts`
- `tests/shop.spec.ts`

Audit boshidan mavjud ishlanmada import va deploy tafsilotlari uchun `docs/PLATFORM.md` yangilandi. `src/app/games/infinity-party/PartyStage.tsx`, `src/app/settings/page.tsx`, `src/components/Shell.tsx`, `src/lib/accountPreferences.ts`, `src/lib/useGoogleProfile.ts` va `src/lib/usePlayTimer.ts` ishchi nusxada saqlandi.

## Sinov natijalari

| Tekshiruv | Holat |
| --- | --- |
| Party server hisobi, ikki Socket.IO mijoz, noto‘g‘ri scope, 501 hodisa, qisman tasdiq va takroriy ID | PASSED |
| Party qurilma tokenini bekor qilish, boshqa qurilma sessiyasi va natijalarini saqlash | PASSED |
| Party server smoke, do‘stlik, taklif, xona, input, qayta ulanish va host almashishi | PASSED |
| Lokal Next.js API orqali sayt sessiyasi, import takrori, logout va muddati o‘tgan sessiya | PASSED |
| Lokal sayt va Party serveri bilan bir martalik proof, begona sessiya, parallel tasdiq, bir UID uchun bitta bog‘lanish va unlink | PASSED |
| Google A/B scope, 2048 guest tarixi, 320 px profil, Party scope, match/coin deduplikatsiyasi va yangi durang | PASSED |
| 2048 offline qayta ochilishi va fayl qayta yuklanishi | PASSED |
| Shop xaridi, yaroqsiz eski yozuvdan tiklanish va tank/hat renderi | PASSED |
| Infinity Party offline o‘yini, Speed Tap/Magnets/Color Claim, daily/wheel | PASSED, bitta worker’da. Ikki worker bilan dastlab kutish timeoutlari kuzatildi. |
| VPS’da haqiqiy Google OAuth va ishlab turgan tizimda account linking | BLOCKED, ochiq account route Google konfiguratsiyasini mavjud emas deb qaytardi. |
| Ikki fizik qurilma, haqiqiy mobil brauzer, taymer/hamyon parallel tab yozuvlari, backup va VPS restart | NOT RUN |
| Host o‘yin natijasini mustaqil server simulyatsiyasi bilan tasdiqlash | NOT RUN, host arxitekturasida bunday server simulyatsiyasi mavjud emas. |

Lokal sessiya va linking testlari uchun alohida vaqtinchalik sayt katalogini `IG_ACCOUNT_DATA_DIR` va `IG_ACCOUNT_TEST_DATA_DIR`ga bering. Next.js uchun `IG_ACCOUNT_ORIGIN=http://127.0.0.1:3311` va lokal test qiymatlari kerak. Party serverini boshqa vaqtinchalik `DATA_DIR` bilan ishga tushirib, URL’ini `IG_ACCOUNT_TEST_PARTY_URL`ga bering. Sayt va Party serveri bitta sinov `IG_PARTY_LINK_SECRET` ishlatsin. Test fixture’lari lokal sessiya yozuvlarini yaratadi va Google provayderiga chiqmaydi.

Yakuniy ishchi nusxa uchun `npm run lint`, `npm run typecheck` va `npm run build` — PASSED. Yakuniy build’da global sessiya, Party bog‘lash, kutubxona va profil izolyatsiyasi bo‘yicha 7 ta Playwright testi qayta o‘tkazildi — PASSED. Kengroq 15 testlik parallel urinishda 12 ta test o‘tdi. Uchta Party grafik testi bir worker bilan qayta ishlatilganda o‘tdi.
