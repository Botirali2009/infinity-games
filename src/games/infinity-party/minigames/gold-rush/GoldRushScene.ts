import * as Phaser from "phaser";
import { botSkill } from "../../core/match";
import type { RichLabel } from "../../core/icons";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { TopDownPlayer } from "../../core/TopDownPlayer";
import { AREA, clampArea, floatText, floor, hudText, norm, puff, seatName, setClock, timerBox } from "../../core/tdkit";

/**
 * GOLD RUSH (tepadan): maydonga tanga va yulduz sochiladi, eng ko'p yig'gan yutadi.
 * Minalar paydo bo'lib, miltillab portlaydi: tegsa tangalaringning yarmi atrofga sochiladi.
 * 60 soniya.
 */

const ROUND_MS = 60_000;
const COINS_ON_FIELD = 14;
const PICK_R = 36;
const MINE_WARN = 1500;
const MINE_R = 74;

interface Coin {
  img: Phaser.GameObjects.Image;
  value: number;
  bornAt: number;
}

interface Mine {
  x: number;
  y: number;
  at: number;
  img: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Arc;
}

interface Digger {
  seat: Seat;
  p: TopDownPlayer;
  score: number;
  invuln: number;
  hud: RichLabel;
  bot?: { next: number; plan: { x: number; y: number }; skill: number };
}

export class GoldRushScene extends MatchScene {
  private ds: Digger[] = [];
  private coins: Coin[] = [];
  private mines: Mine[] = [];
  private nextMine = 0;
  private nextStar = 0;
  private timer!: Phaser.GameObjects.Text;

  constructor() {
    super("GoldRush");
  }

  create() {
    this.ds = [];
    this.coins = [];
    this.mines = [];
    this.physics.world.setBounds(AREA.x0, AREA.y0, AREA.x1 - AREA.x0, AREA.y1 - AREA.y0);
    floor(this, "td-tile-grass", 0x6b4a2a);
    for (const [k, x, y, w] of [
      ["a-rock", 36, 220, 60],
      ["a-rock", 1246, 500, 56],
      ["a-bush", 36, 560, 64],
      ["a-bush", 1246, 200, 64],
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
      const p = new TopDownPlayer(this, seat.def, s.x, s.y, seatName(seat), 54);
      p.speed = 245;
      const d: Digger = { seat, p, score: 0, invuln: 0, hud: hudText(this, seat.index) };
      if (!seat.human) d.bot = { next: 0, plan: { x: 0, y: 0 }, skill: botSkill(this.cfg, seat.index) };
      this.ds.push(d);
      this.refresh(d);
    });
    for (let i = 0; i < this.ds.length; i++) for (let j = i + 1; j < this.ds.length; j++) this.physics.add.collider(this.ds[i].p.zone, this.ds[j].p.zone);
    for (let i = 0; i < COINS_ON_FIELD; i++) this.spawnCoin(1, 0);

    this.timer = timerBox(this, "1:00");
    this.setupMatch({ x: 735, y: 34 });
  }

  protected onGo() {
    this.ds.forEach((d) => (d.p.frozen = false));
    this.nextMine = this.clock + 2500;
    this.nextStar = this.clock + 5000;
  }

  private refresh(d: Digger) {
    d.hud.setText(`${seatName(d.seat)}  {coin}${d.score}`).setColor(d.seat.def.color);
  }

  private freeSpot(minDist: number) {
    for (let k = 0; k < 20; k++) {
      const x = Phaser.Math.Between(AREA.x0 + 40, AREA.x1 - 40);
      const y = Phaser.Math.Between(AREA.y0 + 40, AREA.y1 - 40);
      if (this.ds.every((d) => Math.hypot(d.p.x - x, d.p.y - y) > minDist)) return { x, y };
    }
    return { x: 640, y: 380 };
  }

