import * as Phaser from "phaser";
import { music } from "../core/sfx";
import type { CharacterId } from "../config/characters";
import { MINI_GAMES, type MiniGameId } from "../config/minigames";
import type { Difficulty } from "../core/match";
import { playable, TOUR_SIZES, type TourSize } from "../core/tournament";
import { button, FONT } from "../ui/button";
import { backdrop, personIcon } from "./MenuScene";

export interface TourDraft {
  size: TourSize;
  mode: "random" | "manual";
  games: MiniGameId[];
}

const CW = 150;
const CH = 84;
const COLS = 7;

/**
 * Turnir sozlash: nechta o'yin (3/5/7) va qanday tanlanadi (tasodifiy yoki qo'lda).
 * Qo'lda: kartalarni bosish tartibi — o'yinlar tartibi. Keyin o'yinchilar sozlanadi (Setup).
 */
export class TourSetupScene extends Phaser.Scene {
  private size: TourSize = 5;
  private mode: "random" | "manual" = "random";
  private picked: MiniGameId[] = [];
  private humans: CharacterId[] = ["bolt"];
  private difficulty: Difficulty = "medium";
  private ui: Phaser.GameObjects.GameObject[] = [];
  private go!: Phaser.GameObjects.Container;

  constructor() {
    super("TourSetup");
  }

  init(data: { size?: TourSize; mode?: "random" | "manual"; games?: MiniGameId[]; humans?: CharacterId[]; difficulty?: Difficulty } = {}) {
    if (data.size) this.size = data.size;
    if (data.mode) this.mode = data.mode;
    this.picked = data.games ? [...data.games] : [];
    if (data.humans) this.humans = data.humans;
    if (data.difficulty) this.difficulty = data.difficulty;
    this.ui = [];
  }

  create() {
    music.play("menu");
    backdrop(this);
    this.add.text(640, 50, "TURNIR", { fontFamily: FONT, fontSize: "52px", fontStyle: "900", color: "#ffc93c", stroke: "#3d2280", strokeThickness: 12 }).setOrigin(0.5);
    this.add.text(640, 98, "Bir nechta o'yin ketma-ket: har o'yinda o'ringa qarab ochko, oxirida eng ko'p ochko yutadi", { fontFamily: FONT, fontSize: "16px", fontStyle: "700", color: "#d8d4ff" }).setOrigin(0.5);

    const back = this.add.container(40, 40);
    const bb = this.add.circle(0, 0, 24, 0x1a1033, 0.9).setStrokeStyle(3, 0x9b5cff);
    const arrow = this.add.graphics();
    arrow.lineStyle(4, 0xffffff).beginPath().moveTo(5, -9).lineTo(-5, 0).lineTo(5, 9).strokePath();
    back.add([bb, arrow]);
    bb.setInteractive({ useHandCursor: true }).on("pointerup", () => this.back());

    this.go = button(this, 640, 668, "DAVOM", () => this.next(), { w: 300, h: 60, hint: "Enter" });

    const kb = this.input.keyboard!;
    kb.on("keydown-THREE", () => this.setSize(3));
    kb.on("keydown-FIVE", () => this.setSize(5));
    kb.on("keydown-SEVEN", () => this.setSize(7));
    kb.on("keydown-R", () => this.setMode(this.mode === "random" ? "manual" : "random"));
    kb.on("keydown-ENTER", () => this.next());
    kb.on("keydown-ESC", () => this.back());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
    this.render();
  }

  private setSize(s: TourSize) {
    this.size = s;
    this.picked = this.picked.slice(0, s);
    this.render();
  }

  private setMode(m: "random" | "manual") {
    this.mode = m;
    this.render();
  }

  private chip(x: number, y: number, w: number, label: string, on: boolean, onClick: () => void) {
    const bg = this.add.rectangle(x, y, w, 46, on ? 0xffc93c : 0x1a1033, 0.95).setStrokeStyle(3, on ? 0xffffff : 0x5a33a8).setInteractive({ useHandCursor: true });
    const t = this.add.text(x, y, label, { fontFamily: FONT, fontSize: "20px", fontStyle: "900", color: on ? "#1a1033" : "#ffffff" }).setOrigin(0.5);
    bg.on("pointerup", onClick);
    this.ui.push(bg, t);
  }

