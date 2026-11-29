"use client";

import Link from "next/link";
import { Icon, PageHeader, Thumb } from "@/components/ui";
import { GAMES } from "@/lib/games";
import { useStore } from "@/lib/store";

export default function Offline() {
  const { downloads, startDownload, removeDownload } = useStore();
  const items = GAMES.filter((g) => g.offline);
  const done = items.filter((g) => downloads[g.id]?.s === "done");
  const mb = done.reduce((a, g) => a + parseFloat(g.size), 0);
  return (
    <>
      <PageHeader eyebrow="Internetsiz" title="Offline kutubxona" desc="Tanlangan o'yinlarni qurilmaga yuklab, internetsiz o'ynang.">
        <span className="tag">Demo · ulanmagan</span>
      </PageHeader>
      <div className="alert"><Icon name="clock" /><div><b>Navbatda.</b> Offline yuklash 2 kishilik rejimlardan keyin ulanadi. Bu yerda yakuniy ko&apos;rinish, yuklashlar soxta.</div></div>
      <div className="kpis">
        <div className="kpi"><small>Saqlangan</small><b>{done.length}</b><span>ta o&apos;yin</span></div>
        <div className="kpi" style={{ ["--c" as string]: "var(--p2)" }}><small>Band joy</small><b>{mb.toFixed(1)}</b><span>MB / 2 GB</span></div>
      </div>
      <div className="box">
        <div className="list">
          {items.map((g) => {
            const d = downloads[g.id];
            return (
              <div className="li" key={g.id}>
                <Thumb game={g} />
                <div className="grow">
                  <b className="t">{g.title}</b> <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>· {g.size}</span>
                  {d?.s === "dl" ? (
                    <>
                      <div className="bar" style={{ marginTop: 8, maxWidth: 300 }}><i style={{ width: `${d.p}%` }} /></div>
                      <span className="muted" style={{ fontSize: 12, fontWeight: 600 }}>Yuklanmoqda {d.p}%</span>
                    </>
                  ) : (
                    <div style={{ marginTop: 6 }}>{d?.s === "done" ? <span className="pill g">Offline tayyor</span> : <span className="pill n">Yuklanmagan</span>}</div>
                  )}
                </div>
                <div className="row">
                  {d?.s === "done" ? (
                    <>
                      <Link className="btn sm pri" href={`/play/${g.id}`}><Icon name="play" /> Ochish</Link>
                      <button className="btn sm dang" onClick={() => removeDownload(g.id)}>O&apos;chirish</button>
                    </>
                  ) : d?.s === "dl" ? (
                    <button className="btn sm" onClick={() => removeDownload(g.id)}>Bekor qilish</button>
                  ) : (
                    <button className="btn sm" onClick={() => startDownload(g.id)}><Icon name="download" /> Yuklab olish</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
