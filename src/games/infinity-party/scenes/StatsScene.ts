import { arcadePanel } from "../ui/arcadePanel";
import { lobbyPortrait } from "../core/cosmetics";
import * as Phaser from "phaser";
import { music } from "../core/sfx";
import { CHARACTERS, getCharacter, type CharacterId } from "../config/characters";
import { getMiniGame, type MiniGameId } from "../config/minigames";
import type { MatchConfig } from "../core/match";
import { highScores, levelOf, loadStats, localChar, localName, resetStats, setLocalChar, setLocalName, xpOf, type PartyStats } from "../core/stats";
import { button, FONT } from "../ui/button";
import { ICON_CHART, ICON_CUP, ICON_FLAME, ICON_GLOBE, ICON_MEDAL, ICON_PERCENT, ICON_PLAY, ICON_TARGET, ICON_USERS, type Draw } from "../ui/drawicons";
import { StripeBar } from "../ui/stripebar";
import { backdrop } from "./MenuScene";

const TABS = ["PROFIL", "REYTING", "UMUMIY", "PERSONAJLAR", "O'YINLAR", "TURNIR", "ONLAYN"] as const;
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
  private tab: Tab = "PROFIL";
  private page = 0;
  private body!: Phaser.GameObjects.Container;
  private tabBtns: { tab: Tab; active: Phaser.GameObjects.Graphics; t: Phaser.GameObjects.Text }[] = [];
  private s!: PartyStats;
  private nameInput?: HTMLInputElement;
  private head!: Phaser.GameObjects.Text;

  constructor() {
    super("Stats");
  }

  init(data?: Partial<MatchConfig> & { tab?: Tab }) {
    if (data?.humans) this.last = data as MatchConfig;
    if (data?.tab) this.tab = data.tab;
  }

  create() {
    music.play("menu");
    this.s = loadStats();
    this.tabBtns = [];
    backdrop(this);
    this.add.rectangle(640, 360, 1280, 720, 0x100b27, .78);
    const wash = this.add.graphics();
    wash.fillGradientStyle(0x3b216e, 0x201650, 0x120d2d, 0x142143, .52).fillRect(0, 0, 1280, 720);

    // orqaga
    const back = this.add.container(64, 54);
    const bbg = this.add.circle(0, 0, 28, 0x231a48).setStrokeStyle(1, 0x645297).setInteractive({ useHandCursor: true });
    const arr = this.add.graphics();
    arr.lineStyle(3, 0xe9e1ff).beginPath().moveTo(10, 0).lineTo(-8, 0).moveTo(-1, -8).lineTo(-9, 0).lineTo(-1, 8).strokePath();
    back.add([bbg, arr]);
    const toTitle = () => this.scene.start("Title", this.last);
    bbg.on("pointerover", () => back.setScale(1.08)).on("pointerout", () => back.setScale(1)).on("pointerup", toTitle);

    this.head = this.add.text(640, 54, "", txt(38, "#f5efff")).setOrigin(0.5);

    // bo'limlar
    const widths = [130, 140, 130, 180, 140, 120, 130];
    const gap = 10;
    let x = 640 - (widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1)) / 2;
    arcadePanel(this, 640, 118, 1024, 55, 0x1d153f, 0x463569);
    TABS.forEach((tab, i) => {
      const w = widths[i];
      const active = this.add.graphics();
      active.fillStyle(0x6945c5).fillRoundedRect(x + 2, 98, w - 4, 40, 12);
      const bg = this.add.rectangle(x + w / 2, 118, w, 44).setInteractive({ useHandCursor: true });
      const t = this.add.text(x + w / 2, 118, tab, txt(18)).setOrigin(0.5);
      bg.on("pointerup", () => this.show(tab));
      this.tabBtns.push({ tab, active, t });
      x += w + gap;
    });

    this.body = this.add.container(0, 0);
    this.show(this.tab);

    const kb = this.input.keyboard!;
    kb.on("keydown-ESC", toTitle);
    kb.on("keydown-RIGHT", () => this.show(TABS[(TABS.indexOf(this.tab) + 1) % TABS.length]));
    kb.on("keydown-LEFT", () => this.show(TABS[(TABS.indexOf(this.tab) + TABS.length - 1) % TABS.length]));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      kb.removeAllListeners();
      this.nameInput?.remove();
    });
  }

  private show(tab: Tab) {
    if (tab !== this.tab) this.page = 0;
    this.tab = tab;
    for (const b of this.tabBtns) {
      const on = b.tab === tab;
      b.active.setVisible(on);
      b.t.setColor(on ? "#ffffff" : "#c6bae9");
    }
    this.body.removeAll(true);
    this.nameInput?.remove();
    this.nameInput = undefined;
    this.head.setText(tab === "PROFIL" ? "PROFIL" : "STATISTIKA");
    if (tab === "PROFIL") this.profile();
    else if (tab === "REYTING") this.ranking();
    else if (tab === "UMUMIY") this.overview();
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
    return this.add2(arcadePanel(this, x, y, w, h, 0x241b46, stroke));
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

  private profile() {
    const s = this.s;
    const me = getCharacter(localChar());
    const lv = levelOf(xpOf(s));

    const left = 302;
    const surface = 0x221947;
    this.add2(arcadePanel(this, left, 415, 484, 500, surface, 0x594481));
    const header = this.add2(this.add.graphics());
    header.fillStyle(0x352369, .65).fillRoundedRect(73, 179, 458, 245, 15);
    const img = this.add2(lobbyPortrait(this, left, 296, me.id, 218));
    this.tweens.add({ targets: img, y: 288, duration: 1400, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    const arrow = (x: number, dir: number) => {
      const hit = this.add2(this.add.circle(x, 296, 24, 0x24204f).setStrokeStyle(1.5, 0x8166bd).setInteractive({ useHandCursor: true }));
      const g = this.add2(this.add.graphics({ x, y: 296 }));
      g.lineStyle(3, 0xf0eaff).beginPath().moveTo(-dir * 4, -8).lineTo(dir * 4, 0).lineTo(-dir * 4, 8).strokePath();
      hit.on("pointerover", () => hit.setFillStyle(0x593c9d));
      hit.on("pointerout", () => hit.setFillStyle(0x24204f));
      hit.on("pointerup", () => {
        const i = CHARACTERS.findIndex((c) => c.id === me.id);
        setLocalChar(CHARACTERS[(i + dir + CHARACTERS.length) % CHARACTERS.length].id);
        this.show("PROFIL");
      });
    };
    arrow(108, -1);
    arrow(496, 1);

    this.add2(this.add.text(left, 406, me.name, txt(17, "#d7c5ff")).setOrigin(0.5));
    const name = localName() || "MEHMON";
    const nameT = this.add2(this.add.text(left - 14, 463, name, txt(38, "#f8f3ff")).setOrigin(0.5));
    nameT.setScale(Math.min(1, 340 / Math.max(1, nameT.width)));
    const pen = this.add2(this.add.container(Math.min(500, left - 14 + nameT.displayWidth / 2 + 30), 463));
    const pbg = this.add.circle(0, 0, 17, 0x422c77).setStrokeStyle(1, 0x9274cf).setInteractive({ useHandCursor: true });
    const pg = this.add.graphics();
    pg.fillStyle(0xf1e8ff).fillTriangle(-8, 7, -8, 2, -3, 7).fillRoundedRect(-6, -2, 12, 5, 1).setRotation(-Math.PI / 4);
    pen.add([pbg, pg]);
    pbg.on("pointerup", () => this.editName(left, 463, name === "MEHMON" ? "" : name));

    this.add2(this.add.text(96, 520, `${lv.level}-daraja`, txt(18, "#e2ccff")).setOrigin(0, 0.5));
    this.add2(this.add.text(508, 520, `Jami ${lv.xp} XP`, txt(16, "#d3bff4", "700")).setOrigin(1, 0.5));
    const progress = lv.next ? Phaser.Math.Clamp((lv.xp - lv.from) / (lv.next - lv.from), 0, 1) : 1;
    const meter = this.add2(this.add.graphics());
    meter.fillStyle(0x120e2d).fillRoundedRect(96, 542, 412, 10, 5);
    if (progress > 0) meter.fillStyle(0xaa77fa).fillRoundedRect(96, 542, Math.max(10, 412 * progress), 10, 5);
    this.add2(this.add.text(96, 567, `${lv.xp - lv.from} / ${lv.next - lv.from} XP`, txt(14, "#c3afe8", "700")).setOrigin(0, 0.5));
    const accountFace = this.add2(arcadePanel(this, left, 616, 408, 46, 0x5435a1, 0x9065df));
    const accountHit = this.add2(this.add.zone(left, 616, 408, 46).setInteractive({ useHandCursor: true }));
    this.add2(this.add.text(left, 616, "Hisob", txt(20, "#fff7ff")).setOrigin(0.5));
    accountHit.on("pointerover", () => accountFace.setAlpha(.84));
    accountHit.on("pointerout", () => accountFace.setAlpha(1));
    accountHit.on("pointerup", () => window.dispatchEvent(new CustomEvent("party:nav", { detail: "/profile" })));

    this.tile(724, 221, ICON_PLAY, 0xa997ff, String(s.myMatches), "O‘YINLAR", 306, 108);
    this.tile(1052, 221, ICON_MEDAL, 0xffd27a, String(s.myWins), "G‘ALABALAR", 306, 108);
    const fav = Object.entries(s.games).sort((a, b) => b[1].played - a[1].played)[0];
    const best = Object.entries(s.games).sort((a, b) => b[1].myWins - a[1].myWins)[0];
    this.add2(arcadePanel(this, 888, 390, 634, 190, surface, 0x594481));
    this.add2(this.add.rectangle(888, 390, 584, 1, 0x554177));
    const gameRow = (y: number, label: string, id: string | undefined, sub: string) => {
      if (id && this.textures.exists(`thumb-${id}`)) {
        this.add2(this.add.image(638, y, `thumb-${id}`).setDisplaySize(91, 59));
      } else {
        this.add2(arcadePanel(this, 638, y, 91, 59, 0x322452));
        const icon = this.add2(this.add.graphics({ x: 638, y }));
        ICON_PLAY(icon, 0xa08acb);
      }
      this.add2(this.add.text(700, y - 24, label, txt(13, "#c6acee", "700")).setOrigin(0, 0.5));
      this.add2(this.add.text(700, y, id ? title(id) : "Hali o‘yin yo‘q", txt(21, "#f9f2ff")).setOrigin(0, 0.5));
      if (sub) this.add2(this.add.text(700, y + 24, sub, txt(14, "#c6acee", "700")).setOrigin(0, 0.5));
    };
    gameRow(344, "SEVIMLI O‘YIN", fav?.[0], fav ? `${fav[1].played} marta o‘ynalgan` : "");
    gameRow(437, "ENG KO‘P YUTILGAN", best && best[1].myWins ? best[0] : undefined, best?.[1].myWins ? `${best[1].myWins} marta yutgansiz` : "");

    this.add2(arcadePanel(this, 888, 584, 634, 162, surface, 0x594481));
    this.add2(this.add.text(596, 524, "YUTUQLAR", txt(19, "#f5e1ff")).setOrigin(0, 0.5));
    const played = Object.keys(s.games).length;
    const ach: [Draw, number, string, boolean][] = [
      [ICON_MEDAL, 0xffc93c, "Birinchi g'alaba", s.myWins >= 1],
      [ICON_MEDAL, 0xff7a1a, "10 g'alaba", s.myWins >= 10],
      [ICON_FLAME, 0xff7a1a, "5 ketma-ket", s.bestStreak >= 5],
      [ICON_CUP, 0xffc93c, "Turnir chempioni", s.tours.myChamps >= 1],
      [ICON_GLOBE, 0x1769ff, "Onlayn g'alaba", s.online.wins >= 1],
      [ICON_TARGET, 0x22cc4d, "10 xil o'yin", played >= 10],
      [ICON_PLAY, 0x4388ff, "100 o'yin", s.myMatches >= 100],
    ];
    ach.forEach(([ic, c, label, on], i) => {
      const x = 631 + i * 86;
      this.add2(this.add.circle(x, 571, 25, on ? 0x57402f : 0x2d2352).setStrokeStyle(1.5, on ? c : 0x554479));
      const g = this.add2(this.add.graphics({ x, y: 571 }));
      ic(g, on ? c : 0x8f7eb8);
      const t = this.add2(this.add.text(x, 607, label, txt(13, on ? "#fff2d0" : "#c0addd", "700")).setOrigin(0.5, 0).setAlign("center").setWordWrapWidth(82));
      void t;
    });
  }

  /** Ism o'zgartirish: kanvas ustida oddiy matn maydoni (telefon klaviaturasi ham chiqadi). */
  private editName(x: number, y: number, current: string) {
    this.nameInput?.remove();
    const canvas = this.game.canvas;
    const host = canvas.parentElement;
    if (!host) return;
    const r = canvas.getBoundingClientRect();
    const hr = host.getBoundingClientRect();
    const k = r.width / 1280;
    const inp = document.createElement("input");
    inp.value = current;
    inp.maxLength = 16;
    inp.placeholder = "Ismingiz";
    inp.setAttribute("aria-label", "Ism");
    Object.assign(inp.style, {
      position: "absolute",
      left: `${r.left - hr.left + (x - 190) * k}px`,
      top: `${r.top - hr.top + (y - 30) * k}px`,
      width: `${380 * k}px`,
      height: `${60 * k}px`,
      zIndex: "20",
      font: `900 ${Math.round(30 * k)}px "Big Shoulders Display", sans-serif`,
      textAlign: "center",
      textTransform: "uppercase",
      color: "#1a1033",
      background: "#ffffff",
      border: "4px solid #ffc93c",
      borderRadius: "14px",
      outline: "none",
    } as CSSStyleDeclaration);
    const done = (save: boolean) => {
      if (!this.nameInput) return;
      const v = inp.value.replace(/\s+/g, " ").trim().slice(0, 16);
      this.nameInput = undefined;
      inp.remove();
      if (save && v.length >= 2) setLocalName(v);
      this.show("PROFIL");
    };
    inp.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") done(true);
      if (e.key === "Escape") done(false);
    });
    inp.addEventListener("blur", () => done(true));
    host.appendChild(inp);
    this.nameInput = inp;
    inp.focus();
    inp.select();
  }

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

  /** Reyting: o'rin, personaj boshi, ism va jami ochko (rangli chiziq bilan). Barcha vaqt / shu hafta. */
  private rankWeek = false;
  private ranking() {
    const since = this.rankWeek ? Date.now() - 7 * 864e5 : 0;
    const hs = highScores(since);
    const rows = CHARACTERS.map((c) => ({ c, ...hs[c.id] })).sort((a, b) => b.pts - a.pts || b.wins - a.wins);
    // barcha vaqt / hafta
    [false, true].forEach((wk, i) => {
      const x = 560 + i * 170;
      const on = this.rankWeek === wk;
      this.add2(arcadePanel(this, x, 178, 160, 40, on ? 0x674aa0 : 0x263552, on ? 0x9e7bda : 0x50668f));
      const bg = this.add2(this.add.rectangle(x, 178, 160, 40).setInteractive({ useHandCursor: true }));
      this.add2(this.add.text(x, 178, wk ? "SHU HAFTA" : "BARCHA VAQT", txt(16)).setOrigin(0.5));
      bg.on("pointerup", () => {
        this.rankWeek = wk;
        this.show("REYTING");
      });
    });
    const max = Math.max(1, ...rows.map((r) => r.pts));
    const me = localChar();
    rows.forEach((r, i) => {
      const y = 262 + i * 104;
      const w = 860;
      // rangli chiziq: ochkoga qarab to'ladi
      this.add2(this.add.rectangle(640, y, w, 84, 0x1a1033, 0.92).setStrokeStyle(3, r.c.id === me ? 0xffc93c : 0x4a4470));
      const fill = this.add2(this.add.rectangle(640 - w / 2, y, 2, 84, r.c.tint, 0.55).setOrigin(0, 0.5));
      this.tweens.add({ targets: fill, width: Math.max(2, (w * r.pts) / max), duration: 700, delay: 120 + i * 90, ease: "Cubic.out" });
      this.add2(this.add.text(640 - w / 2 + 34, y, `${i + 1}`, txt(40, i === 0 ? "#ffc93c" : "#ffffff")).setOrigin(0.5).setStroke("#1a1033", 6));
      this.add2(this.add.circle(640 - w / 2 + 110, y, 34, 0x0b0620).setStrokeStyle(4, r.c.tint));
      this.add2(lobbyPortrait(this, 640 - w / 2 + 110, y, r.c.id, 60));
      this.add2(this.add.text(640 - w / 2 + 160, y - 12, r.c.name, txt(28, "#ffffff")).setOrigin(0, 0.5).setStroke("#1a1033", 6));
      this.add2(this.add.text(640 - w / 2 + 160, y + 20, `${r.wins} g'alaba · ${r.games} o'yin`, txt(14, "#d8d4ff", "800")).setOrigin(0, 0.5));
      if (r.c.id === me) this.add2(this.add.text(640 - w / 2 + 160 + 150, y - 12, "SEN", txt(14, "#1a1033")).setOrigin(0, 0.5).setBackgroundColor("#ffc93c").setPadding(6, 2, 6, 2));
      const ptsT = this.add2(this.add.text(640 + w / 2 - 24, y, "0", txt(40, "#ffffff")).setOrigin(1, 0.5).setStroke("#1a1033", 7));
      this.tweens.addCounter({ from: 0, to: r.pts, duration: 700, delay: 120 + i * 90, onUpdate: (tw) => ptsT.setText(String(Math.round(tw.getValue() ?? r.pts))) });
    });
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
      this.add2(lobbyPortrait(this, x, 268, c.id, 170));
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
    ov.add(arcadePanel(this, 640, 360, 560, 250, 0x452b46, 0xb35e80));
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
