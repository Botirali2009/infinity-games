import * as Phaser from "phaser";
import { humanTag } from "../../core/names";
import { botSkill } from "../../core/match";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { TopDownPlayer } from "../../core/TopDownPlayer";
import { FONT } from "../../ui/button";

/**
 * FLOOR FALL (tepadan): osmonda plitkalardan pol. Ustidan o'tgan plitka yorilib, bir zumda tushib ketadi.
 * Teshikka tushgan o'yinchi chiqadi. Bir joyda turish xavfli — oyog'ing ostidagi plitka ham tushadi.
 * Oxirgi qolgan yutadi (90 soniyadan keyin tirik qolganlar teng).
 */

const CELL = 64;
const COLS = 16;
const ROWS = 9;
const OX = (1280 - COLS * CELL) / 2;
const OY = 72;
const CRACK_MS = 1000;
const ROUND_MS = 90_000;
const START = [
  { c: 3, r: 6 },
  { c: 12, r: 6 },
  { c: 3, r: 2 },
  { c: 12, r: 2 },
];

type TileState = "solid" | "crack" | "gone";

interface Tile {
  img: Phaser.GameObjects.Image;
  state: TileState;
  at: number;
}

interface Faller {
  seat: Seat;
  p: TopDownPlayer;
  out: boolean;
  outAt: number;
  bot?: { next: number; target: { c: number; r: number }; skill: number };
}

export class FloorFallScene extends MatchScene {
  private tiles: Tile[][] = [];
  private fs: Faller[] = [];
  private timer!: Phaser.GameObjects.Text;

  constructor() {
    super("FloorFall");
  }

