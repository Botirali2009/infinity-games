"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { INFINITY_LOGO } from "@/lib/cover";
import { CATEGORIES, GAMES, isPlayable } from "@/lib/games";
import { Icon, Thumb } from "./ui";
import Modals from "./Modals";
import InviteLayer from "./InviteLayer";
import { useStore } from "@/lib/store";
import { applyUpdate, install, isIOS } from "@/lib/pwa";

const SITE_NAV = [
  ["/", "Bosh sahifa", "home"],
  ["/discover?sort=new", "Yangi o'yinlar", "bolt"],
  ["/discover?sort=pop", "Ommabop", "trophy"],
  ["/multiplayer", "2 kishilik", "users"],
  ["/my-games", "Sevimlilar", "heart"],
  ["/offline", "Offline", "download"],
] as const;
const ADMIN_NAV = [
  ["/admin", "Panel", "dash"],
  ["/admin/games", "O'yinlar", "grid"],
  ["/admin/licenses", "Litsenziya", "lic"],
  ["/admin/ads", "Reklama", "ad"],
  ["/admin/reports", "Shikoyatlar", "flag"],
  ["/admin/stats", "Statistika", "dash"],
] as const;
const BOTTOM = [
  ["/", "Bosh", "home"],
  ["/offline", "Offline", "download"],
  ["/multiplayer", "2P", "users"],
  ["/my-games", "Sevimli", "heart"],
  ["/profile", "Profil", "user"],
] as const;

const Logo = ({ text = true, id = "lgI" }: { text?: boolean; id?: string }) => (
  <Link className="logo" href="/" aria-label="INFINITY GAMES">
    <span dangerouslySetInnerHTML={{ __html: INFINITY_LOGO.replaceAll("lgI", id) }} style={{ display: "contents" }} />
    {text && (
      <div>
        <b>
          INFINITY
          <br />
          <em>GAMES</em>
        </b>
        <small>Play beyond limits</small>
      </div>
    )}
  </Link>
);

/** Joriy manzil (path + query) bilan havolani solishtiradi */
function useActive() {
  const path = usePathname();
  const params = useSearchParams();
  return (href: string) => {
    const [p, q] = href.split("?");
    if (p === "/") return path === "/";
    if (p === "/admin") return path === "/admin";
    if (!path.startsWith(p)) return false;
    if (!q) return p !== "/discover" || (!params.get("sort") && !params.get("cat"));
    return q.split("&").every((kv) => {
      const [k, v] = kv.split("=");
      return params.get(k) === decodeURIComponent(v);
    });
  };
}

function SideNav() {
  const path = usePathname();
  const isActive = useActive();
  const isAdmin = path.startsWith("/admin");
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    GAMES.filter(isPlayable).forEach((g) => (c[g.genre] = (c[g.genre] ?? 0) + 1));
    return c;
  }, []);
  const link = (href: string, label: string, icon: string) => (
    <Link key={href} href={href} className={`nl ${isActive(href) ? "on" : ""}`}>
      <Icon name={icon} />
      <span>{label}</span>
    </Link>
  );

  if (isAdmin)
    return (
      <>
        <Logo />
        <div className="nav-h">Admin panel</div>
        {ADMIN_NAV.map(([h, l, i]) => link(h, l, i))}
        <div className="grow" />
        {link("/", "Saytga qaytish", "back")}
      </>
    );

  return (
    <>
      <Logo />
      {SITE_NAV.map(([h, l, i]) => link(h, l, i))}
      <div className="nav-h">Janrlar</div>
      {CATEGORIES.filter((c) => counts[c.name]).map((c) => {
        const href = `/discover?cat=${encodeURIComponent(c.name)}`;
        return (
          <Link key={c.name} href={href} className={`nl cat-l ${isActive(href) ? "on" : ""}`}>
            <span className="cdot" style={{ background: c.color }}>
              <Icon name={c.icon} />
            </span>
            <span>{c.name}</span>
            <span className="cnt">{counts[c.name]}</span>
          </Link>
        );
      })}
      <div className="grow" />
      <div className="side-foot">
        <Link href="/profile">Profil</Link>
        <Link href="/settings">Sozlamalar</Link>
        <Link href="/offline">Offline</Link>
      </div>
    </>
  );
}

