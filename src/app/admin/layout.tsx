import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import { AdminProvider } from "./AdminStore";
import GameEditor from "./GameEditor";

export const metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

// Admin panel faqat parol bilan kirganlarga ochiladi (src/lib/admin.ts). Boshqalar kirish sahifasiga yuboriladi.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdmin())) redirect("/admin-login");
  return (
    <AdminProvider>
      {children}
      <GameEditor />
    </AdminProvider>
  );
}
