import type * as Phaser from "phaser";
import { isMuted, music, setMuted } from "../core/sfx";
import { gamePlate } from "./gamePlate";

export function muteButton(scene: Phaser.Scene, x: number, y: number, r = 26) {
  return audioButton(scene, x, y, r, "ui-speaker", isMuted, () => setMuted(!isMuted()));
}

export function musicButton(scene: Phaser.Scene, x: number, y: number, r = 26) {
  return audioButton(scene, x, y, r, "ui-music", () => music.isOff(), () => music.setOff(!music.isOff()));
}

function audioButton(
  scene: Phaser.Scene, x: number, y: number, r: number, texture: string,
  isOff: () => boolean, toggle: () => void,
) {
  const c = scene.add.container(x, y);
  const face = gamePlate(scene, 0, 0, r * 2, r * 2, 0x293d62, 0x5685aa);
  const icon = scene.add.image(0, 0, texture).setDisplaySize(r * 1.7, r * 1.7);
  const marker = scene.add.graphics({ x: r * .65, y: r * .65 });
  const hit = scene.add.rectangle(0, 0, r * 2, r * 2).setInteractive({ useHandCursor: true });
  const draw = () => {
    const off = isOff();
    icon.setAlpha(off ? .52 : 1);
    marker.clear().fillStyle(0x121d34).fillCircle(0, 0, 9)
      .fillStyle(off ? 0xf5798e : 0x69e3bf).fillCircle(0, 0, 6);
    if (off) marker.lineStyle(2, 0x361a31).lineBetween(-3, 3, 3, -3);
  };
  draw();
  c.add([face, icon, marker, hit]);
  hit.on("pointerover", () => c.setScale(1.08)).on("pointerout", () => c.setScale(1));
  hit.on("pointerup", () => {
    toggle();
    draw();
  });
  return c;
}
