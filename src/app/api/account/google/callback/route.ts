import { NextRequest, NextResponse } from "next/server";
import { FLOW_COOKIE, googleConfig, seal, SESSION_COOKIE, SESSION_SECONDS } from "@/lib/google-account";

export async function GET(request: NextRequest) {
  const conf = googleConfig();
  const params = request.nextUrl.searchParams;
  const [state, verifier] = request.cookies.get(FLOW_COOKIE)?.value.split(".") ?? [];
  const code = params.get("code");
  const finish = (status: string) => {
    const response = NextResponse.redirect(new URL(`/profile?google=${status}`, conf?.origin ?? request.url));
    response.cookies.set(FLOW_COOKIE, "", { path: "/api/account/google/callback", maxAge: 0 });
    return response;
  };
  if (!conf || !state || state !== params.get("state") || !verifier || !code) return finish("cancelled");
  try {
    const token = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        code, code_verifier: verifier, client_id: conf.id, client_secret: conf.secret,
        redirect_uri: conf.origin + "/api/account/google/callback", grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!token.ok) return finish("failed");
    const { access_token: accessToken } = await token.json();
    if (typeof accessToken !== "string") return finish("failed");
    const info = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store", signal: AbortSignal.timeout(10_000),
    });
    if (!info.ok) return finish("failed");
    const { sub, name } = await info.json();
    if (typeof sub !== "string" || !/^\d{1,40}$/.test(sub)) return finish("failed");
    const response = finish("connected");
    response.cookies.set(SESSION_COOKIE, seal({ id: sub, name: typeof name === "string" ? name.trim().slice(0, 64) : "" }, conf.signing), {
      httpOnly: true, secure: conf.secure, sameSite: "lax", maxAge: SESSION_SECONDS, path: "/",
    });
    return response;
  } catch {
    return finish("failed");
  }
}
