import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* 'How many players?' on Together (js/shell/home.js S.countShelf): pick a number and see every game for that group,
   without setting up a whole game night. */

test('Together lists the games for the number of players you pick', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/together');
  const sec = page.locator('.count-sec');
  await expect(sec).toBeVisible();
  // 2 players by default; every game listed really takes 2 (from the registry, no game file loaded)
  await expect(sec.locator('.count-seg button.active')).toHaveText('2');
  const fits = (n) => page.evaluate((n) => App.shell.countGames(n).map((r) => r.game.id), n);
  const two = await fits(2);
  expect(two.length).toBeGreaterThan(12);
  // a game for two together, or a solo game with a score that everyone plays in turn
  expect(await page.evaluate((ids) => ids.every((id) => {
    const g = App.byId[id], p = g.players || g.multiplayer;
    return p ? p.min <= 2 && p.max >= 2 : !!g.score;
  }), two)).toBe(true);
  await expect(sec.locator('.count-note')).toHaveText(new RegExp(`^${two.length} `));
  await expect(sec.locator('.count-grid .tile')).toHaveCount(12);
  await sec.locator('.count-foot button').click();
  await expect(sec.locator('.count-grid .tile')).toHaveCount(two.length);

  // 6 players: fewer games, and the choice is kept for the next visit
  await sec.locator('.count-seg button', { hasText: '6' }).click();
  const six = await fits(6);
  expect(six.length).toBeLessThan(two.length);
  await expect(sec.locator('.count-note')).toHaveText(new RegExp(`^${six.length} `));
  await page.reload();
  await expect(page.locator('.count-sec .count-seg button.active')).toHaveText('6');

  // a tile opens the game
  const first = six[0];
  await page.locator('.count-sec .count-grid .tile').first().click();
  await expect(page).toHaveURL(new RegExp(`#/${first}$`));
  expect(errors).toEqual([]);
});

test('a solo game can be played in turns straight from Together', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/together');
  const sec = page.locator('.count-sec');
  await sec.locator('.count-kinds button', { hasText: /Take turns|Om de beurt/ }).click();
  const turns = await page.evaluate(() => App.shell.countGames(2).filter((r) => r.how === 'turns').map((r) => r.game.id));
  expect(turns).toContain('sudoku');
  await expect(sec.locator('.count-note')).toHaveText(new RegExp(`^${turns.length} `));
  await page.goto('./#/party/sudoku');
  // two players: the active profile and a guest
  await page.locator('.pp-add input').fill('Sam');
  await page.locator('.pp-add button').click();
  await page.locator('.btn.primary.block').click();
  await expect(page.locator('.party-handoff')).toBeVisible();
  await page.locator('.party-handoff .btn.primary').click();
  await expect(page.locator('.party-handoff')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => !!(App.shell.current && App.shell.current()))).toBe(true);
  expect(errors).toEqual([]);
});
