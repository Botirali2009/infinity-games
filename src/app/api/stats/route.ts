import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { STATS_DIR } from "@/lib/stats-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const id = (v: unknown, max = 40) => (typeof v === "string" && /^[\w.-]{1,80}$/.test(v) ? v.slice(0, max) : null);
const num = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0);
const name = (v: unknown) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 20) : undefined);

// oddiy cheklov: bitta IP daqiqasiga 60 ta yozuv
const hits = new Map<string, { n: number; at: number }>();
function limited(ip: string) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.at > 60_000) {
    hits.set(ip, { n: 1, at: now });
    if (hits.size > 5000) hits.clear();
    return false;
  }
  return ++h.n > 60;
}

/** Statistika yozuvi: tekshiriladi, keyin oy bo'yicha JSONL faylga qo'shiladi. */
export async function POST(req: Request) {
  const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "?";
  if (limited(ip)) return new Response(null, { status: 429 });
  const text = await req.text();
  if (text.length > 4000) return new Response(null, { status: 413 });
  let p: Record<string, unknown>;
  try {
    p = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  const d = id(p.d, 24);
  const game = id(p.game);
  if (!d || !game) return new Response(null, { status: 400 });
  const base = { at: new Date().toISOString(), d, v: id(p.v) ?? "" };
  let rec: Record<string, unknown>;
  if (p.t === "play") rec = { ...base, t: "play", game, ms: num(p.ms, 12 * 3600_000) };
  else if (p.t === "party" && Array.isArray(p.rows)) {
    const rows = (p.rows as Record<string, unknown>[]).slice(0, 4).map((r) => ({ c: id(r?.c, 12) ?? "?", h: num(r?.h, 4), n: name(r?.n) || undefined }));
    const mode = p.mode === "online" || p.mode === "local" ? p.mode : "solo";
    rec = { ...base, t: "party", game, mode, difficulty: id(p.difficulty, 10) ?? "", tour: !!p.tour, ms: num(p.ms, 3600_000), rows };
  } else return new Response(null, { status: 400 });
  try {
    await mkdir(STATS_DIR, { recursive: true });
    await appendFile(path.join(STATS_DIR, `${base.at.slice(0, 7)}.jsonl`), JSON.stringify(rec) + "\n");
  } catch {
    return new Response(null, { status: 500 });
  }
  return new Response(null, { status: 204 });
}
