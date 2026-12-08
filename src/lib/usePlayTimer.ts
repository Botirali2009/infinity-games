"use client";

import { useEffect } from "react";
import { track } from "./stats";

const PLAY_KEY = "ig_play";
export const PLAY_UPDATED = "ig:play-updated";
export type PlayTally = Record<string, { n: number; ms: number; at: number }>;

export function readPlay(): PlayTally {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(PLAY_KEY) ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value as PlayTally : {};
  } catch {
    return {};
  }
}

/** Count time only while a loaded game is visible. Checkpoints preserve long sessions. */
export function usePlayTimer(game: string, ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    let since = document.hidden ? null : performance.now();
    let pending = 0;
    let counted = false;
    const checkpoint = () => {
      if (since !== null) {
        const now = performance.now();
        pending += now - since;
        since = now;
      }
      if ((!counted && pending < 5000) || pending < 1) return;
      const ms = Math.round(pending);
      const tallies = readPlay();
      const tally = tallies[game] ?? { n: 0, ms: 0, at: 0 };
      tallies[game] = { n: tally.n + Number(!counted), ms: tally.ms + ms, at: Date.now() };
      pending = 0;
      counted = true;
      try {
        localStorage.setItem(PLAY_KEY, JSON.stringify(tallies));
        window.dispatchEvent(new Event(PLAY_UPDATED));
      } catch {
        /* storage is unavailable */
      }
      track({ t: "play", game, ms });
    };
    const visibility = () => {
      if (document.hidden) {
        checkpoint();
        since = null;
      } else if (since === null) {
        since = performance.now();
      }
    };
    const pause = () => {
      checkpoint();
      since = null;
    };
    const interval = window.setInterval(checkpoint, 30_000);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", pause);
    window.addEventListener("pageshow", visibility);
    return () => {
      checkpoint();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("pageshow", visibility);
    };
  }, [game, ready]);
}
