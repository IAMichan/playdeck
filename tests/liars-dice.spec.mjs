import { test, expect } from '@playwright/test';
import { watchErrors as watchAll, skipIntros, loadGames } from './helpers.mjs';

/* Bluff Dice (js/games/liars-dice.js): bid ordering, wild ones, Bluff and Spot on, losing dice and the end of the
   game, the computer, a whole game against it through the screen, and the hand-over on one device. */

function watchErrors(page) {
  const all = watchAll(page);
  return { get list() { return all.filter((e) => !/game "(?!liars-dice")[a-z0-9-]+" not registered/.test(e)); } };
}

async function open(page) {
  await skipIntros(page);
  await page.goto('./#/liars-dice');
  await page.locator('.tb-mode').first().waitFor();
  await loadGames(page, ['liars-dice']);
}

test('rules: higher bids, wild ones, and switching to and from ones', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.byId['liars-dice'].rules, { higher } = R._ld;
    const s = R.setup(App.makeRng(1), {}, 3);
    const at = (bid, wild = true) => Object.assign({}, s, { bid, wild });
    return {
      openOnes: higher(at(null), 2, 1),
      openTwos: higher(at(null), 1, 2),
      openOnesPlain: higher(at(null, false), 1, 1),
      sameQtyHigherFace: higher(at({ q: 3, f: 4, p: 0 }), 3, 5),
      sameQtyLowerFace: higher(at({ q: 3, f: 4, p: 0 }), 3, 3),
      sameBid: higher(at({ q: 3, f: 4, p: 0 }), 3, 4),
      moreDice: higher(at({ q: 3, f: 4, p: 0 }), 4, 2),
      toOnesHalf: higher(at({ q: 5, f: 6, p: 0 }), 3, 1), // 5 → ceil(5/2) = 3
      toOnesTooLow: higher(at({ q: 5, f: 6, p: 0 }), 2, 1),
      onesUp: higher(at({ q: 3, f: 1, p: 0 }), 4, 1),
      onesSame: higher(at({ q: 3, f: 1, p: 0 }), 3, 1),
      fromOnes: higher(at({ q: 3, f: 1, p: 0 }), 7, 2), // double plus one
      fromOnesTooLow: higher(at({ q: 3, f: 1, p: 0 }), 6, 6),
      plainOnesLowest: higher(at({ q: 3, f: 1, p: 0 }, false), 3, 2),
      plainToOnes: higher(at({ q: 3, f: 2, p: 0 }, false), 3, 1),
      minQ: [R._ld.minQ(at({ q: 5, f: 6, p: 0 }), 1), R._ld.minQ(at({ q: 5, f: 6, p: 0 }), 3), R._ld.minQ(at({ q: 2, f: 1, p: 0 }), 4)],
      count: [R._ld.count([[1, 4, 4], [2, 1], [6]], 4, true), R._ld.count([[1, 4, 4], [2, 1], [6]], 4, false), R._ld.count([[1, 4, 4], [2, 1], [6]], 1, true)],
      firstMoves: R.moves(s).slice(0, 3),
      callBeforeBid: R.moves(s).some((m) => m.call),
    };
  });
  expect(r.openOnes).toBe(false);
  expect(r.openTwos).toBe(true);
  expect(r.openOnesPlain).toBe(true);
  expect(r.sameQtyHigherFace).toBe(true);
  expect(r.sameQtyLowerFace).toBe(false);
  expect(r.sameBid).toBe(false);
  expect(r.moreDice).toBe(true);
  expect(r.toOnesHalf).toBe(true);
  expect(r.toOnesTooLow).toBe(false);
  expect(r.onesUp).toBe(true);
  expect(r.onesSame).toBe(false);
  expect(r.fromOnes).toBe(true);
  expect(r.fromOnesTooLow).toBe(false);
  expect(r.plainOnesLowest).toBe(true);
  expect(r.plainToOnes).toBe(false);
  expect(r.minQ).toEqual([3, 6, 5]);
  expect(r.count).toEqual([4, 2, 2]); // wild ones count for fours, not when the bid is on ones
  expect(r.firstMoves).toEqual([{ q: 1, f: 2 }, { q: 1, f: 3 }, { q: 1, f: 4 }]);
  expect(r.callBeforeBid).toBe(false);
});

