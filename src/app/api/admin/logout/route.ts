import { ADMIN_COOKIE, ADMIN_HINT } from "@/lib/admin";

export const runtime = "nodejs";

export async function POST() {
  const res = new Response(null, { status: 303, headers: { Location: "/" } });
  res.headers.append("Set-Cookie", `${ADMIN_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`);
  res.headers.append("Set-Cookie", `${ADMIN_HINT}=; Path=/; Max-Age=0; SameSite=Lax`);
  return res;
}
