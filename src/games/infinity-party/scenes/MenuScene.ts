import * as Phaser from "phaser";
import { CHARACTERS, type CharacterId } from "../config/characters";
import { CONTROLS } from "../config/controls";
import { RIG_METRICS } from "../config/rig.generated";
import { MINI_GAMES, type MiniGameId } from "../config/minigames";
import { SCENE_OF, type MatchConfig } from "../core/match";
import { button, FONT } from "../ui/button";

type Slot = "p1" | "p2";

/** Asosiy menyu: rejim, personaj tanlash, Crazy Run'ni boshlash. Har bir element haqiqatan ishlaydi. */
export class MenuScene extends Phaser.Scene {
  private mode: MatchConfig["mode"] = "solo";
  private picks: Record<Slot, number> = { p1: 0, p2: 1 };
  private cards: Phaser.GameObjects.Container[] = [];
  private markers!: Record<Slot, Phaser.GameObjects.Text>;
  private modeBtns!: Record<MatchConfig["mode"], Phaser.GameObjects.Rectangle>;
  private hint!: Phaser.GameObjects.Text;
  private selGame: MiniGameId = "crazy-run";
  /** Sensorli ekranda kartani bosganda kim tanlayotgani (2 kishilik rejim). */
  private active: Slot = "p1";
  private touch = false;
  private gameTiles: { id: MiniGameId; bg: Phaser.GameObjects.Rectangle; title: Phaser.GameObjects.Text; sub: Phaser.GameObjects.Text }[] = [];

  constructor() {
    super("Menu");
  }

  init(data?: Partial<MatchConfig>) {
    this.cards = [];
    this.gameTiles = [];
    if (data?.mode) this.mode = data.mode;
    if (data?.game && SCENE_OF[data.game]) this.selGame = data.game;
    const idx = (id?: CharacterId) => CHARACTERS.findIndex((c) => c.id === id);
    if (data?.p1 && idx(data.p1) >= 0) this.picks.p1 = idx(data.p1);
    if (data?.p2 && idx(data.p2) >= 0) this.picks.p2 = idx(data.p2);
  }

  create() {
    this.touch = this.sys.game.device.input.touch;
    this.active = "p1";
    const bg = this.add.image(640, 360, "poster");
    bg.setScale(Math.max(1280 / bg.width, 720 / bg.height)).setAlpha(0.45);
    this.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.55).setOrigin(0);

    this.add.text(640, 70, "INFINITY PARTY", { fontFamily: FONT, fontSize: "64px", fontStyle: "900", color: "#ffc93c", stroke: "#3d2280", strokeThickness: 12 }).setOrigin(0.5);

    this.buildModes();
    this.buildCards();
    this.buildGames();

    button(this, 640, 640, "BOSHLASH", () => this.start(), { w: 320, h: 72, hint: "Space / Enter" });

