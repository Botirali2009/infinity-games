"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui";
import { useStore } from "@/lib/store";
import { usePlayTimer } from "@/lib/usePlayTimer";

type Phase = "loading" | "ready" | "error";

type LockableOrientation = ScreenOrientation & { lock?: (o: "landscape") => Promise<void>; unlock?: () => void };
const orientation = () => (typeof screen !== "undefined" ? (screen.orientation as LockableOrientation | undefined) : undefined);

const PREVIEWS = [
  { src: "/party/preview/poster.jpg", alt: "Infinity Party posteri" },
  { src: "/party/preview/crazy-run.jpg", alt: "Crazy Run konsepti" },
  { src: "/party/preview/gameplay.jpg", alt: "Crazy Run o'yin ekrani konsepti" },
  { src: "/party/preview/characters.jpg", alt: "Personajlar varag'i" },
  { src: "/party/preview/bolt.jpg", alt: "Bolt" },
  { src: "/party/preview/ray.jpg", alt: "Ray" },
  { src: "/party/preview/blaze.jpg", alt: "Blaze" },
  { src: "/party/preview/mint.jpg", alt: "Mint" },
];

/** Phaser faqat shu sahifada va faqat brauzerda yuklanadi (boshqa sahifalar bundle'iga kirmaydi). */
export default function PartyStage() {
  // natijalarni hisob bilan sinxronlash (internetsiz ham yoziladi, keyin yuboriladi)
  useEffect(() => {
    let stop: (() => void) | undefined;
    import("@/games/infinity-party/online/statsync").then((m) => (stop = m.startStatSync()));
    return () => stop?.();
  }, []);
  const stage = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [showGameLoader, setShowGameLoader] = useState(false);
  usePlayTimer("infinity-party", phase === "ready");
  const [attempt, setAttempt] = useState(0);
  const [isFs, setIsFs] = useState(false);
  const [portrait, setPortrait] = useState(false);
  const [onTitle, setOnTitle] = useState(false);
  const { toast, pushRecent } = useStore();
  const router = useRouter();

  useEffect(() => {
    if (phase === "ready") pushRecent("infinity-party");
    // faqat bir marta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => {
    const parent = host.current;
    const onTitleChange = (event: Event) => setOnTitle(Boolean((event as CustomEvent<boolean>).detail));
    parent?.addEventListener("party:title", onTitleChange);
    return () => parent?.removeEventListener("party:title", onTitleChange);
  }, []);

  useEffect(() => {
    const parent = host.current;
    if (!parent) return;
    let destroy: (() => void) | undefined;
    let cancelled = false;
    let timeout: number;
    const fail = () => {
      if (cancelled) return;
      cancelled = true;
      window.clearTimeout(timeout);
      destroy?.();
      setPhase("error");
    };
    const watch = () => {
      window.clearTimeout(timeout);
      timeout = window.setTimeout(fail, 45_000);
    };
    const onProgress = () => {
      if (cancelled) return;
      setShowGameLoader(true);
      watch();
    };
    setPhase("loading");
    setShowGameLoader(false);
    parent.addEventListener("party:load", onProgress);
    watch();
    import("@/games/infinity-party/core/createGame")
      .then(({ mount }) => {
        if (cancelled) return;
        const mode = new URLSearchParams(window.location.search).get("mode");
        destroy = mount(parent, mode === "local" ? mode : undefined, () => {
          if (cancelled) return;
          window.clearTimeout(timeout);
          setPhase("ready");
        });
      })
      .catch(fail);
    return () => {
      window.clearTimeout(timeout);
      parent.removeEventListener("party:load", onProgress);
      if (!cancelled) destroy?.();
      cancelled = true;
    };
  }, [attempt]);

  // o'yin ichidagi "Onlayn" tugmasi sayt sahifasiga o'tkazadi
  useEffect(() => {
    const on = (e: Event) => {
      const path = (e as CustomEvent<string>).detail;
      if (typeof path !== "string" || !path.startsWith("/")) return;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      router.push(path);
    };
    window.addEventListener("party:nav", on);
    return () => window.removeEventListener("party:nav", on);
  }, [router]);

  useEffect(() => {
    const on = () => {
      setIsFs(!!document.fullscreenElement);
      if (!document.fullscreenElement) orientation()?.unlock?.();
    };
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);

  // Telefonda o'yin faqat gorizontal holatda: tik holatda burish so'raladi.
  useEffect(() => {
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const check = () => setPortrait(touch && window.innerHeight > window.innerWidth);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const fullscreen = () => {
    const el = stage.current;
    if (!el?.requestFullscreen) return toast("To'liq ekran bu brauzerda ishlamaydi");
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
      return;
    }
    el.requestFullscreen()
      .then(() => {
        el.focus({ preventScroll: true });
        void orientation()?.lock?.("landscape")?.catch(() => {});
      })
      .catch(() => toast("To'liq ekran ruxsat etilmadi"));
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
          </div>
        </div>
        <div className="row">
          <OfflineButton />
          <Link className="btn" href="/games/infinity-party/lan" title="Internetsiz: bitta Wi-Fi yoki tochka"><Icon name="wifi" /> Internetsiz</Link>
          <Link className="btn" href="/games/infinity-party/online"><Icon name="globe" /> Onlayn xona</Link>
          <button className="btn pri" onClick={fullscreen}><Icon name="expand" /> To&apos;liq ekran</button>
        </div>
      </div>
      <div className={`stage-w party-stage${onTitle ? " party-stage-title" : ""}`} ref={stage} tabIndex={-1}>
        <div ref={host} className="party-host" />
        {(phase === "error" || (phase === "loading" && !showGameLoader)) && (
          <div className={phase === "loading" ? "party-load" : "slot"}>
            {phase === "loading" ? (
              <>
                {/* o'yinning o'z yuklash ekrani bilan bir xil: poster va chiziq — ikki bosqich bitta bo'lib ko'rinadi */}
                <div className="pl-bar"><i /></div>
                <b>YUKLANMOQDA</b>
              </>
            ) : (
              <>
                <h2 style={{ color: "var(--bad)" }}>Ishga tushmadi</h2>
                <p>Yuklash tugamadi. Qayta urinib ko‘ring.</p>
                <button className="btn sm" onClick={() => setAttempt((a) => a + 1)}>Qayta urinish</button>
              </>
            )}
          </div>
        )}
        {portrait && !onTitle && (
          <div className="party-rotate">
            <div className="party-phone" aria-hidden="true" />
            <b>Telefonni yotqizing</b>
            <span>O&apos;yin gorizontal holatda o&apos;ynaladi</span>
            {!isFs && <button className="btn pri" onClick={fullscreen}><Icon name="expand" /> To&apos;liq ekranda o&apos;ynash</button>}
          </div>
        )}
        <div className={`stage-ctl ${isFs ? "on" : ""}`}>
          <button className="sbtn" onClick={fullscreen} aria-label="To'liq ekrandan chiqish" title="Kichraytirish"><Icon name="shrink" /></button>
          <button className="sbtn" onClick={goBack} aria-label="O'yindan chiqish" title="Chiqish"><Icon name="x" /></button>
        </div>
      </div>
      {portrait && onTitle && (
        <div className="row">
          <span className="muted">Kattaroq ko‘rinish uchun telefonni yotqizing.</span>
          {!isFs && <button className="btn sm" onClick={fullscreen}><Icon name="expand" /> To‘liq ekran</button>}
        </div>
      )}
      <section className="party-info">
        <div className="box">
          <h3>O‘yin haqida</h3>
          <p>Do‘stlaringiz bilan poygaga tushing, arenada bellashing yoki turnirda kubok uchun kurashing. Yolg‘iz o‘ynasangiz, raqiblaringizni botlar to‘ldiradi.</p>
        </div>
        <div>
          <h3 className="party-h">Konsept rasmlar</h3>
          <div className="party-gallery">
            {PREVIEWS.map((p) => (
              <a key={p.src} href={p.src} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.src} alt={p.alt} loading="lazy" />
              </a>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

/** Infinity Party'ni qurilmaga yuklash: holatga qarab ikonka (yuklash / foiz / tayyor) */
function OfflineButton() {
  const { downloads, startDownload, cancelDownload, pwa } = useStore();
  const d = downloads["infinity-party"];
  if (!pwa.ready && !d) return null;
  if (d?.s === "done")
    return (
      <Link className="btn" href="/offline" title="Qurilmada saqlangan: internetsiz ishlaydi" aria-label="Offline tayyor">
        <Icon name="check" />
      </Link>
    );
  if (d?.s === "dl")
    return (
      <button className="btn" onClick={() => cancelDownload("infinity-party")} title="Bekor qilish" aria-label={`Yuklanmoqda ${d.p}%. Bekor qilish`}>
        <Icon name="x" /> {d.p}%
      </button>
    );
  return (
    <button className="btn" onClick={() => startDownload("infinity-party")} title="Internetsiz o'ynash uchun yuklab olish" aria-label="Yuklab olish">
      <Icon name="download" />
    </button>
  );
}
