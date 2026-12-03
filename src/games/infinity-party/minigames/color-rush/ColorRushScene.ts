import * as Phaser from "phaser";
import { humanTag } from "../../core/names";
import { botSkill } from "../../core/match";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { TopDownPlayer } from "../../core/TopDownPlayer";
import { FONT } from "../../ui/button";

/**
 * COLOR RUSH (tepadan): yurgan plitkang o'z rangingga bo'yaladi, raqibnikini ham qayta bo'yaysan.
 * Chelak — atrofdagi 3x3 maydonni bir zumda bo'yaydi. Valik — 5 soniya tezroq va kengroq bo'yash.
 * 60 soniyadan keyin eng ko'p plitka kimda bo'lsa, o'sha yutadi.
 */

const CELL = 64;
const COLS = 18;
const ROWS = 10;
const OX = (1280 - COLS * CELL) / 2;
const OY = 72;
const ROUND_MS = 60_000;
const COLOR_OF: Record<string, string> = { bolt: "blue", ray: "red", blaze: "yellow", mint: "green" };
const START = [
  { c: 1, r: ROWS - 2 },
  { c: COLS - 2, r: ROWS - 2 },
  { c: 1, r: 1 },
  { c: COLS - 2, r: 1 },
];

interface Painter {
  seat: Seat;
  p: TopDownPlayer;
  count: number;
  rollerUntil: number;
  chip: Phaser.GameObjects.Text;
  bot?: { next: number; target: { c: number; r: number }; skill: number };
}

export class ColorRushScene extends MatchScene {
  private owner: number[][] = [];
  private tiles: Phaser.GameObjects.Image[][] = [];
  private painters: Painter[] = [];
  private items: { img: Phaser.GameObjects.Image; kind: "bucket" | "roller"; c: number; r: number }[] = [];
  private timer!: Phaser.GameObjects.Text;
  private nextItem = 0;

  constructor() {
    super("ColorRush");
  }

