import { test, expect } from '@playwright/test';
import { skipIntros, watchErrors } from './helpers.mjs';

/* Cloud sync with a simulated Infaris Auth and Data API: no real accounts or network needed.
   One "cloud" per test, shared by two browser contexts (two devices). Without service worker: WebKit does not let
   page.route simulate requests from a page under a service worker. */
test.use({ serviceWorkers: 'block' });
function fakeCloud() {
  const rows = new Map(); // key -> { value, rev }
  let rev = 0;
  const pushed = [], online = [];
  const session = () => ({ access_token: 'at-' + Math.random(), refresh_token: 'rt', token_type: 'bearer', expires_in: 900, expires_at: Math.floor(Date.now() / 1000) + 900, user: { id: '00000000-0000-4000-8000-000000000001', email: 'speler@example.nl' } });
  // like the real server: CORS for the app (WebKit enforces it for simulated responses too)
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'apikey, authorization, content-type', 'access-control-allow-methods': 'POST, GET, OPTIONS' };
  const fulfill = (route, o) => route.fulfill({ ...o, headers: { ...cors, ...(o.headers || {}) } });
  const preflight = (route) => route.request().method() === 'OPTIONS' && (route.fulfill({ status: 204, headers: cors }), true);
  async function attach(context) {
    await context.route('https://hosting-api.infaris.com/auth/v1/**', async (route) => {
      if (preflight(route)) return;
      const url = new URL(route.request().url());
      if (url.pathname.endsWith('/login')) {
        expect(url.searchParams.get('code_challenge')).toMatch(/^[A-Za-z0-9_-]{43}$/);
        // no 302: WebKit in Playwright cannot simulate a redirect
        const back = JSON.stringify(url.searchParams.get('redirect_to') + '?code=test-code');
        return route.fulfill({ contentType: 'text/html', body: `<script>location.replace(${back})</script>` });
      }
      // signing in within the app: bot check off (404), then an emailed code and exchanging it
      if (url.pathname.endsWith('/challenge')) return fulfill(route, { status: 404, json: { error: { code: 'not_found' } } });
      if (url.pathname.endsWith('/otp')) {
        const body = route.request().postDataJSON();
        expect(body.email).toBe('speler@example.nl');
        expect(body.flow_challenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
        return fulfill(route, { json: { sent: true, code_length: 6, expires_in: 600 } });
      }
      if (url.pathname.endsWith('/verify')) {
        const body = route.request().postDataJSON();
        expect(body.flow_verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
        if (body.code !== '123456') return fulfill(route, { status: 400, json: { error: { code: 'invalid_code', message: 'Invalid code' } } });
        return fulfill(route, { json: session() });
      }
      if (url.pathname.endsWith('/token')) {
        const body = route.request().postDataJSON();
        if (url.searchParams.get('grant_type') === 'pkce') expect(body).toMatchObject({ auth_code: 'test-code' });
        return fulfill(route, { json: session() });
      }
      return fulfill(route, { status: 204 });
    });
    await context.route(/\/rest\/v1\/rpc\/sk_cloud_/, async (route) => {
      if (preflight(route)) return;
      const req = route.request();
      expect(req.headers().authorization).toMatch(/^Bearer at-/);
      const fn = new URL(req.url()).pathname.split('/').pop();
      const args = req.postDataJSON() || {};
      if (fn === 'sk_cloud_info') return fulfill(route, { json: { keys: [...rows.values()].filter((r) => r.value != null).length, rev, updated_at: null } });
      if (fn === 'sk_cloud_pull') return fulfill(route, { json: [...rows.entries()].filter(([, r]) => r.rev > args.p_after).sort((a, b) => a[1].rev - b[1].rev).map(([key, r]) => ({ key, value: r.value, rev: r.rev })) });
      if (fn === 'sk_cloud_push') {
        args.p_items.forEach((i) => { rows.set(i.k, { value: i.v, rev: ++rev }); pushed.push(i.k); });
        return fulfill(route, { json: rev });
      }
      if (fn === 'sk_cloud_reset') { rows.clear(); return fulfill(route, { status: 204 }); }
      return fulfill(route, { status: 404, json: { message: 'unknown' } });
    });
    // online play (not the cloud): signing in alone must not create a player on the server. Settings asking whether the
    // account is an admin (sk_is_admin, js/shell/settings.js) creates nothing, so it doesn't count here.
    await context.route(/\/rest\/v1\/rpc\/(?!sk_cloud_)/, async (route) => {
      if (preflight(route)) return;
      const fn = new URL(route.request().url()).pathname.split('/').pop();
      if (fn === 'sk_is_admin') return fulfill(route, { json: false });
      online.push(fn);
      return fulfill(route, { status: 404, json: { message: 'unknown' } });
    });
  }
  return { rows, pushed, online, attach };
}

/** Sign in within the app: email address, then the code from the email (which submits itself once complete). */
async function enterCode(page) {
  await page.getByRole('button', { name: 'Sign in' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('New here?');
  await dialog.getByLabel('Email address').fill('speler@example.nl');
  await dialog.getByRole('button', { name: 'Email me a code' }).click();
  await expect(dialog).toContainText('Check your email');
  await dialog.getByLabel(/Code from the email/).fill('123456');
}
async function signIn(page) {
  await page.goto('./#/profile');
  await enterCode(page);
  await expect(page.locator('.cloud-card')).toContainText('speler@example.nl');
  await expect(page.locator('.cloud-card')).toContainText('Automatic sync on · last synced');
}

test('signing in is optional and syncs progress to a second device', async ({ browser }) => {
  const cloud = fakeCloud();

  // device A: own player and a record, then sign in → everything goes to the cloud
  const a = await browser.newContext({ serviceWorkers: 'block' });
  await cloud.attach(a);
  const pa = await a.newPage();
  const errA = watchErrors(pa);
  await skipIntros(pa);
  await pa.addInitScript(() => {
    if (localStorage.getItem('playdeck:profiles')) return;
    localStorage.setItem('playdeck:profiles', JSON.stringify([{ id: 'p1', name: 'Sanne', avatar: '🦊', color: '#2B59FF', created: 1 }]));
    localStorage.setItem('playdeck:activeProfile', '"p1"');
    localStorage.setItem('playdeck:p:p1:g:sudoku:best:easy', '93');
    localStorage.setItem('playdeck:theme', '"dark"');
  });
  await pa.goto('./');
  await expect(pa.locator('#app .topbar')).toBeVisible();
  await signIn(pa);
  expect(cloud.rows.get('profiles').value[0].name).toBe('Sanne');
  expect(cloud.rows.get('p:p1:g:sudoku:best:easy').value).toBe(93);
  expect(cloud.rows.get('theme').value).toBe('dark'); // settings go along too
  expect(cloud.rows.has('activeProfile')).toBe(false); // who holds this device stays per device

  // device B: empty, sign in → gets A's progress
  const b = await browser.newContext({ serviceWorkers: 'block' });
  await cloud.attach(b);
  const pb = await b.newPage();
  const errB = watchErrors(pb);
  await skipIntros(pb);
  await pb.goto('./');
  await expect(pb.locator('#app .topbar')).toBeVisible();
  await signIn(pb);
  await expect.poll(() => pb.evaluate(() => JSON.parse(localStorage.getItem('playdeck:profiles'))[0].name)).toBe('Sanne');
  expect(await pb.evaluate(() => localStorage.getItem('playdeck:p:p1:g:sudoku:best:easy'))).toBe('93');
  await expect(pb.locator('html')).toHaveAttribute('data-theme', 'dark');

  // a change on B goes (after a short pause) to the cloud and arrives on A when returning
  await pb.evaluate(() => App.store.set('p:p1:g:sudoku:best:easy', 71));
  await expect.poll(() => cloud.rows.get('p:p1:g:sudoku:best:easy').value, { timeout: 8000 }).toBe(71);
  await pa.evaluate(() => App.cloud.sync());
  expect(await pa.evaluate(() => localStorage.getItem('playdeck:p:p1:g:sudoku:best:easy'))).toBe('71');

  // signing out leaves the progress in place
  await pa.goto('./#/profile');
  await pa.getByRole('button', { name: 'Sign out' }).click();
  await expect(pa.getByRole('button', { name: 'Sign in' })).toBeVisible();
  expect(await pa.evaluate(() => localStorage.getItem('playdeck:p:p1:g:sudoku:best:easy'))).toBe('71');

  expect(cloud.online).toEqual([]);
  expect(errA).toEqual([]);
  expect(errB).toEqual([]);
  await a.close();
  await b.close();
});

test('settings, large values, Build with AI games and community games reach your other device', async ({ browser }) => {
  const cloud = fakeCloud();
  const device = async () => {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    await cloud.attach(ctx);
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await skipIntros(page);
    return { ctx, page, errors };
  };
  const a = await device();
  await a.page.addInitScript(() => {
    if (localStorage.getItem('playdeck:profiles')) return;
    localStorage.setItem('playdeck:profiles', JSON.stringify([{ id: 'p1', name: 'Sanne', avatar: '🦊', color: '#2B59FF', created: 1 }]));
    localStorage.setItem('playdeck:activeProfile', '"p1"');
  });
  await a.page.goto('./');
  await signIn(a.page);

  // on A: sound off, larger text, a value far over the 64 kB of one cloud row (with emoji), a game made with AI
  // (its HTML in IndexedDB) and an installed community game with a saved value
  const big = 'ab🦊'.repeat(30000);
  const html = '<!doctype html><title>Mine</title>' + 'x'.repeat(150000);
  await a.page.evaluate(async ({ big, html }) => {
    App.store.set('sound', false);
    App.display.set({ text: 2 });
    App.store.set('p:p1:g:sudoku:notes', big);
    const p = { id: 'g1', title: 'Mine', created: 1, updated: 2, chat: [], versions: [{ n: 1, at: 2, title: 'Mine', kind: 'write', note: '', size: html.length }], cur: 1, next: 2, best: null, store: {}, shelf: null };
    await PlaydeckDB.set('kv', 'pdbuild:g1:1', html);
    App.cloud.touch('build:h:g1:1');
    App.store.set('build:p:g1', p);
    App.store.set('build:index', [{ id: 'g1', title: 'Mine', created: 1, updated: 2, v: 1, best: null, shelf: null, art: null }]);
    await App.packs.idb.set('packs', 'dots', { manifest: { id: 'dots', name: { en: 'Dots' }, desc: { en: 'Dots' }, author: 'Me', version: '1.0.0', cat: 'puzzle' }, code: 'game()', source: 'file', installed: 1, updated: 1, plays: 0 });
    await App.packs.idb.set('data', 'dots', { level: 4 });
    await App.cloud.sync();
  }, { big, html });
  for (const r of cloud.rows.values()) if (r.value != null) expect(JSON.stringify(r.value).length).toBeLessThan(65536);
  expect(cloud.rows.get('p:p1:g:sudoku:notes').value['~parts']).toBeGreaterThan(1);

  // B signs in and has all of it
  const b = await device();
  await b.page.goto('./');
  await signIn(b.page);
  await expect.poll(() => b.page.evaluate(() => App.store.get('sound', true))).toBe(false);
  expect(await b.page.evaluate(() => App.display.get().text)).toBe(2);
  expect(await b.page.evaluate(() => App.store.get('p:p1:g:sudoku:notes', null))).toBe(big);
  expect(await b.page.evaluate(() => PlaydeckDB.get('kv', 'pdbuild:g1:1'))).toBe(html);
  expect(await b.page.evaluate(() => App.store.get('build:index', []).map((x) => x.id))).toEqual(['g1']);
  expect(await b.page.evaluate(() => App.packs.idb.get('data', 'dots'))).toEqual({ level: 4 });
  await expect.poll(() => b.page.evaluate(() => App.packs.list().map((r) => r.manifest.id))).toEqual(['dots']);

  // a smaller value later: the parts it no longer needs are cleared
  await a.page.evaluate(async () => { App.store.set('p:p1:g:sudoku:notes', 'short'); await App.cloud.sync(); });
  expect(cloud.rows.get('p:p1:g:sudoku:notes').value).toBe('short');
  expect([...cloud.rows.entries()].filter(([k, r]) => k.includes('~part:') && k.endsWith('notes') && r.value != null)).toEqual([]);
  await b.page.evaluate(() => App.cloud.sync());
  expect(await b.page.evaluate(() => App.store.get('p:p1:g:sudoku:notes', null))).toBe('short');

  // a game deleted on B disappears on A, HTML included
  await b.page.evaluate(async () => {
    await PlaydeckDB.del('kv', 'pdbuild:g1:1');
    App.cloud.touch('build:h:g1:1');
    App.store.del('build:p:g1');
    App.store.set('build:index', []);
    await App.cloud.sync();
  });
  await a.page.evaluate(() => App.cloud.sync());
  expect(await a.page.evaluate(() => App.store.get('build:index', []))).toEqual([]);
  expect(await a.page.evaluate(() => PlaydeckDB.get('kv', 'pdbuild:g1:1'))).toBeUndefined();

  expect(a.errors).toEqual([]);
  expect(b.errors).toEqual([]);
  await a.ctx.close();
  await b.ctx.close();
});

test('a device that was linked before settings went along sends them up once', async ({ browser }) => {
  const cloud = fakeCloud();
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  await cloud.attach(ctx);
  const page = await ctx.newPage();
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.addInitScript(() => {
    if (localStorage.getItem('playdeck-cloud:state')) return;
    const user = { id: '00000000-0000-4000-8000-000000000001', email: 'speler@example.nl' };
    localStorage.setItem('playdeck-cloud:session', JSON.stringify({ access_token: 'at-old', refresh_token: 'rt', expires_at: Math.floor(Date.now() / 1000) + 900, user }));
    localStorage.setItem('playdeck-cloud:state', JSON.stringify({ user: user.id, linked: true, rev: 0, dirty: {} }));
    localStorage.setItem('playdeck:theme', '"dark"');
    localStorage.setItem('playdeck:sound', 'false');
  });
  await page.goto('./');
  await expect.poll(() => cloud.rows.get('theme') && cloud.rows.get('theme').value).toBe('dark');
  expect(cloud.rows.get('sound').value).toBe(false);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('playdeck-cloud:state')).scope)).toBe(2);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('renaming your player goes to your other devices and merges with changes made there', async ({ browser }) => {
  const cloud = fakeCloud();
  const device = async () => {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    await cloud.attach(ctx);
    const page = await ctx.newPage();
    const errors = watchErrors(page);
    await skipIntros(page);
    return { ctx, page, errors };
  };
  const names = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('playdeck:profiles')).map((p) => p.name));

  const a = await device();
  await a.page.addInitScript(() => {
    if (localStorage.getItem('playdeck:profiles')) return;
    localStorage.setItem('playdeck:profiles', JSON.stringify([{ id: 'p1', name: 'Sanne', avatar: '🦊', color: '#2B59FF', created: 1 }]));
    localStorage.setItem('playdeck:activeProfile', '"p1"');
  });
  await a.page.goto('./');
  await signIn(a.page);
  const b = await device();
  await b.page.goto('./');
  await signIn(b.page);
  await expect.poll(() => names(b.page)).toEqual(['Sanne']);

  // A renames via the visible Edit button on the profile screen
  await a.page.goto('./#/profile');
  await a.page.getByRole('button', { name: 'Edit name and avatar' }).click();
  const dialog = a.page.getByRole('dialog');
  await expect(dialog).toContainText('Changes sync to all your devices.');
  await dialog.getByLabel('Name').fill('Sanne de Vries');
  await dialog.getByLabel('Name').press('Enter');
  await expect(a.page.locator('.pf-name h1')).toHaveText('Sanne de Vries');
  await expect.poll(() => cloud.rows.get('profiles').value[0].name).toBe('Sanne de Vries');

  // meanwhile B adds a player without having pulled yet: both changes survive
  await b.page.evaluate(() => App.profile.add('Daan', '🐼', '#0E9F6E'));
  await b.page.evaluate(() => App.cloud.sync());
  await expect.poll(() => names(b.page)).toEqual(['Sanne de Vries', 'Daan']);
  await a.page.evaluate(() => App.cloud.sync());
  await expect.poll(() => names(a.page)).toEqual(['Sanne de Vries', 'Daan']);
  // the open profile screen on A shows the new player without a reload
  await expect(a.page.locator('.pf-chip', { hasText: 'Daan' })).toBeVisible();

  // a player removed on B is removed on A too
  const daan = await b.page.evaluate(() => App.profile.list().find((p) => p.name === 'Daan').id);
  await b.page.evaluate((id) => App.profile.remove(id), daan);
  await b.page.evaluate(() => App.cloud.sync());
  await a.page.evaluate(() => App.cloud.sync());
  await expect.poll(() => names(a.page)).toEqual(['Sanne de Vries']);

  expect(a.errors).toEqual([]);
  expect(b.errors).toEqual([]);
  await a.ctx.close();
  await b.ctx.close();
});

