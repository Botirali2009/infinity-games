import * as Phaser from "phaser";
import { endMatch } from "./finish";
import { button } from "../ui/button";
import { applyBotHandicap } from "./handicap";
import { setLocalNames } from "./names";
import { CHARACTERS, getCharacter, type CharacterDef } from "../config/characters";
import { botCount, countdown, HumanInput, pauseButton, showPause, type MatchConfig, type ResultRow } from "./match";
import { onlineSession } from "../online/session";

/** Bitta o'yinchi joyi: odam (slot 1..4) yoki bot (slot 0). */
export interface Seat {
  index: number;
  def: CharacterDef;
  human: number;
}

/**
 * Mini-o'yinlar uchun umumiy asos:
 * o'yin soati (pauzada to'xtaydi), pauza, 3-2-1, natijalar, o'yinchi joylari.
 */
export abstract class MatchScene extends Phaser.Scene {
  protected cfg!: MatchConfig;
  protected input2!: HumanInput;
  protected clock = 0;
  protected running = false;
  protected ended = false;
  protected paused = false;
  protected startAt = 0;
  private pauseUi?: Phaser.GameObjects.Container;
  /** statistika uchun: sahna boshlangan payt */
  protected bornAt = 0;

  /** gravityY: tepadan ko'rinishda 0, yon ko'rinishda (futbol) 1800 */
  constructor(key: string, gravityY = 0) {
    super({ key, physics: { arcade: { gravity: { x: 0, y: gravityY } } } });
  }

  init(data: MatchConfig) {
    this.cfg = data;
    if (!data.online) setLocalNames();
    this.bornAt = performance.now();
    this.clock = 0;
    this.running = false;
    this.ended = false;
    this.paused = false;
    this.pauseUi = undefined;
    this.fastK = 1;
    this.fastBtn = undefined;
    this.watchAcc = 0;
  }

  /* ---------- tezlashtirish: odamlar chiqib ketib, faqat botlar qolganda ---------- */
  private fastK = 1;
  private fastBtn?: Phaser.GameObjects.Container;
  private watchAcc = 0;

  /**
   * O'yinchilar ro'yxati (seat + out/alive) bo'lgan maydonlarni topib, odamlar hammasi chiqib ketganini aniqlaydi.
   * Mini-o'yinlarning har biri shu ko'rinishda saqlaydi, shuning uchun alohida yozish shart emas.
   */
  private humansOut(): boolean {
    for (const v of Object.values(this as unknown as Record<string, unknown>)) {
      if (!Array.isArray(v) || !v.length) continue;
      const first = v[0] as { seat?: { human?: number }; out?: boolean; alive?: boolean };
      if (!first || typeof first !== "object" || !first.seat || (!("out" in first) && !("alive" in first))) continue;
      const isOut = (x: { out?: boolean; alive?: boolean }) => ("out" in x ? !!x.out : !x.alive);
      const list = v as { seat: { human: number }; out?: boolean; alive?: boolean }[];
      const humans = list.filter((x) => x.seat.human);
      if (!humans.length) return false;
      return humans.every(isOut) && list.some((x) => !x.seat.human && !isOut(x));
    }
    return false;
  }

  private setSpeed(k: number) {
    this.fastK = k;
    // sahna yopilayotganda fizika dunyosi allaqachon o'chgan bo'lishi mumkin
    if (this.physics?.world) this.physics.world.timeScale = 1 / k;
    this.time.timeScale = k;
    this.tweens.timeScale = k;
    this.anims.globalTimeScale = k;
  }

