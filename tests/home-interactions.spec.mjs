import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* Small interactions on the home screen (js/shell/nav.js, js/shell/chrome.js, js/shell/home.js): the tab pill that
   follows the active tab, the search button in the top bar and the 'Surprise me' slot machine. */

/** The pill's box and the active tab's icon box (the pill sits behind the icon), relative to the tab bar. */
const pillAndTab = (page) => page.evaluate(() => {
  const bar = document.querySelector('.tabbar').getBoundingClientRect();
  const box = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left - bar.left), Math.round(r.width)]; };
  return { pill: box(document.querySelector('.tab-pill')), tab: box(document.querySelector('.tabbar a.on .tab-ic')) };
});

test('the tab pill lands behind the active tab\'s icon', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/');
  await expect(page.locator('.tabbar.pill-on')).toBeVisible();
  await expect.poll(() => pillAndTab(page).then((b) => JSON.stringify(b.pill) === JSON.stringify(b.tab))).toBe(true);
  await page.locator('.tabbar a[href="#/together"]').click();
  await expect(page.locator('.tabbar a.on')).toHaveAttribute('href', '#/together');
  await expect.poll(() => pillAndTab(page).then((b) => JSON.stringify(b.pill) === JSON.stringify(b.tab))).toBe(true);
  expect(errors).toEqual([]);
});

test('the search button in the top bar focuses the search field', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/');
  await page.locator('.topbar .tb-search').click();
  await expect(page.locator('.home .search input')).toBeFocused();
  await expect(page.locator('.home .search input')).toBeInViewport();
  // only on the home screen: a sub-screen has its own top bar without it
  await page.goto('./#/daily');
  await expect(page.locator('.topbar .tb-search')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Surprise me rolls through games and opens the one it lands on', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./#/');
  await page.locator('.home .btn.surprise').click();
  await expect(page.locator('.roll-ov')).toBeVisible();
  await expect(page.locator('.roll-card.landed')).toBeVisible();
  const name = await page.locator('.roll-name').textContent();
  await expect(page.locator('.roll-ov')).toHaveCount(0);
  await expect(page.locator('.mode-banner.surprise')).toBeVisible();
  await expect(page.locator('.game-title b')).toHaveText(name);
  expect(errors).toEqual([]);
});

test('with reduced motion Surprise me opens a game straight away', async ({ page }) => {
  await skipIntros(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#/');
  await page.locator('.home .btn.surprise').click();
  await expect(page.locator('.mode-banner.surprise')).toBeVisible();
  await expect(page.locator('.roll-ov')).toHaveCount(0);
});

test('search: a count while typing, a clear button, Escape clears, and a way on when nothing matches', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/');
  const home = page.locator('#app .home');
  const input = home.locator('.search input');
  await expect(home.locator('.search-clear')).toBeHidden();
  await input.fill('sudoku');
  await expect(home.locator('.search-count')).toHaveText(/^\d+ games? for "sudoku"$/);
  await expect(home.locator('.grid .card').first()).toBeVisible();
  await home.locator('.search-clear').click();
  await expect(input).toHaveValue('');
  await expect(input).toBeFocused();
  await expect(home.locator('.shelves')).toBeVisible();
  await expect(home.locator('.search-count')).toBeHidden();

  await input.fill('qqqzzz');
  await expect(home.locator('.placeholder')).toContainText('No games found');
  await home.locator('.placeholder .btn', { hasText: 'Clear search' }).click();
  await expect(input).toHaveValue('');

  await input.fill('chess');
  await input.press('Escape');
  await expect(input).toHaveValue('');
  await expect(input).toBeFocused();
  expect(errors).toEqual([]);
});
