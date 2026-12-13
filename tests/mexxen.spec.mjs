import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Mexxen: the order of the throws (Mex > doubles > the rest), the starter's number of throws carried to everyone else,
   losing lives with a Mex doubling the stake, and a whole solo game against the computer up to the end screen. */

async function boot(page) {
  await skipIntros(page);
  await page.emulateMedia({ reducedMotion: 'reduce' }); // no cup shake: the turns go quickly
  await page.addInitScript(() => localStorage.setItem('playdeck:sound', 'false'));
  await page.goto('./');
  await loadGames(page, ['mexxen']);
  // computer players at full speed
  await page.evaluate(() => { const g = App.byId.mexxen; App.tune.set(g, App.tune.item(g, 'speed'), 'feel', 3); });
}

/** Opens the game in a session, with stored settings, and records what it finishes with in window.__fin. */
async function mount(page, session, settings = {}) {
  await page.evaluate(([session, settings]) => {
    for (const [k, v] of Object.entries(settings)) App.profile.set('g:mexxen:set:' + k, v);
    App.shell.mount(App.byId.mexxen, document.getElementById('app'), session);
    const c = App.shell.current().ctx, f = c.finish;
    c.finish = (o) => { window.__fin = o; return f.call(c, o); };
  }, [session, settings]);
}

/** A seed whose first round fits test(R, seed, starter) for n players. */
const findSeed = (page, n, body) => page.evaluate(([n, body]) => {
  const R = App.mexxenRules, fits = new Function('R', 'seed', 'starter', body);
  for (let seed = 1; seed < 100000; seed++) if (fits(R, seed, R.starterFor(seed, n))) return seed;
  return null;
}, [n, body]);

const rowOf = (page, name) => page.locator('.mex-board li').filter({ has: page.locator('.n', { hasText: name }) });

test('throws rank Mex first, then the doubles, then higher die ×10 + lower', async ({ page }) => {
  const errors = watchErrors(page);
  await boot(page);
  const r = await page.evaluate(() => {
    const R = App.mexxenRules;
    const order = [[2, 1], [6, 6], [1, 1], [6, 5], [5, 6], [6, 4], [4, 3], [3, 1]].map(([a, b]) => R.rank(a, b));
    return {
      order,
      mexTop: [[6, 6], [6, 5], [3, 1]].every(([a, b]) => R.rank(2, 1) > R.rank(a, b)),
      labels: [R.label(R.rank(1, 2)), R.label(R.rank(4, 4)), R.label(R.rank(5, 6)), R.label(R.rank(1, 3))],
      stakes: [R.stake(0), R.stake(1), R.stake(2), R.stake(1, 3), R.stake(3, 1)],
      lowest: [R.lowest({ 0: 65, 1: 31, 2: 42 }, [0, 1, 2]), R.lowest({ 0: 43, 1: 103, 2: 43 }, [0, 1, 2])],
      odds: [R.pAbove(R.MEX), R.pBelow(31), Math.round((R.pAbove(54) + R.pBelow(54)) * 36)],
      bot: [
        R.botKeeps(31, { left: 2, min: null }), R.botKeeps(65, { left: 2, min: null }), // the starter
        R.botKeeps(42, { left: 1, min: 41 }), R.botKeeps(41, { left: 1, min: 43 }), R.botKeeps(41, { left: 0, min: 43 }),
        R.botKeeps(R.MEX, { left: 2, min: null }),
      ],
    };
  });
  // Mex > 66 > 11 > 65 = 56 > 64 > 43 > 31
  expect(r.order).toEqual([...r.order].sort((a, b) => b - a));
  expect(r.order[3]).toBe(r.order[4]);
  expect(r.order[3]).toBe(65);
  expect(r.order[5]).toBe(64);
  expect(r.order[2]).toBeGreaterThan(r.order[3]); // the lowest double beats 65
  expect(r.mexTop).toBe(true);
  expect(r.labels).toEqual(['Mex!', '400', '65', '31']);
  expect(r.stakes).toEqual([1, 2, 4, 3, 1]);
  expect(r.lowest).toEqual([[1], [0, 2]]);
  expect(r.odds).toEqual([0, 0, 34]); // nothing beats Mex, nothing is below 31; 54 itself comes up 2 in 36
  // the starter throws again on 31 but keeps 65; above the lowest you stop, below it you go on, until no throws are left
  expect(r.bot).toEqual([false, true, true, false, true, true]);
  expect(errors).toEqual([]);
});

