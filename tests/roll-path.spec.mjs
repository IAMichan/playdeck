import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Rolling Path: a generated board starts solved, the scramble's trail leads back, a tap slides a tile into the empty
   space (and Undo slides it back), bolted tiles never move, and a round is won by following the hints. */

async function open(page) {
  await skipIntros(page);
  await page.goto('./#/');
  await expect(page.locator('#app .topbar')).toBeVisible();
  await loadGames(page, ['roll-path']);
}
async function mount(page, session) {
  await page.evaluate((session) => {
    window.__fin = null;
    App.shell.mount(App.byId['roll-path'], document.getElementById('app'), Object.assign({ duel: { name: 'Rival', avatar: 'R', win: true, score: 1 } }, session, { onFinish: (o) => { window.__fin = o; } }));
  }, session);
  await expect(page.locator('.rp-board')).toBeVisible();
}

test('Rolling Path: boards start solved and the scramble can always be undone', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(() => {
    const { makeBoard, scramble, follow } = App.rollPath, out = [];
    for (const [n, pins, spare, mix] of [[3, 0, 2, 20], [4, 0, 2, 60], [5, 1, 2, 160], [6, 2, 2, 320], [7, 3, 6, 200], [3, 1, 4, 8]]) {
      for (let s = 1; s <= 6; s++) {
        const rng = App.makeRng(s), b = makeBoard(rng, n, pins, Math.min(spare, n * n - 5));
        if (!b) { out.push({ made: false }); continue; }
        const solved0 = follow(n, b.at, b.m, b.s, b.g).ok, fixed = b.at.map((id, c) => (id >= 0 && b.kind[id] ? c + ':' + id : '')).join();
        const tr = scramble(rng, b, mix);
        const fixedAfter = b.at.map((id, c) => (id >= 0 && b.kind[id] ? c + ':' + id : '')).join();
        let e = b.at.indexOf(-1);
        for (let k = tr.length - 2; k >= 0; k--) { const c = tr[k]; b.at[e] = b.at[c]; b.at[c] = -1; e = c; }
        out.push({ made: true, solved0, fixedStay: fixed === fixedAfter, back: follow(n, b.at, b.m, b.s, b.g).ok });
      }
    }
    return out;
  });
  for (const x of r) { expect(x.made).toBe(true); expect(x.solved0).toBe(true); expect(x.fixedStay).toBe(true); expect(x.back).toBe(true); }
  expect(errors).toEqual([]);
});

test('Rolling Path: a tap slides a tile, Undo slides it back, and the hints roll the ball home', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await mount(page, { mode: 'duel', seed: 2024, options: { lvl: 'normal' } });
  const pos = () => page.locator('.rp-t').evaluateAll((els) => els.map((e) => e.style.getPropertyValue('--x') + ',' + e.style.getPropertyValue('--y')).join(' '));
  const start = await pos();
  // the arrow keys slide a tile into the empty space; at least one of them works
  for (const k of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
    await page.keyboard.press(k);
    if (await page.evaluate(() => App.view.canUndo())) break;
  }
  expect(await pos()).not.toBe(start);
  await expect(page.locator('.stat').first()).toContainText('1');
  await page.evaluate(() => App.view.undo());
  expect(await pos()).toBe(start);
  // a tap on a bolted tile does nothing
  await page.locator('.rp-t.s').click();
  expect(await pos()).toBe(start);
  // a real tap on a tile next to the empty space
  const tapped = await page.evaluate(() => {
    const els = [...document.querySelectorAll('.rp-t')], xy = (e) => [+e.style.getPropertyValue('--x'), +e.style.getPropertyValue('--y')];
    const taken = new Set(els.map((e) => xy(e).join()));
    const n = Math.round(Math.sqrt(els.length + 1));
    let gap = null;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!taken.has(x + ',' + y)) gap = [x, y];
    return els.findIndex((e) => !e.classList.contains('fix') && Math.abs(xy(e)[0] - gap[0]) + Math.abs(xy(e)[1] - gap[1]) === 1);
  });
  expect(tapped).toBeGreaterThanOrEqual(0);
  await page.locator('.rp-t').nth(tapped).click();
  expect(await pos()).not.toBe(start);
  // the hints lead to a solution
  for (let k = 0; k < 400 && !(await page.evaluate(() => window.__fin)); k++) await page.evaluate(() => App.view.hint());
  await expect.poll(() => page.evaluate(() => window.__fin && window.__fin.win), { timeout: 15000 }).toBe(true);
  const fin = await page.evaluate(() => window.__fin);
  expect(fin.hints).toBeGreaterThan(0);
  expect(fin.data.track).toBeGreaterThanOrEqual(3);
  expect(errors).toEqual([]);
});

test('roll-path: endless levels are fixed, with a goal and stars, deep down too', async ({ page }) => {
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
  }, 'roll-path');
  expect(info.endless).toBe(true);
  expect(info.max).toBe(Infinity);
  expect(info.bad).toEqual([]);
  expect(errors).toEqual([]);
});
