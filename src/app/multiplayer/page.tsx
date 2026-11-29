"use client";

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
        <div><b>Bitta klaviaturada ikki kishi.</b> 1-o&apos;yinchi odatda WASD, 2-o&apos;yinchi strelkalar bilan o&apos;ynaydi. LAN va online keyingi bosqichda.</div>
      </div>
      <div className="tabs" role="tablist">
        {TABS.map(([v, l]) => (
          <button key={v} role="tab" aria-selected={tab === v} className={`tab ${tab === v ? "on" : ""}`} onClick={() => setTab(v)}>{l}</button>
        ))}
      </div>
      {tab === "Online" && <Empty title="Online keyinroq">Backend va server tayyor bo&apos;lgach qo&apos;shiladi.</Empty>}
      {list.length ? <div className="grid">{list.map((g) => <GameCard key={g.id} game={g} />)}</div> : <Empty title="Bu rejimda o'yin yo'q" />}
    </>
  );
}
