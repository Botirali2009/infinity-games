import * as Phaser from "phaser";
import { humanTag } from "./names";
import { markHostUi } from "../online/session";
import { CHARACTERS, type CharacterId } from "../config/characters";
import { MINI_GAMES, getMiniGame, type MiniGameId } from "../config/minigames";
import { button, FONT } from "../ui/button";
import { pinToScreen, rowPlace, SCENE_OF, winnerTitle, type ResultRow } from "./match";

/**
 * TURNIR: 3, 5 yoki 7 ta mini-o'yin ketma-ket. Har o'yindagi o'rin uchun ochko: 1-o'rin 4, 2-o'rin 3, 3-o'rin 2, 4-o'rin 1.
 * Oxirida eng ko'p ochko to'plagan g'olib (teng bo'lsa — ko'proq g'alaba).
 */

export const TOUR_SIZES = [3, 5, 7] as const;
export type TourSize = (typeof TOUR_SIZES)[number];
export const PLACE_POINTS = [4, 3, 2, 1];

export interface Tour {
  games: MiniGameId[];
  index: number;
  points: Partial<Record<CharacterId, number>>;
  wins: Partial<Record<CharacterId, number>>;
  /** har o'yin natijasi: o'rinlar tartibida personajlar */
  history: { game: MiniGameId; order: CharacterId[] }[];
  /** turnir sozlamasi — "yana" tugmasi uchun */
  size: TourSize;
  mode: "random" | "manual";
}

export const playable = (humans: number) => MINI_GAMES.filter((g) => g.status === "ready" && SCENE_OF[g.id] && g.players.max >= humans);

/** Tasodifiy N ta o'yin (takrorlanmaydi; odamlar soniga mos keladiganlari). */
export function pickRandom(size: number, humans: number): MiniGameId[] {
  const pool = Phaser.Utils.Array.Shuffle(playable(humans).map((g) => g.id));
  return pool.slice(0, size);
}

export function newTour(games: MiniGameId[], size: TourSize, mode: Tour["mode"]): Tour {
  return { games, index: 0, points: {}, wins: {}, history: [], size, mode };
}

/** O'yin natijasini turnirga qo'shadi (yangi obyekt qaytaradi). */
/** O'rin uchun ochko; jamoa o'yinida qatorning o'z ochkosi */
export const rowPts = (r: ResultRow, i: number) => r.pts ?? PLACE_POINTS[rowPlace(r, i) - 1] ?? 0;

export function addResult(t: Tour, rows: ResultRow[]): Tour {
  const points = { ...t.points };
  const wins = { ...t.wins };
  rows.forEach((r, i) => {
    points[r.def.id] = (points[r.def.id] ?? 0) + rowPts(r, i);
    if (rowPlace(r, i) === 1) wins[r.def.id] = (wins[r.def.id] ?? 0) + 1;
  });
  return { ...t, points, wins, index: t.index + 1, history: [...t.history, { game: t.games[t.index], order: rows.map((r) => r.def.id) }] };
}

export function standings(t: Tour) {
  return CHARACTERS.map((c) => ({ def: c, pts: t.points[c.id] ?? 0, wins: t.wins[c.id] ?? 0 }))
    .filter((s) => s.pts > 0 || t.history.some((h) => h.order.includes(s.def.id)))
    .sort((a, b) => b.pts - a.pts || b.wins - a.wins);
}

/**
 * O'yin tugagach turnir oynasi: shu o'yindagi o'rinlar va umumiy jadval.
 * humans: P raqamlari ko'rinishi uchun (personaj → P1..P4).
 */
