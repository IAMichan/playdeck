import { test, expect } from '@playwright/test';
import { watchErrors as watchAll, skipIntros, loadGames } from './helpers.mjs';

/* Go Fish / Vissen (js/games/go-fish.js): asking, going fish, books, the computer's memory, whole games and asking
   through the UI at a table with two computers. */

function watchErrors(page) {
  const all = watchAll(page);
  return { get list() { return all.filter((e) => !/game "(?!go-fish")[a-z0-9-]+" not registered/.test(e)); } };
}
async function open(page) {
  await skipIntros(page);
  await page.goto('./#/go-fish');
  await page.locator('.tb-mode').first().waitFor();
  await loadGames(page, ['go-fish']);
}

test('rules: a hit hands over every card and you go again, a miss means go fish', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('go-fish').rules;
    const s = R.setup(App.makeRng(3), {}, 3);
    s.hands = [['7h', '7s', '9k'], ['7r', '2k', '7k'], ['5h']];
    s.books = [[], [], []];
    s.pond = ['9h', '3h']; // the top of the pond is the last card
    const hit = R.apply(s, { ask: 1, r: '7' });
    const miss = R.apply(s, { ask: 2, r: '9' });
    // fishing the rank you asked for: another turn
    const wish = R.apply(Object.assign(JSON.parse(JSON.stringify(s)), { pond: ['3h', '9s'] }), { ask: 2, r: '9' });
    return {
      moves: R.moves(s).length, hit: { hand: hit.hands[0], books: hit.books[0], other: hit.hands[1], turn: hit.turn, got: hit.log.got },
      miss: { hand: miss.hands[0], turn: miss.turn, fish: miss.log.fish, pond: miss.pond.length, no: miss.no[2]['9'] != null, has: miss.has[0]['9'] && miss.has[0]['9'].k },
      wish: { turn: wish.turn, wish: wish.log.wish },
    };
  });
  expect(r.moves).toBe(2 * 2); // two ranks (7, 9) × two players with cards
  expect(r.hit.got).toBe(2);
  expect(r.hit.books).toEqual(['7']); // four sevens: a book, laid down at once
  expect(r.hit.hand).toEqual(['9k']);
  expect(r.hit.other).toEqual(['2k']);
  expect(r.hit.turn).toBe(0);
  expect(r.miss.fish).toBe('3h');
  expect(r.miss.hand).toContain('3h');
  expect(r.miss.turn).toBe(1);
  expect(r.miss.pond).toBe(1);
  expect(r.miss.no).toBe(true); // everyone heard seat 2 has no nines
  expect(r.miss.has).toBe(1); // and that seat 0 holds one
  expect(r.wish.wish).toBe(true);
  expect(r.wish.turn).toBe(0);
});

test('the computer asks the player who is known to hold the rank', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('go-fish').rules;
    const s = R.setup(App.makeRng(8), {}, 3);
    s.hands = [['5h', 'Vs', '2k'], ['Vh', '3k', '4k'], ['9h', '9s', '8k']];
    s.books = [[], [], []];
    s.t = 10;
    s.has[1].V = { k: 1, t: 9 }; // seat 1 asked for queens a moment ago
    const picks = [];
    for (let i = 0; i < 20; i++) picks.push(JSON.stringify(R.ai(s, 2, App.makeRng(i + 1))));
    return [...new Set(picks)];
  });
  expect(r).toEqual([JSON.stringify({ ask: 1, r: 'V' })]);
});

test('whole games end with all thirteen books', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('go-fish').rules;
    const out = [];
    for (let g = 0; g < 12; g++) {
      const n = 2 + (g % 4);
      let s = R.setup(App.makeRng(40 + g), {}, n);
      const rng = App.makeRng(g);
      let k = 0;
      while (!R.result(s) && k++ < 3000) s = R.apply(s, R.ai(s, g % 3, rng));
      out.push({ books: s.books.reduce((a, b) => a + b.length, 0), result: R.result(s), counts: s.books.map((b) => b.length) });
    }
    return out;
  });
  for (const g of r) {
    expect(g.books).toBe(13);
    const top = Math.max(...g.counts);
    if (g.counts.filter((c) => c === top).length === 1) expect(g.result.winner).toBe(g.counts.indexOf(top));
    else expect(g.result.winner).toBe(-1);
  }
  expect(errors.list).toEqual([]);
});

test('asking through the UI at a table with two computers', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.locator('.gf-crowd').click();
  await expect(page.locator('.gf-opp')).toHaveCount(2);
  const grp = page.locator('.gf-hand button.gf-grp').first();
  await expect(grp).toBeVisible();
  await grp.click();
  await expect(grp).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.gf-ask')).toBeDisabled(); // two players to choose from: tap one
  await page.locator('.gf-opp.can').first().click();
  await expect(page.locator('.gf-say')).toContainText(/You ask/);
  expect(errors.list).toEqual([]);
});
