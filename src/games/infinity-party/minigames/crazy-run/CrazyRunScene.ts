import * as Phaser from "phaser";
import { endMatch } from "../../core/finish";
import { applyBotHandicap } from "../../core/handicap";
import { humanTag, setLocalNames } from "../../core/names";
import { onlineSession } from "../../online/session";
import { CHARACTERS, getCharacter, type CharacterId } from "../../config/characters";
import { botCount, countdown, HumanInput, pauseButton, showPause, type MatchConfig, botSkill } from "../../core/match";
import { Runner } from "../../core/Runner";
import { FONT } from "../../ui/button";
import { Bot, type BotWorld, type Surface } from "./bot";
import { LEVEL, WATER_Y, WORLD_HEIGHT, type Hammer, type Mover } from "./level";

interface Entrant {
  runner: Runner;
  human: 1 | 2 | 0;
  bot?: Bot;
  place: number | null;
}

const TIME_LIMIT = 120_000;

export class CrazyRunScene extends Phaser.Scene {
  private cfg!: MatchConfig;
  private entrants: Entrant[] = [];
  private groundGroup!: Phaser.Physics.Arcade.StaticGroup;
  private movers: { rect: Phaser.GameObjects.Rectangle; body: Phaser.Physics.Arcade.Body; def: Mover; gfx: Phaser.GameObjects.Container }[] = [];
  private hammers: { def: Hammer; arm: Phaser.GameObjects.Container; head: { x: number; y: number; vx: number } }[] = [];
  private input2!: HumanInput;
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

  private bornAt = 0;

  init(data: MatchConfig) {
    this.cfg = data;
    if (!data.online) setLocalNames();
    this.bornAt = performance.now();
    this.entrants = [];
    this.movers = [];
    this.hammers = [];
    this.running = false;
    this.ended = false;
    this.clock = 0;
    this.paused = false;
    this.pauseUi = undefined;
    this.nextPlace = 1;
  }

  create() {
    this.data.set("uiOpen", false);
    this.physics.world.setBounds(-200, -400, LEVEL.width + 400, WORLD_HEIGHT + 800);
    this.cameras.main.setBounds(0, 0, LEVEL.width, WORLD_HEIGHT);
    this.makeTextures();
    this.buildBackground();
    this.buildLevel();
    this.buildRunners();
    this.buildHud();
    this.input2 = new HumanInput(this, this.cfg, () => this.onEsc(), (this.cfg.mode === "duo" ? [this.cfg.p1, this.cfg.p2] : [this.cfg.p1]).map(getCharacter));
    pauseButton(this, 850, 44, () => (this.paused ? this.resume() : this.pause()));
    this.autoPause();
    countdown(this, () => {
      applyBotHandicap(this, this.cfg.difficulty, this.cfg.humans);
      this.running = true;
      this.startAt = this.clock;
      this.entrants.forEach((e) => (e.runner.frozen = false));
    });
  }

  // ---------- grafika (public/party/assets, scripts/party_assets.py) ----------
  private makeTextures() {
    if (this.textures.exists("cr-water")) return;
    const gw = this.add.graphics();
    gw.fillStyle(0x2f8fe0).fillRect(0, 0, 128, 64);
    gw.fillStyle(0x7cc8ff, 0.9);
    for (let i = 0; i < 4; i++) gw.fillRoundedRect(i * 32 + 4, 6 + (i % 2) * 8, 22, 5, 2);
    gw.generateTexture("cr-water", 128, 64);
    gw.destroy();
  }

  private buildBackground() {
    const bg = this.add.image(0, 0, "bg").setOrigin(0).setScrollFactor(0.15).setDepth(-20);
    bg.setScale(WORLD_HEIGHT / bg.height);
    // uzoqdagi uchar orollar
    for (let i = 0; i < 9; i++) {
      this.add
        .image(500 + i * 640, 150 + (i % 3) * 60, "a-island")
        .setScrollFactor(0.45)
        .setDepth(-12)
        .setScale(0.6 + (i % 2) * 0.25)
        .setAlpha(0.9);
    }
    this.water = this.add.tileSprite(0, WATER_Y, LEVEL.width, WORLD_HEIGHT - WATER_Y + 40, "cr-water").setOrigin(0).setDepth(5).setAlpha(0.9);
  }

