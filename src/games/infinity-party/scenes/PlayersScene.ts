import * as Phaser from "phaser";
import { CHARACTERS, type CharacterId } from "../config/characters";
import { RIG_METRICS } from "../config/rig.generated";
import type { Difficulty, MatchConfig } from "../core/match";
import { music, sfx } from "../core/sfx";
import { FONT } from "../ui/button";
import { backdrop } from "./MenuScene";

const COLORS = [0x1769ff, 0xf04452, 0xffcc00, 0x22cc4d];

/**
 * Tez o'yin, 1-qadam: nechta odam o'ynaydi (1P–4P), keyin "botlar bilan o'ynaysizmi?".
 * Yolg'iz o'yinchi doim botlar bilan o'ynaydi, shuning uchun unga savol berilmaydi.
 * Keyin o'yinlar ro'yxati (Menu) ochiladi.
 */
export class PlayersScene extends Phaser.Scene {
  private last?: Partial<MatchConfig>;
  private step: Phaser.GameObjects.Container | null = null;
  private count = 1;

  constructor() {
    super("Players");
  }

  init(data?: Partial<MatchConfig>) {
    this.last = data;
    this.step = null;
  }

  create() {
    music.play("menu");
    backdrop(this);
    this.add.text(640, 92, "NECHTA O'YINCHI?", { fontFamily: FONT, fontSize: "52px", fontStyle: "900", color: "#ffc93c", stroke: "#3d2280", strokeThickness: 12 }).setOrigin(0.5);
    backButton(this, () => (this.step ? this.closeStep() : this.scene.start("Title", this.last)));

    const chars = this.defaultChars();
    for (let n = 1; n <= 4; n++) this.countCard(n, 640 + (n - 2.5) * 250, 380, chars);

    const kb = this.input.keyboard!;
    ["ONE", "TWO", "THREE", "FOUR"].forEach((k, i) => kb.on(`keydown-${k}`, () => !this.step && this.pick(i + 1)));
    kb.on("keydown-ESC", () => (this.step ? this.closeStep() : this.scene.start("Title", this.last)));
    kb.on("keydown-Y", () => this.step && this.go(true));
    kb.on("keydown-N", () => this.step && this.go(false));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => kb.removeAllListeners());
  }

  /** oldingi tanlangan personajlar saqlanadi, yetmaganiga bo'shlari */
  private defaultChars(): CharacterId[] {
    const out: CharacterId[] = [];
    for (const id of this.last?.humans ?? []) if (!out.includes(id)) out.push(id);
    for (const c of CHARACTERS) if (!out.includes(c.id)) out.push(c.id);
    return out.slice(0, 4);
  }

  private countCard(n: number, x: number, y: number, chars: CharacterId[]) {
    const c = this.add.container(x, y);
    const col = COLORS[n - 1];
    const shadow = this.add.rectangle(6, 10, 210, 270, 0x000000, 0.35);
    const bg = this.add.rectangle(0, 0, 210, 270, col).setStrokeStyle(6, 0x1a1033).setInteractive({ useHandCursor: true });
    const label = this.add.text(0, -70, `${n}P`, { fontFamily: FONT, fontSize: "72px", fontStyle: "900", color: "#ffffff", stroke: "#1a1033", strokeThickness: 10 }).setOrigin(0.5);
    c.add([shadow, bg, label]);
    // personajlar: nechta odam bo'lsa shuncha
    for (let i = 0; i < n; i++) {
      const id = chars[i];
      const m = RIG_METRICS[id].body;
      const px = (i - (n - 1) / 2) * (n > 2 ? 44 : 58);
      const img = this.add.image(px, 50, `${id}-body`).setOrigin(m.cx / m.w, m.cy / m.h).setScale((n > 2 ? 24 : 30) / m.r);
      c.add(img);
    }
    c.setAngle(n % 2 ? -2 : 2);
    bg.on("pointerover", () => c.setScale(1.06)).on("pointerout", () => c.setScale(1));
    bg.on("pointerup", () => !this.step && this.pick(n));
    c.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 320, delay: n * 70, ease: "Back.out" });
  }

  private pick(n: number) {
    sfx.click();
    this.count = n;
    if (n === 1) return this.go(true);
    this.openStep();
  }

  /** 2-qadam: botlar bilan o'ynaysizmi? */
  private openStep() {
    const s = this.add.container(0, 0).setDepth(50);
    const dim = this.add.rectangle(0, 0, 1280, 720, 0x0b0620, 0.82).setOrigin(0).setInteractive();
    const title = this.add.text(640, 210, "BOTLAR BILAN O'YNAYSIZMI?", { fontFamily: FONT, fontSize: "44px", fontStyle: "900", color: "#ffffff", stroke: "#3d2280", strokeThickness: 10 }).setOrigin(0.5);
    const sub = this.add
      .text(640, 262, `${this.count} kishi${this.count < 4 ? ` + ${4 - this.count} ta bot` : ""}`, { fontFamily: FONT, fontSize: "20px", fontStyle: "800", color: "#d8d4ff" })
      .setOrigin(0.5);
    s.add([dim, title, sub]);
    s.add(this.choice(500, 420, "HA", 0x22cc4d, "Y", true));
    s.add(this.choice(780, 420, "YO'Q", 0xf04452, "N", false));
    this.step = s;
    // "YO'Q" tanlansa ko'rinadigan matn
    const set = (on: boolean) => sub.setText(on ? `${this.count} kishi${this.count < 4 ? ` + ${4 - this.count} ta bot` : ""}` : `Faqat ${this.count} kishi`);
    s.list.forEach((o) => {
      if (o instanceof Phaser.GameObjects.Container) o.on("hover", (v: boolean) => set(v));
    });
  }

  private choice(x: number, y: number, label: string, color: number, key: string, bots: boolean) {
    const c = this.add.container(x, y);
    const bg = this.add.rectangle(0, 0, 220, 150, color).setStrokeStyle(6, 0x1a1033).setInteractive({ useHandCursor: true });
    const t = this.add.text(0, -6, label, { fontFamily: FONT, fontSize: "56px", fontStyle: "900", color: "#ffffff", stroke: "#1a1033", strokeThickness: 9 }).setOrigin(0.5);
    const hint = this.add.text(0, 52, key, { fontFamily: FONT, fontSize: "14px", fontStyle: "900", color: "#1a1033" }).setOrigin(0.5).setAlpha(0.7);
    c.add([bg, t, hint]);
    bg.on("pointerover", () => {
      c.setScale(1.06);
      c.emit("hover", bots);
    });
    bg.on("pointerout", () => c.setScale(1));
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
    const humans = this.defaultChars().slice(0, this.count);
    const difficulty = (this.last?.difficulty ?? "medium") as Difficulty;
    this.scene.start("Menu", { humans, difficulty, bots: this.count === 1 ? true : bots });
  }
}

/** Chap yuqoridagi orqaga tugmasi */
export function backButton(scene: Phaser.Scene, onClick: () => void) {
  const back = scene.add.container(64, 54).setDepth(60);
  const bbg = scene.add.circle(0, 0, 28, 0x1a1033, 0.92).setStrokeStyle(3, 0x9b5cff).setInteractive({ useHandCursor: true });
  const arr = scene.add.graphics();
  arr.lineStyle(5, 0xffffff).beginPath().moveTo(10, 0).lineTo(-8, 0).moveTo(-1, -8).lineTo(-9, 0).lineTo(-1, 8).strokePath();
  back.add([bbg, arr]);
  bbg.on("pointerover", () => back.setScale(1.08)).on("pointerout", () => back.setScale(1)).on("pointerup", onClick);
  return back;
}
