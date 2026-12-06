"use client";

import { useSyncExternalStore } from "react";
import { CHARACTERS } from "../config/characters";
import { cleanEquipment, getShop, type Equipment, type ShopState } from "../core/shop";
import type { CharacterId } from "../config/characters";
import type { MiniGameId } from "../config/minigames";
import type { Difficulty } from "../core/match";
import { lanDeliver, setLanTransport } from "./net";

/**
 * Internetsiz o'yin (bir Wi-Fi yoki telefon tochkasi): qurilmalar WebRTC orqali to'g'ridan-to'g'ri ulanadi.
 * Server yo'q, shuning uchun ulanish ma'lumoti QR kod (yoki matn) orqali almashinadi:
 * xona egasi taklif QR ko'rsatadi → mehmon skanerlab javob QR ko'rsatadi → egasi uni skanerlaydi.
 * O'yinning o'zi onlayn xonadagidek: egasining qurilmasida hisoblanadi (online/sync.ts), oqim shu kanallardan.
 */

export interface LanPlayer {
  id: string;
  name: string;
  char: CharacterId;
  equipment?: Equipment;
  host?: boolean;
}

export interface LanMatch {
  game: MiniGameId;
  difficulty: Difficulty;
  players: LanPlayer[];
}

interface LanState {
  role: "host" | "guest" | null;
  myId: string;
  players: LanPlayer[];
  /** mehmon: egasiga ulandi */
  connected: boolean;
  match: LanMatch | null;
  error: string | null;
}

interface Peer {
  id: string;
  pc: RTCPeerConnection;
  rel?: RTCDataChannel;
  fast?: RTCDataChannel;
  info?: LanPlayer;
  wardrobe?: ShopState["equipped"];
}

const HOST_ID = "host";
const PREFIX = "IGL1.";
const CHUNK = 60_000;

let state: LanState = { role: null, myId: "", players: [], connected: false, match: null, error: null };
const listeners = new Set<() => void>();
const set = (p: Partial<LanState>) => {
  state = { ...state, ...p };
  listeners.forEach((l) => l());
};
export const useLan = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
export const lanState = () => state;

/** o'yin sahifasi o'yin boshlanishi/tugashini tinglaydi */
const ctlHandlers = new Set<(m: Ctl) => void>();
export const onLanCtl = (fn: (m: Ctl) => void) => {
  ctlHandlers.add(fn);
  return () => ctlHandlers.delete(fn);
};

type Ctl =
  | { t: "hello"; name: string; char: CharacterId; wardrobe?: ShopState["equipped"] }
  | { t: "roster"; players: LanPlayer[] }
  | { t: "start"; match: LanMatch }
  | { t: "end" };

const peers = new Map<string, Peer>();
let me: { name: string; char: CharacterId } = { name: "O'yinchi", char: "bolt" };

/* ---------- kod: ulanish ma'lumotini siqib QR ga sig'diramiz ---------- */

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function pipe(data: Uint8Array, t: CompressionStream | DecompressionStream) {
  const out = new Response(new Blob([data as BlobPart]).stream().pipeThrough(t));
  return new Uint8Array(await out.arrayBuffer());
}

async function encode(o: { t: "o" | "a"; p: string; s: string; n?: string; c?: string }) {
  const raw = new TextEncoder().encode(JSON.stringify(o));
  const z = typeof CompressionStream !== "undefined" ? await pipe(raw, new CompressionStream("deflate-raw")) : raw;
  return PREFIX + (typeof CompressionStream !== "undefined" ? "z" : "r") + b64(z);
}

async function decode(code: string): Promise<{ t: "o" | "a"; p: string; s: string; n?: string; c?: string }> {
  const c = code.trim();
  if (!c.startsWith(PREFIX)) throw new Error("Bu Infinity Party kodi emas");
  const body = unb64(c.slice(PREFIX.length + 1));
  const raw = c[PREFIX.length] === "z" ? await pipe(body, new DecompressionStream("deflate-raw")) : body;
  return JSON.parse(new TextDecoder().decode(raw));
}

/** Internet yo'q: tashqi STUN serverlari kerak emas, faqat mahalliy manzillar */
const newPc = () => new RTCPeerConnection({ iceServers: [] });

