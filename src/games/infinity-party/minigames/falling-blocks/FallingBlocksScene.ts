import * as Phaser from "phaser";
import { botSkill } from "../../core/match";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { Runner, type InputState } from "../../core/Runner";
import { FONT } from "../../ui/button";
import { setClock, timerBox } from "../../core/tdkit";

/**
 * FALLING BLOCKS (yon ko'rinish): tepadan qutilar tushadi va ustma-ust taxlanadi.
 * Tushish joyi oldindan miltillaydi — ostida turma, quti boshga tushsa jon ketadi.
 * Taxlangan qutilar ustiga chiqsa bo'ladi. 3 jon, 70 soniya yoki oxirgi qolgan yutadi.
 */

const ROUND_MS = 70_000;
const LIVES = 3;
const CELL = 80;
const COLS = 16;
const GROUND = 640;
const MAX_H = 4;
const WARN_MS = 1000;
const FALL_MS = 520;

interface Drop {
  col: number;
  row: number;
  at: number;
  warn: Phaser.GameObjects.Rectangle;
  img: Phaser.GameObjects.Image | null;
  /** ustun to'lgan bo'lsa quti sinib ketadi, taxlanmaydi */
  stack: boolean;
}

interface Dodger {
  seat: Seat;
  r: Runner;
  lives: number;
  out: boolean;
  outAt: number;
  invuln: number;
  hud: Phaser.GameObjects.Text;
  bot?: { skill: number; goal: number; next: number; jumpUntil: number };
}

export class FallingBlocksScene extends MatchScene {
  private ds: Dodger[] = [];
  private heights: number[] = [];
  private drops: Drop[] = [];
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private nextDrop = 0;
  private timer!: Phaser.GameObjects.Text;

  constructor() {
    super("FallingBlocks", 1800);
  }

  create() {
    this.ds = [];
    this.drops = [];
    this.heights = Array(COLS).fill(0);
    this.physics.world.setBounds(0, -200, 1280, 920);
    const sky = this.add.image(640, 360, "bg").setDepth(-30);
    sky.setScale(Math.max(1280 / sky.width, 720 / sky.height));
    this.add.rectangle(0, 0, 1280, 720, 0x0b1a3a, 0.2).setOrigin(0).setDepth(-29);
    this.solids = this.physics.add.staticGroup();
    this.add.tileSprite(0, GROUND - 6, 1280, 89, "a-ground_m").setOrigin(0).setDepth(2);
    this.solids.add(this.add.rectangle(640, GROUND + 60, 1400, 120).setVisible(false));
    this.solids.add(this.add.rectangle(-20, 300, 40, 1200).setVisible(false));
    this.solids.add(this.add.rectangle(1300, 300, 40, 1200).setVisible(false));

    this.seats(4).forEach((seat, i) => {
      const tag = seat.human ? `P${seat.human}` : seat.def.name;
      const r = new Runner(this, seat.def, 260 + i * 250, GROUND - 41, tag);
      this.physics.add.collider(r.zone, this.solids);
      const hx = [110, 1170, 330, 950][i];
      const hud = this.add.text(hx, 34, "", { fontFamily: FONT, fontSize: "15px", fontStyle: "900", color: "#ffffff", backgroundColor: "#1a1033dd", padding: { x: 10, y: 4 } }).setOrigin(0.5).setDepth(100);
      const d: Dodger = { seat, r, lives: LIVES, out: false, outAt: 0, invuln: 0, hud };
      if (!seat.human) d.bot = { skill: botSkill(this.cfg, seat.index), goal: Math.floor(r.body.center.x / CELL), next: 0, jumpUntil: 0 };
      this.ds.push(d);
      this.refresh(d);
    });
    for (let i = 0; i < this.ds.length; i++) for (let j = i + 1; j < this.ds.length; j++) this.physics.add.collider(this.ds[i].r.zone, this.ds[j].r.zone);

    this.timer = timerBox(this, "1:10");
    this.setupMatch({ x: 735, y: 34 });
  }

  protected onGo() {
    this.ds.forEach((d) => (d.r.frozen = false));
    this.nextDrop = this.clock + 800;
  }

