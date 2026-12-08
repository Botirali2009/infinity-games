"use client";

import { useEffect, useState } from "react";

type AccountState = { available: boolean; profile: { name: string } | null };

export function useGoogleProfile() {
  const [account, setAccount] = useState<AccountState | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/account", { cache: "no-store", signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((state) => { if (!controller.signal.aborted) setAccount(state); })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  return account;
}
