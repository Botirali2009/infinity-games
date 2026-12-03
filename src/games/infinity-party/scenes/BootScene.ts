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

  create() {
    this.input.keyboard?.addCapture("SPACE,UP,DOWN,LEFT,RIGHT");
    makeStripeTexture(this);
    this.scene.start("Preload");
  }
}
