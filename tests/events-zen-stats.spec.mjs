import { test, expect } from '@playwright/test';
import { skipIntros, watchErrors } from './helpers.mjs';

// Wednesday of ISO week 2026-W50 (the weekly event follows the ISO week, Monday to Sunday)
const WED = new Date('2026-12-09T12:00:00');

const eventOf = (page) => page.evaluate(() => { const e = App.events.forWeek(); return { key: e.key, theme: e.theme.id, goals: e.goals }; });

test('weekly event: the same week gives the same event, another week a different one', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.clock.setFixedTime(WED);
  await page.goto('./#/');
  const a = await eventOf(page);
  expect(a.key).toBe('2026-W50');
  expect(a.goals).toHaveLength(5);
  expect(new Set(a.goals.map((q) => q.game)).size).toBe(5);

  // Sunday evening of the same week: the very same event
  await page.clock.setFixedTime(new Date('2026-12-13T22:30:00'));
  await page.reload();
  expect(await eventOf(page)).toEqual(a);

  // explicit dates give the same answer without touching the clock
  const cmp = await page.evaluate(() => {
    const f = (s) => { const e = App.events.forWeek(new Date(s)); return JSON.stringify([e.key, e.theme.id, e.goals]); };
    return { mon: f('2026-12-07T08:00:00'), sun: f('2026-12-13T23:00:00'), next: f('2026-12-14T08:00:00') };
  });
  expect(cmp.mon).toBe(cmp.sun);
  expect(cmp.next).not.toBe(cmp.mon);

  // the next Monday: a new event
  await page.clock.setFixedTime(new Date('2026-12-14T09:00:00'));
  await page.reload();
  const b = await eventOf(page);
  expect(b.key).toBe('2026-W51');
  expect(b.theme).not.toBe(a.theme);

  // the card on home and its own screen
  await expect(page.locator('.ev-card')).toBeVisible();
  await page.locator('.ev-card').click();
  await expect(page).toHaveURL(/#\/event$/);
  await expect(page.locator('.ev-row')).toHaveCount(5);
  expect(errors).toEqual([]);
});

test('weekly event: finishing rounds completes goals, gives XP and the theme badge', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.clock.setFixedTime(WED);
  await page.goto('./#/');
  const res = await page.evaluate(() => {
    const e = App.events.state();
    const q = e.goals[0];
    const xp0 = App.progress.stats().xp;
    // clean wins count for every kind of goal (play, win, wins in a row, win without hints);
    // in a game with levels only new levels count for "in a row", so clear new levels there
    const lvl = (id) => (App.events.hasLevels(id) ? { mode: 'level', firstClear: true } : { mode: 'solo' });
    let first = null;
    for (let i = 0; i < 3; i++) {
      const r = App.progress.record({ game: q.game, ...lvl(q.game), win: true, score: 10, hints: 0, options: {} });
      if (r.event && r.event.done.length && !first) first = r.event;
    }
    const mid = App.events.state();
    e.goals.slice(1).forEach((g) => { for (let i = 0; i < 3; i++) App.progress.record({ game: g.game, ...lvl(g.game), win: true, score: 10, hints: 0, options: {} }); });
    const end = App.events.state();
    const ach = App.progress.unlocked();
    return { first, midDone: mid.done, endDone: end.done, complete: end.complete, theme: e.theme.id, gained: App.progress.stats().xp - xp0, badge: !!ach['event:' + e.theme.id], goalXp: App.events.GOAL_XP };
  });
  expect(res.first).not.toBeNull();
  expect(res.first.xp).toBe(res.goalXp);
  expect(res.midDone).toBe(1);
  expect(res.endDone).toBe(5);
  expect(res.complete).toBe(true);
  expect(res.badge).toBe(true);
  expect(res.gained).toBeGreaterThanOrEqual(5 * res.goalXp);
  // the season track counts the completed event
  expect(await page.evaluate(() => App.events.seasonState().points)).toBeGreaterThan(0);
  await page.goto('./#/event');
  await expect(page.locator('.ev-row.done')).toHaveCount(5);
  expect(errors).toEqual([]);
});

