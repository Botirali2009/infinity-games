# INFINITY GAMES ni VPS'ga ko'chirish: qadamma-qadam qo'llanma

Loyiha nomi hamma joyda **infinitygames**. Serverdagi boshqa loyihalarga tegilmaydi.

| Nima | Qiymat |
|---|---|
| Domen | `infinitygames.duckdns.org` |
| Papka | `/srv/infinitygames` |
| Sayt (Next.js) | `127.0.0.1:3071` → pm2: `infinitygames-site` |
| Onlayn xona serveri | `127.0.0.1:3070` → pm2: `infinitygames-party` |
| nginx fayli | `/etc/nginx/sites-available/infinitygames` |

Buyruqlarni tartib bilan, bittadan bajaring. Har qadam oxirida **"Natija"** bor: shunday chiqsa keyingisiga o'ting. Boshqacha chiqsa to'xtang va natijani yuboring.

---

## 1-qadam. DuckDNS'dan bepul domen olish

1. https://www.duckdns.org saytiga kiring.
2. Yuqoridagi tugmalardan biri bilan (Google, GitHub va h.k.) kiring.
3. **sub domain** maydoniga `infinitygames` deb yozing va **add domain** ni bosing.
4. Ro'yxatda paydo bo'lgan `infinitygames` qatoridagi **current ip** maydoniga VPS'ning IP manzilini yozing va **update ip** ni bosing.

**Natija:** ro'yxatda `infinitygames.duckdns.org` va yonida VPS IP manzili turadi.

> VPS IP manzilini bilmasangiz, serverga kirib `curl -4 https://api.ipify.org` buyrug'ini bering.

---

## 2-qadam. Serverga kirish

