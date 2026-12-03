import * as Phaser from "phaser";
import { humanTag } from "../../core/names";
import { botSkill, teamRows } from "../../core/match";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { Runner, type InputState } from "../../core/Runner";
import { FONT } from "../../ui/button";
import { floatText, puff, setClock } from "../../core/tdkit";

/**
 * BASKETBALL (yon ko'rinish): 2v2 (P1 chapda, P2 o'ngda, qolganlari botlar).
 * Erkin to'pga tegsang — olasan. To'p qo'lingda sakrasang — tepada o'zi halqaga otadi.
 * Raqib to'p ushlagan o'yinchiga urilsa, to'p tushib ketadi. Uzoqdan 3, yaqindan 2 ochko. 75 soniya.
 */

const GROUND = 618;
const ROUND_MS = 75_000;
const BALL_R = 20;
const HOOP_H = 300;
// hoop.png (461x690): halqa x 258..456, y ~200; taxta yuzi ~ x 250
const HS = HOOP_H / 690;
const RIM_IN = Math.round(258 * HS);
const RIM_OUT = Math.round(456 * HS);
const RIM_Y = GROUND + 6 - HOOP_H + Math.round(200 * HS);
const THREE = 430;

interface Player {
  seat: Seat;
  r: Runner;
  team: 0 | 1;
  home: number;
  wasGrounded: boolean;
  shootAt: number;
  points: number;
  bot?: { skill: number; jumpUntil: number; spot: number };
}

export class BasketballScene extends MatchScene {
  private players: Player[] = [];
  private ball!: Phaser.Physics.Arcade.Image;
  private carrier: Player | null = null;
  private lastShooter: Player | null = null;
  private shotFrom = 0;
  private noGrab = new Map<Player, number>();
  private stealCd = 0;
  private prevBallY = 0;
  private score: [number, number] = [0, 0];
  private scoreText!: Phaser.GameObjects.Text;
  private timer!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private frozenUntil = 0;
  private stillSince = 0;
  private anchor = { x: 0, y: 0 };

  constructor() {
    super("Basketball", 1800);
  }

  /** chap halqani team 1 hujum qiladi, o'ngini team 0 */
  private rim(side: 0 | 1) {
    return side === 0 ? { x0: RIM_IN, x1: RIM_OUT, cx: (RIM_IN + RIM_OUT) / 2 } : { x0: 1280 - RIM_OUT, x1: 1280 - RIM_IN, cx: 1280 - (RIM_IN + RIM_OUT) / 2 };
  }
  private targetSide = (team: 0 | 1): 0 | 1 => (team === 0 ? 1 : 0);

  create() {
    this.players = [];
    this.carrier = null;
    this.lastShooter = null;
    this.noGrab = new Map();
    this.score = [0, 0];
    this.frozenUntil = 0;
    this.physics.world.setBounds(0, -400, 1280, GROUND + 400);

    const arena = this.add.image(640, 0, "basketball-arena").setOrigin(0.5, 0).setDepth(-20);
    arena.setScale(Math.max(1280 / arena.width, (GROUND + 40) / arena.height));
    this.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.25).setOrigin(0).setDepth(-19);
    const floorImg = this.add.image(640, GROUND - 6, "basketball-floor").setOrigin(0.5, 0).setDepth(1);
    floorImg.setDisplaySize(1300, 720 - GROUND + 10);

    // halqalar: rasm o'ngga qaragan → chap halqa; o'ngi aks ettirilgan
    this.add.image(0, GROUND + 6, "basketball-hoop").setOrigin(0, 1).setDepth(6).setDisplaySize(461 * HS, HOOP_H);
    this.add.image(1280, GROUND + 6, "basketball-hoop").setOrigin(1, 1).setFlipX(true).setDepth(6).setDisplaySize(461 * HS, HOOP_H);

