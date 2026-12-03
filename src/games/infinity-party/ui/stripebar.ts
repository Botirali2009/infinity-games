import * as Phaser from "phaser";

const TEX = "ui-stripe";

/** Diagonal chiziqli naqsh (bir marta yaratiladi, hamma chiziqlarda ishlatiladi). */
export function makeStripeTexture(scene: Phaser.Scene) {
  if (scene.textures.exists(TEX)) return;
  const s = 32;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0xffffff, 0.22);
  for (let k = -s; k < s * 2; k += s) g.fillPoints([new Phaser.Geom.Point(k, s), new Phaser.Geom.Point(k + s / 2, 0), new Phaser.Geom.Point(k + s, 0), new Phaser.Geom.Point(k + s / 2, s)], true);
  g.generateTexture(TEX, s, s);
  g.destroy();
}

/**
 * To'lib borayotgan chiziq: qorong'i yo'lak, rangli to'lish, ustida yuguruvchi diagonal chiziqlar va yaltiroq.
 * setValue(0..1) — silliq o'zgaradi.
 */
export class StripeBar extends Phaser.GameObjects.Container {
  private fill: Phaser.GameObjects.Graphics;
  private stripes: Phaser.GameObjects.TileSprite;
  private shine: Phaser.GameObjects.Rectangle;
  private target = 0;
  private shown = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private bw: number,
    private bh: number,
    private tint0: number,
  ) {
    super(scene, x, y);
    const w = bw, h = bh;
    makeStripeTexture(scene);
    const r = h / 2;
    const track = scene.add.graphics();
    track.fillStyle(0x000000, 0.45).fillRoundedRect(-w / 2 - 4, -h / 2 - 4 + 3, w + 8, h + 8, r + 4);
    track.fillStyle(0x0d0a1c, 1).fillRoundedRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, r + 4);
    track.lineStyle(2, 0x4a4470, 1).strokeRoundedRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8, r + 4);
    this.fill = scene.add.graphics();
    this.stripes = scene.add.tileSprite(-w / 2 + 3, 0, 1, h - 6, TEX).setOrigin(0, 0.5);
    this.shine = scene.add.rectangle(-w / 2 + r, -h / 2 + h * 0.28, 1, Math.max(2, h * 0.16), 0xffffff, 0.35).setOrigin(0, 0.5);
    this.add([track, this.fill, this.stripes, this.shine]);
    scene.add.existing(this);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.tick, this);
    this.once(Phaser.GameObjects.Events.DESTROY, () => scene.events.off(Phaser.Scenes.Events.UPDATE, this.tick, this));
    this.draw();
  }

  setValue(v: number, instant = false) {
    this.target = Phaser.Math.Clamp(v, 0, 1);
    if (instant) {
      this.shown = this.target;
      this.draw();
    }
    return this;
  }

  setColor(c: number) {
    this.tint0 = c;
    this.draw();
    return this;
  }

  private tick(_t: number, dms: number) {
    this.stripes.tilePositionX -= dms * 0.06;
    if (Math.abs(this.target - this.shown) > 0.001) {
      this.shown += (this.target - this.shown) * Math.min(1, dms / 120);
      this.draw();
    }
  }

  private draw() {
    const w = this.bw, h = this.bh;
    const fw = Math.max(h, w * this.shown);
    const vis = this.shown > 0.003;
    const dark = Phaser.Display.Color.ValueToColor(this.tint0).darken(25).color;
    this.fill.clear();
    if (vis) {
      this.fill.fillStyle(dark, 1).fillRoundedRect(-w / 2, -h / 2, fw, h, h / 2);
      this.fill.fillStyle(this.tint0, 1).fillRoundedRect(-w / 2, -h / 2, fw, h - 4, { tl: h / 2, tr: h / 2, bl: h / 2.6, br: h / 2.6 });
    }
    this.stripes.setVisible(vis).setSize(Math.max(1, fw - h * 0.6), h - 6).setX(-w / 2 + h * 0.3);
    this.shine.setVisible(vis).setSize(Math.max(1, fw - h * 1.2), this.shine.height);
  }
}
