import * as Phaser from "phaser";
import { botSkill } from "../../core/match";
import type { RichLabel } from "../../core/icons";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { TopDownPlayer } from "../../core/TopDownPlayer";
import { floatText, hudText, puff, seatName, setClock, timerBox } from "../../core/tdkit";

/**
 * PIRATE ISLAND (tepadan): har o'yinchi burchakdagi orolida, to'pi o'zi u yoqdan bu yoqqa aylanadi.
 * To'g'ri paytda otib, boshqalarning orolini ur. Har kimda 5 jon.
 * Oxirgi qolgan yoki 70 soniyadan keyin eng ko'p jonli yutadi.
 * Boshqaruv: harakat tugmasi (Space/Enter/U/Num0), telefonda joystikni torting.
 */

const ROUND_MS = 70_000;
const LIVES = 5;
const ISLAND_R = 80;
const BALL_SPEED = 720;
const COOLDOWN = 1300;
const COLOR_OF: Record<string, string> = { bolt: "blue", ray: "red", blaze: "yellow", mint: "green" };
const SPOTS = [
  { x: 190, y: 560 },
  { x: 1090, y: 560 },
  { x: 190, y: 180 },
  { x: 1090, y: 180 },
];

interface Captain {
  seat: Seat;
  x: number;
  y: number;
  base: number;
  phase: number;
  angle: number;
  lives: number;
  out: boolean;
  outAt: number;
  hits: number;
  next: number;
  invuln: number;
  island: Phaser.GameObjects.Image;
  cannon: Phaser.GameObjects.Image;
  p: TopDownPlayer;
  hud: RichLabel;
  aim: Phaser.GameObjects.Graphics;
  bot?: { skill: number; react: number };
}

interface Ball {
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  owner: Captain;
}

export class PirateIslandScene extends MatchScene {
  private cs: Captain[] = [];
  private balls: Ball[] = [];
  private timer!: Phaser.GameObjects.Text;

  constructor() {
    super("PirateIsland");
  }

  create() {
    this.cs = [];
    this.balls = [];
    this.add.tileSprite(0, 0, 1280, 720, "pirate-water").setOrigin(0).setDepth(-20).setTileScale(0.7);
    // kichik to'lqin harakati
    const sea = this.children.list[this.children.list.length - 1] as Phaser.GameObjects.TileSprite;
    this.tweens.add({ targets: sea, tilePositionX: 60, tilePositionY: 30, duration: 6000, yoyo: true, repeat: -1, ease: "Sine.inOut" });

    this.seats(4).forEach((seat) => {
      const s = SPOTS[seat.index];
      const base = Math.atan2(360 - s.y, 640 - s.x);
      const island = this.add.image(s.x, s.y, "pirate-island").setDepth(1);
      island.setScale((ISLAND_R * 2.5) / island.width);
      const cannon = this.add.image(s.x, s.y, `pirate-cannon_${COLOR_OF[seat.def.id] ?? "blue"}`).setDepth(5);
      cannon.setScale(84 / cannon.height).setOrigin(0.5, 0.62);
      // kapitan to'p ortida turadi
      const back = { x: s.x - Math.cos(base) * 50, y: s.y - Math.sin(base) * 50 };
      const p = new TopDownPlayer(this, seat.def, back.x, back.y, seatName(seat), 46);
      p.facing = base;
      const aim = this.add.graphics().setDepth(4);
      const c: Captain = {
        seat, x: s.x, y: s.y, base, phase: seat.index * 1.7, angle: base, lives: LIVES, out: false, outAt: 0, hits: 0, next: 0, invuln: 0,
        island, cannon, p, hud: hudText(this, seat.index), aim,
      };
      if (!seat.human) c.bot = { skill: botSkill(this.cfg, seat.index), react: 0 };
      this.cs.push(c);
      this.refresh(c);
    });

    this.timer = timerBox(this, "1:10");
    this.setupMatch({ x: 735, y: 34 });
  }

  protected onGo() {
    this.cs.forEach((c) => (c.next = this.clock + 400));
  }

  private refresh(c: Captain) {
    c.hud.setText(`${seatName(c.seat)}  {heart}${Math.max(0, c.lives)}`).setColor(c.seat.def.color).setAlpha(c.out ? 0.45 : 1);
  }

  /** to'p burchagi: markaz tomonga qarab ±65° tebranadi, vaqt o'tgan sari tezlashadi */
  private sweep(c: Captain, time: number) {
    const speed = 1.5 + (this.elapsed() / ROUND_MS) * 1.4;
    return c.base + Math.sin(c.phase + (time / 1000) * speed) * 1.13;
  }

  private fire(c: Captain, time: number) {
    if (time < c.next || c.out) return;
    c.next = time + COOLDOWN;
    const tipX = c.x + Math.cos(c.angle) * 48, tipY = c.y + Math.sin(c.angle) * 48;
    const img = this.add.image(tipX, tipY, "pirate-cannonball").setDepth(20);
    img.setScale(22 / img.width);
    this.balls.push({ img, vx: Math.cos(c.angle) * BALL_SPEED, vy: Math.sin(c.angle) * BALL_SPEED, owner: c });
    puff(this, tipX, tipY, "a-dust", 46);
    this.tweens.add({ targets: c.cannon, scale: c.cannon.scale * 0.88, duration: 70, yoyo: true });
  }