  create() {
    this.painters = [];
    this.items = [];
    this.nextItem = 4000;
    this.physics.world.setBounds(OX, OY, COLS * CELL, ROWS * CELL);
    const bg = this.add.image(640, 360, "td-paint-bg").setDepth(-20);
    bg.setScale(Math.max(1280 / bg.width, 720 / bg.height)).setAlpha(0.9);
    this.add.rectangle(640, OY + (ROWS * CELL) / 2, COLS * CELL + 16, ROWS * CELL + 16, 0x3d2280, 0.9).setDepth(-11);

    this.owner = Array.from({ length: ROWS }, () => Array(COLS).fill(-1));
    this.tiles = Array.from({ length: ROWS }, (_, r) =>
      Array.from({ length: COLS }, (_, c) => this.add.image(OX + c * CELL + CELL / 2, OY + r * CELL + CELL / 2, "td-paint-tile").setDisplaySize(CELL + 1, CELL + 1).setDepth(-10)),
    );

    this.seats(4).forEach((seat) => {
      const s = START[seat.index];
      const tag = seat.human ? humanTag(seat.human) : seat.def.name;
      const p = new TopDownPlayer(this, seat.def, OX + s.c * CELL + CELL / 2, OY + s.r * CELL + CELL / 2, tag, 52);
      p.speed = 250;
      const cx = [180, 1100, 180, 1100][seat.index], cy = [36, 36, 36, 36][seat.index];
      const chip = this.add
        .text(seat.index < 2 ? cx : cx + (seat.index === 2 ? 150 : -150), cy, "0%", { fontFamily: FONT, fontSize: "20px", fontStyle: "900", color: "#ffffff", backgroundColor: seat.def.color, padding: { x: 10, y: 4 } })
        .setOrigin(0.5)
        .setDepth(100);
      const pt: Painter = { seat, p, count: 0, rollerUntil: 0, chip };
      if (!seat.human) pt.bot = { next: 0, target: s, skill: botSkill(this.cfg, seat.index) };
      this.painters.push(pt);
    });
    for (let i = 0; i < this.painters.length; i++)
      for (let j = i + 1; j < this.painters.length; j++) this.physics.add.collider(this.painters[i].p.zone, this.painters[j].p.zone);

    this.add.rectangle(640, 36, 120, 44, 0x1a1033, 0.9).setStrokeStyle(3, 0x9b5cff).setDepth(100);
    this.timer = this.add.text(640, 36, "1:00", { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
    this.setupMatch({ x: 730, y: 36 });
  }

  protected onGo() {
    this.painters.forEach((pt) => (pt.p.frozen = false));
  }

  private cellAt(x: number, y: number) {
    return { c: Math.floor((x - OX) / CELL), r: Math.floor((y - OY) / CELL) };
  }

  private paint(c: number, r: number, who: number) {
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return;
    const prev = this.owner[r][c];
    if (prev === who) return;
    if (prev >= 0) this.painters[prev].count--;
    this.owner[r][c] = who;
    this.painters[who].count++;
    const t = this.tiles[r][c];
    t.setTexture(`td-paint-tile_${COLOR_OF[this.painters[who].seat.def.id]}`).setDisplaySize(CELL + 1, CELL + 1);
    t.setScale(t.scaleX * 0.8, t.scaleY * 0.8);
    this.tweens.add({ targets: t, scaleX: t.scaleX / 0.8, scaleY: t.scaleY / 0.8, duration: 140, ease: "Back.out" });
  }

  private spawnItem() {
    for (let tries = 0; tries < 20; tries++) {
      const c = Phaser.Math.Between(2, COLS - 3), r = Phaser.Math.Between(1, ROWS - 2);
      if (this.items.some((i) => i.c === c && i.r === r)) continue;
      const kind = Math.random() < 0.5 ? "bucket" : "roller";
      const img = this.add.image(OX + c * CELL + CELL / 2, OY + r * CELL + CELL / 2, `td-paint-${kind}`).setDepth(15).setScale(0);
      const s = 48 / img.height;
      this.tweens.add({ targets: img, scale: s, duration: 250, ease: "Back.out" });
      this.tweens.add({ targets: img, angle: 8, duration: 500, yoyo: true, repeat: -1, delay: 250 });
      this.items.push({ img, kind, c, r });
      return;
    }
  }

  private splash(who: number, c: number, r: number) {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) this.paint(c + dc, r + dr, who);
    const col = COLOR_OF[this.painters[who].seat.def.id];
    const s = this.add.image(OX + c * CELL + CELL / 2, OY + r * CELL + CELL / 2, `td-paint-splat_${col}`).setDepth(30).setScale(0.2);
    this.tweens.add({ targets: s, scale: 0.75, alpha: 0, duration: 450, onComplete: () => s.destroy() });
  }

  /** Bot: eng yaqin "o'ziniki bo'lmagan" plitkalar to'plamiga boradi. */
  private think(pt: Painter, idx: number, time: number) {
    const bot = pt.bot!;
    const here = this.cellAt(pt.p.x, pt.p.y);
    if (time >= bot.next || (here.c === bot.target.c && here.r === bot.target.r)) {
      bot.next = time + 700 + Math.random() * 600;
      const item = this.items.find((i) => Math.abs(i.c - here.c) + Math.abs(i.r - here.r) < 5);
      if (item && Math.random() < bot.skill) bot.target = { c: item.c, r: item.r };
      else {
        let best = -Infinity;
        for (let k = 0; k < 24; k++) {
          const c = Phaser.Math.Between(0, COLS - 1), r = Phaser.Math.Between(0, ROWS - 1);
          let gain = 0;
          for (let dr = -1; dr <= 1; dr++)
            for (let dc = -1; dc <= 1; dc++) {
              const o = this.owner[r + dr]?.[c + dc];
              if (o === undefined) continue;
              gain += o === idx ? 0 : o === -1 ? 1 : 1.4;
            }
          const score = gain * 3 - (Math.abs(c - here.c) + Math.abs(r - here.r)) * (0.6 + bot.skill * 0.4);
          if (score > best) {
            best = score;
            bot.target = { c, r };
          }
        }
      }
    }
    const tx = OX + bot.target.c * CELL + CELL / 2, ty = OY + bot.target.r * CELL + CELL / 2;
    const dx = tx - pt.p.x, dy = ty - pt.p.y;
    const d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;
    this.painters.forEach((pt, idx) => {
      const dir = !live ? { x: 0, y: 0 } : pt.seat.human ? this.input2.vec(pt.seat.human) : this.think(pt, idx, time);
      const fast = time < pt.rollerUntil;
      pt.p.update(time, dt, dir, fast ? 1.3 : 1);
      if (!live) return;
      const { c, r } = this.cellAt(pt.p.x, pt.p.y);
      this.paint(c, r, idx);
      if (fast) {
        // valik: yonidagi plitkalarni ham bo'yaydi
        const side = pt.p.facing + Math.PI / 2;
        const o1 = this.cellAt(pt.p.x + Math.cos(side) * CELL * 0.7, pt.p.y + Math.sin(side) * CELL * 0.7);
        const o2 = this.cellAt(pt.p.x - Math.cos(side) * CELL * 0.7, pt.p.y - Math.sin(side) * CELL * 0.7);
        this.paint(o1.c, o1.r, idx);
        this.paint(o2.c, o2.r, idx);
      }
      for (const it of [...this.items]) {
        if (it.c !== c || it.r !== r) continue;
        if (it.kind === "bucket") this.splash(idx, c, r);
        else pt.rollerUntil = time + 5000;
        it.img.destroy();
        this.items = this.items.filter((x) => x !== it);
      }
    });
    if (!live) return;
    if (this.elapsed() > this.nextItem && this.items.length < 3) {
      this.spawnItem();
      this.nextItem = this.elapsed() + 5000;
    }
    const total = COLS * ROWS;
    this.painters.forEach((pt) => pt.chip.setText(`${Math.round((pt.count / total) * 100)}%`));
    const left = Math.max(0, ROUND_MS - this.elapsed());
    const s = Math.ceil(left / 1000);
    this.timer.setText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`).setColor(s <= 10 ? "#ff6b6b" : "#ffffff");
    if (left <= 0) this.end();
  }

  private end() {
    const total = COLS * ROWS;
    this.painters.forEach((pt) => (pt.p.frozen = true));
    const order = [...this.painters].sort((a, b) => b.count - a.count);
    this.finish(order.map((pt) => ({ def: pt.seat.def, human: pt.seat.human, detail: `${Math.round((pt.count / total) * 100)}%` })));
  }
}
