import { test, expect } from '@playwright/test';
import { watchErrors as watchAll, skipIntros, loadGames } from './helpers.mjs';

/** Page errors, ignoring registration problems of other games (they have their own tests). */
function watchErrors(page) {
  const all = watchAll(page);
  return { get list() { return all.filter((e) => !/game "(?!breakthrough")[a-z0-9-]+" not registered/.test(e)); } };
}

/** Starts the game for two players on this device, with the given options. */
async function startLocal(page, id, options = {}) {
  await skipIntros(page);
  await page.goto('./#/' + id);
  await page.locator('.tb-mode').first().waitFor();
  await page.evaluate(({ id, options }) => {
    for (const [k, v] of Object.entries(options)) App.store.set(App.profile.key('g:' + id + ':set:' + k), v);
    App.shell.unmount();
    App.shell.mount(App.byId[id], document.getElementById('app'), { mode: 'local', players: [{ name: 'Ann', avatar: '🙂', local: true }, { name: 'Bob', avatar: '😎', local: true }] });
  }, { id, options });
}

test.describe('breakthrough', () => {
  test('rules: forward moves, diagonal captures only, breaking through wins', async ({ page }) => {
    await skipIntros(page);
    await page.goto('./#/breakthrough');
    await loadGames(page, ['breakthrough']);
    const r = await page.evaluate(() => {
      const R = App.byId.breakthrough.rules;
      const s0 = R.setup(App.makeRng(1), { size: 8 }, 2);
      const st = (n, pieces, turn = 0) => { const b = Array(n * n).fill(0); for (const [i, v] of pieces) b[i] = v; return { n, b, turn, ply: 0, cap: [0, 0] }; };
      // light pawn on 36 (row 4, col 4); dark pawns right in front (28) and diagonally (27)
      const blocked = st(8, [[36, 1], [28, -1], [27, -1], [0, -1]]);
      const near = st(8, [[12, 1], [60, -1]]);
      const won = R.apply(near, [12, 4]);
      const last = R.apply(st(8, [[20, 1], [11, -1]]), [20, 11]);
      return {
        start: R.moves(s0).length, pieces: [s0.b.filter((v) => v === 1).length, s0.b.filter((v) => v === -1).length],
        blocked: R.moves(blocked), won: R.result(won), last: R.result(last), cap: last.cap,
        darkFirst: R.moves(Object.assign({}, blocked, { turn: 1 })).some((m) => m[0] === 28 && m[1] === 36),
      };
    });
    expect(r.start).toBe(22);
    expect(r.pieces).toEqual([16, 16]);
    expect(r.blocked).toEqual([[36, 27], [36, 29]]); // capture 27 or step to 29; 28 is in the way
    expect(r.won).toEqual({ winner: 0, reason: 'through' });
    expect(r.last).toEqual({ winner: 0, reason: 'taken' });
    expect(r.cap).toEqual([1, 0]);
    expect(r.darkFirst).toBe(false); // straight ahead never captures
  });

  test('the computer plays legal moves to the end, quickly, and sees a win in one', async ({ page }) => {
    await skipIntros(page);
    await page.goto('./#/breakthrough');
    await loadGames(page, ['breakthrough']);
    const r = await page.evaluate(() => {
      const R = App.byId.breakthrough.rules, rng = App.makeRng(7), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      const out = [];
      for (const size of [6, 8]) {
        let s = R.setup(rng, { size, tune: { rows: 2, err: 1, think: 0.3 } }, 2), slow = 0, bad = 0, plies = 0;
        while (!R.result(s) && plies < 200) {
          const t0 = performance.now(), m = R.ai(s, plies % 2 ? 2 : 1, rng);
          slow = Math.max(slow, performance.now() - t0);
          if (!R.moves(s).some((x) => same(x, m))) bad++;
          s = R.apply(s, m); plies++;
        }
        out.push({ size, res: R.result(s), slow, bad, plies });
      }
      const b = Array(36).fill(0); b[7] = 1; b[30] = -1; b[35] = -1;
      const win = R.ai({ n: 6, b, turn: 0, ply: 0, cap: [0, 0] }, 0, rng);
      return { out, win };
    });
    for (const g of r.out) {
      expect(g.bad).toBe(0);
      expect(g.res && g.res.winner >= 0).toBe(true);
      expect(g.slow).toBeLessThan(1500);
    }
    expect(r.win[1]).toBeLessThan(6);
  });

  test('a move by tapping a pawn, then a square', async ({ page }) => {
    const errors = watchErrors(page);
    await startLocal(page, 'breakthrough', { size: 6 });
    const sq = (i) => page.locator('.bt-sq').nth(i);
    await expect(page.locator('.bt-sq')).toHaveCount(36);
    await expect(page.locator('.bt-sq.mv')).toHaveCount(6); // the front row of light
    await sq(25).click();
    await expect(sq(25)).toHaveClass(/sel/);
    await expect(page.locator('.bt-sq.tg')).toHaveCount(3);
    await sq(19).click();
    await expect(sq(19).locator('.bt-pc.l')).toHaveCount(1);
    await expect(page.locator('.bt-status')).toContainText('Dark');
    expect(errors.list).toEqual([]);
  });
});
