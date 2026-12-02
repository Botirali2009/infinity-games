import * as Phaser from "phaser";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { TopDownPlayer } from "../../core/TopDownPlayer";
import { FONT } from "../../ui/button";

/**
 * CHICKEN CATCH (tepadan): o'rtadagi arenadan tovuqlarni tut va o'z qo'rangga olib bor.
 * Bir vaqtda 3 tagacha ko'tarasan. Oltin tovuq 3 ball. Bo'sh qo'lli o'yinchi ko'tarib ketayotganni
 * turtsa, tovuqlar tushib qoladi. 60 soniyada eng ko'p ball yig'gan yutadi.
 */

const ROUND_MS = 60_000;
const MAX_CARRY = 3;
const WHITE_COUNT = 12;
const ARENA = { x: 640, y: 372, rx: 215, ry: 160 };
const PEN_HALF = 82;
const CORNERS = [
  { x: 130, y: 595 },
  { x: 1150, y: 595 },
  { x: 130, y: 135 },
  { x: 1150, y: 135 },
];
const PEN_COLOR: Record<string, string> = { bolt: "blue", ray: "red", blaze: "yellow", mint: "green" };

interface Chicken {
  c: Phaser.GameObjects.Container;
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  nextWander: number;
  carrier: Player | null;
  gold: boolean;
  gone: boolean;
}

interface Player {
  seat: Seat;
  p: TopDownPlayer;
  pen: { x: number; y: number };
  score: number;
  load: Chicken[];
  scoreText: Phaser.GameObjects.Text;
  bot?: { next: number; plan: { x: number; y: number }; want: number; skill: number };
  bumpUntil: number;
}

export class ChickenCatchScene extends MatchScene {
  private players: Player[] = [];
  private chickens: Chicken[] = [];
  private timer!: Phaser.GameObjects.Text;
  private nextGold = 0;

  constructor() {
    super("ChickenCatch");
  }

