import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Marble Chain: the chain rolls into the hole when nobody shoots (a lost level), and shooting into a short chain of two
   colours pops groups until the wave is cleared. The page clock is faked, so minutes of play take a moment. */

async function mount(page, session, tune = {}) {
  await page.clock.install();
  await skipIntros(page);
  await page.goto('./#/');
  await expect(page.locator('#app .topbar')).toBeVisible();
  await loadGames(page, ['marble-chain']);
  await page.evaluate(({ session, tune }) => {
    const g = App.byId['marble-chain'];
    for (const [k, v] of Object.entries(tune)) App.tune.set(g, App.tune.item(g, k), 'sandbox', v);
    window.__fin = null;
    App.shell.mount(App.byId['marble-chain'], document.getElementById('app'), Object.assign({}, session, { onFinish: (o) => { window.__fin = o; } }));
  }, { session, tune });
  await expect(page.locator('.mc-wrap canvas')).toBeVisible();
}

const left = async (page) => +((await page.locator('.mc-wrap canvas').getAttribute('aria-label')).match(/(\d+) marbles left/) || [])[1];

test('a level is lost when the chain reaches the hole', async ({ page }) => {
  const errors = watchErrors(page);
  await mount(page, { mode: 'level', level: 1, seed: 5, options: { stage: 1 } });
  expect(await left(page)).toBe(29);
  for (let i = 0; i < 40 && !(await page.evaluate(() => window.__fin)); i++) await page.clock.runFor(10000);
  const fin = await page.evaluate(() => window.__fin);
  expect(fin).toBeTruthy();
  expect(fin.win).toBe(false);
  expect(fin.data.closest).toBe(1);
  expect(fin.data.shots).toBe(0);
  expect(errors).toEqual([]);
});

test('shooting pops groups of three and clears a wave', async ({ page }) => {
  const errors = watchErrors(page);
  await mount(page, { mode: 'solo', sandbox: true, seed: 3 }, { colors: 2, count: 10, speed: 0.4 });
  await expect.poll(() => page.evaluate(() => App.shell.current().ctx.tune('colors'))).toBe(2);
  await page.clock.runFor(4000); // the chain rolls in
  const box = await page.locator('.mc-wrap canvas').boundingBox();
  const wave = page.locator('.g-bar .stat[data-key=w] b').getByText(/^2$/);
  let cleared = false;
  for (let i = 0; i < 120 && !cleared; i++) {
    const a = i * 0.37;
    await page.mouse.click(box.x + box.width * (0.5 + 0.45 * Math.cos(a)), box.y + box.height * (300 / 560 + 0.45 * Math.sin(a)));
    await page.clock.runFor(700);
    cleared = (await wave.count()) > 0;
  }
  expect(cleared).toBe(true);
  expect(+(await page.locator('.g-bar .stat[data-key=s] b').textContent()).replace(/[^\d]/g, '')).toBeGreaterThan(300);
  expect(await page.evaluate(() => window.__fin)).toBe(null);
  expect(errors).toEqual([]);
});
