import { test, expect } from '@playwright/test';
import { skipIntros, watchErrors } from './helpers.mjs';

/* The admin page (#/admin, js/shell/admin.js) and the anonymous usage counts behind it (js/core/usage.js), on a
   simulated Data API. Counts are never sent from localhost unless playdeck-usage-dev is set, as here. */
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'apikey, authorization, content-type', 'access-control-allow-methods': 'POST, GET, OPTIONS' };

const today = new Date().toISOString().slice(0, 10);
const STATS = {
  at: new Date().toISOString(), days: 30, from: today,
  now: { players: 120, signed_in: 40, seen_1d: 12, seen_7d: 50, seen_30d: 90, groups: 6, friendships: 14, push_players: 20, reminders: 9, rooms_live: 2, pace_active: 5, creations: 33, ai_games: 4, ai_today: 17, ai_users_today: 3 },
  usage: {
    open: [['chess', 40], ['sudoku', 25]], finish: [['chess', 30], ['sudoku', 10]], win: [['chess', 12]], mins: [['chess', 300], ['sudoku', 90]],
    search: [['schaak', 30], ['pool', 29], ...Array.from({ length: 21 }, (_, i) => ['term' + i, 21 - i])], search0: [['pool', 4]], pick: [['chess', 5]], mode: [['solo', 50], ['daily', 15]],
    hour: [['20', 9], ['08', 3]], device: [['all', 70]], lang: [['nl', 50], ['en', 20]], platform: [['pwa', 30], ['browser', 40]], form: [['phone', 50], ['desktop', 20]], screen: [['home', 80], ['gallery', 12]],
  },
  series: [{ day: today, devices: 70, opens: 65, finishes: 40, mins: 390, searches: 11, new_players: 3, daily: 15, rooms: 4, pace: 2, creations: 1, ai: 17 }],
  games: { chess: { daily: 15, daily_wins: 9, rooms: 4, pace: 2, up: 8, down: 2, made: 0, made_plays: 0 } },
  creations: [{ code: 'abc123', game: 'sudoku', title: 'Hard one', status: 'public', author: 'Sam', plays: 12, finished: 5, likes: 3, stars: 4.5, ratings: 4, reports: 0 }],
  reported: [{ code: 'bad999', game: 'sudoku', title: 'Rude', reviewed: false, reports: 2, reasons: ['offensive'] }],
  growth: { weeks: [{ week: today, new_players: 10, came_back: 4, daily_players: 8, new_groups: 1, group_joins: 2, online_rooms: 4, pace_games: 2, friendships: 3, creations: 1, creation_plays: 12, creation_likes: 3 }] },
};

async function fakeServer(context, statsReply) {
  const sent = [];
  await context.route(/\/rest\/v1\/rpc\//, async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const fn = new URL(req.url()).pathname.split('/').pop();
    sent.push({ fn, args: req.postDataJSON() || {}, auth: req.headers().authorization });
    if (fn === 'sk_admin_stats') return statsReply(route);
    if (fn === 'sk_is_admin') return route.fulfill({ headers: cors, json: true });
    if (fn === 'sk_usage_add') return route.fulfill({ headers: cors, json: 1 });
    return route.fulfill({ headers: cors, json: null });
  });
  return sent;
}

/** Signed in as someone, without a real Infaris Auth. */
const signIn = (page) => page.evaluate(() => {
  App.cloud.signedIn = () => true;
  App.cloud.user = () => ({ id: 'u1', email: 'admin@example.com' });
  App.cloud.onlineAuth = async () => ({ token: 'admin-token', user: 'u1' });
});

