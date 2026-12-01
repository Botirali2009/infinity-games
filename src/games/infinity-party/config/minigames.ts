/** Olti mini-o'yin. `status` faqat haqiqiy holatni ko'rsatadi: tayyor bo'lmagani "planned". */

export type MiniGameId = "crazy-run" | "mini-football" | "micro-rally" | "color-rush" | "chicken-catch" | "bounce-arena";
export type View = "side" | "top-down";
export type MiniGameStatus = "planned" | "in-progress" | "ready";

export interface MiniGameDef {
  id: MiniGameId;
  order: number;
  title: string;
  view: View;
  players: { min: number; max: number };
  summary: string;
  status: MiniGameStatus;
}

export const MINI_GAMES: readonly MiniGameDef[] = [
  { id: "crazy-run", order: 1, title: "CRAZY RUN", view: "side", players: { min: 1, max: 4 }, summary: "Platformali poyga: harakatlanuvchi platformalar, aylanuvchi bolg'alar, checkpoint va marra.", status: "ready" },
  { id: "mini-football", order: 2, title: "MINI FOOTBALL", view: "top-down", players: { min: 2, max: 4 }, summary: "Tepadan ko'rinishdagi arkada futbol, 1v1 va 2v2.", status: "planned" },
  { id: "micro-rally", order: 3, title: "MICRO RALLY", view: "top-down", players: { min: 1, max: 4 }, summary: "Tepadan ko'rinishdagi poyga: trassalar, aylanalar, marra.", status: "planned" },
  { id: "color-rush", order: 4, title: "COLOR RUSH", view: "top-down", players: { min: 2, max: 4 }, summary: "Hudud egallash: eng katta maydonni bo'yagan yutadi.", status: "planned" },
  { id: "chicken-catch", order: 5, title: "CHICKEN CATCH", view: "top-down", players: { min: 1, max: 4 }, summary: "Arenada tovuqlarni tutish, vaqtli raundlar.", status: "planned" },
  { id: "bounce-arena", order: 6, title: "BOUNCE ARENA", view: "side", players: { min: 1, max: 4 }, summary: "Bitta ekranli arena: batutlar, tangalar, raqibning boshiga sakrash. 60 soniyada eng ko'p ball.", status: "ready" },
] as const;
