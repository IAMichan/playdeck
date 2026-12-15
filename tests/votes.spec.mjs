import { test, expect } from '@playwright/test';
import { skipIntros, watchErrors, gameIds, gameButton } from './helpers.mjs';

/* What players think (js/shell/votes.js) with a simulated Infaris Auth and Data API: thumbs up or down per game
   (also offline, queued until there is a connection), stars and quick tags for gallery creations, and the level of
   the week on the home screen and in the gallery. Nothing reaches a real server; the SQL lives in server/schema.sql
   (sk_game_vote, sk_game_votes, sk_creation_rate, sk_level_week). */
test.use({ serviceWorkers: 'block' });

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'apikey, authorization, content-type', 'access-control-allow-methods': 'POST, GET, OPTIONS' };

/** Monday of this ISO week in Amsterdam, as the app (and the server) count it. */
function thisWeek() {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const t = new Date(day + 'T12:00:00Z');
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return t.toISOString().slice(0, 10);
}

/** A fake server: `answers` maps an sk_* function to a body (or a function of the arguments); every call is kept. */
async function fakeServer(context, answers) {
  const calls = [];
  await context.route('https://hosting-api.infaris.com/auth/v1/**', (route) => {
    const req = route.request(), url = new URL(req.url());
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (url.pathname.endsWith('/challenge')) return route.fulfill({ headers: cors, json: { algorithm: 'SHA-256', challenge: 'x', maxnumber: 1, salt: 's', signature: 'sig' } });
    if (url.pathname.endsWith('/anonymous')) return route.fulfill({ headers: cors, json: { access_token: 'anon-token', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 900, user: { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', is_anonymous: true } } });
    return route.fulfill({ status: 404, headers: cors });
  });
  await context.route(/\/rest\/v1\/rpc\//, (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const fn = new URL(req.url()).pathname.split('/').pop(), args = req.postDataJSON() || {};
    calls.push({ fn, args });
    if (fn === 'sk_register') return route.fulfill({ headers: cors, json: { id: 'p-id', secret: 's', friend_code: 'ME1234' } });
    const a = answers[fn];
    if (a && a.status) return route.fulfill({ status: a.status, headers: cors, json: { message: a.message } });
    return route.fulfill({ headers: cors, json: typeof a === 'function' ? a(args) : a === undefined ? { ok: true } : a });
  });
  return calls;
}

test.beforeEach(async ({ page }) => {
  await skipIntros(page);
  await page.addInitScript(() => localStorage.setItem('playdeck:welcome', 'true')); // the app, not the welcome page
});

test('thumbs up or down per game: percentages on the home screen and in the game, a second tap takes it back', async ({ page, context }) => {
  const errors = watchErrors(page);
  const [a, b, c] = gameIds.filter((id) => id !== 'sudoku');
  const calls = await fakeServer(context, {
    sk_game_votes: { sudoku: [87, 13], [a]: [40, 10], [b]: [9, 1], [c]: [2, 1], nope: [50, 5] }, // [c]: too few for 'Most liked'; nope: no such game
    sk_game_vote: (args) => ({ game: args.p_game, up: 87 + (args.p_vote === 1), down: 13 }),
  });
  await page.goto('./');
  // the totals come in a moment after the start; the 'Most liked' chip shows from 3 games with 10 or more votes
  const liked = page.locator('.chip', { hasText: 'Most liked' });
  await expect(liked).toContainText('3', { timeout: 20000 });
  expect(calls.some((x) => x.fn === 'sk_game_votes')).toBe(true);
  // the counts show on a card from the first vote on, also below 10 votes
  const cName = await page.evaluate((id) => App.byId[id].name, c);
  await page.getByRole('searchbox', { name: 'Search for a game' }).fill(cName);
  const cMini = page.locator('.home .wrap > .grid > .card', { has: page.getByRole('button', { name: cName, exact: true }) }).locator('.gv-mini');
  await expect(cMini).toHaveAttribute('aria-label', "67% like it, 33% don't");
  await expect(cMini.locator('.gv-n.up')).toHaveText('67%');
  await expect(cMini.locator('.gv-n.down')).toHaveText('33%');
  await page.getByRole('searchbox', { name: 'Search for a game' }).fill('');
  await liked.click();
  await expect(page.locator('.home .wrap > .grid > .card')).toHaveCount(3);
  await expect(page.locator('.home .wrap > .grid > .card').first().locator('.gv-mini')).toHaveAttribute('aria-label', "90% like it, 10% don't"); // [b]: 9 of 10
  await expect(page.locator('.home .wrap > .grid > .card').nth(1).locator('.gv-mini')).toHaveAttribute('aria-label', "87% like it, 13% don't"); // sudoku: 87 of 100

  await page.goto('./#/sudoku');
  await gameButton(page, 'Game settings');
  const gv = page.locator('.modal .gv');
  await expect(gv).toContainText('Did you like Sudoku?');
  const up = gv.getByRole('button', { name: 'I like it' }), down = gv.getByRole('button', { name: "I don't like it" });
  await expect(up.locator('.gv-pct')).toBeHidden(); // no percentages before you voted
  await expect(down.locator('.gv-pct')).toBeHidden();
  await up.click();
  await expect(up).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => calls.find((x) => x.fn === 'sk_game_vote')?.args).toEqual({ p_id: 'p-id', p_game: 'sudoku', p_vote: 1 });
  await expect(up.locator('.gv-pct')).toHaveText('87%'); // 88 of 101
  await expect(down.locator('.gv-pct')).toHaveText('13%');
  await expect(up).toHaveAttribute('aria-label', 'I like it · 87%');
  await up.click(); // again: take it back
  await expect(up).toHaveAttribute('aria-pressed', 'false');
  await expect(up.locator('.gv-pct')).toBeHidden();
  await expect.poll(() => calls.filter((x) => x.fn === 'sk_game_vote').map((x) => x.args.p_vote)).toEqual([1, 0]);
  expect(await page.evaluate(() => App.votes.mine('sudoku'))).toBe(0);
  expect(errors).toEqual([]);
});

test('a vote cast offline waits on the device and goes out when the connection is back', async ({ page, context }) => {
  const errors = watchErrors(page);
  const calls = await fakeServer(context, { sk_game_votes: {}, sk_game_vote: (args) => ({ game: args.p_game, up: 0, down: 1 }) });
  await page.goto('./#/sudoku');
  await page.waitForFunction(() => window.App && App.votes);
  await context.setOffline(true);
  await gameButton(page, 'Game settings');
  const down = page.locator('.modal .gv').getByRole('button', { name: "I don't like it" });
  await down.click();
  await expect(down).toHaveAttribute('aria-pressed', 'true');
  await expect(down.locator('.gv-pct')).toHaveText('100%'); // also below 10 votes: only yours so far
  expect(await page.evaluate(() => App.profile.get('voteq', null))).toEqual({ sudoku: -1 });
  expect(calls.some((x) => x.fn === 'sk_game_vote')).toBe(false);

  await context.setOffline(false); // the 'online' event sends what waited
  await expect.poll(() => calls.find((x) => x.fn === 'sk_game_vote')?.args.p_vote).toBe(-1);
  await expect.poll(() => page.evaluate(() => App.profile.get('voteq', null))).toEqual({});
  expect(errors).toEqual([]);
});

test('an older server without the vote functions: the buttons stay hidden, nothing breaks', async ({ page, context }) => {
  const errors = watchErrors(page);
  await fakeServer(context, { sk_game_votes: { status: 404, message: 'Could not find the function sk_game_votes' }, sk_level_week: { status: 404, message: 'Could not find the function sk_level_week' } });
  await page.goto('./#/sudoku');
  await page.waitForFunction(() => window.App && App.votes);
  await page.evaluate(() => App.votes.refresh(true));
  expect(await page.evaluate(() => App.votes.available())).toBe(false);
  await gameButton(page, 'Game settings');
  await expect(page.locator('.modal .gs-head h2')).toHaveText('Sudoku');
  await expect(page.locator('.modal .gv')).toHaveCount(0);
  expect(errors.filter((e) => !/404/.test(e))).toEqual([]);
});

test('ratings in the gallery and the level of the week on the home screen, with its XP bonus', async ({ page, context }) => {
  test.setTimeout(60000);
  const errors = watchErrors(page);
  await page.goto('./');
  await page.evaluate(() => App.loadGame('murderdoku'));
  const pz = await page.evaluate(() => App.murderdoku.generate('easy', App.makeRng(11)));
  const data = { v: 1, N: pz.N, reg: pz.reg, rooms: pz.rooms, furn: pz.furn, names: pz.names, sol: pz.sol, clues: pz.clues, story: { title: '', text: '' } };
  const base = { game: 'murderdoku', data, created_at: new Date().toISOString(), author_code: 'A1', trend: 3 };
  const rows = [
    Object.assign({ code: 'abc1234', title: 'The manor mystery', author: 'Anna', avatar: '🦊', plays: 12, finishes: 9, likes: 4, rating: 4.5, ratings: 6 }, base),
    Object.assign({ code: 'xyz9876', title: 'Murder at the zoo', author: 'Bram', avatar: '🐻', plays: 3, finishes: 1, likes: 7, rating: null, ratings: 0 }, base),
  ];
  const week = thisWeek();
  const calls = await fakeServer(context, {
    sk_game_votes: {},
    sk_level_week: { current: Object.assign({ week }, rows[0]), archive: [{ week: '2026-11-30', code: 'xyz9876', game: 'murderdoku', title: 'Murder at the zoo', author: 'Bram' }] },
    sk_gallery: (args) => (args.p_sort === 'rated' ? rows : rows.slice().reverse()),
    sk_creation_get: (args) => Object.assign({ board: [], hidden: false, tags: { fun: 3, clever: 1 } }, rows.find((r) => r.code === args.p_code)),
    sk_creation_me: { played: true, finished: false, score: null, liked: false, mine: false, stars: null, tags: [] },
    sk_creation_rate: (args) => ({ rating: 4.4, ratings: 7, tags: { fun: 3, clever: 1, [args.p_tags[0] || 'fun']: 4 } }),
  });

  // the home screen: the level of the week, a moment after the start
  await page.reload();
  const card = page.locator('.lotw-card');
  await expect(card).toContainText('The manor mystery', { timeout: 20000 });
  await expect(card).toContainText('+50 XP bonus');

  // the gallery: the level of the week on top, the average stars on the cards, sorted by rating
  await card.click();
  await expect(page.locator('.mk-h1')).toHaveText('The manor mystery');
  await expect(page.locator('.lotw-badge')).toContainText('Level of the week');
  await page.goto('./#/gallery');
  await expect(page.locator('.lotw')).toContainText('The manor mystery');
  await expect(page.locator('.lotw .lotw-past summary')).toHaveText('Previous weeks');
  await expect(page.locator('.mk-card').first()).toContainText('Murder at the zoo');
  await expect(page.locator('.mk-card', { hasText: 'The manor mystery' }).locator('.rt-line')).toHaveText('4.5 · 6 ratings');
  await expect(page.locator('.mk-card', { hasText: 'Murder at the zoo' }).locator('.rt-line')).toHaveCount(0);
  await page.getByRole('button', { name: 'Best rated' }).click();
  await expect(page.locator('.mk-card').first()).toContainText('The manor mystery');
  expect(calls.filter((x) => x.fn === 'sk_gallery').map((x) => x.args.p_sort)).toContain('rated');

  // the detail page: rating, quick tags, and your own stars (you played it)
  await page.locator('.mk-card', { hasText: 'The manor mystery' }).click();
  await expect(page.locator('.mk-detail-stats')).toContainText('4.5 (6)');
  await expect(page.locator('.rt-chips')).toContainText('Fun3');
  const stars = page.getByRole('radiogroup', { name: 'Your rating' });
  await stars.getByRole('radio', { name: '4 stars' }).click();
  await expect(stars.getByRole('radio', { name: '4 stars' })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('button', { name: 'Clever' }).click();
  await expect.poll(() => calls.filter((x) => x.fn === 'sk_creation_rate').pop()?.args).toEqual({ p_id: 'p-id', p_code: 'abc1234', p_stars: 4, p_tags: ['clever'] });
  await expect(page.locator('.mk-detail-stats')).toContainText('4.4 (7)');
  await expect(page.locator('.rt-note')).toHaveText('Thanks for rating!');
  // arrows move through the stars
  await stars.getByRole('radio', { name: '4 stars' }).press('ArrowRight');
  await expect(stars.getByRole('radio', { name: '5 stars' })).toBeFocused();
  await expect.poll(() => calls.filter((x) => x.fn === 'sk_creation_rate').pop()?.args.p_stars).toBe(5);

  // finish the level of the week: the bonus once, then it counts as done
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page).toHaveURL(/#\/play\/abc1234/);
  for (let p = 0; p < pz.sol.length; p++) {
    await page.locator('.md-roster .md-p').nth(p).click();
    await page.locator('.md-board .md-cell').nth(pz.sol[p]).click();
  }
  await expect(page.locator('.modal h2')).toHaveText('Solved!');
  await expect(page.locator('.modal .lotw-note')).toContainText('+50 XP');
  await expect(page.locator('.modal .rt-box')).toBeVisible(); // rate it right away
  expect(await page.evaluate(() => [App.votes.lotw.done(), App.votes.lotw.claim('abc1234'), App.profile.get('stats', {}).lotw])).toEqual([true, false, 1]);
  expect(errors).toEqual([]);
});

test('without a connection the gallery extras and the level of the week stay quiet', async ({ page, context }) => {
  const errors = watchErrors(page);
  await fakeServer(context, { sk_game_votes: {} });
  await page.goto('./');
  await page.waitForFunction(() => window.App && App.votes);
  await context.setOffline(true);
  expect(await page.evaluate(() => Promise.all([App.votes.refresh(true), App.votes.lotw.refresh(true), App.votes.flush()]))).toEqual([false, false, undefined]);
  await expect(page.locator('.lotw-card')).toHaveCount(0);
  await page.goto('./#/make');
  await expect(page.locator('.lotw')).toHaveCount(0);
  expect(errors).toEqual([]);
});
