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
    } catch {
      clearTimeout(t);
    }
    if (a < 2) await new Promise((res) => setTimeout(res, 800 * (a + 1)));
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
      await markNewGames();
      await self.clients.claim();
    })(),
  );
});

async function markNewGames() {
  const m = await getManifest().catch(() => null);
  if (!m) return;
  const known = await readMeta("known", null);
  const ids = Object.keys(m.games);
  if (known) {
    const fresh = ids.filter((id) => !known.includes(id));
    await updateMeta("new", [], (previous) => [...new Set([...previous, ...fresh])]);
  }
  await writeMeta("known", ids);
}

/* ---------- yuklab olish ----------
 * Yuklab olish uzilsa (sahifa yangilansa, brauzer workerni to'xtatsa, internet uzilsa) — keyingi safar
 * qolgan joyidan davom etadi: tayyor fayllar "part-<id>" ro'yxatida, boshlangan yuklamalar "pending" da.
 */

/** @type {Map<string, { cancel: boolean }>} */
const running = new Map();

// Bir vaqtda yuklanayotgan o'yinlar umumiy ro'yxatdagi yozuvlarni yo'qotmasin.
let metadataUpdates = Promise.resolve();
function updateMeta(key, fallback, update) {
  const next = metadataUpdates.then(async () => writeMeta(key, update(await readMeta(key, fallback))));
  metadataUpdates = next.catch(() => {});
  return next;
}

function setPending(id, on) {
  return updateMeta("pending", [], (ids) => on ? [...new Set([...ids, id])] : ids.filter((x) => x !== id));
}

async function cachedURLs(name) {
  if (!(await caches.has(name))) return new Set();
  const cache = await caches.open(name);
  return new Set((await cache.keys()).map((request) => request.url));
}

const cached = (urls, path) => urls.has(new URL(path, self.location.origin).href);
const shellPaths = (m) => [...m.shell.files, ...m.shell.pages];

async function download(id) {
  if (running.has(id)) return;
  const job = { cancel: false };
  running.set(id, job);
  try {
    const m = await getManifest();
    const g = m.games[id];
    if (!g) throw new Error("O'yin topilmadi");
    await setPending(id, true);
    const saved = (await readMeta("games", {}))[id];
    const partKey = `part-${id}`;
    const part = { ...saved?.files, ...(await readMeta(partKey, {})) };
    const assets = await cachedURLs(GAME(id));
    const shell = await cachedURLs(SHELL);
    const all = Object.keys(g.files);
    const pages = [...shellPaths(m), ...g.pages];
    const todo = all.filter((url) => part[url] !== g.files[url] || !cached(assets, url));
    const missingPages = pages.filter((url) => !cached(shell, url));
    const total = all.length + pages.length;
    let done = total - todo.length - missingPages.length;
    let lastSend = 0;
    let lastSave = Date.now();
    const tell = async (force) => {
      const now = Date.now();
      if (!force && now - lastSend < 250) return;
      lastSend = now;
      await broadcast({ type: "dl-progress", id, done, total });
    };
    await tell(true);

    const assetFailures = await cacheAll(GAME(id), todo, async (_d, _t, url, ok) => {
      if (ok) {
        part[url] = g.files[url];
        done++;
        if (Date.now() - lastSave > 2000) {
          lastSave = Date.now();
          await writeMeta(partKey, part);
        }
      }
      await tell(false);
    }, job);
    await writeMeta(partKey, part);
    const shellFailures = await cacheAll(SHELL, missingPages, async (_d, _t, _url, ok) => {
      if (ok) done++;
      await tell(false);
    }, job);

    if (job.cancel) return;
    if (assetFailures || shellFailures) throw new Error("Yuklash tugamadi. Qayta urinib ko'ring.");

    const gameCache = await caches.open(GAME(id));
    await Promise.all(Object.keys(part).filter((url) => !(url in g.files)).map((url) => gameCache.delete(url)));
    await updateMeta("games", {}, (games) => ({ ...games, [id]: { version: V, files: g.files, bytes: g.bytes, at: Date.now() } }));
    await updateMeta("new", [], (ids) => ids.filter((x) => x !== id));
    await (await caches.open(META)).delete(`/__meta/${partKey}`);
    await setPending(id, false);
  } catch (e) {
    if (!job.cancel) await broadcast({ type: "dl-error", id, message: String(e?.message || e) });
  } finally {
    try {
      if (job.cancel) await removeSavedGame(id);
    } finally {
      running.delete(id);
      await broadcast({ type: "status", ...(await status()) });
    }
  }
}

async function removeSavedGame(id) {
  await caches.delete(GAME(id));
  await (await caches.open(META)).delete(`/__meta/part-${id}`);
  await updateMeta("games", {}, (games) => {
    delete games[id];
    return games;
  });
  await setPending(id, false);
}

async function remove(id) {
  const job = running.get(id);
  if (job) {
    job.cancel = true;
    return;
  }
  await removeSavedGame(id);
  await broadcast({ type: "status", ...(await status()) });
}

async function status() {
  const m = await getManifest().catch(() => null);
  const sizes = {};
  const games = {};
  const pending = new Set(await readMeta("pending", []));
  const downloaded = await readMeta("games", {});
  if (m) {
    for (const [id, g] of Object.entries(m.games)) sizes[id] = g.bytes;
    const shell = await cachedURLs(SHELL);
    const shellReady = shellPaths(m).every((url) => cached(shell, url));
    await Promise.all(Object.entries(downloaded).map(async ([id, d]) => {
      const g = m.games[id];
      if (!g || running.has(id)) return;
      if (shellReady && d.version === V && g.pages.every((url) => cached(shell, url))) {
        const assets = await cachedURLs(GAME(id));
        if (Object.keys(g.files).every((url) => d.files[url] === g.files[url] && cached(assets, url))) {
          games[id] = { bytes: d.bytes, at: d.at };
          return;
        }
      }
      pending.add(id);
    }));
  }
  const retry = [...pending].filter((id) => m?.games[id] && !games[id] && !running.has(id));
  return { version: V, ready: !!m, sizes, games, fresh: await readMeta("new", []), busy: [...running.keys()], pending: retry };
}

self.addEventListener("message", (event) => {
  const msg = event.data || {};
  if (msg.type === "skip-waiting") self.skipWaiting();
  else if (msg.type === "download") event.waitUntil(download(msg.id));
  else if (msg.type === "remove" || msg.type === "cancel") event.waitUntil(remove(msg.id));
  else if (msg.type === "status") event.waitUntil(status().then((s) => event.source && event.source.postMessage({ type: "status", ...s })));
  else if (msg.type === "seen-new") event.waitUntil(updateMeta("new", [], () => []));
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
  if (url.pathname === "/sw.js" || url.pathname.startsWith("/_next/static/offline/") || url.pathname.startsWith("/api/account")) return;

  // Next.js RSC so'rovlari: internet bo'lmasa xato qaytadi, Next o'zi sahifani to'liq yuklaydi
  if (req.headers.get("RSC") || url.searchParams.has("_rsc")) {
    event.respondWith(fetchT(req, 3500).catch(() => Response.error()));
    return;
  }
  if (url.pathname.startsWith("/arcade/")) {
    event.respondWith(cacheFirst(req, false));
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
  if (url.pathname.startsWith("/party/") || url.pathname.startsWith("/covers/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/brand/")) {
    event.respondWith(cacheFirst(req, false));
    return;
  }
  event.respondWith(networkWithFallback(req));
});
