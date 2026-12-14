import { test, expect } from '@playwright/test';
import { loadGames, skipIntros, watchErrors } from './helpers.mjs';

/* Crowns (js/games/crowns.js): the generator always gives a valid puzzle with exactly one solution, quickly, for every
   size; the explained hints never make a wrong deduction; and a round can be played through the UI (tap, drag, keys,
   undo, hint) to the end screen. Also the editor in Make and the tutorial. */

test('the generator gives valid, unique puzzles for every size and many seeds, within the time budget', async ({ page }) => {
  test.slow();
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['crowns']);
  const r = await page.evaluate(() => {
    const C = App.byId.crowns._cr, out = { bad: [], fallback: 0, sizes: {} };
    for (const n of [5, 6, 7, 8, 9, 10]) {
      const times = [];
      for (let seed = 1; seed <= 20; seed++) {
        const t0 = performance.now(), p = C.generate(n, seed * 104729 + n);
        times.push(performance.now() - t0);
        if (p.fb) out.fallback++;
        const { reg, sol } = p, err = (why) => out.bad.push([n, seed, why]);
        if (reg.length !== n * n || sol.length !== n) { err('shape'); continue; }
        for (let k = 0; k < n; k++) if (!C.connected(n, reg, k)) err(`region ${k} not one piece`);
        if (new Set(sol).size !== n) err('two crowns in a column');
        if (new Set(sol.map((c, r) => reg[r * n + c])).size !== n) err('two crowns in a region');
        for (let r = 1; r < n; r++) if (Math.abs(sol[r] - sol[r - 1]) < 2) err('crowns touch');
        if (C.count(n, reg, 2) !== 1) err('not unique');
        if (JSON.stringify(C.generate(n, seed * 104729 + n)) !== JSON.stringify(p)) err('not the same for the same seed');
      }
      times.sort((a, b) => a - b);
      out.sizes[n] = { median: Math.round(times[10]), max: Math.round(times[19]) };
    }
    return out;
  });
  console.log('crowns generator', JSON.stringify(r.sizes));
  expect(r.bad).toEqual([]);
  expect(r.fallback).toBe(0);
  for (const n of [5, 6, 7, 8, 9, 10]) {
    expect(r.sizes[n].median, `${n}×${n} median`).toBeLessThan(300);
    expect(r.sizes[n].max, `${n}×${n} slowest`).toBeLessThan(2500);
  }
});

test('every hint step on 5×5 to 10×10 puzzles is right, and the hints solve almost every puzzle', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['crowns']);
  const r = await page.evaluate(() => {
    const C = App.byId.crowns._cr, out = { steps: 0, stuck: 0, wrong: [], names: {} };
    for (const n of [5, 6, 7, 8, 9, 10]) for (let seed = 1; seed <= 12; seed++) {
      const { reg, sol } = C.generate(n, seed * 7919 + n), crowns = new Set(sol.map((c, r) => r * n + c));
      const g = Array(n * n).fill(0);
      for (;;) {
        if (g.filter((v) => v === 2).length === n) break;
        const s = C.step(n, reg, g);
        if (!s) { out.stuck++; break; }
        out.steps++;
        out.names[s.name] = (out.names[s.name] || 0) + 1;
        if (!s.text || !s.nudge || !s.zone.length || !s.goal.length) { out.wrong.push([n, seed, s.name, 'shape']); break; }
        if (s.put === 2) {
          if (!crowns.has(s.goal[0]) || g[s.goal[0]] !== 0) { out.wrong.push([n, seed, s.name, 'crown', s.goal[0]]); break; }
          g[s.goal[0]] = 2;
        } else {
          if (s.goal.some((i) => crowns.has(i) || g[i] !== 0)) { out.wrong.push([n, seed, s.name, 'cross', s.goal]); break; }
          s.goal.forEach((i) => { g[i] = 1; });
        }
      }
    }
    return out;
  });
  console.log('crowns hints', JSON.stringify(r));
  expect(r.wrong).toEqual([]);
  expect(r.stuck).toBeLessThanOrEqual(2);
  expect(r.steps).toBeGreaterThan(500);
});

