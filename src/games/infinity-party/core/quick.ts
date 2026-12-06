import type * as Phaser from "phaser";
import { CHARACTERS, type CharacterId } from "../config/characters";
import type { MiniGameId } from "../config/minigames";
import { makeConfig, SCENE_OF, type Difficulty, type MatchConfig } from "./match";
import { makeTeams, newTour, tourGameCfg, type Tour, type TourCup } from "./tournament";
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

/** Turnirni boshlash: birinchi o'yin darhol ochiladi */
export function startTour(
  scene: Phaser.Scene,
  o: { count: number; bots: boolean; games: MiniGameId[]; cup: TourCup; size: number; opts?: Tour["opts"] },
) {
  const humans = playerChars(o.count);
  // 2x2 da jamoalar to'liq bo'lishi kerak: bo'sh joylarga doim botlar
  const bots = o.cup === "teams" ? true : o.bots;
  const tour = newTour(o.games, o.size, o.cup === "champ" ? "manual" : "random", o.cup, o.cup === "teams" ? makeTeams(humans) : undefined, o.opts);
  const cfg = tourGameCfg({ ...makeConfig(o.games[0], humans, getDifficulty(), bots), tour }, tour);
  scene.scene.start(SCENE_OF[cfg.game]!, cfg);
}
