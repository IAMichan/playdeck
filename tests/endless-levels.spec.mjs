import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Endless levels (levels.endless in js/core/levels.js): after the fixed levels the levels never run out, every endless
   level is the same twice, has a goal and stars, and the map, the bar and the routes keep going past the last fixed level. */
const GAMES = ['air-hockey', 'binairo', 'block-fit', 'brick-breaker', 'bubble-pop', 'codebreaker', 'darts',
  'double-up', 'gem-swap', 'hangman', 'hoops', 'kakuro', 'lights-out', 'link-up', 'memory', 'merge-tiles',
  'minesweeper', 'murderdoku', 'nonogram', 'pipe-link', 'planet-drop', 'quiz', 'reaction-duel', 'reflex',
  'rock-blaster', 'sequence', 'sky-hopper', 'sliding-puzzle', 'snack-tycoon', 'snake', 'sudoku', 'table-tennis',
  'tower-stack', 'word-duel', 'word-hunt', 'word-search'];

test('the helpers rise towards a limit, rotate and count rings', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./');
  const r = await page.evaluate(() => {
    const L = App.levels;
    return {
      g0: L.grow(0, 4, 8, 25), g25: L.grow(25, 4, 8, 25), g1000: L.grow(1000, 4, 8, 25), up: L.grow(11, 4, 8, 25) > L.grow(10, 4, 8, 25),
      c: [1, 2, 3, 4].map((k) => L.cycle(k, ['a', 'b', 'c'])), t: [1, 10, 11, 25].map((k) => L.tier(k, 10)),
    };
  });
  expect(r.g0).toBe(4);
  expect(r.g25).toBeCloseTo(6, 5);
  expect(r.g1000).toBeLessThan(8);
  expect(r.g1000).toBeGreaterThan(7.99);
  expect(r.up).toBe(true);
  expect(r.c).toEqual(['a', 'b', 'c', 'a']);
  expect(r.t).toEqual([0, 0, 1, 2]);
});

for (const id of GAMES) {
  test(`${id}: endless levels are fixed, with a goal and stars, deep down too`, async ({ page }) => {
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto('./');
    await loadGames(page, [id]);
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
    }, id);
    expect(info.endless).toBe(true);
    expect(info.max).toBe(Infinity);
    expect(info.bad).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('snake: the map, the bar and the routes keep going after level 60', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['snake']);
  // every fixed level and 13 endless levels passed: level 74 (endless 14) is next
  await page.evaluate(() => { const d = {}; for (let i = 1; i <= 73; i++) d[i] = 2; App.profile.set('lv:snake', d); });
  const t = await page.evaluate(() => App.levels.totals(App.byId.snake));
  expect(t).toMatchObject({ passed: 73, fixed: 60, deep: 13, endless: true });
  expect(await page.evaluate(() => App.levels.unlocked(App.byId.snake))).toBe(74);

  await page.goto('./#/snake/levels');
  await expect(page.locator('.lv-sign', { hasText: /Endless 2|Eindeloos 2/ })).toBeVisible();
  await expect(page.locator('.lv-tile.cur')).toHaveText(/74/);
  await expect(page.locator('.lv-tile', { hasText: /^80/ })).toHaveClass(/locked/);
  await expect(page.locator('.lv-tile', { hasText: /^90/ })).toHaveClass(/locked/); // the chapter after yours, locked
  await expect(page.locator('.lv-tile', { hasText: /^91/ })).toHaveCount(0); // and no further
  await page.locator('.lv-tile.cur').dispatchEvent('click'); // the current tile pulses, so it is never "stable"
  await expect(page.locator('.mode-banner.level')).toContainText(/Level 74 · (endless|eindeloos) 14/);
  // a locked endless level sends you back to the map
  await page.goto('./#/snake/level/200');
  await expect(page).toHaveURL(/#\/snake\/levels$/);
  // passing an endless level always unlocks the next one (grading stores the stars, so this comes last)
  expect(await page.evaluate(() => App.levels.grade(App.byId.snake, 74, { win: true, data: { time: 1 } }).next)).toBe(75);
  expect(errors).toEqual([]);
});

