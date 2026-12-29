import { test, expect } from '@playwright/test';
import { gameIds, stubVotes, watchErrors } from './helpers.mjs';

// the vote totals and level of the week load a moment after every start: keep them off the real server
test.beforeEach(async ({ page }) => { await stubVotes(page); });

/* The static pages for search engines (tools/pages.mjs): a page per game in English and Dutch, two hubs, the sitemap,
   and the links between them and the app. */
const SITE = 'https://playdeck.infaris.app';
const PAGES = { en: (id) => `/games/${id}/`, nl: (id) => `/nl/spellen/${id}/` };
const PLAY = { en: (id) => `/?lang=en#/${id}`, nl: (id) => `/?lang=nl#/${id}` };
const HUBS = { en: '/games/', nl: '/nl/spellen/' };

const attr = (html, re) => (re.exec(html) || [])[1];
const ldBlocks = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

test('every game has an English and a Dutch page with its own title, canonical, hreflang pair, JSON-LD and play link', async ({ request }) => {
  const titles = new Set();
  for (const id of gameIds) {
    for (const lang of ['en', 'nl']) {
      const path = PAGES[lang](id);
      const res = await request.get('.' + path);
      expect(res.status(), path).toBe(200);
      expect(res.headers()['content-type'], path).toContain('text/html');
      const html = await res.text();
      expect(html, path).toContain(`<html lang="${lang}">`);
      const title = attr(html, /<title>([^<]+)<\/title>/);
      expect(title, path).toBeTruthy();
      expect(titles.has(title), `${path}: duplicate title "${title}"`).toBe(false);
      titles.add(title);
      const desc = attr(html, /<meta name="description" content="([^"]+)">/);
      expect(desc.length, `${path}: description "${desc}"`).toBeGreaterThanOrEqual(100);
      expect(desc.length, `${path}: description "${desc}"`).toBeLessThanOrEqual(160);
      expect(html).toContain(`<link rel="canonical" href="${SITE}${path}">`);
      expect(html).toContain(`<link rel="alternate" hreflang="en" href="${SITE}${PAGES.en(id)}">`);
      expect(html).toContain(`<link rel="alternate" hreflang="nl" href="${SITE}${PAGES.nl(id)}">`);
      expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${SITE}${PAGES.en(id)}">`);
      expect((html.match(/<h1[\s>]/g) || []).length, path).toBe(1);
      expect(html, path).toContain(`href="${PLAY[lang](id)}"`);
      // the brand and the breadcrumb go to the canonical start page; only the app buttons carry ?lang=
      expect(html, path).toContain('<a class="brand" href="/">');
      expect(html, path).toContain('<li><a href="/">Playdeck</a></li>');
      // no script runs on these pages: only JSON-LD data blocks
      expect([...html.matchAll(/<script\b([^>]*)>/g)].every((m) => m[1].includes('application/ld+json')), path).toBe(true);
      const graph = ldBlocks(html).flatMap((d) => d['@graph'] || [d]);
      const game = graph.find((n) => n['@type'] === 'VideoGame');
      expect(game, path).toBeTruthy();
      expect(game.url).toBe(SITE + path);
      expect(game.offers.price).toBe('0');
      expect(graph.some((n) => n['@type'] === 'BreadcrumbList'), path).toBe(true);
      // its own share image, also in the structured data
      expect(html, path).toContain(`<meta property="og:image" content="${SITE}/og/${id}.jpg">`);
      expect(graph.find((n) => n['@type'] === 'ImageObject').url, path).toBe(`${SITE}/og/${id}.jpg`);
      // the questions in the structured data are the ones on the page
      const faq = graph.find((n) => n['@type'] === 'FAQPage');
      expect(faq.mainEntity.length, path).toBeGreaterThanOrEqual(4);
      const shown = [...html.matchAll(/<h3>([^<]+)<\/h3><p>/g)].map((m) => m[1].replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
      for (const q of faq.mainEntity) expect(shown, path).toContain(q.name);
    }
  }
});

