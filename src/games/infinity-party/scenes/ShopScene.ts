import * as Phaser from "phaser";
import { CHARACTERS } from "../config/characters";
import { addCoins, getCoins } from "../core/coins";
import { playVictory } from "../core/cosmetics";
import type { MatchConfig } from "../core/match";
import { buy, equip, equippedFor, owns, SHOP_DAY_MS, SHOP_ITEMS, shopDay, shopPrice, unequip, type ShopItem, type Slot } from "../core/shop";
import { sfx } from "../core/sfx";
import { localChar } from "../core/stats";
import { FONT } from "../ui/button";
import type { Draw } from "../ui/drawicons";
import { control, ctaButton, glassPanel, ghostButton, iconButton, modal, pillTabs, sceneBackdrop } from "../ui/kit";
import { topNav } from "../ui/topNav";

const PER_PAGE = 6;
const HAT_ORDER: readonly string[] = [
  "hat_cap", "hat_headphones", "hat_viking", "hat_wizard",
  "hat_astronaut", "hat_crown", "hat_beanie", "hat_cowboy",
];
const FRAME = { common: 0x9aa4b8, rare: 0x4f8bff, epic: 0xb06bff, legendary: 0xffc21a };
const RARITY = { common: "ODDIY", rare: "NODIR", epic: "EPIK", legendary: "AFSONAVIY" };
const CATEGORIES = [
  ["hat", "Shapkalar", "SHAPKA"],
  ["tank", "Tanklar", "TANK"],
  ["car", "Mashinalar", "MASHINA"],
  ["victory", "Effektlar", "G‘ALABA EFFEKTI"],
] as const;
const arrow = (dir: number): Draw => (g, color) => {
  g.lineStyle(2.5, color).beginPath().moveTo(-dir * 3, -6).lineTo(dir * 3, 0).lineTo(-dir * 3, 6).strokePath();
};

// Preview wallet is limited to authenticated preview hostnames.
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

export class ShopScene extends Phaser.Scene {
  private slot: Slot = "hat";
  private selected: ShopItem = SHOP_ITEMS[0];
  private characterIndex = 0;
  private page = 0;
  private day = 0;
  private last?: MatchConfig;
  private contents!: Phaser.GameObjects.Container;
  private dialog?: Phaser.GameObjects.Container;
  private clock?: Phaser.GameObjects.Text;
  private animation?: Phaser.Time.TimerEvent;
  private swipe?: number;

  constructor() { super("Shop"); }

  init(data?: MatchConfig) {
    this.last = data;
    this.slot = "hat";
    this.selected = SHOP_ITEMS[0];
    this.characterIndex = CHARACTERS.findIndex((c) => c.id === localChar());
    this.day = shopDay();
    this.page = 0;
    this.swipe = undefined;
    this.dialog = undefined;
    this.animation = undefined;
  }

