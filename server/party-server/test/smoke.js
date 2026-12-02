// Tez tekshiruv: server ishga tushgan bo'lsa, shaxs, do'stlik, taklif, xona, start va ega almashishini tekshiradi.
// Ishlatish:  PARTY_URL=http://127.0.0.1:3070 npm test
import { randomBytes } from "node:crypto";
import { io } from "socket.io-client";

const URL = process.env.PARTY_URL || "http://127.0.0.1:3070";
const ORIGIN = process.env.PARTY_ORIGIN || "https://infinity-gamess.netlify.app";
const fail = (m) => {
  console.error("XATO:", m);
  process.exit(1);
};
const emit = (s, ev, p) => new Promise((res) => s.emit(ev, p, res));
const once = (s, ev) => new Promise((res) => s.once(ev, res));
const client = (name, uid) => {
  const token = randomBytes(24).toString("hex");
  const s = io(URL, { transports: ["websocket"], extraHeaders: { origin: ORIGIN }, auth: { uid, token, name } });
  s.on("connect_error", (e) => fail(`ulanib bo'lmadi: ${e.message}`));
  return s;
};
setTimeout(() => fail("vaqt tugadi"), 10000);

const a = client("Ali");
const b = client("Vali");
const c = client("Sami");
const [sa, sb, sc] = await Promise.all([once(a, "session"), once(b, "session"), once(c, "session")]);
if (sa.uid.length !== 8) fail("uid 8 belgi emas");

// do'stlik: A -> B so'rov, B qabul qiladi
const reqB = once(b, "friend:request");
const add = await emit(a, "friend:add", { code: sb.uid });
if (!add.ok) fail(`friend:add ${add.error}`);
await reqB;
const accepted = once(a, "friend:accepted");
if (!(await emit(b, "friend:accept", { uid: sa.uid })).ok) fail("accept");
await accepted;
const fl = await emit(a, "friends:get", {});
if (fl.friends[0]?.uid !== sb.uid || fl.friends[0].status !== "online") fail("do'st ro'yxati");

// xona: 6 belgili kod
const created = await emit(a, "room:create", { game: "sumo-push", character: "bolt" });
if (!created.ok || created.state.code.length !== 6) fail("xona kodi");

// taklif: A -> B, B kod bilan kiradi
const inv = once(b, "invite");
if (!(await emit(a, "invite:send", { uid: sb.uid })).ok) fail("invite:send");
const got = await inv;
const joined = await emit(b, "room:join", { code: got.code, character: "bolt" });
if (!joined.ok) fail("taklif bo'yicha kirish");
if (joined.state.players.find((p) => p.id === joined.you).character === "bolt") fail("personaj takrorlandi");
// do'st bo'lmagan C ga taklif yuborib bo'lmaydi
if ((await emit(a, "invite:send", { uid: sc.uid })).ok) fail("begonaga taklif ketdi");
// C kod bilan kiradi
if (!(await emit(c, "room:join", { code: created.state.code.toLowerCase() })).ok) fail("C kirolmadi");

b.emit("player:ready", { ready: true });
c.emit("player:ready", { ready: true });
await new Promise((r) => setTimeout(r, 200));
const gotStart = once(b, "match:start");
const started = await emit(a, "host:start", {});
if (!started.ok) fail(`boshlanmadi: ${started.error}`);
await gotStart;

const gotInput = once(a, "input");
b.emit("input", { seq: 1, x: 1, y: 0, a: true });
const inp = await gotInput;
if (inp.x !== 1 || !inp.a) fail("input yetib bormadi");

// ega chiqib ketsa: o'yin to'xtaydi, B yangi ega bo'ladi
const aborted = once(b, "match:aborted");
const state = new Promise((res) => b.on("room:state", (s) => s.hostId === b.id && res(s)));
a.disconnect();
await aborted;
const st = await state;
if (st.phase !== "lobby" || st.players.length !== 2) fail("ega almashmadi");
console.log(`OK · do'stlik, taklif, xona ${created.state.code}, start, input, ega almashishi`);
process.exit(0);
