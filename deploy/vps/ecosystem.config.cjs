// pm2: sayt (Next.js) va onlayn xonalar serveri. Nomlari "infinitygames-" bilan boshlanadi,
// serverdagi boshqa pm2 jarayonlari bilan aralashmaydi.
const path = require("node:path");
const root = path.resolve(__dirname, "../..");

module.exports = {
  apps: [
    {
      name: "infinitygames-site",
      cwd: root,
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3071 -H 127.0.0.1",
      env: { NODE_ENV: "production" },
      max_memory_restart: "500M",
      restart_delay: 2000,
    },
    {
      name: "infinitygames-party",
      cwd: path.join(root, "server/party-server"),
      script: "src/index.js",
      node_args: "--env-file=.env",
      max_memory_restart: "300M",
      restart_delay: 2000,
    },
  ],
};