test('with progress on both sides you choose which one to keep', async ({ browser }) => {
  const cloud = fakeCloud();
  cloud.rows.set('profiles', { value: [{ id: 'p9', name: 'Cloud', avatar: '🐼', color: '#0E9F6E', created: 1 }], rev: 1 });
  cloud.rows.set('p:p9:g:sudoku:best:easy', { value: 50, rev: 2 });
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  await cloud.attach(ctx);
  const page = await ctx.newPage();
  await skipIntros(page);
  await page.addInitScript(() => {
    if (!localStorage.getItem('playdeck:p:p1:g:memory:best:normal')) localStorage.setItem('playdeck:p:p1:g:memory:best:normal', '12');
  });
  await page.goto('./#/profile');
  await enterCode(page);
  await expect(page.getByRole('dialog')).toContainText('Your account already has progress');
  await page.getByRole('button', { name: 'Use the progress from the cloud' }).click();
  await expect(page.locator('.cloud-card')).toContainText('Automatic sync on · last synced');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('playdeck:profiles'))[0].name)).toBe('Cloud');
  expect(await page.evaluate(() => localStorage.getItem('playdeck:p:p1:g:memory:best:normal'))).toBeNull();
  await ctx.close();
});

test('the top bar always shows whether you are connected to the cloud', async ({ browser }) => {
  const cloud = fakeCloud();
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  await cloud.attach(ctx);
  const page = await ctx.newPage();
  const errors = watchErrors(page);
  await skipIntros(page);
  const chip = page.locator('.topbar .sync-chip');

  // signed out: not connected, and the chip is the way in
  await page.goto('./#/');
  await expect(chip).toHaveAttribute('data-state', 'local');
  await expect(chip).toHaveAccessibleName('Cloud: not connected');
  await expect(chip).toHaveAttribute('title', /progress stays on this device/);
  await chip.click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Email address').fill('speler@example.nl');
  await dialog.getByRole('button', { name: 'Email me a code' }).click();
  await dialog.getByLabel(/Code from the email/).fill('123456');
  await expect(chip).toHaveAttribute('data-state', 'on');
  await expect(chip).toHaveAccessibleName('Cloud: connected');
  await expect(chip).toHaveAttribute('title', /Connected to the cloud · speler@example\.nl · last synced/);

  // also on other screens and inside a game (there as an icon; connected shows the check, no status dot)
  await page.goto('./#/profile');
  await expect(chip).toHaveAttribute('data-state', 'on');
  await page.goto('./#/memory');
  const inGame = page.locator('.game-top .sync-chip.compact');
  await expect(inGame).toHaveAttribute('data-state', 'on');
  await expect(inGame.locator('.sc-dot')).toHaveCount(0);

  // the sync that runs every minute leaves an unchanged chip alone: keyboard focus stays on it
  await page.goto('./#/');
  await page.evaluate(async () => { await App.cloud.sync(); await App.cloud.sync(); }); // settle: nothing left to send or fetch
  await expect(chip).toHaveAttribute('data-state', 'on');
  await chip.focus();
  await page.evaluate(() => App.cloud.sync());
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  expect(await page.evaluate(() => document.activeElement.classList.contains('sync-chip'))).toBe(true);
  await page.goto('./#/memory');

  // the connection drops and comes back
  await ctx.setOffline(true);
  await expect(inGame).toHaveAttribute('data-state', 'off');
  await expect(inGame).toHaveAttribute('aria-label', 'Cloud: offline');
  // on a phone the chip sits in the menu behind More, which then carries a dot and says it
  const more = page.locator('.game-top .tb-more');
  if (await more.isVisible()) {
    await expect(more).toHaveAccessibleName('More · Cloud: offline');
    await expect(more.locator('.tb-more-dot')).toBeVisible();
  } else await expect(inGame).toHaveAccessibleName('Cloud: offline');
  await ctx.setOffline(false);
  await expect(inGame).toHaveAttribute('data-state', 'on');
  if (await more.isVisible()) await expect(more.locator('.tb-more-dot')).toBeHidden();

  // tapping "connected" opens Settings with your account
  await page.goto('./#/');
  await chip.click();
  await expect(page).toHaveURL(/#\/settings$/);
  await expect(page.locator('.cloud-card')).toContainText('speler@example.nl');

  // a sync that fails says so instead of claiming to be connected
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'apikey, authorization, content-type', 'access-control-allow-methods': 'POST, GET, OPTIONS' };
  await ctx.route(/\/rest\/v1\/rpc\/sk_cloud_pull/, (route) => route.request().method() === 'OPTIONS'
    ? route.fulfill({ status: 204, headers: cors })
    : route.fulfill({ status: 500, json: { message: 'boom' }, headers: cors }));
  await page.evaluate(() => App.cloud.sync().catch(() => {}));
  await expect(chip).toHaveAttribute('data-state', 'error');
  await ctx.unroute(/\/rest\/v1\/rpc\/sk_cloud_pull/);
  await chip.click();
  await expect(chip).toHaveAttribute('data-state', 'on');

  // signing out: not connected again
  await page.evaluate(() => App.cloud.signOut());
  await expect(chip).toHaveAttribute('data-state', 'local');
  expect(errors.filter((e) => !/500/.test(e))).toEqual([]);
  await ctx.close();
});

