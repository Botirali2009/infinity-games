import { lobbyPortrait } from "../core/cosmetics";
import * as Phaser from "phaser";
import { CHARACTERS, type CharacterId } from "../config/characters";
import { getMiniGame } from "../config/minigames";
import { botCount, pinToScreen, rowPlace, SCENE_OF, type MatchConfig, type ResultRow } from "../core/match";
import { humanTag } from "../core/names";
import { music, sfx } from "../core/sfx";
import { rowPts, TEAM_HEX, TEAM_TINT, teamStandings, tourGameCfg, type Tour } from "../core/tournament";
import { button, FONT } from "../ui/button";
import { markHostUi } from "../online/session";

interface StepData {
  cfg: MatchConfig;
  rows: ResultRow[];
  before: Tour;
  after: Tour;
}

/**
 * Turnirda o'yinlar orasidagi oyna: ekran 4 ga bo'linadi, har bo'lakda bitta ishtirokchi.
 * Bo'laklar qorong'i holda turadi va birin-ketin (oxirgi o'rindan birinchiga) ochiladi: "+N" ochko.
 * Ochko olganlarga tanga sochiladi, 0 olganga pomidor otiladi. Keyin keyingi o'yin o'zi boshlanadi.
 */
export class TourStepScene extends Phaser.Scene {
  private d!: StepData;
  private moved = false;

  constructor() {
    super("TourStep");
  }

  init(d: StepData) {
    this.d = d;
    this.moved = false;
  }

  create() {
    music.play("menu");
    const { cfg, rows, after } = this.d;
    const n = rows.length;
    // bo'laklar tartibi: o'yinchilar joyi bo'yicha (P1, P2, ... keyin botlar)
    const humans = cfg.humans;
    const bots = CHARACTERS.filter((c) => !humans.includes(c.id)).slice(0, botCount(cfg)).map((c) => c.id);
    const order: CharacterId[] = [...humans, ...bots].filter((id) => rows.some((r) => r.def.id === id));
    for (const r of rows) if (!order.includes(r.def.id)) order.push(r.def.id);
    const cells = order.length <= 2 ? [{ x: 320, y: 360, w: 640, h: 720 }, { x: 960, y: 360, w: 640, h: 720 }] : [0, 1, 2, 3].map((i) => ({ x: 320 + (i % 2) * 640, y: 180 + Math.floor(i / 2) * 360, w: 640, h: 360 }));

    const reveal: { at: number; run: () => void }[] = [];
    order.forEach((id, k) => {
      const cell = cells[k];
      const ri = rows.findIndex((r) => r.def.id === id);
      const r = rows[ri];
      const pts = rowPts(r, ri, n);
      const total = after.points[id] ?? 0;
      const team = after.teamOf?.[id];
      const tint = team !== undefined ? TEAM_TINT[team] : r.def.tint;
      const dark = Phaser.Display.Color.ValueToColor(tint).darken(45).color;
      const c = this.add.container(cell.x, cell.y);
      c.add(this.add.rectangle(0, 0, cell.w, cell.h, dark).setStrokeStyle(6, 0x0b0620));
      // nur
      const rays = this.add.graphics();
      rays.fillStyle(tint, 0.25);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        rays.fillTriangle(0, 0, Math.cos(a) * 420, Math.sin(a) * 420, Math.cos(a + 0.2) * 420, Math.sin(a + 0.2) * 420);
      }
      c.add(rays);
      this.tweens.add({ targets: rays, angle: 360, duration: 14000, repeat: -1 });
      const hero = lobbyPortrait(this, -cell.w * 0.18, cell.h * 0.08, id, cell.h * 0.78);
      c.add(hero);
      const name = r.human ? humanTag(r.human) : `${r.def.name}`;
      c.add(this.add.text(-cell.w / 2 + 20, cell.h / 2 - 50, name, { fontFamily: FONT, fontSize: "24px", fontStyle: "900", color: team !== undefined ? TEAM_HEX[team] : r.def.color, stroke: "#0b0620", strokeThickness: 6 }));
      // umumiy ochko: kubok ikonkasi bilan
      const cup = this.add.image(cell.w / 2 - 110, cell.h / 2 - 36, "ui-cup-champ");
      cup.setScale(40 / cup.height);
      const totT = this.add.text(cell.w / 2 - 84, cell.h / 2 - 36, String(total - pts), { fontFamily: FONT, fontSize: "30px", fontStyle: "900", color: "#ffffff", stroke: "#0b0620", strokeThickness: 6 }).setOrigin(0, 0.5);
      c.add([cup, totT]);
      const plus = this.add.text(cell.w * 0.2, 0, pts > 0 ? `+${pts}` : "0", { fontFamily: FONT, fontSize: cell.h > 400 ? "120px" : "96px", fontStyle: "900", color: pts > 0 ? "#ffc93c" : "#ff8a8a", stroke: "#0b0620", strokeThickness: 12 }).setOrigin(0.5).setScale(0);
      c.add(plus);
      // qopqoq
      const cover = this.add.rectangle(cell.x, cell.y, cell.w, cell.h, 0x05030c).setStrokeStyle(6, 0x0b0620).setDepth(10);
      const q = this.add.text(cell.x, cell.y, "?", { fontFamily: FONT, fontSize: "80px", fontStyle: "900", color: "#2a2140" }).setOrigin(0.5).setDepth(11);
      const place = rowPlace(r, ri);
      reveal.push({
        at: place,
        run: () => {
          this.tweens.add({ targets: [cover, q], alpha: 0, duration: 260, onComplete: () => (cover.destroy(), q.destroy()) });
          this.tweens.add({ targets: plus, scale: 1, duration: 360, ease: "Back.out", delay: 150 });
          this.tweens.addCounter({ from: total - pts, to: total, duration: 500, delay: 450, onUpdate: (tw) => totT.setText(String(Math.round(tw.getValue() ?? total))) });
          if (pts > 0) {
            sfx.coin();
            this.coinRain(cell, pts);
            this.tweens.add({ targets: hero, y: hero.y - 26, duration: 220, yoyo: true, repeat: 2, ease: "Quad.out", delay: 200 });
          } else {
            sfx.hit();
            this.tomato(cell, hero, c);
          }
        },
      });
    });
    // bo'sh bo'laklar (3 kishi bo'lsa)
    for (let k = order.length; k < cells.length; k++) this.add.rectangle(cells[k].x, cells[k].y, cells[k].w, cells[k].h, 0x05030c).setStrokeStyle(6, 0x0b0620);

