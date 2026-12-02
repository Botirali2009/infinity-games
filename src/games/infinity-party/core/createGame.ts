import * as Phaser from "phaser";
import { BootScene } from "../scenes/BootScene";
import { PreloadScene } from "../scenes/PreloadScene";
import { MenuScene } from "../scenes/MenuScene";
import { CrazyRunScene } from "../minigames/crazy-run/CrazyRunScene";
import { BounceArenaScene } from "../minigames/bounce-arena/BounceArenaScene";
import { ChickenCatchScene } from "../minigames/chicken-catch/ChickenCatchScene";
import { TankBattleScene } from "../minigames/tank-battle/TankBattleScene";
import { SetupScene } from "../scenes/SetupScene";

/** Mantiqiy o'lcham: barcha sahnalar shu koordinatalarda chiziladi, Scale.FIT ekranga moslaydi. */
export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

/**
 * O'yinni berilgan DOM elementga o'rnatadi va tozalash funksiyasini qaytaradi.
 * Faqat brauzerda chaqiriladi (sahifa uni dynamic import orqali yuklaydi).
 */
export function mount(parent: HTMLElement): () => void {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: "#0b1020",
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: "arcade", arcade: { gravity: { x: 0, y: 1800 }, debug: false } },
    render: { antialias: true, pixelArt: false },
    input: { keyboard: true, gamepad: false, activePointers: 5 },
    scene: [BootScene, PreloadScene, MenuScene, SetupScene, CrazyRunScene, BounceArenaScene, ChickenCatchScene, TankBattleScene],
    banner: false,
  });
  return () => game.destroy(true);
}
