import { readFileSync } from 'node:fs';

/** All game ids from the registry, so every new game is tested automatically. */
export const gameIds = [...readFileSync(new URL('../js/games/registry.js', import.meta.url), 'utf8').matchAll(/^\s*'([a-z0-9-]+)',/gm)].map((m) => m[1]);

/** Collects page errors and console errors (without noise from external beacons or offline requests). On the live site
    Cloudflare injects its analytics beacon, which reports to /cdn-cgi/rum: a sandboxed frame with connect-src 'none' blocks that. */
export function watchErrors(page) {
  const errors = [];
  // WebKit reports a cross-origin request that a reload cuts off as "... due to access control checks". It also logs
  // "Preflight response is not successful" when a call that no test fakes reaches the real Data API: that only allows
  // the live site's origin, so from localhost the preflight is refused (403), as if offline.
  const aborted = /due to access control checks|Preflight response is not successful/;
  page.on('pageerror', (e) => { if (!aborted.test(e.message)) errors.push(e.message); });
  page.on('console', (m) => {
    if (m.type() === 'error' && !/cloudflareinsights|cdn-cgi\/rum|ERR_INTERNET_DISCONNECTED|Failed to load resource|due to access control checks|Preflight response is not successful/.test(m.text())) errors.push('console: ' + m.text());
  });
  return errors;
}

/** What players think (js/shell/votes.js) is fetched a moment after every start: answer it with nothing, so no test
    reaches the real server. Tests that fake the Data API register their own route later, which wins. skipIntros calls
    it; specs that set up the page themselves call it directly. */
export async function stubVotes(page) {
  await page.context().route(/\/rest\/v1\/rpc\/(sk_game_votes|sk_game_related|sk_level_week)$/, (route) => route.request().method() === 'OPTIONS'
    ? route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'apikey, authorization, content-type' } })
    : route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: null }));
}

/** Skips the first-play introduction. Also keeps tests off the real Realtime server: its WebSocket goes to a stub
    that never answers, so the app keeps polling as without Realtime (tests that test Realtime route it themselves). */
export async function skipIntros(page) {
  await page.context().routeWebSocket(/\/realtime\/v1\/websocket/, () => {}); // also for pages opened later
  await stubVotes(page);
  await page.addInitScript((ids) => ids.forEach((id) => localStorage.setItem('playdeck:seen:' + id, 'true')), gameIds);
}

/** Games load lazily (js/core/loader.js): load these game files before a test reads their internals (App.byId.x.rules). */
export async function loadGames(page, ids) {
  await page.waitForFunction(() => window.App && App.loadGame);
  const ok = await page.evaluate((ids) => Promise.all(ids.map((id) => App.loadGame(id))).then((gs) => gs.every(Boolean)), ids);
  if (!ok) throw new Error('could not load ' + ids.join(', '));
}

/** For tests that read a game's internals (game.create …): load these game files after every goto and reload,
    since the app only loads a game file when the game opens (js/core/loader.js). */
export function autoLoad(page, ids) {
  for (const m of ['goto', 'reload']) {
    const f = page[m].bind(page);
    page[m] = async (...a) => { const r = await f(...a); await loadGames(page, ids); return r; };
  }
}

/** Presses a button of a game's top bar by its name. On a phone (below 720 px) the bar keeps only Back, Undo, Hint and
    Restart; the others sit in the menu behind More (⋯, js/shell/chrome.js), where the row can have a shorter name
    (menuName). */
export async function gameButton(page, name, menuName = name) {
  await page.locator('.game-top').waitFor();
  const more = page.locator('.game-top .tb-more');
  if (await more.isVisible()) {
    await more.click();
    return page.locator('.modal.game-menu').getByRole('button', { name: menuName }).first().click();
  }
  return page.locator('.game-top').getByRole('button', { name, exact: true }).click();
}
