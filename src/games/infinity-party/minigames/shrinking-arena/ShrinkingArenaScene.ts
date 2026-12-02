import * as Phaser from "phaser";
import { ISLAND, SumoPushScene } from "../sumo-push/SumoPushScene";

/**
 * SHRINKING ARENA (tepadan): Sumo qoidalari, lekin xavfsiz doira asta kichrayadi.
 * Qizil chiziqdan tashqari — yiqilish. Har kimda 3 jon. Oxirgi qolgan yutadi.
 */

const SHRINK_FROM = ISLAND.r;
const SHRINK_TO = 92;
const SHRINK_MS = 55_000;
const SHRINK_DELAY = 4000;

export class ShrinkingArenaScene extends SumoPushScene {
  private g!: Phaser.GameObjects.Graphics;

  constructor() {
    super("ShrinkingArena");
    this.startLives = 3;
  }

  create() {
    super.create();
    this.g = this.add.graphics().setDepth(15);
    this.draw();
  }

  protected radius() {
    const t = Phaser.Math.Clamp((this.elapsed() - SHRINK_DELAY) / SHRINK_MS, 0, 1);
    return SHRINK_FROM + (SHRINK_TO - SHRINK_FROM) * Phaser.Math.Easing.Sine.InOut(t);
  }

  protected onFrame() {
    this.draw();
  }

  private draw() {
    const r = this.radius();
    const g = this.g;
    g.clear();
    if (r >= SHRINK_FROM - 1) return;
    // tashqi qism qorong'i, chegarada miltillovchi qizil chiziq
    const band = 420;
    g.lineStyle(band, 0x12061f, 0.6).strokeEllipse(ISLAND.x, ISLAND.y, (r + band / 2) * 2, ((r + band / 2) * 2) / 1.12);
    const pulse = 0.6 + Math.sin(this.time.now / 140) * 0.3;
    g.lineStyle(6, 0xff3b3b, pulse).strokeEllipse(ISLAND.x, ISLAND.y, r * 2, (r * 2) / 1.12);
  }
}
