import * as Phaser from "phaser";
import { sfx } from "../core/sfx";

export const FONT = "system-ui, -apple-system, Segoe UI, sans-serif";

/** Haqiqiy tugma: sichqoncha/sensor bilan bosiladi, hover holati bor. */
export function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  opts: { w?: number; h?: number; color?: number; hint?: string } = {},
) {
  const w = opts.w ?? 260;
  const h = opts.h ?? 64;
  const color = opts.color ?? 0xffc93c;
  const c = scene.add.container(x, y);
  const shadow = scene.add.rectangle(0, 6, w, h, 0x000000, 0.35).setOrigin(0.5);
  const bg = scene.add.rectangle(0, 0, w, h, color).setOrigin(0.5).setStrokeStyle(4, 0x1a1033);
  const dark = Phaser.Display.Color.ValueToColor(color).darken(40).color;
  const lip = scene.add.rectangle(0, h / 2 - 4, w - 8, 6, dark).setOrigin(0.5);
  const txt = scene.add
    .text(0, opts.hint ? -6 : -2, label, { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: color === 0xffc93c ? "#1a1033" : "#ffffff" })
    .setOrigin(0.5)
    .setName("label");
  c.add([shadow, bg, lip, txt]);
  if (opts.hint) {
    c.add(scene.add.text(0, 18, opts.hint, { fontFamily: FONT, fontSize: "13px", fontStyle: "700", color: color === 0xffc93c ? "#5a4720" : "#d8dcff" }).setOrigin(0.5));
  }
  bg.setInteractive({ useHandCursor: true });
  bg.on("pointerover", () => c.setScale(1.04));
  bg.on("pointerout", () => c.setScale(1));
  bg.on("pointerdown", () => c.setScale(0.97));
  bg.on("pointerup", () => {
    c.setScale(1);
    sfx.click();
    onClick();
  });
  return c;
}
