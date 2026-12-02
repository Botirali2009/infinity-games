import * as Phaser from "phaser";
import { botSkill } from "../../core/match";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { TopDownPlayer } from "../../core/TopDownPlayer";
import { FONT } from "../../ui/button";
import { banner, puff, seatName, setClock, timerBox } from "../../core/tdkit";

/**
 * AIR HOCKEY (tepadan): 2 ga 2. Chapda P1 (+P3), o'ngda P2 (+P4), bo'sh joylarda botlar.
 * Har kim faqat o'z yarmida yuradi. Shaybani raqib darvozasiga kirit.
 * 5 gol yoki 90 soniya.
 */

const ROUND_MS = 90_000;
const WIN_GOALS = 5;
const T = { x0: 110, y0: 100, x1: 1170, y1: 690 };
const MID = (T.x0 + T.x1) / 2;
const CY = (T.y0 + T.y1) / 2;
const GOAL_H = 230;
const PUCK_R = 22;
const MAX_V = 1150;

interface Mallet {
  seat: Seat;
  team: 0 | 1;
  p: TopDownPlayer;
  role: "attack" | "defend";
  goals: number;
  bot?: { next: number; plan: { x: number; y: number }; skill: number };
}

export class AirHockeyScene extends MatchScene {
  private ms: Mallet[] = [];
  private puck!: Phaser.GameObjects.Image;
  private pv = { x: 0, y: 0 };
  private score: [number, number] = [0, 0];
  private scoreText!: Phaser.GameObjects.Text;
  private timer!: Phaser.GameObjects.Text;
  private frozenUntil = 0;
  private trail: Phaser.GameObjects.Arc[] = [];
  /** shayba bir joyda qamalib qolsa (burchak), markazga qaytadi */
  private anchor = { x: 0, y: 0, at: 0 };

  constructor() {
    super("AirHockey");
  }

