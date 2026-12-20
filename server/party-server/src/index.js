/**
 * INFINITY PARTY online serveri: xonalar, do'stlar va takliflar.
 *
 * Xona modeli: "host-authoritative". Xona egasining (host) brauzeri o'yinni hisoblaydi va holatni yuboradi,
 * boshqalar faqat tugma bosishlarini yuboradi. Server xonalarni boshqaradi va xabarlarni tarqatadi.
 *
 * Shaxs: ro'yxatdan o'tmasdan. Brauzer birinchi marta tasodifiy uid (8 belgi, u "do'st kodi" ham) va
 * maxfiy token yaratadi. Server tokenning xeshini saqlaydi; boshqa birov shu uid bilan kira olmaydi.
 * Do'stlar ro'yxati data/users.json da saqlanadi.
 */
import { createServer } from "node:http";
import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Server } from "socket.io";

const PORT = Number(process.env.PORT || 3070);
const HOST = process.env.HOST || "127.0.0.1";
const ORIGINS = (process.env.ALLOWED_ORIGINS || "https://infinity-gamess.netlify.app")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const MAX_ROOMS = Number(process.env.MAX_ROOMS || 200);
const DATA_DIR = process.env.DATA_DIR || join(dirname(fileURLToPath(import.meta.url)), "..", "data");
const ROOM_TTL_MS = 6 * 60 * 60 * 1000;
const INVITE_TTL_MS = 30_000;
const MAX_FRIENDS = 200;
const MAX_REQUESTS = 50;

const CHARACTERS = ["bolt", "ray", "blaze", "mint"];
const GAMES = ["crazy-run", "bounce-arena", "chicken-catch", "tank-battle", "mini-football", "micro-rally", "color-rush", "sumo-push", "bomb-tag", "floor-fall", "meteor-rain", "snake-arena", "lava-rise", "snow-brawl", "laser-trap", "gold-rush", "hot-floor", "zombie-chase", "air-hockey", "treasure-hunt", "shrinking-arena", "falling-blocks", "pirate-island", "fishing", "balloon-pop", "whack-a-mole", "rocket-rush", "basketball", "speed-tap", "magnets", "color-claim"];
const DIFFICULTIES = ["easy", "medium", "hard"];
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // 0/O, 1/I/L chalkashmasin
const CODE_LEN = 6;
const UID_LEN = 8;
const MAX_PLAYERS = 4;

/** Turnir sozlamasini tekshiradi */
function cleanTour(t) {
  if (!t || typeof t !== "object") return null;
  const size = [3, 5, 7].includes(t.size) ? t.size : 5;
  const mode = t.mode === "manual" ? "manual" : "random";
  const games = Array.isArray(t.games) ? [...new Set(t.games.filter((g) => GAMES.includes(g)))].slice(0, size) : [];
  return { size, mode, games: mode === "manual" ? games : [] };
}

const randomCode = (n) => Array.from({ length: n }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
const cleanName = (n) => String(n ?? "").replace(/[^\p{L}\p{N} _'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 16) || "O'yinchi";
const isCode = (s, n) => typeof s === "string" && s.length === n && [...s].every((c) => ALPHABET.includes(c));

/* ---------------- foydalanuvchilar (faylda) ---------------- */

/** @typedef {{ h: string, name: string, friends: string[], incoming: string[], outgoing: string[], createdAt: number, seenAt: number }} User */
/** @type {Record<string, User>} */
let users = {};
const USERS_FILE = join(DATA_DIR, "users.json");
try {
  users = JSON.parse(readFileSync(USERS_FILE, "utf8"));
} catch {
  users = {};
}
let saveTimer = null;
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      mkdirSync(DATA_DIR, { recursive: true });
      const tmp = `${USERS_FILE}.tmp`;
      writeFileSync(tmp, JSON.stringify(users));
      renameSync(tmp, USERS_FILE);
    } catch (e) {
      console.error("[party] users.json yozilmadi:", e.message);
    }
  }, 1500);
}

/* ---------------- hisob (login + parol) ---------------- */

