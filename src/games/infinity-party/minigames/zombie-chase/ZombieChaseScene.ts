import * as Phaser from "phaser";
import { botSkill } from "../../core/match";
import type { RichLabel } from "../../core/icons";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { TopDownPlayer } from "../../core/TopDownPlayer";
import { AREA, banner, floor, hudText, norm, puff, seatName, setClock, timerBox } from "../../core/tdkit";

/**
 * ZOMBIE CHASE (tepadan): bitta o'yinchi zombi bo'lib boshlaydi. Tekkan odam ham zombiga aylanadi.
 * Odamlar qutilar orasida qochadi, zombilar ovlaydi.
 * 60 soniyada omon qolganlar yutadi; hammasi yuqsa — eng uzoq chidagan, so'ng eng ko'p yuqtirgan.
 */

const ROUND_MS = 60_000;
const TOUCH = 48;
const ZOMBIE_TINT = 0x8dff6a;
const CRATES: [number, number][] = [
  [300, 230],
  [980, 230],
  [300, 540],
  [980, 540],
  [640, 385],
  [500, 385],
  [780, 385],
  [640, 180],
  [640, 590],
];

interface Runner {
  seat: Seat;
  p: TopDownPlayer;
  zombie: boolean;
  bitAt: number;
  bites: number;
  wakeAt: number;
  hud: RichLabel;
  bot?: { next: number; plan: { x: number; y: number }; skill: number; stuck: number; detour: number };
}

export class ZombieChaseScene extends MatchScene {
  private rs: Runner[] = [];
  private timer!: Phaser.GameObjects.Text;
  private walls!: Phaser.Physics.Arcade.StaticGroup;

  constructor() {
    super("ZombieChase");
  }

  create() {
    this.rs = [];
    this.physics.world.setBounds(AREA.x0, AREA.y0, AREA.x1 - AREA.x0, AREA.y1 - AREA.y0);
    floor(this, "td-tile-dirt", 0x3b2a1a);
    this.add.rectangle(0, 0, 1280, 720, 0x1a2a10, 0.25).setOrigin(0).setDepth(-16);
    this.walls = this.physics.add.staticGroup();
    for (const [x, y] of CRATES) {
      const c = this.walls.create(x, y, "td-tank-crate") as Phaser.Physics.Arcade.Image;
      c.setDisplaySize(74, 74).setDepth(10).refreshBody();
    }
    for (const [k, x, y, w] of [
      ["td-tank-bush", 36, 200, 60],
      ["td-tank-bush", 1246, 520, 60],
      ["a-rock", 36, 560, 56],
      ["a-rock", 1246, 180, 56],
    ] as [string, number, number, number][]) {
      const im = this.add.image(x, y, k).setDepth(-14);
      im.setScale(w / im.width);
    }

    const starts = [
      { x: 170, y: 600 },
      { x: 1110, y: 600 },
      { x: 170, y: 170 },
      { x: 1110, y: 170 },
    ];
    this.seats(4).forEach((seat) => {
      const s = starts[seat.index];
      const p = new TopDownPlayer(this, seat.def, s.x, s.y, seatName(seat), 52);
      p.speed = 246;
      const r: Runner = { seat, p, zombie: false, bitAt: 0, bites: 0, wakeAt: 0, hud: hudText(this, seat.index) };
      if (!seat.human) r.bot = { next: 0, plan: { x: 0, y: 0 }, skill: botSkill(this.cfg, seat.index), stuck: 0, detour: 0 };
      this.physics.add.collider(p.zone, this.walls);
      this.rs.push(r);
      this.refresh(r);
    });

    this.timer = timerBox(this, "1:00");
    this.setupMatch({ x: 735, y: 34 });
  }

  protected onGo() {
    this.rs.forEach((r) => (r.p.frozen = false));
    const first = Phaser.Utils.Array.GetRandom(this.rs);
    this.infect(first, null, this.clock, 1200);
    banner(this, `${seatName(first.seat)} — ZOMBI!`, "#8dff6a");
  }

  private refresh(r: Runner) {
    const tag = r.zombie ? `{bite}${r.bites}` : "{heart}";
    r.hud.setText(`${seatName(r.seat)}  ${tag}`).setColor(r.zombie ? "#8dff6a" : r.seat.def.color);
  }

