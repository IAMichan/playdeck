import { test, expect } from '@playwright/test';
import { skipIntros, watchErrors } from './helpers.mjs';

// these tests are about the service worker, which playwright.config.mjs blocks for every other test
test.use({ serviceWorkers: 'allow' });

test('works offline and after reload thanks to the service worker @chromium-only @smoke', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'offline emulation with a service worker is only reliable in Chromium');
  await skipIntros(page);
  await page.goto('./');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  // wait a moment for the precache to finish
  await page.evaluate(() => caches.keys().then((k) => Promise.all(k.map((n) => caches.open(n).then((c) => c.keys())))));
  await page.waitForTimeout(1500);
  await context.setOffline(true);
  for (const route of ['', '#/sudoku', '#/sudoku/level/2', '#/profile']) {
    await page.goto('./' + route);
    await page.reload();
    await expect(page.locator('#app .topbar'), route || '/').toBeVisible();
  }
});

/* On a plane: both devices opened Playdeck once, then lose internet completely (also after a reload).
   The app comes from the service worker and two devices still play together over Nearby (WebRTC on the local network). */
test.describe('airplane mode @local @chromium-only', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'offline emulation with a service worker and WebRTC is only reliable in Chromium');

  async function install(browser, name) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' });
    const page = await context.newPage();
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto('./');
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    // everything is on the device, as the settings report it
    await expect.poll(() => page.evaluate(() => App.offline.ask('status').then((r) => r && r.missing.length)), { timeout: 30_000 }).toBe(0);
    // fully offline: the app still starts after a reload, with every game
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('#app .topbar')).toBeVisible();
    expect(await page.evaluate(() => (self.PLAYDECK_GAMES || []).filter((id) => !App.byId[id]))).toEqual([]);
    // Chromium's offline emulation also blocks WebRTC between tabs, which real airplane mode with a hotspot
    // does not. So from here on: a network between the devices, but no internet (every request fails).
    await context.route('**/*', (r) => r.abort('internetdisconnected'));
    await context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false }));
    await context.setOffline(false);
    await page.reload();
    await expect(page.locator('#app .topbar')).toBeVisible();
    await page.evaluate((n) => {
      App.profile.update(App.profile.active().id, { name: n });
      const svg = App.qr.svg;
      App.qr.svg = (t, s) => { window.__qr = t; return svg(t, s); };
      App.qr.scan = () => new Promise((res) => { window.__scan = res; });
    }, name);
    return { page, context, errors };
  }

  test('the whole app works offline and two devices play together over Nearby', async ({ browser }) => {
    const A = await install(browser, 'Noord'), B = await install(browser, 'Zuid');
    expect(await A.page.evaluate(() => navigator.onLine)).toBe(false);

    // the settings say it's ready for offline
    await A.page.evaluate(() => App.shell.openSettings());
    await expect(A.page.locator('.off-line')).toContainText('Ready: the app and all');

    // Nearby explains what to do without internet
    await B.page.goto('./#/nearby');
    await expect(B.page.locator('.lb-help')).toHaveAttribute('open', '');

    await A.page.goto('./#/nearby/four-in-a-row');
    await A.page.getByText("I'll host: show my code").click();
    await expect.poll(() => A.page.evaluate(() => window.__qr || '')).toMatch(/^SPKO2:/);
    const offer = await A.page.evaluate(() => window.__qr);
    await expect(A.page.locator('.lb-warn')).toHaveCount(0);

    await B.page.getByText("Join: scan the other player's code").click();
    await B.page.evaluate((c) => window.__scan(c), offer);
    await expect.poll(() => B.page.evaluate(() => window.__qr || '')).toMatch(/^SPKA2:/);
    const answer = await B.page.evaluate(() => window.__qr);

    await A.page.locator('#lb-scan').click();
    await A.page.evaluate((c) => window.__scan(c), answer);
    await expect(A.page.locator('.v4-grid')).toBeVisible({ timeout: 20_000 });
    await expect(B.page.locator('.v4-grid')).toBeVisible({ timeout: 20_000 });

    const discs = (p) => p.locator('.v4-disc').count();
    for (const [from, to, col] of [[A, B, 0], [B, A, 1], [A, B, 0]]) {
      const before = await discs(to.page);
      await from.page.locator('.v4-col').nth(col).click();
      await expect.poll(() => discs(to.page)).toBe(before + 1);
    }
    expect(A.errors.concat(B.errors)).toEqual([]);
    await A.context.close(); await B.context.close();
  });

  test('a device without any network says so instead of waiting', async ({ page }) => {
    await skipIntros(page);
    await page.goto('./');
    const n = await page.evaluate(() => [
      App.net.webrtc._candidates('v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n'),
      App.net.webrtc._candidates('v=0\r\na=candidate:1 1 udp 2113937151 abc.local 50000 typ host\r\n'),
    ]);
    expect(n).toEqual([0, 1]);
  });
});

/* One failed request (a time-out, an ad blocker, a server hiccup) marks the connection as down. Without a signed-in
   cloud account nothing else asks the network again, so the app has to check by itself that it is back. */
test('a single failed request does not leave the app offline', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./');
  await page.evaluate(() => App.link.fail());
  expect(await page.evaluate(() => App.link.up())).toBe(false);
  await expect.poll(() => page.evaluate(() => App.link.up()), { timeout: 15_000 }).toBe(true);
});

/* Some computers make Chrome say navigator.onLine = false while the internet works (Windows that thinks there is
   no internet, a VPN, a virtual network adapter). The app asks the network itself instead of believing that. */
test('a browser that wrongly says it is offline does not make the app offline', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false }));
  await skipIntros(page);
  await page.goto('./');
  await expect.poll(() => page.evaluate(() => App.link.up()), { timeout: 10_000 }).toBe(true);
  await expect(page.locator('.topbar').getByText('Offline', { exact: true })).toHaveCount(0);
});

/* An answer to a request sent before the connection dropped says nothing about now: it must not make the app think it is
   back online (then a name changed offline would be sent nowhere and counted as sent). */
test('a late answer from before the connection dropped does not bring the app back online', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./');
  let answer;
  const answered = new Promise((r) => { answer = r; });
  await page.route('**/slow-answer', async (route) => { await answered; await route.fulfill({ body: 'ok' }); });
  await page.evaluate(() => { window.__late = App.fetch('./slow-answer'); });
  await page.evaluate(() => App.link.fail());
  answer();
  await page.evaluate(() => window.__late);
  expect(await page.evaluate(() => App.link.up())).toBe(false);
});
