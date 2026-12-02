#!/usr/bin/env bash
# INFINITY GAMES: VPS'ga bitta buyruq bilan o'rnatish.
#
#   bash install.sh                               # infinitygames.duckdns.org
#   bash install.sh boshqa-nom.duckdns.org        # boshqa domen bilan
#
# Nima qiladi (serverdagi boshqa loyihalarga tegmaydi):
#   - kodni /srv/infinitygames ga oladi (bor bo'lsa yangilaydi)
#   - sayt: 127.0.0.1:3071, onlayn xona serveri: 127.0.0.1:3070 (pm2: infinitygames-site, infinitygames-party)
#   - nginx: faqat /etc/nginx/sites-available/infinitygames fayli
#   - HTTPS: certbot faqat shu domen uchun
# Qayta ishga tushirsa bo'ladi: bor narsalarni buzmaydi, yangilaydi.
set -euo pipefail

DOMAIN="${1:-infinitygames.duckdns.org}"
DIR=/srv/infinitygames
REPO=https://github.com/Botirali2009/infinity-games.git
NGINX_NAME=infinitygames

say() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31mXATO: %s\033[0m\n' "$*" >&2; exit 1; }

say "Domen: $DOMAIN  ·  papka: $DIR"

# 1) Tekshiruvlar
say "Tekshiruv"
command -v git >/dev/null || die "git o'rnatilmagan: sudo apt install -y git"
command -v node >/dev/null || die "Node.js o'rnatilmagan (20+ kerak)"
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
[ "$NODE_MAJOR" -ge 20 ] || die "Node.js $NODE_MAJOR eski, 20 yoki yuqorisi kerak"
command -v nginx >/dev/null || die "nginx o'rnatilmagan: sudo apt install -y nginx"

# portlar boshqa dastur tomonidan band emasligini tekshiramiz (o'zimizniki bo'lsa — mayli)
for PORT in 3070 3071; do
  if ss -ltn "( sport = :$PORT )" | grep -q LISTEN; then
    if ! (command -v pm2 >/dev/null && pm2 jlist 2>/dev/null | grep -q '"name":"infinitygames-'); then
      die "$PORT-port band (boshqa loyiha). Menga 'ss -ltnp | grep $PORT' natijasini yuboring"
    fi
  fi
done

# domen shu serverga qarayaptimi
SERVER_IP=$(curl -fsS4 https://api.ipify.org || true)
DNS_IP=$(getent ahostsv4 "$DOMAIN" | awk 'NR==1{print $1}' || true)
echo "Server IP: ${SERVER_IP:-?}   $DOMAIN -> ${DNS_IP:-topilmadi}"
if [ -n "$SERVER_IP" ] && [ "$SERVER_IP" != "$DNS_IP" ]; then
  die "$DOMAIN hali bu serverga ulanmagan. DuckDNS'da IP'ni $SERVER_IP qilib 'update ip' bosing, 1-2 daqiqa kutib qayta ishga tushiring"
fi

TOTAL_MB=$(free -m | awk '/^Mem:/{print $2+0}')
SWAP_MB=$(free -m | awk '/^Swap:/{print $2+0}')
if [ $((TOTAL_MB + SWAP_MB)) -lt 1800 ]; then
  echo "Diqqat: RAM+swap ${TOTAL_MB}+${SWAP_MB} MB. Build xotira yetmay to'xtashi mumkin."
  echo "Unda 2 GB swap qo'shing:  sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile"
fi

command -v pm2 >/dev/null || { say "pm2 o'rnatilmoqda"; sudo npm i -g pm2; }
if ! command -v certbot >/dev/null; then
  say "certbot o'rnatilmoqda"
  sudo apt-get update -qq && sudo apt-get install -y -qq certbot python3-certbot-nginx
fi

# 2) Kod
if [ -d "$DIR/.git" ]; then
  say "Kod yangilanmoqda"
  git -C "$DIR" pull --ff-only
else
  say "Kod yuklanmoqda"
  sudo mkdir -p "$DIR"
  sudo chown "$(id -u):$(id -g)" "$DIR"
  git clone "$REPO" "$DIR"
fi
cd "$DIR"

# 3) Sozlamalar (faqat yo'q bo'lsa yoziladi)
[ -f server/party-server/.env ] || cat > server/party-server/.env <<ENV
HOST=127.0.0.1
PORT=3070
ALLOWED_ORIGINS=https://$DOMAIN
MAX_ROOMS=200
ENV
[ -f .env.production.local ] || echo "NEXT_PUBLIC_PARTY_SERVER_URL=https://$DOMAIN" > .env.production.local

# 4) Build va ishga tushirish
say "Build (bir necha daqiqa)"
bash deploy/vps/update.sh

# 5) nginx
say "nginx sozlanmoqda"
if [ ! -f /etc/nginx/sites-available/$NGINX_NAME ]; then
  sed "s/DOMAIN/$DOMAIN/g" deploy/vps/nginx.conf | sudo tee /etc/nginx/sites-available/$NGINX_NAME >/dev/null
fi
sudo ln -sf /etc/nginx/sites-available/$NGINX_NAME /etc/nginx/sites-enabled/$NGINX_NAME
sudo nginx -t
sudo systemctl reload nginx

# 6) HTTPS
if ! sudo test -d "/etc/letsencrypt/live/$DOMAIN"; then
  say "HTTPS sertifikati olinmoqda"
  sudo certbot --nginx -d "$DOMAIN" --redirect --agree-tos --register-unsafely-without-email --non-interactive \
    || echo "certbot ishlamadi: sayt hozircha http orqali ishlaydi. Xabarni menga yuboring."
fi

# 7) Server qayta yonganda avtomatik turishi
say "Avtomatik ishga tushish"
pm2 save
sudo env PATH="$PATH" "$(command -v pm2)" startup systemd -u "$(id -un)" --hp "$HOME" >/dev/null || true

# 8) Natija
say "Tekshiruv"
sleep 3
echo -n "health:  "; curl -fsS "https://$DOMAIN/health" || curl -fsS "http://$DOMAIN/health" || echo "javob yo'q"
echo
echo -n "sayt:    "; curl -fsSI "https://$DOMAIN/games/infinity-party" 2>/dev/null | head -1 || echo "javob yo'q"
pm2 ls | grep -E "infinitygames|name" || true
say "Tayyor: https://$DOMAIN"
echo "Keyin yangilash:  cd $DIR && bash deploy/vps/update.sh"
