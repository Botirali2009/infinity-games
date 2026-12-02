import * as Phaser from "phaser";
import { botSkill } from "../../core/match";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { TopDownPlayer } from "../../core/TopDownPlayer";
import { FONT } from "../../ui/button";

/**
 * METEOR RAIN (tepadan): osmondan bomba yog'adi. Qizil doira — tushadigan joy, 1.2 soniyada portlaydi.
 * Har kimda 3 jon, tegsa bitta ketadi. Vaqt o'tgan sari yomg'ir kuchayadi.
 * Oxirgi qolgan yoki 75 soniyadan keyin eng ko'p jonli yutadi.
 */

const ROUND_MS = 75_000;
const LIVES = 3;
const WARN_MS = 1200;
const BLAST_R = 62;
const AREA = { x0: 70, y0: 90, x1: 1210, y1: 680 };

interface Meteor {
  x: number;
  y: number;
  at: number;
  ring: Phaser.GameObjects.Arc;
  fill: Phaser.GameObjects.Arc;
  bomb: Phaser.GameObjects.Image;
}

interface Dodger {
  seat: Seat;
  p: TopDownPlayer;
  lives: number;
  out: boolean;
  outAt: number;
  invuln: number;
  hud: Phaser.GameObjects.Text;
  bot?: { next: number; plan: { x: number; y: number }; skill: number; wander: { x: number; y: number } };
}

export class MeteorRainScene extends MatchScene {
  private ds: Dodger[] = [];
  private meteors: Meteor[] = [];
  private nextDrop = 0;
  private timer!: Phaser.GameObjects.Text;

  constructor() {
    super("MeteorRain");
  }

