"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { fileToAvatar, getAvatar, setAvatar } from "@/lib/avatar";
import { formatPlayTime as hm } from "@/lib/useLibrary";
import type { PlayTally } from "@/lib/usePlayTimer";
import { levelOf, loadStats, xpOf, type PartyStats } from "@/games/infinity-party/core/stats";
import { Icon, SectionHeader, Thumb } from "@/components/ui";
import { getGame } from "@/lib/games";
import { useStore } from "@/lib/store";
import { account, ACCOUNT_ERRORS, connect, net, useNet } from "@/games/infinity-party/online/net";

/** Profil: rasm, ism, hisob, sevimlilar va oxirgi o'yinlar. */
export default function Profile() {
  const { favs, recent, toast, google, library: { play, synced } } = useStore();
  const [googleError, setGoogleError] = useState("");
  useEffect(() => {
    const result = new URLSearchParams(location.search).get("google");
    if (result === "failed" || result === "cancelled") setGoogleError("Google orqali kirish yakunlanmadi. Yana urinib ko‘ring.");
  }, []);
  const [name, setName] = useState("Mehmon");
  const [avatar, setAv] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [admin, setAdmin] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    try {
      setName(localStorage.getItem("ig_name") || "Mehmon");
    } catch {
      /* brauzer xotirasi yopiq */
    }
    setAv(getAvatar());
    setAdmin(document.cookie.split("; ").includes("ig_adm=1"));
  }, []);

  const pick = async (f?: File) => {
    if (!f) return;
    try {
      const data = await fileToAvatar(f);
      setAvatar(data);
      setAv(data);
    } catch {
      toast("Rasmni ochib bo'lmadi");
    }
  };
  const saveName = () => {
    const v = draft.replace(/\s+/g, " ").trim().slice(0, 16);
    setEditing(false);
    if (v.length < 2 || v === name) return;
    try {
      localStorage.setItem("ig_name", v);
    } catch {
      /* */
    }
    setName(v);
    window.dispatchEvent(new Event("focus"));
    void net.setName(v);
  };
  const games = recent.map(getGame).filter((g) => !!g);
  return (
    <>
      <section className="prof">
        <div className="row" style={{ gap: 24, alignItems: "center" }}>
          <button className="avbig avedit" onClick={() => file.current?.click()} aria-label="Rasmni o'zgartirish" title="Rasmni o'zgartirish">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {avatar ? <img src={avatar} alt="" /> : "∞"}
            <span className="avcam"><Icon name="edit" /></span>
          </button>
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => void pick(e.target.files?.[0])} />
          <div style={{ flex: 1, minWidth: 220 }}>
            <div className="eyebrow">Profil</div>
            {editing ? (
              <form className="row" style={{ gap: 8 }} onSubmit={(e) => (e.preventDefault(), saveName())}>
                <input className="inp" autoFocus value={draft} maxLength={16} minLength={2} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setEditing(false)} aria-label="Ism" />
                <button className="btn pri" type="submit" aria-label="Saqlash"><Icon name="check" /></button>
                <button className="btn" type="button" onClick={() => setEditing(false)} aria-label="Bekor qilish"><Icon name="x" /></button>
              </form>
            ) : (
              <div className="row" style={{ gap: 10 }}>
                <h1>{name === "Mehmon" ? google?.profile?.name || name : name}</h1>
                <button className="btn sm" onClick={() => (setDraft(name === "Mehmon" ? "" : name), setEditing(true))} aria-label="Ismni o'zgartirish" title="Ismni o'zgartirish"><Icon name="edit" /></button>
              </div>
            )}
            {avatar && <button className="linkbtn" onClick={() => (setAvatar(null), setAv(null))}>Rasmni olib tashlash</button>}
          </div>
          <Link className="btn" href="/my-games"><Icon name="heart" /> Mening o‘yinlarim</Link>
        </div>
      </section>
      <section className="member-card">
        <div>
          <h2>{google?.profile ? "Infinity a’zosi" : "Shaxsiy Infinity profilingiz"}</h2>
          <p>{google?.profile
            ? (synced ? "O‘ynagan vaqtingiz qurilmalar bo‘yicha jamlandi." : "Hozir bu qurilmadagi o‘yin vaqti ko‘rsatilmoqda.")
            : "Google orqali kiring va bu brauzerdagi o‘ynagan vaqtingizni hisobingizga qo‘shing. O‘yinlar mehmonlar uchun ham ochiq."}</p>
          {googleError && <p role="status">{googleError}</p>}
        </div>
        {google?.profile ? (
          <button className="btn" onClick={async () => {
            try {
              const response = await fetch("/api/account", { method: "DELETE" });
              if (response.ok) location.replace("/profile");
              else toast("Hisobdan chiqib bo‘lmadi");
            } catch { toast("Hisobdan chiqib bo‘lmadi"); }
          }}><Icon name="exit" /> Chiqish</button>
        ) : google?.available ? (
          <a className="btn pri" href="/api/account/google/start">Google bilan kirish</a>
        ) : (
          <span className="muted">Google orqali kirish hozircha mavjud emas</span>
        )}
      </section>
      <ProfileStats favs={favs.length} play={play} />
      <AccountBox />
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