test('the hubs list every game, in both languages', async ({ request }) => {
  for (const lang of ['en', 'nl']) {
    const res = await request.get('.' + HUBS[lang]);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain(`<link rel="canonical" href="${SITE}${HUBS[lang]}">`);
    expect(html).toContain(`<link rel="alternate" hreflang="${lang === 'en' ? 'nl' : 'en'}" href="${SITE}${HUBS[lang === 'en' ? 'nl' : 'en']}">`);
    for (const id of gameIds) expect(html, `${HUBS[lang]} → ${id}`).toContain(`href="${PAGES[lang](id)}"`);
    const list = ldBlocks(html).flatMap((d) => d['@graph'] || [d]).find((n) => n['@type'] === 'ItemList');
    expect(list.numberOfItems).toBe(gameIds.length);
  }
  // the welcome page links to the hubs
  const home = await (await request.get('./')).text();
  expect(home).toContain('href="games/"');
  expect(home).toContain('href="nl/spellen/"');
});

test('the sitemap lists every page with its language alternates, robots.txt points to it @smoke', async ({ request }) => {
  const xml = await (await request.get('./sitemap.xml')).text();
  expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
  expect(xml).toContain(`<loc>${SITE}/</loc>`);
  for (const path of [HUBS.en, HUBS.nl, ...gameIds.flatMap((id) => [PAGES.en(id), PAGES.nl(id)])]) {
    expect(xml, path).toContain(`<loc>${SITE}${path}</loc>`);
  }
  for (const id of gameIds) {
    expect(xml).toContain(`<xhtml:link rel="alternate" hreflang="nl" href="${SITE}${PAGES.nl(id)}"/>`);
    expect(xml).toContain(`<xhtml:link rel="alternate" hreflang="en" href="${SITE}${PAGES.en(id)}"/>`);
  }
  // a fixed date per page (the newest change), never the day of the build
  // + the pages per situation in both languages (game night, classroom: tools/pages.mjs USES)
  expect([...xml.matchAll(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/g)].length).toBe(3 + 2 * gameIds.length + 4);
  for (const id of gameIds) expect(xml).toContain(`<image:loc>${SITE}/og/${id}.jpg</image:loc>`);
  expect(await (await request.get('./robots.txt')).text()).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  const llms = await (await request.get('./llms.txt')).text();
  for (const id of gameIds) expect(llms).toContain(`${SITE}${PAGES.en(id)}`);
});

test('a game page works without JavaScript and opens the game in the app @smoke', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto('./games/sudoku/');
  await expect(page.locator('h1')).toHaveText('Sudoku');
  await expect(page.locator('#h-help')).toBeVisible();
  await expect(page.locator('.pg-facts')).toContainText('Daily challenge');
  await expect(page.locator('.pg-help h3').first()).toBeVisible();
  // styled: the stylesheets load from the root, also in this nested folder
  expect(await page.locator('.btn.primary.lg').evaluate((b) => getComputedStyle(b).borderTopWidth)).toBe('2px');
  // 4-8 related games, linking to their own pages
  const related = page.locator('#h-more + .grid .card');
  expect(await related.count()).toBeGreaterThanOrEqual(4);
  expect(await related.count()).toBeLessThanOrEqual(8);
  await expect(related.first()).toHaveAttribute('href', /^\/games\/[a-z0-9-]+\/$/);
  // the Dutch version, and back
  await page.locator('.pg-lang').click();
  await expect(page).toHaveURL(/\/nl\/spellen\/sudoku\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
  await expect(page.locator('#h-help')).toHaveText('Zo speel je');
  expect(errors).toEqual([]);
  await context.close();
});

