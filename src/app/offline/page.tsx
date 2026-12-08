"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon, PageHeader, Thumb } from "@/components/ui";
import { GAMES, canOffline } from "@/lib/games";
import { fmtSize, install, isIOS, seenFresh } from "@/lib/pwa";
import { useStore } from "@/lib/store";

export default function Offline() {
  const { downloads, startDownload, removeDownload, cancelDownload, pwa, toast } = useStore();
  const items = GAMES.filter(canOffline);
  const sizeOf = (id: string, fallback: string) => (pwa.sizes[id] ? fmtSize(pwa.sizes[id]) : fallback);
  const done = items.filter((g) => downloads[g.id]?.s === "done");
  const used = done.reduce((a, g) => a + (pwa.sizes[g.id] ?? 0), 0);
  const fresh = items.filter((g) => pwa.fresh.includes(g.id));
  const [quota, setQuota] = useState<number | null>(null);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    setIos(isIOS());
    navigator.storage?.estimate?.().then((e) => setQuota(e.quota ?? null)).catch(() => {});
    // brauzerdan keshni o'zi o'chirib yubormasligini so'raymiz
    navigator.storage?.persist?.().catch(() => {});
  }, []);

  return (
    <>
      <PageHeader eyebrow="Internetsiz" title="Offline kutubxona" desc="O'yinlarni qurilmaga yuklab oling: ilova internetsiz ham ochiladi va yuklangan o'yinlar ishlaydi.">
        {!pwa.online ? <span className="pill y">Internet yo&apos;q</span> : pwa.ready ? <span className="pill b">Yuklash mumkin</span> : <span className="pill n">Tayyorlanmoqda</span>}
      </PageHeader>

      <div className="member-card" id="install">
        <div className="row" style={{ alignItems: "center", gap: 14, flexWrap: "wrap" }}>
          <span className="ta-ic" style={{ width: 48, height: 48 }}><Icon name="install" /></span>
          <div className="grow" style={{ minWidth: 220 }}>
            <b>Ilova qilib o&apos;rnatish</b>
            {pwa.standalone ? (
              <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>Ilova o&apos;rnatilgan. Bosh ekrandagi belgidan internetsiz ham ochiladi.</p>
            ) : pwa.canInstall ? (
              <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>Bosh ekranga qo&apos;shing: alohida ilova bo&apos;lib, to&apos;liq ekranda ochiladi.</p>
            ) : ios ? (
              <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>Safari&apos;da pastdagi <b>Ulashish</b> tugmasini bosing, so&apos;ng <b>&laquo;Add to Home Screen&raquo;</b> (Bosh ekranga) ni tanlang.</p>
            ) : (
              <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>Brauzer menyusidan (⋮) <b>&laquo;Ilovani o&apos;rnatish&raquo;</b> yoki <b>&laquo;Bosh ekranga qo&apos;shish&raquo;</b> ni tanlang.</p>
            )}
          </div>
          {pwa.canInstall && !pwa.standalone && (
            <button className="btn sm pri" onClick={async () => (await install()) && toast("Ilova bosh ekranga qo'shildi")}>
              <Icon name="install" /> O&apos;rnatish
            </button>
          )}
        </div>
      </div>

      {fresh.length > 0 && (
        <div className="alert">
          <Icon name="plus" />
          <div className="grow">
            <b>Yangi o&apos;yinlar qo&apos;shildi:</b> {fresh.map((g) => g.title).join(", ")}. Offline o&apos;ynash uchun yuklab oling.
          </div>
          <button className="btn sm" onClick={seenFresh} aria-label="Yopish"><Icon name="x" /></button>
        </div>
      )}

      <div className="kpis">
        <div className="kpi"><small>Saqlangan</small><b>{done.length}</b><span>/ {items.length} ta o&apos;yin</span></div>
        <div className="kpi" style={{ ["--c" as string]: "var(--p2)" }}>
          <small>Band joy</small>
          <b>{(used / 1048576).toFixed(1)}</b>
          <span>MB{quota ? ` / ${quota > 1073741824 ? `${(quota / 1073741824).toFixed(0)} GB` : fmtSize(quota)}` : ""}</span>
        </div>
      </div>

      <div className="box">
        <div className="list">
          {items.map((g) => {
            const d = downloads[g.id];
            return (
              <div className="li" key={g.id}>
                <Thumb game={g} />
                <div className="grow">
                  <b className="t">{g.title}</b> <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>· {sizeOf(g.id, g.size)}</span>
                  {pwa.fresh.includes(g.id) && <span className="pill b" style={{ marginLeft: 8 }}>Yangi</span>}
                  {d?.s === "dl" ? (
                    <>
                      <div className="bar" style={{ marginTop: 8, maxWidth: 300 }}><i style={{ width: `${d.p}%` }} /></div>
                      <span className="muted" style={{ fontSize: 12, fontWeight: 600 }}>Yuklanmoqda {d.p}%</span>
                    </>
                  ) : (
                    <div style={{ marginTop: 6 }}>
                      {d?.s === "done" ? <span className="pill g">{d.updating ? "Yangilanmoqda" : "Offline tayyor"}</span> : <span className="pill n">Yuklanmagan</span>}
                    </div>
                  )}
                </div>
                <div className="row">
                  {d?.s === "done" ? (
                    <>
                      <Link className="btn sm pri" href={g.route ?? `/play/${g.id}`}><Icon name="play" /> Ochish</Link>
                      <button className="btn sm dang" onClick={() => removeDownload(g.id)} aria-label="O'chirish"><Icon name="trash" /></button>
                    </>
                  ) : d?.s === "dl" ? (
                    <button className="btn sm dang" onClick={() => cancelDownload(g.id)} aria-label="Bekor qilish" title="Bekor qilish"><Icon name="x" /> Bekor qilish</button>
                  ) : (
                    <button className="btn sm" onClick={() => startDownload(g.id)} disabled={!pwa.online}><Icon name="download" /> Yuklab olish</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <p className="muted" style={{ fontSize: 13 }}>
        Yangi versiya chiqsa, tepada yashil yangilash belgisi paydo bo&apos;ladi. Bosganingizda sayt yangilanadi va yuklangan o&apos;yinlarning o&apos;zgargan fayllari o&apos;zi qayta yuklanadi.
      </p>
    </>
  );
}
