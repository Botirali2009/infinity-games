# Infinity Party profil tizimi auditi

**Asosiy xulosa.** Infinity Party’da lokal profil, XP, daraja, hamyon va statistika mavjud. Eng katta muammo — bitta brauzerdagi statistika hisoblar bo‘yicha ajratilmagan. Mavjud hisobga kirganda oldingi profilning natijalari ham yangi hisobga yuborilishi mumkin. Server hodisalarni saqlaydi, lekin ular to‘g‘ri o‘ynalgan matchdan kelganini tekshirmaydi.

Audit faqat Infinity Party o‘yini va xona serveri kodiga asoslangan. Jonli server va ikki qurilmali sinov o‘tkazilmagan. Oldingi topshiriqdan qolgan, commit qilinmagan sayt o‘zgarishlari auditga kiritilmagan.

## 1. Mavjud arxitektura

Quyidagi qisqa fayl yo‘llari `src/games/infinity-party/` katalogiga nisbatan berilgan. Server fayli to‘liq yo‘li bilan ko‘rsatilgan.

| Qatlam | Amaldagi ma’lumot oqimi | Manba |
|---|---|---|
| O‘yin profili | Bosh menyu va profil sahnasi ism, personaj, XP hamda statistikani brauzer xotirasidan o‘qiydi. | `scenes/TitleScene.ts` → `create`, `scenes/StatsScene.ts` → `create`, `profile` |
| Match natijasi | Sahna matchni yakunlaydi. `endMatch` natijani yozadi, so‘ng turnir oralig‘i yoki natijalar oynasini ochadi. | `core/MatchScene.ts` → `finish`, `core/finish.ts` → `endMatch`, `core/record.ts` → `recordMatch` |
| Lokal statistika | Har natija hodisa bo‘lib yoziladi. Profilni tez ochish uchun yig‘ma statistika alohida saqlanadi. | `core/stats.ts` → `recordLocal`, `push`, `applyMatch`, `rebuild` |
| Xona va hisob | Socket.IO serveri shaxsni UID va token bilan bog‘laydi. Xona egasining brauzeri o‘yinni hisoblaydi va mehmonlarga holat hamda natija yuboradi. | `online/net.ts` → `connect`, `account`, `online/start.ts` → `startOnline`, `launchHost`, `online/sync.ts` → `recordFromHost`, `server/party-server/src/index.js` → `connection`, `event` |
| Sinxronlash | Mijoz navbatdagi hodisalarni yuboradi, yetishmagan hodisalarni oladi va kerak bo‘lsa statistikani qayta hisoblaydi. | `online/statsync.ts` → `syncStats`, `startStatSync`, `server/party-server/src/index.js` → `stats:sync` |

## 2. Mavjud profil funksiyalari

- **Lokal profil.** Bosh menyuda personaj portreti, ism, daraja, XP chizig‘i va tanga balansi bor. Profil ekranida personaj almashtirish, ism tahriri, jami XP, o‘yinlar va g‘alabalar soni, eng ko‘p o‘ynalgan va eng ko‘p yutilgan o‘yin hamda yutuqlar ko‘rinadi. `TitleScene.ts` → `create`, `StatsScene.ts` → `profile`, `editName`.
- **Yutuqlar.** Birinchi g‘alaba, 10 g‘alaba, 5 ketma-ket g‘alaba, turnir chempionligi, onlayn g‘alaba, 10 xil o‘yin va 100 match kabi shartlar yig‘ma statistikadan hisoblanadi. Ochilgan sana, alohida yutuq yozuvi va mukofot mavjud emas. `StatsScene.ts` → `profile`.
- **Avatar qisman ulangan.** Xona serveri JPEG avatarni saqlab sessiyada qaytaradi. Infinity Party profili va bosh menyu tanlangan personaj portretini ko‘rsatadi. `online/net.ts` → `bind`, `account.setAvatar`, `server/party-server/src/index.js` → `profile:avatar`.
- **Hisobga kirish.** O‘yindagi «Hisob» tugmasi saytning `/profile` yo‘nalishini ochadi. Party sahnasida hisob holati, so‘nggi sinxronlash va yuborilmagan natijalar ko‘rsatilmaydi. `StatsScene.ts` → `profile`.

