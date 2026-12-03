import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

/** Statistika fayllari: loyiha papkasidagi data/stats (git'ga kirmaydi). STATS_DIR bilan o'zgartirish mumkin. */
export const STATS_DIR = process.env.STATS_DIR || path.join(process.cwd(), "data", "stats");

export interface PlayRec { t: "play"; at: string; d: string; game: string; ms: number }
export interface PartyRec { t: "party"; at: string; d: string; game: string; mode: string; difficulty: string; tour: boolean; ms: number; rows: { c: string; h: number; n?: string }[] }
export type Rec = PlayRec | PartyRec;

/** Oxirgi oylarning yozuvlari (eng ko'pi bilan `months` ta fayl). */
export async function readStats(months = 3): Promise<Rec[]> {
  let files: string[] = [];
  try {
    files = (await readdir(STATS_DIR)).filter((f) => /^\d{4}-\d{2}\.jsonl$/.test(f)).sort().slice(-months);
  } catch {
    return [];
  }
  const out: Rec[] = [];
  for (const f of files) {
    const text = await readFile(path.join(STATS_DIR, f), "utf8").catch(() => "");
    for (const line of text.split("\n")) {
      if (!line) continue;
      try {
        out.push(JSON.parse(line));
      } catch {
        /* buzilgan qator */
      }
    }
  }
  return out;
}
