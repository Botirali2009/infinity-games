"use client";

import Link from "next/link";
import { Icon, Tile } from "@/components/ui";
import { CATEGORIES, FEATURED, GAMES, getGame, isPlayable, type Game } from "@/lib/games";
import { useStore } from "@/lib/store";

const playable = GAMES.filter(isPlayable);
const spotlight = "infinity-party";

/** Mozaika tartibi: tanlanganlar katta plitka, qolganlari ommaboplik bo'yicha. */
function mosaicOrder(): { game: Game; big: boolean }[] {
  const featured = FEATURED.filter((id) => id !== spotlight).map(getGame).filter((g): g is Game => !!g && isPlayable(g));
  const rest = playable.filter((g) => !FEATURED.includes(g.id)).sort((a, b) => b.plays - a.plays);
  const out: { game: Game; big: boolean }[] = [];
  // har 7 ta kichik plitkadan keyin bitta katta: Poki'dagidek ritm
  let f = 0;
  if (featured[f]) out.push({ game: featured[f++], big: true });
  rest.forEach((g, i) => {
    out.push({ game: g, big: false });
    if ((i + 1) % 7 === 0 && f < featured.length) out.push({ game: featured[f++], big: true });
  });
  while (f < featured.length) out.push({ game: featured[f++], big: true });
  return out;
}

function Row({ title, href, games }: { title: string; href?: string; games: Game[] }) {
  if (!games.length) return null;
  return (
    <section>
      <div className="home-h">
        <h2>{title}</h2>
        {href && (
          <Link className="link" href={href}>
            Hammasi <Icon name="right" />
          </Link>
        )}
      </div>
      <div className="trow">
        {games.map((g) => (
          <Tile key={g.id} game={g} />
        ))}
      </div>
    </section>
  );
}

export default function Home() {
  const { recent, favs } = useStore();
  const rec = (recent.map(getGame).filter(Boolean) as Game[]).filter(isPlayable).slice(0, 10);
  const fav = (favs.map(getGame).filter(Boolean) as Game[]).filter(isPlayable);
  const twoP = playable.filter((g) => g.modes.includes("2P Local")).sort((a, b) => b.plays - a.plays);
  const fresh = [...playable].sort((a, b) => b.added.localeCompare(a.added)).slice(0, 12);
  const counts: Record<string, number> = {};
  playable.forEach((g) => (counts[g.genre] = (counts[g.genre] ?? 0) + 1));

  return (
    <>
      <section className="party-spotlight">
        <div className="party-spotlight-copy">
          <h1 className="sr-only">Infinity Party</h1>
          <p>Poyga, arena va turnirlarda do‘stlaringiz bilan bellashing.</p>
          <div className="row">
            <Link className="btn pri" href="/games/infinity-party">
              <Icon name="play" /> O‘ynash
            </Link>
            <Link className="link" href="/discover">Barcha o‘yinlar <Icon name="right" /></Link>
          </div>
        </div>
      </section>
      <Row title="Davom ettirish" games={rec} />
      <section>
        <div className="home-h"><h2>Ommabop o‘yinlar</h2></div>
        <div className="mosaic">
          {mosaicOrder().map(({ game, big }) => (
            <Tile key={game.id} game={game} big={big} />
          ))}
        </div>
      </section>
      <Row title="Ikki kishilik" href="/multiplayer" games={twoP} />
      <Row title="Sevimlilar" href="/my-games" games={fav} />
      <Row title="Yangi qo'shilgan" href="/discover?sort=new" games={fresh} />
      <section>
        <div className="home-h">
          <h2>Janrlar</h2>
        </div>
        <div className="catgrid">
          {CATEGORIES.filter((c) => counts[c.name]).map((c) => (
            <Link key={c.name} className="catcard" href={`/discover?cat=${encodeURIComponent(c.name)}`}>
              <span className="cdot" style={{ background: c.color }}>
                <Icon name={c.icon} />
              </span>
              <span>
                {c.name}
                <small>{counts[c.name]} ta o&apos;yin</small>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
