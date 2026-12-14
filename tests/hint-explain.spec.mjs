import { test, expect } from '@playwright/test';
import { skipIntros, watchErrors } from './helpers.mjs';

/* Explained hints (App.hintCoach, js/shell/assist.js): the first tap marks where to look with a nudge, the second
   explains why with the cells that prove it, the third fills it in. Only the first tap counts as a hint. */

const panel = (page) => page.locator('.hx-panel');
const marked = (page, kind) => page.locator(`.board [data-hx="${kind}"]`);
const live = (page) => page.locator('.hx-sr[role=status]');

test('Sudoku: a hint in three taps, counted once, announced and keyboard-driven', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/sudoku');
  const hint = page.locator('.tb-hint');
  await expect(hint).toBeVisible();
  const empty = () => page.locator('.sd.board > div:not(.given)').evaluateAll((els) => els.filter((d) => !d.textContent.trim()).length);
  const e0 = await empty();

  await hint.click(); // 1: where to look
  await expect(panel(page)).toBeVisible();
  await expect(panel(page)).toHaveAttribute('data-stage', '1');
  await expect(panel(page).locator('.hx-text')).toContainText(/Look at/);
  expect(await marked(page, 'zone').count()).toBeGreaterThan(0);
  await expect(marked(page, 'goal')).toHaveCount(0);
  await expect(live(page)).toContainText(/Look at/);
  expect(await page.evaluate(() => App.view.state().hints)).toBe(1);

  await page.locator('body').press('h'); // 2: why
  await expect(panel(page)).toHaveAttribute('data-stage', '2');
  await expect(marked(page, 'goal')).toHaveCount(1);
  const why = await panel(page).locator('.hx-text').textContent();
  expect(why).toMatch(/only|fits|left|missing/);
  await expect(live(page)).toContainText(why.slice(0, 20));
  expect(await empty()).toBe(e0);
  expect(await page.evaluate(() => App.view.state().hints)).toBe(1);

  await panel(page).getByRole('button', { name: 'Fill it in' }).click(); // 3: fill it in
  await expect(panel(page)).toBeHidden();
  await expect(page.locator('.board [data-hx]')).toHaveCount(0);
  expect(await empty()).toBe(e0 - 1);
  expect(await page.evaluate(() => App.view.state().hints)).toBe(1);
  await expect(page.locator('.stat[data-key="mis"] b')).toHaveText('0');

  // a new hint counts again; Close drops it without filling anything
  await hint.click();
  expect(await page.evaluate(() => App.view.state().hints)).toBe(2);
  await panel(page).getByRole('button', { name: 'Close' }).click();
  await expect(panel(page)).toBeHidden();
  expect(await empty()).toBe(e0 - 1);
  expect(errors).toEqual([]);
});

test('Sudoku: a wrong digit comes first, and a move closes an open hint', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./#/sudoku');
  // put a wrong digit in the first open square
  const wrong = await page.evaluate(() => {
    const st = App.profile.get('g:sudoku:save', null);
    const i = st.puzzle.findIndex((x) => !x);
    return { i, d: (st.solution[i] % 9) + 1 };
  });
  await page.locator('.sd.board > div').nth(wrong.i).click();
  await page.locator('body').press(String(wrong.d));
  await page.locator('.tb-hint').click();
  await expect(panel(page).locator('.hx-name')).toHaveText('A mistake');
  await page.locator('.tb-hint').click();
  await expect(page.locator('.sd.board > div').nth(wrong.i)).toHaveAttribute('data-hx', 'goal');
  await page.locator('.tb-hint').click();
  await expect(page.locator('.sd.board > div').nth(wrong.i)).not.toHaveClass(/err/);

  // an open hint closes when the board changes under it
  await page.locator('.tb-hint').click();
  await expect(panel(page)).toBeVisible();
  const open = await page.evaluate(() => App.profile.get('g:sudoku:save', null).grid.findIndex((x) => !x));
  await page.locator('.sd.board > div').nth(open).click();
  // Delete erases like Backspace; Playwright's WebKit on Windows takes Backspace as "go back" and leaves the page
  await page.locator('body').press('Delete');
  const sol = await page.evaluate((i) => App.profile.get('g:sudoku:save', null).solution[i], open);
  await page.locator('body').press(String(sol));
  await expect(panel(page)).toBeHidden();
});

