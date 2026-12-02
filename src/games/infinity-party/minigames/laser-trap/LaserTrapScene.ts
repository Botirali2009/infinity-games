import * as Phaser from "phaser";
import { botSkill } from "../../core/match";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { TopDownPlayer } from "../../core/TopDownPlayer";
import { FONT } from "../../ui/button";
import { drawIsland, ISLAND } from "../sumo-push/SumoPushScene";

/**
 * LASER TRAP (tepadan): orolcha markazidan aylanuvchi lazer nurlari. Nurdan oldinda yugur, tegsang jon ketadi.
 * Vaqt o'tgan sari nurlar ko'payadi, tezlashadi va ba'zan yo'nalishini o'zgartiradi.
 * Har kimda 3 jon. Oxirgi qolgan yoki 75 soniyadan keyin eng ko'p jonli yutadi.
 */

const ROUND_MS = 75_000;
const LIVES = 3;
const BEAM_LEN = ISLAND.r - 10;

interface Dodger {
  seat: Seat;
  p: TopDownPlayer;
  lives: number;
  out: boolean;
  outAt: number;
  invuln: number;
  hud: Phaser.GameObjects.Text;
  bot?: { skill: number; radius: number };
}

export class LaserTrapScene extends MatchScene {
  private ds: Dodger[] = [];
  private angle = 0;
  private dir = 1;
  private beams = 2;
  private nextFlip = 0;
  private g!: Phaser.GameObjects.Graphics;
  private timer!: Phaser.GameObjects.Text;

  constructor() {
    super("LaserTrap");
  }