test('the Play button opens the game in the app, in the language of the page', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./nl/spellen/sudoku/');
  await page.locator('.pg-cta .btn.primary').click();
  await expect(page.locator('.game-top')).toContainText('Sudoku');
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
  // ?lang= is used once and removed, the hash stays
  await expect(page).toHaveURL(/\/#\/sudoku$/);
  expect(await page.evaluate(() => localStorage.getItem('playdeck:lang'))).toBe('"nl"');
  // the top bar comes before the game file: wait for the game itself, as leaving while js/games/sudoku.js still
  // loads makes the browser cancel it, and that is logged as a file that could not load
  await expect(page.locator('.loading-game')).toHaveCount(0);
  // and back to English from an English page
  await page.goto('./?lang=en#/sudoku');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveURL(/\/#\/sudoku$/);
  expect(errors).toEqual([]);
});

test('?lang=nl opens the app in Dutch and an unknown value is ignored', async ({ page }) => {
  await page.goto('./?lang=nl#/sudoku');
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
  await expect(page.locator('.game-top')).toBeVisible();
  expect(new URL(page.url()).search).toBe('');
  expect(new URL(page.url()).hash).toBe('#/sudoku');
  await page.goto('./?lang=xx&keep=1#/sudoku');
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
  expect(new URL(page.url()).search).toBe('?keep=1');
});

test.describe('with the service worker', () => {
  test.use({ serviceWorkers: 'allow' }); // blocked for every other test (playwright.config.mjs)
  test('the service worker never shows the app instead of a static page @chromium-only', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'service worker control is only reliable to test in Chromium');
    await page.goto('./');
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await page.goto('./games/sudoku/');
    await expect(page.locator('h1')).toHaveText('Sudoku');
    await expect(page.locator('#app')).toHaveCount(0);
    await page.goto('./nl/spellen/');
    await expect(page.locator('h1')).toContainText('Alle');
    await expect(page.locator('#app')).toHaveCount(0);
    // the app itself still comes from the service worker
    await page.goto('./#/sudoku');
    await expect(page.locator('.game-top')).toContainText('Sudoku');
  });

  test('offline, a static page that is not on the device opens the game in the app @chromium-only', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'offline emulation with a service worker is only reliable in Chromium');
    await page.goto('./');
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await expect.poll(() => page.evaluate(() => App.offline.ask('status').then((r) => r && r.missing.length)), { timeout: 30_000 }).toBe(0);
    // a page visited online is kept for offline
    await page.goto('./games/chess/');
    await context.setOffline(true);
    await page.goto('./games/chess/');
    await expect(page.locator('h1')).toHaveText('Chess');
    await page.goto('./nl/spellen/sudoku/');
    await expect(page).toHaveURL(/\/\?lang=nl#\/sudoku$|\/#\/sudoku$/);
    await expect(page.locator('.game-top')).toContainText('Sudoku');
    await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
    await context.setOffline(false);
  });
});

test('the share images exist and the frames that only run inside the app stay out of search results @smoke', async ({ request }) => {
  for (const id of gameIds) {
    const res = await request.head(`./og/${id}.jpg`);
    expect(res.status(), id).toBe(200);
    expect(res.headers()['content-type'], id).toBe('image/jpeg');
  }
  for (const path of ['./sandbox', './pack', './pack-fetch', './clip-view']) {
    expect((await request.get(path)).headers()['x-robots-tag'], path).toBe('noindex, nofollow');
  }
  expect((await request.get('./games/sudoku/')).headers()['x-robots-tag']).toBeUndefined();
  const home = await (await request.get('./')).text();
  expect(home).toContain(`<link rel="alternate" hreflang="x-default" href="${SITE}/">`);
});

test('unknown addresses get a real 404 page, not the app @local', async ({ request }) => {
  for (const path of ['./does-not-exist', './games/does-not-exist/', './nl/', './games/sudoku/css/app.css']) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(404);
    const html = await res.text();
    expect(html, path).toContain('<meta name="robots" content="noindex, follow">');
    expect(html, path).not.toContain('id="app"');
  }
  // a folder without its slash gets one, like the host
  const res = await request.get('./games/sudoku', { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  expect(res.headers().location).toBe('/games/sudoku/');
});
