"use client";

import { useState } from "react";
import { Empty, Icon, LicPill, PageHeader, Thumb } from "@/components/ui";
import { getGame } from "@/lib/games";
import { useStore } from "@/lib/store";
import { useAdmin, type AdminGame } from "../AdminStore";
import { openEditor } from "../GameEditor";

const status = (a: AdminGame) =>
  a.hidden ? <span className="pill r">Yashirilgan</span> : a.hasCode ? <span className="pill g">Kod ulangan</span> : <span className="pill y">Kod kutilmoqda</span>;

export default function AdminGames() {
  const { games, setGames } = useAdmin();
  const { toast } = useStore();
  const [q, setQ] = useState("");
  const [st, setSt] = useState("");
  const [del, setDel] = useState<AdminGame | null>(null);

  const list = games.filter(
    (a) =>
      (!q || `${a.title} ${a.author}`.toLowerCase().includes(q.toLowerCase())) &&
      (!st || (st === "hidden" ? a.hidden : st === "code" ? a.hasCode && !a.hidden : !a.hasCode && !a.hidden)),
  );

  return (
    <>
      <PageHeader eyebrow="Admin" title="O'yinlar" desc="Metadata, rejimlar va o'yin fayllari. O'zgarishlar faqat shu sessiyada.">
        <button className="btn pri" onClick={() => openEditor(null)}><Icon name="plus" /> Yangi o&apos;yin</button>
      </PageHeader>
      <div className="row">
        <div className="sbox" style={{ flex: 1, maxWidth: 380 }}>
          <Icon name="search" />
          <input type="search" placeholder="Nom yoki muallif" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Qidiruv" />
        </div>
        <select value={st} onChange={(e) => setSt(e.target.value)} style={{ width: "auto", minWidth: 180 }} aria-label="Holat">
          <option value="">Barcha holatlar</option>
          <option value="wait">Kod kutilmoqda</option>
          <option value="code">Kod ulangan</option>
          <option value="hidden">Yashirilgan</option>
        </select>
      </div>
      <div className="tw">
        <table>
          <thead><tr><th>O&apos;yin</th><th>Janr</th><th>Rejimlar</th><th>Litsenziya</th><th>Holat</th><th /></tr></thead>
          <tbody>
            {list.length ? (
              list.map((a) => {
                const g = getGame(a.id);
                return (
                  <tr key={a.id}>
                    <td><div className="gcell">{g ? <Thumb game={g} /> : <div className="th" style={{ background: "var(--surface2)" }} />}<div><b>{a.title}</b><div className="muted" style={{ fontSize: 12 }}>{a.author}</div></div></div></td>
                    <td>{a.genre}</td>
                    <td><div className="bds">{a.modes.map((m) => <span key={m} className="bd">{m}</span>)}</div></td>
                    <td><LicPill l={a.lic} /></td>
                    <td>{status(a)}</td>
                    <td>
                      <div className="acts">
                        <button className="ic-btn" onClick={() => openEditor(a.id)} aria-label="Tahrirlash"><Icon name="edit" /></button>
                        <button className="ic-btn" onClick={() => setDel(a)} aria-label="O'chirish"><Icon name="trash" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr><td colSpan={6}><Empty title="O'yin topilmadi" /></td></tr>
            )}
          </tbody>
        </table>
      </div>
      {del && (
        <div className="mod-b" onClick={(e) => e.target === e.currentTarget && setDel(null)}>
          <div className="mod" role="dialog" aria-modal="true">
            <h2>O&apos;chirish</h2>
            <p>&quot;{del.title}&quot; katalogdan o&apos;chiriladi (faqat shu sessiyada).</p>
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button className="btn" onClick={() => setDel(null)}>Bekor qilish</button>
              <button className="btn" style={{ background: "var(--bad)", border: 0, color: "#fff" }} onClick={() => { setGames((gs) => gs.filter((x) => x.id !== del.id)); setDel(null); toast("O'chirildi (demo)"); }}>O&apos;chirish</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
