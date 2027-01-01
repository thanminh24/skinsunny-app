import { test, expect } from '@playwright/test';

const DESKTOP = { width: 1440, height: 900 };
const needsWebcam = !process.env.FULL_CAPTURE_TEST;

test.describe('Capture Flow State Machine', () => {

  test('initial stage is "prep" - shows prep guide screen', async ({ page }) => {
    await page.goto('/capture');
    await expect(page.locator('text=Chuẩn bị chụp ảnh')).toBeVisible();
    // Camera overlay not active
    const videoInOverlay = page.locator('.fixed.inset-0 video');
    await expect(videoInOverlay).not.toBeVisible({ timeout: 3000 });
    // All 5 prep checklist items visible
    await expect(page.locator('text=Vén tóc ra sau tai')).toBeVisible();
    await expect(page.locator('text=Tẩy trang hoàn toàn')).toBeVisible();
    await expect(page.locator('text=Rửa mặt sạch')).toBeVisible();
    await expect(page.locator('text=Chọn nơi đủ sáng')).toBeVisible();
    await expect(page.locator('text=Nhìn thẳng vào camera')).toBeVisible();
    // Privacy notice and CTA button
    await expect(page.locator('text=Ảnh của bạn được lưu trữ bảo mật')).toBeVisible();
    await expect(page.locator('button:has-text("Bắt đầu chụp")')).toBeVisible();
  });

  test('prep checklist emoji icons present', async ({ page }) => {
    await page.goto('/capture');
    for (const icon of ['👆', '🧴', '🚿', '💡', '📷']) {
      await expect(page.locator(`text=${icon}`).first()).toBeVisible();
    }
  });

  test('prep -> guide transition on "Bắt đầu chụp" click', async ({ page }) => {
    test.skip(needsWebcam, 'Requires webcam - set FULL_CAPTURE_TEST=true');
    await page.goto('/capture');
    await page.click('button:has-text("Bắt đầu chụp")');
    const overlay = page.locator('.fixed.inset-0').first();
    const toastMsg = page.locator('text=Không có camera');
    await expect(overlay.or(toastMsg).first()).toBeVisible({ timeout: 10000 });
  });

  test('guide stage has camera UI at desktop', async ({ page }) => {
    test.skip(needsWebcam, 'Requires webcam - set FULL_CAPTURE_TEST=true');
    await page.setViewportSize(DESKTOP);
    await page.goto('/capture');
    await page.click('button:has-text("Bắt đầu chụp")');
    await expect(page.locator('text=Camera đang bật')).toBeVisible({ timeout: 8000 });
    await expect(page.locator('text=Ánh sáng tự nhiên')).toBeVisible();
    await expect(page.locator('text=Không trang điểm')).toBeVisible();
  });

  test('capture button has "Chụp" label in guide stage', async ({ page }) => {
    test.skip(needsWebcam, 'Requires webcam - set FULL_CAPTURE_TEST=true');
    await page.goto('/capture');
    await page.click('button:has-text("Bắt đầu chụp")');
    await expect(page.locator('text=Chụp')).toBeVisible({ timeout: 8000 });
  });
});
