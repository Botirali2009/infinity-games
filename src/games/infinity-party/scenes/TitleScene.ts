import { attachHat } from "../core/cosmetics";
import * as Phaser from "phaser";
import type { MatchConfig } from "../core/match";
import { gamePlate } from "../ui/gamePlate";
import { FONT } from "../ui/button";
import { getCharacter } from "../config/characters";
import { levelOf, loadStats, localChar, localName, xpOf } from "../core/stats";
import { StripeBar } from "../ui/stripebar";
import { settingsButton } from "../ui/settings";
import { coinPill, rewardButtons } from "../ui/rewards";
import { music } from "../core/sfx";
import { ICON_GLOBE, ICON_PLAY, ICON_USERS, type Draw } from "../ui/drawicons";

import { titleButton, titleShortcut, type titlePalettes } from "../ui/titleButton";

export class TitleScene extends Phaser.Scene {
  private last?: MatchConfig;

  constructor() {
    super("Title");
  }

  init(data?: Partial<MatchConfig>) {
    if (data?.humans) this.last = data as MatchConfig;
  }

  create() {
    const titleVisible = (visible: boolean) => this.game.canvas.dispatchEvent(new CustomEvent("party:title", { bubbles: true, detail: visible }));
    titleVisible(true);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => titleVisible(false));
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
    const navigate = (path: "online" | "lan") => window.dispatchEvent(new CustomEvent("party:nav", { detail: `/games/infinity-party/${path}` }));
    const online = () => navigate("online");
    const local = () => navigate("lan");
    const profile = () => this.scene.start("Stats", { ...this.last, tab: "PROFIL" });
    const shop = () => this.scene.start("Shop", this.last);

    const primary = [
      this.primary(224, 226, "TURNIR", "orange", "ui-cup-champ", tour),
      this.primary(494, 278, "O‘YNASH", "gold", ICON_PLAY, play),
      this.primary(764, 226, "ONLAYN", "blue", ICON_GLOBE, online),
      this.primary(1025, 258, "LOCAL PARTY", "teal", ICON_USERS, local),
    ];

    settingsButton(this, 1205, 58, 30);
    const coins = coinPill(this, 1065, 58);
    const wallet = this.add.zone(0, 0, 170, 48).setInteractive({ useHandCursor: true });
    coins.add(wallet);
    wallet.on("pointerup", shop);
    const { gift, wheel } = rewardButtons(this, 78, 192);
    const achievements = titleShortcut(this, 1202, 192, "ui-cup-champ", "YUTUQLAR", profile);
    music.play("menu");

    // profil: chap yuqorida avatar, ism va daraja (Stickman Party'dek)
    const st0 = loadStats();
    const lv = levelOf(xpOf(st0));
    const me = getCharacter(localChar());
    const pc = this.add.container(40, 30);
    const pw = 300;
    const frame = gamePlate(this, pw / 2, 32, pw, 64, 0x213052, 0x83a8eb);
    const pbg = this.add.rectangle(0, 0, pw, 64).setOrigin(0).setInteractive({ useHandCursor: true });
    const av = this.add.circle(34, 32, 26, me.tint, 0.3).setStrokeStyle(3, me.tint);
    const avi = this.add.image(34, 32, `lobby-${me.id}`);
    avi.setScale(Math.min(50 / avi.width, 50 / avi.height));
    const nm = this.add.text(72, 20, (localName() || "Mehmon").toUpperCase().slice(0, 14), { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color: "#ffffff" }).setOrigin(0, 0.5);
    const lvT = this.add.text(72, 46, `${lv.level}-DARAJA`, { fontFamily: FONT, fontSize: "13px", fontStyle: "900", color: "#c9b8ff" }).setOrigin(0, 0.5);
    const xb = new StripeBar(this, 0, 0, 120, 10, 0x9b5cff).setValue(lv.next ? (lv.xp - lv.from) / (lv.next - lv.from) : 1, true);
    xb.setPosition(72 + lvT.width + 74, 46);
    pc.add([frame, pbg, av, avi, nm, lvT, xb]);
    attachHat(this, pc, me.id, 40, 34, 33);
    pbg.on("pointerover", () => pc.setScale(1.03)).on("pointerout", () => pc.setScale(1)).on("pointerup", profile);


    const kb = this.input.keyboard!;
    const controls = [gift, wheel, achievements, ...primary];
    let focused = -1;
    const modalOpen = () => this.children.list.some((child) => "depth" in child && Number(child.depth) >= 499);
    const moveFocus = (delta: number) => {
      if (modalOpen()) return;
      if (focused >= 0) controls[focused].focus.setVisible(false);
      focused = focused < 0 ? (delta < 0 ? controls.length - 1 : 0)
        : (focused + delta + controls.length) % controls.length;
      controls[focused].focus.setVisible(true);
    };
    kb.on("keydown-LEFT", () => moveFocus(-1));
    kb.on("keydown-RIGHT", () => moveFocus(1));
    kb.on("keydown-ENTER", () => {
      if (modalOpen()) return;
      if (focused < 0) play();
      else controls[focused].run();
    });
    kb.on("keydown-T", tour);
    kb.on("keydown-O", online);
    kb.on("keydown-L", local);
    kb.on("keydown-B", shop);
    kb.on("keydown-P", profile);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
  }

  private primary(x: number, width: number, label: string, palette: keyof typeof titlePalettes, icon: Draw | string, action: () => void) {
    const button = titleButton(this, x, 630, width, 86, palette, label, action);
    const color = palette === "gold" ? "#312044" : "#fff8eb";
    const offset = -width / 2 + 40;
    if (typeof icon === "string") {
      const image = this.add.image(offset, -1, icon);
      image.setScale(49 / Math.max(image.width, image.height));
      button.c.add(image);
    } else {
      const graphics = this.add.graphics({ x: offset, y: -1 });
      icon(graphics, Phaser.Display.Color.HexStringToColor(color).color);
      button.c.add(graphics);
    }
    const text = this.add.text(17, -2, label, {
      fontFamily: FONT, fontSize: palette === "gold" ? "36px" : "28px", fontStyle: "900", color,
      stroke: palette === "gold" ? "#ffec83" : "#00000048", strokeThickness: 2,
    }).setOrigin(.5);
    text.setScale(Math.min(1, (width - 77) / text.width));
    button.c.add(text);
    return button;
  }
}