    const solids = this.physics.add.staticGroup();
    const rims = this.physics.add.staticGroup();
    const rect = (g: Phaser.Physics.Arcade.StaticGroup, x: number, y: number, w: number, h: number) => g.add(this.add.rectangle(x + w / 2, y + h / 2, w, h).setVisible(false));
    rect(solids, -50, GROUND, 1380, 200);
    for (const side of [0, 1] as const) {
      const r = this.rim(side);
      const board = side === 0 ? r.x0 - 8 : r.x1;
      // taxta. Tepasi yupqa: to'p ustida to'xtab qolmasin, yuqoridan tushsa o'tib ketadi
      const bd = this.add.rectangle(board + 4, RIM_Y - 60, 8, 120).setVisible(false);
      rims.add(bd);
      (bd.body as Phaser.Physics.Arcade.StaticBody).checkCollision.up = false;
      const edge = side === 0 ? r.x1 : r.x0; // halqaning tashqi cheti
      const c = this.add.circle(edge, RIM_Y, 5).setVisible(false);
      rims.add(c);
      (c.body as Phaser.Physics.Arcade.StaticBody).setCircle(5);
    }

    this.ball = this.physics.add.image(640, 300, "basketball-ball").setDepth(15);
    this.ball.setScale((BALL_R * 2) / this.ball.width);
    const bb = this.ball.body as Phaser.Physics.Arcade.Body;
    bb.setCircle(this.ball.width / 2).setBounce(0.62).setCollideWorldBounds(true).setMaxVelocity(1300, 1500).setDragX(40);
    this.physics.add.collider(this.ball, solids);
    this.physics.add.collider(this.ball, rims);

    this.seats(4).forEach((seat) => {
      const team = (seat.index % 2) as 0 | 1;
      const home = team === 0 ? (seat.index < 2 ? 470 : 300) : seat.index < 2 ? 810 : 980;
      const r = new Runner(this, seat.def, home, GROUND - 41, seat.human ? humanTag(seat.human) : seat.def.name);
      r.facing = team === 0 ? 1 : -1;
      // maydon chetidan chiqib ketmasin
      r.body.setCollideWorldBounds(true);
      this.physics.add.collider(r.zone, solids);
      const pl: Player = { seat, r, team, home, wasGrounded: true, shootAt: 0, points: 0 };
      if (!seat.human) pl.bot = { skill: botSkill(this.cfg, seat.index), jumpUntil: 0, spot: 0 };
      this.players.push(pl);
    });

