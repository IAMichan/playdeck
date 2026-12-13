import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { allowlist } from './a11y-allowlist.mjs';
import { skipIntros, watchErrors } from './helpers.mjs';

/* The sticker book (js/core/collection.js, js/shell/stickers.js): a sticker per game in three tiers, derived from the
   stats a profile already has, rewards (avatar frames and app colours) by sticker count, the end-screen note and the
   #/stickers screen. Both files load while idle after the start; js/core/profile.js applies the chosen colour and frame
   before the first paint. */

/** A returning player 'Tess' with these stats and level stars (playdeck:p:p1:*), set before the app starts. */
async function seed(page, perGame, levels) {
  await page.addInitScript(([perGame, levels]) => {
    if (sessionStorage.getItem('seeded')) return; // only the first load: a reload keeps what the test changed
    sessionStorage.setItem('seeded', '1');
    const played = Object.values(perGame).reduce((n, x) => n + x.played, 0), wins = Object.values(perGame).reduce((n, x) => n + x.wins, 0);
    localStorage.setItem('playdeck:profiles', JSON.stringify([{ id: 'p1', name: 'Tess', avatar: '🦊', color: '#2B59FF', created: 1 }]));
    localStorage.setItem('playdeck:activeProfile', JSON.stringify('p1'));
    localStorage.setItem('playdeck:p:p1:stats', JSON.stringify({ played, wins, xp: 100, perGame, cats: {}, modes: {} }));
    Object.entries(levels || {}).forEach(([id, d]) => localStorage.setItem('playdeck:p:p1:lv:' + id, JSON.stringify(d)));
  }, [perGame, levels]);
}
/** js/core/collection.js is not part of the startup: it loads while idle (App.loadStickers in js/core/loader.js). */
const ready = (page) => page.waitForFunction(() => window.App && App.collection && App.games && App.games.length);
/** Holds back js/core/collection.js until the returned function is called, as on a slow first start. */
async function holdCollection(page) {
  let open;
  const gate = new Promise((r) => { open = r; });
  await page.route(/\/js\/core\/collection\.js$/, async (route) => { await gate; await route.continue(); });
  return open;
}
/** n level stars entries: levels 1..n cleared with one star. */
const cleared = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 1]));

test('a round gives bronze, a win silver, and gold takes 10 wins or 15 levels', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/');
  await ready(page);
  const r = await page.evaluate(() => {
    const C = App.collection, PR = App.progress;
    const plain = App.games.find((g) => !C.hasLevels(g) && g.score), lv = App.byId.sudoku;
    const play = (g, win) => PR.record({ game: g.id, mode: 'solo', win, score: 1, hints: 0, options: {} }).stickers;
    const first = play(plain, false), second = play(plain, true), again = play(plain, true);
    const wins = [];
    for (let i = 0; i < 8; i++) wins.push(play(plain, true));
    const levelsBefore = C.tier(lv);
    App.profile.set('lv:sudoku', Object.fromEntries(Array.from({ length: 14 }, (_, i) => [i + 1, 2])));
    const fourteen = C.tier(lv);
    App.profile.set('lv:sudoku', Object.fromEntries(Array.from({ length: 15 }, (_, i) => [i + 1, 2])));
    const fifteen = C.tier(lv);
    return {
      first: first && first.got[0] && { tier: first.got[0].tier, was: first.got[0].was, game: first.got[0].game.id },
      second: second && second.got[0] && { tier: second.got[0].tier, was: second.got[0].was }, again,
      gold: wins.filter(Boolean).map((x) => x.got[0] && x.got[0].tier), plain: plain.id, hasLevels: C.hasLevels(lv),
      levelsBefore, fourteen, fifteen, count: C.state().count, total: C.state().total, games: App.games.length,
    };
  });
  expect(r.first).toEqual({ tier: 1, was: 0, game: r.plain }); // bronze: played a round
  expect(r.second).toEqual({ tier: 2, was: 1 }); // silver: won a round
  expect(r.again).toBeNull(); // nothing new: no note
  expect(r.gold).toEqual([3]); // gold at the 10th win, announced once
  expect(r.hasLevels).toBe(true);
  expect([r.levelsBefore, r.fourteen, r.fifteen]).toEqual([0, 2, 3]); // a game with levels: gold at 15 cleared
  expect(r.count).toBe(2);
  expect(r.total).toBe(r.games); // one sticker per game, new games included
  expect(errors).toEqual([]);
});

