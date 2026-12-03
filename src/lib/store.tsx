"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { cancelDownload as pwaCancel, download, pwa, removeDownload as pwaRemove, type DlState, type PwaState } from "./pwa";

interface Store {
  favs: string[];
  recent: string[];
  downloads: Record<string, DlState>;
  /** PWA: offline, yangilanish, o'rnatish holati */
  pwa: PwaState;
  settings: { sound: boolean; big: boolean; still: boolean };
  toggleFav: (id: string) => void;
  pushRecent: (id: string) => void;
  startDownload: (id: string) => void;
  removeDownload: (id: string) => void;
  cancelDownload: (id: string) => void;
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
  const [favs, setFavs] = useState<string[]>(["2048", "hexgl"]);
  const [recent, setRecent] = useState<string[]>(["hexgl", "2048", "hextris", "clumsy-bird"]);
  // Offline yuklashlar service worker orqali (src/lib/pwa.ts, public/sw.js)
  const pwaState = useSyncExternalStore(pwa.subscribe, pwa.get, pwa.getServer);
  const downloads = pwaState.downloads;
  const [settings, setSettings] = useState({ sound: true, big: false, still: false });
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const loaded = useRef(false);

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

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((m) => (m === msg ? null : m)), 2600);
  }, []);
  useEffect(() => {
    if (pwaState.error) toast(`Yuklanmadi: ${pwaState.error.message}`);
  }, [pwaState.error, toast]);

  const startDownload = useCallback((id: string) => download(id), []);

  const value = useMemo<Store>(
    () => ({
      favs,
      recent,
      downloads,
      pwa: pwaState,
      settings,
      modal,
      toast,
      startDownload,
      openModal: setModal,
      toggleFav: (id) => setFavs((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id])),
      pushRecent: (id) => setRecent((r) => [id, ...r.filter((x) => x !== id)].slice(0, 8)),
      removeDownload: (id) => pwaRemove(id),
      cancelDownload: (id) => pwaCancel(id),
      setSetting: (k, v) => setSettings((s) => ({ ...s, [k]: v })),
      clearLocal: () => {
        setFavs([]);
        setRecent([]);
      },
    }),
    [favs, recent, downloads, pwaState, settings, modal, toast, startDownload],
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
