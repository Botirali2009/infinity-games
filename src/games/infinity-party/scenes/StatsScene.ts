import * as Phaser from "phaser";
import { CHARACTERS, getCharacter, type CharacterId } from "../config/characters";
import { getMiniGame, type MiniGameId } from "../config/minigames";
import type { MatchConfig } from "../core/match";
import { loadStats, resetStats, type PartyStats } from "../core/stats";
import { button, FONT } from "../ui/button";
import { ICON_CHART, ICON_CUP, ICON_FLAME, ICON_GLOBE, ICON_MEDAL, ICON_PERCENT, ICON_PLAY, ICON_TARGET, ICON_USERS, type Draw } from "../ui/drawicons";
import { StripeBar } from "../ui/stripebar";
import { backdrop } from "./MenuScene";

const TABS = ["UMUMIY", "PERSONAJLAR", "O'YINLAR", "TURNIR", "ONLAYN"] as const;
type Tab = (typeof TABS)[number];
const PER_PAGE = 10;

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const title = (id: string) => {
  try {
    return getMiniGame(id as MiniGameId).title;
  } catch {
    return id.toUpperCase();
  }
};
const txt = (size: number, color = "#ffffff", weight = "900") => ({ fontFamily: FONT, fontSize: `${size}px`, fontStyle: weight, color });

/**
 * Statistika (Stickman Party'dagidek): umumiy natijalar, personajlar (botlar ham), mini-o'yinlar, turnirlar va onlayn.
 * Ma'lumot shu qurilmada (core/stats.ts).
 */
export class StatsScene extends Phaser.Scene {
  private last?: MatchConfig;
  private tab: Tab = "UMUMIY";
  private page = 0;
  private body!: Phaser.GameObjects.Container;
  private tabBtns: { tab: Tab; bg: Phaser.GameObjects.Rectangle; t: Phaser.GameObjects.Text }[] = [];
  private s!: PartyStats;

  constructor() {
    super("Stats");
  }

  init(data?: Partial<MatchConfig>) {
    if (data?.humans) this.last = data as MatchConfig;
  }

  create() {
    this.s = loadStats();
    this.tabBtns = [];
    backdrop(this);

    // orqaga
    const back = this.add.container(64, 54);
    const bbg = this.add.circle(0, 0, 28, 0x1a1033, 0.92).setStrokeStyle(3, 0x9b5cff).setInteractive({ useHandCursor: true });
    const arr = this.add.graphics();
    arr.lineStyle(5, 0xffffff).beginPath().moveTo(10, 0).lineTo(-8, 0).moveTo(-1, -8).lineTo(-9, 0).lineTo(-1, 8).strokePath();
    back.add([bbg, arr]);
    const toTitle = () => this.scene.start("Title", this.last);
    bbg.on("pointerover", () => back.setScale(1.08)).on("pointerout", () => back.setScale(1)).on("pointerup", toTitle);

    const head = this.add.graphics({ x: 488, y: 56 });
    ICON_CHART(head, 0xffc93c);
    this.add.text(520, 56, "STATISTIKA", txt(40, "#ffc93c")).setOrigin(0, 0.5).setStroke("#1a1033", 10);

    // bo'limlar
    const widths = [150, 210, 170, 150, 150];
    const gap = 10;
    let x = 640 - (widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1)) / 2;
    TABS.forEach((tab, i) => {
      const w = widths[i];
      const bg = this.add.rectangle(x + w / 2, 118, w, 44, 0x1a1033, 0.9).setStrokeStyle(3, 0x4a4470).setInteractive({ useHandCursor: true });
      const t = this.add.text(x + w / 2, 118, tab, txt(18)).setOrigin(0.5);
      bg.on("pointerup", () => this.show(tab));
      this.tabBtns.push({ tab, bg, t });
      x += w + gap;
    });

    this.body = this.add.container(0, 0);
    this.show(this.tab);

