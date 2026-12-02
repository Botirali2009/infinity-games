import * as Phaser from "phaser";
import { botSkill } from "../../core/match";
import type { RichLabel } from "../../core/icons";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { TopDownPlayer } from "../../core/TopDownPlayer";
import { AREA, floatText, floor, hudText, norm, puff, seatName, setClock, timerBox } from "../../core/tdkit";

/**
 * TREASURE HUNT (tepadan): maydonda yopiq sandiqlar. Yonida turib och (yashil halqa to'ladi).
 * Ichida: tanga (+1), tangalar (+3), yulduz (+5) yoki bomba (-3 va itarib yuboradi).
 * Ochilgan sandiq biroz o'tib yangidan paydo bo'ladi. 60 soniya, eng ko'p ochko yutadi.
 */

const ROUND_MS = 60_000;
const OPEN_MS = 650;
const OPEN_R = 58;
const RESPAWN_MS = 2600;
const SPOTS: [number, number][] = [];
for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) SPOTS.push([240 + c * 200, 210 + r * 175]);

type Loot = "coin" | "coins" | "star" | "bomb";
const LOOT_VALUE: Record<Loot, number> = { coin: 1, coins: 3, star: 5, bomb: -3 };

interface Chest {
  x: number;
  y: number;
  loot: Loot;
  open: boolean;
  img: Phaser.GameObjects.Image;
}

interface Hunter {
  seat: Seat;
  p: TopDownPlayer;
  score: number;
  chest: Chest | null;
  progress: number;
  ring: Phaser.GameObjects.Graphics;
  hud: RichLabel;
  bot?: { next: number; target: Chest | null; skill: number };
}

export class TreasureHuntScene extends MatchScene {
  private hs: Hunter[] = [];
  private chests: Chest[] = [];
  private timer!: Phaser.GameObjects.Text;

  constructor() {
    super("TreasureHunt");
  }

  create() {
    this.hs = [];
    this.chests = [];
    this.physics.world.setBounds(AREA.x0, AREA.y0, AREA.x1 - AREA.x0, AREA.y1 - AREA.y0);
    floor(this, "td-tile-sand", 0x8a6a3a);
    for (const [k, x, y, w] of [
      ["a-plant", 36, 220, 60],
      ["a-plant", 1246, 500, 60],
      ["a-rock", 36, 560, 56],
      ["a-rock", 1246, 180, 56],
    ] as [string, number, number, number][]) {
      const im = this.add.image(x, y, k).setDepth(-14);
      im.setScale(w / im.width);
    }
    for (const [x, y] of SPOTS) {
      const img = this.add.image(x, y, "a-crate").setDepth(6);
      img.setScale(64 / img.width);
      this.chests.push({ x, y, loot: this.roll(), open: false, img });
    }

    const starts = [
      { x: 140, y: 620 },
      { x: 1140, y: 620 },
      { x: 140, y: 150 },
      { x: 1140, y: 150 },
    ];
    this.seats(4).forEach((seat) => {
      const s = starts[seat.index];
      const p = new TopDownPlayer(this, seat.def, s.x, s.y, seatName(seat), 52);
      p.speed = 245;
      const h: Hunter = { seat, p, score: 0, chest: null, progress: 0, ring: this.add.graphics().setDepth(40), hud: hudText(this, seat.index) };
      if (!seat.human) h.bot = { next: 0, target: null, skill: botSkill(this.cfg, seat.index) };
      this.hs.push(h);
      this.refresh(h);
    });
    for (let i = 0; i < this.hs.length; i++) for (let j = i + 1; j < this.hs.length; j++) this.physics.add.collider(this.hs[i].p.zone, this.hs[j].p.zone);

    this.timer = timerBox(this, "1:00");
    this.setupMatch({ x: 735, y: 34 });
  }

  protected onGo() {
    this.hs.forEach((h) => (h.p.frozen = false));
  }

  private roll(): Loot {
    const r = Math.random();
    return r < 0.4 ? "coin" : r < 0.62 ? "coins" : r < 0.75 ? "star" : "bomb";
  }

  private refresh(h: Hunter) {
    h.hud.setText(`${seatName(h.seat)}  {medal}${h.score}`).setColor(h.seat.def.color);
  }

