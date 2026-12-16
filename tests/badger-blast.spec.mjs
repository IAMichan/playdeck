import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros } from './helpers.mjs';

/* Badger Blast: the garden generator (a free start, the burrow under a crate, critters far away) and a real round:
   walk, drop a bomb, let it go off and lose a life in its flames. */
const B = () => document.querySelector('.bb-wrap').bb;

test('Badger Blast generator: free start, burrow under a crate, critters far from the badger', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./#/');
  await page.waitForFunction(() => window.App && App.loadGame);
  await page.evaluate(() => App.loadGame('badger-blast'));
  const bad = await page.evaluate(() => {
    const { makeGarden, stagePlan } = App.byId['badger-blast']._bb, out = [];
    for (const diff of ['easy', 'normal', 'hard']) for (let stage = 1; stage <= 16; stage++) for (let seed = 1; seed <= 12; seed++) {
      const plan = stagePlan(stage, diff), g = makeGarden(seed * 977 + stage, plan, 0.55), at = (x, y) => g.grid[y * 13 + x];
      const tag = `${diff} ${stage} ${seed}`;
      if (at(1, 1) || at(2, 1) || at(1, 2)) out.push(tag + ': start not free');
      const exits = [...g.items].filter(([, v]) => v === 'exit');
      if (exits.length !== 1) out.push(tag + ': ' + exits.length + ' burrows');
      else { const [x, y] = exits[0][0].split(',').map(Number); if (at(x, y) !== 2) out.push(tag + ': burrow not under a crate'); }
      if (g.critters.length !== plan.beetles + plan.wasps) out.push(tag + ': ' + g.critters.length + ' critters');
      for (const c of g.critters) if (at(c.x, c.y) || Math.abs(c.x - 1) + Math.abs(c.y - 1) < 7) out.push(tag + ': critter too close or in a wall');
    }
    return out;
  });
  expect(bad).toEqual([]);
});

test('Badger Blast: walk, drop a bomb, the blast opens crates and costs a life', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/badger-blast');
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await page.waitForFunction(`!!(${B})()`);
  await page.locator('.bb-wrap .overlay').click();
  await expect.poll(() => page.evaluate(`(${B})().state`)).toBe('play');

  // walk down and back: arrows move the badger square by square (on a busy machine it can take a square or two more
  // before the key is let go; the wall at the top stops it on the way back)
  await page.keyboard.down('ArrowDown');
  await expect.poll(() => page.evaluate(`(${B})().pl.y`)).toBeGreaterThanOrEqual(2);
  await page.keyboard.up('ArrowDown');
  await page.keyboard.down('ArrowUp');
  await expect.poll(() => page.evaluate(`(${B})().pl.y`)).toBe(1);
  await page.keyboard.up('ArrowUp');

  // drop a bomb in the corner and stay on it
  const lives = await page.evaluate(`(${B})().lives`);
  await page.waitForFunction(`(${B})().pl.dir === null`);
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(`(${B})().bombs().length`)).toBe(1);
  await page.keyboard.press('Space'); // one bomb at a time at the start
  expect(await page.evaluate(`(${B})().bombs().length`)).toBe(1);
  // flames last half a second: watch every frame
  const reach = await (await page.waitForFunction(() => { const f = document.querySelector('.bb-wrap').bb.flames(); return f.size ? [...f.keys()] : null; }, null, { polling: 'raf', timeout: 5000 })).jsonValue();
  expect(reach).toContain('1,1');
  expect(reach).toContain('2,1');
  expect(reach).toContain('1,2');
  await expect.poll(() => page.evaluate(`(${B})().lives`)).toBe(lives - 1);
  await expect.poll(() => page.evaluate(`(${B})().state`), { timeout: 4000 }).toBe('play');
  expect(errors).toEqual([]);
});
