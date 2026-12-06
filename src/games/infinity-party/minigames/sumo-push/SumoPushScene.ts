import * as Phaser from "phaser";
import { humanTag } from "../../core/names";
import { botSkill } from "../../core/match";
import { RichLabel } from "../../core/icons";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { TopDownPlayer } from "../../core/TopDownPlayer";
import { FONT } from "../../ui/button";

/**
 * SUMO PUSH (tepadan): orolchada raqiblarni itarib tushir.
 * Zarba (dash): klaviaturada Space / Enter / U / Num0; telefonda joystikni oxirigacha tortsang o'zi uradi.
 * Har kimda 3 jon. Oxirgi qolgan yoki 75 soniyadan keyin eng ko'p jonli yutadi.
 */

export const ISLAND = { x: 640, y: 372, r: 268 };
const ROUND_MS = 75_000;
const LIVES = 3;
const DASH_CD = 1300;

interface Wrestler {
  seat: Seat;
  p: TopDownPlayer;
  lives: number;
  knockouts: number;
  out: boolean;
  outAt: number;
  falling: boolean;
  dashUntil: number;
  nextDash: number;
  lastHitBy: Wrestler | null;
  hud: RichLabel;
  bot?: { next: number; plan: { x: number; y: number; dash: boolean }; skill: number };
}

/** Sumo va Bomb Tag uchun umumiy fon: osmon va orolcha. */
export function drawIsland(scene: Phaser.Scene) {
  const sky = scene.add.image(640, 360, "bg").setDepth(-20);
  sky.setScale(Math.max(1280 / sky.width, 720 / sky.height));
  scene.add.rectangle(0, 0, 1280, 720, 0x0b1a3a, 0.25).setOrigin(0).setDepth(-19);
  const isl = scene.add.image(ISLAND.x, ISLAND.y + 20, "td-sumo-arena").setDepth(-10);
  isl.setScale(700 / isl.height);
}

export class SumoPushScene extends MatchScene {
  private ws: Wrestler[] = [];
  private timer!: Phaser.GameObjects.Text;

  /** Shrinking Arena shu sahnani meros qiladi: boshqa kalit, 1 jon, kichrayuvchi radius. */
  protected startLives = LIVES;

  constructor(key = "SumoPush") {
    super(key);
  }

  /** Orolchaning hozirgi xavfsiz radiusi. */
  protected radius() {
    return ISLAND.r;
  }

  /** Har kadr (merosxo'r uchun). */
  protected onFrame() {}