    // tepada: o'yin nomi va tartib raqami (2x2 da jamoalar hisobi)
    const bar = this.add.container(640, 0).setDepth(20);
    const done = this.d.before.index + 1;
    const title = `${getMiniGame(this.d.before.games[this.d.before.index]).title} · ${done}/${after.games.length}`;
    const tt = this.add.text(0, 22, title, { fontFamily: FONT, fontSize: "20px", fontStyle: "900", color: "#ffffff", backgroundColor: "#0b0620e6", padding: { x: 14, y: 6 } }).setOrigin(0.5, 0);
    bar.add(tt);
    if (after.cup === "teams") {
      const ts = teamStandings(after).sort((a, b) => a.team - b.team);
      bar.add(this.add.text(0, 62, `${ts[0].pts} : ${ts[1].pts}`, { fontFamily: FONT, fontSize: "26px", fontStyle: "900", color: "#ffffff", backgroundColor: "#0b0620e6", padding: { x: 14, y: 4 } }).setOrigin(0.5, 0));
    }

    // chiqish (tasdiq bilan)
    const quit = button(this, 1210, 40, "", () => this.askQuit(), { w: 64, h: 50, color: 0x5a33a8 }).setDepth(30);
    const hg = this.add.graphics({ x: 1210, y: 38 }).setDepth(31);
    hg.fillStyle(0xffffff).fillTriangle(-14, 0, 0, -14, 14, 0).fillRect(-10, -1, 20, 14);
    void quit;

