import * as Phaser from "phaser";
import { CHARACTERS, partsFor } from "../config/characters";
import { MINI_GAMES } from "../config/minigames";
import { makeIcons } from "../core/icons";
import { startOnline } from "../online/start";

/** scripts/party_assets.py kesib chiqargan elementlar */
const ASSETS = ["ground_l", "ground_m", "ground_r", "dirt", "island", "plank", "metal", "spikes", "coin", "star", "speed", "spring", "flag", "finish", "bush", "plant", "mushroom", "rock", "dust", "hit", "sparkle", "crate"];

/** scripts/party_sheets.py kesgan tepadan ko'rinishli assetlar (faqat ishlatilayotganlari) */
const TD: Record<string, string[]> = {
  chicken: ["arena", "chicken", "gold", "tree", "pen_blue", "pen_red", "pen_yellow", "pen_green", "log", "hay", "feathers"],
  paint: ["tile", "tile_blue", "tile_red", "tile_yellow", "tile_green", "splat_blue", "splat_red", "splat_yellow", "splat_green", "bucket", "roller"],
  sumo: ["arena", "bomb"],
  football: ["ball", "goal", "field"],
  rally: ["kart_blue", "kart_red", "kart_yellow", "kart_green", "tires", "cone", "boost", "oil", "bush", "crate", "finish"],
  rtiles: ["straight", "curve", "grass"],
  tank: ["hull_blue", "hull_red", "hull_yellow", "hull_green", "tur_blue", "tur_red", "tur_yellow", "tur_green", "shell", "flash", "boom", "scorch", "crate", "brick", "steel", "bush", "p_shield", "p_speed", "p_triple", "p_heart", "mine"],
};

/** scripts/party_new_assets.py kesgan yangi o'yin assetlari: kalit `<o'yin>-<nom>` */
const NEW: Record<string, string[]> = {
  pirate: ["island", "cannon_blue", "cannon_red", "cannon_yellow", "cannon_green", "cannonball", "splash"],
  fishing: ["dock", "rod", "fish_blue", "fish_orange", "fish_green", "fish_gold", "fish_pink", "boot", "bubbles"],
  balloon: ["balloon_blue", "balloon_red", "balloon_yellow", "balloon_green", "balloon_purple", "balloon_gold", "pop", "bomb"],
  basketball: ["ball", "hoop"],
  rocket: ["rocket_blue", "rocket_red", "rocket_yellow", "rocket_green", "asteroid_big", "asteroid_mid", "asteroid_small", "star"],
  mole: ["hole", "mole", "mole_gold", "bomb", "hammer"],
};
const NEW_BG: [string, string][] = [
  ["pirate-water", "/party/pirate/water.jpg"],
  ["fishing-lake", "/party/fishing/lake_bg.jpg"],
  ["basketball-floor", "/party/basketball/floor.jpg"],
  ["basketball-arena", "/party/basketball/arena_bg.jpg"],
  ["rocket-space", "/party/rocket/space.jpg"],
];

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

    for (const c of CHARACTERS) {
      const p = partsFor(c.id);
      this.load.image(`${c.id}-body`, p.body);
      this.load.image(`${c.id}-glove`, p.glove);
      this.load.image(`${c.id}-shoe`, p.shoe);
    }
    this.load.image("poster", "/party/preview/poster.jpg");
    this.load.image("bg", "/party/assets/bg.jpg");
    for (const t of ["grass", "dirt", "sand", "concrete"]) this.load.image(`td-tile-${t}`, `/party/td/tiles/${t}.png`);
    this.load.image("td-paint-bg", "/party/td/paint/bg.jpg");
    this.load.image("td-football-bg", "/party/td/football/bg.jpg");
    for (const k of ASSETS) this.load.image(`a-${k}`, `/party/assets/${k}.png`);
    for (const [dir, names] of Object.entries(TD)) for (const n of names) this.load.image(`td-${dir}-${n}`, `/party/td/${dir}/${n}.png`);
    for (const c of CHARACTERS) for (const part of ["body", "glove", "shoe"]) this.load.image(`td-${c.id}-${part}`, `/party/td/char_${c.id}/${part}.png`);
    for (const [dir, names] of Object.entries(NEW)) for (const n of names) this.load.image(`${dir}-${n}`, `/party/${dir}/${n}.png`);
    for (const [k, url] of NEW_BG) this.load.image(k, url);
    for (const c of CHARACTERS) this.load.image(`lobby-${c.id}`, `/party/lobby/${c.id}.png`);
    for (const g of MINI_GAMES) this.load.image(`thumb-${g.id}`, `/party/thumbs/${g.id}.jpg`);
  }

  create() {
    makeIcons(this);
    if (!startOnline(this)) this.scene.start("Menu");
  }
}
