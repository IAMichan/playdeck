import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

// Together shows party games (a group of 3+ on one device, or one phone each) as a shelf under 'On one device', and
// 'All N' opens them on Play as the 'Party' filter. Built from metadata alone, so no game file has to load.
test('Together shows the party games shelf, and its filter on Play', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/together');
  const shelf = page.locator('.party-shelf');
  await expect(shelf).toBeVisible();
  const expected = await page.evaluate(() => App.games.filter((g) => (g.players && g.players.max >= 3) || g.multiplayer).map((g) => g.name));
  expect(expected.length).toBeGreaterThanOrEqual(8);
  // games made only for a group come first, so the new party games lead the shelf
  for (const id of ['imposter', 'hot-potato', 'explain-it', 'werewolves']) {
    const name = await page.evaluate((id) => App.byId[id].name, id);
    await expect(shelf.locator('.tile', { hasText: name })).toBeVisible();
  }
  await expect(shelf.locator('.tile').first()).toContainText(/players|spelers/);
  // a solo-only game is not on the shelf
  await expect(shelf.locator('.tile', { hasText: await page.evaluate(() => App.byId.sudoku.name) })).toHaveCount(0);

  await shelf.locator('.more').click();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.locator('#app .home .chip.active')).toContainText('Party');
  await expect(page.locator('#app .home .grid .card')).toHaveCount(expected.length);
  await expect(page.locator('.party-shelf')).toHaveCount(0); // not repeated on Play

  // the tile opens the game
  await page.goto('./#/together');
  await page.locator('.party-shelf .tile').first().click();
  await expect(page).toHaveURL(/#\/[a-z-]+$/);
  expect(errors).toEqual([]);
});
