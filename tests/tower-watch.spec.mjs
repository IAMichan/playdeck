import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Tower Watch: every map has one clean path from the start to the gate, the simulation is deterministic (same seed and
   same builds give the same round), the towers target, slow and splash as the help says, a scripted level runs to the
   end screen, and the map, the menu and the keyboard work in the real game. */
const TW = () => document.querySelector('.tw-wrap').tw;

async function open(page) {
  await skipIntros(page);
  await page.goto('./#/');
  await loadGames(page, ['tower-watch']);
}

test('Tower Watch maps: one path from start to gate, mirrored too, for every level', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(() => {
    const g = App.byId['tower-watch'], { MAPS, mirror, parseMap, towerLevel, COLS, ROWS } = g._tw, bad = [];
    const checkMap = (rows, tag) => {
      const m = parseMap(rows);
      if (m.errors.length) { bad.push(`${tag}: ${m.errors.join(' ')}`); return; }
      // the path starts at S, ends at G, and every step goes to a neighbouring square
      const [sx, sy] = m.path[0], [gx, gy] = m.path[m.path.length - 1];
      if (rows[sy][sx] !== 'S' || rows[gy][gx] !== 'G') bad.push(`${tag}: path ends`);
      for (let i = 1; i < m.path.length; i++) if (Math.abs(m.path[i][0] - m.path[i - 1][0]) + Math.abs(m.path[i][1] - m.path[i - 1][1]) !== 1) bad.push(`${tag}: jump at ${i}`);
      if (m.path.length < 18) bad.push(`${tag}: short path ${m.path.length}`);
      let grass = 0;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (rows[y][x] === '.') grass++;
      if (grass < 30) bad.push(`${tag}: little room to build`);
    };
    MAPS.forEach((rows, i) => { checkMap(rows, `map ${i}`); checkMap(mirror(rows), `mirrored map ${i}`); });
    const seen = new Set();
    for (let n = 1; n <= 30; n++) {
      const o = towerLevel(n).options;
      if (!MAPS[o.map]) bad.push(`level ${n}: no map`);
      seen.add(`${o.map}:${o.mir}`);
      if (!(o.waves >= 5 && o.coins > 0 && o.hp > 0)) bad.push(`level ${n}: options ${JSON.stringify(o)}`);
    }
    for (const k of [1, 2, 15, 16, 31, 100]) { const o = towerLevel(30 + k, k).options; if (!MAPS[o.map] || !(o.waves >= 20)) bad.push(`endless ${k}`); }
    // broken maps are refused, in words
    const fork = MAPS[0].slice(); fork[4] = '..#....#..';
    const loose = MAPS[0].slice(); loose[0] = '..S.....#.';
    const noGate = MAPS[0].map((r) => r.replace('G', '#'));
    const refused = [fork, loose, noGate, ['x'], null].map((rows) => parseMap(rows).errors.length > 0);
    return { bad, layouts: seen.size, refused };
  });
  expect(r.bad).toEqual([]);
  expect(r.layouts).toBe(30); // 30 levels, 30 different layouts
  expect(r.refused).toEqual([true, true, true, true, true]);
  expect(errors).toEqual([]);
});

test('Tower Watch simulation: same seed and same builds give the same round', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const { MAPS, makeSim } = App.byId['tower-watch']._tw;
    const play = (seed, builds) => {
      const s = makeSim({ rows: MAPS[2], waves: 8, coins: 400, lives: 20, hp: 1, world: 1, seed });
      for (const [x, y, type] of builds) s.build(x, y, type);
      s.next();
      let i = 0;
      while (!s.over && i < 60 * 60 * 15) {
        s.step(); i++;
        if (i === 60 * 20) s.upgrade(builds[0][0], builds[0][1]);
        if (i === 60 * 30 && s.canNext()) s.next(); // an early call
      }
      return JSON.stringify(s.summary());
    };
    const builds = [[2, 4, 'pebble'], [3, 6, 'honey'], [5, 4, 'frost'], [5, 8, 'pebble']];
    return { a: play(42, builds), b: play(42, builds), c: play(42, builds.slice(0, 2)), d: play(43, builds) };
  });
  expect(r.a).toBe(r.b);
  expect(r.a).not.toBe(r.c);
  expect(JSON.parse(r.a).over).toBe(true);
});

