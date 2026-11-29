"use client";

import { createContext, useContext, useState } from "react";
import { GAMES, type License, type Mode, type Device } from "@/lib/games";

// Demo admin holati: faqat brauzer sessiyasida. Backend (Phase 7) da haqiqiy bazaga o'tadi.
export interface AdminGame {
  id: string;
  title: string;
  genre: string;
  modes: Mode[];
  devices: Device[];
  offline: boolean;
  author: string;
  source: string;
  licType: string;
  lic: License;
  perms: { host: boolean; mod: boolean; off: boolean; mon: boolean };
  reviewed: string;
  reviewer: string;
  hidden: boolean;
  hasCode: boolean;
}
export interface Report { id: number; gameId: string; type: string; text: string; date: string; open: boolean }

const all = { host: true, mod: true, off: true, mon: true };
const none = { host: false, mod: false, off: false, mon: false };

const initialGames: AdminGame[] = [
  ...GAMES.map((g) => ({
    id: g.id, title: g.title, genre: g.genre, modes: [...g.modes], devices: [...g.devices], offline: g.offline,
    author: g.source?.author ?? "INFINITY GAMES", source: g.source ? "GitHub" : "Kod kutilmoqda", licType: g.source?.license ?? "O'zimizniki", lic: g.license,
    perms: g.source ? { host: true, mod: true, off: true, mon: g.source.license === "MIT" } : all,
    reviewed: "2026-11-30", reviewer: "Botirali", hidden: false, hasCode: !!g.entry,
  })),
  { id: "ext-sky-hopper", title: "Sky Hopper", genre: "Platformer", modes: ["1P"], devices: ["Desktop", "Mobile"], offline: false, author: "Noma'lum indie", source: "itch.io", licType: "Shartlar noaniq", lic: "y", perms: none, reviewed: "—", reviewer: "—", hidden: false, hasCode: false },
  { id: "ext-retro-kart", title: "Retro Kart", genre: "Sport", modes: ["1P"], devices: ["Desktop"], offline: false, author: "Tijorat studiya", source: "Embed", licType: "Ruxsat yo'q", lic: "r", perms: none, reviewed: "2026-11-27", reviewer: "Botirali", hidden: true, hasCode: false },
];

const initialReports: Report[] = [
  { id: 1, gameId: "tank-arena", type: "O'yin xatosi", text: "Telefonda ikkinchi tank boshqaruvi ishlamayapti.", date: "2026-11-29", open: true },
  { id: 2, gameId: "pong-duel", type: "Taklif", text: "G'olib ochkosini 11 gacha oshirish imkoni kerak.", date: "2026-11-28", open: true },
  { id: 3, gameId: "block-stack", type: "Xato", text: "Pauza tugmasi ba'zan bosilmaydi.", date: "2026-11-27", open: false },
];

interface AdminCtx {
  games: AdminGame[];
  setGames: React.Dispatch<React.SetStateAction<AdminGame[]>>;
  reports: Report[];
  setReports: React.Dispatch<React.SetStateAction<Report[]>>;
  blockedCats: string[];
  setBlockedCats: React.Dispatch<React.SetStateAction<string[]>>;
  blockedDomains: string[];
  setBlockedDomains: React.Dispatch<React.SetStateAction<string[]>>;
}
const Ctx = createContext<AdminCtx | null>(null);

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const [games, setGames] = useState(initialGames);
  const [reports, setReports] = useState(initialReports);
  const [blockedCats, setBlockedCats] = useState(["Qimor va tikish", "18+ kontent", "Alkogol va tamaki", "Raqobatchi o'yin platformalari"]);
  const [blockedDomains, setBlockedDomains] = useState(["example-casino.test", "rival-games.test"]);
  return <Ctx.Provider value={{ games, setGames, reports, setReports, blockedCats, setBlockedCats, blockedDomains, setBlockedDomains }}>{children}</Ctx.Provider>;
}

export const useAdmin = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAdmin AdminProvider ichida");
  return c;
};
