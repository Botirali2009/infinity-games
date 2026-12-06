import * as Phaser from "phaser";
import { endMatch } from "../../core/finish";
import { applyBotHandicap } from "../../core/handicap";
import { humanTag, setLocalNames } from "../../core/names";
import { onlineSession } from "../../online/session";
import { CHARACTERS, getCharacter, type CharacterId } from "../../config/characters";
import { botCount, countdown, HumanInput, pauseButton, showPause, type MatchConfig, botSkill } from "../../core/match";
import { Runner, type InputState } from "../../core/Runner";
import { RIG_METRICS } from "../../config/rig.generated";
import { FONT } from "../../ui/button";

/**
 * BOUNCE ARENA: bitta ekranli arena. 60 soniyada eng ko'p tanga yig'gan yutadi.
 * Batutlar baland uchiradi, raqibning boshiga sakrasang u bitta tangasini tushirib yuboradi.
 */

const W = 1280;
const FLOOR = 640;
const ROUND_MS = 60_000;
const TRAMPOLINE_VY = -1250;
const STOMP_VY = -760;
const COINS_ON_FIELD = 4;
const MAX_DROPPED = 3;
const CONVEYOR_SPEED = 150;
/** ko'k strelkali (metall) platformalar — konveyer, strelka yo'nalishida olib ketadi */
const CONVEYOR = (i: number) => i % 2 === 1;

const PLATFORMS = [
  { x: 290, y: 480, w: 240 },
  { x: 750, y: 480, w: 240 },
  { x: 520, y: 340, w: 240 },
  { x: 100, y: 230, w: 210 },
  { x: 970, y: 230, w: 210 },
  { x: 540, y: 175, w: 200 },
];
const TRAMPOLINES = [
  { x: 120, w: 130 },
  { x: 1030, w: 130 },
];
// tanga chiqadigan joylar (platformalar ustida va pol bo'ylab)
const SPOTS = [
  ...PLATFORMS.flatMap((p) => [
    { x: p.x + p.w * 0.3, y: p.y - 40 },
    { x: p.x + p.w * 0.7, y: p.y - 40 },
  ]),
  { x: 400, y: FLOOR - 40 },
  { x: 640, y: FLOOR - 40 },
  { x: 880, y: FLOOR - 40 },
  { x: 185, y: 380 },
  { x: 1095, y: 380 },
];

interface Player {
  runner: Runner;
  human: 0 | 1 | 2;
  score: number;
  bot?: ArenaBot;
}

interface Coin {
  x: number;
  y: number;
  value: number;
  sprite: Phaser.GameObjects.Container;
  /** raqibdan tushgan tanga: olinganda o'rniga yangisi chiqmaydi */
  dropped: boolean;
}

export class BounceArenaScene extends Phaser.Scene {
  private cfg!: MatchConfig;
  private players: Player[] = [];
  private coins: Coin[] = [];
  private human!: HumanInput;
  private running = false;
  private ended = false;
  private startAt = 0;
  private hud!: { timer: Phaser.GameObjects.Text; scores: Phaser.GameObjects.Text[] };

  constructor() {
    super("BounceArena");
  }

  private bornAt = 0;

  init(data: MatchConfig) {
    this.cfg = data;
    if (!data.online) setLocalNames();
    this.bornAt = performance.now();
    this.players = [];
    this.coins = [];
    this.running = false;
    this.ended = false;
    this.clock = 0;
    this.paused = false;
    this.pauseUi = undefined;
  }

  create() {
    this.data.set("uiOpen", false);
    this.physics.world.setBounds(0, -600, W, 720 + 600);
    this.drawArena();
    const solids = this.buildSolids();
    this.buildPlayers(solids);
    this.buildHud();
    this.human = new HumanInput(this, this.cfg, () => this.onEsc(), (this.cfg.mode === "duo" ? [this.cfg.p1, this.cfg.p2] : [this.cfg.p1]).map(getCharacter));
    pauseButton(this, 968, 40, () => (this.paused ? this.resume() : this.pause()));
    this.autoPause();
    for (let i = 0; i < COINS_ON_FIELD; i++) this.spawnCoin();
    countdown(this, () => {
      applyBotHandicap(this, this.cfg.difficulty, this.cfg.humans);
      this.running = true;
      this.startAt = this.clock;
      this.players.forEach((p) => (p.runner.frozen = false));
    });
  }

