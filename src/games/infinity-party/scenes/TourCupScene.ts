import * as Phaser from "phaser";
import type { CharacterId } from "../config/characters";
import type { Difficulty } from "../core/match";
import { music, sfx } from "../core/sfx";
import { CUP_NAMES, TOUR_SIZES, type TourCup } from "../core/tournament";
import type { MiniGameId } from "../config/minigames";
import { FONT } from "../ui/button";
import { backdrop } from "./MenuScene";
import { backButton } from "./PlayersScene";
import type { TourDraft } from "./TourSetupScene";

const CUPS: { id: TourCup; color: number; desc: string }[] = [
  { id: "random", color: 0xb06cff, desc: "O'yinlar tasodifiy" },
  { id: "champ", color: 0xffc93c, desc: "O'yinlarni o'zing tanla" },
  { id: "teams", color: 0xff6b6b, desc: "P1+P3 va P2+P4 jamoa" },
  { id: "tank", color: 0x3fd07f, desc: "Faqat tank jangi" },
];
const SIZE_COLORS = [0xf04452, 0x1fb6ff, 0x22cc4d];

/** Turnir, 1-qadam: kubok, keyin nechta o'yin (5 / 7 / 9). */
export class TourCupScene extends Phaser.Scene {
  private humans: CharacterId[] = ["bolt"];
  private difficulty: Difficulty = "medium";
  private bots = true;
  private step: Phaser.GameObjects.Container | null = null;

  constructor() {
    super("TourCup");
  }

  init(data: { humans?: CharacterId[]; difficulty?: Difficulty; bots?: boolean } = {}) {
    if (data.humans) this.humans = data.humans;
    if (data.difficulty) this.difficulty = data.difficulty;
    this.bots = data.bots ?? true;
    this.step = null;
  }

  create() {
    music.play("menu");
    backdrop(this);
    this.add.text(640, 92, "KUBOKNI TANLANG", { fontFamily: FONT, fontSize: "52px", fontStyle: "900", color: "#ffc93c", stroke: "#3d2280", strokeThickness: 12 }).setOrigin(0.5);
    const back = () => (this.step ? this.closeStep() : this.scene.start("Title", { humans: this.humans, difficulty: this.difficulty }));
    backButton(this, back);
    CUPS.forEach((c, i) => this.cup(c, 640 + (i - 1.5) * 270, 400, i));
    const kb = this.input.keyboard!;
    ["ONE", "TWO", "THREE", "FOUR"].forEach((k, i) => kb.on(`keydown-${k}`, () => !this.step && this.pick(CUPS[i].id)));
    kb.on("keydown-ESC", back);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
  }

  private cup(c: (typeof CUPS)[number], x: number, y: number, i: number) {
    const box = this.add.container(x, y);
    const hit = this.add.rectangle(0, 10, 240, 330, 0x1a1033, 0.55).setStrokeStyle(3, 0x5a33a8).setInteractive({ useHandCursor: true });
    const g = this.add.graphics();
    drawTrophy(g, c.color);
    const emb = this.add.graphics();
    drawEmblem(this, emb, box, c.id);
    const name = this.add.text(0, 118, CUP_NAMES[c.id], { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: "#ffffff", stroke: "#1a1033", strokeThickness: 6 }).setOrigin(0.5);
    const desc = this.add.text(0, 150, c.desc, { fontFamily: FONT, fontSize: "14px", fontStyle: "800", color: "#d8d4ff" }).setOrigin(0.5);
    box.addAt([hit, g, emb, name, desc], 0);
    hit.on("pointerover", () => {
      box.setScale(1.05);
      hit.setStrokeStyle(4, 0xffc93c);
    });
    hit.on("pointerout", () => {
      box.setScale(1);
      hit.setStrokeStyle(3, 0x5a33a8);
    });
    hit.on("pointerup", () => !this.step && this.pick(c.id));
    box.setAlpha(0).setY(y + 40);
    this.tweens.add({ targets: box, alpha: 1, y, duration: 320, delay: i * 80, ease: "Back.out" });
    this.tweens.add({ targets: g, y: -6, duration: 1400 + i * 120, yoyo: true, repeat: -1, ease: "Sine.inOut" });
  }