test('Explain hints can be switched off in the game settings: a hint then fills in at once', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./#/sudoku');
  await page.locator('.game-top .icon-btn[aria-label="Game settings"]').click();
  const row = page.getByRole('button', { name: /Explain hints/ });
  await expect(row).toHaveAttribute('aria-pressed', 'true');
  await row.click();
  await expect(row).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => App.profile.get('hintx:sudoku', true))).toBe(false);
  await page.keyboard.press('Escape');
  await expect(page.locator('.modal-bg')).toHaveCount(0);
  const empty = () => page.locator('.sd.board > div:not(.given)').evaluateAll((els) => els.filter((d) => !d.textContent.trim()).length);
  const e0 = await empty();
  await page.locator('.tb-hint').click();
  await expect(panel(page)).toBeHidden();
  expect(await empty()).toBe(e0 - 1);
  expect(await page.evaluate(() => App.view.state().hints)).toBe(1);
});

test('Binairo and Kakuro explain their hints too, in Dutch, at 360 px', async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await skipIntros(page);
  await page.addInitScript(() => localStorage.setItem('playdeck:lang', '"nl"'));
  for (const [id, board] of [['binairo', '.bn.board'], ['kakuro', '.kakuro.board']]) {
    await page.goto('./#/' + id);
    await expect(page.locator(board)).toBeVisible();
    await page.locator('.tb-hint').click();
    await expect(panel(page)).toBeVisible();
    await expect(panel(page).locator('.hx-text')).toContainText(/Kijk|Tel|Vergelijk/);
    await expect(panel(page).getByRole('button', { name: 'Waarom?' })).toBeVisible();
    await panel(page).getByRole('button', { name: 'Waarom?' }).click();
    expect(await marked(page, 'goal').count()).toBeGreaterThan(0);
    await expect(panel(page).getByRole('button', { name: 'Vul het in' })).toBeVisible();
    // no horizontal scroll at 360 px
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    const box = await panel(page).boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
    await panel(page).getByRole('button', { name: 'Vul het in' }).click();
    await expect(panel(page)).toBeHidden();
    expect(await page.evaluate(() => App.view.state().hints)).toBe(1);
  }
  expect(errors).toEqual([]);
});

test('no logical step: the hint says so honestly and offers a plain reveal', async ({ page }) => {
  await skipIntros(page);
  await page.goto('./#/sudoku');
  await expect(page.locator('.sd.board')).toBeVisible();
  // an empty board has no single and no elimination: the finder gives up rather than guess
  expect(await page.evaluate(() => App.byId.sudoku._steps.next(Array(81).fill(0), 9))).toBeNull();
  // the shared helper with a finder that has nothing: an honest message, then the plain reveal on the next tap
  const r = await page.evaluate(() => {
    const cell = document.createElement('div'), board = document.createElement('div');
    board.className = 'board'; board.append(cell); document.body.append(board);
    let applied = 0;
    const ctx = { game: App.byId.sudoku, assist: {}, sfx: { tap() {} }, cleanup() {} };
    const coach = App.hintCoach(ctx, { cell: () => cell, key: () => String(applied), find: () => null, reveal: () => ({ goal: [0], apply: () => { applied++; } }) });
    document.body.append(coach.el);
    const first = coach.hint();
    const out = { first, name: coach.el.querySelector('.hx-name').textContent, text: coach.el.querySelector('.hx-text').textContent,
      btn: coach.el.querySelector('.hx-next').textContent, open: ctx.assist.hintOpen };
    out.second = coach.hint();
    out.applied = applied;
    out.hidden = coach.el.querySelector('.hx-panel').hidden;
    coach.el.remove(); board.remove();
    return out;
  });
  expect(r).toMatchObject({ first: true, name: 'No step found', btn: 'Reveal a square', open: true, second: false, applied: 1, hidden: true });
  expect(r.text).toContain('can’t find a step');
});
