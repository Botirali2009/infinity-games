import * as Phaser from "phaser";
import { humanTag } from "../../core/names";
import { botSkill } from "../../core/match";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { FONT } from "../../ui/button";

/**
 * TANK BATTLE (tepadan): 4 tank, 4 tadan jon. G'isht va qutilar buziladi, po'lat buzilmaydi.
 * Qutilardan bonus tushadi: qalqon, tezlik, uchtalik o'q, jon. Oxirgi qolgan tank yutadi (yoki 90 soniya).
 * Sensorli boshqaruvda tank o'zi otadi; klaviaturada Space / Enter / U / Num0.
 */

const CELL = 64;
const COLS = 20;
const ROWS = 11;
const OY = 8; // 720 - 11*64 = 16 → yuqori va pastda 8px
const ROUND_MS = 90_000;
const LIVES = 4;
const TANK_R = 24;
const COLOR_OF: Record<string, string> = { bolt: "blue", ray: "red", blaze: "yellow", mint: "green" };

// S po'lat, B g'isht, C quti, G buta (yashirinish), 1-4 boshlanish joylari
/** Uchta zona: Dala (asl), Cho'l (ochiq, butalar ko'p), Shahar (tor ko'chalar, g'isht va po'lat ko'p) */
export interface TankZone {
  name: string;
  tile: string;
  /** devor/quti/buta rasmlari: S po'lat, B g'isht, C quti, G buta */
  tex: { S: string; B: string; C: string; G: string };
  map: string[];
}
const MAP = [
  "SSSSSSSSSSSSSSSSSSSS",
  "S3.......CC.......4S",
  "S.SS.BB......BB.SS.S",
  "S.S...C..GG..C...S.S",
  "S...BB...SS...BB...S",
  "S.C..G..CSSC..G..C.S",
  "S...BB...SS...BB...S",
  "S.S...C..GG..C...S.S",
  "S.SS.BB......BB.SS.S",
  "S1.......CC.......2S",
  "SSSSSSSSSSSSSSSSSSSS",
];
export const TANK_ZONES: TankZone[] = [
  { name: "DALA", tile: "td-tile-dirt", tex: { S: "td-tank-steel", B: "td-tank-brick", C: "td-tank-crate", G: "td-tank-bush" }, map: MAP },
  {
    name: "CHO'L",
    tile: "td-tile-sand",
    tex: { S: "tz-desert-steel", B: "tz-desert-brick", C: "tz-desert-crate", G: "tz-desert-bush" },
    map: [
      "SSSSSSSSSSSSSSSSSSSS",
      "S3....G.......G...4S",
      "S..C.....GGG.....C.S",
      "S.GG..C.......C..G.S",
      "S.....BB..C..BB....S",
      "S.C.G....GSG....G.CS",
      "S.....BB..C..BB....S",
      "S.GG..C.......C..G.S",
      "S..C.....GGG.....C.S",
      "S1....G.......G...2S",
      "SSSSSSSSSSSSSSSSSSSS",
    ],
  },
  {
    name: "SHAHAR",
    tile: "td-tile-concrete",
    tex: { S: "tz-city-steel", B: "tz-city-brick", C: "tz-city-crate", G: "tz-city-bush" },
    map: [
      "SSSSSSSSSSSSSSSSSSSS",
      "S3..B.S......S.B..4S",
      "S.BB..S.BBBB.S..BB.S",
      "S.B....G....G.C..B.S",
      "S...SSBB.SS.BBSS...S",
      "S.C......SS......C.S",
      "S...SSBB.SS.BBSS...S",
      "S.B..C.G....G....B.S",
      "S.BB..S.BBBB.S..BB.S",
      "S1..B.S......S.B..2S",
      "SSSSSSSSSSSSSSSSSSSS",
    ],
  },
];

// boshlanish raqami → o'yinchi joyi (P1 pastki chap, P2 pastki o'ng, P3 yuqori chap, P4 yuqori o'ng)
const SPAWN_SEAT: Record<string, number> = { "1": 0, "2": 1, "3": 2, "4": 3 };

