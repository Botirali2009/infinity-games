import * as Phaser from "phaser";
import type { CharacterId } from "../config/characters";
import { getMiniGame, type MiniGameId } from "../config/minigames";
import { lobbyPortrait } from "../core/cosmetics";
import { botCount, SCENE_OF } from "../core/match";
import { playerChars, quickConfig } from "../core/quick";
import { music, sfx } from "../core/sfx";
import { FONT } from "../ui/button";
import { cardArt, gamePlate } from "../ui/gamePlate";
import { coinPill, control, glassPanel, modal, partyUi } from "../ui/kit";
import { backdrop, lockIcon } from "./MenuScene";

const CARD_W = 296;
const CARD_H = 514;

export class PlayersScene extends Phaser.Scene {
  private gameId!: MiniGameId;
  private max = 4;
  private step?: Phaser.GameObjects.Container;
  private count = 1;
  private tour = false;
  private category = 0;
  private starting = false;

  constructor() { super("Players"); }

  init(data: { game?: MiniGameId; tour?: boolean; category?: number } = {}) {
    this.tour = !!data.tour;
    this.gameId = data.game ?? "sumo-push";
    this.max = this.tour ? 4 : getMiniGame(this.gameId).players.max;
    this.category = data.category ?? 0;
    this.step = undefined;
    this.starting = false;
  }

  create() {
    const canvas = this.game.canvas;
    canvas.dataset.partyMenu = "";
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { delete canvas.dataset.partyMenu; });
    music.play("menu");
    backdrop(this);
    cardArt(this, 124, 40, this.tour ? "ui-cup-champ" : `thumb-${this.gameId}`, 78, 46);
    this.label(179, 26, this.tour ? "KUBOK" : "TANLANGAN O‘YIN", 13, "700", "#b9b7cc").setOrigin(0, .5).setLetterSpacing(1.6);
    this.label(179, 47, this.tour ? "TURNIR" : getMiniGame(this.gameId).title, 24, "italic 900").setOrigin(0, .5);
    coinPill(this, 1184, 40);
    this.label(640, 119, "NECHTA O‘YINCHI?", 40, "italic 900");
    const back = () => {
      if (this.step) this.closeStep();
      else if (this.tour) this.scene.start("Title");
      else this.scene.start("Menu", { game: this.gameId, category: this.category });
    };
    backButton(this, back).setPosition(44, 40).setScale(.86);

    const chars = playerChars(4);
    for (let n = 1; n <= 4; n++) this.countCard(n, 168 + (n - 1) * 315, 429, chars);

