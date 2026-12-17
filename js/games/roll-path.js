/* Rolling Path: a sliding puzzle with track tiles. Slide the tiles into the empty space, as in a fifteen puzzle, until
   the track runs without a break from the ball on the start tile to the hole on the goal tile; then the ball rolls
   home. The start and goal tiles (and, on harder boards, a few bolted track tiles) never move. A puzzle is made from a
   solved board: a random track from start to goal, loose spare tiles around it, then the empty space wanders around at
   random, so the puzzle can always be put back. Any track that joins start and goal counts, not only the original one.
   See docs/game-contract.md for the contract and all ctx functions. */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- tiles and the board ----------
     A tile is a mask with bit d set for an opening in direction d (0 up, 1 right, 2 down, 3 left): straights 5 and 10,
     bends 3, 6, 12 and 9, a plain tile 0; start and goal tiles have one opening. */
  const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];
  const PIECES = [5, 10, 3, 6, 12, 9];
  const nbOf = (n, i, d) => { const r = ((i / n) | 0) + DR[d], c = (i % n) + DC[d]; return r < 0 || c < 0 || r >= n || c >= n ? -1 : r * n + c; };
  const dirTo = (n, a, b) => (b === a - n ? 0 : b === a + 1 ? 1 : b === a + n ? 2 : 3);

  /** Follows the track from the start: the cells it runs through in order, and whether it reaches the goal.
      at[cell] = tile id or -1 (the empty space); m[id] = mask; s, g = the start and goal cells. */
  function follow(n, at, m, s, g) {
    const cells = [s];
    let cur = s, d = m[at[s]].toString(2).length - 1; // the start's only opening
    for (let guard = 0; guard < n * n; guard++) {
      const nx = nbOf(n, cur, d);
      if (nx < 0 || at[nx] < 0) return { cells, ok: false };
      const mm = m[at[nx]], back = (d + 2) & 3;
      if (!((mm >> back) & 1)) return { cells, ok: false };
      cells.push(nx);
      if (nx === g) return { cells, ok: true };
      const rest = mm & ~(1 << back);
      if (!rest || nx === s) return { cells, ok: false };
      d = rest.toString(2).length - 1;
      cur = nx;
    }
    return { cells, ok: false };
  }

  /** A solved board: { n, at, m, kind, s, g, empty } with kind[id] 's' | 'g' | 'p' (bolted) | '' (slides). */
  function makeBoard(rng, n, pins, spare) {
    const N = n * n, border = [];
    for (let i = 0; i < N; i++) { const r = (i / n) | 0, c = i % n; if (r === 0 || c === 0 || r === n - 1 || c === n - 1) border.push(i); }
    const md = (a, b) => Math.abs(((a / n) | 0) - ((b / n) | 0)) + Math.abs((a % n) - (b % n));
    for (let at = 0; at < 60; at++) {
      const s = rng.pick(border), far = border.filter((b) => md(b, s) >= n - 1 && b !== s);
      if (!far.length) continue;
      const g = rng.pick(far);
      // a random self-avoiding track between them, as long as fits with room to spare
      const room = N - 2 - 1 - spare, want = Math.max(md(s, g) - 1, Math.min(room, Math.round(room * (0.55 + rng.next() * 0.35))));
      const path = walk(rng, n, s, g, want, room);
      if (!path) continue;
      const inPath = new Set(path);
      // bolted track tiles: never next to start or goal, and the sliding cells must stay one connected area
      const bolted = new Set();
      for (const c of rng.shuffle(path.slice(1, -1))) {
        if (bolted.size >= pins) break;
        if (md(c, s) < 2 || md(c, g) < 2) continue;
        bolted.add(c);
        if (!connected(n, (i) => i !== s && i !== g && !bolted.has(i))) bolted.delete(c);
      }
      if (!connected(n, (i) => i !== s && i !== g && !bolted.has(i))) continue;
      const free = [];
      for (let i = 0; i < N; i++) if (!inPath.has(i)) free.push(i);
      if (!free.length) continue;
      const at = new Array(N).fill(-1), m = [], kind = [];
      const put = (cell, mask, k) => { at[cell] = m.length; m.push(mask); kind.push(k); };
      path.forEach((c, k) => {
        if (k === 0) { put(c, 1 << dirTo(n, c, path[1]), 's'); return; }
        if (k === path.length - 1) { put(c, 1 << dirTo(n, c, path[k - 1]), 'g'); return; }
        put(c, (1 << dirTo(n, c, path[k - 1])) | (1 << dirTo(n, c, path[k + 1])), bolted.has(c) ? 'p' : '');
      });
      const empty = rng.pick(free);
      free.forEach((c) => { if (c !== empty) put(c, rng.next() < 0.22 ? 0 : rng.pick(PIECES), ''); });
      return { n, at, m, kind, s, g, empty };
    }
    return null;
  }
  /** A self-avoiding walk of cells from s to g with about `want` cells in between (at most `max`), or null. */
  function walk(rng, n, s, g, want, max) {
    let best = null, nodes = 0;
    const seen = new Uint8Array(n * n), path = [s];
    seen[s] = 1;
    (function go(c) {
      if (best && best.length - 2 >= want) return;
      if (++nodes > 4000) return;
      for (const d of rng.shuffle([0, 1, 2, 3])) {
        const nx = nbOf(n, c, d);
        if (nx < 0 || seen[nx]) continue;
        if (nx === g) {
          if (path.length - 1 <= max && (!best || Math.abs(path.length - 1 - want) < Math.abs(best.length - 2 - want))) best = path.concat([g]);
          continue;
        }
        if (path.length - 1 >= max) continue;
        seen[nx] = 1; path.push(nx);
        go(nx);
        path.pop(); seen[nx] = 0;
        if (best && best.length - 2 >= want) return;
      }
    })(s);
    return best && best.length >= 3 ? best : null;
  }
  function connected(n, ok) {
    const N = n * n, cells = [];
    for (let i = 0; i < N; i++) if (ok(i)) cells.push(i);
    if (!cells.length) return false;
    const seen = new Uint8Array(N), q = [cells[0]];
    seen[cells[0]] = 1;
    for (let k = 0; k < q.length; k++) for (let d = 0; d < 4; d++) { const b = nbOf(n, q[k], d); if (b >= 0 && !seen[b] && ok(b)) { seen[b] = 1; q.push(b); } }
    return q.length === cells.length;
  }
  /** Moves the empty space `steps` times at random (never straight back), only over sliding tiles. Returns the trail of
      empty-space cells, with steps that undo the one before taken out. */
  function scramble(rng, b, steps) {
    const { n, at, kind } = b;
    const trail = [b.empty];
    let e = b.empty, prev = -1;
    const slides = (c) => c >= 0 && (at[c] < 0 || kind[at[c]] === '');
    for (let k = 0; k < steps || (k < steps + 60 && follow(n, at, b.m, b.s, b.g).ok); k++) {
      const all = [0, 1, 2, 3].map((d) => nbOf(n, e, d)).filter(slides), fwd = all.filter((c) => c !== prev);
      const opts = fwd.length ? fwd : all; // a dead end: back out of it
      if (!opts.length) break;
      const c = rng.pick(opts);
      at[e] = at[c]; at[c] = -1; prev = e; e = c;
      if (trail.length >= 2 && trail[trail.length - 2] === e) trail.pop(); else trail.push(e);
    }
    b.empty = e;
    return trail;
  }

  /* ---------- difficulty, levels, tune ---------- */
  const LVL = { easy: [3, 24, 0], normal: [4, 70, 0], hard: [5, 160, 1], expert: [6, 320, 2] }; // size, scramble steps, bolted tiles
  const LVL_SEG = [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')], ['expert', T('Expert', 'Expert')]];
  const LEVELS = (() => {
    const out = [];
    for (let k = 0; k < 10; k++) out.push({ n: 3, mix: 4 + k * 2, pins: 0 });
    for (let k = 0; k < 10; k++) out.push({ n: 4, mix: 12 + k * 3, pins: 0 });
    for (let k = 0; k < 10; k++) out.push({ n: 4, mix: 40 + k * 4, pins: k >= 5 ? 1 : 0 });
    for (let k = 0; k < 10; k++) out.push({ n: 5, mix: 40 + k * 6, pins: k >= 7 ? 1 : 0 });
    for (let k = 0; k < 10; k++) out.push({ n: 5, mix: 90 + k * 8, pins: 1 + (k >= 6 ? 1 : 0) });
    for (let k = 0; k < 10; k++) out.push({ n: 6, mix: 100 + k * 12, pins: 1 + (k >> 2) });
    return out;
  })();
  /* Endless levels (after the fixed 60): 5×5 and 6×6 boards in turn, scrambled further each time (from 160 towards 420
     steps of the empty space) and with one to three bolted tiles. */
  function endlessLevel(k) {
    return { n: k % 2 ? 6 : 5, mix: Math.round(App.levels.grow(k, 160, 420, 30)), pins: 1 + (k % 3) };
  }
  /** Moves for three stars: at most the scramble itself after its back-and-forth steps are taken out is a fair target,
      but that can't be known up front; so the stars go by the board's size and scramble. */
  const par = (n, mix) => Math.round(Math.min(mix, n * n * 3) * 0.6 + n * 2);
  function rollLevel(L) {
    const t3 = par(L.n, L.mix), t2 = t3 * 2;
    return {
      options: { n: L.n, mix: L.mix, pins: L.pins },
      goal: L.pins ? T(`Lay the track on a ${L.n}×${L.n} board with bolted tiles`, `Leg de baan op een bord van ${L.n}×${L.n} met vastgeschroefde tegels`) : T(`Lay the track on a ${L.n}×${L.n} board`, `Leg de baan op een bord van ${L.n}×${L.n}`),
      stars: [t2 * 2, t2, t3],
    };
  }
  const TUNE = [
    { key: 'size', name: T('Board size', 'Bordgrootte'), desc: T('Rows and columns more or fewer than the difficulty (3×3 to 7×7).', 'Rijen en kolommen meer of minder dan de moeilijkheid (3×3 tot 7×7).'), min: -1, max: 1, step: 1, def: 0, restart: true, fmt: (v) => (v > 0 ? '+' + v : String(v)) },
    { key: 'mix', name: T('Scramble', 'Husselen'), desc: T('How far the tiles are shuffled, compared with the difficulty.', 'Hoe ver de tegels door elkaar staan, vergeleken met de moeilijkheid.'), min: 0.2, max: 3, step: 0.1, def: 1, restart: true, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'pins', name: T('Bolted tiles', 'Vaste tegels'), desc: T('Extra track tiles bolted to the board, which never move.', 'Extra baantegels die vastzitten en nooit bewegen.'), min: 0, max: 3, step: 1, def: 0, restart: true },
    { key: 'spare', name: T('Spare room', 'Speelruimte'), desc: T('Cells kept free of track: more room makes it easier, and adds loose tiles that fit nowhere.', 'Vakjes zonder baan: meer ruimte maakt het makkelijker, en geeft losse tegels die nergens horen.'), min: 1, max: 6, step: 1, def: 2, restart: true },
    { key: 'roll', name: T('Rolling speed', 'Rolsnelheid'), desc: T('How fast the ball rolls home at the end.', 'Hoe snel de bal aan het eind naar huis rolt.'), min: 0.5, max: 2.5, step: 0.1, def: 1, feel: true, fmt: (v) => Math.round(v * 100) + '%' },
  ];

  /* ---------- look ---------- */
  const K = '#231F2A';
  const END = [[50, 0], [100, 50], [50, 100], [0, 50]];
  /** The groove of a tile: a straight, a bend, or a stub into the middle (start and goal). */
  function groove(mask) {
    const ds = [0, 1, 2, 3].filter((d) => (mask >> d) & 1);
    if (!ds.length) return '';
    const [a, b] = ds.map((d) => END[d]);
    return ds.length === 1 ? `M${a[0]} ${a[1]}L50 50` : (ds[0] + 2) % 4 === ds[1] ? `M${a[0]} ${a[1]}L${b[0]} ${b[1]}` : `M${a[0]} ${a[1]}Q50 50 ${b[0]} ${b[1]}`;
  }
  function tileSvg(mask, kind) {
    const p = groove(mask);
    let body = '';
    if (p) body += `<path class="rp-go" d="${p}"/><path class="rp-gi" d="${p}"/><path class="rp-gl" d="${p}"/>`;
    else body += '<path class="rp-crack" d="M24 30l10 8 4 12M70 62l-6 10 4 8"/>';
    if (kind === 's') body += '<circle class="rp-pad" cx="50" cy="50" r="22"/><circle class="rp-ball" cx="50" cy="50" r="15"/><path class="rp-bgl" d="M43 45a8 8 0 0 1 6-6"/>';
    if (kind === 'g') body += '<circle class="rp-hole-r" cx="50" cy="50" r="21"/><circle class="rp-hole" cx="50" cy="50" r="14"/><path class="rp-flag" d="M60 46V18l17 7-17 7"/>';
    if (kind) body += '<g class="rp-bolt"><circle cx="13" cy="13" r="5"/><circle cx="87" cy="13" r="5"/><circle cx="13" cy="87" r="5"/><circle cx="87" cy="87" r="5"/></g>';
    return `<svg viewBox="0 0 100 100" aria-hidden="true">${body}</svg>`;
  }
  const css = `
  .rp { display: flex; flex-direction: column; align-items: center; gap: 10px; width: min(100%, 440px); margin-inline: auto; }
  .rp-board { --rp-sh: var(--ill-shadow); --g: clamp(3px, 1vw, 5px); position: relative; width: 100%; aspect-ratio: 1; box-sizing: border-box; border: 2px solid var(--ill-ink); border-radius: 16px;
    background: var(--p-felt); box-shadow: inset 0 -5px 0 rgba(0, 0, 0, .25), 0 4px 0 var(--rp-sh); touch-action: none; user-select: none; -webkit-user-select: none; }
  [data-theme="dark"] .rp-board { --rp-sh: rgba(0, 0, 0, .55); }
  .rp-in { position: absolute; inset: clamp(8px, 2.6vw, 13px); }
  .rp-slot { position: absolute; left: 0; top: 0; width: calc((100% - (var(--n) - 1) * var(--g)) / var(--n)); height: calc((100% - (var(--n) - 1) * var(--g)) / var(--n)); border-radius: 8px;
    background: var(--p-felt-d); box-shadow: inset 0 3px 0 rgba(0, 0, 0, .25); transform: translate(calc(var(--x) * (100% + var(--g))), calc(var(--y) * (100% + var(--g)))); }
  .rp-t { all: unset; box-sizing: border-box; position: absolute; left: 0; top: 0; width: calc((100% - (var(--n) - 1) * var(--g)) / var(--n)); height: calc((100% - (var(--n) - 1) * var(--g)) / var(--n));
    transform: translate(calc(var(--x) * (100% + var(--g))), calc(var(--y) * (100% + var(--g)))); transition: transform var(--glide, .13s) var(--ease); cursor: pointer;
    border-radius: 8px; border: 2px solid var(--ill-ink); background: var(--p-wood); box-shadow: inset 0 -4px 0 color-mix(in srgb, var(--p-wood-d) 80%, transparent), inset 0 2px 0 rgba(255, 240, 210, .45); -webkit-tap-highlight-color: transparent; }
  .rp-t.fix { cursor: default; background: color-mix(in srgb, var(--p-wood-d) 70%, var(--p-cream)); }
  .rp-t:focus-visible { outline: 3px solid var(--p-yellow); outline-offset: 1px; }
  .rp-t svg { display: block; width: 100%; height: 100%; }
  .rp-go { fill: none; stroke: ${K}; stroke-width: 36; }
  .rp-gi { fill: none; stroke: #8A5A35; stroke-width: 26; transition: stroke .25s; }
  .rp-gl { fill: none; stroke: rgba(255, 240, 210, .35); stroke-width: 3; stroke-dasharray: 2 9; stroke-linecap: round; }
  .rp-t.lit .rp-gi { stroke: #3A78C9; }
  .rp-t.lit .rp-gl { stroke: #D2EDFF; stroke-dasharray: 8 8; }
  .rp-crack { fill: none; stroke: rgba(35, 31, 42, .3); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
  .rp-pad { fill: #8A5A35; stroke: ${K}; stroke-width: 3; }
  .rp-ball { fill: #D6453D; stroke: ${K}; stroke-width: 4; }
  .rp-bgl { fill: none; stroke: rgba(255, 255, 255, .8); stroke-width: 3.5; stroke-linecap: round; }
  .rp-hole-r { fill: #F2C641; stroke: ${K}; stroke-width: 3; }
  .rp-hole { fill: ${K}; }
  .rp-flag { fill: #FBF6EA; stroke: ${K}; stroke-width: 3; stroke-linejoin: round; }
  .rp-bolt circle { fill: #CDC6B8; stroke: ${K}; stroke-width: 2.4; }
  .rp-t.lit.g .rp-hole-r { fill: #4E9F5E; }
  .rp-t.bump { animation: rp-no .2s; }
  .rp-roller { position: absolute; left: 0; top: 0; width: calc((100% - (var(--n) - 1) * var(--g)) / var(--n)); aspect-ratio: 1; pointer-events: none; z-index: 4; display: none; }
  .rp-roller.on { display: block; }
  .rp-roller svg { width: 100%; height: 100%; }
  .rp-board.done .rp-t.s .rp-ball, .rp-board.done .rp-t.s .rp-bgl { display: none; }
  .rp-legend { margin: 0; font-size: 12.5px; color: var(--muted); text-align: center; max-width: 440px; line-height: 1.4; }
  @keyframes rp-no { 25% { translate: -3px 0; } 75% { translate: 3px 0; } }
  @media (prefers-reduced-motion: reduce) { .rp-t { transition: none; } .rp-t.bump { animation: none; } }
  `;

  App.register({
    id: 'roll-path',
    name: T('Rolling Path', 'Rollend pad'),
    cat: 'logic',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Slide the track tiles around until the ball can roll from the start to the hole.', 'Schuif de baantegels rond tot de bal van de start naar het gat kan rollen.'),
    tags: 'sliding tiles track path ball roll fifteen schuiven tegels baan pad bal rollen',
    icon: '<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path d="M8 3.5v4a4.5 4.5 0 0 0 4.5 4.5H20.5"/><circle cx="8" cy="16" r="2"/><path d="M12 12v8.5"/>',
    art: (function () {
      const O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
      return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#7B5CC8" ${O}/>` +
        '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
        '<ellipse cx="24" cy="41" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
        `<rect x="8" y="10" width="32" height="30" rx="5" fill="#A8743F" ${O}/><rect x="8" y="7" width="32" height="30" rx="5" fill="#D9A86C" ${O}/>` +
        `<path d="M8 23H17Q24 23 24 30V37" fill="none" stroke="${K}" stroke-width="11"/><path d="M8 23H17Q24 23 24 30V37" fill="none" stroke="#3A78C9" stroke-width="7"/>` +
        '<path d="M9 23h7" stroke="#D2EDFF" stroke-width="1.6" stroke-dasharray="2.5 2.5"/>' +
        `<circle cx="31" cy="16" r="6" fill="#D6453D" ${O}/><path d="M28.6 14.4a3 3 0 0 1 2.2-2" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>` +
        '<path d="M11 9.6h8" stroke="rgba(255,255,255,.55)" stroke-width="1.6" stroke-linecap="round"/>';
    })(),
    help: T(`<p>Slide the tiles into the empty space, as in a sliding puzzle, until the track runs without a break from the <b>ball</b> on the start tile to the <b>hole with the flag</b> on the goal tile. Then the ball rolls home.</p>
      <ul><li><b>Tap</b> a tile next to the empty space to slide it in. A tile further along the same row or column takes the tiles in between along.</li>
      <li>The arrow keys slide a tile into the empty space from that side.</li>
      <li>Track that already joins the start turns blue. Darker tiles with bolts (start, goal and some track tiles) never move.</li>
      <li>Any track that joins start and goal counts, and not every loose tile is needed.</li></ul>
      <p><b>Undo</b> slides the last tile back. <b>Hint</b> slides a tile one step towards a solution. Every tile you slide counts as a move.</p>`,
    `<p>Schuif de tegels in het lege vak, zoals bij een schuifpuzzel, tot de baan zonder onderbreking loopt van de <b>bal</b> op de starttegel naar het <b>gat met de vlag</b> op de doeltegel. Dan rolt de bal naar huis.</p>
      <ul><li><b>Tik</b> op een tegel naast het lege vak om hem erin te schuiven. Een tegel verderop in dezelfde rij of kolom neemt de tegels ertussen mee.</li>
      <li>De pijltjestoetsen schuiven een tegel van die kant het lege vak in.</li>
      <li>Baan die al op de start aansluit wordt blauw. Donkere tegels met boutjes (start, doel en soms baantegels) bewegen nooit.</li>
      <li>Elke baan die start en doel verbindt telt, en niet elke losse tegel is nodig.</li></ul>
      <p><b>Ongedaan maken</b> schuift de laatste tegel terug. <b>Hint</b> schuift een tegel een stap richting een oplossing. Elke verschoven tegel telt als een zet.</p>`),
    controls: [
      { keys: 'Arrows', pad: 'dpad', touch: T('Tap a tile', 'Tik op een tegel'), do: T('Slide a tile into the empty space', 'Tegel in het lege vak schuiven') },
      { keys: 'Ctrl+Z', pad: 'LB', touch: T('Tap the Undo button', 'Tik op Ongedaan maken'), do: T('Undo', 'Ongedaan maken') },
      { keys: 'H', pad: 'RB', touch: T('Tap the Hint button', 'Tik op Hint'), do: T('Hint', 'Hint') },
    ],
    tutorial: {
      options: { lvl: 'easy' },
      seed: 2026,
      steps: [
        { target: '.rp-t.s', text: T('The ball waits on the start tile. Lay a track from here to the hole with the flag.', 'De bal wacht op de starttegel. Leg een baan van hier naar het gat met de vlag.') },
        { target: '.rp-board', waitFor: 'slide', text: T('Tap a tile next to the empty space to slide it in.', 'Tik op een tegel naast het lege vak om hem erin te schuiven.') },
        { target: '.rp-board', text: T('Track that joins the start turns blue. Join it all the way to the hole and the ball rolls home!', 'Baan die op de start aansluit wordt blauw. Verbind hem helemaal tot het gat en de bal rolt naar huis!') },
      ],
    },
    score: { unit: 'moves', better: 'min' },
    daily: true,
    zen: { hide: ['time'] },
    undo: true,
    hints: { cost: T('Costs a star', 'Kost een ster') },
    tune: TUNE,
    css,
    bestLabel: (rec) => { const w = rec.get('stat:wins', 0); return w ? T(w + ' rolled home', w + ' keer thuis') : null; },
    levels: {
      count: LEVELS.length,
      get: (k) => rollLevel(LEVELS[k - 1]),
      endless: (k) => rollLevel(endlessLevel(k)),
      worlds: [[T('Marble run', 'Knikkerbaan'), 1], [T('Garden path', 'Tuinpad'), 11], [T('Bolted down', 'Vastgeschroefd'), 21], [T('Big board', 'Groot bord'), 31], [T('Maze runner', 'Doolhof'), 41], [T('Grand tour', 'Grote ronde'), 51]],
    },
    achievements: [
      { id: 'thrift', name: T('Straight to the hole', 'Recht naar het gat'), desc: T('Solve a 5×5 or bigger board in at most 60 moves without hints.', 'Los een bord van 5×5 of groter op in hoogstens 60 zetten, zonder hints.'), icon: 'starFill', test: (e) => e.win && !e.hints && e.data && e.data.n >= 5 && e.score <= 60 },
      { id: 'big', name: T('Long way round', 'Lange omweg'), desc: T('Solve a 6×6 board.', 'Los een bord van 6×6 op.'), icon: 'crown', test: (e) => e.win && e.data && e.data.n >= 6 },
      { id: 'quick', name: T('Rolling start', 'Vliegende start'), desc: T('Solve a 4×4 or bigger board within 30 seconds.', 'Los een bord van 4×4 of groter op binnen 30 seconden.'), icon: 'bolt', test: (e) => e.win && e.data && e.data.n >= 4 && e.data.time <= 30 },
      { id: 'w50', name: T('Track layer', 'Baanlegger'), desc: T('Roll the ball home 50 times.', 'Rol de bal 50 keer naar huis.'), icon: 'trophy', test: () => App.records('roll-path').get('stat:wins', 0) >= 50 },
    ],

    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const lvl = isLevel ? null : ctx.option('lvl', 'normal');
      const base = LVL[lvl] || LVL.normal;
      const n = isLevel ? ctx.option('n', 4) : Math.max(3, Math.min(7, base[0] + ctx.tune('size')));
      const mix = isLevel ? ctx.option('mix', 40) : Math.max(4, Math.round(base[1] * ctx.tune('mix') * (n * n) / (base[0] * base[0])));
      const pins = isLevel ? ctx.option('pins', 0) : Math.min(n - 2, base[2] + ctx.tune('pins'));
      const spare = isLevel ? 2 : ctx.tune('spare');
      const N = n * n;
      const reduced = App.reducedMotion();

      /* ---------- the puzzle: resume a saved one made with the same values, or make one from the seed ---------- */
      const tk = [n, mix, pins, spare, isLevel ? ctx.session.level : lvl].join();
      let st = ctx.load();
      const okSave = st && st.v === 1 && st.tk === tk && Array.isArray(st.at) && st.at.length === N && Array.isArray(st.trail);
      if (!okSave) {
        let b, trail;
        for (let k = 0; k < 8; k++) { // (rarely) still solved after the scramble: another board
          b = makeBoard(ctx.rng, n, k < 4 ? pins : 0, k < 4 ? Math.min(spare, N - 5) : 1);
          if (!b) continue;
          trail = scramble(ctx.rng, b, mix);
          if (!follow(n, b.at, b.m, b.s, b.g).ok) break;
        }
        st = { v: 1, tk, at: b.at, m: b.m, kind: b.kind, s: b.s, g: b.g, trail, moves: 0, hints: 0, time: 0 };
      }
      const { at, m, kind, s, g } = st;
      let empty = at.indexOf(-1), done = false;
      const undo = [];
      const slides = (c) => c >= 0 && at[c] >= 0 && kind[at[c]] === '';

      const bar = ctx.bar([
        { key: 'moves', label: T('Moves', 'Zetten'), value: st.moves, hl: true },
        { key: 'track', label: T('Joined', 'Aangesloten'), value: '' },
        { key: 'time', label: T('Time', 'Tijd'), value: ctx.fmtTime(st.time) },
      ]);
      const timer = ctx.timer((sec) => bar.set('time', ctx.fmtTime(sec)));
      timer.reset(st.time);

      const inner = h('div', { class: 'rp-in' });
      const board = h('div', { class: 'rp-board', style: { '--n': n } }, inner);
      for (let i = 0; i < N; i++) { const sl = h('div', { class: 'rp-slot' }); sl.style.setProperty('--x', i % n); sl.style.setProperty('--y', (i / n) | 0); inner.appendChild(sl); }
      const tiles = m.map((mask, id) => {
        const el = h('button', { type: 'button', class: 'rp-t' + (kind[id] ? ' fix ' + kind[id] : ''), dataset: { id } });
        el.innerHTML = tileSvg(mask, kind[id]);
        inner.appendChild(el);
        return el;
      });
      const roller = h('div', { class: 'rp-roller', 'aria-hidden': 'true' });
      roller.innerHTML = `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="15" fill="#D6453D" stroke="${K}" stroke-width="4"/><path d="M43 45a8 8 0 0 1 6-6" fill="none" stroke="rgba(255,255,255,.8)" stroke-width="3.5" stroke-linecap="round"/></svg>`;
      inner.appendChild(roller);

      const SHAPE = (mask) => (mask === 0 ? T('Plain tile', 'Lege tegel') : mask === 5 || mask === 10 ? T('Straight track', 'Recht stuk baan') : T('Bend', 'Bocht'));
      let last = null;
      function render() {
        board.style.setProperty('--glide', (reduced ? 0 : 130) + 'ms');
        const f = follow(n, at, m, s, g), lit = new Set(f.cells);
        at.forEach((id, c) => {
          if (id < 0) return;
          const el = tiles[id];
          el.style.setProperty('--x', c % n); el.style.setProperty('--y', (c / n) | 0);
          el.classList.toggle('lit', lit.has(c));
          const what = kind[id] === 's' ? T('Start with the ball', 'Start met de bal') : kind[id] === 'g' ? T('Goal with the hole', 'Doel met het gat') : SHAPE(m[id]) + (kind[id] === 'p' ? ', ' + T('bolted', 'vastgeschroefd') : '');
          el.setAttribute('aria-label', what + (lit.has(c) && kind[id] !== 's' ? ', ' + T('joined', 'aangesloten') : ''));
        });
        bar.set('moves', st.moves);
        bar.set('track', (f.cells.length - 1) + (f.ok ? ' ✓' : ''));
        ctx.canUndo(undo.length > 0 && !done);
        ctx.canHint(!done);
        last = f;
        return f;
      }
      const persist = () => { st.time = timer.get(); if (!done) ctx.save(st); };

      /** Slides the tile in cell c into the empty space (one step); no checks. */
      function step(c) {
        at[empty] = at[c]; at[c] = -1;
        const tr = st.trail;
        if (tr.length >= 2 && tr[tr.length - 2] === c) tr.pop(); else tr.push(c);
        empty = c;
      }
      /** Slides the tiles between cell c and the empty space towards it; false when it can't. */
      function slideFrom(c, why) {
        if (done || c === empty || c < 0 || at[c] < 0) return false;
        const er = (empty / n) | 0, ec = empty % n, r = (c / n) | 0, k = c % n;
        if (r !== er && k !== ec) return false;
        const dd = r === er ? (k < ec ? -1 : 1) : (r < er ? -n : n);
        for (let x = empty + dd; ; x += dd) { if (!slides(x)) return false; if (x === c) break; }
        const group = [];
        while (empty !== c) { group.push(empty); step(empty + dd); }
        if (why !== 'undo') { undo.push(group); st.moves += group.length; ctx.tutorialStep('slide'); }
        timer.start();
        ctx.tone(440 + Math.min(group.length, 4) * 40, 0.04, 'sine', 0.03);
        const f = render();
        persist();
        if (f.ok) win();
        return true;
      }
      function nope(c) {
        const id = at[c];
        if (id < 0 || reduced) return;
        const el = tiles[id];
        el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
        ctx.tone(150, 0.05, 'square', 0.015);
      }
      ctx.onUndo(() => {
        if (done) return;
        const group = undo.pop();
        if (!group) return;
        for (let k = group.length - 1; k >= 0; k--) { const c = group[k]; step(c); }
        ctx.tone(380, 0.05, 'sine', 0.03);
        render(); persist();
      });
      /** A shortcut to a solved board within a few slides (breadth-first, capped), else one step back along the trail. */
      function hintCell() {
        const key = (a) => a.join(',');
        const seen = new Set([key(at)]), q = [{ a: at.slice(), e: empty, first: -1 }];
        for (let k = 0; k < q.length && k < 4000; k++) {
          const cur = q[k];
          for (let d = 0; d < 4; d++) {
            const c = nbOf(n, cur.e, d);
            if (c < 0 || cur.a[c] < 0 || kind[cur.a[c]] !== '') continue;
            const a = cur.a.slice();
            a[cur.e] = a[c]; a[c] = -1;
            const kk = key(a);
            if (seen.has(kk)) continue;
            seen.add(kk);
            const first = cur.first < 0 ? c : cur.first;
            if (follow(n, a, m, s, g).ok) return first;
            q.push({ a, e: c, first });
          }
        }
        const tr = st.trail;
        return tr.length >= 2 ? tr[tr.length - 2] : -1;
      }
      ctx.onHint(() => {
        if (done) return false;
        const c = hintCell();
        if (c < 0 || !slides(c)) return false;
        st.hints++;
        const id = at[c];
        slideFrom(c, 'hint');
        if (!done) { const el = tiles[id]; el.animate([{ filter: 'brightness(1.35)' }, { filter: 'none' }], { duration: 700 }); }
        return true;
      });

      /** The ball's way along the track, in cell units (centres of the cells it passes, bends through their curve). */
      function route(cells) {
        const pts = [];
        const xy = (c) => [(c % n) + 0.5, ((c / n) | 0) + 0.5];
        cells.forEach((c, k) => {
          const [x, y] = xy(c);
          if (k === 0 || k === cells.length - 1) { pts.push([x, y]); return; }
          const a = cells[k - 1], b = cells[k + 1], da = dirTo(n, c, a), db = dirTo(n, c, b);
          pts.push([x + DC[da] * 0.5, y + DR[da] * 0.5]);
          if ((da + 2) % 4 !== db) pts.push([x + (DC[da] + DC[db]) * 0.25, y + (DR[da] + DR[db]) * 0.25]);
          else pts.push([x, y]);
        });
        const [lx, ly] = xy(cells[cells.length - 1]), pa = cells[cells.length - 2];
        pts.splice(pts.length - 1, 0, [lx + DC[dirTo(n, cells[cells.length - 1], pa)] * 0.5, ly + DR[dirTo(n, cells[cells.length - 1], pa)] * 0.5]);
        return pts;
      }
      function win() {
        if (done) return;
        done = true; timer.stop();
        ctx.clearSave();
        ctx.setStat('wins', ctx.stat('wins', 0) + 1);
        render();
        const cells = last.cells, t = timer.get();
        let ms = 300;
        if (!reduced) {
          const pts = route(cells), seg = 150 / ctx.tune('roll');
          ms = pts.length * seg;
          board.classList.add('done');
          roller.classList.add('on');
          roller.animate(pts.map(([x, y], k) => ({ transform: `translate(calc(${x - 0.5} * (100% + var(--g))), calc(${y - 0.5} * (100% + var(--g)))) rotate(${k * 70}deg)`, offset: k / (pts.length - 1) })), { duration: ms, easing: 'ease-in', fill: 'forwards' });
          cells.forEach((c, k) => ctx.timeout(() => ctx.tone(300 + k * 30, 0.05, 'triangle', 0.03), (k / cells.length) * ms));
        }
        ctx.timeout(() => { [523, 659, 784].forEach((fq, k) => ctx.timeout(() => ctx.tone(fq, 0.12, 'triangle', 0.05), k * 90)); ctx.vibrate(30); }, ms);
        ctx.timeout(() => ctx.finish({
          win: true, score: st.moves, hints: st.hints, data: { n, mix, pins, time: t, track: cells.length },
          title: T('Rolled home', 'Thuis gerold'),
          text: T(`A track of ${cells.length} tiles, laid in ${st.moves} moves.`, `Een baan van ${cells.length} tegels, gelegd in ${st.moves} zetten.`),
          stats: [[T('Moves', 'Zetten'), st.moves], [T('Time', 'Tijd'), ctx.fmtTime(t)], [T('Track', 'Baan'), cells.length]],
        }), ms + 450);
      }

      ctx.on(inner, 'pointerdown', (e) => {
        if (e.button > 0 || done) return;
        const el = e.target.closest && e.target.closest('.rp-t');
        if (!el) return;
        e.preventDefault();
        const c = at.indexOf(+el.dataset.id);
        if (!slideFrom(c)) nope(c);
      });
      ctx.on(inner, 'click', (e) => { // Enter / Space on a focused tile, or assistive tech
        if (e.detail !== 0) return;
        const el = e.target.closest && e.target.closest('.rp-t');
        if (!el) return;
        const c = at.indexOf(+el.dataset.id);
        if (!slideFrom(c)) nope(c);
      });
      ctx.keys((e) => {
        const er = (empty / n) | 0, ec = empty % n;
        // the arrow is the way the tile moves, so the tile lies on the other side of the empty space
        const map = { ArrowLeft: ec < n - 1 ? empty + 1 : -1, ArrowRight: ec > 0 ? empty - 1 : -1, ArrowUp: er < n - 1 ? empty + n : -1, ArrowDown: er > 0 ? empty - n : -1 };
        if (!(e.key in map)) return;
        e.preventDefault();
        if (map[e.key] >= 0 && !slideFrom(map[e.key])) nope(map[e.key]);
      });

      const newBtn = isLevel || ctx.locked ? null : ctx.btn(T('New puzzle', 'Nieuwe puzzel'), () => { ctx.clearSave(); ctx.restart(); }, 'ghost', 'restart');
      const seg = isLevel ? null : ctx.optionSeg('lvl', LVL_SEG, 'normal');
      const legend = h('p', { class: 'rp-legend' }, T('Tap a tile next to the empty space, or use the arrow keys. Bolted tiles stay put.', 'Tik op een tegel naast het lege vak, of gebruik de pijltjestoetsen. Tegels met boutjes blijven liggen.'));
      root.append(bar, h('div', { class: 'rp' }, board, legend), seg || newBtn ? h('div', { class: 'g-row' }, seg, newBtn) : '');
      render();
      if (st.moves) timer.start();
      persist();
    },
  });

  /* For tests: the generator (tests/roll-path.spec.mjs). */
  App.rollPath = { makeBoard, scramble, follow };
})(window.App);
