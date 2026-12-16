import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* How well do you know each other?: the question bank (150+ in both languages, theme packs), one device with the
   phone passed round (answer, guesses, reveal, points, another question, a ranked finish), Play together players,
   several devices over App.room.loopback() with ctx.multiplayer, and the big screen (tv contract) with phones. */

const ID = 'know-each-other';

async function boot(page) {
  await skipIntros(page);
  await page.addInitScript(() => localStorage.setItem('playdeck:sound', 'false'));
  await page.goto('./');
  await loadGames(page, [ID]);
}

async function open(page, session, settings = {}) {
  await boot(page);
  await page.evaluate(([id, session, settings]) => {
    for (const k in settings) App.profile.set('g:' + id + ':set:' + k, settings[k]);
    App.shell.mount(App.byId[id], document.getElementById('app'), session);
    App.shell.current().session.onFinish = (o) => { window.__fin = o; };
  }, [ID, session, settings]);
}

/** Answers or guesses in `scope`: 'same' picks what everyone picks by default (first option, the middle number,
    the ranking in the order shown), 'diff' picks something far from it. Returns the kind of question. */
async function act(scope, how) {
  const card = scope.locator('.ke-in').last();
  await expect(card).toBeVisible();
  const ranks = card.locator('.ke-rank');
  const opts = card.locator('.ke-opt:not(.ke-rank)');
  const range = card.locator('.ke-range');
  let kind;
  if (await ranks.count()) {
    kind = 'r';
    const order = how === 'same' ? [0, 1, 2] : [3, 2, 1];
    for (const k of order) await ranks.nth(k).click();
    await expect(ranks.nth(how === 'same' ? 3 : 0)).toHaveAttribute('aria-pressed', 'true'); // the last one fills itself in
  } else if (await range.count()) {
    kind = 'n';
    if (how === 'diff') await range.fill(await range.getAttribute('max'));
  } else {
    kind = 'o';
    const n = await opts.count();
    await opts.nth(how === 'same' ? 0 : n - 1).click();
  }
  const lock = card.locator('.ke-lock');
  await expect(lock).toBeEnabled();
  await lock.click();
  return kind;
}

test('the question bank: 150+ questions in English and Dutch, valid rows and full theme packs', async ({ page }) => {
  const errors = watchErrors(page);
  await boot(page);
  const r = await page.evaluate((id) => {
    const D = App.DATA[id];
    const bad = [];
    const packs = { f: 0, v: 0, c: 0, t: 0, k: 0 };
    const types = {};
    const en = new Set(), nl = new Set();
    D.forEach((row, i) => {
      const [p, ty, e, n] = row;
      const E = e.split('|'), N = n.split('|');
      const want = { 2: [3], m: [4, 5], n: [5], r: [5], w: [1] }[ty];
      if (!/^[fvctk]+$/.test(p) || !want || !want.includes(E.length) || E.length !== N.length || E.some((x, k) => !x && !(ty === 'n' && k === 4))) bad.push(i);
      if (ty === 'n' && !(+E[1] < +E[2] && +E[3] > 0 && E[1] === N[1] && E[2] === N[2] && E[3] === N[3])) bad.push(i);
      for (const c of p) packs[c]++;
      types[ty] = (types[ty] || 0) + 1;
      en.add(E[0]); nl.add(N[0]);
    });
    return { n: D.length, bad, packs, types, en: en.size, nl: nl.size };
  }, ID);
  expect(r.n).toBeGreaterThanOrEqual(150);
  expect(r.bad).toEqual([]);
  expect(r.en).toBe(r.n); // no question twice
  expect(r.nl).toBe(r.n);
  for (const p of Object.values(r.packs)) expect(p).toBeGreaterThanOrEqual(40);
  for (const t of ['2', 'm', 'n', 'r', 'w']) expect(r.types[t]).toBeGreaterThanOrEqual(10);
  expect(errors).toEqual([]);
});

