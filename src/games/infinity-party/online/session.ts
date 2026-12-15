import type { Equipment } from "../core/shop";
import type { CharacterId } from "../config/characters";
import type { MiniGameId } from "../config/minigames";
import type { Difficulty, TourCfg } from "./net";

/**
 * Onlayn o'yin seansi: Phaser bilan sahifa (PartyStage) o'rtasidagi umumiy holat.
 * Host: o'yinni o'zi hisoblaydi. Mehmon: host yuborgan ekranni ko'rsatadi (MirrorScene).
 */
export interface OnlineSession {
  role: "host" | "guest";
  game: MiniGameId;
  difficulty: Difficulty;
  bots?: boolean;
  tour: TourCfg | null;
  /** o'yinchilar tartibi: 0 — host (P1), keyin xonadagi joy bo'yicha */
  humans: CharacterId[];
  cosmetics?: Partial<Record<CharacterId, Equipment>>;
  /** socket id → P raqami (2..4), faqat host uchun */
  slotOf: Record<string, number>;
  /** o'yinchilar ismi, humans bilan bir xil tartibda */
  names: string[];
  /** shu qurilmadagi o'yinchining personaji (mehmon joystigi rangi uchun) */
  me: CharacterId;
  /** onlayn o'yindan lobbiga qaytish (sahifa beradi) */
  exit: () => void;
}

export interface RemoteInput {
  x: number;
  y: number;
  a: boolean;
  j: boolean;
  t: boolean;
}

let current: OnlineSession | null = null;
/** P raqami → mehmondan kelgan oxirgi tugmalar (host'da) */
export const remoteInput: Record<number, RemoteInput> = {};

export const onlineSession = {
  get: () => current,
  set(s: OnlineSession | null) {
    current = s;
    for (const k of Object.keys(remoteInput)) delete remoteInput[Number(k)];
  },
};

/** Uzatilmaydigan obyektlar (hostning o'z joystigi va h.k.). Konteyner belgilansa, ichidagilar ham o'tkazib yuboriladi. */
export const noSync = new WeakSet<object>();
export function markNoSync(o: object) {
  noSync.add(o);
}

/**
 * Xona egasi bosadigan oynalar (natija, turnir oralig'i, pauza). Ochiq turganda mehmonlarga
 * "Xona egasi davom ettiradi" yozuvi chiqadi — ular bu tugmalarni bosa olmaydi.
 */
export const hostUi = new Set<object>();
export function markHostUi(o: { once: (ev: string, fn: () => void) => unknown }) {
  hostUi.add(o);
  o.once("destroy", () => hostUi.delete(o));
}
