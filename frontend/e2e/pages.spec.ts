import { expect, test, type Page } from "@playwright/test";

const PAGES = [
  "/",
  "/login",
  "/signup",
  "/forgot-password",
  "/verify-otp",
  "/capture",
  "/photo-quality-check",
  "/settings/tos",
  "/settings/privacy-policy",
  "/no-such-page",
];
const WIDTHS = [1280, 390];

/** Answers every server call, so no server is needed. */
async function answerAll(page: Page, status: number, body: unknown) {
  await page.route(/\/api\/v1\//, (route) =>
    route.fulfill({
      status,
      json: body,
      headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" },
    }),
  );
}

async function logIn(page: Page, email: string) {
  await page.goto("/login");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill("Wrong-pass1");
  await page.locator('button[type="submit"]').click();
}

for (const width of WIDTHS) {
  for (const path of PAGES) {
    test(`${path} opens at ${width} px`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await answerAll(page, 401, { detail: "Not authenticated" });
      await page.setViewportSize({ width, height: 850 });
      await page.goto(path);
      await expect(page.locator("#root")).not.toBeEmpty();
      await expect(page.getByRole("heading").first()).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      expect(errors).toEqual([]);
    });
  }
}

test("a wrong password shows the server's message", async ({ page }) => {
  await answerAll(page, 401, { detail: "Invalid credentials" });
  await logIn(page, "someone@example.com");
  await expect(page.getByText("Invalid credentials")).toBeVisible();
});

test("a refused e-mail shows a message, not a blank page", async ({ page }) => {
  await answerAll(page, 422, { detail: [{ type: "value_error", loc: ["body"], msg: "E-mail is not valid" }] });
  await logIn(page, "a@b");
  await expect(page.getByText("E-mail is not valid")).toBeVisible();
  await expect(page.locator('input[type="email"]')).toBeVisible();
});
