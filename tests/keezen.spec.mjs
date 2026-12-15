import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '@playwright/test';
import { allowlist } from './a11y-allowlist.mjs';
import { watchErrors as watchAll, skipIntros, loadGames } from './helpers.mjs';

/* Keezen (js/games/keezen.js): every card's effect, blocking on a start hole, the split seven, the jack, the exact
   finish, playing on with the partner's marbles and the team win, via the rules; whole games played by the computer
   seats; a whole game against the computers through the UI; the hand-over between people on one device. */

function watchErrors(page) {
  const all = watchAll(page);
  return { get list() { return all.filter((e) => !/game "(?!keezen")[a-z0-9-]+" not registered/.test(e)); } };
}

async function openRules(page) {
  await skipIntros(page);
  await page.goto('./#/keezen');
  await loadGames(page, ['keezen']);
}

test.describe('keezen', () => {
  test('rules: ace, king, queen, numbers, the 4 and sending marbles back', async ({ page }) => {
    await openRules(page);
    const r = await page.evaluate(() => {
      const R = App.turnbased.def('keezen').rules, K = R._kz;
      // four people, so no computer plays inside apply(); seat 0 to move
      const mk = (m, hand) => {
        const s = R.setup(App.makeRng(5), { bots: '1' }, 4);
        Object.assign(s, { phase: 'play', act: 0, turn: 0, ev: [], hands: [hand, ['2c'], ['2d'], ['2h']], m: Array(16).fill(-1) });
        Object.entries(m).forEach(([id, p]) => (s.m[id] = p));
        return s;
      };
      const opts = (s, c) => K.optionsFor(s, 0, c).map((o) => o.mv);
      const after = (s, mv) => R.apply(s, mv).m;
      const s1 = mk({ 1: 10 }, ['As', 'Ks', 'Qs', '5s', '4s']);
      return {
        ace: opts(s1, 'As'),
        king: opts(s1, 'Ks'),
        queen: after(s1, { c: 'Qs', k: 1 })[1],
        five: after(s1, { c: '5s', k: 1 })[1],
        back: after(s1, { c: '4s', k: 1 })[1],
        backWrap: after(mk({ 0: 2 }, ['4s']), { c: '4s', k: 0 })[0],
        exit: after(s1, { c: 'Ks', k: 0 })[0],
        // landing on a marble sends it back (any colour)
        hit: (() => { const m = after(mk({ 0: 10, 4: 15 }, ['5s']), { c: '5s', k: 0 }); return [m[0], m[4]]; })(),
        // coming out onto your start hole sends a marble of another colour back
        exitHit: (() => { const m = after(mk({ 4: 0 }, ['Ks']), { c: 'Ks', k: 0 }); return [m[0], m[4]]; })(),
        // not when one of your own stands there: then the king can't be played at all
        exitOwn: opts(mk({ 1: 0 }, ['Ks']), 'Ks'),
        legal: R.valid(s1, { c: 'Qs', k: 1 }),
        illegal: [R.valid(s1, { c: 'Qs', k: 0 }), R.valid(s1, { c: '2c', k: 1 }), R.valid(s1, { c: 'Qs', k: 1, x: 1 })],
      };
    });
    expect(r.ace).toEqual([{ c: 'As', k: 0 }, { c: 'As', k: 1 }]);
    expect(r.king).toEqual([{ c: 'Ks', k: 0 }]);
    expect(r.queen).toBe(22);
    expect(r.five).toBe(15);
    expect(r.back).toBe(6);
    expect(r.backWrap).toBe(62);
    expect(r.exit).toBe(0);
    expect(r.hit).toEqual([15, -1]);
    expect(r.exitHit).toEqual([0, -1]);
    expect(r.exitOwn).toEqual([]);
    expect(r.legal).toBe(true);
    expect(r.illegal).toEqual([false, false, false]);
  });

  test('rules: a marble on its own start hole blocks; the jack swaps', async ({ page }) => {
    await openRules(page);
    const r = await page.evaluate(() => {
      const R = App.turnbased.def('keezen').rules, K = R._kz;
      const mk = (m, hand) => {
        const s = R.setup(App.makeRng(5), { bots: '1' }, 4);
        Object.assign(s, { phase: 'play', act: 0, turn: 0, ev: [], hands: [hand, ['2c'], ['2d'], ['2h']], m: Array(16).fill(-1) });
        Object.entries(m).forEach(([id, p]) => (s.m[id] = p));
        return s;
      };
      const opts = (s, c) => K.optionsFor(s, 0, c).map((o) => o.mv);
      // seat 1's marble 4 stands on its own start (hole 16)
      const b = mk({ 0: 12, 4: 16 }, ['5s', '3s', '4s', '7s', 'Js']);
      const j = mk({ 0: 5, 1: 0, 4: 40, 8: 30, 5: 16 }, ['Js']);
      const m = R.apply(j, { c: 'Js', k: 0, w: 4 }).m;
      return {
        pass: opts(b, '5s'), stop: opts(b, '3s'),
        backPast: opts(mk({ 0: 18, 4: 16 }, ['4s']), '4s'), seven: opts(b, '7s'), jackBlocked: opts(b, 'Js'),
        jack: opts(j, 'Js'), swapped: [m[0], m[4]],
        ownStartBlocksSelf: opts(mk({ 0: 2, 1: 0 }, ['4s']), '4s'),
      };
    });
    expect(r.pass).toEqual([]); // 12 + 5 would pass hole 16
    expect(r.stop).toEqual([{ c: '3s', k: 0 }]); // up to hole 15 is fine
    expect(r.backPast).toEqual([]);
    expect(r.seven).toEqual([]); // the seven can't pass it either, and has no other marble to use
    expect(r.jackBlocked).toEqual([]);
    // the jack: marble 0 (hole 5) with any marble on the track of another colour, not with one on its own start
    expect(r.jack).toEqual([{ c: 'Js', k: 0, w: 4 }, { c: 'Js', k: 0, w: 8 }]);
    expect(r.swapped).toEqual([40, 5]);
    // your own marble on your start blocks you too: marble 0 can't go 4 back past hole 0, marble 1 itself can
    expect(r.ownStartBlocksSelf).toEqual([{ c: '4s', k: 1 }]);
  });

  test('rules: the split seven sends every passed marble back', async ({ page }) => {
    await openRules(page);
    const r = await page.evaluate(() => {
      const R = App.turnbased.def('keezen').rules, K = R._kz;
      const mk = (m, hand) => {
        const s = R.setup(App.makeRng(5), { bots: '1' }, 4);
        Object.assign(s, { phase: 'play', act: 0, turn: 0, ev: [], hands: [hand, ['2c'], ['2d'], ['2h']], m: Array(16).fill(-1) });
        Object.entries(m).forEach(([id, p]) => (s.m[id] = p));
        return s;
      };
      // marble 0 on hole 10 passes an opponent (hole 13) and its partner's marble (hole 15)
      const s = mk({ 0: 10, 4: 13, 8: 15, 1: 40 }, ['7s']);
      const all = R.apply(s, { c: '7s', p: [[0, 7]] });
      const split = R.apply(s, { c: '7s', p: [[0, 2], [1, 5]] });
      return {
        all: [all.m[0], all.m[4], all.m[8], all.st.b7[0], all.st.hit[0]],
        split: [split.m[0], split.m[1], split.m[4], split.m[8]],
        short: R.valid(s, { c: '7s', p: [[0, 6]] }),
        twice: R.valid(s, { c: '7s', p: [[0, 3], [0, 4]] }),
        other: R.valid(s, { c: '7s', p: [[4, 7]] }),
        count: K.optionsFor(s, 0, '7s').length > 3,
        // every enumerated seven is valid
        allValid: K.optionsFor(s, 0, '7s').every((o) => R.valid(s, o.mv)),
      };
    });
    expect(r.all).toEqual([17, -1, -1, 1, 1]);
    expect(r.split).toEqual([12, 45, 13, 15]);
    expect(r.short).toBe(false);
    expect(r.twice).toBe(false);
    expect(r.other).toBe(false);
    expect(r.count).toBe(true);
    expect(r.allValid).toBe(true);
  });

  test('rules: an exact finish, partner takeover and the team win', async ({ page }) => {
    await openRules(page);
    const r = await page.evaluate(() => {
      const R = App.turnbased.def('keezen').rules, K = R._kz;
      const mk = (m, hand) => {
        const s = R.setup(App.makeRng(5), { bots: '1' }, 4);
        Object.assign(s, { phase: 'play', act: 0, turn: 0, ev: [], hands: [hand, ['2c'], ['2d'], ['2h']], m: Array(16).fill(-1) });
        Object.entries(m).forEach(([id, p]) => (s.m[id] = p));
        return s;
      };
      const opts = (s, c) => K.optionsFor(s, 0, c).map((o) => o.mv);
      const f = mk({ 0: 60 }, ['5s', '9s']);
      const full = mk({ 0: 62, 1: 64 }, ['2s', '3s']);
      const trick = R.apply(mk({ 0: 0 }, ['4s', '5h']), { c: '4s', k: 0 });
      trick.act = 0; trick.turn = 0;
      // all four of seat 0 home: it moves its partner's (seat 2) marbles
      const take = mk({ 0: 64, 1: 65, 2: 66, 3: 67, 8: 20 }, ['5s']);
      const seven = mk({ 0: 65, 1: 66, 2: 67, 3: 62, 8: 20 }, ['7s']);
      const win = mk({ 0: 65, 1: 66, 2: 67, 3: 62, 8: 64, 9: 65, 10: 66, 11: 67 }, ['2s']);
      const won = R.apply(win, { c: '2s', k: 3 });
      return {
        five: R.apply(f, { c: '5s', k: 0 }).m[0], nine: opts(f, '9s'),
        blocked: [opts(full, '2s'), opts(full, '3s')].map((l) => l.filter((x) => x.k === 0)),
        inFinish: R.apply(mk({ 0: 64 }, ['As']), { c: 'As', k: 0 }).m[0],
        trick: [trick.m[0], R.apply(trick, { c: '5h', k: 0 }).m[0]],
        ctl: K.ctlOf(take.m, 4, 0), take: opts(take, '5s'),
        seven: R.valid(seven, { c: '7s', p: [[3, 2], [8, 5]] }), sevenM: R.apply(seven, { c: '7s', p: [[3, 2], [8, 5]] }).m.slice(0, 12),
        result: R.result(won), phase: won.phase, before: R.result(win),
        score: [R.score(won, 0), R.score(won, 1)],
      };
    });
    expect(r.five).toBe(65); // rel 60 + 5: finish hole 1
    expect(r.nine).toEqual([]); // too far: the finish has four holes, no going past it
    expect(r.blocked).toEqual([[], []]); // finish hole 0 is taken: no landing on it, no jumping over it
    expect(r.inFinish).toBe(65);
    expect(r.trick).toEqual([60, 65]); // 4 back from the start, then straight into the finish
    expect(r.ctl).toBe(2);
    expect(r.take).toEqual([{ c: '5s', k: 8 }]);
    expect(r.seven).toBe(true); // the rest of a seven goes to the partner's marbles
    expect(r.sevenM).toEqual([65, 66, 67, 64, -1, -1, -1, -1, 25, -1, -1, -1]);
    expect(r.before).toBeNull();
    expect(r.phase).toBe('over');
    expect(r.result).toEqual({ winner: 0 });
    expect(r.score).toEqual([8, 0]);
  });

  test('rules: swapping cards, folding, and deals of 5, 4 and 4', async ({ page }) => {
    await openRules(page);
    const r = await page.evaluate(() => {
      const R = App.turnbased.def('keezen').rules, K = R._kz;
      let s = R.setup(App.makeRng(11), { bots: '1' }, 4);
      const start = { phase: s.phase, sizes: s.hands.map((x) => x.length), act: s.act };
      const gave = s.hands.map((x) => x[0]);
      for (let i = 0; i < 4; i++) s = R.apply(s, { g: s.hands[s.act][0] });
      // (a player who can't play folds at once: its hand is gone)
      const folded = s.ev.filter((e) => e.k === 'fold').map((e) => e.s);
      const got = [0, 1, 2, 3].map((p) => folded.includes(p) || s.hands[p].includes(gave[(p + 2) % 4]));
      // nothing playable (all marbles in the base, no ace or king): the hand is discarded
      const f = R.setup(App.makeRng(5), { bots: '1' }, 4);
      Object.assign(f, { phase: 'play', act: 0, turn: 0, ev: [], hands: [['2s', '5s'], ['As'], ['2d'], ['2h']] });
      K.settle(f);
      return { start, got, phase: s.phase, cards: s.hands.reduce((a, x) => a + x.length, 0) + s.ev.filter((e) => e.k === 'fold').reduce((a, e) => a + e.n, 0), fold: [f.hands[0].length, f.ev[0], f.act] };
    });
    expect(r.start).toEqual({ phase: 'swap', sizes: [5, 5, 5, 5], act: 0 });
    expect(r.got).toEqual([true, true, true, true]);
    expect(r.phase).toBe('play');
    expect(r.cards).toBe(20);
    expect(r.fold).toEqual([0, { k: 'fold', s: 0, n: 2 }, 1]);
  });

  test('whole games with computer seats are legal, deterministic and end with a team home', async ({ page }) => {
    test.slow();
    await openRules(page);
    const r = await page.evaluate(() => {
      const R = App.turnbased.def('keezen').rules;
      const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      const out = { illegal: 0, done: 0, replay: true, sizes: [], home: true, plays: 0 };
      for (let g = 0; g < 6; g++) {
        const opts = { bots: String(g % 3), tune: { marbles: g === 5 ? 2 : 4, first: 5, err: 1 } };
        const n = 1 + (g % 4);
        let s = R.setup(App.makeRng(g + 1), opts, n);
        const moves = [], sizes = s.ev.filter((e) => e.k === 'deal').map((e) => e.n);
        let guard = 0;
        while (!R.result(s) && guard++ < 4000) {
          const m = R.ai(s);
          if (!R.valid(s, m) || (!m.p && !R.moves(s).some((x) => same(x, m)))) out.illegal++;
          moves.push(m);
          s = R.apply(s, m);
          s.ev.forEach((e) => { if (e.k === 'deal') sizes.push(e.n); if (e.k === 'play') out.plays++; });
        }
        if (R.result(s)) out.done++;
        if (g === 0) out.sizes = sizes.slice(0, 7);
        const t = s.win, cnt = s.cnt;
        if (!s.m.every((p, id) => Math.floor(id / cnt) % 2 !== t || p >= 64)) out.home = false;
        let u = R.setup(App.makeRng(g + 1), opts, n);
        moves.forEach((m) => (u = R.apply(u, m)));
        if (!same(u.m, s.m) || u.win !== s.win || u.deals !== s.deals) out.replay = false;
      }
      return out;
    });
    expect(r.illegal).toBe(0);
    expect(r.done).toBe(6);
    expect(r.home).toBe(true);
    expect(r.replay).toBe(true);
    expect(r.sizes).toEqual([5, 4, 4, 5, 4, 4, 5]);
    expect(r.plays).toBeGreaterThan(200);
  });

  test('a game against the computers through the UI, to the end', async ({ page }) => {
    test.slow();
    const errors = watchErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await skipIntros(page);
    await page.goto('./#/');
    await loadGames(page, ['keezen']);
    // the Sandbox: one marble each and fast animations, so a whole game fits in a test. A fixed deal: with a random
    // one the computers sometimes win before you have played twice, so the same game every time, one you win
    // after 18 turns
    await page.evaluate(() => {
      const g = App.byId.keezen;
      App.tune.items(g).forEach((t) => App.tune.set(g, t, 'sandbox', t.key === 'marbles' ? 1 : t.key === 'speed' ? 2.5 : t.def));
      App.store.set(App.profile.key('g:keezen:set:bots'), '0');
      App.randomSeed = () => 16;
    });
    await page.goto('./#/keezen/sandbox');
    await page.locator('.tb-mode', { hasText: 'Against the computer' }).click();
    await expect(page.locator('.kz-board')).toBeVisible();
    await expect(page.locator('.kz-seat')).toHaveCount(4);
    await expect(page.locator('.kz-m')).toHaveCount(4);
    // first: give your partner a card
    await expect(page.locator('.kz-note')).toContainText('Give Juul a card');
    await expect(page.locator('.kz-hand .kz-card.ok')).toHaveCount(5);
    await page.locator('.kz-hand .kz-card.ok').first().click();
    let turns = 0;
    const end = page.locator('.modal', { hasText: /You won|You lost/ });
    for (let i = 0; i < 400 && !(await end.isVisible()); i++) {
      const ok = page.locator('.kz-hand.mine .kz-card.ok');
      await Promise.race([ok.first().waitFor({ timeout: 30_000 }), end.waitFor({ timeout: 30_000 })]).catch(() => {});
      if (await end.isVisible()) break;
      if (!(await ok.count())) continue;
      const before = await page.locator('.kz-hand .kz-card').count();
      if (!(await ok.first().click({ timeout: 5000 }).then(() => true, () => false))) continue;
      // the swap needs one tap; a move needs a marble (and with a seven its holes, with a jack the marble to swap
      // with: never the one already picked, tapping that one again lets it go)
      for (let j = 0; j < 12; j++) {
        if ((await page.locator('.kz-hand .kz-card').count()) < before || !(await page.locator('.kz-hand.mine').count())) break;
        const dest = page.locator('.kz-dest');
        const tap = (await dest.count()) ? dest.first() : page.locator('.kz-m.can:not(.pick)').last();
        if (!(await tap.count()) || !(await tap.click({ timeout: 5000 }).then(() => true, () => false))) break;
      }
      turns++;
    }
    await expect(end).toBeVisible({ timeout: 30_000 });
    expect(turns).toBeGreaterThan(1);
    expect(errors.list).toEqual([]);
  });

  test('the seven and the jack through the UI', async ({ page }) => {
    const errors = watchErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await skipIntros(page);
    await page.goto('./#/keezen');
    await page.locator('.tb-mode').first().waitFor();
    // a position to start from: Ann (seat 0) holds a 7, a jack and a 5, with marbles on holes 10 and 30
    await page.evaluate(() => {
      const R = App.turnbased.def('keezen').rules, orig = R.setup;
      R.setup = (...a) => {
        const s = orig(...a);
        R.setup = orig;
        Object.assign(s, { phase: 'play', act: 0, turn: 0, ev: [], hands: [['7s', 'Jh', '5d'], ['2c', '3c'], ['2d', '3d'], ['2h', '3h']], m: Array(16).fill(-1) });
        Object.assign(s.m, { 0: 10, 1: 30, 4: 13, 12: 40, 8: 55 });
        return s;
      };
      App.shell.unmount();
      App.shell.mount(App.byId.keezen, document.getElementById('app'), { mode: 'local', players: [{ name: 'Ann', avatar: '🙂', local: true }] });
    });
    const red = (n) => page.locator('.kz-m[aria-label^="Red ' + n + ' "]');
    await page.locator('.kz-hand .kz-card[data-c="7s"]').click();
    await expect(page.locator('.kz-m.can')).toHaveCount(2);
    await red(1).click();
    await expect(page.locator('.kz-dest')).toHaveCount(7);
    await page.locator('.kz-dest', { hasText: '3' }).click();
    // the preview: marble 1 landed on hole 13 and sent blue back
    await expect(red(1)).toHaveAttribute('aria-label', /13 steps/);
    await expect(page.locator('.kz-m[aria-label^="Blue 1 "]')).toHaveAttribute('aria-label', /in the base/);
    await expect(page.locator('.kz-steps i.on')).toHaveCount(3);
    // another card starts over
    await page.getByRole('button', { name: 'Other card' }).click();
    await expect(red(1)).toHaveAttribute('aria-label', /10 steps/);
    await page.locator('.kz-hand .kz-card[data-c="7s"]').click();
    await red(1).click();
    await page.locator('.kz-dest', { hasText: '3' }).click();
    await red(2).click();
    await page.locator('.kz-dest', { hasText: '4' }).click();
    await expect(page.locator('.kz-hand .kz-card[data-c="7s"]')).toHaveCount(0);
    await expect(red(2)).toHaveAttribute('aria-label', /34 steps/);
    // the computers play; then the jack: red 2 (hole 34) swaps with yellow (hole 55)
    await expect(page.locator('.kz-hand.mine .kz-card[data-c="Jh"]')).toBeVisible({ timeout: 20_000 });
    const yellowAt = await page.locator('.kz-m[aria-label^="Yellow 1 "]').getAttribute('aria-label');
    await page.locator('.kz-hand .kz-card[data-c="Jh"]').click();
    await red(2).click();
    await page.locator('.kz-m[aria-label^="Yellow 1 "]').click();
    await expect(page.locator('.kz-hand .kz-card[data-c="Jh"]')).toHaveCount(0);
    expect(yellowAt).toMatch(/steps from its start/);
    await expect(page.locator('.kz-m[aria-label^="Yellow 1 "]')).toHaveAttribute('aria-label', /2 steps from its start/, { timeout: 10_000 });
    expect(errors.list).toEqual([]);
  });

  test('two people on one device hand the device over; computers fill the other seats', async ({ page }) => {
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto('./#/keezen');
    await page.locator('.tb-mode').first().waitFor();
    await page.evaluate(() => {
      App.shell.unmount();
      App.shell.mount(App.byId.keezen, document.getElementById('app'), { mode: 'local', players: [{ name: 'Ann', avatar: '🙂', local: true }, { name: 'Bob', avatar: '😎', local: true }] });
    });
    await expect(page.locator('.kz-cover')).toContainText('Ann');
    await expect(page.locator('.kz-hand .kz-card')).toHaveCount(0);
    await page.locator('.kz-cover .btn').click();
    await expect(page.locator('.kz-hand .kz-card.ok')).toHaveCount(5);
    await expect(page.locator('.kz-board')).toContainText('Pixel');
    await expect(page.locator('.kz-board')).toContainText('Juul');
    // Ann gives a card: then Bob's turn, behind the cover again
    await page.locator('.kz-hand .kz-card.ok').first().click();
    await expect(page.locator('.kz-cover')).toContainText('Bob', { timeout: 10_000 });
    expect(errors.list).toEqual([]);
  });

  test('the tutorial: give a card, play an ace or king, move a marble', async ({ page }) => {
    const errors = watchErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await skipIntros(page);
    await page.goto('./#/keezen');
    await page.locator('.tb-mode').first().waitFor();
    await page.evaluate(() => App.shell.startTutorial(App.byId.keezen));
    const bubble = page.locator('.coach-bubble');
    await expect(bubble).toContainText('Step 1 of 5');
    await page.locator('.coach-next').click();
    await expect(bubble).toContainText('Step 2 of 5');
    // the fixed deal holds an ace and a king: give away something else
    await expect(page.locator('.kz-hand .kz-card[data-c="As"]')).toBeVisible();
    await page.locator('.kz-hand .kz-card[data-c="6d"]').click();
    await expect(bubble).toContainText('Step 3 of 5');
    await page.locator('.kz-hand.mine .kz-card[data-c="As"]').click({ timeout: 20_000 });
    await expect(bubble).toContainText('Step 4 of 5');
    await page.locator('.kz-m.can').first().click();
    await expect(bubble).toContainText('Step 5 of 5');
    await page.locator('.coach-next').click();
    await expect(bubble).toHaveCount(0);
    await expect(page.locator('.kz-m[aria-label^="Red "][aria-label*="on its start hole"]')).toHaveCount(1, { timeout: 10_000 });
    expect(errors.list).toEqual([]);
  });

  test('the board passes the accessibility checks, light and dark @chromium-only', async ({ page }) => {
    for (const scheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await skipIntros(page);
      await page.goto('./#/keezen/level/1');
      await expect(page.locator('.kz-hand .kz-card.ok')).toHaveCount(5);
      await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach((m) => m.remove()));
      const { violations } = await new AxeBuilder({ page }).include('.kz').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const report = violations.filter((v) => !allowlist.some((a) => a.rule === v.id && a.where === '*')).map((v) => v.id + ': ' + v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', '));
      expect(report, scheme).toEqual([]);
    }
  });

  test('a level starts straight at the table', async ({ page }) => {
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto('./#/keezen/level/1');
    await expect(page.locator('.kz-board')).toBeVisible();
    await expect(page.locator('.kz-hand .kz-card.ok')).toHaveCount(5);
    expect(errors.list).toEqual([]);
  });
});
