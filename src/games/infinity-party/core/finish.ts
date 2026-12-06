import type * as Phaser from "phaser";
import { showResults, type MatchConfig, type ResultRow } from "./match";
import { recordMatch } from "./record";
import { addResult } from "./tournament";

/**
 * Mini-o'yin tugashi: statistika, keyin turnir bo'lsa — turnir oralig'i va keyingi o'yin,
 * bo'lmasa — natijalar oynasi. Barcha sahnalar shu yerdan foydalanadi (MatchScene va mustaqil sahnalar).
 */
export function endMatch(scene: Phaser.Scene, cfg: MatchConfig, rows: ResultRow[], startedAt: number, toMenu: () => void) {
  recordMatch(cfg, rows, startedAt);
  const tour = cfg.tour;
  if (tour) {
    // turnir: o'yinlar orasidagi oyna (ochkolar), keyin keyingi o'yin yoki yakun
    const after = addResult(tour, rows);
    setTimeout(() => scene.sys.isActive() && scene.scene.start("TourStep", { cfg, rows, before: tour, after }), 900);
    void toMenu;
    return;
  }
  showResults(scene, rows, cfg, () => scene.scene.restart(cfg), toMenu);
}
