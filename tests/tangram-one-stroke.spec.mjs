import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Tangram and One Stroke: hints alone finish a level (so the stored solutions are right), One Stroke's keyboard drawing
   follows the rules, and a level is the same puzzle every time. */

async function open(page, hash) {
  await skipIntros(page);
  await page.addInitScript(() => ['tangram', 'one-stroke'].forEach((id) => localStorage.setItem('playdeck:tut:' + id, '1')));
  await page.goto('./' + hash);
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
}

/* Hint stays in the top bar on every screen (js/shell/assist.js), also on a phone where More (⋯) holds the rest: so
   press it there, not through gameButton, which looks in the More menu whenever More shows. */
const hint = (page) => page.locator('.game-top .tb-hint').click();

test('tangram: hints alone complete the first level and the last level', async ({ page }) => {
  const errors = watchErrors(page);
  for (const n of [1, 43]) {
    await skipIntros(page);
    await page.goto('./#/');
    await loadGames(page, ['tangram']);
    await page.evaluate((n) => { const d = {}; for (let i = 1; i <= n; i++) d[i] = 1; App.profile.set('lv:tangram', d); }, n);
    await open(page, `#/tangram/level/${n}`);
    await expect(page.locator('.tg-board')).toBeVisible();
    for (let i = 0; i < 7; i++) {
      await expect(page.locator('.tg-board')).not.toHaveClass(/won/);
      await hint(page);
    }
    await expect(page.locator('.tg-board')).toHaveClass(/won/);
    await expect(page.locator('.modal')).toContainText(`Level ${n} passed`, { timeout: 20000 });
  }
  expect(errors).toEqual([]);
});

test('one stroke: hints draw the whole line on a level, arrows only step to open neighbours', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/one-stroke/level/1');
  const svg = page.locator('.os-board svg');
  await expect(svg).toBeVisible();
  const count = async () => +(await svg.getAttribute('aria-label')).match(/^(\d+) of/)[1];
  const total = +(await svg.getAttribute('aria-label')).match(/of (\d+)/)[1];
  expect(await count()).toBe(1);
  // the keyboard: every arrow either adds one square, steps back, or does nothing; never more than one square
  await page.locator('.os-board').focus();
  for (const k of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowRight']) {
    const before = await count();
    await page.keyboard.press(k);
    expect(Math.abs((await count()) - before)).toBeLessThanOrEqual(1);
  }
  await page.keyboard.press('Escape');
  await expect.poll(count).toBe(1);
  for (let i = 0; i < total && !(await page.locator('.os-board.won').count()); i++) await hint(page);
  await expect(page.locator('.os-board')).toHaveClass(/won/);
  expect(await count()).toBe(total);
  await expect(page.locator('.modal')).toContainText('Level 1 passed', { timeout: 20000 });
  expect(errors).toEqual([]);
});

test('one stroke: a level is the same puzzle every time', async ({ page }) => {
  await open(page, '#/one-stroke/level/1');
  const a = await page.locator('.os-board svg').innerHTML();
  await page.reload();
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  expect(await page.locator('.os-board svg').innerHTML()).toBe(a);
});
