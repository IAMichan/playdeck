import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Bridges: the generator gives valid puzzles with exactly one solution for many seeds, sizes and Sandbox values within
   a time budget; every hint step agrees with that solution; Make's check tells one solution from two; and a puzzle is
   built through the UI (drag, tap-tap, keyboard, undo, hint) to the end screen without console errors. */

test('Bridges generator: unique, valid puzzles for every size, quickly', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./#/');
  await loadGames(page, ['bridges']);
  const res = await page.evaluate(() => {
    const B = App.byId.bridges._br, out = { bad: [], worst: 0, puzzles: 0, stepSolved: 0 };
    const sets = [{}, { dens: 11 }, { dens: 20 }, { dens: 28, dbl: 60, loops: 60, len: 4 }, { dens: 6, dbl: 10, loops: 0, len: 10 }];
    for (const o of sets) for (const n of [7, 9, 11, 13, 15]) for (let s = 1; s <= 6; s++) {
      const t0 = performance.now(), p = B.generate(n, s * 977 + n, o), dt = performance.now() - t0;
      out.worst = Math.max(out.worst, dt); out.puzzles++;
      const tag = `${n}×${n} seed ${s} ${JSON.stringify(o)}`;
      if (p.isl.length < 3) out.bad.push(tag + ': too few islands');
      if (p.isl.some(([r, c, v]) => r < 0 || c < 0 || r >= n || c >= n || v < 1 || v > 8)) out.bad.push(tag + ': bad island');
      const r = B.solve(n, p.isl, 200000);
      if (r.count !== 1) out.bad.push(tag + ': ' + r.count + ' solutions');
      else if (r.sols[0].join() !== p.sol.join()) out.bad.push(tag + ': the solution differs');
      // the solution keeps every rule: counts, at most two, no crossings, one group
      const G = B.graph(n, p.isl), sol = p.sol;
      p.isl.forEach(([, , v], i) => { if (G.adj[i].reduce((a, e) => a + sol[e], 0) !== v) out.bad.push(tag + ': count of island ' + i); });
      sol.forEach((k, e) => { if (k < 0 || k > 2) out.bad.push(tag + ': edge ' + e); if (k) G.cross[e].forEach((f) => { if (sol[f]) out.bad.push(tag + ': crossing'); }); });
      const seen = new Set([0]), st = [0];
      while (st.length) { const i = st.pop(); for (const e of G.adj[i]) if (sol[e]) { const j = G.edges[e].a === i ? G.edges[e].b : G.edges[e].a; if (!seen.has(j)) { seen.add(j); st.push(j); } } }
      if (seen.size !== p.isl.length) out.bad.push(tag + ': not one group');
      // every hint step is sound: it never builds more than the solution has
      const cur = sol.map(() => 0);
      for (let k = 0; k < 4 * sol.length + 4; k++) {
        const s2 = B.findStep(G, cur);
        if (!s2) break;
        s2.add.forEach(([e, x]) => { if (x > sol[e] || x <= cur[e]) out.bad.push(tag + ': wrong step ' + s2.rule); cur[e] = x; });
      }
      if (cur.join() === sol.join()) out.stepSolved++;
    }
    return out;
  });
  expect(res.bad).toEqual([]);
  expect(res.worst, 'slowest puzzle in ms').toBeLessThan(2000);
  expect(res.stepSolved / res.puzzles, 'share the hints solve on their own').toBeGreaterThan(0.9);
});

