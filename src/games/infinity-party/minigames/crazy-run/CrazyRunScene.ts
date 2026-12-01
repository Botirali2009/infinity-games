import * as Phaser from "phaser";
import { CHARACTERS, getCharacter, type CharacterId } from "../../config/characters";
import { CONTROLS } from "../../config/controls";
import { Runner, type InputState } from "../../core/Runner";
import { button, FONT } from "../../ui/button";
import { Bot, type BotWorld, type Surface } from "./bot";
import { LEVEL, WATER_Y, WORLD_HEIGHT, type Hammer, type Mover } from "./level";

export interface RaceConfig {
  mode: "solo" | "duo";
  p1: CharacterId;
  p2: CharacterId;
}

interface Entrant {
  runner: Runner;
  human: 1 | 2 | 0;
  bot?: Bot;
  place: number | null;
}

const TIME_LIMIT = 120_000;
const TOP = 0xffc93c, TOP_DARK = 0xe0a020, BASE = 0x7b4bd6, BASE_DARK = 0x5a33a8;

export class CrazyRunScene extends Phaser.Scene {
  private cfg!: RaceConfig;
  private entrants: Entrant[] = [];
  private groundGroup!: Phaser.Physics.Arcade.StaticGroup;
  private movers: { rect: Phaser.GameObjects.Rectangle; body: Phaser.Physics.Arcade.Body; def: Mover; gfx: Phaser.GameObjects.Container }[] = [];
  private hammers: { def: Hammer; arm: Phaser.GameObjects.Container; head: { x: number; y: number; vx: number } }[] = [];
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private touch: InputState = { left: false, right: false, jump: false };
  private camTarget!: Phaser.GameObjects.Zone;
  private startAt = 0;
  private running = false;
  private ended = false;
  private nextPlace = 1;
  private hud!: { timer: Phaser.GameObjects.Text; ranks: Phaser.GameObjects.Text[]; dots: Phaser.GameObjects.Arc[]; barX: number; barW: number };
  private water!: Phaser.GameObjects.TileSprite;

  constructor() {
    super("CrazyRun");
  }

  init(data: RaceConfig) {
    this.cfg = data;
    this.entrants = [];
    this.movers = [];
    this.hammers = [];
    this.running = false;
    this.ended = false;
    this.nextPlace = 1;
    this.touch = { left: false, right: false, jump: false };
  }

  create() {
    this.physics.world.setBounds(-200, -400, LEVEL.width + 400, WORLD_HEIGHT + 800);
    this.cameras.main.setBounds(0, 0, LEVEL.width, WORLD_HEIGHT);
    this.makeTextures();
    this.buildBackground();
    this.buildLevel();
    this.buildRunners();
    this.buildHud();
    this.bindInput();
    this.countdown();
  }

