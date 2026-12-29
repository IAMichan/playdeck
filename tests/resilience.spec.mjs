import { test, expect } from '@playwright/test';
import { skipIntros, loadGames } from './helpers.mjs';

/* Bad networks and a full device: the app must say what is going on instead of hanging or losing data silently. */

test('a request that hangs gives up and marks the connection as down; an answer marks it up again', async ({ page }) => {
  await skipIntros(page);
  await page.route('**/hang', () => { /* never answers, like hotel Wi-Fi */ });
  await page.route('**/answer', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await page.goto('./#/');
  const r = await page.evaluate(async () => {
    const t0 = Date.now();
    const err = await App.fetch('/hang', {}, 400).then(() => null, (e) => e);
    const down = App.link.up();
    await App.fetch('/answer');
    return { network: err && err.network, message: err && err.message, waited: Date.now() - t0, down, up: App.link.up() };
  });
  expect(r).toMatchObject({ network: true, message: 'timeout', down: false, up: true });
  expect(r.waited).toBeLessThan(5000);
  // connection back: the top bar no longer says offline, only that this device is not signed in to the cloud
  await expect(page.locator('.topbar .sync-chip')).toHaveAttribute('data-state', 'local');
});

test('a value that no longer fits in localStorage moves to IndexedDB and survives a restart', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./#/');
  const big = 'x'.repeat(1000);
  const r = await page.evaluate((big) => {
    const keys = [];
    const prev = App.store.onChange;
    App.store.onChange = (k) => keys.push(k);
    const set = Storage.prototype.setItem;
    // localStorage completely full: not even the list of moved keys fits
    Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); };
    try { App.store.set('probe', { big }); } finally { Storage.prototype.setItem = set; App.store.onChange = prev; }
    return { keys, full: App.store.full, spilled: App.store.spilled('probe'), value: App.store.get('probe'), listed: App.store.keys('probe') };
  }, big);
  expect(r).toEqual({ keys: ['probe'], full: false, spilled: true, value: { big }, listed: ['probe'] });
  await expect.poll(() => page.evaluate(() => PlaydeckDB.get('kv', App.store.PREFIX + 'probe'))).toBe(JSON.stringify({ big }));

  // a restart: the value is read back from IndexedDB (here without the list in localStorage, so in the background)
  await page.reload();
  await expect.poll(() => page.evaluate(() => App.store.get('probe'))).toEqual({ big });
  // fits again: back to localStorage, and gone from IndexedDB
  await page.evaluate(() => App.store.set('probe', 2));
  await expect.poll(() => page.evaluate(() => PlaydeckDB.get('kv', App.store.PREFIX + 'probe'))).toBeUndefined();
  await page.reload();
  expect(await page.evaluate(() => [App.store.get('probe'), App.store.spilled('probe')])).toEqual([2, false]);
  await expect(page.locator('.toast', { hasText: 'storage on this device is full' })).toHaveCount(0);
});

test('with the list saved, a moved value is there before the app starts', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./#/');
  await page.evaluate(async () => {
    await PlaydeckDB.set('kv', App.store.PREFIX + 'probe', JSON.stringify(7));
    localStorage.setItem('playdeck-spill', JSON.stringify(['probe']));
  });
  await page.addInitScript(() => { window.__probe = []; document.addEventListener('DOMContentLoaded', () => App.ready.then(() => window.__probe.push(App.store.get('probe')))); });
  await page.reload();
  await expect.poll(() => page.evaluate(() => window.__probe)).toEqual([7]);
});

test('a full storage without IndexedDB is reported once instead of losing progress silently', async ({ page }) => {
  await skipIntros(page);
  await page.addInitScript(() => { delete window.indexedDB; Object.defineProperty(window, 'indexedDB', { value: undefined }); });
  await page.goto('./#/');
  const changed = await page.evaluate(() => {
    const keys = [];
    const prev = App.store.onChange;
    App.store.onChange = (k) => keys.push(k);
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); };
    try { App.store.set('probe', 1); App.store.set('probe', 2); } finally { Storage.prototype.setItem = set; App.store.onChange = prev; }
    return { keys, full: App.store.full };
  });
  // nothing was stored, so nothing may be synced as if it changed
  expect(changed).toEqual({ keys: [], full: true });
  await expect(page.locator('.toast', { hasText: 'storage on this device is full' })).toHaveCount(1);
});

