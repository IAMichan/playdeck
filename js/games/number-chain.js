/* Number Chain: drag a path through touching tiles (also diagonally). The first two must be equal, after that every
   next tile is equal to or double the one before. The whole chain melts into its last tile: the sum, rounded up to a
   power of two. The tiles above fall down and new ones drop in from the top. Values are stored as powers of two
   (1 = 2, 2 = 4 …). New tiles come from a stream drawn from the seed, one draw per tile, so the same seed and the same
   moves give the same tiles (daily, duels, levels), also after resuming. */
(function (App) {
  'use strict';
  const T = App.T;

  /** True when b may follow a in a chain at position k (k = index of b). */
  const follows = (a, b, k) => (k === 1 ? a === b : b === a || b === a + 1);
  const adj = (C, i, j) => i !== j && Math.abs((i % C) - (j % C)) <= 1 && Math.abs(Math.floor(i / C) - Math.floor(j / C)) <= 1;
  /** The power of two a chain of exponents melts into: the sum, rounded up. */
  const result = (es) => Math.ceil(Math.log2(es.reduce((s, e) => s + 2 ** e, 0)) - 1e-9);
  /** Is the chain (cell indexes) valid on this grid? */
  function valid(grid, C, chain) {
    if (chain.length < 2 || new Set(chain).size !== chain.length) return false;
    for (let k = 1; k < chain.length; k++) if (!adj(C, chain[k - 1], chain[k]) || !follows(grid[chain[k - 1]], grid[chain[k]], k)) return false;
    return true;
  }
  /** Any move left: two equal tiles that touch. */
  function canMove(grid, C) {
    for (let i = 0; i < grid.length; i++) for (let j = i + 1; j < grid.length; j++) if (grid[i] === grid[j] && adj(C, i, j)) return true;
    return false;
  }
  /** Pulls the tiles down in every column after the chain cells (except the last) are emptied; empty = 0. Returns moves [from, to]. */
  function fall(grid, C) {
    const R = grid.length / C, moves = [];
    for (let c = 0; c < C; c++) {
      let w = R - 1;
      for (let r = R - 1; r >= 0; r--) {
        const i = r * C + c;
        if (!grid[i]) continue;
        if (r !== w) { grid[w * C + c] = grid[i]; grid[i] = 0; moves.push([i, w * C + c]); }
        w--;
      }
    }
    return moves;
  }
  App.numberChainRules = { follows, adj, result, valid, canMove, fall };

  const sv = (tag, attrs) => { const el = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v)); return el; };
  const fmt = (e) => { const v = 2 ** e; return v >= 1e6 ? Math.round(v / 1048576) + 'M' : v >= 1e4 ? Math.round(v / 1024) + 'K' : String(v); };

  /* Levels: make a tile within a number of moves; stars for fewer moves. */
  // [power of two to make, moves]: about twice what a computer player that sees every chain needs
  const LV = [[7, 10], [7, 8], [8, 16], [8, 13], [8, 11], [9, 30], [9, 26], [9, 22], [10, 50], [10, 44],
    [10, 38], [10, 34], [11, 70], [11, 62], [11, 56], [11, 50], [12, 90], [12, 80], [12, 72], [13, 110]];
  function ncLevel(e, max) {
    const t3 = Math.max(2, Math.round(max * 0.6)), t2 = Math.max(3, Math.round(max * 0.8));
    return {
      options: { goal: e, moves: max },
      goal: T('Make ' + fmt(e) + ' within ' + max + ' moves', 'Maak ' + fmt(e) + ' binnen ' + max + ' zetten'),
      stars: (res) => { const m = (res.data && res.data.moves) || 1e9; return m <= t3 ? 3 : m <= t2 ? 2 : 1; },
      starsText: T('Stars: 3★ ≤ ' + t3 + ' moves · 2★ ≤ ' + t2 + ' moves', 'Sterren: 3★ ≤ ' + t3 + ' zetten · 2★ ≤ ' + t2 + ' zetten'),
    };
  }
  /* Endless: 4096 or 8192, the moves allowed dropping from 1.3× towards 1.05× of what a steady player needs. */
  function ncEndless(k) {
    const G = App.levels, e = G.cycle(k, [12, 13, 12]), need = e === 12 ? 80 : 105;
    return ncLevel(e, Math.round(need * G.grow(k, 1.3, 1.05, 30)));
  }

  const TUNE = [
    { key: 'moves', name: T('Moves', 'Zetten'), desc: T('How many moves a free game has.', 'Hoeveel zetten een vrij spel heeft.'), min: 10, max: 80, step: 5, def: 30 },
    { key: 'bonus', name: T('Bonus move from', 'Extra zet vanaf'), desc: T('How long a chain must be to give a move back.', 'Hoe lang een ketting moet zijn om een zet terug te geven.'), min: 3, max: 12, step: 1, def: 7 },
    { key: 'spread', name: T('Kinds of new tiles', 'Soorten nieuwe tegels'), desc: T('How many different numbers drop in.', 'Hoeveel verschillende getallen er binnenvallen.'), min: 2, max: 5, step: 1, def: 4 },
    { key: 'cols', name: T('Columns', 'Kolommen'), min: 4, max: 6, step: 1, def: 5, restart: true },
    { key: 'rows', name: T('Rows', 'Rijen'), min: 5, max: 8, step: 1, def: 7, restart: true },
    { key: 'speed', name: T('Fall speed', 'Valsnelheid'), desc: T('How fast the tiles fall on screen.', 'Hoe snel de tegels op het scherm vallen.'), min: 0.5, max: 2, step: 0.1, def: 1, feel: true, fmt: (v) => Math.round(v * 100) + '%' },
  ];

  const css = `
  .nc { width: min(100%, 420px); display: flex; flex-direction: column; gap: 10px; }
  .nc-board { --nc-sh: var(--ill-shadow); position: relative; padding: 8px; border: 2px solid var(--ill-ink); border-radius: 20px; box-shadow: 0 4px 0 var(--nc-sh);
    background: color-mix(in srgb, var(--p-blue) 18%, var(--surface-2)); touch-action: none; user-select: none; -webkit-user-select: none; }
  [data-theme="dark"] .nc-board { --nc-sh: rgba(0, 0, 0, .55); }
  .nc-field { position: relative; container-type: inline-size; }
  .nc-bg, .nc-cells { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(var(--C), 1fr); grid-template-rows: repeat(var(--R), 1fr); }
  .nc-bg i { margin: 6%; border-radius: 22%; background: color-mix(in srgb, var(--ink) 7%, transparent); }
  .nc-cells { z-index: 5; }
  .nc-c { padding: 0; border: 0; background: none; border-radius: 22%; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .nc-c:focus-visible { outline: none; }
  .nc-layer { position: absolute; inset: 0; overflow: hidden; border-radius: 12px; }
  .nc-t { position: absolute; left: calc(var(--x) * 100% / var(--C)); top: calc(var(--y) * 100% / var(--R)); width: calc(100% / var(--C)); height: calc(100% / var(--R)); transition: top var(--nc-fall, .2s) cubic-bezier(.5, 0, .75, 1.3), left .16s var(--ease), opacity .16s, transform .16s; z-index: 1; }
  .nc-t b { position: absolute; inset: 6% 6% 10%; display: grid; place-items: center; border-radius: 22%; background: var(--c); color: var(--fg, var(--ill-ink)); border: 2px solid var(--ill-ink); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .16), 0 3px 0 var(--ill-ink);
    font: 900 calc(38cqw / var(--C)) / 1 var(--round); letter-spacing: -.03em; font-variant-numeric: tabular-nums; transition: transform .12s var(--ease); }
  .nc-t b::before { content: ""; position: absolute; left: 12%; top: 9%; width: 26%; height: 10%; border-radius: 99px; background: rgba(255, 255, 255, .55); }
  .nc-t.d3 b { font-size: calc(31cqw / var(--C)); } .nc-t.d4 b { font-size: calc(24cqw / var(--C)); }
  .nc-t.sel { z-index: 3; } .nc-t.sel b { transform: translateY(-3px) scale(1.06); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .16), 0 5px 0 var(--ill-ink), 0 0 0 4px var(--p-yellow); }
  .nc-t.last b { box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .16), 0 5px 0 var(--ill-ink), 0 0 0 4px var(--p-yellow), 0 0 0 7px var(--ill-ink); }
  .nc-t.suck { opacity: 0; transform: scale(.5); z-index: 2; }
  .nc-t.pop b { animation: nc-pop .34s var(--ease) both; }
  .nc-t.new b { animation: nc-in .25s var(--ease) both; }
  @keyframes nc-pop { 0% { transform: scale(.5); } 55% { transform: scale(1.2); } 100% { transform: scale(1); } }
  @keyframes nc-in { 0% { transform: scale(.85); } 100% { transform: scale(1); } }
  .nc-line { position: absolute; inset: 0; z-index: 4; pointer-events: none; width: 100%; height: 100%; overflow: visible; }
  .nc-line .a { fill: none; stroke: var(--ill-ink); stroke-width: .2; stroke-linecap: round; stroke-linejoin: round; }
  .nc-line .b { fill: none; stroke: var(--p-yellow); stroke-width: .1; stroke-linecap: round; stroke-linejoin: round; }
  .nc-sum { display: flex; justify-content: center; align-items: center; gap: 8px; min-height: 34px; font: 800 15px var(--round); color: var(--ink); }
  .nc-sum .chip { padding: 4px 12px; border: 2px solid var(--ill-ink); border-radius: 99px; background: var(--p-yellow); color: var(--ill-ink); box-shadow: 0 2px 0 var(--ill-ink); font-variant-numeric: tabular-nums; }
  .nc-sum .muted { color: var(--muted); font: 600 13px var(--font); }
  .nc-float { position: absolute; z-index: 6; pointer-events: none; transform: translate(-50%, -50%); font: 900 18px / 1 var(--round); background: var(--p-yellow); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 99px; padding: 3px 9px; box-shadow: 0 2px 0 var(--ill-ink); animation: nc-float .9s var(--ease) both; white-space: nowrap; }
  @keyframes nc-float { 0% { transform: translate(-50%, -20%) scale(.6); opacity: 0; } 20% { transform: translate(-50%, -70%) scale(1.05); opacity: 1; } 75% { opacity: 1; } 100% { transform: translate(-50%, -170%); opacity: 0; } }
  .nc-goal { font-size: 13px; color: var(--muted); text-align: center; margin: 0; }
  .nc-goal b { color: var(--ink); }
  .nc-board .overlay { z-index: 8; border-radius: inherit; cursor: default; }
  .nc-k1 { --c: var(--p-paper); } .nc-k2 { --c: var(--p-yellow); } .nc-k3 { --c: var(--p-orange); } .nc-k4 { --c: var(--p-pink); }
  .nc-k5 { --c: var(--p-teal); } .nc-k6 { --c: var(--p-green); } .nc-k7 { --c: var(--p-blue); --fg: var(--p-paper); } .nc-k8 { --c: var(--p-purple); --fg: var(--p-paper); }
  .nc-k9 { --c: var(--p-red); --fg: var(--p-paper); } .nc-k10 { --c: var(--p-navy); --fg: var(--p-yellow); } .nc-k11 { --c: var(--ill-ink); --fg: var(--p-yellow); }
  .nc-k12 { --c: color-mix(in srgb, var(--p-wood) 55%, var(--p-cream)); } .nc-k13 { --c: var(--p-felt); --fg: var(--p-paper); } .nc-k14 { --c: var(--p-wood-d); --fg: var(--p-paper); }
  .nc-k11 b::after, .nc-k12 b::after, .nc-k13 b::after, .nc-k14 b::after { content: ""; position: absolute; inset: 3px; border-radius: 18%; border: 1.5px dashed currentColor; opacity: .55; }
  @media (prefers-reduced-motion: reduce) { .nc-t, .nc-t b { transition: none; } .nc-t b, .nc-float { animation: none !important; } }
  `;

  const icon = '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><path d="M8 8l8 8M17.5 10v4"/>';
  const K = '#231F2A', O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
  const tile = (x, y, fill, d) => `<rect x="${x}" y="${y + 2.4}" width="13" height="13" rx="3.4" fill="${K}" ${O}/><rect x="${x}" y="${y}" width="13" height="13" rx="3.4" fill="${fill}" ${O}/>` +
    `<path d="M${x + 2.6} ${y + 2.8}h3.4" stroke="rgba(255,255,255,.7)" stroke-width="1.6" stroke-linecap="round"/>` +
    `<text x="${x + 6.5}" y="${y + 9.8}" text-anchor="middle" font-family="Nunito, ui-rounded, sans-serif" font-weight="900" font-size="${d.length > 1 ? 7.2 : 8.6}" fill="${K}">${d}</text>`;
  const art = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#3A78C9" ${O}/>` +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
    '<ellipse cx="24" cy="42" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
    tile(6, 6, '#FBF6EA', '2') + tile(6, 23, '#FBF6EA', '2') + tile(26, 14, '#F2C641', '4') + tile(27, 31, '#EE8E33', '8') +
    `<path d="M12.5 12.5v17L32.5 20.5l1 17" fill="none" stroke="${K}" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    '<path d="M12.5 12.5v17L32.5 20.5l1 17" fill="none" stroke="#F2C641" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';

  App.register({
    id: 'number-chain',
    name: T('Number Chain', 'Getallenketting'),
    cat: 'puzzle',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Drag a chain through equal and double numbers and melt it into one big tile.', 'Trek een ketting langs gelijke en dubbele getallen en smelt hem samen tot één grote tegel.'),
    tags: 'numbers chain merge drag powers of two getallen ketting samensmelten slepen machten van twee 2048',
    icon,
    art,
    help: T(`<p>Drag a chain through tiles that touch, also diagonally. Start with <b>two equal</b> tiles; after that, every next tile is <b>equal or double</b> the one before (2, 2, 4, 4, 8 …).</p>
      <p>Let go and the chain melts into its <b>last tile</b>: the sum, rounded up to the next number in the row 2, 4, 8, 16 … The tiles above fall down and new ones drop in. Every new tile scores its value.</p>
      <p>You have a limited number of <b>moves</b>. A long chain gives a move back. The game ends when the moves run out or no two equal tiles touch anymore.</p>
      <p>No dragging? Tap the tiles one by one and tap the last one again to melt the chain.</p>`,
    `<p>Trek een ketting langs tegels die elkaar raken, ook schuin. Begin met <b>twee gelijke</b> tegels; daarna is elke volgende tegel <b>gelijk of het dubbele</b> van de vorige (2, 2, 4, 4, 8 …).</p>
      <p>Laat los en de ketting smelt samen in zijn <b>laatste tegel</b>: de som, naar boven afgerond op het volgende getal uit de rij 2, 4, 8, 16 … De tegels erboven vallen naar beneden en er vallen nieuwe in. Elke nieuwe tegel levert zijn waarde aan punten op.</p>
      <p>Je hebt een beperkt aantal <b>zetten</b>. Een lange ketting geeft een zet terug. Het spel is voorbij als de zetten op zijn of er geen twee gelijke tegels meer naast elkaar liggen.</p>
      <p>Liever niet slepen? Tik de tegels een voor een aan en tik nog eens op de laatste om de ketting samen te smelten.</p>`),
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a tile', 'Kies een tegel') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Drag over the tiles', 'Sleep over de tegels'), do: T('Add a tile, or melt the chain on its last tile', 'Tegel toevoegen, of de ketting samensmelten op de laatste tegel') },
      { keys: 'Backspace', pad: 'X', touch: T('Drag back', 'Terugslepen'), do: T('Take the last tile off the chain', 'Laatste tegel van de ketting halen') },
      { keys: 'Escape', pad: 'B', do: T('Drop the chain', 'Ketting loslaten') },
    ],
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + App.fmtNum(v) : null; },
    achievements: [
      { id: 'k1', name: T('Kilo', 'Kilo'), desc: T('Make a 1024 tile.', 'Maak een tegel van 1024.'), icon: 'star', test: (e) => e.data && e.data.top >= 10 },
      { id: 'k4', name: T('Big number', 'Groot getal'), desc: T('Make a 4096 tile.', 'Maak een tegel van 4096.'), icon: 'trophy', test: (e) => e.data && e.data.top >= 12 },
      { id: 'long', name: T('Long chain', 'Lange ketting'), desc: T('Melt a chain of 10 tiles.', 'Smelt een ketting van 10 tegels samen.'), icon: 'bolt', test: (e) => e.data && e.data.longest >= 10 },
      { id: 'p10k', name: T('Ten thousand', 'Tienduizend'), desc: T('Score 10,000 points in a free game.', 'Haal 10.000 punten in een vrij spel.'), icon: 'crown', test: (e) => e.mode !== 'level' && e.score >= 10000 },
    ],
    levels: {
      count: LV.length,
      worlds: [[T('First chains', 'Eerste kettingen'), 1], [T('Into the hundreds', 'De honderden in'), 8], [T('Thousands', 'Duizenden'), 14]],
      get: (n) => { const L = LV[n - 1] || LV[0]; return ncLevel(L[0], L[1]); },
      endless: (k) => ncEndless(k),
    },
    tune: TUNE,
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const C = ctx.tune('cols'), R = ctx.tune('rows'), N = C * R;
      const goal = isLevel ? Math.max(3, Math.min(16, +ctx.option('goal', 8) || 8)) : 10; // free play: 1024
      const maxMoves = isLevel ? Math.max(1, +ctx.option('moves', 20) || 20) : ctx.tune('moves');
      const reduced = App.reducedMotion();
      const fallMs = () => (reduced ? 0 : Math.round(200 / ctx.tune('speed')));

      /* ---------- state ---------- */
      const saved = ctx.load();
      const fresh = !(saved && saved.v === 1 && saved.C === C && Array.isArray(saved.grid) && saved.grid.length === N && saved.max === maxMoves);
      const st = fresh ? { v: 1, C, max: maxMoves, seed: ctx.seed, grid: new Array(N).fill(0), k: 0, score: 0, moves: 0, left: maxMoves, top: 0, longest: 0, bonus: 0 } : saved;
      const stream = App.makeRng(st.seed >>> 0), draws = [];
      const draw = (i) => { while (draws.length <= i) draws.push(stream.next()); return draws[i]; };
      /** The next new tile: from the base number up, small ones most; the base rises once big tiles appear. */
      function spawn() {
        const x = draw(st.k++), n = ctx.tune('spread'), base = 1 + Math.max(0, (st.top || 0) - 9);
        const w = [6, 5, 3, 2, 1].slice(0, n), tot = w.reduce((a, b) => a + b, 0);
        let t = x * tot;
        for (let j = 0; j < n; j++) { t -= w[j]; if (t < 0) return base + j; }
        return base;
      }
      if (fresh) {
        for (let i = 0; i < N; i++) st.grid[i] = spawn();
        // make sure there is a first move
        if (!canMove(st.grid, C)) st.grid[1] = st.grid[0];
        st.top = Math.max(...st.grid);
      }
      let ids = st.grid.map((_, i) => i + 1), nextId = N + 1; // tile identity for the animations

      /* ---------- view ---------- */
      const best = isLevel ? 0 : ctx.best('score') || 0;
      const bar = ctx.bar([
        { key: 'score', label: T('Score', 'Score'), value: 0, hl: true },
        { key: 'left', label: isLevel ? T('Moves', 'Zetten') : T('Moves left', 'Zetten over'), value: maxMoves },
        isLevel ? { key: 'top', label: T('Biggest', 'Grootste'), value: 2 } : { key: 'best', label: T('Best', 'Record'), value: best ? App.fmtNum(best) : '–' },
      ]);
      const field = h('div', { class: 'nc-field', style: { aspectRatio: C + ' / ' + R, '--C': C, '--R': R } });
      const bg = h('div', { class: 'nc-bg', 'aria-hidden': 'true' }, Array.from({ length: N }, () => h('i')));
      const layer = h('div', { class: 'nc-layer', 'aria-hidden': 'true' });
      const line = sv('svg', { class: 'nc-line', viewBox: '0 0 ' + C + ' ' + R, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
      const cells = h('div', { class: 'nc-cells', role: 'group', 'aria-label': T('Number tiles', 'Getallentegels') }, Array.from({ length: N }, (_, i) => h('button', { type: 'button', class: 'nc-c', dataset: { i } })));
      field.append(bg, layer, line, cells);
      const board = h('div', { class: 'nc-board' }, field);
      const sum = h('div', { class: 'nc-sum', 'aria-live': 'polite' });
      const goalEl = h('p', { class: 'nc-goal' }, T('Goal: make ', 'Doel: maak '), h('b', null, fmt(goal)), isLevel ? T(' within ' + maxMoves + ' moves', ' binnen ' + maxMoves + ' zetten') : '');
      root.append(bar, h('div', { class: 'nc', style: { width: 'min(100%, 420px, calc((100dvh - 340px) * ' + C + ' / ' + R + ' + 20px))', minWidth: 'min(100%, 270px)' } }, goalEl, sum, board));
      const cellBtns = [...cells.children];

      let els = new Map(); // id → element
      function tileEl(id, e, i, cls) {
        const d = fmt(e).length;
        const el = h('div', { class: 'nc-t nc-k' + Math.min(14, e) + (d >= 3 ? ' d' + Math.min(4, d) : '') + (cls ? ' ' + cls : ''), style: { '--x': i % C, '--y': Math.floor(i / C) } }, h('b', null, fmt(e)));
        layer.appendChild(el);
        els.set(id, el);
        return el;
      }
      function setPos(el, i) { el.style.setProperty('--x', i % C); el.style.setProperty('--y', Math.floor(i / C)); }
      function renderAll() {
        layer.replaceChildren(); els = new Map();
        st.grid.forEach((e, i) => { if (e) tileEl(ids[i], e, i); });
        labels();
      }
      function labels() {
        cellBtns.forEach((b, i) => b.setAttribute('aria-label', T(fmt(st.grid[i]) + ', row ' + (Math.floor(i / C) + 1) + ', column ' + ((i % C) + 1), fmt(st.grid[i]) + ', rij ' + (Math.floor(i / C) + 1) + ', kolom ' + ((i % C) + 1))));
      }
      function stats() {
        bar.set('score', App.fmtNum(st.score));
        bar.set('left', isLevel ? st.moves + ' / ' + maxMoves : st.left);
        if (isLevel) bar.set('top', fmt(st.top)); else bar.set('best', App.fmtNum(Math.max(best, st.score)) || '–');
      }

      /* ---------- the chain ---------- */
      let chain = [], busy = false, over = false;
      function drawChain() {
        els.forEach((el) => el.classList.remove('sel', 'last'));
        chain.forEach((i, k) => { const el = els.get(ids[i]); if (el) el.classList.add('sel', ...(k === chain.length - 1 && chain.length > 1 ? ['last'] : [])); });
        line.replaceChildren();
        if (chain.length > 1) {
          const pts = chain.map((i) => ((i % C) + 0.5) + ',' + (Math.floor(i / C) + 0.5)).join(' ');
          line.append(sv('polyline', { class: 'a', points: pts }), sv('polyline', { class: 'b', points: pts }));
        }
        if (chain.length >= 2) {
          const r = result(chain.map((i) => st.grid[i]));
          sum.replaceChildren(h('span', { class: 'chip' }, T(chain.length + ' tiles → ' + fmt(r), chain.length + ' tegels → ' + fmt(r))), chain.length >= ctx.tune('bonus') && !isLevel ? h('span', { class: 'muted' }, T('+1 move', '+1 zet')) : '');
        } else if (chain.length === 1) sum.replaceChildren(h('span', { class: 'muted' }, T('Now a tile with the same number next to it', 'Nu een tegel met hetzelfde getal ernaast')));
        else sum.replaceChildren(h('span', { class: 'muted' }, T('Drag over equal or double numbers', 'Sleep over gelijke of dubbele getallen')));
      }
      const canAdd = (i) => chain.length && !chain.includes(i) && adj(C, chain[chain.length - 1], i) && follows(st.grid[chain[chain.length - 1]], st.grid[i], chain.length);
      function add(i) {
        chain.push(i);
        ctx.tone(330 * 2 ** (Math.min(chain.length, 14) / 12), 0.05, 'triangle', 0.03);
        drawChain();
      }
      /** A tap or Enter on a tile: start, extend, take back to it, or melt on the last tile. */
      function tapCell(i) {
        if (busy || over) return;
        if (chain.length >= 2 && chain[chain.length - 1] === i) return commit();
        if (canAdd(i)) return add(i);
        const at = chain.indexOf(i);
        if (at >= 0) { chain = chain.slice(0, at + 1); drawChain(); return; }
        chain = [i];
        ctx.sfx.tap();
        drawChain();
      }
      function cancel() { if (!chain.length) return false; chain = []; drawChain(); return true; }
      function back() { if (!chain.length) return false; chain.pop(); drawChain(); return true; }

      function float(i, text) {
        if (reduced) return;
        const el = h('div', { class: 'nc-float', style: { left: (((i % C) + 0.5) / C * 100) + '%', top: ((Math.floor(i / C) + 0.5) / R * 100) + '%' } }, text);
        field.appendChild(el);
        ctx.timeout(() => el.remove(), 950);
      }
      function commit() {
        if (!valid(st.grid, C, chain)) { cancel(); return; }
        busy = true;
        const ch = chain.slice(), last = ch[ch.length - 1], e = result(ch.map((i) => st.grid[i]));
        chain = [];
        drawChain();
        // the chain slides into its last tile
        ch.slice(0, -1).forEach((i) => { const el = els.get(ids[i]); if (el) { setPos(el, last); el.classList.add('suck'); } });
        const grid = st.grid.slice(), idg = ids.slice();
        ch.slice(0, -1).forEach((i) => { grid[i] = 0; idg[i] = 0; });
        grid[last] = e;
        const gained = 2 ** e;
        st.score += gained;
        st.moves++;
        st.left--;
        const bonus = !isLevel && ch.length >= ctx.tune('bonus');
        if (bonus) { st.left++; st.bonus++; }
        st.longest = Math.max(st.longest, ch.length);
        const before = st.top;
        st.top = Math.max(st.top, e);
        ctx.tone(260 + Math.min(e, 16) * 45, 0.12, 'sine', 0.05);
        if (ch.length >= 6) ctx.vibrate(15);
        ctx.tutorialStep('chain');
        const d1 = reduced ? 0 : 170;
        ctx.timeout(() => {
          ch.slice(0, -1).forEach((i) => { const el = els.get(ids[i]); if (el) { el.remove(); els.delete(ids[i]); } });
          // the last tile becomes the new number
          const old = els.get(ids[last]);
          if (old) { old.remove(); els.delete(ids[last]); }
          const nid = nextId++;
          idg[last] = nid;
          tileEl(nid, e, last, 'pop');
          float(last, '+' + App.fmtNum(gained) + (bonus ? T(' · +1 move', ' · +1 zet') : ''));
          // gravity, then new tiles from the top
          const moves = fall(grid, C);
          const ng = idg.slice();
          moves.forEach(([f, t]) => { ng[t] = idg[f]; ng[f] = 0; });
          moves.forEach(([, t]) => { const el = els.get(ng[t]); if (el) setPos(el, t); });
          const fresh = [];
          for (let c = 0; c < C; c++) {
            let empty = 0;
            for (let r = 0; r < R; r++) if (!grid[r * C + c]) empty++;
            for (let r = 0; r < empty; r++) {
              const i = r * C + c, id = nextId++;
              grid[i] = spawn();
              ng[i] = id;
              const el = tileEl(id, grid[i], i, 'new');
              el.style.setProperty('--y', r - empty);
              fresh.push([el, i]);
            }
          }
          st.grid = grid;
          ids = ng;
          // let the new tiles start above the board, then fall
          if (fresh.length) { void layer.offsetWidth; fresh.forEach(([el, i]) => setPos(el, i)); }
          if (!reduced) layer.style.setProperty('--nc-fall', fallMs() + 'ms');
          labels();
          stats();
          ctx.save(st);
          ctx.timeout(after, reduced ? 0 : fallMs() + 80);
        }, d1);
        function after() {
          busy = false;
          if (st.top > before && st.top >= 7) sum.replaceChildren(h('span', { class: 'chip' }, T('New biggest: ' + fmt(st.top), 'Nieuwe grootste: ' + fmt(st.top))));
          if (st.top >= goal && before < goal) { ctx.sfx.good(); ctx.vibrate([10, 30, 10]); if (!isLevel) ctx.toast(T('You made ' + fmt(goal) + '!', 'Je hebt ' + fmt(goal) + ' gemaakt!')); }
          if (isLevel && st.top >= goal) return end(true);
          if (st.left <= 0) return end(false, T('Out of moves', 'Zetten op'));
          if (!canMove(st.grid, C)) return end(false, T('No moves left', 'Geen zetten meer'));
        }
      }
      function end(win, title) {
        if (over) return;
        over = true;
        chain = []; drawChain();
        ctx.clearSave();
        const reached = st.top >= goal;
        const data = { top: st.top, moves: st.moves, longest: st.longest, bonus: st.bonus };
        const rows = [[T('Score', 'Score'), App.fmtNum(st.score)], [T('Biggest tile', 'Grootste tegel'), fmt(st.top)], [T('Longest chain', 'Langste ketting'), String(st.longest)]];
        board.appendChild(h('div', { class: 'overlay' }, h('div', null, h('h3', null, win ? T('Goal reached', 'Doel gehaald') : title), h('p', null, T(App.fmtNum(st.score) + ' points', App.fmtNum(st.score) + ' punten')))));
        ctx.timeout(() => {
          if (isLevel) ctx.finish({ win, score: st.score, data, stats: rows, title: win ? T(fmt(goal) + ' made', fmt(goal) + ' gemaakt') : title, text: win ? T('In ' + st.moves + ' moves.', 'In ' + st.moves + ' zetten.') : T('Your biggest tile was ' + fmt(st.top) + '. The goal was ' + fmt(goal) + '.', 'Je grootste tegel was ' + fmt(st.top) + '. Het doel was ' + fmt(goal) + '.') });
          else ctx.finish({ win: reached, score: st.score, data, stats: rows, title, text: reached ? T('You made ' + fmt(st.top) + '.', 'Je hebt ' + fmt(st.top) + ' gemaakt.') : T('Your biggest tile was ' + fmt(st.top) + '. Can you make ' + fmt(goal) + ' next time?', 'Je grootste tegel was ' + fmt(st.top) + '. Lukt ' + fmt(goal) + ' de volgende keer?') });
        }, reduced ? 50 : 450);
      }

      /* ---------- pointer: drag a chain, or tap tile by tile ---------- */
      let drag = null; // { id, moved }
      function cellAt(e, strict) {
        const r = cells.getBoundingClientRect(), fx = ((e.clientX - r.left) / r.width) * C, fy = ((e.clientY - r.top) / r.height) * R;
        const c = Math.floor(fx), rr = Math.floor(fy);
        if (c < 0 || rr < 0 || c >= C || rr >= R) return -1;
        // while dragging only the middle of a tile counts, so a diagonal doesn't catch its neighbours
        if (strict && (Math.abs(fx - c - 0.5) > 0.36 || Math.abs(fy - rr - 0.5) > 0.36)) return -1;
        return rr * C + c;
      }
      ctx.on(cells, 'pointerdown', (e) => {
        if (busy || over || (e.button && e.button !== 0)) return;
        const i = cellAt(e, false);
        if (i < 0) return;
        e.preventDefault();
        try { cells.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
        drag = { id: e.pointerId, moved: false, start: chain.length };
        tapCell(i);
      });
      ctx.on(cells, 'pointermove', (e) => {
        if (!drag || drag.id !== e.pointerId || busy) return;
        const i = cellAt(e, true);
        if (i < 0 || i === chain[chain.length - 1]) return;
        if (chain.length >= 2 && chain[chain.length - 2] === i) { back(); drag.moved = true; return; }
        if (canAdd(i)) { add(i); drag.moved = true; }
      });
      const up = (e) => {
        if (!drag || drag.id !== e.pointerId) return;
        const moved = drag.moved;
        drag = null;
        if (moved && chain.length >= 2) commit();
      };
      ctx.on(cells, 'pointerup', up);
      ctx.on(cells, 'pointercancel', up);
      // the cells are buttons for the keyboard; a click from the pointer was already handled on pointerdown
      ctx.input.grid(cells, '.nc-c', { cols: C, start: Math.floor(N / 2), activate: (el) => tapCell(+el.dataset.i), secondary: () => back() });
      ctx.keys((e) => { if (e.key === 'Backspace' && chain.length) { e.preventDefault(); back(); } });
      ctx.input.on('back', () => (cancel() ? undefined : false));

      renderAll();
      drawChain();
      stats();
      ctx.save(st);
      if (isLevel && st.top >= goal) end(true);
      else if (st.left <= 0) end(false, T('Out of moves', 'Zetten op'));
      else if (!canMove(st.grid, C)) end(false, T('No moves left', 'Geen zetten meer'));
    },
  });
})(window.App);
