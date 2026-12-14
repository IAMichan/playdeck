import { test, expect } from '@playwright/test';
import { watchErrors as watchAll, skipIntros, loadGames } from './helpers.mjs';

/* Hidden Army (js/games/hidden-army.js): setup, movement, fights, the end of the game, the back-and-forth rule, a
   computer that only uses what it may know, and full rounds through the interface. Squares: i = row * 8 + col, row 0
   at the top; seat 0 sets up on rows 6 and 7, seat 1 on rows 0 and 1; the lakes are 26 (C5) and 37 (F4).
   Ranks: 0 Egg, 1 Mouse, 2 Beaver, 3 Owl, 4 Badger, 5 Fox, 6 Wolf, 7 Bear, 8 Lion, 9 Trap. */

const ID = 'hidden-army';

/** Page errors, ignoring registration problems of other games (they have their own tests). */
function watchErrors(page) {
  const all = watchAll(page);
  return { get list() { return all.filter((e) => !/game "(?!hidden-army")[a-z0-9-]+" not registered/.test(e)); } };
}

/** Opens the game and loads its rules; window.haPos(pieces, turn, tune) builds a play position from
    [square, owner, rank, known?, moved?] entries. */
async function openRules(page) {
  await skipIntros(page);
  await page.addInitScript(() => {
    window.haPos = (pieces, turn = 0, tune) => {
      const R = App.byId['hidden-army'].rules;
      const s = R.setup(App.makeRng(1), tune ? { tune } : {}, 2);
      Object.assign(s, { phase: 'play', turn, b: Array(64).fill(-1), pc: [] });
      for (const [sq, o, r, k = 0, m = 0] of pieces) { s.b[sq] = s.pc.length; s.pc.push([o, r, k, m]); }
      return s;
    };
  });
  await page.goto('./#/' + ID);
  await loadGames(page, [ID]);
}

test.describe('hidden army: rules', () => {
  test('setup: each side places its whole army secretly in its two back rows', async ({ page }) => {
    const errors = watchErrors(page);
    await openRules(page);
    const r = await page.evaluate(() => {
      const R = App.byId['hidden-army'].rules;
      const army = [8, 7, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 9, 9, 0];
      let s = R.setup(App.makeRng(5), {}, 2);
      const start = { phase: s.phase, turn: s.turn, pieces: s.pc.length, moves: R.moves(s).length };
      const bad = [
        army.slice(0, 15), army.concat(1), [8, 8, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 9, 9, 0], [8, 7, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 9, 0, 0],
        army.map((x) => x + 0.5), 'army', null,
      ].map((a) => R.valid(s, { army: a }));
      const shuffled = army.slice().reverse();
      const ok = R.valid(s, { army: shuffled });
      s = R.apply(s, { army: shuffled });
      const after0 = { phase: s.phase, turn: s.turn, at48: s.pc[s.b[48]], at63: s.pc[s.b[63]], top: s.b.slice(0, 16).every((x) => x < 0) };
      s = R.apply(s, { army });
      return {
        start, bad, ok, after0,
        after1: { phase: s.phase, turn: s.turn, pieces: s.pc.length, at0: s.pc[s.b[0]], at15: s.pc[s.b[15]], middle: s.b.slice(16, 48).every((x) => x < 0), hidden: s.pc.every((p) => !p[2] && !p[3]) },
        result: R.result(s),
        // the computer's setup: always valid, the Egg in the back row from the normal level on
        aiOk: [0, 1, 2].every((lv) => [1, 2, 3, 4, 5].every((seed) => R.valid(R.setup(App.makeRng(1), {}, 2), R.ai(R.setup(App.makeRng(1), {}, 2), lv, App.makeRng(seed))))),
        eggBack: [1, 2].every((lv) => [1, 2, 3, 4, 5, 6].every((seed) => R.ai(R.setup(App.makeRng(1), {}, 2), lv, App.makeRng(seed)).army.indexOf(0) >= 8)),
      };
    });
    expect(r.start).toEqual({ phase: 'setup', turn: 0, pieces: 0, moves: 1 });
    expect(r.bad).toEqual([false, false, false, false, false, false, false]);
    expect(r.ok).toBe(true);
    expect(r.after0).toEqual({ phase: 'setup', turn: 1, at48: [0, 0, 0, 0], at63: [0, 8, 0, 0], top: true });
    expect(r.after1).toEqual({ phase: 'play', turn: 0, pieces: 32, at0: [1, 8, 0, 0], at15: [1, 0, 0, 0], middle: true, hidden: true });
    expect(r.result).toBeNull();
    expect(r.aiOk).toBe(true);
    expect(r.eggBack).toBe(true);
    expect(errors.list).toEqual([]);
  });

  test('movement: one square orthogonally, never into a lake, the Owl flies in straight lines', async ({ page }) => {
    const errors = watchErrors(page);
    await openRules(page);
    const r = await page.evaluate(() => {
      const R = App.byId['hidden-army'].rules;
      const to = (s, f) => R.moves(s).filter((m) => m.f === f).map((m) => m.t).sort((a, b) => a - b);
      const enemy = [[0, 1, 6]];
      // a Wolf beside the lake on 26, an Owl on 34 under that lake with an enemy on 36 and its own Fox on 42
      const s = haPos([[25, 0, 6], [34, 0, 3], [36, 1, 5], [42, 0, 5], [60, 0, 9], [61, 0, 0]].concat(enemy));
      const owl1 = haPos([[34, 0, 3], [36, 1, 5]].concat(enemy), 0, { owl: 1, rep: 3, cap: 200, err: 1 });
      const fly = R.apply(haPos([[58, 0, 3]].concat(enemy)), { f: 58, t: 34 });
      const step = R.apply(haPos([[58, 0, 3]].concat(enemy)), { f: 58, t: 50 });
      return {
        wolf: to(s, 25), owl: to(s, 34), trap: to(s, 60), egg: to(s, 61), owl1: to(owl1, 34),
        diag: R.valid(s, { f: 25, t: 16 }), lake: R.valid(s, { f: 25, t: 26 }), own: R.valid(s, { f: 34, t: 42 }),
        flyKnown: fly.pc[fly.b[34]][2], stepKnown: step.pc[step.b[50]][2], moved: step.pc[step.b[50]][3],
      };
    });
    expect(r.wolf).toEqual([17, 24, 33]); // 26 is a lake
    expect(r.owl).toEqual([32, 33, 35, 36]); // up: lake; down: own Fox; right: stops on the enemy it attacks
    expect(r.trap).toEqual([]);
    expect(r.egg).toEqual([]);
    expect(r.owl1).toEqual([33, 35, 42]); // one square at a time
    expect([r.diag, r.lake, r.own]).toEqual([false, false, false]);
    expect(r.flyKnown).toBe(1); // a long flight gives the Owl away
    expect(r.stepKnown).toBe(0);
    expect(r.moved).toBe(1);
    expect(errors.list).toEqual([]);
  });

  test('fights: higher rank wins, Mouse beats Lion when attacking, only a Beaver clears a Trap', async ({ page }) => {
    const errors = watchErrors(page);
    await openRules(page);
    const r = await page.evaluate(() => {
      const R = App.byId['hidden-army'].rules;
      const F = R.fight;
      const table = {
        mouseLion: F(1, 8), lionMouse: F(8, 1), beaverTrap: F(2, 9), wolfTrap: F(6, 9), lionTrap: F(8, 9),
        foxFox: F(5, 5), foxBear: F(5, 7), bearFox: F(7, 5), mouseEgg: F(1, 0), owlBadger: F(3, 4),
      };
      // one fight on the board: attacker on 40 (seat 0) onto 32 (seat 1); spare pieces keep both sides able to move
      const spare = [[63, 0, 4], [0, 1, 4]];
      const fightOn = (a, d) => {
        const s = R.apply(haPos([[40, 0, a], [32, 1, d]].concat(spare)), { f: 40, t: 32 });
        const at = (sq) => (s.b[sq] < 0 ? null : s.pc[s.b[sq]]);
        return { on32: at(32), on40: at(40), lost: s.lost, fx: s.fx && s.fx.out, ev: s.ev[0], res: R.result(s) };
      };
      return {
        table, mouseLion: fightOn(1, 8), lionMouse: fightOn(8, 1), beaverTrap: fightOn(2, 9), wolfTrap: fightOn(6, 9),
        tie: fightOn(5, 5), loses: fightOn(5, 7), egg: fightOn(4, 0),
      };
    });
    expect(r.table).toEqual({ mouseLion: 1, lionMouse: 1, beaverTrap: 1, wolfTrap: -1, lionTrap: -1, foxFox: 0, foxBear: -1, bearFox: 1, mouseEgg: 1, owlBadger: -1 });
    expect(r.mouseLion).toMatchObject({ on32: [0, 1, 1, 1], on40: null, lost: [[], [8]], fx: 1, ev: [1, 0], res: null });
    expect(r.lionMouse).toMatchObject({ on32: [0, 8, 1, 1], lost: [[], [1]], ev: [0, 0] });
    expect(r.beaverTrap).toMatchObject({ on32: [0, 2, 1, 1], lost: [[], [9]], ev: [0, 1] });
    expect(r.wolfTrap).toMatchObject({ on32: [1, 9, 1, 0], on40: null, lost: [[6], []], fx: -1 }); // the Trap stays, revealed
    expect(r.tie).toMatchObject({ on32: null, on40: null, lost: [[5], [5]], fx: 0 });
    expect(r.loses).toMatchObject({ on32: [1, 7, 1, 0], on40: null, lost: [[5], []] });
    expect(r.egg).toMatchObject({ on32: [0, 4, 1, 1], res: { winner: 0, reason: 'egg' } });
    expect(errors.list).toEqual([]);
  });

  test('the end: the Egg, no movable pieces left, the move limit', async ({ page }) => {
    const errors = watchErrors(page);
    await openRules(page);
    const r = await page.evaluate(() => {
      const R = App.byId['hidden-army'].rules;
      // seat 1 keeps only a Trap and its Egg: after seat 0 moves, seat 1 is stuck and loses
      let stuck = haPos([[40, 0, 6], [62, 0, 0], [0, 1, 9], [1, 1, 0]]);
      const before = R.result(stuck);
      stuck = R.apply(stuck, { f: 40, t: 32 });
      // the last piece that could move is lost in a fight: no moves, game over
      const last = R.apply(haPos([[40, 0, 8], [62, 0, 0], [32, 1, 5], [1, 1, 0]]), { f: 40, t: 32 });
      // the move limit (here 40 moves each): a draw
      let lim = haPos([[40, 0, 6], [62, 0, 0], [0, 1, 6], [7, 1, 0]], 0, { owl: 7, rep: 3, cap: 40, err: 1 });
      lim.ply = 79;
      lim = R.apply(lim, { f: 40, t: 32 });
      return { before, stuck: R.result(stuck), noMoves: R.moves(stuck).length, last: R.result(last), lim: R.result(lim) };
    });
    expect(r.before).toBeNull();
    expect(r.stuck).toEqual({ winner: 0, reason: 'stuck' });
    expect(r.noMoves).toBe(0);
    expect(r.last).toEqual({ winner: 0, reason: 'stuck' });
    expect(r.lim).toEqual({ winner: -1, reason: 'limit' });
    expect(errors.list).toEqual([]);
  });

  test('back and forth: at most three times there and back between the same two squares', async ({ page }) => {
    const errors = watchErrors(page);
    await openRules(page);
    const r = await page.evaluate(() => {
      const R = App.byId['hidden-army'].rules;
      let s = haPos([[40, 0, 6], [62, 0, 0], [0, 1, 6], [7, 1, 0]]);
      const seen = [];
      for (let i = 0; i < 6; i++) {
        s = R.apply(s, i % 2 ? { f: 32, t: 40 } : { f: 40, t: 32 });
        s = R.apply(s, i % 2 ? { f: 1, t: 0 } : { f: 0, t: 1 });
        seen.push(R.valid(s, i % 2 ? { f: 40, t: 32 } : { f: 32, t: 40 }));
      }
      // another move breaks the run, after which the old route is open again
      const other = R.valid(s, { f: 40, t: 48 });
      let t = R.apply(s, { f: 40, t: 48 });
      t = R.apply(t, { f: 0, t: 8 });
      const again = R.valid(t, { f: 48, t: 40 });
      // the Sandbox value: once there and back
      let one = haPos([[40, 0, 6], [62, 0, 0], [0, 1, 6], [7, 1, 0]], 0, { owl: 7, rep: 1, cap: 200, err: 1 });
      one = R.apply(R.apply(R.apply(R.apply(one, { f: 40, t: 32 }), { f: 0, t: 1 }), { f: 32, t: 40 }), { f: 1, t: 0 });
      return { seen, other, again, one: R.valid(one, { f: 40, t: 32 }) };
    });
    expect(r.seen).toEqual([true, true, true, true, true, false]);
    expect(r.other).toBe(true);
    expect(r.again).toBe(true);
    expect(r.one).toBe(false);
    expect(errors.list).toEqual([]);
  });

  test('the computer only uses what it may know, and computer games reach the end', async ({ page }) => {
    test.slow();
    const errors = watchErrors(page);
    await openRules(page);
    const r = await page.evaluate(() => {
      const R = App.byId['hidden-army'].rules;
      const play = (seed, levels, plies) => {
        const rng = App.makeRng(seed);
        let s = R.setup(rng, {}, 2), bad = 0;
        while (!R.result(s) && s.ply < plies) {
          const m = R.ai(s, levels[s.turn], rng);
          if (!R.valid(s, m)) bad++;
          s = R.apply(s, m);
        }
        return { s, bad };
      };
      // swapping the ranks of enemy pieces it cannot see (among those that moved, and among those that did not) never
      // changes its move
      let same = 0, tries = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const { s } = play(seed, [seed % 3, (seed + 1) % 3], 10 + seed * 3);
        if (R.result(s)) continue;
        const me = s.turn, alt = JSON.parse(JSON.stringify(s));
        for (const moved of [0, 1]) {
          const ids = alt.pc.map((p, i) => i).filter((i) => alt.pc[i][0] !== me && !alt.pc[i][2] && alt.pc[i][3] === moved && alt.b.includes(i));
          const ranks = ids.map((i) => alt.pc[i][1]);
          ranks.push(ranks.shift());
          ids.forEach((i, k) => (alt.pc[i][1] = ranks[k]));
        }
        for (const lv of [0, 1, 2]) {
          tries++;
          const a = R.ai(s, lv, App.makeRng(99)), b = R.ai(alt, lv, App.makeRng(99));
          if (a.f === b.f && a.t === b.t) same++;
        }
      }
      // full computer games, every level against every level
      const ends = [];
      let bad = 0;
      for (let g = 0; g < 9; g++) {
        const res = play(100 + g, [g % 3, Math.floor(g / 3)], 1e4);
        bad += res.bad;
        ends.push(R.result(res.s) && R.result(res.s).reason);
      }
      return { same, tries, ends, bad };
    });
    expect(r.tries).toBeGreaterThan(20);
    expect(r.same).toBe(r.tries);
    expect(r.bad).toBe(0);
    expect(r.ends.every((x) => ['egg', 'stuck', 'limit'].includes(x))).toBe(true);
    expect(errors.list).toEqual([]);
  });
});

test.describe('hidden army: playing', () => {
  test('a full game against the computer: setup, keys, hidden pieces and the end', async ({ page }) => {
    test.slow();
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto('./#/' + ID);
    await page.locator('.tb-mode').first().click();
    const sq = (i) => page.locator('.ha-board .ha-sq').nth(i);
    await expect(page.locator('.ha-board .ha-sq')).toHaveCount(64);
    await expect(page.locator('.ha-sq.zone .ha-pc.own')).toHaveCount(16);
    await expect(page.locator('.ha-sq.lake')).toHaveCount(2);
    // keyboard: the first arrow shows the focus, down to the setup rows, Enter picks a piece, Escape drops it
    await page.keyboard.press('ArrowDown');
    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.locator('.ha-sq.sel')).toHaveCount(1);
    await expect(sq(48)).toHaveClass(/sel/);
    await page.keyboard.press('Escape');
    await expect(page.locator('.ha-sq.sel')).toHaveCount(0);
    // swap two pieces by tapping them
    const a = await sq(48).getAttribute('aria-label'), b = await sq(63).getAttribute('aria-label');
    await sq(48).click();
    await sq(63).click();
    expect((await sq(48).getAttribute('aria-label')).replace(/^A2/, '')).toBe(b.replace(/^H1/, ''));
    expect((await sq(63).getAttribute('aria-label')).replace(/^H1/, '')).toBe(a.replace(/^A2/, ''));
    await page.getByRole('button', { name: 'Ready', exact: true }).click();
    // the computer sets up; its pieces show only their backs
    await expect(page.locator('.ha-pc.foe.back')).toHaveCount(16);
    await expect(page.locator('.ha-pc.foe:not(.back)')).toHaveCount(0);
    await expect(page.locator('.ha-status')).toContainText('Your move');
    // a move: tap a piece that can move, then a marked square
    await page.locator('.ha-sq.can').first().click();
    await expect(page.locator('.ha-sq.sel')).toHaveCount(1);
    await expect(page.locator('.ha-sq.tg, .ha-sq.atk').first()).toBeVisible();

    // play on with random moves (preferring fights) until the game ends
    for (let i = 0; i < 600; i++) {
      const state = await page.waitForFunction(() => {
        const t = document.querySelector('.ha-status');
        if (document.querySelector('.modal') || (t && /wins\.|A draw\./.test(t.textContent))) return 'over';
        return t && /Your move\./.test(t.textContent) && document.querySelector('.ha-sq.can') ? 'mine' : false;
      }, null, { timeout: 15000 }).then((h) => h.jsonValue());
      if (state === 'over') break;
      await page.evaluate(() => {
        const pick = (list) => list[Math.floor(Math.random() * list.length)];
        const sel = document.querySelector('.ha-sq.sel');
        if (!sel) pick([...document.querySelectorAll('.ha-sq.can')]).click();
        const atk = [...document.querySelectorAll('.ha-sq.atk')], tg = [...document.querySelectorAll('.ha-sq.tg')];
        const goal = atk.length && (Math.random() < 0.6 || !tg.length) ? pick(atk) : tg.length ? pick(tg) : null;
        if (goal) goal.click(); else document.querySelector('.ha-sq.sel') && document.querySelector('.ha-sq.sel').click();
      });
    }
    await expect(page.locator('.ha-status')).toContainText(/wins\.|A draw\./);
    // at the end every piece is shown
    await expect(page.locator('.ha-pc.back')).toHaveCount(0);
    await expect(page.locator('.modal')).toBeVisible();
    expect(errors.list).toEqual([]);
  });

  test('together on one device: hand-over screens keep each army secret', async ({ page }) => {
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto('./#/' + ID);
    await page.locator('.tb-mode').first().waitFor();
    await page.evaluate((id) => {
      App.shell.unmount();
      App.shell.mount(App.byId[id], document.getElementById('app'), { mode: 'local', players: [{ name: 'Ann', avatar: '🙂', local: true }, { name: 'Bob', avatar: '😎', local: true }] });
    }, ID);
    const cover = page.locator('.ha-cover');
    await expect(cover).toContainText('Hand the device to Ann');
    await expect(page.locator('.ha-play')).toBeHidden();
    await cover.getByRole('button', { name: "I'm Ann" }).click();
    await expect(page.locator('.ha-sq.zone .ha-pc.own')).toHaveCount(16);
    await page.getByRole('button', { name: 'Ready', exact: true }).click();
    // Bob's turn to set up: first the hand-over screen
    await expect(cover).toContainText('Hand the device to Bob');
    await cover.getByRole('button', { name: "I'm Bob" }).click();
    // Bob sees his own army at the bottom (the board is turned) and only the backs of Ann's
    await expect(page.locator('.ha-sq.zone .ha-pc.own')).toHaveCount(16);
    await expect(page.locator('.ha-pc.foe.back')).toHaveCount(16);
    expect(await page.locator('.ha-board .ha-sq').nth(60).getAttribute('class')).toContain('zone');
    await page.getByRole('button', { name: 'Ready', exact: true }).click();
    await expect(cover).toContainText('Hand the device to Ann');
    await cover.getByRole('button', { name: "I'm Ann" }).click();
    await expect(page.locator('.ha-status')).toContainText('Your move');
    await expect(page.locator('.ha-pc.own')).toHaveCount(16);
    await expect(page.locator('.ha-pc.foe.back')).toHaveCount(16);
    // Ann moves a front piece forwards; then Bob gets the hand-over screen
    // one square straight ahead, so even an Owl stays hidden (it only shows itself when it flies further)
    const sq = page.locator('.ha-board .ha-sq');
    const cans = await page.evaluate(() => [...document.querySelectorAll('.ha-board .ha-sq')].flatMap((el, i) => (el.classList.contains('can') ? [i] : [])));
    let stepped = false;
    for (const i of cans) {
      await sq.nth(i).click();
      if (i >= 8 && (await sq.nth(i - 8).getAttribute('class')).includes('tg')) {
        await sq.nth(i - 8).click();
        stepped = true;
        break;
      }
    }
    expect(stepped, 'a piece can step one square forwards').toBe(true);
    await expect(cover).toContainText('Hand the device to Bob');
    await expect(page.locator('.ha-play')).toBeHidden();
    await cover.getByRole('button', { name: "I'm Bob" }).click();
    await expect(page.locator('.ha-status')).toContainText('Your move');
    // Ann's moved piece is still hidden from Bob, but marked as moved
    await expect(page.locator('.ha-pc.foe.back.moved')).toHaveCount(1);
    expect(errors.list).toEqual([]);
  });
});