  private spawnCoin(value: number, time: number, at?: { x: number; y: number }) {
    const pos = at ?? this.freeSpot(120);
    const img = this.add.image(pos.x, pos.y, value >= 5 ? "a-star" : "a-coin").setDepth(8);
    img.setScale((value >= 5 ? 46 : 30) / img.width);
    this.tweens.add({ targets: img, y: pos.y - 5, duration: 600 + Math.random() * 300, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    if (value >= 5) this.tweens.add({ targets: img, angle: 360, duration: 3000, repeat: -1 });
    this.coins.push({ img, value, bornAt: time });
  }

  private spawnMine(time: number) {
    const { x, y } = this.freeSpot(90);
    const img = this.add.image(x, y, "td-tank-mine").setDepth(6);
    img.setScale(44 / img.width);
    const ring = this.add.circle(x, y, MINE_R, 0xff3b3b, 0.12).setStrokeStyle(3, 0xff3b3b, 0.8).setDepth(5);
    this.tweens.add({ targets: img, alpha: 0.4, duration: 150, yoyo: true, repeat: -1 });
    this.mines.push({ x, y, at: time + MINE_WARN, img, ring });
  }

  private explode(m: Mine, time: number) {
    m.img.destroy();
    m.ring.destroy();
    puff(this, m.x, m.y, "td-tank-boom", MINE_R * 2.4);
    this.cameras.main.shake(70, 0.003);
    for (const d of this.ds) {
      if (time < d.invuln || Math.hypot(d.p.x - m.x, d.p.y - m.y) > MINE_R + 14) continue;
      d.invuln = time + 1200;
      d.p.stun(time, 450, m.x, m.y, 460);
      const lost = Math.min(8, Math.floor(d.score / 2));
      if (lost > 0) {
        d.score -= lost;
        floatText(this, d.p.x, d.p.y - 40, `-${lost}`, "#ff6b6b");
        for (let i = 0; i < lost; i++) {
          const a = Math.random() * Math.PI * 2, r = 60 + Math.random() * 70;
          this.spawnCoin(1, time, clampArea(d.p.x + Math.cos(a) * r, d.p.y + Math.sin(a) * r, 30));
        }
      }
      this.refresh(d);
    }
  }

  private think(d: Digger, time: number) {
    const bot = d.bot!;
    if (time < bot.next) return bot.plan;
    bot.next = time + 120 + Math.random() * 260 * (1 - bot.skill);
    const me = d.p;
    // eng foydali tanga: qiymat / masofa; boshqalar yaqinroq bo'lsa kamroq
    let best: Coin | null = null, bestS = -1;
    for (const c of this.coins) {
      const dist = Math.hypot(c.img.x - me.x, c.img.y - me.y) + 40;
      const rival = Math.min(...this.ds.filter((o) => o !== d).map((o) => Math.hypot(c.img.x - o.p.x, c.img.y - o.p.y)));
      const s = (c.value / dist) * (rival < dist - 60 ? 0.5 : 1) * (0.85 + Math.random() * 0.3);
      if (s > bestS) [best, bestS] = [c, s];
    }
    let fx = best ? best.img.x - me.x : 640 - me.x;
    let fy = best ? best.img.y - me.y : 380 - me.y;
    const n = norm(fx, fy);
    fx = n.x;
    fy = n.y;
    for (const m of this.mines) {
      const dist = Math.hypot(me.x - m.x, me.y - m.y);
      const reach = MINE_R + 50;
      if (dist < reach && Math.random() < 0.35 + bot.skill * 0.65) {
        const k = ((reach - dist) / reach) * 3;
        fx += ((me.x - m.x) / (dist || 1)) * k;
        fy += ((me.y - m.y) / (dist || 1)) * k;
      }
    }
    return (bot.plan = norm(fx, fy));
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;
    for (const d of this.ds) {
      const dir = !live ? { x: 0, y: 0 } : d.seat.human ? this.input2.vec(d.seat.human) : this.think(d, time);
      d.p.update(time, dt, dir);
      if (time < d.invuln) d.p.rig.setAlpha(Math.floor(time / 90) % 2 ? 0.5 : 1);
      if (!live) continue;
      for (const c of [...this.coins]) {
        if (time - c.bornAt < 350) continue; // sochilgan tanga darhol qaytib olinmaydi
        if (Math.hypot(c.img.x - d.p.x, c.img.y - d.p.y) < PICK_R) {
          d.score += c.value;
          floatText(this, c.img.x, c.img.y - 20, `+${c.value}`);
          if (c.value >= 5) puff(this, c.img.x, c.img.y, "a-sparkle", 80);
          this.tweens.killTweensOf(c.img);
          c.img.destroy();
          this.coins = this.coins.filter((x) => x !== c);
          this.refresh(d);
        }
      }
    }
    if (!live) return;
    const t = this.elapsed() / ROUND_MS;
    if (this.coins.filter((c) => c.value === 1).length < COINS_ON_FIELD) this.spawnCoin(1, time);
    if (time > this.nextStar) {
      this.spawnCoin(5, time);
      this.nextStar = time + 6000 + Math.random() * 3000;
    }
    if (time > this.nextMine) {
      const n = 1 + Math.floor(t * 2.5);
      for (let i = 0; i < n; i++) this.spawnMine(time);
      this.nextMine = time + Math.max(1100, 2600 - t * 1500);
    }
    for (const m of [...this.mines])
      if (time >= m.at) {
        this.explode(m, time);
        this.mines = this.mines.filter((x) => x !== m);
      }
    const left = ROUND_MS - this.elapsed();
    setClock(this.timer, left);
    if (left <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    this.ds.forEach((d) => (d.p.frozen = true));
    const order = [...this.ds].sort((a, b) => b.score - a.score);
    this.finish(order.map((d) => ({ def: d.seat.def, human: d.seat.human, detail: `{coin}${d.score}` })));
  }
}
