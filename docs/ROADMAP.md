# INFINITY GAMES: yo'l xaritasi

Holat: 2026-12-01. Sayt shaxsiy foydalanish uchun (Netlify). O'yinlarni egasi topib beradi, agent qo'shadi.

## Bajarilgan

- Next.js 15 frontend, Poki uslubidagi navigatsiya: janrlar menyusi, mozaika bosh sahifa, tezkor qidiruv
- ~28 o'yin: lokal (`public/arcade/`), Scratch (TurboWarp embed), tashqi embed
- 2 kishilik bo'lim (bitta klaviatura), admin panel (demo holat)

## Keyingi bosqichlar

### A. Sayt (hozirgi ish)

1. **O'yin qo'shish oqimi.** Egasi havola yoki zip yuboradi. Agent o'yinni tozalaydi (reklama va trackerlarni olib tashlaydi, keraksiz sahifa qismlarini yashiradi), muqova qiladi va katalogga qo'shadi.
2. **O'yin sahifasi.** O'xshash o'yinlar, "Tasodifiy o'yin" tugmasi, reyting (like/dislike, avval localStorage'da).
3. **Admin.** Haqiqiy saqlash backend bilan (D bo'limi). Ungacha admin demo bo'lib qoladi va `/admin` faqat to'g'ridan-to'g'ri havola orqali ochiladi.

### B. Xonalar (2 kishi, ikki qurilmada)

Maqsad: do'stingiz bilan har biringiz o'z telefoni yoki kompyuteridan bitta o'yinni o'ynaysiz.

- **Texnologiya:** WebRTC (PeerJS). Brauzerlar bir-biriga to'g'ridan-to'g'ri ulanadi, server faqat tanishtirish (signaling) uchun kerak. Boshlanishiga PeerJS'ning bepul serveri, keyin o'zimizning kichik Node serveri.
- **Oqim:** "Xona yaratish" → 4 harfli kod + QR → do'st kodni kiritadi → ikkalasi lobby'da (ism, rang, chat) → host o'yinni tanlaydi → ikkalasida bir vaqtda ochiladi.
- **Cheklov:** katalogdagi tayyor o'yinlar tarmoq orqali o'ynashni bilmaydi (ular bitta klaviatura uchun yozilgan). Xonalar faqat **o'zimiz yozgan o'yinlarda** to'liq ishlaydi, shuning uchun B va C birga quriladi.
- LAN (internetsiz): bitta Wi-Fi'da ham WebRTC ishlaydi, lekin tanishtirish uchun internet yoki qo'lda kod almashish kerak. Bu keyinroq.

### C. "Stick Party": o'zimizning party o'yinimiz

Stickman Party uslubida, lekin o'z personajimiz va o'z mini-o'yinlarimiz bilan (ularning nomi, rasmlari, aynan o'yinlari ko'chirilmaydi).

- **Formati:** 2–4 o'yinchi. Har bir o'yinchiga **bitta tugma** beriladi (klaviaturada Q / P / Z / M, telefonda ekranning to'rt burchagi). Raund ketma-ket mini-o'yinlardan iborat, oxirida kubok.
- **Personaj:** sodda stickman, har o'yinchi o'z rangida (ko'k, binafsha, sariq, yashil). Ragdoll animatsiya.
- **Birinchi 4 mini-o'yin (MVP):**
  1. *Sprint*: tugmani tez-tez bosib marraga birinchi yetish
  2. *Tank Duel*: tank o'zi aylanadi, tugma bosilganda o'q otadi
  3. *Futbol*: sakrab, to'pni raqib darvozasiga kiritish
  4. *Oxirgi tirik*: platformalar qulaydi, sakrab omon qolish
- **Texnologiya:** TypeScript + Canvas 2D (keyinchalik kerak bo'lsa Phaser). Fizika uchun planck.js (Box2D porti). Offline ishlaydi.
- **Joylashuvi:** `src/games/stick-party/` (manba), build natijasi `public/arcade/stick-party/`.
- **Keyin:** online xonalar (B), yangi mini-o'yinlar, turnir rejimi, kosmetika (shapka, rang).

### D. Backend va akkaunt (keyinroq)

FastAPI + PostgreSQL: akkaunt, sevimlilar va natijalarni saqlash, admin uchun haqiqiy CRUD, xonalar uchun signaling.

## Tartib

1. A (doimiy, o'yinlar kelgan sari)
2. C: Stick Party MVP, bitta qurilmada 2–4 kishi
3. B: shu o'yin uchun online xonalar
4. D
