"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui";
import { CHARACTERS, type CharacterId } from "@/games/infinity-party/config/characters";
import { MINI_GAMES, type MiniGameId } from "@/games/infinity-party/config/minigames";
import { lan, useLan, type LanMatch } from "@/games/infinity-party/online/lan";
import { onlineSession } from "@/games/infinity-party/online/session";
import type { Difficulty } from "@/games/infinity-party/core/match";

const CHAR_COLOR = Object.fromEntries(CHARACTERS.map((c) => [c.id, c.color])) as Record<string, string>;
const thumb = (id: MiniGameId) => `/party/thumbs/${id}.jpg`;
const DIFFS: { id: Difficulty; t: string }[] = [
  { id: "easy", t: "Oson" },
  { id: "medium", t: "O'rta" },
  { id: "hard", t: "Qiyin" },
];

const readLs = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const writeLs = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* */
  }
};

type Step =
  | { s: "menu" }
  | { s: "lobby" }
  | { s: "invite"; code: string | null; scan: boolean }
  | { s: "join-scan" }
  | { s: "join-answer"; code: string };

/** Internetsiz (bir Wi-Fi yoki tochka) o'yin: QR orqali ulanish va o'yin */
export default function LanPlay() {
  const st = useLan();
  const router = useRouter();
  const [step, setStep] = useState<Step>({ s: "menu" });
  const [name, setName] = useState("");
  const [char, setChar] = useState<CharacterId>("bolt");
  const [game, setGame] = useState<MiniGameId>("crazy-run");
  const [diff, setDiff] = useState<Difficulty>("medium");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(readLs("ig_name") ?? "");
    const c = readLs("ig_char") as CharacterId | null;
    if (c && CHARACTERS.some((x) => x.id === c)) setChar(c);
    return () => lan.leave();
  }, []);

  // mehmon ulandi — kutish xonasiga
  useEffect(() => {
    if (st.role === "guest" && st.connected && step.s === "join-answer") setStep({ s: "lobby" });
  }, [st.role, st.connected, step.s]);
  // host: yangi o'yinchi ulandi — taklif oynasi yopiladi
  const count = st.players.length;
  const prevCount = useRef(count);
  useEffect(() => {
    if (st.role === "host" && count > prevCount.current && step.s === "invite") setStep({ s: "lobby" });
    prevCount.current = count;
  }, [count, st.role, step.s]);

  const me = () => {
    const n = name.trim().slice(0, 16) || "O'yinchi";
    writeLs("ig_name", n);
    writeLs("ig_char", char);
    return n;
  };

  const run = async (fn: () => Promise<void>) => {
    setErr(null);
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Xato yuz berdi");
    } finally {
      setBusy(false);
    }
  };

  const openRoom = () => {
    lan.host(me(), char);
    setStep({ s: "lobby" });
  };
  const invite = () =>
    run(async () => {
      setStep({ s: "invite", code: null, scan: false });
      const code = await lan.invite();
      setStep({ s: "invite", code, scan: false });
    });
  const accept = (code: string) =>
    run(async () => {
      await lan.accept(code);
      setStep((o) => (o.s === "invite" ? { ...o, scan: false } : o));
    });
  const join = (code: string) =>
    run(async () => {
      const answer = await lan.join(code, me(), char);
      setStep({ s: "join-answer", code: answer });
    });
  const back = () => {
    lan.leave();
    setErr(null);
    setStep({ s: "menu" });
  };

  if (st.match) return <LanGame match={st.match} />;

  const isHost = st.role === "host";
  const pickable = MINI_GAMES.filter((g) => g.status === "ready" && g.players.max >= Math.max(1, st.players.length));

  return (
    <div className="lan">
      <div className="pbar">
        <div className="row">
          <button className="btn" onClick={() => (step.s === "menu" ? router.push("/games/infinity-party") : back())}>
            <Icon name="back" /> Orqaga
          </button>
          <div>
            <div className="ttl">Internetsiz o&apos;yin</div>
            <div className="muted" style={{ fontSize: 13, fontWeight: 600 }}>Bitta Wi-Fi yoki tochka</div>
          </div>
        </div>
      </div>

      {err && <p className="lan-err">{err}</p>}
      {st.error && <p className="lan-err">{st.error}</p>}

      {step.s === "menu" && (
        <section className="lan-card">
          <label className="lan-name">
            <span>Ism</span>
            <input value={name} maxLength={16} placeholder="O'yinchi" onChange={(e) => setName(e.target.value)} />
          </label>
          <div className="lan-chars" role="radiogroup" aria-label="Personaj">
            {CHARACTERS.map((c) => (
              <button key={c.id} role="radio" aria-checked={char === c.id} className={char === c.id ? "on" : ""} style={{ borderColor: char === c.id ? c.color : undefined }} onClick={() => setChar(c.id)} title={c.name}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/party/lobby/${c.id}.png`} alt={c.name} />
              </button>
            ))}
          </div>
          <div className="lan-two">
            <button className="lan-big" onClick={openRoom}>
              <Icon name="wifi" />
              <b>Xona ochish</b>
              <small>Tochkani yoqing</small>
            </button>
            <button className="lan-big" onClick={() => (setErr(null), setStep({ s: "join-scan" }))}>
              <Icon name="camera" />
              <b>Qo&apos;shilish</b>
              <small>Tochkaga ulaning</small>
            </button>
          </div>
        </section>
      )}

      {step.s === "lobby" && (
        <section className="lan-card">
          <h3>O&apos;yinchilar {st.players.length}/4</h3>
          <div className="lan-roster">
            {st.players.map((p) => (
              <div key={p.id} className="lan-p" style={{ borderColor: CHAR_COLOR[p.char] }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/party/lobby/${p.char}.png`} alt="" />
                <b style={{ color: CHAR_COLOR[p.char] }}>{p.name}</b>
                {p.host && <span className="lan-tag"><Icon name="crown" /></span>}
                {isHost && !p.host && (
                  <button className="sbtn" onClick={() => lan.kick(p.id)} aria-label="Chiqarish" title="Chiqarish"><Icon name="x" /></button>
                )}
              </div>
            ))}
            {isHost && st.players.length < 4 && (
              <button className="lan-p lan-add" onClick={invite} disabled={busy}>
                <Icon name="userplus" />
                <b>Qo&apos;shish</b>
              </button>
            )}
          </div>
          {isHost ? (
            <>
              <div className="ol-games">
                {pickable.map((g) => (
                  <button key={g.id} className={`ol-game ${game === g.id ? "on" : ""}`} onClick={() => setGame(g.id)} title={g.summary}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={thumb(g.id)} alt="" loading="lazy" />
                    <span>{g.title}</span>
                  </button>
                ))}
              </div>
              <div className="lan-go">
                <div className="ol-seg" role="radiogroup" aria-label="Botlar">
                  {DIFFS.map((d) => (
                    <button key={d.id} role="radio" aria-checked={diff === d.id} className={diff === d.id ? "on" : ""} onClick={() => setDiff(d.id)}>{d.t}</button>
                  ))}
                </div>
                <button className="btn pri" onClick={() => lan.start(game, diff)}><Icon name="play" /> Boshlash</button>
              </div>
            </>
          ) : (
            <p className="muted lan-wait">O&apos;yinni xona egasi boshlaydi</p>
          )}
        </section>
      )}

      {step.s === "invite" && (
        <section className="lan-card lan-qr-step">
          {!step.scan ? (
            <>
              <h3><span className="lan-n">1</span> Mehmon shu kodni skanerlasin</h3>
              {step.code ? <QrBox code={step.code} /> : <div className="lan-qr lan-qr-wait"><span className="spin" /></div>}
              <button className="btn pri" disabled={!step.code} onClick={() => setStep({ ...step, scan: true })}>
                <Icon name="camera" /> Keyingi: javobni skanerlash
              </button>
            </>
          ) : (
            <>
              <h3><span className="lan-n">2</span> Mehmon ekranidagi kodni skanerlang</h3>
              <Scanner onCode={accept} busy={busy} />
              <button className="btn" onClick={() => setStep({ ...step, scan: false })}><Icon name="qr" /> Kodni qayta ko&apos;rsatish</button>
            </>
          )}
          <button className="btn" onClick={() => setStep({ s: "lobby" })}>Bekor qilish</button>
        </section>
      )}

      {step.s === "join-scan" && (
        <section className="lan-card lan-qr-step">
          <h3><span className="lan-n">1</span> Xona egasi ekranidagi kodni skanerlang</h3>
          <Scanner onCode={join} busy={busy} />
        </section>
      )}

      {step.s === "join-answer" && (
        <section className="lan-card lan-qr-step">
          <h3><span className="lan-n">2</span> Endi xona egasi shu kodni skanerlasin</h3>
          <QrBox code={step.code} />
          <p className="muted lan-wait"><span className="spin" /> Ulanish kutilmoqda</p>
        </section>
      )}
    </div>
  );
}