test('the cloud status in the top bar is also in Dutch', async ({ page }) => {
  await skipIntros(page);
  await page.addInitScript(() => localStorage.setItem('playdeck:lang', '"nl"'));
  await page.goto('./#/');
  const chip = page.locator('.topbar .sync-chip');
  await expect(chip).toHaveAccessibleName('Cloud: niet verbonden');
  await expect(chip).toContainText('Niet verbonden');
});

test('without signing in nothing goes to the cloud', async ({ page, context }) => {
  let calls = 0;
  await context.route(/sk_cloud_|\/auth\/v1\//, (route) => { calls++; return route.abort(); });
  await skipIntros(page);
  await page.goto('./#/profile');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await page.evaluate(() => App.store.set('p:p1:g:sudoku:best:easy', 40));
  await page.waitForTimeout(500);
  expect(calls).toBe(0);
});

test('a wrong code shows a message and you can try again', async ({ browser }) => {
  const cloud = fakeCloud();
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  await cloud.attach(ctx);
  const page = await ctx.newPage();
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/profile');
  await page.getByRole('button', { name: 'Sign in' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Email me a code' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Enter a valid email address.');
  await dialog.getByLabel('Email address').fill('speler@example.nl');
  await dialog.getByRole('button', { name: 'Email me a code' }).click();
  await dialog.getByLabel(/Code from the email/).fill('000000');
  await expect(dialog.getByRole('alert')).toHaveText('The code is wrong or has expired.');
  await expect(dialog.getByLabel(/Code from the email/)).toHaveValue('');
  await dialog.getByLabel(/Code from the email/).fill('123456');
  await expect(page.locator('.cloud-card')).toContainText('speler@example.nl');
  expect(errors).toEqual([]);
  await ctx.close();
});

test('the sign-in screen is also in Dutch', async ({ page }) => {
  await skipIntros(page);
  await page.addInitScript(() => localStorage.setItem('playdeck:lang', '"nl"'));
  await page.goto('./#/profile');
  await page.getByRole('button', { name: 'Inloggen' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Inloggen bij Playdeck');
  await expect(dialog).toContainText('Nieuw hier?');
  await expect(dialog.getByRole('button', { name: 'Stuur me een code' })).toBeVisible();
});