test('a round through the UI: tap, drag, keys, undo and an explained hint, to the end screen', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/crowns');
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  const cells = page.locator('.cr-board button');
  await expect(cells.first()).toBeVisible();
  const n = Math.round(Math.sqrt(await cells.count()));
  const state = () => page.evaluate(() => [...document.querySelectorAll('.cr-board button')].map((b) => (b.querySelector('.cr-crown') ? 2 : b.querySelector('.cr-x') ? 1 : 0)));
  const sol = await page.evaluate((n) => {
    const reg = [...document.querySelectorAll('.cr-board button')].map((b) => +b.dataset.sym);
    const s = App.byId.crowns._cr.solve(n, reg);
    return s.length === 1 ? s[0] : null;
  }, n);
  expect(sol, 'the board on screen has exactly one solution').not.toBeNull();

  // tap: empty → cross → crown → empty
  await cells.nth(0).click();
  expect((await state())[0]).toBe(1);
  await cells.nth(0).click();
  expect((await state())[0]).toBe(2);
  await cells.nth(0).click();
  expect((await state())[0]).toBe(0);

  // drag over the first row crosses it out; undo takes the whole stroke back
  const b0 = await cells.nth(0).boundingBox(), b3 = await cells.nth(3).boundingBox();
  await page.mouse.move(b0.x + b0.width / 2, b0.y + b0.height / 2);
  await page.mouse.down();
  for (let k = 1; k <= 6; k++) await page.mouse.move(b0.x + b0.width / 2 + ((b3.x - b0.x) * k) / 6, b0.y + b0.height / 2);
  await page.mouse.up();
  expect((await state()).slice(0, 4)).toEqual([1, 1, 1, 1]);
  await page.evaluate(() => App.view.undo());
  expect((await state()).every((v) => v === 0)).toBe(true);

  // keyboard: the first arrow shows the focus ring, Enter cycles, X crosses out
  await page.locator('.cr-board').click({ position: { x: 1, y: 1 } }); // focus on the board (a tap on square 1 cycles it)
  await page.evaluate(() => App.view.undo());
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  expect((await state()).some((v) => v === 1)).toBe(true);
  await page.evaluate(() => App.view.undo());
  expect((await state()).every((v) => v === 0)).toBe(true);

  // an explained hint: nudge, why, fill in
  await page.evaluate(() => App.view.hint());
  const panel = page.locator('.hx-panel');
  await expect(panel).toBeVisible();
  await panel.locator('.hx-next').click();
  expect(await page.locator('.cr-board [data-hx="goal"]').count()).toBeGreaterThan(0);
  const before = await state();
  await panel.locator('.hx-next').click();
  await expect(panel).toBeHidden();
  expect(await state()).not.toEqual(before);
  expect(await page.evaluate(() => App.view.state().hints)).toBe(1);

  // place every crown: a crossed-out solution square can't happen (hints never cross out a crown's square)
  for (let r = 0; r < n; r++) {
    const i = r * n + sol[r];
    for (let k = 0; k < 3 && (await state())[i] !== 2; k++) await cells.nth(i).click();
  }
  await expect(page.locator('.modal h2')).toHaveText(/Long live the crowns|Leve de kronen/);
  expect(errors).toEqual([]);
});

