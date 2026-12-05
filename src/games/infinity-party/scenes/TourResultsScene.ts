import * as Phaser from "phaser";
import { music } from "../core/sfx";
import { humanTag } from "../core/names";
import { onlineSession } from "../online/session";
import { recordTourEnd } from "../core/record";
import { newTour, pickRandom, TEAM_HEX, TEAM_NAMES, teamStandings, tourGameCfg } from "../core/tournament";
import type { MiniGameId } from "../config/minigames";
import { getMiniGame } from "../config/minigames";
import type { MatchConfig } from "../core/match";
import { standings } from "../core/tournament";
import { button, FONT } from "../ui/button";
import { backdrop } from "./MenuScene";

/** Turnir yakuni: shohsupa, ochkolar va har o'yin g'oliblari. */
export class TourResultsScene extends Phaser.Scene {
  private cfg!: MatchConfig;

  constructor() {
    super("TourResults");
  }

  init(data: MatchConfig) {
    this.cfg = data;
  }

  create() {
    music.play("ending");
    backdrop(this);
    const tour = this.cfg.tour!;
    const table = standings(tour);
    const pTag = (id: string) => {
      const k = this.cfg.humans.indexOf(id as never);
      return k >= 0 ? humanTag(k + 1) : "bot";
    };
    const champ = table[0];
    recordTourEnd(this.cfg, champ.def.id);
    this.add.text(640, 56, "TURNIR G'OLIBI", { fontFamily: FONT, fontSize: "26px", fontStyle: "900", color: "#d8d4ff" }).setOrigin(0.5);
    if (tour.cup === "teams") {
      // 2x2: g'olib jamoa va hisob
      const [a, b] = teamStandings(tour);
      const draw = a.pts === b.pts && a.wins === b.wins;
      this.add.text(640, 100, draw ? "DURANG" : TEAM_NAMES[a.team], { fontFamily: FONT, fontSize: "50px", fontStyle: "900", color: draw ? "#ffc93c" : TEAM_HEX[a.team], stroke: "#1a1033", strokeThickness: 10 }).setOrigin(0.5);
      this.add.text(640, 146, `${a.pts} : ${b.pts}`, { fontFamily: FONT, fontSize: "26px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
    } else
      this.add.text(640, 100, pTag(champ.def.id) === "bot" ? champ.def.name : `${pTag(champ.def.id)} · ${champ.def.name}`, { fontFamily: FONT, fontSize: "50px", fontStyle: "900", color: "#ffc93c", stroke: "#3d2280", strokeThickness: 10 }).setOrigin(0.5);

    // shohsupa: 2 - 1 - 3
    const spots = [
      { place: 1, x: 420, h: 150 },
      { place: 0, x: 600, h: 210 },
      { place: 2, x: 780, h: 110 },
    ];
    const base = 560;
    for (const s of spots) {
      const st = table[s.place];
      if (!st) continue;
      const col = s.place === 0 ? 0xffc93c : s.place === 1 ? 0xc9d3e6 : 0xd08a4a;
      const block = this.add.rectangle(s.x, base, 170, s.h, col).setOrigin(0.5, 1).setStrokeStyle(4, 0x1a1033).setScale(1, 0.02);
      this.tweens.add({ targets: block, scaleY: 1, duration: 500, delay: 200 + (2 - s.place) * 150, ease: "Back.out" });
      this.add.text(s.x, base - 30, String(s.place + 1), { fontFamily: FONT, fontSize: "42px", fontStyle: "900", color: "#1a1033" }).setOrigin(0.5).setDepth(2);
      const hero = this.add.image(s.x, base - s.h, `lobby-${st.def.id}`).setOrigin(0.5, 1).setDepth(3).setAlpha(0);
      hero.setScale((s.place === 0 ? 150 : 120) / hero.height);
      this.tweens.add({ targets: hero, alpha: 1, y: base - s.h - 4, duration: 300, delay: 700 + (2 - s.place) * 150 });
      if (s.place === 0) this.tweens.add({ targets: hero, y: base - s.h - 20, duration: 500, yoyo: true, repeat: -1, delay: 1100, ease: "Sine.inOut" });
      this.add.text(s.x, base + 20, `${st.pts} ochko · ${st.wins} g'alaba`, { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
    }
    // 4-o'rin va o'yinlar tarixi (o'ng tomonda)
    const fourth = table[3];
    if (fourth) this.add.text(600, base + 46, `4. ${fourth.def.name} · ${fourth.pts} ochko`, { fontFamily: FONT, fontSize: "16px", fontStyle: "800", color: "#b9b3e6" }).setOrigin(0.5);
    this.add.rectangle(1080, 330, 330, 40 + tour.history.length * 34, 0x1a1033, 0.9).setStrokeStyle(3, 0x5a33a8);
    tour.history.forEach((h, i) => {
      const y = 330 - (tour.history.length * 34) / 2 + 17 + i * 34;
      const winner = table.find((s) => s.def.id === h.order[0])!;
      this.add.text(930, y, `${i + 1}. ${getMiniGame(h.game).title}`, { fontFamily: FONT, fontSize: "14px", fontStyle: "800", color: "#ffffff" }).setOrigin(0, 0.5);
      this.add.circle(1220, y, 9, winner?.def.tint ?? 0xffffff).setStrokeStyle(2, 0xffffff);
    });

    // konfetti
    const colors = [0x1769ff, 0xf04452, 0xffcc00, 0x22cc4d, 0x9b5cff];
    for (let i = 0; i < 70; i++) {
      const r = this.add.rectangle(Phaser.Math.Between(0, 1280), Phaser.Math.Between(-400, -10), 8, 14, colors[i % colors.length]).setDepth(1);
      this.tweens.add({ targets: r, y: 760, angle: Phaser.Math.Between(180, 720), x: r.x + Phaser.Math.Between(-120, 120), duration: Phaser.Math.Between(2200, 4200), delay: Phaser.Math.Between(0, 1500), repeat: -1 });
    }

    button(this, 520, 664, "YANA TURNIR", () => this.again(), { w: 260, hint: "Enter" }).setDepth(20);
    button(this, 800, 664, "MENYU", () => this.quit(), { w: 220, color: 0x5a33a8, hint: "Esc" }).setDepth(20);
    const kb = this.input.keyboard!;
    kb.once("keydown-ENTER", () => this.again());
    kb.once("keydown-ESC", () => this.quit());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
  }

  private quit() {
    if (this.cfg.online) onlineSession.get()?.exit();
    else this.scene.start("Menu", { ...this.cfg, tour: undefined });
  }

  private again() {
    const t = this.cfg.tour!;
    // o'sha kubok va sozlama bilan yangi turnir (tasodifiy kuboklarda o'yinlar qayta tanlanadi)
    const games: MiniGameId[] = t.cup === "tank" || t.mode === "manual" ? t.games : pickRandom(t.size, this.cfg.humans.length);
    const tour = newTour(games, t.size, t.mode, t.cup, t.teamOf);
    this.scene.start("TourIntro", { ...tourGameCfg({ ...this.cfg, game: games[0] }, tour), tour });
  }
}