const LOGIN_RE = /^[a-z0-9_]{3,20}$/;
const MAX_DEVICES = 12;
const loginIndex = new Map(Object.entries(users).filter(([, u]) => u.login).map(([id, u]) => [u.login, id]));
const hashPass = (pw, salt = randomBytes(16).toString("hex")) => `${salt}:${scryptSync(String(pw), salt, 32).toString("hex")}`;
function checkPass(pw, stored) {
  const [salt, h] = String(stored ?? "").split(":");
  if (!salt || !h) return false;
  const a = Buffer.from(scryptSync(String(pw), salt, 32).toString("hex"));
  const b = Buffer.from(h);
  return a.length === b.length && timingSafeEqual(a, b);
}
const tokenOk = (u, t) => !!u && (u.h === sha(t) || (u.hs ?? []).includes(sha(t)));
/** parol tanlashga qarshi: login bo'yicha 10 daqiqada 8 ta xato */
const loginFails = new Map();

/* ---------------- statistika hodisalari (har foydalanuvchiga alohida fayl) ---------------- */

const EVENTS_DIR = join(DATA_DIR, "events");
const MAX_EVENTS = 5000;
/** @type {Map<string, { list: any[], ids: Set<string>, dirty: boolean, at: number }>} */
const evCache = new Map();
async function eventsOf(id) {
  let e = evCache.get(id);
  if (!e) {
    let list = [];
    try {
      list = JSON.parse(await readFile(join(EVENTS_DIR, `${id}.json`), "utf8"));
    } catch {
      list = [];
    }
    e = { list, ids: new Set(list.map((x) => x.id)), dirty: false, at: Date.now() };
    evCache.set(id, e);
  }
  e.at = Date.now();
  return e;
}
async function flushEvents(id) {
  const e = evCache.get(id);
  if (!e?.dirty) return;
  e.dirty = false;
  try {
    await mkdir(EVENTS_DIR, { recursive: true });
    const f = join(EVENTS_DIR, `${id}.json`);
    await writeFile(`${f}.tmp`, JSON.stringify(e.list));
    await rename(`${f}.tmp`, f);
  } catch (err) {
    console.error("[party] events yozilmadi:", err.message);
  }
}
setInterval(() => {
  for (const [id, e] of evCache) {
    flushEvents(id);
    if (Date.now() - e.at > 30 * 60_000 && !e.dirty) evCache.delete(id);
  }
}, 5000).unref();
/** Hodisa: { id, at, k: "m"|"t"|"b", ... } — mijoz o'z statistikasini shulardan quradi */
function cleanEvent(x) {
  if (!x || typeof x !== "object" || typeof x.id !== "string" || !/^[\w-]{6,32}$/.test(x.id)) return null;
  if (!["m", "t", "b", "r"].includes(x.k) || !Number.isFinite(x.at)) return null;
  const json = JSON.stringify(x);
  if (json.length > (x.k === "b" ? 20000 : 1500)) return null;
  return JSON.parse(json);
}

/** uid -> socket id'lar (bir nechta tab bo'lishi mumkin) */
const online = new Map();

/* ---------------- xonalar ---------------- */

/**
 * @typedef {{ id: string, uid: string, name: string, character: string, equipment: Record<string, string>, ready: boolean, slot: number }} Player
 * @typedef {{ size: 3|5|7, mode: "random"|"manual", games: string[] }} TourCfg
 * @typedef {{ code: string, hostId: string, game: string, difficulty: string, bots: boolean, tour: TourCfg|null, phase: "lobby"|"playing", players: Map<string, Player>, createdAt: number }} Room
 */
/** @type {Map<string, Room>} */
const rooms = new Map();

function publicState(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    game: room.game,
    difficulty: room.difficulty,
    bots: room.bots,
    phase: room.phase,
    tour: room.tour,
    maxPlayers: MAX_PLAYERS,
    players: [...room.players.values()].sort((a, b) => a.slot - b.slot),
  };
}

const freeSlot = (room) => [0, 1, 2, 3].find((s) => ![...room.players.values()].some((p) => p.slot === s));
const freeCharacter = (room, wanted) => {
  const taken = new Set([...room.players.values()].map((p) => p.character));
  if (CHARACTERS.includes(wanted) && !taken.has(wanted)) return wanted;
  return CHARACTERS.find((c) => !taken.has(c)) ?? CHARACTERS[0];
};

/* ---------------- server ---------------- */

const http = createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, players: io.engine.clientsCount, users: Object.keys(users).length }));
    return;
  }
  res.writeHead(404, { "content-type": "text/plain" });
  res.end("not found");
});