test('rules: Bluff and Spot on, losing dice, who starts, elimination and the end of the game', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.byId['liars-dice'].rules;
    const base = R.setup(App.makeRng(5), { spot: 'on' }, 3);
    const mk = (cups) => { const s = JSON.parse(JSON.stringify(base)); s.cups = cups; s.dice = cups.map((c) => c.length); return s; };
    const cups = [[1, 3, 5, 5, 6], [2, 2, 4, 5, 6], [1, 1, 3, 4, 6]]; // fives with wild ones: 3 + 3 = 6... 5,5 + 5 + 1,1,1 = 6
    // the bid holds: the caller loses a die and starts the next round
    let a = R.apply(mk(cups), { q: 6, f: 5 }); // player 0 bids 6 fives
    const frozen = JSON.stringify(a);
    a = R.apply(a, { call: 1 }); // player 1 calls
    const held = { dice: a.dice, turn: a.turn, last: { n: a.last.n, ok: a.last.ok, losers: a.last.losers }, rd: a.rd, bid: a.bid };
    // the bid fails: the bidder loses
    let b = R.apply(mk(cups), { q: 7, f: 5 });
    b = R.apply(b, { call: 1 });
    const failed = { dice: b.dice, turn: b.turn, ok: b.last.ok };
    // spot on, right: everyone else loses a die, the caller starts
    let c = R.apply(mk(cups), { q: 6, f: 5 });
    c = R.apply(c, { spot: 1 });
    const spotOk = { dice: c.dice, turn: c.turn, ok: c.last.ok };
    // spot on, wrong: the caller loses
    let d = R.apply(mk(cups), { q: 5, f: 5 });
    d = R.apply(d, { spot: 1 });
    const spotBad = { dice: d.dice, ok: d.last.ok };
    // elimination: player 1 has a single die and loses it; the next player still in starts and turns skip player 1
    let e = mk([[2, 3], [6], [4, 4]]);
    e = R.apply(e, { q: 2, f: 6 }); // player 0: 2 sixes (there is 1)
    e = R.apply(e, { call: 1 }); // player 1 calls, wins: player 0 loses one
    const afterCall = e.dice.slice();
    e.cups = [[3], [6], [4, 4]];
    e.turn = 1;
    e = R.apply(e, { q: 3, f: 4 }); // player 1: 3 fours (there are 2)
    const skip = e.turn;
    e = R.apply(e, { call: 1 }); // player 2 calls: player 1 is out
    const elim = { dice: e.dice, turn: e.turn, out: e.last.out, moves: R.moves(e).length > 0, result: R.result(e) };
    // the last die: game over
    e.cups = [[5], [], [2, 2]];
    e = R.apply(e, { q: 1, f: 5 });
    e = R.apply(e, { call: 1 });
    const end = { dice: e.dice, result: R.result(e), moves: R.moves(e), points: [R.points(e, 2), R.points(e, 0)] };
    return { frozen, unchanged: frozen === JSON.stringify(R.apply(mk(cups), { q: 6, f: 5 })), held, failed, spotOk, spotBad, afterCall, skip, elim, end };
  });
  expect(r.held.last).toEqual({ n: 6, ok: true, losers: [1] });
  expect(r.held.dice).toEqual([5, 4, 5]);
  expect(r.held.turn).toBe(1); // the loser starts
  expect(r.held.rd).toBe(2); // and everyone rolls again
  expect(r.held.bid).toBeNull();
  expect(r.failed).toEqual({ dice: [4, 5, 5], turn: 0, ok: false });
  expect(r.spotOk).toEqual({ dice: [4, 5, 4], turn: 1, ok: true });
  expect(r.spotBad).toEqual({ dice: [5, 4, 5], ok: false });
  expect(r.afterCall).toEqual([1, 1, 2]);
  expect(r.skip).toBe(2);
  expect(r.elim.dice).toEqual([1, 0, 2]);
  expect(r.elim.out).toEqual([1]);
  expect(r.elim.turn).toBe(2); // player 1 is out: the next player still in starts
  expect(r.elim.moves).toBe(true);
  expect(r.elim.result).toBeNull();
  expect(r.end.dice).toEqual([0, 0, 2]);
  expect(r.end.result).toEqual({ winner: 2 });
  expect(r.end.moves).toEqual([]);
  expect(r.end.points[0]).toBe(140); // 100 + 20 per die left
  expect(r.end.points[1]).toBeLessThan(100);
});

