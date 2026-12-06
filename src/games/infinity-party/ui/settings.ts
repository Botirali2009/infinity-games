import * as Phaser from "phaser";
import { getDifficulty, setDifficulty } from "../core/quick";
import type { Difficulty } from "../core/match";
import { sfx } from "../core/sfx";
import { FONT } from "./button";
import { musicButton, muteButton } from "./mute";

const DIFFS: { id: Difficulty; label: string; color: number }[] = [
  { id: "easy", label: "OSON", color: 0x22cc4d },
  { id: "medium", label: "O'RTA", color: 0xffc93c },
  { id: "hard", label: "QIYIN", color: 0xf04452 },
];

/** Tishli g'ildirak tugmasi: sozlamalar oynasini ochadi (ovoz, musiqa, bot qiyinligi) */
export function settingsButton(scene: Phaser.Scene, x: number, y: number, r = 30) {
  const c = scene.add.container(x, y);
  const bg = scene.add.circle(0, 0, r + 2, 0x1a1033, 0.9).setStrokeStyle(4, 0x9b5cff).setInteractive({ useHandCursor: true });
  const g = scene.add.graphics();
  gear(g, 0xffffff, r * 0.62);
  c.add([bg, g]);
  bg.on("pointerover", () => c.setScale(1.08)).on("pointerout", () => c.setScale(1));
  bg.on("pointerup", () => openSettings(scene));
  return c;
}

function gear(g: Phaser.GameObjects.Graphics, color: number, R: number) {
  g.fillStyle(color);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.fillCircle(Math.cos(a) * R * 0.92, Math.sin(a) * R * 0.92, R * 0.26);
  }
  g.fillCircle(0, 0, R * 0.8);
  g.fillStyle(0x1a1033).fillCircle(0, 0, R * 0.36);
}

function openSettings(scene: Phaser.Scene) {
  sfx.click();
  const ov = scene.add.container(0, 0).setDepth(500);
  ov.add(scene.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.78).setOrigin(0).setInteractive());
  ov.add(scene.add.rectangle(640, 360, 620, 420, 0x1a1033, 0.98).setStrokeStyle(5, 0x9b5cff));
  const hg = scene.add.graphics({ x: 470, y: 205 });
  gear(hg, 0xffc93c, 18);
  ov.add(hg);
  ov.add(scene.add.text(500, 205, "SOZLAMALAR", { fontFamily: FONT, fontSize: "32px", fontStyle: "900", color: "#ffc93c" }).setOrigin(0, 0.5));

  // ovoz va musiqa
  ov.add(muteButton(scene, 560, 300, 34));
  ov.add(musicButton(scene, 720, 300, 34));

  // bot qiyinligi: robot ikonkasi + 3 tugma
  const rb = scene.add.graphics({ x: 400, y: 420 });
  rb.fillStyle(0xd8d4ff).fillRoundedRect(-22, -18, 44, 36, 9).fillRect(-3, -30, 6, 12).fillCircle(0, -32, 5);
  rb.fillStyle(0x1a1033).fillCircle(-9, -2, 5).fillCircle(9, -2, 5).fillRect(-9, 9, 18, 3);
  ov.add(rb);
  const chips: { d: Difficulty; bg: Phaser.GameObjects.Rectangle; t: Phaser.GameObjects.Text; color: number }[] = [];
  const paint = () =>
    chips.forEach((k) => {
      const on = k.d === getDifficulty();
      k.bg.setFillStyle(on ? k.color : 0x0b0620).setStrokeStyle(4, on ? 0xffffff : 0x5a33a8);
      k.t.setColor(on ? "#1a1033" : "#ffffff");
    });
  DIFFS.forEach((d, i) => {
    const x = 520 + i * 130;
    const bg = scene.add.rectangle(x, 420, 118, 54).setInteractive({ useHandCursor: true });
    const t = scene.add.text(x, 420, d.label, { fontFamily: FONT, fontSize: "21px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
    bg.on("pointerup", () => {
      setDifficulty(d.id);
      sfx.click();
      paint();
    });
    chips.push({ d: d.id, bg, t, color: d.color });
    ov.add([bg, t]);
  });
  paint();

  // yopish
  const close = scene.add.container(926, 174);
  const cb = scene.add.circle(0, 0, 24, 0xf04452).setStrokeStyle(3, 0x1a1033).setInteractive({ useHandCursor: true });
  const cx = scene.add.graphics();
  cx.lineStyle(5, 0xffffff).beginPath().moveTo(-8, -8).lineTo(8, 8).moveTo(8, -8).lineTo(-8, 8).strokePath();
  close.add([cb, cx]);
  ov.add(close);
  const shut = () => ov.destroy();
  cb.on("pointerup", shut);
  scene.input.keyboard?.once("keydown-ESC", shut);
  ov.setScale(0.9).setAlpha(0);
  scene.tweens.add({ targets: ov, scale: 1, alpha: 1, duration: 180, ease: "Back.out" });
  // markazdan kattalashsin
  ov.setPosition(640 * 0.1, 360 * 0.1);
  scene.tweens.add({ targets: ov, x: 0, y: 0, duration: 180, ease: "Back.out" });
}