    const left = this.players.filter((p) => p.team === 0).map((p) => p.seat.def);
    const right = this.players.filter((p) => p.team === 1).map((p) => p.seat.def);
    this.add.rectangle(640, 40, 260, 56, 0x1a1033, 0.92).setStrokeStyle(3, 0xff8a3d).setDepth(100);
    left.forEach((d, i) => this.add.circle(540 + i * 22, 40, 9, d.tint).setStrokeStyle(2, 0xffffff).setDepth(101));
    right.forEach((d, i) => this.add.circle(740 - i * 22, 40, 9, d.tint).setStrokeStyle(2, 0xffffff).setDepth(101));
    this.scoreText = this.add.text(640, 40, "0 : 0", { fontFamily: FONT, fontSize: "30px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
    this.timer = this.add.text(640, 84, "1:15", { fontFamily: FONT, fontSize: "18px", fontStyle: "900", color: "#ffffff", backgroundColor: "#1a1033cc", padding: { x: 8, y: 2 } }).setOrigin(0.5).setDepth(101);
    this.banner = this.add.text(640, 250, "", { fontFamily: FONT, fontSize: "88px", fontStyle: "900", color: "#ff8a3d", stroke: "#1a1033", strokeThickness: 12 }).setOrigin(0.5).setDepth(150).setVisible(false);
    this.setupMatch({ x: 800, y: 40 });
    this.ball.body!.enable = false;
  }

  protected onGo() {
    this.players.forEach((p) => (p.r.frozen = false));
    this.tipOff(null);
  }

  private tipOff(toTeam: 0 | 1 | null) {
    if (this.ended) return;
    this.banner.setVisible(false);
    this.carrier = null;
    for (const p of this.players) {
      p.r.body.reset(p.home, GROUND - 41);
      p.r.facing = p.team === 0 ? 1 : -1;
      p.r.frozen = false;
      p.shootAt = 0;
    }
    const b = this.ball.body as Phaser.Physics.Arcade.Body;
    b.enable = true;
    const x = toTeam === null ? 640 : toTeam === 0 ? 560 : 720;
    b.reset(x, 300);
    b.setVelocity(0, -200);
    this.prevBallY = 300;
  }

  private grab(p: Player) {
    this.carrier = p;
    p.shootAt = 0;
    (this.ball.body as Phaser.Physics.Arcade.Body).enable = false;
  }

  private release(vx: number, vy: number, from: Player | null) {
    const b = this.ball.body as Phaser.Physics.Arcade.Body;
    b.enable = true;
    b.reset(this.ball.x, this.ball.y);
    b.setVelocity(vx, vy);
    if (from) this.noGrab.set(from, this.clock + 400);
    this.carrier = null;
  }

  /** halqaga uchadigan tezlik; mahoratga va masofaga qarab xato qo'shiladi */
  private shoot(p: Player, skill: number) {
    const target = this.rim(this.targetSide(p.team));
    const sx = this.ball.x, sy = this.ball.y;
    const dx = target.cx - sx;
    const dist = Math.abs(dx);
    const T = Phaser.Math.Clamp(dist / 620, 0.62, 1.15);
    const g = 1800;
    const ty = RIM_Y - 10;
    let vx = dx / T;
    let vy = (ty - sy - 0.5 * g * T * T) / T;
    const err = (1 - skill) * 0.16 + (dist / 1100) * 0.12;
    vx *= 1 + Phaser.Math.FloatBetween(-err, err);
    vy *= 1 + Phaser.Math.FloatBetween(-err * 0.6, err * 0.6);
    this.lastShooter = p;
    this.shotFrom = dist;
    this.release(vx, vy, p);
  }

  private score2(team: 0 | 1) {
    const pts = this.lastShooter && this.lastShooter.team === team && this.shotFrom > THREE ? 3 : 2;
    this.score[team] += pts;
    if (this.lastShooter && this.lastShooter.team === team) this.lastShooter.points += pts;
    this.scoreText.setText(`${this.score[0]} : ${this.score[1]}`);
    this.banner.setText(pts === 3 ? "3 OCHKO!" : "2 OCHKO").setVisible(true).setScale(0.4);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 280, ease: "Back.out" });
    puff(this, this.ball.x, RIM_Y, "a-sparkle", 130);
    floatText(this, this.ball.x, RIM_Y - 30, `+${pts}`, "#ff8a3d");
    this.frozenUntil = this.clock + 1300;
    this.players.forEach((p) => (p.r.frozen = true));
    this.lastShooter = null;
    this.time.delayedCall(1250, () => this.tipOff(team === 0 ? 1 : 0));
  }

  private botInput(pl: Player, time: number): InputState {
    const bot = pl.bot!;
    const me = pl.r.body.center;
    const dirToTarget = pl.team === 0 ? 1 : -1;
    const ownHoop = this.rim(this.targetSide(pl.team) === 0 ? 1 : 0);
    let tx: number;
    let jump = false;
    if (this.carrier === pl) {
      // otish nuqtasi: mahoratga qarab uzoq yoki yaqin
      if (!bot.spot) bot.spot = this.rim(this.targetSide(pl.team)).cx - dirToTarget * Phaser.Math.Between(bot.skill > 0.8 ? 200 : 140, bot.skill > 0.8 ? 470 : 340);
      tx = bot.spot;
      if (Math.abs(tx - me.x) < 30 && pl.r.grounded && Math.random() < 0.08 + bot.skill * 0.1) jump = true;
      // raqib yaqin bo'lsa — darhol otadi
      const foeNear = this.players.some((o) => o.team !== pl.team && Math.abs(o.r.body.center.x - me.x) < 70);
      if (foeNear && pl.r.grounded && Math.random() < 0.05 + bot.skill * 0.08) jump = true;
    } else {
      bot.spot = 0;
      const mate = this.players.find((o) => o !== pl && o.team === pl.team)!;
      const ballX = this.carrier ? this.carrier.r.body.center.x : this.ball.x;
      const closer = Math.abs(mate.r.body.center.x - ballX) < Math.abs(me.x - ballX);
      if (this.carrier && this.carrier.team === pl.team) tx = pl.home + dirToTarget * 200; // hujumda yordam
      else if (closer && mate.seat.human === 0 && this.carrier?.team !== pl.team) tx = (ballX + ownHoop.cx) / 2; // himoya
      else tx = ballX;
      const by = this.carrier ? this.carrier.r.body.top : this.ball.y;
      if (Math.abs(ballX - me.x) < 90 && by < me.y - 60 && Math.random() < bot.skill * 0.5) jump = true;
    }
    if (jump) bot.jumpUntil = time + 180;
    const dx = tx - me.x;
    return { left: dx < -14, right: dx > 14, jump: time < bot.jumpUntil };
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended && time > this.frozenUntil;
    const idle = { left: false, right: false, jump: false };
    for (const p of this.players) {
      const inp = !live ? idle : p.seat.human ? this.input2.read(p.seat.human) : this.botInput(p, time);
      p.r.update(time, dt, inp);
      const grounded = p.r.grounded;
      if (live && this.carrier === p) {
        // sakrash boshlandi → tepaga yetganda otadi
        if (p.wasGrounded && !grounded && !p.shootAt) p.shootAt = time + 230;
        if (p.shootAt && time >= p.shootAt) this.shoot(p, p.bot?.skill ?? 0.9);
      }
      p.wasGrounded = grounded;
    }
    if (this.carrier) {
      const c = this.carrier.r.body;
      this.ball.setPosition(c.center.x + this.carrier.r.facing * 8, c.top - 18 + Math.sin(time / 90) * 3);
    }
    const bv = (this.ball.body as Phaser.Physics.Arcade.Body).velocity;
    if (!this.carrier) this.ball.rotation += (bv.x * dt) / BALL_R;
    if (!live) {
      this.prevBallY = this.ball.y;
      return;
    }

    // olish va tortib olish
    if (!this.carrier) {
      for (const p of this.players) {
        if (time < (this.noGrab.get(p) ?? 0) || time < p.r.stunUntil) continue;
        const c = p.r.body.center;
        if (Math.hypot(this.ball.x - c.x, this.ball.y - (c.y - 20)) < BALL_R + 42) {
          this.grab(p);
          break;
        }
      }
    } else if (time > this.stealCd) {
      const c = this.carrier;
      for (const o of this.players) {
        if (o.team === c.team || time < o.r.stunUntil) continue;
        if (Math.abs(o.r.body.center.x - c.r.body.center.x) < 44 && Math.abs(o.r.body.center.y - c.r.body.center.y) < 60) {
          this.stealCd = time + 900;
          c.r.hit(time, o.r.body.center.x);
          this.release(Phaser.Math.Between(-150, 150), -520, c);
          break;
        }
      }
    }

    // ochko: to'p halqa ichidan yuqoridan pastga o'tdi
    if (!this.carrier && bv.y > 0 && this.prevBallY < RIM_Y && this.ball.y >= RIM_Y) {
      for (const side of [0, 1] as const) {
        const r = this.rim(side);
        if (this.ball.x > r.x0 + 6 && this.ball.x < r.x1 - 6) this.score2(side === 1 ? 0 : 1);
      }
    }
    this.prevBallY = this.ball.y;

    // to'p qisilib qolsa
    const ref = this.carrier ? this.carrier.r.body.center : this.ball;
    if (Math.hypot(ref.x - this.anchor.x, ref.y - this.anchor.y) > 90) {
      this.anchor = { x: ref.x, y: ref.y };
      this.stillSince = time;
    } else if (time - this.stillSince > (!this.carrier && this.ball.y < GROUND - 120 ? 2500 : 7000)) {
      // havoda (taxta, halqa ustida) qotib qolgan to'p tezroq o'rtaga qaytadi
      this.stillSince = time;
      this.tipOff(null);
    }

    const left = Math.max(0, ROUND_MS - this.elapsed());
    setClock(this.timer, left);
    if (left <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    const [a, b] = this.score;
    const win = a === b ? -1 : a > b ? 0 : 1;
    this.players.forEach((p) => p.r.celebrate(p.team === win));
    // jamoa o'yini: g'olib jamoaga teng ochko, yutqazganga 0; har kimning to'plari ko'rinadi
    this.finish(
      teamRows(this.players, (p) => p.team as 0 | 1, [a, b], (p) => ({ def: p.seat.def, human: p.seat.human, detail: `${this.score[p.team]} : ${this.score[1 - p.team]}  {medal}${p.points}` }), (x, y) => y.points - x.points),
    );
  }
}