  private pick(cup: TourCup) {
    sfx.click();
    const s = this.add.container(0, 0).setDepth(50);
    s.add(this.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.84).setOrigin(0).setInteractive());
    s.add(this.add.text(640, 220, "NECHTA O'YIN?", { fontFamily: FONT, fontSize: "46px", fontStyle: "900", color: "#ffffff", stroke: "#3d2280", strokeThickness: 10 }).setOrigin(0.5));
    s.add(this.add.text(640, 270, CUP_NAMES[cup], { fontFamily: FONT, fontSize: "20px", fontStyle: "900", color: "#ffc93c" }).setOrigin(0.5));
    TOUR_SIZES.forEach((n, i) => {
      const c = this.add.container(640 + (i - 1) * 200, 410);
      const bg = this.add.rectangle(0, 0, 160, 140, SIZE_COLORS[i]).setStrokeStyle(6, 0x1a1033).setInteractive({ useHandCursor: true });
      const t = this.add.text(0, 0, `x${n}`, { fontFamily: FONT, fontSize: "58px", fontStyle: "900", color: "#ffffff", stroke: "#1a1033", strokeThickness: 9 }).setOrigin(0.5);
      c.add([bg, t]).setAngle(i % 2 ? 2 : -2);
      bg.on("pointerover", () => c.setScale(1.07)).on("pointerout", () => c.setScale(1));
      bg.on("pointerup", () => this.go(cup, n));
      s.add(c);
    });
    const kb = this.input.keyboard!;
    const keys = { FIVE: 5, SEVEN: 7, NINE: 9 } as const;
    (Object.keys(keys) as (keyof typeof keys)[]).forEach((k) => kb.once(`keydown-${k}`, () => this.step === s && this.go(cup, keys[k])));
    this.step = s;
  }

  private closeStep() {
    this.step?.destroy();
    this.step = null;
  }

  private go(cup: TourCup, size: number) {
    sfx.click();
    const base = { humans: this.humans, difficulty: this.difficulty, bots: this.bots };
    if (cup === "champ") {
      this.scene.start("TourSetup", { ...base, size });
      return;
    }
    const draft: TourDraft = { size, mode: "random", games: cup === "tank" ? Array<MiniGameId>(size).fill("tank-battle") : [], cup };
    this.scene.start("Setup", { ...base, game: cup === "tank" ? "tank-battle" : "sumo-push", draft });
  }
}

/** Kubok shakli (chizilgan) */
export function drawTrophy(g: Phaser.GameObjects.Graphics, color: number) {
  const dark = Phaser.Display.Color.ValueToColor(color).darken(30).color;
  g.fillStyle(0x000000, 0.25).fillEllipse(0, 92, 150, 22);
  g.fillStyle(dark).fillRoundedRect(-58, 60, 116, 28, 6);
  g.fillStyle(color).fillRoundedRect(-44, 44, 88, 22, 5).fillRect(-12, 10, 24, 40);
  // quloqlar
  g.lineStyle(12, dark).beginPath().arc(-62, -40, 26, Math.PI * 0.5, Math.PI * 1.5).strokePath();
  g.beginPath().arc(62, -40, 26, -Math.PI * 0.5, Math.PI * 0.5).strokePath();
  // kosa
  g.fillStyle(color).beginPath();
  g.moveTo(-70, -78).lineTo(70, -78).lineTo(56, -10).lineTo(0, 22).lineTo(-56, -10).closePath().fillPath();
  g.fillStyle(0xffffff, 0.28).fillRect(-50, -70, 14, 50);
  g.lineStyle(5, 0x1a1033).strokeRoundedRect(-58, 60, 116, 28, 6);
}

/** Kubok ustidagi belgi */
function drawEmblem(scene: Phaser.Scene, g: Phaser.GameObjects.Graphics, box: Phaser.GameObjects.Container, cup: TourCup) {
  const label = (s: string, size: number) => box.add(scene.add.text(0, -42, s, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: "900", color: "#ffffff", stroke: "#1a1033", strokeThickness: 7 }).setOrigin(0.5));
  if (cup === "random") label("?", 56);
  else if (cup === "teams") label("2x2", 34);
  else if (cup === "champ") {
    g.fillStyle(0xffffff).lineStyle(4, 0x1a1033);
    const pts = [-26, -26, -26, -60, -13, -42, 0, -66, 13, -42, 26, -60, 26, -26];
    g.beginPath().moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath().fillPath().strokePath();
  } else {
    // tank
    g.fillStyle(0x1a1033).fillRoundedRect(-30, -50, 60, 26, 6);
    g.fillStyle(0xffffff).fillRoundedRect(-26, -47, 52, 20, 5).fillCircle(0, -48, 12);
    g.fillStyle(0x1a1033).fillRect(8, -52, 30, 7);
  }
}
