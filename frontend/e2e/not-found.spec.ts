import { test, expect } from "@playwright/test";

test.describe("404 Not Found", () => {
  test("shows 404 page for unknown route", async ({ page }) => {
    await page.goto("/this-route-does-not-exist-12345");
    await expect(page.getByText("404")).toBeVisible({ timeout: 5000 });
  });
});