  /** Yer bo'lagi: o't qoplamali tepa (chap/o'rta/o'ng) va pastga cho'zilgan tuproq. */
  private drawGround(x: number, y: number, w: number) {
    const top = y - 6;
    const depth = WORLD_HEIGHT + 40 - (top + 80);
    this.add.tileSprite(x, top + 78, w, depth, "a-dirt").setOrigin(0).setDepth(1);
    this.add.rectangle(x, top + 78 + depth * 0.35, w, depth * 0.65, 0x2a1408, 0.35).setOrigin(0).setDepth(1);
    this.add.rectangle(x, top + 78, 4, depth, 0x3a1d0c, 0.6).setOrigin(0).setDepth(1);
    this.add.rectangle(x + w - 4, top + 78, 4, depth, 0x3a1d0c, 0.6).setOrigin(0).setDepth(1);
    const cap = 38;
    this.add.tileSprite(x + cap, top, Math.max(1, w - cap * 2), 89, "a-ground_m").setOrigin(0).setDepth(2);
    this.add.image(x - 6, top, "a-ground_l").setOrigin(0).setDepth(2);
    this.add.image(x + w + 6, top, "a-ground_r").setOrigin(1, 0).setDepth(2);
  }

  private buildLevel() {
    this.groundGroup = this.physics.add.staticGroup();
    for (const s of LEVEL.ground) {
      this.drawGround(s.x, s.y, s.w);
      const r = this.add.rectangle(s.x + s.w / 2, s.y + (WORLD_HEIGHT + 200 - s.y) / 2, s.w, WORLD_HEIGHT + 200 - s.y);
      r.setVisible(false);
      this.groundGroup.add(r);
    }
    this.decorate();
    for (const b of LEVEL.boosters) {
      for (let x = b.x; x < b.x + b.w - 20; x += 72) {
        this.add.image(x, b.y + 10, "a-speed").setOrigin(0, 1).setDisplaySize(Math.min(72, b.x + b.w - x), 30).setDepth(3);
      }
    }
    for (const sp of LEVEL.spikes) {
      this.add.image(sp.x, sp.y + 4, "a-spikes").setOrigin(0, 1).setDisplaySize(sp.w, 40).setDepth(3);
    }
    LEVEL.checkpoints.slice(1).forEach((cx) => {
      const top = this.groundTop(cx + 20) ?? 560;
      this.add.image(cx + 6, top + 4, "a-flag").setOrigin(0.15, 1).setScale(0.78).setDepth(3);
    });
    const fx = LEVEL.finishX;
    const ft = this.groundTop(fx) ?? 560;
    this.add.image(fx, ft + 6, "a-finish").setOrigin(0.5, 1).setScale(2.1).setDepth(3);

    for (const m of LEVEL.movers) {
      const rect = this.add.rectangle(m.x + m.w / 2, m.y + 14, m.w, 28).setVisible(false);
      this.physics.add.existing(rect);
      const body = rect.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false).setImmovable(true);
      body.pushable = false;
      if (m.axis === "x") body.setVelocityX(m.speed);
      else body.setVelocityY(-m.speed);
      const img = this.add.image(0, -4, m.axis === "x" ? "a-metal" : "a-plank").setOrigin(0.5, 0).setDisplaySize(m.w + 8, 38);
      const gfx = this.add.container(rect.x, m.y, [img]).setDepth(3);
      this.movers.push({ rect, body, def: m, gfx });
    }

