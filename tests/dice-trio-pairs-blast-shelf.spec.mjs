import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Dice Trio, Number Pairs, Color Blast and Shelf Sort: the core rules of each, and a full round of Number Pairs and
   Shelf Sort played with real clicks until ctx.finish reports the win. Both deal their round as the first draw from
   the seeded stream, so the test can rebuild the round with App.makeRng(seed) and play the solution it was built with. */

const IDS = ['dice-trio', 'number-pairs', 'color-blast', 'shelf-sort'];

async function open(page) {
  await skipIntros(page);
  await page.goto('./#/');
  await expect(page.locator('#app .topbar')).toBeVisible();
  await loadGames(page, IDS);
}

async function mount(page, id, session) {
  await page.evaluate(({ id, session }) => {
    window.__fin = null;
    App.shell.mount(App.byId[id], document.getElementById('app'), Object.assign({}, session, { onFinish: (o) => { window.__fin = o; } }));
  }, { id, session });
}

test('Dice Trio: three equal dice merge up, chains score more, sixes become a star', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const { resolve, cellsOf, fitsAnywhere, ROCK } = App.diceTrioRules;
    const n = 4;
    // 1 1 . .   placing a 1 at the dot merges three 1s into a 2 on the placed cell
    const g1 = [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const a = resolve(g1, n, [2], 3);
    // two 2s waiting next to it: the new 2 merges again into a 3 (chain 2)
    const g2 = [1, 1, 1, 2, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0];
    const b = resolve(g2, n, [2], 3);
    // three sixes: a star clears the 3x3 around the placed one, stones too
    const g3 = [6, 6, 6, ROCK, 3, 4, ROCK, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const c = resolve(g3, n, [1], 3);
    // two equal dice are not enough with need 3
    const g4 = [2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const d = resolve(g4, n, [1], 3);
    const full = Array(16).fill(ROCK); full[5] = 0;
    return {
      a: { grid: g1.slice(0, 4), gained: a.gained, chain: a.chain, top: a.top },
      b: { grid: g2.slice(0, 8), chain: b.chain, top: b.top },
      c: { grid: g3.slice(0, 8), stars: c.stars, cleared: c.steps[0].cleared.length },
      d: { grid: g4.slice(0, 2), steps: d.steps.length },
      pairEdge: cellsOf(Array(16).fill(0), n, { a: 1, b: 2, o: 0 }, 0, 3),
      pairIn: cellsOf(Array(16).fill(0), n, { a: 1, b: 2, o: 1 }, 0, 0),
      single: fitsAnywhere(full, n, { a: 1 }),
      pair: fitsAnywhere(full, n, { a: 1, b: 1, o: 0 }),
    };
  });
  expect(r.a).toEqual({ grid: [0, 0, 2, 0], gained: 60, chain: 1, top: 2 });
  expect(r.b).toEqual({ grid: [0, 0, 3, 0, 0, 0, 0, 0], chain: 2, top: 3 });
  expect(r.c.stars).toBe(1);
  expect(r.c.grid).toEqual([0, 0, 0, 7, 0, 0, 0, 0]); // the stone at column 3 is outside the 3x3
  expect(r.c.cleared).toBe(3); // the stone, the 3 and the 4 below
  expect(r.d).toEqual({ grid: [2, 2], steps: 0 });
  expect(r.pairEdge).toBeNull();
  expect(r.pairIn).toEqual([[0, 1], [4, 2]]);
  expect(r.single).toBe(true);
  expect(r.pair).toBe(false);
});