  // ---------- arena ----------
  private drawArena() {
    const bg = this.add.image(640, 360, "bg").setDepth(-20);
    bg.setScale(Math.max(W / bg.width, 720 / bg.height));
    this.add.rectangle(0, 0, W, 720, 0x0b1a3a, 0.18).setOrigin(0).setDepth(-19);
    // pol
    this.add.tileSprite(0, FLOOR + 72, W, 80, "a-dirt").setOrigin(0).setDepth(1);
    this.add.tileSprite(0, FLOOR - 6, W, 89, "a-ground_m").setOrigin(0).setDepth(2);
    // platformalar
    PLATFORMS.forEach((p, i) => {
      this.add.image(p.x + p.w / 2, p.y - 4, CONVEYOR(i) ? "a-metal" : "a-plank").setOrigin(0.5, 0).setDisplaySize(p.w + 10, 38).setDepth(2);
    });
    // batutlar (prujinalar)
    for (const t of TRAMPOLINES) {
      for (let k = 0; k < 2; k++) {
        this.add.image(t.x + t.w * (0.25 + k * 0.5), FLOOR + 4, "a-spring").setOrigin(0.5, 1).setDisplaySize(t.w / 2 + 6, 48).setDepth(3);
      }
    }
    // bezak
    this.add.image(40, FLOOR + 4, "a-plant").setOrigin(0.5, 1).setScale(0.7).setDepth(3);
    this.add.image(W - 40, FLOOR + 4, "a-plant").setOrigin(0.5, 1).setScale(0.7).setFlipX(true).setDepth(3);
    this.add.image(560, FLOOR + 4, "a-bush").setOrigin(0.5, 1).setScale(0.45).setDepth(3);
    this.add.image(760, FLOOR + 4, "a-mushroom").setOrigin(0.5, 1).setScale(0.55).setDepth(3);
  }

  private buildSolids() {
    const group = this.physics.add.staticGroup();
    const add = (x: number, y: number, w: number, h: number, oneWay: boolean) => {
      const r = this.add.rectangle(x + w / 2, y + h / 2, w, h).setVisible(false);
      group.add(r);
      const b = r.body as Phaser.Physics.Arcade.StaticBody;
      if (oneWay) {
        b.checkCollision.down = false;
        b.checkCollision.left = false;
        b.checkCollision.right = false;
      }
    };
    add(-50, FLOOR, W + 100, 200, false);
    add(-60, -600, 60, 1400, false);
    add(W, -600, 60, 1400, false);
    for (const p of PLATFORMS) add(p.x, p.y, p.w, 18, true);
    return group;
  }

  private buildPlayers(solids: Phaser.Physics.Arcade.StaticGroup) {
    const humans: { id: CharacterId; slot: 1 | 2 }[] = [{ id: this.cfg.p1, slot: 1 }];
    if (this.cfg.mode === "duo") humans.push({ id: this.cfg.p2, slot: 2 });
    const taken = new Set(humans.map((h) => h.id));
    const bots = CHARACTERS.filter((c) => !taken.has(c.id)).slice(0, botCount({ humans: humans.map((h) => h.id), bots: this.cfg.bots }));
    const all = [...humans.map((h) => ({ id: h.id, human: h.slot as 0 | 1 | 2 })), ...bots.map((b) => ({ id: b.id, human: 0 as const }))];
    const xs = [360, 920, 560, 720];
    all.forEach((e, i) => {
      const tag = e.human ? humanTag(e.human) : getCharacter(e.id).name;
      const runner = new Runner(this, getCharacter(e.id), xs[i], FLOOR - 41, tag);
      runner.facing = xs[i] < W / 2 ? 1 : -1;
      this.physics.add.collider(runner.zone, solids);
      const p: Player = { runner, human: e.human, score: 0 };
      if (!e.human) p.bot = new ArenaBot(p, () => this.coins, () => this.players, botSkill(this.cfg, i));
      this.players.push(p);
    });
  }

