"use client";

/**
 * PWA holati: service worker ro'yxati, offline yuklashlar, yangilanish va ilovani o'rnatish.
 * React bilan useSyncExternalStore orqali ulanadi (store.tsx).
 */

export type DlState = { s: "dl" | "done"; p: number; updating?: boolean };

export interface PwaState {
  /** service worker ishlayapti va offline manifest bor */
  ready: boolean;
  downloads: Record<string, DlState>;
  /** haqiqiy hajm (bayt), build vaqtida hisoblangan */
  sizes: Record<string, number>;
  /** oxirgi yangilanishda qo'shilgan o'yinlar */
  fresh: string[];
  /** yangi versiya o'rnatildi, faollashtirishni kutyapti */
  update: boolean;
  /** brauzer "o'rnatish" oynasini taklif qila oladi */
  canInstall: boolean;
  /** ilova sifatida ochilgan (bosh ekrandan) */
  standalone: boolean;
  online: boolean;
  error: { id: string; message: string } | null;
}

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let state: PwaState = {
  ready: false,
  downloads: {},
  sizes: {},
  fresh: [],
  update: false,
  canInstall: false,
  standalone: false,
  online: true,
  error: null,
};
const SERVER_STATE = state;
const listeners = new Set<() => void>();
let started = false;
let installEvent: InstallEvent | null = null;
let reg: ServiceWorkerRegistration | null = null;

function set(patch: Partial<PwaState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export const pwa = {
  subscribe(l: () => void) {
    listeners.add(l);
    start();
    return () => listeners.delete(l);
  },
  get: () => state,
  getServer: () => SERVER_STATE,
};

function post(msg: unknown) {
  const sw = navigator.serviceWorker?.controller ?? reg?.active;
  sw?.postMessage(msg);
}

interface StatusMsg {
  type: "status";
  ready: boolean;
  sizes: Record<string, number>;
  games: Record<string, { bytes: number; at: number }>;
  fresh: string[];
  busy: string[];
  pending?: string[];
}

/** shu sahifada avtomatik davom ettirilgan yuklamalar (cheksiz takrorlanmasin) */
const resumed = new Set<string>();

function onMessage(e: MessageEvent) {
  const m = e.data as { type: string; id?: string; done?: number; total?: number; updating?: boolean; message?: string };
  if (!m || typeof m !== "object") return;
  if (m.type === "status") {
    const s = m as unknown as StatusMsg;
    const downloads: Record<string, DlState> = {};
    for (const id of Object.keys(s.games)) downloads[id] = { s: "done", p: 100 };
    if (Object.keys(s.games).length) keepStorage();
    for (const id of s.busy) downloads[id] = state.downloads[id]?.s === "dl" ? state.downloads[id] : { s: "dl", p: 0 };
    // chala qolgan yuklama (sahifa yangilangan yoki brauzer to'xtatgan): qolgan joyidan davom etadi
    for (const id of s.pending ?? []) {
      if (resumed.has(id) || !navigator.onLine) continue;
      resumed.add(id);
      downloads[id] = state.downloads[id]?.s === "dl" ? state.downloads[id] : { s: "dl", p: 0 };
      post({ type: "download", id });
    }
    set({ ready: s.ready, sizes: s.sizes, fresh: s.fresh, downloads });
  } else if (m.type === "dl-progress" && m.id) {
    const p = m.total ? Math.round(((m.done ?? 0) / m.total) * 100) : 0;
    if (m.updating) {
      const cur = state.downloads[m.id];
      set({ downloads: { ...state.downloads, [m.id]: { s: cur?.s ?? "done", p: cur?.p ?? 100, updating: (m.done ?? 0) < (m.total ?? 0) } } });
    } else set({ downloads: { ...state.downloads, [m.id]: { s: "dl", p: Math.min(99, p) } } });
  } else if (m.type === "dl-done" && m.id) {
    set({ downloads: { ...state.downloads, [m.id]: { s: "done", p: 100 } }, fresh: state.fresh.filter((x) => x !== m.id) });
  } else if (m.type === "dl-cancel" && m.id) {
    const d = { ...state.downloads };
    delete d[m.id];
    set({ downloads: d });
  } else if (m.type === "dl-error" && m.id) {
    const d = { ...state.downloads };
    delete d[m.id];
    set({ downloads: d, error: { id: m.id, message: m.message ?? "xato" } });
  }
}

function watchWaiting(r: ServiceWorkerRegistration) {
  // sahifa allaqachon boshqarilayotgan bo'lsa, kutayotgan worker = yangilanish
  if (r.waiting && navigator.serviceWorker.controller) set({ update: true });
  r.addEventListener("updatefound", () => {
    const w = r.installing;
    w?.addEventListener("statechange", () => {
      if (w.state === "installed" && navigator.serviceWorker.controller) set({ update: true });
    });
  });
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  set({ standalone, online: navigator.onLine });
  window.addEventListener("online", () => set({ online: true }));
  window.addEventListener("offline", () => set({ online: false }));
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installEvent = e as InstallEvent;
    set({ canInstall: true });
  });
  window.addEventListener("appinstalled", () => {
    installEvent = null;
    set({ canInstall: false, standalone: true });
  });

  // sayt yangilangan paytda eski sahifa yangi chunkni topa olmasa — bir marta qayta yuklaymiz
  const chunkFail = (msg: string) => {
    if (!/ChunkLoadError|Loading chunk|dynamically imported module/i.test(msg)) return;
    try {
      if (sessionStorage.getItem("ig_reloaded")) return;
      sessionStorage.setItem("ig_reloaded", "1");
    } catch {
      return;
    }
    window.location.reload();
  };
  window.addEventListener("error", (e) => chunkFail(`${e.message} ${(e.error as Error | undefined)?.name ?? ""}`));
  window.addEventListener("unhandledrejection", (e) => chunkFail(String((e.reason as Error | undefined)?.name ?? "") + " " + String((e.reason as Error | undefined)?.message ?? e.reason)));
  // muvaffaqiyatli yuklangach bayroqni tozalaymiz (keyingi yangilanishda yana ishlasin)
  window.setTimeout(() => {
    try {
      sessionStorage.removeItem("ig_reloaded");
    } catch {
      /* e'tiborsiz */
    }
  }, 10000);

  if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
  const v = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";
  navigator.serviceWorker.addEventListener("message", onMessage);
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // yangi versiya faollashdi: sahifani yangilab, yangi fayllarga o'tamiz
    if (state.update && !reloading) {
      reloading = true;
      window.location.reload();
    } else post({ type: "status" });
  });
  navigator.serviceWorker
    .register(`/sw.js?v=${encodeURIComponent(v)}`, { scope: "/" })
    .then((r) => {
      reg = r;
      watchWaiting(r);
      post({ type: "status" });
      navigator.serviceWorker.ready.then(() => post({ type: "status" }));
      // vaqti-vaqti bilan yangilanishni tekshiradi
      const check = () => r.update().catch(() => {});
      setInterval(check, 30 * 60 * 1000);
      document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && check());
    })
    .catch(() => {});
}

