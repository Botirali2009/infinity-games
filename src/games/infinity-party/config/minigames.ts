/** Mini-o'yinlar ro'yxati. `status` faqat haqiqiy holatni ko'rsatadi: tayyor bo'lmagani "planned". */

export type MiniGameId =
  | "crazy-run"
  | "bounce-arena"
  | "chicken-catch"
  | "tank-battle"
  | "tank-desert"
  | "tank-city"
  | "mini-football"
  | "micro-rally"
  | "color-rush"
  | "sumo-push"
  | "bomb-tag"
  | "floor-fall"
  | "meteor-rain"
  | "snake-arena"
  | "lava-rise"
  | "snow-brawl"
  | "laser-trap"
  | "gold-rush"
  | "hot-floor"
  | "zombie-chase"
  | "air-hockey"
  | "treasure-hunt"
  | "shrinking-arena"
  | "falling-blocks"
  | "pirate-island"
  | "fishing"
  | "balloon-pop"
  | "whack-a-mole"
  | "rocket-rush"
  | "basketball";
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
  { id: "tank-desert", order: 3.1, title: "TANK: CHO'L", view: "top-down", players: { min: 1, max: 4 }, summary: "Ochiq cho'l: butalarda yashirin, quti va g'ishtlarni buz.", status: "ready" },
  { id: "tank-city", order: 3.2, title: "TANK: SHAHAR", view: "top-down", players: { min: 1, max: 4 }, summary: "Tor ko'chalar: g'isht devorlarni teshib yo'l och.", status: "ready" },
  { id: "bounce-arena", order: 4, title: "BOUNCE ARENA", view: "side", players: { min: 1, max: 2 }, summary: "Batutlarda sakrab tanga yig'. Raqibning boshiga tushsang, u tanga yo'qotadi.", status: "ready" },
  { id: "mini-football", order: 5, title: "MINI FOOTBALL", view: "side", players: { min: 1, max: 2 }, summary: "Bosh bilan futbol 2v2: P1 chap jamoada, P2 o'ng jamoada. 5 gol yoki 90 soniya.", status: "ready" },
  { id: "micro-rally", order: 6, title: "MICRO RALLY", view: "top-down", players: { min: 1, max: 4 }, summary: "3 davralik kart poygasi. Tezlatkich yo'lagi va moy dog'iga e'tibor ber.", status: "ready" },
  { id: "color-rush", order: 7, title: "COLOR RUSH", view: "top-down", players: { min: 1, max: 4 }, summary: "Yurgan joyingni o'z rangingga bo'ya, eng katta maydon yutadi.", status: "ready" },
  { id: "sumo-push", order: 8, title: "SUMO PUSH", view: "top-down", players: { min: 1, max: 4 }, summary: "Raqiblarni orolchadan itarib tushir. Zarba: Space yoki joystikni oxirigacha tortish.", status: "ready" },
  { id: "bomb-tag", order: 9, title: "BOMB TAG", view: "top-down", players: { min: 1, max: 4 }, summary: "Bombani boshqaga o'tkaz, portlaganda qo'lingda bo'lmasin.", status: "ready" },
  { id: "floor-fall", order: 10, title: "FLOOR FALL", view: "top-down", players: { min: 1, max: 4 }, summary: "Ustidan o'tgan plitka tushib ketadi. Bir joyda turma, teshikka tushma — oxirgi qolgan yutadi.", status: "ready" },
  { id: "meteor-rain", order: 11, title: "METEOR RAIN", view: "top-down", players: { min: 1, max: 4 }, summary: "Osmondan bomba yog'adi: qizil doiradan qoch. Yomg'ir tobora kuchayadi.", status: "ready" },
  { id: "snake-arena", order: 12, title: "SNAKE ARENA", view: "top-down", players: { min: 1, max: 4 }, summary: "Ilon bo'lib tanga ye, uzay. Devorga yoki boshqa ilonga tegsang — chiqasan.", status: "ready" },
  { id: "lava-rise", order: 13, title: "LAVA RISE", view: "side", players: { min: 1, max: 2 }, summary: "Pastdan lava ko'tariladi: platformalar bo'ylab cho'qqiga birinchi chiq.", status: "ready" },
  { id: "snow-brawl", order: 14, title: "SNOW BRAWL", view: "top-down", players: { min: 1, max: 4 }, summary: "Qorbo'ron: qutilar ortiga yashirin, qor to'pi ot. Eng ko'p tekkizgan yutadi.", status: "ready" },
  { id: "laser-trap", order: 15, title: "LASER TRAP", view: "top-down", players: { min: 1, max: 4 }, summary: "Markazdan aylanuvchi lazer nurlaridan qoch. Nurlar ko'payadi va yo'nalish o'zgaradi.", status: "ready" },
  { id: "gold-rush", order: 16, title: "GOLD RUSH", view: "top-down", players: { min: 1, max: 4 }, summary: "Tanga va yulduz yig'. Minalar portlasa tangalaring sochilib ketadi. 60 soniya.", status: "ready" },
  { id: "hot-floor", order: 17, title: "HOT FLOOR", view: "top-down", players: { min: 1, max: 4 }, summary: "E'lon qilingan rangdagi plitkaga yetib ol, qolganlari tushib ketadi.", status: "ready" },
  { id: "zombie-chase", order: 18, title: "ZOMBIE CHASE", view: "top-down", players: { min: 1, max: 4 }, summary: "Bitta o'yinchi zombi: tekkanini yuqtiradi. Qutilar orasida qoch va omon qol.", status: "ready" },
  { id: "air-hockey", order: 19, title: "AIR HOCKEY", view: "top-down", players: { min: 1, max: 4 }, summary: "2 ga 2 havo xokkeyi: P1 va P3 chapda, P2 va P4 o'ngda. 5 gol.", status: "ready" },
  { id: "treasure-hunt", order: 20, title: "TREASURE HUNT", view: "top-down", players: { min: 1, max: 4 }, summary: "Sandiqlarni och: tanga, yulduz yoki bomba chiqadi. Eng ko'p ochko yutadi.", status: "ready" },
  { id: "shrinking-arena", order: 21, title: "SHRINKING ARENA", view: "top-down", players: { min: 1, max: 4 }, summary: "Sumo qoidalari, lekin orolcha asta kichrayadi. Qizil chiziqdan chiqma.", status: "ready" },
  { id: "falling-blocks", order: 22, title: "FALLING BLOCKS", view: "side", players: { min: 1, max: 2 }, summary: "Tepadan qutilar tushib taxlanadi. Miltillagan joy ostida turma.", status: "ready" },
  { id: "pirate-island", order: 23, title: "PIRATE ISLAND", view: "top-down", players: { min: 1, max: 4 }, summary: "Oroldagi to'p o'zi aylanadi: to'g'ri paytda otib, boshqalarning orolini ur.", status: "ready" },
  { id: "fishing", order: 24, title: "FISHING", view: "side", players: { min: 1, max: 4 }, summary: "Qarmoq tashlab baliq ov: oltin baliq 6, yashil 3, eski etik -2 ochko.", status: "ready" },
  { id: "balloon-pop", order: 25, title: "BALLOON POP", view: "top-down", players: { min: 1, max: 4 }, summary: "Ko'tarilayotgan sharlarni yor: o'z rangingdagi 2, oltin 5 ochko, tikanli bombadan qoch.", status: "ready" },
  { id: "whack-a-mole", order: 26, title: "WHACK-A-MOLE", view: "top-down", players: { min: 1, max: 4 }, summary: "Chuqurdan chiqqan ko'rsichqon ustiga yugur: oltin 4 ochko, bombaga yaqinlashma.", status: "ready" },
  { id: "rocket-rush", order: 27, title: "ROCKET RUSH", view: "top-down", players: { min: 1, max: 4 }, summary: "Raketada asteroidlar orasidan uch, yulduz yig'.", status: "ready" },
  { id: "basketball", order: 28, title: "BASKETBALL", view: "side", players: { min: 1, max: 2 }, summary: "2 ga 2 basketbol: to'pni ol, sakrasang o'zi halqaga otadi. Uzoqdan 3 ochko.", status: "ready" },
] as const;

export const getMiniGame = (id: MiniGameId) => MINI_GAMES.find((g) => g.id === id)!;
