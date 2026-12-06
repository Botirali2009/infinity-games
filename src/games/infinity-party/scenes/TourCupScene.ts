import * as Phaser from "phaser";
import { music, sfx } from "../core/sfx";
import { CUP_NAMES, TOUR_SIZES, type TourCup } from "../core/tournament";
import { FONT } from "../ui/button";
import { backdrop } from "./MenuScene";
import { backButton } from "./PlayersScene";

const CUPS: { id: TourCup; img: string; glow: number; info: string }[] = [
  { id: "random", img: "ui-cup-random", glow: 0xb06cff, info: "3 O'YIN" },
  { id: "champ", img: "ui-cup-champ", glow: 0xffc93c, info: "5 · 7 · 9" },
  { id: "teams", img: "ui-cup-teams", glow: 0xff6b6b, info: "3 O'YIN" },
  { id: "tank", img: "ui-cup-tank", glow: 0x3fd07f, info: "3 O'YIN" },
];
const SIZE_COLORS = [0xf04452, 0x1fb6ff, 0x22cc4d];

/**
 * Turnir kuboklari. Tasodifiy va Tank — slot-mashinada 3 ta o'yin aylanib tanlanadi va darhol boshlanadi.
 * Chempionat — 5/7/9 o'yin, keyin o'yinlar tanlanadi. 2x2 — 3 ta jamoaviy o'yin tanlanadi.
 */
export class TourCupScene extends Phaser.Scene {
  private count = 1;
  private bots = true;
  private step: Phaser.GameObjects.Container | null = null;

  constructor() {
    super("TourCup");
  }

  init(data: { count?: number; bots?: boolean; humans?: unknown[] } = {}) {
    this.count = data.count ?? data.humans?.length ?? 1;
    this.bots = data.bots ?? true;
    this.step = null;
  }

  create() {
    music.play("menu");
    backdrop(this);
    this.add.text(640, 70, "KUBOKNI TANLANG", { fontFamily: FONT, fontSize: "50px", fontStyle: "900", color: "#ffc93c", stroke: "#3d2280", strokeThickness: 12 }).setOrigin(0.5);
    const back = () => (this.step ? this.closeStep() : this.scene.start("Players", { tour: true }));
    backButton(this, back);
    CUPS.forEach((c, i) => this.cup(c, 640 + (i - 1.5) * 290, 390, i));
    const kb = this.input.keyboard!;
    ["ONE", "TWO", "THREE", "FOUR"].forEach((k, i) => kb.on(`keydown-${k}`, () => !this.step && this.pick(CUPS[i].id)));
    kb.on("keydown-ESC", back);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
  }

  private cup(c: (typeof CUPS)[number], x: number, y: number, i: number) {
    const box = this.add.container(x, y);
    // yorug'lik: kubok ortida aylanib turadi
    const glow = this.add.graphics();
    glow.fillStyle(c.glow, 0.16);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      glow.fillTriangle(0, 0, Math.cos(a) * 150, Math.sin(a) * 150, Math.cos(a + 0.25) * 150, Math.sin(a + 0.25) * 150);
    }
    glow.y = -40;
    this.tweens.add({ targets: glow, angle: 360, duration: 16000 + i * 2000, repeat: -1 });
    const plate = this.add.ellipse(0, 108, 200, 40, 0x000000, 0.35);
    const img = this.add.image(0, -30, c.img);
    img.setScale(250 / img.height);
    const name = this.add.text(0, 140, CUP_NAMES[c.id], { fontFamily: FONT, fontSize: "26px", fontStyle: "900", color: "#ffffff", stroke: "#1a1033", strokeThickness: 7 }).setOrigin(0.5);
    const chip = this.add.rectangle(0, 180, 130, 32, 0x1a1033, 0.92).setStrokeStyle(3, c.glow);
    const info = this.add.text(0, 180, c.info, { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
    const hit = this.add.rectangle(0, 20, 250, 360, 0, 0.001).setInteractive({ useHandCursor: true });
    box.add([glow, plate, img, name, chip, info, hit]);
    hit.on("pointerover", () => box.setScale(1.06));
    hit.on("pointerout", () => box.setScale(1));
    hit.on("pointerup", () => !this.step && this.pick(c.id));
    box.setAlpha(0).setY(y + 40);
    this.tweens.add({ targets: box, alpha: 1, y, duration: 320, delay: i * 80, ease: "Back.out" });
    this.tweens.add({ targets: img, y: -40, duration: 1400 + i * 120, yoyo: true, repeat: -1, ease: "Sine.inOut" });
  }

  private pick(cup: TourCup) {
    sfx.click();
    const base = { count: this.count, bots: this.bots };
    if (cup === "random" || cup === "tank") return this.scene.start("TourSpin", { ...base, cup });
    if (cup === "teams") return this.scene.start("TourSetup", { ...base, cup, size: 3 });
    // chempionat: nechta o'yin
    const s = this.add.container(0, 0).setDepth(50);
    s.add(this.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.86).setOrigin(0).setInteractive());
    const im = this.add.image(640, 190, "ui-cup-champ");
    im.setScale(160 / im.height);
    s.add(im);
    s.add(this.add.text(640, 300, "NECHTA O'YIN?", { fontFamily: FONT, fontSize: "44px", fontStyle: "900", color: "#ffffff", stroke: "#3d2280", strokeThickness: 10 }).setOrigin(0.5));
    TOUR_SIZES.forEach((n, i) => {
      const c = this.add.container(640 + (i - 1) * 200, 450);
      const bg = this.add.rectangle(0, 0, 160, 140, SIZE_COLORS[i]).setStrokeStyle(6, 0x1a1033).setInteractive({ useHandCursor: true });
      const t = this.add.text(0, 0, `x${n}`, { fontFamily: FONT, fontSize: "58px", fontStyle: "900", color: "#ffffff", stroke: "#1a1033", strokeThickness: 9 }).setOrigin(0.5);
      c.add([bg, t]).setAngle(i % 2 ? 2 : -2);
      bg.on("pointerover", () => c.setScale(1.07)).on("pointerout", () => c.setScale(1));
      bg.on("pointerup", () => this.scene.start("TourSetup", { ...base, cup: "champ", size: n }));
      s.add(c);
    });
    const kb = this.input.keyboard!;
    const keys = { FIVE: 5, SEVEN: 7, NINE: 9 } as const;
    (Object.keys(keys) as (keyof typeof keys)[]).forEach((k) => kb.once(`keydown-${k}`, () => this.step === s && this.scene.start("TourSetup", { ...base, cup: "champ", size: keys[k] })));
    this.step = s;
  }

  private closeStep() {
    this.step?.destroy();
    this.step = null;
  }
}
