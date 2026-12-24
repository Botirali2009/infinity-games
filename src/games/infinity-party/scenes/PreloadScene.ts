import * as Phaser from "phaser";
import { CHARACTERS, partsFor } from "../config/characters";
import { MINI_GAMES } from "../config/minigames";
import { SHOP_ITEMS } from "../core/shop";
import { makeIcons } from "../core/icons";
import { startOnline } from "../online/start";
import { stream } from "../online/net";
import { onlineSession } from "../online/session";
import { FONT } from "../ui/button";
import { StripeBar } from "../ui/stripebar";

const TIPS = [
  "Turnirda har o'yindagi o'rin uchun ochko yig'iladi",
  "Telefonda joystik barmog'ingiz turgan joyda paydo bo'ladi",
  "Do'stingizga 6 belgili xona kodini yuboring",
  "Bir kompyuterda 4 kishigacha o'ynash mumkin",
  "Pauza: Esc yoki tepadagi tugma",
];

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
  tank: ["hull_blue", "hull_red", "hull_yellow", "hull_green", "tur_blue", "tur_red", "tur_yellow", "tur_green", "shell", "flash", "boom", "scorch", "crate", "brick", "steel", "bush", "p_shield", "p_speed", "p_triple", "p_heart", "mine", "water"],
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
  constructor(private readonly mode?: "local", private readonly onReady?: () => void) {
    super("Preload");
  }

  preload() {
    // poster Boot'da yuklangan: yuklash ekrani darhol chiroyli ko'rinadi
    const bg = this.add.image(640, 360, "title");
    bg.setScale(Math.max(1280 / bg.width, 720 / bg.height));
    this.tweens.add({ targets: bg, scale: bg.scale * 1.05, duration: 9000, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    const shade = this.add.graphics();
    shade.fillGradientStyle(0x0b0620, 0x0b0620, 0x0b0620, 0x0b0620, 0, 0, 0.92, 0.92).fillRect(0, 440, 1280, 280);

    const bar = new StripeBar(this, 640, 632, 560, 30, 0x2ecc40).setValue(0.3, true);
    const pct = this.add.text(640, 590, "YUKLANMOQDA 30%", { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: "#ffffff", stroke: "#1a1033", strokeThickness: 6 }).setOrigin(0.5);
    const tip = this.add.text(640, 684, TIPS[Math.floor(Math.random() * TIPS.length)], { fontFamily: FONT, fontSize: "17px", fontStyle: "700", color: "#d8d4ff" }).setOrigin(0.5);
    this.time.addEvent({ delay: 3200, loop: true, callback: () => tip.setText(TIPS[Math.floor(Math.random() * TIPS.length)]) });

    // onlayn mehmon: yuklanish foizini xona egasiga yuborib turadi
    const guest = onlineSession.get()?.role === "guest";
    let sent = -1;
    const report = () => this.game.canvas.dispatchEvent(new Event("party:load", { bubbles: true }));
    report();
    this.load.on("progress", (p: number) => {
      report();
      // sayt sahifasidagi birinchi bosqich (dvigatel) ~30% gacha to'ldirgan: chiziq orqaga qaytmasin
      bar.setValue(0.3 + p * 0.7);
      pct.setText(`YUKLANMOQDA ${Math.round(30 + p * 70)}%`);
      const q = Math.floor(p * 20) * 5;
      if (guest && q !== sent) {
        sent = q;
        stream.guest({ type: "load", p: q });
      }
    });
    this.load.on("loaderror", (file: Phaser.Loader.File) => {
      pct.setText(`Yuklanmadi: ${file.key}`).setColor("#ff6b6b");
    });

    for (const c of CHARACTERS) {
      const p = partsFor(c.id);
      this.load.image(`${c.id}-body`, p.body);
      this.load.image(`${c.id}-glove`, p.glove);
      this.load.image(`${c.id}-shoe`, p.shoe);
    }
    for (const k of ["cup-random", "cup-champ", "cup-teams", "cup-tank", "tomato", "splat", "gift", "wheel", "speaker", "music", "gear"]) this.load.image(`ui-${k}`, `/party/ui/${k}.png`);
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
    for (const id of ["hat_cap", "hat_headphones", "hat_viking", "hat_wizard", "hat_astronaut"]) {
      this.load.image(`shop-preview-${id}`, `/party/shop/preview/${id}.png`);
    }
    for (const item of SHOP_ITEMS) {
      this.load.image(item.texture, `/party/shop/${item.id}.png`);
      if (item.inGame) this.load.image(item.inGame, `/party/shop/${item.id}_${item.slot === "car" ? "top" : "hull"}.png`);
    }
    for (const id of ["speed-tap", "magnets", "color-claim"]) this.load.image(`new-${id}`, `/party/new-games/${id}.jpg`);
    for (const id of ["orb", "mine", "magnet", "boost", "freeze", "slow"]) this.load.image(`new-${id}`, `/party/new-games/${id}.png`);
    for (const g of MINI_GAMES) this.load.image(`thumb-${g.id}`, `/party/thumbs/${g.id}.jpg`);
    // Tank Battle xaritalari: rasm va devorlar
    for (const z of ["desert", "city"]) {
      this.load.image(`thumb-tank-${z}`, `/party/thumbs/tank-${z}.jpg`);
      for (const k of ["steel", "brick", "crate", "bush"]) this.load.image(`tz-${z}-${k}`, `/party/td/tank/zones/${z}-${k}.png`);
    }
  }

  create() {
    makeIcons(this);
    if (startOnline(this)) return;
    this.scene.start(this.mode === "local" ? "Menu" : "Title");
    this.onReady?.();
  }
}
