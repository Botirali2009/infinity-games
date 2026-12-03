"use client";

/** Profil rasmi: qurilmada saqlanadi (128×128 JPEG), sahifalar "ig-avatar" hodisasi bilan yangilanadi. */
const KEY = "ig_avatar";

export const getAvatar = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export function setAvatar(data: string | null) {
  try {
    if (data) localStorage.setItem(KEY, data);
    else localStorage.removeItem(KEY);
  } catch {
    /* xotira to'la */
  }
  window.dispatchEvent(new Event("ig-avatar"));
  // hisob bo'lsa boshqa qurilmalarga ham
  void import("@/games/infinity-party/online/net").then((m) => m.account.setAvatar(data)).catch(() => {});
}

/** Tanlangan rasmni markazdan kvadrat qilib kesib, kichraytiradi. */
export function fileToAvatar(file: File, size = 128): Promise<string> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.width, img.height);
      const c = document.createElement("canvas");
      c.width = c.height = size;
      c.getContext("2d")!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      res(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      rej(new Error("rasm"));
    };
    img.src = url;
  });
}