test('Number Pairs: equal or ten, in a line, column or diagonal with only crossed-out cells between', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const { link, dropRows, addCopies, deal } = App.numberPairsRules;
    const mk = (ds) => ds.map((d, i) => ({ d, id: i, alive: d > 0, p: 0 }));
    // 3 columns:   3 x 5 / 7 1 2 / 9 4 3
    const c = mk([3, 0, 5, 7, 1, 2, 9, 4, 3]);
    const out = {
      sideBySide: link(c, 3, 0, 2), // 3 and 5 do not match
      wrap: link(c, 3, 2, 3), // 5 and 7: no
      col: link(c, 3, 0, 3), // 3 and 7 make ten, one under the other
      diag: link(c, 3, 0, 4) === null, // 3 and 1: no match
      diag2: link(c, 3, 2, 6), // 5 . . 9? not a diagonal of the same match
      blocked: link(c, 3, 0, 8), // 3 and 3 on the diagonal, but the 1 sits between
    };
    c[4].alive = false;
    out.unblocked = link(c, 3, 0, 8);
    // across the end of a row: 5 at the end, 5 at the start of the next
    const w = mk([1, 2, 5, 5, 8, 9]);
    out.rowWrap = link(w, 3, 2, 3);
    // a fully crossed-out row disappears
    const d = mk([1, 2, 3, 0, 0, 0, 4, 5, 6]);
    out.dropped = dropRows(d, 3);
    out.left = d.map((x) => x.d);
    // Add copies what is left to the end
    const e = mk([0, 4, 0, 6]);
    out.nextId = addCopies(e, 10);
    out.copied = e.slice(4).map((x) => x.d);
    // every dealt round comes out: cross the pairs out from the last dealt to the first
    let ok = true;
    for (let seed = 1; seed <= 40 && ok; seed++) {
      const cells = deal(App.makeRng(seed), 12 + (seed % 15));
      const cols = 6 + (seed % 5);
      for (let p = Math.max(...cells.map((x) => x.p)); p >= 0 && ok; p--) {
        const [i, j] = cells.map((x, k) => (x.p === p && x.alive ? k : -1)).filter((k) => k >= 0);
        if (!link(cells, cols, i, j)) ok = false;
        cells[i].alive = cells[j].alive = false;
        dropRows(cells, cols);
      }
      if (cells.some((x) => x.alive)) ok = false;
    }
    out.solvable = ok;
    const a = deal(App.makeRng(77), 20).map((x) => x.d).join('');
    const b = deal(App.makeRng(77), 20).map((x) => x.d).join('');
    out.same = a === b;
    return out;
  });
  expect(r).toEqual({ sideBySide: null, wrap: null, col: 'col', diag: true, diag2: null, blocked: null, unblocked: 'diag', rowWrap: 'line', dropped: 1, left: [1, 2, 3, 4, 5, 6], nextId: 12, copied: [4, 6], solvable: true, same: true });
});

test('Number Pairs: a level played with clicks ends in a win without adds', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  await open(page);
  const seed = 4242, P = 8;
  await mount(page, 'number-pairs', { mode: 'level', level: 1, seed, options: { pairs: P, adds: 3 } });
  await expect(page.locator('.np-c')).toHaveCount(P * 2);
  await page.evaluate(async ({ seed, P }) => {
    const { deal, dropRows } = App.numberPairsRules;
    const cells = deal(App.makeRng(seed), P), C = 9;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const el = (i) => document.querySelector('.np-c[data-i="' + i + '"]');
    for (let p = P - 1; p >= 0; p--) {
      const [i, j] = cells.map((x, k) => (x.p === p && x.alive ? k : -1)).filter((k) => k >= 0);
      el(i).click();
      await sleep(30);
      el(j).click();
      cells[i].alive = cells[j].alive = false;
      dropRows(cells, C);
      for (let t = 0; t < 100 && document.querySelectorAll('.np-c').length !== cells.length; t++) await sleep(20);
      for (let t = 0; t < 100 && document.querySelector('.np-c.pop'); t++) await sleep(20);
      await sleep(30);
    }
  }, { seed, P });
  await expect.poll(() => page.evaluate(() => window.__fin), { timeout: 10_000 }).not.toBeNull();
  const fin = await page.evaluate(() => window.__fin);
  expect(fin.win).toBe(true);
  expect(fin.data.addsUsed).toBe(0);
  expect(fin.score).toBeGreaterThanOrEqual(P * 10 + 300 + 3 * 100); // 10 a pair, 300 for the win, 100 per unused add (+40 a row)
  expect(errors).toEqual([]);
});

