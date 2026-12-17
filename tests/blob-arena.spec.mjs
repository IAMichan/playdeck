import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Blob Arena (js/games/blob-arena.js): the setup wizard, a solo round from start to end, an endless round you end
   yourself, two devices in one arena over
   App.room.loopback() (the same arena everywhere, the victim decides, the eater gets the mass, one end for all),
   and the rules of the engine itself: teams, the Royale zone and thorns. */
const ID = 'blob-arena';

async function boot(page) {
  await skipIntros(page);
  await page.addInitScript(() => localStorage.setItem('playdeck:sound', 'false'));
  await page.goto('./');
  await loadGames(page, [ID]);
}

/** Through the setup wizard (mode, duration, opponents) with what is already chosen, and start. */
async function playFromWizard(page) {
  const wiz = page.locator('.wiz');
  await expect(wiz.locator('.wiz-title')).toHaveText('What do you want to play?');
  await wiz.getByRole('button', { name: 'Next' }).click();
  await wiz.getByRole('button', { name: 'Next' }).click();
  await wiz.getByRole('button', { name: 'Overview' }).click();
  await wiz.locator('.wiz-go').click();
}

test('solo: eat a dot, split, eject, and the round ends with a place and a score', async ({ page }) => {
  const errors = watchErrors(page);
  await boot(page);
  await page.goto('./#/' + ID);
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await playFromWizard(page); // the defaults: Classic, 3 minutes, Normal
  const A = () => 'document.querySelector(".ba-wrap").ba';
  expect(await page.evaluate(`${A()}.len`)).toBe(180);
  await expect.poll(() => page.evaluate(`${A()}.phase`), { timeout: 15000 }).toBe('play');
  expect(await page.evaluate(`${A()}.players.size`)).toBe(15); // you and 14 computer blobs

  // put your blob on a dot: the dot is eaten (it moves elsewhere: a new generation) and you grow
  const dot = await page.evaluate(`(() => {
    const A = ${A()}, me = A.me, c = me.cells[0], P = A.pellets;
    me.safe = A.now + 120; c.m = 100;
    let i = 1; while (i % 23 === 0) i++;
    c.x = me.tx = P.px[i]; c.y = me.ty = P.py[i];
    return { i, gen: P.pg[i] };
  })()`);
  await expect.poll(() => page.evaluate(`${A()}.pellets.pg[${dot.i}]`)).toBeGreaterThan(dot.gen);
  expect(await page.evaluate(`${A()}.massOf(${A()}.me)`)).toBeGreaterThan(100);

  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(`${A()}.me.cells.length`)).toBe(2);
  await page.keyboard.down('e');
  await expect.poll(() => page.evaluate(`${A()}.ejects.size`)).toBeGreaterThan(0);
  await page.keyboard.up('e');

  // the end of the round: the end screen with your place and biggest mass
  await page.evaluate(`(() => { const A = ${A()}; A.me.peak = 321; A.time = A.len - 0.05; })()`);
  await expect(page.locator('.modal')).toContainText('Biggest mass', { timeout: 8000 });
  await expect(page.locator('.modal')).toContainText('321');
  expect(errors).toEqual([]);
});

