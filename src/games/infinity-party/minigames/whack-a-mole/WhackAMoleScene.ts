import * as Phaser from "phaser";
import { botSkill } from "../../core/match";
import type { RichLabel } from "../../core/icons";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { TopDownPlayer } from "../../core/TopDownPlayer";
import { AREA, floatText, floor, hudText, norm, puff, seatName, setClock, timerBox } from "../../core/tdkit";

/**
 * WHACK-A-MOLE (tepadan): chuqurlardan ko'rsichqonlar chiqadi — ustiga yugurib bor, bolg'a o'zi uradi.
 * Oddiy 1, oltin 4 ochko. Chuqurdan bomba chiqsa — yaqinlashma: -2 va gangib qolasan.
 * 60 soniya, eng ko'p ochko yutadi.
 */

const ROUND_MS = 60_000;
const COLS = 5;
const ROWS = 3;
const HIT_R = 50;

type Kind = "mole" | "gold" | "bomb";

interface Hole {
  x: number;
  y: number;
  hole: Phaser.GameObjects.Image;
  pop: Phaser.GameObjects.Image | null;
  kind: Kind | null;
  until: number;
  next: number;
}

interface Whacker {
  seat: Seat;
  p: TopDownPlayer;
  score: number;
  hits: number;
  swingUntil: number;
  hammer: Phaser.GameObjects.Image;
  hud: RichLabel;
  bot?: { skill: number; next: number; plan: { x: number; y: number } };
}

export class WhackAMoleScene extends MatchScene {
  private hs: Hole[] = [];
  private ws: Whacker[] = [];
  private timer!: Phaser.GameObjects.Text;

  constructor() {
    super("WhackAMole");
  }

  create() {
    this.hs = [];
    this.ws = [];
    this.physics.world.setBounds(AREA.x0, AREA.y0, AREA.x1 - AREA.x0, AREA.y1 - AREA.y0);
    floor(this, "td-tile-grass", 0x6b4a2a);
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const x = 230 + c * 205, y = 210 + r * 175;
        const hole = this.add.image(x, y, "mole-hole").setDepth(2);
        hole.setScale(118 / hole.width);
        this.hs.push({ x, y, hole, pop: null, kind: null, until: 0, next: 600 + Math.random() * 2400 });
      }

    const starts = [
      { x: 130, y: 640 },
      { x: 1150, y: 640 },
      { x: 130, y: 130 },
      { x: 1150, y: 130 },
    ];
    this.seats(4).forEach((seat) => {
      const s = starts[seat.index];
      const p = new TopDownPlayer(this, seat.def, s.x, s.y, seatName(seat), 52);
      p.speed = 260;
      const hammer = this.add.image(s.x, s.y, "mole-hammer").setDepth(45).setOrigin(0.25, 0.9).setVisible(false);
      hammer.setScale(64 / hammer.height);
      const w: Whacker = { seat, p, score: 0, hits: 0, swingUntil: 0, hammer, hud: hudText(this, seat.index) };
      if (!seat.human) w.bot = { skill: botSkill(this.cfg, seat.index), next: 0, plan: { x: 0, y: 0 } };
      this.ws.push(w);
      this.refresh(w);
    });
    for (let i = 0; i < this.ws.length; i++) for (let j = i + 1; j < this.ws.length; j++) this.physics.add.collider(this.ws[i].p.zone, this.ws[j].p.zone);

