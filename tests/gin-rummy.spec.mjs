import { test, expect } from '@playwright/test';
import { watchErrors as watchAll, skipIntros, loadGames } from './helpers.mjs';

/* Gin Rummy (js/games/gin-rummy.js): melding, laying off, the scoring of a knock, gin and an undercut, whole matches
   between computers and a hand through the UI against the computer. */

function watchErrors(page) {
  const all = watchAll(page);
  return { get list() { return all.filter((e) => !/game "(?!gin-rummy")[a-z0-9-]+" not registered/.test(e)); } };
}
async function open(page) {
  await skipIntros(page);
  await page.goto('./#/gin-rummy');
  await page.locator('.tb-mode').first().waitFor();
  await loadGames(page, ['gin-rummy']);
}

test('rules: the best melds, deadwood and laying off', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const G = App.turnbased.def('gin-rummy').rules._gr;
    // 7s can make a set or finish the run 5-6-7 of hearts: the best choice leaves the least deadwood
    const a = G.arrange(['5h', '6h', '7h', '7s', '7k', '7r', 'Ar', '2r', '3r', 'Hs']);
    const a2 = G.arrange(['5h', '6h', '7h', '7s', '7k', 'Hs', 'Vk', 'Ar', '2r', '3r']);
    const b = G.arrange(['Ah', '2h', '3h', '4h', 'Vh', 'Hh', 'As', '9k', '9r', '9h']);
    const lay = G.layAll([['4s', '5s', '6s'], ['9k', '9r', '9h']], ['3s', '2s', '9s', 'Hk']);
    return { a: { dw: a.dw, melds: a.melds.length, dead: a.dead }, a2: { dw: a2.dw, dead: a2.dead }, b: { dw: b.dw, dead: b.dead }, lay };
  });
  expect(r.a.dw).toBe(10); // the run 5-6-7 of hearts, the other three sevens and A-2-3 of diamonds: only the king left
  expect(r.a.melds).toBe(3);
  expect(r.a.dead).toEqual(['Hs']);
  expect(r.a2.dw).toBe(31); // the 7 of hearts is worth more in the set: 5 and 6 of hearts, queen and king left
  expect(r.a2.dead).toEqual(['5h', '6h', 'Vk', 'Hs']);
  expect(r.b.dw).toBe(21); // A-2-3-4 of hearts and the 9s; Q, K of hearts and the ace of spades left
  expect(r.b.dead).toEqual(['As', 'Vh', 'Hh']);
  expect(r.lay.laid.sort()).toEqual(['2s', '3s', '9s']); // the 3 makes room for the 2
  expect(r.lay.left).toEqual(['Hk']);
});

test('scoring: a knock, an undercut and gin', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('gin-rummy').rules;
    const base = R.setup(App.makeRng(7), { target: '100' }, 2);
    const at = (k, hands) => { const s = JSON.parse(JSON.stringify(base)); s.hands = hands; R._gr.showdown(s, k); return { res: s.res, tot: s.tot, phase: s.phase }; };
    // seat 0 knocks with 5 deadwood (the 5 of clubs); seat 1 has 3s and can lay off the 4 of spades
    const knock = at(0, [['As', '2s', '3s', '7h', '8h', '9h', 'Br', 'Vr', 'Hr', '5k'], ['4s', '9k', '9r', '9s', 'Hs', 'Hh', 'Vh', '6k', '7k', '2r']]);
    // seat 0 knocks with 9, seat 1 has only 6 after laying off: undercut
    const under = at(0, [['As', '2s', '3s', '7h', '8h', '9h', 'Br', 'Vr', 'Hr', '9k'], ['4s', '5s', '9r', '9s', '9h', '2k', '3k', 'Ah', 'Ar', '2r']]);
    // gin: no deadwood at all, nothing can be laid off
    const gin = at(1, [['4s', '9k', '9r', '9s', 'Hs', 'Hh', 'Vh', '6k', '7k', '2r'], ['As', '2s', '3s', '7h', '8h', '9h', '10r', 'Br', 'Vr', 'Hr']]);
    return { knock, under, gin };
  });
  expect(r.knock.res.type).toBe('knock');
  expect(r.knock.res.laid).toEqual(['4s']);
  expect(r.knock.res.dw).toEqual([5, 45]); // seat 1: the 9s are a set, the 4 is laid off
  expect(r.knock.res.pts).toBe(40);
  expect(r.knock.tot).toEqual([40, 0]);
  expect(r.under.res.type).toBe('under');
  expect(r.under.res.to).toBe(1);
  expect(r.under.res.dw[1]).toBeLessThanOrEqual(r.under.res.dw[0]);
  expect(r.under.res.pts).toBe(r.under.res.dw[0] - r.under.res.dw[1] + 25);
  expect(r.gin.res.type).toBe('gin');
  expect(r.gin.res.laid).toEqual([]);
  expect(r.gin.res.dw[0]).toBe(49);
  expect(r.gin.res.pts).toBe(25 + 49);
});