const io = new Server(http, {
  cors: { origin: ORIGINS },
  // o'yin holati (keyframe) katta bo'lishi mumkin
  maxHttpBufferSize: 4 * 1024 * 1024,
  pingInterval: 10_000,
  pingTimeout: 8_000,
});

/** Do'stga ko'rinadigan holat */
function statusOf(uid) {
  const ids = online.get(uid);
  if (!ids || !ids.size) return { status: "offline" };
  for (const id of ids) {
    const s = io.sockets.sockets.get(id);
    const code = s?.data.room;
    const room = code && rooms.get(code);
    if (room) return { status: room.phase === "playing" ? "playing" : "room", room: room.phase === "lobby" && room.players.size < MAX_PLAYERS ? room.code : null };
  }
  return { status: "online" };
}

function friendsPayload(uid) {
  const u = users[uid];
  if (!u) return { friends: [], incoming: [], outgoing: [] };
  const card = (id) => ({ uid: id, name: users[id]?.name ?? "?", ...statusOf(id) });
  const order = { room: 0, online: 1, playing: 2, offline: 3 };
  return {
    friends: u.friends.filter((id) => users[id]).map(card).sort((a, b) => order[a.status] - order[b.status] || a.name.localeCompare(b.name)),
    incoming: u.incoming.filter((id) => users[id]).map((id) => ({ uid: id, name: users[id].name })),
    outgoing: u.outgoing.filter((id) => users[id]).map((id) => ({ uid: id, name: users[id].name })),
  };
}

const toUser = (uid, ev, payload) => {
  for (const id of online.get(uid) ?? []) io.to(id).emit(ev, payload);
};
const pushFriends = (uid) => toUser(uid, "friends:update", friendsPayload(uid));
/** uid ning holati o'zgardi: do'stlariga xabar */
const pushPresence = (uid) => {
  for (const f of users[uid]?.friends ?? []) if (online.has(f)) pushFriends(f);
};

function broadcast(room) {
  io.to(room.code).emit("room:state", publicState(room));
  for (const p of room.players.values()) pushPresence(p.uid);
}

function leave(socket, reason = "left") {
  const code = socket.data.room;
  if (!code) return;
  socket.data.room = null;
  socket.leave(code);
  removePlayer(code, socket.id, socket.data.uid, reason);
}

/** O'yin paytida internet uzilsa o'yinchi shuncha vaqt xonada "uzilgan" holatda turadi va qayta ulanib davom etadi */
const GRACE_MS = 30_000;

function removePlayer(code, id, uid, reason = "left") {
  const room = rooms.get(code);
  if (!room || !room.players.has(id)) return;
  room.players.delete(id);
  pushPresence(uid);
  const socket = { id };
  if (room.players.size === 0) {
    rooms.delete(code);
    return;
  }
  if (room.hostId === socket.id) {
    // egasi chiqdi: navbatdagi o'yinchi ega bo'ladi. O'yin ketayotgan bo'lsa, u to'xtaydi
    // (holat faqat eski egasining brauzerida edi) va hamma lobbiga qaytadi.
    const next = [...room.players.values()].sort((a, b) => a.slot - b.slot)[0];
    room.hostId = next.id;
    if (room.phase === "playing") {
      room.phase = "lobby";
      room.match = null;
      io.to(code).emit("match:aborted", { reason: "host-left" });
    }
    for (const p of room.players.values()) p.ready = false;
  } else if (room.phase === "playing") io.to(room.hostId).emit("match:left", { id: socket.id });
  if (reason === "kicked") io.to(socket.id).emit("room:kicked");
  broadcast(room);
}

const EQUIPMENT = {
  hat: new Set(["hat_cap", "hat_beanie", "hat_cowboy", "hat_headphones", "hat_viking", "hat_wizard", "hat_astronaut", "hat_crown"]),
  tank: new Set(["tank_desert", "tank_forest", "tank_arctic", "tank_lava", "tank_neon", "tank_gold"]),
  car: new Set(["car_sunbug", "car_tidecutter", "car_nightfang"]),
  victory: new Set(["win_confetti", "win_fireworks", "win_stars", "win_lightning"]),
};
function equipmentFor(wardrobe, char) {
  const offered = wardrobe?.[char];
  return Object.fromEntries(Object.entries(EQUIPMENT).flatMap(([slot, allowed]) => (
    allowed.has(offered?.[slot]) ? [[slot, offered[slot]]] : []
  )));
}