test('the home screen starts without loading game files, and a game loads when it opens', async ({ page }) => {
  await skipIntros(page);
  const loaded = [];
  // only the page's own requests: the service worker meanwhile caches every game for offline play
  page.on('request', (r) => { if (r.serviceWorker()) return; const m = /\/js\/games\/([a-z0-9-]+)\.js$/.exec(r.url()); if (m && m[1] !== 'registry' && !/^meta(-[a-z]+)?$/.test(m[1])) loaded.push(m[1]); }); // meta(-en|-nl|-extra): the list, no game
  await page.goto('./#/');
  await expect(page.locator('.shelves .tile').first()).toBeVisible();
  expect(await page.evaluate(() => App.lazy)).toBe(true);
  expect(await page.evaluate(() => App.games.length)).toBeGreaterThan(40);
  expect(loaded).toEqual([]);
  await page.goto('./#/sudoku');
  await expect(page.locator('.stage .choice').first()).toBeAttached();
  expect(loaded).toEqual(['sudoku']);
});

test.describe('with the service worker', () => {
  test.use({ serviceWorkers: 'allow' }); // blocked for every other test (playwright.config.mjs)
  test('an installed version serves its files from the cache without asking the network again @chromium-only @smoke', async ({ page, context }) => {
    await skipIntros(page);
    await page.goto('./#/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => App.offline.ask('status').then((s) => s && s.missing.length)), { timeout: 30_000 }).toBe(0);
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    // the cache knows which version of every file it holds, so the next update only fetches what changed
    const pinned = await page.evaluate(async () => {
      for (const k of await caches.keys()) { const r = await (await caches.open(k)).match('__hashes'); if (r) return Object.keys(await r.json()).length; }
      return 0;
    });
    expect(pinned).toBeGreaterThan(50);
    const fetched = [];
    context.on('request', (r) => { if (r.serviceWorker() && /\/(js|css)\//.test(r.url())) fetched.push(r.url()); });
    await page.reload();
    await expect(page.locator('.shelves .tile').first()).toBeVisible();
    await page.goto('./#/sudoku');
    await expect(page.locator('.stage .choice').first()).toBeAttached();
    expect(fetched).toEqual([]);
  });
});

test('word games share their dictionaries, loaded once before the game', async ({ page }) => {
  await skipIntros(page);
  const data = [];
  page.on('request', (r) => { if (!r.serviceWorker() && /\/js\/data\//.test(r.url())) data.push(r.url().split('/').pop()); });
  await page.goto('./#/');
  await loadGames(page, ['word-duel', 'word-board']);
  expect(data.sort()).toEqual(['dict-en-x.js', 'dict-en.js', 'dict-nl.js']);
  const sizes = await page.evaluate(() => Object.fromEntries(Object.entries(App.DATA).map(([k, v]) => [k, v.length])));
  expect(Object.keys(sizes).sort()).toEqual(['dict-en', 'dict-en-x', 'dict-nl']);
  Object.values(sizes).forEach((n) => expect(n).toBeGreaterThan(40000));
  await page.goto('./#/word-board');
  await expect(page.locator('.tb-mode').first()).toBeVisible();
});

test.describe('with the service worker', () => {
  test.use({ serviceWorkers: 'allow' }); // blocked for every other test (playwright.config.mjs)
  test('the service worker sends waiting moves by itself, in order, and keeps what the server refuses @chromium-only', async ({ page, context }) => {
    const sent = [];
    await context.route('**/rpc/sk_async_move_secret', async (r) => {
      const b = r.request().postDataJSON();
      sent.push(b.p_game + '#' + b.p_n);
      if (b.p_game === 'g-refused') return r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ message: 'out of sync' }) });
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ n: b.p_n + 1, sent: true }) });
    });
    await skipIntros(page);
    await page.goto('./#/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    const left = await page.evaluate(async () => {
      // the server on the app's own address: Playwright only intercepts a service worker's requests to its own origin
      const rec = (game, n, at) => ({ profile: 'p1', game, n, mv: { i: n }, next: 1, winner: null, player: 'u1', secret: 's', url: location.origin + '/rest/v1', key: 'k', at });
      await PlaydeckDB.set('outbox', 'p1|g-ok|1', rec('g-ok', 1, 2));
      await PlaydeckDB.set('outbox', 'p1|g-ok|0', rec('g-ok', 0, 1));
      await PlaydeckDB.set('outbox', 'p1|g-refused|0', rec('g-refused', 0, 3));
      await PlaydeckDB.set('outbox', 'p1|g-refused|1', rec('g-refused', 1, 4));
      const reg = await navigator.serviceWorker.ready;
      return new Promise((resolve) => { const ch = new MessageChannel(); ch.port1.onmessage = (e) => resolve(e.data); reg.active.postMessage({ outbox: 'send' }, [ch.port2]); });
    });
    // oldest first; after a refusal the later move of that game waits (the app sorts it out when it opens)
    expect(sent).toEqual(['g-ok#0', 'g-ok#1', 'g-refused#0']);
    expect(left).toEqual({ left: 2 });
  });
});
