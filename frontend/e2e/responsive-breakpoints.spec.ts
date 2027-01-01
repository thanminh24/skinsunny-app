import { test, expect } from '@playwright/test';

const MOBILE = { width: 393, height: 852 };
const TABLET = { width: 768, height: 1024 };
const DESKTOP = { width: 1440, height: 900 };

// ================= PHASE 1 — Camera overlay =================

test('capture page transitions from prep to guide stage on click', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto('/capture');
  // Prep stage visible
  await expect(page.locator('text=Chuẩn bị chụp ảnh')).toBeVisible();
  // Click "Bắt đầu chụp" to transition to guide
  await page.click('button:has-text("Bắt đầu chụp")');
  // Either camera overlay appears or fallback toast/file-picker triggers
  // In headless environments without webcam, a toast "Không có camera" may appear
  const overlay = page.locator('.fixed.inset-0').first();
  const toastMsg = page.locator('text=Không có camera');
  await expect(overlay.or(toastMsg).first()).toBeVisible({ timeout: 10000 });
});

test('capture prep stage fits mobile 393px viewport', async ({ page }) => {
  await page.setViewportSize(MOBILE);
  await page.goto('/capture');
  // Prep guide should be fully visible within 393px viewport
  const prepHeading = page.locator('text=Chuẩn bị chụp ảnh');
  await expect(prepHeading).toBeVisible();
  const box = await prepHeading.boundingBox();
  expect(box!.width).toBeLessThanOrEqual(393);
});

test('capture prep checklist visible at 320px narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/capture');
  // Prep items should be visible even on narrow screens
  await expect(page.locator('text=Vén tóc ra sau tai')).toBeVisible();
});

// ================= PHASE 2 — Auth page widths =================

test('LoginPage container constrained by viewport at mobile 393px', async ({ page }) => {
  await page.setViewportSize(MOBILE);
  await page.goto('/login');
  const container = page.locator('.max-w-\\[420px\\]').first();
  const box = await container.boundingBox();
  expect(box!.width).toBeLessThanOrEqual(393);
});

test('SignupPage container max-w-[460px] at desktop', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto('/signup');
  const container = page.locator('.max-w-\\[460px\\]').first();
  const box = await container.boundingBox();
  expect(box).not.toBeNull();
});

test('ForgotPasswordPage uses Tailwind max-w-[420px]', async ({ page }) => {
  await page.goto('/forgot-password');
  const container = page.locator('.max-w-\\[420px\\]').first();
  await expect(container).toBeVisible();
});

test('VerifyOTPPage uses Tailwind max-w-[420px]', async ({ page }) => {
  await page.goto('/verify-otp');
  const container = page.locator('.max-w-\\[420px\\]').first();
  await expect(container).toBeVisible();
});

test('PhotoQualityCheckPage uses Tailwind max-w-[640px]', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto('/photo-quality-check');
  const container = page.locator('.max-w-\\[640px\\]').first();
  await expect(container).toBeVisible();
});

// ================= PHASE 2 — RoutinePage =================

test('RoutinePage redirects to login when unauthenticated at desktop', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto('/routine');
  await expect(page).toHaveURL(/\/login/);
});

test('RoutinePage redirects to login when unauthenticated at mobile', async ({ page }) => {
  await page.setViewportSize(MOBILE);
  await page.goto('/routine');
  await expect(page).toHaveURL(/\/login/);
});

// ================= PHASE 3 — HomePage third column =================

test('HomePage desktop has 3 filled Bootstrap columns', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto('/home');
  const thirdCol = page.locator('.col-lg-4').nth(2);
  const html = await thirdCol.innerHTML();
  expect(html.trim().length).toBeGreaterThan(50);
});

test('HomePage mobile has all cards stacked single-column', async ({ page }) => {
  await page.setViewportSize(MOBILE);
  await page.goto('/home');
  const cols = page.locator('.col-12');
  const count = await cols.count();
  expect(count).toBeGreaterThanOrEqual(3);
});

test('HomePage routine checklist shows Vietnamese category names', async ({ page }) => {
  await page.goto('/home');
  const bodyText = await page.innerText('body');
  expect(bodyText).not.toContain('cleanse');
  expect(bodyText).not.toContain('moisturize');
});

test('HomePage greeting is large at desktop', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto('/home');
  const heading = page.locator('h1');
  const fontSize = await heading.evaluate((el: HTMLElement) => {
    return window.getComputedStyle(el).fontSize;
  });
  expect(parseFloat(fontSize)).toBeGreaterThanOrEqual(28);
});

// ================= PHASE 4 — Landing page =================

test('WelcomePage hero does NOT lock full viewport at desktop', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto('/');
  const hero = page.locator('[data-reveal].min-h-\\[100svh\\]').first();
  const box = await hero.boundingBox();
  expect(box!.height).toBeLessThan(900);
});

test('WelcomePage hero fills viewport at mobile', async ({ page }) => {
  await page.setViewportSize(MOBILE);
  await page.goto('/');
  const hero = page.locator('[data-reveal].min-h-\\[100svh\\]').first();
  const box = await hero.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(800);
});

test('WelcomePage mobile nav shows login link', async ({ page }) => {
  await page.setViewportSize(MOBILE);
  await page.goto('/');
  const loginLink = page.locator('a:has-text("Đăng nhập"), button:has-text("Đăng nhập")');
  expect(await loginLink.isVisible()).toBe(true);
});

test('SubscriptionPage popular badge and price in same card at 393px', async ({ page }) => {
  await page.setViewportSize(MOBILE);
  await page.goto('/subscription');
  // Find the card containing "Tốt nhất" badge
  const popularCard = page.locator('text=Tốt nhất').locator('..').locator('..');
  await expect(popularCard).toBeVisible();
  // The card should contain both the badge and the price
  await expect(popularCard.locator('text=tháng').first()).toBeVisible();
});

test('ComparisonPage redirects to login when unauthenticated', async ({ page }) => {
  await page.setViewportSize(MOBILE);
  await page.goto('/comparison');
  // Should redirect to login since page requires auth
  await expect(page).toHaveURL(/\/login/);
});

// ================= PHASE 5 — Feature pages =================

test('AnalysisPage uses Tailwind max-w-[900px] container', async ({ page }) => {
  await page.goto('/analysis');
  const container = page.locator('.max-w-\\[900px\\]').first();
  await expect(container).toBeVisible();
});

test('HistoryPage redirects to login when unauthenticated', async ({ page }) => {
  await page.goto('/history');
  await expect(page).toHaveURL(/\/login/);
});

// ================= PHASE 7 — Settings pages =================

const SETTINGS_PAGES = [
  '/settings/data-storage',
  '/settings/delete-account',
  '/settings/email-preferences',
  '/settings/export-data',
  '/settings/notifications',
  '/settings/password',
  '/settings/photo-storage',
  '/settings/privacy-policy',
  '/settings/privacy',
  '/settings/profile',
  '/settings/tos',
];

for (const path of SETTINGS_PAGES) {
  test(`Settings page ${path} renders without errors`, async ({ page }) => {
    await page.goto(path);
    // Verify page loaded (no blank page / redirect loop)
    const heading = page.locator('h1');
    await expect(heading).toBeVisible({ timeout: 5000 });
  });
}
