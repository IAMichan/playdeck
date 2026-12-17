import { test, expect } from '@playwright/test';
import { watchErrors as watchAll, skipIntros, loadGames } from './helpers.mjs';

/** Page errors, ignoring registration problems of other games (they have their own tests). */
function watchErrors(page) {
  const all = watchAll(page);
  return { get list() { return all.filter((e) => !/game "(?!gomoku")[a-z0-9-]+" not registered/.test(e)); } };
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

test.describe('gomoku', () => {
  test('rules: five in a row wins, a row of six only without the exactly-five rule', async ({ page }) => {
    await skipIntros(page);
    await page.goto('./#/gomoku');
    await loadGames(page, ['gomoku']);
    const r = await page.evaluate(() => {
      const R = App.byId.gomoku.rules;
      const s0 = R.setup(App.makeRng(1), { size: 15 }, 2);
      // black plays along row 7, white along row 0; the given columns, black first
      const play = (rule, cols) => {
        let s = R.setup(App.makeRng(1), { size: 15, rule }, 2);
        cols.forEach((c, k) => { s = R.apply(s, k % 2 ? k : 7 * 15 + c); });
        return s;
      };
      const five = play('free', [3, 4, 5, 6, 7].flatMap((c) => [c, 0]).slice(0, 9));
      const six = (rule) => play(rule, [3, 4, 5, 7, 8, 6].flatMap((c) => [c, 0]).slice(0, 11));
      const diag = R.setup(App.makeRng(1), { size: 13 }, 2);
      return {
        size: s0.b.length, open: R.moves(s0).length,
        five: R.result(five), six: R.result(six('free')), exact: R.result(six('exact')), points: R.points(five, 0),
        diag: diag.n,
      };
    });
    expect(r.size).toBe(225);
    expect(r.open).toBe(225);
    expect(r.five.winner).toBe(0);
    expect(r.five.line).toEqual([108, 109, 110, 111, 112]);
    expect(r.six.winner).toBe(0);
    expect(r.six.line.length).toBe(6);
    expect(r.exact).toBe(null);
    expect(r.points).toBeGreaterThanOrEqual(140);
    expect(r.diag).toBe(13);
  });

  test('the computer wins when it can, blocks a four and an open three, and plays quickly', async ({ page }) => {
    await skipIntros(page);
    await page.goto('./#/gomoku');
    await loadGames(page, ['gomoku']);
    const r = await page.evaluate(() => {
      const R = App.byId.gomoku.rules, rng = App.makeRng(9);
      const pos = (stones, turn) => { const b = Array(225).fill(0); for (const [i, v] of stones) b[i] = v; return { n: 15, k: 5, x: false, b, turn, ply: stones.length, last: stones[stones.length - 1][0] }; };
      const at = (r, c) => r * 15 + c;
      // white to move: white has four on row 3 (a win at 3,7), black has four on row 7
      const win = R.ai(pos([[at(7, 3), 1], [at(7, 4), 1], [at(7, 5), 1], [at(7, 6), 1], [at(3, 3), 2], [at(3, 4), 2], [at(3, 5), 2], [at(3, 6), 2], [at(12, 12), 1]], 1), 2, rng);
      // white to move: black has four on row 7 (7,2 is taken by white): white must block at 7,7
      const block = [0, 1, 2].map((lv) => R.ai(pos([[at(7, 3), 1], [at(7, 4), 1], [at(7, 5), 1], [at(7, 6), 1], [at(7, 2), 2], [at(3, 3), 2], [at(12, 12), 2], [at(0, 0), 1]], 1), lv, rng));
      // white to move: black has an open three on row 7 (4, 5, 6): white must answer at one of its ends
      const three = [1, 2].map((lv) => R.ai(pos([[at(7, 4), 1], [at(7, 5), 1], [at(7, 6), 1], [at(6, 6), 2], [at(8, 8), 2]], 1), lv, rng));
      // a whole game between the normal and the hard computer
      const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      let s = R.setup(rng, { size: 15, tune: { line: 5, err: 1, think: 0.3 } }, 2), slow = 0, bad = 0, plies = 0;
      while (!R.result(s) && plies < 225) {
        const t0 = performance.now(), m = R.ai(s, plies % 2 ? 2 : 1, rng);
        slow = Math.max(slow, performance.now() - t0);
        if (!R.moves(s).some((x) => same(x, m))) bad++;
        s = R.apply(s, m); plies++;
      }
      return { win, block, three, ends: [at(7, 3), at(7, 7), at(7, 2), at(7, 8)], res: R.result(s), slow, bad, plies };
    });
    expect([3 * 15 + 7, 3 * 15 + 2]).toContain(r.win);
    expect(r.block[1]).toBe(7 * 15 + 7);
    expect(r.block[2]).toBe(7 * 15 + 7);
    for (const m of r.three) expect(r.ends).toContain(m);
    expect(r.bad).toBe(0);
    expect(r.res).not.toBe(null);
    expect(r.slow).toBeLessThan(1800);
  });

  test('stones are placed by tapping (keyboard: Enter)', async ({ page }) => {
    const errors = watchErrors(page);
    await startLocal(page, 'gomoku', { size: 13 });
    const pt = (i) => page.locator('.gm-pt').nth(i);
    await expect(page.locator('.gm-pt')).toHaveCount(169);
    await pt(84).click();
    await expect(pt(84).locator('.st.b')).toHaveCount(1);
    await expect(page.locator('.gm-msg')).toContainText('White');
    await pt(85).click();
    await expect(pt(85).locator('.st.w')).toHaveCount(1);
    await expect(pt(84)).toBeDisabled();
    expect(errors.list).toEqual([]);
  });
});
