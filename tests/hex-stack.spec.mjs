import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Hex Stack: equal top tiles slide together, ten of a kind clear in a chain, a mixed stack gets uncovered onto a pure
   one, new stacks come from the seed, the levels never run out, and a level plays to the end screen with real taps. */

async function open(page, hash = '#/hex-stack') {
  await skipIntros(page);
  await page.goto('./' + hash);
  await loadGames(page, ['hex-stack']);
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await expect(page.locator('.hs-wrap canvas')).toBeVisible();
}

test('Hex Stack: sliding together, clearing ten and chains', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(() => {
    const L = App.hexStack, cells = L.board(2), nb = L.neighbours(cells);
    const mid = cells.findIndex(([q, r]) => !q && !r);
    const fresh = () => cells.map(() => []);
    // five reds next to five new reds: ten of a kind, cleared, both cells empty
    let s = fresh();
    const n0 = nb[mid][0];
    s[n0] = [0, 0, 0, 0, 0]; s[mid] = [0, 0, 0, 0, 0];
    const ev1 = L.resolve(s, nb, mid, 10);
    const a = { ev: ev1.map((e) => e.t + e.n), empty: !s[mid].length && !s[n0].length };
    // a mixed new stack onto a pure neighbour: its top run moves away and uncovers blue
    s = fresh();
    s[n0] = [2, 2]; s[mid] = [1, 2, 2];
    const ev2 = L.resolve(s, nb, mid, 10);
    const b = { ev: ev2.map((e) => [e.t, e.from === mid, e.to === n0, e.n]), mid: s[mid], n0: s[n0] };
    // a clear uncovers a colour that slides on, and clears again: a chain of two
    s = fresh();
    const n1 = nb[mid][1];
    s[n0] = [3, 3, 3, 3, 3, 3, 3, 3, 3]; s[n1] = [4, 4, 4, 4, 4, 4, 4]; s[mid] = [4, 4, 4, 3];
    const ev3 = L.resolve(s, nb, mid, 10);
    const c = { clears: ev3.filter((e) => e.t === 'clear').map((e) => [e.n, e.chain]), left: s.reduce((n, x) => n + (x ? x.length : 0), 0) };
    // a blocked cell (null) never takes part
    s = fresh(); s[n0] = null; s[mid] = [0];
    const d = L.resolve(s, nb, mid, 10).length;
    // the stacks from a seed: the same twice, 2 to 6 tiles, only the colours asked for
    const gen = (seed) => { const g = App.makeRng(seed); return Array.from({ length: 60 }, () => L.stack(g, 4, 6)); };
    const x = gen(7), y = gen(7), flat = x.flat();
    return { a, b, c, d, same: JSON.stringify(x) === JSON.stringify(y), sizes: x.every((t) => t.length >= 2 && t.length <= 6), cols: flat.every((v) => v >= 0 && v < 4), pts: L.points(10, 2), colours: [L.colours(0, 6), L.colours(30, 6), L.colours(999, 6)] };
  });
  expect(r.a).toEqual({ ev: ['move5', 'clear10'], empty: true });
  expect(r.b).toEqual({ ev: [['move', true, true, 2]], mid: [1], n0: [2, 2, 2, 2] });
  expect(r.c.clears).toEqual([[10, 1], [10, 2]]);
  expect(r.c.left).toBe(0);
  expect(r.d).toBe(0);
  expect(r).toMatchObject({ same: true, sizes: true, cols: true, pts: 20, colours: [3, 4, 6] });
  expect(errors).toEqual([]);
});

test('Hex Stack: levels are fixed and never run out', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(() => {
    const g = App.byId['hex-stack'], bad = [];
    for (const n of [1, 10, 11, 20, 21, 30, 31, 32, 40, 100, 1000]) {
      const a = App.levels.cfg(g, n), b = App.levels.cfg(g, n);
      if (JSON.stringify(a.options) !== JSON.stringify(b.options) || a.goal !== b.goal) bad.push(n + ' differs');
      if (!a.goal || /undefined|NaN/.test(a.goal + JSON.stringify(a.options))) bad.push(n + ' bad ' + a.goal);
      if (!a.stars) bad.push(n + ' no stars');
    }
    return { bad, endless: App.levels.endless(g), max: App.levels.max(g) };
  });
  expect(r).toEqual({ bad: [], endless: true, max: Infinity });
  expect(errors).toEqual([]);
});

test('Hex Stack: tap a stack and a cell, again and again, until the level ends', async ({ page }) => {
  test.setTimeout(90000);
  const errors = watchErrors(page);
  await open(page, '#/hex-stack/level/1');
  const cv = page.locator('.hs-wrap canvas');
  const box = await cv.boundingBox();
  const k = box.width / 360, at = (x, y) => [box.x + x * k, box.y + y * k];
  // the cells in the canvas (as in the game: radius 42, squashed to 76 %)
  const S = 42, KY = 0.76, CY = 82 + Math.sqrt(3) * S * 2.5 * KY, cells = [];
  for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) if (Math.abs(q + r) <= 2) cells.push([180 + S * 1.5 * q, CY + S * Math.sqrt(3) * (r + q / 2) * KY]);
  const stacks = () => page.locator('.g-bar').innerText();
  const before = await stacks();
  for (let i = 0; i < 120 && !(await page.locator('.modal').isVisible()); i++) {
    await page.mouse.click(...at([66, 180, 294][i % 3], 480));
    await page.mouse.click(...at(...cells[(i * 7) % cells.length]));
    await page.waitForTimeout(i % 3 === 2 ? 600 : 60);
  }
  expect(await stacks()).not.toBe(before);
  await expect(page.locator('.modal')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.modal')).toContainText(/passed|full|Level/);
  expect(errors).toEqual([]);
});
