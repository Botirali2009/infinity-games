"use client";

import { useEffect } from "react";
import { track } from "./stats";

const PLAY_KEY = "ig_play";
export type PlayTally = Record<string, { n: number; ms: number; at: number }>;

/** Profil statistikasi uchun: qaysi o'yin necha marta va qancha vaqt o'ynalgani (shu qurilmada) */
export function readPlay(): PlayTally {
  try {
    return JSON.parse(localStorage.getItem(PLAY_KEY) ?? "{}") as PlayTally;
  } catch {
    return {};
  }
}

function addLocalPlay(game: string, ms: number) {
  const t = readPlay();
  const g = (t[game] ??= { n: 0, ms: 0, at: 0 });
  g.n++;
  g.ms += Math.round(ms);
  g.at = Date.now();
  try {
    localStorage.setItem(PLAY_KEY, JSON.stringify(t));
  } catch {
    /* */
  }
}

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
        addLocalPlay(game, ms);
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
