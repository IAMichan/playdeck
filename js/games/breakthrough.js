/* Breakthrough (Dan Troyer, 2000) via App.registerBoardGame, on 8×8 (or 7×7, 6×6).
   Each player starts with two full rows of pawns. A pawn moves one square straight or diagonally forwards to an empty
   square, and captures only diagonally forwards. Whoever first reaches the far row wins; so does whoever captures every
   opposing pawn. A player without a move loses (it hardly ever happens). Pawns only move forwards, so no draws exist.
   Light (player 0) starts at the bottom and moves first. Squares: i = row * n + col, row 0 at the top.
   A move is [from, to]. State (JSON): n, b (0 empty, 1 light, -1 dark), turn, ply, cap (pawns captured by each side), tn. */
(function () {
  'use strict';
  const T = App.T;

  /* Sandbox values (tune, docs/game-contract.md). The rules are pure, so setup copies them into the state (s.tn); a state
     without them (At your pace replays, the tests' positions) plays with the defaults. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'rows', name: T('Rows of pawns', 'Rijen pionnen'), desc: T('How many rows of pawns each player starts with.', 'Met hoeveel rijen pionnen iedereen begint.'), min: 1, max: 3, step: 1, def: 2, restart: true },
    { key: 'err', name: T('Computer mistakes', 'Fouten van de computer'), desc: T('How often the computer plays a careless move. Above 100% even the hard computer slips up.', 'Hoe vaak de computer een slordige zet doet. Boven 100% vergist zelfs de moeilijke computer zich.'), min: 0, max: 3, step: 0.1, def: 1, restart: true, fmt: pct(1) },
    { key: 'think', name: T('Thinking time', 'Bedenktijd'), desc: T('How long the computer may think about a move.', 'Hoe lang de computer over een zet mag nadenken.'), min: 0.1, max: 1.3, step: 0.05, def: 1, restart: true, fmt: pct(1) },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));

  const count = (b, side) => { let k = 0; const sg = side === 0 ? 1 : -1; for (const v of b) if (v === sg) k++; return k; };

  /* ---------- move generation ----------
     gen(b, n, side, capsOnly) → moves as (from << 8) | to. Light (1) moves up (row - 1), dark (-1) down. */
  function gen(b, n, side, capsOnly) {
    const out = [], sg = side === 0 ? 1 : -1, dr = side === 0 ? -1 : 1, N = n * n;
    for (let sq = 0; sq < N; sq++) {
      if (b[sq] !== sg) continue;
      const r = (sq / n) | 0, c = sq % n, r2 = r + dr;
      if (r2 < 0 || r2 >= n) continue;
      const base = r2 * n;
      if (c > 0) { const t = base + c - 1, v = b[t]; if (v === -sg || (!capsOnly && v === 0)) out.push((sq << 8) | t); }
      if (c < n - 1) { const t = base + c + 1, v = b[t]; if (v === -sg || (!capsOnly && v === 0)) out.push((sq << 8) | t); }
      if (!capsOnly && b[base + c] === 0) out.push((sq << 8) | (base + c));
    }
    return out;
  }
  /** Can the pawn on sq (of side) move at all? */
  function canMove(b, n, sq, side) {
    const sg = side === 0 ? 1 : -1, r = (sq / n) | 0, c = sq % n, r2 = r + (side === 0 ? -1 : 1);
    if (r2 < 0 || r2 >= n) return false;
    const base = r2 * n;
    return b[base + c] === 0 || (c > 0 && b[base + c - 1] !== sg) || (c < n - 1 && b[base + c + 1] !== sg);
  }
  /** The pawns of side one step from the far row that can step onto it. */
  function runners(b, n, side) {
    const out = [], row = side === 0 ? 1 : n - 2, sg = side === 0 ? 1 : -1;
    for (let c = 0; c < n; c++) { const sq = row * n + c; if (b[sq] === sg && canMove(b, n, sq, side)) out.push(sq); }
    return out;
  }

  /* ---------- evaluation, from the point of view of side ---------- */
  function evalBoard(b, n, side) {
    let s = 0;
    const N = n * n, last = n - 1;
    for (let sq = 0; sq < N; sq++) {
      const v = b[sq];
      if (!v) continue;
      const r = (sq / n) | 0, c = sq % n;
      const adv = v > 0 ? last - r : r; // rows travelled
      let x = 100 + adv * adv * 2.2 + (adv === 0 ? 10 : 0); // the home row guards the goal
      if (adv === 0 && (c === 1 || c === n - 2 || c === (n >> 1) || c === ((n - 1) >> 1))) x += 6;
      // protected from behind, attacked from in front
      const back = r + (v > 0 ? 1 : -1), front = r - (v > 0 ? 1 : -1);
      let prot = 0, att = 0;
      if (back >= 0 && back < n) { if (c > 0 && b[back * n + c - 1] === v) prot++; if (c < last && b[back * n + c + 1] === v) prot++; }
      if (front >= 0 && front < n) { if (c > 0 && b[front * n + c - 1] === -v) att++; if (c < last && b[front * n + c + 1] === -v) att++; }
      if (prot) x += 5;
      if (att) x -= prot ? 6 : 22;
      // far up the board and nobody in front to stop it
      if (adv >= n - 3) {
        let free = true;
        for (let k = 1; k <= last - adv && free; k++) {
          const rr = r - (v > 0 ? k : -k);
          for (let cc = Math.max(0, c - k); cc <= Math.min(last, c + k); cc++) if (b[rr * n + cc] === -v) { free = false; break; }
        }
        if (free) x += 40 + adv * 6;
      }
      s += v > 0 ? x : -x;
    }
    return side === 0 ? s : -s;
  }

  /* ---------- AI: negamax with alpha-beta, iterative deepening and a capture search at the horizon ---------- */
  const WIN = 1e6;
  function think(s, maxD, budget, rng, noise) {
    const n = s.n, b = Int8Array.from(s.b), t0 = performance.now(), last = n - 1;
    const cnt = [count(s.b, 0), count(s.b, 1)];
    let nodes = 0, stop = false;
    const make = (m) => { const f = m >> 8, t = m & 255, x = b[t]; b[t] = b[f]; b[f] = 0; if (x) cnt[x > 0 ? 0 : 1]--; return x; };
    const unmake = (m, x) => { const f = m >> 8, t = m & 255; b[f] = b[t]; b[t] = x; if (x) cnt[x > 0 ? 0 : 1]++; };
    const goal = (m, side) => ((m & 255) / n | 0) === (side === 0 ? 0 : last);
    function order(ms, side) {
      if (ms.length < 2) return ms;
      return ms.map((m) => {
        const t = m & 255, r = (t / n) | 0;
        return [m, (b[t] ? 1000 : 0) + (side === 0 ? last - r : r) * 3];
      }).sort((x, y) => y[1] - x[1]).map((x) => x[0]);
    }
    /** Win in one (a runner), forced lines (one opposing runner: take it) and a capture search at depth 0. */
    function negamax(side, depth, alpha, beta, ply, qd) {
      if ((++nodes & 1023) === 0 && performance.now() - t0 > budget) stop = true;
      if (stop) return 0;
      if (!cnt[side]) return -WIN + ply;
      if (runners(b, n, side).length) return WIN - ply - 1;
      const theirs = runners(b, n, 1 - side);
      let ms;
      if (theirs.length > 1) return -WIN + ply + 2;
      if (theirs.length === 1) {
        // the only way out is to take that pawn
        ms = gen(b, n, side, true).filter((m) => (m & 255) === theirs[0]);
        if (!ms.length) return -WIN + ply + 2;
      } else if (depth <= 0) {
        const stand = evalBoard(b, n, side);
        if (stand >= beta || qd >= 6) return stand;
        if (stand > alpha) alpha = stand;
        ms = gen(b, n, side, true);
        if (!ms.length) return stand;
        let best = stand;
        for (const m of order(ms, side)) {
          const x = make(m);
          const v = -negamax(1 - side, 0, -beta, -alpha, ply + 1, qd + 1);
          unmake(m, x);
          if (stop) return 0;
          if (v > best) best = v;
          if (v > alpha) alpha = v;
          if (alpha >= beta) break;
        }
        return best;
      } else ms = gen(b, n, side, false);
      if (!ms.length) return -WIN + ply;
      let best = -Infinity;
      for (const m of order(ms, side)) {
        const x = make(m);
        const v = goal(m, side) ? WIN - ply - 1 : -negamax(1 - side, depth - 1, -beta, -alpha, ply + 1, qd);
        unmake(m, x);
        if (stop) return 0;
        if (v > best) best = v;
        if (v > alpha) alpha = v;
        if (alpha >= beta) break;
      }
      return best;
    }
    const side = s.turn, root = gen(b, n, side, false);
    const win = root.find((m) => goal(m, side) || (b[m & 255] && cnt[1 - side] === 1));
    if (win != null) return win;
    if (root.length === 1) return root[0];
    let list = rng.shuffle(root.slice()), best = list[0];
    for (let d = 1; d <= maxD; d++) {
      let alpha = -Infinity, bm = null;
      const sc = new Map();
      for (const m of list) {
        const x = make(m);
        let v = -negamax(1 - side, d - 1, -Infinity, -alpha, 1, 0);
        unmake(m, x);
        if (stop) break;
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
  const legalOf = (s) => { let g = cache.get(s); if (!g) { g = gen(s.b, s.n, s.turn, false).map((m) => [m >> 8, m & 255]); cache.set(s, g); } return g; };
  const toMove = (m) => [m >> 8, m & 255];

  const rules = {
    setup(rng, o) {
      const n = [6, 7, 8].includes(+(o && o.size)) ? +o.size : 8, tune = tuneOf(o), R = Math.max(1, Math.min(3, Math.round(tune.rows)));
      const b = Array(n * n).fill(0);
      for (let sq = 0; sq < n * n; sq++) { const r = Math.floor(sq / n); if (r < R) b[sq] = -1; else if (r >= n - R) b[sq] = 1; }
      return { n, b, turn: 0, ply: 0, cap: [0, 0], tn: tune };
    },
    moves: (s) => (rules.result(s) ? [] : legalOf(s)),
    apply(s, m) {
      const b = s.b.slice(), cap = s.cap.slice();
      if (b[m[1]]) cap[s.turn]++;
      b[m[1]] = b[m[0]]; b[m[0]] = 0;
      const out = { n: s.n, b, turn: 1 - s.turn, ply: s.ply + 1, cap };
      if (s.tn) out.tn = s.tn;
      return out;
    },
    result(s) {
      const n = s.n;
      for (let c = 0; c < n; c++) { if (s.b[c] === 1) return { winner: 0, reason: 'through' }; if (s.b[(n - 1) * n + c] === -1) return { winner: 1, reason: 'through' }; }
      if (!count(s.b, 0)) return { winner: 1, reason: 'taken' };
      if (!count(s.b, 1)) return { winner: 0, reason: 'taken' };
      if (!legalOf(s).length) return { winner: 1 - s.turn, reason: 'blocked' };
      return null;
    },
    score: (s, i) => count(s.b, i),
    /* Score against the computer (records, daily challenge, duels): 10 per pawn you took; a win adds 100, 5 for every
       pawn you still have and up to 60 for winning quickly (one less per move of yours). */
    points(s, i) {
      const r = rules.result(s), base = 10 * s.cap[i];
      if (!r || r.winner !== i) return base;
      return base + 100 + 5 * count(s.b, i) + Math.max(0, 60 - Math.ceil(s.ply / 2));
    },
    evaluate: (s, p) => evalBoard(s.b, s.n, p),
    ai(s, level, rng) {
      const ms = gen(s.b, s.n, s.turn, false);
      if (!ms.length) return null;
      if (ms.length === 1) return toMove(ms[0]);
      // Sandbox: err scales the chance of a careless move and the noise, think the time budget (both 1 in the real game)
      const e = tn(s, 'err'), th = tn(s, 'think'), big = s.n === 8;
      if (e > 1 && rng.chance((e - 1) / 4)) return toMove(rng.pick(ms));
      if (level === 0) {
        if (rng.chance(Math.min(1, 0.3 * e))) return toMove(rng.pick(ms));
        return toMove(think(s, 2, 150 * th, rng, 50 * e));
      }
      if (level === 1) return toMove(think(s, big ? 4 : 5, 320 * th, rng, 10 * e));
      return toMove(think(s, 16, (big ? 900 : 700) * th, rng, 0));
    },
  };

  /* ---------- texts ---------- */
  const SIDE = [T('Light', 'Wit'), T('Dark', 'Zwart')];
  const REASON = {
    through: T('Broke through to the far row.', 'Doorgebroken tot de overkant.'),
    taken: T('All pawns captured.', 'Alle pionnen geslagen.'),
    blocked: T('No moves left.', 'Geen zetten meer.'),
  };
  const sqName = (n, sq) => 'abcdefgh'[sq % n] + (n - Math.floor(sq / n));

  /* ---------- levels: from the little board against an easy computer to the hard one on 8×8 ---------- */
  const LV = [];
  const add = (k, size, ai) => { for (let i = 0; i < k; i++) LV.push([size, ai]); };
  add(4, 6, '0'); add(3, 7, '0'); add(3, 8, '0'); add(4, 6, '1'); add(3, 7, '1'); add(5, 8, '1'); add(3, 6, '2'); add(2, 7, '2'); add(3, 8, '2');
  const AI_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('hard', 'moeilijke') };
  const levels = {
    count: LV.length,
    worlds: [[T('First steps', 'Eerste stappen'), 1], [T('Front line', 'Frontlinie'), 11], [T('Breakthrough', 'Doorbraak'), 23]],
    get(n) {
      const [size, ai] = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      return {
        options: { size, ai },
        goal: T(`Beat the ${AI_TXT[ai]} computer (${size}×${size})`, `Win van de ${AI_TXT[ai]} computer (${size}×${size})`),
        stars: (r) => { const lost = (r.data && r.data.lost) || 0; return Math.max(1, (lost <= 3 ? 3 : lost <= 6 ? 2 : 1) - (r.hints ? 1 : 0)); },
        starsText: T('3 stars: lose at most three pawns. 2 stars: at most six. One star less if you used Undo.', '3 sterren: verlies hooguit drie pionnen. 2 sterren: hooguit zes. Met Ongedaan één ster minder.'),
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
    const d = { vsAI: info.players.some((p) => p.ai), size: s.n, reason: r.reason };
    if (me == null || me < 0) return d;
    return Object.assign(d, { won: r.winner === me, lost: s.cap[1 - me], took: s.cap[me], myMoves: Math.ceil((s.ply - me) / 2) });
  }

  /* ---------- art and icon ---------- */
  const K = '#231F2A';
  const disc = (x, y, rx, top, side) => `<path d="M${x - rx} ${y}v3.2a${rx} ${rx * 0.42} 0 0 0 ${rx * 2} 0V${y}" fill="${side}" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`
    + `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx * 0.42}" fill="${top}" stroke="${K}" stroke-width="2"/>`;
  const ART = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#EE8E33" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`
    + '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>'
    + '<ellipse cx="24" cy="41" rx="17" ry="2.6" fill="rgba(35,31,42,.24)"/>'
    + `<g transform="translate(5 31) skewX(-20)"><rect x="0" y="0" width="36" height="9" rx="1.5" fill="#EBC48E" stroke="${K}" stroke-width="2"/>`
    + '<path d="M6 0h6v4.5H6zM18 0h6v4.5h-6zM30 0h4.5A1.5 1.5 0 0 1 36 1.5v3h-6zM0 4.5h6V9H1.5A1.5 1.5 0 0 1 0 7.5zM12 4.5h6V9h-6zM24 4.5h6V9h-6z" fill="#A8743F"/></g>'
    + disc(13, 27, 7, '#22324F', '#100D16') + disc(35, 27, 7, '#22324F', '#100D16')
    + disc(24, 30, 8.5, '#FBF6EA', '#CFC3A8')
    + `<path d="M24 5l8.5 9H28v9h-8v-9h-4.5z" fill="#F2C641" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`
    + '<path d="M22 21v-7" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="1.5" stroke-linecap="round"/>';
  const CHEV = '<path d="M5.5 15l6.5-6.5 6.5 6.5"/>';

  const game = App.registerBoardGame({
    id: 'breakthrough',
    name: T('Breakthrough', 'Doorbraak'),
    cat: 'board',
    by: 'IAMichan',
    added: '2026-12-16',
    score: { unit: 'points', better: 'max' }, daily: true,
    desc: T('March your pawns forwards and be the first to break through to the far row.', 'Trek je pionnen naar voren en breek als eerste door tot de overkant.'),
    tags: 'breakthrough doorbraak pawns pionnen race abstract strategy strategie troyer',
    icon: '<path d="M4 20h16"/><path d="M12 17V5M7.5 9.5L12 5l4.5 4.5"/><path d="M4 4h3M17 4h3"/>',
    art: ART,
    help: T(
      '<p>Each player starts with two rows of pawns; light moves first. Be the first to get a pawn to the far row.</p>'
      + '<ul><li>A pawn moves <b>one square forwards</b>: straight ahead or diagonally, to an empty square.</li>'
      + '<li>It <b>captures diagonally</b> forwards only: move onto the opposing pawn and it is gone. Straight ahead it can\'t capture, so a pawn right in front blocks you.</li>'
      + '<li>Capturing is never compulsory.</li></ul>'
      + '<p>You win when one of your pawns reaches the far row, or when your opponent has no pawns left. Tap a pawn (pawns that can move have a ring), then where it should go.</p>'
      + '<p>Tip: keep a few pawns on your home row as long as you can, and attack where you have more pawns than your opponent.</p>'
      + '<h3>Score</h3><p>Against the computer (and in the daily challenge and duels) you get 10 points for every pawn you take. A win adds 100, plus 5 for every pawn you still have and up to 60 for winning quickly.</p>',
      '<p>Iedereen begint met twee rijen pionnen; wit begint. Breng als eerste een pion naar de overkant.</p>'
        + '<ul><li>Een pion zet <b>één veld vooruit</b>: recht vooruit of schuin, naar een leeg veld.</li>'
        + '<li>Hij <b>slaat alleen schuin</b> vooruit: zet op de pion van de ander en die is weg. Recht vooruit slaat hij niet, dus een pion vlak voor je houdt je tegen.</li>'
        + '<li>Slaan is nooit verplicht.</li></ul>'
        + '<p>Je wint als een van je pionnen de overkant haalt, of als de ander geen pionnen meer heeft. Tik een pion aan (pionnen die kunnen zetten hebben een ring) en daarna waar hij heen moet.</p>'
        + '<p>Tip: houd zo lang mogelijk een paar pionnen op je achterste rij, en val aan waar je meer pionnen hebt dan de ander.</p>'
        + '<h3>Score</h3><p>Tegen de computer (en in de dagelijkse uitdaging en duels) krijg je 10 punten voor elke pion die je slaat. Winnen geeft er 100 bij, plus 5 voor elke pion die je nog hebt en tot 60 voor snel winnen.</p>'),
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Move over the board', 'Over het bord bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a pawn, then a square', 'Tik op een pion, dan op een veld'), do: T('Pick a pawn, then a square', 'Kies een pion, dan een veld') },
      { keys: 'Esc', touch: T('Tap the pawn again', 'Tik nog eens op de pion'), do: T('Drop the pawn', 'Pion loslaten') },
    ],
    players: { min: 2, max: 2 },
    options: [{ key: 'size', label: T('Board', 'Bord'), choices: [[8, '8×8'], [7, '7×7'], [6, '6×6']], def: 8 }],
    levels,
    tune: TUNE,
    achievements: [
      { id: 'clean', name: T('Untouched', 'Ongeschonden'), desc: T('Beat the computer without losing a single pawn.', 'Win van de computer zonder één pion te verliezen.'), icon: 'medal', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.lost === 0) },
      { id: 'blitz', name: T('Lightning raid', 'Bliksemaanval'), desc: T('Break through within 15 moves.', 'Breek door binnen 15 zetten.'), icon: 'bolt', test: (e) => !!(e.data && e.data.won && e.data.reason === 'through' && e.data.myMoves <= 15) },
      { id: 'wipe', name: T('Clean sweep', 'Schoon schip'), desc: T('Win by capturing every opposing pawn.', 'Win door alle pionnen van de ander te slaan.'), icon: 'flame', test: (e) => !!(e.data && e.data.won && e.data.reason === 'taken') },
      { id: 'master', name: T('Spearhead', 'Speerpunt'), desc: T('Beat the hard computer on 8×8.', 'Win op 8×8 van de moeilijke computer.'), icon: 'trophy', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.size === 8 && String(e.options && e.options.ai) === '2') },
    ],
    rules,
    css: `
    .bt-wrap { width: min(100%, 460px); display: flex; flex-direction: column; gap: 8px; }
    .bt-frame { position: relative; padding: 7px; border-radius: 14px; border: 2px solid var(--ill-ink);
      background: repeating-linear-gradient(94deg, transparent 0 10px, rgba(60, 30, 5, .13) 10px 12px, transparent 12px 21px, rgba(255, 230, 190, .1) 21px 23px), var(--p-wood-d);
      box-shadow: 0 5px 0 #7E5530, 0 5px 0 2px var(--ill-ink), 0 12px 0 2px var(--ill-shadow); margin-bottom: 10px; }
    .bt-grid { display: grid; aspect-ratio: 1; border: 2px solid var(--ill-ink); border-radius: 4px; overflow: hidden; }
    .bt-sq { position: relative; border: 0; padding: 0; margin: 0; min-width: 0; min-height: 0; aspect-ratio: 1; background: var(--p-cream); display: grid; place-items: center; outline: none; cursor: default; -webkit-tap-highlight-color: transparent; }
    .bt-sq.dk { background: var(--p-wood); }
    .bt-sq.goal0 { box-shadow: inset 0 3px 0 rgba(251, 246, 234, .55); }
    .bt-sq.goal1 { box-shadow: inset 0 -3px 0 rgba(34, 50, 79, .45); }
    .bt-sq.can { cursor: pointer; }
    .bt-sq.last::before { content: ""; position: absolute; inset: 0; background: color-mix(in srgb, var(--p-yellow) 50%, transparent); }
    .bt-sq.from::before { content: ""; position: absolute; inset: 0; background: color-mix(in srgb, var(--p-yellow) 28%, transparent); }
    .bt-sq.sel::before { content: ""; position: absolute; inset: 0; background: color-mix(in srgb, var(--p-teal) 50%, transparent); }
    .bt-sq.tg::after { content: ""; position: absolute; width: 32%; aspect-ratio: 1; border-radius: 50%; background: var(--p-teal); box-shadow: 0 0 0 2px var(--ill-ink); z-index: 3; pointer-events: none; }
    .bt-sq.tx::after { content: ""; position: absolute; inset: 8%; border-radius: 50%; border: 3px dashed var(--p-red); z-index: 3; pointer-events: none; }
    .bt-sq:focus-visible { box-shadow: inset 0 0 0 3px var(--p-blue); z-index: 4; }
    .bt-pc { position: relative; width: 76%; aspect-ratio: 1; border-radius: 50%; margin-top: -7%; z-index: 1; pointer-events: none; display: grid; place-items: center;
      box-shadow: inset 0 0 0 2px var(--ill-ink), inset 0 0 0 5px rgba(255,255,255,.14), 0 3.5px 0 -1.5px var(--side), 0 3.5px 0 .5px var(--ill-ink); }
    .bt-pc.l { background: var(--p-paper); --side: #CFC3A8; }
    .bt-pc.d { background: var(--p-navy); --side: #100D16; }
    .bt-pc svg { width: 64%; height: 64%; fill: none; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
    .bt-pc.l svg { stroke: #8A7A5C; }
    .bt-pc.d svg { stroke: rgba(255, 255, 255, .7); }
    .bt-pc.down svg { transform: rotate(180deg); }
    .bt-sq.mv .bt-pc { box-shadow: inset 0 0 0 2px var(--ill-ink), inset 0 0 0 5px rgba(255,255,255,.14), 0 3.5px 0 -1.5px var(--side), 0 3.5px 0 .5px var(--ill-ink), 0 0 0 3px var(--p-teal); }
    .bt-pc.land { animation: bt-land .28s var(--ease); }
    .bt-pc.win { animation: bt-win .9s ease-in-out infinite alternate; }
    .bt-status { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; }
    .bt-status b { color: var(--ink); }
    .bt-status .warn { color: var(--accent); font-weight: 650; }
    @keyframes bt-land { 0% { transform: translateY(-14%) scale(1.12); } 100% { transform: none; } }
    @keyframes bt-win { from { transform: translateY(0); } to { transform: translateY(-12%); } }
    @media (prefers-reduced-motion: reduce) { .bt-pc.land, .bt-pc.win { animation: none; } }
    `,
    view: {
      mount(el, api) {
        const ctx = api.ctx, { h } = ctx;
        final = null;
        const n = api.state.n, NN = n * n;
        const grid = h('div', { class: 'bt-grid board', role: 'group', 'aria-label': T('Breakthrough board', 'Doorbraakbord'), style: { gridTemplateColumns: 'repeat(' + n + ', 1fr)' } });
        const cells = [];
        for (let d = 0; d < NN; d++) cells.push(grid.appendChild(h('button', { class: 'bt-sq', type: 'button', onclick: () => tap(d) })));
        const status = h('div', { class: 'bt-status', 'aria-live': 'polite' });
        el.appendChild(h('div', { class: 'bt-wrap' }, h('div', { class: 'bt-frame' }, grid), status));
        ctx.input.grid(grid, '.bt-sq', { cols: n, start: NN - Math.ceil(n / 2) - n });
        ctx.input.on('back', () => { if (sel < 0) return false; sel = -1; draw(); return true; });

        let S = api.state, I = null, flip = false, sel = -1, flash = '';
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
          // a square only one pawn can reach: move it straight away
          const to = legal.filter((x) => x[1] === sq);
          if (sel < 0 && to.length === 1) { api.move(to[0]); return; }
          if (sel >= 0 || to.length) { flash = sel >= 0 ? 'far' : 'pick'; ctx.sfx.bad(); }
          sel = -1; draw();
        }

        const chev = () => { const s = ctx.svg(CHEV, '', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); return s; };
        const piece = (v, cls) => h('div', { class: 'bt-pc ' + (v > 0 ? 'l' : 'd') + ((v > 0) === flip ? ' down' : '') + (cls ? ' ' + cls : '') }, chev());
        const NAME = { 1: T('light pawn', 'witte pion'), '-1': T('dark pawn', 'zwarte pion') };

        function draw(anim) {
          if (!I) return;
          const my = I.myTurn && !I.over, legal = my ? api.legal(S) : [];
          const movable = new Set(legal.map((m) => m[0]));
          const tg = new Set(sel >= 0 ? legal.filter((m) => m[0] === sel).map((m) => m[1]) : []);
          const last = Array.isArray(I.last) ? I.last : null;
          const res = I.result, winSq = res && res.reason === 'through' && last ? last[1] : -1;
          cells.forEach((cell, d) => {
            const sq = sqAt(d), v = S.b[sq], r = Math.floor(sq / n), c = sq % n;
            const cls = ['bt-sq'];
            if ((r + c) % 2) cls.push('dk');
            if (r === 0) cls.push('goal0'); else if (r === n - 1) cls.push('goal1');
            if (last && last[1] === sq) cls.push('last'); else if (last && last[0] === sq) cls.push('from');
            if (sq === sel) cls.push('sel');
            if (tg.has(sq)) cls.push(v ? 'tx' : 'tg');
            if (sel < 0 && movable.has(sq)) cls.push('mv');
            if (my && (movable.has(sq) || tg.has(sq))) cls.push('can');
            cell.className = cls.join(' ');
            const k = v + (flip ? 'f' : '') + (sq === winSq ? 'w' : '');
            const landed = anim && last && sq === last[1];
            if (cell._k !== k || landed) {
              cell.replaceChildren(...(v ? [piece(v, sq === winSq ? 'win' : landed ? 'land' : '')] : []));
              cell._k = k;
            }
            cell.setAttribute('aria-label', sqName(n, sq) + (v ? ', ' + NAME[v] : '') + (sq === sel ? T(', selected', ', gekozen') : '') + (tg.has(sq) ? (v ? T(', can capture here', ', kan hier slaan') : T(', can move here', ', kan hierheen')) : ''));
          });

          const names = I.players.map((p) => p.name);
          if (res) {
            status.replaceChildren(h('b', null, REASON[res.reason] || ''), res.winner >= 0 ? ' ' + SIDE[res.winner] + ' (' + names[res.winner] + T(') wins.', ') wint.') : '');
            return;
          }
          const parts = [h('b', null, SIDE[S.turn]), ' (' + names[S.turn] + T(') to move', ') aan zet')];
          const FLASH = {
            stuck: T('That pawn is stuck. Pick one with a ring.', 'Die pion zit vast. Kies er een met een ring.'),
            far: T('It can only go one square forwards.', 'Hij kan maar één veld vooruit.'),
            pick: T('Several pawns can go there: tap one first.', 'Daar kunnen meer pionnen heen: tik er eerst een aan.'),
          };
          if (my && flash) parts.push(' · ', h('span', { class: 'warn' }, FLASH[flash]));
          else if (runners(S.b, n, 1 - S.turn).length && !I.over) parts.push(' · ', h('span', { class: 'warn' }, T('a pawn is about to break through!', 'een pion breekt bijna door!')));
          else if (last) parts.push(' · ' + sqName(n, last[0]) + (took ? '×' : '-') + sqName(n, last[1]));
          status.replaceChildren(...parts);
        }
        let took = false;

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
      const r = final && final.info.result, why = r && REASON[r.reason];
      const text = why ? why + (o && o.text ? ' ' + o.text : '') : o && o.text;
      return ctx.finish(Object.assign({}, o, { text, data: Object.assign({}, o && o.data, collect()) }));
    };
    return mount0.call(this, root, c);
  };
})();
