import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Arrow Out: every generated board can be cleared, no arrow ever points at a stone, a blocked block bumps and costs a
   life, and a round is won by tapping only free blocks (real clicks). */

async function open(page) {
  await skipIntros(page);
  await page.goto('./#/');
  await expect(page.locator('#app .topbar')).toBeVisible();
  await loadGames(page, ['arrow-out']);
}
async function mount(page, session) {
  await page.evaluate((session) => {
    window.__fin = null;
    App.shell.mount(App.byId['arrow-out'], document.getElementById('app'), Object.assign({ duel: { name: 'Rival', avatar: 'R', win: true, score: 1 } }, session, { onFinish: (o) => { window.__fin = o; } }));
  }, session);
  await expect(page.locator('.ao-board')).toBeVisible();
}
/** The board as the game shows it: -1 empty, -2 stone, 0..3 an arrow. */
const boardOf = (page) => page.evaluate(() => {
  const cells = [...document.querySelectorAll('.ao-c')], C = getComputedStyle(document.querySelector('.ao-grid')).gridTemplateColumns.split(' ').length;
  return { C, R: cells.length / C, g: cells.map((c) => (c.classList.contains('stone') ? -2 : c.querySelector('.ao-k:not([data-gone])') ? +c.querySelector('.ao-k:not([data-gone])').dataset.d : -1)) };
});

test('Arrow Out: boards can always be cleared and never point at a stone', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(() => {
    const { generate, ray, freeBlocks } = App.arrowOut, out = [];
    for (const [C, R, fill, stones] of [[4, 4, 0.55, 0], [6, 7, 0.8, 0], [8, 9, 0.9, 4], [8, 11, 0.97, 8], [3, 3, 0.4, 1]]) {
      for (let s = 1; s <= 10; s++) {
        const g = generate(App.makeRng(s), C, R, fill, stones), same = JSON.stringify(g) === JSON.stringify(generate(App.makeRng(s), C, R, fill, stones));
        const atStone = g.some((d, i) => d >= 0 && ray(g, C, R, i, d).hit >= 0 && (() => { let j = i; const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1]; for (;;) { const r = ((j / C) | 0) + DR[d], c = (j % C) + DC[d]; if (r < 0 || c < 0 || r >= R || c >= C) return false; j = r * C + c; if (g[j] === -2) return true; } })());
        const h = g.slice();
        let guard = 0;
        while (h.some((d) => d >= 0) && guard++ < 500) { const f = freeBlocks(h, C, R); if (!f.length) break; f.forEach((i) => { h[i] = -1; }); }
        out.push({ cleared: !h.some((d) => d >= 0), blocks: g.filter((d) => d >= 0).length, same, atStone });
      }
    }
    return out;
  });
  for (const x of r) { expect(x.cleared).toBe(true); expect(x.blocks).toBeGreaterThan(1); expect(x.same).toBe(true); expect(x.atStone).toBe(false); }
  expect(errors).toEqual([]);
});

test('Arrow Out: a blocked block bumps and costs a life; tapping free blocks clears the board', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await mount(page, { mode: 'duel', seed: 777, options: { lvl: 'easy' } });
  const lives = page.locator('.stat').nth(1);
  await expect(lives).toContainText('♥♥♥');
  let b = await boardOf(page);
  const blocked = await page.evaluate(({ g, C, R }) => g.findIndex((d, i) => d >= 0 && App.arrowOut.ray(g, C, R, i, d).hit >= 0), b);
  expect(blocked).toBeGreaterThanOrEqual(0);
  await page.locator('.ao-c').nth(blocked).click();
  await expect(lives).toContainText('♥♥♡');
  expect((await boardOf(page)).g[blocked]).toBe(b.g[blocked]); // it stayed
  // clear the board by tapping free blocks only
  for (let k = 0; k < 60 && !(await page.evaluate(() => window.__fin)); k++) {
    b = await boardOf(page);
    const free = await page.evaluate(({ g, C, R }) => App.arrowOut.freeBlocks(g, C, R), b);
    if (!free.length) break;
    await page.locator('.ao-c').nth(free[0]).click();
  }
  await expect.poll(() => page.evaluate(() => window.__fin && window.__fin.win), { timeout: 20000 }).toBe(true);
  const fin = await page.evaluate(() => window.__fin);
  expect(fin.data.bumps).toBe(1);
  expect(errors).toEqual([]);
});

test('Arrow Out: running out of lives loses the round', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await mount(page, { mode: 'duel', seed: 31, options: { lvl: 'normal' } });
  for (let k = 0; k < 3; k++) {
    const b = await boardOf(page);
    const blocked = await page.evaluate(({ g, C, R }) => g.findIndex((d, i) => d >= 0 && App.arrowOut.ray(g, C, R, i, d).hit >= 0), b);
    await page.locator('.ao-c').nth(blocked).click();
  }
  await expect.poll(() => page.evaluate(() => window.__fin && window.__fin.win), { timeout: 20000 }).toBe(false);
  expect(await page.evaluate(() => window.__fin.data.bumps)).toBe(3);
  expect(errors).toEqual([]);
});

test('arrow-out: endless levels are fixed, with a goal and stars, deep down too', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const info = await page.evaluate((id) => {
    const g = App.byId[id], c = g.levels.count, bad = [];
    for (const k of [1, 2, 3, 4, 5, 9, 10, 27, 100, 999]) {
      const a = App.levels.cfg(g, c + k), b = App.levels.cfg(g, c + k);
      if (JSON.stringify(a.options) !== JSON.stringify(b.options) || a.goal !== b.goal) bad.push(k + ': not the same twice');
      if (!a.goal || /—|undefined|NaN/.test(a.goal)) bad.push(k + ': bad goal ' + a.goal);
      if (!a.stars) bad.push(k + ': no stars');
      if (/NaN|null/.test(JSON.stringify(a.options))) bad.push(k + ': bad options ' + JSON.stringify(a.options));
    }
    return { endless: App.levels.endless(g), max: App.levels.max(g), bad };
  }, 'arrow-out');
  expect(info.endless).toBe(true);
  expect(info.max).toBe(Infinity);
  expect(info.bad).toEqual([]);
  expect(errors).toEqual([]);
});
