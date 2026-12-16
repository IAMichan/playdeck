/* Reach 20: drag a numbered block through the empty space onto an equal block to melt them into one with the number
   plus one. Blocks fall down when you let go, and every few moves (or every few seconds) a new row pushes up from the
   bottom. Make a 20 to win; the game is over when a block is pushed out of the top. The new rows come from a stream
   drawn from the seed (one draw per block), so the same seed and the same moves give the same rows (daily, duels,
   levels), also after resuming. */
(function (App) {
  'use strict';
  const T = App.T;

  const nb4 = (C, N, i) => { const out = [], x = i % C; if (i >= C) out.push(i - C); if (i + C < N) out.push(i + C); if (x > 0) out.push(i - 1); if (x < C - 1) out.push(i + 1); return out; };
  /** Empty cells a block on i can reach (through empty cells only), with their distance. */
  function reach(grid, C, i) {
    const N = grid.length, dist = new Map([[i, 0]]), q = [i];
    while (q.length) { const c = q.shift(); for (const j of nb4(C, N, c)) if (!dist.has(j) && !grid[j]) { dist.set(j, dist.get(c) + 1); q.push(j); } }
    return dist; // includes i itself (distance 0)
  }
  /** Where the block on i can melt: equal blocks next to i or next to a cell it can reach. Returns Map target → cell to melt from. */
  function targets(grid, C, i) {
    const N = grid.length, v = grid[i], r = reach(grid, C, i), out = new Map();
    [...r.keys()].sort((a, b) => r.get(a) - r.get(b)).forEach((c) => nb4(C, N, c).forEach((j) => { if (j !== i && grid[j] === v && !out.has(j)) out.set(j, c); }));
    return out;
  }
  /** Lets the blocks fall down (row 0 is the top). Returns the moves [from, to]. */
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
  const anyMerge = (grid, C) => grid.some((v, i) => v && targets(grid, C, i).size > 0);
  /** Pushes a new row in from the bottom. Returns false when a block would go out of the top. */
  function push(grid, C, row) {
    for (let c = 0; c < C; c++) if (grid[c]) return false;
    for (let i = 0; i < grid.length - C; i++) grid[i] = grid[i + C];
    row.forEach((v, c) => { grid[grid.length - C + c] = v; });
    return true;
  }
  App.reachTwentyRules = { reach, targets, fall, anyMerge, push };

  /* Levels: make a number; stars for doing it in few moves. Par measured with a computer player that always melts the
     biggest pair it can reach. */
  const LV = [7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 16, 17, 18, 20];
  const par = (g) => [4, 4, 4, 4, 5, 6, 8, 16, 27, 45, 58, 74, 88, 102, 120, 133, 152, 166, 180, 210, 240][g] || 240 + (g - 20) * 30;
  function rtLevel(g, clock) {
    const p = par(g), t3 = Math.round(p * 1.2 + 4), t2 = Math.round(p * 1.7 + 10);
    const options = { goal: g };
    if (clock) options.pace = 'clock';
    return {
      options,
      goal: T('Make a ' + g + (clock ? ' against the clock' : ''), 'Maak een ' + g + (clock ? ' tegen de klok' : '')),
      stars: (res) => { const m = (res.data && res.data.moves) || 1e9; return m <= t3 ? 3 : m <= t2 ? 2 : 1; },
      starsText: T('Stars: 3★ ≤ ' + t3 + ' moves · 2★ ≤ ' + t2 + ' moves', 'Sterren: 3★ ≤ ' + t3 + ' zetten · 2★ ≤ ' + t2 + ' zetten'),
    };
  }
  /* Endless: a 15, a 16 or a 13 against the clock, in turn. */
  const rtEndless = (k) => App.levels.cycle(k, [() => rtLevel(15), () => rtLevel(16), () => rtLevel(13, true)])();

  const TUNE = [
    { key: 'every', name: T('Moves per new row', 'Zetten per nieuwe rij'), desc: T('After how many moves a new row pushes up.', 'Na hoeveel zetten er een nieuwe rij omhoog komt.'), min: 3, max: 15, step: 1, def: 7 },
    { key: 'clock', name: T('Seconds per new row', 'Seconden per nieuwe rij'), desc: T('Against the clock: how often a new row pushes up.', 'Tegen de klok: hoe vaak er een nieuwe rij omhoog komt.'), min: 4, max: 30, step: 1, def: 11, fmt: (v) => v + ' s' },
    { key: 'spread', name: T('Kinds of new blocks', 'Soorten nieuwe blokken'), desc: T('How many different numbers a new row can have.', 'Hoeveel verschillende getallen een nieuwe rij kan hebben.'), min: 3, max: 9, step: 1, def: 6 },
    { key: 'goal', name: T('Number to make', 'Te maken getal'), min: 8, max: 25, step: 1, def: 20, restart: true },
    { key: 'cols', name: T('Columns', 'Kolommen'), min: 5, max: 8, step: 1, def: 7, restart: true },
    { key: 'rows', name: T('Rows', 'Rijen'), min: 6, max: 10, step: 1, def: 8, restart: true },
  ];

  const css = `
  .rt { display: flex; flex-direction: column; gap: 10px; margin: 0 auto; }
  .rt-board { --rt-sh: var(--ill-shadow); position: relative; padding: 7px; border: 2px solid var(--ill-ink); border-radius: 20px; box-shadow: 0 4px 0 var(--rt-sh);
    background: color-mix(in srgb, var(--p-blue) 20%, var(--surface-2)); touch-action: none; user-select: none; -webkit-user-select: none; transition: box-shadow .2s; }
  [data-theme="dark"] .rt-board { --rt-sh: rgba(0, 0, 0, .55); }
  .rt-board.danger { box-shadow: 0 4px 0 var(--rt-sh), 0 0 0 4px color-mix(in srgb, var(--p-red) 55%, transparent); }
  .rt-field { position: relative; container-type: inline-size; overflow: hidden; border-radius: 12px; }
  .rt-bg, .rt-cells { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(var(--C), 1fr); grid-template-rows: repeat(var(--R), 1fr); }
  .rt-bg i { margin: 5%; border-radius: 20%; background: color-mix(in srgb, var(--ink) 6%, transparent); }
  .rt-bg i.top { background: repeating-linear-gradient(135deg, transparent 0 6px, color-mix(in srgb, var(--p-red) 14%, transparent) 6px 10px); }
  .rt-cells { z-index: 5; }
  .rt-c { padding: 0; border: 0; background: none; cursor: pointer; border-radius: 20%; -webkit-tap-highlight-color: transparent; }
  .rt-c:focus-visible { outline: none; }
  .rt-c.to { box-shadow: inset 0 0 0 3px var(--p-yellow), inset 0 0 0 5px var(--ill-ink); }
  .rt-layer { position: absolute; inset: 0; }
  .rt-t { position: absolute; left: calc(var(--x) * 100% / var(--C)); top: calc(var(--y) * 100% / var(--R)); width: calc(100% / var(--C)); height: calc(100% / var(--R)); z-index: 1;
    transition: top var(--rt-move, .16s) cubic-bezier(.4, 0, .7, 1.2), left var(--rt-move, .16s) var(--ease), opacity .15s, transform .15s; }
  .rt-t b { position: absolute; inset: 5% 5% 9%; display: grid; place-items: center; border-radius: 20%; background: var(--c); color: var(--fg, var(--ill-ink)); border: 2px solid var(--ill-ink); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .16), 0 3px 0 var(--ill-ink);
    font: 900 calc(44cqw / var(--C)) / 1 var(--round); letter-spacing: -.03em; font-variant-numeric: tabular-nums; transition: transform .12s var(--ease), box-shadow .12s; }
  .rt-t b::before { content: ""; position: absolute; left: 12%; top: 9%; width: 26%; height: 10%; border-radius: 99px; background: rgba(255, 255, 255, .55); }
  .rt-t.held { z-index: 4; --rt-move: .07s; } .rt-t.held b { transform: translateY(-4px) scale(1.1); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .16), 0 7px 0 var(--ill-ink), 0 0 0 3px var(--p-yellow); }
  .rt-t.mate b { box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .16), 0 3px 0 var(--ill-ink), 0 0 0 3px var(--p-yellow); animation: rt-wiggle .5s ease-in-out infinite alternate; }
  .rt-t.suck { opacity: 0; transform: scale(.5); }
  .rt-t.pop b { animation: rt-pop .34s var(--ease) both; }
  .rt-t.big b::after { content: ""; position: absolute; inset: 3px; border-radius: 15%; border: 1.5px dashed currentColor; opacity: .6; }
  @keyframes rt-pop { 0% { transform: scale(.5); } 55% { transform: scale(1.24); } 100% { transform: scale(1); } }
  @keyframes rt-wiggle { from { transform: rotate(-4deg); } to { transform: rotate(4deg); } }
  .rt-float { position: absolute; z-index: 6; pointer-events: none; transform: translate(-50%, -50%); font: 900 17px / 1 var(--round); background: var(--p-yellow); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 99px; padding: 3px 9px; box-shadow: 0 2px 0 var(--ill-ink); animation: rt-float .9s var(--ease) both; white-space: nowrap; }
  @keyframes rt-float { 0% { transform: translate(-50%, -20%) scale(.6); opacity: 0; } 20% { transform: translate(-50%, -70%) scale(1.05); opacity: 1; } 75% { opacity: 1; } 100% { transform: translate(-50%, -170%); opacity: 0; } }
  .rt-meter { position: relative; height: 12px; border: 2px solid var(--ill-ink); border-radius: 99px; background: var(--surface); overflow: hidden; box-shadow: 0 2px 0 var(--ill-ink); }
  .rt-meter i { position: absolute; inset: 0 auto 0 0; width: calc(var(--p) * 100%); background: var(--p-orange); transition: width .25s linear; }
  .rt-meter.hot i { background: var(--p-red); }
  .rt-tools { display: flex; gap: 8px; justify-content: center; align-items: center; flex-wrap: wrap; }
  .rt-goal { font-size: 13px; color: var(--muted); margin: 0; text-align: center; }
  .rt-goal b { color: var(--ink); }
  .rt-msg { font-size: 12.5px; color: var(--muted); text-align: center; margin: 0; min-height: 1.3em; }
  .rt-board .overlay { z-index: 8; border-radius: inherit; cursor: default; }
  .rt-k1 { --c: var(--p-paper); } .rt-k2 { --c: var(--p-yellow); } .rt-k3 { --c: var(--p-orange); } .rt-k4 { --c: var(--p-pink); }
  .rt-k5 { --c: var(--p-teal); } .rt-k6 { --c: var(--p-green); } .rt-k7 { --c: var(--p-blue); --fg: var(--p-paper); } .rt-k8 { --c: var(--p-purple); --fg: var(--p-paper); }
  .rt-k9 { --c: var(--p-red); --fg: var(--p-paper); } .rt-k10 { --c: var(--p-navy); --fg: var(--p-yellow); }
  .rt-k11 { --c: color-mix(in srgb, var(--p-wood) 55%, var(--p-cream)); } .rt-k12 { --c: var(--p-felt); --fg: var(--p-paper); } .rt-k13 { --c: var(--p-wood-d); --fg: var(--p-paper); } .rt-k0 { --c: var(--ill-ink); --fg: var(--p-yellow); }
  @media (prefers-reduced-motion: reduce) { .rt-t, .rt-t b, .rt-meter i { transition: none; } .rt-t b, .rt-float { animation: none !important; } }
  `;

  const icon = '<rect x="3" y="12" width="8" height="8" rx="2"/><rect x="13" y="12" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="7" rx="2"/><path d="M5 8.5c1-3 4-4.5 7-4"/><path d="M10.5 2.5l1.7 1.9-1.9 1.7"/>';
  const K = '#231F2A', O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
  const blk = (x, y, s, fill, d, fg) => `<rect x="${x}" y="${y + 2.6}" width="${s}" height="${s}" rx="${s * 0.24}" fill="${K}" ${O}/><rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.24}" fill="${fill}" ${O}/>` +
    `<path d="M${x + s * 0.2} ${y + s * 0.22}h${s * 0.26}" stroke="rgba(255,255,255,.7)" stroke-width="1.7" stroke-linecap="round"/>` +
    `<text x="${x + s / 2}" y="${y + s * 0.72}" text-anchor="middle" font-family="Nunito, ui-rounded, sans-serif" font-weight="900" font-size="${s * (d.length > 1 ? 0.52 : 0.62)}" fill="${fg || K}">${d}</text>`;
  const art = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#3A78C9" ${O}/>` +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
    '<ellipse cx="24" cy="42.5" rx="17" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
    blk(6, 27, 11, '#2E9C9A', '5') + blk(18.5, 27, 11, '#E0679A', '4') + blk(31, 27, 11, '#2E9C9A', '5') +
    blk(13, 5, 21, '#22324F', '20', '#F2C641') +
    '<path d="M36.5 24.5c2.5-2 3-5.5 1.5-8" fill="none" stroke="#FBF6EA" stroke-width="2" stroke-linecap="round"/><path d="M36.3 15.2l1.9 1.4-1.3 2" fill="none" stroke="#FBF6EA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';

  App.register({
    id: 'reach-twenty',
    name: T('Reach 20', 'Haal 20'),
    cat: 'puzzle',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Drag equal blocks together to count up to 20 before the rising rows reach the top.', 'Sleep gelijke blokken samen en tel op tot 20 voordat de stijgende rijen de bovenkant halen.'),
    tags: 'merge numbers blocks drag rising rows twenty samensmelten getallen blokken slepen stijgende rijen twintig',
    icon,
    art,
    help: T(`<p>Drag a block through the empty space onto an <b>equal</b> block: they melt into one block with the <b>number plus one</b> (two 5s make a 6). When you let go, the blocks fall down.</p>
      <p>Every few moves (or, against the clock, every few seconds) a <b>new row</b> pushes up from the bottom. The game is over when a block is pushed out of the top: the striped row is the danger zone. <b>New row</b> brings one in at once.</p>
      <p>Make a <b>20</b> to win, or keep going for a higher score. Higher numbers score more.</p>
      <p>No dragging? Tap a block, then tap where it should go or the block it should melt with.</p>`,
    `<p>Sleep een blok door de lege ruimte naar een <b>gelijk</b> blok: ze smelten samen tot één blok met het <b>getal plus één</b> (twee vijven worden een 6). Als je loslaat, vallen de blokken naar beneden.</p>
      <p>Na een paar zetten (of, tegen de klok, na een paar seconden) duwt er een <b>nieuwe rij</b> omhoog vanaf de onderkant. Het spel is voorbij als er een blok uit de bovenkant geduwd wordt: de gestreepte rij is de gevarenzone. <b>Nieuwe rij</b> haalt er meteen een.</p>
      <p>Maak een <b>20</b> om te winnen, of speel door voor een hogere score. Hogere getallen leveren meer op.</p>
      <p>Liever niet slepen? Tik op een blok en tik dan waar het heen moet of op het blok waarmee het moet samensmelten.</p>`),
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a cell', 'Kies een vakje') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Drag a block', 'Sleep een blok'), do: T('Pick up a block, then put it down or melt it', 'Blok oppakken, daarna neerzetten of samensmelten') },
      { keys: 'N', pad: 'Y', touch: T('Tap New row', 'Tik op Nieuwe rij'), do: T('Bring in a new row now', 'Meteen een nieuwe rij') },
    ],
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + App.fmtNum(v) : null; },
    achievements: [
      { id: 'fifteen', name: T('Halfway up', 'Halverwege boven'), desc: T('Make a 15.', 'Maak een 15.'), icon: 'star', test: (e) => e.data && e.data.top >= 15 },
      { id: 'twenty', name: T('Twenty', 'Twintig'), desc: T('Make a 20.', 'Maak een 20.'), icon: 'trophy', test: (e) => e.data && e.data.top >= 20 },
      { id: 'clock', name: T('Beat the clock', 'Sneller dan de klok'), desc: T('Make a 15 against the clock.', 'Maak een 15 tegen de klok.'), icon: 'bolt', test: (e) => e.data && e.data.clock && e.data.top >= 15 },
      { id: 'close', name: T('Close call', 'Op het nippertje'), desc: T('Survive a new row while a block sits in the top row.', 'Overleef een nieuwe rij terwijl er een blok in de bovenste rij staat.'), icon: 'flame', test: (e) => e.data && e.data.close >= 1 },
    ],
    levels: {
      count: LV.length,
      worlds: [[T('Counting up', 'Optellen'), 1], [T('Teens', 'Tieners'), 8], [T('The top', 'De top'), 15]],
      get: (n) => rtLevel(LV[n - 1] || LV[0], n === 9 || n === 13),
      endless: (k) => rtEndless(k),
    },
    tune: TUNE,
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const C = ctx.tune('cols'), R = ctx.tune('rows'), N = C * R;
      const goal = isLevel ? Math.max(5, Math.min(25, +ctx.option('goal', 10) || 10)) : ctx.tune('goal');
      const pace = isLevel ? (ctx.option('pace', 'turns') === 'clock' ? 'clock' : 'turns') : ctx.option('pace', 'turns') === 'clock' ? 'clock' : 'turns';
      const reduced = App.reducedMotion();

      /* ---------- state ---------- */
      const saved = ctx.load();
      const fresh = !(saved && saved.v === 1 && saved.C === C && Array.isArray(saved.grid) && saved.grid.length === N && saved.pace === pace && saved.goal === goal);
      const st = fresh ? { v: 1, C, pace, goal, seed: ctx.seed, grid: new Array(N).fill(0), k: 0, score: 0, moves: 0, since: 0, rows: 0, top: 0, close: 0, tick: 0 } : saved;
      const stream = App.makeRng(st.seed >>> 0), draws = [];
      const draw = (i) => { while (draws.length <= i) draws.push(stream.next()); return draws[i]; };
      /** A new row: numbers below the highest block, small ones a little more often, never three equal ones side by side. */
      function newRow() {
        const hi = Math.max(4, Math.min(goal - 1, (st.top || 4) - 1)), lo = Math.max(1, hi - ctx.tune('spread') + 1), n = hi - lo + 1;
        const row = [];
        for (let c = 0; c < C; c++) {
          const x = draw(st.k++);
          let v = lo + Math.min(n - 1, Math.floor(x ** 1.25 * n));
          if (c >= 2 && row[c - 1] === v && row[c - 2] === v) v = v > lo ? v - 1 : v + 1;
          row.push(v);
        }
        return row;
      }
      if (fresh) {
        for (let r = 0; r < Math.min(4, R - 3); r++) push(st.grid, C, newRow());
        st.top = Math.max(...st.grid);
      }
      let ids = st.grid.map((v, i) => (v ? i + 1 : 0)), nextId = N + 1;

      /* ---------- view ---------- */
      const bar = ctx.bar([
        { key: 'score', label: T('Score', 'Score'), value: 0, hl: true },
        { key: 'top', label: T('Highest', 'Hoogste'), value: 1 },
        { key: 'next', label: pace === 'clock' ? T('New row', 'Nieuwe rij') : T('New row in', 'Nieuwe rij over'), value: '' },
      ]);
      const paceSeg = isLevel || ctx.locked ? null : ctx.optionSeg('pace', [['turns', T('Per move', 'Per zet')], ['clock', T('Against the clock', 'Tegen de klok')]], 'turns');
      const field = h('div', { class: 'rt-field', style: { aspectRatio: C + ' / ' + R, '--C': C, '--R': R } });
      const bg = h('div', { class: 'rt-bg', 'aria-hidden': 'true' }, Array.from({ length: N }, (_, i) => h('i', { class: i < C ? 'top' : null })));
      const layer = h('div', { class: 'rt-layer', 'aria-hidden': 'true' });
      const cellBtns = Array.from({ length: N }, (_, i) => h('button', { type: 'button', class: 'rt-c', dataset: { i } }));
      const cells = h('div', { class: 'rt-cells', role: 'group', 'aria-label': T('Blocks', 'Blokken') }, cellBtns);
      field.append(bg, layer, cells);
      const board = h('div', { class: 'rt-board' }, field);
      const meterFill = h('i');
      const meter = h('div', { class: 'rt-meter', role: 'progressbar', 'aria-label': T('Until the next row', 'Tot de volgende rij'), 'aria-valuemin': '0', 'aria-valuemax': '100' }, meterFill);
      const msg = h('p', { class: 'rt-msg', 'aria-live': 'polite' }, '');
      const rowBtn = ctx.btn(T('New row', 'Nieuwe rij'), () => { if (!busy && !over && !ctx.held) pushRow(true); }, '', 'plus');
      const goalEl = h('p', { class: 'rt-goal' }, T('Goal: make a ', 'Doel: maak een '), h('b', null, String(goal)));
      const wrap = h('div', { class: 'rt', style: { width: 'min(100%, 440px, calc((100dvh - 330px) * ' + C + ' / ' + R + ' + 18px))', minWidth: 'min(100%, 280px)' } }, goalEl, board, meter, h('div', { class: 'rt-tools' }, rowBtn, paceSeg), msg);
      root.append(bar, wrap);

      const els = new Map(); // id → element
      function tileEl(id, v, i, cls) {
        const el = h('div', { class: 'rt-t rt-k' + (v > 13 ? 0 : v) + (v > 13 ? ' big' : '') + (cls ? ' ' + cls : ''), style: { '--x': i % C, '--y': Math.floor(i / C) } }, h('b', null, String(v)));
        layer.appendChild(el);
        els.set(id, el);
        return el;
      }
      function setPos(el, i) { el.style.setProperty('--x', i % C); el.style.setProperty('--y', Math.floor(i / C)); }
      function renderAll() {
        els.forEach((el) => el.remove()); els.clear();
        st.grid.forEach((v, i) => { if (v) tileEl(ids[i], v, i); });
        labels();
      }
      function labels() {
        cellBtns.forEach((b, i) => b.setAttribute('aria-label', st.grid[i] ? T(st.grid[i] + ', row ' + (Math.floor(i / C) + 1) + ', column ' + ((i % C) + 1), st.grid[i] + ', rij ' + (Math.floor(i / C) + 1) + ', kolom ' + ((i % C) + 1)) : T('Empty, row ' + (Math.floor(i / C) + 1) + ', column ' + ((i % C) + 1), 'Leeg, rij ' + (Math.floor(i / C) + 1) + ', kolom ' + ((i % C) + 1))));
        let danger = false;
        for (let c = 0; c < C; c++) if (st.grid[c]) danger = true;
        board.classList.toggle('danger', danger);
      }
      function stats() {
        bar.set('score', App.fmtNum(st.score));
        bar.set('top', st.top);
        if (pace === 'turns') {
          const left = ctx.tune('every') - st.since;
          bar.set('next', T(left + (left === 1 ? ' move' : ' moves'), left + (left === 1 ? ' zet' : ' zetten')));
          meter.style.setProperty('--p', st.since / ctx.tune('every'));
        } else {
          const left = Math.max(0, Math.ceil(ctx.tune('clock') - st.tick));
          bar.set('next', left + ' s');
          meter.style.setProperty('--p', Math.min(1, st.tick / ctx.tune('clock')));
          meter.classList.toggle('hot', left <= 3);
        }
        meter.setAttribute('aria-valuenow', String(Math.round(Number(meter.style.getPropertyValue('--p')) * 100) || 0));
      }

      /* ---------- moving a block ---------- */
      let sel = -1, busy = false, over = false, mates = [];
      function showMates() {
        els.forEach((el) => el.classList.remove('mate', 'held'));
        cellBtns.forEach((b) => b.classList.remove('to'));
        mates = sel >= 0 ? [...targets(st.grid, C, sel).keys()] : [];
        if (sel >= 0) { const el = els.get(ids[sel]); if (el) el.classList.add('held'); }
        mates.forEach((j) => { const el = els.get(ids[j]); if (el && !reduced) el.classList.add('mate'); cellBtns[j].classList.add('to'); });
      }
      function pick(i) {
        if (!st.grid[i]) return;
        sel = i;
        ctx.tone(440, 0.04, 'triangle', 0.03);
        showMates();
        msg.textContent = mates.length ? T('Now drag it onto a ' + st.grid[i] + '.', 'Sleep het nu naar een ' + st.grid[i] + '.') : T('No ' + st.grid[i] + ' within reach: move it somewhere else.', 'Geen ' + st.grid[i] + ' binnen bereik: zet het ergens anders neer.');
      }
      /** Moves the held block to the empty cell j (if it can get there). */
      function slideTo(j) {
        if (sel < 0 || j === sel || st.grid[j] || !reach(st.grid, C, sel).has(j)) return false;
        st.grid[j] = st.grid[sel]; st.grid[sel] = 0;
        ids[j] = ids[sel]; ids[sel] = 0;
        const el = els.get(ids[j]);
        if (el) setPos(el, j);
        sel = j;
        st.slid = true;
        showMates();
        return true;
      }
      /** Melts the held block into the equal block on j (sliding next to it first). */
      function meltInto(j) {
        const tg = targets(st.grid, C, sel);
        if (!tg.has(j)) return false;
        const from = tg.get(j);
        if (from !== sel) slideTo(from);
        const v = st.grid[sel] + 1, id = ids[sel], el = els.get(id);
        // the held block slides into the other one, which turns into the new number at once (so the fall that
        // follows moves the right element)
        if (el) { els.delete(id); setPos(el, j); el.classList.add('suck'); ctx.timeout(() => el.remove(), reduced ? 0 : 160); }
        st.grid[sel] = 0; ids[sel] = 0;
        st.grid[j] = v;
        const old = els.get(ids[j]);
        if (old) { els.delete(ids[j]); old.remove(); }
        ids[j] = nextId++;
        tileEl(ids[j], v, j, 'pop');
        const pts = v * v;
        st.score += pts;
        float(j, '+' + pts);
        const before = st.top;
        st.top = Math.max(st.top, v);
        sel = -1;
        ctx.tone(220 + v * 38, 0.12, 'sine', 0.05);
        if (v >= 10) ctx.vibrate(15);
        ctx.tutorialStep('merge');
        if (st.top > before && st.top >= 8) msg.textContent = T('New highest: ' + st.top, 'Nieuwe hoogste: ' + st.top);
        else msg.textContent = '';
        if (st.top >= goal && before < goal) { ctx.sfx.good(); ctx.vibrate([10, 30, 10]); if (!isLevel) ctx.toast(T('You made ' + goal + '! Keep going for more points.', 'Je hebt ' + goal + ' gemaakt! Ga door voor meer punten.')); }
        return true;
      }
      function float(i, text) {
        if (reduced) return;
        const el = h('div', { class: 'rt-float', style: { left: (((i % C) + 0.5) / C * 100) + '%', top: ((Math.floor(i / C) + 0.5) / R * 100) + '%' } }, text);
        field.appendChild(el);
        ctx.timeout(() => el.remove(), 950);
      }
      /** The end of a move: let go, everything falls, maybe a new row. */
      function settle(merged) {
        const moved = merged || st.slid;
        st.slid = false;
        if (!merged) msg.textContent = '';
        sel = -1;
        showMates();
        const moves = fall(st.grid, C);
        const ng = ids.slice();
        moves.forEach(([f, t]) => { ng[t] = ids[f]; ng[f] = 0; });
        ids = ng;
        busy = true;
        ctx.timeout(() => {
          moves.forEach(([, t]) => { const el = els.get(ids[t]); if (el) setPos(el, t); });
          labels();
        }, merged && !reduced ? 120 : 0);
        if (moved) { st.moves++; if (pace === 'turns') st.since++; }
        const wait = reduced ? 0 : (merged ? 120 : 0) + (moves.length ? 200 : 0);
        ctx.timeout(() => {
          busy = false;
          if (isLevel && st.top >= goal) { stats(); return end(true); }
          if (pace === 'turns' && st.since >= ctx.tune('every')) pushRow(false);
          else { stats(); ctx.save(st); }
        }, wait);
      }
      function pushRow(byHand) {
        if (over) return;
        sel = -1; showMates();
        const close = st.grid.slice(C, 2 * C).some(Boolean); // a block in the second row goes to the top row
        const row = newRow();
        if (!push(st.grid, C, row)) { stats(); return end(false); }
        st.rows++;
        st.since = 0; st.tick = 0;
        if (byHand) st.score += 2 * C;
        if (close) st.close++;
        for (let i = 0; i < N - C; i++) ids[i] = ids[i + C];
        els.forEach((el, id) => { const i = ids.indexOf(id); if (i >= 0) setPos(el, i); });
        const fresh = [];
        row.forEach((v, c) => { const i = N - C + c, id = nextId++; ids[i] = id; const el = tileEl(id, v, i, ''); el.style.setProperty('--y', R); fresh.push([el, i]); });
        void layer.offsetWidth;
        fresh.forEach(([el, i]) => setPos(el, i));
        ctx.tone(150, 0.08, 'square', 0.025);
        labels();
        stats();
        ctx.save(st);
        if (st.grid.slice(0, C).some(Boolean)) msg.textContent = T('Careful: the top row is reached!', 'Pas op: de bovenste rij is bereikt!');
      }
      function end(win) {
        if (over) return;
        over = true;
        sel = -1; showMates();
        ctx.clearSave();
        const reached = st.top >= goal;
        const data = { top: st.top, moves: st.moves, rows: st.rows, clock: pace === 'clock', close: st.close };
        const rows = [[T('Score', 'Score'), App.fmtNum(st.score)], [T('Highest', 'Hoogste'), String(st.top)], [T('Moves', 'Zetten'), String(st.moves)]];
        board.appendChild(h('div', { class: 'overlay' }, h('div', null, h('h3', null, win ? T('Goal reached', 'Doel gehaald') : T('Pushed out of the top', 'Uit de bovenkant geduwd')), h('p', null, T(App.fmtNum(st.score) + ' points', App.fmtNum(st.score) + ' punten')))));
        ctx.timeout(() => {
          if (isLevel) ctx.finish({ win, score: st.score, data, stats: rows, title: win ? T('You made a ' + goal, 'Je hebt een ' + goal + ' gemaakt') : T('Pushed out of the top', 'Uit de bovenkant geduwd'), text: win ? T('In ' + st.moves + ' moves.', 'In ' + st.moves + ' zetten.') : T('Your highest block was ' + st.top + '. The goal was ' + goal + '.', 'Je hoogste blok was ' + st.top + '. Het doel was ' + goal + '.') });
          else ctx.finish({ win: reached, score: st.score, data, stats: rows, title: T('Pushed out of the top', 'Uit de bovenkant geduwd'), text: reached ? T('You made a ' + st.top + '.', 'Je hebt een ' + st.top + ' gemaakt.') : T('Your highest block was ' + st.top + '. Can you make a ' + goal + ' next time?', 'Je hoogste blok was ' + st.top + '. Lukt een ' + goal + ' de volgende keer?') });
        }, reduced ? 50 : 450);
      }

      /* ---------- tap, keyboard and drag ---------- */
      /** A tap or Enter on cell i. */
      function tapCell(i) {
        if (busy || over) return;
        if (sel < 0) { if (st.grid[i]) pick(i); return; }
        if (i === sel) { settle(false); return; }
        if (st.grid[i] === st.grid[sel] && meltInto(i)) { settle(true); return; }
        if (!st.grid[i]) { if (slideTo(i)) settle(false); else ctx.sfx.bad(); return; }
        pick(i); // another block: hold that one instead
      }
      let drag = null;
      function cellAt(e) {
        const r = cells.getBoundingClientRect(), c = Math.floor(((e.clientX - r.left) / r.width) * C), rr = Math.floor(((e.clientY - r.top) / r.height) * R);
        return c < 0 || rr < 0 || c >= C || rr >= R ? -1 : rr * C + c;
      }
      ctx.on(cells, 'pointerdown', (e) => {
        if (busy || over || (e.button && e.button !== 0)) return;
        const i = cellAt(e);
        if (i < 0) return;
        e.preventDefault();
        if (sel >= 0 && i !== sel) { tapCell(i); return; } // second tap of tap-tap
        if (!st.grid[i]) return;
        try { cells.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
        const again = sel === i;
        if (!again) pick(i);
        drag = { id: e.pointerId, moved: false, again };
      });
      ctx.on(cells, 'pointermove', (e) => {
        if (!drag || drag.id !== e.pointerId || sel < 0) return;
        const j = cellAt(e);
        if (j < 0 || j === sel) return;
        drag.moved = true;
        if (st.grid[j] === st.grid[sel]) { if (meltInto(j)) { drag = null; settle(true); } return; }
        if (!st.grid[j]) {
          if (!slideTo(j)) {
            // fast drags: go as far as possible towards the pointer
            const r = reach(st.grid, C, sel);
            let bestC = -1, bd = 1e9;
            r.forEach((_, c) => { const d = Math.abs((c % C) - (j % C)) + Math.abs(Math.floor(c / C) - Math.floor(j / C)); if (d < bd) { bd = d; bestC = c; } });
            if (bestC >= 0 && bestC !== sel) slideTo(bestC);
          }
        }
      });
      const up = (e) => {
        if (!drag || drag.id !== e.pointerId) return;
        const d = drag;
        drag = null;
        if (sel < 0) return;
        // let go after dragging: the block stays and falls; a tap on the held block puts it back; a first tap keeps
        // it picked up for a second tap
        if (d.moved || d.again) settle(false);
      };
      ctx.on(cells, 'pointerup', up);
      ctx.on(cells, 'pointercancel', up);
      ctx.input.grid(cells, '.rt-c', { cols: C, start: N - Math.ceil(C / 2), activate: (el) => tapCell(+el.dataset.i) });
      ctx.input.on('back', () => { if (sel < 0) return false; sel = -1; showMates(); msg.textContent = ''; return undefined; });
      ctx.input.on('tertiary', () => { if (!busy && !over) pushRow(true); }, { keys: { n: 'tertiary', N: 'tertiary' } });

      if (pace === 'clock') {
        ctx.interval(() => {
          if (over || busy || document.hidden || ctx.finished) return;
          if (st.since === 0 && st.moves === 0 && !st.started) return; // the clock starts with the first move
          st.tick += 0.25;
          if (st.tick >= ctx.tune('clock')) pushRow(false);
          else stats();
        }, 250);
        ctx.on(cells, 'pointerdown', () => { st.started = true; });
        ctx.on(window, 'keydown', () => { st.started = true; });
      }

      renderAll();
      stats();
      ctx.save(st);
      if (isLevel && st.top >= goal) end(true);
      msg.textContent = T('Drag a block onto an equal one.', 'Sleep een blok naar een gelijk blok.');
    },
  });
})(window.App);
