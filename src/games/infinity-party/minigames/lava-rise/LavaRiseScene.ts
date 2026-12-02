import * as Phaser from "phaser";
import { botSkill } from "../../core/match";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { Runner, type InputState } from "../../core/Runner";
import { FONT } from "../../ui/button";

/**
 * LAVA RISE (yon ko'rinish): pastdan lava ko'tariladi, platformalar bo'ylab yuqoriga chiq.
 * Platformalarga pastdan sakrab o'tsa bo'ladi. Lavaga tekkan chiqadi.
 * Cho'qqiga yetganlar marra tartibida, qolganlar balandligi bo'yicha. Oxirgi qolgan ham yutadi.
 */

const WORLD_H = 3400;
const FLOOR = WORLD_H - 40;
const TOP_Y = 170;
const ROW = 112;

interface Plat {
  x: number;
  y: number;
  w: number;
}

interface Climber {
  seat: Seat;
  r: Runner;
  out: boolean;
  outAt: number;
  finishedAt: number | null;
  best: number;
  bot?: { skill: number; target: Plat | null; next: number; jumpUntil: number };
}

export class LavaRiseScene extends MatchScene {
  private plats: Plat[] = [];
  private cs: Climber[] = [];
  private lavaY = FLOOR + 120;
  private lavaG!: Phaser.GameObjects.Graphics;
  private camY = FLOOR - 360;
  private places = 0;
  private info!: Phaser.GameObjects.Text;

  constructor() {
    super("LavaRise", 1800);
  }

