import { cardArt, gamePlate } from "../ui/gamePlate";
import { attachHat, equippedVictory, lobbyPortrait } from "./cosmetics";
import * as Phaser from "phaser";
import { music, sfx } from "./sfx";
import { addCoins, coinsFor, roundCoins } from "./coins";
import { musicButton, muteButton } from "../ui/mute";
import { humanTag, playerNames } from "./names";
import type { CharacterDef, CharacterId } from "../config/characters";
import { RIG_METRICS } from "../config/rig.generated";
import { CONTROLS, SLOT_KEYS } from "../config/controls";
import { getMiniGame, type MiniGameId } from "../config/minigames";
import { button, FONT } from "../ui/button";
import type { InputState } from "./Runner";
import { RichLabel } from "./icons";
import { matchXp } from "./stats";
import { ctaButton, ghostButton, glassPanel, iconButton, sceneBackdrop } from "../ui/kit";
import { placeBadge, tourPlay, tourText } from "../ui/tourUi";
import { partyVibrate } from "../ui/haptics";
import { markHostUi, markNoSync, remoteInput } from "../online/session";

/** Har bir mini-o'yinga menyudan keladigan sozlama. */
export type Difficulty = "easy" | "medium" | "hard";

export interface MatchConfig {
  game: MiniGameId;
  /** botlar qiyinligi */
  difficulty: Difficulty;
  /** bitta qurilmadagi odamlar (1–4), har birining personaji; qolganlarini botlar to'ldiradi */
  humans: CharacterId[];
  /** yon ko'rinishli o'yinlar uchun qisqartmalar (humans dan hosil qilinadi) */
  mode: "solo" | "duo";
  p1: CharacterId;
  p2: CharacterId;
  /** turnir ichida bo'lsa: ketma-ketlik va ochkolar (core/tournament.ts) */
  tour?: import("./tournament").Tour;
  /** onlayn xonada: P1 — shu qurilma, P2..P4 tugmalari tarmoqdan keladi (online/session.ts) */
  online?: boolean;
  /** Tank Battle xaritasi (0 dala, 1 cho'l, 2 shahar); yo'q bo'lsa — tasodifiy */
  map?: number;
  /** Tank Battle rejimi; yo'q bo'lsa — klassik */
  tankMode?: import("../minigames/tank-battle/maps").TankMode;
  /** false — bo'sh joylar botlarga berilmaydi (faqat odamlar; kamida 2 kishi bo'lsa) */
  bots?: boolean;
}

export function makeConfig(game: MiniGameId, humans: CharacterId[], difficulty: Difficulty = "medium", bots = true): MatchConfig {
  const p2 = humans[1] ?? CHARACTER_IDS.find((c) => c !== humans[0])!;
  return { game, humans, difficulty, mode: humans.length > 1 ? "duo" : "solo", p1: humans[0], p2, bots };
}

/** Nechta bot qo'shiladi: botsiz rejimda 0 (yolg'iz o'yinchi bo'lsa baribir botlar bilan). */
export function botCount(cfg: Pick<MatchConfig, "humans" | "bots"> & Partial<Pick<MatchConfig, "game" | "tankMode">>, total = 4) {
  if (cfg.bots === false && cfg.humans.length >= 2) {
    // jamoaviy o'yinda 3 kishi bo'lsa 2 ga 1 bo'lib qolmasin: bitta bot qo'shiladi
    const team = ["air-hockey", "basketball", "mini-football"].includes(cfg.game ?? "") || (cfg.game === "tank-battle" && cfg.tankMode === "ctf");
    return team && cfg.humans.length % 2 === 1 ? 1 : 0;
  }
  return Math.max(0, total - cfg.humans.length);
}

/** Bot mahorati (0..1): qiyinlik va bot tartib raqamiga qarab. */
const SKILL: Record<Difficulty, number[]> = {
  easy: [0.24, 0.18, 0.12],
  medium: [0.58, 0.5, 0.42],
  hard: [0.92, 0.86, 0.8],
};
export const botSkill = (cfg: Pick<MatchConfig, "difficulty">, i: number) => SKILL[cfg.difficulty ?? "medium"][i % 3];

const CHARACTER_IDS: CharacterId[] = ["bolt", "ray", "blaze", "mint"];

