import { attachHat, equippedVictory } from "../core/cosmetics";
import * as Phaser from "phaser";
import { music, sfx } from "../core/sfx";
import { humanTag } from "../core/names";
import { onlineSession } from "../online/session";
import { recordTourEnd } from "../core/record";
import { addCoins } from "../core/coins";
import { headIcon, roundButton, type MatchConfig } from "../core/match";
import { CUP_NAMES, standings, TEAM_HEX, TEAM_NAMES, TEAM_TINT, teamStandings } from "../core/tournament";
import { FONT } from "../ui/button";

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

    // fon: g'olib rangidagi nurlar
    const winTint = teams ? TEAM_TINT[teams[0].team] : champ.def.tint;
    this.add.rectangle(0, 0, 1280, 720, Phaser.Display.Color.ValueToColor(winTint).darken(55).color).setOrigin(0);
    const rays = this.add.graphics({ x: 420, y: 380 });
    rays.fillStyle(winTint, 0.22);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      rays.fillTriangle(0, 0, Math.cos(a) * 900, Math.sin(a) * 900, Math.cos(a + 0.17) * 900, Math.sin(a + 0.17) * 900);
    }
    this.tweens.add({ targets: rays, angle: 360, duration: 20000, repeat: -1 });

    // g'olib(lar) kubok bilan
    const draw = teams ? teams[0].pts === teams[1].pts && teams[0].wins === teams[1].wins : false;
    const champions = table.filter((entry) => entry.pts === champ.pts && entry.wins === champ.wins);
    const heroes = teams
      ? (draw ? teams : teams.slice(0, 1)).flatMap((team) => team.members.map((member) => member.id))
      : champions.map((member) => member.def.id);
    heroes.forEach((id, k) => {
      const spacing = heroes.length > 2 ? 162 : 240;
      const x = 420 + (k - (heroes.length - 1) / 2) * spacing;
      const hero = this.add.image(x, 640, `lobby-${id}`).setOrigin(0.5, 1);
      hero.setScale(420 / hero.height);
      hero.setPosition(0, 0);
      const pose = this.add.container(x, 900, [hero]);
      attachHat(this, pose, id, 172, 0, -313);
      if (heroes.length > 2) pose.setScale(.72);
      this.time.delayedCall(900, () => {
        if (!this.cfg.humans.includes(id)) return;
        const effect = this.add.container(0, -275);
        pose.add(effect);
        equippedVictory(this, effect, id, 102);
      });
      this.tweens.add({ targets: pose, y: 660, duration: 600, ease: "Back.out", delay: 200 + k * 120 });
      this.tweens.add({ targets: pose, scaleY: pose.scaleY * 1.03, duration: 500, yoyo: true, repeat: -1, delay: 900 });
    });
    // kubok qornining oldida, qo'llari orasida (2x2 da ikkalasining o'rtasida)
    const trophy = this.add.image(420, 560, `ui-cup-${cup}`).setDepth(5);
    trophy.setScale(190 / trophy.height).setAlpha(0);
    // kubok ko'tarilib-tushib turadi (qo'lida silkitayotgandek)
    this.tweens.add({ targets: trophy, alpha: 1, y: 520, duration: 500, delay: 800, ease: "Back.out" });
    this.tweens.add({ targets: trophy, y: 495, angle: { from: -5, to: 5 }, duration: 600, yoyo: true, repeat: -1, delay: 1400, ease: "Sine.inOut" });
    const sparkle = this.time.addEvent({
      delay: 260,
      loop: true,
      callback: () => {
        const s = this.add.star(trophy.x + Phaser.Math.Between(-110, 110), trophy.y + Phaser.Math.Between(-120, 60), 4, 3, 10, 0xfff2a8).setDepth(6);
        this.tweens.add({ targets: s, scale: { from: 0.3, to: 1.4 }, alpha: { from: 1, to: 0 }, angle: 90, duration: 700, onComplete: () => s.destroy() });
      },
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => sparkle.remove());

    // sarlavha
    const pTag = (id: string) => {
      const k = this.cfg.humans.indexOf(id as never);
      return k >= 0 ? humanTag(k + 1) : null;
    };
    const winName = teams ? (draw ? "DURANG" : TEAM_NAMES[teams[0].team]) : pTag(champ.def.id) ?? champ.def.name;
    this.add.text(420, 60, CUP_NAMES[cup], { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5).setAlpha(0.8);
    this.add.text(420, 104, winName, { fontFamily: FONT, fontSize: "56px", fontStyle: "900", color: teams && !draw ? TEAM_HEX[teams[0].team] : "#ffc93c", stroke: "#1a1033", strokeThickness: 12 }).setOrigin(0.5);

    // o'ngda: yakuniy jadval
    const rowsN = teams ? 2 : table.length;
    const ph = 90 + rowsN * 76;
    this.add.rectangle(1010, 330, 420, ph, 0x1a1033, 0.92).setStrokeStyle(4, 0xffc93c);
    const cupIc = this.add.image(860, 330 - ph / 2 + 36, "ui-cup-champ");
    cupIc.setScale(40 / cupIc.height);
    this.add.text(890, 330 - ph / 2 + 36, "NATIJA", { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color: "#ffc93c" }).setOrigin(0, 0.5);
    if (teams)
      teams.forEach((t, i) => {
        const y = 330 - ph / 2 + 104 + i * 76;
        this.add.text(830, y, `${i + 1}`, { fontFamily: FONT, fontSize: "32px", fontStyle: "900", color: i === 0 ? "#ffc93c" : "#ffffff" }).setOrigin(0, 0.5);
        t.members.forEach((m, j) => headIcon(this, 890 + j * 46, y, m.id, 22));
        this.add.text(990, y, TEAM_NAMES[t.team], { fontFamily: FONT, fontSize: "17px", fontStyle: "900", color: TEAM_HEX[t.team] }).setOrigin(0, 0.5);
        this.add.text(1196, y, String(t.pts), { fontFamily: FONT, fontSize: "30px", fontStyle: "900", color: "#ffffff" }).setOrigin(1, 0.5);
      });
    else
      table.forEach((s, i) => {
        const y = 330 - ph / 2 + 104 + i * 76;
        this.add.text(830, y, `${i + 1}`, { fontFamily: FONT, fontSize: "32px", fontStyle: "900", color: i === 0 ? "#ffc93c" : "#ffffff" }).setOrigin(0, 0.5);
        headIcon(this, 892, y, s.def.id, 24);
        this.add.text(930, y, pTag(s.def.id) ?? `${s.def.name} · bot`, { fontFamily: FONT, fontSize: "19px", fontStyle: "900", color: s.def.color }).setOrigin(0, 0.5);
        this.add.text(1196, y, String(s.pts), { fontFamily: FONT, fontSize: "30px", fontStyle: "900", color: "#ffffff" }).setOrigin(1, 0.5);
      });

    // tangalar: odam o'yinchilarga ochkosiga qarab (g'olibga qo'shimcha)
    if (!this.cfg.online) {
      let coins = 0;
      table.forEach((s, i) => {
        if (this.cfg.humans.includes(s.def.id)) coins += s.pts * 3 + (i === 0 ? 20 : 0);
      });
      if (coins > 0) {
        addCoins(coins);
        const y = 330 + ph / 2 + 50;
        this.add.rectangle(1010, y, 240, 64, 0x1a1033, 0.95).setStrokeStyle(4, 0xffc93c);
        this.add.image(950, y, "a-coin").setDisplaySize(42, 42);
        const ct = this.add.text(980, y, "+0", { fontFamily: FONT, fontSize: "36px", fontStyle: "900", color: "#ffc93c" }).setOrigin(0, 0.5);
        this.tweens.addCounter({ from: 0, to: coins, duration: 900, delay: 1200, onUpdate: (tw) => ct.setText(`+${Math.round(tw.getValue() ?? coins)}`), onComplete: () => sfx.coin() });
      }
    }

    // konfetti
    const colors = [0x1769ff, 0xf04452, 0xffcc00, 0x22cc4d, 0x9b5cff];
    for (let i = 0; i < 70; i++) {
      const r = this.add.rectangle(Phaser.Math.Between(0, 1280), Phaser.Math.Between(-400, -10), 8, 14, colors[i % colors.length]).setDepth(8);
      this.tweens.add({ targets: r, y: 760, angle: Phaser.Math.Between(180, 720), x: r.x + Phaser.Math.Between(-120, 120), duration: Phaser.Math.Between(2200, 4200), delay: Phaser.Math.Between(0, 1500), repeat: -1 });
    }
    sfx.win();

    // o'rtada pastda: bosh sahifa (va qayta)
    roundButton(this, 640, 640, 50, 0x5a33a8, "home", () => this.quit(), "Esc").setDepth(20);
    if (!this.cfg.online) roundButton(this, 770, 640, 50, 0x22cc4d, "retry", () => this.again(), "Enter").setDepth(20);
    const kb = this.input.keyboard!;
    kb.once("keydown-ESC", () => this.quit());
    kb.once("keydown-ENTER", () => this.again());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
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
