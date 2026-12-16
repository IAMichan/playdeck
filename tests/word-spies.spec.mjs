import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Word Spies duo on two devices, over App.net.loopback(): the host is mounted by the shell,
   the guest is a second game instance on the same page with its own context.
   Checks: the hint goes across, a tap counts against the hint giver's key, the turn passes,
   and loss and win agree on both sides, plus rematch and leaving. */
test('Word Spies duo: hint, tap, turn, lose, win and leave', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['word-spies']);
  await page.evaluate(() => {
    const game = App.byId['word-spies'];
    const [a, b] = App.net.loopback();
    App.shell.mount(game, document.getElementById('app'), { mode: 'nearby', net: a, host: true, seed: 4242, opponent: 'Guest', opponentAvatar: '🙂' });
    const div = document.createElement('div');
    div.id = 'guest';
    document.body.appendChild(div);
    window.__finB = null;
    const ctx = App.makeContext(game, div, {
      session: { mode: 'nearby', net: b, host: false, seed: 4242, opponent: 'Host', opponentAvatar: '🙂' },
      restart() {}, home() {}, played() {},
      finish(o) { window.__finB = o; },
    });
    window.__ctxB = ctx;
    game.mount(div, ctx);
  });
  const host = page.locator('#app .ws.duo'), guest = page.locator('#guest .ws.duo');
  const left = (side) => side.locator('.ws-team').first().locator('.left');
  const state = () => page.evaluate(() => document.querySelector('#app .ws.duo').ws.state);
  const keys = () => page.evaluate(() => document.querySelector('#app .ws.duo').ws.board.keys);
  const tap = (side, i) => page.evaluate(([sel, i]) => { const c = document.querySelectorAll(sel + ' .ws.duo .ws-card')[i]; c.click(); c.click(); }, [side, i]);
  const clue = (side, word) => page.evaluate(([sel, word]) => {
    const w = document.querySelector(sel + ' .ws.duo');
    w.querySelector('.ws-input').value = word;
    w.querySelector('.ws-send .btn').click();
  }, [side, word]);
  const clearModals = () => page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));

  await expect(guest.locator('.ws-panel')).toContainText('Waiting for the hint from Host');
  await expect(host.locator('.ws-input')).toBeVisible();
  await expect(left(host)).toHaveText('15');

  // round 0: the host gives a hint, the guest finds an agent of the host's key, then a bystander
  let [A, B] = await keys();
  await clue('#app', 'zebrafish');
  await expect(guest.locator('.ws-hint')).toHaveText('zebrafish');
  await expect(host.locator('.ws-panel')).toContainText('Guest is guessing');
  const agentA = A.indexOf('a');
  await tap('#guest', agentA);
  await expect(left(host)).toHaveText('14');
  await expect(left(guest)).toHaveText('14');
  await expect(host.locator('.ws-card').nth(agentA)).toHaveClass(/found/);
  await expect(guest.locator('.ws-card').nth(agentA)).toHaveClass(/found/);
  const byA = A.findIndex((c, i) => c === 'n' && B[i] === 'n');
  await tap('#guest', byA);
  await expect(guest.locator('.ws-card').nth(byA)).toHaveClass(/by0/);
  expect((await state()).g).toBe(1); // turn passed to the guest
  await expect(guest.locator('.ws-input')).toBeVisible();
  await expect(host.locator('.ws-panel')).toContainText('Waiting for the hint from Guest');

  // the guest gives a hint, the host taps a traitor of the guest's key: both lose
  await clue('#guest', 'quartz');
  await expect(host.locator('.ws-hint')).toHaveText('quartz');
  await tap('#app', B.indexOf('x'));
  await expect(page.locator('.modal h2')).toHaveText('Mission failed');
  await expect.poll(() => page.evaluate(() => window.__finB && window.__finB.win)).toBe(false);

  // rematch from the host's end screen, then win by finding all 15 agents
  await page.getByRole('button', { name: 'Another round' }).click();
  await expect.poll(() => page.evaluate(() => document.querySelector('#guest .ws.duo').ws.round)).toBe(1);
  await expect(left(guest)).toHaveText('15');
  [A, B] = await keys();
  await clue('#app', 'nebula');
  await expect(guest.locator('.ws-hint')).toHaveText('nebula');
  for (let i = 0; i < 25; i++) if (A[i] === 'a') await tap('#guest', i);
  await expect.poll(async () => (await state()).g).toBe(1); // all host agents found: the guest gives hints
  await expect(left(host)).toHaveText('6');
  await clue('#guest', 'harbor');
  await expect(host.locator('.ws-hint')).toHaveText('harbor');
  for (let i = 0; i < 25; i++) if (B[i] === 'a' && A[i] !== 'a') await tap('#app', i);
  await expect(page.locator('.modal h2')).toHaveText('You found them all');
  await expect.poll(() => page.evaluate(() => window.__finB && window.__finB.win)).toBe(true);
  await clearModals();

  // the host leaves: the guest stops with a message
  await page.evaluate(() => App.shell.go('#/'));
  await expect(guest.locator('.ws-panel')).toContainText('has left the game');
  expect(errors).toEqual([]);
});

