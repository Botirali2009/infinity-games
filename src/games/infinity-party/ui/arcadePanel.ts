import type * as Phaser from "phaser";

export const arcade = {
  navy: 0x151d37, panel: 0x202d4d, violet: 0x30274e,
  blue: 0x437ef2, gold: 0xffd47d, green: 0x317e72,
} as const;

export function arcadePanel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, color: number = arcade.panel, edge = 0x677ea9) {
  const radius = Math.min(22, h / 3);
  const art = scene.add.graphics();
  art.fillStyle(0x080b1c, .42).fillRoundedRect(x - w / 2, y - h / 2 + 5, w, h, radius);
  art.fillStyle(color).fillRoundedRect(x - w / 2, y - h / 2, w, h, radius);
  art.lineStyle(1.5, edge, .68).strokeRoundedRect(x - w / 2, y - h / 2, w, h, radius);
  return art;
}