  private render() {
    this.ui.forEach((o) => o.destroy());
    this.ui = [];
    const lbl = (x: number, y: number, s: string) => this.ui.push(this.add.text(x, y, s, { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: "#8f88c0" }).setOrigin(0.5));
    lbl(400, 140, "O'YINLAR SONI");
    TOUR_SIZES.forEach((s, i) => this.chip(310 + i * 90, 180, 76, String(s), this.size === s, () => this.setSize(s)));
    lbl(880, 140, "TANLASH");
    this.chip(800, 180, 150, "TASODIFIY", this.mode === "random", () => this.setMode("random"));
    this.chip(960, 180, 150, "QO'LDA", this.mode === "manual", () => this.setMode("manual"));

    const games = playable(1);
    const top = 236;
    if (this.mode === "manual") {
      this.ui.push(this.add.text(640, top + 4, `Tanlandi: ${this.picked.length} / ${this.size}  ·  bosish tartibi — o'yin tartibi`, { fontFamily: FONT, fontSize: "16px", fontStyle: "800", color: this.picked.length === this.size ? "#3fe07f" : "#ffffff" }).setOrigin(0.5));
      games.forEach((g, i) => {
        const col = i % COLS, row = Math.floor(i / COLS);
        const x = 640 + (col - (COLS - 1) / 2) * (CW + 12);
        const y = top + 36 + CH / 2 + row * (CH + 8);
        const k = this.picked.indexOf(g.id);
        const img = this.add.image(x, y, `thumb-${g.id}`).setDisplaySize(CW, CH).setInteractive({ useHandCursor: true });
        if (k < 0 && this.picked.length >= this.size) img.setAlpha(0.45);
        const frame = this.add.rectangle(x, y, CW, CH).setStrokeStyle(k >= 0 ? 5 : 2, k >= 0 ? 0xffc93c : 0x3d2280);
        const strip = this.add.rectangle(x, y + CH / 2 - 12, CW, 24, 0x0b0620, 0.75);
        const t = this.add.text(x - CW / 2 + 6, y + CH / 2 - 12, g.title, { fontFamily: FONT, fontSize: "11px", fontStyle: "900", color: "#ffffff" }).setOrigin(0, 0.5);
        this.ui.push(img, frame, strip, t);
        if (g.players.max < 4) {
          const pi = personIcon(this, x + CW / 2 - 32, y + CH / 2 - 12, 0xffc93c);
          const pt = this.add.text(x + CW / 2 - 6, y + CH / 2 - 12, `1-${g.players.max}`, { fontFamily: FONT, fontSize: "11px", fontStyle: "900", color: "#ffc93c" }).setOrigin(1, 0.5);
          this.ui.push(pi, pt);
        }
        if (k >= 0) {
          const badge = this.add.circle(x - CW / 2 + 16, y - CH / 2 + 16, 14, 0xffc93c).setStrokeStyle(2, 0x1a1033);
          const bt = this.add.text(badge.x, badge.y, String(k + 1), { fontFamily: FONT, fontSize: "15px", fontStyle: "900", color: "#1a1033" }).setOrigin(0.5);
          this.ui.push(badge, bt);
        }
        img.on("pointerup", () => {
          const at = this.picked.indexOf(g.id);
          if (at >= 0) this.picked.splice(at, 1);
          else if (this.picked.length < this.size) this.picked.push(g.id);
          this.render();
        });
      });
    } else {
      // tasodifiy: kartalar "aralashtirilgan" holda, ustida izoh
      const sample = Phaser.Utils.Array.Shuffle([...games]).slice(0, 14);
      sample.forEach((g, i) => {
        const col = i % COLS, row = Math.floor(i / COLS);
        const x = 640 + (col - (COLS - 1) / 2) * (CW + 12);
        const y = top + 80 + CH / 2 + row * (CH + 18);
        const img = this.add.image(x, y, `thumb-${g.id}`).setDisplaySize(CW, CH).setAlpha(0.35).setAngle(Phaser.Math.Between(-6, 6));
        this.ui.push(img);
      });
      this.ui.push(this.add.rectangle(640, top + 160, 760, 120, 0x1a1033, 0.92).setStrokeStyle(4, 0xffc93c));
      this.ui.push(this.add.text(640, top + 140, `${this.size} TA TASODIFIY O'YIN`, { fontFamily: FONT, fontSize: "32px", fontStyle: "900", color: "#ffc93c" }).setOrigin(0.5));
      this.ui.push(this.add.text(640, top + 182, `${MINI_GAMES.length} ta o'yin ichidan, o'yinchilar soniga mos keladiganlari tanlanadi`, { fontFamily: FONT, fontSize: "16px", fontStyle: "700", color: "#d8d4ff" }).setOrigin(0.5));
    }
    const ok = this.mode === "random" || this.picked.length === this.size;
    this.go.setAlpha(ok ? 1 : 0.45);
  }

  private next() {
    if (this.mode === "manual" && this.picked.length !== this.size) {
      this.tweens.add({ targets: this.go, x: this.go.x + 8, duration: 50, yoyo: true, repeat: 2 });
      return;
    }
    const draft: TourDraft = { size: this.size, mode: this.mode, games: this.mode === "manual" ? [...this.picked] : [] };
    this.scene.start("Setup", { game: draft.games[0] ?? "sumo-push", humans: this.humans, difficulty: this.difficulty, draft });
  }

  private back() {
    this.scene.start("Menu", { humans: this.humans, difficulty: this.difficulty });
  }
}
