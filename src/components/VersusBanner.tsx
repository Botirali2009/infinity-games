"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import { Icon, Keys } from "./ui";

export default function VersusBanner({ compact = false }: { compact?: boolean }) {
  const { openModal } = useStore();
  if (compact)
    return (
      <section className="vs" style={{ minHeight: 240 }}>
        <div className="side-a">
          <div className="eyebrow" style={{ color: "#cfe0ff" }}>Player 1</div>
          <div className="big">Ikki</div>
          <p style={{ color: "#cfe0ff", maxWidth: "34ch" }}>Bitta ekran, bitta klaviatura. Hech qanday ulanish kerak emas.</p>
        </div>
        <div className="side-b">
          <div className="eyebrow" style={{ color: "#e1d9ff" }}>Player 2</div>
          <div className="big">kishilik</div>
          <div className="row">
            <Link className="btn lt" href="/games/infinity-party?mode=local"><Icon name="users" /> Bitta qurilmada</Link>
            <Link className="btn" href="/games/infinity-party/lan"><Icon name="wifi" /> LAN</Link>
            <Link className="btn" href="/games/infinity-party/online"><Icon name="globe" /> Online</Link>
          </div>
        </div>
        <div className="cut" />
        <div className="mid"><span>VS</span></div>
      </section>
    );
  return (
    <section className="vs">
      <div className="side-a">
        <div className="eyebrow" style={{ color: "#cfe0ff" }}>Player 1</div>
        <div className="big">Bitta<br />ekran</div>
        <Keys keys={["W", "A", "S", "D"]} />
        <div className="row" style={{ marginTop: 8 }}>
          <Link className="btn lt" href="/multiplayer"><Icon name="users" /> Do&apos;st bilan o&apos;ynash</Link>
        </div>
      </div>
      <div className="side-b">
        <div className="eyebrow" style={{ color: "#e1d9ff" }}>Player 2</div>
        <div className="big">Ikki<br />o&apos;yinchi</div>
        <Keys keys={["↑", "←", "↓", "→"]} />
        <div className="row" style={{ marginTop: 8 }}>
          <button className="btn" onClick={() => openModal({ type: "room" })}><Icon name="wifi" /> Xona yaratish</button>
        </div>
      </div>
      <div className="cut" />
      <div className="mid"><span>VS</span></div>
    </section>
  );
}
