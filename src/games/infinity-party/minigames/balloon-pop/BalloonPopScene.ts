import * as Phaser from "phaser";
import { botSkill } from "../../core/match";
import type { RichLabel } from "../../core/icons";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { TopDownPlayer } from "../../core/TopDownPlayer";
import { AREA, floatText, floor, hudText, norm, puff, seatName, setClock, timerBox } from "../../core/tdkit";

/**
 * BALLOON POP (tepadan): pastdan sharlar ko'tariladi — yugurib borib yor.
 * O'z rangingdagi shar 2, boshqasi 1, oltin 5 ochko. Tikanli bomba-shar: -3 va bir zum gangib qolasan.
 * 60 soniya, eng ko'p ochko yutadi.
 */

const ROUND_MS = 60_000;
const POP_R = 44;
const ON_FIELD = 16;
const COLOR_OF: Record<string, string> = { bolt: "blue", ray: "red", blaze: "yellow", mint: "green" };
type Kind = "blue" | "red" | "yellow" | "green" | "purple" | "gold" | "bomb";

interface Balloon {
  kind: Kind;
  img: Phaser.GameObjects.Image;
  vy: number;
  phase: number;
  baseX: number;
}

interface Popper {
  seat: Seat;
  p: TopDownPlayer;
  color: string;
  score: number;
  pops: number;
  hud: RichLabel;
  bot?: { skill: number; next: number; plan: { x: number; y: number } };
}

export class BalloonPopScene extends MatchScene {
  private ps: Popper[] = [];
  private bs: Balloon[] = [];
  private timer!: Phaser.GameObjects.Text;

  constructor() {
    super("BalloonPop");
  }

  create() {
    this.ps = [];
    this.bs = [];
    this.physics.world.setBounds(AREA.x0, AREA.y0, AREA.x1 - AREA.x0, AREA.y1 - AREA.y0);
    floor(this, "td-tile-grass", 0x9b5cff);
    this.add.rectangle(0, 0, 1280, 720, 0x9be7ff, 0.12).setOrigin(0).setDepth(-16);
    const starts = [
      { x: 360, y: 520 },
      { x: 920, y: 520 },
      { x: 360, y: 250 },
      { x: 920, y: 250 },
    ];
    this.seats(4).forEach((seat) => {
      const s = starts[seat.index];
      const p = new TopDownPlayer(this, seat.def, s.x, s.y, seatName(seat), 52);
      p.speed = 250;
      const pp: Popper = { seat, p, color: COLOR_OF[seat.def.id] ?? "blue", score: 0, pops: 0, hud: hudText(this, seat.index) };
      if (!seat.human) pp.bot = { skill: botSkill(this.cfg, seat.index), next: 0, plan: { x: 0, y: 0 } };
      this.ps.push(pp);
      this.refresh(pp);
    });
    for (let i = 0; i < this.ps.length; i++) for (let j = i + 1; j < this.ps.length; j++) this.physics.add.collider(this.ps[i].p.zone, this.ps[j].p.zone);
    for (let i = 0; i < ON_FIELD; i++) this.spawn(true);

    this.timer = timerBox(this, "1:00");
    this.setupMatch({ x: 735, y: 34 });
  }

  protected onGo() {
    this.ps.forEach((p) => (p.p.frozen = false));
  }

  private refresh(p: Popper) {
    p.hud.setText(`${seatName(p.seat)}  {medal}${p.score}`).setColor(p.seat.def.color);
  }

  private spawn(anywhere = false) {
    const r = Math.random();
    const t = this.elapsed() / ROUND_MS;
    const kind: Kind = r < 0.06 ? "gold" : r < 0.13 + t * 0.08 ? "bomb" : r < 0.22 ? "purple" : (["blue", "red", "yellow", "green"] as Kind[])[Phaser.Math.Between(0, 3)];
    const x = Phaser.Math.Between(AREA.x0 + 40, AREA.x1 - 40);
    const y = anywhere ? Phaser.Math.Between(AREA.y0 + 60, AREA.y1 - 20) : AREA.y1 + 40;
    const img = this.add.image(x, y, `balloon-${kind === "bomb" ? "bomb" : `balloon_${kind}`}`).setDepth(30);
    img.setScale((kind === "bomb" ? 58 : 52) / img.width).setOrigin(0.5, 0.35);
    this.bs.push({ kind, img, vy: -Phaser.Math.Between(40, 70) - t * 40, phase: Math.random() * 6, baseX: x });
  }

