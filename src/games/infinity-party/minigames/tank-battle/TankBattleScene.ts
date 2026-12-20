import { vehicleSkin } from "../../core/cosmetics";
import * as Phaser from "phaser";
import { humanTag } from "../../core/names";
import { botSkill, teamRows } from "../../core/match";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { banner } from "../../core/tdkit";
import { FONT } from "../../ui/button";
import { sfx } from "../../core/sfx";
import { FLAG_CELL, TANK_MODES, TANK_ZONES, type TankMode, type TankZone } from "./maps";

export { TANK_ZONES, TANK_MODES };

/**
 * TANK BATTLE (tepadan), 3 rejim:
 * - KLASSIK: jon yo'q, bir marta urilsang chiqasan; oxirgi qolgan yutadi.
 * - BAYROQ: 2 ga 2 (chap P1+P3, o'ng P2+P4). Raqib bayrog'ini o'z bazangga olib kel; 3 ta yoki vaqt tugaganda ko'prog'i yutadi.
 * - NOKAUT: urilsang qayta tug'ilasan; vaqt tugaganda eng ko'p yo'q qilgan yutadi.
 * G'isht va qutilar buziladi, po'lat buzilmaydi, suvdan tank o'tmaydi (o'q o'tadi). Qutilardan bonus: qalqon, tezlik, uchtalik o'q.
 * Sensorli boshqaruvda tank o'zi otadi; klaviaturada Space / Enter / U / Num0.
 */

const CELL = 64;
const COLS = 20;
const ROWS = 11;
const OY = 8; // 720 - 11*64 = 16 → yuqori va pastda 8px
const ROUND_MS: Record<TankMode, number> = { classic: 120_000, ctf: 150_000, knockout: 120_000 };
const CAPS_TO_WIN = 3;
const TANK_R = 24;
const TANK_WIDTH = 52;
const TANK_BODY_HEIGHT = 58;
const TANK_SKIN_HEIGHT = 68;
const COLOR_OF: Record<string, string> = { bolt: "blue", ray: "red", blaze: "yellow", mint: "green" };
const TEAM_TINT = [0x3b8bff, 0xff4d5e];
const TEAM_HEX = ["#5aa2ff", "#ff6b78"];
// boshlanish raqami → o'yinchi joyi (P1 pastki chap, P2 pastki o'ng, P3 yuqori chap, P4 yuqori o'ng)
const SPAWN_SEAT: Record<string, number> = { "1": 0, "2": 1, "3": 2, "4": 3 };

type PowerKind = "shield" | "speed" | "triple";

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
  /** bayroq rejimida: 0 chap (P1, P3), 1 o'ng (P2, P4) */
  team: 0 | 1;
  zone: Phaser.GameObjects.Zone;
  body: Phaser.Physics.Arcade.Body;
  hull: Phaser.GameObjects.Image;
  turret: Phaser.GameObjects.Image;
  shieldFx: Phaser.GameObjects.Arc;
  ring: Phaser.GameObjects.Arc | null;
  label: Phaser.GameObjects.Text;
  angle: number;
  spawn: { x: number; y: number };
  kills: number;
  deaths: number;
  caps: number;
  /** klassikda: o'yindan chiqdi */
  alive: boolean;
  /** qayta tug'ilishni kutyapti (nokaut, bayroq) */
  down: boolean;
  respawnAt: number;
  outAt: number;
  invulnUntil: number;
  nextShot: number;
  shield: number;
  speedUntil: number;
  tripleUntil: number;
  hud: { name: Phaser.GameObjects.Text; kills: Phaser.GameObjects.Text; deaths?: Phaser.GameObjects.Text; out: Phaser.GameObjects.Image };
  bot?: { next: number; path: { x: number; y: number }[]; goal: Tank | null; skill: number; dir: { x: number; y: number }; seen: Tank | null; seenAt: number };
}

