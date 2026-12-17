import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* Bottle Flip: every next surface is within reach, a throw at the right speed lands upright on it (a perfect), and a
   throw far too short topples the bottle and ends the round. */
const BF = () => document.querySelector('.bf-wrap').bf;

async function open(page, hash = '#/bottle-flip') {
  await skipIntros(page);
  await page.goto(`./${hash}`);
  await expect(page.locator('.bf-wrap canvas')).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
}

/** The speed that lands the bottle on the middle of the next surface. */
const ideal = `(() => { const f = (${BF})(), s = f.surfs[f.cur + 1]; return f.speedFor((s.x0 + s.x1) / 2 - f.B.x, f.B.y - (s.top - f.BH / 2), f.G); })()`;

test('Bottle Flip: thrown at the right speed, the bottle lands upright on surface after surface', async ({ page }) => {
  test.setTimeout(120000);
  const errors = watchErrors(page);
  await open(page);
  let score = 0;
  for (let i = 1; i <= 6; i++) {
    const v = await page.evaluate(ideal);
    const r = await page.evaluate(`(() => { const f = (${BF})(); return { v: ${v}, ok: f.reachable(f.B.x, f.B.y, f.surfs[f.cur + 1], f.G, f.VMIN, f.VMAX), min: f.VMIN, max: f.VMAX }; })()`);
    expect(r.v).toBeGreaterThan(r.min);
    expect(r.v).toBeLessThan(r.max);
    await page.evaluate(`(${BF})().throwAt(${v})`);
    await expect.poll(() => page.evaluate(`(${BF})().state`), { timeout: 20000 }).toBe('rest');
    expect(await page.evaluate(`(${BF})().cur`)).toBe(i);
    const s = await page.evaluate(`(${BF})().score`);
    expect(s - score).toBeGreaterThanOrEqual(2); // a perfect: a point and the combo
    score = s;
  }
  expect(errors).toEqual([]);
});

test('Bottle Flip: a throw far too short topples the bottle and ends the round', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.evaluate(`(() => { const f = (${BF})(); f.throwAt(f.VMIN); })()`);
  await expect(page.locator('.modal')).toBeVisible({ timeout: 10000 });
  expect(await page.evaluate(`(${BF})().state`)).toBe('over');
  expect(await page.evaluate(`(${BF})().landed`)).toBe(0);
  expect(errors).toEqual([]);
});

test('Bottle Flip: hold and let go throws the bottle', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.keyboard.down('Space');
  await page.waitForTimeout(500);
  await page.keyboard.up('Space');
  await expect.poll(() => page.evaluate(`(${BF})().state`)).toMatch(/fly|settle|fall|over/);
  expect(errors).toEqual([]);
});
