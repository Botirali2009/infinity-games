import * as Phaser from "phaser";
import { botSkill } from "../../core/match";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { TopDownPlayer } from "../../core/TopDownPlayer";
import { FONT } from "../../ui/button";

/**
 * CHICKEN CATCH (tepadan, Stickman Party uslubida):
 * - O'rtada devor bilan o'ralgan katta arena, 4 ta kirish joyi. Devordan o'tib bo'lmaydi.
 * - Har burchakda o'yinchining qo'rasi (devori bor, arena tomonida ochiq joyi bor).
 * - Tovuqlar soni o'zgarmaydi: boshida 16 oq + 1 oltin (3 ball). Tovuqlar arenadan chiqmaydi.
 * - Bir vaqtda faqat bitta tovuq, qo'lda ko'tariladi. Bo'sh qo'lli o'yinchi turtsa, tovuq qochib ketadi.
 * - Hamma tovuq qo'ralarga olib borilganda yoki 2 daqiqa o'tganda o'yin tugaydi.
 */

const ROUND_MS = 120_000;
const WHITE = 16;
const C = { x: 640, y: 372 };
const R = 268; // arena radiusi (ichki)
const GAP_HALF = 0.17; // kirish joyining yarim kengligi (radian)
// P1 pastki chap, P2 pastki o'ng, P3 yuqori chap, P4 yuqori o'ng
const GAP_ANGLES = [Math.PI * 0.75, Math.PI * 0.25, -Math.PI * 0.75, -Math.PI * 0.25];
const PEN = 220;
const PEN_POS = [
  { x: 150, y: 720 - 24 - PEN },
  { x: 1280 - 150 - PEN, y: 720 - 24 - PEN },
  { x: 150, y: 24 },
  { x: 1280 - 150 - PEN, y: 24 },
];
const WOOD = 0x9a6233;
const WOOD_DARK = 0x6b3f1d;

interface Chicken {
  c: Phaser.GameObjects.Container;
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  nextWander: number;
  holder: Player | null;
  pen: Player | null;
  gold: boolean;
}

interface Player {
  seat: Seat;
  p: TopDownPlayer;
  pen: { x: number; y: number; w: number; h: number };
  score: number;
  held: Chicken | null;
  scoreText: Phaser.GameObjects.Text;
  bumpUntil: number;
  bot?: { next: number; plan: { x: number; y: number }; skill: number };
}

const angDiff = (a: number, b: number) => Math.abs(Phaser.Math.Angle.Wrap(a - b));

export class ChickenCatchScene extends MatchScene {
  private players: Player[] = [];
  private chickens: Chicken[] = [];
  private walls!: Phaser.Physics.Arcade.StaticGroup;
  private timer!: Phaser.GameObjects.Text;
  private left!: Phaser.GameObjects.Text;

  constructor() {
    super("ChickenCatch");
  }

