import * as Phaser from "phaser";
import { music, sfx } from "../core/sfx";
import { SCENE_OF, type MatchConfig } from "../core/match";
import { MINI_GAMES, type MiniGameDef, type MiniGameId } from "../config/minigames";
import { FONT } from "../ui/button";
import { cardArt } from "../ui/gamePlate";
import { glassPanel, pillTabs, sceneBackdrop } from "../ui/kit";
import { topNav } from "../ui/topNav";
import { menuModalOpen } from "../ui/kit";

const WIDTH = 296;
const HEIGHT = 180;
const PITCH_X = 315;
const PITCH_Y = 199;
const INSET = 20;
const TOP = 155;
const BOTTOM = 720;
const COLS = 4;
const tabs = ["Hammasi", "Jang", "Sport", "Poyga", "Arkada"];
const fight = new Set<MiniGameId>(["tank-battle", "sumo-push", "bomb-tag", "lava-rise", "zombie-chase", "pirate-island"]);
const sport = new Set<MiniGameId>(["mini-football", "air-hockey", "basketball", "fishing"]);
const race = new Set<MiniGameId>(["crazy-run", "micro-rally", "speed-tap"]);
const featured: MiniGameId[] = ["crazy-run", "tank-battle", "mini-football", "sumo-push", "micro-rally", "bounce-arena", "chicken-catch", "color-rush", "basketball", "air-hockey", "bomb-tag", "snow-brawl"];
const games = [...featured.map((id) => MINI_GAMES.find((game) => game.id === id)!), ...MINI_GAMES.filter((game) => !featured.includes(game.id))];

export class MenuScene extends Phaser.Scene {
  private selected = 0;
  private category = 0;
  private cards: { game: MiniGameDef; item: Phaser.GameObjects.Container; outline: Phaser.GameObjects.Graphics }[] = [];
  private grid!: Phaser.GameObjects.Container;
  private filters?: Phaser.GameObjects.Container;
  private offset = 0;
  private velocity = 0;
  private limit = 0;
  private drag?: { id: number; y: number; time: number; offset: number; moved: boolean };
  private swipe = false;
  private last?: Partial<MatchConfig>;

  constructor() { super("Menu"); }

  init(data?: Partial<MatchConfig> & { category?: number }) {
    this.last = data;
    this.category = data?.category ?? 0;
    this.filters = undefined;
    this.drag = undefined;
    this.swipe = false;
    this.velocity = 0;
  }

  create() {
    const canvas = this.game.canvas;
    canvas.dataset.partyMenu = "";
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { delete canvas.dataset.partyMenu; });
    music.play("menu");
    backdrop(this);
    this.add.text(INSET, 114, "O‘YIN TANLANG", { fontFamily: FONT, fontSize: 34, fontStyle: "italic 900", color: "#ffffff" }).setOrigin(0, .5);