test('the starter sets the number of throws for everyone else', async ({ page }) => {
  const errors = watchErrors(page);
  await boot(page);
  // the starter's first throw is no Mex, and the other player's first throw differs from it (no roll-off)
  const seed = await findSeed(page, 2, `const a = R.diceAt(seed, 1, starter, 0), b = R.diceAt(seed, 1, 1 - starter, 0);
    return R.rank(...a) !== R.MEX && R.rank(...b) !== R.MEX && R.rank(...a) !== R.rank(...b);`);
  expect(seed).not.toBeNull();
  const players = [{ name: 'Ann', avatar: '🦊' }, { name: 'Bob', avatar: '🐻' }];
  await mount(page, { mode: 'local', seed, players }, { lives: '3', xbots: '0' });

  // the setup: players from Play together, then lives and computer players, then the overview
  const wiz = page.locator('.wiz');
  await expect(wiz.locator('.wiz-title')).toHaveText('How many lives each?');
  await expect(wiz.getByRole('radio', { name: /^3 lives/ })).toHaveAttribute('aria-checked', 'true');
  await wiz.getByRole('button', { name: 'Next' }).click();
  await expect(wiz.locator('.wiz-title')).toHaveText('Add computer players?');
  await wiz.getByRole('button', { name: 'Overview' }).click();
  await expect(wiz.locator('.wiz-sum')).toContainText('Ann · Bob');
  await page.getByRole('button', { name: 'Start', exact: true }).click();

  const starter = await page.evaluate((seed) => App.mexxenRules.starterFor(seed, 2), seed);
  const [first, second] = starter === 0 ? ['Ann', 'Bob'] : ['Bob', 'Ann'];
  await expect(page.locator('.mex-who')).toContainText(first);
  await expect(page.locator('.mex-pips i')).toHaveCount(3); // the starter may roll 3 times
  await expect(page.locator('.mex-info')).toContainText('Starter: up to 3 throws');
  await expect(page.locator('.mex-keep')).toBeDisabled();

  // one throw and keep it
  await page.getByRole('button', { name: /Shake the cup and roll/ }).click();
  await expect(page.locator('.mex-keep')).toBeEnabled();
  await expect(page.locator('.mex-roll')).toBeEnabled(); // could roll again
  await page.keyboard.press('k');

  // the other player gets one throw too, then the turn ends by itself
  await expect(page.locator('.mex-who')).toContainText(second);
  await expect(page.locator('.mex-info')).toContainText('At most 1 throw (set by ' + first + ')');
  await expect(page.locator('.mex-pips i')).toHaveCount(1);
  await expect(page.locator('.mex-cupbtn')).toBeEnabled();
  await page.keyboard.press('r');
  await expect(page.locator('.mex-res')).toBeVisible();
  await expect(page.locator('.mex-keep')).toBeHidden();
  // the lowest of the two loses one life
  const lo = await page.evaluate(([seed, starter]) => {
    const R = App.mexxenRules, a = R.rank(...R.diceAt(seed, 1, starter, 0)), b = R.rank(...R.diceAt(seed, 1, 1 - starter, 0));
    return a < b ? starter : 1 - starter;
  }, [seed, starter]);
  const loser = ['Ann', 'Bob'][lo];
  await expect(page.locator('.mex-res h3')).toHaveText(loser + ' loses a life');
  await expect(rowOf(page, loser).locator('.hp')).toHaveAttribute('aria-label', '2 lives');
  await expect(page.locator('.mex-res')).toContainText(loser + ' starts the next round');

  // round 2: the loser starts and has 3 throws again
  await page.keyboard.press('n');
  await expect(page.locator('.mex-who')).toContainText(loser);
  await expect(page.locator('.mex-pips i')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('a Mex doubles the stake: the loser loses two lives', async ({ page }) => {
  const errors = watchErrors(page);
  await boot(page);
  // the starter throws Mex at once (which also ends the turn and sets 1 throw), the other player doesn't
  const seed = await findSeed(page, 2, `return R.rank(...R.diceAt(seed, 1, starter, 0)) === R.MEX && R.rank(...R.diceAt(seed, 1, 1 - starter, 0)) !== R.MEX;`);
  expect(seed).not.toBeNull();
  const players = [{ name: 'Ann', avatar: '🦊' }, { name: 'Bob', avatar: '🐻' }];
  await mount(page, { mode: 'local', seed, players }, { lives: '3', xbots: '0', 'wizard:setup': true });
  await page.getByRole('button', { name: 'Start', exact: true }).click(); // a returning group starts on the overview

  const starter = await page.evaluate((seed) => App.mexxenRules.starterFor(seed, 2), seed);
  const other = ['Ann', 'Bob'][1 - starter];
  await page.locator('.mex-cupbtn').click();
  await expect(page.locator('.mex-say')).toHaveText('Mex!');
  await expect(page.locator('.mex-keep')).toBeDisabled(); // a Mex ends the turn by itself
  await expect(page.locator('.mex-who')).toContainText(other);
  await expect(page.locator('.mex-stake')).toContainText('Stake: 2 lives (1 × Mex)');
  await expect(page.locator('.mex-pips i')).toHaveCount(1);
  await expect(page.locator('.mex-cupbtn')).toBeEnabled();
  await page.locator('.mex-cupbtn').click();
  await expect(page.locator('.mex-res h3')).toHaveText(other + ' loses 2 lives');
  await expect(rowOf(page, other).locator('.hp')).toHaveAttribute('aria-label', '1 life');
  await expect(page.locator('.mex-res')).toContainText('1 × Mex');

  // the next round starts with a stake of 1 again
  await page.getByRole('button', { name: 'Next round' }).click();
  await expect(page.locator('.mex-stake')).toHaveText('Stake: 1 life');
  expect(errors).toEqual([]);
});

test('a whole solo game against the computer ends on the end screen with a score', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await boot(page);
  await mount(page, { mode: 'solo', seed: 42 }, { bots: '2', lives: '3' });
  const wiz = page.locator('.wiz');
  await expect(wiz.locator('.wiz-title')).toHaveText('How many computer players?');
  await expect(wiz.getByRole('radio', { name: /^2 computer players/ })).toHaveAttribute('aria-checked', 'true');
  await wiz.getByRole('radio', { name: /^1 computer player/ }).click();
  await wiz.getByRole('button', { name: 'Next' }).click();
  await wiz.getByRole('button', { name: 'Overview' }).click();
  await expect(wiz.locator('.wiz-sum')).toContainText('1 computer player');
  await page.getByRole('button', { name: 'Start', exact: true }).click();

  await expect(page.locator('.mex-board li')).toHaveCount(2);
  await expect(page.locator('.g-bar [data-key=lives] b')).toHaveText('3');
  // play: roll once and keep, start every next round, until the game is over
  for (let i = 0; i < 400 && !(await page.evaluate(() => !!window.__fin)); i++) {
    const next = page.locator('.mex-next');
    if (await next.isVisible()) await next.click();
    else if (await page.locator('.mex-keep:enabled').count()) await page.locator('.mex-keep').click();
    else if (await page.locator('.mex-cupbtn:enabled').count()) await page.locator('.mex-cupbtn').click();
    else await page.waitForTimeout(80);
  }
  const fin = await page.evaluate(() => window.__fin);
  expect(fin).toBeTruthy();
  expect(typeof fin.score).toBe('number');
  expect(fin.score).toBeGreaterThanOrEqual(0);
  expect(fin.data.bots).toBe(1);
  if (fin.win) {
    expect(fin.title).toBe('You win!');
    expect(fin.score).toBeGreaterThanOrEqual(25 + 15); // one opponent outlasted and at least one life left
  } else expect(fin.title).toMatch(/^Out in round \d+$/);
  await expect(page.locator('.modal h2')).toHaveText(fin.title);
  expect(errors).toEqual([]);
});
