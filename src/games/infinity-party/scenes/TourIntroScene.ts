import * as Phaser from "phaser";
import { music, sfx } from "../core/sfx";
import { CHARACTERS } from "../config/characters";
import { getMiniGame, MINI_GAMES } from "../config/minigames";
import { botCount, SCENE_OF, type MatchConfig } from "../core/match";
import { humanTag } from "../core/names";
import { CUP_NAMES, TEAM_HEX, TEAM_TINT, tourGameCfg } from "../core/tournament";
import { button, FONT } from "../ui/button";
import { backdrop } from "./MenuScene";

/**
 * Turnir boshlanishi: kubok, ishtirokchilar va o'yinlar.
 * Tasodifiy kuboklarda o'yinlar "?" kartalar ostidan birin-ketin aylanib ochiladi.
 */
export class TourIntroScene extends Phaser.Scene {
  private cfg!: MatchConfig;
  private ready = false;

  constructor() {
    super("TourIntro");
  }

  init(data: MatchConfig) {
    this.cfg = data;
    this.ready = false;
  }

  create() {
    music.play("menu");
    backdrop(this);
    const tour = this.cfg.tour!;
    const games = tour.games;
    const cup = tour.cup ?? "random";
    this.add.text(640, 70, `${CUP_NAMES[cup]} · ${games.length} O'YIN`, { fontFamily: FONT, fontSize: "50px", fontStyle: "900", color: "#ffc93c", stroke: "#3d2280", strokeThickness: 12 }).setOrigin(0.5);

    // ishtirokchilar (odamlar, keyin botlar); 2x2 da jamoa rangi bilan
    const humans = this.cfg.humans;
    const bots = CHARACTERS.filter((c) => !humans.includes(c.id)).slice(0, botCount(this.cfg));
    const all = [...humans.map((id) => CHARACTERS.find((c) => c.id === id)!), ...bots];
    const n = all.length;
    this.add.text(640, 126, `O'rin uchun ochko: ${Array.from({ length: n }, (_, i) => n - i).join(" · ")}`, { fontFamily: FONT, fontSize: "17px", fontStyle: "800", color: "#d8d4ff" }).setOrigin(0.5);
    all.forEach((c, i) => {
      const x = 640 + (i - (n - 1) / 2) * 190;
      const team = tour.teamOf?.[c.id];
      const ring = team !== undefined ? TEAM_TINT[team] : c.tint;
      this.add.circle(x, 196, 36, 0x1a1033, 0.9).setStrokeStyle(4, ring);
      const img = this.add.image(x, 196, `lobby-${c.id}`);
      img.setScale(64 / img.height);
      const k = humans.indexOf(c.id);
      this.add
        .text(x, 246, k >= 0 ? humanTag(k + 1) : `${c.name} · bot`, { fontFamily: FONT, fontSize: "15px", fontStyle: "900", color: team !== undefined ? TEAM_HEX[team] : c.color })
        .setOrigin(0.5);
    });

    // o'yinlar
    const w = Math.min(150, 1180 / games.length - 12);
    const h = w * 0.62;
    const hidden = cup === "random" || cup === "teams";
    const pool = MINI_GAMES.filter((g) => g.status === "ready" && SCENE_OF[g.id]).map((g) => g.id);
    games.forEach((id, i) => {
      const x = 640 + (i - (games.length - 1) / 2) * (w + 12);
      const y = 380;
      const c = this.add.container(x, y + 40).setAlpha(0);
      const img = this.add.image(0, 0, `thumb-${id}`).setDisplaySize(w, h);
      const frame = this.add.rectangle(0, 0, w, h).setStrokeStyle(4, 0xffc93c);
      const badge = this.add.circle(-w / 2 + 14, -h / 2 + 14, 13, 0xffc93c).setStrokeStyle(2, 0x1a1033);
      const num = this.add.text(badge.x, badge.y, String(i + 1), { fontFamily: FONT, fontSize: "14px", fontStyle: "900", color: "#1a1033" }).setOrigin(0.5);
      const t = this.add.text(0, h / 2 + 14, getMiniGame(id).title, { fontFamily: FONT, fontSize: "13px", fontStyle: "900", color: "#ffffff", align: "center", wordWrap: { width: w } }).setOrigin(0.5, 0);
      c.add([img, frame, badge, num, t]);
      this.tweens.add({ targets: c, y, alpha: 1, duration: 300, delay: 100 + i * 70, ease: "Back.out" });
      if (!hidden) return;
      // "?" karta: o'yin rasmlari tez almashib, keyin to'xtaydi
      t.setAlpha(0);
      const q = this.add.rectangle(0, 0, w, h, 0x5a33a8).setStrokeStyle(4, 0xffc93c);
      const qt = this.add.text(0, 0, "?", { fontFamily: FONT, fontSize: `${Math.round(h * 0.7)}px`, fontStyle: "900", color: "#ffc93c", stroke: "#1a1033", strokeThickness: 7 }).setOrigin(0.5);
      c.add([q, qt]);
      const at = 900 + i * 650;
      this.time.delayedCall(at, () => {
        q.setVisible(false);
        qt.setVisible(false);
        let k = 0;
        const spin = this.time.addEvent({
          delay: 70,
          repeat: 7,
          callback: () => {
            k++;
            img.setTexture(`thumb-${k < 8 ? Phaser.Utils.Array.GetRandom(pool) : id}`).setDisplaySize(w, h);
            sfx.tick();
            if (spin.getRepeatCount() === 0) {
              img.setTexture(`thumb-${id}`).setDisplaySize(w, h);
              t.setAlpha(1);
              sfx.pop();
              this.tweens.add({ targets: c, scale: 1.12, duration: 120, yoyo: true });
            }
          },
        });
      });
    });
    const revealMs = hidden ? 900 + games.length * 650 + 600 : 400;
    const go = button(this, 640, 580, "BOSHLASH", () => this.start(), { w: 320, h: 64, hint: "Enter" }).setAlpha(0);
    this.time.delayedCall(revealMs, () => {
      this.ready = true;
      this.tweens.add({ targets: go, alpha: 1, duration: 250 });
    });
    const kb = this.input.keyboard!;
    kb.on("keydown-ENTER", () => this.start());
    kb.on("keydown-SPACE", () => this.start());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
  }

  private start() {
    if (!this.ready) return;
    this.ready = false;
    const tour = this.cfg.tour!;
    const next = tourGameCfg(this.cfg, tour);
    this.scene.start(SCENE_OF[next.game]!, next);
  }
}
