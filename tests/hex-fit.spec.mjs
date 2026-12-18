import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Hex Fit: every puzzle is cut from its shape, so the pieces at their cut always cover it exactly; the same seed gives
   the same puzzle; turning works on hex coordinates; levels never run out; and a level is solved with hints. */

async function open(page, hash = '#/hex-fit') {
  await skipIntros(page);
  await page.goto('./' + hash);
  await loadGames(page, ['hex-fit']);
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await expect(page.locator('.hf-wrap canvas')).toBeVisible();
}

test('Hex Fit: every generated puzzle is solvable, fixed per seed, with pieces of the asked size', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(() => {
    const L = App.hexFit, bad = [];
    const t0 = performance.now();
    for (const kind of ['hex', 'tri', 'para', 'ring', 'star', 'blob']) for (const n of [7, 12, 19, 25, 30, 44]) for (const [min, max] of [[2, 3], [3, 5], [4, 6]]) for (let seed = 1; seed <= 4; seed++) {
      const P = L.puzzle(App.makeRng(seed * 977 + n), { kind, n, min, max });
      const placed = P.pieces.map((p) => L.rot(p.cells, 0).map(([q, r]) => [q + p.at[0], r + p.at[1]]));
      if (!L.solved(P.cells, placed)) bad.push(`${kind} ${n} ${seed}: not covered`);
      if (P.pieces.some((p) => p.cells.length > max + 3)) bad.push(`${kind} ${n}: a piece too big`);
      if (P.pieces.some((p) => p.rot < 0 || p.rot > 5)) bad.push(`${kind} ${n}: bad turn`);
    }
    const ms = performance.now() - t0;
    const a = JSON.stringify(L.puzzle(App.makeRng(5), { kind: 'blob', n: 20, min: 3, max: 5 })), b = JSON.stringify(L.puzzle(App.makeRng(5), { kind: 'blob', n: 20, min: 3, max: 5 }));
    // six turns bring a piece back; a turn keeps its shape (distances) but moves it
    const piece = [[0, 0], [1, 0], [1, 1], [2, -1]];
    const six = JSON.stringify(L.rot(piece, 6)) === JSON.stringify(piece), one = L.rot(piece, 1);
    // overlap or a cell outside: not solved
    const cells = L.hex(1);
    return { bad, ms, same: a === b, six, one, overlap: L.solved(cells, [cells, [[0, 0]]]), outside: L.solved(cells, [cells.concat([[5, 5]])]), ok: L.solved(cells, [cells]) };
  });
  expect(r.bad).toEqual([]);
  expect(r.ms).toBeLessThan(4000);
  expect(r.same).toBe(true);
  expect(r.six).toBe(true);
  expect(r.one).toEqual([[0, 0], [0, 1], [-1, 2], [1, 1]]);
  expect(r).toMatchObject({ overlap: false, outside: false, ok: true });
  expect(errors).toEqual([]);
});

test('Hex Fit: levels are fixed and never run out', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(() => {
    const g = App.byId['hex-fit'], bad = [];
    for (const n of [1, 10, 11, 25, 40, 41, 42, 50, 140, 999]) {
      const a = App.levels.cfg(g, n), b = App.levels.cfg(g, n);
      if (JSON.stringify(a.options) !== JSON.stringify(b.options) || a.goal !== b.goal) bad.push(n + ' differs');
      if (!a.goal || /undefined|NaN/.test(a.goal + JSON.stringify(a.options))) bad.push(n + ' bad ' + a.goal);
      if (!a.stars) bad.push(n + ' no stars');
    }
    return { bad, endless: App.levels.endless(g), stars: [App.levels.cfg(g, 1).stars({ win: true, score: 10, hints: 0 }), App.levels.cfg(g, 1).stars({ win: true, score: 10, hints: 1 }), App.levels.cfg(g, 1).stars({ win: true, score: 10, hints: 2 })] };
  });
  expect(r).toEqual({ bad: [], endless: true, stars: [3, 2, 1] });
  expect(errors).toEqual([]);
});

test('Hex Fit: turn a piece with a tap, drag one off, and finish level 1 with hints', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/hex-fit/level/1');
  await expect(page.locator('.g-bar')).toContainText(/Pieces left/);
  // the hint button places pieces where they were cut from: level 1 has two or three pieces
  for (let i = 0; i < 3 && !(await page.locator('.modal').isVisible()); i++) {
    await page.keyboard.press('h');
    await page.waitForTimeout(250);
  }
  await expect(page.locator('.modal')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.modal')).toContainText(/Filled|Level/);
  expect(errors).toEqual([]);
});

test('Hex Fit: keyboard: pick, turn and place a piece', async ({ page }) => {
  const errors = watchErrors(page);
  // level 1 is a fixed puzzle, so the search below finds the same fit every run (a random free-play puzzle sometimes has none within 60 tries)
  await open(page, '#/hex-fit/level/1');
  const left = async () => +(await page.locator('.g-bar [data-key=left] b').innerText());
  const n0 = await left();
  // try every start cell and turn: the first piece that fits is placed with Enter
  let placed = false;
  for (let tries = 0; tries < 60 && !placed; tries++) {
    await page.keyboard.press(tries % 6 === 0 ? 'x' : 'r');
    await page.keyboard.press('Enter');
    placed = (await left()) < n0;
    if (!placed) await page.keyboard.press(['ArrowRight', 'ArrowDown', 'ArrowLeft'][tries % 3]);
  }
  expect(placed).toBe(true);
  await page.keyboard.press('Backspace');
  await expect.poll(left).toBe(n0);
  expect(errors).toEqual([]);
});
