import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Paint Roll: generated mazes have no trap stops and can be painted in full, the ball rolls until a wall and paints what
   it crosses (keys and a real swipe), Undo takes a roll and its paint back, and a round is won with the arrow keys. */

async function open(page) {
  await skipIntros(page);
  await page.goto('./#/');
  await expect(page.locator('#app .topbar')).toBeVisible();
  await loadGames(page, ['paint-roll']);
}
async function mount(page, session) {
  await page.evaluate((session) => {
    window.__fin = null;
    App.shell.mount(App.byId['paint-roll'], document.getElementById('app'), Object.assign({ duel: { name: 'Rival', avatar: 'R', win: true, score: 1 } }, session, { onFinish: (o) => { window.__fin = o; } }));
  }, session);
  await expect(page.locator('.pr-board')).toBeVisible();
}
/** The maze as shown: floor, painted squares and where the ball is. */
const mazeOf = (page) => page.evaluate(() => {
  const cells = [...document.querySelectorAll('.pr-c')], ball = document.querySelector('.pr-ball');
  const W = +getComputedStyle(document.querySelector('.pr-board')).getPropertyValue('--w');
  return { W, f: cells.map((c) => (c.classList.contains('f') ? 1 : 0)), painted: cells.map((c) => (c.classList.contains('p') ? 1 : 0)), pos: +ball.style.getPropertyValue('--y') * W + +ball.style.getPropertyValue('--x') };
});

test('Paint Roll: mazes have no traps and the greedy route paints every square', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(() => {
    const { makeMaze, stopGraph, toNew, roll } = App.paintRoll, out = [];
    for (const [W, H, d] of [[6, 6, 0.6], [9, 10, 1], [12, 14, 1.25], [14, 16, 2.5], [5, 5, 0.4]]) {
      for (let s = 1; s <= 8; s++) {
        const m = makeMaze(App.makeRng(s), W, H, d), g = stopGraph(m.f, m.W, m.start);
        const painted = m.f.map(() => 0);
        painted[m.start] = 1;
        let p = m.start, rolls = 0;
        for (let dirs = toNew(m.f, m.W, p, painted); dirs && rolls < 1000; dirs = toNew(m.f, m.W, p, painted)) {
          for (const dd of dirs) { const rr = roll(m.f, m.W, p, dd); rr.path.forEach((x) => { painted[x] = 1; }); p = rr.end; rolls++; }
        }
        out.push({ traps: g.all.length > g.home.size, all: m.f.every((x, i) => !x || painted[i]), floor: m.floor, ring: m.f.every((x, i) => !x || ((i / m.W) | 0) > 0 && i % m.W > 0 && ((i / m.W) | 0) < m.H - 1 && i % m.W < m.W - 1) });
      }
    }
    return out;
  });
  for (const x of r) { expect(x.traps).toBe(false); expect(x.all).toBe(true); expect(x.ring).toBe(true); expect(x.floor).toBeGreaterThan(1); }
  expect(errors).toEqual([]);
});

test('Paint Roll: rolls paint until a wall, Undo takes paint back, a swipe rolls, and painting everything wins', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await mount(page, { mode: 'duel', seed: 1717, options: { lvl: 'normal' } });
  let m = await mazeOf(page);
  const painted0 = m.painted.filter(Boolean).length;
  // a real swipe in some direction the ball can go
  const box = await page.locator('.pr-board').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  for (const [dx, dy] of [[80, 0], [-80, 0], [0, 80], [0, -80]]) {
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + dx, cy + dy, { steps: 4 }); await page.mouse.up();
    if (await page.evaluate(() => App.view.canUndo())) break;
  }
  await expect(page.locator('.stat').first()).toContainText('1');
  await page.waitForTimeout(800);
  m = await mazeOf(page);
  expect(m.painted.filter(Boolean).length).toBeGreaterThan(painted0);
  await page.evaluate(() => App.view.undo());
  await page.waitForTimeout(300);
  expect((await mazeOf(page)).painted.filter(Boolean).length).toBe(painted0);
  // now paint it all with the arrow keys, steering with the game's own route finder
  const KEYS = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
  for (let k = 0; k < 300 && !(await page.evaluate(() => window.__fin)); k++) {
    m = await mazeOf(page);
    const dirs = await page.evaluate((m) => App.paintRoll.toNew(m.f, m.W, m.pos, m.painted), m);
    if (!dirs) break;
    await page.keyboard.press(KEYS[dirs[0]]);
    await page.waitForFunction((p) => { const b = document.querySelector('.pr-ball'); return !b || +b.style.getPropertyValue('--y') * +getComputedStyle(document.querySelector('.pr-board')).getPropertyValue('--w') + +b.style.getPropertyValue('--x') !== p || window.__fin; }, m.pos, { timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(450);
  }
  await expect.poll(() => page.evaluate(() => window.__fin && window.__fin.win), { timeout: 20000 }).toBe(true);
  const fin = await page.evaluate(() => window.__fin);
  expect(fin.hints).toBe(0);
  expect(fin.data.floor).toBeGreaterThan(5);
  expect(errors).toEqual([]);
});

test('paint-roll: endless levels are fixed, with a goal and stars, deep down too', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const info = await page.evaluate((id) => {
    const g = App.byId[id], c = g.levels.count, bad = [];
    for (const k of [1, 2, 3, 4, 5, 9, 10, 27, 100, 999]) {
      const a = App.levels.cfg(g, c + k), b = App.levels.cfg(g, c + k);
      if (JSON.stringify(a.options) !== JSON.stringify(b.options) || a.goal !== b.goal) bad.push(k + ': not the same twice');
      if (!a.goal || /—|undefined|NaN/.test(a.goal)) bad.push(k + ': bad goal ' + a.goal);
      if (!a.stars) bad.push(k + ': no stars');
      if (/NaN|null/.test(JSON.stringify(a.options))) bad.push(k + ': bad options ' + JSON.stringify(a.options));
    }
    return { endless: App.levels.endless(g), max: App.levels.max(g), bad };
  }, 'paint-roll');
  expect(info.endless).toBe(true);
  expect(info.max).toBe(Infinity);
  expect(info.bad).toEqual([]);
  expect(errors).toEqual([]);
});
