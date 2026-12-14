import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* Spider Solitaire (js/games/spider.js): the deal, the move rules (only one-suit runs move together), dealing from the
   stock, removing a finished run, undo and playing a near-won position to the end screen. Positions are set up with
   the test hook on the game's root (root.spider). */

const api = (page, fn, arg) => page.evaluate(([src, a]) => {
  const sp = document.querySelector('.sp-felt').parentElement.spider;
  return new Function('sp', 'a', src)(sp, a);
}, [fn, arg]);

/** A position: the given columns (all face up) and runs, every other card in the stock. */
const position = (tab, found = []) => {
  const used = new Set([...tab.flat(), ...found.flat()]);
  const stock = [...Array(104).keys()].filter((id) => !used.has(id));
  const up = Array(104).fill(false);
  tab.flat().forEach((id) => { up[id] = true; });
  found.flat().forEach((id) => { up[id] = true; });
  const runs = Array.from({ length: 8 }, (_, f) => found[f] || []);
  return { tab: [...tab, ...Array(10 - tab.length).fill([])].map((c) => c.slice()), up, stock, found: runs, moves: 0 };
};

async function open(page, route) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await skipIntros(page);
  await page.goto('./');
  await page.evaluate(() => { const done = {}; for (let i = 1; i < 60; i++) done[i] = 1; App.profile.set('lv:spider', done); });
  await page.goto('./' + route);
  await expect(page.locator('.sp-card')).toHaveCount(104);
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
}

