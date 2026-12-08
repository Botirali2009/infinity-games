import { NextResponse } from "next/server";
import { getGoogleProfile, googleConfig, SESSION_COOKIE } from "@/lib/google-account";

export async function GET() {
  const profile = await getGoogleProfile();
  return NextResponse.json({ available: Boolean(googleConfig()), profile: profile && { name: profile.name } }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function DELETE(request: Request) {
  const conf = googleConfig();
  if (!conf || request.headers.get("origin") !== conf.origin) return new Response(null, { status: 403 });
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0, secure: conf.secure, sameSite: "lax", httpOnly: true });
  return response;
}
