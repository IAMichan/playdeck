import { test, expect } from '@playwright/test';
import { gameIds, skipIntros, watchErrors, gameButton } from './helpers.mjs';

test('every game names its maker and the day it was added', async ({ page }) => {
  await page.goto('./#/');
  const missing = await page.evaluate(() => App.games.filter((g) => !App.authors(g).length || !/^\d{4}-\d{2}-\d{2}$/.test(g.added || '')).map((g) => g.id));
  expect(missing).toEqual([]);
  expect(await page.evaluate(() => App.games.length)).toBe(gameIds.length);
  // the contract rejects anything that is not a GitHub username or a date
  const errors = await page.evaluate(() => App.validateGame({ id: 'zz', name: 'Z', cat: 'puzzle', desc: 'd', icon: '', mount() {}, by: 'not a name', added: '7-12-2026' }));
  expect(errors.join(' ')).toContain('"by"');
  expect(errors.join(' ')).toContain('"added"');
});

test('Settings open the changelog and the credits; the help dialog leaves the credits out', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/');
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await page.locator('.settings-row', { hasText: "What's new" }).getByRole('button').click();
  await expect(page).toHaveURL(/#\/changelog$/);
  await expect(page.locator('.cl-row').first()).toBeVisible();
  expect(await page.locator('.cl-row:not(.cl-change):not(.cl-app)').count()).toBe(gameIds.length); // one row per game, plus its changes
  await expect(page.locator('.cl-row:not(.cl-change):not(.cl-app)', { hasText: 'Sudoku' })).toContainText('Added by @IAMichan');
  await expect(page.locator('.cl-row a').first()).toHaveAttribute('href', 'https://github.com/IAMichan');

  await page.getByRole('tab', { name: 'Credits' }).click();
  await expect(page).toHaveURL(/#\/credits$/);
  await expect(page.locator('.cr-maker', { hasText: '@IAMichan' })).toContainText(`${gameIds.length} games`);
  await expect(page.getByText('jsQR')).toBeVisible();

  // back returns to Settings, and from there to where Settings was opened
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL(/#\/settings$/);
  await expect(page.locator('.game-title b', { hasText: 'Settings' })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL(/#\/$/);

  await page.goto('./#/sudoku');
  await gameButton(page, 'How to play');
  await expect(page.locator('.modal h2', { hasText: 'Sudoku' })).toBeVisible();
  await expect(page.locator('.modal')).not.toContainText('Made by');
  await expect(page.locator('.modal').getByRole('button', { name: 'All credits' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the contract checks the changes to a game', async ({ page }) => {
  await page.goto('./#/');
  const base = { id: 'zz', name: 'Z', cat: 'puzzle', desc: 'd', icon: '', by: 'IAMichan', added: '2026-12-07' };
  const errs = (changes) => page.evaluate(([b, c]) => App.validateGame(Object.assign({}, b, { mount() {}, changes: c })), [base, changes]);
  expect(await errs([{ by: 'someone', date: '2026-12-09', what: 'Hard mode' }, { by: ['a', 'b'], date: '2026-12-10', what: 'Levels' }])).toEqual([]);
  const bad = (await errs([{ by: 'not a name', date: '9-12-2026', what: '', extra: 1 }])).join(' ');
  for (const k of ['.by', '.date', '.what', '"extra"']) expect(bad).toContain(k);
  expect((await errs('x')).join(' ')).toContain('"changes"');
});

test('the gear in a game shows its settings, its makers and every change', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/sudoku');
  await page.evaluate(() => App.loadMetaExtra && App.loadMetaExtra()); // the changes load while idle: not after the ones set here
  await page.evaluate(() => {
    App.games.forEach((g) => { if (g.id !== 'sudoku') delete g.changes; }); // only the changes below count here
    App.byId.sudoku.changes = Array.from({ length: 6 }, (_, i) => ({ by: i % 2 ? 'helper-one' : ['helper-two', 'IAMichan'], date: '2026-12-1' + i, what: 'Change ' + (i + 1) }));
  });
  await gameButton(page, 'Game settings');
  const dlg = page.locator('.modal');
  await expect(dlg.locator('.gs-head h2')).toHaveText('Sudoku');
  await expect(dlg.locator('.opt-pills button').first()).toBeVisible(); // the difficulty is there too
  // makers: the maker first, then the others by number of changes
  await expect(dlg.locator('.gc-person')).toHaveCount(3);
  await expect(dlg.locator('.gc-person').first()).toContainText('@IAMichan');
  await expect(dlg.locator('.gc-person').first()).toContainText('Maker · 3 changes');
  await expect(dlg.locator('.gc-count')).toHaveText('6 changes');
  // timeline: newest first, folded after four, the day the game was added at the bottom
  await expect(dlg.locator('.gc-change').first()).toContainText('Change 6');
  await expect(dlg.locator('.gc-change')).toHaveCount(5);
  await dlg.getByRole('button', { name: 'Show the other 2' }).click();
  await expect(dlg.locator('.gc-change')).toHaveCount(7);
  await dlg.getByRole('button', { name: 'Show fewer' }).click();
  await expect(dlg.locator('.gc-change')).toHaveCount(5);
  await expect(dlg.locator('.gc-birth')).toContainText('Added the game to Playdeck');
  await expect(dlg.locator('.gc-change a', { hasText: '@helper-one' }).first()).toHaveAttribute('href', 'https://github.com/helper-one');
  // the changelog and credits count the changes
  await dlg.locator('.gc-foot').getByRole('button', { name: 'All credits' }).click();
  await expect(page).toHaveURL(/#\/credits$/);
  await expect(page.locator('.modal-bg')).toHaveCount(0);
  await expect(page.locator('.cr-maker', { hasText: '@IAMichan' })).toContainText('3 changes');
  await expect(page.locator('.pg-sec', { hasText: 'Improved by' }).locator('.cr-maker')).toHaveCount(2);
  await page.getByRole('tab', { name: "What's new" }).click();
  await expect(page.locator('.cl-row.cl-change')).toHaveCount(6);
  await expect(page.locator('.cl-row.cl-change').first()).toContainText('Changed by @helper-one');
  expect(errors).toEqual([]);
});

test("What's new lists the changes to the app and marks what is new since the last look", async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/changelog');
  await expect(page.locator('.cl-row.cl-app').first()).toBeVisible();
  // every line of NEWS has a date and a text in both languages, newest first
  const news = await page.evaluate(() => App.news.map((n) => ({ date: n.date, what: n.what })));
  expect(news.length).toBeGreaterThan(0);
  for (const n of news) { expect(n.date).toMatch(/^\d{4}-\d{2}-\d{2}$/); expect(n.what.length).toBeGreaterThan(10); }
  expect(news.map((n) => n.date)).toEqual(news.map((n) => n.date).sort().reverse());
  expect(await page.locator('.cl-row.cl-app').count()).toBe(news.length);
  // the first look marks the newest day; the next look marks nothing, until something newer comes
  const fresh = page.locator('.cl-row.cl-new');
  expect(await fresh.count()).toBeGreaterThan(0);
  await expect(page.locator('.cl-fresh')).toContainText('new since you last looked');
  await page.goto('./#/settings');
  await page.goto('./#/changelog');
  await expect(page.locator('.cl-row').first()).toBeVisible();
  await expect(fresh).toHaveCount(0);
  // set the old look away from What's new: a late redraw of that screen writes the newest day again
  await page.goto('./#/settings');
  await expect(page.locator('.cl-row')).toHaveCount(0);
  await page.evaluate(() => App.store.set('news-seen', { d: '2000-01-01', k: [] }));
  await page.goto('./#/changelog');
  await expect(page.locator('.cl-row').first()).toBeVisible();
  await expect(fresh).toHaveCount(await page.locator('.cl-row').count());
  expect(errors).toEqual([]);
});

test('a long history stays short: people fold into +N, changes by day, ten more at a time', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/sudoku');
  await page.evaluate(() => {
    const names = Array.from({ length: 14 }, (_, i) => 'helper-' + i);
    // 40 changes on 20 days, two a day
    App.byId.sudoku.changes = Array.from({ length: 40 }, (_, i) => ({ by: names[i % 14], date: '2026-11-' + String(1 + Math.floor(i / 2)).padStart(2, '0'), what: 'Change ' + (i + 1) }));
  });
  await gameButton(page, 'Game settings');
  const dlg = page.locator('.modal');
  await expect(dlg.locator('.gc-count')).toHaveText('40 changes');
  // the maker and five helpers, then a +N chip that shows the rest
  await expect(dlg.locator('.gc-person:not(.gc-all)')).toHaveCount(6);
  await dlg.getByRole('button', { name: 'Show all 15 people' }).click();
  await expect(dlg.locator('.gc-person')).toHaveCount(15);
  // four changes on two days, each date once
  await expect(dlg.locator('.gc-change:not(.gc-birth .gc-change)')).toHaveCount(4);
  await expect(dlg.locator('.gc-day:not(.gc-birth)')).toHaveCount(2);
  await expect(dlg.locator('.gc-gap')).toHaveCount(1);
  await dlg.getByRole('button', { name: 'Show 10 more · 36 left' }).click();
  await expect(dlg.locator('.gc-change:not(.gc-birth .gc-change)')).toHaveCount(14);
  await dlg.getByRole('button', { name: 'Show 10 more · 26 left' }).click();
  await dlg.getByRole('button', { name: 'Show 10 more · 16 left' }).click();
  await dlg.getByRole('button', { name: 'Show the other 6' }).click();
  await expect(dlg.locator('.gc-change:not(.gc-birth .gc-change)')).toHaveCount(40);
  await expect(dlg.locator('.gc-day:not(.gc-birth)')).toHaveCount(20);
  await expect(dlg.locator('.gc-gap')).toHaveCount(0);
  await dlg.getByRole('button', { name: 'Show fewer' }).click();
  await expect(dlg.locator('.gc-change:not(.gc-birth .gc-change)')).toHaveCount(4);
  expect(errors).toEqual([]);
});

test('a game without settings still has the gear, with its makers', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./#/block-fit');
  await gameButton(page, 'Game settings');
  await expect(page.locator('.modal .opt-list')).toHaveCount(0);
  await expect(page.locator('.modal .gc-person')).toContainText('@IAMichan');
  await expect(page.locator('.modal .gc-birth')).toBeVisible();
});

test('the credits stay short with many people: games fold, lists fold, and a search field filters', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/');
  await page.evaluate(() => {
    // 30 helpers who each changed a few games
    App.games.forEach((g, i) => { g.changes = [{ by: 'helper-' + (i % 30), date: '2026-12-01', what: 'Fix ' + i }]; });
  });
  await page.goto('./#/credits');
  // the maker's games fold after eight behind a +N chip
  const me = page.locator('.cr-maker', { hasText: '@IAMichan' });
  await expect(me.locator('.cr-chip:not(.cr-more)')).toHaveCount(8);
  await me.locator('.cr-more').click();
  await expect(me.locator('.cr-chip:not(.cr-more)')).toHaveCount(gameIds.length);
  await me.getByRole('button', { name: 'Show fewer' }).click();
  await expect(me.locator('.cr-chip:not(.cr-more)')).toHaveCount(8);
  // the 30 helpers fold after eight
  const improved = page.locator('.pg-sec', { hasText: 'Improved by' });
  await expect(improved.locator('.cr-maker')).toHaveCount(8);
  await improved.getByRole('button', { name: 'Show all 30' }).click();
  await expect(improved.locator('.cr-maker')).toHaveCount(30);
  // the search field finds people by name or game
  const search = page.getByRole('searchbox', { name: 'Search makers' });
  await search.fill('helper-17');
  await expect(improved.locator('.cr-maker')).toHaveCount(1);
  await expect(page.locator('.pg-sec', { hasText: 'Game makers' })).toBeHidden();
  await search.fill('sudoku');
  await expect(page.locator('.pg-sec', { hasText: 'Game makers' }).locator('.cr-maker')).toHaveCount(1);
  await search.fill('nobody-at-all');
  await expect(page.locator('.cr-none')).toBeVisible();
  expect(errors).toEqual([]);
});
