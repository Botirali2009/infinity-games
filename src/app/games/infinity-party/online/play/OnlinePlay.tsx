"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui";
import { net, useNet } from "@/games/infinity-party/online/net";
import { onlineSession } from "@/games/infinity-party/online/session";

const LOBBY = "/games/infinity-party/online";

/**
 * Onlayn o'yin sahifasi. Xona egasining qurilmasida o'yin hisoblanadi va ekrani boshqalarga uzatiladi;
 * mehmonlar o'z joystigi yoki klaviaturasi bilan boshqaradi. O'yin tugasa yoki egasi chiqsa — lobbiga qaytadi.
 */
export default function OnlinePlay() {
  const { room, you, match } = useNet();
  const router = useRouter();
  const stage = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [portrait, setPortrait] = useState(false);
  const [isFs, setIsFs] = useState(false);
  const isHost = !!room && room.hostId === you;
  // o'yin boshlangan paytdagi holat: seans o'yin davomida o'zgarmaydi
  const started = useRef(false);

  const exit = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (isHost) net.end();
    router.replace(LOBBY);
  };
  const exitRef = useRef(exit);
  exitRef.current = exit;

  // xona yoki o'yin yo'q bo'lsa (sahifa yangilandi, egasi to'xtatdi) — lobbiga
  useEffect(() => {
    if (!room || !you || (!match && room.phase !== "playing")) router.replace(LOBBY);
  }, [room, you, match, router]);

  useEffect(() => {
    if (started.current || !room || !you || !match || !host.current) return;
    started.current = true;
    const ordered = [...room.players].sort((a, b) => (a.id === room.hostId ? -1 : b.id === room.hostId ? 1 : a.slot - b.slot)).slice(0, 4);
    const slotOf: Record<string, number> = {};
    ordered.forEach((p, i) => (slotOf[p.id] = i + 1));
    onlineSession.set({
      role: room.hostId === you ? "host" : "guest",
      game: match.game,
      difficulty: match.difficulty,
      tour: match.tour,
      humans: ordered.map((p) => p.character),
      slotOf,
      me: room.players.find((p) => p.id === you)?.character ?? ordered[0].character,
      exit: () => exitRef.current(),
    });
    let destroy: (() => void) | undefined;
    let cancelled = false;
    import("@/games/infinity-party/core/createGame").then(({ mount }) => {
      if (cancelled || !host.current) return;
      destroy = mount(host.current);
      setReady(true);
    });
    return () => {
      cancelled = true;
      destroy?.();
      onlineSession.set(null);
      started.current = false;
    };
    // faqat bir marta: o'yin davomida xona holati o'zgarsa qayta yuklanmaydi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!room, !!you, !!match]);

  useEffect(() => {
    const on = () => setIsFs(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);

  useEffect(() => {
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const check = () => setPortrait(touch && window.innerHeight > window.innerWidth);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const fullscreen = () => {
    const el = stage.current;
    if (!el?.requestFullscreen) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else
      el.requestFullscreen()
        .then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.("landscape"))
        .catch(() => {});
  };

  return (
    <>
      <div className="pbar">
        <div className="row">
          <button className="btn" onClick={exit}><Icon name="back" /> {isHost ? "O'yinni tugatish" : "Lobbiga"}</button>
          <div>
            <div className="ttl">Onlayn o&apos;yin</div>
            <div className="muted" style={{ fontSize: 13, fontWeight: 600 }}>
              {room ? `Xona ${room.code} · ${room.players.length} o'yinchi` : ""}
            </div>
          </div>
        </div>
        <div className="row">
          <button className="btn pri" onClick={fullscreen}><Icon name="expand" /> To&apos;liq ekran</button>
        </div>
      </div>
      <div className="stage-w party-stage" ref={stage}>
        <div ref={host} className="party-host" />
        {!ready && (
          <div className="slot">
            <div className="spin" />
            <h2>Yuklanmoqda</h2>
          </div>
        )}
        {portrait && (
          <div className="party-rotate">
            <div className="party-phone" aria-hidden="true" />
            <b>Telefonni yotqizing</b>
            <span>O&apos;yin gorizontal holatda o&apos;ynaladi</span>
            {!isFs && <button className="btn pri" onClick={fullscreen}><Icon name="expand" /> To&apos;liq ekranda o&apos;ynash</button>}
          </div>
        )}
        <div className={`stage-ctl ${isFs ? "on" : ""}`}>
          <button className="sbtn" onClick={fullscreen} aria-label="To'liq ekran" title="To'liq ekran"><Icon name="shrink" /></button>
          <button className="sbtn" onClick={exit} aria-label="Chiqish" title="Chiqish"><Icon name="x" /></button>
        </div>
      </div>
    </>
  );
}