  private infect(r: Runner, by: Runner | null, time: number, sleep = 900) {
    r.zombie = true;
    r.bitAt = time;
    r.wakeAt = time + sleep;
    r.p.speed = 238;
    r.p.body.setVelocity(0, 0);
    for (const o of r.p.rig.list) (o as Phaser.GameObjects.Image).setTint?.(ZOMBIE_TINT);
    r.p.label.setColor("#8dff6a");
    puff(this, r.p.x, r.p.y, "a-dust", 90);
    if (by) {
      by.bites++;
      this.refresh(by);
    }
    this.refresh(r);
    if (this.rs.filter((x) => !x.zombie).length <= (this.rs.length > 2 ? 1 : 0)) this.time.delayedCall(400, () => this.end());
  }

  private think(r: Runner, time: number) {
    const bot = r.bot!;
    if (time < bot.next) return bot.plan;
    bot.next = time + 100 + Math.random() * 260 * (1 - bot.skill);
    const me = r.p;
    let fx = 0, fy = 0;
    if (r.zombie) {
      // eng yaqin odamni oldindan mo'ljallab quvadi
      const prey = this.rs.filter((o) => !o.zombie).sort((a, b) => Math.hypot(a.p.x - me.x, a.p.y - me.y) - Math.hypot(b.p.x - me.x, b.p.y - me.y))[0];
      if (prey) {
        const lead = 0.25 * bot.skill;
        fx = prey.p.x + prey.p.body.velocity.x * lead - me.x;
        fy = prey.p.y + prey.p.body.velocity.y * lead - me.y;
      }
    } else {
      for (const z of this.rs) {
        if (!z.zombie) continue;
        const d = Math.hypot(me.x - z.p.x, me.y - z.p.y);
        const reach = 260 + bot.skill * 160;
        if (d < reach) {
          const k = ((reach - d) / reach) ** 1.2 * 3;
          fx += ((me.x - z.p.x) / (d || 1)) * k;
          fy += ((me.y - z.p.y) / (d || 1)) * k;
        }
      }
      // devor va burchakdan uzoqlash (burchakda qamalmaslik)
      const m = 140;
      if (me.x < AREA.x0 + m) fx += (AREA.x0 + m - me.x) / m;
      if (me.x > AREA.x1 - m) fx -= (me.x - (AREA.x1 - m)) / m;
      if (me.y < AREA.y0 + m) fy += (AREA.y0 + m - me.y) / m;
      if (me.y > AREA.y1 - m) fy -= (me.y - (AREA.y1 - m)) / m;
      if (Math.hypot(fx, fy) < 0.15) {
        fx = 640 - me.x;
        fy = 385 - me.y;
        if (Math.hypot(fx, fy) < 150) return (bot.plan = { x: 0, y: 0 });
      }
    }
    let n = norm(fx, fy);
    // qutiga tiqilib qolsa — yon tomonga aylanib o'tadi
    const v = Math.hypot(me.body.velocity.x, me.body.velocity.y);
    if (v < 50 && Math.hypot(fx, fy) > 0.1) bot.stuck += 1;
    else bot.stuck = Math.max(0, bot.stuck - 1);
    if (bot.stuck > 2) {
      bot.detour = time + 500;
      bot.stuck = 0;
    }
    if (time < bot.detour) n = { x: -n.y, y: n.x };
    return (bot.plan = n);
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;
    for (const r of this.rs) {
      const asleep = time < r.wakeAt;
      const dir = !live || asleep ? { x: 0, y: 0 } : r.seat.human ? this.input2.vec(r.seat.human) : this.think(r, time);
      r.p.update(time, dt, dir);
      if (asleep) r.p.rig.setAlpha(Math.floor(time / 110) % 2 ? 0.55 : 1);
    }
    if (!live) return;
    for (const z of this.rs) {
      if (!z.zombie || time < z.wakeAt) continue;
      for (const h of this.rs)
        if (!h.zombie && Math.hypot(h.p.x - z.p.x, h.p.y - z.p.y) < TOUCH) {
          this.infect(h, z, time);
          if (this.ended) return;
        }
    }
    const left = ROUND_MS - this.elapsed();
    setClock(this.timer, left);
    if (left <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    this.rs.forEach((r) => (r.p.frozen = true));
    const order = [...this.rs].sort((a, b) => {
      if (a.zombie !== b.zombie) return a.zombie ? 1 : -1;
      if (a.zombie && a.bitAt !== b.bitAt) return b.bitAt - a.bitAt;
      return b.bites - a.bites;
    });
    this.finish(
      order.map((r) => ({
        def: r.seat.def,
        human: r.seat.human,
        detail: r.zombie ? `{clock}${Math.round((r.bitAt - this.startAt) / 1000)}  {bite}${r.bites}` : `{heart}  {bite}${r.bites}`,
      })),
    );
  }
}