  private buildHud() {
    const n = this.players.length;
    const scores = this.players.map((p, i) => {
      const x = 640 + (i - (n - 1) / 2) * 150;
      this.add.rectangle(x, 40, 136, 52, 0x1a1033, 0.88).setStrokeStyle(3, p.runner.def.tint).setDepth(100);
      const m = RIG_METRICS[p.runner.def.id].body;
      this.add.image(x - 46, 40, `${p.runner.def.id}-body`).setOrigin(m.cx / m.w, m.cy / m.h).setScale(18 / m.r).setDepth(101);
      this.add.text(x - 20, 28, p.human ? humanTag(p.human) : p.runner.def.name, { fontFamily: FONT, fontSize: "12px", fontStyle: "900", color: p.runner.def.color }).setDepth(101);
      return this.add.text(x - 20, 40, "0", { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: "#ffffff" }).setDepth(101);
    });
    this.add.rectangle(1110, 18, 110, 44, 0x1a1033, 0.88).setOrigin(1, 0).setStrokeStyle(3, 0x9b5cff).setDepth(100);
    const timer = this.add.text(1055, 40, "1:00", { fontFamily: FONT, fontSize: "26px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setDepth(101);
    this.add.text(24, 26, "BOUNCE ARENA", { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color: "#ffffff", stroke: "#3d2280", strokeThickness: 6 }).setDepth(100);
    this.hud = { timer, scores };
  }

  // ---------- tangalar ----------
  private spawnCoin(at?: { x: number; y: number }) {
    if (!at && this.coins.filter((c) => !c.dropped).length >= COINS_ON_FIELD) return;
    if (at && this.coins.filter((c) => c.dropped).length >= MAX_DROPPED) return;
    // o'yinchi turgan joyga va boshqa tanga ustiga chiqmaydi
    const free = SPOTS.filter(
      (s) => !this.coins.some((c) => Math.abs(c.x - s.x) < 50 && Math.abs(c.y - s.y) < 50) && !this.players.some((p) => Math.hypot(p.runner.body.center.x - s.x, p.runner.body.center.y - s.y) < 110),
    );
    const spot = at ?? Phaser.Utils.Array.GetRandom(free.length ? free : SPOTS);
    const star = !at && Math.random() < 0.12 && !this.coins.some((c) => c.value > 1);
    const value = star ? 3 : 1;
    const img = this.add.image(0, 0, star ? "a-star" : "a-coin");
    img.setScale((star ? 44 : 34) / img.height);
    const sprite = this.add.container(spot.x, spot.y, [img]).setDepth(8).setScale(0);
    this.tweens.add({ targets: sprite, scale: 1, duration: 220, ease: "Back.out" });
    this.tweens.add({ targets: sprite, y: spot.y - 8, duration: 700, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    this.coins.push({ x: spot.x, y: spot.y, value, sprite, dropped: !!at });
  }

  private collect(p: Player, c: Coin) {
    this.coins = this.coins.filter((x) => x !== c);
    c.sprite.destroy();
    p.score += c.value;
    const sp = this.add.image(c.x, c.y, "a-sparkle").setDepth(20).setScale(0.4);
    this.tweens.add({ targets: sp, scale: 0.9, alpha: 0, duration: 350, onComplete: () => sp.destroy() });
    this.floatText(c.x, c.y, `+${c.value}`, p.runner.def.color);
    if (!c.dropped) this.time.delayedCall(700, () => !this.ended && this.spawnCoin());
  }

  private floatText(x: number, y: number, s: string, color: string) {
    const t = this.add.text(x, y, s, { fontFamily: FONT, fontSize: "26px", fontStyle: "900", color, stroke: "#1a1033", strokeThickness: 6 }).setOrigin(0.5).setDepth(50);
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, duration: 700, onComplete: () => t.destroy() });
  }

  // ---------- kadr ----------
  update(_now: number, deltaMs: number) {
    if (this.paused) return;
    this.clock += Math.min(deltaMs, 50);
    const time = this.clock;
    const dt = Math.min(deltaMs, 50) / 1000;
    const idle: InputState = { left: false, right: false, jump: false };
    for (const p of this.players) {
      const input = !this.running || this.ended ? idle : p.human ? this.human.read(p.human) : p.bot!.think(time);
      p.runner.update(time, dt, input);
      // konveyer
      const b = p.runner.body;
      if (p.runner.grounded) {
        PLATFORMS.forEach((pl, i) => {
          if (CONVEYOR(i) && Math.abs(b.bottom - pl.y) < 6 && b.center.x > pl.x && b.center.x < pl.x + pl.w) b.position.x += CONVEYOR_SPEED * dt;
        });
      }
    }
    if (!this.running || this.ended) return;

    for (const p of this.players) {
      const b = p.runner.body;
      // batut
      if (p.runner.grounded && b.bottom >= FLOOR - 2 && TRAMPOLINES.some((t) => b.center.x > t.x + 6 && b.center.x < t.x + t.w - 6)) {
        p.runner.launch(time, TRAMPOLINE_VY);
      }
      // tanga
      for (const c of [...this.coins]) {
        const dx = b.center.x - c.x, dy = b.center.y - c.y;
        if (dx * dx + dy * dy < 48 * 48) this.collect(p, c);
      }
    }
    this.stomps(time);

    const left = Math.max(0, ROUND_MS - (time - this.startAt));
    const s = Math.ceil(left / 1000);
    this.hud.timer.setText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`).setColor(s <= 10 ? "#ff6b6b" : "#ffffff");
    this.players.forEach((p, i) => this.hud.scores[i].setText(String(p.score)));
    if (left <= 0) this.end();
  }

  /** Raqibning boshiga tushish: tepadagi sakraydi, pastdagi gangib, bitta tangasini tushiradi. */
  private stomps(time: number) {
    for (const a of this.players) {
      const ab = a.runner.body;
      if (ab.velocity.y < 120) continue;
      for (const v of this.players) {
        // urilgandan keyin 1.5 s qayta urib bo'lmaydi
        if (v === a || time < v.runner.stunUntil + 800) continue;
        const vb = v.runner.body;
        const overX = Math.abs(ab.center.x - vb.center.x) < 38;
        const onHead = ab.bottom >= vb.top - 4 && ab.bottom <= vb.top + 24;
        if (!overX || !onHead) continue;
        a.runner.launch(time, STOMP_VY);
        v.runner.stunUntil = time + 700;
        v.runner.body.setVelocityX(0);
        this.cameras.main.shake(90, 0.004);
        if (v.score > 0) {
          v.score -= 1;
          this.floatText(vb.center.x, vb.top - 20, "-1", "#ff6b6b");
          this.spawnCoin({ x: Phaser.Math.Clamp(vb.center.x + Phaser.Math.Between(-90, 90), 40, W - 40), y: Math.min(vb.top - 30, FLOOR - 40) });
        }
      }
    }
  }

  private end() {
    if (this.ended) return;
    this.ended = true;
    const order = [...this.players].sort((a, b) => b.score - a.score);
    order.forEach((p, i) => p.runner.celebrate(i === 0 || p.score === order[0].score));
    const rows = order.map((p) => ({ def: p.runner.def, human: p.human, detail: `{coin}${p.score}` }));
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

/** Arena boti: eng yaqin tangaga boradi, baland joyga batut orqali chiqadi, imkon bo'lsa boshga sakraydi. */
class ArenaBot {
  private next = 0;
  private plan: InputState = { left: false, right: false, jump: false };
  private jumpUntil = 0;

  constructor(
    private me: Player,
    private coins: () => Coin[],
    private players: () => Player[],
    private skill: number,
  ) {}

  think(time: number): InputState {
    if (time < this.next) return { ...this.plan, jump: time < this.jumpUntil };
    this.next = time + 60 + (1 - this.skill) * 140 * Math.random();
    const r = this.me.runner;
    const b = r.body;
    const x = b.center.x, feet = b.bottom;

    // nishon: eng arzon tanga (balandlik qimmatroq)
    const list = this.coins();
    let target = list[0];
    let best = Infinity;
    for (const c of list) {
      const cost = Math.abs(c.x - x) + Math.max(0, feet - c.y) * 1.6 - (c.value > 1 ? 200 : 0);
      if (cost < best) {
        best = cost;
        target = c;
      }
    }
    let tx = target ? target.x : W / 2;
    const rise = target ? feet - target.y : 0;
    let jump = false;

    // juda baland: batutga boramiz
    if (target && rise > 230 && r.grounded && feet >= FLOOR - 2) {
      const t = TRAMPOLINES.reduce((a, c) => (Math.abs(c.x + c.w / 2 - x) < Math.abs(a.x + a.w / 2 - x) ? c : a));
      tx = t.x + t.w / 2;
    } else if (target && r.grounded && rise > 40 && Math.abs(target.x - x) < 170) {
      jump = true;
    }

    // havodagi pastda turgan raqib → boshiga tushish
    if (!r.grounded && b.velocity.y > 0 && Math.random() < this.skill) {
      const prey = this.players().find((p) => p !== this.me && p.runner.body.top > feet && p.runner.body.top - feet < 160 && Math.abs(p.runner.body.center.x - x) < 120);
      if (prey) tx = prey.runner.body.center.x;
    }

    if (r.body.blocked.left || r.body.blocked.right) jump = true;
    if (Math.random() < 0.01) jump = true;

    const dx = tx - x;
    this.plan = { left: dx < -14, right: dx > 14, jump: false };
    if (jump && r.grounded) this.jumpUntil = time + 260;
    return { ...this.plan, jump: time < this.jumpUntil };
  }
}