test('Tower Watch towers: first in line, frost slows walkers, honey splashes, flyers and shells', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const { MAPS, makeSim } = App.byId['tower-watch']._tw;
    const mk = () => makeSim({ rows: MAPS[0], waves: 1, coins: 1000, lives: 20, hp: 1, world: 0, seed: 1 });
    const out = {};
    // map 0: the path runs down column 2 (rows 0–3), then right along row 3; (3, 2) sits in the bend
    { // a pebble thrower shoots at the critter furthest along the path
      const s = mk(); s.build(3, 2, 'pebble');
      const back = s.add('beetle', 2.2, 500), front = s.add('beetle', 3.4, 500);
      s.step();
      out.target = s.shots.length ? s.shots[0].to === front.id : 'no shot';
      out.ids = [back.id, front.id];
    }
    { // a frost bell slows a walking critter, but not a flyer
      const s = mk(); s.build(3, 2, 'frost');
      const walker = s.add('beetle', 3, 500), flyer = s.add('moth', 3, 500);
      const d0 = [walker.d, flyer.d];
      s.step();
      for (let i = 0; i < 30; i++) s.step();
      out.slowed = walker.slowT > 0 && walker.slowF > 0;
      out.flyerSlowed = flyer.slowT > 0;
      out.walked = [walker.d - d0[0], flyer.d - d0[1]];
    }
    { // a honey blob hurts every walker near where it lands
      const s = mk(); s.build(3, 2, 'honey');
      const a = s.add('beetle', 3.4, 500), b = s.add('beetle', 3.2, 500), far = s.add('beetle', 0.2, 500);
      for (let i = 0; i < 90 && !s.events.some((e) => e.k === 'splash'); i++) s.step();
      out.splash = [a.hp < 500, b.hp < 500, far.hp === 500];
    }
    { // honey can't reach a flyer, the lighthouse does double damage to it
      const s = mk(); s.build(3, 2, 'honey');
      const m = s.add('moth', 3.2, 500);
      for (let i = 0; i < 120; i++) s.step();
      out.honeyFlyer = m.hp;
      const s2 = mk(); s2.build(3, 2, 'light');
      const m2 = s2.add('moth', 3.2, 500), w2 = s2.add('beetle', 3.5, 500);
      s2.step();
      out.light = [500 - m2.hp, 500 - w2.hp];
    }
    { // a snail's shell takes 4 off every hit: a level-1 pebble does just 1
      const s = mk(); s.build(3, 2, 'pebble');
      const sn = s.add('snail', 3, 500);
      for (let i = 0; i < 40 && sn.hp === 500; i++) s.step();
      out.shell = 500 - sn.hp;
    }
    { // selling refunds 70%, upgrading costs coins and raises the level, a path square can't be built on
      const s = mk(); s.build(3, 2, 'pebble');
      const c0 = s.coins; s.upgrade(3, 2);
      out.upgrade = [s.towerAt(3, 2).lvl, c0 - s.coins];
      out.refund = s.sell(3, 2);
      out.onPath = s.build(2, 2, 'pebble');
    }
    return out;
  });
  expect(r.target).toBe(true);
  expect(r.slowed).toBe(true);
  expect(r.flyerSlowed).toBe(false);
  expect(r.walked[0]).toBeLessThan(r.walked[1]);
  expect(r.splash).toEqual([true, true, true]);
  expect(r.honeyFlyer).toBe(500);
  expect(r.light).toEqual([30, 0]); // the lighthouse picks the flyer first
  expect(r.shell).toBe(1);
  expect(r.upgrade).toEqual([1, 45]);
  expect(r.refund).toBe(Math.floor(95 * 0.7));
  expect(r.onPath).toBe(false);
});

test('Tower Watch: a scripted level runs to the end screen', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/tower-watch/level/1');
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await page.waitForFunction(`!!(${TW})()`);
  expect(await page.evaluate(`(${TW})().state`)).toBe('build');
  // level 1 (map 0): towers beside the path, then all waves at once
  const built = await page.evaluate(() => {
    const tw = document.querySelector('.tw-wrap').tw;
    return [tw.build(3, 2, 'pebble'), tw.build(1, 4, 'pebble'), tw.build(3, 2, 'pebble')];
  });
  expect(built).toEqual([true, true, false]); // the third square is taken
  await page.evaluate(() => document.querySelector('.tw-wrap').tw.next());
  expect(await page.evaluate(`(${TW})().state`)).toBe('play');
  // build more as coins come in, then fast-forward
  const sum = await page.evaluate(() => {
    const tw = document.querySelector('.tw-wrap').tw;
    const spots = [[3, 5, 'honey'], [6, 5, 'pebble'], [1, 7, 'frost'], [3, 8, 'pebble'], [6, 8, 'light'], [3, 11, 'pebble']];
    let out;
    for (let i = 0; i < 40 && !tw.sim.over; i++) {
      out = tw.ff(10);
      for (const [x, y, t] of spots) if (tw.sim.canBuild(x, y)) tw.build(x, y, t);
      for (const t of tw.sim.towers) tw.upgrade(t.x, t.y);
    }
    return out;
  });
  expect(sum.over).toBe(true);
  expect(sum.won).toBe(true);
  await expect(page.locator('.modal')).toContainText(/held the gate for 6 waves/, { timeout: 8000 });
  expect(errors).toEqual([]);
});

