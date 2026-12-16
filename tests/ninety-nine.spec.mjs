import { test, expect } from '@playwright/test';
import { watchErrors as watchAll, skipIntros, loadGames } from './helpers.mjs';

/* Ninety-Nine (js/games/ninety-nine.js): what the cards do, getting stuck and losing tokens, the last player left
   wins, whole games between computers and a card played through the UI. */

function watchErrors(page) {
  const all = watchAll(page);
  return { get list() { return all.filter((e) => !/game "(?!ninety-nine")[a-z0-9-]+" not registered/.test(e)); } };
}
async function open(page) {
  await skipIntros(page);
  await page.goto('./#/ninety-nine');
  await page.locator('.tb-mode').first().waitFor();
  await loadGames(page, ['ninety-nine']);
}

test('rules: the special cards and what fits under 99', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('ninety-nine').rules;
    const A = R._nn.after;
    const s = R.setup(App.makeRng(2), {}, 3);
    s.total = 92; s.hands[0] = ['8h', 'Ah', '4s']; s.turn = 0;
    const legal = R.moves(s);
    const rev = R.apply(s, { c: '4s' });
    return {
      values: [A(50, '7h'), A(50, 'Ah', 1), A(50, 'Ah', 11), A(50, '4k'), A(50, '9r'), A(50, '10s'), A(5, '10s'), A(50, 'Bh'), A(50, 'Vh'), A(3, 'Hh')],
      legal, rev: { dir: rev.dir, total: rev.total, turn: rev.turn, hand: rev.hands[0].length },
    };
  });
  expect(r.values).toEqual([57, 51, 61, 50, 50, 40, 0, 60, 60, 99]);
  expect(r.legal).toEqual([{ c: 'Ah', v: 1 }, { c: '4s' }]); // 8 and the ace as 11 go over 99
  expect(r.rev.dir).toBe(-1);
  expect(r.rev.total).toBe(92);
  expect(r.rev.turn).toBe(2); // reversed: the player on the other side is next
  expect(r.rev.hand).toBe(3); // a new card is drawn
});

test('rules: stuck costs a token and deals again; the last player left wins', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('ninety-nine').rules;
    const s = R.setup(App.makeRng(5), {}, 3);
    s.total = 95; s.hands[1] = ['8h', '7s', 'Bk']; s.turn = 1;
    const moves = R.moves(s);
    const a = R.apply(s, { bust: 1 });
    const end = JSON.parse(JSON.stringify(a));
    end.tokens = [0, 1, 1];
    end.total = 98; end.hands[1] = ['5h', '6h', '7h']; end.turn = 1;
    const b = R.apply(end, { bust: 1 });
    return { moves, tokens: a.tokens, total: a.total, turn: a.turn, deal: a.deal, sizes: a.hands.map((x) => x.length), result: R.result(b), pts: R.points(b, 2) };
  });
  expect(r.moves).toEqual([{ bust: 1 }]);
  expect(r.tokens).toEqual([3, 2, 3]);
  expect(r.total).toBe(0);
  expect(r.turn).toBe(1); // the player who got stuck starts the new deal
  expect(r.deal).toBe(2);
  expect(r.sizes).toEqual([3, 3, 3]);
  expect(r.result).toEqual({ winner: 2 });
  expect(r.pts).toBeGreaterThan(50);
});

test('whole games between computers end with one player left', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('ninety-nine').rules;
    const out = [];
    for (let g = 0; g < 12; g++) {
      const n = 2 + (g % 5);
      let s = R.setup(App.makeRng(60 + g), {}, n);
      const rng = App.makeRng(g);
      let k = 0;
      while (!R.result(s) && k++ < 5000) {
        const m = R.ai(s, g % 3, rng);
        if (!R.moves(s).some((x) => JSON.stringify(x) === JSON.stringify(m))) return { bad: m };
        if (s.total > 99) return { over: s.total };
        s = R.apply(s, m);
      }
      out.push({ alive: s.tokens.filter((t) => t > 0).length, winner: R.result(s).winner, tokens: s.tokens });
    }
    return out;
  });
  expect(r.bad).toBeUndefined();
  expect(r.over).toBeUndefined();
  for (const g of r) {
    expect(g.alive).toBe(1);
    expect(g.tokens[g.winner]).toBeGreaterThan(0);
  }
  expect(errors.list).toEqual([]);
});

test('a card played through the UI against the computer', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.locator('.tb-mode').first().click();
  await expect(page.locator('.nn-hand .nn-card')).toHaveCount(3);
  // whoever starts: wait until it is our turn
  await expect(page.locator('.nn-hand button.nn-card.ok').first()).toBeVisible({ timeout: 10000 });
  const before = Number(await page.locator('.nn-total .num span').textContent());
  const card = page.locator('.nn-hand button.nn-card.ok').first();
  await card.click();
  const ace = page.locator('.nn-actions button');
  if (await ace.count()) await ace.first().click();
  await expect(page.locator('.nn-note')).toContainText(/You play/);
  const after = Number(await page.locator('.nn-total .num span').textContent());
  expect(after).toBeLessThanOrEqual(99);
  expect(Number.isFinite(before)).toBe(true);
  expect(errors.list).toEqual([]);
});
