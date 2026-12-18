import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Paradox Paths: every handmade level is possible, its par is the solver's fewest moves, and the start and the gate are
   tiles you can see; then every level is played with the keyboard, along the solver's solution, to the end screen. */

test('Paradox Paths levels: solvable, par is the fewest moves, start and gate visible', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./#/');
  await loadGames(page, ['paradox-paths']);
  const res = await page.evaluate(() => {
    const P = App.paradoxPaths, out = [];
    P.LEVELS.forEach((L, k) => {
      const B = P.build(L), tag = `level ${k + 1}`;
      if (B.start < 0 || B.goal < 0) { out.push(tag + ': start or gate not on a block'); return; }
      const Lay = P.layout(B, B.gs0);
      if (!Lay.ok) out.push(tag + ': two blocks in one cell');
      if (!Lay.tile.has(B.start)) out.push(tag + ': the start is not a visible tile');
      if (P.reach(Lay, B.start).has(B.goal)) out.push(tag + ': the gate can be reached without a move');
      const t0 = performance.now(), r = P.solve(B, B.gs0, B.start, 30), dt = performance.now() - t0;
      if (!r) out.push(tag + ': no solution');
      else if (r.n !== L.par) out.push(`${tag}: par ${L.par}, but the fewest is ${r.n}`);
      if (dt > 1500) out.push(tag + ': the solver is slow (' + Math.round(dt) + ' ms)');
    });
    return out;
  });
  expect(res).toEqual([]);
});

// one test per chapter (levels 1–7, 8–14, 15–21), so a slow browser stays within the time limit
for (const [from, to] of [[1, 7], [8, 14], [15, 21]]) test(`Paradox Paths: play levels ${from}–${to} with the keyboard to the end screen`, async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/');
  await loadGames(page, ['paradox-paths']);
  const count = await page.evaluate(() => {
    const d = {};
    for (let i = 1; i <= App.paradoxPaths.LEVELS.length; i++) d[i] = 1;
    App.profile.set('lv:paradox-paths', d);
    App.profile.set('tut:paradox-paths', 'skip');
    return App.paradoxPaths.LEVELS.length;
  });
  expect(count, 'the chapters cover every level').toBe(21);
  for (let n = from; n <= to; n++) {
    await page.goto(`./#/paradox-paths/level/${n}`);
    await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
    await expect(page.locator('.pp-wrap canvas')).toBeVisible();
    await page.waitForTimeout(1900); // the blocks rise into place
    // the solver's moves, and the arrow keys for each walk in between
    const plan = await page.evaluate((n) => {
      const P = App.paradoxPaths, B = P.build(P.LEVELS[n - 1]);
      const keys = { '1,1': 'ArrowRight', '-1,1': 'ArrowDown', '-1,-1': 'ArrowLeft', '1,-1': 'ArrowUp' };
      const walkKeys = (Lay, a, b) => {
        const route = P.path(Lay, a, b), out = [];
        for (let k = 1; k < route.length; k++) {
          const [u0, w0] = Lay.tile.get(route[k - 1]).split(':').map(Number), [u1, w1] = Lay.tile.get(route[k]).split(':').map(Number);
          out.push(keys[u1 - u0 + ',' + (w1 - w0)]);
        }
        return out;
      };
      let gs = B.gs0.slice(), p = B.start;
      const steps = [];
      for (const op of P.solve(B, gs, p, 30).ops) {
        const Lay = P.layout(B, gs);
        steps.push(...walkKeys(Lay, p, op.at), String(op.g + 1));
        gs = P.operate(B, gs, op.g, op.at);
        p = op.at;
      }
      steps.push(...walkKeys(P.layout(B, gs), p, B.goal));
      return steps;
    }, n);
    for (const k of plan) {
      // a toast or dialog from the round before (a sticker, an achievement) catches keys: close it, as a player would
      await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
      await page.keyboard.press(k);
      await page.waitForTimeout(/^\d$/.test(k) ? 900 : 300);
    }
    await expect(page.locator('.modal'), `level ${n} ends`).toBeVisible({ timeout: 30000 }); // a slow browser walks slowly: the game caps each frame's step
  }
  expect(errors).toEqual([]);
});
