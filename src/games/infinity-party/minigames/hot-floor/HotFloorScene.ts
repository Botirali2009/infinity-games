import * as Phaser from "phaser";
import { botSkill } from "../../core/match";
import type { RichLabel } from "../../core/icons";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { TopDownPlayer } from "../../core/TopDownPlayer";
import { FONT } from "../../ui/button";
import { hudText, seatName, setClock, timerBox } from "../../core/tdkit";

/**
 * HOT FLOOR (tepadan): pol rangli plitkalardan iborat. Rang e'lon qilinadi —
 * vaqt tugaguncha shu rangdagi plitkaga yetib ol, qolgan plitkalar tushib ketadi.
 * Har raund tezlashadi. 3 jon, oxirgi qolgan yoki 80 soniyadan keyin eng ko'p jonli yutadi.
 */

const ROUND_MS = 80_000;
const LIVES = 3;
const COLS = 10;
const ROWS = 6;
const TILE = 100;
const GX = 640 - (COLS * TILE) / 2;
const GY = 400 - (ROWS * TILE) / 2;
const DROP_MS = 1400;

const COLORS = [
  { key: "blue", name: "KO'K", hex: 0x1769ff, css: "#3d8bff" },
  { key: "red", name: "QIZIL", hex: 0xf04452, css: "#ff5a68" },
  { key: "yellow", name: "SARIQ", hex: 0xffc93c, css: "#ffd54a" },
  { key: "green", name: "YASHIL", hex: 0x2fc46b, css: "#3fe07f" },
];

interface Cell {
  c: number;
  img: Phaser.GameObjects.Image;
}

interface Hopper {
  seat: Seat;
  p: TopDownPlayer;
  lives: number;
  out: boolean;
  outAt: number;
  falling: boolean;
  hud: RichLabel;
  bot?: { skill: number; react: number; target: { x: number; y: number } | null };
}

export class HotFloorScene extends MatchScene {
  private hs: Hopper[] = [];
  private cells: Cell[] = [];
  private phase: "show" | "drop" | "idle" = "idle";
  private phaseEnd = 0;
  private color = 0;
  private round = 0;
  private timer!: Phaser.GameObjects.Text;
  private sign!: Phaser.GameObjects.Container;
  private signBar!: Phaser.GameObjects.Rectangle;
  private signText!: Phaser.GameObjects.Text;
  private showMs = 3000;

  constructor() {
    super("HotFloor");
  }

  create() {
    this.hs = [];
    this.cells = [];
    this.phase = "idle";
    this.round = 0;
    const bg = this.add.image(640, 360, "td-paint-bg").setDepth(-30);
    bg.setScale(Math.max(1280 / bg.width, 720 / bg.height));
    this.add.rectangle(0, 0, 1280, 720, 0x0b1a3a, 0.45).setOrigin(0).setDepth(-29);
    this.add.rectangle(640, 400, COLS * TILE + 24, ROWS * TILE + 24, 0x1a1033, 0.85).setStrokeStyle(6, 0x9b5cff).setDepth(-20);
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const img = this.add.image(GX + c * TILE + TILE / 2, GY + r * TILE + TILE / 2, "td-paint-tile").setDepth(-10);
        img.setScale((TILE - 4) / img.width);
        this.cells.push({ c: 0, img });
      }
    this.shuffle();
    this.physics.world.setBounds(GX, GY, COLS * TILE, ROWS * TILE);

    const starts = [
      [3, 4],
      [6, 4],
      [3, 1],
      [6, 1],
    ];
    this.seats(4).forEach((seat) => {
      const [c, r] = starts[seat.index];
      const p = new TopDownPlayer(this, seat.def, GX + c * TILE + 50, GY + r * TILE + 50, seatName(seat), 50);
      p.speed = 250;
      const h: Hopper = { seat, p, lives: LIVES, out: false, outAt: 0, falling: false, hud: hudText(this, seat.index) };
      if (!seat.human) h.bot = { skill: botSkill(this.cfg, seat.index), react: 0, target: null };
      this.hs.push(h);
      this.refresh(h);
    });
    for (let i = 0; i < this.hs.length; i++) for (let j = i + 1; j < this.hs.length; j++) this.physics.add.collider(this.hs[i].p.zone, this.hs[j].p.zone);

    // e'lon taxtasi: rang nomi + qolgan vaqt chizig'i
    this.sign = this.add.container(640, 34).setDepth(110).setVisible(false);
    const box = this.add.rectangle(0, 0, 300, 44, 0x1a1033, 0.95).setStrokeStyle(3, 0xffffff);
    this.signText = this.add.text(0, -2, "", { fontFamily: FONT, fontSize: "26px", fontStyle: "900", color: "#ffffff", stroke: "#000000", strokeThickness: 5 }).setOrigin(0.5);
    this.signBar = this.add.rectangle(-140, 16, 280, 6, 0xffffff).setOrigin(0, 0.5);
    this.sign.add([box, this.signText, this.signBar]);

