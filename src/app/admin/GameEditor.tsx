"use client";

import { useEffect, useState } from "react";
import { CATEGORIES, MODES, type Device, type License, type Mode } from "@/lib/games";
import { useStore } from "@/lib/store";
import { Icon } from "@/components/ui";
import { useAdmin, type AdminGame } from "./AdminStore";

// Oyna boshqa sahifalardan "ig:edit-game" hodisasi orqali ochiladi.
export const openEditor = (id: string | null) => window.dispatchEvent(new CustomEvent("ig:edit-game", { detail: id }));

export default function GameEditor() {
  const { games, setGames } = useAdmin();
  const { toast } = useStore();
  const [open, setOpen] = useState(false);
  const [id, setId] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  useEffect(() => {
    const h = (e: Event) => {
      setId((e as CustomEvent<string | null>).detail);
      setFileName(null);
      setOpen(true);
    };
    window.addEventListener("ig:edit-game", h);
    return () => window.removeEventListener("ig:edit-game", h);
  }, []);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);

  if (!open) return null;
  const cur = id ? games.find((g) => g.id === id) : undefined;

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const modes = f.getAll("modes") as Mode[];
    const devices = f.getAll("devices") as Device[];
    const lic = f.get("lic") as License;
    const patch = {
      title: String(f.get("title") || "Nomsiz").trim(),
      genre: String(f.get("genre")),
      modes: modes.length ? modes : (["1P"] as Mode[]),
      devices: devices.length ? devices : (["Desktop"] as Device[]),
      offline: f.get("offline") === "on",
      lic,
    };
    if (cur) {
      setGames((gs) => gs.map((g) => (g.id === cur.id ? { ...g, ...patch, hidden: lic === "r" ? true : g.hidden, hasCode: g.hasCode || !!fileName } : g)));
    } else {
      const ng: AdminGame = {
        ...patch, id: `new-${Date.now()}`, author: "INFINITY GAMES", source: "Source kod", licType: "O'zimizniki",
        perms: { host: true, mod: true, off: true, mon: true }, reviewed: "2026-11-30", reviewer: "Botirali", hidden: lic === "r", hasCode: !!fileName,
      };
      setGames((gs) => [ng, ...gs]);
    }
    setOpen(false);
    toast("Saqlandi (demo)");
  };

  const d = cur ?? { title: "", genre: CATEGORIES[0].name, modes: ["2P Local"], devices: ["Desktop", "Mobile"], offline: false, lic: "g", hasCode: false };
  return (
    <div className="mod-b" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div className="mod" role="dialog" aria-modal="true">
        <div className="eyebrow">Admin</div>
        <h2>{cur ? "Tahrirlash" : "Yangi o'yin"}</h2>
        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="f"><label htmlFor="ft">Nomi</label><input id="ft" name="title" className="inp" required defaultValue={d.title} /></div>
          <div className="f"><label htmlFor="fg">Janr</label><select id="fg" name="genre" defaultValue={d.genre}>{CATEGORIES.map((c) => <option key={c.name}>{c.name}</option>)}</select></div>
          <div className="f"><span className="lb">Rejimlar</span><div className="cks">{MODES.map((m) => <label key={m} className="ck"><input type="checkbox" name="modes" value={m} defaultChecked={(d.modes as string[]).includes(m)} />{m}</label>)}</div></div>
          <div className="f"><span className="lb">Qurilmalar</span><div className="cks">
            {(["Desktop", "Mobile"] as const).map((x) => <label key={x} className="ck"><input type="checkbox" name="devices" value={x} defaultChecked={(d.devices as string[]).includes(x)} />{x}</label>)}
            <label className="ck"><input type="checkbox" name="offline" defaultChecked={d.offline} />Offline Ready</label>
          </div></div>
          <div className="f">
            <span className="lb">O&apos;yin fayllari</span>
            <label className="drop" htmlFor="fz">
              <Icon name="code" /><br />
              <b style={{ color: "#fff" }}>{fileName ?? (d.hasCode ? "Kod ulangan" : "index.html yoki .zip tanlang")}</b><br />
              <span style={{ fontSize: 12 }}>Hozircha fayl serverga yuklanmaydi (backend Phase 7). Kodni public/arcade/&lt;id&gt;/ ga qo&apos;ying.</span>
              <input id="fz" type="file" accept=".html,.zip" onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)} />
            </label>
          </div>
          <div className="f"><label htmlFor="fl">Litsenziya</label><select id="fl" name="lic" defaultValue={d.lic}><option value="g">Green</option><option value="y">Yellow</option><option value="r">Red</option></select></div>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn" onClick={() => setOpen(false)}>Bekor qilish</button>
            <button className="btn pri" type="submit">Saqlash</button>
          </div>
        </form>
      </div>
    </div>
  );
}
