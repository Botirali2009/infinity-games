import * as Phaser from "phaser";
import { MASTER_PARTS } from "../config/characters";

/** Assetlarni yuklaydi va haqiqiy yuklanish foizini ko'rsatadi. */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super("Preload");
  }

  preload() {
    const { width, height } = this.scale;
    const barW = 420;
    const x = (width - barW) / 2;
    const y = height / 2;

    this.add.text(width / 2, y - 48, "INFINITY PARTY", { fontFamily: "system-ui, sans-serif", fontSize: "36px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
    this.add.rectangle(x, y, barW, 14, 0x1d2540).setOrigin(0, 0.5);
    const fill = this.add.rectangle(x, y, 1, 14, 0x1769ff).setOrigin(0, 0.5);
    const label = this.add.text(width / 2, y + 30, "0%", { fontFamily: "system-ui, sans-serif", fontSize: "16px", color: "#8f9bbf" }).setOrigin(0.5);

    this.load.on("progress", (p: number) => {
      fill.width = Math.max(1, barW * p);
      label.setText(`${Math.round(p * 100)}%`);
    });
    this.load.on("loaderror", (file: Phaser.Loader.File) => {
      label.setText(`Yuklanmadi: ${file.key}`).setColor("#ff6b6b");
    });

    this.load.image("bolt-body", MASTER_PARTS.body);
    this.load.image("bolt-glove", MASTER_PARTS.glove);
    this.load.image("bolt-shoe", MASTER_PARTS.shoe);
  }

  create() {
    this.scene.start("Menu");
  }
}
