# party-server

INFINITY PARTY online xonalari: Node.js + Socket.IO.

- Model: host-authoritative. Host brauzeri o'yinni hisoblaydi va `snapshot` yuboradi, mehmonlar `input` yuboradi.
- Xona: 5 belgili kod, 2–4 o'yinchi, personaj takrorlanmaydi, host chiqsa xona yopiladi.
- `GET /health` holatni qaytaradi.
- Turlar: `src/games/infinity-party/shared/protocol.ts`.

## Lokal ishga tushirish

```bash
npm install
cp .env.example .env
npm start            # boshqa terminalda: npm test
```

## VPS

`deploy/nginx.conf` (WebSocket proxy) va `ecosystem.config.cjs` (pm2). Serverdagi boshqa loyihalarga tegilmaydi:
alohida papka (`/opt/infinity-party`), alohida pm2 jarayoni, alohida nginx fayli, faqat shu subdomen uchun sertifikat.
Node 20.6+ kerak (`--env-file`).