test('Bridges Make: the check counts one solution, or two with the islands that differ', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./#/');
  await loadGames(page, ['bridges']);
  const r = await page.evaluate(() => {
    const c = App.byId.bridges.create, B = App.byId.bridges._br;
    const square = { v: 1, n: 7, isl: [[0, 0, 3], [0, 2, 3], [2, 0, 3], [2, 2, 3]] }; // a square of 3s: two ways
    const p = B.generate(9, 42, {});
    const made = { v: 1, n: 9, isl: p.isl };
    return {
      blank: c.validate(c.blank(9)).length, square: c.solve(square), touch: c.validate({ v: 1, n: 7, isl: [[0, 0, 1], [0, 1, 1]] }).length,
      odd: c.validate({ v: 1, n: 7, isl: [[0, 0, 1], [0, 2, 2]] }).length, made: c.validate(made).length, unique: c.solve(made).count,
    };
  });
  expect(r.blank).toBeGreaterThan(0);
  expect(r.square.count).toBe(2);
  expect(r.square.at.sort()).toEqual([0, 1, 2, 3]);
  expect(r.touch).toBeGreaterThan(0);
  expect(r.odd).toBeGreaterThan(0);
  expect(r.made).toBe(0);
  expect(r.unique).toBe(1);
});

test('Bridges: build the bridges with drag, tap and keys, undo and hint, to the end screen', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/bridges');
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await expect(page.locator('.br-board .br-isl').first()).toBeVisible();
  const info = await page.evaluate(() => {
    const b = document.querySelector('.br-board').br;
    return { n: b.G.n, isl: b.G.isl, edges: b.G.edges.map((e) => [e.a, e.b]), dir0: b.G.dir[0], sol: b.sol };
  });
  const cur = () => page.evaluate(() => document.querySelector('.br-board').br.cur);

  // keyboard: Enter picks island 0, an arrow towards a neighbour builds there; three presses go round to none
  await page.evaluate(() => document.querySelector('.br-board').focus());
  const d = info.dir0.findIndex((e) => e >= 0), e0 = info.dir0[d], key = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'][d];
  await page.keyboard.press('Enter');
  await page.keyboard.press(key);
  expect((await cur())[e0]).toBe(1);
  await page.keyboard.press(key);
  expect((await cur())[e0]).toBe(2);
  await page.keyboard.press(key);
  expect((await cur())[e0]).toBe(0);
  await page.keyboard.press('Escape');

  // undo goes back one step
  await page.evaluate(() => App.view.undo());
  expect((await cur())[e0]).toBe(2);
  await page.evaluate(() => App.view.undo());
  await page.evaluate(() => App.view.undo());
  expect((await cur()).every((x) => x === 0)).toBe(true);

  // an explained hint opens its panel
  await page.evaluate(() => App.view.hint());
  await expect(page.locator('.hx-panel')).toBeVisible();
  await page.locator('.hx-close').click();

  // build the solution: the first bridge by tapping two islands, the rest by dragging towards the neighbour
  await page.locator('.br-board').scrollIntoViewIfNeeded();
  const box = await page.locator('.br-board svg').boundingBox();
  const at = (i) => { const [r, c] = info.isl[i]; return [box.x + ((c + 0.5) / info.n) * box.width, box.y + ((r + 0.5) / info.n) * box.height]; };
  const cell = box.width / info.n;
  const todo = info.sol.map((k, e) => [e, k]).filter(([, k]) => k > 0);
  let first = true;
  for (const [e, k] of todo) {
    const [a, b] = info.edges[e], [ax, ay] = at(a), [bx, by] = at(b);
    for (let t = 0; t < k; t++) {
      if (first) {
        await page.mouse.click(ax, ay);
        await page.mouse.click(bx, by);
        first = false;
      } else {
        const ux = Math.sign(bx - ax), uy = Math.sign(by - ay);
        await page.mouse.move(ax, ay);
        await page.mouse.down();
        await page.mouse.move(ax + ux * cell * 0.9, ay + uy * cell * 0.9, { steps: 4 });
        await page.mouse.up();
      }
    }
    expect((await cur())[e], 'edge ' + e).toBe(k);
  }
  await expect(page.locator('.modal')).toBeVisible({ timeout: 8000 });
  await expect(page.locator('.modal')).toContainText(/All islands connected|Alle eilanden verbonden/);
  expect(errors).toEqual([]);
});
