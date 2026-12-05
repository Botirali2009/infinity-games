"use client";

import { useEffect } from "react";

/**
 * Butun ilova darajasidagi xato. Ko'pincha sayt yangilangan paytda eski sahifa yangi fayllarni topa olmaydi
 * (ChunkLoadError): bunda sahifa o'zi bir marta qayta yuklanadi.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    const chunk = /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(`${error?.name} ${error?.message}`);
    try {
      const last = Number(sessionStorage.getItem("ig_reloaded") || 0);
      if (chunk && Date.now() - last > 30_000) {
        sessionStorage.setItem("ig_reloaded", String(Date.now()));
        window.location.reload();
      }
    } catch {
      /* sessionStorage yo'q */
    }
  }, [error]);

  return (
    <html lang="uz">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#0A0E18", color: "#F5F7FC", fontFamily: "system-ui, sans-serif" }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo.png" alt="" width={72} height={72} style={{ borderRadius: 18 }} />
          <h1 style={{ fontSize: 22, margin: "16px 0 8px" }}>Sahifa yuklanmadi</h1>
          <p style={{ color: "#929DB2", margin: "0 0 20px", fontSize: 14 }}>Sayt hozirgina yangilangan bo&apos;lishi mumkin.</p>
          <button
            onClick={() => {
              try {
                sessionStorage.removeItem("ig_reloaded");
              } catch {
                /* e'tiborsiz */
              }
              window.location.reload();
            }}
            aria-label="Qayta yuklash"
            style={{ display: "inline-grid", placeItems: "center", width: 56, height: 56, borderRadius: 16, border: 0, background: "linear-gradient(135deg,#4388FF,#8B72F8)", color: "#fff", cursor: "pointer" }}
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 12a8 8 0 1 1-2.3-5.6" />
              <path d="M20 4v5h-5" />
            </svg>
          </button>
          <button onClick={reset} style={{ display: "block", margin: "14px auto 0", background: "none", border: 0, color: "#929DB2", fontSize: 13, cursor: "pointer" }}>
            {error?.digest ? `Kod: ${error.digest}` : ""}
          </button>
        </div>
      </body>
    </html>
  );
}