  private openChest(h: Hunter, c: Chest, time: number) {
    c.open = true;
    this.tweens.add({ targets: c.img, scale: c.img.scale * 1.25, alpha: 0, duration: 200 });
    const v = LOOT_VALUE[c.loot];
    if (c.loot === "bomb") {
      puff(this, c.x, c.y, "td-tank-boom", 180);
      this.cameras.main.shake(80, 0.004);
      for (const o of this.hs)
        if (Math.hypot(o.p.x - c.x, o.p.y - c.y) < 90) {
          o.p.stun(time, 450, c.x, c.y, 480);
          if (o === h) {
            o.score = Math.max(0, o.score + v);
            floatText(this, o.p.x, o.p.y - 40, `${v}`, "#ff6b6b");
            this.refresh(o);
          }
        }
    } else {
      const key = c.loot === "star" ? "a-star" : "a-coin";
      const n = c.loot === "coins" ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const im = this.add.image(c.x, c.y, key).setDepth(50);
        im.setScale((c.loot === "star" ? 48 : 30) / im.width);
        this.tweens.add({ targets: im, x: h.p.x + (i - 1) * 14, y: h.p.y - 30, duration: 320, delay: i * 70, ease: "Quad.in", onComplete: () => im.destroy() });
      }
      if (c.loot === "star") puff(this, c.x, c.y, "a-sparkle", 110);
      h.score += v;
      floatText(this, c.x, c.y - 30, `+${v}`);
      this.refresh(h);
    }
    for (const o of this.hs) if (o.chest === c) [o.chest, o.progress] = [null, 0];
    this.time.delayedCall(RESPAWN_MS, () => {
      if (this.ended) return;
      c.loot = this.roll();
      c.open = false;
      c.img.setAlpha(0).setScale(10 / c.img.width);
      this.tweens.add({ targets: c.img, alpha: 1, scale: 64 / c.img.width, duration: 300, ease: "Back.out" });
    });
  }

  private think(h: Hunter, time: number) {
    const bot = h.bot!;
    const me = h.p;
    if (time > bot.next || !bot.target || bot.target.open) {
      bot.next = time + 600 + Math.random() * 600;
      const others = this.hs.filter((o) => o !== h && o.bot?.target).map((o) => o.bot!.target);
      let best: Chest | null = null, bd = Infinity;
      for (const c of this.chests) {
        if (c.open) continue;
        const d = Math.hypot(c.x - me.x, c.y - me.y) + (others.includes(c) ? 200 : 0) + Math.random() * 120 * (1 - bot.skill);
        if (d < bd) [best, bd] = [c, d];
      }
      bot.target = best;
    }
    if (!bot.target) return { x: 0, y: 0 };
    const dx = bot.target.x - me.x, dy = bot.target.y - me.y;
    const d = Math.hypot(dx, dy);
    if (d < OPEN_R - 18) return { x: 0, y: 0 };
    return norm(dx, dy);
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;
    for (const h of this.hs) {
      const dir = !live ? { x: 0, y: 0 } : h.seat.human ? this.input2.vec(h.seat.human) : this.think(h, time);
      h.p.update(time, dt, dir);
      h.ring.clear();
      if (!live) continue;
      // eng yaqin yopiq sandiq
      let near: Chest | null = null, nd = OPEN_R;
      for (const c of this.chests) {
        if (c.open) continue;
        const d = Math.hypot(c.x - h.p.x, c.y - h.p.y);
        if (d < nd) [near, nd] = [c, d];
      }
      if (near !== h.chest) [h.chest, h.progress] = [near, 0];
      if (!h.chest) continue;
      h.progress += deltaMs;
      const k = Math.min(1, h.progress / OPEN_MS);
      h.ring.lineStyle(7, 0x000000, 0.35).strokeCircle(h.chest.x, h.chest.y, 44);
      h.ring.lineStyle(5, Phaser.Display.Color.HexStringToColor(h.seat.def.color).color, 1);
      h.ring.beginPath().arc(h.chest.x, h.chest.y, 44, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2).strokePath();
      if (k >= 1) this.openChest(h, h.chest, time);
    }
    if (!live) return;
    const left = ROUND_MS - this.elapsed();
    setClock(this.timer, left);
    if (left <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    this.hs.forEach((h) => {
      h.p.frozen = true;
      h.ring.clear();
    });
    const order = [...this.hs].sort((a, b) => b.score - a.score);
    this.finish(order.map((h) => ({ def: h.seat.def, human: h.seat.human, detail: `{medal}${h.score}` })));
  }
}