/**
 * Brauzer joy kam bo'lganda saytning keshini o'zi o'chirib yuborishi mumkin (shunda yuklab olingan o'yin
 * yana "Yuklab olish" bo'lib qoladi). Doimiy saqlashni so'raymiz — o'rnatilgan ilovada odatda darhol beriladi.
 */
function keepStorage() {
  void navigator.storage?.persist?.().catch(() => false);
}

export function download(id: string) {
  if (!navigator.serviceWorker?.controller && !reg?.active) {
    set({ error: { id, message: "Offline rejim hali tayyor emas. Sahifani yangilab, qayta urinib ko'ring." } });
    return;
  }
  set({ downloads: { ...state.downloads, [id]: { s: "dl", p: 0 } }, error: null });
  keepStorage();
  post({ type: "download", id });
}

/** Yuklab olishni to'xtatish: yuklangan qismi ham o'chiriladi. */
export function cancelDownload(id: string) {
  const d = { ...state.downloads };
  delete d[id];
  set({ downloads: d });
  post({ type: "cancel", id });
}

export function removeDownload(id: string) {
  const d = { ...state.downloads };
  delete d[id];
  set({ downloads: d });
  post({ type: "remove", id });
}

export function applyUpdate() {
  const w = reg?.waiting;
  if (w) w.postMessage({ type: "skip-waiting" });
  else window.location.reload();
}

export async function install() {
  if (!installEvent) return false;
  await installEvent.prompt();
  const { outcome } = await installEvent.userChoice;
  installEvent = null;
  set({ canInstall: false });
  return outcome === "accepted";
}

export function seenFresh() {
  set({ fresh: [] });
  post({ type: "seen-new" });
}

export const isIOS = () => typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);

export const fmtSize = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