    const kb = this.input.keyboard!;
    kb.on("keydown-ESC", toTitle);
    kb.on("keydown-RIGHT", () => this.show(TABS[(TABS.indexOf(this.tab) + 1) % TABS.length]));
    kb.on("keydown-LEFT", () => this.show(TABS[(TABS.indexOf(this.tab) + TABS.length - 1) % TABS.length]));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
  }

  private show(tab: Tab) {
    if (tab !== this.tab) this.page = 0;
    this.tab = tab;
    for (const b of this.tabBtns) {
      const on = b.tab === tab;
      b.bg.setFillStyle(on ? 0xffc93c : 0x1a1033, on ? 1 : 0.9).setStrokeStyle(3, on ? 0x1a1033 : 0x4a4470);
      b.t.setColor(on ? "#1a1033" : "#ffffff");
    }
    this.body.removeAll(true);
    if (tab === "UMUMIY") this.overview();
    else if (tab === "PERSONAJLAR") this.characters();
    else if (tab === "O'YINLAR") this.games();
    else if (tab === "TURNIR") this.tours();
    else this.online();
  }

  /* ---------- yordamchilar ---------- */

  private add2<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.body.add(o);
    return o;
  }

  private panel(x: number, y: number, w: number, h: number, stroke = 0x4a4470) {
    return this.add2(this.add.rectangle(x, y, w, h, 0x1a1033, 0.88).setStrokeStyle(3, stroke));
  }

  /** Raqamli kartochka: ikonka, katta raqam, kichik izoh */
  private tile(x: number, y: number, icon: Draw, color: number, value: string, label: string, w = 270, h = 120) {
    this.panel(x, y, w, h);
    const ic = this.add2(this.add.graphics({ x: x - w / 2 + 44, y: y - 8 }));
    this.add2(this.add.circle(x - w / 2 + 44, y - 8, 28, color, 0.18));
    icon(ic, color);
    this.body.bringToTop(ic);
    this.add2(this.add.text(x - w / 2 + 88, y - 22, value, txt(40)).setOrigin(0, 0.5));
    this.add2(this.add.text(x - w / 2 + 88, y + 20, label, txt(15, "#b9b3e6", "800")).setOrigin(0, 0.5));
  }

  private bar(x: number, y: number, w: number, h: number, v: number, color: number) {
    const b = new StripeBar(this, x, y, w, h, color).setValue(v);
    this.body.add(b);
    return b;
  }

  private dot(x: number, y: number, id: CharacterId, r = 11) {
    return this.add2(this.add.circle(x, y, r, getCharacter(id).tint).setStrokeStyle(3, 0x1a1033));
  }

  private empty(msg = "Hali o'yin o'ynalmagan. Bir o'yin o'ynang — natijalar shu yerda chiqadi.") {
    this.add2(this.add.text(640, 380, msg, txt(22, "#d8d4ff", "800")).setOrigin(0.5).setWordWrapWidth(760).setAlign("center"));
  }

  /* ---------- bo'limlar ---------- */

  private overview() {
    const s = this.s;
    if (!s.matches) return this.empty();
    const avg = s.myMatches ? (s.myPlaces / s.myMatches).toFixed(1) : "—";
    const row1 = [
      [ICON_PLAY, 0x4388ff, `${s.myMatches}`, "O'YINLAR"],
      [ICON_MEDAL, 0xffc93c, `${s.myWins}`, "G'ALABALAR"],
      [ICON_PERCENT, 0x22cc4d, `${pct(s.myWins, s.myMatches)}%`, "G'ALABA FOIZI"],
      [ICON_FLAME, 0xff7a1a, `${s.bestStreak}`, "ENG UZUN SERIYA"],
    ] as const;
    const row2 = [
      [ICON_CUP, 0xffc93c, `${s.tours.myChamps}`, "TURNIR KUBOKLARI"],
      [ICON_TARGET, 0xf04452, avg, "O'RTACHA O'RIN"],
      [ICON_CHART, 0x9b5cff, `${s.tours.played}`, "TURNIRLAR"],
      [ICON_GLOBE, 0x1769ff, `${s.online.wins}`, "ONLAYN G'ALABA"],
    ] as const;
    row1.forEach(([ic, c, v, l], i) => this.tile(199 + i * 294, 214, ic, c, v, l));
    row2.forEach(([ic, c, v, l], i) => this.tile(199 + i * 294, 346, ic, c, v, l));

    // oxirgi o'yinlar
    this.add2(this.add.text(66, 430, "OXIRGI O'YINLAR", txt(20, "#ffc93c")).setOrigin(0, 0.5));
    this.add2(this.add.text(1214, 430, "Sariq ramka — siz yutgan o'yin", txt(14, "#b9b3e6", "700")).setOrigin(1, 0.5));
    s.history.slice(0, 5).forEach((h, i) => {
      const y = 476 + i * 44;
      this.panel(640, y, 1148, 38, h.me === 1 ? 0xffc93c : 0x4a4470);
      this.add2(this.add.text(84, y, title(h.game), txt(18)).setOrigin(0, 0.5));
      const tags = [h.tour ? "turnir" : "", h.online ? "onlayn" : ""].filter(Boolean).join(" · ");
      if (tags) this.add2(this.add.text(370, y, tags, txt(14, "#b9b3e6", "800")).setOrigin(0, 0.5));
      h.order.forEach(([c, hu], k) => {
        const x = 560 + k * 120;
        this.add2(this.add.text(x - 18, y, `${k + 1}`, txt(16, "#b9b3e6")).setOrigin(0.5));
        this.dot(x, y, c, 9);
        this.add2(this.add.text(x + 14, y, hu ? `P${hu}` : "bot", txt(14, hu ? "#ffffff" : "#8f88b8", "800")).setOrigin(0, 0.5));
      });
      this.add2(this.add.text(1196, y, h.me ? `${h.me}-o'rin` : "—", txt(18, h.me === 1 ? "#ffc93c" : "#ffffff")).setOrigin(1, 0.5));
    });

    // tozalash
    const clear = button(this, 1150, 56, "TOZALASH", () => this.confirmReset(), { w: 170, h: 44, color: 0x6b6680 });
    this.body.add(clear);
  }

  private characters() {
    const s = this.s;
    if (!s.matches) return this.empty();
    const maxW = Math.max(1, ...CHARACTERS.map((c) => s.chars[c.id].wins));
    CHARACTERS.forEach((c, i) => {
      const st = s.chars[c.id];
      const x = 190 + i * 300;
      const leader = st.wins === maxW && st.wins > 0;
      this.panel(x, 420, 276, 500, leader ? 0xffc93c : c.tint);
      const img = this.add2(this.add.image(x, 268, `lobby-${c.id}`));
      img.setScale(Math.min(170 / img.width, 170 / img.height));
      if (leader) {
        const cr = this.add2(this.add.graphics({ x, y: 176 }));
        cr.fillStyle(0xffc93c).fillTriangle(-26, 10, -26, -10, -10, 2).fillTriangle(26, 10, 26, -10, 10, 2).fillTriangle(-14, 10, 14, 10, 0, -16).fillRect(-26, 6, 52, 10);
      }
      this.add2(this.add.text(x, 372, c.name, txt(30, c.color)).setOrigin(0.5).setStroke("#1a1033", 6));
      const line = (y: number, label: string, value: string) => {
        this.add2(this.add.text(x - 114, y, label, txt(16, "#b9b3e6", "800")).setOrigin(0, 0.5));
        this.add2(this.add.text(x + 114, y, value, txt(20)).setOrigin(1, 0.5));
      };
      line(420, "G'alaba", `${st.wins}`);
      line(456, "O'yinchi bo'lib", `${st.humanWins}`);
      line(492, "Bot bo'lib", `${st.botWins}`);
      line(528, "O'yinlar", `${st.played}`);
      line(564, "O'rtacha o'rin", st.played ? (st.places / st.played).toFixed(1) : "—");
      this.add2(this.add.text(x - 114, 604, `G'alaba foizi ${pct(st.wins, st.played)}%`, txt(14, "#b9b3e6", "800")).setOrigin(0, 0.5));
      this.bar(x, 634, 220, 18, st.played ? st.wins / st.played : 0, c.tint);
    });
  }

  private games() {
    const s = this.s;
    const list = Object.entries(s.games).sort((a, b) => b[1].played - a[1].played);
    if (!list.length) return this.empty();
    const pages = Math.ceil(list.length / PER_PAGE);
    this.page = Math.min(this.page, pages - 1);
    list.slice(this.page * PER_PAGE, (this.page + 1) * PER_PAGE).forEach(([id, g], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 352 + col * 576;
      const y = 196 + row * 86;
      this.panel(x, y, 556, 76);
      if (this.textures.exists(`thumb-${id}`)) this.add2(this.add.image(x - 228, y, `thumb-${id}`).setDisplaySize(96, 58));
      this.add2(this.add.text(x - 168, y - 16, title(id), txt(19)).setOrigin(0, 0.5));
      this.add2(this.add.text(x - 168, y + 16, `${g.played} marta`, txt(14, "#b9b3e6", "800")).setOrigin(0, 0.5));
      const top = (Object.entries(g.wins) as [CharacterId, number][]).sort((a, b) => b[1] - a[1])[0];
      if (top) {
        this.add2(this.add.text(x + 30, y - 16, "Ko'p yutgan", txt(13, "#b9b3e6", "800")).setOrigin(0, 0.5));
        this.dot(x + 40, y + 14, top[0], 9);
        this.add2(this.add.text(x + 56, y + 14, `${getCharacter(top[0]).name} ${top[1]}`, txt(16, getCharacter(top[0]).color)).setOrigin(0, 0.5));
      }
      const ic = this.add2(this.add.graphics({ x: x + 196, y }));
      ICON_MEDAL(ic, 0xffc93c);
      this.add2(this.add.text(x + 216, y, `${g.myWins}`, txt(22)).setOrigin(0, 0.5));
    });
    if (pages > 1) {
      const mk = (x: number, dir: number) => {
        const b = this.add2(this.add.circle(x, 664, 24, 0x1a1033).setStrokeStyle(3, 0x9b5cff).setInteractive({ useHandCursor: true }));
        const g = this.add2(this.add.graphics({ x, y: 664 }));
        g.fillStyle(0xffffff).fillTriangle(dir * 9, 0, -dir * 6, -9, -dir * 6, 9);
        b.on("pointerup", () => {
          this.page = (this.page + dir + pages) % pages;
          this.show(this.tab);
        });
      };
      mk(560, -1);
      mk(720, 1);
      this.add2(this.add.text(640, 664, `${this.page + 1} / ${pages}`, txt(18)).setOrigin(0.5));
    }
    this.add2(this.add.text(1214, 664, "Medal — siz yutgan o'yinlar", txt(14, "#b9b3e6", "700")).setOrigin(1, 0.5));
  }

  private tours() {
    const t = this.s.tours;
    if (!t.played) return this.empty("Hali turnir o'ynalmagan. Bosh sahifadagi TURNIR tugmasi bilan boshlang.");
    this.tile(352, 214, ICON_CHART, 0x9b5cff, `${t.played}`, "O'YNALGAN TURNIRLAR", 556);
    this.tile(928, 214, ICON_CUP, 0xffc93c, `${t.myChamps}`, "SIZNING KUBOKLARINGIZ", 556);
    this.add2(this.add.text(66, 312, "KIM KO'P CHEMPION BO'LGAN", txt(20, "#ffc93c")).setOrigin(0, 0.5));
    const max = Math.max(1, ...CHARACTERS.map((c) => (t.champs[c.id]?.human ?? 0) + (t.champs[c.id]?.bot ?? 0)));
    CHARACTERS.forEach((c, i) => {
      const ch = t.champs[c.id] ?? { human: 0, bot: 0 };
      const y = 370 + i * 76;
      this.panel(640, y, 1148, 64);
      this.dot(96, y, c.id, 14);
      this.add2(this.add.text(122, y, c.name, txt(24, c.color)).setOrigin(0, 0.5));
      this.bar(560, y, 520, 22, (ch.human + ch.bot) / max, c.tint);
      const ic = this.add2(this.add.graphics({ x: 860, y }));
      ICON_CUP(ic, 0xffc93c);
      this.add2(this.add.text(886, y, `${ch.human + ch.bot}`, txt(24)).setOrigin(0, 0.5));
      this.add2(this.add.text(1196, y, `o'yinchi ${ch.human} · bot ${ch.bot}`, txt(16, "#b9b3e6", "800")).setOrigin(1, 0.5));
    });
  }

  private online() {
    const o = this.s.online;
    if (!o.matches) return this.empty("Hali onlayn o'ynalmagan. Do'stingiz bilan onlayn xonada o'ynang.");
    this.tile(240, 214, ICON_GLOBE, 0x1769ff, `${o.matches}`, "ONLAYN O'YINLAR", 360);
    this.tile(640, 214, ICON_MEDAL, 0xffc93c, `${o.wins}`, "G'ALABALAR", 360);
    this.tile(1040, 214, ICON_PERCENT, 0x22cc4d, `${pct(o.wins, o.matches)}%`, "G'ALABA FOIZI", 360);
    this.add2(this.add.text(66, 312, "DO'STLAR BILAN", txt(20, "#ffc93c")).setOrigin(0, 0.5));
    const vs = Object.entries(o.vs).sort((a, b) => b[1].w + b[1].l - (a[1].w + a[1].l)).slice(0, 5);
    if (!vs.length) this.add2(this.add.text(66, 360, "Boshqa o'yinchilar bilan hali o'ynalmagan", txt(16, "#b9b3e6", "800")).setOrigin(0, 0.5));
    vs.forEach(([name, r], i) => {
      const y = 364 + i * 66;
      this.panel(640, y, 1148, 56);
      const ic = this.add2(this.add.graphics({ x: 96, y }));
      ICON_USERS(ic, 0xd8d4ff);
      this.add2(this.add.text(126, y, name, txt(22)).setOrigin(0, 0.5));
      this.bar(640, y, 420, 20, r.w + r.l ? r.w / (r.w + r.l) : 0, 0x22cc4d);
      this.add2(this.add.text(1196, y, `yutdingiz ${r.w} · yutqazdingiz ${r.l}`, txt(16, "#b9b3e6", "800")).setOrigin(1, 0.5));
    });
  }

  private confirmReset() {
    const ov = this.add.container(0, 0).setDepth(500);
    ov.add(this.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.75).setOrigin(0).setInteractive());
    ov.add(this.add.rectangle(640, 360, 560, 250, 0x1a1033).setStrokeStyle(4, 0xf04452));
    ov.add(this.add.text(640, 290, "Statistika tozalansinmi?", txt(28)).setOrigin(0.5));
    ov.add(this.add.text(640, 334, "Barcha natijalar o'chadi, qaytarib bo'lmaydi", txt(16, "#b9b3e6", "700")).setOrigin(0.5));
    ov.add(
      button(this, 520, 410, "TOZALASH", () => {
        resetStats();
        this.s = loadStats();
        ov.destroy();
        this.show("UMUMIY");
      }, { w: 210, h: 54, color: 0xf04452 }),
    );
    ov.add(button(this, 760, 410, "BEKOR", () => ov.destroy(), { w: 210, h: 54, color: 0x6b6680 }));
  }
}