test('a passed level leaves a button to the next level above the game, also after the end screen is closed', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['sudoku']);
  await page.goto('./#/sudoku/level/1');
  const bar = page.locator('.mode-banner.level');
  await expect(bar).toContainText('Level 1');
  await expect(bar.locator('.lv-next')).toHaveCount(0); // not passed yet: no way on
  // a lost round adds nothing
  await page.evaluate(() => App.shell.current().ctx.finish({ win: false }));
  await expect(page.locator('.modal h2')).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await expect(bar.locator('.lv-next')).toHaveCount(0);
  // a won round: the end screen and the bar both lead on to level 2
  await page.evaluate(() => { const c = App.shell.current().ctx; c.finishedReset(); c.finish({ win: true, score: 60 }); });
  await expect(page.locator('.modal .actions .btn.primary')).toContainText('Level 2');
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await expect(bar.locator('.lv-next')).toHaveCount(1);
  await bar.locator('.lv-next').click();
  await expect(page).toHaveURL(/#\/sudoku\/level\/2$/);
  await expect(page.locator('.mode-banner.level')).toContainText('Level 2');
  // back to the passed level 1: the way on is there from the start
  await page.goto('./#/sudoku/level/1');
  await expect(page.locator('.mode-banner.level .lv-next')).toContainText('Level 2');
  expect(errors).toEqual([]);
});

test("a game's own 'Play again' gets 'Level N+1' beside it once the level is passed, and both do what they say", async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['sliding-puzzle', 'minesweeper']);
  await page.goto('./#/sliding-puzzle/level/1');
  const again = page.locator('.stage button[data-icon="restart"]');
  await expect(again).toHaveText(/Play again|Opnieuw/);
  await expect(page.locator('.stage .lv-next-in')).toHaveCount(0);
  // 'Play again' replays this level: same route, same level
  await again.click();
  await expect(page).toHaveURL(/#\/sliding-puzzle\/level\/1$/);
  await expect(page.locator('.mode-banner.level')).toContainText('Level 1');
  // passed: the way on sits beside it and is the main button
  await page.evaluate(() => App.shell.current().ctx.finish({ win: true, score: 10 }));
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  const next = page.locator('.stage .lv-next-in');
  await expect(next).toHaveText(/Level 2/);
  await expect(next).toHaveClass(/primary/);
  await expect(again).not.toHaveClass(/primary/);
  await next.click();
  await expect(page).toHaveURL(/#\/sliding-puzzle\/level\/2$/);
  await expect(page.locator('.mode-banner.level')).toContainText('Level 2');
  // a level always restarts the same board, so its button never says 'New'
  await page.goto('./#/minesweeper/level/1');
  await expect(page.locator('.stage button[data-icon="restart"]')).toHaveText(/Again|Opnieuw/);
  expect(errors).toEqual([]);
});

