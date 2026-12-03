# Statistika rejasi

Ikki xil statistika bor, ular alohida qilinadi:

| | Infinity Party statistikasi | Sayt profili |
|---|---|---|
| Nimani sanaydi | Party ichidagi o'yinlar, o'rinlar, turnirlar, botlar | Saytdagi hamma o'yinlar: qaysi o'yin, necha marta, qancha vaqt |
| Qayerda ko'rinadi | Party ichida "STATISTIKA" sahifasi (Stickman Party'dek) | `/profile` sahifasi |
| Saqlanishi | Qurilmada (localStorage), internetsiz ham ishlaydi | Qurilmada, keyin xohlasa server |
| Navbat | 1-bosqich | 2-bosqich |

Sayt profili Party'dan qisqa xulosani (g'alabalar, kuboklar) o'qib ko'rsatadi, lekin hisob Party ichida yuritiladi.

## 1-bosqich: Infinity Party statistikasi (tayyor: `core/stats.ts`, `scenes/StatsScene.ts`)

### Har bir o'yin tugaganda yoziladi
- o'yin id, sana, rejim (oddiy / turnir / onlayn), qiyinlik
- har bir ishtirokchi: personaj, inson yoki bot, o'rni (1–4), ochkosi
- onlaynda: o'yinchi ismi

### Ko'rsatiladigan sahifalar (bosh sahifadan STATISTIKA tugmasi)
1. **Umumiy:** jami o'yinlar, g'alabalar, g'alaba foizi, turnir kuboklari, eng uzun g'alaba seriyasi.
2. **Personajlar (botlar ham):** BOLT, RAY, BLAZE, MINT. Har biri qancha o'ynadi, necha marta yutdi, o'rtacha o'rni, inson yoki bot bo'lib. Masalan: "MINT (bot) 41 marta yutdi".
3. **O'yinlar bo'yicha:** har mini-o'yin uchun kim ko'p yutgan (personaj yoki bot), sizning eng yaxshi natijangiz, necha marta o'ynalgan.
4. **Turnirlar:** o'tkazilgan turnirlar, kim chempion bo'lgan, ochkolar tarixi.
5. **Reyting ustunlari:** 4 personajni g'alabalar bo'yicha taqqoslovchi animatsiyali chiziqlar (yuklash ekranidagi kabi).
6. **Onlayn:** do'stlar bilan o'yinlar, kimga necha marta yutdingiz yoki yutqazdingiz.

### Qoidalar
- Matn o'rniga chizilgan ikonkalar (kubok, medal, yurak), emoji yo'q.
- "Statistikani tozalash" tugmasi bo'ladi, tasdiqlash bilan.
- Onlaynda faqat xona egasi hisoblaydi, natija o'yinchilarga yuboriladi va har kim o'z qurilmasida saqlaydi.

## 2-bosqich: sayt profili
- Saytdagi har o'yin: ochilgan soni, o'ynalgan vaqt, oxirgi o'ynalgan sana.
- Sevimli o'yinlar, eng ko'p o'ynalganlar.
- Party xulosasi: g'alabalar, kuboklar.
- Keyinroq: server orqali boshqa qurilma bilan sinxronlash (onlayn xona hisobi bilan).
