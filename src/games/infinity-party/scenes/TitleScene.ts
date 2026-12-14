import * as Phaser from "phaser";
import { MINI_GAMES } from "../config/minigames";
import type { MatchConfig } from "../core/match";
import { music } from "../core/sfx";
import { FONT } from "../ui/button";
import { ICON_GLOBE, ICON_USERS, type Draw } from "../ui/drawicons";
import { control, ctaButton, glassPanel, modal, sceneBackdrop } from "../ui/kit";
import { topNav } from "../ui/topNav";

const wifi: Draw = (g, color) => {
  g.lineStyle(2.5, color);
  for (const radius of [8, 14, 20]) {
    g.beginPath().arc(0, 10, radius, -Math.PI * .75, -Math.PI * .25).strokePath();
  }
  g.fillStyle(color).fillCircle(0, 10, 2.6);
};

const playIcon: Draw = (g) => {
  g.fillStyle(0xffffff, .52).fillCircle(0, 0, 31);
  g.fillStyle(0xb95109).fillTriangle(-6, -10, -6, 10, 11, 0);
};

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
    sceneBackdrop(this, "art");
    const shade = this.add.graphics();
    shade.fillGradientStyle(0x141233, 0x141233, 0x141233, 0x141233, 0, 0, .86, .86).fillRect(0, 400, 1280, 320);

    const play = () => this.scene.start("Menu", this.last);
    const tour = () => this.scene.start("Players", { tour: true });
    const profile = () => this.scene.start("Stats", { ...this.last, tab: "PROFIL" });
    const shop = () => this.scene.start("Shop", this.last);
    let together: Phaser.GameObjects.Container | undefined;
    let snapshotPending = false;
    const snapshotKey = "party-title-modal-snapshot";
    const modalOpen = () => snapshotPending || !!together || this.children.list.some((child) => "depth" in child && Number(child.depth) >= 499);
    const controls = topNav(this, "home", { home: () => {}, games: play, tour, shop, profile }, () => !modalOpen());

    const closeTogether = () => {
      snapshotPending = false;
      together?.destroy();
    };
    const navigate = (mode: "online" | "lan") => {
      closeTogether();
      window.dispatchEvent(new CustomEvent("party:nav", { detail: `/games/infinity-party/${mode}` }));
    };
    const openTogether = () => {
      if (modalOpen()) return;
      snapshotPending = true;
      this.game.renderer.snapshot((frame) => {
        if (!snapshotPending || !this.sys.isActive()) return;
        snapshotPending = false;
        const { width, height } = this.scale;
        let backdrop: Phaser.GameObjects.Image;
        if (frame instanceof HTMLImageElement) {
          const texture = this.textures.createCanvas(snapshotKey, width, height);
          if (texture) {
            texture.context.filter = "blur(9px)";
            texture.context.drawImage(frame, -16, -16, width + 32, height + 32);
            texture.context.filter = "none";
            texture.refresh();
          }
          backdrop = texture
            ? this.add.image(width / 2, height / 2, snapshotKey)
            : sceneBackdrop(this, "blur");
        } else {
          backdrop = sceneBackdrop(this, "blur");
        }
        backdrop.setDepth(99);
        const popup = modal(this, 700, 306, "", closeTogether).setName("BIRGA_MODAL");
        together = popup;
        popup.once("destroy", () => {
          together = undefined;
          backdrop.destroy();
          if (this.textures.exists(snapshotKey)) this.textures.remove(snapshotKey);
        });
        popup.add([
          this.label(-322, -107, "DO‘STLAR BILAN", 29, "italic 900"),
          this.modeCard(-165, 29, "ONLAYN", ICON_GLOBE, 0x456de9, () => navigate("online")),
          this.modeCard(165, 29, "BITTA WI-FI", wifi, 0x29ad68, () => navigate("lan")),
        ]);
      });
    };

    const count = MINI_GAMES.filter((game) => game.status === "ready").length;
    const primary = ctaButton(this, 640, 635, 420, 112, "O‘YNASH", play, {
      icon: playIcon, iconX: -120, fontSize: 46, subtitle: `${count} ta mini o‘yin · 1–4 kishi`,
    }).setName("O‘YNASH");
    controls.unshift(
      this.sideButton(312, "TURNIR", "Kubok uchun", "ui-cup-champ", tour),
      primary,
      this.sideButton(968, "BIRGA", "Onlayn yoki Wi-Fi", ICON_USERS, openTogether),
    );
    music.play("menu");

    const keyboard = this.input.keyboard;
    const focus = this.add.graphics().setDepth(20);
    let selected = -1;
    const move = (delta: number) => {
      selected = selected < 0 ? (delta < 0 ? controls.length - 1 : 0) : (selected + delta + controls.length) % controls.length;
      const bounds = controls[selected].getBounds();
      focus.clear().lineStyle(2, 0xffdf69).strokeRoundedRect(bounds.x - 3, bounds.y - 3, bounds.width + 6, bounds.height + 6, 12);
    };
    const bindings: Record<string, () => void> = {
      LEFT: () => { if (!modalOpen()) move(-1); },
      RIGHT: () => { if (!modalOpen()) move(1); },
      ENTER: () => {
        if (modalOpen()) return;
        if (selected < 0) play();
        else controls[selected].getData("activate")();
      },
      ESC: closeTogether,
      T: () => { if (!modalOpen()) tour(); },
      O: openTogether,
      B: () => { if (!modalOpen()) shop(); },
      P: () => { if (!modalOpen()) profile(); },
    };
    for (const [key, action] of Object.entries(bindings)) keyboard?.on(`keydown-${key}`, action);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const [key, action] of Object.entries(bindings)) keyboard?.off(`keydown-${key}`, action);
    });
  }

  private label(x: number, y: number, value: string, size: number, style: string, color = "#ffffff") {
    return this.add.text(x, y, value, { fontFamily: FONT, fontSize: size, fontStyle: style, color }).setOrigin(0, .5);
  }

  private sideButton(x: number, title: string, subtitle: string, icon: Draw | string, onTap: () => void) {
    const mark = typeof icon === "string" ? this.add.image(-55, -5, icon).setDisplaySize(60, 78) : this.add.graphics({ x: -58 });
    if (typeof icon !== "string" && mark instanceof Phaser.GameObjects.Graphics) icon(mark, 0xffffff);
    return control(this, x, 650, 200, 84, onTap, [
      glassPanel(this, 0, 0, 200, 84),
      mark,
      this.label(-15, -8, title, 22, "italic 900"),
      this.label(-15, 14, subtitle, 12, "500", "#cdc9de"),
    ]).setName(title);
  }

  private modeCard(x: number, y: number, label: string, icon: Draw, color: number, onTap: () => void) {
    const panel = this.add.graphics();
    panel.fillStyle(color, .22).fillRoundedRect(-157, -96, 314, 192, 22);
    panel.lineStyle(1, 0xffffff, .18).strokeRoundedRect(-157, -96, 314, 192, 22);
    panel.fillStyle(color).fillRoundedRect(-136, -76, 58, 58, 17);
    const symbol = this.add.graphics({ x: -107, y: -47 });
    icon(symbol, 0xffffff);
    return control(this, x, y, 314, 192, onTap, [panel, symbol, this.label(-136, 9, label, 25, "italic 900")]).setName(label);
  }
}
