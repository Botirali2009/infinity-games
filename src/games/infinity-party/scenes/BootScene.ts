import * as Phaser from "phaser";

/** Eng birinchi sahna: global sozlamalar, keyin darhol PreloadScene. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super("Boot");
  }

  create() {
    this.input.keyboard?.addCapture("SPACE,UP,DOWN,LEFT,RIGHT");
    this.scene.start("Preload");
  }
}