test('one device: answer, pass the phone, guess, reveal, points, another question and a ranked finish', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, { mode: 'solo', seed: 7 }, { pack: 'k', laps: '1' });

  // 3 default players; name them
  const inputs = page.locator('.ke-names input');
  await expect(inputs).toHaveCount(3);
  await page.getByRole('button', { name: 'One player less' }).click();
  await expect(inputs).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'One player less' })).toBeDisabled(); // minimum 2
  await page.getByRole('button', { name: 'One player more' }).click();
  for (const [i, n] of ['Ann', 'Bob', 'Cas'].entries()) await inputs.nth(i).fill(n);
  await expect(page.getByRole('button', { name: 'Play on several devices' })).toBeVisible();
  // the setup wizard: players, questions, turns, then the overview with Play
  const wiz = page.locator('.wiz');
  await expect(wiz.locator('.wiz-count')).toHaveText('Step 1 of 4');
  await wiz.getByRole('button', { name: 'Next' }).click();
  await expect(wiz.locator('.wiz-title')).toBeFocused();
  await expect(wiz.getByRole('radio', { name: /^Kids/ })).toHaveAttribute('aria-checked', 'true');
  await wiz.getByRole('radio', { name: /^Family/ }).click();
  await wiz.getByRole('radio', { name: /^Family/ }).press('ArrowRight'); // keys move the choice: Friends
  await wiz.getByRole('radio', { name: /^Friends/ }).press('ArrowDown');
  await expect(wiz.getByRole('radio', { name: /^Couples/ })).toHaveAttribute('aria-checked', 'true');
  await wiz.getByRole('button', { name: 'Back' }).click();
  await expect(inputs.nth(2)).toHaveValue('Cas'); // the names are kept
  await wiz.getByRole('button', { name: /^Questions\s*, step 2 of 4$/ }).click(); // a step you saw can be picked again
  await wiz.getByRole('radio', { name: /^Kids/ }).click();
  await wiz.getByRole('button', { name: 'Next' }).click();
  await expect(wiz).toContainText('3 questions in total');
  await expect(wiz.getByRole('button', { name: /^Start\s*, step 4 of 4$/ })).toBeDisabled(); // not reached yet
  await wiz.getByRole('button', { name: 'Overview' }).click();
  await expect(wiz.locator('.wiz-sum')).toContainText('Ann, Bob, Cas');
  await expect(wiz.locator('.wiz-sum')).toContainText('Kids');
  await expect(wiz.locator('.wiz-sum')).toContainText('Once · 3 questions');
  await page.getByRole('button', { name: 'Play on this device' }).click();
  expect(await page.evaluate((id) => App.profile.get('g:' + id + ':set:names'), ID)).toEqual(['Ann', 'Bob', 'Cas']);
  expect(await page.evaluate((id) => App.profile.get('g:' + id + ':set:pack'), ID)).toBe('k');

  const play = page.locator('.ke-play');
  const asked = [];
  // three questions: Ann, Bob, Cas in the spotlight; round 2 one guesser is wrong
  for (const [r, spot] of ['Ann', 'Bob', 'Cas'].entries()) {
    await expect(play.locator('.ke-top')).toContainText(`Question ${r + 1} of 3`);
    await expect(play).toContainText(`Question for ${spot}`);
    let q = (await play.locator('.ke-q').textContent()).trim();
    if (r === 0) { // another question
      await play.getByRole('button', { name: 'Another question' }).click();
      const q2 = (await play.locator('.ke-q').textContent()).trim();
      expect(q2).not.toBe(q);
      q = q2;
    }
    expect(asked).not.toContain(q);
    asked.push(q);
    await play.getByRole('button', { name: `I'm ${spot}` }).click();
    await expect(play.locator('.ke-tipbig')).toHaveText(/Answer honestly/);
    await act(play, 'same');
    const others = ['Ann', 'Bob', 'Cas'].slice(r + 1).concat(['Ann', 'Bob', 'Cas'].slice(0, r));
    for (const [k, g] of others.entries()) {
      await expect(play.locator('h2')).toHaveText(g);
      await play.getByRole('button', { name: `I'm ${g}` }).click();
      await expect(play.locator('.ke-tipbig')).toHaveText(`What will ${spot} answer?`);
      await act(play, r === 1 && k === 0 ? 'diff' : 'same');
    }
    await expect(play.locator('h2')).toHaveText('Everyone has guessed');
    await play.getByRole('button', { name: 'Reveal' }).click();
    await expect(play).toHaveCount(0);
    await expect(page.locator('.ke-reveal small')).toHaveText(`${spot} answered`);
    await expect(page.locator('.ke-guesses li')).toHaveCount(2);
    await expect(page.locator('.ke-guesses li.ok')).toHaveCount(r === 1 ? 1 : 2);
    await expect(page.locator('.ke-spotpts')).toContainText(`${spot} gets +${r === 1 ? 1 : 2}`);
    await expect(page.locator('.ke-verdict')).toHaveText(r === 1 ? '1 of 2 knew it' : 'Everyone knew it!');
    await expect(page.locator('.ke-guesses li.no .ke-judge')).toHaveText(r === 1 ? ['Wrong'] : []);
    await expect(page.locator('.ke-next')).toHaveCount(r < 2 ? 1 : 0);
    if (r < 2) await expect(page.locator('.ke-next')).toHaveText(`Next up: ${['Ann', 'Bob', 'Cas'][r + 1]} answers.`);
    await page.getByRole('button', { name: r < 2 ? 'Next question' : 'Final score' }).click();
  }
  const fin = await page.evaluate(() => window.__fin);
  expect(fin.data).toMatchObject({ n: 3, rounds: 3, perfect: 2, right: 5 });
  expect(fin.points).toHaveLength(3);
  const best = Math.max(...fin.points);
  expect(fin.points[fin.ranking[0]]).toBe(best);
  if (fin.points.filter((p) => p === best).length > 1) expect(fin.winner).toBe(-1);
  else expect(fin.winner).toBe(fin.ranking[0]);
  expect(errors).toEqual([]);
});