test('dice come from the seed and the round: setup and apply are deterministic and pure', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.byId['liars-dice'].rules;
    const a = R.setup(App.makeRng(42), {}, 4), b = R.setup(App.makeRng(42), {}, 4);
    const before = JSON.stringify(a);
    const a2 = R.apply(R.apply(a, { q: 2, f: 3 }), { call: 1 });
    const b2 = R.apply(R.apply(b, { q: 2, f: 3 }), { call: 1 });
    const small = R.setup(App.makeRng(42), { tune: { dice: 3 } }, 2);
    return { same: JSON.stringify(a) === JSON.stringify(b), pure: before === JSON.stringify(a), next: JSON.stringify(a2) === JSON.stringify(b2), rerolled: JSON.stringify(a2.cups) !== JSON.stringify(a.cups), sizes: a.cups.map((c) => c.length), faces: a.cups.flat().every((d) => d >= 1 && d <= 6), small: small.cups.map((c) => c.length) };
  });
  expect(r).toEqual({ same: true, pure: true, next: true, rerolled: true, sizes: [5, 5, 5, 5], faces: true, small: [3, 3] });
});

test('the computer plays whole games for 2 to 6 players, within the rules and only from its own cup', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const R = App.byId['liars-dice'].rules;
    const out = [];
    for (let n = 2; n <= 6; n++) {
      for (const level of [0, 1, 2]) {
        const play = (seed) => {
          const rng = App.makeRng(seed * 31 + n);
          let s = R.setup(App.makeRng(seed), { spot: seed % 2 ? 'on' : 'off', wild: level === 1 && n === 3 ? 'plain' : 'wild' }, n);
          let moves = 0, bad = null, calls = 0, spots = 0, bids = 0;
          while (!R.result(s) && moves < 3000) {
            const m = R.ai(s, level, rng);
            if (!R.moves(s).some((x) => JSON.stringify(x) === JSON.stringify(m))) { bad = JSON.stringify(m); break; }
            if (m.call) calls++; else if (m.spot) spots++; else bids++;
            s = R.apply(s, m);
            moves++;
          }
          return { winner: R.result(s) && R.result(s).winner, moves, bad, calls, spots, bids, dice: s.dice };
        };
        const a = play(200 + n), b = play(200 + n);
        out.push({ n, level, a, same: JSON.stringify(a) === JSON.stringify(b) });
      }
    }
    // it never looks under other cups: changing them does not change its choice
    const peek = [];
    for (let seed = 1; seed <= 20; seed++) {
      let s = R.setup(App.makeRng(seed), {}, 3);
      s = R.apply(s, { q: 3, f: 4 });
      const other = JSON.parse(JSON.stringify(s));
      other.cups[0] = other.cups[0].map(() => 4);
      other.cups[2] = other.cups[2].map(() => 1);
      peek.push(JSON.stringify(R.ai(s, 2, App.makeRng(seed))) === JSON.stringify(R.ai(other, 2, App.makeRng(seed))));
    }
    return { out, peek };
  });
  for (const g of r.out) {
    expect(g.a.bad, `n=${g.n} level=${g.level}`).toBeNull();
    expect(g.a.winner, `n=${g.n} level=${g.level}`).toBeGreaterThanOrEqual(0);
    expect(g.same).toBe(true);
  }
  expect(r.out.reduce((a, g) => a + g.a.calls, 0)).toBeGreaterThan(0);
  expect(r.out.reduce((a, g) => a + g.a.bids, 0)).toBeGreaterThan(0);
  expect(r.peek.every(Boolean)).toBe(true);
});

