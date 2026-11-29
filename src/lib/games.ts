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

const P1 = "1-o'yinchi";
const P2 = "2-o'yinchi";
const ARROWS = ["↑", "←", "↓", "→"];
const WASD = ["W", "A", "S", "D"];

export const GAMES: Game[] = [
  { id: "hexgl", title: "HexGL", genre: "Sport", modes: ["1P"], devices: ["Desktop"], offline: true, art: "orbit", colors: ["#2a1306", "#e0671a"], size: "17 MB", added: "2026-11-30", plays: 2600, description: "Futuristik 3D poyga. Kemangizni boshqaring, burilishlarda tezlikni yo'qotmang va eng yaxshi vaqtni o'rnating.", controls: [{ who: "O'yinchi", keys: ["←", "→", "↑", "A", "D"] }], entry: "/games/hexgl/index.html", cover: "/covers/hexgl.jpg", source: { author: "Thibaut Despoulain (BKcore)", license: "MIT", url: "https://github.com/BKcore/HexGL" }, license: "g" },
  { id: "2048", title: "2048", genre: "Jumboq", modes: ["1P"], devices: ["Desktop", "Mobile"], offline: true, art: "blocks", colors: ["#3b2a10", "#e0a63a"], size: "0.5 MB", added: "2026-11-30", plays: 2450, description: "Bir xil sonlarni birlashtiring va 2048 katagiga yeting. Oddiy qoidalar, cheksiz taktika.", controls: [{ who: "O'yinchi", keys: ["↑", "←", "↓", "→"] }, { who: "Telefon", keys: ["Surish"] }], entry: "/games/2048/index.html", cover: "/covers/2048.jpg", source: { author: "Gabriele Cirulli", license: "MIT", url: "https://github.com/gabrielecirulli/2048" }, license: "g" },
  { id: "hextris", title: "Hextris", genre: "Jumboq", modes: ["1P"], devices: ["Desktop", "Mobile"], offline: true, art: "c4", colors: ["#1b2233", "#5a6b8f"], size: "1.7 MB", added: "2026-11-30", plays: 1990, description: "Tetris'dan ilhomlangan olti burchakli jumboq. Olti burchakni aylantirib, bir xil rangdagi bloklarni yig'ing.", controls: [{ who: "O'yinchi", keys: ["←", "→", "Space"] }, { who: "Telefon", keys: ["Chap/o'ng teginish"] }], entry: "/games/hextris/index.html", cover: "/covers/hextris.jpg", source: { author: "Hextris jamoasi", license: "GPL-3.0", url: "https://github.com/Hextris/hextris" }, license: "g" },
  { id: "clumsy-bird", title: "Clumsy Bird", genre: "Arkada", modes: ["1P"], devices: ["Desktop", "Mobile"], offline: true, art: "relay", colors: ["#06283d", "#1aa6d9"], size: "4.0 MB", added: "2026-11-30", plays: 2120, description: "Qushni quvurlar orasidan uchiring. Bitta tugma, juda ko'p urinish.", controls: [{ who: "O'yinchi", keys: ["Space", "Sichqoncha"] }, { who: "Ovoz", keys: ["M"] }], entry: "/games/clumsy-bird/index.html", cover: "/covers/clumsy-bird.jpg", source: { author: "Ellison Leão", license: "GPL-3.0", url: "https://github.com/ellisonleao/clumsy-bird" }, license: "g" },
  { id: "tower-builder", title: "Tower Builder", genre: "Reaksiya", modes: ["1P"], devices: ["Desktop", "Mobile"], offline: true, art: "blocks", colors: ["#3a0d1d", "#d6345f"], size: "2.0 MB", added: "2026-11-30", plays: 1760, description: "Kran bilan qavatlarni aniq tushiring va eng baland binoni quring. Bir xato, minora qulaydi.", controls: [{ who: "O'yinchi", keys: ["Sichqoncha", "Teginish"] }], entry: "/games/tower-builder/index.html", cover: "/covers/tower-builder.jpg", source: { author: "BMQB, Inc. (iamkun)", license: "MIT", url: "https://github.com/iamkun/tower_game" }, license: "g" },
  { id: "tetris", title: "Tetris Classic", genre: "Jumboq", modes: ["1P"], devices: ["Desktop"], offline: true, art: "blocks", colors: ["#120a35", "#5a2fd1"], size: "0.1 MB", added: "2026-11-30", plays: 1530, description: "Klassik bloklar jumbog'i. Qatorlarni to'ldiring va tezlik oshgan sari omon qoling.", controls: [{ who: "O'yinchi", keys: ["←", "→", "↑", "↓", "Space"] }], entry: "/games/tetris/index.html", cover: "/covers/tetris.jpg", source: { author: "Jake Gordon", license: "MIT", url: "https://github.com/jakesgordon/javascript-tetris" }, license: "g" },
  // Tez orada: 2 kishilik o'yinlar (kod hali yo'q)
  { id: "pong-duel", title: "Pong Duel", genre: "Arkada", modes: ["2P Local", "LAN", "Versus"], devices: ["Desktop", "Mobile"], offline: true, art: "pong", colors: ["#0b2a6b", "#1a4fd6"], size: "1.2 MB", added: "2026-11-28", plays: 1840, description: "Klassik ping-pong. Ikki o'yinchi bitta ekranda, birinchi bo'lib 7 ochko olgan yutadi.", controls: [{ who: P1, keys: ["W", "S"] }, { who: P2, keys: ["↑", "↓"] }], license: "g", soon: true },
  { id: "tank-arena", title: "Tank Arena", genre: "Jang", modes: ["2P Local", "LAN", "Versus"], devices: ["Desktop"], offline: true, art: "tank", colors: ["#2a0f3d", "#7a2bd6"], size: "3.4 MB", added: "2026-11-26", plays: 1320, description: "Kichik arenada ikki tank. Devor orqasiga yashirining va raqibni 3 marta uring.", controls: [{ who: P1, keys: [...WASD, "Space"] }, { who: P2, keys: [...ARROWS, "Enter"] }], license: "g", soon: true },
  { id: "four-in-row", title: "To'rtlik", genre: "Stol o'yini", modes: ["2P Local", "Online"], devices: ["Desktop", "Mobile"], offline: true, art: "c4", colors: ["#0d1f4d", "#3462e0"], size: "0.8 MB", added: "2026-11-25", plays: 1105, description: "Donalarni tushiring va to'rttasini bir qatorga tizing.", controls: [{ who: "Har ikkisi", keys: ["Sichqoncha", "Teginish"] }], license: "g", soon: true },
  { id: "air-hockey", title: "Air Hockey", genre: "Sport", modes: ["2P Local", "LAN", "Versus"], devices: ["Desktop", "Mobile"], offline: true, art: "hockey", colors: ["#05343a", "#0fa58a"], size: "1.6 MB", added: "2026-11-27", plays: 1510, description: "Tez shayba, kuchli zarba. Telefonda ikki o'yinchi ekranning ikki tomonida.", controls: [{ who: P1, keys: ["Sichqoncha"] }, { who: P2, keys: ARROWS }], license: "g", soon: true },
  { id: "snake-duel", title: "Ilon Duel", genre: "Arkada", modes: ["2P Local", "Versus"], devices: ["Desktop", "Mobile"], offline: true, art: "snake", colors: ["#062a22", "#16b36b"], size: "0.9 MB", added: "2026-11-24", plays: 960, description: "Ikki ilon bitta maydonda. Raqibni to'siqqa haydang.", controls: [{ who: P1, keys: WASD }, { who: P2, keys: ARROWS }], license: "g", soon: true },
  { id: "xo-pro", title: "XO Pro", genre: "Stol o'yini", modes: ["2P Local", "Online"], devices: ["Desktop", "Mobile"], offline: true, art: "ttt", colors: ["#22104a", "#6b43e8"], size: "0.5 MB", added: "2026-11-22", plays: 840, description: "5×5 maydon, to'rtta belgi qatori. Qisqa partiya, katta taktika.", controls: [{ who: "Har ikkisi", keys: ["Sichqoncha", "Teginish"] }], license: "g", soon: true },
  { id: "reflex-duel", title: "Reflex Duel", genre: "Reaksiya", modes: ["2P Local", "Versus"], devices: ["Desktop", "Mobile"], offline: true, art: "react", colors: ["#3d2006", "#e08a12"], size: "0.6 MB", added: "2026-11-23", plays: 1275, description: "Signal yonganda birinchi bosgan yutadi. Erta bossangiz raund yo'qoladi.", controls: [{ who: P1, keys: ["L Shift"] }, { who: P2, keys: ["R Shift"] }], license: "g", soon: true },
  { id: "relay-run", title: "Relay Run", genre: "Platformer", modes: ["2P Local", "Co-op"], devices: ["Desktop"], offline: true, art: "relay", colors: ["#06283d", "#1aa6d9"], size: "4.1 MB", added: "2026-11-29", plays: 420, description: "Ikki qahramon bog'langan. Birga sakrang va chiqishga yeting.", controls: [{ who: P1, keys: WASD }, { who: P2, keys: ARROWS }], license: "g", soon: true },
];

export const FEATURED = ["hexgl", "2048", "hextris"];

export const getGame = (id: string) => GAMES.find((g) => g.id === id);
export const isTwoPlayer = (g: Game) => !g.modes.includes("1P");
export const MODES: Mode[] = ["1P", "2P Local", "LAN", "Co-op", "Versus", "Online"];

export const isPlayable = (g: Game) => !!g.entry;
