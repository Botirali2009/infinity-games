import type * as Phaser from "phaser";
import { FONT } from "./button";
import type { Draw } from "./drawicons";
import { partyUi } from "./kit";

export function tourText(scene: Phaser.Scene, x: number, y: number, value: string, fontSize: number, color = "#ffffff", fontStyle = "700", anchor = .5) {
  return scene.add.text(x, y, value, { fontFamily: FONT, fontSize, fontStyle, color }).setOrigin(anchor, .5);
}

export function tourCard(scene: Phaser.Scene, x: number, y: number, w: number, h: number, tint: number, alpha: number, selected = false) {
  const panel = scene.add.container(x, y);
  const key = `party-tour-card:${w}:${h}:${tint}:${alpha}`;
  if (!scene.textures.exists(key)) {
    const texture = scene.textures.createCanvas(key, w, h)!;
    const ctx = texture.context;
    const gradient = ctx.createLinearGradient(0, 0, w * .56, h);
    const hex = tint.toString(16).padStart(6, "0");
    gradient.addColorStop(0, `#${hex}${Math.round(Math.min(1, alpha * 2) * 255).toString(16).padStart(2, "0")}`);
    gradient.addColorStop(1, "rgba(20,18,51,.94)");
    ctx.beginPath();
    ctx.roundRect(.5, .5, w - 1, h - 1, 25);
    ctx.fillStyle = "#141233";
    ctx.fill();
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.15)";
    ctx.stroke();
    texture.refresh();
  }
  panel.add(scene.add.image(0, 0, key));
  if (selected) {
    const g = scene.add.graphics();
    panel.add(g);
    g.lineStyle(9, 0xffbd32, .23).strokeRoundedRect(-w / 2, -h / 2, w, h, 25);
    g.lineStyle(3, 0xffd23f).strokeRoundedRect(-w / 2, -h / 2, w, h, 25);
  }
  return panel;
}

export function placeBadge(scene: Phaser.Scene, x: number, y: number, place: number, radius: number) {
  const color = partyUi.place[place - 1] ?? 0x525573;
  return scene.add.container(x, y, [
    scene.add.circle(0, 0, radius, color),
    tourText(scene, 0, 0, String(place), radius, place < 4 ? "#141233" : "#ffffff", "800"),
  ]);
}

export const tourPlay: Draw = (g, c) => { g.fillStyle(c).fillTriangle(-5, -7, -5, 7, 7, 0); };

export function keepTourNavClear(scene: Phaser.Scene, screen: "cup" | "spin" | "step" | "results") {
  const canvas = scene.game.canvas;
  canvas.dataset.partyTour = screen;
  scene.events.once("shutdown", () => { delete canvas.dataset.partyTour; });
}
