import { test, expect } from '@playwright/test';
import { loadGames, skipIntros, watchErrors } from './helpers.mjs';

/* Inkland: a solo round against the computer (claiming land, the end screen), the lockstep simulation over Nearby
   (App.room.loopback: every device runs the same ticks and ends up in the same state, a guest's turn reaches the host)
   and that the game is never offered Online (multiplayer.nearbyOnly). */
const ID = 'inkland';

async function boot(page) {
  await skipIntros(page);
  await page.addInitScript(() => localStorage.setItem('playdeck:sound', 'false'));
  await page.goto('./');
  await loadGames(page, [ID]);
}
const sim = (page, scope = '') => `document.querySelector('${scope} .ik-wrap').sim`;

test('solo: a loop out of your land claims it, and the end of the round shows the result', async ({ page }) => {
  const errors = watchErrors(page);
  await boot(page);
  await page.goto('./#/' + ID);
  const wrap = page.locator('.ik-wrap');
  await expect(wrap).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await expect(wrap.locator('.overlay')).toContainText('Tap to start');
  const start = await page.evaluate(`(() => { const s = ${sim(page)}; return { cells: s.P[0].cells, n: s.P.length, N: s.N }; })()`);
  expect(start.cells).toBe(25); // a 5×5 square
  expect(start.n).toBe(8); // you and seven computer players
  // the computer players stand still: one of them cutting your trail ends a solo round before the loop closes
  await page.evaluate(`(() => { for (const q of ${sim(page)}.P) if (q.bot) { q.alive = false; q.wait = -1; } })()`);
  // steer a small loop (never a U-turn, which is ignored): out, sideways, back. Each leg is counted in ticks of the
  // simulation, not in milliseconds: on a slow machine the clock skips time (it takes at most 0.25 s a frame), so legs
  // timed in milliseconds come out uneven and the way back can miss your land or run into your own trail.
  const KEY = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
  const p = await page.evaluate(`(() => { const s = ${sim(page)}; return { x: s.P[0].x, y: s.P[0].y, dir: s.P[0].dir }; })()`);
  const mid = start.N / 2;
  const toMid = (axis) => (axis === 0 ? (p.x > mid ? 2 : 0) : (p.y > mid ? 3 : 1)); // axis 0: horizontal
  const a = toMid(p.dir % 2 === 0 ? 1 : 0), b = toMid(p.dir % 2); // a: across the current direction, b: along it
  const across = a % 2 === 0 ? 'x' : 'y', home = p[across];
  const tick = () => document.querySelector('.ik-wrap').sim.tick; // functions, not strings: the page's CSP blocks eval
  const ticks = async (n) => { const t0 = await page.evaluate(tick); await page.waitForFunction(([t]) => document.querySelector('.ik-wrap').sim.tick >= t, [t0 + n], { polling: 'raf' }); };
  await page.keyboard.press('Space');
  await page.keyboard.press(KEY[a]); // at once, so you leave your square across, not along your first direction
  await expect(wrap.locator('.overlay')).toHaveCount(0);
  await ticks(6); // out of the 5×5 square (2 squares to its edge) and 3 or more beyond it
  await page.keyboard.press(KEY[b]);
  await ticks(3);
  await page.keyboard.press(KEY[(a + 2) % 4]);
  // back across until you are in line with your square again (it is 5 wide, so one square either way still hits it)
  await page.waitForFunction(([k, h]) => Math.abs(document.querySelector('.ik-wrap').sim.P[0][k] - h) <= 1, [across, home], { polling: 'raf', timeout: 5000 });
  await page.keyboard.press(KEY[(b + 2) % 4]);
  await expect.poll(() => page.evaluate(`${sim(page)}.P[0].peak`), { timeout: 4000 }).toBeGreaterThan(25);
  // end the round now: the time is up
  await page.evaluate(`(() => { const s = ${sim(page)}; s.ticks = s.tick + 1; })()`);
  const modal = page.locator('.modal');
  await expect(modal).toBeVisible({ timeout: 5000 });
  await expect(modal).toContainText(/Most land|Time is up|Cut off|Half the arena/);
  await expect(modal).toContainText('Place');
  expect(errors).toEqual([]);
});

