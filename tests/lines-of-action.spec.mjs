import { test, expect } from '@playwright/test';
import { watchErrors as watchAll, skipIntros, loadGames } from './helpers.mjs';

/** Page errors, ignoring registration problems of other games (they have their own tests). */
function watchErrors(page) {
  const all = watchAll(page);
  return { get list() { return all.filter((e) => !/game "(?!lines-of-action")[a-z0-9-]+" not registered/.test(e)); } };
}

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

test.describe('lines-of-action', () => {
  test('rules: distance by the pieces on the line, no jumping over the opponent, connecting wins', async ({ page }) => {
    await skipIntros(page);
    await page.goto('./#/lines-of-action');
    await loadGames(page, ['lines-of-action']);
    const r = await page.evaluate(() => {
      const R = App.byId['lines-of-action'].rules;
      const s0 = R.setup(App.makeRng(1), {}, 2);
      const st = (pieces, turn = 0) => { const b = Array(64).fill(0); for (const [i, v] of pieces) b[i] = v; return { b, turn, ply: 1, cap: [0, 0], q: 0, h: ['x'] }; };
      // black on b8 (1): along row 8 there are six pieces, down column b two, down the diagonal two
      const fromB8 = R.moves(s0).filter((m) => m[0] === 1);
      // black a8 (0), white b8 (1), black h8 (7): row 8 has three pieces, but white is in the way to d8
      const over = st([[0, 1], [1, -1], [7, 1], [63, -1], [62, -1]]);
      // column e holds e6 (20), e4 (36) and white e1 (60): e4 moves three squares down and takes e1
      const take = st([[36, 1], [20, 1], [60, -1], [9, -1]]);
      const joinBoth = st([[0, 1], [9, 1], [27, 1], [63, -1]]); // black moves 27 → 18 and joins; white is one piece
      const moved = R.apply(joinBoth, [27, 18]);
      const split = st([[0, 1], [18, 1], [63, -1], [50, -1]], 1);
      return {
        start: R.moves(s0).length, counts: [s0.b.filter((v) => v === 1).length, s0.b.filter((v) => v === -1).length],
        fromB8, over: R.moves(over).filter((m) => m[0] === 0), take: R.moves(take).filter((m) => m[0] === 36),
        moved: R.result(moved), split: R.result(split),
        scrambled: R.setup(App.makeRng(1), { start: 'scrambled' }, 2).b.filter((v) => v === 1).length,
      };
    });
    expect(r.counts).toEqual([12, 12]);
    expect(r.start).toBe(36);
    expect(r.fromB8).toEqual([[1, 7], [1, 17], [1, 19]]);
    expect(r.over.some((m) => m[1] === 3)).toBe(false);
    expect(r.take).toContainEqual([36, 60]);
    expect(r.moved).toEqual({ winner: 0, reason: 'joined' }); // both are connected: the mover wins
    expect(r.split).toBe(null);
    expect(r.scrambled).toBe(12);
  });

  test('the computer plays legal moves to the end, quickly', async ({ page }) => {
    await skipIntros(page);
    await page.goto('./#/lines-of-action');
    await loadGames(page, ['lines-of-action']);
    const r = await page.evaluate(() => {
      const R = App.byId['lines-of-action'].rules, rng = App.makeRng(3), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      let s = R.setup(rng, { tune: { quiet: 100, rep: 3, err: 1, think: 0.3 } }, 2), slow = 0, bad = 0, plies = 0;
      while (!R.result(s) && plies < 300) {
        const t0 = performance.now(), m = R.ai(s, plies % 2 ? 2 : 1, rng);
        slow = Math.max(slow, performance.now() - t0);
        if (!R.moves(s).some((x) => same(x, m))) bad++;
        s = R.apply(s, m); plies++;
      }
      return { res: R.result(s), slow, bad, plies };
    });
    expect(r.bad).toBe(0);
    expect(r.res).not.toBe(null);
    expect(r.slow).toBeLessThan(1500);
  });

  test('a move by tapping a piece, then a square', async ({ page }) => {
    const errors = watchErrors(page);
    await startLocal(page, 'lines-of-action');
    const sq = (i) => page.locator('.loa-sq').nth(i);
    await expect(page.locator('.loa-sq')).toHaveCount(64);
    await expect(page.locator('.loa-sq.mv')).toHaveCount(12);
    await sq(1).click();
    await expect(page.locator('.loa-sq.tg')).toHaveCount(3);
    await expect(sq(17).locator('.n')).toHaveText('2');
    await sq(17).click();
    await expect(sq(17).locator('.loa-pc.b')).toHaveCount(1);
    await expect(page.locator('.loa-status')).toContainText('White');
    await expect(page.locator('.loa-groups')).toContainText('groups');
    expect(errors.list).toEqual([]);
  });
});
