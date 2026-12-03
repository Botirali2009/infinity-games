"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ICONS, artSvg } from "@/lib/cover";
import type { Game } from "@/lib/games";
import { useStore } from "@/lib/store";

export function Icon({ name }: { name: string }) {
  return <svg className="i" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[name] ?? "" }} />;
}

export function Cover({ game, wide = false, className = "art" }: { game: Game; wide?: boolean; className?: string }) {
  const [broken, setBroken] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // Rasm React ulanishidan oldin xato bergan bo'lsa ham zaxira muqovaga o'tamiz
  useEffect(() => {
    const el = img.current;
    if (el && el.complete && el.naturalWidth === 0) setBroken(true);
  }, []);
  if (game.cover && !broken)
    return (
      <div className={`${className} cover-img`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={img} src={game.cover} alt={game.title} loading="lazy" onError={() => setBroken(true)} />
      </div>
    );
  return <div className={className} dangerouslySetInnerHTML={{ __html: artSvg({ id: game.id, title: game.title, art: game.art, colors: game.colors }, wide) }} />;
}

export function Badges({ game, devices = false }: { game: Game; devices?: boolean }) {
  return (
    <div className="bds">
      {game.modes.map((m) => (
        <span key={m} className={`bd ${m === "Online" ? "mo" : m === "2P Local" ? "m2" : m === "LAN" ? "ml" : ""}`}>
          {m}
        </span>
      ))}
      {game.offline && <span className="bd of">Offline</span>}
      {devices && game.devices.map((d) => <span key={d} className="bd">{d}</span>)}
    </div>
  );
}

export function Keys({ keys }: { keys: string[] }) {
  return (
    <div className="keys">
      {keys.map((k) => (
        <kbd key={k}>{k}</kbd>
      ))}
    </div>
  );
}

export function Controls({ game }: { game: Game }) {
  const many = game.controls.length > 1;
  return (
    <div className="ctrl">
      {game.controls.map((c, i) => (
        <div key={c.who} className={many ? (i ? "p2" : "p1") : ""}>
          <small>{c.who}</small>
          <Keys keys={c.keys} />
        </div>
      ))}
    </div>
  );
}

export function FavButton({ id, className = "fav" }: { id: string; className?: string }) {
  const { favs, toggleFav } = useStore();
  const on = favs.includes(id);
  return (
    <button
      className={`${className} ${on ? "on" : ""}`}
      aria-label="Sevimlilarga qo'shish"
      aria-pressed={on}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleFav(id);
      }}
    >
      <Icon name="heart" />
    </button>
  );
}

/** Infinity Party dvigatelini oldindan yuklab qo'yish: kartochkaga sichqoncha borganda yoki bosilganda */
let partyPrefetched = false;
function prefetchParty() {
  if (partyPrefetched) return;
  partyPrefetched = true;
  void import("@/games/infinity-party/core/createGame").catch(() => (partyPrefetched = false));
}

export function GameCard({ game }: { game: Game }) {
  const two = game.modes.includes("2P Local");
  return (
    <Link
      href={`/games/${game.id}`}
      className={`card card-link ${game.soon ? "is-soon" : ""}`}
      style={{ ["--glow" as string]: game.colors[1] }}
      aria-label={game.title}
      onPointerEnter={game.id === "infinity-party" ? prefetchParty : undefined}
      onTouchStart={game.id === "infinity-party" ? prefetchParty : undefined}
    >
      <Cover game={game} />
      <div className="shade" />
      <div className="top-r">
        {two ? (
          <span className="pc"><i>P1</i><span style={{ opacity: 0.5 }}>·</span><i>P2</i></span>
        ) : (
          <span className="pc"><i>1P</i></span>
        )}
        {game.soon ? <span className="soon">Tez orada</span> : <FavButton id={game.id} />}
      </div>
      <div className="ct">
        <p>{game.genre.toUpperCase()}</p>
        <h3>{game.title}</h3>
        <Badges game={game} />
      </div>
      {!game.soon && <span className="go" aria-hidden="true"><Icon name="play" /></span>}
    </Link>
  );
}

export function Thumb({ game }: { game: Game }) {
  return <Cover game={game} wide className="th" />;
}

export function SectionHeader({ title, sub, link, href }: { title: string; sub?: string; link?: string; href?: string }) {
  return (
    <div className="sec-h">
      <h2>
        {title}
        {sub && <small>{sub}</small>}
      </h2>
      {link && href && (
        <Link className="link" href={href}>
          {link} <Icon name="right" />
        </Link>
      )}
    </div>
  );
}

export function PageHeader({ eyebrow, title, desc, children }: { eyebrow?: string; title: string; desc?: string; children?: React.ReactNode }) {
  return (
    <div className="pg-h">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {desc && <p>{desc}</p>}
      </div>
      {children}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="empty">
      <b>{title}</b>
      {children}
    </div>
  );
}

export const LicPill = ({ l }: { l: "g" | "y" | "r" }) =>
  l === "g" ? <span className="pill g">Green</span> : l === "y" ? <span className="pill y">Yellow</span> : <span className="pill r">Red</span>;

/** Poki uslubidagi kvadrat plitka: rasm, belgilar, ustiga borganda nomi va play */
export function Tile({ game, big = false }: { game: Game; big?: boolean }) {
  const isNew = game.added >= NEW_SINCE;
  const isTop = game.plays >= TOP_PLAYS;
  return (
    <Link href={`/games/${game.id}`} className={`tile ${big ? "big" : ""} ${game.cover?.startsWith("/covers/") ? "titled" : ""}`} style={{ ["--glow" as string]: game.colors[1] }} aria-label={game.title}>
      <Cover game={game} wide={big} />
      <span className="badges">
        {isTop && <span className="tbadge top">Top</span>}
        {isNew && !isTop && <span className="tbadge new">Yangi</span>}
        {game.modes.includes("2P Local") && <span className="tbadge p2">2P</span>}
      </span>
      <span className="tname">{game.title}</span>
      <span className="playi" aria-hidden="true"><Icon name="play" /></span>
    </Link>
  );
}

// Belgilar chegarasi: oxirgi kunlarda qo'shilganlar "Yangi", eng ko'p o'ynalganlar "Top"
const NEW_SINCE = "2026-12-01";
const TOP_PLAYS = 3200;
