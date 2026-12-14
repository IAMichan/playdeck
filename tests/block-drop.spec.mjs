import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Block Drop: a fair bag from the seed, rotation with wall kicks, scoring, the same pieces in the daily challenge for
   everyone, levels that never run out, and a round that plays to the end screen. */
const BD = () => document.querySelector('.bd-wrap').bd;

async function open(page, hash = '#/block-drop') {
  await skipIntros(page);
  await page.goto('./' + hash);
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await expect(page.locator('.bd-wrap canvas')).toBeVisible();
}

test('Block Drop: every bag of seven holds each piece once, and the order comes from the seed', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(`(() => {
    const L = (${BD})().lib;
    const seq = (seed, n) => L.sequence(App.makeRng(seed), n);
    const a = seq(12345, 700), bad = [];
    for (let i = 0; i < a.length; i += 7) { const s = a.slice(i, i + 7).sort().join(''); if (s !== '1234567') bad.push(i + ': ' + s); }
    const counts = [0, 0, 0, 0, 0, 0, 0, 0];
    a.forEach((v) => counts[v]++);
    // the longest wait for any piece is at most 12 others in between (the end of one bag and the start of the next)
    let gap = 0;
    for (let t = 1; t <= 7; t++) { let last = -1; a.forEach((v, i) => { if (v === t) { if (last >= 0) gap = Math.max(gap, i - last - 1); last = i; } }); }
    return { bad, counts: counts.slice(1), gap, same: seq(99, 35).join() === seq(99, 35).join(), differ: seq(1, 35).join() !== seq(2, 35).join() };
  })()`);
  expect(r.bad).toEqual([]);
  expect(r.counts).toEqual([100, 100, 100, 100, 100, 100, 100]);
  expect(r.gap).toBeLessThanOrEqual(12);
  expect(r.same).toBe(true);
  expect(r.differ).toBe(true);
  expect(errors).toEqual([]);
});

test('Block Drop: collisions, rotations and wall kicks', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(`(() => {
    const L = (${BD})().lib, B = L.emptyBoard(), bottom = L.TOT - 1;
    const out = {};
    // walls, the floor and other blocks stop a piece
    out.fitsEmpty = L.fits(B, 6, 0, 3, 1);
    out.leftWall = L.fits(B, 6, 0, -1, 1);
    out.rightWall = L.fits(B, 1, 0, 7, 1);
    out.floor = L.fits(B, 4, 0, 4, bottom);
    const B2 = L.emptyBoard(); B2[bottom][4] = 3;
    out.onBlock = L.fits(B2, 4, 0, 4, bottom - 2);
    out.intoBlock = L.fits(B2, 4, 0, 3, bottom - 1);
    // four turns right bring every piece back where it started, the square never turns
    out.cycle = [1, 2, 3, 5, 6, 7].every((t) => L.cells(t, 4).join() === L.cells(t, 0).join());
    out.turnT = L.rotate(B, { type: 6, rot: 0, x: 3, y: 5 }, 1);
    out.turnO = L.rotate(B, { type: 4, rot: 0, x: 4, y: 5 }, 1);
    // an upright I against the left wall needs a kick to lie down
    out.kickI = L.rotate(B, { type: 1, rot: 1, x: -2, y: 5 }, 1);
    // a T on the floor kicks up when it turns
    out.kickFloor = L.rotate(B, { type: 6, rot: 0, x: 3, y: bottom - 1 }, 1);
    // boxed in: no turn at all
    const B3 = L.emptyBoard();
    for (let r = 0; r < L.TOT; r++) for (let c = 0; c < L.COLS; c++) B3[r][c] = 8;
    [[4, 10], [3, 11], [4, 11], [5, 11]].forEach(([c, r]) => (B3[r][c] = 0));
    out.boxed = L.rotate(B3, { type: 6, rot: 0, x: 3, y: 10 }, 1);
    // a T-spin slot: three corners taken
    const B4 = L.emptyBoard(); B4[bottom][0] = B4[bottom][2] = B4[bottom - 2][0] = 8;
    out.corners = L.corners(B4, 0, bottom - 2);
    out.dropY = L.dropY(B2, { type: 4, rot: 0, x: 4, y: 1 });
    return out;
  })()`);
  expect(r.fitsEmpty).toBe(true);
  expect(r.leftWall).toBe(false);
  expect(r.rightWall).toBe(false);
  expect(r.floor).toBe(false);
  expect(r.onBlock).toBe(true);
  expect(r.intoBlock).toBe(false);
  expect(r.cycle).toBe(true);
  expect(r.turnT).toEqual({ rot: 1, x: 3, y: 5, kick: 0 });
  expect(r.turnO).toBeNull();
  expect(r.kickI).toEqual({ rot: 2, x: 0, y: 5, kick: 2 });
  expect(r.kickFloor.kick).toBeGreaterThan(0);
  expect(r.kickFloor.y).toBeLessThan(20);
  expect(r.boxed).toBeNull();
  expect(r.corners).toBe(3);
  expect(r.dropY).toBe(19); // lands on the block in the bottom row
  expect(errors).toEqual([]);
});

