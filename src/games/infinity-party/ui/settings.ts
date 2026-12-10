import { gamePlate } from "./gamePlate";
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
  const frame = gamePlate(scene, 0, 0, 60, 52, 0x263757, 0x9abdf7);
  const bg = scene.add.rectangle(0, 0, 60, 52).setInteractive({ useHandCursor: true });
  const icon = scene.add.image(0, 0, "ui-gear").setDisplaySize(r * 1.6, r * 1.6);
  c.add([frame, icon, bg]);
  bg.on("pointerover", () => c.setScale(1.08)).on("pointerout", () => c.setScale(1));
  bg.on("pointerup", () => openSettings(scene));
  return c;
}

function openSettings(scene: Phaser.Scene) {
  sfx.click();
  const blocker = scene.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.78).setOrigin(0).setDepth(499).setInteractive();
  const ov = scene.add.container(0, 0).setDepth(500);
  ov.once("destroy", () => blocker.destroy());
  ov.add(gamePlate(scene, 640, 360, 620, 420, 0x1b284a, 0x5c78ad));
  ov.add(gamePlate(scene, 640, 207, 584, 68, 0x2b406d, 0x536fa4));
  ov.add(scene.add.image(476, 205, "ui-gear").setDisplaySize(56, 56));
  ov.add(scene.add.text(520, 205, "SOZLAMALAR", { fontFamily: FONT, fontSize: "32px", fontStyle: "900", color: "#e4edff" }).setOrigin(0, 0.5));

  for (const { x, control, label, color } of [
    { x: 502, control: muteButton, label: "O‘YIN OVOZI", color: 0x28556a },
    { x: 778, control: musicButton, label: "MUSIQA", color: 0x4a3973 },
  ]) {
    ov.add(gamePlate(scene, x, 323, 258, 114, color, 0x627dac));
    ov.add(control(scene, x - 77, 322, 31));
    ov.add(scene.add.text(x - 27, 322, label, { fontFamily: FONT, fontSize: "18px", fontStyle: "900", color: "#e4edff" }).setOrigin(0, 0.5));
  }

  ov.add(gamePlate(scene, 640, 470, 534, 128, 0x212f50, 0x496590));
  ov.add(scene.add.text(640, 437, "BOT QIYINLIGI", { fontFamily: FONT, fontSize: "19px", fontStyle: "900", color: "#b3caf5" }).setOrigin(0.5));
  const chips = DIFFS.map((d, i) => {
    const x = 640 + (i - 1) * 157;
    const face = gamePlate(scene, x, 488, 140, 48, 0x314366, 0x5873a4);
    const active = gamePlate(scene, x, 488, 140, 48, d.color, 0x6f88a8);
    const hit = scene.add.rectangle(x, 488, 140, 48).setInteractive({ useHandCursor: true });
    const t = scene.add.text(x, 488, d.label, { fontFamily: FONT, fontSize: "20px", fontStyle: "900" }).setOrigin(0.5);
    ov.add([face, active, t, hit]);
    hit.on("pointerup", () => {
      setDifficulty(d.id);
      sfx.click();
      paint();
    });
    return { id: d.id, active, t };
  });
  function paint() {
    const difficulty = getDifficulty();
    for (const chip of chips) {
      const on = chip.id === difficulty;
      chip.active.setVisible(on);
      chip.t.setColor(on ? "#172038" : "#e4edff");
    }
  }
  paint();

  // yopish
  const close = scene.add.container(908, 207);
  const cb = scene.add.circle(0, 0, 24, 0xf04452).setStrokeStyle(3, 0x1a1033).setInteractive({ useHandCursor: true });
  const cx = scene.add.graphics();
  cx.lineStyle(5, 0xffffff).beginPath().moveTo(-8, -8).lineTo(8, 8).moveTo(8, -8).lineTo(-8, 8).strokePath();
  close.add([cb, cx]);
  ov.add(close);
  const shut = () => ov.destroy();
  cb.on("pointerup", shut);
  const kb = scene.input.keyboard;
  kb?.once("keydown-ESC", shut);
  ov.once("destroy", () => kb?.off("keydown-ESC", shut));

}