## 3. XP va daraja

| Hodisa | XP |
|---|---:|
| Birinchi o‘rin | 40 |
| Boshqa o‘rin | 15 |
| Turnir chempionligi | 100 |
| Har onlayn matchga qo‘shimcha | 5 |

XP `myWins`, `myMatches`, `tours.myChamps` va `online.matches`dan hisoblanadi. Oddiy lokal matchda P1 uchun, onlayn mehmon uchun esa uning o‘yinchi raqamiga qarab yoziladi. `core/stats.ts` → `xpOf`, `applyMatch`, `core/record.ts` → `recordMatch`, `online/sync.ts` → `recordFromHost`.

`levelOf` formulasi **50 × L × (L − 1)**. 2-daraja — 100 XP, 3-daraja — 300 XP, 4-daraja — 600 XP, 5-daraja — 1 000 XP. Har pog‘onada keyingi daraja narxi 100 XPga ortadi. Ikkinchi darajaga bitta turnir kubogi yoki uchta oddiy g‘alaba bilan chiqish mumkin. G‘alaba boshqa o‘ringa qaraganda qariyb 2,7 marta ko‘p XP beradi. Balansga baho berish uchun match davomiyligi va real foydalanuvchi natijalari kerak.

Bosh menyuda XP chizig‘i, profil ekranida pog‘ona talabi, joriy va jami XP ko‘rinadi. Ochiq profilga sinxronlash tugagach raqamni darhol yangilaydigan bog‘lanish topilmadi. `TitleScene.ts` → `create`, `StatsScene.ts` → `create`, `profile`, `online/statsync.ts` → `syncStats`.

`MatchScene.finish` bir sahna ishlashida `ended` bilan takroriy chaqiriqni to‘sadi. Server bir xil hodisa ID’sini deduplikatsiya qiladi. `recordLocal` har chaqiriqqa yangi ID yaratgani uchun bitta natijaning ikki alohida hodisaga aylanishidan himoya yo‘q. Oddiy qayta o‘ynashda bu takrorlanishi jonli sinovda tasdiqlanmagan. `core/MatchScene.ts` → `finish`, `core/stats.ts` → `recordLocal`, `newId`, server → `stats:sync`.

## 4. Personajlar va tangalar

**BOLT, RAY, BLAZE va MINT** statik konfiguratsiyada mavjud va tanlanadi. Bazaviy personajlar uchun sotib olish, ochish yoki egalik registri topilmadi. Profil tanlovi `ig_char`ga yoziladi. BOLT standart tanlov. `playerChars` tanlangan personajni lokal o‘yinda P1 qiladi. Onlayn xona tanlovi alohida va server bo‘sh personaj qoidasini qo‘llaydi. `config/characters.ts` → `CHARACTERS`, `core/stats.ts` → `localChar`, `setLocalChar`, `core/quick.ts` → `playerChars`, `quickConfig`, server → `freeCharacter`, `joinRoom`, `player:char`.

Jihoz va personaj tanlovi alohida. Kosmetika egaligi va jihoz holati `ip_shop_v1`da saqlanadi. Lokal `getShop` va `equip` egalikni tekshiradi. Server `equipmentFor` orqali ID’lar ro‘yxatini tekshiradi. Sotib olinganini tasdiqlovchi server registri topilmadi. `core/shop.ts` → `getShop`, `buy`, `equip`, `core/cosmetics.ts` → `lobbyPortrait`, `equippedVictory`.

| Tanga manbai | Amaldagi qoida |
|---|---|
| Oddiy lokal match | Bazasi o‘yinga qarab 8 yoki 12. O‘ringa qarab kamayadi. Lokal inson o‘yinchilarining mukofoti bitta qurilma hamyoniga qo‘shiladi. |
| Lokal turnir | Yakunda har bir inson o‘yinchining ochkosi ×3. Individual jadvaldagi birinchi inson uchun +20. Turnir raundlarida odatiy match tangasi berilmaydi. |
| Onlayn va LAN | `cfg.online` yo‘lida odatiy match yoki turnir tangasi berilmaydi. |
| Kunlik bonus | 20, 30, 50, 80, 150. Kun va ketma-ketlik lokal `ip_daily`da. |
| Omad g‘ildiragi | 10, 50, 20, 100, 15, 30, 25, 200. Og‘irlik `1 / √qiymat`, kichik sovrin ko‘proq tushadi. 5 soatlik sovish vaqti lokal `ip_wheel`da. |