test('clashes are shown, and Auto-cross crosses out what a crown rules out', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/crowns');
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  const cells = page.locator('.cr-board button');
  await expect(cells.first()).toBeVisible();
  const n = Math.round(Math.sqrt(await cells.count()));
  // two touching crowns clash
  for (const i of [0, n + 1]) { await cells.nth(i).click(); await cells.nth(i).click(); }
  await expect(page.locator('.cr-board button.bad')).toHaveCount(2);
  await page.evaluate(() => { App.view.undo(); App.view.undo(); App.view.undo(); App.view.undo(); });
  await expect(page.locator('.cr-board .cr-crown')).toHaveCount(0);
  // Auto-cross on: one crown crosses out its row, column, region and neighbours
  await page.locator('.cr-tools .toggle, .cr-tools label').first().click();
  await cells.nth(0).click();
  await cells.nth(0).click();
  const autos = await page.locator('.cr-board button.auto').count();
  expect(autos).toBeGreaterThanOrEqual(2 * (n - 1));
  await cells.nth(0).click(); // the crown goes, and so do its automatic crosses
  await expect(page.locator('.cr-board button.auto')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('levels from 5×5 to 10×10, endless ones, and a 360 px screen', async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['crowns']);
  const lv = await page.evaluate(() => {
    const L = App.byId.crowns.levels, out = [], done = {};
    for (let i = 1; i < L.count; i++) done[i] = 1; // unlock every level
    App.profile.set('lv:crowns', done);
    for (let k = 1; k <= L.count; k++) out.push(L.get(k).options.size);
    for (const k of [1, 10, 50, 500]) out.push(L.endless(k, L.count + k).options.size);
    return out;
  });
  expect(lv.length).toBe(84);
  expect(lv[0]).toBe(5);
  expect(lv[79]).toBe(10);
  expect(Math.max(...lv)).toBe(10);
  for (const route of ['#/crowns/level/1', '#/crowns/level/80']) {
    await page.goto(`./${route}`);
    await expect(page.locator('.cr-board')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }
  expect(errors).toEqual([]);
});

test('Make: the editor paints regions, and the check finds unique, ambiguous and broken creations', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/make/crowns');
  await page.waitForFunction(() => App.loaded(App.byId.crowns));
  await page.locator('.mk-sizes .btn').first().click();
  await expect(page).toHaveURL(/#\/edit\//);
  await expect(page.locator('.cr-mk-board button')).toHaveCount(25);
  // paint one square with colour 2
  await page.locator('.cr-sw').nth(1).click();
  await page.locator('.cr-mk-board button').first().click();
  await expect(page.locator('.cr-mk-board button').first()).toHaveAttribute('data-sym', '1');
  const r = await page.evaluate(() => {
    const s = App.byId.crowns.create, C = App.byId.crowns._cr;
    const blank = s.blank(6), gen = C.generate(6, 42);
    const rows = { v: 1, n: 6, reg: Array.from({ length: 36 }, (_, i) => (i / 6) | 0) }; // every row its own region: many solutions
    const broken = { v: 1, n: 6, reg: rows.reg.map((k, i) => (i === 0 ? 5 : i === 35 ? 0 : k)) }; // two regions in two pieces
    return {
      blank: s.validate(blank).length,
      unique: `${s.validate({ v: 1, n: 6, reg: gen.reg }).length}:${s.solve({ v: 1, n: 6, reg: gen.reg }).count}`,
      many: s.solve(rows).count, at: (s.solve(rows).at || []).length,
      pieces: s.validate(broken).length,
      thumb: typeof s.thumb(blank) === 'string' && typeof s.summary(blank) === 'string',
    };
  });
  expect(r.blank).toBeGreaterThan(0);
  expect(r.unique).toBe('0:1');
  expect(r.many).toBe(2);
  expect(r.at).toBeGreaterThan(0);
  expect(r.pieces).toBeGreaterThan(0);
  expect(r.thumb).toBe(true);
  expect(errors).toEqual([]);
});

test('the tutorial is valid and starts on the board', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/crowns');
  await page.waitForFunction(() => App.shell.current() && App.shell.current().game.id === 'crowns');
  const bad = await page.evaluate(async () => { await App.shell.loadCoach(); return App.coach.specErrors(App.byId.crowns.tutorial); });
  expect(bad).toEqual([]);
  await page.evaluate(() => App.shell.startTutorial(App.byId.crowns));
  await expect(page.locator('.coach-bubble')).toBeVisible();
  await expect(page.locator('.cr-board button')).toHaveCount(25);
  await page.keyboard.press('Escape');
  await expect(page.locator('.coach')).toHaveCount(0);
  expect(errors).toEqual([]);
});
