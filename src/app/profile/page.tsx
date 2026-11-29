"use client";

import Link from "next/link";
import { Icon, SectionHeader } from "@/components/ui";
import { useStore } from "@/lib/store";

const ACH: [string, string, boolean, string][] = [
  ["Birinchi o'yin", "Istalgan o'yinni ishga tushiring", true, "play"],
  ["Juftlik", "2P o'yinni oxirigacha o'ynang", true, "users"],
  ["Sevimlilar", "3 ta o'yinni sevimliga qo'shing", false, "heart"],
  ["Marafon", "Bir kunda 5 ta o'yin", false, "clock"],
  ["Duelchi", "Versus'da 10 g'alaba", false, "trophy"],
  ["Sinovchi", "Barcha janrlarni sinang", false, "bolt"],
];

export default function Profile() {
  const { favs } = useStore();
  return (
    <>
      <section className="prof">
        <div className="row" style={{ gap: 24, alignItems: "center" }}>
          <div className="avbig">∞</div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div className="eyebrow">Mehmon profili</div>
            <h1>Mehmon</h1>
            <div className="row" style={{ marginTop: 12, maxWidth: 420 }}>
              <b style={{ fontSize: 13 }}>3-daraja</b>
              <span className="muted" style={{ marginLeft: "auto", fontSize: 13, fontWeight: 600 }}>640 / 1000 XP</span>
            </div>
            <div className="bar" style={{ maxWidth: 420, marginTop: 8 }}><i style={{ width: "64%" }} /></div>
          </div>
          <div className="row"><button className="btn" disabled>Akkaunt yaratish</button><span className="tag">Not connected</span></div>
        </div>
      </section>
      <div className="kpis">
        <div className="kpi"><small>O&apos;ynalgan</small><b>7</b><span>ta o&apos;yin</span></div>
        <div className="kpi" style={{ ["--c" as string]: "var(--p2)" }}><small>Umumiy vaqt</small><b>4:20</b><span>soat</span></div>
        <div className="kpi"><small>2P partiyalar</small><b>12</b><span>ta duel</span></div>
        <div className="kpi" style={{ ["--c" as string]: "var(--bad)" }}><small>Sevimlilar</small><b>{favs.length}</b><span>ta o&apos;yin</span></div>
      </div>
      <section>
        <SectionHeader title="Yutuqlar" sub={`${ACH.filter((a) => a[2]).length} / ${ACH.length} ochilgan`} />
        <div className="ach">
          {ACH.map(([t, d, on, i]) => (
            <div key={t} className={on ? "" : "lock"}>
              <span className="medal"><Icon name={i} /></span>
              <b>{t}</b>
              <span>{d}</span>
            </div>
          ))}
        </div>
      </section>
      <div className="box">
        <h3>Admin panel</h3>
        <p className="muted" style={{ marginBottom: 14 }}>Namuna sifatida ochiq. Haqiqiy loyihada rol va parol bilan himoyalanadi.</p>
        <Link className="btn" href="/admin"><Icon name="shield" /> Adminni ochish</Link>
      </div>
    </>
  );
}
