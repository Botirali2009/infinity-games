"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui";
import { useStore } from "@/lib/store";

type Phase = "loading" | "ready" | "error";

/** Phaser faqat shu sahifada va faqat brauzerda yuklanadi (boshqa sahifalar bundle'iga kirmaydi). */
export default function PartyStage() {
  const stage = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [attempt, setAttempt] = useState(0);
  const [isFs, setIsFs] = useState(false);
  const { toast, pushRecent } = useStore();
  const router = useRouter();

  useEffect(() => {
    pushRecent("infinity-party");
    // faqat bir marta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let destroy: (() => void) | undefined;
    let cancelled = false;
    setPhase("loading");
    import("@/games/infinity-party/core/createGame")
      .then(({ mount }) => {
        if (cancelled || !host.current) return;
        destroy = mount(host.current);
        setPhase("ready");
      })
      .catch(() => !cancelled && setPhase("error"));
    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [attempt]);

  useEffect(() => {
    const on = () => setIsFs(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);

  const fullscreen = () => {
    const el = stage.current;
    if (!el?.requestFullscreen) return toast("To'liq ekran bu brauzerda ishlamaydi");
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else el.requestFullscreen().catch(() => toast("To'liq ekran ruxsat etilmadi"));
  };

  const goBack = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (window.history.length > 1) router.back();
    else router.push("/");
  };

  return (
    <>
      <div className="pbar">
        <div className="row">
          <button className="btn" onClick={goBack}><Icon name="back" /> Orqaga</button>
          <div>
            <div className="ttl">Infinity Party</div>
            <div className="muted" style={{ fontSize: 13, fontWeight: 600 }}>Ishlab chiqilmoqda · PHASE 1</div>
          </div>
        </div>
        <div className="row">
          <button className="btn pri" onClick={fullscreen}><Icon name="expand" /> To&apos;liq ekran</button>
        </div>
      </div>
      <div className="stage-w party-stage" ref={stage}>
        <div ref={host} className="party-host" />
        {phase !== "ready" && (
          <div className="slot">
            {phase === "loading" ? (
              <>
                <div className="spin" />
                <h2>Yuklanmoqda</h2>
              </>
            ) : (
              <>
                <h2 style={{ color: "var(--bad)" }}>Ishga tushmadi</h2>
                <p>O&apos;yin dvigatelini yuklab bo&apos;lmadi.</p>
                <button className="btn sm" onClick={() => setAttempt((a) => a + 1)}>Qayta urinish</button>
              </>
            )}
          </div>
        )}
        <div className={`stage-ctl ${isFs ? "on" : ""}`}>
          <button className="sbtn" onClick={goBack} aria-label="O'yindan chiqish"><Icon name="x" /> <span>Chiqish</span></button>
          <button className="sbtn" onClick={fullscreen} aria-label="To'liq ekrandan chiqish"><Icon name="expand" /> <span>Kichraytirish</span></button>
        </div>
      </div>
    </>
  );
}
