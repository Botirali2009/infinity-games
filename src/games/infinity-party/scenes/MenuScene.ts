import * as Phaser from "phaser";
import { music } from "../core/sfx";
import type { MatchConfig } from "../core/match";
import { SCENE_OF } from "../core/match";
import { MINI_GAMES, type MiniGameDef, type MiniGameId } from "../config/minigames";
import { FONT } from "../ui/button";

const COLS = 3;
const CARD_W = 288;
const CARD_H = 180;
const GAP_X = 34;
const GAP_Y = 22;
const TOP = 112;
const PER_PAGE = 9;

/** Bosh sahifa: mini-o'yinlar kartochkalari (rasm, nom, nechta o'yinchi). Tanlangani Setup'ga o'tadi. */
export class MenuScene extends Phaser.Scene {
  private sel = 0;
  private cards: { def: MiniGameDef; c: Phaser.GameObjects.Container; frame: Phaser.GameObjects.Rectangle; index: number }[] = [];
  private page = -1;
  private dots: Phaser.GameObjects.Arc[] = [];
  private arrows: Phaser.GameObjects.Container[] = [];
  private last?: MatchConfig;

  constructor() {
    super("Menu");
  }

  init(data?: Partial<MatchConfig>) {
    this.cards = [];
    this.dots = [];
    this.arrows = [];
    this.page = -1;
    if (data?.humans) this.last = data as MatchConfig;
    const i = MINI_GAMES.findIndex((g) => g.id === data?.game);
    if (i >= 0) this.sel = i;
  }

  create() {
    music.play("menu");
    backdrop(this);
    this.add
      .text(640, 54, "INFINITY PARTY", { fontFamily: FONT, fontSize: "54px", fontStyle: "900", color: "#ffc93c", stroke: "#3d2280", strokeThickness: 12 })
      .setOrigin(0.5);

    // orqaga: bosh sahifa (chap yuqori)
    const back = this.add.container(64, 54).setDepth(5);
    const bbg = this.add.circle(0, 0, 28, 0x1a1033, 0.92).setStrokeStyle(3, 0x9b5cff).setInteractive({ useHandCursor: true });
    const arr = this.add.graphics();
    arr.lineStyle(5, 0xffffff).beginPath().moveTo(10, 0).lineTo(-8, 0).moveTo(-1, -8).lineTo(-9, 0).lineTo(-1, 8).strokePath();
    back.add([bbg, arr]);
    // orqaga: o'yinchilar sonini tanlashga
    const toTitle = () => this.scene.start("Players", this.last);
    bbg.on("pointerover", () => back.setScale(1.08)).on("pointerout", () => back.setScale(1)).on("pointerup", toTitle);
    this.input.keyboard!.on("keydown-ESC", toTitle);

    // turnir tugmasi (o'ng yuqori)
    const tb = this.add.container(1140, 54).setDepth(5);
    const tbg = this.add.rectangle(0, 0, 190, 50, 0xffc93c).setStrokeStyle(4, 0x1a1033).setInteractive({ useHandCursor: true });
    const cup = this.add.graphics();
    cup.fillStyle(0x1a1033).fillRoundedRect(-78, -12, 22, 16, { tl: 2, tr: 2, bl: 10, br: 10 }).fillRect(-70, 4, 6, 6).fillRect(-76, 10, 18, 4);
    cup.lineStyle(3, 0x1a1033).strokeCircle(-81, -5, 5).strokeCircle(-53, -5, 5);
    const tt = this.add.text(12, 0, "TURNIR", { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color: "#1a1033" }).setOrigin(0.5);
    tb.add([tbg, cup, tt]);
    tbg.on("pointerover", () => tb.setScale(1.05)).on("pointerout", () => tb.setScale(1));
    tbg.on("pointerup", () => this.scene.start("TourCup", { humans: this.last?.humans ?? ["bolt"], difficulty: this.last?.difficulty ?? "medium", bots: this.last?.bots ?? true }));
    this.input.keyboard!.on("keydown-T", () => this.scene.start("TourCup", { humans: this.last?.humans ?? ["bolt"], difficulty: this.last?.difficulty ?? "medium", bots: this.last?.bots ?? true }));

    // sahifalar: o'q tugmalari va nuqtalar
    const pages = Math.ceil(MINI_GAMES.length / PER_PAGE);
    for (const side of [-1, 1]) {
      const x = side < 0 ? 68 : 1212;
      const c = this.add.container(x, 400).setDepth(5);
      const bg = this.add.circle(0, 0, 30, 0x1a1033, 0.92).setStrokeStyle(3, 0x9b5cff);
      const a = this.add.graphics();
      a.lineStyle(5, 0xffffff).beginPath().moveTo(-side * 6, -11).lineTo(side * 6, 0).lineTo(-side * 6, 11).strokePath();
      c.add([bg, a]);
      bg.setInteractive({ useHandCursor: true }).on("pointerup", () => this.select(Phaser.Math.Clamp((this.page + side) * PER_PAGE, 0, MINI_GAMES.length - 1)));
      this.arrows.push(c);
    }
    for (let i = 0; i < pages; i++) this.dots.push(this.add.circle(640 + (i - (pages - 1) / 2) * 24, 705, 7, 0x5a33a8));

    const kb = this.input.keyboard!;
    const move = (dx: number, dy: number) => {
      const n = MINI_GAMES.length;
      let i = this.sel + dx + dy * COLS;
      if (i < 0) i += n;
      if (i >= n) i -= n;
      this.select(i);
    };
    kb.on("keydown-LEFT", () => move(-1, 0));
    kb.on("keydown-A", () => move(-1, 0));
    kb.on("keydown-RIGHT", () => move(1, 0));
    kb.on("keydown-D", () => move(1, 0));
    kb.on("keydown-UP", () => move(0, -1));
    kb.on("keydown-W", () => move(0, -1));
    kb.on("keydown-DOWN", () => move(0, 1));
    kb.on("keydown-S", () => move(0, 1));
    kb.on("keydown-ENTER", () => this.open(this.sel));
    kb.on("keydown-SPACE", () => this.open(this.sel));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
    // tanlangan odamlar soniga mos birinchi o'yindan boshlaymiz
    const n = this.last?.humans?.length ?? 1;
    if (MINI_GAMES[this.sel] && MINI_GAMES[this.sel].players.max < n) this.sel = Math.max(0, MINI_GAMES.findIndex((g) => g.players.max >= n));
    this.select(this.sel);
  }

