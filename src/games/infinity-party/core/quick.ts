import { CHARACTERS, type CharacterId } from "../config/characters";
import type { MiniGameId } from "../config/minigames";
import { makeConfig, type Difficulty, type MatchConfig } from "./match";
import { localChar } from "./stats";

/** Bot qiyinligi: sozlamalarda tanlanadi, qurilmada saqlanadi */
const DIFF_KEY = "ip_diff";
export function getDifficulty(): Difficulty {
  try {
    const v = localStorage.getItem(DIFF_KEY);
    if (v === "easy" || v === "medium" || v === "hard") return v;
  } catch {
    /* */
  }
  return "medium";
}
export function setDifficulty(d: Difficulty) {
  try {
    localStorage.setItem(DIFF_KEY, d);
  } catch {
    /* */
  }
}

/** O'yinchilar personajlari: P1 — profildagi personaj, qolganlari tartib bo'yicha */
export function playerChars(count: number): CharacterId[] {
  const me = localChar();
  return [me, ...CHARACTERS.map((c) => c.id).filter((id) => id !== me)].slice(0, count);
}

/** Tez o'yin sozlamasi */
export function quickConfig(game: MiniGameId, count: number, bots: boolean, extra: Partial<MatchConfig> = {}): MatchConfig {
  return { ...makeConfig(game, playerChars(count), getDifficulty(), bots), ...extra };
}