/** Mini-o'yin id → Phaser sahna kaliti */
export const SCENE_OF: Partial<Record<MiniGameId, string>> = {
  "crazy-run": "CrazyRun",
  "bounce-arena": "BounceArena",
  "chicken-catch": "ChickenCatch",
  "tank-battle": "TankBattle",
  "color-rush": "ColorRush",
  "sumo-push": "SumoPush",
  "bomb-tag": "BombTag",
  "micro-rally": "MicroRally",
  "mini-football": "MiniFootball",
  "floor-fall": "FloorFall",
  "meteor-rain": "MeteorRain",
  "laser-trap": "LaserTrap",
  "gold-rush": "GoldRush",
  "hot-floor": "HotFloor",
  "zombie-chase": "ZombieChase",
  "air-hockey": "AirHockey",
  "treasure-hunt": "TreasureHunt",
  "shrinking-arena": "ShrinkingArena",
  "falling-blocks": "FallingBlocks",
  "pirate-island": "PirateIsland",
  "fishing": "Fishing",
  "balloon-pop": "BalloonPop",
  "whack-a-mole": "WhackAMole",
  "rocket-rush": "RocketRush",
  "basketball": "Basketball",
  "speed-tap": "SpeedTap",
  "magnets": "Magnets",
  "color-claim": "ColorClaim",
  "snake-arena": "SnakeArena",
  "lava-rise": "LavaRise",
  "snow-brawl": "SnowBrawl",
};

/** Joystikdan keladigan holat: tugmalar va analog yo'nalish (-1..1). */
export interface TouchState extends InputState {
  ax: number;
  ay: number;
  active: boolean;
  /** telefondagi harakat tugmasi bosilgan */
  btn: boolean;
}

/** Telefonda alohida harakat tugmasi kerak bo'lgan o'yinlar (aks holda joystik to'liq tortilsa harakat bo'lardi) */
export const TOUCH_ACTION_GAMES = new Set<string>(["sumo-push", "pirate-island", "speed-tap", "magnets"]);

/** Tepadan ko'rinishli o'yinlar uchun kirish: yo'nalish vektori va harakat tugmasi. */
export interface VecInput {
  x: number;
  y: number;
  action: boolean;
  /** sensorli boshqaruv (avtomatik o'q uzish va h.k. uchun) */
  touch: boolean;
  /** telefonda alohida harakat tugmasi bor: avtomatik harakat o'chadi */
  btn?: boolean;
}

/** Joystiklarning uyi va zonasi: odamlar soniga qarab burchaklarga taqsimlanadi. */
const LAYOUT: Record<number, { home: { x: number; y: number }; zone: (x: number, y: number) => boolean }[]> = {
  1: [{ home: { x: 170, y: 560 }, zone: () => true }],
  2: [
    { home: { x: 170, y: 560 }, zone: (x) => x < 640 },
    { home: { x: 1110, y: 560 }, zone: (x) => x >= 640 },
  ],
  4: [
    { home: { x: 150, y: 590 }, zone: (x, y) => x < 640 && y >= 380 },
    { home: { x: 1130, y: 590 }, zone: (x, y) => x >= 640 && y >= 380 },
    { home: { x: 150, y: 200 }, zone: (x, y) => x < 640 && y < 380 },
    { home: { x: 1130, y: 200 }, zone: (x, y) => x >= 640 && y < 380 },
  ],
};

/** Klaviatura va sensor kirishi: barcha mini-o'yinlar bir xil qoidada o'qiydi. */
export class HumanInput {
  private keys: Record<string, Phaser.Input.Keyboard.Key>;
  private readonly touch: TouchState[] = [0, 1, 2, 3].map(() => ({ left: false, right: false, jump: false, ax: 0, ay: 0, active: false, btn: false }));
  readonly isTouch: boolean;
  /** P1 uchun harakat tugmasi chiqarilgan */
  private hasBtn = false;

