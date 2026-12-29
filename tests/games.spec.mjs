import { test, expect } from '@playwright/test';
import { gameIds, watchErrors, skipIntros } from './helpers.mjs';

test('home screen loads and shows all games @smoke', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page); // returning player: straight to the home screen, not the welcome page
  await page.goto('./');
  await expect(page.locator('#app .topbar')).toBeVisible();
  expect(await page.evaluate(() => App.games.length)).toBe(gameIds.length);
  expect(errors).toEqual([]);
});

// the games that also start on the live site (@smoke): one with levels, one on a board, one arcade
const SMOKE = ['sudoku', 'chess', 'block-drop'];

for (const id of gameIds) {
  test(`game ${id} starts without errors${SMOKE.includes(id) ? ' @smoke' : ''}`, async ({ page }) => {
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto('./');
    const levels = await page.evaluate((id) => {
      const g = App.byId[id];
      if (!g || !App.levels.has(g)) return 0;
      const done = {};
      for (let i = 1; i < g.levels.count; i++) done[i] = 1; // unlock all levels
      App.profile.set('lv:' + id, done);
      return g.levels.count;
    }, id);
    const routes = ['#/' + id];
    if (levels) routes.push(`#/${id}/levels`, `#/${id}/level/1`, `#/${id}/level/${Math.ceil(levels / 2)}`, `#/${id}/level/${levels}`);
    for (const route of routes) {
      await page.goto('./' + route);
      await page.waitForTimeout(300);
      await expect(page.locator('.placeholder', { hasText: "couldn't start" }), route).toHaveCount(0);
      if (levels && !route.endsWith('/levels')) await expect(page.locator('.stage .mode-banner.level'), `${route} shows one level bar`).toHaveCount(1);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, `${route} scrolls horizontally`).toBeLessThanOrEqual(1);
      await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
    }
    expect(errors).toEqual([]);
  });
}
