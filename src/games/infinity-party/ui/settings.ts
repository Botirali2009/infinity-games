import type * as Phaser from "phaser";
import type { Difficulty } from "../core/match";
import { getDifficulty, setDifficulty } from "../core/quick";
import { sfx } from "../core/sfx";
import { resetStats } from "../core/stats";
import { partyVibrate, hapticsEnabled, setHaptics } from "./haptics";
import { control, ctaButton, ghostButton, iconButton, menuModal, menuModalOpen, modal, pillTabs, toggle } from "./kit";
import { tourText } from "./tourUi";
import { volumeSliders } from "./volumeSliders";

const DIFFS = ["easy", "medium", "hard"] as const satisfies readonly Difficulty[];

export function settingsButton(scene: Phaser.Scene, x: number, y: number, r = 30) {
  return iconButton(scene, x, y, "ui-gear", () => openSettings(scene)).setScale(r / 30);
}

export function openSettings(scene: Phaser.Scene) {
  if (menuModalOpen(scene)) return;
  sfx.click();
  const close = () => ov.destroy();
  const ov = menuModal(scene, "party-settings", 620, 460, close);
  ov.add(tourText(scene, -282, -185, "SOZLAMALAR", 32, "#ffffff", "italic 900", 0));
  const controls = volumeSliders(scene, ov);
  ov.add(tourText(scene, -282, -15, "BOTLAR DARAJASI", 13, "#bcbdd4", "700", 0).setLetterSpacing(1.6));
  let difficulty: Phaser.GameObjects.Container;
  const paintDifficulty = () => {
    difficulty?.destroy();
    difficulty = pillTabs(scene, 0, 29, ["Oson", "O‘rta", "Qiyin"], DIFFS.indexOf(getDifficulty()), (i) => {
      setDifficulty(DIFFS[i]);
      sfx.click();
      paintDifficulty();
    }, 180);
    ov.add(difficulty);
  };
  paintDifficulty();
  ov.add([
    tourText(scene, -282, 88, "Tebranish (telefon)", 16, "#ffffff", "700", 0),
    toggle(scene, 258, 88, hapticsEnabled(), (enabled) => { setHaptics(enabled); if (enabled) partyVibrate(35); }).setName("haptics"),
    tourText(scene, -282, 134, "To‘liq ekran", 16, "#ffffff", "700", 0),
    scene.add.rectangle(0, 166, 564, 1, 0xffffff, .10),
  ]);
  const stage = scene.game.canvas.closest<HTMLElement>(".party-stage");
  let fullscreenControl: Phaser.GameObjects.Container;
  const paintFullscreen = () => {
    fullscreenControl?.destroy();
    fullscreenControl = toggle(scene, 258, 134, document.fullscreenElement === stage, () => {
      const change = document.fullscreenElement === stage ? document.exitFullscreen() : stage?.requestFullscreen?.();
      if (!change) { paintFullscreen(); return; }
      void change.then(() => {
        stage?.focus({ preventScroll: true });
      }).catch(() => { if (ov.active) paintFullscreen(); });
    }).setName("fullscreen");
    ov.add(fullscreenControl);
  };
  paintFullscreen();
  document.addEventListener("fullscreenchange", paintFullscreen);

  let confirmation: Phaser.GameObjects.Container | undefined;
  const keyboard = scene.input.keyboard;
  const escape = () => confirmation ? confirmation.destroy() : close();
  keyboard?.on("keydown-ESC", escape);
  ov.once("destroy", () => {
    confirmation?.destroy();
    keyboard?.off("keydown-ESC", escape);
    document.removeEventListener("fullscreenchange", paintFullscreen);
  });
  const trash = scene.add.graphics({ x: -101 });
  trash.lineStyle(2, 0xff8ea5).strokeRoundedRect(-5, -4, 10, 12, 2).lineBetween(-8, -6, 8, -6).lineBetween(-3, -9, 3, -9);
  ov.add(control(scene, -175, 194, 223, 39, () => {
    const cancel = () => confirmation?.destroy();
    confirmation = modal(scene, 496, 188, "Statistika tozalansinmi?", cancel).setDepth(601).setName("reset-confirmation");
    if (controls) controls.hidden = true;
    confirmation.once("destroy", () => { confirmation = undefined; if (controls) controls.hidden = false; });
    confirmation.add([
      ghostButton(scene, -104, 35, 175, 48, "Bekor", cancel),
      ctaButton(scene, 104, 35, 175, 48, "Tozalash", () => {
        resetStats();
        close();
        scene.events.emit("stats:reset");
      }, { fontSize: 19 }),
    ]);
  }, [trash, tourText(scene, -80, 0, "Statistikani tozalash", 15, "#ff8ea5", "700", 0)]).setName("reset-stats"));
}