  constructor(
    scene: Phaser.Scene,
    private cfg: MatchConfig,
    onEsc: () => void,
    defs: CharacterDef[],
  ) {
    const kb = scene.input.keyboard!;
    const names = new Set<string>(["ESC", "P"]);
    for (const k of SLOT_KEYS) for (const list of Object.values(CONTROLS[k]) as string[][]) list.forEach((n) => names.add(n));
    this.keys = kb.addKeys([...names].join(",")) as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on("keydown-ESC", onEsc);
    kb.on("keydown-P", onEsc);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
    this.isTouch = scene.sys.game.device.input.touch;
    if (this.isTouch) {
      scene.input.addPointer(4);
      const n = defs.length;
      const own = cfg.online ? defs.slice(0, 1) : defs;
      const single = cfg.online || n === 1;
      const layout = single ? LAYOUT[1] : n === 2 ? LAYOUT[2] : LAYOUT[4];
      // bitta o'yinchi telefonda: o'ng pastda alohida harakat tugmasi
      const btn = single && TOUCH_ACTION_GAMES.has(cfg.game) ? { x: 1140, y: 590, r: 66 } : null;
      own.forEach((d, i) => {
        const zone = btn && i === 0 ? (x: number, y: number) => layout[i].zone(x, y) && Math.hypot(x - btn.x, y - btn.y) > btn.r + 30 : layout[i].zone;
        const j = new Joystick(scene, this.touch[i], d, layout[i].home, zone);
        if (cfg.online) j.objects().forEach((o) => markNoSync(o));
      });
      if (btn) {
        this.hasBtn = true;
        const t = this.touch[0];
        const g = scene.add.container(btn.x, btn.y).setScrollFactor(0, 0, true).setDepth(120);
        const ring = scene.add.circle(0, 0, btn.r, defs[0].tint, 0.35).setStrokeStyle(6, 0xffffff, 0.9);
        const ic = scene.add.graphics();
        ic.fillStyle(0xffffff, 0.95);
        // portlash ikonka: itarish / otish
        const pts: Phaser.Geom.Point[] = [];
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          const rr = k % 2 ? 12 : 28;
          pts.push(new Phaser.Geom.Point(Math.cos(a) * rr, Math.sin(a) * rr));
        }
        ic.fillPoints(pts, true);
        g.add([ring, ic]);
        g.setAlpha(0.75);
        let pid: number | null = null;
        const down = (p: Phaser.Input.Pointer) => {
          if (scene.data?.get("uiOpen") || pid !== null || Math.hypot(p.x - btn.x, p.y - btn.y) > btn.r + 24) return;
          pid = p.id;
          t.btn = true;
          g.setScale(0.9).setAlpha(1);
        };
        const up = (p: Phaser.Input.Pointer) => {
          if (p.id !== pid) return;
          pid = null;
          t.btn = false;
          g.setScale(1).setAlpha(0.75);
        };
        scene.input.on("pointerdown", down);
        scene.input.on("pointerup", up);
        scene.input.on("pointerupoutside", up);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
          scene.input.off("pointerdown", down);
          scene.input.off("pointerup", up);
          scene.input.off("pointerupoutside", up);
        });
        if (cfg.online) markNoSync(g);
      }
    }
  }

  private down(list: string[]) {
    return list.some((k) => this.keys[k]?.isDown);
  }

  /** Yon ko'rinish: chap/o'ng/sakrash. slot 1..4 */
  read(slot: number): InputState {
    if (this.cfg.online && slot > 1) {
      const r = remoteInput[slot];
      return { left: !!r && r.x < -0.28, right: !!r && r.x > 0.28, jump: !!r && r.j };
    }
    const c = CONTROLS[SLOT_KEYS[slot - 1]];
    const t = this.touch[slot - 1];
    let left = this.down(c.left) || t.left;
    let right = this.down(c.right) || t.right;
    let jump = this.down(c.jump) || t.jump;
    if (slot === 1 && (this.cfg.mode === "solo" || this.cfg.online)) {
      // yakka rejimda o'qlar ham ishlaydi
      const c2 = CONTROLS.p2;
      left ||= this.down(c2.left);
      right ||= this.down(c2.right);
      jump ||= this.down(c2.jump);
    }
    return { left, right, jump };
  }

  /** Tepadan ko'rinish: normallashtirilgan yo'nalish. slot 1..4 */
  vec(slot: number): VecInput {
    if (this.cfg.online && slot > 1) {
      const r = remoteInput[slot];
      return r ? { x: r.x, y: r.y, action: r.a, touch: r.t } : { x: 0, y: 0, action: false, touch: false };
    }
    const c = CONTROLS[SLOT_KEYS[slot - 1]];
    const t = this.touch[slot - 1];
    const solo = slot === 1 && (this.cfg.humans.length === 1 || !!this.cfg.online);
    const any = (k: keyof typeof c) => this.down(c[k]) || (solo && this.down(CONTROLS.p2[k]));
    let x = (any("right") ? 1 : 0) - (any("left") ? 1 : 0);
    let y = (any("down") ? 1 : 0) - (any("up") ? 1 : 0);
    if (t.active) {
      x = t.ax;
      y = t.ay;
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y, action: any("action") || t.btn, touch: this.isTouch, btn: slot === 1 && this.hasBtn };
  }
}

