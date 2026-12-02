// pm2 sozlamasi. .env faylini server/party-server/.env dan o'qiydi.
module.exports = {
  apps: [
    {
      name: "infinity-party",
      script: "src/index.js",
      cwd: __dirname,
      node_args: "--env-file=.env",
      max_memory_restart: "300M",
      restart_delay: 2000,
    },
  ],
};
