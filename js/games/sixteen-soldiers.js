/* Sixteen Soldiers (Sholo Guti, a traditional game from Bangladesh and India) via App.registerBoardGame.
   The board has 37 points: a 5×5 grid with the alquerque diagonals, plus a triangle on the top and the bottom side.
   Each player has 16 soldiers: the triangle on their side and the two nearest rows of the grid; the middle row starts
   empty. A soldier moves one step along a line to an empty point, or captures by jumping along a line over an
   adjacent opposing soldier to the empty point right behind it, and may keep jumping with the same soldier.
   Capture rule (option 'cap'): 'free' (default) capturing is a choice and a series may stop after any jump;
   'must' a player who can capture has to, and must finish the series.
   You win by capturing every opposing soldier or leaving the opponent without a move. The same position three times or
   too many moves without a capture is a draw. Light (player 0) starts at the bottom and moves first.
   Points (x 0..4, y 0..8, y = 0 at the top): 0-5 top triangle, 6-30 the grid row by row, 31-36 bottom triangle.
   A move is the list of points the soldier stands on: [from, to] or [from, landing, landing, ...].
   State (JSON): b (0 empty, 1 light, -1 dark), cr ('free' | 'must'), turn, ply, cap (soldiers captured by each side),
   mx (longest series of captures by each side), q (plies without a capture), h (position keys since the last
   capture), tn (tune). */
