import { SpeedTapScene } from "../minigames/speed-tap/SpeedTapScene";
import { MagnetsScene } from "../minigames/magnets/MagnetsScene";
import { ColorClaimScene } from "../minigames/color-claim/ColorClaimScene";
import * as Phaser from "phaser";
import { addCoins } from "./coins";
import { buy, equip, getShop, resetShop } from "./shop";
import { music } from "./sfx";
import { fixContainerInput } from "./inputfix";
import { BootScene } from "../scenes/BootScene";
import { PreloadScene } from "../scenes/PreloadScene";
import { MenuScene } from "../scenes/MenuScene";
import { CrazyRunScene } from "../minigames/crazy-run/CrazyRunScene";
import { BounceArenaScene } from "../minigames/bounce-arena/BounceArenaScene";
import { ChickenCatchScene } from "../minigames/chicken-catch/ChickenCatchScene";
import { TankBattleScene } from "../minigames/tank-battle/TankBattleScene";
import { SetupScene } from "../scenes/SetupScene";
import { ColorRushScene } from "../minigames/color-rush/ColorRushScene";
import { SumoPushScene } from "../minigames/sumo-push/SumoPushScene";
import { BombTagScene } from "../minigames/bomb-tag/BombTagScene";
import { MicroRallyScene } from "../minigames/micro-rally/MicroRallyScene";
import { MiniFootballScene } from "../minigames/mini-football/MiniFootballScene";
import { FloorFallScene } from "../minigames/floor-fall/FloorFallScene";
import { GoldRushScene } from "../minigames/gold-rush/GoldRushScene";
import { HotFloorScene } from "../minigames/hot-floor/HotFloorScene";
import { ZombieChaseScene } from "../minigames/zombie-chase/ZombieChaseScene";
import { AirHockeyScene } from "../minigames/air-hockey/AirHockeyScene";
import { TreasureHuntScene } from "../minigames/treasure-hunt/TreasureHuntScene";
import { ShrinkingArenaScene } from "../minigames/shrinking-arena/ShrinkingArenaScene";
import { FallingBlocksScene } from "../minigames/falling-blocks/FallingBlocksScene";
import { PirateIslandScene } from "../minigames/pirate-island/PirateIslandScene";
import { FishingScene } from "../minigames/fishing/FishingScene";
import { BalloonPopScene } from "../minigames/balloon-pop/BalloonPopScene";
import { WhackAMoleScene } from "../minigames/whack-a-mole/WhackAMoleScene";
import { RocketRushScene } from "../minigames/rocket-rush/RocketRushScene";
import { BasketballScene } from "../minigames/basketball/BasketballScene";
import { TourSetupScene } from "../scenes/TourSetupScene";
import { TourIntroScene } from "../scenes/TourIntroScene";
import { TourResultsScene } from "../scenes/TourResultsScene";
import { LaserTrapScene } from "../minigames/laser-trap/LaserTrapScene";
import { MeteorRainScene } from "../minigames/meteor-rain/MeteorRainScene";
import { SnakeArenaScene } from "../minigames/snake-arena/SnakeArenaScene";
import { LavaRiseScene } from "../minigames/lava-rise/LavaRiseScene";
import { SnowBrawlScene } from "../minigames/snow-brawl/SnowBrawlScene";
import { HostSync, MirrorScene } from "../online/sync";
import { OnlineWaitScene } from "../online/wait";
import { ShopScene } from "../scenes/ShopScene";
import { TitleScene } from "../scenes/TitleScene";
import { StatsScene } from "../scenes/StatsScene";
import { PlayersScene } from "../scenes/PlayersScene";
import { TourCupScene } from "../scenes/TourCupScene";
import { TankPickScene } from "../scenes/TankPickScene";
import { TourSpinScene } from "../scenes/TourSpinScene";
import { TourStepScene } from "../scenes/TourStepScene";
import { onlineSession } from "../online/session";

/** Mantiqiy o'lcham: barcha sahnalar shu koordinatalarda chiziladi, Scale.FIT ekranga moslaydi. */
export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

/**
 * O'yinni berilgan DOM elementga o'rnatadi va tozalash funksiyasini qaytaradi.
 * Faqat brauzerda chaqiriladi (sahifa uni dynamic import orqali yuklaydi).
 */
export function mount(parent: HTMLElement, mode?: "local", onReady?: () => void): () => void {
  fixContainerInput();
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
    scene: [BootScene, new PreloadScene(mode, onReady), MenuScene, SetupScene, CrazyRunScene, BounceArenaScene, ChickenCatchScene, TankBattleScene, ColorRushScene, SumoPushScene, BombTagScene, MicroRallyScene, MiniFootballScene, FloorFallScene, MeteorRainScene, SnakeArenaScene, LavaRiseScene, SnowBrawlScene, LaserTrapScene, GoldRushScene, HotFloorScene, ZombieChaseScene, AirHockeyScene, TreasureHuntScene, ShrinkingArenaScene, FallingBlocksScene, PirateIslandScene, FishingScene, BalloonPopScene, WhackAMoleScene, RocketRushScene, BasketballScene, SpeedTapScene, MagnetsScene, ColorClaimScene, TourSetupScene, TourIntroScene, TourResultsScene, MirrorScene, OnlineWaitScene, TitleScene, ShopScene, StatsScene, PlayersScene, TourCupScene, TankPickScene, TourSpinScene, TourStepScene],
    banner: false,
  });
  // sinov uchun: ?debug bilan ochilganda konsoldan o'yin holatini ko'rish mumkin
  if (typeof window !== "undefined" && window.location.search.includes("debug")) (window as unknown as { __party?: Phaser.Game }).__party = Object.assign(game, { addCoins, shop: getShop, resetShop, buy, equip });
  // onlayn xona egasi: ekran holatini mehmonlarga uzatadi
  const sync = onlineSession.get()?.role === "host" ? new HostSync(game) : null;
  // To'liq ekranga o'tish/burish paytida joy o'lchami o'zgaradi, lekin Phaser buni har doim sezmaydi:
  // shunda o'yin kichik bo'lib qoladi va bosishlar tugmalarga tushmaydi. O'lcham o'zgarsa qayta moslaymiz.
  const refresh = () => {
    if (!game.isBooted) return;
    game.scale.refresh();
  };
  const later = () => [0, 150, 500].forEach((ms) => setTimeout(refresh, ms));
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(later) : null;
  ro?.observe(parent);
  document.addEventListener("fullscreenchange", later);
  window.addEventListener("orientationchange", later);
  // boshqa ilovaga o'tib qaytganda (telefonda) ham
  const vis = () => document.visibilityState === "visible" && later();
  document.addEventListener("visibilitychange", vis);
  return () => {
    ro?.disconnect();
    document.removeEventListener("fullscreenchange", later);
    window.removeEventListener("orientationchange", later);
    document.removeEventListener("visibilitychange", vis);
    sync?.destroy();
    music.stop();
    game.destroy(true);
  };
}