type PowerKind = "shield" | "speed" | "triple" | "heart";

interface Wall {
  img: Phaser.GameObjects.Image;
  rect: Phaser.GameObjects.Rectangle;
  kind: "S" | "B" | "C";
  hp: number;
  col: number;
  row: number;
}

interface Tank {
  seat: Seat;
  zone: Phaser.GameObjects.Zone;
  body: Phaser.Physics.Arcade.Body;
  hull: Phaser.GameObjects.Image;
  turret: Phaser.GameObjects.Image;
  shieldFx: Phaser.GameObjects.Arc;
  label: Phaser.GameObjects.Text;
  angle: number;
  spawn: { x: number; y: number };
  lives: number;
  kills: number;
  alive: boolean;
  outAt: number;
  invulnUntil: number;
  nextShot: number;
  shield: number;
  speedUntil: number;
  tripleUntil: number;
  hud: { name: Phaser.GameObjects.Text; hearts: Phaser.GameObjects.Image[]; kills: Phaser.GameObjects.Text; out: Phaser.GameObjects.Image };
  bot?: { next: number; path: { x: number; y: number }[]; goal: Tank | null; skill: number; dir: { x: number; y: number } };
}

export class TankBattleScene extends MatchScene {
  private walls: Wall[] = [];
  private grid: (Wall | null)[][] = [];
  private wallGroup!: Phaser.Physics.Arcade.StaticGroup;
  private tanks: Tank[] = [];
  private shells!: Phaser.Physics.Arcade.Group;
  private powers: { img: Phaser.GameObjects.Image; kind: PowerKind; x: number; y: number }[] = [];
  private timer!: Phaser.GameObjects.Text;

  private tz: TankZone = TANK_ZONES[0];

  constructor() {
    super("TankBattle");
  }

