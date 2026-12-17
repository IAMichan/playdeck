/* Lines of Action (Claude Soucie, 1969) via App.registerBoardGame, on 8×8.
   Black (player 0) starts with 12 pieces on the top and bottom rows, white with 12 on the left and right columns
   (or, in 'scrambled', both colours alternate along every edge); black moves first. A piece moves in a straight line
   (along a row, column or diagonal) exactly as many squares as there are pieces of either colour on that whole line.
   It may jump over its own pieces but not over the opponent's, and it captures by landing on an opposing piece.
   Whoever gets all of their pieces into one connected group (squares touching, diagonals too) wins. If one move
   connects both sides, the player who made it wins. A player without a move loses. The same position three times, or
   too many moves without a capture, is a draw.
   Squares: i = row * 8 + col, row 0 at the top. A move is [from, to].
   State (JSON): b (0 empty, 1 black, -1 white), turn, ply, cap (pieces captured by each side), q (plies without a
   capture), h (position keys since the last capture), tn (tune). */
(function () {
  'use strict';
  const T = App.T;
  const N = 8, NN = 64;

  /* Sandbox values (tune, docs/game-contract.md). The rules are pure, so setup copies them into the state (s.tn); a state
     without them (At your pace replays, the tests' positions) plays with the defaults. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'quiet', name: T('Moves without a capture', 'Zetten zonder slaan'), desc: T('How many moves (both players together) without a capture before it is a draw.', 'Na hoeveel zetten (samen) zonder slaan het gelijkspel is.'), min: 30, max: 200, step: 10, def: 100, restart: true },
    { key: 'rep', name: T('Repetitions for a draw', 'Herhalingen voor gelijkspel'), desc: T('How often the same position may appear before it is a draw.', 'Hoe vaak dezelfde stand mag voorkomen voor het gelijkspel is.'), min: 2, max: 6, step: 1, def: 3, restart: true, fmt: (v) => v + '×' },
    { key: 'err', name: T('Computer mistakes', 'Fouten van de computer'), desc: T('How often the computer plays a careless move. Above 100% even the hard computer slips up.', 'Hoe vaak de computer een slordige zet doet. Boven 100% vergist zelfs de moeilijke computer zich.'), min: 0, max: 3, step: 0.1, def: 1, restart: true, fmt: pct(1) },
    { key: 'think', name: T('Thinking time', 'Bedenktijd'), desc: T('How long the computer may think about a move.', 'Hoe lang de computer over een zet mag nadenken.'), min: 0.1, max: 1.3, step: 0.05, def: 1, restart: true, fmt: pct(1) },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));

  /* ---------- geometry ---------- */
  const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]]; // the four lines: row, column, diagonal, anti-diagonal
  const ROW = (i) => i >> 3, COL = (i) => i & 7;
  const NB = []; // the up to eight neighbours of every square
  for (let i = 0; i < NN; i++) {
    NB.push([]);
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const r = ROW(i) + dr, c = COL(i) + dc;
      if ((dr || dc) && r >= 0 && r < N && c >= 0 && c < N) NB[i].push(r * N + c);
    }
  }
  /** Line counts: line[0][row], line[1][col], line[2][r - c + 7], line[3][r + c]. */
  function lines(b) {
    const L = [new Int8Array(8), new Int8Array(8), new Int8Array(15), new Int8Array(15)];
    for (let i = 0; i < NN; i++) if (b[i]) { const r = ROW(i), c = COL(i); L[0][r]++; L[1][c]++; L[2][r - c + 7]++; L[3][r + c]++; }
    return L;
  }
  const lineOf = (L, d, r, c) => (d === 0 ? L[0][r] : d === 1 ? L[1][c] : d === 2 ? L[2][r - c + 7] : L[3][r + c]);

  /** Moves for side as (from << 6) | to. */
  function gen(b, L, side) {
    const out = [], sg = side === 0 ? 1 : -1;
    for (let i = 0; i < NN; i++) {
      if (b[i] !== sg) continue;
      const r = ROW(i), c = COL(i);
      for (let d = 0; d < 4; d++) {
        const k = lineOf(L, d, r, c), [dr, dc] = DIRS[d];
        for (const s of [1, -1]) {
          const tr = r + dr * k * s, tc = c + dc * k * s;
          if (tr < 0 || tr >= N || tc < 0 || tc >= N) continue;
          const t = tr * N + tc;
          if (b[t] === sg) continue;
          let ok = true;
          for (let j = 1; j < k; j++) if (b[(r + dr * j * s) * N + c + dc * j * s] === -sg) { ok = false; break; }
          if (ok) out.push((i << 6) | t);
        }
      }
    }
    return out;
  }

  /** Groups of side: { n: groups, size: biggest group, cnt: pieces }. */
  const seen = new Int32Array(NN), stack = new Int32Array(NN);
  let stamp = 0;
  function groups(b, side) {
    const sg = side === 0 ? 1 : -1;
    let n = 0, big = 0, cnt = 0;
    stamp++;
    for (let i = 0; i < NN; i++) {
      if (b[i] !== sg) continue;
      cnt++;
      if (seen[i] === stamp) continue;
      n++;
      let top = 0, size = 0;
      stack[top++] = i; seen[i] = stamp;
      while (top) {
        const x = stack[--top]; size++;
        for (const y of NB[x]) if (b[y] === sg && seen[y] !== stamp) { seen[y] = stamp; stack[top++] = y; }
      }
      if (size > big) big = size;
    }
    return { n, size: big, cnt };
  }
  const joined = (b, side) => groups(b, side).n <= 1;
  const count = (b, side) => { let k = 0; const sg = side === 0 ? 1 : -1; for (const v of b) if (v === sg) k++; return k; };
  const keyOf = (b, turn) => b.map((v) => v + 1).join('') + turn;

  /* ---------- evaluation, from the point of view of side ---------- */
  // the smallest possible sum of distances to the centre of mass for k pieces (rings of 8, 16, 24 around it)
  const MINSUM = [0];
  for (let k = 1; k <= 16; k++) { let left = k - 1, s = 0, ring = 1; while (left > 0) { const t = Math.min(left, 8 * ring); s += t * ring; left -= t; ring++; } MINSUM.push(s); }
  const CENTRE = Array.from({ length: NN }, (_, i) => 3.5 - Math.max(Math.abs(ROW(i) - 3.5), Math.abs(COL(i) - 3.5)));
  function sideValue(b, sg) {
    let k = 0, sr = 0, sc = 0, cen = 0, links = 0, edge = 0;
    for (let i = 0; i < NN; i++) {
      if (b[i] !== sg) continue;
      const r = ROW(i), c = COL(i);
      k++; sr += r; sc += c; cen += CENTRE[i];
      for (const j of NB[i]) if (b[j] === sg) links++;
      if (r === 0 || r === 7 || c === 0 || c === 7) edge++;
    }
    if (!k) return 0;
    const mr = sr / k, mc = sc / k;
    let dist = 0;
    for (let i = 0; i < NN; i++) if (b[i] === sg) dist += Math.max(Math.abs(ROW(i) - mr), Math.abs(COL(i) - mc));
    const conc = dist - MINSUM[Math.min(16, k)];
    const comCentre = 3.5 - Math.max(Math.abs(mr - 3.5), Math.abs(mc - 3.5));
    return -conc * 9 + links * 1.5 + cen * 1.2 + comCentre * 6 - edge * 3;
  }
  function evalBoard(b, side) {
    const sg = side === 0 ? 1 : -1;
    const g0 = groups(b, side).n, g1 = groups(b, 1 - side).n;
    return sideValue(b, sg) - sideValue(b, -sg) - (g0 - g1) * 14;
  }

  /* ---------- AI: negamax with alpha-beta and iterative deepening within a time budget ---------- */
  const WIN = 1e6;
  function think(s, maxD, budget, rng, noise) {
    const b = Int8Array.from(s.b), L = lines(b), t0 = performance.now();
    let nodes = 0, stop = false;
    const add = (i, v) => { const r = ROW(i), c = COL(i); L[0][r] += v; L[1][c] += v; L[2][r - c + 7] += v; L[3][r + c] += v; };
    function make(m) { const f = m >> 6, t = m & 63, x = b[t]; b[t] = b[f]; b[f] = 0; add(f, -1); if (!x) add(t, 1); return x; }
    function unmake(m, x) { const f = m >> 6, t = m & 63; b[f] = b[t]; b[t] = x; add(f, 1); if (!x) add(t, -1); }
    /** The result for the side that just moved (mover): 1 win, -1 loss, 0 on. */
    function over(mover) { if (joined(b, mover)) return 1; if (joined(b, 1 - mover)) return -1; return 0; }
    function order(ms) {
      if (ms.length < 2) return ms;
      return ms.map((m) => [m, (b[m & 63] ? 30 : 0) + CENTRE[m & 63] * 4 - CENTRE[m >> 6] * 2]).sort((x, y) => y[1] - x[1]).map((x) => x[0]);
    }
    function negamax(side, depth, alpha, beta, ply) {
      if ((++nodes & 255) === 0 && performance.now() - t0 > budget) stop = true;
      if (stop) return 0;
      if (depth <= 0) return evalBoard(b, side);
      const ms = gen(b, L, side);
      if (!ms.length) return -WIN + ply;
      let best = -Infinity;
      for (const m of order(ms)) {
        const x = make(m), o = over(side);
        const v = o > 0 ? WIN - ply - 1 : o < 0 ? -WIN + ply + 1 : -negamax(1 - side, depth - 1, -beta, -alpha, ply + 1);
        unmake(m, x);
        if (stop) return 0;
        if (v > best) best = v;
        if (v > alpha) alpha = v;
        if (alpha >= beta) break;
      }
      return best;
    }
    const side = s.turn, root = gen(b, L, side);
    if (root.length === 1) return root[0];
    const seenKeys = new Set(s.h || []);
    let list = rng.shuffle(root.slice()), best = list[0];
    for (let d = 1; d <= maxD; d++) {
      let alpha = -Infinity, bm = null;
      const sc = new Map();
      for (const m of list) {
        const x = make(m), o = over(side);
        let v = o > 0 ? WIN : o < 0 ? -WIN : -negamax(1 - side, d - 1, -Infinity, -alpha, 1);
        const rep = !o && seenKeys.size && seenKeys.has(keyOf(Array.from(b), 1 - side));
        unmake(m, x);
        if (stop) break;
        if (rep && v > 0) v -= 40; // ahead: don't let it slide into a draw by repetition
        if (noise) v += (rng.next() - 0.5) * noise * 2;
        sc.set(m, v);
        if (v > alpha) { alpha = v; bm = m; }
      }
      // an aborted iteration may only replace the move once the previous best has been searched
      if (bm != null && (!stop || sc.has(list[0]))) best = bm;
      if (stop) break;
      list = list.slice().sort((a, c) => (sc.get(c) ?? -Infinity) - (sc.get(a) ?? -Infinity));
      if (Math.abs(alpha) > WIN - 1000) break;
      if (performance.now() - t0 > budget * 0.5) break;
    }
    return best;
  }

  const cache = new WeakMap();
  const legalOf = (s) => { let g = cache.get(s); if (!g) { g = gen(s.b, lines(s.b), s.turn).map((m) => [m >> 6, m & 63]); cache.set(s, g); } return g; };
  const toMove = (m) => [m >> 6, m & 63];

  function startBoard(start) {
    const b = Array(NN).fill(0);
    for (let k = 1; k <= 6; k++) {
      if (start === 'scrambled') {
        b[k] = k % 2 ? 1 : -1; b[56 + k] = k % 2 ? -1 : 1;
        b[k * 8] = k % 2 ? -1 : 1; b[k * 8 + 7] = k % 2 ? 1 : -1;
      } else { b[k] = 1; b[56 + k] = 1; b[k * 8] = -1; b[k * 8 + 7] = -1; }
    }
    return b;
  }

  const rules = {
    setup(rng, o) {
      const start = o && o.start === 'scrambled' ? 'scrambled' : 'classic', b = startBoard(start);
      return { b, start, turn: 0, ply: 0, cap: [0, 0], q: 0, h: [keyOf(b, 0)], tn: tuneOf(o) };
    },
    moves: (s) => (rules.result(s) ? [] : legalOf(s)),
    apply(s, m) {
      const b = s.b.slice(), cap = s.cap.slice(), took = !!b[m[1]];
      if (took) cap[s.turn]++;
      b[m[1]] = b[m[0]]; b[m[0]] = 0;
      const turn = 1 - s.turn, k = keyOf(b, turn);
      const out = { b, start: s.start, turn, ply: s.ply + 1, cap, q: took ? 0 : s.q + 1, h: took ? [k] : s.h.concat(k) };
      if (s.tn) out.tn = s.tn;
      return out;
    },
    result(s) {
      const mover = 1 - s.turn;
      if (s.ply > 0 && joined(s.b, mover)) return { winner: mover, reason: 'joined' };
      if (joined(s.b, s.turn)) return { winner: s.turn, reason: 'joined' };
      if (!legalOf(s).length) return { winner: mover, reason: 'blocked' };
      const last = s.h[s.h.length - 1];
      let reps = 0;
      for (const x of s.h) if (x === last) reps++;
      if (reps >= tn(s, 'rep')) return { winner: -1, reason: 'repetition' };
      if (s.q >= tn(s, 'quiet')) return { winner: -1, reason: 'quiet' };
      return null;
    },
    score: (s, i) => count(s.b, i),
    /** Groups of player i on the board (the view shows them). */
    groups: (s, i) => groups(s.b, i).n,
    /* Score against the computer (records, daily challenge, duels): 5 for every piece in your biggest group; a win adds
       100, 5 for every piece you still have and up to 60 for winning quickly (one less per move of yours); a draw 30. */
    points(s, i) {
      const r = rules.result(s), g = groups(s.b, i), base = 5 * g.size;
      if (!r) return base;
      if (r.winner === i) return base + 100 + 5 * g.cnt + Math.max(0, 60 - Math.ceil(s.ply / 2));
      return r.winner === -1 ? base + 30 : base;
    },
    evaluate: (s, p) => evalBoard(s.b, p),
    ai(s, level, rng) {
      const ms = gen(s.b, lines(s.b), s.turn);
      if (!ms.length) return null;
      if (ms.length === 1) return toMove(ms[0]);
      // Sandbox: err scales the chance of a careless move and the noise, think the time budget (both 1 in the real game)
      const e = tn(s, 'err'), th = tn(s, 'think');
      if (e > 1 && rng.chance((e - 1) / 4)) return toMove(rng.pick(ms));
      if (level === 0) {
        if (rng.chance(Math.min(1, 0.3 * e))) return toMove(rng.pick(ms));
        return toMove(think(s, 1, 120 * th, rng, 30 * e));
      }
      if (level === 1) return toMove(think(s, 3, 350 * th, rng, 8 * e));
      return toMove(think(s, 12, 950 * th, rng, 0));
    },
  };

  /* ---------- texts ---------- */
  const SIDE = [T('Black', 'Zwart'), T('White', 'Wit')];
  const REASON = {
    joined: T('All pieces connected.', 'Alle stukken verbonden.'),
    blocked: T('No moves left.', 'Geen zetten meer.'),
  };
  function reasonOf(s, r) {
    if (r.reason === 'repetition') { const n = tn(s, 'rep'); return n === 3 ? T('Draw: the same position three times.', 'Gelijkspel: drie keer dezelfde stand.') : T(`Draw: the same position ${n} times.`, `Gelijkspel: ${n} keer dezelfde stand.`); }
    if (r.reason === 'quiet') { const n = tn(s, 'quiet'); return T(`Draw: ${n} moves without a capture.`, `Gelijkspel: ${n} zetten zonder slaan.`); }
    return REASON[r.reason] || '';
  }
  const sqName = (sq) => 'abcdefgh'[COL(sq)] + (8 - ROW(sq));

  /* ---------- levels ---------- */
  const LV = [];
  const add = (k, start, ai) => { for (let i = 0; i < k; i++) LV.push([start, ai]); };
  add(5, 'classic', '0'); add(3, 'scrambled', '0'); add(6, 'classic', '1'); add(4, 'scrambled', '1'); add(4, 'classic', '2'); add(3, 'scrambled', '2'); add(5, 'classic', '2');
  const AI_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('hard', 'moeilijke') };
  const START_TXT = { classic: '', scrambled: T(' (scrambled start)', ' (gemengde start)') };
  const levels = {
    count: LV.length,
    worlds: [[T('First links', 'Eerste schakels'), 1], [T('Chain gang', 'Kettingbende'), 9], [T('Master of lines', 'Meester van de lijnen'), 19]],
    get(n) {
      const [start, ai] = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      return {
        options: { start, ai },
        goal: T(`Beat the ${AI_TXT[ai]} computer${START_TXT[start]}`, `Win van de ${AI_TXT[ai]} computer${START_TXT[start]}`),
        stars: (r) => { const m = (r.data && r.data.myMoves) || 99; return Math.max(1, (m <= 25 ? 3 : m <= 40 ? 2 : 1) - (r.hints ? 1 : 0)); },
        starsText: T('3 stars: win within 25 moves. 2 stars: within 40. One star less if you used Undo.', '3 sterren: win binnen 25 zetten. 2 sterren: binnen 40. Met Ongedaan één ster minder.'),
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
    const d = { vsAI: info.players.some((p) => p.ai), start: s.start, reason: r.reason, draw: r.winner === -1 };
    if (me == null || me < 0) return d;
    return Object.assign(d, { won: r.winner === me, took: s.cap[me], left: count(s.b, me), myMoves: Math.ceil((s.ply - me) / 2) });
  }

  /* ---------- art and icon ---------- */
  const K = '#231F2A';
  const disc = (x, y, rx, top, side) => `<path d="M${x - rx} ${y}v2.6a${rx} ${rx * 0.42} 0 0 0 ${rx * 2} 0V${y}" fill="${side}" stroke="${K}" stroke-width="1.8" stroke-linejoin="round"/>`
    + `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx * 0.42}" fill="${top}" stroke="${K}" stroke-width="1.8"/>`;
  const ART = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#EE8E33" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`
    + '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>'
    + '<ellipse cx="24" cy="41.5" rx="18" ry="2.6" fill="rgba(35,31,42,.24)"/>'
    + `<path d="M4.5 30L12 12h31.5L36 30z" fill="#A8743F" stroke="${K}" stroke-width="2" stroke-linejoin="round" transform="translate(0 3)"/>`
    + `<path d="M4.5 30L12 12h31.5L36 30z" fill="#EBC48E" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`
    + '<path d="M10.1 16.5h31.5M8.3 21h31.5M6.4 25.5h31.5M19.9 12L12.4 30M27.8 12L20.3 30M35.6 12L28.1 30" fill="none" stroke="#B98952" stroke-width="1"/>'
    + '<path d="M14 26.5L22 18.5L33 18.5" fill="none" stroke="#F2C641" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
    + disc(33, 18, 4.6, '#22324F', '#100D16') + disc(22.5, 18, 4.6, '#22324F', '#100D16') + disc(14, 26, 4.6, '#22324F', '#100D16')
    + disc(31, 27, 4.6, '#FBF6EA', '#CFC3A8')
    + '<path d="M11.8 25.2a3 1.2 0 0 1 2.6-1" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.2" stroke-linecap="round"/>';

  const game = App.registerBoardGame({
    id: 'lines-of-action',
    name: T('Lines of Action', 'Lines of Action'),
    cat: 'board',
    by: 'IAMichan',
    added: '2026-12-16',
    score: { unit: 'points', better: 'max' }, daily: true,
    desc: T('Move as far as there are pieces on the line and link all your pieces into one group.', 'Zet zo ver als er stukken op de lijn staan en verbind al je stukken tot één groep.'),
    tags: 'lines of action loa soucie connect verbinden groep abstract strategy strategie scrambled eggs',
    icon: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><circle cx="8" cy="16" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="16" cy="12" r="1.8"/><path d="M9.3 14.7l1.4-1.4M13.8 12h.4"/>',
    art: ART,
    help: T(
      '<p>Black and white each have 12 pieces; black moves first. Link <b>all</b> of your pieces into one group: pieces that touch, also diagonally, belong together.</p>'
      + '<ul><li>A piece moves in a straight line: along its row, its column or a diagonal.</li>'
      + '<li>It moves <b>exactly as many squares as there are pieces on that line</b>, counting both colours and itself, along the whole line in both directions.</li>'
      + '<li>It may jump over your own pieces, but <b>not over your opponent\'s</b>.</li>'
      + '<li>It may land on an opposing piece to <b>capture</b> it, never on your own.</li></ul>'
      + '<p>Tap a piece (pieces that can move have a ring), then one of the marked squares. Whoever links up all their pieces first wins; if one move links up both colours, the player who made it wins. Capturing makes your opponent smaller, which can also help them link up!</p>'
      + '<p>It is a draw when the same position appears three times, or after 100 moves without a capture. The <b>scrambled</b> start mixes both colours along every edge.</p>'
      + '<h3>Score</h3><p>Against the computer (and in the daily challenge and duels) you get 5 points for every piece in your biggest group. A win adds 100, plus 5 for every piece you still have and up to 60 for winning quickly; a draw adds 30.</p>',
      '<p>Zwart en wit hebben elk 12 stukken; zwart begint. Verbind <b>al</b> je stukken tot één groep: stukken die elkaar raken, ook schuin, horen bij elkaar.</p>'
        + '<ul><li>Een stuk zet in een rechte lijn: langs zijn rij, zijn kolom of een diagonaal.</li>'
        + '<li>Het zet <b>precies zoveel velden als er stukken op die lijn staan</b>: beide kleuren en zichzelf meegeteld, over de hele lijn in beide richtingen.</li>'
        + '<li>Het mag over je eigen stukken springen, maar <b>niet over die van de ander</b>.</li>'
        + '<li>Het mag op een stuk van de ander landen om het te <b>slaan</b>, nooit op een eigen stuk.</li></ul>'
        + '<p>Tik een stuk aan (stukken die kunnen zetten hebben een ring) en daarna een van de gemarkeerde velden. Wie als eerste al zijn stukken verbindt, wint; verbindt één zet beide kleuren, dan wint wie die zet deed. Slaan maakt de ander kleiner, en dat kan hem ook helpen verbinden!</p>'
        + '<p>Gelijkspel is het als dezelfde stand drie keer voorkomt, of na 100 zetten zonder slaan. Bij de <b>gemengde</b> start staan beide kleuren door elkaar langs elke rand.</p>'
        + '<h3>Score</h3><p>Tegen de computer (en in de dagelijkse uitdaging en duels) krijg je 5 punten voor elk stuk in je grootste groep. Winnen geeft er 100 bij, plus 5 voor elk stuk dat je nog hebt en tot 60 voor snel winnen; gelijkspel geeft er 30 bij.</p>'),
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Move over the board', 'Over het bord bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a piece, then a square', 'Tik op een stuk, dan op een veld'), do: T('Pick a piece, then a square', 'Kies een stuk, dan een veld') },
      { keys: 'Esc', touch: T('Tap the piece again', 'Tik nog eens op het stuk'), do: T('Drop the piece', 'Stuk loslaten') },
    ],
    players: { min: 2, max: 2 },
    options: [{ key: 'start', label: T('Start', 'Start'), choices: [['classic', T('Classic', 'Klassiek')], ['scrambled', T('Scrambled', 'Gemengd')]], def: 'classic' }],
    levels,
    tune: TUNE,
    achievements: [
      { id: 'quick', name: T('Quick link', 'Snelle schakel'), desc: T('Beat the computer within 20 moves.', 'Win binnen 20 zetten van de computer.'), icon: 'bolt', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.myMoves <= 20) },
      { id: 'gentle', name: T('No casualties', 'Geen slachtoffers'), desc: T('Beat the computer without capturing a single piece.', 'Win van de computer zonder één stuk te slaan.'), icon: 'medal', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.took === 0) },
      { id: 'scrambled', name: T('Scrambled', 'Door elkaar'), desc: T('Beat the normal or hard computer with the scrambled start.', 'Win met de gemengde start van de normale of moeilijke computer.'), icon: 'sparkle', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.start === 'scrambled' && String(e.options && e.options.ai) !== '0') },
      { id: 'master', name: T('Line master', 'Lijnenmeester'), desc: T('Beat the hard computer.', 'Win van de moeilijke computer.'), icon: 'trophy', test: (e) => !!(e.data && e.data.vsAI && e.data.won && String(e.options && e.options.ai) === '2') },
    ],
    rules,
    css: `
    .loa-wrap { width: min(100%, 460px); display: flex; flex-direction: column; gap: 8px; }
    .loa-frame { position: relative; padding: 7px; border-radius: 14px; border: 2px solid var(--ill-ink);
      background: repeating-linear-gradient(94deg, transparent 0 10px, rgba(60, 30, 5, .13) 10px 12px, transparent 12px 21px, rgba(255, 230, 190, .1) 21px 23px), var(--p-wood-d);
      box-shadow: 0 5px 0 #7E5530, 0 5px 0 2px var(--ill-ink), 0 12px 0 2px var(--ill-shadow); margin-bottom: 10px; }
    .loa-grid { display: grid; grid-template-columns: repeat(8, 1fr); aspect-ratio: 1; border: 2px solid var(--ill-ink); border-radius: 4px; overflow: hidden; }
    .loa-sq { position: relative; border: 0; padding: 0; margin: 0; min-width: 0; min-height: 0; aspect-ratio: 1; background: var(--p-cream); display: grid; place-items: center; outline: none; cursor: default; -webkit-tap-highlight-color: transparent; }
    .loa-sq.dk { background: var(--p-wood); }
    .loa-sq.can { cursor: pointer; }
    .loa-sq.last::before { content: ""; position: absolute; inset: 0; background: color-mix(in srgb, var(--p-yellow) 50%, transparent); }
    .loa-sq.from::before { content: ""; position: absolute; inset: 0; background: color-mix(in srgb, var(--p-yellow) 26%, transparent); }
    .loa-sq.sel::before { content: ""; position: absolute; inset: 0; background: color-mix(in srgb, var(--p-teal) 50%, transparent); }
    .loa-sq.path::before { content: ""; position: absolute; inset: 0; background: color-mix(in srgb, var(--p-teal) 16%, transparent); }
    .loa-sq.tg::after { content: ""; position: absolute; width: 32%; aspect-ratio: 1; border-radius: 50%; background: var(--p-teal); box-shadow: 0 0 0 2px var(--ill-ink); z-index: 3; pointer-events: none; }
    .loa-sq.tx::after { content: ""; position: absolute; inset: 8%; border-radius: 50%; border: 3px dashed var(--p-red); z-index: 3; pointer-events: none; }
    .loa-sq:focus-visible { box-shadow: inset 0 0 0 3px var(--p-blue); z-index: 4; }
    .loa-sq .n { position: absolute; right: 6%; top: 3%; font-size: 10px; font-weight: 800; color: var(--ill-ink); z-index: 4; pointer-events: none; }
    .loa-pc { position: relative; width: 76%; aspect-ratio: 1; border-radius: 50%; margin-top: -7%; z-index: 1; pointer-events: none;
      box-shadow: inset 0 0 0 2px var(--ill-ink), inset 0 0 0 5px rgba(255,255,255,.14), 0 3.5px 0 -1.5px var(--side), 0 3.5px 0 .5px var(--ill-ink); }
    .loa-pc.b { background: var(--p-navy); --side: #100D16; }
    .loa-pc.w { background: var(--p-paper); --side: #CFC3A8; }
    .loa-pc::after { content: ""; position: absolute; inset: 27%; border-radius: 50%; border: 2px solid rgba(35, 31, 42, .3); }
    .loa-pc.b::after { inset: 34%; border: 0; border-radius: 2px; background: rgba(255, 255, 255, .55); transform: rotate(45deg); }
    .loa-sq.mv .loa-pc { box-shadow: inset 0 0 0 2px var(--ill-ink), inset 0 0 0 5px rgba(255,255,255,.14), 0 3.5px 0 -1.5px var(--side), 0 3.5px 0 .5px var(--ill-ink), 0 0 0 3px var(--p-teal); }
    .loa-pc.land { animation: loa-land .28s var(--ease); }
    .loa-pc.win { box-shadow: inset 0 0 0 2px var(--ill-ink), 0 3.5px 0 -1.5px var(--side), 0 3.5px 0 .5px var(--ill-ink), 0 0 0 3px var(--p-yellow); }
    .loa-status { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; }
    .loa-status b { color: var(--ink); }
    .loa-status .warn { color: var(--accent); font-weight: 650; }
    .loa-groups { display: flex; justify-content: center; gap: 16px; font-size: 13px; color: var(--muted); }
    .loa-groups b { color: var(--ink); font-variant-numeric: tabular-nums; }
    .loa-mini { display: inline-block; width: 12px; height: 12px; border-radius: 50%; vertical-align: -1px; margin-right: 5px; box-shadow: inset 0 0 0 1.5px var(--ill-ink); }
    .loa-mini.b { background: var(--p-navy); } .loa-mini.w { background: var(--p-paper); }
    @keyframes loa-land { 0% { transform: translateY(-14%) scale(1.12); } 100% { transform: none; } }
    @media (prefers-reduced-motion: reduce) { .loa-pc.land { animation: none; } }
    `,
    view: {
      mount(el, api) {
        const ctx = api.ctx, { h } = ctx;
        final = null;
        const grid = h('div', { class: 'loa-grid board', role: 'group', 'aria-label': T('Lines of Action board', 'Lines of Action-bord') });
        const cells = [];
        for (let d = 0; d < NN; d++) cells.push(grid.appendChild(h('button', { class: 'loa-sq', type: 'button', onclick: () => tap(d) })));
        const status = h('div', { class: 'loa-status', 'aria-live': 'polite' });
        const grp = h('div', { class: 'loa-groups' });
        el.appendChild(h('div', { class: 'loa-wrap' }, grp, h('div', { class: 'loa-frame' }, grid), status));
        ctx.input.grid(grid, '.loa-sq', { cols: N, start: 59 });
        ctx.input.on('back', () => { if (sel < 0) return false; sel = -1; draw(); return true; });

        let S = api.state, I = null, flip = false, sel = -1, flash = '', took = false;
        const sqAt = (d) => (flip ? NN - 1 - d : d);

        function tap(d) {
          if (!I || !I.myTurn || I.over) return;
          const sq = sqAt(d), legal = api.legal(S), mine = S.turn === 0 ? 1 : -1;
          flash = '';
          if (sel >= 0) {
            const m = legal.find((x) => x[0] === sel && x[1] === sq);
            if (m) { sel = -1; api.move(m); return; }
          }
          if (S.b[sq] === mine) {
            if (sel === sq) sel = -1;
            else if (legal.some((x) => x[0] === sq)) { sel = sq; App.tone(520, 0.04, 'sine', 0.04); } else { sel = -1; flash = 'stuck'; ctx.sfx.bad(); }
            return draw();
          }
          if (sel >= 0) { flash = 'far'; ctx.sfx.bad(); }
          sel = -1; draw();
        }

        const NAME = { 1: T('black', 'zwart'), '-1': T('white', 'wit') };
        function draw(anim) {
          if (!I) return;
          const my = I.myTurn && !I.over, legal = my ? api.legal(S) : [];
          const movable = new Set(legal.map((m) => m[0]));
          const tg = new Set(sel >= 0 ? legal.filter((m) => m[0] === sel).map((m) => m[1]) : []);
          // the squares a selected piece passes over, and how far it goes along each line
          const path = new Set(), dist = {};
          for (const t of tg) {
            const dr = Math.sign(ROW(t) - ROW(sel)), dc = Math.sign(COL(t) - COL(sel)), k = Math.max(Math.abs(ROW(t) - ROW(sel)), Math.abs(COL(t) - COL(sel)));
            for (let j = 1; j < k; j++) path.add((ROW(sel) + dr * j) * N + COL(sel) + dc * j);
            dist[t] = k;
          }
          const last = Array.isArray(I.last) ? I.last : null;
          const res = I.result, winner = res && res.reason === 'joined' ? (res.winner === 0 ? 1 : -1) : 0;
          cells.forEach((cell, d) => {
            const sq = sqAt(d), v = S.b[sq];
            const cls = ['loa-sq'];
            if ((ROW(sq) + COL(sq)) % 2) cls.push('dk');
            if (last && last[1] === sq) cls.push('last'); else if (last && last[0] === sq) cls.push('from');
            if (sq === sel) cls.push('sel'); else if (path.has(sq)) cls.push('path');
            if (tg.has(sq)) cls.push(v ? 'tx' : 'tg');
            if (sel < 0 && movable.has(sq)) cls.push('mv');
            if (my && (movable.has(sq) || tg.has(sq))) cls.push('can');
            cell.className = cls.join(' ');
            const k = v + (v && v === winner ? 'w' : '') + (tg.has(sq) ? 't' + dist[sq] : '');
            const landed = anim && last && sq === last[1];
            if (cell._k !== k || landed) {
              const kids = [];
              if (v) kids.push(h('div', { class: 'loa-pc ' + (v > 0 ? 'b' : 'w') + (v === winner ? ' win' : landed ? ' land' : '') }));
              if (tg.has(sq)) kids.push(h('span', { class: 'n', 'aria-hidden': 'true' }, String(dist[sq])));
              cell.replaceChildren(...kids);
              cell._k = k;
            }
            cell.setAttribute('aria-label', sqName(sq) + (v ? ', ' + NAME[v] : '') + (sq === sel ? T(', selected', ', gekozen') : '') + (tg.has(sq) ? (v ? T(', can capture here', ', kan hier slaan') : T(', can move here', ', kan hierheen')) : ''));
          });

          const names = I.players.map((p) => p.name);
          grp.replaceChildren(...[0, 1].map((i) => { const g = rules.groups(S, i); return h('span', null, h('span', { class: 'loa-mini ' + (i ? 'w' : 'b'), 'aria-hidden': 'true' }), SIDE[i] + ': ', h('b', null, String(g)), g === 1 ? T(' group', ' groep') : T(' groups', ' groepen')); }));
          if (res) {
            status.replaceChildren(h('b', null, reasonOf(S, res)), res.winner >= 0 ? ' ' + SIDE[res.winner] + ' (' + names[res.winner] + T(') wins.', ') wint.') : '');
            return;
          }
          const parts = [h('b', null, SIDE[S.turn]), ' (' + names[S.turn] + T(') to move', ') aan zet')];
          const FLASH = {
            stuck: T('That piece can\'t move. Pick one with a ring.', 'Dat stuk kan niet zetten. Kies er een met een ring.'),
            far: T('It moves exactly as far as there are pieces on the line.', 'Het zet precies zo ver als er stukken op de lijn staan.'),
          };
          const left = tn(S, 'quiet') - S.q;
          if (my && flash) parts.push(' · ', h('span', { class: 'warn' }, FLASH[flash]));
          else if (left <= 10) parts.push(' · ', h('span', { class: 'warn' }, T(`draw after ${left} more moves without a capture`, `gelijkspel na nog ${left} zetten zonder slaan`)));
          else if (last) parts.push(' · ' + sqName(last[0]) + (took ? '×' : '-') + sqName(last[1]));
          status.replaceChildren(...parts);
        }

        return {
          render(s, info) {
            const changed = s !== S;
            if (changed) { sel = -1; flash = ''; }
            const anim = changed && Array.isArray(info.last) && S.ply + 1 === s.ply;
            if (changed) took = anim && s.cap[0] + s.cap[1] > S.cap[0] + S.cap[1];
            if (changed && took) ctx.timeout(() => App.tone(196, 0.12, 'triangle', 0.06), 120);
            S = s; I = info;
            if (info.over) final = { s, info };
            const nf = mySeat(info) === 1;
            if (nf !== flip) { flip = nf; cells.forEach((c) => { c._k = null; }); }
            if (!info.myTurn) sel = -1;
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
