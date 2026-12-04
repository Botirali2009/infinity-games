import * as Phaser from "phaser";
import { TANK_ZONES } from "../minigames/tank-battle/TankBattleScene";
import { CHARACTERS, type CharacterId } from "../config/characters";
import { CONTROLS, SLOT_KEYS } from "../config/controls";
import { getMiniGame, type MiniGameId } from "../config/minigames";
import { RIG_METRICS } from "../config/rig.generated";
import { makeConfig, SCENE_OF, type Difficulty, type MatchConfig } from "../core/match";
import { newTour, pickRandom } from "../core/tournament";
import type { TourDraft } from "./TourSetupScene";
import { button, FONT } from "../ui/button";
import { backdrop } from "./MenuScene";

const SLOT_POS = [
  { x: 790, y: 312 },
  { x: 1080, y: 312 },
  { x: 790, y: 514 },
  { x: 1080, y: 514 },
];
const DIFFS: { id: Difficulty; label: string }[] = [
  { id: "easy", label: "OSON" },
  { id: "medium", label: "O'RTA" },
  { id: "hard", label: "QIYIN" },
];
const SLOT_COLORS = [0x1769ff, 0xf04452, 0xffcc00, 0x22cc4d];

/**
 * O'yin sozlash: nechta odam o'ynaydi (1..max) va har biri qaysi personajda.
 * Qolgan joylarni botlar egallaydi. Klaviaturada: 1-4 son, A/D, ←/→, J/L, Num4/6, Enter.
 */
export class SetupScene extends Phaser.Scene {
  private gameId!: MiniGameId;
  private count = 1;
  private picks: number[] = [0, 1, 2, 3];
  private slots: { c: Phaser.GameObjects.Container; body: Phaser.GameObjects.Image; name: Phaser.GameObjects.Text }[] = [];
  private countBtns: { bg: Phaser.GameObjects.Arc; t: Phaser.GameObjects.Text }[] = [];
  private botNote!: Phaser.GameObjects.Text;
  private difficulty: Difficulty = "medium";
  private diffBtns: { id: Difficulty; bg: Phaser.GameObjects.Rectangle; t: Phaser.GameObjects.Text }[] = [];
  /** turnir uchun sozlanayotgan bo'lsa */
  private draft: TourDraft | null = null;

  /** nechta odam o'ynay oladi: oddiy o'yinda o'yinning chegarasi, turnirda tanlangan o'yinlarning eng kichigi */
  private maxPlayers() {
    if (!this.draft) return getMiniGame(this.gameId).players.max;
    if (this.draft.mode === "random") return 4;
    return Math.min(...this.draft.games.map((g) => getMiniGame(g).players.max));
  }

  constructor() {
    super("Setup");
  }

  init(data: Partial<MatchConfig> & { game: MiniGameId; draft?: TourDraft }) {
    this.gameId = data.game;
    this.draft = data.draft ?? null;
    this.slots = [];
    this.countBtns = [];
    this.diffBtns = [];
    if (data.difficulty) this.difficulty = data.difficulty;
    const max = this.maxPlayers();
    const humans = (data.humans ?? ["bolt"]).slice(0, max);
    this.count = Math.max(1, humans.length);
    const used = new Set<number>();
    this.picks = [0, 1, 2, 3].map((i) => {
      const want = humans[i] ? CHARACTERS.findIndex((c) => c.id === humans[i]) : -1;
      const idx = want >= 0 && !used.has(want) ? want : [0, 1, 2, 3].find((k) => !used.has(k))!;
      used.add(idx);
      return idx;
    });
  }

