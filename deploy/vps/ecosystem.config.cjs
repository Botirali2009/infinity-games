// pm2: sayt (Next.js) va onlayn xonalar serveri. Nomlari "infinitygames-" bilan boshlanadi,
// serverdagi boshqa pm2 jarayonlari bilan aralashmaydi.
const path = require("node:path");
const fs = require("node:fs");
const root = path.resolve(__dirname, "../..");

// Tinglash manzili: odatda 127.0.0.1 (nginx shu serverning o'zida turadi).
// nginx Docker ichida bo'lsa (masalan, sielta.uz turgan VPS), u hostga Docker tarmog'i orqali kiradi.
// Bunday serverda loyiha papkasiga `.vps-host` fayli qo'yiladi (ichida: 0.0.0.0),
// 3070/3071-portlar esa firewall bilan tashqaridan yopiladi.
let host = "127.0.0.1";
try { host = fs.readFileSync(path.join(root, ".vps-host"), "utf8").trim() || host; } catch {}

module.exports = {
  apps: [
    {
      name: "infinitygames-site",
      cwd: root,
      script: "node_modules/next/dist/bin/next",
      args: `start -p 3071 -H ${host}`,
      env: { NODE_ENV: "production" },
      max_memory_restart: "500M",
      restart_delay: 2000,
    },
    {
      name: "infinitygames-party",
      cwd: path.join(root, "server/party-server"),
      script: "src/index.js",
      node_args: "--env-file=.env",
      env: { HOST: host }, // .env dagi HOST dan ustun turadi
      max_memory_restart: "300M",
      restart_delay: 2000,
    },
  ],
};