test('weekly event: "in a row" in a game with levels means new levels in a row, and the goal opens the next level', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.clock.setFixedTime(WED);
  await page.goto('./#/');
  const res = await page.evaluate(() => {
    const K = App.events.KINDS.wins;
    const lv = App.games.find((g) => App.levels.has(g) && !App.levels.endless(g)), plain = App.games.find((g) => !App.levels.has(g) && g.score);
    const q = { game: lv.id, kind: 'wins', n: 2 }, p = { game: plain.id, kind: 'wins', n: 2 };
    const out = {
      label: K.label(q, lv.name), plainLabel: K.label(p, plain.name),
      free: K.inc({ mode: 'solo', win: true }, {}, q),
      fresh: K.inc({ mode: 'level', win: true, firstClear: true, levelStars: 1 }, {}, q),
      replay: K.inc({ mode: 'level', win: true, levelStars: 3 }, {}, q),
      failed: K.inc({ mode: 'level', win: false }, {}, q),
      plainWin: K.inc({ mode: 'solo', win: true }, {}, p),
    };
    // every level passed already: then levels with 3 stars count
    const d = {}; for (let n = 1; n <= lv.levels.count; n++) d[n] = 1;
    App.profile.set('lv:' + lv.id, d);
    Object.assign(out, { doneLabel: K.label(q, lv.name), three: K.inc({ mode: 'level', win: true, levelStars: 3 }, {}, q), two: K.inc({ mode: 'level', win: true, levelStars: 2 }, {}, q) });
    App.profile.set('lv:' + lv.id, {});
    return out;
  });
  expect(res.label).toMatch(/new levels/);
  expect(res.plainLabel).not.toMatch(/levels/);
  expect(res.free).toBe(0); // free play leaves the run alone
  expect(res.fresh).toBe(1); // a level you had never passed
  expect(res.replay).toBe(0); // replaying an easy old level does not count
  expect(res.failed).toBe(-1);
  expect(res.plainWin).toBe(1);
  expect(res.doneLabel).toMatch(/3 stars/);
  expect(res.three).toBe(1);
  expect(res.two).toBe(0);

  // a week whose event has such a goal: its row goes to the next level, not to free play
  const found = await page.evaluate(() => {
    for (let i = 0; i < 200; i++) {
      const d = new Date(Date.parse('2026-12-09T12:00:00') + i * 7 * 864e5);
      const q = App.events.forWeek(d).goals.find((x) => x.kind === 'wins' && App.events.hasLevels(x.game));
      if (q) return { at: d.getTime(), game: q.game, label: App.events.KINDS.wins.label(q, App.byId[q.game].name) };
    }
    return null;
  });
  expect(found).not.toBeNull();
  await page.clock.setFixedTime(new Date(found.at));
  await page.goto('./#/event');
  await page.locator('.ev-row').filter({ hasText: found.label }).click();
  await expect(page).toHaveURL(new RegExp('#/' + found.game + '/level/1$'));
  expect(errors).toEqual([]);
});

