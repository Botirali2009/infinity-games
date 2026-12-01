# party-server (PHASE 5, hali yozilmagan)

INFINITY PARTY online xonalari uchun Node.js + Socket.IO server. Joylashuvi: egasining Ubuntu VPS'i.

Rejadagi tuzilma:

- Xona kodi, host, 2–4 o'yinchi, tayyor holati, qayta ulanish tokeni.
- Server-authoritative holat: klient faqat `input` yuboradi, server `match:snapshot` qaytaradi.
- Turlar: `src/games/infinity-party/shared/protocol.ts` (klient bilan umumiy).

Deploy qilishdan oldin kerak:

1. Egasining alohida ruxsati (AGENTS.md). Serverdagi boshqa loyihalarga tegilmaydi.
2. Domen yoki subdomen va TLS (brauzer HTTPS saytdan faqat `wss://` ga ulanadi).
3. `.env`: `PORT`, `ALLOWED_ORIGIN=https://infinity-gamess.netlify.app`. Secrets commit qilinmaydi.
4. Klientda: `NEXT_PUBLIC_PARTY_SERVER_URL`.
