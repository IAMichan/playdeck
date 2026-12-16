/* Drop Merge: drop numbered blocks into a well of five columns. Equal blocks that touch (below, left or right) melt
   into the block that just landed: two make double, three make four times as much, and so on. The well then settles
   and a block that moved can melt again: a chain. Values are stored as powers of two (1 = 2, 2 = 4 …). The blocks come
   from a stream drawn from the seed, one draw per block, so the same seed and the same drops give the same blocks
   (daily, duels, levels), also after resuming. */
(function (App) {
  'use strict';
  const T = App.T;

  /** Lets every column settle (row 0 is the top). Returns the moves [from, to]. */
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
  function groupOf(grid, C, i) {
    const R = grid.length / C, v = grid[i], seen = new Set([i]), stack = [i];
    while (stack.length) {
      const c = stack.pop(), r = Math.floor(c / C), x = c % C;
      const nb = [r > 0 ? c - C : -1, r < R - 1 ? c + C : -1, x > 0 ? c - 1 : -1, x < C - 1 ? c + 1 : -1];
      for (const j of nb) if (j >= 0 && !seen.has(j) && grid[j] === v) { seen.add(j); stack.push(j); }
    }
    return [...seen];
  }
  const height = (grid, C, col) => { let n = 0; for (let i = col; i < grid.length; i += C) if (grid[i]) n++; return n; };
  /** Can a block of value e go into this column? A full column only takes a block equal to its top one. */
  const canDrop = (grid, C, col, e) => { const R = grid.length / C, hgt = height(grid, C, col); return hgt < R || grid[col] === e; };
  /**
   * Drops e into col and lets everything melt and settle. Returns null when the column is full,
   * else { grid, land, steps, pts, chain, top }: steps are { from: [cells], to, e, pts, chain, fall: [[from, to]], grid }.
   */
  function drop(grid0, C, col, e) {
    const grid = grid0.slice(), R = grid.length / C, hgt = height(grid, C, col);
    let land, active;
    const steps = [];
    let pts = 0, chain = 0;
    if (hgt < R) {
      land = (R - 1 - hgt) * C + col;
      grid[land] = e;
      active = [land];
    } else if (grid[col] === e) {
      // a full column whose top block is equal: they melt at once in the top cell
      land = col - C; // above the well
      chain = 1;
      grid[col] = e + 1;
      pts += 2 ** (e + 1);
      steps.push({ from: [land], to: col, e: e + 1, pts: 2 ** (e + 1), chain, fall: [], pre: grid.slice(), grid: grid.slice() });
      active = [col];
    } else return null;
    let guard = 0;
    while (guard++ < 100) {
      let target = -1, g = null;
      for (const c of active) { if (!grid[c]) continue; const gg = groupOf(grid, C, c); if (gg.length >= 2) { target = c; g = gg; break; } }
      if (target < 0) break;
      chain++;
      const ne = grid[target] + g.length - 1, p = 2 ** ne * chain;
      g.forEach((x) => { if (x !== target) grid[x] = 0; });
      grid[target] = ne;
      pts += p;
      const pre = grid.slice(), moves = fall(grid, C);
      const step = { from: g.filter((x) => x !== target), to: target, e: ne, pts: p, chain, fall: moves, pre, grid: grid.slice() };
      steps.push(step);
      // the new block first (where it fell to), then every block that moved
      const moved = moves.find((m) => m[0] === target);
      active = [moved ? moved[1] : target, ...moves.filter((m) => m[0] !== target).map((m) => m[1])];
    }
    return { grid, land, steps, pts, chain, top: Math.max(0, ...grid) };
  }
  App.dropMergeRules = { fall, groupOf, height, canDrop, drop };

  const fmt = (e) => { const v = 2 ** e; return v >= 1e6 ? Math.round(v / 1048576) + 'M' : v >= 1e4 ? Math.round(v / 1024) + 'K' : String(v); };

  /* Levels: make a block; stars for doing it in few drops. Par measured with a computer player that looks one drop ahead. */
  const LV = [6, 7, 7, 8, 8, 8, 9, 9, 9, 9, 10, 10, 10, 10, 11, 11, 11, 11, 12, 12];
  const par = (e) => [1, 1, 1, 2, 4, 12, 25, 40, 58, 86, 180, 255, 345, 470, 560, 800, 1100][e] || 1100;
  function dmLevel(e, slim) {
    const p = par(e), t3 = Math.round(p * 1.1 + 3), t2 = Math.round(p * 1.6 + 8);
    const options = { goal: e };
    if (slim) options.cols = 4;
    return {
      options,
      goal: T('Make ' + fmt(e) + (slim ? ' in a narrow well' : ''), 'Maak ' + fmt(e) + (slim ? ' in een smalle put' : '')),
      stars: (res) => { const d = (res.data && res.data.drops) || 1e9; return d <= t3 ? 3 : d <= t2 ? 2 : 1; },
      starsText: T('Stars: 3★ ≤ ' + t3 + ' drops · 2★ ≤ ' + t2 + ' drops', 'Sterren: 3★ ≤ ' + t3 + ' worpen · 2★ ≤ ' + t2 + ' worpen'),
    };
  }
  /* Endless: 2048, 2048 in a narrow well of four columns, or 4096, in turn. */
  const dmEndless = (k) => App.levels.cycle(k, [() => dmLevel(11), () => dmLevel(11, true), () => dmLevel(12)])();

  const TUNE = [
    { key: 'rows', name: T('Well depth', 'Diepte van de put'), min: 5, max: 9, step: 1, def: 7, restart: true },
    { key: 'spread', name: T('Kinds of blocks', 'Soorten blokken'), desc: T('How many different numbers can come.', 'Hoeveel verschillende getallen er kunnen komen.'), min: 3, max: 7, step: 1, def: 5 },
    { key: 'peek', name: T('Blocks shown ahead', 'Vooruit getoond'), desc: T('How many of the next blocks you can see.', 'Hoeveel van de volgende blokken je ziet.'), min: 0, max: 3, step: 1, def: 1 },
    { key: 'speed', name: T('Fall speed', 'Valsnelheid'), desc: T('How fast the blocks fall on screen.', 'Hoe snel de blokken op het scherm vallen.'), min: 0.5, max: 2.5, step: 0.1, def: 1, feel: true, fmt: (v) => Math.round(v * 100) + '%' },
  ];

  const css = `
  .dm { display: flex; flex-direction: column; gap: 10px; margin: 0 auto; }
  .dm-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .dm-next { display: flex; align-items: center; gap: 6px; font: 750 12.5px var(--round); color: var(--muted); }
  .dm-mini { width: 34px; height: 34px; position: relative; container-type: inline-size; }
  .dm-mini.small { width: 26px; height: 26px; opacity: .8; }
  .dm-mini .dm-t { position: absolute; inset: 0; width: auto; height: auto; left: 0; top: 0; }
  .dm-mini .dm-t b { inset: 0 0 3px; font-size: 40cqw; border-radius: 9px; }
  .dm-goal { font-size: 13px; color: var(--muted); margin: 0; }
  .dm-goal b { color: var(--ink); }
  .dm-board { --dm-sh: var(--ill-shadow); position: relative; padding: 8px; border: 2px solid var(--ill-ink); border-radius: 20px; box-shadow: 0 4px 0 var(--dm-sh);
    background: linear-gradient(180deg, color-mix(in srgb, var(--p-blue) 30%, var(--surface)), color-mix(in srgb, var(--p-blue) 14%, var(--surface-2))); user-select: none; -webkit-user-select: none; touch-action: manipulation; }
  [data-theme="dark"] .dm-board { --dm-sh: rgba(0, 0, 0, .55); }
  .dm-field { position: relative; container-type: inline-size; }
  .dm-cols { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(var(--C), 1fr); z-index: 5; }
  .dm-col { position: relative; padding: 0; border: 0; background: none; cursor: pointer; border-radius: 12px; -webkit-tap-highlight-color: transparent; }
  .dm-col:focus-visible { outline: none; }
  .dm-bg { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(var(--C), 1fr); gap: 0; }
  .dm-bg i { margin: 0 3%; border-radius: 10px; background: color-mix(in srgb, var(--ink) 6%, transparent); transition: background .12s; }
  .dm-bg i.on { background: color-mix(in srgb, var(--p-yellow) 30%, transparent); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--ill-ink) 35%, transparent); }
  .dm-bg i.full { background: repeating-linear-gradient(135deg, transparent 0 7px, color-mix(in srgb, var(--p-red) 16%, transparent) 7px 12px); }
  .dm-layer { position: absolute; inset: 0; }
  .dm-t { position: absolute; left: calc(var(--x) * 100% / var(--C)); top: calc(var(--y) * 100% / var(--R)); width: calc(100% / var(--C)); height: calc(100% / var(--R)); z-index: 1;
    transition: top var(--dm-fall, .18s) cubic-bezier(.45, 0, .8, .6), left .15s var(--ease), opacity .15s, transform .15s; }
  .dm-t b { position: absolute; inset: 5% 6% 9%; display: grid; place-items: center; border-radius: 20%; background: var(--c); color: var(--fg, var(--ill-ink)); border: 2px solid var(--ill-ink); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .16), 0 3px 0 var(--ill-ink);
    font: 900 calc(38cqw / var(--C)) / 1 var(--round); letter-spacing: -.03em; font-variant-numeric: tabular-nums; }
  .dm-t b::before { content: ""; position: absolute; left: 12%; top: 9%; width: 26%; height: 10%; border-radius: 99px; background: rgba(255, 255, 255, .55); }
  .dm-t.d3 b { font-size: calc(31cqw / var(--C)); } .dm-t.d4 b { font-size: calc(24cqw / var(--C)); }
  .dm-t.hover { opacity: .9; z-index: 2; } .dm-t.hover b { box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .16), 0 3px 0 var(--ill-ink), 0 0 0 3px var(--p-yellow); }
  .dm-t.ghost { opacity: .35; } .dm-t.ghost b { border-style: dashed; box-shadow: none; }
  .dm-t.suck { opacity: 0; transform: scale(.5); }
  .dm-t.pop b { animation: dm-pop .32s var(--ease) both; }
  .dm-t.land b { animation: dm-land .22s ease-out both; }
  @keyframes dm-pop { 0% { transform: scale(.5); } 55% { transform: scale(1.22); } 100% { transform: scale(1); } }
  @keyframes dm-land { 0% { transform: scaleY(.82) scaleX(1.1); } 100% { transform: none; } }
  .dm-float { position: absolute; z-index: 6; pointer-events: none; transform: translate(-50%, -50%); font: 900 18px / 1 var(--round); background: var(--p-yellow); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 99px; padding: 3px 9px; box-shadow: 0 2px 0 var(--ill-ink); animation: dm-float .9s var(--ease) both; white-space: nowrap; }
  @keyframes dm-float { 0% { transform: translate(-50%, -20%) scale(.6); opacity: 0; } 20% { transform: translate(-50%, -70%) scale(1.05); opacity: 1; } 75% { opacity: 1; } 100% { transform: translate(-50%, -170%); opacity: 0; } }
  .dm-board.thump { animation: dm-thump .25s ease-out; }
  @keyframes dm-thump { 0% { transform: translateY(0); } 35% { transform: translateY(4px); } 100% { transform: none; } }
  .dm-board .overlay { z-index: 8; border-radius: inherit; cursor: default; }
  .dm-hint { font-size: 12.5px; color: var(--muted); text-align: center; margin: 0; }
  .dm-k1 { --c: var(--p-paper); } .dm-k2 { --c: var(--p-yellow); } .dm-k3 { --c: var(--p-orange); } .dm-k4 { --c: var(--p-pink); }
  .dm-k5 { --c: var(--p-teal); } .dm-k6 { --c: var(--p-green); } .dm-k7 { --c: var(--p-blue); --fg: var(--p-paper); } .dm-k8 { --c: var(--p-purple); --fg: var(--p-paper); }
  .dm-k9 { --c: var(--p-red); --fg: var(--p-paper); } .dm-k10 { --c: var(--p-navy); --fg: var(--p-yellow); } .dm-k11 { --c: var(--ill-ink); --fg: var(--p-yellow); }
  .dm-k12 { --c: color-mix(in srgb, var(--p-wood) 55%, var(--p-cream)); } .dm-k13 { --c: var(--p-felt); --fg: var(--p-paper); } .dm-k14 { --c: var(--p-wood-d); --fg: var(--p-paper); }
  .dm-k11 b::after, .dm-k12 b::after, .dm-k13 b::after, .dm-k14 b::after { content: ""; position: absolute; inset: 3px; border-radius: 16%; border: 1.5px dashed currentColor; opacity: .55; }
  @media (prefers-reduced-motion: reduce) { .dm-t { transition: none; } .dm-t b, .dm-float, .dm-board.thump { animation: none !important; } }
  `;

  const icon = '<path d="M4 5v14a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19V5"/><rect x="7" y="14.5" width="5" height="4.5" rx="1"/><rect x="12" y="14.5" width="5" height="4.5" rx="1"/><rect x="9.5" y="3" width="5" height="4.5" rx="1"/><path d="M12 9v3M10.5 10.8L12 12.3l1.5-1.5"/>';
  const K = '#231F2A', O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
  const blk = (x, y, fill, d) => `<rect x="${x}" y="${y + 2.4}" width="12" height="12" rx="3" fill="${K}" ${O}/><rect x="${x}" y="${y}" width="12" height="12" rx="3" fill="${fill}" ${O}/>` +
    `<path d="M${x + 2.4} ${y + 2.6}h3" stroke="rgba(255,255,255,.7)" stroke-width="1.6" stroke-linecap="round"/>` +
    `<text x="${x + 6}" y="${y + 9.2}" text-anchor="middle" font-family="Nunito, ui-rounded, sans-serif" font-weight="900" font-size="${d.length > 1 ? 6.6 : 8}" fill="${K}">${d}</text>`;
  const art = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#3A78C9" ${O}/>` +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
    '<ellipse cx="24" cy="42.5" rx="17" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
    `<path d="M7 13v24.5a3 3 0 0 0 3 3h28a3 3 0 0 0 3-3V13" fill="#22324F" ${O}/>` +
    '<path d="M10 17v19M38 17v19" stroke="rgba(255,255,255,.25)" stroke-width="1.6" stroke-linecap="round"/>' +
    blk(11, 26, '#EE8E33', '8') + blk(24, 26, '#E0679A', '16') + blk(17.5, 4.5, '#EE8E33', '8') +
    '<path d="M23.5 19.5v3.5M21.6 21.4l1.9 1.9 1.9-1.9" fill="none" stroke="#FBF6EA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';

  App.register({
    id: 'drop-merge',
    name: T('Drop Merge', 'Vallende blokken'),
    cat: 'puzzle',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Drop numbered blocks into a well and melt equal ones into ever bigger numbers.', 'Laat genummerde blokken in een put vallen en smelt gelijke samen tot steeds grotere getallen.'),
    tags: 'drop merge blocks numbers well column powers of two vallen samensmelten blokken getallen put kolom 2048',
    icon,
    art,
    help: T(`<p>Tap a column to drop the block in it. When the block lands next to an <b>equal</b> block (below, left or right), they melt into the block that landed: two make <b>double</b>, three make <b>four times</b> as much.</p>
      <p>The well then settles. A block that moves can melt again: a <b>chain</b>, and every link scores more. The box at the top shows which block comes next.</p>
      <p>A full column only takes a block equal to its top one. The game is over when the block fits in no column at all.</p>
      <p>Make <b>2048</b> to win, or keep going for the highest score. In the <b>levels</b> you make a certain block: the fewer drops, the more stars.</p>`,
    `<p>Tik op een kolom om het blok erin te laten vallen. Landt het blok naast een <b>gelijk</b> blok (eronder, links of rechts), dan smelten ze samen in het blok dat landde: twee worden het <b>dubbele</b>, drie worden <b>vier keer</b> zoveel.</p>
      <p>Daarna zakt alles in de put. Een blok dat verschuift kan weer samensmelten: een <b>ketting</b>, en elke schakel levert meer punten op. Het vakje bovenaan laat zien welk blok er hierna komt.</p>
      <p>Een volle kolom neemt alleen nog een blok dat gelijk is aan het bovenste. Het spel is voorbij als het blok in geen enkele kolom meer past.</p>
      <p>Maak <b>2048</b> om te winnen, of speel door voor de hoogste score. In de <b>levels</b> maak je een bepaald blok: hoe minder worpen, hoe meer sterren.</p>`),
    controls: [
      { keys: ['Left', 'Right'], pad: 'dpad', do: T('Choose a column', 'Kies een kolom') },
      { keys: ['Space', 'Enter', 'Down'], pad: 'A', touch: T('Tap a column', 'Tik op een kolom'), do: T('Drop the block', 'Blok laten vallen') },
      { keys: ['1', '2', '3', '4', '5'], do: T('Drop in that column', 'In die kolom laten vallen') },
    ],
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + App.fmtNum(v) : null; },
    achievements: [
      { id: 'b2048', name: T('Twenty forty-eight', 'Tweeduizendachtenveertig'), desc: T('Make a 2048 block.', 'Maak een blok van 2048.'), icon: 'trophy', test: (e) => e.data && e.data.top >= 11 },
      { id: 'b8192', name: T('Deep well', 'Diepe put'), desc: T('Make an 8192 block.', 'Maak een blok van 8192.'), icon: 'crown', test: (e) => e.data && e.data.top >= 13 },
      { id: 'chain4', name: T('Chain reaction', 'Kettingreactie'), desc: T('Melt four times with one drop.', 'Smelt vier keer samen met één worp.'), icon: 'bolt', test: (e) => e.data && e.data.chain >= 4 },
      { id: 'quad', name: T('Four in one', 'Vier in één'), desc: T('Melt four blocks at once.', 'Smelt vier blokken in één keer samen.'), icon: 'star', test: (e) => e.data && e.data.group >= 4 },
    ],
    levels: {
      count: LV.length,
      worlds: [[T('First drops', 'Eerste worpen'), 1], [T('Into the thousands', 'De duizenden in'), 8], [T('Deep well', 'Diepe put'), 14]],
      get: (n) => dmLevel(LV[n - 1] || LV[0], n % 3 === 0 && n > 5),
      endless: (k) => dmEndless(k),
    },
    tune: TUNE,
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const C = isLevel && +ctx.option('cols', 5) === 4 ? 4 : 5, R = ctx.tune('rows'), N = C * R;
      const goal = isLevel ? Math.max(3, Math.min(16, +ctx.option('goal', 9) || 9)) : 11; // free play: 2048
      const reduced = App.reducedMotion();
      const fallMs = (rows) => (reduced ? 0 : Math.round((90 + 28 * Math.max(1, rows)) / ctx.tune('speed')));

      /* ---------- state ---------- */
      const saved = ctx.load();
      const fresh = !(saved && saved.v === 1 && saved.C === C && Array.isArray(saved.grid) && saved.grid.length === N);
      const st = fresh ? { v: 1, C, seed: ctx.seed, grid: new Array(N).fill(0), k: 0, queue: [], score: 0, drops: 0, top: 0, chain: 0, group: 0, col: Math.floor(C / 2) } : saved;
      const stream = App.makeRng(st.seed >>> 0), draws = [];
      const draw = (i) => { while (draws.length <= i) draws.push(stream.next()); return draws[i]; };
      /** The next block: small numbers most; the range moves up once bigger blocks are in the well. */
      function spawn() {
        const x = draw(st.k++), top = st.top || 0;
        const lo = Math.max(1, top - 8), hi = Math.max(lo + 2, Math.min(top - 2, lo + ctx.tune('spread') - 1));
        const n = hi - lo + 1, tot = (n * (n + 1)) / 2;
        let t = x * tot;
        for (let j = 0; j < n; j++) { t -= n - j; if (t < 0) return lo + j; }
        return lo;
      }
      const fill = () => { while (st.queue.length < 4) st.queue.push(spawn()); };
      fill();

      /* ---------- view ---------- */
      const best = isLevel ? 0 : ctx.best('score') || 0;
      const bar = ctx.bar([
        { key: 'score', label: T('Score', 'Score'), value: 0, hl: true },
        isLevel ? { key: 'drops', label: T('Drops', 'Worpen'), value: 0 } : { key: 'best', label: T('Best', 'Record'), value: best ? App.fmtNum(best) : '–' },
        { key: 'top', label: T('Biggest', 'Grootste'), value: 2 },
      ]);
      const RR = R + 1; // one extra row on top: the block that waits
      const field = h('div', { class: 'dm-field', style: { aspectRatio: C + ' / ' + RR, '--C': C, '--R': RR } });
      const bgCols = Array.from({ length: C }, () => h('i'));
      const bg = h('div', { class: 'dm-bg', 'aria-hidden': 'true', style: { top: (100 / RR) + '%' } }, bgCols);
      const layer = h('div', { class: 'dm-layer', 'aria-hidden': 'true' });
      const colBtns = Array.from({ length: C }, (_, c) => h('button', { type: 'button', class: 'dm-col', dataset: { c } }));
      const cols = h('div', { class: 'dm-cols', role: 'group', 'aria-label': T('Columns of the well', 'Kolommen van de put') }, colBtns);
      field.append(bg, layer, cols);
      const board = h('div', { class: 'dm-board' }, field);
      const nextBox = h('div', { class: 'dm-next', 'aria-live': 'polite' });
      const goalEl = h('p', { class: 'dm-goal' }, T('Goal: ', 'Doel: '), h('b', null, fmt(goal)));
      const hint = h('p', { class: 'dm-hint' }, T('Tap a column to drop the block', 'Tik op een kolom om het blok te laten vallen'));
      const wrap = h('div', { class: 'dm', style: { width: 'min(100%, 400px, calc((100dvh - 330px) * ' + C + ' / ' + RR + ' + 20px))', minWidth: 'min(100%, 260px)' } }, h('div', { class: 'dm-top' }, goalEl, nextBox), board, hint);
      root.append(bar, wrap);

      const els = new Map(); // cell → element
      let hoverEl = null, ghostEl = null;
      function tileEl(e, x, y, cls) {
        const d = fmt(e).length;
        const el = h('div', { class: 'dm-t dm-k' + Math.min(14, e) + (d >= 3 ? ' d' + Math.min(4, d) : '') + (cls ? ' ' + cls : ''), style: { '--x': x, '--y': y } }, h('b', null, fmt(e)));
        layer.appendChild(el);
        return el;
      }
      const yOf = (i) => Math.floor(i / C) + 1;
      function setPos(el, i) { el.style.setProperty('--x', i % C); el.style.setProperty('--y', yOf(i)); }
      function renderAll(pops) {
        els.forEach((el) => el.remove()); els.clear();
        st.grid.forEach((e, i) => { if (e) els.set(i, tileEl(e, i % C, yOf(i), pops && pops.includes(i) ? 'pop' : '')); });
        labels();
      }
      function labels() {
        colBtns.forEach((b, c) => {
          const hgt = height(st.grid, C, c), topE = hgt ? st.grid[(R - hgt) * C + c] : 0;
          b.setAttribute('aria-label', T('Column ' + (c + 1) + ': ' + hgt + ' of ' + R + (topE ? ', top ' + fmt(topE) : ''), 'Kolom ' + (c + 1) + ': ' + hgt + ' van ' + R + (topE ? ', bovenste ' + fmt(topE) : '')));
          bgCols[c].classList.toggle('full', !canDrop(st.grid, C, c, st.queue[0]));
        });
      }
      function waiting() {
        if (hoverEl) hoverEl.remove();
        if (ghostEl) ghostEl.remove();
        hoverEl = ghostEl = null;
        bgCols.forEach((b, c) => b.classList.toggle('on', c === st.col && !busy && !over));
        if (over) return;
        const e = st.queue[0];
        hoverEl = tileEl(e, st.col, 0, 'hover');
        const hgt = height(st.grid, C, st.col);
        if (!busy && hgt < R) ghostEl = tileEl(e, st.col, R - hgt, 'ghost');
        const peek = ctx.tune('peek');
        nextBox.replaceChildren(...(peek ? [h('span', null, T('Next', 'Hierna'))] : []), ...st.queue.slice(1, 1 + peek).map((v, k) => {
          const m = h('div', { class: 'dm-mini' + (k ? ' small' : '') });
          const d = fmt(v).length;
          m.appendChild(h('div', { class: 'dm-t dm-k' + Math.min(14, v) + (d >= 3 ? ' d' + Math.min(4, d) : ''), style: { '--C': 1 } }, h('b', null, fmt(v))));
          return m;
        }));
        nextBox.setAttribute('aria-label', T('Now ' + fmt(e) + (peek ? ', next ' + fmt(st.queue[1]) : ''), 'Nu ' + fmt(e) + (peek ? ', hierna ' + fmt(st.queue[1]) : '')));
      }
      function stats() {
        bar.set('score', App.fmtNum(st.score));
        if (isLevel) bar.set('drops', st.drops); else bar.set('best', App.fmtNum(Math.max(best, st.score)) || '–');
        bar.set('top', fmt(Math.max(1, st.top)));
      }

      /* ---------- play ---------- */
      let busy = false, over = false;
      function float(i, text) {
        if (reduced) return;
        const el = h('div', { class: 'dm-float', style: { left: (((i % C) + 0.5) / C * 100) + '%', top: ((yOf(i) + 0.5) / RR * 100) + '%' } }, text);
        field.appendChild(el);
        ctx.timeout(() => el.remove(), 950);
      }
      function choose(c) {
        if (over) return;
        st.col = Math.max(0, Math.min(C - 1, c));
        if (!busy) waiting();
      }
      function dropIn(c) {
        if (busy || over || ctx.finished) return;
        st.col = c;
        const e = st.queue[0];
        const res = drop(st.grid, C, c, e);
        if (!res) { ctx.sfx.bad(); if (!reduced && board.animate) colBtns[c].animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 180 }); return; }
        busy = true;
        st.drops++;
        st.queue.shift();
        fill();
        ctx.tutorialStep('drop');
        // the block falls from the top row to where it lands
        const startRow = 0, landRow = res.land >= 0 ? yOf(res.land) : 0;
        if (hoverEl) { hoverEl.remove(); hoverEl = null; }
        if (ghostEl) { ghostEl.remove(); ghostEl = null; }
        bgCols.forEach((b) => b.classList.remove('on'));
        const el = tileEl(e, c, startRow, '');
        const ms = fallMs(landRow);
        layer.style.setProperty('--dm-fall', ms + 'ms');
        if (res.land >= 0) {
          els.set(res.land, el);
          void el.offsetWidth;
          el.style.setProperty('--y', landRow);
        }
        ctx.sfx.tap();
        let t = ms;
        ctx.timeout(() => { if (!reduced) { el.classList.add('land'); if (landRow >= R - 1) { board.classList.remove('thump'); void board.offsetWidth; board.classList.add('thump'); } } }, t);
        res.steps.forEach((s, n) => {
          ctx.timeout(() => {
            // the group slides into the target, which pops with its new number
            s.from.forEach((f) => { const x = f < 0 ? el : els.get(f); if (x) { setPos(x, s.to); x.classList.add('suck'); } });
          }, t);
          t += reduced ? 0 : 150;
          ctx.timeout(() => {
            // the merged state before settling: the target with its new number, the rest still in place
            st.grid = s.pre.slice();
            renderAll([s.to]);
            float(s.to, '+' + App.fmtNum(s.pts) + (s.chain > 1 ? ' ×' + s.chain : ''));
            ctx.tone(240 + Math.min(s.e, 16) * 50 + n * 30, 0.1, 'sine', 0.05);
            if (s.from.length >= 2 || s.chain >= 3) ctx.vibrate(15);
            // and settle
            if (s.fall.length) {
              const rows = Math.max(...s.fall.map(([f, to]) => (to - f) / C));
              layer.style.setProperty('--dm-fall', fallMs(rows) + 'ms');
              const dest = new Map(s.fall);
              requestAnimationFrame(() => {
                const next = new Map();
                els.forEach((x, k) => { if (dest.has(k)) { setPos(x, dest.get(k)); next.set(dest.get(k), x); } else next.set(k, x); });
                els.clear();
                next.forEach((x, k) => els.set(k, x));
              });
            }
          }, t);
          t += reduced ? 0 : 170 + (s.fall.length ? fallMs(Math.max(1, ...s.fall.map(([f, to]) => (to - f) / C))) : 0);
        });
        const before = st.top;
        st.score += res.pts;
        st.chain = Math.max(st.chain, res.chain);
        st.group = Math.max(st.group, ...res.steps.map((s) => s.from.length + 1), 0);
        st.top = Math.max(st.top, res.top);
        const finalGrid = res.grid;
        ctx.save(Object.assign({}, st, { grid: finalGrid }));
        ctx.timeout(() => {
          st.grid = finalGrid;
          renderAll();
          busy = false;
          stats();
          if (st.top > before && st.top >= 8) hint.textContent = T('New biggest block: ' + fmt(st.top), 'Nieuw grootste blok: ' + fmt(st.top));
          if (res.chain >= 2) hint.textContent = T('Chain of ' + res.chain + '!', 'Ketting van ' + res.chain + '!');
          if (st.top >= goal && before < goal) { ctx.sfx.good(); ctx.vibrate([10, 30, 10]); if (!isLevel) ctx.toast(T('You made ' + fmt(goal) + '! Keep going for more points.', 'Je hebt ' + fmt(goal) + ' gemaakt! Ga door voor meer punten.')); }
          ctx.save(st);
          if (isLevel && st.top >= goal) return end(true);
          if (!anyDrop()) return end(false);
          waiting();
        }, t + 30);
      }
      const anyDrop = () => { for (let c = 0; c < C; c++) if (canDrop(st.grid, C, c, st.queue[0])) return true; return false; };
      function end(win) {
        if (over) return;
        over = true;
        waiting();
        ctx.clearSave();
        const reached = st.top >= goal;
        const data = { top: st.top, drops: st.drops, chain: st.chain, group: st.group };
        const rows = [[T('Score', 'Score'), App.fmtNum(st.score)], [T('Biggest block', 'Grootste blok'), fmt(st.top)], [T('Drops', 'Worpen'), String(st.drops)]];
        board.appendChild(h('div', { class: 'overlay' }, h('div', null, h('h3', null, win ? T('Goal reached', 'Doel gehaald') : T('The well is full', 'De put is vol')), h('p', null, T(App.fmtNum(st.score) + ' points', App.fmtNum(st.score) + ' punten')))));
        ctx.timeout(() => {
          if (isLevel) ctx.finish({ win, score: st.score, data, stats: rows, title: win ? T(fmt(goal) + ' made', fmt(goal) + ' gemaakt') : T('The well is full', 'De put is vol'), text: win ? T('In ' + st.drops + ' drops.', 'In ' + st.drops + ' worpen.') : T('Your biggest block was ' + fmt(st.top) + '. The goal was ' + fmt(goal) + '.', 'Je grootste blok was ' + fmt(st.top) + '. Het doel was ' + fmt(goal) + '.') });
          else ctx.finish({ win: reached, score: st.score, data, stats: rows, title: T('The well is full', 'De put is vol'), text: reached ? T('You made ' + fmt(st.top) + '.', 'Je hebt ' + fmt(st.top) + ' gemaakt.') : T('Your biggest block was ' + fmt(st.top) + '. Can you make ' + fmt(goal) + ' next time?', 'Je grootste blok was ' + fmt(st.top) + '. Lukt ' + fmt(goal) + ' de volgende keer?') });
        }, reduced ? 50 : 450);
      }

      /* ---------- input ---------- */
      ctx.on(cols, 'click', (e) => { const b = e.target.closest('.dm-col'); if (b) dropIn(+b.dataset.c); });
      ctx.on(cols, 'pointermove', (e) => { if (e.pointerType !== 'mouse') return; const b = e.target.closest('.dm-col'); if (b && +b.dataset.c !== st.col) choose(+b.dataset.c); });
      ctx.on(cols, 'focusin', (e) => { const b = e.target.closest('.dm-col'); if (b && +b.dataset.c !== st.col) choose(+b.dataset.c); });
      ctx.keys((e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || over) return;
        if (e.key === 'ArrowLeft' || e.key === 'a') { e.preventDefault(); choose(st.col - 1); colBtns[st.col].focus({ preventScroll: true }); }
        else if (e.key === 'ArrowRight' || e.key === 'd') { e.preventDefault(); choose(st.col + 1); colBtns[st.col].focus({ preventScroll: true }); }
        // Space and Enter on a focused column press that button (a click); elsewhere they drop in the chosen column
        else if (e.key === 'ArrowDown' || e.key === 's' || ((e.key === ' ' || e.key === 'Enter') && (!document.activeElement || document.activeElement === document.body))) {
          e.preventDefault();
          if (!e.repeat) dropIn(st.col);
        } else if (/^[1-9]$/.test(e.key) && +e.key <= C) { e.preventDefault(); choose(+e.key - 1); dropIn(+e.key - 1); }
      });

      renderAll();
      waiting();
      stats();
      ctx.save(st);
      if (isLevel && st.top >= goal) end(true);
      else if (!anyDrop()) end(false);
    },
  });
})(window.App);
