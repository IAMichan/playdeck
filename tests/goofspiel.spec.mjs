import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Goofspiel (js/games/goofspiel.js): secret bids, prizes, ties, the computer never peeking, and a round against it. */

async function open(page) {
  await skipIntros(page);
  await page.goto('./#/goofspiel');
  await page.locator('.tb-mode').first().waitFor();
  await loadGames(page, ['goofspiel']);
}

test('rules: both bid, the higher bid wins the prize, bid cards are gone and the first bidder alternates', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('goofspiel').rules;
    let s = R.setup(App.makeRng(11), {}, 2);
    const prizes = s.prizes.slice().sort((a, b) => a - b);
    const p0 = s.prize;
    s = R.apply(s, { b: 9 });
    const pending = { turn: s.turn, hand0: s.hands[0].length, bid: s.bids[0] }; // the bid stays in the hand until the reveal
    s = R.apply(s, { b: 4 });
    const after = { tot: s.tot.slice(), hands: s.hands.map((h) => h.length), has9: s.hands[0].includes(9), turn: s.turn, round: s.round };
    s = R.apply(s, { b: 5 }); // round 2: seat 1 bids first
    s = R.apply(s, { b: 5 });
    return { prizes, p0, pending, after, tie: s.last, tot2: s.tot.slice(), carry: s.carry };
  });
  expect(r.prizes).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  expect(r.pending).toEqual({ turn: 1, hand0: 13, bid: 9 });
  expect(r.after.tot).toEqual([r.p0, 0]);
  expect(r.after.hands).toEqual([12, 12]);
  expect(r.after.has9).toBe(false);
  expect(r.after.turn).toBe(1);
  expect(r.tie.w).toBe(-1);
  expect(r.tot2).toEqual([r.p0, 0]); // a tie: nobody scores, the prize is discarded
  expect(r.carry).toBe(0);
  expect(errors).toEqual([]);
});

test('rules: with ties carrying over the next prize is worth more, and after 13 rounds the highest total wins', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('goofspiel').rules;
    let s = R.setup(App.makeRng(5), { ties: 'carry' }, 2);
    const first = s.prize;
    s = R.apply(s, { b: 7 });
    s = R.apply(s, { b: 7 });
    const carry = s.carry, second = s.prize;
    s = R.apply(s, { b: 13 });
    s = R.apply(s, { b: 1 }); // round 2: seat 1 bid first (13), seat 0 bids 1
    const won = s.tot.slice();
    // play the rest out: seat 0 always bids its highest, seat 1 its lowest
    while (!R.result(s)) {
      const h = s.hands[s.turn].slice().sort((a, b) => a - b);
      s = R.apply(s, { b: s.turn === 0 ? h[h.length - 1] : h[0] });
    }
    return { first, carry, second, won, result: R.result(s), tot: s.tot, hands: s.hands.map((x) => x.length), pts: [R.points(s, 0), R.points(s, 1)] };
  });
  expect(r.carry).toBe(r.first);
  // round 2 is bid by seat 1 first (13), then seat 0 (1): seat 1 takes the prize plus what was carried
  expect(r.won).toEqual([0, r.first + r.second]);
  expect(r.hands).toEqual([0, 0]);
  expect(r.tot[0] + r.tot[1]).toBe(91);
  expect(r.result.winner).toBe(r.tot[0] > r.tot[1] ? 0 : r.tot[1] > r.tot[0] ? 1 : -1);
  const w = r.result.winner;
  if (w >= 0) { expect(r.pts[w]).toBeGreaterThanOrEqual(100); expect(r.pts[1 - w]).toBeLessThan(100); }
});

test('the computer never looks at a hidden bid, only bids its own cards, and the hard one beats the plain habit', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('goofspiel').rules;
    // the same position with a different hidden bid on the table gives the same answer
    let s = R.setup(App.makeRng(3), {}, 2);
    s = R.apply(s, { b: 2 });
    const a = R.ai(s, 2, App.makeRng(42)), b = R.ai(Object.assign({}, s, { bids: [13, null] }), 2, App.makeRng(42));
    let bad = null, games = 0;
    for (const level of [0, 1, 2]) for (const tune of [{}, { cards: 5 }, { last: 1, err: 3 }]) for (const ties of ['discard', 'carry']) {
      const rng = App.makeRng(level * 31 + games++);
      let t = R.setup(rng, { ties, tune }, 2);
      while (!R.result(t)) {
        const m = R.ai(t, level, rng);
        if (!R.moves(t).some((x) => x.b === m.b)) { bad = { level, m }; break; }
        t = R.apply(t, m);
      }
      if (bad) break;
    }
    // hard (seat by turns) against the normal habit
    let wins = 0, losses = 0;
    for (let g = 0; g < 60; g++) {
      const rng = App.makeRng(700 + g);
      let t = R.setup(rng, {}, 2);
      const lv = g % 2 ? [2, 1] : [1, 2];
      while (!R.result(t)) t = R.apply(t, R.ai(t, lv[t.turn], rng));
      const w = R.result(t).winner;
      if (w === lv.indexOf(2)) wins++; else if (w >= 0) losses++;
    }
    return { same: a.b === b.b, bad, wins, losses };
  });
  expect(r.same).toBe(true);
  expect(r.bad).toBeNull();
  expect(r.wins).toBeGreaterThan(r.losses);
});

test('a whole round against the computer, to the end screen', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.evaluate(() => App.store.set('aiPace', 'fast'));
  await page.locator('.tb-mode').first().click();
  await expect(page.locator('.gs-table')).toBeVisible();
  const end = page.locator('.modal-bg', { hasText: /You won|You lost|Draw/ });
  let bids = 0;
  const until = Date.now() + 90_000;
  while (Date.now() < until && !(await end.count())) {
    const card = page.locator('.gs-hand button.gs-card').last();
    if (await card.isVisible().catch(() => false)) {
      await expect(page.locator('.gs-bid')).toBeDisabled();
      await card.click();
      await expect(card).toHaveAttribute('aria-pressed', 'true');
      await page.locator('.gs-bid').click();
      bids++;
    } else await page.waitForTimeout(120);
  }
  await expect(end).toBeVisible();
  expect(bids).toBe(13);
  expect(errors).toEqual([]);
});

test('together on one device: a hand-over screen before every bid', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const errors = watchErrors(page);
  await open(page);
  await page.locator('.tb-mode').nth(1).click();
  // the shell asks who plays: add a guest and start
  await page.locator('.pp-add input').fill('Sam');
  await page.locator('.pp-add input').press('Enter');
  await page.locator('.modal-bg .actions .btn.primary').click();
  await expect(page.locator('.gs-cover')).toBeVisible();
  await page.locator('.gs-cover button').click();
  await page.locator('.gs-hand button.gs-card').first().click();
  await page.locator('.gs-bid').click();
  // the second player gets the device: the first bid is face down
  await expect(page.locator('.gs-cover')).toBeVisible();
  await expect(page.locator('.gs-table .gs-card.back')).toHaveCount(1);
  await page.locator('.gs-cover button').click();
  await expect(page.locator('.gs-hand button.gs-card')).toHaveCount(13);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});