test('counts what is played and searched, and sends only totals without a token', async ({ page, context }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.addInitScript(() => localStorage.setItem('playdeck-usage-dev', '1'));
  const sent = await fakeServer(context, (route) => route.fulfill({ headers: cors, json: STATS }));
  await page.goto('./');
  await page.waitForFunction(() => App.usage && App.usage.played); // js/core/usage.js is in (loaded while idle)
  const search = page.getByRole('searchbox', { name: /Search for a game/ }).first();
  await search.fill('xyzzy nothing');
  await page.waitForTimeout(1700); // a search counts once typing stops
  await search.fill('sudoku');
  await search.press('Enter');
  await expect(page).toHaveURL(/#\/[a-z0-9-]+$/);
  const opened = new URL(page.url()).hash.slice(2); // the first match
  await page.locator('.game-top').waitFor(); // the game is open (it counts when it mounts)
  const items = () => sent.filter((s) => s.fn === 'sk_usage_add').flatMap((s) => s.args.p_items);
  const has = (kind, key) => items().some((i) => i[0] === kind && i[1] === key && i[2] >= 1);
  await expect.poll(async () => { await page.evaluate(() => App.usage.send()); return has('open', opened); }).toBe(true);
  const call = sent.find((s) => s.fn === 'sk_usage_add');
  expect(call.auth).not.toContain('admin-token'); // the publishable key: no account, no player
  expect(has('search', 'xyzzy nothing')).toBe(true);
  expect(has('search0', 'xyzzy nothing')).toBe(true);
  expect(has('pick', opened)).toBe(true);
  expect(has('open', opened)).toBe(true);
  expect(has('device', 'all')).toBe(true);
  expect(items().every((i) => i.length === 3)).toBe(true);
  // what arrived is taken off the device
  expect(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('playdeck-usage') || '{}')).length)).toBe(0);
  expect(errors).toEqual([]);
});

test('the admin page shows the numbers to an admin', async ({ page, context }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  const sent = await fakeServer(context, (route) => route.fulfill({ headers: cors, json: STATS }));
  await page.goto('./');
  await page.waitForFunction(() => window.App && App.cloud && App.shell && App.shell.screens);
  await signIn(page);
  await page.goto('./#/admin');
  await expect(page.locator('.adm-tile').first()).toBeVisible();
  const call = sent.find((s) => s.fn === 'sk_admin_stats');
  expect(call.args.p_days).toBe(30);
  expect(call.auth).toBe('Bearer admin-token');
  await expect(page.locator('.adm-card h2').filter({ hasText: 'Most played games' })).toBeVisible();
  await expect(page.locator('.adm-table').first()).toContainText('Chess');
  await expect(page.locator('.adm-card').filter({ hasText: 'What people search for' })).toContainText('schaak');
  await expect(page.locator('.adm-card').filter({ hasText: 'Searched, found nothing' })).toContainText('pool');
  await expect(page.locator('.adm-card.adm-warn')).toContainText('Rude');
  // long lists come in pages: 23 search terms, 10 at a time
  const terms = page.locator('.adm-card').filter({ hasText: 'What people search for' });
  await expect(terms.locator('.adm-bars li')).toHaveCount(10);
  await expect(terms.locator('.adm-pager')).toContainText('1–10 of 23');
  await terms.getByRole('button', { name: 'Next page' }).click();
  await expect(terms.locator('.adm-pager')).toContainText('11–20 of 23');
  await expect(terms.locator('.adm-bars li').first()).toContainText('term8');
  await terms.getByRole('button', { name: 'Next page' }).click();
  await expect(terms.locator('.adm-bars li')).toHaveCount(3);
  await expect(terms.getByRole('button', { name: 'Next page' })).toBeDisabled();
  // the games table pages too (154 games not opened, 24 a page)
  const unplayed = page.locator('.adm-card').filter({ hasText: 'Not opened in this period' });
  await expect(unplayed.locator('.adm-chip')).toHaveCount(24);
  expect(await page.locator('.adm').innerText()).not.toMatch(/\bnull\b/); // no empty parts drawn as text
  // another period asks the server again
  await page.locator('.adm-bar .seg button', { hasText: '7 days' }).click();
  await expect.poll(() => sent.filter((s) => s.fn === 'sk_admin_stats').map((s) => s.args.p_days)).toContain(7);
  expect(errors).toEqual([]);
});

test('the admin page refuses an account that is not an admin', async ({ page, context }) => {
  await skipIntros(page);
  await fakeServer(context, (route) => route.fulfill({ status: 403, headers: cors, json: { message: 'not an admin' } }));
  await page.goto('./');
  await page.waitForFunction(() => window.App && App.cloud && App.shell && App.shell.screens);
  await signIn(page);
  await page.goto('./#/admin');
  await expect(page.getByText('No access')).toBeVisible();
  await expect(page.locator('.adm-tile')).toHaveCount(0);
});
