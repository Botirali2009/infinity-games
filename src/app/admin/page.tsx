"use client";

import { Icon, LicPill, PageHeader, Thumb } from "@/components/ui";
import { getGame } from "@/lib/games";
import { useAdmin } from "./AdminStore";
import { openEditor } from "./GameEditor";

const VALS = [220, 310, 285, 402, 380, 515, 468];
const DAYS = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];
const MAX = 600;
const SYS: [string, "ok" | "wait" | "no"][] = [
  ["Frontend", "ok"], ["O'yin kodlari", "wait"], ["Backend", "no"], ["Akkaunt", "no"], ["Yuklab olish", "no"], ["Multiplayer server", "no"], ["Reklama SDK", "no"],
];

export default function Dashboard() {
  const { games, reports } = useAdmin();
  const waiting = games.filter((g) => !g.hasCode && !g.hidden);
  return (
    <>
      <PageHeader eyebrow="Admin" title="Boshqaruv paneli" desc="Katalog, o'yin kodlari va litsenziya holati.">
        <button className="btn pri" onClick={() => openEditor(null)}><Icon name="plus" /> O&apos;yin qo&apos;shish</button>
      </PageHeader>
      <div className="kpis">
        <div className="kpi"><small>Jami o&apos;yinlar</small><b>{games.length}</b><span>katalogda</span></div>
        <div className="kpi" style={{ ["--c" as string]: "var(--warn)" }}><small>Kod kutilmoqda</small><b>{waiting.length}</b><span>source kod yuborilmagan</span></div>
        <div className="kpi" style={{ ["--c" as string]: "var(--p2)" }}><small>Ko&apos;rib chiqishda</small><b>{games.filter((g) => g.lic === "y").length}</b><span>litsenziya</span></div>
        <div className="kpi" style={{ ["--c" as string]: "var(--bad)" }}><small>Shikoyatlar</small><b>{reports.filter((r) => r.open).length}</b><span>ochiq</span></div>
      </div>
      <div className="two">
        <div className="box">
          <h3>Ishga tushirishlar · 7 kun</h3>
          <svg viewBox="0 0 420 200" style={{ width: "100%", height: "auto" }} role="img" aria-label="Kunlik ishga tushirishlar (namuna)">
            <defs><linearGradient id="bgr" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#8B72F8" /><stop offset="1" stopColor="#4388FF" /></linearGradient></defs>
            {[0, 200, 400, 600].map((v) => (
              <g key={v}>
                <line x1="34" x2="410" y1={170 - (v / MAX) * 150} y2={170 - (v / MAX) * 150} stroke="rgba(255,255,255,.07)" />
                <text x="28" y={174 - (v / MAX) * 150} textAnchor="end" fontSize="10" fill="#5d6880">{v}</text>
              </g>
            ))}
            {VALS.map((v, i) => {
              const h = (v / MAX) * 150, x = 40 + i * 52, last = i === VALS.length - 1;
              return (
                <g key={i}>
                  <rect x={x} y={170 - h} width="32" height={h} rx="7" fill={last ? "url(#bgr)" : "rgba(255,255,255,.1)"} />
                  <text x={x + 16} y={162 - h} textAnchor="middle" fontSize="11" fontWeight="700" fill={last ? "#F5F7FC" : "#929DB2"}>{v}</text>
                  <text x={x + 16} y="190" textAnchor="middle" fontSize="11" fill="#929DB2">{DAYS[i]}</text>
                </g>
              );
            })}
          </svg>
        </div>
        <div className="box">
          <h3>Tizim holati</h3>
          <div className="list">
            {SYS.map(([n, s]) => (
              <div className="li" key={n}>
                <span className="grow" style={{ fontWeight: 600 }}>{n}</span>
                {s === "ok" ? <span className="pill g">Ishlayapti</span> : s === "wait" ? <span className="pill y">Kutilmoqda</span> : <span className="pill n">Ulanmagan</span>}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="box">
        <h3>Kod kutilayotgan o&apos;yinlar</h3>
        <div className="list">
          {waiting.slice(0, 5).map((a) => {
            const g = getGame(a.id);
            return (
              <div className="li" key={a.id}>
                {g && <Thumb game={g} />}
                <div className="grow"><b className="t">{a.title}</b><div className="muted" style={{ fontSize: 13, fontWeight: 600 }}>{a.genre} · {a.modes.join(", ")}</div></div>
                <LicPill l={a.lic} />
                <button className="btn sm" onClick={() => openEditor(a.id)}>Kod yuklash</button>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
