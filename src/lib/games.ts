// O'yinlar katalogi. Hozircha namuna yozuvlar: o'yin kodi ulanmagan (entry yo'q).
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
  { id: "pong-duel", title: "Pong Duel", genre: "Arkada", modes: ["2P Local", "LAN", "Versus"], devices: ["Desktop", "Mobile"], offline: true, art: "pong", colors: ["#0b2a6b", "#1a4fd6"], size: "1.2 MB", added: "2026-11-28", plays: 1840, description: "Klassik ping-pong. Ikki o'yinchi bitta ekranda, birinchi bo'lib 7 ochko olgan yutadi.", controls: [{ who: P1, keys: ["W", "S"] }, { who: P2, keys: ["↑", "↓"] }], license: "g" },
  { id: "tank-arena", title: "Tank Arena", genre: "Jang", modes: ["2P Local", "LAN", "Versus"], devices: ["Desktop"], offline: true, art: "tank", colors: ["#2a0f3d", "#7a2bd6"], size: "3.4 MB", added: "2026-11-26", plays: 1320, description: "Kichik arenada ikki tank. Devor orqasiga yashirining va raqibni 3 marta uring.", controls: [{ who: P1, keys: [...WASD, "Space"] }, { who: P2, keys: [...ARROWS, "Enter"] }], license: "g" },
  { id: "four-in-row", title: "To'rtlik", genre: "Stol o'yini", modes: ["2P Local", "Online"], devices: ["Desktop", "Mobile"], offline: true, art: "c4", colors: ["#0d1f4d", "#3462e0"], size: "0.8 MB", added: "2026-11-25", plays: 1105, description: "Donalarni tushiring va to'rttasini bir qatorga tizing.", controls: [{ who: "Har ikkisi", keys: ["Sichqoncha", "Teginish"] }], license: "g" },
  { id: "air-hockey", title: "Air Hockey", genre: "Sport", modes: ["2P Local", "LAN", "Versus"], devices: ["Desktop", "Mobile"], offline: true, art: "hockey", colors: ["#05343a", "#0fa58a"], size: "1.6 MB", added: "2026-11-27", plays: 1510, description: "Tez shayba, kuchli zarba. Telefonda ikki o'yinchi ekranning ikki tomonida.", controls: [{ who: P1, keys: ["Sichqoncha"] }, { who: P2, keys: ARROWS }], license: "g" },
  { id: "snake-duel", title: "Ilon Duel", genre: "Arkada", modes: ["2P Local", "Versus"], devices: ["Desktop", "Mobile"], offline: true, art: "snake", colors: ["#062a22", "#16b36b"], size: "0.9 MB", added: "2026-11-24", plays: 960, description: "Ikki ilon bitta maydonda. Raqibni to'siqqa haydang.", controls: [{ who: P1, keys: WASD }, { who: P2, keys: ARROWS }], license: "g" },
  { id: "xo-pro", title: "XO Pro", genre: "Stol o'yini", modes: ["2P Local", "Online"], devices: ["Desktop", "Mobile"], offline: true, art: "ttt", colors: ["#22104a", "#6b43e8"], size: "0.5 MB", added: "2026-11-22", plays: 840, description: "5×5 maydon, to'rtta belgi qatori. Qisqa partiya, katta taktika.", controls: [{ who: "Har ikkisi", keys: ["Sichqoncha", "Teginish"] }], license: "g" },
  { id: "reflex-duel", title: "Reflex Duel", genre: "Reaksiya", modes: ["2P Local", "Versus"], devices: ["Desktop", "Mobile"], offline: true, art: "react", colors: ["#3d2006", "#e08a12"], size: "0.6 MB", added: "2026-11-23", plays: 1275, description: "Signal yonganda birinchi bosgan yutadi. Erta bossangiz raund yo'qoladi.", controls: [{ who: P1, keys: ["L Shift"] }, { who: P2, keys: ["R Shift"] }], license: "g" },
  { id: "relay-run", title: "Relay Run", genre: "Platformer", modes: ["2P Local", "Co-op"], devices: ["Desktop"], offline: true, art: "relay", colors: ["#06283d", "#1aa6d9"], size: "4.1 MB", added: "2026-11-29", plays: 420, description: "Ikki qahramon bog'langan. Birga sakrang va chiqishga yeting.", controls: [{ who: P1, keys: WASD }, { who: P2, keys: ARROWS }], license: "g" },
  { id: "orbit-drift", title: "Orbit Drift", genre: "Arkada", modes: ["1P"], devices: ["Desktop", "Mobile"], offline: true, art: "orbit", colors: ["#120a35", "#5a2fd1"], size: "1.4 MB", added: "2026-11-21", plays: 2210, description: "Gravitatsiya bilan uchib, yulduzlarni yig'ing.", controls: [{ who: "O'yinchi", keys: ["Space"] }], license: "g" },
  { id: "block-stack", title: "Block Stack", genre: "Jumboq", modes: ["1P"], devices: ["Desktop", "Mobile"], offline: true, art: "blocks", colors: ["#2b0b3d", "#b13be0"], size: "1.0 MB", added: "2026-11-20", plays: 1980, description: "Bloklarni joylashtiring, qatorlarni tozalang.", controls: [{ who: "O'yinchi", keys: ["←", "→", "↓", "Space"] }], license: "g" },
  { id: "maze-rush", title: "Maze Rush", genre: "Jumboq", modes: ["1P"], devices: ["Desktop", "Mobile"], offline: true, art: "maze", colors: ["#3a0d1d", "#d6345f"], size: "0.7 MB", added: "2026-11-19", plays: 760, description: "Vaqt tugamasdan labirintdan chiqing.", controls: [{ who: "O'yinchi", keys: ARROWS }], license: "g" },
  { id: "word-forge", title: "Word Forge", genre: "So'z o'yini", modes: ["1P"], devices: ["Desktop", "Mobile"], offline: true, art: "word", colors: ["#3b1a06", "#e0671a"], size: "0.9 MB", added: "2026-11-18", plays: 690, description: "Harflardan so'z yasang, o'zbek va ingliz tilida.", controls: [{ who: "O'yinchi", keys: ["Klaviatura", "Enter"] }], license: "g" },
];

export const FEATURED = ["pong-duel", "tank-arena", "air-hockey"];

export const getGame = (id: string) => GAMES.find((g) => g.id === id);
export const isTwoPlayer = (g: Game) => !g.modes.includes("1P");
export const MODES: Mode[] = ["1P", "2P Local", "LAN", "Co-op", "Versus", "Online"];
