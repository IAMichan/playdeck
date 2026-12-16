import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Same Page: the setup wizard, the clue giver's secret screen, dragging the pointer with the keyboard and the mouse,
   points by distance, Together and Two teams (with the left/right bonus) and a ranked finish. */

async function open(page, session, settings = {}) {
  await skipIntros(page);
  await page.addInitScript(() => localStorage.setItem('playdeck:sound', 'false'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await loadGames(page, ['same-page']);
  await page.evaluate(([session, settings]) => {
    for (const [k, v] of Object.entries(settings)) App.profile.set('g:same-page:set:' + k, v);
    App.shell.mount(App.byId['same-page'], document.getElementById('app'), session);
    App.shell.current().session.onFinish = (o) => { window.__fin = o; };
  }, [session, settings]);
}

/** The target's middle, as the clue giver sees it. */
const target = (page) => page.evaluate(() => parseFloat(document.querySelector('.smp-zone').style.left));
/** Moves the pointer from 50 to v with the arrow keys (Shift for steps of 10). */
async function aim(page, v) {
  let d = v - 50;
  const dir = d < 0 ? 'ArrowLeft' : 'ArrowRight';
  d = Math.abs(d);
  for (; d >= 10; d -= 10) await page.keyboard.press('Shift+' + dir);
  for (; d > 0; d--) await page.keyboard.press(dir);
}

test('together: wizard, secret target, aim with the keyboard, points and the result', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, { mode: 'solo', seed: 5 }, { names: [], count: 3, mode: 'coop', length: 'short', kind: 'easy' });

  await page.getByLabel('Name of player 1').fill('Ann');
  await page.getByLabel('Name of player 2').fill('Bob');
  const wiz = page.locator('.wiz');
  await expect(wiz.locator('.wiz-count')).toHaveText('Step 1 of 5');
  await wiz.getByRole('button', { name: 'Next' }).click();
  await expect(wiz.locator('.wiz-title')).toHaveText('How do you play?');
  await expect(wiz.getByRole('radio', { name: /^Together/ })).toHaveAttribute('aria-checked', 'true');
  // two teams with 3 players is not allowed
  await wiz.getByRole('radio', { name: /^Two teams/ }).click();
  await wiz.getByRole('button', { name: 'Next' }).click();
  await expect(wiz.locator('.wiz-title')).toHaveText('How do you play?');
  await expect(wiz).toContainText('at least 4 players');
  await wiz.getByRole('radio', { name: /^Together/ }).click();
  await wiz.getByRole('button', { name: 'Next' }).click();
  await expect(wiz.getByRole('radio', { name: /^Short/ })).toContainText('6 turns');
  await wiz.getByRole('button', { name: 'Next' }).click();
  await wiz.getByRole('button', { name: 'Overview' }).click();
  await expect(wiz.locator('.wiz-sum')).toContainText('Ann, Bob, Player 3');
  await page.getByRole('button', { name: "Let's go" }).click();

  const givers = ['Ann', 'Bob', 'Player 3'];
  const aims = [0, 2, 5, 7, 14, 40]; // distance from the middle: 4, 4, 3, 3, 0, 0 points
  let sum = 0;
  for (let turn = 0; turn < 6; turn++) {
    await expect(page.locator('.smp-giver .n')).toHaveText(givers[turn % 3]);
    await page.getByRole('button', { name: /show the target/ }).click();
    await expect(page.locator('.smp-secret .smp-tag')).toHaveText(`Only ${givers[turn % 3]} looks!`);
    if (turn === 0) {
      // another card: the opposites change, and after two swaps the button is gone
      const first = await page.locator('.smp-ends').textContent();
      await page.getByRole('button', { name: /Other card \(2 left\)/ }).click();
      await expect(page.locator('.smp-ends')).not.toHaveText(first);
      await page.getByRole('button', { name: /Other card \(1 left\)/ }).click();
      await expect(page.getByRole('button', { name: /Other card/ })).toHaveCount(0);
      await page.getByLabel('Your clue').fill('soup');
    }
    const t = await target(page);
    expect(t).toBeGreaterThanOrEqual(12.5);
    expect(t).toBeLessThanOrEqual(87.5);
    await page.getByRole('button', { name: 'Hide it and pass the phone' }).click();
    // the guessers never see the target
    await expect(page.locator('.smp-zone')).toHaveCount(0);
    if (turn === 0) await expect(page.locator('.smp-clue')).toHaveText('“soup”');
    const off = aims[turn];
    const v = t + off <= 100 ? t + off : t - off;
    await aim(page, v);
    await expect(page.getByRole('slider')).toHaveAttribute('aria-valuenow', String(v));
    await page.keyboard.press('Enter');
    const pts = off <= 2.5 ? 4 : off <= 7.5 ? 3 : off <= 12.5 ? 2 : 0;
    sum += pts;
    await expect(page.locator('.smp-pts')).toHaveText(pts ? '+' + pts : '0');
    if (turn < 5) await page.getByRole('button', { name: 'Next turn' }).click();
  }
  await page.getByRole('button', { name: 'See the result' }).click();
  const fin = await page.evaluate(() => window.__fin);
  expect(sum).toBe(14);
  expect(fin.text).toContain('14 of 24 points');
  expect(fin.win).toBe(true); // 14 ≥ 2 per turn
  expect(fin.data.streak).toBe(2);
  expect(fin.data.mode).toBe('coop');
  expect(fin.shareGrid).toEqual(['🟥🟥🟧🟧⬜⬜']);
  expect(errors).toEqual([]);
});

