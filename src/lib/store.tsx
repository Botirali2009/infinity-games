"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

type DlState = { s: "dl" | "done"; p: number };

interface Store {
  favs: string[];
  recent: string[];
  downloads: Record<string, DlState>;
  settings: { sound: boolean; big: boolean; still: boolean };
  toggleFav: (id: string) => void;
  pushRecent: (id: string) => void;
  startDownload: (id: string) => void;
  removeDownload: (id: string) => void;
  setSetting: (k: keyof Store["settings"], v: boolean) => void;
  clearLocal: () => void;
  toast: (msg: string) => void;
  modal: ModalState;
  openModal: (m: ModalState) => void;
}

export type ModalState =
  | null
  | { type: "room"; gameId?: string }
  | { type: "join" }
  | { type: "report"; gameId: string };

const Ctx = createContext<Store | null>(null);

const read = <T,>(k: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* storage mavjud emas */
  }
};

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [favs, setFavs] = useState<string[]>(["pong-duel", "orbit-drift"]);
  const [recent, setRecent] = useState<string[]>(["orbit-drift", "block-stack", "pong-duel", "tank-arena"]);
  // Demo: offline yuklash hali ulanmagan, holatlar soxta.
  const [downloads, setDownloads] = useState<Record<string, DlState>>({
    "orbit-drift": { s: "done", p: 100 },
    "pong-duel": { s: "done", p: 100 },
  });
  const [settings, setSettings] = useState({ sound: true, big: false, still: false });
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const loaded = useRef(false);
  const timers = useRef<Record<string, ReturnType<typeof setInterval>>>({});

  useEffect(() => {
    setFavs((f) => read("ig_favs", f));
    setRecent((r) => read("ig_recent", r));
    setSettings((s) => read("ig_settings", s));
    loaded.current = true;
  }, []);
  useEffect(() => { if (loaded.current) write("ig_favs", favs); }, [favs]);
  useEffect(() => { if (loaded.current) write("ig_recent", recent); }, [recent]);
  useEffect(() => {
    if (loaded.current) write("ig_settings", settings);
    document.body.classList.toggle("big", settings.big);
    document.body.classList.toggle("still", settings.still);
  }, [settings]);
  useEffect(() => {
    const t = timers.current;
    return () => Object.values(t).forEach(clearInterval);
  }, []);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((m) => (m === msg ? null : m)), 2600);
  }, []);

  const startDownload = useCallback((id: string) => {
    setDownloads((d) => (d[id] ? d : { ...d, [id]: { s: "dl", p: 0 } }));
    if (timers.current[id]) return;
    timers.current[id] = setInterval(() => {
      setDownloads((d) => {
        const cur = d[id];
        if (!cur || cur.s !== "dl") {
          clearInterval(timers.current[id]);
          delete timers.current[id];
          return d;
        }
        const p = Math.min(100, cur.p + 8);
        if (p >= 100) {
          clearInterval(timers.current[id]);
          delete timers.current[id];
        }
        return { ...d, [id]: { s: p >= 100 ? "done" : "dl", p } };
      });
    }, 350);
  }, []);

  const value = useMemo<Store>(
    () => ({
      favs,
      recent,
      downloads,
      settings,
      modal,
      toast,
      startDownload,
      openModal: setModal,
      toggleFav: (id) => setFavs((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id])),
      pushRecent: (id) => setRecent((r) => [id, ...r.filter((x) => x !== id)].slice(0, 8)),
      removeDownload: (id) =>
        setDownloads((d) => {
          const n = { ...d };
          delete n[id];
          return n;
        }),
      setSetting: (k, v) => setSettings((s) => ({ ...s, [k]: v })),
      clearLocal: () => {
        setFavs([]);
        setRecent([]);
      },
    }),
    [favs, recent, downloads, settings, modal, toast, startDownload],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      {toastMsg && (
        <div className="toast" role="status">
          {toastMsg}
        </div>
      )}
    </Ctx.Provider>
  );
}

export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore StoreProvider ichida ishlatilishi kerak");
  return s;
};
