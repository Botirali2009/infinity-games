import type * as Phaser from "phaser";
import { makeConfig, SCENE_OF } from "../core/match";
import { newTour, pickRandom } from "../core/tournament";
import { onlineSession } from "./session";

/**
 * Yuklash tugagach onlayn seans bo'lsa shu yerdan boshlanadi.
 * Host — tanlangan o'yin yoki turnirni o'zi ishga tushiradi; mehmon — ko'zgu ekraniga o'tadi.
 * true qaytarsa, oddiy menyu ochilmaydi.
 */
export function startOnline(scene: Phaser.Scene): boolean {
  const s = onlineSession.get();
  if (!s) return false;
  if (s.role === "guest") {
    scene.scene.start("Mirror");
    return true;
  }
  const base = { ...makeConfig(s.game, s.humans, s.difficulty), online: true };
  if (s.tour) {
    const games = s.tour.mode === "manual" && s.tour.games.length === s.tour.size ? s.tour.games : pickRandom(s.tour.size, s.humans.length);
    scene.scene.start("TourIntro", { ...base, game: games[0], tour: newTour(games, s.tour.size, s.tour.mode) });
  } else scene.scene.start(SCENE_OF[s.game]!, base);
  return true;
}
