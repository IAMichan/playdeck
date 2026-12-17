import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* Twin Balls: a circle in a ball's lane is collected, switching lanes dodges a square, a square hit ends the round,
   the spawner always leaves time to switch, and collecting the goal passes a level. */
const TB = () => document.querySelector('.tb-wrap').tb;

async function open(page, hash = '#/twin-balls') {
  await skipIntros(page);
  await page.goto(`./${hash}`);
  await expect(page.locator('.tb-wrap canvas')).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
}

test('Twin Balls: collect circles, dodge squares by switching, a bump ends the round', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(`(() => {
    const x = (${TB})();
    x.auto = false; x.start();
    const run = (s) => { for (let i = 0; i < s * 60; i++) { x.step(1 / 60); for (const b of x.balls) b.x = x.LANES[b.lane]; } };
    // a circle in the left ball's lane
    x.objs.push({ side: 0, lane: x.balls[0].lane, x: x.LANES[x.balls[0].lane], y: x.BY - 120, kind: 'c', done: false });
    run(1);
    const afterCircle = x.score;
    // a square in the right ball's lane: switch lanes and it passes by
    x.objs.push({ side: 1, lane: x.balls[1].lane, x: x.LANES[x.balls[1].lane], y: x.BY - 160, kind: 's', done: false });
    x.switchBall(1);
    run(1.5);
    const dodged = x.state;
    // a circle the ball can't reach is missed, but costs nothing outside the strict levels
    x.objs.push({ side: 0, lane: x.balls[0].lane === 0 ? 1 : 0, x: x.LANES[x.balls[0].lane === 0 ? 1 : 0], y: x.BY - 120, kind: 'c', done: false });
    run(1.2);
    const missed = x.missed, stillPlaying = x.state;
    // a square in the left ball's lane: bump
    x.objs.push({ side: 0, lane: x.balls[0].lane, x: x.LANES[x.balls[0].lane], y: x.BY - 120, kind: 's', done: false });
    run(1);
    return { afterCircle, dodged, missed, stillPlaying, end: x.state, lives: x.lives };
  })()`);
  expect(r).toEqual({ afterCircle: 1, dodged: 'play', missed: 1, stillPlaying: 'play', end: 'dead', lives: 0 });
  await expect(page.locator('.modal')).toBeVisible({ timeout: 10000 });
  expect(errors).toEqual([]);
});

test('Twin Balls: objects on one side are always far enough apart to switch lanes', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(`(() => {
    const x = (${TB})();
    x.start();
    let worst = Infinity;
    for (let i = 0; i < 60 * 90; i++) {
      x.step(1 / 60);
      for (const b of x.balls) b.x = -999; // a ball nobody steers: nothing is ever hit
      for (const s of [0, 1]) {
        const ys = x.objs.filter((o) => o.side === s && o.y < x.BY).map((o) => o.y).sort((a, b) => a - b);
        for (let k = 1; k < ys.length; k++) worst = Math.min(worst, ys[k] - ys[k - 1]);
      }
    }
    return { worst: Math.round(worst), state: x.state };
  })()`);
  expect(r.state).toBe('play');
  expect(r.worst).toBeGreaterThanOrEqual(110);
  expect(errors).toEqual([]);
});

test('Twin Balls: collecting the goal passes level 1', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/twin-balls/level/1');
  await page.evaluate(`(${TB})().auto = false`);
  await page.locator('.tb-wrap').click({ position: { x: 30, y: 30 } });
  await expect.poll(() => page.evaluate(`(${TB})().state`)).toBe('play');
  await page.evaluate(`(() => {
    const x = (${TB})();
    for (let i = 0; i < 12; i++) x.objs.push({ side: 0, lane: x.balls[0].lane, x: x.LANES[x.balls[0].lane], y: x.BY - 60 - i * 70, kind: 'c', done: false });
  })()`);
  await expect(page.locator('.modal')).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate(`(${TB})().score`)).toBe(12);
  expect(errors).toEqual([]);
});
