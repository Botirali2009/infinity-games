import { playVictory } from "../core/cosmetics";
import * as Phaser from "phaser";
import { CHARACTERS } from "../config/characters";
import type { MatchConfig } from "../core/match";
import { addCoins, getCoins } from "../core/coins";
import { buy, dailyOffers, equip, equippedFor, owns, SHOP_DAY_MS, SHOP_ITEMS, shopDay, shopPrice, unequip, type ShopItem, type Slot } from "../core/shop";
import { sfx } from "../core/sfx";
import { gamePlate } from "../ui/gamePlate";
import { FONT } from "../ui/button";
import { ICON_CUP, type Draw } from "../ui/drawicons";
import { coinPill } from "../ui/rewards";
import { backButton } from "./PlayersScene";

const RAIL = { left: 112, right: 1168, y: 563, step: 188 };
const GOLD = 0xffca48;
const PREVIEW_COINS = 100_000;

function previewWallet() {
  if (process.env.NEXT_PUBLIC_PARTY_PREVIEW_VIP !== "1" || !/--\d+--preview\.chatgpt\.site$/.test(location.hostname)) return false;
  try {
    const key = "ip_shop_preview_vip_v1";
    if (!localStorage.getItem(key) && addCoins(Math.max(0, PREVIEW_COINS - getCoins())) >= PREVIEW_COINS) {
      localStorage.setItem(key, "1");
    }
  } catch {
    // Storage errors must not block opening the shop.
  }
  return true;
}

