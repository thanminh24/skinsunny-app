import { test, expect } from "@playwright/test";

test.describe("Login Page", () => {
  test("renders login form correctly", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByText("Chào mừng trở lại")).toBeVisible();
    await expect(page.getByLabel("Địa chỉ email")).toBeVisible();
    await expect(page.getByLabel("Mật khẩu")).toBeVisible();
    await expect(page.getByRole("button", { name: "Đăng nhập" })).toBeVisible();
    await expect(page.getByText("Quên mật khẩu?")).toBeVisible();
  });

  test("shows validation error on empty submit", async ({ page }) => {
    await page.goto("/login");
    // Email và password fields have [required] attribute
    const email = page.getByLabel("Địa chỉ email");
    const password = page.getByLabel("Mật khẩu");
    await expect(email).toHaveAttribute("required", "");
    await expect(password).toHaveAttribute("required", "");
  });

  test("shows error toast on invalid credentials", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Địa chỉ email").fill("wrong@example.com");
    await page.getByLabel("Mật khẩu").fill("wrongpassword");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    // Expect error notification — backend returns "Invalid credentials" as detail
    await expect(page.getByText("Invalid credentials")).toBeVisible({ timeout: 10000 });
  });

  test("navigates to signup via Đăng ký link", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: "Đăng ký" }).click();
    await page.waitForURL("**/signup");
    await expect(page.getByText("Bắt đầu nào")).toBeVisible();
  });

  test("navigates to forgot password", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: "Quên mật khẩu?" }).click();
    await page.waitForURL("**/forgot-password");
    await expect(page.getByText("Quên mật khẩu?")).toBeVisible();
  });
});