test('Play together players: names from the shell, a stopped game goes to the final score', async ({ page }) => {
  const errors = watchErrors(page);
  const players = ['Ann', 'Bob'].map((name, i) => ({ name, avatar: ['🦊', '🐻'][i] }));
  await open(page, { mode: 'local', seed: 3, players }, { pack: 'c', laps: '2' });
  // the players came with Play together: no players step, they show in the overview only
  await expect(page.locator('.ke-names')).toHaveCount(0);
  await expect(page.locator('.wiz-count')).toHaveText('Step 1 of 3');
  await expect(page.locator('.wiz-title')).toHaveText('Which questions?');
  await expect(page.getByRole('button', { name: 'Play on several devices' })).toHaveCount(0); // already together
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Overview' }).click();
  await expect(page.locator('.wiz-sum .ke-pchip')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Change Players' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Change Questions' })).toBeVisible();
  await page.getByRole('button', { name: 'Play on this device' }).click();
  const play = page.locator('.ke-play');
  await expect(play.locator('.ke-top')).toContainText('Question 1 of 4');
  await play.getByRole('button', { name: "I'm Ann" }).click();
  await act(play, 'same');
  await play.getByRole('button', { name: "I'm Bob" }).click();
  await act(play, 'same');
  await play.getByRole('button', { name: 'Reveal' }).click();
  await expect(page.locator('.ke-guesses li.ok')).toHaveCount(1);
  await expect(page.locator('.ke-verdict')).toHaveText('Bob knew it!'); // two players: the verdict names the guesser
  await page.getByRole('button', { name: 'Next question' }).click();
  await expect(play.locator('.ke-top')).toContainText('Question 2 of 4');
  await play.getByRole('button', { name: 'Stop this round' }).click();
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  const fin = await page.evaluate(() => window.__fin);
  expect(fin.data).toMatchObject({ n: 2, rounds: 1, perfect: 1 });
  expect(fin.points[0]).toBe(1); // Ann in the spotlight: +1 because Bob knew it
  expect(fin.points[1]).toBeGreaterThanOrEqual(1); // Bob: +1, or +2 for a number or ranking spot on
  expect(fin.winner).toBe(fin.points[1] > 1 ? 1 : -1);
  expect(errors).toEqual([]);
});