interface Flag {
  team: 0 | 1;
  home: { x: number; y: number };
  x: number;
  y: number;
  carrier: Tank | null;
  droppedAt: number;
  gfx: Phaser.GameObjects.Container;
}

export class TankBattleScene extends MatchScene {
  private walls: Wall[] = [];
  private grid: (Wall | null)[][] = [];
  private water: boolean[][] = [];
  private wallGroup!: Phaser.Physics.Arcade.StaticGroup;
  private waterGroup!: Phaser.Physics.Arcade.StaticGroup;
  private tanks: Tank[] = [];
  private shells!: Phaser.Physics.Arcade.Group;
  private powers: { img: Phaser.GameObjects.Image; kind: PowerKind; x: number; y: number }[] = [];
  private timer!: Phaser.GameObjects.Text;
  private flags: Flag[] = [];
  private score: [number, number] = [0, 0];
  private scoreText: Phaser.GameObjects.Text | null = null;

  private tz: TankZone = TANK_ZONES[0];
  private mode: TankMode = "classic";

  constructor() {
    super("TankBattle");
  }

  create() {
    // xarita va rejim: Setup'da tanlangan; turnir va onlaynda xarita tasodifiy, rejim klassik
    const m = this.cfg.map;
    this.tz = TANK_ZONES[m !== undefined && m >= 0 && m < TANK_ZONES.length ? m : Math.floor(Math.random() * TANK_ZONES.length)];
    this.mode = this.cfg.tankMode ?? "classic";
    this.walls = [];
    this.tanks = [];
    this.powers = [];
    this.flags = [];
    this.score = [0, 0];
    this.scoreText = null;
    this.grid = Array.from({ length: ROWS }, () => Array<Wall | null>(COLS).fill(null));
    this.water = Array.from({ length: ROWS }, () => Array<boolean>(COLS).fill(false));
    this.physics.world.setBounds(0, 0, 1280, 720);

    const floor = this.add.tileSprite(0, 0, 1280, 720, this.tz.tile).setOrigin(0).setTileScale(0.5).setDepth(-10);
    if (this.tz.tint) floor.setTint(this.tz.tint);
    this.wallGroup = this.physics.add.staticGroup();
    this.waterGroup = this.physics.add.staticGroup();
    this.shells = this.physics.add.group({ allowGravity: false });

    const spawns: Record<number, { x: number; y: number }> = {};
    this.tz.map.forEach((line, r) =>
      [...line].forEach((ch, c) => {
        const x = c * CELL + CELL / 2, y = OY + r * CELL + CELL / 2;
        if (ch === "S" || ch === "B" || ch === "C") this.addWall(ch, c, r, x, y);
        else if (ch === "W") this.addWater(c, r, x, y);
        else if (ch === "G") {
          const b = this.add.image(x, y, this.tz.tex.G).setDepth(30);
          b.setScale((CELL * 1.25) / b.width);
          if (this.tz.wallTint) b.setTint(this.tz.wallTint);
        } else if (SPAWN_SEAT[ch] !== undefined) spawns[SPAWN_SEAT[ch]] = { x, y };
      }),
    );

    this.seats(4).forEach((seat) => this.addTank(seat, spawns[seat.index]));
    for (let i = 0; i < this.tanks.length; i++) {
      this.physics.add.collider(this.tanks[i].zone, this.wallGroup);
      this.physics.add.collider(this.tanks[i].zone, this.waterGroup);
      for (let j = i + 1; j < this.tanks.length; j++) this.physics.add.collider(this.tanks[i].zone, this.tanks[j].zone);
    }
    this.physics.add.collider(this.shells, this.wallGroup, (s, w) => this.shellHitsWall(s as Phaser.Physics.Arcade.Image, w as Phaser.GameObjects.Rectangle));

    if (this.mode === "ctf") this.setupFlags();

    // vaqt va rejim nomi
    this.add.rectangle(640, 26, 120, 40, 0x1a1033, 0.9).setStrokeStyle(3, 0x9b5cff).setDepth(100);
    const total = ROUND_MS[this.mode] / 1000;
    this.timer = this.add.text(640, 26, `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`, { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
    const modeName = TANK_MODES.find((x) => x.id === this.mode)!.name;
    this.add.text(640, 54, `${modeName} · ${this.tz.name}`, { fontFamily: FONT, fontSize: "12px", fontStyle: "900", color: "#ffffff", backgroundColor: "#1a1033cc", padding: { x: 6, y: 2 } }).setOrigin(0.5, 0).setDepth(101);
    this.setupMatch({ x: 730, y: 26 });
  }

  private onField(t: Tank) {
    return t.alive && !t.down;
  }

  private enemies(a: Tank, b: Tank) {
    return a !== b && (this.mode !== "ctf" || a.team !== b.team);
  }

  // ---------- qurilish ----------
  private addWall(kind: "S" | "B" | "C", col: number, row: number, x: number, y: number) {
    const key = this.tz.tex[kind];
    const img = this.add.image(x, y, key).setDepth(5);
    img.setDisplaySize(CELL, CELL);
    if (kind === "C") img.setDisplaySize(CELL - 6, CELL - 6);
    if (this.tz.wallTint) img.setTint(this.tz.wallTint);
    const rect = this.add.rectangle(x, y, CELL, CELL).setVisible(false);
    this.wallGroup.add(rect);
    const w: Wall = { img, rect, kind, hp: kind === "B" ? 2 : kind === "C" ? 1 : Infinity, col, row };
    rect.setData("wall", w);
    this.walls.push(w);
    this.grid[row][col] = w;
  }

  private addWater(col: number, row: number, x: number, y: number) {
    this.add.image(x, y, "td-tank-water").setDisplaySize(CELL, CELL).setDepth(-8);
    const rect = this.add.rectangle(x, y, CELL, CELL).setVisible(false);
    this.waterGroup.add(rect);
    this.water[row][col] = true;
  }

  private cellCenter(c: number, r: number) {
    return { x: c * CELL + CELL / 2, y: OY + r * CELL + CELL / 2 };
  }

  private setupFlags() {
    FLAG_CELL.forEach((cell, team) => {
      const home = this.cellCenter(cell.c, cell.r);
      // baza: jamoa rangidagi doira
      this.add.circle(home.x, home.y, 30, TEAM_TINT[team], 0.22).setStrokeStyle(4, TEAM_TINT[team], 0.9).setDepth(-4);
      const pole = this.add.rectangle(0, 0, 5, 44, 0x5b4636).setOrigin(0.5, 1);
      const cloth = this.add.triangle(0, 0, 0, 0, 30, 10, 0, 20, TEAM_TINT[team]).setOrigin(0, 0).setStrokeStyle(2, 0xffffff);
      cloth.setPosition(2, -44);
      const gfx = this.add.container(home.x - 4, home.y + 16, [pole, cloth]).setDepth(35);
      this.tweens.add({ targets: cloth, scaleX: 0.85, duration: 420, yoyo: true, repeat: -1, ease: "Sine.inOut" });
      this.flags.push({ team: team as 0 | 1, home, x: home.x, y: home.y, carrier: null, droppedAt: 0, gfx });
    });
    // hisob: ikki jamoa bayroq ikonkasi bilan
    this.add.rectangle(640, 92, 200, 34, 0x1a1033, 0.9).setStrokeStyle(3, 0xffc93c).setDepth(100);
    this.add.image(574, 92, "ic-flag").setDisplaySize(24, 24).setTint(TEAM_TINT[0]).setDepth(101);
    this.add.image(706, 92, "ic-flag").setDisplaySize(24, 24).setTint(TEAM_TINT[1]).setDepth(101);
    this.scoreText = this.add.text(640, 92, "0 : 0", { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
  }

  private addTank(seat: Seat, at: { x: number; y: number }) {
    const color = COLOR_OF[seat.def.id];
    const team = (seat.index % 2) as 0 | 1;
    const zone = this.add.zone(at.x, at.y, TANK_R * 2, TANK_R * 2);
    this.physics.add.existing(zone);
    const body = zone.body as Phaser.Physics.Arcade.Body;
    body.setCircle(TANK_R).setCollideWorldBounds(true);
    const ring = this.mode === "ctf" ? this.add.circle(at.x, at.y, 34, TEAM_TINT[team], 0.28).setStrokeStyle(3, TEAM_TINT[team], 0.95).setDepth(19) : null;
    const skin = seat.human ? vehicleSkin(this, seat.def.id, "tank") : undefined;
    const hull = this.add.image(at.x, at.y, skin ?? `td-tank-hull_${color}`).setDepth(20);
    // Shop skins include a barrel in the top-down sprite.
    const integratedTurret = !!skin;
    const hullHeight = integratedTurret ? TANK_SKIN_HEIGHT : TANK_BODY_HEIGHT;
    // The extra space in the shop sprite is above the chassis, for the barrel.
    hull.setDisplaySize(TANK_WIDTH, hullHeight).setOrigin(0.5, (hullHeight - TANK_BODY_HEIGHT / 2) / hullHeight);
    const turret = this.add.image(at.x, at.y, `td-tank-tur_${color}`).setDepth(21).setOrigin(0.5, 0.62);
    turret.setScale(50 / turret.height).setVisible(!integratedTurret);
    const shieldFx = this.add.circle(at.x, at.y, 38, 0x4fc3ff, 0.18).setStrokeStyle(3, 0x9be3ff, 0.9).setDepth(22).setVisible(false);
    const tag = seat.human ? humanTag(seat.human) : seat.def.name;
    const label = this.add.text(at.x, at.y, tag, { fontFamily: FONT, fontSize: "13px", fontStyle: "900", color: "#ffffff", stroke: seat.def.color, strokeThickness: 5 }).setOrigin(0.5, 1).setDepth(40);
    // HUD: burchakka yaqin — nom, yo'q qilganlar (o'q ikonkasi), nokautda o'limlar
    const hx = [90, 1190, 90, 1190][seat.index], hy = [700, 700, 22, 22][seat.index];
    const frame = this.mode === "ctf" ? TEAM_TINT[team] : seat.def.tint;
    this.add.rectangle(hx, hy, 176, 30, 0x1a1033, 0.88).setStrokeStyle(2, frame).setDepth(100);
    const name = this.add.text(hx - 80, hy, tag, { fontFamily: FONT, fontSize: "14px", fontStyle: "900", color: seat.def.color }).setOrigin(0, 0.5).setDepth(101);
    const kx = this.mode === "knockout" ? hx + 18 : hx + 50;
    const shellIcon = this.add.image(kx, hy, "td-tank-shell").setDepth(101);
    shellIcon.setScale(12 / shellIcon.width);
    const kills = this.add.text(kx + 10, hy, "0", { fontFamily: FONT, fontSize: "14px", fontStyle: "900", color: "#ffffff" }).setOrigin(0, 0.5).setDepth(101);
    let deaths: Phaser.GameObjects.Text | undefined;
    if (this.mode === "knockout") {
      this.add.image(hx + 56, hy, "ic-down").setDisplaySize(16, 16).setDepth(101);
      deaths = this.add.text(hx + 66, hy, "0", { fontFamily: FONT, fontSize: "14px", fontStyle: "900", color: "#ffffff" }).setOrigin(0, 0.5).setDepth(101);
    }
    const out = this.add.image(hx, hy, "td-tank-scorch").setDepth(102).setAlpha(0.85).setVisible(false);
    out.setScale(40 / out.width);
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
      seat, team, zone, body, hull, turret, shieldFx, ring, label, angle, spawn: { ...at }, kills: 0, deaths: 0, caps: 0, alive: true, down: false, respawnAt: 0, outAt: 0,
      invulnUntil: 0, nextShot: 0, shield: 0, speedUntil: 0, tripleUntil: 0, hud: { name, kills, deaths, out },
    };
    if (!seat.human) t.bot = { next: 0, path: [], goal: null, skill: botSkill(this.cfg, seat.index), dir: { x: 0, y: 0 }, seen: null, seenAt: 0 };
    this.tanks.push(t);
    this.refreshHud(t);
  }

  private refreshHud(t: Tank) {
    t.hud.kills.setText(String(t.kills));
    t.hud.deaths?.setText(String(t.deaths));
    t.hud.out.setVisible(!t.alive);
    t.hud.name.setAlpha(this.onField(t) ? 1 : 0.5);
  }

  // ---------- o'q ----------
  private fire(t: Tank, time: number) {
    if (time < t.nextShot || !this.onField(t)) return;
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
    sfx.shoot();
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
      sfx.hit();
      const sc = this.add.image(w.img.x, w.img.y, "td-tank-scorch").setDepth(-5).setAlpha(0.7);
      sc.setScale(CELL / sc.width);
      if (w.kind === "C" && Math.random() < 0.45) this.dropPower(w.img.x, w.img.y);
      w.img.destroy();
      this.wallGroup.remove(w.rect, true, true);
    }
  }

  private dropPower(x: number, y: number) {
    const kinds: PowerKind[] = ["shield", "speed", "triple"];
    const kind = Phaser.Utils.Array.GetRandom(kinds);
    const img = this.add.image(x, y, `td-tank-p_${kind}`).setDepth(15).setScale(0);
    const target = 40 / img.width;
    this.tweens.add({ targets: img, scale: target, duration: 250, ease: "Back.out" });
    this.tweens.add({ targets: img, y: y - 5, duration: 600, yoyo: true, repeat: -1, ease: "Sine.inOut", delay: 250 });
    this.powers.push({ img, kind, x, y });
  }

  private setTankVisible(t: Tank, v: boolean) {
    for (const o of [t.hull, t.turret, t.label]) o.setVisible(v);
    t.ring?.setVisible(v);
    if (!v) t.shieldFx.setVisible(false);
  }

  private hitTank(t: Tank, by: Tank | null, time: number) {
    if (!this.onField(t) || time < t.invulnUntil) return;
    if (t.shield > 0) {
      t.shield = 0;
      t.shieldFx.setVisible(false);
      t.invulnUntil = time + 400;
      return;
    }
    this.boom(t.body.center.x, t.body.center.y, 120);
    sfx.boom();
    this.cameras.main.shake(120, 0.006);
    if (by && by !== t) {
      by.kills += 1;
      this.refreshHud(by);
    }
    const sc = this.add.image(t.body.center.x, t.body.center.y, "td-tank-scorch").setDepth(-5);
    sc.setScale(70 / sc.width);
    this.dropFlagOf(t, time);
    t.body.setVelocity(0, 0);
    t.body.enable = false;
    this.setTankVisible(t, false);
    t.deaths += 1;
    t.shield = 0;
    t.speedUntil = t.tripleUntil = 0;

    if (this.mode === "classic") {
      t.alive = false;
      t.outAt = time;
      this.refreshHud(t);
      if (this.tanks.filter((x) => x.alive).length <= 1) this.time.delayedCall(900, () => this.end());
      return;
    }
    // nokaut va bayroq: biroz kutib o'z burchagida qayta tug'iladi
    t.down = true;
    t.respawnAt = time + (this.mode === "ctf" ? 3000 : 2200);
    this.refreshHud(t);
  }

  private respawn(t: Tank, time: number) {
    t.down = false;
    t.body.enable = true;
    t.body.reset(t.spawn.x, t.spawn.y);
    t.angle = Math.atan2(360 - t.spawn.y, 640 - t.spawn.x);
    t.invulnUntil = time + 2500;
    if (t.bot) t.bot.path = [];
    this.setTankVisible(t, true);
    this.refreshHud(t);
  }

  // ---------- bayroq ----------
  private dropFlagOf(t: Tank, time: number) {
    const f = this.flags.find((x) => x.carrier === t);
    if (!f) return;
    f.carrier = null;
    f.droppedAt = time;
    f.x = t.body.center.x;
    f.y = t.body.center.y;
  }

  private flagHome(f: Flag) {
    f.carrier = null;
    f.x = f.home.x;
    f.y = f.home.y;
  }

  private atHome(f: Flag) {
    return !f.carrier && f.x === f.home.x && f.y === f.home.y;
  }

  private updateFlags(time: number) {
    for (const f of this.flags) {
      if (f.carrier) {
        f.x = f.carrier.body.center.x;
        f.y = f.carrier.body.center.y;
        // olib kelindi: tashuvchi o'z bazasiga yetdi
        const own = this.flags[f.carrier.team];
        if (Math.hypot(own.home.x - f.x, own.home.y - f.y) < 44) {
          const by = f.carrier;
          by.caps += 1;
          this.score[by.team] += 1;
          this.scoreText?.setText(`${this.score[0]} : ${this.score[1]}`);
          banner(this, `${by.seat.human ? humanTag(by.seat.human) : by.seat.def.name} OCHKO OLDI`, TEAM_HEX[by.team]);
          this.flagHome(f);
          if (this.score[by.team] >= CAPS_TO_WIN) this.time.delayedCall(900, () => this.end());
        }
      } else if (!this.atHome(f)) {
        // tashlangan bayroq 12 soniyadan keyin o'zi qaytadi
        if (time - f.droppedAt > 12_000) this.flagHome(f);
      }
      if (!f.carrier) {
        for (const t of this.tanks) {
          if (!this.onField(t) || Math.hypot(t.body.center.x - f.x, t.body.center.y - f.y) > 34) continue;
          if (t.team === f.team) {
            if (!this.atHome(f)) this.flagHome(f); // o'z bayrog'ini qaytardi
          } else if (!this.flags.some((x) => x.carrier === t)) {
            f.carrier = t;
            break;
          }
        }
      }
      const px = f.carrier ? f.x + 14 : f.x - 4;
      const py = f.carrier ? f.y - 10 : f.y + 16;
      f.gfx.setPosition(px, py).setScale(f.carrier ? 0.75 : 1);
    }
  }

  // ---------- botlar ----------
  private cellOf(x: number, y: number) {
    return { c: Math.floor(x / CELL), r: Math.floor((y - OY) / CELL) };
  }

  private blocked(c: number, r: number) {
    return r < 0 || c < 0 || r >= ROWS || c >= COLS || !!this.grid[r][c] || this.water[r][c];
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
      out.unshift(this.cellCenter(c, r));
      k = prev.get(k)!;
    }
    return out;
  }

  /** Ikki nuqta orasida devor yo'qmi (o'q yetib boradimi). Suv o'qni to'smaydi. */
  private clearShot(ax: number, ay: number, bx: number, by: number) {
    const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 16);
    for (let i = 1; i < steps; i++) {
      const x = ax + ((bx - ax) * i) / steps, y = ay + ((by - ay) * i) / steps;
      const { c, r } = this.cellOf(x, y);
      if (r < 0 || c < 0 || r >= ROWS || c >= COLS || this.grid[r][c]) return false;
    }
    return true;
  }

