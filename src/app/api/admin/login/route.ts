import { ADMIN_COOKIE, ADMIN_HINT, adminEnabled, adminToken, safeEqual } from "@/lib/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// parol tanlashga qarshi: bitta IP daqiqasiga 5 urinish
const tries = new Map<string, { n: number; at: number }>();

// nisbiy manzil: nginx orqasida ham to'g'ri domenga qaytadi
const back = (_req: Request, path: string) => new Response(null, { status: 303, headers: { Location: path } });

export async function POST(req: Request) {
  if (!adminEnabled()) return back(req, "/admin-login");
  const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "?";
  const now = Date.now();
  const t = tries.get(ip);
  if (t && now - t.at < 60_000 && t.n >= 5) return back(req, "/admin-login?e=2");
  const form = await req.formData().catch(() => null);
  const pass = String(form?.get("password") ?? "");
  if (!safeEqual(pass, process.env.ADMIN_PASSWORD ?? "")) {
    tries.set(ip, t && now - t.at < 60_000 ? { n: t.n + 1, at: t.at } : { n: 1, at: now });
    return back(req, "/admin-login?e=1");
  }
  tries.delete(ip);
  const secure = (req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "")) === "https" ? "; Secure" : "";
  const age = 30 * 24 * 3600;
  const res = back(req, "/admin");
  res.headers.append("Set-Cookie", `${ADMIN_COOKIE}=${adminToken()}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${secure}`);
  res.headers.append("Set-Cookie", `${ADMIN_HINT}=1; Path=/; Max-Age=${age}; SameSite=Lax${secure}`);
  return res;
}
