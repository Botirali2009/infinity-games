import type * as Phaser from "phaser";

/** Graphics bilan chiziladigan ikonkalar (markazi 0,0, o'lchami ~30px). Emoji ishlatilmaydi. */
export type Draw = (g: Phaser.GameObjects.Graphics, c: number) => void;

export const ICON_PLAY: Draw = (g, c) => void g.fillStyle(c).fillTriangle(-10, -14, -10, 14, 14, 0);

export const ICON_CUP: Draw = (g, c) => {
  g.fillStyle(c).fillRoundedRect(-11, -14, 22, 17, { tl: 2, tr: 2, bl: 11, br: 11 }).fillRect(-3, 3, 6, 6).fillRoundedRect(-9, 9, 18, 5, 2);
  g.lineStyle(3, c).strokeCircle(-14, -7, 5).strokeCircle(14, -7, 5);
};

export const ICON_GLOBE: Draw = (g, c) => {
  g.lineStyle(3, c).strokeCircle(0, 0, 14).strokeEllipse(0, 0, 12, 28);
  g.beginPath().moveTo(-14, 0).lineTo(14, 0).strokePath();
  g.beginPath().moveTo(-11, -8).lineTo(11, -8).moveTo(-11, 8).lineTo(11, 8).strokePath();
};

export const ICON_CHART: Draw = (g, c) => {
  g.fillStyle(c).fillRoundedRect(-14, 2, 7, 12, 2).fillRoundedRect(-3, -6, 7, 20, 2).fillRoundedRect(8, -14, 7, 28, 2);
};

export const ICON_FLAME: Draw = (g, c) => {
  g.fillStyle(c).fillCircle(0, 6, 9).fillTriangle(-9, 5, 9, 5, 2, -16).fillTriangle(-9, 4, -2, -8, -6, -10);
  g.fillStyle(0xffffff, 0.55).fillCircle(0, 8, 4);
};

export const ICON_MEDAL: Draw = (g, c) => {
  g.fillStyle(0x4388ff).fillTriangle(-9, -15, -1, -15, -4, 0).fillStyle(0xf04452).fillTriangle(9, -15, 1, -15, 4, 0);
  g.fillStyle(c).fillCircle(0, 5, 10).lineStyle(2, 0x1a1033, 0.5).strokeCircle(0, 5, 6);
};

export const ICON_TARGET: Draw = (g, c) => {
  g.lineStyle(3, c).strokeCircle(0, 0, 13).strokeCircle(0, 0, 7);
  g.fillStyle(c).fillCircle(0, 0, 3);
};

export const ICON_USERS: Draw = (g, c) => {
  g.fillStyle(c).fillCircle(-6, -6, 6).fillRoundedRect(-15, 2, 18, 12, 6);
  g.fillStyle(c, 0.6).fillCircle(8, -4, 5).fillRoundedRect(2, 4, 14, 10, 5);
};

export const ICON_PERCENT: Draw = (g, c) => {
  g.lineStyle(3, c).strokeCircle(-7, -7, 5).strokeCircle(7, 7, 5);
  g.beginPath().moveTo(10, -12).lineTo(-10, 12).strokePath();
};