/**
 * Telefon joystigi: barmoq qo'yilgan joyda paydo bo'ladi. Chap/o'ng — yurish, yuqoriga tortish — sakrash;
 * tepadan ko'rinishli o'yinlarda analog yo'nalish. Rangi va tutqichdagi yuz o'yinchining personajiniki.
 */
class Joystick {
  private readonly R = 76;
  private base: Phaser.GameObjects.Container;
  private knob: Phaser.GameObjects.Container;
  private up: Phaser.GameObjects.Graphics;
  private id: number | null = null;
  private center: { x: number; y: number };

  constructor(
    private scene: Phaser.Scene,
    private out: TouchState,
    def: CharacterDef,
    private home: { x: number; y: number },
    private zone: (x: number, y: number) => boolean,
  ) {
    this.center = { ...home };
    const tint = def.tint;
    const R = this.R;

    const ring = scene.add.circle(0, 0, R, 0x0b0620, 0.4).setStrokeStyle(6, tint, 0.95);
    const inner = scene.add.circle(0, 0, R - 20, tint, 0.14);
    const marks = scene.add.graphics();
    marks.fillStyle(0xffffff, 0.6);
    marks.fillTriangle(-R + 12, 0, -R + 26, -9, -R + 26, 9);
    marks.fillTriangle(R - 12, 0, R - 26, -9, R - 26, 9);
    marks.fillTriangle(0, R - 12, -9, R - 26, 9, R - 26);
    this.up = scene.add.graphics();
    this.up.fillStyle(0xffffff, 0.85).fillTriangle(0, -R + 8, -11, -R + 24, 11, -R + 24);
    this.base = scene.add.container(home.x, home.y, [ring, inner, marks, this.up]);

    const shadow = scene.add.circle(0, 6, 40, 0x000000, 0.3);
    const ball = scene.add.circle(0, 0, 40, tint).setStrokeStyle(5, 0xffffff);
    const m = RIG_METRICS[def.id].body;
    const face = scene.add.image(0, 2, `${def.id}-body`).setOrigin(m.cx / m.w, m.cy / m.h).setScale(28 / m.r);
    const shine = scene.add.circle(-13, -15, 11, 0xffffff, 0.35);
    this.knob = scene.add.container(home.x, home.y, [shadow, ball, face, shine]);

    for (const o of [this.base, this.knob]) o.setScrollFactor(0, 0, true).setDepth(120);
    this.idle();

    scene.input.on("pointerdown", this.onDown, this);
    scene.input.on("pointermove", this.onMove, this);
    scene.input.on("pointerup", this.onUp, this);
    scene.input.on("pointerupoutside", this.onUp, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off("pointerdown", this.onDown, this);
      scene.input.off("pointermove", this.onMove, this);
      scene.input.off("pointerup", this.onUp, this);
      scene.input.off("pointerupoutside", this.onUp, this);
    });
  }

  objects() {
    return [this.base, this.knob];
  }

  private onDown(p: Phaser.Input.Pointer) {
    if (this.scene.data?.get("uiOpen") || this.id !== null || p.y < 80 || !this.zone(p.x, p.y)) return;
    this.id = p.id;
    const R = this.R;
    this.center = { x: Phaser.Math.Clamp(p.x, R + 10, 1270 - R), y: Phaser.Math.Clamp(p.y, R + 70, 710 - R) };
    this.base.setPosition(this.center.x, this.center.y).setAlpha(1);
    this.knob.setPosition(this.center.x, this.center.y).setAlpha(1);
    this.out.active = true;
    this.onMove(p);
  }

  private onMove(p: Phaser.Input.Pointer) {
    if (p.id !== this.id) return;
    const dx = p.x - this.center.x, dy = p.y - this.center.y;
    const len = Math.hypot(dx, dy);
    const k = len > this.R ? this.R / len : 1;
    this.knob.setPosition(this.center.x + dx * k, this.center.y + dy * k);
    const nx = (dx * k) / this.R, ny = (dy * k) / this.R;
    // o'lik zona: kichik qimirlash hisobga olinmaydi
    const dead = Math.hypot(nx, ny) < 0.18;
    this.out.ax = dead ? 0 : nx;
    this.out.ay = dead ? 0 : ny;
    this.out.left = nx < -0.28;
    this.out.right = nx > 0.28;
    this.out.jump = ny < -0.5;
    this.up.setAlpha(this.out.jump ? 1 : 0.6);
  }

  private onUp(p: Phaser.Input.Pointer) {
    if (p.id !== this.id) return;
    this.id = null;
    this.out.left = this.out.right = this.out.jump = false;
    this.out.ax = this.out.ay = 0;
    this.out.active = false;
    this.idle();
  }

  private idle() {
    this.center = { ...this.home };
    this.base.setPosition(this.home.x, this.home.y).setAlpha(0.55);
    this.knob.setPosition(this.home.x, this.home.y).setAlpha(0.7);
    this.up.setAlpha(0.6);
  }
}