  /** Bayroq rejimida botning maqsadli joyi (yo'q bo'lsa — oddiy jang) */
  private objective(t: Tank): { x: number; y: number } | null {
    if (this.mode !== "ctf") return null;
    const own = this.flags[t.team];
    const enemy = this.flags[1 - t.team];
    if (enemy.carrier === t) return own.home;
    if (own.carrier) return own.carrier.body.center; // bayrog'imizni olib ketayotganni quvamiz
    if (!this.atHome(own)) return { x: own.x, y: own.y }; // tashlangan bayroqni qaytaramiz
    const attacker = t.seat.index < 2 || this.tanks.every((o) => o.team !== t.team || o === t || !this.onField(o));
    if (attacker && !enemy.carrier) return { x: enemy.x, y: enemy.y };
    if (enemy.carrier) return null; // sherigimiz olib ketyapti: dushmanlarni ovlaymiz
    // himoyachi: o'z bazasi yonida turadi
    const me = t.body.center;
    return Math.hypot(own.home.x - me.x, own.home.y - me.y) > 220 ? own.home : null;
  }

  private think(t: Tank, time: number): { x: number; y: number; fire: boolean } {
    const bot = t.bot!;
    const me = t.body.center;
    let fire = false;
    const diff = this.cfg.difficulty ?? "medium";
    if (time >= bot.next) {
      bot.next = time + (diff === "easy" ? 800 : diff === "medium" ? 600 : 450) + Math.random() * 300;
      // qayta tug'ilgan (himoyalangan) tankni nishonga olmaydi
      const enemies = this.tanks.filter((o) => this.enemies(t, o) && this.onField(o) && time > o.invulnUntil);
      const dist = (o: Tank) => Math.hypot(o.body.center.x - me.x, o.body.center.y - me.y);
      // oson/o'rta: faqat ko'rib turgan (devor ortida emas) va yaqin dushmanni biladi; qiyin: hammani
      const sight = diff === "easy" ? 340 : diff === "medium" ? 520 : Infinity;
      const known = enemies.filter((o) => diff === "hard" || (dist(o) < sight && this.clearShot(me.x, me.y, o.body.center.x, o.body.center.y)));
      known.sort((a, b) => dist(a) - dist(b));
      if (!bot.goal || !known.includes(bot.goal) || Math.random() < 0.15) bot.goal = (Math.random() < 0.7 ? known[0] : Phaser.Utils.Array.GetRandom(known)) ?? null;
      const obj = this.objective(t);
      const power = obj ? null : this.powers.find((p) => Math.hypot(p.x - me.x, p.y - me.y) < 260);
      let target: { x: number; y: number } | null = obj ?? power ?? (bot.goal ? bot.goal.body.center : null);
      if (!target && !bot.path.length) {
        // hech kimni ko'rmayapti: xaritada aylanib yuradi
        for (let k = 0; k < 20; k++) {
          const c = Phaser.Math.Between(1, COLS - 2), r = Phaser.Math.Between(1, ROWS - 2);
          if (!this.blocked(c, r)) {
            target = this.cellCenter(c, r);
            break;
          }
        }
      }
      if (target) bot.path = this.path(this.cellOf(me.x, me.y), this.cellOf(target.x, target.y));
      if (!bot.path.length && (bot.goal || obj)) fire = true; // yo'l yo'q: oldidagi devorni otib ochadi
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
    const carrying = this.flags.some((f) => f.carrier === t);
    if (g && this.onField(g) && time > g.invulnUntil) {
      const a = Math.atan2(g.body.center.y - me.y, g.body.center.x - me.x);
      const dist = Math.hypot(g.body.center.x - me.x, g.body.center.y - me.y);
      if (dist < 520 && this.clearShot(me.x, me.y, g.body.center.x, g.body.center.y)) {
        // ko'rgan zahoti otmaydi: odamdek biroz o'ylab oladi (klassikda bir o'q hal qiladi)
        // o'q uzish ochilmaguncha "kuzatish" vaqti hisoblanmaydi
        if (bot.seen !== g || this.elapsed() < 3000) {
          bot.seen = g;
          bot.seenAt = time;
        }
        const react = (diff === "easy" ? 1100 : diff === "medium" ? 700 : 400) * (this.mode === "classic" ? 1.4 : 1);
        // nishonga burilib oladi (bayroq olib ketayotgan bo'lsa to'xtamaydi)
        if (!carrying && Math.random() < bot.skill) dir = { x: Math.cos(a) * 0.35, y: Math.sin(a) * 0.35 };
        if (time - bot.seenAt > react && Math.abs(Phaser.Math.Angle.Wrap(a - t.angle)) < aimTol) fire = Math.random() < fireChance;
      } else bot.seen = null;
    } else bot.seen = null;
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
      if (t.down) {
        if (live && time >= t.respawnAt) this.respawn(t, time);
        continue;
      }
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
      // bayroq olib ketayotgan tank sekinroq
      const carry = this.flags.some((f) => f.carrier === t) ? 0.85 : 1;
      const speed = (time < t.speedUntil ? 250 : 175) * Math.min(1, mag) * carry;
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
      t.ring?.setPosition(c.x, c.y);
      t.label.setPosition(c.x, c.y - 36);
      const blink = time < t.invulnUntil && Math.floor(time / 90) % 2 === 0;
      t.hull.setAlpha(blink ? 0.4 : 1);
      t.turret.setAlpha(blink ? 0.4 : 1);
      t.shieldFx.setPosition(c.x, c.y).setVisible(t.shield > 0);
      if (t.shield > 0 && time > t.shield) t.shield = 0;

      // bonuslar
      for (const p of [...this.powers]) {
        if (Math.hypot(p.x - c.x, p.y - c.y) > 36) continue;
        sfx.power();
        if (p.kind === "shield") t.shield = time + 8000;
        if (p.kind === "speed") t.speedUntil = time + 7000;
        if (p.kind === "triple") t.tripleUntil = time + 8000;
        const sp = this.add.image(p.x, p.y, "a-sparkle").setDepth(50).setScale(0.4);
        this.tweens.add({ targets: sp, scale: 0.9, alpha: 0, duration: 350, onComplete: () => sp.destroy() });
        p.img.destroy();
        this.powers = this.powers.filter((x) => x !== p);
      }
    }

    // o'qlar: tanklarga tegishi va umri (bayroq rejimida sherikka tegmaydi)
    for (const s of this.shells.getChildren() as Phaser.Physics.Arcade.Image[]) {
      if (!s.active) continue;
      if (time > (s.getData("die") as number) || s.x < 0 || s.x > 1280 || s.y < 0 || s.y > 720) {
        s.destroy();
        continue;
      }
      const owner = s.getData("owner") as Tank;
      for (const t of this.tanks) {
        if (!this.enemies(owner, t) || !this.onField(t)) continue;
        if (Math.hypot(t.body.center.x - s.x, t.body.center.y - s.y) < TANK_R + 6) {
          this.boom(s.x, s.y, 50);
          s.destroy();
          this.hitTank(t, owner, time);
          break;
        }
      }
    }

    if (!live) return;
    if (this.mode === "ctf") this.updateFlags(time);
    const left = Math.max(0, ROUND_MS[this.mode] - this.elapsed());
    const sec = Math.ceil(left / 1000);
    this.timer.setText(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`).setColor(sec <= 10 ? "#ff6b6b" : "#ffffff");
    if (left <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    this.tanks.forEach((t) => t.body.setVelocity(0, 0));
    if (this.mode === "ctf") {
      this.finish(
        teamRows(this.tanks, (t) => t.team, [this.score[0], this.score[1]], (t) => ({
          def: t.seat.def,
          human: t.seat.human,
          detail: `${this.score[t.team]}:${this.score[1 - t.team]}  {flag}${t.caps}  {hit}${t.kills}`,
        }), (a, b) => b.caps - a.caps || b.kills - a.kills),
      );
      return;
    }
    const order = [...this.tanks].sort((a, b) => {
      if (this.mode === "knockout") return b.kills - a.kills || a.deaths - b.deaths;
      // klassik: tiriklar yuqorida (ko'p yo'q qilgani oldinda), chiqqanlar — oxirgi chiqqani yuqoriroq
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      if (a.alive) return b.kills - a.kills;
      return b.outAt - a.outAt || b.kills - a.kills;
    });
    this.finish(order.map((t) => ({ def: t.seat.def, human: t.seat.human, detail: this.mode === "knockout" ? `{hit}${t.kills}  {down}${t.deaths}` : `{hit}${t.kills}` })));
  }
}
