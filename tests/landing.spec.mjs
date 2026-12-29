import { test, expect } from '@playwright/test';
import { gameIds, stubVotes, watchErrors } from './helpers.mjs';

// the vote totals and level of the week load a moment after every start: keep them off the real server
test.beforeEach(async ({ page }) => { await stubVotes(page); });

test('a new visitor first sees the welcome page with all games @smoke', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await expect(page.locator('#welcome')).toBeVisible();
  await expect(page.locator('#app')).toBeHidden();
  await expect(page.locator('#welcome h1')).toContainText(String(gameIds.length));
  await expect(page.locator('#wc-games .card')).toHaveCount(gameIds.length);
  await expect(page.locator('#wc-open-source')).toContainText('MIT license');
  // filter by category
  await page.locator('#wc-cats .chip', { hasText: 'Board' }).click();
  const bord = await page.locator('#wc-games .card').count();
  expect(bord).toBeGreaterThan(0);
  expect(bord).toBeLessThan(gameIds.length);
  // anchors scroll without opening the app
  await page.locator('#welcome .lp-kicker').click();
  await expect(page.locator('#welcome')).toBeVisible();
  // Play now → the app's home screen
  await page.locator('#welcome .lp-hero [data-play]').click();
  await expect(page.locator('#welcome')).toBeHidden();
  await expect(page.locator('#app .search input')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the welcome page is plain HTML in the page (SEO)', async ({ request }) => {
  const html = await (await request.get('./')).text();
  expect(html).toContain('<link rel="canonical" href="https://playdeck.infaris.app/">');
  expect(html).toContain('"@type":"ItemList"');
  expect((html.match(/class="card gk"/g) || []).length).toBe(gameIds.length);
  // every card is a real link for crawlers: the game's static page (tools/pages.mjs)
  for (const id of gameIds) expect(html).toContain(`<a class="card gk" href="games/${id}/" data-game="${id}"`);
  expect(html).not.toContain('href="#/sudoku"');
  const robots = await (await request.get('./robots.txt')).text();
  expect(robots).toContain('sitemap.xml');
  expect(await (await request.get('./sitemap.xml')).text()).toContain('<urlset');
});

test('returning players go straight to the app, #/welcome opens the welcome page', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('playdeck:welcome', 'true'));
  await page.goto('./');
  await expect(page.locator('#app .search input')).toBeVisible();
  await expect(page.locator('#welcome')).toBeHidden();
  await page.goto('./#/welcome');
  await expect(page.locator('#welcome')).toBeVisible();
  // a game card opens the game in the app
  await page.locator('#wc-games .card').first().click();
  await expect(page.locator('#welcome')).toBeHidden();
  await expect(page.locator('.game-top')).toBeVisible();
});

test('the tiles at the top open their game', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('#wc-tiles .lp-tile-link')).toHaveCount(12);
  // the link is the static page (for crawlers and new tabs); a click plays the game in the app
  const tile = page.locator('#wc-tiles .lp-tile-link[data-game="sudoku"]');
  await expect(tile).toHaveAttribute('href', 'games/sudoku/');
  await tile.click();
  await expect(page).toHaveURL(/#\/sudoku$/);
  await expect(page.locator('#welcome')).toBeHidden();
  await expect(page.locator('.game-top')).toContainText('Sudoku');
});

test('/over/ redirects to the welcome page @smoke', async ({ page }) => {
  await page.goto('./over/');
  await expect(page).toHaveURL(/#\/welcome$/);
  await expect(page.locator('#welcome')).toBeVisible();
});

test('the welcome page can be switched to Dutch', async ({ page }) => {
  await page.goto('./');
  await page.locator('#wc-lang').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
  // still the welcome page after the reload: the language alone doesn't make you a returning player
  await expect(page.locator('#welcome')).toBeVisible();
  await expect(page.locator('#wc-open-source')).toContainText('MIT-licentie');
  await expect(page.locator('#wc-cats .chip', { hasText: 'Bord' })).toHaveCount(1);
  await expect(page.locator('#welcome h1')).toContainText('gratis spellen');
  await expect(page).toHaveTitle(/gratis spellen/);
});

test('in Dutch, a refresh never shows the English welcome page first', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('playdeck:lang', '"nl"'));
  // hold back welcome.js (which translates the page): the English HTML must stay hidden in the meantime
  let release;
  const held = new Promise((r) => { release = r; });
  await page.route('**/js/shell/welcome.js', async (route) => { await held; await route.continue(); });
  await page.goto('./#/welcome', { waitUntil: 'commit' });
  await expect(page.locator('#welcome h1')).toBeAttached();
  await expect(page.locator('#welcome')).toBeHidden();
  release();
  await expect(page.locator('#welcome')).toBeVisible();
  await expect(page.locator('#welcome h1')).toContainText('gratis spellen');
});

test.describe('ideas and bugs', () => {
  // without the service worker: otherwise WebKit fetches past the mocks below and reaches the real form
  test.use({ serviceWorkers: 'block' });

  test('"Share an idea" and "Report a bug" send the form to the feedback function', async ({ page, context }) => {
    const errors = watchErrors(page);
    const sent = [];
    await context.route('https://fn-feedback-9e2d01.infaris.app/**', async (route) => {
      sent.push(Object.fromEntries(new URLSearchParams(route.request().postData())));
      await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' });
    });
    await page.goto('./');
    // an idea: no context from the device
    await page.locator('#welcome [data-feedback="idea"]').click();
    const dialog = page.locator('.modal');
    await expect(dialog).toContainText('Ideas and bugs');
    await dialog.locator('button[type="submit"]').click();
    await expect(dialog.locator('#fb-error')).toContainText('Write a few words');
    await dialog.locator('#fb-message').fill('A crossword game');
    await dialog.locator('#fb-email').fill('player@example.com');
    await dialog.locator('button[type="submit"]').click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('.toast')).toContainText('idea has been sent');
    expect(sent[0]).toMatchObject({ type: 'Idea', message: 'A crossword game', email: 'player@example.com', _gotcha: '' });
    expect(sent[0].browser).toBeUndefined();
    // a bug: with page, language and browser
    await page.locator('#welcome [data-feedback="bug"]').click();
    await expect(page.locator('.modal #fb-message')).toBeFocused();
    await page.locator('.modal #fb-message').fill('The timer keeps running');
    await page.locator('.modal button[type="submit"]').click();
    await expect(page.locator('.modal')).toBeHidden();
    expect(sent[1]).toMatchObject({ type: 'Bug', message: 'The timer keeps running', email: '', language: 'en' });
    expect(sent[1].browser).toBeTruthy();
    expect(errors).toEqual([]);
  });

  test('a refused message stays in the form with the reason', async ({ page, context }) => {
    await context.route('https://fn-feedback-9e2d01.infaris.app/**', (route) =>
      route.fulfill({ status: 429, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"error":"rate_limited"}' }));
    await page.goto('./');
    await page.locator('#welcome [data-feedback="bug"]').click();
    await expect(page.locator('.modal #fb-message')).toBeFocused();
    await page.locator('.modal #fb-message').fill('Something');
    await page.locator('.modal button[type="submit"]').click();
    await expect(page.locator('.modal #fb-error')).toContainText('few minutes');
    await expect(page.locator('.modal #fb-message')).toHaveValue('Something');
  });
});
