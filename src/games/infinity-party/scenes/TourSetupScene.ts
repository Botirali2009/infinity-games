import * as Phaser from "phaser";
import { music, sfx } from "../core/sfx";
import type { CharacterId } from "../config/characters";
import type { MiniGameId } from "../config/minigames";
import type { Difficulty } from "../core/match";
import { playable, type TourCup, type TourSize } from "../core/tournament";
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

/**
 * Chempionat: o'yinlarni qo'lda tanlash. Bosish tartibi — o'yinlar tartibi (kartada raqam).
 * TOZALASH — hammasini olib tashlash, TASODIFIY — qolgan joylarni tasodifiy to'ldirish. Keyin o'yinchilar (Setup).
 */
export class TourSetupScene extends Phaser.Scene {
  private size: TourSize = 5;
  private picked: MiniGameId[] = [];
  private humans: CharacterId[] = ["bolt"];
  private difficulty: Difficulty = "medium";
  private bots = true;
  private ui: Phaser.GameObjects.GameObject[] = [];
  private go!: Phaser.GameObjects.Container;
  private counter!: Phaser.GameObjects.Text;

  constructor() {
    super("TourSetup");
  }

  init(data: { size?: TourSize; games?: MiniGameId[]; humans?: CharacterId[]; difficulty?: Difficulty; bots?: boolean } = {}) {
    if (data.size) this.size = data.size;
    this.picked = data.games ? data.games.slice(0, this.size) : [];
    if (data.humans) this.humans = data.humans;
    if (data.difficulty) this.difficulty = data.difficulty;
    this.bots = data.bots ?? true;
    this.ui = [];
  }

  create() {
    music.play("menu");
    backdrop(this);
    this.add.text(640, 48, "O'YINLARNI TANLANG", { fontFamily: FONT, fontSize: "44px", fontStyle: "900", color: "#ffc93c", stroke: "#3d2280", strokeThickness: 10 }).setOrigin(0.5);
    this.counter = this.add.text(640, 92, "", { fontFamily: FONT, fontSize: "18px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
    backButton(this, () => this.back());
    this.small(1150, 40, "TOZALASH", 0xf04452, () => {
      this.picked = [];
      this.render();
    });
    this.small(1150, 86, "TASODIFIY", 0x1fb6ff, () => this.fillRandom());
    this.go = button(this, 640, 676, "DAVOM", () => this.next(), { w: 300, h: 58, hint: "Enter" });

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
    const pool = Phaser.Utils.Array.Shuffle(playable(this.humans.length).map((g) => g.id).filter((id) => !this.picked.includes(id)));
    this.picked = [...this.picked, ...pool].slice(0, this.size);
    this.render();
  }

  private render() {
    this.ui.forEach((o) => o.destroy());
    this.ui = [];
    this.counter.setText(`${this.picked.length} / ${this.size}`).setColor(this.picked.length === this.size ? "#3fe07f" : "#ffffff");
    const games = playable(this.humans.length);
    const top = 120;
    games.forEach((g, i) => {
      const col = i % COLS, row = Math.floor(i / COLS);
      const x = 640 + (col - (COLS - 1) / 2) * (CW + 12);
      const y = top + CH / 2 + row * (CH + 10);
      const k = this.picked.indexOf(g.id);
      const img = this.add.image(x, y, `thumb-${g.id}`).setDisplaySize(CW, CH).setInteractive({ useHandCursor: true });
      if (k < 0 && this.picked.length >= this.size) img.setAlpha(0.45);
      const frame = this.add.rectangle(x, y, CW, CH).setStrokeStyle(k >= 0 ? 5 : 2, k >= 0 ? 0xffc93c : 0x3d2280);
      const strip = this.add.rectangle(x, y + CH / 2 - 12, CW, 24, 0x0b0620, 0.75);
      const t = this.add.text(x - CW / 2 + 6, y + CH / 2 - 12, g.title, { fontFamily: FONT, fontSize: "11px", fontStyle: "900", color: "#ffffff" }).setOrigin(0, 0.5);
      this.ui.push(img, frame, strip, t);
      if (k >= 0) {
        // katta raqam: o'yin tartibi
        const num = this.add.text(x, y - 6, String(k + 1), { fontFamily: FONT, fontSize: "46px", fontStyle: "900", color: "#ffffff", stroke: "#1a1033", strokeThickness: 8 }).setOrigin(0.5);
        this.ui.push(num);
      }
      img.on("pointerup", () => {
        const at = this.picked.indexOf(g.id);
        if (at >= 0) this.picked.splice(at, 1);
        else if (this.picked.length < this.size) this.picked.push(g.id);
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
    const draft: TourDraft = { size: this.size, mode: "manual", games: [...this.picked], cup: "champ" };
    this.scene.start("Setup", { game: draft.games[0], humans: this.humans, difficulty: this.difficulty, bots: this.bots, draft });
  }

  private back() {
    this.scene.start("TourCup", { humans: this.humans, difficulty: this.difficulty, bots: this.bots });
  }
}
