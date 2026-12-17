import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Slide Out: the generator and solver (every puzzle solvable in exactly its par, the same seed gives the same puzzle),
   a real drag that counts one move, Undo, and a round won by following the hints. */

async function open(page) {
  await skipIntros(page);
  await page.goto('./#/');
  await expect(page.locator('#app .topbar')).toBeVisible();
  await loadGames(page, ['slide-out']);
}
async function mount(page, session) {
  await page.evaluate((session) => {
    window.__fin = null;
    App.shell.mount(App.byId['slide-out'], document.getElementById('app'), Object.assign({ duel: { name: 'Rival', avatar: 'R', win: true, score: 1 } }, session, { onFinish: (o) => { window.__fin = o; } }));
  }, session);
  await expect(page.locator('.so-board')).toBeVisible();
}

test('Slide Out: puzzles are solvable in exactly their par, and the same seed gives the same puzzle', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(() => {
    const { makePuzzle, nextMove } = App.slideOut, out = [];
    for (const [nb, lo, hi] of [[8, 3, 7], [10, 8, 13], [12, 14, 20], [3, 1, 3]]) {
      for (let s = 1; s <= 4; s++) {
        const p = makePuzzle(App.makeRng(s * 31), nb, lo, hi), q = makePuzzle(App.makeRng(s * 31), nb, lo, hi);
        const P = p.P.slice();
        let steps = 0;
        for (let m = nextMove(p.B, P); m && steps < 80; m = nextMove(p.B, P)) { P[m.i] = m.to; steps++; }
        out.push({ opt: p.opt, steps, solved: P[0] === 4, same: JSON.stringify(p) === JSON.stringify(q), hi, overlap: (() => {
          const o = new Set();
          let bad = false;
          p.B.forEach((b, i) => { for (let k = 0; k < b.len; k++) { const c = b.h ? b.fix * 6 + p.P[i] + k : (p.P[i] + k) * 6 + b.fix; if (o.has(c)) bad = true; o.add(c); } });
          return bad;
        })() });
      }
    }
    return out;
  });
  for (const x of r) {
    expect(x.solved).toBe(true);
    expect(x.steps).toBe(x.opt);
    expect(x.opt).toBeGreaterThan(0);
    expect(x.opt).toBeLessThanOrEqual(x.hi);
    expect(x.same).toBe(true);
    expect(x.overlap).toBe(false);
  }
  expect(errors).toEqual([]);
});

test('Slide Out: a drag is one move, Undo puts the crate back, and the hints free the red crate', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await mount(page, { mode: 'duel', seed: 4242, options: { lvl: 'easy' } });
  const moves = page.locator('.stat').first();
  await expect(moves).toContainText('0');
  // drag crates along their length until one moves
  const n = await page.locator('.so-b').count();
  let moved = false;
  for (let i = 0; i < n && !moved; i++) {
    const el = page.locator('.so-b').nth(i);
    const hz = await el.evaluate((e) => e.classList.contains('hz'));
    for (const dir of [1, -1]) {
      const box = await el.boundingBox();
      const cs = (await page.locator('.so-in').boundingBox()).width / 6;
      const x = box.x + Math.min(box.width, cs) / 2, y = box.y + Math.min(box.height, cs) / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + (hz ? dir * cs * 1.1 : 0), y + (hz ? 0 : dir * cs * 1.1), { steps: 6 });
      await page.mouse.up();
      if (await page.evaluate(() => App.view.canUndo())) { moved = true; break; }
    }
  }
  expect(moved).toBe(true);
  await expect(moves).toContainText('1');
  const before = await page.locator('.so-b').evaluateAll((els) => els.map((e) => e.style.getPropertyValue('--x') + ',' + e.style.getPropertyValue('--y')).join(' '));
  await page.evaluate(() => App.view.undo());
  const after = await page.locator('.so-b').evaluateAll((els) => els.map((e) => e.style.getPropertyValue('--x') + ',' + e.style.getPropertyValue('--y')).join(' '));
  expect(after).not.toBe(before);
  expect(await page.evaluate(() => App.view.canUndo())).toBe(false);
  // now the hints: each one makes the next move of a shortest solution
  for (let k = 0; k < 40 && !(await page.evaluate(() => window.__fin)); k++) {
    await page.evaluate(() => App.view.hint());
    await page.waitForTimeout(30);
  }
  await expect.poll(() => page.evaluate(() => window.__fin && window.__fin.win), { timeout: 20000 }).toBe(true);
  const fin = await page.evaluate(() => window.__fin);
  expect(fin.score).toBe(fin.data.opt + 1); // the drag, then par moves of hints (the undo doesn't give the move back)
  expect(fin.hints).toBe(fin.data.opt);
  expect(errors).toEqual([]);
});

test('Slide Out: the keyboard picks up a crate and slides it', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await mount(page, { mode: 'duel', seed: 99, options: { lvl: 'normal' } });
  // try every crate: pick it up, slide it each way along its length
  const n = await page.locator('.so-b').count();
  let moved = false;
  for (let i = 0; i < n && !moved; i++) {
    const el = page.locator('.so-b').nth(i);
    const hz = await el.evaluate((e) => e.classList.contains('hz'));
    await el.focus();
    await page.keyboard.press('Enter');
    await expect(el).toHaveClass(/grab/);
    for (const key of hz ? ['ArrowRight', 'ArrowLeft'] : ['ArrowDown', 'ArrowUp']) {
      await page.keyboard.press(key);
      if (await page.evaluate(() => App.view.canUndo())) { moved = true; break; }
    }
    await page.keyboard.press('Enter');
    await expect(el).not.toHaveClass(/grab/);
  }
  expect(moved).toBe(true);
  await expect(page.locator('.stat').first()).toContainText('1');
  expect(errors).toEqual([]);
});

test('slide-out: endless levels are fixed, with a goal and stars, deep down too', async ({ page }) => {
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
  }, 'slide-out');
  expect(info.endless).toBe(true);
  expect(info.max).toBe(Infinity);
  expect(info.bad).toEqual([]);
  expect(errors).toEqual([]);
});
