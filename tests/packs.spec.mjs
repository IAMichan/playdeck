import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { buildPack } from '../tools/pack.mjs';

/* Community games (game packs, docs/game-packs.md): installing the example pack (packs/example-dice) from a file and
   from an address, playing it to the end, the isolation of pack.html, the message checks, removing and the
   config flag. The pack runs in the real sandboxed frame. */

test.use({ serviceWorkers: 'block' });

const built = buildPack('example-dice');
if (!built.pack) throw new Error('packs/example-dice does not build: ' + built.errors.join('; '));
const PACK = { name: 'example-dice.pack.json', mimeType: 'application/json', buffer: Buffer.from(built.text) };
const CONFIG_OFF = readFileSync(new URL('../js/config.js', import.meta.url), 'utf8') + '\nApp.config.packs = false;\n';

/** Not skipIntros(): its init script would also run inside the sandboxed frame, where localStorage throws.
    A returning player (no welcome page), and the Realtime stub. */
test.beforeEach(async ({ page }) => {
  await page.context().routeWebSocket(/\/realtime\/v1\/websocket/, () => {});
  await page.addInitScript(() => { try { localStorage.setItem('playdeck:filter', '"all"'); } catch { /* the sandboxed frame */ } });
});

const stats = (page) => page.evaluate(() => App.progress.stats());
const packFrame = (page) => page.frameLocator('iframe.pack-frame');
const frameOf = (page) => page.frames().find((f) => new URL(f.url()).pathname === '/pack'); // pack.html, served at /pack like the host does

