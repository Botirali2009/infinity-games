import { CHARACTERS, type CharacterId } from "../config/characters";

/**
 * Infinity Party statistikasi (Stickman Party'dagidek). Shu qurilmada saqlanadi, internetsiz ham ishlaydi.
 * "Siz" — shu qurilmadagi asosiy o'yinchi: oddiy o'yinda P1, onlaynda o'z joyingiz.
 */
const KEY = "ip_stats_v1";
const HISTORY = 30;

export interface CharStat {
  played: number;
  wins: number;
  humanWins: number;
  botWins: number;
  /** o'rinlar yig'indisi (o'rtacha o'rin uchun) */
  places: number;
}
export interface GameStat {
  played: number;
  wins: Partial<Record<CharacterId, number>>;
  myWins: number;
}
export interface HistoryItem {
  at: number;
  game: string;
  /** o'rinlar tartibida: [personaj, inson raqami (0 — bot)] */
  order: [CharacterId, number][];
  /** sizning o'rningiz (1..4), qatnashmagan bo'lsangiz 0 */
  me: number;
  online: boolean;
  tour: boolean;
}
export interface PartyStats {
  v: 1;
  since: number;
  matches: number;
  myMatches: number;
  myWins: number;
  myPlaces: number;
  streak: number;
  bestStreak: number;
  chars: Record<CharacterId, CharStat>;
  games: Record<string, GameStat>;
  tours: { played: number; myChamps: number; champs: Partial<Record<CharacterId, { human: number; bot: number }>> };
  online: { matches: number; wins: number; vs: Record<string, { w: number; l: number }> };
  history: HistoryItem[];
}

const blankChar = (): CharStat => ({ played: 0, wins: 0, humanWins: 0, botWins: 0, places: 0 });

export function emptyStats(): PartyStats {
  return {
    v: 1,
    since: Date.now(),
    matches: 0,
    myMatches: 0,
    myWins: 0,
    myPlaces: 0,
    streak: 0,
    bestStreak: 0,
    chars: Object.fromEntries(CHARACTERS.map((c) => [c.id, blankChar()])) as Record<CharacterId, CharStat>,
    games: {},
    tours: { played: 0, myChamps: 0, champs: {} },
    online: { matches: 0, wins: 0, vs: {} },
    history: [],
  };
}

export function loadStats(): PartyStats {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as PartyStats;
      if (s?.v === 1) {
        // yangi personaj qo'shilsa ham ishlasin
        for (const c of CHARACTERS) s.chars[c.id] ??= blankChar();
        return s;
      }
    }
  } catch {
    /* buzilgan yoki yopiq xotira */
  }
  return emptyStats();
}

function save(s: PartyStats) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* xotira to'la yoki yopiq */
  }
}

export function resetStats() {
  save(emptyStats());
}

export interface MatchRow {
  c: CharacterId;
  /** inson raqami, 0 — bot */
  h: number;
  /** onlayn ism */
  n?: string;
}

/** Bitta mini-o'yin natijasi. rows — o'rinlar tartibida; meSlot — shu qurilma o'yinchisining inson raqami. */
export function recordLocal(game: string, rows: MatchRow[], o: { meSlot: number; online: boolean; tour: boolean }) {
  if (!rows.length) return;
  const s = loadStats();
  s.matches++;
  const g = (s.games[game] ??= { played: 0, wins: {}, myWins: 0 });
  g.played++;
  rows.forEach((r, i) => {
    const c = (s.chars[r.c] ??= blankChar());
    c.played++;
    c.places += i + 1;
    if (i === 0) {
      c.wins++;
      if (r.h) c.humanWins++;
      else c.botWins++;
      g.wins[r.c] = (g.wins[r.c] ?? 0) + 1;
    }
  });
  const myIdx = o.meSlot ? rows.findIndex((r) => r.h === o.meSlot) : -1;
  if (myIdx >= 0) {
    s.myMatches++;
    s.myPlaces += myIdx + 1;
    if (myIdx === 0) {
      s.myWins++;
      g.myWins++;
      s.streak++;
      s.bestStreak = Math.max(s.bestStreak, s.streak);
    } else s.streak = 0;
    if (o.online) {
      s.online.matches++;
      if (myIdx === 0) s.online.wins++;
      // har bir boshqa inson o'yinchiga nisbatan: yuqori o'rin — yutish
      rows.forEach((r, i) => {
        if (!r.h || r.h === o.meSlot || !r.n) return;
        const v = (s.online.vs[r.n] ??= { w: 0, l: 0 });
        if (myIdx < i) v.w++;
        else v.l++;
      });
    }
  }
  s.history.unshift({ at: Date.now(), game, order: rows.map((r) => [r.c, r.h]), me: myIdx + 1, online: o.online, tour: o.tour });
  s.history.length = Math.min(s.history.length, HISTORY);
  save(s);
}

/** Turnir yakuni: champion — jadvalda birinchi. */
export function recordTour(champ: CharacterId, champHuman: number, meSlot: number) {
  const s = loadStats();
  s.tours.played++;
  const c = (s.tours.champs[champ] ??= { human: 0, bot: 0 });
  if (champHuman) c.human++;
  else c.bot++;
  if (meSlot && champHuman === meSlot) s.tours.myChamps++;
  save(s);
}

/* ---------- profil ---------- */

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* xotira yopiq */
  }
};

/** Ism va personaj onlayn xona bilan umumiy (bir xil kalitlar). */
export const localName = () => read("ig_name") ?? "";
export const setLocalName = (n: string) => write("ig_name", n);
export const localChar = (): CharacterId => {
  const c = read("ig_char") as CharacterId | null;
  return c && CHARACTERS.some((x) => x.id === c) ? c : "bolt";
};
export const setLocalChar = (c: CharacterId) => write("ig_char", c);

/** Tajriba: g'alaba 40, boshqa o'rin 15, turnir kubogi 100, har onlayn o'yin +5. */
export const xpOf = (s: PartyStats) => s.myWins * 40 + (s.myMatches - s.myWins) * 15 + s.tours.myChamps * 100 + s.online.matches * 5;

/** Daraja: L-darajaga yetish uchun 50·L·(L−1) XP (100, 300, 600, 1000...). */
export function levelOf(xp: number) {
  let level = 1;
  while (50 * (level + 1) * level <= xp) level++;
  return { level, xp, from: 50 * level * (level - 1), next: 50 * (level + 1) * level };
}
