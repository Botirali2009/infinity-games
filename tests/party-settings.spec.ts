import { expect, test } from "@playwright/test";

test("sound and music have independent levels and resume their last non-zero level", async ({ page }) => {
  await page.addInitScript(() => {
    const date = new Date();
    const day = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
    localStorage.setItem("ip_daily", JSON.stringify({ day, streak: 1 }));
  });
  await page.goto("/games/infinity-party?debug=1", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => (window as unknown as { __party?: Phaser.Game }).__party?.scene.isActive("Title"));
  const canvas = page.locator(".party-host canvas");
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  await page.mouse.click(box.x + box.width * 1177 / 1280, box.y + box.height * 40 / 720);
  const sound = page.getByRole("slider", { name: "Ovoz" });
  const music = page.getByRole("slider", { name: "Musiqa" });
  await expect(sound).toBeVisible();
  await sound.fill("42");
  await music.fill("67");
  await page.getByRole("button", { name: "Ovoz: o‘chirish" }).click();
  await expect(sound).toHaveValue("0");
  await expect(music).toHaveValue("67");
  await page.getByRole("button", { name: "Ovoz: yoqish" }).click();
  await expect(sound).toHaveValue("42");
  await music.fill("0");
  await page.getByRole("button", { name: "Musiqa: yoqish" }).click();
  await expect(music).toHaveValue("67");
  await expect(sound).toHaveValue("42");
  await page.keyboard.press("Escape");
  await expect(sound).toHaveCount(0);
});

test("the three main actions, daily claim and wheel remain usable", async ({ page }) => {
  await page.goto("/games/infinity-party?debug=1", { waitUntil: "domcontentloaded" });
  type DebugGame = Phaser.Game & { addCoins: (n: number) => number };
  await page.waitForFunction(() => (window as unknown as { __party?: DebugGame }).__party?.scene.isActive("Title"));
  const layout = await page.evaluate(() => {
    const { scene } = (window as unknown as { __party: DebugGame }).__party;
    return ["TURNIR", "O‘YNASH", "BIRGA", "LOCAL PARTY"].map((name) => {
      const object = scene.getScene("Title").children.getByName(name) as Phaser.GameObjects.Container | null;
      return object ? { x: object.x, y: object.y } : null;
    });
  });
  expect(layout).toEqual([{ x: 312, y: 650 }, { x: 640, y: 635 }, { x: 968, y: 650 }, null]);
  const canvas = page.locator(".party-host canvas");
  const click = async (x: number, y: number) => {
    await canvas.scrollIntoViewIfNeeded();
    const bounds = (await canvas.boundingBox())!;
    await page.mouse.click(bounds.x + bounds.width * x / 1280, bounds.y + bounds.height * y / 720);
  };
  const modal = (visible: boolean) => page.waitForFunction((visible) => {
    const title = (window as unknown as { __party: DebugGame }).__party.scene.getScene("Title");
    return title.children.list.some((child) => "depth" in child && child.depth === 600) === visible;
  }, visible);
  const coins = () => page.evaluate(() => (window as unknown as { __party: DebugGame }).__party.addCoins(0));

  await modal(true);
  const initialBalance = await coins();
  await click(640, 520);
  await expect.poll(coins).toBe(initialBalance + 20);
  await page.keyboard.press("Escape");
  await modal(false);
  await click(1119, 40);
  await modal(true);
  await click(845, 458);
  await expect.poll(coins).toBeGreaterThan(initialBalance + 20);
  expect([10, 50, 20, 100, 15, 30, 25, 200]).toContain(await coins() - initialBalance - 20);
  expect(await page.evaluate(() => Number(localStorage.getItem("ip_wheel")))).toBeGreaterThan(0);
  const balance = await coins();
  await page.keyboard.press("Escape");
  await modal(false);
  await click(1119, 40);
  await modal(true);
  await click(845, 458);
  expect(await coins()).toBe(balance);
});

test("BIRGA opens the room selector and routes to each play mode", async ({ page }) => {
  await page.addInitScript(() => {
    const date = new Date();
    const day = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
    localStorage.setItem("ip_daily", JSON.stringify({ day, streak: 1 }));
  });
  for (const route of ["online", "lan"] as const) {
    await page.goto("/games/infinity-party?debug=1", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => (window as unknown as { __party?: Phaser.Game }).__party?.scene.isActive("Title"));
    const canvas = page.locator(".party-host canvas");
    await canvas.scrollIntoViewIfNeeded();
    const click = async (x: number, y: number) => {
      const bounds = (await canvas.boundingBox())!;
      await page.mouse.click(bounds.x + bounds.width * x / 1280, bounds.y + bounds.height * y / 720);
    };
    const visible = (open: boolean) => page.waitForFunction((expected) => {
      const game = (window as unknown as { __party?: Phaser.Game }).__party;
      return !!game?.scene.getScene("Title").children.getByName("BIRGA_MODAL") === expected;
    }, open);
    await click(968, 650);
    await visible(true);
    await page.keyboard.press("Escape");
    await visible(false);
    await page.keyboard.press("o");
    await visible(true);
    await click(route === "online" ? 475 : 805, 389);
    await expect(page).toHaveURL(new RegExp(`/games/infinity-party/${route}$`));
  }
});
