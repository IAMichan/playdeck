import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* Lava Dash: the road always has a way on (a tile in every row within a lane's reach, gaps a jump can clear, a full row
   around every raft), rolling off the stones ends the game, and rolling the distance passes a level. */
const LD = 'document.querySelector(".ld-wrap").ld';

async function open(page, hash = '#/lava-dash') {
  await skipIntros(page);
  await page.goto('./' + hash);
  await expect(page.locator('.ld-wrap canvas')).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
}

test('Lava Dash: the road always goes on: no gap a jump cannot clear, and every step sideways has two rows', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(`(() => {
    const ld = ${LD}, n = ld.ensure(1500), out = [];
    const raft = (r) => ld.movers.some((m) => r >= m.r0 && r <= m.r1);
    // the lanes you can be in at each row, walking forward: stay, or step one lane over a row that has both
    let can = new Set([0, 1, 2, 3, 4]), gapRun = 0;
    for (let r = 0; r < n - 1; r++) {
      if (raft(r)) { can = new Set([0, 1, 2, 3, 4]); gapRun = 0; continue; }
      const row = ld.rows[r] || [0, 0, 0, 0, 0];
      const here = [...can].filter((l) => row[l]);
      if (!here.length) { gapRun++; if (gapRun > 2) out.push('gap of ' + gapRun + ' rows at ' + r); continue; }
      if (gapRun) { // after a gap: land anywhere in reach
        gapRun = 0; can = new Set(row.map((v, l) => (v ? l : -1)).filter((l) => l >= 0)); continue;
      }
      const next = new Set();
      for (const l of here) for (const m of [l - 1, l, l + 1]) if (m >= 0 && m < 5 && row[m]) next.add(m);
      can = next;
      if (!can.size) out.push('dead end at ' + r);
    }
    return { out: out.slice(0, 10), n };
  })()`);
  expect(r.n).toBeGreaterThanOrEqual(1500);
  expect(r.out).toEqual([]);
  expect(errors).toEqual([]);
});

test('Lava Dash: steering off the stones drops the ball into the lava and ends the game', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.locator('.ld-wrap').click({ position: { x: 100, y: 100 } });
  await expect.poll(() => page.evaluate(`${LD}.get().state`)).toBe('play');
  // the start is a full block: the ball rolls on; steer it far off the side
  await page.waitForTimeout(300);
  expect(await page.evaluate(`${LD}.get().falling`)).toBe(false);
  await page.evaluate(`${LD}.setX(-40)`);
  await expect.poll(() => page.evaluate(`${LD}.get().falling`)).toBe(true);
  await expect(page.locator('.modal')).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate(`${LD}.get().state`)).toBe('dead');
  expect(errors).toEqual([]);
});

test('Lava Dash: a jump carries the ball over a gap, and rolling the distance passes a level', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/lava-dash/level/1');
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(`${LD}.get().state`)).toBe('play');
  // in the air nothing is under the ball, and it does not fall
  await page.evaluate(`${LD}.jump()`);
  await expect.poll(() => page.evaluate(`${LD}.get().z`)).toBeGreaterThan(5);
  await page.evaluate(`${LD}.setX(-40)`);
  await page.waitForTimeout(150);
  expect(await page.evaluate(`${LD}.get().falling`)).toBe(false);
  await page.evaluate(`${LD}.setX(180)`);
  // jump to just before the goal on a full-width start of rows: put the ball on a stone near the end
  await page.evaluate(`(() => { const ld = ${LD}; ld.ensure(80); const r = 58; ld.rows[r] = [1, 1, 1, 1, 1]; ld.rows[r + 1] = [1, 1, 1, 1, 1]; ld.rows[r + 2] = [1, 1, 1, 1, 1]; ld.rows[r + 3] = [1, 1, 1, 1, 1];
    ld.movers.length = 0; ld.setD(r * ld.TS + 10); ld.setX(180); })()`);
  await expect(page.locator('.modal')).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate(`${LD}.get().state`)).toBe('won');
  expect(errors).toEqual([]);
});
