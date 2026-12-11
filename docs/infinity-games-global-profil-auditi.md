# Infinity Games — global profil va hisob tizimi auditi

**Audit doirasi.** Asosiy Infinity Games sayti. Infinity Party faqat sayt bilan hisob va ma’lumot almashadigan nuqtalarda ko‘rib chiqildi.

**Tekshirilgan holatlar.** GitHub main `9ce48a8`, dev `97cb174` va audit paytidagi commit qilinmagan lokal dev ishlanmasi. VPS’dagi aniq commit aniqlanmadi. Audit vaqtida VPS’dagi `GET /api/account` so‘rovi HTTP 200 va `{"available":false,"profile":null}` qaytardi. Kod bo‘yicha bu holatda Google kirish tugmasi chiqmaydi. Qaysi konfiguratsiya qiymati sabab bo‘lganini ochiq javobdan aniqlab bo‘lmaydi. Haqiqiy OAuth, ikki qurilmadagi ishlash va mobil brauzer sinovlari bajarilmagan.

## 1. Hozirgi arxitektura

| Qatlam | Identifikator va saqlash | Manba |
| --- | --- | --- |
| Sayt mehmoni | Shu origin’dagi brauzer localStorage yozuvlari. Sayt mehmoni uchun alohida server hisobi yaratilmaydi. | `src/lib/store.tsx` → `StoreProvider`, `src/app/profile/page.tsx` → `Profile` |
| Google hisobi | Google userinfo qaytargan `sub`, imzolangan `ig_google` cookie’si va `sub` xeshi ostida qurilma bo‘yicha JSON fayllar. | `src/lib/google-account.ts` → `getGoogleProfile`; `src/app/api/account/library/route.ts` → `PUT` |
| Party identifikatori | Socket.IO serverdagi sakkiz belgili `uid` va qurilma tokeni. `users.json` va `events/<uid>.json` fayllari. | `src/games/infinity-party/online/net.ts` → `connect`; `server/party-server/src/index.js` → `connection`, `save`, `eventsOf` |
| Telemetriya | Tasodifiy `ig_did`, oylik JSONL fayllar va admin statistika sahifasi. Google profilidan mustaqil. | `src/lib/stats.ts` → `track`; `src/app/api/stats/route.ts` → `POST`; `src/app/admin/stats/page.tsx` |

## 2. Mavjud hisob funksiyalari

- **Mavjud.** Hisobsiz o‘ynash, mehmon ismi va avatarini tahrirlash, sevimlilar, oxirgi o‘yinlar, yuklangan o‘yinlar va shu brauzerda 2048 partiyasini davom ettirish. Katta tugmalar va animatsiyani kamaytirish sayt sozlamalari. Sozlamalardagi ovoz tugmasi Party ovozini boshqaradi.
- **Qisman mavjud.** Google orqali birinchi va keyingi kirish bitta OAuth oqimida. Chiqish amali mavjud. VPS’da Google mavjudligi indikatori audit vaqtida o‘chiq edi. Commit qilingan kod Google bilan o‘yin vaqtini sinxronlaydi. Ism, avatar, sevimlilar va sayt sozlamalari sinxroni audit paytidagi lokal, commit qilinmagan ishlanmada.
- **Mavjud emas.** Global noyob foydalanuvchi nomi, sayt uchun email va parol, Apple yoki GitHub orqali kirish. Global profil sahifasidagi login va parol Party hisobiga tegishli.

**Kod.** `src/app/profile/page.tsx` → `Profile`, `AccountBox`; `src/app/my-games/page.tsx` → `MyGames`; `src/lib/store.tsx` → `toggleFav`, `pushRecent`, `setSetting`; `src/app/settings/page.tsx` → `Settings`; `src/lib/avatar.ts` → `fileToAvatar`, `setAvatar`.

## 3. Profil interfeysi auditi

Sahifada avatar, tahrirlanadigan ism, Mening o‘yinlarim havolasi, Google a’zolik bloki, umumiy vaqt va sessiyalar, turli o‘yinlar va sevimlilar soni ko‘rinadi. Party darajasi, eng ko‘p o‘ynalgan oltita o‘yin, Party login formasi va oxirgi o‘yinlar ro‘yxati ham bor.

