import type * as Phaser from "phaser";
import { localChar } from "../core/stats";
import { FONT } from "./button";
import { coinPill, control, glassPanel, iconButton } from "./kit";
import { dailyState, openDaily, openWheel, wheelReadyIn } from "./rewards";
import { openSettings } from "./settings";

type Tab = "home" | "games" | "tour" | "shop";
type Navigation = Record<Tab | "profile", () => void>;
const tabs: ReadonlyArray<[Tab, string]> = [
  ["home", "Asosiy"], ["games", "O‘yinlar"], ["tour", "Turnir"], ["shop", "Do‘kon"],
];

export function topNav(scene: Phaser.Scene, active: Tab | null, actions: Navigation, canOpen: () => boolean) {
  const nav = scene.add.container(0, 0).setName("TOP_NAV");
  nav.add(glassPanel(scene, 449, 40, 368, 46, 23));
  const tabButtons = tabs.map(([id, label], index) => {
    const selected = id === active;
    const x = 313 + index * 90;
    const face = scene.add.graphics();
    if (selected) face.fillStyle(0xffffff).fillRoundedRect(-44, -18, 88, 36, 18);
    const caption = scene.add.text(0, 0, label, {
      fontFamily: FONT, fontSize: 15, fontStyle: "700", color: selected ? "#141233" : "#d5d8ed",
    }).setOrigin(.5);
    return control(scene, x, 40, 88, 36, actions[id], [face, caption]).setName(id);
  });
  nav.add(tabButtons);

  const wallet = coinPill(scene, 957, 40).setName("COIN");
  const walletHit = scene.add.zone(0, 0, 150, 44).setInteractive({ useHandCursor: true });
  walletHit.on("pointerup", actions.shop);
  wallet.add(walletHit);

  const gift = iconButton(scene, 1061, 40, "ui-gift", () => openDaily(scene), { badge: !dailyState().claimed }).setName("BONUS");
  const wheel = iconButton(scene, 1119, 40, "ui-wheel", () => openWheel(scene), { badge: wheelReadyIn() === 0 }).setName("WHEEL");
  const settings = iconButton(scene, 1177, 40, "ui-gear", () => openSettings(scene)).setName("SETTINGS");

  const avatar = scene.add.image(0, 0, `lobby-${localChar()}`);
  avatar.setScale(44 / Math.max(avatar.width, avatar.height));
  const ring = scene.add.circle(0, 0, 24, 0x194aa4, .75).setStrokeStyle(2, 0xffffff);
  const profile = control(scene, 1237, 40, 48, 48, actions.profile, [ring, avatar]).setName("PROFILE");
  nav.add([wallet, gift, wheel, settings, profile]);

  const updateBadges = () => {
    gift.getByName<Phaser.GameObjects.Arc>("badge").setVisible(!dailyState().claimed);
    wheel.getByName<Phaser.GameObjects.Arc>("badge").setVisible(wheelReadyIn() === 0);
  };
  scene.time.addEvent({ delay: 1000, loop: true, callback: updateBadges });
  scene.events.on("rewards:update", updateBadges);
  scene.events.once("shutdown", () => scene.events.off("rewards:update", updateBadges));
  if (!dailyState().claimed && !scene.registry.get("dailyShown")) {
    scene.time.delayedCall(700, () => {
      if (!canOpen() || dailyState().claimed) return;
      scene.registry.set("dailyShown", true);
      openDaily(scene);
    });
  }
  return [gift, wheel, settings, profile, ...tabButtons];
}