test('Zen in Sudoku hides the clock and leaves the records alone', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/');
  const recs = () => page.evaluate(() => Object.keys(localStorage).filter((k) => /:g:sudoku:(rec|best)/.test(k)).sort().map((k) => k + '=' + localStorage.getItem(k)).join('|'));
  const before = await page.evaluate(() => { App.store.set('p:p1:g:sudoku:best:easy', 93); return App.progress.stats().xp; });
  const recs0 = await recs();
  await page.evaluate(() => App.profile.set('zen:sudoku', true));
  await page.goto('./#/sudoku');
  await expect(page.locator('.zen-banner')).toBeVisible();
  await expect(page.locator('.stat[data-key="time"]')).toBeHidden();
  await expect(page.locator('.stat[data-key="mis"]')).toBeHidden();
  // solve it with hints (the shell's Hint button API)
  // an explained hint takes three taps (where to look, why, fill it in): js/shell/assist.js
  await page.evaluate(() => { for (let i = 0; i < 300 && App.view.canHint(); i++) App.view.hint(); });
  await expect(page.locator('.zen-note')).toBeVisible({ timeout: 8000 });
  expect(await recs()).toBe(recs0);
  const after = await page.evaluate(() => ({ xp: App.progress.stats().xp, last: App.history.list('sudoku').slice(-1)[0] }));
  expect(after.xp).toBeGreaterThan(before);
  expect(after.last.z).toBe(1);
  expect(after.last.s).toBeNull();
  // leaving Zen brings the clock back
  await page.evaluate(() => App.profile.set('zen:sudoku', false));
  await page.goto('./#/');
  await page.goto('./#/sudoku');
  await expect(page.locator('.stat[data-key="time"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('statistics screen shows the numbers of the rounds played', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/');
  await page.evaluate(() => {
    const r = (win, score, hints = 0) => App.progress.record({ game: 'snake', mode: 'solo', win, score, hints, options: {} });
    r(true, 10); r(true, 20, 1); r(false, 5); r(true, 30);
    App.history.add({ game: 'snake', mode: 'zen', win: true, score: 999, options: {} });
  });
  await page.goto('./#/stats/snake');
  const tiles = page.locator('.st-tiles');
  await expect(tiles).toBeVisible();
  const val = async (label) => (await tiles.locator('.stat', { has: page.locator('span', { hasText: new RegExp('^' + label + '$') }) }).locator('b').textContent()).trim();
  expect(await val('Played')).toBe('5');
  expect(await val('Won')).toBe('4');
  expect(await val('Win rate')).toBe('80%');
  expect(await val('Best')).toBe('30');
  expect(await val('Average')).toBe('20');
  expect(await val('Median')).toBe('20');
  expect(await val('Win streak')).toBe('1');
  expect(await val('Best streak')).toBe('2');
  expect(await val('Hints')).toBe('1');
  // chart with an accessible table behind it
  await expect(page.locator('svg.st-chart')).toBeVisible();
  // its labels and tooltips are filled in (plain text, set once in place)
  const texts = await page.locator('svg.st-chart').evaluate((svg) => [...svg.querySelectorAll('title, text')].map((el) => el.textContent));
  expect(texts.length).toBeGreaterThan(2);
  expect(texts.every((t) => t && t.length > 2)).toBe(true);
  expect(await page.locator('.st-table tbody tr').count()).toBeGreaterThanOrEqual(3);
  // the overview lists the game
  await page.goto('./#/stats');
  await expect(page.locator('.st-list .ach-row', { hasText: 'Snake' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Undo and Hint in the top bar: Sudoku with keys, Binairo and Solitaire with buttons', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/sudoku');
  const undo = page.locator('.tb-undo'), hint = page.locator('.tb-hint');
  await expect(undo).toBeVisible();
  await expect(hint).toBeVisible();
  await expect(undo).toBeDisabled();
  const board = () => page.evaluate(() => App.shell.current().root.querySelector('.sd.board').textContent);
  const b0 = await board();
  // an explained hint: where to look, why, then fill it in; only the first tap counts
  await page.locator('body').press('h');
  await page.locator('body').press('h');
  expect(await board()).toBe(b0);
  await page.locator('body').press('h');
  await expect(undo).toBeEnabled();
  expect(await board()).not.toBe(b0);
  expect(await page.evaluate(() => App.view.state().hints)).toBe(1);
  await page.locator('body').press('Control+z');
  expect(await board()).toBe(b0);
  await expect(undo).toBeDisabled();

  await page.goto('./#/binairo');
  await expect(page.locator('.tb-hint')).toBeVisible();
  await expect(page.locator('.tb-undo')).toHaveCount(0);
  await page.locator('.tb-hint').click();
  expect(await page.evaluate(() => App.view.state().hints)).toBe(1);

  await page.goto('./#/solitaire');
  await expect(page.locator('.tb-undo')).toBeVisible();
  await expect(page.locator('.tb-undo')).toBeDisabled();
  expect(await page.evaluate(() => App.view.undo())).toBe(false);
  expect(errors).toEqual([]);
});
