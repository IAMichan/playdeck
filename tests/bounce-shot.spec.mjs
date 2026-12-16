import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* Bounce Shot: every generated stage is proved by the generator's own shots through the real simulation, playing
   those shots clears a level, and a run ends when the shots are gone with robots still standing. */
const BS = 'document.querySelector(".bs-wrap").bs';

async function open(page, hash = '#/bounce-shot') {
  await skipIntros(page);
  await page.goto('./' + hash);
  await expect(page.locator('.bs-wrap canvas')).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
}

test('Bounce Shot: generated stages are solvable in their shots, for every kind of stage', async ({ page }) => {
  test.setTimeout(90000);
  const errors = watchErrors(page);
  await open(page);
  const bad = await page.evaluate(`(() => {
    const bs = ${BS}, out = [];
    const kinds = [{ sol: 1, rob: 3, wood: 0, crate: 0, diag: 0 }, { sol: 2, rob: 4, wood: 1, crate: 0, diag: 0 }, { sol: 3, rob: 6, wood: 1, crate: 1, diag: 0 }, { sol: 3, rob: 8, wood: 1, crate: 1, diag: 1 }];
    let total = 0;
    kinds.forEach((o, k) => { for (let s = 1; s <= 25; s++) { const g = bs.gen(s * 7919 + k * 31, o); total++; if (g.down !== g.robots || g.par > o.sol || g.robots < 1) out.push(k + '/' + s + ': ' + JSON.stringify(g)); } });
    return { out: out.slice(0, 10), total };
  })()`);
  expect(bad.total).toBe(100);
  expect(bad.out).toEqual([]);
  expect(errors).toEqual([]);
});

test('Bounce Shot: the found shots clear a level, with three stars', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/bounce-shot/level/1');
  const angles = await page.evaluate(`${BS}.angles()`);
  for (const a of angles) {
    await expect.poll(() => page.evaluate(`${BS}.get().state`), { timeout: 10000 }).toMatch(/aim|over/);
    if ((await page.evaluate(`${BS}.get().state`)) === 'over') break;
    await page.evaluate(`(() => { const bs = ${BS}; bs.aim(${a}); bs.shoot(); })()`);
  }
  await expect(page.locator('.modal')).toBeVisible({ timeout: 15000 });
  const st = await page.evaluate(`${BS}.get()`);
  expect(st.left).toBe(0);
  expect(st.shots).toBeLessThanOrEqual(st.par);
  expect(errors).toEqual([]);
});

test('Bounce Shot: aiming by dragging and shooting by letting go, and a run ends when the shots are gone', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const cv = page.locator('.bs-wrap canvas');
  const box = await cv.boundingBox();
  const shots0 = await page.evaluate(`${BS}.get().shotsLeft`);
  // drag from the bottom middle up to the top corner and let go: one shot
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.6);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.15, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(`${BS}.get().shotsLeft`)).toBe(shots0 - 1);
  // the last shot misses (the robots are out of reach): the run is over
  await expect.poll(() => page.evaluate(`${BS}.get().state`), { timeout: 10000 }).toMatch(/aim|clear/);
  if ((await page.evaluate(`${BS}.get().state`)) === 'clear') await expect.poll(() => page.evaluate(`${BS}.get().state`), { timeout: 10000 }).toBe('aim');
  await page.evaluate(`(() => { const bs = ${BS}; bs.world().robots.forEach((r) => { if (!r.knocked) { r.x = -200; r.y = -200; r.on = null; } }); bs.setShots(1); bs.aim(-1.2); bs.shoot(); })()`);
  await expect(page.locator('.modal')).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate(`${BS}.get().state`)).toBe('over');
  expect(errors).toEqual([]);
});
