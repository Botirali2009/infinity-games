import { redirect } from "next/navigation";
import { adminEnabled, isAdmin } from "@/lib/admin";

export const metadata = { title: "Admin · kirish", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  if (await isAdmin()) redirect("/admin");
  const { e } = await searchParams;
  const on = adminEnabled();
  return (
    <section className="box" style={{ maxWidth: 420, margin: "48px auto" }}>
      <h3>Admin panel</h3>
      {on ? (
        <form method="post" action="/api/admin/login" style={{ display: "grid", gap: 12 }}>
          <p className="muted">Faqat sayt egasi uchun.</p>
          <input className="inp" type="password" name="password" placeholder="Parol" autoComplete="current-password" required minLength={8} />
          {e === "1" && <p style={{ color: "var(--bad)", fontWeight: 700 }}>Parol noto&apos;g&apos;ri</p>}
          {e === "2" && <p style={{ color: "var(--bad)", fontWeight: 700 }}>Juda ko&apos;p urinish. Bir daqiqadan keyin qayta urinib ko&apos;ring</p>}
          <button className="btn pri" type="submit">Kirish</button>
        </form>
      ) : (
        <p className="muted">Admin panel yopiq.</p>
      )}
    </section>
  );
}
