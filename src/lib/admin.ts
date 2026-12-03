import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * Admin panelga kirish: parol faqat serverdagi muhit o'zgaruvchisida (ADMIN_PASSWORD, kamida 8 belgi).
 * O'rnatilmagan bo'lsa admin panel butunlay yopiq. Brauzerda faqat paroldan olingan imzo (HttpOnly cookie) turadi.
 */
export const ADMIN_COOKIE = "ig_admin";
/** faqat interfeys uchun belgi (himoya emas): profil sahifasida "Admin panel" havolasini ko'rsatish */
export const ADMIN_HINT = "ig_adm";

export const adminEnabled = () => (process.env.ADMIN_PASSWORD ?? "").length >= 8;

export function adminToken() {
  return createHmac("sha256", process.env.ADMIN_PASSWORD ?? "").update("infinity-admin-v1").digest("hex");
}

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function isAdmin() {
  if (!adminEnabled()) return false;
  const v = (await cookies()).get(ADMIN_COOKIE)?.value;
  return !!v && safeEqual(v, adminToken());
}
