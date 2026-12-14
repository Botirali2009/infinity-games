import * as Phaser from "phaser";
import { gamePlate } from "./gamePlate";
import { sfx } from "../core/sfx";

export const FONT = "Rubik, system-ui, -apple-system, Segoe UI, sans-serif";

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
  const rim = Phaser.Display.Color.ValueToColor(color).lighten(16).color;
  const face = gamePlate(scene, 0, 0, w, h, color, rim);
  const bg = scene.add.rectangle(0, 0, w, h);
  const txt = scene.add
    .text(0, opts.hint ? -6 : -2, label, { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: color === 0xffc93c ? "#1a1033" : "#ffffff" })
    .setOrigin(0.5)
    .setName("label");
  c.add([face, bg, txt]);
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