  create() {
    this.players = [];
    this.chickens = [];
    this.nextGold = 12_000;
    this.physics.world.setBounds(0, 0, 1280, 720);

    this.add.tileSprite(0, 0, 1280, 720, "td-tile-grass").setOrigin(0).setTileScale(0.45).setDepth(-10);
    const arena = this.add.image(ARENA.x, ARENA.y, "td-chicken-arena").setDepth(-5);
    arena.setScale(560 / arena.width);
    // bezaklar (to'qnashmaydi)
    const deco: [string, number, number, number, number][] = [
      ["td-chicken-tree", 380, 70, 150, 0],
      ["td-chicken-tree", 900, 660, 150, 40],
      ["td-chicken-hay", 640, 668, 90, 0],
      ["td-chicken-log", 40, 372, 110, 90],
      ["td-chicken-log", 1240, 372, 110, -90],
      ["td-tank-bush", 900, 70, 70, 0],
      ["td-tank-bush", 380, 670, 70, 0],
    ];
    for (const [k, x, y, w, r] of deco) {
      const im = this.add.image(x, y, k).setAngle(r).setDepth(k.endsWith("tree") ? 60 : -4);
      im.setScale(w / im.width);
    }

    const seats = this.seats(4);
    seats.forEach((seat) => {
      const pen = CORNERS[seat.index];
      const penImg = this.add.image(pen.x, pen.y, `td-chicken-pen_${PEN_COLOR[seat.def.id]}`).setDepth(-3);
      penImg.setScale((PEN_HALF * 2 + 20) / penImg.width);
      const scoreText = this.add
        .text(pen.x, pen.y, "0", { fontFamily: FONT, fontSize: "40px", fontStyle: "900", color: "#ffffff", stroke: seat.def.color, strokeThickness: 8 })
        .setOrigin(0.5)
        .setDepth(-2)
        .setAlpha(0.9);
      const start = { x: pen.x + (pen.x < 640 ? 150 : -150), y: pen.y + (pen.y < 360 ? 90 : -90) };
      const tag = seat.human ? `P${seat.human}` : seat.def.name;
      const p = new TopDownPlayer(this, seat.def, start.x, start.y, tag);
      const pl: Player = { seat, p, pen, score: 0, load: [], scoreText, bumpUntil: 0 };
      if (!seat.human) pl.bot = { next: 0, plan: { x: 0, y: 0 }, want: 2, skill: [0.8, 0.65, 0.5][seat.index % 3] };
      this.players.push(pl);
    });
    // o'yinchilar bir-birini itaradi; bo'sh qo'lli turtsa ko'tarayotgani tovuqlarini tushiradi
    for (let i = 0; i < this.players.length; i++)
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i], b = this.players[j];
        this.physics.add.collider(a.p.zone, b.p.zone, () => this.bump(a, b));
      }

    for (let i = 0; i < WHITE_COUNT; i++) this.spawnChicken(false, true);

    this.add.rectangle(640, 34, 130, 46, 0x1a1033, 0.88).setStrokeStyle(3, 0x9b5cff).setDepth(100);
    this.timer = this.add.text(640, 34, "1:00", { fontFamily: FONT, fontSize: "26px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
    this.setupMatch({ x: 735, y: 34 });
  }

  protected onGo() {
    this.players.forEach((pl) => (pl.p.frozen = false));
  }

  // ---------- tovuqlar ----------
  private randomInArena(scale = 1) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * scale;
    return { x: ARENA.x + Math.cos(a) * ARENA.rx * r, y: ARENA.y + Math.sin(a) * ARENA.ry * r };
  }

  private spawnChicken(gold: boolean, instant = false) {
    const pos = this.randomInArena(instant ? 0.9 : 0.4);
    const img = this.add.image(0, 0, gold ? "td-chicken-gold" : "td-chicken-chicken");
    img.setScale(46 / img.width);
    const c = this.add.container(pos.x, pos.y, [img]).setDepth(15);
    if (!instant) {
      c.setScale(0);
      this.tweens.add({ targets: c, scale: 1, duration: 250, ease: "Back.out" });
    }
    this.chickens.push({ c, x: pos.x, y: pos.y, vx: 0, vy: 0, tx: pos.x, ty: pos.y, nextWander: 0, carrier: null, gold, gone: false });
  }

  private clampToArena(ch: Chicken) {
    const dx = (ch.x - ARENA.x) / ARENA.rx, dy = (ch.y - ARENA.y) / ARENA.ry;
    const d = Math.hypot(dx, dy);
    if (d > 0.95) {
      ch.x = ARENA.x + (dx / d) * 0.95 * ARENA.rx;
      ch.y = ARENA.y + (dy / d) * 0.95 * ARENA.ry;
    }
  }

  private updateChickens(time: number, dt: number) {
    for (const ch of this.chickens) {
      if (ch.gone) continue;
      if (ch.carrier) {
        const pl = ch.carrier;
        const i = pl.load.indexOf(ch);
        const back = pl.p.facing + Math.PI;
        const dist = 30 + i * 16;
        ch.x = pl.p.x + Math.cos(back) * dist;
        ch.y = pl.p.y + Math.sin(back) * dist;
        ch.c.setPosition(ch.x, ch.y - 6 - i * 4).setRotation(pl.p.facing + Math.PI / 2).setScale(0.82).setDepth(25 + i);
        continue;
      }
      // qochish: eng yaqin o'yinchi
      let flee: Player | null = null;
      let fd = 120;
      for (const pl of this.players) {
        const d = Math.hypot(pl.p.x - ch.x, pl.p.y - ch.y);
        if (d < fd) {
          fd = d;
          flee = pl;
        }
      }
      let speed = 70;
      if (flee) {
        const a = Math.atan2(ch.y - flee.p.y, ch.x - flee.p.x) + (Math.random() - 0.5) * 0.6;
        ch.tx = ch.x + Math.cos(a) * 60;
        ch.ty = ch.y + Math.sin(a) * 60;
        speed = ch.gold ? 165 : 140;
      } else if (time > ch.nextWander) {
        const t = this.randomInArena(0.9);
        ch.tx = t.x;
        ch.ty = t.y;
        ch.nextWander = time + 1200 + Math.random() * 2200;
      }
      const dx = ch.tx - ch.x, dy = ch.ty - ch.y;
      const d = Math.hypot(dx, dy);
      if (d > 4) {
        ch.vx += ((dx / d) * speed - ch.vx) * Math.min(1, dt * 6);
        ch.vy += ((dy / d) * speed - ch.vy) * Math.min(1, dt * 6);
      } else {
        ch.vx *= 0.8;
        ch.vy *= 0.8;
      }
      ch.x += ch.vx * dt;
      ch.y += ch.vy * dt;
      this.clampToArena(ch);
      const moving = Math.hypot(ch.vx, ch.vy) > 15;
      const bob = moving ? 1 + Math.abs(Math.sin(time / 70 + ch.tx)) * 0.08 : 1;
      ch.c.setPosition(ch.x, ch.y).setScale(bob).setDepth(15);
      if (moving) ch.c.setRotation(Math.atan2(ch.vy, ch.vx) + Math.PI / 2);
    }
  }

  // ---------- qoidalar ----------
  private bump(a: Player, b: Player) {
    const t = this.clock;
    if (!this.running || this.ended) return;
    for (const [hitter, carrier] of [
      [a, b],
      [b, a],
    ] as const) {
      if (carrier.load.length === 0 || hitter.load.length > 0 || t < carrier.bumpUntil || t < hitter.p.stunUntil) continue;
      const v = Math.hypot(hitter.p.body.velocity.x, hitter.p.body.velocity.y);
      if (v < 120) continue;
      carrier.bumpUntil = t + 1200;
      carrier.p.stun(t, 650, hitter.p.x, hitter.p.y, 420);
      this.dropAll(carrier);
      this.cameras.main.shake(80, 0.004);
      const fx = this.add.image((a.p.x + b.p.x) / 2, (a.p.y + b.p.y) / 2, "a-hit").setDepth(50).setScale(0.3);
      this.tweens.add({ targets: fx, scale: 0.6, alpha: 0, duration: 300, onComplete: () => fx.destroy() });
    }
  }

  private dropAll(pl: Player) {
    for (const ch of pl.load) {
      ch.carrier = null;
      const t = this.randomInArena(0.8);
      ch.tx = t.x;
      ch.ty = t.y;
      ch.vx = (Math.random() - 0.5) * 300;
      ch.vy = (Math.random() - 0.5) * 300;
      ch.nextWander = this.clock + 800;
    }
    pl.load = [];
    const f = this.add.image(pl.p.x, pl.p.y, "td-chicken-feathers").setDepth(50).setScale(0.25);
    this.tweens.add({ targets: f, scale: 0.45, alpha: 0, y: pl.p.y - 30, duration: 500, onComplete: () => f.destroy() });
  }

  private inPen(pl: Player) {
    return Math.abs(pl.p.x - pl.pen.x) < PEN_HALF && Math.abs(pl.p.y - pl.pen.y) < PEN_HALF;
  }

  private rules(time: number) {
    for (const pl of this.players) {
      if (time < pl.p.stunUntil) continue;
      // tutish
      if (pl.load.length < MAX_CARRY && !this.inPen(pl)) {
        for (const ch of this.chickens) {
          if (ch.gone || ch.carrier) continue;
          if (Math.hypot(ch.x - pl.p.x, ch.y - pl.p.y) < 40) {
            ch.carrier = pl;
            pl.load.push(ch);
            if (pl.load.length >= MAX_CARRY) break;
          }
        }
      }
      // qo'raga topshirish
      if (pl.load.length && this.inPen(pl)) {
        let gained = 0;
        for (const ch of pl.load) {
          gained += ch.gold ? 3 : 1;
          ch.gone = true;
          ch.carrier = null;
          this.tweens.add({
            targets: ch.c,
            x: pl.pen.x + (Math.random() - 0.5) * 80,
            y: pl.pen.y + (Math.random() - 0.5) * 80,
            scale: 0.7,
            duration: 300,
            onComplete: () => this.tweens.add({ targets: ch.c, alpha: 0, duration: 600, delay: 900, onComplete: () => ch.c.destroy() }),
          });
          if (!ch.gold) this.time.delayedCall(1200, () => !this.ended && this.spawnChicken(false));
        }
        pl.load = [];
        pl.score += gained;
        pl.scoreText.setText(String(pl.score));
        this.tweens.add({ targets: pl.scoreText, scale: 1.4, duration: 120, yoyo: true });
        const t = this.add
          .text(pl.pen.x, pl.pen.y - 50, `+${gained}`, { fontFamily: FONT, fontSize: "30px", fontStyle: "900", color: "#ffffff", stroke: pl.seat.def.color, strokeThickness: 7 })
          .setOrigin(0.5)
          .setDepth(80);
        this.tweens.add({ targets: t, y: pl.pen.y - 100, alpha: 0, duration: 800, onComplete: () => t.destroy() });
      }
    }
    this.chickens = this.chickens.filter((c) => !c.gone || c.c.active);
    // oltin tovuq
    if (time - this.startAt > this.nextGold && !this.chickens.some((c) => c.gold && !c.gone)) {
      this.spawnChicken(true);
      this.nextGold = time - this.startAt + 15_000;
    }
  }

  // ---------- botlar ----------
  private think(pl: Player, time: number): { x: number; y: number } {
    const bot = pl.bot!;
    if (time < bot.next) return bot.plan;
    bot.next = time + 110 + Math.random() * 120 * (1 - bot.skill);
    const left = ROUND_MS - this.elapsed();
    const carryingGold = pl.load.some((c) => c.gold);
    let target: { x: number; y: number } | null = null;

    if (pl.load.length >= bot.want || carryingGold || (pl.load.length > 0 && left < 9000)) {
      target = pl.pen;
    } else {
      // ko'tarib ketayotgan raqibni turtish
      if (pl.load.length === 0 && Math.random() < bot.skill * 0.6) {
        const prey = this.players.find((o) => o !== pl && o.load.length >= 2 && Math.hypot(o.p.x - pl.p.x, o.p.y - pl.p.y) < 170);
        if (prey) target = { x: prey.p.x, y: prey.p.y };
      }
      if (!target) {
        let best = Infinity;
        for (const ch of this.chickens) {
          if (ch.gone || ch.carrier) continue;
          const d = Math.hypot(ch.x - pl.p.x, ch.y - pl.p.y) - (ch.gold ? 220 : 0);
          if (d < best) {
            best = d;
            target = { x: ch.x + ch.vx * 0.25, y: ch.y + ch.vy * 0.25 };
          }
        }
      }
    }
    if (pl.load.length === 0) bot.want = 1 + Math.floor(Math.random() * MAX_CARRY);
    if (!target) return (bot.plan = { x: 0, y: 0 });
    const dx = target.x - pl.p.x, dy = target.y - pl.p.y;
    const d = Math.hypot(dx, dy) || 1;
    const noise = (1 - bot.skill) * 0.5;
    bot.plan = { x: dx / d + (Math.random() - 0.5) * noise, y: dy / d + (Math.random() - 0.5) * noise };
    return bot.plan;
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const idle = { x: 0, y: 0 };
    for (const pl of this.players) {
      const live = this.running && !this.ended;
      const dir = !live ? idle : pl.seat.human ? this.input2.vec(pl.seat.human) : this.think(pl, time);
      // ko'tarilgan har bir tovuq biroz sekinlashtiradi
      pl.p.update(time, dt, dir, 1 - pl.load.length * 0.07);
    }
    this.updateChickens(time, dt);
    if (!this.running || this.ended) return;
    this.rules(time);

    const left = Math.max(0, ROUND_MS - this.elapsed());
    const s = Math.ceil(left / 1000);
    this.timer.setText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`).setColor(s <= 10 ? "#ff6b6b" : "#ffffff");
    if (left <= 0) this.end();
  }

  private end() {
    const order = [...this.players].sort((a, b) => b.score - a.score);
    this.players.forEach((pl) => (pl.p.frozen = true));
    this.finish(order.map((pl) => ({ def: pl.seat.def, human: pl.seat.human, detail: `${pl.score} ball` })));
  }
}