  create() {
    backdrop(this);
    const g = getMiniGame(this.gameId);

    // chap: o'yin haqida (turnirda — turnir haqida)
    this.add.rectangle(320, 360, 540, 640, 0x1a1033, 0.85).setStrokeStyle(4, 0x3d2280);
    if (this.draft) this.tourPanel();
    else this.gamePanel(g);
    // orqaga
    const back = this.add.container(40, 40);
    const bb = this.add.circle(0, 0, 24, 0x1a1033, 0.9).setStrokeStyle(3, 0x9b5cff);
    const arrow = this.add.graphics();
    arrow.lineStyle(4, 0xffffff).beginPath().moveTo(5, -9).lineTo(-5, 0).lineTo(5, 9).strokePath();
    back.add([bb, arrow]);
    bb.setInteractive({ useHandCursor: true }).on("pointerup", () => this.back());

    // o'ng: o'yinchilar soni
    this.add.text(935, 52, "O'YINCHILAR", { fontFamily: FONT, fontSize: "20px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
    const max = this.maxPlayers();
    for (let n = 1; n <= max; n++) {
      const x = 935 + (n - (max + 1) / 2) * 76;
      const bg = this.add.circle(x, 102, 28, 0x1a1033, 0.95).setStrokeStyle(4, 0x5a33a8).setInteractive({ useHandCursor: true });
      const t = this.add.text(x, 102, String(n), { fontFamily: FONT, fontSize: "26px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
      bg.on("pointerup", () => this.setCount(n));
      this.countBtns.push({ bg, t });
    }

    // botlar qiyinligi
    DIFFS.forEach((d, k) => {
      const x = 935 + (k - 1) * 130;
      const bg = this.add.rectangle(x, 165, 118, 38, 0x1a1033, 0.95).setStrokeStyle(3, 0x5a33a8).setInteractive({ useHandCursor: true });
      const t = this.add.text(x, 165, d.label, { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
      bg.on("pointerup", () => this.setDifficulty(d.id));
      this.diffBtns.push({ id: d.id, bg, t });
    });
    for (let i = 0; i < 4; i++) this.slots.push(this.slot(i));
    this.botNote = this.add.text(935, 620, "", { fontFamily: FONT, fontSize: "14px", fontStyle: "700", color: "#a8a2d8" }).setOrigin(0.5);

    button(this, 935, 670, "BOSHLASH", () => this.start(), { w: 300, h: 60, hint: "Enter" });

    const kb = this.input.keyboard!;
    ["ONE", "TWO", "THREE", "FOUR"].forEach((k, i) => kb.on(`keydown-${k}`, () => this.setCount(i + 1)));
    SLOT_KEYS.forEach((sk, i) => {
      CONTROLS[sk].left.forEach((k) => kb.on(`keydown-${k}`, () => this.cycle(i, -1)));
      CONTROLS[sk].right.forEach((k) => kb.on(`keydown-${k}`, () => this.cycle(i, 1)));
    });
    kb.on("keydown-Q", () => this.setDifficulty(DIFFS[(DIFFS.findIndex((d) => d.id === this.difficulty) + 1) % 3].id));
    kb.on("keydown-ENTER", () => this.start());
    kb.on("keydown-SPACE", () => this.start());
    kb.on("keydown-ESC", () => this.back());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());

    this.setCount(this.count);
    this.setDifficulty(this.difficulty);
  }

  private gamePanel(g: ReturnType<typeof getMiniGame>) {
    if (g.id === "tank-battle") this.mapPicker();
    else {
      this.add.image(320, 205, `thumb-${g.id}`).setDisplaySize(480, 300);
      this.add.rectangle(320, 205, 480, 300).setStrokeStyle(4, 0xffc93c);
    }
    this.add.text(320, 395, g.title, { fontFamily: FONT, fontSize: "36px", fontStyle: "900", color: "#ffc93c" }).setOrigin(0.5);
    this.add.text(320, 450, g.summary, { fontFamily: FONT, fontSize: "18px", fontStyle: "700", color: "#e6e2ff", align: "center", wordWrap: { width: 460 } }).setOrigin(0.5, 0);
    const hint = g.id === "tank-battle"
      ? "Yurish: P1 WASD · P2 o'qlar · P3 IJKL · P4 Num 8456\nOtish: P1 Space · P2 Enter · P3 U · P4 Num 0\nTelefon: joystik, tank o'zi otadi"
      : g.id === "pirate-island" || g.id === "fishing"
      ? (g.id === "fishing" ? "Qarmoq tashlash / tortish:\n" : "Otish:\n") + "P1 Space · P2 Enter · P3 U · P4 Num 0\nTelefon: joystikni torting"
      : g.id === "basketball"
      ? "Klaviatura: P1 A/D + W · P2 ←/→ + ↑\nTo'p qo'lingda sakrasang — o'zi otadi\nTelefon: joystik, yuqoriga tortish — sakrash/otish"
      : g.id === "sumo-push"
      ? "Yurish: P1 WASD · P2 o'qlar · P3 IJKL · P4 Num 8456\nZarba: P1 Space · P2 Enter · P3 U · P4 Num 0\nTelefon: joystikni oxirigacha torting"
      : g.view === "side"
      ? "Klaviatura: P1 A/D + W yoki Space · P2 ←/→ + ↑ yoki Enter\nTelefon: joystik, yuqoriga tortish — sakrash"
      : "Klaviatura: P1 WASD · P2 o'qlar · P3 IJKL · P4 Num 8456\nTelefon: har kimga o'z burchagida joystik";
    this.add.text(320, 600, hint, { fontFamily: FONT, fontSize: "14px", fontStyle: "700", color: "#a8a2d8", align: "center", lineSpacing: 6 }).setOrigin(0.5);

  }

  /** Tank Battle: xarita tanlash (Dala, Cho'l, Shahar) */
  private tankMap = 0;
  private mapCards: Phaser.GameObjects.Rectangle[] = [];

  private mapPicker() {
    this.mapCards = [];
    this.add.text(320, 70, "XARITA", { fontFamily: FONT, fontSize: "18px", fontStyle: "900", color: "#a8a2d8" }).setOrigin(0.5);
    const big = this.add.image(320, 176, "thumb-tank-battle").setDisplaySize(360, 180);
    this.add.rectangle(320, 176, 360, 180).setStrokeStyle(4, 0xffc93c);
    const keys = ["thumb-tank-battle", "thumb-tank-desert", "thumb-tank-city"];
    TANK_ZONES.forEach((z, i) => {
      const x = 320 + (i - 1) * 150;
      this.add.image(x, 306, keys[i]).setDisplaySize(130, 62);
      const frame = this.add.rectangle(x, 306, 130, 62).setStrokeStyle(4, 0x5a33a8).setInteractive({ useHandCursor: true });
      this.add.text(x, 352, z.name, { fontFamily: FONT, fontSize: "15px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
      frame.on("pointerup", () => pick(i));
      this.mapCards.push(frame);
    });
    const pick = (i: number) => {
      this.tankMap = i;
      big.setTexture(keys[i]).setDisplaySize(360, 180);
      this.mapCards.forEach((c, k) => c.setStrokeStyle(k === i ? 5 : 4, k === i ? 0xffc93c : 0x5a33a8));
    };
    pick(this.tankMap);
    this.input.keyboard?.on("keydown-M", () => pick((this.tankMap + 1) % TANK_ZONES.length));
  }

  private tourPanel() {
    const d = this.draft!;
    this.add.text(320, 80, "TURNIR", { fontFamily: FONT, fontSize: "40px", fontStyle: "900", color: "#ffc93c" }).setOrigin(0.5);
    this.add.text(320, 124, `${d.size} ta o'yin · ${d.mode === "random" ? "tasodifiy" : "qo'lda tanlangan"}`, { fontFamily: FONT, fontSize: "18px", fontStyle: "800", color: "#e6e2ff" }).setOrigin(0.5);
    if (d.mode === "manual") {
      d.games.forEach((id, i) => {
        const y = 170 + i * 62;
        this.add.image(150, y + 22, `thumb-${id}`).setDisplaySize(84, 52);
        this.add.text(206, y + 22, `${i + 1}. ${getMiniGame(id).title}`, { fontFamily: FONT, fontSize: "18px", fontStyle: "900", color: "#ffffff" }).setOrigin(0, 0.5);
      });
    } else {
      this.add.text(320, 300, "O'yinlar BOSHLASH bosilganda\no'yinchilar soniga qarab\ntasodifiy tanlanadi", { fontFamily: FONT, fontSize: "22px", fontStyle: "800", color: "#d8d4ff", align: "center", lineSpacing: 8 }).setOrigin(0.5);
    }
    if (this.maxPlayers() < 4) this.add.text(320, 640, `Tanlangan o'yinlarda ko'pi bilan ${this.maxPlayers()} kishi o'ynaydi`, { fontFamily: FONT, fontSize: "14px", fontStyle: "700", color: "#ffc93c" }).setOrigin(0.5);
  }

  private setDifficulty(d: Difficulty) {
    this.difficulty = d;
    this.diffBtns.forEach((b) => {
      const on = b.id === d;
      const col = b.id === "easy" ? 0x22cc4d : b.id === "medium" ? 0xffc93c : 0xf04452;
      b.bg.setFillStyle(on ? col : 0x1a1033, 0.95).setStrokeStyle(3, on ? 0xffffff : 0x5a33a8);
      b.t.setColor(on ? "#1a1033" : "#ffffff");
    });
  }

  private slot(i: number) {
    const { x, y } = SLOT_POS[i];
    const c = this.add.container(x, y);
    const bg = this.add.rectangle(0, 0, 270, 190, 0x1a1033, 0.92).setStrokeStyle(4, SLOT_COLORS[i]);
    const chip = this.add.rectangle(-105, -75, 50, 28, SLOT_COLORS[i]);
    const chipT = this.add.text(-105, -75, `P${i + 1}`, { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
    const body = this.add.image(0, -8, "bolt-body");
    const name = this.add.text(0, 72, "", { fontFamily: FONT, fontSize: "20px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
    const arrows = this.add.graphics();
    arrows.fillStyle(0xffffff, 0.85).fillTriangle(-118, -8, -100, -22, -100, 6).fillTriangle(118, -8, 100, -22, 100, 6);
    c.add([bg, chip, chipT, body, name, arrows]);
    // chap yarmini bosish — oldingi, o'ng yarmini — keyingi personaj
    bg.setInteractive({ useHandCursor: true }).on("pointerup", (p: Phaser.Input.Pointer) => this.cycle(i, p.x < x ? -1 : 1));
    return { c, body, name };
  }

  private setCount(n: number) {
    const max = this.maxPlayers();
    this.count = Phaser.Math.Clamp(n, 1, max);
    this.countBtns.forEach((b, k) => {
      const on = k + 1 === this.count;
      b.bg.setFillStyle(on ? 0xffc93c : 0x1a1033, 0.95).setStrokeStyle(4, on ? 0xffffff : 0x5a33a8);
      b.t.setColor(on ? "#1a1033" : "#ffffff");
    });
    this.refresh();
  }

  private cycle(i: number, d: number) {
    if (i >= this.count) return;
    const taken = new Set(this.picks.filter((_, k) => k !== i && k < this.count));
    let next = this.picks[i];
    for (let s = 0; s < 4; s++) {
      next = (next + d + 4) % 4;
      if (!taken.has(next)) break;
    }
    this.picks[i] = next;
    this.refresh();
  }

  private refresh() {
    const max = this.maxPlayers();
    this.slots.forEach((s, i) => {
      s.c.setVisible(i < max);
      const active = i < this.count;
      const def = CHARACTERS[this.picks[i]];
      const m = RIG_METRICS[def.id].body;
      s.body.setTexture(`${def.id}-body`).setOrigin(m.cx / m.w, m.cy / m.h).setScale(56 / m.r).setAlpha(active ? 1 : 0.25);
      s.name.setText(active ? def.name : "BOT").setColor(active ? def.color : "#8f88c0");
      s.c.setScale(active ? 1 : 0.94);
    });
    const bots = 4 - this.count;
    this.botNote.setText(bots > 0 ? `Qolgan ${bots} ta joyni botlar egallaydi · qiyinlik: Q` : "Botsiz, faqat odamlar");
  }

  private start() {
    const humans = this.picks.slice(0, this.count).map((k) => CHARACTERS[k].id) as CharacterId[];
    if (this.draft) {
      const d = this.draft;
      const games = d.mode === "manual" ? d.games : pickRandom(d.size, humans.length);
      this.scene.start("TourIntro", { ...makeConfig(games[0], humans, this.difficulty), tour: newTour(games, d.size, d.mode) });
      return;
    }
    const key = SCENE_OF[this.gameId];
    if (key) this.scene.start(key, { ...makeConfig(this.gameId, humans, this.difficulty), map: this.gameId === "tank-battle" ? this.tankMap : undefined });
  }

  private back() {
    const humans = this.picks.slice(0, this.count).map((k) => CHARACTERS[k].id) as CharacterId[];
    if (this.draft) {
      this.scene.start("TourSetup", { size: this.draft.size, mode: this.draft.mode, games: this.draft.games, humans, difficulty: this.difficulty });
      return;
    }
    this.scene.start("Menu", makeConfig(this.gameId, humans, this.difficulty));
  }
}
