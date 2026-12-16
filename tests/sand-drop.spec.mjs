import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Sand Drop: grains fall and slide, a band of one colour from wall to wall is found (and a broken one is not), blocks
   hit sand and walls, levels never run out, and a round plays to the end screen with the keyboard. */

async function open(page, hash = '#/sand-drop') {
  await skipIntros(page);
  await page.goto('./' + hash);
  await loadGames(page, ['sand-drop']);
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await expect(page.locator('.sdr-wrap canvas')).toBeVisible();
}

test('Sand Drop: grains fall, slide off slopes, and bands go from wall to wall', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(() => {
    const L = App.sandDrop, w = 8, hgt = 8, rnd = () => 0.3;
    const make = () => [new Uint8Array(w * hgt), new Uint8Array(w * hgt)];
    // one grain in the air falls to the floor
    let [g, n] = make();
    g[3] = 1;
    for (let i = 0; i < 20; i++) L.step(g, n, w, hgt, rnd);
    const fell = g[(hgt - 1) * w + 3] === 1 && g.reduce((a, v) => a + (v ? 1 : 0), 0) === 1;
    // a grain on top of another slides down beside it
    [g, n] = make();
    g[(hgt - 1) * w + 3] = 2; g[(hgt - 2) * w + 3] = 1;
    for (let i = 0; i < 5; i++) L.step(g, n, w, hgt, rnd);
    const slid = g[(hgt - 2) * w + 3] === 0 && (g[(hgt - 1) * w + 2] === 1 || g[(hgt - 1) * w + 4] === 1);
    // a full row of one colour is a band; a gap or another colour breaks it; a diagonal step still connects
    [g, n] = make();
    for (let x = 0; x < w; x++) g[(hgt - 1) * w + x] = 1;
    const full = L.bands(g, w, hgt).map((b) => b.length);
    g[(hgt - 1) * w + 4] = 2;
    const broken = L.bands(g, w, hgt).length;
    g[(hgt - 2) * w + 4] = 1;
    const corner = L.bands(g, w, hgt).map((b) => b.length);
    // a block (square of 2×2 grains per cell) hits the floor, a wall and sand
    [g, n] = make();
    const hitsFloor = L.hits(g, w, hgt, 2, 3, 0, 0, hgt - 4) === false && L.hits(g, w, hgt, 2, 3, 0, 0, hgt - 3) === true;
    const hitsWall = L.hits(g, w, hgt, 2, 3, 0, -1, 0) === true && L.hits(g, w, hgt, 2, 3, 0, w - 4, 0) === false && L.hits(g, w, hgt, 2, 3, 0, w - 3, 0) === true;
    g[(hgt - 1) * w] = 1;
    const hitsSand = L.hits(g, w, hgt, 2, 3, 0, 0, hgt - 4) === true;
    return { fell, slid, full, broken, corner, hitsFloor, hitsWall, hitsSand, pts: [L.points(300, 1), L.points(300, 2), L.points(3, 1)], shapes: L.SHAPES.length };
  });
  expect(r).toEqual({ fell: true, slid: true, full: [8], broken: 0, corner: [8], hitsFloor: true, hitsWall: true, hitsSand: true, pts: [30, 60, 1], shapes: 7 });
  expect(errors).toEqual([]);
});

test('Sand Drop: levels are fixed and never run out', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(() => {
    const g = App.byId['sand-drop'], bad = [];
    for (const n of [1, 10, 11, 20, 21, 30, 31, 33, 60, 999]) {
      const a = App.levels.cfg(g, n), b = App.levels.cfg(g, n);
      if (JSON.stringify(a.options) !== JSON.stringify(b.options) || a.goal !== b.goal) bad.push(n + ' differs');
      if (!a.goal || /undefined|NaN/.test(a.goal + JSON.stringify(a.options))) bad.push(n + ' bad ' + a.goal);
      if (!a.stars) bad.push(n + ' no stars');
    }
    return { bad, endless: App.levels.endless(g) };
  });
  expect(r).toEqual({ bad: [], endless: true });
  expect(errors).toEqual([]);
});

test('Sand Drop: drop blocks down the middle until the well is full', async ({ page }) => {
  test.setTimeout(90000);
  const errors = watchErrors(page);
  await open(page);
  await page.keyboard.press('ArrowDown'); // any game key starts
  await expect(page.locator('.sdr-wrap .overlay')).toHaveCount(0);
  for (let i = 0; i < 300; i++) {
    if (await page.locator('.modal').isVisible()) break;
    await page.keyboard.press(i % 5 === 0 ? 'ArrowUp' : 'Space');
    await page.waitForTimeout(60);
  }
  await expect(page.locator('.modal')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.modal')).toContainText(/The well is full|New best/);
  expect(errors).toEqual([]);
});
