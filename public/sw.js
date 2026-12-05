/* INFINITY GAMES service worker: ilova qobig'i va yuklab olingan o'yinlarni internetsiz ochadi.
 *
 * Versiya ro'yxatdan o'tkazish manzilida keladi: /sw.js?v=<BUILD_ID>. Yangi build chiqsa, sayt
 * yangi manzil bilan ro'yxatdan o'tkazadi, yangi worker "kutish" holatida turadi va saytda
 * yangilanish belgisi chiqadi. Foydalanuvchi bosganda faollashadi.
 *
 * Keshlar:
 *   shell-<v>   qobiq: JS/CSS chunklar, muqovalar, asosiy sahifalar va yuklangan o'yinlar sahifalari
 *   game-<id>   o'yin fayllari (versiyalar orasida saqlanadi, faqat o'zgargan fayllar qayta yuklanadi)
 *   runtime     boshqa ochilgan sahifalar va shriftlar
 *   meta        yuklangan o'yinlar ro'yxati va fayl xeshlari
 */

const V = new URL(self.location).searchParams.get("v") || "dev";
const SHELL = `shell-${V}`;
const RUNTIME = "runtime";
const META = "meta";
const GAME = (id) => `game-${id}`;
const MANIFEST_URL = `/_next/static/offline/${V}.json`;
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

/* ---------- yordamchilar ---------- */

async function readMeta(key, fallback) {
  const c = await caches.open(META);
  const r = await c.match(`/__meta/${key}`);
  if (!r) return fallback;
  try {
    return await r.json();
  } catch {
    return fallback;
  }
}

async function writeMeta(key, value) {
  const c = await caches.open(META);
  await c.put(`/__meta/${key}`, new Response(JSON.stringify(value), { headers: { "content-type": "application/json" } }));
}

let manifestPromise = null;
function getManifest() {
  if (!manifestPromise)
    manifestPromise = (async () => {
      const c = await caches.open(META);
      const cached = await c.match(`/__meta/manifest-${V}`);
      if (cached) return cached.json();
      const r = await fetch(MANIFEST_URL, { cache: "no-store" });
      if (!r.ok) throw new Error("manifest");
      await c.put(`/__meta/manifest-${V}`, r.clone());
      return r.json();
    })().catch((e) => {
      manifestPromise = null;
      throw e;
    });
  return manifestPromise;
}

async function broadcast(msg) {
  const all = await self.clients.matchAll({ includeUncontrolled: true, type: "window" });
  all.forEach((c) => c.postMessage(msg));
}

/** Bitta fayl: vaqt chegarasi (45 s) va 2 marta qayta urinish — sekin internetda osilib qolmasin. */
async function fetchFile(url) {
  for (let a = 0; a < 3; a++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 45000);
    try {
      const r = await fetch(url, { cache: "no-cache", signal: ctrl.signal });
      if (r.ok) {
        // javob tanasi to'liq kelguncha kutamiz (aks holda keshga chala yoziladi)
        const body = await r.blob();
        clearTimeout(t);
        return new Response(body, { status: r.status, headers: r.headers });
      }
      clearTimeout(t);
      if (r.status === 404) return null;
    } catch {
      clearTimeout(t);
    }
    await new Promise((res) => setTimeout(res, 800 * (a + 1)));
  }
  return null;
}

/** Ro'yxatni parallel (6 tadan) keshga yozadi. Xato bergan fayllar soni qaytadi. job.cancel — to'xtatish. */
async function cacheAll(cacheName, urls, onStep, job) {
  const cache = await caches.open(cacheName);
  let i = 0, failed = 0, done = 0;
  const worker = async () => {
    while (i < urls.length && !(job && job.cancel)) {
      const url = urls[i++];
      let ok = false;
      try {
        const r = await fetchFile(url);
        if (r && !(job && job.cancel)) {
          await cache.put(url, r);
          ok = true;
        } else if (!r) failed++;
      } catch {
        failed++;
      }
      done++;
      if (onStep) await onStep(done, urls.length, url, ok);
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, urls.length) }, worker));
  return failed;
}

/* ---------- o'rnatish va faollashish ---------- */

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      let m;
      try {
        m = await getManifest();
      } catch {
        return; // manifest yo'q (masalan dev rejimda) — oddiy tarmoq bilan ishlaymiz
      }
      await cacheAll(SHELL, [...m.shell.files, ...m.shell.pages]);
      // yuklangan o'yinlarning sahifalari yangi chunklarga bog'langan, shuning uchun yangidan olinadi
      const downloaded = await readMeta("games", {});
      const pages = Object.keys(downloaded).flatMap((id) => (m.games[id] ? m.games[id].pages : []));
      if (pages.length) await cacheAll(SHELL, pages);
      // birinchi o'rnatishda kutish shart emas
      if (!self.registration.active) self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("shell-") && k !== SHELL).map((k) => caches.delete(k)));
      // eski sahifalar o'chiriladi; /_next/static fayllari (nomida xesh bor, o'zgarmaydi) qoladi —
      // yangilanishdan oldin ochilgan sahifa ham kerakli fayllarini topa oladi
      const rt = await caches.open(RUNTIME);
      for (const r of await rt.keys()) if (!new URL(r.url).pathname.startsWith("/_next/static/")) await rt.delete(r);
      const metaCache = await caches.open(META);
      for (const r of await metaCache.keys()) {
        const p = new URL(r.url).pathname;
        if (p.startsWith("/__meta/manifest-") && p !== `/__meta/manifest-${V}`) await metaCache.delete(r);
      }
      await self.clients.claim();
      refreshGames();
    })(),
  );
});

