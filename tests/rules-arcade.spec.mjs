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

/** Schwazi asks what to do in a wizard the first time: choose a card on each step (leave one out to keep the default) and press Play. */
async function schwaziSetup(page, mode, count) {
  await page.goto('./#/schwazi');
  if (mode) await page.locator('.wiz-card', { hasText: mode }).click();
  await page.locator('.wiz-next').click();
  if (count) await page.locator('.wiz-card', { hasText: count }).click();
  await page.locator('.wiz-next').click();
  await page.locator('.wiz-go').click();
  await page.locator('.sz-arena').waitFor();
}

test('schwazi: Enter during the countdown decides right away', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await schwaziSetup(page);
  await page.locator('.sz-arena').focus();
  await page.keyboard.press(' ');
  await page.keyboard.press(' ');
  await expect(page.locator('.sz-f')).toHaveCount(2);
  await page.keyboard.press('Enter');
  await expect(page.locator('.sz-count')).toHaveText('');
  await expect(page.locator('.sz-f.won')).toHaveCount(1, { timeout: 8000 });
  expect(errors).toEqual([]);
});

test('schwazi: the wizard sets up teams, and the button above the arena opens it again', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await schwaziSetup(page, 'Teams', '2 teams');
  await expect(page.locator('.sz-mode')).toHaveText(/2 teams/);
  await page.locator('.sz-arena').focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press(' ');
  await expect(page.locator('.sz-f')).toHaveCount(4);
  await page.keyboard.press('Enter');
  await expect(page.locator('.sz-dot b')).toHaveCount(4, { timeout: 5000 });
  expect((await page.locator('.sz-dot b').allTextContents()).sort()).toEqual(['A', 'A', 'B', 'B']);
  // the next visit goes straight to the arena; the button brings the wizard back
  await page.reload();
  await expect(page.locator('.sz-arena')).toBeVisible();
  await page.locator('.sz-mode').click();
  await expect(page.locator('.wiz')).toBeVisible();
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
