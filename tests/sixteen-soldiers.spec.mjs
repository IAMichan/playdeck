import { test, expect } from '@playwright/test';
import { watchErrors as watchAll, skipIntros, loadGames } from './helpers.mjs';

/** Page errors, ignoring registration problems of other games (they have their own tests). */
function watchErrors(page) {
  const all = watchAll(page);
  return { get list() { return all.filter((e) => !/game "(?!sixteen-soldiers")[a-z0-9-]+" not registered/.test(e)); } };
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

test.describe('sixteen-soldiers', () => {
  test('rules: 37 points, steps, jumps along the lines, series and the capture rule', async ({ page }) => {
    await skipIntros(page);
    await page.goto('./#/sixteen-soldiers');
    await loadGames(page, ['sixteen-soldiers']);
    const r = await page.evaluate(() => {
      const R = App.byId['sixteen-soldiers'].rules;
      const s0 = R.setup(App.makeRng(1), {}, 2);
      const st = (pieces, cr = 'free', turn = 0) => { const b = Array(37).fill(0); for (const [i, v] of pieces) b[i] = v; return { b, cr, turn, ply: 0, cap: [0, 0], mx: [0, 0], q: 0, h: ['x'] }; };
      // light c3 (28), dark c4 (23) and c6 (13), empty c5 (18) and the apex c7 (8): one or two jumps
      const pos = [[28, 1], [23, -1], [13, -1], [36, 1], [0, -1]];
      const free = R.moves(st(pos)).filter((m) => m[0] === 28);
      const must = R.moves(st(pos, 'must'));
      const after = R.apply(st(pos, 'must'), [28, 18, 8]);
      const apex = R.moves(st([[13, 1], [8, -1], [30, -1]])).filter((m) => m.length === 2 && m[0] === 13 && m[1] === 4);
      const base = R.moves(st([[0, 1], [1, -1], [30, -1]])).filter((m) => m[0] === 0);
      return {
        n: s0.b.length, counts: [s0.b.filter((v) => v === 1).length, s0.b.filter((v) => v === -1).length], empty: s0.b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0),
        start: R.moves(s0).length, free, must, after: { b: [after.b[28], after.b[23], after.b[13], after.b[8]], cap: after.cap, mx: after.mx, res: R.result(after) }, apex, base,
      };
    });
    expect(r.n).toBe(37);
    expect(r.counts).toEqual([16, 16]);
    expect(r.empty).toEqual([16, 17, 18, 19, 20]);
    expect(r.start).toBe(9);
    expect(r.free).toContainEqual([28, 18]);
    expect(r.free).toContainEqual([28, 18, 8]);
    expect(r.free.some((m) => m.length === 2 && m[1] !== 18)).toBe(true); // ordinary steps are allowed too
    expect(r.must).toEqual([[28, 18, 8]]); // compulsory: the whole series, nothing else
    expect(r.after.b).toEqual([0, 0, 0, 1]);
    expect(r.after.cap).toEqual([2, 0]);
    expect(r.after.mx).toEqual([2, 0]);
    expect(r.after.res).toBe(null);
    expect(r.apex).toEqual([[13, 4]]); // over the apex of the triangle
    expect(r.base).toContainEqual([0, 2]); // along the base of the triangle
  });

  test('the computer plays legal moves to the end, quickly', async ({ page }) => {
    await skipIntros(page);
    await page.goto('./#/sixteen-soldiers');
    await loadGames(page, ['sixteen-soldiers']);
    const r = await page.evaluate(() => {
      const R = App.byId['sixteen-soldiers'].rules, rng = App.makeRng(5), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      const out = [];
      for (const cap of ['free', 'must']) {
        let s = R.setup(rng, { cap, tune: { quiet: 80, rep: 3, err: 1, think: 0.3 } }, 2), slow = 0, bad = 0, plies = 0;
        while (!R.result(s) && plies < 400) {
          const t0 = performance.now(), m = R.ai(s, plies % 2 ? 2 : 1, rng);
          slow = Math.max(slow, performance.now() - t0);
          if (!R.moves(s).some((x) => same(x, m))) bad++;
          s = R.apply(s, m); plies++;
        }
        out.push({ res: R.result(s), slow, bad, plies, cap: s.cap });
      }
      return out;
    });
    for (const g of r) {
      expect(g.bad).toBe(0);
      expect(g.res).not.toBe(null);
      expect(g.slow).toBeLessThan(1500);
    }
  });

  test('a move by tapping a soldier, then a point', async ({ page }) => {
    const errors = watchErrors(page);
    await startLocal(page, 'sixteen-soldiers');
    const pt = (i) => page.locator('.ss-pt').nth(i);
    await expect(page.locator('.ss-pt')).toHaveCount(37);
    await expect(page.locator('.ss-pc.ss-p0')).toHaveCount(16);
    await expect(page.locator('.ss-pc.can')).toHaveCount(5);
    await pt(21).click();
    await expect(page.locator('.ss-pt.tg')).toHaveCount(1);
    await pt(16).click();
    await expect(pt(16).locator('.ss-pc.ss-p0')).toHaveCount(1);
    await expect(page.locator('.ss-status')).toContainText('Dark');
    expect(errors.list).toEqual([]);
  });
});
