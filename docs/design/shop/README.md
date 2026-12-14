# Infinity Party — Do'kon (Shop) tizimi: to'liq topshiriq

Repo: `Botirali2009/infinity-games`. Ish faqat `dev` branchida. `main`ga tegma.
Har commitdan oldin `npm run lint`, `npx tsc --noEmit`, `npm run build` o'tishi shart.
Hech qanday fayl o'chirilmasin (AGENTS.md).

---

## 0. Qat'iy qoidalar (buzilmasin)

- Faqat o'yin ichidagi tangalar (`coins`). Haqiqiy pul, reklama, tracker yo'q.
- Saytda emoji yoki stiker bo'lmaydi. Hammasi chizilgan ikonka va rasm (PNG) bilan.
- Saytda tushuntirish matni yo'q ("bu yerda sotib olasiz", "serverda saqlanadi" va h.k.). Matn faqat qisqa nom va narx.
- Bitta shablonni rangini o'zgartirib 10 ta "yangi" buyum qilish taqiqlanadi. Har buyum alohida chizilgan bo'lsin. Kam bo'lsa ham sifatli.
- HUDda "jon" kabi so'zlar yozilmaydi, faqat ikonka.
- Sir (parol, token) kodga yozilmaydi.

---

## 1. Hozirgi holat (bor narsalar)

- `src/.../party/core/coins.ts`: `getCoins`, `addCoins`, `onCoins`, `coinsFor`. Tangalar `localStorage` da `ip_coins` kalitida.
- Tanga manbalari: o'yin uchun 8–12, turnir (ochko×3, chempion +20), kunlik bonus (20/30/50/80/150), omad g'ildiragi (10–200, har 5 soatda).
  O'rtacha o'yinchi kuniga taxminan 100–200 tanga yig'adi. Narxlar shunga moslangan.
- `ui/rewards.ts` da `coinPill` (tanga ko'rsatkichi) bor. Do'konda ham shuni ishlat.
- Panel uslubi: `ui/settings.ts`, `ui/rewards.ts` (blocker konteynerdan tashqarida, yuqori depth). Konteyner ichidagi tugmalar `core/inputfix.ts` patchi tufayli to'g'ri bosiladi.
- Rasmlar `public/party/ui/` da, `PreloadScene` da `ui-<nom>` kaliti bilan yuklanadi.
- Personajlar: `core/quick.ts` dagi `playerChars`, `localChar()`. P1 doim egasi (Bolt).
  Personaj qanday chizilishini (`headIcon`, sprite kalitlari) avval o'rganib chiq — aksessuar shu personajga yopishtiriladi.

---

## 2. Ma'lumot modeli

Yangi fayl: `core/shop.ts`

```ts
export type Slot = "hat" | "tank" | "victory";
export type Rarity = "common" | "rare" | "epic" | "legendary";

export interface ShopItem {
  id: string;          // "hat_crown"
  slot: Slot;
  rarity: Rarity;
  price: number;
  texture: string;     // "shop-hat_crown"  (do'kon kartasidagi rasm)
  inGame?: string;     // o'yinda chiziladigan rasm, bo'lmasa texture
  name: string;        // qisqa nom (1–2 so'z)
}

export const RARITY_PRICE = { common: 150, rare: 400, epic: 900, legendary: 2000 };
```

Saqlash (`localStorage`, kalit `ip_shop_v1`):

```ts
interface ShopState {
  v: 1;
  owned: string[];                                  // sotib olinganlar
  equipped: Record<string /*charId*/, Partial<Record<Slot, string>>>;
}
```

- Kiyilgan buyum personajga bog'lanadi (Bolt kiygan shapka Bolt o'ynaganda chiqadi).
- Funksiyalar: `getShop()`, `owns(id)`, `buy(id)`, `equip(charId, id)`, `unequip(charId, slot)`, `equippedFor(charId)`, `onShop(cb)`.
- `coins.ts` ga `spendCoins(n): boolean` qo'sh: yetmasa `false`, hech narsa o'zgarmaydi.
- `buy(id)`: allaqachon bor bo'lsa — hech narsa; tanga yetmasa — `false`; aks holda tanga ayiriladi, `owned` ga qo'shiladi, ikkalasi bitta joyda saqlanadi.
- Buzilgan JSON bo'lsa — standart holatga qaytsin, o'yin qotmasin.
- Keyinchalik akkauntga sinxron qilinadi (10-vazifa), shuning uchun `v` versiya maydoni majburiy.

