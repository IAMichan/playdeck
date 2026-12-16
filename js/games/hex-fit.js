/* Hex Fit: fill a shape of hexagon cells completely with the pieces you are given. Drag a piece onto the board, tap it
   to turn it a sixth of a turn.
   Every puzzle is made backwards: a shape is cut into connected pieces (lib.puzzle), so it always has a solution, and
   the hint simply puts one piece where it was cut from. All from ctx.rng, so daily challenges, duels and levels give
   the same puzzle to everyone. The rules are in App.hexFit for tests/hex-fit.spec.mjs. */
(function (App) {
  'use strict';
  const T = App.T;
  const INK = '#231F2A';
  const SQ3 = Math.sqrt(3);
  const PAL = [['#D6453D', '#A3302A'], ['#3A78C9', '#2A5796'], ['#F2C641', '#C49A22'], ['#4E9F5E', '#377645'], ['#7B5CC8', '#5A3F9A'], ['#EE8E33', '#B96620'], ['#E0679A', '#AE4772'], ['#2E9C9A', '#1F7271']];
  // axial directions in the order of the edges of a pointy hexagon (edge k has its middle at 60° + 60°·k)
  const DIRS = [[0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1], [1, 0]];
  const key = (q, r) => q + ',' + r;

  /* ---------- the rules: shapes, cutting them into pieces, turning ---------- */
  const lib = {
    /** A sixth of a turn clockwise around (0, 0), `k` times. */
    rot(cells, k) {
      let out = cells.map((c) => c.slice());
      for (let i = 0; i < ((k % 6) + 6) % 6; i++) out = out.map(([q, r]) => [0 - r, q + r]); // 0 - r: never -0
      return out;
    },
    hex(R) { const out = []; for (let q = -R; q <= R; q++) for (let r = -R; r <= R; r++) if (Math.abs(q + r) <= R) out.push([q, r]); return out; },
    /** A shape of about `n` cells of a kind: hex, tri, para, ring, star or blob (grown at random, kept compact). */
    shape(rng, kind, n) {
      const near = (opts) => opts.reduce((a, b) => (Math.abs(b[0] - n) < Math.abs(a[0] - n) ? b : a));
      let cells = null;
      if (kind === 'hex') { const [c, R] = near([[7, 1], [19, 2], [37, 3]]); if (Math.abs(c - n) <= 4) cells = lib.hex(R); }
      else if (kind === 'tri') {
        const [c, k] = near([3, 4, 5, 6, 7, 8].map((k) => [(k * (k + 1)) / 2, k]));
        if (Math.abs(c - n) <= 4) { cells = []; for (let q = 0; q < k; q++) for (let r = 0; r < k - q; r++) cells.push([q, r]); }
      } else if (kind === 'para') {
        let best = null;
        for (let a = 2; a <= 7; a++) for (let b = 2; b <= a; b++) if (!best || Math.abs(a * b - n) < Math.abs(best[0] * best[1] - n)) best = [a, b];
        if (Math.abs(best[0] * best[1] - n) <= 4) { cells = []; for (let q = 0; q < best[0]; q++) for (let r = 0; r < best[1]; r++) cells.push([q, r]); }
      } else if (kind === 'ring') {
        const [c, R] = near([[18, 2], [30, 3]]);
        // a hexagon without its middle (radius 2) or without its inner ring too (radius 3)
        if (Math.abs(c - n) <= 5) cells = lib.hex(R).filter(([q, r]) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) >= R - 1);
      } else if (kind === 'star') {
        const [c, R] = near([[13, 1], [25, 2]]);
        if (Math.abs(c - n) <= 5) { cells = lib.hex(R); for (const [dq, dr] of DIRS) cells.push([dq * (R + 1), dr * (R + 1)]); }
      }
      if (cells) return cells;
      // a blob: grow from the middle, a new cell more likely where it touches more of the shape
      const at = new Set([key(0, 0)]), out = [[0, 0]];
      let guard = 0;
      while (out.length < n && guard++ < 5000) {
        const front = new Map();
        for (const [q, r] of out) for (const [dq, dr] of DIRS) { const k2 = key(q + dq, r + dr); if (!at.has(k2)) front.set(k2, [q + dq, r + dr, (front.get(k2) || [0, 0, 0])[2] + 1]); }
        const list = [...front.values()], total = list.reduce((s, c) => s + c[2] ** 2.2, 0);
        let x = rng.next() * total, pick = list[0];
        for (const c of list) { x -= c[2] ** 2.2; if (x <= 0) { pick = c; break; } }
        at.add(key(pick[0], pick[1])); out.push([pick[0], pick[1]]);
      }
      return out;
    },
    /** Cuts a shape into connected pieces of `min` to `max` cells (a leftover too small joins a neighbour). Lists of cells. */
    partition(rng, cells, min, max) {
      let best = null;
      for (let attempt = 0; attempt < 12; attempt++) {
        const owner = new Map(cells.map(([q, r]) => [key(q, r), -1]));
        const freeN = (q, r) => DIRS.reduce((n, [dq, dr]) => n + (owner.get(key(q + dq, r + dr)) === -1 ? 1 : 0), 0);
        const pieces = [];
        for (;;) {
          const free = cells.filter(([q, r]) => owner.get(key(q, r)) === -1);
          if (!free.length) break;
          // start in a tight corner, so no lonely cells are left behind
          let lo = 9;
          for (const [q, r] of free) lo = Math.min(lo, freeN(q, r));
          const starts = free.filter(([q, r]) => freeN(q, r) === lo);
          const s0 = starts[Math.floor(rng.next() * starts.length)];
          const id = pieces.length, piece = [s0];
          owner.set(key(s0[0], s0[1]), id);
          const want = min + Math.floor(rng.next() * (max - min + 1));
          while (piece.length < want) {
            const front = [];
            for (const [q, r] of piece) for (const [dq, dr] of DIRS) { const c = [q + dq, r + dr]; if (owner.get(key(c[0], c[1])) === -1 && !front.some((f) => f[0] === c[0] && f[1] === c[1])) front.push(c); }
            if (!front.length) break;
            let lo2 = 9;
            for (const [q, r] of front) lo2 = Math.min(lo2, freeN(q, r));
            const tight = front.filter(([q, r]) => freeN(q, r) <= lo2 + (rng.next() < 0.35 ? 1 : 0));
            const c = tight[Math.floor(rng.next() * tight.length)];
            owner.set(key(c[0], c[1]), id); piece.push(c);
          }
          pieces.push(piece);
        }
        // pieces that came out too small join their smallest neighbour
        for (let guard = 0; guard < 50; guard++) {
          const small = pieces.findIndex((p) => p.length && p.length < Math.min(min, 2));
          if (small < 0) break;
          const near = new Set();
          for (const [q, r] of pieces[small]) for (const [dq, dr] of DIRS) { const o = owner.get(key(q + dq, r + dr)); if (o != null && o !== small) near.add(o); }
          if (!near.size) break;
          const to = [...near].sort((a, b) => pieces[a].length - pieces[b].length)[0];
          for (const c of pieces[small]) { owner.set(key(c[0], c[1]), to); pieces[to].push(c); }
          pieces[small] = [];
        }
        const out = pieces.filter((p) => p.length);
        const bad = out.filter((p) => p.length < min || p.length > max + 1).length;
        if (!best || bad < best.bad) best = { bad, out };
        if (!bad) break;
      }
      return best.out;
    },
    /** A whole puzzle: { cells, pieces: [{ cells (relative to the first), at, rot }] } where `at`/rot 0 is the solution. */
    puzzle(rng, spec) {
      const cells = lib.shape(rng, spec.kind, spec.n);
      const parts = lib.partition(rng, cells, spec.min, spec.max);
      const pieces = parts.map((p) => {
        const [q0, r0] = p[0];
        return { cells: p.map(([q, r]) => [q - q0, r - r0]), at: [q0, r0], rot: spec.turn === false ? 0 : 1 + Math.floor(rng.next() * 5) };
      });
      // shuffle the tray
      for (let i = pieces.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [pieces[i], pieces[j]] = [pieces[j], pieces[i]]; }
      return { cells, pieces };
    },
    /** Do the pieces, placed at their solution, cover the shape exactly once? */
    solved(cells, placed) {
      const need = new Set(cells.map(([q, r]) => key(q, r))), seen = new Set();
      for (const p of placed) for (const [q, r] of p) { const k2 = key(q, r); if (!need.has(k2) || seen.has(k2)) return false; seen.add(k2); }
      return seen.size === need.size;
    },
  };
  App.hexFit = lib;

  /* ---------- levels: four worlds of ten, then endless ---------- */
  const KINDS = ['blob', 'tri', 'hex', 'para', 'blob', 'star', 'blob', 'ring', 'tri', 'blob'];
  const SIZES = [[2, 3], [3, 4], [3, 5], [4, 5]];
  function fitLevel(n, k) {
    let o;
    if (k) {
      const G = App.levels;
      o = { kind: G.cycle(k, ['blob', 'star', 'para', 'blob', 'ring', 'tri']), n: Math.round(G.grow(k, 30, 44, 30)), min: 4, max: G.cycle(k, [5, 6, 5]) };
    } else {
      const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
      o = { kind: KINDS[i], n: Math.round(7 + w * 7 + i * 0.9), min: SIZES[w][0], max: SIZES[w][1] };
    }
    const par = Math.round(o.n * 5 + 10);
    return {
      options: o,
      goal: T(`Fill ${o.n} cells`, `Vul ${o.n} vakjes`),
      stars: (r) => (!r.win ? 0 : r.hints > 1 ? 1 : r.hints === 1 ? 2 : r.score <= par ? 3 : 2),
      starsText: T(`Stars: 3★ without hints within ${App.fmtTime(par)} · 2★ with at most one hint`, `Sterren: 3★ zonder hints binnen ${App.fmtTime(par)} · 2★ met hooguit één hint`),
    };
  }
  const DIFF = { easy: { n: 12, min: 3, max: 4 }, normal: { n: 20, min: 3, max: 5 }, hard: { n: 30, min: 4, max: 6 } };

  const TUNE = [
    { key: 'cells', name: T('Extra cells', 'Extra vakjes'), desc: T('More or fewer cells than the difficulty gives.', 'Meer of minder vakjes dan de moeilijkheid geeft.'), min: -6, max: 14, step: 1, def: 0, restart: true, fmt: (v) => (v > 0 ? '+' + v : String(v)) },
    { key: 'big', name: T('Largest piece', 'Grootste stuk'), desc: T('Cells in the largest piece. Bigger pieces mean fewer of them.', 'Vakjes in het grootste stuk. Grotere stukken betekent minder stukken.'), min: 3, max: 7, step: 1, def: 5, restart: true },
    { key: 'turn', name: T('Turned pieces', 'Gedraaide stukken'), desc: T('Pieces start turned, so you have to find the right way round.', 'Stukken beginnen gedraaid, dus je moet zelf de goede stand vinden.'), min: 0, max: 1, step: 1, def: 1, restart: true, fmt: (v) => (v ? T('On', 'Aan') : T('Off', 'Uit')) },
  ];

  const css = `
  .hf-wrap { max-width: min(460px, calc((100vh - 300px) * var(--hf-ar) + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px; background: var(--p-navy); box-shadow: 0 4px 0 var(--hf-sh); --hf-sh: var(--ill-shadow); user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .hf-wrap { --hf-sh: rgba(0, 0, 0, .6); }
  .hf-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; cursor: grab; }
  .hf-hint { font-size: 13px; color: var(--muted); text-align: center; max-width: 380px; }
  .hf-live { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  `;

  App.register({
    id: 'hex-fit',
    name: T('Hex Fit', 'Zeshoekpassen'),
    cat: 'puzzle',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Fill a honeycomb shape completely with the hexagon pieces you are given.', 'Vul een honingraatvorm helemaal met de zeshoekige stukken die je krijgt.'),
    tags: 'hexagon polyhex tangram jigsaw fit pieces shape puzzle zeshoek passen stukjes vorm legpuzzel',
    icon: '<path d="M8 3.5l3.5 2v4L8 11.5l-3.5-2v-4z"/><path d="M15.5 8l3.5 2v4l-3.5 2-3.5-2v-4z"/><path d="M8 12.5l3.5 2v4L8 20.5l-3.5-2v-4z"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#3A78C9" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="41.5" rx="15" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<g stroke="#231F2A" stroke-width="2" stroke-linejoin="round">' +
      '<path d="M17 10l6 3.5v7l-6 3.5-6-3.5v-7z" fill="#F6EBD3"/><path d="M29 10l6 3.5v7l-6 3.5-6-3.5v-7z" fill="#F6EBD3"/>' +
      '<path d="M11 23.5l6 3.5v7l-6 3.5-6-3.5v-7zM23 23.5l6 3.5v7l-6 3.5-6-3.5v-7z" fill="#A3302A" transform="translate(0 2)"/>' +
      '<path d="M11 23.5l6 3.5v7l-6 3.5-6-3.5v-7zM23 23.5l6 3.5v7l-6 3.5-6-3.5v-7z" fill="#D6453D"/>' +
      '<path d="M35 23.5l6 3.5v7l-6 3.5-6-3.5v-7z" fill="#C49A22" transform="translate(0 2)"/><path d="M35 23.5l6 3.5v7l-6 3.5-6-3.5v-7z" fill="#F2C641"/>' +
      '</g>' +
      '<path d="M8 27.5l2.4-1.4" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".8"/><path d="M32 27.5l2.4-1.4" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".8"/>',
    help: T(`<p>Fill the light shape at the top completely with the pieces below it. Every piece is needed and none may stick out or overlap.</p>
      <ul><li><b>Drag</b> a piece onto the board. It snaps into the cells.</li><li><b>Tap</b> a piece to turn it a sixth of a turn.</li><li>Drag a piece off the board to put it back.</li></ul>
      <p>Every puzzle has a solution, because it was made by cutting the shape into these very pieces. Stuck? A <b>hint</b> puts one piece where it belongs.</p>`,
    `<p>Vul de lichte vorm bovenaan helemaal met de stukken eronder. Elk stuk is nodig en geen stuk mag uitsteken of overlappen.</p>
      <ul><li><b>Sleep</b> een stuk naar het bord. Het klikt vast in de vakjes.</li><li><b>Tik</b> op een stuk om het een zesde slag te draaien.</li><li>Sleep een stuk van het bord af om het terug te leggen.</li></ul>
      <p>Elke puzzel heeft een oplossing, want hij is gemaakt door de vorm in precies deze stukken te knippen. Vast? Een <b>hint</b> legt één stuk op zijn plek.</p>`),
    controls: [
      { keys: 'X', pad: 'X', touch: T('Drag a piece', 'Sleep een stuk'), do: T('Pick the next piece', 'Volgende stuk kiezen') },
      { keys: ['R', 'Z'], pad: 'Y', touch: T('Tap a piece', 'Tik op een stuk'), do: T('Turn the piece', 'Stuk draaien') },
      { keys: 'Arrows', pad: 'dpad', do: T('Move it over the board', 'Over het bord schuiven') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Let go on the board', 'Loslaten op het bord'), do: T('Place it, or pick it up again', 'Neerleggen, of weer oppakken') },
      { keys: 'Backspace', touch: T('Drag it off the board', 'Sleep het van het bord'), do: T('Back to the tray', 'Terug naar de bak') },
    ],
    score: { unit: 'time', better: 'min' },
    daily: true,
    hints: { max: 3 },
    zen: { hide: ['time'] },
    bestLabel: (rec) => { const v = rec.get('stat:wins', 0); return v ? T(v + ' filled', v + ' gevuld') : null; },
    achievements: [
      { id: 'clean', name: T('Perfect fit', 'Past precies'), desc: T('Solve a hard puzzle without hints.', 'Los een moeilijke puzzel op zonder hints.'), icon: 'bulb', test: (e) => e.win && !e.hints && e.data && e.data.cells >= 28 },
      { id: 'fast', name: T('Quick fingers', 'Vlugge vingers'), desc: T('Solve a puzzle of 20 cells or more within a minute.', 'Los een puzzel van 20 vakjes of meer op binnen een minuut.'), icon: 'bolt', test: (e) => e.win && e.score <= 60 && e.data && e.data.cells >= 20 },
      { id: 'lv40', name: T('Honeycomb builder', 'Raatbouwer'), desc: T('Pass level 40.', 'Haal level 40.'), icon: 'crown', test: (e) => e.mode === 'level' && e.win && e.level === 40 },
    ],
    levels: {
      count: 40,
      get: (n) => fitLevel(n),
      endless: (k, n) => fitLevel(n, k),
      worlds: [[T('Small cuts', 'Kleine stukjes'), 1], [T('Honeycomb', 'Honingraat'), 11], [T('Big pieces', 'Grote stukken'), 21], [T('Master fitter', 'Meesterpasser'), 31]],
    },
    tune: TUNE,
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const free = !lvl && !ctx.locked;
      let spec;
      if (lvl) spec = { kind: ctx.option('kind', 'blob'), n: +ctx.option('n', 12), min: +ctx.option('min', 3), max: +ctx.option('max', 4) };
      else {
        const d = DIFF[ctx.option('size', 'normal')] || DIFF.normal;
        spec = { kind: ctx.rng.next() < 0.5 ? 'blob' : ['hex', 'tri', 'para', 'ring', 'star'][Math.floor(ctx.rng.next() * 5)], n: d.n, min: d.min, max: d.max };
        if (free) {
          spec.n = Math.max(6, d.n + ctx.tune('cells'));
          spec.max = ctx.tune('big'); spec.min = Math.min(spec.min, spec.max - 1);
          spec.turn = !!ctx.tune('turn');
        }
      }
      spec.min = Math.max(2, Math.min(spec.min, spec.max));
      const P = lib.puzzle(ctx.rng, spec);
      const SHAPE = P.cells, inShape = new Set(SHAPE.map(([q, r]) => key(q, r)));
      const pieces = P.pieces.map((p, i) => ({ id: i, cells: p.cells, sol: { at: p.at, rot: 0 }, rot: p.rot, at: null, col: i % PAL.length }));

      /* ---------- layout: the board on top, the tray under it, sizes from the puzzle ---------- */
      const W = 360;
      const px = (q, r) => [SQ3 * (q + r / 2), 1.5 * r]; // a cell's middle for hexagons of radius 1
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const [q, r] of SHAPE) { const [x, y] = px(q, r); x0 = Math.min(x0, x - SQ3 / 2); x1 = Math.max(x1, x + SQ3 / 2); y0 = Math.min(y0, y - 1); y1 = Math.max(y1, y + 1); }
      const S = Math.min(30, (W - 28) / (x1 - x0), 250 / (y1 - y0));
      const BH = (y1 - y0) * S + 28, ox = W / 2 - ((x0 + x1) / 2) * S, oy = 14 - y0 * S;
      const cellPx = (q, r) => { const [x, y] = px(q, r); return [ox + x * S, oy + y * S]; };
      // the tray: four pieces a row, each drawn at a size that fits the largest piece in any turn
      const COLN = 4, rows = Math.ceil(pieces.length / COLN), slotW = (W - 16) / COLN, slotH = Math.min(100, Math.max(74, 300 / rows));
      let ex = 1, ey = 1;
      for (const p of pieces) for (let k = 0; k < 6; k++) {
        const pts = lib.rot(p.cells, k).map(([q, r]) => px(q, r));
        const cx = pts.reduce((s, a) => s + a[0], 0) / pts.length, cy = pts.reduce((s, a) => s + a[1], 0) / pts.length;
        for (const [x, y] of pts) { ex = Math.max(ex, Math.abs(x - cx) + SQ3 / 2); ey = Math.max(ey, Math.abs(y - cy) + 1); }
      }
      const TS = Math.min(S * 0.75, (slotW / 2 - 5) / ex, (slotH / 2 - 6) / ey);
      const TRAY_Y = BH + 12, H = Math.round(TRAY_Y + rows * slotH + 12);
      const slotXY = (i) => [8 + (i % COLN) * slotW + slotW / 2, TRAY_Y + Math.floor(i / COLN) * slotH + slotH / 2];

      /* ---------- bar, canvas, text ---------- */
      const bar = ctx.bar([{ key: 'left', label: T('Pieces left', 'Stukken over'), value: pieces.length, hl: true }, { key: 'time', label: T('Time', 'Tijd'), value: ctx.fmtTime(0) }]);
      root.appendChild(bar);
      if (!lvl && !ctx.locked) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('size', [['easy', T('Small', 'Klein')], ['normal', T('Medium', 'Middel')], ['hard', T('Large', 'Groot')]], 'normal')));
      const { wrap, cv, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('hf-wrap');
      wrap.style.setProperty('--hf-ar', (W / H).toFixed(4));
      cv.setAttribute('role', 'img');
      cv.setAttribute('aria-label', T(`A honeycomb shape of ${SHAPE.length} cells to fill, with ${pieces.length} pieces below it`, `Een honingraatvorm van ${SHAPE.length} vakjes om te vullen, met ${pieces.length} stukken eronder`));
      const live = h('div', { class: 'hf-live', 'aria-live': 'polite' });
      root.append(live, h('div', { class: 'hf-hint' }, T('Drag the pieces into the shape. Tap a piece to turn it.', 'Sleep de stukken in de vorm. Tik op een stuk om het te draaien.')));
      const timer = ctx.timer((s) => bar.set('time', ctx.fmtTime(s)));
      timer.reset(0);
      let started = false, done = false, hintsUsed = 0;
      const go = () => { if (!started) { started = true; if (!ctx.zen) timer.start(); } };

      /* ---------- placing ---------- */
      const absCells = (p, rot, at) => lib.rot(p.cells, rot).map(([q, r]) => [q + at[0], r + at[1]]);
      function fits(p, rot, at) {
        const taken = new Set();
        for (const o of pieces) if (o !== p && o.at) for (const [q, r] of absCells(o, o.rot, o.at)) taken.add(key(q, r));
        return absCells(p, rot, at).every(([q, r]) => inShape.has(key(q, r)) && !taken.has(key(q, r)));
      }
      function ownerAt(q, r) { for (const o of pieces) if (o.at && absCells(o, o.rot, o.at).some((c) => c[0] === q && c[1] === r)) return o; return null; }
      const trayList = () => pieces.filter((p) => !p.at);
      function update() {
        bar.set('left', trayList().length);
        ctx.canHint(!done);
      }
      function check() {
        update();
        if (done) return;
        if (pieces.every((p) => p.at) && lib.solved(SHAPE, pieces.map((p) => absCells(p, p.rot, p.at)))) {
          done = true; timer.stop();
          ctx.tone(660, 0.1, 'triangle', 0.06); ctx.timeout(() => ctx.tone(880, 0.1, 'triangle', 0.06), 90); ctx.timeout(() => ctx.tone(1175, 0.18, 'triangle', 0.06), 180);
          flash = 1;
          const s = timer.get();
          ctx.timeout(() => ctx.finish({
            win: true, score: s, hints: hintsUsed, data: { cells: SHAPE.length, pieces: pieces.length },
            title: T('Filled!', 'Gevuld!'),
            text: T(`${pieces.length} pieces, ${SHAPE.length} cells in ${ctx.fmtTime(s)}.`, `${pieces.length} stukken, ${SHAPE.length} vakjes in ${ctx.fmtTime(s)}.`),
            stats: [[T('Time', 'Tijd'), ctx.fmtTime(s)], [T('Pieces', 'Stukken'), pieces.length], [T('Hints', 'Hints'), hintsUsed]],
          }), 700);
        }
      }
      function turn(p, pivot) {
        // a sixth of a turn around the cell `pivot` (index into p.cells) when on the board; back to the tray if it no longer fits
        const nr = (p.rot + 1) % 6;
        if (p.at) {
          const old = absCells(p, p.rot, p.at)[pivot || 0], rel = lib.rot(p.cells, nr)[pivot || 0];
          const at = [old[0] - rel[0], old[1] - rel[1]];
          p.rot = nr;
          if (fits(p, nr, at)) p.at = at; else p.at = null;
        } else p.rot = nr;
        ctx.tone(520, 0.04, 'triangle', 0.04);
        ctx.tutorialStep('turn');
        go(); check();
      }

      /* ---------- hint: one piece to where it was cut from ---------- */
      ctx.onHint(() => {
        if (done) return false;
        const solCells = (p) => absCells(p, 0, p.sol.at);
        const sameSet = (a, b) => a.length === b.length && a.every(([q, r]) => b.some((c) => c[0] === q && c[1] === r));
        const wrong = pieces.filter((p) => !p.at || !sameSet(absCells(p, p.rot, p.at), solCells(p)));
        if (!wrong.length) return false;
        // prefer a piece whose cells are still free, then the largest
        const freeFor = (p) => solCells(p).filter(([q, r]) => ownerAt(q, r)).length;
        wrong.sort((a, b) => freeFor(a) - freeFor(b) || b.cells.length - a.cells.length);
        const p = wrong[0];
        for (const [q, r] of solCells(p)) { const o = ownerAt(q, r); if (o && o !== p) o.at = null; }
        p.rot = 0; p.at = p.sol.at.slice();
        hintsUsed++; hintGlow = { p, t: 0 };
        go(); ctx.sfx.good(); check();
        return true;
      });

      /* ---------- pointer ---------- */
      let drag = null, flash = 0, hintGlow = null, sel = -1, cur = null, kbd = false;
      const toAxial = (x, y) => {
        const fx = (x - ox) / S, fy = (y - oy) / S;
        const q = (SQ3 / 3) * fx - fy / 3, r = (2 / 3) * fy, s = -q - r;
        let rq = Math.round(q), rr2 = Math.round(r); const rs = Math.round(s);
        const dq = Math.abs(rq - q), dr = Math.abs(rr2 - r), ds = Math.abs(rs - s);
        if (dq > dr && dq > ds) rq = -rr2 - rs; else if (dr > ds) rr2 = -rq - rs;
        return [rq, rr2];
      };
      /** The tray piece under a point, and the cell of it nearest to that point. */
      function trayAt(x, y) {
        const list = trayList();
        for (let i = 0; i < list.length; i++) {
          const [sx, sy] = slotXY(i);
          if (Math.abs(x - sx) < slotW / 2 && Math.abs(y - sy) < slotH / 2) {
            const pts = trayPts(list[i], i);
            let bi = 0, bd = Infinity;
            pts.forEach(([cx, cy], k) => { const d = Math.hypot(cx - x, cy - y); if (d < bd) { bd = d; bi = k; } });
            return { p: list[i], k: bi };
          }
        }
        return null;
      }
      function trayPts(p, i) {
        const [sx, sy] = slotXY(i), pts = lib.rot(p.cells, p.rot).map(([q, r]) => px(q, r));
        const cx = (Math.min(...pts.map((a) => a[0])) + Math.max(...pts.map((a) => a[0]))) / 2, cy = (Math.min(...pts.map((a) => a[1])) + Math.max(...pts.map((a) => a[1]))) / 2;
        return pts.map(([x, y]) => [sx + (x - cx) * TS, sy + (y - cy) * TS]);
      }
      ctx.on(cv, 'pointerdown', (e) => {
        if (done) return;
        const p = pt(e);
        kbd = false;
        let hit = null;
        if (p.y < BH) {
          const [q, r] = toAxial(p.x, p.y), o = ownerAt(q, r);
          if (o) { const rel = absCells(o, o.rot, o.at).findIndex((c) => c[0] === q && c[1] === r); const [cx, cy] = cellPx(q, r); hit = { p: o, k: rel, dx: p.x - cx, dy: p.y - cy }; }
        } else {
          const t = trayAt(p.x, p.y);
          if (t) hit = { p: t.p, k: t.k, dx: 0, dy: 0 };
        }
        if (!hit) return;
        e.preventDefault();
        try { cv.setPointerCapture(e.pointerId); } catch (_) { /* not every browser */ }
        drag = { ...hit, id: e.pointerId, sx: p.x, sy: p.y, x: p.x, y: p.y, moved: false, lift: e.pointerType === 'mouse' ? 0 : 34, snap: null };
        sel = pieces.indexOf(hit.p);
      });
      ctx.on(cv, 'pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const p = pt(e);
        drag.x = p.x; drag.y = p.y;
        if (!drag.moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) > 7) { drag.moved = true; go(); }
        if (drag.moved) {
          const gx = p.x - drag.dx, gy = p.y - drag.dy - drag.lift;
          const [q, r] = toAxial(gx, gy), rel = lib.rot(drag.p.cells, drag.p.rot)[drag.k];
          const at = [q - rel[0], r - rel[1]];
          drag.snap = fits(drag.p, drag.p.rot, at) ? at : null;
        }
      });
      const up = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag; drag = null;
        if (!d.moved) { turn(d.p, d.k); return; }
        if (d.snap) { d.p.at = d.snap; ctx.tone(380, 0.06, 'triangle', 0.05); ctx.vibrate(8); ctx.tutorialStep('place'); }
        else { d.p.at = null; ctx.sfx.soft(); }
        check();
      };
      ctx.on(cv, 'pointerup', up);
      ctx.on(cv, 'pointercancel', () => { drag = null; });

      /* ---------- keys and controller ---------- */
      const describe = (i) => {
        const p = pieces[i];
        return T(`Piece ${i + 1} of ${pieces.length}, ${p.cells.length} cells, `, `Stuk ${i + 1} van ${pieces.length}, ${p.cells.length} vakjes, `) + (p.at ? T('on the board', 'op het bord') : T('in the tray', 'in de bak'));
      };
      function pickNext() {
        const order = pieces.map((_, i) => i).sort((a, b) => (pieces[a].at ? 1 : 0) - (pieces[b].at ? 1 : 0) || a - b);
        const at = order.indexOf(sel);
        sel = order[(at + 1) % order.length];
        const p = pieces[sel];
        if (p.at) cur = p.at.slice(); else if (!cur) cur = SHAPE[0].slice();
        live.textContent = describe(sel);
      }
      ctx.input.on((a) => {
        if (done) return false;
        const act = a.action;
        kbd = true;
        if (act === 'secondary') { pickNext(); return true; }
        if (sel < 0) pickNext();
        const p = pieces[sel];
        if (!cur) cur = p.at ? p.at.slice() : SHAPE[0].slice();
        if (act === 'turn') { if (p.at) turn(p, 0); else { p.rot = (p.rot + 1) % 6; ctx.tone(520, 0.04, 'triangle', 0.04); } return true; }
        if (['up', 'down', 'left', 'right'].includes(act)) {
          const d = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[act];
          if (p.at) { const at = [p.at[0] + d[0], p.at[1] + d[1]]; if (fits(p, p.rot, at)) { p.at = at; cur = at.slice(); } else { cur = at; p.at = null; } }
          else cur = [cur[0] + d[0], cur[1] + d[1]];
          // keep the cursor near the shape
          const [cx, cy] = cellPx(cur[0], cur[1]);
          if (cx < -20 || cx > W + 20 || cy < -20 || cy > BH + 20) cur = [cur[0] - d[0], cur[1] - d[1]];
          check(); return true;
        }
        if (act === 'confirm') {
          if (p.at) { p.at = null; ctx.sfx.soft(); }
          else if (fits(p, p.rot, cur)) { p.at = cur.slice(); go(); ctx.tone(380, 0.06, 'triangle', 0.05); ctx.tutorialStep('place'); }
          else ctx.sfx.bad();
          live.textContent = describe(sel);
          check(); return true;
        }
        if (act === 'back2') { if (p.at) { p.at = null; ctx.sfx.soft(); check(); } return true; }
        return false;
      }, { keys: { x: 'secondary', r: 'turn', z: 'turn', GamepadY: 'turn', Backspace: 'back2', Delete: 'back2' } });

      /* ---------- drawing ---------- */
      function hexPath(x, y, s) {
        g.beginPath();
        for (let k = 0; k < 6; k++) { const a = (Math.PI / 180) * (30 + 60 * k); g.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); }
        g.closePath();
      }
      /** A piece as cells at screen points: fill, a darker edge underneath, the outline only where it meets the outside. */
      function drawPiece(p, pts, s, rel, alpha, lifted) {
        const [f, d] = PAL[p.col];
        const set = new Set(rel.map(([q, r]) => key(q, r)));
        g.globalAlpha = alpha;
        if (lifted) { g.fillStyle = 'rgba(0, 0, 0, .25)'; for (const [x, y] of pts) { hexPath(x + 3, y + 7, s); g.fill(); } }
        g.fillStyle = d; for (const [x, y] of pts) { hexPath(x, y + s * 0.16, s + 0.6); g.fill(); }
        g.fillStyle = f; for (const [x, y] of pts) { hexPath(x, y, s + 0.6); g.fill(); }
        g.strokeStyle = 'rgba(35, 31, 42, .25)'; g.lineWidth = 1;
        for (const [x, y] of pts) { hexPath(x, y, s * 0.72); g.stroke(); }
        // the outline along the outside edges
        g.strokeStyle = INK; g.lineWidth = Math.max(1.6, s * 0.1); g.lineCap = 'round';
        g.beginPath();
        rel.forEach(([q, r], i) => {
          const [x, y] = pts[i];
          for (let k = 0; k < 6; k++) {
            const [dq, dr] = DIRS[k];
            if (set.has(key(q + dq, r + dr))) continue;
            const a1 = (Math.PI / 180) * (30 + 60 * k), a2 = a1 + Math.PI / 3;
            g.moveTo(x + Math.cos(a1) * s, y + Math.sin(a1) * s); g.lineTo(x + Math.cos(a2) * s, y + Math.sin(a2) * s);
            // the thickness edge under the bottom sides
            if (k <= 1 || k === 5) { g.moveTo(x + Math.cos(a1) * s, y + Math.sin(a1) * s + s * 0.16); g.lineTo(x + Math.cos(a2) * s, y + Math.sin(a2) * s + s * 0.16); }
          }
        });
        g.stroke();
        g.fillStyle = 'rgba(255, 255, 255, .55)';
        const [gx, gy] = pts[0];
        g.beginPath(); g.ellipse(gx - s * 0.3, gy - s * 0.42, s * 0.22, s * 0.1, -0.5, 0, 7); g.fill();
        g.globalAlpha = 1;
      }
      const BG = (() => {
        const dpr = Math.min(3, devicePixelRatio || 1), c = document.createElement('canvas');
        c.width = W * dpr; c.height = H * dpr;
        const x = c.getContext('2d'); x.scale(dpr, dpr);
        const gr = x.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, '#2E4470'); gr.addColorStop(1, '#1D2A44');
        x.fillStyle = gr; x.fillRect(0, 0, W, H);
        x.fillStyle = 'rgba(0, 0, 0, .22)'; x.beginPath(); x.roundRect(6, TRAY_Y - 4, W - 12, H - TRAY_Y - 2, 14); x.fill();
        return c;
      })();
      function draw(dt) {
        g.clearRect(0, 0, W, H);
        g.drawImage(BG, 0, 0, W, H);
        // the shape to fill
        for (const [q, r] of SHAPE) { const [x, y] = cellPx(q, r); hexPath(x, y + 2.5, S); g.fillStyle = 'rgba(0, 0, 0, .3)'; g.fill(); }
        for (const [q, r] of SHAPE) {
          const [x, y] = cellPx(q, r);
          hexPath(x, y, S - 0.5); g.fillStyle = flash > 0 ? `rgba(255, 244, 200, ${0.7 + flash * 0.3})` : '#F6EBD3'; g.fill(); g.strokeStyle = 'rgba(35, 31, 42, .22)'; g.lineWidth = 1.5; g.stroke();
          hexPath(x, y, S * 0.34); g.fillStyle = 'rgba(35, 31, 42, .07)'; g.fill();
        }
        // pieces on the board (the one in a hand stays out)
        for (const p of pieces) {
          if (!p.at || (drag && drag.p === p && drag.moved)) continue;
          const rel = lib.rot(p.cells, p.rot), pts = rel.map(([q, r]) => cellPx(q + p.at[0], r + p.at[1]));
          drawPiece(p, pts, S - 1, rel, 1, false);
          if (hintGlow && hintGlow.p === p) { g.strokeStyle = `rgba(242, 198, 65, ${1 - hintGlow.t})`; g.lineWidth = 4; for (const [x, y] of pts) { hexPath(x, y, S - 1); g.stroke(); } }
        }
        // the keyboard cursor and what would land there
        if (kbd && sel >= 0 && cur && !done) {
          const p = pieces[sel];
          if (!p.at) {
            const rel = lib.rot(p.cells, p.rot), pts = rel.map(([q, r]) => cellPx(q + cur[0], r + cur[1]));
            drawPiece(p, pts, S - 1, rel, fits(p, p.rot, cur) ? 0.75 : 0.35, false);
          }
          const [x, y] = cellPx(cur[0], cur[1]);
          hexPath(x, y, S + 2); g.strokeStyle = '#FBF6EA'; g.lineWidth = 2.5; g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]);
        }
        // the tray
        trayList().forEach((p, i) => {
          if (drag && drag.p === p && drag.moved) return;
          const rel = lib.rot(p.cells, p.rot);
          if (pieces[sel] === p && kbd) { const [sx, sy] = slotXY(i); g.strokeStyle = '#F2C641'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(sx - slotW / 2 + 3, sy - slotH / 2 + 3, slotW - 6, slotH - 6, 10); g.stroke(); }
          drawPiece(p, trayPts(p, i), TS - 0.6, rel, 1, false);
        });
        // the piece in a hand: where it would snap, and the piece itself
        if (drag && drag.moved) {
          const p = drag.p, rel = lib.rot(p.cells, p.rot);
          if (drag.snap) drawPiece(p, rel.map(([q, r]) => cellPx(q + drag.snap[0], r + drag.snap[1])), S - 1, rel, 0.4, false);
          const rk = rel[drag.k], gx = drag.x - drag.dx, gy = drag.y - drag.dy - drag.lift;
          const pts = rel.map(([q, r]) => { const [a, b] = px(q - rk[0], r - rk[1]); return [gx + a * S, gy + b * S]; });
          drawPiece(p, pts, S - 1, rel, 0.95, true);
        }
        if (flash > 0) flash = Math.max(0, flash - dt * 1.5);
        if (hintGlow) { hintGlow.t += dt * 0.7; if (hintGlow.t >= 1) hintGlow = null; }
      }
      ctx.loop((dt) => draw(Math.min(dt, 0.05)));
      update();
    },
  });
})(window.App);
