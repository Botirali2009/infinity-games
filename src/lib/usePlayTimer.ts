"use client";

import { useEffect } from "react";
import { track } from "./stats";

/** O'yin sahifasida qancha vaqt bo'linganini statistikaga yuboradi (5 soniyadan kam bo'lsa — yubormaydi). */
export function usePlayTimer(game: string) {
  useEffect(() => {
    let start = performance.now();
    let hiddenAt = 0;
    let sent = false;
    const flush = () => {
      if (sent) return;
      const ms = (hiddenAt || performance.now()) - start;
      if (ms >= 5000) {
        sent = true;
        track({ t: "play", game, ms: Math.round(ms) });
      }
    };
    // fonga o'tgan vaqt hisoblanmaydi; uzoq fonda qolsa — shu yerda yakunlanadi
    const vis = () => {
      if (document.hidden) {
        hiddenAt = performance.now();
        flush();
      } else if (sent) {
        sent = false;
        hiddenAt = 0;
        start = performance.now();
      } else hiddenAt = 0;
    };
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [game]);
}