/** Pauza tugmasi (yuqorida). Telefon va sichqoncha uchun. */
export function pauseButton(scene: Phaser.Scene, x: number, y: number, onClick: () => void) {
  const bg = scene.add.circle(0, 0, 24, 0x1a1033, 0.9).setStrokeStyle(3, 0x9b5cff);
  const bars = scene.add.graphics();
  bars.fillStyle(0xffffff).fillRoundedRect(-9, -10, 6, 20, 2).fillRoundedRect(3, -10, 6, 20, 2);
  const c = scene.add.container(x, y, [bg, bars]).setDepth(150);
  // onlaynda pauzani faqat xona egasi qiladi — mehmonlar ekranida bu tugma ko'rinmaydi
  markNoSync(c);
  pinToScreen(c);
  bg.setInteractive({ useHandCursor: true }).on("pointerup", onClick);
  return c;
}

/** Pauza oynasi: davom etish, qayta boshlash, menyu. */
export function showPause(scene: Phaser.Scene, h: { resume: () => void; restart: () => void; menu: () => void }) {
  const ov = scene.add.container(0, 0).setDepth(320);
  markHostUi(ov);
  ov.add(scene.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.65).setOrigin(0).setInteractive());
  ov.add(gamePlate(scene, 640, 350, 460, 420, 0x21314f, 0x6484b3));
  ov.add(scene.add.text(640, 200, "PAUZA", { fontFamily: FONT, fontSize: "52px", fontStyle: "900", color: "#ffffff", stroke: "#3d2280", strokeThickness: 8 }).setOrigin(0.5));
  ov.add(button(scene, 640, 300, "DAVOM ETISH", h.resume, { w: 320, hint: "Esc / P" }));
  ov.add(button(scene, 640, 390, "QAYTA BOSHLASH", h.restart, { w: 320, color: 0x1769ff }));
  ov.add(button(scene, 640, 480, "MENYU", h.menu, { w: 320, color: 0x5a33a8 }));
  ov.add(muteButton(scene, 830, 186));
  ov.add(musicButton(scene, 450, 186));
  pinToScreen(ov);
  return ov;
}

/** 3-2-1 START! Tugagach `onGo` chaqiriladi. */
/**
 * Sahna qayta ishga tushganda (Qayta, Menyu → yana shu o'yin) Phaser soati pauza holatida qolib ketardi:
 * shunda "3" qotib turardi. Har o'yin boshida soat, animatsiya va fizika oddiy holatga qaytariladi.
 */
export function resetClock(scene: Phaser.Scene) {
  scene.time.paused = false;
  scene.time.timeScale = 1;
  scene.tweens.timeScale = 1;
  scene.tweens.resumeAll();
  scene.anims.globalTimeScale = 1;
  const w = (scene as Phaser.Scene & { physics?: Phaser.Physics.Arcade.ArcadePhysics }).physics?.world;
  if (w) {
    w.timeScale = 1;
    w.resume();
  }
}

