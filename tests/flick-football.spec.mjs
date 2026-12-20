import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Flick Football (js/games/flick-football.js): a goal counts and resets to the kick-off with the conceding team to start,
   an own goal counts for the other team, the goal target ends the round, the simulation is deterministic, the computer
   only makes valid moves, a round against the computer can be played with the mouse, and a shot is shown once, not
   again as a replay when the computer starts thinking. */

async function open(page) {
  await skipIntros(page);
  await page.goto('./#/');
  await expect(page.locator('#app .topbar')).toBeVisible();
  await loadGames(page, ['flick-football']);
}

test('Flick Football: goals, own goals, the goal target and a deterministic simulation', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('flick-football').rules;
    const rng = App.makeRng(5);
    const base = () => R.setup(rng, { goals: '3' });
    // a straight shot at the top goal with the keeper out of the way
    const s = base(); s.p[3] = [50, 30]; s.p[10] = [50, 20]; s.p[5] = [10, 10];
    const goal = R.apply(s, { d: 3, x: 0, y: -1000, p: 80 });
    // the same shot by team 1 into its own goal at the top
    const o = base(); o.turn = 1; o.p[8] = [50, 30]; o.p[10] = [50, 20]; o.p[5] = [10, 10];
    const own = R.apply(o, { d: 3, x: 0, y: -1000, p: 80 });
    // one goal short of the target
    const w = base(); w.sc = [2, 0]; w.p[3] = [50, 30]; w.p[10] = [50, 20]; w.p[5] = [10, 10];
    const win = R.apply(w, { d: 3, x: 0, y: -1000, p: 80 });
    const a = JSON.stringify(R.apply(base(), { d: 4, x: -300, y: -950, p: 100 }));
    const b = JSON.stringify(R.apply(base(), { d: 4, x: -300, y: -950, p: 100 }));
    // the computer plays a whole round against itself with valid moves
    let g = base(), plies = 0, bad = 0;
    while (!R.result(g) && plies < 400) { const m = R.ai(g, 1, rng); if (!R.valid(g, m)) bad++; g = R.apply(g, m); plies++; }
    return {
      goal: goal.ev.goal, goalSc: goal.sc, goalTurn: goal.turn, ball: goal.p[10],
      own: own.ev.goal, ownFlag: own.ev.own, ownSc: own.sc,
      win: R.result(win), same: a === b, invalid: R.valid(base(), { d: 5, x: 0, y: -1000, p: 50 }),
      over: !!R.result(g), bad,
    };
  });
  expect(r.goal).toBe(0);
  expect(r.goalSc).toEqual([1, 0]);
  expect(r.goalTurn).toBe(1);
  expect(r.ball).toEqual([50, 75]);
  expect(r.own).toBe(0);
  expect(r.ownFlag).toBe(true);
  expect(r.ownSc).toEqual([1, 0]);
  expect(r.win).toEqual({ winner: 0 });
  expect(r.same).toBe(true);
  expect(r.invalid).toBe(false);
  expect(r.over).toBe(true);
  expect(r.bad).toBe(0);
});

test('Flick Football: your own line-up before every kick-off', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('flick-football').rules;
    const rng = App.makeRng(7);
    const s = R.setup(rng, { goals: '3', lineup: 'own' });
    const shot = { d: 3, x: 0, y: -1000, p: 80 };
    const mine = [[50, 140], [20, 130], [80, 130], [35, 100], [65, 100]];
    const theirs = mine.map(([x, y]) => [100 - x, 150 - y]);
    const a = R.apply(s, { f: mine });
    const b = R.apply(a, { f: theirs });
    // a goal sends both teams back to their own line-up, and both line up again
    const g = JSON.parse(JSON.stringify(b)); g.p[3] = [50, 30]; g.p[10] = [50, 20]; g.p[5] = [10, 10];
    const goal = R.apply(g, shot);
    // the computer lines up too, with a valid line-up
    const ai = R.ai(s, 1, rng);
    return {
      shotFirst: R.valid(s, shot), lineOk: R.valid(s, { f: mine }), afterA: a.turn, lineA: a.line, p3: a.p[3],
      wrongHalf: R.valid(s, { f: theirs }), circle: R.valid(s, { f: [[50, 140], [20, 130], [80, 130], [35, 100], [50, 85]] }),
      overlap: R.valid(s, { f: [[50, 140], [20, 130], [80, 130], [35, 100], [37, 102]] }),
      shotB: R.valid(b, shot), lineB: R.valid(b, { f: mine }), turnB: b.turn,
      goalLine: goal.line, goalTurn: goal.turn, goalP: goal.p[1], goalP2: goal.p[6], aiOk: R.valid(s, ai),
      std: R.setup(rng, { goals: '3' }).line,
    };
  });
  expect(r.shotFirst).toBe(false);
  expect(r.lineOk).toBe(true);
  expect(r.afterA).toBe(1);
  expect(r.lineA).toBe(1);
  expect(r.p3).toEqual([35, 100]);
  expect(r.wrongHalf).toBe(false);
  expect(r.circle).toBe(false);
  expect(r.overlap).toBe(false);
  expect(r.shotB).toBe(true);
  expect(r.lineB).toBe(false);
  expect(r.turnB).toBe(0);
  expect(r.goalLine).toBe(2);
  expect(r.goalTurn).toBe(1);
  expect(r.goalP).toEqual([20, 130]);
  expect(r.goalP2).toEqual([80, 20]);
  expect(r.aiOk).toBe(true);
  expect(r.std).toBeUndefined();
});

