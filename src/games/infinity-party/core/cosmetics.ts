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

export function vehicleSkin(scene: Phaser.Scene, id: CharacterId, slot: "tank" | "car") {
  const key = shopItem(equipmentFor(id)[slot])?.inGame;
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
  const colors = [0xffd568, 0xff7676, 0x50e5d4, 0xe5a1ff];
  if (item.id === "win_lightning") {
    const flare = scene.add.image(0, -size * .2, item.texture).setDisplaySize(size * 2.5, size * 2.5).setAlpha(.85);
    parent.add(flare);
    scene.tweens.add({ targets: flare, alpha: 0, duration: 340, onComplete: () => flare.destroy() });
    const bolt = scene.add.graphics();
    const segments = [[-.30, -1.18], [-.62, -.56], [-.35, -.61], [-.66, .08], [-.38, -.03], [-.53, .45]];
    for (const [width, color, alpha] of [[15, 0x43cdf3, .33], [7, 0x72edff, .9], [2, 0xf5ffff, 1]]) {
      bolt.lineStyle(width, color, alpha).beginPath().moveTo(segments[0][0] * size, segments[0][1] * size);
      for (const [x, y] of segments.slice(1)) bolt.lineTo(x * size, y * size);
      bolt.strokePath();
    }
    parent.add(bolt);
    scene.tweens.add({ targets: bolt, alpha: 0, duration: 170, yoyo: true, repeat: 1,
      onComplete: () => bolt.destroy() });
    return;
  }

  if (item.id === "win_fireworks") {
    const rocket = scene.add.graphics({ x: size * .48, y: size * .76 });
    rocket.fillStyle(0xffb24a, .61).fillTriangle(0, 20, -4, 0, 4, 0);
    rocket.fillStyle(0xfff3b2).fillCircle(0, 0, 5);
    parent.add(rocket);
    scene.tweens.add({
      targets: rocket, y: -size * .54, duration: 380, ease: "Quad.easeIn",
      onComplete: () => {
        rocket.destroy();
        if (!parent.active) return;
        const flash = scene.add.image(size * .48, -size * .54, item.texture);
        const scale = size * 2.3 / Math.max(flash.width, flash.height);
        flash.setScale(scale * .2);
        parent.add(flash);
        scene.tweens.add({ targets: flash, scale, alpha: 0, duration: 680, ease: "Cubic.easeOut", onComplete: () => flash.destroy() });
        for (let i = 0; i < 15; i++) {
          const angle = i * 2.4;
          const spark = scene.add.graphics({ x: flash.x, y: flash.y });
          spark.fillStyle(i % 4 === 0 ? 0x7af5df : 0xffce69).fillEllipse(0, 0, 12, 3);
          spark.setRotation(angle);
          parent.add(spark);
          scene.tweens.add({ targets: spark, x: flash.x + Math.cos(angle) * size, y: flash.y + Math.sin(angle) * size,
            alpha: 0, duration: 720 + i * 12, ease: "Cubic.easeOut", onComplete: () => spark.destroy() });
        }
      },
    });
    return;
  }

  const stars = item.id === "win_stars";
  if (stars) {
    const trail = scene.add.image(0, size * .35, item.texture).setDisplaySize(size * 2.4, size * 2.4).setAlpha(.75);
    parent.add(trail);
    scene.tweens.add({ targets: trail, y: -size * .6, alpha: 0, duration: 940, ease: "Cubic.easeOut", onComplete: () => trail.destroy() });
  }
  for (let i = 0; i < 16; i++) {
    const angle = i * 2.4;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const particle = scene.add.graphics({
      x: dx * size * .5,
      y: stars ? dy * size * .45 : -size * (.76 + (i % 5) * .12),
    });
    const color = colors[i % colors.length];
    if (stars) {
      particle.fillStyle(color).fillTriangle(-7, 0, 7, 0, 0, -8).fillTriangle(-7, 0, 7, 0, 0, 8);
      particle.fillStyle(0xfff5c6).fillCircle(0, 0, 2);
    } else particle.fillStyle(color).fillRoundedRect(-4, -7, 8, 14, 2);
    particle.setAlpha(0);
    parent.add(particle);
    scene.tweens.add({
      targets: particle, x: dx * size * 1.25,
      y: stars ? dy * size * 1.12 : size * 1.1,
      alpha: { from: 1, to: 0 }, angle: 180 + 40 * dx,
      duration: stars ? 820 : 1150, delay: i * 39,
      ease: stars ? "Cubic.easeOut" : "Sine.easeIn",
      onComplete: () => particle.destroy(),
    });
  }
}

export function equippedVictory(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, char: CharacterId, size?: number) {
  playVictory(scene, parent, equipmentFor(char).victory, size);
}
