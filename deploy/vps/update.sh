#!/usr/bin/env bash
# Yangilash: GitHub'dan oxirgi kodni olib, qayta build qiladi va jarayonlarni qayta ishga tushiradi.
# Ishlatish: bash deploy/vps/update.sh   (loyiha papkasidan)
set -euo pipefail
cd "$(dirname "$0")/../.."
git pull --ff-only
npm ci --no-audit --no-fund
npm run build
(cd server/party-server && npm ci --omit=dev --no-audit --no-fund)
pm2 reload deploy/vps/ecosystem.config.cjs --update-env
pm2 save
echo "Tayyor: $(git log -1 --oneline)"
