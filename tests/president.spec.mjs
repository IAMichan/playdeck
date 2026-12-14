import { test, expect } from '@playwright/test';
import { watchErrors as watchAll, skipIntros, loadGames } from './helpers.mjs';

/* President (js/games/president.js): sets and their order, clearing the pile with a 2 and when everyone passes, the
   finishing order and titles, the card exchange between rounds, whole matches played by the computer seats and a match
   against the computer through the UI up to the end screen. */

function watchErrors(page) {
  const all = watchAll(page);
  return { get list() { return all.filter((e) => !/game "(?!president")[a-z0-9-]+" not registered/.test(e)); } };
}

async function openRules(page) {
  await skipIntros(page);
  await page.goto('./#/president');
  await loadGames(page, ['president']);
}

test.describe('president', () => {
  test('sets: same value, at most four, jokers fill in; a set beats the same count of a lower value', async ({ page }) => {
    await openRules(page);
    const r = await page.evaluate(() => {
      const P = App.turnbased.def('president').rules._pr;
      const c = (cards, wild = 1) => P.comboOf(cards, wild);
      return {
        single: c(['7k']), pair: c(['7k', '7h']), mixed: c(['7k', '8h']), five: c(['7k', '7h', '7r', '7s', 'X1']),
        wildPair: c(['9k', 'X1']), tameJoker: c(['9k', 'X1'], 0), jokers: c(['X1', 'X2'], 0),
        // 3 low … A, 2 high, joker highest
        order: [c(['3k']).r < c(['Ak']).r, c(['Ak']).r < c(['2k']).r, c(['2k']).r < c(['X1']).r],
        beats: [P.beats(c(['8k', '8h']), c(['7k', '7h'])), P.beats(c(['8k']), c(['7k', '7h'])), P.beats(c(['7r', '7s']), c(['7k', '7h'])), P.beats(c(['3k']), null)],
        clears: [P.clears(c(['2k']), 1), P.clears(c(['X1']), 1), P.clears(c(['9k', '9h', '9r', '9s']), 1), P.clears(c(['9k', '9h', '9r', '9s']), 0), P.clears(c(['Ak']), 1)],
        lead: P.playsFrom(['5k', '5h', '9s'], null, 1).map((x) => x.join(' ')),
        follow: P.playsFrom(['4k', '6k', '6h', 'Vr', 'X1'], P.comboOf(['5k', '5r'], 1), 1).map((x) => x.join(' ')),
        followTame: P.playsFrom(['4k', '6k', '6h', 'Vr', 'X1'], P.comboOf(['5k', '5r'], 1), 0).map((x) => x.join(' ')),
        canon: P.canonical(['X2', '8k'], ['8k', 'X1', 'X2']),
      };
    });
    expect(r.single).toEqual({ n: 1, r: 4 });
    expect(r.pair).toEqual({ n: 2, r: 4 });
    expect(r.mixed).toBeNull();
    expect(r.five).toBeNull();
    expect(r.wildPair).toEqual({ n: 2, r: 6 });
    expect(r.tameJoker).toBeNull();
    expect(r.jokers).toEqual({ n: 2, r: 13 });
    expect(r.order).toEqual([true, true, true]);
    expect(r.beats).toEqual([true, false, false, true]);
    expect(r.clears).toEqual([true, true, true, false, false]);
    expect(r.lead).toEqual(['5k', '5h', '5k 5h', '9s']);
    expect(r.follow).toEqual(['6k 6h', '6k X1', '6h X1', 'Vr X1']);
    expect(r.followTame).toEqual(['6k 6h']);
    expect(r.canon).toEqual(['8k', 'X1']);
  });

  test('a 2 clears the pile and its player leads again; when everyone else passes, the last player leads', async ({ page }) => {
    await openRules(page);
    const r = await page.evaluate(() => {
      const R = App.turnbased.def('president').rules;
      let s = R.setup(App.makeRng(5), { table: '4', rounds: '3', jokers: '0' }, 4); // four people, no computer seats
      Object.assign(s, { phase: 'play', act: 0, turn: 0, pile: [], last: -1, passed: [false, false, false, false], out: [],
        hands: [['5k', 'Hs'], ['2h', '7k', '9k'], ['6r', 'Vk'], ['8s', 'Ak']] });
      const ms0 = R.moves(s).map((m) => JSON.stringify(m));
      s = R.apply(s, { play: ['5k'] });
      const afterLead = { act: s.act, top: s.pile[s.pile.length - 1].c, canPass: R.moves(s).some((m) => m.pass) };
      s = R.apply(s, { play: ['2h'] });
      const afterTwo = { act: s.act, pile: s.pile.length, clr: s.ev.find((e) => e.k === 'play').clr, canPass: R.moves(s).some((m) => m.pass) };
      s = R.apply(s, { play: ['7k'] });
      s = R.apply(s, { pass: true }); // seat 2
      const locked = { act: s.act, passed: s.passed.slice() };
      s = R.apply(s, { play: ['8s'] }); // seat 3 goes higher
      const lockedOut = s.act; // seat 2 passed earlier: it is seat 0's turn, then seat 1
      s = R.apply(s, { pass: true }); // seat 0
      s = R.apply(s, { pass: true }); // seat 1
      return { ms0, afterLead, afterTwo, locked, lockedOut, end: { act: s.act, pile: s.pile.length, passed: s.passed.slice(), turn: s.turn } };
    });
    expect(r.ms0).not.toContain(JSON.stringify({ pass: true })); // the leader must play
    expect(r.afterLead).toEqual({ act: 1, top: ['5k'], canPass: true });
    expect(r.afterTwo).toEqual({ act: 1, pile: 0, clr: true, canPass: false });
    expect(r.locked.act).toBe(3);
    expect(r.locked.passed).toEqual([false, false, true, false]);
    expect(r.lockedOut).toBe(0);
    expect(r.end).toEqual({ act: 3, pile: 0, passed: [false, false, false, false], turn: 3 });
  });

  test('finishing order gives titles and points; the last one left is the Peasant', async ({ page }) => {
    await openRules(page);
    const r = await page.evaluate(() => {
      const R = App.turnbased.def('president').rules, P = R._pr;
      const titles = (n) => Array.from({ length: n }, (_, i) => P.titleKey(i, n));
      let s = R.setup(App.makeRng(9), { table: '4', rounds: '3' }, 4);
      Object.assign(s, { phase: 'play', act: 2, turn: 2, pile: [], last: -1, passed: [false, false, false, false], out: [],
        hands: [['4k', '9h'], ['3k', '3h'], ['Ak'], ['5k', 'Vh']] });
      s = R.apply(s, { play: ['Ak'] }); // seat 2 goes out first
      const first = { out: s.out.slice(), act: s.act };
      s = R.apply(s, { pass: true }); // seat 3
      s = R.apply(s, { pass: true }); // seat 0
      s = R.apply(s, { pass: true }); // seat 1: nobody beats the ace, the pile goes to seat 2, who is out: seat 3 leads
      const lead = s.act;
      s = R.apply(s, { play: ['5k'] });
      s = R.apply(s, { play: ['9h'] }); // seat 0
      s = R.apply(s, { pass: true }); // seat 1
      s = R.apply(s, { play: ['Vh'] }); // seat 3 out second
      s = R.apply(s, { pass: true }); // seat 0: everyone passed, seat 0 leads (seat 3 is out)
      s = R.apply(s, { play: ['4k'] }); // seat 0 out third, seat 1 is left
      return { t3: titles(3), t4: titles(4), t6: titles(6), first, lead, sheet: s.sheet[0], tot: s.tot, round: s.round, phase: s.phase,
        names: ['pres', 'vice', 'cit', 'serv', 'peas'].map((k) => P.TITLES[k]) };
    });
    expect(r.t3).toEqual(['pres', 'cit', 'peas']);
    expect(r.t4).toEqual(['pres', 'vice', 'serv', 'peas']);
    expect(r.t6).toEqual(['pres', 'vice', 'cit', 'cit', 'serv', 'peas']);
    expect(r.names).toEqual(['President', 'Vice-President', 'Citizen', 'Servant', 'Peasant']);
    expect(r.first.out).toEqual([2]);
    expect(r.lead).toBe(3);
    expect(r.sheet.order).toEqual([2, 3, 0, 1]);
    expect(r.sheet.pts).toEqual([1, 0, 3, 2]);
    expect(r.tot).toEqual([1, 0, 3, 2]);
    expect(r.round).toBe(1); // the next round has started, with the exchange
    expect(r.phase).toBe('swap');
  });

  test('from round two the Peasant hands over the best cards and the President chooses what to give back', async ({ page }) => {
    await openRules(page);
    const r = await page.evaluate(() => {
      const R = App.turnbased.def('president').rules, P = R._pr;
      let s = R.setup(App.makeRng(11), { table: '4', rounds: '3', jokers: '0' }, 4);
      s.ev = []; s.out = [1, 3, 0]; // seat 2 is left: President 1, Vice 3, Servant 0, Peasant 2
      P.endRound(s);
      const ord = (c) => ['3', '4', '5', '6', '7', '8', '9', '10', 'B', 'V', 'H', 'A', '2'].indexOf(c.slice(0, -1));
      const trib = s.ev.filter((e) => e.k === 'tribute').map((e) => ({ f: e.f, to: e.to, c: e.c }));
      const peasantLeft = Math.max(...s.hands[2].map(ord));
      const tribMin = Math.min(...trib[0].c.map(ord));
      const swap = { phase: s.phase, act: s.act, k: s.swaps.map((x) => x.k), moves: R.moves(s).length, presHand: s.hands[1].length, peasHand: s.hands[2].length };
      const give = s.hands[1].slice(0, 2);
      s = R.apply(s, { give });
      const afterPres = { act: s.act, peasHas: give.every((c) => s.hands[2].includes(c)), presLen: s.hands[1].length, peasLen: s.hands[2].length, phase: s.phase };
      const one = [s.hands[3][0]];
      s = R.apply(s, { give: one });
      return { trib, peasantLeft, tribMin, swap, afterPres, end: { phase: s.phase, act: s.act, servHas: s.hands[0].includes(one[0]) } };
    });
    expect(r.trib.map((x) => [x.f, x.to, x.c.length])).toEqual([[2, 1, 2], [0, 3, 1]]);
    expect(r.tribMin).toBeGreaterThanOrEqual(r.peasantLeft); // the best cards, really
    expect(r.swap).toMatchObject({ phase: 'swap', act: 1, k: [2, 1], presHand: 15, peasHand: 11 });
    expect(r.swap.moves).toBe(105); // every pair from 15 cards
    expect(r.afterPres).toEqual({ act: 3, peasHas: true, presLen: 13, peasLen: 13, phase: 'swap' });
    expect(r.end).toEqual({ phase: 'play', act: 2, servHas: true }); // the Peasant leads
  });

  test('whole matches between computers end, with valid moves and the right points', async ({ page }) => {
    await openRules(page);
    const r = await page.evaluate(() => {
      const R = App.turnbased.def('president').rules;
      const out = [];
      for (let seed = 1; seed <= 12; seed++) {
        const table = String(3 + (seed % 4)), rounds = seed % 2 ? '3' : '5', jokers = seed % 3 ? '0' : '2';
        const tune = { wild: seed % 5 ? 1 : 0, quad: seed % 4 ? 1 : 0, swap: seed % 4 };
        let s = R.setup(App.makeRng(seed), { table, rounds, jokers, bots: String(seed % 3), tune }, 1);
        let n = 0;
        while (!R.result(s) && n++ < 4000) {
          const ms = R.moves(s);
          const m = R.ai(s);
          if (!ms.some((x) => JSON.stringify(x) === JSON.stringify(m))) return { bad: JSON.stringify(m) };
          s = R.apply(s, m);
        }
        const size = +table;
        const perRound = (size * (size - 1)) / 2;
        out.push({ over: !!R.result(s), rounds: s.sheet.length, want: +rounds, sums: s.sheet.map((x) => x.pts.reduce((a, b) => a + b, 0)), perRound,
          orders: s.sheet.every((x) => new Set(x.order).size === size), total: s.tot.reduce((a, b) => a + b, 0), winner: R.result(s).winner, top: Math.max(...s.tot), mine: s.tot[0] });
      }
      return out;
    });
    for (const m of r) {
      expect(m.bad).toBeUndefined();
      expect(m.over).toBe(true);
      expect(m.rounds).toBe(m.want);
      for (const x of m.sums) expect(x).toBe(m.perRound);
      expect(m.orders).toBe(true);
      expect(m.total).toBe(m.perRound * m.want);
      if (m.winner === 0) expect(m.mine).toBe(m.top);
    }
  });

  test('a match against the computer through the UI, up to the end screen', async ({ page }) => {
    test.slow();
    const errors = watchErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await skipIntros(page);
    await page.goto('./#/president');
    await page.evaluate(() => {
      for (const [k, v] of Object.entries({ table: '3', rounds: '3', jokers: '0', bots: '0' })) App.store.set(App.profile.key('g:president:set:' + k), v);
    });
    await page.reload();
    await loadGames(page, ['president']);
    // one round is enough for the end screen; the cards fly fast
    await page.evaluate(() => {
      const R = App.turnbased.def('president').rules, setup = R.setup;
      R.setup = (rng, o, n) => { const s = setup(rng, o, n); s.rounds = 1; return s; };
      const g = App.byId.president;
      App.tune.items(g).forEach((t) => { if (t.key === 'speed') App.tune.set(g, t, 'feel', 2.5); });
    });
    await expect(page.locator('.tb-mode', { hasText: 'Against the computer' })).toContainText('2 computers');
    await page.locator('.tb-mode', { hasText: 'Against the computer' }).click();
    await expect(page.locator('.pr-table')).toBeVisible();
    await expect(page.locator('.pr-seat')).toHaveCount(2);
    await expect(page.locator('.pr-seats')).toContainText('Computer');
    const end = page.locator('.modal-bg', { hasText: 'Final score' });
    const deadline = Date.now() + 150_000;
    let plays = 0;
    while (!(await end.count()) && Date.now() < deadline) {
      const next = page.locator('.pr-panel .btn.primary');
      if (await next.count()) { await next.click(); continue; }
      const cards = page.locator('.pr-hand .pr-card:not([disabled])');
      if (await cards.count()) {
        const play = page.locator('.pr-act .btn.primary');
        if (!(await play.isEnabled())) await cards.first().click({ position: { x: 8, y: 30 } });
        if (await play.isEnabled()) { await play.click(); plays++; continue; }
        const pass = page.locator('.pr-act .btn', { hasText: 'Pass' });
        if (await pass.count()) { await pass.click(); continue; }
      } else {
        const pass = page.locator('.pr-act .btn', { hasText: 'Pass' });
        if (await pass.count()) { await pass.click(); continue; }
      }
      await page.waitForTimeout(80);
    }
    await expect(end).toBeVisible();
    expect(plays).toBeGreaterThan(0);
    await page.keyboard.press('Escape');
    expect(errors.list).toEqual([]);
  });

  test('two people on one device hand the device over; computers fill the other seats', async ({ page }) => {
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto('./#/president');
    await page.locator('.tb-mode').first().waitFor();
    await page.evaluate(() => {
      App.shell.unmount();
      App.shell.mount(App.byId.president, document.getElementById('app'), { mode: 'local', players: [{ name: 'Ann', avatar: '🙂', local: true }, { name: 'Bob', avatar: '😎', local: true }] });
    });
    const cover = page.locator('.pr-cover');
    await expect(cover).toBeVisible();
    const who = (await cover.locator('h3').textContent()).includes('Ann') ? 'Ann' : 'Bob';
    await cover.locator('.btn').click();
    await expect(page.locator('.pr-hand .pr-card')).toHaveCount(13);
    await expect(page.locator('.pr-seats')).toContainText(who === 'Ann' ? 'Bob' : 'Ann');
    await expect(page.locator('.pr-seats')).toContainText('Robbie');
    expect(errors.list).toEqual([]);
  });

  test('a level starts straight at the table', async ({ page }) => {
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto('./#/president/level/1');
    await expect(page.locator('.pr-table')).toBeVisible();
    await expect(page.locator('.pr-hand .pr-card')).toHaveCount(13);
    expect(errors.list).toEqual([]);
  });
});
