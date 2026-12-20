import { attachHat } from "../../core/cosmetics";
import * as Phaser from "phaser";
import { humanTag } from "../../core/names";
import { botSkill } from "../../core/match";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { TD_RIG } from "../../config/td-rig.generated";
import { FONT } from "../../ui/button";

/**
 * SNAKE ARENA (tepadan): ilon bo'lib tanga yeysan va uzayasan. Boshing devorga yoki boshqa ilonning
 * tanasiga tegsa — chiqasan, tanang tangaga aylanadi. Oxirgi qolgan yoki 90 soniyadan keyin eng uzuni yutadi.
 */

const AREA = { x0: 60, y0: 92, x1: 1220, y1: 684 };
const ROUND_MS = 90_000;
const SPACING = 13;
const START_LEN = 10;
const SPEED = 175;
const R = 13;

type Pt = { x: number; y: number };

interface Snake {
  seat: Seat;
  /** boshning izi (bosh birinchi), har ~3px da nuqta */
  trail: Pt[];
  /** iz bo'yicha har SPACING px dagi bo'g'inlar (bosh = 0) */
  body: Pt[];
  heading: number;
  grow: number;
  score: number;
  out: boolean;
  outAt: number;
  head: Phaser.GameObjects.Container;
  label: Phaser.GameObjects.Text;
  bot?: { skill: number; next: number; turn: number };
}

interface Food {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  value: number;
}

export class SnakeArenaScene extends MatchScene {
  private snakes: Snake[] = [];
  private food: Food[] = [];
  private g!: Phaser.GameObjects.Graphics;
  private timer!: Phaser.GameObjects.Text;
  private chips: Phaser.GameObjects.Text[] = [];

  constructor() {
    super("SnakeArena");
  }

