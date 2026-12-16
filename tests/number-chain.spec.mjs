import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Number Chain: the chain rules, a chain dragged with the mouse, a chain tapped tile by tile, a level won and a level
   lost when the moves run out. */

async function open(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await skipIntros(page);
  await page.goto('./#/');
  await expect(page.locator('#app .topbar')).toBeVisible();
  await loadGames(page, ['number-chain']);
}
async function mount(page, session) {
  await page.evaluate((session) => {
    window.__fin = null;
    App.shell.mount(App.byId['number-chain'], document.getElementById('app'), Object.assign({}, session, { onFinish: (o) => { window.__fin = o; } }));
  }, session);
  await expect(page.locator('.nc-c').first()).toBeVisible();
}
/** The best chain on the board (longest search of up to 7 tiles, biggest result first). */
const bestChain = (page) => page.evaluate(() => {
  const st = App.shell.current().ctx.load();
  if (!st) return null; // finished
  const { adj, follows, result } = App.numberChainRules, C = st.C, g = st.grid;
  let best = null, bs = -1;
  const dfs = (ch) => {
    if (ch.length >= 2) { const sc = result(ch.map((i) => g[i])) * 100 + ch.length; if (sc > bs) { bs = sc; best = ch.slice(); } }
    if (ch.length >= 7) return;
    const l = ch[ch.length - 1];
    for (let j = 0; j < g.length; j++) if (!ch.includes(j) && adj(C, l, j) && follows(g[l], g[j], ch.length)) { ch.push(j); dfs(ch); ch.pop(); }
  };
  for (let i = 0; i < g.length; i++) dfs([i]);
  return best;
});
const center = async (page, i) => { const b = await page.locator(`.nc-c[data-i="${i}"]`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };

test('Number Chain rules: equal start, equal or double after, the sum rounded up to a power of two', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const { follows, result, valid, canMove, fall } = App.numberChainRules;
    const g = [1, 1, 2, 3, 2, 1, 1, 1, 3]; // 3×3: 2 2 4 / 8 4 2 / 2 2 8 (powers of two)
    const f = [0, 1, 0, 2, 0, 3];
    fall(f, 2);
    return {
      follows: [follows(1, 1, 1), follows(1, 2, 1), follows(1, 2, 2), follows(2, 1, 2), follows(2, 4, 2)],
      result: [result([1, 1]), result([1, 1, 1]), result([1, 1, 2]), result([2, 2, 3, 3]), result([1, 1, 1, 1, 1])],
      valid: [valid(g, 3, [0, 1, 2]), valid(g, 3, [0, 1, 4, 3]), valid(g, 3, [0, 2]), valid(g, 3, [1, 2]), valid(g, 3, [6, 7, 4, 3])],
      moves: [canMove(g, 3), canMove([1, 2, 3, 4], 2)],
      fall: f,
    };
  });
  expect(r.follows).toEqual([true, false, true, false, false]);
  expect(r.result).toEqual([2, 3, 3, 5, 4]);
  expect(r.valid).toEqual([true, true, false, false, true]);
  expect(r.moves).toEqual([true, false]);
  expect(r.fall).toEqual([0, 1, 0, 2, 0, 3]);
});

test('Number Chain: drag a chain with the mouse, and tap one tile by tile', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await mount(page, { mode: 'solo', seed: 4242 });
  // drag
  let ch = await bestChain(page);
  let want = await page.evaluate((ch) => { const st = App.shell.current().ctx.load(); return [st.score + 2 ** App.numberChainRules.result(ch.map((i) => st.grid[i])), st.left]; }, ch);
  let [x, y] = await center(page, ch[0]);
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (const i of ch.slice(1)) { [x, y] = await center(page, i); await page.mouse.move(x, y, { steps: 4 }); }
  await expect(page.locator('.nc-sum .chip')).toContainText(String(ch.length));
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => App.shell.current().ctx.load().score)).toBe(want[0]);
  expect(await page.evaluate(() => App.shell.current().ctx.load().left)).toBe(want[1] - 1 + (ch.length >= 7 ? 1 : 0));
  // tap tile by tile, then the last one again
  ch = await bestChain(page);
  want = await page.evaluate((ch) => { const st = App.shell.current().ctx.load(); return st.score + 2 ** App.numberChainRules.result(ch.map((i) => st.grid[i])); }, ch);
  for (const i of ch) await page.locator(`.nc-c[data-i="${i}"]`).click();
  await expect(page.locator('.nc-t.sel')).toHaveCount(ch.length);
  await page.locator(`.nc-c[data-i="${ch[ch.length - 1]}"]`).click();
  await expect.poll(() => page.evaluate(() => App.shell.current().ctx.load().score)).toBe(want);
  expect(errors).toEqual([]);
});

test('Number Chain: a level is won within its moves, and lost when they run out', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  await open(page);
  await mount(page, { mode: 'level', level: 1, seed: 99, options: { goal: 7, moves: 10 } });
  for (let k = 0; k < 10 && !(await page.evaluate(() => window.__fin)); k++) {
    const ch = await bestChain(page);
    if (!ch) break;
    for (const i of ch) await page.locator(`.nc-c[data-i="${i}"]`).click();
    await page.locator(`.nc-c[data-i="${ch[ch.length - 1]}"]`).click();
    await page.waitForTimeout(30);
  }
  await expect.poll(() => page.evaluate(() => window.__fin)).not.toBeNull();
  let fin = await page.evaluate(() => window.__fin);
  expect(fin.win).toBe(true);
  expect(fin.data.top).toBeGreaterThanOrEqual(7);
  // an impossible goal in two moves: out of moves
  await mount(page, { mode: 'level', level: 2, seed: 5, options: { goal: 16, moves: 2 } });
  for (let k = 0; k < 2; k++) {
    const ch = await bestChain(page);
    for (const i of ch) await page.locator(`.nc-c[data-i="${i}"]`).click();
    await page.locator(`.nc-c[data-i="${ch[ch.length - 1]}"]`).click();
    await page.waitForTimeout(30);
  }
  await expect.poll(() => page.evaluate(() => window.__fin)).not.toBeNull();
  fin = await page.evaluate(() => window.__fin);
  expect(fin.win).toBe(false);
  expect(fin.data.moves).toBe(2);
  expect(errors).toEqual([]);
});

test('number-chain: the levels go on without end, fixed per level, with a goal and stars', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const g = App.byId['number-chain'], c = g.levels.count, bad = [];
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