---

## 3. Birinchi to'plam buyumlar (18 ta)

Har biri alohida, o'ziga xos chizilgan.

**Shapkalar (8)** — personaj boshida
| id | nom | rarity |
|---|---|---|
| hat_cap | Kepka | common |
| hat_beanie | Shapka | common |
| hat_cowboy | Kovboy | common |
| hat_headphones | Quloqchin | rare |
| hat_viking | Viking | rare |
| hat_wizard | Sehrgar | epic |
| hat_astronaut | Kosmonavt | epic |
| hat_crown | Toj | legendary |

**Tank skinlari (6)** — Tank o'yinida o'yinchi tanki
| id | nom | rarity |
|---|---|---|
| tank_desert | Cho'l | common |
| tank_forest | O'rmon | common |
| tank_arctic | Muzlik | rare |
| tank_lava | Lava | epic |
| tank_neon | Neon | epic |
| tank_gold | Oltin | legendary |

Tank skini — bu rang almashtirish emas: har birida o'z naqshi va detali bo'lsin (lava — yoriqlar va yorug'lik, neon — chiziqlar va porlash, oltin — bezak).

**Izlar (4)** — o'yinchi yurganda/yugurganda orqasida qolib, 0,5–1 s da so'nib yo'qoladigan iz (barcha mini-o'yinlarda)
| id | nom | rarity |
|---|---|---|
| trail_dust | Chang | common |
| trail_bubbles | Pufakchalar | rare |
| trail_stars | Yulduzchalar | epic |
| trail_fire | Olov | legendary |

Standart holatda iz yo'q. "Akvarel izi" (trail_watercolor) do'konda sotilmaydi — faqat Sarguzashtdagi birinchi g'alabada ochiladi.

---

## 4. Do'kon ekrani — `ShopScene`

