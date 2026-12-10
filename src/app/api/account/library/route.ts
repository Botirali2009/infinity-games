import { createHash, randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rename, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getGoogleProfile, googleConfig } from "@/lib/google-account";
import { getGame } from "@/lib/games";
import type { PlayTally } from "@/lib/usePlayTimer";

const root = process.env.IG_ACCOUNT_DATA_DIR || path.join(process.cwd(), "data", "accounts");
const deviceFile = /^[0-9a-f-]{36}\.json$/;
const headers = { "Cache-Control": "private, no-store" };

function clean(input: unknown): PlayTally {
  const out: PlayTally = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) return out;
  for (const [id, value] of Object.entries(input)) {
    if (!getGame(id) || !value || typeof value !== "object") continue;
    const { n, ms, at } = value as PlayTally[string];
    if ([n, ms, at].every((x) => Number.isSafeInteger(x) && x >= 0)) out[id] = { n, ms, at };
  }
  return out;
}

export async function PUT(request: Request) {
  const config = googleConfig();
  if (!config || request.headers.get("origin") !== config.origin) return new Response(null, { status: 403 });
  const profile = await getGoogleProfile();
  if (!profile) return new Response(null, { status: 401 });
  const body = await request.text();
  if (body.length > 32_768) return new Response(null, { status: 413 });
  let input;
  try { input = JSON.parse(body); } catch { return new Response(null, { status: 400 }); }
  const device = input?.device;
  if (typeof device !== "string" || !/^[0-9a-f-]{36}$/.test(device)) return new Response(null, { status: 400 });

  const dir = path.join(root, createHash("sha256").update(profile.id).digest("hex"));
  const filename = device + ".json";
  const temporary = path.join(dir, randomUUID() + ".tmp");
  try {
    await mkdir(dir, { recursive: true, mode: 0o700 });
    const files = (await readdir(dir)).filter((f) => deviceFile.test(f));
    if (!files.includes(filename) && files.length >= 32) return new Response(null, { status: 409 });
    const play = clean(input.play);
    await writeFile(temporary, JSON.stringify(play), { mode: 0o600 });
    await rename(temporary, path.join(dir, filename));
    const others = await Promise.all(files.filter((file) => file !== filename).map(async (file) => {
      try { return clean(JSON.parse(await readFile(path.join(dir, file), "utf8"))); }
      catch { return {}; }
    }));
    for (const deviceTally of others) {
      for (const [id, tally] of Object.entries(deviceTally)) {
        const row = play[id] ??= { n: 0, ms: 0, at: 0 };
        row.n += tally.n;
        row.ms += tally.ms;
        row.at = Math.max(row.at, tally.at);
      }
    }
    return NextResponse.json({ play }, { headers });
  } catch {
    await rm(temporary, { force: true }).catch(() => {});
    return new Response(null, { status: 503, headers });
  }
}