/** Hisob: login va parol. Telefon va kompyuterda bitta profil, do'stlar va Infinity Party statistikasi. */
function AccountBox() {
  const { me, status } = useNet();
  const [mode, setMode] = useState<"create" | "login">("create");
  const [login, setLogin] = useState("");
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    // natijalarni ham yuborib/olib qo'yamiz
    void connect({ quiet: true }).then(() => import("@/games/infinity-party/online/statsync").then((m) => m.syncStats()));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const r = mode === "create" ? await account.create(login, pass) : await account.login(login, pass);
    setBusy(false);
    if (r.ok) {
      setPass("");
      setMsg({ ok: true, text: mode === "create" ? "Hisob yaratildi" : "Hisobga kirdingiz" });
      if (mode === "login") setTimeout(() => location.reload(), 900);
    } else setMsg({ ok: false, text: ACCOUNT_ERRORS[r.error ?? ""] ?? "Xatolik yuz berdi" });
  };

  if (me?.login)
    return (
      <div className="box acc">
        <h3>Infinity Party hisobi</h3>
        <p style={{ marginBottom: 12 }}>
          <b>@{me.login}</b>
        </p>
        <button
          className="btn"
          onClick={async () => {
            if (!confirm("Shu qurilmadan chiqilsinmi?")) return;
            await account.logout();
            location.reload();
          }}
        >
          <Icon name="exit" /> Shu qurilmadan chiqish
        </button>
      </div>
    );

  return (
    <div className="box acc">
      <h3>Infinity Party hisobi</h3>
      <div className="seg" role="tablist" style={{ margin: "12px 0" }}>
        <button role="tab" aria-selected={mode === "create"} className={mode === "create" ? "on" : ""} onClick={() => setMode("create")}>Hisob yaratish</button>
        <button role="tab" aria-selected={mode === "login"} className={mode === "login" ? "on" : ""} onClick={() => setMode("login")}>Hisobga kirish</button>
      </div>
      <form onSubmit={submit} className="acc-form">
        <input className="inp" placeholder="Login (masalan, botirali)" value={login} onChange={(e) => setLogin(e.target.value.toLowerCase())} autoComplete="username" required minLength={3} maxLength={20} pattern="[a-z0-9_]+" />
        <input className="inp" type="password" placeholder="Parol (kamida 6 belgi)" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete={mode === "create" ? "new-password" : "current-password"} required minLength={6} maxLength={64} />
        <button className="btn pri" type="submit" disabled={busy || status === "offline"}>{busy ? "Kuting..." : mode === "create" ? "Yaratish" : "Kirish"}</button>
      </form>
      {status === "offline" && <p style={{ color: "var(--bad)", fontWeight: 700, marginTop: 8 }}>Internet yo&apos;q</p>}
      {msg && <p style={{ color: msg.ok ? "var(--ok, #22cc4d)" : "var(--bad)", fontWeight: 700, marginTop: 8 }}>{msg.text}</p>}
    </div>
  );
}

function ProfileStats({ favs, play }: { favs: number; play: PlayTally }) {
  const [party, setParty] = useState<PartyStats | null>(null);
  useEffect(() => { setParty(loadStats()); }, []);
  const list = Object.entries(play).sort((a, b) => b[1].ms - a[1].ms);
  const total = list.reduce((s, [, g]) => s + g.ms, 0);
  const sessions = list.reduce((s, [, g]) => s + g.n, 0);
  const lv = party ? levelOf(xpOf(party)) : null;
  return (
    <>
      <div className="kpis">
        <div className="kpi"><small>O&apos;ynalgan vaqt</small><b>{hm(total)}</b><span>{sessions} marta</span></div>
        <div className="kpi" style={{ ["--c" as string]: "var(--p2)" }}><small>O&apos;yinlar</small><b>{list.length}</b><span>xil o&apos;yin</span></div>
        <div className="kpi" style={{ ["--c" as string]: "var(--warn)" }}><small>Infinity Party</small><b>{lv ? `${lv.level}-daraja` : "—"}</b><span>{party ? `${party.myWins} g'alaba · ${party.tours.myChamps} kubok` : ""}</span></div>
        <div className="kpi" style={{ ["--c" as string]: "var(--bad)" }}><small>Sevimlilar</small><b>{favs}</b><span>ta o&apos;yin</span></div>
      </div>
      {list.length > 0 && (
        <section>
          <SectionHeader title="Ko'p o'ynaganlarim" />
          <div className="list">
            {list.slice(0, 6).map(([id, g]) => {
              const game = getGame(id);
              if (!game) return null;
              const pct = total ? Math.round((g.ms / total) * 100) : 0;
              return (
                <Link key={id} href={game.route ?? `/play/${id}`} className="li" style={{ textDecoration: "none", color: "inherit" }}>
                  <Thumb game={game} />
                  <div className="grow">
                    <b>{game.title}</b>
                    <div className="bar" style={{ marginTop: 6, maxWidth: 260 }}><i style={{ width: `${Math.max(4, pct)}%` }} /></div>
                  </div>
                  <span className="muted" style={{ fontWeight: 700 }}>{hm(g.ms)} · {g.n} marta</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}