    const kb = this.input.keyboard!;
    const on = (names: string[], fn: () => void) => names.forEach((n) => kb.on(`keydown-${n}`, fn));
    on(CONTROLS.p1.left, () => this.move("p1", -1));
    on(CONTROLS.p1.right, () => this.move("p1", 1));
    on(CONTROLS.p2.left, () => this.move(this.mode === "duo" ? "p2" : "p1", -1));
    on(CONTROLS.p2.right, () => this.move(this.mode === "duo" ? "p2" : "p1", 1));
    on(["W", "UP"], () => this.cycleGame(-1));
    on(["S", "DOWN"], () => this.cycleGame(1));
    on(["ONE"], () => this.setMode("solo"));
    on(["TWO"], () => this.setMode("duo"));
    on(["SPACE", "ENTER"], () => this.start());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());

    this.setMode(this.mode);
    this.setGame(this.selGame);
  }

  private buildModes() {
    const mk = (x: number, mode: MatchConfig["mode"], title: string, sub: string) => {
      const r = this.add.rectangle(x, 160, 300, 64, 0x1a1033, 0.92).setStrokeStyle(4, 0x5a33a8).setInteractive({ useHandCursor: true });
      this.add.text(x, 150, title, { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
      this.add.text(x, 176, sub, { fontFamily: FONT, fontSize: "13px", fontStyle: "700", color: "#b9b3e6" }).setOrigin(0.5);
      r.on("pointerup", () => this.setMode(mode));
      return r;
    };
    this.modeBtns = { solo: mk(480, "solo", "1 · YAKKA", "3 ta botga qarshi"), duo: mk(800, "duo", "2 · IKKI KISHI", "bitta klaviaturada + 2 bot") };
  }

  private buildCards() {
    const startX = 640 - 1.5 * 190;
    CHARACTERS.forEach((c, i) => {
      const card = this.add.container(startX + i * 190, 330);
      const bg = this.add.rectangle(0, 0, 170, 200, 0x1a1033, 0.92).setStrokeStyle(4, 0x3d2280);
      const glow = this.add.circle(0, -18, 62, c.tint, 0.25);
      const m = RIG_METRICS[c.id].body;
      const img = this.add.image(0, -18, `${c.id}-body`).setOrigin(m.cx / m.w, m.cy / m.h).setScale(52 / m.r);
      const name = this.add.text(0, 76, c.name, { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color: c.color }).setOrigin(0.5);
      card.add([bg, glow, img, name]);
      card.setData("bg", bg);
      bg.setInteractive({ useHandCursor: true }).on("pointerup", () => this.tapCard(i));
      this.cards.push(card);
    });
    const tag = (label: string, color: string) =>
      this.add.text(0, 0, label, { fontFamily: FONT, fontSize: "18px", fontStyle: "900", color: "#ffffff", backgroundColor: color, padding: { x: 8, y: 3 } }).setOrigin(0.5).setDepth(5);
    this.markers = { p1: tag("P1", "#1769ff"), p2: tag("P2", "#9b5cff") };
    // markerni bosib kim tanlashini almashtirish mumkin
    (["p1", "p2"] as const).forEach((k) =>
      this.markers[k].setInteractive({ useHandCursor: true }).on("pointerup", () => {
        this.active = k;
        this.refresh();
      }),
    );
    this.hint = this.add.text(640, 452, "", { fontFamily: FONT, fontSize: "15px", fontStyle: "700", color: "#d8d4ff" }).setOrigin(0.5);
  }

  private buildGames() {
    this.add.text(640, 490, "MINI-O'YIN  (W / S yoki bosib tanlang)", { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
    const w = 180, gap = 8;
    const x0 = 640 - (MINI_GAMES.length * w + (MINI_GAMES.length - 1) * gap) / 2 + w / 2;
    MINI_GAMES.forEach((g, i) => {
      const x = x0 + i * (w + gap);
      const ready = g.status === "ready" && !!SCENE_OF[g.id];
      const bg = this.add.rectangle(x, 540, w, 52, ready ? 0x3d2280 : 0x1a1033, ready ? 1 : 0.8).setStrokeStyle(3, 0x3d2280);
      const title = this.add.text(x, 532, g.title, { fontFamily: FONT, fontSize: "15px", fontStyle: "900", color: ready ? "#ffffff" : "#8f88c0" }).setOrigin(0.5);
      const sub = this.add.text(x, 552, ready ? "o'ynash mumkin" : "tez orada", { fontFamily: FONT, fontSize: "11px", fontStyle: "800", color: ready ? "#ffc93c" : "#6d66a0" }).setOrigin(0.5);
      if (ready) {
        bg.setInteractive({ useHandCursor: true }).on("pointerup", () => this.setGame(g.id));
        this.gameTiles.push({ id: g.id, bg, title, sub });
      }
    });
  }

  private setGame(id: MiniGameId) {
    this.selGame = id;
    this.gameTiles.forEach((t) => {
      const on = t.id === id;
      t.bg.setFillStyle(on ? 0xffc93c : 0x3d2280, 1).setStrokeStyle(on ? 4 : 3, on ? 0xffffff : 0x3d2280);
      t.title.setColor(on ? "#1a1033" : "#ffffff");
      t.sub.setColor(on ? "#5a3a00" : "#ffc93c");
    });
  }

  private cycleGame(d: number) {
    const ids = this.gameTiles.map((t) => t.id);
    const i = ids.indexOf(this.selGame);
    this.setGame(ids[(i + d + ids.length) % ids.length]);
  }

  private setMode(mode: MatchConfig["mode"]) {
    this.mode = mode;
    (Object.keys(this.modeBtns) as MatchConfig["mode"][]).forEach((k) =>
      this.modeBtns[k].setStrokeStyle(4, k === mode ? 0xffc93c : 0x5a33a8).setFillStyle(k === mode ? 0x3d2280 : 0x1a1033, 0.92),
    );
    if (mode === "duo" && this.picks.p2 === this.picks.p1) this.picks.p2 = (this.picks.p1 + 1) % CHARACTERS.length;
    if (mode === "solo") this.active = "p1";
    this.refresh();
  }

  /** Kartani bosish: yakkada P1 tanlaydi; 2 kishida navbat bilan P1, keyin P2. */
  private tapCard(i: number) {
    if (this.mode !== "duo") return this.pick("p1", i);
    const slot = this.active;
    const other: Slot = slot === "p1" ? "p2" : "p1";
    if (this.picks[other] === i) {
      // boshqa o'yinchining kartasi: o'rin almashtiramiz
      this.picks[other] = this.picks[slot];
    }
    this.picks[slot] = i;
    this.active = other;
    this.refresh();
  }

  private pick(slot: Slot, i: number) {
    const other: Slot = slot === "p1" ? "p2" : "p1";
    if (this.mode === "duo" && this.picks[other] === i) return;
    this.picks[slot] = i;
    this.refresh();
  }

  private move(slot: Slot, d: number) {
    const n = CHARACTERS.length;
    const other: Slot = slot === "p1" ? "p2" : "p1";
    let next = (this.picks[slot] + d + n) % n;
    if (this.mode === "duo" && next === this.picks[other]) next = (next + d + n) % n;
    this.picks[slot] = next;
    this.refresh();
  }

  private refresh() {
    const duo = this.mode === "duo";
    this.cards.forEach((card, i) => {
      const on = i === this.picks.p1 || (duo && i === this.picks.p2);
      const bg = card.getData("bg") as Phaser.GameObjects.Rectangle;
      bg.setStrokeStyle(on ? 6 : 4, i === this.picks.p1 ? 0x1769ff : on ? 0x9b5cff : 0x3d2280);
      card.setScale(on ? 1.04 : 1);
    });
    const c1 = this.cards[this.picks.p1];
    this.markers.p1.setPosition(c1.x, c1.y - 112);
    const c2 = this.cards[this.picks.p2];
    this.markers.p2.setVisible(duo).setPosition(c2.x, c2.y - 112);
    (["p1", "p2"] as const).forEach((k) => this.markers[k].setScale(duo && this.touch && this.active === k ? 1.25 : 1));
    this.hint.setText(this.hintText());
  }

  private hintText() {
    const duo = this.mode === "duo";
    if (this.touch) {
      if (!duo) return "Personajni bosib tanlang  ·  O'yinda joystik: chap/o'ng yurish, yuqoriga tortish sakrash";
      return `${this.active === "p1" ? "P1" : "P2"} tanlayapti: kartani bosing  ·  O'yinda har biringizga alohida joystik`;
    }
    return duo
      ? "P1: A / D tanlaydi, W / Space sakraydi   ·   P2: ← / → tanlaydi, ↑ / Enter sakraydi"
      : "Tanlash: A / D yoki ← / →   ·   Yugurish: A D yoki ← →   ·   Sakrash: W, Space yoki ↑";
  }

  private start() {
    const cfg: MatchConfig = { game: this.selGame, mode: this.mode, p1: CHARACTERS[this.picks.p1].id, p2: CHARACTERS[this.picks.p2].id };
    this.scene.start(SCENE_OF[this.selGame] ?? "CrazyRun", cfg);
  }
}
