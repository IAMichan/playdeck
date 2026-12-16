import { test, expect } from '@playwright/test';
import { skipIntros } from './helpers.mjs';

/* App updates (js/shell/main.js): a new version loads by itself at a calm moment; during a game it waits with a
   toast and loads on the way to a calm screen. The browser fetches a worker script past Playwright's routes, so a new
   version is a new script URL for the same registration (sw.js?next), which installs like a real update. */
test.use({ serviceWorkers: 'allow' });
test.skip(({ browserName }) => browserName !== 'chromium', 'service worker updates are only reliable to drive in Chromium');

async function install(page, hash) {
  await skipIntros(page);
  await page.goto('./' + (hash || ''));
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await expect.poll(() => page.evaluate(() => App.shell.update.version())).toBeTruthy();
  expect(await page.evaluate(() => App.shell.update.pending())).toBe(false); // the first install is no update
  await page.evaluate(() => { window.__oldPage = true; });
}
const oldPage = (page) => page.evaluate(() => !!window.__oldPage).catch(() => true);
async function release(page) {
  // pages opened after this register sw.js?next too: the same script, as in production, and not one more update
  await page.addInitScript(() => {
    const register = ServiceWorkerContainer.prototype.register;
    ServiceWorkerContainer.prototype.register = function (url, opts) { return register.call(this, url === 'sw.js' ? 'sw.js?next' : url, opts); };
  });
  await page.evaluate(() => navigator.serviceWorker.register('sw.js?next', { updateViaCache: 'none' }).then(() => {}));
}

test('a new version found before the first tap loads by itself', async ({ page }) => {
  await install(page);
  await release(page);
  await expect.poll(() => oldPage(page), { timeout: 30_000 }).toBe(false);
  await expect(page.locator('#app .topbar')).toBeVisible();
  // the new page says it was updated, with a link to the changelog
  const done = page.locator('.toast.has-action', { hasText: 'has been updated' });
  await expect(done).toBeVisible();
  await done.locator('.toast-btn').click();
  await expect(page).toHaveURL(/#\/changelog$/);
  await page.reload();
  await expect(done).toHaveCount(0); // once, not on every start
});

test('during a game the update waits, and loads on the way to the home screen', async ({ page }) => {
  await install(page, '#/sudoku');
  await page.locator('#app').click({ position: { x: 5, y: 5 } }); // the player is busy
  await release(page);
  await expect(page.locator('.toast.has-action')).toBeVisible({ timeout: 30_000 });
  expect(await oldPage(page)).toBe(true);
  await page.evaluate(() => { location.hash = '#/'; });
  await expect.poll(() => oldPage(page), { timeout: 30_000 }).toBe(false);
  await expect(page).toHaveURL(/#\/$/);
});

test('on an iPhone with the camera in replays the update waits for its button: a reload would ask for the camera again', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
    localStorage.setItem('playdeck:clip:cam', 'true');
  });
  await install(page);
  await release(page);
  const toast = page.locator('.toast.has-action', { hasText: 'A new version is ready' });
  await expect(toast).toBeVisible({ timeout: 30_000 });
  // not by itself, also not on the way to another calm screen or in the background
  await page.evaluate(() => { location.hash = '#/settings'; });
  await page.waitForTimeout(1000);
  expect(await oldPage(page)).toBe(true);
  await toast.locator('.toast-btn').click();
  await expect.poll(() => oldPage(page), { timeout: 30_000 }).toBe(false);
});

test('a new version found in the background waits until the app is back in view: iOS freezes a hidden app mid-reload', async ({ page }) => {
  await install(page);
  // the app goes to the background
  await page.evaluate(() => {
    window.__hidden = true;
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (window.__hidden ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await release(page);
  await expect.poll(() => page.evaluate(() => App.shell.update.pending()), { timeout: 30_000 }).toBe(true);
  await page.waitForTimeout(1000);
  expect(await oldPage(page)).toBe(true); // no reload while hidden
  // back in view: now it loads
  await page.evaluate(() => { window.__hidden = false; document.dispatchEvent(new Event('visibilitychange')); });
  await expect.poll(() => oldPage(page), { timeout: 30_000 }).toBe(false);
  await expect(page.locator('#app .topbar')).toBeVisible();
});
