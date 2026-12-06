import { playVictory } from "../core/cosmetics";
import * as Phaser from "phaser";
import { CHARACTERS } from "../config/characters";
import type { MatchConfig } from "../core/match";
import { getCoins } from "../core/coins";
import { buy, dailyOffers, equip, equippedFor, owns, SHOP_DAY_MS, SHOP_ITEMS, shopDay, shopPrice, unequip, type ShopItem, type Slot } from "../core/shop";
import { sfx } from "../core/sfx";
import { FONT } from "../ui/button";
import { ICON_CUP, type Draw } from "../ui/drawicons";
import { coinPill } from "../ui/rewards";
import { backButton } from "./PlayersScene";

const GOLD = 0xffca48;
const FRAME = { common: 0x9899ac, rare: 0x60baff, epic: 0xbc83ff, legendary: GOLD };
const TABS: [Slot, Draw][] = [
  ["hat", (g, c) => { g.fillStyle(c).fillRoundedRect(-11, -13, 22, 21, 8).fillRoundedRect(-17, 4, 34, 7, 3); }],
  ["tank", (g, c) => { g.fillStyle(c).fillRoundedRect(-15, -8, 30, 19, 4).fillRoundedRect(-6, -12, 12, 17, 3).fillRect(-2, -18, 4, 11); }],
  ["victory", ICON_CUP],
];

export const ICON_SHOP: Draw = (g, c) => {
  g.lineStyle(3, c).strokeRoundedRect(-13, -7, 26, 21, 4);
  g.beginPath().moveTo(-6, -7).lineTo(-6, -11).lineTo(-3, -15).lineTo(3, -15).lineTo(6, -11).lineTo(6, -7).strokePath();
};
const check: Draw = (g, c) => { g.lineStyle(4, c).beginPath().moveTo(-10, 0).lineTo(-3, 7).lineTo(11, -8).strokePath(); };
const cross: Draw = (g, c) => { g.lineStyle(4, c).beginPath().moveTo(-8, -8).lineTo(8, 8).moveTo(8, -8).lineTo(-8, 8).strokePath(); };

export class ShopScene extends Phaser.Scene {
  private slot: Slot = "hat";
  private selected!: ShopItem;
  private characterIndex = 0;
  private grid!: Phaser.GameObjects.Container;
  private preview!: Phaser.GameObjects.Container;
  private selection!: Phaser.GameObjects.Container;
  private pill!: Phaser.GameObjects.Container;
  private modal?: Phaser.GameObjects.Container;
  private blocker?: Phaser.GameObjects.Rectangle;
  private last?: MatchConfig;
  private day = 0;
  private clock?: Phaser.GameObjects.Text;

  constructor() { super("Shop"); }

  init(data?: MatchConfig) {
    this.last = data;
    this.slot = "hat";
    this.selected = SHOP_ITEMS[0];
    this.characterIndex = 0;
    this.modal = undefined;
    this.blocker = undefined;
  }

