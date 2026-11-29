// O'yinlar katalogi. `entry` bor o'yinlar ishlaydi; `soon` — kod hali yo'q.
// Yangi o'yin qo'shish: kodni public/games/<id>/ ga joylang va shu yerda `entry` ni belgilang.

export type Mode = "1P" | "2P Local" | "LAN" | "Online" | "Co-op" | "Versus";
export type Device = "Desktop" | "Mobile";
export type License = "g" | "y" | "r";

export interface Game {
  id: string;
  title: string;
  genre: string;
  modes: Mode[];
  devices: Device[];
  offline: boolean;
  /** muqova sahnasi */
  art: string;
  /** muqova ranglari [qorong'i, yorug'] */
  colors: [string, string];
  size: string;
  added: string;
  plays: number;
  description: string;
  controls: { who: string; keys: string[] }[];
  /** O'yin kodi kirish fayli, masalan "/games/pong-duel/index.html". Yo'q bo'lsa — kod kutilmoqda. */
  entry?: string;
  license: License;
  /** Haqiqiy skrinshot muqova, masalan "/covers/2048.jpg" */
  cover?: string;
  /** Sahna nisbati: Scratch o'yinlari 4:3 */
  aspect?: "16/9" | "4/3";
  /** Muallif va litsenziya (uchinchi tomon o'yinlari uchun majburiy) */
  source?: { author: string; license: string; url: string };
  /** Kod hali yo'q — "Tez orada" sifatida ko'rsatiladi */
  soon?: boolean;
}

export const CATEGORIES: { name: string; color: string; icon: string }[] = [
  { name: "Arkada", color: "#4388FF", icon: "bolt" },
  { name: "Jang", color: "#FF5C6C", icon: "sword" },
  { name: "Stol o'yini", color: "#8B72F8", icon: "chess" },
  { name: "Sport", color: "#3DD68C", icon: "trophy" },
  { name: "Reaksiya", color: "#F5B83D", icon: "bolt" },
  { name: "Platformer", color: "#4fd1ff", icon: "jump" },
  { name: "Jumboq", color: "#c36bff", icon: "puzzle" },
  { name: "So'z o'yini", color: "#ff8a4c", icon: "font" },
  { name: "Biznes", color: "#f5b83d", icon: "trophy" },
];