  // ---------- grafika ----------
  private makeTextures() {
    if (this.textures.exists("cr-sky")) return;
    const sky = this.textures.createCanvas("cr-sky", 4, 256);
    const ctx = sky?.getContext();
    if (ctx && sky) {
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, "#3fa9ff");
      g.addColorStop(0.7, "#9fdcff");
      g.addColorStop(1, "#d8f3ff");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 4, 256);
      sky.refresh();
    }
    const gw = this.add.graphics();
    gw.fillStyle(0x2f8fe0).fillRect(0, 0, 128, 64);
    gw.fillStyle(0x52b0ff, 0.9);
    for (let i = 0; i < 4; i++) gw.fillRoundedRect(i * 32 + 4, 6 + (i % 2) * 8, 22, 5, 2);
    gw.generateTexture("cr-water", 128, 64);
    gw.clear();
    gw.fillStyle(0xff4fa3).fillTriangle(0, 30, 10, 0, 20, 30);
    gw.lineStyle(2, 0x9c1f5f).strokeTriangle(0, 30, 10, 0, 20, 30);
    gw.generateTexture("cr-spike", 20, 30);
    gw.destroy();
  }

  private buildBackground() {
    this.add.image(0, 0, "cr-sky").setOrigin(0).setDisplaySize(1280, WORLD_HEIGHT).setScrollFactor(0).setDepth(-20);
    const far = this.add.graphics().setScrollFactor(0.2).setDepth(-15);
    far.fillStyle(0x8c7fd0, 0.55);
    for (let i = 0; i < 12; i++) {
      const x = i * 420;
      far.fillRoundedRect(x, 260 + (i % 3) * 40, 300, 600, 30);
      far.fillStyle(0x6fbf5a, 0.6).fillRoundedRect(x - 10, 250 + (i % 3) * 40, 320, 30, 14).fillStyle(0x8c7fd0, 0.55);
    }
    const mid = this.add.graphics().setScrollFactor(0.45).setDepth(-12);
    for (let i = 0; i < 14; i++) {
      const x = i * 560 + 200;
      mid.fillStyle(0x6b5fa8, 0.7).fillRoundedRect(x, 340 + (i % 2) * 50, 220, 500, 22);
      mid.fillStyle(0x7cd3ff, 0.75).fillRect(x + 90, 360 + (i % 2) * 50, 40, 400); // sharshara
      mid.fillStyle(0xffffff, 0.35).fillRect(x + 100, 360 + (i % 2) * 50, 8, 400);
    }
    const clouds = this.add.graphics().setScrollFactor(0.1).setDepth(-14);
    clouds.fillStyle(0xffffff, 0.9);
    for (let i = 0; i < 10; i++) {
      const x = i * 380 + 60, y = 70 + (i % 3) * 45;
      clouds.fillCircle(x, y, 28).fillCircle(x + 34, y - 12, 34).fillCircle(x + 70, y, 26).fillRoundedRect(x - 20, y, 110, 26, 13);
    }
    this.water = this.add.tileSprite(0, WATER_Y, LEVEL.width, WORLD_HEIGHT - WATER_Y + 40, "cr-water").setOrigin(0).setDepth(5).setAlpha(0.92);
  }

  private drawBlock(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number) {
    g.fillStyle(BASE_DARK).fillRoundedRect(x, y + 8, w, h, 10);
    g.fillStyle(BASE).fillRoundedRect(x + 4, y + 14, w - 8, h - 18, 8);
    g.fillStyle(TOP_DARK).fillRoundedRect(x - 4, y + 4, w + 8, 20, 8);
    g.fillStyle(TOP).fillRoundedRect(x - 4, y, w + 8, 18, 8);
    g.fillStyle(0xffffff, 0.35).fillRoundedRect(x + 4, y + 3, w - 8, 4, 2);
    g.fillStyle(0x3d2280);
    for (let rx = x + 22; rx < x + w - 10; rx += 90) g.fillCircle(rx, y + 34, 4);
  }

  private buildLevel() {
    const g = this.add.graphics().setDepth(2);
    this.groundGroup = this.physics.add.staticGroup();
    for (const s of LEVEL.ground) {
      this.drawBlock(g, s.x, s.y, s.w, WORLD_HEIGHT + 60 - s.y);
      const r = this.add.rectangle(s.x + s.w / 2, s.y + (WORLD_HEIGHT + 200 - s.y) / 2, s.w, WORLD_HEIGHT + 200 - s.y);
      r.setVisible(false);
      this.groundGroup.add(r);
    }
    for (const b of LEVEL.boosters) {
      g.fillStyle(0x9b5cff).fillRoundedRect(b.x, b.y - 2, b.w, 14, 6);
      g.fillStyle(0xffffff, 0.85);
      for (let x = b.x + 18; x < b.x + b.w - 14; x += 34) g.fillTriangle(x, b.y + 1, x + 12, b.y + 5, x, b.y + 9);
    }
    for (const sp of LEVEL.spikes) {
      for (let x = sp.x; x < sp.x + sp.w; x += 18) this.add.image(x, sp.y, "cr-spike").setOrigin(0, 1).setDepth(3);
    }
    // checkpoint bayroqchalari
    LEVEL.checkpoints.slice(1).forEach((cx) => {
      const top = this.groundTop(cx + 20) ?? 560;
      g.fillStyle(0x3d2280).fillRect(cx + 10, top - 70, 5, 70);
      g.fillStyle(0x22cc4d).fillTriangle(cx + 15, top - 70, cx + 45, top - 60, cx + 15, top - 50);
    });
    // marra
    const fx = LEVEL.finishX;
    const ft = this.groundTop(fx) ?? 560;
    for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) {
      g.fillStyle((i + j) % 2 ? 0x1a1033 : 0xffffff).fillRect(fx - 10 + j * 10, ft - 220 + i * 22, 10, 22);
    }
    g.fillStyle(0x9b5cff).fillRoundedRect(fx - 14, ft - 240, 28, 24, 6);
    this.add.text(fx, ft - 262, "MARRA", { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color: "#ffffff", stroke: "#5a33a8", strokeThickness: 6 }).setOrigin(0.5).setDepth(3);

    for (const m of LEVEL.movers) {
      const rect = this.add.rectangle(m.x + m.w / 2, m.y + 14, m.w, 28).setVisible(false);
      this.physics.add.existing(rect);
      const body = rect.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false).setImmovable(true);
      body.pushable = false;
      if (m.axis === "x") body.setVelocityX(m.speed);
      else body.setVelocityY(-m.speed);
      const pg = this.add.graphics();
      pg.fillStyle(0xd0367f).fillRoundedRect(-m.w / 2, 4, m.w, 26, 8);
      pg.fillStyle(0xff5fae).fillRoundedRect(-m.w / 2, 0, m.w, 20, 8);
      pg.fillStyle(0xffffff, 0.8);
      for (let x = -m.w / 2 + 16; x < m.w / 2 - 10; x += 26) pg.fillRect(x, 6, 12, 6);
      const gfx = this.add.container(rect.x, m.y, [pg]).setDepth(3);
      this.movers.push({ rect, body, def: m, gfx });
    }

    for (const h of LEVEL.hammers) {
      const pg = this.add.graphics();
      pg.fillStyle(0xf2a71b).fillRect(-6, 0, 12, h.length - 28);
      pg.fillStyle(0xff4fa3).fillRoundedRect(-44, h.length - 34, 88, 64, 14);
      pg.fillStyle(0xd0367f).fillRoundedRect(-44, h.length + 14, 88, 16, { tl: 0, tr: 0, bl: 14, br: 14 });
      pg.lineStyle(3, 0x9c1f5f).strokeRoundedRect(-44, h.length - 34, 88, 64, 14);
      const inf = this.add.text(0, h.length - 2, "∞", { fontFamily: FONT, fontSize: "40px", fontStyle: "900", color: "#ffe1f0" }).setOrigin(0.5);
      const arm = this.add.container(h.x, h.y, [pg, inf]).setDepth(9);
      const pivot = this.add.graphics().setDepth(9);
      pivot.fillStyle(0x3d2280).fillCircle(h.x, h.y, 12).fillStyle(0xffc93c).fillCircle(h.x, h.y, 6);
      this.hammers.push({ def: h, arm, head: { x: h.x, y: h.y + h.length, vx: 0 } });
    }
  }

  private groundTop(x: number) {
    const s = LEVEL.ground.find((g) => x >= g.x && x <= g.x + g.w);
    return s?.y;
  }

  private buildRunners() {
    const humans: { id: CharacterId; slot: 1 | 2 }[] = [{ id: this.cfg.p1, slot: 1 }];
    if (this.cfg.mode === "duo") humans.push({ id: this.cfg.p2, slot: 2 });
    const taken = new Set(humans.map((h) => h.id));
    const bots = CHARACTERS.filter((c) => !taken.has(c.id)).slice(0, 4 - humans.length);

    const world: BotWorld = {
      surfaces: () => this.surfaces(),
      spikes: LEVEL.spikes,
      hammerHeads: () => this.hammers.map((h) => h.head),
    };

    const all = [
      ...humans.map((h) => ({ id: h.id, human: h.slot as 1 | 2 | 0 })),
      ...bots.map((b) => ({ id: b.id, human: 0 as const })),
    ];
    all.forEach((e, i) => {
      const x = LEVEL.start.x + i * 46;
      const tag = e.human ? `P${e.human}` : getCharacter(e.id).name;
      const runner = new Runner(this, getCharacter(e.id), x, LEVEL.start.y - 41, tag);
      runner.checkpoint = { x, y: LEVEL.start.y };
      this.physics.add.collider(runner.zone, this.groundGroup);
      for (const m of this.movers) this.physics.add.collider(runner.zone, m.rect);
      const entrant: Entrant = { runner, human: e.human, place: null };
      if (!e.human) entrant.bot = new Bot(runner, world, [0.85, 0.7, 0.55][i % 3]);
      this.entrants.push(entrant);
    });

    this.camTarget = this.add.zone(LEVEL.start.x, 360, 1, 1);
    this.cameras.main.startFollow(this.camTarget, false, 0.12, 0.12, -180, 0);
  }

  private surfaces(): Surface[] {
    const s: Surface[] = LEVEL.ground.map((g) => ({ left: g.x, right: g.x + g.w, top: g.y, moving: false }));
    for (const m of this.movers) s.push({ left: m.body.left, right: m.body.right, top: m.body.top, moving: true });
    return s;
  }

  // ---------- HUD ----------
  private buildHud() {
    const d = 100;
    const fix = <T extends Phaser.GameObjects.GameObject & { setScrollFactor: (n: number) => T; setDepth: (n: number) => T }>(o: T) => o.setScrollFactor(0).setDepth(d);
    fix(this.add.rectangle(24, 22, 230, 44, 0x1a1033, 0.85).setOrigin(0).setStrokeStyle(3, 0x9b5cff));
    fix(this.add.text(40, 44, "CRAZY RUN", { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: "#ffffff" }).setOrigin(0, 0.5));
    const barX = 400, barW = 480;
    fix(this.add.rectangle(barX, 44, barW, 14, 0x1a1033, 0.7).setOrigin(0, 0.5).setStrokeStyle(3, 0xffffff));
    fix(this.add.text(barX + barW + 14, 44, "🏁", { fontSize: "26px" }).setOrigin(0, 0.5));
    const dots = this.entrants.map((e) => fix(this.add.circle(barX, 44, 10, e.runner.def.tint).setStrokeStyle(3, 0xffffff)));
    fix(this.add.rectangle(1256, 22, 150, 44, 0x1a1033, 0.85).setOrigin(1, 0).setStrokeStyle(3, 0x9b5cff));
    const timer = fix(this.add.text(1181, 44, "2:00", { fontFamily: FONT, fontSize: "26px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5));
    const ranks = this.entrants.map((_, i) =>
      fix(this.add.text(30, 84 + i * 34, "", { fontFamily: FONT, fontSize: "18px", fontStyle: "800", color: "#ffffff", backgroundColor: "#1a1033cc", padding: { x: 10, y: 5 } })),
    );
    this.hud = { timer, ranks, dots, barX, barW };

    if (this.sys.game.device.input.touch) this.buildTouch();
  }

  private buildTouch() {
    this.input.addPointer(3);
    const mk = (x: number, y: number, label: string, key: keyof InputState) => {
      const c = this.add.circle(x, y, 58, 0xffffff, 0.22).setStrokeStyle(4, 0xffffff, 0.8).setScrollFactor(0).setDepth(120).setInteractive();
      this.add.text(x, y, label, { fontFamily: FONT, fontSize: "44px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setScrollFactor(0).setDepth(121);
      c.on("pointerdown", () => (this.touch[key] = true));
      c.on("pointerup", () => (this.touch[key] = false));
      c.on("pointerout", () => (this.touch[key] = false));
    };
    mk(110, 630, "◀", "left");
    mk(250, 630, "▶", "right");
    mk(1170, 630, "▲", "jump");
  }

  private bindInput() {
    const kb = this.input.keyboard!;
    const names = [...new Set([...Object.values(CONTROLS.p1).flat(), ...Object.values(CONTROLS.p2).flat(), "ESC"])];
    this.keys = kb.addKeys(names.join(",")) as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on("keydown-ESC", () => this.toMenu());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
  }

  private read(slot: 1 | 2): InputState {
    const down = (list: string[]) => list.some((k) => this.keys[k]?.isDown);
    const p1 = CONTROLS.p1, p2 = CONTROLS.p2;
    if (slot === 1) {
      // yakka rejimda o'qlar ham ishlaydi
      const extra = this.cfg.mode === "solo";
      return {
        left: down(p1.left) || (extra && down(p2.left)) || this.touch.left,
        right: down(p1.right) || (extra && down(p2.right)) || this.touch.right,
        jump: down(p1.jump) || (extra && down(p2.jump)) || this.touch.jump,
      };
    }
    return { left: down(p2.left), right: down(p2.right), jump: down(p2.jump) };
  }

  // ---------- oqim ----------
  private countdown() {
    const t = this.add
      .text(640, 300, "3", { fontFamily: FONT, fontSize: "140px", fontStyle: "900", color: "#ffc93c", stroke: "#1a1033", strokeThickness: 14 })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(200);
    const steps = ["3", "2", "1", "START!"];
    steps.forEach((s, i) =>
      this.time.delayedCall(i * 700, () => {
        t.setText(s).setScale(1.4).setAlpha(1);
        this.tweens.add({ targets: t, scale: 1, duration: 300, ease: "Back.out" });
        if (s === "START!") {
          this.running = true;
          this.startAt = this.time.now;
          this.entrants.forEach((e) => (e.runner.frozen = false));
          this.tweens.add({ targets: t, alpha: 0, delay: 500, duration: 300, onComplete: () => t.destroy() });
        }
      }),
    );
  }

  update(time: number, deltaMs: number) {
    const dt = Math.min(deltaMs, 50) / 1000;
    this.water.tilePositionX += deltaMs * 0.05;
    this.updateMovers();
    this.updateHammers(time);

    for (const e of this.entrants) {
      const input = e.human ? this.read(e.human) : e.bot!.think(time);
      e.runner.update(time, dt, this.running && !this.ended ? input : { left: false, right: false, jump: false });
      if (!this.ended) this.rules(e, time);
    }
    this.updateCamera();
    this.updateHud(time);
  }

  private updateMovers() {
    for (const m of this.movers) {
      const d = m.def;
      if (d.axis === "x") {
        const left = m.body.x;
        if (left > d.x + d.range && m.body.velocity.x > 0) m.body.setVelocityX(-d.speed);
        if (left < d.x && m.body.velocity.x < 0) m.body.setVelocityX(d.speed);
      } else {
        const top = m.body.y;
        if (top < d.y - d.range && m.body.velocity.y < 0) m.body.setVelocityY(d.speed);
        if (top > d.y && m.body.velocity.y > 0) m.body.setVelocityY(-d.speed);
      }
      m.gfx.setPosition(m.body.center.x, m.body.y);
    }
  }

  private updateHammers(time: number) {
    for (const h of this.hammers) {
      const d = h.def;
      const w = (Math.PI * 2) / d.period;
      const a = d.amp * Math.sin(time * w + d.phase);
      const av = d.amp * Math.cos(time * w + d.phase) * w;
      h.arm.setRotation(-a);
      h.head.x = d.x + Math.sin(a) * d.length;
      h.head.y = d.y + Math.cos(a) * d.length;
      h.head.vx = Math.cos(a) * av * d.length;
    }
  }

  private rules(e: Entrant, time: number) {
    const r = e.runner;
    const b = r.body;
    if (r.finished) return;

    // checkpoint
    for (const cp of LEVEL.checkpoints) {
      if (b.center.x > cp + 20 && cp + 40 > r.checkpoint.x && r.grounded) {
        const top = this.groundTop(cp + 40);
        if (top !== undefined) r.checkpoint = { x: cp + 40, y: top };
      }
    }
    // suv
    if (b.bottom > WATER_Y + 30) r.respawn();
    // tikan
    for (const sp of LEVEL.spikes) {
      if (time >= r.stunUntil && b.right > sp.x + 4 && b.left < sp.x + sp.w - 4 && b.bottom > sp.y - 24 && b.bottom <= sp.y + 4) {
        r.hit(time, b.center.x + 10);
        this.time.delayedCall(350, () => !r.finished && r.respawn());
      }
    }
    // bolg'a
    for (const h of this.hammers) {
      const dx = b.center.x - h.head.x, dy = b.center.y - h.head.y;
      if (dx * dx + dy * dy < 56 * 56) r.hit(time, h.head.x - Math.sign(h.head.vx || 1) * 200);
    }
    // tezlatkich
    for (const bo of LEVEL.boosters) {
      if (r.grounded && b.center.x > bo.x && b.center.x < bo.x + bo.w && Math.abs(b.bottom - bo.y) < 6) r.boostUntil = time + 900;
    }
    // marra
    if (b.center.x >= LEVEL.finishX) {
      e.place = this.nextPlace++;
      r.finish(time - this.startAt, e.place === 1);
      if (this.entrants.filter((x) => x.human).every((x) => x.runner.finished)) this.time.delayedCall(1200, () => this.end());
    }
    if (this.running && time - this.startAt > TIME_LIMIT) this.end();
  }

  private updateCamera() {
    const humans = this.entrants.filter((e) => e.human);
    const xs = humans.map((h) => h.runner.body.center.x);
    const target = humans.length > 1 ? (Math.min(...xs) + Math.max(...xs)) / 2 : xs[0];
    this.camTarget.setPosition(target + (humans.length > 1 ? 180 : 0), 360);
    // 2 kishida ortda qolgan o'yinchi oldingisining checkpointiga ko'chadi
    if (humans.length > 1 && !this.ended) {
      const cam = this.cameras.main;
      const lead = humans.reduce((a, b) => (a.runner.body.center.x > b.runner.body.center.x ? a : b));
      for (const h of humans) {
        if (h !== lead && !h.runner.finished && h.runner.body.right < cam.scrollX - 10) {
          h.runner.checkpoint = { ...lead.runner.checkpoint };
          h.runner.respawn();
        }
      }
    }
  }

  private progress(e: Entrant) {
    return e.runner.finished ? 1 : Phaser.Math.Clamp((e.runner.body.center.x - LEVEL.start.x) / (LEVEL.finishX - LEVEL.start.x), 0, 1);
  }

  private standings() {
    return [...this.entrants].sort((a, b) => {
      if (a.place && b.place) return a.place - b.place;
      if (a.place) return -1;
      if (b.place) return 1;
      return this.progress(b) - this.progress(a);
    });
  }

  private updateHud(time: number) {
    const left = this.running ? Math.max(0, TIME_LIMIT - (time - this.startAt)) : TIME_LIMIT;
    const s = Math.ceil(left / 1000);
    this.hud.timer.setText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`).setColor(s <= 10 ? "#ff6b6b" : "#ffffff");
    this.entrants.forEach((e, i) => this.hud.dots[i].setX(this.hud.barX + this.progress(e) * this.hud.barW));
    this.standings().forEach((e, i) => {
      const tag = e.human ? ` (P${e.human})` : "";
      this.hud.ranks[i].setText(`${i + 1}  ${e.runner.def.name}${tag}`).setColor(e.runner.def.color);
    });
  }

  private end() {
    if (this.ended) return;
    this.ended = true;
    const order = this.standings();
    order.forEach((e, i) => e.runner.celebrate(i === 0));

    const ov = this.add.container(0, 0).setScrollFactor(0).setDepth(300);
    ov.add(this.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.6).setOrigin(0));
    ov.add(this.add.rectangle(640, 340, 620, 470, 0x1a1033, 0.96).setStrokeStyle(5, 0xffc93c));
    const winner = order[0];
    const title = winner.human ? (this.cfg.mode === "duo" ? `P${winner.human} G'OLIB!` : "G'ALABA!") : `${winner.runner.def.name} YUTDI`;
    ov.add(this.add.text(640, 150, title, { fontFamily: FONT, fontSize: "48px", fontStyle: "900", color: "#ffc93c", stroke: "#000000", strokeThickness: 6 }).setOrigin(0.5));
    order.forEach((e, i) => {
      const y = 230 + i * 56;
      const t = e.runner.finishTime;
      const time = t !== null ? `${(t / 1000).toFixed(2)} s` : "marraga yetmadi";
      ov.add(this.add.text(380, y, `${i + 1}`, { fontFamily: FONT, fontSize: "34px", fontStyle: "900", color: i === 0 ? "#ffc93c" : "#ffffff" }).setOrigin(0, 0.5));
      ov.add(this.add.circle(440, y, 14, e.runner.def.tint).setStrokeStyle(3, 0xffffff));
      ov.add(this.add.text(468, y, `${e.runner.def.name}${e.human ? ` · P${e.human}` : " · bot"}`, { fontFamily: FONT, fontSize: "24px", fontStyle: "800", color: "#ffffff" }).setOrigin(0, 0.5));
      ov.add(this.add.text(900, y, time, { fontFamily: FONT, fontSize: "18px", fontStyle: "700", color: "#b9b3e6" }).setOrigin(1, 0.5));
    });
    ov.add(button(this, 500, 520, "QAYTA", () => this.scene.restart(this.cfg), { w: 230, hint: "Enter" }));
    ov.add(button(this, 780, 520, "MENYU", () => this.toMenu(), { w: 230, color: 0x5a33a8, hint: "Esc" }));
    this.input.keyboard?.once("keydown-ENTER", () => this.scene.restart(this.cfg));
  }

  private toMenu() {
    this.scene.start("Menu", { mode: this.cfg.mode, p1: this.cfg.p1, p2: this.cfg.p2 });
  }
}
