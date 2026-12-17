import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Regression tests for rule and control fixes in the arcade games. */

test('sequence: Enter on a focused pad presses it (keyboard and controller A)', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/sequence');
  await page.locator('.sq-hub').click();
  await expect(page.locator('.sq.sq-in')).toHaveCount(1, { timeout: 8000 });
  const before = await page.locator('.g-msg').textContent();
  await page.locator('.sq-pad').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.g-msg')).not.toHaveText(before || '', { timeout: 3000 });
  expect(errors).toEqual([]);
});

test('schwazi: Enter decides right away', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/schwazi');
  await page.locator('.sz-arena').focus();
  await page.keyboard.press(' ');
  await page.keyboard.press(' ');
  await expect(page.locator('.sz-f')).toHaveCount(2);
  await page.keyboard.press('Enter');
  await expect(page.locator('.sz-f.won')).toHaveCount(1, { timeout: 8000 });
  expect(errors).toEqual([]);
});

test('schwazi: no countdown, the game decides once nobody joins, and a finger may move', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/schwazi');
  const box = await page.locator('.sz-arena').boundingBox();
  // two touch fingers via pointer events, one of them moving while the game waits
  await page.locator('.sz-arena').evaluate((el, b) => {
    const ev = (type, id, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: b.x + x, clientY: b.y + y, bubbles: true, button: 0 }));
    ev('pointerdown', 11, 100, 120); ev('pointerdown', 12, 260, 200);
    let i = 0; const t = setInterval(() => { ev('pointermove', 11, 100 + (i % 20) * 4, 120); if (++i > 40) clearInterval(t); }, 25);
  }, box);
  await expect(page.locator('.sz-f')).toHaveCount(2);
  await expect(page.locator('.sz-count')).toHaveCount(0);
  await expect(page.locator('.sz-f.won')).toHaveCount(1, { timeout: 6000 });
  expect(errors).toEqual([]);
});

test('help and level texts have no em-dashes and match the star rules', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./#/');
  await loadGames(page, ['ricochet', 'cannon-clash']);
  const r = await page.evaluate(() => {
    const out = {};
    for (const id of ['ricochet', 'cannon-clash']) {
      const g = App.byId[id];
      const goals = [], stars = [];
      for (let n = 1; n <= g.levels.count; n++) {
        const c = App.levels.cfg(g, n);
        goals.push(String(c.goal || ''));
        stars.push(String(c.starsText || ''));
      }
      out[id] = { help: String(g.help || ''), goals, stars };
    }
    return out;
  });
  for (const id of Object.keys(r)) {
    expect(r[id].help, id).not.toContain('—');
    for (const goal of r[id].goals) expect(goal, id).not.toContain('—');
  }
  for (const s of r['cannon-clash'].stars) expect(s).toMatch(/35%.*70%/);
});