export function countdown(scene: Phaser.Scene, onGo: () => void) {
  resetClock(scene);
  music.forGame(scene.scene.key);
  music.duck(false);
  const t = scene.add
    .text(640, 300, "3", { fontFamily: FONT, fontSize: "140px", fontStyle: "900", color: "#ffc93c", stroke: "#1a1033", strokeThickness: 14 })
    .setOrigin(0.5)
    .setScrollFactor(0)
    .setDepth(200);
  ["3", "2", "1", "START!"].forEach((s, i) =>
    scene.time.delayedCall(i * 700, () => {
      t.setText(s).setScale(1.4).setAlpha(1);
      if (s === "START!") sfx.go();
      else sfx.tick();
      scene.tweens.add({ targets: t, scale: 1, duration: 300, ease: "Back.out" });
      if (s === "START!") {
        onGo();
        scene.tweens.add({ targets: t, alpha: 0, delay: 500, duration: 300, onComplete: () => t.destroy() });
      }
    }),
  );
}

export interface ResultRow {
  def: CharacterDef;
  human: number;
  detail: string;
  /** teng o'rin (jamoa o'yinlari): bir jamoadagilar bir xil o'rinda */
  place?: number;
  /** turnir ochkosi (jamoa o'yinlarida: g'oliblarga teng, yutqazganlarga 0) */
  pts?: number;
}

export const rowPlace = (r: ResultRow, i: number) => r.place ?? i + 1;

/**
 * Jamoa o'yini natijasi (futbol, basketbol, xokkey): g'olib jamoa a'zolari 1-o'rin va 4 ochko,
 * yutqazgan jamoa 2-o'rin va 0 ochko; durangda hammaga 2 ochko.
 */
export function teamRows<T>(players: T[], teamOf: (p: T) => 0 | 1, score: [number, number], row: (p: T) => Omit<ResultRow, "place" | "pts">, extra?: (a: T, b: T) => number): ResultRow[] {
  const win = score[0] === score[1] ? -1 : score[0] > score[1] ? 0 : 1;
  const sorted = [...players].sort((a, b) => (teamOf(a) === win ? -1 : 0) - (teamOf(b) === win ? -1 : 0) || (extra ? extra(a, b) : 0));
  return sorted.map((p) => {
    const won = win === -1 || teamOf(p) === win;
    return { ...row(p), place: won ? 1 : 2, pts: win === -1 ? 1 : won ? 3 : 0 };
  });
}

/** Natija sarlavhasi: g'olib(lar) ismi, durang */
export function winnerTitle(rows: ResultRow[], mode: MatchConfig["mode"]) {
  const tops = rows.filter((r, i) => rowPlace(r, i) === 1);
  if (tops.length === rows.length && rows.length > 1 && rows[0].place !== undefined) return "DURANG";
  const nm = (r: ResultRow) => (r.human ? humanTag(r.human) : r.def.name);
  if (tops.length > 1) return `${tops.map(nm).join(" VA ")} YUTDI`;
  const w = rows[0];
  return w.human ? (mode === "duo" ? `${humanTag(w.human)} G'OLIB!` : playerNames.length ? `${humanTag(w.human)} YUTDI` : "G'ALABA!") : `${w.def.name} YUTDI`;
}

