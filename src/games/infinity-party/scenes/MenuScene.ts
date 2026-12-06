import * as Phaser from "phaser";
import { music, sfx } from "../core/sfx";
import type { MatchConfig } from "../core/match";
import { SCENE_OF } from "../core/match";
import { MINI_GAMES, type MiniGameDef, type MiniGameId } from "../config/minigames";
import { FONT } from "../ui/button";
import { backButton } from "./PlayersScene";

const CARD_W = 300;
const CARD_H = 188;
const GAP = 26;
const ROWS = 2;
const LEFT = 120;
const TOP = 150;

/**
 * Tez o'yin, 1-qadam: o'yinlar ro'yxati. Kartalar 2 qatorda, barmoq yoki sichqoncha bilan chapga-o'ngga suriladi
 * (g'ildirak, o'q tugmalari va klaviatura ham ishlaydi). O'yin bosilsa — o'yinchilar soni (Players).
 */
export class MenuScene extends Phaser.Scene {
  private sel = 0;
  private cards: { def: MiniGameDef; c: Phaser.GameObjects.Container; frame: Phaser.GameObjects.Rectangle; index: number }[] = [];
  private strip!: Phaser.GameObjects.Container;
  private scrollX = 0;
  private vel = 0;
  private maxScroll = 0;
  private drag: { x: number; sx: number; moved: boolean; t: number } | null = null;
  private bar!: Phaser.GameObjects.Rectangle;
  private barW = 0;
  private last?: Partial<MatchConfig>;

  constructor() {
    super("Menu");
  }

  init(data?: Partial<MatchConfig>) {
    this.cards = [];
    this.drag = null;
    this.vel = 0;
    if (data) this.last = data;
    const i = MINI_GAMES.findIndex((g) => g.id === data?.game);
    this.sel = i >= 0 ? i : 0;
  }