/* Word Spies on one device: the starting team has 9 agents, no number or hint word to enter, guessing has no limit
   but needs one guess before stopping, revealing the other team's last agent makes them win, and the optional key
   link opens the same key on another phone. */
test('Word Spies one device: starting team, unlimited guessing, the other team\'s last agent and the key link', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['word-spies']);
  await page.evaluate(() => {
    App.shell.mount(App.byId['word-spies'], document.getElementById('app'), { mode: 'local', seed: 777, onFinish: (o) => { window.__fin = o; },
      players: [['Ann', '🙂'], ['Bob', '😎'], ['Cas', '🐱'], ['Dee', '🦊']].map(([name, avatar]) => ({ name, avatar, local: true })) });
  });
  const ws = page.locator('#app .ws');
  await ws.getByRole('button', { name: 'Start' }).click();
  // the key: read it from the handler modal
  await ws.getByRole('button', { name: 'Key', exact: true }).click();
  await page.locator('.modal').getByRole('button', { name: 'Show key' }).click();
  const key = await page.$$eval('.modal .ws-key .ws-card', (els) => els.map((e) => (e.className.match(/k-(\w)/) || [])[1]));
  const words = await page.$$eval('.modal .ws-key .ws-card', (els) => els.map((e) => e.textContent));
  await page.locator('.modal').getByRole('button', { name: 'Hide key' }).click();
  const red = key.filter((k) => k === 'r').length, blue = key.filter((k) => k === 'b').length;
  const first = red === 9 ? 'r' : 'b';
  const firstName = first === 'r' ? 'Team Red' : 'Team Blue', secondName = first === 'r' ? 'Team Blue' : 'Team Red';
  expect([red, blue].sort()).toEqual([8, 9]);
  await expect(ws.locator('.ws-team.on .first')).toHaveText('starts');
  await expect(ws.locator('.ws-panel .ws-turn')).toHaveText(firstName + ' is up');

  // the key on a phone: only a QR code on the shared screen
  await ws.getByRole('button', { name: 'Key on phone' }).click();
  await expect(page.locator('.modal .qr-box')).toBeVisible();
  await expect(page.locator('.modal .ws-card')).toHaveCount(0);
  await page.locator('.modal').getByRole('button', { name: 'Done' }).click();

  // nothing to enter: the team guesses at once, and can pass at any moment
  await expect(ws.locator('.ws-panel input')).toHaveCount(0);
  const pass = ws.locator('.ws-acts .ws-act').nth(1);
  await expect(pass).toHaveAccessibleName('Pass turn to ' + secondName);
  await expect(pass).toBeEnabled(); // passing works at any moment, also before a guess
  // the words are bigger: a short word on a phone-sized grid is at least 15px
  expect(await page.evaluate(() => Math.max(...[...document.querySelectorAll('#app .ws > .ws-grid .ws-card')].map((c) => parseFloat(getComputedStyle(c).fontSize))))).toBeGreaterThanOrEqual(15);
  await expect(ws.locator('.ws-panel')).not.toContainText('null');
  const tap = (i) => page.evaluate((i) => { const c = document.querySelectorAll('#app .ws > .ws-grid .ws-card')[i]; c.click(); c.click(); }, i);
  const mine = key.map((k, i) => (k === first ? i : -1)).filter((i) => i >= 0);
  for (const i of mine.slice(0, 8)) await tap(i); // no limit: still guessing after 8
  await expect(ws.locator('.ws-panel .ws-turn')).toHaveText(firstName + ' is up');
  await pass.click();
  await expect(ws.locator('.ws-panel .ws-turn')).toHaveText(secondName + ' is up');
  await expect(ws.locator('.ws-log li')).toHaveCount(2); // turn 1, and "no turns yet" for the other team

  // a wrong word does not pass the turn by itself: the board waits until someone taps Pass turn
  const bystander = key.indexOf('n');
  await tap(bystander);
  await expect(ws.locator('.ws-panel .ws-turn')).toHaveText('A bystander: turn over.');
  await expect(ws.locator('.ws-act.go')).toHaveCount(1);
  // a turned bystander is faded but its word stays readable (no line through it)
  expect(await page.evaluate((i) => { const c = document.querySelectorAll('#app .ws > .ws-grid .ws-card')[i]; return [+getComputedStyle(c).opacity < 1, getComputedStyle(c.querySelector('span')).textDecorationLine]; }, bystander)).toEqual([true, 'none']);
  await expect(page.locator('#app .ws > .ws-grid .ws-card:not(.rev)').first()).toBeDisabled();
  await ws.locator('.ws-acts .ws-act').nth(1).click();
  await expect(ws.locator('.ws-panel .ws-turn')).toHaveText(firstName + ' is up');
  // passing without a guess is fine too: there and back
  await ws.locator('.ws-acts .ws-act').nth(1).click();
  await expect(ws.locator('.ws-panel .ws-turn')).toHaveText(secondName + ' is up');
  await ws.locator('.ws-acts .ws-act').nth(1).click();
  await expect(ws.locator('.ws-panel .ws-turn')).toHaveText(firstName + ' is up');
  // the first team hands the turn back with one wrong word, so the second team is up again
  await tap(key.indexOf('n', bystander + 1));
  await ws.locator('.ws-acts .ws-act').nth(1).click();
  await expect(ws.locator('.ws-panel .ws-turn')).toHaveText(secondName + ' is up');

  // the second team reveals the first team's last agent: the first team wins
  await tap(mine[8]);
  await expect.poll(() => page.evaluate(() => window.__fin && window.__fin.title)).toBe(firstName + ' wins');

  // the key link on another phone shows the same key
  await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
  await page.goto('./#/word-spies/key/' + first + '.' + key.join('') + '.' + words.map(encodeURIComponent).join('~'));
  await expect(page.locator('.ws-key .ws-card')).toHaveCount(25);
  expect(await page.$$eval('.ws-key .ws-card', (els) => els.map((e) => (e.className.match(/k-(\w)/) || [])[1]))).toEqual(key);
  expect(await page.$$eval('.ws-key .ws-card', (els) => els.map((e) => e.textContent))).toEqual(words);
  await expect(page.locator('.ws-panel .ws-turn')).toHaveText(firstName + ' starts');
  expect(errors).toEqual([]);
});

