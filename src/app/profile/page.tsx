"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon, SectionHeader, Thumb } from "@/components/ui";
import { getGame } from "@/lib/games";
import { useStore } from "@/lib/store";

/** Profil: hozircha ism, sevimlilar va oxirgi o'yinlar. To'liq statistika keyingi bosqichda (ma'lumot hozirdan yig'ilmoqda). */
export default function Profile() {
  const { favs, recent } = useStore();
  const [name, setName] = useState("Mehmon");
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    try {
      setName(localStorage.getItem("ig_name") || "Mehmon");
    } catch {
      /* brauzer xotirasi yopiq */
    }
    setAdmin(document.cookie.split("; ").includes("ig_adm=1"));
  }, []);
  const games = recent.map(getGame).filter((g) => !!g);
  return (
    <>
      <section className="prof">
        <div className="row" style={{ gap: 24, alignItems: "center" }}>
          <div className="avbig">∞</div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div className="eyebrow">Profil</div>
            <h1>{name}</h1>
            <p className="muted" style={{ marginTop: 8 }}>Ismni onlayn xonada o&apos;zgartirish mumkin.</p>
          </div>
          <Link className="btn" href="/games/infinity-party/online"><Icon name="users" /> Onlayn xona</Link>
        </div>
      </section>
      <div className="box">
        <h3>Statistika tez orada</h3>
        <p className="muted">
          O&apos;yinlar, g&apos;alabalar va turnirlar statistikasi keyingi yangilanishda chiqadi. Uning uchun qaysi o&apos;yin qancha o&apos;ynalgani va Infinity Party natijalari hozirdan saytimiz serveriga
          yozib borilmoqda (qurilmaning tasodifiy raqami bilan, boshqa hech kimga berilmaydi).
        </p>
      </div>
      <div className="kpis">
        <div className="kpi" style={{ ["--c" as string]: "var(--bad)" }}><small>Sevimlilar</small><b>{favs.length}</b><span>ta o&apos;yin</span></div>
        <div className="kpi"><small>Oxirgi o&apos;ynalgan</small><b>{games.length}</b><span>ta o&apos;yin</span></div>
      </div>
      {games.length > 0 && (
        <section>
          <SectionHeader title="Oxirgi o'yinlar" />
          <div className="list">
            {games.map((g) => (
              <Link key={g!.id} href={g!.route ?? `/play/${g!.id}`} className="li" style={{ textDecoration: "none", color: "inherit" }}>
                <Thumb game={g!} />
                <b className="grow">{g!.title}</b>
                <Icon name="play" />
              </Link>
            ))}
          </div>
        </section>
      )}
      {admin && (
        <div className="box">
          <h3>Admin panel</h3>
          <Link className="btn" href="/admin"><Icon name="shield" /> Adminni ochish</Link>
        </div>
      )}
    </>
  );
}
