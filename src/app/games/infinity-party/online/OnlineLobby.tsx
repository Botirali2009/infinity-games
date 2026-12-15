"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { getCoins } from "@/games/infinity-party/core/coins";
import styles from "../lobby.module.css";
import { Icon } from "@/components/ui";
import { CHARACTERS, type CharacterId } from "@/games/infinity-party/config/characters";
import { MINI_GAMES, getMiniGame, type MiniGameId } from "@/games/infinity-party/config/minigames";
import { connect, errText, net, notice, savedName, useNet, type Difficulty, type Friend, type LobbyPlayer, type TourCfg } from "@/games/infinity-party/online/net";

const DIFFS: [Difficulty, string][] = [
  ["easy", "Oson"],
  ["medium", "O'rta"],
  ["hard", "Qiyin"],
];
const EMOTES = ["Salom!", "Zo'r!", "Tezroq!", "Voy!", "GG", "Kutib tur"];
const STATUS: Record<Friend["status"], string> = { online: "Onlayn", room: "Xonada", playing: "O'yinda", offline: "Oflayn" };
const CODE_LEN = 6;
const ALPHABET = /[ABCDEFGHJKMNPQRSTUVWXYZ23456789]/;
const charColor = (id: CharacterId) => CHARACTERS.find((c) => c.id === id)?.color ?? "#4388FF";
const lobbyImg = (id: CharacterId) => `/party/lobby/${id}.png`;
const thumb = (id: MiniGameId) => `/party/thumbs/${id}.jpg`;
const LS_CHAR = "ig_char";
const PLAY = "/games/infinity-party/online/play";
const SIZES: TourCfg["size"][] = [3, 5, 7];
/** o'yin sahifasiga avtomatik o'tilgan oxirgi o'yin (lobbiga qaytganda qayta otib yubormaslik uchun) */
let autoSeed: number | null = null;

function readChar(): CharacterId {
  try {
    const c = localStorage.getItem(LS_CHAR) as CharacterId | null;
    return c && CHARACTERS.some((x) => x.id === c) ? c : "bolt";
  } catch {
    return "bolt";
  }
}

async function copy(text: string, msg: string) {
  try {
    await navigator.clipboard.writeText(text);
    notice(msg, "ok");
  } catch {
    notice(text);
  }
}

export default function OnlineLobby() {
  const s = useNet();
  const params = useSearchParams();
  const router = useRouter();
  const [panel, setPanel] = useState(false);
  const joinTried = useRef<string | null>(null);

  useEffect(() => {
    connect();
  }, []);

  // ?join=KOD havolasi: ulanib bo'lgach xonaga kiradi
  useEffect(() => {
    const code = params.get("join")?.toUpperCase();
    if (!code || s.status !== "online" || s.room?.code === code || joinTried.current === code) return;
    joinTried.current = code;
    net.join(code, readChar()).then((r) => {
      if (!r.ok) notice(errText(r.error), "bad");
      router.replace("/games/infinity-party/online");
    });
  }, [params, s.status, s.room?.code, router]);

  // o'yin boshlanishi bilan hamma o'yin sahifasiga o'tadi
  const seed = s.match?.seed ?? null;
  useEffect(() => {
    if (seed === null || autoSeed === seed) return;
    autoSeed = seed;
    router.push(PLAY);
  }, [seed, router]);

  const needName = s.status === "online" && s.me && (!savedName() || s.me.name === "O'yinchi");

  return (
    <div className={`ol ${styles.shell}`}>
      <header className="ol-top">
        <Link className={styles.back} href="/games/infinity-party" aria-label="Orqaga"><Icon name="back" /></Link>
        <div className="ol-title">
          <h1>Onlayn xona</h1>
          <span className={`ol-net ${s.status}`}>
            <i />
            {s.status === "online" ? "Ulangan" : s.status === "connecting" ? "Ulanmoqda" : s.status === "offline" ? "Server bilan aloqa yo'q" : "Kutilmoqda"}
          </span>
        </div>
        {s.me && <Profile />}
        <button className="ta-ic ol-friends-btn" onClick={() => setPanel((v) => !v)} aria-label="Do'stlar" title="Do'stlar">
          <Icon name="users" />
          {s.incoming.length > 0 && <b className="ol-badge">{s.incoming.length}</b>}
        </button>
      </header>

      {s.status === "offline" && !s.me ? (
        <div className="ol-offline">
          <Icon name="cloudoff" />
          <div>
            <b>Onlayn server bilan aloqa yo&apos;q</b>
            <p className="muted">Internetni tekshiring. Server hali ishga tushirilmagan bo&apos;lishi ham mumkin. Bitta qurilmada o&apos;ynash har doim ishlaydi.</p>
          </div>
          <button className="btn sm" onClick={() => connect()}><Icon name="refresh" /> Qayta urinish</button>
        </div>
      ) : (
        <div className={`ol-grid ${styles.onlineGrid} ${panel ? "panel-open" : ""}`}>
          <main className="ol-main">
            {s.match && s.room?.phase === "playing" && <BackToMatch />}
            {s.room ? <Room onInvite={() => setPanel(true)} /> : <Home />}
          </main>
          <aside className="ol-side">
            <FriendsPanel onClose={() => setPanel(false)} />
          </aside>
        </div>
      )}

      {needName && <NameModal />}
      <Notices />
    </div>
  );
}