test('Nearby: every device runs the same ticks and ends up in the same state; a guest steers through the host', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await boot(page);
  await page.evaluate(async (id) => {
    const game = App.byId[id];
    App.injectCss(id, game.css);
    const rooms = App.room.loopback(3, { gameId: id, options: { fill: '2', mins: '2', ai: 'normal' } });
    window.__rooms = rooms;
    window.__fins = [];
    const flush = () => new Promise((r) => setTimeout(r, 20));
    await flush();
    rooms[0].start({ seed: 7, options: { fill: '2', mins: '2', ai: 'normal' } });
    await flush();
    // the devices take over #app: a redraw of the home screen still queued by a late file (packs, votes) must not
    // wipe them, and that redraw only runs on the home address (js/shell/main.js, renderNow). No hashchange: no route
    history.replaceState(null, '', '#/devices');
    const app = document.getElementById('app');
    app.replaceChildren();
    rooms.forEach((room, i) => {
      const box = document.createElement('section');
      box.dataset.dev = String(i);
      app.appendChild(box);
      const ctx = App.makeContext(game, box, { session: { mode: 'nearby', room, seed: 7 }, finish: (o) => { window.__fins[i] = o; }, restart() {}, assist() {} });
      game.mount(box, ctx);
    });
  }, ID);
  for (let i = 0; i < 3; i++) await expect(page.locator(`[data-dev="${i}"] .ik-wrap`)).toBeVisible();
  const players = await page.evaluate(`${sim(page, '[data-dev="1"]')}.P.map((p) => p.bot)`);
  expect(players).toEqual([false, false, false, true, true]); // three devices and two computer players
  // after the countdown the host runs the clock and the guests follow
  await expect.poll(() => page.evaluate(`${sim(page, '[data-dev="2"]')}.tick`), { timeout: 20000 }).toBeGreaterThan(8);
  // a guest turns: the host receives it and every device applies it in the same tick
  // a turn towards the middle of the arena, so the edge does not turn it right away
  const want = await page.evaluate(`(() => { const s = ${sim(page, '[data-dev="1"]')}, p = s.P[1], m = s.N / 2; return p.dir % 2 === 0 ? (p.y < m ? 1 : 3) : (p.x < m ? 0 : 2); })()`);
  const box = await page.locator('[data-dev="1"] .ik-wrap canvas').boundingBox();
  const [dx, dy] = [[60, 0], [0, 60], [-60, 0], [0, -60]][want];
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(`${sim(page, '[data-dev="0"]')}.P[1].dir`), { timeout: 4000, intervals: [30] }).toBe(want);
  // sample all devices: whenever two are at the same tick, their states are equal
  let compared = 0;
  for (let k = 0; k < 40 && compared < 8; k++) {
    const s = await page.evaluate(() => [0, 1, 2].map((i) => { const x = document.querySelector(`[data-dev="${i}"] .ik-wrap`).sim; return [x.tick, x.hash()]; }));
    for (const i of [1, 2]) if (s[i][0] === s[0][0]) { expect(s[i][1], `device ${i} at tick ${s[i][0]}`).toBe(s[0][1]); compared++; }
    await page.waitForTimeout(70);
  }
  expect(compared).toBeGreaterThan(0);
  // the end of the round, everywhere at the same tick
  await page.evaluate(() => [0, 1, 2].forEach((i) => { const x = document.querySelector(`[data-dev="${i}"] .ik-wrap`).sim; x.ticks = Math.max(x.tick, document.querySelector('[data-dev="0"] .ik-wrap').sim.tick) + 3; }));
  await page.waitForFunction(() => window.__fins.filter(Boolean).length === 3, null, { timeout: 10000 });
  const fins = await page.evaluate(() => window.__fins);
  expect(fins.map((f) => f.data.players)).toEqual([5, 5, 5]);
  expect(new Set(fins.map((f) => f.data.place)).size).toBe(3); // the same standings: every device has its own place
  expect(fins.filter((f) => f.win).length).toBeLessThanOrEqual(1);
  expect(fins[0].again).toBe('Back to the lobby');
  expect(fins[1].again).toBe('Wait for the next round');
  await page.evaluate(() => window.__rooms.forEach((r) => r.close()));
  expect(errors).toEqual([]);
});

test('Inkland is a Nearby game: never offered Online', async ({ page }) => {
  await boot(page);
  expect(await page.evaluate((id) => App.netRange(App.byId[id]), ID)).toMatchObject({ kind: 'component', min: 2, max: 6, nearbyOnly: true });
  await page.goto('./#/online/' + ID);
  await expect.poll(() => page.evaluate(() => location.hash)).toBe('#/nearby/' + ID);
});