function SearchBox() {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const results = useMemo(() => {
    const ql = q.trim().toLowerCase();
    if (!ql) return [];
    return GAMES.filter((g) => isPlayable(g) && `${g.title} ${g.genre}`.toLowerCase().includes(ql)).slice(0, 6);
  }, [q]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName ?? "").toUpperCase();
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(tag)) {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    ref.current?.blur();
    router.push(href);
  };

  return (
    <form
      className="sbox"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (results.length === 1) return go(`/games/${results[0].id}`);
        go(q.trim() ? `/discover?q=${encodeURIComponent(q.trim())}` : "/discover");
      }}
    >
      <Icon name="search" />
      <input
        ref={ref}
        type="search"
        placeholder="O'yin qidirish"
        aria-label="O'yin qidirish"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      <kbd>/</kbd>
      {open && q.trim() && (
        <div className="sdrop" role="listbox">
          {results.length ? (
            results.map((g) => (
              <button type="button" key={g.id} className="sres" onMouseDown={(e) => e.preventDefault()} onClick={() => go(`/games/${g.id}`)}>
                <Thumb game={g} />
                <span>
                  <b>{g.title}</b>
                  <small>
                    {g.genre}
                    {g.modes.includes("2P Local") ? " · 2 kishilik" : ""}
                  </small>
                </span>
              </button>
            ))
          ) : (
            <div className="snone">&quot;{q}&quot; bo&apos;yicha o&apos;yin topilmadi</div>
          )}
        </div>
      )}
    </form>
  );
}

function BottomNav() {
  const isActive = useActive();
  return (
    <nav className="bnav" aria-label="Pastki menyu">
      {BOTTOM.map(([href, label, icon]) => (
        <Link key={href} href={href} className={isActive(href) ? "on" : ""}>
          <Icon name={icon} />
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** Tepadagi ikonkalar: internet yo'qligi, yangilanish va ilovani o'rnatish */
function PwaActions() {
  const { pwa, toast } = useStore();
  const router = useRouter();
  const [ios, setIos] = useState(false);
  useEffect(() => setIos(isIOS()), []);
  const showInstall = !pwa.standalone && (pwa.canInstall || ios);
  return (
    <div className="top-acts">
      {!pwa.online && (
        <span className="ta-ic off" title="Internet yo'q: yuklangan o'yinlar ishlaydi" aria-label="Internet yo'q">
          <Icon name="cloudoff" />
        </span>
      )}
      {pwa.update && (
        <button className="ta-ic upd" onClick={applyUpdate} title="Yangilanish bor: bosib o'rnating" aria-label="Yangilash">
          <Icon name="refresh" />
          <i className="dot" />
        </button>
      )}
      {showInstall && (
        <button
          className="ta-ic"
          title="Ilovani o'rnatish"
          aria-label="Ilovani o'rnatish"
          onClick={async () => {
            if (pwa.canInstall) {
              if (await install()) toast("Ilova bosh ekranga qo'shildi");
            } else router.push("/offline#install");
          }}
        >
          <Icon name="install" />
        </button>
      )}
    </div>
  );
}

/** Tepadagi profil belgisi: onlayn xonada kiritilgan ism (bo'lmasa "Mehmon"). */
function UserChip() {
  const { google } = useStore();
  const [name, setName] = useState("Mehmon");
  const [avatar, setAv] = useState<string | null>(null);
  useEffect(() => {
    const read = () => {
      try {
        setName(localStorage.getItem("ig_name") || "Mehmon");
        setAv(localStorage.getItem("ig_avatar"));
      } catch {
        /* xotira yopiq */
      }
    };
    read();
    window.addEventListener("storage", read);
    window.addEventListener("focus", read);
    window.addEventListener("ig-avatar", read);
    return () => {
      window.removeEventListener("storage", read);
      window.removeEventListener("focus", read);
      window.removeEventListener("ig-avatar", read);
    };
  }, []);
  return (
    <Link className="chip-user" href="/profile">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <span className="av">{avatar ? <img src={avatar} alt="" /> : "∞"}</span>
      <span className="t">
        {name === "Mehmon" ? google?.profile?.name || name : name}
        <span className="lvl">{google?.profile ? "Infinity a’zosi" : "Profil"}</span>
      </span>
    </Link>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const isAdmin = path.startsWith("/admin");
  return (
    <>
      <div className="app">
        <aside className="side" aria-label="Asosiy menyu">
          <Suspense>
            <SideNav />
          </Suspense>
        </aside>
        <div className="main">
          <header className="top">
            <Logo text={false} id="lgM" />
            <SearchBox />
            <PwaActions />
            <UserChip />
          </header>
          {isAdmin && (
            <div className="atabs">
              {ADMIN_NAV.map(([href, label]) => (
                <Link key={href} href={href} className={`chp ${path === href ? "on" : ""}`} style={{ textDecoration: "none" }}>
                  {label}
                </Link>
              ))}
              <Link href="/" className="chp" style={{ textDecoration: "none" }}>
                Saytga qaytish
              </Link>
              <form method="post" action="/api/admin/logout" style={{ display: "inline" }}>
                <button type="submit" className="chp">Chiqish</button>
              </form>
            </div>
          )}
          <main className={`view ${path === "/" ? "home" : ""}`}>{children}</main>
        </div>
      </div>
      <Suspense>
        <BottomNav />
      </Suspense>
      <Modals />
      <InviteLayer />
    </>
  );
}