/** QR kod va nusxa olish (kamerasiz qurilmalar uchun) */
function QrBox({ code }: { code: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let live = true;
    import("qrcode").then((Q) =>
      Q.toDataURL(code, { errorCorrectionLevel: "L", margin: 2, width: 560, color: { dark: "#0b0f1a", light: "#ffffff" } }).then((u) => live && setSrc(u)),
    );
    return () => {
      live = false;
    };
  }, [code]);
  const copy = () => {
    navigator.clipboard?.writeText(code).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => {},
    );
  };
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img className="lan-qr" src={src} alt="Ulanish kodi" /> : <div className="lan-qr lan-qr-wait"><span className="spin" /></div>}
      <button className="btn sm" onClick={copy}><Icon name={copied ? "check" : "copy"} /> {copied ? "Nusxalandi" : "Kodni nusxalash"}</button>
    </>
  );
}

/** Kamera bilan QR o'qish; kamera bo'lmasa matnni qo'yish */
function Scanner({ onCode, busy }: { onCode: (code: string) => void; busy: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [cam, setCam] = useState<"wait" | "on" | "off">("wait");
  const [text, setText] = useState("");
  const done = useRef(false);
  const cb = useRef(onCode);
  cb.current = onCode;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let live = true;
    done.current = false;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error();
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (!live || !video.current) return stream.getTracks().forEach((t) => t.stop());
        video.current.srcObject = stream;
        await video.current.play().catch(() => {});
        setCam("on");
        const jsQR = (await import("jsqr")).default;
        const cv = document.createElement("canvas");
        const ctx = cv.getContext("2d", { willReadFrequently: true })!;
        let last = 0;
        let lastCode = "";
        const tick = (t: number) => {
          if (!live) return;
          raf = requestAnimationFrame(tick);
          const v = video.current;
          if (done.current || !v || v.readyState < 2 || t - last < 120) return;
          last = t;
          const w = 640;
          const h = Math.round((v.videoHeight / v.videoWidth) * w) || 480;
          cv.width = w;
          cv.height = h;
          ctx.drawImage(v, 0, 0, w, h);
          const r = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
          // bir xil kodni qayta-qayta yubormaymiz (ekranda turgan QR har kadrda o'qiladi)
          if (r?.data?.startsWith("IGL1.") && r.data !== lastCode) {
            lastCode = r.data;
            done.current = true;
            navigator.vibrate?.(60);
            cb.current(r.data);
            // xato bo'lsa qayta skanerlash mumkin
            setTimeout(() => (done.current = false), 2500);
          }
        };
        raf = requestAnimationFrame(tick);
      } catch {
        if (live) setCam("off");
      }
    })();
    return () => {
      live = false;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="lan-scan">
      <div className={`lan-cam ${cam}`}>
        <video ref={video} playsInline muted />
        {cam === "wait" && <span className="spin" />}
        {cam === "off" && (
          <span className="lan-nocam">
            <Icon name="camera" />
            Kamera ochilmadi
          </span>
        )}
        {cam === "on" && <i className="lan-frame" />}
        {busy && <span className="lan-busy"><span className="spin" /></span>}
      </div>
      <div className="lan-paste">
        <input value={text} placeholder="yoki kodni qo'ying" onChange={(e) => setText(e.target.value)} />
        <button className="btn sm" disabled={!text.trim() || busy} onClick={() => onCode(text.trim())}><Icon name="check" /></button>
      </div>
    </div>
  );
}