(function () {
  'use strict';
  const T = App.T;

  /* ---------- geometry ---------- */
  const P = [[0, 0], [2, 0], [4, 0], [1, 1], [2, 1], [3, 1]];
  for (let y = 2; y <= 6; y++) for (let x = 0; x <= 4; x++) P.push([x, y]);
  P.push([1, 7], [2, 7], [3, 7], [0, 8], [2, 8], [4, 8]);
  const NP = P.length; // 37
  const IDX = {};
  P.forEach(([x, y], i) => (IDX[x + ',' + y] = i));
  const at = (x, y) => (IDX[x + ',' + y] != null ? IDX[x + ',' + y] : -1);
  const EDGES = [];
  const link = (a, b) => { const i = at(a[0], a[1]), j = at(b[0], b[1]); if (i >= 0 && j >= 0) EDGES.push([i, j]); };
  for (let y = 2; y <= 6; y++) for (let x = 0; x <= 4; x++) {
    if (x < 4) link([x, y], [x + 1, y]);
    if (y < 6) {
      link([x, y], [x, y + 1]);
      if ((x + y) % 2 === 0) { if (x < 4) link([x, y], [x + 1, y + 1]); if (x > 0) link([x, y], [x - 1, y + 1]); }
    }
  }
  for (const f of [(y) => y, (y) => 8 - y]) { // the two triangles, the bottom one mirrored
    const tri = [[[2, 2], [1, 1]], [[1, 1], [0, 0]], [[2, 2], [2, 1]], [[2, 1], [2, 0]], [[2, 2], [3, 1]], [[3, 1], [4, 0]], [[1, 1], [2, 1]], [[2, 1], [3, 1]], [[0, 0], [2, 0]], [[2, 0], [4, 0]]];
    for (const [a, b] of tri) link([a[0], f(a[1])], [b[0], f(b[1])]);
  }
  const ADJ = P.map(() => []);
  for (const [i, j] of EDGES) { ADJ[i].push(j); ADJ[j].push(i); }
  const has = (i, j) => ADJ[i].includes(j);
  /** JUMP[a] = [[over, to], ...]: straight on along a line, two steps. MID[a * NP + to] = over. */
  const JUMP = P.map(() => []), MID = new Int8Array(NP * NP).fill(-1);
  for (let a = 0; a < NP; a++) for (const b of ADJ[a]) {
    const c = at(2 * P[b][0] - P[a][0], 2 * P[b][1] - P[a][1]);
    if (c >= 0 && has(b, c)) { JUMP[a].push([b, c]); MID[a * NP + c] = b; }
  }

  /* Sandbox values (tune, docs/game-contract.md). The rules are pure, so setup copies them into the state (s.tn); a state
     without them (At your pace replays, the tests' positions) plays with the defaults. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'quiet', name: T('Moves without a capture', 'Zetten zonder slaan'), desc: T('How many moves (both players together) without a capture before it is a draw.', 'Na hoeveel zetten (samen) zonder slaan het gelijkspel is.'), min: 20, max: 200, step: 10, def: 80, restart: true },
    { key: 'rep', name: T('Repetitions for a draw', 'Herhalingen voor gelijkspel'), desc: T('How often the same position may appear before it is a draw.', 'Hoe vaak dezelfde stand mag voorkomen voor het gelijkspel is.'), min: 2, max: 6, step: 1, def: 3, restart: true, fmt: (v) => v + '×' },
    { key: 'err', name: T('Computer mistakes', 'Fouten van de computer'), desc: T('How often the computer plays a careless move. Above 100% even the hard computer slips up.', 'Hoe vaak de computer een slordige zet doet. Boven 100% vergist zelfs de moeilijke computer zich.'), min: 0, max: 3, step: 0.1, def: 1, restart: true, fmt: pct(1) },
    { key: 'think', name: T('Thinking time', 'Bedenktijd'), desc: T('How long the computer may think about a move.', 'Hoe lang de computer over een zet mag nadenken.'), min: 0.1, max: 1.3, step: 0.05, def: 1, restart: true, fmt: pct(1) },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));

  /* ---------- move generation ----------
     gen(b, side, must) → { list: [path, ...], cap: bool }. b is changed while it runs and restored. */
  function gen(b, side, must, capsOnly) {
    const sg = side === 0 ? 1 : -1, caps = [], path = [], got = [];
    for (let f = 0; f < NP; f++) {
      if (b[f] !== sg) continue;
      b[f] = 0;
      path.length = 0; path.push(f);
      const dfs = (cur) => {
        let more = false;
        for (const [o, t] of JUMP[cur]) {
          if (b[o] !== -sg || b[t] !== 0 || got.includes(o)) continue;
          more = true;
          got.push(o); path.push(t);
          if (!must) caps.push(path.slice());
          dfs(t);
          path.pop(); got.pop();
        }
        if (must && !more && got.length) caps.push(path.slice());
      };
      dfs(f);
      b[f] = sg;
    }
    if (capsOnly || (must && caps.length)) return { list: caps, cap: caps.length > 0 };
    const list = caps;
    for (let f = 0; f < NP; f++) if (b[f] === sg) for (const t of ADJ[f]) if (b[t] === 0) list.push([f, t]);
    return { list, cap: false };
  }
  /** The points jumped over by a path. */
  function takenBy(path) {
    const out = [];
    for (let k = 1; k < path.length; k++) { const o = MID[path[k - 1] * NP + path[k]]; if (o >= 0 && !has(path[k - 1], path[k])) out.push(o); }
    return out;
  }
  const count = (b, side) => { let k = 0; const sg = side === 0 ? 1 : -1; for (const v of b) if (v === sg) k++; return k; };
  const keyOf = (b, turn) => b.map((v) => v + 1).join('') + turn;

  /* ---------- evaluation, from the point of view of side ---------- */
  const HUB = P.map((_, i) => ADJ[i].length);
  function evalBoard(b, side) {
    let s = 0, n0 = 0, n1 = 0;
    const mob = [0, 0], press = [0, 0];
    for (let i = 0; i < NP; i++) {
      const v = b[i];
      if (!v) continue;
      let free = 0, guard = 0, risk = 0;
      for (const j of ADJ[i]) { if (b[j] === 0) free++; else if (b[j] === -v) press[v > 0 ? 0 : 1]++; }
      mob[v > 0 ? 0 : 1] += free;
      for (const [o, t] of JUMP[i]) {
        // an opposing soldier next to it with an empty point behind this one: it can be jumped
        if (b[o] === 0 && b[t] === -v && MID[t * NP + i] === o) risk++;
      }
      for (const j of ADJ[i]) if (b[j] === v) guard++;
      const x = 100 + HUB[i] * 1.5 + free * 1.2 + Math.min(guard, 3) * 1.5 - (risk ? 6 : 0);
      if (v > 0) { s += x; n0++; } else { s -= x; n1++; }
    }
    // when ahead, trading down is good
    const tot = n0 + n1;
    if (tot) s += ((n0 - n1) * 300) / tot;
    // well ahead: hunt the last soldiers down, pressing on them and taking away their moves
    if (n0 >= n1 + 3) s += press[0] * 4 - mob[1] * 3;
    else if (n1 >= n0 + 3) s -= press[1] * 4 - mob[0] * 3;
    return side === 0 ? s : -s;
  }

  /* ---------- AI: negamax with alpha-beta, iterative deepening and a capture search at the horizon ---------- */
  const WIN = 1e6;
  function think(s, maxD, budget, rng, noise) {
    const b = Int8Array.from(s.b), must = s.cr === 'must', t0 = performance.now();
    let nodes = 0, stop = false;
    function make(p) {
      const f = p[0], t = p[p.length - 1], v = b[f], tk = takenBy(p);
      b[f] = 0; for (const o of tk) b[o] = 0; b[t] = v;
      return tk;
    }
    function unmake(p, tk) { const f = p[0], t = p[p.length - 1], v = b[t]; b[t] = 0; for (const o of tk) b[o] = -v; b[f] = v; }
    const order = (list) => (list.length < 2 ? list : list.slice().sort((x, y) => y.length - x.length));
    function negamax(side, depth, alpha, beta, ply, qd) {
      if ((++nodes & 511) === 0 && performance.now() - t0 > budget) stop = true;
      if (stop) return 0;
      if (!count(b, side)) return -WIN + ply;
      let g, best = -Infinity;
      if (depth <= 0) {
        g = gen(b, side, must, true);
        if (!g.list.length || qd >= 8) return evalBoard(b, side);
        // a free capture may be declined: the position as it stands is a lower bound
        if (!must) { const stand = evalBoard(b, side); if (stand >= beta) return stand; if (stand > alpha) alpha = stand; best = stand; }
      } else {
        g = gen(b, side, must, false);
        if (!g.list.length) return -WIN + ply;
      }
      for (const p of order(g.list)) {
        const tk = make(p);
        const v = -negamax(1 - side, depth - 1, -beta, -alpha, ply + 1, depth <= 0 ? qd + 1 : qd);
        unmake(p, tk);
        if (stop) return 0;
        if (v > best) best = v;
        if (v > alpha) alpha = v;
        if (alpha >= beta) break;
      }
      return best;
    }
    const side = s.turn, root = gen(b, side, must, false).list;
    if (root.length === 1) return root[0];
    const seen = new Set(s.h || []);
    let list = rng.shuffle(root.slice()), best = list[0];
    for (let d = 1; d <= maxD; d++) {
      let alpha = -Infinity, bm = null;
      const sc = new Map();
      for (const p of list) {
        const tk = make(p);
        let v = -negamax(1 - side, d - 1, -Infinity, -alpha, 1, 0);
        const rep = !tk.length && seen.size && seen.has(keyOf(Array.from(b), 1 - side));
        unmake(p, tk);
        if (stop) break;
        if (rep && v > 0) v -= 60; // ahead: don't let it slide into a draw by repetition
        if (noise) v += (rng.next() - 0.5) * noise * 2;
        sc.set(p, v);
        if (v > alpha) { alpha = v; bm = p; }
      }
      // an aborted iteration may only replace the move once the previous best has been searched
      if (bm && (!stop || sc.has(list[0]))) best = bm;
      if (stop) break;
      list = list.slice().sort((a, c) => (sc.get(c) ?? -Infinity) - (sc.get(a) ?? -Infinity));
      if (Math.abs(alpha) > WIN - 1000) break;
      if (performance.now() - t0 > budget * 0.5) break;
    }
    return best;
  }

  const cache = new WeakMap();
  function legalOf(s) {
    let g = cache.get(s);
    if (!g) { g = gen(s.b.slice(), s.turn, s.cr === 'must', false); cache.set(s, g); }
    return g;
  }

  const rules = {
    setup(rng, o) {
      const b = Array(NP).fill(0);
      for (let i = 0; i < NP; i++) { const y = P[i][1]; if (y <= 3) b[i] = -1; else if (y >= 5) b[i] = 1; }
      return { b, cr: o && o.cap === 'must' ? 'must' : 'free', turn: 0, ply: 0, cap: [0, 0], mx: [0, 0], q: 0, h: [keyOf(b, 0)], tn: tuneOf(o) };
    },
    moves: (s) => (rules.result(s) ? [] : legalOf(s).list),
    apply(s, path) {
      const b = s.b.slice(), f = path[0], t = path[path.length - 1], v = b[f], tk = takenBy(path), me = s.turn;
      b[f] = 0; for (const o of tk) b[o] = 0; b[t] = v;
      const cap = s.cap.slice(), mx = s.mx.slice();
      cap[me] += tk.length;
      if (tk.length > mx[me]) mx[me] = tk.length;
      const turn = 1 - me, k = keyOf(b, turn);
      const out = { b, cr: s.cr, turn, ply: s.ply + 1, cap, mx, q: tk.length ? 0 : s.q + 1, h: tk.length ? [k] : s.h.concat(k) };
      if (s.tn) out.tn = s.tn;
      return out;
    },
    result(s) {
      if (!count(s.b, s.turn)) return { winner: 1 - s.turn, reason: 'taken' };
      if (!legalOf(s).list.length) return { winner: 1 - s.turn, reason: 'blocked' };
      const last = s.h[s.h.length - 1];
      let reps = 0;
      for (const x of s.h) if (x === last) reps++;
      if (reps >= tn(s, 'rep')) return { winner: -1, reason: 'repetition' };
      if (s.q >= tn(s, 'quiet')) return { winner: -1, reason: 'quiet' };
      return null;
    },
    score: (s, i) => count(s.b, i),
    /* Score against the computer (records, daily challenge, duels): 10 per soldier you took; a win adds 100, 5 for every
       soldier you still have and up to 60 for winning quickly (one less per move of yours); a draw adds 30. */
    points(s, i) {
      const r = rules.result(s), base = 10 * s.cap[i];
      if (!r) return base;
      if (r.winner === i) return base + 100 + 5 * count(s.b, i) + Math.max(0, 60 - Math.ceil(s.ply / 2));
      return r.winner === -1 ? base + 30 : base;
    },
    evaluate: (s, p) => evalBoard(s.b, p),
    ai(s, level, rng) {
      const ms = legalOf(s).list;
      if (!ms.length) return null;
      if (ms.length === 1) return ms[0];
      // Sandbox: err scales the chance of a careless move and the noise, think the time budget (both 1 in the real game)
      const e = tn(s, 'err'), th = tn(s, 'think');
      if (e > 1 && rng.chance((e - 1) / 4)) return rng.pick(ms);
      if (level === 0) return rng.chance(Math.min(1, 0.3 * e)) ? rng.pick(ms) : think(s, 2, 150 * th, rng, 45 * e);
      if (level === 1) return think(s, 4, 320 * th, rng, 8 * e);
      return think(s, 16, 900 * th, rng, 0);
    },
  };

  /* ---------- texts ---------- */
  const SIDE = [T('Light', 'Wit'), T('Dark', 'Zwart')];
  const REASON = {
    taken: T('All soldiers captured.', 'Alle soldaten geslagen.'),
    blocked: T('No moves left.', 'Geen zetten meer.'),
  };
  function reasonOf(s, r) {
    if (r.reason === 'repetition') { const n = tn(s, 'rep'); return n === 3 ? T('Draw: the same position three times.', 'Gelijkspel: drie keer dezelfde stand.') : T(`Draw: the same position ${n} times.`, `Gelijkspel: ${n} keer dezelfde stand.`); }
    if (r.reason === 'quiet') { const n = tn(s, 'quiet'); return T(`Draw: ${n} moves without a capture.`, `Gelijkspel: ${n} zetten zonder slaan.`); }
    return REASON[r.reason] || '';
  }
  const pname = (i) => 'abcde'[P[i][0]] + (9 - P[i][1]);
  const note = (p, took) => p.map(pname).join(took ? '×' : '-');

  /* ---------- levels ---------- */
  const LV = [];
  const add = (k, cap, ai) => { for (let i = 0; i < k; i++) LV.push([cap, ai]); };
  add(4, 'free', '0'); add(4, 'must', '0'); add(5, 'free', '1'); add(4, 'must', '1'); add(5, 'free', '2'); add(4, 'must', '2'); add(4, 'free', '2');
  const AI_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('hard', 'moeilijke') };
  const CAP_TXT = { free: '', must: T(' (capturing is compulsory)', ' (slaan is verplicht)') };
  const levels = {
    count: LV.length,
    worlds: [[T('Recruits', 'Rekruten'), 1], [T('Skirmish', 'Schermutseling'), 9], [T('Generals', 'Generaals'), 18]],
    get(n) {
      const [cap, ai] = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      return {
        options: { cap, ai },
        goal: T(`Beat the ${AI_TXT[ai]} computer${CAP_TXT[cap]}`, `Win van de ${AI_TXT[ai]} computer${CAP_TXT[cap]}`),
        stars: (r) => { const lost = (r.data && r.data.lost) || 0; return Math.max(1, (lost <= 4 ? 3 : lost <= 8 ? 2 : 1) - (r.hints ? 1 : 0)); },
        starsText: T('3 stars: lose at most four soldiers. 2 stars: at most eight. One star less if you used Undo.', '3 sterren: verlies hooguit vier soldaten. 2 sterren: hooguit acht. Met Ongedaan één ster minder.'),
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
    const d = { vsAI: info.players.some((p) => p.ai), cap: s.cr, reason: r.reason, draw: r.winner === -1 };
    if (me == null || me < 0) return d;
    return Object.assign(d, { won: r.winner === me, lost: s.cap[1 - me], chain: s.mx[me], left: count(s.b, me) });
  }

  /* ---------- art and icon ---------- */
  const K = '#231F2A';
  const disc = (x, y, top, side) => `<circle cx="${x}" cy="${y + 1.3}" r="3" fill="${side}" stroke="${K}" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="3" fill="${top}" stroke="${K}" stroke-width="1.5"/>`;
  const ART = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#EE8E33" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`
    + '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>'
    + '<ellipse cx="24" cy="43.2" rx="15" ry="2.4" fill="rgba(35,31,42,.24)"/>'
    + `<path d="M16 4H32L24 11zM14 11H34V31H14zM24 31L32 38H16z" fill="#A8743F" stroke="${K}" stroke-width="2" stroke-linejoin="round" transform="translate(0 2.5)"/>`
    + `<path d="M16 4H32L24 11zM24 31L32 38H16z" fill="#DDB27A" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`
    + `<rect x="14" y="11" width="20" height="20" fill="#EBC48E" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`
    + '<path d="M14 16h20M14 21h20M14 26h20M19 11v20M24 4v34M29 11v20M14 11l20 20M34 11L14 31M24 11l10 10-10 10-10-10zM20 7.5h8M20 34.5h8M24 11l-8-7M24 11l8-7M24 31l-8 7M24 31l8 7" fill="none" stroke="#8A5A35" stroke-width="1"/>'
    + disc(14, 11, '#22324F', '#100D16') + disc(24, 11, '#22324F', '#100D16') + disc(34, 11, '#22324F', '#100D16')
    + disc(14, 31, '#FBF6EA', '#CFC3A8') + disc(24, 31, '#FBF6EA', '#CFC3A8') + disc(34, 31, '#FBF6EA', '#CFC3A8')
    + disc(24, 21, '#FBF6EA', '#CFC3A8')
    + '<path d="M22.2 19.8a2 2 0 0 1 1.6-1.4" fill="none" stroke="rgba(255,255,255,.8)" stroke-width="1.1" stroke-linecap="round"/>';

  const game = App.registerBoardGame({
    id: 'sixteen-soldiers',
    name: T('Sixteen Soldiers', 'Zestien soldaten'),
    cat: 'board',
    by: 'IAMichan',
    added: '2026-12-16',
    score: { unit: 'points', better: 'max' }, daily: true,
    desc: T('Sixteen soldiers each on a board with two triangles: jump over the other side\'s soldiers until none are left.', 'Zestien soldaten elk op een bord met twee driehoeken: spring over de soldaten van de ander tot er geen meer over zijn.'),
    tags: 'sixteen soldiers sholo guti zestien soldaten bangladesh india alquerque jump springen slaan traditional traditioneel',
    icon: '<path d="M12 2.5l4 3.5H8z"/><path d="M12 21.5l4-3.5H8z"/><rect x="6" y="6" width="12" height="12"/><path d="M6 12h12M12 6v12M6 6l12 12M18 6L6 18"/>',
    art: ART,
    help: T(
      '<p>Sixteen Soldiers (Sholo Guti) is a traditional game from Bangladesh and India. Each player has 16 soldiers: the triangle on their side and the two nearest rows of the square. Only the middle row starts empty. Light moves first.</p>'
      + '<ul><li><b>Moving</b>: a soldier steps along a line to the empty point next to it, in any direction.</li>'
      + '<li><b>Capturing</b>: jump along a line over an opposing soldier right next to you, to the empty point straight behind it. That soldier is taken. If you can jump again with the same soldier, you may go on: the whole series is one move.</li>'
      + '<li>Tap a soldier (soldiers that can move have a ring), then the point where it should stop. If two routes lead there, tap the points along the way.</li></ul>'
      + '<p>You win when your opponent has no soldiers left or can\'t move. The same position three times, or 80 moves without a capture, is a draw.</p>'
      + '<h3>Capture rule</h3><ul><li><b>Free</b> (the usual rule): capturing is a choice, and you may stop a series after any jump.</li>'
      + '<li><b>Compulsory</b>: if you can capture you must, and you must finish the series.</li></ul>'
      + '<h3>Score</h3><p>Against the computer (and in the daily challenge and duels) you get 10 points for every soldier you take. A win adds 100, plus 5 for every soldier you still have and up to 60 for winning quickly; a draw adds 30.</p>',
      '<p>Zestien soldaten (Sholo Guti) is een traditioneel spel uit Bangladesh en India. Iedereen heeft 16 soldaten: de driehoek aan zijn kant en de twee dichtstbijzijnde rijen van het vierkant. Alleen de middelste rij is aan het begin leeg. Wit begint.</p>'
        + '<ul><li><b>Zetten</b>: een soldaat stapt langs een lijn naar het lege punt ernaast, in elke richting.</li>'
        + '<li><b>Slaan</b>: spring langs een lijn over een soldaat van de ander vlak naast je, naar het lege punt er recht achter. Die soldaat is geslagen. Kun je daarna met dezelfde soldaat weer springen, dan mag je doorgaan: de hele reeks is één zet.</li>'
        + '<li>Tik een soldaat aan (soldaten die kunnen zetten hebben een ring) en daarna het punt waar hij moet stoppen. Leiden er twee routes heen, tik dan de punten onderweg aan.</li></ul>'
        + '<p>Je wint als de ander geen soldaten meer heeft of niet meer kan zetten. Drie keer dezelfde stand, of 80 zetten zonder slaan, is gelijkspel.</p>'
        + '<h3>Slaanregel</h3><ul><li><b>Vrij</b> (de gewone regel): slaan mag, en je mag een reeks na elke sprong stoppen.</li>'
        + '<li><b>Verplicht</b>: kun je slaan, dan moet je, en je moet de reeks afmaken.</li></ul>'
        + '<h3>Score</h3><p>Tegen de computer (en in de dagelijkse uitdaging en duels) krijg je 10 punten voor elke soldaat die je slaat. Winnen geeft er 100 bij, plus 5 voor elke soldaat die je nog hebt en tot 60 voor snel winnen; gelijkspel geeft er 30 bij.</p>'),
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Move over the points', 'Over de punten bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a soldier, then a point', 'Tik op een soldaat, dan op een punt'), do: T('Pick a soldier, then where it stops', 'Kies een soldaat, dan waar hij stopt') },
      { keys: 'Esc', touch: T('Tap the soldier again', 'Tik nog eens op de soldaat'), do: T('Drop the soldier', 'Soldaat loslaten') },
    ],
    players: { min: 2, max: 2 },
    options: [{ key: 'cap', label: T('Capturing', 'Slaan'), choices: [['free', T('Free', 'Vrij')], ['must', T('Compulsory', 'Verplicht')]], def: 'free' }],
    levels,
    tune: TUNE,
    achievements: [
      { id: 'chain', name: T('Chain of jumps', 'Springketting'), desc: T('Take at least three soldiers in one move.', 'Sla minstens drie soldaten in één zet.'), icon: 'bolt', test: (e) => !!(e.data && e.data.chain >= 3) },
      { id: 'clean', name: T('Iron ranks', 'IJzeren gelederen'), desc: T('Beat the computer losing at most two soldiers.', 'Win van de computer en verlies hooguit twee soldaten.'), icon: 'medal', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.lost <= 2) },
      { id: 'siege', name: T('Siege', 'Belegering'), desc: T('Win by leaving your opponent without a move.', 'Win doordat de ander geen zet meer heeft.'), icon: 'flame', test: (e) => !!(e.data && e.data.won && e.data.reason === 'blocked') },
      { id: 'master', name: T('General', 'Generaal'), desc: T('Beat the hard computer.', 'Win van de moeilijke computer.'), icon: 'trophy', test: (e) => !!(e.data && e.data.vsAI && e.data.won && String(e.options && e.options.ai) === '2') },
    ],
    rules,
    css: `
    .ss-wrap { width: min(100%, 360px, calc((100dvh - 270px) * .565)); min-width: min(100%, 250px); display: flex; flex-direction: column; gap: 8px; }
    .ss-frame { position: relative; padding: 7px; border-radius: 16px; border: 2px solid var(--ill-ink); margin-bottom: 10px;
      background: repeating-linear-gradient(94deg, transparent 0 10px, rgba(60, 30, 5, .13) 10px 12px, transparent 12px 21px, rgba(255, 230, 190, .1) 21px 23px), var(--p-wood-d);
      box-shadow: 0 5px 0 #7E5530, 0 5px 0 2px var(--ill-ink), 0 12px 0 2px var(--ill-shadow); }
    .ss-board { position: relative; aspect-ratio: 5.2 / 9.2; border-radius: 10px; border: 2px solid var(--ill-ink);
      background: repeating-linear-gradient(97deg, transparent 0 11px, rgba(120, 70, 20, .09) 11px 13px, transparent 13px 23px, rgba(255, 230, 190, .13) 23px 25px), var(--p-wood);
      box-shadow: inset 0 3px 0 rgba(255, 240, 215, .35), inset 0 -3px 0 rgba(90, 50, 15, .2); }
    .ss-lines { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
    .ss-pt { position: absolute; transform: translate(-50%, -50%); padding: 0; margin: 0; border: 0; border-radius: 50%; background: none; display: grid; place-items: center; cursor: default; outline: none; z-index: 1; -webkit-tap-highlight-color: transparent; }
    .ss-pt::before { content: ""; width: 26%; height: 26%; border-radius: 50%; background: #6E4522; box-shadow: inset 0 2px 0 rgba(0, 0, 0, .35), 0 1px 0 rgba(255, 240, 210, .55); }
    .ss-pt.can, .ss-pt.tg, .ss-pt.via { cursor: pointer; }
    .ss-pt.tg::before { width: 42%; height: 42%; background: var(--p-teal); box-shadow: 0 0 0 2px var(--ill-ink); }
    .ss-pt.via::after { content: ""; position: absolute; inset: 26%; border-radius: 50%; box-shadow: inset 0 0 0 2.5px var(--ill-ink); }
    .ss-pt.way::after { content: ""; position: absolute; inset: 22%; border-radius: 50%; background: color-mix(in srgb, var(--p-teal) 45%, transparent); }
    .ss-pt.lf::after { content: ""; position: absolute; inset: 20%; border-radius: 50%; border: 2px dashed rgba(35, 31, 42, .6); }
    .ss-pt.lx::after { content: ""; position: absolute; inset: 26%; pointer-events: none;
      background: linear-gradient(45deg, transparent 43%, rgba(214, 69, 61, .9) 43% 57%, transparent 57%), linear-gradient(-45deg, transparent 43%, rgba(214, 69, 61, .9) 43% 57%, transparent 57%); }
    .ss-pt:focus-visible { box-shadow: 0 0 0 3px var(--p-blue); }
    .ss-pc { --base: inset 0 0 0 2px var(--ill-ink), 0 3px 0 -1px var(--side), 0 3px 0 1px var(--ill-ink);
      position: absolute; left: 13%; top: 9%; width: 74%; height: 74%; border-radius: 50%; box-shadow: var(--base); pointer-events: none; outline: 0 solid transparent; outline-offset: 2px; transition: transform .18s var(--ease); }
    .ss-p0 { background: radial-gradient(circle at 35% 30%, #fff, var(--p-paper) 45%, #E4D8BE); --side: #CFC3A8; }
    .ss-p1 { background: radial-gradient(circle at 35% 30%, #415887, var(--p-navy) 50%, #172238); --side: #100D16; }
    .ss-p0::after, .ss-p1::after { content: ""; position: absolute; pointer-events: none; }
    .ss-p0::after { inset: 27%; border-radius: 50%; border: 2px solid rgba(35, 31, 42, .38); }
    .ss-p1::after { inset: 34%; border-radius: 2px; background: rgba(255, 255, 255, .6); transform: rotate(45deg); }
    .ss-pc.can { outline: 2.5px solid var(--p-teal); }
    .ss-pc.sel { outline: 3px solid var(--p-teal); transform: translateY(-14%) scale(1.08); box-shadow: var(--base), 0 9px 0 0 var(--ill-shadow); }
    .ss-pc.last { outline: 2.5px solid var(--p-yellow); }
    .ss-pc.land { animation: ss-land .3s var(--ease); }
    .ss-pc.gone { animation: ss-gone .44s var(--ease) forwards; }
    .ss-mini { position: relative; display: inline-block; flex: none; width: 15px; height: 15px; border-radius: 50%; vertical-align: -3px; margin-right: 4px; box-shadow: inset 0 0 0 1.5px var(--ill-ink), 0 1.5px 0 var(--ill-ink); }
    .ss-mini::after { border-width: 1.5px; }
    .ss-status { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; line-height: 1.35; }
    .ss-status b { color: var(--ink); }
    .ss-status .warn { color: var(--accent); font-weight: 650; }
    @keyframes ss-land { 0% { transform: translateY(-30%) scale(1.15); } 100% { transform: none; } }
    @keyframes ss-gone { 0% { opacity: 1; } 30% { opacity: 1; transform: translateY(-20%) scale(1.1); } 100% { opacity: 0; transform: translateY(10%) scale(.3) rotate(30deg); } }
    @media (prefers-reduced-motion: reduce) { .ss-pc { transition: none; } .ss-pc.land { animation: none; } .ss-pc.gone { display: none; } }
    `,
    view: {
      mount(el, api) {
        const ctx = api.ctx, { h } = ctx;
        final = null;
        const W = 5.2, H = 9.2, PAD = 0.6;
        let flip = false;
        const pos = (i) => { const x = P[i][0], y = flip ? 8 - P[i][1] : P[i][1]; return { left: ((x + PAD) / W) * 100 + '%', top: ((y + PAD) / H) * 100 + '%' }; };
        const svg = ctx.svg('', 'ss-lines', `-${PAD} -${PAD} ${W} ${H}`);
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('preserveAspectRatio', 'none');
        let seg = '';
        for (const [i, j] of EDGES) seg += `<path d="M${P[i][0]} ${P[i][1]}L${P[j][0]} ${P[j][1]}"/>`;
        svg.innerHTML = '<path d="M0 0H4L2 2zM0 8H4L2 6z" fill="rgba(90, 50, 15, .12)" stroke="none"/><rect x="0" y="2" width="4" height="4" fill="rgba(255, 236, 200, .14)" stroke="none"/>'
          + `<g stroke="rgba(255,238,205,.6)" stroke-width=".1" stroke-linecap="round" transform="translate(.035 .05)" fill="none">${seg}</g><g stroke="#5E3B1B" stroke-width=".085" stroke-linecap="round" fill="none">${seg}</g>`;
        const pts = [];
        const board = h('div', { class: 'ss-board board', role: 'group', 'aria-label': T('Sixteen Soldiers board', 'Bord van Zestien soldaten') }, svg);
        for (let i = 0; i < NP; i++) {
          const b = h('button', { class: 'ss-pt', type: 'button', style: Object.assign(pos(i), { width: (0.98 / W) * 100 + '%', height: (0.98 / H) * 100 + '%' }), onclick: () => tap(i) });
          pts.push(b); board.append(b);
        }
        const status = h('div', { class: 'ss-status', 'aria-live': 'polite' });
        el.append(h('div', { class: 'ss-wrap' }, h('div', { class: 'ss-frame' }, board), status));
        ctx.input.grid(board, '.ss-pt');
        ctx.input.on('back', () => { if (sel < 0) return false; reset(); draw(); return true; });

        let S = api.state, I = null, sel = -1, cand = null, way = [], flash = '', took = false, prevB = null;
        const reset = () => { sel = -1; cand = null; way = []; };

        function tap(i) {
          if (!I || !I.myTurn || I.over) return;
          const legal = api.legal(S), mine = S.turn === 0 ? 1 : -1;
          flash = '';
          if (cand) {
            const fin = cand.filter((p) => p[p.length - 1] === i);
            if (fin.length === 1) { const m = fin[0]; reset(); api.move(m); return; }
            if (fin.length > 1) {
              // the same stop by several routes: choose by the points along the way
              cand = fin;
              return draw();
            }
            const mid = cand.filter((p) => p.indexOf(i) > 0 && p.indexOf(i) < p.length - 1);
            if (mid.length) {
              cand = mid; way.push(i);
              if (cand.length === 1) { const m = cand[0]; reset(); api.move(m); return; }
              return draw();
            }
          }
          if (S.b[i] === mine) {
            if (sel === i) { reset(); return draw(); }
            const from = legal.filter((p) => p[0] === i);
            if (from.length) { sel = i; cand = from; way = []; App.tone(520, 0.04, 'sine', 0.04); } else { reset(); flash = legalOf(S).cap && S.cr === 'must' ? 'must' : 'stuck'; ctx.sfx.bad(); }
            return draw();
          }
          // an empty point only one soldier can reach in one step: move it straight away
          const to = legal.filter((p) => p.length === 2 && p[1] === i);
          if (!cand && to.length === 1 && !legal.some((p) => p.length > 2 && p[p.length - 1] === i)) { api.move(to[0]); return; }
          if (cand) { flash = 'far'; ctx.sfx.bad(); }
          reset(); draw();
        }

        function draw(anim) {
          if (!I) return;
          const my = I.myTurn && !I.over, legal = my ? api.legal(S) : [];
          const movable = new Set(legal.map((p) => p[0]));
          const tg = new Set(), via = new Set();
          if (cand) {
            for (const p of cand) tg.add(p[p.length - 1]);
            for (const p of cand) for (let k = 1; k < p.length - 1; k++) if (!tg.has(p[k]) && !cand.every((q) => q.includes(p[k]))) via.add(p[k]);
          }
          const last = Array.isArray(I.last) ? I.last : null;
          const gone = last && took && prevB ? takenBy(last) : [];
          pts.forEach((b, i) => {
            Object.assign(b.style, pos(i));
            const v = S.b[i];
            b.className = 'ss-pt' + (tg.has(i) ? ' tg' : via.has(i) ? ' via' : '') + (way.includes(i) ? ' way' : '') + (my && (movable.has(i) || tg.has(i) || via.has(i)) ? ' can' : '')
              + (last && !cand && last[0] === i && !v ? ' lf' : '') + (!cand && gone.includes(i) && !v ? ' lx' : '');
            const k = String(v);
            const landed = anim && last && i === last[last.length - 1];
            if (b._k !== k || landed || (anim && gone.includes(i))) {
              const kids = [];
              if (v) kids.push(h('span', { class: 'ss-pc ss-p' + (v > 0 ? 0 : 1) + (landed ? ' land' : '') }));
              else if (anim && gone.includes(i) && prevB && prevB[i] && !App.reducedMotion()) kids.push(h('span', { class: 'ss-pc ss-p' + (prevB[i] > 0 ? 0 : 1) + ' gone' }));
              b.replaceChildren(...kids);
              b._k = k;
            }
            const pc = b.querySelector('.ss-pc:not(.gone)');
            if (pc) {
              pc.classList.toggle('can', !cand && movable.has(i));
              pc.classList.toggle('sel', i === sel);
              pc.classList.toggle('last', !!last && !cand && i === last[last.length - 1]);
            }
            b.setAttribute('aria-label', pname(i) + (v ? ', ' + SIDE[v > 0 ? 0 : 1].toLowerCase() : T(', empty', ', leeg')) + (i === sel ? T(', selected', ', gekozen') : '')
              + (!cand && movable.has(i) ? T(', can move', ', kan zetten') : '') + (tg.has(i) ? T(', can stop here', ', kan hier stoppen') : via.has(i) ? T(', on the way', ', onderweg') : ''));
          });
          prevB = S.b;

          const names = I.players.map((p) => p.name), res = I.result;
          const mini = (p) => h('span', { class: 'ss-mini ss-p' + p, 'aria-hidden': 'true' });
          if (res) {
            status.replaceChildren(h('b', null, reasonOf(S, res)), res.winner >= 0 ? h('span', null, ' ', mini(res.winner), SIDE[res.winner] + ' (' + names[res.winner] + T(') wins.', ') wint.')) : '');
            return;
          }
          const parts = [mini(S.turn), h('b', null, SIDE[S.turn]), ' (' + names[S.turn] + T(') to move', ') aan zet')];
          const FLASH = {
            stuck: T('That soldier is stuck. Pick one with a ring.', 'Die soldaat zit vast. Kies er een met een ring.'),
            must: T('You have to capture: pick a soldier with a ring.', 'Je moet slaan: kies een soldaat met een ring.'),
            far: T('Tap one of the marked points.', 'Tik een van de gemarkeerde punten aan.'),
          };
          const g = legalOf(S), left = tn(S, 'quiet') - S.q;
          if (my && flash) parts.push(' · ', h('span', { class: 'warn' }, FLASH[flash]));
          else if (g.cap && S.cr === 'must') parts.push(' · ', h('span', { class: 'warn' }, T('must capture', 'moet slaan')));
          else if (left <= 10) parts.push(' · ', h('span', { class: 'warn' }, T(`draw after ${left} more moves without a capture`, `gelijkspel na nog ${left} zetten zonder slaan`)));
          else if (cand && cand.length > 1 && new Set(cand.map((p) => p[p.length - 1])).size === 1) parts.push(' · ', T('several routes: tap a ringed point', 'meerdere routes: tik een punt met een ring'));
          else if (last) parts.push(' · ' + note(last, took));
          status.replaceChildren(...parts);
        }

        return {
          render(s, info) {
            const changed = s !== S;
            if (changed) { reset(); flash = ''; }
            const anim = changed && Array.isArray(info.last) && S.ply + 1 === s.ply;
            if (changed) {
              took = Array.isArray(info.last) && takenBy(info.last).length > 0 && s.cap[0] + s.cap[1] > S.cap[0] + S.cap[1];
              if (!anim) prevB = null;
              if (anim && took) ctx.timeout(() => App.tone(196, 0.14, 'triangle', 0.07), 140);
            }
            S = s; I = info;
            if (info.over) final = { s, info };
            const nf = mySeat(info) === 1;
            if (nf !== flip) flip = nf; // the lines are the same upside down: only the points move
            if (!info.myTurn) reset();
            draw(anim);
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
    c.finish = (o) => {
      const r = final && final.info.result, why = r && reasonOf(final.s, r);
      const text = why ? why + (o && o.text ? ' ' + o.text : '') : o && o.text;
      return ctx.finish(Object.assign({}, o, { text, data: Object.assign({}, o && o.data, collect()) }));
    };
    return mount0.call(this, root, c);
  };
})();
