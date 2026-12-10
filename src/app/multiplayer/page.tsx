"use client";

import Link from "next/link";
import { useState } from "react";
import VersusBanner from "@/components/VersusBanner";
import { Empty, GameCard, Icon } from "@/components/ui";
import { GAMES, isPlayable } from "@/lib/games";

const TABS = [
  ["all", "Hammasi"],
  ["2P Local", "Bitta qurilma"],
  ["LAN", "LAN / Hotspot"],
  ["Co-op", "Co-op"],
  ["Versus", "Versus"],
  ["Online", "Online"],
] as const;

export default function Multiplayer() {
  const [tab, setTab] = useState<string>("all");
  const list = GAMES.filter((g) => isPlayable(g) && (tab === "all" ? g.modes.some((mode) => mode !== "1P") : g.modes.includes(tab as never)));
  return (
    <>
      <VersusBanner compact />
      <section className="member-card">
        <div><h2>Do‘stlar bilan o‘ynang</h2><p>Bir qurilmada o‘ynash uchun o‘yin tanlang. Alohida qurilmalarda Infinity Party xonasini oching.</p></div>
        <div className="row">
          <Link className="btn" href="/games/infinity-party/lan"><Icon name="wifi" /> LAN</Link>
          <Link className="btn pri" href="/games/infinity-party/online"><Icon name="globe" /> Onlayn xona</Link>
        </div>
      </section>
      <div className="tabs" role="tablist">
        {TABS.map(([v, l]) => (
          <button key={v} role="tab" aria-selected={tab === v} className={`tab ${tab === v ? "on" : ""}`} onClick={() => setTab(v)}>{l}</button>
        ))}
      </div>
      {tab === "LAN" && (
        <div className="alert">
          <Icon name="wifi" />
          <div className="grow"><b>Infinity Party LAN.</b> Bitta Wi-Fi yoki hotspot orqali alohida qurilmalarda o&apos;ynang.</div>
          <Link className="btn sm pri" href="/games/infinity-party/lan">LAN xonasiga o&apos;tish</Link>
        </div>
      )}
      {tab === "Online" && (
        <div className="alert">
          <Icon name="globe" />
          <div className="grow"><b>Infinity Party onlayn xonasi.</b> Xona yarating, 6 belgili kodni yuboring yoki do&apos;stingizni bir bosishda chaqiring.</div>
          <Link className="btn sm pri" href="/games/infinity-party/online">Xonaga o&apos;tish</Link>
        </div>
      )}
      {list.length ? <div className="grid">{list.map((g) => <GameCard key={g.id} game={g} />)}</div> : tab !== "LAN" && tab !== "Online" && <Empty title="Bu rejimda o'yin yo'q" />}
    </>
  );
}