test.describe('spider', () => {
  test('deals 54 cards in ten columns (6,6,6,6,5,…) with the top cards face up and 50 in the stock', async ({ page }) => {
    const errors = watchErrors(page);
    // a 360 px phone from the start, like the other layout tests: shrinking the window after the page has loaded
    // left mobile WebKit in CI 2 px wider than the window
    await page.setViewportSize({ width: 360, height: 740 });
    await open(page, '#/spider');
    const s = await api(page, 'return sp.state;');
    expect(s.tab.map((c) => c.length)).toEqual([6, 6, 6, 6, 5, 5, 5, 5, 5, 5]);
    expect(s.stock.length).toBe(50);
    expect(new Set([...s.tab.flat(), ...s.stock]).size).toBe(104);
    for (const col of s.tab) col.forEach((id, i) => expect(s.up[id]).toBe(i === col.length - 1));
    await expect(page.locator('.sp-card:not(.down)')).toHaveCount(10);
    await expect(page.locator('.sp .cnt')).toHaveText('5');
    await expect(page.locator('.g-bar')).toContainText('500');
    // fits a phone: ten columns at 360 px without scrolling sideways
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    const right = await page.evaluate(() => Math.max(...[...document.querySelectorAll('.sp-card')].map((c) => c.getBoundingClientRect().right)));
    expect(right).toBeLessThanOrEqual(360);
    expect(errors).toEqual([]);
  });

  test('only a run of one suit moves as a whole; a card goes on any card one higher; a tap finds the column', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, '#/spider/level/21'); // two suits: ids 0-12 and 26-38 spades, 13-25 and 39-51 hearts
    await api(page, 'sp.set(a);', position([
      [12, 11, 10], // K♠ Q♠ J♠: a one-suit run
      [24], // Q♥
      [9, 21], // 10♠ 9♥: mixed suits, no run
      [23], // J♥
      [35], // 10♠
      [25], // K♥
    ]));
    expect(await api(page, 'return sp.move(2, 0, 3);'), 'a mixed-suit pair does not move together').toBe(false);
    expect(await api(page, 'return sp.move(0, 1, 1);'), 'a queen cannot go on a queen').toBe(false);
    // tap the 9♥: it goes onto the 10♠ (any suit, one higher)
    await page.locator('.sp-card[data-id="21"]').click();
    await expect.poll(() => api(page, 'return sp.state.tab[4];')).toEqual([35, 21]);
    expect(await api(page, 'return sp.move(2, 0, 3);'), 'the single 10♠ now goes on the J♥').toBe(true);
    expect(await api(page, 'return sp.move(0, 1, 5);'), 'Q♠ J♠ move together onto the K♥').toBe(true);
    const s = await api(page, 'return sp.state;');
    expect(s.tab[5]).toEqual([25, 11, 10]);
    expect(s.tab[0]).toEqual([12]);
    expect(s.moves).toBe(3);
    expect(await api(page, 'return sp.move(5, 0, 6);'), 'K♥ Q♠ J♠ is not one suit').toBe(false);
    expect(errors).toEqual([]);
  });

  test('dealing puts a face-up card on every column, but not while a column is empty', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, '#/spider');
    const before = await api(page, 'return sp.state;');
    await page.locator('.sp-slot.stock').click({ force: true });
    await expect.poll(() => api(page, 'return sp.state.stock.length;')).toBe(40);
    const after = await api(page, 'return sp.state;');
    after.tab.forEach((col, c) => {
      expect(col.length).toBe(before.tab[c].length + 1);
      expect(after.up[col[col.length - 1]]).toBe(true);
    });
    await expect(page.locator('.sp .cnt')).toHaveText('4');
    // with an empty column the stock refuses
    await api(page, 'sp.set(a);', position([[5], [6], [7], [8], [9], [10], [11], [12], [13]]));
    expect(await api(page, 'return sp.deal();')).toBe(false);
    await expect(page.locator('body')).toContainText('empty column');
    expect(await api(page, 'return sp.state.tab[9].length;')).toBe(0);
    expect(errors).toEqual([]);
  });

  test('a full king-to-ace run of one suit leaves the table; Undo brings it back and costs a point', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, '#/spider'); // one suit
    const kingToTwo = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
    await api(page, 'sp.set(a);', position([[40, ...kingToTwo], [0], [30]]));
    expect(await api(page, 'return sp.move(1, 0, 0);')).toBe(true);
    let s = await api(page, 'return sp.state;');
    expect(s.found.filter((p) => p.length).length).toBe(1);
    expect(s.found[0].length).toBe(13);
    expect(s.tab[0]).toEqual([40]);
    expect(s.up[40]).toBe(true);
    await expect(page.locator('.g-bar')).toContainText('1/8');
    await expect(page.locator('.g-bar')).toContainText('599'); // 500 − 1 move + 100
    await page.keyboard.press('Control+z');
    s = await api(page, 'return sp.state;');
    expect(s.found.every((p) => !p.length)).toBe(true);
    expect(s.tab[0].length).toBe(13);
    expect(s.tab[1]).toEqual([0]);
    expect(s.moves).toBe(0);
    await expect(page.locator('.g-bar')).toContainText('499'); // the undo cost a point
    expect(errors).toEqual([]);
  });

  test('a near-won game plays to the end screen', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, '#/spider');
    const runs = Array.from({ length: 7 }, (_, r) => Array.from({ length: 13 }, (_, j) => 13 * (r + 1) + j));
    const kingToTwo = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
    const p = position([kingToTwo, [0]], runs);
    expect(p.stock.length).toBe(0);
    await api(page, 'sp.set(a);', p);
    await expect(page.locator('.g-bar')).toContainText('7/8');
    // drag the ace onto the two
    const ace = await page.locator('.sp-card[data-id="0"]').boundingBox();
    const two = await page.locator('.sp-card[data-id="1"]').boundingBox();
    await page.mouse.move(ace.x + ace.width / 2, ace.y + 5);
    await page.mouse.down();
    await page.mouse.move(ace.x + ace.width / 2 + 10, ace.y + 20, { steps: 3 });
    await page.mouse.move(two.x + two.width / 2, two.y + two.height / 2, { steps: 6 });
    await page.mouse.up();
    await expect(page.locator('.modal-bg')).toContainText('Spider solved');
    await expect(page.locator('.modal-bg')).toContainText(/1[,.  ]?299/); // 500 − 1 + 8 × 100
    expect(errors).toEqual([]);
  });

  test('a level opens with its goal, deal and suits; the hint marks a move', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, '#/spider/level/1');
    await expect(page.locator('body')).toContainText('Complete 1 run');
    await expect(page.locator('.g-bar')).toContainText('0/1');
    const s = await api(page, 'return sp.state;');
    expect(s.stock.length).toBe(50);
    await page.keyboard.press('h');
    await expect(page.locator('.sp-card.hint, .sp-slot.hint').first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('the tutorial is valid and its practice deal lets the player move and deal', async ({ page }) => {
    const errors = watchErrors(page);
    await open(page, '#/spider');
    expect(await page.evaluate(async () => { await App.shell.loadCoach(); return App.coach.specErrors(App.byId.spider.tutorial); })).toEqual([]);
    await page.evaluate(() => App.shell.startTutorial(App.byId.spider));
    await expect(page.locator('.coach-bubble')).toBeVisible();
    await page.locator('.coach-bubble button', { hasText: 'Next' }).click();
    // step 2: tap a face-up card that fits on another column's bottom card
    const id = await api(page, `const s = sp.state, tops = s.tab.map((c) => c[c.length - 1]);
      return tops.find((t) => tops.some((o) => o % 13 === t % 13 + 1));`);
    expect(id, 'the practice deal has a move').not.toBeUndefined();
    await page.locator(`.sp-card[data-id="${id}"]`).click();
    await expect(page.locator('.coach-bubble')).toContainText('stock');
    await page.locator('.sp-slot.stock').click({ force: true });
    await expect(page.locator('.coach-bubble')).toContainText('one suit');
    expect(await api(page, 'return sp.state.stock.length;')).toBe(40);
    expect(errors).toEqual([]);
  });
});