test('whole matches between computers end with a winner and the bonuses', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('gin-rummy').rules;
    const out = [];
    for (let g = 0; g < 6; g++) {
      let s = R.setup(App.makeRng(100 + g), { target: '50' }, 2);
      const rng = App.makeRng(g + 1);
      let n = 0;
      while (!R.result(s) && n++ < 5000) {
        const m = R.ai(s, g % 3, rng);
        if (!R.moves(s).some((x) => JSON.stringify(x) === JSON.stringify(m))) return { bad: m };
        s = R.apply(s, m);
      }
      const res = R.result(s);
      out.push({ winner: res && res.winner, fin: s.fin, tot: s.tot, won: s.won, top: Math.max(...s.tot), cards: s.hands[0].length + s.hands[1].length + s.stock.length + s.discard.length });
    }
    return out;
  });
  for (const m of r) {
    expect(m.bad).toBeUndefined();
    expect(m.top).toBeGreaterThanOrEqual(50);
    expect(m.winner).toBe(m.tot.indexOf(m.top));
    expect(m.fin[m.winner]).toBe(m.top + 100 + 25 * m.won[m.winner]);
    expect(m.cards).toBe(52);
  }
  expect(errors.list).toEqual([]);
});

test('a hand against the computer through the UI, up to the result', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await open(page);
  await page.locator('.tb-mode').first().click();
  await expect(page.locator('.gr-hand .gr-card')).toHaveCount(10);
  // play: draw from the stock, knock when possible, otherwise throw the last loose card
  for (let i = 0; i < 160; i++) {
    if (await page.locator('.gr-panel').count()) break;
    const knock = page.locator('.gr-actions .gr-knock');
    if (await knock.count()) { await knock.click(); continue; }
    const pass = page.locator('.gr-actions button', { hasText: /^Pass$/ });
    if (await pass.count()) { await pass.click(); continue; }
    if (await page.locator('.gr-stock.can').count()) { await page.locator('.gr-stock').click(); continue; }
    const cards = page.locator('.gr-grp.dead button.gr-card');
    if (await cards.count()) { await cards.last().click(); await page.locator('.gr-actions .btn.primary').click(); continue; }
    const any = page.locator('.gr-hand button.gr-card');
    if (await any.count()) { await any.last().click(); await page.locator('.gr-actions .btn.primary').click(); continue; }
    await page.waitForTimeout(250);
  }
  const panel = page.locator('.gr-panel');
  await expect(panel).toBeVisible();
  await expect(panel.locator('.gr-sheet')).toBeVisible();
  const next = panel.locator('button', { hasText: 'Next hand' });
  if (await next.count()) {
    await next.click();
    await expect(page.locator('.gr-hand .gr-card').first()).toBeVisible();
  }
  expect(errors.list).toEqual([]);
});