/** Yangi versiyada yuklangan o'yinlarning o'zgargan fayllarini yangilaydi va yangi o'yinlarni belgilaydi. */
async function refreshGames() {
  let m;
  try {
    m = await getManifest();
  } catch {
    return;
  }
  const known = await readMeta("known", null);
  const ids = Object.keys(m.games);
  if (known) {
    const fresh = ids.filter((id) => !known.includes(id));
    const prevNew = await readMeta("new", []);
    await writeMeta("new", [...new Set([...prevNew, ...fresh])]);
  }
  await writeMeta("known", ids);

  const downloaded = await readMeta("games", {});
  for (const id of Object.keys(downloaded)) {
    const g = m.games[id];
    if (!g) continue;
    const old = downloaded[id].files || {};
    const changed = Object.keys(g.files).filter((u) => old[u] !== g.files[u]);
    const removed = Object.keys(old).filter((u) => !(u in g.files));
    if (!changed.length && !removed.length) continue;
    await broadcast({ type: "dl-progress", id, done: 0, total: changed.length, updating: true });
    const failed = await cacheAll(GAME(id), changed, (done, total) => broadcast({ type: "dl-progress", id, done, total, updating: true }));
    const cache = await caches.open(GAME(id));
    await Promise.all(removed.map((u) => cache.delete(u)));
    if (!failed) {
      downloaded[id] = { files: g.files, bytes: g.bytes, at: Date.now() };
      await writeMeta("games", downloaded);
    }
  }
  await broadcast({ type: "status", ...(await status()) });
}

/* ---------- yuklab olish ----------
 * Yuklab olish uzilsa (sahifa yangilansa, brauzer workerni to'xtatsa, internet uzilsa) — keyingi safar
 * qolgan joyidan davom etadi: tayyor fayllar "part-<id>" ro'yxatida, boshlangan yuklamalar "pending" da.
 */

/** @type {Map<string, { cancel: boolean }>} */
const running = new Map();

async function setPending(id, on) {
  const p = await readMeta("pending", []);
  const next = on ? [...new Set([...p, id])] : p.filter((x) => x !== id);
  await writeMeta("pending", next);
}

async function download(id) {
  if (running.has(id)) return;
  const job = { cancel: false };
  running.set(id, job);
  try {
    await setPending(id, true);
    const m = await getManifest();
    const g = m.games[id];
    if (!g) throw new Error("o'yin topilmadi");
    const all = Object.keys(g.files);
    const part = await readMeta(`part-${id}`, {});
    const todo = all.filter((u) => part[u] !== g.files[u]);
    const total = all.length + g.pages.length;
    let done = all.length - todo.length;
    let lastSave = 0;
    let lastSend = 0;
    const tell = async (force) => {
      const now = Date.now();
      if (!force && now - lastSend < 250) return;
      lastSend = now;
      await broadcast({ type: "dl-progress", id, done, total });
    };
    await tell(true);
    const failed = await cacheAll(
      GAME(id),
      todo,
      async (_d, _t, url, ok) => {
        done++;
        if (ok) part[url] = g.files[url];
        if (Date.now() - lastSave > 2000) {
          lastSave = Date.now();
          await writeMeta(`part-${id}`, part);
        }
        await tell(false);
      },
      job,
    );
    await writeMeta(`part-${id}`, part);
    if (job.cancel) throw new Error("CANCEL");
    if (failed > Math.max(2, all.length * 0.02)) throw new Error(`${failed} ta fayl yuklanmadi. Internetni tekshirib, qayta bosing: qolgan joyidan davom etadi`);
    await cacheAll(SHELL, g.pages, async () => {
      done++;
      await tell(false);
    }, job);
    if (job.cancel) throw new Error("CANCEL");
    const downloaded = await readMeta("games", {});
    downloaded[id] = { files: g.files, bytes: g.bytes, at: Date.now() };
    await writeMeta("games", downloaded);
    const fresh = (await readMeta("new", [])).filter((x) => x !== id);
    await writeMeta("new", fresh);
    const mc = await caches.open(META);
    await mc.delete(`/__meta/part-${id}`);
    await setPending(id, false);
    await broadcast({ type: "dl-done", id });
  } catch (e) {
    const msg = String((e && e.message) || e);
    if (msg === "CANCEL") {
      await caches.delete(GAME(id));
      const mc = await caches.open(META);
      await mc.delete(`/__meta/part-${id}`);
      await setPending(id, false);
      await broadcast({ type: "dl-cancel", id });
    } else {
      // tayyor fayllar saqlanadi: qayta bosilsa davom etadi
      await setPending(id, false);
      await broadcast({ type: "dl-error", id, message: msg });
    }
  } finally {
    running.delete(id);
    await broadcast({ type: "status", ...(await status()) });
  }
}