- Google holati yuklanayotganida tugma vaqtincha mavjud emas deb ko‘rsatiladi. Kutubxona sinxronlash xatosi, offline holat va qurilma limiti uchun alohida tushuntirish yo‘q. Google va Party’ning alohida chiqish amallari bitta sahifada.
- `ProfileStats` Party holatini bir marta `loadStats()` bilan yuklaydi. Keyingi Party sinxronlashiga obuna bo‘lmagani sababli sahifa ochiq turganda yangi Party raqamlari ko‘rinmasligi mumkin.
- Mobil CSS qatorlarni o‘raydi, kartalarni avtomatik ustunlarga joylaydi va Party formasini 640 px dan pastda bir ustunga tushiradi. Ism 64 px, avatar 104 px, ism bloki kamida 220 px. Uzun ism, 320–375 px ekran, klaviatura va mobil rasm tanlashni amalda tekshirish kerak. Party formasidagi login va parol maydonlarida doim ko‘rinadigan label yo‘q.
- Vaqt ko‘rsatkichi yuklangan o‘yinning ko‘rinib turgan vaqtini o‘lchaydi. Birinchi hisobga olish uchun 5 soniya, odatiy checkpoint uchun 30 soniya. Faol bosish shart emas. Party sayt statistikasi uchun bitta katta o‘yin sifatida yuritiladi. Tarix o‘yinlar bo‘yicha oxirgi faollikdan tuziladi.

**Kod.** `src/app/profile/page.tsx` → `Profile`, `ProfileStats`, `AccountBox`; `src/components/Shell.tsx` → `UserChip`; `src/app/globals.css` → `.row`, `.kpis`, `.prof h1`, `.acc-form`, `.member-card`; `src/lib/usePlayTimer.ts` → `usePlayTimer`, `checkpoint`; `src/app/play/[id]/Player.tsx`; `src/app/games/infinity-party/PartyStage.tsx`; `src/app/my-games/page.tsx`.

## 4. Autentifikatsiya auditi

**Google.** `googleConfig()` client ID, client secret, kamida 32 belgili imzolash siri va ruxsatli origin talab qiladi. Start route tasodifiy state, PKCE S256 va 10 daqiqalik cookie ishlatadi. Callback state’ni tekshiradi, authorization code’ni access token’ga almashtiradi va userinfo’dan `sub` hamda ismni o‘qiydi. Email va Google avatari olinmaydi. Access token sessiya cookie’sida saqlanmaydi. Yetti kunlik sayt cookie’si HMAC-imzolangan, HttpOnly, SameSite=Lax va HTTPS’da Secure. Chiqish joriy brauzer cookie’sini o‘chiradi.

**Party.** Login 3–20 belgili kichik harf, raqam yoki pastki chiziqdan iborat. Parol 6–64 belgi. Salt bilan scrypt va vaqtga bog‘liq bo‘lmagan tekshiruv ishlatiladi. Har login uchun 10 daqiqada sakkiz xato urinish cheklanadi. Yangi qurilmaga token berilib, server xeshni saqlaydi. Asosiy token bilan birga oxirgi 12 qo‘shimcha qurilma tokeni saqlanadi. Saytdagi Party chiqish amali joriy qurilmadan chiqadi.

**Tiklash.** Google hisobini Google orqali tiklash mumkin. Sayt ichida sessiyalarni boshqarish yoki muqobil recovery topilmadi. Party uchun foydalanuvchiga ko‘rinadigan tiklash oqimi topilmadi. `account:set` eski parol bilan parol o‘zgartirishni qo‘llaydi, global profilda bunga forma yo‘q.

**Kod.** `src/lib/google-account.ts` → `googleConfig`, `seal`, `getGoogleProfile`; `src/app/api/account/google/start/route.ts` va `src/app/api/account/google/callback/route.ts` → `GET`; `src/app/api/account/route.ts` → `DELETE`; `server/party-server/src/index.js` → `hashPass`, `checkPass`, `tokenOk`, `account:set`, `account:login`; `src/games/infinity-party/online/net.ts` → `account`.