    for (const h of LEVEL.hammers) {
      const pg = this.add.graphics();
      pg.fillStyle(0xb8bcc8).fillRect(-5, 0, 10, h.length - 28);
      pg.fillStyle(0x7d8190).fillRect(-5, 0, 3, h.length - 28);
      pg.fillStyle(0xe8323c).fillRoundedRect(-44, h.length - 34, 88, 64, 16);
      pg.fillStyle(0xb21f2a).fillRoundedRect(-44, h.length + 12, 88, 18, { tl: 0, tr: 0, bl: 16, br: 16 });
      pg.fillStyle(0xffffff, 0.3).fillRoundedRect(-36, h.length - 28, 72, 8, 4);
      pg.lineStyle(3, 0x6e0f16).strokeRoundedRect(-44, h.length - 34, 88, 64, 16);
      pg.fillStyle(0xffffff).fillCircle(0, h.length - 2, 22);
      const inf = this.add.text(0, h.length - 3, "∞", { fontFamily: FONT, fontSize: "34px", fontStyle: "900", color: "#e8323c" }).setOrigin(0.5);
      const arm = this.add.container(h.x, h.y, [pg, inf]).setDepth(9);
      const pivot = this.add.graphics().setDepth(9);
      pivot.fillStyle(0x4a4e5c).fillCircle(h.x, h.y, 13).fillStyle(0xc9ccd6).fillCircle(h.x, h.y, 6);
      this.hammers.push({ def: h, arm, head: { x: h.x, y: h.y + h.length, vx: 0 } });
    }
  }

  /** Butalar, o'simliklar, qo'ziqorin va toshlar: to'siqlar va checkpointlardan uzoqda. */
  private decorate() {
    const kinds = [
      { k: "a-bush", h: 46 },
      { k: "a-plant", h: 58 },
      { k: "a-mushroom", h: 44 },
      { k: "a-rock", h: 48 },
    ];
    const busy = [
      ...LEVEL.spikes.map((s) => [s.x - 60, s.x + s.w + 60]),
      ...LEVEL.boosters.map((b) => [b.x - 30, b.x + b.w + 30]),
      ...LEVEL.checkpoints.map((c) => [c - 20, c + 90]),
      [LEVEL.finishX - 200, LEVEL.finishX + 200],
    ];
    let n = 0;
    for (const s of LEVEL.ground) {
      for (let x = s.x + 80; x < s.x + s.w - 60; x += 230) {
        if (busy.some(([a, b]) => x > a && x < b)) continue;
        const d = kinds[n++ % kinds.length];
        const img = this.add.image(x, s.y + 6, d.k).setOrigin(0.5, 1).setDepth(4);
        img.setScale(d.h / img.height);
        if (n % 2) img.setFlipX(true);
      }
    }
  }

  private fx(key: string, x: number, y: number, size = 90) {
    const img = this.add.image(x, y, key).setDepth(20);
    img.setScale((size / img.height) * 0.6);
    this.tweens.add({ targets: img, scale: size / img.height, alpha: 0, duration: 380, ease: "Quad.out", onComplete: () => img.destroy() });
  }

  private groundTop(x: number) {
    const s = LEVEL.ground.find((g) => x >= g.x && x <= g.x + g.w);
    return s?.y;
  }

  private buildRunners() {
    const humans: { id: CharacterId; slot: 1 | 2 }[] = [{ id: this.cfg.p1, slot: 1 }];
    if (this.cfg.mode === "duo") humans.push({ id: this.cfg.p2, slot: 2 });
    const taken = new Set(humans.map((h) => h.id));
    const bots = CHARACTERS.filter((c) => !taken.has(c.id)).slice(0, botCount({ humans: humans.map((h) => h.id), bots: this.cfg.bots }));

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
      const tag = e.human ? humanTag(e.human) : getCharacter(e.id).name;
      const runner = new Runner(this, getCharacter(e.id), x, LEVEL.start.y - 41, tag);
      runner.checkpoint = { x, y: LEVEL.start.y };
      this.physics.add.collider(runner.zone, this.groundGroup);
      for (const m of this.movers) this.physics.add.collider(runner.zone, m.rect);
      const entrant: Entrant = { runner, human: e.human, place: null };
      if (!e.human) entrant.bot = new Bot(runner, world, botSkill(this.cfg, i));
      this.entrants.push(entrant);
    });

    this.camTarget = this.add.zone(LEVEL.start.x, 360, 1, 1);
    this.cameras.main.startFollow(this.camTarget, false, 0.12, 0.12, -180, 0);
    this.split = undefined;
    const hs = this.entrants.filter((e) => e.human);
    if (hs.length === 2 && !this.cfg.online) this.setupSplit(hs[0].runner, hs[1].runner);
  }

  /**
   * 2 kishi: ekran ikkiga bo'linadi, har yarmi o'z o'yinchisini ko'rsatadi (har kimning o'z checkpointi).
   * HUD va oynalar alohida (to'liq ekran) kamerada chiziladi.
   */
  private split?: { cams: Phaser.Cameras.Scene2D.Camera[]; ui: Phaser.Cameras.Scene2D.Camera };

  private setupSplit(a: Runner, b: Runner) {
    const main = this.cameras.main;
    main.stopFollow();
    main.setViewport(0, 0, 638, 720);
    main.startFollow(a.zone, false, 0.12, 0.12, -110, 0);
    const second = this.cameras.add(642, 0, 638, 720).setBounds(0, 0, LEVEL.width, WORLD_HEIGHT);
    second.startFollow(b.zone, false, 0.12, 0.12, -110, 0);
    const ui = this.cameras.add(0, 0, 1280, 720);
    this.split = { cams: [main, second], ui };
    this.add.rectangle(640, 360, 4, 720, 0x1a1033).setScrollFactor(0).setDepth(99);
    // har kadrdan oldin: ekranga qotgan narsalar (HUD, oynalar, joystik) — faqat UI kamerada, qolgani — o'yin kameralarida
    const classify = () => {
      const sp = this.split;
      if (!sp) return;
      const worldMask = sp.cams[0].id | sp.cams[1].id;
      for (const o of this.children.list) {
        const g = o as Phaser.GameObjects.GameObject & { scrollFactorX?: number; cameraFilter: number };
        g.cameraFilter = g.scrollFactorX === 0 ? worldMask : sp.ui.id;
      }
    };
    this.events.on(Phaser.Scenes.Events.PRE_RENDER, classify);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.PRE_RENDER, classify));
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
    const barX = 300, barW = 460;
    fix(this.add.rectangle(barX, 44, barW, 14, 0x1a1033, 0.7).setOrigin(0, 0.5).setStrokeStyle(3, 0xffffff));
    // marra belgisi: chizilgan shashka bayroq
    const flag = this.add.graphics();
    flag.fillStyle(0xffffff).fillRect(0, -16, 3, 32);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) flag.fillStyle((r + c) % 2 ? 0x1a1033 : 0xffffff).fillRect(3 + c * 6, -16 + r * 6, 6, 6);
    flag.lineStyle(2, 0x1a1033).strokeRect(3, -16, 24, 18);
    fix(flag.setPosition(barX + barW + 12, 44));
    const dots = this.entrants.map((e) => fix(this.add.circle(barX, 44, 10, e.runner.def.tint).setStrokeStyle(3, 0xffffff)));
    fix(this.add.rectangle(1030, 22, 150, 44, 0x1a1033, 0.85).setOrigin(1, 0).setStrokeStyle(3, 0x9b5cff));
    const timer = fix(this.add.text(955, 44, "2:00", { fontFamily: FONT, fontSize: "26px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5));
    const ranks = this.entrants.map((_, i) =>
      fix(this.add.text(30, 84 + i * 34, "", { fontFamily: FONT, fontSize: "18px", fontStyle: "800", color: "#ffffff", backgroundColor: "#1a1033cc", padding: { x: 10, y: 5 } })),
    );
    this.hud = { timer, ranks, dots, barX, barW };

  }

  // ---------- oqim ----------
  update(_now: number, deltaMs: number) {
    if (this.paused) return;
    this.clock += Math.min(deltaMs, 50);
    const time = this.clock;
    const dt = Math.min(deltaMs, 50) / 1000;
    this.water.tilePositionX += deltaMs * 0.05;
    this.updateMovers();
    this.updateHammers(time);

    for (const e of this.entrants) {
      const input = e.human ? this.input2.read(e.human) : e.bot!.think(time);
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
        if (top !== undefined) {
          r.checkpoint = { x: cp + 40, y: top };
          if (e.human && cp > LEVEL.start.x) this.fx("a-sparkle", cp + 20, top - 90, 70);
        }
      }
    }
    // suv
    if (b.bottom > WATER_Y + 30) r.respawn();
    // tikan
    for (const sp of LEVEL.spikes) {
      if (time >= r.stunUntil && b.right > sp.x + 4 && b.left < sp.x + sp.w - 4 && b.bottom > sp.y - 24 && b.bottom <= sp.y + 4) {
        this.fx("a-hit", b.center.x, b.bottom - 20, 80);
        r.hit(time, b.center.x + 10);
        this.time.delayedCall(350, () => !r.finished && r.respawn());
      }
    }
    // bolg'a
    for (const h of this.hammers) {
      const dx = b.center.x - h.head.x, dy = b.center.y - h.head.y;
      if (dx * dx + dy * dy < 56 * 56 && time >= r.stunUntil) {
        this.fx("a-hit", (b.center.x + h.head.x) / 2, (b.center.y + h.head.y) / 2, 110);
        r.hit(time, h.head.x - Math.sign(h.head.vx || 1) * 200);
      }
    }
    // tezlatkich
    for (const bo of LEVEL.boosters) {
      if (r.grounded && b.center.x > bo.x && b.center.x < bo.x + bo.w && Math.abs(b.bottom - bo.y) < 6) r.boostUntil = time + 900;
    }
    // marra
    // marra darvozasi keng (≈340px): chap ustuniga yetgan zahoti marra hisoblanadi, keyin o'yinchi to'xtaydi
    if (b.right >= LEVEL.finishX - 125) {
      e.place = this.nextPlace++;
      r.finish(time - this.startAt, e.place === 1);
      if (this.entrants.filter((x) => x.human).every((x) => x.runner.finished)) this.time.delayedCall(1200, () => this.end());
    }
    if (this.running && time - this.startAt > TIME_LIMIT) this.end();
  }

  private updateCamera() {
    if (this.split) return;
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
      const tag = e.human ? ` (${humanTag(e.human)})` : "";
      this.hud.ranks[i].setText(`${i + 1}  ${e.runner.def.name}${tag}`).setColor(e.runner.def.color);
    });
  }

  private end() {
    if (this.ended) return;
    this.ended = true;
    const order = this.standings();
    order.forEach((e, i) => e.runner.celebrate(i === 0));
    const rows = order.map((e) => ({ def: e.runner.def, human: e.human, detail: e.runner.finishTime !== null ? `{clock}${(e.runner.finishTime / 1000).toFixed(2)}` : "—" }));
    // turnirda keyingi o'yinga o'tadi, oddiy o'yinda natijalar oynasi
    endMatch(this, this.cfg, rows, this.bornAt, () => this.toMenu());
  }

  // ---------- pauza ----------
  private clock = 0;
  private paused = false;
  private pauseUi?: Phaser.GameObjects.Container;

  private onEsc() {
    if (this.ended) this.toMenu();
    else if (this.paused) this.resume();
    else this.pause();
  }

  private pause() {
    if (this.paused || this.ended) return;
    this.paused = true;
    this.physics.world.pause();
    this.time.paused = true;
    this.tweens.pauseAll();
    this.data.set("uiOpen", true);
    this.pauseUi = showPause(this, {
      resume: () => this.resume(),
      restart: () => this.scene.restart(this.cfg),
      menu: () => this.toMenu(),
    });
  }

  private resume() {
    if (!this.paused) return;
    this.paused = false;
    this.physics.world.resume();
    this.time.paused = false;
    this.tweens.resumeAll();
    this.data.set("uiOpen", false);
    this.pauseUi?.destroy();
    this.pauseUi = undefined;
  }

  /** Ilova fonga o'tsa (telefon qulflansa, boshqa oynaga o'tilsa) o'yin o'zi to'xtaydi. */
  private autoPause() {
    const h = () => !this.cfg.online && this.running && this.pause();
    this.game.events.on(Phaser.Core.Events.HIDDEN, h);
    this.game.events.on(Phaser.Core.Events.BLUR, h);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.HIDDEN, h);
      this.game.events.off(Phaser.Core.Events.BLUR, h);
    });
  }

  private toMenu() {
    if (this.cfg.online) return void onlineSession.get()?.exit();
    if (this.cfg.tour) this.scene.start("TourCup", { humans: this.cfg.humans, bots: this.cfg.bots });
    else this.scene.start("Menu", { ...this.cfg, tour: undefined });
  }
}
