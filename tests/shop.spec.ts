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
