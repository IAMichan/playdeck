import { test, expect } from '@playwright/test';
import { watchErrors as watchAll, skipIntros, loadGames } from './helpers.mjs';

/** Page errors, ignoring registration problems of other games (they have their own tests). */
function watchErrors(page) {
  const all = watchAll(page);
  return { get list() { return all.filter((e) => !/game "(?!amazons"|dodgem")[a-z0-9-]+" not registered/.test(e)); } };
}

/** Starts a board game for two players on this device, with the given options. */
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

test.describe('dodgem', () => {
  test('rules: moves, leaving the board, boxing in and the perfect computer on 3×3', async ({ page }) => {
    await skipIntros(page);
    await page.goto('./#/dodgem');
    await loadGames(page, ['dodgem']);
    const r = await page.evaluate(() => {
      const R = App.byId.dodgem.rules;
      const s0 = R.setup(App.makeRng(1), { size: 3 }, 2);
      const st = (b, turn, off = [0, 0]) => ({ n: 3, b, off, turn, ply: 4, hm: 0, h: ['x'] });
      // Blue's car on the right edge can leave; Red's car under it can't go up
      const edge = st([0, 0, 1, 0, 0, 0, 0, 0, 2], 0, [1, 1]);
      const out = R.apply(edge, [2, -1]);
      // Red (to move) has no move at all: Blue, who did that, loses
      const boxed = st([0, 0, 0, 1, 0, 0, 2, 1, 0], 1, [0, 1]);
      // the perfect computer plays both sides: the first player always wins on 3×3
      let s = s0, plies = 0;
      while (!R.result(s) && plies < 60) { s = R.apply(s, R.ai(s, 2, App.makeRng(plies))); plies++; }
      // a draw by repetition
      let d = R.setup(App.makeRng(1), { size: 3, tune: { rep: 2 } }, 2);
      for (const m of [[0, 1], [7, 6], [1, 4], [6, 7], [4, 1]]) d = R.apply(d, m);
      return { start: s0.b, moves: R.moves(s0), edge: R.moves(edge), out: R.result(out), boxed: R.result(boxed), selfPlay: R.result(s), rep: R.result(d), points: R.points(out, 0) };
    });
    expect(r.start).toEqual([1, 0, 0, 1, 0, 0, 0, 2, 2]);
    expect(r.moves).toEqual([[0, 1], [3, 4], [3, 6]]);
    expect(r.edge).toContainEqual([2, -1]);
    expect(r.out).toEqual({ winner: 0, reason: 'out' });
    expect(r.boxed).toEqual({ winner: 1, reason: 'blocked' });
    expect(r.selfPlay.winner).toBe(0);
    expect(r.rep).toEqual({ winner: -1, reason: 'repetition' });
    expect(r.points).toBeGreaterThan(100);
  });

  test('pick a car, then a square or the exit', async ({ page }) => {
    const errors = watchErrors(page);
    await startLocal(page, 'dodgem', { size: 3 });
    const cells = page.locator('.dg-c');
    await expect(cells).toHaveCount(16);
    // visual grid 4×4: row 0 holds Red's exits, column 3 Blue's; board square (r, c) is cell (r + 1) * 4 + c
    const sq = (r, c) => cells.nth((r + 1) * 4 + c);
    await expect(page.locator('.dg-c.mv')).toHaveCount(2);
    await sq(0, 0).click();
    await expect(sq(0, 0)).toHaveClass(/sel/);
    await expect(page.locator('.dg-c.tg')).toHaveCount(1); // right only: down is taken
    await sq(0, 1).click();
    await expect(sq(0, 1).locator('.dg-car.b')).toHaveCount(1);
    // Red: up from the bottom row
    await sq(2, 2).click();
    await sq(1, 2).click();
    await expect(sq(1, 2).locator('.dg-car.r')).toHaveCount(1);
    expect(errors.list).toEqual([]);
  });
});

