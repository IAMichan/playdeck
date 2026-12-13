import { test, expect } from '@playwright/test';
import { watchErrors as watchAll, skipIntros, loadGames } from './helpers.mjs';

/** Page errors, ignoring registration problems of other games (they have their own tests). */
function watchErrors(page) {
  const all = watchAll(page);
  return { get list() { return all.filter((e) => !/game "(?!go"|dominoes")[a-z0-9-]+" not registered/.test(e)); } };
}

/** Starts a board game on this device: two local players, or the given players (with ai: true for computers). */
async function startLocal(page, id, options = {}, players) {
  await skipIntros(page);
  await page.goto('./#/' + id);
  await page.locator('.tb-mode').first().waitFor();
  await page.evaluate(({ id, options, players }) => {
    for (const [k, v] of Object.entries(options)) App.store.set(App.profile.key('g:' + id + ':set:' + k), v);
    App.shell.unmount();
    App.shell.mount(App.byId[id], document.getElementById('app'), { mode: 'local', players: players || [{ name: 'Ann', avatar: '🙂', local: true }, { name: 'Bob', avatar: '😎', local: true }] });
  }, { id, options, players });
}

test.describe('go', () => {
  test('rules: captures, suicide, ko, passing and area scoring with komi', async ({ page }) => {
    await skipIntros(page);
    await page.goto('./#/go');
    await loadGames(page, ['go']);
    const r = await page.evaluate(() => {
      const R = App.turnbased.def('go').rules, G = App.go;
      const rng = App.makeRng(1);
      const P = (r, c) => r * 9 + c;
      const play = (s, ms) => ms.reduce((x, m) => R.apply(x, m), s);
      let s = R.setup(rng, { size: 9 });
      const fresh = { n: s.n, turn: s.turn, komi: s.komi, len: s.b.length, moves: R.moves(s).length };
      // black surrounds a white stone in the corner: B A9... capture at (0,0)
      s = play(s, [P(0, 1), P(0, 0), P(1, 0)]);
      const captured = { corner: s.b[0], cap: s.cap.slice() };
      // suicide: white may not play back into (0,0)
      const suicide = R.valid(s, P(0, 0));
      // ko: a classic ko shape in the middle
      let k = R.setup(rng, { size: 9 });
      k = play(k, [P(3, 4), P(3, 5), P(4, 3), P(4, 6), P(5, 4), P(5, 5), -1, P(4, 4)]);
      // black takes the white stone at (4,4) by playing (4,5)
      k = R.apply(k, P(4, 5));
      const koPoint = k.ko, retake = R.valid(k, P(4, 4));
      const koAfter = R.valid(R.apply(R.apply(k, P(8, 8)), P(0, 8)), P(4, 4));
      // two passes start marking; two agreements end the game
      let e = R.setup(rng, { size: 9, komi: 6.5 });
      e = play(e, [P(4, 4), -1, -1]);
      const phase = e.ph;
      e = play(e, [{ ok: 1 }, { ok: 1 }]);
      const res = R.result(e), sc = G.areaScore(e);
      // resigning
      const resign = R.result(R.apply(R.setup(rng, {}), -2));
      return { fresh, captured, suicide, koPoint, retake, koAfter, phase, res, b: sc.b, w: sc.w, resign, big: R.setup(rng, { size: 19, hc: 9 }) };
    });
    expect(r.fresh).toEqual({ n: 9, turn: 0, komi: 6.5, len: 81, moves: 83 });
    expect(r.captured).toEqual({ corner: '0', cap: [1, 0] });
    expect(r.suicide).toBe(false);
    expect(r.koPoint).toBe(4 * 9 + 4);
    expect(r.retake).toBe(false);
    expect(r.koAfter).toBe(true);
    expect(r.phase).toBe('mark');
    expect(r.b).toBe(81); // one black stone owns the whole empty board
    expect(r.w).toBe(6.5);
    expect(r.res).toEqual({ winner: 0 });
    expect(r.resign).toEqual({ winner: 1, resigned: 0 });
    expect(r.big.n).toBe(19);
    expect(r.big.turn).toBe(1); // with handicap white moves first
    expect(r.big.komi).toBe(0.5);
    expect(r.big.b.split('').filter((c) => c === '1').length).toBe(9);
  });

  test('every capture puzzle needs exactly the moves it says', async ({ page }) => {
    await skipIntros(page);
    await page.goto('./#/go');
    await loadGames(page, ['go']);
    const r = await page.evaluate(() => {
      const G = App.go;
      return G.PZ.map((p) => {
        const b = G.pzBoard(p);
        if (p.k !== 'cap') return { k: p.k, empty: p.ans.every((rc) => b[G.ptOf(rc)] === 0) };
        return { k: p.k, d: p.d, need: G.capDepth(b, 9, G.ptOf(p.tgt), p.d, 1) };
      });
    });
    for (const p of r) {
      if (p.k === 'cap') expect(p.need).toBe(p.d);
      else expect(p.empty).toBe(true);
    }
  });

  test('two players on one device: place, pass twice, mark and count', async ({ page }) => {
    const errors = watchErrors(page);
    await startLocal(page, 'go', { size: 9 });
    const pts = page.locator('.go-pt');
    await expect(pts).toHaveCount(81);
    await pts.nth(40).click();
    await expect(pts.nth(40).locator('.st.b')).toHaveCount(1);
    await expect(page.locator('.go-msg')).toContainText('E5');
    // an occupied point is refused
    await pts.nth(40).click();
    await expect(pts.nth(40).locator('.st.w')).toHaveCount(0);
    await page.getByRole('button', { name: /^Pass$/ }).click();
    await page.getByRole('button', { name: /^Pass$/ }).click();
    await expect(page.locator('.go-msg')).toContainText('Both passed');
    await page.getByRole('button', { name: /^Done$/ }).click();
    await page.getByRole('button', { name: /^Accept$/ }).click();
    await expect(page.locator('.go-msg')).toContainText('Black wins by 74.5 points');
    expect(errors.list).toEqual([]);
  });

  test('the computer thinks without blocking and answers with a legal move @chromium-only', async ({ page }) => {
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto('./#/go');
    await page.locator('.tb-mode').first().click();
    const pts = page.locator('.go-pt');
    await expect(pts).toHaveCount(81);
    await pts.nth(40).click();
    await expect(page.locator('.go-pt .st.w')).toHaveCount(1, { timeout: 15000 });
    await expect(page.locator('.go-pt .st.b')).toHaveCount(1);
    expect(errors.list).toEqual([]);
  });

  test('puzzle level 1: capture in one', async ({ page }) => {
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto('./#/go/level/1');
    const pts = page.locator('.go-pt');
    await expect(pts).toHaveCount(81);
    await pts.nth(3 * 9 + 4).click();
    await expect(page.locator('.go-msg')).toContainText('Captured');
    expect(errors.list).toEqual([]);
  });
});

