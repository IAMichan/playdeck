import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* Cloud Jumper: the sky generator always leaves a reachable next cloud (for every seed and at the Sandbox extremes),
   the same seed gives the same sky, and a climb plays from the first bounce to the end screen. */
const CJ = () => document.querySelector('.cj-wrap').cj;

async function open(page, hash = '#/cloud-jumper') {
  await skipIntros(page);
  await page.goto('./' + hash);
  await expect(page.locator('.cj-wrap canvas')).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
}

test('Cloud Jumper: every path cloud is within reach of the one below, at every seed and tune extreme', async ({ page }) => {
  test.setTimeout(90000);
  const errors = watchErrors(page);
  await open(page);
  const problems = await page.evaluate(`(() => {
    const cj = (${CJ})(), out = [], W = 360;
    const dist = (a, b) => { const d = Math.abs(a - b) % W; return Math.min(d, W - d); };
    const mixAll = { n: 0, s: 0, m: 0, b: 0, v: 0, r: 0, t: 0, c: 0 };
    const solo = { n: 0, s: 0, m: 40, b: 80, r: 150, t: 180, v: 240, c: 320 };
    const combos = [];
    for (const grav of [900, 1500, 2200]) for (const jump of [600, 760, 950]) combos.push({ grav, jump });
    let pairs = 0, hz = 0;
    for (const { grav, jump } of combos) for (const width of [0.7, 1.4]) for (let seed = 1; seed <= 8; seed++) {
      const o = { grav, jump, width, haz: seed % 2 ? 2 : 0.5, f0: seed % 3 ? 0 : 0.6, ramp: seed % 4 ? 1200 : 400, mix: seed % 2 ? mixAll : solo, star: 0.3 };
      const sky = cj.makeSky(seed * 7919, o);
      sky.ensure(25000); // 2500 m
      const rise = jump * jump / (2 * grav);
      // an independent check: how far Pip can really get, steering flat out at the lowest sensitivity
      const accMin = cj.ACC * 0.5;
      const reach = (dy) => { const d = jump * jump - 2 * grav * dy; if (d < 0) return -1; const air = (jump + Math.sqrt(d)) / grav; return cj.VX * air - cj.VX * cj.VX / (2 * accMin); };
      const p = sky.path, tag = grav + '/' + jump + '/' + width + ' seed ' + seed;
      if (sky.top < 25000) out.push(tag + ': the sky stops at ' + sky.top);
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1], b = p[i], dy = b.y - a.y;
        if (!'nmsv'.includes(b.k)) out.push(tag + ': path cloud ' + i + ' is a ' + b.k);
        if (!(dy > 0) || dy > rise * 0.85) out.push(tag + ': path cloud ' + i + ' is ' + Math.round(dy) + ' px up (rise ' + Math.round(rise) + ')');
        if (a.k === 'g') continue; // the meadow spans the whole width
        const dx = dist(a.x, b.x) + a.amp + b.amp, r = reach(dy);
        if (dx > r) out.push(tag + ': path cloud ' + i + ' is ' + Math.round(dx) + ' px sideways, reach ' + Math.round(r));
        pairs++;
      }
      // hazards keep clear of the path clouds around them
      for (const h of sky.hazards) {
        const i = p.findIndex((q, k) => k + 1 < p.length && q.y < h.y && p[k + 1].y > h.y);
        if (i < 0) { out.push(tag + ': a hazard outside the path'); continue; }
        for (let j = Math.max(0, i - 1); j <= i + 1; j++) {
          const q = p[j];
          if (q.k === 'g') continue;
          if (dist(q.x, h.x) - q.amp - h.amp < h.w / 2 + cj.PR + 20) out.push(tag + ': a hazard over path cloud ' + j);
        }
        hz++;
      }
    }
    if (pairs < 10000) out.push('only ' + pairs + ' pairs checked');
    if (hz < 50) out.push('only ' + hz + ' hazards checked');
    return out.slice(0, 20);
  })()`);
  expect(problems).toEqual([]);
  expect(errors).toEqual([]);
});

test('Cloud Jumper: the same seed gives the same sky, also for a level', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(`(() => {
    const cj = (${CJ})();
    const o = { grav: 1500, jump: 760, width: 1, haz: 1, f0: 0, ramp: 1200, mix: { n: 0, s: 0, m: 0, b: 0, v: 0, r: 0, t: 0, c: 0 }, star: 0.3 };
    const dump = (seed) => { const s = cj.makeSky(seed, o); s.ensure(8000); return JSON.stringify([s.plats, s.hazards, s.stars, s.rockets]); };
    return { same: dump(42) === dump(42), other: dump(42) !== dump(43) };
  })()`);
  expect(r).toEqual({ same: true, other: true });
  // a level has a fixed seed: two openings share one sky
  const skyOf = () => page.evaluate(`JSON.stringify((${CJ})().sky.path.slice(0, 40).map((p) => [p.k, Math.round(p.x), Math.round(p.y)]))`);
  await page.goto('./#/cloud-jumper/level/1');
  await expect(page.locator('.cj-wrap canvas')).toBeVisible();
  const a = await skyOf();
  await page.goto('./#/');
  await page.goto('./#/cloud-jumper/level/1');
  await expect(page.locator('.cj-wrap canvas')).toBeVisible();
  expect(await skyOf()).toBe(a);
  expect(errors).toEqual([]);
});

test('Cloud Jumper: steer, climb and fall to the end screen', async ({ page }) => {
  test.setTimeout(60000);
  const errors = watchErrors(page);
  await open(page);
  expect(await page.evaluate(`(${CJ})().state`)).toBe('ready');
  // holding a direction starts the climb; Pip bounces on the meadow and drifts right
  await page.keyboard.down('ArrowRight');
  await expect.poll(() => page.evaluate(`(${CJ})().state`)).toBe('play');
  const x0 = await page.evaluate(`(${CJ})().player.x`);
  await page.waitForTimeout(400);
  await page.keyboard.up('ArrowRight');
  expect(await page.evaluate(`(${CJ})().player.x`)).not.toBe(x0);
  // pause and continue
  await page.keyboard.press('p');
  await expect.poll(() => page.evaluate(`(${CJ})().state`)).toBe('paused');
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(`(${CJ})().state`)).toBe('play');
  // lift Pip high above the meadow and let go: there is nothing under it, so it falls out of view
  await page.evaluate(`(() => { const cj = (${CJ})(); cj.player.y = 1520; cj.player.vy = 0; cj.player.x = 0; cj.sky.ensure(4000); cj.sky.plats.forEach((p) => { if (p.y > 300) p.gone = true; }); })()`);
  await expect.poll(() => page.evaluate(`(${CJ})().meters`)).toBeGreaterThanOrEqual(150);
  await expect(page.locator('.modal')).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate(`(${CJ})().state`)).toBe('over');
  await expect(page.locator('.modal')).toContainText(/150|1[5-9]\d/);
  expect(errors).toEqual([]);
});

test('Cloud Jumper: reaching the goal height passes a level', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/cloud-jumper/level/1');
  await page.locator('.cj-wrap').click({ position: { x: 30, y: 200 } });
  await expect.poll(() => page.evaluate(`(${CJ})().state`)).toBe('play');
  await page.evaluate(`(() => { const cj = (${CJ})(); cj.player.y = 1010; cj.player.vy = 300; })()`);
  await expect(page.locator('.modal')).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate(`(${CJ})().state`)).toBe('won');
  expect(errors).toEqual([]);
});