export function showTourStep(scene: Phaser.Scene, rows: ResultRow[], before: Tour, after: Tour, humans: CharacterId[], onNext: () => void, onQuit: () => void) {
  const ov = scene.add.container(0, 0).setDepth(300);
  markHostUi(ov);
  ov.add(scene.add.rectangle(0, 0, 1280, 720, 0, 0.001).setOrigin(0).setInteractive());
  ov.add(scene.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.65).setOrigin(0));
  ov.add(scene.add.rectangle(640, 350, 860, 560, 0x1a1033, 0.97).setStrokeStyle(5, 0xffc93c));
  const n = before.index + 1;
  const total = before.games.length;
  ov.add(scene.add.text(640, 104, `TURNIR · ${n}/${total}`, { fontFamily: FONT, fontSize: "20px", fontStyle: "900", color: "#b9b3e6" }).setOrigin(0.5));
  /** inson: "ISM · PERSONAJ", bot: "PERSONAJ · bot" */
  const who = (id: CharacterId, name: string) => {
    const k = humans.indexOf(id);
    return k >= 0 ? `${humanTag(k + 1)} · ${name}` : `${name} · bot`;
  };
  ov.add(scene.add.text(640, 146, `${getMiniGame(before.games[before.index]).title}: ${winnerTitle(rows, "solo")}`, { fontFamily: FONT, fontSize: "34px", fontStyle: "900", color: "#ffc93c", stroke: "#000000", strokeThickness: 5 }).setOrigin(0.5));

  // chap: shu o'yin o'rinlari
  ov.add(scene.add.text(260, 200, "SHU O'YIN", { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: "#8f88c0" }).setOrigin(0, 0.5));
  rows.forEach((r, i) => {
    const y = 240 + i * 50;
    const pl = rowPlace(r, i);
    ov.add(scene.add.text(260, y, `${pl}`, { fontFamily: FONT, fontSize: "26px", fontStyle: "900", color: pl === 1 ? "#ffc93c" : "#ffffff" }).setOrigin(0, 0.5));
    ov.add(scene.add.circle(306, y, 12, r.def.tint).setStrokeStyle(3, 0xffffff));
    ov.add(scene.add.text(328, y, who(r.def.id, r.def.name), { fontFamily: FONT, fontSize: "20px", fontStyle: "800", color: "#ffffff" }).setOrigin(0, 0.5));
    ov.add(scene.add.text(600, y, `+${rowPts(r, i)}`, { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color: "#3fe07f" }).setOrigin(1, 0.5));
  });

  // o'ng: umumiy jadval (ochko oshib boradi)
  ov.add(scene.add.text(680, 200, "UMUMIY", { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: "#8f88c0" }).setOrigin(0, 0.5));
  const table = standings(after);
  const maxPts = Math.max(1, ...table.map((s) => s.pts), PLACE_POINTS[0] * total);
  table.forEach((s, i) => {
    const y = 240 + i * 50;
    const prev = before.points[s.def.id] ?? 0;
    ov.add(scene.add.circle(694, y, 12, s.def.tint).setStrokeStyle(3, 0xffffff));
    ov.add(scene.add.rectangle(716, y, 260, 22, 0x0b0620).setOrigin(0, 0.5));
    const bar = scene.add.rectangle(716, y, Math.max(2, (260 * prev) / maxPts), 22, s.def.tint).setOrigin(0, 0.5);
    ov.add(bar);
    scene.tweens.add({ targets: bar, width: Math.max(2, (260 * s.pts) / maxPts), duration: 700, delay: 250 + i * 80, ease: "Cubic.out" });
    const t = scene.add.text(990, y, `${prev}`, { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color: "#ffffff" }).setOrigin(0, 0.5);
    ov.add(t);
    scene.tweens.addCounter({ from: prev, to: s.pts, duration: 700, delay: 250 + i * 80, onUpdate: (tw) => t.setText(`${Math.round(tw.getValue() ?? s.pts)}`) });
  });

  const last = after.index >= after.games.length;
  const nextTitle = last ? "" : getMiniGame(after.games[after.index]).title;
  if (!last) ov.add(scene.add.text(640, 482, `Keyingi: ${nextTitle}`, { fontFamily: FONT, fontSize: "18px", fontStyle: "800", color: "#d8d4ff" }).setOrigin(0.5));
  ov.add(button(scene, 520, 550, last ? "YAKUNIY NATIJA" : "KEYINGI O'YIN", onNext, { w: 300, hint: "Enter" }));
  ov.add(button(scene, 820, 550, "CHIQISH", onQuit, { w: 200, color: 0x5a33a8, hint: "Esc" }));
  pinToScreen(ov);
  scene.data.set("uiOpen", true);
  scene.input.keyboard?.once("keydown-ENTER", onNext);
}
