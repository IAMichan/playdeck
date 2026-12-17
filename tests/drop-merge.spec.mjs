import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Drop Merge: landing, melting (two double, three four times), chains, full columns; the keyboard; a level won and a
   free game played until the well is full, with real clicks. */

async function open(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await skipIntros(page);
  await page.goto('./#/');
  await expect(page.locator('#app .topbar')).toBeVisible();
  await loadGames(page, ['drop-merge']);
}
async function mount(page, session) {
  await page.evaluate((session) => {
    window.__fin = null;
    App.shell.mount(App.byId['drop-merge'], document.getElementById('app'), Object.assign({}, session, { onFinish: (o) => { window.__fin = o; } }));
  }, session);
  await expect(page.locator('.dm-col').first()).toBeVisible();
}

test('Drop Merge rules: blocks land, equal ones melt into the landed block, chains follow, full columns refuse', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const { drop } = App.dropMergeRules;
    const C = 3, E = () => new Array(9).fill(0); // 3 columns, 3 rows (row 0 is the top)
    const land = drop(E(), C, 1, 2);
    const two = drop(Object.assign(E(), { 7: 2 }), C, 1, 2); // a 4 on a 4
    const three = drop(Object.assign(E(), { 3: 3, 6: 1, 5: 3, 8: 1, 7: 1 }), C, 1, 3); // an 8 between two 8s, on a 2
    const chain = drop(Object.assign(E(), { 6: 2, 7: 1 }), C, 1, 1); // 2 on a 2 → 4 next to a 4 → 8
    const fullEq = drop(Object.assign(E(), { 1: 3, 4: 2, 7: 1 }), C, 1, 3);
    const fullNo = drop(Object.assign(E(), { 1: 3, 4: 2, 7: 1 }), C, 1, 2);
    return {
      land: [land.land, land.grid[7], land.pts], two: [two.grid[7], two.grid[4], two.pts],
      three: [three.grid[4], three.grid[3], three.grid[5], three.steps[0].from.length],
      chain: [chain.chain, chain.grid.filter(Boolean), chain.pts], fullEq: [fullEq.grid[1], fullEq.chain], fullNo,
    };
  });
  expect(r.land).toEqual([7, 2, 0]);
  expect(r.two).toEqual([3, 0, 8]);
  expect(r.three).toEqual([5, 0, 0, 2]);
  expect(r.chain).toEqual([2, [3], 4 + 16]);
  expect(r.fullEq).toEqual([4, 1]);
  expect(r.fullNo).toBeNull();
});

test('Drop Merge: arrows and Space drop in the chosen column', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await mount(page, { mode: 'solo', seed: 31 });
  const col = await page.evaluate(() => App.shell.current().ctx.load().col);
  await page.locator('.dm-goal').click();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press(' ');
  await settled(page, 0);
  const st = await page.evaluate(() => App.shell.current().ctx.load());
  expect(st.col).toBe(Math.min(4, col + 2));
  expect(st.grid.filter(Boolean).length).toBe(1);
  await page.keyboard.press('1');
  await settled(page, 1);
  expect(await page.evaluate(() => App.shell.current().ctx.load().col)).toBe(0);
  expect(errors).toEqual([]);
});

/** Waits until a drop has landed and settled: the next block waits on top again, or the game is over. Checks every
    frame: with the escalating pauses of expect.poll a game of a hundred drops took most of the test's time on a slow
    runner, and ran out of it. */
const settled = (page, before) => page.waitForFunction((before) => !!document.querySelector('.dm-board .overlay') || (App.shell.current().ctx.load()?.drops !== before && !!document.querySelector('.dm-t.hover')), before, { polling: 'raf', timeout: 15_000 });

/** Drops in the column where the block scores most, or with fill where it melts least, to fill the well fast (the first
    column that takes it played some 270 drops, too many for a slow runner). False when the game is over. */
async function dropOne(page, fill) {
  const { c, before } = await page.evaluate((fill) => {
    const st = App.shell.current().ctx.load();
    if (!st || window.__fin || document.querySelector('.dm-board .overlay')) return { c: -1 }; // over
    const { drop } = App.dropMergeRules;
    let best = -1, bs = -1e9;
    for (let c = 0; c < st.C; c++) {
      const r = drop(st.grid, st.C, c, st.queue[0]);
      if (!r) continue;
      const n = r.grid.filter(Boolean).length, sc = fill ? n * 1e6 - r.pts : r.pts - n * 3;
      if (sc > bs) { bs = sc; best = c; }
    }
    return { c: best, before: st.drops };
  }, fill);
  if (c < 0) return false;
  await page.locator(`.dm-col[data-c="${c}"]`).click();
  await settled(page, before);
  return true;
}

test('Drop Merge: a level is won with real clicks, and a free game ends when the well is full', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await open(page);
  await mount(page, { mode: 'level', level: 1, seed: 8, options: { goal: 5 } });
  for (let k = 0; k < 150; k++) if (!(await dropOne(page, false))) break;
  await expect.poll(() => page.evaluate(() => window.__fin)).not.toBeNull();
  let fin = await page.evaluate(() => window.__fin);
  expect(fin.win).toBe(true);
  expect(fin.data.top).toBeGreaterThanOrEqual(5);

  await mount(page, { mode: 'solo', seed: 12 });
  for (let k = 0; k < 400; k++) if (!(await dropOne(page, true))) break;
  await expect.poll(() => page.evaluate(() => window.__fin)).not.toBeNull();
  fin = await page.evaluate(() => window.__fin);
  const shown = await page.locator('.g-bar .stat.hl b').textContent();
  expect(String(fin.score)).toBe(shown.replace(/[^\d]/g, '') || '0');
  expect(fin.data.drops).toBeGreaterThan(10);
  await expect(page.locator('.dm-board .overlay')).toBeVisible();
  expect(errors).toEqual([]);
});

test('drop-merge: the levels go on without end, fixed per level, with a goal and stars', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const g = App.byId['drop-merge'], c = g.levels.count, bad = [];
    for (const k of [-c + 1, -1, 0, 1, 2, 3, 4, 5, 10, 27, 100, 999]) {
      const a = App.levels.cfg(g, c + k), b = App.levels.cfg(g, c + k);
      if (JSON.stringify(a.options) !== JSON.stringify(b.options) || a.goal !== b.goal) bad.push(k + ': not the same twice');
      if (!a.goal || /—|undefined|NaN/.test(a.goal)) bad.push(k + ': bad goal ' + a.goal);
      if (!a.stars) bad.push(k + ': no stars');
      if (/NaN|null/.test(JSON.stringify(a.options))) bad.push(k + ': bad options ' + JSON.stringify(a.options));
    }
    return { endless: App.levels.endless(g), max: App.levels.max(g), bad };
  });
  expect(r).toEqual({ endless: true, max: Infinity, bad: [] });
});
