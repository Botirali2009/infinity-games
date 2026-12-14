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
  const radius = Math.min(height * .3, width * .18, height >= 200 ? 30 : 18);
  const base = Phaser.Display.Color.IntegerToColor(color).darken(35).color;
  plate.fillStyle(0x060a17, .58).fillRoundedRect(-width / 2, -height / 2 + 6, width, height, radius);
  plate.fillStyle(base).fillRoundedRect(-width / 2, -height / 2 + 3, width, height, radius);
  plate.fillStyle(color).fillRoundedRect(-width / 2, -height / 2, width, height, radius);
  plate.fillStyle(0xffffff, .09).fillRoundedRect(-width / 2 + 5, -height / 2 + 4, width - 10, Math.min(height * .30, 24), radius * .58);
  plate.lineStyle(2, rim).strokeRoundedRect(-width / 2, -height / 2, width, height, radius);
  return plate;
}

/** Rasterize a rounded, cover-cropped thumbnail once per texture and size. */
export function cardArt(scene: Phaser.Scene, x: number, y: number, key: string, width: number, height: number, options: { radius?: number; shade?: boolean } = {}) {
  if (!scene.textures.exists(key)) return scene.add.image(x, y, key).setDisplaySize(width, height);
  const rounded = `${key}-card-${width}x${height}${options.radius || options.shade ? `-${options.radius ?? 11}-${!!options.shade}` : ""}`;
  if (!scene.textures.exists(rounded)) {
    const source = scene.textures.get(key).getSourceImage() as HTMLImageElement;
    const canvas = scene.textures.createCanvas(rounded, width * 2, height * 2);
    if (!canvas) return scene.add.image(x, y, key).setDisplaySize(width, height);
    const ctx = canvas.context;
    const scale = Math.max(width / source.width, height / source.height);
    const w = source.width * scale;
    const h = source.height * scale;
    ctx.scale(2, 2);
    ctx.beginPath();
    ctx.roundRect(0, 0, width, height, options.radius ?? 11);
    ctx.clip();
    ctx.drawImage(source, (width - w) / 2, (height - h) / 2, w, h);
    if (options.shade) {
      const tint = ctx.createLinearGradient(0, height * .55, 0, height);
      tint.addColorStop(0, "rgba(20,18,51,0)");
      tint.addColorStop(1, "rgba(20,18,51,.9)");
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, width, height);
    }
    canvas.refresh();
  }
  return scene.add.image(x, y, rounded).setDisplaySize(width, height);
}
