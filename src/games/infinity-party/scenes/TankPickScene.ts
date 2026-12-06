import * as Phaser from "phaser";
import { SCENE_OF } from "../core/match";
import { quickConfig } from "../core/quick";
import { music, sfx } from "../core/sfx";
import { TANK_MODES, TANK_ZONES, type TankMode } from "../minigames/tank-battle/maps";
import { drawTankMinimap } from "../minigames/tank-battle/minimap";
import { FONT } from "../ui/button";
import { backdrop } from "./MenuScene";
import { backButton } from "./PlayersScene";

const CW = 228;
const CH = 150;
const CS = 10; // katak o'lchami: 20x11 → 200x110

/** Tank Battle: tepada rejim, pastda xaritalar (kichik ko'rinishi bilan). Xarita bosilsa — o'yin boshlanadi. */
export class TankPickScene extends Phaser.Scene {
  private count = 1;
  private bots = true;
  private static mode: TankMode = "classic";
  private tabs: { id: TankMode; c: Phaser.GameObjects.Container; bg: Phaser.GameObjects.Rectangle }[] = [];
  private maps: Phaser.GameObjects.Graphics[] = [];
  private desc!: Phaser.GameObjects.Text;

  constructor() {
    super("TankPick");
  }

  init(data: { count?: number; bots?: boolean } = {}) {
    this.count = data.count ?? 1;
    this.bots = data.bots ?? true;
    this.tabs = [];
    this.maps = [];
  }

  create() {
    music.play("menu");
    backdrop(this);
    backButton(this, () => this.scene.start("Players", { game: "tank-battle" }));
    this.add.text(640, 50, "TANK BATTLE", { fontFamily: FONT, fontSize: "42px", fontStyle: "900", color: "#ffc93c", stroke: "#3d2280", strokeThickness: 10 }).setOrigin(0.5);

    // rejimlar: ikonka bilan
    TANK_MODES.forEach((m, i) => {
      const x = 640 + (i - 1) * 230;
      const c = this.add.container(x, 112);
      const bg = this.add.rectangle(0, 0, 214, 52, 0x1a1033, 0.95).setStrokeStyle(4, 0x5a33a8).setInteractive({ useHandCursor: true });
      const ic = modeIcon(this, -78, 0, m.id);
      const t = this.add.text(12, 0, m.name, { fontFamily: FONT, fontSize: "22px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
      c.add([bg, ic, t]);
      bg.on("pointerup", () => this.setMode(m.id));
      this.tabs.push({ id: m.id, c, bg });
    });
    this.desc = this.add.text(640, 156, "", { fontFamily: FONT, fontSize: "16px", fontStyle: "800", color: "#d8d4ff" }).setOrigin(0.5);

    // xaritalar + tasodifiy
    const items = [...TANK_ZONES.map((_, i) => i), -1];
    const cols = 5;
    items.forEach((idx, k) => {
      const col = k % cols, row = Math.floor(k / cols);
      const x = 640 + (col - (cols - 1) / 2) * (CW + 12);
      const y = 280 + row * (CH + 34);
      const c = this.add.container(x, y);
      const bg = this.add.rectangle(0, 0, CW, CH, 0x1a1033, 0.95).setStrokeStyle(4, 0x3d2280).setInteractive({ useHandCursor: true });
      c.add(bg);
      if (idx >= 0) {
        const g = this.add.graphics();
        g.setData("zone", idx);
        c.add(g);
        this.maps.push(g);
        c.add(this.add.text(0, CH / 2 + 4, TANK_ZONES[idx].name, { fontFamily: FONT, fontSize: "17px", fontStyle: "900", color: "#ffffff", stroke: "#1a1033", strokeThickness: 5 }).setOrigin(0.5, 0));
      } else {
        c.add(this.add.text(0, -10, "?", { fontFamily: FONT, fontSize: "86px", fontStyle: "900", color: "#ffc93c", stroke: "#1a1033", strokeThickness: 9 }).setOrigin(0.5));
        c.add(this.add.text(0, CH / 2 + 4, "TASODIFIY", { fontFamily: FONT, fontSize: "17px", fontStyle: "900", color: "#ffc93c", stroke: "#1a1033", strokeThickness: 5 }).setOrigin(0.5, 0));
      }
      bg.on("pointerover", () => {
        c.setScale(1.05);
        bg.setStrokeStyle(4, 0xffc93c);
      });
      bg.on("pointerout", () => {
        c.setScale(1);
        bg.setStrokeStyle(4, 0x3d2280);
      });
      bg.on("pointerup", () => this.start(idx >= 0 ? idx : Phaser.Math.Between(0, TANK_ZONES.length - 1)));
    });
    this.setMode(TankPickScene.mode);

    const kb = this.input.keyboard!;
    kb.on("keydown-ESC", () => this.scene.start("Players", { game: "tank-battle" }));
    kb.on("keydown-R", () => this.setMode(TANK_MODES[(TANK_MODES.findIndex((m) => m.id === TankPickScene.mode) + 1) % TANK_MODES.length].id));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
  }

  private setMode(id: TankMode) {
    TankPickScene.mode = id;
    this.tabs.forEach((t) => {
      const on = t.id === id;
      t.bg.setFillStyle(on ? 0xffc93c : 0x1a1033, 0.95).setStrokeStyle(4, on ? 0xffffff : 0x5a33a8);
      (t.c.list[2] as Phaser.GameObjects.Text).setColor(on ? "#1a1033" : "#ffffff");
    });
    this.desc.setText(TANK_MODES.find((m) => m.id === id)!.desc);
    this.maps.forEach((g) => {
      g.clear();
      drawTankMinimap(g, TANK_ZONES[g.getData("zone") as number], -100, -60, CS, id === "ctf");
      g.lineStyle(2, 0x0b0620).strokeRect(-100, -60, 20 * CS, 11 * CS);
    });
  }

  private start(map: number) {
    sfx.click();
    this.scene.start(SCENE_OF["tank-battle"]!, quickConfig("tank-battle", this.count, this.bots, { map, tankMode: TankPickScene.mode }));
  }
}

/** Rejim ikonkasi: klassik — bosh suyagi, bayroq — bayroq, nokaut — nishon */
function modeIcon(scene: Phaser.Scene, x: number, y: number, m: TankMode) {
  if (m === "ctf") return scene.add.image(x, y, "ic-flag").setDisplaySize(34, 34);
  if (m === "classic") return scene.add.image(x, y, "ic-down").setDisplaySize(32, 32);
  const g = scene.add.graphics({ x, y });
  g.lineStyle(4, 0xff6b6b).strokeCircle(0, 0, 13).strokeCircle(0, 0, 5);
  g.beginPath().moveTo(-18, 0).lineTo(-9, 0).moveTo(9, 0).lineTo(18, 0).moveTo(0, -18).lineTo(0, -9).moveTo(0, 9).lineTo(0, 18).strokePath();
  return g;
}
