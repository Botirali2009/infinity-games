import type * as Phaser from "phaser";
import type { CharacterId } from "../config/characters";
import { cleanEquipment, equippedFor, shopItem } from "./shop";
import { onlineSession } from "../online/session";

function equipmentFor(char: CharacterId) {
  const session = onlineSession.get();
  return session ? cleanEquipment(session.cosmetics?.[char]) : equippedFor(char);
}

const HEAD: Record<CharacterId, [number, number, number]> = {
  bolt: [0, .88, 1.05],
  ray: [0, .91, 1.06],
  blaze: [.03, .96, 1.02],
  mint: [-.03, .97, 1.02],
};

export function attachHat(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  char: CharacterId,
  size: number,
  x = 0,
  y = 0,
  topDown = false,
) {
  const item = shopItem(equipmentFor(char).hat);
  if (!item || !scene.textures.exists(item.texture) || size < 30) return;
  const [dx, dy, scale] = HEAD[char];
  const width = size * scale * (topDown ? .74 : 1);
  const hat = scene.add.image(x + size * dx, y - size * dy * (topDown ? .32 : .49), item.texture)
    .setDisplaySize(width, width)
    .setName("equipped-hat");
  container.add(hat);
  return hat;
}

export function lobbyPortrait(scene: Phaser.Scene, x: number, y: number, char: CharacterId, size: number) {
  const art = scene.add.image(0, 0, `lobby-${char}`);
  art.setScale(size / Math.max(art.width, art.height));
  const portrait = scene.add.container(x, y, [art]).setSize(art.displayWidth, art.displayHeight);
  attachHat(scene, portrait, char, size * .56, 0, -size * .18);
  return portrait;
}

export function tankSkin(scene: Phaser.Scene, id: CharacterId) {
  const key = shopItem(equipmentFor(id).tank)?.inGame;
  return key && scene.textures.exists(key) ? key : undefined;
}

export function playVictory(
  scene: Phaser.Scene,
  parent: Phaser.GameObjects.Container,
  itemId: string | undefined,
  size = 75,
) {
  const item = shopItem(itemId);
  if (item?.slot !== "victory" || !scene.textures.exists(item.texture)) return;
  const count = item.id === "win_lightning" ? 5 : 12;
  for (let i = 0; i < count; i++) {
    const angle = i / count * Math.PI * 2;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const falling = item.id === "win_confetti";
    const lightning = item.id === "win_lightning";
    const stars = item.id === "win_stars";
    const initial = lightning ? 42 : 23;
    const particle = scene.add.image(falling ? dx * size : dx * 18, falling ? -size : dy * 18, item.texture)
      .setDisplaySize(initial, initial).setAlpha(0);
    parent.add(particle);
    scene.tweens.add({
      targets: particle,
      x: dx * size * (lightning ? .9 : 1.4),
      y: falling ? size * 1.25 : dy * size,
      alpha: { from: 1, to: 0 },
      angle: stars ? 220 : lightning ? dx * 18 : dx * 65,
      duration: lightning ? 300 : falling ? 1120 : 820,
      delay: lightning ? i * 88 : i * 35,
      ease: falling ? "Sine.easeIn" : "Cubic.easeOut",
      onComplete: () => particle.destroy(),
    });
  }
}

export function equippedVictory(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, char: CharacterId, size?: number) {
  playVictory(scene, parent, equipmentFor(char).victory, size);
}