test("a board game level: 'Play again' replays the level, 'Level 2' goes on", async ({ page }) => {
  test.setTimeout(120000);
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['tic-tac-toe']);
  await page.goto('./#/tic-tac-toe/level/1');
  // perfect play on the 3×3 board until the level is passed (the easy computer slips up sooner or later)
  const best = () => {
    const cells = [...document.querySelectorAll('.ttt.board button')];
    const b = cells.map((c) => (/cross|kruisje/.test(c.getAttribute('aria-label')) ? 0 : /circle|rondje/.test(c.getAttribute('aria-label')) ? 1 : null));
    const L = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
    const won = (p) => L.some((l) => l.every((i) => b[i] === p));
    const me = b.filter((v) => v === 0).length > b.filter((v) => v === 1).length ? 1 : 0;
    const mm = (p) => {
      if (won(me)) return 1; if (won(1 - me)) return -1; if (b.every((v) => v != null)) return 0;
      let r = p === me ? -2 : 2;
      for (let i = 0; i < 9; i++) if (b[i] == null) { b[i] = p; const v = mm(1 - p); b[i] = null; r = p === me ? Math.max(r, v) : Math.min(r, v); }
      return r;
    };
    let pick = -1, top = -2;
    for (let i = 0; i < 9; i++) if (b[i] == null && !cells[i].disabled) { b[i] = me; const v = mm(1 - me); b[i] = null; if (v > top) { top = v; pick = i; } }
    if (pick >= 0) cells[pick].click();
    return pick;
  };
  const again = page.locator('.stage button[data-icon="restart"]');
  for (let round = 0; round < 12; round++) {
    while (!(await again.count())) { await page.evaluate(best); await page.waitForTimeout(150); }
    await page.waitForSelector('.modal h2');
    const passed = await page.locator('.modal h2').innerText();
    await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
    if (/passed|gehaald/.test(passed) && !/not|niet/.test(passed)) break;
    await expect(page.locator('.stage .lv-next-in')).toHaveCount(0); // not passed: only the way back in
    await again.click(); // replays level 1
    await expect(page).toHaveURL(/#\/tic-tac-toe\/level\/1$/);
    await expect(again).toHaveCount(0);
  }
  const next = page.locator('.stage .lv-next-in');
  await expect(next).toHaveText(/Level 2/);
  await expect(page.locator('.mode-banner.level .lv-next')).toHaveText(/Level 2/);
  await again.click(); // 'Play again' really replays level 1
  await expect(page.locator('.mode-banner.level')).toContainText('Level 1');
  await expect(next).toHaveCount(0);
  await page.locator('.mode-banner.level .lv-next').click(); // the bar still leads on
  await expect(page).toHaveURL(/#\/tic-tac-toe\/level\/2$/);
  await expect(page.locator('.mode-banner.level')).toContainText('Level 2');
  expect(errors).toEqual([]);
});

test('free play and levels are told apart: tabs above the game, a levels button on home, and end screens that say what they do', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['sudoku']);
  // home, a category picked: a game with levels has its own button to the level map; the card itself starts free play
  const catName = await page.evaluate(() => App.catLabel(App.byId.sudoku.cat));
  const pickCat = () => page.locator('.home .chip').filter({ hasText: catName }).first().click();
  await pickCat();
  const card = page.locator('.grid .card:has([data-warm="sudoku"])');
  await card.locator('.card-lv').click();
  await expect(page).toHaveURL(/#\/sudoku\/levels$/);
  await page.goto('./');
  await pickCat();
  await card.locator('.card-link').click();
  await expect(page).toHaveURL(/#\/sudoku$/);
  // free play: its tab is lit, the Levels tab leads to the level map
  const tabs = page.locator('.stage .mode-switch');
  await expect(tabs.locator('.ms-free')).toHaveAttribute('aria-pressed', 'true');
  await expect(tabs.locator('.ms-levels')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.tb-restart')).toHaveAttribute('aria-label', /New round|Nieuw potje/);
  await tabs.locator('.ms-levels').click();
  await expect(page).toHaveURL(/#\/sudoku\/levels$/);
  await page.goto('./#/sudoku');
  // the end of a free round: a new round, and the way to the levels
  await page.evaluate(() => App.shell.current().ctx.finish({ win: true, score: 60 }));
  await expect(page.locator('.modal .actions .btn.primary')).toHaveText(/New round|Nieuw potje/);
  await page.locator('.modal .lv-from-free').click();
  await expect(page).toHaveURL(/#\/sudoku\/level\/1$/);
  // in a level: the Levels tab is lit, and a failed round offers this same level again
  await expect(tabs.locator('.ms-levels')).toHaveAttribute('aria-pressed', 'true');
  await expect(tabs.locator('.ms-levels')).toContainText('Level 1');
  await expect(page.locator('.tb-restart')).toHaveAttribute('aria-label', /Level 1 again|Level 1 opnieuw/);
  const seed = await page.evaluate(() => App.shell.current().ctx.seed);
  await page.evaluate(() => App.shell.current().ctx.finish({ win: false }));
  const again = page.locator('.modal .lv-again');
  await expect(again).toHaveText(/Level 1 again|Level 1 opnieuw/);
  await expect(again).toHaveClass(/primary/);
  await expect(page.locator('.modal')).toContainText(/same level|hetzelfde level/);
  await again.click();
  await expect(page).toHaveURL(/#\/sudoku\/level\/1$/);
  expect(await page.evaluate(() => App.shell.current().ctx.seed)).toBe(seed); // the same puzzle
  // and the free play tab leads back to a random round
  await tabs.locator('.ms-free').click();
  await expect(page).toHaveURL(/#\/sudoku$/);
  await expect(tabs.locator('.ms-free')).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});
