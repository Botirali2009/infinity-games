import * as Phaser from "phaser";
import { humanTag } from "../../core/names";
import { botSkill } from "../../core/match";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { TopDownPlayer } from "../../core/TopDownPlayer";
import { FONT } from "../../ui/button";
import { drawIsland, ISLAND } from "../sumo-push/SumoPushScene";

/**
 * BOMB TAG (tepadan): bomba kimdadir. Boshqa o'yinchiga tegsang, bomba unga o'tadi.
 * Vaqt tugaganda bomba kimda bo'lsa, o'sha chiqib ketadi. Har raund yangi vaqt. Oxirgi qolgan yutadi.
 */

const PASS_COOLDOWN = 650;

interface Runner {
  seat: Seat;
  p: TopDownPlayer;
  out: boolean;
  outRound: number;
  holdMs: number;
  bot?: { next: number; plan: { x: number; y: number }; skill: number; wander: number };
}

export class BombTagScene extends MatchScene {
  private rs: Runner[] = [];
  private holder: Runner | null = null;
  private bomb!: Phaser.GameObjects.Container;
  private fuse!: Phaser.GameObjects.Text;
  private explodeAt = 0;
  private passBlockUntil = 0;
  private lastHolder: Runner | null = null;
  private round = 0;
  private banner!: Phaser.GameObjects.Text;

  constructor() {
    super("BombTag");
  }

  create() {
    this.rs = [];
    this.holder = null;
    this.round = 0;
    this.physics.world.setBounds(0, 0, 1280, 720);
    drawIsland(this);
    this.seats(4).forEach((seat) => {
      const ang = [Math.PI * 0.75, Math.PI * 0.25, -Math.PI * 0.75, -Math.PI * 0.25][seat.index];
      const x = ISLAND.x + Math.cos(ang) * 170, y = ISLAND.y + Math.sin(ang) * 130;
      const tag = seat.human ? humanTag(seat.human) : seat.def.name;
      const p = new TopDownPlayer(this, seat.def, x, y, tag, 56);
      p.speed = 235;
      const r: Runner = { seat, p, out: false, outRound: 0, holdMs: 0 };
      if (!seat.human) r.bot = { next: 0, plan: { x: 0, y: 0 }, skill: botSkill(this.cfg, seat.index), wander: Math.random() * 6 };
      this.rs.push(r);
    });
    for (let i = 0; i < this.rs.length; i++)
      for (let j = i + 1; j < this.rs.length; j++) {
        const a = this.rs[i], b = this.rs[j];
        this.physics.add.collider(a.p.zone, b.p.zone, () => this.touch(a, b));
      }

    const img = this.add.image(0, 0, "td-sumo-bomb");
    img.setScale(46 / img.width);
    this.fuse = this.add.text(0, -36, "", { fontFamily: FONT, fontSize: "18px", fontStyle: "900", color: "#ffffff", stroke: "#b21f2a", strokeThickness: 6 }).setOrigin(0.5);
    this.bomb = this.add.container(ISLAND.x, ISLAND.y, [img, this.fuse]).setDepth(35).setVisible(false);
    this.banner = this.add.text(640, 30, "", { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color: "#ffffff", backgroundColor: "#1a1033dd", padding: { x: 14, y: 6 } }).setOrigin(0.5).setDepth(100);
    this.setupMatch({ x: 1230, y: 30 });
  }

  protected onGo() {
    this.rs.forEach((r) => (r.p.frozen = false));
    this.newRound();
  }

  private alive() {
    return this.rs.filter((r) => !r.out);
  }

  private newRound() {
    const alive = this.alive();
    if (alive.length <= 1) return this.end();
    this.round++;
    // tirik o'yinchi qancha kam bo'lsa, fitil shuncha qisqa
    this.explodeAt = this.clock + Phaser.Math.Between(9000, 15000) - (4 - alive.length) * 1500;
    this.give(Phaser.Utils.Array.GetRandom(alive));
    this.banner.setText(`${this.round}-raund  ·  ${alive.length} o'yinchi`);
  }

  private give(r: Runner) {
    this.lastHolder = this.holder;
    this.holder = r;
    this.passBlockUntil = this.clock + PASS_COOLDOWN;
    this.bomb.setVisible(true);
    this.tweens.add({ targets: this.bomb, scale: { from: 1.5, to: 1 }, duration: 200 });
  }

  private touch(a: Runner, b: Runner) {
    if (!this.running || this.ended || !this.holder || this.clock < this.passBlockUntil) return;
    if (this.holder === a && !b.out) this.give(b);
    else if (this.holder === b && !a.out) this.give(a);
  }

  private explode() {
    const r = this.holder!;
    this.holder = null;
    this.bomb.setVisible(false);
    const boom = this.add.image(r.p.x, r.p.y, "td-tank-boom").setDepth(60).setScale(0.2);
    this.tweens.add({ targets: boom, scale: 0.75, alpha: 0, duration: 600, ease: "Quad.out", onComplete: () => boom.destroy() });
    this.cameras.main.shake(220, 0.012);
    r.out = true;
    r.outRound = this.round;
    r.p.frozen = true;
    r.p.body.enable = false;
    this.tweens.add({ targets: r.p.rig, alpha: 0.25, duration: 300 });
    r.p.label.setVisible(false);
    const sc = this.add.image(r.p.x, r.p.y, "td-tank-scorch").setDepth(-5).setAlpha(0.8);
    sc.setScale(80 / sc.width);
    this.banner.setText(`${r.seat.human ? humanTag(r.seat.human) : r.seat.def.name} chiqib ketdi`);
    this.time.delayedCall(1600, () => !this.ended && this.newRound());
  }

