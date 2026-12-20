import { expect, test } from '@playwright/test';
import { skipIntros, watchErrors } from './helpers.mjs';

/* Rewards for levels (js/core/progress.js): every level gives an avatar, a frame, an app colour, a title or a streak
   shield; a shield saves the daily streak on a missed day; the first win of the day gives extra XP. The end screen
   shows what a new level unlocked (js/shell/results.js) and the profile has a Levels tab (js/shell/screens.js). */

/** A returning player 'Tess' with this much XP and these stats (playdeck:p:p1:*), set before the app starts. */
async function seed(page, stats) {
  await page.addInitScript((stats) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('playdeck:profiles', JSON.stringify([{ id: 'p1', name: 'Tess', avatar: '🦊', color: '#2B59FF', created: 1 }]));
    localStorage.setItem('playdeck:activeProfile', JSON.stringify('p1'));
    localStorage.setItem('playdeck:p:p1:stats', JSON.stringify(Object.assign({ played: 10, wins: 5, perGame: {}, cats: {}, modes: {} }, stats)));
  }, stats);
}
const ready = (page) => page.waitForFunction(() => window.App && App.progress && App.games && App.games.length);

test('every level up to 28 gives something, and the level-up returns what it unlocked', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await seed(page, { xp: 0 });
  await page.goto('./#/');
  await ready(page);
  const r = await page.evaluate(() => {
    const PR = App.progress;
    const empty = [];
    for (let l = 2; l <= 28; l++) if (!PR.rewardsAt(l).length) empty.push(l);
    // from 50 XP past level 2 (60 XP)
    App.profile.set('stats', Object.assign(PR.stats(), { xp: 50 }));
    const g = App.games.find((x) => x.score);
    const res = PR.record({ game: g.id, mode: 'solo', win: true, score: 1, hints: 0, options: {} });
    return {
      empty, levels: [res.before.level, res.after.level], firstWin: res.firstWin,
      rewards: res.rewards.map((x) => x.kind + ':' + x.id), next: res.next && res.next.level,
      bear: PR.rewardOpen('avatar', '🐻'), cosmic: PR.rewardOpen('frame', 'cosmic'),
      useLocked: PR.useReward('frame', 'cosmic'), useOpen: PR.useReward('frame', null) && PR.useReward('avatar', '🐻') && App.profile.active().avatar === '🐻' && PR.useReward('frame', 'ring') === false && (App.profile.set('stats', Object.assign(PR.stats(), { xp: 200 })), PR.useReward('frame', 'double')), frame: App.profile.look('frame'),
      second: PR.record({ game: g.id, mode: 'solo', win: true, score: 1, hints: 0, options: {} }).firstWin,
    };
  });
  expect(r.empty).toEqual([]);
  expect(r.firstWin).toBe(30); // 10 + 15 for the win + 30 for the first win of the day
  expect(r.levels).toEqual([1, 2]);
  expect(r.rewards).toEqual(['avatar:🐻']);
  expect(r.next).toBe(3);
  expect([r.bear, r.cosmic, r.useLocked, r.useOpen, r.frame]).toEqual([true, false, false, true, 'double']);
  expect(r.second).toBe(0); // only the first win of the day
  expect(errors).toEqual([]);
});

test('a streak shield saves the daily streak on a missed day, and is used up', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  // level 8 (1680 XP): two shields (levels 4 and 8); last daily two days ago, so yesterday was missed
  await seed(page, { xp: 1700, streak: 5, bestStreak: 5, daily: 5 });
  await page.goto('./#/');
  await ready(page);
  const r = await page.evaluate(() => {
    const PR = App.progress, d = new Date(); d.setDate(d.getDate() - 2);
    App.profile.set('stats', Object.assign(PR.stats(), { lastDaily: App.today(d) }));
    const before = PR.streakState(PR.stats());
    const g = PR.dailyGames()[0];
    const res = PR.record({ game: g.id, mode: 'daily', win: true, score: 1, hints: 0, options: {} });
    return { before, streak: res.streak, used: res.shieldUsed, left: PR.shieldsLeft(), current: PR.currentStreak() };
  });
  expect(r.before).toEqual({ streak: 5, shields: 2, missed: 1 });
  expect([r.streak, r.used, r.left, r.current]).toEqual([6, 1, 1, 6]);

  // three missed days with one shield left: the streak is gone
  const lost = await page.evaluate(() => {
    const PR = App.progress, d = new Date(); d.setDate(d.getDate() - 4);
    App.profile.set('stats', Object.assign(PR.stats(), { lastDaily: App.today(d) }));
    return PR.currentStreak();
  });
  expect(lost).toBe(0);
  expect(errors).toEqual([]);
});

test('the profile Levels tab shows shields, locked rewards and the road; using one applies it', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await seed(page, { xp: 1700 }); // level 8
  await page.goto('./#/profile/levels');
  await expect(page.locator('.rw-guard')).toContainText(/2 (streak shields|reeksschilden)/);
  await expect(page.locator('.rw-step.next')).toHaveCount(1);
  await expect(page.locator('.rw-step.next .rw-lv')).toHaveText('9');
  // the bear (level 2) is open, the cow (level 9) is locked
  const bear = page.locator('.rw-opt').filter({ has: page.locator('.avatar') }).nth(16);
  await expect(bear).not.toHaveClass(/locked/);
  await bear.click();
  await expect.poll(() => page.evaluate(() => App.profile.active().avatar)).toBe('🐻');
  await expect(page.locator('.rw-opt.locked').first()).toBeVisible();
  // the berry colour (level 6) applies to the whole app
  await page.locator('.rw-opt', { has: page.locator('.rw-theme[style*="berry"]') }).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.accent)).toBe('berry');
  expect(errors).toEqual([]);
});

test('choosing a look in the Levels tab keeps your place on the page and shows what changed', async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 390, height: 700 });
  await skipIntros(page);
  await seed(page, { xp: 1700 }); // level 8: the double frame (level 3) is open, the flame frame (level 10) is locked
  await page.goto('./#/profile/levels');
  const flame = page.locator('.rw-opt[data-kind="frame"][data-rw="flame"]');
  await expect(flame).toHaveClass(/locked/);
  await expect(page.locator('.rw-group-h .rw-count').nth(1)).toHaveText(/^2 (of|van) \d+/); // no frame and the double frame
  const double = page.locator('.rw-opt[data-kind="frame"][data-rw="double"]');
  await double.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  expect(before).toBeGreaterThan(100);
  await double.click();
  await expect(page.locator('.rw-opt[data-kind="frame"][data-rw="double"]')).toHaveClass(/\bon\b/);
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(4);
  await expect(page.locator('.rw-opt[data-kind="frame"][data-rw="double"]')).toBeFocused();
  await expect(page.locator('.rw-look-row.changed')).toContainText(/Double frame|Dubbel kader/);
  // a locked option says what unlocks it and changes nothing
  await page.locator('.rw-opt[data-kind="frame"][data-rw="flame"]').dispatchEvent('click'); // aria-disabled: Playwright would not click it
  await expect.poll(() => page.evaluate(() => App.profile.look('frame'))).toBe('double');
  expect(errors).toEqual([]);
});
