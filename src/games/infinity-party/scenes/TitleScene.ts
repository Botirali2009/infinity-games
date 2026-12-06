import { attachHat } from "../core/cosmetics";
import * as Phaser from "phaser";
import type { MatchConfig } from "../core/match";
import { ICON_SHOP } from "./ShopScene";
import { FONT } from "../ui/button";
import { getCharacter } from "../config/characters";
import { levelOf, loadStats, localChar, localName, xpOf } from "../core/stats";
import { StripeBar } from "../ui/stripebar";
import { settingsButton } from "../ui/settings";
import { coinPill, rewardButtons } from "../ui/rewards";
import { music } from "../core/sfx";
import { ICON_CHART, ICON_CUP, ICON_GLOBE, ICON_PLAY, type Draw } from "../ui/drawicons";

/**
 * Infinity Party bosh sahifasi: poster, uchta katta tugma (O'ynash, Turnir, Onlayn).
 * "O'ynash" o'yinlar ro'yxatiga, "Onlayn" sayt sahifasidagi onlayn xonaga olib boradi.
 */
export class TitleScene extends Phaser.Scene {
  private last?: MatchConfig;

  constructor() {
    super("Title");
  }

  init(data?: Partial<MatchConfig>) {
    if (data?.humans) this.last = data as MatchConfig;
  }