/* ---------------- profil ---------------- */

function Profile() {
  const { me } = useNet();
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState(me?.name ?? "");
  if (!me) return null;
  return (
    <div className="ol-profile">
      {edit ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await net.setName(name);
            setEdit(false);
          }}
        >
          <input value={name} maxLength={16} autoFocus onChange={(e) => setName(e.target.value)} aria-label="Ism" />
          <button className="ta-ic" aria-label="Saqlash"><Icon name="check" /></button>
        </form>
      ) : (
        <>
          <div className="t">
            <b>{me.name}</b>
            <button className="ol-code-mini" onClick={() => copy(me.uid, "Do'st kodingiz nusxalandi")} title="Do'st kodini nusxalash">
              #{me.uid} <Icon name="copy" />
            </button>
          </div>
          <button className="ta-ic" onClick={() => (setName(me.name), setEdit(true))} aria-label="Ismni o'zgartirish" title="Ismni o'zgartirish"><Icon name="edit" /></button>
        </>
      )}
    </div>
  );
}

function NameModal() {
  const [name, setName] = useState("");
  return (
    <div className="ol-modal">
      <form
        className="ol-card"
        onSubmit={async (e) => {
          e.preventDefault();
          if (name.trim().length < 2) return;
          await net.setName(name.trim());
        }}
      >
        <h2>Ismingiz</h2>
        <p className="muted">Do&apos;stlaringiz sizni shu ism bilan ko&apos;radi. Keyin o&apos;zgartirsa bo&apos;ladi.</p>
        <input className="ol-input" value={name} maxLength={16} autoFocus placeholder="Masalan: Botir" onChange={(e) => setName(e.target.value)} />
        <button className="btn pri" disabled={name.trim().length < 2}>Davom etish</button>
      </form>
    </div>
  );
}

/* ---------------- xonasiz holat ---------------- */