function waitIce(pc: RTCPeerConnection) {
  return new Promise<void>((res) => {
    if (pc.iceGatheringState === "complete") return res();
    const t = setTimeout(res, 3500);
    pc.addEventListener("icegatheringstatechange", () => {
      if (pc.iceGatheringState === "complete") {
        clearTimeout(t);
        res();
      }
    });
  });
}

/* ---------- xabarlar ---------- */

type Wire = { k: "st"; ev: string; d: unknown } | { k: "ctl"; m: Ctl } | { k: "ch"; id: string; i: number; n: number; s: string };
const partial = new Map<string, string[]>();

function sendRaw(ch: RTCDataChannel | undefined, w: Wire) {
  if (!ch || ch.readyState !== "open") return;
  const s = JSON.stringify(w);
  if (s.length <= CHUNK) return ch.send(s);
  // katta xabar (to'liq ekran holati) bo'laklarga bo'linadi
  const id = Math.random().toString(36).slice(2, 8);
  const n = Math.ceil(s.length / CHUNK);
  for (let i = 0; i < n; i++) ch.send(JSON.stringify({ k: "ch", id, i, n, s: s.slice(i * CHUNK, (i + 1) * CHUNK) }));
}

function send(p: Peer, w: Wire, fast = false) {
  const s = fast && p.fast?.readyState === "open" ? p.fast : p.rel;
  if (fast && s === p.fast && JSON.stringify(w).length > 16_000) return sendRaw(p.rel, w);
  sendRaw(s, w);
}

function receive(p: Peer, data: string) {
  let w: Wire;
  try {
    w = JSON.parse(data);
  } catch {
    return;
  }
  if (w.k === "ch") {
    const arr = partial.get(w.id) ?? Array(w.n).fill(null);
    arr[w.i] = w.s;
    partial.set(w.id, arr);
    if (arr.every((x) => x !== null)) {
      partial.delete(w.id);
      receive(p, arr.join(""));
    }
    return;
  }
  if (w.k === "st") {
    if (state.role === "host") lanDeliver(w.ev as "input", { ...(w.d as object), from: p.id });
    else lanDeliver(w.ev as "snapshot", w.d);
    return;
  }
  const m = w.m;
  if (state.role === "host" && m.t === "hello") {
    p.info = { id: p.id, name: String(m.name).slice(0, 16) || "O'yinchi", char: m.char };
    p.wardrobe = m.wardrobe;
    roster();
  } else if (state.role === "guest") {
    if (m.t === "roster") set({ players: m.players });
    else if (m.t === "start") set({ match: m.match });
    else if (m.t === "end") set({ match: null });
  }
  ctlHandlers.forEach((f) => f(m));
}

function wire(p: Peer, ch: RTCDataChannel) {
  if (ch.label === "fast") p.fast = ch;
  else p.rel = ch;
  ch.onmessage = (e) => receive(p, String(e.data));
  ch.onopen = () => {
    if (ch.label !== "rel") return;
    if (state.role === "guest") {
      set({ connected: true, error: null });
      send(p, { k: "ctl", m: { t: "hello", name: me.name, char: me.char, wardrobe: getShop().equipped } });
    } else roster();
  };
  ch.onclose = () => drop(p.id);
}

function drop(id: string) {
  const p = peers.get(id);
  if (!p) return;
  peers.delete(id);
  try {
    p.pc.close();
  } catch {
    /* */
  }
  if (state.role === "host") {
    lanDeliver("match:left", { id });
    roster();
  } else set({ connected: false, match: null, error: "Xona egasi bilan aloqa uzildi" });
}

/** Host: o'yinchilar ro'yxati hammaga */
function roster() {
  const players: LanPlayer[] = [{ id: HOST_ID, name: me.name, char: me.char, equipment: getShop().equipped[me.char], host: true }];
  const available = new Set(CHARACTERS.map((c) => c.id).filter((id) => id !== me.char));
  for (const peer of peers.values()) {
    if (!peer.info || peer.rel?.readyState !== "open") continue;
    const char = available.has(peer.info.char) ? peer.info.char : available.values().next().value;
    if (!char) break;
    available.delete(char);
    players.push({ ...peer.info, char, equipment: cleanEquipment(peer.wardrobe?.[char]) });
  }
  set({ players });
  for (const p of peers.values()) send(p, { k: "ctl", m: { t: "roster", players } });
}

/* ---------- uzatgich: o'yin oqimi (online/sync.ts) shu yerdan ketadi ---------- */

