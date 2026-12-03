import * as Phaser from "phaser";
import { humanTag } from "../../core/names";
import { botSkill, teamRows } from "../../core/match";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { Runner, type InputState } from "../../core/Runner";
import { FONT } from "../../ui/button";

/**
 * MINI FOOTBALL (yon ko'rinish, "bosh bilan futbol"): 2v2 (yoki 1v1 + botlar).
 * To'pga tegsang, u sendan qarama-qarshi tomonga uchadi; sakrab bosh bilan urish mumkin.
 * 5 gol yoki 90 soniya. P1 chap jamoada, P2 o'ng jamoada.
 */

const GROUND = 612;
// darvoza rasmi: kenglik va balandlik; old ustun rasmning 86% kengligida, to'sin 8% balandligida
const GOAL_IMG_W = 180;
const GOAL_IMG_H = 230;
const GOAL_W = Math.round(GOAL_IMG_W * 0.86); // darvoza chizig'i (old ustun)
const BAR_Y = Math.round(GROUND + 8 - GOAL_IMG_H + GOAL_IMG_H * 0.09);
const WIN_GOALS = 5;
const ROUND_MS = 90_000;
const BALL_R = 22;

interface Player {
  seat: Seat;
  r: Runner;
  team: 0 | 1;
  home: number;
  bot?: { skill: number; jumpUntil: number };
  /** shu o'yinchi urgan gollar */
  goals: number;
}

export class MiniFootballScene extends MatchScene {
  private players: Player[] = [];
  private lastKick?: Player;
  private ball!: Phaser.Physics.Arcade.Image;
  private score: [number, number] = [0, 0];
  private scoreText!: Phaser.GameObjects.Text;
  private timer!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private frozenUntil = 0;
  private stillSince = 0;
  private anchor = { x: 0, y: 0 };
  private nextKick = new Map<Player, number>();

  constructor() {
    super("MiniFootball", 1800);
  }