Hamyon `ip_coins` yoki `ip_shop_v1.coins` orqali yuradi. Kunlik bonus va g‘ildirak takroriy bosishni o‘z oynasida to‘sadi. Ikki tab yoki qurilma uchun umumiy tranzaksiya ID’si hamda server tasdiqlaydigan balans yo‘q. Manbalar — `core/coins.ts` → `getCoins`, `addCoins`, `spendCoins`, `coinsFor`, `core/match.ts` → `showResults`, `core/finish.ts` → `endMatch`, `scenes/TourResultsScene.ts` → `create`, `ui/rewards.ts` → `dailyState`, `openDaily`, `wheelReadyIn`, `openWheel`.

## 5. Statistika va match tarixi

| Bo‘lim | Hozir hisoblanadi | Yetishmaydi yoki aniqlashtirish kerak |
|---|---|---|
| Umumiy | Shaxsiy match, g‘alaba, foiz, o‘rtacha o‘rin va eng uzun seriya | Durang, mag‘lubiyat va tark etilgan matchlarni alohida hisoblash |
| Mini-o‘yin | O‘ynalgan son, personaj bo‘yicha va shaxsiy g‘alabalar | Davomiylik, eng yaxshi natija va o‘rinlar taqsimoti profilga ulanmagan |
| Personaj | Ishtirok, g‘alaba, inson yoki bot bo‘lib yutish, o‘rtacha o‘rin | Hisob egasining natijalarini boshqa inson va botlardan ajratish |
| Turnir | Turnirlar soni, shaxsiy kubok, personaj chempionligi | Jamoaviy chempionlik, durang va alohida turnir tarixi |
| Onlayn | Match, g‘alaba, foiz va beshtagacha raqib natijasi | Raqib UID orqali aniqlanmaydi. Internet va LAN ajratilmagan. |
| Reyting va tarix | To‘rt personajning barcha vaqt yoki oxirgi 7 kunlik ochkosi. Lokal tarix 30 tagacha, ekranda oxirgi 5 tasi. | Global foydalanuvchilar reytingi va batafsil match arxivi |

Manbalar — `core/stats.ts` → `applyMatch`, `applyTour`, `highScores`, `scenes/StatsScene.ts` → `overview`, `ranking`, `characters`, `games`, `tours`, `online`.

## 6. Saqlash va sinxronlash

- **Brauzerda.** `ig_uid` va `ig_token` sessiya, `ig_name` va `ig_char` ism va personaj, `ig_avatar` rasm nusxasi uchun. `ip_events_v1` hodisalar, yuborilmaganlar va kursorni, `ip_stats_v1` yig‘ma statistikani saqlaydi. Hamyon, jihoz, kunlik bonus va g‘ildirak ham lokal. `online/net.ts` → `LS`, `token`, `switchIdentity`, `core/stats.ts` → `loadEvents`, `loadStats`, `core/coins.ts` → `wallet`, `ui/rewards.ts` → `read`, `write`.
- **Serverda.** `DATA_DIR/users.json` UID, ism, personaj, avatar, login, xeshlangan parol va tokenlar, do‘stlik ma’lumotlarini saqlaydi. `DATA_DIR/events/<uid>.json` statistik hodisalarni saqlaydi. Server XP va darajani alohida tasdiqlamaydi. Server → `save`, `eventsOf`, `flushEvents`, `stats:sync`.
- **Mehmon hisob ochsa.** `account.create` joriy UID’ga login va parol qo‘shadi. UID, do‘stlar va unga bog‘langan server tarixi saqlanadi. Mahalliy navbat keyingi sync’ga bog‘liq. `online/net.ts` → `account.create`, server → `account:set`.
- **Boshqa qurilmada kirsa.** Yangi token olinadi, sessiya profilni qaytaradi va sync ishga tushadi. Statistika ko‘chishi mumkin. Hamyon, jihoz, kunlik va g‘ildirak holati hisobga ulanmagan. `online/net.ts` → `account.login`, `switchIdentity`, `bind`, `online/statsync.ts` → `syncStats`.
- **Chiqish.** Brauzer tokeni va statistika nusxalari o‘chadi, yangi mehmon sessiyasi ochiladi. Kutayotgan hodisalarni avval yuborish bosqichi va serverdagi eski tokenni bekor qilish topilmadi. `online/net.ts` → `account.logout`.

