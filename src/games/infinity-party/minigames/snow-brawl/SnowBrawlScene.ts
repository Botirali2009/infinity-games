import * as Phaser from "phaser";
import { humanTag } from "../../core/names";
import { botSkill } from "../../core/match";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { TopDownPlayer } from "../../core/TopDownPlayer";
import { FONT } from "../../ui/button";

/**
 * SNOW BRAWL (tepadan): qorbo'ron. Qarab turgan tomoningga qor to'pi otasan, qutilar ortiga yashirinasan.
 * Otish: P1 Space · P2 Enter · P3 U · P4 Num0; telefonda joystik ushlab turilganda o'zi otadi.
 * Har bir tegish +1 ball. 60 soniyada eng ko'p tekkizgan yutadi.
 */

const ROUND_MS = 60_000;
const AREA = { x0: 50, y0: 84, x1: 1230, y1: 690 };
const BALL_SPEED = 540;
const COOLDOWN = 650;
// qopqon qutilar (simmetrik)
const COVERS: [number, number, number, number][] = [
  [360, 220, 70, 70], [850, 220, 70, 70], [360, 520, 70, 70], [850, 520, 70, 70],
  [605, 330, 70, 70], [605, 410, 70, 70], [200, 380, 60, 60], [1020, 380, 60, 60],
];

interface Thrower {
  seat: Seat;
  p: TopDownPlayer;
  hits: number;
  nextThrow: number;
  invuln: number;
  chip: Phaser.GameObjects.Text;
  bot?: { next: number; plan: { x: number; y: number }; skill: number; strafe: number };
}

interface Ball {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  owner: Thrower;
  die: number;
}

export class SnowBrawlScene extends MatchScene {
  private ts: Thrower[] = [];
  private balls: Ball[] = [];
  private timer!: Phaser.GameObjects.Text;

  constructor() {
    super("SnowBrawl");
  }

