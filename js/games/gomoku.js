/* Gomoku (five in a row) via App.registerBoardGame, on 15×15 (or 13×13, 19×19).
   Black (player 0) and white take turns placing a stone on an empty point; black moves first, no swap opening.
   Whoever first has five stones in an unbroken row (across, down or diagonally) wins. Rule (option 'rule'):
   'free' five or more in a row wins; 'exact' only exactly five wins (a row of six or more doesn't count).
   A full board is a draw. The line length is 5, or 4 to 6 in the Sandbox (tune 'line').
   Points: i = row * n + col, row 0 at the top. A move is the point index.
   State (JSON): n, k (line length), x (exact), b (0 empty, 1 black, 2 white), turn, ply, last (-1 before the first move), tn.
   The computer: patterns counted in every window of k points (incrementally), forced replies (a four must be blocked,
   two fours lose), a search for a win by continuous fours (VCF) for itself and against the opponent, and alpha-beta
   over the most promising points near the stones. */
(function () {
  'use strict';
  const T = App.T;

  /* Sandbox values (tune, docs/game-contract.md). The rules are pure, so setup copies them into the state (s.tn); a state
     without them (At your pace replays, the tests' positions) plays with the defaults. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'line', name: T('Stones in a row', 'Stenen op een rij'), desc: T('How many stones in a row you need to win.', 'Hoeveel stenen op een rij je nodig hebt om te winnen.'), min: 4, max: 6, step: 1, def: 5, restart: true },
    { key: 'err', name: T('Computer mistakes', 'Fouten van de computer'), desc: T('How often the computer plays a careless move. Above 100% even the hard computer slips up.', 'Hoe vaak de computer een slordige zet doet. Boven 100% vergist zelfs de moeilijke computer zich.'), min: 0, max: 3, step: 0.1, def: 1, restart: true, fmt: pct(1) },
    { key: 'think', name: T('Thinking time', 'Bedenktijd'), desc: T('How long the computer may think about a move.', 'Hoe lang de computer over een zet mag nadenken.'), min: 0.1, max: 1.3, step: 0.05, def: 1, restart: true, fmt: pct(1) },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));

  /* ---------- geometry ---------- */
  const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
  const GEO = {};
  /** Windows of k points, the windows through every point, and the points within two steps of every point. */
  function geo(n, k) {
    const key = n + 'x' + k;
    if (GEO[key]) return GEO[key];
    const W = [], CW = Array.from({ length: n * n }, () => []), NEAR = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) for (const [dr, dc] of DIRS) {
      const er = r + dr * (k - 1), ec = c + dc * (k - 1);
      if (er < 0 || er >= n || ec < 0 || ec >= n) continue;
      const w = [];
      for (let j = 0; j < k; j++) w.push((r + dr * j) * n + c + dc * j);
      w.forEach((i) => CW[i].push(W.length));
      W.push(w);
    }
    for (let i = 0; i < n * n; i++) {
      const r = Math.floor(i / n), c = i % n, out = [];
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
        const rr = r + dr, cc = c + dc;
        if ((dr || dc) && rr >= 0 && rr < n && cc >= 0 && cc < n) out.push(rr * n + cc);
      }
      NEAR.push(out);
    }
    return (GEO[key] = { n, k, W, CW, NEAR });
  }

  /** The row through point i of colour v in direction d: the points, in order. */
  function runAt(b, n, i, v, d) {
    const [dr, dc] = DIRS[d], r = Math.floor(i / n), c = i % n, out = [i];
    for (let j = 1; ; j++) { const rr = r - dr * j, cc = c - dc * j; if (rr < 0 || rr >= n || cc < 0 || cc >= n || b[rr * n + cc] !== v) break; out.unshift(rr * n + cc); }
    for (let j = 1; ; j++) { const rr = r + dr * j, cc = c + dc * j; if (rr < 0 || rr >= n || cc < 0 || cc >= n || b[rr * n + cc] !== v) break; out.push(rr * n + cc); }
    return out;
  }
  /** The winning row through the stone on i, or null. */
  function winLine(b, n, k, exact, i) {
    const v = b[i];
    if (!v) return null;
    for (let d = 0; d < 4; d++) { const run = runAt(b, n, i, v, d); if (exact ? run.length === k : run.length >= k) return run; }
    return null;
  }
  /** The longest row of player p anywhere on the board. */
  function longest(b, n, p) {
    let best = 0;
    for (let i = 0; i < b.length; i++) if (b[i] === p + 1) for (let d = 0; d < 4; d++) best = Math.max(best, runAt(b, n, i, p + 1, d).length);
    return best;
  }

  /* ---------- the engine: incremental window counts on a copy of the board ---------- */
  const WIN = 1e7;
  function engine(s) {
    const n = s.n, k = s.k, exact = !!s.x, G = geo(n, k), NW = G.W.length, NN = n * n;
    const b = new Int8Array(NN), wc = [new Int8Array(NW), new Int8Array(NW)], near = new Int16Array(NN);
    // values by stones in a window, top-aligned: k-1 stones is a four, k-2 a three and so on
    const top = (arr) => { const out = Array(k + 1).fill(0); for (let j = 0; j < arr.length && k - 1 - j >= 1; j++) out[k - 1 - j] = arr[j]; return out; };
    const V = top([600, 70, 9, 1]), A = top([1e6, 1600, 130, 12]), D = top([5e5, 1100, 90, 8]);
    A[0] = 1; D[0] = 0;
    let E = 0, stones = 0;
    const f = (w) => { const a = wc[0][w], c = wc[1][w]; return c === 0 ? V[a] : a === 0 ? -V[c] : 0; };
    function place(i, p) { b[i] = p + 1; stones++; for (const w of G.CW[i]) { E -= f(w); wc[p][w]++; E += f(w); } for (const j of G.NEAR[i]) near[j]++; }
    function unplace(i, p) { b[i] = 0; stones--; for (const w of G.CW[i]) { E -= f(w); wc[p][w]--; E += f(w); } for (const j of G.NEAR[i]) near[j]--; }
    s.b.forEach((v, i) => { if (v) place(i, v - 1); });
    const wins = (i) => !!winLine(b, n, k, exact, i);
    /** The empty points where p wins at once. */
    function spots(p) {
      const out = [], o = 1 - p;
      for (let w = 0; w < NW; w++) {
        if (wc[p][w] !== k - 1 || wc[o][w]) continue;
        let e = -1;
        for (const i of G.W[w]) if (!b[i]) { e = i; break; }
        if (e < 0 || out.includes(e)) continue;
        if (exact) { place(e, p); const ok = wins(e); unplace(e, p); if (!ok) continue; }
        out.push(e);
      }
      return out;
    }
    /** How good point i is for p: what it builds plus what it blocks. */
    function heur(i, p) {
      let a = 0;
      const o = 1 - p;
      for (const w of G.CW[i]) { const m = wc[p][w], q = wc[o][w]; if (!q) a += A[m]; if (!m) a += D[q]; }
      return a;
    }
    /** The best K empty points near the stones for p, best first. */
    function cands(p, K) {
      const list = [];
      for (let i = 0; i < NN; i++) if (!b[i] && near[i]) list.push([i, heur(i, p)]);
      list.sort((x, y) => y[1] - x[1]);
      return list.slice(0, K).map((x) => x[0]);
    }
    /** Points where p makes a four (k-1 in a window with the rest empty). */
    function fourMoves(p) {
      const set = new Set(), o = 1 - p;
      for (let w = 0; w < NW; w++) if (wc[p][w] === k - 2 && !wc[o][w]) for (const i of G.W[w]) if (!b[i]) set.add(i);
      return [...set].map((i) => [i, heur(i, p)]).sort((x, y) => y[1] - x[1]).map((x) => x[0]);
    }
    /** A win by continuous fours for p (neither side may have a winning point now): the first move, or -1. */
    function vcf(p, depth, deadline) {
      const o = 1 - p;
      let nodes = 0;
      function go(d) {
        if (d <= 0 || ((++nodes & 63) === 0 && performance.now() > deadline)) return false;
        for (const e of fourMoves(p)) {
          place(e, p);
          const sp = spots(p);
          let won = sp.length >= 2;
          if (sp.length === 1) {
            const blk = sp[0];
            place(blk, o);
            // the block must not give the opponent a win or a four of their own
            if (!wins(blk) && !spots(o).length) won = go(d - 1);
            unplace(blk, o);
          }
          unplace(e, p);
          if (won) { first = e; return true; }
          if (performance.now() > deadline) return false;
        }
        return false;
      }
      let first = -1;
      return go(depth) ? first : -1;
    }
    return { n, k, NN, b, place, unplace, spots, heur, cands, vcf, get E() { return E; }, get stones() { return stones; } };
  }

  /** Alpha-beta over the best points, with forced replies to a four. Returns the best move. */
  function search(eng, p, maxD, K, rootK, budget, rng, noise, safe) {
    const t0 = performance.now(), o0 = 1 - p;
    let stop = false, nodes = 0;
    const evalFor = (q) => (q === 0 ? eng.E : -eng.E);
    function ab(q, depth, alpha, beta, ply) {
      if ((++nodes & 127) === 0 && performance.now() - t0 > budget) stop = true;
      if (stop) return 0;
      const o = 1 - q;
      if (eng.spots(q).length) return WIN - ply;
      const os = eng.spots(o);
      if (os.length >= 2) return -WIN + ply + 1;
      let list;
      if (ply > 30) return evalFor(q);
      if (os.length === 1) list = os;
      else { if (depth <= 0) return evalFor(q); list = eng.cands(q, K); }
      if (!list.length) return 0;
      let best = -Infinity;
      for (const m of list) {
        eng.place(m, q);
        const v = -ab(o, os.length === 1 ? depth : depth - 1, -beta, -alpha, ply + 1);
        eng.unplace(m, q);
        if (stop) return 0;
        if (v > best) best = v;
        if (v > alpha) alpha = v;
        if (alpha >= beta) break;
      }
      return best;
    }
    let list = eng.cands(p, rootK), best = list[0];
    if (list.length <= 1) return best;
    let sc = new Map();
    for (let d = 1; d <= maxD; d++) {
      let alpha = -Infinity, bm = -1;
      const cur = new Map();
      for (const m of list) {
        eng.place(m, p);
        let v = -ab(o0, d - 1, -Infinity, -alpha, 1);
        eng.unplace(m, p);
        if (stop) break;
        if (noise) v += (rng.next() - 0.5) * noise * 2;
        cur.set(m, v);
        if (v > alpha) { alpha = v; bm = m; }
      }
      if (bm >= 0 && (!stop || cur.has(list[0]))) { best = bm; sc = cur; }
      if (stop) break;
      list = list.slice().sort((a, c) => (cur.get(c) ?? -Infinity) - (cur.get(a) ?? -Infinity));
      if (Math.abs(alpha) > WIN - 1000) break;
      if (performance.now() - t0 > budget * 0.5) break;
    }
    // hard: skip a move that lets the opponent win by continuous fours, if there is another
    if (safe) {
      const order = [...sc.keys()].sort((a, c) => sc.get(c) - sc.get(a)).slice(0, 6);
      const dl = performance.now() + safe;
      for (const m of order) {
        eng.place(m, p);
        const threat = !eng.spots(p).length && !eng.spots(o0).length && eng.vcf(o0, 8, dl) >= 0;
        eng.unplace(m, p);
        if (!threat) return m;
        if (performance.now() > dl) break;
      }
    }
    return best;
  }

  const rules = {
    setup(rng, o) {
      const n = [13, 15, 19].includes(+(o && o.size)) ? +o.size : 15, tune = tuneOf(o);
      return { n, k: Math.max(4, Math.min(6, Math.round(tune.line))), x: !!(o && o.rule === 'exact'), b: Array(n * n).fill(0), turn: 0, ply: 0, last: -1, tn: tune };
    },
    moves(s) {
      if (rules.result(s)) return [];
      const out = [];
      for (let i = 0; i < s.b.length; i++) if (!s.b[i]) out.push(i);
      return out;
    },
    apply(s, m) {
      const b = s.b.slice();
      b[m] = s.turn + 1;
      const out = { n: s.n, k: s.k, x: s.x, b, turn: 1 - s.turn, ply: s.ply + 1, last: m };
      if (s.tn) out.tn = s.tn;
      return out;
    },
    result(s) {
      if (s.last >= 0) {
        const line = winLine(s.b, s.n, s.k, s.x, s.last);
        if (line) return { winner: s.b[s.last] - 1, line };
      }
      if (s.ply >= s.n * s.n || !s.b.includes(0)) return { winner: -1 };
      return null;
    },
    /* Score against the computer (records, daily challenge, duels): 10 for every stone in your longest row (up to four);
       a win adds 100 and up to 80 for winning quickly (one less per move of yours); a draw adds 30. */
    points(s, i) {
      const r = rules.result(s), base = 10 * Math.min(s.k - 1, longest(s.b, s.n, i));
      if (!r) return base;
      if (r.winner === i) return base + 100 + Math.max(0, 80 - Math.ceil(s.ply / 2));
      return r.winner === -1 ? base + 30 : base;
    },
    evaluate: (s, p) => { const e = engine(s); return p === 0 ? e.E : -e.E; },
    ai(s, level, rng) {
      const eng = engine(s), p = s.turn, o = 1 - p, n = s.n, mid = (n >> 1) * n + (n >> 1);
      const e = tn(s, 'err'), th = tn(s, 'think');
      if (!eng.stones) {
        if (level === 0 || e > 1) { const r = (n >> 1) + rng.int(3) - 1, c = (n >> 1) + rng.int(3) - 1; return r * n + c; }
        return mid;
      }
      const mine = eng.spots(p);
      if (mine.length) return mine[0];
      const theirs = eng.spots(o);
      const all = eng.cands(p, 40);
      if (!all.length) return s.b.indexOf(0);
      // Sandbox: err scales the chance of a careless move and the noise, think the time budget (both 1 in the real game)
      if (e > 1 && rng.chance((e - 1) / 4)) return rng.pick(all.slice(0, 12));
      if (theirs.length) {
        if (level === 0 && rng.chance(Math.min(0.9, 0.12 * e))) return rng.pick(all.slice(0, 6));
        return theirs.sort((a, c) => eng.heur(c, p) - eng.heur(a, p))[0];
      }
      if (level === 0) {
        // the top few points, by chance; more careless with more mistakes
        const top = all.slice(0, Math.max(2, Math.round(5 * e)));
        return rng.chance(Math.min(1, 0.55 * e)) ? rng.pick(top) : top[0];
      }
      const vcf = eng.vcf(p, level === 2 ? 12 : 5, performance.now() + (level === 2 ? 320 : 120) * th);
      if (vcf >= 0) return vcf;
      if (level === 1) return search(eng, p, 4, 9, 12, 420 * th, rng, 25 * e, 100 * th);
      return search(eng, p, 8, 10, 14, 800 * th, rng, 0, 220 * th);
    },
  };

  /* ---------- texts ---------- */
  const STONE = [T('Black', 'Zwart'), T('White', 'Wit')];
  const COLS = 'ABCDEFGHJKLMNOPQRST';
  const pname = (n, i) => COLS[i % n] + (n - Math.floor(i / n));
  function stars(n) {
    const a = n === 19 ? [3, 9, 15] : n === 13 ? [3, 6, 9] : [3, 7, 11];
    const out = [];
    for (const r of a) for (const c of a) if (n === 19 || ((r === c || r + c === n - 1))) out.push(r * n + c);
    return out;
  }

  /* ---------- levels ---------- */
  const LV = [];
  const add = (k, size, rule, ai) => { for (let i = 0; i < k; i++) LV.push([size, rule, ai]); };
  add(4, 13, 'free', '0'); add(4, 15, 'free', '0'); add(5, 15, 'free', '1'); add(3, 13, 'exact', '1'); add(3, 19, 'free', '1');
  add(4, 15, 'free', '2'); add(3, 15, 'exact', '2'); add(2, 13, 'free', '2'); add(2, 19, 'free', '2');
  const AI_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('hard', 'moeilijke') };
  const levels = {
    count: LV.length,
    worlds: [[T('First rows', 'Eerste rijen'), 1], [T('Open threes', 'Open drieën'), 9], [T('Five masters', 'Vijfmeesters'), 21]],
    get(n) {
      const [size, rule, ai] = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      const where = size + '×' + size + (rule === 'exact' ? T(', exactly five', ', precies vijf') : '');
      return {
        options: { size, rule, ai },
        goal: T(`Beat the ${AI_TXT[ai]} computer (${where})`, `Win van de ${AI_TXT[ai]} computer (${where})`),
        stars: (r) => { const m = (r.data && r.data.myMoves) || 99; return Math.max(1, (m <= 15 ? 3 : m <= 25 ? 2 : 1) - (r.hints ? 1 : 0)); },
        starsText: T('3 stars: win within 15 moves. 2 stars: within 25. One star less if you used Undo.', '3 sterren: win binnen 15 zetten. 2 sterren: binnen 25. Met Ongedaan één ster minder.'),
      };
    },
  };

  /* ---------- extra facts for levels and achievements ---------- */
  let final = null;
  const seatOf = (info) => { const hs = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0); return hs.length === 1 ? hs[0] : null; };
  const mySeat = (info) => (info.localSeat != null ? info.localSeat : seatOf(info));
  function collect() {
    if (!final) return {};
    const { s, info } = final, r = info.result || {}, me = mySeat(info);
    const d = { vsAI: info.players.some((p) => p.ai), size: s.n, exact: !!s.x, draw: r.winner === -1 };
    if (me == null || me < 0) return d;
    return Object.assign(d, { won: r.winner === me, white: me === 1, myMoves: Math.ceil((s.ply - me) / 2) });
  }

  /* ---------- art and icon ---------- */
  const K = '#231F2A';
  const stone = (x, y, fill, side) => `<circle cx="${x}" cy="${y + 1.2}" r="3.5" fill="${side}" stroke="${K}" stroke-width="1.6"/><circle cx="${x}" cy="${y}" r="3.5" fill="${fill}" stroke="${K}" stroke-width="1.6"/>`;
  const ART = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#EE8E33" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`
    + '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>'
    + '<ellipse cx="24" cy="42" rx="17" ry="2.6" fill="rgba(35,31,42,.24)"/>'
    + `<rect x="5.5" y="8.5" width="37" height="33" rx="4" fill="#B98048" stroke="${K}" stroke-width="2"/>`
    + `<rect x="5.5" y="5.5" width="37" height="33" rx="4" fill="#E3B873" stroke="${K}" stroke-width="2"/>`
    + '<path d="M10 11h28M10 16.5h28M10 22h28M10 27.5h28M10 33h28M10 11v22M15.6 11v22M21.2 11v22M26.8 11v22M32.4 11v22M38 11v22" fill="none" stroke="#7A5530" stroke-width=".9"/>'
    + '<path d="M10 33L38 11" fill="none" stroke="#F2C641" stroke-width="4.5" stroke-linecap="round" opacity=".85"/>'
    + stone(15.6, 16.5, '#FBF6EA', '#CFC3A8') + stone(32.4, 27.5, '#FBF6EA', '#CFC3A8')
    + stone(10, 33, '#2A2631', '#0B0910') + stone(15.6, 27.5, '#2A2631', '#0B0910') + stone(21.2, 22, '#2A2631', '#0B0910')
    + stone(26.8, 16.5, '#2A2631', '#0B0910') + stone(32.4, 11, '#2A2631', '#0B0910')
    + '<path d="M18.9 20.6a2.6 2.6 0 0 1 2-1.8" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.2" stroke-linecap="round"/>';

  const game = App.registerBoardGame({
    id: 'gomoku',
    name: T('Gomoku', 'Gomoku'),
    cat: 'board',
    by: 'IAMichan',
    added: '2026-12-16',
    score: { unit: 'points', better: 'max' }, daily: true,
    desc: T('Place stones on a big board and be the first to get five in a row.', 'Leg stenen op een groot bord en krijg als eerste vijf op een rij.'),
    tags: 'gomoku five in a row vijf op een rij gobang renju caro omok go stones stenen abstract strategy strategie',
    icon: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 9h17M3.5 15h17M9 3.5v17M15 3.5v17" opacity=".5"/><circle cx="6.3" cy="17.7" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="17.7" cy="6.3" r="1.7"/>',
    art: ART,
    help: T(
      '<p>Black and white take turns placing a stone on an empty point of the board; black moves first. Stones never move and are never captured.</p>'
      + '<p>Whoever first gets <b>five stones in an unbroken row</b>, across, down or diagonally, wins. A full board is a draw.</p>'
      + '<ul><li><b>Four</b>: four in a row with room for a fifth. Your opponent has to block it right away.</li>'
      + '<li><b>Open three</b>: three in a row with both ends open. Leave it and it becomes an open four, which can\'t be stopped.</li>'
      + '<li>Make two threats with one stone, such as a four and an open three, and your opponent can only block one of them.</li></ul>'
      + '<h3>Variants</h3><ul><li><b>Board</b>: 15×15 is the standard, 13×13 is quicker, 19×19 is the big Go board.</li>'
      + '<li><b>Exactly five</b>: only a row of exactly five wins; six or more in a row doesn\'t count.</li></ul>'
      + '<p>On a phone, on the bigger boards the first tap shows where your stone goes and a second tap places it.</p>'
      + '<h3>Score</h3><p>Against the computer (and in the daily challenge and duels) you get 10 points for every stone in your longest row, up to four. A win adds 100 and up to 80 for winning quickly; a draw adds 30.</p>',
      '<p>Zwart en wit leggen om de beurt een steen op een leeg punt van het bord; zwart begint. Stenen verschuiven nooit en worden nooit geslagen.</p>'
        + '<p>Wie als eerste <b>vijf stenen aaneengesloten op een rij</b> heeft, recht of schuin, wint. Een vol bord is gelijkspel.</p>'
        + '<ul><li><b>Vier</b>: vier op een rij met ruimte voor een vijfde. De ander moet die meteen blokkeren.</li>'
        + '<li><b>Open drie</b>: drie op een rij met aan beide kanten ruimte. Laat je hem liggen, dan wordt het een open vier, en die is niet meer te stoppen.</li>'
        + '<li>Maak je met één steen twee dreigingen, zoals een vier en een open drie, dan kan de ander er maar één blokkeren.</li></ul>'
        + '<h3>Varianten</h3><ul><li><b>Bord</b>: 15×15 is de standaard, 13×13 gaat sneller, 19×19 is het grote go-bord.</li>'
        + '<li><b>Precies vijf</b>: alleen een rij van precies vijf wint; zes of meer op een rij telt niet.</li></ul>'
        + '<p>Op een telefoon laat de eerste tik op de grotere borden zien waar je steen komt, en legt een tweede tik hem neer.</p>'
        + '<h3>Score</h3><p>Tegen de computer (en in de dagelijkse uitdaging en duels) krijg je 10 punten voor elke steen in je langste rij, tot vier. Winnen geeft er 100 bij en tot 80 voor snel winnen; gelijkspel geeft er 30 bij.</p>'),
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Move over the board', 'Over het bord bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a point (twice on a big board)', 'Tik op een punt (twee keer op een groot bord)'), do: T('Place your stone', 'Leg je steen') },
    ],
    players: { min: 2, max: 2 },
    options: [
      { key: 'size', label: T('Board', 'Bord'), choices: [[15, '15×15'], [13, '13×13'], [19, '19×19']], def: 15 },
      { key: 'rule', label: T('Five in a row', 'Vijf op een rij'), choices: [['free', T('Five or more', 'Vijf of meer')], ['exact', T('Exactly five', 'Precies vijf')]], def: 'free' },
    ],
    levels,
    tune: TUNE,
    achievements: [
      { id: 'quick', name: T('Straight to the point', 'Recht op het doel'), desc: T('Beat the computer within 12 moves.', 'Win binnen 12 zetten van de computer.'), icon: 'bolt', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.myMoves <= 12) },
      { id: 'white', name: T('Second is best', 'Tweede is best'), desc: T('Beat the normal or hard computer playing white.', 'Win met wit van de normale of moeilijke computer.'), icon: 'medal', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.white && String(e.options && e.options.ai) !== '0') },
      { id: 'exact', name: T('Not one too many', 'Geen steen te veel'), desc: T('Beat the computer with exactly five.', 'Win van de computer met precies vijf.'), icon: 'sparkle', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.exact) },
      { id: 'master', name: T('Five master', 'Vijfmeester'), desc: T('Beat the hard computer on 15×15.', 'Win op 15×15 van de moeilijke computer.'), icon: 'trophy', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.size === 15 && String(e.options && e.options.ai) === '2') },
    ],
    rules,
    css: `
    .gm { width: min(100%, 560px); display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .gm-board { position: relative; width: 100%; aspect-ratio: 1; border-radius: 12px; background: #E3B873;
      background-image: repeating-linear-gradient(91deg, transparent 0 13px, rgba(122, 74, 30, .08) 13px 15px, transparent 15px 31px, rgba(255, 236, 200, .12) 31px 33px);
      border: 2px solid var(--ill-ink); box-shadow: 0 5px 0 #A8743F, 0 5px 0 2px var(--ill-ink), 0 11px 0 2px var(--ill-shadow); margin-bottom: 8px; }
    .gm-board svg { position: absolute; inset: 0; width: 100%; height: 100%; stroke: #3B2A1A; pointer-events: none; }
    .gm-board .star { fill: #3B2A1A; stroke: none; }
    .gm-board .wl { stroke: #F2C641; stroke-linecap: round; opacity: .9; filter: drop-shadow(0 0 .2px #000); }
    .gm-grid { position: absolute; display: grid; grid-auto-rows: 1fr; }
    .gm-pt { position: relative; border: 0; padding: 0; margin: 0; background: none; min-width: 0; min-height: 0; cursor: pointer; display: grid; place-items: center; border-radius: 50%; -webkit-tap-highlight-color: transparent; }
    .gm-pt:disabled { cursor: default; }
    .gm-pt:focus-visible { outline: none; }
    .gm-pt .st { width: 92%; aspect-ratio: 1; border-radius: 50%; position: relative; pointer-events: none; }
    .gm-pt .st.b { background: radial-gradient(circle at 34% 30%, #5E5868 0, #24202B 45%, #131117 100%); box-shadow: 0 0 0 1.4px #0B0910, 0 2px 0 rgba(11, 9, 16, .45); }
    .gm-pt .st.w { background: radial-gradient(circle at 34% 30%, #FFFFFF 0, #F4EDDD 50%, #D9CDB4 100%); box-shadow: 0 0 0 1.4px var(--ill-ink), 0 2px 0 rgba(35, 31, 42, .35); }
    .gm-pt .st.ghost { opacity: .45; }
    .gm-pt .st.new { animation: gm-drop .22s var(--ease); }
    .gm-pt .st.last::after { content: ""; position: absolute; inset: 32%; border-radius: 50%; background: var(--p-red); box-shadow: 0 0 0 1.4px var(--ill-ink); }
    .gm-pt .st.win { box-shadow: 0 0 0 2px var(--p-yellow), 0 0 0 3.4px var(--ill-ink); }
    .gm-board.s19 .gm-pt .st { width: 96%; }
    .gm-board.s19 .gm-pt .st.b, .gm-board.s19 .gm-pt .st.w { box-shadow: 0 0 0 1px #0B0910, 0 1.5px 0 rgba(11, 9, 16, .4); }
    .gm-msg { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; }
    .gm-msg b { color: var(--ink); }
    .gm-msg .warn { color: var(--accent); font-weight: 650; }
    .gm-dot { display: inline-block; width: 12px; height: 12px; border-radius: 50%; vertical-align: -1px; margin-right: 5px; box-shadow: 0 0 0 1.4px var(--ill-ink); }
    .gm-dot.b { background: #24202B; } .gm-dot.w { background: #FBF6EA; }
    .tb-players:has(+ .board-stage .gm) .tb-player[data-seat="0"] .sw { background: radial-gradient(circle at 34% 30%, #5E5868, #131117 70%) !important; box-shadow: 0 0 0 1.5px var(--ill-ink); }
    .tb-players:has(+ .board-stage .gm) .tb-player[data-seat="1"] .sw { background: radial-gradient(circle at 34% 30%, #fff, #D9CDB4 80%) !important; box-shadow: 0 0 0 1.5px var(--ill-ink); }
    @keyframes gm-drop { from { transform: scale(1.25); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .gm-pt .st.new { animation: none; } }
    `,
    view: {
      mount(el, api) {
        const ctx = api.ctx, { h } = ctx;
        final = null;
        const n = api.state.n, NN = n * n, V = n + 1;
        const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
        const lw = n === 19 ? 0.05 : n === 15 ? 0.06 : 0.07;
        let lines = '';
        for (let j = 1; j <= n; j++) {
          const w = j === 1 || j === n ? lw * 1.8 : lw;
          lines += `<line x1="1" y1="${j}" x2="${n}" y2="${j}" stroke-width="${w}"/><line x1="${j}" y1="1" x2="${j}" y2="${n}" stroke-width="${w}"/>`;
        }
        for (const p of stars(n)) lines += `<circle class="star" cx="${(p % n) + 1}" cy="${Math.floor(p / n) + 1}" r="${n === 19 ? 0.13 : 0.12}"/>`;
        const svg = ctx.svg(lines + '<g class="wlg"></g>', '', '0 0 ' + V + ' ' + V);
        svg.setAttribute('aria-hidden', 'true');
        const wlg = svg.querySelector('.wlg');
        const grid = h('div', { class: 'gm-grid', role: 'grid', 'aria-label': T('Gomoku board', 'Gomokubord'), style: { inset: (50 / V) + '%', gridTemplateColumns: 'repeat(' + n + ', 1fr)' } });
        const cells = [];
        for (let i = 0; i < NN; i++) {
          const st = h('span', { class: 'st' });
          const c = h('button', { class: 'gm-pt', type: 'button', onclick: () => tap(i, false) }, st);
          c._st = st; c._k = '';
          cells.push(c); grid.appendChild(c);
        }
        const board = h('div', { class: 'gm-board board s' + n }, svg, grid);
        const msg = h('div', { class: 'gm-msg', 'aria-live': 'polite' });
        el.appendChild(h('div', { class: 'gm' }, board, msg));
        ctx.input.grid(grid, '.gm-pt', { cols: n, start: (n >> 1) * n + (n >> 1), activate: (e, idx) => tap(idx, true) });
        ctx.input.on('back', () => { if (ghost < 0) return false; ghost = -1; draw(); return true; });

        let S = api.state, I = null, ghost = -1, fresh = -1;
        function tap(i, sure) {
          if (!I || !I.myTurn || I.over || S.b[i]) return;
          // big boards on a touch screen: the first tap shows where the stone goes, the second places it
          if (coarse && n >= 15 && !sure && ghost !== i) { ghost = i; draw(); return; }
          ghost = -1;
          api.move(i);
        }
        const NAME = [T('empty', 'leeg'), T('black', 'zwart'), T('white', 'wit')];
        function draw() {
          if (!I) return;
          const res = I.result, win = new Set(res && res.line ? res.line : []), my = I.myTurn && !I.over;
          for (let i = 0; i < NN; i++) {
            const v = S.b[i], g = !v && ghost === i ? S.turn + 1 : 0;
            const k = v + '|' + (i === S.last ? 1 : 0) + (win.has(i) ? 1 : 0) + '|' + g + (i === fresh ? 'n' : '') + (my ? 'm' : '');
            const c = cells[i];
            if (c._k === k) continue;
            c._k = k;
            c._st.className = 'st' + (v === 1 ? ' b' : v === 2 ? ' w' : g ? ' ghost ' + (g === 1 ? 'b' : 'w') : '') + (v && i === S.last ? ' last' : '') + (win.has(i) ? ' win' : '') + (i === fresh && v ? ' new' : '');
            c.disabled = !!v || !my;
            c.setAttribute('aria-label', pname(n, i) + ', ' + NAME[v] + (v && i === S.last ? T(', last move', ', laatste zet') : '') + (g ? T(', tap again to place', ', tik nog eens om te leggen') : ''));
          }
          fresh = -1;
          wlg.innerHTML = res && res.line ? (() => { const a = res.line[0], z = res.line[res.line.length - 1]; return `<line class="wl" x1="${(a % n) + 1}" y1="${Math.floor(a / n) + 1}" x2="${(z % n) + 1}" y2="${Math.floor(z / n) + 1}" stroke-width=".22"/>`; })() : '';
          const names = I.players.map((p) => p.name), dot = (p) => h('span', { class: 'gm-dot ' + (p ? 'w' : 'b'), 'aria-hidden': 'true' });
          if (res) {
            msg.replaceChildren(res.winner >= 0 ? h('span', null, dot(res.winner), h('b', null, STONE[res.winner] + ' (' + names[res.winner] + ')'), T(` has ${res.line.length} in a row and wins.`, ` heeft ${res.line.length} op een rij en wint.`)) : h('b', null, T('Draw: the board is full.', 'Gelijkspel: het bord is vol.')));
            return;
          }
          const parts = [dot(S.turn), h('b', null, STONE[S.turn]), ' (' + names[S.turn] + T(') to move', ') aan zet')];
          if (ghost >= 0) parts.push(' · ', h('span', { class: 'warn' }, T('tap again to place', 'tik nog eens om te leggen')));
          else if (S.last >= 0) parts.push(' · ' + T('last ', 'vorige ') + pname(n, S.last));
          msg.replaceChildren(...parts);
        }
        return {
          render(s, info) {
            if (s !== S) { ghost = -1; if (s.ply === S.ply + 1 && !App.reducedMotion()) fresh = s.last; }
            S = s; I = info;
            if (info.over) final = { s, info };
            draw();
          },
        };
      },
    },
  });

  game.rules = rules; // for tests and tools

  /* Pass extra facts to the game on finish (levels and achievements read them as data). */
  const mount0 = game.mount;
  game.mount = function (root, ctx) {
    const c = Object.create(ctx);
    c.finish = (o) => ctx.finish(Object.assign({}, o, { data: Object.assign({}, o && o.data, collect()) }));
    return mount0.call(this, root, c);
  };
})();