  create() {
    // xarita: Setup'da tanlangan, turnir va onlaynda tasodifiy
    const m = this.cfg.map;
    this.tz = TANK_ZONES[m !== undefined && m >= 0 && m < TANK_ZONES.length ? m : Math.floor(Math.random() * TANK_ZONES.length)];
    this.walls = [];
    this.tanks = [];
    this.powers = [];
    this.grid = Array.from({ length: ROWS }, () => Array<Wall | null>(COLS).fill(null));
    this.physics.world.setBounds(0, 0, 1280, 720);

    const floor = this.add.tileSprite(0, 0, 1280, 720, this.tz.tile).setOrigin(0).setTileScale(0.5).setDepth(-10);
    // shahar polini xiraroq qilamiz: devorlar ajralib tursin
    if (this.tz.name === "SHAHAR") floor.setTint(0x8f8f9c);
    this.wallGroup = this.physics.add.staticGroup();
    this.shells = this.physics.add.group({ allowGravity: false });

    const spawns: Record<number, { x: number; y: number }> = {};
    this.tz.map.forEach((line, r) =>
      [...line].forEach((ch, c) => {
        const x = c * CELL + CELL / 2, y = OY + r * CELL + CELL / 2;
        if (ch === "S" || ch === "B" || ch === "C") this.addWall(ch, c, r, x, y);
        else if (ch === "G") {
          const b = this.add.image(x, y, this.tz.tex.G).setDepth(30);
          b.setScale((CELL * 1.25) / b.width);
        } else if (SPAWN_SEAT[ch] !== undefined) spawns[SPAWN_SEAT[ch]] = { x, y };
      }),
    );

    this.seats(4).forEach((seat) => this.addTank(seat, spawns[seat.index]));
    for (let i = 0; i < this.tanks.length; i++) {
      this.physics.add.collider(this.tanks[i].zone, this.wallGroup);
      for (let j = i + 1; j < this.tanks.length; j++) this.physics.add.collider(this.tanks[i].zone, this.tanks[j].zone);
    }
    this.physics.add.collider(this.shells, this.wallGroup, (s, w) => this.shellHitsWall(s as Phaser.Physics.Arcade.Image, w as Phaser.GameObjects.Rectangle));

    // HUD: har tankning joni va hisobi, vaqt
    this.add.rectangle(640, 26, 120, 40, 0x1a1033, 0.9).setStrokeStyle(3, 0x9b5cff).setDepth(100);
    this.timer = this.add.text(640, 26, "1:30", { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
    this.setupMatch({ x: 730, y: 26 });
  }

  // ---------- qurilish ----------
  private addWall(kind: "S" | "B" | "C", col: number, row: number, x: number, y: number) {
    const key = this.tz.tex[kind];
    const img = this.add.image(x, y, key).setDepth(5);
    img.setDisplaySize(CELL, CELL);
    if (kind === "C") img.setDisplaySize(CELL - 6, CELL - 6);
    const rect = this.add.rectangle(x, y, CELL, CELL).setVisible(false);
    this.wallGroup.add(rect);
    const w: Wall = { img, rect, kind, hp: kind === "B" ? 2 : kind === "C" ? 1 : Infinity, col, row };
    rect.setData("wall", w);
    this.walls.push(w);
    this.grid[row][col] = w;
  }

  private addTank(seat: Seat, at: { x: number; y: number }) {
    const color = COLOR_OF[seat.def.id];
    const zone = this.add.zone(at.x, at.y, TANK_R * 2, TANK_R * 2);
    this.physics.add.existing(zone);
    const body = zone.body as Phaser.Physics.Arcade.Body;
    body.setCircle(TANK_R).setCollideWorldBounds(true);
    const hull = this.add.image(at.x, at.y, `td-tank-hull_${color}`).setDepth(20);
    hull.setScale(58 / hull.height);
    const turret = this.add.image(at.x, at.y, `td-tank-tur_${color}`).setDepth(21).setOrigin(0.5, 0.62);
    turret.setScale(50 / turret.height);
    const shieldFx = this.add.circle(at.x, at.y, 38, 0x4fc3ff, 0.18).setStrokeStyle(3, 0x9be3ff, 0.9).setDepth(22).setVisible(false);
    const tag = seat.human ? humanTag(seat.human) : seat.def.name;
    const label = this.add.text(at.x, at.y, tag, { fontFamily: FONT, fontSize: "13px", fontStyle: "900", color: "#ffffff", stroke: seat.def.color, strokeThickness: 5 }).setOrigin(0.5, 1).setDepth(40);
    // HUD: burchakka yaqin
    const hx = [90, 1190, 90, 1190][seat.index], hy = [700, 700, 22, 22][seat.index];
    // HUD: nom, jonlar (yurak ikonkasi), yo'q qilganlar soni (o'q ikonkasi)
    this.add.rectangle(hx, hy, 176, 30, 0x1a1033, 0.88).setStrokeStyle(2, seat.def.tint).setDepth(100);
    const name = this.add.text(hx - 80, hy, tag, { fontFamily: FONT, fontSize: "14px", fontStyle: "900", color: seat.def.color }).setOrigin(0, 0.5).setDepth(101);
    const hearts = [0, 1, 2, 3, 4].map((i) => {
      const h = this.add.image(hx - 26 + i * 17, hy, "td-tank-p_heart").setDepth(101);
      return h.setScale(17 / h.width);
    });
    const shellIcon = this.add.image(hx + 60, hy, "td-tank-shell").setDepth(101);
    shellIcon.setScale(12 / shellIcon.width);
    const kills = this.add.text(hx + 70, hy, "0", { fontFamily: FONT, fontSize: "14px", fontStyle: "900", color: "#ffffff" }).setOrigin(0, 0.5).setDepth(101);
    const out = this.add.image(hx, hy, "td-tank-scorch").setDepth(102).setAlpha(0.85).setVisible(false);
    out.setScale(40 / out.width);
    const hud = { name, hearts, kills, out };
    if (seat.human) {
      const key = this.sys.game.device.input.touch ? "avto otadi" : ["Space", "Enter", "U", "Num 0"][seat.human - 1];
      this.add
        .text(hx, hy + (hy > 360 ? -26 : 26), `otish: ${key}`, { fontFamily: FONT, fontSize: "12px", fontStyle: "900", color: "#ffffff", backgroundColor: "#1a1033cc", padding: { x: 6, y: 2 } })
        .setOrigin(0.5)
        .setDepth(101);
    }
    // boshlanishda markazga qaragan holda
    const angle = Math.atan2(360 - at.y, 640 - at.x);
    const t: Tank = {
      seat, zone, body, hull, turret, shieldFx, label, angle, spawn: { ...at }, lives: LIVES, kills: 0, alive: true, outAt: 0,
      invulnUntil: 0, nextShot: 0, shield: 0, speedUntil: 0, tripleUntil: 0, hud,
    };
    if (!seat.human) t.bot = { next: 0, path: [], goal: null, skill: botSkill(this.cfg, seat.index), dir: { x: 0, y: 0 } };
    this.tanks.push(t);
    this.refreshHud(t);
  }

  private refreshHud(t: Tank) {
    t.hud.hearts.forEach((h, i) => h.setVisible(i < t.lives));
    t.hud.kills.setText(String(t.kills));
    t.hud.out.setVisible(!t.alive);
    t.hud.name.setAlpha(t.alive ? 1 : 0.5);
  }

  // ---------- o'q ----------
  private fire(t: Tank, time: number) {
    if (time < t.nextShot || !t.alive) return;
    // botlar sekinroq otadi, boshida 3 soniya hech kim otmaydi
    if (this.elapsed() < 3000) return;
    const d = this.cfg.difficulty ?? "medium";
    t.nextShot = time + (t.seat.human ? 600 : d === "easy" ? 1600 : d === "medium" ? 1150 : 850);
    const angles = time < t.tripleUntil ? [-0.22, 0, 0.22] : [0];
    for (const da of angles) {
      const a = t.angle + da;
      const sx = t.body.center.x + Math.cos(a) * 38, sy = t.body.center.y + Math.sin(a) * 38;
      const s = this.shells.create(sx, sy, "td-tank-shell") as Phaser.Physics.Arcade.Image;
      s.setScale(16 / s.width).setDepth(25);
      (s.body as Phaser.Physics.Arcade.Body).setCircle(s.width / 2).setAllowGravity(false);
      s.setVelocity(Math.cos(a) * 430, Math.sin(a) * 430);
      s.setData("owner", t);
      s.setData("die", time + 1600);
    }
    const f = this.add.image(t.body.center.x + Math.cos(t.angle) * 40, t.body.center.y + Math.sin(t.angle) * 40, "td-tank-flash").setDepth(26).setRotation(t.angle + Math.PI / 2);
    f.setScale(34 / f.height);
    this.tweens.add({ targets: f, alpha: 0, scale: f.scale * 1.3, duration: 120, onComplete: () => f.destroy() });
  }

  private boom(x: number, y: number, size: number) {
    const b = this.add.image(x, y, "td-tank-boom").setDepth(45);
    b.setScale((size * 0.5) / b.height);
    this.tweens.add({ targets: b, scale: size / b.height, alpha: 0, duration: 420, ease: "Quad.out", onComplete: () => b.destroy() });
  }

  private shellHitsWall(s: Phaser.Physics.Arcade.Image, rect: Phaser.GameObjects.Rectangle) {
    const w = rect.getData("wall") as Wall | undefined;
    this.boom(s.x, s.y, 50);
    s.destroy();
    if (!w || w.kind === "S") return;
    w.hp -= 1;
    if (w.kind === "B" && w.hp > 0) w.img.setTint(0xb07a6a);
    if (w.hp <= 0) {
      this.grid[w.row][w.col] = null;
      this.boom(w.img.x, w.img.y, 90);
      const sc = this.add.image(w.img.x, w.img.y, "td-tank-scorch").setDepth(-5).setAlpha(0.7);
      sc.setScale(CELL / sc.width);
      if (w.kind === "C" && Math.random() < 0.45) this.dropPower(w.img.x, w.img.y);
      w.img.destroy();
      this.wallGroup.remove(w.rect, true, true);
    }
  }

  private dropPower(x: number, y: number) {
    const kinds: PowerKind[] = ["shield", "speed", "triple", "heart"];
    const kind = Phaser.Utils.Array.GetRandom(kinds);
    const img = this.add.image(x, y, `td-tank-p_${kind}`).setDepth(15).setScale(0);
    const target = 40 / img.width;
    this.tweens.add({ targets: img, scale: target, duration: 250, ease: "Back.out" });
    this.tweens.add({ targets: img, y: y - 5, duration: 600, yoyo: true, repeat: -1, ease: "Sine.inOut", delay: 250 });
    this.powers.push({ img, kind, x, y });
  }

  private hitTank(t: Tank, by: Tank | null, time: number) {
    if (!t.alive || time < t.invulnUntil) return;
    if (t.shield > 0) {
      t.shield = 0;
      t.shieldFx.setVisible(false);
      t.invulnUntil = time + 400;
      return;
    }
    t.lives -= 1;
    this.boom(t.body.center.x, t.body.center.y, 120);
    this.cameras.main.shake(120, 0.006);
    if (by && by !== t) {
      by.kills += 1;
      this.refreshHud(by);
    }
    if (t.lives <= 0) {
      t.alive = false;
      t.outAt = time;
      t.body.enable = false;
      const sc = this.add.image(t.body.center.x, t.body.center.y, "td-tank-scorch").setDepth(-5);
      sc.setScale(70 / sc.width);
      for (const o of [t.hull, t.turret, t.label]) o.setVisible(false);
      this.refreshHud(t);
      if (this.tanks.filter((x) => x.alive).length <= 1) this.time.delayedCall(900, () => this.end());
      return;
    }
    this.refreshHud(t);
    // qayta tug'ilish: o'z burchagida, 3 s daxlsiz (botlar bu vaqtda nishonga olmaydi)
    t.body.reset(t.spawn.x, t.spawn.y);
    t.invulnUntil = time + 3000;
    t.speedUntil = t.tripleUntil = 0;
  }

  // ---------- botlar ----------
  private cellOf(x: number, y: number) {
    return { c: Math.floor(x / CELL), r: Math.floor((y - OY) / CELL) };
  }

  private blocked(c: number, r: number) {
    return r < 0 || c < 0 || r >= ROWS || c >= COLS || !!this.grid[r][c];
  }

  /** Grid bo'yicha eng qisqa yo'l (BFS). Buziladigan devorlar qimmatroq emas, shunchaki to'siq. */
  private path(from: { c: number; r: number }, to: { c: number; r: number }) {
    const key = (c: number, r: number) => r * COLS + c;
    const prev = new Map<number, number>();
    const q: [number, number][] = [[from.c, from.r]];
    prev.set(key(from.c, from.r), -1);
    while (q.length) {
      const [c, r] = q.shift()!;
      if (c === to.c && r === to.r) break;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc, nr = r + dr;
        if (this.blocked(nc, nr) || prev.has(key(nc, nr))) continue;
        prev.set(key(nc, nr), key(c, r));
        q.push([nc, nr]);
      }
    }
    if (!prev.has(key(to.c, to.r))) return [];
    const out: { x: number; y: number }[] = [];
    let k = key(to.c, to.r);
    while (k !== -1 && k !== key(from.c, from.r)) {
      const c = k % COLS, r = Math.floor(k / COLS);
      out.unshift({ x: c * CELL + CELL / 2, y: OY + r * CELL + CELL / 2 });
      k = prev.get(k)!;
    }
    return out;
  }

  /** Ikki nuqta orasida devor yo'qmi (o'q yetib boradimi). */
  private clearShot(ax: number, ay: number, bx: number, by: number) {
    const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 16);
    for (let i = 1; i < steps; i++) {
      const x = ax + ((bx - ax) * i) / steps, y = ay + ((by - ay) * i) / steps;
      const { c, r } = this.cellOf(x, y);
      if (this.blocked(c, r)) return false;
    }
    return true;
  }

