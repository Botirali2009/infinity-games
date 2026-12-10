"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Empty, Icon, PageHeader, Thumb } from "@/components/ui";
import { getGame, type Game } from "@/lib/games";
import { useStore } from "@/lib/store";
import { formatPlayTime } from "@/lib/useLibrary";

const TABS = [
  { id: "recent", label: "Tarix" },
  { id: "favorite", label: "Sevimlilar" },
  { id: "offline", label: "Yuklanganlar" },
] as const;

export default function MyGames() {
  const { favs, recent, downloads, library: { play } } = useStore();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("recent");
  const [resume2048, setResume2048] = useState(false);
  useEffect(() => {
    try {
      const state = JSON.parse(localStorage.getItem("gameState") ?? "null");
      setResume2048(Boolean(state?.grid && !state.over && (!state.won || state.keepPlaying)));
    } catch { /* A corrupted save has no resume action. */ }
  }, []);
  const history = Object.entries(play).sort((a, b) => b[1].at - a[1].at).map(([id]) => id);
  const ids = tab === "favorite" ? favs : tab === "offline"
    ? Object.keys(downloads).filter((id) => downloads[id].s === "done")
    : [...new Set([...history, ...recent])];
  const games = ids.map(getGame).filter((game): game is Game => Boolean(game));
  return (
    <>
      <PageHeader title="Mening o‘yinlarim" />
      {resume2048 && (
        <section className="member-card">
          <div><h2>2048</h2><p>Bu qurilmadagi oxirgi partiyani davom ettiring.</p></div>
          <Link className="btn pri" href="/play/2048"><Icon name="play" /> Davom etish</Link>
        </section>
      )}
      <div className="tabs" role="group" aria-label="Kutubxona bo‘limlari">
        {TABS.map(({ id, label }) => (
          <button key={id} aria-pressed={tab === id} className={`tab ${tab === id ? "on" : ""}`} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      {games.length ? (
        <div className="list library-list">
          {games.map((game) => (
            <Link key={game.id} className="li" href={game.route ?? `/play/${game.id}`}>
              <Thumb game={game} />
              <div className="grow">
                <b>{game.title}</b>
                {play[game.id] && <small className="muted">{formatPlayTime(play[game.id].ms)}</small>}
              </div>
              <Icon name="play" />
            </Link>
          ))}
        </div>
      ) : (
        <Empty title={tab === "favorite" ? "Sevimlilar bo‘sh" : tab === "offline" ? "Yuklangan o‘yinlar yo‘q" : "Tarix hali bo‘sh"}>
          <Link className="link" href={tab === "offline" ? "/offline" : "/discover"}>O‘yinlarni ko‘rish <Icon name="right" /></Link>
        </Empty>
      )}
    </>
  );
}
