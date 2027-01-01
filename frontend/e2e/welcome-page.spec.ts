import { test, expect } from "@playwright/test";

test.describe("Welcome Page", () => {
  test("displays welcome heading and CTAs", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toContainText("Chào mừng đến");
    await expect(page.getByRole("button", { name: "Bắt đầu miễn phí" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Tôi đã có tài khoản" })).toBeVisible();
    await expect(page.getByText("Điều khoản")).toBeVisible();
    await expect(page.getByText("Chính sách bảo mật")).toBeVisible();
  });

  test("feature headings are visible", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Theo dõi ảnh hàng ngày")).toBeVisible();
    await expect(page.getByText("Phân tích AI thông minh")).toBeVisible();
    await expect(page.getByText("Lộ trình cá nhân hóa")).toBeVisible();
  });

  test("start free button navigates to signup", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Bắt đầu miễn phí" }).click();
    await page.waitForURL("**/signup");
    await expect(page.getByText("Bắt đầu nào")).toBeVisible();
  });

  test("already have account link navigates to login", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Tôi đã có tài khoản" }).click();
    await page.waitForURL("**/login");
    await expect(page.getByText("Chào mừng trở lại")).toBeVisible();
  });
});