    this.timer = timerBox(this, "1:00");
    this.setupMatch({ x: 735, y: 34 });
  }

  protected onGo() {
    this.ws.forEach((w) => (w.p.frozen = false));
  }

  private refresh(w: Whacker) {
    w.hud.setText(`${seatName(w.seat)}  {medal}${w.score}`).setColor(w.seat.def.color);
  }

  private raise(h: Hole, time: number) {
    const t = this.elapsed() / ROUND_MS;
    const r = Math.random();
    const kind: Kind = r < 0.1 ? "gold" : r < 0.24 + t * 0.06 ? "bomb" : "mole";
    h.kind = kind;
    h.until = time + (kind === "gold" ? 900 : 1500 - t * 500) + Math.random() * 500;
    const img = this.add.image(h.x, h.y + 6, kind === "gold" ? "mole-mole_gold" : kind === "bomb" ? "mole-bomb" : "mole-mole").setDepth(3).setOrigin(0.5, 0.75);
    img.setScale(122 / img.width);
    img.setScale(img.scaleX, 0.1);
    this.tweens.add({ targets: img, scaleY: img.scaleX, duration: 140, ease: "Back.out" });
    h.pop = img;
  }

  private lower(h: Hole, time: number) {
    if (h.pop) {
      const img = h.pop;
      this.tweens.add({ targets: img, scaleY: 0.05, duration: 120, onComplete: () => img.destroy() });
    }
    h.pop = null;
    h.kind = null;
    h.next = time + 500 + Math.random() * 1800 * (1 - (this.elapsed() / ROUND_MS) * 0.5);
  }

  private whack(w: Whacker, h: Hole, time: number) {
    const kind = h.kind!;
    w.swingUntil = time + 220;
    if (kind === "bomb") {
      puff(this, h.x, h.y, "td-tank-boom", 150);
      this.cameras.main.shake(80, 0.004);
      for (const o of this.ws) if (Math.hypot(o.p.x - h.x, o.p.y - h.y) < 110) o.p.stun(time, 650, h.x, h.y, 420);
      w.score = Math.max(0, w.score - 2);
      floatText(this, h.x, h.y - 60, "-2", "#ff6b6b");
    } else {
      const v = kind === "gold" ? 4 : 1;
      w.score += v;
      w.hits++;
      puff(this, h.x, h.y - 20, kind === "gold" ? "a-sparkle" : "a-hit", kind === "gold" ? 110 : 70);
      floatText(this, h.x, h.y - 70, `+${v}`, kind === "gold" ? "#ffd54a" : "#ffffff");
    }
    this.lower(h, time);
    this.refresh(w);
  }

  private think(w: Whacker, time: number) {
    const bot = w.bot!;
    if (time < bot.next) return bot.plan;
    bot.next = time + 130 + Math.random() * 250 * (1 - bot.skill);
    const me = w.p;
    let best: Hole | null = null, bs = -Infinity;
    for (const h of this.hs) {
      if (!h.kind || h.kind === "bomb") continue;
      const d = Math.hypot(h.x - me.x, h.y - me.y);
      const reach = d / me.speed * 1000;
      if (reach > h.until - time + 150) continue; // yetib bormaydi
      const s = (h.kind === "gold" ? 4 : 1) / (d + 80) * (0.8 + Math.random() * 0.4);
      if (s > bs) [best, bs] = [h, s];
    }
    let fx = best ? best.x - me.x : 640 - me.x;
    let fy = best ? best.y - me.y : 385 - me.y;
    if (!best && Math.hypot(fx, fy) < 120) return (bot.plan = { x: 0, y: 0 });
    const n = norm(fx, fy);
    fx = n.x;
    fy = n.y;
    for (const h of this.hs) {
      if (h.kind !== "bomb") continue;
      const d = Math.hypot(me.x - h.x, me.y - h.y);
      if (d < 120 && Math.random() < 0.4 + bot.skill * 0.6) {
        fx += ((me.x - h.x) / d) * 2.4;
        fy += ((me.y - h.y) / d) * 2.4;
      }
    }
    return (bot.plan = norm(fx, fy));
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;
    if (live)
      for (const h of this.hs) {
        if (!h.kind && time > h.next) this.raise(h, time);
        else if (h.kind && time > h.until) this.lower(h, time);
      }
    for (const w of this.ws) {
      const dir = !live ? { x: 0, y: 0 } : w.seat.human ? this.input2.vec(w.seat.human) : this.think(w, time);
      w.p.update(time, dt, dir);
      // bolg'a: zarbada ko'rinadi va pastga tushadi
      const swinging = time < w.swingUntil;
      w.hammer.setVisible(swinging).setPosition(w.p.x + 26, w.p.y - 10).setRotation(swinging ? -0.2 + (1 - (w.swingUntil - time) / 220) * 1.4 : 0);
      if (!live) continue;
      for (const h of this.hs) if (h.kind && Math.hypot(h.x - w.p.x, h.y - w.p.y) < HIT_R) this.whack(w, h, time);
    }
    if (!live) return;
    const left = ROUND_MS - this.elapsed();
    setClock(this.timer, left);
    if (left <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    this.ws.forEach((w) => (w.p.frozen = true));
    const order = [...this.ws].sort((a, b) => b.score - a.score || b.hits - a.hits);
    this.finish(order.map((w) => ({ def: w.seat.def, human: w.seat.human, detail: `{medal}${w.score}  {mole}${w.hits}` })));
  }
}
