import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Durak (js/games/durak.js): beating, throwing in, taking, refilling, the durak at the end, the computer and a round. */

async function open(page) {
  await skipIntros(page);
  await page.goto('./#/durak');
  await page.locator('.tb-mode').first().waitFor();
  await loadGames(page, ['durak']);
}

test('rules: 36 cards, 6 each, the trump under the stock and the lowest trump leads', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('durak').rules;
    const s = R.setup(App.makeRng(7), {}, 3);
    const all = s.hands.flat().concat(s.stock);
    const trumps = s.hands.map((h) => h.filter((c) => c.slice(-1) === s.trump).map((c) => ['6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'].indexOf(c.slice(0, -1))));
    const lows = trumps.map((t) => (t.length ? Math.min(...t) : 99));
    const big = R.setup(App.makeRng(7), { tune: { low: 2, hand: 8 } }, 4);
    return { n: all.length, uniq: new Set(all).size, sizes: s.hands.map((h) => h.length), trumpBottom: s.stock[0] === s.trumpCard && s.trumpCard.slice(-1) === s.trump,
      leader: s.att, lowest: lows.indexOf(Math.min(...lows)), anyTrump: Math.min(...lows) < 99, big: big.hands.flat().length + big.stock.length, bigHand: big.hands[0].length,
      beats: [R.beats('9h', '7h', 's'), R.beats('7h', '9h', 's'), R.beats('6s', 'Ah', 's'), R.beats('Ah', '6s', 's'), R.beats('Kd', 'Qh', 's'), R.beats('As', 'Ks', 's')] };
  });
  expect(r.n).toBe(36);
  expect(r.uniq).toBe(36);
  expect(r.sizes).toEqual([6, 6, 6]);
  expect(r.trumpBottom).toBe(true);
  if (r.anyTrump) expect(r.leader).toBe(r.lowest);
  expect(r.big).toBe(52);
  expect(r.bigHand).toBe(8);
  expect(r.beats).toEqual([true, false, true, false, false, true]);
  expect(errors).toEqual([]);
});

test('rules: attack, beat, throw in a matching rank, then the bout is beaten and the defender attacks', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('durak').rules;
    let s = R.setup(App.makeRng(3), {}, 2);
    s.trump = 's'; s.trumpCard = '6s'; s.stock = ['6s', '7d', '8d', '9d', '10d'];
    s.hands = [['7h', '7c', 'Kd', '9c', '6h', 'Ac'], ['9h', '8c', 'Qs', '6d', '6c', 'Jd']];
    s.att = 0; s.def = 1; s.turn = 0; s.ph = 'attack';
    const first = R.moves(s).length;
    s = R.apply(s, { a: '7h' });
    const defMoves = R.moves(s);
    s = R.apply(s, { d: '9h' });
    const addMoves = R.moves(s); // 7c and 9c match a rank on the table
    s = R.apply(s, { a: '7c' });
    s = R.apply(s, { d: '8c' });
    s = R.apply(s, { pass: 1 });
    return { first, defMoves, addMoves, ph: s.ph, att: s.att, def: s.def, gone: s.gone.length, sizes: s.hands.map((h) => h.length), stock: s.stock.length };
  });
  expect(r.first).toBe(6);
  expect(r.defMoves).toEqual([{ d: '9h' }, { d: 'Qs' }, { take: 1 }]);
  expect(r.addMoves).toEqual([{ a: '7c' }, { a: '9c' }, { pass: 1 }]);
  expect(r.ph).toBe('attack');
  expect(r.att).toBe(1); // the defender beat it all: now the defender attacks
  expect(r.def).toBe(0);
  expect(r.gone).toBe(4);
  expect(r.sizes).toEqual([6, 6]); // both refilled, the attacker first
  expect(r.stock).toBe(1);
});

test('rules: taking picks up the table, attackers may add before, and the attack passes on', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('durak').rules;
    let s = R.setup(App.makeRng(3), {}, 3);
    s.trump = 's'; s.trumpCard = '6s'; s.stock = [];
    s.hands = [['7h', '7c'], ['8d', '6d', '9c'], ['7d', 'Ah']];
    s.att = 0; s.def = 1; s.turn = 0; s.ph = 'attack';
    s = R.apply(s, { a: '7h' });
    s = R.apply(s, { take: 1 });
    const phase = s.ph, who = s.turn; // the attacker may add the other 7
    s = R.apply(s, { a: '7c' }); // seat 0 is now empty-handed; seat 2 may add the 7d
    const next = s.turn;
    s = R.apply(s, { a: '7d' });
    // the defender holds 3 cards: no more than 3 open cards, so nobody may add more: the bout ends
    return { phase, who, next, hands: s.hands, out: s.out, att: s.att, def: s.def, result: R.result(s) };
  });
  expect(r.phase).toBe('take');
  expect(r.who).toBe(0);
  expect(r.next).toBe(2);
  expect(r.hands[1].sort()).toEqual(['6d', '7c', '7d', '7h', '8d', '9c'].sort());
  expect(r.out).toEqual([0]); // empty stock and no cards: out
  expect(r.att).toBe(2); // after a take the attack passes the defender
  expect(r.def).toBe(1);
  expect(r.result).toBeNull();
});

