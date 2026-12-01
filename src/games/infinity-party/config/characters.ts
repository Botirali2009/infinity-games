/**
 * INFINITY PARTY personajlari.
 *
 * Bitta umumiy model (BOLT) va rang konfiguratsiyasi: to'rt personaj alohida modellanmaydi.
 * Faqat tana rangi va aksessuar farq qiladi. Qo'lqop, krossovka, ko'z va ∞ emblemasi
 * hech qachon qayta bo'yalmaydi (himoyalangan detallar).
 */

export type CharacterId = "bolt" | "ray" | "blaze" | "mint";
export type AccessoryId = "goggles" | "headphones" | "cap" | "star-cap";

export interface CharacterDef {
  id: CharacterId;
  name: string;
  /** Tana rangi (HEX) */
  color: string;
  /** Tana rangining Phaser uchun soni (0xRRGGBB) */
  tint: number;
  accessory: AccessoryId;
  /** Aksessuar tavsifi (asset tayyorlash uchun) */
  accessoryNote: string;
}

const hex = (c: string) => parseInt(c.slice(1), 16);

export const CHARACTERS: readonly CharacterDef[] = [
  { id: "bolt", name: "BOLT", color: "#1769FF", tint: hex("#1769FF"), accessory: "goggles", accessoryNote: "To'q sariq ko'zoynak" },
  { id: "ray", name: "RAY", color: "#F04452", tint: hex("#F04452"), accessory: "headphones", accessoryNote: "Quloqchin" },
  { id: "blaze", name: "BLAZE", color: "#FFCC00", tint: hex("#FFCC00"), accessory: "cap", accessoryNote: "Ko'k kepka" },
  { id: "mint", name: "MINT", color: "#22CC4D", tint: hex("#22CC4D"), accessory: "star-cap", accessoryNote: "Yulduzli qora/yashil kepka" },
] as const;

/** Master model: barcha personajlar BOLT anatomiyasidan foydalanadi */
export const MASTER_CHARACTER: CharacterId = "bolt";

export const getCharacter = (id: CharacterId) => CHARACTERS.find((c) => c.id === id)!;

/**
 * Master model qismlari (public/party/characters/bolt/).
 * Hozircha BOLT'ning to'liq bo'yalgan tanasi bor. Qayta bo'yash uchun kerak bo'ladigan
 * qatlamlar ro'yxati docs/infinity-party/ASSETS.md da.
 */
export const MASTER_PARTS = {
  body: "/party/characters/bolt/body.png",
  glove: "/party/characters/bolt/glove.png",
  shoe: "/party/characters/bolt/shoe.png",
} as const;
