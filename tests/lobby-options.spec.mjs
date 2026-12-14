import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* Difficulty and settings in the lobby: the host picks them before a Nearby or Online match,
   and they are sent along so both devices play the same game. */

/** Nearby needs WebRTC: Playwright's WebKit on Windows has none, the lobby then only says it isn't supported. */
async function needsWebRTC(page) {
  await page.goto('./');
  test.skip(!(await page.evaluate(() => App.net.supported())), "this browser build has no WebRTC (Playwright's WebKit on Windows)");
}

test('the Nearby lobby offers the difficulty and sends the choice along', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await needsWebRTC(page);
  await page.goto('./#/nearby/sudoku');
  const opts = page.locator('.lb-opts');
  await expect(opts).toBeVisible();
  await expect(opts.locator('.opt-pills button')).toHaveCount(4);
  await opts.locator('.opt-pills button').nth(2).click(); // Hard
  await expect(opts.locator('.opt-pills button').nth(2)).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => App.shell.hostOptions(App.byId.sudoku))).toMatchObject({ level: 'hard' });
  // the choice is also the preference when playing alone
  await page.goto('./#/sudoku');
  await expect(page.locator('.stage .choice[data-label] .choice-btn').first()).toContainText(/Hard|Moeilijk/);
  expect(errors).toEqual([]);
});

test('the computer opponent is not offered as a lobby setting', async ({ page }) => {
  await skipIntros(page);
  await needsWebRTC(page);
  await page.goto('./#/nearby/darts');
  await expect(page.locator('.lb-opts')).toBeVisible();
  const keys = await page.evaluate(() => App.shell.probeOptions(App.byId.darts).map((o) => o.key));
  expect(keys).not.toContain('ai');
  expect(keys).not.toContain('play');
});

test('Tower Stack and Sky Hopper have a difficulty, but not in the daily challenge', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  for (const id of ['tower-stack', 'sky-hopper']) {
    await page.goto('./#/' + id);
    // Tower Stack also offers its Power blocks variant next to the difficulty
    await expect(page.locator('.stage .choice')).toHaveCount(id === 'tower-stack' ? 2 : 1);
    // the daily challenge picks a few games per day, so mount it directly instead of via #/daily/<id>
    await page.evaluate((id) => { const g = App.byId[id]; App.shell.mount(g, document.getElementById('app'), { mode: 'daily', date: App.today(), seed: App.dailySeed(g.id), options: App.progress.dailyOptions(g) }); }, id);
    await expect(page.locator('.stage canvas')).toBeVisible();
    await expect(page.locator('.stage .choice')).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});