test('endless: no clock, Royale has no Endless, and you end the round yourself', async ({ page }) => {
  const errors = watchErrors(page);
  await boot(page);
  await page.goto('./#/' + ID);
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  const wiz = page.locator('.wiz');
  await wiz.getByRole('radio', { name: /^Royale/ }).click();
  await wiz.getByRole('button', { name: 'Next' }).click();
  await expect(wiz.locator('.wiz-title')).toHaveText('How long does a round last?');
  await expect(wiz.getByRole('radio', { name: /^Endless/ })).toHaveCount(0); // the last blob standing wins: always a clock
  await wiz.getByRole('button', { name: 'Back' }).click();
  await wiz.getByRole('radio', { name: /^Classic/ }).click();
  await wiz.getByRole('button', { name: 'Next' }).click();
  await wiz.getByRole('radio', { name: /^Endless/ }).click();
  await wiz.getByRole('button', { name: 'Next' }).click();
  await wiz.getByRole('button', { name: 'Overview' }).click();
  await expect(wiz.locator('.wiz-sum')).toContainText('Endless');
  await wiz.locator('.wiz-go').click();

  const A = () => 'document.querySelector(".ba-wrap").ba';
  await expect.poll(() => page.evaluate(`${A()}.phase`), { timeout: 15000 }).toBe('play');
  expect(await page.evaluate(`${A()}.len`)).toBe(Infinity);
  await expect(page.locator('.g-row').getByRole('button', { name: /Classic · Endless · Normal/ })).toBeVisible();
  // the clock counts up, and long after 3 or 8 minutes the round still goes on
  await page.evaluate(`(() => { const A = ${A()}; A.me.safe = A.now + 999; A.me.peak = 432; A.time = 1200; })()`);
  await expect(page.locator('.g-bar')).toContainText('Played');
  await expect(page.locator('.g-bar')).toContainText('20:0');
  expect(await page.evaluate(`${A()}.phase`)).toBe('play');

  // end it: first a question (Play on keeps going), then the end screen with the time played
  await page.getByRole('button', { name: 'End the round' }).click();
  await page.locator('.ba-stop').getByRole('button', { name: 'Play on' }).click();
  await expect(page.locator('.ba-stop')).toHaveCount(0);
  expect(await page.evaluate(`${A()}.phase`)).toBe('play');
  await page.getByRole('button', { name: 'End the round' }).click();
  await page.locator('.ba-stop').getByRole('button', { name: 'End it' }).click();
  await expect(page.locator('.modal')).toContainText('Biggest mass', { timeout: 8000 });
  await expect(page.locator('.modal')).toContainText('432');
  await expect(page.locator('.modal')).toContainText('Played');
  expect(errors).toEqual([]);
});