  create() {
    this.ds = [];
    this.angle = 0;
    this.dir = 1;
    this.beams = 2;
    this.nextFlip = 12_000;
    this.physics.world.setBounds(0, 0, 1280, 720);
    drawIsland(this);
    this.g = this.add.graphics().setDepth(30);
    // markaziy minora
    this.add.circle(ISLAND.x, ISLAND.y, 26, 0x3d2280).setStrokeStyle(5, 0xff4fa3).setDepth(31);

    this.seats(4).forEach((seat) => {
      const a = [Math.PI * 0.75, Math.PI * 0.25, -Math.PI * 0.75, -Math.PI * 0.25][seat.index];
      const tag = seat.human ? `P${seat.human}` : seat.def.name;
      const p = new TopDownPlayer(this, seat.def, ISLAND.x + Math.cos(a) * 150, ISLAND.y + Math.sin(a) * 120, tag, 50);
      p.speed = 235;
      const hx = [110, 1170, 110, 1170][seat.index], hy = [690, 690, 30, 30][seat.index];
      const hud = this.add.text(hx, hy, "", { fontFamily: FONT, fontSize: "15px", fontStyle: "900", color: "#ffffff", backgroundColor: "#1a1033dd", padding: { x: 10, y: 4 } }).setOrigin(0.5).setDepth(100);
      const d: Dodger = { seat, p, lives: LIVES, out: false, outAt: 0, invuln: 0, hud };
      if (!seat.human) d.bot = { skill: botSkill(this.cfg, seat.index), radius: 80 + Math.random() * 35 };
      this.ds.push(d);
      this.refresh(d);
    });
    for (let i = 0; i < this.ds.length; i++) for (let j = i + 1; j < this.ds.length; j++) this.physics.add.collider(this.ds[i].p.zone, this.ds[j].p.zone);

    this.add.rectangle(640, 30, 120, 42, 0x1a1033, 0.9).setStrokeStyle(3, 0x9b5cff).setDepth(100);
    this.timer = this.add.text(640, 30, "1:15", { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
    this.setupMatch({ x: 720, y: 30 });
  }

  protected onGo() {
    this.ds.forEach((d) => (d.p.frozen = false));
  }

  private refresh(d: Dodger) {
    const name = d.seat.human ? `P${d.seat.human}` : d.seat.def.name;
    d.hud.setText(`${name}  ${Math.max(0, d.lives)} jon`).setColor(d.seat.def.color).setAlpha(d.out ? 0.45 : 1);
  }

  private speed() {
    return Math.min(1.95, 0.9 + (this.elapsed() / ROUND_MS) * 1.3); // rad/s
  }

  private beamAngles() {
    return Array.from({ length: this.beams }, (_, i) => this.angle + (i * Math.PI * 2) / this.beams);
  }

  private hitBeam(x: number, y: number) {
    const dx = x - ISLAND.x, dy = y - ISLAND.y;
    const r = Math.hypot(dx, dy);
    if (r < 30 || r > BEAM_LEN + 10) return false;
    const a = Math.atan2(dy, dx);
    // nurga perpendikulyar masofa
    return this.beamAngles().some((b) => {
      const da = Math.abs(Phaser.Math.Angle.Wrap(a - b));
      return da < Math.PI / 2 && Math.sin(da) * r < 20;
    });
  }

  private think(d: Dodger) {
    const bot = d.bot!;
    const me = d.p;
    const dx = me.x - ISLAND.x, dy = me.y - ISLAND.y;
    const a = Math.atan2(dy, dx);
    const r = Math.hypot(dx, dy);
    // nurdan oldinga — aylanish yo'nalishida yuguradi; nur yaqin bo'lsa tezroq
    const ahead = this.beamAngles().map((b) => Phaser.Math.Angle.Wrap((a - b) * this.dir)).filter((x) => x > 0);
    const behindGap = Math.min(...ahead.map((x) => x), Math.PI);
    const tangent = { x: -Math.sin(a) * this.dir, y: Math.cos(a) * this.dir };
    const radial = (bot.radius - r) / 80;
    let x = tangent.x + (dx / (r || 1)) * radial;
    let y = tangent.y + (dy / (r || 1)) * radial;
    // nur ancha orqada bo'lsa sekinlashadi (boshqa nurga yetib olmaslik uchun)
    const urgency = behindGap < 0.6 + (1 - bot.skill) * 0.4 ? 1 : 0.55;
    const len = Math.hypot(x, y) || 1;
    x = (x / len) * urgency;
    y = (y / len) * urgency;
    // past mahorat: chalg'ish
    const wob = (1 - bot.skill) * 0.9 * Math.sin(this.elapsed() / 380 + d.seat.index * 2);
    x += -y * wob;
    y += x * wob;
    return { x, y };
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;
    if (live) {
      this.angle += this.speed() * this.dir * dt;
      if (this.elapsed() > 25_000) this.beams = 3;
      if (this.elapsed() > 50_000) this.beams = 4;
      if (this.elapsed() > this.nextFlip) {
        this.dir *= -1;
        this.nextFlip = this.elapsed() + 9000 + Math.random() * 6000;
      }
    }
    for (const d of this.ds) {
      if (d.out) continue;
      const dir = !live ? { x: 0, y: 0 } : d.seat.human ? this.input2.vec(d.seat.human) : this.think(d);
      d.p.update(time, dt, dir);
      // orolchadan chiqmaydi
      const dx = d.p.x - ISLAND.x, dy = (d.p.y - ISLAND.y) * 1.12;
      const dist = Math.hypot(dx, dy);
      const lim = ISLAND.r - 26;
      if (dist > lim) d.p.body.reset(ISLAND.x + (dx * lim) / dist, ISLAND.y + (dy * lim) / dist / 1.12);
      d.p.rig.setAlpha(time < d.invuln && Math.floor(time / 90) % 2 ? 0.45 : 1);
      if (live && time > d.invuln && this.hitBeam(d.p.x, d.p.y)) {
        d.lives--;
        d.invuln = time + 1500;
        d.p.stun(time, 300, ISLAND.x, ISLAND.y, 200);
        const fx = this.add.image(d.p.x, d.p.y, "a-hit").setDepth(50).setScale(0.3);
        this.tweens.add({ targets: fx, scale: 0.6, alpha: 0, duration: 300, onComplete: () => fx.destroy() });
        if (d.lives <= 0) {
          d.out = true;
          d.outAt = time;
          d.p.frozen = true;
          d.p.body.enable = false;
          d.p.label.setVisible(false);
          this.tweens.add({ targets: d.p.rig, alpha: 0.15, duration: 300 });
          if (this.ds.filter((x) => !x.out).length <= 1) this.end();
        }
        this.refresh(d);
      }
    }
    // nurlarni chizish
    const g = this.g;
    g.clear();
    for (const b of this.beamAngles()) {
      const x1 = ISLAND.x + Math.cos(b) * 26, y1 = ISLAND.y + Math.sin(b) * 26;
      const x2 = ISLAND.x + Math.cos(b) * BEAM_LEN, y2 = ISLAND.y + Math.sin(b) * BEAM_LEN * 0.9;
      g.lineStyle(26, 0xff2d6f, 0.18).lineBetween(x1, y1, x2, y2);
      g.lineStyle(12, 0xff4fa3, 0.55).lineBetween(x1, y1, x2, y2);
      g.lineStyle(4, 0xffffff, 0.95).lineBetween(x1, y1, x2, y2);
      g.fillStyle(0xff4fa3).fillCircle(x2, y2, 8);
    }
    if (!live) return;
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
