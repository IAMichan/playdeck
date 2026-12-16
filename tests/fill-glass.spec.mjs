import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Fill the Glass: volume and water level match for every glass shape, a glass filled into the band scores, too much
   overflows and costs a life, real pouring lands water in the glass, a level is won, and the endless levels are fixed. */
const FG = () => document.querySelector('.fg-wrap').fg;

async function open(page, hash = '#/fill-glass') {
  await skipIntros(page);
  await page.goto('./' + hash);
  await expect(page.locator('.fg-wrap canvas')).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
}
const waitPour = (page) => expect.poll(() => page.evaluate(`(${FG})().state`), { timeout: 8000 }).toBe('pour');
/** Fills the current glass to a share of its band (0 = bottom of the band, 0.5 = the middle, 1 = the top). */
const fillBand = (page, k) => page.evaluate(`(() => { const a = (${FG})(), gl = a.glasses[a.cur], [lo, hi] = a.band(gl); return a.fill(a.volOf(gl.kind, (lo + (hi - lo) * ${k}) * gl.s.gh)); })()`);

test('Fill the Glass: volume and water level agree for every glass', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const bad = await page.evaluate(`(() => {
    const a = (${FG})(), out = [];
    for (const kind of ['tumbler', 'mug', 'pint', 'wine', 'flute', 'vase', 'cone', 'jar']) {
      let last = -1;
      for (let h = 0; h <= 150; h += 2.5) {
        const v = a.volOf(kind, h), back = a.levelOf(kind, v);
        if (v < last) out.push(kind + ': volume goes down at ' + h);
        last = v;
        if (h < 85 && Math.abs(back - h) > 0.01) out.push(kind + ': ' + h + ' comes back as ' + back);
      }
    }
    return out;
  })()`);
  expect(bad).toEqual([]);
  expect(errors).toEqual([]);
});

test('Fill the Glass: the band scores, too little or an overflow costs a life', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.keyboard.press('Space');
  await waitPour(page);
  expect(await fillBand(page, 0.5)).toBe(true);
  await expect.poll(() => page.evaluate(`(${FG})().filled`)).toBe(1);
  expect(await page.evaluate(`(${FG})().points`)).toBe(20);
  await waitPour(page);
  expect(await fillBand(page, 0.95)).toBe(true);
  await expect.poll(() => page.evaluate(`(${FG})().filled`)).toBe(2);
  const p2 = await page.evaluate(`(${FG})().points`);
  expect(p2).toBeGreaterThan(20);
  expect(p2).toBeLessThan(40);
  // far too little
  await waitPour(page);
  expect(await page.evaluate(`(${FG})().fill(5)`)).toBe(true);
  await expect.poll(() => page.evaluate(`(${FG})().missed`)).toBe(1);
  // an overflow
  await waitPour(page);
  await page.evaluate(`(() => { const a = (${FG})(); a.fill(a.glasses[a.cur].cap + 2000); })()`);
  await expect.poll(() => page.evaluate(`(${FG})().missed`)).toBe(2);
  expect(await page.evaluate(`(${FG})().lives`)).toBe(1);
  expect(errors).toEqual([]);
});

test('Fill the Glass: holding pours water that lands in the glass', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.keyboard.press('Space');
  await waitPour(page);
  await page.keyboard.down('Space');
  await expect.poll(() => page.evaluate(`(${FG})().glasses[0].vol`)).toBeGreaterThan(0);
  await page.keyboard.up('Space');
  await expect.poll(() => page.evaluate(`(() => { const a = (${FG})(); return a.filled + a.missed; })()`), { timeout: 8000 }).toBe(1);
  expect(await page.evaluate(`(${FG})().glasses[0].res`)).toMatch(/ok|low|high|over/);
  expect(errors).toEqual([]);
});

test('Fill the Glass: filling every glass passes level 1', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/fill-glass/level/1');
  await page.locator('.fg-wrap').click();
  for (let i = 0; i < 3; i++) { await waitPour(page); await fillBand(page, 0.5); await expect.poll(() => page.evaluate(`(${FG})().filled`)).toBe(i + 1); }
  await expect(page.locator('.modal')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('.modal')).toContainText(/You filled 3 glasses|Je vulde 3 glazen/);
  expect(errors).toEqual([]);
});

test('Fill the Glass: endless levels are fixed, with a goal and stars', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['fill-glass']);
  const bad = await page.evaluate(() => {
    const g = App.byId['fill-glass'], c = g.levels.count, out = [];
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