/** Mounts the game once per room in its own box (as on separate devices). */
async function mountRooms(page, { tv = false, count = 3, seed = 11, options = { pack: 'f', laps: '1' } } = {}) {
  await page.evaluate(async ([id, tv, count, seed, options]) => {
    const game = App.byId[id];
    App.injectCss(id, game.css);
    const rooms = App.room.loopback(count, { gameId: id, tv, options });
    window.__rooms = rooms;
    window.__fins = [];
    const flush = () => new Promise((r) => setTimeout(r, 20));
    await flush();
    rooms[0].start({ seed, options });
    await flush();
    // the devices take over #app: a redraw of the home screen still queued by a late file (packs, votes) must not
    // wipe them, and that redraw only runs on the home address (js/shell/main.js, renderNow). No hashchange: no route
    history.replaceState(null, '', '#/devices');
    const app = document.getElementById('app');
    app.replaceChildren();
    rooms.forEach((room, i) => {
      const box = document.createElement('section');
      box.className = 'dev';
      box.dataset.dev = String(i);
      app.appendChild(box);
      if (tv) {
        // the big screen's round api (js/shell/tv.js) in short
        const offs = [];
        const api = {
          options, seat: room.seat, rng: App.makeRng(seed),
          cleanup: (f) => offs.push(f), timeout: setTimeout, interval: setInterval,
          fromScreen: (fn) => room.onMessage((m, from) => { if (from === -1) fn(m); }),
          fromPhone: (fn) => room.onMessage((m, from) => { if (from >= 0) fn(m, from); }),
          board: (scores) => { const el = document.createElement('ol'); el.className = 'tv-board'; el.textContent = room.players.map((p) => p.name + ' ' + (scores[p.seat] || 0)).join(' · '); return el; },
          name: (s) => room.players[s].name, again: () => { window.__again = true; }, lobby: () => {},
        };
        if (i === 0) game.tv.screen(box, room, { seed, options }, api);
        else game.tv.phone(box, room, { seed, options }, api);
      } else {
        const ctx = App.makeContext(game, box, { session: { mode: 'nearby', room, seed }, finish: (o) => { window.__fins[i] = o; }, restart() {}, assist() {} });
        game.mount(box, ctx);
      }
    });
  }, [ID, tv, count, seed, options]);
}

test('several devices: the host runs the rounds, every device answers or guesses on its own screen', async ({ page }) => {
  const errors = watchErrors(page);
  await boot(page);
  await mountRooms(page, { count: 3 });
  const dev = (i) => page.locator(`[data-dev="${i}"]`);
  const names = await page.evaluate(() => window.__rooms[0].players.map((p) => p.name)); // the host is this device's profile
  expect(names).toHaveLength(3);
  for (let r = 0; r < 3; r++) {
    const spot = r; // seats take turns in the spotlight
    for (let i = 0; i < 3; i++) {
      await expect(dev(i).locator('.ke-chip').first()).toHaveText(`Question ${r + 1} of 3`);
      await expect(dev(i).locator('.ke-for').first()).toHaveText(i === spot ? 'Your question' : `Question for ${names[spot]}`);
    }
    const q = (await dev(0).locator('.ke-q').textContent()).trim();
    for (let i = 1; i < 3; i++) await expect(dev(i).locator('.ke-q')).toHaveText(q); // the same question everywhere
    // the guessers first: the answer is still open, so nothing is revealed
    for (const i of [0, 1, 2].filter((s) => s !== spot)) await act(dev(i), r === 2 && i === 0 ? 'diff' : 'same');
    await expect(dev(0).locator('.ke-reveal')).toHaveCount(0);
    await expect(dev((spot + 1) % 3).locator('.ke-wait')).toHaveText(`Waiting for ${names[spot]}…`);
    await act(dev(spot), 'same');
    for (let i = 0; i < 3; i++) {
      await expect(dev(i).locator('.ke-reveal small')).toHaveText(`${names[spot]} answered`);
      await expect(dev(i).locator('.ke-guesses li.ok')).toHaveCount(r === 2 ? 1 : 2);
    }
    await expect(dev(1).getByText('Waiting for the host…')).toBeVisible();
    await dev(0).getByRole('button', { name: r < 2 ? 'Next question' : 'Final score' }).click();
  }
  await page.waitForFunction(() => window.__fins.filter(Boolean).length === 3);
  const fins = await page.evaluate(() => window.__fins);
  expect(fins.map((f) => f.data.n)).toEqual([3, 3, 3]);
  expect(fins.filter((f) => f.win).length).toBeLessThanOrEqual(1);
  expect(fins[1].stats).toEqual(fins[0].stats); // the same final standings on every device
  expect(fins[0].again).toBe('Back to lobby');
  expect(fins[1].again).toBe('Wait for next round');
  await page.evaluate(() => window.__rooms.forEach((r) => r.close()));
  expect(errors).toEqual([]);
});