test('the tutorial walks through setup and a first move', async ({ page }) => {
  const errors = watchErrors(page);
  await skipIntros(page);
  await page.goto('./#/' + ID);
  await page.locator('.tb-mode').first().waitFor();
  await page.evaluate((id) => App.shell.startTutorial(App.byId[id]), ID);
  const bubble = page.locator('.coach-bubble');
  await expect(bubble).toContainText('Step 1 of 6');
  await page.locator('.tb-mode').first().click();
  await expect(bubble).toContainText('Step 2 of 6');
  await page.locator('.coach-next').click();
  await expect(bubble).toContainText('Step 3 of 6');
  await page.locator('.ha-board .ha-sq').nth(48).click();
  await page.locator('.ha-board .ha-sq').nth(57).click();
  await expect(bubble).toContainText('Step 4 of 6');
  await page.getByRole('button', { name: 'Ready', exact: true }).click();
  await expect(bubble).toContainText('Step 5 of 6');
  await expect(page.locator('.ha-status')).toContainText('Your move');
  await page.locator('.ha-sq.can').first().click();
  await page.locator('.ha-sq.tg, .ha-sq.atk').first().click();
  await expect(bubble).toContainText('Step 6 of 6');
  await page.locator('.coach-next').click();
  await expect(bubble).toHaveCount(0);
  expect(errors.list).toEqual([]);
});
