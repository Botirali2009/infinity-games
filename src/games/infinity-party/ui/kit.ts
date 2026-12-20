import * as Phaser from "phaser";
import { getCoins, onCoins } from "../core/coins";
import { FONT } from "./button";
import type { Draw } from "./drawicons";

export const partyUi = {
  background: 0x141233,
  panel: 0x101230,
  modal: 0x1d1a45,
  text: "#ffffff",
  muted: "#b9b7cc",
  player: [0x3b6dff, 0xff4d5e, 0xffb800, 0x22c55e],
  rarity: [0x9aa4b8, 0x4f8bff, 0xb06bff, 0xffc21a],
  place: [0xffd23f, 0xd7dbe6, 0xe8964f],
  enabled: 0x2fd36b,
} as const;

type Backdrop = "art" | "blur" | "dark" | "modal-art";
type Icon = Draw | string;

export function sceneBackdrop(scene: Phaser.Scene, kind: Backdrop) {
  const width = scene.scale.width;
  const height = scene.scale.height;
  if (kind === "art") return scene.add.image(0, 0, "title").setOrigin(0).setDisplaySize(width, height).setDepth(-100);

  const key = `party-ui-backdrop:${kind}:${width}:${height}`;
  if (!scene.textures.exists(key)) {
    const texture = scene.textures.createCanvas(key, width, height)!;
    const context = texture.context;
    if (kind === "blur" || kind === "modal-art") {
      context.filter = "blur(18px)";
      context.drawImage(scene.textures.get("title").getSourceImage() as HTMLImageElement, -44, -44, width + 88, height + 88);
      context.filter = "none";
      const tint = context.createLinearGradient(0, 0, 0, height);
      tint.addColorStop(0, kind === "modal-art" ? "rgba(20,18,51,.38)" : "rgba(20,18,51,.72)");
      tint.addColorStop(1, kind === "modal-art" ? "rgba(20,18,51,.52)" : "rgba(20,18,51,.90)");
      context.fillStyle = tint;
    } else {
      const tint = context.createRadialGradient(width / 2, height * .4, 0, width / 2, height * .4, width * .62);
      tint.addColorStop(0, "#2c2670");
      tint.addColorStop(1, "#141233");
      context.fillStyle = tint;
      context.fillRect(0, 0, width, height);
      context.fillStyle = "rgba(255,255,255,.035)";
      for (let i = 0; i < 10; i++) {
        context.beginPath();
        context.moveTo(width / 2, height * .4);
        context.arc(width / 2, height * .4, width, i * Math.PI / 5, i * Math.PI / 5 + .11);
        context.closePath();
        context.fill();
      }
      texture.refresh();
      return scene.add.image(0, 0, key).setOrigin(0).setDepth(-100);
    }
    context.fillRect(0, 0, width, height);
    texture.refresh();
  }
  return scene.add.image(0, 0, key).setOrigin(0).setDepth(-100);
}

export function glassPanel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, radius = 24) {
  const g = scene.add.graphics({ x, y });
  g.fillStyle(0x090820, .24).fillRoundedRect(-w / 2, -h / 2 + 6, w, h, radius);
  g.fillStyle(partyUi.panel, .58).fillRoundedRect(-w / 2, -h / 2, w, h, radius);
  g.lineStyle(1, 0xffffff, .14).strokeRoundedRect(-w / 2, -h / 2, w, h, radius);
  return g;
}

function iconAt(scene: Phaser.Scene, x: number, y: number, icon: Icon, color: number) {
  if (typeof icon === "string") return scene.add.image(x, y, icon).setDisplaySize(28, 28);
  const graphics = scene.add.graphics({ x, y });
  icon(graphics, color);
  return graphics;
}