test('rules: the last player holding cards is the durak; both out at once is a draw', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('durak').rules;
    const s = R.setup(App.makeRng(3), {}, 2);
    s.trump = 's'; s.trumpCard = '6s'; s.stock = [];
    s.hands = [['7h'], ['9h', '8c']];
    s.att = 0; s.def = 1; s.turn = 0; s.ph = 'attack';
    let a = R.apply(R.apply(s, { a: '7h' }), { d: '9h' });
    const lost = { result: R.result(a), durak: a.durak, win: R.points(a, 0), lose: R.points(a, 1) };
    const t = Object.assign({}, s, { hands: [['7h'], ['9h']] });
    a = R.apply(R.apply(t, { a: '7h' }), { d: '9h' });
    return { lost, draw: { result: R.result(a), durak: a.durak } };
  });
  expect(r.lost.result).toEqual({ winner: 0 });
  expect(r.lost.durak).toBe(1);
  expect(r.lost.win).toBeGreaterThanOrEqual(100);
  expect(r.lost.lose).toBeLessThan(100);
  expect(r.draw.result).toEqual({ winner: -1 });
  expect(r.draw.durak).toBe(-1);
});

test('the computer only makes legal moves and finishes games at every level and table size', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('durak').rules;
    let bad = null, finished = 0, games = 0, takes = 0;
    for (const n of [2, 3, 4]) for (const level of [0, 1, 2]) for (const add of ['all', 'first']) for (const tune of [{}, { low: 2, hand: 8 }, { hand: 4 }]) {
      const rng = App.makeRng(n * 1000 + level * 100 + games);
      let s = R.setup(rng, { add, tune }, n);
      games++;
      for (let i = 0; i < 3000 && !R.result(s); i++) {
        const m = R.ai(s, level, rng);
        if (!R.moves(s).some((x) => JSON.stringify(x) === JSON.stringify(m))) { bad = { n, level, m, ph: s.ph }; break; }
        if (m.take) takes++;
        s = R.apply(s, m);
      }
      if (R.result(s)) finished++;
      if (bad) break;
    }
    return { bad, finished, games, takes };
  });
  expect(r.bad).toBeNull();
  expect(r.finished).toBe(r.games);
  expect(r.takes).toBeGreaterThan(0);
});

test('the hard computer is the durak less often than the easy one', async ({ page }) => {
  await open(page);
  const wins = await page.evaluate(() => {
    const R = App.turnbased.def('durak').rules;
    let w = 0;
    for (let g = 0; g < 80; g++) {
      const rng = App.makeRng(5000 + g);
      let s = R.setup(rng, {}, 2);
      const lv = g % 2 ? [2, 0] : [0, 2];
      while (!R.result(s)) s = R.apply(s, R.ai(s, lv[s.turn], rng));
      if (s.durak === lv.indexOf(0)) w++;
    }
    return w;
  });
  expect(wins).toBeGreaterThan(48);
});

test('a whole round against the computer, to the end screen', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.evaluate(() => App.store.set('aiPace', 'fast'));
  await page.locator('.tb-mode').first().click();
  await expect(page.locator('.dk-table')).toBeVisible();
  const end = page.locator('.modal-bg', { hasText: /You won|You lost|Draw/ });
  let played = 0;
  const until = Date.now() + 90_000;
  while (Date.now() < until && !(await end.count())) {
    const card = page.locator('.dk-hand button.dk-card').first();
    if (await card.isVisible().catch(() => false)) { await card.click(); played++; }
    else if (await page.locator('.dk-take, .dk-done').first().isVisible().catch(() => false)) await page.locator('.dk-take, .dk-done').first().click();
    else await page.waitForTimeout(120);
  }
  await expect(end).toBeVisible();
  expect(played).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('against three computers on a phone: the table fits', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const errors = watchErrors(page);
  await open(page);
  await page.locator('.dk-crowd').waitFor();
  await page.locator('.tb-setup .seg button', { hasText: '3' }).click();
  await page.locator('.dk-crowd').click();
  await expect(page.locator('.tb-player')).toHaveCount(4);
  for (let i = 0; i < 12; i++) {
    const card = page.locator('.dk-hand button.dk-card').first();
    if (await card.isVisible().catch(() => false)) await card.click();
    else if (await page.locator('.dk-take, .dk-done').first().isVisible().catch(() => false)) await page.locator('.dk-take, .dk-done').first().click();
    else await page.waitForTimeout(150);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});