  private think(t: Tank, time: number): { x: number; y: number; fire: boolean } {
    const bot = t.bot!;
    const me = t.body.center;
    let fire = false;
    const diff = this.cfg.difficulty ?? "medium";
    if (time >= bot.next) {
      bot.next = time + (diff === "easy" ? 800 : diff === "medium" ? 600 : 450) + Math.random() * 300;
      // qayta tug'ilgan (himoyalangan) tankni nishonga olmaydi
      const enemies = this.tanks.filter((o) => o !== t && o.alive && time > o.invulnUntil);
      const dist = (o: Tank) => Math.hypot(o.body.center.x - me.x, o.body.center.y - me.y);
      // oson/o'rta: faqat ko'rib turgan (devor ortida emas) va yaqin dushmanni biladi; qiyin: hammani
      const sight = diff === "easy" ? 340 : diff === "medium" ? 520 : Infinity;
      const known = enemies.filter((o) => diff === "hard" || (dist(o) < sight && this.clearShot(me.x, me.y, o.body.center.x, o.body.center.y)));
      known.sort((a, b) => dist(a) - dist(b));
      if (!bot.goal || !known.includes(bot.goal) || Math.random() < 0.15) bot.goal = (Math.random() < 0.7 ? known[0] : Phaser.Utils.Array.GetRandom(known)) ?? null;
      const power = this.powers.find((p) => Math.hypot(p.x - me.x, p.y - me.y) < 260);
      let target: { x: number; y: number } | null = power ?? (bot.goal ? bot.goal.body.center : null);
      if (!target) {
        // hech kimni ko'rmayapti: xaritada aylanib yuradi
        if (!bot.path.length) {
          for (let k = 0; k < 20; k++) {
            const c = Phaser.Math.Between(1, COLS - 2), r = Phaser.Math.Between(1, ROWS - 2);
            if (!this.blocked(c, r)) {
              target = { x: c * CELL + CELL / 2, y: OY + r * CELL + CELL / 2 };
              break;
            }
          }
        }
      }
      if (target) bot.path = this.path(this.cellOf(me.x, me.y), this.cellOf(target.x, target.y));
      if (!bot.path.length && bot.goal) fire = true; // yo'l yo'q: oldidagi devorni otib ochadi
    }
    // keyingi katakka yur
    let dir = { x: 0, y: 0 };
    while (bot.path.length && Math.hypot(bot.path[0].x - me.x, bot.path[0].y - me.y) < 14) bot.path.shift();
    const next = bot.path[0];
    if (next) {
      const dx = next.x - me.x, dy = next.y - me.y;
      const d = Math.hypot(dx, dy) || 1;
      dir = { x: dx / d, y: dy / d };
    }
    // ko'rinib turgan dushmanga o'q uzish: yo'nalish to'g'ri kelsa
    const g = bot.goal;
    const aimTol = diff === "easy" ? 0.12 : diff === "medium" ? 0.18 : 0.25;
    const fireChance = diff === "easy" ? 0.2 : diff === "medium" ? 0.45 : 0.75;
    if (g && g.alive && time > g.invulnUntil) {
      const a = Math.atan2(g.body.center.y - me.y, g.body.center.x - me.x);
      const dist = Math.hypot(g.body.center.x - me.x, g.body.center.y - me.y);
      if (dist < 520 && this.clearShot(me.x, me.y, g.body.center.x, g.body.center.y)) {
        // nishonga burilib oladi (harakatni to'xtatib)
        if (Math.random() < bot.skill) dir = { x: Math.cos(a) * 0.35, y: Math.sin(a) * 0.35 };
        if (Math.abs(Phaser.Math.Angle.Wrap(a - t.angle)) < aimTol) fire = Math.random() < fireChance;
      }
    }
    // oldida buziladigan devor bo'lsa otadi
    const ahead = this.cellOf(me.x + Math.cos(t.angle) * 50, me.y + Math.sin(t.angle) * 50);
    const w = this.grid[ahead.r]?.[ahead.c];
    if (w && w.kind !== "S") fire = true;
    bot.dir = dir;
    return { ...dir, fire };
  }

