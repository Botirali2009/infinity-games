/**
 * INFINITY PARTY online xona serveri.
 *
 * Model: "host-authoritative". Xona egasining (host) brauzeri o'yinni hisoblaydi va holatni yuboradi,
 * boshqalar faqat tugma bosishlarini yuboradi. Server xonalarni boshqaradi va xabarlarni tarqatadi.
 * Turlar klient bilan umumiy: src/games/infinity-party/shared/protocol.ts
 */
import { createServer } from "node:http";
import { randomInt } from "node:crypto";
import { Server } from "socket.io";

const PORT = Number(process.env.PORT || 3070);
const HOST = process.env.HOST || "127.0.0.1";
const ORIGINS = (process.env.ALLOWED_ORIGINS || "https://infinity-gamess.netlify.app")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const MAX_ROOMS = Number(process.env.MAX_ROOMS || 200);
const ROOM_TTL_MS = 6 * 60 * 60 * 1000;

const CHARACTERS = ["bolt", "ray", "blaze", "mint"];
const GAMES = ["crazy-run", "bounce-arena", "chicken-catch", "tank-battle", "mini-football", "micro-rally", "color-rush", "sumo-push", "bomb-tag", "floor-fall", "meteor-rain", "snake-arena", "lava-rise", "snow-brawl", "laser-trap", "gold-rush", "hot-floor", "zombie-chase", "air-hockey", "treasure-hunt", "shrinking-arena", "falling-blocks"];
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const MAX_PLAYERS = 4;

/** @type {Map<string, Room>} */
const rooms = new Map();

/**
 * @typedef {{ id: string, name: string, character: string|null, ready: boolean, slot: number }} Player
 * @typedef {{ code: string, hostId: string, game: string, phase: "lobby"|"playing", players: Map<string, Player>, createdAt: number }} Room
 */

const http = createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, players: io.engine.clientsCount }));
    return;
  }
  res.writeHead(404, { "content-type": "text/plain" });
  res.end("not found");
});

const io = new Server(http, {
  cors: { origin: ORIGINS },
  maxHttpBufferSize: 64 * 1024,
  pingInterval: 10_000,
  pingTimeout: 8_000,
});

const cleanName = (n) => String(n ?? "").replace(/[^\p{L}\p{N} _-]/gu, "").trim().slice(0, 16) || "O'yinchi";
const newCode = () => {
  for (let tries = 0; tries < 50; tries++) {
    let c = "";
    for (let i = 0; i < 5; i++) c += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    if (!rooms.has(c)) return c;
  }
  return null;
};

function publicState(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    game: room.game,
    phase: room.phase,
    maxPlayers: MAX_PLAYERS,
    players: [...room.players.values()].sort((a, b) => a.slot - b.slot),
  };
}

const broadcast = (room) => io.to(room.code).emit("room:state", publicState(room));
const freeSlot = (room) => [0, 1, 2, 3].find((s) => ![...room.players.values()].some((p) => p.slot === s));
const freeCharacter = (room) => CHARACTERS.find((c) => ![...room.players.values()].some((p) => p.character === c)) ?? null;

function leave(socket) {
  const code = socket.data.room;
  if (!code) return;
  socket.data.room = null;
  socket.leave(code);
  const room = rooms.get(code);
  if (!room) return;
  room.players.delete(socket.id);
  if (room.hostId === socket.id || room.players.size === 0) {
    // host chiqsa xona yopiladi: o'yin holati faqat uning brauzerida edi
    socket.to(code).emit("room:closed", { reason: "host-left" });
    io.in(code).socketsLeave(code);
    for (const id of room.players.keys()) {
      const s = io.sockets.sockets.get(id);
      if (s) s.data.room = null;
    }
    rooms.delete(code);
    return;
  }
  if (room.phase === "playing") io.to(room.hostId).emit("match:left", { id: socket.id });
  broadcast(room);
}

