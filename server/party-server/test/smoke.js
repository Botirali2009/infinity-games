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
const client = (name, uid, token = randomBytes(24).toString("hex")) => {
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
const created = await emit(a, "room:create", { game: "sumo-push", character: "bolt", wardrobe: { bolt: { hat: "hat_cap", car: "car_sunbug", tank: "unknown", victory: "tank_lava" } } });
if (!created.ok || created.state.code.length !== 6) fail("xona kodi");
const equipment = created.state.players[0].equipment;
if (equipment?.hat !== "hat_cap" || equipment?.car !== "car_sunbug" || equipment?.tank || equipment?.victory) fail("xarid qilingan bezak");

// taklif: A -> B, B kod bilan kiradi
const inv = once(b, "invite");
if (!(await emit(a, "invite:send", { uid: sb.uid })).ok) fail("invite:send");
const got = await inv;
const joined = await emit(b, "room:join", { code: got.code, character: "bolt", wardrobe: { ray: { tank: "tank_arctic" } } });
if (!joined.ok) fail("taklif bo'yicha kirish");
if (joined.state.players.find((p) => p.id === joined.you).equipment?.tank !== "tank_arctic") fail("mehmon tank bezagi");
if (joined.state.players.find((p) => p.id === joined.you).character === "bolt") fail("personaj takrorlandi");
// do'st bo'lmagan C ga taklif yuborib bo'lmaydi
if ((await emit(a, "invite:send", { uid: sc.uid })).ok) fail("begonaga taklif ketdi");
// C kod bilan kiradi
if (!(await emit(c, "room:join", { code: created.state.code.toLowerCase() })).ok) fail("C kirolmadi");

if (created.state.bots !== true) fail("botlarning standart holati");
const botUpdate = new Promise((resolve) => {
  const onState = (room) => {
    if (room.bots !== false) return;
    b.off("room:state", onState);
    resolve(room);
  };
  b.on("room:state", onState);
});
a.emit("host:game", { bots: false });
if ((await botUpdate).bots !== false) fail("botlar sozlamasi xonaga uzatilmadi");
b.emit("host:game", { bots: true });
b.emit("player:ready", { ready: true });
c.emit("player:ready", { ready: true });
await new Promise((r) => setTimeout(r, 200));
const gotStart = once(b, "match:start");
const started = await emit(a, "host:start", {});
if (!started.ok) fail(`boshlanmadi: ${started.error}`);
if ((await gotStart).bots !== false) fail("botlar sozlamasi o‘yinga uzatilmadi");

const gotInput = once(a, "input");
b.emit("input", { seq: 1, x: 1, y: 0, a: true });
const inp = await gotInput;
if (inp.x !== 1 || !inp.a) fail("input yetib bormadi");

// mehmon interneti uzilib qaytsa: o'sha joyiga qaytadi, ega yangi id ni oladi
const cAuth = c.auth;
const swap = once(a, "match:swap");
c.disconnect();
await new Promise((r) => setTimeout(r, 200));
const c2 = client("Sami", sc.uid, cAuth.token);
const s2 = await once(c2, "session");
if (!s2.rejoin || s2.rejoin.state.players.length !== 3 || !s2.rejoin.match) fail("qayta ulanish ishlamadi");
const sw = await swap;
if (sw.to !== c2.id) fail("ega yangi id ni olmadi");

// ega chiqib ketsa: o'yin to'xtaydi, B yangi ega bo'ladi
const aborted = once(b, "match:aborted");
const state = new Promise((res) => b.on("room:state", (s) => s.hostId === b.id && res(s)));
a.emit("room:leave");
await aborted;
const st = await state;
if (st.phase !== "lobby" || st.players.length !== 2) fail("ega almashmadi");
console.log(`OK · do'stlik, taklif, xona ${created.state.code}, start, input, qayta ulanish, ega almashishi`);
process.exit(0);
