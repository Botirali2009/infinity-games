import type * as Phaser from "phaser";
import { makeConfig, SCENE_OF } from "../core/match";
import { setLocalNames, setPlayerNames } from "../core/names";
import { newTour, pickRandom } from "../core/tournament";
import { onlineSession } from "./session";

/**
 * Yuklash tugagach onlayn seans bo'lsa shu yerdan boshlanadi.
 * Host — avval hamma yuklab bo'lishini kutadi (OnlineWait), keyin o'yin yoki turnirni boshlaydi;
 * mehmon — ko'zgu ekraniga o'tadi. true qaytarsa, oddiy menyu ochilmaydi.
 */
export function startOnline(scene: Phaser.Scene): boolean {
  const s = onlineSession.get();
  if (!s) {
    setLocalNames();
    return false;
  }
  setPlayerNames(s.names);
  if (s.role === "guest") scene.scene.start("Mirror");
  else if (Object.keys(s.slotOf).length > 1) scene.scene.start("OnlineWait");
  else launchHost(scene);
  return true;
}

/** Host: tanlangan o'yinni yoki turnirni ishga tushiradi. */
export function launchHost(scene: Phaser.Scene) {
  const s = onlineSession.get();
  if (!s) return;
  const base = { ...makeConfig(s.game, s.humans, s.difficulty, s.bots ?? true), online: true };
  if (s.tour) {
    const games = s.tour.mode === "manual" && s.tour.games.length === s.tour.size ? s.tour.games : pickRandom(s.tour.size, s.humans.length);
    scene.scene.start("TourIntro", { ...base, game: games[0], tour: newTour(games, s.tour.size, s.tour.mode) });
  } else scene.scene.start(SCENE_OF[s.game]!, base);
}