test('a whole game against the computer, through the screen, to the end screen', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await open(page);
  await page.locator('.tb-mode').first().click();
  await expect(page.locator('.ld-seat')).toHaveCount(2);
  // only your own cup shows dice; the computer's stays covered
  await expect(page.locator('.ld-mine .ld-die')).toHaveCount(5);
  await expect(page.locator('.ld-seat').nth(1).locator('.ld-cup')).toHaveCount(1);
  await expect(page.locator('.ld-seat').nth(1).locator('.ld-die')).toHaveCount(0);
  const end = page.locator('.modal', { hasText: /You won!|You lost/ });
  let reveals = 0;
  for (let i = 0; i < 400 && !(await end.isVisible()); i++) {
    const next = page.locator('.ld-next'), bluff = page.locator('.ld-bluff'), bid = page.locator('.ld-bid');
    if (await next.isVisible()) { reveals++; await next.click(); }
    else if (await bluff.isVisible()) await bluff.click();
    else if (await bid.isVisible() && await bid.isEnabled()) {
      // the first time with the keyboard: one more die, then Enter
      if (i < 3) { await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); } else await bid.click();
    } else await page.waitForTimeout(150);
  }
  await expect(end).toBeVisible({ timeout: 15_000 });
  expect(reveals).toBeGreaterThan(0);
  // at the end every cup is open
  const left = await page.evaluate(() => App.shell.current() && document.querySelectorAll('.ld-seat .ld-cup:not(.lift)').length);
  expect(left).toBe(0);
  expect(errors.list).toEqual([]);
});

test('together on one device: a hand-over screen hides the dice, and a call lifts every cup', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.evaluate(() => {
    App.shell.unmount();
    App.shell.mount(App.byId['liars-dice'], document.getElementById('app'), { mode: 'local', players: [{ name: 'Ann', avatar: '🙂', local: true }, { name: 'Bob', avatar: '😎', local: true }, { name: 'Cas', avatar: '🦊', local: true }] });
  });
  await expect(page.locator('.ld-cover h3')).toHaveText('Hand the device to Ann');
  await expect(page.locator('.ld-die.big')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show my dice' }).click();
  await expect(page.locator('.ld-mine .ld-die')).toHaveCount(5);
  await page.locator('.ld-bid').click();
  await expect(page.locator('.ld-cover h3')).toHaveText('Hand the device to Bob', { timeout: 4000 });
  await expect(page.locator('.ld-die.big')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show my dice' }).click();
  await page.locator('.ld-bluff').click();
  // the reveal: every cup open, a verdict, then the next round
  await expect(page.locator('.ld-seat .ld-die')).toHaveCount(15);
  await expect(page.locator('.ld-center .verdict')).toBeVisible({ timeout: 5000 });
  await page.locator('.ld-next').click();
  await expect(page.locator('.ld-cover h3')).toBeVisible();
  const dice = await page.evaluate(() => App.shell.current().ctx.root.querySelectorAll('.ld-n').length);
  expect(dice).toBe(3);
  expect(errors.list).toEqual([]);
});

test('against more computers: a table of four, with the Bluff key', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.getByRole('button', { name: '3', exact: true }).click();
  await page.locator('.tb-mode', { hasText: 'Against more computers' }).click();
  await expect(page.locator('.ld-seat')).toHaveCount(4);
  await expect(page.locator('.tb-player')).toHaveCount(4);
  // you open; once a computer has bid, B calls Bluff
  for (let i = 0; i < 60; i++) {
    if (await page.locator('.ld-next').isVisible()) break;
    if (await page.locator('.ld-bluff').isVisible()) { await page.keyboard.press('b'); continue; }
    if (await page.locator('.ld-bid').isVisible()) { await page.locator('.ld-bid').click(); continue; }
    await page.waitForTimeout(200);
  }
  await expect(page.locator('.ld-next')).toBeVisible({ timeout: 10_000 });
  expect(errors.list).toEqual([]);
});
