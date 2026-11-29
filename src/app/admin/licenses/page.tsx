"use client";

import { useState } from "react";
import { LicPill, PageHeader } from "@/components/ui";
import type { License } from "@/lib/games";
import { useStore } from "@/lib/store";
import { useAdmin } from "../AdminStore";

const Perm = ({ v }: { v: boolean }) => (v ? <span className="pill g">Ha</span> : <span className="pill n">Tasdiqlanmagan</span>);

export default function Licenses() {
  const { games, setGames } = useAdmin();
  const { toast } = useStore();
  const [f, setF] = useState<"all" | License>("all");
  const [sel, setSel] = useState("pong-duel");
  const list = games.filter((a) => f === "all" || a.lic === f);
  const a = games.find((x) => x.id === sel) ?? list[0];
  const count = (k: "all" | License) => (k === "all" ? games.length : games.filter((x) => x.lic === k).length);

  const set = (lic: License) => {
    if (!a) return;
    setGames((gs) => gs.map((g) => (g.id === a.id ? { ...g, lic, hidden: lic === "r" ? true : g.hidden, reviewed: "2026-11-30", reviewer: "Botirali" } : g)));
    toast("Holat yangilandi");
  };

  return (
    <>
      <PageHeader eyebrow="Admin" title="Litsenziya" desc={'"Bepul o\'ynash" qayta tarqatish huquqini bildirmaydi. Har bir o\'yin uchun ruxsat qayd etiladi.'} />
      <div className="chips">
        {([["all", "Hammasi"], ["g", "Green"], ["y", "Yellow"], ["r", "Red"]] as const).map(([k, t]) => (
          <button key={k} className={`chp ${f === k ? "on" : ""}`} onClick={() => setF(k)}>{t} <span className="n">{count(k)}</span></button>
        ))}
      </div>
      <div className="two">
        <div className="tw">
          <table style={{ minWidth: 480 }}>
            <thead><tr><th>O&apos;yin</th><th>Manba</th><th>Holat</th></tr></thead>
            <tbody>
              {list.map((x) => (
                <tr key={x.id} className={a?.id === x.id ? "sel" : ""} onClick={() => setSel(x.id)} style={{ cursor: "pointer" }}>
                  <td><b>{x.title}</b></td><td className="muted">{x.source}</td><td><LicPill l={x.lic} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {a && (
          <div className="box">
            <h3>{a.title}</h3>
            <div style={{ marginBottom: 16 }}><LicPill l={a.lic} /></div>
            <dl className="kv">
              <dt>Muallif</dt><dd>{a.author}</dd>
              <dt>Manba</dt><dd>{a.source}</dd>
              <dt>Litsenziya</dt><dd>{a.licType}</dd>
              <dt>Hosting</dt><dd><Perm v={a.perms.host} /></dd>
              <dt>O&apos;zgartirish</dt><dd><Perm v={a.perms.mod} /></dd>
              <dt>Offline tarqatish</dt><dd><Perm v={a.perms.off} /></dd>
              <dt>Monetizatsiya</dt><dd><Perm v={a.perms.mon} /></dd>
              <dt>Tekshirildi</dt><dd>{a.reviewed} · {a.reviewer}</dd>
            </dl>
            <div className="row" style={{ marginTop: 20 }}>
              <button className="btn sm" onClick={() => set("g")}>Green</button>
              <button className="btn sm" onClick={() => set("y")}>Yellow</button>
              <button className="btn sm dang" onClick={() => set("r")}>Red</button>
            </div>
            <p className="muted" style={{ fontSize: 12, marginTop: 12 }}>Red holatidagi o&apos;yin avtomatik yashiriladi.</p>
          </div>
        )}
      </div>
    </>
  );
}