test('a returning player starts with the stickers they earned, without a pile of announcements', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await seed(page, { snake: { played: 3, wins: 0 }, chess: { played: 4, wins: 2 } }, { sudoku: cleared(16) });
  await page.goto('./#/');
  await ready(page);
  const r = await page.evaluate(() => {
    const C = App.collection, st = C.state();
    const tiers = Object.fromEntries(st.games.filter((x) => x.tier).map((x) => [x.game.id, x.tier]));
    const prog = App.progress.record({ game: 'snake', mode: 'solo', win: false, score: 3, hints: 0, options: {} });
    return { tiers, count: st.count, stickers: prog.stickers, seen: App.profile.get('stickers').seen };
  });
  expect(r.tiers).toEqual({ snake: 1, chess: 2, sudoku: 3 });
  expect(r.count).toBe(3);
  expect(r.stickers).toBeNull(); // the old stickers were not announced as new
  expect(r.seen).toEqual({ snake: 1, chess: 2, sudoku: 3 });
  // the card on the home screen
  await expect(page.locator('.stk-card')).toContainText(/3 \/ \d+ stickers · next reward at 5/);
  expect(errors).toEqual([]);
});

test('the end screen shows the new sticker, and an unlock is celebrated and can be used at once', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page, { chess: { played: 1, wins: 0 }, checkers: { played: 1, wins: 0 }, sudoku: { played: 1, wins: 0 }, minesweeper: { played: 1, wins: 0 } });
  await page.goto('./#/');
  await ready(page);
  await page.waitForFunction(() => App.shell.stickerNote); // js/shell/stickers.js, loaded while idle
  await page.evaluate(() => App.shell.finish(App.byId.snake, { session: {}, mode: 'solo', seed: 7, restart() {} }, { win: true, score: 20, options: {} }, { played() {}, home() {} }));
  const note = page.locator('.stk-note');
  await expect(note).toContainText('New sticker: Snake · Silver');
  await expect(note).toContainText('Unlocked: Ring frame');
  await expect(note).toContainText('5 of ');
  await expect(note).toHaveClass(/unlock/);
  await page.waitForTimeout(1300);
  await expect(page.locator('canvas.confetti')).toHaveCount(0); // reduced motion: no confetti
  await note.getByRole('button', { name: 'Use it' }).click();
  await expect(note.getByRole('button', { name: 'In use' })).toBeDisabled();
  expect(await page.evaluate(() => App.collection.chosen('frame'))).toBe('ring');
  // the end-screen button opens the sticker book
  await note.getByRole('button', { name: 'Sticker book' }).click();
  await expect(page).toHaveURL(/#\/stickers$/);
  await expect(page.locator('.stk-cat').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('a reward applies its colour and frame, only once unlocked, and survives a reload', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  // ten stickers: the ring frame (5) and the mint colour (10) are unlocked, the dotted frame (15) is not
  const perGame = Object.fromEntries(['chess', 'checkers', 'sudoku', 'minesweeper', 'snake', 'mill', 'binairo', 'nonogram', 'kakuro', 'solitaire'].map((id) => [id, { played: 1, wins: 0 }]));
  await seed(page, perGame);
  await page.goto('./#/stickers');
  await ready(page);
  await expect(page.locator('.stk-head')).toContainText('Next reward at 15 stickers: Dotted frame');
  const mint = page.getByRole('button', { name: /Mint colour/ });
  await expect(mint).toHaveAttribute('aria-pressed', 'false');
  await mint.click();
  await expect(page.getByRole('button', { name: /Mint colour/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'mint');
  // a locked reward says what it takes and changes nothing
  const dots = page.getByRole('button', { name: /Dotted frame/ });
  await expect(dots).toHaveAttribute('aria-disabled', 'true');
  await expect(dots).toContainText('At 15 stickers');
  await dots.dispatchEvent('click'); // aria-disabled: Playwright would wait for it to become enabled
  await expect(page.locator('#toasts')).toContainText('Collect 15 stickers to unlock this.');
  expect(await page.evaluate(() => App.collection.choose('frame', 'dots'))).toBe(false);
  await page.getByRole('button', { name: /Ring frame/ }).click();
  const r = await page.evaluate(() => ({ hi: getComputedStyle(document.documentElement).getPropertyValue('--hi').trim(), mint: getComputedStyle(document.documentElement).getPropertyValue('--acc-mint').trim(), frame: App.collection.chosen('frame') }));
  expect(r.hi).toBe(r.mint);
  expect(r.frame).toBe('ring');
  // after a reload: the colour before anything draws, the frame on the avatar of the home screen and the profile
  await page.goto('./#/');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'mint');
  await expect(page.locator('.me-chip .avatar')).toHaveClass(/fr-ring/);
  await page.goto('./#/profile');
  await expect(page.locator('.pf-av .avatar')).toHaveClass(/fr-ring/);
  // the profile links to the sticker book
  await page.locator('.stk-card').click();
  await expect(page).toHaveURL(/#\/stickers$/);
  // another player on this device has their own colour (none)
  await page.evaluate(() => { const p = App.profile.add('Bo'); App.profile.setActive(p.id); });
  await expect(page.locator('html')).not.toHaveAttribute('data-accent', /.+/);
  expect(errors).toEqual([]);
});

test('the sticker book renders per category, opens a game, and passes the accessibility check', async ({ page, baseURL }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  const home = new URL(baseURL).hostname; // the site under test: localhost here, the live host in the live run
  await page.route((url) => url.hostname !== home, (route) => route.abort());
  await seed(page, { chess: { played: 3, wins: 1 }, snake: { played: 2, wins: 0 } }, { sudoku: cleared(15) });
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('./#/stickers');
    await ready(page);
    await expect(page.locator('.stk-cat').first()).toBeVisible();
    const cats = await page.evaluate(() => Object.keys(App.CATS).filter((c) => App.games.some((g) => g.cat === c)).length);
    // a book: the cover, one page or more per category (nine stickers a page) and the rewards at the back
    expect(await page.evaluate(() => new Set([...document.querySelectorAll('.stk-cat')].map((e) => e.dataset.cat)).size)).toBe(cats);
    expect(await page.locator('.bk-page.stk-cat .stk').evaluateAll((l) => Math.max(...[...new Set(l.map((e) => e.closest('.bk-page')))].map((p) => p.querySelectorAll('.stk').length)))).toBeLessThanOrEqual(9);
    await expect(page.locator('.bk-page').first()).toHaveClass(/bk-cover/);
    await expect(page.locator('.bk-page').last()).toHaveClass(/stk-rewards/);
    await expect(page.locator('.stk')).toHaveCount(await page.evaluate(() => App.games.length));
    // a tier is a name next to its colour, a locked sticker says how to earn it
    await expect(page.locator('.stk.t3', { hasText: 'Sudoku' })).toContainText('Gold');
    await expect(page.locator('.stk.t2', { hasText: 'Chess' })).toContainText('Silver');
    await expect(page.locator('.stk.t1', { hasText: 'Snake' })).toContainText('Bronze');
    await expect(page.locator('.stk.off').first()).toContainText('Play a round');
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const bad = violations.filter((v) => !allowlist.some((a) => a.rule === v.id && (a.where === '*' || a.where === 'screen:stickers')));
    expect(bad.map((v) => v.id + ': ' + v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')), scheme).toEqual([]);
  }
  // 360 px wide: nothing runs past the edge
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('./#/stickers');
  await expect(page.locator('.stk').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  // the index tabs and the arrows turn the pages
  await expect(page.locator('.bk-where')).toHaveText('Cover');
  await page.locator('.bk-next').click();
  await expect(page.locator('.bk-where')).toHaveText(/^Page 1 of \d+$/);
  await page.locator('.bk-tab', { hasText: 'Rewards' }).click();
  await expect(page.locator('.bk-tab', { hasText: 'Rewards' })).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('.bk-next')).toBeDisabled();
  // tapping a sticker opens its card: what each tier takes, then Play opens the game
  await page.locator('.stk-btn[data-warm="chess"]').click();
  const card = page.getByRole('dialog');
  await expect(card).toContainText('Chess');
  await expect(card.locator('.bk-steps li.done')).toHaveCount(2); // silver: bronze and silver ticked off
  await expect(card).toContainText(/Gold(Clear 15 levels|Win 10 rounds)/);
  await card.getByRole('button', { name: 'Play' }).click();
  await expect(page).toHaveURL(/#\/chess$/);
  // back in the book: it opens on the page you left
  await page.goto('./#/stickers');
  await expect(page.locator('.bk-tab[aria-current]')).toContainText('Board');
  expect(errors).toEqual([]);
});

test('collecting achievements are earned from the stickers', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./#/');
  await ready(page);
  const r = await page.evaluate(() => {
    const ids = ['stk10', 'stk25', 'stkset', 'stkgold'];
    const all = App.progress.allAchievements().filter((a) => ids.includes(a.id)).map((a) => a.id);
    const cat = 'cards', inCat = App.games.filter((g) => g.cat === cat);
    inCat.forEach((g) => App.progress.record({ game: g.id, mode: 'solo', win: false, score: null, hints: 0, options: {} }));
    const got = App.progress.unlocked();
    return { all, set: !!got.stkset, fan: !!got.stk10 === inCat.length >= 10, gold: !!got.stkgold };
  });
  expect(r.all.sort()).toEqual(['stk10', 'stk25', 'stkgold', 'stkset']);
  expect(r.set).toBe(true); // every card game played: a full set
  expect(r.fan).toBe(true);
  expect(r.gold).toBe(false);
});

test('a round finished before the sticker code loads still earns its sticker, rewards and achievement', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  // nine stickers already seen: the tenth unlocks the mint colour and the 'Sticker fan' achievement
  const ids = ['chess', 'checkers', 'sudoku', 'minesweeper', 'mill', 'binairo', 'nonogram', 'kakuro', 'solitaire'];
  await seed(page, Object.fromEntries(ids.map((id) => [id, { played: 1, wins: 0 }])));
  await page.addInitScript((ids) => {
    if (!localStorage.getItem('playdeck:p:p1:stickers')) localStorage.setItem('playdeck:p:p1:stickers', JSON.stringify({ seen: Object.fromEntries(ids.map((id) => [id, 1])), n: 9, frame: null, theme: null }));
  }, ids);
  const open = await holdCollection(page);
  await page.goto('./#/', { waitUntil: 'domcontentloaded' }); // the held script holds back the load event
  await page.waitForFunction(() => window.App && App.ready && App.shell && App.shell.render);
  await page.evaluate(() => App.ready);
  const early = await page.evaluate(() => {
    const prog = App.progress.record({ game: 'snake', mode: 'solo', win: true, score: 5, hints: 0, options: {} });
    return { loaded: !!App.collection, stickers: prog.stickers, early: App.progress.early, ach: !!App.progress.unlocked().stk10 };
  });
  expect(early).toEqual({ loaded: false, stickers: undefined, early: ['snake'], ach: false });
  open();
  await ready(page);
  const r = await page.evaluate(() => ({
    tier: App.collection.tier(App.byId.snake), count: App.collection.state().count, seen: App.profile.get('stickers'),
    ach: !!App.progress.unlocked().stk10, early: App.progress.early, choose: App.collection.choose('theme', 'mint'),
  }));
  expect(r.tier).toBe(2); // silver: the early win counts
  expect(r.count).toBe(10);
  expect(r.seen.seen.snake).toBe(2);
  expect(r.seen.n).toBe(10);
  expect(r.ach).toBe(true); // 'Sticker fan', earned by the early round
  expect(r.early).toBeNull();
  expect(r.choose).toBe(true); // the mint colour it unlocked can be used
  // announced once js/shell/stickers.js is in
  await expect(page.locator('#toasts')).toContainText('Achievement: Sticker fan');
  await expect(page.locator('#toasts')).toContainText('New sticker: Snake · Silver');
  await expect(page.locator('#toasts')).toContainText('Unlocked: Mint colour');
  // and the home card appears
  await expect(page.locator('.stk-card')).toContainText(/10 \/ \d+ stickers/);
  expect(errors).toEqual([]);
});

test('the chosen colour and frame apply on reload before the sticker code loads, and follow the active profile', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await seed(page, { chess: { played: 1, wins: 0 } });
  await page.addInitScript(() => {
    if (!localStorage.getItem('playdeck:p:p1:stickers')) localStorage.setItem('playdeck:p:p1:stickers', JSON.stringify({ seen: { chess: 1 }, n: 1, frame: 'ring', theme: 'coral' }));
    // what <html> has when the document is parsed, before the first paint
    document.addEventListener('DOMContentLoaded', () => { window.accentAtParse = document.documentElement.dataset.accent || null; });
  });
  await holdCollection(page); // never released: everything below runs without js/core/collection.js
  // the held script holds back the load event
  for (const go of [() => page.goto('./#/', { waitUntil: 'domcontentloaded' }), () => page.reload({ waitUntil: 'domcontentloaded' })]) {
    await go();
    await expect(page.locator('.me-chip .avatar')).toHaveClass(/fr-ring/);
    const r = await page.evaluate(() => ({ parse: window.accentAtParse, loaded: !!App.collection, hi: getComputedStyle(document.documentElement).getPropertyValue('--hi').trim(), coral: getComputedStyle(document.documentElement).getPropertyValue('--acc-coral').trim() }));
    expect(r).toEqual({ parse: 'coral', loaded: false, hi: r.coral, coral: r.coral });
  }
  // another player has the default colour, and switching back brings it back
  await page.evaluate(() => { const p = App.profile.add('Bo'); App.profile.setActive(p.id); });
  await expect(page.locator('html')).not.toHaveAttribute('data-accent', /.+/);
  await page.evaluate(() => App.profile.setActive('p1'));
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'coral');
  expect(errors).toEqual([]);
});