/** Natija oynasi va mavjud raund mukofotlari. */
export function showResults(scene: Phaser.Scene, rows: ResultRow[], cfg: MatchConfig, onRetry: () => void, onMenu: () => void) {
  music.duck(true);
  const canvas = scene.game.canvas;
  canvas.dataset.partyResult = "";
  const ov = scene.add.container(0, 0).setName("match-result").setDepth(300);
  markHostUi(ov);
  ov.add([
    sceneBackdrop(scene, "dark"),
    scene.add.rectangle(0, 0, 1280, 720, 0, .001).setOrigin(0).setInteractive(),
    cardArt(scene, 52, 40, `thumb-${cfg.game}`, 64, 42),
    tourText(scene, 97, 40, getMiniGame(cfg.game).title, 17, "#ffffff", "700", 0),
  ]);

  const primary = rows.findIndex((row) => row.human === 1);
  if (primary >= 0) {
    const won = rowPlace(rows[primary], primary) === 1;
    (won ? sfx.win : sfx.lose)();
    partyVibrate(won ? 50 : 25);
  }
  const winners = rows.filter((r, i) => rowPlace(r, i) === 1);
  const draw = winners.length === rows.length && rows.length > 1;
  ov.add(tourText(scene, 640, 64, draw ? "DURANG" : "G‘OLIB!", 67, "#ffd23f", "italic 900"));
  const participants = rows.map((row, i) => {
    const place = rowPlace(row, i);
    return {
      row, place,
      coins: !cfg.online && row.human ? coinsFor(cfg.game, place, rows.length) : 0,
      xp: i === primary ? matchXp(place === 1, !!cfg.online) : 0,
    };
  });
  const coins = roundCoins(cfg.game, rows.length, rows.flatMap((r, i) => r.human ? [rowPlace(r, i)] : []), { online: cfg.online, tour: !!cfg.tour });
  if (coins > 0) addCoins(coins);

  const champions = participants.filter(({ place }) => place === 1);
  const spaced = champions.length > 1;
  champions.forEach((entry, i) => {
    const x = 640 + (i - (champions.length - 1) / 2) * (champions.length > 2 ? 290 : 355);
    const hero = lobbyPortrait(scene, x, 270, entry.row.def.id, spaced ? 218 : 280);
    ov.add(hero);
    if (!draw) {
      const crown = scene.add.image(x, spaced ? 177 : 151, "shop-hat_crown").setDisplaySize(spaced ? 73 : 94, spaced ? 73 : 94);
      ov.add(crown);
    }
    if (entry.row.human) {
      const effect = scene.add.container();
      hero.add(effect);
      equippedVictory(scene, effect, entry.row.def.id, 81);
    }
    ov.add(resultLine(scene, x, 450, champions.length > 2 ? 276 : 305, 58, entry, false));
  });

  const others = participants.filter(({ place }) => place !== 1);
  others.forEach((entry, i) => {
    const x = 640 + (i - (others.length - 1) / 2) * 418;
    ov.add(resultLine(scene, x, 542, 403, 80, entry, true));
  });

  let leaving = false;
  const leave = (action: () => void) => () => {
    if (leaving) return;
    leaving = true;
    action();
  };
  const again = leave(onRetry);
  const home = leave(cfg.online ? onMenu : () => scene.scene.start("Title", cfg));
  ov.add(iconButton(scene, cfg.online ? 520 : 436, 660, (g, color) => {
    g.lineStyle(2.5, color).beginPath().moveTo(-9, -1).lineTo(0, -9).lineTo(9, -1)
      .lineTo(9, 8).lineTo(3, 8).lineTo(3, 2).lineTo(-3, 2).lineTo(-3, 8).lineTo(-9, 8).closePath().strokePath();
  }, home).setName("result-home"));
  if (!cfg.online) ov.add(ghostButton(scene, 579, 660, 190, 64, "Boshqa o‘yin", leave(onMenu)).setName("result-games"));
  ov.add(ctaButton(scene, cfg.online ? 680 : 784, 660, 184, 64, "Yana", again, { icon: tourPlay, iconX: -44 }).setName("result-retry"));
  pinToScreen(ov);
  scene.data.set("uiOpen", true);
  const keyboard = scene.input.keyboard;
  keyboard?.once("keydown-ENTER", again);
  ov.once("destroy", () => {
    keyboard?.off("keydown-ENTER", again);
    delete canvas.dataset.partyResult;
  });
}