async function installFromFile(page) {
  await page.goto('/#/packs');
  await expect(page.getByRole('heading', { name: /Add a game|Spel toevoegen/ })).toBeVisible();
  await page.locator('input.pack-file').setInputFiles(PACK);
  const dialog = page.locator('.pack-consent');
  await expect(dialog).toBeVisible();
  return dialog;
}
async function playing(page) {
  await expect(page).toHaveURL(/#\/pack\/example-dice$/);
  await expect(packFrame(page).getByRole('button', { name: 'Roll' })).toBeVisible();
}

test('install the example pack from a file, play it to the end: a little XP, nothing else', async ({ page }) => {
  const rpc = [];
  page.on('request', (r) => { if (/\/rpc\/sk_/.test(r.url()) && !/\/rpc\/sk_(game_votes|level_week|game_related)$/.test(r.url())) rpc.push(r.url()); }); // the vote totals, level of the week and related games are reads, not results
  const dialog = await installFromFile(page);
  // the consent screen says what this is and what it can't do
  await expect(dialog).toContainText('Pig Dice');
  await expect(dialog).toContainText('Playdeck example');
  await expect(dialog).toContainText('MIT');
  await expect(dialog).toContainText('example-dice.pack.json');
  await expect(dialog).toContainText(/cannot see your progress/);
  const before = await stats(page);
  await dialog.getByRole('button', { name: 'Install' }).click();
  await playing(page);
  await page.waitForTimeout(2100); // a round that ends at once gives no XP

  const frame = packFrame(page);
  const roll = frame.getByRole('button', { name: 'Roll' }), hold = frame.getByRole('button', { name: 'Hold' });
  const end = page.locator('.pack-end');
  for (let i = 0, rolls = 0; i < 120 && !(await end.isVisible()); i++) {
    if (await roll.isDisabled()) { await page.waitForTimeout(50); continue; }
    await roll.click();
    if (++rolls % 3 === 0 && !(await end.isVisible()) && (await hold.isEnabled())) await hold.click();
  }
  await expect(end).toBeVisible();
  await expect(end).toContainText(/\+(5|8) XP/);
  await expect(end).toContainText('Explorer');
  await expect(end).toContainText(/don't count for records, leaderboards/);

  const after = await stats(page);
  expect([5, 8]).toContain(after.xp - before.xp);
  expect(after.packPlays).toBe(1);
  expect(after.packXp).toBe(after.xp - before.xp);
  // left out of the leaderboards: the family board (and the XP shared online) don't see it
  expect(await page.evaluate(() => App.progress.familyBoard()[0].xp)).toBe(before.xp);
  // not a round of a Playdeck game: no plays, wins, records, daily or weekly tasks
  expect(after.played).toBe(before.played);
  expect(after.perGame['example-dice']).toBeUndefined();
  const ach = await page.evaluate(() => App.progress.unlocked());
  expect(Object.keys(ach)).toEqual(['community']);
  expect(rpc).toEqual([]);

  // listed on the home screen with its badge
  await end.getByRole('button', { name: 'Back to menu' }).click();
  const section = page.locator('.pack-shelf');
  await expect(section.getByRole('heading', { name: 'Community games' })).toBeVisible();
  await expect(section.locator('.pack-tile')).toContainText('Pig Dice');
  await expect(section.locator('.pack-badge')).toHaveText('Community');
  // and it is still there after a reload (IndexedDB), without the network
  await page.reload();
  await section.locator('.pack-tile').click();
  await playing(page);
});

test('a pack runs in an opaque origin: no app storage, IndexedDB, cookies, parent page or network', async ({ page, baseURL }) => {
  await page.context().addCookies([{ name: 'probe', value: 'secret', url: baseURL }]);
  await page.goto('/');
  await page.evaluate(() => App.store.set('probe', 'secret'));
  const dialog = await installFromFile(page);
  await dialog.getByRole('button', { name: 'Install' }).click();
  await playing(page);
  const probe = await frameOf(page).evaluate(async () => {
    const r = { origin: self.origin };
    const name = (e) => (e && e.name) || String(e);
    try { r.localStorage = 'read:' + localStorage.length; } catch (e) { r.localStorage = name(e); }
    try { r.cookie = 'read:' + document.cookie; } catch (e) { r.cookie = name(e); }
    r.indexedDB = await new Promise((resolve) => {
      try {
        const q = indexedDB.open('playdeck-packs');
        q.onsuccess = () => resolve('opened');
        q.onerror = () => resolve(name(q.error));
      } catch (e) { resolve(name(e)); }
    });
    try { r.parent = 'read:' + parent.document.title; } catch (e) { r.parent = name(e); }
    try { r.app = 'read:' + typeof parent.App; } catch (e) { r.app = name(e); }
    try { await fetch('/js/config.js'); r.fetch = 'ok'; } catch (e) { r.fetch = name(e); }
    return r;
  });
  expect(probe).toEqual({ origin: 'null', localStorage: 'SecurityError', cookie: 'SecurityError', indexedDB: 'SecurityError', parent: 'SecurityError', app: 'SecurityError', fetch: 'TypeError' });
  // the frame is sandboxed without allow-same-origin
  expect(await page.locator('iframe.pack-frame').getAttribute('sandbox')).toBe('allow-scripts');
  expect(await page.evaluate(() => App.store.get('probe'))).toBe('secret');
});

test('malformed, foreign and flooding messages are ignored; valid ones still work', async ({ page }) => {
  const dialog = await installFromFile(page);
  await dialog.getByRole('button', { name: 'Install' }).click();
  await playing(page);
  const before = await stats(page);
  const frame = frameOf(page);
  const bad = await frame.evaluate(() => {
    const list = [
      null, 'finish', 42, [1, 2],
      { t: 'finish', win: true }, // no pdp
      { pdp: 2, t: 'finish', win: true },
      { pdp: 1, t: 'finish', win: 'yes' },
      { pdp: 1, t: 'finish', score: '100' },
      { pdp: 1, t: 'finish', score: 1e12 },
      { pdp: 1, t: 'finish', win: true, xp: 1000 }, // extra field
      { pdp: 1, t: 'boot' }, // a second boot
      { pdp: 1, t: 'unknown' },
      { pdp: 1, t: 'sound', name: 'explode' },
      { pdp: 1, t: 'vibrate', ms: 60000 },
      { pdp: 1, t: 'toast', text: '<img src=x onerror=alert(1)>'.repeat(10) },
      { pdp: 1, t: 'toast', text: '' },
      { pdp: 1, t: 'store', key: '../../playdeck:p:x:stats', value: '{}' },
      { pdp: 1, t: 'store', key: 'big', value: 'x'.repeat(9000) },
      { pdp: 1, t: 'store', key: 'n', value: 5 },
      { pdp: 1, t: 'error', msg: 'x'.repeat(5000) },
      { pdp: 1, t: 'toast', text: 'x', pad: 'y'.repeat(40000) },
    ];
    list.forEach((m) => parent.postMessage(m, '*'));
    return list.length;
  });
  // a message from the app's own window (or any other window) is not from the pack: not even looked at
  await page.evaluate(() => window.postMessage({ pdp: 1, t: 'finish', win: true }, '*'));
  await expect.poll(() => page.evaluate(() => App.packs.dropped())).toBe(bad);
  await expect(page.locator('.pack-end')).toHaveCount(0);
  expect((await stats(page)).xp).toBe(before.xp);
  const saved = await page.evaluate(() => App.packs.idb.get('data', 'example-dice'));
  expect(saved || {}).toEqual({});

  // a valid message still works, and always carries the game's name
  // a toast shows 2.2 s; on a busy test machine it can be gone before it is looked at, so send it again (after the
  // 1.5 s toast limit) until it is seen
  await expect(async () => {
    await frame.evaluate(() => parent.postMessage({ pdp: 1, t: 'toast', text: 'hello from the pack' }, '*'));
    await expect(page.locator('.toast').filter({ hasText: 'Pig Dice: hello from the pack' })).toBeVisible({ timeout: 1500 });
  }).toPass({ intervals: [1600], timeout: 15_000 });
  await frame.evaluate(() => parent.postMessage({ pdp: 1, t: 'store', key: 'best', value: '3' }, '*'));
  await expect.poll(() => page.evaluate(() => App.packs.idb.get('data', 'example-dice'))).toEqual({ best: '3' });

  // a flood: rate-limited, and a pack that keeps going is stopped
  await frame.evaluate(() => { for (let i = 0; i < 600; i++) parent.postMessage({ pdp: 1, t: 'sound', name: 'tap' }, '*'); });
  await expect(page.locator('.pack-stopped')).toContainText('too many invalid messages');
  await expect(page.locator('iframe.pack-frame')).toHaveCount(0);
});

test('install from an address (?pack= link) through the download frame @local', async ({ page, baseURL }) => {
  await page.goto('/?pack=' + encodeURIComponent(baseURL + '/packs/example-dice/'));
  await expect(page).toHaveURL(/\/#\/packs$/); // the link is removed from the address
  const dialog = page.locator('.pack-consent');
  await expect(dialog).toContainText('Pig Dice');
  await expect(dialog).toContainText(baseURL + '/packs/example-dice/');
  await dialog.getByRole('button', { name: 'Install' }).click();
  await playing(page);
  // installed from an address: it can be updated from there
  await page.goto('/#/packs');
  await expect(page.locator('.pack-row')).toContainText('Pig Dice');
  await page.locator('.pack-row').getByRole('button', { name: 'Update' }).click();
  await expect(page.locator('.pack-consent')).toContainText('Replaces version 1.0.0');
  await page.locator('.pack-consent').getByRole('button', { name: 'Cancel' }).click();
  // an address that isn't https is refused before anything is downloaded
  await page.locator('input.pack-url').fill('http://example.com/game.pack.json');
  await page.getByRole('button', { name: 'Get' }).click();
  await expect(page.locator('.pack-consent')).toContainText("This address can't be used");
});

test('removing a pack removes it and its data', async ({ page }) => {
  const dialog = await installFromFile(page);
  await dialog.getByRole('button', { name: 'Install' }).click();
  await playing(page);
  await frameOf(page).evaluate(() => parent.postMessage({ pdp: 1, t: 'store', key: 'best', value: '4' }, '*'));
  await expect.poll(() => page.evaluate(() => App.packs.idb.get('data', 'example-dice'))).toEqual({ best: '4' });
  await page.goto('/#/packs');
  await page.getByRole('button', { name: 'Remove Pig Dice' }).click();
  await page.locator('.pack-consent').getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('No community games yet.')).toBeVisible();
  expect(await page.evaluate(async () => [await App.packs.idb.get('packs', 'example-dice'), await App.packs.idb.get('data', 'example-dice')])).toEqual([undefined, undefined]);
  // the starter collection still lists it on the home screen, to get again
  await page.goto('/#/');
  await expect(page.locator('.pack-shelf .pack-get').filter({ hasText: 'Pig Dice' })).toBeVisible();
  await page.goto('/#/pack/example-dice');
  await expect(page).toHaveURL(/#\/packs$/);
});

test('the starter collection: listed on the home screen and in #/packs, installed after consent', async ({ page }) => {
  const index = await (await page.request.get('/packs/index.json')).json();
  const ids = index.packs.map((p) => p.manifest.id);
  expect(ids).toEqual(expect.arrayContaining(['example-dice', 'number-ladder', 'peg-jump', 'last-match', 'sum-snap', 'star-catch', 'odd-one-out']));
  // every starter game is a valid pack file, as the app checks it
  for (const p of index.packs) expect((await page.request.get('/packs/' + p.file)).ok()).toBe(true);

  // a new player sees the starter games in the section, not an empty invite
  await page.goto('/#/');
  const shelf = page.locator('.pack-shelf');
  await expect(shelf.locator('.pack-get')).toHaveCount(ids.length);
  await expect(shelf.locator('.pack-invite')).toHaveCount(0);
  await shelf.locator('.pack-get').filter({ hasText: 'Number Ladder' }).click();
  const dialog = page.locator('.pack-consent');
  await expect(dialog).toContainText('Number Ladder');
  await expect(dialog).toContainText('Playdeck starter collection');
  await expect(dialog).toContainText(/cannot see your progress/);
  await dialog.getByRole('button', { name: 'Install' }).click();
  await expect(page).toHaveURL(/#\/pack\/number-ladder$/);
  await expect(packFrame(page).getByRole('heading', { name: 'Number Ladder' })).toBeVisible();

  // installed: a normal tile now, and no longer offered
  await page.goto('/#/');
  await expect(shelf.locator('.pack-tile')).toContainText('Number Ladder');
  await expect(shelf.locator('.pack-get')).toHaveCount(ids.length - 1);
  // #/packs lists the others under "To get you started"
  await page.goto('/#/packs');
  await expect(page.getByRole('heading', { name: 'To get you started' })).toBeVisible();
  await expect(page.locator('.pack-offer')).toHaveCount(ids.length - 1);
  await page.getByRole('button', { name: 'Install Peg Jump' }).click();
  await page.locator('.pack-consent').getByRole('button', { name: 'Install' }).click();
  await expect(page).toHaveURL(/#\/pack\/peg-jump$/);
  await expect(packFrame(page).getByRole('heading', { name: 'Peg Jump' })).toBeVisible();
});

test('every starter game mounts without errors', async ({ page }) => {
  const index = await (await page.request.get('/packs/index.json')).json();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'warning' && /community game/.test(m.text())) errors.push(m.text()); });
  for (const p of index.packs) {
    await page.goto('/#/packs');
    await page.getByRole('button', { name: 'Install ' + p.manifest.name.en }).click();
    await page.locator('.pack-consent').getByRole('button', { name: 'Install' }).click();
    await expect(page).toHaveURL(new RegExp('#/pack/' + p.manifest.id + '$'));
    await expect(packFrame(page).getByRole('heading', { name: p.manifest.name.en })).toBeVisible();
    await expect(packFrame(page).locator('.pd-error')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('App.config.packs = false turns community games off entirely', async ({ page, baseURL }) => {
  await page.route('**/js/config.js', (route) => route.fulfill({ body: CONFIG_OFF, contentType: 'text/javascript' }));
  const frames = [];
  page.on('request', (r) => { if (/pack(-fetch)?\.html|js\/packs\/|packs\/index\.json/.test(r.url())) frames.push(r.url()); });
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: /All games|Alle spellen/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Community games' })).toHaveCount(0);
  expect(await page.evaluate(() => App.packs.homeSection())).toBeNull();
  await page.goto('/#/packs');
  await expect(page).toHaveURL(/#\/$/);
  await page.goto('/?pack=' + encodeURIComponent(baseURL + '/packs/example-dice/'));
  await expect(page.getByRole('heading', { name: /All games|Alle spellen/ })).toBeVisible();
  await expect(page.locator('.pack-consent')).toHaveCount(0);
  expect(page.url()).not.toContain('pack=');
  expect(frames).toEqual([]);
});