Kirish: `TitleScene` da tanga ko'rsatkichi yonida do'kon ikonka-tugmasi (savat/do'kon ikonkasi, matnsiz). `createGame` da sahnani ro'yxatdan o'tkaz.

Joylashuv (1920×1080 asosida):

- **Yuqori chap:** orqaga tugmasi (`backButton` dan foydalan).
- **Yuqori o'ng:** `coinPill`.
- **Chap ustun (≈30%) — Ko'rinish:** tanlangan personaj katta, sekin "nafas olish" animatsiyasi bilan. Kartaga bosilganda buyum darhol shu yerda kiyilib ko'rsatiladi (sotib olmasdan ham sinab ko'rish). Tank bo'limida — tank, izlar bo'limida — personaj yugurib, orqasida iz qoldiradi.
  Ostida personaj almashtirgich (strelkalar bilan 4 personaj), standart — Bolt.
- **Yuqori markaz — bo'lim tablari:** 3 ta ikonka-tab (shapka, tank, kubok). Matnsiz.
- **"Kun taklifi" qatori:** har kuni 3 ta buyum, 25% chegirma. Sana bo'yicha deterministik (bir kunda hammaga bir xil, internet kerakmas). Eski narx chizilgan, yangi narx yonida. Kun oxirigacha qolgan vaqt kichik soat ikonkasi bilan.
- **O'ng qism — buyumlar to'ri:** kartalar 4 ustun, kerak bo'lsa vertikal surish (inertsiya bilan, `MenuScene` dagi kabi).

Karta:
- rasm markazda, ostida qisqa nom;
- ramka rangi rarity bo'yicha: common kulrang, rare ko'k, epic binafsha, legendary oltin (legendaryda sekin porlash);
- holatlar:
  - sotilmagan → tanga ikonkasi + narx;
  - sotib olingan → yashil belgi (check ikonka);
  - kiyilgan → "kiyilgan" belgisi (yorqin ramka + ikonka).

Harakatlar:
- Kartaga bosish → ko'rinishda sinab ko'rish + pastda katta tugma:
  - sotilmagan: narxli "sotib olish" tugmasi;
  - sotib olingan: "kiyish" tugmasi;
  - kiyilgan: "yechish" tugmasi.
- Sotib olishda tasdiqlash oynasi: buyum rasmi, narx, ✓ va ✕ ikonka-tugmalar.
- Tanga yetmasa: tugma silkinadi, `coinPill` qizil miltillaydi, "xato" ovozi. Matnli xabar yo'q.
- Muvaffaqiyatli xarid: tanga ikonkalari pill'dan kartaga uchadi, karta yaltiraydi, `power` ovozi, avtomatik kiyiladi.

---

## 5. O'yinlarda ko'rsatish

- **Shapka:** personaj chiziladigan har joyda — menyu, PlayersScene kartalari, natija (WINNER) ekrani, turnir ekranlari va mini-o'yinlarning o'zida.
  Har personaj uchun bosh nuqtasi (offset x/y, masshtab) bitta joyda: `core/cosmetics.ts` → `attachHat(scene, container, charId, size)`.
  Avval o'yinlarni ro'yxatlab chiq: qaysilarida personaj bosh ko'rinadi. Juda kichik yoki yon ko'rinishdagi o'yinlarda shapka kichraytirilsin yoki ko'rsatilmasin — chiroyli turmasa, qo'yma.
- **Tank skini:** `TankBattleScene` da o'yinchi tankining teksturasi `equippedFor(charId).tank` bo'yicha. Botlarda standart. Jamoa halqasi (CTF) va minimap o'zgarmaydi.
- **Iz:** har mini-o'yinda o'yinchi harakatlanganda orqasidan zarrachalar qoladi va so'nadi. Umumiy helper (masalan `ui/trail.ts`), har o'yin o'yinchi spriteiga ulaydi. Turgan joyda iz chiqmaydi; telefonda zarracha soni kam.
- **Online / LAN:** sessiya boshlanganda har o'yinchining `equipped` ma'lumoti (faqat id'lar) uzatiladi, boshqalar ham ko'radi. Noma'lum id kelsa — e'tiborsiz qoldiriladi.

---

## 6. Rasmlar (assetlar)

- Joyi: `public/party/shop/` → `hat_crown.png`, `tank_lava.png`, ...
- Fon shaffof PNG, karta uchun 256×256, tank uchun o'yindagi tank sprite o'lchamida va bir xil burchakda (tepadan).
- Uslub: hozirgi Infinity Party uslubi — yumaloq shakllar, qalin kontur, yorqin ranglar, multfilm.
- `PreloadScene` da `shop-<id>` kaliti bilan yuklansin.
- Offline rejim: barcha shop rasmlari service worker oldindan keshlaydigan ro'yxatga qo'shilsin.

Rasm yasash uchun prompt namunasi (Antigravity / Gemini):

> Cartoon game item icon, a golden royal crown with red gems, bold dark outline, bright saturated colors, soft shading, centered, isolated on plain white background, no text, no shadow on ground, 1:1

Har buyum uchun shu shablonda faqat buyum tavsifini o'zgartir. Tank uchun: "top-down view of a cartoon tank, ... same angle as a game sprite".

---

## 7. Ovoz

- Karta tanlash: `click`
- Xarid: `power` (+ tanga ovozi)
- Tanga yetmaydi: past "xato" ovozi (`sfx` ga qo'sh, synth fallback bilan)
- Kiyish: qisqa "kiyim" ovozi

---

## 8. Debug va test

- `?debug=1` da `window.__party` ga: `addCoins(n)`, `shop()` (holat), `resetShop()`.
- Playwright testlari:
  1. Tanga yetarli → sotib olish → tanga kamaydi, karta "sotib olingan".
  2. Tanga yetmaydi → tanga o'zgarmaydi, buyum qo'shilmaydi.
  3. Kiyish → sahifani qayta yuklash → hali ham kiyilgan.
  4. Shapka kiyib bitta o'yin boshlash → personajda shapka bor (skrinshot).
  5. Tank skini → Tank o'yinida o'yinchi tanki boshqa teksturada.
  6. Internetsiz (offline) do'kon ochiladi, rasmlar chiqadi.
  7. Buzilgan `ip_shop_v1` → o'yin qotmaydi.
- Telefonda (gorizontal) va kompyuterda skrinshot ol.

---

## 9. Bosqichlar (har biri alohida commit)

1. `core/shop.ts`, `spendCoins`, buyumlar ro'yxati, debug funksiyalar + testlar 1–3, 7.
2. `ShopScene` (rasmlarsiz vaqtinchalik oddiy shakllar bilan) + Title'dagi tugma.
3. Rasmlar: shapkalar (8). Kun taklifi.
4. Shapkani o'yinlarda ko'rsatish (`core/cosmetics.ts`).
5. Tank skinlari + rasmlari.
6. Izlar.
7. Online/LAN uzatish, offline kesh, yakuniy testlar va skrinshotlar.

Har bosqich oxirida: nima qilinganini, skrinshotlarni va qolgan muammolarni yoz.
