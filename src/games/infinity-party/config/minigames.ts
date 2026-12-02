/** Mini-o'yinlar ro'yxati. `status` faqat haqiqiy holatni ko'rsatadi: tayyor bo'lmagani "planned". */

export type MiniGameId =
  | "crazy-run"
  | "bounce-arena"
  | "chicken-catch"
  | "tank-battle"
  | "mini-football"
  | "micro-rally"
  | "color-rush"
  | "sumo-push"
  | "bomb-tag";
export type View = "side" | "top-down";
export type MiniGameStatus = "planned" | "in-progress" | "ready";

export interface MiniGameDef {
  id: MiniGameId;
  order: number;
  title: string;
  view: View;
  /** bitta qurilmada nechta odam o'ynay oladi (qolgan joylarni botlar to'ldiradi) */
  players: { min: number; max: number };
  summary: string;
  status: MiniGameStatus;
}

export const MINI_GAMES: readonly MiniGameDef[] = [
  { id: "crazy-run", order: 1, title: "CRAZY RUN", view: "side", players: { min: 1, max: 2 }, summary: "Bolg'alar, tikanlar va harakatlanuvchi platformalar orqali marraga birinchi yet.", status: "ready" },
  { id: "chicken-catch", order: 2, title: "CHICKEN CATCH", view: "top-down", players: { min: 1, max: 4 }, summary: "Arenadagi tovuqlarni birma-bir qo'lda ko'tarib o'z qo'rangga olib bor. Oltin tovuq 3 ball. Raqibni turtsang, tovug'i qochadi. Hammasi tutilsa yoki 2 daqiqada tugaydi.", status: "ready" },
  { id: "tank-battle", order: 3, title: "TANK BATTLE", view: "top-down", players: { min: 1, max: 4 }, summary: "Devorlarni buz, bonus yig', oxirgi qolgan tank yutadi.", status: "ready" },
  { id: "bounce-arena", order: 4, title: "BOUNCE ARENA", view: "side", players: { min: 1, max: 2 }, summary: "Batutlarda sakrab tanga yig'. Raqibning boshiga tushsang, u tanga yo'qotadi.", status: "ready" },
  { id: "mini-football", order: 5, title: "MINI FOOTBALL", view: "side", players: { min: 1, max: 2 }, summary: "Bosh bilan futbol 2v2: P1 chap jamoada, P2 o'ng jamoada. 5 gol yoki 90 soniya.", status: "ready" },
  { id: "micro-rally", order: 6, title: "MICRO RALLY", view: "top-down", players: { min: 1, max: 4 }, summary: "3 davralik kart poygasi. Tezlatkich yo'lagi va moy dog'iga e'tibor ber.", status: "ready" },
  { id: "color-rush", order: 7, title: "COLOR RUSH", view: "top-down", players: { min: 1, max: 4 }, summary: "Yurgan joyingni o'z rangingga bo'ya, eng katta maydon yutadi.", status: "ready" },
  { id: "sumo-push", order: 8, title: "SUMO PUSH", view: "top-down", players: { min: 1, max: 4 }, summary: "Raqiblarni orolchadan itarib tushir. Zarba: Space yoki joystikni oxirigacha tortish. 3 jon.", status: "ready" },
  { id: "bomb-tag", order: 9, title: "BOMB TAG", view: "top-down", players: { min: 1, max: 4 }, summary: "Bombani boshqaga o'tkaz, portlaganda qo'lingda bo'lmasin.", status: "ready" },
] as const;

export const getMiniGame = (id: MiniGameId) => MINI_GAMES.find((g) => g.id === id)!;