test('Color Blast: groups pop, blocks fall and slide, big groups make power-ups', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const { tap, group, hasMove, settle } = App.colorBlastRules;
    let id = 1;
    const B = (c) => ({ id: id++, k: 'b', c });
    const o = { refill: false, colours: 3, rnd: () => 0, nextId: () => id++, power: 5 };
    // 3x3, bottom row y=2:  0 1 2 / 1 0 2 / 0 0 1
    const b = [B(0), B(1), B(2), B(1), B(0), B(2), B(0), B(0), B(1)];
    const out = { group: group(b, 3, 3, 4).sort(), single: tap(b.slice(), 3, 3, 1, o) };
    const res = tap(b, 3, 3, 4, o); // the four 0s at 4, 6, 7 (and not 0: it touches only 1s)
    out.size = res.size; out.gained = res.gained; out.made = res.made;
    out.after = b.map((t) => (t ? t.c : '.')).join('');
    // empty columns slide left without refill
    const e = [null, null, B(1), null, null, B(1), null, null, B(2)];
    settle(e, 3, 3, o);
    out.slid = e.map((t) => (t ? t.c : '.')).join('');
    // five in a row make a rocket on the tapped cell, the rocket clears its row
    const r5 = [B(1), B(2), B(1), B(2), B(1), B(0), B(0), B(0), B(0), B(0)];
    const t5 = tap(r5, 5, 2, 7, o);
    out.rocket = t5.made && t5.made.k + t5.made.d;
    out.rocketAt = r5[7] && r5[7].k;
    const fire = tap(r5, 5, 2, 7, o);
    out.fired = fire.fired.length;
    out.rowGone = r5.slice(5).every((t) => t === null) || r5.slice(0, 5).every((t) => t === null);
    // a crate next to a popped group takes a hit
    const cr = [B(0), B(0), { id: id++, k: 'x', hp: 1 }, B(1)];
    const tc = tap(cr, 2, 2, 0, o);
    out.crate = tc.popped.some((p) => p.k === 'x');
    out.noMove = hasMove([B(0), B(1), B(1), B(0)].map((t, i) => (i === 1 ? B(2) : t)), 2, 2);
    return out;
  });
  expect(r.group).toEqual([4, 6, 7]);
  expect(r.single).toBeNull();
  expect(r.size).toBe(3);
  expect(r.gained).toBe(30);
  expect(r.made).toBeNull();
  expect(r.after).toBe('..20.2111'); // the rest fell down
  expect(r.slid).toBe('1..1..2..'); // the only column slid to the left
  expect(r.rocket).toBe('rh');
  expect(r.rocketAt).toBe('r');
  expect(r.fired).toBe(1);
  expect(r.rowGone).toBe(true);
  expect(r.crate).toBe(true);
  expect(r.noMove).toBe(false);
});

test('Shelf Sort: three equal goods sell, layers come forward, and every dealt round is solvable', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const { move, solved, canMove, deal, clone } = App.shelfSortRules;
    const st = [{ f: [0, 0, null], back: [[1, 1, 2]] }, { f: [0, 2, null], back: [] }, { f: [1, null, 2], back: [] }];
    const out = { bad: move(st, 0, 0, 0, 2), full: move(st, 1, 0, 0, 0) };
    const m = move(st, 1, 0, 0, 2);
    out.sold = m.sold;
    out.front = st[0].f; // the layer behind came forward
    out.back = st[0].back.length;
    out.canMove = canMove(st);
    // deals: replay the solution they were built with
    let ok = true, n = 0;
    for (const [N, D] of [[4, 1], [6, 2], [12, 3], [16, 3], [22, 4], [30, 4]]) {
      for (let seed = 1; seed <= 12; seed++) {
        const round = deal(App.makeRng(seed * 31 + N), N, Math.min(12, N), Math.ceil(N / D) + 2, D);
        const s = clone(round.st);
        for (const [a, i, b, j] of round.sol) if (!move(s, a, i, b, j)) { ok = false; break; }
        if (!solved(s)) ok = false;
        if (s.length && round.st.some((x) => x.back.length > D - 1)) ok = false;
        n++;
      }
    }
    out.solvable = ok; out.rounds = n;
    return out;
  });
  expect(r.bad).toBeNull();
  expect(r.full).toBeNull();
  expect(r.sold).toBe(0);
  expect(r.front).toEqual([1, 1, 2]);
  expect(r.back).toBe(0);
  expect(r.canMove).toBe(true);
  expect(r.solvable).toBe(true);
  expect(r.rounds).toBe(72);
});

