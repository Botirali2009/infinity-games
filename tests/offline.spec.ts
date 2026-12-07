import { expect, test, type Page } from "@playwright/test";

async function offlineLibrary(page: Page, title: string) {
  await page.goto("/offline", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Offline tayyor", { exact: true }).first()).toBeVisible();
  return page.locator(".li").filter({ has: page.getByText(title, { exact: true }) });
}

test("2048 retries missing files and remains playable after reopening offline", async ({ page, context }) => {
  const game = await offlineLibrary(page, "2048");
  const blockedAsset = "**/arcade/2048/js/application.js";
  let attempts = 0;
  let releaseRetry!: () => void;
  const retryGate = new Promise<void>((resolve) => { releaseRetry = resolve; });
  await context.route(blockedAsset, async (route) => {
    attempts++;
    if (attempts <= 3) await route.fulfill({ status: 404, body: "" });
    else {
      await retryGate;
      await route.continue();
    }
  });

  await game.getByRole("button", { name: "Yuklab olish" }).click();
  try {
    await expect.poll(() => attempts).toBeGreaterThan(3);
    await expect(game.getByText("Offline tayyor", { exact: true })).toHaveCount(0);
    await expect(game.getByRole("link", { name: "Ochish" })).toHaveCount(0);
  } finally {
    releaseRetry();
  }
  await expect(game.getByRole("link", { name: "Ochish" })).toBeVisible();
  await context.unroute(blockedAsset);
  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await game.getByRole("link", { name: "Ochish" }).click();
  await expect(page).toHaveURL(/\/play\/2048$/);
  const board = page.frameLocator('iframe[title="2048"]');
  await expect(board.locator(".tile")).toHaveCount(2);
  const tiles = board.locator(".tile-container");
  const initial = await tiles.innerHTML();
  await board.locator(".game-container").click();
  for (const key of ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"]) await page.keyboard.press(key);
  await expect.poll(() => tiles.innerHTML()).not.toBe(initial);

  // A browser can evict a single entry without deleting the cache.
  await page.evaluate(async () => {
    const cache = await caches.open("game-2048");
    await cache.delete("/arcade/2048/js/application.js");
  });
  await page.goto("/offline", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("Internet yo'q", { exact: true }).first()).toBeVisible();
  await expect(game.getByRole("button", { name: "Yuklab olish" })).toBeDisabled();
  await expect(game.getByRole("link", { name: "Ochish" })).toHaveCount(0);
  await context.setOffline(false);
  await expect(game.getByRole("link", { name: "Ochish" })).toBeVisible();
});

type PartyDebug = {
  scene: {
    isActive: (scene: string) => boolean;
    getScene: (scene: string) => { running: boolean; entrants: { human: boolean; runner: { body: { x: number } } }[] };
  };
};

async function activeScene(page: Page, key: string) {
  await expect.poll(() => page.evaluate((scene) => {
    const { __party } = window as Window & { __party?: PartyDebug };
    return __party?.scene.isActive(scene);
  }, key)).toBe(true);
}

test("Infinity Party starts a playable round after reopening offline", async ({ page, context }) => {
  const game = await offlineLibrary(page, "Infinity Party");
  await game.getByRole("button", { name: "Yuklab olish" }).click();
  await expect(game.getByRole("link", { name: "Ochish" })).toBeVisible({ timeout: 50_000 });
  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(game.getByRole("link", { name: "Ochish" })).toBeVisible();
  const href = await game.getByRole("link", { name: "Ochish" }).getAttribute("href");
  expect(href).toBe("/games/infinity-party");
  await page.goto(`${href}?debug=1`, { waitUntil: "domcontentloaded" });

  await activeScene(page, "Title");
  await page.keyboard.press("b");
  await activeScene(page, "Shop");
  const texturesReady = await page.evaluate(() => {
    const game = (window as unknown as { __party: Phaser.Game }).__party;
    const tanks = ["arctic", "desert", "forest", "gold", "lava", "neon"]
      .flatMap((id) => [`shop-tank_${id}`, `shop-tank_${id}-hull`]);
    const effects = ["confetti", "fireworks", "lightning", "stars"].map((id) => `shop-win_${id}`);
    const cars = ["sunbug", "tidecutter", "nightfang"].flatMap((id) => [`shop-car_${id}`, `shop-car_${id}-top`]);
    return ["shop-hat_crown", ...tanks, ...effects, ...cars].every((key) => game.textures.exists(key));
  });
  expect(texturesReady).toBe(true);
  await page.keyboard.press("Escape");
  await activeScene(page, "Title");
  await page.keyboard.press("Enter");
  await activeScene(page, "Menu");
  await page.keyboard.press("Enter");
  await activeScene(page, "Players");
  await page.keyboard.press("1");
  await activeScene(page, "CrazyRun");

  const position = () => page.evaluate(() => {
    const { __party } = window as Window & { __party?: PartyDebug };
    const race = __party?.scene.getScene("CrazyRun");
    return race?.running ? race.entrants.find((entry) => entry.human)?.runner.body.x : undefined;
  });
  await expect.poll(position).toBeGreaterThan(0);
  const initial = (await position())!;
  await page.keyboard.down("d");
  try {
    await expect.poll(position).toBeGreaterThan(initial + 5);
  } finally {
    await page.keyboard.up("d");
  }
});
