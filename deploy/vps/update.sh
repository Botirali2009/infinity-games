#!/usr/bin/env bash
# Yangilash: GitHub'dan oxirgi kodni olib, qayta build qiladi va jarayonlarni qayta ishga tushiradi.
# Sayt to'xtamaydi: yangi versiya .next-build papkasida build qilinadi, tayyor bo'lgach .next bilan almashtiriladi.
# Ishlatish: bash deploy/vps/update.sh   (loyiha papkasidan)
set -euo pipefail
cd "$(dirname "$0")/../.."
git pull --ff-only
npm ci --no-audit --no-fund
(cd server/party-server && npm ci --omit=dev --no-audit --no-fund)

rm -rf .next-build
NEXT_DIST_DIR=.next-build npm run build

# almashtirish: eski versiya so'nggi lahzagacha ishlaydi
rm -rf .next-old
[ -d .next ] && mv .next .next-old
mv .next-build .next
pm2 reload deploy/vps/ecosystem.config.cjs --update-env
pm2 save
rm -rf .next-old
echo "Tayyor: $(git log -1 --oneline)"