/** O'yin: onlayn xonadagi bilan bir xil (host hisoblaydi, mehmon ko'radi), faqat aloqa to'g'ridan-to'g'ri */
function LanGame({ match }: { match: LanMatch }) {
  const st = useLan();
  const stage = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [portrait, setPortrait] = useState(false);
  const isHost = st.role === "host";

  useEffect(() => {
    if (!host.current) return;
    const players = match.players.slice(0, 4);
    const slotOf: Record<string, number> = {};
    players.forEach((p, i) => (slotOf[p.id] = i + 1));
    const mine = players.find((p) => p.id === st.myId)?.char ?? players[0].char;
    onlineSession.set({
      role: isHost ? "host" : "guest",
      game: match.game,
      difficulty: match.difficulty,
      tour: null,
      humans: players.map((p) => p.char),
      cosmetics: Object.fromEntries(players.map((p) => [p.char, p.equipment])),
      names: players.map((p) => p.name),
      slotOf,
      me: mine,
      exit: () => lan.end(),
    });
    let destroy: (() => void) | undefined;
    let cancelled = false;
    import("@/games/infinity-party/core/createGame").then(({ mount }) => {
      if (cancelled || !host.current) return;
      destroy = mount(host.current);
    });
    return () => {
      cancelled = true;
      destroy?.();
      onlineSession.set(null);
    };
    // o'yin davomida bir marta
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
  const exit = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    lan.end();
  };

  return (
    <>
      <div className="pbar">
        <div className="row">
          <button className="btn" onClick={exit}><Icon name="back" /> {isHost ? "O'yinni tugatish" : "Chiqish"}</button>
          <div className="ttl">Internetsiz o&apos;yin</div>
        </div>
        <div className="row">
          <button className="btn pri" onClick={fullscreen}><Icon name="expand" /> To&apos;liq ekran</button>
        </div>
      </div>
      <div className="stage-w party-stage" ref={stage}>
        <div ref={host} className="party-host" />
        {portrait && (
          <div className="party-rotate">
            <div className="party-phone" aria-hidden="true" />
            <b>Telefonni yotqizing</b>
            <button className="btn pri" onClick={fullscreen}><Icon name="expand" /> To&apos;liq ekranda o&apos;ynash</button>
          </div>
        )}
      </div>
    </>
  );
}
