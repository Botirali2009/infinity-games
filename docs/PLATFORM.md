# Infinity Games platformasi

## Mehmon va a’zo

- Mehmon istalgan o‘yinni ochadi. Sevimlilar, tarix, o‘yin vaqti va offline yuklamalar shu brauzerda ishlaydi.
- Google orqali kirgan a’zo ilova ochilgan qurilmalardagi o‘yin vaqtini Profil va Mening o‘yinlarim sahifalarida ko‘radi. Shu brauzerdagi tarix birinchi sinxronlashda hisobga qo‘shiladi.
- Infinity Party login/paroli onlayn do‘stlar va Party statistikasi uchun mavjud. Google hisobi sayt kutubxonasi bilan ishlaydi.
- Micro Rally do‘konida Alanga ralli, Binafsha drift va Tog‘ kezari bor.
- 2048 uchun Davom etish faqat brauzerda yakunlanmagan partiya bo‘lsa ko‘rinadi.

## O‘rganilgan platformalar

- [Poki](https://poki.com/en) o‘yinlarga darhol kirishni asosiy amalda ushlab turadi. Infinity Games’da profil taklifi Profil sahifasida qoladi.
- [CrazyGames](https://www.crazygames.com/) kashf etish, sevimlilar va o‘yin sahifasini bir-biriga bog‘laydi. Bizda kutubxona tarix, sevimlilar va offline fayllarni bir joyga yig‘adi.
- [Yandex Games](https://yandex.com/games/) o‘yin katalogini janrlar va qurilmaga mos tavsiyalar orqali ochadi. Infinity Games’da qurilma va offline filtrlari aniq tanlanadi.

## Google’ni VPS’da yoqish

Google Cloud’da Web application OAuth client yarating. Authorized redirect URI sifatida `https://infinity-games.duckdns.org/api/account/google/callback` ni ro‘yxatdan o‘tkazing. VPS’dagi Next.js muhitida `.env.example` oxirida ko‘rsatilgan kalitlarni sozlang. `IG_ACCOUNT_ORIGIN` uchun `https://infinity-games.duckdns.org` qiymatini ishlating. Doimiy, yozishga ruxsatli katalogni `IG_ACCOUNT_DATA_DIR` bilan belgilang.

Serverni qayta ishga tushirgandan keyin Google kirishi, chiqish va ikki brauzerdagi o‘yin tarixini tekshiring. OAuth sozlanmaganda mehmon rejimi va Infinity Party hisobi ishlaydi.

## Navbatdagi bosqichlar

1. Sevimlilar va sozlamalarni hisob bilan sinxronlash. Sinxron o‘chirish va turli qurilmalardagi o‘zgarishlarni tekshirish.
2. Sinxronlash mavjudligini jonli Google OAuth va ikki haqiqiy qurilmada tekshirish.
