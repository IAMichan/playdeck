/* Paint Roll: a maze seen from above. Swipe and the paint ball rolls in that direction until it hits a wall, painting
   every square it rolls over. Paint the whole floor. A maze is carved by simulating the ball: from the start it rolls a
   random way, carving as it goes, and the wall where it stops is locked so no later run opens it. Every run is then a
   real roll in the finished maze, so the maze can always be painted in full. Mazes where the ball could roll into a
   corner it can never leave again are thrown away. See docs/game-contract.md for the contract and all ctx functions. */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- the maze ----------
     f[i] = 1 floor, 0 wall, on a W×H grid whose outer ring is always wall. Directions: 0 up, 1 right, 2 down, 3 left. */
  const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];
  /** Where the ball stops rolling from p in direction d, and the squares it crosses (without p). */
  function roll(f, W, p, d) {
    const path = [];
    let r = (p / W) | 0, c = p % W;
    for (;;) {
      const nr = r + DR[d], nc = c + DC[d], q = nr * W + nc;
      if (!f[q]) break;
      r = nr; c = nc; path.push(q);
    }
    return { end: r * W + c, path };
  }
  /** The stops the ball can reach from start and come back from (as a Set), and all stops it can reach at all. */
  function stopGraph(f, W, start) {
    const seen = new Map([[start, []]]), q = [start];
    for (let k = 0; k < q.length; k++) {
      const p = q[k], out = [];
      for (let d = 0; d < 4; d++) {
        const rr = roll(f, W, p, d);
        if (!rr.path.length) continue;
        out.push(rr);
        if (!seen.has(rr.end)) { seen.set(rr.end, null); q.push(rr.end); }
      }
      seen.set(p, out);
    }
    const back = new Map();
    seen.forEach((out, p) => out.forEach((rr) => { if (!back.has(rr.end)) back.set(rr.end, []); back.get(rr.end).push(p); }));
    const home = new Set([start]), qq = [start];
    for (let k = 0; k < qq.length; k++) (back.get(qq[k]) || []).forEach((p) => { if (!home.has(p)) { home.add(p); qq.push(p); } });
    return { out: seen, home, all: q };
  }
  /** Carves a maze by rolling: from the start, roll a random way, carving at least a random number of squares (and on
      over floor that is already there, as the ball would), then lock the wall where the ball stops, so no later run can
      open it. Every run is a real roll in the finished maze, so rolling them all in order paints the whole floor. */
  function carve(rng, W, H, density) {
    const N = W * H, f = new Uint8Array(N), lock = new Uint8Array(N), inner = (W - 2) * (H - 2);
    const inside = (r, c) => r >= 1 && c >= 1 && r <= H - 2 && c <= W - 2;
    let p = (1 + rng.int(H - 2)) * W + 1 + rng.int(W - 2);
    const start = p, want = Math.max(4, Math.round(inner * Math.min(0.8, 0.52 * density))), far = Math.max(2, Math.max(W, H) - 3);
    f[start] = 1;
    let floor = 1, runs = 0;
    for (let k = 0; k < inner * 6 && floor < want; k++) {
      const d = rng.int(4), len = 1 + rng.int(far);
      let r = (p / W) | 0, c = p % W, moved = 0;
      for (;;) {
        const nr = r + DR[d], nc = c + DC[d], q = nr * W + nc;
        if (!inside(nr, nc) || lock[q] || (moved >= len && !f[q])) break;
        r = nr; c = nc; moved++;
        if (!f[q]) { f[q] = 1; floor++; }
      }
      if (!moved) continue;
      if (inside(r + DR[d], c + DC[d])) lock[(r + DR[d]) * W + c + DC[d]] = 1;
      p = r * W + c; runs++;
    }
    return { f, start, runs, floor };
  }
  /** The fullest of a few carved mazes without trap stops, cropped to its floor plus one ring of wall:
      { f, W, H, start, floor }. */
  function makeMaze(rng, W, H, density) {
    const inner = (W - 2) * (H - 2), want = Math.round(inner * Math.min(0.8, 0.52 * density));
    let best = null;
    for (let at = 0; at < 24; at++) {
      const { f, start, floor } = carve(rng, W, H, density);
      const g = stopGraph(f, W, start), traps = g.all.length > g.home.size;
      const score = floor - (traps ? 1e4 : 0);
      if (!best || score > best.score) best = { f, start, score, floor };
      if (!traps && floor >= want) break;
    }
    let r0 = H, r1 = 0, c0 = W, c1 = 0;
    for (let i = 0; i < W * H; i++) if (best.f[i]) { const r = (i / W) | 0, c = i % W; r0 = Math.min(r0, r); r1 = Math.max(r1, r); c0 = Math.min(c0, c); c1 = Math.max(c1, c); }
    const W2 = c1 - c0 + 3, H2 = r1 - r0 + 3, f2 = new Array(W2 * H2).fill(0);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) f2[(r - r0 + 1) * W2 + c - c0 + 1] = best.f[r * W + c];
    const sr = (best.start / W) | 0, sc = best.start % W;
    return { f: f2, W: W2, H: H2, start: (sr - r0 + 1) * W2 + sc - c0 + 1, floor: best.floor };
  }
  /** The shortest run of rolls from p that paints at least one new square: the list of directions, or null. */
  function toNew(f, W, p, painted) {
    const prev = new Map([[p, null]]), q = [p];
    for (let k = 0; k < q.length; k++) {
      const a = q[k];
      for (let d = 0; d < 4; d++) {
        const rr = roll(f, W, a, d);
        if (!rr.path.length) continue;
        if (rr.path.some((x) => !painted[x])) {
          const dirs = [d];
          for (let b = a; prev.get(b); b = prev.get(b)[0]) dirs.unshift(prev.get(b)[1]);
          return dirs;
        }
        if (!prev.has(rr.end)) { prev.set(rr.end, [a, d]); q.push(rr.end); }
      }
    }
    return null;
  }
  /** Rolls a greedy player needs from the start (always going for the nearest unpainted square): the par. */
  function greedy(f, W, start) {
    const painted = new Uint8Array(f.length);
    painted[start] = 1;
    let p = start, left = f.reduce((s, x) => s + x, 0) - 1, moves = 0;
    while (left > 0 && moves < 2000) {
      const dirs = toNew(f, W, p, painted);
      if (!dirs) break;
      for (const d of dirs) { const rr = roll(f, W, p, d); rr.path.forEach((x) => { if (!painted[x]) { painted[x] = 1; left--; } }); p = rr.end; moves++; }
    }
    return moves;
  }

  /* ---------- difficulty, levels, tune ---------- */
  const LVL = { easy: [7, 8, 0.8], normal: [9, 10, 1], hard: [11, 12, 1.1], expert: [12, 14, 1.25] }; // width, height (walls included), density
  const LVL_SEG = [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')], ['expert', T('Expert', 'Expert')]];
  const LEVELS = (() => {
    const out = [];
    [[6, 6], [6, 7], [7, 7], [7, 7], [7, 8], [7, 8], [8, 8], [8, 8], [8, 9], [8, 9]].forEach(([w, hh], k) => out.push({ w, h: hh, dens: 0.6 + k * 0.03 }));
    for (let k = 0; k < 10; k++) out.push({ w: 9, h: 9 + (k >= 5 ? 1 : 0), dens: 0.8 + k * 0.02 });
    for (let k = 0; k < 10; k++) out.push({ w: 10, h: 10 + (k >= 5 ? 1 : 0), dens: 0.9 + k * 0.02 });
    for (let k = 0; k < 10; k++) out.push({ w: 11, h: 11 + (k >= 5 ? 1 : 0), dens: 0.95 + k * 0.02 });
    for (let k = 0; k < 10; k++) out.push({ w: 11, h: 12 + (k >= 5 ? 1 : 0), dens: 1 + k * 0.02 });
    for (let k = 0; k < 10; k++) out.push({ w: 12, h: 13 + (k >= 5 ? 1 : 0), dens: 1.1 + k * 0.02 });
    return out;
  })();
  /* Endless levels (after the fixed 60): 12 squares wide, from 14 towards 16 high, with ever more runs carved. */
  function endlessLevel(k) {
    const G = App.levels;
    return { w: 12, h: Math.round(G.grow(k, 14, 16.4, 30)), dens: Math.round(G.grow(k, 1.2, 1.6, 30) * 100) / 100 };
  }
  const starsOf = (par, moves) => (moves <= par ? 3 : moves <= Math.ceil(par * 1.5) ? 2 : 1);
  function paintLevel(L) {
    return {
      options: { w: L.w, h: L.h, dens: L.dens },
      goal: T(`Paint a maze of up to ${L.w - 2}×${L.h - 2}`, `Verf een doolhof van hoogstens ${L.w - 2}×${L.h - 2}`),
      stars: (r) => (r.win && r.data ? starsOf(r.data.par, r.score) : 0),
      starsText: T('3★ within the target · 2★ within half as many again', '3★ binnen het doel · 2★ binnen de helft meer'),
    };
  }
  const TUNE = [
    { key: 'size', name: T('Maze size', 'Doolhofgrootte'), desc: T('Rows and columns more or fewer than the difficulty.', 'Rijen en kolommen meer of minder dan de moeilijkheid.'), min: -2, max: 2, step: 1, def: 0, restart: true, fmt: (v) => (v > 0 ? '+' + v : String(v)) },
    { key: 'dens', name: T('Corridors', 'Gangen'), desc: T('How many runs are carved: more makes a busier maze with more floor.', 'Hoeveel gangen er worden uitgehakt: meer geeft een drukker doolhof met meer vloer.'), min: 0.4, max: 2, step: 0.1, def: 1, restart: true, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'limit', name: T('Move limit', 'Zettenlimiet'), desc: T('At most this many rolls, or no limit.', 'Hoogstens zoveel keer rollen, of geen limiet.'), min: 0, max: 80, step: 1, def: 0, restart: true, fmt: (v) => (v ? String(v) : T('None', 'Geen')) },
    { key: 'speed', name: T('Rolling speed', 'Rolsnelheid'), desc: T('How fast the ball rolls.', 'Hoe snel de bal rolt.'), min: 0.5, max: 2.5, step: 0.1, def: 1, feel: true, fmt: (v) => Math.round(v * 100) + '%' },
  ];

  /* ---------- look ---------- */
  const K = '#231F2A';
  const PAINTS = ['var(--p-pink)', 'var(--p-teal)', 'var(--p-orange)', 'var(--p-purple)', 'var(--p-green)', 'var(--p-blue)', 'var(--p-red)'];
  const css = `
  .pr { display: flex; flex-direction: column; align-items: center; gap: 10px; width: 100%; }
  .pr-board { --pr-sh: var(--ill-shadow); position: relative; width: min(100%, var(--pr-w)); box-sizing: border-box; border: 2px solid var(--ill-ink); border-radius: 14px; overflow: hidden;
    background: var(--pr-wall); box-shadow: 0 4px 0 var(--pr-sh); touch-action: none; user-select: none; -webkit-user-select: none; cursor: pointer;
    --pr-wall: color-mix(in srgb, var(--p-navy) 88%, var(--p-purple)); }
  [data-theme="dark"] .pr-board { --pr-sh: rgba(0, 0, 0, .55); }
  .pr-grid { display: grid; width: 100%; }
  .pr-c { aspect-ratio: 1; box-sizing: border-box; }
  .pr-c.w { background: var(--pr-wall); box-shadow: inset 0 -3px 0 rgba(0, 0, 0, .28), inset 0 2px 0 rgba(255, 255, 255, .1); }
  .pr-c.f { background: var(--p-paper); box-shadow: inset 0 0 0 .5px rgba(35, 31, 42, .14), inset 0 3px 0 rgba(35, 31, 42, .12); transition: background .18s var(--dl, 0ms); }
  .pr-c.f.p { background: repeating-linear-gradient(135deg, transparent 0 5px, rgba(255, 255, 255, .22) 5px 7px), var(--paint); }
  .pr-c.f.hx { box-shadow: inset 0 0 0 3px var(--ill-ink), inset 0 0 0 5px var(--p-yellow); }
  .pr-ball { position: absolute; left: 0; top: 0; width: calc(100% / var(--w)); aspect-ratio: 1; pointer-events: none; z-index: 2;
    transform: translate(calc(var(--x) * 100%), calc(var(--y) * 100%)); transition: transform var(--t, .2s) cubic-bezier(.35, .05, .55, 1); }
  .pr-ball i { position: absolute; inset: 14%; border-radius: 50%; border: 2px solid var(--ill-ink); background: radial-gradient(circle at 34% 30%, rgba(255, 255, 255, .85) 0 12%, transparent 13%), var(--paint);
    box-shadow: inset 0 -3px 0 rgba(0, 0, 0, .25), 0 2px 0 rgba(0, 0, 0, .3); }
  .pr-ball.bump i { animation: pr-bump .18s; }
  .pr-board.done .pr-c.f.p { animation: pr-pop .5s var(--wd, 0ms) both; }
  .pr-legend { margin: 0; font-size: 12.5px; color: var(--muted); text-align: center; max-width: 440px; line-height: 1.4; }
  .pr-legend.warn { color: var(--bad); font-weight: 700; }
  @keyframes pr-bump { 40% { transform: scale(.86); } }
  @keyframes pr-pop { 40% { filter: brightness(1.25); } }
  @media (prefers-reduced-motion: reduce) { .pr-ball { transition: none; } .pr-c.f { transition: none; } .pr-ball.bump i, .pr-board.done .pr-c.f.p { animation: none; } }
  `;

  App.register({
    id: 'paint-roll',
    name: T('Paint Roll', 'Verfrol'),
    cat: 'puzzle',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Roll the paint ball through the maze until every square of the floor is painted.', 'Rol de verfbal door het doolhof tot elk vakje van de vloer geverfd is.'),
    tags: 'paint roll ball maze swipe colour fill verf rollen bal doolhof vegen kleuren vullen',
    icon: '<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path d="M3.5 9.5h9v5"/><path d="M15.5 3.5v6"/><circle cx="16.5" cy="16.5" r="2.2"/><path d="M7 17h5.5"/>',
    art: (function () {
      const O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
      return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#3A78C9" ${O}/>` +
        '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
        '<ellipse cx="24" cy="41" rx="15" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
        `<path d="M8 13h22v18H8z" fill="#FBF6EA" ${O}/>` +
        `<path d="M8 13h22v7H8z" fill="#E0679A" ${O}/>` +
        `<path d="M23 20h7v11h-7z" fill="#E0679A" ${O}/>` +
        '<path d="M10 16.5h11" stroke="rgba(255,255,255,.55)" stroke-width="1.6" stroke-linecap="round"/>' +
        `<circle cx="34" cy="31" r="8" fill="#B54A78" ${O}/><circle cx="34" cy="29" r="8" fill="#E0679A" ${O}/>` +
        '<path d="M30.2 27.4a4.4 4.4 0 0 1 3.2-2.6" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>' +
        `<path d="M39 17l4-3M41 22l5-1" stroke="${K}" stroke-width="2" stroke-linecap="round"/>`;
    })(),
    help: T(`<p><b>Swipe</b> (or press an arrow key) and the paint ball rolls in that direction until it hits a wall, painting every square it rolls over. It can't stop halfway. Paint the whole floor to win.</p>
      <ul><li>You can also tap a square in the same row or column as the ball: it rolls that way.</li>
      <li>Every roll counts as a move. The bar shows the target: a route found by always heading for the nearest unpainted square.</li>
      <li>Rolling where the ball can't move costs nothing.</li></ul>
      <p><b>Undo</b> takes the last roll back (its paint too). <b>Hint</b> rolls the ball once towards the nearest unpainted square.</p>`,
    `<p><b>Veeg</b> (of druk op een pijltjestoets) en de verfbal rolt die kant op tot hij tegen een muur stuit, en verft elk vakje waar hij overheen rolt. Halverwege stoppen kan niet. Verf de hele vloer om te winnen.</p>
      <ul><li>Je kunt ook tikken op een vakje in dezelfde rij of kolom als de bal: hij rolt die kant op.</li>
      <li>Elke keer rollen telt als een zet. De balk toont het doel: een route die steeds naar het dichtstbijzijnde ongeverfde vakje gaat.</li>
      <li>Rollen waar de bal niet heen kan kost niets.</li></ul>
      <p><b>Ongedaan maken</b> neemt de laatste rol terug (met de verf). <b>Hint</b> rolt de bal één keer richting het dichtstbijzijnde ongeverfde vakje.</p>`),
    controls: [
      { keys: 'Arrows', pad: 'dpad', touch: T('Swipe', 'Vegen'), do: T('Roll the ball', 'Bal laten rollen') },
      { touch: T('Tap a square in line with the ball', 'Tik op een vakje in lijn met de bal'), do: T('Roll towards it', 'Die kant op rollen') },
      { keys: 'Ctrl+Z', pad: 'LB', touch: T('Tap the Undo button', 'Tik op Ongedaan maken'), do: T('Undo', 'Ongedaan maken') },
      { keys: 'H', pad: 'RB', touch: T('Tap the Hint button', 'Tik op Hint'), do: T('Hint', 'Hint') },
    ],
    tutorial: {
      options: { lvl: 'easy' },
      seed: 2026,
      steps: [
        { target: '.pr-ball', text: T('This is the paint ball. It paints every square it rolls over.', 'Dit is de verfbal. Hij verft elk vakje waar hij overheen rolt.') },
        { target: '.pr-board', waitFor: 'roll', text: T('Swipe in any direction (or press an arrow key). The ball rolls until it hits a wall.', 'Veeg een kant op (of druk op een pijltjestoets). De bal rolt tot hij tegen een muur stuit.') },
        { target: '.pr-board', text: T('Paint the whole floor to win. Stuck? Undo takes a roll back.', 'Verf de hele vloer om te winnen. Vast? Ongedaan maken neemt een rol terug.') },
      ],
    },
    score: { unit: 'moves', better: 'min' },
    daily: true,
    zen: { hide: ['time'] },
    undo: true,
    hints: { cost: T('Costs a star', 'Kost een ster') },
    tune: TUNE,
    css,
    bestLabel: (rec) => { const w = rec.get('stat:wins', 0); return w ? T(w + ' painted', w + ' geverfd') : null; },
    levels: {
      count: LEVELS.length,
      get: (k) => paintLevel(LEVELS[k - 1]),
      endless: (k) => paintLevel(endlessLevel(k)),
      worlds: [[T('First coat', 'Eerste laag'), 1], [T('Hallways', 'Gangen'), 11], [T('Studio', 'Atelier'), 21], [T('Gallery', 'Galerie'), 31], [T('Mural', 'Muurschildering'), 41], [T('Masterpiece', 'Meesterwerk'), 51]],
    },
    achievements: [
      { id: 'tidy', name: T('Tidy painter', 'Nette schilder'), desc: T('Paint a Hard or Expert maze in fewer rolls than the target, without hints.', 'Verf een Moeilijk of Expert-doolhof in minder rollen dan het doel, zonder hints.'), icon: 'starFill', test: (e) => e.win && !e.hints && e.data && e.data.floor >= 50 && e.score < e.data.par },
      { id: 'big', name: T('Big canvas', 'Groot doek'), desc: T('Paint a maze with 80 floor squares or more.', 'Verf een doolhof met 80 vloervakjes of meer.'), icon: 'crown', test: (e) => e.win && e.data && e.data.floor >= 80 },
      { id: 'quick', name: T('Quick brush', 'Snelle kwast'), desc: T('Paint a Normal or bigger maze within 30 seconds.', 'Verf een Normaal of groter doolhof binnen 30 seconden.'), icon: 'bolt', test: (e) => e.win && e.data && e.data.floor >= 30 && e.data.time <= 30 },
      { id: 'w50', name: T('House painter', 'Huisschilder'), desc: T('Paint 50 mazes.', 'Verf 50 doolhoven.'), icon: 'trophy', test: () => App.records('paint-roll').get('stat:wins', 0) >= 50 },
    ],

    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const lvl = isLevel ? null : ctx.option('lvl', 'normal');
      const base = LVL[lvl] || LVL.normal;
      const W0 = isLevel ? ctx.option('w', 9) : Math.max(5, Math.min(14, base[0] + ctx.tune('size')));
      const H0 = isLevel ? ctx.option('h', 10) : Math.max(5, Math.min(16, base[1] + ctx.tune('size')));
      const dens = isLevel ? ctx.option('dens', 1) : base[2] * ctx.tune('dens');
      const limit = isLevel || ctx.zen ? 0 : ctx.tune('limit');
      const reduced = App.reducedMotion();
      const paint = PAINTS[(isLevel ? ctx.session.level : ctx.rand(PAINTS.length)) % PAINTS.length];

      /* ---------- the maze: resume a saved one made with the same values, or make one from the seed ---------- */
      const tk = [W0, H0, dens, isLevel ? ctx.session.level : lvl].join();
      let st = ctx.load();
      const okSave = st && st.v === 1 && st.tk === tk && Array.isArray(st.f) && st.W > 2 && st.H > 2 && st.f.length === st.W * st.H && Array.isArray(st.painted) && st.painted.length === st.f.length;
      if (!okSave) {
        const mz = makeMaze(ctx.rng, W0, H0, dens);
        const painted = new Array(mz.f.length).fill(0);
        painted[mz.start] = 1;
        st = { v: 1, tk, W: mz.W, H: mz.H, f: mz.f, start: mz.start, pos: mz.start, painted, floor: mz.floor, par: Math.max(1, greedy(mz.f, mz.W, mz.start)), moves: 0, hints: 0, time: 0 };
      }
      const W = st.W, f = st.f, painted = st.painted, home = stopGraph(f, W, st.start).home;
      let done = false, busy = 0, queued = null, warned = false;
      const undo = [];
      const left = () => { let n = 0; for (let i = 0; i < f.length; i++) if (f[i] && !painted[i]) n++; return n; };

      const bar = ctx.bar([
        { key: 'moves', label: limit ? T('Rolls / max', 'Rollen / max') : T('Rolls', 'Rollen'), value: 0, hl: true },
        { key: 'par', label: T('Target', 'Doel'), value: st.par },
        { key: 'paint', label: T('Paint', 'Verf'), value: '' },
        { key: 'time', label: T('Time', 'Tijd'), value: ctx.fmtTime(st.time) },
      ]);
      const timer = ctx.timer((s) => bar.set('time', ctx.fmtTime(s)));
      timer.reset(st.time);

      const grid = h('div', { class: 'pr-grid', style: { gridTemplateColumns: `repeat(${W}, 1fr)` } });
      const cells = f.map((x, i) => { const el = h('div', { class: 'pr-c ' + (x ? 'f' : 'w'), dataset: { i } }); grid.appendChild(el); return el; });
      const ball = h('div', { class: 'pr-ball', 'aria-hidden': 'true' }, h('i'));
      const board = h('div', { class: 'pr-board', role: 'application', tabindex: '0', style: { '--w': W, '--paint': paint, '--pr-w': Math.min(520, W * 44) + 'px' } }, grid, ball);
      const legend = h('p', { class: 'pr-legend', 'aria-live': 'polite' });

      function place(p, ms) {
        ball.style.setProperty('--t', ms + 'ms');
        ball.style.setProperty('--x', p % W); ball.style.setProperty('--y', (p / W) | 0);
      }
      let hx = -1;
      function render() {
        cells.forEach((el, i) => { if (f[i]) { el.classList.toggle('p', !!painted[i]); el.classList.toggle('hx', i === hx); } });
        const total = st.floor, done2 = total - left();
        bar.set('moves', limit ? st.moves + ' / ' + limit : st.moves);
        bar.set('paint', Math.floor((done2 / total) * 100) + '%');
        board.setAttribute('aria-label', T(`Maze, ${done2} of ${total} squares painted. Use the arrow keys to roll the ball.`, `Doolhof, ${done2} van de ${total} vakjes geverfd. Gebruik de pijltjestoetsen om de bal te laten rollen.`));
        const stuck = !done && !home.has(st.pos);
        legend.classList.toggle('warn', stuck);
        legend.textContent = stuck ? T('The ball can’t get back from here. Undo the last roll.', 'Vanaf hier kan de bal niet meer terug. Maak de laatste rol ongedaan.') : T('Swipe or use the arrow keys. The ball only stops at a wall.', 'Veeg of gebruik de pijltjestoetsen. De bal stopt pas bij een muur.');
        if (stuck && !warned) { warned = true; ctx.toast(T('No way back: undo the last roll.', 'Geen weg terug: maak de laatste rol ongedaan.')); }
        ctx.canUndo(undo.length > 0 && !done);
        ctx.canHint(!done);
      }
      const persist = () => { st.time = timer.get(); if (!done) ctx.save(st); };

      const per = () => (reduced ? 0 : 55 / ctx.tune('speed'));
      /** Rolls the ball in direction d; false when it can't move that way. */
      function go(d, why) {
        if (done) return false;
        if (busy) { queued = d; return true; }
        const rr = roll(f, W, st.pos, d);
        if (!rr.path.length) {
          if (!reduced) { ball.classList.remove('bump'); void ball.offsetWidth; ball.classList.add('bump'); }
          ctx.tone(150, 0.05, 'square', 0.015);
          return false;
        }
        timer.start();
        hx = -1;
        const fresh = rr.path.filter((x) => !painted[x]), t = per();
        rr.path.forEach((x, k) => { cells[x].style.setProperty('--dl', Math.round(k * t) + 'ms'); });
        fresh.forEach((x) => { painted[x] = 1; });
        undo.push({ from: st.pos, fresh });
        st.pos = rr.end;
        st.moves++;
        if (why === 'hint') st.hints++;
        ctx.tutorialStep('roll');
        const ms = Math.round(rr.path.length * t + (reduced ? 0 : 60));
        place(st.pos, ms);
        ctx.tone(300 + Math.min(12, fresh.length) * 40, 0.06, 'triangle', fresh.length ? 0.04 : 0.02);
        render();
        persist();
        busy = 1;
        ctx.timeout(() => {
          busy = 0;
          if (!left()) win();
          else if (limit && st.moves >= limit) lose();
          else if (queued != null) { const q = queued; queued = null; go(q); }
        }, ms);
        return true;
      }
      ctx.onUndo(() => {
        if (done || busy) return;
        const u = undo.pop();
        if (!u) return;
        u.fresh.forEach((x) => { painted[x] = 0; cells[x].style.setProperty('--dl', '0ms'); });
        st.pos = u.from;
        place(st.pos, reduced ? 0 : 120);
        ctx.tone(380, 0.05, 'sine', 0.03);
        render(); persist();
      });
      ctx.onHint(() => {
        if (done || busy) return false;
        const dirs = toNew(f, W, st.pos, painted);
        if (!dirs) return false;
        return go(dirs[0], 'hint');
      });

      const data = () => ({ par: st.par, floor: st.floor, time: timer.get(), moves: st.moves });
      function win() {
        if (done) return;
        done = true; timer.stop();
        ctx.clearSave();
        ctx.setStat('wins', ctx.stat('wins', 0) + 1);
        const sr = (st.start / W) | 0, sc = st.start % W;
        cells.forEach((el, i) => { if (f[i]) el.style.setProperty('--wd', (Math.abs(((i / W) | 0) - sr) + Math.abs((i % W) - sc)) * 30 + 'ms'); });
        board.classList.add('done');
        render();
        [523, 659, 784, 1047].forEach((fq, k) => ctx.timeout(() => ctx.tone(fq, 0.12, 'triangle', 0.05), k * 90));
        ctx.vibrate(30);
        const m = st.moves, par = st.par;
        ctx.timeout(() => ctx.finish({
          win: true, score: m, hints: st.hints, data: data(),
          title: T('All painted', 'Alles geverfd'),
          text: m <= par ? T(`${m} rolls: on target or better. Neat work!`, `${m} keer rollen: binnen het doel. Keurig werk!`) : T(`Painted in ${m} rolls. The target was ${par}.`, `Geverfd in ${m} keer rollen. Het doel was ${par}.`),
          stats: [[T('Rolls', 'Rollen'), m], [T('Target', 'Doel'), par], [T('Squares', 'Vakjes'), st.floor], [T('Time', 'Tijd'), ctx.fmtTime(timer.get())]],
        }), reduced ? 300 : 900);
      }
      function lose() {
        if (done) return;
        done = true; timer.stop();
        ctx.clearSave();
        render();
        const l = left();
        ctx.finish({ win: false, score: st.moves, hints: st.hints, data: data(), title: T('Out of rolls', 'Rollen op'),
          text: T(`You had ${limit} rolls; ${l} ${l === 1 ? 'square was' : 'squares were'} still bare.`, `Je had ${limit} keer rollen; nog ${l} ${l === 1 ? 'vakje was' : 'vakjes waren'} kaal.`),
          stats: [[T('Rolls', 'Rollen'), st.moves], [T('Target', 'Doel'), st.par]] });
      }

      /* ---------- input: swipe, tap in line with the ball, arrow keys and the d-pad ---------- */
      const DIRS = { up: 0, right: 1, down: 2, left: 3 };
      ctx.swipe(board, (dir, e) => {
        if (dir) { go(DIRS[dir]); return; }
        const el = e && e.target && e.target.closest && e.target.closest('.pr-c');
        if (!el) return;
        const i = +el.dataset.i, r = (i / W) | 0, c = i % W, br = (st.pos / W) | 0, bc = st.pos % W;
        if (r === br && c !== bc) go(c > bc ? 1 : 3);
        else if (c === bc && r !== br) go(r > br ? 2 : 0);
      });
      ['up', 'right', 'down', 'left'].forEach((dir) => ctx.input.on(dir, (a) => {
        if (done) return false;
        if (a.event) a.event.preventDefault();
        go(DIRS[dir]);
        return true;
      }));

      const newBtn = isLevel || ctx.locked ? null : ctx.btn(T('New maze', 'Nieuw doolhof'), () => { ctx.clearSave(); ctx.restart(); }, 'ghost', 'restart');
      const seg = isLevel ? null : ctx.optionSeg('lvl', LVL_SEG, 'normal');
      root.append(bar, h('div', { class: 'pr' }, board, legend), seg || newBtn ? h('div', { class: 'g-row' }, seg, newBtn) : '');
      place(st.pos, 0);
      render();
      if (st.moves) timer.start();
      persist();
    },
  });

  /* For tests: the maze maker (tests/paint-roll.spec.mjs). */
  App.paintRoll = { makeMaze, roll, stopGraph, greedy, toNew };
})(window.App);
