"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { isMuted, setMuted } from "@/games/infinity-party/core/sfx";

import { Icon, PageHeader } from "@/components/ui";
import { useStore } from "@/lib/store";

export default function Settings() {
  const { settings, setSetting, clearLocal, toast } = useStore();
  const [partySound, setPartySound] = useState(true);
  useEffect(() => { setPartySound(!isMuted()); }, []);
  const tg = (k: keyof typeof settings, t: string, s: string) => (
    <div className="li">
      <div className="grow"><b>{t}</b><div className="muted" style={{ fontSize: 13 }}>{s}</div></div>
      <button className={`tg ${settings[k] ? "on" : ""}`} role="switch" aria-checked={settings[k]} aria-label={t} onClick={() => setSetting(k, !settings[k])} />
    </div>
  );
  return (
    <>
      <PageHeader eyebrow="Sozlash" title="Sozlamalar" />
      <div className="two">
        <div className="box"><h3>Umumiy</h3><div className="list">{(
          <div className="li">
            <div className="grow"><b>Infinity Party ovozi</b><div className="muted">O‘yin ichidagi ovoz effektlari</div></div>
            <button className={`tg ${partySound ? "on" : ""}`} role="switch" aria-checked={partySound} aria-label="Infinity Party ovozi" onClick={() => {
              setMuted(partySound);
              setPartySound(!partySound);
            }} />
          </div>
        )}{tg("big", "Katta tugmalar", "Teginish uchun qulay")}{tg("still", "Animatsiyani kamaytirish", "Harakatlarni o'chiradi")}</div></div>
        <div className="box">
          <h3>Qurilma</h3>
          <p className="muted">Yuklangan o‘yinlarni Offline kutubxonada boshqaring.</p>
          <Link className="btn" href="/offline" style={{ marginTop: 12 }}><Icon name="download" /> Offline kutubxona</Link>
        </div>
      </div>
      <div className="two">
        <div className="box"><h3>Saqlash</h3><p className="muted" style={{ marginBottom: 14 }}>Sevimlilar va so&apos;nggi o&apos;yinlar shu brauzerda saqlanadi.</p><button className="btn dang" onClick={() => { clearLocal(); toast("Tozalandi"); }}>Mahalliy ma&apos;lumotni tozalash</button></div>
        <div className="box"><h3>Hisob</h3><Link className="btn" href="/profile"><Icon name="users" /> Profil va hisob</Link></div>
      </div>
    </>
  );
}
