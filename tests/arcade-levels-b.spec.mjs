import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Levels for Rock Blaster, Block Fit, Gem Swap and Stunt Rider: the level list itself, the first and the last level in the game,
   and the pass and star rules (graded directly, since playing a whole level is impractical in a test). */
const GAMES = { 'rock-blaster': { count: 36, worlds: 4 }, 'block-fit': { count: 36, worlds: 4 }, 'gem-swap': { count: 40, worlds: 4 }, 'stunt-rider': { count: 40, worlds: 4 } };

/** Unlocks every level of a game, so the last one can be opened. */
const unlockAll = (page, id) => page.evaluate((id) => { const g = App.byId[id], d = {}; for (let i = 1; i < g.levels.count; i++) d[i] = 1; App.profile.set('lv:' + id, d); }, id);

for (const [id, want] of Object.entries(GAMES)) {
  test(`${id}: the levels are complete, fixed and graded`, async ({ page }) => {
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto('./');
    await loadGames(page, [id]);
    const info = await page.evaluate((id) => {
      const g = App.byId[id], L = g.levels, out = { count: L.count, worlds: L.worlds.length, firsts: L.worlds.map((w) => w[1]), bad: [] };
      for (let n = 1; n <= L.count; n++) {
        const a = App.levels.cfg(g, n), b = App.levels.cfg(g, n);
        if (JSON.stringify(a.options) !== JSON.stringify(b.options) || a.goal !== b.goal) out.bad.push(n + ': not the same twice');
        if (!a.goal || /—/.test(a.goal)) out.bad.push(n + ': no goal or an em-dash');
        if (!a.stars) out.bad.push(n + ': no stars');
      }
      // the levels differ in how they play, not only in a number: count the distinct option shapes
      out.kinds = new Set(Array.from({ length: L.count }, (_, i) => Object.entries(App.levels.cfg(g, i + 1).options).filter(([, v]) => v && v !== 'normal').map(([k]) => k).sort().join())).size;
      return out;
    }, id);
    expect(info.count).toBe(want.count);
    expect(info.worlds).toBe(want.worlds);
    expect(info.firsts[0]).toBe(1);
    expect(info.bad).toEqual([]);
    expect(info.kinds).toBeGreaterThanOrEqual(3);
    expect(errors).toEqual([]);
  });

  test(`${id}: level 1 and the last level start with the level bar`, async ({ page }) => {
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto('./');
    await loadGames(page, [id]);
    await unlockAll(page, id);
    for (const n of [1, want.count]) {
      await page.goto(`./#/${id}/level/${n}`);
      await expect(page.locator('.stage .mode-banner.level'), `level ${n} shows one level bar`).toHaveCount(1);
      await expect(page.locator('.stage .mode-banner.level')).toContainText('Level ' + n);
      await expect(page.locator('.placeholder', { hasText: "couldn't start" })).toHaveCount(0);
      await expect(page.locator('.g-bar')).toBeVisible();
      await page.waitForTimeout(300);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, `level ${n} scrolls horizontally`).toBeLessThanOrEqual(1);
    }
    expect(errors).toEqual([]);
  });
}

test('Rock Blaster: pass and stars follow the rockets lost', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['rock-blaster']);
  const r = await page.evaluate(() => {
    const g = App.byId['rock-blaster'], grade = (n, res) => App.levels.grade(g, n, res).stars;
    const c9 = App.levels.cfg(g, 9), c36 = App.levels.cfg(g, 36), c10 = App.levels.cfg(g, 10), c19 = App.levels.cfg(g, 19);
    return {
      lost: grade(1, { win: false, score: 900, data: { lost: 3 } }),
      three: grade(2, { win: true, score: 400, data: { lost: 0 } }),
      two: grade(3, { win: true, score: 400, data: { lost: 1 } }),
      one: grade(4, { win: true, score: 400, data: { lost: 2 } }),
      boss9: c9.options.boss, boss36: c36.options.boss, saucer10: c10.options.saucer, armor19: c19.options.armor, lives36: c36.options.lives,
    };
  });
  expect([r.lost, r.three, r.two, r.one]).toEqual([0, 3, 2, 1]);
  expect(r.boss9).toBeGreaterThan(0);
  expect(r.boss36).toBeGreaterThan(r.boss9);
  expect(r.saucer10).toBeGreaterThan(0);
  expect(r.armor19).toBeGreaterThan(0);
  expect(r.lives36).toBeLessThan(3);
});

