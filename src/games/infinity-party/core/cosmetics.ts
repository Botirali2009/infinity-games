import type * as Phaser from "phaser";
import type { CharacterId } from "../config/characters";
import { equippedFor, shopItem } from "./shop";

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
  const item = shopItem(equippedFor(char).hat);
  if (!item || !scene.textures.exists(item.texture) || size < 30) return;
  const [dx, dy, scale] = HEAD[char];
  const width = size * scale * (topDown ? .74 : 1);
  const hat = scene.add.image(x + size * dx, y - size * dy * (topDown ? .32 : .49), item.texture)
    .setDisplaySize(width, width)
    .setName("equipped-hat");
  container.add(hat);
  return hat;
}

export function tankSkin(scene: Phaser.Scene, id: CharacterId) {
  const key = shopItem(equippedFor(id).tank)?.inGame;
  return key && scene.textures.exists(key) ? key : undefined;
}