  create() {
    this.ds = [];
    this.meteors = [];
    this.nextDrop = 0;
    this.physics.world.setBounds(AREA.x0, AREA.y0, AREA.x1 - AREA.x0, AREA.y1 - AREA.y0);
    this.add.tileSprite(0, 0, 1280, 720, "td-tile-sand").setOrigin(0).setTileScale(0.45).setDepth(-20);
    const g = this.add.graphics().setDepth(-15);
    g.lineStyle(10, 0x8a6a3a, 0.8).strokeRoundedRect(AREA.x0 - 8, AREA.y0 - 8, AREA.x1 - AREA.x0 + 16, AREA.y1 - AREA.y0 + 16, 22);
    // bezak: toshlar, butalar chetda
    for (const [k, x, y, w] of [
      ["a-rock", 36, 200, 60],
      ["a-rock", 1246, 520, 60],
      ["td-tank-bush", 36, 560, 56],
      ["td-tank-bush", 1246, 180, 56],
    ] as [string, number, number, number][]) {
      const im = this.add.image(x, y, k).setDepth(-14);
      im.setScale(w / im.width);
    }

    const starts = [
      { x: 360, y: 520 },
      { x: 920, y: 520 },
      { x: 360, y: 250 },
      { x: 920, y: 250 },
    ];
    this.seats(4).forEach((seat) => {
      const s = starts[seat.index];
      const tag = seat.human ? `P${seat.human}` : seat.def.name;
      const p = new TopDownPlayer(this, seat.def, s.x, s.y, tag, 54);
      p.speed = 240;
      const hx = [110, 1170, 110, 1170][seat.index], hy = [700, 700, 34, 34][seat.index];
      const hud = this.add.text(hx, hy, "", { fontFamily: FONT, fontSize: "15px", fontStyle: "900", color: "#ffffff", backgroundColor: "#1a1033dd", padding: { x: 10, y: 4 } }).setOrigin(0.5).setDepth(100);
      const d: Dodger = { seat, p, lives: LIVES, out: false, outAt: 0, invuln: 0, hud };
      if (!seat.human) d.bot = { next: 0, plan: { x: 0, y: 0 }, skill: botSkill(this.cfg, seat.index), wander: { ...s } };
      this.ds.push(d);
      this.refresh(d);
    });
    for (let i = 0; i < this.ds.length; i++)
      for (let j = i + 1; j < this.ds.length; j++) this.physics.add.collider(this.ds[i].p.zone, this.ds[j].p.zone);

    this.add.rectangle(640, 34, 130, 44, 0x1a1033, 0.9).setStrokeStyle(3, 0x9b5cff).setDepth(100);
    this.timer = this.add.text(640, 34, "1:15", { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
    this.setupMatch({ x: 735, y: 34 });
  }

  protected onGo() {
    this.ds.forEach((d) => (d.p.frozen = false));
    this.nextDrop = this.clock + 600;
  }

  private refresh(d: Dodger) {
    const name = d.seat.human ? `P${d.seat.human}` : d.seat.def.name;
    d.hud.setText(`${name}  ${Math.max(0, d.lives)} jon`).setColor(d.seat.def.color).setAlpha(d.out ? 0.45 : 1);
  }

  private drop(time: number) {
    // ba'zan to'g'ridan-to'g'ri o'yinchiga nishon (harakatlanmasang tushadi)
    const alive = this.ds.filter((d) => !d.out);
    let x: number, y: number;
    if (alive.length && Math.random() < 0.45) {
      const t = Phaser.Utils.Array.GetRandom(alive);
      x = t.p.x + t.p.body.velocity.x * 0.5 + Phaser.Math.Between(-30, 30);
      y = t.p.y + t.p.body.velocity.y * 0.5 + Phaser.Math.Between(-30, 30);
    } else {
      x = Phaser.Math.Between(AREA.x0 + 30, AREA.x1 - 30);
      y = Phaser.Math.Between(AREA.y0 + 30, AREA.y1 - 30);
    }
    x = Phaser.Math.Clamp(x, AREA.x0 + 20, AREA.x1 - 20);
    y = Phaser.Math.Clamp(y, AREA.y0 + 20, AREA.y1 - 20);
    const fill = this.add.circle(x, y, BLAST_R, 0xff3b3b, 0.15).setDepth(5);
    const ring = this.add.circle(x, y, BLAST_R).setStrokeStyle(4, 0xff3b3b, 0.9).setDepth(5);
    const bomb = this.add.image(x, y - 420, "td-sumo-bomb").setDepth(55);
    bomb.setScale(44 / bomb.width);
    this.tweens.add({ targets: bomb, y, duration: WARN_MS, ease: "Quad.in" });
    this.tweens.add({ targets: fill, scale: { from: 0.2, to: 1 }, duration: WARN_MS });
    this.meteors.push({ x, y, at: time + WARN_MS, ring, fill, bomb });
  }

  private explode(m: Meteor, time: number) {
    m.ring.destroy();
    m.fill.destroy();
    m.bomb.destroy();
    const b = this.add.image(m.x, m.y, "td-tank-boom").setDepth(60).setScale(0.15);
    this.tweens.add({ targets: b, scale: (BLAST_R * 2.4) / b.width, alpha: 0, duration: 450, ease: "Quad.out", onComplete: () => b.destroy() });
    const sc = this.add.image(m.x, m.y, "td-tank-scorch").setDepth(-12).setAlpha(0.6);
    sc.setScale((BLAST_R * 1.6) / sc.width);
    this.tweens.add({ targets: sc, alpha: 0, delay: 2500, duration: 1500, onComplete: () => sc.destroy() });
    this.cameras.main.shake(70, 0.003);
    for (const d of this.ds) {
      if (d.out || time < d.invuln) continue;
      if (Math.hypot(d.p.x - m.x, d.p.y - m.y) < BLAST_R + 14) {
        d.lives--;
        d.invuln = time + 1400;
        d.p.stun(time, 350, m.x, m.y, 420);
        if (d.lives <= 0) {
          d.out = true;
          d.outAt = time;
          d.p.frozen = true;
          d.p.body.enable = false;
          d.p.label.setVisible(false);
          this.tweens.add({ targets: d.p.rig, alpha: 0.2, duration: 300 });
          if (this.ds.filter((x) => !x.out).length <= 1) this.end();
        }
        this.refresh(d);
      }
    }
  }

  private think(d: Dodger, time: number) {
    const bot = d.bot!;
    if (time < bot.next) return bot.plan;
    bot.next = time + 90 + Math.random() * 220 * (1 - bot.skill);
    const me = d.p;
    // xavfli doiralardan qochish kuchi
    let fx = 0, fy = 0, danger = false;
    for (const m of this.meteors) {
      const dist = Math.hypot(me.x - m.x, me.y - m.y);
      const reach = BLAST_R + 40;
      if (dist < reach && Math.random() < 0.4 + bot.skill * 0.6) {
        const k = (reach - dist) / reach;
        fx += ((me.x - m.x) / (dist || 1)) * k * 3;
        fy += ((me.y - m.y) / (dist || 1)) * k * 3;
        danger = true;
      }
    }
    if (!danger) {
      if (Math.hypot(bot.wander.x - me.x, bot.wander.y - me.y) < 30 || Math.random() < 0.02)
        bot.wander = { x: Phaser.Math.Between(AREA.x0 + 80, AREA.x1 - 80), y: Phaser.Math.Between(AREA.y0 + 80, AREA.y1 - 80) };
      fx = bot.wander.x - me.x;
      fy = bot.wander.y - me.y;
    }
    // devordan uzoqroq
    if (me.x < AREA.x0 + 50) fx += 1;
    if (me.x > AREA.x1 - 50) fx -= 1;
    if (me.y < AREA.y0 + 50) fy += 1;
    if (me.y > AREA.y1 - 50) fy -= 1;
    const len = Math.hypot(fx, fy) || 1;
    return (bot.plan = { x: fx / len, y: fy / len });
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;
    for (const d of this.ds) {
      if (d.out) continue;
      const dir = !live ? { x: 0, y: 0 } : d.seat.human ? this.input2.vec(d.seat.human) : this.think(d, time);
      d.p.update(time, dt, dir);
      d.p.rig.setAlpha(time < d.invuln && Math.floor(time / 90) % 2 ? 0.45 : 1);
    }
    if (!live) return;
    if (time > this.nextDrop) {
      const t = this.elapsed() / ROUND_MS;
      const n = 1 + Math.floor(t * 3);
      for (let i = 0; i < n; i++) this.drop(time);
      this.nextDrop = time + Math.max(380, 1100 - t * 700);
    }
    for (const m of [...this.meteors])
      if (time >= m.at) {
        this.explode(m, time);
        this.meteors = this.meteors.filter((x) => x !== m);
      }
    const left = Math.max(0, ROUND_MS - this.elapsed());
    const s = Math.ceil(left / 1000);
    this.timer.setText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`).setColor(s <= 10 ? "#ff6b6b" : "#ffffff");
    if (left <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    this.ds.forEach((d) => (d.p.frozen = true));
    const order = [...this.ds].sort((a, b) => (a.out !== b.out ? (a.out ? 1 : -1) : a.out ? b.outAt - a.outAt : b.lives - a.lives));
    this.finish(order.map((d) => ({ def: d.seat.def, human: d.seat.human, detail: d.out ? `${Math.round((d.outAt - this.startAt) / 1000)} s chidadi` : `${d.lives} jon qoldi` })));
  }
}
