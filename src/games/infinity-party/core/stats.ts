import { CHARACTERS, type CharacterId } from "../config/characters";
import { roundCoins } from "./coins";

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
  coins?: number;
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

/* ---------- hodisalar ----------
 * Har natija — hodisa (id, vaqt). Statistika hodisalardan quriladi, shuning uchun telefon va kompyuterdagi
 * natijalar hisobga kirilganda bir-biriga qo'shiladi (online/statsync.ts). Internetsiz ham yoziladi,
 * internet qaytganda yuboriladi.
 */
const EV_KEY = "ip_events_v1";
const MAX_EVENTS = 5000;

export type StatEv =
  | { id: string; at: number; k: "m"; game: string; rows: MatchRow[]; me: number; on: boolean; tr: boolean }
  | { id: string; at: number; k: "t"; champ: CharacterId; h: number; me: number }
  /** eski (hodisasiz) statistika — bir martalik ko'chirish */
  | { id: string; at: number; k: "b"; agg: PartyStats }
  /** "Tozalash": undan oldingi hamma narsa hisobga olinmaydi */
  | { id: string; at: number; k: "r" };

interface EvStore {
  events: StatEv[];
  /** serverga hali yuborilmaganlar */
  pending: string[];
  /** serverdagi ro'yxatdan qanchasi bizda bor */
  have: number;
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

function readJson<T>(k: string): T | null {
  try {
    const raw = localStorage.getItem(k);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function writeJson(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* xotira to'la yoki yopiq */
  }
}

export function loadEvents(): EvStore {
  const st = readJson<EvStore>(EV_KEY);
  if (st && Array.isArray(st.events)) return { events: st.events, pending: st.pending ?? [], have: st.have ?? 0 };
  // birinchi marta: hodisalardan oldingi statistika bo'lsa, uni bitta "boshlang'ich" hodisa qilamiz
  const old = readJson<PartyStats>(KEY);
  const store: EvStore = { events: [], pending: [], have: 0 };
  if (old?.v === 1 && old.matches > 0) {
    const ev: StatEv = { id: newId(), at: old.since || Date.now(), k: "b", agg: { ...old, history: old.history.slice(0, 10) } };
    store.events.push(ev);
    store.pending.push(ev.id);
  }
  writeJson(EV_KEY, store);
  return store;
}
export const saveEvents = (st: EvStore) => {
  if (st.events.length > MAX_EVENTS) {
    const drop = new Set(st.events.splice(0, st.events.length - MAX_EVENTS).map((e) => e.id));
    st.pending = st.pending.filter((id) => !drop.has(id));
  }
  writeJson(EV_KEY, st);
};

/** Hodisa yozilgandan keyin chaqiriladi (sinxronlash shu yerga ulanadi) */
let afterRecord: (() => void) | null = null;
export const onRecorded = (fn: () => void) => (afterRecord = fn);

function push(ev: StatEv) {
  const st = loadEvents();
  st.events.push(ev);
  st.pending.push(ev.id);
  saveEvents(st);
  const s = loadStats();
  apply(s, ev);
  writeJson(KEY, s);
  afterRecord?.();
}

/** Hodisalardan statistikani qaytadan quradi (boshqa qurilmadan kelganlar qo'shilgandan keyin). */
export function rebuild(events: StatEv[]): PartyStats {
  const s = emptyStats();
  const sorted = [...events].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  for (const ev of sorted) apply(s, ev);
  if (sorted.length) s.since = sorted[0].at;
  return s;
}
export const saveStats = (s: PartyStats) => writeJson(KEY, s);

function apply(s: PartyStats, ev: StatEv) {
  if (ev.k === "m") applyMatch(s, ev);
  else if (ev.k === "t") applyTour(s, ev);
  else if (ev.k === "b") addAgg(s, ev.agg);
  else if (ev.k === "r") Object.assign(s, emptyStats(), { since: ev.at });
}

export function loadStats(): PartyStats {
  const s = readJson<PartyStats>(KEY);
  if (s?.v === 1) {
    // yangi personaj qo'shilsa ham ishlasin
    for (const c of CHARACTERS) s.chars[c.id] ??= blankChar();
    return s;
  }
  return emptyStats();
}

export function resetStats() {
  push({ id: newId(), at: Date.now(), k: "r" });
}

export interface MatchRow {
  c: CharacterId;
  /** inson raqami, 0 — bot */
  h: number;
  /** onlayn ism */
  n?: string;
  /** teng o'rin (jamoa o'yinlari) */
  p?: number;
}

/** Bitta mini-o'yin natijasi. rows — o'rinlar tartibida; meSlot — shu qurilma o'yinchisining inson raqami. */
export function recordLocal(game: string, rows: MatchRow[], o: { meSlot: number; online: boolean; tour: boolean }) {
  if (!rows.length) return;
  push({ id: newId(), at: Date.now(), k: "m", game, rows: rows.slice(0, 4), me: o.meSlot, on: o.online, tr: o.tour });
}

/** Turnir yakuni: champion — jadvalda birinchi. */
export function recordTour(champ: CharacterId, champHuman: number, meSlot: number) {
  push({ id: newId(), at: Date.now(), k: "t", champ, h: champHuman, me: meSlot });
}

function applyMatch(s: PartyStats, ev: Extract<StatEv, { k: "m" }>) {
  const { game, rows } = ev;
  s.matches++;
  const g = (s.games[game] ??= { played: 0, wins: {}, myWins: 0 });
  g.played++;
  const place = (i: number) => rows[i].p ?? i + 1;
  rows.forEach((r, i) => {
    const c = (s.chars[r.c] ??= blankChar());
    c.played++;
    c.places += place(i);
    if (place(i) === 1) {
      c.wins++;
      if (r.h) c.humanWins++;
      else c.botWins++;
      g.wins[r.c] = (g.wins[r.c] ?? 0) + 1;
    }
  });
  const myIdx = ev.me ? rows.findIndex((r) => r.h === ev.me) : -1;
  if (myIdx >= 0) {
    const myPlace = place(myIdx);
    s.myMatches++;
    s.myPlaces += myPlace;
    if (myPlace === 1) {
      s.myWins++;
      g.myWins++;
      s.streak++;
      s.bestStreak = Math.max(s.bestStreak, s.streak);
    } else s.streak = 0;
    if (ev.on) {
      s.online.matches++;
      if (myPlace === 1) s.online.wins++;
      // har bir boshqa inson o'yinchiga nisbatan: yuqori o'rin — yutish
      rows.forEach((r, i) => {
        if (!r.h || r.h === ev.me || !r.n) return;
        const v = (s.online.vs[r.n] ??= { w: 0, l: 0 });
        if (myPlace < place(i)) v.w++;
        else if (myPlace > place(i)) v.l++;
      });
    }
  }
  s.history.unshift({
    at: ev.at, game, order: rows.map((r) => [r.c, r.h]),
    me: myIdx >= 0 ? place(myIdx) : 0,
    coins: roundCoins(game, rows.length, rows.flatMap((r, i) => r.h ? [place(i)] : []), { online: ev.on, tour: ev.tr }),
    online: ev.on, tour: ev.tr,
  });
  s.history.length = Math.min(s.history.length, HISTORY);
}

function applyTour(s: PartyStats, ev: Extract<StatEv, { k: "t" }>) {
  s.tours.played++;
  const c = (s.tours.champs[ev.champ] ??= { human: 0, bot: 0 });
  if (ev.h) c.human++;
  else c.bot++;
  if (ev.me && ev.h === ev.me) s.tours.myChamps++;
}

/** Eski yig'ma statistikani qo'shish: sonlar qo'shiladi, seriya — eng kattasi */
function addAgg(s: PartyStats, a: PartyStats) {
  const add = (x: Record<string, unknown>, y: Record<string, unknown>) => {
    for (const [k, v] of Object.entries(y ?? {})) {
      if (typeof v === "number") x[k] = ((x[k] as number) ?? 0) + v;
      else if (v && typeof v === "object" && !Array.isArray(v)) add((x[k] ??= {}) as Record<string, unknown>, v as Record<string, unknown>);
    }
  };
  const best = Math.max(s.bestStreak, a.bestStreak ?? 0);
  const streak = s.streak;
  const { v: _v, since: _since, history, ...rest } = a;
  void _v;
  void _since;
  add(s as unknown as Record<string, unknown>, rest as unknown as Record<string, unknown>);
  s.bestStreak = best;
  s.streak = streak + (a.streak ?? 0);
  s.history = [...(history ?? []), ...s.history].sort((x, y) => y.at - x.at).slice(0, HISTORY);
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
const ONLINE_XP = 5;
export const matchXp = (won: boolean, online = false) => (won ? 40 : 15) + (online ? ONLINE_XP : 0);
export const xpOf = (s: PartyStats) => s.myWins * matchXp(true) + (s.myMatches - s.myWins) * matchXp(false) + s.tours.myChamps * 100 + s.online.matches * ONLINE_XP;

/** Daraja: L-darajaga yetish uchun 50·L·(L−1) XP (100, 300, 600, 1000...). */
export function levelOf(xp: number) {
  let level = 1;
  while (50 * (level + 1) * level <= xp) level++;
  return { level, xp, from: 50 * level * (level - 1), next: 50 * (level + 1) * level };
}

/**
 * Reyting (High Score): har o'yinda o'ringa ×10 ochko (4 kishi: 40-30-20-10, 2 kishi: 20-10), turnir g'olibiga +100.
 * Personaj bo'yicha (odam yoki bot bo'lib o'ynaganidan qat'i nazar). Hodisalardan hisoblanadi — eski o'yinlar ham kiradi.
 * since: faqat shu vaqtdan keyingi o'yinlar (hafta reytingi uchun).
 */
export function highScores(since = 0): Record<CharacterId, { pts: number; wins: number; games: number }> {
  const out = Object.fromEntries(CHARACTERS.map((c) => [c.id, { pts: 0, wins: 0, games: 0 }])) as Record<CharacterId, { pts: number; wins: number; games: number }>;
  const evs = [...loadEvents().events].sort((a, b) => a.at - b.at);
  // oxirgi "tozalash"dan keyingilari
  let start = 0;
  evs.forEach((e, i) => e.k === "r" && (start = i + 1));
  for (const e of evs.slice(start)) {
    if (e.at < since) continue;
    if (e.k === "m") {
      const n = e.rows.length;
      e.rows.forEach((r, i) => {
        const o = out[r.c];
        if (!o) return;
        const place = r.p ?? i + 1;
        o.pts += Math.max(0, n - place + 1) * 10;
        o.games++;
        if (place === 1) o.wins++;
      });
    } else if (e.k === "t" && out[e.champ]) out[e.champ].pts += 100;
  }
  return out;
}