  create() {
    this.cs = [];
    this.plats = [];
    this.lavaY = FLOOR + 140;
    this.places = 0;
    this.physics.world.setBounds(0, -400, 1280, WORLD_H + 400);
    this.cameras.main.setBounds(0, 0, 1280, WORLD_H);

    // fon: ekranga qotgan osmon va sekin suriladigan bulutlar
    const sky = this.add.image(640, 360, "bg").setScrollFactor(0).setDepth(-30);
    sky.setScale(Math.max(1280 / sky.width, 720 / sky.height));
    this.add.rectangle(0, 0, 1280, 720, 0x1a0b2a, 0.35).setOrigin(0).setScrollFactor(0).setDepth(-29);
    const clouds = this.add.graphics().setScrollFactor(0, 0.25).setDepth(-25);
    clouds.fillStyle(0xffffff, 0.5);
    for (let i = 0; i < 40; i++) {
      const x = (i * 337) % 1280, y = i * 90;
      clouds.fillCircle(x, y, 26).fillCircle(x + 30, y - 10, 32).fillCircle(x + 62, y, 24);
    }

    const solids = this.physics.add.staticGroup();
    const addPlat = (x: number, y: number, w: number, key: string) => {
      this.plats.push({ x, y, w });
      this.add.image(x + w / 2, y - 4, key).setOrigin(0.5, 0).setDisplaySize(w + 10, 34).setDepth(2);
      const r = this.add.rectangle(x + w / 2, y + 8, w, 16).setVisible(false);
      solids.add(r);
      const b = r.body as Phaser.Physics.Arcade.StaticBody;
      b.checkCollision.down = false;
      b.checkCollision.left = false;
      b.checkCollision.right = false;
    };
    // pastki yer
    this.add.tileSprite(0, FLOOR - 6, 1280, 89, "a-ground_m").setOrigin(0).setDepth(2);
    solids.add(this.add.rectangle(640, FLOOR + 60, 1400, 120).setVisible(false));
    // yon devorlar: ekrandan chiqib ketmaslik uchun
    solids.add(this.add.rectangle(-20, WORLD_H / 2, 40, WORLD_H + 800).setVisible(false));
    solids.add(this.add.rectangle(1300, WORLD_H / 2, 40, WORLD_H + 800).setVisible(false));
    // platformalar: har qatorda bitta "asosiy" (yetib bo'ladigan) va 0-2 qo'shimcha
    let mainX = 560;
    let row = 0;
    for (let y = FLOOR - ROW; y > TOP_Y; y -= ROW, row++) {
      mainX = Phaser.Math.Clamp(mainX + Phaser.Math.Between(-260, 260), 40, 1280 - 260);
      const w = Phaser.Math.Between(170, 240);
      addPlat(mainX, y, w, row % 2 ? "a-metal" : "a-plank");
      const extras = Phaser.Math.Between(0, 2);
      for (let k = 0; k < extras; k++) {
        const ex = Phaser.Math.Between(40, 1280 - 220);
        if (Math.abs(ex - mainX) < 280) continue;
        addPlat(ex, y + Phaser.Math.Between(-20, 20), Phaser.Math.Between(140, 200), k % 2 ? "a-plank" : "a-metal");
      }
    }
    // cho'qqi
    addPlat(340, TOP_Y - 20, 600, "a-plank");
    const flag = this.add.image(640, TOP_Y - 24, "a-finish").setOrigin(0.5, 1).setDepth(1);
    flag.setScale(1.6);

    this.lavaG = this.add.graphics().setDepth(30);

    this.seats(4).forEach((seat, i) => {
      const tag = seat.human ? `P${seat.human}` : seat.def.name;
      const r = new Runner(this, seat.def, 420 + i * 140, FLOOR - 41, tag);
      this.physics.add.collider(r.zone, solids);
      const c: Climber = { seat, r, out: false, outAt: 0, finishedAt: null, best: FLOOR };
      if (!seat.human) c.bot = { skill: botSkill(this.cfg, seat.index), target: null, next: 0, jumpUntil: 0 };
      this.cs.push(c);
    });
    for (let i = 0; i < this.cs.length; i++) for (let j = i + 1; j < this.cs.length; j++) this.physics.add.collider(this.cs[i].r.zone, this.cs[j].r.zone);

    this.cameras.main.scrollY = FLOOR - 560;
    this.add.rectangle(640, 34, 300, 44, 0x1a1033, 0.9).setStrokeStyle(3, 0x9b5cff).setDepth(100).setScrollFactor(0);
    this.info = this.add.text(640, 34, "", { fontFamily: FONT, fontSize: "20px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101).setScrollFactor(0);
    this.setupMatch({ x: 830, y: 34 });
  }

  protected onGo() {
    this.cs.forEach((c) => (c.r.frozen = false));
  }

  private botInput(c: Climber, time: number): InputState {
    const bot = c.bot!;
    const b = c.r.body;
    const feet = b.bottom;
    if (time > bot.next || !bot.target || bot.target.y >= feet - 4) {
      bot.next = time + 400;
      // yuqoridagi yetib bo'ladigan platforma: eng yaqini
      let best: Plat | null = null, bd = Infinity;
      for (const p of this.plats) {
        const rise = feet - p.y;
        if (rise < 40 || rise > 175) continue;
        const cx = Phaser.Math.Clamp(b.center.x, p.x + 20, p.x + p.w - 20);
        const d = Math.abs(cx - b.center.x) + rise * 0.3;
        if (d < bd) {
          bd = d;
          best = p;
        }
      }
      bot.target = best;
    }
    const t = bot.target;
    if (!t) return { left: false, right: false, jump: false };
    const tx = Phaser.Math.Clamp(b.center.x, t.x + 30, t.x + t.w - 30);
    const dx = tx - b.center.x;
    const under = b.center.x > t.x + 10 && b.center.x < t.x + t.w - 10;
    if (c.r.grounded && (under || Math.abs(dx) < 70) && Math.random() < 0.3 + bot.skill * 0.7) bot.jumpUntil = time + 260;
    return { left: dx < -12, right: dx > 12, jump: time < bot.jumpUntil };
  }

  private drawLava(time: number) {
    const g = this.lavaG;
    g.clear();
    const top = this.lavaY;
    g.fillStyle(0xff5a1f, 0.25).fillRect(0, top - 40, 1280, 40);
    g.fillStyle(0xd7261e).fillRect(0, top + 18, 1280, WORLD_H + 400 - top);
    g.fillStyle(0xff7a1a);
    g.beginPath();
    g.moveTo(0, top + 30);
    for (let x = 0; x <= 1280; x += 32) g.lineTo(x, top + Math.sin(x / 70 + time / 300) * 8);
    g.lineTo(1280, top + 30);
    g.closePath();
    g.fillPath();
    g.fillStyle(0xffc23a, 0.9);
    for (let i = 0; i < 14; i++) {
      const x = (i * 97 + time / 9) % 1280;
      g.fillCircle(x, top + 24 + Math.sin(i + time / 200) * 6, 5 + (i % 3) * 2);
    }
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;
    const idle = { left: false, right: false, jump: false };
    for (const c of this.cs) {
      if (c.out) continue;
      const inp = !live || c.finishedAt !== null ? idle : c.seat.human ? this.input2.read(c.seat.human) : this.botInput(c, time);
      c.r.update(time, dt, inp);
      c.best = Math.min(c.best, c.r.body.bottom);
      if (!live) continue;
      if (c.finishedAt === null && c.r.body.bottom <= TOP_Y - 10 && c.r.grounded) {
        c.finishedAt = this.elapsed();
        this.places++;
        c.r.celebrate(true);
      }
      if (c.r.body.bottom > this.lavaY + 6) {
        c.out = true;
        c.outAt = time;
        c.r.frozen = true;
        c.r.body.enable = false;
        const fx = this.add.image(c.r.body.center.x, this.lavaY, "a-hit").setDepth(40).setScale(0.3);
        this.tweens.add({ targets: fx, scale: 0.7, alpha: 0, duration: 400, onComplete: () => fx.destroy() });
        this.tweens.add({ targets: [c.r.rig, c.r.label], alpha: 0, duration: 400 });
      }
    }
    if (live) {
      const t = this.elapsed() / 1000;
      // boshida 3 soniya kutadi, keyin tezlashib ko'tariladi
      if (t > 3) this.lavaY -= (34 + t * 0.9) * dt;
      const stillIn = this.cs.filter((c) => !c.out && c.finishedAt === null);
      const humansIn = stillIn.filter((c) => c.seat.human);
      if (stillIn.length === 0 || humansIn.length === 0) this.end();
      else if (this.cs.filter((c) => !c.out).length === 1 && this.places === 0) this.end();
    }
    // kamera: eng baland odam (yoki hammasidan balandi)
    const followers = this.cs.filter((c) => !c.out && c.seat.human);
    const pool = followers.length ? followers : this.cs.filter((c) => !c.out);
    if (pool.length) {
      const y = Math.min(...pool.map((c) => c.r.body.center.y));
      const target = Phaser.Math.Clamp(y - 420, 0, WORLD_H - 720);
      this.camY += (target - this.camY) * Math.min(1, dt * 4);
      this.cameras.main.scrollY = Math.min(this.camY, this.lavaY - 560);
    }
    this.drawLava(time);
    const leader = [...this.cs].filter((c) => c.seat.human).sort((a, b) => a.best - b.best)[0] ?? this.cs[0];
    const m = Math.max(0, Math.round((FLOOR - leader.best) / 30));
    this.info.setText(`${Math.round(this.elapsed() / 1000)} s  ·  ${m} m`);
  }

  private end() {
    if (this.ended) return;
    const order = [...this.cs].sort((a, b) => {
      if (a.finishedAt !== null || b.finishedAt !== null) return (a.finishedAt ?? Infinity) - (b.finishedAt ?? Infinity);
      if (a.out !== b.out) return a.out ? 1 : -1;
      return a.best - b.best;
    });
    order.forEach((c, i) => c.r.celebrate(i === 0));
    this.finish(order.map((c) => ({ def: c.seat.def, human: c.seat.human, detail: c.finishedAt !== null ? `cho'qqi · ${(c.finishedAt / 1000).toFixed(1)} s` : `${Math.round((FLOOR - c.best) / 30)} m` })));
  }
}
