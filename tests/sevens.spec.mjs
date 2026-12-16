import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Sevens / Zevenen (js/games/sevens.js): the rows, forced play and passing, chips, the computer and a round at the table. */

async function open(page) {
  await skipIntros(page);
  await page.goto('./#/sevens');
  await page.locator('.tb-mode').first().waitFor();
  await loadGames(page, ['sevens']);
}

test('rules: the 7 of hearts opens, rows grow from the sevens, and you must play when you can', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('sevens').rules;
    const s = R.setup(App.makeRng(4), {}, 4);
    const all = s.hands.flat();
    const opener = s.hands[s.turn].includes('7h');
    const first = R.moves(s);
    const t = R.setup(App.makeRng(4), {}, 3);
    t.hands = [['7h', '8h', '2c'], ['6h', '7s', 'Kd'], ['9h', '5h', '3c']];
    t.turn = 0;
    const a = R.apply(t, { c: '7h' });
    const fitsA = R.fits(a).sort();
    const mv1 = R.moves(a); // seat 1: 6h and 7s fit
    const b = R.apply(a, { c: '6h' });
    const mv2 = R.moves(b); // seat 2: 5h fits (9h does not yet)
    const c = R.apply(b, { c: '5h' });
    const mv0 = R.moves(c); // seat 0: 8h fits
    const d = R.apply(R.apply(c, { c: '8h' }), { c: '7s' });
    const stuck = R.moves(d); // seat 2: 9h fits now
    const e = Object.assign({}, d, { turn: 0 });
    return { n: all.length, uniq: new Set(all).size, opener, first, fitsA, mv1, mv2, mv0, stuck, pass0: R.moves(e), rows: d.rows };
  });
  expect(r.n).toBe(52);
  expect(r.uniq).toBe(52);
  expect(r.opener).toBe(true);
  expect(r.first).toEqual([{ c: '7h' }]);
  expect(r.fitsA).toEqual(['6h', '7c', '7d', '7s', '8h'].sort());
  expect(r.mv1).toEqual([{ c: '6h' }, { c: '7s' }]);
  expect(r.mv2).toEqual([{ c: '5h' }]);
  expect(r.mv0).toEqual([{ c: '8h' }]);
  expect(r.stuck).toEqual([{ c: '9h' }]);
  expect(r.pass0).toEqual([{ pass: 1 }]); // only 2c left: nothing fits
  expect(r.rows.h).toEqual([4, 7]);
  expect(r.rows.s).toEqual([6, 6]);
  expect(errors).toEqual([]);
});

test('rules: chips pay for passes, the winner takes the pot and a chip per card; aces high moves the ace', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('sevens').rules;
    const s = R.setup(App.makeRng(2), { pass: 'chips' }, 3);
    s.hands = [['7h', '8h'], ['2c', '3c', '4c'], ['Kd']];
    s.turn = 0;
    let a = R.apply(s, { c: '7h' });
    a = R.apply(a, R.moves(a)[0]); // seat 1 passes
    a = R.apply(a, R.moves(a)[0]); // seat 2 passes
    const pot = a.pot;
    a = R.apply(a, { c: '8h' }); // seat 0 is out
    const high = R.setup(App.makeRng(2), { tune: { ace: 1 } }, 2);
    high.rows = { s: null, h: [0, 12], d: null, c: null };
    high.rows.h = [5, 11]; // 7h..Kh with aces high: the ace comes next
    return { pot, chips: a.chips, result: R.result(a), points: R.points(a, 0), loss: R.points(a, 1), highFits: R.fits(high) };
  });
  expect(r.pot).toBe(2);
  expect(r.chips).toEqual([2 + 3 + 1, -1 - 3, -1 - 1]);
  expect(r.result).toEqual({ winner: 0 });
  expect(r.points).toBeGreaterThanOrEqual(100);
  expect(r.loss).toBeLessThan(100);
  expect(r.highFits).toContain('6h');
  expect(r.highFits).toContain('Ah');
});

test('the computer only makes legal moves and finishes games at every level and table size', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('sevens').rules;
    let bad = null, finished = 0, games = 0, passes = 0;
    for (const n of [2, 3, 4, 6]) for (const level of [0, 1, 2]) for (const pass of ['free', 'chips']) for (const free of [0, 1]) {
      const rng = App.makeRng(n * 100 + level * 10 + free);
      let s = R.setup(rng, { pass, tune: { free } }, n);
      games++;
      for (let i = 0; i < 2000 && !R.result(s); i++) {
        const m = R.ai(s, level, rng);
        if (!R.moves(s).some((x) => JSON.stringify(x) === JSON.stringify(m))) { bad = { n, level, m }; break; }
        if (m.pass) passes++;
        s = R.apply(s, m);
      }
      if (R.result(s)) finished++;
      if (bad) break;
    }
    return { bad, finished, games, passes };
  });
  expect(r.bad).toBeNull();
  expect(r.finished).toBe(r.games);
  expect(r.passes).toBeGreaterThan(0);
});

test('the hard computer beats the easy one more often than not', async ({ page }) => {
  await open(page);
  const wins = await page.evaluate(() => {
    const R = App.turnbased.def('sevens').rules;
    let w = 0;
    for (let g = 0; g < 40; g++) {
      const rng = App.makeRng(9000 + g);
      let s = R.setup(rng, {}, 2);
      const lv = g % 2 ? [2, 0] : [0, 2];
      while (!R.result(s)) s = R.apply(s, R.ai(s, lv[s.turn], rng));
      if (R.result(s).winner === lv.indexOf(2)) w++;
    }
    return w;
  });
  expect(wins).toBeGreaterThan(24);
});

test('a whole round against the computer, to the end screen', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.evaluate(() => App.store.set('aiPace', 'fast'));
  await page.locator('.tb-mode').first().click();
  await expect(page.locator('.sv-table')).toBeVisible();
  await expect(page.locator('.sv-row')).toHaveCount(4);
  const end = page.locator('.modal-bg', { hasText: /You won|You lost|Draw/ });
  let played = 0;
  const until = Date.now() + 90_000;
  while (Date.now() < until && !(await end.count())) {
    const card = page.locator('.sv-hand button.sv-card').first();
    if (await card.isVisible().catch(() => false)) { await card.click({ position: { x: 10, y: 30 } }); played++; }
    else if (await page.locator('.sv-pass').isVisible().catch(() => false)) await page.locator('.sv-pass').click();
    else await page.waitForTimeout(120);
  }
  await expect(end).toBeVisible();
  expect(played).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('against more computers: a table of six fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const errors = watchErrors(page);
  await open(page);
  await page.locator('.sv-crowd').waitFor();
  await page.locator('.tb-setup .seg button', { hasText: '5' }).click();
  await page.locator('.sv-crowd').click();
  await expect(page.locator('.tb-player')).toHaveCount(6);
  for (let i = 0; i < 12; i++) {
    const card = page.locator('.sv-hand button.sv-card').first();
    if (await card.isVisible().catch(() => false)) await card.click({ position: { x: 10, y: 30 } });
    else if (await page.locator('.sv-pass').isVisible().catch(() => false)) await page.locator('.sv-pass').click();
    else await page.waitForTimeout(150);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});
