// Tez tekshiruv: server ishga tushgan bo'lsa, xona ochib, qo'shilib, o'yinni boshlaydi.
// Ishlatish:  PARTY_URL=http://127.0.0.1:3070 npm test
import { io } from "socket.io-client";

const URL = process.env.PARTY_URL || "http://127.0.0.1:3070";
const opts = { transports: ["websocket"], extraHeaders: { origin: "https://infinity-gamess.netlify.app" } };
const fail = (m) => {
  console.error("XATO:", m);
  process.exit(1);
};
const emit = (s, ev, p) => new Promise((res) => s.emit(ev, p, res));

const host = io(URL, opts);
const guest = io(URL, opts);
setTimeout(() => fail("vaqt tugadi"), 8000);

host.on("connect_error", (e) => fail(`ulanib bo'lmadi: ${e.message}`));
await new Promise((r) => host.on("connect", r));
await new Promise((r) => (guest.connected ? r() : guest.on("connect", r)));

const created = await emit(host, "room:create", { name: "Host", game: "crazy-run", character: "bolt" });
if (!created.ok) fail("xona ochilmadi");
const joined = await emit(guest, "room:join", { code: created.state.code, name: "Mehmon", character: "bolt" });
if (!joined.ok) fail("qo'shilib bo'lmadi");
if (joined.state.players.find((p) => p.id === joined.you).character === "bolt") fail("personaj takrorlandi");

guest.emit("player:ready", { ready: true });
await new Promise((r) => setTimeout(r, 200));
const gotStart = new Promise((r) => guest.on("match:start", r));
const started = await emit(host, "host:start", {});
if (!started.ok) fail(`boshlanmadi: ${started.error}`);
await gotStart;

const gotInput = new Promise((r) => host.on("input", r));
guest.emit("input", { seq: 1, l: false, r: true, j: false });
const inp = await gotInput;
if (!inp.r) fail("input yetib bormadi");

const gotSnap = new Promise((r) => guest.on("snapshot", r));
host.emit("snapshot", { t: 1 });
await gotSnap;

const closed = new Promise((r) => guest.on("room:closed", r));
host.disconnect();
await closed;
console.log(`OK · xona ${created.state.code}: yaratish, qo'shilish, start, input, snapshot, yopilish`);
process.exit(0);
