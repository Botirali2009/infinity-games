"use client";

import Link from "next/link";
import { Badges, Controls, Cover, FavButton, GameCard, Icon, LicPill, SectionHeader } from "@/components/ui";
import { GAMES, getGame, type Game } from "@/lib/games";
import { useStore } from "@/lib/store";

export default function GameDetails({ id }: { id: string }) {
  const g = getGame(id) as Game;
  const { downloads, startDownload, openModal } = useStore();
  const related = GAMES.filter((x) => x.id !== id && (x.genre === g.genre || x.modes.some((m) => m !== "1P" && g.modes.includes(m)))).slice(0, 4);
  const dl = downloads[id];

  return (
    <>
      <Link className="btn sm" href="/discover" style={{ alignSelf: "flex-start" }}><Icon name="back" /> Katalogga qaytish</Link>
      <section className="det-hero">
        <Cover game={g} wide />
        <div className="shade" />
        <div className="ct">
          <div className="eyebrow">{g.genre}</div>
          <h1>{g.title}</h1>
          <p>{g.description}</p>
          <Badges game={g} devices />
          <div className="row" style={{ marginTop: 8 }}>
            {g.soon ? (
              <button className="btn pri" disabled>Tez orada</button>
            ) : (
              <Link className="btn pri" href={`/play/${g.id}`}><Icon name="play" /> O&apos;ynash</Link>
            )}
            <FavButton id={g.id} className="ic-btn" />
            {g.modes.some((m) => m === "LAN" || m === "Online") && (
              <button className="btn" onClick={() => openModal({ type: "room", gameId: g.id })}><Icon name="wifi" /> Xona yaratish</button>
            )}
          </div>
        </div>
      </section>
      <div className="det">
        <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
          <div className="box"><h3>Boshqaruv</h3><Controls game={g} /></div>
          {related.length > 0 && (
            <div>
              <SectionHeader title="O'xshash o'yinlar" />
              <div className="grid">{related.map((x) => <GameCard key={x.id} game={x} />)}</div>
            </div>
          )}
        </div>
        <aside style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div className="box">
            <h3>Ma&apos;lumot</h3>
            <dl className="kv">
              <dt>O&apos;yinchilar</dt><dd>{g.modes.includes("2P Local") ? (g.modes.includes("1P") ? "1–2" : "2") : "1"}</dd>
              <dt>Rejimlar</dt><dd>{g.modes.join(", ")}</dd>
              <dt>Qurilmalar</dt><dd>{g.devices.join(", ")}</dd>
              <dt>Hajmi</dt><dd>{g.size}</dd>
              <dt>Qo&apos;shilgan</dt><dd>{g.added}</dd>
            </dl>
          </div>
          <div className="box">
            <h3>Offline</h3>
            {dl?.s === "done" ? <span className="pill g">Qurilmada saqlangan</span> : dl?.s === "dl" ? <span className="pill b">Yuklanmoqda {dl.p}%</span> : <span className="pill n">Yuklanmagan</span>}
            <p className="muted" style={{ fontSize: 13, margin: "12px 0 14px" }}>Offline yuklash 2 kishilik rejimdan keyin ulanadi.</p>
            <button className="btn sm" onClick={() => startDownload(g.id)} disabled={!!dl}>
              <Icon name="download" /> Yuklab olish <span className="tag">Demo</span>
            </button>
          </div>
          {!g.entry?.startsWith("http") && (
          <div className="box">
            <h3>Manba</h3>
            <div style={{ marginBottom: 12 }}><LicPill l={g.license} /></div>
            <dl className="kv">
              <dt>Muallif</dt><dd>{g.source?.author ?? "INFINITY GAMES"}</dd>
              <dt>Litsenziya</dt><dd>{g.source?.license ?? "—"}</dd>
              <dt>Kod</dt><dd>{g.entry ? "Ulangan" : "Hali ulanmagan"}</dd>
            </dl>
            {g.source && (
              <a className="link" href={g.source.url} target="_blank" rel="noopener noreferrer" style={{ marginTop: 14 }}>
                Asl manba <Icon name="right" />
              </a>
            )}
          </div>
          )}
        </aside>
      </div>
    </>
  );
}
