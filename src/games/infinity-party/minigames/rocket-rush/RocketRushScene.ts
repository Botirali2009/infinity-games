import * as Phaser from "phaser";
import { botSkill } from "../../core/match";
import type { RichLabel } from "../../core/icons";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { floatText, hudText, norm, puff, seatName, setClock, timerBox } from "../../core/tdkit";

/**
 * ROCKET RUSH (tepadan): raketalar kosmosda oldinga uchadi, asteroidlar qarshidan keladi.
 * Ulardan qochib, yulduzlarni yig'. Asteroidga urilsang 1 jon ketadi (3 ta jon).
 * 70 soniya: avval omon qolganlar, keyin yulduzlar soni bo'yicha.
 */

const ROUND_MS = 70_000;
const LIVES = 3;
const SPEED = 330;
const COLOR_OF: Record<string, string> = { bolt: "blue", ray: "red", blaze: "yellow", mint: "green" };
const ROCK = [
  { key: "rocket-asteroid_big", d: 110, r: 46 },
  { key: "rocket-asteroid_mid", d: 76, r: 32 },
  { key: "rocket-asteroid_small", d: 52, r: 22 },
];

interface Rock {
  img: Phaser.GameObjects.Image;
  r: number;
  vx: number;
  vy: number;
  spin: number;
}

interface Star {
  img: Phaser.GameObjects.Image;
  vy: number;
}

interface Pilot {
  seat: Seat;
  img: Phaser.GameObjects.Image;
  tag: Phaser.GameObjects.Text;
  x: number;
  y: number;
  vx: number;
  vy: number;
  lives: number;
  stars: number;
  out: boolean;
  outAt: number;
  invuln: number;
  hud: RichLabel;
  bot?: { skill: number; next: number; plan: { x: number; y: number } };
}

export class RocketRushScene extends MatchScene {
  private ps: Pilot[] = [];
  private rocks: Rock[] = [];
  private stars: Star[] = [];
  private space!: Phaser.GameObjects.TileSprite;
  private nextRock = 0;
  private nextStar = 0;
  private timer!: Phaser.GameObjects.Text;

  constructor() {
    super("RocketRush");
  }

  create() {
    this.ps = [];
    this.rocks = [];
    this.stars = [];
    this.space = this.add.tileSprite(0, 0, 1280, 720, "rocket-space").setOrigin(0).setDepth(-20);
    this.seats(4).forEach((seat) => {
      const x = 260 + seat.index * 250, y = 600;
      const img = this.add.image(x, y, `rocket-rocket_${COLOR_OF[seat.def.id] ?? "blue"}`).setDepth(20);
      img.setScale(70 / img.height);
      const tag = this.add.text(x, y - 52, seatName(seat), { fontFamily: "system-ui, sans-serif", fontSize: "13px", fontStyle: "900", color: seat.def.color, stroke: "#000000", strokeThickness: 4 }).setOrigin(0.5).setDepth(21);
      const p: Pilot = { seat, img, tag, x, y, vx: 0, vy: 0, lives: LIVES, stars: 0, out: false, outAt: 0, invuln: 0, hud: hudText(this, seat.index) };
      if (!seat.human) p.bot = { skill: botSkill(this.cfg, seat.index), next: 0, plan: { x: 0, y: 0 } };
      this.ps.push(p);
      this.refresh(p);
    });
    this.timer = timerBox(this, "1:10");
    this.setupMatch({ x: 735, y: 34 });
  }

  protected onGo() {
    this.nextRock = this.clock + 600;
    this.nextStar = this.clock + 1500;
  }

  private refresh(p: Pilot) {
    p.hud.setText(`${seatName(p.seat)}  {star}${p.stars}  {heart}${Math.max(0, p.lives)}`).setColor(p.seat.def.color).setAlpha(p.out ? 0.45 : 1);
  }

  private flow() {
    return 1 + (this.elapsed() / ROUND_MS) * 1.3;
  }

  private spawnRock() {
    const k = ROCK[Phaser.Math.Between(0, 2)];
    const img = this.add.image(Phaser.Math.Between(40, 1240), -70, k.key).setDepth(10);
    img.setScale(k.d / img.width);
    this.rocks.push({ img, r: k.r, vx: Phaser.Math.Between(-60, 60), vy: Phaser.Math.Between(170, 260) * this.flow(), spin: Phaser.Math.FloatBetween(-2, 2) });
  }

  private spawnStar() {
    const img = this.add.image(Phaser.Math.Between(60, 1220), -40, "rocket-star").setDepth(9);
    img.setScale(38 / img.width);
    this.tweens.add({ targets: img, angle: 360, duration: 2400, repeat: -1 });
    this.stars.push({ img, vy: 200 * this.flow() });
  }

  private crash(p: Pilot, rock: Rock, time: number) {
    if (time < p.invuln) return;
    p.lives--;
    p.invuln = time + 1600;
    puff(this, p.x, p.y, "td-tank-boom", 110);
    this.cameras.main.shake(80, 0.004);
    // urilganda orqaga uloqtiriladi
    const n = norm(p.x - rock.img.x, p.y - rock.img.y);
    p.vx = n.x * 420;
    p.vy = n.y * 420 + 200;
    if (p.lives <= 0) {
      p.out = true;
      p.outAt = time;
      this.tweens.add({ targets: [p.img, p.tag], alpha: 0, duration: 400 });
      if (this.ps.filter((x) => !x.out).length <= 1) this.time.delayedCall(500, () => this.end());
    }
    this.refresh(p);
  }

