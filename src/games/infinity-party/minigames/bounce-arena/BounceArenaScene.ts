import * as Phaser from "phaser";
import { CHARACTERS, getCharacter, type CharacterId } from "../../config/characters";
import { countdown, HumanInput, showResults, type MatchConfig } from "../../core/match";
import { Runner, type InputState } from "../../core/Runner";
import { RIG_METRICS } from "../../config/rig.generated";
import { FONT } from "../../ui/button";

/**
 * BOUNCE ARENA: bitta ekranli arena. 60 soniyada eng ko'p tanga yig'gan yutadi.
 * Batutlar baland uchiradi, raqibning boshiga sakrasang u bitta tangasini tushirib yuboradi.
 */

const W = 1280;
const FLOOR = 640;
const ROUND_MS = 60_000;
const TRAMPOLINE_VY = -1250;
const STOMP_VY = -760;
const COINS_ON_FIELD = 4;

const PLATFORMS = [
  { x: 290, y: 480, w: 240 },
  { x: 750, y: 480, w: 240 },
  { x: 520, y: 340, w: 240 },
  { x: 100, y: 230, w: 210 },
  { x: 970, y: 230, w: 210 },
  { x: 540, y: 175, w: 200 },
];
const TRAMPOLINES = [
  { x: 120, w: 130 },
  { x: 1030, w: 130 },
];
// tanga chiqadigan joylar (platformalar ustida va pol bo'ylab)
const SPOTS = [
  ...PLATFORMS.flatMap((p) => [
    { x: p.x + p.w * 0.3, y: p.y - 40 },
    { x: p.x + p.w * 0.7, y: p.y - 40 },
  ]),
  { x: 400, y: FLOOR - 40 },
  { x: 640, y: FLOOR - 40 },
  { x: 880, y: FLOOR - 40 },
  { x: 185, y: 380 },
  { x: 1095, y: 380 },
];

interface Player {
  runner: Runner;
  human: 0 | 1 | 2;
  score: number;
  bot?: ArenaBot;
}

interface Coin {
  x: number;
  y: number;
  value: number;
  sprite: Phaser.GameObjects.Container;
}

export class BounceArenaScene extends Phaser.Scene {
  private cfg!: MatchConfig;
  private players: Player[] = [];
  private coins: Coin[] = [];
  private human!: HumanInput;
  private running = false;
  private ended = false;
  private startAt = 0;
  private hud!: { timer: Phaser.GameObjects.Text; scores: Phaser.GameObjects.Text[] };

  constructor() {
    super("BounceArena");
  }

  init(data: MatchConfig) {
    this.cfg = data;
    this.players = [];
    this.coins = [];
    this.running = false;
    this.ended = false;
  }

  create() {
    this.physics.world.setBounds(0, -600, W, 720 + 600);
    this.drawArena();
    const solids = this.buildSolids();
    this.buildPlayers(solids);
    this.buildHud();
    this.human = new HumanInput(this, this.cfg.mode, () => this.toMenu());
    for (let i = 0; i < COINS_ON_FIELD; i++) this.spawnCoin();
    countdown(this, () => {
      this.running = true;
      this.startAt = this.time.now;
      this.players.forEach((p) => (p.runner.frozen = false));
    });
  }