## 7. Tasdiqlangan muammolar va ehtimoliy xavflar

### Kodda tasdiqlangan

| Ustuvorlik | Topilma | Dalil |
|---|---|---|
| Yuqori | Hisoblar aralashishi mumkin. Hisob almashtirilganda brauzerdagi barcha hodisalar yangi hisobga yuboriladigan deb belgilanadi. Oldingi hisobdan yuklangan hodisalar ham ro‘yxatda bo‘lishi mumkin. | `online/net.ts` → `switchIdentity`, `online/statsync.ts` → `resetSyncState`, `core/stats.ts` → `EV_KEY` |
| Yuqori | 500 tadan ortiq navbatda natijalar yo‘qolishi mumkin. Server bir so‘rovdan 500 tagacha hodisani oladi. Mijoz yubormoqchi bo‘lgan barcha ID’larni navbatdan olib tashlaydi. | `online/statsync.ts` → `syncStats`, server → `stats:sync` |
| Yuqori | Server XPga ta’sir qiluvchi hodisalarning haqiqiy matchga mosligini tasdiqlamaydi. ID, hodisa turi, vaqt va hajm tekshiriladi. | Server → `cleanEvent`, `stats:sync`, `event` |
| Yuqori | Durang g‘alaba va to‘liq g‘alaba XPsi sifatida sanalishi mumkin. `teamRows` durangda hammaga birinchi o‘rin beradi. `applyMatch` birinchi o‘rinni g‘alaba deb sanaydi. | `core/match.ts` → `teamRows`, `winnerTitle`, `core/stats.ts` → `applyMatch`, `xpOf` |
| O‘rta | Jamoaviy kubok statistikada to‘liq aks etmaydi. Oynada jamoa reytingi bor, yozuvga individual jadvaldagi bitta personaj yuboriladi. | `scenes/TourResultsScene.ts` → `create`, `core/tournament.ts` → `teamStandings`, `standings`, `core/record.ts` → `recordTourEnd` |
| O‘rta | Tarixdagi boshqa o‘yinchilar o‘rinlari indeksdan chiqariladi. Teng o‘rin tarixda yo‘qoladi. Shaxsiy o‘rin alohida saqlanadi. | `core/stats.ts` → `HistoryItem`, `applyMatch`, `StatsScene.ts` → `overview` |
| O‘rta | Ismdosh raqiblar birlashishi va ismi o‘zgargan bitta raqib ikkiga bo‘linishi mumkin. LAN ham onlayn statistikaga tushadi. | `core/stats.ts` → `applyMatch`, `online/start.ts` → `launchHost`, `src/app/games/infinity-party/lan/LanPlay.tsx` → `onlineSession.set` |
| O‘rta | Statistikani tozalash `r` hodisasini yozadi. Oldingi yozuvlar server arxivida qolishi mumkin. | `StatsScene.ts` → `confirmReset`, `core/stats.ts` → `resetStats`, `apply`, `rebuild` |

### Sinov talab qiladigan xavflar

- **Disk va parallel so‘rovlar.** `flushEvents` yozishdan oldin `dirty`ni o‘chiradi, xatoda tiklamaydi. Bir hisobning hodisalari ilk bor parallel o‘qilganda alohida nusxalar paydo bo‘lishi ehtimoli bor. Server → `save`, `eventsOf`, `flushEvents`.
- **5 000 hodisadan keyingi XP.** Eski hodisalar qisqartiriladi. To‘liq qayta hisoblash qolgan hodisalardan yuradi. Kursor ro‘yxat soniga tayanadi. XP pasayishi va qurilmalar farqlanishini sinash kerak. `core/stats.ts` → `saveEvents`, `rebuild`, `online/statsync.ts` → `syncStats`, server → `stats:sync`.
- **Yarim bajarilgan mukofot.** G‘ildirak sovish vaqtini aylanish boshida, tangani animatsiya oxirida yozadi. Orada sahifa yopilsa tanga tushmay qolishi mumkin. Ikki tabda kunlik bonus, g‘ildirak va turnirni sinash kerak. `ui/rewards.ts` → `openDaily`, `openWheel`, `scenes/TourResultsScene.ts` → `create`, `core/coins.ts` → `writeCoins`.
- **Begona profil va sessiya.** Server profil yozuvlarini autentifikatsiya qilingan socketning `me()` foydalanuvchisiga bog‘laydi. Begona UID bilan nom yoki avatarni yangilash yo‘li topilmadi. Eski token, hisob almashtirish paytidagi javoblar va chiqishdan keyingi sessiya sinov talab qiladi. Server → `tokenOk`, `connection`, `profile:name`, `profile:avatar`, `profile:char`, `online/net.ts` → `account.logout`.