    this.grid = this.add.container(0, TOP).setName("GAME_GRID");
    const clip = this.make.graphics({}, false);
    clip.fillStyle(0xffffff).fillRect(0, TOP, 1280, BOTTOM - TOP);
    const mask = clip.createGeometryMask();
    this.grid.setMask(mask);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.grid.clearMask(true); clip.destroy(); });

    const fadeKey = "party-game-list-fade";
    if (!this.textures.exists(fadeKey)) {
      const fade = this.textures.createCanvas(fadeKey, 2, 100);
      if (fade) {
        const context = fade.context;
        const tint = context.createLinearGradient(0, 0, 0, 100);
        tint.addColorStop(0, "rgba(20,18,51,0)");
        tint.addColorStop(1, "#141233");
        context.fillStyle = tint;
        context.fillRect(0, 0, 2, 100);
        fade.refresh();
      }
    }
    if (this.textures.exists(fadeKey)) this.add.image(0, 620, fadeKey).setOrigin(0).setDisplaySize(1280, 100).setDepth(2);

    const toTitle = () => this.scene.start("Title", this.last);
    topNav(this, "games", {
      home: toTitle,
      games: () => {},
      tour: () => this.scene.start("TourCup"),
      shop: () => this.scene.start("Shop", this.last),
      profile: () => this.scene.start("Stats", { ...this.last, tab: "PROFIL" }),
    }, () => false);
    this.filter(this.category, this.last?.game);

    const inList = (pointer: Phaser.Input.Pointer) => pointer.y >= TOP && pointer.y < BOTTOM;
    const down = (pointer: Phaser.Input.Pointer) => {
      if (!inList(pointer) || this.drag) return;
      this.velocity = 0;
      this.swipe = false;
      this.drag = { id: pointer.id, y: pointer.y, time: pointer.time, offset: this.offset, moved: false };
    };
    const move = (pointer: Phaser.Input.Pointer) => {
      const drag = this.drag;
      if (!drag || drag.id !== pointer.id || !pointer.isDown) return;
      const distance = drag.y - pointer.y;
      if (Math.abs(distance) > 8) this.swipe = drag.moved = true;
      if (!drag.moved) return;
      const previous = this.offset;
      this.scroll(drag.offset + distance);
      this.velocity = Phaser.Math.Linear(this.velocity, (this.offset - previous) / Math.max(pointer.time - drag.time, 1), .45);
      drag.time = pointer.time;
    };
    const up = (pointer: Phaser.Input.Pointer) => {
      if (!this.drag || this.drag.id !== pointer.id) return;
      if (pointer.time - this.drag.time > 90) this.velocity = 0;
      this.drag = undefined;
    };
    const wheel = (pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      if (!inList(pointer)) return;
      this.velocity = 0;
      this.scroll(this.offset + dy);
    };
    this.input.on("pointerdown", down).on("pointermove", move).on("pointerup", up).on("pointerupoutside", up).on("wheel", wheel);

    const keyboard = this.input.keyboard;
    const bindings: Record<string, () => void> = {
      LEFT: () => this.select(this.selected - 1, true),
      RIGHT: () => this.select(this.selected + 1, true),
      UP: () => this.select(this.selected - COLS, true),
      DOWN: () => this.select(this.selected + COLS, true),
      A: () => this.select(this.selected - 1, true),
      D: () => this.select(this.selected + 1, true),
      W: () => this.select(this.selected - COLS, true),
      S: () => this.select(this.selected + COLS, true),
      ENTER: () => this.open(this.selected),
      SPACE: () => this.open(this.selected),
      ESC: toTitle,
    };
    const shortcuts = Object.entries(bindings).map(([key, action]) => [key, () => { if (!menuModalOpen(this)) action(); }] as const);
    for (const [key, action] of shortcuts) keyboard?.on(`keydown-${key}`, action);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const [key, action] of shortcuts) keyboard?.off(`keydown-${key}`, action);
      this.input.off("pointerdown", down).off("pointermove", move).off("pointerup", up).off("pointerupoutside", up).off("wheel", wheel);
    });
  }

  update(_time: number, delta: number) {
    if (this.drag || Math.abs(this.velocity) < .02) return;
    const previous = this.offset;
    this.scroll(previous + this.velocity * delta);
    this.velocity = this.offset === previous ? 0 : this.velocity * Math.pow(.90, delta / 16);
  }

  private filter(category: number, selectedGame?: MiniGameId) {
    this.category = category;
    this.filters?.destroy();
    const categoryPanel = glassPanel(this, 1036, 114, 448, 46, 23);
    const buttons = pillTabs(this, 1036, 114, tabs, category, (index) => this.filter(index), 81);
    this.filters = this.add.container(0, 0, [categoryPanel, buttons]).setDepth(3);
    this.grid.removeAll(true);
    const list = games.filter(({ id }) => {
      if (category === 0) return true;
      if (category === 1) return fight.has(id);
      if (category === 2) return sport.has(id);
      if (category === 3) return race.has(id);
      return !fight.has(id) && !sport.has(id) && !race.has(id);
    });
    this.cards = list.map((game, index) => this.card(game, index));
    this.limit = Math.max(0, Math.ceil(list.length / COLS) * PITCH_Y - (BOTTOM - TOP));
    this.velocity = 0;
    this.scroll(0);
    this.select(Math.max(0, list.findIndex(({ id }) => id === selectedGame)), true);
  }

  private card(game: MiniGameDef, index: number) {
    const item = this.add.container(INSET + WIDTH / 2 + index % COLS * PITCH_X, HEIGHT / 2 + Math.floor(index / COLS) * PITCH_Y).setName(game.id);
    const art = cardArt(this, 0, 0, `thumb-${game.id}`, WIDTH, HEIGHT, { radius: 22, shade: true });
    const outline = this.add.graphics().lineStyle(2, 0xffffff, .85).strokeRoundedRect(-WIDTH / 2, -HEIGHT / 2, WIDTH, HEIGHT, 22);
    const count = this.add.text(WIDTH / 2 - 14, 66, game.players.max > 1 ? `${game.players.min}–${game.players.max}` : "1", {
      fontFamily: FONT, fontSize: 14, fontStyle: "700", color: "#ffffff",
    }).setOrigin(1, .5);
    const words = game.title.toLowerCase().replace(/(^|\s)\S/g, (letter) => letter.toUpperCase());
    const label = this.add.text(-WIDTH / 2 + 14, 66, words, {
      fontFamily: FONT, fontSize: 18, fontStyle: "700", color: "#ffffff",
    }).setOrigin(0, .5);
    label.setScale(Math.min(1, (WIDTH - 59 - count.width) / label.width));
    const ready = game.status === "ready" && !!SCENE_OF[game.id];
    const hit = this.add.zone(0, 0, WIDTH, HEIGHT).setInteractive({ useHandCursor: ready });
    if (!ready) art.setAlpha(.55);
    hit.on("pointerover", (pointer: Phaser.Input.Pointer) => { if (!pointer.isDown && pointer.y >= TOP) this.select(index); });
    hit.on("pointerup", (pointer: Phaser.Input.Pointer) => {
      if (!this.swipe && pointer.y >= TOP && pointer.y < BOTTOM) this.open(index);
    });
    item.add([art, label, personIcon(this, count.x - count.width - 10, 66, 0xffffff).setScale(.75), count, outline, hit]);
    if (!ready) item.add(lockIcon(this, 0, 0));
    this.grid.add(item);
    return { game, item, outline };
  }

  private scroll(offset: number) {
    this.offset = Phaser.Math.Clamp(offset, 0, this.limit);
    this.grid.y = TOP - this.offset;
    for (const { item } of this.cards) {
      const center = this.grid.y + item.y;
      item.setVisible(center + HEIGHT / 2 >= TOP && center - HEIGHT / 2 < BOTTOM);
    }
  }

  private select(index: number, reveal = false) {
    if (!this.cards.length) return;
    this.selected = Phaser.Math.Clamp(index, 0, this.cards.length - 1);
    this.cards.forEach(({ outline }, i) => outline.setVisible(i === this.selected));
    if (!reveal) return;
    const y = this.cards[this.selected].item.y;
    this.velocity = 0;
    this.scroll(Phaser.Math.Clamp(this.offset, y + HEIGHT / 2 - 540, y - HEIGHT / 2));
  }

  private open(index: number) {
    const game = this.cards[index]?.game;
    if (!game || game.status !== "ready" || !SCENE_OF[game.id]) return;
    sfx.click();
    this.scene.start("Players", { game: game.id, category: this.category });
  }
}

/** Menyu va sozlash sahifasi uchun umumiy fon. */
export function backdrop(scene: Phaser.Scene) {
  sceneBackdrop(scene, "blur");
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