/* Duo: when the 9 turns are used up, sudden death starts: no hints, a tap is checked on the partner's key,
   and a bystander loses. */
test('Word Spies duo: sudden death after 9 turns', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./');
  await loadGames(page, ['word-spies']);
  await page.evaluate(() => {
    const game = App.byId['word-spies'];
    const [a, b] = App.net.loopback();
    App.shell.mount(game, document.getElementById('app'), { mode: 'nearby', net: a, host: true, seed: 99, opponent: 'Guest', opponentAvatar: '🙂' });
    const div = document.createElement('div');
    div.id = 'guest';
    document.body.appendChild(div);
    const ctx = App.makeContext(game, div, { session: { mode: 'nearby', net: b, host: false, seed: 99, opponent: 'Host', opponentAvatar: '🙂' }, restart() {}, home() {}, played() {}, finish() {} });
    game.mount(div, ctx);
  });
  const sel = ['#app', '#guest'];
  const state = () => page.evaluate(() => document.querySelector('#app .ws.duo').ws.state);
  const [A, B] = await page.evaluate(() => document.querySelector('#app .ws.duo').ws.board.keys);
  const keys = [A, B];
  const tap = (side, i) => page.evaluate(([s, i]) => { const c = document.querySelectorAll(s + ' .ws.duo .ws-card')[i]; c.click(); c.click(); }, [side, i]);
  const clue = (side, word) => page.evaluate(([s, word]) => {
    const w = document.querySelector(s + ' .ws.duo');
    w.querySelector('.ws-input').value = word;
    w.querySelector('.ws-send .btn').click();
  }, [side, word]);
  const used = [new Set(), new Set()];
  for (let t = 0; t < 9; t++) {
    const g = t % 2;
    await expect(page.locator(sel[g] + ' .ws-input')).toBeVisible();
    await clue(sel[g], 'word' + 'abcdefghi'[t]);
    // the guesser taps a bystander of the giver's key that is not an agent on either key
    const i = keys[g].findIndex((c, i) => c === 'n' && keys[1 - g][i] !== 'a' && !used[g].has(i));
    used[g].add(i);
    await expect(page.locator(sel[1 - g] + ' .ws-hint')).toBeVisible();
    await tap(sel[1 - g], i);
    await expect.poll(async () => (await state()).k).toBe(t + 1);
  }
  await expect.poll(async () => (await state()).p).toBe('sd');
  await expect(page.locator('#guest .ws-panel .ws-turn')).toHaveText('Sudden death');
  await expect(page.locator('#guest .ws-panel')).toContainText('No more hints');
  await expect(page.locator('#guest .ws-panel')).not.toContainText('object');
  // the host taps an agent of the guest's key: found
  const agentB = B.findIndex((c, i) => c === 'a' && A[i] !== 'a');
  await tap('#app', agentB);
  await expect.poll(async () => (await state()).f & (1 << agentB)).not.toBe(0);
  // the guest taps a bystander of the host's key: lost
  const byA = A.findIndex((c, i) => c === 'n' && !used[0].has(i) && B[i] !== 'a');
  await tap('#guest', byA);
  await expect.poll(async () => (await state()).e).toBe('sd');
  await expect(page.locator('.modal h2')).toHaveText('Mission failed');
  expect(errors).toEqual([]);
});