  create() {
    this.ws = [];
    this.physics.world.setBounds(-400, -400, 2080, 1520);
    drawIsland(this);
    const seats = this.seats(4);
    seats.forEach((seat) => {
      const ang = [Math.PI * 0.75, Math.PI * 0.25, -Math.PI * 0.75, -Math.PI * 0.25][seat.index];
      const x = ISLAND.x + Math.cos(ang) * 150, y = ISLAND.y + Math.sin(ang) * 120;
      const tag = seat.human ? humanTag(seat.human) : seat.def.name;
      const p = new TopDownPlayer(this, seat.def, x, y, tag, 60);
      p.speed = 210;
      p.body.setCollideWorldBounds(false);
      // sirpanchiqroq: zarbadan keyin uzoqroq uchadi
      p.body.setDrag(0.04, 0.04);
      p.facing = Math.atan2(ISLAND.y - y, ISLAND.x - x);
      const hx = [110, 1170, 110, 1170][seat.index], hy = [690, 690, 30, 30][seat.index];
      const hud = new RichLabel(this, hx, hy, { bg: true, size: 16 }).setDepth(100);
      const w: Wrestler = { seat, p, lives: this.startLives, knockouts: 0, out: false, outAt: 0, falling: false, dashUntil: 0, nextDash: 0, lastHitBy: null, hud };
      if (!seat.human) w.bot = { next: 0, plan: { x: 0, y: 0, dash: false }, skill: botSkill(this.cfg, seat.index) };
      this.ws.push(w);
      this.refresh(w);
    });
    for (let i = 0; i < this.ws.length; i++)
      for (let j = i + 1; j < this.ws.length; j++) {
        const a = this.ws[i], b = this.ws[j];
        this.physics.add.collider(a.p.zone, b.p.zone, () => this.clash(a, b));
      }
    this.add.rectangle(640, 30, 120, 42, 0x1a1033, 0.9).setStrokeStyle(3, 0x9b5cff).setDepth(100);
    this.timer = this.add.text(640, 30, "1:15", { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
    this.setupMatch({ x: 730, y: 30 });
  }

  protected onGo() {
    this.ws.forEach((w) => (w.p.frozen = false));
  }

  private refresh(w: Wrestler) {
    const name = w.seat.human ? humanTag(w.seat.human) : w.seat.def.name;
    w.hud.setText(`${name}  {heart}${Math.max(0, w.lives)}`).setColor(w.seat.def.color).setAlpha(w.out ? 0.45 : 1);
  }

  /** To'qnashuv: kim tezroq (ayniqsa zarbada) bo'lsa, ikkinchisini uloqtiradi. */
  private clash(a: Wrestler, b: Wrestler) {
    const t = this.clock;
    if (!this.running || this.ended) return;
    const va = Math.hypot(a.p.body.velocity.x, a.p.body.velocity.y) + (t < a.dashUntil ? 400 : 0);
    const vb = Math.hypot(b.p.body.velocity.x, b.p.body.velocity.y) + (t < b.dashUntil ? 400 : 0);
    const [win, lose, vw, vl] = va >= vb ? [a, b, va, vb] : [b, a, vb, va];
    const force = Phaser.Math.Clamp(260 + (vw - vl) * 0.9, 260, 820);
    lose.p.stun(t, t < win.dashUntil ? 420 : 220, win.p.x, win.p.y, force);
    win.p.stun(t, 120, lose.p.x, lose.p.y, 140);
    lose.lastHitBy = win;
    if (t < win.dashUntil) {
      this.cameras.main.shake(90, 0.005);
      const fx = this.add.image((a.p.x + b.p.x) / 2, (a.p.y + b.p.y) / 2, "a-hit").setDepth(50).setScale(0.3);
      this.tweens.add({ targets: fx, scale: 0.65, alpha: 0, duration: 300, onComplete: () => fx.destroy() });
    }
  }

  private dash(w: Wrestler, dir: { x: number; y: number }) {
    const t = this.clock;
    if (t < w.nextDash || t < w.p.stunUntil) return;
    const len = Math.hypot(dir.x, dir.y);
    const a = len > 0.1 ? Math.atan2(dir.y, dir.x) : w.p.facing;
    w.nextDash = t + DASH_CD;
    w.dashUntil = t + 260;
    w.p.facing = a;
    w.p.stunUntil = t + 200; // zarba vaqtida boshqaruv yo'q, tezlik saqlanadi
    w.p.body.setVelocity(Math.cos(a) * 640, Math.sin(a) * 640);
    const d = this.add.image(w.p.x - Math.cos(a) * 30, w.p.y - Math.sin(a) * 30, "a-dust").setDepth(10).setScale(0.25).setAlpha(0.9);
    this.tweens.add({ targets: d, scale: 0.45, alpha: 0, duration: 380, onComplete: () => d.destroy() });
  }

  private fall(w: Wrestler) {
    w.falling = true;
    w.p.frozen = true;
    w.p.body.setVelocity(0, 0);
    w.lives -= 1;
    if (w.lastHitBy) {
      w.lastHitBy.knockouts++;
      this.refresh(w.lastHitBy);
    }
    this.tweens.add({
      targets: [w.p.rig],
      scale: 0.2,
      alpha: 0,
      duration: 600,
      ease: "Quad.in",
      onComplete: () => {
        if (w.lives <= 0) {
          w.out = true;
          w.outAt = this.clock;
          w.p.label.setVisible(false);
          w.p.body.enable = false;
          this.refresh(w);
          if (this.ws.filter((x) => !x.out).length <= 1) this.time.delayedCall(700, () => this.end());
          return;
        }
        // qaytish: orolcha markaziga yaqin, bo'sh joyga
        const a = Math.random() * Math.PI * 2;
        w.p.body.reset(ISLAND.x + Math.cos(a) * Math.min(60, this.radius() * 0.4), ISLAND.y + Math.sin(a) * Math.min(50, this.radius() * 0.35));
        w.p.rig.setScale(1).setAlpha(1);
        w.p.frozen = false;
        w.falling = false;
        w.lastHitBy = null;
        w.p.stunUntil = this.clock + 600;
        this.refresh(w);
      },
    });
    this.refresh(w);
  }

  private think(w: Wrestler, time: number) {
    const bot = w.bot!;
    if (time < bot.next) return bot.plan;
    // qiyinlik: oson bot sekin o'ylaydi, ko'p xato qiladi, chetni kech sezadi va kam zarba beradi
    const diff = this.cfg.difficulty ?? "medium";
    const easy = diff === "easy", hard = diff === "hard";
    bot.next = time + (easy ? 340 : hard ? 140 : 200) + Math.random() * (easy ? 320 : 160) * (1 - bot.skill);
    // ba'zan e'tibori chalg'iydi: bir lahza turib qoladi
    if (Math.random() < (easy ? 0.22 : hard ? 0 : 0.08)) return (bot.plan = { x: 0, y: 0, dash: false });
    const me = w.p;
    const dc = Math.hypot(me.x - ISLAND.x, (me.y - ISLAND.y) * 1.15);
    // chetga yaqin bo'lsa avval markazga qaytadi (oson bot buni kech sezadi, ba'zan umuman sezmaydi)
    if (dc > this.radius() * (easy ? 0.9 : hard ? 0.72 : 0.8) && Math.random() > (easy ? 0.35 : 0)) {
      const a = Math.atan2(ISLAND.y - me.y, ISLAND.x - me.x);
      return (bot.plan = { x: Math.cos(a), y: Math.sin(a), dash: false });
    }
    const foes = this.ws.filter((o) => o !== w && !o.out && !o.falling);
    if (!foes.length) return (bot.plan = { x: 0, y: 0, dash: false });
    // eng chetda turgan raqibni nishonga oladi, uni tashqariga qarab uradi
    const prey = foes.sort((a, b) => Math.hypot(b.p.x - ISLAND.x, b.p.y - ISLAND.y) - Math.hypot(a.p.x - ISLAND.x, a.p.y - ISLAND.y))[Math.random() < bot.skill ? 0 : foes.length - 1];
    const out = Math.atan2(prey.p.y - ISLAND.y, prey.p.x - ISLAND.x);
    // raqibning markaz tomonidagi nuqtaga borib, tashqariga itaradi
    const miss = easy ? 80 : hard ? 0 : 30;
    const tx = prey.p.x - Math.cos(out) * 40 + (Math.random() - 0.5) * miss * 2, ty = prey.p.y - Math.sin(out) * 40 + (Math.random() - 0.5) * miss * 2;
    const dx = tx - me.x, dy = ty - me.y;
    const d = Math.hypot(dx, dy) || 1;
    const dashP = easy ? 0.08 : hard ? 0.3 + bot.skill * 0.5 : 0.18 + bot.skill * 0.3;
    const dashNow = Math.hypot(prey.p.x - me.x, prey.p.y - me.y) < 150 && Math.random() < dashP;
    return (bot.plan = { x: dx / d, y: dy / d, dash: dashNow });
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;
    for (const w of this.ws) {
      if (w.out || w.falling) continue;
      let dir = { x: 0, y: 0 };
      if (live) {
        if (w.seat.human) {
          const v = this.input2.vec(w.seat.human);
          dir = v;
          if (v.action || (v.touch && !v.btn && Math.hypot(v.x, v.y) > 0.97)) this.dash(w, v);
        } else {
          const b = this.think(w, time);
          dir = b;
          if (b.dash) this.dash(w, b);
        }
      }
      w.p.update(time, dt, dir);
      // orolchadan tushdimi (ellips: tepadan qaraganda biroz yassi)
      const dx = w.p.x - ISLAND.x, dy = (w.p.y - ISLAND.y) * 1.12;
      if (live && Math.hypot(dx, dy) > this.radius()) this.fall(w);
    }
    if (!live) return;
    this.onFrame();
    const left = Math.max(0, ROUND_MS - this.elapsed());
    const s = Math.ceil(left / 1000);
    this.timer.setText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`).setColor(s <= 10 ? "#ff6b6b" : "#ffffff");
    if (left <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    this.ws.forEach((w) => (w.p.frozen = true));
    const order = [...this.ws].sort((a, b) => {
      if (a.out !== b.out) return a.out ? 1 : -1;
      if (!a.out) return b.lives - a.lives || b.knockouts - a.knockouts;
      return b.outAt - a.outAt;
    });
    this.finish(order.map((w) => ({ def: w.seat.def, human: w.seat.human, detail: `{hit}${w.knockouts}  {heart}${Math.max(0, w.lives)}` })));
  }
}
