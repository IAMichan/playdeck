import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

// Replays of games that aren't board games: the shell records the stage (js/core/clip.js) and js/shell/replay.js
// plays it back (#/replay/clip/<id>).

async function finishRound(page) {
  await page.waitForFunction(() => !!window.App.clips);
  await page.evaluate(() => App.shell.current().ctx.finish({ win: true, score: 42 }));
  await expect(page.locator('.modal').getByRole('button', { name: 'Watch replay' })).toBeVisible();
  // recorded a little longer after the finish, then saved to IndexedDB
  await page.waitForFunction(() => App.clips.list().some((c) => c.size > 0), null, { timeout: 10000 });
}

test('a DOM game is recorded and plays back from the end screen', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/lights-out');
  const cells = page.locator('.stage button:enabled');
  await cells.first().waitFor();
  for (let k = 0; k < 4; k++) { await cells.nth(k * 3).click(); await page.waitForTimeout(150); }
  await finishRound(page);
  const clip = await page.evaluate(() => App.clips.list()[0]);
  expect(clip.g).toBe('lights-out');

  await page.locator('.modal').getByRole('button', { name: 'Watch replay' }).click();
  await expect(page).toHaveURL(/#\/replay\/clip\//);
  await expect(page.locator('.rp-clip')).toBeVisible();
  await expect(page.locator('.rp-clip button').first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => +document.querySelector('#app').dataset.time || 0), { timeout: 8000 }).toBeGreaterThan(300);
  // nothing in the recording can be clicked
  expect(await page.locator('.rp-clip').evaluate((el) => el.inert)).toBe(true);

  await page.goto('./#/replay');
  await expect(page.locator('.rp-item')).toHaveCount(1);
  await expect(page.locator('.rp-item')).toContainText('Lights Out');
  await page.locator('.rp-item').getByRole('button', { name: 'Delete' }).click();
  await expect(page.locator('.rp-item')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a canvas game is recorded as a video', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'MediaRecorder of a canvas is checked in Chromium');
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/snake');
  await page.locator('.stage canvas').first().waitFor();
  await page.waitForTimeout(2500);
  await finishRound(page);
  const clip = await page.evaluate(() => App.clips.load(App.clips.list()[0].id).then((c) => ({ segs: c.body.s.length, video: c.videos.filter(Boolean).map((v) => v.size) })));
  expect(clip.segs).toBeGreaterThan(0);
  expect(clip.video[0]).toBeGreaterThan(1000);
  await page.goto('./#/replay/clip/' + (await page.evaluate(() => App.clips.list()[0].id)));
  await expect(page.locator('.rp-clip video')).toHaveCount(1);
  expect(errors).toEqual([]);
});
