/* Slide Out: a 6×6 sliding-block puzzle. Wooden crates lie in a tray, each one either across or lengthwise; a crate only
   slides along its own length. Slide them out of the way until the red crate can leave the tray through the gap in the
   right-hand wall. Every puzzle is generated: a random tray is explored completely by a breadth-first search, and the
   position the farthest from a solution within the wanted band becomes the start. So every puzzle can be solved and its
   fewest possible moves (a move: one crate slid any distance) is known; that is the par for the stars. See
   docs/game-contract.md for the contract and all ctx functions. */
(function (App) {
  'use strict';
  const T = App.T;
  const S = 6, EXIT = 2; // the tray is S×S; the red crate lies across row EXIT and leaves on the right

  /* ---------- the solver ----------
     A puzzle is a list of crates B[i] = { h: across?, fix: its row (across) or column (lengthwise), len } with crate 0 the
     red one, and a position P[i] = its column (across) or row (lengthwise). A state is P as a string of char codes. */
  function occOf(B, P) {
    const o = new Uint8Array(S * S);
    for (let i = 0; i < B.length; i++) {
      const b = B[i];
      for (let k = 0; k < b.len; k++) o[b.h ? b.fix * S + P[i] + k : (P[i] + k) * S + b.fix] = i + 1;
    }
    return o;
  }
  /** How far crate i can slide: [lowest, highest] position with the others where they are. */
  function span(B, P, i, o) {
    const b = B[i];
    let lo = P[i], hi = P[i];
    const at = (p) => (b.h ? b.fix * S + p : p * S + b.fix);
    while (lo > 0 && !o[at(lo - 1)]) lo--;
    while (hi + b.len < S && !o[at(hi + b.len)]) hi++;
    return [lo, hi];
  }
  /* A state is a number: P in base 5 (no crate position is above 4), crate 0 the lowest digit. */
  const enc = (P) => { let k = 0; for (let i = P.length - 1; i >= 0; i--) k = k * 5 + P[i]; return k; };
  const dec = (k, n) => { const P = new Array(n); for (let i = 0; i < n; i++) { P[i] = k % 5; k = (k - P[i]) / 5; } return P; };
  const solvedKey = (k) => k % 5 === S - 2;
  /** Every state reachable from P (moves are reversible, so it is one connected component), as a graph: states,
      and for state k its neighbours adj[off[k] .. off[k + 1]). null when there are more than cap states. */
  function explore(B, P0, cap) {
    const n = B.length, pw = [];
    for (let i = 0, x = 1; i < n; i++, x *= 5) pw.push(x);
    const states = [enc(P0)], idx = new Map([[states[0], 0]]), adj = [], off = [];
    for (let k = 0; k < states.length; k++) {
      const key0 = states[k], P = dec(key0, n), o = occOf(B, P);
      off.push(adj.length);
      for (let i = 0; i < n; i++) {
        const [lo, hi] = span(B, P, i, o), p0 = P[i];
        for (let p = lo; p <= hi; p++) {
          if (p === p0) continue;
          const key = key0 + (p - p0) * pw[i];
          let id = idx.get(key);
          if (id === undefined) {
            if (states.length >= cap) return null;
            id = states.length; states.push(key); idx.set(key, id);
          }
          adj.push(id);
        }
      }
    }
    off.push(adj.length);
    return { states, adj, off, n };
  }
  /** Fewest moves from every state of the graph to a solved one. */
  function distances(g) {
    const m = g.states.length, d = new Int16Array(m).fill(-1), q = [];
    for (let k = 0; k < m; k++) if (solvedKey(g.states[k])) { d[k] = 0; q.push(k); }
    for (let h = 0; h < q.length; h++) {
      const k = q[h];
      for (let e = g.off[k]; e < g.off[k + 1]; e++) { const j = g.adj[e]; if (d[j] < 0) { d[j] = d[k] + 1; q.push(j); } }
    }
    return d;
  }
  /** Adds one random crate where it fits (across crates never in the red crate's row); false when it found no room. */
  function addCrate(rng, B, P) {
    const o = occOf(B, P);
    for (let tries = 0; tries < 60; tries++) {
      const len = rng.next() < 0.7 ? 2 : 3, h = rng.next() < 0.5 ? 1 : 0, fix = rng.int(S), p = rng.int(S - len + 1);
      if (h && fix === EXIT) continue;
      let free = true;
      for (let k = 0; k < len && free; k++) if (o[h ? fix * S + p + k : (p + k) * S + fix]) free = false;
      if (!free) continue;
      B.push({ h, fix, len }); P.push(p);
      return true;
    }
    return false;
  }
  /** The hardest start in the tray's component with at most hi moves: { B, P, opt }, or null. */
  function rate(rng, B, P, hi, cap) {
    const g = explore(B, P, cap);
    if (!g) return { cost: cap, r: null };
    const d = distances(g);
    let top = -1;
    for (let k = 0; k < d.length; k++) if (d[k] <= hi && d[k] > top) top = d[k];
    if (top < 1) return { cost: g.states.length, r: null };
    const pick = [];
    for (let k = 0; k < d.length; k++) if (d[k] === top) pick.push(k);
    return { cost: g.states.length, r: { B, P: dec(g.states[pick[rng.int(pick.length)]], B.length), opt: top } };
  }
  /** A puzzle whose fewest moves lie in [lo, hi], or as close below as the search budget finds: random trays first, then
      small changes to the best one (a crate more, less or moved) as long as that makes it harder. The budget counts
      states, not milliseconds, so the same seed always gives the same puzzle. */
  function makePuzzle(rng, nb, lo, hi) {
    let best = null, budget = 250000;
    const cap = 12000;
    for (let at = 0; at < 300 && budget > 0; at++) {
      let B, P;
      if (!best || at < 6) {
        B = [{ h: 1, fix: EXIT, len: 2 }]; P = [rng.int(3)];
        while (B.length < nb && addCrate(rng, B, P));
      } else {
        B = best.B.map((b) => Object.assign({}, b)); P = best.P.slice();
        const kind = rng.int(3); // 0: a crate less, 1: a crate more, 2: a crate moved
        if (kind !== 1 && B.length > 2) { const i = 1 + rng.int(B.length - 1); B.splice(i, 1); P.splice(i, 1); }
        if (kind !== 0 || B.length < nb - 1) addCrate(rng, B, P);
        if (B.length > nb + 1 || B.length < Math.max(2, nb - 2)) continue;
      }
      const { cost, r } = rate(rng, B, P, hi, Math.min(cap, budget));
      budget -= cost;
      if (r && (!best || r.opt >= best.opt)) best = r; // sideways steps too: they get off a plateau
      if (best && best.opt >= lo) break;
    }
    // (never seen) nothing usable: a small fixed puzzle of 3 moves
    return best || { B: [{ h: 1, fix: 2, len: 2 }, { h: 0, fix: 4, len: 3 }, { h: 1, fix: 5, len: 2 }, { h: 0, fix: 2, len: 2 }], P: [0, 1, 3, 0], opt: 3 };
  }
  /** The next move of a shortest solution from P: { i, to }, or null when solved or too big to search. */
  function nextMove(B, P) {
    const g = explore(B, P, 60000);
    if (!g) return null;
    const d = distances(g);
    if (d[0] <= 0) return null;
    for (let e = g.off[0]; e < g.off[1]; e++) {
      const j = g.adj[e];
      if (d[j] === d[0] - 1) { const Q = dec(g.states[j], B.length); const i = Q.findIndex((p, k) => p !== P[k]); return { i, to: Q[i], left: d[0] }; }
    }
    return null;
  }

  /* ---------- difficulty, levels, tune ---------- */
  const LVL = { easy: [8, 3, 7], normal: [10, 8, 13], hard: [12, 14, 20], expert: [13, 21, 40] }; // [crates, fewest moves from, to]
  const LVL_SEG = [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')], ['expert', T('Expert', 'Expert')]];
  const LEVELS = (() => {
    const out = [];
    const rows = [[2, 2, 7], [6, 3, 9], [10, 3, 10], [14, 4, 11], [18, 5, 12], [22, 8, 13]]; // per world: lo from, band, crates
    rows.forEach(([lo0, band, nb], w) => { for (let k = 0; k < 10; k++) { const lo = lo0 + (k >> 1); out.push({ lo, hi: lo + band, nb: nb + (k >= 5 && w < 5 ? 1 : 0) }); } });
    return out;
  })();
  /* Endless levels (after the fixed 60): the wanted fewest moves rise from 20 towards 32, with 12 to 14 crates in turn. */
  function endlessLevel(k) {
    const lo = Math.round(App.levels.grow(k, 20, 32, 30));
    return { lo, hi: lo + 8, nb: 12 + (k % 3) };
  }
  /** Stars against the fewest possible moves: three at par, two within half as many again. */
  const starsOf = (opt, moves) => (moves <= opt ? 3 : moves <= opt + Math.ceil(opt / 2) + 1 ? 2 : 1);
  function slideLevel(L) {
    return {
      options: { lo: L.lo, hi: L.hi, nb: L.nb },
      goal: T(`Free the red crate (a ${L.lo}+ move puzzle)`, `Bevrijd de rode kist (een puzzel van ${L.lo}+ zetten)`),
      stars: (r) => (r.win && r.data ? starsOf(r.data.opt, r.score) : 0),
      starsText: T('3★ in the fewest possible moves · 2★ within half as many again', '3★ in zo weinig mogelijk zetten · 2★ binnen de helft meer'),
    };
  }
  const TUNE = [
    { key: 'crates', name: T('Crates', 'Kisten'), desc: T('Crates more or fewer than the difficulty (3 to 15 in the tray).', 'Kisten meer of minder dan de moeilijkheid (3 tot 15 in de bak).'), min: -3, max: 3, step: 1, def: 0, restart: true, fmt: (v) => (v > 0 ? '+' + v : String(v)) },
    { key: 'deep', name: T('Puzzle length', 'Puzzellengte'), desc: T('How many moves the puzzle needs at least, compared with the difficulty.', 'Hoeveel zetten de puzzel minstens nodig heeft, vergeleken met de moeilijkheid.'), min: 0.3, max: 1.5, step: 0.1, def: 1, restart: true, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'limit', name: T('Move limit', 'Zettenlimiet'), desc: T('At most this many moves, or no limit.', 'Hoogstens zoveel zetten, of geen limiet.'), min: 0, max: 80, step: 1, def: 0, restart: true, fmt: (v) => (v ? String(v) : T('None', 'Geen')) },
    { key: 'glide', name: T('Slide speed', 'Schuifsnelheid'), desc: T('How long a crate takes to slide into place.', 'Hoe lang een kist erover doet om op zijn plek te schuiven.'), min: 40, max: 300, step: 10, def: 140, feel: true, fmt: (v) => v + ' ms' },
  ];

  /* ---------- look ---------- */
  const K = '#231F2A';
  const TINT = ['var(--p-wood)', 'var(--p-teal)', 'var(--p-yellow)', 'var(--p-blue)', 'var(--p-green)', 'var(--p-orange)', 'var(--p-purple)', 'var(--p-pink)'];
  const css = `
  .so { display: flex; flex-direction: column; align-items: center; gap: 10px; width: min(100%, 430px); margin-inline: auto; }
  .so-board { --pad: clamp(10px, 3.2vw, 15px); --so-sh: var(--ill-shadow); --glide: .14s; position: relative; width: 100%; aspect-ratio: 1; box-sizing: border-box; border: 2px solid var(--ill-ink); border-radius: 16px;
    background: repeating-linear-gradient(97deg, transparent 0 7px, rgba(110, 62, 20, .12) 7px 8.5px, transparent 8.5px 17px), var(--p-wood-d); box-shadow: inset 0 -5px 0 rgba(0, 0, 0, .22), 0 4px 0 var(--so-sh);
    touch-action: none; user-select: none; -webkit-user-select: none; }
  [data-theme="dark"] .so-board { --so-sh: rgba(0, 0, 0, .55); }
  .so-in { position: absolute; inset: var(--pad); border-radius: 6px; border: 2px solid var(--ill-ink);
    background: linear-gradient(to right, rgba(35, 31, 42, .16) 1.5px, transparent 1.5px) 0 0 / calc(100% / 6) calc(100% / 6), linear-gradient(to bottom, rgba(35, 31, 42, .16) 1.5px, transparent 1.5px) 0 0 / calc(100% / 6) calc(100% / 6), color-mix(in srgb, var(--p-wood-d) 55%, var(--ill-ink));
    box-shadow: inset 0 4px 0 rgba(0, 0, 0, .25); }
  .so-exit { position: absolute; left: calc(100% - 2px); top: calc(${EXIT} * 100% / 6); width: calc(var(--pad) + 4px); height: calc(100% / 6); background: color-mix(in srgb, var(--p-wood-d) 55%, var(--ill-ink));
    border-block: 2px solid var(--ill-ink); box-sizing: border-box; display: grid; place-items: center; }
  .so-exit svg { width: 70%; max-width: 12px; }
  .so-b { all: unset; box-sizing: border-box; position: absolute; left: calc(var(--x) * 100% / 6); top: calc(var(--y) * 100% / 6); width: calc(var(--w) * 100% / 6); height: calc(var(--h) * 100% / 6);
    padding: clamp(2px, .8vw, 4px); cursor: grab; transition: left var(--glide) var(--ease), top var(--glide) var(--ease), opacity .3s; -webkit-tap-highlight-color: transparent; z-index: 1; }
  .so-b.drag { transition: none; cursor: grabbing; z-index: 3; }
  .so-k { position: relative; display: block; width: 100%; height: 100%; box-sizing: border-box; border: 2px solid var(--ill-ink); border-radius: 8px; overflow: hidden;
    background: repeating-linear-gradient(var(--pl), transparent 0 calc(var(--plank) - 2px), rgba(35, 31, 42, .22) calc(var(--plank) - 2px) var(--plank)), var(--bc);
    box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .2), inset 0 2px 0 rgba(255, 255, 255, .35), 0 3px 0 rgba(0, 0, 0, .28); }
  .so-b.hz .so-k { --pl: 90deg; --plank: 33%; }
  .so-b.vt .so-k { --pl: 180deg; --plank: 33%; }
  .so-k::after { content: ""; position: absolute; left: 8%; top: 10%; width: 18%; height: 10%; border-radius: 4px; background: rgba(255, 255, 255, .45); }
  .so-b.vt .so-k::after { width: 22%; height: 7%; }
  .so-k i { position: absolute; width: 8%; aspect-ratio: 1; border-radius: 50%; background: rgba(35, 31, 42, .45); }
  .so-k i:nth-child(1) { left: 8%; bottom: 14%; } .so-k i:nth-child(2) { right: 8%; top: 14%; }
  .so-b.vt .so-k i { width: 16%; }
  .so-b.hz .so-k i { width: auto; height: 16%; }
  .so-b.red .so-k { --bc: var(--p-red); background: var(--bc); display: grid; place-items: center; }
  .so-b.red svg { width: 62%; height: 74%; }
  .so-b:focus-visible { outline: none; }
  .so-b:focus-visible .so-k { outline: 3px solid var(--p-yellow); outline-offset: 1px; }
  .so-b.grab .so-k { outline: 3px dashed var(--p-yellow); outline-offset: 2px; transform: scale(1.03); }
  .so-b.hint .so-k { animation: so-hint .8s ease-in-out 2; }
  .so-b.out { left: calc(7 * 100% / 6); opacity: 0; transition: left .5s cubic-bezier(.5, 0, .8, .4), opacity .45s .1s; }
  .so-b.bump .so-k { animation: so-bump .2s; }
  .so-legend { margin: 0; font-size: 12.5px; color: var(--muted); text-align: center; max-width: 430px; line-height: 1.4; }
  @keyframes so-hint { 50% { transform: scale(1.06); filter: brightness(1.2); } }
  @keyframes so-bump { 30% { transform: scale(.96); } }
  @media (prefers-reduced-motion: reduce) { .so-b, .so-b.out { transition: none; } .so-b.hint .so-k, .so-b.bump .so-k { animation: none; } }
  `;
  const STAR = `<svg viewBox="0 0 40 24" aria-hidden="true"><path d="M13 3.5l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L4 10.1l6.2-.9z" fill="#FBF6EA" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><path d="M27 12h9M32.5 7.5L37 12l-4.5 4.5" fill="none" stroke="#FBF6EA" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  App.register({
    id: 'slide-out',
    name: T('Slide Out', 'Uitschuiven'),
    cat: 'logic',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Slide the crates aside until the red crate can leave the tray.', 'Schuif de kisten opzij tot de rode kist de bak uit kan.'),
    tags: 'sliding blocks crates parking traffic jam unblock escape exit schuifpuzzel kisten blokken file uitgang rush hour unblock me',
    icon: '<path d="M20 8.5V4H4v16h16v-4.5"/><rect x="6.5" y="10" width="8" height="4" rx="1"/><path d="M17 12h5M20 10l2 2-2 2"/><path d="M16.5 5.5v3"/>',
    art: (function () {
      const O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
      return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#7B5CC8" ${O}/>` +
        '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
        '<ellipse cx="25" cy="40" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
        `<rect x="31" y="6" width="9" height="16" rx="2.4" fill="#D9A86C" ${O}/><path d="M31 11.3h9M31 16.6h9" stroke="${K}" stroke-width="1.4" opacity=".5"/>` +
        `<rect x="10" y="22.5" width="30" height="15" rx="3.5" fill="#A8312B" ${O}/>` +
        `<rect x="10" y="20" width="30" height="15" rx="3.5" fill="#D6453D" ${O}/>` +
        `<path d="M17.5 23.5l1.7 3.4 3.8.6-2.7 2.6.6 3.7-3.4-1.8-3.4 1.8.6-3.7-2.7-2.6 3.8-.6z" fill="#FBF6EA" ${O} stroke-width="1.6"/>` +
        '<path d="M27 27.5h8M32 24.5l3 3-3 3" fill="none" stroke="#FBF6EA" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M13 22.6h6" stroke="rgba(255,255,255,.6)" stroke-width="1.6" stroke-linecap="round"/>' +
        `<path d="M3.5 24h4M4.5 29h3.5M3.5 34h4" stroke="${K}" stroke-width="2" stroke-linecap="round"/>`;
    })(),
    help: T(`<p>Crates lie in a wooden tray. Each crate slides only along its length: crates lying across move left and right, crates lying lengthwise move up and down. Slide them out of the way until the <b>red crate</b> (with the star) can leave through the <b>gap in the right-hand wall</b>.</p>
      <ul><li><b>Drag</b> a crate to slide it. Sliding one crate any distance is one move.</li>
      <li>With the keyboard: choose a crate with the arrow keys, press <b>Enter</b> to pick it up, slide it with the arrow keys and press Enter again to put it down.</li>
      <li>Every puzzle can be solved, and the bar shows the fewest moves it takes. Match it for three stars.</li></ul>
      <p><b>Undo</b> puts the last crate back. <b>Hint</b> makes the next move of a shortest solution.</p>`,
    `<p>Er liggen kisten in een houten bak. Elke kist schuift alleen in zijn lengte: dwarse kisten gaan naar links en rechts, kisten in de lengte gaan op en neer. Schuif ze opzij tot de <b>rode kist</b> (met de ster) door het <b>gat in de rechterwand</b> naar buiten kan.</p>
      <ul><li><b>Sleep</b> een kist om hem te schuiven. Eén kist een willekeurig stuk schuiven is één zet.</li>
      <li>Met het toetsenbord: kies een kist met de pijltjestoetsen, druk op <b>Enter</b> om hem op te pakken, schuif hem met de pijltjes en druk weer op Enter om hem neer te zetten.</li>
      <li>Elke puzzel is op te lossen, en de balk laat zien hoeveel zetten minstens nodig zijn. Haal je dat, dan krijg je drie sterren.</li></ul>
      <p><b>Ongedaan maken</b> zet de laatste kist terug. <b>Hint</b> doet de volgende zet van een kortste oplossing.</p>`),
    controls: [
      { keys: 'Arrows', pad: 'dpad', touch: T('Drag a crate', 'Sleep een kist'), do: T('Choose a crate, or slide the crate you picked up', 'Kies een kist, of schuif de opgepakte kist') },
      { keys: ['Enter', 'Space'], pad: 'A', do: T('Pick up or put down the crate', 'Kist oppakken of neerzetten') },
      { keys: 'Ctrl+Z', pad: 'LB', touch: T('Tap the Undo button', 'Tik op Ongedaan maken'), do: T('Undo', 'Ongedaan maken') },
      { keys: 'H', pad: 'RB', touch: T('Tap the Hint button', 'Tik op Hint'), do: T('Hint', 'Hint') },
    ],
    tutorial: {
      options: { lvl: 'easy' },
      seed: 2026,
      steps: [
        { target: '.so-b.red', text: T('This is the red crate. Get it out of the tray through the gap in the right-hand wall.', 'Dit is de rode kist. Haal hem uit de bak door het gat in de rechterwand.') },
        { target: '.so-board', waitFor: 'move', text: T('Crates only slide along their length. Drag a crate out of the red crate’s way.', 'Kisten schuiven alleen in hun lengte. Sleep een kist uit de weg van de rode kist.') },
        { target: '.game-top', text: T('The bar shows your moves and the fewest it can be done in. Stuck? Undo and Hint are at the top.', 'De balk toont je zetten en het minste aantal waarin het kan. Vast? Ongedaan maken en Hint staan bovenaan.') },
      ],
    },
    score: { unit: 'moves', better: 'min' },
    daily: true,
    zen: { hide: ['time'] },
    undo: true,
    hints: { cost: T('Costs a star', 'Kost een ster') },
    tune: TUNE,
    css,
    bestLabel: (rec) => { const w = rec.get('stat:wins', 0); return w ? T(w + ' freed', w + ' bevrijd') : null; },
    levels: {
      count: LEVELS.length,
      get: (k) => slideLevel(LEVELS[k - 1]),
      endless: (k) => slideLevel(endlessLevel(k)),
      worlds: [[T('Loading bay', 'Laadperron'), 1], [T('Warehouse', 'Pakhuis'), 11], [T('Harbour', 'Haven'), 21], [T('Cargo hold', 'Laadruim'), 31], [T('Customs', 'Douane'), 41], [T('Rush hour', 'Spitsuur'), 51]],
    },
    achievements: [
      { id: 'par', name: T('Not a move wasted', 'Geen zet te veel'), desc: T('Solve a Hard or Expert puzzle in the fewest possible moves without hints.', 'Los een Moeilijke of Expert-puzzel op in zo weinig mogelijk zetten, zonder hints.'), icon: 'starFill', test: (e) => e.win && !e.hints && e.data && e.data.opt >= 14 && e.score <= e.data.opt },
      { id: 'deep', name: T('Deep thinker', 'Diepe denker'), desc: T('Solve a puzzle of 25 moves or more.', 'Los een puzzel van 25 zetten of meer op.'), icon: 'crown', test: (e) => e.win && e.data && e.data.opt >= 25 },
      { id: 'quick', name: T('Quick exit', 'Snel naar buiten'), desc: T('Solve a Normal or harder puzzle within a minute.', 'Los een Normale of moeilijkere puzzel op binnen een minuut.'), icon: 'bolt', test: (e) => e.win && e.data && e.data.opt >= 8 && e.data.time <= 60 },
      { id: 'w50', name: T('Warehouse boss', 'Pakhuisbaas'), desc: T('Free 50 red crates.', 'Bevrijd 50 rode kisten.'), icon: 'trophy', test: () => App.records('slide-out').get('stat:wins', 0) >= 50 },
    ],

    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const lvl = isLevel ? null : ctx.option('lvl', 'normal');
      const base = LVL[lvl] || LVL.normal;
      const deep = isLevel ? 1 : ctx.tune('deep');
      const nb = isLevel ? ctx.option('nb', 10) : Math.max(3, Math.min(15, base[0] + ctx.tune('crates')));
      const lo = isLevel ? ctx.option('lo', 8) : Math.max(1, Math.round(base[1] * deep));
      const hi = isLevel ? ctx.option('hi', 13) : Math.max(lo, Math.round(base[2] * deep));
      const limit = isLevel || ctx.zen ? 0 : ctx.tune('limit');
      const reduced = App.reducedMotion();

      /* ---------- the puzzle: resume a saved one made with the same values, or make one from the seed ---------- */
      const tk = [nb, lo, hi, isLevel ? ctx.session.level : lvl].join();
      let st = ctx.load();
      const okSave = st && st.v === 1 && st.tk === tk && Array.isArray(st.B) && Array.isArray(st.P) && st.B.length === st.P.length && st.B.length > 0;
      if (!okSave) {
        const p = makePuzzle(ctx.rng, nb, lo, hi);
        st = { v: 1, tk, B: p.B, P: p.P.slice(), P0: p.P.slice(), opt: p.opt, moves: 0, hints: 0, time: 0 };
      }
      const B = st.B, P = st.P, n = B.length;
      let done = false, undo = [], grab = null, sel = 0;

      const bar = ctx.bar([
        { key: 'moves', label: limit ? T('Moves / max', 'Zetten / max') : T('Moves', 'Zetten'), value: 0, hl: true },
        { key: 'par', label: T('Fewest', 'Minste'), value: st.opt },
        { key: 'time', label: T('Time', 'Tijd'), value: ctx.fmtTime(st.time) },
      ]);
      const timer = ctx.timer((s) => bar.set('time', ctx.fmtTime(s)));
      timer.reset(st.time);

      const inner = h('div', { class: 'so-in' });
      const exit = h('div', { class: 'so-exit', 'aria-hidden': 'true' });
      exit.innerHTML = `<svg viewBox="0 0 12 20"><path d="M3 4l6 6-6 6" fill="none" stroke="#F2C641" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      inner.appendChild(exit);
      const board = h('div', { class: 'so-board' }, inner);
      const els = B.map((b, i) => {
        const el = h('button', { type: 'button', class: 'so-b ' + (b.h ? 'hz' : 'vt') + (i === 0 ? ' red' : ''), dataset: { i } });
        const k = h('span', { class: 'so-k', style: i ? { '--bc': TINT[(i * 3) % TINT.length] } : null });
        if (i === 0) k.innerHTML = STAR; else k.append(h('i'), h('i'));
        el.appendChild(k);
        el.style.setProperty('--w', b.h ? b.len : 1);
        el.style.setProperty('--h', b.h ? 1 : b.len);
        inner.appendChild(el);
        return el;
      });
      const label = (i) => {
        const b = B[i], name = i === 0 ? T('Red crate', 'Rode kist') : b.h ? T('Crate lying across', 'Dwarse kist') : T('Crate lying lengthwise', 'Kist in de lengte');
        const r = b.h ? b.fix : P[i], c = b.h ? P[i] : b.fix;
        return name + ', ' + T(`row ${r + 1}, column ${c + 1}`, `rij ${r + 1}, kolom ${c + 1}`) + (grab && grab.i === i ? ', ' + T('picked up', 'opgepakt') : '');
      };
      function place(i, p) {
        const b = B[i];
        els[i].style.setProperty('--x', b.h ? p : b.fix);
        els[i].style.setProperty('--y', b.h ? b.fix : p);
      }
      function render() {
        board.style.setProperty('--glide', (reduced ? 0 : ctx.tune('glide')) / 1000 + 's');
        for (let i = 0; i < n; i++) { if (!els[i].classList.contains('drag')) place(i, P[i]); els[i].setAttribute('aria-label', label(i)); els[i].classList.toggle('grab', !!grab && grab.i === i); }
        bar.set('moves', limit ? st.moves + ' / ' + limit : st.moves);
        ctx.canUndo(undo.length > 0 && !done);
        ctx.canHint(!done);
      }
      const persist = () => { st.time = timer.get(); if (!done) ctx.save(st); };

      /** Puts crate i at position p as one move (or as part of the move in progress with the keyboard). */
      function commit(i, p, merge) {
        if (done || p === P[i]) return;
        timer.start();
        if (!merge) { undo.push({ i, from: P[i] }); st.moves++; ctx.tutorialStep('move'); }
        P[i] = p;
        ctx.tone(i === 0 ? 620 : 480 + B[i].len * 40, 0.05, 'triangle', 0.035);
        render();
        persist();
        if (P[0] === S - 2) win();
        else if (limit && st.moves >= limit) lose();
      }
      function doUndo() {
        if (done) return;
        drop();
        const u = undo.pop();
        if (!u) return;
        P[u.i] = u.from;
        ctx.tone(380, 0.05, 'sine', 0.03);
        render(); persist();
      }
      ctx.onUndo(doUndo);
      ctx.onHint(() => {
        if (done) return false;
        drop();
        const m = nextMove(B, P);
        if (!m) return false;
        st.hints++;
        commit(m.i, m.to);
        const el = els[m.i];
        el.classList.remove('hint'); void el.offsetWidth; el.classList.add('hint');
        return true;
      });

      function finishData() { return { opt: st.opt, moves: st.moves, hints: st.hints, time: timer.get(), lvl }; }
      function win() {
        if (done) return;
        done = true; timer.stop(); grab = null;
        ctx.clearSave();
        ctx.setStat('wins', ctx.stat('wins', 0) + 1);
        render();
        els[0].classList.add('out');
        [523, 659, 784].forEach((f, k) => ctx.timeout(() => ctx.tone(f, 0.12, 'triangle', 0.05), k * 90));
        ctx.vibrate(30);
        const m = st.moves, opt = st.opt;
        ctx.timeout(() => ctx.finish({
          win: true, score: m, hints: st.hints, data: finishData(),
          title: T('Out of the tray', 'De bak uit'),
          text: m <= opt ? T(`In ${m} moves: the fewest possible. Perfect!`, `In ${m} zetten: het minst mogelijke. Perfect!`) : T(`Freed in ${m} moves. It can be done in ${opt}.`, `Bevrijd in ${m} zetten. Het kan in ${opt}.`),
          stats: [[T('Moves', 'Zetten'), m], [T('Fewest possible', 'Minst mogelijk'), opt], [T('Time', 'Tijd'), ctx.fmtTime(timer.get())]],
        }), reduced ? 300 : 700);
      }
      function lose() {
        if (done) return;
        done = true; timer.stop(); grab = null;
        ctx.clearSave();
        render();
        ctx.timeout(() => ctx.finish({ win: false, score: st.moves, hints: st.hints, data: finishData(), title: T('Out of moves', 'Zetten op'),
          text: T(`You had at most ${limit} moves. It can be done in ${st.opt}.`, `Je had hoogstens ${limit} zetten. Het kan in ${st.opt}.`), stats: [[T('Moves', 'Zetten'), st.moves], [T('Fewest possible', 'Minst mogelijk'), st.opt]] }), 300);
      }

      /* ---------- dragging ---------- */
      let drag = null;
      ctx.on(inner, 'pointerdown', (e) => {
        if (e.button > 0 || done) return;
        const el = e.target.closest && e.target.closest('.so-b');
        if (!el) return;
        e.preventDefault();
        drop();
        const i = +el.dataset.i, o = occOf(B, P), [a, z] = span(B, P, i, o);
        sel = i;
        drag = { i, id: e.pointerId, x: e.clientX, y: e.clientY, a, z, p: P[i], cs: inner.clientWidth / S };
        try { el.setPointerCapture(e.pointerId); } catch { /* capture is a nicety */ }
        el.classList.add('drag');
      });
      ctx.on(inner, 'pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const b = B[drag.i], d = ((b.h ? e.clientX - drag.x : e.clientY - drag.y) / drag.cs);
        drag.p = Math.max(drag.a, Math.min(drag.z, P[drag.i] + d));
        place(drag.i, drag.p);
      });
      const endDrag = (e) => {
        if (!drag || (e && e.pointerId !== drag.id)) return;
        const d = drag;
        drag = null;
        els[d.i].classList.remove('drag');
        const to = Math.round(d.p);
        if (to !== P[d.i]) commit(d.i, to);
        else { place(d.i, P[d.i]); if (d.a === d.z) { const el = els[d.i]; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } }
      };
      ctx.on(inner, 'pointerup', endDrag);
      ctx.on(inner, 'pointercancel', endDrag);

      /* ---------- keyboard and controller: arrows choose a crate; Enter picks it up, arrows slide it ---------- */
      function drop() {
        if (!grab) return;
        grab = null;
        render();
      }
      ctx.on(inner, 'click', (e) => {
        if (e.detail !== 0 || done) return; // Enter / Space / A on a focused crate
        const el = e.target.closest && e.target.closest('.so-b');
        if (!el) return;
        const i = +el.dataset.i;
        sel = i;
        if (grab && grab.i === i) drop();
        else { grab = { i, moved: false }; ctx.tone(560, 0.04, 'sine', 0.03); render(); }
      });
      ctx.on(inner, 'focusin', (e) => { const el = e.target.closest && e.target.closest('.so-b'); if (el) { sel = +el.dataset.i; if (grab && grab.i !== sel) drop(); } });
      const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
      const centre = (i) => { const b = B[i]; return b.h ? [P[i] + b.len / 2, b.fix + 0.5] : [b.fix + 0.5, P[i] + b.len / 2]; };
      ['up', 'down', 'left', 'right'].forEach((dir) => ctx.input.on(dir, (a) => {
        if (done) return false;
        if (a.event) a.event.preventDefault();
        const [dx, dy] = DIRV[dir];
        if (grab) {
          const i = grab.i, b = B[i];
          if ((b.h && dy) || (!b.h && dx)) { ctx.tone(150, 0.05, 'square', 0.015); return true; }
          const [a2, z2] = span(B, P, i, occOf(B, P)), to = P[i] + (dx || dy);
          if (to < a2 || to > z2) { ctx.tone(150, 0.05, 'square', 0.015); return true; }
          commit(i, to, grab.moved);
          if (grab) grab.moved = true;
          els[i].focus();
          return true;
        }
        const focused = els.indexOf(document.activeElement);
        if (focused < 0) { els[sel].focus(); return true; }
        // the nearest crate in that direction
        const [cx, cy] = centre(focused);
        let best = -1, bd = Infinity;
        for (let j = 0; j < n; j++) {
          if (j === focused) continue;
          const [x, y] = centre(j), along = (x - cx) * dx + (y - cy) * dy, side = Math.abs((x - cx) * dy) + Math.abs((y - cy) * dx);
          if (along <= 0.1) continue;
          const dd = along + side * 2;
          if (dd < bd) { bd = dd; best = j; }
        }
        if (best >= 0) { sel = best; els[best].focus(); }
        return true;
      }));

      /* ---------- around the board ---------- */
      const newBtn = isLevel || ctx.locked ? null : ctx.btn(T('New puzzle', 'Nieuwe puzzel'), () => { ctx.clearSave(); ctx.restart(); }, 'ghost', 'restart');
      const seg = isLevel ? null : ctx.optionSeg('lvl', LVL_SEG, 'normal');
      const legend = h('p', { class: 'so-legend' }, T('Drag a crate along its length. Keyboard: arrows choose, Enter picks up.', 'Sleep een kist in zijn lengte. Toetsenbord: pijltjes kiezen, Enter pakt op.'));
      root.append(bar, h('div', { class: 'so' }, board, legend), seg || newBtn ? h('div', { class: 'g-row' }, seg, newBtn) : '');
      render();
      if (st.moves) timer.start();
      persist();
    },
  });

  /* For tests: the solver (tests/slide-out.spec.mjs). */
  App.slideOut = { makePuzzle, nextMove, explore, distances };
})(window.App);
