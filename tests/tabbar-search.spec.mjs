import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* The tab bar (js/shell/nav.js): four tabs, the search button that turns the bar into a search field, and the strip
   with the game played last. */

test('the search button turns the tab bar into a search field for Play', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/together');
  const bar = page.locator('.tabbar');
  await expect(bar.locator('.tabs a')).toHaveCount(4);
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
  await expect(page.locator('.tg-card', { hasText: 'Make' })).toBeVisible();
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