## 5. Ma’lumot saqlash va sinxronlash

**Commit qilingan versiya.** Brauzer umumiy `ig_play` dagi `n`, `ms`, `at` qiymatlari va `ig_account_device`ni serverga beradi. `PUT` shu qurilma faylini almashtiradi, keyin qurilmalardagi vaqt va sessiyalarni qo‘shadi, oxirgi vaqt uchun maksimumni oladi. Bir xil snapshot qayta yuborilsa, vaqt ikki karra qo‘shilmaydi. Eski yoki bo‘sh snapshot shu qurilma bo‘yicha oldingi natijani kamaytirishi mumkin. Yangi qurilmada muvaffaqiyatli Google kirishi serverdagi jami vaqtni qaytaradi. Ism, avatar, sevimlilar, `ig_recent` va sayt sozlamalari bu API orqali kelmaydi. **Kod.** `9ce48a8:src/lib/useLibrary.ts` → `usePlayLibrary`; `9ce48a8:src/app/api/account/library/route.ts` → `PUT`.

**Lokal ishlanma.** `accountScope()` bo‘yicha `ig_play:<scope>` va `ig_account_prefs:<scope>` ajratiladi. `importGuest()` birinchi Google hisobiga mehmon vaqti, sevimlilari va sozlamalarini ko‘chiradi. Ism, avatar va `ig_recent` ko‘chirilmaydi. Kirilgan hisobda oxirgi o‘yinlar `at`dan hisoblanadi. Server eski hisoblagichlarni maksimum bo‘yicha saqlaydi, sozlamalarni vaqt tamg‘asi bo‘yicha birlashtiradi va bitta jarayon ichida yozuvlarni navbatga qo‘yadi. `ig_library_import_owner` keyingi hisobga dastlabki mehmon nusxasini avtomatik berishni cheklaydi. **Kod.** `src/lib/google-account.ts` → `accountScope`; `src/lib/useLibrary.ts` → `importGuest`, `patch`, `refresh`; `src/lib/accountPreferences.ts` → `cleanPreferences`, `mergePreferences`; `src/app/api/account/library/route.ts` → `readDevice`, `updateLibrary`, `PUT`.

**Qurilmaga bog‘liq.** Offline yuklamalar, 2048 partiyasi va Party ovozi global hisob orqali sinxronlanmaydi. Serverga yetib bormagan mahalliy ma’lumot brauzer xotirasi o‘chirilganda yo‘qolishi mumkin. Telemetriya alohida. `send()` HTTP qabul qilinishini tekshirmaydi, shuning uchun u to‘liq sessiya jurnali sifatida ishlatilmasligi kerak. Profil sayt tashriflari, sayt bo‘ylab umumiy vaqt yoki kunlik faollik panelini ko‘rsatmaydi. **Kod.** `src/lib/pwa.ts`; `src/app/my-games/page.tsx`; `src/app/settings/page.tsx`; `src/lib/stats.ts` → `send`, `flush`, `track`.

## 6. Infinity Party bilan aloqa

- Sayt Google `sub` orqali, Party `uid + token` orqali aniqlanadi. Tasdiqlangan bog‘lash, bog‘lanishni uzish yoki `sub ↔ uid` jadvali topilmadi.
- Mehmon nomi va avatari umumiy `ig_name` va `ig_avatar` kalitlaridan foydalanadi. Sayt tahriri faol Party ulanishiga yuborilishi, Party sessiyasi esa shu kalitlarga yozishi mumkin. Lokal Google tahrirlari alohida prefs orqali yuradi. `AccountBox` profil ochilganda Party ulanishi va sinxronlashini boshlaydi.
- Party’da yangi login joriy `uid`ga biriktiriladi. Mavjud login boshqa `uid`ga o‘tadi va `resetSyncState()` mahalliy natijalarni yangi hisobga yuborishga belgilaydi. Mahalliy hodisalar boshqa odamga tegishli bo‘lsa, hisoblararo aralashish mumkin. Serverdagi hodisa ID deduplikatsiyasi egalikni isbotlamaydi.
- Bir Google sub doim bir xil sayt kutubxonasiga olib boradi, turli Google hisoblari alohida. Party tokeni yo‘qolsa yoki mos kelmasa yangi mehmon uid paydo bo‘lishi mumkin. Noyob login bir kishining bir nechta Party hisobiga ega bo‘lishini cheklamaydi.

