import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* Waddle Way: the generated road is always passable, and a round plays from the first hop to the end screen. */
const WW = () => document.querySelector('.ww-wrap').ww;

test('Waddle Way: every generated row can be crossed', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/waddle-way');
  await expect(page.locator('.ww-wrap canvas')).toBeVisible();
  const problems = await page.evaluate(`(() => {
    const w = (${WW})(), out = [], COLS = 9, L = 15;
    const free = (row) => row.type === 'grass' ? [...Array(COLS).keys()].filter((c) => !row.trees[c]) : row.type === 'pads' ? row.pads : null;
    for (let r = 0; r < 600; r++) {
      const row = w.rowAt(r), prev = r ? w.rowAt(r - 1) : null;
      const f = free(row);
      if (row.type === 'grass' && f.length < 3) out.push(r + ': grass with ' + f.length + ' free squares');
      const pf = prev && free(prev);
      if (f && pf && !f.some((c) => pf.includes(c))) out.push(r + ': no way up from row ' + (r - 1));
      if (row.type === 'pads' && !(prev && prev.type === 'river')) out.push(r + ': lily pads without a log row below');
      if (row.type === 'road') {
        const xs = row.lane.objs.map((o) => [o.off, o.len]).sort((a, b) => a[0] - b[0]);
        xs.forEach(([x, len], i) => { const next = xs[(i + 1) % xs.length][0] + (i + 1 === xs.length ? L : 0); if (next - (x + len) < 1.2) out.push(r + ': cars too close'); });
      }
    }
    return out;
  })()`);
  expect(problems).toEqual([]);
  expect(errors).toEqual([]);
});

test('Waddle Way: hop forward, score and reach the end screen', async ({ page }) => {
  test.setTimeout(90000);
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/waddle-way');
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await expect(page.locator('.ww-wrap canvas')).toBeVisible();
  expect(await page.evaluate(`(${WW})().state`)).toBe('ready');

  // the first up starts the round and hops; the start rows are grass, so it lands safely
  await page.keyboard.press('ArrowUp');
  await expect.poll(() => page.evaluate(`(${WW})().score`)).toBe(2);
  expect(await page.evaluate(`(${WW})().state`)).toBe('play');
  // down is blocked below the start
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => page.evaluate(`(${WW})().duck.row`)).toBe(0);

  // keep hopping up: sooner or later traffic, water or the creeping view ends the round
  for (let i = 0; i < 400; i++) {
    if (await page.locator('.modal').isVisible()) break;
    await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(140);
  }
  await expect(page.locator('.modal')).toBeVisible({ timeout: 30000 });
  expect(await page.evaluate(`(${WW})().state`)).toBe('over');
  expect(errors).toEqual([]);
});