Kompyuteringizda terminal (Windows'da PowerShell) oching:

```bash
ssh FOYDALANUVCHI@VPS_IP
```

Masalan: `ssh root@185.100.10.20`. Agar server sizga boshqa foydalanuvchi bergan bo'lsa (masalan `ubuntu`), o'shani yozing.

**Natija:** serverning buyruq qatori ochiladi.

---

## 3-qadam. Domen serverga ulanganini tekshirish

```bash
getent hosts infinitygames.duckdns.org
curl -4 https://api.ipify.org; echo
```

**Natija:** ikkala qatorda bir xil IP chiqadi.
IP chiqmasa yoki boshqacha bo'lsa, 1-qadamdagi **update ip** ni qayta bosing, 2 daqiqa kuting va qaytadan tekshiring.

---

## 4-qadam. Kerakli dasturlarni tekshirish

```bash
node -v
npm -v
git --version
nginx -v
pm2 -v
certbot --version
```

**Natija:**
- `node -v` → `v20...` yoki undan yuqori (`v22`, `v24` ham bo'ladi).
- Qolganlari versiya raqamini chiqaradi.

Biror dastur "command not found" desa, o'shani o'rnating:

```bash
# git va nginx
sudo apt update
sudo apt install -y git nginx

# pm2 (Node.js jarayonlarini boshqaradi)
sudo npm i -g pm2

# certbot (bepul HTTPS sertifikat)
sudo apt install -y certbot python3-certbot-nginx
```

> **Node.js** yo'q yoki 20 dan past bo'lsa, o'zingiz o'rnatmang, avval menga yozing. Serverdagi boshqa loyihalar Node versiyasiga bog'liq bo'lishi mumkin.

---

## 5-qadam. Portlar bo'shligini tekshirish

```bash
ss -ltnp | grep -E ':(3070|3071) ' || echo "portlar bo'sh"
```

**Natija:** `portlar bo'sh`.
Boshqa narsa chiqsa, demak bu portlarni boshqa loyiha ishlatyapti. To'xtang va natijani menga yuboring, boshqa port tanlaymiz.

---

## 6-qadam. Xotira (RAM) yetarlimi

```bash
free -h
```

`Mem` va `Swap` qatorlaridagi **total** ustuniga qarang. Ikkalasining yig'indisi **2 GB dan kam** bo'lsa, build xotira yetmay to'xtashi mumkin. Unda 2 GB swap qo'shing:

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

> Serverda allaqachon `/swapfile` bo'lsa (`swapon --show` ko'rsatadi), bu qadamni o'tkazib yuboring.

**Natija:** `free -h` da Mem + Swap kamida 2 GB.

---

## 7-qadam. Kodni yuklab olish

```bash
sudo mkdir -p /srv/infinitygames
sudo chown $USER: /srv/infinitygames
git clone https://github.com/Botirali2009/infinity-games.git /srv/infinitygames
cd /srv/infinitygames
```

**Natija:** `ls` buyrug'i `package.json`, `src`, `public`, `server`, `deploy` kabi papka va fayllarni ko'rsatadi.

> Keyingi barcha buyruqlar shu papkada (`/srv/infinitygames`) bajariladi.

---

## 8-qadam. Sozlamalar fayllari

Onlayn xona serveri uchun:

```bash
cat > server/party-server/.env <<'EOF'
HOST=127.0.0.1
PORT=3070
ALLOWED_ORIGINS=https://infinitygames.duckdns.org
MAX_ROOMS=200
EOF
```

Sayt uchun:

```bash
echo "NEXT_PUBLIC_PARTY_SERVER_URL=https://infinitygames.duckdns.org" > .env.production.local
```

**Natija:** `cat server/party-server/.env` yuqoridagi 4 qatorni ko'rsatadi.

> Bu fayllar GitHub'ga yuklanmaydi (`.gitignore`da), faqat serverda turadi.

---

## 9-qadam. O'rnatish va build

```bash
npm ci
npm run build
```

Bu bir necha daqiqa oladi.

**Natija:** oxirida shunga o'xshash qator chiqadi:

```
offline manifest ...: qobiq 57 fayl, 16 o'yin (74.4 MB)
```

Onlayn xona serveri uchun ham kutubxonalarni o'rnating:

```bash
cd server/party-server
npm ci --omit=dev
cd ../..
```

> `JavaScript heap out of memory` yoki `Killed` chiqsa, xotira yetmagan. 6-qadamga qaytib swap qo'shing va `npm run build` ni qayta bering.

---

## 10-qadam. Ishga tushirish (pm2)

```bash
pm2 start deploy/vps/ecosystem.config.cjs
pm2 save
pm2 ls
```

**Natija:** ro'yxatda `infinitygames-site` va `infinitygames-party` turadi, ikkalasining holati **online**.

Ichkaridan tekshirish:

```bash
curl -s http://127.0.0.1:3070/health; echo
curl -sI http://127.0.0.1:3071/ | head -1
```

**Natija:** birinchisi `{"ok":true,...}` kabi javob, ikkinchisi `HTTP/1.1 200 OK`.

Biror jarayon `errored` bo'lsa, xatosini ko'ring va menga yuboring:

```bash
pm2 logs infinitygames-site --lines 40 --nostream
```

---

## 11-qadam. Server qayta yonganda avtomatik ishga tushishi

```bash
pm2 startup
```

Bu buyruq bitta `sudo env PATH=... pm2 startup ...` qatorini chiqaradi. **Shu qatorni nusxalab, ishga tushiring.** Keyin:

```bash
pm2 save
```

**Natija:** `[PM2] Saving current process list... Successfully saved`.

> Serverda boshqa pm2 loyihalari bo'lsa, ular ham shu ro'yxatda saqlanadi. Bu ularga zarar qilmaydi.

---

## 12-qadam. nginx: domenni saytga ulash

Faqat shu loyiha uchun yangi fayl yaratiladi, boshqa saytlarning fayllariga tegilmaydi:

```bash
sed "s/DOMAIN/infinitygames.duckdns.org/g" deploy/vps/nginx.conf | sudo tee /etc/nginx/sites-available/infinitygames > /dev/null
sudo ln -s /etc/nginx/sites-available/infinitygames /etc/nginx/sites-enabled/infinitygames
sudo nginx -t
```

**Natija:** `syntax is ok` va `test is successful`.

Faqat shunday chiqsa, nginx'ni qayta yuklang:

```bash
sudo systemctl reload nginx
```

Tekshirish:

```bash
curl -sI http://infinitygames.duckdns.org/ | head -1
```

**Natija:** `HTTP/1.1 200 OK`.

> `nginx -t` xato bersa, `reload` qilmang, xatoni menga yuboring. Aks holda boshqa saytlar ham to'xtab qolishi mumkin.

---

## 13-qadam. HTTPS (bepul sertifikat)

```bash
sudo certbot --nginx -d infinitygames.duckdns.org
```

Certbot so'raydigan savollar:
- **Email** → o'zingizning emailingiz (sertifikat muddati haqida xabar keladi).
- **Terms of Service** → `Y`.
- **Share email** → `N`.
- HTTP'dan HTTPS'ga yo'naltirish haqida so'rasa → yo'naltirishni (redirect) tanlang.

**Natija:** `Successfully deployed certificate`.

Certbot sertifikatni har 3 oyda o'zi yangilaydi. Tekshirish uchun:

```bash
sudo certbot renew --dry-run
```

---

## 14-qadam. Yakuniy tekshiruv

```bash
curl -s https://infinitygames.duckdns.org/health; echo
curl -sI https://infinitygames.duckdns.org/games/infinity-party | head -1
```

**Natija:** birinchisi health javobi, ikkinchisi `HTTP/2 200` yoki `HTTP/1.1 200 OK`.

Telefon yoki kompyuterda oching: **https://infinitygames.duckdns.org/games/infinity-party**
Menyuda 3 sahifa, jami 22 ta o'yin bo'lishi kerak.

**Shu ikki buyruqning natijasini menga yuboring.**

---

## 15-qadam. Netlify'ni to'xtatish

Netlify kreditlari behuda ketmasligi uchun:

1. https://app.netlify.com → **infinity-gamess** loyihasini oching.
2. **Project configuration → Build & deploy → Continuous deployment**.
3. **Stop builds** (yoki "Build status: Stopped") ni tanlang.

Eski `infinity-gamess.netlify.app` manzili eski versiyada ochiq qolaveradi. Uni keyinroq o'chirsa ham bo'ladi.

---

## Keyinchalik yangilash

GitHub'ga yangi kod chiqqanda serverda bitta buyruq bering:

```bash
cd /srv/infinitygames && bash deploy/vps/update.sh
```

U quyidagilarni ketma-ket bajaradi: `git pull` → `npm ci` → `npm run build` → pm2'ni qayta ishga tushirish.

---

## Foydali buyruqlar

| Nima uchun | Buyruq |
|---|---|
| Holatni ko'rish | `pm2 ls` |
| Sayt loglari | `pm2 logs infinitygames-site --lines 50` |
| Server loglari | `pm2 logs infinitygames-party --lines 50` |
| Qayta ishga tushirish | `pm2 restart infinitygames-site infinitygames-party` |
| To'xtatish | `pm2 stop infinitygames-site infinitygames-party` |
| nginx xatolari | `sudo tail -n 50 /var/log/nginx/error.log` |

## Muammo bo'lsa

| Belgi | Sabab va yechim |
|---|---|
| `502 Bad Gateway` | pm2 jarayoni ishlamayapti: `pm2 ls`, keyin `pm2 logs infinitygames-site` |
| Domen ochilmaydi | DuckDNS'dagi IP noto'g'ri (3-qadam) yoki serverning firewall'i 80/443-portlarni yopgan: `sudo ufw allow 'Nginx Full'` |
| certbot xato beradi | domen hali serverga qaramayapti (3-qadam) yoki 80-port yopiq |
| Build `Killed` | xotira yetmadi (6-qadam, swap) |

Har qanday xatoda buyruqni va chiqqan natijani to'liq nusxalab yuboring.

---

## Avtomatik yangilash (bir marta sozlanadi)

Shundan keyin GitHub'dagi `main`ga yangi kod tushsa, server 2 daqiqa ichida o'zi tekshirib yangilanadi.
Hech qanday kalit yoki parol GitHub'ga berilmaydi: server o'zi GitHub'dan so'raydi.

```bash
cd /srv/infinitygames && git pull
(crontab -l 2>/dev/null | grep -v infinitygames/deploy/vps/auto-update.sh; echo "*/2 * * * * bash /srv/infinitygames/deploy/vps/auto-update.sh >> /srv/infinitygames/.auto-update.log 2>&1") | crontab -
crontab -l | grep auto-update
```

**Natija:** oxirgi buyruq `*/2 * * * * bash /srv/infinitygames/deploy/vps/auto-update.sh ...` qatorini ko'rsatadi.

Yangilanishlar tarixini ko'rish: `tail -n 30 /srv/infinitygames/.auto-update.log`
O'chirish (kerak bo'lsa): `crontab -l | grep -v auto-update.sh | crontab -`
