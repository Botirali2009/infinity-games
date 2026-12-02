#!/usr/bin/env bash
# Avtomatik yangilash: GitHub'da main'ga yangi kod tushganini tekshiradi, bo'lsa update.sh ni ishga tushiradi.
# cron har 2 daqiqada chaqiradi (o'rnatish: deploy/vps/VPS_QOLLANMA.md, "Avtomatik yangilash").
# Bir vaqtda faqat bitta yangilash ishlaydi (flock). Yangi kod bo'lmasa hech narsa qilmaydi.
set -euo pipefail
cd "$(dirname "$0")/../.."
exec 9>/tmp/infinitygames-update.lock
flock -n 9 || exit 0

git fetch --quiet origin main
LOCAL=$(git rev-parse HEAD)
REMOTE=$(git rev-parse origin/main)
[ "$LOCAL" = "$REMOTE" ] && exit 0

echo "[$(date '+%F %T')] yangi kod: ${LOCAL:0:7} -> ${REMOTE:0:7}"
if bash deploy/vps/update.sh; then
  echo "[$(date '+%F %T')] tayyor"
else
  echo "[$(date '+%F %T')] XATO: yangilash muvaffaqiyatsiz, eski versiya ishlayapti"
fi
