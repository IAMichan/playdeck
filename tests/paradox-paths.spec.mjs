import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Paradox Paths: every handmade level is possible, its par is the solver's fewest moves, the start and the gate are
   tiles you can see, and every key and shard can be reached; then every level is played with the keyboard, along the
   solver's solution (keys first, plates stepped on, doorways taken with W), to the end screen. */

test('Paradox Paths levels: solvable, par is the fewest moves, start and gate visible, keys and shards reachable', async ({ page }) => {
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
      const comp = P.reach(Lay, B.start);
      if (comp.has(B.goal) && B.keys.every((i) => comp.has(i))) out.push(tag + ': the gate can be reached without a move');
      for (const [what, n] of [['k', B.keys.length], ['j', B.gems.length], ['w', B.portals.length * 2], ['pl', B.plates.size]]) {
        const want = String(L[what] || '').trim().split(/\s+/).filter(Boolean).length * (what === 'w' ? 2 : 1);
        if (n !== want) out.push(`${tag}: a ${what} is not on a block`);
      }
      const t0 = performance.now(), r = P.solve(B, B.gs0, B.start, 30), dt = performance.now() - t0;
      if (!r) out.push(tag + ': no solution');
      else if (r.n !== L.par) out.push(`${tag}: par ${L.par}, but the fewest is ${r.n}`);
      if (dt > 1500) out.push(tag + ': the solver is slow (' + Math.round(dt) + ' ms)');
      const seen = P.explore(B);
      for (const i of [...B.keys, ...B.gems]) if (!seen.has(i)) out.push(`${tag}: nothing reaches ${B.blocks[i].p}`);
      if (!B.gems.length) out.push(tag + ': no shard');
    });
    return out;
  });
  expect(res).toEqual([]);
});

// one test per chapter, so a slow browser stays within the time limit
const CHAPTERS = [[1, 7], [8, 14], [15, 21], [22, 26], [27, 31]];
for (const [from, to] of CHAPTERS) test(`Paradox Paths: play levels ${from}–${to} with the keyboard to the end screen`, async ({ page }) => {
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
  expect(count, 'the chapters cover every level').toBe(CHAPTERS.at(-1)[1]);
  for (let n = from; n <= to; n++) {
    await page.goto(`./#/paradox-paths/level/${n}`);
    await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
    await expect(page.locator('.pp-wrap canvas')).toBeVisible();
    await page.waitForTimeout(1900); // the blocks rise into place
    // the solver's moves, and the keys for each walk in between: arrows, and W through a doorway
    const plan = await page.evaluate((n) => {
      const P = App.paradoxPaths, B = P.build(P.LEVELS[n - 1]);
      const keys = { '1,1': 'ArrowRight', '-1,1': 'ArrowDown', '-1,-1': 'ArrowLeft', '1,-1': 'ArrowUp' };
      const walkKeys = (Lay, a, b) => {
        const route = P.path(Lay, a, b), out = [];
        for (let k = 1; k < route.length; k++) {
          const [u0, w0] = Lay.tile.get(route[k - 1]).split(':').map(Number), [u1, w1] = Lay.tile.get(route[k]).split(':').map(Number);
          out.push(keys[u1 - u0 + ',' + (w1 - w0)] || 'w');
        }
        return out;
      };
      let gs = B.gs0.slice(), p = B.start, have = 0;
      const steps = [];
      const pickUp = (need) => B.keys.forEach((k, i) => {
        if (!(need & (1 << i)) || have & (1 << i)) return;
        steps.push(...walkKeys(P.layout(B, gs), p, k));
        p = k;
        have |= 1 << i;
      });
      for (const op of P.solve(B, gs, p, 30).ops) {
        pickUp(op.have);
        const Lay = P.layout(B, gs);
        if (op.plate != null) {
          if (op.plate === p) { // on the plate already: step off and on again
            const off = [...P.reach(Lay, p)].find((q) => q !== p && P.path(Lay, q, p).length === 2);
            steps.push(...walkKeys(Lay, p, off));
            p = off;
          }
          steps.push(...walkKeys(Lay, p, op.plate), 'plate');
          p = op.plate;
        } else {
          steps.push(...walkKeys(Lay, p, op.at), String(B.handles.indexOf(op.g) + 1));
          p = op.at;
        }
        gs = P.operate(B, gs, op.g, p);
      }
      pickUp((1 << B.keys.length) - 1);
      steps.push(...walkKeys(P.layout(B, gs), p, B.goal));
      return steps;
    }, n);
    for (const k of plan) {
      // a toast or dialog from the round before (a sticker, an achievement) catches keys: close it, as a player would
      await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
      if (k === 'plate') { await page.waitForTimeout(900); continue; } // the last arrow stepped on it: the building moves
      await page.keyboard.press(k);
      await page.waitForTimeout(/^\d$/.test(k) ? 900 : k === 'w' ? 600 : 300);
    }
    await expect(page.locator('.modal'), `level ${n} ends`).toBeVisible({ timeout: 30000 }); // a slow browser walks slowly: the game caps each frame's step
  }
  expect(errors).toEqual([]);
});