  create() {
    const canvas = this.game.canvas;
    canvas.dataset.partyShop = "";
    canvas.dataset.partyMenu = "";
    if (window.matchMedia("(orientation: landscape) and (pointer: coarse)").matches && !document.fullscreenElement) {
      canvas.scrollIntoView({ block: "end" });
    }
    sceneBackdrop(this, "blur");
    const toTitle = () => this.scene.start("Title", this.last);
    const vip = previewWallet();
    topNav(this, "shop", {
      home: toTitle,
      games: () => this.scene.start("Menu", this.last),
      tour: () => this.scene.start("Players", { tour: true }),
      shop: () => {},
      profile: () => this.scene.start("Stats", { ...this.last, tab: "PROFIL" }),
    }, () => false);
    if (vip) this.label(1009, 66, "VIP", 10, "#ffe19b");
    this.contents = this.add.container();
    this.renderShop();

    const overlayOpen = () => this.children.list.some((child) => "depth" in child && Number(child.depth) >= 499);
    const escape = () => {
      if (this.dialog) this.dialog.destroy();
      else if (!overlayOpen()) toTitle();
    };
    const wheel = (p: Phaser.Input.Pointer, _over: unknown, dx: number, dy: number) => {
      if (!this.dialog && !overlayOpen() && p.x >= 393 && p.y >= 145 && (dx || dy)) this.goPage(Math.sign(dx || dy));
    };
    const down = (p: Phaser.Input.Pointer) => {
      this.swipe = !this.dialog && !overlayOpen() && p.x >= 393 && p.y >= 145 ? p.x : undefined;
    };
    const up = (p: Phaser.Input.Pointer) => {
      if (this.swipe !== undefined && Math.abs(p.x - this.swipe) > 45) this.goPage(Math.sign(this.swipe - p.x));
      this.swipe = undefined;
    };
    this.input.on("wheel", wheel).on("pointerdown", down).on("pointerup", up).on("pointerupoutside", up);
    const kb = this.input.keyboard;
    kb?.on("keydown-ESC", escape);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off("wheel", wheel).off("pointerdown", down).off("pointerup", up).off("pointerupoutside", up);
      kb?.off("keydown-ESC", escape);
      delete canvas.dataset.partyShop;
      delete canvas.dataset.partyMenu;
    });
    this.time.addEvent({ delay: 1000, loop: true, callback: () => {
      if (this.day !== shopDay()) {
        this.day = shopDay();
        this.dialog?.destroy();
        this.renderShop();
      }
      this.updateClock();
    } });
  }

  private label(x: number, y: number, text: string, fontSize: number, color = "#ffffff", fontStyle = "700") {
    return this.add.text(x, y, text, { fontFamily: FONT, fontSize, fontStyle, color }).setOrigin(.5);
  }

  private art(entry: ShopItem, x: number, y: number, size: number) {
    const preview = `shop-preview-${entry.id}`;
    const image = this.add.image(x, y, this.textures.exists(preview) ? preview : entry.texture);
    return image.setScale(size / Math.max(image.width, image.height));
  }

  private get character() { return CHARACTERS[this.characterIndex]; }
  private get items() {
    const items = SHOP_ITEMS.filter((item) => item.slot === this.slot);
    return this.slot === "hat" ? items.sort((a, b) => HAT_ORDER.indexOf(a.id) - HAT_ORDER.indexOf(b.id)) : items;
  }

  private goPage(direction: number) {
    const next = Phaser.Math.Clamp(this.page + direction, 0, Math.ceil(this.items.length / PER_PAGE) - 1);
    if (next !== this.page) {
      this.page = next;
      this.renderShop();
    }
  }

  private renderShop() {
    this.animation?.remove();
    this.animation = undefined;
    this.contents.removeAll(true);
    this.contents.add(pillTabs(this, 625, 106, CATEGORIES.map(([, name]) => name), CATEGORIES.findIndex(([slot]) => slot === this.slot), (i) => {
      const [slot] = CATEGORIES[i];
      if (slot === this.slot) return;
      this.slot = slot;
      this.page = 0;
      this.selected = this.items[0];
      this.renderShop();
    }, 108));
    const clock = this.add.graphics({ x: 1011, y: 107 });
    clock.lineStyle(1.7, 0xbcbdd4).strokeCircle(0, 0, 6).beginPath().moveTo(0, -3).lineTo(0, 0).lineTo(3, 1).strokePath();
    this.clock = this.label(1260, 106, "", 12, "#bcbdd4").setOrigin(1, .5);
    this.contents.add([clock, this.clock]);
    this.updateClock();

    const items = this.items;
    const pages = Math.ceil(items.length / PER_PAGE);
    items.slice(this.page * PER_PAGE, (this.page + 1) * PER_PAGE).forEach((entry, i) => {
      const x = 532 + i % 3 * 294;
      const y = 276 + Math.floor(i / 3) * 277;
      this.contents.add(this.card(entry, x, y, pages > 1 ? 246 : 268));
    });
    if (pages > 1) {
      this.contents.add([
        iconButton(this, 756, 688, arrow(-1), () => this.goPage(-1)).setScale(.57).setAlpha(this.page > 0 ? 1 : .38),
        this.label(826, 688, `${this.page + 1} / ${pages}`, 13, "#bcbdd4"),
        iconButton(this, 896, 688, arrow(1), () => this.goPage(1)).setScale(.57).setAlpha(this.page + 1 < pages ? 1 : .38),
      ]);
    }
    this.renderPreview();
  }

  private updateClock() {
    const left = Math.max(0, Math.ceil(((this.day + 1) * SHOP_DAY_MS - Date.now()) / 1000));
    const time = [Math.floor(left / 3600), Math.floor(left % 3600 / 60), left % 60]
      .map((n) => String(n).padStart(2, "0")).join(":");
    this.clock?.setText(`Kun taklifi yangilanadi: ${time}`);
  }

  private card(entry: ShopItem, x: number, y: number, h: number) {
    const color = FRAME[entry.rarity];
    const equipped = equippedFor(this.character.id)[entry.slot] === entry.id;
    const owned = owns(entry.id);
    const price = shopPrice(entry, this.day);
    const discounted = price < entry.price;
    const face = this.add.graphics();
    face.fillStyle(color, .085).fillRoundedRect(-139, -h / 2, 278, h, 24);
    face.fillStyle(color, .21).fillCircle(121, -h / 2 + 18, 9);
    face.fillStyle(color).fillCircle(121, -h / 2 + 18, 4);
    if (this.selected === entry) {
      face.lineStyle(8, color, .14).strokeRoundedRect(-139, -h / 2, 278, h, 24);
      face.lineStyle(2, color).strokeRoundedRect(-139, -h / 2, 278, h, 24);
    }
    const art = this.art(entry, 0, -30, entry.slot === "hat" ? 139 : 160);
    const children: Phaser.GameObjects.GameObject[] = [
      glassPanel(this, 0, 0, 278, h), face, art, this.label(0, 49, entry.name, 18),
    ];
    if (discounted) {
      face.fillStyle(0xff4d5e).fillRoundedRect(-124, -h / 2 + 14, 46, 21, 11);
      children.push(this.label(-101, -h / 2 + 24, "−25%", 11));
    }
    if (owned) children.push(this.label(0, 77, equipped ? "Kiyilgan" : "Olingan", 15, "#77e6a1"));
    else {
      children.push(
        this.add.image(discounted ? -30 : -20, 77, "a-coin").setDisplaySize(19, 19),
        this.label(discounted ? 27 : 9, 77, String(price), 15, "#ffdc62"),
      );
      if (discounted) {
        const old = this.label(-7, 77, String(entry.price), 11, "#c5bca5");
        children.push(old, this.add.rectangle(old.x, old.y, old.width, 1, 0xc5bca5));
      }
    }
    const card = control(this, x, y, 278, h, () => {
      if (this.dialog || this.selected === entry || this.swipe !== undefined && Math.abs(this.input.activePointer.x - this.swipe) > 45) return;
      sfx.click();
      this.selected = entry;
      this.renderShop();
    }, children);
    card.setName(entry.id);
    return card;
  }

  private renderPreview() {
    const entry = this.selected;
    const color = FRAME[entry.rarity];
    const person = this.character;
    const key = `shop-plate-${person.id}`;
    if (!this.textures.exists(key)) {
      const asset = this.textures.createCanvas(key, 355, 615)!;
      const ctx = asset.context;
      const gradient = ctx.createLinearGradient(70, 0, 265, 615);
      gradient.addColorStop(0, person.color);
      gradient.addColorStop(1, "#17224f");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.roundRect(.5, .5, 354, 614, 27);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.18)";
      ctx.stroke();
      asset.refresh();
    }
    const preview = this.add.container(197, 344);
    this.contents.add([
      this.add.image(20, 83, key).setOrigin(0),
      this.add.graphics().fillStyle(0x0d173b, .65).fillRoundedRect(39, 101, 104, 26, 13),
      this.label(91, 114, RARITY[entry.rarity], 11, Phaser.Display.Color.IntegerToColor(color).rgba).setLetterSpacing(1.1),
      this.add.ellipse(197, 464, 223, 32, 0x0e1c43, .33),
      preview,
    ]);

    if (entry.slot === "tank" || entry.slot === "car") {
      preview.add(this.art(entry, 0, -5, 296));
    } else {
      const portrait = this.add.image(0, 15, `lobby-${person.id}`);
      portrait.setScale(252 / Math.max(portrait.width, portrait.height));
      preview.add(portrait);
      if (entry.slot === "hat") {
        preview.add(this.art(entry, person.id === "mint" ? -6 : 0, -112, 159));
      } else {
        const effects = this.add.container();
        preview.add(effects);
        const play = () => playVictory(this, effects, entry.id, 105);
        play();
        this.animation = this.time.addEvent({ delay: 2200, loop: true, callback: play });
      }
      const floating = this.tweens.add({ targets: preview, y: 337, yoyo: true, repeat: -1, duration: 1300, ease: "Sine.InOut" });
      preview.once("destroy", () => floating.remove());
    }

    for (const dir of [-1, 1]) {
      this.contents.add(iconButton(this, 197 + dir * 130, 495, arrow(dir), () => {
        this.characterIndex = Phaser.Math.Wrap(this.characterIndex + dir, 0, CHARACTERS.length);
        this.renderShop();
      }).setScale(.7));
    }
    this.contents.add(this.label(197, 495, person.name, 13).setLetterSpacing(1.4));
    this.contents.add(glassPanel(this, 197, 605, 318, 146, 21));
    this.contents.add(this.label(54, 555, CATEGORIES.find(([slot]) => slot === this.slot)![2], 12, "#bcbdd4").setOrigin(0, .5).setLetterSpacing(1.5));
    this.contents.add(this.label(54, 581, entry.name, 29, "#ffffff", "italic 900").setOrigin(0, .5));

    const owned = owns(entry.id);
    const equipped = equippedFor(person.id)[entry.slot] === entry.id;
    const price = shopPrice(entry, this.day);
    const action = ctaButton(this, 197, 636, 286, 59, equipped ? "Yechish" : owned ? "Kiyish" : String(price), () => {
      if (!owned) {
        if (getCoins() < price) this.reject(action);
        else this.confirm(entry, price, action);
      } else if (equipped ? unequip(person.id, entry.slot) : equip(person.id, entry.id)) {
        sfx.equip();
        this.renderShop();
      }
    });
    if (!owned) {
      const caption = action.getAt<Phaser.GameObjects.Text>(1).setX(15);
      action.add(this.add.image(-caption.width / 2 - 8, 0, "a-coin").setDisplaySize(26, 26));
    }
    this.contents.add(action.setName("shop-action"));
  }

  private reject(action: Phaser.GameObjects.Container) {
    sfx.error();
    this.tweens.killTweensOf(action);
    action.setPosition(197, 636);
    const warning = this.add.graphics().setDepth(70);
    warning.lineStyle(2, 0xff4d5e).strokeRoundedRect(881, 17, 152, 46, 23);
    this.tweens.add({ targets: warning, alpha: 0, duration: 420, onComplete: () => warning.destroy() });
    this.tweens.add({ targets: action, x: 206, duration: 65, repeat: 2, yoyo: true });
  }

  private confirm(entry: ShopItem, price: number, action: Phaser.GameObjects.Container) {
    if (this.dialog) return;
    const close = () => this.dialog?.destroy();
    const dialog = modal(this, 396, 330, entry.name, close);
    this.dialog = dialog;
    dialog.once("destroy", () => { this.dialog = undefined; });
    dialog.add([
      this.art(entry, 0, -20, 148),
      this.add.image(-26, 62, "a-coin").setDisplaySize(24, 24),
      this.label(14, 62, String(price), 24, "#ffdc62"),
      ghostButton(this, -91, 118, 157, 48, "Bekor", close),
      ctaButton(this, 91, 118, 157, 48, "Sotib olish", () => {
        close();
        if (!buy(entry.id, this.character.id, price)) {
          this.reject(action);
          return;
        }
        sfx.power();
        sfx.coin();
        this.renderShop();
      }, { fontSize: 17 }),
    ]);
  }
}
