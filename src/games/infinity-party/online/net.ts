"use client";

/**
 * Onlayn server bilan aloqa: shaxs, do'stlar, takliflar va xona.
 * React bilan useSyncExternalStore orqali ulanadi (useNet).
 * socket.io-client faqat kerak bo'lganda yuklanadi.
 */
import { useSyncExternalStore } from "react";
import type { Socket } from "socket.io-client";
import { getShop, type Equipment } from "../core/shop";
import type { CharacterId } from "../config/characters";
import type { MiniGameId } from "../config/minigames";

export type Difficulty = "easy" | "medium" | "hard";
export type FriendStatus = "online" | "room" | "playing" | "offline";

export interface Friend {
  uid: string;
  name: string;
  status: FriendStatus;
  room?: string | null;
}
export interface Person {
  uid: string;
  name: string;
}
export interface LobbyPlayer {
  id: string;
  uid: string;
  name: string;
  character: CharacterId;
  equipment?: Equipment;
  ready: boolean;
  slot: number;
}
export interface TourCfg {
  size: 3 | 5 | 7;
  mode: "random" | "manual";
  games: MiniGameId[];
}
export interface LobbyState {
  code: string;
  hostId: string;
  game: MiniGameId;
  difficulty: Difficulty;
  bots?: boolean;
  tour: TourCfg | null;
  phase: "lobby" | "playing";
  maxPlayers: number;
  players: LobbyPlayer[];
}
export interface Invite {
  from: { uid: string; name: string; character: CharacterId };
  code: string;
  game: MiniGameId;
  players: number;
  expiresAt: number;
}
export interface Emote {
  id: string;
  e: number;
  at: number;
}

export interface NetState {
  status: "idle" | "connecting" | "online" | "offline";
  me: (Person & { login?: string | null }) | null;
  friends: Friend[];
  incoming: Person[];
  outgoing: Person[];
  room: LobbyState | null;
  /** shu brauzerning xonadagi id'si (socket id) */
  you: string | null;
  invites: Invite[];
  emotes: Emote[];
  notices: { id: number; text: string; tone: "info" | "ok" | "bad" }[];
  match: { seed: number; game: MiniGameId; difficulty: Difficulty; bots?: boolean; tour: TourCfg | null } | null;
}

const IDLE: NetState = { status: "idle", me: null, friends: [], incoming: [], outgoing: [], room: null, you: null, invites: [], emotes: [], notices: [], match: null };
let state: NetState = IDLE;
const listeners = new Set<() => void>();
let socket: Socket | null = null;
let connecting: Promise<Socket | null> | null = null;
let noticeId = 1;

function set(patch: Partial<NetState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function notice(text: string, tone: "info" | "ok" | "bad" = "info") {
  const id = noticeId++;
  set({ notices: [...state.notices, { id, text, tone }].slice(-4) });
  setTimeout(() => set({ notices: state.notices.filter((n) => n.id !== id) }), 3800);
}

/* ---------- shaxs (brauzerda saqlanadi) ---------- */

const LS = { uid: "ig_uid", token: "ig_token", name: "ig_name" };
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
    /* saqlanmasa ham ishlaydi */
  }
};
function token() {
  let t = read(LS.token);
  if (!t || t.length < 24) {
    const b = new Uint8Array(24);
    crypto.getRandomValues(b);
    t = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
    write(LS.token, t);
  }
  return t;
}
export const hasIdentity = () => !!read(LS.token);
export const netState = () => state;
export const savedName = () => read(LS.name) ?? "";

export function serverUrl() {
  return process.env.NEXT_PUBLIC_PARTY_SERVER_URL || (typeof window !== "undefined" ? window.location.origin : "");
}

/* ---------- ulanish ---------- */

export function connect(opts: { quiet?: boolean } = {}): Promise<Socket | null> {
  if (socket?.connected) return Promise.resolve(socket);
  if (connecting) return connecting;
  set({ status: "connecting" });
  connecting = import("socket.io-client").then(({ io }) => {
    const s = io(serverUrl(), {
      transports: ["websocket", "polling"],
      auth: { uid: read(LS.uid) ?? undefined, token: token(), name: savedName() },
      reconnectionAttempts: opts.quiet ? 6 : Infinity,
      reconnectionDelayMax: 8000,
      timeout: 8000,
    });
    socket = s;
    bind(s);
    return new Promise<Socket | null>((resolve) => {
      s.once("session", () => resolve(s));
      s.once("connect_error", () => {
        set({ status: "offline" });
        resolve(null);
      });
    });
  });
  return connecting.finally(() => (connecting = null));
}

