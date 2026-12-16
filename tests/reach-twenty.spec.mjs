import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Reach 20: where a block can go and melt, falling and pushing rows; a block dragged onto an equal one with the mouse,
   tap-tap, a new row every few moves, a level won and a game lost when a row pushes a block out of the top. */

async function open(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await skipIntros(page);
  await page.goto('./#/');
  await expect(page.locator('#app .topbar')).toBeVisible();
  await loadGames(page, ['reach-twenty']);
}
async function mount(page, session) {
  await page.evaluate((session) => {
    window.__fin = null;
    App.shell.mount(App.byId['reach-twenty'], document.getElementById('app'), Object.assign({}, session, { onFinish: (o) => { window.__fin = o; } }));
  }, session);
  await expect(page.locator('.rt-c').first()).toBeVisible();
}
const state = (page) => page.evaluate(() => App.shell.current().ctx.load());
const center = async (page, i) => { const b = await page.locator(`.rt-c[data-i="${i}"]`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
/** The merge with the biggest number on the board: [from, target]. */
const bestMerge = (page) => page.evaluate(() => {
  const st = App.shell.current().ctx.load();
  if (!st) return null;
  let best = null, bv = -1;
  st.grid.forEach((v, i) => { if (v) App.reachTwentyRules.targets(st.grid, st.C, i).forEach((_, j) => { if (v > bv) { bv = v; best = [i, j]; } }); });
  return best;
});

test('Reach 20 rules: reach through empty cells, melt targets, fall and push', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const { reach, targets, fall, push, anyMerge } = App.reachTwentyRules;
    // 3×3, row 0 on top:  . . .  /  2 . .  /  3 1 2
    const g = [0, 0, 0, 2, 0, 0, 3, 1, 2];
    const f = [5, 0, 0, 0, 0, 0, 0, 0, 1];
    fall(f, 3);
    const p = [0, 0, 0, 1, 2, 3, 4, 5, 6];
    const ok = push(p, 3, [7, 8, 9]);
    const full = [1, 0, 0, 2, 0, 0, 3, 0, 0];
    return {
      reach: [...reach(g, 3, 3).keys()].sort((a, b) => a - b), t2: [...targets(g, 3, 3).entries()], t3: targets(g, 3, 6).size, t1: targets(g, 3, 7).size,
      fall: f, push: [ok, p], full: push(full, 3, [1, 1, 1]), any: [anyMerge(g, 3), anyMerge([1, 2, 3, 4], 2)],
    };
  });
  expect(r.reach).toEqual([0, 1, 2, 3, 4, 5]);
  expect(r.t2).toEqual([[8, 5]]); // the 2 can slide round to the right and melt with the 2 below
  expect(r.t3).toBe(0); // the 3 is boxed in
  expect(r.t1).toBe(0);
  expect(r.fall).toEqual([0, 0, 0, 0, 0, 0, 5, 0, 1]);
  expect(r.push).toEqual([true, [1, 2, 3, 4, 5, 6, 7, 8, 9]]);
  expect(r.full).toBe(false);
  expect(r.any).toEqual([true, false]);
});

test('Reach 20: drag a block onto an equal one, tap-tap, and a new row after the set number of moves', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await mount(page, { mode: 'solo', seed: 5150 });
  let st = await state(page);
  const rowsBefore = st.rows;
  // drag
  const [i, j] = await bestMerge(page);
  const v = st.grid[i];
  let [x, y] = await center(page, i);
  await page.mouse.move(x, y);
  await page.mouse.down();
  [x, y] = await center(page, j);
  await page.mouse.move(x, y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await state(page)).moves).toBe(1);
  st = await state(page);
  expect(st.score).toBe((v + 1) ** 2);
  expect(st.grid.filter((x) => x === v + 1).length).toBeGreaterThan(0);
  // tap-tap until a row comes (7 moves by default)
  for (let k = 1; k < 7; k++) {
    const m = await bestMerge(page);
    if (m) { await page.locator(`.rt-c[data-i="${m[0]}"]`).click(); await page.locator(`.rt-c[data-i="${m[1]}"]`).click(); }
    else {
      // no melt in reach: move a block to an empty cell (still a move)
      st = await state(page);
      const from = st.grid.findIndex((x) => x), to = [...(await page.evaluate((from) => [...App.reachTwentyRules.reach(App.shell.current().ctx.load().grid, App.shell.current().ctx.load().C, from).keys()], from))].find((c) => c !== from);
      await page.locator(`.rt-c[data-i="${from}"]`).click(); await page.locator(`.rt-c[data-i="${to}"]`).click();
    }
    await expect.poll(async () => (await state(page)).moves).toBe(k + 1);
  }
  await expect.poll(async () => (await state(page)).rows).toBe(rowsBefore + 1);
  // New row by hand
  await page.locator('.rt-tools .btn', { hasText: 'New row' }).click();
  await expect.poll(async () => (await state(page)).rows).toBe(rowsBefore + 2);
  expect(errors).toEqual([]);
});

test('Reach 20: a level is won with real taps, and a free game is lost when a row pushes a block out', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await open(page);
  await mount(page, { mode: 'level', level: 1, seed: 3, options: { goal: 6 } });
  for (let k = 0; k < 80 && !(await page.evaluate(() => window.__fin)); k++) {
    const m = await bestMerge(page);
    if (!m) { await page.locator('.rt-tools .btn', { hasText: 'New row' }).click(); continue; }
    const before = (await state(page)).moves;
    await page.locator(`.rt-c[data-i="${m[0]}"]`).click();
    await page.locator(`.rt-c[data-i="${m[1]}"]`).click();
    await expect.poll(async () => (await page.evaluate(() => window.__fin)) || (await state(page))?.moves !== before).toBeTruthy();
  }
  await expect.poll(() => page.evaluate(() => window.__fin)).not.toBeNull();
  let fin = await page.evaluate(() => window.__fin);
  expect(fin.win).toBe(true);
  expect(fin.data.top).toBeGreaterThanOrEqual(6);

  await mount(page, { mode: 'solo', seed: 9 });
  for (let k = 0; k < 20 && !(await page.evaluate(() => window.__fin)); k++) {
    if (await page.locator('.rt-board .overlay').count()) break;
    await page.locator('.rt-tools .btn', { hasText: 'New row' }).click();
  }
  await expect.poll(() => page.evaluate(() => window.__fin)).not.toBeNull();
  fin = await page.evaluate(() => window.__fin);
  expect(fin.win).toBe(false);
  expect(fin.data.rows).toBeGreaterThan(0);
  await expect(page.locator('.rt-board .overlay')).toBeVisible();
  expect(errors).toEqual([]);
});

test('reach-twenty: the levels go on without end, fixed per level, with a goal and stars', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const g = App.byId['reach-twenty'], c = g.levels.count, bad = [];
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
