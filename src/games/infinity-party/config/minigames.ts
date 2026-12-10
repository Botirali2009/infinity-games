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
  | "basketball"
  | "speed-tap"
  | "magnets"
  | "color-claim";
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
  { id: "crazy-run", order: 1, title: "CRAZY RUN", view: "side", players: { min: 1, max: 2 }, summary: "Tuzoqlar to'la yo'ldan marraga birinchi yugurib bor. Bolg'a va tikanlarga tegsang, oxirgi bayroqchadan qayta boshlaysan.", status: "ready" },
  { id: "chicken-catch", order: 2, title: "CHICKEN CATCH", view: "top-down", players: { min: 1, max: 4 }, summary: "Tovuqlarni tutib, o'z qo'rangga olib bor. Oltin tovuq 3 ochko. Tovuq ko'targanni turtsang, tovug'i qochib ketadi.", status: "ready" },
  { id: "tank-battle", order: 3, title: "TANK BATTLE", view: "top-down", players: { min: 1, max: 4 }, summary: "Tankda jang qil: devorlarni buz, bonuslarni ol. Klassik, Bayroq yoki Nokaut rejimini va xaritani o'zing tanlaysan.", status: "ready" },
  { id: "bounce-arena", order: 4, title: "BOUNCE ARENA", view: "side", players: { min: 1, max: 2 }, summary: "Batutlarda sakrab tanga yig'. Raqibning boshiga sakrab tushsang, uning tangalari sochilib ketadi.", status: "ready" },
  { id: "mini-football", order: 5, title: "MINI FOOTBALL", view: "side", players: { min: 1, max: 2 }, summary: "Futbol: to'pni bosh va oyoq bilan raqib darvozasiga kirit. 5 gol urgan yoki vaqt tugaganda oldinda bo'lgan jamoa yutadi.", status: "ready" },
  { id: "micro-rally", order: 6, title: "MICRO RALLY", view: "top-down", players: { min: 1, max: 4 }, summary: "3 davralik poyga: birinchi bo'lib marraga kel. Tezlatkich yo'lagidan foydalan, moy dog'ida sirpanib ketasan.", status: "ready" },
  { id: "color-rush", order: 7, title: "COLOR RUSH", view: "top-down", players: { min: 1, max: 4 }, summary: "Yurgan joying sening rangingga bo'yaladi. Vaqt tugaganda eng katta maydonni bo'yagan yutadi.", status: "ready" },
  { id: "sumo-push", order: 8, title: "SUMO PUSH", view: "top-down", players: { min: 1, max: 4 }, summary: "Raqiblarni orolchadan itarib tushir, o'zing tushib ketma. Zarba tugmasi bilan kuchli itarasan. Oxirgi qolgan yutadi.", status: "ready" },
  { id: "bomb-tag", order: 9, title: "BOMB TAG", view: "top-down", players: { min: 1, max: 4 }, summary: "Bomba qo'lingda bo'lsa, boshqaga tegib uni o'tkaz. Bomba portlaganda qo'lida bo'lgan chiqadi. Oxirgi qolgan yutadi.", status: "ready" },
  { id: "floor-fall", order: 10, title: "FLOOR FALL", view: "top-down", players: { min: 1, max: 4 }, summary: "Ustidan o'tgan plitka biroz o'tib tushib ketadi. Doim harakatda bo'l, teshikka tushma. Oxirgi qolgan yutadi.", status: "ready" },
  { id: "meteor-rain", order: 11, title: "METEOR RAIN", view: "top-down", players: { min: 1, max: 4 }, summary: "Osmondan meteor yog'adi: yerdagi qizil doiralardan qoch. Yomg'ir tobora kuchayadi. Oxirgi qolgan yutadi.", status: "ready" },
  { id: "snake-arena", order: 12, title: "SNAKE ARENA", view: "top-down", players: { min: 1, max: 4 }, summary: "Ilon bo'lib tanga ye va uzay. Devorga yoki boshqa ilonga urilsang chiqasan. Oxirgi qolgan, bir nechta qolsa eng ko'p yegan yutadi.", status: "ready" },
  { id: "lava-rise", order: 13, title: "LAVA RISE", view: "side", players: { min: 1, max: 2 }, summary: "Pastdan lava ko'tarilyapti: platformalardan sakrab yuqoriga chiq. Lavaga tegsang chiqasan.", status: "ready" },
  { id: "snow-brawl", order: 14, title: "SNOW BRAWL", view: "top-down", players: { min: 1, max: 4 }, summary: "Qor to'pi bilan raqiblarni ur, qutilar ortiga yashirin. Eng ko'p tekkizgan yutadi.", status: "ready" },
  { id: "laser-trap", order: 15, title: "LASER TRAP", view: "top-down", players: { min: 1, max: 4 }, summary: "O'rtadan aylanayotgan lazer nurlaridan sakrab yoki chetlab qoch. Nurlar ko'payib boradi. Oxirgi qolgan yutadi.", status: "ready" },
  { id: "gold-rush", order: 16, title: "GOLD RUSH", view: "top-down", players: { min: 1, max: 4 }, summary: "Tanga va yulduzlarni yig'. Mina portlasa, tangalaring sochilib ketadi. Vaqt tugaganda eng boy o'yinchi yutadi.", status: "ready" },
  { id: "hot-floor", order: 17, title: "HOT FLOOR", view: "top-down", players: { min: 1, max: 4 }, summary: "Ekranda chiqqan rangdagi plitkaga yugur, qolgan plitkalar tushib ketadi. Oxirgi qolgan yutadi.", status: "ready" },
  { id: "zombie-chase", order: 18, title: "ZOMBIE CHASE", view: "top-down", players: { min: 1, max: 4 }, summary: "Bitta o'yinchi zombi: kimga tegsa, u ham zombiga aylanadi. Odamlar qochib omon qolishga, zombilar hammani yuqtirishga harakat qiladi.", status: "ready" },
  { id: "air-hockey", order: 19, title: "AIR HOCKEY", view: "top-down", players: { min: 1, max: 4 }, summary: "Havo xokkeyi: shaybani raqib darvozasiga ur, o'z darvozangni himoya qil. 5 gol urgan jamoa yutadi.", status: "ready" },
  { id: "treasure-hunt", order: 20, title: "TREASURE HUNT", view: "top-down", players: { min: 1, max: 4 }, summary: "Sandiqlarni och: ichidan tanga, yulduz yoki bomba chiqadi. Eng ko'p ochko yig'gan yutadi.", status: "ready" },
  { id: "shrinking-arena", order: 21, title: "SHRINKING ARENA", view: "top-down", players: { min: 1, max: 4 }, summary: "Raqiblarni maydondan itarib chiqar, maydon esa asta kichrayadi. Oxirgi qolgan yutadi.", status: "ready" },
  { id: "falling-blocks", order: 22, title: "FALLING BLOCKS", view: "side", players: { min: 1, max: 2 }, summary: "Tepadan qutilar tushadi: miltillagan joy ostida turma, taxlangan qutilar ustiga chiq. Oxirgi qolgan yutadi.", status: "ready" },
  { id: "pirate-island", order: 23, title: "PIRATE ISLAND", view: "top-down", players: { min: 1, max: 4 }, summary: "Har kimning o'z oroli va to'pi bor. To'pni to'g'ri paytda otib, boshqalarning orolini ur. Oxirgi qolgan orol yutadi.", status: "ready" },
  { id: "fishing", order: 24, title: "FISHING", view: "side", players: { min: 1, max: 4 }, summary: "Qarmoq tashlab baliq ov. Oltin baliq 6, yashil 3 ochko, eski etik esa ochkoni kamaytiradi.", status: "ready" },
  { id: "balloon-pop", order: 25, title: "BALLOON POP", view: "top-down", players: { min: 1, max: 4 }, summary: "Ko'tarilayotgan sharlarni yor: o'z rangingdagi shar 2, oltin shar 5 ochko. Tikanli bombaga tegma.", status: "ready" },
  { id: "whack-a-mole", order: 26, title: "WHACK-A-MOLE", view: "top-down", players: { min: 1, max: 4 }, summary: "Chuqurdan chiqqan ko'rsichqonning ustiga yugurib bor. Oltin ko'rsichqon 4 ochko. Bombadan uzoq tur.", status: "ready" },
  { id: "rocket-rush", order: 27, title: "ROCKET RUSH", view: "top-down", players: { min: 1, max: 4 }, summary: "Raketada asteroidlar orasidan uchib, yulduz yig'. Asteroidga urilsang chiqasan.", status: "ready" },
  { id: "basketball", order: 28, title: "BASKETBALL", view: "side", players: { min: 1, max: 2 }, summary: "Basketbol: to'pni olib halqaga ot, sakrasang o'zi otadi. Uzoqdan otilgan to'p 3 ochko.", status: "ready" },
  { id: "speed-tap", order: 29, title: "SPEED TAP", view: "side", players: { min: 1, max: 4 }, summary: "Harakat tugmasini takror bosib tezlaning va marraga birinchi yeting. Bosib turish tezlik bermaydi.", status: "ready" },
  { id: "magnets", order: 30, title: "MAGNETS", view: "top-down", players: { min: 1, max: 4 }, summary: "Magnit maydoniga metall sharlarni torting. Kattaroq shar ko‘proq ochko beradi, tikanli mina esa ochkoni olib qo‘yadi.", status: "ready" },
  { id: "color-claim", order: 31, title: "COLOR CLAIM", view: "top-down", players: { min: 1, max: 4 }, summary: "Hududingizdan chiqib iz qoldiring va o‘z rangingizga qaytib maydonni egallang. Raqib izini kesing, tezlik, muzlatish, sekinlatish va qalqon bonuslarini oling.", status: "ready" },
] as const;

export const getMiniGame = (id: MiniGameId) => MINI_GAMES.find((g) => g.id === id)!;
