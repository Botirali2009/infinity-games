"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Empty, GameCard, Icon, PageHeader } from "@/components/ui";
import { CATEGORIES, GAMES, MODES } from "@/lib/games";

export default function Discover() {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [cat, setCat] = useState(params.get("cat") ?? "");
  const [mode, setMode] = useState("");
  const [dev, setDev] = useState("");
  const [off, setOff] = useState(false);
  const [sort, setSort] = useState(params.get("sort") ?? "pop");

  useEffect(() => {
    setQ(params.get("q") ?? "");
    setCat(params.get("cat") ?? "");
    setSort(params.get("sort") ?? "pop");
  }, [params]);

  const list = useMemo(() => {
    const ql = q.toLowerCase();
    return GAMES.filter(
      (g) =>
        (!ql || `${g.title} ${g.genre} ${g.modes.join(" ")}`.toLowerCase().includes(ql)) &&
        (!cat || g.genre === cat) &&
        (!mode || g.modes.includes(mode as never)) &&
        (!dev || g.devices.includes(dev as never)) &&
        (!off || g.offline),
    ).sort((a, b) => Number(!!b.entry) - Number(!!a.entry) || (sort === "new" ? b.added.localeCompare(a.added) : sort === "az" ? a.title.localeCompare(b.title) : b.plays - a.plays));
  }, [q, cat, mode, dev, off, sort]);

  const chip = (cur: string, set: (v: string) => void, v: string, label = v) => (
    <button key={v || "all"} className={`chp ${cur === v ? "on" : ""}`} onClick={() => set(v)}>
      {label || "Hammasi"}
    </button>
  );

  return (
    <>
      <PageHeader eyebrow="Katalog" title={cat || (sort === "new" ? "Yangi o'yinlar" : params.get("sort") === "pop" ? "Ommabop" : "Barcha o'yinlar")} desc="Janr, rejim va qurilma bo'yicha saralang." />
      <div className="filters">
        <div className="big-search">
          <Icon name="search" />
          <input className="inp" type="search" placeholder="O'yin nomi, janr yoki rejim" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Qidiruv" />
        </div>
        <div className="fr">
          <label className="l">Janr</label>
          <div className="chips">{chip(cat, setCat, "", "Hammasi")}{CATEGORIES.map((c) => chip(cat, setCat, c.name))}</div>
        </div>
        <div className="fr">
          <label className="l">Rejim</label>
          <div className="chips">{chip(mode, setMode, "", "Hammasi")}{MODES.map((m) => chip(mode, setMode, m))}</div>
        </div>
        <div className="fr">
          <label className="l">Qurilma</label>
          <div className="chips">
            {chip(dev, setDev, "", "Hammasi")}
            {chip(dev, setDev, "Desktop")}
            {chip(dev, setDev, "Mobile")}
            <button className={`chp ${off ? "on" : ""}`} onClick={() => setOff(!off)}>
              {off && <Icon name="check" />} Offline
            </button>
          </div>
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Saralash">
            <option value="pop">Ommabop</option>
            <option value="new">Yangi</option>
            <option value="az">A–Z</option>
          </select>
        </div>
      </div>
      <div>
        <div className="count" style={{ marginBottom: 14 }}>{list.length} ta o&apos;yin</div>
        {list.length ? (
          <div className="grid">{list.map((g) => <GameCard key={g.id} game={g} />)}</div>
        ) : (
          <Empty title="Hech narsa topilmadi">Qidiruv yoki filtrlarni o&apos;zgartiring.</Empty>
        )}
      </div>
    </>
  );
}