## 8. Holat bo‘yicha ajratma

- **Bajarilgan:** lokal profil, ism tahriri, to‘rtta personaj, XP chizig‘i, darajalar, lokal hamyon, bonus, g‘ildirak, statistik tablar va shart asosidagi yutuqlar.
- **Qisman bajarilgan:** Party hisobi, qurilmalararo ism va personaj, server avatari, tarix va XP. Hisoblar izolyatsiyasi, uzilishdan tiklanish va foydalanuvchiga sync holatini ko‘rsatish yetishmaydi.
- **Bajarilmagan:** yagona match ID’si, server tasdiqlaydigan progress va hamyon, alohida LAN statistikasi, barqaror raqib identifikatori va batafsil match tarixi.
- **Sinov kerak:** ikki qurilma, mehmonni ro‘yxatga olish, bir brauzerda hisob almashtirish, 500 va 5 000 chegaralari, takroriy natija, offline navbat, logout, jamoaviy durang va bonus paytida sahifani yopish.

## 9. Tavsiya etiladigan profil tuzilmasi

1. **Shaxs:** Party UID, mehmon yoki ro‘yxatdan o‘tgan holat, ism va alohida avatar.
2. **Personaj:** tanlangan bazaviy personaj, unga taqilgan jihoz.
3. **Progress:** tasdiqlangan matchlardan hisoblangan XP, daraja, keyingi darajagacha progress va yutuqlar.
4. **Hamyon:** balans va mukofot manbasi ko‘rsatilgan tranzaksiyalar.
5. **Natijalar:** match ID’si, o‘yin, rejim, sana, o‘rin, durang holati, turnir yoki raund ID’si va statistikaga kirgan-kirmagani.

Profil hisob egasiga qaysi ma’lumot qurilmada kutayotganini va qachon serverga yetganini ko‘rsatishi kerak.

## 10. Ustuvor reja

1. **Hisoblarni ajratish.** Lokal nusxalarni Party UID bo‘yicha saqlash. Mehmon ro‘yxatdan o‘tganda UID’ni saqlash. Mavjud hisobga kirish va ma’lumot importini alohida qilish. Chiqishda navbatni saqlash va tokenni bekor qilish.
2. **Sinxronlashni ishonchli qilish.** 500 tadan yuborish, faqat server tasdiqlagan ID’larni navbatdan olib tashlash, mustahkam kursor ishlatish va qisqartirishdan oldin yig‘ma holatni saqlash.
3. **Natija va mukofot yaxlitligi.** Match, turnir va mukofot uchun barqaror ID ishlatish. Xona sessiyasi va ishtirokchilarni tekshirish. Durang va jamoaviy kubokni statistika, XP va tarixga bir xil qoida bilan uzatish. Qiymatlarni o‘zgartirish alohida qaror talab qiladi.
4. **Profil funksiyalarini ulash.** Hisob va sinxronlash holati, ism va avatar manbasi, ochiq profilni yangilash, o‘yin va raqib bo‘yicha aniq statistika.
5. **Qabul sinovi.** Ikki brauzer, ikki hisob, offline qaytish, parallel so‘rov, takroriy natija, 5 000 dan ortiq hodisa va to‘xtatilgan mukofot oqimini sinash.

Birinchi ish — **hisoblarni ajratish va yuborilmagan natijalarni saqlash**. Amalga oshirish tasdiqdan keyin boshlanadi.