function transport(ev: "snapshot" | "event" | "input" | "guest", d: unknown) {
  if (state.role === "host") {
    for (const p of peers.values()) send(p, { k: "st", ev, d }, ev === "snapshot");
  } else {
    const h = peers.get(HOST_ID);
    if (h) send(h, { k: "st", ev, d }, ev === "input");
  }
}

/* ---------- ommaviy amallar ---------- */

export const lan = {
  /** Xona ochish (shu qurilma — egasi) */
  host(name: string, char: CharacterId) {
    lan.leave();
    me = { name, char };
    set({ role: "host", myId: HOST_ID, players: [{ id: HOST_ID, name, char, equipment: getShop().equipped[char], host: true }], connected: true, match: null, error: null });
    setLanTransport(transport);
  },

  /** Host: yangi o'yinchi uchun taklif kodi */
  async invite(): Promise<string> {
    // oldingi tugallanmagan takliflar tozalanadi
    for (const [id, p] of peers) if (!p.rel || p.rel.readyState !== "open") drop(id);
    const id = Math.random().toString(36).slice(2, 8);
    const pc = newPc();
    const p: Peer = { id, pc };
    peers.set(id, p);
    wire(p, pc.createDataChannel("rel", { ordered: true }));
    wire(p, pc.createDataChannel("fast", { ordered: false, maxRetransmits: 0 }));
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") drop(id);
    };
    await pc.setLocalDescription(await pc.createOffer());
    await waitIce(pc);
    return encode({ t: "o", p: id, s: pc.localDescription!.sdp });
  },

  /** Host: mehmonning javob kodini qabul qilish */
  async accept(code: string) {
    const a = await decode(code);
    if (a.t !== "a") throw new Error("Bu javob kodi emas. Mehmonning ekranidagi QR ni skanerlang");
    const p = peers.get(a.p);
    if (!p) throw new Error("Bu kod boshqa taklifga tegishli. Yangi o'yinchi qo'shishni qaytadan boshlang");
    // kamera bir kodni ikki marta o'qishi mumkin: javob allaqachon qabul qilingan bo'lsa, jim o'tamiz
    if (p.pc.signalingState !== "have-local-offer") return;
    await p.pc.setRemoteDescription({ type: "answer", sdp: a.s });
  },

  /** Mehmon: egasining taklif kodini skanerlab, javob kodini olish */
  async join(code: string, name: string, char: CharacterId): Promise<string> {
    const o = await decode(code);
    if (o.t !== "o") throw new Error("Bu taklif kodi emas. Xona egasining ekranidagi QR ni skanerlang");
    lan.leave();
    me = { name, char };
    set({ role: "guest", myId: o.p, players: [], connected: false, match: null, error: null });
    setLanTransport(transport);
    const pc = newPc();
    const p: Peer = { id: HOST_ID, pc };
    peers.set(HOST_ID, p);
    pc.ondatachannel = (e) => wire(p, e.channel);
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") set({ error: "Ulanib bo'lmadi. Ikkala qurilma bitta Wi-Fi yoki tochkaga ulanganini tekshiring" });
    };
    await pc.setRemoteDescription({ type: "offer", sdp: o.s });
    await pc.setLocalDescription(await pc.createAnswer());
    await waitIce(pc);
    return encode({ t: "a", p: o.p, s: pc.localDescription!.sdp });
  },

  /** Host: o'yinni boshlash */
  start(game: MiniGameId, difficulty: Difficulty) {
    if (state.role !== "host") return;
    const match: LanMatch = { game, difficulty, players: state.players.slice(0, 4) };
    set({ match });
    for (const p of peers.values()) send(p, { k: "ctl", m: { t: "start", match } });
  },

  /** Host: o'yinni tugatish — hamma lobbiga qaytadi */
  end() {
    if (state.role !== "host") return set({ match: null });
    set({ match: null });
    for (const p of peers.values()) send(p, { k: "ctl", m: { t: "end" } });
  },

  kick(id: string) {
    drop(id);
  },

  leave() {
    for (const id of [...peers.keys()]) {
      const p = peers.get(id)!;
      peers.delete(id);
      try {
        p.pc.close();
      } catch {
        /* */
      }
    }
    setLanTransport(null);
    set({ role: null, myId: "", players: [], connected: false, match: null, error: null });
  },
};
