import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "ig_google";
export const FLOW_COOKIE = "ig_google_flow";
export const SESSION_SECONDS = 7 * 24 * 60 * 60;

export function googleConfig() {
  const { GOOGLE_CLIENT_ID: id, GOOGLE_CLIENT_SECRET: secret, IG_ACCOUNT_SECRET: signing, IG_ACCOUNT_ORIGIN: base } = process.env;
  if (!id || !secret || !signing || signing.length < 32 || !base) return null;
  try {
    const origin = new URL(base);
    if (origin.protocol !== "https:" && !(origin.protocol === "http:" && ["localhost", "127.0.0.1"].includes(origin.hostname))) return null;
    return { id, secret, signing, origin: origin.origin, secure: origin.protocol === "https:" };
  } catch {
    return null;
  }
}

export type GoogleProfile = { id: string; name: string };
export const randomToken = () => randomBytes(32).toString("base64url");
export const challenge = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");

export function seal(profile: GoogleProfile, signing: string) {
  const data = Buffer.from(JSON.stringify({ ...profile, until: Date.now() + SESSION_SECONDS * 1000 })).toString("base64url");
  return `${data}.${createHmac("sha256", signing).update(data).digest("base64url")}`;
}

export async function getGoogleProfile(): Promise<GoogleProfile | null> {
  const conf = googleConfig();
  const raw = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!conf || !raw) return null;
  const [data, sig] = raw.split(".");
  if (!data || !sig || sig.length !== 43) return null;
  const expected = createHmac("sha256", conf.signing).update(data).digest();
  const actual = Buffer.from(sig, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString());
    if (typeof parsed.until !== "number" || parsed.until <= Date.now() || !/^\d{1,40}$/.test(parsed.id) || typeof parsed.name !== "string") return null;
    return { id: parsed.id, name: parsed.name };
  } catch {
    return null;
  }
}
