/**
 * Tangalar: shu qurilmadagi hamyon (do'konda personaj bezaklariga sarflanadi).
 * O'yindan tanga o'yinga va o'ringa qarab beriladi; kundalik bonus va omad g'ildiragi ham shu yerga qo'shadi.
 */
const KEY = "ip_coins";
const listeners = new Set<(n: number) => void>();

export const SHOP_KEY = "ip_shop_v1";

function wallet(): Record<string, unknown> | null {
  try {
    const data = JSON.parse(localStorage.getItem(SHOP_KEY) ?? "null");
    return data?.v === 1 && Number.isSafeInteger(data.coins) && data.coins >= 0 ? data : null;
  } catch {
    return null;
  }
}

export function getCoins(): number {
  try {
    const n = wallet()?.coins ?? Number(localStorage.getItem(KEY));
    return typeof n === "number" && Number.isSafeInteger(n) ? Math.max(0, n) : 0;
  } catch {
    return 0;
  }
}

function writeCoins(coins: number, purchase?: { v: 1 }) {
  try {
    const state = purchase ?? wallet();
    if (state) localStorage.setItem(SHOP_KEY, JSON.stringify({ ...state, coins }));
    else localStorage.setItem(KEY, String(coins));
  } catch {
    return false;
  }
  listeners.forEach((listener) => listener(coins));
  return true;
}

export function addCoins(n: number) {
  const before = getCoins();
  if (!Number.isFinite(n)) return before;
  const total = Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, before + Math.round(n)));
  return writeCoins(total) ? total : before;
}

export function spendCoins(n: number, purchase?: { v: 1 }): boolean {
  const balance = getCoins();
  return Number.isSafeInteger(n) && n >= 0 && balance >= n && writeCoins(balance - n, purchase);
}

export const onCoins = (f: (n: number) => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};

/** uzoqroq davom etadigan o'yinlar ko'proq tanga beradi */
const LONG = new Set(["tank-battle", "mini-football", "basketball", "micro-rally", "air-hockey", "crazy-run", "chicken-catch", "color-rush"]);

/** o'yin va o'rin bo'yicha tanga: 1-o'rin to'liq, oxirgi o'rin ham ozgina oladi */
export function coinsFor(game: string, place: number, players: number) {
  const base = LONG.has(game) ? 12 : 8;
  const k = players <= 1 ? 1 : 1 - ((place - 1) / (players - 1)) * 0.8;
  return Math.max(1, Math.round(base * k));
}

/** Hamyonga shu raund uchun tushadigan jami tanga. Turnir va onlayn raundlar alohida. */
export function roundCoins(game: string, seats: number, humanPlaces: readonly number[], flags: { online?: boolean; tour?: boolean }) {
  if (flags.online || flags.tour) return 0;
  return humanPlaces.reduce((sum, place) => sum + coinsFor(game, place, seats), 0);
}
