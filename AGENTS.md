# AGENTS.md: AI agentlar uchun qoidalar

Loyiha: INFINITY GAMES. Next.js 15 (App Router) va TypeScript.

## Asosiy qoidalar

- Faqat joriy phase scope'ida ishlang (README → Bosqichlar). Joriy reja: `docs/ROADMAP.md`.
- Mavjud fayllarni o'chirmang. Katta qayta yozish o'rniga kichik, review qilinadigan o'zgarishlar qiling.
- Har bir o'zgarishdan keyin `npm run lint`, `npm run typecheck` va `npm run build` xatosiz o'tsin.
- Backend talab qiladigan funksiyani ishlayapti deb ko'rsatmang: "Demo" yoki "Not connected" deb belgilang.
- Secrets faqat `.env` da turadi, hech qachon commit qilinmaydi.
- VPS'ga deploy faqat egasining alohida ruxsati bilan. Serverdagi boshqa loyihalarga tegmang.
- Sayt shaxsiy. Uchinchi tomon o'yinlarining litsenziya holatini (`license`) to'g'ri belgilang: "g" faqat tasdiqlangan bo'lsa.
- O'yinga reklama, tracker yoki tashqi skript yuklovchi qo'shmang; mavjudlarini olib tashlang. Himoyani (sitelock) aylanib o'tuvchi kod ishlatilmaydi.

## Dizayn

- Tokenlar `src/app/globals.css` dagi `:root` da. P1 = `--p1` (ko'k), P2 = `--p2` (binafsha).
- Sarlavhalar uchun Big Shoulders Display, matn uchun Manrope.
- Generik AI dizayn (neon, ortiqcha gradient, bir xil kartochkalar) qo'shmang.

## O'yinlar

- Kod: `public/arcade/<id>/`. Metadata: `src/lib/games.ts`.
- O'yin iframe sandbox'da ishlaydi; platforma koddan o'yin ichiga kirmaydi.
