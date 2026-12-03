import { PageHeader } from "@/components/ui";
import { getGame } from "@/lib/games";
import { readStats, type PartyRec, type PlayRec } from "@/lib/stats-server";
import { getMiniGame, type MiniGameId } from "@/games/infinity-party/config/minigames";

export const dynamic = "force-dynamic";
export const metadata = { title: "Statistika · Admin" };

const hm = (ms: number) => {
  const m = Math.round(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)} soat ${m % 60} daq` : `${m} daq`;
};
const title = (id: string) => getGame(id)?.title ?? (id === "infinity-party" ? "Infinity Party" : id);
const mini = (id: string) => {
  try {
    return getMiniGame(id as MiniGameId).title;
  } catch {
    return id;
  }
};

/** Yig'ilayotgan statistika: oxirgi 3 oy. Keyin profil va Party statistikasi shu ma'lumotdan quriladi. */
export default async function Stats() {
  const all = await readStats(3);
  const plays = all.filter((r): r is PlayRec => r.t === "play");
  const party = all.filter((r): r is PartyRec => r.t === "party");
  const devices = new Set(all.map((r) => r.d)).size;
  const playTime = plays.reduce((s, r) => s + r.ms, 0);

  const byGame = new Map<string, { n: number; ms: number; d: Set<string> }>();
  for (const r of plays) {
    const g = byGame.get(r.game) ?? { n: 0, ms: 0, d: new Set() };
    g.n++;
    g.ms += r.ms;
    g.d.add(r.d);
    byGame.set(r.game, g);
  }
  const chars = new Map<string, { human: number; bot: number; played: number }>();
  const minis = new Map<string, number>();
  for (const r of party) {
    minis.set(r.game, (minis.get(r.game) ?? 0) + 1);
    r.rows.forEach((row, i) => {
      const c = chars.get(row.c) ?? { human: 0, bot: 0, played: 0 };
      c.played++;
      if (i === 0 && row.h) c.human++;
      else if (i === 0) c.bot++;
      chars.set(row.c, c);
    });
  }

  return (
    <>
      <PageHeader eyebrow="Admin" title="Statistika" desc="Saytdan yig'ilayotgan ma'lumot (oxirgi 3 oy). Foydalanuvchilarga ko'rinadigan statistika keyin shundan quriladi." />
      <div className="kpis">
        <div className="kpi"><small>Qurilmalar</small><b>{devices}</b><span>noyob</span></div>
        <div className="kpi" style={{ ["--c" as string]: "var(--p2)" }}><small>O&apos;yin ochildi</small><b>{plays.length}</b><span>{hm(playTime)}</span></div>
        <div className="kpi"><small>Party o&apos;yinlari</small><b>{party.length}</b><span>{party.filter((r) => r.mode === "online").length} ta onlayn</span></div>
        <div className="kpi" style={{ ["--c" as string]: "var(--warn)" }}><small>Turnir o&apos;yinlari</small><b>{party.filter((r) => r.tour).length}</b><span>ta</span></div>
      </div>
      <div className="two">
        <div className="box">
          <h3>O&apos;yinlar</h3>
          <div className="list">
            {[...byGame].sort((a, b) => b[1].ms - a[1].ms).slice(0, 15).map(([id, g]) => (
              <div className="li" key={id}>
                <b className="grow">{title(id)}</b>
                <span className="muted">{g.n} marta · {g.d.size} qurilma · {hm(g.ms)}</span>
              </div>
            ))}
            {!byGame.size && <p className="muted">Hali ma&apos;lumot yo&apos;q</p>}
          </div>
        </div>
        <div className="box">
          <h3>Infinity Party: personajlar</h3>
          <div className="list">
            {[...chars].sort((a, b) => b[1].human + b[1].bot - (a[1].human + a[1].bot)).map(([id, c]) => (
              <div className="li" key={id}>
                <b className="grow" style={{ textTransform: "uppercase" }}>{id}</b>
                <span className="muted">{c.played} o&apos;yin · g&apos;alaba: inson {c.human}, bot {c.bot}</span>
              </div>
            ))}
            {!chars.size && <p className="muted">Hali ma&apos;lumot yo&apos;q</p>}
          </div>
        </div>
      </div>
      <div className="two">
        <div className="box">
          <h3>Mini-o&apos;yinlar</h3>
          <div className="list">
            {[...minis].sort((a, b) => b[1] - a[1]).map(([id, n]) => (
              <div className="li" key={id}>
                <b className="grow">{mini(id)}</b>
                <span className="muted">{n} marta</span>
              </div>
            ))}
            {!minis.size && <p className="muted">Hali ma&apos;lumot yo&apos;q</p>}
          </div>
        </div>
        <div className="box">
          <h3>Oxirgi Party o&apos;yinlari</h3>
          <div className="list">
            {party.slice(-15).reverse().map((r, i) => (
              <div className="li" key={i}>
                <span className="grow">
                  <b>{mini(r.game)}</b>{" "}
                  <span className="muted">· {r.mode === "online" ? "onlayn" : r.mode === "local" ? "bir qurilmada" : "yolg'iz"}{r.tour ? " · turnir" : ""}</span>
                </span>
                <span className="muted">
                  {r.rows[0] ? `${r.rows[0].n ?? r.rows[0].c.toUpperCase()}${r.rows[0].h ? "" : " (bot)"} yutdi` : ""} · {r.at.slice(5, 16).replace("T", " ")}
                </span>
              </div>
            ))}
            {!party.length && <p className="muted">Hali ma&apos;lumot yo&apos;q</p>}
          </div>
        </div>
      </div>
    </>
  );
}
