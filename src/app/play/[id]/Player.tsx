"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Controls, Cover, FavButton, Icon, Thumb } from "@/components/ui";
import { GAMES, getGame, type Game } from "@/lib/games";
import { useStore } from "@/lib/store";

type Phase = "ready" | "loading" | "error";

export default function Player({ id }: { id: string }) {
  const g = getGame(id) as Game;
  const { pushRecent, openModal, toast } = useStore();
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [phase, setPhase] = useState<Phase>(g.entry ? "loading" : "ready");
  const [reload, setReload] = useState(0);
  // iframe faqat brauzerda yaratiladi: load hodisasi React ulangandan keyin keladi.
  const [mounted, setMounted] = useState(false);
  const router = useRouter();
  useEffect(() => setMounted(true), []);
  const external = !!g.entry?.startsWith("http");
  const [isFs, setIsFs] = useState(false);
  useEffect(() => {
    const on = () => setIsFs(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  const goBack = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (window.history.length > 1) router.back();
    else router.push(`/games/${id}`);
  };
  const next = GAMES.filter((x) => x.id !== id && x.entry).slice(0, 5);

  // iframe React ulanishidan oldin yuklanib bo'lishi mumkin: holatni qo'lda tekshiramiz.
  useEffect(() => {
    const f = frame.current;
    if (!f) return;
    try {
      if (f.contentDocument?.readyState === "complete" && f.contentDocument.URL !== "about:blank") {
        setPhase("ready");
        f.contentWindow?.focus();
      }
    } catch {
      /* boshqa origin: onLoad kutiladi */
    }
  }, [reload]);

  useEffect(() => {
    pushRecent(id);
    // pushRecent har renderda yangi; faqat o'yin almashganda ishlasin
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const fullscreen = () => {
    const el = stage.current;
    if (!el?.requestFullscreen) return toast("To'liq ekran bu brauzerda ishlamaydi");
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else el.requestFullscreen().catch(() => toast("To'liq ekran ruxsat etilmadi"));
  };

  return (
    <>
      <div className="pbar">
        <div className="row">
          <button className="btn" onClick={goBack}><Icon name="back" /> Orqaga</button>
          <div>
            <div className="ttl">{g.title}</div>
            <div className="muted" style={{ fontSize: 13, fontWeight: 600 }}>{g.modes.join(" · ")}</div>
          </div>
        </div>
        <div className="row">
          <FavButton id={id} className="ic-btn" />
          <button className="ic-btn" onClick={() => openModal({ type: "report", gameId: id })} aria-label="Shikoyat"><Icon name="flag" /></button>
          <button className="btn pri" onClick={fullscreen}><Icon name="expand" /> To&apos;liq ekran</button>
        </div>
      </div>
      <div className="pl">
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className={`stage-w ${g.aspect === "4/3" ? "r43" : ""}`} ref={stage}>
            <Cover game={g} wide />
            {mounted && g.entry && phase !== "error" && (
              // O'yin o'z papkasidan iframe ichida ishlaydi. allow-same-origin: o'yin localStorage'dan foydalana olishi uchun.
              <iframe
                key={reload}
                ref={frame}
                className="game-frame"
                src={g.entry}
                title={g.title}
                sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-popups"
                allow="fullscreen; gamepad; autoplay"
                allowFullScreen
                onLoad={(e) => {
                  setPhase("ready");
                  // klaviatura darhol o'yinga borsin
                  e.currentTarget.contentWindow?.focus();
                }}
                onError={() => setPhase("error")}
                style={{ visibility: phase === "ready" ? "visible" : "hidden" }}
              />
            )}
            {(!g.entry || phase !== "ready") && (
              <div className="slot">
                {phase === "loading" ? (
                  <>
                    <div className="spin" />
                    <h2>Yuklanmoqda</h2>
                    <p>O&apos;yin fayllari tayyorlanmoqda…</p>
                  </>
                ) : phase === "error" ? (
                  <>
                    <h2 style={{ color: "var(--bad)" }}>Ishga tushmadi</h2>
                    <p>O&apos;yin fayllarini ochib bo&apos;lmadi. Qayta urinib ko&apos;ring.</p>
                    <button className="btn sm" onClick={() => { setPhase("loading"); setReload((r) => r + 1); }}>Qayta urinish</button>
                  </>
                ) : (
                  <>
                    <div className="ring"><div><Icon name="code" /></div></div>
                    <h2>{g.title}</h2>
                    <p>Bu o&apos;yin tez orada qo&apos;shiladi. Hozircha katalogdagi boshqa o&apos;yinlarni o&apos;ynab turing.</p>
                    <div style={{ width: "100%", maxWidth: 520, textAlign: "left" }}><Controls game={g} /></div>
                  </>
                )}
              </div>
            )}
            {!g.entry && <span className="tag stage-tl" style={{ background: "rgba(5,7,13,.6)" }}>Tez orada</span>}
            {/* To'liq ekranda: pastki burchakda chiqish tugmalari (o'yinning o'z menyusi tepada bo'ladi) */}
            <div className={`stage-ctl ${isFs ? "on" : ""}`}>
              <button className="sbtn" onClick={goBack} aria-label="O'yindan chiqish"><Icon name="x" /> <span>Chiqish</span></button>
              <button className="sbtn" onClick={fullscreen} aria-label={isFs ? "To'liq ekrandan chiqish" : "To'liq ekran"}><Icon name="expand" /> <span>{isFs ? "Kichraytirish" : "To'liq ekran"}</span></button>
            </div>
          </div>
          {external && (
            <p className="muted" style={{ fontSize: 13 }}>
              Bu Scratch o&apos;yini TurboWarp orqali ochiladi va internet talab qiladi. Muallif: {g.source?.author}.{" "}
              <a href={g.source?.url} target="_blank" rel="noopener noreferrer" style={{ color: "var(--p1)" }}>Scratch sahifasi</a>
            </p>
          )}
          <div className="ad" style={{ minHeight: 90 }}>Reklama o&apos;rni · o&apos;yin maydonidan tashqarida</div>
        </div>
        <aside className="box">
          <h3>Keyingi o&apos;yin</h3>
          <div className="list">
            {next.map((x) => (
              <Link key={x.id} className="mini" href={`/games/${x.id}`} style={{ textDecoration: "none" }}>
                <Thumb game={x} />
                <div>
                  <b>{x.title}</b>
                  <span className="muted" style={{ fontSize: 12.5, fontWeight: 600 }}>{x.modes.slice(0, 2).join(" · ")}</span>
                </div>
              </Link>
            ))}
          </div>
        </aside>
      </div>
    </>
  );
}
