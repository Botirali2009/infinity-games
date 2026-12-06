import * as Phaser from "phaser";
import { humanTag } from "./names";
import { markHostUi } from "../online/session";
import { CHARACTERS, type CharacterId } from "../config/characters";
import { MINI_GAMES, getMiniGame, type MiniGameId } from "../config/minigames";
import { button, FONT } from "../ui/button";
import { pinToScreen, rowPlace, SCENE_OF, winnerTitle, type ResultRow } from "./match";

/**
 * TURNIR. O'rin uchun ochko: 4 kishi bo'lsa +3, +2, +1, 0 (3 kishi: +2, +1, 0). Jamoaviy o'yinda g'olib jamoa +3, durang +1.
 * Kuboklar: tasodifiy (3 o'yin, slot-mashinada), chempionat (5/7/9, qo'lda yoki tasodifiy tanlanadi),
 * 2x2 (3 ta jamoaviy o'yin: P1+P3 va P2+P4), tank kubogi (3 ta tank jangi, slot-mashinada).
 * Oxirida eng ko'p ochko to'plagan g'olib (teng bo'lsa — ko'proq g'alaba).
 */

export const TOUR_SIZES = [5, 7, 9] as const;
/** onlayn xonada 3/5/7 ham bo'lishi mumkin */
export type TourSize = number;
export const PLACE_POINTS = [4, 3, 2, 1];
export type TourCup = "random" | "champ" | "teams" | "tank";
export const CUP_NAMES: Record<TourCup, string> = { random: "TASODIFIY", champ: "CHEMPIONAT", teams: "2 x 2", tank: "TANK KUBOGI" };
export const TEAM_NAMES = ["KO'K JAMOA", "QIZIL JAMOA"];
export const TEAM_TINT = [0x3b8bff, 0xff4d5e];
export const TEAM_HEX = ["#6aa8ff", "#ff7480"];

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
  cup?: TourCup;
  /** har o'yin uchun qo'shimcha sozlama (tank: xarita va rejim) */
  opts?: { map?: number; tankMode?: "classic" | "knockout" | "ctf" }[];
  /** 2x2 kubogida: personaj → jamoa (0 ko'k: P1, P3; 1 qizil: P2, P4) */
  teamOf?: Partial<Record<CharacterId, 0 | 1>>;
}

export const playable = (humans: number) => MINI_GAMES.filter((g) => g.status === "ready" && SCENE_OF[g.id] && g.players.max >= humans);

/** Tasodifiy N ta o'yin (takrorlanmaydi; odamlar soniga mos keladiganlari). */
export function pickRandom(size: number, humans: number): MiniGameId[] {
  const pool = Phaser.Utils.Array.Shuffle(playable(humans).map((g) => g.id));
  return pool.slice(0, size);
}

export function newTour(games: MiniGameId[], size: TourSize, mode: Tour["mode"], cup?: TourCup, teamOf?: Tour["teamOf"], opts?: Tour["opts"]): Tour {
  return { games, index: 0, points: {}, wins: {}, history: [], size, mode, cup: cup ?? (mode === "manual" ? "champ" : "random"), teamOf, opts };
}

/** 2x2 kubogi o'yinlari: faqat jamoaviy (tank — bayroq rejimida) */
export const TEAM_POOL: { game: MiniGameId; tankMode?: "ctf" }[] = [{ game: "basketball" }, { game: "mini-football" }, { game: "air-hockey" }, { game: "tank-battle", tankMode: "ctf" }];

/** Jamoalar: o'rinlar tartibi bo'yicha odamlar, keyin botlar; juft joylar ko'k, toq joylar qizil (o'yinlardagi bilan bir xil) */
export function makeTeams(humans: CharacterId[]): Tour["teamOf"] {
  const order = [...humans, ...CHARACTERS.map((c) => c.id).filter((id) => !humans.includes(id))].slice(0, 4);
  return Object.fromEntries(order.map((id, i) => [id, (i % 2) as 0 | 1]));
}

/** Tank kubogida har o'yin boshqa rejim va tasodifiy xarita */
const TANK_CYCLE = ["classic", "knockout", "ctf"] as const;
/** Turnirdagi navbatdagi o'yin sozlamasi */
export function tourGameCfg<T extends { game: MiniGameId; map?: number; tankMode?: (typeof TANK_CYCLE)[number] }>(cfg: T, tour: Tour): T {
  const game = tour.games[tour.index];
  const o = tour.opts?.[tour.index];
  if (o) return { ...cfg, game, map: o.map, tankMode: o.tankMode };
  if (tour.cup === "tank") return { ...cfg, game, map: undefined, tankMode: TANK_CYCLE[tour.index % TANK_CYCLE.length] };
  return { ...cfg, game, map: undefined, tankMode: undefined };
}

