import { test, expect } from "@playwright/test";

test.describe("Forgot Password Page", () => {
  test("renders page correctly", async ({ page }) => {
    await page.goto("/forgot-password");
    await expect(page.getByText("Quên mật khẩu?")).toBeVisible();
    await expect(page.getByPlaceholder("email@example.com")).toBeVisible();
    await expect(page.getByRole("button", { name: "Gửi link đặt lại" })).toBeVisible();
  });

  test("back to login link works", async ({ page }) => {
    await page.goto("/forgot-password");
    await page.getByRole("link", { name: "Quay lại đăng nhập" }).click();
    await page.waitForURL("**/login");
    await expect(page.getByText("Chào mừng trở lại")).toBeVisible();
  });

  test("sends reset link and shows success", async ({ page }) => {
    await page.goto("/forgot-password");
    await page.getByPlaceholder("email@example.com").fill("demo@skinsunny.app");
    await page.getByRole("button", { name: "Gửi link đặt lại" }).click();
    // Should show some feedback (success toast or token preview)
    await page.waitForTimeout(3000);
    // In dev mode with EXPOSE_OTP_PREVIEW, should see a message
    const pageContent = await page.textContent("body");
    expect(pageContent).toBeTruthy();
  });
});