    const keyboard = this.input.keyboard;
    const bindings: Record<string, () => void> = {
      ONE: () => this.pick(1), TWO: () => this.pick(2), THREE: () => this.pick(3), FOUR: () => this.pick(4),
      ESC: back,
      Y: () => { if (this.step) this.go(true); },
      N: () => { if (this.step) this.go(false); },
    };
    for (const [key, action] of Object.entries(bindings)) keyboard?.on(`keydown-${key}`, action);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const [key, action] of Object.entries(bindings)) keyboard?.off(`keydown-${key}`, action);
    });
  }

  private label(x: number, y: number, caption: string, fontSize: number, fontStyle: string, color = "#ffffff") {
    return this.add.text(x, y, caption, { fontFamily: FONT, fontSize, fontStyle, color }).setOrigin(.5);
  }

  private countCard(n: number, x: number, y: number, chars: CharacterId[]) {
    const available = n <= this.max;
    const color = Phaser.Display.Color.IntegerToColor(partyUi.player[n - 1]);
    const key = `party-player-card-${n}`;
    if (!this.textures.exists(key)) {
      const texture = this.textures.createCanvas(key, CARD_W, CARD_H);
      if (texture) {
        const ctx = texture.context;
        const gradient = ctx.createLinearGradient(0, 0, 0, CARD_H);
        gradient.addColorStop(0, color.rgba);
        gradient.addColorStop(1, "#17152e");
        ctx.beginPath();
        ctx.roundRect(0.5, 0.5, CARD_W - 1, CARD_H - 1, 26);
        ctx.fillStyle = gradient;
        ctx.fill();
        ctx.save();
        ctx.clip();
        const glow = ctx.createRadialGradient(CARD_W / 2, 190, 0, CARD_W / 2, 190, 160);
        glow.addColorStop(0, "rgba(255,255,255,.22)");
        glow.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, CARD_W, CARD_H);
        ctx.restore();
        ctx.strokeStyle = "rgba(255,255,255,.28)";
        ctx.stroke();
        texture.refresh();
      }
    }
    const panel = this.textures.exists(key) ? this.add.image(0, 0, key) : glassPanel(this, 0, 0, CARD_W, CARD_H);
    const outline = this.add.graphics().lineStyle(3, 0xffffff).strokeRoundedRect(-147, -256, 294, 512, 26).setVisible(false);
    const portraits = [178, 137, 104, 78];
    const spacing = [0, 116, 89, 67][n - 1];
    const children: Phaser.GameObjects.GameObject[] = [panel, ...chars.slice(0, n).map((id, i) =>
      lobbyPortrait(this, (i - (n - 1) / 2) * spacing, 64, id, portraits[n - 1])),
      this.label(0, 175, `${n}P`, 62, "italic 900"),
      this.label(0, 224, n === 1 && !this.tour ? "Siz va 3 ta bot" : `${n} kishi`, 15, "700", "#e1dfef"),
      outline,
    ];
    if (!available) {
      this.add.container(x, y, children).setName(`players-${n}`).setAlpha(.33);
      lockIcon(this, x, y - 95).setScale(2.2);
      return;
    }
    const card = control(this, x, y, CARD_W, CARD_H, () => this.pick(n), children).setName(`players-${n}`);
    const hit = card.getAt<Phaser.GameObjects.Zone>(card.length - 1);
    hit.on("pointerover", () => outline.setVisible(true)).on("pointerout", () => outline.setVisible(false));
  }

  private pick(n: number) {
    if (n > this.max || this.step || this.starting) return;
    sfx.click();
    this.count = n;
    if (n === 1 || n === 4) this.go(true);
    else this.openStep();
  }

  private openStep() {
    const popup = modal(this, 720, 350, "", () => this.closeStep()).setName("BOT_MODAL");
    this.step = popup;
    popup.add([
      this.label(-332, -127, "BOTLAR QO‘SHILSINMI?", 30, "italic 900").setOrigin(0, .5),
      this.choice(-131, 43, 402, true),
      this.choice(212, 43, 258, false),
    ]);
    this.game.renderer.snapshot((frame) => {
      if (!popup.active || !(frame instanceof HTMLImageElement)) return;
      const key = "party-player-modal-backdrop";
      const texture = this.textures.createCanvas(key, 1280, 720);
      if (!texture) return;
      texture.context.filter = "blur(11px)";
      texture.context.drawImage(frame, -16, -16, 1312, 752);
      texture.context.filter = "none";
      texture.refresh();
      const image = this.add.image(640, 360, key).setDepth(99);
      popup.once("destroy", () => { image.destroy(); this.textures.remove(key); });
      popup.setVisible(true);
    });
    // Capture the cards below the modal before drawing it.
    popup.setVisible(false);
    this.time.delayedCall(180, () => { if (popup.active) popup.setVisible(true); });
  }

  private choice(x: number, y: number, width: number, bots: boolean) {
    const height = 206;
    const panel = this.add.graphics();
    panel.fillStyle(bots ? 0x327657 : 0x4359a1, .45).fillRoundedRect(-width / 2, -height / 2, width, height, 22);
    panel.lineStyle(1, 0xffffff, .22).strokeRoundedRect(-width / 2, -height / 2, width, height, 22);
    const chars = playerChars(this.count);
    const extra = this.tour || this.gameId === "tank-battle" ? (bots ? 4 - this.count : 0) : botCount(quickConfig(this.gameId, this.count, bots));
    const total = this.count + extra;
    const spacing = Math.min(92, (width - 24) / total);
    const children: Phaser.GameObjects.GameObject[] = [panel];
    for (let i = 0; i < total; i++) {
      const px = (i - (total - 1) / 2) * spacing;
      if (i < this.count) children.push(lobbyPortrait(this, px, -30, chars[i], spacing + 14));
      else children.push(robotBadge(this, px, -30));
    }
    children.push(this.label(0, 40, bots ? "HA, BOTLAR BILAN" : "YO‘Q, FAQAT BIZ", 21, "italic 900"));
    children.push(this.label(0, 75, `${this.count} kishi${extra ? ` + ${extra} bot` : ""}`, 14, "700", "#d5d2ed"));
    return control(this, x, y, width, height, () => this.go(bots), children).setName(bots ? "with-bots" : "without-bots");
  }

  private closeStep() {
    this.step?.destroy();
    this.step = undefined;
  }

  private go(bots: boolean) {
    if (this.starting) return;
    this.starting = true;
    this.closeStep();
    sfx.click();
    if (this.tour) this.scene.start("TourCup", { count: this.count, bots });
    else if (this.gameId === "tank-battle") this.scene.start("TankPick", { count: this.count, bots, category: this.category });
    else this.scene.start(SCENE_OF[this.gameId]!, quickConfig(this.gameId, this.count, bots));
  }
}

function robotBadge(scene: Phaser.Scene, x: number, y: number) {
  const g = scene.add.graphics({ x, y });
  g.fillStyle(0xffffff, .16).fillRoundedRect(-30, -30, 60, 60, 14);
  g.lineStyle(1, 0xffffff, .40).strokeRoundedRect(-30, -30, 60, 60, 14);
  g.fillStyle(0xffffff).fillRoundedRect(-11, -9, 22, 18, 5).fillRect(-1.5, -15, 3, 6).fillCircle(0, -16, 3);
  g.fillStyle(0x1a1033).fillCircle(-5, -1, 3).fillCircle(5, -1, 3).fillRect(-5, 5, 10, 2);
  return g;
}
/** Chap yuqoridagi orqaga tugmasi */
export function backButton(scene: Phaser.Scene, onClick: () => void) {
  const back = scene.add.container(64, 54).setDepth(60);
  const face = gamePlate(scene, 0, 0, 56, 56, 0x253e65, 0x729acd);
  const bbg = scene.add.rectangle(0, 0, 56, 56).setInteractive({ useHandCursor: true });
  const arr = scene.add.graphics();
  arr.lineStyle(5, 0xffffff).beginPath().moveTo(10, 0).lineTo(-8, 0).moveTo(-1, -8).lineTo(-9, 0).lineTo(-1, 8).strokePath();
  back.add([face, bbg, arr]);
  bbg.on("pointerover", () => back.setScale(1.08)).on("pointerout", () => back.setScale(1)).on("pointerup", onClick);
  return back;
}
