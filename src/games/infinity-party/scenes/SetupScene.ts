import { gamePlate } from "../ui/gamePlate";
import { attachHat } from "../core/cosmetics";
import * as Phaser from "phaser";
import { music } from "../core/sfx";
import { FLAG_CELL, TANK_MODES, TANK_ZONES, type TankMode } from "../minigames/tank-battle/maps";
import { CHARACTERS, type CharacterId } from "../config/characters";
import { CONTROLS, SLOT_KEYS } from "../config/controls";
import { getMiniGame, type MiniGameId } from "../config/minigames";
import { RIG_METRICS } from "../config/rig.generated";
import { makeConfig, SCENE_OF, type Difficulty, type MatchConfig } from "../core/match";
import { CUP_NAMES, makeTeams, newTour, pickRandom, tourGameCfg } from "../core/tournament";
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
  private slots: { c: Phaser.GameObjects.Container; body: Phaser.GameObjects.Image; hat?: Phaser.GameObjects.Image; name: Phaser.GameObjects.Text }[] = [];
  private countBtns: { bg: Phaser.GameObjects.Arc; t: Phaser.GameObjects.Text }[] = [];
  private botNote!: Phaser.GameObjects.Text;
  private difficulty: Difficulty = "medium";
  private diffBtns: { id: Difficulty; bg: Phaser.GameObjects.Rectangle; t: Phaser.GameObjects.Text }[] = [];
  /** turnir uchun sozlanayotgan bo'lsa */
  private draft: TourDraft | null = null;
  /** bo'sh joylarga botlar qo'shiladimi */
  private bots = true;
  private botBtns: { on: boolean; bg: Phaser.GameObjects.Rectangle; t: Phaser.GameObjects.Text }[] = [];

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
    this.botBtns = [];
    this.bots = data.bots ?? true;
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
    music.play("menu");
    backdrop(this);
    const g = getMiniGame(this.gameId);

    // chap: o'yin haqida (turnirda — turnir haqida)
    gamePlate(this, 320, 360, 540, 640, 0x233450, 0x4a6c9a);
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
      const x = 965 + k * 96;
      const bg = this.add.rectangle(x, 165, 88, 38, 0x1a1033, 0.95).setStrokeStyle(3, 0x5a33a8).setInteractive({ useHandCursor: true });
      const t = this.add.text(x, 165, d.label, { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
      bg.on("pointerup", () => this.setDifficulty(d.id));
      this.diffBtns.push({ id: d.id, bg, t });
    });
    for (let i = 0; i < 4; i++) this.slots.push(this.slot(i));
    // botlar: HA / YO'Q
    this.add.text(662, 165, "BOTLAR", { fontFamily: FONT, fontSize: "15px", fontStyle: "900", color: "#ffffff" }).setOrigin(0, 0.5);
    [true, false].forEach((on, k) => {
      const x = 774 + k * 84;
      const bg = this.add.rectangle(x, 165, 76, 38, 0x1a1033, 0.95).setStrokeStyle(3, 0x5a33a8).setInteractive({ useHandCursor: true });
      const t = this.add.text(x, 165, on ? "HA" : "YO'Q", { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
      bg.on("pointerup", () => this.setBots(on));
      this.botBtns.push({ on, bg, t });
    });
    this.botNote = this.add.text(935, 622, "", { fontFamily: FONT, fontSize: "13px", fontStyle: "700", color: "#a8a2d8" }).setOrigin(0.5);

    button(this, 935, 670, "BOSHLASH", () => this.start(), { w: 300, h: 60, hint: "Enter" });

    const kb = this.input.keyboard!;
    ["ONE", "TWO", "THREE", "FOUR"].forEach((k, i) => kb.on(`keydown-${k}`, () => this.setCount(i + 1)));
    SLOT_KEYS.forEach((sk, i) => {
      CONTROLS[sk].left.forEach((k) => kb.on(`keydown-${k}`, () => this.cycle(i, -1)));
      CONTROLS[sk].right.forEach((k) => kb.on(`keydown-${k}`, () => this.cycle(i, 1)));
    });
    kb.on("keydown-B", () => this.setBots(!this.bots));
    kb.on("keydown-Q", () => this.setDifficulty(DIFFS[(DIFFS.findIndex((d) => d.id === this.difficulty) + 1) % 3].id));
    kb.on("keydown-ENTER", () => this.start());
    kb.on("keydown-SPACE", () => this.start());
    kb.on("keydown-ESC", () => this.back());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());

    this.setCount(this.count);
    this.setDifficulty(this.difficulty);
  }

  private gamePanel(g: ReturnType<typeof getMiniGame>) {
    if (g.id === "tank-battle") {
      this.tankPanel();
      return;
    }
    this.add.image(320, 205, `thumb-${g.id}`).setDisplaySize(480, 300);
    this.add.rectangle(320, 205, 480, 300).setStrokeStyle(4, 0xffc93c);
    this.add.text(320, 395, g.title, { fontFamily: FONT, fontSize: "36px", fontStyle: "900", color: "#ffc93c" }).setOrigin(0.5);
    this.add.text(320, 450, g.summary, { fontFamily: FONT, fontSize: "18px", fontStyle: "700", color: "#e6e2ff", align: "center", wordWrap: { width: 460 } }).setOrigin(0.5, 0);
    const hint = g.id === "pirate-island" || g.id === "fishing"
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

  /** Tank Battle: xarita va rejim tanlash (Setup qayta ochilganda tanlov saqlanadi) */
  private static tankMap = 0;
  private static tankMode: TankMode = "classic";

  private tankPanel() {
    const col = (hex: string) => Phaser.Display.Color.HexStringToColor(hex).color;
    this.add.text(320, 62, "TANK BATTLE", { fontFamily: FONT, fontSize: "30px", fontStyle: "900", color: "#ffc93c" }).setOrigin(0.5);
    // xaritaning kichik ko'rinishi (kataklardan chiziladi)
    const prev = this.add.graphics();
    const CS = 18, PW = 20 * CS, PH = 11 * CS, px = 320 - PW / 2, py = 92;
    const draw = () => {
      const z = TANK_ZONES[SetupScene.tankMap];
      prev.clear();
      prev.fillStyle(col(z.floor)).fillRect(px, py, PW, PH);
      z.map.forEach((line, r) =>
        [...line].forEach((ch, c) => {
          const x = px + c * CS, y = py + r * CS;
          if (ch === "S") prev.fillStyle(0x4a4f5c).fillRect(x, y, CS, CS).lineStyle(1, 0x2b2e36).strokeRect(x, y, CS, CS);
          else if (ch === "B") prev.fillStyle(0xb5533c).fillRect(x + 1, y + 1, CS - 2, CS - 2);
          else if (ch === "C") prev.fillStyle(0xd89a4a).fillRect(x + 3, y + 3, CS - 6, CS - 6);
          else if (ch === "G") prev.fillStyle(0x2f8a3a).fillCircle(x + CS / 2, y + CS / 2, CS / 2);
          else if (ch === "W") prev.fillStyle(0x2f7fd0).fillRect(x, y, CS, CS);
          else if ("1234".includes(ch)) prev.fillStyle(SLOT_COLORS[Number(ch) - 1]).fillCircle(x + CS / 2, y + CS / 2, CS / 2 - 2).lineStyle(2, 0xffffff).strokeCircle(x + CS / 2, y + CS / 2, CS / 2 - 2);
        }),
      );
      if (SetupScene.tankMode === "ctf")
        FLAG_CELL.forEach((f, i) => {
          const x = px + f.c * CS + CS / 2, y = py + f.r * CS + CS / 2;
          prev.fillStyle(i ? 0xff4d5e : 0x3b8bff, 0.9).fillTriangle(x - 3, y - 8, x + 8, y - 4, x - 3, y);
          prev.fillStyle(0xffffff).fillRect(x - 4, y - 9, 2, 16);
        });
      prev.lineStyle(4, 0xffc93c).strokeRect(px, py, PW, PH);
    };
    // xaritalar: 2 qator tugma
    const mapBtns: { bg: Phaser.GameObjects.Rectangle; t: Phaser.GameObjects.Text }[] = [];
    TANK_ZONES.forEach((z, i) => {
      const per = Math.ceil(TANK_ZONES.length / 2);
      const row = Math.floor(i / per), k = i % per;
      const x = 320 + (k - (per - 1) / 2) * 124, y = 318 + row * 44;
      const bg = this.add.rectangle(x, y, 116, 36, 0x1a1033, 0.95).setStrokeStyle(3, 0x5a33a8).setInteractive({ useHandCursor: true });
      const t = this.add.text(x, y, z.name, { fontFamily: FONT, fontSize: "15px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
      bg.on("pointerup", () => pickMap(i));
      mapBtns.push({ bg, t });
    });
    this.add.text(320, 392, "REJIM", { fontFamily: FONT, fontSize: "15px", fontStyle: "900", color: "#a8a2d8" }).setOrigin(0.5);
    const modeBtns: { id: TankMode; bg: Phaser.GameObjects.Rectangle; t: Phaser.GameObjects.Text }[] = [];
    TANK_MODES.forEach((m, i) => {
      const x = 320 + (i - 1) * 160;
      const bg = this.add.rectangle(x, 428, 150, 42, 0x1a1033, 0.95).setStrokeStyle(3, 0x5a33a8).setInteractive({ useHandCursor: true });
      const t = this.add.text(x, 428, m.name, { fontFamily: FONT, fontSize: "18px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
      bg.on("pointerup", () => pickMode(m.id));
      modeBtns.push({ id: m.id, bg, t });
    });
    const desc = this.add.text(320, 470, "", { fontFamily: FONT, fontSize: "17px", fontStyle: "700", color: "#e6e2ff", align: "center", wordWrap: { width: 470 } }).setOrigin(0.5, 0);
    const pickMap = (i: number) => {
      SetupScene.tankMap = i;
      mapBtns.forEach((b, k) => {
        b.bg.setFillStyle(k === i ? 0xffc93c : 0x1a1033, 0.95).setStrokeStyle(3, k === i ? 0xe0a95c : 0x5a33a8);
        b.t.setColor(k === i ? "#1a1033" : "#ffffff");
      });
      draw();
    };
    const pickMode = (id: TankMode) => {
      SetupScene.tankMode = id;
      modeBtns.forEach((b) => {
        const on = b.id === id;
        b.bg.setFillStyle(on ? 0xffc93c : 0x1a1033, 0.95).setStrokeStyle(3, on ? 0xe0a95c : 0x5a33a8);
        b.t.setColor(on ? "#1a1033" : "#ffffff");
      });
      desc.setText(TANK_MODES.find((m) => m.id === id)!.desc);
      draw();
    };
    pickMap(Math.min(SetupScene.tankMap, TANK_ZONES.length - 1));
    pickMode(SetupScene.tankMode);
    this.input.keyboard?.on("keydown-M", () => pickMap((SetupScene.tankMap + 1) % TANK_ZONES.length));
    this.input.keyboard?.on("keydown-R", () => pickMode(TANK_MODES[(TANK_MODES.findIndex((m) => m.id === SetupScene.tankMode) + 1) % TANK_MODES.length].id));
    this.add
      .text(320, 600, "Yurish: P1 WASD · P2 o'qlar · P3 IJKL · P4 Num 8456\nOtish: P1 Space · P2 Enter · P3 U · P4 Num 0\nTelefon: joystik, tank o'zi otadi", { fontFamily: FONT, fontSize: "14px", fontStyle: "700", color: "#a8a2d8", align: "center", lineSpacing: 6 })
      .setOrigin(0.5);
  }

  private tourPanel() {
    const d = this.draft!;
    const cup = d.cup ?? (d.mode === "manual" ? "champ" : "random");
    const g = this.add.image(320, 130, `ui-cup-${cup}`);
    g.setScale(150 / g.height);
    this.add.text(320, 230, CUP_NAMES[cup], { fontFamily: FONT, fontSize: "38px", fontStyle: "900", color: "#ffc93c" }).setOrigin(0.5);
    this.add.text(320, 270, `${d.size} ta o'yin`, { fontFamily: FONT, fontSize: "18px", fontStyle: "800", color: "#e6e2ff" }).setOrigin(0.5);
    const info = (s: string) => this.add.text(320, 330, s, { fontFamily: FONT, fontSize: "19px", fontStyle: "800", color: "#d8d4ff", align: "center", lineSpacing: 8, wordWrap: { width: 460 } }).setOrigin(0.5, 0);
    if (cup === "champ") {
      const per = Math.ceil(d.games.length / 2);
      d.games.forEach((id, i) => {
        const col = Math.floor(i / per), row = i % per;
        const x = 90 + col * 232, y = 312 + row * 56;
        this.add.image(x + 34, y + 22, `thumb-${id}`).setDisplaySize(68, 42);
        this.add.text(x + 76, y + 22, `${i + 1}. ${getMiniGame(id).title}`, { fontFamily: FONT, fontSize: "14px", fontStyle: "900", color: "#ffffff", wordWrap: { width: 150 } }).setOrigin(0, 0.5);
      });
    } else if (cup === "teams") info("Ko'k jamoa: P1 va P3\nQizil jamoa: P2 va P4\n\nJamoa a'zolarining ochkolari qo'shiladi. O'yinlar tasodifiy, bo'sh joylarni botlar egallaydi.");
    else if (cup === "tank") info("Faqat Tank Battle: har o'yinda boshqa xarita va rejim (Klassik, Nokaut, Bayroq).");
    else info("O'yinlar BOSHLASH bosilganda o'yinchilar soniga qarab tasodifiy tanlanadi.");
    if (this.maxPlayers() < 4) this.add.text(320, 640, `Tanlangan o'yinlarda ko'pi bilan ${this.maxPlayers()} kishi o'ynaydi`, { fontFamily: FONT, fontSize: "14px", fontStyle: "700", color: "#ffc93c" }).setOrigin(0.5);
  }

  private setBots(on: boolean) {
    this.bots = on;
    this.refresh();
  }

  /** yolg'iz o'yinchi doim botlar bilan */
  private withBots() {
    return this.bots || this.count < 2;
  }

  private setDifficulty(d: Difficulty) {
    this.difficulty = d;
    this.diffBtns.forEach((b) => {
      const on = b.id === d;
      const col = b.id === "easy" ? 0x22cc4d : b.id === "medium" ? 0xffc93c : 0xf04452;
      b.bg.setFillStyle(on ? col : 0x1a1033, 0.95).setStrokeStyle(3, on ? 0xe0a95c : 0x5a33a8);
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
      b.bg.setFillStyle(on ? 0xffc93c : 0x1a1033, 0.95).setStrokeStyle(4, on ? 0xe0a95c : 0x5a33a8);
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
      const bot = !active && this.withBots();
      s.body.setTexture(`${def.id}-body`).setOrigin(m.cx / m.w, m.cy / m.h).setScale(56 / m.r).setAlpha(active ? 1 : bot ? 0.25 : 0.06);
      s.hat?.destroy();
      s.hat = active ? attachHat(this, s.c, def.id, 112, s.body.x, s.body.y) : undefined;
      s.name.setText(active ? def.name : bot ? "BOT" : "BO'SH").setColor(active ? def.color : "#8f88c0");
      s.c.setScale(active ? 1 : 0.94);
    });
    const bots = this.withBots() ? 4 - this.count : 0;
    this.botNote.setText(bots > 0 ? `${bots} ta bot · qiyinlik: Q` : this.count < 4 ? "Faqat odamlar o'ynaydi" : "Hamma joy band");
    // yolg'iz o'yinchi botsiz o'ynay olmaydi
    this.botBtns.forEach((b) => {
      const sel = b.on === this.withBots();
      const locked = this.count < 2 && !b.on;
      b.bg.setFillStyle(sel ? (b.on ? 0x22cc4d : 0xf04452) : 0x1a1033, 0.95).setStrokeStyle(3, sel ? 0xe0a95c : 0x5a33a8).setAlpha(locked ? 0.35 : 1);
      b.t.setColor(sel ? "#1a1033" : "#ffffff").setAlpha(locked ? 0.5 : 1);
    });
    // botlar yo'q bo'lsa qiyinlik tanlash kerak emas
    this.diffBtns.forEach((b) => {
      b.bg.setAlpha(bots > 0 ? 1 : 0.3);
      b.t.setAlpha(bots > 0 ? 1 : 0.4);
    });
  }

  private start() {
    const humans = this.picks.slice(0, this.count).map((k) => CHARACTERS[k].id) as CharacterId[];
    if (this.draft) {
      const d = this.draft;
      const cup = d.cup ?? (d.mode === "manual" ? "champ" : "random");
      const games = cup === "champ" ? d.games : cup === "tank" ? Array<MiniGameId>(d.size).fill("tank-battle") : pickRandom(d.size, humans.length);
      // 2x2 da jamoalar to'liq bo'lishi kerak: bo'sh joylarga doim botlar
      const bots = cup === "teams" ? true : this.bots;
      const tour = newTour(games, d.size, d.mode, cup, cup === "teams" ? makeTeams(humans) : undefined);
      this.scene.start("TourIntro", { ...tourGameCfg(makeConfig(games[0], humans, this.difficulty, bots), tour), tour });
      return;
    }
    const key = SCENE_OF[this.gameId];
    if (key) this.scene.start(key, { ...makeConfig(this.gameId, humans, this.difficulty, this.bots), ...(this.gameId === "tank-battle" ? { map: SetupScene.tankMap, tankMode: SetupScene.tankMode } : {}) });
  }

  private back() {
    const humans = this.picks.slice(0, this.count).map((k) => CHARACTERS[k].id) as CharacterId[];
    if (this.draft) {
      if ((this.draft.cup ?? (this.draft.mode === "manual" ? "champ" : "random")) === "champ") this.scene.start("TourSetup", { size: this.draft.size, games: this.draft.games, humans, difficulty: this.difficulty, bots: this.bots });
      else this.scene.start("TourCup", { humans, difficulty: this.difficulty, bots: this.bots });
      return;
    }
    this.scene.start("Menu", makeConfig(this.gameId, humans, this.difficulty, this.bots));
  }
}
