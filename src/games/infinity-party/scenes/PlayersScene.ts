import { cardArt, gamePlate } from "../ui/gamePlate";
import { attachHat } from "../core/cosmetics";
import * as Phaser from "phaser";
import type { CharacterId } from "../config/characters";
import { getMiniGame, type MiniGameId } from "../config/minigames";
import { RIG_METRICS } from "../config/rig.generated";
import { SCENE_OF } from "../core/match";
import { playerChars, quickConfig } from "../core/quick";
import { music, sfx } from "../core/sfx";
import { FONT } from "../ui/button";
import { backdrop, lockIcon } from "./MenuScene";

const COLORS = [0x1769ff, 0xf04452, 0xffcc00, 0x22cc4d];

/**
 * Tez o'yin, 2-qadam (o'yin tanlangandan keyin): nechta odam o'ynaydi (1P–4P; o'yinga sig'maydigani yopiq),
 * keyin "botlar bilan o'ynaysizmi?" (1 va 4 kishida so'ralmaydi) va o'yin darhol boshlanadi. Tankda avval xarita.
 */
export class PlayersScene extends Phaser.Scene {
  private gameId!: MiniGameId;
  private max = 4;
  private step: Phaser.GameObjects.Container | null = null;
  private count = 1;
  /** turnir uchun: o'yin emas, kubok tanlashga o'tiladi */
  private tour = false;

  constructor() {
    super("Players");
  }

  init(data: { game?: MiniGameId; tour?: boolean } = {}) {
    this.tour = !!data.tour;
    this.gameId = data.game ?? "sumo-push";
    this.max = this.tour ? 4 : getMiniGame(this.gameId).players.max;
    this.step = null;
  }

  create() {
    music.play("menu");
    backdrop(this);
    if (this.tour) {
      // turnir: kuboklar va sarlavha
      ["cup-random", "cup-champ", "cup-teams", "cup-tank"].forEach((k, i) => {
        const im = this.add.image(640 + (i - 1.5) * 110, 112, `ui-${k}`);
        im.setScale(110 / im.height);
        this.tweens.add({ targets: im, y: 104, duration: 1300 + i * 150, yoyo: true, repeat: -1, ease: "Sine.inOut" });
      });
      this.add.text(640, 210, "NECHTA O'YINCHI?", { fontFamily: FONT, fontSize: "40px", fontStyle: "900", color: "#ffc93c", stroke: "#3d2280", strokeThickness: 10 }).setOrigin(0.5);
    } else {
      const g = getMiniGame(this.gameId);
      // o'yin: rasm, nomi va qisqa qoidasi
      gamePlate(this, 645, 128, 1000, 150, 0x253754, 0x496997);
      cardArt(this, 257, 128, `thumb-${this.gameId}`, 200, 126);
      this.add.text(380, 84, g.title, { fontFamily: FONT, fontSize: "36px", fontStyle: "900", color: "#ffc93c" }).setOrigin(0, 0.5);
      this.add.text(380, 112, g.summary, { fontFamily: FONT, fontSize: "18px", fontStyle: "700", color: "#e6e2ff", wordWrap: { width: 740 }, lineSpacing: 4 }).setOrigin(0, 0);
    }
    const back = () => (this.step ? this.closeStep() : this.tour ? this.scene.start("Title") : this.scene.start("Menu", { game: this.gameId }));
    backButton(this, back);

    const chars = playerChars(4);
    for (let n = 1; n <= 4; n++) this.countCard(n, 640 + (n - 2.5) * 250, 440, chars);

    const kb = this.input.keyboard!;
    ["ONE", "TWO", "THREE", "FOUR"].forEach((k, i) => kb.on(`keydown-${k}`, () => !this.step && this.pick(i + 1)));
    kb.on("keydown-ESC", back);
    kb.on("keydown-Y", () => this.step && this.go(true));
    kb.on("keydown-N", () => this.step && this.go(false));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
  }

