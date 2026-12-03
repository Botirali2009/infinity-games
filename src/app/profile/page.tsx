"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon, SectionHeader, Thumb } from "@/components/ui";
import { getGame } from "@/lib/games";
import { useStore } from "@/lib/store";
import { account, ACCOUNT_ERRORS, connect, useNet } from "@/games/infinity-party/online/net";

/** Profil: hozircha ism, sevimlilar va oxirgi o'yinlar. To'liq statistika keyingi bosqichda (ma'lumot hozirdan yig'ilmoqda). */
export default function Profile() {
  const { favs, recent } = useStore();
  const [name, setName] = useState("Mehmon");
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    try {
      setName(localStorage.getItem("ig_name") || "Mehmon");
    } catch {
      /* brauzer xotirasi yopiq */
    }
    setAdmin(document.cookie.split("; ").includes("ig_adm=1"));
  }, []);
  const games = recent.map(getGame).filter((g) => !!g);
  return (
    <>
      <section className="prof">
        <div className="row" style={{ gap: 24, alignItems: "center" }}>
          <div className="avbig">∞</div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div className="eyebrow">Profil</div>
            <h1>{name}</h1>
            <p className="muted" style={{ marginTop: 8 }}>Ism va personajni Infinity Party ichidagi profilda yoki onlayn xonada o&apos;zgartirish mumkin.</p>
          </div>
          <Link className="btn" href="/games/infinity-party/online"><Icon name="users" /> Onlayn xona</Link>
        </div>
      </section>
      <AccountBox />
      <div className="box">
        <h3>Statistika</h3>
        <p className="muted">
          Infinity Party statistikasi o&apos;yinning o&apos;zida: bosh sahifadagi profil tugmasi. Saytdagi barcha o&apos;yinlar bo&apos;yicha umumiy statistika keyingi yangilanishda chiqadi;
          buning uchun qaysi o&apos;yin qancha o&apos;ynalgani hozirdan saytimiz serveriga yozib borilmoqda (qurilmaning tasodifiy raqami bilan, boshqa hech kimga berilmaydi).
        </p>
      </div>
      <div className="kpis">
        <div className="kpi" style={{ ["--c" as string]: "var(--bad)" }}><small>Sevimlilar</small><b>{favs.length}</b><span>ta o&apos;yin</span></div>
        <div className="kpi"><small>Oxirgi o&apos;ynalgan</small><b>{games.length}</b><span>ta o&apos;yin</span></div>
      </div>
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
      setMsg({ ok: true, text: mode === "create" ? "Hisob yaratildi. Boshqa qurilmada shu login va parol bilan kiring" : "Hisobga kirdingiz. Natijalar birlashtirildi" });
      if (mode === "login") setTimeout(() => location.reload(), 900);
    } else setMsg({ ok: false, text: ACCOUNT_ERRORS[r.error ?? ""] ?? "Xatolik yuz berdi" });
  };

  if (me?.login)
    return (
      <div className="box acc">
        <h3>Hisob</h3>
        <p>
          <b>@{me.login}</b> <span className="muted">· telefon va kompyuterda bitta profil: ism, personaj, do&apos;stlar va Infinity Party statistikasi</span>
        </p>
        <p className="muted" style={{ fontSize: 13 }}>Internetsiz o&apos;ynalgan o&apos;yinlar ham hisoblanadi va internet qaytganda hisobga qo&apos;shiladi.</p>
        <button
          className="btn"
          onClick={async () => {
            if (!confirm("Shu qurilmadan chiqilsinmi? Hisob va natijalar serverda qoladi")) return;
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
      <h3>Hisob</h3>
      <p className="muted">Login va parol qo&apos;ying: telefon va kompyuterda bitta profil bo&apos;ladi (ism, personaj, do&apos;stlar, statistika).</p>
      <div className="seg" role="tablist" style={{ margin: "12px 0" }}>
        <button role="tab" aria-selected={mode === "create"} className={mode === "create" ? "on" : ""} onClick={() => setMode("create")}>Hisob yaratish</button>
        <button role="tab" aria-selected={mode === "login"} className={mode === "login" ? "on" : ""} onClick={() => setMode("login")}>Hisobga kirish</button>
      </div>
      <form onSubmit={submit} className="acc-form">
        <input className="inp" placeholder="Login (masalan, botirali)" value={login} onChange={(e) => setLogin(e.target.value.toLowerCase())} autoComplete="username" required minLength={3} maxLength={20} pattern="[a-z0-9_]+" />
        <input className="inp" type="password" placeholder="Parol (kamida 6 belgi)" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete={mode === "create" ? "new-password" : "current-password"} required minLength={6} maxLength={64} />
        <button className="btn pri" type="submit" disabled={busy || status === "offline"}>{busy ? "Kuting..." : mode === "create" ? "Yaratish" : "Kirish"}</button>
      </form>
      {mode === "create" && <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>Shu qurilmadagi natijalar va do&apos;stlar yangi hisobda qoladi.</p>}
      {mode === "login" && <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>Shu qurilmadagi natijalar hisobdagilarga qo&apos;shiladi.</p>}
      {status === "offline" && <p style={{ color: "var(--bad)", fontWeight: 700, marginTop: 8 }}>Serverga ulanib bo&apos;lmadi. Internetni tekshiring</p>}
      {msg && <p style={{ color: msg.ok ? "var(--ok, #22cc4d)" : "var(--bad)", fontWeight: 700, marginTop: 8 }}>{msg.text}</p>}
    </div>
  );
}
