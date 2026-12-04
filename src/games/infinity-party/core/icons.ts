import * as Phaser from "phaser";
import { FONT } from "../ui/button";

/**
 * HUD va natijalar uchun ikonkalar. Matnda so'z o'rniga belgi yoziladi: `{heart}3` → yurak ikonkasi + 3.
 * Qoida: "jon", "ochko" kabi so'zlar ekranda yozilmaydi — faqat ikonkalar.
 */
export const ICON_KEYS: Record<string, string> = {
  heart: "ic-heart",
  medal: "ic-medal",
  clock: "ic-clock",
  hit: "ic-hit",
  bite: "ic-bite",
  flag: "ic-flag",
  down: "ic-down",
  coin: "a-coin",
  star: "a-star",
  fish: "fishing-fish_orange",
  balloon: "balloon-balloon_red",
  chicken: "td-chicken-chicken",
  mole: "mole-mole",
};

/** Kod bilan chiziladigan ikonkalar (bir marta, Preload'da). */
export function makeIcons(scene: Phaser.Scene) {
  const S = 64;
  const make = (key: string, draw: (g: Phaser.GameObjects.Graphics) => void) => {
    if (scene.textures.exists(key)) return;
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    draw(g);
    g.generateTexture(key, S, S);
    g.destroy();
  };
  make("ic-heart", (g) => {
    g.fillStyle(0x9e1b2a).fillCircle(21, 24, 15).fillCircle(43, 24, 15).fillTriangle(7, 30, 57, 30, 32, 58);
    g.fillStyle(0xf04452).fillCircle(21, 22, 13).fillCircle(43, 22, 13).fillTriangle(9, 26, 55, 26, 32, 53);
    g.fillStyle(0xffffff, 0.75).fillEllipse(19, 17, 9, 6);
  });
  make("ic-medal", (g) => {
    g.fillStyle(0xb7791f).fillCircle(32, 33, 27);
    g.fillStyle(0xffc93c).fillCircle(32, 31, 24);
    const pts: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 6 : 14, a = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push(new Phaser.Math.Vector2(32 + Math.cos(a) * r, 31 + Math.sin(a) * r));
    }
    g.fillStyle(0xfff4c2).fillPoints(pts, true);
  });
  make("ic-clock", (g) => {
    g.fillStyle(0x3d2280).fillCircle(32, 32, 28);
    g.fillStyle(0xffffff).fillCircle(32, 32, 23);
    g.lineStyle(5, 0x1a1033).lineBetween(32, 32, 32, 16).lineBetween(32, 32, 43, 38);
    g.fillStyle(0xf04452).fillCircle(32, 32, 4);
  });
  make("ic-hit", (g) => {
    g.fillStyle(0xf04452).fillCircle(32, 32, 28);
    g.fillStyle(0xffffff).fillCircle(32, 32, 20);
    g.fillStyle(0xf04452).fillCircle(32, 32, 12);
    g.fillStyle(0xffffff).fillCircle(32, 32, 5);
  });
  make("ic-flag", (g) => {
    g.fillStyle(0x5b4636).fillRoundedRect(14, 6, 7, 54, 3);
    g.fillStyle(0xffc93c).fillTriangle(21, 8, 56, 20, 21, 34);
    g.fillStyle(0xfff4c2, 0.7).fillTriangle(21, 10, 40, 16, 21, 20);
  });
  make("ic-down", (g) => {
    g.fillStyle(0x3d2280).fillCircle(32, 32, 28);
    g.fillStyle(0xd8d4ff).fillCircle(32, 28, 17).fillRoundedRect(22, 34, 20, 14, 4);
    g.fillStyle(0x1a1033).fillCircle(25, 28, 5).fillCircle(39, 28, 5).fillRect(28, 42, 3, 6).fillRect(33, 42, 3, 6);
  });
  make("ic-bite", (g) => {
    g.fillStyle(0x3f8f2c).fillCircle(32, 33, 27);
    g.fillStyle(0x8dff6a).fillCircle(32, 31, 24);
    g.fillStyle(0x1a1033).fillCircle(23, 27, 5).fillCircle(41, 27, 5);
    g.fillStyle(0x1a1033).fillRoundedRect(20, 39, 24, 9, 3);
    g.fillStyle(0xffffff).fillRect(24, 39, 4, 4).fillRect(31, 39, 4, 4).fillRect(38, 39, 4, 4);
  });
}

type Seg = { icon: string } | { text: string };
function parse(s: string): Seg[] {
  const out: Seg[] = [];
  const re = /\{([a-z]+)\}/g;
  let last = 0;
  for (let m = re.exec(s); m; m = re.exec(s)) {
    if (m.index > last) out.push({ text: s.slice(last, m.index) });
    out.push(ICON_KEYS[m[1]] ? { icon: ICON_KEYS[m[1]] } : { text: m[0] });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ text: s.slice(last) });
  return out;
}

/**
 * Ikonkali yorliq: matn + ikonkalar bir qatorda. Phaser Text kabi zanjirli: setText().setColor().setAlpha().
 * align: "center" (HUD) yoki "right"/"left" (jadvallar).
 */
export class RichLabel extends Phaser.GameObjects.Container {
  private str = "\u0000";
  private color = "#ffffff";
  private bg?: Phaser.GameObjects.Rectangle;
  private parts: Phaser.GameObjects.GameObject[] = [];

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private opts: { size?: number; align?: "center" | "left" | "right"; bg?: boolean; weight?: string } = {},
  ) {
    super(scene, x, y);
    scene.add.existing(this);
    if (opts.bg) {
      this.bg = scene.add.rectangle(0, 0, 10, 10, 0x1a1033, 0.87);
      this.add(this.bg);
    }
  }

  setText(s: string) {
    if (s === this.str) return this;
    this.str = s;
    this.parts.forEach((p) => p.destroy());
    this.parts = [];
    const size = this.opts.size ?? 15;
    const icon = Math.round(size * 1.3);
    const gap = 4;
    let x = 0;
    const items: { o: Phaser.GameObjects.Text | Phaser.GameObjects.Image; w: number }[] = [];
    for (const seg of parse(s)) {
      if ("icon" in seg) {
        const im = this.scene.add.image(0, 0, seg.icon).setOrigin(0, 0.5);
        im.setScale(icon / Math.max(im.width, im.height));
        items.push({ o: im, w: im.displayWidth });
      } else if (seg.text.trim() || seg.text.length) {
        const t = this.scene.add.text(0, 0, seg.text, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: this.opts.weight ?? "900", color: this.color }).setOrigin(0, 0.5);
        items.push({ o: t, w: t.width });
      }
    }
    const total = items.reduce((a, it) => a + it.w, 0) + gap * Math.max(0, items.length - 1);
    const align = this.opts.align ?? "center";
    x = align === "center" ? -total / 2 : align === "right" ? -total : 0;
    for (const it of items) {
      it.o.setPosition(x, 0);
      x += it.w + gap;
      this.add(it.o);
      this.parts.push(it.o);
    }
    if (this.bg) {
      const padX = 10, h = icon + 8;
      const left = align === "center" ? -total / 2 : align === "right" ? -total : 0;
      this.bg.setSize(total + padX * 2, h).setPosition(left + total / 2, 0);
      this.bg.setDisplaySize(total + padX * 2, h);
    }
    return this;
  }

  setColor(c: string) {
    if (c === this.color) return this;
    this.color = c;
    for (const p of this.parts) if (p instanceof Phaser.GameObjects.Text) p.setColor(c);
    return this;
  }
}