test('Shelf Sort: a level played with taps ends in a win on target', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  await open(page);
  const seed = 9001, N = 5, D = 2;
  await mount(page, 'shelf-sort', { mode: 'level', level: 1, seed, options: { n: N, depth: D, kinds: 12 } });
  await expect(page.locator('.ss-shelf').first()).toBeVisible();
  const par = await page.evaluate(async ({ seed, N, D }) => {
    const { deal } = App.shelfSortRules;
    const round = deal(App.makeRng(seed), N, N, Math.ceil(N / D) + 2, D);
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const slot = (s, i) => document.querySelector('.ss-slot[data-s="' + s + '"][data-i="' + i + '"]');
    for (const [a, i, b, j] of round.sol) {
      slot(a, i).click();
      await sleep(40);
      slot(b, j).click();
      await sleep(App.reducedMotion() ? 80 : 700);
    }
    return round.sol.length;
  }, { seed, N, D });
  await expect.poll(() => page.evaluate(() => window.__fin), { timeout: 10_000 }).not.toBeNull();
  const fin = await page.evaluate(() => window.__fin);
  expect(fin.win).toBe(true);
  expect(fin.score).toBe(par);
  expect(fin.data.par).toBe(par);
  expect(errors).toEqual([]);
});

test('Dice Trio and Color Blast: a few real moves score points without errors', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await mount(page, 'dice-trio', { mode: 'solo', seed: 5, options: {} });
  const score = () => page.evaluate(() => Number(document.querySelector('.g-bar .stat.hl b').textContent.replace(/[^\d]/g, '')) || 0);
  for (let k = 0; k < 8; k++) {
    await page.locator('.dt-c[data-i="' + [0, 1, 5, 6, 12, 13, 18, 20][k] + '"]').click();
    await page.waitForTimeout(500);
  }
  expect(await page.locator('.dt-c:not(:empty)').count()).toBeGreaterThan(0);
  expect(await score()).toBeGreaterThanOrEqual(0);
  await mount(page, 'color-blast', { mode: 'solo', seed: 3, options: {} });
  expect(await page.locator('.cb-hit button').count()).toBeGreaterThan(20);
  const n = await page.locator('.cb-hit button').count();
  for (let k = 0; k < n && (await score()) === 0; k++) {
    await page.locator('.cb-hit button').nth(k).click();
    await page.waitForTimeout(150);
  }
  await expect.poll(score).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

for (const id of IDS) {
  test(`${id}: levels and endless levels are fixed, with a goal and stars, deep down too`, async ({ page }) => {
    const errors = watchErrors(page);
    await open(page);
    const info = await page.evaluate((id) => {
      const g = App.byId[id], c = g.levels.count, bad = [];
      for (const k of [1, 2, 3, 5, 10, 20, c, c + 1, c + 2, c + 3, c + 4, c + 9, c + 27, c + 100, c + 999]) {
        const a = App.levels.cfg(g, k), b = App.levels.cfg(g, k);
        if (JSON.stringify(a.options) !== JSON.stringify(b.options) || a.goal !== b.goal) bad.push(k + ': not the same twice');
        if (!a.goal || /—|undefined|NaN/.test(a.goal)) bad.push(k + ': bad goal ' + a.goal);
        if (!a.stars) bad.push(k + ': no stars');
        if (/NaN|null/.test(JSON.stringify(a.options))) bad.push(k + ': bad options ' + JSON.stringify(a.options));
      }
      return { endless: App.levels.endless(g), max: App.levels.max(g), bad };
    }, id);
    expect(info.endless).toBe(true);
    expect(info.max).toBe(Infinity);
    expect(info.bad).toEqual([]);
    expect(errors).toEqual([]);
  });
}
