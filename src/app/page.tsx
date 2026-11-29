"use client";

import Link from "next/link";
import HeroCarousel from "@/components/HeroCarousel";
import VersusBanner from "@/components/VersusBanner";
import { GameCard, Icon, SectionHeader } from "@/components/ui";
import { CATEGORIES, GAMES, getGame, isTwoPlayer, type Game } from "@/lib/games";
import { useStore } from "@/lib/store";

export default function Home() {
  const { recent } = useStore();
  const rec = recent.map(getGame).filter(Boolean).slice(0, 4) as Game[];
  const two = GAMES.filter((g) => g.modes.includes("2P Local"));
  const trend = [...GAMES].sort((a, b) => b.plays - a.plays).slice(0, 8);
  const fresh = [...GAMES].sort((a, b) => b.added.localeCompare(a.added)).slice(0, 4);

  return (
    <>
      <HeroCarousel />
      <div className="stats">
        <div><b>{GAMES.length}</b><span>o&apos;yin katalogda</span></div>
        <div><b>{GAMES.filter(isTwoPlayer).length}</b><span>ikki kishilik</span></div>
        <div><b>{GAMES.filter((g) => g.offline).length}</b><span>offline uchun mo&apos;ljallangan</span></div>
        <div><b>2</b><span>platforma: desktop va telefon</span></div>
      </div>
      {rec.length > 0 && (
        <section>
          <SectionHeader title="Davom ettirish" sub="So'nggi o'ynaganlaringiz" />
          <div className="grid">{rec.map((g) => <GameCard key={g.id} game={g} />)}</div>
        </section>
      )}
      <VersusBanner />
      <section>
        <SectionHeader title="Ikki kishilik" sub="Bitta qurilmada, bir klaviaturada" link="Hammasi" href="/multiplayer" />
        <div className="scroller">{two.map((g) => <GameCard key={g.id} game={g} />)}</div>
      </section>
      <section>
        <SectionHeader title="Hozir ommabop" sub="Bu hafta eng ko'p ochilganlar" link="Katalog" href="/discover" />
        <div className="grid">{trend.map((g) => <GameCard key={g.id} game={g} />)}</div>
      </section>
      <div className="ad" style={{ minHeight: 100 }}>Reklama o&apos;rni · mockup, tarmoq ulanmagan</div>
      <section>
        <SectionHeader title="Yangi qo'shilgan" />
        <div className="grid">{fresh.map((g) => <GameCard key={g.id} game={g} />)}</div>
      </section>
      <section>
        <SectionHeader title="Janrlar" />
        <div className="cats">
          {CATEGORIES.map((c) => (
            <Link key={c.name} className="cat" href={`/discover?cat=${encodeURIComponent(c.name)}`} style={{ ["--c" as string]: c.color, textDecoration: "none" }}>
              <span className="ci" style={{ color: c.color }}><Icon name={c.icon} /></span>
              <b>{c.name}</b>
              <span>{GAMES.filter((g) => g.genre === c.name).length} ta o&apos;yin</span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
