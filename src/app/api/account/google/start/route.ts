import { NextResponse } from "next/server";
import { challenge, FLOW_COOKIE, googleConfig, randomToken } from "@/lib/google-account";

export function GET(request: Request) {
  const conf = googleConfig();
  if (!conf) return NextResponse.redirect(new URL("/profile?google=unavailable", request.url));
  const state = randomToken();
  const verifier = randomToken();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: conf.id,
    redirect_uri: conf.origin + "/api/account/google/callback",
    response_type: "code",
    scope: "openid profile",
    state,
    code_challenge: challenge(verifier),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  const response = NextResponse.redirect(url);
  response.cookies.set(FLOW_COOKIE, `${state}.${verifier}`, {
    httpOnly: true, secure: conf.secure, sameSite: "lax", maxAge: 600, path: "/api/account/google/callback",
  });
  return response;
}
