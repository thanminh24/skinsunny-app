import { defineConfig, devices } from '@playwright/test'

const port = process.env.E2E_PORT ?? '5173'
const url = `http://localhost:${port}`

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: 1,
  timeout: 30_000,
  use: {
    baseURL: url,
    // Use system Chrome — Playwright's bundled Chromium doesn't support Ubuntu 26.04
    channel: 'chrome',
    headless: true,
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
  ],
  // Start dev server automatically before E2E runs
  webServer: {
    command: `pnpm dev --port ${port} --strictPort`,
    url,
    reuseExistingServer: true,
    timeout: 60_000,
  },
})
