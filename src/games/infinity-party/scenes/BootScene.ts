import * as Phaser from "phaser";
import { makeStripeTexture } from "../ui/stripebar";

/** Eng birinchi sahna: global sozlamalar va yuklash ekrani uchun poster, keyin PreloadScene. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super("Boot");
  }

  preload() {
    this.load.image("title", "/party/preview/title.jpg");
  }

  async create() {
    this.input.keyboard?.addCapture("SPACE,UP,DOWN,LEFT,RIGHT");
    makeStripeTexture(this);
    try {
      await Promise.all(["900 24px Rubik", "italic 900 24px Rubik"].map((font) => document.fonts.load(font)));
    } catch {
      // The system fallback remains available when storage or the font request fails.
    }
    if (this.sys.isActive()) this.scene.start("Preload");
  }
}
