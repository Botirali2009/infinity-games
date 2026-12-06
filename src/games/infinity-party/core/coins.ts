/**
 * Tangalar: shu qurilmadagi hamyon (do'konda personaj bezaklariga sarflanadi).
 * O'yindan tanga o'yinga va o'ringa qarab beriladi; kundalik bonus va omad g'ildiragi ham shu yerga qo'shadi.
 */
const KEY = "ip_coins";
const listeners = new Set<(n: number) => void>();

export function getCoins(): number {
  try {
    return Math.max(0, Number(localStorage.getItem(KEY)) || 0);
  } catch {
    return 0;
  }
}

export function addCoins(n: number) {
  const v = Math.max(0, getCoins() + Math.round(n));
  try {
    localStorage.setItem(KEY, String(v));
  } catch {
    /* */
  }
  listeners.forEach((f) => f(v));
  return v;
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