test('two teams: players from the shell, the other team calls left or right for a bonus', async ({ page }) => {
  const errors = watchErrors(page);
  const players = ['Ann', 'Bob', 'Cy', 'Dee'].map((name, i) => ({ name, avatar: ['🦊', '🐻', '🐰', '🐼'][i] }));
  await open(page, { mode: 'local', seed: 11, players }, { mode: 'teams', length: 'short', kind: 'hard' });
  await expect(page.locator('.smp-names')).toHaveCount(0);
  await expect(page.locator('.wiz-count')).toHaveText('Step 1 of 4');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Overview' }).click();
  await expect(page.locator('.wiz-sum')).toContainText('Ann, Cy');
  await expect(page.locator('.wiz-sum')).toContainText('Bob, Dee');
  await page.getByRole('button', { name: "Let's go" }).click();

  // Sun: Ann, Cy · Moon: Bob, Dee; 3 turns per team, the teams take turns
  const givers = ['Ann', 'Bob', 'Cy', 'Dee', 'Ann', 'Bob'];
  for (let turn = 0; turn < 6; turn++) {
    await expect(page.locator('.smp-giver .n')).toHaveText(givers[turn]);
    await page.getByRole('button', { name: /show the target/ }).click();
    const t = await target(page);
    await page.getByRole('button', { name: 'Hide it and pass the phone' }).click();
    if (turn === 0) {
      // a bullseye: no left/right question
      await aim(page, t);
      await page.getByRole('button', { name: 'Lock in' }).click();
      await expect(page.locator('.smp-pts')).toHaveText('+4');
    } else {
      // 6 to the left of the middle: 3 points; the other team calls the right side (turn 1) or the wrong one
      await aim(page, t - 6);
      await page.getByRole('button', { name: 'Lock in' }).click();
      await expect(page.getByRole('heading', { name: 'Is the target left or right of the pointer?' })).toBeVisible();
      await page.getByRole('button', { name: turn % 2 ? /Right/ : /Left/ }).click();
      await expect(page.locator('.smp-pts')).toHaveText('+3');
      await expect(page.locator('.smp-res p')).toContainText(turn % 2 ? '+1 bonus point' : 'no bonus');
    }
    if (turn < 5) await page.getByRole('button', { name: 'Next turn' }).click();
  }
  // Sun: 4 + 3 + 3 = 10, plus bonus on Moon's turns 1, 3, 5 = 13 · Moon: 3 + 3 + 3 = 9, no bonus

  await page.getByRole('button', { name: 'See the result' }).click();
  const fin = await page.evaluate(() => window.__fin);
  expect(fin.title).toBe('Team Sun wins!');
  expect(fin.winner).toBe(0);
  expect(fin.ranking).toEqual([0, 2, 1, 3]);
  expect(fin.points).toEqual([13, 9, 13, 9]);
  expect(fin.data.bonus).toBe(3);
  expect(errors).toEqual([]);
});

test('the pointer follows a tap on the scale', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, { mode: 'solo', seed: 3 }, { names: ['A', 'B'], count: 2, mode: 'coop', length: 'short', 'wizard:setup': true });
  await page.getByRole('button', { name: "Let's go" }).click();
  await page.getByRole('button', { name: /show the target/ }).click();
  await page.getByRole('button', { name: 'Hide it and pass the phone' }).click();
  const box = await page.locator('.smp-meter').boundingBox();
  await page.mouse.click(box.x + box.width * 0.25, box.y + box.height / 2);
  const v = Number(await page.getByRole('slider').getAttribute('aria-valuenow'));
  expect(v).toBeGreaterThanOrEqual(24);
  expect(v).toBeLessThanOrEqual(26);
  expect(errors).toEqual([]);
});
