import { test, expect } from '@playwright/test';
import { watchErrors as watchAll, skipIntros, loadGames } from './helpers.mjs';

/** Page errors, ignoring registration problems of other games (they have their own tests). */
function watchErrors(page) {
  const all = watchAll(page);
  return { get list() { return all.filter((e) => !/game "(?!tile-match"|tile-rummy")[a-z0-9-]+" not registered/.test(e)); } };
}

/** Stores options for a game (as the option buttons would) before it opens. */
async function setOptions(page, id, options) {
  await page.evaluate(({ id, options }) => {
    for (const [k, v] of Object.entries(options)) App.store.set(App.profile.key('g:' + id + ':set:' + k), v);
  }, { id, options });
}

test.describe('Tile Match', () => {
  test('rules: every layout deals a board that can be cleared', async ({ page }) => {
    await skipIntros(page);
    await page.goto('./#/');
    await loadGames(page, ['tile-match']);
    const r = await page.evaluate(() => {
      const R = App.tileMatchRules;
      const out = {};
      for (const id of R.ORDER) {
        const B = R.boardOf(id);
        const res = { n: B.n, size: R.SIZE[id], ok: 0, seeds: 4 };
        for (let seed = 1; seed <= res.seeds; seed++) {
          const d = R.deal(B, App.makeRng(seed * 7919), ['easy', 'normal', 'hard'][seed % 3]);
          if (!d) continue;
          // follow the order the deal was built from: every pair must be free and match when it is taken
          const alive = new Array(B.n).fill(true);
          let fine = true;
          for (const [a, b] of d.order) {
            if (!R.isFree(B, alive, a) || !R.isFree(B, alive, b) || !R.matches(d.faces[a], d.faces[b])) { fine = false; break; }
            alive[a] = alive[b] = false;
          }
          if (fine && alive.every((x) => !x)) res.ok++;
        }
        out[id] = res;
      }
      return out;
    });
    for (const [id, res] of Object.entries(r)) {
      expect(res.n, id).toBe(res.size);
      expect(res.n % 2, id).toBe(0);
      expect(res.ok, id).toBe(res.seeds);
    }
  });

  test('rules: free tiles, matching flowers and seasons, and a shuffle that can be cleared again', async ({ page }) => {
    await skipIntros(page);
    await page.goto('./#/');
    await loadGames(page, ['tile-match']);
    const r = await page.evaluate(() => {
      const R = App.tileMatchRules;
      // three in a row with one on top of the middle: the ends are free, the middle is covered
      const B = R.board([[0, 0, 0], [2, 0, 0], [4, 0, 0], [2, 0, 1]]);
      const all = [true, true, true, true];
      const free = [0, 1, 2, 3].map((i) => R.isFree(B, all, i));
      const freeAfter = R.isFree(B, [true, true, true, false], 1);
      // half way through a real deal: a shuffle keeps the remaining tiles clearable
      const P = R.boardOf('pyramid');
      const d = R.deal(P, App.makeRng(42), 'normal');
      const alive = new Array(P.n).fill(true);
      d.order.slice(0, 10).forEach(([a, b]) => { alive[a] = alive[b] = false; });
      const sh = R.reshuffle(P, d.faces, alive, App.makeRng(5));
      const counts = (faces) => { const c = {}; alive.forEach((x, i) => { if (x) c[faces[i]] = (c[faces[i]] || 0) + 1; }); return JSON.stringify(Object.entries(c).sort()); };
      return {
        free, freeAfter,
        flowers: R.matches(34, 37), seasons: R.matches(38, 41), mixed: R.matches(34, 38), same: R.matches(5, 5), other: R.matches(5, 6),
        sure: sh.sure, sameTiles: counts(sh.faces) === counts(d.faces), solvable: R.solvable(P, sh.faces, alive, 50000),
        hint: !!R.hintPair(P, d.faces, new Array(P.n).fill(true)),
      };
    });
    expect(r.free).toEqual([true, false, true, true]);
    expect(r.freeAfter).toBe(false); // both sides closed
    expect([r.flowers, r.seasons, r.mixed, r.same, r.other]).toEqual([true, true, false, true, false]);
    expect(r.sure).toBe(true);
    expect(r.sameTiles).toBe(true);
    expect(r.solvable).toBe(true);
    expect(r.hint).toBe(true);
  });

  test('clear the pyramid with hints, undo a pair, and finish', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = watchErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' }); // the hinted tiles bob up and down otherwise
    await skipIntros(page);
    await page.goto('./#/');
    await setOptions(page, 'tile-match', { layout: 'pyramid', level: 'easy' });
    // a fixed deal: a hint looks ahead within a budget, so with a random one now and then the hints still end in a
    // board without a pair to take (seen on 1 in 40 runs). This deal is cleared by following the hints
    await page.evaluate(() => { App.randomSeed = () => 7; });
    await page.goto('./#/tile-match');
    const tiles = page.locator('.tm-t:not([hidden])');
    await expect(tiles).toHaveCount(56);
    // a blocked tile says so
    await page.locator('.tm-t.blk:not([disabled])').first().click();
    await expect(page.locator('.tm-note')).toContainText('blocked');
    const useHint = async () => {
      await page.keyboard.press('h'); // H: hint
      const pair = page.locator('.tm-t.hint:not([hidden])');
      await expect(pair).toHaveCount(2);
      // remember which two tiles are hinted: the highlight fades after a few seconds
      const at = await page.locator('.tm-t').evaluateAll((els) => els.map((e, i) => (e.classList.contains('hint') && !e.hidden ? i : -1)).filter((i) => i >= 0));
      for (const i of at) await page.locator('.tm-t').nth(i).click();
    };
    await useHint();
    await expect(tiles).toHaveCount(54);
    await page.keyboard.press('Control+z');
    await expect(tiles).toHaveCount(56);
    for (let left = 56; left > 0; left -= 2) {
      await useHint();
      await expect(tiles).toHaveCount(left - 2);
    }
    await expect(page.locator('.modal-bg')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('.modal-bg')).toContainText('Board cleared');
    expect(errors.list).toEqual([]);
  });

  test('the shuffle button deals the tiles again and costs a shuffle', async ({ page }) => {
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto('./#/');
    await setOptions(page, 'tile-match', { layout: 'crossroads', level: 'hard' });
    await page.goto('./#/tile-match');
    await expect(page.locator('.tm-t:not([hidden])')).toHaveCount(64);
    const faces = () => page.locator('.tm-t use').evaluateAll((us) => us.map((u) => u.getAttribute('href')).join());
    const before = await faces();
    await page.locator('.tm-shuffle').click();
    await expect.poll(faces).not.toBe(before);
    await expect(page.locator('.tm-shuffle')).toBeDisabled(); // Hard gives one shuffle
    expect(errors.list).toEqual([]);
  });

  test('the tiles stay under a dialog', async ({ page }) => {
    await skipIntros(page);
    await page.emulateMedia({ reducedMotion: 'reduce' }); // the stage fades in, and while it does it hides the bug
    await page.goto('./#/tile-match');
    await expect(page.locator('.tm-t:not([hidden])')).toHaveCount(144);
    await page.getByRole('button', { name: 'How to play' }).click();
    await expect(page.locator('.modal-bg')).toBeVisible();
    // tiles get a z-index of up to 144 for their draw order; none may poke through the dialog (z-index 100)
    const onTop = await page.locator('.tm-t:not([hidden])').evaluateAll((els) => els.filter((t) => {
      const r = t.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      return x > 0 && y > 0 && x < innerWidth && y < innerHeight && document.elementFromPoint(x, y)?.closest('.tm-t');
    }).length);
    expect(onTop).toBe(0);
  });
});