  create() {
    this.fs = [];
    this.physics.world.setBounds(OX - 40, OY - 40, COLS * CELL + 80, ROWS * CELL + 80);
    const sky = this.add.image(640, 360, "bg").setDepth(-20);
    sky.setScale(Math.max(1280 / sky.width, 720 / sky.height));
    this.add.rectangle(0, 0, 1280, 720, 0x0b1a3a, 0.35).setOrigin(0).setDepth(-19);

    const colors = ["td-paint-tile", "td-paint-tile_blue", "td-paint-tile_yellow"];
    this.tiles = Array.from({ length: ROWS }, (_, r) =>
      Array.from({ length: COLS }, (_, c) => {
        // shaxmat naqshi: kulrang va ochroq rangli plitkalar
        const key = (r + c) % 2 ? colors[0] : colors[1 + ((r >> 1) % 2)];
        const img = this.add.image(OX + c * CELL + CELL / 2, OY + r * CELL + CELL / 2, key).setDisplaySize(CELL - 2, CELL - 2).setDepth(-10);
        if (key !== colors[0]) img.setAlpha(0.9);
        return { img, state: "solid" as TileState, at: 0 };
      }),
    );

    this.seats(4).forEach((seat) => {
      const s = START[seat.index];
      const tag = seat.human ? humanTag(seat.human) : seat.def.name;
      const p = new TopDownPlayer(this, seat.def, OX + s.c * CELL + CELL / 2, OY + s.r * CELL + CELL / 2, tag, 50);
      p.speed = 215;
      const f: Faller = { seat, p, out: false, outAt: 0 };
      if (!seat.human) f.bot = { next: 0, target: s, skill: botSkill(this.cfg, seat.index) };
      this.fs.push(f);
    });
    for (let i = 0; i < this.fs.length; i++)
      for (let j = i + 1; j < this.fs.length; j++) this.physics.add.collider(this.fs[i].p.zone, this.fs[j].p.zone);

    this.add.rectangle(640, 34, 130, 44, 0x1a1033, 0.9).setStrokeStyle(3, 0x9b5cff).setDepth(100);
    this.timer = this.add.text(640, 34, "1:30", { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
    this.setupMatch({ x: 735, y: 34 });
  }

  protected onGo() {
    this.fs.forEach((f) => (f.p.frozen = false));
  }

  private cellAt(x: number, y: number) {
    return { c: Math.floor((x - OX) / CELL), r: Math.floor((y - OY) / CELL) };
  }

  private tile(c: number, r: number): Tile | undefined {
    return this.tiles[r]?.[c];
  }

  private step(c: number, r: number, time: number) {
    const t = this.tile(c, r);
    if (!t || t.state !== "solid") return;
    t.state = "crack";
    t.at = time;
    t.img.setTexture("td-paint-tile_red").setDisplaySize(CELL - 2, CELL - 2).setAlpha(1);
    this.tweens.add({ targets: t.img, angle: { from: -4, to: 4 }, duration: 70, yoyo: true, repeat: 3 });
  }

  private updateTiles(time: number) {
    for (const row of this.tiles)
      for (const t of row) {
        if (t.state === "crack" && time - t.at > CRACK_MS) {
          t.state = "gone";
          this.tweens.add({ targets: t.img, scale: 0.05, alpha: 0, angle: 30, duration: 420, ease: "Quad.in" });
        }
      }
  }

  private fall(f: Faller, time: number) {
    f.out = true;
    f.outAt = time;
    f.p.frozen = true;
    f.p.body.enable = false;
    f.p.label.setVisible(false);
    this.tweens.add({ targets: f.p.rig, scale: 0.1, alpha: 0, angle: 200, duration: 800, ease: "Quad.in" });
    if (this.fs.filter((x) => !x.out).length <= 1) this.end();
  }

  /**
   * Bot: har safar faqat qo'shni (4 tomondagi) butun plitkaga o'tadi — yorilgan va teshik kataklarga
   * qadam bosmaydi. Qo'shni orasidan atrofida eng ko'p butun plitka borini tanlaydi (past mahorat — ba'zan tasodifiy).
   */
  private think(f: Faller, time: number) {
    const bot = f.bot!;
    const here = this.cellAt(f.p.x, f.p.y);
    const solidAt = (c: number, r: number) => this.tile(c, r)?.state === "solid";
    const tx0 = OX + bot.target.c * CELL + CELL / 2, ty0 = OY + bot.target.r * CELL + CELL / 2;
    const arrived = Math.hypot(tx0 - f.p.x, ty0 - f.p.y) < 14;
    if (arrived || !solidAt(bot.target.c, bot.target.r) || time >= bot.next) {
      bot.next = time + 1200;
      const opts: { c: number; r: number; score: number }[] = [];
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const c = here.c + dc, r = here.r + dr;
        if (!solidAt(c, r)) continue;
        let score = 0;
        for (let yy = -2; yy <= 2; yy++) for (let xx = -2; xx <= 2; xx++) if (solidAt(c + xx, r + yy)) score += 1;
        // markazga yaqinroq bo'lish foydali (chetda yo'l kam)
        score -= Math.hypot(c - COLS / 2, r - ROWS / 2) * 0.3;
        score += Math.random() * (1 - bot.skill) * 12;
        opts.push({ c, r, score });
      }
      opts.sort((a, b) => b.score - a.score);
      if (opts.length) bot.target = { c: opts[0].c, r: opts[0].r };
    }
    const tx = OX + bot.target.c * CELL + CELL / 2, ty = OY + bot.target.r * CELL + CELL / 2;
    const dx = tx - f.p.x, dy = ty - f.p.y;
    const d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;
    for (const f of this.fs) {
      if (f.out) continue;
      const dir = !live ? { x: 0, y: 0 } : f.seat.human ? this.input2.vec(f.seat.human) : this.think(f, time);
      f.p.update(time, dt, dir);
      if (!live) continue;
      const { c, r } = this.cellAt(f.p.x, f.p.y);
      const t = this.tile(c, r);
      if (!t || t.state === "gone") this.fall(f, time);
      else this.step(c, r, time);
    }
    if (!live) return;
    this.updateTiles(time);
    const left = Math.max(0, ROUND_MS - this.elapsed());
    const s = Math.ceil(left / 1000);
    this.timer.setText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`).setColor(s <= 10 ? "#ff6b6b" : "#ffffff");
    if (left <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    this.fs.forEach((f) => (f.p.frozen = true));
    const order = [...this.fs].sort((a, b) => (a.out === b.out ? b.outAt - a.outAt : a.out ? 1 : -1));
    this.finish(order.map((f) => ({ def: f.seat.def, human: f.seat.human, detail: f.out ? `{clock}${Math.round((f.outAt - this.startAt) / 1000)}` : "{heart}" })));
  }
}
