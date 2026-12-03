import type * as Phaser from "phaser";
import { isMuted, setMuted } from "../core/sfx";

/** Ovozni yoqish/o'chirish: karnay ikonkali dumaloq tugma */
export function muteButton(scene: Phaser.Scene, x: number, y: number, r = 26) {
  const c = scene.add.container(x, y);
  const bg = scene.add.circle(0, 0, r, 0x1a1033, 0.9).setStrokeStyle(3, 0x9b5cff).setInteractive({ useHandCursor: true });
  const g = scene.add.graphics();
  const draw = () => {
    const k = r / 26;
    g.clear().fillStyle(0xffffff);
    g.fillRect(-12 * k, -5 * k, 7 * k, 10 * k).fillTriangle(-6 * k, -5 * k, 4 * k, -13 * k, 4 * k, 13 * k).fillTriangle(-6 * k, 5 * k, 4 * k, 13 * k, -6 * k, -5 * k);
    g.lineStyle(3 * k, 0xffffff);
    if (isMuted()) {
      g.lineStyle(3 * k, 0xff6b6b).beginPath().moveTo(8 * k, -7 * k).lineTo(18 * k, 7 * k).moveTo(18 * k, -7 * k).lineTo(8 * k, 7 * k).strokePath();
    } else {
      g.beginPath().arc(4 * k, 0, 9 * k, -0.8, 0.8).strokePath();
      g.beginPath().arc(4 * k, 0, 15 * k, -0.8, 0.8).strokePath();
    }
  };
  draw();
  c.add([bg, g]);
  bg.on("pointerover", () => c.setScale(1.08)).on("pointerout", () => c.setScale(1));
  bg.on("pointerup", () => {
    setMuted(!isMuted());
    draw();
  });
  return c;
}
