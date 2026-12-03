import { track } from "@/lib/stats";
import { stream } from "../online/net";
import { rowPlace, type MatchConfig, type ResultRow } from "./match";
import { playerNames } from "./names";
import { recordLocal, recordTour } from "./stats";
import type { CharacterId } from "../config/characters";

/**
 * Mini-o'yin natijasi: shu qurilma statistikasiga yoziladi va serverga yuboriladi.
 * Onlaynda o'yin xona egasida hisoblanadi — u natijani mehmonlarga ham yuboradi, ular o'z statistikasiga yozadi.
 */
export function recordMatch(cfg: MatchConfig, rows: ResultRow[], startedAt: number) {
  const list = rows.map((r, i) => ({ c: r.def.id, h: r.human, n: r.human && playerNames[r.human - 1] ? playerNames[r.human - 1] : undefined, p: r.place !== undefined ? rowPlace(r, i) : undefined }));
  recordLocal(cfg.game, list, { meSlot: 1, online: !!cfg.online, tour: !!cfg.tour });
  if (cfg.online) stream.event({ type: "result", game: cfg.game, rows: list, tour: !!cfg.tour });
  track({
    t: "party",
    game: cfg.game,
    mode: cfg.online ? "online" : cfg.humans.length > 1 ? "local" : "solo",
    difficulty: cfg.difficulty,
    tour: !!cfg.tour,
    ms: Math.max(0, Math.round(performance.now() - startedAt)),
    rows: list,
  });
}

/** Turnir g'olibi (TourResults sahnasi bir marta chaqiradi). */
export function recordTourEnd(cfg: MatchConfig, champ: CharacterId) {
  const h = cfg.humans.indexOf(champ) + 1;
  recordTour(champ, h, 1);
  if (cfg.online) stream.event({ type: "tour", champ, h });
}