  private watchFast(deltaMs: number) {
    this.watchAcc += deltaMs;
    if (this.watchAcc < 500 || this.fastBtn || this.ended || !this.running) return;
    this.watchAcc = 0;
    if (!this.humansOut()) return;
    const label = () => (this.fastK > 1 ? "ODDIY TEZLIK" : "TEZLASHTIRISH");
    const toggle = () => {
      this.setSpeed(this.fastK > 1 ? 1 : 4);
      const t = this.fastBtn?.getByName("label") as Phaser.GameObjects.Text | null;
      t?.setText(label());
    };
    this.fastBtn = button(this, 640, 660, label(), toggle, { w: 300, h: 54, color: 0x1769ff, hint: "F" });
    this.fastBtn.setDepth(250);
    this.input.keyboard?.on("keydown-F", toggle);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.setSpeed(1));
  }

  /** 4 ta joy: avval odamlar, keyin bo'sh personajlar botlarga. */
  protected seats(total = 4): Seat[] {
    const humans = this.cfg.humans.map((id, i) => ({ index: i, def: getCharacter(id), human: i + 1 }));
    const taken = new Set(this.cfg.humans);
    const bots = CHARACTERS.filter((c) => !taken.has(c.id))
      .slice(0, botCount(this.cfg, total))
      .map((def, k) => ({ index: humans.length + k, def, human: 0 }));
    return [...humans, ...bots];
  }

  protected setupMatch(pause: { x: number; y: number }) {
    this.data.set("uiOpen", false);
    this.input2 = new HumanInput(this, this.cfg, () => this.onEsc(), this.cfg.humans.map(getCharacter));
    pauseButton(this, pause.x, pause.y, () => (this.paused ? this.resume() : this.pause()));
    // onlaynda boshqalar o'ynayapti — host oynasi fonga o'tsa ham o'yin to'xtamaydi
    const h = () => !this.cfg.online && this.running && this.pause();
    this.game.events.on(Phaser.Core.Events.HIDDEN, h);
    this.game.events.on(Phaser.Core.Events.BLUR, h);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.HIDDEN, h);
      this.game.events.off(Phaser.Core.Events.BLUR, h);
    });
    countdown(this, () => {
      applyBotHandicap(this, this.cfg.difficulty, this.cfg.humans);
      this.running = true;
      this.startAt = this.clock;
      this.onGo();
    });
  }

  /** START! dan keyin chaqiriladi. */
  protected onGo() {}

  /** Kadr boshida: o'yin soati. Pauzada null. */
  protected tick(deltaMs: number): number | null {
    if (this.paused) return null;
    this.watchFast(deltaMs);
    this.clock += Math.min(deltaMs, 50) * this.fastK;
    return this.clock;
  }

  protected elapsed() {
    return this.running ? this.clock - this.startAt : 0;
  }

  protected finish(rows: ResultRow[]) {
    if (this.ended) return;
    this.ended = true;
    this.setSpeed(1);
    this.fastBtn?.destroy();
    endMatch(this, this.cfg, rows, this.bornAt, () => this.toMenu());
  }

  protected onEsc() {
    if (this.ended) this.toMenu();
    else if (this.paused) this.resume();
    else this.pause();
  }

  protected pause() {
    if (this.paused || this.ended) return;
    this.paused = true;
    this.physics.world.pause();
    this.time.paused = true;
    this.tweens.pauseAll();
    this.data.set("uiOpen", true);
    this.pauseUi = showPause(this, { resume: () => this.resume(), restart: () => this.scene.restart(this.cfg), menu: () => this.toMenu() });
  }

  protected resume() {
    if (!this.paused) return;
    this.paused = false;
    this.physics.world.resume();
    this.time.paused = false;
    this.tweens.resumeAll();
    this.data.set("uiOpen", false);
    this.pauseUi?.destroy();
    this.pauseUi = undefined;
  }

  protected toMenu() {
    if (this.cfg.online) return onlineSession.get()?.exit();
    // turnirdan chiqilsa — turnir sozlash sahifasiga, oddiy o'yindan — o'yin sozlashga
    if (this.cfg.tour) this.scene.start("TourSetup", { ...this.cfg, tour: undefined, size: this.cfg.tour.size, mode: this.cfg.tour.mode });
    else this.scene.start("Setup", this.cfg);
  }
}