export function control(scene: Phaser.Scene, x: number, y: number, w: number, h: number, onTap: () => void, children: Phaser.GameObjects.GameObject[]) {
  const hit = scene.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
  const group = scene.add.container(x, y, [...children, hit]);
  const lift = (offset: number) => {
    scene.tweens.killTweensOf(group);
    scene.tweens.add({ targets: group, y: y + offset, duration: 100, ease: "Sine.Out" });
  };
  hit.on("pointerover", () => lift(-2));
  hit.on("pointerout", () => lift(0));
  hit.on("pointerdown", () => lift(2));
  hit.on("pointerup", () => { lift(-2); onTap(); });
  group.setData("activate", onTap);
  return group;
}

function text(scene: Phaser.Scene, x: number, y: number, label: string, color: string = partyUi.text, fontSize = 18, fontStyle = "700") {
  return scene.add.text(x, y, label, { fontFamily: FONT, fontSize, fontStyle, color }).setOrigin(.5);
}

export function ctaButton(scene: Phaser.Scene, x: number, y: number, w: number, h: number, label: string, onTap: () => void, options: { icon?: Icon; subtitle?: string; fontSize?: number; iconX?: number } = {}) {
  const key = `party-ui-cta:${w}:${h}`;
  if (!scene.textures.exists(key)) {
    const texture = scene.textures.createCanvas(key, w + 24, h + 24)!;
    const context = texture.context;
    const gradient = context.createLinearGradient(0, 12, 0, h + 12);
    gradient.addColorStop(0, "#ffe45c");
    gradient.addColorStop(.88, "#ffb31a");
    gradient.addColorStop(1, "#b96c08");
    context.shadowColor = "rgba(255,190,45,.55)";
    context.shadowBlur = 12;
    context.fillStyle = gradient;
    context.beginPath();
    context.roundRect(12.5, 12.5, w - 1, h - 1, Math.min(24, h / 2));
    context.fill();
    context.shadowBlur = 0;
    context.strokeStyle = "rgba(255,255,255,.7)";
    context.stroke();
    texture.refresh();
  }
  const children: Phaser.GameObjects.GameObject[] = [
    scene.add.image(0, 0, key),
    text(scene, options.icon ? 42 : 0, options.subtitle ? -12 : 0, label.toLocaleUpperCase("uz"), "#1a1230", options.fontSize ?? 26, "italic 900"),
  ];
  if (options.icon) children.push(iconAt(scene, options.iconX ?? -w / 2 + 31, 0, options.icon, 0x1a1230));
  if (options.subtitle) children.push(text(scene, options.icon ? 42 : 0, 22, options.subtitle, "#59381c", 14));
  return control(scene, x, y, w, h, onTap, children);
}

export function ghostButton(scene: Phaser.Scene, x: number, y: number, w: number, h: number, label: string, onTap: () => void) {
  return control(scene, x, y, w, h, onTap, [glassPanel(scene, 0, 0, w, h), text(scene, 0, 0, label)]);
}

export function pillTabs(scene: Phaser.Scene, x: number, y: number, labels: readonly string[], active: number, onChange: (index: number) => void, w = 120) {
  const height = 42;
  return scene.add.container(x, y, labels.map((label, i) => {
    const selected = i === active;
    const panel = selected
      ? scene.add.graphics().fillStyle(0xffffff).fillRoundedRect(-w / 2, -height / 2, w, height, height / 2)
      : glassPanel(scene, 0, 0, w, height, height / 2);
    const caption = text(scene, 0, 0, label, selected ? "#141233" : partyUi.text, 15);
    caption.setScale(Math.min(1, (w - 12) / caption.width));
    return control(scene, (i - (labels.length - 1) / 2) * (w + 8), 0, w, height, () => onChange(i), [panel, caption]);
  }));
}

export function iconButton(scene: Phaser.Scene, x: number, y: number, icon: Icon, onTap: () => void, options: { badge?: boolean } = {}) {
  const children: Phaser.GameObjects.GameObject[] = [glassPanel(scene, 0, 0, 50, 50, 25), iconAt(scene, 0, 0, icon, 0xffffff)];
  if (options.badge !== undefined) children.push(scene.add.circle(16, -14, 5, 0xff4d5e).setStrokeStyle(1, 0x141233).setVisible(options.badge).setName("badge"));
  return control(scene, x, y, 50, 50, onTap, children);
}

