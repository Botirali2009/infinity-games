import * as Phaser from "phaser";
import { CHARACTERS, type CharacterId } from "../config/characters";
import { CONTROLS } from "../config/controls";
import { MINI_GAMES } from "../config/minigames";

const FONT = "system-ui, sans-serif";

/**
 * PHASE 1 poydevori: personaj tanlash (klaviatura orqali haqiqatan ishlaydi) va mini-o'yinlar holati.
 * Hali o'ynaladigan o'yin yo'q, buni ekranda ochiq yozamiz. Bosiladigan, lekin ishlamaydigan tugma yo'q.
 */
export class MenuScene extends Phaser.Scene {
  private picks: Record<"p1" | "p2", number> = { p1: 0, p2: 1 };
  private cards: Phaser.GameObjects.Container[] = [];
  private markers: Record<"p1" | "p2", Phaser.GameObjects.Text | null> = { p1: null, p2: null };

  constructor() {
    super("Menu");
  }

  create() {
    const { width } = this.scale;

    this.add.text(width / 2, 56, "INFINITY PARTY", { fontFamily: FONT, fontSize: "52px", fontStyle: "900", color: "#ffffff" }).setOrigin(0.5);
    this.add.text(width / 2, 100, "PHASE 1 poydevori: o'yinlar hali ishlab chiqilmoqda", { fontFamily: FONT, fontSize: "18px", color: "#ffcc00" }).setOrigin(0.5);

    this.buildCharacterRow();
    this.buildBolt();
    this.buildMiniGameList();
    this.bindKeys();
    this.refresh();
  }

  private buildCharacterRow() {
    const startX = 190;
    const gap = 140;
    CHARACTERS.forEach((c, i) => {
      const card = this.add.container(startX + i * gap, 210);
      const bg = this.add.rectangle(0, 0, 120, 120, 0x141b33).setStrokeStyle(3, 0x2a3459);
      const orb = this.add.circle(0, -8, 34, c.tint).setStrokeStyle(4, 0xffffff);
      const name = this.add.text(0, 44, c.name, { fontFamily: FONT, fontSize: "18px", fontStyle: "800", color: "#ffffff" }).setOrigin(0.5);
      card.add([bg, orb, name]);
      card.setData("bg", bg);
      this.cards.push(card);
    });

    this.markers.p1 = this.add.text(0, 0, "P1", { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: "#ffffff", backgroundColor: "#1769ff", padding: { x: 6, y: 2 } }).setOrigin(0.5);
    this.markers.p2 = this.add.text(0, 0, "P2", { fontFamily: FONT, fontSize: "16px", fontStyle: "900", color: "#ffffff", backgroundColor: "#8b5cf6", padding: { x: 6, y: 2 } }).setOrigin(0.5);

    const keys = (k: string[]) => k.map((s) => s.replace("LEFT", "←").replace("RIGHT", "→")).join("/");
    this.add.text(190 - 60, 300, `P1: ${keys(CONTROLS.p1.left)} ${keys(CONTROLS.p1.right)} — tanlash    P2: ${keys(CONTROLS.p2.left)} ${keys(CONTROLS.p2.right)} — tanlash`, { fontFamily: FONT, fontSize: "15px", color: "#8f9bbf" });
  }

  /** Bolt: hozircha faqat uning qismlari bor. Tana nafas oladi, qo'llar tanaga tegib turadi. */
  private buildBolt() {
    const cx = 1000;
    const cy = 250;
    const s = 0.22;
    this.add.image(cx - 34, cy + 78, "bolt-shoe").setScale(s);
    this.add.image(cx + 34, cy + 78, "bolt-shoe").setScale(s).setFlipX(true);
    const body = this.add.image(cx, cy, "bolt-body").setScale(s);
    const gloveL = this.add.image(cx - 74, cy + 18, "bolt-glove").setScale(s * 0.9).setFlipX(true);
    const gloveR = this.add.image(cx + 74, cy + 18, "bolt-glove").setScale(s * 0.9);
    this.tweens.add({ targets: [body, gloveL, gloveR], y: "-=6", duration: 700, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    this.add.text(cx, cy + 120, "BOLT — master model", { fontFamily: FONT, fontSize: "15px", color: "#8f9bbf" }).setOrigin(0.5);
  }

  private buildMiniGameList() {
    this.add.text(130, 380, "MINI-O'YINLAR", { fontFamily: FONT, fontSize: "20px", fontStyle: "900", color: "#ffffff" });
    MINI_GAMES.forEach((g, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 130 + col * 520;
      const y = 420 + row * 86;
      this.add.rectangle(x, y, 490, 72, 0x141b33).setOrigin(0).setStrokeStyle(2, 0x2a3459);
      this.add.text(x + 16, y + 12, `${g.order}. ${g.title}`, { fontFamily: FONT, fontSize: "18px", fontStyle: "800", color: "#ffffff" });
      this.add.text(x + 16, y + 40, g.view === "side" ? "Yon ko'rinish" : "Tepadan ko'rinish", { fontFamily: FONT, fontSize: "14px", color: "#8f9bbf" });
      const status = g.status === "ready" ? "TAYYOR" : g.status === "in-progress" ? "ISHLANMOQDA" : "REJADA";
      this.add.text(x + 474, y + 36, status, { fontFamily: FONT, fontSize: "13px", fontStyle: "800", color: g.status === "ready" ? "#22cc4d" : "#ffcc00" }).setOrigin(1, 0.5);
    });
  }

  private bindKeys() {
    const kb = this.input.keyboard;
    if (!kb) return;
    const on = (names: string[], fn: () => void) => names.forEach((n) => kb.on(`keydown-${n}`, fn));
    on(CONTROLS.p1.left, () => this.move("p1", -1));
    on(CONTROLS.p1.right, () => this.move("p1", 1));
    on(CONTROLS.p2.left, () => this.move("p2", -1));
    on(CONTROLS.p2.right, () => this.move("p2", 1));
  }

  private move(p: "p1" | "p2", d: number) {
    const n = CHARACTERS.length;
    const other = p === "p1" ? "p2" : "p1";
    let next = (this.picks[p] + d + n) % n;
    if (next === this.picks[other]) next = (next + d + n) % n; // bitta personajni ikki kishi ololmaydi
    this.picks[p] = next;
    this.refresh();
  }

  private refresh() {
    this.cards.forEach((card, i) => {
      const bg = card.getData("bg") as Phaser.GameObjects.Rectangle;
      const color = i === this.picks.p1 ? 0x1769ff : i === this.picks.p2 ? 0x8b5cf6 : 0x2a3459;
      bg.setStrokeStyle(3, color);
    });
    (["p1", "p2"] as const).forEach((p) => {
      const card = this.cards[this.picks[p]];
      this.markers[p]?.setPosition(card.x, card.y - 72);
    });
    this.registry.set("selection", { p1: CHARACTERS[this.picks.p1].id, p2: CHARACTERS[this.picks.p2].id } satisfies Record<"p1" | "p2", CharacterId>);
  }
}
