import * as Phaser from "phaser";
import { CHARACTERS, getCharacter, type CharacterId } from "../config/characters";
import { getMiniGame, type MiniGameId } from "../config/minigames";
import { lobbyPortrait } from "../core/cosmetics";
import { getCoins, onCoins } from "../core/coins";
import type { MatchConfig } from "../core/match";
import { music } from "../core/sfx";
import { highScores, levelOf, loadStats, localChar, localName, setLocalChar, setLocalName, xpOf, type PartyStats } from "../core/stats";
import { hasIdentity, netState } from "../online/net";
import { FONT } from "../ui/button";
import { ICON_CHART, ICON_CUP, ICON_FLAME, ICON_GLOBE, ICON_MEDAL, ICON_PERCENT, ICON_PLAY, ICON_TARGET, ICON_USERS, type Draw } from "../ui/drawicons";
import { cardArt } from "../ui/gamePlate";
import { control, ctaButton, glassPanel, iconButton, sceneBackdrop } from "../ui/kit";
import { topNav } from "../ui/topNav";

const TABS = ["Profil", "Reyting", "Statistika"] as const;
const FILTERS = ["Umumiy", "Personajlar", "O‘yinlar", "Turnir", "Onlayn"] as const;
const PER_PAGE = 10;
const MUTED = "#bcbdd4";
const PLACE_COLORS = [0x565971, 0xffd23f, 0xd7dbe6, 0xe8964f];
const PLAYER_COLORS = { bolt: "#3b6dff", ray: "#ff4d5e", blaze: "#ffb800", mint: "#22c55e" };
const INK = "#141233";
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const title = (id: string) => getMiniGame(id as MiniGameId)?.title ?? id;
const number = (value: number) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const txt = (size: number, color = "#ffffff", weight = "700") => ({ fontFamily: FONT, fontSize: size, fontStyle: weight, color });
const chevron = (dir: number): Draw => (g, c) => {
  g.lineStyle(2.5, c).beginPath().moveTo(-dir * 3, -6).lineTo(dir * 3, 0).lineTo(-dir * 3, 6).strokePath();
};
const pencil: Draw = (g, c) => {
  g.lineStyle(2, c).beginPath().moveTo(-7, 7).lineTo(-6, 2).lineTo(3, -7).lineTo(7, -3).lineTo(-2, 6).closePath().strokePath();
  g.beginPath().moveTo(1, -5).lineTo(5, -1).strokePath();
};

export class StatsScene extends Phaser.Scene {
  private last?: MatchConfig;
  private tab = 0;
  private filter = 0;
  private page = 0;
  private rankWeek = false;
  private body!: Phaser.GameObjects.Container;
  private avatar?: Phaser.GameObjects.Image;
  private s!: PartyStats;
  private nameInput?: HTMLInputElement;

  constructor() {
    super("Stats");
  }

  init(data?: Partial<MatchConfig> & { tab?: "PROFIL" }) {
    if (data?.humans) this.last = data as MatchConfig;
    this.tab = this.filter = this.page = 0;
    this.rankWeek = false;
  }