  create() {
    const canvas = this.game.canvas;
    canvas.dataset.partyShop = "";
    if (window.matchMedia("(orientation: landscape) and (pointer: coarse)").matches && !document.fullscreenElement) {
      canvas.scrollIntoView({ block: "end" });
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      delete canvas.dataset.partyShop;
    });
    this.cameras.main.setBackgroundColor(0x13102a);
    this.add.rectangle(216, 408, 358, 535, 0x201940).setStrokeStyle(2, 0x524380);
    this.add.ellipse(216, 482, 294, 78, 0x423471).setStrokeStyle(2, 0x6d58a3);
    this.add.text(109, 54, "DO‘KON", { fontFamily: FONT, fontSize: "34px", fontStyle: "900", color: "#fff1cb" }).setOrigin(0, .5);
    this.pill = coinPill(this, 1144, 54);
    this.grid = this.add.container();
    this.preview = this.add.container(216, 375);
    this.selection = this.add.container();
    const back = () => this.modal ? this.closeModal() : this.scene.start("Title", this.last);
    backButton(this, back);
    const keyboard = this.input.keyboard;
    keyboard?.on("keydown-ESC", back);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => keyboard?.off("keydown-ESC", back));
    this.day = shopDay();
    this.renderShop();
    this.time.addEvent({ delay: 1000, loop: true, callback: () => {
      if (this.day !== shopDay()) {
        this.day = shopDay();
        this.closeModal();
        this.renderShop();
      }
      this.updateClock();
    } });
  }

  private label(x: number, y: number, value: string, size: number, color = "#fff5e0") {
    return this.add.text(x, y, value, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: "800", color }).setOrigin(.5);
  }

  private button(x: number, y: number, w: number, h: number, color: number, draw: Draw, run: () => void) {
    const c = this.add.container(x, y);
    const rect = this.add.rectangle(0, 0, w, h, color).setStrokeStyle(2, 0x7f6ab0).setInteractive({ useHandCursor: true });
    const icon = this.add.graphics();
    draw(icon, GOLD);
    c.add([rect, icon]);
    rect.on("pointerover", () => c.setScale(1.04)).on("pointerout", () => c.setScale(1));
    rect.on("pointerup", () => { sfx.click(); run(); });
    return c;
  }

  private art(entry: ShopItem, x: number, y: number, size: number) {
    if (this.textures.exists(entry.texture)) return this.add.image(x, y, entry.texture).setDisplaySize(size, size);
    const icon = this.add.graphics({ x, y });
    TABS.find(([slot]) => slot === entry.slot)?.[1](icon, FRAME[entry.rarity]);
    return icon.setScale(size / 50);
  }

  private get character() { return CHARACTERS[this.characterIndex]; }

  private renderShop() {
    this.grid.removeAll(true);
    this.selection.removeAll(true);
    for (const [i, [slot, draw]] of TABS.entries()) {
      this.grid.add(this.button(655 + i * 79, 54, 62, 48, slot === this.slot ? 0x5d448c : 0x2d2350, draw, () => {
        this.slot = slot;
        this.selected = SHOP_ITEMS.find((entry) => entry.slot === slot)!;
        this.renderShop();
      }));
    }
    this.grid.add(this.label(498, 118, "Kun taklifi", 20, "#ffdc87"));
    const clock = this.add.graphics({ x: 1120, y: 118 });
    clock.lineStyle(2, GOLD).strokeCircle(0, 0, 8).beginPath().moveTo(0, -5).lineTo(0, 0).lineTo(4, 3).strokePath();
    this.clock = this.label(1180, 118, "", 18, "#ffdc87");
    this.grid.add([clock, this.clock]);
    this.updateClock();
    dailyOffers(this.day).forEach((entry, i) => this.grid.add(this.card(entry, 553 + i * 274, 211, true)));
    const items = SHOP_ITEMS.filter((entry) => entry.slot === this.slot);
    items.forEach((entry, i) => this.grid.add(this.card(entry, 521 + i % 4 * 197, 388 + Math.floor(i / 4) * 185)));
    this.renderPreview();
  }

  private updateClock() {
    const left = Math.max(0, Math.ceil(((this.day + 1) * SHOP_DAY_MS - Date.now()) / 1000));
    this.clock?.setText([Math.floor(left / 3600), Math.floor(left % 3600 / 60), left % 60]
      .map((number) => String(number).padStart(2, "0")).join(":"));
  }

  private card(entry: ShopItem, x: number, y: number, compact = false) {
    const c = this.add.container(x, y);
    const h = compact ? 122 : 159;
    const equipped = equippedFor(this.character.id)[entry.slot] === entry.id;
    const selected = this.selected === entry;
    const bg = this.add.rectangle(0, 0, 174, h, selected ? 0x423466 : 0x251d44)
      .setStrokeStyle(equipped || selected ? 4 : 2, equipped ? 0x63e6b9 : FRAME[entry.rarity])
      .setInteractive({ useHandCursor: true });
    c.add([bg, this.art(entry, 0, compact ? -20 : -22, compact ? 74 : 104),
      this.label(0, h / 2 - 40, entry.name, 19)]);
    if (owns(entry.id)) {
      const icon = this.add.graphics({ y: h / 2 - 18 });
      check(icon, 0x63e6b9);
      c.add(icon.setScale(.7));
    } else {
      const price = shopPrice(entry, this.day);
      const discounted = price < entry.price;
      c.add([this.add.image(discounted ? -55 : -30, h / 2 - 17, "a-coin").setDisplaySize(19, 19),
        this.label(discounted ? -23 : 9, h / 2 - 17, String(price), 17, "#ffca48")]);
      if (discounted) {
        const old = this.label(36, h / 2 - 17, String(entry.price), 15, "#c2aedf");
        c.add([old, this.add.rectangle(old.x, old.y, old.width + 3, 2, 0xc2aedf)]);
      }
    }
    if (entry.rarity === "legendary") {
      const shine = this.tweens.add({ targets: bg, alpha: .72, yoyo: true, repeat: -1, duration: 1200 });
      bg.once("destroy", () => shine.remove());
    }
    bg.on("pointerup", () => {
      sfx.click();
      this.selected = entry;
      this.slot = entry.slot;
      this.renderShop();
    });
    return c;
  }

  private renderPreview() {
    this.preview.removeAll(true);
    this.tweens.killTweensOf(this.preview);
    this.preview.setY(375);
    const entry = this.selected;
    if (entry.slot === "tank") this.preview.add(this.art(entry, 0, -38, 238));
    else {
      const body = this.add.image(0, 0, `${this.character.id}-body`).setDisplaySize(204, 204);
      this.preview.add(body);
      if (entry.slot === "hat") this.preview.add(this.art(entry, 0, -120, 184));
      else playVictory(this, this.preview, entry.id, 109);
      this.tweens.add({ targets: this.preview, y: 368, duration: 1050, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    }
    for (const step of [-1, 1]) {
      const arrow: Draw = (g, c) => { g.fillStyle(c).fillTriangle(-6 * step, -9, 8 * step, 0, -6 * step, 9); };
      this.selection.add(this.button(216 + step * 112, 527, 44, 42, 0x312450, arrow, () => {
        this.characterIndex = (this.characterIndex + step + CHARACTERS.length) % CHARACTERS.length;
        this.renderShop();
      }));
    }
    const equipped = equippedFor(this.character.id)[entry.slot] === entry.id;
    const owned = owns(entry.id);
    const price = shopPrice(entry, this.day);
    this.selection.add(this.label(216, 527, this.character.name, 22, this.character.color));
    const draw = owned ? equipped ? cross : check : ICON_SHOP;
    const action = this.button(216, 605, 248, 59, 0x4b356b, draw, () => {
      if (!owned) {
        if (getCoins() < price) this.reject(action);
        else this.confirm(entry, price, action);
        return;
      }
      if (equipped ? unequip(this.character.id, entry.slot) : equip(this.character.id, entry.id)) {
        sfx.equip();
        this.renderShop();
      }
    });
    action.getAt<Phaser.GameObjects.Graphics>(1).setX(-84);
    action.add(this.label(19, 0, equipped ? "Yechish" : owned ? "Kiyish" : `Sotib olish · ${price}`, 19));
    this.selection.add(action);
  }

  private reject(action: Phaser.GameObjects.Container) {
    sfx.error();
    this.tweens.killTweensOf(action);
    action.setX(216);
    this.tweens.add({ targets: action, x: 224, duration: 65, repeat: 2, yoyo: true });
    const pill = this.pill.getAt<Phaser.GameObjects.Rectangle>(0);
    pill.setStrokeStyle(3, 0xff5478);
    this.time.delayedCall(420, () => pill.setStrokeStyle(3, GOLD));
  }

  private closeModal() {
    this.modal?.destroy();
    this.blocker?.destroy();
    this.modal = undefined;
    this.blocker = undefined;
  }

  private confirm(entry: ShopItem, price: number, action: Phaser.GameObjects.Container) {
    if (this.modal) return;
    this.blocker = this.add.rectangle(640, 360, 1280, 720, 0x090516, .8).setDepth(100).setInteractive();
    const modal = this.add.container(640, 360).setDepth(101);
    this.modal = modal;
    modal.add([
      this.add.rectangle(0, 0, 344, 312, 0x271b48).setStrokeStyle(3, FRAME[entry.rarity]),
      this.art(entry, 0, -63, 151),
      this.label(0, 14, entry.name, 25),
      this.add.image(-39, 54, "a-coin").setDisplaySize(23, 23),
      this.label(13, 54, String(price), 24, "#ffca48"),
      this.button(-64, 111, 82, 54, 0x4a2749, cross, () => this.closeModal()),
      this.button(64, 111, 82, 54, 0x285649, check, () => {
        if (!buy(entry.id, this.character.id, price)) {
          this.closeModal();
          this.reject(action);
          return;
        }
        this.closeModal();
        this.renderShop();
        sfx.power();
        sfx.coin();
        this.purchaseBurst(entry);
      }),
    ]);
  }

  private purchaseBurst(entry: ShopItem) {
    const index = SHOP_ITEMS.filter((item) => item.slot === entry.slot).indexOf(entry);
    const x = 521 + index % 4 * 197;
    const y = 388 + Math.floor(index / 4) * 185;
    const shine = this.add.rectangle(x, y, 174, 159, GOLD, .65).setDepth(70);
    this.tweens.add({ targets: shine, alpha: 0, duration: 650, onComplete: () => shine.destroy() });
    for (let i = 0; i < 7; i++) {
      const coin = this.add.image(1100, 54, "a-coin").setDisplaySize(24, 24).setDepth(71);
      this.tweens.add({ targets: coin, x: x + (i - 3) * 9, y, alpha: .2, duration: 580, delay: i * 42, ease: "Cubic.easeOut", onComplete: () => coin.destroy() });
    }
  }
}
