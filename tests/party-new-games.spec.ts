import { expect, test, type Page } from "@playwright/test";
import { closeTerritory } from "../src/games/infinity-party/minigames/color-claim/territory";

test("a closed Color Claim loop captures rival cells, leaving the outside intact", () => {
  const board = new Int8Array(49).fill(-1);
  board[8] = 0;
  board[24] = 1;
  board[42] = 1;
  closeTerritory(board, [9, 10, 11, 18, 25, 32, 39, 38, 37, 36, 29, 22, 15], 0, 7);
  expect(board[24]).toBe(0);
  expect(board[42]).toBe(1);
  expect(board[0]).toBe(-1);
});

type DebugWindow = Window & { __party: Phaser.Game };
const start = async (page: Page, from: string, scene: string, game: string) => {
  await page.evaluate(({ from, scene, game }) => {
    (window as unknown as DebugWindow).__party.scene.getScene(from).scene.start(scene, {
      game, difficulty: "medium", humans: ["bolt", "ray"], mode: "duo", bots: false, p1: "bolt", p2: "ray",
    });
  }, { from, scene, game });
  await page.waitForFunction((name) => {
    const game = (window as unknown as DebugWindow).__party;
    return game.scene.isActive(name) && (game.scene.getScene(name) as unknown as { running: boolean }).running;
  }, scene);
};

test("Speed Tap responds to taps, Magnets collects a ball, and Color Claim activates a timed pickup", async ({ page }) => {
  await page.goto("/games/infinity-party?debug=1", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => (window as unknown as DebugWindow).__party?.scene.isActive("Title"));
  expect(await page.evaluate(() => {
    const { textures } = (window as unknown as DebugWindow).__party;
    return ["thumb-speed-tap", "thumb-magnets", "thumb-color-claim", "new-orb", "new-freeze"].every((key) => textures.exists(key));
  })).toBe(true);

  await start(page, "Title", "SpeedTap", "speed-tap");
  for (let tap = 0; tap < 4; tap++) {
    await page.keyboard.down("Space");
    await page.waitForTimeout(90);
    await page.keyboard.up("Space");
    await page.waitForTimeout(90);
  }
  await expect.poll(() => page.evaluate(() => {
    const game = (window as unknown as DebugWindow).__party;
    return (game.scene.getScene("SpeedTap") as unknown as { racers: { distance: number }[] }).racers[0].distance;
  })).toBeGreaterThan(0);

  await start(page, "SpeedTap", "Magnets", "magnets");
  await page.evaluate(() => {
    const scene = (window as unknown as DebugWindow).__party.scene.getScene("Magnets") as unknown as {
      orbs: { weight: number; sprite: Phaser.GameObjects.Image }[];
      collectors: { player: { x: number; y: number } }[];
    };
    const { x, y } = scene.collectors[0].player;
    const ball = scene.orbs.find((orb) => orb.weight > 0)!;
    ball.sprite.setPosition(x + 62, y);
  });
  await expect.poll(() => page.evaluate(() => {
    const scene = (window as unknown as DebugWindow).__party.scene.getScene("Magnets") as unknown as {
      collectors: { points: number }[];
    };
    return scene.collectors[0].points;
  })).toBeGreaterThan(0);

  await start(page, "Magnets", "ColorClaim", "color-claim");
  await page.evaluate(() => {
    const game = (window as unknown as DebugWindow).__party;
    const scene = game.scene.getScene("ColorClaim") as unknown as {
      add: Phaser.GameObjects.GameObjectFactory;
      pickups: { x: number; y: number; kind: string; ends: number; art: Phaser.GameObjects.Image }[];
    };
    scene.pickups.push({ x: 4, y: 3, kind: "freeze", ends: 12000, art: scene.add.image(279, 214, "new-freeze") });
  });
  await page.keyboard.down("d");
  try {
    await expect.poll(() => page.evaluate(() => {
      const game = (window as unknown as DebugWindow).__party;
      const scene = game.scene.getScene("ColorClaim") as unknown as {
        players: { x: number; freeze: number }[];
      };
      return scene.players[0].x >= 4 && scene.players[1].freeze > 0;
    })).toBe(true);
  } finally {
    await page.keyboard.up("d");
  }
});