  // ---------- kadr ----------
  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;

    for (const t of this.tanks) {
      if (!t.alive) continue;
      let dir = { x: 0, y: 0 };
      let fire = false;
      if (live) {
        if (t.seat.human) {
          const v = this.input2.vec(t.seat.human);
          dir = v;
          // sensorli ekranda avtomatik o'q, klaviaturada tugma bilan
          fire = v.action || (v.touch && (v.x !== 0 || v.y !== 0));
        } else {
          const b = this.think(t, time);
          dir = b;
          fire = b.fire;
        }
      }
      const mag = Math.hypot(dir.x, dir.y);
      const speed = (time < t.speedUntil ? 250 : 175) * Math.min(1, mag);
      if (mag > 0.15) {
        const target = Math.atan2(dir.y, dir.x);
        t.angle = Phaser.Math.Angle.RotateTo(t.angle, target, dt * 7);
        // asosan burilgan tomonga yuradi (tank kabi)
        const align = Math.max(0, Math.cos(Phaser.Math.Angle.Wrap(target - t.angle)));
        t.body.setVelocity(Math.cos(t.angle) * speed * align, Math.sin(t.angle) * speed * align);
      } else {
        t.body.setVelocity(0, 0);
      }
      if (fire && live) this.fire(t, time);

      const c = t.body.center;
      t.hull.setPosition(c.x, c.y).setRotation(t.angle + Math.PI / 2);
      t.turret.setPosition(c.x, c.y).setRotation(t.angle + Math.PI / 2);
      t.label.setPosition(c.x, c.y - 36);
      const blink = time < t.invulnUntil && Math.floor(time / 90) % 2 === 0;
      t.hull.setAlpha(blink ? 0.4 : 1);
      t.turret.setAlpha(blink ? 0.4 : 1);
      t.shieldFx.setPosition(c.x, c.y).setVisible(t.shield > 0);
      if (t.shield > 0 && time > t.shield) {
        t.shield = 0;
      }

      // bonuslar
      for (const p of [...this.powers]) {
        if (Math.hypot(p.x - c.x, p.y - c.y) > 36) continue;
        if (p.kind === "shield") t.shield = time + 8000;
        if (p.kind === "speed") t.speedUntil = time + 7000;
        if (p.kind === "triple") t.tripleUntil = time + 8000;
        if (p.kind === "heart") t.lives = Math.min(5, t.lives + 1);
        this.refreshHud(t);
        const sp = this.add.image(p.x, p.y, "a-sparkle").setDepth(50).setScale(0.4);
        this.tweens.add({ targets: sp, scale: 0.9, alpha: 0, duration: 350, onComplete: () => sp.destroy() });
        p.img.destroy();
        this.powers = this.powers.filter((x) => x !== p);
      }
    }

