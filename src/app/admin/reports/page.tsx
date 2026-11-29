"use client";

import { useState } from "react";
import { Empty, PageHeader } from "@/components/ui";
import { getGame } from "@/lib/games";
import { useAdmin } from "../AdminStore";

export default function Reports() {
  const { reports, setReports } = useAdmin();
  const [tab, setTab] = useState("rep");
  return (
    <>
      <PageHeader eyebrow="Admin" title="Shikoyatlar" />
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "rep"} className={`tab ${tab === "rep" ? "on" : ""}`} onClick={() => setTab("rep")}>Shikoyatlar</button>
        <button role="tab" aria-selected={tab === "usr"} className={`tab ${tab === "usr" ? "on" : ""}`} onClick={() => setTab("usr")}>Foydalanuvchilar</button>
      </div>
      {tab === "rep" ? (
        <div className="tw">
          <table>
            <thead><tr><th>O&apos;yin</th><th>Tur</th><th>Matn</th><th>Sana</th><th>Holat</th><th /></tr></thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.id}>
                  <td><b>{getGame(r.gameId)?.title ?? r.gameId}</b></td>
                  <td>{r.type}</td>
                  <td style={{ minWidth: 240 }}>{r.text}</td>
                  <td className="muted">{r.date}</td>
                  <td>{r.open ? <span className="pill y">Ochiq</span> : <span className="pill g">Hal qilindi</span>}</td>
                  <td>{r.open && <button className="btn sm" onClick={() => setReports((rs) => rs.map((x) => (x.id === r.id ? { ...x, open: false } : x)))}>Hal qilindi</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="Foydalanuvchilar keyinroq">Moderatsiya va audit jurnali backend bosqichida.</Empty>
      )}
    </>
  );
}
