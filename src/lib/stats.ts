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

export function track(ev: StatEvent) {
  if (typeof window === "undefined") return;
  try {
    const body = JSON.stringify({ ...ev, d: deviceId(), v: process.env.NEXT_PUBLIC_BUILD_ID ?? "" });
    if (body.length > 4000) return;
    const blob = new Blob([body], { type: "application/json" });
    if (!navigator.sendBeacon?.("/api/stats", blob)) fetch("/api/stats", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } }).catch(() => {});
  } catch {
    /* statistika ixtiyoriy: xato o'yinni to'xtatmaydi */
  }
}