async function cancel(id) {
  const job = running.get(id);
  if (job) job.cancel = true;
  else {
    // ishlamayotgan, lekin chala qolgan yuklama
    await caches.delete(GAME(id));
    const mc = await caches.open(META);
    await mc.delete(`/__meta/part-${id}`);
    await setPending(id, false);
    await broadcast({ type: "dl-cancel", id });
    await broadcast({ type: "status", ...(await status()) });
  }
}

async function remove(id) {
  await caches.delete(GAME(id));
  await (await caches.open(META)).delete(`/__meta/part-${id}`);
  const downloaded = await readMeta("games", {});
  delete downloaded[id];
  await writeMeta("games", downloaded);
  await broadcast({ type: "status", ...(await status()) });
}

async function status() {
  let sizes = {};
  let ready = false;
  try {
    const m = await getManifest();
    ready = true;
    for (const [id, g] of Object.entries(m.games)) sizes[id] = g.bytes;
  } catch {
    /* manifest yo'q */
  }
  const downloaded = await readMeta("games", {});
  const games = {};
  let lost = false;
  for (const [id, d] of Object.entries(downloaded)) {
    // brauzer keshni o'chirgan bo'lsa — o'yin yuklanmagan deb ko'rsatamiz (aks holda internetsiz ochilmay qoladi)
    if (!(await caches.has(GAME(id)))) {
      delete downloaded[id];
      lost = true;
      continue;
    }
    games[id] = { bytes: d.bytes, at: d.at };
  }
  if (lost) await writeMeta("games", downloaded);
  // chala qolgan yuklamalar: sahifa ochilganda o'zi davom ettiriladi
  const pending = (await readMeta("pending", [])).filter((id) => !games[id] && !running.has(id));
  return { version: V, ready, sizes, games, fresh: await readMeta("new", []), busy: [...running.keys()], pending };
}

self.addEventListener("message", (event) => {
  const msg = event.data || {};
  if (msg.type === "skip-waiting") self.skipWaiting();
  else if (msg.type === "download") event.waitUntil(download(msg.id));
  else if (msg.type === "remove") event.waitUntil(remove(msg.id));
  else if (msg.type === "cancel") event.waitUntil(cancel(msg.id));
  else if (msg.type === "status") event.waitUntil(status().then((s) => event.source && event.source.postMessage({ type: "status", ...s })));
  else if (msg.type === "seen-new") event.waitUntil(writeMeta("new", []));
});

/* ---------- so'rovlar ---------- */

async function fromCaches(request, ignoreSearch = false) {
  return caches.match(request, { ignoreSearch, ignoreVary: true });
}

async function networkFirstPage(request) {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    const r = await fetch(request, { signal: ctrl.signal });
    clearTimeout(t);
    if (r.ok && r.type === "basic") {
      const c = await caches.open(RUNTIME);
      c.put(request.url.split("?")[0], r.clone());
    }
    return r;
  } catch {
    const url = new URL(request.url);
    const hit = (await fromCaches(url.pathname)) || (await fromCaches(request, true));
    if (hit) return hit;
    const off = await fromCaches("/offline");
    return off || new Response("<h1>Internet yo'q</h1>", { status: 503, headers: { "content-type": "text/html; charset=utf-8" } });
  }
}

async function cacheFirst(request, store) {
  const hit = await fromCaches(request);
  if (hit) return hit;
  const r = await fetch(request);
  if (store && r.ok) {
    const c = await caches.open(RUNTIME);
    c.put(request, r.clone());
  }
  return r;
}

/** tarmoq so'rovi vaqt chegarasi bilan: internetsiz Wi-Fi/tochkada so'rov uzoq osilib qolmasin */
function fetchT(request, ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  return fetch(request, { signal: ctrl.signal }).finally(() => clearTimeout(t));
}

async function networkWithFallback(request) {
  try {
    return await fetchT(request, 5000);
  } catch {
    const hit = await fromCaches(request);
    if (hit) return hit;
    throw new Error("offline");
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(cacheFirst(req, true));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/sw.js" || url.pathname.startsWith("/_next/static/offline/")) return;

  // Next.js RSC so'rovlari: internet bo'lmasa xato qaytadi, Next o'zi sahifani to'liq yuklaydi
  if (req.headers.get("RSC") || url.searchParams.has("_rsc")) {
    event.respondWith(fetchT(req, 3500).catch(() => Response.error()));
    return;
  }
  if (req.mode === "navigate") {
    event.respondWith(networkFirstPage(req));
    return;
  }
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(req, true));
    return;
  }
  // o'yin fayllari: avval yuklangan nusxa (internetsiz ishlashi va tezligi uchun)
  if (url.pathname.startsWith("/arcade/") || url.pathname.startsWith("/party/") || url.pathname.startsWith("/covers/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/brand/")) {
    event.respondWith(cacheFirst(req, false));
    return;
  }
  event.respondWith(networkWithFallback(req));
});