**Kod.** `src/app/profile/page.tsx` → `saveName`, `saveAvatar`, `AccountBox`; `src/lib/avatar.ts` → `setAvatar`; `src/games/infinity-party/online/net.ts` → `connect`, `bind`, `switchIdentity`, `account`; `src/games/infinity-party/online/statsync.ts` → `resetSyncState`, `syncStats`; `server/party-server/src/index.js` → `connection`, `account:set`, `stats:sync`.

## 7. Xavfsizlik va ishonchlilik

### Koddan tasdiqlangan

| Topilma | Ta’sir va manba |
| --- | --- |
| Commit qilingan global vaqt hisoblarga ajratilmagan | Bir brauzerdagi `ig_play` ketma-ket kirgan ikki Google hisobiga yuborilishi mumkin. Eski snapshot qurilma faylini almashtirishi mumkin. `9ce48a8:src/lib/useLibrary.ts` → `refresh`; `9ce48a8:src/app/api/account/library/route.ts` → `PUT`. |
| Chiqish sessiyani serverda bekor qilmaydi | Google cookie va Party mahalliy tokeni olib tashlanadi. Server tomonida ularga mos bekor qilish yo‘li yo‘q. `src/app/api/account/route.ts` → `DELETE`; `src/lib/google-account.ts` → `getGoogleProfile`; `src/games/infinity-party/online/net.ts` → `account.logout`. |
| O‘yin vaqti mijozga ishonadi | O‘yin ID va raqamlar validatsiyasi bor, haqiqiy o‘yin bo‘lgani tasdiqlanmaydi. Shaxsiy taxminiy statistika sifatida ishlatilishi mumkin. `src/app/api/account/library/route.ts` → `cleanPlay`, `PUT`; `src/lib/usePlayTimer.ts` → `checkpoint`. |
| Party tokeni mahalliy xotirada, umumiy ism va avatar chiqishda qoladi | Shu origin’dagi skript tokenni o‘qiy oladi. Chiqishdan keyingi Party mehmoni eski ism yoki avatarni olishi mumkin. Faol XSS tasdiqlanmagan. `src/games/infinity-party/online/net.ts` → `LS`, `token`, `bind`, `account.logout`. |
| Lokal profil validatsiyasida tafovut bor | UI ismni 16 belgiga qisqartiradi, server 64 gacha qabul qiladi. Avatar uchun shakl va uzunlik tekshiriladi, haqiqiy format va o‘lcham dekodlab tekshirilmaydi. `src/app/profile/page.tsx` → `saveName`, `pick`; `src/lib/accountPreferences.ts` → `cleanPreferences`. |

Kutubxona yozuvi imzolangan sessiya va mos Origin talab qiladi. Hisob katalogi mijoz bergan ID’dan olinmaydi, sessiyadagi sub’dan hosil qilinadi. Lokal ishlanma mos scope’ni ham tekshiradi. Boshqa global hisob katalogiga yozishga ruxsat beradigan kod topilmadi. `ig_adm` faqat interfeys belgisi. Admin layout `isAdmin()` orqali serverda ruxsatni tekshiradi. **Kod.** `src/app/api/account/library/route.ts` → `PUT`; `src/lib/admin.ts` → `isAdmin`; `src/app/admin/layout.tsx`.

### Sinov talab qiladigan holatlar