test.describe('amazons', () => {
  test('rules: the start, a move in two steps, being stuck and counting closed areas', async ({ page }) => {
    await skipIntros(page);
    await page.goto('./#/amazons');
    await loadGames(page, ['amazons']);
    const r = await page.evaluate(async () => {
      const R = App.byId.amazons.rules;
      const s0 = R.setup(App.makeRng(1), { size: 10 }, 2);
      const whites = s0.b.map((v, i) => (v === 1 ? i : -1)).filter((i) => i >= 0);
      const blacks = s0.b.map((v, i) => (v === 2 ? i : -1)).filter((i) => i >= 0);
      const s1 = R.apply(s0, [93, 33, 93]);
      // 6×6: White's only amazon in the corner, walled in by arrows: White (to move) loses
      const b = Array(36).fill(0); b[0] = 1; b[1] = 3; b[6] = 3; b[7] = 3; b[35] = 2;
      const stuck = R.result({ n: 6, b, turn: 0, ply: 9, ar: [4, 5] });
      // closed areas: White has a room of 8, Black a room of 2; it is decided at once
      const c = Array(36).fill(3);
      for (const i of [0, 1, 2, 3, 6, 7, 8, 9, 12]) c[i] = 0; c[0] = 1;
      for (const i of [34, 35, 29]) c[i] = 0; c[35] = 2;
      const sealed = R.result({ n: 6, b: c, turn: 1, ply: 20, ar: [10, 10] });
      // the computer: a legal move in time slices
      const m = await R.ai(R.setup(App.makeRng(3), { size: 8 }, 2), 2, App.makeRng(3), { cancelled: false });
      const s8 = R.setup(App.makeRng(3), { size: 8 }, 2);
      return { whites, blacks, count: R.moves(s0).length, s1: [s1.b[93], s1.b[33], s1.turn], valid: [R.valid(s0, [93, 33, 93]), R.valid(s0, [93, 33, 34]), R.valid(s0, [93, 94, 96]), R.valid(s0, [3, 4, 5])], stuck, sealed, aiOk: R.valid(s8, m), burn: R.setup(App.makeRng(5), { size: 8, tune: { burn: 3, amz: 2 } }, 2).b.filter((v) => v === 3).length };
    });
    expect(r.whites).toEqual([60, 69, 93, 96]);
    expect(r.blacks).toEqual([3, 6, 30, 39]);
    expect(r.count).toBe(2176);
    expect(r.s1).toEqual([3, 1, 1]);
    expect(r.valid).toEqual([true, true, false, false]);
    expect(r.stuck).toEqual({ winner: 1, reason: 'stuck' });
    expect(r.sealed.winner).toBe(0);
    expect(r.sealed.reason).toBe('sealed');
    expect(r.aiOk).toBe(true);
    expect(r.burn).toBe(6);
  });

  test('a move in the board: amazon, square, step back, arrow', async ({ page }) => {
    const errors = watchErrors(page);
    await startLocal(page, 'amazons', { size: 6 });
    const sq = (i) => page.locator('.amz-sq').nth(i);
    await expect(page.locator('.amz-sq')).toHaveCount(36);
    await expect(page.locator('.amz-sq.mv')).toHaveCount(4);
    // 6×6: White at b1 (31), e1 (34), a3 (24), f3 (29)
    await sq(31).click();
    await expect(sq(31)).toHaveClass(/sel/);
    await sq(19).click(); // b3: two squares up
    await expect(page.locator('.amz-sq.at').first()).toBeVisible();
    await expect(sq(19).locator('.amz-pc.moving')).toHaveCount(1);
    // step back: choose the square again
    await page.getByRole('button', { name: 'Step back' }).click();
    await expect(sq(31)).toHaveClass(/sel/);
    await sq(25).click(); // b2
    await sq(31).click(); // shoot back where she came from
    await expect(sq(31).locator('.amz-x')).toHaveCount(1);
    await expect(sq(25).locator('.amz-pc.w')).toHaveCount(1);
    await expect(page.locator('.amz-status')).toContainText('Black');
    expect(errors.list).toEqual([]);
  });
});

/* A whole round against the computer in level 1: the player always takes the first move it is offered. */
for (const [id, pick] of [
  ['dodgem', () => { const a = document.querySelector('.dg-c.mv'); if (!a) return false; a.click(); const t = document.querySelector('.dg-c.tg'); if (t) t.click(); return true; }],
  ['amazons', () => { const a = document.querySelector('.amz-sq.mv'); if (!a) return false; a.click(); document.querySelector('.amz-sq.tg').click(); document.querySelector('.amz-sq.at').click(); return true; }],
]) {
  test(`${id}: a round against the computer ends with the end screen`, async ({ page }) => {
    test.setTimeout(120000);
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto('./');
    await loadGames(page, [id]);
    await page.goto(`./#/${id}/level/1`);
    const again = page.locator('.stage button[data-icon="restart"]');
    for (let i = 0; i < 200 && !(await again.count()); i++) { await page.evaluate(pick); await page.waitForTimeout(150); }
    await expect(again).toHaveCount(1);
    await expect(page.locator('.modal h2')).toBeVisible();
    expect(errors.list).toEqual([]);
  });
}