test.describe('Tile Rummy', () => {
  test('rules: runs, groups, jokers and the first play', async ({ page }) => {
    await skipIntros(page);
    await page.goto('./#/');
    await loadGames(page, ['tile-rummy']);
    const r = await page.evaluate(() => {
      const R = App.tileRummyRules;
      // tile id: colour * 13 + number - 1 (second copy + 52), jokers 104 and 105
      const t = (c, n, copy = 0) => copy * 52 + c * 13 + n - 1;
      const J = 104;
      const info = (ids) => { const i = R.setInfo(ids); return i ? [i.kind, i.value] : null; };
      const sets = {
        run: info([t(0, 4), t(0, 5), t(0, 6)]),
        runGap: info([t(1, 9), J, t(1, 11)]),
        runTop: info([t(2, 12), t(2, 13), J]), // the joker goes below: 11
        group: info([t(0, 7), t(1, 7), t(3, 7)]),
        group4: info([t(0, 7), t(1, 7), t(2, 7), J]),
        twoColours: info([t(0, 4), t(1, 5), t(0, 6)]),
        sameColourGroup: info([t(0, 7), t(0, 7, 1), t(1, 7)]),
        short: info([t(0, 4), t(0, 5)]),
        wrap: info([t(0, 12), t(0, 13), t(0, 1)]),
        five: info([t(0, 7), t(1, 7), t(2, 7), t(3, 7), J]),
      };
      // a small game: player 0 has 10-11-12 red and a 7 group; the table has a blue run 3-6
      const s = { n: 2, hands: [[t(0, 10), t(0, 11), t(0, 12), t(0, 7), t(1, 7), t(2, 7), t(1, 2), t(3, 1)], [t(3, 5), t(3, 6)]], pool: [t(3, 9)], table: [[t(1, 3), t(1, 4), t(1, 5), t(1, 6)]], opened: [false, true], turn: 0, idle: 0, meld: 30, log: null };
      const tbl = s.table;
      const first = {
        enough: R.check(s, tbl.concat([[t(0, 10), t(0, 11), t(0, 12)]])), // 33 points
        tooLittle: R.check(s, tbl.concat([[t(0, 7), t(1, 7), t(2, 7)]])), // 21 points
        both: R.check(s, tbl.concat([[t(0, 10), t(0, 11), t(0, 12)], [t(0, 7), t(1, 7), t(2, 7)]])),
        touches: R.check(s, [[t(1, 2), t(1, 3), t(1, 4), t(1, 5), t(1, 6)], [t(0, 10), t(0, 11), t(0, 12)]]),
        nothing: R.check(s, tbl),
        lost: R.check(s, [[t(0, 10), t(0, 11), t(0, 12)]]),
        stolen: R.check(s, tbl.concat([[t(3, 5), t(3, 6), t(3, 7)]])),
      };
      // after opening: rearranging is free. Split the blue run with a 2 at the front and move the 6 into a new group
      const s2 = Object.assign({}, s, { opened: [true, true] });
      const re = R.check(s2, [[t(1, 2), t(1, 3), t(1, 4), t(1, 5)], [t(1, 6), t(3, 6, 1), J]]);
      s2.hands = [s.hands[0].concat(t(3, 6, 1), J), s.hands[1]];
      const re2 = R.check(s2, [[t(1, 2), t(1, 3), t(1, 4), t(1, 5)], [t(1, 6), t(3, 6, 1), J]]);
      const after = R.rules.apply(s2, { t: [[t(1, 2), t(1, 3), t(1, 4), t(1, 5)], [t(1, 6), t(3, 6, 1), J]] });
      const drew = R.rules.apply(s, { d: 1 });
      const valid = {
        draw: R.rules.valid(s, { d: 1 }), play: R.rules.valid(s, { t: tbl.concat([[t(0, 10), t(0, 11), t(0, 12)]]) }),
        junk: R.rules.valid(s, { t: 'x' }), extra: R.rules.valid(s, { d: 1, x: 1 }),
      };
      // the pool is empty and nobody plays: the lowest rack wins (a joker costs 30)
      const end = { n: 2, hands: [[J], [t(0, 13), t(1, 13)]], pool: [], table: [], opened: [true, true], turn: 0, idle: 0, meld: 30 };
      const e1 = R.rules.apply(end, { d: 1 });
      const e2 = R.rules.apply(e1, { d: 1 });
      return {
        sets, first: Object.fromEntries(Object.entries(first).map(([k, v]) => [k, v.ok ? 'ok' : v.why + (v.value != null ? ':' + v.value : '')])),
        re: re.why, re2: re2.ok, after: { hand: after.hands[0].length, sets: after.table.length, opened: after.opened, turn: after.turn, log: after.log.ids.length },
        drew: { hand: drew.hands[0].length, pool: drew.pool.length, turn: drew.turn, opened: drew.opened[0] },
        valid, e1: [R.rules.result(e1), e1.idle], e2: R.rules.result(e2), won: R.rules.result({ n: 2, hands: [[], [1]], idle: 0 }),
      };
    });
    expect(r.sets).toEqual({
      run: ['run', 15], runGap: ['run', 30], runTop: ['run', 36], group: ['group', 21], group4: ['group', 28],
      twoColours: null, sameColourGroup: null, short: null, wrap: null, five: null,
    });
    expect(r.first).toEqual({ enough: 'ok', tooLittle: 'meld:21', both: 'ok', touches: 'locked', nothing: 'none', lost: 'bad', stolen: 'bad' });
    expect(r.re).toBe('bad'); // those tiles are not on the rack
    expect(r.re2).toBe(true);
    expect(r.after).toEqual({ hand: 7, sets: 2, opened: [true, true], turn: 1, log: 3 });
    expect(r.drew).toEqual({ hand: 9, pool: 0, turn: 1, opened: false });
    expect(r.valid).toEqual({ draw: true, play: true, junk: false, extra: false });
    expect(r.e1).toEqual([null, 1]);
    expect(r.e2).toEqual({ winner: 1 }); // 26 points beats a joker's 30
    expect(r.won).toEqual({ winner: 0 });
  });

  test('computer players only make valid moves and finish the game', async ({ page }) => {
    test.setTimeout(90_000);
    await skipIntros(page);
    await page.goto('./#/');
    await loadGames(page, ['tile-rummy']);
    const r = await page.evaluate(() => {
      const R = App.tileRummyRules, rules = R.rules;
      const out = [];
      for (let g = 0; g < 9; g++) {
        const n = 2 + (g % 3), rng = App.makeRng(500 + g);
        let s = rules.setup(rng, { start: g % 2 ? 10 : 14, tune: { meld: 30, jokers: 2 } }, n);
        const total = s.pool.length + s.hands.flat().length;
        let turns = 0, bad = null;
        while (!rules.result(s) && turns < 600) {
          const m = rules.ai(s, (g + s.turn) % 3, rng);
          if (!rules.valid(s, m)) { bad = m; break; }
          if (JSON.stringify(m).length > 2000) { bad = 'too big'; break; }
          s = rules.apply(s, m);
          turns++;
          if (s.pool.length + s.hands.flat().length + s.table.flat().length !== total) { bad = 'tiles'; break; }
          if (!s.table.every((set) => R.setInfo(set))) { bad = 'table'; break; }
        }
        out.push({ n, total, turns, bad, result: rules.result(s) });
      }
      return out;
    });
    for (const g of r) {
      expect(g.bad).toBeNull();
      expect(g.total).toBe(106);
      expect(g.result).not.toBeNull();
    }
  });

  test('play against the computer through the table and the rack', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto('./#/');
    await page.goto('./#/tile-rummy');
    await loadGames(page, ['tile-rummy']);
    await page.locator('.tb-mode').first().click();
    await expect(page.locator('.tb-player')).toHaveCount(2);
    const rack = page.locator('.tr-rack .tr-t');
    await expect(rack).toHaveCount(14);
    const end = page.locator('.tr-end');

    // a set that is not valid is refused with an explanation, and Reset puts the tiles back
    await expect(end).toHaveText(/Draw a tile/);
    await rack.nth(0).click();
    await expect(rack.nth(0)).toHaveAttribute('aria-pressed', 'true');
    await page.locator('.tr-new').click();
    await expect(rack).toHaveCount(13);
    await expect(page.locator('.tr-table .tr-set.draft')).toHaveCount(1);
    await expect(end).toHaveText('Done');
    await end.click();
    await expect(page.locator('.tr-note .warn')).toBeVisible();
    await page.locator('.tr-reset').click();
    await expect(rack).toHaveCount(14);

    // draw until a first play of 30 points is on the rack, then lay it down tile by tile
    let played = false;
    for (let turn = 0; turn < 30 && !played; turn++) {
      await expect(end).toBeVisible({ timeout: 15_000 });
      const ids = await rack.evaluateAll((els) => els.map((e) => +e.getAttribute('data-k')));
      const sets = await page.evaluate((ids) => {
        const R = App.tileRummyRules;
        const sets = R.handSets(ids, 3000, true);
        return sets.reduce((v, s) => v + R.setInfo(s).value, 0) >= 30 ? sets : null;
      }, ids);
      if (!sets) {
        const before = await page.locator('.tr-bar .tr-chip').first().textContent();
        await end.click();
        await expect(page.locator('.tr-bar .tr-chip').first()).not.toHaveText(before);
        continue;
      }
      for (const set of sets) {
        for (const id of set) await page.locator(`.tr-rack .tr-t[data-k="${id}"]`).click();
        await page.locator('.tr-new').click();
      }
      await expect(page.locator('.tr-bar .tr-chip.ok')).toBeVisible();
      const left = await rack.count();
      await end.click();
      await expect(page.locator('.tr-table .tr-set:not(.draft)')).not.toHaveCount(0);
      await expect(rack).toHaveCount(left);
      played = true;
    }
    expect(played).toBe(true);
    expect(errors.list).toEqual([]);
  });

  test('together on one device the rack is covered between turns, and more computers can join', async ({ page }) => {
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto('./#/tile-rummy');
    await page.locator('.tb-mode').first().waitFor();
    await page.evaluate(() => {
      App.shell.unmount();
      App.shell.mount(App.byId['tile-rummy'], document.getElementById('app'), { mode: 'local', players: [{ name: 'Ann', avatar: '🙂', local: true }, { name: 'Bob', avatar: '😎', local: true }] });
    });
    await expect(page.locator('.tr-cover')).toContainText('Ann');
    await expect(page.locator('.tr-rack .tr-t')).toHaveCount(0);
    await page.getByRole('button', { name: 'Show my tiles' }).click();
    await expect(page.locator('.tr-rack .tr-t')).toHaveCount(14);
    await page.keyboard.press('e'); // E: draw a tile
    await expect(page.locator('.tr-cover')).toContainText('Bob', { timeout: 4000 });
    await expect(page.locator('.tr-rack .tr-t')).toHaveCount(0);
    await expect(page.locator('.tb-player .sc').first()).toHaveText('15');

    // the start screen offers a table with more computers
    await page.goto('./#/');
    await page.goto('./#/tile-rummy');
    await page.locator('.tr-crowd').click();
    await expect(page.locator('.tb-player')).toHaveCount(3);
    await expect(page.locator('.tr-rack .tr-t')).toHaveCount(14);
    expect(errors.list).toEqual([]);
  });
});
