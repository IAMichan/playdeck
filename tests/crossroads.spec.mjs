import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* Crossroads: a red light stops a car at the line, a driver who waits too long goes anyway, two vehicles from crossing
   roads crash and end the round, and getting the goal across passes a level. */
const XR = () => document.querySelector('.xr-wrap').xr;

async function open(page, hash = '#/crossroads') {
  await skipIntros(page);
  await page.goto(`./${hash}`);
  await expect(page.locator('.xr-wrap canvas')).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
}

test('Crossroads: red stops a car at the line, patience runs out, crossing traffic crashes', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(`(() => {
    const x = (${XR})();
    x.auto = false; x.start();
    x.toggle('w'); // the road on the left to red
    x.spawn('w', 'car');
    for (let i = 0; i < 60 * 5; i++) x.step(1 / 60);
    const car = x.lanes.w[0], stop = x.AP.w.stop;
    const atLine = { s: Math.round(car.s), stop: Math.round(stop), v: Math.round(car.v), go: car.go, light: x.light.w };
    // keep waiting: after the patience (7 s) the driver honks and drives on through the red light
    for (let i = 0; i < 60 * 7; i++) x.step(1 / 60);
    const ran = { go: car.go, honks: x.honks, past: car.s > stop };
    // now both roads go green and busy: cars from the top meet cars from the left in the middle
    x.toggle('w');
    let t = 0;
    while (x.state === 'play' && t < 15) { if (Math.round(t * 60) % 20 === 0) { x.spawn('n', 'car'); x.spawn('w', 'car'); } x.step(1 / 60); t += 1 / 60; }
    return { atLine, ran, state: x.state };
  })()`);
  expect(r.atLine.light).toBe(false);
  expect(r.atLine.go).toBe(false);
  expect(r.atLine.v).toBe(0);
  expect(Math.abs(r.atLine.s - r.atLine.stop)).toBeLessThanOrEqual(2);
  expect(r.ran).toEqual({ go: true, honks: 1, past: true });
  expect(r.state).toBe('crash');
  await expect(page.locator('.modal')).toBeVisible({ timeout: 10000 });
  expect(errors).toEqual([]);
});

test('Crossroads: traffic on parallel roads never crashes, and the vehicles that get across score', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(`(() => {
    const x = (${XR})();
    x.auto = false; x.start();
    for (const k of ['w', 'e']) { x.spawn(k, 'car'); }
    let t = 0;
    while (t < 12) { x.step(1 / 60); t += 1 / 60; if (t > 1.2 && t < 1.25) { x.spawn('w', 'bus'); x.spawn('e', 'bike'); } }
    return { state: x.state, score: x.score };
  })()`);
  expect(r).toEqual({ state: 'play', score: 4 });
  expect(errors).toEqual([]);
});

test('Crossroads: getting the goal across passes level 1', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/crossroads/level/1');
  await page.locator('.xr-wrap').click({ position: { x: 30, y: 30 } });
  await expect.poll(() => page.evaluate(`(${XR})().state`)).toBe('play');
  await page.evaluate(`(() => { const x = (${XR})(); x.auto = false; x.score = 8; x.step(0.01); })()`);
  await expect(page.locator('.modal')).toBeVisible({ timeout: 10000 });
  expect(await page.evaluate(`(${XR})().state`)).toBe('over');
  expect(errors).toEqual([]);
});
