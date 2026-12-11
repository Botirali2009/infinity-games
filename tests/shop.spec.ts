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

test("shop UI purchases a hat and matches render equipped skins at standard sizes", async ({ page }) => {
  await page.addInitScript(() => {
    const date = new Date();
    const day = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
    localStorage.setItem("ip_daily", JSON.stringify({ day, streak: 1 }));
  });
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
  await press(1065, 58);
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

  const tankConfig = { game: "tank-battle", humans: ["bolt", "ray", "blaze"], mode: "duo", p1: "bolt", p2: "ray", difficulty: "medium", map: 0 };
  const readTanks = () => page.evaluate(() => {
    type Tank = {
      seat: { human: number };
      hull: Phaser.GameObjects.Image;
      turret: Phaser.GameObjects.Image;
      body: Phaser.Physics.Arcade.Body;
    };
    const game = (window as unknown as { __party: Phaser.Game }).__party;
    const race = game.scene.getScene("TankBattle") as unknown as { tanks: Tank[] };
    return race.tanks.map(({ seat, hull, turret, body }) => ({
      texture: hull.texture.key,
      human: seat.human,
      width: Math.round(hull.displayWidth),
      height: Math.round(hull.displayHeight),
      rear: Math.round(hull.displayHeight * (1 - hull.originY)),
      radius: body.radius,
      turret: turret.visible,
    }));
  });

  for (const [index, skins] of [["arctic", "desert", "lava"], ["forest", "neon", "gold"]].entries()) {
    await page.evaluate(({ skins, index, tankConfig }) => {
      const game = (window as unknown as { __party: Phaser.Game & { buy(id: string, char: string): boolean; addCoins(n: number): number } }).__party;
      game.addCoins(10_000);
      skins.forEach((skin, i) => {
        if (!game.buy(`tank_${skin}`, tankConfig.humans[i])) throw new Error("Tank purchase did not succeed");
      });
      if (index === 0) game.scene.getScene("CrazyRun").scene.start("TankBattle", tankConfig);
      else game.scene.getScene("TankBattle").scene.restart(tankConfig);
    }, { skins, index, tankConfig });
    await active("TankBattle");
    await expect.poll(async () => (await readTanks()).filter((tank) => tank.human)).toEqual(
      skins.map((skin, i) => ({ texture: `shop-tank_${skin}-hull`, human: i + 1, width: 52, height: 68, rear: 29, radius: 24, turret: false })),
    );
    const bots = (await readTanks()).filter((tank) => !tank.human);
    expect(bots).toHaveLength(1);
    expect(bots[0]).toMatchObject({ width: 52, height: 58, rear: 29, radius: 24, turret: true });
    expect(bots[0].texture).toMatch(/^td-tank-hull_/);
  }

  const skins = ["ember_rally", "violet_drift", "ridge_rover"];
  await page.evaluate((skins) => {
    const game = (window as unknown as { __party: Phaser.Game & { buy(id: string, char: string): boolean } }).__party;
    const humans = ["bolt", "ray", "mint"];
    skins.forEach((skin, i) => {
      if (!game.textures.exists(`shop-car_${skin}`) || !game.buy(`car_${skin}`, humans[i])) throw new Error("Car skin unavailable");
    });
    game.scene.getScene("TankBattle").scene.start("MicroRally", {
      game: "micro-rally", humans, mode: "local", p1: "bolt", p2: "ray", difficulty: "medium",
    });
  }, skins);
  await active("MicroRally");
  const cars = await page.evaluate(() => {
    type Kart = { seat: { human: number }; img: Phaser.GameObjects.Image; body: Phaser.Physics.Arcade.Body };
    const game = (window as unknown as { __party: Phaser.Game }).__party;
    const rally = game.scene.getScene("MicroRally") as unknown as { karts: Kart[] };
    return rally.karts.map(({ seat, img, body }) => ({
      human: seat.human, texture: img.texture.key, width: Math.round(img.displayWidth), height: Math.round(img.displayHeight), radius: body.radius,
    }));
  });
  expect(cars.filter((car) => car.human).map((car) => car.texture)).toEqual(skins.map((skin) => `shop-car_${skin}-top`));
  expect(cars.every((car) => car.width === 48 && car.height === 60 && car.radius === 20)).toBe(true);
  expect(cars.filter((car) => !car.human).every((car) => car.texture.startsWith("td-rally-kart_"))).toBe(true);
});