  private value(p: Popper, b: Balloon) {
    if (b.kind === "gold") return 5;
    if (b.kind === "bomb") return -3;
    return b.kind === p.color ? 2 : 1;
  }

  private pop(p: Popper, b: Balloon, time: number) {
    const v = this.value(p, b);
    if (b.kind === "bomb") {
      puff(this, b.img.x, b.img.y, "td-tank-boom", 120);
      p.p.stun(time, 600, b.img.x, b.img.y, 380);
      this.cameras.main.shake(70, 0.004);
    } else {
      const fx = this.add.image(b.img.x, b.img.y, "balloon-pop").setDepth(40);
      fx.setScale(30 / fx.width).setTint(b.kind === "gold" ? 0xffd54a : b.kind === "purple" ? 0x9b5cff : { blue: 0x1769ff, red: 0xf04452, yellow: 0xffcc00, green: 0x22cc4d }[b.kind] ?? 0xffffff);
      this.tweens.add({ targets: fx, scale: 90 / fx.width, alpha: 0, duration: 260, onComplete: () => fx.destroy() });
      p.pops++;
    }
    p.score = Math.max(0, p.score + v);
    floatText(this, b.img.x, b.img.y - 30, v > 0 ? `+${v}` : `${v}`, v > 0 ? (v >= 5 ? "#ffd54a" : "#ffffff") : "#ff6b6b");
    b.img.destroy();
    this.bs = this.bs.filter((x) => x !== b);
    this.refresh(p);
  }

  private think(p: Popper, time: number) {
    const bot = p.bot!;
    if (time < bot.next) return bot.plan;
    bot.next = time + 140 + Math.random() * 220 * (1 - bot.skill);
    const me = p.p;
    let best: Balloon | null = null, bs = -Infinity;
    for (const b of this.bs) {
      const v = this.value(p, b);
      const d = Math.hypot(b.img.x - me.x, b.img.y - me.y) + 60;
      const s = (v / d) * (b.img.y < AREA.y0 + 80 ? 0.4 : 1) * (0.8 + Math.random() * 0.4);
      if (s > bs) [best, bs] = [b, s];
    }
    let fx = best ? best.img.x - me.x : 640 - me.x;
    let fy = best ? best.img.y + best.vy * 0.25 - me.y : 380 - me.y;
    const n = norm(fx, fy);
    fx = n.x;
    fy = n.y;
    // bombalardan qochish
    for (const b of this.bs) {
      if (b.kind !== "bomb") continue;
      const d = Math.hypot(me.x - b.img.x, me.y - b.img.y);
      if (d < 110 && Math.random() < 0.4 + bot.skill * 0.6) {
        fx += ((me.x - b.img.x) / d) * 2.2;
        fy += ((me.y - b.img.y) / d) * 2.2;
      }
    }
    return (bot.plan = norm(fx, fy));
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;
    for (const b of this.bs) {
      b.img.y += b.vy * dt * (live ? 1 : 0.3);
      b.img.x = b.baseX + Math.sin(time / 700 + b.phase) * 14;
      b.img.setRotation(Math.sin(time / 600 + b.phase) * 0.12);
    }
    this.bs = this.bs.filter((b) => {
      if (b.img.y > AREA.y0 - 40) return true;
      b.img.destroy();
      return false;
    });
    while (this.bs.length < ON_FIELD) this.spawn();

    for (const p of this.ps) {
      const dir = !live ? { x: 0, y: 0 } : p.seat.human ? this.input2.vec(p.seat.human) : this.think(p, time);
      p.p.update(time, dt, dir);
      if (!live) continue;
      for (const b of [...this.bs]) if (Math.hypot(b.img.x - p.p.x, b.img.y + 10 - p.p.y) < POP_R) this.pop(p, b, time);
    }
    if (!live) return;
    const left = ROUND_MS - this.elapsed();
    setClock(this.timer, left);
    if (left <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    this.ps.forEach((p) => (p.p.frozen = true));
    const order = [...this.ps].sort((a, b) => b.score - a.score);
    this.finish(order.map((p) => ({ def: p.seat.def, human: p.seat.human, detail: `{medal}${p.score}  {balloon}${p.pops}` })));
  }
}