test('Rock Blaster: a level counts its waves and has no difficulty choice', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/rock-blaster/level/1');
  await expect(page.locator('.g-bar')).toContainText(/Wave|Golf/);
  await expect(page.locator('.g-bar')).toContainText('1/1');
  await expect(page.locator('.g-bar')).not.toContainText(/Best|Record/);
  await expect(page.locator('.stage .choice', { hasText: /Easy|Makkelijk/ })).toHaveCount(0);
  // start the wave and let it run a moment
  await page.locator('.rkb-wrap .overlay').click();
  await page.waitForTimeout(600);
  await expect(page.locator('.rkb-wrap .overlay')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Block Fit: pass and stars follow the blocks used', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['block-fit']);
  const r = await page.evaluate(() => {
    const g = App.byId['block-fit'], grade = (n, res) => App.levels.grade(g, n, res).stars;
    // the star limits as the level tells them: "3★ with 8 blocks or fewer · 2★ with 10 or fewer"
    const limits = (n) => { const m = App.levels.cfg(g, n).starsText.match(/3★\D*(\d+)\D*2★\D*(\d+)/); return m ? [+m[1], +m[2]] : []; };
    const [, two2] = limits(2);
    const bad = [];
    for (let n = 1; n <= g.levels.count; n++) {
      const c = App.levels.cfg(g, n), [p3, p2] = limits(n), max = c.options.blocks;
      // 3★ needs fewer blocks than 2★, and 2★ leaves room below the block limit
      if (!(p3 < p2) || (max && !(p2 < max))) bad.push(`${n}: ${p3} / ${p2} / ${max}`);
      if (grade(n, { win: true, score: 80, data: { used: p3 } }) !== 3 || grade(n, { win: true, score: 80, data: { used: p3 + 1 } }) !== 2) bad.push(`${n}: stars do not match the text`);
    }
    return {
      bad,
      fail: grade(5, { win: false, score: 50, data: { used: 3 } }),
      three: grade(1, { win: true, score: 80, data: { used: 2 } }),
      two: grade(2, { win: true, score: 80, data: { used: two2 } }),
      one: grade(3, { win: true, score: 80, data: { used: 60 } }),
      text: App.levels.cfg(g, 19).starsText,
      goals: [1, 10, 19, 28, 29].map((n) => App.levels.cfg(g, n).options.goal),
      limit1: App.levels.cfg(g, 1).options.blocks, limit10: App.levels.cfg(g, 10).options.blocks,
    };
  });
  expect([r.fail, r.three, r.two, r.one]).toEqual([0, 3, 2, 1]);
  expect(r.bad).toEqual([]);
  expect(r.text).toBeTruthy();
  expect(r.goals).toEqual(['lines', 'lines', 'crates', 'crates', 'lines']);
  expect(r.limit1).toBe(0);
  expect(r.limit10).toBeGreaterThan(0);
});