export function coinPill(scene: Phaser.Scene, x: number, y: number) {
  const value = text(scene, 0, 0, String(getCoins()));
  const group = scene.add.container(x, y, [
    glassPanel(scene, 0, 0, 150, 44, 22),
    scene.add.image(-51, 0, "a-coin").setDisplaySize(27, 27),
    value,
    text(scene, 51, 0, "+", "#2fd36b", 22),
  ]);
  const unsubscribe = onCoins((coins) => value.setText(String(coins)));
  group.once("destroy", unsubscribe);
  return group;
}

export function modal(scene: Phaser.Scene, w: number, h: number, title: string, onClose: () => void) {
  const blocker = scene.add.rectangle(0, 0, scene.scale.width, scene.scale.height, 0x0a091e, .62).setInteractive();
  const panel = scene.add.graphics()
    .fillStyle(partyUi.modal).fillRoundedRect(-w / 2, -h / 2, w, h, 30)
    .lineStyle(1, 0xffffff, .16).strokeRoundedRect(-w / 2, -h / 2, w, h, 30);
  const close = iconButton(scene, w / 2 - 36, -h / 2 + 35, (g, color) => {
    g.lineStyle(3, color).beginPath().moveTo(-6, -6).lineTo(6, 6).moveTo(6, -6).lineTo(-6, 6).strokePath();
  }, onClose);
  return scene.add.container(scene.scale.width / 2, scene.scale.height / 2,
    [blocker, panel, text(scene, 0, -h / 2 + 38, title.toLocaleUpperCase("uz"), partyUi.text, 26, "italic 900"), close]).setDepth(100);
}

export function menuModal(scene: Phaser.Scene, name: string, w: number, h: number, close: () => void) {
  const panel = modal(scene, w, h, "", close).setName(name).setDepth(600);
  const backdrop = sceneBackdrop(scene, "modal-art").setPosition(-640, -360);
  panel.addAt(backdrop, 1);
  return panel;
}

export const menuModalOpen = (scene: Phaser.Scene) =>
  scene.children.list.some((child) => "depth" in child && Number(child.depth) >= 600);

export function toggle(scene: Phaser.Scene, x: number, y: number, on: boolean, onChange: (next: boolean) => void) {
  const track = scene.add.graphics();
  const thumb = scene.add.circle(0, 0, 10, 0xffffff);
  const paint = () => {
    track.clear().fillStyle(on ? partyUi.enabled : 0x393653).fillRoundedRect(-25, -14, 50, 28, 14);
    thumb.setX(on ? 11 : -11);
  };
  paint();
  return control(scene, x, y, 50, 28, () => { on = !on; paint(); onChange(on); }, [track, thumb]);
}

export function slider(scene: Phaser.Scene, x: number, y: number, width: number, value: number, onChange: (next: number) => void) {
  const track = scene.add.rectangle(0, 0, width, 6, 0x393653);
  const knob = scene.add.circle((Phaser.Math.Clamp(value, 0, 1) - .5) * width, 0, 10, 0xffd23f);
  const hit = scene.add.zone(0, 0, width, 36).setInteractive({ useHandCursor: true });
  const group = scene.add.container(x, y, [track, knob, hit]);
  const update = (_pointer: Phaser.Input.Pointer, localX: number) => {
    const next = Phaser.Math.Clamp(localX / width, 0, 1);
    knob.setX((next - .5) * width);
    onChange(next);
  };
  hit.on("pointerdown", update);
  hit.on("pointermove", (pointer: Phaser.Input.Pointer, localX: number) => { if (pointer.isDown) update(pointer, localX); });
  return group;
}

export const segmented = pillTabs;