    // oxirgi o'rindan birinchiga qarab ochiladi
    reveal.sort((a, b) => b.at - a.at);
    reveal.forEach((r, i) => this.time.delayedCall(600 + i * 1100, r.run));
    const endAt = 600 + reveal.length * 1100 + 1400;
    this.time.delayedCall(endAt, () => this.next());
    this.input.keyboard?.once("keydown-ENTER", () => this.next());
    markHostUi(bar);
  }

  /** ochko olganlarga tanga yomg'iri */
  private coinRain(cell: { x: number; y: number; w: number; h: number }, pts: number) {
    for (let i = 0; i < 6 + pts * 6; i++) {
      const x = cell.x + Phaser.Math.Between(-cell.w / 2 + 30, cell.w / 2 - 30);
      const coin = this.add.image(x, cell.y - cell.h / 2 - 20, "a-coin").setDisplaySize(30, 30).setDepth(5);
      this.tweens.add({
        targets: coin,
        y: cell.y + cell.h / 2 - 20,
        angle: Phaser.Math.Between(-360, 360),
        duration: Phaser.Math.Between(700, 1200),
        delay: Phaser.Math.Between(0, 500),
        ease: "Quad.in",
        onComplete: () => this.tweens.add({ targets: coin, alpha: 0, duration: 300, onComplete: () => coin.destroy() }),
      });
    }
  }

  /** 0 ochko: yuziga pomidor otiladi */
  private tomato(cell: { x: number; y: number; w: number; h: number }, hero: Phaser.GameObjects.Container, c: Phaser.GameObjects.Container) {
    const hx = cell.x + hero.x, hy = cell.y + hero.y - hero.displayHeight * 0.22;
    const t = this.add.image(cell.x + cell.w / 2 + 40, cell.y - cell.h / 2, "ui-tomato").setDepth(6);
    t.setScale(60 / t.height);
    this.tweens.add({
      targets: t,
      x: hx,
      y: hy,
      angle: -540,
      duration: 420,
      delay: 200,
      ease: "Quad.in",
      onComplete: () => {
        t.destroy();
        const sp = this.add.image(hero.x, hero.y - hero.displayHeight * 0.22, "ui-splat").setScale(0.2);
        c.add(sp);
        this.tweens.add({ targets: sp, scale: (hero.displayWidth * 0.55) / sp.width, duration: 160, ease: "Back.out" });
        this.tweens.add({ targets: hero, angle: -8, duration: 80, yoyo: true, repeat: 3 });
      },
    });
  }

  private askQuit() {
    if (this.children.getByName("quitAsk")) return;
    const q = this.add.container(0, 0).setDepth(60).setName("quitAsk");
    q.add(this.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.6).setOrigin(0).setInteractive());
    q.add(this.add.rectangle(640, 360, 520, 240, 0x1a1033, 0.98).setStrokeStyle(5, 0xf04452));
    q.add(this.add.text(640, 300, "TURNIRDAN CHIQASIZMI?", { fontFamily: FONT, fontSize: "30px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5));
    q.add(button(this, 530, 400, "CHIQISH", () => this.quit(), { w: 190, color: 0xf04452 }));
    q.add(button(this, 750, 400, "DAVOM", () => q.destroy(), { w: 190, color: 0x5a33a8 }));
    pinToScreen(q);
    // savol ochiq turganda keyingi o'yinga o'tib ketmasin
    this.time.paused = true;
    q.once("destroy", () => (this.time.paused = false));
  }

  private quit() {
    this.moved = true;
    this.time.paused = false;
    if (this.d.cfg.online) return import("../online/session").then((m) => m.onlineSession.get()?.exit());
    this.scene.start("Title");
  }

  private next() {
    if (this.moved || this.children.getByName("quitAsk")) return;
    this.moved = true;
    const { cfg, after } = this.d;
    if (after.index >= after.games.length) this.scene.start("TourResults", { ...cfg, tour: after });
    else {
      const next = tourGameCfg({ ...cfg, tour: after }, after);
      this.scene.start(SCENE_OF[next.game]!, next);
    }
  }
}