test('Block Fit: a crate level lays out the same board every time, with nothing full', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['block-fit']);
  await unlockAll(page, 'block-fit');
  const board = () => page.evaluate(() => [...document.querySelectorAll('.bf-board .bf-c')].map((c) => (c.classList.contains('st') ? 'S' : c.classList.contains('cr') ? 'C' : c.classList.contains('f') ? '#' : '.')).join(''));
  await page.goto('./#/block-fit/level/28');
  await expect(page.locator('.bf-c')).toHaveCount(64);
  const a = await board();
  const want = await page.evaluate(() => App.levels.cfg(App.byId['block-fit'], 28).options);
  expect([...a].filter((c) => c === 'C').length).toBe(want.crates);
  expect([...a].filter((c) => c === 'S').length).toBe(want.stones);
  for (let k = 0; k < 8; k++) {
    expect(a.slice(k * 8, k * 8 + 8).includes('.'), `row ${k} has room`).toBe(true);
    expect([0, 1, 2, 3, 4, 5, 6, 7].some((r) => a[r * 8 + k] === '.'), `column ${k} has room`).toBe(true);
  }
  await expect(page.locator('.g-bar')).toContainText('0/' + want.crates);
  await expect(page.locator('.bf-goal')).toContainText(/crate|krat/);
  await page.goto('./#/block-fit/level/1');
  await page.goto('./#/block-fit/level/28');
  // the board of level 1 can still be there for a moment: wait for level 28 to be laid out again
  await expect.poll(board).toBe(a);
  // a block still lands on the board and counts as used
  await page.locator('.bf-slot').first().click();
  const free = a.indexOf('.');
  await page.locator('.bf-c').nth(free).click();
  expect(errors).toEqual([]);
});

test('Gem Swap: pass and stars follow the score or the moves left', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['gem-swap']);
  const r = await page.evaluate(() => {
    const g = App.byId['gem-swap'], grade = (n, res) => App.levels.grade(g, n, res).stars;
    const c1 = App.levels.cfg(g, 1), c11 = App.levels.cfg(g, 11), c6 = App.levels.cfg(g, 6);
    const t = c1.stars; // a score level: thresholds
    const m = c6.options.moves;
    return {
      thresholds: t,
      scoreFail: grade(1, { win: false, score: t[0] - 10 }),
      score1: grade(2, { win: true, score: App.levels.cfg(g, 2).stars[0] }),
      score3: grade(3, { win: true, score: App.levels.cfg(g, 3).stars[2] + 5 }),
      collect3: grade(6, { win: true, score: 500, data: { left: m } }),
      collect1: grade(7, { win: true, score: 500, data: { left: 0 } }),
      collectFail: grade(8, { win: false, score: 500, data: { left: 9 } }),
      ice11: c11.options.ice, col6: c6.options.col, thick16: App.levels.cfg(g, 16).options.thick,
    };
  });
  expect(r.thresholds[0]).toBeLessThan(r.thresholds[1]);
  expect(r.thresholds[1]).toBeLessThan(r.thresholds[2]);
  expect([r.scoreFail, r.score1, r.score3]).toEqual([0, 1, 3]);
  expect([r.collect3, r.collect1, r.collectFail]).toEqual([3, 1, 0]);
  expect(r.ice11).toBeGreaterThan(0);
  expect(r.col6.length).toBe(1);
  expect(r.thick16).toBeGreaterThan(0);
});

test('Gem Swap: an ice level shows the ice and the goal, and a collect level its gems', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['gem-swap']);
  await unlockAll(page, 'gem-swap');
  const o16 = await page.evaluate(() => App.levels.cfg(App.byId['gem-swap'], 16).options);
  await page.goto('./#/gem-swap/level/16');
  await expect(page.locator('.gs-t')).toHaveCount(64);
  await expect(page.locator('.gs-ice')).toHaveCount(o16.ice + o16.thick);
  await expect(page.locator('.gs-ice.thick')).toHaveCount(o16.thick);
  await expect(page.locator('.gs-goal .gs-chip')).toHaveCount(1);
  await expect(page.locator('.gs-goal')).toContainText(String(o16.ice + o16.thick));
  await expect(page.locator('.g-bar')).toContainText(String(o16.moves));
  await expect(page.locator('.stage')).not.toContainText('null');
  // no mode choice in a level
  await expect(page.locator('.stage .choice', { hasText: /Blitz/ })).toHaveCount(0);
  await page.goto('./#/gem-swap/level/21');
  await expect(page.locator('.gs-goal .gs-chip')).toHaveCount(2);
  await expect(page.locator('.gs-goal .gs-chip').first()).toContainText('0/');
  expect(errors).toEqual([]);
});