  private think(r: Runner, time: number) {
    const bot = r.bot!;
    if (time < bot.next) return bot.plan;
    // qiyinlik: oson bot sekin o'ylaydi, xavfni kech sezadi, ba'zan chalg'iydi
    const diff = this.cfg.difficulty ?? "medium";
    const easy = diff === "easy", hard = diff === "hard";
    bot.next = time + (easy ? 320 : hard ? 120 : 190) + Math.random() * (easy ? 300 : 150) * (1 - bot.skill);
    if (Math.random() < (easy ? 0.2 : hard ? 0 : 0.07)) return (bot.plan = { x: 0, y: 0 });
    const me = r.p;
    let tx: number, ty: number;
    const near = this.holder ? Math.hypot(this.holder.p.x - me.x, this.holder.p.y - me.y) : Infinity;
    if (this.holder === r) {
      // bomba bizda: eng yaqin raqibni quvamiz (oson bot ko'pincha tasodifiy raqibni tanlaydi va oldindan hisoblamaydi)
      const list = this.alive()
        .filter((o) => o !== r && o !== this.lastHolder)
        .sort((a, b) => Math.hypot(a.p.x - me.x, a.p.y - me.y) - Math.hypot(b.p.x - me.x, b.p.y - me.y));
      const prey = (easy && Math.random() < 0.35 ? Phaser.Utils.Array.GetRandom(list) : list[0]) ?? this.alive().find((o) => o !== r);
      if (!prey) return (bot.plan = { x: 0, y: 0 });
      const lead = easy ? 0 : 0.3 * bot.skill;
      tx = prey.p.x + prey.p.body.velocity.x * lead;
      ty = prey.p.y + prey.p.body.velocity.y * lead;
    } else if (this.holder && near < (easy ? 230 : hard ? Infinity : 380)) {
      // bombadan qochamiz, lekin orolcha ichida qolamiz (oson bot faqat yaqinlashganda qochadi)
      const h = this.holder.p;
      const away = Math.atan2(me.y - h.y, me.x - h.x) + Math.sin(time / 700 + bot.wander) * 0.6;
      tx = me.x + Math.cos(away) * 120;
      ty = me.y + Math.sin(away) * 120;
    } else {
      tx = ISLAND.x + Math.cos(bot.wander + time / 1500) * 120;
      ty = ISLAND.y + Math.sin(bot.wander + time / 1500) * 90;
    }
    // chetga yaqinlashsa markazga buriladi
    const dc = Math.hypot(tx - ISLAND.x, (ty - ISLAND.y) * 1.12);
    if (dc > ISLAND.r * 0.8) {
      const k = (ISLAND.r * 0.8) / dc;
      tx = ISLAND.x + (tx - ISLAND.x) * k;
      ty = ISLAND.y + (ty - ISLAND.y) * k;
    }
    const dx = tx - me.x, dy = ty - me.y;
    const d = Math.hypot(dx, dy) || 1;
    const noise = (1 - bot.skill) * (easy ? 0.9 : 0.4);
    return (bot.plan = { x: dx / d + (Math.random() - 0.5) * noise, y: dy / d + (Math.random() - 0.5) * noise });
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;
    for (const r of this.rs) {
      if (r.out) continue;
      const dir = !live ? { x: 0, y: 0 } : r.seat.human ? this.input2.vec(r.seat.human) : this.think(r, time);
      r.p.update(time, dt, dir, this.holder === r ? 1.08 : 1);
      // orolcha chegarasi: chetdan chiqib ketmaydi (devor kabi)
      const dx = r.p.x - ISLAND.x, dy = (r.p.y - ISLAND.y) * 1.12;
      const d = Math.hypot(dx, dy);
      const lim = ISLAND.r - 26;
      if (d > lim) {
        const k = lim / d;
        r.p.body.reset(ISLAND.x + dx * k, ISLAND.y + (dy * k) / 1.12);
      }
      if (this.holder === r) r.holdMs += deltaMs;
    }
    if (this.holder) {
      const h = this.holder.p;
      const left = Math.max(0, this.explodeAt - time);
      this.bomb.setPosition(h.x, h.y - 44);
      this.fuse.setText((left / 1000).toFixed(1));
      // oxirgi soniyalarda bomba tebranadi
      this.bomb.setAngle(left < 3000 ? Math.sin(time / 40) * 12 : 0);
      if (live && left <= 0) this.explode();
    }
  }

  private end() {
    if (this.ended) return;
    this.rs.forEach((r) => (r.p.frozen = true));
    this.bomb.setVisible(false);
    const order = [...this.rs].sort((a, b) => {
      if (a.out !== b.out) return a.out ? 1 : -1;
      return b.outRound - a.outRound || a.holdMs - b.holdMs;
    });
    this.finish(order.map((r) => ({ def: r.seat.def, human: r.seat.human, detail: r.out ? `{clock}${r.outRound}` : "{heart}" })));
  }
}