  create() {
    music.play("menu");
    backdrop(this);
    this.add.text(640, 62, "O'YINNI TANLANG", { fontFamily: FONT, fontSize: "48px", fontStyle: "900", color: "#ffc93c", stroke: "#3d2280", strokeThickness: 11 }).setOrigin(0.5).setDepth(5);
    const toTitle = () => this.scene.start("Title", this.last);
    backButton(this, toTitle);

    // kartalar: ustun bo'yicha (1-ustun: 1 va 2-o'yin, ...)
    this.strip = this.add.container(0, 0);
    MINI_GAMES.forEach((g, i) => {
      const col = Math.floor(i / ROWS), row = i % ROWS;
      const x = LEFT + CARD_W / 2 + col * (CARD_W + GAP);
      const y = TOP + CARD_H / 2 + row * (CARD_H + GAP + 18);
      this.cards.push(this.card(g, x, y, i));
    });
    const cols = Math.ceil(MINI_GAMES.length / ROWS);
    this.maxScroll = Math.max(0, LEFT * 2 + cols * (CARD_W + GAP) - GAP - 1280);

    // pastda: surish chizig'i
    this.add.rectangle(640, 668, 600, 10, 0x1a1033, 0.9).setStrokeStyle(2, 0x5a33a8).setDepth(5);
    this.barW = Math.max(60, (600 * 1280) / (1280 + this.maxScroll));
    this.bar = this.add.rectangle(340, 668, this.barW, 10, 0xffc93c).setOrigin(0, 0.5).setDepth(6);

    // o'q tugmalari: bir ekran suradi
    for (const side of [-1, 1]) {
      const c = this.add.container(side < 0 ? 40 : 1240, 375).setDepth(6);
      const bg = this.add.circle(0, 0, 28, 0x1a1033, 0.92).setStrokeStyle(3, 0x9b5cff);
      const a = this.add.graphics();
      a.lineStyle(5, 0xffffff).beginPath().moveTo(-side * 6, -11).lineTo(side * 6, 0).lineTo(-side * 6, 11).strokePath();
      c.add([bg, a]);
      bg.setInteractive({ useHandCursor: true }).on("pointerup", () => this.scrollTo(this.scrollX + side * (CARD_W + GAP) * 3));
    }

    // surish: barmoq / sichqoncha, inertsiya bilan
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      if (p.y < 110 || p.y > 640) return;
      this.drag = { x: p.x, sx: this.scrollX, moved: false, t: p.time };
      this.vel = 0;
    });
    this.input.on("pointermove", (p: Phaser.Input.Pointer) => {
      if (!this.drag || !p.isDown) return;
      const dx = p.x - this.drag.x;
      if (Math.abs(dx) > 10) this.drag.moved = true;
      if (this.drag.moved) {
        const prev = this.scrollX;
        this.setScroll(this.drag.sx - dx, true);
        const dt = Math.max(1, p.time - this.drag.t);
        this.vel = Phaser.Math.Linear(this.vel, ((this.scrollX - prev) / dt) * 16, 0.5);
        this.drag.t = p.time;
      }
    });
    this.input.on("pointerup", () => {
      // bosish emas, surish bo'lsa — karta ochilmaydi (pointerup kartadan oldin keladi)
      this.time.delayedCall(0, () => (this.drag = null));
    });
    this.input.on("wheel", (_p: unknown, _o: unknown, dx: number, dy: number) => this.scrollTo(this.scrollX + (Math.abs(dx) > Math.abs(dy) ? dx : dy) * 1.2, 150));

    const kb = this.input.keyboard!;
    const move = (d: number) => this.select(Phaser.Math.Clamp(this.sel + d, 0, MINI_GAMES.length - 1), true);
    kb.on("keydown-LEFT", () => move(-ROWS));
    kb.on("keydown-A", () => move(-ROWS));
    kb.on("keydown-RIGHT", () => move(ROWS));
    kb.on("keydown-D", () => move(ROWS));
    kb.on("keydown-UP", () => move(-1));
    kb.on("keydown-W", () => move(-1));
    kb.on("keydown-DOWN", () => move(1));
    kb.on("keydown-S", () => move(1));
    kb.on("keydown-ENTER", () => this.open(this.sel));
    kb.on("keydown-SPACE", () => this.open(this.sel));
    kb.on("keydown-ESC", toTitle);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
    this.select(this.sel, true, true);
  }

  update(_t: number, dms: number) {
    if (this.drag?.moved || Math.abs(this.vel) < 0.1) return;
    // qo'yib yuborilgandan keyin sekinlashib to'xtaydi
    this.setScroll(this.scrollX + this.vel * (dms / 16));
    this.vel *= Math.pow(0.92, dms / 16);
  }

  private setScroll(x: number, rubber = false) {
    const lim = (v: number) => (rubber ? (v < 0 ? v * 0.35 : v > this.maxScroll ? this.maxScroll + (v - this.maxScroll) * 0.35 : v) : Phaser.Math.Clamp(v, 0, this.maxScroll));
    this.scrollX = lim(x);
    if (!rubber && (this.scrollX <= 0 || this.scrollX >= this.maxScroll)) this.vel = 0;
    this.strip.x = -this.scrollX;
    const k = this.maxScroll ? Phaser.Math.Clamp(this.scrollX / this.maxScroll, 0, 1) : 0;
    this.bar.x = 340 + k * (600 - this.barW);
  }

  private scrollTo(x: number, ms = 300) {
    this.vel = 0;
    const target = Phaser.Math.Clamp(x, 0, this.maxScroll);
    this.tweens.addCounter({ from: this.scrollX, to: target, duration: ms, ease: "Cubic.out", onUpdate: (tw) => this.setScroll(tw.getValue() ?? target) });
  }

  private card(g: MiniGameDef, x: number, y: number, i: number) {
    const ready = g.status === "ready" && !!SCENE_OF[g.id];
    const c = this.add.container(x, y);
    const shadow = this.add.rectangle(5, 9, CARD_W, CARD_H, 0x000000, 0.35);
    const img = this.add.image(0, 0, `thumb-${g.id}`).setDisplaySize(CARD_W, CARD_H);
    const strip = this.add.rectangle(0, CARD_H / 2 - 22, CARD_W, 44, 0x0b0620, 0.72);
    const title = this.add.text(-CARD_W / 2 + 14, CARD_H / 2 - 22, g.title, { fontFamily: FONT, fontSize: "19px", fontStyle: "900", color: "#ffffff" }).setOrigin(0, 0.5);
    const players = this.add
      .text(CARD_W / 2 - 14, CARD_H / 2 - 22, g.players.max > 1 ? `1-${g.players.max}` : "1", { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: "#ffc93c" })
      .setOrigin(1, 0.5);
    const person = personIcon(this, CARD_W / 2 - 14 - players.width - 14, CARD_H / 2 - 22, 0xffc93c);
    const frame = this.add.rectangle(0, 0, CARD_W, CARD_H).setStrokeStyle(4, 0x3d2280);
    c.add([shadow, img, strip, title, person, players, frame]);
    if (!ready) {
      img.setTint(0x8a8aa0);
      const chip = this.add.rectangle(-CARD_W / 2 + 66, -CARD_H / 2 + 22, 116, 28, 0x1a1033, 0.92).setStrokeStyle(2, 0x9b5cff);
      const lock = lockIcon(this, -CARD_W / 2 + 26, -CARD_H / 2 + 22);
      const chipT = this.add.text(-CARD_W / 2 + 76, -CARD_H / 2 + 22, "TEZ ORADA", { fontFamily: FONT, fontSize: "12px", fontStyle: "900", color: "#d8d4ff" }).setOrigin(0.5);
      c.add([chip, lock, chipT]);
    }
    img.setInteractive({ useHandCursor: ready });
    img.on("pointerover", (p: Phaser.Input.Pointer) => !p.isDown && this.select(i));
    img.on("pointerup", () => {
      if (this.drag?.moved) return;
      this.open(i);
    });
    this.strip.add(c);
    return { def: g, c, frame, index: i };
  }

  /** tanlash; ekrandan tashqarida bo'lsa, ko'rinadigan joyga suradi */
  private select(i: number, reveal = false, instant = false) {
    this.sel = i;
    this.cards.forEach((k) => {
      const on = k.index === i;
      k.frame.setStrokeStyle(on ? 6 : 4, on ? 0xffc93c : 0x3d2280);
      k.c.setScale(on ? 1.04 : 1);
    });
    const k = this.cards[i];
    if (k) this.strip.bringToTop(k.c);
    if (!reveal || !k) return;
    const sx = k.c.x - this.scrollX;
    const want = sx < CARD_W / 2 + 70 ? k.c.x - CARD_W / 2 - 70 : sx > 1280 - CARD_W / 2 - 70 ? k.c.x + CARD_W / 2 + 70 - 1280 : this.scrollX;
    if (instant) this.setScroll(want);
    else if (want !== this.scrollX) this.scrollTo(want, 220);
  }

  private open(i: number) {
    const k = this.cards[i];
    if (!k) return;
    if (k.def.status !== "ready" || !SCENE_OF[k.def.id]) {
      this.tweens.add({ targets: k.c, x: k.c.x + 8, duration: 50, yoyo: true, repeat: 2 });
      return;
    }
    sfx.click();
    this.scene.start("Players", { game: k.def.id as MiniGameId, bots: this.last?.bots, humans: this.last?.humans });
  }
}

/** Menyu va sozlash sahifasi uchun umumiy fon. */
export function backdrop(scene: Phaser.Scene) {
  const bg = scene.add.image(640, 360, "title");
  bg.setScale(Math.max(1280 / bg.width, 720 / bg.height)).setAlpha(0.4);
  scene.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.62).setOrigin(0);
}

/** Odam ikonkasi (chizilgan). */
export function personIcon(scene: Phaser.Scene, x: number, y: number, color: number) {
  const g = scene.add.graphics({ x, y });
  g.fillStyle(color).fillCircle(0, -5, 4.5).fillRoundedRect(-7, 1, 14, 9, { tl: 6, tr: 6, bl: 2, br: 2 });
  return g;
}

/** Qulf ikonkasi (chizilgan). */
export function lockIcon(scene: Phaser.Scene, x: number, y: number) {
  const g = scene.add.graphics({ x, y });
  g.lineStyle(3, 0xd8d4ff).beginPath().arc(0, -3, 5, Math.PI, 0).strokePath();
  g.fillStyle(0xd8d4ff).fillRoundedRect(-7, -2, 14, 11, 2);
  return g;
}
