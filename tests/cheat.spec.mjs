import { test, expect } from '@playwright/test';
import { watchErrors, skipIntros, loadGames } from './helpers.mjs';

/* Cheat / Liegen (js/games/cheat.js): the rules, the call phase, the computer and a whole round at the table. */

async function open(page) {
  await skipIntros(page);
  await page.goto('./#/cheat');
  await page.locator('.tb-mode').first().waitFor();
  await loadGames(page, ['cheat']);
}

test('rules: the whole deck is dealt and the required rank goes A, 2, 3 … K, A', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('cheat').rules;
    const s = R.setup(App.makeRng(5), {}, 3);
    const all = s.hands.flat();
    // play one card each turn and believe it: the required rank goes up by one
    let a = s;
    const seen = [];
    for (let i = 0; i < 14; i++) {
      seen.push(R.allowed(a)[0]);
      const c = a.hands[a.turn][0];
      a = R.apply(a, { c: [c], r: R.allowed(a)[0] });
      a = R.apply(a, { ok: 1 });
    }
    const near = R.setup(App.makeRng(5), { ranks: 'near' }, 2);
    const n2 = R.apply(near, { c: [near.hands[0][0]], r: 12 }); // near: K is next to A
    return { n: all.length, uniq: new Set(all).size, sizes: s.hands.map((x) => x.length), seen, nearFirst: R.allowed(near), nearNext: R.allowed(R.apply(n2, { ok: 1 })) };
  });
  expect(r.n).toBe(52);
  expect(r.uniq).toBe(52);
  expect(r.sizes).toEqual([18, 17, 17]);
  expect(r.seen).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 0]);
  expect(r.nearFirst).toEqual([0, 1, 12]);
  expect(r.nearNext).toEqual([12, 0, 11]);
  expect(errors).toEqual([]);
});

test('rules: a claim puts 1 to 4 of your own cards face down and only the required rank is allowed', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('cheat').rules;
    const s = R.setup(App.makeRng(9), {}, 3);
    s.hands = [['Ah', '5c', '7d', '9s', 'Ks'], ['As', '2c', '3d'], ['Ad', '2h', '4s']];
    const v = (m) => R.valid(s, m);
    const checks = {
      one: v({ c: ['5c'], r: 0 }), four: v({ c: ['Ah', '5c', '7d', '9s'], r: 0 }),
      five: v({ c: ['Ah', '5c', '7d', '9s', 'Ks'], r: 0 }), none: v({ c: [], r: 0 }),
      wrongRank: v({ c: ['Ah'], r: 1 }), notMine: v({ c: ['As'], r: 0 }), twice: v({ c: ['Ah', 'Ah'], r: 0 }),
      extra: v({ c: ['Ah'], r: 0, x: 1 }), call: v({ call: 1 }),
    };
    const a = R.apply(s, { c: ['5c', '7d'], r: 0 });
    // the Sandbox value 'max' limits a play to 2 cards
    const t = R.setup(App.makeRng(9), { tune: { max: 2 } }, 2);
    return { checks, hand: a.hands[0], pile: a.pile, claim: a.claim, ph: a.ph, turn: a.turn, moves: R.moves(a), callValid: R.valid(a, { call: 1 }), playValid: R.valid(a, { c: ['As'], r: 1 }), three: R.valid(t, { c: t.hands[0].slice(0, 3), r: 0 }), two: R.valid(t, { c: t.hands[0].slice(0, 2), r: 0 }) };
  });
  expect(r.checks).toEqual({ one: true, four: true, five: false, none: false, wrongRank: false, notMine: false, twice: false, extra: false, call: false });
  expect(r.hand).toEqual(['Ah', '9s', 'Ks']);
  expect(r.pile).toEqual([{ p: 0, c: ['5c', '7d'], r: 0 }]);
  expect(r.claim).toEqual({ p: 0, k: 2, r: 0 });
  expect(r.ph).toBe('call');
  expect(r.turn).toBe(1); // the next player decides
  expect(r.moves).toEqual([{ call: 1 }, { ok: 1 }]);
  expect(r.callValid).toBe(true);
  expect(r.playValid).toBe(false);
  expect(r.three).toBe(false);
  expect(r.two).toBe(true);
});