export function disconnect() {
  socket?.disconnect();
  socket = null;
  set({ ...IDLE, status: "idle" });
}

function bind(s: Socket) {
  s.on("connect", () => set({ status: "online" }));
  // o'yin paytida uzilsa xona saqlanadi: server 30 soniya kutadi, qayta ulanganda o'sha joyga qaytaradi
  s.on("disconnect", () => {
    // qayta ulanganda server o'yindagi joyimizni qaytarsin
    (s.auth as Record<string, unknown>).rejoin = !!state.match;
    set(state.match ? { status: "offline" } : { status: "offline", room: null, you: null, match: null });
  });
  s.io.on("reconnect_failed", () => set({ status: "offline" }));
  s.on("session", (p: { uid: string; name: string; login?: string | null; char?: string | null; av?: string | null; friends: Friend[]; incoming: Person[]; outgoing: Person[]; rejoin?: { you: string; state: LobbyState; match: NetState["match"] } | null }) => {
    write(LS.uid, p.uid);
    write(LS.name, p.name);
    // qayta ulanishda server bizni taniy olishi uchun (birinchi ulanishda uid yo'q edi)
    (s.auth as Record<string, unknown>).uid = p.uid;
    if (p.char) write("ig_char", p.char);
    // profil rasmi: serverdagi (boshqa qurilmada qo'yilgan) bo'lsa olinadi, bo'lmasa shu qurilmadagisi yuboriladi
    if (p.av) {
      if (read("ig_avatar") !== p.av) {
        write("ig_avatar", p.av);
        window.dispatchEvent(new Event("ig-avatar"));
      }
    } else {
      const mine = read("ig_avatar");
      if (mine) s.emit("profile:avatar", { avatar: mine });
    }
    const base = { status: "online" as const, me: { uid: p.uid, name: p.name, login: p.login ?? null }, friends: p.friends, incoming: p.incoming, outgoing: p.outgoing };
    if (p.rejoin) set({ ...base, room: p.rejoin.state, you: p.rejoin.you, match: p.rejoin.match ? { ...p.rejoin.match, tour: p.rejoin.match.tour ?? null } : null });
    else if (state.room) {
      set({ ...base, room: null, you: null, match: null });
      notice("Aloqa uzoq vaqt yo'q edi, xonadan chiqdingiz", "bad");
    } else set(base);
  });
  s.on("friends:update", (p: { friends: Friend[]; incoming: Person[]; outgoing: Person[] }) => set({ friends: p.friends, incoming: p.incoming, outgoing: p.outgoing }));
  s.on("friend:request", (p: Person) => notice(`${p.name} do'stlik so'rovi yubordi`));
  s.on("friend:accepted", (p: Person) => notice(`${p.name} endi do'stingiz`, "ok"));
  s.on("invite", (inv: Invite) => {
    set({ invites: [...state.invites.filter((x) => x.from.uid !== inv.from.uid), inv] });
    setTimeout(() => set({ invites: state.invites.filter((x) => x !== inv) }), Math.max(1000, inv.expiresAt - Date.now()));
  });
  s.on("invite:declined", (p: Person) => notice(`${p.name} taklifni rad etdi`, "bad"));
  s.on("room:state", (room: LobbyState) => {
    if (room.players.some((p) => p.id === s.id)) set({ room, you: s.id ?? null, match: room.phase === "lobby" ? null : state.match });
  });
  s.on("room:kicked", () => {
    set({ room: null, match: null });
    notice("Siz xonadan chiqarildingiz", "bad");
  });
  s.on("room:closed", () => {
    set({ room: null, match: null });
    notice("Xona yopildi", "bad");
  });
  s.on("player:emote", (p: { id: string; e: number }) => {
    const em = { ...p, at: Date.now() };
    set({ emotes: [...state.emotes.filter((x) => x.id !== p.id), em] });
    setTimeout(() => set({ emotes: state.emotes.filter((x) => x !== em) }), 2600);
  });
  s.on("match:start", (p: { seed: number; game: MiniGameId; difficulty: Difficulty; bots?: boolean; tour: TourCfg | null }) => set({ match: { seed: p.seed, game: p.game, difficulty: p.difficulty, bots: p.bots, tour: p.tour ?? null } }));
  // o'yin oqimi: tashqi tinglovchilarga uzatiladi (online/sync.ts)
  for (const ev of ["snapshot", "event", "input", "guest", "match:left", "match:swap"] as const) s.on(ev, (p: unknown) => streams[ev].forEach((fn) => fn(p)));
  s.on("match:aborted", () => {
    set({ match: null });
    notice("Xona egasi chiqib ketdi, o'yin to'xtadi", "bad");
  });
}

