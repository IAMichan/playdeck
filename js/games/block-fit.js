/* Block Fit: drag blocks onto an 8×8 board and clear full rows and columns. */
(function () {
  const T = App.T;
  const N = 8;
  const css = `
  .bf-wrap { width: min(100%, 440px); display: flex; flex-direction: column; gap: 14px; align-items: center; }
  .bf-board { --bf-sh: var(--ill-shadow); position: relative; width: 100%; aspect-ratio: 1; box-sizing: border-box; padding: clamp(6px, 2vw, 10px); border-radius: 16px; border: 2px solid var(--ill-ink);
    background: var(--p-navy); box-shadow: 0 4px 0 var(--bf-sh), inset 0 -4px 0 rgba(0, 0, 0, .25); touch-action: none; }
  [data-theme="dark"] .bf-board { --bf-sh: rgba(0, 0, 0, .6); }
  .bf-grid { display: grid; grid-template-columns: repeat(${N}, 1fr); gap: clamp(2px, .8vw, 4px); width: 100%; height: 100%; }
  .bf-c { position: relative; border-radius: 6px; background: rgba(255, 255, 255, .07); box-shadow: inset 0 2px 0 rgba(0, 0, 0, .25); }
  .bf-c.f, .bf-p i.f, .bf-c.gh { background: var(--bc); border: 2px solid var(--ill-ink); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .18); }
  .bf-c.f::before, .bf-p i.f::before { content: ""; position: absolute; left: 14%; top: 12%; width: 30%; height: 14%; border-radius: 99px; background: rgba(255, 255, 255, .5); }
  .bf-c.gh { opacity: .45; }
  .bf-c.gh.ln { opacity: .8; }
  .bf-c.hit { box-shadow: inset 0 0 0 3px var(--p-yellow); }
  .bf-c.clr { animation: bfclr .32s ease-in forwards; z-index: 1; }
  .bf-c.new { animation: pop .18s var(--ease); }
  @keyframes bfclr { 0% { transform: scale(1); filter: brightness(1.6); } 100% { transform: scale(.2) rotate(25deg); opacity: 0; } }
  .bf-tray { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; width: 100%; min-height: 108px; }
  .bf-slot { display: grid; place-items: center; min-height: 108px; border-radius: 14px; background: color-mix(in srgb, var(--surface) 70%, transparent); border: 2px dashed var(--line); cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; }
  .bf-slot.sel { border: 2px solid var(--p-yellow); background: color-mix(in srgb, var(--p-yellow) 14%, var(--surface)); }
  .bf-slot.dead .bf-p { opacity: .35; filter: grayscale(.7); }
  .bf-slot.drag .bf-p { opacity: .15; }
  .bf-p { display: grid; gap: 2px; pointer-events: none; }
  .bf-p i { position: relative; width: var(--s, 18px); height: var(--s, 18px); border-radius: 4px; box-sizing: border-box; }
  .bf-float { position: fixed; z-index: 50; pointer-events: none; display: grid; filter: drop-shadow(0 8px 6px rgba(0, 0, 0, .3)); }
  .bf-float i { position: relative; border-radius: 6px; box-sizing: border-box; }
  .bf-combo { position: absolute; left: 50%; top: 42%; transform: translate(-50%, -50%); pointer-events: none; z-index: 3; font-weight: 850; font-size: clamp(22px, 7vw, 34px); letter-spacing: -.02em; color: var(--p-yellow);
    text-shadow: 0 3px 0 var(--ill-ink), 2px 0 0 var(--ill-ink), -2px 0 0 var(--ill-ink), 0 -2px 0 var(--ill-ink); animation: bfup .9s ease-out forwards; white-space: nowrap; }
  @keyframes bfup { 0% { opacity: 0; transform: translate(-50%, -30%) scale(.6); } 20% { opacity: 1; transform: translate(-50%, -50%) scale(1.1); } 100% { opacity: 0; transform: translate(-50%, -140%) scale(1); } }
  .bf-hint { font-size: 12.5px; color: var(--muted); text-align: center; }
  .bf-goal { font-size: 14px; font-weight: 700; color: var(--ink); text-align: center; }
  .bf-c.cr { background: var(--p-wood); }
  .bf-c.cr::after { content: ""; position: absolute; inset: 18%; border: 2px solid var(--ill-ink); border-radius: 3px;
    background: linear-gradient(45deg, transparent 44%, var(--ill-ink) 44% 56%, transparent 56%), linear-gradient(-45deg, transparent 44%, var(--ill-ink) 44% 56%, transparent 56%); opacity: .75; }
  .bf-c.st { background: color-mix(in srgb, var(--ill-ink) 42%, var(--p-paper)); border: 2px solid var(--ill-ink); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .28), inset 0 3px 0 rgba(255, 255, 255, .18); }
  .bf-c.st::after { content: ""; position: absolute; left: 22%; right: 22%; top: 46%; height: 3px; border-radius: 2px; background: var(--ill-ink); opacity: .55; box-shadow: 0 -7px 0 -0.5px rgba(35, 31, 42, .35); }
  `;
  const COLORS = ['var(--p-red)', 'var(--p-orange)', 'var(--p-yellow)', 'var(--p-green)', 'var(--p-teal)', 'var(--p-blue)', 'var(--p-purple)', 'var(--p-pink)'];
  /* Shapes as lists of [row, col]. Weight = how often they come up. */
  const S = (rows) => { const out = []; rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '#') out.push([y, x]); })); return out; };
  const SHAPES = [
    [S(['#']), 2], [S(['##']), 3], [S(['#', '#']), 3], [S(['###']), 3], [S(['#', '#', '#']), 3],
    [S(['####']), 2], [S(['#', '#', '#', '#']), 2], [S(['#####']), 1], [S(['#', '#', '#', '#', '#']), 1],
    [S(['##', '##']), 3], [S(['###', '###', '###']), 1], [S(['##', '##', '##']), 1], [S(['###', '###']), 1],
    [S(['#.', '##']), 2], [S(['.#', '##']), 2], [S(['##', '#.']), 2], [S(['##', '.#']), 2],
    [S(['#..', '#..', '###']), 1], [S(['..#', '..#', '###']), 1], [S(['###', '#..', '#..']), 1], [S(['###', '..#', '..#']), 1],
    [S(['###', '.#.']), 2], [S(['.#.', '###']), 2], [S(['#.', '##', '#.']), 2], [S(['.#', '##', '.#']), 2],
    [S(['##.', '.##']), 2], [S(['.##', '##.']), 2], [S(['#.', '##', '.#']), 1], [S(['.#', '##', '#.']), 1],
    [S(['#..', '###']), 1], [S(['..#', '###']), 1], [S(['###', '#..']), 1], [S(['###', '..#']), 1],
  ];
  const BAG = []; SHAPES.forEach(([, w], i) => { for (let k = 0; k < w; k++) BAG.push(i); });
  /* Sandbox values (docs/game-contract.md). Made puzzles keep the 8×8 board and three blocks. From 5×5 up every block
     (the longest is 5) fits on an empty board, so a game never starts stuck. */
  const TUNE = [
    { key: 'size', name: T('Board size', 'Bordgrootte'), min: 5, max: 12, step: 1, def: 8, restart: true, fmt: (v) => v + '×' + v },
    { key: 'tray', name: T('Blocks per round', 'Blokken per ronde'), desc: T('How many blocks you get at a time.', 'Hoeveel blokken je tegelijk krijgt.'), min: 1, max: 4, step: 1, def: 3, restart: true },
    { key: 'pts', name: T('Points per line', 'Punten per lijn'), desc: T('The base score for a cleared line; more lines at once and combos multiply it.', 'De basisscore voor een weggespeelde lijn; meer lijnen tegelijk en combo\'s vermenigvuldigen die.'), min: 0, max: 50, step: 5, def: 10 },
    { key: 'wipe', name: T('Clean slate bonus', 'Bonus schone lei'), desc: T('Extra points for emptying the whole board.', 'Extra punten als je het hele bord leeg maakt.'), min: 0, max: 1000, step: 50, def: 300 },
  ];
  const dims = (cells) => [Math.max(...cells.map((c) => c[0])) + 1, Math.max(...cells.map((c) => c[1])) + 1];

  /* ---------- Make: a puzzle of your own (js/core/creator.js) ----------
     data: { v: 1, grid: [64 × colour 0..8, 0 = empty], pieces: [shape index, ...], goal: 'clear' | 'place' }
     The pieces come three at a time, in this order, like in the game. Goal 'clear': empty the whole board;
     'place': put every piece on the board. The check: the rules below, and the solver finds a way to win. */
  const HEX = ['#D6453D', '#EE8E33', '#F2C641', '#4E9F5E', '#2E9C9A', '#3A78C9', '#7B5CC8', '#E0679A'];
  const MAX_PIECES = 12;
  const pieceCol = (i) => ((i * 3) % COLORS.length) + 1;
  /** Every placement of every shape as two 32-bit masks (cells 0..31 and 32..63). */
  const PLACES = SHAPES.map(([cells]) => {
    const [rows, cols] = dims(cells), out = [];
    for (let r = 0; r + rows <= N; r++) for (let c = 0; c + cols <= N; c++) {
      let lo = 0, hi = 0;
      cells.forEach(([y, x]) => { const i = (r + y) * N + c + x; if (i < 32) lo |= 1 << i; else hi |= 1 << (i - 32); });
      out.push([lo, hi]);
    }
    return out;
  });
  const LINES = [];
  for (let k = 0; k < N; k++) {
    let rl = 0, rh = 0, cl = 0, ch = 0;
    for (let j = 0; j < N; j++) {
      const ri = k * N + j, ci = j * N + k;
      if (ri < 32) rl |= 1 << ri; else rh |= 1 << (ri - 32);
      if (ci < 32) cl |= 1 << ci; else ch |= 1 << (ci - 32);
    }
    LINES.push([rl, rh], [cl, ch]);
  }
  /** Put a placement on a board (lo, hi) and clear full lines: [lo, hi, lines]. */
  function drop(lo, hi, m) {
    lo |= m[0]; hi |= m[1];
    let cl = 0, ch = 0, n = 0;
    for (const [a, b] of LINES) if ((lo & a) === a && (hi & b) === b) { cl |= a; ch |= b; n++; }
    return [lo & ~cl, hi & ~ch, n];
  }
  const SIZE = SHAPES.map(([cells]) => cells.length);
  /** The fewest squares still needed to clear a board: the hardest filled square, by its emptier line. */
  function need(lo, hi) {
    const on = (i) => (i < 32 ? (lo >>> i) & 1 : (hi >>> (i - 32)) & 1);
    let most = 0;
    for (let i = 0; i < N * N; i++) {
      if (!on(i)) continue;
      const r = (i / N) | 0, c = i % N;
      let er = 0, ec = 0;
      for (let k = 0; k < N; k++) { if (!on(r * N + k)) er++; if (!on(k * N + c)) ec++; }
      most = Math.max(most, Math.min(er, ec));
    }
    return most;
  }
  /** Can the puzzle be won? { ok, moves } or { ok: false, gaveUp } when it took too long to find out. */
  function solveFit(d) {
    let lo = 0, hi = 0;
    d.grid.forEach((v, i) => { if (v) { if (i < 32) lo |= 1 << i; else hi |= 1 << (i - 32); } });
    const P = d.pieces, seen = new Set();
    let nodes = 0, gaveUp = false, best = null;
    const path = [];
    // tray: the chunk of three that starts at `at`; used: which of those are placed
    function go(lo, hi, at, used) {
      if (++nodes > 200000) { gaveUp = true; return false; }
      const size = Math.min(3, P.length - at);
      if (used === (1 << size) - 1) { at += 3; used = 0; }
      if (at >= P.length) { if (d.goal === 'place') { best = path.slice(); return true; } return false; }
      if (d.goal === 'clear') {
        // every square left must end up in a full row or column: not enough squares in the pieces left = no way
        let left = 0;
        for (let i = at; i < P.length; i++) if (i - at >= 3 || !(used & (1 << (i - at)))) left += SIZE[P[i]];
        if (left < need(lo, hi)) return false;
      }
      const key = lo + ',' + hi + ',' + at + ',' + used;
      if (seen.has(key)) return false;
      seen.add(key);
      const n = Math.min(3, P.length - at);
      for (let k = 0; k < n; k++) {
        if (used & (1 << k)) continue;
        let twin = false; // the same shape twice in the tray: trying one of them is enough
        for (let j = 0; j < k; j++) if (!(used & (1 << j)) && P[at + j] === P[at + k]) twin = true;
        if (twin) continue;
        for (const m of PLACES[P[at + k]]) {
          if ((lo & m[0]) || (hi & m[1])) continue;
          const [nl, nh] = drop(lo, hi, m);
          path.push(at + k);
          if (d.goal === 'clear' && !nl && !nh) { best = path.slice(); return true; }
          if (go(nl, nh, at, used | (1 << k))) return true;
          path.pop();
          if (gaveUp) return false;
        }
      }
      return false;
    }
    const ok = go(lo, hi, 0, 0);
    return ok ? { ok: true, moves: best.length } : { ok: false, gaveUp };
  }
  const solveCache = new Map();
  function solveCached(d) {
    const k = JSON.stringify([d.grid, d.pieces, d.goal]);
    if (!solveCache.has(k)) { if (solveCache.size > 40) solveCache.clear(); solveCache.set(k, solveFit(d)); }
    return solveCache.get(k);
  }
  function validFit(d) {
    const e = [];
    if (!d || typeof d !== 'object' || !Array.isArray(d.grid) || d.grid.length !== N * N || !d.grid.every((v) => Number.isInteger(v) && v >= 0 && v <= COLORS.length)) return [T('The board is damaged.', 'Het bord is beschadigd.')];
    if (!Array.isArray(d.pieces) || !d.pieces.every((p) => Number.isInteger(p) && p >= 0 && p < SHAPES.length)) return [T('The blocks are damaged.', 'De blokken zijn beschadigd.')];
    if (d.goal !== 'clear' && d.goal !== 'place') return [T('Choose a goal.', 'Kies een doel.')];
    if (!d.pieces.length) e.push(T('Add at least one block to place.', 'Voeg minstens één blok toe om te plaatsen.'));
    if (d.pieces.length > MAX_PIECES) e.push(T(`At most ${MAX_PIECES} blocks.`, `Maximaal ${MAX_PIECES} blokken.`));
    const filled = d.grid.filter(Boolean).length;
    if (d.goal === 'clear' && !filled) e.push(T('Put some squares on the board to clear.', 'Zet wat vakjes op het bord om weg te spelen.'));
    let lo = 0, hi = 0;
    d.grid.forEach((v, i) => { if (v) { if (i < 32) lo |= 1 << i; else hi |= 1 << (i - 32); } });
    if (LINES.some(([a, b]) => (lo & a) === a && (hi & b) === b)) e.push(T('A row or column is already full at the start.', 'Een rij of kolom is aan het begin al vol.'));
    if (e.length) return e;
    const r = solveCached(d);
    if (!r.ok) e.push(r.gaveUp ? T('This puzzle is too big for the solver to check. Use fewer blocks.', 'Deze puzzel is te groot voor de oplosser. Gebruik minder blokken.')
      : d.goal === 'clear' ? T('The board can never be cleared with these blocks.', 'Het bord kan met deze blokken nooit leeg.') : T('These blocks can never all be placed.', 'Deze blokken passen nooit allemaal.'));
    return e;
  }
  /** A shape as a small SVG (for palettes and the gallery). */
  function shapeSvg(si, col, size) {
    const cells = SHAPES[si][0], [rows, cols] = dims(cells), s = size / Math.max(rows, cols, 3);
    const ox = (size - cols * s) / 2, oy = (size - rows * s) / 2;
    return cells.map(([y, x]) => `<rect x="${(ox + x * s + 0.5).toFixed(1)}" y="${(oy + y * s + 0.5).toFixed(1)}" width="${(s - 1).toFixed(1)}" height="${(s - 1).toFixed(1)}" rx="${(s * 0.18).toFixed(1)}" fill="${col}" stroke="#231F2A" stroke-width="1"/>`).join('');
  }
  function thumbFit(d) {
    const s = 44 / N;
    let out = '<rect x="0" y="0" width="48" height="48" rx="8" fill="#22324F"/>';
    d.grid.forEach((v, i) => {
      const x = 2 + (i % N) * s, y = 2 + ((i / N) | 0) * s;
      out += `<rect x="${(x + 0.4).toFixed(2)}" y="${(y + 0.4).toFixed(2)}" width="${(s - 0.8).toFixed(2)}" height="${(s - 0.8).toFixed(2)}" rx="1.2" fill="${v ? HEX[v - 1] : 'rgba(255,255,255,.1)'}"/>`;
    });
    return out;
  }

  function fitEditor(root, ed) {
    const { h } = ed;
    const d = ed.data;
    let tool = ed.setting('mk-tool', 1), painting = null;
    const cells = ed.range(N * N).map((i) => {
      const el = h('div', { class: 'bf-c', role: 'button', tabindex: '0', 'aria-label': T('Square ', 'Vakje ') + (i + 1) });
      ed.on(el, 'keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); paint(i, true); } });
      return el;
    });
    const grid = h('div', { class: 'bf-grid' }, cells);
    const board = h('div', { class: 'bf-board mk-bf-board' }, grid);
    const cellOf = (e) => { const r = grid.getBoundingClientRect(), c = Math.floor(((e.clientX - r.left) / r.width) * N), w = Math.floor(((e.clientY - r.top) / r.height) * N); return c >= 0 && c < N && w >= 0 && w < N ? w * N + c : -1; };
    function paint(i, first) {
      if (i < 0) return;
      if (first) painting = tool && d.grid[i] === tool ? 0 : tool; // tapping a square of the same colour clears it
      if (d.grid[i] === painting) return;
      d.grid[i] = painting;
      renderBoard(); ed.change();
    }
    ed.on(board, 'pointerdown', (e) => { e.preventDefault(); paint(cellOf(e), true); });
    ed.on(board, 'pointermove', (e) => { if (painting != null && e.buttons) paint(cellOf(e), false); });
    ed.on(window, 'pointerup', () => { painting = null; });
    const swatches = h('div', { class: 'mk-bf-pal' });
    function renderPal() {
      swatches.replaceChildren(...HEX.map((c, k) => h('button', { class: 'mk-bf-sw' + (tool === k + 1 ? ' on' : ''), style: { background: c }, 'aria-label': T('Colour ', 'Kleur ') + (k + 1), onclick: () => { tool = k + 1; ed.setSetting('mk-tool', tool); renderPal(); } })),
        h('button', { class: 'mk-bf-sw er' + (tool === 0 ? ' on' : ''), 'aria-label': T('Eraser', 'Gum'), title: T('Eraser', 'Gum'), onclick: () => { tool = 0; ed.setSetting('mk-tool', 0); renderPal(); } }, App.icon('x')));
    }
    const goal = ed.seg([['clear', T('Clear the board', 'Maak het bord leeg')], ['place', T('Place every block', 'Plaats elk blok')]], d.goal, (v) => { d.goal = v; ed.change(); });
    const list = h('div', { class: 'mk-bf-list' });
    const shapes = h('div', { class: 'mk-bf-shapes' }, SHAPES.map((_, si) => h('button', { class: 'mk-bf-shape', 'aria-label': T('Add block ', 'Blok toevoegen ') + (si + 1),
      html: `<svg viewBox="0 0 30 30">${shapeSvg(si, '#9aa3b5', 30)}</svg>`,
      onclick: () => { if (d.pieces.length >= MAX_PIECES) { App.toast(T(`At most ${MAX_PIECES} blocks`, `Maximaal ${MAX_PIECES} blokken`)); return; } d.pieces.push(si); renderList(); ed.change(); } })));
    const status = h('p', { class: 'mk-bf-status', 'aria-live': 'polite' });
    const count = h('p', { class: 'mk-bf-count' });
    function renderList() {
      count.textContent = T(`${d.pieces.length} ${d.pieces.length === 1 ? 'block' : 'blocks'} · at most ${MAX_PIECES}`, `${d.pieces.length} ${d.pieces.length === 1 ? 'blok' : 'blokken'} · maximaal ${MAX_PIECES}`);
      list.replaceChildren(...(d.pieces.length ? d.pieces.map((si, k) => h('button', { class: 'mk-bf-piece' + (k % 3 === 0 && k ? ' gap' : ''), title: T('Remove', 'Weghalen'), 'aria-label': T('Remove block ', 'Blok weghalen ') + (k + 1),
        html: `<svg viewBox="0 0 30 30">${shapeSvg(si, HEX[pieceCol(k) - 1], 30)}</svg><small>${k + 1}</small>`,
        onclick: () => { d.pieces.splice(k, 1); renderList(); ed.change(); } })) : [h('p', { class: 'mk-bf-empty' }, T('No blocks yet: tap a shape under Add a block.', 'Nog geen blokken: tik op een vorm bij Blok toevoegen.'))]));
    }
    function renderBoard() {
      d.grid.forEach((v, i) => { cells[i].className = 'bf-c' + (v ? ' f' : ''); cells[i].style.setProperty('--bc', v ? COLORS[v - 1] : ''); });
    }
    ed.onCheck((res) => {
      const rules = res.items.find((i) => i.id === 'rules');
      if (!rules || rules.state !== 'ok') { status.textContent = ''; return; }
      const r = solveCached(d);
      status.textContent = r.ok ? (d.goal === 'clear' ? T(`Solvable: the board can be cleared with ${r.moves} ${r.moves === 1 ? 'block' : 'blocks'}.`, `Oplosbaar: het bord kan leeg met ${r.moves} ${r.moves === 1 ? 'blok' : 'blokken'}.`) : T('Solvable: every block fits.', 'Oplosbaar: elk blok past.')) : '';
    });
    root.append(
      h('div', { class: 'mk-bf' },
        h('div', { class: 'mk-bf-left' }, board, swatches),
        h('div', { class: 'mk-bf-right' },
          ed.panel(T('Board', 'Bord'),
            goal,
            ed.hint(T('Tap or drag to paint squares. Tap a square of the same colour to clear it.', 'Tik of sleep om vakjes te kleuren. Tik op een vakje met dezelfde kleur om het te wissen.')),
            ed.tools(ed.btn(T('Clear board', 'Bord leegmaken'), () => { d.grid.fill(0); renderBoard(); ed.change(); }, 'ghost', 'restart'))),
          ed.panel(T('Blocks, three at a time', 'Blokken, steeds drie'), count, list, status),
          ed.panel(T('Add a block', 'Blok toevoegen'), shapes))));
    renderPal(); renderList(); renderBoard();
  }

  const CREATE = {
    check: 'valid',
    blank: () => ({ v: 1, grid: Array(N * N).fill(0), pieces: [], goal: 'clear' }),
    editor: fitEditor,
    validate: validFit,
    summary: (d) => (d.goal === 'clear' ? T('Clear the board', 'Maak het bord leeg') : T('Place every block', 'Plaats elk blok')) + ' · ' + T(`${d.pieces.length} blocks`, `${d.pieces.length} blokken`),
    thumb: thumbFit,
    css: `
    .mk-bf { display: flex; flex-direction: column; gap: 16px; align-items: center; width: 100%; }
    .mk-bf-left { display: flex; flex-direction: column; gap: 10px; align-items: center; width: 100%; max-width: 420px; }
    .mk-bf-board { cursor: pointer; }
    .mk-bf-pal { display: grid; grid-template-columns: repeat(9, minmax(0, 1fr)); gap: 6px; width: 100%; }
    .mk-bf-sw { height: 40px; border-radius: var(--r-sm); border: 2px solid var(--ill-ink); box-shadow: var(--toy-sm); cursor: pointer; display: grid; place-items: center; padding: 0; color: var(--ink); transition: transform .08s, box-shadow .08s; }
    .mk-bf-sw:active { transform: translateY(2px); box-shadow: none; }
    .mk-bf-sw.er { background: var(--surface); border-color: var(--edge); }
    .mk-bf-sw svg { width: 18px; height: 18px; }
    .mk-bf-sw.on { outline: 3px solid var(--accent); outline-offset: 2px; }
    .mk-bf-right { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 420px; }
    @container mk-stage (min-width: 740px) {
      .mk-bf { display: grid; grid-template-columns: minmax(0, 420px) minmax(240px, 300px); justify-content: center; align-items: start; gap: 22px; }
    }
    .mk-bf-count { margin: 0; font: 850 15px var(--round); color: var(--ink); font-variant-numeric: tabular-nums; }
    .mk-bf-list { display: flex; flex-wrap: wrap; gap: 6px; min-height: 48px; }
    .mk-bf-piece { position: relative; width: 48px; height: 48px; border-radius: var(--r-sm); border: 2px solid var(--line-2); background: var(--surface-2); padding: 4px; cursor: pointer; }
    .mk-bf-piece.gap { margin-left: 8px; }
    .mk-bf-piece small { position: absolute; right: 3px; bottom: 1px; font: 750 10px var(--round); color: var(--muted); }
    .mk-bf-piece:hover { border-color: var(--bad); }
    .mk-bf-shapes { display: grid; grid-template-columns: repeat(auto-fill, minmax(44px, 1fr)); gap: 7px; }
    .mk-bf-shape { aspect-ratio: 1; border-radius: var(--r-sm); border: 2px solid var(--edge); background: var(--surface-2); box-shadow: var(--toy-sm); padding: 5px; cursor: pointer; transition: transform .08s, box-shadow .08s; }
    .mk-bf-shape:active { transform: translateY(2px); box-shadow: none; }
    .mk-bf-piece svg, .mk-bf-shape svg { width: 100%; height: 100%; display: block; }
    .mk-bf-empty { color: var(--muted); font-size: 13px; margin: 0; }
    .mk-bf-status { margin: 0; font: 800 13.5px var(--round); color: var(--ok); }
    .mk-bf-status:empty { display: none; }
    `,
  };

  /* 36 levels in four worlds. Each level fixes the goal, the blocks you get and what lies on the board at the start;
     where those squares go comes from the level's fixed ctx.rng. Rubble: loose squares that clear like any other.
     Crates (a cross on wood): clear every one by filling its row or column. Stones (grey bars): never clear, but count
     towards a full row or column. Stars: the fewer blocks you use, the more.
     FIT_LIMITS per level: [rubble, blocks (0 = no limit), 3★ with at most, 2★ with at most]. Tuned with bots that play
     the real game: a bot that plans each set of three blocks passes every level with blocks to spare (at least one in
     eight), and a greedy bot passes nearly every level of the first world and fewer and fewer after that. The blocks come in a
     fixed order per level, so a change to the rubble also changes the blocks: measure again after any change. */
  const FIT_LIMITS = [
    [0, 0, 8, 10], [0, 0, 8, 10], [0, 0, 12, 16], [3, 0, 14, 17], [6, 0, 16, 20], [9, 0, 19, 23], [15, 30, 19, 26], [15, 32, 21, 26], [17, 32, 22, 26],
    [9, 18, 13, 16], [13, 23, 14, 18], [12, 22, 16, 20], [12, 25, 19, 23], [15, 26, 20, 23], [18, 33, 22, 28], [21, 33, 24, 30], [27, 29, 22, 26], [26, 37, 27, 32],
    [5, 19, 10, 15], [3, 13, 6, 8], [2, 20, 13, 18], [10, 24, 12, 18], [6, 20, 10, 13], [5, 28, 14, 18], [9, 23, 12, 21], [13, 20, 10, 12], [11, 27, 16, 23],
    [5, 19, 9, 11], [4, 25, 17, 23], [5, 16, 10, 14], [5, 31, 22, 29], [6, 31, 14, 20], [9, 36, 28, 33], [11, 36, 12, 17], [9, 35, 27, 32], [10, 27, 15, 25],
  ];
  /* Endless level k (after 36): lines and crates in turn, stones on two of every three boards (rising towards 5), rubble
     rising towards 12, line targets towards 18 and crates towards 11. No bot measures these boards, so the block limit
     and the par come from a formula with more room than the tuned quarry levels (3 blocks a line, 4 a crate, plus 6). */
  function fitEndless(k) {
    const G = App.levels, up = (a, b) => Math.round(G.grow(k, a, b, 30));
    const o = { goal: k % 2 ? 'lines' : 'crates', target: 0, blocks: 0, rubble: up(5, 12), crates: 0, stones: k % 3 ? up(2, 5) : 0 };
    if (o.goal === 'crates') o.crates = o.target = up(6, 11); else o.target = up(10, 18);
    const lines = o.goal === 'lines';
    o.blocks = lines ? o.target * 3 + 6 : o.crates * 4 + 6;
    return { o, par: lines ? Math.round(o.target * 1.9) : Math.round(o.crates * 1.7) + 1, p2: lines ? Math.round(o.target * 2.4) : Math.round(o.crates * 2.5) + 2 };
  }
  function fitLevel(n, k) {
    const w = Math.floor((n - 1) / 9), i = (n - 1) % 9;
    let o = { goal: 'lines', target: 0, blocks: 0, rubble: 0, crates: 0, stones: 0 }, lim = null;
    if (k) { const e = fitEndless(k); o = e.o; lim = [o.rubble, o.blocks, e.par, e.p2]; }
    else if (w === 0) o.target = 3 + i;
    else if (w === 1) o.target = 6 + i;
    else if (w === 2) { o.goal = 'crates'; o.crates = 4 + Math.round(i * 0.75); }
    else {
      o.stones = 2 + Math.floor(i / 3);
      if (i % 2) o.target = 8 + i; else { o.goal = 'crates'; o.crates = 5 + i / 2; }
    }
    const [rubble, blocks, par, p2] = lim || FIT_LIMITS[n - 1];
    o.rubble = rubble; o.blocks = blocks;
    o.target = o.goal === 'crates' ? o.crates : o.target;
    const what = o.goal === 'crates' ? T('Clear ' + o.crates + ' crates', 'Ruim ' + o.crates + ' kratten op') : T('Clear ' + o.target + ' lines', 'Speel ' + o.target + ' lijnen weg');
    return {
      options: o,
      goal: what + (o.blocks ? T(' with ' + o.blocks + ' blocks', ' met ' + o.blocks + ' blokken') : ''),
      stars: (r) => { const u = (r.data && r.data.used) || 1e9; return u <= par ? 3 : u <= p2 ? 2 : 1; },
      starsText: T('Stars: 3★ with ' + par + ' blocks or fewer · 2★ with ' + p2 + ' or fewer', 'Sterren: 3★ met ' + par + ' blokken of minder · 2★ met ' + p2 + ' of minder'),
    };
  }

  App.register({
    id: 'block-fit', name: T('Block Fit', 'Blokpassen'), cat: 'puzzle',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own levels in the editor and share them in the gallery.', 'Maak je eigen levels in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('A guided first round.', 'Een begeleid eerste potje.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the board size, the blocks per round and the points for lines and a clean slate.', 'Zandbak: speel met de bordgrootte, de blokken per ronde en de punten voor lijnen en een schone lei.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('36 levels in four worlds: clear lines and crates on boards with rubble and stones, with a limited number of blocks.', '36 levels in vier werelden: speel lijnen en kratten weg op borden met puin en stenen, met een beperkt aantal blokken.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }],
    levels: {
      count: 36,
      get: (n) => fitLevel(n),
      endless: (k, n) => fitLevel(n, k),
      worlds: [[T('Warm-up', 'Opwarmen'), 1], [T('Rubble Yard', 'Puinplaats'), 10], [T('Crate Stack', 'Kratten'), 19], [T('Stone Quarry', 'Steengroeve'), 28]],
    },
    tutorial: {
      seed: 2026,
      steps: [
        { target: '.bf-board', text: T('This is the board. Fill a whole row or column with blocks and it disappears for points.', 'Dit is het bord. Vul een hele rij of kolom met blokken en die verdwijnt voor punten.') },
        { target: '.bf-tray', waitFor: 'select', text: T('These are your three blocks. Tap one to pick it up.', 'Dit zijn je drie blokken. Tik er een aan om hem op te pakken.') },
        { target: '.bf-board', waitFor: 'place', text: T('Now tap a square on the board: the top left corner of the block goes there. You can also drag a block.', 'Tik nu op een vakje van het bord: daar komt de linkerbovenhoek van het blok. Je kunt een blok ook slepen.') },
        { target: '.g-bar', text: T('Every square gives a point, and lines give much more. Clear lines on turns in a row for a combo bonus.', 'Elk vakje geeft een punt, en lijnen veel meer. Speel beurten achter elkaar lijnen weg voor een combobonus.') },
        { target: '.bf-tray', text: T('Blocks cannot be rotated. When none of your blocks fits anywhere, the game is over. Good luck!', 'Blokken kun je niet draaien. Past geen van je blokken nog ergens, dan is het spel voorbij. Succes!') },
      ],
    },
    tune: TUNE,
    desc: T('Drop blocks on the board and clear full rows and columns.', 'Zet blokken op het bord en maak rijen en kolommen vol.'),
    tags: 'blokken puzzel rijen kolommen blocks grid lines combo block blast woodoku 1010',
    daily: true,
    score: { unit: 'points', better: 'max' },
    icon: '<rect x="3.5" y="3.5" width="5.5" height="5.5" rx="1"/><rect x="9.25" y="3.5" width="5.5" height="5.5" rx="1"/><rect x="3.5" y="9.25" width="5.5" height="5.5" rx="1"/><rect x="15" y="15" width="5.5" height="5.5" rx="1"/><rect x="9.25" y="15" width="5.5" height="5.5" rx="1"/>',
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v != null ? T('Best ', 'Record ') + App.fmtNum(v) : null; },
    controls: [
      { keys: ['X', '1-3'], pad: 'X', touch: T('Tap a block', 'Tik op een blok'), do: T('Pick a block', 'Kies een blok') },
      { keys: 'Arrows', pad: 'dpad', touch: T('Drag the block over the board', 'Sleep het blok over het bord'), do: T('Choose where it goes', 'Kies waar het komt') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Let go, or tap a square', 'Loslaten, of tik op een vakje'), do: T('Place the block', 'Blok neerzetten') },
    ],
    help: T(`<p>Drag one of the three blocks onto the board. When a row or column is completely full, it disappears and you score points. When all three blocks are placed, you get three new ones.</p>
      <p>Blocks can't be rotated. The game is over when none of your blocks fits anywhere.</p>
      <h3>Points</h3><ul><li>1 point for every square you place.</li><li>Clearing lines gives 10 points per line, and more when you clear several at once.</li><li><b>Combo</b>: clear lines on consecutive turns and the bonus keeps growing.</li></ul>
      <p>You can also tap a block and then tap the square on the board where its top left corner should go.</p>
      <h3>Levels</h3><p>Each level has a goal: clear a number of lines, or clear every <b>crate</b> (a square with a cross) by filling its row or column. Some boards start with rubble, and <b>stones</b> (grey with a bar) never go away but do count towards a full line. Often you only get a set number of blocks: the fewer you use, the more stars.</p>`,
    `<p>Sleep een van de drie blokken naar het bord. Is een rij of kolom helemaal vol, dan verdwijnt die en krijg je punten. Heb je alle drie de blokken geplaatst, dan krijg je drie nieuwe.</p>
      <p>Blokken kun je niet draaien. Het spel is voorbij als geen van je blokken nog ergens past.</p>
      <h3>Punten</h3><ul><li>1 punt voor elk vakje dat je neerzet.</li><li>Lijnen wegspelen geeft 10 punten per lijn, en meer als je er meerdere tegelijk weghaalt.</li><li><b>Combo</b>: speel beurten achter elkaar lijnen weg en de bonus blijft groeien.</li></ul>
      <p>Je kunt ook op een blok tikken en daarna op het vakje van het bord waar de linkerbovenhoek moet komen.</p>
      <h3>Levels</h3><p>Elk level heeft een doel: speel een aantal lijnen weg, of ruim elke <b>krat</b> (een vakje met een kruis) op door zijn rij of kolom vol te maken. Sommige borden beginnen met puin, en <b>stenen</b> (grijs met een streep) gaan nooit weg maar tellen wel mee voor een volle lijn. Vaak krijg je een vast aantal blokken: hoe minder je er gebruikt, hoe meer sterren.</p>`),
    achievements: [
      { id: 'lines4', name: T('Clean sweep', 'Grote schoonmaak'), desc: T('Clear 4 lines with one block.', 'Speel met één blok 4 lijnen tegelijk weg.'), icon: 'bolt', test: (e) => e.data && e.data.maxLines >= 4 },
      { id: 'combo5', name: T('On a roll', 'Op dreef'), desc: T('Reach a combo of 5.', 'Haal een combo van 5.'), icon: 'flame', test: (e) => e.data && e.data.maxCombo >= 5 },
      { id: 'p1000', name: T('Thousand blocks', 'Duizend blokken'), desc: T('Score 1,000 points in one game.', 'Scoor 1.000 punten in één potje.'), icon: 'star', test: (e) => e.score >= 1000 },
      { id: 'p3000', name: T('Block master', 'Blokmeester'), desc: T('Score 3,000 points in one game.', 'Scoor 3.000 punten in één potje.'), icon: 'crown', test: (e) => e.score >= 3000 },
      { id: 'empty', name: T('Clean slate', 'Schone lei'), desc: T('Empty the whole board.', 'Maak het hele bord leeg.'), icon: 'trophy', test: (e) => e.data && e.data.wipes > 0 },
      { id: 'crates', name: T('Crate crusher', 'Krattenkraker'), desc: T('Pass a crate level with 5 or more blocks to spare.', 'Haal een kratlevel met 5 of meer blokken over.'), icon: 'medal', test: (e) => e.mode === 'level' && e.win && e.data && e.data.crates > 0 && e.data.spare >= 5 },
      { id: 'quarry', name: T('Quarry master', 'Steenhouwer'), desc: T('Pass level 36.', 'Haal level 36.'), icon: 'crown', test: (e) => e.mode === 'level' && e.win && e.level === 36 },
    ],
    css,
    create: CREATE,
    mount(root, ctx) {
      const { h } = ctx;
      // the board size and the blocks per round of this game (shadows the module's N: made puzzles stay 8×8 with three blocks)
      const lvl = ctx.mode === 'level' && !ctx.custom;
      const N = ctx.custom || lvl ? 8 : ctx.tune('size'), K = ctx.custom || lvl ? 3 : ctx.tune('tray'), TRAY = ctx.range(K);
      // a level (fitLevel): a goal, a block limit and a board with rubble, crates and stones
      const L = lvl ? { goal: ctx.option('goal', 'lines'), target: +ctx.option('target', 5), blocks: +ctx.option('blocks', 0), rubble: +ctx.option('rubble', 0), crates: +ctx.option('crates', 0), stones: +ctx.option('stones', 0) } : null;
      // Make: a puzzle someone made (fixed board, fixed blocks and a goal) instead of an endless game
      const damaged = (d) => !d || !Array.isArray(d.grid) || d.grid.length !== N * N || !Array.isArray(d.pieces) || !d.pieces.length || d.pieces.some((p) => !SHAPES[p]);
      const custom = ctx.custom && !damaged(ctx.custom) ? ctx.custom : null;
      let st = custom || lvl ? null : ctx.load();
      const fresh = !st || !Array.isArray(st.grid) || st.grid.length !== N * N || !Array.isArray(st.tray) || (st.tray.length && st.tray.length !== K);
      if (fresh) st = { grid: custom ? custom.grid.map((v) => (v >= 1 && v <= COLORS.length ? v : 0)) : Array(N * N).fill(0), tray: [], score: 0, combo: 0, maxCombo: 0, maxLines: 0, lines: 0, wipes: 0, draws: 0 };
      // levels: what kind of square lies where (0 normal, 1 crate, 2 stone), laid out with the level's fixed rng.
      // No row or column gets more than N - 2 squares, so nothing is full at the start and a block always fits.
      const kind = Array(N * N).fill(0);
      let cratesLeft = 0, cratesDone = 0;
      if (lvl) {
        const rows = Array(N).fill(0), cols = Array(N).fill(0), order = ctx.shuffle(ctx.range(N * N));
        let at = 0;
        const put = (count, k) => {
          for (let done = 0; done < count && at < order.length; at++) {
            const i = order[at], r = (i / N) | 0, c = i % N;
            if (rows[r] >= N - 2 || cols[c] >= N - 2) continue;
            rows[r]++; cols[c]++; done++;
            kind[i] = k; st.grid[i] = k === 2 ? 1 : 1 + ctx.rand(COLORS.length);
          }
        };
        put(L.stones, 2); put(L.crates, 1); put(L.rubble, 0);
        cratesLeft = kind.filter((k) => k === 1).length;
      }
      // a fixed draw sequence, so the same seed always gives the same blocks
      const draws = [];
      const draw = (i) => { while (draws.length <= i) draws.push([BAG[ctx.rand(BAG.length)], 1 + ctx.rand(COLORS.length)]); return draws[i]; };
      const best = ctx.best('score') || 0;
      let over = false, sel = -1, drag = null;

      const goalLabel = lvl ? (L.goal === 'crates' ? T('Crates', 'Kratten') : T('Lines', 'Lijnen')) : '';
      const bar = lvl
        ? ctx.bar([{ key: 's', label: 'Score', value: 0, hl: true }, { key: 'g', label: goalLabel, value: '0/' + L.target }, { key: 'b', label: T('Blocks', 'Blokken'), value: L.blocks || 0 }])
        : custom
        ? ctx.bar([{ key: 's', label: 'Score', value: 0, hl: true }, { key: 'c', label: 'Combo', value: '–' }, { key: 'b', label: T('Blocks left', 'Blokken over'), value: custom.pieces.length }])
        : ctx.bar([{ key: 's', label: 'Score', value: 0, hl: true }, { key: 'c', label: 'Combo', value: '–' }, { key: 'b', label: T('Best', 'Record'), value: best ? App.fmtNum(best) : '–' }]);
      const cells = ctx.range(N * N).map(() => h('div', { class: 'bf-c' }));
      const grid = h('div', { class: 'bf-grid', style: { gridTemplateColumns: `repeat(${N}, 1fr)` } }, cells);
      const board = h('div', { class: 'bf-board', role: 'grid', 'aria-label': T('Board', 'Speelbord') }, grid);
      const slots = TRAY.map((i) => h('div', { class: 'bf-slot', role: 'button', tabindex: 0, 'aria-label': T('Block ' + (i + 1), 'Blok ' + (i + 1)) }));
      const tray = h('div', { class: 'bf-tray', style: { gridTemplateColumns: `repeat(${K}, 1fr)` } }, slots);
      const newBtn = custom || lvl ? ctx.btn(T('Start over', 'Opnieuw'), () => { if (!over) ctx.restart(); }, 'ghost', 'restart')
        : ctx.btn(T('New game', 'Nieuw spel'), () => { if (st.score && !over) end(T('Stopped', 'Gestopt')); else { ctx.clearSave(); ctx.restart(); } }, 'ghost', 'restart');
      const goalEl = custom ? h('div', { class: 'bf-goal' }, custom.goal === 'place' ? T('Goal: place every block', 'Doel: plaats elk blok') : T('Goal: clear the whole board', 'Doel: maak het hele bord leeg'))
        : lvl ? h('div', { class: 'bf-goal' }, (L.goal === 'crates' ? T('Goal: clear every crate', 'Doel: ruim elke krat op') : T('Goal: clear ' + L.target + ' lines', 'Doel: speel ' + L.target + ' lijnen weg')) + (L.stones ? T(' · stones stay', ' · stenen blijven liggen') : '')) : null;
      root.append(bar, h('div', { class: 'bf-wrap' }, goalEl, board, tray, h('div', { class: 'g-row' }, newBtn), h('div', { class: 'bf-hint' }, T('Drag a block onto the board, or tap a block and then a square', 'Sleep een blok naar het bord, of tik een blok en daarna een vakje'))));

      const shapeOf = (p) => SHAPES[p.s][0];
      function fits(cellsOf, r, c) {
        for (const [y, x] of cellsOf) {
          const rr = r + y, cc = c + x;
          if (rr < 0 || cc < 0 || rr >= N || cc >= N || st.grid[rr * N + cc]) return false;
        }
        return true;
      }
      function anyFit(p) {
        const sh = shapeOf(p);
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (fits(sh, r, c)) return true;
        return false;
      }
      function refill() {
        if (custom) {
          // a fixed list of blocks, three at a time
          st.tray = TRAY.map((k) => { const i = st.draws + k; return i < custom.pieces.length ? { s: custom.pieces[i], col: pieceCol(i) } : null; });
          st.draws = Math.min(custom.pieces.length, st.draws + 3);
          return;
        }
        if (lvl && L.blocks) { st.tray = TRAY.map(() => { if (st.draws >= L.blocks) return null; const [s, col] = draw(st.draws++); return { s, col }; }); return; }
        st.tray = TRAY.map(() => { const [s, col] = draw(st.draws++); return { s, col }; });
      }
      const piecesLeft = () => (custom ? custom.pieces.length - st.draws + st.tray.filter(Boolean).length : lvl && L.blocks ? L.blocks - st.draws + st.tray.filter(Boolean).length : 0);
      const used = () => st.draws - st.tray.filter(Boolean).length;
      const levelWon = () => (L.goal === 'crates' ? !cratesLeft : st.lines >= L.target);

      function renderBoard() {
        st.grid.forEach((v, i) => {
          const el = cells[i];
          el.className = 'bf-c' + (kind[i] === 2 ? ' st' : v ? ' f' : '') + (kind[i] === 1 && v ? ' cr' : '');
          el.style.setProperty('--bc', v && kind[i] !== 2 ? COLORS[v - 1] : '');
        });
      }
      function pieceEl(p, size) {
        const sh = shapeOf(p), [rows, cols] = dims(sh);
        const set = new Set(sh.map(([y, x]) => y * 10 + x));
        const el = h('div', { class: 'bf-p', style: { gridTemplateColumns: `repeat(${cols}, auto)`, '--s': size + 'px', '--bc': COLORS[p.col - 1] } });
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) el.appendChild(h('i', { class: set.has(y * 10 + x) ? 'f' : '' }));
        return el;
      }
      function renderTray() {
        slots.forEach((slot, i) => {
          const p = st.tray[i];
          slot.className = 'bf-slot' + (i === sel ? ' sel' : '') + (p && !anyFit(p) ? ' dead' : '');
          slot.replaceChildren(p ? pieceEl(p, Math.max(12, Math.min(20, Math.floor(slot.clientWidth / 6) || 18))) : '');
          slot.style.cursor = p ? '' : 'default';
        });
      }
      function update() {
        bar.set('s', App.fmtNum(st.score));
        bar.set('c', st.combo > 1 ? '×' + st.combo : '–');
        if (lvl) { bar.set('g', (L.goal === 'crates' ? cratesDone : Math.min(st.lines, L.target)) + '/' + L.target); bar.set('b', L.blocks ? piecesLeft() : used()); }
        else if (custom) bar.set('b', piecesLeft());
        else if (st.score > best) bar.set('b', App.fmtNum(st.score));
      }

      // ghost preview
      let ghostAt = null;
      function clearGhost() { cells.forEach((el, i) => { if (el.classList.contains('gh')) { el.classList.remove('gh', 'ln'); if (!st.grid[i]) el.style.setProperty('--bc', ''); } el.classList.remove('hit'); }); ghostAt = null; }
      function showGhost(p, r, c) {
        if (ghostAt && ghostAt[0] === r && ghostAt[1] === c) return;
        clearGhost();
        const sh = shapeOf(p);
        if (!fits(sh, r, c)) return;
        ghostAt = [r, c];
        const g = st.grid.slice();
        sh.forEach(([y, x]) => { g[(r + y) * N + c + x] = p.col; });
        const full = fullLines(g);
        sh.forEach(([y, x]) => { const el = cells[(r + y) * N + c + x]; el.classList.add('gh'); el.style.setProperty('--bc', COLORS[p.col - 1]); });
        full.forEach((i) => { cells[i].classList.add(g[i] && st.grid[i] ? 'hit' : 'ln'); });
      }
      function fullLines(g) {
        const out = new Set();
        for (let r = 0; r < N; r++) { let ok = true; for (let c = 0; c < N; c++) if (!g[r * N + c]) { ok = false; break; } if (ok) for (let c = 0; c < N; c++) out.add(r * N + c); }
        for (let c = 0; c < N; c++) { let ok = true; for (let r = 0; r < N; r++) if (!g[r * N + c]) { ok = false; break; } if (ok) for (let r = 0; r < N; r++) out.add(r * N + c); }
        return out;
      }
      function countLines(g) {
        let n = 0;
        for (let r = 0; r < N; r++) if (ctx.range(N).every((c) => g[r * N + c])) n++;
        for (let c = 0; c < N; c++) if (ctx.range(N).every((r) => g[r * N + c])) n++;
        return n;
      }

      function place(i, r, c) {
        const p = st.tray[i];
        if (!p || over) return false;
        const sh = shapeOf(p);
        if (!fits(sh, r, c)) return false;
        clearGhost();
        sh.forEach(([y, x]) => { st.grid[(r + y) * N + c + x] = p.col; });
        st.score += sh.length;
        const lines = countLines(st.grid), full = fullLines(st.grid);
        st.tray[i] = null; sel = -1;
        renderBoard();
        ctx.tutorialStep('place');
        sh.forEach(([y, x]) => cells[(r + y) * N + c + x].classList.add('new'));
        if (lines) {
          st.combo++;
          const pts = ctx.tune('pts'), gain = pts * lines * lines + (st.combo > 1 ? pts * (st.combo - 1) * lines : 0);
          st.score += gain; st.lines += lines;
          st.maxCombo = Math.max(st.maxCombo, st.combo); st.maxLines = Math.max(st.maxLines, lines);
          full.forEach((k) => {
            if (kind[k] === 2) return; // stones stay
            if (kind[k] === 1) { kind[k] = 0; cratesLeft--; cratesDone++; }
            st.grid[k] = 0; cells[k].classList.add('clr');
          });
          const wipe = st.grid.every((v) => !v);
          const bonus = ctx.tune('wipe');
          if (wipe) { st.wipes++; st.score += bonus; }
          const label = wipe ? T('Clean slate! +' + bonus, 'Schone lei! +' + bonus) : (lines >= 3 ? T('Amazing!', 'Geweldig!') : lines === 2 ? T('Great!', 'Super!') : T('Nice!', 'Mooi!')) + (st.combo > 1 ? '  ×' + st.combo : '');
          const fx = h('div', { class: 'bf-combo' }, label + '  +' + gain);
          board.appendChild(fx);
          ctx.timeout(() => fx.remove(), 950);
          [0, 1, 2].slice(0, Math.min(3, lines + (st.combo > 1 ? 1 : 0))).forEach((k) => ctx.timeout(() => ctx.tone(520 + k * 180 + st.combo * 40, 0.09, 'triangle', 0.06), k * 70));
          ctx.vibrate(lines > 1 ? [15, 30, 15] : 15);
          ctx.timeout(renderBoard, 330);
        } else {
          st.combo = 0;
          ctx.tone(300 + sh.length * 40, 0.05, 'sine', 0.04);
        }
        if (st.tray.every((x) => !x)) refill();
        update(); renderTray();
        if (lvl) {
          if (levelWon()) { over = true; ctx.timeout(() => end(T('Goal reached', 'Doel gehaald'), true), 600); }
          else if (!st.tray.some((x) => x && anyFit(x))) { over = true; ctx.timeout(() => end(L.blocks && !piecesLeft() ? T('Out of blocks', 'Geen blokken meer') : T('No room left', 'Geen ruimte meer'), false), 700); }
          return true;
        }
        if (custom) {
          const won = custom.goal === 'clear' ? st.grid.every((v) => !v) : !piecesLeft();
          if (won) { over = true; ctx.timeout(() => end(T('Solved!', 'Gelukt!'), true), 600); }
          else if (!st.tray.some((x) => x && anyFit(x))) { over = true; ctx.timeout(() => end(piecesLeft() ? T('No room left', 'Geen ruimte meer') : T('Out of blocks', 'Geen blokken meer'), false), 700); }
          return true;
        }
        if (!st.tray.some((x) => x && anyFit(x))) { over = true; ctx.save(st); ctx.timeout(() => end(T('No room left', 'Geen ruimte meer')), 700); }
        else ctx.save(st);
        return true;
      }

      function end(title, won) {
        over = true;
        if (lvl) {
          if (!won) ctx.sfx.lose();
          const n = used(), left = L.goal === 'crates' ? cratesLeft : Math.max(0, L.target - st.lines);
          ctx.finish({
            win: !!won, score: st.score,
            data: { lines: st.lines, maxCombo: st.maxCombo, maxLines: st.maxLines, wipes: st.wipes, used: n, spare: L.blocks ? L.blocks - n : 0, crates: L.crates },
            title,
            text: won ? T('You did it with ' + n + (n === 1 ? ' block.' : ' blocks.'), 'Gelukt met ' + n + (n === 1 ? ' blok.' : ' blokken.'))
              : L.goal === 'crates' ? T(left + (left === 1 ? ' crate' : ' crates') + ' still to go.', 'Nog ' + left + (left === 1 ? ' krat' : ' kratten') + ' te gaan.') : T(left + (left === 1 ? ' line' : ' lines') + ' still to go.', 'Nog ' + left + (left === 1 ? ' lijn' : ' lijnen') + ' te gaan.'),
            stats: [['Score', App.fmtNum(st.score)], [T('Lines', 'Lijnen'), st.lines], [T('Blocks used', 'Blokken gebruikt'), n]],
          });
          return;
        }
        if (custom) {
          if (!won) ctx.sfx.lose();
          ctx.finish({
            win: !!won, score: st.score,
            data: { lines: st.lines, maxCombo: st.maxCombo, maxLines: st.maxLines, wipes: st.wipes, custom: true },
            title,
            text: won ? T('You solved the puzzle.', 'Je hebt de puzzel opgelost.') : T('Try another order or another spot.', 'Probeer een andere volgorde of een andere plek.'),
            stats: [['Score', App.fmtNum(st.score)], [T('Lines', 'Lijnen'), st.lines]],
          });
          return;
        }
        ctx.clearSave();
        ctx.setBest('score', st.score, 'max');
        if (title !== T('Stopped', 'Gestopt')) ctx.sfx.lose();
        ctx.finish({
          win: st.score > 0 ? true : undefined,
          score: st.score,
          data: { lines: st.lines, maxCombo: st.maxCombo, maxLines: st.maxLines, wipes: st.wipes },
          title: st.score > best && best ? T('New best', 'Nieuw record') : title,
          text: T('You cleared ' + st.lines + (st.lines === 1 ? ' line.' : ' lines.'), 'Je speelde ' + st.lines + (st.lines === 1 ? ' lijn' : ' lijnen') + ' weg.'),
          stats: [['Score', App.fmtNum(st.score)], [T('Lines', 'Lijnen'), st.lines], [T('Best combo', 'Beste combo'), st.maxCombo ? '×' + st.maxCombo : '–']],
        });
      }

      // ---------- input ----------
      const cellAt = (x, y) => {
        const r = grid.getBoundingClientRect(), cs = r.width / N;
        return [Math.floor((y - r.top) / cs), Math.floor((x - r.left) / cs), cs, r];
      };
      slots.forEach((slot, i) => {
        ctx.on(slot, 'pointerdown', (e) => {
          const p = st.tray[i];
          if (!p || over) return;
          e.preventDefault();
          const [, , cs] = cellAt(0, 0);
          const sh = shapeOf(p), [rows, cols] = dims(sh);
          const fl = h('div', { class: 'bf-float', style: { gridTemplateColumns: `repeat(${cols}, ${cs}px)`, gridAutoRows: cs + 'px', '--bc': COLORS[p.col - 1] } });
          const set = new Set(sh.map(([y, x]) => y * 10 + x));
          for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) fl.appendChild(h('i', { class: set.has(y * 10 + x) ? 'f' : '' }));
          // on touch the block floats above the finger, so you can see where it goes
          const lift = e.pointerType === 'mouse' ? rows * cs / 2 : rows * cs + 36;
          drag = { i, el: fl, w: cols * cs, hgt: rows * cs, lift, sx: e.clientX, sy: e.clientY, moved: false, cs };
          slot.classList.add('drag');
          document.body.appendChild(fl);
          moveDrag(e);
        });
        ctx.on(slot, 'keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(i); } });
      });
      function select(i) {
        if (!st.tray[i] || over) return;
        sel = sel === i ? -1 : i;
        ctx.sfx.tap();
        renderTray();
        if (sel >= 0) ctx.tutorialStep('select');
      }
      function moveDrag(e) {
        if (!drag) return;
        if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) drag.moved = true;
        const left = e.clientX - drag.w / 2, top = e.clientY - drag.lift - drag.hgt / 2;
        drag.el.style.left = left + 'px'; drag.el.style.top = top + 'px';
        if (!drag.moved) return;
        const r = grid.getBoundingClientRect(), cs = r.width / N;
        const row = Math.round((top - r.top) / cs), col = Math.round((left - r.left) / cs);
        drag.at = [row, col];
        showGhost(st.tray[drag.i], row, col);
        if (!ghostAt) drag.at = null;
      }
      function endDrag() {
        if (!drag) return;
        const d = drag; drag = null;
        d.el.remove();
        slots[d.i].classList.remove('drag');
        if (!d.moved) { clearGhost(); select(d.i); return; }
        if (!(d.at && place(d.i, d.at[0], d.at[1]))) { clearGhost(); ctx.sfx.soft(); }
      }
      ctx.on(window, 'pointermove', moveDrag);
      ctx.on(window, 'pointerup', endDrag);
      ctx.on(window, 'pointercancel', () => { if (drag) { drag.el.remove(); slots[drag.i].classList.remove('drag'); drag = null; clearGhost(); } });
      ctx.cleanup(() => { if (drag) drag.el.remove(); });
      // tap-to-place: selected block, hover shows where it lands
      ctx.on(grid, 'pointermove', (e) => { if (sel < 0 || drag || e.pointerType !== 'mouse') return; const [r, c] = cellAt(e.clientX, e.clientY); showGhost(st.tray[sel], r, c); });
      ctx.on(grid, 'pointerleave', () => { if (sel >= 0 && !drag) clearGhost(); });
      ctx.on(grid, 'click', (e) => {
        if (sel < 0 || drag) return;
        const [r, c] = cellAt(e.clientX, e.clientY);
        if (!place(sel, r, c)) { ctx.sfx.soft(); board.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 160 }); }
      });
      ctx.on(board, 'touchmove', (e) => e.preventDefault(), { passive: false });
      ctx.on(window, 'resize', renderTray);
      // keys and controller: X or 1-3 picks a block, the arrows show where it lands, Enter/A places it there
      const nextBlock = () => { for (let k = 1; k <= 3; k++) { const j = ((sel < 0 ? -1 : sel) + k) % 3; if (st.tray[j]) { if (j !== sel) select(j); return; } } };
      ctx.input.grid(grid, '.bf-c', {
        cols: N,
        onMove: (el, i) => { if (sel >= 0 && st.tray[sel]) showGhost(st.tray[sel], (i / N) | 0, i % N); },
        activate: (el) => { if (sel < 0) nextBlock(); else App.input.tapAt(el); },
        secondary: nextBlock,
      });
      ctx.input.on((a) => { if (!/^b[123]$/.test(a.action)) return false; select(+a.action[1] - 1); }, { keys: { 1: 'b1', 2: 'b2', 3: 'b3' } });

      if (fresh) refill();
      renderBoard(); update();
      requestAnimationFrame(renderTray);
      renderTray();
      if (!lvl) ctx.save(st);
      if (!st.tray.some((x) => x && anyFit(x))) { over = true; ctx.timeout(() => end(T('No room left', 'Geen ruimte meer')), 300); }
    },
  });
})();
