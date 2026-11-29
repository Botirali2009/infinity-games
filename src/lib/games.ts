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
];


export const GAMES: Game[] = [
  { id: "hexgl", title: "HexGL", genre: "Sport", modes: ["1P"], devices: ["Desktop"], offline: true, art: "orbit", colors: ["#2a1306", "#e0671a"], size: "17 MB", added: "2026-11-30", plays: 2600, description: "Futuristik 3D poyga. Kemangizni boshqaring, burilishlarda tezlikni yo'qotmang va eng yaxshi vaqtni o'rnating.", controls: [{ who: "O'yinchi", keys: ["←", "→", "↑", "A", "D"] }], entry: "/games/hexgl/index.html", cover: "/covers/hexgl.jpg", source: { author: "Thibaut Despoulain (BKcore)", license: "MIT", url: "https://github.com/BKcore/HexGL" }, license: "g" },
  { id: "2048", title: "2048", genre: "Jumboq", modes: ["1P"], devices: ["Desktop", "Mobile"], offline: true, art: "blocks", colors: ["#3b2a10", "#e0a63a"], size: "0.5 MB", added: "2026-11-30", plays: 2450, description: "Bir xil sonlarni birlashtiring va 2048 katagiga yeting. Oddiy qoidalar, cheksiz taktika.", controls: [{ who: "O'yinchi", keys: ["↑", "←", "↓", "→"] }, { who: "Telefon", keys: ["Surish"] }], entry: "/games/2048/index.html", cover: "/covers/2048.jpg", source: { author: "Gabriele Cirulli", license: "MIT", url: "https://github.com/gabrielecirulli/2048" }, license: "g" },
  { id: "hextris", title: "Hextris", genre: "Jumboq", modes: ["1P"], devices: ["Desktop", "Mobile"], offline: true, art: "c4", colors: ["#1b2233", "#5a6b8f"], size: "1.7 MB", added: "2026-11-30", plays: 1990, description: "Tetris'dan ilhomlangan olti burchakli jumboq. Olti burchakni aylantirib, bir xil rangdagi bloklarni yig'ing.", controls: [{ who: "O'yinchi", keys: ["←", "→", "Space"] }, { who: "Telefon", keys: ["Chap/o'ng teginish"] }], entry: "/games/hextris/index.html", cover: "/covers/hextris.jpg", source: { author: "Hextris jamoasi", license: "GPL-3.0", url: "https://github.com/Hextris/hextris" }, license: "g" },
  { id: "clumsy-bird", title: "Clumsy Bird", genre: "Arkada", modes: ["1P"], devices: ["Desktop", "Mobile"], offline: true, art: "relay", colors: ["#06283d", "#1aa6d9"], size: "4.0 MB", added: "2026-11-30", plays: 2120, description: "Qushni quvurlar orasidan uchiring. Bitta tugma, juda ko'p urinish.", controls: [{ who: "O'yinchi", keys: ["Space", "Sichqoncha"] }, { who: "Ovoz", keys: ["M"] }], entry: "/games/clumsy-bird/index.html", cover: "/covers/clumsy-bird.jpg", source: { author: "Ellison Leão", license: "GPL-3.0", url: "https://github.com/ellisonleao/clumsy-bird" }, license: "g" },
  { id: "tower-builder", title: "Tower Builder", genre: "Reaksiya", modes: ["1P"], devices: ["Desktop", "Mobile"], offline: true, art: "blocks", colors: ["#3a0d1d", "#d6345f"], size: "2.0 MB", added: "2026-11-30", plays: 1760, description: "Kran bilan qavatlarni aniq tushiring va eng baland binoni quring. Bir xato, minora qulaydi.", controls: [{ who: "O'yinchi", keys: ["Sichqoncha", "Teginish"] }], entry: "/games/tower-builder/index.html", cover: "/covers/tower-builder.jpg", source: { author: "BMQB, Inc. (iamkun)", license: "MIT", url: "https://github.com/iamkun/tower_game" }, license: "g" },
  { id: "tetris", title: "Tetris Classic", genre: "Jumboq", modes: ["1P"], devices: ["Desktop"], offline: true, art: "blocks", colors: ["#120a35", "#5a2fd1"], size: "0.1 MB", added: "2026-11-30", plays: 1530, description: "Klassik bloklar jumbog'i. Qatorlarni to'ldiring va tezlik oshgan sari omon qoling.", controls: [{ who: "O'yinchi", keys: ["←", "→", "↑", "↓", "Space"] }], entry: "/games/tetris/index.html", cover: "/covers/tetris.jpg", source: { author: "Jake Gordon", license: "MIT", url: "https://github.com/jakesgordon/javascript-tetris" }, license: "g" },
  // Scratch o'yinlari (TurboWarp orqali, onlayn)
  { id: "hill-climb", title: "Hill Climb Racing", genre: "Sport", modes: ["1P"], devices: ["Desktop"], offline: false, art: "pong", colors: ["#0b2340", "#3a8ad6"], size: "Onlayn", added: "2026-11-30", plays: 2900, description: "griffpatch'ning mashhur Hill Climb Racing remeyki. Gaz va tormoz bilan muvozanatni saqlang.", controls: [{ who: "O'yinchi", keys: ["→", "←", "V"] }], entry: "https://turbowarp.org/56667360/embed?autoplay", aspect: "4/3", cover: "https://cdn2.scratch.mit.edu/get_image/project/56667360_480x360.png", source: { author: "griffpatch", license: "CC BY-SA 2.0 (Scratch)", url: "https://scratch.mit.edu/projects/56667360/" }, license: "y" },
];

export const FEATURED = ["hill-climb", "hexgl", "2048"];

export const getGame = (id: string) => GAMES.find((g) => g.id === id);
export const isTwoPlayer = (g: Game) => g.modes.includes("2P Local");
export const MODES: Mode[] = ["1P", "2P Local", "LAN", "Co-op", "Versus", "Online"];

export const isPlayable = (g: Game) => !!g.entry;
