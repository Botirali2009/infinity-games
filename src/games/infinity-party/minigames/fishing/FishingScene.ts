import * as Phaser from "phaser";
import { botSkill } from "../../core/match";
import type { RichLabel } from "../../core/icons";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { floatText, hudText, puff, seatName, setClock, timerBox } from "../../core/tdkit";

/**
 * FISHING (yon ko'rinish, 4 kishigacha): ko'prikda turib qarmoq tashlaysiz.
 * Harakat tugmasi — qarmoqni tashlash, yana bossangiz — tortib olish. Telefonda joystik pastga/yuqoriga.
 * Ilgakka birinchi tekkan baliq ilinadi. Ko'k 1, pushti 2, to'q sariq 2, yashil 3, oltin 6, eski etik -2.
 * 60 soniya, eng ko'p ochko yutadi.
 */

const ROUND_MS = 60_000;
const WATER_Y = 262;
const BOTTOM = 690;
const DOCK_Y = 228;
const DROP_SPEED = 330;
const REEL_SPEED = 420;
const RODS_X = [215, 495, 785, 1065];

type FishKind = "blue" | "pink" | "orange" | "green" | "gold" | "boot";
const FISH: Record<FishKind, { key: string; w: number; pts: number; speed: [number, number]; depth: [number, number]; weight: number }> = {
  blue: { key: "fishing-fish_blue", w: 56, pts: 1, speed: [70, 110], depth: [300, 480], weight: 30 },
  pink: { key: "fishing-fish_pink", w: 42, pts: 2, speed: [150, 210], depth: [300, 560], weight: 14 },
  orange: { key: "fishing-fish_orange", w: 70, pts: 2, speed: [80, 130], depth: [380, 600], weight: 22 },
  green: { key: "fishing-fish_green", w: 92, pts: 3, speed: [60, 95], depth: [480, 660], weight: 14 },
  gold: { key: "fishing-fish_gold", w: 90, pts: 6, speed: [170, 230], depth: [520, 670], weight: 5 },
  boot: { key: "fishing-boot", w: 58, pts: -2, speed: [30, 50], depth: [560, 670], weight: 9 },
};

interface Fish {
  kind: FishKind;
  img: Phaser.GameObjects.Image;
  vx: number;
  baseY: number;
  phase: number;
  hooked: Angler | null;
}

interface Angler {
  seat: Seat;
  x: number;
  state: "idle" | "down" | "up";
  hookY: number;
  fish: Fish | null;
  score: number;
  catches: number;
  stunUntil: number;
  prevAct: boolean;
  line: Phaser.GameObjects.Graphics;
  hook: Phaser.GameObjects.Graphics;
  body: Phaser.GameObjects.Image;
  rod: Phaser.GameObjects.Image;
  hud: RichLabel;
  bot?: { skill: number; next: number; target: number };
}

export class FishingScene extends MatchScene {
  private as: Angler[] = [];
  private fish: Fish[] = [];
  private timer!: Phaser.GameObjects.Text;

  constructor() {
    super("Fishing");
  }

  create() {
    this.as = [];
    this.fish = [];
    this.drawScene();

    this.seats(4).forEach((seat) => {
      const x = RODS_X[seat.index];
      const body = this.add.image(x - 26, DOCK_Y + 4, `lobby-${seat.def.id}`).setOrigin(0.5, 1).setDepth(12);
      body.setScale(78 / body.height);
      const rod = this.add.image(x - 10, DOCK_Y - 30, "fishing-rod").setOrigin(0.15, 0.85).setDepth(13);
      rod.setScale(92 / rod.width);
      this.add.text(x - 26, DOCK_Y - 92, seatName(seat), { fontFamily: "system-ui, sans-serif", fontSize: "13px", fontStyle: "900", color: seat.def.color, stroke: "#000000", strokeThickness: 4 }).setOrigin(0.5).setDepth(14);
      const a: Angler = {
        seat, x: x + 52, state: "idle", hookY: WATER_Y - 30, fish: null, score: 0, catches: 0, stunUntil: 0, prevAct: false,
        line: this.add.graphics().setDepth(11), hook: this.add.graphics().setDepth(16), body, rod, hud: hudText(this, seat.index),
      };
      if (!seat.human) a.bot = { skill: botSkill(this.cfg, seat.index), next: 0, target: 0 };
      this.as.push(a);
      this.refresh(a);
    });
    for (let i = 0; i < 12; i++) this.spawnFish(true);

    this.timer = timerBox(this, "1:00");
    this.setupMatch({ x: 735, y: 34 });
  }