io.on("connection", (socket) => {
  socket.data.room = null;
  // oddiy cheklov: soniyasiga 90 tadan ortiq xabar tashlab yuboriladi
  let bucket = 90;
  const refill = setInterval(() => (bucket = 90), 1000);
  const allow = () => bucket-- > 0;

  const roomOf = () => (socket.data.room ? rooms.get(socket.data.room) : undefined);
  const ack = (cb, payload) => typeof cb === "function" && cb(payload);

  socket.on("room:create", (p, cb) => {
    if (!allow()) return;
    if (rooms.size >= MAX_ROOMS) return ack(cb, { ok: false, error: "FULL_SERVER" });
    leave(socket);
    const code = newCode();
    if (!code) return ack(cb, { ok: false, error: "FULL_SERVER" });
    const game = GAMES.includes(p?.game) ? p.game : GAMES[0];
    const character = CHARACTERS.includes(p?.character) ? p.character : CHARACTERS[0];
    /** @type {Room} */
    const room = { code, hostId: socket.id, game, phase: "lobby", players: new Map(), createdAt: Date.now() };
    room.players.set(socket.id, { id: socket.id, name: cleanName(p?.name), character, ready: false, slot: 0 });
    rooms.set(code, room);
    socket.join(code);
    socket.data.room = code;
    ack(cb, { ok: true, you: socket.id, state: publicState(room) });
  });

  socket.on("room:join", (p, cb) => {
    if (!allow()) return;
    const code = String(p?.code ?? "").toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) return ack(cb, { ok: false, error: "NOT_FOUND" });
    if (room.phase !== "lobby") return ack(cb, { ok: false, error: "STARTED" });
    if (room.players.size >= MAX_PLAYERS) return ack(cb, { ok: false, error: "FULL" });
    leave(socket);
    const wanted = CHARACTERS.includes(p?.character) && ![...room.players.values()].some((x) => x.character === p.character) ? p.character : freeCharacter(room);
    room.players.set(socket.id, { id: socket.id, name: cleanName(p?.name), character: wanted, ready: false, slot: freeSlot(room) });
    socket.join(code);
    socket.data.room = code;
    ack(cb, { ok: true, you: socket.id, state: publicState(room) });
    broadcast(room);
  });

  socket.on("room:leave", () => leave(socket));

  socket.on("player:character", (p) => {
    const room = roomOf();
    if (!room || room.phase !== "lobby" || !allow()) return;
    const c = p?.character;
    if (!CHARACTERS.includes(c)) return;
    if ([...room.players.values()].some((x) => x.id !== socket.id && x.character === c)) return;
    const me = room.players.get(socket.id);
    me.character = c;
    me.ready = false;
    broadcast(room);
  });

  socket.on("player:ready", (p) => {
    const room = roomOf();
    if (!room || room.phase !== "lobby" || !allow()) return;
    room.players.get(socket.id).ready = !!p?.ready;
    broadcast(room);
  });

  socket.on("host:game", (p) => {
    const room = roomOf();
    if (!room || room.hostId !== socket.id || room.phase !== "lobby" || !GAMES.includes(p?.game)) return;
    room.game = p.game;
    for (const pl of room.players.values()) pl.ready = false;
    broadcast(room);
  });

  socket.on("host:start", (_p, cb) => {
    const room = roomOf();
    if (!room || room.hostId !== socket.id) return ack(cb, { ok: false, error: "NOT_HOST" });
    const others = [...room.players.values()].filter((x) => x.id !== room.hostId);
    if (others.length < 1) return ack(cb, { ok: false, error: "ALONE" });
    if (others.some((x) => !x.ready)) return ack(cb, { ok: false, error: "NOT_READY" });
    room.phase = "playing";
    const seed = randomInt(1, 2 ** 31);
    io.to(room.code).emit("match:start", { seed, game: room.game, state: publicState(room) });
    ack(cb, { ok: true });
  });

  // mehmon → host: tugmalar
  socket.on("input", (p) => {
    const room = roomOf();
    if (!room || room.phase !== "playing" || socket.id === room.hostId || !allow()) return;
    io.to(room.hostId).volatile.emit("input", { from: socket.id, l: !!p?.l, r: !!p?.r, j: !!p?.j, seq: Number(p?.seq) || 0 });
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

  socket.on("host:end", () => {
    const room = roomOf();
    if (!room || room.hostId !== socket.id) return;
    room.phase = "lobby";
    for (const pl of room.players.values()) pl.ready = false;
    broadcast(room);
  });

  socket.on("disconnect", () => {
    clearInterval(refill);
    leave(socket);
  });
});

// eski xonalarni tozalash
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (now - room.createdAt > ROOM_TTL_MS) {
      io.to(code).emit("room:closed", { reason: "expired" });
      io.in(code).socketsLeave(code);
      rooms.delete(code);
    }
  }
}, 60_000).unref();

http.listen(PORT, HOST, () => {
  console.log(`[party] ${HOST}:${PORT} · origins: ${ORIGINS.join(", ")}`);
});

const stop = () => {
  io.close();
  http.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
};
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
