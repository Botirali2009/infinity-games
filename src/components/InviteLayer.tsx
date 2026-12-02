"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "./ui";
import { getMiniGame } from "@/games/infinity-party/config/minigames";
import { connect, errText, hasIdentity, net, notice, useNet } from "@/games/infinity-party/online/net";

const LOBBY = "/games/infinity-party/online";

/**
 * Do'stdan kelgan takliflar saytning istalgan sahifasida chiqadi.
 * Ulanish faqat oldin onlayn xonaga kirgan brauzerda (shaxs saqlangan bo'lsa) ochiladi.
 */
export default function InviteLayer() {
  const s = useNet();
  const path = usePathname();
  const router = useRouter();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (hasIdentity()) connect({ quiet: true });
  }, []);
  useEffect(() => {
    if (!s.invites.length) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [s.invites.length]);

  const onLobby = path === LOBBY;
  return (
    <div className="inv-layer">
      {s.invites.map((inv) => {
        const left = Math.max(0, inv.expiresAt - now);
        return (
          <div className="inv-card" key={inv.from.uid + inv.code}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/party/lobby/${inv.from.character}.png`} alt="" />
            <div className="grow">
              <b>{inv.from.name}</b>
              <small>sizni xonaga chaqiryapti · {getMiniGame(inv.game)?.title ?? "Infinity Party"} · {inv.players}/4</small>
              <i className="inv-bar" style={{ width: `${(left / 30000) * 100}%` }} />
            </div>
            <button
              className="ta-ic ok"
              aria-label="Qabul qilish"
              title="Qabul qilish"
              onClick={async () => {
                const r = await net.join(inv.code);
                if (!r.ok) notice(errText(r.error), "bad");
                else if (!onLobby) router.push(LOBBY);
              }}
            >
              <Icon name="check" />
            </button>
            <button className="ta-ic" aria-label="Rad etish" title="Rad etish" onClick={() => net.dismissInvite(inv)}>
              <Icon name="x" />
            </button>
          </div>
        );
      })}
      {!onLobby &&
        s.notices.map((n) => (
          <div key={n.id} className={`ol-notice ${n.tone}`}>{n.text}</div>
        ))}
    </div>
  );
}