function resultLine(
  scene: Phaser.Scene, x: number, y: number, width: number, height: number,
  { row, place, coins, xp }: { row: ResultRow; place: number; coins: number; xp: number }, smallPortrait: boolean,
) {
  const left = -width / 2;
  const slot = row.human ? humanTag(row.human) : "";
  const name = !slot || slot === `P${row.human}` ? row.def.name : slot;
  const line = scene.add.container(x, y, [
    glassPanel(scene, 0, 0, width, height, 21),
    placeBadge(scene, left + 29, 0, place, 19),
  ]);
  if (smallPortrait) line.add(lobbyPortrait(scene, left + 86, 0, row.def.id, 53));
  const nameX = left + (smallPortrait ? 122 : 59);
  const label = tourText(scene, nameX, smallPortrait && row.detail ? -11 : 0, name, smallPortrait ? 17 : 23, "#ffffff", "italic 900", 0);
  const available = smallPortrait ? 179 : width - 60 - (coins ? 70 : 12) - (xp ? 60 : 0);
  label.setScale(Math.min(1, available / label.width));
  line.add(label);
  if (smallPortrait && row.detail) line.add(new RichLabel(scene, nameX, 13, { size: 13, weight: "700" }).setColor("#d8d4ff").setText(row.detail));
  if (xp) line.add(tourText(scene, width / 2 - 16, smallPortrait && coins ? 13 : 0, `+${xp} XP`, 13, "#c6bafd", "700", 1));
  if (coins) {
    const edge = width / 2 - (xp && !smallPortrait ? 84 : 16);
    const reward = tourText(scene, edge, smallPortrait && xp ? -12 : 0, `+${coins}`, 16, "#ffdc62", "800", 1);
    line.add([scene.add.image(edge - reward.width - 15, reward.y, "a-coin").setDisplaySize(22, 22), reward]);
  }
  return line;
}

/** Personaj boshi (dumaloq tana rasmi) */
export function headIcon(scene: Phaser.Scene, x: number, y: number, id: CharacterId, r: number) {
  const m = RIG_METRICS[id].body;
  const face = scene.add.image(0, 0, `${id}-body`).setOrigin(m.cx / m.w, m.cy / m.h).setScale(r / m.r);
  const head = scene.add.container(x, y, [face]);
  attachHat(scene, head, id, r * 2);
  return head;
}

/** Dumaloq ikonkali tugma: uy (menyu) yoki aylanma o'q (qayta) */
export function roundButton(scene: Phaser.Scene, x: number, y: number, r: number, color: number, icon: "home" | "retry", onClick: () => void, hint: string) {
  const c = scene.add.container(x, y);
  const dark = Phaser.Display.Color.ValueToColor(color).darken(30).color;
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.35).fillCircle(0, 8, r);
  g.fillStyle(dark).fillCircle(0, 5, r);
  g.fillStyle(color).fillCircle(0, 0, r);
  g.fillStyle(0xffffff, 0.2).fillEllipse(0, -r * 0.45, r * 1.3, r * 0.6);
  g.lineStyle(5, 0x1a1033).strokeCircle(0, 2, r + 2);
  const ic = scene.add.graphics();
  if (icon === "home") {
    ic.fillStyle(0xffffff).fillTriangle(-30, -2, 0, -30, 30, -2).fillRect(-21, -4, 42, 32);
    ic.fillStyle(color).fillRect(-7, 10, 14, 18);
  } else {
    ic.lineStyle(9, 0xffffff).beginPath().arc(0, 0, 24, -Math.PI * 0.15, Math.PI * 1.45).strokePath();
    ic.fillStyle(0xffffff).fillTriangle(16, -30, 34, -6, 8, -4);
  }
  const k = scene.add.text(0, r + 20, hint, { fontFamily: FONT, fontSize: "13px", fontStyle: "800", color: "#ffffff" }).setOrigin(0.5).setAlpha(0.6);
  const hit = scene.add.circle(0, 0, r).setInteractive({ useHandCursor: true });
  c.add([g, ic, k, hit]);
  hit.on("pointerover", () => c.setScale(1.07)).on("pointerout", () => c.setScale(1));
  hit.on("pointerup", () => {
    sfx.click();
    onClick();
  });
  return c;
}

/**
 * Kamera surilgan sahnada (Crazy Run) bosiladigan UI ham ekranga qotishi kerak:
 * Phaser ichki konteyner bolalarining scrollFactor'ini hit-test uchun alohida hisoblaydi.
 */
export function pinToScreen(obj: Phaser.GameObjects.GameObject) {
  const o = obj as Phaser.GameObjects.GameObject & { setScrollFactor?: (x: number, y?: number) => unknown; list?: Phaser.GameObjects.GameObject[] };
  o.setScrollFactor?.(0, 0);
  o.list?.forEach(pinToScreen);
}
