import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Stick Span: a stick on the centre mark crosses with a perfect bonus, a short stick drops the walker, every pillar
   fits on the screen (swinging ones too), a level is won at its goal, and the endless levels are fixed. */
const SS = () => document.querySelector('.ssp-wrap').ssp;

async function open(page, hash = '#/stick-span') {
  await skipIntros(page);
  await page.goto('./' + hash);
  await expect(page.locator('.ssp-wrap canvas')).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
}
/** Drops a stick that ends `off` px from the centre of the next pillar, and waits until the walker is ready again. */
async function drop(page, off = 0) {
  await expect.poll(() => page.evaluate(`(${SS})().state`)).toMatch(/ready|aim/);
  await page.evaluate(`(() => { const a = (${SS})(), n = a.pillars[a.cur + 1]; a.drop(n.x + n.w / 2 - a.anchor + ${off}); })()`);
}

test('Stick Span: a perfect stick crosses with a bonus, a short one drops the walker', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await drop(page);
  await expect.poll(() => page.evaluate(`(${SS})().crossed`)).toBe(1);
  expect(await page.evaluate(`[(${SS})().perfects, (${SS})().score]`)).toEqual([1, 2]);
  // the edge of the next pillar but not the mark: a point, no bonus
  await drop(page, -0.5 * (await page.evaluate(`(() => { const a = (${SS})(); return a.pillars[a.cur + 1].w; })()`)) + 2);
  await expect.poll(() => page.evaluate(`(${SS})().crossed`)).toBe(2);
  expect(await page.evaluate(`[(${SS})().perfects, (${SS})().score]`)).toEqual([1, 3]);
  // far too short: into the gap and the end screen
  await expect.poll(() => page.evaluate(`(${SS})().state`)).toBe('aim');
  await page.evaluate(`(${SS})().drop(4)`);
  await expect(page.locator('.modal')).toBeVisible({ timeout: 10000 });
  expect(await page.evaluate(`(${SS})().state`)).toBe('dead');
  await expect(page.locator('.modal')).toContainText('3');
  expect(errors).toEqual([]);
});

test('Stick Span: every next pillar fits on the screen, also narrow and swinging', async ({ page }) => {
  test.setTimeout(90000);
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./');
  await page.waitForFunction(() => window.App && App.profile);
  await loadGames(page, ['stick-span']);
  await page.evaluate(() => { const d = {}; for (let i = 1; i <= 45; i++) d[i] = 3; App.profile.set('lv:stick-span', d); });
  await open(page, '#/stick-span/level/40');
  for (let i = 0; i < 12; i++) {
    await drop(page);
    const r = await page.evaluate(`(() => { const a = (${SS})(), n = a.pillars[a.cur + 1]; return { gap: n.x - a.anchor, right: n.base + n.w + n.amp - a.anchor, w: n.w }; })()`);
    expect(r.w).toBeGreaterThanOrEqual(16);
    expect(r.right).toBeLessThanOrEqual(360 - 12 - 108 + 0.5);
  }
  expect(errors).toEqual([]);
});

test('Stick Span: reaching the goal passes level 1', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/stick-span/level/1');
  for (let i = 0; i < 4; i++) await drop(page);
  await expect(page.locator('.modal')).toBeVisible({ timeout: 10000 });
  expect(await page.evaluate(`(${SS})().state`)).toBe('won');
  expect(errors).toEqual([]);
});

test('Stick Span: endless levels are fixed, with a goal and stars', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['stick-span']);
  const bad = await page.evaluate(() => {
    const g = App.byId['stick-span'], c = g.levels.count, out = [];
    for (const k of [1, 2, 3, 4, 10, 100, 999]) {
      const a = App.levels.cfg(g, c + k), b = App.levels.cfg(g, c + k);
      if (JSON.stringify(a.options) !== JSON.stringify(b.options) || a.goal !== b.goal) out.push(k + ': not the same');
      if (!a.goal || /undefined|NaN/.test(a.goal + JSON.stringify(a.options)) || !a.stars) out.push(k + ': ' + a.goal);
    }
    return out;
  });
  expect(bad).toEqual([]);
  expect(errors).toEqual([]);
});
