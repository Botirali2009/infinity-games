import * as Phaser from "phaser";
import { botCount, SCENE_OF } from "../core/match";
import { playerChars, quickConfig } from "../core/quick";
import { music, sfx } from "../core/sfx";
import { TANK_MODES, TANK_ZONES, type TankMode } from "../minigames/tank-battle/maps";
import { drawTankMinimap } from "../minigames/tank-battle/minimap";
import { control, coinPill, ctaButton, ghostButton, glassPanel, iconButton, sceneBackdrop } from "../ui/kit";
import { tourPlay, tourText } from "../ui/tourUi";

const DESCRIPTIONS = {
  classic: "Bir marta urilsang, chiqasan",
  ctf: "Raqib bayrog‘ini olib kel",
  knockout: "Eng ko‘p tank urgan yutadi",
};

export class TankPickScene extends Phaser.Scene {
  private count = 1;
  private bots = true;
  private category = 0;
  private static mode: TankMode = "classic";
  private map = 0;
  private body!: Phaser.GameObjects.Container;

  constructor() { super("TankPick"); }

  init(data: { count?: number; bots?: boolean; category?: number } = {}) {
    this.count = data.count ?? 1;
    this.bots = data.bots ?? true;
    this.category = data.category ?? 0;
    this.map = 0;
  }

  create() {
    music.play("menu");
    sceneBackdrop(this, "blur");
    const canvas = this.game.canvas;
    canvas.dataset.partyTankPick = "";
    const back = () => this.scene.start("Players", { game: "tank-battle", category: this.category });
    iconButton(this, 44, 40, (g, color) => {
      g.lineStyle(2.5, color).beginPath().moveTo(4, -7).lineTo(-4, 0).lineTo(4, 7).strokePath();
    }, back);
    tourText(this, 86, 40, "TANK BATTLE", 35, "#ffffff", "italic 900", 0);
    coinPill(this, 1185, 40);
    this.body = this.add.container();
    this.render();
    const keyboard = this.input.keyboard;
    const bindings = {
      ESC: back,
      R: () => this.setMode(TANK_MODES[(TANK_MODES.findIndex((m) => m.id === TankPickScene.mode) + 1) % TANK_MODES.length].id),
      LEFT: () => this.select(Phaser.Math.Wrap(this.map - 1, 0, TANK_ZONES.length)),
      RIGHT: () => this.select((this.map + 1) % TANK_ZONES.length),
      UP: () => this.select((this.map + 4) % TANK_ZONES.length),
      DOWN: () => this.select((this.map + 4) % TANK_ZONES.length),
      ENTER: () => this.start(),
    };
    for (const [key, fn] of Object.entries(bindings)) keyboard?.on(`keydown-${key}`, fn);
    this.events.once("shutdown", () => {
      for (const [key, fn] of Object.entries(bindings)) keyboard?.off(`keydown-${key}`, fn);
      delete canvas.dataset.partyTankPick;
    });
  }

  private render() {
    this.body.removeAll(true);
    const mode = TankPickScene.mode;
    TANK_MODES.forEach((item, i) => {
      const selected = item.id === mode;
      const face = selected
        ? this.add.graphics().fillStyle(0xffffff).fillRoundedRect(-202, -34, 404, 68, 18)
        : glassPanel(this, 0, 0, 404, 68, 18);
      const tile = this.add.graphics().fillStyle(selected ? 0x141233 : 0xffffff, selected ? 1 : .12).fillRoundedRect(-186, -21, 42, 42, 13);
      const icon = this.add.graphics({ x: -165 });
      icon.lineStyle(2, selected ? 0xffd23f : 0xffffff);
      if (item.id === "classic") icon.beginPath().moveTo(-7, -6).lineTo(0, -10).lineTo(7, -6).lineTo(6, 4).lineTo(0, 9).lineTo(-6, 4).closePath().strokePath();
      else if (item.id === "ctf") icon.beginPath().moveTo(-5, 9).lineTo(-5, -8).lineTo(7, -8).lineTo(4, -3).lineTo(7, 2).lineTo(-5, 2).strokePath();
      else icon.strokeCircle(0, 0, 6).lineBetween(0, -11, 0, -6).lineBetween(0, 6, 0, 11).lineBetween(-11, 0, -6, 0).lineBetween(6, 0, 11, 0);
      this.body.add(control(this, 222 + i * 418, 117, 404, 68, () => this.setMode(item.id), [
        face, tile, icon,
        tourText(this, -131, -8, item.name, 21, selected ? "#141233" : "#ffffff", "italic 900", 0),
        tourText(this, -131, 12, DESCRIPTIONS[item.id], 13, selected ? "#58546a" : "#bcbdd4", "700", 0),
      ]).setName(item.id));
    });
    this.body.add(tourText(this, 20, 187, "Xarita", 19, "#ffffff", "700", 0));
    this.body.add(ghostButton(this, 1201, 186, 117, 32, "Tasodifiy", () => {
      const offset = Phaser.Math.Between(1, TANK_ZONES.length - 1);
      this.select((this.map + offset) % TANK_ZONES.length);
    }).setName("random-map"));
    TANK_ZONES.forEach((zone, i) => {
      const x = 170 + i % 4 * 313;
      const y = 312 + Math.floor(i / 4) * 216;
      const selected = i === this.map;
      const rim = this.add.graphics();
      if (selected) {
        rim.lineStyle(9, 0xffd23f, .2).strokeRoundedRect(-149, -100, 298, 200, 22);
        rim.lineStyle(3, 0xffd23f).strokeRoundedRect(-149, -100, 298, 200, 22);
      }
      const preview = this.add.graphics();
      drawTankMinimap(preview, zone, -140, -90, 14, mode === "ctf");
      this.body.add(control(this, x, y, 298, 200, () => this.select(i), [
        glassPanel(this, 0, 0, 298, 200, 22), preview, rim,
        tourText(this, -134, 80, title(zone.name), 16, "#ffffff", "700", 0),
      ]).setName(zone.id));
    });
    const bots = botCount({ humans: playerChars(this.count), bots: this.bots, game: "tank-battle", tankMode: mode });
    const name = title(TANK_MODES.find((item) => item.id === mode)!.name);
    this.body.add(tourText(this, 20, 671, `${name} · ${title(TANK_ZONES[this.map].name)} · ${this.count} o‘yinchi${bots ? ` + ${bots} bot` : ""}`, 15, "#bcbdd4", "700", 0));
    this.body.add(ctaButton(this, 1143, 671, 232, 58, "Boshlash", () => this.start(), { icon: tourPlay, iconX: -67, fontSize: 22 }).setName("start-tank"));
  }

  private select(map: number) {
    sfx.click();
    this.map = map;
    this.render();
  }

  private setMode(mode: TankMode) {
    TankPickScene.mode = mode;
    this.render();
  }

  private start() {
    sfx.click();
    this.scene.start(SCENE_OF["tank-battle"]!, quickConfig("tank-battle", this.count, this.bots, { map: this.map, tankMode: TankPickScene.mode }));
  }
}

function title(value: string) {
  return value[0] + value.slice(1).toLowerCase().replaceAll("'", "‘");
}
