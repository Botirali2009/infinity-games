import { lobbyPortrait } from "../core/cosmetics";
import * as Phaser from "phaser";
import { CHARACTERS, type CharacterId } from "../config/characters";
import { getMiniGame } from "../config/minigames";
import { botCount, rowPlace, SCENE_OF, type MatchConfig, type ResultRow } from "../core/match";
import { humanTag } from "../core/names";
import { music, sfx } from "../core/sfx";
import { CUP_NAMES, rowPts, TEAM_TINT, teamStandings, tourGameCfg, type Tour } from "../core/tournament";
import { cardArt } from "../ui/gamePlate";
import { ctaButton, ghostButton, iconButton, modal, partyUi, sceneBackdrop } from "../ui/kit";
import { keepTourNavClear, placeBadge, tourCard, tourPlay, tourText } from "../ui/tourUi";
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
    keepTourNavClear(this, "step");
    sceneBackdrop(this, "dark");
    const cells = [0, 1, 2, 3].map((i) => ({ x: 326 + (i % 2) * 628, y: 214 + Math.floor(i / 2) * 280, w: 612, h: 263 }));

    const reveal: { at: number; run: () => void }[] = [];
    order.forEach((id, k) => {
      const cell = cells[k];
      const ri = rows.findIndex((r) => r.def.id === id);
      const r = rows[ri];
      const pts = rowPts(r, ri, n);
      const total = after.points[id] ?? 0;
      const team = after.teamOf?.[id];
      const tint = team !== undefined ? TEAM_TINT[team] : partyUi.player[k];
      const c = this.add.container(cell.x, cell.y);
      c.add(tourCard(this, 0, 0, cell.w, cell.h, tint, .62));
      const hero = lobbyPortrait(this, -168, 0, id, 201);
      const tag = r.human ? humanTag(r.human) : "";
      const name = tag && tag !== `P${r.human}` ? tag : r.def.name;
      const caption = tourText(this, 5, -13, name, 29, "#ffffff", "italic 900", 0);
      caption.setScale(Math.min(1, 190 / caption.width));
      const totalText = tourText(this, -48, 25, `Jami ${total - pts} ochko`, 15, "#e2e0ef", "700", 0);
      const place = rowPlace(r, ri);
      const plus = tourText(this, 274, 1, pts > 0 ? `+${pts}` : "0", 62, place === 1 ? "#ffd23f" : "#ffffff", "italic 900", 1).setScale(0);
      c.add([hero, placeBadge(this, -27, -14, place, 21), caption, totalText, plus]);
      const cover = tourCard(this, cell.x, cell.y, cell.w, cell.h, 0x141233, 1).setDepth(10);
      reveal.push({
        at: place,
        run: () => {
          this.tweens.add({ targets: cover, alpha: 0, duration: 260, onComplete: () => cover.destroy() });
          this.tweens.add({ targets: plus, scale: 1, duration: 360, ease: "Back.out", delay: 150 });
          this.tweens.addCounter({ from: total - pts, to: total, duration: 500, delay: 450, onUpdate: (tw) => totalText.setText(`Jami ${Math.round(tw.getValue() ?? total)} ochko`) });
          if (place === 1 && pts > 0) {
            sfx.coin();
            this.coinRain(cell, pts);
            this.tweens.add({ targets: hero, y: hero.y - 26, duration: 220, yoyo: true, repeat: 2, ease: "Quad.out", delay: 200 });
          } else if (pts === 0) {
            sfx.hit();
            this.tomato(cell, hero, c);
          }
        },
      });
    });
    const before = this.d.before;
    const done = before.index + 1;
    const cup = after.cup ?? "random";
    const thumb = this.add.image(34, 43, `ui-cup-${cup}`);
    thumb.setScale(46 / thumb.height);
    tourText(this, 64, 29, CUP_NAMES[cup], 13, "#bcbdd4", "700", 0).setLetterSpacing(1.4);
    tourText(this, 64, 52, `${done} / ${after.games.length} · ${getMiniGame(before.games[before.index]).title}`, 24, "#ffffff", "italic 900", 0);
    const progress = this.add.graphics();
    after.games.forEach((_, i) => {
      const x = 730 + (i - (after.games.length - 1) / 2) * 21;
      const current = i === before.index;
      progress.fillStyle(current ? 0xffffff : i < before.index ? 0xffd23f : 0x585675);
      progress.fillRoundedRect(x - (current ? 12 : 5), 38, current ? 24 : 10, 10, 5);
    });
    if (after.cup === "teams") {
      const ts = teamStandings(after).sort((a, b) => a.team - b.team);
      tourText(this, 1000, 43, `${ts[0].pts} : ${ts[1].pts}`, 24);
    }
    const quit = iconButton(this, 1236, 43, (g, c) => {
      g.lineStyle(2.5, c).beginPath().moveTo(-5, -5).lineTo(5, 5).moveTo(5, -5).lineTo(-5, 5).strokePath();
    }, () => this.askQuit());

    const next = after.games[after.index];
    if (next) {
      cardArt(this, 65, 672, `thumb-${next}`, 90, 56);
      tourText(this, 122, 661, "KEYINGI O‘YIN", 12, "#bcbdd4", "700", 0).setLetterSpacing(1.3);
      tourText(this, 122, 681, getMiniGame(next).title, 18, "#ffffff", "700", 0);
    }
    const button = ctaButton(this, 1168, 669, 179, 52, next ? "Davom" : "Yakun", () => this.next(), { icon: tourPlay, fontSize: 22, iconX: -52 });
    markHostUi(this.add.container(0, 0, [quit, button]));

    reveal.sort((a, b) => b.at - a.at);
    reveal.forEach((r, i) => this.time.delayedCall(600 + i * 1100, r.run));
    const endAt = 600 + reveal.length * 1100 + 1400;
    const timer = this.time.delayedCall(endAt, () => this.next());
    const ring = this.add.graphics({ x: 1049, y: 669 });
    const remaining = tourText(this, 1049, 669, String(Math.ceil(endAt / 1000)), 14);
    const paint = () => {
      const left = timer.getRemaining();
      ring.clear().lineStyle(4, 0x585675).strokeCircle(0, 0, 19);
      if (left > 0) ring.lineStyle(4, 0xffd23f).beginPath().arc(0, 0, 19, -Math.PI / 2, -Math.PI / 2 + left / endAt * Math.PI * 2).strokePath();
      remaining.setText(String(Math.ceil(left / 1000)));
    };
    paint();
    this.time.addEvent({ delay: 50, loop: true, callback: paint });
    const enter = () => this.next();
    const escape = () => {
      const dialog = this.children.getByName("quitAsk");
      if (dialog) dialog.destroy();
      else this.askQuit();
    };
    this.input.keyboard?.on("keydown-ENTER", enter).on("keydown-ESC", escape);
    this.events.once("shutdown", () => this.input.keyboard?.off("keydown-ENTER", enter).off("keydown-ESC", escape));
  }

  /** ochko olganlarga tanga yomg'iri */
  private coinRain(cell: { x: number; y: number; w: number; h: number }, pts: number) {
    for (let i = 0; i < 5 + pts * 3; i++) {
      const x = cell.x + Phaser.Math.Between(-cell.w / 2 + 30, cell.w / 2 - 30);
      const coin = this.add.image(x, cell.y - cell.h / 2 + 18, "a-coin").setDisplaySize(30, 30).setDepth(5);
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
    const close = () => q.destroy();
    const q = modal(this, 510, 198, "Turnirdan chiqasizmi?", close).setName("quitAsk");
    q.add([
      ghostButton(this, -105, 35, 170, 50, "Chiqish", () => this.quit()),
      ctaButton(this, 105, 35, 170, 50, "Davom", close, { fontSize: 20 }),
    ]);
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