type Ack = { ok: boolean; error?: string; [k: string]: unknown };
async function call(ev: string, payload: unknown = {}): Promise<Ack> {
  const s = await connect();
  if (!s) return { ok: false, error: "OFFLINE" };
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve({ ok: false, error: "TIMEOUT" }), 6000);
    s.emit(ev, payload, (r: Ack) => {
      clearTimeout(t);
      resolve(r ?? { ok: true });
    });
  });
}
const fire = (ev: string, payload: unknown = {}) => socket?.emit(ev, payload);

export const ERRORS: Record<string, string> = {
  NOT_FOUND: "Bunday kod topilmadi",
  FULL: "Xona to'la",
  STARTED: "O'yin allaqachon boshlangan",
  FULL_SERVER: "Server band, birozdan keyin urinib ko'ring",
  OFFLINE: "Serverga ulanib bo'lmadi",
  TIMEOUT: "Server javob bermadi",
  SELF: "Bu o'zingizning kodingiz",
  ALREADY: "Allaqachon do'stingiz",
  LIMIT: "Ro'yxat to'lgan",
  NOT_FRIEND: "Faqat do'stlarni chaqirish mumkin",
  NO_ROOM: "Avval xona yarating",
  IN_ROOM: "U allaqachon xonada",
  RATE: "Juda tez: biroz kuting",
  ALONE: "Kamida 2 o'yinchi kerak",
  NOT_READY: "Hamma tayyor emas",
  NOT_HOST: "Faqat xona egasi boshlaydi",
  TOUR_PICK: "Turnir uchun o'yinlarni tanlang",
};
export const errText = (e?: string) => (e && ERRORS[e]) || "Xato yuz berdi";

/* ---------- amallar ---------- */

export const ACCOUNT_ERRORS: Record<string, string> = {
  BAD_LOGIN: "Login 3–20 belgi: lotin harflari, raqam va _",
  BAD_PASS: "Parol kamida 6 belgi bo'lsin",
  HAS_LOGIN: "Bu hisobda login allaqachon bor",
  WRONG_PASS: "Eski parol noto'g'ri",
  LOGIN_TAKEN: "Bu login band, boshqasini tanlang",
  WRONG_LOGIN: "Login yoki parol noto'g'ri",
  TOO_MANY: "Juda ko'p urinish. 10 daqiqadan keyin qayta urinib ko'ring",
  OFFLINE: "Serverga ulanib bo'lmadi. Internetni tekshiring",
  TIMEOUT: "Server javob bermadi",
};

/** Boshqa qurilmadagi hisobga o'tish: shu brauzer o'sha hisob bilan qayta ulanadi. */
async function switchIdentity(uid: string, tok: string, name: string, char: string | null) {
  // shu qurilmadagi natijalar ham yangi hisobga qo'shilsin
  (await import("./statsync")).resetSyncState();
  write(LS.uid, uid);
  write(LS.token, tok);
  write(LS.name, name);
  if (char) write("ig_char", char);
  disconnect();
  await connect();
}

export const account = {
  /** shu qurilmadagi profilga login va parol qo'yish (statistika, do'stlar saqlanib qoladi) */
  async create(login: string, password: string, old?: string) {
    const r = await call("account:set", { login, password, old });
    if (r.ok && state.me) set({ me: { ...state.me, login: String(r.login) } });
    return r;
  },
  /** boshqa qurilmada yaratilgan hisobga kirish */
  async login(login: string, password: string) {
    const r = await call("account:login", { login, password });
    if (r.ok) {
      await switchIdentity(String(r.uid), String(r.token), String(r.name), (r.char as string | null) ?? null);
      await (await import("./statsync")).syncStats();
    }
    return r;
  },
  /** shu qurilmadan chiqish: yangi mehmon profili boshlanadi (hisob serverda qoladi) */
  async logout() {
    try {
      localStorage.removeItem(LS.uid);
      localStorage.removeItem(LS.token);
    } catch {
      /* */
    }
    // natijalar hisobda saqlangan: bu qurilmadagi nusxa tozalanadi
    for (const k of ["ip_events_v1", "ip_stats_v1"]) {
      try {
        localStorage.removeItem(k);
      } catch {
        /* */
      }
    }
    disconnect();
    await connect();
  },
  setAvatar(avatar: string | null) {
    if (socket?.connected) socket.emit("profile:avatar", { avatar });
  },
  setChar(char: string) {
    write("ig_char", char);
    if (socket?.connected) socket.emit("profile:char", { char });
  },
  /** statistika hodisalarini almashish (online/statsync.ts ishlatadi) */
  sync: (events: unknown[], have: number) => call("stats:sync", { events, have }),
};

