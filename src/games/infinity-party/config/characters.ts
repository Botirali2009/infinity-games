/**
 * INFINITY PARTY personajlari.
 *
 * Hammasi bitta anatomiya (BOLT): shar tana, 2 qo'lqop, 2 krossovka. Har birining qismlari alohida rasm.
 * Rig o'lchamlari (shar markazi va radiusi) config/rig.generated.ts da.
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


export const getCharacter = (id: CharacterId) => CHARACTERS.find((c) => c.id === id)!;

/** Har personajning qismlari (scripts/party_slice.py kesib chiqaradi). */
export const partsFor = (id: CharacterId) => ({
  body: `/party/characters/${id}/body.png`,
  glove: `/party/characters/${id}/glove.png`,
  shoe: `/party/characters/${id}/shoe.png`,
});
