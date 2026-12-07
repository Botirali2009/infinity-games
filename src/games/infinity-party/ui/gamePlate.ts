import * as Phaser from "phaser";

export function gamePlate(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  color: number,
  rim = 0x475e83,
) {
  const plate = scene.add.graphics({ x, y });
  const radius = Math.min(height * .3, 19);
  const base = Phaser.Display.Color.IntegerToColor(color).darken(35).color;
  plate.fillStyle(0x060a17, .58).fillRoundedRect(-width / 2, -height / 2 + 6, width, height, radius);
  plate.fillStyle(base).fillRoundedRect(-width / 2, -height / 2 + 3, width, height, radius);
  plate.fillStyle(color).fillRoundedRect(-width / 2, -height / 2, width, height, radius);
  plate.fillStyle(0xffffff, .09).fillRoundedRect(-width / 2 + 5, -height / 2 + 4, width - 10, height * .30, radius * .58);
  plate.lineStyle(2, rim).strokeRoundedRect(-width / 2, -height / 2, width, height, radius);
  return plate;
}
