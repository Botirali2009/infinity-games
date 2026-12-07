import { vehicleSkin } from "../../core/cosmetics";
import * as Phaser from "phaser";
import { humanTag } from "../../core/names";
import { botSkill } from "../../core/match";
import { MatchScene, type Seat } from "../../core/MatchScene";
import { FONT } from "../../ui/button";

/**
 * MICRO RALLY (tepadan): 3 davralik kart poygasi. Joystik yo'nalishi — kart burilib, o'sha tomonga yuradi.
 * Yo'ldan chiqsang (o't) sekinlashasan. Tezlatkich yo'lagi, moy dog'i (aylantirib yuboradi).
 */

const T = 128;
const OX = 128;
const OY = 40;
const LAPS = 3;
const ROUND_MS = 150_000;
const COLOR_OF: Record<string, string> = { bolt: "blue", ray: "red", blaze: "yellow", mint: "green" };

// soat yo'nalishi bo'yicha yo'l kataklari (8x5 grid)
const PATH: [number, number][] = [
  [2, 4], [1, 4], [0, 4], [0, 3], [0, 2], [0, 1], [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0],
  [7, 1], [7, 2], [6, 2], [5, 2], [5, 3], [5, 4], [4, 4], [3, 4],
];
const N = PATH.length;
const BOOSTS = [[4, 0], [0, 2]];
const OILS = [[7, 1], [5, 3]];

const center = (i: number) => ({ x: OX + PATH[i][0] * T + T / 2, y: OY + PATH[i][1] * T + T / 2 });

interface Kart {
  seat: Seat;
  zone: Phaser.GameObjects.Zone;
  body: Phaser.Physics.Arcade.Body;
  img: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  heading: number;
  speed: number;
  idx: number;
  lap: number;
  finishedAt: number | null;
  spinUntil: number;
  boostUntil: number;
  bot?: { skill: number; noise: number };
}

export class MicroRallyScene extends MatchScene {
  private karts: Kart[] = [];
  private road = new Set<string>();
  private timer!: Phaser.GameObjects.Text;
  private ranks: Phaser.GameObjects.Text[] = [];
  private lapText!: Phaser.GameObjects.Text;
  private places = 0;

  constructor() {
    super("MicroRally");
  }

