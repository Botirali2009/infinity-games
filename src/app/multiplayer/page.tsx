"use client";

import Link from "next/link";
import { useState } from "react";
import VersusBanner from "@/components/VersusBanner";
import { Empty, GameCard, Icon } from "@/components/ui";
import { GAMES } from "@/lib/games";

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
  const list = GAMES.filter((g) => (tab === "all" ? g.modes.includes("2P Local") : g.modes.includes(tab as never)));
  return (
    <>
      <VersusBanner compact />
      <div className="alert">
        <Icon name="shield" />
        <div><b>Bitta klaviaturada ikki kishi.</b> 1-o&apos;yinchi odatda WASD, 2-o&apos;yinchi strelkalar bilan o&apos;ynaydi.</div>
      </div>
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
