import { defineConfig, devices } from '@playwright/test';

// Locally and in CI, Playwright tests against tools/serve.mjs; with BASE_URL against another environment (e.g. live).
// TEST_PORT picks another port for tools/serve.mjs, e.g. when a second checkout already runs its tests on 4173.
const live = !!process.env.BASE_URL;
const port = Number(process.env.TEST_PORT) || 4173;
const baseURL = process.env.BASE_URL || `http://localhost:${port}`;

export default defineConfig({
  testDir: 'tests',
  timeout: 120_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  // No service worker in a test, unless the test is about it (test.use({ serviceWorkers: 'allow' })): in every fresh
  // context it downloaded the whole app for offline play, a heavy load on a CI runner, and on a busy runner its
  // "A new version is ready" notice came up mid-test, over the buttons the test was about to press.
  // Against the live site too: there every one of those downloads is paid traffic.
  use: { baseURL, trace: 'off', screenshot: 'only-on-failure', serviceWorkers: 'block' },
  projects: live
    // Only the tests tagged @smoke: CI already ran the whole suite on the same files, and against the live site it is
    // some 250,000 requests per run
    ? [{ name: 'chromium-live', use: { ...devices['Desktop Chrome'] }, grep: /@smoke/, grepInvert: /@local/ }]
    : [
        { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
        // Safari is the most important browser on phones; WebRTC between two contexts is only tested in Chromium
        { name: 'webkit-mobile', use: { ...devices['iPhone 13'] }, grepInvert: /@chromium-only/ },
      ],
  webServer: live ? undefined : { command: `node tools/serve.mjs ${port}`, url: baseURL, reuseExistingServer: !process.env.CI },
});