test('rules: a caught liar takes the pile, a wrong call costs the caller the pile', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('cheat').rules;
    const base = R.setup(App.makeRng(3), {}, 3);
    base.hands = [['Ah', 'As', '7d', '9s'], ['2c', '3d'], ['2h', '4s', '5s']];
    // two plays on the pile, then a lie: 7d claimed as a two
    let s = R.apply(base, { c: ['Ah', 'As'], r: 0 });
    s = R.apply(s, { ok: 1 });
    s = R.apply(s, { c: ['2c'], r: 1 }); // player 1 tells the truth
    const truthful = R.apply(s, { call: 1 }); // player 2 calls wrongly: takes the pile
    let l = R.apply(s, { ok: 1 });
    l = R.apply(l, { c: ['4s'], r: 2 }); // player 2 lies: a four as a three
    const lied = R.apply(l, { call: 1 }); // player 0 catches it
    return {
      truthful: { hands: truthful.hands, pile: truthful.pile, last: truthful.last, turn: truthful.turn, known: truthful.known, ph: truthful.ph },
      lied: { hands: lied.hands.map((x) => x.length), taker: lied.last.taker, lie: lied.last.lie, n: lied.last.n, turn: lied.turn, known2: lied.known[2], winner: R.result(lied) },
    };
  });
  expect(r.truthful.hands[2]).toEqual(['2h', '4s', '5s', 'Ah', 'As', '2c']);
  expect(r.truthful.pile).toEqual([]);
  expect(r.truthful.last).toEqual({ by: 2, p: 1, lie: false, c: ['2c'], r: 1, k: 1, taker: 2, n: 3 });
  expect(r.truthful.known[2]).toEqual(['2c']); // everyone saw the 2 of clubs go into player 2's hand
  expect(r.truthful.turn).toBe(2); // play goes on after the player who played
  expect(r.truthful.ph).toBe('play');
  expect(r.lied.taker).toBe(2);
  expect(r.lied.lie).toBe(true);
  expect(r.lied.n).toBe(4);
  expect(r.lied.hands).toEqual([2, 1, 6]);
  expect(r.lied.known2).toEqual(['4s']);
  expect(r.lied.turn).toBe(0);
  expect(r.lied.winner).toBeNull();
});

test('rules: you only win on your last card after the call phase', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('cheat').rules;
    const base = R.setup(App.makeRng(4), {}, 3);
    base.hands = [['Ah'], ['2c', '3d'], ['2h', '4s']];
    const lastTrue = R.apply(base, { c: ['Ah'], r: 0 });
    const pending = R.result(lastTrue);
    const believed = R.result(R.apply(lastTrue, { ok: 1 }));
    const calledTrue = R.result(R.apply(lastTrue, { call: 1 }));
    const lieBase = JSON.parse(JSON.stringify(base));
    lieBase.hands[0] = ['9h'];
    const lastLie = R.apply(lieBase, { c: ['9h'], r: 0 });
    const caught = R.apply(lastLie, { call: 1 });
    // anyone may call: both other players are asked, in turn order
    const all = R.setup(App.makeRng(4), { callers: 'all' }, 3);
    all.hands = [['Ah'], ['2c', '3d'], ['2h', '4s']];
    let x = R.apply(all, { c: ['Ah'], r: 0 });
    const asked = [x.turn];
    x = R.apply(x, { ok: 1 });
    asked.push(x.turn);
    const stillOn = R.result(x);
    const lastCaller = R.result(R.apply(x, { call: 1 }));
    const allBelieve = R.result(R.apply(x, { ok: 1 }));
    return { pending, believed, calledTrue, caught: { result: R.result(caught), hand: caught.hands[0] }, asked, stillOn, lastCaller, allBelieve, points: [R.points(R.apply(lastTrue, { ok: 1 }), 0), R.points(R.apply(lastTrue, { ok: 1 }), 1)] };
  });
  expect(r.pending).toBeNull();
  expect(r.believed).toEqual({ winner: 0 });
  expect(r.calledTrue).toEqual({ winner: 0 });
  expect(r.caught.result).toBeNull();
  expect(r.caught.hand).toEqual(['9h']);
  expect(r.asked).toEqual([1, 2]);
  expect(r.stillOn).toBeNull();
  expect(r.lastCaller).toEqual({ winner: 0 });
  expect(r.allBelieve).toEqual({ winner: 0 });
  expect(r.points[0]).toBeGreaterThanOrEqual(100);
  expect(r.points[1]).toBeLessThan(100);
});

test('the computer only makes legal moves and finishes games at every level and table size', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('cheat').rules;
    let games = 0, finished = 0, bad = null, calls = 0, lies = 0;
    for (let n = 2; n <= 6; n++) {
      for (const level of [0, 1, 2]) {
        for (const variant of [{}, { ranks: 'near', callers: 'all' }, { tune: { max: 2, bold: 2, doubt: 0.5 } }]) {
          const seed = n * 100 + level * 10 + games;
          let s = R.setup(App.makeRng(seed), variant, n);
          const rng = App.makeRng(seed + 1);
          games++;
          for (let i = 0; i < 4000 && !R.result(s); i++) {
            const m = R.ai(s, level, rng);
            if (!R.valid(s, m)) { bad = { n, level, variant, m, s }; break; }
            if (m.call) calls++;
            if (m.c && m.c.some((c) => c.slice(0, -1) !== ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][m.r])) lies++;
            s = R.apply(s, m);
          }
          if (bad) break;
          if (R.result(s)) finished++;
          // nothing gets lost: every card is in a hand or on the pile
          const total = s.hands.flat().length + s.pile.reduce((a, e) => a + e.c.length, 0);
          if (total !== 52) { bad = { total }; break; }
        }
        if (bad) break;
      }
      if (bad) break;
    }
    return { games, finished, bad, calls, lies };
  });
  expect(r.bad).toBeNull();
  expect(r.finished).toBe(r.games);
  expect(r.calls).toBeGreaterThan(0);
  expect(r.lies).toBeGreaterThan(0);
});

