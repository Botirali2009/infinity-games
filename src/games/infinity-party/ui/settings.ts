import { arcade, arcadePanel } from "./arcadePanel";
import * as Phaser from "phaser";
import { getDifficulty, setDifficulty } from "../core/quick";
import type { Difficulty } from "../core/match";
import { sfx } from "../core/sfx";
import { resetStats } from "../core/stats";
import { FONT } from "./button";
import { ctaButton, ghostButton, modal } from "./kit";
import { volumeSliders } from "./volumeSliders";

const DIFFS: { id: Difficulty; label: string }[] = [
  { id: "easy", label: "OSON" },
  { id: "medium", label: "O'RTA" },
  { id: "hard", label: "QIYIN" },
];

/** Tishli g'ildirak tugmasi: sozlamalar oynasini ochadi (ovoz, musiqa, bot qiyinligi) */
export function settingsButton(scene: Phaser.Scene, x: number, y: number, r = 30) {
  const c = scene.add.container(x, y);
  const frame = arcadePanel(scene, 0, 0, 60, 52, 0x263757, 0x9abdf7);
  const bg = scene.add.rectangle(0, 0, 60, 52).setInteractive({ useHandCursor: true });
  const icon = scene.add.image(0, 0, "ui-gear").setDisplaySize(r * 1.6, r * 1.6);
  c.add([frame, icon, bg]);
  bg.on("pointerover", () => c.setScale(1.08)).on("pointerout", () => c.setScale(1));
  bg.on("pointerup", () => openSettings(scene));
  return c;
}

export function openSettings(scene: Phaser.Scene) {
  sfx.click();
  const blocker = scene.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.78).setOrigin(0).setDepth(499).setInteractive();
  const ov = scene.add.container(0, 0).setDepth(500);
  ov.once("destroy", () => blocker.destroy());
  ov.add(arcadePanel(scene, 640, 360, 650, 504, arcade.navy, 0x5c78ad));
  ov.add(scene.add.image(396, 175, "ui-gear").setDisplaySize(48, 48));
  ov.add(scene.add.text(435, 175, "SOZLAMALAR", { fontFamily: FONT, fontSize: "34px", fontStyle: "900", color: "#eef4ff" }).setOrigin(0, 0.5));
  volumeSliders(scene, ov);

  ov.add(scene.add.text(640, 453, "BOT QIYINLIGI", { fontFamily: FONT, fontSize: "18px", fontStyle: "900", color: "#b3caf5" }).setOrigin(0.5));
  const chips = DIFFS.map((d, i) => {
    const x = 640 + (i - 1) * 157;
    const face = arcadePanel(scene, x, 505, 140, 48, 0x314366, 0x5873a4);
    const active = arcadePanel(scene, x, 505, 140, 48, arcade.blue, 0x8daaff);
    const hit = scene.add.rectangle(x, 505, 140, 48).setInteractive({ useHandCursor: true });
    const t = scene.add.text(x, 505, d.label, { fontFamily: FONT, fontSize: "20px", fontStyle: "900" }).setOrigin(0.5);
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
      chip.t.setColor(on ? "#ffffff" : "#b8c8eb");
    }
  }
  paint();

  // yopish
  const close = scene.add.container(918, 175);
  const cb = scene.add.circle(0, 0, 24, 0x334466).setStrokeStyle(1, 0x768dbd).setInteractive({ useHandCursor: true });
  const cx = scene.add.graphics();
  cx.lineStyle(5, 0xffffff).beginPath().moveTo(-8, -8).lineTo(8, 8).moveTo(8, -8).lineTo(-8, 8).strokePath();
  close.add([cb, cx]);
  ov.add(close);
  let confirmation: Phaser.GameObjects.Container | undefined;
  const shut = () => ov.destroy();
  const escape = () => {
    if (confirmation) confirmation.destroy();
    else shut();
  };
  cb.on("pointerup", shut);
  const kb = scene.input.keyboard;
  kb?.on("keydown-ESC", escape);
  ov.once("destroy", () => {
    confirmation?.destroy();
    kb?.off("keydown-ESC", escape);
  });

  const reset = ghostButton(scene, 640, 571, 306, 38, "Statistikani tozalash", () => {
    const cancel = () => confirmation?.destroy();
    confirmation = modal(scene, 496, 188, "Statistika tozalansinmi?", cancel).setDepth(501);
    confirmation.once("destroy", () => { confirmation = undefined; });
    confirmation.add([
      ghostButton(scene, -104, 35, 175, 48, "Bekor", cancel),
      ctaButton(scene, 104, 35, 175, 48, "Tozalash", () => {
        resetStats();
        shut();
        scene.events.emit("stats:reset");
      }, { fontSize: 19 }),
    ]);
  });
  reset.getAt<Phaser.GameObjects.Text>(1).setColor("#ff8899");
  ov.add(reset);

}