test('Block Drop: points for rows, T-spins, combos and back-to-back', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const pts = await page.evaluate(`(() => {
    const P = (${BD})().lib.points;
    return {
      rows: [1, 2, 3, 4].map((n) => P(n, false, 1, false, 0).pts),
      level3: P(2, false, 3, false, 0).pts,
      b2b: P(4, false, 1, true, 0).pts,
      tspin: [P(0, true, 1, false, -1).pts, P(1, true, 1, false, 0).pts, P(2, true, 2, true, 0).pts],
      combo: P(1, false, 2, false, 3).pts,
      hard: [P(4, false, 1, false, 0).hard, P(3, false, 1, false, 0).hard, P(1, true, 1, false, 0).hard],
      gravity: [1, 5, 10, 20, 40].map((l) => (${BD})().lib.gravity(l)),
    };
  })()`);
  expect(pts.rows).toEqual([100, 300, 500, 800]);
  expect(pts.level3).toBe(900);
  expect(pts.b2b).toBe(1200);
  expect(pts.tspin).toEqual([400, 800, 3600]);
  expect(pts.combo).toBe(200 + 50 * 3 * 2);
  expect(pts.hard).toEqual([true, false, true]);
  expect(pts.gravity[0]).toBe(1);
  expect(pts.gravity[1]).toBeLessThan(pts.gravity[0]);
  expect(pts.gravity[3]).toBe(pts.gravity[4]); // the curve stops at level 20

  // in a real round: two Downpours in a row, the second one back-to-back with a combo
  await page.evaluate(`(${BD})().start()`);
  const quad = () => page.evaluate(`(() => {
    const bd = (${BD})(), B = bd.board, L = bd.lib;
    for (let r = L.TOT - 4; r < L.TOT; r++) for (let c = 0; c < 9; c++) B[r][c] = 8;
    Object.assign(bd.cur, { type: 1, rot: 1, x: 7, y: 2 });
    bd.hard();
    return { score: bd.score, lines: bd.lines, b2b: bd.b2b };
  })()`);
  const first = await quad();
  expect(first).toEqual({ score: 800 + 2 * 16, lines: 4, b2b: true });
  await expect.poll(() => page.evaluate(`!!(${BD})().cur`)).toBe(true); // the rows are gone and the next block is there
  const second = await quad();
  expect(second.score).toBe(first.score + 1200 + 50 + 2 * 16);
  expect(second.lines).toBe(8);
  await expect.poll(() => page.evaluate(`(${BD})().board.flat().filter(Boolean).length`)).toBe(0);
  expect(errors).toEqual([]);
});

test('Block Drop: the daily challenge gives everyone the same blocks', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const daily = () => page.evaluate(`(() => {
    const S = App.shell, g = App.byId['block-drop'], root = S.current().root;
    S.unmount();
    S.mount(g, root, { mode: 'daily', date: '2026-12-13', seed: App.dailySeed('block-drop', '2026-12-13'), options: {} });
    const bd = (${BD})();
    return { mode: bd.mode, queue: bd.queue.slice(0, 7).join('') };
  })()`);
  const a = await daily();
  const b = await daily();
  expect(a.mode).toBe('blitz');
  expect(a.queue).toBe(b.queue);
  expect(a.queue.split('').sort().join('')).toBe('1234567');
  // a level is fixed too
  // wait until the level itself is mounted: hash navigation keeps the previous screen for a moment
  const levelQueue = async () => {
    await page.waitForFunction(() => { const w = document.querySelector('.bd-wrap'); return !!(w && w.bd && document.querySelector('.stage .mode-banner.level')); });
    return page.evaluate(`(${BD})().queue.slice(0, 14).join('')`);
  };
  await page.goto('./#/block-drop/level/1');
  const l1 = await levelQueue();
  await page.goto('./#/');
  await expect(page.locator('.bd-wrap')).toHaveCount(0);
  await page.goto('./#/block-drop/level/1');
  expect(await levelQueue()).toBe(l1);
  expect(errors).toEqual([]);
});