test('the computer sees a certain lie and knows when to call', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.turnbased.def('cheat').rules;
    const s = R.setup(App.makeRng(8), {}, 2);
    // the computer (seat 1) holds three sevens: two sevens from player 0 is impossible
    s.hands = [['7h', '2c', '3c', '4c'], ['7s', '7d', '7c', '9h', '10h']];
    s.rank = 6;
    const a = R.apply(s, { c: ['2c', '3c'], r: 6 });
    const certain = R.lieChance(a, 1);
    const move = R.ai(a, 2, App.makeRng(1));
    // going out: always called
    const o = R.setup(App.makeRng(8), {}, 2);
    o.hands = [['Ah'], ['2c', '3c']];
    const out = R.ai(R.apply(o, { c: ['Ah'], r: 0 }), 1, App.makeRng(2));
    return { certain, move, out };
  });
  expect(r.certain).toBe(1);
  expect(r.move).toEqual({ call: 1 });
  expect(r.out).toEqual({ call: 1 });
});

test('a whole round against the computer at the table, to the end screen', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  // a short round: four cards each
  await page.evaluate(() => {
    const R = App.turnbased.def('cheat').rules, setup = R.setup;
    R.setup = (rng, o, n) => { const s = setup(rng, o, n); s.hands = s.hands.map((x) => x.slice(0, 4)); return s; };
    App.store.set('aiPace', 'fast'); // the computer takes its time over each move: the fast pace keeps the round short
  });
  await page.locator('.tb-mode').first().click();
  await expect(page.locator('.ch-table')).toBeVisible();
  await expect(page.locator('.tb-player')).toHaveCount(2);
  const end = page.locator('.modal-bg', { hasText: /You won|You lost/ });
  let played = 0, called = 0;
  // a round lasts as long as the cards keep coming back: a caught liar takes the whole pile. Counted in loops, the
  // waits for the computer used up the limit on a slow browser (WebKit in CI) before a long round was over; a time
  // limit gives every browser the same room
  const until = Date.now() + 80_000;
  while (Date.now() < until && !(await end.count())) {
    if (await page.locator('.ch-play').isVisible().catch(() => false)) {
      await expect(page.locator('.ch-play')).toBeDisabled();
      await page.locator('.ch-hand button.ch-card').first().click({ position: { x: 10, y: 30 } });
      await expect(page.locator('.ch-hand button.ch-card').first()).toHaveAttribute('aria-pressed', 'true');
      await page.locator('.ch-play').click();
      played++;
    } else if (await page.locator('.ch-liar').isVisible().catch(() => false)) {
      // alternate: call Liar! and believe
      await page.locator(called++ % 2 ? '.ch-ok' : '.ch-liar').click();
    } else await page.waitForTimeout(150);
  }
  await expect(end).toBeVisible();
  expect(played).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('against more computers: a table of four with the reveal of a call', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.locator('.ch-crowd').waitFor();
  await page.locator('.tb-setup .seg button', { hasText: '3' }).click();
  await expect(page.locator('.ch-crowd')).toContainText('3 computers');
  await page.locator('.ch-crowd').click();
  await expect(page.locator('.tb-player')).toHaveCount(4);
  await expect(page.locator('.ch-hand .ch-card')).toHaveCount(13);
  // play a card, then call the next claim until a reveal shows up
  for (let i = 0; i < 80 && !(await page.locator('.ch-reveal').count()); i++) {
    if (await page.locator('.ch-play').isVisible().catch(() => false)) {
      await page.locator('.ch-hand button.ch-card').first().click({ position: { x: 10, y: 30 } });
      await page.locator('.ch-play').click();
    } else if (await page.locator('.ch-liar').isVisible().catch(() => false)) await page.locator('.ch-liar').click();
    else await page.waitForTimeout(150);
  }
  await expect(page.locator('.ch-reveal .ch-stamp')).toHaveText(/Lie!|True!/);
  // the page fits a phone
  await page.setViewportSize({ width: 360, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('the tutorial waits for a card and a play at a table with two computers', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.evaluate(() => App.shell.startTutorial(App.byId.cheat));
  const bubble = page.locator('.coach-bubble');
  await expect(bubble).toContainText('Step 1 of 5');
  await expect(page.locator('.tb-player')).toHaveCount(3);
  await page.locator('.coach-next').click();
  await expect(bubble).toContainText('Step 2 of 5');
  await page.locator('.ch-hand button.ch-card').first().click({ position: { x: 10, y: 30 } });
  await expect(bubble).toContainText('Step 3 of 5');
  await page.locator('.ch-play').click();
  await expect(bubble).toContainText('Step 4 of 5');
  expect(errors).toEqual([]);
});
