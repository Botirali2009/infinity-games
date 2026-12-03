import { track } from "@/lib/stats";
import type { MatchConfig, ResultRow } from "./match";
import { playerNames } from "./names";

/** Mini-o'yin natijasini statistikaga yuboradi (onlaynda faqat xona egasi yuboradi — o'yin unda hisoblanadi). */
export function recordMatch(cfg: MatchConfig, rows: ResultRow[], startedAt: number) {
  track({
    t: "party",
    game: cfg.game,
    mode: cfg.online ? "online" : cfg.humans.length > 1 ? "local" : "solo",
    difficulty: cfg.difficulty,
    tour: !!cfg.tour,
    ms: Math.max(0, Math.round(performance.now() - startedAt)),
    rows: rows.map((r) => ({ c: r.def.id, h: r.human, n: r.human && playerNames[r.human - 1] ? playerNames[r.human - 1] : undefined })),
  });
}