test('Tower Watch: tap to build from the menu, keyboard cursor, speed and pause', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/tower-watch');
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await page.waitForFunction(`!!(${TW})()`);
  const cv = page.locator('.tw-wrap canvas');
  const tapCell = async (x, y) => { await cv.scrollIntoViewIfNeeded(); const box = await cv.boundingBox(); await page.mouse.click(box.x + ((x + 0.5) / 10) * box.width, box.y + ((y + 0.5) / 13) * box.height); };
  // solo starts on the garden map (map 1): (5, 1) is grass; tap it and pick the pebble thrower
  const free = await page.evaluate(() => { const s = document.querySelector('.tw-wrap').tw.sim; for (let y = 0; y < 13; y++) for (let x = 0; x < 10; x++) if (s.canBuild(x, y)) return [x, y]; return null; });
  await tapCell(free[0], free[1]);
  await expect(page.locator('.tw-menu')).toBeVisible();
  await expect(page.locator('.tw-menu .tw-opt')).toHaveCount(4);
  await page.locator('.tw-menu .tw-opt').first().click();
  await expect(page.locator('.tw-menu')).toHaveCount(0);
  expect(await page.evaluate(`(${TW})().sim.towers.length`)).toBe(1);
  // tapping the tower opens upgrade and sell
  await tapCell(free[0], free[1]);
  await expect(page.locator('.tw-menu .tw-opt')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(page.locator('.tw-menu')).toHaveCount(0);

  // keyboard: the cursor moves with the arrows, Enter opens the menu, a number key builds
  await tapCell(0, 0); // square (0, 0) is the path: no menu
  const target = await page.evaluate(() => { const s = document.querySelector('.tw-wrap').tw.sim; for (let y = 12; y >= 0; y--) for (let x = 9; x >= 0; x--) if (s.canBuild(x, y)) return [x, y]; return null; });
  await page.keyboard.press('ArrowRight'); // shows the cursor
  const c0 = await page.evaluate(`(${TW})().cursor`);
  for (let i = c0.x; i < target[0]; i++) await page.keyboard.press('ArrowRight');
  for (let i = c0.x; i > target[0]; i--) await page.keyboard.press('ArrowLeft');
  for (let i = c0.y; i < target[1]; i++) await page.keyboard.press('ArrowDown');
  for (let i = c0.y; i > target[1]; i--) await page.keyboard.press('ArrowUp');
  expect(await page.evaluate(`(${TW})().cursor`)).toEqual({ x: target[0], y: target[1] });
  await page.keyboard.press('Enter');
  await expect(page.locator('.tw-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('1');
  expect(await page.evaluate((t) => !!document.querySelector('.tw-wrap').tw.sim.towerAt(t[0], t[1]), target)).toBe(true);

  // N starts the first wave, F doubles the speed, P pauses
  await page.keyboard.press('n');
  await expect.poll(() => page.evaluate(`(${TW})().sim.wave`)).toBe(1);
  await page.keyboard.press('f');
  expect(await page.evaluate(`(${TW})().fast`)).toBe(true);
  await page.keyboard.press('p');
  expect(await page.evaluate(`(${TW})().state`)).toBe('paused');
  const t0 = await page.evaluate(`(${TW})().sim.t`);
  await page.waitForTimeout(300);
  expect(await page.evaluate(`(${TW})().sim.t`)).toBe(t0);
  await page.locator('.tw-wrap .overlay').click();
  expect(await page.evaluate(`(${TW})().state`)).toBe('play');
  await expect.poll(() => page.evaluate(`(${TW})().sim.t`)).toBeGreaterThan(t0);
  expect(errors).toEqual([]);
});

test('Tower Watch Make: a map of your own is checked, refused when broken, and opens in the editor', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(() => {
    const game = App.byId['tower-watch'], C = App.creator, s = game.create;
    const data = s.blank();
    const proved = C.check(game, { title: 'Test', data, proof: { hash: C.fingerprint(data), win: true } });
    const unproved = C.check(game, { title: 'Test', data, proof: null });
    const broken = JSON.parse(JSON.stringify(data)); broken.rows[4] = '..#....#..';
    const junk = [null, 7, {}, { v: 1 }, { v: 1, rows: 'x', waves: 10, coins: 200, theme: 0 }].map((j) => { try { return s.validate(j).length > 0; } catch (e) { return `throws: ${e.message}`; } });
    return {
      ok: proved.ok, items: proved.items.filter((i) => i.state !== 'ok').map((i) => `${i.id}: ${i.msg}`),
      beaten: unproved.items.find((i) => i.id === 'beaten').state,
      broken: s.validate(broken).length, junk, bytes: JSON.stringify(data).length,
      thumb: typeof s.thumb(data) === 'string' && typeof s.summary(data) === 'string',
    };
  });
  expect(r.items).toEqual([]);
  expect(r.ok).toBe(true);
  expect(r.beaten).toBe('todo');
  expect(r.broken).toBeGreaterThan(0);
  expect(r.junk).toEqual([true, true, true, true, true]);
  expect(r.bytes).toBeLessThan(16000);
  expect(r.thumb).toBe(true);

  await page.goto('./#/make/tower-watch');
  await expect(page).toHaveURL(/#\/edit\//);
  const id = page.url().split('#/edit/')[1];
  // paint a tree on a grass square with the Tree tool
  await page.locator('.mk-stage .seg button', { hasText: 'Tree' }).click();
  const box = await page.locator('.tw-ed canvas').boundingBox();
  await page.mouse.click(box.x + (9.5 / 10) * box.width, box.y + (0.5 / 13) * box.height);
  await expect.poll(() => page.evaluate((id) => App.creator.draft(id).data.rows[0][9], id)).toBe('T');
  expect(errors).toEqual([]);
});
