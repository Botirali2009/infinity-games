import { attachHat, equippedVictory } from "../core/cosmetics";
import * as Phaser from "phaser";
import { music, sfx } from "../core/sfx";
import { humanTag } from "../core/names";
import { onlineSession } from "../online/session";
import { recordTourEnd } from "../core/record";
import { addCoins } from "../core/coins";
import { headIcon, type MatchConfig } from "../core/match";
import { CUP_NAMES, standings, TEAM_NAMES, teamStandings } from "../core/tournament";
import { ctaButton, glassPanel, iconButton, sceneBackdrop } from "../ui/kit";
import { keepTourNavClear, placeBadge, tourPlay, tourText } from "../ui/tourUi";

/**
 * Turnir yakuni: g'olib kubokni qo'lida ko'tarib turadi (2x2 da — ikkala a'zo), yonida yakuniy jadval.
 * O'rtada bosh sahifa tugmasi. Odam o'yinchilarga ochkosiga qarab tanga beriladi.
 */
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
    const tour = this.cfg.tour!;
    const cup = tour.cup ?? "random";
    const table = standings(tour);
    const teams = cup === "teams" ? teamStandings(tour) : null;
    const champ = table[0];
    recordTourEnd(this.cfg, champ.def.id);

    keepTourNavClear(this, "results");
    sceneBackdrop(this, "dark");
    const rays = this.add.graphics({ x: 418, y: 330 });
    rays.fillStyle(0xffca56, .10);
    for (let i = 0; i < 18; i++) {
      const a = i * Math.PI / 9;
      rays.fillTriangle(0, 0, Math.cos(a) * 1100, Math.sin(a) * 1100, Math.cos(a + .15) * 1100, Math.sin(a + .15) * 1100);
    }

    // g'olib(lar) kubok bilan
    const draw = teams ? teams[0].pts === teams[1].pts && teams[0].wins === teams[1].wins : false;
    const champions = table.filter((entry) => entry.pts === champ.pts && entry.wins === champ.wins);
    const heroes = teams
      ? (draw ? teams : teams.slice(0, 1)).flatMap((team) => team.members.map((member) => member.id))
      : champions.map((member) => member.def.id);
    heroes.forEach((id, k) => {
      const spacing = heroes.length > 2 ? 162 : 240;
      const x = 420 + (k - (heroes.length - 1) / 2) * spacing;
      const hero = this.add.image(x, 450, `lobby-${id}`).setOrigin(0.5, 1);
      hero.setScale((heroes.length > 1 ? 255 : 320) / hero.height);
      hero.setPosition(0, 0);
      const pose = this.add.container(x, 900, [hero]);
      attachHat(this, pose, id, heroes.length > 1 ? 126 : 152, 0, heroes.length > 1 ? -200 : -242);
      if (heroes.length > 2) pose.setScale(.72);
      this.time.delayedCall(900, () => {
        if (!this.cfg.humans.includes(id)) return;
        const effect = this.add.container(0, -275);
        pose.add(effect);
        equippedVictory(this, effect, id, 102);
      });
      this.tweens.add({ targets: pose, y: 447, duration: 600, ease: "Back.out", delay: 200 + k * 120 });
      this.tweens.add({ targets: pose, scaleY: pose.scaleY * 1.03, duration: 500, yoyo: true, repeat: -1, delay: 900 });
    });
    // kubok qornining oldida, qo'llari orasida (2x2 da ikkalasining o'rtasida)
    const trophy = this.add.image(heroes.length === 1 ? 554 : 420, 335, `ui-cup-${cup}`).setDepth(5);
    trophy.setScale(230 / trophy.height).setAlpha(0);
    // kubok ko'tarilib-tushib turadi (qo'lida silkitayotgandek)
    this.tweens.add({ targets: trophy, alpha: 1, y: 312, duration: 500, delay: 800, ease: "Back.out" });
    this.tweens.add({ targets: trophy, y: 291, angle: { from: -5, to: 5 }, duration: 600, yoyo: true, repeat: -1, delay: 1400, ease: "Sine.inOut" });
    const sparkle = this.time.addEvent({
      delay: 260,
      loop: true,
      callback: () => {
        const s = this.add.star(trophy.x + Phaser.Math.Between(-110, 110), trophy.y + Phaser.Math.Between(-120, 60), 4, 3, 10, 0xfff2a8).setDepth(6);
        this.tweens.add({ targets: s, scale: { from: 0.3, to: 1.4 }, alpha: { from: 1, to: 0 }, angle: 90, duration: 700, onComplete: () => s.destroy() });
      },
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => sparkle.remove());

    const pTag = (id: typeof champ.def.id) => {
      const k = this.cfg.humans.indexOf(id);
      const tag = k >= 0 ? humanTag(k + 1) : "";
      return tag === `P${k + 1}` ? "" : tag;
    };
    const winName = teams ? (draw ? "DURANG" : TEAM_NAMES[teams[0].team]) : pTag(champ.def.id) || champ.def.name;
    tourText(this, 418, 31, `${CUP_NAMES[cup]} G‘OLIBI`, 13, "#ffdc62").setLetterSpacing(1.6);
    const title = tourText(this, 418, 78, winName, 64, "#ffffff", "italic 900");
    title.setScale(Math.min(1, 760 / title.width));
    glassPanel(this, 1059, 360, 402, 676, 26);
    tourText(this, 879, 53, "Yakuniy jadval", 21, "#ffffff", "700", 0);

    const row = (index: number, text: string, pts: number, members: (typeof champ.def.id)[]) => {
      const y = 108 + index * 72;
      const fill = this.add.graphics();
      fill.fillStyle(index === 0 ? 0xffd23f : 0xffffff, index === 0 ? .11 : .04).fillRoundedRect(879, y - 30, 360, 61, 16);
      if (index === 0) fill.lineStyle(1, 0xffd23f, .40).strokeRoundedRect(879, y - 30, 360, 61, 16);
      placeBadge(this, 909, y, index + 1, 16);
      members.forEach((id, i) => headIcon(this, 951 + i * 34, y, id, 17));
      const label = tourText(this, members.length > 1 ? 1012 : 982, y, text, 16, "#ffffff", "700", 0);
      label.setScale(Math.min(1, (members.length > 1 ? 158 : 187) / label.width));
      tourText(this, 1223, y, String(pts), 21, "#ffffff", "800", 1);
    };
    if (teams) teams.forEach((t, i) => row(i, TEAM_NAMES[t.team], t.pts, t.members.map((m) => m.id)));
    else {
      table.forEach((s, i) => row(i, pTag(s.def.id) || s.def.name, s.pts, [s.def.id]));
      table.slice(1, 3).forEach((s, i) => {
        const x = 356 + i * 126;
        glassPanel(this, x, 669, 118, 47, 22);
        placeBadge(this, x - 34, 669, i + 2, 16);
        tourText(this, x - 11, 669, s.def.name, 14, "#ffffff", "700", 0);
      });
    }

    // tangalar: odam o'yinchilarga ochkosiga qarab (g'olibga qo'shimcha)
    if (!this.cfg.online) {
      let coins = 0;
      table.forEach((s, i) => {
        if (this.cfg.humans.includes(s.def.id)) coins += s.pts * 3 + (i === 0 ? 20 : 0);
      });
      if (coins > 0) {
        addCoins(coins);
        glassPanel(this, 1059, 557, 360, 67, 18);
        this.add.image(912, 557, "a-coin").setDisplaySize(41, 41);
        tourText(this, 945, 544, "MUKOFOT", 12, "#bcbdd4", "700", 0).setLetterSpacing(1.4);
        const ct = tourText(this, 945, 572, "+0", 26, "#ffdc62", "800", 0);
        this.tweens.addCounter({ from: 0, to: coins, duration: 900, delay: 1200, onUpdate: (tw) => ct.setText(`+${Math.round(tw.getValue() ?? coins)}`), onComplete: () => sfx.coin() });
      }
    }

    // konfetti
    const colors = [0x1769ff, 0xf04452, 0xffcc00, 0x22cc4d, 0x9b5cff];
    for (let i = 0; i < 24; i++) {
      const r = this.add.rectangle(Phaser.Math.Between(0, 850), Phaser.Math.Between(-400, -10), 8, 14, colors[i % colors.length]).setDepth(8);
      this.tweens.add({ targets: r, y: 760, angle: Phaser.Math.Between(180, 720), x: r.x + Phaser.Math.Between(-120, 120), duration: Phaser.Math.Between(2200, 4200), delay: Phaser.Math.Between(0, 1500), repeat: -1 });
    }
    sfx.win();

    iconButton(this, this.cfg.online ? 1059 : 906, 641, (g, c) => {
      g.lineStyle(2.5, c).beginPath().moveTo(-9, -1).lineTo(0, -9).lineTo(9, -1)
        .lineTo(9, 8).lineTo(3, 8).lineTo(3, 2).lineTo(-3, 2).lineTo(-3, 8).lineTo(-9, 8).closePath().strokePath();
    }, () => this.quit()).setDepth(20);
    if (!this.cfg.online) {
      ctaButton(this, 1083, 641, 265, 60, "Yana turnir", () => this.again(), { icon: tourPlay, fontSize: 22, iconX: -85 }).setDepth(20);
    }
    const keyboard = this.input.keyboard;
    const esc = () => this.quit();
    const enter = () => this.again();
    keyboard?.on("keydown-ESC", esc).on("keydown-ENTER", enter);
    this.events.once("shutdown", () => keyboard?.off("keydown-ESC", esc).off("keydown-ENTER", enter));
  }

  private quit() {
    if (this.cfg.online) onlineSession.get()?.exit();
    else this.scene.start("Title");
  }

  /** shu kubokni yana: tasodifiy va tankda qayta aylantiriladi, qolganlarida o'sha o'yinlar */
  private again() {
    if (this.cfg.online) return;
    const t = this.cfg.tour!;
    const count = this.cfg.humans.length;
    const bots = this.cfg.bots ?? true;
    if (t.cup === "random" || t.cup === "tank") this.scene.start("TourSpin", { count, bots, cup: t.cup });
    else this.scene.start("TourSetup", { count, bots, cup: t.cup, size: t.size });
  }
}