  // ---------- arena ----------
  private drawArena() {
    const g = this.add.graphics().setDepth(-10);
    g.fillGradientStyle(0x3fa9ff, 0x3fa9ff, 0xbfe9ff, 0xbfe9ff, 1).fillRect(0, 0, W, 720);
    // tribunalar
    g.fillStyle(0x3d2280).fillRect(0, 300, W, 340);
    g.fillStyle(0x7b4bd6).fillRect(0, 300, W, 18);
    const crowd = [0xf04452, 0xffcc00, 0x22cc4d, 0x1769ff, 0xffffff, 0xff7ac1];
    for (let row = 0; row < 7; row++) {
      for (let x = 14 + (row % 2) * 16; x < W; x += 32) {
        g.fillStyle(crowd[(x * 7 + row * 13) % crowd.length], 0.35).fillCircle(x, 336 + row * 42, 9);
      }
    }
    // bayroqlar
    for (let x = 60; x < W; x += 240) {
      g.fillStyle(0x3d2280).fillRect(x, 220, 5, 80);
      g.fillStyle([0xff4fa3, 0x9b5cff, 0x1769ff][(x / 240) % 3 | 0]).fillTriangle(x + 5, 222, x + 55, 238, x + 5, 254);
    }
    // pol
    g.fillStyle(0x3d2280).fillRect(0, FLOOR, W, 80);
    g.fillStyle(0xe0a020).fillRect(0, FLOOR, W, 22);
    g.fillStyle(0xffc93c).fillRect(0, FLOOR, W, 16);
    // platformalar
    for (const p of PLATFORMS) {
      g.fillStyle(0x5a33a8).fillRoundedRect(p.x, p.y + 6, p.w, 26, 10);
      g.fillStyle(0xffc93c).fillRoundedRect(p.x, p.y, p.w, 18, 8);
      g.fillStyle(0xffffff, 0.35).fillRoundedRect(p.x + 8, p.y + 3, p.w - 16, 4, 2);
    }
    // batutlar
    for (const t of TRAMPOLINES) {
      g.fillStyle(0x3d2280).fillRect(t.x + 8, FLOOR - 26, 8, 26).fillRect(t.x + t.w - 16, FLOOR - 26, 8, 26);
      g.fillStyle(0xff4fa3).fillRoundedRect(t.x, FLOOR - 34, t.w, 16, 8);
      g.fillStyle(0xffffff, 0.8);
      for (let x = t.x + 14; x < t.x + t.w - 10; x += 22) g.fillTriangle(x, FLOOR - 22, x + 7, FLOOR - 31, x + 14, FLOOR - 22);
    }
  }

  private buildSolids() {
    const group = this.physics.add.staticGroup();
    const add = (x: number, y: number, w: number, h: number, oneWay: boolean) => {
      const r = this.add.rectangle(x + w / 2, y + h / 2, w, h).setVisible(false);
      group.add(r);
      const b = r.body as Phaser.Physics.Arcade.StaticBody;
      if (oneWay) {
        b.checkCollision.down = false;
        b.checkCollision.left = false;
        b.checkCollision.right = false;
      }
    };
    add(-50, FLOOR, W + 100, 200, false);
    add(-60, -600, 60, 1400, false);
    add(W, -600, 60, 1400, false);
    for (const p of PLATFORMS) add(p.x, p.y, p.w, 18, true);
    return group;
  }

  private buildPlayers(solids: Phaser.Physics.Arcade.StaticGroup) {
    const humans: { id: CharacterId; slot: 1 | 2 }[] = [{ id: this.cfg.p1, slot: 1 }];
    if (this.cfg.mode === "duo") humans.push({ id: this.cfg.p2, slot: 2 });
    const taken = new Set(humans.map((h) => h.id));
    const bots = CHARACTERS.filter((c) => !taken.has(c.id)).slice(0, 4 - humans.length);
    const all = [...humans.map((h) => ({ id: h.id, human: h.slot as 0 | 1 | 2 })), ...bots.map((b) => ({ id: b.id, human: 0 as const }))];
    const xs = [360, 920, 560, 720];
    all.forEach((e, i) => {
      const tag = e.human ? `P${e.human}` : getCharacter(e.id).name;
      const runner = new Runner(this, getCharacter(e.id), xs[i], FLOOR - 41, tag);
      runner.facing = xs[i] < W / 2 ? 1 : -1;
      this.physics.add.collider(runner.zone, solids);
      const p: Player = { runner, human: e.human, score: 0 };
      if (!e.human) p.bot = new ArenaBot(p, () => this.coins, () => this.players, [0.85, 0.7, 0.55][i % 3]);
      this.players.push(p);
    });
  }

