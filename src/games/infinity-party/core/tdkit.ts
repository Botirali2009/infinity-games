import * as Phaser from "phaser";
import { sfx } from "./sfx";
import { humanTag } from "./names";
import { FONT } from "../ui/button";
import type { Seat } from "./MatchScene";
import { RichLabel } from "./icons";

/** Tepadan ko'rinishli o'yinlar uchun umumiy kichik yordamchilar (HUD, soat, maydon). */

export const AREA = { x0: 70, y0: 90, x1: 1210, y1: 680 };
const HUD_POS = [
  [110, 700],
  [1170, 700],
  [110, 34],
  [1170, 34],
];

export function hudText(scene: Phaser.Scene, index: number) {
  const [x, y] = HUD_POS[index];
  return new RichLabel(scene, x, y, { bg: true }).setDepth(100);
}

export const seatName = (s: Seat) => (s.human ? humanTag(s.human) : s.def.name);

/** Tepada markazdagi soat; pauza tugmasi uchun {x:735,y:34} bo'sh qoladi. */
export function timerBox(scene: Phaser.Scene, label: string, x = 640) {
  scene.add.rectangle(x, 34, 130, 44, 0x1a1033, 0.9).setStrokeStyle(3, 0x9b5cff).setDepth(100);
  return scene.add.text(x, 34, label, { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
}

export function setClock(t: Phaser.GameObjects.Text, leftMs: number) {
  const s = Math.ceil(Math.max(0, leftMs) / 1000);
  t.setText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`).setColor(s <= 10 ? "#ff6b6b" : "#ffffff");
}

/** Plitka pol va yog'och ramka. */
export function floor(scene: Phaser.Scene, tile: string, border = 0x8a6a3a, area = AREA) {
  scene.add.tileSprite(0, 0, 1280, 720, tile).setOrigin(0).setTileScale(0.45).setDepth(-20);
  scene.add
    .graphics()
    .setDepth(-15)
    .lineStyle(10, border, 0.85)
    .strokeRoundedRect(area.x0 - 8, area.y0 - 8, area.x1 - area.x0 + 16, area.y1 - area.y0 + 16, 22);
}

/** Bir martalik effekt: kattalashib yo'qoladi. */
export function puff(scene: Phaser.Scene, x: number, y: number, key = "a-hit", size = 70) {
  const fx = scene.add.image(x, y, key).setDepth(60);
  sfx.pop();
  fx.setScale((size * 0.4) / fx.width);
  scene.tweens.add({ targets: fx, scale: size / fx.width, alpha: 0, duration: 380, ease: "Quad.out", onComplete: () => fx.destroy() });
}

/** "+3" kabi suzuvchi yozuv. */
export function floatText(scene: Phaser.Scene, x: number, y: number, text: string, color = "#ffd54a") {
  const t = scene.add.text(x, y, text, { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color, stroke: "#000000", strokeThickness: 5 }).setOrigin(0.5).setDepth(90);
  sfx.coin();
  scene.tweens.add({ targets: t, y: y - 46, alpha: 0, duration: 800, onComplete: () => t.destroy() });
}

/** Markazda katta e'lon. */
export function banner(scene: Phaser.Scene, text: string, color = "#ffffff", ms = 1200) {
  sfx.whoosh();
  const t = scene.add.text(640, 300, text, { fontFamily: FONT, fontSize: "56px", fontStyle: "900", color, stroke: "#000000", strokeThickness: 8 }).setOrigin(0.5).setDepth(150).setScale(0.6);
  scene.tweens.add({ targets: t, scale: 1, duration: 200, ease: "Back.out" });
  scene.tweens.add({ targets: t, alpha: 0, delay: ms, duration: 300, onComplete: () => t.destroy() });
  return t;
}

/** Joyni maydon ichida qoldiradi. */
export const clampArea = (x: number, y: number, pad = 30, area = AREA) => ({
  x: Phaser.Math.Clamp(x, area.x0 + pad, area.x1 - pad),
  y: Phaser.Math.Clamp(y, area.y0 + pad, area.y1 - pad),
});

/** Normallashtirilgan yo'nalish. */
export function norm(x: number, y: number) {
  const l = Math.hypot(x, y) || 1;
  return { x: x / l, y: y / l };
}