test('big screen: the TV shows the question and the reveal, the phones answer and guess', async ({ page }) => {
  const errors = watchErrors(page);
  await boot(page);
  await mountRooms(page, { tv: true, count: 4, options: { pack: 't', laps: '1' } });
  const tv = page.locator('[data-dev="0"]');
  const phone = (s) => page.locator(`[data-dev="${s + 1}"]`);
  const names = ['Bram', 'Cleo', 'Daan']; // the phones: seats 0, 1, 2
  for (let r = 0; r < 3; r++) {
    await expect(tv.locator('.tvg-sub').first()).toHaveText(`Question for ${names[r]}`);
    const q = (await tv.locator('.tvg-big').textContent()).trim();
    for (let s = 0; s < 3; s++) await expect(phone(s).locator('.ke-q')).toHaveText(q);
    await expect(tv.getByRole('button', { name: 'Reveal now' })).toBeDisabled();
    await act(phone(r), 'same');
    await expect(tv.getByRole('button', { name: 'Reveal now' })).toBeEnabled();
    await expect(tv.getByRole('button', { name: 'Another question' })).toBeDisabled();
    await expect(tv.locator('.ke-reveal')).toHaveCount(0); // nothing revealed before everyone has guessed
    for (const s of [0, 1, 2].filter((x) => x !== r)) await act(phone(s), 'same');
    await expect(tv.locator('.ke-reveal small')).toHaveText(`${names[r]} answered`);
    await expect(tv.locator('.ke-guesses li.ok')).toHaveCount(2);
    await expect(phone(r)).toContainText('2 knew your answer');
    await expect(phone((r + 1) % 3)).toContainText('Right!');
    await tv.getByRole('button', { name: r < 2 ? 'Next question' : 'Final score' }).click();
  }
  await expect(tv.locator('.tvg-big')).toHaveText(/wins!|tie/);
  await expect(phone(0).locator('h3')).toHaveText(/You win!|You are number/);
  await tv.getByRole('button', { name: 'Play again' }).click();
  expect(await page.evaluate(() => window.__again)).toBe(true);
  await page.evaluate(() => window.__rooms.forEach((r) => r.close()));
  expect(errors).toEqual([]);
});

test('the setup wizard opens on the overview once you played, Change goes back to a step', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, { mode: 'solo', seed: 5 }, { names: ['Ann', 'Bob'], pack: 'v', laps: '2', 'wizard:setup': true });
  const wiz = page.locator('.wiz');
  await expect(wiz.locator('.wiz-title')).toHaveText('Ready to play?');
  await expect(wiz.locator('.wiz-sum')).toContainText('Ann, Bob');
  await expect(wiz.locator('.wiz-sum')).toContainText('Twice · 4 questions');
  await wiz.getByRole('button', { name: 'Change Turns' }).click();
  await expect(wiz.locator('.wiz-count')).toHaveText('Step 3 of 4');
  await wiz.getByRole('button', { name: '3 times' }).click();
  await expect(wiz).toContainText('6 questions in total');
  await wiz.getByRole('button', { name: 'Overview' }).click();
  await expect(wiz.locator('.wiz-sum')).toContainText('3 times · 6 questions');
  await page.getByRole('button', { name: 'Play on this device' }).click();
  await expect(page.locator('.ke-play .ke-top')).toContainText('Question 1 of 6');
  expect(errors).toEqual([]);
});