function joinRoom(socket, room, character, wardrobe) {
  leave(socket);
  // shu foydalanuvchi boshqa tabda shu xonada bo'lsa, eskisini chiqaramiz
  for (const p of [...room.players.values()]) {
    if (p.uid === socket.data.uid) {
      const old = io.sockets.sockets.get(p.id);
      if (old) leave(old);
      else room.players.delete(p.id);
    }
  }
  const slot = freeSlot(room);
  const chosen = freeCharacter(room, character);
  room.players.set(socket.id, { id: socket.id, uid: socket.data.uid, name: users[socket.data.uid]?.name ?? "O'yinchi", character: chosen, equipment: equipmentFor(wardrobe, chosen), ready: false, slot });
  socket.join(room.code);
  socket.data.room = room.code;
}

io.on("connection", (socket) => {
  /* --- shaxs --- */
  const auth = socket.handshake.auth || {};
  let uid = isCode(auth.uid, UID_LEN) ? auth.uid : null;
  const token = typeof auth.token === "string" && auth.token.length >= 24 && auth.token.length <= 128 ? auth.token : null;
  if (!token) {
    socket.emit("session:error", { error: "NO_TOKEN" });
    socket.disconnect(true);
    return;
  }
  if (!uid || (users[uid] && !tokenOk(users[uid], token))) {
    // yangi foydalanuvchi yoki token mos emas: yangi uid beramiz
    do uid = randomCode(UID_LEN);
    while (users[uid]);
  }
  if (!users[uid]) {
    users[uid] = { h: sha(token), name: cleanName(auth.name), friends: [], incoming: [], outgoing: [], createdAt: Date.now(), seenAt: Date.now() };
    save();
  }
  users[uid].seenAt = Date.now();
  socket.data.uid = uid;
  socket.data.room = null;
  const wasOnline = online.has(uid);
  if (!online.has(uid)) online.set(uid, new Set());
  online.get(uid).add(socket.id);
  // o'yin paytida uzilgan bo'lsa — o'sha joyiga qaytaramiz
  let rejoin = null;
  for (const room of rooms.values()) {
    // away — server uzilishni sezgan; auth.rejoin — mijoz o'zi uzilganini biladi, server esa hali eski ulanishni tirik deb o'ylaydi
    const old = [...room.players.values()].find((p) => p.uid === uid && (p.away || (auth.rejoin === true && room.phase === "playing")));
    if (!old) continue;
    const oldSock = io.sockets.sockets.get(old.id);
    if (oldSock) {
      oldSock.data.room = null;
      oldSock.leave(room.code);
      oldSock.disconnect(true);
    }
    room.players.delete(old.id);
    room.players.set(socket.id, { ...old, id: socket.id, away: false });
    if (room.hostId === old.id) room.hostId = socket.id;
    else if (room.phase === "playing") io.to(room.hostId).emit("match:swap", { from: old.id, to: socket.id });
    socket.join(room.code);
    socket.data.room = room.code;
    rejoin = { you: socket.id, state: publicState(room), match: room.phase === "playing" ? room.match : null };
    setImmediate(() => broadcast(room));
    break;
  }
  socket.emit("session", { uid, name: users[uid].name, login: users[uid].login ?? null, char: users[uid].char ?? null, av: users[uid].av ?? null, ...friendsPayload(uid), rejoin });
  if (!wasOnline) pushPresence(uid);

  // oddiy cheklov: soniyasiga 90 tadan ortiq xabar tashlab yuboriladi
  let bucket = 90;
  const refill = setInterval(() => (bucket = 90), 1000);
  const allow = () => bucket-- > 0;
  // takliflar uchun alohida cheklov: daqiqasiga 20 ta
  let invites = 20;
  const refillInv = setInterval(() => (invites = 20), 60_000);

  const me = () => users[uid];
  const roomOf = () => (socket.data.room ? rooms.get(socket.data.room) : undefined);
  const ack = (cb, payload) => typeof cb === "function" && cb(payload);

  /* --- hisob: login va parol (bir nechta qurilmada bitta profil) --- */
  socket.on("account:set", (p, cb) => {
    if (!allow()) return;
    const login = String(p?.login ?? "").trim().toLowerCase();
    const pw = String(p?.password ?? "");
    const u = me();
    if (!LOGIN_RE.test(login)) return ack(cb, { ok: false, error: "BAD_LOGIN" });
    if (pw.length < 6 || pw.length > 64) return ack(cb, { ok: false, error: "BAD_PASS" });
    if (u.login && u.login !== login) return ack(cb, { ok: false, error: "HAS_LOGIN" });
    if (u.login && !checkPass(p?.old ?? "", u.ph)) return ack(cb, { ok: false, error: "WRONG_PASS" });
    const owner = loginIndex.get(login);
    if (owner && owner !== uid) return ack(cb, { ok: false, error: "LOGIN_TAKEN" });
    u.login = login;
    u.ph = hashPass(pw);
    loginIndex.set(login, uid);
    save();
    ack(cb, { ok: true, login });
  });

  socket.on("account:login", (p, cb) => {
    if (!allow()) return;
    const login = String(p?.login ?? "").trim().toLowerCase();
    const f = loginFails.get(login);
    if (f && Date.now() - f.at < 10 * 60_000 && f.n >= 8) return ack(cb, { ok: false, error: "TOO_MANY" });
    const id = loginIndex.get(login);
    const u = id ? users[id] : null;
    if (!u || !checkPass(String(p?.password ?? ""), u.ph)) {
      loginFails.set(login, f && Date.now() - f.at < 10 * 60_000 ? { n: f.n + 1, at: f.at } : { n: 1, at: Date.now() });
      return ack(cb, { ok: false, error: "WRONG_LOGIN" });
    }
    loginFails.delete(login);
    // yangi qurilma uchun alohida token (eski qurilmalar ham kirgan holda qoladi)
    const t = randomBytes(24).toString("hex");
    u.hs = [...(u.hs ?? []), sha(t)].slice(-MAX_DEVICES);
    save();
    ack(cb, { ok: true, uid: id, token: t, name: u.name, char: u.char ?? null, login });
  });

  /** profil rasmi (kichik JPEG, ~10 KB): hisobdagi barcha qurilmalarda ko'rinadi */
  socket.on("profile:avatar", (p) => {
    if (!allow()) return;
    const a = p?.avatar;
    if (a === null) delete me().av;
    else if (typeof a === "string" && a.startsWith("data:image/jpeg;base64,") && a.length < 40000) me().av = a;
    else return;
    save();
  });

  socket.on("profile:char", (p) => {
    if (!allow() || !CHARACTERS.includes(p?.char)) return;
    me().char = p.char;
    save();
  });

  /** statistika: mijoz yangi hodisalarini yuboradi, server unda yo'qlarini qaytaradi */
  socket.on("stats:sync", async (p, cb) => {
    if (!allow()) return;
    const e = await eventsOf(uid);
    let added = 0;
    for (const raw of Array.isArray(p?.events) ? p.events.slice(0, 500) : []) {
      const x = cleanEvent(raw);
      if (!x || e.ids.has(x.id)) continue;
      e.list.push(x);
      e.ids.add(x.id);
      added++;
    }
    let trimmed = false;
    if (e.list.length > MAX_EVENTS) {
      for (const x of e.list.splice(0, e.list.length - MAX_EVENTS)) e.ids.delete(x.id);
      trimmed = true;
    }
    if (added) e.dirty = true;
    const have = Number.isInteger(p?.have) && p.have >= 0 && p.have <= e.list.length && !trimmed ? p.have : 0;
    ack(cb, { ok: true, full: have === 0, events: e.list.slice(have), total: e.list.length });
  });

  /* --- profil --- */
  socket.on("profile:name", (p, cb) => {
    if (!allow()) return;
    me().name = cleanName(p?.name);
    save();
    const room = roomOf();
    if (room) {
      const pl = room.players.get(socket.id);
      if (pl) pl.name = me().name;
      broadcast(room);
    }
    pushPresence(uid);
    for (const f of me().incoming) pushFriends(f);
    ack(cb, { ok: true, name: me().name });
  });

  /* --- do'stlar --- */
  socket.on("friends:get", (_p, cb) => ack(cb, friendsPayload(uid)));

  socket.on("friend:add", (p, cb) => {
    if (!allow()) return;
    const code = String(p?.code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const other = users[code];
    if (!isCode(code, UID_LEN) || !other) return ack(cb, { ok: false, error: "NOT_FOUND" });
    if (code === uid) return ack(cb, { ok: false, error: "SELF" });
    const u = me();
    if (u.friends.includes(code)) return ack(cb, { ok: false, error: "ALREADY" });
    if (u.friends.length >= MAX_FRIENDS) return ack(cb, { ok: false, error: "LIMIT" });
    if (u.incoming.includes(code)) {
      // u allaqachon so'rov yuborgan: darhol do'st bo'lamiz
      u.incoming = u.incoming.filter((x) => x !== code);
      other.outgoing = other.outgoing.filter((x) => x !== uid);
      u.friends.push(code);
      other.friends.push(uid);
    } else {
      if (other.incoming.length >= MAX_REQUESTS) return ack(cb, { ok: false, error: "LIMIT" });
      if (!u.outgoing.includes(code)) u.outgoing.push(code);
      if (!other.incoming.includes(uid)) other.incoming.push(uid);
      toUser(code, "friend:request", { uid, name: u.name });
    }
    save();
    pushFriends(uid);
    pushFriends(code);
    ack(cb, { ok: true, name: other.name, friends: u.friends.includes(code) });
  });

  socket.on("friend:accept", (p, cb) => {
    const id = p?.uid;
    const u = me();
    if (!users[id] || !u.incoming.includes(id)) return ack(cb, { ok: false });
    u.incoming = u.incoming.filter((x) => x !== id);
    users[id].outgoing = users[id].outgoing.filter((x) => x !== uid);
    if (!u.friends.includes(id)) u.friends.push(id);
    if (!users[id].friends.includes(uid)) users[id].friends.push(uid);
    save();
    pushFriends(uid);
    pushFriends(id);
    toUser(id, "friend:accepted", { uid, name: u.name });
    ack(cb, { ok: true });
  });

  socket.on("friend:decline", (p, cb) => {
    const id = p?.uid;
    const u = me();
    u.incoming = u.incoming.filter((x) => x !== id);
    u.outgoing = u.outgoing.filter((x) => x !== id); // o'zi yuborganini bekor qilish ham shu
    if (users[id]) {
      users[id].outgoing = users[id].outgoing.filter((x) => x !== uid);
      users[id].incoming = users[id].incoming.filter((x) => x !== uid);
    }
    save();
    pushFriends(uid);
    if (users[id]) pushFriends(id);
    ack(cb, { ok: true });
  });

  socket.on("friend:remove", (p, cb) => {
    const id = p?.uid;
    me().friends = me().friends.filter((x) => x !== id);
    if (users[id]) users[id].friends = users[id].friends.filter((x) => x !== uid);
    save();
    pushFriends(uid);
    if (users[id]) pushFriends(id);
    ack(cb, { ok: true });
  });

  /* --- takliflar --- */
  socket.on("invite:send", (p, cb) => {
    if (!allow() || invites-- <= 0) return ack(cb, { ok: false, error: "RATE" });
    const room = roomOf();
    const id = p?.uid;
    if (!room || room.phase !== "lobby") return ack(cb, { ok: false, error: "NO_ROOM" });
    if (!me().friends.includes(id)) return ack(cb, { ok: false, error: "NOT_FRIEND" });
    if (!online.has(id)) return ack(cb, { ok: false, error: "OFFLINE" });
    if (room.players.size >= MAX_PLAYERS) return ack(cb, { ok: false, error: "FULL" });
    if ([...room.players.values()].some((x) => x.uid === id)) return ack(cb, { ok: false, error: "IN_ROOM" });
    const pl = room.players.get(socket.id);
    toUser(id, "invite", { from: { uid, name: me().name, character: pl?.character ?? "bolt" }, code: room.code, game: room.game, players: room.players.size, expiresAt: Date.now() + INVITE_TTL_MS });
    ack(cb, { ok: true });
  });

  socket.on("invite:decline", (p) => {
    if (!allow() || !users[p?.from]) return;
    toUser(p.from, "invite:declined", { uid, name: me().name });
  });

  /* --- xona --- */
  socket.on("room:create", (p, cb) => {
    if (!allow()) return;
    if (rooms.size >= MAX_ROOMS) return ack(cb, { ok: false, error: "FULL_SERVER" });
    let code = null;
    for (let t = 0; t < 50 && !code; t++) {
      const c = randomCode(CODE_LEN);
      if (!rooms.has(c)) code = c;
    }
    if (!code) return ack(cb, { ok: false, error: "FULL_SERVER" });
    /** @type {Room} */
    const room = {
      code,
      hostId: socket.id,
      game: GAMES.includes(p?.game) ? p.game : GAMES[0],
      difficulty: DIFFICULTIES.includes(p?.difficulty) ? p.difficulty : "medium",
      bots: true,
      tour: null,
      phase: "lobby",
      players: new Map(),
      createdAt: Date.now(),
    };
    rooms.set(code, room);
    joinRoom(socket, room, p?.character, p?.wardrobe);
    room.hostId = socket.id;
    ack(cb, { ok: true, you: socket.id, state: publicState(room) });
    broadcast(room);
  });

  socket.on("room:join", (p, cb) => {
    if (!allow()) return;
    const code = String(p?.code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const room = rooms.get(code);
    if (!room) return ack(cb, { ok: false, error: "NOT_FOUND" });
    const already = [...room.players.values()].some((x) => x.uid === uid);
    if (room.phase !== "lobby") return ack(cb, { ok: false, error: "STARTED" });
    if (room.players.size >= MAX_PLAYERS && !already) return ack(cb, { ok: false, error: "FULL" });
    joinRoom(socket, room, p?.character, p?.wardrobe);
    ack(cb, { ok: true, you: socket.id, state: publicState(room) });
    broadcast(room);
  });

  socket.on("room:leave", () => leave(socket));

  socket.on("room:kick", (p) => {
    const room = roomOf();
    if (!room || room.hostId !== socket.id || room.phase !== "lobby" || p?.id === socket.id) return;
    const target = io.sockets.sockets.get(p?.id);
    if (target && target.data.room === room.code) leave(target, "kicked");
  });

  socket.on("player:character", (p) => {
    const room = roomOf();
    if (!room || room.phase !== "lobby" || !allow()) return;
    const c = p?.character;
    if (!CHARACTERS.includes(c)) return;
    if ([...room.players.values()].some((x) => x.id !== socket.id && x.character === c)) return;
    const pl = room.players.get(socket.id);
    pl.character = c;
    pl.equipment = equipmentFor(p?.wardrobe, c);
    pl.ready = false;
    broadcast(room);
  });

  socket.on("player:ready", (p) => {
    const room = roomOf();
    if (!room || room.phase !== "lobby" || !allow()) return;
    room.players.get(socket.id).ready = !!p?.ready;
    broadcast(room);
  });

  socket.on("player:emote", (p) => {
    const room = roomOf();
    if (!room || !allow()) return;
    const e = Number(p?.e);
    if (!Number.isInteger(e) || e < 0 || e > 7) return;
    io.to(room.code).emit("player:emote", { id: socket.id, e });
  });

  socket.on("host:game", (p) => {
    const room = roomOf();
    if (!room || room.hostId !== socket.id || room.phase !== "lobby") return;
    if (GAMES.includes(p?.game)) room.game = p.game;
    if (DIFFICULTIES.includes(p?.difficulty)) room.difficulty = p.difficulty;
    if (typeof p?.bots === "boolean") room.bots = p.bots;
    if (p && "tour" in p) room.tour = cleanTour(p.tour);
    for (const pl of room.players.values()) if (pl.id !== room.hostId) pl.ready = false;
    broadcast(room);
  });

  socket.on("host:start", (_p, cb) => {
    const room = roomOf();
    if (!room || room.hostId !== socket.id) return ack(cb, { ok: false, error: "NOT_HOST" });
    // "Tayyor" faqat ko'rsatkich: ega istalgan payt boshlay oladi (bo'sh joylarni botlar egallaydi)
    if (room.tour?.mode === "manual" && room.tour.games.length !== room.tour.size) return ack(cb, { ok: false, error: "TOUR_PICK" });
    room.phase = "playing";
    const seed = randomInt(1, 2 ** 31);
    room.match = { seed, game: room.game, difficulty: room.difficulty, bots: room.bots, tour: room.tour };
    io.to(room.code).emit("match:start", { ...room.match, state: publicState(room) });
    broadcast(room);
    ack(cb, { ok: true });
  });

  // mehmon → host: tugmalar (yo'nalish va harakat)
  socket.on("input", (p) => {
    const room = roomOf();
    if (!room || room.phase !== "playing" || socket.id === room.hostId || !allow()) return;
    const n = (v) => Math.max(-1, Math.min(1, Number(v) || 0));
    io.to(room.hostId).volatile.emit("input", { from: socket.id, x: n(p?.x), y: n(p?.y), a: !!p?.a, j: !!p?.j, t: !!p?.t, seq: Number(p?.seq) || 0 });
  });

  // host → mehmonlar: o'yin holati
  socket.on("snapshot", (p) => {
    const room = roomOf();
    if (!room || room.hostId !== socket.id || room.phase !== "playing") return;
    socket.to(room.code).volatile.emit("snapshot", p);
  });

  // host → mehmonlar: bir martalik hodisalar (natija va h.k.), ishonchli yetkaziladi
  socket.on("event", (p) => {
    const room = roomOf();
    if (!room || room.hostId !== socket.id || !allow()) return;
    socket.to(room.code).emit("event", p);
  });

  // mehmon → host: so'rovlar (to'liq holat, rasm), ishonchli
  socket.on("guest", (p) => {
    const room = roomOf();
    if (!room || socket.id === room.hostId || !allow()) return;
    if (p?.type !== "key" && p?.type !== "tex" && p?.type !== "load") return;
    const pct = Number.isFinite(p.p) ? Math.max(0, Math.min(100, Math.round(p.p))) : undefined;
    io.to(room.hostId).emit("guest", { from: socket.id, type: p.type, key: typeof p.key === "string" ? p.key.slice(0, 80) : undefined, p: pct });
  });

  socket.on("host:end", () => {
    const room = roomOf();
    if (!room || room.hostId !== socket.id) return;
    room.phase = "lobby";
    room.match = null;
    // o'yin tugadi: uzilib qaytmagan o'yinchilar endi kutilmaydi
    for (const pl of [...room.players.values()]) if (pl.away) removePlayer(room.code, pl.id, pl.uid);
    for (const pl of room.players.values()) pl.ready = false;
    broadcast(room);
  });

  socket.on("disconnect", () => {
    clearInterval(refill);
    clearInterval(refillInv);
    const room = roomOf();
    const pl = room?.players.get(socket.id);
    if (room && pl && room.phase === "playing") {
      // o'yin ketyapti: darhol chiqarmaymiz, qayta ulanishini kutamiz
      pl.away = true;
      const code = room.code;
      setTimeout(() => {
        const r = rooms.get(code);
        const still = r?.players.get(socket.id);
        if (still?.away) removePlayer(code, socket.id, uid);
      }, GRACE_MS);
      broadcast(room);
    } else leave(socket);
    const set = online.get(uid);
    set?.delete(socket.id);
    if (set && !set.size) {
      online.delete(uid);
      users[uid].seenAt = Date.now();
      save();
      pushPresence(uid);
    }
  });
});

// eski xonalarni tozalash
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (now - room.createdAt > ROOM_TTL_MS) {
      io.to(code).emit("room:closed", { reason: "expired" });
      io.in(code).socketsLeave(code);
      for (const id of room.players.keys()) {
        const s = io.sockets.sockets.get(id);
        if (s) s.data.room = null;
      }
      rooms.delete(code);
    }
  }
}, 60_000).unref();

http.listen(PORT, HOST, () => {
  console.log(`[party] ${HOST}:${PORT} · origins: ${ORIGINS.join(", ")} · users: ${Object.keys(users).length}`);
});

const stop = () => {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
    try {
      mkdirSync(DATA_DIR, { recursive: true });
      writeFileSync(USERS_FILE, JSON.stringify(users));
    } catch {
      /* e'tiborsiz */
    }
  }
  for (const id of evCache.keys()) {
    const e = evCache.get(id);
    if (!e?.dirty) continue;
    try {
      mkdirSync(EVENTS_DIR, { recursive: true });
      writeFileSync(join(EVENTS_DIR, `${id}.json`), JSON.stringify(e.list));
    } catch {
      /* e'tiborsiz */
    }
  }
  io.close();
  http.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
};
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