  private hit(target: Captain, by: Captain, time: number, x: number, y: number) {
    puff(this, x, y, "td-tank-boom", 120);
    this.cameras.main.shake(80, 0.004);
    if (time < target.invuln || this.cs.filter((c) => !c.out).length <= 1) return;
    target.invuln = time + 1100;
    target.lives--;
    by.hits++;
    floatText(this, target.x, target.y - 70, "-1", "#ff6b6b");
    this.tweens.add({ targets: [target.island, target.cannon], x: target.x + 8, duration: 50, yoyo: true, repeat: 2, onComplete: () => [target.island, target.cannon].forEach((o) => o.setX(target.x)) });
    if (target.lives <= 0) {
      target.out = true;
      target.outAt = time;
      target.aim.clear();
      this.tweens.add({ targets: [target.island, target.cannon, target.p.rig], alpha: 0.35, duration: 400 });
      target.p.label.setVisible(false);
      if (this.cs.filter((c) => !c.out).length <= 1) this.time.delayedCall(600, () => this.end());
    }
    this.refresh(target);
  }

  /** bot: to'p tirik raqib oroliga qarab turganda otadi */
  private think(c: Captain, time: number) {
    const bot = c.bot!;
    if (time < bot.react) return false;
    const tol = 0.04 + (1 - bot.skill) * 0.14;
    for (const o of this.cs) {
      if (o === c || o.out) continue;
      const a = Math.atan2(o.y - c.y, o.x - c.x);
      if (Math.abs(Phaser.Math.Angle.Wrap(a - c.angle)) < tol) {
        bot.react = time + 1100 + Math.random() * 1200 * (1.2 - bot.skill);
        return Math.random() < 0.4 + bot.skill * 0.5;
      }
    }
    return false;
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;
    for (const c of this.cs) {
      c.p.update(time, dt, { x: 0, y: 0 });
      if (c.out) continue;
      if (live) c.angle = this.sweep(c, time);
      c.cannon.setRotation(c.angle + Math.PI / 2);
      c.p.facing = c.angle;
      // nishon chizig'i: to'p tayyor bo'lsa yorqin
      const ready = time >= c.next;
      c.aim.clear().lineStyle(4, Phaser.Display.Color.HexStringToColor(c.seat.def.color).color, ready ? 0.55 : 0.15);
      for (let d = 70; d < 230; d += 26) c.aim.lineBetween(c.x + Math.cos(c.angle) * d, c.y + Math.sin(c.angle) * d, c.x + Math.cos(c.angle) * (d + 12), c.y + Math.sin(c.angle) * (d + 12));
      c.island.setAlpha(time < c.invuln && Math.floor(time / 90) % 2 ? 0.6 : 1);
      if (!live) continue;
      let shoot = false;
      if (c.seat.human) {
        const v = this.input2.vec(c.seat.human);
        shoot = v.action || (v.touch && !v.btn && Math.hypot(v.x, v.y) > 0.5);
      } else shoot = this.think(c, time);
      if (shoot) this.fire(c, time);
    }
    // to'p o'qlari
    for (const b of [...this.balls]) {
      b.img.x += b.vx * dt;
      b.img.y += b.vy * dt;
      b.img.rotation += dt * 6;
      let done = false;
      for (const c of this.cs) {
        if (c === b.owner || c.out) continue;
        if (Math.hypot(b.img.x - c.x, b.img.y - c.y) < ISLAND_R) {
          this.hit(c, b.owner, time, b.img.x, b.img.y);
          done = true;
          break;
        }
      }
      if (!done && (b.img.x < -30 || b.img.x > 1310 || b.img.y < -30 || b.img.y > 750)) done = true;
      // ochiq dengizga tushsa (uzoq uchsa) — suv sachraydi
      if (!done && Math.hypot(b.img.x - b.owner.x, b.img.y - b.owner.y) > 1050) {
        puff(this, b.img.x, b.img.y, "pirate-splash", 70);
        done = true;
      }
      if (done) {
        b.img.destroy();
        this.balls = this.balls.filter((x) => x !== b);
      }
    }
    if (!live) return;
    const left = ROUND_MS - this.elapsed();
    setClock(this.timer, left);
    if (left <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    const order = [...this.cs].sort((a, b) => (a.out !== b.out ? (a.out ? 1 : -1) : a.out ? b.outAt - a.outAt : b.lives - a.lives || b.hits - a.hits));
    this.finish(order.map((c) => ({ def: c.seat.def, human: c.seat.human, detail: c.out ? `{clock}${Math.round((c.outAt - this.startAt) / 1000)}  {hit}${c.hits}` : `{heart}${c.lives}  {hit}${c.hits}` })));
  }
}