  private drawScene() {
    // osmon
    const g = this.add.graphics().setDepth(-30);
    g.fillGradientStyle(0x6ec6ff, 0x6ec6ff, 0xbfe8ff, 0xbfe8ff, 1).fillRect(0, 0, 1280, WATER_Y);
    // ko'l paneli: suv chizig'i bilan mos qilib
    const lake = this.add.image(640, WATER_Y, "fishing-lake").setDepth(-25);
    const sc = 1280 / lake.width;
    lake.setScale(sc).setOrigin(0.5, 0.37); // rasmda suv chizig'i balandlikning ~37% ida
    // pastki chuqur suv: ko'l rasmining pastki rangidan boshlanadi, chok ko'rinmasin
    const lakeBottom = WATER_Y + lake.height * sc * 0.63;
    const deep = this.add.graphics().setDepth(-26);
    deep.fillGradientStyle(0x0f707c, 0x0f707c, 0x0a2f55, 0x0a2f55, 1).fillRect(0, lakeBottom - 4, 1280, 720 - lakeBottom + 4);
    this.add.graphics().setDepth(-24).fillGradientStyle(0x0f707c, 0x0f707c, 0x0f707c, 0x0f707c, 0, 0, 1, 1).fillRect(0, lakeBottom - 50, 1280, 52);
    // qum tubi
    this.add.graphics().setDepth(-5).fillStyle(0xc9a86a, 0.9).fillEllipse(640, 735, 1600, 120);
    // ko'prik: taxta yo'lak va chetlarda rasm
    const plank = this.add.graphics().setDepth(10);
    plank.fillStyle(0x8a5a2b).fillRect(0, DOCK_Y, 1280, 20).fillStyle(0x6b4220).fillRect(0, DOCK_Y + 20, 1280, 8);
    for (let x = 20; x < 1280; x += 140) plank.fillStyle(0x5a3618).fillRect(x, DOCK_Y + 28, 14, 46);
    const dl = this.add.image(-30, DOCK_Y + 70, "fishing-dock").setOrigin(0, 1).setDepth(9);
    dl.setScale(170 / dl.width);
    const dr = this.add.image(1310, DOCK_Y + 70, "fishing-dock").setOrigin(1, 1).setDepth(9).setFlipX(true);
    dr.setScale(170 / dr.width);
    // pufakchalar
    for (let i = 0; i < 6; i++) {
      const b = this.add.image(Phaser.Math.Between(40, 1240), Phaser.Math.Between(420, 700), "fishing-bubbles").setDepth(-4).setAlpha(0.55);
      b.setScale(24 / b.width);
      this.tweens.add({ targets: b, y: WATER_Y + 40, alpha: 0, duration: Phaser.Math.Between(4000, 7000), repeat: -1, delay: i * 700, onRepeat: () => b.setPosition(Phaser.Math.Between(40, 1240), 700).setAlpha(0.55) });
    }
  }

  protected onGo() {}

  private refresh(a: Angler) {
    a.hud.setText(`${seatName(a.seat)}  {medal}${a.score}`).setColor(a.seat.def.color);
  }

  private pickKind(): FishKind {
    const total = Object.values(FISH).reduce((s, f) => s + f.weight, 0);
    let r = Math.random() * total;
    for (const [k, f] of Object.entries(FISH) as [FishKind, (typeof FISH)[FishKind]][]) {
      r -= f.weight;
      if (r <= 0) return k;
    }
    return "blue";
  }

  private spawnFish(anywhere = false) {
    const kind = this.pickKind();
    const f = FISH[kind];
    const dir = Math.random() < 0.5 ? 1 : -1;
    const y = Phaser.Math.Between(f.depth[0], f.depth[1]);
    const x = anywhere ? Phaser.Math.Between(60, 1220) : dir > 0 ? -60 : 1340;
    const img = this.add.image(x, y, f.key).setDepth(kind === "boot" ? 3 : 4);
    img.setScale(f.w / img.width).setFlipX(dir < 0);
    this.fish.push({ kind, img, vx: dir * Phaser.Math.Between(f.speed[0], f.speed[1]) * (kind === "boot" ? 0.5 : 1), baseY: y, phase: Math.random() * 6, hooked: null });
  }

  private act(a: Angler, time: number) {
    if (time < a.stunUntil) return;
    if (a.state === "idle") a.state = "down";
    else if (a.state === "down") a.state = "up";
  }

  private land(a: Angler, time: number) {
    const f = a.fish;
    a.state = "idle";
    a.hookY = WATER_Y - 30;
    if (!f) return;
    const pts = FISH[f.kind].pts;
    a.score = Math.max(0, a.score + pts);
    if (pts > 0) a.catches++;
    floatText(this, a.x, DOCK_Y - 40, pts > 0 ? `+${pts}` : `${pts}`, pts > 0 ? "#ffd54a" : "#ff6b6b");
    if (f.kind === "gold") puff(this, a.x, DOCK_Y - 20, "a-sparkle", 110);
    if (f.kind === "boot") a.stunUntil = time + 1200;
    // baliq yuqoriga uchib, yo'qoladi
    this.tweens.add({ targets: f.img, y: DOCK_Y - 70, x: a.x - 40, alpha: 0, scale: f.img.scale * 0.7, duration: 380, onComplete: () => f.img.destroy() });
    this.fish = this.fish.filter((x) => x !== f);
    a.fish = null;
    this.refresh(a);
  }

