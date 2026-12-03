/**
 * Inson o'yinchilar ismi. Oddiy o'yinda bo'sh — "P1", "P2" ko'rinadi;
 * onlayn xonada o'yinchilar o'z ismi bilan ko'rinadi (online/start.ts to'ldiradi).
 */
export const playerNames: string[] = [];

export function setPlayerNames(names: string[]) {
  playerNames.length = 0;
  names.forEach((n) => playerNames.push(n.trim().slice(0, 10).toUpperCase()));
}

/** Inson o'yinchining yorlig'i: ism yoki P1..P4 */
export const humanTag = (n: number) => playerNames[n - 1] || `P${n}`;

/** Oddiy (onlayn bo'lmagan) o'yinda P1 — shu qurilma egasi: profildagi ism ko'rinadi. */
export function setLocalNames() {
  let n = "";
  try {
    n = localStorage.getItem("ig_name") ?? "";
  } catch {
    /* xotira yopiq */
  }
  setPlayerNames(n.trim() ? [n] : []);
}
