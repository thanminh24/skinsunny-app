import { test, expect } from "@playwright/test";

test.describe("Signup Page", () => {
  test("renders step 1 form", async ({ page }) => {
    await page.goto("/signup");
    await expect(page.getByText("Bắt đầu nào")).toBeVisible();
    await expect(page.getByText("Bước 1/4")).toBeVisible();
    await expect(page.getByLabel("Họ và tên")).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Tuổi")).toBeVisible();
  });

  test("continue button is disabled when form is empty", async ({ page }) => {
    await page.goto("/signup");
    await expect(page.getByRole("button", { name: "Tiếp tục" })).toBeDisabled();
  });

  test("continue button enables when all fields are filled", async ({ page }) => {
    await page.goto("/signup");
    await page.getByLabel("Họ và tên").fill("Test User");
    await page.getByLabel("Email").fill("test@example.com");
    await page.getByLabel("Tuổi").fill("25");
    // Open gender dropdown
    await page.getByRole("combobox").click();
    // Select "Nam"
    await page.getByRole("option", { name: "Nam" }).click();
    await expect(page.getByRole("button", { name: "Tiếp tục" })).toBeEnabled();
  });

  test("navigates to login via Đăng nhập link", async ({ page }) => {
    await page.goto("/signup");
    await page.getByRole("link", { name: "Đăng nhập" }).click();
    await page.waitForURL("**/login");
    await expect(page.getByText("Chào mừng trở lại")).toBeVisible();
  });
});
