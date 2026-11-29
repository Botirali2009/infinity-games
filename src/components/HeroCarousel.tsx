"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { FEATURED, getGame, type Game } from "@/lib/games";
import { useStore } from "@/lib/store";
import { Badges, Cover, Icon } from "./ui";

export default function HeroCarousel() {
  const games = FEATURED.map(getGame).filter(Boolean) as Game[];
  const [i, setI] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const hover = useRef(false);
  const { settings } = useStore();

  const go = useCallback(
    (n: number) => {
      const el = ref.current;
      if (!el) return;
      const k = (n + games.length) % games.length;
      el.scrollTo({ left: k * el.clientWidth, behavior: settings.still ? "auto" : "smooth" });
      setI(k);
    },
    [games.length, settings.still],
  );

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || settings.still) return;
    const t = setInterval(() => !hover.current && go(i + 1), 6500);
    return () => clearInterval(t);
  }, [i, go, settings.still]);

  return (
    <section className="hero" onMouseEnter={() => (hover.current = true)} onMouseLeave={() => (hover.current = false)}>
      <div
        className="slides"
        ref={ref}
        onScroll={(e) => {
          const el = e.currentTarget;
          const k = Math.round(el.scrollLeft / el.clientWidth);
          if (k !== i) setI(k);
        }}
      >
        {games.map((g) => {
          const [first, ...rest] = g.title.split(" ");
          return (
            <div className="slide" key={g.id}>
              <Cover game={g} wide />
              <div className="shade" />
              <div className="ct">
                <div className="eyebrow">Tanlangan · {g.modes.includes("2P Local") ? "2 o'yinchi" : "1 o'yinchi"}</div>
                <h1>
                  {first}
                  {rest.length > 0 && <span>{rest.join(" ")}</span>}
                </h1>
                <p>{g.description}</p>
                <Badges game={g} />
                <div className="row" style={{ marginTop: 6 }}>
                  <Link className="btn pri" href={`/play/${g.id}`}>
                    <Icon name="play" /> O&apos;ynash
                  </Link>
                  <Link className="btn" href={`/games/${g.id}`}>
                    Batafsil
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="hero-thumbs">
        {games.map((g, k) => (
          <button key={g.id} className={`ht ${k === i ? "on" : ""}`} onClick={() => go(k)} aria-label={g.title}>
            <Cover game={g} wide className="hti" />
          </button>
        ))}
      </div>
      <div className="hero-nav">
        <div className="dots">
          {games.map((g, k) => (
            <button key={g.id} className={`dot ${k === i ? "on" : ""}`} onClick={() => go(k)} aria-label={`${k + 1}-slayd`} />
          ))}
        </div>
        <button className="ic-btn" onClick={() => go(i - 1)} aria-label="Oldingi">
          <Icon name="left" />
        </button>
        <button className="ic-btn" onClick={() => go(i + 1)} aria-label="Keyingi">
          <Icon name="right" />
        </button>
      </div>
    </section>
  );
}