  /** bot: suzib kelayotgan foydali baliq ilgak chizig'iga yetadigan paytda tashlaydi */
  private think(a: Angler, time: number) {
    const bot = a.bot!;
    if (time < bot.next) return;
    bot.next = time + 120;
    if (a.state === "idle") {
      // ilgak chiziqda tushganda baliq bilan uchrashadimi
      const best = this.fish
        .filter((f) => !f.hooked && f.kind !== "boot")
        .map((f) => {
          const tHook = (f.baseY - (WATER_Y - 30)) / DROP_SPEED;
          const fx = f.img.x + f.vx * tHook;
          return { f, miss: Math.abs(fx - a.x), val: FISH[f.kind].pts };
        })
        .filter((c) => c.miss < 40 + (1 - bot.skill) * 30)
        .sort((x, y) => y.val - x.val)[0];
      if (best && Math.random() < 0.35 + bot.skill * 0.6) {
        bot.target = best.f.baseY + Phaser.Math.Between(-20, 20) * (1 - bot.skill);
        this.act(a, time);
      } else if (Math.random() < 0.012) {
        bot.target = Phaser.Math.Between(320, 660);
        this.act(a, time);
      }
    } else if (a.state === "down" && a.hookY >= bot.target + 30) this.act(a, time);
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;

    for (const f of this.fish) {
      if (f.hooked) continue;
      f.img.x += f.vx * dt;
      f.img.y = f.baseY + Math.sin(time / 500 + f.phase) * 8;
    }
    this.fish = this.fish.filter((f) => {
      if (f.hooked || (f.img.x > -90 && f.img.x < 1370)) return true;
      f.img.destroy();
      return false;
    });
    while (this.fish.length < 12) this.spawnFish();

    for (const a of this.as) {
      if (live) {
        if (a.seat.human) {
          const v = this.input2.vec(a.seat.human);
          const pressed = v.action && !a.prevAct;
          a.prevAct = v.action;
          if (pressed) this.act(a, time);
          // telefon/klaviatura: pastga — tashlash, yuqoriga — tortish
          if (v.y > 0.6 && a.state === "idle") this.act(a, time);
          if (v.y < -0.6 && a.state === "down") this.act(a, time);
        } else this.think(a, time);
      }
      if (a.state === "down") {
        a.hookY += DROP_SPEED * dt;
        if (a.hookY >= BOTTOM) a.state = "up";
        // ilinish
        if (!a.fish && a.hookY > WATER_Y) {
          for (const f of this.fish) {
            if (f.hooked) continue;
            if (Math.abs(f.img.x - a.x) < FISH[f.kind].w * 0.45 && Math.abs(f.img.y - a.hookY) < 26) {
              f.hooked = a;
              a.fish = f;
              a.state = "up";
              break;
            }
          }
        }
      } else if (a.state === "up") {
        a.hookY -= REEL_SPEED * (a.fish?.kind === "green" || a.fish?.kind === "gold" ? 0.8 : 1) * dt;
        if (a.hookY <= WATER_Y - 30) this.land(a, time);
      }
      if (a.fish) a.fish.img.setPosition(a.x, a.hookY + 14).setRotation(a.fish.kind === "boot" ? 0.4 : -1.2 * Math.sign(a.fish.vx || 1));
      // chizish: qarmoq uchi → ilgak
      const tipX = a.rod.x + Math.cos(a.rod.rotation - 0.6) * 88, tipY = a.rod.y - 60;
      a.line.clear().lineStyle(2, 0xffffff, 0.85).lineBetween(tipX, tipY, a.x, a.hookY);
      a.hook.clear();
      a.hook.fillStyle(0xf04452).fillCircle(a.x, Math.min(a.hookY, WATER_Y - 4) - 8, 6).fillStyle(0xffffff).fillCircle(a.x, Math.min(a.hookY, WATER_Y - 4) - 12, 3);
      a.hook.lineStyle(3, 0xcfd8e3).beginPath().arc(a.x - 5, a.hookY, 6, 0, Math.PI, false).strokePath();
      a.rod.setRotation(a.state === "up" ? -0.25 : a.state === "down" ? 0.1 : 0);
      a.body.setAlpha(time < a.stunUntil && Math.floor(time / 100) % 2 ? 0.5 : 1);
    }
    if (!live) return;
    const left = ROUND_MS - this.elapsed();
    setClock(this.timer, left);
    if (left <= 0) this.end();
  }

  private end() {
    if (this.ended) return;
    const order = [...this.as].sort((a, b) => b.score - a.score || b.catches - a.catches);
    this.finish(order.map((a) => ({ def: a.seat.def, human: a.seat.human, detail: `{medal}${a.score}  {fish}${a.catches}` })));
  }
}
