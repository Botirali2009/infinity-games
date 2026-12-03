// Hisob va statistika sinxronlash: A hisob yaratadi va natija yuboradi, B shu hisobga kirib natijani oladi.
import { io } from "socket.io-client";
import { randomBytes } from "node:crypto";

const URL = process.env.URL || "http://127.0.0.1:3070";
const fail = (m) => {
  console.error("XATO:", m);
  process.exit(1);
};
const client = (auth) => io(URL, { transports: ["websocket"], auth, extraHeaders: { origin: "https://infinity-gamess.netlify.app" } });
const once = (s, ev) => new Promise((r) => s.once(ev, r));
const call = (s, ev, p) => new Promise((r) => s.emit(ev, p, r));
setTimeout(() => fail("vaqt tugadi"), 15000).unref();

const login = "test_" + randomBytes(3).toString("hex");
const a = client({ token: randomBytes(24).toString("hex"), name: "Ali" });
const sa = await once(a, "session");
let r = await call(a, "account:set", { login, password: "secret12" });
if (!r.ok) fail("hisob yaratilmadi " + r.error);
r = await call(a, "account:set", { login: "x", password: "secret12" });
if (r.ok) fail("noto'g'ri login qabul qilindi");
r = await call(a, "stats:sync", { events: [{ id: "ev-aaaaaa1", at: 1, k: "m", game: "sumo-push", rows: [], me: 1 }], have: 0 });
if (!r.ok || r.total !== 1) fail("hodisa saqlanmadi");

const b = client({ token: randomBytes(24).toString("hex"), name: "Boshqa" });
await once(b, "session");
r = await call(b, "account:login", { login, password: "noto'g'ri" });
if (r.ok) fail("xato parol bilan kirdi");
r = await call(b, "account:login", { login, password: "secret12" });
if (!r.ok || r.uid !== sa.uid) fail("hisobga kirilmadi");
b.disconnect();
const b2 = client({ uid: r.uid, token: r.token });
const sb = await once(b2, "session");
if (sb.uid !== sa.uid || sb.login !== login) fail("yangi qurilma tokeni ishlamadi");
r = await call(b2, "stats:sync", { events: [{ id: "ev-bbbbbb2", at: 2, k: "t", champ: "bolt", h: 1, me: 1 }], have: 0 });
if (r.events.length !== 2) fail("ikki qurilma natijasi birlashmadi");
r = await call(a, "stats:sync", { events: [], have: 1 });
if (r.events.length !== 1 || r.events[0].id !== "ev-bbbbbb2") fail("A boshqa qurilma natijasini olmadi");
console.log(`OK · hisob ${login}, kirish, ikki qurilma, statistika sinxronlash`);
process.exit(0);
