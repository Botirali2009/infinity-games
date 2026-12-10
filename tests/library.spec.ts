import { expect, test } from "@playwright/test";

test("guest can play without an account and keeps actual history and a 2048 save", async ({ page }) => {
  await page.goto("/my-games");
  await expect(page.getByText("Tarix hali bo‘sh")).toBeVisible();
  await page.getByRole("button", { name: "Sevimlilar" }).click();
  await expect(page.getByText("Sevimlilar bo‘sh")).toBeVisible();

  await page.goto("/play/2048");
  const game = page.frameLocator('iframe[title="2048"]');
  await expect(game.locator(".tile")).toHaveCount(2);
  await game.locator(".game-container").click();
  for (const key of ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"]) await page.keyboard.press(key);
  await expect.poll(() => page.evaluate(() => Boolean(localStorage.getItem("gameState")))).toBe(true);
  await page.waitForTimeout(5200); // The timer treats visits under five seconds as accidental.
  await page.goto("/my-games");
  await expect(page.getByRole("link", { name: "Davom etish" })).toHaveAttribute("href", "/play/2048");
  await expect(page.locator(".library-list").getByRole("link", { name: /2048.*soniya/ })).toBeVisible();
  await page.goto("/profile");
  await expect(page.getByText("O'ynalgan vaqt")).toBeVisible();
});
