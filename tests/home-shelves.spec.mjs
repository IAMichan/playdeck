import { test, expect } from '@playwright/test';
import { skipIntros, watchErrors } from './helpers.mjs';

/** The first games of a category shelf on a given day, in the order js/shell/home.js shows them. */
const shelfFn = () => {
  window.__shelf = (cat, day, n = 12) => {
    const o = App.shell.shelfOrder(day);
    return App.games.filter((g) => g.cat === cat).sort((a, b) => o[a.id] - o[b.id]).slice(0, n).map((g) => g.id);
  };
};

test('the category shelves show other games every day, and the same ones all day', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/');
  await page.waitForFunction(() => App.shell.suggest && App.shell.shelfOrder);
  await page.evaluate(shelfFn);
  const r = await page.evaluate(() => {
    const cat = Object.keys(App.CATS).sort((a, b) => App.games.filter((g) => g.cat === b).length - App.games.filter((g) => g.cat === a).length)[0];
    const total = App.games.filter((g) => g.cat === cat).length;
    // over two weeks most of the category comes past on the shelf, not only the same twelve
    const seen = new Set();
    for (let d = 1; d <= 14; d++) window.__shelf(cat, `2026-03-${String(d).padStart(2, '0')}`).forEach((id) => seen.add(id));
    const today = App.shell.shelfOrder();
    // a round played today does not reshuffle the shelves (back from a game the tile stands where it stood)
    const first = window.__shelf(cat, null, 1)[0];
    App.shell.meta.played(first, true);
    App.shell.meta.touch(first);
    App.shell.render();
    return { total, seen: seen.size, same: JSON.stringify(App.shell.shelfOrder()) === JSON.stringify(today),
      days: window.__shelf(cat, '2026-03-01').join() !== window.__shelf(cat, '2026-03-02').join() };
  });
  expect(r.total).toBeGreaterThan(12);
  expect(r.days).toBe(true);
  expect(r.seen).toBeGreaterThan(Math.min(r.total, 12) + 6);
  expect(r.same).toBe(true);
  expect(errors).toEqual([]);
});

test('the shelves lean towards games like the ones you play and away from a thumbs down', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./#/');
  await page.waitForFunction(() => App.shell.suggest && App.shell.shelfOrder);
  await page.evaluate(shelfFn);
  const r = await page.evaluate(() => {
    const S = App.shell;
    const days = Array.from({ length: 40 }, (_, i) => `2026-04-${String((i % 28) + 1).padStart(2, '0')}-${i}`);
    // where some games stand on the board shelf, on average over many days (0 = first, 1 = last)
    const shelfPos = (ids) => {
      let sum = 0;
      for (const d of days) { const row = window.__shelf('board', d, 99); ids.forEach((id) => (sum += row.indexOf(id) / row.length)); }
      return sum / (days.length * ids.length);
    };
    for (let i = 0; i < 6; i++) { S.meta.played('chess', true); S.meta.played('mill', true); }
    App.profile.set('votes', { chess: 1, checkers: -1 });
    const fit = S.suggest.affinity();
    // unplayed board games most like chess and mill against the ones least like them
    const fresh = App.games.filter((g) => g.cat === 'board' && !['chess', 'mill', 'checkers'].includes(g.id)).sort((a, b) => fit[b.id] - fit[a.id]);
    const like = shelfPos(fresh.slice(0, 4).map((g) => g.id)), unlike = shelfPos(fresh.slice(-4).map((g) => g.id));
    // a thumbs down hardly ever makes the first twelve of its shelf
    const down = days.filter((d) => window.__shelf('board', d).includes('checkers')).length;
    return { like, unlike, down, fitBoard: fit['chess-puzzles'], fitWord: fit['word-search'], fitDown: fit.checkers };
  });
  expect(r.fitDown).toBe(-1);
  expect(r.fitBoard).toBeGreaterThan(r.fitWord);
  expect(r.like).toBeLessThan(r.unlike - 0.15); // games like yours stand well ahead of games unlike yours
  expect(r.down).toBeLessThanOrEqual(8);
});