  create() {
    this.ts = [];
    this.balls = [];
    this.physics.world.setBounds(AREA.x0, AREA.y0, AREA.x1 - AREA.x0, AREA.y1 - AREA.y0);
    if (!this.textures.exists("snowball")) {
      const g = this.make.graphics({}, false);
      g.fillStyle(0xbcd8f0).fillCircle(11, 12, 10);
      g.fillStyle(0xffffff).fillCircle(10, 10, 9);
      g.fillStyle(0xffffff, 0.9).fillCircle(7, 7, 3);
      g.generateTexture("snowball", 22, 22);
      g.destroy();
    }
    this.add.tileSprite(0, 0, 1280, 720, "td-tile-sand").setOrigin(0).setTileScale(0.45).setTint(0xe6f3ff).setDepth(-20);
    this.add.rectangle(0, 0, 1280, 720, 0xffffff, 0.35).setOrigin(0).setDepth(-19);
    const border = this.add.graphics().setDepth(-15);
    border.lineStyle(10, 0x9fc4e6, 0.9).strokeRoundedRect(AREA.x0 - 6, AREA.y0 - 6, AREA.x1 - AREA.x0 + 12, AREA.y1 - AREA.y0 + 12, 20);

    const walls = this.physics.add.staticGroup();
    for (const [x, y, w, h] of COVERS) {
      this.add.image(x, y, "td-tank-crate").setDisplaySize(w, h).setDepth(8).setTint(0xeaf4ff);
      // qor qopqog'i
      this.add.ellipse(x, y - h / 2 + 6, w + 8, 20, 0xffffff, 0.95).setDepth(9);
      walls.add(this.add.rectangle(x, y, w, h).setVisible(false));
    }

    const starts = [
      { x: 160, y: 600 },
      { x: 1120, y: 600 },
      { x: 160, y: 170 },
      { x: 1120, y: 170 },
    ];
    this.seats(4).forEach((seat) => {
      const s = starts[seat.index];
      const tag = seat.human ? humanTag(seat.human) : seat.def.name;
      const p = new TopDownPlayer(this, seat.def, s.x, s.y, tag, 52);
      p.speed = 235;
      p.facing = Math.atan2(372 - s.y, 640 - s.x);
      this.physics.add.collider(p.zone, walls);
      const key = this.sys.game.device.input.touch ? "avto" : ["Space", "Enter", "U", "Num 0"][seat.human - 1];
      const cx = [180, 1100, 400, 880][seat.index];
      const chip = this.add.text(cx, 40, "", { fontFamily: FONT, fontSize: "15px", fontStyle: "900", color: "#ffffff", backgroundColor: seat.def.color, padding: { x: 10, y: 4 } }).setOrigin(0.5).setDepth(100);
      if (seat.human) this.add.text(cx, 64, `otish: ${key}`, { fontFamily: FONT, fontSize: "11px", fontStyle: "900", color: "#1a1033" }).setOrigin(0.5).setDepth(100);
      const t: Thrower = { seat, p, hits: 0, nextThrow: 0, invuln: 0, chip };
      if (!seat.human) t.bot = { next: 0, plan: { x: 0, y: 0 }, skill: botSkill(this.cfg, seat.index), strafe: Math.random() < 0.5 ? 1 : -1 };
      this.ts.push(t);
    });
    for (let i = 0; i < this.ts.length; i++) for (let j = i + 1; j < this.ts.length; j++) this.physics.add.collider(this.ts[i].p.zone, this.ts[j].p.zone);

    this.add.rectangle(640, 40, 120, 42, 0x1a1033, 0.9).setStrokeStyle(3, 0x9b5cff).setDepth(100);
    this.timer = this.add.text(640, 40, "1:00", { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
    this.setupMatch({ x: 720, y: 40 });
  }

  protected onGo() {
    this.ts.forEach((t) => (t.p.frozen = false));
  }

  private blocked(x: number, y: number) {
    return COVERS.some(([cx, cy, w, h]) => Math.abs(x - cx) < w / 2 && Math.abs(y - cy) < h / 2);
  }

  private clear(ax: number, ay: number, bx: number, by: number) {
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 14);
    for (let i = 1; i < n; i++) if (this.blocked(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n)) return false;
    return true;
  }

  private throwBall(t: Thrower, time: number, angle?: number) {
    if (time < t.nextThrow || time < t.p.stunUntil) return;
    t.nextThrow = time + COOLDOWN;
    const a = angle ?? t.p.facing;
    t.p.facing = a;
    const x = t.p.x + Math.cos(a) * 34, y = t.p.y + Math.sin(a) * 34;
    const img = this.add.image(x, y, "snowball").setDepth(30);
    this.balls.push({ img, x, y, vx: Math.cos(a) * BALL_SPEED, vy: Math.sin(a) * BALL_SPEED, owner: t, die: time + 1100 });
  }

  private puff(x: number, y: number, s = 0.35) {
    const d = this.add.image(x, y, "a-dust").setDepth(40).setScale(s * 0.5).setTint(0xffffff);
    this.tweens.add({ targets: d, scale: s, alpha: 0, duration: 320, onComplete: () => d.destroy() });
  }

  private think(t: Thrower, time: number): { x: number; y: number; aim?: number } {
    const bot = t.bot!;
    const me = t.p;
    // kelayotgan to'pdan qochish
    for (const b of this.balls) {
      if (b.owner === t) continue;
      const dx = me.x - b.x, dy = me.y - b.y;
      const d = Math.hypot(dx, dy);
      const toward = (b.vx * dx + b.vy * dy) / (BALL_SPEED * (d || 1));
      if (d < 170 && toward > 0.85 && Math.random() < bot.skill) {
        const px = -b.vy / BALL_SPEED, py = b.vx / BALL_SPEED;
        const side = px * dx + py * dy > 0 ? 1 : -1;
        return { x: px * side, y: py * side };
      }
    }
    if (time >= bot.next) {
      bot.next = time + 300 + Math.random() * 300;
      if (Math.random() < 0.2) bot.strafe *= -1;
    }
    const foes = this.ts.filter((o) => o !== t && time > o.invuln);
    const prey = foes.sort((a, b) => Math.hypot(a.p.x - me.x, a.p.y - me.y) - Math.hypot(b.p.x - me.x, b.p.y - me.y))[0];
    if (!prey) return { x: 0, y: 0 };
    const dx = prey.p.x - me.x, dy = prey.p.y - me.y;
    const d = Math.hypot(dx, dy) || 1;
    const visible = this.clear(me.x, me.y, prey.p.x, prey.p.y);
    // masofani ushlash: yaqin bo'lsa uzoqlashadi, uzoq bo'lsa yaqinlashadi, yonlama yuradi
    const want = visible ? 260 : 120;
    const radial = d > want + 40 ? 1 : d < want - 60 ? -1 : 0;
    let mx = (dx / d) * radial + (-dy / d) * bot.strafe * 0.7;
    let my = (dy / d) * radial + (dx / d) * bot.strafe * 0.7;
    const len = Math.hypot(mx, my) || 1;
    mx /= len;
    my /= len;
    let aim: number | undefined;
    if (visible && d < 520 && Math.random() < 0.15 + bot.skill * 0.4) {
      // oldindan mo'ljal: raqib harakatini hisobga oladi (mahoratga qarab)
      const lead = (d / BALL_SPEED) * bot.skill;
      aim = Math.atan2(dy + prey.p.body.velocity.y * lead, dx + prey.p.body.velocity.x * lead) + (Math.random() - 0.5) * (1 - bot.skill) * 0.5;
    }
    return { x: mx, y: my, aim };
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;
    for (const t of this.ts) {
      let dir = { x: 0, y: 0 };
      if (live) {
        if (t.seat.human) {
          const v = this.input2.vec(t.seat.human);
          dir = v;
          if (v.action || (v.touch && (v.x !== 0 || v.y !== 0) && time > t.nextThrow + 300)) this.throwBall(t, time);
        } else {
          const b = this.think(t, time);
          dir = b;
          if (b.aim !== undefined) this.throwBall(t, time, b.aim);
        }
      }
      t.p.update(time, dt, dir);
      if (time < t.invuln) t.p.rig.setAlpha(Math.floor(time / 90) % 2 ? 0.5 : 1);
    }
    for (const b of [...this.balls]) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.img.setPosition(b.x, b.y);
      let gone = time > b.die || b.x < AREA.x0 || b.x > AREA.x1 || b.y < AREA.y0 || b.y > AREA.y1 || this.blocked(b.x, b.y);
      if (!gone && live) {
        for (const t of this.ts) {
          if (t === b.owner || time < t.invuln) continue;
          if (Math.hypot(t.p.x - b.x, t.p.y - b.y) < 30) {
            b.owner.hits++;
            t.invuln = time + 800;
            t.p.stun(time, 450, b.x - b.vx * 0.05, b.y - b.vy * 0.05, 320);
            this.puff(b.x, b.y, 0.5);
            const txt = this.add.text(b.owner.p.x, b.owner.p.y - 40, "+1", { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: "#ffffff", stroke: b.owner.seat.def.color, strokeThickness: 6 }).setOrigin(0.5).setDepth(80);
            this.tweens.add({ targets: txt, y: txt.y - 40, alpha: 0, duration: 700, onComplete: () => txt.destroy() });
            gone = true;
            break;
          }
        }
      }
      if (gone) {
        if (time <= b.die) this.puff(b.x, b.y);
        b.img.destroy();
        this.balls = this.balls.filter((x) => x !== b);
      }
    }
    this.ts.forEach((t) => t.chip.setText(`${t.seat.human ? humanTag(t.seat.human) : t.seat.def.name} ${t.hits}`));
    if (!live) return;
    const left = Math.max(0, ROUND_MS - this.elapsed());
    const s = Math.ceil(left / 1000);
    this.timer.setText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`).setColor(s <= 10 ? "#ff6b6b" : "#ffffff");
    if (left <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    this.ts.forEach((t) => (t.p.frozen = true));
    const order = [...this.ts].sort((a, b) => b.hits - a.hits);
    this.finish(order.map((t) => ({ def: t.seat.def, human: t.seat.human, detail: `{hit}${t.hits}` })));
  }
}
