import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Balloon Guard: the collision maths, the shield pushes things away, a star pushed into the balloon counts, anything
   else pops it, a level is won at its height, and the endless levels are fixed. */
const BG = () => document.querySelector('.bg-wrap').bg;

async function open(page, hash = '#/balloon-guard') {
  await skipIntros(page);
  await page.goto('./' + hash);
  await expect(page.locator('.bg-wrap canvas')).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
}

test('Balloon Guard: circles and boxes collide the right way round', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(`(() => {
    const a = (${BG})(), box = { x: 100, y: 100, hw: 20, hh: 10, a: 0 };
    const side = a.circBox(125, 100, 8, box), far = a.circBox(140, 100, 8, box), inside = a.circBox(100, 97, 5, box);
    const turned = a.circBox(100, 125, 8, Object.assign({}, box, { a: Math.PI / 2 }));
    const bb = a.collide({ x: 0, y: 0, hw: 10, hh: 10, a: 0 }, { x: 18, y: 0, hw: 10, hh: 10, a: 0.3 });
    const cc = a.collide({ x: 0, y: 0, r: 10 }, { x: 0, y: 15, r: 10 });
    const n = (v) => Math.round(v * 1000) / 1000 + 0;
    return { side: [side.nx, side.ny, side.pen].map(n), far, inside: [inside.nx, inside.ny].map(n), turned: turned && turned.pen, bb: bb && bb.nx > 0, cc: [cc.ny, cc.pen].map(n) };
  })()`);
  expect(r.side).toEqual([1, 0, 3]);
  expect(r.far).toBeNull();
  expect(r.inside).toEqual([0, -1]);
  expect(r.turned).toBeCloseTo(3, 5);
  expect(r.bb).toBe(true);
  expect(r.cc).toEqual([1, 5]);
  expect(errors).toEqual([]);
});

test('Balloon Guard: the shield pushes, a star counts, a ball pops the balloon', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(`(${BG})().state`)).toBe('play');
  // a ball right in front of the shield: moving the shield up knocks it loose and away
  await page.evaluate(`(() => { const a = (${BG})(); a.bodies.length = 0; a.bodies.push({ kind: 'ball', x: 180, y: 240, vx: 0, vy: 0, a: 0, va: 0, r: 15, m: 225, loose: false, col: '#7FCFC4' }); a.shield.tx = 180; a.shield.ty = 300; })()`);
  await page.keyboard.down('ArrowUp');
  await expect.poll(() => page.evaluate(`(${BG})().bodies[0] && (${BG})().bodies[0].loose`)).toBe(true);
  await page.keyboard.up('ArrowUp');
  expect(await page.evaluate(`(${BG})().bodies[0].vy`)).toBeLessThan(0);
  // a star on the balloon: caught
  await page.evaluate(`(() => { const a = (${BG})(); a.bodies.length = 0; a.shield.tx = a.shield.x = 60; a.shield.ty = a.shield.y = 200; a.bodies.push({ kind: 'star', x: 180, y: 425, vx: 0, vy: 0, a: 0, va: 0, r: 12, m: 100, loose: true }); })()`);
  await expect.poll(() => page.evaluate(`(${BG})().stars`)).toBe(1);
  // a crate on the balloon: pop
  await page.evaluate(`(() => { const a = (${BG})(); a.bodies.push({ kind: 'box', x: 180, y: 420, vx: 0, vy: 0, a: 0.3, va: 0, hw: 14, hh: 14, m: 250, loose: false }); })()`);
  await expect(page.locator('.modal')).toBeVisible({ timeout: 10000 });
  expect(await page.evaluate(`(${BG})().state`)).toBe('dead');
  expect(errors).toEqual([]);
});

test('Balloon Guard: climbing to the goal height passes level 1', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/balloon-guard/level/1');
  await page.locator('.bg-wrap').click({ position: { x: 40, y: 100 } });
  await expect.poll(() => page.evaluate(`(${BG})().state`)).toBe('play');
  // clear the sky and lift the balloon just under the ribbon at 40 m
  await page.evaluate(`(() => { const a = (${BG})(); a.bodies.length = 0; a.dist = 39 * 20; })()`);
  await expect(page.locator('.modal')).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate(`(${BG})().state`)).toBe('won');
  expect(errors).toEqual([]);
});

test('Balloon Guard: endless levels are fixed, with a goal and stars', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['balloon-guard']);
  const bad = await page.evaluate(() => {
    const g = App.byId['balloon-guard'], c = g.levels.count, out = [];
    for (const k of [1, 2, 3, 4, 10, 100, 999]) {
      const a = App.levels.cfg(g, c + k), b = App.levels.cfg(g, c + k);
      if (JSON.stringify(a.options) !== JSON.stringify(b.options) || a.goal !== b.goal) out.push(k + ': not the same');
      if (!a.goal || /undefined|NaN/.test(a.goal + JSON.stringify(a.options)) || !a.stars) out.push(k + ': ' + a.goal);
    }
    return out;
  });
  expect(bad).toEqual([]);
  expect(errors).toEqual([]);
});
