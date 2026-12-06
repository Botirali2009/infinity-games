import { expect, test } from "@playwright/test";

test("shop purchase, insufficient balance, persistence and damaged save", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("ip_shop_v1")) localStorage.setItem("ip_shop_v1", "{broken");
  });
  await page.goto("/games/infinity-party?debug=1", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => "__party" in window);
  const state = await page.evaluate(() => {
    const shop = (window as unknown as { __party: {
      shop(): { owned: string[] }; addCoins(n: number): number; buy(id: string): boolean;
      equip(character: string, id: string): boolean;
    } }).__party;
    const initial = shop.shop();
    shop.addCoins(200);
    const bought = shop.buy("hat_cap");
    const rejected = shop.buy("hat_crown");
    const duplicate = shop.buy("hat_cap");
    const equipped = shop.equip("bolt", "hat_cap");
    const balance = shop.addCoins(0);
    return { initial, bought, rejected, duplicate, equipped, balance };
  });
  expect([50, 88]).toContain(state.balance);
  expect(state).toEqual({ initial: { v: 1, owned: [], equipped: {} }, bought: true, rejected: false, duplicate: false, equipped: true, balance: state.balance });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => "__party" in window);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("ip_shop_v1")!))).toEqual({
    v: 1, coins: state.balance, owned: ["hat_cap"], equipped: { bolt: { hat: "hat_cap" } },
  });
});

test("shop UI purchases a hat and match renders equipped hat and tank skin", async ({ page }) => {
  await page.goto("/games/infinity-party?debug=1", { waitUntil: "domcontentloaded" });
  const active = (key: string) => page.waitForFunction((scene) => {
    const game = (window as unknown as { __party?: Phaser.Game }).__party;
    return game?.scene.isActive(scene);
  }, key);
  await active("Title");
  await page.evaluate(() => {
    const game = (window as unknown as { __party: { addCoins(n: number): number } }).__party;
    game.addCoins(500);
  });

  const canvas = page.locator(".party-host canvas");
  await canvas.scrollIntoViewIfNeeded();
  const press = async (x: number, y: number) => {
    await canvas.scrollIntoViewIfNeeded();
    const box = (await canvas.boundingBox())!;
    await page.mouse.click(box.x + box.width * x / 1280, box.y + box.height * y / 720);
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  };
  await press(830, 58);
  await active("Shop");
  await press(438, 54);
  const rail = () => page.evaluate(() => {
    const game = (window as unknown as { __party: Phaser.Game }).__party;
    return (game.scene.getScene("Shop") as unknown as { scroll: number }).scroll;
  });
  await press(1211, 563);
  await expect.poll(rail).toBeGreaterThan(0);
  await press(69, 563);
  await expect.poll(rail).toBe(0);
  await press(997, 332);
  await press(704, 471);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("ip_shop_v1") ?? "{}").equipped?.bolt?.hat))
    .toBe("hat_cap");

  await page.keyboard.press("Escape");
  await active("Title");
  await page.keyboard.press("Enter");
  await active("Menu");
  await page.keyboard.press("Enter");
  await active("Players");
  await page.keyboard.press("1");
  await active("CrazyRun");
  const hat = await page.evaluate(() => {
    type Race = { entrants: { human: number; runner: { rig: Phaser.GameObjects.Container } }[] };
    const game = (window as unknown as { __party: Phaser.Game }).__party;
    const race = game.scene.getScene("CrazyRun") as unknown as Race;
    const runner = race.entrants.find((entry) => entry.human === 1)?.runner;
    return runner?.rig.getByName<Phaser.GameObjects.Image>("equipped-hat")?.texture.key;
  });
  expect(hat).toBe("shop-hat_cap");

  await page.evaluate(() => {
    const game = (window as unknown as { __party: Phaser.Game & { buy(id: string, char: string): boolean; addCoins(n: number): number } }).__party;
    game.addCoins(450);
    if (!game.buy("tank_arctic", "bolt")) throw new Error("Tank purchase did not succeed");
    game.scene.getScene("CrazyRun").scene.start("TankBattle", {
      game: "tank-battle", humans: ["bolt"], mode: "solo", p1: "bolt", p2: "ray", difficulty: "medium", map: 0,
    });
  });
  await active("TankBattle");
  const textures = await page.evaluate(() => {
    const game = (window as unknown as { __party: Phaser.Game }).__party;
    const race = game.scene.getScene("TankBattle") as unknown as {
      tanks: { seat: { human: number }; hull: Phaser.GameObjects.Image; turret: Phaser.GameObjects.Image }[];
    };
    return race.tanks.map((tank) => ({ human: tank.seat.human, texture: tank.hull.texture.key, turret: tank.turret.visible }));
  });
  expect(textures.find((tank) => tank.human === 1)).toMatchObject({ texture: "shop-tank_arctic-hull", turret: false });
  expect(textures.filter((tank) => !tank.human).every((tank) => tank.texture.startsWith("td-tank-hull_"))).toBe(true);
});