  private countCard(n: number, x: number, y: number, chars: CharacterId[]) {
    const ok = n <= this.max;
    const c = this.add.container(x, y);
    const col = COLORS[n - 1];
    const face = gamePlate(this, 0, 0, 210, 270, ok ? Phaser.Display.Color.ValueToColor(col).darken(55).color : 0x293249, ok ? col : 0x445070);
    const bg = this.add.rectangle(0, 0, 210, 270).setInteractive({ useHandCursor: ok });
    const label = this.add.text(0, -70, `${n}P`, { fontFamily: FONT, fontSize: "72px", fontStyle: "900", color: ok ? "#ffffff" : "#8a84b0", stroke: "#1a1033", strokeThickness: 10 }).setOrigin(0.5);
    c.add([face, bg, label]);
    for (let i = 0; i < n; i++) {
      const id = chars[i];
      const m = RIG_METRICS[id].body;
      const px = (i - (n - 1) / 2) * (n > 2 ? 44 : 58);
      const img = this.add.image(px, 50, `${id}-body`).setOrigin(m.cx / m.w, m.cy / m.h).setScale((n > 2 ? 24 : 30) / m.r);
      if (!ok) img.setTint(0x55506e).setAlpha(0.6);
      c.add(img);
      const hat = attachHat(this, c, id, n > 2 ? 48 : 60, px, 50);
      if (!ok) hat?.setAlpha(.6);
    }
    if (!ok) c.add(lockIcon(this, 0, 104).setScale(1.6));
    c.setAngle(n % 2 ? -2 : 2);
    if (ok) {
      bg.on("pointerover", () => c.setScale(1.06)).on("pointerout", () => c.setScale(1));
      bg.on("pointerup", () => !this.step && this.pick(n));
    }
    c.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 320, delay: n * 70, ease: "Back.out" });
  }

  private pick(n: number) {
    if (n > this.max) return;
    sfx.click();
    this.count = n;
    // yolg'iz o'yinchi doim botlar bilan; 4 kishida bo'sh joy yo'q
    if (n === 1 || n === 4) return this.go(true);
    this.openStep();
  }

  /** botlar bilan o'ynaysizmi? */
  private openStep() {
    const s = this.add.container(0, 0).setDepth(50);
    const dim = this.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.82).setOrigin(0).setInteractive();
    const title = this.add.text(640, 230, "BOTLAR BILAN O'YNAYSIZMI?", { fontFamily: FONT, fontSize: "44px", fontStyle: "900", color: "#ffffff", stroke: "#3d2280", strokeThickness: 10 }).setOrigin(0.5);
    s.add([dim, gamePlate(this, 640, 360, 782, 380, 0x1d2b48, 0x587cab), title]);
    s.add(this.choice(500, 420, true));
    s.add(this.choice(780, 420, false));
    this.step = s;
  }

  /** HA: robot + odamlar, YO'Q: faqat odamlar */
  private choice(x: number, y: number, bots: boolean) {
    const c = this.add.container(x, y);
    const face = gamePlate(this, 0, 0, 230, 200, bots ? 0x266e63 : 0x684875, bots ? 0x61cdb1 : 0x9f77bf);
    const bg = this.add.rectangle(0, 0, 230, 200).setInteractive({ useHandCursor: true });
    const t = this.add.text(0, -58, bots ? "HA" : "YO'Q", { fontFamily: FONT, fontSize: "52px", fontStyle: "900", color: "#ffffff", stroke: "#1a1033", strokeThickness: 9 }).setOrigin(0.5);
    c.add([face, bg, t]);
    // kim o'ynaydi: odamlar va botlar ikonkalari
    const total = bots ? 4 : this.count;
    for (let i = 0; i < total; i++) {
      const px = (i - (total - 1) / 2) * 46;
      const ic = i < this.count ? personBadge(this, px, 30, COLORS[i]) : robotBadge(this, px, 30);
      c.add(ic);
    }
    bg.on("pointerover", () => c.setScale(1.06)).on("pointerout", () => c.setScale(1));
    bg.on("pointerup", () => this.go(bots));
    c.setScale(0.7);
    this.tweens.add({ targets: c, scale: 1, duration: 260, ease: "Back.out" });
    return c;
  }

  private closeStep() {
    this.step?.destroy();
    this.step = null;
  }

  private go(bots: boolean) {
    sfx.click();
    if (this.tour) {
      this.scene.start("TourCup", { count: this.count, bots });
      return;
    }
    if (this.gameId === "tank-battle") {
      this.scene.start("TankPick", { count: this.count, bots });
      return;
    }
    this.scene.start(SCENE_OF[this.gameId]!, quickConfig(this.gameId, this.count, bots));
  }
}

/** Odam belgisi (o'yinchi rangida) */
function personBadge(scene: Phaser.Scene, x: number, y: number, color: number) {
  const g = scene.add.graphics({ x, y });
  g.fillStyle(0x1a1033).fillCircle(0, 0, 20);
  g.fillStyle(color).fillCircle(0, -6, 8).fillRoundedRect(-11, 4, 22, 12, { tl: 9, tr: 9, bl: 3, br: 3 });
  return g;
}

/** Robot belgisi (bot) */
function robotBadge(scene: Phaser.Scene, x: number, y: number) {
  const g = scene.add.graphics({ x, y });
  g.fillStyle(0x1a1033).fillCircle(0, 0, 20);
  g.fillStyle(0xd8d4ff).fillRoundedRect(-11, -9, 22, 18, 5).fillRect(-1.5, -15, 3, 6).fillCircle(0, -16, 3);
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