test.describe('dominoes', () => {
  test('rules: dealing, the lead, matching ends, drawing and scoring', async ({ page }) => {
    await skipIntros(page);
    await page.goto('./#/dominoes');
    await loadGames(page, ['dominoes']);
    const r = await page.evaluate(() => {
      const R = App.turnbased.def('dominoes').rules;
      const two = R.setup(App.makeRng(7), { mode: 'draw', target: 100 }, 2);
      const three = R.setup(App.makeRng(7), { mode: 'draw' }, 3);
      const four = R.setup(App.makeRng(7), { mode: 'block' }, 4);
      const lead = R.moves(two);
      // a hand-made position: ends 3 and 5
      const base = Object.assign({}, two, { line: [[3, 1], [1, 5]], lead: null, turn: 0, passes: 0 });
      const fit = R.moves(Object.assign({}, base, { hands: [['35', '00', '13'], two.hands[1]] }));
      const draw = R.moves(Object.assign({}, base, { hands: [['00', '22'], two.hands[1]], bone: ['66'] }));
      const pass = R.moves(Object.assign({}, base, { hands: [['00', '22'], two.hands[1]], bone: [] }));
      const placed = R.apply(Object.assign({}, base, { hands: [['35', '00'], ['44']] }), { tile: '35', end: 'L' });
      // going out scores the other hands' pips
      const out = R.apply(Object.assign({}, base, { hands: [['35'], ['44', '66']], pts: [0, 0] }), { tile: '35', end: 'R' });
      // blocked: everyone passes, the lowest count wins
      const blk0 = Object.assign({}, base, { mode: 'block', hands: [['00', '22'], ['44', '66']], bone: [], pts: [0, 0] });
      const blk = R.apply(R.apply(blk0, { pass: 1 }), { pass: 1 });
      const next = R.apply(out, { next: 1 });
      return {
        sizes: [two.hands.map((h) => h.length), three.hands.map((h) => h.length), four.hands.map((h) => h.length), two.bone.length, four.bone.length],
        all: new Set([].concat(...four.hands)).size,
        lead: lead.length, leader: two.hands[two.turn].includes(lead[0].tile),
        leadOk: (() => { const ds = [].concat(...two.hands).filter((t) => t[0] === t[1]).sort(); return ds.length ? lead[0].tile === ds[ds.length - 1] : true; })(),
        fit, draw, pass, line: placed.line, outPts: out.pts, outPh: out.ph, outTurn: out.turn,
        blkPts: blk.pts, blkHr: blk.hr && { w: blk.hr.w, blocked: blk.hr.blocked, gain: blk.hr.gain },
        next: { ph: next.ph, turn: next.turn, line: next.line.length, lead: next.lead, hands: next.hands.map((h) => h.length) },
      };
    });
    expect(r.sizes).toEqual([[7, 7], [5, 5, 5], [7, 7, 7, 7], 14, 0]);
    expect(r.all).toBe(28);
    expect(r.lead).toBe(1);
    expect(r.leadOk).toBe(true);
    expect(r.leader).toBe(true);
    expect(r.fit).toEqual([{ tile: '35', end: 'L' }, { tile: '35', end: 'R' }, { tile: '13', end: 'L' }]);
    expect(r.draw).toEqual([{ draw: 1 }]);
    expect(r.pass).toEqual([{ pass: 1 }]);
    expect(r.line).toEqual([[5, 3], [3, 1], [1, 5]]);
    expect(r.outPts).toEqual([20, 0]);
    expect(r.outPh).toBe('hand');
    expect(r.outTurn).toBe(0);
    expect(r.blkPts).toEqual([20, 0]);
    expect(r.blkHr).toEqual({ w: 0, blocked: true, gain: 20 });
    expect(r.next).toEqual({ ph: 'play', turn: 0, line: 0, lead: null, hands: [7, 7] });
  });

  test('computers play whole games to the target, the same way from the same seed', async ({ page }) => {
    await skipIntros(page);
    await page.goto('./#/dominoes');
    await loadGames(page, ['dominoes']);
    const r = await page.evaluate(() => {
      const R = App.turnbased.def('dominoes').rules;
      const run = (seed, n, mode, levels) => {
        const rng = App.makeRng(seed);
        let s = R.setup(rng, { mode, target: 100 }, n), steps = 0;
        const moves = [];
        while (!R.result(s) && steps++ < 5000) {
          const m = R.ai(s, levels[s.turn], rng);
          if (!R.moves(s).some((x) => JSON.stringify(x) === JSON.stringify(m))) return { bad: m };
          moves.push(m);
          s = R.apply(s, m);
        }
        return { res: R.result(s), pts: s.pts, steps, moves: JSON.stringify(moves) };
      };
      const a = run(3, 2, 'draw', [2, 0]), b = run(3, 2, 'draw', [2, 0]);
      return { a, same: a.moves === b.moves, block: run(11, 4, 'block', [0, 1, 2, 1]), three: run(5, 3, 'draw', [1, 2, 0]) };
    });
    for (const g of [r.a, r.block, r.three]) {
      expect(g.bad).toBeUndefined();
      expect(g.res).not.toBeNull();
      expect(Math.max(...g.pts)).toBeGreaterThanOrEqual(100);
      expect(g.pts[g.res.winner]).toBe(Math.max(...g.pts));
    }
    expect(r.same).toBe(true);
  });

  test('against the computer: play a tile and the computer answers', async ({ page }) => {
    const errors = watchErrors(page);
    await startLocal(page, 'dominoes', { mode: 'draw', target: 1 }, [{ name: 'Ann', avatar: '🙂', local: true }, { name: 'Robot', avatar: '🤖', ai: true }]);
    await expect(page.locator('.dm-info')).toContainText('Boneyard');
    // whoever leads: wait until it is Ann's turn with something to do
    const act = async () => {
      const ok = page.locator('.dm-tb.ok');
      if (await ok.count()) { await ok.first().click(); const end = page.locator('.dm-end'); if (await end.count()) await end.first().click(); return true; }
      const btn = page.locator('.dm-actions .btn');
      if (await btn.count()) { await btn.first().click(); return true; }
      return false;
    };
    await expect.poll(async () => (await page.locator('.dm-tb.ok').count()) + (await page.locator('.dm-actions .btn').count()), { timeout: 10000 }).toBeGreaterThan(0);
    const before = await page.locator('.dm-line .dm-t').count();
    // with nothing that fits, Ann draws first (the line stays as it is) until a tile fits, then plays it
    await expect.poll(async () => {
      if ((await page.locator('.dm-line .dm-t').count()) > before) return true;
      await act();
      return (await page.locator('.dm-line .dm-t').count()) > before;
    }, { timeout: 15000 }).toBe(true);
    expect(errors.list).toEqual([]);
  });

  test('a level against three computers plays to the end', async ({ page }) => {
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto('./');
    await page.evaluate(() => { const done = {}; for (let i = 1; i < 21; i++) done[i] = 1; App.profile.set('lv:dominoes', done); });
    await page.goto('./#/dominoes/level/21');
    await expect(page.locator('.tb-player')).toHaveCount(4);
    // keep playing whatever is possible until the round is over (one hand: nobody has the turn any more)
    for (let i = 0; i < 400 && (await page.locator('.tb-player.turn').count()); i++) {
      const ok = page.locator('.dm-tb.ok');
      if (await ok.count()) { await ok.first().click(); const end = page.locator('.dm-end'); if (await end.count()) await end.first().click(); continue; }
      const btn = page.locator('.dm-actions .btn');
      if (await btn.count()) { await btn.first().click(); continue; }
      await page.waitForTimeout(150);
    }
    await expect(page.locator('.tb-player.turn')).toHaveCount(0, { timeout: 15000 });
    expect(errors.list).toEqual([]);
  });

  test('the engine still runs a plain synchronous computer (tic-tac-toe)', async ({ page }) => {
    const errors = watchErrors(page);
    await skipIntros(page);
    await page.goto('./#/tic-tac-toe');
    await page.locator('.tb-mode').first().click();
    const cells = page.locator('.board-stage button');
    await cells.first().waitFor();
    const n = await cells.count();
    await cells.nth(Math.floor(n / 2)).click();
    await expect.poll(async () => page.locator('.board-stage button:disabled').count(), { timeout: 5000 }).toBeGreaterThan(1);
    expect(errors.list.filter((e) => !/tic-tac-toe/.test(e))).toEqual([]);
  });
});
