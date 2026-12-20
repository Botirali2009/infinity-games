import * as Phaser from "phaser";
import { botCount } from "../core/match";
import { playerChars } from "../core/quick";
import { music, sfx } from "../core/sfx";
import { CUP_NAMES, TOUR_SIZES, type TourCup } from "../core/tournament";
import { control, ctaButton, glassPanel, pillTabs, sceneBackdrop, toggle } from "../ui/kit";
import { topNav } from "../ui/topNav";
import { keepTourNavClear, tourCard, tourPlay, tourText } from "../ui/tourUi";

const CUPS = [
  { id: "random", color: 0x3b6dff, name: "TASODIFIY", info: "3 ta tasodifiy o‘yin" },
  { id: "champ", color: 0xcb8b16, name: "CHEMPIONAT", info: "5, 7 yoki 9 o‘yin" },
  { id: "teams", color: 0xa05dd9, name: "2 × 2", info: "Jamoa o‘yinlari" },
  { id: "tank", color: 0x2bb86b, name: "TANK", info: "3 ta tank jangi" },
] as const;

export class TourCupScene extends Phaser.Scene {
  private count = 1;
  private bots = true;
  private cup: TourCup = "random";
  private size = 5;
  private body!: Phaser.GameObjects.Container;

  constructor() { super("TourCup"); }

  init(data: { count?: number; bots?: boolean; humans?: unknown[]; cup?: TourCup; size?: number } = {}) {
    this.count = Phaser.Math.Clamp(data.count ?? data.humans?.length ?? 1, 1, 4);
    this.bots = data.bots ?? true;
    this.cup = data.cup ?? "random";
    this.size = data.size ?? 5;
  }

  create() {
    music.play("menu");
    keepTourNavClear(this, "cup");
    sceneBackdrop(this, "blur");
    const home = () => this.scene.start("Title");
    topNav(this, "tour", {
      home,
      games: () => this.scene.start("Menu"),
      tour: () => {},
      shop: () => this.scene.start("Shop"),
      profile: () => this.scene.start("Stats", { tab: "PROFIL" }),
    }, () => false);
    tourText(this, 20, 118, "TURNIR", 36, "#ffffff", "italic 900", 0);
    this.body = this.add.container();
    this.render();
    const unlocked = (action: () => void) => () => {
      const overlay = this.children.list.some((object) => "depth" in object && Number(object.depth) >= 499);
      if (!overlay) action();
    };
    const bindings = {
      ESC: unlocked(home),
      ENTER: unlocked(() => this.start()),
    };
    const keyboard = this.input.keyboard;
    for (const [key, run] of Object.entries(bindings)) keyboard?.on(`keydown-${key}`, run);
    this.events.once("shutdown", () => {
      for (const [key, run] of Object.entries(bindings)) keyboard?.off(`keydown-${key}`, run);
    });
  }

  private render() {
    this.body.removeAll(true);
    const locked = this.count === 1 || this.count === 4 || this.cup === "teams";
    const botEnabled = this.count < 4 && (locked || this.bots);
    this.body.add([
      tourText(this, 746, 118, "O‘YINCHILAR", 12, "#bcbdd4", "700", 0).setLetterSpacing(1.4),
      pillTabs(this, 988, 118, ["1P", "2P", "3P", "4P"], this.count - 1, (i) => { this.count = i + 1; this.render(); }, 55),
      glassPanel(this, 1195, 118, 128, 58, 18),
      tourText(this, 1169, 118, "Botlar", 14),
      locked
        ? this.add.container(1222, 118, [
          this.add.graphics().fillStyle(botEnabled ? 0x2fd36b : 0x393653).fillRoundedRect(-21, -12, 42, 24, 12),
          this.add.circle(botEnabled ? 10 : -10, 0, 8, 0xffffff),
        ]).setAlpha(.65)
        : toggle(this, 1222, 118, botEnabled, (next) => { this.bots = next; this.render(); }).setScale(.84),
    ]);

    CUPS.forEach(({ id, color, name, info }, i) => {
      const x = 168 + 315 * i;
      const selected = this.cup === id;
      const art = this.add.image(0, -79, `ui-cup-${id}`);
      art.setScale(220 / Math.max(art.width, art.height));
      const y = id === "champ" ? 91 : 141;
      const card = control(this, x, 379, 296, 410, () => { sfx.click(); this.cup = id; this.render(); }, [
        tourCard(this, 0, 0, 296, 410, color, .22, selected), art,
        tourText(this, 0, y, name, 29, "#ffffff", "italic 900"),
        tourText(this, 0, y + 31, info, 14, "#c5c5dc"),
      ]);
      this.body.add(card);
      if (id === "champ") this.body.add(pillTabs(this, x, 537, TOUR_SIZES.map(String), TOUR_SIZES.findIndex((n) => n === this.size), (i) => {
        this.cup = "champ";
        this.size = TOUR_SIZES[i];
        this.render();
      }, 43));
    });
    const bots = botCount({ humans: playerChars(this.count), bots: this.cup === "teams" || this.bots });
    const games = this.cup === "champ" ? this.size : 3;
    this.body.add(tourText(this, 20, 668, `${CUP_NAMES[this.cup]} · ${games} o‘yin · ${this.count} o‘yinchi${bots ? ` + ${bots} bot` : ""}`, 15, "#c5c5dc", "700", 0));
    this.body.add(ctaButton(this, 1136, 666, 224, 59, "Boshlash", () => this.start(), { icon: tourPlay, fontSize: 22, iconX: -67 }));
  }

  private start() {
    sfx.click();
    const data = { count: this.count, bots: this.bots, cup: this.cup, size: this.cup === "champ" ? this.size : 3 };
    this.scene.start(this.cup === "random" || this.cup === "tank" ? "TourSpin" : "TourSetup", data);
  }
}