  private refresh(d: Dodger) {
    const name = d.seat.human ? `P${d.seat.human}` : d.seat.def.name;
    d.hud.setText(`${name}  ${Math.max(0, d.lives)} jon`).setColor(d.seat.def.color).setAlpha(d.out ? 0.45 : 1);
  }

  /** Ustun ichidagi qator yuqori chegarasi (y). */
  private topY(col: number, h = this.heights[col]) {
    return GROUND - h * CELL;
  }

  private pending(col: number) {
    return this.drops.filter((d) => d.col === col && d.stack).length;
  }

  private spawn(time: number) {
    const all = [...Array(COLS).keys()];
    const free = all.filter((c) => this.heights[c] + this.pending(c) < MAX_H);
    const open = free.length && Math.random() < 0.8 ? free : all;
    // ba'zan odam turgan ustunga nishon
    const alive = this.ds.filter((d) => !d.out);
    let col: number;
    if (alive.length && Math.random() < 0.3) {
      const t = Phaser.Utils.Array.GetRandom(alive);
      col = Phaser.Math.Clamp(Math.floor(t.r.body.center.x / CELL), 0, COLS - 1);
      if (!open.includes(col)) col = Phaser.Utils.Array.GetRandom(open);
    } else col = Phaser.Utils.Array.GetRandom(open);
    const row = Math.min(MAX_H, this.heights[col] + this.pending(col));
    const y = this.topY(col, row);
    const warn = this.add.rectangle(col * CELL + CELL / 2, y - CELL / 2, CELL - 6, CELL - 6, 0xff3b3b, 0.18).setStrokeStyle(4, 0xff3b3b, 0.9).setDepth(5);
    this.tweens.add({ targets: warn, alpha: 0.35, duration: 120, yoyo: true, repeat: -1 });
    const drop: Drop = { col, row, at: time + WARN_MS + FALL_MS, warn, img: null, stack: row < MAX_H };
    this.drops.push(drop);
    this.time.delayedCall(WARN_MS, () => {
      if (this.ended || !this.drops.includes(drop)) return;
      const img = this.add.image(col * CELL + CELL / 2, -60, row % 2 ? "a-metal" : "a-crate").setDepth(20);
      img.setDisplaySize(CELL, CELL);
      drop.img = img;
      this.tweens.add({ targets: img, y: y - CELL / 2, duration: FALL_MS, ease: "Quad.in" });
    });
  }

  private land(d: Drop) {
    d.warn.destroy();
    if (!d.stack) {
      if (d.img) {
        const im = d.img;
        const dust = this.add.image(im.x, im.y, "a-dust").setDepth(25).setScale(0.35);
        this.tweens.add({ targets: dust, scale: 0.8, alpha: 0, duration: 380, onComplete: () => dust.destroy() });
        this.tweens.add({ targets: im, alpha: 0, scale: im.scale * 0.6, duration: 160, onComplete: () => im.destroy() });
      }
      return;
    }
    this.heights[d.col] = Math.max(this.heights[d.col], d.row + 1);
    const x = d.col * CELL + CELL / 2, y = this.topY(d.col, d.row) - CELL / 2;
    if (d.img) d.img.setPosition(x, y);
    const block = this.add.rectangle(x, y, CELL, CELL).setVisible(false);
    this.solids.add(block);
    this.cameras.main.shake(50, 0.002);
    const dust = this.add.image(x, y + CELL / 2, "a-dust").setDepth(25).setScale(0.3);
    this.tweens.add({ targets: dust, scale: 0.6, alpha: 0, duration: 350, onComplete: () => dust.destroy() });
    // ichida qolganlar ustiga chiqariladi
    for (const o of this.ds)
      if (!o.out && Math.abs(o.r.body.center.x - x) < CELL / 2 + 10 && o.r.body.bottom > y - CELL / 2 + 4 && o.r.body.top < y + CELL / 2) o.r.body.reset(o.r.body.center.x, y - CELL / 2 - 42);
  }