  create() {
    this.players = [];
    this.score = [0, 0];
    this.frozenUntil = 0;
    this.stillSince = 0;
    this.nextKick = new Map();
    this.physics.world.setBounds(0, -300, 1280, GROUND + 300);

    const bg = this.add.image(640, 300, "td-football-bg").setDepth(-20);
    bg.setScale(Math.max(1280 / bg.width, 720 / bg.height));
    const field = this.add.image(640, GROUND - 14, "td-football-field").setOrigin(0.5, 0).setDepth(1);
    field.setDisplaySize(1300, 130);

    // darvozalar: rasm o'ngga qaragan → chap darvoza, o'ngi aks ettirilgan
    this.add.image(0, GROUND + 8, "td-football-goal").setOrigin(0, 1).setDepth(8).setDisplaySize(GOAL_IMG_W, GOAL_IMG_H);
    this.add.image(1280, GROUND + 8, "td-football-goal").setOrigin(1, 1).setFlipX(true).setDepth(8).setDisplaySize(GOAL_IMG_W, GOAL_IMG_H);

    // yer — hammaga; to'sinlar — faqat to'p uchun; darvoza ichiga o'yinchilar kirmaydi
    const solids = this.physics.add.staticGroup();
    const bars = this.physics.add.staticGroup();
    const keepOut = this.physics.add.staticGroup();
    const add = (g: Phaser.Physics.Arcade.StaticGroup, x: number, y: number, w: number, h: number) => {
      const r = this.add.rectangle(x + w / 2, y + h / 2, w, h).setVisible(false);
      g.add(r);
    };
    add(solids, -50, GROUND, 1380, 200);
    add(bars, 0, BAR_Y - 6, GOAL_W, 12);
    add(bars, 1280 - GOAL_W, BAR_Y - 6, GOAL_W, 12);
    add(keepOut, 0, -300, GOAL_W - 30, GROUND + 300);
    add(keepOut, 1280 - GOAL_W + 30, -300, GOAL_W - 30, GROUND + 300);

    this.ball = this.physics.add.image(640, 260, "td-football-ball").setDepth(15);
    this.ball.setScale((BALL_R * 2) / this.ball.width);
    const bb = this.ball.body as Phaser.Physics.Arcade.Body;
    bb.setCircle(this.ball.width / 2).setBounce(0.72).setCollideWorldBounds(true).setMaxVelocity(1100, 1300);
    bb.setDragX(60);
    this.physics.add.collider(this.ball, solids);
    this.physics.add.collider(this.ball, bars);

    const seats = this.seats(4);
    seats.forEach((seat) => {
      const team = (seat.index % 2) as 0 | 1;
      const home = team === 0 ? (seat.index < 2 ? 420 : 250) : seat.index < 2 ? 860 : 1030;
      const tag = seat.human ? humanTag(seat.human) : seat.def.name;
      const r = new Runner(this, seat.def, home, GROUND - 41, tag);
      r.facing = team === 0 ? 1 : -1;
      this.physics.add.collider(r.zone, solids);
      this.physics.add.collider(r.zone, keepOut);
      r.body.setCollideWorldBounds(true);
      const pl: Player = { seat, r, team, home, goals: 0 };
      if (!seat.human) pl.bot = { skill: botSkill(this.cfg, seat.index), jumpUntil: 0 };
      this.players.push(pl);
    });

    // tablo
    const left = this.players.filter((p) => p.team === 0).map((p) => p.seat.def);
    const right = this.players.filter((p) => p.team === 1).map((p) => p.seat.def);
    this.add.rectangle(640, 40, 260, 56, 0x1a1033, 0.92).setStrokeStyle(3, 0x9b5cff).setDepth(100);
    left.forEach((d, i) => this.add.circle(540 + i * 22, 40, 9, d.tint).setStrokeStyle(2, 0xffffff).setDepth(101));
    right.forEach((d, i) => this.add.circle(740 - i * 22, 40, 9, d.tint).setStrokeStyle(2, 0xffffff).setDepth(101));
    this.scoreText = this.add.text(640, 40, "0 : 0", { fontFamily: FONT, fontSize: "30px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
    this.timer = this.add.text(640, 84, "1:30", { fontFamily: FONT, fontSize: "18px", fontStyle: "900", color: "#ffffff", backgroundColor: "#1a1033cc", padding: { x: 8, y: 2 } }).setOrigin(0.5).setDepth(101);
    this.banner = this.add.text(640, 260, "", { fontFamily: FONT, fontSize: "96px", fontStyle: "900", color: "#ffc93c", stroke: "#1a1033", strokeThickness: 12 }).setOrigin(0.5).setDepth(150).setVisible(false);
    this.setupMatch({ x: 800, y: 40 });
    this.ball.body!.enable = false;
  }

  protected onGo() {
    this.players.forEach((p) => (p.r.frozen = false));
    this.ball.body!.enable = true;
  }

  private kick(pl: Player, time: number) {
    const b = this.ball.body as Phaser.Physics.Arcade.Body;
    const rb = pl.r.body;
    const cx = rb.center.x, cy = rb.center.y - 6;
    const dx = this.ball.x - cx, dy = this.ball.y - cy;
    const d = Math.hypot(dx, dy);
    if (d > BALL_R + 40 || time < (pl.r.stunUntil ?? 0) || time < (this.nextKick.get(pl) ?? 0)) return;
    const nx = dx / (d || 1), ny = dy / (d || 1);
    const rel = (b.velocity.x - rb.velocity.x) * nx + (b.velocity.y - rb.velocity.y) * ny;
    if (rel > 120) return; // to'p allaqachon uzoqlashmoqda
    this.nextKick.set(pl, time + 220);
    this.lastKick = pl;
    const power = 470 + Math.abs(rb.velocity.x) * 0.6 + (rb.velocity.y < 0 ? 180 : 0);
    const vx = nx * power + rb.velocity.x * 0.4;
    // har zarba to'pni biroz ko'taradi: ikki o'yinchi orasida qisilib qolmasligi uchun
    let vy = Math.min(ny * power + rb.velocity.y * 0.3, -420 - Math.random() * 220);
    if (ny > 0.4) vy = -Math.abs(vy); // to'p oyoq ostida: yuqoriga oshiradi
    b.setVelocity(vx, vy);
    // to'pni o'yinchidan tashqariga chiqarib qo'yamiz (yopishib qolmasligi uchun)
    this.ball.setPosition(cx + nx * (BALL_R + 41), cy + ny * (BALL_R + 41));
  }

  private botInput(pl: Player): InputState {
    const bot = pl.bot!;
    const me = pl.r.body.center;
    const bx = this.ball.x, by = this.ball.y;
    const attackDir = pl.team === 0 ? 1 : -1;
    const ownGoalX = pl.team === 0 ? 60 : 1220;
    // to'p o'z yarmimizda va biz to'pdan oldinda bo'lsak — orqasiga o'tamiz
    let tx = bx - attackDir * 36;
    const ballOnOurSide = pl.team === 0 ? bx < 640 : bx > 640;
    const second = this.players.filter((p) => p.team === pl.team && p !== pl).some((m) => Math.abs(m.r.body.center.x - bx) < Math.abs(me.x - bx));
    if (second && !ballOnOurSide) tx = pl.home; // yaqinroq sherik hujumda, men orqada
    if (second && ballOnOurSide) tx = (bx + ownGoalX) / 2; // himoya
    const dx = tx - me.x;
    const near = Math.abs(bx - me.x) < 110;
    const jump = (near && by < me.y - 70 && Math.random() < bot.skill) || (pl.r.body.blocked.left || pl.r.body.blocked.right);
    if (jump) bot.jumpUntil = this.clock + 200;
    return { left: dx < -16, right: dx > 16, jump: this.clock < bot.jumpUntil };
  }

  private goal(team: 0 | 1) {
    this.score[team]++;
    // gol oxirgi tekkan o'yinchiga (o'z darvozasiga urilgan bo'lsa yozilmaydi)
    if (this.lastKick && this.lastKick.team === team) this.lastKick.goals++;
    this.lastKick = undefined;
    this.scoreText.setText(`${this.score[0]} : ${this.score[1]}`);
    this.banner.setText("GOL!").setVisible(true).setScale(0.4);
    this.tweens.add({ targets: this.banner, scale: 1, duration: 300, ease: "Back.out" });
    this.cameras.main.shake(150, 0.006);
    this.frozenUntil = this.clock + 1500;
    this.players.forEach((p) => (p.r.frozen = true));
    if (this.score[team] >= WIN_GOALS) {
      this.time.delayedCall(1200, () => this.end());
      return;
    }
    this.time.delayedCall(1400, () => this.kickoff());
  }

  private kickoff() {
    if (this.ended) return;
    this.banner.setVisible(false);
    for (const p of this.players) {
      p.r.body.reset(p.home, GROUND - 41);
      p.r.facing = p.team === 0 ? 1 : -1;
      p.r.frozen = false;
    }
    const b = this.ball.body as Phaser.Physics.Arcade.Body;
    b.reset(640, 240);
    b.setVelocity(0, -100);
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended && time > this.frozenUntil;
    const idle = { left: false, right: false, jump: false };
    for (const p of this.players) {
      const inp = !live ? idle : p.seat.human ? this.input2.read(p.seat.human) : this.botInput(p);
      p.r.update(time, dt, inp);
      if (live) this.kick(p, time);
    }
    const bv = (this.ball.body as Phaser.Physics.Arcade.Body).velocity;
    this.ball.rotation += (bv.x * dt) / BALL_R;
    if (!live) return;
    // to'p 6 soniya bir joyda qolsa (qisilib qolsa) markazdan qayta tashlanadi
    if (Math.hypot(this.ball.x - this.anchor.x, this.ball.y - this.anchor.y) > 90) {
      this.anchor = { x: this.ball.x, y: this.ball.y };
      this.stillSince = time;
    } else if (time - this.stillSince > 6000) {
      this.stillSince = time;
      this.kickoff();
    }
    // gol: to'p darvoza ichida, to'sindan pastda
    if (this.ball.y > BAR_Y + 4) {
      if (this.ball.x < GOAL_W - BALL_R) this.goal(1);
      else if (this.ball.x > 1280 - GOAL_W + BALL_R) this.goal(0);
    }
    const left = Math.max(0, ROUND_MS - this.elapsed());
    const s = Math.ceil(left / 1000);
    this.timer.setText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`).setColor(s <= 10 ? "#ff6b6b" : "#ffffff");
    if (left <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    const [a, b] = this.score;
    const winTeam = a === b ? -1 : a > b ? 0 : 1;
    this.players.forEach((p) => p.r.celebrate(p.team === winTeam));
    this.finish(
      teamRows(this.players, (p) => p.team as 0 | 1, [a, b], (p) => ({
        def: p.seat.def,
        human: p.seat.human,
        detail: `${this.score[p.team]} : ${this.score[1 - p.team]}${p.goals ? `  {hit}${p.goals}` : ""}`,
      })),
    );
  }
}
