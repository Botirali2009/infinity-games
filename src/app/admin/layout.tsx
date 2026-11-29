import { AdminProvider } from "./AdminStore";
import GameEditor from "./GameEditor";

export const metadata = { title: "Admin" };

// Diqqat: Phase 1 da admin himoyalanmagan (demo). Phase 7 da auth va rollar qo'shiladi.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminProvider>
      {children}
      <GameEditor />
    </AdminProvider>
  );
}
