import { loadEvents, onRecorded, rebuild, saveEvents, saveStats, type StatEv } from "../core/stats";
import { account, connect, hasIdentity, net, netState } from "./net";
import { localChar, localName } from "../core/stats";

/**
 * Party statistikasini hisob bilan sinxronlash. Natijalar avval shu qurilmaga yoziladi (internetsiz ham),
 * keyin serverga yuboriladi; boshqa qurilmadagi natijalar olinib, statistika qayta quriladi.
 * Faqat shu brauzerda hisob (uid) bo'lsa ishlaydi: onlayn xonaga kirgan yoki profilda hisob yaratgan.
 */
let running: Promise<boolean> | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

export function syncStats(): Promise<boolean> {
  if (typeof window === "undefined" || !hasIdentity()) return Promise.resolve(false);
  if (running) return running;
  running = (async () => {
    try {
      if (!navigator.onLine) return false;
      const s = await connect({ quiet: true });
      if (!s) return false;
      // profildagi ism va personaj ham hisobga
      const nm = localName().trim();
      if (nm && netState().me?.name !== nm) void net.setName(nm);
      account.setChar(localChar());
      const st = loadEvents();
      const pend = new Set(st.pending);
      const out = st.events.filter((e) => pend.has(e.id));
      const r = await account.sync(out, st.have);
      if (!r.ok) return false;
      const got = (r.events as StatEv[]) ?? [];
      const fresh = loadEvents(); // so'rov paytida yangi natija yozilgan bo'lishi mumkin
      const known = new Set(fresh.events.map((e) => e.id));
      const add = got.filter((e) => e && !known.has(e.id));
      const sent = new Set(out.map((e) => e.id));
      fresh.pending = fresh.pending.filter((id) => !sent.has(id));
      fresh.have = Number(r.total) || 0;
      if (add.length) fresh.events.push(...add);
      saveEvents(fresh);
      if (add.length || r.full) saveStats(rebuild(fresh.events));
      return true;
    } catch {
      return false;
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Natija yozilgach bir necha soniyadan keyin yuborish; internet qaytganda ham. */
export function startStatSync() {
  if (typeof window === "undefined") return () => {};
  onRecorded(() => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void syncStats(), 3000);
  });
  const on = () => void syncStats();
  window.addEventListener("online", on);
  void syncStats();
  return () => window.removeEventListener("online", on);
}

/** Boshqa hisobga kirilganda: shu qurilmadagi hamma natija yangi hisobga yuboriladi. */
export function resetSyncState() {
  const st = loadEvents();
  st.pending = st.events.map((e) => e.id);
  st.have = 0;
  saveEvents(st);
}
