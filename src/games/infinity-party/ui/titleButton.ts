import type * as Phaser from "phaser";
import { sfx } from "../core/sfx";

export const titlePalettes = {
  orange: ["#ffb550", "#f77a21", "#be4311", "#7a2c17"],
  gold: ["#fff18c", "#ffca37", "#efa51c", "#9d6017"],
  blue: ["#61bdff", "#2978ed", "#1951c1", "#142f72"],
  teal: ["#63edca", "#169e95", "#107179", "#124752"],
  violet: ["#6977b0", "#343c72", "#29244e", "#21193b"],
} as const;

type Palette = keyof typeof titlePalettes;

function face(scene: Phaser.Scene, width: number, height: number, palette: Palette) {
  const key = `party-title-${palette}-${width}-${height}`;
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, width + 20, height + 24)!;
  const ctx = texture.context;
  const [shine, middle, base, edge] = titlePalettes[palette];
  const radius = Math.floor(Math.min(20, height / 3));
  ctx.beginPath();
  ctx.roundRect(10, 6, width, height, radius);
  ctx.shadowColor = "#080c1a9e";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;
  const surface = ctx.createLinearGradient(0, 6, 0, height + 6);
  surface.addColorStop(0, middle);
  surface.addColorStop(1, base);
  ctx.fillStyle = surface;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(12, 8, width - 4, height - 4, radius - 2);
  ctx.strokeStyle = shine;
  ctx.globalAlpha = .42;
  ctx.lineWidth = 1;
  ctx.stroke();
  texture.refresh();
  return key;
}

export function titleButton(
  scene: Phaser.Scene, x: number, y: number, width: number, height: number,
  palette: Palette, name: string, action: () => void,
) {
  const art = scene.add.image(0, 7, face(scene, width, height, palette));
  const c = scene.add.container(x, y, [art]).setName(name);
  const focus = scene.add.graphics().setVisible(false);
  focus.lineStyle(3, 0xfff2ba).strokeRoundedRect(-width / 2 - 4, -height / 2 - 5, width + 8, height + 12, 24);
  c.add(focus);
  const hit = scene.add.zone(0, 0, width, height).setInteractive({ useHandCursor: true });
  c.add(hit);
  const run = () => {
    sfx.click();
    action();
  };
  const animate = (scale: number) => {
    scene.tweens.killTweensOf(c);
    scene.tweens.add({ targets: c, scale, duration: 105, ease: "Quad.out" });
  };
  hit.on("pointerover", () => animate(1.035));
  hit.on("pointerout", () => animate(1));
  hit.on("pointerdown", () => animate(.96));
  hit.on("pointerup", () => { animate(1); run(); });
  return { c, focus, run };
}

export function titleShortcut(scene: Phaser.Scene, x: number, y: number, texture: string, name: string, action: () => void) {
  const button = titleButton(scene, x, y, 75, 75, "violet", name, action);
  const icon = scene.add.image(0, -1, texture);
  icon.setScale(57 / Math.max(icon.width, icon.height));
  button.c.add(icon);
  return button;
}
