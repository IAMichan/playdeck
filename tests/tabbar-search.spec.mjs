import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* The tab bar (js/shell/nav.js): three tabs, the search button that turns the bar into a search field, and the strip
   with the game played last. */

test('the search button turns the tab bar into a search field for Play', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/together');
  const bar = page.locator('.tabbar');
  await expect(bar.locator('.tabs a')).toHaveCount(3);
  await expect(bar.locator('.tabs a.on')).toHaveAttribute('href', '#/together');

  // from another tab: Play, with the field in the bar focused and Play's own field hidden
  await bar.locator('.tab-find').click();
  await expect(page).toHaveURL(/#\/$/);
  const field = bar.locator('.tab-input');
  await expect(field).toBeFocused();
  await expect(bar.locator('.tabs')).toHaveCount(0);
  await expect(page.locator('#app .home .search')).toBeHidden();

  // typing filters Play's games; the cross clears the field, a second tap closes it
  await field.fill('sudoku');
  await expect(page.locator('#app .home .grid')).toContainText('Sudoku');
  await bar.locator('.tab-clear').click();
  await expect(field).toHaveValue('');
  await expect(page.locator('#app .home .shelves')).toBeVisible();
  await bar.locator('.tab-clear').click();
  await expect(bar.locator('.tabs a.on')).toHaveAttribute('href', '#/');
  await expect(page.locator('#app .home .search')).toBeVisible();

  // Escape closes it too, and Make is under Together now
  await bar.locator('.tab-find').click();
  await page.keyboard.press('Escape');
  await expect(bar.locator('.tab-find')).toBeVisible();
  await page.goto('./#/together');
  await expect(page.locator('.mode', { hasText: 'Make' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('tab screens: today lives on Play, Together groups the modes, no back button on a tab', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  // #/daily asks for today's leaderboards: answer with nothing instead of the real server
  await page.context().route(/\/rest\/v1\/rpc\/sk_daily_(count|board)$/, (route) => route.request().method() === 'OPTIONS'
    ? route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'apikey, authorization, content-type' } })
    : route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: null }));
  await page.goto('./#/');
  const bar = page.locator('.tabbar');
  await expect(bar.locator('.tabs a')).toHaveText([/Play/, /Together/, /Me/]);
  // today's challenge has no tab of its own: its count sits on Play, the Today card opens #/daily as a sub-screen
  await expect(bar.locator('.tabs a[href="#/"] .tab-count')).toHaveText('0/3');
  await expect(bar.locator('.tabs a[href="#/daily"]')).toHaveCount(0);
  await expect(page.locator('.home .today')).toBeVisible();
  // Play no longer repeats Together: no modes and no party shelf there
  await expect(page.locator('.home .mode, .home .party-shelf')).toHaveCount(0);
  await page.locator('.today .td-week').click();
  await expect(page).toHaveURL(/#\/daily$/);
  await expect(bar).toBeHidden();
  await expect(page.locator('.game-top [aria-label="Back"]')).toBeVisible();

  // Together: the app top bar, no back button, the games for a number of players first, then the modes by how you
  // play, the party games under one device
  await page.goto('./#/together');
  await expect(page.locator('.game-top')).toHaveCount(0);
  await expect(page.locator('.tabpage .hero h1')).toContainText('Together');
  await expect(page.locator('.tp-sec .section-h h2')).toHaveText(['How many players?', 'On one device', 'Everyone their own phone', 'Apart', 'Make and share']);
  await expect(page.locator('.tp-sec:not(.count-sec)').first().locator('.mode')).toHaveText([/Game night/, /Tournament/]);
  // 'All' on the party games opens Play with the Party filter
  await page.locator('.tabpage .party-shelf .more').click();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.locator('.home .filtered-h h2')).toHaveText('Party');

  // Me: a tab too, so the app top bar and no back button
  await page.goto('./#/profile');
  await expect(page.locator('.game-top')).toHaveCount(0);
  await expect(page.locator('.tabpage .pf-head')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the strip above the tabs plays the last game again, and can be put away', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.addInitScript(() => localStorage.setItem('playdeck:meta', JSON.stringify({ sudoku: { plays: 1, wins: 0, last: 1 }, snake: { plays: 2, wins: 0, last: 2 } })));
  await page.goto('./');
  const strip = page.locator('.tabbar .resume');
  await expect(strip).toContainText('Snake');
  await expect(strip.locator('.resume-go')).toHaveAttribute('href', '#/snake');
  await strip.locator('.resume-x').click();
  await expect(strip).toHaveCount(0);
  await page.waitForLoadState('networkidle'); // the strip's game loads ahead of time: let it finish before the reload
  await page.reload();
  await expect(page.locator('.tabbar .tabs')).toBeVisible();
  await expect(page.locator('.tabbar .resume')).toHaveCount(0);
  expect(errors).toEqual([]);
});