    // o'qlar: tanklarga tegishi va umri
    for (const s of this.shells.getChildren() as Phaser.Physics.Arcade.Image[]) {
      if (!s.active) continue;
      if (time > (s.getData("die") as number) || s.x < 0 || s.x > 1280 || s.y < 0 || s.y > 720) {
        s.destroy();
        continue;
      }
      const owner = s.getData("owner") as Tank;
      for (const t of this.tanks) {
        if (t === owner || !t.alive) continue;
        if (Math.hypot(t.body.center.x - s.x, t.body.center.y - s.y) < TANK_R + 6) {
          this.boom(s.x, s.y, 50);
          s.destroy();
          this.hitTank(t, owner, time);
          break;
        }
      }
    }

    if (!live) return;
    const left = Math.max(0, ROUND_MS - this.elapsed());
    const sec = Math.ceil(left / 1000);
    this.timer.setText(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`).setColor(sec <= 10 ? "#ff6b6b" : "#ffffff");
    if (left <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    // tirik qolganlar jon va hisob bo'yicha, chiqib ketganlar oxirgi chiqqani yuqoriroq
    const order = [...this.tanks].sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      if (a.alive) return b.lives - a.lives || b.kills - a.kills;
      return b.outAt - a.outAt || b.kills - a.kills;
    });
    this.tanks.forEach((t) => t.body.setVelocity(0, 0));
    this.finish(order.map((t) => ({ def: t.seat.def, human: t.seat.human, detail: `{hit}${t.kills}  {heart}${Math.max(0, t.lives)}` })));
  }
}

