import type * as Phaser from "phaser";
import { SCENE_OF, showResults, type MatchConfig, type ResultRow } from "./match";
import { recordMatch } from "./record";
import { addResult, showTourStep, tourGameCfg } from "./tournament";

/**
 * Mini-o'yin tugashi: statistika, keyin turnir bo'lsa — turnir oralig'i va keyingi o'yin,
 * bo'lmasa — natijalar oynasi. Barcha sahnalar shu yerdan foydalanadi (MatchScene va mustaqil sahnalar).
 */
export function endMatch(scene: Phaser.Scene, cfg: MatchConfig, rows: ResultRow[], startedAt: number, toMenu: () => void) {
  recordMatch(cfg, rows, startedAt);
  const tour = cfg.tour;
  if (tour) {
    const after = addResult(tour, rows);
    let moved = false;
    const next = () => {
      if (moved) return;
      moved = true;
      if (after.index >= after.games.length) scene.scene.start("TourResults", { ...cfg, tour: after });
      else {
        const game = after.games[after.index];
        scene.scene.start(SCENE_OF[game]!, { ...tourGameCfg(cfg, after), tour: after });
      }
    };
    showTourStep(scene, rows, tour, after, cfg.humans, next, toMenu);
    return;
  }
  showResults(scene, rows, cfg.humans.length > 1 ? "duo" : "solo", () => scene.scene.restart(cfg), toMenu);
}
