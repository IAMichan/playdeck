import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Hex Merge: the merge rules (three of a kind, chains, the burst of three nines), a level won with real clicks and a
   free game played until the board is full. */

async function open(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await skipIntros(page);
  await page.goto('./#/');
  await expect(page.locator('#app .topbar')).toBeVisible();
  await loadGames(page, ['hex-merge']);
}
async function mount(page, session) {
  await page.evaluate((session) => {
    window.__fin = null;
    App.shell.mount(App.byId['hex-merge'], document.getElementById('app'), Object.assign({}, session, { onFinish: (o) => { window.__fin = o; } }));
  }, session);
  await expect(page.locator('.hm-c').first()).toBeVisible();
}

test('Hex Merge rules: three melt into the next number on the placed cell, chains, and nines burst', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const { makeBoard, resolve, placeAt, fits } = App.hexMergeRules;
    const B = makeBoard(2), c = 9; // the centre of the small board
    const [e, se, sw, w, nw, ne] = B.nb[c];
    const g = new Array(B.n).fill(0);
    g[e] = 1; g[w] = 1; g[c] = 1;
    const three = resolve(g, B.nb, [c], 3);
    const g2 = new Array(B.n).fill(0);
    g2[e] = 1; g2[w] = 1; g2[c] = 1; g2[nw] = 2; g2[ne] = 2;
    const chain = resolve(g2, B.nb, [c], 3);
    const g3 = new Array(B.n).fill(0);
    g3[e] = 9; g3[w] = 9; g3[c] = 9; g3[se] = 4; g3[sw] = 1;
    const burst = resolve(g3, B.nb, [c], 3);
    const two = resolve(Object.assign(new Array(B.n).fill(0), { [e]: 1, [c]: 1 }), B.nb, [c], 3);
    const full = new Array(B.n).fill(1).map((v, i) => (i % 2 ? 1 : 2));
    full[c] = 0;
    return {
      cells: [makeBoard(2).n, makeBoard(3).n],
      three: [three.grid[c], three.grid[e], three.grid[w], three.steps.length, three.pts],
      chain: [chain.grid[c], chain.grid[nw], chain.grid[ne], chain.chain],
      burst: [burst.grid.filter(Boolean).length, burst.steps[0].burst.length, burst.pts],
      two: two.steps.length,
      pairFits: !!placeAt(full, B.nb, { a: 1, b: 2 }, 0, c), singleFits: fits(full, B.nb, { a: 1, b: 0 }), pairAny: fits(full, B.nb, { a: 1, b: 1 }),
    };
  });
  expect(r.cells).toEqual([19, 37]);
  expect(r.three).toEqual([2, 0, 0, 1, 30]);
  expect(r.chain).toEqual([3, 0, 0, 2]);
  expect(r.burst).toEqual([0, 5, 500]);
  expect(r.two).toBe(0);
  expect([r.pairFits, r.singleFits, r.pairAny]).toEqual([false, true, false]);
});

/** Clicks the cell where the current piece scores most (or, with dumb, the first free cell) and waits for it to settle. */
async function placeOne(page, dumb) {
  const i = await page.evaluate((dumb) => {
    const ctx = App.shell.current().ctx, st = ctx.load();
    if (!st) return -1;
    const { makeBoard, placeAt, resolve } = App.hexMergeRules, B = makeBoard(st.R);
    let best = -1, bs = -1;
    for (let i = 0; i < B.n; i++) {
      const pl = placeAt(st.grid, B.nb, st.cur, st.rot, i);
      if (!pl) continue;
      if (dumb) return i;
      const g = st.grid.slice(); g[pl.cells[0]] = st.cur.a; if (st.cur.b) g[pl.cells[1]] = st.cur.b;
      const r = resolve(g, B.nb, pl.cells, st.need);
      let sc = r.pts * 3 - r.grid.filter(Boolean).length * 8 + Math.max(...r.grid) * 20;
      r.grid.forEach((v, j) => { if (v) B.nb[j].forEach((k) => { if (k >= 0 && r.grid[k] === v) sc += 3; }); });
      if (sc > bs) { bs = sc; best = i; }
    }
    return best;
  }, dumb);
  if (i < 0) return false;
  const before = await page.evaluate(() => App.shell.current().ctx.load()?.placed);
  await page.locator(`.hm-c[data-i="${i}"]`).click();
  await expect.poll(() => page.evaluate(() => window.__fin || App.shell.current().ctx.load()?.placed)).not.toBe(before);
  return true;
}

test('Hex Merge: a level is won by making its number with real clicks', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await open(page);
  await mount(page, { mode: 'level', level: 3, seed: 2026, options: { size: 2, goal: 5 } });
  for (let k = 0; k < 120 && !(await page.evaluate(() => window.__fin)); k++) if (!(await placeOne(page, false))) break;
  await expect.poll(() => page.evaluate(() => window.__fin)).not.toBeNull();
  const fin = await page.evaluate(() => window.__fin);
  expect(fin.win).toBe(true);
  expect(fin.data.top).toBeGreaterThanOrEqual(5);
  expect(fin.score).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('Hex Merge: a free game ends when the piece no longer fits, with the score on screen', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await open(page);
  await mount(page, { mode: 'solo', seed: 77, options: { size: 2 } });
  // the pair turns with the piece button
  const turned = await page.evaluate(() => { const st = App.shell.current().ctx.load(); return st.cur.b ? st.rot : null; });
  if (turned != null) {
    await page.locator('.hm-turn').click();
    expect(await page.evaluate(() => App.shell.current().ctx.load().rot)).toBe((turned + 1) % 6);
  }
  for (let k = 0; k < 200 && !(await page.evaluate(() => window.__fin)); k++) if (!(await placeOne(page, true))) break;
  await expect.poll(() => page.evaluate(() => window.__fin)).not.toBeNull();
  const fin = await page.evaluate(() => window.__fin);
  const shown = await page.locator('.g-bar .stat.hl b').textContent();
  expect(String(fin.score)).toBe(shown.replace(/[^\d]/g, '') || '0');
  expect(fin.data.placed).toBeGreaterThan(5);
  await expect(page.locator('.hm-board .overlay')).toBeVisible();
  expect(errors).toEqual([]);
});

test('hex-merge: the levels go on without end, fixed per level, with a goal and stars', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const g = App.byId['hex-merge'], c = g.levels.count, bad = [];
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