  create() {
    this.ms = [];
    this.score = [0, 0];
    this.pv = { x: 0, y: 0 };
    this.trail = [];
    this.drawTable();
    if (!this.textures.exists("puck")) {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      g.fillStyle(0x000000, 0.3).fillCircle(PUCK_R + 2, PUCK_R + 4, PUCK_R);
      g.fillStyle(0x1a1033).fillCircle(PUCK_R, PUCK_R, PUCK_R);
      g.fillStyle(0xff4fa3).fillCircle(PUCK_R, PUCK_R, PUCK_R - 5);
      g.fillStyle(0xffffff, 0.85).fillCircle(PUCK_R - 5, PUCK_R - 6, 5);
      g.generateTexture("puck", PUCK_R * 2 + 4, PUCK_R * 2 + 6);
      g.destroy();
    }
    this.puck = this.add.image(MID, CY, "puck").setDepth(30);
    for (let i = 0; i < 6; i++) this.trail.push(this.add.circle(MID, CY, PUCK_R * (1 - i * 0.12), 0xff4fa3, 0.18 - i * 0.025).setDepth(29));

    this.physics.world.setBounds(T.x0, T.y0, T.x1 - T.x0, T.y1 - T.y0);
    const homes = [
      { x: MID - 200, y: CY },
      { x: MID + 200, y: CY },
      { x: T.x0 + 90, y: CY },
      { x: T.x1 - 90, y: CY },
    ];
    this.seats(4).forEach((seat) => {
      const team = (seat.index % 2) as 0 | 1;
      const h = homes[seat.index];
      const p = new TopDownPlayer(this, seat.def, h.x, h.y, seatName(seat), 56);
      p.speed = 330;
      p.facing = team === 0 ? 0 : Math.PI;
      const m: Mallet = { seat, team, p, role: seat.index < 2 ? "attack" : "defend", goals: 0 };
      if (!seat.human) m.bot = { next: 0, plan: { x: 0, y: 0 }, skill: botSkill(this.cfg, seat.index) };
      this.ms.push(m);
    });
    for (let i = 0; i < this.ms.length; i++)
      for (let j = i + 1; j < this.ms.length; j++) if (this.ms[i].team === this.ms[j].team) this.physics.add.collider(this.ms[i].p.zone, this.ms[j].p.zone);

    this.add.rectangle(400, 34, 170, 44, 0x1a1033, 0.9).setStrokeStyle(3, 0x9b5cff).setDepth(100);
    this.scoreText = this.add.text(400, 34, "0 : 0", { fontFamily: FONT, fontSize: "26px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
    this.timer = timerBox(this, "1:30");
    this.setupMatch({ x: 735, y: 34 });
  }

  private drawTable() {
    const bg = this.add.image(640, 360, "bg").setDepth(-30);
    bg.setScale(Math.max(1280 / bg.width, 720 / bg.height));
    this.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.55).setOrigin(0).setDepth(-29);
    const g = this.add.graphics().setDepth(-10);
    const w = T.x1 - T.x0, h = T.y1 - T.y0;
    g.fillStyle(0x0a0a1a, 0.5).fillRoundedRect(T.x0 - 18, T.y0 - 10, w + 36, h + 36, 40);
    g.fillStyle(0x2a1b5a).fillRoundedRect(T.x0 - 18, T.y0 - 18, w + 36, h + 36, 40);
    g.fillStyle(0xe9f3ff).fillRoundedRect(T.x0, T.y0, w, h, 26);
    // havo teshikchalari
    g.fillStyle(0xc9d9ef);
    for (let x = T.x0 + 30; x < T.x1; x += 40) for (let y = T.y0 + 30; y < T.y1; y += 40) g.fillCircle(x, y, 2);
    g.lineStyle(6, 0x9b5cff, 0.8).lineBetween(MID, T.y0, MID, T.y1);
    g.strokeCircle(MID, CY, 90);
    g.fillStyle(0x9b5cff).fillCircle(MID, CY, 10);
    g.lineStyle(6, 0x1769ff, 0.7).strokeCircle(T.x0, CY, GOAL_H / 2 + 40);
    g.lineStyle(6, 0xf04452, 0.7).strokeCircle(T.x1, CY, GOAL_H / 2 + 40);
    // darvozalar
    g.fillStyle(0x1769ff).fillRect(T.x0 - 18, CY - GOAL_H / 2, 18, GOAL_H);
    g.fillStyle(0xf04452).fillRect(T.x1, CY - GOAL_H / 2, 18, GOAL_H);
    g.fillStyle(0xffffff).fillRect(T.x0 - 22, CY - GOAL_H / 2 - 6, 26, 8).fillRect(T.x0 - 22, CY + GOAL_H / 2 - 2, 26, 8);
    g.fillRect(T.x1 - 4, CY - GOAL_H / 2 - 6, 26, 8).fillRect(T.x1 - 4, CY + GOAL_H / 2 - 2, 26, 8);
    // jamoa belgilari
    this.add.text(T.x0 + 120, T.y1 - 26, "P1 · P3", { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: "#1769ff" }).setOrigin(0.5).setDepth(-9).setAlpha(0.6);
    this.add.text(T.x1 - 120, T.y1 - 26, "P2 · P4", { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: "#f04452" }).setOrigin(0.5).setDepth(-9).setAlpha(0.6);
  }

  protected onGo() {
    this.ms.forEach((m) => (m.p.frozen = false));
    this.serve(Math.random() < 0.5 ? 0 : 1);
  }

  private serve(toward: 0 | 1) {
    this.puck.setPosition(MID, CY);
    this.anchor = { x: MID, y: CY, at: this.clock + 700 };
    this.pv = { x: 0, y: 0 };
    this.frozenUntil = this.clock + 700;
    this.time.delayedCall(700, () => {
      if (this.ended) return;
      const a = (Math.random() - 0.5) * 0.8;
      const s = toward === 0 ? -1 : 1;
      this.pv = { x: Math.cos(a) * 260 * s, y: Math.sin(a) * 260 };
    });
  }

  private goal(team: 0 | 1, time: number) {
    this.score[team]++;
    this.scoreText.setText(`${this.score[0]} : ${this.score[1]}`);
    const scorer = this.lastTouch && this.lastTouch.team === team ? this.lastTouch : null;
    if (scorer) scorer.goals++;
    puff(this, this.puck.x, this.puck.y, "a-sparkle", 160);
    this.cameras.main.shake(90, 0.004);
    banner(this, "GOL!", team === 0 ? "#3d8bff" : "#ff5a68", 700);
    this.lastTouch = null;
    if (this.score[team] >= WIN_GOALS) {
      this.time.delayedCall(800, () => this.end());
      this.frozenUntil = time + 99999;
      this.pv = { x: 0, y: 0 };
      return;
    }
    this.ms.forEach((m) => m.p.body.reset(...this.home(m)));
    this.serve(team === 0 ? 1 : 0);
  }

  private lastTouch: Mallet | null = null;

  private home(m: Mallet): [number, number] {
    const xs = m.role === "attack" ? 200 : MID - T.x0 - 90;
    return [m.team === 0 ? MID - xs : MID + xs, CY];
  }

  private stepPuck(dt: number, time: number) {
    if (time < this.frozenUntil) return;
    let { x, y } = this.puck;
    x += this.pv.x * dt;
    y += this.pv.y * dt;
    // yuqori/pastki devor
    if (y < T.y0 + PUCK_R) {
      y = T.y0 + PUCK_R;
      this.pv.y = Math.abs(this.pv.y) * 0.92;
    } else if (y > T.y1 - PUCK_R) {
      y = T.y1 - PUCK_R;
      this.pv.y = -Math.abs(this.pv.y) * 0.92;
    }
    const inMouth = Math.abs(y - CY) < GOAL_H / 2 - 6;
    if (x < T.x0 + PUCK_R) {
      if (inMouth && x < T.x0 - 4) return this.goal(1, time);
      if (!inMouth) {
        x = T.x0 + PUCK_R;
        this.pv.x = Math.abs(this.pv.x) * 0.92;
      }
    } else if (x > T.x1 - PUCK_R) {
      if (inMouth && x > T.x1 + 4) return this.goal(0, time);
      if (!inMouth) {
        x = T.x1 - PUCK_R;
        this.pv.x = -Math.abs(this.pv.x) * 0.92;
      }
    }
    // havo yostig'i: juda sekin ishqalanish
    const f = Math.pow(0.82, dt);
    this.pv.x *= f;
    this.pv.y *= f;
    this.puck.setPosition(x, y);
  }

  private hit(m: Mallet, time: number) {
    if (time < this.frozenUntil) return;
    const pr = m.p.body.halfWidth;
    const dx = this.puck.x - m.p.x, dy = this.puck.y - m.p.y;
    const d = Math.hypot(dx, dy);
    if (d > pr + PUCK_R || d === 0) return;
    const nx = dx / d, ny = dy / d;
    // ajratish
    this.puck.setPosition(m.p.x + nx * (pr + PUCK_R + 1), m.p.y + ny * (pr + PUCK_R + 1));
    const mv = m.p.body.velocity;
    const rel = (this.pv.x - mv.x) * nx + (this.pv.y - mv.y) * ny;
    if (rel < 0) {
      this.pv.x -= 1.9 * rel * nx;
      this.pv.y -= 1.9 * rel * ny;
    }
    this.pv.x += mv.x * 0.55 + nx * 120;
    this.pv.y += mv.y * 0.55 + ny * 120;
    const s = Math.hypot(this.pv.x, this.pv.y);
    if (s > MAX_V) {
      this.pv.x *= MAX_V / s;
      this.pv.y *= MAX_V / s;
    }
    this.lastTouch = m;
  }

  private think(m: Mallet, time: number) {
    const bot = m.bot!;
    if (time < bot.next) return bot.plan;
    bot.next = time + 60 + (1 - bot.skill) * 200;
    const me = m.p;
    const px = this.puck.x, py = this.puck.y;
    const myGoalX = m.team === 0 ? T.x0 : T.x1;
    const oppGoalX = m.team === 0 ? T.x1 : T.x0;
    const onMySide = m.team === 0 ? px < MID : px > MID;
    let tx: number, ty: number;
    if (m.role === "defend") {
      // darvoza oldida, shayba chizig'ida
      tx = myGoalX + (m.team === 0 ? 70 : -70);
      ty = Phaser.Math.Clamp(CY + (py - CY) * 0.7, CY - GOAL_H / 2, CY + GOAL_H / 2);
      const mate = this.ms.find((o) => o !== m && o.team === m.team)!;
      const mine = Math.hypot(px - me.x, py - me.y);
      const near = onMySide && (Math.abs(px - myGoalX) < 300 || mine < Math.hypot(px - mate.p.x, py - mate.p.y));
      if (near) {
        const a = Math.atan2(CY - py, oppGoalX - px);
        const ahead = m.team === 0 ? me.x > px - 10 : me.x < px + 10;
        tx = ahead ? px - Math.cos(a) * 50 : px + Math.cos(a) * 20;
        ty = ahead ? py - Math.sin(a) * 50 + (py > me.y ? -60 : 60) : py + Math.sin(a) * 20;
      }
    } else if (onMySide) {
      // shaybaning orqasiga o'tib, raqib darvozasi tomon uradi
      const a = Math.atan2(CY - py, oppGoalX - px);
      const behind = 34 + (1 - bot.skill) * 20;
      tx = px - Math.cos(a) * behind;
      ty = py - Math.sin(a) * behind;
      const ahead = m.team === 0 ? me.x > px + 10 : me.x < px - 10;
      if (ahead) ty += py > me.y ? -70 : 70; // shaybadan oldinda bo'lsa aylanib o'tadi
      else {
        tx = px + Math.cos(a) * 20;
        ty = py + Math.sin(a) * 20;
      }
    } else {
      [tx, ty] = this.home(m);
      ty = CY + (py - CY) * 0.5;
    }
    const dx = tx - me.x, dy = ty - me.y;
    const d = Math.hypot(dx, dy);
    if (d < 8) return (bot.plan = { x: 0, y: 0 });
    const k = Math.min(1, d / 50) * (0.75 + bot.skill * 0.25);
    return (bot.plan = { x: (dx / d) * k, y: (dy / d) * k });
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 40) / 1000;
    const live = this.running && !this.ended;
    for (const m of this.ms) {
      const dir = !live ? { x: 0, y: 0 } : m.seat.human ? this.input2.vec(m.seat.human) : this.think(m, time);
      m.p.update(time, dt, dir);
      // faqat o'z yarmida
      const r = m.p.body.halfWidth;
      const minX = m.team === 0 ? T.x0 + r : MID + r;
      const maxX = m.team === 0 ? MID - r : T.x1 - r;
      if (m.p.x < minX || m.p.x > maxX) {
        m.p.body.reset(Phaser.Math.Clamp(m.p.x, minX, maxX), m.p.y);
      }
      if (live) this.hit(m, time);
    }
    if (live && time >= this.frozenUntil) {
      if (Math.hypot(this.puck.x - this.anchor.x, this.puck.y - this.anchor.y) > 80) this.anchor = { x: this.puck.x, y: this.puck.y, at: time };
      else if (time - this.anchor.at > 4000) {
        this.anchor.at = time;
        puff(this, this.puck.x, this.puck.y, "a-dust", 80);
        this.serve(this.puck.x < MID ? 1 : 0);
      }
    }
    if (live) {
      // 2 bosqichda: tez shayba devordan o'tib ketmasin
      this.stepPuck(dt / 2, time);
      if (!this.ended) this.stepPuck(dt / 2, time);
    }
    this.trail.forEach((c, i) => {
      const k = (i + 1) * 0.012;
      c.setPosition(this.puck.x - this.pv.x * k, this.puck.y - this.pv.y * k);
      c.setVisible(Math.hypot(this.pv.x, this.pv.y) > 350);
    });
    if (!live) return;
    const left = ROUND_MS - this.elapsed();
    setClock(this.timer, left);
    if (left <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    this.ms.forEach((m) => (m.p.frozen = true));
    const win: 0 | 1 = this.score[0] >= this.score[1] ? 0 : 1;
    const draw = this.score[0] === this.score[1];
    const order = [...this.ms].sort((a, b) => (a.team !== b.team ? (a.team === win ? -1 : 1) : a.seat.human ? -1 : b.seat.human ? 1 : b.goals - a.goals));
    const sc = `${this.score[0]}:${this.score[1]}`;
    this.finish(
      order.map((m) => ({
        def: m.seat.def,
        human: m.seat.human,
        detail: `${draw ? "durang" : m.team === win ? "g'alaba" : "mag'lubiyat"} ${sc}${m.goals ? ` · ${m.goals} gol` : ""}`,
      })),
    );
  }
}