test('Block Drop: 40 levels in four worlds, then endless levels with a goal and stars', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['block-drop']);
  const r = await page.evaluate(() => {
    const g = App.byId['block-drop'], bad = [], kinds = new Set();
    for (let n = 1; n <= g.levels.count + 120; n++) {
      const a = App.levels.cfg(g, n), b = App.levels.cfg(g, n);
      if (JSON.stringify(a.options) !== JSON.stringify(b.options) || String(a.goal) !== String(b.goal)) bad.push(n + ': not the same twice');
      if (!a.goal || /—|undefined|NaN/.test(String(a.goal))) bad.push(n + ': bad goal ' + a.goal);
      if (!a.stars) bad.push(n + ': no stars');
      if (/NaN|null/.test(JSON.stringify(a.options))) bad.push(n + ': bad options');
      const o = a.options;
      if (o.sp < 1 || o.sp > 10) bad.push(n + ': speed ' + o.sp);
      if (o.mode === 'survive' && o.rise < 4.5) bad.push(n + ': rubble rises too fast');
      kinds.add(o.mode);
    }
    return { count: g.levels.count, worlds: g.levels.worlds.length, endless: App.levels.endless(g), bad, kinds: [...kinds].sort() };
  });
  expect(r.count).toBe(40);
  expect(r.worlds).toBe(4);
  expect(r.endless).toBe(true);
  expect(r.bad).toEqual([]);
  expect(r.kinds).toEqual(['blitz', 'dig', 'lines', 'sprint', 'survive']);
  // a dig level starts with rubble in the well
  await page.evaluate(() => { const done = {}; for (let i = 1; i < 40; i++) done[i] = 1; App.profile.set('lv:block-drop', done); });
  await page.goto('./#/block-drop/level/4');
  await expect(page.locator('.bd-wrap canvas')).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  expect(await page.evaluate(`(${BD})().digLeft`)).toBeGreaterThanOrEqual(3);
  expect(errors).toEqual([]);
});

test('Block Drop: move, turn, hold and drop with the keyboard until the well is full', async ({ page }) => {
  test.setTimeout(60000);
  const errors = watchErrors(page);
  await open(page);
  expect(await page.evaluate(`(${BD})().state`)).toBe('ready');
  await page.keyboard.press('ArrowDown'); // any game key starts the round
  await expect.poll(() => page.evaluate(`(${BD})().state`)).toBe('play');
  const pos = () => page.evaluate(`(() => { const c = (${BD})().cur; return c && { x: c.x, rot: c.rot, type: c.type }; })()`);
  const p0 = await pos();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => (await pos()).x).toBe(p0.x - 1);
  await page.keyboard.press('ArrowUp');
  if (p0.type !== 4) await expect.poll(async () => (await pos()).rot).toBe(1);
  await page.keyboard.press('c');
  await expect.poll(() => page.evaluate(`(${BD})().holding`)).toBe(p0.type);
  // keep slamming blocks down the middle: the stack reaches the cloud and the end screen shows
  for (let i = 0; i < 80; i++) {
    if (await page.locator('.modal').isVisible()) break;
    await page.keyboard.press('Space');
    await page.waitForTimeout(40);
  }
  await expect(page.locator('.modal')).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate(`(${BD})().state`)).toBe('over');
  expect(await page.evaluate(`(${BD})().score`)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('Block Drop: touch: tap turns, drag slides, a flick drops, swipe up holds; and Zen never fills up', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.evaluate(`(${BD})().start()`);
  const box = await page.locator('.bd-wrap canvas').boundingBox();
  const cell = box.width / 356 * 26;
  const st = () => page.evaluate(`(() => { const bd = (${BD})(), c = bd.cur; return { x: c && c.x, rot: c && c.rot, y: c && c.y, type: c && c.type, hold: bd.holding }; })()`);
  // drag right by two cells
  const s0 = await st();
  const mx = box.x + box.width * 0.35, my = box.y + box.height * 0.5;
  await page.mouse.move(mx, my);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(mx + (cell * 2 * i) / 6, my);
  await page.mouse.up();
  expect((await st()).x).toBe(s0.x + 2);
  // a tap on the right half turns right (the square has nothing to turn)
  if (s0.type !== 4) {
    await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.6);
    await expect.poll(async () => (await st()).rot).toBe(1);
  }
  // swipe up: hold
  await page.mouse.move(mx, my);
  await page.mouse.down();
  for (let i = 1; i <= 5; i++) await page.mouse.move(mx, my - cell * 0.5 * i);
  await page.mouse.up();
  await expect.poll(async () => (await st()).hold).toBe(s0.type);
  // a quick flick down: hard drop, the next block appears
  const before = await page.evaluate(`(${BD})().score`);
  await page.mouse.move(mx, box.y + box.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(mx, box.y + box.height * 0.3);
  await page.mouse.move(mx, box.y + box.height * 0.5);
  await page.mouse.up();
  await expect.poll(() => page.evaluate(`(${BD})().score`)).toBeGreaterThan(before);

  // Zen: no end; the cloud clears the top
  await page.evaluate(() => App.shell.zen.set(App.byId['block-drop'], true));
  await expect(page.locator('.stage .zen-banner')).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await page.evaluate(`(${BD})().start()`);
  for (let i = 0; i < 40; i++) await page.evaluate(`(() => { const bd = (${BD})(); if (bd.cur) bd.hard(); })()`);
  expect(await page.evaluate(`(${BD})().state`)).toBe('play');
  await expect(page.locator('.modal')).toHaveCount(0);
  expect(errors).toEqual([]);
});
