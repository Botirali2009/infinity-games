/**
 * O'z serverimizga statistika yuborish (keyingi "Statistika" sahifasi uchun ma'lumot yig'iladi).
 * Uchinchi tomon xizmati yo'q: faqat /api/stats ga, qurilmaning tasodifiy ID si bilan.
 */
const DID = "ig_did";

export function deviceId(): string {
  try {
    let id = localStorage.getItem(DID);
    if (!id) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 16);
      localStorage.setItem(DID, id);
    }
    return id;
  } catch {
    return "anon";
  }
}

export type StatEvent =
  | { t: "play"; game: string; ms: number }
  | {
      t: "party";
      game: string;
      mode: "solo" | "local" | "online";
      difficulty: string;
      tour: boolean;
      ms: number;
      /** o'rin tartibida: personaj, inson raqami (0 — bot), onlayn ism */
      rows: { c: string; h: number; n?: string }[];
    };

const QUEUE = "ig_stats_q";
let flushBound = false;

function send(body: string) {
  if (!navigator.onLine) return false;
  try {
    const blob = new Blob([body], { type: "application/json" });
    if (navigator.sendBeacon?.("/api/stats", blob)) return true;
    fetch("/api/stats", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } }).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

/** Internetsiz paytda yozilganlar navbatda turadi, internet qaytganda yuboriladi. */
function flush() {
  try {
    const q = JSON.parse(localStorage.getItem(QUEUE) ?? "[]") as string[];
    if (!q.length || !navigator.onLine) return;
    localStorage.removeItem(QUEUE);
    const rest = q.filter((b) => !send(b));
    if (rest.length) localStorage.setItem(QUEUE, JSON.stringify(rest.slice(-200)));
  } catch {
    /* */
  }
}

export function track(ev: StatEvent) {
  if (typeof window === "undefined") return;
  if (!flushBound) {
    flushBound = true;
    window.addEventListener("online", flush);
  }
  try {
    const body = JSON.stringify({ ...ev, d: deviceId(), v: process.env.NEXT_PUBLIC_BUILD_ID ?? "" });
    if (body.length > 4000) return;
    flush();
    if (!send(body)) {
      const q = JSON.parse(localStorage.getItem(QUEUE) ?? "[]") as string[];
      q.push(body);
      localStorage.setItem(QUEUE, JSON.stringify(q.slice(-200)));
    }
  } catch {
    /* statistika ixtiyoriy: xato o'yinni to'xtatmaydi */
  }
}