  private think(p: Pilot, time: number) {
    const bot = p.bot!;
    if (time < bot.next) return bot.plan;
    bot.next = time + 90 + Math.random() * 200 * (1 - bot.skill);
    let fx = 0, fy = 0;
    // yaqin yulduz tomon (asteroid xavfi bo'lmasa)
    const star = this.stars.filter((s) => s.img.y < p.y + 40).sort((a, b) => Math.hypot(a.img.x - p.x, a.img.y - p.y) - Math.hypot(b.img.x - p.x, b.img.y - p.y))[0];
    if (star) {
      const n = norm(star.img.x - p.x, star.img.y - p.y);
      fx += n.x * 0.6;
      fy += n.y * 0.35;
    }
    // pastki qismda turish afzal (asteroidni ko'rishga vaqt)
    fy += (580 - p.y) / 260;
    // asteroidlardan qochish: hozirgi va yaqin kelajakdagi o'rni bo'yicha
    const sees = 0.6 + bot.skill * 0.4;
    for (const r of this.rocks) {
      for (const look of [0, 0.3, 0.6]) {
        const ax = r.img.x + r.vx * look, ay = r.img.y + r.vy * look;
        const dx = p.x - ax, dy = p.y - ay;
        const d = Math.hypot(dx, dy);
        const reach = r.r + 120;
        if (d < reach && Math.random() < sees) {
          const k = ((reach - d) / reach) * 5 * (1 - look * 0.6);
          // asosan yon tomonga qochadi
          fx += (Math.abs(dx) < 4 ? (p.x < 640 ? 1 : -1) : Math.sign(dx)) * k;
          fy += (dy / (d || 1)) * k * 0.3;
        }
      }
    }
    if (p.x < 80) fx += 1;
    if (p.x > 1200) fx -= 1;
    return (bot.plan = Math.hypot(fx, fy) < 0.15 ? { x: 0, y: 0 } : norm(fx, fy));
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;
    this.space.tilePositionY -= (live ? 120 * this.flow() : 30) * dt;

    if (live) {
      if (time > this.nextRock) {
        this.spawnRock();
        this.nextRock = time + Math.max(360, 1050 - this.elapsed() / 90);
      }
      if (time > this.nextStar) {
        this.spawnStar();
        this.nextStar = time + 900 + Math.random() * 900;
      }
    }
    for (const r of this.rocks) {
      r.img.x += r.vx * dt;
      r.img.y += r.vy * dt;
      r.img.rotation += r.spin * dt;
    }
    for (const s of this.stars) s.img.y += s.vy * dt;
    this.rocks = this.rocks.filter((r) => (r.img.y < 800 ? true : (r.img.destroy(), false)));
    this.stars = this.stars.filter((s) => (s.img.y < 780 ? true : (s.img.destroy(), false)));

    for (const p of this.ps) {
      if (p.out) continue;
      const dir = !live ? { x: 0, y: 0 } : p.seat.human ? this.input2.vec(p.seat.human) : this.think(p, time);
      // silliq boshqaruv + zarba inersiyasi
      p.vx += (dir.x * SPEED - p.vx) * Math.min(1, dt * 7);
      p.vy += (dir.y * SPEED - p.vy) * Math.min(1, dt * 7);
      p.x = Phaser.Math.Clamp(p.x + p.vx * dt, 40, 1240);
      p.y = Phaser.Math.Clamp(p.y + p.vy * dt, 110, 680);
      p.img.setPosition(p.x, p.y).setRotation(p.vx / SPEED * 0.35);
      p.tag.setPosition(p.x, p.y - 52);
      p.img.setAlpha(time < p.invuln && Math.floor(time / 90) % 2 ? 0.35 : 1);
      if (!live) continue;
      for (const r of this.rocks) if (Math.hypot(r.img.x - p.x, r.img.y - p.y) < r.r + 22) this.crash(p, r, time);
      for (const s of [...this.stars])
        if (Math.hypot(s.img.x - p.x, s.img.y - p.y) < 40) {
          p.stars++;
          floatText(this, s.img.x, s.img.y - 20, "+1");
          s.img.destroy();
          this.stars = this.stars.filter((x) => x !== s);
          this.refresh(p);
        }
    }
    // raketalar bir-biridan itariladi
    for (let i = 0; i < this.ps.length; i++)
      for (let j = i + 1; j < this.ps.length; j++) {
        const a = this.ps[i], b = this.ps[j];
        if (a.out || b.out) continue;
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < 46 && d > 0) {
          const n = norm(a.x - b.x, a.y - b.y), push = (46 - d) / 2;
          a.x += n.x * push;
          a.y += n.y * push;
          b.x -= n.x * push;
          b.y -= n.y * push;
        }
      }
    if (!live) return;
    const left = ROUND_MS - this.elapsed();
    setClock(this.timer, left);
    if (left <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    const order = [...this.ps].sort((a, b) => (a.out !== b.out ? (a.out ? 1 : -1) : a.out ? b.outAt - a.outAt : b.stars - a.stars || b.lives - a.lives));
    this.finish(order.map((p) => ({ def: p.seat.def, human: p.seat.human, detail: p.out ? `{clock}${Math.round((p.outAt - this.startAt) / 1000)}  {star}${p.stars}` : `{star}${p.stars}  {heart}${p.lives}` })));
  }
}