  create() {
    this.karts = [];
    this.ranks = [];
    this.places = 0;
    this.road = new Set(PATH.map(([c, r]) => `${c},${r}`));
    this.physics.world.setBounds(0, 0, 1280, 720);

    this.add.tileSprite(0, 0, 1280, 720, "td-tile-grass").setOrigin(0).setTileScale(0.45).setDepth(-20);
    this.buildTrack();

    const seats = this.seats(4);
    seats.forEach((seat, i) => {
      // start chizig'i ortida, ikki qator
      const base = center(N - 1);
      const x = base.x + 10 + Math.floor(i / 2) * 70, y = base.y - 24 + (i % 2) * 48;
      const zone = this.add.zone(x, y, 40, 40);
      this.physics.add.existing(zone);
      const body = zone.body as Phaser.Physics.Arcade.Body;
      body.setCircle(20).setCollideWorldBounds(true).setBounce(0.4);
      const skin = seat.human ? vehicleSkin(this, seat.def.id, "car") : undefined;
      const img = this.add.image(x, y, skin ?? `td-rally-kart_${COLOR_OF[seat.def.id]}`)
        .setDisplaySize(48, 60).setRotation(Math.PI / 2).setDepth(20);
      const tag = seat.human ? humanTag(seat.human) : seat.def.name;
      const label = this.add.text(x, y, tag, { fontFamily: FONT, fontSize: "13px", fontStyle: "900", color: "#ffffff", stroke: seat.def.color, strokeThickness: 5 }).setOrigin(0.5, 1).setDepth(40);
      const k: Kart = { seat, zone, body, img, label, heading: Math.PI, speed: 0, idx: N - 1, lap: -1, finishedAt: null, spinUntil: 0, boostUntil: 0 };
      if (!seat.human) k.bot = { skill: 0.8 + botSkill(this.cfg, i) * 0.19, noise: Math.random() * 10 };
      this.karts.push(k);
    });
    for (let i = 0; i < this.karts.length; i++)
      for (let j = i + 1; j < this.karts.length; j++) this.physics.add.collider(this.karts[i].zone, this.karts[j].zone);

    this.add.rectangle(560, 368, 300, 60, 0x1a1033, 0.85).setStrokeStyle(3, 0x9b5cff).setDepth(90);
    this.lapText = this.add.text(560, 368, `DAVRA 1/${LAPS}`, { fontFamily: FONT, fontSize: "28px", fontStyle: "900", color: "#ffc93c" }).setOrigin(0.5).setDepth(91);
    this.ranks = this.karts.map((_, i) =>
      this.add.text(420, 410 + i * 32, "", { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: "#ffffff", backgroundColor: "#1a1033dd", padding: { x: 8, y: 3 } }).setDepth(91),
    );
    this.add.rectangle(530, 290, 120, 42, 0x1a1033, 0.9).setStrokeStyle(3, 0x9b5cff).setDepth(100);
    this.timer = this.add.text(530, 290, "0:00", { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
    this.setupMatch({ x: 625, y: 290 });
  }

  /**
   * Yo'l kod bilan chiziladi: har katakda bir xil kenglikdagi asfalt (to'g'ri yoki chorak halqa),
   * chetida qizil-oq bordyur, o'rtada uzuq chiziq. Shunda burilishlar to'g'ri yo'lga aniq ulanadi.
   */
  private buildTrack() {
    const dirOf = (a: [number, number], b: [number, number]) => (b[0] > a[0] ? "E" : b[0] < a[0] ? "W" : b[1] > a[1] ? "S" : "N");
    const half = T * 0.33;
    const CURB = 10;
    const curbG = this.add.graphics().setDepth(-12);
    const roadG = this.add.graphics().setDepth(-11);
    const lineG = this.add.graphics().setDepth(-10);
    const STRIPE = 14;

    PATH.forEach((cell, i) => {
      const prev = PATH[(i - 1 + N) % N], next = PATH[(i + 1) % N];
      const set = [dirOf(cell, prev), dirOf(cell, next)].sort().join("");
      const x = OX + cell[0] * T + T / 2, y = OY + cell[1] * T + T / 2;
      if (set === "NS" || set === "EW") {
        const v = set === "NS";
        const w = v ? half * 2 : T, h = v ? T : half * 2;
        // bordyur: oq asos + qizil bo'laklar (global koordinata bo'yicha — kataklar orasida uzilmaydi)
        curbG.fillStyle(0xffffff).fillRect(x - w / 2 - (v ? CURB : 0), y - h / 2 - (v ? 0 : CURB), w + (v ? CURB * 2 : 0), h + (v ? 0 : CURB * 2));
        curbG.fillStyle(0xe8323c);
        if (v) {
          for (let yy = Math.ceil((y - T / 2) / (STRIPE * 2)) * STRIPE * 2; yy < y + T / 2; yy += STRIPE * 2) {
            const h2 = Math.min(STRIPE, y + T / 2 - yy);
            curbG.fillRect(x - half - CURB, yy, CURB, h2).fillRect(x + half, yy, CURB, h2);
          }
        } else {
          for (let xx = Math.ceil((x - T / 2) / (STRIPE * 2)) * STRIPE * 2; xx < x + T / 2; xx += STRIPE * 2) {
            const w2 = Math.min(STRIPE, x + T / 2 - xx);
            curbG.fillRect(xx, y - half - CURB, w2, CURB).fillRect(xx, y + half, w2, CURB);
          }
        }
        roadG.fillStyle(0x3d414d).fillRect(x - w / 2, y - h / 2, w, h);
        lineG.fillStyle(0xffffff, 0.85);
        for (let k = -T / 2 + 12; k < T / 2; k += 32) {
          if (v) lineG.fillRect(x - 2.5, y + k, 5, 16);
          else lineG.fillRect(x + k, y - 2.5, 16, 5);
        }
      } else {
        // chorak halqa: markazi — ikki ulangan tomon uchrashadigan burchak
        const sx = set.includes("E") ? 1 : -1;
        const sy = set.includes("S") ? 1 : -1;
        const cx = x + (sx * T) / 2, cy = y + (sy * T) / 2;
        const a0 = Math.atan2(0, -sx);
        const a1 = Math.atan2(-sy, 0);
        // a0 dan a1 gacha soat yo'nalishida +90° bo'lsa — to'g'ri tartib, aks holda almashtiramiz
        const cw = Phaser.Math.Angle.Wrap(a1 - a0) > 0;
        // boshlanish burchagi va undan aniq +90° (soat yo'nalishida); -π/π o'tishida uzun yo'ldan aylanmasin
        const s0 = cw ? a0 : a1;
        const s1 = s0 + Math.PI / 2;
        const ri = T / 2 - half, ro = T / 2 + half;
        const ring = (g: Phaser.GameObjects.Graphics, r0: number, r1: number) => {
          g.beginPath();
          g.arc(cx, cy, r1, s0, s1, false);
          g.arc(cx, cy, Math.max(0.01, r0), s1, s0, true);
          g.closePath();
          g.fillPath();
        };
        curbG.fillStyle(0xffffff);
        ring(curbG, ri - CURB, ro + CURB);
        // qizil bo'laklar yoy bo'ylab
        for (const [r, sign] of [[ri - CURB / 2, 1], [ro + CURB / 2, 1]] as [number, number][]) {
          const len = (Math.PI / 2) * r;
          const n = Math.max(2, Math.round(len / STRIPE));
          const step = (s1 - s0) / n;
          curbG.lineStyle(CURB, 0xe8323c, 1);
          for (let k = 0; k < n; k += 2) {
            curbG.beginPath();
            curbG.arc(cx, cy, r, s0 + k * step * sign, s0 + (k + 1) * step * sign, false);
            curbG.strokePath();
          }
        }
        roadG.fillStyle(0x3d414d);
        ring(roadG, ri, ro);
        // o'rta uzuq chiziq
        lineG.lineStyle(5, 0xffffff, 0.85);
        const rm = T / 2;
        const n = 6;
        const step = (s1 - s0) / n;
        for (let k = 0; k < n; k += 2) {
          lineG.beginPath();
          lineG.arc(cx, cy, rm, s0 + (k + 0.25) * step, s0 + (k + 1.25) * step, false);
          lineG.strokePath();
        }
      }
    });
    // start/marra chizig'i: (2,4) katakning sharqiy cheti
    const s = center(0);
    const fin = this.add.image(s.x + T / 2, s.y, "td-rally-finish").setAngle(90).setDepth(-5);
    fin.setDisplaySize(T, 22);
    for (const [c, r] of BOOSTS) {
      const b = this.add.image(OX + c * T + T / 2, OY + r * T + T / 2, "td-rally-boost").setDepth(-4);
      b.setScale(56 / b.width);
      const i = PATH.findIndex(([pc, pr]) => pc === c && pr === r);
      const n = center((i + 1) % N), h = center(i);
      b.setRotation(Math.atan2(n.y - h.y, n.x - h.x) + Math.PI / 2);
    }
    for (const [c, r] of OILS) {
      const o = this.add.image(OX + c * T + T / 2 + 18, OY + r * T + T / 2 - 10, "td-rally-oil").setDepth(-4);
      o.setScale(60 / o.width);
    }
    // bezaklar: o'tda shinalar, konuslar, butalar
    const deco: [string, number, number, number][] = [
      ["td-rally-tires", 960, 470, 60], ["td-rally-tires", 1040, 560, 60], ["td-rally-cone", 1010, 640, 34], ["td-rally-cone", 340, 340, 30],
      ["td-rally-bush", 330, 470, 64], ["td-rally-bush", 820, 250, 64], ["td-rally-crate", 300, 220, 52], ["td-rally-bush", 60, 680, 60], ["td-rally-bush", 1230, 60, 60],
    ];
    for (const [k, x, y, w] of deco) this.add.image(x, y, k).setDepth(-3).setScale(w / this.textures.get(k).getSourceImage().width);
  }

  private onRoad(x: number, y: number) {
    return this.road.has(`${Math.floor((x - OX) / T)},${Math.floor((y - OY) / T)}`);
  }

  private progress(k: Kart) {
    const nxt = center((k.idx + 1) % N), cur = center(k.idx);
    const seg = Math.hypot(nxt.x - cur.x, nxt.y - cur.y);
    const done = 1 - Math.min(1, Math.hypot(nxt.x - k.body.center.x, nxt.y - k.body.center.y) / seg);
    return (k.finishedAt !== null ? 1000 - (k.finishedAt / 1e6) : 0) + k.lap * N + k.idx + done;
  }

  private botDir(k: Kart) {
    const bot = k.bot!;
    const a = center((k.idx + 2) % N), b = center((k.idx + 3) % N);
    const tx = a.x * 0.7 + b.x * 0.3 + Math.sin(this.clock / 900 + bot.noise) * 14;
    const ty = a.y * 0.7 + b.y * 0.3 + Math.cos(this.clock / 900 + bot.noise) * 14;
    const dx = tx - k.body.center.x, dy = ty - k.body.center.y;
    const d = Math.hypot(dx, dy) || 1;
    return { x: (dx / d) * bot.skill, y: (dy / d) * bot.skill };
  }

  update(_now: number, deltaMs: number) {
    const time = this.tick(deltaMs);
    if (time === null) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const live = this.running && !this.ended;

    for (const k of this.karts) {
      const c = k.body.center;
      let dir = { x: 0, y: 0 };
      if (live && k.finishedAt === null) dir = k.seat.human ? this.input2.vec(k.seat.human) : this.botDir(k);
      const mag = Math.min(1, Math.hypot(dir.x, dir.y));
      const road = this.onRoad(c.x, c.y);
      const maxSpeed = (road ? 330 : 150) * (time < k.boostUntil ? 1.45 : 1);
      if (time < k.spinUntil) {
        k.heading += dt * 14;
        k.speed *= 0.95;
      } else {
        if (mag > 0.15) {
          const target = Math.atan2(dir.y, dir.x);
          // tezlikda burilish biroz sekinroq
          k.heading = Phaser.Math.Angle.RotateTo(k.heading, target, dt * (4.2 - Math.min(1, k.speed / 330) * 1.4));
          const align = Math.max(0.2, Math.cos(Phaser.Math.Angle.Wrap(target - k.heading)));
          k.speed += (maxSpeed * mag * align - k.speed) * Math.min(1, dt * 2.2);
        } else {
          k.speed *= Math.pow(0.25, dt);
        }
        if (k.speed > maxSpeed) k.speed += (maxSpeed - k.speed) * Math.min(1, dt * 4);
      }
      // devor yoki boshqa kartga urilganda tezlik pasayadi
      const b = k.body;
      if (b.blocked.left || b.blocked.right || b.blocked.up || b.blocked.down) k.speed *= 0.6;
      const vx = Math.cos(k.heading) * k.speed, vy = Math.sin(k.heading) * k.speed;
      // biroz sirpanish: tezlik vektori yo'nalishga asta yetib boradi
      b.setVelocity(b.velocity.x + (vx - b.velocity.x) * Math.min(1, dt * 8), b.velocity.y + (vy - b.velocity.y) * Math.min(1, dt * 8));
      k.img.setPosition(c.x, c.y).setRotation(k.heading - Math.PI / 2); // rasmda kart pastga qaragan
      k.label.setPosition(c.x, c.y - 34);

      if (!live || k.finishedAt !== null) continue;
      for (const [bc, br] of BOOSTS) if (Math.abs(c.x - (OX + bc * T + T / 2)) < 34 && Math.abs(c.y - (OY + br * T + T / 2)) < 34) k.boostUntil = time + 1300;
      for (const [oc, or] of OILS)
        if (time > k.spinUntil + 800 && Math.hypot(c.x - (OX + oc * T + T / 2 + 18), c.y - (OY + or * T + T / 2 - 10)) < 26) k.spinUntil = time + 700;
      // davra: oldinda turgan 1-3 katakdan biriga kirdimi (burchakni kesib o'tsa ham hisoblanadi)
      const cc = Math.floor((c.x - OX) / T), cr = Math.floor((c.y - OY) / T);
      const cur = PATH.findIndex(([pc, pr]) => pc === cc && pr === cr);
      const steps = cur < 0 ? 0 : (cur - k.idx + N) % N;
      if (steps >= 1 && steps <= 3) {
        const crossed = k.idx + steps >= N;
        k.idx = cur;
        if (crossed) {
          k.lap++;
          if (k.lap >= LAPS) {
            k.finishedAt = this.elapsed();
            this.places++;
            if (this.karts.filter((x) => x.seat.human).every((x) => x.finishedAt !== null) || this.places >= this.karts.length)
              this.time.delayedCall(1000, () => this.end());
          }
        }
      }
    }

    if (!live) return;
    const order = [...this.karts].sort((a, b) => this.progress(b) - this.progress(a));
    order.forEach((k, i) => {
      const lapNow = Math.min(LAPS, Math.max(1, k.lap + 1));
      this.ranks[i].setText(`${i + 1}. ${k.seat.def.name}${k.seat.human ? ` (${humanTag(k.seat.human)})` : ""}  ${k.finishedAt !== null ? "marra" : `${lapNow}/${LAPS}`}`).setColor(k.seat.def.color);
    });
    const lead = this.karts.filter((k) => k.seat.human).sort((a, b) => this.progress(b) - this.progress(a))[0] ?? order[0];
    this.lapText.setText(lead.finishedAt !== null ? "MARRA" : `DAVRA ${Math.min(LAPS, Math.max(1, lead.lap + 1))}/${LAPS}`);
    const s = Math.floor(this.elapsed() / 1000);
    this.timer.setText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);
    if (this.elapsed() > ROUND_MS) this.end();
  }

  private end() {
    if (this.ended) return;
    const order = [...this.karts].sort((a, b) => {
      if (a.finishedAt !== null && b.finishedAt !== null) return a.finishedAt - b.finishedAt;
      return this.progress(b) - this.progress(a);
    });
    this.karts.forEach((k) => (k.speed = 0));
    this.finish(order.map((k) => ({ def: k.seat.def, human: k.seat.human, detail: k.finishedAt !== null ? `{clock}${(k.finishedAt / 1000).toFixed(2)}` : `${Math.min(LAPS, Math.max(1, k.lap + 1))}/${LAPS}` })));
  }
}
