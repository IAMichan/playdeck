import { test, expect } from '@playwright/test';
import { skipIntros, watchErrors } from './helpers.mjs';

test('the daily challenge is a small, varied selection that is the same for everyone', async ({ page }) => {
  const errors = watchErrors(page);
  // no live server in this test: the leaderboard counts fail quietly, as without internet
  await page.route('**/rest/v1/**', (r) => r.abort('internetdisconnected'));
  await skipIntros(page);
  await page.goto('./#/daily');
  await expect(page.locator('.daily-row')).toHaveCount(3);
  const r = await page.evaluate(() => {
    const days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'];
    const picks = days.map((d) => App.progress.dailyGames(d).map((g) => g.id));
    return {
      sizes: picks.map((p) => p.length),
      stable: JSON.stringify(App.progress.dailyGames('2026-12-07').map((g) => g.id)) === JSON.stringify(picks[0]),
      cats: days.map((d) => new Set(App.progress.dailyGames(d).map((g) => g.cat)).size === 3),
      varies: new Set(picks.map((p) => p.join())).size > 1,
      outside: App.progress.dailyPool().find((g) => !App.progress.isDaily(g)).id,
    };
  });
  expect(r.sizes.every((n) => n === 3)).toBe(true);
  expect(r.stable).toBe(true);
  expect(r.cats.every(Boolean)).toBe(true);
  expect(r.varies).toBe(true);
  // a game that is not in today's selection sends you back to the overview
  await page.goto('./#/daily/' + r.outside);
  await expect(page).toHaveURL(/#\/daily$/);
  expect(errors).toEqual([]);
});

test('a daily attempt counts once: quitting and starting again does not give a fresh try', async ({ page }) => {
  const errors = watchErrors(page);
  // no real server: the daily screen also loads today's leaderboards and counts
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'apikey, authorization, content-type', 'access-control-allow-methods': 'POST, GET, OPTIONS' };
  await page.route(/\/rest\/v1\/rpc\//, (route) => route.fulfill(route.request().method() === 'OPTIONS' ? { status: 204, headers: cors } : { headers: cors, json: [] }));
  await skipIntros(page);
  await page.goto('./#/daily');
  await expect(page.locator('.daily-row')).toHaveCount(3);
  // a game without a saved position, so starting again cannot continue the attempt
  const id = await page.evaluate(() => App.progress.dailyGames().map((g) => g.id).find((x) => !['sudoku', 'murderdoku', 'word-hunt', 'block-fit', 'double-up', 'kakuro', 'letter-lock', 'merge-tiles', 'dice-five'].includes(x)));
  test.skip(!id, 'every daily game today saves its progress');
  await page.goto('./#/daily/' + id);
  await expect(page.locator('.mode-banner.daily')).toContainText('only your first attempt counts');
  // no restart during a counted attempt
  await expect(page.getByRole('button', { name: 'Restart' })).toHaveCount(0);
  await page.goto('./#/daily');
  await page.goto('./#/daily/' + id);
  await expect(page.locator('.mode-banner.daily')).toContainText('practice');
  await expect(page.getByRole('button', { name: 'Restart' })).toHaveCount(1);
  const r = await page.evaluate((g) => App.progress.dailyResult(g), id);
  expect(r).toMatchObject({ win: false, abandoned: true });
  await page.goto('./#/daily');
  await expect(page.locator('.daily-row.done')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('back from a daily game returns to the screen it was opened from', async ({ page }) => {
  const errors = watchErrors(page);
  await page.route('**/rest/v1/**', (r) => r.abort('internetdisconnected'));
  await skipIntros(page);
  await page.goto('./#/');
  const id = await page.evaluate(() => App.progress.dailyGames()[0].id);
  // from Play (the Today path) back goes home
  await page.evaluate((g) => App.go('#/daily/' + g), id);
  await expect(page).toHaveURL(new RegExp('#/daily/' + id + '$'));
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL(/#\/$/);
  // from the challenge screen back goes there
  await page.evaluate(() => App.go('#/daily'));
  await expect(page.locator('.daily-row')).toHaveCount(3);
  await page.locator('.daily-row').first().click();
  await expect(page).toHaveURL(/#\/daily\/[a-z0-9-]+$/);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL(/#\/daily$/);
  expect(errors).toEqual([]);
});

test('resuming a saved daily attempt keeps its clock', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./#/daily');
  const ctxTime = await page.evaluate(() => {
    const game = App.byId.sudoku;
    const hooks = { session: { mode: 'daily', timeFloor: 95 }, restart() {}, finish() {} };
    const ctx = App.makeContext(game, document.createElement('div'), hooks);
    const t = ctx.timer();
    t.reset(12); // the game's own save says 0:12, but you had already played 1:35
    const a = t.get();
    t.reset(0); // a later reset (a new round) is not affected
    const b = t.get();
    ctx._cleanup();
    return [a, b];
  });
  expect(ctxTime).toEqual([95, 0]);
});