    this.timer = timerBox(this, "1:20", 330);
    this.setupMatch({ x: 830, y: 34 });
  }

  protected onGo() {
    this.hs.forEach((h) => (h.p.frozen = false));
    this.startShow();
  }

  private refresh(h: Hopper) {
    h.hud.setText(`${seatName(h.seat)}  {heart}${Math.max(0, h.lives)}`).setColor(h.seat.def.color).setAlpha(h.out ? 0.45 : 1);
  }

  private shuffle() {
    // har rangdan kamida 8 ta plitka bo'lishi kafolatlanadi
    const pool: number[] = [];
    for (let i = 0; i < this.cells.length; i++) pool.push(i % COLORS.length);
    Phaser.Utils.Array.Shuffle(pool);
    this.cells.forEach((cell, i) => {
      cell.c = pool[i];
      cell.img.setTexture(`td-paint-tile_${COLORS[cell.c].key}`).setAlpha(1).setVisible(true);
      cell.img.setScale((TILE - 4) / cell.img.width);
    });
  }

  private startShow() {
    this.round++;
    this.phase = "show";
    this.showMs = Math.max(1300, 3200 - this.round * 160);
    this.phaseEnd = this.clock + this.showMs;
    this.color = Phaser.Math.Between(0, COLORS.length - 1);
    const col = COLORS[this.color];
    this.sign.setVisible(true);
    this.signText.setText(col.name).setColor(col.css);
    this.signBar.setFillStyle(col.hex);
    this.tweens.add({ targets: this.sign, scale: { from: 1.3, to: 1 }, duration: 220, ease: "Back.out" });
    for (const h of this.hs)
      if (h.bot) {
        h.bot.react = this.clock + 150 + (1 - h.bot.skill) * 900 + Math.random() * 250;
        h.bot.target = null;
      }
  }

  private startDrop() {
    this.phase = "drop";
    this.phaseEnd = this.clock + DROP_MS;
    for (const cell of this.cells)
      if (cell.c !== this.color) this.tweens.add({ targets: cell.img, scale: cell.img.scale * 0.2, alpha: 0, duration: 220, ease: "Quad.in" });
  }

  private cellAt(x: number, y: number) {
    const c = Math.floor((x - GX) / TILE), r = Math.floor((y - GY) / TILE);
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return null;
    return this.cells[r * COLS + c];
  }

  private fall(h: Hopper, time: number) {
    h.falling = true;
    h.lives--;
    h.p.frozen = true;
    h.p.body.setVelocity(0, 0);
    h.p.label.setVisible(false);
    this.tweens.add({ targets: h.p.rig, scale: 0.2, alpha: 0, angle: 200, duration: 450, ease: "Quad.in" });
    this.refresh(h);
    if (h.lives <= 0) {
      h.out = true;
      h.outAt = time;
      h.p.body.enable = false;
      if (this.hs.filter((x) => !x.out).length <= 1) this.time.delayedCall(500, () => this.end());
    }
  }

  private respawn(h: Hopper) {
    // eng yaqin plitka markaziga qaytadi
    const cell = this.cellAt(h.p.x, h.p.y) ?? this.cells[Math.floor(this.cells.length / 2)];
    h.p.body.reset(cell.img.x, cell.img.y);
    h.p.rig.setScale(1).setAlpha(1).setAngle(0);
    h.p.label.setVisible(true);
    h.p.frozen = false;
    h.falling = false;
  }

  private think(h: Hopper) {
    const bot = h.bot!;
    const me = h.p;
    if (this.phase === "show" && this.clock >= bot.react) {
      if (!bot.target) {
        // past mahoratda ba'zan noto'g'ri rangga boradi
        const want = Math.random() < (1 - bot.skill) * 0.22 ? (this.color + 1) % COLORS.length : this.color;
        const taken = this.hs.filter((o) => o !== h && o.bot?.target).map((o) => o.bot!.target!);
        let best: Cell | null = null, bd = Infinity;
        for (const cell of this.cells) {
          if (cell.c !== want) continue;
          const d = Math.hypot(cell.img.x - me.x, cell.img.y - me.y) + (taken.some((t) => t.x === cell.img.x && t.y === cell.img.y) ? 120 : 0);
          if (d < bd) [best, bd] = [cell, d];
        }
        bot.target = best ? { x: best.img.x, y: best.img.y } : null;
      }
    }
    if (!bot.target || this.phase === "idle") return { x: 0, y: 0 };
    const dx = bot.target.x - me.x, dy = bot.target.y - me.y;
    const d = Math.hypot(dx, dy);
    if (d < 14) return { x: 0, y: 0 };
    const k = Math.min(1, d / 60);
    return { x: (dx / d) * k, y: (dy / d) * k };
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;
    for (const h of this.hs) {
      if (h.out || h.falling) continue;
      const dir = !live ? { x: 0, y: 0 } : h.seat.human ? this.input2.vec(h.seat.human) : this.think(h);
      h.p.update(time, dt, dir);
      if (live && this.phase === "drop") {
        const cell = this.cellAt(h.p.x, h.p.y);
        if (!cell || cell.c !== this.color) this.fall(h, time);
      }
    }
    if (!live) return;
    if (this.phase === "show") {
      const left = Math.max(0, this.phaseEnd - this.clock);
      this.signBar.width = 280 * (left / this.showMs);
      if (left <= 0) this.startDrop();
    } else if (this.phase === "drop" && this.clock >= this.phaseEnd) {
      this.phase = "idle";
      this.sign.setVisible(false);
      this.shuffle();
      for (const h of this.hs) if (h.falling && !h.out) this.respawn(h);
      this.phaseEnd = this.clock + 500;
    } else if (this.phase === "idle" && this.clock >= this.phaseEnd) {
      this.startShow();
    }
    const left = ROUND_MS - this.elapsed();
    setClock(this.timer, left);
    if (left <= 0 && this.phase !== "drop") this.end();
  }

  private end() {
    if (this.ended) return;
    this.hs.forEach((h) => (h.p.frozen = true));
    const order = [...this.hs].sort((a, b) => (a.out !== b.out ? (a.out ? 1 : -1) : a.out ? b.outAt - a.outAt : b.lives - a.lives));
    this.finish(order.map((h) => ({ def: h.seat.def, human: h.seat.human, detail: h.out ? `{clock}${Math.round((h.outAt - this.startAt) / 1000)}` : `{heart}${h.lives}` })));
  }
}