  private hurt(o: Dodger, time: number, fromX: number) {
    if (time < o.invuln) return;
    o.lives--;
    o.invuln = time + 1400;
    o.r.hit(time, fromX);
    const fx = this.add.image(o.r.body.center.x, o.r.body.top, "a-hit").setDepth(40).setScale(0.3);
    this.tweens.add({ targets: fx, scale: 0.6, alpha: 0, duration: 300, onComplete: () => fx.destroy() });
    if (o.lives <= 0) {
      o.out = true;
      o.outAt = time;
      o.r.frozen = true;
      o.r.body.enable = false;
      this.tweens.add({ targets: [o.r.rig, o.r.label], alpha: 0.15, duration: 300 });
      if (this.ds.filter((x) => !x.out).length <= 1) this.time.delayedCall(500, () => this.end());
    }
    this.refresh(o);
  }

  private danger(col: number) {
    return this.drops.some((d) => Math.abs(d.col - col) === 0);
  }

  private botInput(o: Dodger, time: number): InputState {
    const bot = o.bot!;
    const b = o.r.body;
    const col = Phaser.Math.Clamp(Math.floor(b.center.x / CELL), 0, COLS - 1);
    if (time > bot.next || this.danger(bot.goal)) {
      bot.next = time + 300 + (1 - bot.skill) * 500;
      const sees = Math.random() < 0.45 + bot.skill * 0.55;
      if (this.danger(col) && sees) {
        // eng yaqin xavfsiz ustun, balandlik farqi kichik
        let best = col, bd = Infinity;
        for (let c = 0; c < COLS; c++) {
          if (this.danger(c)) continue;
          const climb = Math.abs(this.heights[c] - this.heights[col]);
          const dist = Math.abs(c - col) + climb * 1.5 + (c === 0 || c === COLS - 1 ? 1 : 0);
          if (dist < bd) [best, bd] = [c, dist];
        }
        bot.goal = best;
      } else if (Math.random() < 0.15) bot.goal = Phaser.Math.Clamp(col + Phaser.Math.Between(-3, 3), 0, COLS - 1);
    }
    const tx = bot.goal * CELL + CELL / 2;
    const dx = tx - b.center.x;
    const dir = Math.sign(dx);
    const ahead = Phaser.Math.Clamp(col + dir, 0, COLS - 1);
    const wall = dir !== 0 && this.topY(ahead) < b.bottom - 10;
    if (o.r.grounded && wall && Math.abs(dx) > 20) bot.jumpUntil = time + 280;
    return { left: dx < -10, right: dx > 10, jump: time < bot.jumpUntil };
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;
    const idle = { left: false, right: false, jump: false };
    for (const o of this.ds) {
      if (o.out) continue;
      const inp = !live ? idle : o.seat.human ? this.input2.read(o.seat.human) : this.botInput(o, time);
      o.r.update(time, dt, inp);
      if (time < o.invuln) o.r.rig.setAlpha(Math.floor(time / 90) % 2 ? 0.5 : 1);
      else o.r.rig.setAlpha(1);
    }
    if (!live) return;
    // tushayotgan quti tegishi
    for (const d of this.drops) {
      if (!d.img) continue;
      const bx = d.img.x, by = d.img.y;
      for (const o of this.ds) {
        if (o.out) continue;
        const b = o.r.body;
        if (Math.abs(b.center.x - bx) < CELL / 2 + b.halfWidth - 6 && by + CELL / 2 > b.top + 6 && by - CELL / 2 < b.bottom - 10) this.hurt(o, time, bx + (b.center.x < bx ? 1 : -1));
      }
    }
    for (const d of [...this.drops])
      if (time >= d.at) {
        this.land(d);
        this.drops = this.drops.filter((x) => x !== d);
      }
    if (time > this.nextDrop) {
      const t = this.elapsed() / ROUND_MS;
      const n = 1 + Math.floor(t * 2.2);
      for (let i = 0; i < n; i++) this.spawn(time);
      this.nextDrop = time + Math.max(450, 1150 - t * 650);
    }
    const left = ROUND_MS - this.elapsed();
    setClock(this.timer, left);
    if (left <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    this.ds.forEach((o) => (o.r.frozen = true));
    const order = [...this.ds].sort((a, b) => (a.out !== b.out ? (a.out ? 1 : -1) : a.out ? b.outAt - a.outAt : b.lives - a.lives));
    order.forEach((o, i) => o.r.celebrate(i === 0));
    this.finish(order.map((o) => ({ def: o.seat.def, human: o.seat.human, detail: o.out ? `${Math.round((o.outAt - this.startAt) / 1000)} s chidadi` : `${o.lives} jon qoldi` })));
  }
}
