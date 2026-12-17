/* Hex Merge: place numbered hex tiles (one at a time, sometimes a pair) on a hexagonal board. Three or more connected
   tiles with the same number melt into one tile of the next number on the cell you just filled, and that can set off a
   chain. Three nines burst and clear everything around them. The game ends when the next piece no longer fits.
   The pieces come from a stream drawn from the seed (four draws per piece), so the same seed and the same moves give
   the same pieces (daily, duels, levels), also after resuming. */
(function (App) {
  'use strict';
  const T = App.T;
  const MAX = 9; // three nines burst
  const S3 = Math.sqrt(3);
  /* axial directions, clockwise from east (pointy-top hexes) */
  const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];

  /** The board of radius R: cells in reading order, their neighbours per direction (-1 at the edge) and positions. */
  function makeBoard(R) {
    const cells = [], at = new Map();
    for (let r = -R; r <= R; r++) for (let q = -R; q <= R; q++) if (Math.abs(q + r) <= R) { at.set(q + ',' + r, cells.length); cells.push({ q, r }); }
    const nb = cells.map(({ q, r }) => DIRS.map(([dq, dr]) => { const j = at.get((q + dq) + ',' + (r + dr)); return j == null ? -1 : j; }));
    // positions in units of a hex width: centre x, centre y
    const s = 1 / S3, W = 2 * R + 1, H = 2 * R * 1.5 * s + 2 * s;
    const pos = cells.map(({ q, r }) => ({ x: q + r / 2 + R + 0.5, y: (r + R) * 1.5 * s + s }));
    return { R, cells, nb, pos, W, H, s, n: cells.length };
  }
  /** Cells connected to i with the same number. */
  function groupOf(grid, nb, i) {
    const v = grid[i], seen = new Set([i]), stack = [i];
    while (stack.length) { const c = stack.pop(); for (const j of nb[c]) if (j >= 0 && !seen.has(j) && grid[j] === v) { seen.add(j); stack.push(j); } }
    return [...seen];
  }
  /** The cells a piece takes when its first tile goes on cell i, or null. A pair tries its own direction first, then the next ones clockwise. */
  function placeAt(grid, nb, piece, rot, i) {
    if (i < 0 || grid[i]) return null;
    if (!piece.b) return { cells: [i], rot };
    for (let k = 0; k < 6; k++) { const d = (rot + k) % 6, j = nb[i][d]; if (j >= 0 && !grid[j]) return { cells: [i, j], rot: d }; }
    return null;
  }
  const fits = (grid, nb, piece) => grid.some((v, i) => !!placeAt(grid, nb, piece, 0, i));
  /** Merges after placing on `placed`. Returns the steps (each with the grid after it) and the points. */
  function resolve(grid0, nb, placed, need) {
    const grid = grid0.slice(), steps = [];
    let pts = 0, chain = 0;
    const queue = placed.slice().sort((a, b) => grid[a] - grid[b]);
    let guard = 0;
    while (queue.length && guard++ < 200) {
      const c = queue.shift();
      if (!grid[c]) continue;
      const g = groupOf(grid, nb, c);
      if (g.length < need) continue;
      chain++;
      const v = grid[c], from = g.filter((x) => x !== c);
      if (v >= MAX) {
        // a burst: the group and every tile around it vanish
        const burst = new Set(g);
        g.forEach((x) => nb[x].forEach((j) => { if (j >= 0 && grid[j]) burst.add(j); }));
        burst.forEach((x) => { grid[x] = 0; });
        const p = 500 * chain;
        pts += p;
        steps.push({ to: c, from, v: 0, burst: [...burst], pts: p, chain, grid: grid.slice() });
        continue;
      }
      from.forEach((x) => { grid[x] = 0; });
      grid[c] = v + 1;
      const p = (v + 1) * g.length * 5 * chain;
      pts += p;
      steps.push({ to: c, from, v: v + 1, pts: p, chain, grid: grid.slice() });
      queue.unshift(c); // the new tile may merge again
    }
    return { grid, steps, pts, chain };
  }
  App.hexMergeRules = { makeBoard, groupOf, placeAt, fits, resolve, MAX };

  /* Levels: make a tile with a certain number; stars for doing it with few pieces. */
  const LV = [[2, 4], [2, 4], [2, 5], [3, 5], [2, 5], [3, 5], [3, 6], [2, 6], [3, 6], [3, 6],
    [2, 6], [3, 7], [3, 6, 4], [3, 7], [2, 6], [3, 7, 4], [3, 7], [3, 8], [2, 7], [3, 8]];
  /** Pieces in which a tile of number g is made by a steady player (measured with a simple computer player that looks
     one piece ahead): more on the big board, twice as many with four tiles per merge. */
  const par = (g, R, need) => Math.round([2, 2, 2, 2, 6, 21, 48, 90, 215, 400][g] * (R === 3 ? 1.2 : 1) * (need === 4 ? 2 : 1));
  function hmLevel(L) {
    const [R, goal, need] = L, p = par(goal, R, need || 3), t3 = Math.round(p * 1.15 + 2), t2 = Math.round(p * 1.6 + 5);
    const options = { size: R, goal };
    if (need) options.need = need;
    return {
      options,
      goal: T('Make a ' + goal + (need ? ', four tiles per merge' : ''), 'Maak een ' + goal + (need ? ', vier tegels per samensmelting' : '')),
      stars: (res) => { const m = (res.data && res.data.placed) || 1e9; return m <= t3 ? 3 : m <= t2 ? 2 : 1; },
      starsText: T('Stars: 3★ ≤ ' + t3 + ' pieces · 2★ ≤ ' + t2 + ' pieces', 'Sterren: 3★ ≤ ' + t3 + ' stukken · 2★ ≤ ' + t2 + ' stukken'),
    };
  }
  /* Endless: a 7 or an 8 on the big board, a 6 on the small one or a 7 with four tiles per merge, in turn. */
  function hmEndless(k) {
    return hmLevel(App.levels.cycle(k, [[3, 7], [2, 6], [3, 8], [3, 7, 4]]));
  }

  const TUNE = [
    { key: 'pair', name: T('Chance of a pair', 'Kans op een paar'), desc: T('How often the next piece is two tiles instead of one.', 'Hoe vaak het volgende stuk twee tegels is in plaats van één.'), min: 0, max: 0.8, step: 0.05, def: 0.35, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'need', name: T('Tiles per merge', 'Tegels per samensmelting'), desc: T('How many equal tiles must touch to melt together.', 'Hoeveel gelijke tegels elkaar moeten raken om samen te smelten.'), min: 3, max: 4, step: 1, def: 3 },
    { key: 'high', name: T('Highest new number', 'Hoogste nieuwe getal'), desc: T('The highest number a new piece can have.', 'Het hoogste getal dat een nieuw stuk kan hebben.'), min: 2, max: 6, step: 1, def: 5 },
    { key: 'start', name: T('Starting tiles', 'Starttegels'), min: 0, max: 10, step: 1, def: 4, restart: true },
    { key: 'speed', name: T('Merge speed', 'Smelttempo'), desc: T('How fast the tiles melt together on screen.', 'Hoe snel de tegels op het scherm samensmelten.'), min: 0.5, max: 2, step: 0.1, def: 1, feel: true, fmt: (v) => Math.round(v * 100) + '%' },
  ];

  const HEX = '50,5.8 95,31.8 95,83.7 50,109.7 5,83.7 5,31.8';
  const css = `
  .hm { width: min(100%, 460px); display: flex; flex-direction: column; gap: 12px; align-items: stretch; }
  .hm-board { --hm-sh: var(--ill-shadow); position: relative; padding: 12px 10px 16px; border: 2px solid var(--ill-ink); border-radius: 22px; box-shadow: 0 4px 0 var(--hm-sh);
    background: radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--p-blue) 34%, var(--surface)), color-mix(in srgb, var(--p-blue) 20%, var(--surface-2)) 80%); user-select: none; -webkit-user-select: none; touch-action: manipulation; }
  [data-theme="dark"] .hm-board { --hm-sh: rgba(0, 0, 0, .55); }
  .hm-field { position: relative; width: 100%; container-type: inline-size; }
  .hm-c, .hm-t { position: absolute; width: var(--w); height: var(--h); left: calc(var(--x) * var(--w)); top: calc(var(--y) * var(--hh)); margin: calc(var(--w) / -2) 0 0 calc(var(--w) / -2); margin-top: calc(var(--h) / -2); }
  .hm-c { padding: 0; border: 0; background: none; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .hm-c svg, .hm-t svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .hm-c polygon { fill: color-mix(in srgb, var(--ink) 9%, var(--surface)); stroke: color-mix(in srgb, var(--ink) 22%, transparent); stroke-width: 3; stroke-linejoin: round; transition: fill .12s; }
  .hm-c:focus-visible { outline: none; }
  .hm-c.dead { cursor: default; }
  .hm-t { pointer-events: none; z-index: 2; transition: left var(--hm-d, .17s) var(--ease), top var(--hm-d, .17s) var(--ease), opacity var(--hm-d, .17s), transform var(--hm-d, .17s); }
  .hm-t .e { fill: var(--ill-ink); }
  .hm-t .f { fill: var(--c); stroke: var(--ill-ink); stroke-width: 4.5; stroke-linejoin: round; }
  .hm-t .g { fill: none; stroke: rgba(255, 255, 255, .55); stroke-width: 6; stroke-linecap: round; }
  .hm-t b { position: absolute; inset: 0 0 4% 0; display: grid; place-items: center; font: 900 calc(var(--w) * .44) / 1 var(--round); color: var(--fg, var(--ill-ink)); font-variant-numeric: tabular-nums; }
  .hm-t.ghost { opacity: .5; z-index: 3; }
  .hm-t.ghost .f { stroke-dasharray: 9 7; }
  .hm-t.suck { opacity: 0; transform: scale(.55); }
  .hm-t.drop { animation: hm-drop .26s var(--ease) both; }
  .hm-t.pop { animation: hm-pop .34s var(--ease) both; z-index: 4; }
  .hm-t.boom { animation: hm-boom .32s ease-in both; }
  .hm-t.star .f { stroke-width: 6; }
  .hm-t.star b { text-shadow: 0 0 0 transparent; }
  @keyframes hm-drop { 0% { transform: translateY(-22%) scale(1.18); opacity: 0; } 60% { transform: translateY(3%) scale(.96); opacity: 1; } 100% { transform: none; } }
  @keyframes hm-pop { 0% { transform: scale(.4); } 55% { transform: scale(1.22); } 100% { transform: scale(1); } }
  @keyframes hm-boom { 0% { transform: scale(1); opacity: 1; } 100% { transform: scale(1.7) rotate(25deg); opacity: 0; } }
  .hm-float { position: absolute; z-index: 6; pointer-events: none; transform: translate(-50%, -50%); font: 900 clamp(15px, 4.6cqw, 22px) / 1 var(--round); color: var(--ink); background: var(--p-yellow); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 99px; padding: 3px 9px; box-shadow: 0 2px 0 var(--ill-ink); animation: hm-float .9s var(--ease) both; white-space: nowrap; }
  @keyframes hm-float { 0% { transform: translate(-50%, -20%) scale(.6); opacity: 0; } 20% { transform: translate(-50%, -60%) scale(1.05); opacity: 1; } 75% { opacity: 1; } 100% { transform: translate(-50%, -160%) scale(1); opacity: 0; } }
  .hm-board.shake { animation: shake .3s; }
  .hm-tray { margin-bottom: 10px; display: flex; gap: 12px; align-items: stretch; justify-content: center; }
  .hm-slot { position: relative; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 8px 12px 10px; border: 2px solid var(--ill-ink); border-radius: 16px; background: var(--surface); box-shadow: 0 3px 0 var(--ill-ink); color: var(--ink); font: inherit; }
  button.hm-slot { cursor: pointer; }
  button.hm-slot:active { transform: translateY(3px); box-shadow: none; }
  .hm-slot > span { font-size: 12px; font-weight: 750; color: var(--muted); }
  .hm-slot.next { opacity: .9; border-style: dashed; box-shadow: none; }
  .hm-mini { position: relative; width: 96px; height: 64px; container-type: inline-size; }
  .hm-slot.next .hm-mini { width: 64px; height: 44px; }
  .hm-mini .hm-t { transition: none; }
  .hm-slot.cur.pair { cursor: pointer; }
  .hm-turn { position: absolute; left: 50%; bottom: -15px; transform: translateX(-50%); white-space: nowrap; min-height: 0; padding: 4px 9px 4px 6px; gap: 3px; font-size: 12px; border-radius: 99px; }
  .hm-turn svg { width: 14px; height: 14px; }
  .hm-goal { font-size: 13px; color: var(--muted); text-align: center; margin: 0; }
  .hm-goal b { color: var(--ink); }
  .hm-msg { font-size: 12.5px; color: var(--muted); text-align: center; margin: 0; min-height: 1.3em; }
  .hm-board .overlay { z-index: 8; border-radius: inherit; cursor: default; }
  .hm-k1 { --c: var(--p-paper); } .hm-k2 { --c: var(--p-yellow); } .hm-k3 { --c: var(--p-orange); } .hm-k4 { --c: var(--p-pink); }
  .hm-k5 { --c: var(--p-teal); } .hm-k6 { --c: var(--p-green); } .hm-k7 { --c: var(--p-blue); --fg: var(--p-paper); } .hm-k8 { --c: var(--p-purple); --fg: var(--p-paper); }
  .hm-k9 { --c: var(--p-navy); --fg: var(--p-yellow); }
  @media (prefers-reduced-motion: reduce) { .hm-t { transition: none; } .hm-t, .hm-float, .hm-board.shake { animation: none !important; } }
  `;

  const icon = '<path d="M8 3.5l3.5 2v4L8 11.5 4.5 9.5v-4z"/><path d="M16 3.5l3.5 2v4L16 11.5l-3.5-2v-4z"/><path d="M12 12.5l3.5 2v4L12 20.5l-3.5-2v-4z"/>';
  const K = '#231F2A', O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
  const hx = (cx, cy, r, fill, digit) => {
    const p = (dy) => [0, 1, 2, 3, 4, 5].map((i) => { const a = Math.PI / 3 * i - Math.PI / 2; return (cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + dy + r * Math.sin(a)).toFixed(1); }).join(' ');
    return `<polygon points="${p(2.2)}" fill="${K}" ${O}/><polygon points="${p(0)}" fill="${fill}" ${O}/>` +
      `<path d="M${cx - r * 0.55} ${cy - r * 0.42}l${r * 0.32} -${r * 0.2}" stroke="rgba(255,255,255,.65)" stroke-width="1.8" stroke-linecap="round"/>` +
      (digit ? `<text x="${cx}" y="${cy + r * 0.36}" text-anchor="middle" font-family="Nunito, ui-rounded, sans-serif" font-weight="900" font-size="${r * 1.05}" fill="${K}">${digit}</text>` : '');
  };
  const art = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#3A78C9" ${O}/>` +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
    '<ellipse cx="24" cy="41.5" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
    hx(14.5, 16, 7.6, '#F2C641', '2') + hx(33.5, 16, 7.6, '#F2C641', '2') + hx(24, 30, 9.8, '#E0679A', '3');

  App.register({
    id: 'hex-merge',
    name: T('Hex Merge', 'Zeshoek samensmelten'),
    cat: 'puzzle',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Place numbered hexes and melt three of a kind into the next number, chain after chain.', 'Leg genummerde zeshoeken en smelt drie gelijke samen tot het volgende getal, ketting na ketting.'),
    tags: 'hex hexagon merge numbers chain zeshoek samensmelten getallen ketting tegels',
    icon,
    art,
    help: T(`<p>Tap an empty cell to place the piece from the tray. When <b>three or more</b> tiles with the same number touch, they melt into <b>one tile of the next number</b> on the cell you just filled. That new tile can melt again: a <b>chain</b>, and every link scores more.</p>
      <p>Sometimes the piece is a <b>pair</b> of two tiles. Tap the piece (or press R) to turn it; the first tile goes on the cell you tap. Three <b>nines</b> burst and clear every tile around them.</p>
      <p>The game is over when the piece no longer fits on the board. The tray also shows the next piece, so you can plan ahead.</p>
      <p>In the <b>levels</b> you make a certain number: the fewer pieces you need, the more stars.</p>`,
    `<p>Tik op een leeg vakje om het stuk uit het bakje neer te leggen. Raken <b>drie of meer</b> tegels met hetzelfde getal elkaar, dan smelten ze samen tot <b>één tegel met het volgende getal</b>, op het vakje dat je net vulde. Die nieuwe tegel kan weer samensmelten: een <b>ketting</b>, en elke schakel levert meer punten op.</p>
      <p>Soms is het stuk een <b>paar</b> van twee tegels. Tik op het stuk (of druk op R) om het te draaien; de eerste tegel komt op het vakje waar je tikt. Drie <b>negens</b> ontploffen en ruimen alle tegels eromheen op.</p>
      <p>Het spel is voorbij als het stuk niet meer op het bord past. Het bakje laat ook het volgende stuk zien, zodat je vooruit kunt denken.</p>
      <p>In de <b>levels</b> maak je een bepaald getal: hoe minder stukken je nodig hebt, hoe meer sterren.</p>`),
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a cell', 'Kies een vakje') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a cell', 'Tik op een vakje'), do: T('Place the piece', 'Stuk neerleggen') },
      { keys: 'R', pad: 'X', touch: T('Tap the piece', 'Tik op het stuk'), do: T('Turn a pair', 'Paar draaien') },
    ],
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + App.fmtNum(v) : null; },
    achievements: [
      { id: 'seven', name: T('Lucky seven', 'Geluksgetal'), desc: T('Make a 7.', 'Maak een 7.'), icon: 'star', test: (e) => e.data && e.data.top >= 7 },
      { id: 'burst', name: T('Starburst', 'Sterrenregen'), desc: T('Let three nines burst.', 'Laat drie negens ontploffen.'), icon: 'flame', test: (e) => e.data && e.data.bursts >= 1 },
      { id: 'chain4', name: T('Chain reaction', 'Kettingreactie'), desc: T('Melt four times with one piece.', 'Smelt vier keer samen met één stuk.'), icon: 'bolt', test: (e) => e.data && e.data.chain >= 4 },
      { id: 'small', name: T('Tight spot', 'Krap bemeten'), desc: T('Make a 7 on the small board.', 'Maak een 7 op het kleine bord.'), icon: 'medal', test: (e) => e.data && e.data.size === 2 && e.data.top >= 7 },
    ],
    levels: {
      count: LV.length,
      worlds: [[T('First melts', 'Eerste smelt'), 1], [T('Bigger numbers', 'Grotere getallen'), 8], [T('Master', 'Meester'), 15]],
      get: (n) => hmLevel(LV[n - 1] || LV[0]),
      endless: (k) => hmEndless(k),
    },
    tune: TUNE,
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const R = +ctx.option('size', 3) === 2 ? 2 : 3;
      const B = makeBoard(R);
      const goal = isLevel ? Math.max(3, Math.min(MAX, +ctx.option('goal', 6) || 6)) : R === 2 ? 6 : 7;
      const need = isLevel ? (+ctx.option('need', 3) === 4 ? 4 : 3) : ctx.tune('need');
      const reduced = App.reducedMotion();
      const dur = () => (reduced ? 0 : Math.round(170 / ctx.tune('speed')));

      /* ---------- state ---------- */
      const saved = ctx.load();
      const fresh = !(saved && saved.v === 1 && saved.R === R && Array.isArray(saved.grid) && saved.grid.length === B.n && (saved.start == null ? 4 : saved.start) === ctx.tune('start') && saved.need === need);
      const st = fresh ? { v: 1, R, need, seed: ctx.seed, grid: new Array(B.n).fill(0), k: 0, rot: 0, score: 0, placed: 0, top: 0, chain: 0, bursts: 0, cur: null, next: null, start: ctx.tune('start') } : saved;
      const stream = App.makeRng(st.seed >>> 0), draws = [];
      const draw = (i) => { while (draws.length <= i) draws.push(stream.next()); return draws[i]; };
      /** Piece number k: four draws (pair?, first number, second number, spare). The numbers depend on the highest tile. */
      function piece() {
        const k = st.k++, hi = Math.max(2, Math.min(ctx.tune('high'), Math.max(3, Math.min(goal - 1, (st.top || 1) - 1))));
        const num = (x) => { // weights hi, hi-1 … 1 for 1 … hi: small numbers come most
          const tot = (hi * (hi + 1)) / 2; let t = x * tot;
          for (let v = 1; v <= hi; v++) { t -= hi - v + 1; if (t < 0) return v; }
          return 1;
        };
        const pair = draw(k * 4) < ctx.tune('pair');
        return { a: num(draw(k * 4 + 1)), b: pair ? num(draw(k * 4 + 2)) : 0 };
      }
      if (fresh) {
        // starting tiles: small numbers on free cells, never a group that would melt already
        let tries = 0;
        for (let n = ctx.tune('start'); n > 0 && tries < 200; tries++) {
          const i = ctx.rand(B.n), v = 1 + ctx.rand(2);
          if (st.grid[i]) continue;
          st.grid[i] = v;
          if (groupOf(st.grid, B.nb, i).length >= need) { st.grid[i] = 0; continue; }
          n--;
        }
        st.top = Math.max(0, ...st.grid);
        st.cur = piece(); st.next = piece();
      }

      /* ---------- view ---------- */
      const best = isLevel ? 0 : ctx.best('score') || 0;
      const bar = ctx.bar([
        { key: 'score', label: T('Score', 'Score'), value: 0, hl: true },
        isLevel ? { key: 'placed', label: T('Pieces', 'Stukken'), value: 0 } : { key: 'best', label: T('Best', 'Record'), value: best ? App.fmtNum(best) : '–' },
        { key: 'top', label: T('Highest', 'Hoogste'), value: 1 },
      ]);
      const sizeSeg = isLevel || ctx.locked ? null : ctx.optionSeg('size', [[2, T('Small', 'Klein')], [3, T('Large', 'Groot')]], 3);
      // --x and --y are in hex widths; one hex width is 100 / B.W of the field's width (cqw)
      const field = h('div', { class: 'hm-field', style: { aspectRatio: B.W + ' / ' + B.H } });
      field.style.setProperty('--w', (100 / B.W) + 'cqw');
      field.style.setProperty('--hh', (100 / B.W) + 'cqw');
      field.style.setProperty('--h', (200 * B.s / B.W) + 'cqw');
      const board = h('div', { class: 'hm-board', role: 'group', 'aria-label': T('Hexagonal board', 'Zeshoekig bord') }, field);
      const cellEls = B.cells.map((c, i) => {
        const b = h('button', { type: 'button', class: 'hm-c', style: { '--x': B.pos[i].x, '--y': B.pos[i].y }, dataset: { i } });
        b.innerHTML = `<svg viewBox="0 0 100 115.47" aria-hidden="true"><polygon points="${HEX}"/></svg>`;
        field.appendChild(b);
        return b;
      });
      const curBtn = h('div', { class: 'hm-slot cur' });
      const turnBtn = h('button', { type: 'button', class: 'btn sm hm-turn' });
      const nextBox = h('div', { class: 'hm-slot next', 'aria-hidden': 'true' });
      const msg = h('p', { class: 'hm-msg', 'aria-live': 'polite' }, '');
      const goalEl = h('p', { class: 'hm-goal' }, T('Goal: make a ', 'Doel: maak een '), h('b', null, String(goal)));
      const wrap = h('div', { class: 'hm' }, goalEl, board, h('div', { class: 'hm-tray' }, curBtn, nextBox), msg, sizeSeg ? h('div', { class: 'g-row' }, sizeSeg) : null);
      root.append(bar, wrap);

      const tileSvg = `<svg viewBox="0 0 100 115.47" aria-hidden="true"><polygon class="e" points="${HEX}" transform="translate(0 6)"/><polygon class="f" points="${HEX}"/><path class="g" d="M24 36l15-9"/></svg>`;
      function tileEl(v, x, y, cls) {
        const el = h('div', { class: 'hm-t hm-k' + v + (cls ? ' ' + cls : ''), style: { '--x': x, '--y': y } });
        el.innerHTML = tileSvg;
        el.appendChild(h('b', null, String(v)));
        return el;
      }
      let tiles = new Array(B.n).fill(null);
      function render(grid, pops, drops) {
        tiles.forEach((t) => t && t.remove());
        tiles = grid.map((v, i) => {
          if (!v) return null;
          const el = tileEl(v, B.pos[i].x, B.pos[i].y, pops && pops.includes(i) ? 'pop' + (v >= 7 ? ' star' : '') : drops && drops.includes(i) ? 'drop' : '');
          field.appendChild(el);
          return el;
        });
        cellEls.forEach((b, i) => {
          const v = grid[i];
          b.setAttribute('aria-label', v ? T(v + ', cell ' + (i + 1), v + ', vakje ' + (i + 1)) : T('Empty cell ' + (i + 1), 'Leeg vakje ' + (i + 1)));
          b.classList.toggle('dead', !!v);
        });
      }
      /** A small drawing of a piece for the tray. */
      function mini(p, rot) {
        const box = h('div', { class: 'hm-mini' });
        const cells = [[0, 0]];
        if (p.b) cells.push(DIRS[rot]);
        const pts = cells.map(([q, r]) => ({ x: q + r / 2, y: r * 1.5 / S3 }));
        const minX = Math.min(...pts.map((t) => t.x)), maxX = Math.max(...pts.map((t) => t.x)), minY = Math.min(...pts.map((t) => t.y)), maxY = Math.max(...pts.map((t) => t.y));
        // fit in 3 hex widths by 2 hex heights, centred
        box.style.setProperty('--w', '33.3cqw');
        box.style.setProperty('--hh', '33.3cqw');
        box.style.setProperty('--h', (33.3 * 2 / S3) + 'cqw');
        const cx = 1.5 - (minX + maxX) / 2, cy = 1 - (minY + maxY) / 2;
        [p.a, p.b].forEach((v, k) => { if (v) box.appendChild(tileEl(v, pts[k].x + cx, pts[k].y + cy)); });
        return box;
      }
      const rotIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/></svg>';
      function tray() {
        const p = st.cur;
        curBtn.replaceChildren(h('span', null, T('Place', 'Leg neer')), mini(p, st.rot));
        curBtn.classList.toggle('pair', !!p.b);
        if (p.b) { turnBtn.innerHTML = rotIcon; turnBtn.append(T('Turn', 'Draai')); curBtn.appendChild(turnBtn); }
        nextBox.replaceChildren(h('span', null, T('Next', 'Hierna')), mini(st.next, 0));
      }
      function stats() {
        bar.set('score', App.fmtNum(st.score));
        if (isLevel) bar.set('placed', st.placed);
        else bar.set('best', App.fmtNum(Math.max(best, st.score)) || '–');
        bar.set('top', Math.max(1, st.top));
      }

      /* ---------- ghost ---------- */
      let ghost = [], hover = -1, busy = false, over = false;
      function clearGhost() { ghost.forEach((g) => g.remove()); ghost = []; }
      function showGhost(i) {
        hover = i;
        clearGhost();
        if (busy || over || i < 0) return;
        const pl = placeAt(st.grid, B.nb, st.cur, st.rot, i);
        if (!pl) return;
        [st.cur.a, st.cur.b].forEach((v, k) => {
          if (!v) return;
          const c = pl.cells[k], el = tileEl(v, B.pos[c].x, B.pos[c].y, 'ghost');
          field.appendChild(el);
          ghost.push(el);
        });
      }
      function rotate() {
        if (!st.cur.b || busy || over) return;
        st.rot = (st.rot + 1) % 6;
        ctx.tone(520 + st.rot * 40, 0.04, 'triangle', 0.03);
        tray();
        showGhost(hover);
        ctx.save(st);
      }

      /* ---------- play ---------- */
      function float(i, text) {
        if (reduced) return;
        const el = h('div', { class: 'hm-float', style: { left: (B.pos[i].x / B.W * 100) + '%', top: (B.pos[i].y / B.H * 100) + '%' } }, text);
        field.appendChild(el);
        ctx.timeout(() => el.remove(), 950);
      }
      function place(i) {
        if (busy || over || ctx.finished) return;
        const pl = placeAt(st.grid, B.nb, st.cur, st.rot, i);
        if (!pl) {
          if (!reduced) { board.classList.remove('shake'); void board.offsetWidth; board.classList.add('shake'); }
          ctx.sfx.bad();
          return;
        }
        clearGhost();
        const p = st.cur;
        const grid = st.grid.slice();
        grid[pl.cells[0]] = p.a;
        if (p.b) grid[pl.cells[1]] = p.b;
        st.rot = pl.rot;
        const res = resolve(grid, B.nb, pl.cells, need);
        st.placed++;
        ctx.sfx.tap();
        ctx.tutorialStep('placed');
        render(grid, null, pl.cells);
        busy = true;
        let t = dur() ? 160 : 0;
        res.steps.forEach((s, n) => {
          ctx.timeout(() => {
            // the merging tiles slide into the target, then the new tile pops
            s.from.forEach((f) => { const el = tiles[f]; if (el) { el.style.setProperty('--x', B.pos[s.to].x); el.style.setProperty('--y', B.pos[s.to].y); el.classList.add('suck'); } });
            if (s.burst) s.burst.forEach((f) => { const el = tiles[f]; if (el && !s.from.includes(f)) el.classList.add('boom'); });
          }, t);
          t += dur();
          ctx.timeout(() => {
            render(s.grid, s.v ? [s.to] : []);
            float(s.to, '+' + s.pts + (s.chain > 1 ? ' ×' + s.chain : ''));
            if (s.burst) { ctx.sfx.good(); ctx.vibrate([20, 40, 20]); } else ctx.tone(300 + s.v * 70 + n * 40, 0.09, 'sine', 0.05);
            if (s.chain >= 3 && !s.burst) ctx.vibrate(15);
          }, t);
          t += dur() ? Math.round(dur() * 0.9) : 0;
        });
        st.grid = res.grid;
        st.score += res.pts;
        st.chain = Math.max(st.chain, res.chain);
        st.bursts += res.steps.filter((s) => s.burst).length;
        const before = st.top;
        st.top = Math.max(st.top, ...res.grid);
        st.cur = st.next;
        st.next = piece();
        if (!st.cur.b) st.rot = 0;
        ctx.save(st);
        const done = () => {
          busy = false;
          render(st.grid);
          tray();
          stats();
          if (st.top > before && st.top >= 5) { msg.textContent = T('New highest: ' + st.top, 'Nieuwe hoogste: ' + st.top); if (st.top >= goal && before < goal) ctx.sfx.good(); }
          else if (res.chain >= 2) msg.textContent = T('Chain of ' + res.chain + '!', 'Ketting van ' + res.chain + '!');
          else msg.textContent = '';
          if (isLevel && st.top >= goal) return end(true);
          if (!isLevel && before < goal && st.top >= goal) ctx.toast(T('You made a ' + goal + '! Keep going for more points.', 'Je hebt een ' + goal + ' gemaakt! Ga door voor meer punten.'));
          if (!fits(st.grid, B.nb, st.cur)) return end(false);
          showGhost(hover);
        };
        if (t) ctx.timeout(done, t + 10); else done();
      }
      function end(win) {
        if (over) return;
        over = true;
        clearGhost();
        ctx.clearSave();
        const reached = st.top >= goal;
        const data = { top: st.top, placed: st.placed, chain: st.chain, bursts: st.bursts, size: R };
        const statsRows = [[T('Score', 'Score'), App.fmtNum(st.score)], [T('Highest', 'Hoogste'), String(st.top)], [T('Pieces', 'Stukken'), String(st.placed)]];
        board.appendChild(h('div', { class: 'overlay' }, h('div', null, h('h3', null, win ? T('Goal reached', 'Doel gehaald') : T('The board is full', 'Het bord is vol')), h('p', null, T(App.fmtNum(st.score) + ' points', App.fmtNum(st.score) + ' punten')))));
        ctx.timeout(() => {
          if (isLevel) ctx.finish({ win, score: st.score, data, stats: statsRows, title: win ? T('You made a ' + goal, 'Je hebt een ' + goal + ' gemaakt') : T('The board is full', 'Het bord is vol'), text: win ? null : T('Your highest tile was ' + st.top + '. The goal was ' + goal + '.', 'Je hoogste tegel was ' + st.top + '. Het doel was ' + goal + '.') });
          else ctx.finish({ win: reached, score: st.score, data, stats: statsRows, title: T('The board is full', 'Het bord is vol'), text: reached ? T('You made a ' + st.top + '.', 'Je hebt een ' + st.top + ' gemaakt.') : T('Your highest tile was ' + st.top + '. Can you make a ' + goal + ' next time?', 'Je hoogste tegel was ' + st.top + '. Lukt een ' + goal + ' de volgende keer?') });
        }, reduced ? 50 : 500);
      }

      /* ---------- input ---------- */
      ctx.on(field, 'click', (e) => { const b = e.target.closest('.hm-c'); if (b) place(+b.dataset.i); });
      ctx.on(field, 'pointermove', (e) => { if (e.pointerType !== 'mouse') return; const b = e.target.closest('.hm-c'); const i = b ? +b.dataset.i : -1; if (i !== hover) showGhost(i); });
      ctx.on(field, 'pointerleave', () => showGhost(-1));
      ctx.on(curBtn, 'click', rotate); // the whole piece turns on a tap; the Turn button is there for the keyboard
      ctx.input.grid(field, '.hm-c', { start: Math.floor(B.n / 2),activate: (el) => place(+el.dataset.i), secondary: rotate, onMove: (el) => showGhost(+el.dataset.i) });
      ctx.keys((e) => { if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey) { e.preventDefault(); rotate(); } });

      render(st.grid);
      tray();
      stats();
      ctx.save(st);
      if (isLevel && st.top >= goal) end(true);
      else if (!fits(st.grid, B.nb, st.cur)) end(false);
    },
  });
})(window.App);
