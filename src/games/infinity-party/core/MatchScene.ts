import * as Phaser from "phaser";
import { recordMatch } from "./record";
import { setLocalNames } from "./names";
import { CHARACTERS, getCharacter, type CharacterDef } from "../config/characters";
import { countdown, HumanInput, pauseButton, SCENE_OF, showPause, showResults, type MatchConfig, type ResultRow } from "./match";
import { addResult, showTourStep } from "./tournament";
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
  }

  /** 4 ta joy: avval odamlar, keyin bo'sh personajlar botlarga. */
  protected seats(total = 4): Seat[] {
    const humans = this.cfg.humans.map((id, i) => ({ index: i, def: getCharacter(id), human: i + 1 }));
    const taken = new Set(this.cfg.humans);
    const bots = CHARACTERS.filter((c) => !taken.has(c.id))
      .slice(0, Math.max(0, total - humans.length))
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
    this.clock += Math.min(deltaMs, 50);
    return this.clock;
  }

  protected elapsed() {
    return this.running ? this.clock - this.startAt : 0;
  }

  protected finish(rows: ResultRow[]) {
    recordMatch(this.cfg, rows, this.bornAt);
    if (this.ended) return;
    this.ended = true;
    const tour = this.cfg.tour;
    if (tour) {
      const after = addResult(tour, rows);
      let moved = false;
      const next = () => {
        if (moved) return;
        moved = true;
        if (after.index >= after.games.length) this.scene.start("TourResults", { ...this.cfg, tour: after });
        else {
          const game = after.games[after.index];
          this.scene.start(SCENE_OF[game]!, { ...this.cfg, game, tour: after });
        }
      };
      showTourStep(this, rows, tour, after, this.cfg.humans, next, () => this.toMenu());
      return;
    }
    showResults(this, rows, this.cfg.humans.length > 1 ? "duo" : "solo", () => this.scene.restart(this.cfg), () => this.toMenu());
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