export const net = {
  async setName(name: string) {
    write(LS.name, name);
    const r = await call("profile:name", { name });
    if (r.ok && state.me) set({ me: { ...state.me, name: String(r.name) } });
    return r;
  },
  addFriend: (code: string) => call("friend:add", { code }),
  accept: (uid: string) => call("friend:accept", { uid }),
  decline: (uid: string) => call("friend:decline", { uid }),
  remove: (uid: string) => call("friend:remove", { uid }),
  invite: (uid: string) => call("invite:send", { uid }),
  dismissInvite(inv: Invite, tellSender = true) {
    set({ invites: state.invites.filter((x) => x !== inv) });
    if (tellSender) fire("invite:decline", { from: inv.from.uid });
  },
  async create(opts: { game: MiniGameId; difficulty: Difficulty; character: CharacterId }) {
    const r = await call("room:create", { ...opts, wardrobe: getShop().equipped });
    if (r.ok) set({ room: r.state as LobbyState, you: String(r.you), match: null });
    return r;
  },
  async join(code: string, character?: CharacterId) {
    const r = await call("room:join", { code, character, wardrobe: getShop().equipped });
    if (r.ok) set({ room: r.state as LobbyState, you: String(r.you), match: null, invites: state.invites.filter((x) => x.code !== code) });
    return r;
  },
  leave() {
    fire("room:leave");
    set({ room: null, match: null });
  },
  character: (character: CharacterId) => fire("player:character", { character, wardrobe: getShop().equipped }),
  ready: (ready: boolean) => fire("player:ready", { ready }),
  game: (game: MiniGameId, difficulty?: Difficulty) => fire("host:game", { game, difficulty }),
  bots: (bots: boolean) => fire("host:game", { bots }),
  tour: (tour: TourCfg | null) => fire("host:game", { tour }),
  start: () => call("host:start"),
  end() {
    fire("host:end");
    set({ match: null });
  },
  kick: (id: string) => fire("room:kick", { id }),
  emote: (e: number) => fire("player:emote", { e }),
  clearMatch: () => set({ match: null }),
};

/* ---------- o'yin oqimi (host ↔ mehmonlar) ---------- */

type StreamEv = "snapshot" | "event" | "input" | "guest" | "match:left" | "match:swap";
const streams: Record<StreamEv, Set<(p: unknown) => void>> = { snapshot: new Set(), event: new Set(), input: new Set(), guest: new Set(), "match:left": new Set(), "match:swap": new Set() };

/**
 * Mahalliy tarmoq (internetsiz, QR orqali ulangan) o'yinda oqim serverdan emas, to'g'ridan-to'g'ri
 * WebRTC kanallari orqali ketadi (online/lan.ts shu yerga o'z uzatgichini qo'yadi).
 */
type LanTx = (ev: "snapshot" | "event" | "input" | "guest", d: unknown) => void;
let lanTx: LanTx | null = null;
export function setLanTransport(tx: LanTx | null) {
  lanTx = tx;
}
/** LAN dan kelgan xabarni o'yin tinglovchilariga beradi */
export function lanDeliver(ev: StreamEv, payload: unknown) {
  streams[ev].forEach((f) => f(payload));
}

export const stream = {
  on(ev: StreamEv, fn: (p: unknown) => void) {
    streams[ev].add(fn);
    return () => streams[ev].delete(fn);
  },
  /** host → hammaga: tez, yo'qolishi mumkin */
  snapshot: (d: unknown) => (lanTx ? lanTx("snapshot", d) : socket?.volatile.emit("snapshot", d)),
  /** host → hammaga: ishonchli */
  event: (d: unknown) => (lanTx ? lanTx("event", d) : socket?.emit("event", d)),
  /** mehmon → host: tugmalar */
  input: (d: unknown) => (lanTx ? lanTx("input", d) : socket?.volatile.emit("input", d)),
  /** mehmon → host: so'rov */
  guest: (d: unknown) => (lanTx ? lanTx("guest", d) : socket?.emit("guest", d)),
  id: () => socket?.id ?? null,
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export function useNet() {
  return useSyncExternalStore(subscribe, () => state, () => IDLE);
}
