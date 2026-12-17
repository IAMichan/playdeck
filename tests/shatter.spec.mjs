import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* Shatter: a ball thrown at a pane shatters it, gliding into whole glass in your face costs balls, a crystal gives
   balls, running out ends the game and gliding the distance passes a level. */
const SH = 'document.querySelector(".sh-wrap").sh';

async function open(page, hash = '#/shatter') {
  await skipIntros(page);
  await page.goto('./' + hash);
  await expect(page.locator('.sh-wrap canvas')).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
}

test('Shatter: throws shatter glass, crashes cost balls, crystals give balls, and no balls ends the game', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  // You glide on while the test waits, on a busy runner for seconds: glass the test did not put there must go first,
  // or you glide into it and that crash (10 balls) counts instead of the one below. So all glass built so far (some
  // 60 m ahead, more than the test glides) breaks before the start, and again before every step.
  await page.evaluate(`${SH}.rows.forEach((r) => { if (r.k === 'pane') r.broken = true; })`);
  await page.locator('.sh-wrap').click({ position: { x: 100, y: 100 } });
  await expect.poll(() => page.evaluate(`${SH}.get().state`)).toBe('play');
  // aim at the middle of the nearest pane in front of you, made whole again: it breaks
  const z = await page.evaluate(`(() => { const s = ${SH}; const o = s.rows.find((r) => r.k === 'pane' && r.z > s.get().camZ + 4);
    s.rows.forEach((r) => { if (r.k === 'pane') r.broken = true; if (r.k === 'gem') r.got = true; });
    o.broken = false; o.slide = null; o.hp = 1;
    const p = s.P((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, o.z); s.throwAt(p[0], p[1]); window.__pane = o; return o.z; })()`);
  expect(z).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate('window.__pane.broken'), { timeout: 15000 }).toBe(true);
  const after = await page.evaluate(`${SH}.get()`);
  expect(after.panes).toBeGreaterThanOrEqual(1);
  expect(after.crashes).toBe(0);
  await expect.poll(() => page.evaluate(`${SH}.get().shots`), { timeout: 15000 }).toBe(0);
  // a whole pane right in front of you: a crash costs 10 balls
  await page.evaluate(`(() => { const s = ${SH}; s.setBalls(30); const c = s.get().camZ;
    s.rows.forEach((r) => { if (r.k === 'pane') r.broken = true; });
    s.rows.push({ k: 'pane', z: c + 1.2, x0: -2, x1: 2, y0: -1.5, y1: 1.5, hp: 1, broken: false }); })()`);
  await expect.poll(() => page.evaluate(`${SH}.get().crashes`)).toBe(1);
  expect(await page.evaluate(`${SH}.get().balls`)).toBe(20);
  // a crystal straight ahead: hitting it gives 3 balls for the 1 thrown
  await page.evaluate(`(() => { const s = ${SH}; const c = s.get().camZ; s.rows.forEach((r) => { if (r.k === 'pane') r.broken = true; if (r.k === 'gem') r.got = true; });
    const gem = { k: 'gem', z: c + 9, x: 0, y: 0, r: 0.3, got: false, spin: 0 }; s.rows.push(gem); window.__gem = gem;
    const p = s.P(0, 0, c + 9); s.throwAt(p[0], p[1]); })()`);
  await expect.poll(() => page.evaluate('window.__gem.got'), { timeout: 15000 }).toBe(true);
  expect(await page.evaluate(`${SH}.get().balls`)).toBe(22);
  // out of balls: the game ends with the end screen
  await page.evaluate(`${SH}.setBalls(0)`);
  await expect(page.locator('.modal')).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate(`${SH}.get().state`)).toBe('dead');
  expect(errors).toEqual([]);
});

test('Shatter: gliding the distance passes a level, the same level builds the same hall', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/shatter/level/1');
  const hall = () => page.evaluate(`${SH}.rows.slice(0, 8).map((r) => r.k + ':' + r.z.toFixed(2)).join(' ')`);
  const first = await hall();
  await page.reload();
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await expect(page.locator('.sh-wrap canvas')).toBeVisible();
  expect(await hall()).toBe(first);
  await page.locator('.sh-wrap').click({ position: { x: 100, y: 100 } });
  await expect.poll(() => page.evaluate(`${SH}.get().state`)).toBe('play');
  await page.evaluate(`${SH}.setCam(119)`);
  await expect(page.locator('.modal')).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate(`${SH}.get().state`)).toBe('won');
  expect(errors).toEqual([]);
});
