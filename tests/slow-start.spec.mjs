import { test, expect } from '@playwright/test';
import { skipIntros, stubVotes, watchErrors } from './helpers.mjs';

/* A slow connection: the loading screen before the start (index.html, js/boot.js) and the note beside a game that
   takes long to load (S.slowNote, js/shell/lazy.js). */
test.beforeEach(async ({ page }) => { await stubVotes(page); await skipIntros(page); });

/** Holds every request for a file until release() is called. */
async function hold(page, glob) {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  await page.route(glob, async (route) => { await gate; await route.continue(); });
  return release;
}

test('a slow start shows a loading screen, then a note, and the app once everything is in', async ({ page }) => {
  const errors = watchErrors(page);
  const release = await hold(page, '**/js/shell/main.js');
  await page.goto('./', { waitUntil: 'commit' });
  const boot = page.locator('#boot');
  await expect(boot).toBeVisible();
  await expect(boot.locator('.boot-msg [lang="en"]')).toHaveText('Loading Playdeck…');
  await expect(boot.locator('.boot-msg [lang="nl"]')).toBeHidden();
  await expect(boot.locator('.boot-slow')).toBeVisible({ timeout: 10_000 });
  await expect(boot.locator('.boot-retry')).toBeHidden();
  release();
  await expect(page.locator('#app .topbar')).toBeVisible();
  await expect(boot).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the loading screen is in Dutch for a Dutch player', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('playdeck:lang', '"nl"'));
  const release = await hold(page, '**/js/shell/main.js');
  await page.goto('./', { waitUntil: 'commit' });
  await expect(page.locator('#boot .boot-msg [lang="nl"]')).toBeVisible();
  await expect(page.locator('#boot .boot-msg [lang="nl"]')).toHaveText('Playdeck laden…');
  await expect(page.locator('#boot .boot-msg [lang="en"]')).toBeHidden();
  release();
  await expect(page.locator('#app .topbar')).toBeVisible();
});

test('a file of the app that does not arrive gives a message and a button that tries again', async ({ page }) => {
  await page.route('**/js/shell/main.js', (route) => route.abort('connectionfailed'));
  await page.goto('./');
  const boot = page.locator('#boot');
  await expect(boot.locator('.boot-fail')).toBeVisible({ timeout: 10_000 });
  await expect(boot.locator('.boot-msg')).toBeHidden();
  // the connection is back: Try again loads the app
  await page.unroute('**/js/shell/main.js');
  await boot.locator('.boot-retry').click();
  await expect(page.locator('#app .topbar')).toBeVisible();
  await expect(boot).toHaveCount(0);
});

test('a game that takes long to load says the connection is slow', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('#app .topbar')).toBeVisible();
  const release = await hold(page, '**/js/games/sudoku.js');
  await page.evaluate(() => App.go('#/sudoku'));
  await expect(page.locator('#app .loading-game')).toBeVisible();
  await expect(page.locator('#app .load-slow')).toBeVisible({ timeout: 10_000 });
  release();
  await expect(page.locator('#app .load-slow')).toHaveCount(0);
  await expect(page.locator('#app .loading-game')).toHaveCount(0);
});