function Home() {
  const [code, setCode] = useState<string[]>(Array(CODE_LEN).fill(""));
  const [busy, setBusy] = useState<"create" | "join" | null>(null);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const full = code.every(Boolean);

  const put = (i: number, raw: string) => {
    const chars = raw.toUpperCase().split("").filter((c) => ALPHABET.test(c));
    if (!chars.length) return;
    const next = [...code];
    let j = i;
    for (const c of chars) {
      if (j >= CODE_LEN) break;
      next[j++] = c;
    }
    setCode(next);
    boxes.current[Math.min(j, CODE_LEN - 1)]?.focus();
  };

  const join = async () => {
    setBusy("join");
    const r = await net.join(code.join(""), readChar());
    setBusy(null);
    if (!r.ok) notice(errText(r.error), "bad");
  };

  const create = async () => {
    setBusy("create");
    const r = await net.create({ game: "sumo-push", difficulty: "medium", character: readChar() });
    setBusy(null);
    if (!r.ok) notice(errText(r.error), "bad");
  };

  return (
    <div className="ol-home">
      <div className="ol-hero">
        <div className="ol-hero-chars" aria-hidden="true">
          {CHARACTERS.map((c, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={c.id} src={lobbyImg(c.id)} alt="" style={{ animationDelay: `${i * 0.18}s` }} />
          ))}
        </div>
        <h2>Do&apos;stlar bilan bitta xonada</h2>
        <p className="muted">Xona yarating va kodni yuboring yoki do&apos;stingizni bir bosishda chaqiring. 4 kishigacha.</p>
      </div>
      <div className="ol-actions">
        <section className="ol-card ol-create">
          <span className="ol-ic"><Icon name="plus" /></span>
          <h3>Xona yaratish</h3>
          <p className="muted">Siz xona egasi bo&apos;lasiz: o&apos;yinni tanlaysiz va boshlaysiz.</p>
          <button className="btn pri" onClick={create} disabled={!!busy}>{busy === "create" ? "Yaratilmoqda…" : "Yaratish"}</button>
        </section>
        <section className="ol-card ol-join">
          <span className="ol-ic"><Icon name="users" /></span>
          <h3>Kod bilan kirish</h3>
          <form
            className="ol-otp"
            onSubmit={(e) => {
              e.preventDefault();
              if (full) join();
            }}
          >
            {code.map((c, i) => (
              <input
                key={i}
                ref={(el) => {
                  boxes.current[i] = el;
                }}
                value={c}
                inputMode="text"
                autoCapitalize="characters"
                autoComplete="off"
                aria-label={`${i + 1}-belgi`}
                onChange={(e) => (e.target.value ? put(i, e.target.value.slice(-CODE_LEN)) : setCode((x) => x.map((v, k) => (k === i ? "" : v))))}
                onPaste={(e) => {
                  e.preventDefault();
                  put(0, e.clipboardData.getData("text"));
                }}
                onKeyDown={(e) => {
                  if (e.key === "Backspace" && !c && i > 0) boxes.current[i - 1]?.focus();
                }}
              />
            ))}
          </form>
          <button className="btn" onClick={join} disabled={!full || !!busy}>{busy === "join" ? "Kirilmoqda…" : "Kirish"}</button>
        </section>
      </div>
    </div>
  );
}

/* ---------------- xona ---------------- */

