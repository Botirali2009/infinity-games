import * as Phaser from "phaser";
import { music } from "../core/sfx";
import { getMiniGame } from "../config/minigames";
import { SCENE_OF, type MatchConfig } from "../core/match";
import { button, FONT } from "../ui/button";
import { backdrop } from "./MenuScene";

/** Turnir boshlanishi: tanlangan o'yinlar tartibi bilan ko'rsatiladi. */
export class TourIntroScene extends Phaser.Scene {
  private cfg!: MatchConfig;

  constructor() {
    super("TourIntro");
  }

  init(data: MatchConfig) {
    this.cfg = data;
  }

  create() {
    music.play("menu");
    backdrop(this);
    const games = this.cfg.tour!.games;
    this.add.text(640, 120, `TURNIR · ${games.length} O'YIN`, { fontFamily: FONT, fontSize: "56px", fontStyle: "900", color: "#ffc93c", stroke: "#3d2280", strokeThickness: 12 }).setOrigin(0.5);
    this.add.text(640, 178, "1-o'rin 4 ochko · 2-o'rin 3 · 3-o'rin 2 · 4-o'rin 1", { fontFamily: FONT, fontSize: "18px", fontStyle: "800", color: "#d8d4ff" }).setOrigin(0.5);
    const w = Math.min(160, 1180 / games.length - 12);
    const h = w * 0.62;
    games.forEach((id, i) => {
      const x = 640 + (i - (games.length - 1) / 2) * (w + 12);
      const y = 330;
      const c = this.add.container(x, y + 40).setAlpha(0);
      const img = this.add.image(0, 0, `thumb-${id}`).setDisplaySize(w, h);
      const frame = this.add.rectangle(0, 0, w, h).setStrokeStyle(4, 0xffc93c);
      const badge = this.add.circle(-w / 2 + 16, -h / 2 + 16, 15, 0xffc93c).setStrokeStyle(2, 0x1a1033);
      const n = this.add.text(badge.x, badge.y, String(i + 1), { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: "#1a1033" }).setOrigin(0.5);
      const t = this.add.text(0, h / 2 + 18, getMiniGame(id).title, { fontFamily: FONT, fontSize: "14px", fontStyle: "900", color: "#ffffff", align: "center", wordWrap: { width: w } }).setOrigin(0.5, 0);
      c.add([img, frame, badge, n, t]);
      this.tweens.add({ targets: c, y, alpha: 1, duration: 320, delay: 120 + i * 110, ease: "Back.out" });
    });
    button(this, 640, 560, "BOSHLASH", () => this.start(), { w: 320, h: 64, hint: "Enter" });
    const kb = this.input.keyboard!;
    kb.once("keydown-ENTER", () => this.start());
    kb.once("keydown-SPACE", () => this.start());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
  }

  private start() {
    const game = this.cfg.tour!.games[0];
    this.scene.start(SCENE_OF[game]!, { ...this.cfg, game });
  }
}