  private card(g: MiniGameDef, x: number, y: number, i: number) {
    const ready = g.status === "ready" && !!SCENE_OF[g.id];
    // tanlangan odamlar soniga sig'maydigan o'yin
    const tooMany = (this.last?.humans?.length ?? 1) > g.players.max;
    const c = this.add.container(x, y);
    const shadow = this.add.rectangle(4, 8, CARD_W, CARD_H, 0x000000, 0.35);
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
    if (ready && tooMany) {
      img.setTint(0x6a6a80);
      const chip = this.add.rectangle(0, -CARD_H / 2 + 22, 170, 28, 0x1a1033, 0.92).setStrokeStyle(2, 0xffc93c);
      const chipT = this.add.text(0, -CARD_H / 2 + 22, `${g.players.max} KISHIGACHA`, { fontFamily: FONT, fontSize: "13px", fontStyle: "900", color: "#ffc93c" }).setOrigin(0.5);
      c.add([chip, chipT]);
    }
    img.setInteractive({ useHandCursor: ready && !tooMany });
    img.on("pointerover", () => this.select(i));
    img.on("pointerup", () => this.open(i));
    return { def: g, c, frame, index: i };
  }

  private renderPage(p: number) {
    this.page = p;
    this.cards.forEach((k) => k.c.destroy());
    this.cards = [];
    const totalW = COLS * CARD_W + (COLS - 1) * GAP_X;
    MINI_GAMES.slice(p * PER_PAGE, (p + 1) * PER_PAGE).forEach((g, k) => {
      const i = p * PER_PAGE + k;
      const col = k % COLS, row = Math.floor(k / COLS);
      const x = 640 - totalW / 2 + CARD_W / 2 + col * (CARD_W + GAP_X);
      const y = TOP + CARD_H / 2 + row * (CARD_H + GAP_Y);
      this.cards.push(this.card(g, x, y, i));
    });
    const pages = Math.ceil(MINI_GAMES.length / PER_PAGE);
    this.dots.forEach((d, i) => d.setFillStyle(i === p ? 0xffc93c : 0x5a33a8));
    this.arrows[0]?.setVisible(p > 0);
    this.arrows[1]?.setVisible(p < pages - 1);
  }

  private select(i: number) {
    this.sel = i;
    const p = Math.floor(i / PER_PAGE);
    if (p !== this.page) this.renderPage(p);
    this.cards.forEach((k) => {
      const on = k.index === i;
      k.frame.setStrokeStyle(on ? 6 : 4, on ? 0xffc93c : 0x3d2280);
      k.c.setScale(on ? 1.04 : 1).setDepth(on ? 2 : 1);
    });
  }

  private open(i: number) {
    const k = this.cards.find((c) => c.index === i);
    if (!k) return;
    if (k.def.status !== "ready" || !SCENE_OF[k.def.id] || (this.last?.humans?.length ?? 1) > k.def.players.max) {
      this.tweens.add({ targets: k.c, x: k.c.x + 8, duration: 50, yoyo: true, repeat: 2 });
      return;
    }
    this.scene.start("Setup", { game: k.def.id as MiniGameId, humans: this.last?.humans ?? ["bolt"], difficulty: this.last?.difficulty ?? "medium", bots: this.last?.bots ?? true });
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