export const GAMES: Game[] = [
  { id: "package-tycoon", title: "Package Tycoon", genre: "Biznes", modes: ["1P", "Online", "Versus"], devices: ["Desktop"], offline: true, art: "blocks", colors: ["#3b2a10", "#e0a63a"], size: "1.2 MB", added: "2026-11-30", plays: 3000, description: "Shinam 3D posilka saralash biznesi. Posilkalarni saralang, xodim yollang, texnologiyalarni o'rganing va o'zi ishlaydigan yetkazib berish imperiyasini quring.", controls: [{ who: "O'yinchi", keys: ["Sichqoncha", "R"] }], entry: "/games/package-tycoon/index.html", cover: "/covers/package-tycoon.jpg", source: { author: "Lewiscoded", license: "Ko'rsatilmagan", url: "https://github.com/Lewiscoded/package-tycoon" }, license: "y" },
  { id: "crossy-road", title: "Crossy Road", genre: "Arkada", modes: ["1P"], devices: ["Desktop", "Mobile"], offline: true, art: "relay", colors: ["#0b3a14", "#3ad64a"], size: "0.7 MB", added: "2026-11-30", plays: 2950, description: "Tovuqni yo'l va daryolardan o'tkazing. Mashinalarga urilmang, iloji boricha uzoqqa boring.", controls: [{ who: "O'yinchi", keys: ["↑", "←", "↓", "→"] }, { who: "Telefon", keys: ["Ekrandagi tugmalar"] }], entry: "/games/crossy-road/index.html", cover: "/covers/crossy-road.jpg", source: { author: "GeekBoySupreme", license: "MIT", url: "https://github.com/GeekBoySupreme/crossy-road" }, license: "g" },
  { id: "hexgl", title: "HexGL", genre: "Sport", modes: ["1P"], devices: ["Desktop"], offline: true, art: "orbit", colors: ["#2a1306", "#e0671a"], size: "17 MB", added: "2026-11-30", plays: 2600, description: "Futuristik 3D poyga. Kemangizni boshqaring, burilishlarda tezlikni yo'qotmang va eng yaxshi vaqtni o'rnating.", controls: [{ who: "O'yinchi", keys: ["←", "→", "↑", "A", "D"] }], entry: "/games/hexgl/index.html", cover: "/covers/hexgl.jpg", source: { author: "Thibaut Despoulain (BKcore)", license: "MIT", url: "https://github.com/BKcore/HexGL" }, license: "g" },
  { id: "2048", title: "2048", genre: "Jumboq", modes: ["1P"], devices: ["Desktop", "Mobile"], offline: true, art: "blocks", colors: ["#3b2a10", "#e0a63a"], size: "0.5 MB", added: "2026-11-30", plays: 2450, description: "Bir xil sonlarni birlashtiring va 2048 katagiga yeting. Oddiy qoidalar, cheksiz taktika.", controls: [{ who: "O'yinchi", keys: ["↑", "←", "↓", "→"] }, { who: "Telefon", keys: ["Surish"] }], entry: "/games/2048/index.html", cover: "/covers/2048.jpg", source: { author: "Gabriele Cirulli", license: "MIT", url: "https://github.com/gabrielecirulli/2048" }, license: "g" },
  { id: "hextris", title: "Hextris", genre: "Jumboq", modes: ["1P"], devices: ["Desktop", "Mobile"], offline: true, art: "c4", colors: ["#1b2233", "#5a6b8f"], size: "1.7 MB", added: "2026-11-30", plays: 1990, description: "Tetris'dan ilhomlangan olti burchakli jumboq. Olti burchakni aylantirib, bir xil rangdagi bloklarni yig'ing.", controls: [{ who: "O'yinchi", keys: ["←", "→", "Space"] }, { who: "Telefon", keys: ["Chap/o'ng teginish"] }], entry: "/games/hextris/index.html", cover: "/covers/hextris.jpg", source: { author: "Hextris jamoasi", license: "GPL-3.0", url: "https://github.com/Hextris/hextris" }, license: "g" },
  { id: "clumsy-bird", title: "Clumsy Bird", genre: "Arkada", modes: ["1P"], devices: ["Desktop", "Mobile"], offline: true, art: "relay", colors: ["#06283d", "#1aa6d9"], size: "4.0 MB", added: "2026-11-30", plays: 2120, description: "Qushni quvurlar orasidan uchiring. Bitta tugma, juda ko'p urinish.", controls: [{ who: "O'yinchi", keys: ["Space", "Sichqoncha"] }, { who: "Ovoz", keys: ["M"] }], entry: "/games/clumsy-bird/index.html", cover: "/covers/clumsy-bird.jpg", source: { author: "Ellison Leão", license: "GPL-3.0", url: "https://github.com/ellisonleao/clumsy-bird" }, license: "g" },
  { id: "tower-builder", title: "Tower Builder", genre: "Reaksiya", modes: ["1P"], devices: ["Desktop", "Mobile"], offline: true, art: "blocks", colors: ["#3a0d1d", "#d6345f"], size: "2.0 MB", added: "2026-11-30", plays: 1760, description: "Kran bilan qavatlarni aniq tushiring va eng baland binoni quring. Bir xato, minora qulaydi.", controls: [{ who: "O'yinchi", keys: ["Sichqoncha", "Teginish"] }], entry: "/games/tower-builder/index.html", cover: "/covers/tower-builder.jpg", source: { author: "BMQB, Inc. (iamkun)", license: "MIT", url: "https://github.com/iamkun/tower_game" }, license: "g" },
  { id: "tetris", title: "Tetris Classic", genre: "Jumboq", modes: ["1P"], devices: ["Desktop"], offline: true, art: "blocks", colors: ["#120a35", "#5a2fd1"], size: "0.1 MB", added: "2026-11-30", plays: 1530, description: "Klassik bloklar jumbog'i. Qatorlarni to'ldiring va tezlik oshgan sari omon qoling.", controls: [{ who: "O'yinchi", keys: ["←", "→", "↑", "↓", "Space"] }], entry: "/games/tetris/index.html", cover: "/covers/tetris.jpg", source: { author: "Jake Gordon", license: "MIT", url: "https://github.com/jakesgordon/javascript-tetris" }, license: "g" },
  // Scratch o'yinlari (TurboWarp orqali, onlayn)
  { id: "hill-climb-russian", title: "Hill Climb Racing: Russian Cars", genre: "Sport", modes: ["1P"], devices: ["Desktop"], offline: false, art: "pong", colors: ["#1d2a0b", "#7bbf2a"], size: "Onlayn", added: "2026-11-30", plays: 3100, description: "Ruscha mashinalar bilan Hill Climb Racing. Tepaliklardan oshing, yoqilg'i yig'ing va ag'darilib ketmang.", controls: [{ who: "O'yinchi", keys: ["→", "←"] }], entry: "https://turbowarp.org/321161927/embed?autoplay", aspect: "4/3", cover: "https://cdn2.scratch.mit.edu/get_image/project/321161927_480x360.png", source: { author: "Scratch hamjamiyati (v2.2)", license: "CC BY-SA 2.0 (Scratch)", url: "https://scratch.mit.edu/projects/321161927/" }, license: "y" },
  { id: "tank-trouble", title: "Tank Trouble", genre: "Jang", modes: ["1P", "2P Local", "Versus"], devices: ["Desktop"], offline: false, art: "pong", colors: ["#2a0f3d", "#7a2bd6"], size: "Onlayn", added: "2026-11-30", plays: 2800, description: "Labirintdagi tanklar dueli. O'qlar devordan qaytadi, power-up'lar o'yinni o'zgartiradi. Kompyuterga qarshi yoki do'st bilan.", controls: [{ who: "1-o'yinchi", keys: ["↑", "←", "↓", "→", "M"] }, { who: "2-o'yinchi", keys: ["E", "S", "D", "F", "Q"] }], entry: "https://turbowarp.org/69090646/embed?autoplay", aspect: "4/3", cover: "https://cdn2.scratch.mit.edu/get_image/project/69090646_480x360.png", source: { author: "howeson1", license: "CC BY-SA 2.0 (Scratch)", url: "https://scratch.mit.edu/projects/69090646/" }, license: "y" },
  { id: "soccer-2p", title: "Soccer 2P", genre: "Sport", modes: ["1P", "2P Local", "Versus"], devices: ["Desktop"], offline: false, art: "pong", colors: ["#05343a", "#0fa58a"], size: "Onlayn", added: "2026-11-30", plays: 2400, description: "Ikki kishilik futbol: kompyuterga qarshi yoki bitta klaviaturada do'st bilan.", controls: [{ who: "1-o'yinchi", keys: ["↑", "←", "↓", "→"] }, { who: "2-o'yinchi", keys: ["W", "A", "S", "D"] }, { who: "Boshlash", keys: ["Space"] }], entry: "https://turbowarp.org/10059341/embed?autoplay", aspect: "4/3", cover: "https://cdn2.scratch.mit.edu/get_image/project/10059341_480x360.png", source: { author: "Scratch muallifi", license: "CC BY-SA 2.0 (Scratch)", url: "https://scratch.mit.edu/projects/10059341/" }, license: "y" },
  { id: "f1-duel", title: "2D Formula 1", genre: "Sport", modes: ["2P Local", "Versus"], devices: ["Desktop"], offline: false, art: "pong", colors: ["#3d0b0b", "#e0341f"], size: "Onlayn", added: "2026-11-30", plays: 2000, description: "Ikki kishilik F1 poygasi. 4 ta trassadan birini tanlang, marraga birinchi yetgan yutadi.", controls: [{ who: "1-o'yinchi", keys: ["W", "A", "D"] }, { who: "2-o'yinchi", keys: ["↑", "←", "→"] }], entry: "https://turbowarp.org/116098565/embed?autoplay", aspect: "4/3", cover: "https://cdn2.scratch.mit.edu/get_image/project/116098565_480x360.png", source: { author: "Scratch muallifi", license: "CC BY-SA 2.0 (Scratch)", url: "https://scratch.mit.edu/projects/116098565/" }, license: "y" },
  { id: "super-scratch-smash", title: "Super Scratch Smash", genre: "Jang", modes: ["2P Local", "Versus"], devices: ["Desktop"], offline: false, art: "pong", colors: ["#3d0b14", "#e0344f"], size: "Onlayn", added: "2026-11-30", plays: 2300, description: "Smash Bros uslubidagi 2 kishilik jang. Raqibni maydondan uloqtirib tashlang.", controls: [{ who: "1-o'yinchi", keys: ["↑", "←", "↓", "→"] }, { who: "2-o'yinchi", keys: ["W", "A", "S", "D"] }], entry: "https://turbowarp.org/399510205/embed?autoplay", aspect: "4/3", cover: "https://cdn2.scratch.mit.edu/get_image/project/399510205_480x360.png", source: { author: "The_Updator", license: "CC BY-SA 2.0 (Scratch)", url: "https://scratch.mit.edu/projects/399510205/" }, license: "y" },
  { id: "arms-scratch", title: "ARMS Scratch Edition", genre: "Jang", modes: ["1P", "2P Local", "Versus"], devices: ["Desktop"], offline: false, art: "pong", colors: ["#22104a", "#6b43e8"], size: "Onlayn", added: "2026-11-30", plays: 1900, description: "Prujinali qo'llar bilan jang. 2 kishilik rejimda besh raundlik bellashuv.", controls: [{ who: "1-o'yinchi", keys: ["W", "A", "S", "D", "E"] }, { who: "2-o'yinchi", keys: ["↑", "←", "↓", "→", "Space"] }], entry: "https://turbowarp.org/206672380/embed?autoplay", aspect: "4/3", cover: "https://cdn2.scratch.mit.edu/get_image/project/206672380_480x360.png", source: { author: "Scratch muallifi", license: "CC BY-SA 2.0 (Scratch)", url: "https://scratch.mit.edu/projects/206672380/" }, license: "y" },
  { id: "fighting-game", title: "Fighting Game", genre: "Jang", modes: ["2P Local", "Versus"], devices: ["Desktop"], offline: false, art: "pong", colors: ["#3d2006", "#e08a12"], size: "Onlayn", added: "2026-11-30", plays: 1800, description: "Street Fighter uslubidagi jang: zarba, tepish, blok va kombolar.", controls: [{ who: "1-o'yinchi", keys: ["W", "A", "S", "D"] }, { who: "2-o'yinchi", keys: ["↑", "←", "↓", "→", "K", "L"] }], entry: "https://turbowarp.org/294093608/embed?autoplay", aspect: "4/3", cover: "https://cdn2.scratch.mit.edu/get_image/project/294093608_480x360.png", source: { author: "Scratch muallifi", license: "CC BY-SA 2.0 (Scratch)", url: "https://scratch.mit.edu/projects/294093608/" }, license: "y" },
  { id: "ninja-duel", title: "Ninja Duel", genre: "Jang", modes: ["2P Local", "Versus"], devices: ["Desktop"], offline: false, art: "pong", colors: ["#06283d", "#1aa6d9"], size: "Onlayn", added: "2026-11-30", plays: 1700, description: "Ikki ninja, ikki tayoq. Do'stingizni yiqitguncha jang qiling.", controls: [{ who: "1-o'yinchi", keys: ["W", "A", "D", "S"] }, { who: "2-o'yinchi", keys: ["↑", "←", "→", "↓"] }], entry: "https://turbowarp.org/258722242/embed?autoplay", aspect: "4/3", cover: "https://cdn2.scratch.mit.edu/get_image/project/258722242_480x360.png", source: { author: "Scratch muallifi", license: "CC BY-SA 2.0 (Scratch)", url: "https://scratch.mit.edu/projects/258722242/" }, license: "y" },
  { id: "geometry-dash", title: "Geometry Dash", genre: "Arkada", modes: ["1P"], devices: ["Desktop"], offline: false, art: "pong", colors: ["#0b1d40", "#2a6bd6"], size: "Onlayn", added: "2026-11-30", plays: 2600, description: "Geometry Dash'ning Scratch remeyki: ritmga mos sakrang, tikanlarga tegmang.", controls: [{ who: "O'yinchi", keys: ["Space", "↑", "Sichqoncha"] }], entry: "https://turbowarp.org/305194541/embed?autoplay", aspect: "4/3", cover: "https://cdn2.scratch.mit.edu/get_image/project/305194541_480x360.png", source: { author: "Scratch muallifi (griffpatch asosida)", license: "CC BY-SA 2.0 (Scratch)", url: "https://scratch.mit.edu/projects/305194541/" }, license: "y" },
  { id: "appel", title: "Appel", genre: "Platformer", modes: ["1P"], devices: ["Desktop"], offline: false, art: "pong", colors: ["#0b2a12", "#3ab04a"], size: "Onlayn", added: "2026-11-30", plays: 2200, description: "griffpatch'ning mashhur platformeri: olma qahramon, qiyin sakrashlar va o'z darajangizni yasash.", controls: [{ who: "O'yinchi", keys: ["←", "→", "↑", "Space"] }], entry: "https://turbowarp.org/60917032/embed?autoplay", aspect: "4/3", cover: "https://cdn2.scratch.mit.edu/get_image/project/60917032_480x360.png", source: { author: "griffpatch", license: "CC BY-SA 2.0 (Scratch)", url: "https://scratch.mit.edu/projects/60917032/" }, license: "y" },
  { id: "hill-climb", title: "Hill Climb Racing", genre: "Sport", modes: ["1P"], devices: ["Desktop"], offline: false, art: "pong", colors: ["#0b2340", "#3a8ad6"], size: "Onlayn", added: "2026-11-30", plays: 2900, description: "griffpatch'ning mashhur Hill Climb Racing remeyki. Gaz va tormoz bilan muvozanatni saqlang.", controls: [{ who: "O'yinchi", keys: ["→", "←", "V"] }], entry: "https://turbowarp.org/56667360/embed?autoplay", aspect: "4/3", cover: "https://cdn2.scratch.mit.edu/get_image/project/56667360_480x360.png", source: { author: "griffpatch", license: "CC BY-SA 2.0 (Scratch)", url: "https://scratch.mit.edu/projects/56667360/" }, license: "y" },
];

export const FEATURED = ["hill-climb-russian", "package-tycoon", "tank-trouble"];

export const getGame = (id: string) => GAMES.find((g) => g.id === id);
export const isTwoPlayer = (g: Game) => g.modes.includes("2P Local");
export const MODES: Mode[] = ["1P", "2P Local", "LAN", "Co-op", "Versus", "Online"];

export const isPlayable = (g: Game) => !!g.entry;