  private buildHud() {
    const n = this.players.length;
    const scores = this.players.map((p, i) => {
      const x = 640 + (i - (n - 1) / 2) * 170;
      this.add.rectangle(x, 40, 150, 52, 0x1a1033, 0.88).setStrokeStyle(3, p.runner.def.tint).setDepth(100);
      const m = RIG_METRICS[p.runner.def.id].body;
      this.add.image(x - 46, 40, `${p.runner.def.id}-body`).setOrigin(m.cx / m.w, m.cy / m.h).setScale(18 / m.r).setDepth(101);
      this.add.text(x - 20, 28, p.human ? `P${p.human}` : p.runner.def.name, { fontFamily: FONT, fontSize: "12px", fontStyle: "900", color: p.runner.def.color }).setDepth(101);
      return this.add.text(x - 20, 40, "0", { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: "#ffffff" }).setDepth(101);
    });
    this.add.rectangle(1256, 18, 120, 44, 0x1a1033, 0.88).setOrigin(1, 0).setStrokeStyle(3, 0x9b5cff).setDepth(100);
    const timer = this.add.text(1196, 40, "1:00", { fontFamily: FONT, fontSize: "26px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
    this.add.text(24, 26, "BOUNCE ARENA", { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color: "#ffffff", stroke: "#3d2280", strokeThickness: 6 }).setDepth(100);
    this.hud = { timer, scores };
  }

  // ---------- tangalar ----------
  private spawnCoin(at?: { x: number; y: number }) {
    const free = SPOTS.filter((s) => !this.coins.some((c) => Math.abs(c.x - s.x) < 50 && Math.abs(c.y - s.y) < 50));
    const spot = at ?? Phaser.Utils.Array.GetRandom(free.length ? free : SPOTS);
    const star = !at && Math.random() < 0.12 && !this.coins.some((c) => c.value > 1);
    const value = star ? 3 : 1;
    const g = this.add.graphics();
    if (star) {
      g.fillStyle(0xff4fa3).fillPoints(starPoints(0, 0, 22, 10), true);
      g.lineStyle(3, 0xffffff).strokePoints(starPoints(0, 0, 22, 10), true);
    } else {
      g.fillStyle(0xe09a10).fillCircle(0, 2, 16);
      g.fillStyle(0xffc93c).fillCircle(0, 0, 16);
      g.lineStyle(3, 0xfff1b8).strokeCircle(0, 0, 11);
    }
    const label = this.add.text(0, 0, star ? "3" : "∞", { fontFamily: FONT, fontSize: star ? "16px" : "14px", fontStyle: "900", color: star ? "#ffffff" : "#8a5a00" }).setOrigin(0.5);
    const sprite = this.add.container(spot.x, spot.y, [g, label]).setDepth(8).setScale(0);
    this.tweens.add({ targets: sprite, scale: 1, duration: 220, ease: "Back.out" });
    this.tweens.add({ targets: sprite, y: spot.y - 8, duration: 700, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    this.coins.push({ x: spot.x, y: spot.y, value, sprite });
  }

  private collect(p: Player, c: Coin) {
    this.coins = this.coins.filter((x) => x !== c);
    c.sprite.destroy();
    p.score += c.value;
    this.floatText(c.x, c.y, `+${c.value}`, p.runner.def.color);
    this.time.delayedCall(500, () => !this.ended && this.spawnCoin());
  }

  private floatText(x: number, y: number, s: string, color: string) {
    const t = this.add.text(x, y, s, { fontFamily: FONT, fontSize: "26px", fontStyle: "900", color, stroke: "#1a1033", strokeThickness: 6 }).setOrigin(0.5).setDepth(50);
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, duration: 700, onComplete: () => t.destroy() });
  }

  // ---------- kadr ----------
  update(time: number, deltaMs: number) {
    const dt = Math.min(deltaMs, 50) / 1000;
    const idle: InputState = { left: false, right: false, jump: false };
    for (const p of this.players) {
      const input = !this.running || this.ended ? idle : p.human ? this.human.read(p.human) : p.bot!.think(time);
      p.runner.update(time, dt, input);
    }
    if (!this.running || this.ended) return;

    for (const p of this.players) {
      const b = p.runner.body;
      // batut
      if (p.runner.grounded && b.bottom >= FLOOR - 2 && TRAMPOLINES.some((t) => b.center.x > t.x + 6 && b.center.x < t.x + t.w - 6)) {
        p.runner.launch(time, TRAMPOLINE_VY);
      }
      // tanga
      for (const c of [...this.coins]) {
        const dx = b.center.x - c.x, dy = b.center.y - c.y;
        if (dx * dx + dy * dy < 48 * 48) this.collect(p, c);
      }
    }
    this.stomps(time);

    const left = Math.max(0, ROUND_MS - (time - this.startAt));
    const s = Math.ceil(left / 1000);
    this.hud.timer.setText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`).setColor(s <= 10 ? "#ff6b6b" : "#ffffff");
    this.players.forEach((p, i) => this.hud.scores[i].setText(String(p.score)));
    if (left <= 0) this.end();
  }

  /** Raqibning boshiga tushish: tepadagi sakraydi, pastdagi gangib, bitta tangasini tushiradi. */
  private stomps(time: number) {
    for (const a of this.players) {
      const ab = a.runner.body;
      if (ab.velocity.y < 120) continue;
      for (const v of this.players) {
        if (v === a || time < v.runner.stunUntil) continue;
        const vb = v.runner.body;
        const overX = Math.abs(ab.center.x - vb.center.x) < 38;
        const onHead = ab.bottom >= vb.top - 4 && ab.bottom <= vb.top + 24;
        if (!overX || !onHead) continue;
        a.runner.launch(time, STOMP_VY);
        v.runner.stunUntil = time + 700;
        v.runner.body.setVelocityX(0);
        this.cameras.main.shake(90, 0.004);
        if (v.score > 0) {
          v.score -= 1;
          this.floatText(vb.center.x, vb.top - 20, "-1", "#ff6b6b");
          this.spawnCoin({ x: Phaser.Math.Clamp(vb.center.x + Phaser.Math.Between(-90, 90), 40, W - 40), y: Math.min(vb.top - 30, FLOOR - 40) });
        }
      }
    }
  }

  private end() {
    if (this.ended) return;
    this.ended = true;
    const order = [...this.players].sort((a, b) => b.score - a.score);
    order.forEach((p, i) => p.runner.celebrate(i === 0 || p.score === order[0].score));
    showResults(
      this,
      order.map((p) => ({ def: p.runner.def, human: p.human, detail: `${p.score} ball` })),
      this.cfg.mode,
      () => this.scene.restart(this.cfg),
      () => this.toMenu(),
    );
  }

  private toMenu() {
    this.scene.start("Menu", this.cfg);
  }
}

function starPoints(cx: number, cy: number, outer: number, inner: number) {
  const pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(new Phaser.Math.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
  }
  return pts;
}

/** Arena boti: eng yaqin tangaga boradi, baland joyga batut orqali chiqadi, imkon bo'lsa boshga sakraydi. */
class ArenaBot {
  private next = 0;
  private plan: InputState = { left: false, right: false, jump: false };
  private jumpUntil = 0;

  constructor(
    private me: Player,
    private coins: () => Coin[],
    private players: () => Player[],
    private skill: number,
  ) {}

  think(time: number): InputState {
    if (time < this.next) return { ...this.plan, jump: time < this.jumpUntil };
    this.next = time + 60 + (1 - this.skill) * 140 * Math.random();
    const r = this.me.runner;
    const b = r.body;
    const x = b.center.x, feet = b.bottom;

    // nishon: eng arzon tanga (balandlik qimmatroq)
    const list = this.coins();
    let target = list[0];
    let best = Infinity;
    for (const c of list) {
      const cost = Math.abs(c.x - x) + Math.max(0, feet - c.y) * 1.6 - (c.value > 1 ? 200 : 0);
      if (cost < best) {
        best = cost;
        target = c;
      }
    }
    let tx = target ? target.x : W / 2;
    const rise = target ? feet - target.y : 0;
    let jump = false;

    // juda baland: batutga boramiz
    if (target && rise > 230 && r.grounded && feet >= FLOOR - 2) {
      const t = TRAMPOLINES.reduce((a, c) => (Math.abs(c.x + c.w / 2 - x) < Math.abs(a.x + a.w / 2 - x) ? c : a));
      tx = t.x + t.w / 2;
    } else if (target && r.grounded && rise > 40 && Math.abs(target.x - x) < 170) {
      jump = true;
    }

    // havodagi pastda turgan raqib → boshiga tushish
    if (!r.grounded && b.velocity.y > 0 && Math.random() < this.skill) {
      const prey = this.players().find((p) => p !== this.me && p.runner.body.top > feet && p.runner.body.top - feet < 160 && Math.abs(p.runner.body.center.x - x) < 120);
      if (prey) tx = prey.runner.body.center.x;
    }

    if (r.body.blocked.left || r.body.blocked.right) jump = true;
    if (Math.random() < 0.01) jump = true;

    const dx = tx - x;
    this.plan = { left: dx < -14, right: dx > 14, jump: false };
    if (jump && r.grounded) this.jumpUntil = time + 260;
    return { ...this.plan, jump: time < this.jumpUntil };
  }
}
