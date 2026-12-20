import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* Small interactions on the home screen (js/shell/nav.js, js/shell/chrome.js, js/shell/home.js): the tab pill that
   follows the active tab, the search button in the top bar and the 'Surprise me' slot machine. */

/** The pill's box and the active tab's box (the pill sits behind the whole tab), relative to the tab bar. */
const pillAndTab = (page) => page.evaluate(() => {
  const bar = document.querySelector('.tabbar').getBoundingClientRect();
  const box = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left - bar.left), Math.round(r.width)]; };
  return { pill: box(document.querySelector('.tab-pill')), tab: box(document.querySelector('.tabbar a.on')) };
});

test('the tab pill lands behind the whole active tab', async ({ page }) => {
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

test('search finds games by their other names and typos, best match first, without the cards flashing', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/');
  const home = page.locator('#app .home');
  const input = home.locator('.search input');
  const first = home.locator('.grid .card h3').first();
  // another name people use ("30 Seconds" is Explain It), without spaces, in Dutch, with a typo, or a name in pieces
  for (const [q, name] of [['30sec', 'Explain It'], ['30 seconds', 'Explain It'], ['tictactoe', 'Tic-Tac-Toe'], ['galgje', 'Hangman'],
    ['sudok', 'Sudoku'], ['mens erger', 'Ludo'], ['four row', 'Four in a Row']]) {
    await input.fill(q);
    await expect(first, q).toHaveText(name);
  }
  // Enter opens the best match
  await input.fill('tetris');
  await input.press('Enter');
  await expect(page).toHaveURL(/#\/block-drop$/);
  await page.goto('./#/');

  // typing on: the cards that stay are the same elements, and none of them plays its entry animation again
  await input.fill('s');
  const card = home.locator('.grid .card', { hasText: 'Sudoku' });
  await card.evaluate((el) => { el.dataset.kept = '1'; });
  await input.fill('su');
  await input.fill('sud');
  await expect(card).toHaveAttribute('data-kept', '1');
  expect(await home.locator('.grid .card').evaluateAll((els) => els.filter((el) => getComputedStyle(el).animationName !== 'none').length)).toBe(0);
  expect(errors).toEqual([]);
});

test('back from a game returns to the same spot on the home screen, not the top', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/');
  await expect(page.locator('.home .shelves .shelf').first()).toBeVisible();
  // the home screen is still filling in after the first shelf shows (sections above the shelves push them down
  // by hundreds of pixels, especially in WebKit): wait until the page height holds still before scrolling and measuring
  // (four readings in a row the same, about 1.5 s: a section can still drop in some 700 ms after the shelves)
  let height = NaN;
  let same = 0;
  await expect.poll(async () => { const now = await page.evaluate(() => document.documentElement.scrollHeight); same = now === height ? same + 1 : 0; height = now; return same >= 3; }, { intervals: [500], timeout: 15_000 }).toBe(true);
  // scroll a shelf row (the second, so the page is well away from the top) to the middle of the screen
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.home .shelves .shelf-row')];
    const r = (rows[1] || rows[0]).getBoundingClientRect();
    window.scrollTo(0, scrollY + r.top + r.height / 2 - innerHeight / 2);
  });
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(300);
  // a game tile in the middle of the screen, well away from the top bar and the tab bar
  let id;
  await expect.poll(async () => (id = await page.evaluate(() => {
    const mid = innerHeight / 2;
    const tiles = [...document.querySelectorAll('.home .shelves .shelf-row > *')];
    const t = tiles.find((el) => { const r = el.getBoundingClientRect(); return r.top > mid - 250 && r.bottom < mid + 250 && r.left >= 0 && r.right <= innerWidth; });
    return t?.dataset.warm || null;
  }))).not.toBeNull();
  const card = page.locator(`#app .home .shelves .tile[data-warm="${id}"]`).first();
  // where the tile stands on the screen: back home it should stand there again.
  // Measured once the layout has settled (two readings in a row the same), so a late shift of a few pixels does not count.
  const spot = () => card.evaluate((el) => Math.round(el.getBoundingClientRect().top));
  let last = NaN;
  await expect.poll(async () => { const now = await spot(); const still = now === last; last = now; return still; }, { intervals: [200] }).toBe(true);
  const before = last;
  // the same spot: on a busy CI runner WebKit lands up to some 30 px off, back at the top it would be ~1000 px off
  const offBy = async () => Math.abs((await spot()) - before);
  await card.click();
  await expect(page.locator('.game-title b')).toBeVisible();
  await page.goBack();
  await expect(page.locator('#app .home')).toBeVisible();
  await expect.poll(offBy).toBeLessThanOrEqual(100);
  // the back button in the game does the same as the browser's
  await card.click();
  await page.locator('.topbar .icon-btn[aria-label="Back"]').click();
  await expect(page.locator('#app .home')).toBeVisible();
  await expect.poll(offBy).toBeLessThanOrEqual(100);
  expect(errors).toEqual([]);
});