  create() {
    music.play("menu");
    const canvas = this.game.canvas;
    canvas.dataset.partyMenu = "";
    sceneBackdrop(this, "blur");
    this.body = this.add.container(0, 0);
    const toTitle = () => this.scene.start("Title", this.last);
    const [,,, profile] = topNav(this, null, {
      home: toTitle,
      games: () => this.scene.start("Menu", this.last),
      tour: () => this.scene.start("Players", { tour: true }),
      shop: () => this.scene.start("Shop", this.last),
      profile: () => this.show(0),
    }, () => false);
    this.avatar = profile.list.find((child): child is Phaser.GameObjects.Image => child instanceof Phaser.GameObjects.Image);
    this.show(this.tab);
    const refresh = () => this.show(this.tab);
    this.events.on("stats:reset", refresh);

    const hasModal = () => this.children.list.some((child) => "depth" in child && Number(child.depth) >= 499);
    const change = (dir: number) => {
      if (!hasModal()) this.show((this.tab + dir + TABS.length) % TABS.length);
    };
    const bindings = {
      ESC: () => { if (!hasModal()) toTitle(); },
      RIGHT: () => change(1),
      LEFT: () => change(-1),
    };
    const kb = this.input.keyboard;
    for (const [key, action] of Object.entries(bindings)) kb?.on(`keydown-${key}`, action);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const [key, action] of Object.entries(bindings)) kb?.off(`keydown-${key}`, action);
      this.events.off("stats:reset", refresh);
      delete canvas.dataset.partyMenu;
      this.closeName();
    });
  }

  private show(tab: number) {
    this.closeName();
    this.tab = tab;
    this.s = loadStats();
    this.body.removeAll(true);
    const cx = tab === 0 ? 590 : 1114;
    this.tabs(cx, 106, TABS, tab, 96, (next) => this.show(next));
    if (tab === 0) {
      this.profile();
      return;
    }

    this.label(20, 106, TABS[tab].toUpperCase(), 34, "#ffffff", "italic 900");
    if (tab === 1) this.ranking();
    else {
      this.tabs(276, 168, FILTERS, this.filter, 102, (next) => {
        this.filter = next;
        this.page = 0;
        this.show(2);
      });
      [this.overview, this.characters, this.games, this.tours, this.online][this.filter].call(this);
    }
  }

  private closeName() {
    const input = this.nameInput;
    this.nameInput = undefined;
    input?.remove();
  }

  private add2<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.body.add(o);
    return o;
  }

  private label(x: number, y: number, value: string, size = 18, color = "#ffffff", weight = "700", anchor = 0) {
    return this.add2(this.add.text(x, y, value, txt(size, color, weight)).setOrigin(anchor, .5));
  }

  private panel(x: number, y: number, w: number, h: number, radius = 24) {
    return this.add2(glassPanel(this, x, y, w, h, radius));
  }

  private tabs(x: number, y: number, labels: readonly string[], active: number, width: number, onChange: (index: number) => void) {
    this.panel(x, y, width * labels.length + 6, 46);
    labels.forEach((label, index) => {
      const on = index === active;
      const face = this.add.graphics();
      if (on) face.fillStyle(0xffffff).fillRoundedRect(-width / 2 + 4, -18, width - 8, 36, 18);
      const t = this.add.text(0, 0, label, txt(15, on ? INK : MUTED)).setOrigin(.5);
      this.add2(control(this, x + (index - (labels.length - 1) / 2) * width, y, width, 42, () => onChange(index), [face, t]));
    });
  }

  private tile(x: number, y: number, icon: Draw, color: number, value: string, label: string, w: number, h = 76) {
    this.panel(x, y, w, h, 20);
    const left = x - w / 2;
    this.add2(this.add.graphics().fillStyle(color, .18).fillRoundedRect(left + 15, y - 23, 46, 46, 14));
    icon(this.add2(this.add.graphics({ x: left + 38, y }).setScale(.72)), color);
    this.label(left + 73, y - 8, value, 26, "#ffffff", "800");
    this.label(left + 73, y + 17, label, 13, MUTED);
  }

  private bar(x: number, y: number, w: number, h: number, v: number, color: number) {
    const g = this.add2(this.add.graphics());
    g.fillStyle(0xffffff, .15).fillRoundedRect(x - w / 2, y - h / 2, w, h, h / 2);
    const width = w * Phaser.Math.Clamp(v, 0, 1);
    if (width > 0) g.fillStyle(color).fillRoundedRect(x - w / 2, y - h / 2, width, h, Math.min(width, h) / 2);
  }

  private dot(x: number, y: number, id: CharacterId, r = 11) {
    return this.add2(this.add.circle(x, y, r, getCharacter(id).tint));
  }

  private empty(msg = "Hali o‘yin yo‘q") {
    this.panel(640, 425, 1240, 490);
    this.label(640, 425, msg, 19, MUTED, "700", .5);
  }

  private portraitCard(id: CharacterId) {
    const key = `party-profile-panel-${id}`;
    if (!this.textures.exists(key)) {
      const texture = this.textures.createCanvas(key, 405, 615)!;
      const ctx = texture.context;
      const base = PLAYER_COLORS[id];
      const gradient = ctx.createLinearGradient(0, 0, 230, 615);
      gradient.addColorStop(0, base);
      gradient.addColorStop(.56, base);
      gradient.addColorStop(1, "#151634");
      ctx.beginPath();
      ctx.roundRect(.5, .5, 404, 614, 27);
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.save();
      ctx.clip();
      const light = ctx.createRadialGradient(110, 80, 5, 150, 110, 420);
      light.addColorStop(0, "rgba(255,255,255,.25)");
      light.addColorStop(1, "rgba(12,14,55,.35)");
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, 405, 615);
      ctx.translate(202, 443);
      ctx.scale(1, .19);
      const shadow = ctx.createRadialGradient(0, 0, 25, 0, 0, 137);
      shadow.addColorStop(0, "rgba(9,14,51,.47)");
      shadow.addColorStop(1, "rgba(9,14,51,0)");
      ctx.fillStyle = shadow;
      ctx.fillRect(-137, -137, 274, 274);
      ctx.restore();
      ctx.strokeStyle = "rgba(255,255,255,.16)";
      ctx.stroke();
      texture.refresh();
    }
    this.add2(this.add.image(20, 83, key).setOrigin(0));
  }

  private profile() {
    const s = this.s;
    const me = getCharacter(localChar());
    const current = CHARACTERS.indexOf(me);
    const lv = levelOf(xpOf(s));
    this.portraitCard(me.id);
    this.add2(lobbyPortrait(this, 222, 313, me.id, 306));
    [0, 1, 2, 3].forEach((i) => {
      const w = i === current ? 21 : 8;
      const offset = 16 * i + (i > current ? 7 : i < current ? -7 : 0);
      this.add2(this.add.graphics().fillStyle(0xffffff, i === current ? 1 : .4).fillRoundedRect(198 + offset - w / 2, 119, w, 8, 4));
    });
    const change = (dir: number) => {
      const id = CHARACTERS[(current + dir + CHARACTERS.length) % CHARACTERS.length].id;
      setLocalChar(id);
      this.avatar?.setTexture(`lobby-${id}`);
      if (this.avatar) this.avatar.setScale(44 / Math.max(this.avatar.width, this.avatar.height));
      this.show(0);
    };
    this.add2(iconButton(this, 61, 123, chevron(-1), () => change(-1)));
    this.add2(iconButton(this, 384, 123, chevron(1), () => change(1)));

    this.panel(222, 621, 370, 116, 20);
    this.label(55, 585, me.name, 13, MUTED).setLetterSpacing(1.5);
    const name = localName();
    const nameText = this.label(55, 612, name || "Mehmon", 30, "#ffffff", "italic 900");
    nameText.setScale(Math.min(1, 280 / nameText.width));
    this.add2(iconButton(this, 367, 608, pencil, () => this.editName(name)));
    this.add2(this.add.graphics().fillStyle(0x9265f4).fillRoundedRect(56, 641, 75, 24, 12));
    this.label(93, 653, `LVL ${lv.level}`, 13, "#ffffff", "800", .5);
    this.bar(229, 653, 174, 8, (lv.xp - lv.from) / (lv.next - lv.from), 0xffd23f);
    this.label(390, 653, `${lv.xp - lv.from}/${lv.next - lv.from} XP`, 12, MUTED, "700", 1);

    const accountCaption = this.add.text(7, 0, "Hisob", txt(13)).setOrigin(.5);
    const accountDot = this.add.circle(-52, 0, 4, 0x2fd36b);
    const account = this.add2(control(this, 1190, 106, 140, 34, () => {
      window.dispatchEvent(new CustomEvent("party:nav", { detail: "/profile" }));
    }, [glassPanel(this, 0, 0, 140, 34, 17), accountDot, accountCaption]));
    const paintAccount = () => {
      const linked = hasIdentity() && !!netState().me?.login;
      accountDot.setVisible(linked);
      accountCaption.setText(linked ? "Hisob ulangan" : "Hisob").setX(linked ? 7 : 0);
    };
    paintAccount();
    const statusTimer = this.time.addEvent({ delay: 500, loop: true, callback: paintAccount });
    account.once("destroy", () => statusTimer.remove());

    const metrics = [
      [number(s.myMatches), "O‘YINLAR", ICON_PLAY, 0x6d9cff],
      [number(s.myWins), "G‘ALABA", ICON_MEDAL, 0xffcc49],
      [number(s.tours.myChamps), "KUBOK", "ui-cup-champ", 0xffcc49],
      [number(getCoins()), "TANGA", "a-coin", 0xffcc49],
    ] as const;
    metrics.forEach(([value, label, icon, color], i) => {
      const x = 444 + i * 208;
      this.panel(x + 96, 199, 192, 116);
      this.add2(this.add.graphics().fillStyle(color, .19).fillRoundedRect(x + 16, 156, 44, 36, 15));
      if (typeof icon === "string") this.add2(this.add.image(x + 38, 174, icon).setDisplaySize(32, 32));
      else icon(this.add2(this.add.graphics({ x: x + 38, y: 174 }).setScale(.72)), color);
      const count = this.label(x + 16, 208, value, 28, "#ffffff", "800");
      count.setScale(Math.min(1, 160 / count.width));
      if (label === "TANGA") {
        count.once("destroy", onCoins((coins) => {
          count.setText(number(coins));
          count.setScale(Math.min(1, 160 / count.width));
        }));
      }
      this.label(x + 16, 233, label, 12, MUTED).setLetterSpacing(1.5);
    });

    this.favourite();
    this.panel(1059, 368, 400, 190);
    this.label(877, 295, "G‘ALABA ULUSHI", 13, MUTED).setLetterSpacing(1.3);
    const ratio = s.myMatches ? s.myWins / s.myMatches : 0;
    const ring = this.add2(this.add.graphics({ x: 930, y: 382 }));
    ring.lineStyle(11, 0xffffff, .12).strokeCircle(0, 0, 43);
    if (ratio > 0) {
      const angle = -Math.PI / 2 + ratio * Math.PI * 2;
      ring.lineStyle(11, 0x2fd36b).beginPath().arc(0, 0, 43, -Math.PI / 2, angle).strokePath();
      ring.fillStyle(0x2fd36b).fillCircle(0, -43, 5.5).fillCircle(Math.cos(angle) * 43, Math.sin(angle) * 43, 5.5);
    }
    this.label(930, 382, `${pct(s.myWins, s.myMatches)}%`, 23, "#ffffff", "800", .5);
    this.label(1000, 363, "1-o‘rin", 14, MUTED);
    this.label(1241, 363, number(s.myWins), 15, "#ffffff", "800", 1);
    this.label(1000, 397, "Qolgan o‘rinlar", 14, MUTED);
    this.label(1241, 397, number(s.myMatches - s.myWins), 15, "#ffffff", "800", 1);
    this.achievements();
  }

  private favourite() {
    this.panel(644, 368, 400, 190);
    const fav = Object.entries(this.s.games)
      .filter(([id]) => getMiniGame(id as MiniGameId))
      .sort((a, b) => b[1].played - a[1].played)[0];
    if (fav && this.textures.exists(`thumb-${fav[0]}`)) {
      this.add2(cardArt(this, 644, 368, `thumb-${fav[0]}`, 398, 188, { radius: 23, shade: true }));
    }
    this.label(462, 295, "SEVIMLI O‘YIN", 13).setLetterSpacing(1.4);
    if (!fav) {
      this.label(644, 370, "Hali o‘yin yo‘q", 18, MUTED, "700", .5);
      return;
    }
    const heading = this.label(462, 413, title(fav[0]).toUpperCase(), 26, "#ffffff", "italic 900");
    heading.setScale(Math.min(1, 302 / heading.width));
    this.label(462, 438, `${fav[1].played} o‘yin · ${fav[1].myWins} g‘alaba`, 13, "#e5e5f6");
    const play: Draw = (g, c) => { g.fillStyle(c).fillTriangle(-4, -6, -4, 6, 6, 0); };
    this.add2(ctaButton(this, 802, 423, 44, 44, "", () => this.scene.start("Players", { game: fav[0] }), { icon: play, iconX: 0 }));
  }

  private achievements() {
    const s = this.s;
    const items: [Draw, number, string, boolean][] = [
      [ICON_MEDAL, 0xffae24, "Birinchi g‘alaba", s.myWins >= 1],
      [ICON_MEDAL, 0xf75da4, "10 g‘alaba", s.myWins >= 10],
      [ICON_FLAME, 0xff744e, "5 ketma-ket", s.bestStreak >= 5],
      [ICON_CUP, 0xffd23f, "Turnir chempioni", s.tours.myChamps >= 1],
      [ICON_GLOBE, 0x66caff, "Onlayn g‘alaba", s.online.wins >= 1],
      [ICON_TARGET, 0x39d894, "10 xil o‘yin", Object.keys(s.games).length >= 10],
      [ICON_PLAY, 0x6d9cff, "100 o‘yin", s.myMatches >= 100],
    ];
    this.panel(852, 588, 816, 220);
    this.label(462, 505, "Yutuqlar", 18);
    this.label(1240, 505, `${items.filter(([, , , on]) => on).length} / ${items.length}`, 13, MUTED, "700", 1);
    items.forEach(([icon, color, name, on], i) => {
      const x = 462 + i * 113;
      this.add2(this.add.graphics().fillStyle(0xffffff, on ? .09 : .025).fillRoundedRect(x, 527, 106, 86, 17));
      this.add2(this.add.circle(x + 53, 559, 21, on ? color : 0x9294b4, on ? 1 : .14));
      icon(this.add2(this.add.graphics({ x: x + 53, y: 559 }).setScale(.63)), on ? 0xffffff : 0x9193a9);
      this.label(x + 53, 596, name, 11, on ? "#ffffff" : MUTED, "700", .5);
    });
  }

  /** Ism o'zgartirish: kanvas ustida oddiy matn maydoni (telefon klaviaturasi ham chiqadi). */
  private editName(current: string) {
    this.closeName();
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
      left: `${r.left - hr.left + 54 * k}px`,
      top: `${r.top - hr.top + 591 * k}px`,
      width: `${281 * k}px`,
      height: `${42 * k}px`,
      zIndex: "20",
      font: `700 ${Math.max(16, Math.round(23 * k))}px ${FONT}`,
      boxSizing: "border-box",
      padding: "0 8px",
      color: "#1a1033",
      background: "#ffffff",
      border: "2px solid #9265f4",
      borderRadius: "14px",
      outline: "none",
    } as CSSStyleDeclaration);
    const done = (save: boolean) => {
      if (this.nameInput !== inp) return;
      const v = inp.value.replace(/\s+/g, " ").trim().slice(0, 16);
      this.nameInput = undefined;
      inp.remove();
      if (save && v.length >= 2) setLocalName(v);
      this.show(0);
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
    const avg = s.myMatches ? (s.myPlaces / s.myMatches).toFixed(1) : "—";
    const metrics = [
      [ICON_PLAY, 0x6d9cff, number(s.myMatches), "O‘yinlar"],
      [ICON_MEDAL, 0xffc93c, number(s.myWins), "G‘alabalar"],
      [ICON_PERCENT, 0x39d894, `${pct(s.myWins, s.myMatches)}%`, "G‘alaba foizi"],
      [ICON_FLAME, 0xff883c, number(s.bestStreak), "Eng uzun seriya"],
      [ICON_CUP, 0xffc93c, number(s.tours.myChamps), "Turnir kuboklari"],
      [ICON_CHART, 0xb191ff, number(s.tours.played), "Turnirlar"],
      [ICON_GLOBE, 0x57cbeb, number(s.online.wins), "Onlayn g‘alaba"],
      [ICON_TARGET, 0xf66f9b, avg, "O‘rtacha o‘rin"],
    ] as const;
    metrics.forEach(([icon, color, value, label], i) => {
      this.tile(208 + i % 2 * 389, 245 + Math.floor(i / 2) * 89, icon, color, value, label, 376);
    });

    this.panel(1042, 453, 435, 490);
    this.label(843, 233, "Oxirgi o‘yinlar", 18);
    const recent = s.history.filter((h) => h.me > 0).slice(0, 5);
    if (!recent.length) this.label(1042, 446, "Hali o‘yin yo‘q", 17, MUTED, "700", .5);
    recent.forEach((h, i) => {
      const y = 285 + i * 65;
      this.add2(this.add.graphics().fillStyle(0xffffff, .048).fillRoundedRect(842, y - 28, 402, 56, 16));
      if (this.textures.exists(`thumb-${h.game}`)) {
        this.add2(cardArt(this, 884, y, `thumb-${h.game}`, 64, 42));
      } else {
        ICON_PLAY(this.add2(this.add.graphics({ x: 884, y }).setScale(.62)), 0x6d9cff);
      }
      const name = this.label(928, y, title(h.game), 15);
      name.setScale(Math.min(1, 195 / name.width));
      const placeColor = PLACE_COLORS[h.me] ?? PLACE_COLORS[0];
      this.add2(this.add.circle(1151, y, 16, placeColor));
      this.label(1151, y, String(h.me), 15, h.me <= 3 ? INK : "#ffffff", "800", .5);
      if (h.coins !== undefined) {
        this.add2(this.add.image(1191, y, "a-coin").setDisplaySize(18, 18));
        this.label(1232, y, h.coins ? `+${h.coins}` : "0", 14, "#ffd23f", "800", 1);
      } else this.label(1232, y, "—", 14, MUTED, "700", 1);
    });
  }

  private ranking() {
    this.tabs(829, 106, ["Barcha vaqt", "Shu hafta"], Number(this.rankWeek), 119, (i) => {
      this.rankWeek = i === 1;
      this.show(1);
    });
    const hs = highScores(this.rankWeek ? Date.now() - 7 * 864e5 : 0);
    const rows = CHARACTERS.map((c) => ({ c, ...hs[c.id] }))
      .filter((r) => r.games > 0 || r.pts > 0)
      .sort((a, b) => b.pts - a.pts || b.wins - a.wins);
    this.panel(241, 423, 442, 548);
    this.panel(871, 423, 776, 548);
    const headings = [[515, "#"], [614, "PERSONAJ"], [1026, "O‘YIN"], [1133, "G‘ALABA"], [1226, "OCHKO"]] as const;
    headings.forEach(([x, label], i) => this.label(x, 173, label, 13, MUTED, "700", i > 1 ? 1 : 0).setLetterSpacing(1.3));
    if (!rows.length) {
      this.label(241, 423, "Hali natija yo‘q", 18, MUTED, "700", .5);
      this.label(871, 423, "Hali natija yo‘q", 18, MUTED, "700", .5);
    }
    const me = localChar();
    rows.forEach((r, i) => {
      const y = 224 + i * 71;
      const selected = r.c.id === me;
      const face = this.add2(this.add.graphics());
      face.fillStyle(selected ? 0x4f8bff : 0xffffff, selected ? .22 : .055).fillRoundedRect(500, y - 32, 743, 63, 17);
      if (selected) face.lineStyle(1, 0x4f8bff, .65).strokeRoundedRect(500, y - 32, 743, 63, 17);
      this.label(521, y, String(i + 1), 17, MUTED, "800", .5);
      this.add2(this.add.graphics().fillStyle(r.c.tint, .5).fillRoundedRect(558, y - 21, 43, 42, 13));
      this.add2(lobbyPortrait(this, 579, y, r.c.id, 40));
      this.label(614, y, r.c.name, 16);
      this.label(1026, y, number(r.games), 16, MUTED, "700", 1);
      this.label(1133, y, number(r.wins), 16, MUTED, "700", 1);
      this.label(1226, y, number(r.pts), 18, "#ffffff", "800", 1);

      if (i >= 3) return;
      const x = [242, 104, 379][i];
      const top = [482, 522, 552][i];
      const w = i === 0 ? 134 : 125;
      const color = PLACE_COLORS[i + 1];
      const step = this.add2(this.add.graphics());
      step.fillStyle(color, .24).fillRoundedRect(x - w / 2, top, w, 696 - top, { tl: 17, tr: 17, bl: 5, br: 5 });
      step.lineStyle(1, color, .5).strokeRoundedRect(x - w / 2, top, w, 696 - top, { tl: 17, tr: 17, bl: 5, br: 5 });
      this.add2(lobbyPortrait(this, x, top - 80, r.c.id, i === 0 ? 130 : 110));
      this.label(x, top - 17, r.c.name, 16, "#ffffff", "700", .5);
      this.add2(this.add.circle(x, top + 34, 20, color));
      this.label(x, top + 34, String(i + 1), 19, INK, "900", .5);
      this.label(x, top + 74, number(r.pts), 23, "#ffffff", "800", .5);
      this.label(x, top + 97, "OCHKO", 11, MUTED, "700", .5).setLetterSpacing(1.5);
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
      this.panel(x, 448, 276, 480);
      this.add2(lobbyPortrait(this, x, 314, c.id, 146));
      if (leader) {
        const cr = this.add2(this.add.graphics({ x, y: 233 }));
        cr.fillStyle(0xffc93c).fillTriangle(-26, 10, -26, -10, -10, 2).fillTriangle(26, 10, 26, -10, 10, 2).fillTriangle(-14, 10, 14, 10, 0, -16).fillRect(-26, 6, 52, 10);
      }
      this.add2(this.add.text(x, 399, c.name, txt(30, c.color)).setOrigin(0.5).setStroke("#1a1033", 6));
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
      const y = 246 + row * 75;
      this.panel(x, y, 556, 66);
      if (this.textures.exists(`thumb-${id}`)) this.add2(this.add.image(x - 228, y, `thumb-${id}`).setDisplaySize(91, 51));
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
          this.show(2);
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
    if (!t.played) return this.empty("Hali turnir yo‘q");
    this.tile(352, 258, ICON_CHART, 0x9b5cff, `${t.played}`, "O'YNALGAN TURNIRLAR", 556);
    this.tile(928, 258, ICON_CUP, 0xffc93c, `${t.myChamps}`, "SIZNING KUBOKLARINGIZ", 556);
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
    if (!o.matches) return this.empty("Hali onlayn o‘yin yo‘q");
    this.tile(240, 258, ICON_GLOBE, 0x1769ff, `${o.matches}`, "ONLAYN O'YINLAR", 360);
    this.tile(640, 258, ICON_MEDAL, 0xffc93c, `${o.wins}`, "G'ALABALAR", 360);
    this.tile(1040, 258, ICON_PERCENT, 0x22cc4d, `${pct(o.wins, o.matches)}%`, "G'ALABA FOIZI", 360);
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

}