  create() {
    const bg = this.add.image(640, 360, "title");
    const s0 = Math.max(1280 / bg.width, 720 / bg.height);
    bg.setScale(s0);
    this.tweens.add({ targets: bg, scale: s0 * 1.06, duration: 12000, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    const shade = this.add.graphics();
    shade.fillGradientStyle(0x0b0620, 0x0b0620, 0x0b0620, 0x0b0620, 0, 0, 0.85, 0.85).fillRect(0, 470, 1280, 250);

    // uchqunlar
    for (let i = 0; i < 18; i++) {
      const st = this.add.star(Phaser.Math.Between(40, 1240), Phaser.Math.Between(40, 460), 4, 2, 6, 0xfff2a8).setAlpha(0);
      this.tweens.add({ targets: st, alpha: { from: 0, to: 0.95 }, scale: { from: 0.4, to: 1.3 }, angle: 90, duration: 900, yoyo: true, repeat: -1, delay: i * 260, repeatDelay: Phaser.Math.Between(600, 2400) });
    }

    const play = () => this.scene.start("Menu", this.last);
    const tour = () => this.scene.start("Players", { tour: true });
    const online = () => window.dispatchEvent(new CustomEvent("party:nav", { detail: "/games/infinity-party/online" }));

    const btns = [
      this.big(640, 610, 360, 96, "O'YNASH", "Enter", 0xffc93c, "#1a1033", ICON_PLAY, play),
      this.big(300, 618, 270, 80, "TURNIR", "T", 0xff7a1a, "#ffffff", ICON_CUP, tour),
      this.big(980, 618, 270, 80, "ONLAYN", "O", 0x1769ff, "#ffffff", ICON_GLOBE, online),
    ];
    btns.forEach((b, i) => {
      b.setY(b.y + 140);
      this.tweens.add({ targets: b, y: b.y - 140, duration: 520, delay: 120 + i * 90, ease: "Back.easeOut" });
    });
    this.tweens.add({ targets: btns[0], scale: 1.04, duration: 800, yoyo: true, repeat: -1, ease: "Sine.easeInOut", delay: 900 });

    settingsButton(this, 1124, 58, 30);
    coinPill(this, 960, 58);
    const shop = () => this.scene.start("Shop", this.last);
    const bag = this.add.circle(830, 58, 30, 0x1a1033, .94).setStrokeStyle(3, 0xffc93c).setInteractive({ useHandCursor: true });
    ICON_SHOP(this.add.graphics({ x: 830, y: 58 }), 0xffc93c);
    bag.on("pointerup", shop);
    rewardButtons(this, 84, 170);
    music.play("menu");
    // statistika: o'ng yuqorida ikonka-tugma
    const st = this.add.container(1210, 58);
    const sbg = this.add.circle(0, 0, 32, 0x1a1033, 0.9).setStrokeStyle(4, 0xffc93c).setInteractive({ useHandCursor: true });
    const sic = this.add.graphics();
    ICON_CHART(sic, 0xffc93c);
    st.add([sbg, sic]);
    const stats = () => this.scene.start("Stats", { ...this.last, tab: "REYTING" });
    const profile = () => this.scene.start("Stats", { ...this.last, tab: "PROFIL" });

    // profil: chap yuqorida avatar, ism va daraja (Stickman Party'dek)
    const st0 = loadStats();
    const lv = levelOf(xpOf(st0));
    const me = getCharacter(localChar());
    const pc = this.add.container(40, 30);
    const pw = 300;
    const pbg = this.add.rectangle(0, 0, pw, 64, 0x1a1033, 0.88).setOrigin(0).setStrokeStyle(3, me.tint).setInteractive({ useHandCursor: true });
    const av = this.add.circle(34, 32, 26, me.tint, 0.3).setStrokeStyle(3, me.tint);
    const avi = this.add.image(34, 32, `lobby-${me.id}`);
    avi.setScale(Math.min(50 / avi.width, 50 / avi.height));
    const nm = this.add.text(72, 20, (localName() || "Mehmon").toUpperCase().slice(0, 14), { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color: "#ffffff" }).setOrigin(0, 0.5);
    const lvT = this.add.text(72, 46, `${lv.level}-DARAJA`, { fontFamily: FONT, fontSize: "13px", fontStyle: "900", color: "#c9b8ff" }).setOrigin(0, 0.5);
    const xb = new StripeBar(this, 0, 0, 120, 10, 0x9b5cff).setValue(lv.next ? (lv.xp - lv.from) / (lv.next - lv.from) : 1, true);
    xb.setPosition(72 + lvT.width + 74, 46);
    pc.add([pbg, av, avi, nm, lvT, xb]);
    attachHat(this, pc, me.id, 40, 34, 33);
    pbg.on("pointerover", () => pc.setScale(1.03)).on("pointerout", () => pc.setScale(1)).on("pointerup", profile);
    sbg.on("pointerover", () => st.setScale(1.08)).on("pointerout", () => st.setScale(1)).on("pointerup", stats);

    this.add.text(1268, 712, "1-4 o'yinchi · 28 mini-o'yin", { fontFamily: FONT, fontSize: "13px", fontStyle: "800", color: "#b9b3e6" }).setOrigin(1, 1);

    const kb = this.input.keyboard!;
    kb.on("keydown-ENTER", play);
    kb.on("keydown-SPACE", play);
    kb.on("keydown-T", tour);
    kb.on("keydown-O", online);
    kb.on("keydown-B", shop);
    kb.on("keydown-S", stats);
    kb.on("keydown-P", profile);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
  }

  private big(x: number, y: number, w: number, h: number, label: string, hint: string, color: number, text: string, icon: Draw, onClick: () => void) {
    const c = this.add.container(x, y);
    const dark = Phaser.Display.Color.ValueToColor(color).darken(30).color;
    const g = this.add.graphics();
    const r = 22;
    g.fillStyle(0x000000, 0.4).fillRoundedRect(-w / 2, -h / 2 + 10, w, h, r);
    g.fillStyle(dark).fillRoundedRect(-w / 2, -h / 2 + 6, w, h, r);
    g.fillStyle(color).fillRoundedRect(-w / 2, -h / 2, w, h - 6, r);
    g.fillStyle(0xffffff, 0.22).fillRoundedRect(-w / 2 + 10, -h / 2 + 6, w - 20, h * 0.28, 12);
    g.lineStyle(4, 0x1a1033).strokeRoundedRect(-w / 2, -h / 2, w, h + 6, r);
    const ic = this.add.graphics({ x: -w / 2 + 46, y: -3 });
    icon(ic, Phaser.Display.Color.HexStringToColor(text).color);
    const t = this.add.text(18, -10, label, { fontFamily: FONT, fontSize: h > 90 ? "40px" : "30px", fontStyle: "900", color: text }).setOrigin(0.5);
    const k = this.add.text(18, h / 2 - 22, hint, { fontFamily: FONT, fontSize: "13px", fontStyle: "800", color: text }).setOrigin(0.5).setAlpha(0.7);
    const hit = this.add.rectangle(0, 0, w, h + 6).setInteractive({ useHandCursor: true });
    c.add([g, ic, t, k, hit]);
    hit.on("pointerover", () => c.setScale(1.05));
    hit.on("pointerout", () => c.setScale(1));
    hit.on("pointerdown", () => c.setScale(0.96));
    hit.on("pointerup", () => {
      c.setScale(1);
      onClick();
    });
    return c;
  }
}
