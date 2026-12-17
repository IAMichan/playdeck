import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* Draw the Road: every course has enough ink for the safe road over everything, and that road gets the car to the
   flag; without a road the car falls into the first gap and goes back to the start; ink runs out and Undo gives it
   back. */
const DR = 'document.querySelector(".dr-wrap").dr';

async function open(page, hash = '#/draw-road') {
  await skipIntros(page);
  await page.goto('./' + hash);
  await expect(page.locator('.dr-wrap canvas')).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
}
/* the safe road of the course, as points 10 px apart */
const SAFE = `(() => { const c = ${DR}.course(), pts = [];
  for (let i = 1; i < c.hull.length; i++) { const a = c.hull[i - 1], b = c.hull[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10);
    for (let k = 0; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
  pts.push(c.hull[c.hull.length - 1]); return pts; })()`;

test('Draw the Road: no road drops the car into the gap, the safe road takes it to the flag', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/draw-road/level/1');
  // no road: the car rolls off the start and goes back
  await page.locator('.dr-go').click();
  await expect.poll(() => page.evaluate(`${DR}.get().state`), { timeout: 10000 }).toBe('reset');
  await expect.poll(() => page.evaluate(`${DR}.get().state`), { timeout: 20000 }).toBe('draw');
  expect(await page.evaluate(`${DR}.get().tries`)).toBe(1);
  // the safe road fits in the ink pot and the car drives it to the flag
  await page.evaluate(`${DR}.draw(${SAFE})`);
  const st = await page.evaluate(`${DR}.get()`);
  expect(st.lines).toBe(1);
  expect(st.inkUsed).toBeLessThanOrEqual(st.INK);
  await page.locator('.dr-go').click();
  await expect(page.locator('.modal')).toBeVisible({ timeout: 20000 });
  expect(await page.evaluate(`${DR}.get().won`)).toBe(true);
  expect(errors).toEqual([]);
});

test('Draw the Road: the ink runs out, Undo gives it back, and drawing with the mouse makes a road', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const cv = page.locator('.dr-wrap canvas');
  const box = await cv.boundingBox();
  // a drag across the canvas draws one line
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.35, { steps: 8 });
  await page.mouse.up();
  let st = await page.evaluate(`${DR}.get()`);
  expect(st.lines).toBe(1);
  expect(st.inkUsed).toBeGreaterThan(50);
  // scribble far more than the pot holds: it stops at empty
  await page.evaluate(`(() => { const pts = []; for (let i = 0; i < 200; i++) pts.push([20 + (i % 2) * 400, 40 + i]); ${DR}.draw(pts); })()`);
  st = await page.evaluate(`${DR}.get()`);
  expect(st.lines).toBe(2);
  expect(Math.round(st.inkUsed)).toBe(st.INK);
  // Undo takes back the last line and its ink
  await page.locator('.dr-tools .btn', { hasText: /Undo/ }).click();
  st = await page.evaluate(`${DR}.get()`);
  expect(st.lines).toBe(1);
  expect(st.inkUsed).toBeLessThan(st.INK);
  await page.locator('.dr-tools .btn', { hasText: /Clear/ }).click();
  expect(await page.evaluate(`${DR}.get().lines`)).toBe(0);
  expect(await page.evaluate(`${DR}.get().inkUsed`)).toBe(0);
  expect(errors).toEqual([]);
});
