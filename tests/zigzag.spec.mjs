import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Zigzag: the path always goes on from every tile, forks carry exactly one gem, a ball that turns at the corners
   reaches the flag of level 1, a ball that rolls off the edge falls, and the endless levels are fixed. */
const ZZ = () => document.querySelector('.zz-wrap').zz;

async function open(page, hash = '#/zigzag') {
  await skipIntros(page);
  await page.goto('./' + hash);
  await expect(page.locator('.zz-wrap canvas')).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
}
/** A player that turns at every corner and takes the gem side of every fork. */
const BOT = `(() => { const a = (${ZZ})();
  window.__zz = setInterval(() => {
    if (a.state !== 'roll') return;
    const [i, j] = a.pos, ti = Math.round(i), tj = Math.round(j);
    const frac = a.dir === 0 ? i - ti : j - tj;
    if (frac < -0.15) return;
    const ahead = a.dir === 0 ? a.has(ti + 1, tj) : a.has(ti, tj + 1), side = a.dir === 0 ? a.has(ti, tj + 1) : a.has(ti + 1, tj);
    if (!ahead && side) a.turn();
    else if (ahead && side) {
      // a fork: follow the side with a gem (walk each side a few tiles: straight on, turning where it bends)
      const walk = (d) => {
        let i = ti, j = tj;
        for (let s = 0; s < 6; s++) {
          if (!(d === 0 ? a.has(i + 1, j) : a.has(i, j + 1))) d = 1 - d;
          if (d === 0 && a.has(i + 1, j)) i++; else if (d === 1 && a.has(i, j + 1)) j++; else break;
          const t = a.tiles.get(i + ',' + j);
          if (t && t.gem && !t.got) return true;
        }
        return false;
      };
      if (walk(1 - a.dir)) a.turn();
    }
  }, 8); })()`;

test('Zigzag: every tile leads on, and every fork has one gem', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(`(() => {
    const a = (${ZZ})(); a.grow(2000);
    const bad = []; let forks = 0, gems = 0;
    for (const t of a.tiles.values()) {
      const s = t.i + t.j;
      if (s > 2 && !a.has(t.i - 1, t.j) && !a.has(t.i, t.j - 1)) bad.push('no way in to ' + t.i + ',' + t.j);
      if (s > 2 && s < 1990 && !a.has(t.i + 1, t.j) && !a.has(t.i, t.j + 1)) bad.push('a dead end at ' + t.i + ',' + t.j);
      if (Math.abs(t.i - t.j) > 3) bad.push('off the band at ' + t.i + ',' + t.j);
      if (a.has(t.i + 1, t.j) && a.has(t.i, t.j + 1) && s > 2) forks++;
      if (t.gem) gems++;
    }
    return { bad: bad.slice(0, 5), forks, gems, max: a.gemsMax };
  })()`);
  expect(r.bad).toEqual([]);
  expect(r.forks).toBeGreaterThan(50);
  expect(r.gems).toBe(r.forks);
  expect(r.max).toBe(r.gems);
  expect(errors).toEqual([]);
});

test('Zigzag: rolling straight off the start falls to the end screen', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.keyboard.press('Space'); // start
  await expect.poll(() => page.evaluate(`(${ZZ})().state`)).toBe('roll');
  await page.keyboard.press('ArrowLeft'); // up to the left from the platform: there is no path there
  await expect(page.locator('.modal')).toBeVisible({ timeout: 10000 });
  expect(await page.evaluate(`(${ZZ})().state`)).toBe('fall');
  expect(errors).toEqual([]);
});

test('Zigzag: turning at the corners reaches the flag of level 1, with gems', async ({ page }) => {
  test.setTimeout(60000);
  const errors = watchErrors(page);
  await open(page, '#/zigzag/level/1');
  await page.locator('.zz-wrap').click();
  await expect.poll(() => page.evaluate(`(${ZZ})().state`)).toBe('roll');
  await page.evaluate(BOT);
  await expect(page.locator('.modal')).toBeVisible({ timeout: 40000 });
  expect(await page.evaluate(`(${ZZ})().state`)).toBe('won');
  const r = await page.evaluate(`[(${ZZ})().dist, (${ZZ})().gems, (${ZZ})().gemsMax]`);
  expect(r[0]).toBeGreaterThanOrEqual(40);
  expect(r[1]).toBe(r[2]);
  expect(errors).toEqual([]);
});

test('Zigzag: endless levels are fixed, with a goal and stars', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['zigzag']);
  const bad = await page.evaluate(() => {
    const g = App.byId.zigzag, c = g.levels.count, out = [];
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