  create() {
    this.players = [];
    this.chickens = [];
    this.physics.world.setBounds(0, 0, 1280, 720);
    this.walls = this.physics.add.staticGroup();

    this.add.tileSprite(0, 0, 1280, 720, "td-tile-grass").setOrigin(0).setTileScale(0.45).setDepth(-20);
    this.drawArena();

    this.seats(4).forEach((seat) => {
      const pos = PEN_POS[seat.index];
      const pen = { x: pos.x, y: pos.y, w: PEN, h: PEN };
      this.drawPen(seat, pen);
      const ga = GAP_ANGLES[seat.index];
      const scoreText = this.add
        .text(pen.x + PEN / 2, pen.y + PEN / 2, "0", { fontFamily: FONT, fontSize: "46px", fontStyle: "900", color: "#ffffff", stroke: seat.def.color, strokeThickness: 9 })
        .setOrigin(0.5)
        .setDepth(-2)
        .setAlpha(0.85);
      // boshlanish: arena ichida, o'z kirish joyi yonida
      const start = { x: C.x + Math.cos(ga) * (R - 90), y: C.y + Math.sin(ga) * (R - 90) };
      const tag = seat.human ? `P${seat.human}` : seat.def.name;
      const p = new TopDownPlayer(this, seat.def, start.x, start.y, tag, 54);
      p.facing = ga + Math.PI;
      this.physics.add.collider(p.zone, this.walls);
      const pl: Player = { seat, p, pen, score: 0, held: null, scoreText, bumpUntil: 0 };
      if (!seat.human) pl.bot = { next: 0, plan: { x: 0, y: 0 }, skill: botSkill(this.cfg, seat.index) };
      this.players.push(pl);
    });
    for (let i = 0; i < this.players.length; i++)
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i], b = this.players[j];
        this.physics.add.collider(a.p.zone, b.p.zone, () => this.bump(a, b));
      }

    for (let i = 0; i < WHITE; i++) this.spawnChicken(false);
    this.spawnChicken(true);

    this.add.rectangle(640, 34, 130, 44, 0x1a1033, 0.9).setStrokeStyle(3, 0x9b5cff).setDepth(100);
    this.timer = this.add.text(640, 34, "2:00", { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
    this.left = this.add.text(640, 70, "", { fontFamily: FONT, fontSize: "14px", fontStyle: "900", color: "#ffffff", backgroundColor: "#1a1033cc", padding: { x: 8, y: 2 } }).setOrigin(0.5).setDepth(101);
    this.setupMatch({ x: 735, y: 34 });
  }

  protected onGo() {
    this.players.forEach((pl) => (pl.p.frozen = false));
  }

  // ---------- maydon ----------
  private isGap(a: number) {
    return GAP_ANGLES.some((g) => angDiff(a, g) < GAP_HALF);
  }

  private drawArena() {
    // tuproq doira
    const dirt = this.add.tileSprite(C.x, C.y, R * 2 + 40, R * 2 + 40, "td-tile-dirt").setTileScale(0.5).setDepth(-15);
    const mask = this.make.graphics({}, false).fillCircle(C.x, C.y, R + 10);
    dirt.setMask(mask.createGeometryMask());
    const g = this.add.graphics().setDepth(-6);
    g.lineStyle(10, 0x5f8f2e, 0.5).strokeCircle(C.x, C.y, R + 14);

    // devor: kirish joylaridan tashqari, ikki qator yog'och va ustunlar
    const FR = R + 10;
    const steps = 72;
    const pts: { a: number; x: number; y: number }[] = [];
    for (let i = 0; i < steps; i++) {
      const a = -Math.PI + (i / steps) * Math.PI * 2;
      pts.push({ a, x: C.x + Math.cos(a) * FR, y: C.y + Math.sin(a) * FR });
    }
    for (let i = 0; i < steps; i++) {
      const p = pts[i], q = pts[(i + 1) % steps];
      if (this.isGap(p.a) || this.isGap(q.a)) continue;
      g.lineStyle(9, WOOD_DARK).lineBetween(p.x, p.y, q.x, q.y);
      g.lineStyle(5, WOOD).lineBetween(p.x, p.y, q.x, q.y);
      this.wallBlock((p.x + q.x) / 2, (p.y + q.y) / 2, 16);
      this.wallBlock(p.x, p.y, 16);
    }
    for (let i = 0; i < steps; i += 3) {
      const p = pts[i];
      if (this.isGap(p.a)) continue;
      g.fillStyle(WOOD_DARK).fillCircle(p.x, p.y + 2, 10);
      g.fillStyle(WOOD).fillCircle(p.x, p.y, 9);
      g.fillStyle(0xc89058).fillCircle(p.x - 2, p.y - 2, 4);
    }
    // kirish joyi chetlaridagi ustunlar
    for (const ga of GAP_ANGLES)
      for (const s of [-1, 1]) {
        const a = ga + s * GAP_HALF;
        const x = C.x + Math.cos(a) * FR, y = C.y + Math.sin(a) * FR;
        g.fillStyle(WOOD_DARK).fillCircle(x, y + 2, 12);
        g.fillStyle(WOOD).fillCircle(x, y, 11);
        this.wallBlock(x, y, 22);
      }
    // bezaklar
    const deco: [string, number, number, number][] = [
      ["td-chicken-tree", 70, 360, 140],
      ["td-chicken-tree", 1210, 360, 140],
      ["td-chicken-hay", 640, 690, 70],
      ["td-chicken-log", 980, 690, 90],
      ["td-chicken-log", 300, 690, 90],
    ];
    for (const [k, x, y, w] of deco) {
      const im = this.add.image(x, y, k).setDepth(k.endsWith("tree") ? 60 : -4);
      im.setScale(w / im.width);
    }
  }

  private wallBlock(x: number, y: number, size: number) {
    const r = this.add.rectangle(x, y, size, size).setVisible(false);
    this.walls.add(r);
  }

  /** Qo'ra: rangli devor, arena tomonidagi burchakda ochiq joy. */
  private drawPen(seat: Seat, pen: { x: number; y: number; w: number; h: number }) {
    const g = this.add.graphics().setDepth(-5);
    g.fillStyle(0x7a5530, 0.35).fillRoundedRect(pen.x, pen.y, pen.w, pen.h, 16);
    const openRight = pen.x < 640; // qo'ra chapda → arena o'ng tomonda
    const openBottom = pen.y < 360; // qo'ra yuqorida → arena pastda
    const x0 = pen.x, y0 = pen.y, x1 = pen.x + pen.w, y1 = pen.y + pen.h;
    const OPEN = 140;
    const segs: [number, number, number, number][] = [];
    const outerV = openRight ? x0 : x1;
    const outerH = openBottom ? y0 : y1;
    segs.push([outerV, y0, outerV, y1], [x0, outerH, x1, outerH]);
    const innerV = openRight ? x1 : x0;
    const innerH = openBottom ? y1 : y0;
    // arena tomonidagi ikki devor qisqa: burchakda keng ochiq joy qoladi
    if (openBottom) segs.push([innerV, y0, innerV, y1 - OPEN]);
    else segs.push([innerV, y0 + OPEN, innerV, y1]);
    if (openRight) segs.push([x0, innerH, x1 - OPEN, innerH]);
    else segs.push([x0 + OPEN, innerH, x1, innerH]);
    for (const [ax, ay, bx, by] of segs) {
      g.lineStyle(14, WOOD_DARK).lineBetween(ax, ay, bx, by);
      g.lineStyle(9, seat.def.tint).lineBetween(ax, ay, bx, by);
      const len = Math.hypot(bx - ax, by - ay);
      const n = Math.max(1, Math.round(len / 55));
      for (let i = 0; i <= n; i++) {
        const px = ax + ((bx - ax) * i) / n, py = ay + ((by - ay) * i) / n;
        g.fillStyle(WOOD_DARK).fillCircle(px, py + 2, 11);
        g.fillStyle(WOOD).fillCircle(px, py, 10);
        g.fillStyle(0xc89058).fillCircle(px - 2, py - 2, 4);
      }
      const k = Math.ceil(len / 16);
      for (let i = 0; i <= k; i++) this.wallBlock(ax + ((bx - ax) * i) / k, ay + ((by - ay) * i) / k, 16);
    }
  }

  // ---------- tovuqlar ----------
  private randomInArena(scale = 1) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * (R - 40) * scale;
    return { x: C.x + Math.cos(a) * r, y: C.y + Math.sin(a) * r };
  }

  private spawnChicken(gold: boolean) {
    const pos = this.randomInArena(0.85);
    const img = this.add.image(0, 0, gold ? "td-chicken-gold" : "td-chicken-chicken");
    img.setScale((gold ? 48 : 42) / img.width);
    const c = this.add.container(pos.x, pos.y, [img]).setDepth(15);
    this.chickens.push({ c, x: pos.x, y: pos.y, vx: 0, vy: 0, tx: pos.x, ty: pos.y, nextWander: 0, holder: null, pen: null, gold });
  }

  /** Tovuq o'z hududidan chiqmaydi: arena doirasi yoki qo'ra to'rtburchagi. */
  private confine(ch: Chicken) {
    if (ch.pen) {
      const pen = ch.pen.pen;
      ch.x = Phaser.Math.Clamp(ch.x, pen.x + 28, pen.x + pen.w - 28);
      ch.y = Phaser.Math.Clamp(ch.y, pen.y + 28, pen.y + pen.h - 28);
      return;
    }
    const dx = ch.x - C.x, dy = ch.y - C.y;
    const d = Math.hypot(dx, dy);
    const lim = R - 24;
    if (d > lim) {
      ch.x = C.x + (dx / d) * lim;
      ch.y = C.y + (dy / d) * lim;
    }
  }

  private updateChickens(time: number, dt: number) {
    for (const ch of this.chickens) {
      if (ch.holder) {
        const p = ch.holder.p;
        ch.x = p.x + Math.cos(p.facing) * 34;
        ch.y = p.y + Math.sin(p.facing) * 34;
        ch.c.setPosition(ch.x, ch.y).setRotation(p.facing + Math.PI / 2).setScale(0.9).setDepth(26);
        continue;
      }
      let speed = ch.pen ? 35 : 70;
      let fleeing = false;
      if (!ch.pen) {
        let near: Player | null = null;
        let nd = 135;
        for (const pl of this.players) {
          if (pl.held) continue; // qo'li band o'yinchidan qochmaydi
          const d = Math.hypot(pl.p.x - ch.x, pl.p.y - ch.y);
          if (d < nd) {
            nd = d;
            near = pl;
          }
        }
        if (near) {
          const a = Math.atan2(ch.y - near.p.y, ch.x - near.p.x) + (Math.random() - 0.5) * 0.7;
          ch.tx = ch.x + Math.cos(a) * 60;
          ch.ty = ch.y + Math.sin(a) * 60;
          speed = ch.gold ? 220 : 190;
          fleeing = true;
        }
      }
      if (!fleeing && time > ch.nextWander) {
        if (ch.pen) {
          const pen = ch.pen.pen;
          ch.tx = Phaser.Math.Between(pen.x + 30, pen.x + pen.w - 30);
          ch.ty = Phaser.Math.Between(pen.y + 30, pen.y + pen.h - 30);
        } else {
          const t = this.randomInArena(0.95);
          ch.tx = t.x;
          ch.ty = t.y;
        }
        ch.nextWander = time + 1300 + Math.random() * 2400;
      }
      const dx = ch.tx - ch.x, dy = ch.ty - ch.y;
      const d = Math.hypot(dx, dy);
      const k = Math.min(1, dt * 6);
      if (d > 4) {
        ch.vx += ((dx / d) * speed - ch.vx) * k;
        ch.vy += ((dy / d) * speed - ch.vy) * k;
      } else {
        ch.vx *= 0.8;
        ch.vy *= 0.8;
      }
      ch.x += ch.vx * dt;
      ch.y += ch.vy * dt;
      this.confine(ch);
      const moving = Math.hypot(ch.vx, ch.vy) > 15;
      ch.c.setPosition(ch.x, ch.y).setScale(moving ? 1 + Math.abs(Math.sin(time / 70 + ch.tx)) * 0.08 : 1).setDepth(15);
      if (moving) ch.c.setRotation(Math.atan2(ch.vy, ch.vx) + Math.PI / 2);
    }
  }

  // ---------- qoidalar ----------
  private bump(a: Player, b: Player) {
    const t = this.clock;
    if (!this.running || this.ended) return;
    for (const [hitter, holder] of [
      [a, b],
      [b, a],
    ] as const) {
      if (!holder.held || hitter.held || t < holder.bumpUntil || t < hitter.p.stunUntil) continue;
      if (Math.hypot(hitter.p.body.velocity.x, hitter.p.body.velocity.y) < 110) continue;
      holder.bumpUntil = t + 1200;
      holder.p.stun(t, 600, hitter.p.x, hitter.p.y, 360);
      this.drop(holder);
      this.cameras.main.shake(80, 0.004);
      const fx = this.add.image((a.p.x + b.p.x) / 2, (a.p.y + b.p.y) / 2, "a-hit").setDepth(50).setScale(0.3);
      this.tweens.add({ targets: fx, scale: 0.6, alpha: 0, duration: 300, onComplete: () => fx.destroy() });
    }
  }

  private drop(pl: Player) {
    const ch = pl.held;
    if (!ch) return;
    ch.holder = null;
    pl.held = null;
    pl.p.holding = false;
    // tovuq arena tashqarisida tushsa, arenaga qochib qaytadi
    if (Math.hypot(ch.x - C.x, ch.y - C.y) > R - 20) {
      const back = this.randomInArena(0.6);
      ch.x = back.x;
      ch.y = back.y;
    }
    ch.vx = (Math.random() - 0.5) * 260;
    ch.vy = (Math.random() - 0.5) * 260;
    ch.nextWander = this.clock + 600;
    const f = this.add.image(pl.p.x, pl.p.y, "td-chicken-feathers").setDepth(50).setScale(0.25);
    this.tweens.add({ targets: f, scale: 0.45, alpha: 0, y: pl.p.y - 30, duration: 500, onComplete: () => f.destroy() });
  }

  private inPen(pl: Player) {
    const { pen } = pl;
    return pl.p.x > pen.x + 14 && pl.p.x < pen.x + pen.w - 14 && pl.p.y > pen.y + 14 && pl.p.y < pen.y + pen.h - 14;
  }

  private rules(time: number) {
    for (const pl of this.players) {
      if (time < pl.p.stunUntil) continue;
      if (!pl.held) {
        // tutish: qo'llari yetadigan (oldidagi) eng yaqin tovuq
        let best: Chicken | null = null;
        let bd = 38;
        const hx = pl.p.x + Math.cos(pl.p.facing) * 18, hy = pl.p.y + Math.sin(pl.p.facing) * 18;
        for (const ch of this.chickens) {
          if (ch.holder || ch.pen) continue;
          const d = Math.hypot(ch.x - hx, ch.y - hy);
          if (d < bd) {
            bd = d;
            best = ch;
          }
        }
        if (best) {
          best.holder = pl;
          pl.held = best;
          pl.p.holding = true;
        }
      } else if (this.inPen(pl)) {
        const ch = pl.held;
        pl.held = null;
        pl.p.holding = false;
        ch.holder = null;
        ch.pen = pl;
        ch.nextWander = 0;
        const gain = ch.gold ? 3 : 1;
        pl.score += gain;
        pl.scoreText.setText(String(pl.score));
        this.tweens.add({ targets: pl.scoreText, scale: 1.35, duration: 120, yoyo: true });
        const t = this.add
          .text(pl.p.x, pl.p.y - 40, `+${gain}`, { fontFamily: FONT, fontSize: "28px", fontStyle: "900", color: "#ffffff", stroke: pl.seat.def.color, strokeThickness: 7 })
          .setOrigin(0.5)
          .setDepth(80);
        this.tweens.add({ targets: t, y: t.y - 50, alpha: 0, duration: 800, onComplete: () => t.destroy() });
      }
    }
  }

  // ---------- botlar ----------
  private inside(x: number, y: number) {
    return Math.hypot(x - C.x, y - C.y) < R;
  }

  /** Devor bor: arena ichi va tashqarisi orasida kirish joyi orqali yuradi. */
  private route(pl: Player, to: { x: number; y: number }) {
    const me = pl.p;
    const inA = this.inside(me.x, me.y), inB = this.inside(to.x, to.y);
    if (inA === inB) return to;
    const gaps = GAP_ANGLES.map((ga) => ({
      ga,
      pin: { x: C.x + Math.cos(ga) * (R - 50), y: C.y + Math.sin(ga) * (R - 50) },
      pout: { x: C.x + Math.cos(ga) * (R + 55), y: C.y + Math.sin(ga) * (R + 55) },
    }));
    const from = inA ? "pin" : "pout";
    const toKey = inA ? "pout" : "pin";
    const cost = (g: (typeof gaps)[0]) => Math.hypot(g[from].x - me.x, g[from].y - me.y) + Math.hypot(g[toKey].x - to.x, g[toKey].y - to.y);
    const g = gaps.sort((a, b) => cost(a) - cost(b))[0];
    const atGap = angDiff(Math.atan2(me.y - C.y, me.x - C.x), g.ga) < GAP_HALF * 0.75;
    if (!atGap && Math.hypot(g[from].x - me.x, g[from].y - me.y) > 26) return g[from];
    return g[toKey];
  }

  private think(pl: Player, time: number): { x: number; y: number } {
    const bot = pl.bot!;
    if (time < bot.next) return bot.plan;
    bot.next = time + 140 + Math.random() * 260 * (1 - bot.skill);
    let goal: { x: number; y: number } | null = null;
    if (pl.held) goal = { x: pl.pen.x + PEN / 2, y: pl.pen.y + PEN / 2 };
    else {
      // tovuq ko'tarib ketayotgan raqibni turtish
      if (Math.random() < bot.skill * 0.5) {
        const prey = this.players.find((o) => o !== pl && o.held && Math.hypot(o.p.x - pl.p.x, o.p.y - pl.p.y) < 160);
        if (prey) goal = { x: prey.p.x, y: prey.p.y };
      }
      if (!goal) {
        let best = Infinity;
        // bo'sh tovuq qolmagan bo'lsa — tovuq ko'targan raqibni quvadi
        const free = this.chickens.some((c) => !c.holder && !c.pen);
        if (!free) {
          const prey = this.players.filter((o) => o !== pl && o.held).sort((a, b) => Math.hypot(a.p.x - pl.p.x, a.p.y - pl.p.y) - Math.hypot(b.p.x - pl.p.x, b.p.y - pl.p.y))[0];
          if (prey) goal = { x: prey.p.x, y: prey.p.y };
        }
        for (const ch of this.chickens) {
          if (ch.holder || ch.pen) continue;
          const d = Math.hypot(ch.x - pl.p.x, ch.y - pl.p.y) - (ch.gold ? 200 : 0);
          if (d < best) {
            best = d;
            goal = { x: ch.x + ch.vx * 0.3, y: ch.y + ch.vy * 0.3 };
          }
        }
      }
    }
    if (!goal) return (bot.plan = { x: 0, y: 0 });
    const way = this.route(pl, goal);
    const dx = way.x - pl.p.x, dy = way.y - pl.p.y;
    const d = Math.hypot(dx, dy) || 1;
    const noise = (1 - bot.skill) * 0.45;
    bot.plan = { x: dx / d + (Math.random() - 0.5) * noise, y: dy / d + (Math.random() - 0.5) * noise };
    return bot.plan;
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;
    for (const pl of this.players) {
      const dir = !live ? { x: 0, y: 0 } : pl.seat.human ? this.input2.vec(pl.seat.human) : this.think(pl, time);
      // tovuq ko'targan o'yinchi sekinroq yuradi
      pl.p.update(time, dt, dir, pl.held ? 0.75 : 1);
    }
    this.updateChickens(time, dt);
    if (!live) return;
    this.rules(time);

    const free = this.chickens.filter((c) => !c.pen).length;
    this.left.setText(`Tovuqlar: ${free}`);
    const leftMs = Math.max(0, ROUND_MS - this.elapsed());
    const s = Math.ceil(leftMs / 1000);
    this.timer.setText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`).setColor(s <= 10 ? "#ff6b6b" : "#ffffff");
    if (free === 0 || leftMs <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    this.players.forEach((pl) => (pl.p.frozen = true));
    const order = [...this.players].sort((a, b) => b.score - a.score);
    this.finish(order.map((pl) => ({ def: pl.seat.def, human: pl.seat.human, detail: `${pl.score} ball` })));
  }
}
