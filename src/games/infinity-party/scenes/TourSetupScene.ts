import * as Phaser from "phaser";
import { music, sfx } from "../core/sfx";
import { playable, TEAM_POOL, type TourCup, type TourSize } from "../core/tournament";
import { startTour } from "../core/quick";
import { getMiniGame, type MiniGameId } from "../config/minigames";
import { button, FONT } from "../ui/button";
import { backdrop } from "./MenuScene";
import { backButton } from "./PlayersScene";

export interface TourDraft {
  size: TourSize;
  mode: "random" | "manual";
  games: MiniGameId[];
  cup?: TourCup;
}

const CW = 150;
const CH = 84;
const COLS = 7;

type Entry = { game: MiniGameId; tankMode?: "ctf" };
const keyOf = (e: Entry) => (e.tankMode ? `${e.game}:${e.tankMode}` : e.game);

/**
 * O'yinlarni tanlash. Chempionat: barcha o'yinlardan 5/7/9 ta; 2x2: faqat jamoaviy o'yinlardan 3 ta.
 * Bosish tartibi — o'yinlar tartibi (kartada katta raqam). TOZALASH va TASODIFIY tugmalari bor.
 */
export class TourSetupScene extends Phaser.Scene {
  private size: TourSize = 5;
  private cup: "champ" | "teams" = "champ";
  private count = 1;
  private bots = true;
  private picked: Entry[] = [];
  private ui: Phaser.GameObjects.GameObject[] = [];
  private go!: Phaser.GameObjects.Container;
  private counter!: Phaser.GameObjects.Text;

  constructor() {
    super("TourSetup");
  }

  init(data: { size?: TourSize; cup?: "champ" | "teams"; count?: number; bots?: boolean } = {}) {
    this.size = data.size ?? 5;
    this.cup = data.cup ?? "champ";
    this.count = data.count ?? 1;
    this.bots = data.bots ?? true;
    this.picked = [];
    this.ui = [];
  }

  private pool(): Entry[] {
    return this.cup === "teams" ? TEAM_POOL : playable(this.count).map((g) => ({ game: g.id }));
  }

  create() {
    music.play("menu");
    backdrop(this);
    const cupImg = this.add.image(170, 70, `ui-cup-${this.cup}`);
    cupImg.setScale(100 / cupImg.height);
    this.add.text(640, 48, "O'YINLARNI TANLANG", { fontFamily: FONT, fontSize: "44px", fontStyle: "900", color: "#ffc93c", stroke: "#3d2280", strokeThickness: 10 }).setOrigin(0.5);
    this.counter = this.add.text(640, 92, "", { fontFamily: FONT, fontSize: "18px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
    backButton(this, () => this.back());
    this.small(1150, 40, "TOZALASH", 0xf04452, () => {
      this.picked = [];
      this.render();
    });
    this.small(1150, 86, "TASODIFIY", 0x1fb6ff, () => this.fillRandom());
    this.go = button(this, 640, 676, "BOSHLASH", () => this.next(), { w: 300, h: 58, hint: "Enter" });

    const kb = this.input.keyboard!;
    kb.on("keydown-R", () => this.fillRandom());
    kb.on("keydown-C", () => {
      this.picked = [];
      this.render();
    });
    kb.on("keydown-ENTER", () => this.next());
    kb.on("keydown-ESC", () => this.back());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
    this.render();
  }

  private small(x: number, y: number, label: string, color: number, onClick: () => void) {
    const bg = this.add.rectangle(x, y, 150, 38, color).setStrokeStyle(4, 0x1a1033).setInteractive({ useHandCursor: true }).setAngle(-2);
    this.add.text(x, y, label, { fontFamily: FONT, fontSize: "17px", fontStyle: "900", color: "#ffffff", stroke: "#1a1033", strokeThickness: 4 }).setOrigin(0.5).setAngle(-2);
    bg.on("pointerup", () => {
      sfx.click();
      onClick();
    });
  }

  /** qolgan joylarni tasodifiy o'yinlar bilan to'ldirish */
  private fillRandom() {
    const taken = new Set(this.picked.map(keyOf));
    const rest = Phaser.Utils.Array.Shuffle(this.pool().filter((e) => !taken.has(keyOf(e))));
    this.picked = [...this.picked, ...rest].slice(0, this.size);
    this.render();
  }

  private render() {
    this.ui.forEach((o) => o.destroy());
    this.ui = [];
    this.counter.setText(`${this.picked.length} / ${this.size}`).setColor(this.picked.length === this.size ? "#3fe07f" : "#ffffff");
    const pool = this.pool();
    const big = this.cup === "teams";
    const cw = big ? 260 : CW, ch = big ? 160 : CH, cols = big ? 4 : COLS;
    const top = big ? 260 : 120;
    pool.forEach((e, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const x = 640 + (col - (Math.min(cols, pool.length) - 1) / 2) * (cw + 14);
      const y = top + ch / 2 + row * (ch + 10);
      const k = this.picked.findIndex((p) => keyOf(p) === keyOf(e));
      const img = this.add.image(x, y, `thumb-${e.game}`).setDisplaySize(cw, ch).setInteractive({ useHandCursor: true });
      if (k < 0 && this.picked.length >= this.size) img.setAlpha(0.45);
      const frame = this.add.rectangle(x, y, cw, ch).setStrokeStyle(k >= 0 ? 5 : 2, k >= 0 ? 0xffc93c : 0x3d2280);
      const strip = this.add.rectangle(x, y + ch / 2 - 13, cw, 26, 0x0b0620, 0.75);
      const t = this.add.text(x - cw / 2 + 6, y + ch / 2 - 13, getMiniGame(e.game).title, { fontFamily: FONT, fontSize: big ? "15px" : "11px", fontStyle: "900", color: "#ffffff" }).setOrigin(0, 0.5);
      this.ui.push(img, frame, strip, t);
      if (e.tankMode === "ctf") {
        const f = this.add.image(x + cw / 2 - 22, y - ch / 2 + 22, "ic-flag").setDisplaySize(32, 32);
        this.ui.push(f);
      }
      if (k >= 0) {
        const num = this.add.text(x, y - 6, String(k + 1), { fontFamily: FONT, fontSize: big ? "64px" : "46px", fontStyle: "900", color: "#ffffff", stroke: "#1a1033", strokeThickness: 8 }).setOrigin(0.5);
        this.ui.push(num);
      }
      img.on("pointerup", () => {
        const at = this.picked.findIndex((p) => keyOf(p) === keyOf(e));
        if (at >= 0) this.picked.splice(at, 1);
        else if (this.picked.length < this.size) this.picked.push(e);
        else return;
        sfx.pop();
        this.render();
      });
    });
    this.go.setAlpha(this.picked.length === this.size ? 1 : 0.45);
  }

  private next() {
    if (this.picked.length !== this.size) {
      this.tweens.add({ targets: this.go, x: this.go.x + 8, duration: 50, yoyo: true, repeat: 2 });
      return;
    }
    sfx.click();
    startTour(this, {
      count: this.count,
      bots: this.bots,
      cup: this.cup,
      size: this.size,
      games: this.picked.map((e) => e.game),
      opts: this.picked.map((e) => (e.tankMode ? { tankMode: e.tankMode } : {})),
    });
  }

  private back() {
    this.scene.start("TourCup", { count: this.count, bots: this.bots, cup: this.cup, size: this.size });
  }
}
