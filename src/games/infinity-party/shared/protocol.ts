/**
 * Klient va Socket.IO server o'rtasidagi umumiy turlar (PHASE 5 da ishlatiladi).
 * Bu fayl server/party-server bilan baham ko'riladi, shuning uchun brauzer yoki Node'ga xos import yo'q.
 */
import type { CharacterId } from "../config/characters";
import type { MiniGameId } from "../config/minigames";

export const PROTOCOL_VERSION = 1;

export interface RoomPlayer {
  id: string;
  name: string;
  character: CharacterId | null;
  ready: boolean;
  isHost: boolean;
  connected: boolean;
  isBot: boolean;
}

export interface RoomState {
  code: string;
  players: RoomPlayer[];
  maxPlayers: 2 | 3 | 4;
  game: MiniGameId;
  phase: "lobby" | "starting" | "playing" | "results";
}

/** Klient → server */
export interface ClientToServer {
  "room:create": (p: { name: string; game: MiniGameId; maxPlayers: 2 | 3 | 4 }) => void;
  "room:join": (p: { code: string; name: string; reconnectToken?: string }) => void;
  "room:leave": () => void;
  "player:character": (p: { character: CharacterId }) => void;
  "player:ready": (p: { ready: boolean }) => void;
  "host:start": () => void;
  "input": (p: { seq: number; left: boolean; right: boolean; jump: boolean }) => void;
}

/** Server → klient */
export interface ServerToClient {
  "room:state": (s: RoomState) => void;
  "room:error": (e: { code: "NOT_FOUND" | "FULL" | "STARTED" | "NOT_HOST" | "NOT_READY"; message: string }) => void;
  "session": (p: { playerId: string; reconnectToken: string }) => void;
  "match:start": (p: { seed: number; startsAt: number }) => void;
  "match:snapshot": (p: { tick: number; players: { id: string; x: number; y: number; vx: number; vy: number; anim: string }[] }) => void;
  "match:result": (p: { ranking: { id: string; place: number; timeMs: number | null }[] }) => void;
}