const FRAME = { common: 0x9899ac, rare: 0x60baff, epic: 0xbc83ff, legendary: GOLD };
const TABS: [Slot, Draw][] = [
  ["hat", (g, c) => { g.fillStyle(c).fillRoundedRect(-11, -13, 22, 21, 8).fillRoundedRect(-17, 4, 34, 7, 3); }],
  ["tank", (g, c) => { g.fillStyle(c).fillRoundedRect(-15, -8, 30, 19, 4).fillRoundedRect(-6, -12, 12, 17, 3).fillRect(-2, -18, 4, 11); }],
  ["car", (g, c) => {
    g.fillStyle(c).fillRoundedRect(-16, -3, 32, 12, 4).fillRoundedRect(-10, -10, 20, 12, 4);
    g.fillStyle(0x20354d).fillCircle(-9, 9, 4).fillCircle(9, 9, 4);
  }],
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
  private rail!: Phaser.GameObjects.Container;
  private scroll = 0;
  private maxScroll = 0;
  private drag?: { x: number; start: number; moved: boolean };
  private preview!: Phaser.GameObjects.Container;
  private selection!: Phaser.GameObjects.Container;
  private pill!: Phaser.GameObjects.Container;
  private modal?: Phaser.GameObjects.Container;
  private blocker?: Phaser.GameObjects.Rectangle;
  private last?: MatchConfig;
  private day = 0;
  private clock?: Phaser.GameObjects.Text;
  private effectLoop?: Phaser.Time.TimerEvent;

  constructor() { super("Shop"); }

  init(data?: MatchConfig) {
    this.last = data;
    this.slot = "tank";
    this.selected = SHOP_ITEMS.find((item) => item.id === "tank_arctic")!;
    this.scroll = 0;
    this.drag = undefined;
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
    this.cameras.main.setBackgroundColor(0x101d32);
    const garage = this.add.image(640, 360, "shop-workshop");
    garage.setScale(Math.max(1280 / garage.width, 720 / garage.height));
    const shade = this.add.graphics();
    shade.fillGradientStyle(0x071021, 0x071021, 0x071021, 0x071021, .95, .95, 0, 0).fillRect(0, 0, 1280, 135);
    shade.fillGradientStyle(0x071021, 0x071021, 0x071021, 0x071021, .1, .45, .9, .94).fillRect(0, 385, 1280, 335);
    this.add.text(110, 54, "DO‘KON", { fontFamily: FONT, fontSize: "34px", fontStyle: "900", color: "#f0ffff" }).setOrigin(0, .5);
    const vip = previewWallet();
    this.pill = coinPill(this, 1144, 54);
    if (vip) this.add.text(1220, 86, "VIP", { fontFamily: FONT, fontSize: "15px", fontStyle: "900", color: "#ffe19b" }).setOrigin(1, .5);
    this.grid = this.add.container().setDepth(2);
    this.rail = this.add.container();
    const bounds = this.make.graphics({ x: 0, y: 0 }, false);
    bounds.fillRect(RAIL.left, 465, RAIL.right - RAIL.left, 208);
    const mask = bounds.createGeometryMask();
    this.rail.setMask(mask);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { mask.destroy(); bounds.destroy(); });
    this.preview = this.add.container(456, 264);
    this.selection = this.add.container();
    const back = () => this.modal ? this.closeModal() : this.scene.start("Title", this.last);
    backButton(this, back);
    const keyboard = this.input.keyboard;
    keyboard?.on("keydown-ESC", back);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => keyboard?.off("keydown-ESC", back));
    const onRail = (pointer: Phaser.Input.Pointer) =>
      pointer.x >= RAIL.left && pointer.x <= RAIL.right && pointer.y >= 465 && pointer.y <= 673;
    const down = (pointer: Phaser.Input.Pointer) => {
      if (!this.modal && onRail(pointer)) this.drag = { x: pointer.x, start: this.scroll, moved: false };
    };
    const move = (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown || !this.drag) return;
      const dx = this.drag.x - pointer.x;
      if (Math.abs(dx) > 8) this.drag.moved = true;
      if (this.drag.moved) this.scrollTo(this.drag.start + dx);
    };
    const up = () => { this.drag = undefined; };
    const wheel = (pointer: Phaser.Input.Pointer, _over: unknown, dx: number, dy: number) => {
      if (!this.modal && onRail(pointer)) this.scrollTo(this.scroll + (dx || dy));
    };
    this.input.on("pointerdown", down).on("pointermove", move).on("pointerup", up).on("pointerupoutside", up).on("wheel", wheel);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off("pointerdown", down).off("pointermove", move).off("pointerup", up).off("pointerupoutside", up).off("wheel", wheel);
    });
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
    const face = gamePlate(this, 0, 0, w, h, color);
    const rect = this.add.rectangle(0, 0, w, h).setInteractive({ useHandCursor: true });
    const icon = this.add.graphics();
    draw(icon, GOLD);
    c.add([face, rect, icon]);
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

  private scrollTo(x: number) {
    this.scroll = Phaser.Math.Clamp(x, 0, this.maxScroll);
    this.rail.setX(-this.scroll);
  }

  private arrow(direction: number): Draw {
    return (g, color) => { g.fillStyle(color).fillTriangle(-6 * direction, -10, 8 * direction, 0, -6 * direction, 10); };
  }

  private renderShop() {
    this.grid.removeAll(true);
    this.rail.removeAll(true);
    this.selection.removeAll(true);
    const names = { hat: "Shlyapalar", tank: "Tanklar", car: "Mashinalar", victory: "Effektlar" };
    for (const [i, [slot, draw]] of TABS.entries()) {
      const active = slot === this.slot;
      const tab = this.button(380 + i * 160, 54, 156, 48, active ? 0x287478 : 0x20354d, draw, () => {
        if (this.slot === slot) return;
        this.scroll = 0;
        this.slot = slot;
        this.selected = SHOP_ITEMS.find((item) => item.slot === slot)!;
        this.renderShop();
      });
      tab.getAt<Phaser.GameObjects.Graphics>(2).setX(-53);
      tab.add(this.label(15, 0, names[slot], 17));
      this.grid.add(tab);
    }
    const items = SHOP_ITEMS.filter((entry) => entry.slot === this.slot);
    this.maxScroll = Math.max(0, items.length * RAIL.step - (RAIL.right - RAIL.left));
    items.forEach((entry, i) => this.rail.add(this.card(entry, RAIL.left + (i + .5) * RAIL.step, RAIL.y)));
    this.scrollTo(this.scroll);
    if (this.maxScroll) {
      for (const direction of [-1, 1]) {
        this.grid.add(this.button(direction < 0 ? 69 : 1211, RAIL.y, 48, 61, 0x20354d, this.arrow(direction), () => {
          this.scrollTo(this.scroll + direction * RAIL.step);
        }));
      }
    }
    this.grid.add(this.label(779, 388, "Kun taklifi", 16, "#f7d989"));
    this.clock = this.label(1148, 388, "", 16, "#f7d989");
    this.grid.add(this.clock);
    this.updateClock();
    dailyOffers(this.day).forEach((entry, i) => {
      const chip = this.button(798 + i * 136, 416, 126, 32, this.selected === entry ? 0x287478 : 0x243b4d, () => {}, () => {
        this.slot = entry.slot;
        this.selected = entry;
        const index = SHOP_ITEMS.filter((item) => item.slot === entry.slot).indexOf(entry);
        this.scroll = index * RAIL.step;
        this.renderShop();
      });
      chip.add(this.label(0, 0, `${entry.name} · −25%`, 13, "#a4e6bb"));
      this.grid.add(chip);
    });
    this.renderPreview();
  }

  private updateClock() {
    const left = Math.max(0, Math.ceil(((this.day + 1) * SHOP_DAY_MS - Date.now()) / 1000));
    this.clock?.setText([Math.floor(left / 3600), Math.floor(left % 3600 / 60), left % 60]
      .map((number) => String(number).padStart(2, "0")).join(":"));
  }

  private card(entry: ShopItem, x: number, y: number) {
    const c = this.add.container(x, y);
    const h = 181;
    const equipped = equippedFor(this.character.id)[entry.slot] === entry.id;
    const selected = this.selected === entry;
    const rim = equipped ? 0x62deb1 : FRAME[entry.rarity];
    const face = gamePlate(this, 0, 0, 174, h, selected ? 0x375a79 : 0x1b2a42, selected ? 0xffd177 : 0x3a4d6a);
    const edge = this.add.graphics();
    edge.fillStyle(rim).fillRoundedRect(-29, -h / 2, 58, 4, 2);
    const bg = this.add.rectangle(0, 0, 174, h).setInteractive({ useHandCursor: true });
    c.add([face, edge, bg, this.art(entry, 0, -25, 126),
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
      const shine = this.tweens.add({ targets: edge, alpha: .55, yoyo: true, repeat: -1, duration: 1200 });
      bg.once("destroy", () => shine.remove());
    }
    bg.on("pointerup", (pointer: Phaser.Input.Pointer) => {
      if (this.drag?.moved || pointer.x < RAIL.left || pointer.x > RAIL.right || this.modal) return;
      sfx.click();
      this.selected = entry;
      this.slot = entry.slot;
      this.renderShop();
    });
    return c;
  }

  private renderPreview() {
    this.effectLoop?.remove();
    this.effectLoop = undefined;
    this.preview.removeAll(true);
    this.tweens.killTweensOf(this.preview);
    this.preview.setY(264);
    const entry = this.selected;
    if (entry.slot === "tank" || entry.slot === "car") {
      const image = this.art(entry, 0, 24, 320);
      const y = entry.slot === "tank" ? 175 : 155;
      this.preview.add([this.add.ellipse(0, y, 265, 35, 0x030813, .55), image]);
    }
    else {
      const body = this.add.image(0, 0, `${this.character.id}-body`).setDisplaySize(204, 204);
      this.preview.add(body);
      if (entry.slot === "hat") this.preview.add(this.art(entry, 172, 12, 125));
      else {
        const effectStage = this.add.container();
        this.preview.add(effectStage);
        const play = () => playVictory(this, effectStage, entry.id, 109);
        play();
        this.effectLoop = this.time.addEvent({ delay: 2000, loop: true, callback: play });
      }
      this.tweens.add({ targets: this.preview, y: 257, duration: 1050, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    }
    for (const step of [-1, 1]) {
      const arrow: Draw = (g, c) => { g.fillStyle(c).fillTriangle(-6 * step, -9, 8 * step, 0, -6 * step, 9); };
      this.selection.add(this.button(997 + step * 125, 183, 44, 42, 0x20354d, arrow, () => {
        this.characterIndex = (this.characterIndex + step + CHARACTERS.length) % CHARACTERS.length;
        this.renderShop();
      }));
    }
    const equipped = equippedFor(this.character.id)[entry.slot] === entry.id;
    const owned = owns(entry.id);
    const price = shopPrice(entry, this.day);
    this.selection.add(this.label(997, 183, this.character.name, 22, this.character.color));
    const draw = owned ? equipped ? cross : check : ICON_SHOP;
    this.selection.add(this.label(997, 250, entry.name, 34));
    const action = this.button(997, 332, 270, 64, 0x26659d, draw, () => {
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
    action.getAt<Phaser.GameObjects.Graphics>(2).setX(-84);
    action.add(this.label(19, 0, equipped ? "Yechish" : owned ? "Kiyish" : `Sotib olish · ${price}`, 19));
    this.selection.add(action);
  }

  private reject(action: Phaser.GameObjects.Container) {
    sfx.error();
    this.tweens.killTweensOf(action);
    action.setX(997);
    this.tweens.add({ targets: action, x: 1005, duration: 65, repeat: 2, yoyo: true });
    const warning = this.pill.getByName<Phaser.GameObjects.Graphics>("warning");
    warning.setVisible(true);
    this.time.delayedCall(420, () => warning.setVisible(false));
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
      gamePlate(this, 0, 0, 344, 312, 0x213452, FRAME[entry.rarity]),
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
    const x = Phaser.Math.Clamp(RAIL.left + (index + .5) * RAIL.step - this.scroll, RAIL.left + 87, RAIL.right - 87);
    const y = RAIL.y;
    const shine = this.add.rectangle(x, y, 174, 159, GOLD, .65).setDepth(70);
    this.tweens.add({ targets: shine, alpha: 0, duration: 650, onComplete: () => shine.destroy() });
    for (let i = 0; i < 7; i++) {
      const coin = this.add.image(1100, 54, "a-coin").setDisplaySize(24, 24).setDepth(71);
      this.tweens.add({ targets: coin, x: x + (i - 3) * 9, y, alpha: .2, duration: 580, delay: i * 42, ease: "Cubic.easeOut", onComplete: () => coin.destroy() });
    }
  }
}