- Tablararo hisob almashishi, sessiya aniqlanguncha taymer, ikki tab yozuvi va kechikkan sinxronlash javobi. `src/lib/useGoogleProfile.ts` → `refresh`; `src/lib/useLibrary.ts` → `refresh`, `onStorage`; `src/lib/usePlayTimer.ts` → `checkpoint`.
- Bir nechta server jarayoni, VPS qayta ishga tushishi, disk to‘lishi, backup’dan tiklash, 32 qurilma chegarasi va imzolash sirini rotatsiya qilish. Lokal scope imzolash siriga bog‘langan. `src/app/api/account/library/route.ts` → `writes`, `readDevice`, `updateLibrary`; `src/lib/google-account.ts` → `accountScope`.
- Haqiqiy OAuth callback, sessiya muddati, ikki qurilmada sinxronlash va mobil profil. `tests/library.spec.ts` mehmonning 2048 tarixi va saqlangan partiyasini, lokal test esa sozlamalar merge’ini qamrab oladi. `docs/PLATFORM.md` VPS qo‘lda tekshirishini hujjatlashtiradi.

## 8. Yetishmayotgan funksiyalar

- Barqaror ichki sayt userId, sessiyalar ro‘yxati va ularni bekor qilish.
- Mehmon ma’lumotlarini ko‘rib chiqib, rozilik bilan bir marta import qilish.
- Google va Party hisobini tasdiqlab bog‘lash, bog‘lanish holatini ko‘rish va uzish.
- Oxirgi muvaffaqiyatli sinxronlash vaqti, aniq xato holati va qayta urinish.
- Hisob ma’lumotlarini eksport qilish va o‘chirish. Global faoliyat tarixi uchun alohida saqlash va maxfiylik qoidalari.

## 9. Tavsiya etilgan global hisob arxitekturasi

Sayt uchun doimiy ichki `userId` va noyob `(provider, subject)` yozuvi bo‘lsin. Ism va avatar tahrirlanadigan maydonlar bo‘lsin. Sessiya serverda bekor qilinadigan identifikator bilan yuritilsin. Mehmon rejimi saqlansin.

Sayt ism, avatar, sevimlilar, sayt sozlamalari, oxirgi o‘yinlar va o‘yin vaqtiga egalik qiladi. Party UID, do‘stlar, mini-o‘yin natijalari, turnir va o‘yin progressiga egalik qiladi. Offline yuklama va lokal partiyalar qurilmaga tegishli. Sayt Party xulosasini ikkala hisob egaligi tasdiqlangandan keyin bog‘langan UID’dan o‘qisin.

Import tranzaksiya va takrorlanmas import ID’si asosida yuritilsin. O‘yin vaqtida sessiya yoki checkpoint ID’si ishlatilsin. Profil tahrirlarining tartibi brauzer soatiga bog‘lanib qolmasligi uchun server reviziyasi ishlatilsin.

## 10. Ustuvor amalga oshirish rejasi

| Daraja | Ish va qabul mezoni |
| --- | --- |
| P0 | VPS Google sozlamalari, callback va ma’lumot katalogini tekshirish. Sinov hisobida Google kirishi va chiqishi ishlashi, qayta ishga tushirishdan keyin kutubxona saqlanishi kerak. |
| P0 | Hisoblararo ma’lumot aralashishi va eski snapshot muammosini yechish. A va B hisobi mustaqil qolishi, eski snapshot jami vaqtni pasaytirmasligi, takroriy import vaqtni ko‘paytirmasligi kerak. |
| P1 | Ichki userId, sessiyani bekor qilish va kutubxona sinxroni. Ikki qurilmada profil maydonlari mos kelishi, offline tahrir saqlanishi va bekor qilingan sessiya yozuv yubora olmasligi kerak. |
| P1 | Ikki tomonlama tasdiqlangan Party bog‘lanishi. Bog‘langan uid yashirin o‘zgarmasligi va bog‘lanish uzilganda Party progressi saqlanishi kerak. |
| P2 | Profil holatlari va mobil UX. Yuklanish, offline, xato va qurilma limiti alohida ko‘rinsin. 320–375 px ekranda uzun ism, avatar va hisob amallari tekshirilsin. |

Audit o‘qish bilan cheklandi. Amalga oshirish alohida tasdiqdan keyin boshlanadi.