test('the setup offers playing with friends, which opens the room screen', async ({ page }) => {
  const errors = watchErrors(page);
  await boot(page);
  await page.goto('./#/' + ID);
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await page.locator('.ba-setup').getByRole('button', { name: 'With friends' }).click();
  await expect(page.getByRole('button', { name: 'Nearby' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play alone' })).toBeVisible();
  await page.getByRole('button', { name: 'Play alone' }).click();
  await expect(page.locator('.wiz')).toBeVisible();
  expect(errors).toEqual([]);
});

/** Mounts the game once per room in its own box, as on separate devices. */
async function twoDevices(page, options) {
  await page.evaluate(async (options) => {
    const game = App.byId['blob-arena'];
    App.injectCss(game.id, game.css);
    const rooms = App.room.loopback(2, { gameId: game.id, options });
    window.__fins = [];
    const flush = () => new Promise((r) => setTimeout(r, 20));
    await flush();
    rooms[0].start({ seed: 77, options });
    await flush();
    // the two devices take over #app: a redraw of the home screen still queued by a late file (packs, votes) must not
    // wipe them, and that redraw only runs on the home address (js/shell/main.js, renderNow). No hashchange: no route
    history.replaceState(null, '', '#/two-devices');
    const app = document.getElementById('app');
    app.replaceChildren();
    rooms.forEach((room, i) => {
      const box = document.createElement('section');
      box.dataset.dev = String(i);
      app.appendChild(box);
      const ctx = App.makeContext(game, box, { session: { mode: 'nearby', room, seed: 77 }, finish: (o) => { window.__fins[i] = o; }, restart() {}, assist() {} });
      game.mount(box, ctx);
    });
    window.__A = (i) => document.querySelector(`[data-dev="${i}"] .ba-wrap`).ba;
  }, options);
}

test('two devices share one arena: the victim decides, the eater gets the mass, and the round ends for both', async ({ page }) => {
  const errors = watchErrors(page);
  await boot(page);
  await twoDevices(page, { mode: 'classic', match: '3', bots: '8', ai: 'easy' });
  await expect.poll(() => page.evaluate(() => [__A(0).phase, __A(1).phase].join()), { timeout: 20000 }).toBe('play,play'); // two arenas on one page: the countdown is slow on a busy machine

  // the guest sees the host's computer blobs and the host's player; the host sees the guest
  await expect.poll(() => page.evaluate(() => {
    const g = __A(1), h = __A(0);
    return [g.players.size, (g.players.get('b0') || { cells: [] }).cells.length > 0, g.players.get('p0').cells.length > 0, h.players.get('p1').cells.length > 0].join();
  })).toBe('10,true,true,true');
  expect(await page.evaluate(() => __A(1).thorns.length)).toBe(await page.evaluate(() => __A(0).thorns.length));

  // a dot the host eats is gone on the guest's screen too
  const dot = await page.evaluate(() => {
    const A = __A(0), me = A.me, c = me.cells[0], P = A.pellets;
    me.safe = A.now + 120;
    const i = 5;
    c.x = me.tx = P.px[i]; c.y = me.ty = P.py[i];
    return { i, gen: __A(1).pellets.pg[i] };
  });
  await expect.poll(() => page.evaluate((i) => __A(1).pellets.pg[i], dot.i)).toBeGreaterThan(dot.gen);

  // the host's big blob over the guest's small one: the guest's device sees it and is eaten; the host gets the mass
  await page.evaluate(() => {
    const h = __A(0), g = __A(1);
    for (const A of [h, g]) for (const p of A.players.values()) if (p.bot) p.cells.forEach((c) => { c.x = 200; c.y = 200; }); // computer blobs out of the way
    const hc = h.me.cells[0];
    hc.m = 500; hc.x = h.me.tx = 2500; hc.y = h.me.ty = 2500; h.me.safe = h.now + 120;
    const gc = g.me.cells[0];
    gc.m = 20; gc.x = g.me.tx = 2500; gc.y = g.me.ty = 2500; g.me.safe = 0; g.me.pw.shield = 0;
    window.__before = h.massOf(h.me);
  });
  await expect.poll(() => page.evaluate(() => __A(1).me.alive), { timeout: 8000 }).toBe(false);
  await expect.poll(() => page.evaluate(() => __A(0).me.kills)).toBe(1);
  expect(await page.evaluate(() => __A(0).massOf(__A(0).me) - window.__before)).toBeGreaterThan(15);
  await expect(page.locator('[data-dev="1"] .ba-card h3')).toContainText('ate you');
  await expect(page.locator('[data-dev="1"] .ba-feed')).toContainText('ate');

  // the host ends the round; both devices finish with the same ranking
  await page.evaluate(() => { const h = __A(0); h.time = h.len - 0.05; });
  await expect.poll(() => page.evaluate(() => window.__fins.filter(Boolean).length), { timeout: 8000 }).toBe(2);
  const fins = await page.evaluate(() => window.__fins.map((o) => ({ rank: o.data.rank, n: o.data.n, mp: o.data.mp, again: o.again })));
  expect(fins[0].mp && fins[1].mp).toBe(true);
  expect(fins[0].n).toBe(fins[1].n);
  expect(fins[0].again).toBe('Back to the lobby');
  expect(fins[1].again).toBe('Wait for the next round');
  const st = await page.evaluate(() => __A(0).result.st.map((x) => x[0]).join());
  expect(await page.evaluate(() => __A(1).result.st.map((x) => x[0]).join())).toBe(st);
  expect(errors).toEqual([]);
});

test('engine: teammates never eat each other, a bigger rival does', async ({ page }) => {
  const errors = watchErrors(page);
  await boot(page);
  const r = await page.evaluate(() => {
    const { Arena } = App.blobArena;
    const A = Arena({ seed: 3, mode: 'teams', len: 180, ai: 'normal', bots: 2, size: 4000, pellets: 100, role: 'solo', me: 'p0', countdown: 0,
      humans: [{ key: 'p0', name: 'Me', color: '#F2C641', team: 0 }] });
    A.step(0.01);
    const me = A.me, mate = [...A.players.values()].find((p) => p.bot && p.team === me.team), rival = [...A.players.values()].find((p) => p.bot && p.team !== me.team);
    me.safe = 0;
    const put = (p, m, x, y) => { const c = p.cells[0]; c.m = m; c.x = p.tx = x; c.y = p.ty = y; p.ai.t = 99; };
    me.cells[0].x = me.tx = 1000; me.cells[0].y = me.ty = 1000; me.cells[0].m = 30;
    put(mate, 600, 1000, 1000);
    put(rival, 20, 3500, 3500);
    for (let i = 0; i < 10; i++) A.step(1 / 30);
    const afterMate = me.alive;
    put(mate, 20, 3500, 300);
    put(rival, 600, 1000, 1000);
    for (let i = 0; i < 10; i++) A.step(1 / 30);
    return { afterMate, afterRival: me.alive, kills: rival.kills, teams: [me.team, mate.team, rival.team] };
  });
  expect(r.afterMate).toBe(true);
  expect(r.afterRival).toBe(false);
  expect(r.kills).toBe(1);
  expect(r.teams[0]).toBe(r.teams[1]);
  expect(errors).toEqual([]);
});

test('engine: the Royale zone shrinks and hurts outside it; a big blob bursts on a thorn', async ({ page }) => {
  const errors = watchErrors(page);
  await boot(page);
  const r = await page.evaluate(() => {
    const { Arena } = App.blobArena;
    const A = Arena({ seed: 5, mode: 'royale', len: 120, ai: 'normal', bots: 1, size: 4000, pellets: 0, role: 'solo', me: 'p0', countdown: 0,
      humans: [{ key: 'p0', name: 'Me', color: '#F2C641' }] });
    A.step(0.01);
    const z0 = A.zr;
    A.time = 115; // near the end: the zone is at its smallest (the round is not over yet)
    const bot = A.players.get('b0'), bc = bot.cells[0];
    bc.m = 30; bc.x = bot.tx = 2000; bc.y = bot.ty = 2000; bot.ai.t = 99; // a rival in the middle keeps the round going
    A.step(0.01);
    const me = A.me, c = me.cells[0];
    c.m = 200; c.x = me.tx = 150; c.y = me.ty = 150;
    for (let i = 0; i < 30; i++) A.step(1 / 30);
    const zone = { z0, z1: A.zr, mass: c.m, phase: A.phase };
    const B = Arena({ seed: 6, mode: 'classic', len: 120, ai: 'normal', bots: 0, size: 4000, pellets: 0, role: 'solo', me: 'p0', countdown: 0,
      humans: [{ key: 'p0', name: 'Me', color: '#F2C641' }] });
    B.step(0.01);
    const t = B.thorns[0], b = B.me.cells[0];
    B.me.safe = 0; b.m = 400; b.x = B.me.tx = t.x; b.y = B.me.ty = t.y;
    const thorns = B.thorns.length;
    B.step(1 / 30);
    return { zone, cells: B.me.cells.length, mass: Math.round(B.massOf(B.me)), thornsBack: B.thorns.length === thorns };
  });
  expect(r.zone.z1).toBeLessThan(r.zone.z0 / 4);
  expect(r.zone.mass).toBeLessThan(200);
  expect(r.zone.phase).toBe('play'); // alone in the arena: no instant win
  expect(r.cells).toBeGreaterThan(4);
  expect(r.mass).toBeGreaterThanOrEqual(500); // the thorn's mass on top
  expect(r.thornsBack).toBe(true); // a new thorn grows somewhere else
  expect(errors).toEqual([]);
});