  create() {
    this.snakes = [];
    this.food = [];
    this.chips = [];
    this.add.tileSprite(0, 0, 1280, 720, "td-tile-grass").setOrigin(0).setTileScale(0.45).setDepth(-20);
    const border = this.add.graphics().setDepth(-15);
    border.fillStyle(0x0b3a12, 0.25).fillRoundedRect(AREA.x0, AREA.y0, AREA.x1 - AREA.x0, AREA.y1 - AREA.y0, 20);
    border.lineStyle(12, 0x6b3f1d).strokeRoundedRect(AREA.x0 - 6, AREA.y0 - 6, AREA.x1 - AREA.x0 + 12, AREA.y1 - AREA.y0 + 12, 24);
    border.lineStyle(6, 0x9a6233).strokeRoundedRect(AREA.x0 - 6, AREA.y0 - 6, AREA.x1 - AREA.x0 + 12, AREA.y1 - AREA.y0 + 12, 24);
    this.g = this.add.graphics().setDepth(10);

    const starts = [
      { x: 300, y: 560, h: -Math.PI / 4 },
      { x: 980, y: 560, h: (-3 * Math.PI) / 4 },
      { x: 300, y: 220, h: Math.PI / 4 },
      { x: 980, y: 220, h: (3 * Math.PI) / 4 },
    ];
    this.seats(4).forEach((seat) => {
      const s = starts[seat.index];
      const trail = Array.from({ length: START_LEN * 5 }, (_, i) => ({ x: s.x - Math.cos(s.h) * i * 3, y: s.y - Math.sin(s.h) * i * 3 }));
      const m = TD_RIG[seat.def.id];
      const face = this.add.image(0, 0, `td-${seat.def.id}-body`).setOrigin(m.cx / m.w, m.cy / m.h).setScale((R * 1.7) / m.r);
      const head = this.add.container(s.x, s.y, [face]).setDepth(12);
      attachHat(this, head, seat.def.id, R * 3.4, 0, 0, true);
      const tag = seat.human ? humanTag(seat.human) : seat.def.name;
      const label = this.add.text(s.x, s.y, tag, { fontFamily: FONT, fontSize: "13px", fontStyle: "900", color: "#ffffff", stroke: seat.def.color, strokeThickness: 5 }).setOrigin(0.5, 1).setDepth(40);
      const sn: Snake = { seat, trail, body: [], heading: s.h, grow: 0, score: 0, out: false, outAt: 0, head, label };
      if (!seat.human) sn.bot = { skill: botSkill(this.cfg, seat.index), next: 0, turn: 0 };
      this.rebuild(sn);
      this.snakes.push(sn);
      const cx = [180, 1100, 400, 880][seat.index];
      this.chips.push(this.add.text(cx, 40, "", { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: "#ffffff", backgroundColor: seat.def.color, padding: { x: 10, y: 4 } }).setOrigin(0.5).setDepth(100));
    });
    for (let i = 0; i < 14; i++) this.spawnFood();

    this.add.rectangle(640, 40, 120, 42, 0x1a1033, 0.9).setStrokeStyle(3, 0x9b5cff).setDepth(100);
    this.timer = this.add.text(640, 40, "1:30", { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
    this.setupMatch({ x: 720, y: 40 });
    this.draw();
  }

  private spawnFood(at?: { x: number; y: number }, value = 1) {
    let x = at?.x ?? 0, y = at?.y ?? 0;
    if (!at) {
      for (let k = 0; k < 20; k++) {
        x = Phaser.Math.Between(AREA.x0 + 30, AREA.x1 - 30);
        y = Phaser.Math.Between(AREA.y0 + 30, AREA.y1 - 30);
        if (!this.snakes.some((s) => s.body.some((p) => Math.hypot(p.x - x, p.y - y) < 40))) break;
      }
      value = Math.random() < 0.1 ? 3 : 1;
    }
    const img = this.add.image(x, y, value > 1 ? "a-star" : "a-coin").setDepth(5).setScale(0);
    const s = (value > 1 ? 30 : 24) / img.height;
    this.tweens.add({ targets: img, scale: s, duration: 200, ease: "Back.out" });
    this.food.push({ img, x, y, value });
  }

  /** Nuqta xavflimi: devor yoki ilon tanasi (o'z boshidan yaqin bo'g'inlar hisobga olinmaydi). */
  private danger(x: number, y: number, self: Snake | null, pad = 0) {
    if (x < AREA.x0 + R + pad || x > AREA.x1 - R - pad || y < AREA.y0 + R + pad || y > AREA.y1 - R - pad) return true;
    for (const s of this.snakes) {
      if (s.out) continue;
      const from = s === self ? 4 : 0;
      for (let i = from; i < s.body.length; i++) if (Math.hypot(s.body[i].x - x, s.body[i].y - y) < R * 2 - 4 + pad) return true;
    }
    return false;
  }

  private think(s: Snake): { x: number; y: number } {
    const bot = s.bot!;
    const h = s.body[0];
    let target: Food | null = null;
    let best = Infinity;
    for (const f of this.food) {
      const d = Math.hypot(f.x - h.x, f.y - h.y) - f.value * 40;
      if (d < best) {
        best = d;
        target = f;
      }
    }
    const want = target ? Math.atan2(target.y - h.y, target.x - h.x) : s.heading;
    // bir nechta yo'nalishni sinab ko'radi: xavfsiz va nishonga yaqinini tanlaydi
    let bestA = s.heading, bestScore = -Infinity;
    const look = 40 + bot.skill * 60;
    for (const da of [0, -0.4, 0.4, -0.8, 0.8, -1.3, 1.3, -1.9, 1.9]) {
      const a = s.heading + da;
      let score = -Math.abs(Phaser.Math.Angle.Wrap(want - a)) * 2;
      for (const k of [0.5, 1]) if (this.danger(h.x + Math.cos(a) * look * k, h.y + Math.sin(a) * look * k, s, 4)) score -= 100 * bot.skill + 20;
      if (score > bestScore) {
        bestScore = score;
        bestA = a;
      }
    }
    return { x: Math.cos(bestA), y: Math.sin(bestA) };
  }

  private kill(s: Snake, time: number) {
    s.out = true;
    s.outAt = time;
    for (let i = 0; i < s.body.length; i += 3) this.spawnFood({ x: Phaser.Math.Clamp(s.body[i].x, AREA.x0 + 20, AREA.x1 - 20), y: Phaser.Math.Clamp(s.body[i].y, AREA.y0 + 20, AREA.y1 - 20) }, 1);
    const b = this.add.image(s.body[0].x, s.body[0].y, "a-hit").setDepth(50).setScale(0.3);
    this.tweens.add({ targets: b, scale: 0.7, alpha: 0, duration: 350, onComplete: () => b.destroy() });
    s.head.setVisible(false);
    s.label.setVisible(false);
    if (this.snakes.filter((x) => !x.out).length <= 1) this.end();
  }

  /** Izdan bo'g'inlarni hosil qiladi va ortiqcha izni kesadi. */
  private rebuild(s: Snake) {
    const n = START_LEN + s.grow;
    const body: Pt[] = [s.trail[0]];
    let acc = 0;
    let last = 0;
    for (let i = 1; i < s.trail.length && body.length < n; i++) {
      const a = s.trail[i - 1], b = s.trail[i];
      acc += Math.hypot(b.x - a.x, b.y - a.y);
      if (acc >= SPACING) {
        body.push(b);
        acc = 0;
        last = i;
      }
    }
    s.body = body;
    s.trail.length = Math.min(s.trail.length, last + 8);
  }

  private draw() {
    this.g.clear();
    for (const s of this.snakes) {
      if (s.out) continue;
      const tint = s.seat.def.tint;
      const light = Phaser.Display.Color.ValueToColor(tint).lighten(25).color;
      for (let i = s.body.length - 1; i >= 1; i--) {
        const p = s.body[i];
        const r = R * (1 - (i / s.body.length) * 0.35);
        this.g.fillStyle(0x000000, 0.18).fillCircle(p.x + 2, p.y + 4, r);
        this.g.fillStyle(i % 4 < 2 ? tint : light).fillCircle(p.x, p.y, r);
      }
      const h = s.body[0];
      this.g.fillStyle(tint).fillCircle(h.x, h.y, R + 3);
      s.head.setPosition(h.x, h.y).setRotation(s.heading + Math.PI / 2);
      s.label.setPosition(h.x, h.y - 26);
    }
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;
    if (live) {
      for (const s of this.snakes) {
        if (s.out) continue;
        const dir = s.seat.human ? this.input2.vec(s.seat.human) : this.think(s);
        if (Math.hypot(dir.x, dir.y) > 0.3) s.heading = Phaser.Math.Angle.RotateTo(s.heading, Math.atan2(dir.y, dir.x), dt * 5);
        // kichik qadamlar bilan iz yozish (past kadr tezligida ham silliq)
        let dist = SPEED * dt;
        while (dist > 0) {
          const st = Math.min(3, dist);
          const h = s.trail[0];
          s.trail.unshift({ x: h.x + Math.cos(s.heading) * st, y: h.y + Math.sin(s.heading) * st });
          dist -= st;
        }
        this.rebuild(s);
      }
      for (const s of this.snakes) {
        if (s.out) continue;
        const h = s.body[0];
        if (h.x < AREA.x0 + R || h.x > AREA.x1 - R || h.y < AREA.y0 + R || h.y > AREA.y1 - R) {
          this.kill(s, time);
          continue;
        }
        let hit = false;
        for (const o of this.snakes) {
          if (o.out || hit) continue;
          for (let i = o === s ? 4 : 0; i < o.body.length; i++) {
            const lim = o !== s && i === 0 ? R * 2 : R * 2 - 6;
            if (Math.hypot(o.body[i].x - h.x, o.body[i].y - h.y) < lim) {
              hit = true;
              break;
            }
          }
        }
        if (hit) {
          this.kill(s, time);
          continue;
        }
        for (const f of [...this.food]) {
          if (Math.hypot(f.x - h.x, f.y - h.y) < R + 14) {
            s.grow += f.value * 2;
            s.score += f.value;
            f.img.destroy();
            this.food = this.food.filter((x) => x !== f);
            if (this.food.length < 14) this.spawnFood();
          }
        }
      }
    }
    this.draw();
    this.snakes.forEach((s, i) => this.chips[i].setText(`${s.seat.human ? humanTag(s.seat.human) : s.seat.def.name} ${s.score}`).setAlpha(s.out ? 0.45 : 1));
    if (!live) return;
    const left = Math.max(0, ROUND_MS - this.elapsed());
    const sec = Math.ceil(left / 1000);
    this.timer.setText(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`).setColor(sec <= 10 ? "#ff6b6b" : "#ffffff");
    if (left <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    const order = [...this.snakes].sort((a, b) => (a.out !== b.out ? (a.out ? 1 : -1) : a.out ? b.outAt - a.outAt : b.score - a.score));
    this.finish(order.map((s) => ({ def: s.seat.def, human: s.seat.human, detail: `{coin}${s.score}${s.out ? "" : "  {heart}"}` })));
  }
}
