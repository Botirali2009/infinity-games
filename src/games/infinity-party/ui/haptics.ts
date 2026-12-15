const KEY = "ip_haptics";

export function hapticsEnabled() {
  try { return localStorage.getItem(KEY) !== "off"; } catch { return true; }
}

export function setHaptics(enabled: boolean) {
  try { localStorage.setItem(KEY, enabled ? "on" : "off"); } catch { /* Storage can be unavailable. */ }
}

export function partyVibrate(ms: number) {
  if (hapticsEnabled()) navigator.vibrate?.(ms);
}