test('Flick Football: drag a disc into your own line-up and press Ready', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/');
  await expect(page.locator('#app .topbar')).toBeVisible();
  await page.evaluate(() => App.store.set(App.profile.key('g:flick-football:set:lineup'), 'own'));
  await page.goto('./#/flick-football');
  await page.getByRole('button', { name: /computer/i }).first().click();
  const start = page.getByRole('button', { name: /^(start|play)/i }).first();
  if (await start.isVisible().catch(() => false)) await start.click();
  const cv = page.locator('.ff canvas');
  await expect(cv).toBeVisible();
  const ready = page.locator('.ff-line .btn');
  await expect(ready).toBeVisible();
  await expect(page.locator('.ff-ctl')).toBeHidden();
  // the right forward starts at (64, 99): drag it 20 to the right
  const box = await cv.boundingBox();
  const sx = box.width / 360, sy = box.height / 552;
  const px = box.x + (20 + 64 * 3.2) * sx, py = box.y + (36 + 99 * 3.2) * sy;
  await page.mouse.move(px, py);
  await page.mouse.down();
  await page.mouse.move(px + 20 * 3.2 * sx, py, { steps: 5 });
  await page.mouse.up();
  await page.screenshot({ path: process.env.FF_SHOT || 'test-results/ff-lineup.png' });
  await ready.click();
  // Ready keeps your line-up for next time: the forward now stands at (84, 99)
  const saved = await page.evaluate(() => App.store.get(App.profile.key('g:flick-football:set:myLineup')));
  expect(saved[4][0]).toBeCloseTo(84, 0);
  expect(saved[4][1]).toBeCloseTo(99, 0);
  // the computer lines up, then it is your kick-off: power and Shoot are back
  await expect(page.locator('.ff-ctl .btn')).toBeEnabled({ timeout: 20000 });
  await expect(page.locator('.ff-line')).toBeHidden();
  expect(errors).toEqual([]);
});

test('Flick Football: pull back a disc against the computer, let go and shoot', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/flick-football');
  const vs = page.getByRole('button', { name: /computer/i }).first();
  await vs.click();
  const start = page.getByRole('button', { name: /^(start|play)/i }).first();
  if (await start.isVisible().catch(() => false)) await start.click();
  const cv = page.locator('.ff canvas');
  await expect(cv).toBeVisible();
  await expect(page.locator('.ff-ctl .btn')).toBeEnabled();
  // count the shots the pitch animates: animate() in js/games/flick-football.js asks for reduced motion once per shot
  await page.evaluate(() => {
    window.__shots = 0;
    const rm = App.reducedMotion;
    App.reducedMotion = (...a) => { if (/\banimate[ (@].*flick-football\.js/.test(new Error().stack)) window.__shots++; return rm(...a); };
  });
  // the bottom team's right forward starts at (64, 99): press it and pull down to shoot up the pitch
  const box = await cv.boundingBox();
  const sx = box.width / 360, sy = box.height / 552;
  const px = box.x + (20 + 64 * 3.2) * sx, py = box.y + (36 + 99 * 3.2) * sy;
  await page.mouse.move(px, py);
  await page.mouse.down();
  await page.mouse.move(px, py + 60 * sy, { steps: 5 });
  await page.mouse.up();
  // letting go only aims, so you can still pick another disc: the shot waits for Shoot
  await page.waitForTimeout(300);
  await expect(page.locator('.ff-ctl .btn')).toBeEnabled();
  await page.locator('.ff-ctl .btn').click();
  await expect(page.locator('.ff-ctl .btn')).toBeDisabled();
  await expect(page.locator('.ff-ctl .btn')).toBeEnabled({ timeout: 20000 });
  // your shot and the computer's reply, each once
  expect(await page.evaluate(() => window.__shots)).toBe(2);
  expect(errors).toEqual([]);
});

test('Flick Football: on a phone held upright the power and Shoot row is in view without scrolling', async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 390, height: 700 });
  await skipIntros(page);
  await page.goto('./#/flick-football');
  await page.getByRole('button', { name: /computer/i }).first().click();
  const start = page.getByRole('button', { name: /^(start|play)/i }).first();
  if (await start.isVisible().catch(() => false)) await start.click();
  const btn = page.locator('.ff-ctl .btn');
  await expect(btn).toBeEnabled();
  await page.evaluate(() => (document.scrollingElement || document.documentElement).scrollTo(0, 0));
  const r = await btn.boundingBox();
  expect(r.y + r.height).toBeLessThanOrEqual(700);
  // and the pitch still has a good size
  expect((await page.locator('.ff canvas').boundingBox()).height).toBeGreaterThan(340);
  expect(errors).toEqual([]);
});
