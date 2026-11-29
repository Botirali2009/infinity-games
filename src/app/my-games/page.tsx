"use client";

import Link from "next/link";
import { useState } from "react";
import { Empty, GameCard, PageHeader, Thumb } from "@/components/ui";
import { getGame, type Game } from "@/lib/games";
import { useStore } from "@/lib/store";

// Demo: saqlangan o'yinlar backend bosqichida haqiqiy bo'ladi.
const SAVES: [string, string][] = [
  ["orbit-drift", "Daraja 4 · 12 400 ball"],
  ["block-stack", "Daraja 7 · 3 qator qoldi"],
];

export default function MyGames() {
  const { favs, recent } = useStore();
  const [tab, setTab] = useState("fav");
  const list = (ids: string[]) => ids.map(getGame).filter(Boolean) as Game[];
  const fav = list(favs), rec = list(recent);
  return (
    <>
      <PageHeader eyebrow="Kutubxona" title="Mening o'yinlarim" />
      <div className="tabs" role="tablist">
        {[["fav", "Sevimlilar"], ["rec", "So'nggi"], ["sav", "Saqlanganlar"]].map(([v, l]) => (
          <button key={v} role="tab" aria-selected={tab === v} className={`tab ${tab === v ? "on" : ""}`} onClick={() => setTab(v)}>{l}</button>
        ))}
      </div>
      {tab === "fav" && (fav.length ? <div className="grid">{fav.map((g) => <GameCard key={g.id} game={g} />)}</div> : <Empty title="Sevimlilar bo'sh">Kartochkadagi yurakni bosing.</Empty>)}
      {tab === "rec" && (rec.length ? <div className="grid">{rec.map((g) => <GameCard key={g.id} game={g} />)}</div> : <Empty title="Hali o'ynalmagan" />)}
      {tab === "sav" && (
        <div className="box">
          <div className="list">
            {SAVES.map(([id, t]) => {
              const g = getGame(id) as Game;
              return (
                <div className="li" key={id}>
                  <Thumb game={g} />
                  <div className="grow"><b className="t">{g.title}</b><div className="muted" style={{ fontSize: 13, fontWeight: 600 }}>{t}</div></div>
                  <Link className="btn sm pri" href={`/play/${id}`}>Davom etish</Link>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