/** O'yin natijasini turnirga qo'shadi (yangi obyekt qaytaradi). */
/** O'rin uchun ochko; jamoa o'yinida qatorning o'z ochkosi */
export const rowPts = (r: ResultRow, i: number, n = 4) => r.pts ?? Math.max(0, n - rowPlace(r, i));

export function addResult(t: Tour, rows: ResultRow[]): Tour {
  const points = { ...t.points };
  const wins = { ...t.wins };
  rows.forEach((r, i) => {
    points[r.def.id] = (points[r.def.id] ?? 0) + rowPts(r, i, rows.length);
    if (rowPlace(r, i) === 1) wins[r.def.id] = (wins[r.def.id] ?? 0) + 1;
  });
  return { ...t, points, wins, index: t.index + 1, history: [...t.history, { game: t.games[t.index], order: rows.map((r) => r.def.id) }] };
}

/** 2x2: jamoalar ochkosi (a'zolar ochkosi yig'indisi) */
export function teamStandings(t: Tour) {
  const teams = [0, 1].map((team) => {
    const members = CHARACTERS.filter((c) => t.teamOf?.[c.id] === team);
    return { team, members, pts: members.reduce((s, c) => s + (t.points[c.id] ?? 0), 0), wins: members.reduce((s, c) => s + (t.wins[c.id] ?? 0), 0) };
  });
  return teams.sort((a, b) => b.pts - a.pts || b.wins - a.wins);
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
    ov.add(scene.add.text(600, y, `+${rowPts(r, i, rows.length)}`, { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color: "#3fe07f" }).setOrigin(1, 0.5));
  });

  // o'ng: umumiy jadval (ochko oshib boradi); 2x2 da jamoalar
  ov.add(scene.add.text(680, 200, "UMUMIY", { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: "#8f88c0" }).setOrigin(0, 0.5));
  if (after.cup === "teams") {
    const prevT = teamStandings(before);
    const teams = teamStandings(after);
    const maxT = Math.max(1, ...teams.map((s) => s.pts));
    teams.forEach((s, i) => {
      const y = 250 + i * 80;
      const prev = prevT.find((p) => p.team === s.team)?.pts ?? 0;
      ov.add(scene.add.text(680, y - 22, TEAM_NAMES[s.team], { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: TEAM_HEX[s.team] }).setOrigin(0, 0.5));
      s.members.forEach((m, k) => ov.add(scene.add.circle(880 + k * 24, y - 22, 9, m.tint).setStrokeStyle(2, 0xffffff)));
      ov.add(scene.add.rectangle(680, y + 6, 296, 24, 0x0b0620).setOrigin(0, 0.5));
      const bar = scene.add.rectangle(680, y + 6, Math.max(2, (296 * prev) / maxT), 24, TEAM_TINT[s.team]).setOrigin(0, 0.5);
      ov.add(bar);
      scene.tweens.add({ targets: bar, width: Math.max(2, (296 * s.pts) / maxT), duration: 700, delay: 250, ease: "Cubic.out" });
      const t = scene.add.text(990, y + 6, `${prev}`, { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: "#ffffff" }).setOrigin(0, 0.5);
      ov.add(t);
      scene.tweens.addCounter({ from: prev, to: s.pts, duration: 700, delay: 250, onUpdate: (tw) => t.setText(`${Math.round(tw.getValue() ?? s.pts)}`) });
    });
  }
  const table = after.cup === "teams" ? [] : standings(after);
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
  // chiqish: tasodifan bosilsa turnir yo'qolmasin — tasdiq so'raladi
  const ask = () => {
    if (scene.children.getByName("quitAsk")) return;
    const q = scene.add.container(0, 0).setDepth(330).setName("quitAsk");
    markHostUi(q);
    q.add(scene.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.6).setOrigin(0).setInteractive());
    q.add(scene.add.rectangle(640, 360, 520, 240, 0x1a1033, 0.98).setStrokeStyle(5, 0xf04452));
    q.add(scene.add.text(640, 300, "TURNIRDAN CHIQASIZMI?", { fontFamily: FONT, fontSize: "30px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5));
    q.add(scene.add.text(640, 340, "Ochkolar saqlanmaydi", { fontFamily: FONT, fontSize: "16px", fontStyle: "800", color: "#d8d4ff" }).setOrigin(0.5));
    q.add(button(scene, 530, 410, "CHIQISH", onQuit, { w: 190, color: 0xf04452 }));
    q.add(button(scene, 750, 410, "DAVOM", () => q.destroy(), { w: 190, color: 0x5a33a8 }));
    pinToScreen(q);
  };
  ov.add(button(scene, 820, 550, "CHIQISH", ask, { w: 200, color: 0x5a33a8, hint: "Esc" }));
  pinToScreen(ov);
  scene.data.set("uiOpen", true);
  scene.input.keyboard?.once("keydown-ENTER", onNext);
}
