"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { INFINITY_LOGO } from "@/lib/cover";
import { Icon } from "./ui";
import Modals from "./Modals";

const NAV = [
  ["/", "Bosh sahifa", "home"],
  ["/discover", "Kashf etish", "search"],
  ["/multiplayer", "2 kishilik", "users"],
  ["/offline", "Offline", "download"],
  ["/my-games", "Mening o'yinlarim", "heart"],
] as const;
const ACCOUNT = [
  ["/profile", "Profil", "user"],
  ["/settings", "Sozlamalar", "gear"],
] as const;
const ADMIN = [
  ["/admin", "Panel", "dash"],
  ["/admin/games", "O'yinlar", "grid"],
  ["/admin/licenses", "Litsenziya", "lic"],
  ["/admin/ads", "Reklama", "ad"],
  ["/admin/reports", "Shikoyatlar", "flag"],
] as const;
const BOTTOM = [
  ["/", "Bosh", "home"],
  ["/discover", "Kashf", "search"],
  ["/multiplayer", "2P", "users"],
  ["/my-games", "O'yinlarim", "heart"],
  ["/profile", "Profil", "user"],
] as const;

function active(path: string, href: string) {
  if (href === "/") return path === "/";
  if (href === "/admin") return path === "/admin";
  if (href === "/discover") return path.startsWith("/discover") || path.startsWith("/games") || path.startsWith("/play");
  return path.startsWith(href);
}

const Logo = ({ text = true }: { text?: boolean }) => (
  <Link className="logo" href="/" aria-label="INFINITY GAMES">
    <span dangerouslySetInnerHTML={{ __html: text ? INFINITY_LOGO : INFINITY_LOGO.replaceAll("lgI", "lgM") }} style={{ display: "contents" }} />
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

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const search = useRef<HTMLInputElement>(null);
  const isAdmin = path.startsWith("/admin");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName ?? "").toUpperCase();
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(tag)) {
        e.preventDefault();
        search.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const link = ([href, label, icon]: readonly [string, string, string]) => (
    <Link key={href} href={href} className={`nl ${active(path, href) ? "on" : ""}`}>
      <Icon name={icon} />
      <span>{label}</span>
      {href === "/offline" && <span className="tag">Demo</span>}
    </Link>
  );

  return (
    <>
      <div className="app">
        <aside className="side" aria-label="Asosiy menyu">
          <Logo />
          <div className="nav-h">O&apos;ynash</div>
          {NAV.map(link)}
          <div className="nav-h">Hisob</div>
          {ACCOUNT.map(link)}
          <div className="nav-h">Admin</div>
          {ADMIN.map(link)}
          <div className="grow" />
          <div className="rail-card">
            <b>Do&apos;stni chaqir</b>
            Bitta klaviaturada ikki kishi o&apos;ynaydi.
            <div style={{ marginTop: 12 }}>
              <Link className="btn sm lt" href="/multiplayer">
                <Icon name="users" /> 2P o&apos;yinlar
              </Link>
            </div>
          </div>
        </aside>
        <div className="main">
          <header className="top">
            <Logo text={false} />
            <form
              className="sbox"
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                const q = search.current?.value.trim() ?? "";
                router.push(q ? `/discover?q=${encodeURIComponent(q)}` : "/discover");
              }}
            >
              <Icon name="search" />
              <input ref={search} type="search" placeholder="O'yin qidirish" aria-label="O'yin qidirish" />
              <kbd>/</kbd>
            </form>
            <Link className="chip-user" href="/profile">
              <span className="av">∞</span>
              <span className="t">
                Mehmon<span className="lvl">3-daraja</span>
              </span>
            </Link>
          </header>
          {isAdmin && (
            <div className="atabs">
              {ADMIN.map(([href, label]) => (
                <Link key={href} href={href} className={`chp ${active(path, href) ? "on" : ""}`} style={{ textDecoration: "none" }}>
                  {label}
                </Link>
              ))}
            </div>
          )}
          <main className="view">{children}</main>
        </div>
      </div>
      <nav className="bnav" aria-label="Pastki menyu">
        {BOTTOM.map(([href, label, icon]) => (
          <Link key={href} href={href} className={active(path, href) ? "on" : ""}>
            <Icon name={icon} />
            {label}
          </Link>
        ))}
      </nav>
      <Modals />
    </>
  );
}