function Room({ onInvite }: { onInvite: () => void }) {
  const s = useNet();
  const room = s.room!;
  const me = room.players.find((p) => p.id === s.you);
  const isHost = room.hostId === s.you;
  const others = room.players.filter((p) => p.id !== room.hostId);
  const readyN = others.filter((p) => p.ready).length;
  const tour = room.tour;
  const tourIncomplete = !!tour && tour.mode === "manual" && tour.games.length < tour.size;
  const pickable = MINI_GAMES.filter((g) => g.status === "ready" && g.players.max >= room.players.length);
  const setTour = (t: TourCfg | null) => net.tour(t);
  const toggleTourGame = (id: MiniGameId) => {
    if (!tour) return;
    const has = tour.games.includes(id);
    if (!has && tour.games.length >= tour.size) return notice(`${tour.size} ta o'yin tanlandi. Avval birini olib tashlang`);
    setTour({ ...tour, games: has ? tour.games.filter((g) => g !== id) : [...tour.games, id] });
  };
  const link = typeof window !== "undefined" ? `${window.location.origin}/games/infinity-party/online?join=${room.code}` : "";
  const slots = Array.from({ length: room.maxPlayers }, (_, i) => room.players.find((p) => p.slot === i) ?? null);
  const game = getMiniGame(room.game);
  const [changing, setChanging] = useState(false);

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Infinity Party", text: `Xonamga kir: ${room.code}`, url: link });
        return;
      } catch {
        /* bekor qilindi */
      }
    }
    copy(link, "Havola nusxalandi");
  };

  return (
    <div className={`ol-room ${styles.room}`}>
      <div className={styles.seats}>
      <div className={`ol-roombar ${styles.code}`}>
        <div className="ol-code">
          <small>Xona kodi</small>
          <b>{room.code}</b>
        </div>
        <button className="ta-ic" onClick={() => copy(room.code, "Kod nusxalandi")} aria-label="Kodni nusxalash"><Icon name="copy" /> Nusxa</button>
        <button className="ta-ic" onClick={share} aria-label="Havolani ulashish"><Icon name="share" /> Ulashish</button>

        <button className="ta-ic danger" onClick={() => net.leave()} aria-label="Xonadan chiqish" title="Xonadan chiqish"><Icon name="exit" /></button>
      </div>

      <div className={styles.playerStage}>
        <div className={styles.players}>
          {slots.map((p, i) => (p ? <Pad key={p.id} p={p} host={p.id === room.hostId} you={p.id === s.you} canKick={isHost && p.id !== s.you} /> : <EmptyPad key={`e${i}`} onInvite={onInvite} />))}
        </div>
        <div className="ol-emotes">
          {EMOTES.map((t, i) => (
            <button key={t} className="ol-emote" onClick={() => net.emote(i)}>{t}</button>
          ))}
        </div>
      </div>

      <details className={styles.character}><summary>Personaj</summary>
        <section>
          <div className="ol-chars">
            {CHARACTERS.map((c) => {
              const taken = room.players.some((p) => p.character === c.id && p.id !== s.you);
              const mine = me?.character === c.id;
              return (
                <button
                  key={c.id}
                  className={`ol-char ${mine ? "on" : ""}`}
                  style={{ ["--c" as string]: c.color }}
                  disabled={taken}
                  onClick={() => {
                    net.character(c.id);
                    try {
                      localStorage.setItem(LS_CHAR, c.id);
                    } catch {
                      /* e'tiborsiz */
                    }
                  }}
                  title={taken ? `${c.name} band` : c.name}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={lobbyImg(c.id)} alt="" />
                  <span>{c.name}</span>
                </button>
              );
            })}
          </div>
        </section>
      </details>
      </div>
      <section className={styles.gamePanel}>
        <div className={styles.wallet}><span className={styles.coin} aria-hidden="true" />{getCoins().toLocaleString("uz")}</div>
        <div className={styles.gameCover}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={thumb(room.game)} alt="" /><strong>{game.title}</strong>
        </div>
        {isHost && <button className={styles.soft} aria-expanded={changing} onClick={() => setChanging(!changing)}><Icon name="grid" /> O‘yinni almashtirish</button>}
        <label className={styles.switchRow}>Bo‘sh joylarga bot <input type="checkbox" role="switch" checked={room.players.length < 2 || (room.bots ?? true)} disabled={!isHost || room.players.length < 2 || typeof room.bots !== "boolean"} onChange={(e) => net.bots(e.target.checked)} /></label>
        {changing && isHost && <div className={styles.gameOptions}>
          <div className="ol-gamehead">
            <h3>O&apos;yin</h3>
            <div className="ol-seg" role="radiogroup" aria-label="Qiyinlik">
              {DIFFS.map(([d, l]) => (
                <button key={d} role="radio" aria-checked={room.difficulty === d} className={room.difficulty === d ? "on" : ""} disabled={!isHost} onClick={() => net.game(room.game, d)}>{l}</button>
              ))}
            </div>
          </div>
          {isHost && (
            <div className="ol-modes">
              <div className="ol-seg" role="radiogroup" aria-label="Rejim">
                <button role="radio" aria-checked={!tour} className={!tour ? "on" : ""} onClick={() => setTour(null)}>Bitta o&apos;yin</button>
                <button role="radio" aria-checked={!!tour} className={tour ? "on" : ""} onClick={() => !tour && setTour({ size: 5, mode: "random", games: [] })}><Icon name="crown" /> Turnir</button>
              </div>
              {tour && (
                <>
                  <div className="ol-seg" role="radiogroup" aria-label="O'yinlar soni">
                    {SIZES.map((n) => (
                      <button key={n} role="radio" aria-checked={tour.size === n} className={tour.size === n ? "on" : ""} onClick={() => setTour({ ...tour, size: n, games: tour.games.slice(0, n) })}>{n}</button>
                    ))}
                  </div>
                  <div className="ol-seg" role="radiogroup" aria-label="Tanlash">
                    <button role="radio" aria-checked={tour.mode === "random"} className={tour.mode === "random" ? "on" : ""} onClick={() => setTour({ ...tour, mode: "random", games: [] })}>Tasodifiy</button>
                    <button role="radio" aria-checked={tour.mode === "manual"} className={tour.mode === "manual" ? "on" : ""} onClick={() => setTour({ ...tour, mode: "manual" })}>Qo&apos;lda</button>
                  </div>
                </>
              )}
            </div>
          )}
          {isHost && !tour && (
            <div className="ol-games">
              {pickable.map((g) => (
                <button key={g.id} className={`ol-game ${room.game === g.id ? "on" : ""}`} onClick={() => { net.game(g.id); setChanging(false); }} title={g.summary}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumb(g.id)} alt="" loading="lazy" />
                  <span>{g.title}</span>
                </button>
              ))}
            </div>
          )}
          {isHost && tour?.mode === "manual" && (
            <>
              <p className="muted ol-hint">O&apos;yinlarni navbat bilan bosing: {tour.games.length}/{tour.size}</p>
              <div className="ol-games">
                {pickable.map((g) => {
                  const n = tour.games.indexOf(g.id);
                  return (
                    <button key={g.id} className={`ol-game ${n >= 0 ? "on" : ""}`} onClick={() => toggleTourGame(g.id)} title={g.summary}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={thumb(g.id)} alt="" loading="lazy" />
                      <span>{g.title}</span>
                      {n >= 0 && <b className="ol-order">{n + 1}</b>}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {tour && (tour.mode === "random" || !isHost) && <TourInfo tour={tour} />}
        </div>}
        {tour && !changing && <TourInfo tour={tour} />}
        <div className={styles.gameFooter}>
        {isHost ? (
          <>
            <span className="muted">
              {tourIncomplete
                ? `Turnir uchun yana ${tour!.size - tour!.games.length} ta o'yin tanlang`
                : others.length === 0
                  ? "Do'st chaqiring yoki botlar bilan boshlang"
                  : (
                    <span className="ol-readyn"><Icon name="check" /> {readyN}/{others.length}</span>
                  )}
            </span>
            <button
              className={styles.cta}
              disabled={tourIncomplete}
              onClick={async () => {
                const r = await net.start();
                if (!r.ok) notice(errText(r.error), "bad");
              }}
            >
              <Icon name="play" /> Boshlash
            </button>
          </>
        ) : (
          <>
            <span className="muted">{me?.ready ? "Xona egasi boshlashini kuting" : "Tayyorligingizni bildiring"}</span>
            <button className={me?.ready ? styles.soft : styles.cta} onClick={() => net.ready(!me?.ready)}>
              <Icon name={me?.ready ? "x" : "check"} /> {me?.ready ? "Bekor qilish" : "Tayyor"}
            </button>
          </>
        )}
        </div>
      </section>
    </div>
  );
}

function Pad({ p, host, you, canKick }: { p: LobbyPlayer; host: boolean; you: boolean; canKick: boolean }) {
  const { emotes } = useNet();
  const emote = emotes.find((e) => e.id === p.id);
  const color = charColor(p.character);
  return (
    <div className={styles.player} style={{ ["--c" as string]: color }}>
      <span className={styles.seatIndex}>{p.slot + 1}P</span>
      {emote && <div className="ol-bubble" key={emote.at}>{EMOTES[emote.e]}</div>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="ol-hero-img" src={lobbyImg(p.character)} alt={p.character} />
      <div className="ol-tag">
        {host && <span className="ol-crown" title="Xona egasi"><Icon name="crown" /></span>}
        <b>{p.name}</b>
        {you && <small>siz</small>}
      </div>
      <div className="ol-state">{host ? <span className="host">Ega</span> : p.ready ? <span className="ok"><Icon name="check" /> Tayyor</span> : <span className="wait">Kutmoqda</span>}</div>
      {canKick && (
        <button className="ol-kick" onClick={() => net.kick(p.id)} aria-label={`${p.name}ni chiqarish`} title="Xonadan chiqarish"><Icon name="x" /></button>
      )}
    </div>
  );
}

function EmptyPad({ onInvite }: { onInvite: () => void }) {
  return <button className={styles.emptyPlayer} onClick={onInvite} aria-label="Do‘st chaqirish">
    <Icon name="userplus" /><span>Kutilmoqda…</span>
  </button>;
}

/* ---------------- do'stlar ---------------- */

function FriendsPanel({ onClose }: { onClose: () => void }) {
  const s = useNet();
  const [code, setCode] = useState("");
  const [tab, setTab] = useState<"friends" | "requests">("friends");
  const inRoom = s.room?.players.map((p) => p.uid) ?? [];
  const sorted = useMemo(() => s.friends, [s.friends]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await net.addFriend(code.replace("#", "").trim());
    if (r.ok) {
      notice(r.friends ? `${r.name} endi do'stingiz` : `${r.name}ga so'rov yuborildi`, "ok");
      setCode("");
    } else notice(errText(r.error), "bad");
  };

  return (
    <div className="ol-card ol-friends">
      <div className="ol-fhead">
        <h3>Do&apos;stlar</h3>
        <button className="ta-ic ol-close" onClick={onClose} aria-label="Yopish"><Icon name="x" /></button>
      </div>
      <form className="ol-add" onSubmit={add}>
        <input className="ol-input" value={code} maxLength={9} placeholder="Do'st kodi, masalan K7MQ2XPA" onChange={(e) => setCode(e.target.value.toUpperCase())} aria-label="Do'st kodi" />
        <button className="ta-ic" disabled={code.replace("#", "").length < 8} aria-label="Qo'shish" title="Qo'shish"><Icon name="userplus" /></button>
      </form>
      {s.me && (
        <p className="ol-mycode">
          Sizning kodingiz: <button onClick={() => copy(s.me!.uid, "Do'st kodingiz nusxalandi")}>#{s.me.uid} <Icon name="copy" /></button>
        </p>
      )}
      <div className="ol-tabs">
        <button className={tab === "friends" ? "on" : ""} onClick={() => setTab("friends")}>Ro&apos;yxat {s.friends.length > 0 && <small>{s.friends.length}</small>}</button>
        <button className={tab === "requests" ? "on" : ""} onClick={() => setTab("requests")}>So&apos;rovlar {s.incoming.length > 0 && <b className="ol-badge">{s.incoming.length}</b>}</button>
      </div>
      {tab === "friends" ? (
        <ul className="ol-flist" id="ol-friend-list">
          {sorted.length === 0 && <li className="ol-empty muted">Hali do&apos;st yo&apos;q. Do&apos;stingizning kodini yozing yoki o&apos;zingiznikini yuboring.</li>}
          {sorted.map((f) => {
            const here = inRoom.includes(f.uid);
            const canInvite = !!s.room && s.room.phase === "lobby" && f.status !== "offline" && f.status !== "playing" && !here && s.room.players.length < s.room.maxPlayers;
            return (
              <li key={f.uid} className={`ol-friend ${f.status}`}>
                <span className="ol-av">{f.name.slice(0, 1).toUpperCase()}<i /></span>
                <div className="grow">
                  <b>{f.name}</b>
                  <small>{here ? "Shu xonada" : STATUS[f.status]}</small>
                </div>
                {canInvite && (
                  <button
                    className="btn sm pri"
                    onClick={async () => {
                      const r = await net.invite(f.uid);
                      notice(r.ok ? `${f.name}ga taklif yuborildi` : errText(r.error), r.ok ? "ok" : "bad");
                    }}
                  >
                    Chaqirish
                  </button>
                )}
                {!s.room && f.status === "room" && f.room && (
                  <button
                    className="btn sm"
                    onClick={async () => {
                      const r = await net.join(f.room!, readChar());
                      if (!r.ok) notice(errText(r.error), "bad");
                    }}
                  >
                    Qo&apos;shilish
                  </button>
                )}
                <button
                  className="ol-x"
                  onClick={() => {
                    if (confirmRemove(f.name)) net.remove(f.uid);
                  }}
                  aria-label={`${f.name}ni do'stlardan o'chirish`}
                  title="Do'stlardan o'chirish"
                >
                  <Icon name="trash" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="ol-flist">
          {s.incoming.length === 0 && s.outgoing.length === 0 && <li className="ol-empty muted">So&apos;rov yo&apos;q.</li>}
          {s.incoming.map((p) => (
            <li key={p.uid} className="ol-friend online">
              <span className="ol-av">{p.name.slice(0, 1).toUpperCase()}</span>
              <div className="grow">
                <b>{p.name}</b>
                <small>Do&apos;st bo&apos;lmoqchi</small>
              </div>
              <button className="ta-ic ok" onClick={() => net.accept(p.uid)} aria-label="Qabul qilish" title="Qabul qilish"><Icon name="check" /></button>
              <button className="ta-ic" onClick={() => net.decline(p.uid)} aria-label="Rad etish" title="Rad etish"><Icon name="x" /></button>
            </li>
          ))}
          {s.outgoing.map((p) => (
            <li key={p.uid} className="ol-friend offline">
              <span className="ol-av">{p.name.slice(0, 1).toUpperCase()}</span>
              <div className="grow">
                <b>{p.name}</b>
                <small>Javob kutilmoqda</small>
              </div>
              <button className="ta-ic" onClick={() => net.decline(p.uid)} aria-label="Bekor qilish" title="So'rovni bekor qilish"><Icon name="x" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// "O'chirish" tasodifan bosilmasligi uchun: ikkinchi bosishda o'chiradi
let pendingRemove: { name: string; at: number } | null = null;
function confirmRemove(name: string) {
  if (pendingRemove && pendingRemove.name === name && Date.now() - pendingRemove.at < 3000) {
    pendingRemove = null;
    return true;
  }
  pendingRemove = { name, at: Date.now() };
  notice(`${name}ni o'chirish uchun yana bir marta bosing`);
  return false;
}

/* ---------------- o'yin boshlanishi ---------------- */

/** Turnir sozlamasi: mehmonlar va tasodifiy rejimda */
function TourInfo({ tour }: { tour: TourCfg }) {
  return (
    <div className="ol-tour">
      <div className="ol-tour-head">
        <Icon name="crown" />
        <b>Turnir · {tour.size} ta o&apos;yin</b>
        <span className="muted">{tour.mode === "random" ? "O'yinlar tasodifiy tanlanadi" : `Qo'lda: ${tour.games.length}/${tour.size}`}</span>
      </div>
      {tour.mode === "manual" && tour.games.length > 0 && (
        <div className="ol-tour-list">
          {tour.games.map((id, i) => (
            <span key={id} title={getMiniGame(id).title}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumb(id)} alt="" />
              <b>{i + 1}</b>
            </span>
          ))}
        </div>
      )}
      <small className="muted">Har o&apos;yinda o&apos;rin uchun ochko: 4 · 3 · 2 · 1</small>
    </div>
  );
}

/** O'yin davom etmoqda: lobbiga chiqib ketgan o'yinchi qaytishi uchun */
function BackToMatch() {
  const s = useNet();
  const router = useRouter();
  if (!s.match) return null;
  const g = getMiniGame(s.match.game);
  return (
    <div className="ol-back">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={thumb(s.match.game)} alt="" />
      <div>
        <b>{s.match.tour ? `Turnir · ${s.match.tour.size} ta o'yin` : g.title}</b>
        <small className="muted">O&apos;yin davom etmoqda</small>
      </div>
      <button className="btn pri" onClick={() => router.push(PLAY)}><Icon name="play" /> O&apos;yinga qaytish</button>
    </div>
  );
}

/* ---------------- xabarlar ---------------- */

function Notices() {
  const { notices } = useNet();
  return (
    <div className="ol-notices" role="status">
      {notices.map((n) => (
        <div key={n.id} className={`ol-notice ${n.tone}`}>{n.text}</div>
      ))}
    </div>
  );
}
