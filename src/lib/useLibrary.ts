"use client";

import { useEffect, useState } from "react";
import { PLAY_UPDATED, readPlay, type PlayTally } from "./usePlayTimer";

export function usePlayLibrary(sync: boolean) {
  const [play, setPlay] = useState<PlayTally>({});
  const [synced, setSynced] = useState(false);
  useEffect(() => {
    let controller: AbortController | undefined;
    const refresh = async () => {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      const local = readPlay();
      setPlay(local);
      setSynced(false);
      if (!sync || !navigator.onLine) return;
      try {
        let device = localStorage.getItem("ig_account_device");
        if (!device) {
          device = crypto.randomUUID();
          localStorage.setItem("ig_account_device", device);
        }
        const response = await fetch("/api/account/library", {
          method: "PUT", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ device, play: local }), signal: request.signal, keepalive: true,
        });
        if (response.ok && !request.signal.aborted) {
          const data = await response.json() as { play: PlayTally };
          if (!request.signal.aborted) {
            setPlay(data.play);
            setSynced(true);
          }
        }
      } catch {
        /* Offline profiles still display the device totals. */
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === "ig_play") void refresh();
    };
    void refresh();
    window.addEventListener(PLAY_UPDATED, refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("storage", onStorage);
    return () => {
      controller?.abort();
      window.removeEventListener(PLAY_UPDATED, refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("storage", onStorage);
    };
  }, [sync]);
  return { play, synced };
}

export function formatPlayTime(ms: number) {
  const minutes = Math.floor(ms / 60_000);
  if (!minutes) return `${Math.floor(ms / 1000)} soniya`;
  return minutes >= 60 ? `${Math.floor(minutes / 60)} soat ${minutes % 60} daqiqa` : `${minutes} daqiqa`;
}
