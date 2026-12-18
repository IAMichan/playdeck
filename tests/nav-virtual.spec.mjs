import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

// The app on the home screen of an iPhone or iPad forgets the camera and microphone at every change of the address
// (WebKit bug 215884), so there the screen's address lives in the app only (js/boot.js, App.nav). Forced on here with
// 'playdeck:nav:virtual'; the real address must never change while the app goes from screen to screen.

test('virtual address: screens, games and links work while the real address stays put', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.addInitScript(() => localStorage.setItem('playdeck:nav:virtual', 'true'));
  await page.goto('./#/');
  await page.waitForFunction(() => !!(window.App && App.shell && App.shell.go));
  const start = page.url();
  expect(await page.evaluate(() => App.nav.virtual)).toBe(true);

  // a game
  await page.evaluate(() => App.shell.go('#/lights-out'));
  await page.locator('.stage .lo button:enabled').first().waitFor();
  expect(await page.evaluate(() => App.nav.hash())).toBe('#/lights-out');
  expect(page.url()).toBe(start);

  // a link to a screen (one to the home screen)
  await page.evaluate(() => App.shell.go('#/settings'));
  await expect(page.locator('.settings-row').first()).toBeVisible();
  await page.evaluate(() => { const a = document.createElement('a'); a.href = '#/'; a.id = 'go-home'; a.textContent = 'Home'; a.style.cssText = 'position:fixed;top:0;left:0;z-index:99999'; document.body.appendChild(a); });
  await page.locator('#go-home').click();
  await expect.poll(() => page.evaluate(() => App.nav.hash())).toBe('#/');
  await expect(page.locator('.stage')).toHaveCount(0);
  expect(page.url()).toBe(start);

  // a reload (an update) comes back to the same screen
  await page.evaluate(() => App.shell.go('#/lights-out'));
  await page.locator('.stage .lo button:enabled').first().waitFor();
  await page.reload();
  await page.locator('.stage .lo button:enabled').first().waitFor();
  expect(page.url()).toBe(start);
  expect(errors).toEqual([]);
});

test('without it the address changes as always', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./#/');
  await page.waitForFunction(() => !!(window.App && App.shell && App.shell.go));
  expect(await page.evaluate(() => App.nav.virtual)).toBe(false);
  await page.evaluate(() => App.shell.go('#/lights-out'));
  await page.locator('.stage .lo button:enabled').first().waitFor();
  expect(new URL(page.url()).hash).toBe('#/lights-out');
  expect(await page.evaluate(() => App.nav.hash())).toBe('#/lights-out');
});
