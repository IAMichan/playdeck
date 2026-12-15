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
  // the board's own lights: the free play banner above it (with its 'To level 1' button) can drop in a moment later
  const cells = page.locator('.stage .lo button:enabled');
  await cells.first().waitFor();
  for (let k = 0; k < 4; k++) { await cells.nth(k * 3).click(); await page.waitForTimeout(150); }
  await finishRound(page);
  const clip = await page.evaluate(() => App.clips.list()[0]);
  expect(clip.g).toBe('lights-out');

  await page.locator('.modal').getByRole('button', { name: 'Watch replay' }).click();
  await expect(page).toHaveURL(/#\/replay\/clip\//);
  await expect(page.locator('.rp-clip')).toBeVisible();
  await expect(page.locator('.rp-clip button').first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => +document.querySelector('.rp-player').dataset.time || 0), { timeout: 8000 }).toBeGreaterThan(300);
  // nothing in the recording can be clicked
  expect(await page.locator('.rp-clip').evaluate((el) => el.inert)).toBe(true);

  await page.goto('./#/replay');
  await expect(page.locator('.rp-item')).toHaveCount(1);
  await expect(page.locator('.rp-item')).toContainText('Lights Out');
  // deleting asks first: Cancel keeps it, Delete removes it
  await page.locator('.rp-item').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('heading', { name: 'Delete this replay?' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('.rp-item')).toHaveCount(1);
  await page.locator('.rp-item').getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).last().click();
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

test('taps, keys and typing are recorded and shown in the replay', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/lights-out');
  const cells = page.locator('.stage .lo button:enabled');
  await cells.first().waitFor();
  await page.waitForFunction(() => !!window.App.clips);
  await cells.nth(0).click();
  await page.keyboard.press('ArrowRight');
  // a field in the stage: typing changes its value, not the DOM, and must still be in the recording
  await page.evaluate(() => document.querySelector('.stage').append(Object.assign(document.createElement('input'), { className: 'clip-test' })));
  await page.locator('.stage input.clip-test').pressSequentially('hoi', { delay: 60 });
  await page.waitForTimeout(200);
  await cells.nth(3).click();
  await finishRound(page);
  const clip = await page.evaluate(() => App.clips.load(App.clips.list()[0].id).then((c) => ({
    downs: c.body.i.filter((e) => e[1] === 'd').length,
    keys: c.body.i.filter((e) => e[1] === 'k').map((e) => e[2]),
    typed: c.body.f.some((f) => /value="hoi"/.test(f[1]) && /data-clip-focus/.test(f[1])),
  })));
  expect(clip.downs).toBeGreaterThanOrEqual(1);
  expect(clip.keys).toEqual(expect.arrayContaining(['→', 'H', 'O', 'I']));
  expect(clip.typed).toBe(true);

  await page.goto('./#/replay/clip/' + (await page.evaluate(() => App.clips.list()[0].id)));
  await expect(page.locator('.rp-clip')).toBeVisible();
  await expect.poll(() => page.locator('.rp-cursor').evaluate((el) => +getComputedStyle(el).opacity), { timeout: 8000 }).toBeGreaterThan(0);
  await expect.poll(() => page.locator('.rp-key').count(), { timeout: 8000 }).toBeGreaterThan(0);
  // back to the start on the time line, and playing again (a short round may have ended by now)
  await page.locator('.rp-scrub').fill('0');
  if (await page.locator('.rp-play[aria-label="Play"]').count()) await page.locator('.rp-play').click();
  await expect.poll(() => page.evaluate(() => +document.querySelector('.rp-player').dataset.time || 0), { timeout: 8000 }).toBeGreaterThan(300);
  expect(errors).toEqual([]);
});


test('the referee: during a round, look back with the game paused, then play on', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/lights-out');
  const cells = page.locator('.stage .lo button:enabled');
  await cells.first().waitFor();
  await page.waitForFunction(() => !!window.App.clips);
  for (let k = 0; k < 3; k++) { await cells.nth(k * 2).click(); await page.waitForTimeout(250); }
  await page.getByRole('button', { name: 'Referee: look back at what just happened' }).click();
  const modal = page.locator('.rf-modal');
  await expect(modal).toBeVisible();
  await expect(modal).toContainText('the game is paused');
  expect(await page.evaluate(() => App.shell.current().ctx.held)).toBe(true);
  await expect(modal.locator('.rp-clip')).toBeVisible();
  await expect(modal.locator('.rp-clip button').first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => +document.querySelector('.rf-modal .rp-player').dataset.time || 0), { timeout: 8000 }).toBeGreaterThan(200);
  await modal.getByRole('button', { name: 'Play on' }).click();
  await expect(modal).toHaveCount(0);
  expect(await page.evaluate(() => App.shell.current().ctx.held)).toBe(false);
  // the round goes on being recorded, and its clip at the end has everything
  await cells.nth(1).click();
  await finishRound(page);
  expect(errors).toEqual([]);
});

test('the referee pauses a canvas game loop and plays its video so far @chromium-only', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'MediaRecorder of a canvas is checked in Chromium');
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/snake');
  await page.locator('.stage canvas').first().waitFor();
  await page.waitForFunction(() => !!window.App.clips);
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: 'Referee: look back at what just happened' }).click();
  const modal = page.locator('.rf-modal');
  await expect(modal.locator('.rp-clip video')).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => +document.querySelector('.rf-modal .rp-player').dataset.time || 0), { timeout: 8000 }).toBeGreaterThan(500);
  await page.keyboard.press('Escape');
  await expect(modal).toHaveCount(0);
  expect(await page.evaluate(() => App.shell.current().ctx.held)).toBe(false);
  expect(errors).toEqual([]);
});

test('the referee of a board game shows the moves so far', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/tic-tac-toe/level/1');
  await page.waitForFunction(() => !!(App.shell.current() && App.shell.current().ctx.referee));
  await page.locator('.ttt.board button').first().click();
  await page.waitForFunction(() => App.shell.current().ctx.referee().m.length > 0);
  await page.getByRole('button', { name: 'Referee: look back at what just happened' }).click();
  const modal = page.locator('.rf-modal');
  await expect(modal.locator('.rp-board')).toBeVisible();
  await expect(modal.locator('.rp-actions')).toHaveCount(0);
  await expect(modal.locator('.rp-msg')).toContainText('This is where the game is now', { timeout: 8000 });
  await modal.getByRole('button', { name: 'Play on' }).click();
  await expect(modal).toHaveCount(0);
  expect(errors).toEqual([]);
});
