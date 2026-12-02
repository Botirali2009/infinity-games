import type { NextConfig } from "next";
import { execSync } from "node:child_process";

// Har bir build uchun bitta ID: service worker versiyasi va offline manifest shu bilan bog'lanadi.
function buildId() {
  const fromEnv = process.env.COMMIT_REF || process.env.BUILD_ID;
  let sha = fromEnv?.slice(0, 10);
  if (!sha) {
    try {
      sha = execSync("git rev-parse --short=10 HEAD").toString().trim();
    } catch {
      sha = "local";
    }
  }
  return `${sha}-${Date.now().toString(36)}`;
}

// Konfiguratsiya bir build ichida bir necha marta (alohida jarayonlarda) yuklanadi:
// ID bir xil bo'lishi uchun birinchi hisoblangani muhitda saqlanadi.
const BUILD_ID = (process.env.IG_BUILD_ID ||= buildId());

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // VPS'da yangi versiya alohida papkada build qilinadi (deploy/vps/update.sh), keyin almashtiriladi
  distDir: process.env.NEXT_DIST_DIR || ".next",
  generateBuildId: () => BUILD_ID,
  env: { NEXT_PUBLIC_BUILD_ID: BUILD_ID },
  async headers() {
    return [
      {
        // O'yinlar iframe ichida ishlaydi; o'z papkasidan tashqariga chiqmasin.
        source: "/arcade/:path*",
        headers: [{ key: "X-Content-Type-Options", value: "nosniff" }],
      },
      {
        // Service worker har doim yangisi tekshirilsin
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;
