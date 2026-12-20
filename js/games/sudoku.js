(function () {
  const { range } = App;
  const T = App.T;
  let R = App.makeRng(App.randomSeed());
  const rand = (n) => R.int(n), pick = (a) => R.pick(a), shuffle = (a) => R.shuffle(a), random = () => R.next();
  /** Geometry: 9×9 with 3×3 boxes, or 6×6 with boxes of 2 rows × 3 columns. */
  const GEO = { 9: { N: 9, BR: 3, BC: 3 }, 6: { N: 6, BR: 2, BC: 3 } };
  let G = GEO[9];
  const box = (i) => (((((i / G.N) | 0) / G.BR) | 0) * (G.N / G.BC)) + (((i % G.N) / G.BC) | 0);
  const pc = (m) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };

  /** Counts solutions up to `limit` (n), with the first one (found) and all found ones (sols).
      With a node budget (Make: the editor's check) n is -1 when the budget runs out. */
  function search(grid, limit, randomize, budget) {
    const N = G.N, NN = N * N, FULL = (1 << (N + 1)) - 2;
    const g = grid.slice(), R = Array(N).fill(0), C = Array(N).fill(0), B = Array(N).fill(0);
    for (let i = 0; i < NN; i++) if (g[i]) { const m = 1 << g[i]; R[(i / N) | 0] |= m; C[i % N] |= m; B[box(i)] |= m; }
    let n = 0, found = null, nodes = 0;
    const sols = [];
    (function rec() {
      if (n >= limit) return;
      if (budget && ++nodes > budget) return;
      let best = -1, bm = 0, bc = N + 1;
      for (let i = 0; i < NN; i++) if (!g[i]) {
        const m = ~(R[(i / N) | 0] | C[i % N] | B[box(i)]) & FULL, c = pc(m);
        if (c < bc) { bc = c; best = i; bm = m; if (c <= 1) break; }
      }
      if (best < 0) { n++; if (!found) found = g.slice(); sols.push(g.slice()); return; }
      if (!bc) return;
      let vals = []; for (let v = 1; v <= N; v++) if (bm & (1 << v)) vals.push(v);
      if (randomize) shuffle(vals);
      const r = (best / N) | 0, c = best % N, b = box(best);
      for (const v of vals) {
        const m = 1 << v;
        g[best] = v; R[r] |= m; C[c] |= m; B[b] |= m;
        rec();
        g[best] = 0; R[r] &= ~m; C[c] &= ~m; B[b] &= ~m;
        if (n >= limit || (budget && nodes > budget)) return;
      }
    })();
    return { n: budget && nodes > budget && n < limit ? -1 : n, found, sols };
  }

  function generate(target, rng, N) {
    if (rng) R = rng;
    G = GEO[N || 9];
    const NN = G.N * G.N;
    const sol = search(Array(NN).fill(0), 1, true).found;
    const p = sol.slice();
    let filled = NN;
    for (const i of shuffle(range(NN))) {
      if (filled <= target) break;
      const v = p[i]; p[i] = 0;
      if (search(p, 2).n !== 1) p[i] = v; else filled--;
    }
    return { puzzle: p, solution: sol };
  }

  const LV = { easy: [40, T('Easy', 'Makkelijk')], medium: [32, T('Normal', 'Normaal')], hard: [27, T('Hard', 'Moeilijk')], expert: [23, 'Expert'] };
  const LV6 = { easy: 22, medium: 18, hard: 15, expert: 13 };
  const RACE = { easy: 600, medium: 900, hard: 1200, expert: 1500 };

  const css = `
  .sd { --sd-line: color-mix(in srgb, var(--ill-ink) 22%, var(--p-paper)); --sd-sh: var(--ill-shadow); display: grid; grid-template-columns: repeat(var(--n, 9), 1fr); width: min(100%, 470px); aspect-ratio: 1; border: 2px solid var(--ill-ink); border-radius: 6px; overflow: hidden; color: var(--ill-ink);
    background: var(--p-paper) repeating-linear-gradient(0deg, transparent 0 5px, color-mix(in srgb, var(--p-wood) 6%, transparent) 5px 6px); box-shadow: 0 4px 0 var(--sd-sh), 6px 8px 0 -2px var(--p-cream), 6px 8px 0 0 var(--ill-ink); margin-bottom: 8px; }
  [data-theme="dark"] .sd { --sd-sh: rgba(0, 0, 0, .55); }
  .sd > div { position: relative; display: grid; place-items: center; font-size: clamp(17px, 5.2vw, 26px); font-weight: 540; cursor: pointer; border-right: 1px solid var(--sd-line); border-bottom: 1px solid var(--sd-line); transition: background .12s; color: var(--p-blue); font-family: ui-rounded, "SF Pro Rounded", var(--font); }
  .sd > div.br { border-right: 2px solid var(--ill-ink); }
  .sd > div.bb { border-bottom: 2px solid var(--ill-ink); }
  .sd > div.lc { border-right: 0; }
  .sd > div.lr { border-bottom: 0; }
  .sd.n6 > div { font-size: clamp(22px, 7vw, 32px); }
  .sd.n6 .notes { grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(2, 1fr); }
  .sd.n6 .notes span { font-size: clamp(9px, 2.8vw, 13px); }
  .g-bar .stat.warn b { color: var(--p-red); }
  .sd .given { color: var(--ill-ink); font-weight: 700; font-family: var(--font); }
  .sd .peer { background: color-mix(in srgb, var(--p-yellow) 13%, transparent); }
  .sd .same { background: color-mix(in srgb, var(--p-teal) 22%, transparent); }
  .sd .sel { background: color-mix(in srgb, var(--p-yellow) 62%, var(--p-paper)); box-shadow: inset 0 0 0 2px var(--ill-ink); }
  .sd .err { color: var(--p-red); text-decoration: underline wavy var(--p-red) 1.5px; text-underline-offset: 3px; }
  .sd .err::after { content: ""; position: absolute; inset: 0; background: color-mix(in srgb, var(--p-red) 14%, transparent); pointer-events: none; }
  .sd .flash { animation: sd-flash .55s ease-out; }
  @keyframes sd-flash { 0% { background: color-mix(in srgb, var(--p-green) 45%, var(--p-paper)); } 100% { background: transparent; } }
  .sd .notes { display: grid; grid-template-columns: repeat(3, 1fr); width: 100%; height: 100%; padding: 2px; }
  .sd .notes span { display: grid; place-items: center; font-size: clamp(8px, 2.3vw, 11px); color: #8A8273; font-weight: 500; line-height: 1; font-family: "Bradley Hand", "Segoe Print", "Comic Sans MS", var(--font); }
  .sd .notes span.hl { color: var(--ill-ink); font-weight: 800; background: color-mix(in srgb, var(--p-yellow) 55%, transparent); border-radius: 50%; }
  `;

  /* Sandbox values (docs/game-contract.md, "Tune"). The givens are an offset on the level, so 0 is the real game at every
     level; the generator simply stops removing digits when no more can go (about 22 on 9×9), and always leaves one empty. */
  const sign = (v) => (v > 0 ? '+' + v : String(v));
  const TUNE = [
    { key: 'givens', name: T('Extra givens', 'Extra gegeven cijfers'), desc: T('Digits you get for free, compared with the level.', 'Cijfers die je cadeau krijgt, vergeleken met het niveau.'), min: -10, max: 20, step: 1, def: 0, restart: true, fmt: sign },
    { key: 'mis', name: T('Mistakes allowed', 'Toegestane fouten'), desc: T('One more and the game is over. Flawless always allows none.', 'Eén meer en het spel is voorbij. Foutloos staat er altijd geen toe.'), min: 0, max: 11, step: 1, def: 11, restart: true, fmt: (v) => (v >= 11 ? '∞' : String(v)) },
    { key: 'limit', name: T('Time limit', 'Tijdslimiet'), desc: T('Minutes to solve it. 0: as in the variant (only Time race has one).', 'Minuten om op te lossen. 0: zoals in de variant (alleen Tijdrace heeft er een).'), min: 0, max: 60, step: 1, def: 0, restart: true, fmt: (v) => (v ? v + ' min' : T('Variant', 'Variant')) },
    { key: 'marks', name: T('Show wrong digits', 'Foute cijfers tonen'), desc: T('Wrong digits turn red.', 'Foute cijfers worden rood.'), min: 0, max: 1, step: 1, def: 1, fmt: (v) => (v ? T('On', 'Aan') : T('Off', 'Uit')) },
  ];

  const VARS = [['std', T('Classic', 'Klassiek')], ['mini', 'Mini 6×6'], ['race', T('Time race', 'Tijdrace')], ['flawless', T('Flawless', 'Foutloos')]];
  const vOpt = (ctx, k, d) => { const v = ctx.locked ? ((ctx.session.options || {})[k] ?? d) : ctx.setting(k, d); if (v !== d) ctx.option(k, v); return v; };
  const lvOpt = (ctx, k, d) => (ctx.locked && k in (ctx.session.options || {}) ? ctx.option(k, d) : d);
  /** Target time in seconds for three stars, based on size and number of given digits. */
  const par = (n, g) => Math.round(n === 6 ? (1.5 + (22 - g) * 0.25) * 60 : (6 + Math.max(0, 40 - g) * 0.85) * 60);
  const lvName = (n, g) => (n === 6 ? (g >= 20 ? 'easy' : g >= 17 ? 'medium' : g >= 14 ? 'hard' : 'expert') : g >= 36 ? 'easy' : g >= 30 ? 'medium' : g >= 25 ? 'hard' : 'expert');
  const LEVELS = (() => {
    const out = [];
    const add = (n, givens, x) => out.push(Object.assign({ n, givens }, x || {}));
    [24, 23, 22, 21, 20, 19, 18, 18, 17, 16].forEach((g) => add(6, g));
    [[16], [15], [15, 0, 0], [14], [14, 150], [13], [13, 0, 0], [12], [12, 180], [12, 0, 0]].forEach(([g, lim, mis]) => add(6, g, { limit: lim || 0, maxmis: mis === 0 ? 0 : -1 }));
    [42, 41, 40, 40, 39, 38, 38, 37, 36, 36, 35, 35, 34, 34, 33].forEach((g) => add(9, g));
    [33, 32, 32, 31, 31, 30, 30, 30, 29, 29, 29, 28, 28, 28, 28].forEach((g, i) => add(9, g, i % 5 === 4 ? { limit: par(9, g) * 2 } : {}));
    [28, 27, 27, 27, 26, 26, 26, 26, 25, 25, 25, 25, 25, 25, 25].forEach((g, i) => add(9, g, i % 4 === 3 ? { maxmis: 0 } : i % 5 === 2 ? { limit: par(9, g) * 2 } : {}));
    [25, 24, 24, 24, 24, 23, 23, 23, 23, 23, 22, 22, 22, 22, 22].forEach((g, i) => add(9, g, i % 3 === 2 ? { maxmis: 0 } : i % 4 === 1 ? { limit: Math.round(par(9, g) * 1.8) } : {}));
    return out;
  })();

  /* Endless levels (after the fixed 80): 9×9 with fewer givens each time, from 22 towards 19 (the generator never goes below a
     single solution), and in turn a plain level, a race with less and less time, and one without mistakes. */
  function endlessLevel(k) {
    const G = App.levels, givens = Math.round(G.grow(k, 22, 19, 40)), L = { n: 9, givens };
    if (k % 3 === 2) L.limit = Math.round(par(9, givens) * G.grow(k, 2, 1.3, 40) / 10) * 10;
    if (k % 3 === 0) L.maxmis = 0;
    return L;
  }
  function sudokuLevel(L) {
    const t3 = par(L.n, L.givens), t2 = t3 * 2;
    const options = { n: L.n, givens: L.givens, level: lvName(L.n, L.givens) };
    if (L.limit) options.limit = L.limit;
    if (L.maxmis === 0) options.maxmis = 0;
    return {
      options,
      goal: T('Solve ' + (L.n === 6 ? 'a mini sudoku' : 'the sudoku') + (L.limit ? ' within ' + App.fmtTime(L.limit) : '') + (L.maxmis === 0 ? ' without mistakes' : ''),
        'Los ' + (L.n === 6 ? 'een mini-sudoku' : 'de sudoku') + ' op' + (L.limit ? ' binnen ' + App.fmtTime(L.limit) : '') + (L.maxmis === 0 ? ' zonder fouten' : '')),
      stars: (r) => (r.hints ? 1 : r.score <= t3 ? 3 : r.score <= t2 ? 2 : 1),
      starsText: T('Stars without hints: ', 'Sterren zonder hints: ') + '3★ ≤ ' + App.fmtTime(t3) + ' · 2★ ≤ ' + App.fmtTime(t2),
    };
  }

  /* ---------- Make: a sudoku of your own (js/core/creator.js) ----------
     data: { v: 1, n: 6 | 9, givens: [n×n digits, 0 = empty] }
     The check: no digit twice in a row, column or box, and the solver finds exactly one solution. */
  const MIN_GIVENS = { 6: 8, 9: 17 }; // fewer givens never give a single solution
  const geoBox = (N, i) => { const g = GEO[N]; return ((((i / N) | 0) / g.BR) | 0) * (N / g.BC) + (((i % N) / g.BC) | 0); };
  const withGeo = (N, fn) => { const keep = G; G = GEO[N]; try { return fn(); } finally { G = keep; } };
  /** Cells whose digit also stands elsewhere in the same row, column or box. */
  function clashes(N, gv) {
    const bad = new Set(), NN = N * N;
    for (let i = 0; i < NN; i++) {
      if (!gv[i]) continue;
      for (let j = i + 1; j < NN; j++) {
        if (gv[j] !== gv[i]) continue;
        if (((i / N) | 0) === ((j / N) | 0) || i % N === j % N || geoBox(N, i) === geoBox(N, j)) { bad.add(i); bad.add(j); }
      }
    }
    return bad;
  }
  function validSudoku(d) {
    if (!d || typeof d !== 'object' || !GEO[d.n]) return [T('The grid must be 6×6 or 9×9.', 'Het rooster moet 6×6 of 9×9 zijn.')];
    const N = d.n;
    if (!Array.isArray(d.givens) || d.givens.length !== N * N || !d.givens.every((x) => Number.isInteger(x) && x >= 0 && x <= N))
      return [T('This sudoku is damaged.', 'Deze sudoku is beschadigd.')];
    const e = [];
    if (clashes(N, d.givens).size) e.push(T('A digit appears twice in a row, column or box (marked in red).', 'Een cijfer staat twee keer in een rij, kolom of blok (rood gemarkeerd).'));
    const k = d.givens.filter(Boolean).length;
    if (k < MIN_GIVENS[N]) e.push(T(`Enter at least ${MIN_GIVENS[N]} givens (now ${k}).`, `Vul minstens ${MIN_GIVENS[N]} gegeven cijfers in (nu ${k}).`));
    return e;
  }
  function solveSudoku(d) {
    const r = withGeo(d.n, () => search(d.givens, 2, false, 600000));
    if (r.n < 0) return { count: -1 };
    if (r.n < 2) return { count: r.n, solution: r.found };
    const [a, b] = r.sols, at = range(d.n * d.n).filter((i) => a[i] !== b[i]);
    return { count: 2, solution: a, other: b, at,
      msg: T(`More than one solution: the ${at.length} marked squares can be filled in more than one way. Add a given there (or tap “Add a given”).`,
        `Meer dan één oplossing: de ${at.length} gemarkeerde vakjes kunnen op meer manieren. Zet daar een gegeven cijfer neer (of tik op “Cijfer erbij”).`) };
  }
  /** The puzzle to play, or null when the data is broken. */
  function fromData(d) {
    if (validSudoku(d).length) return null;
    const r = solveSudoku(d);
    if (r.count !== 1) return null;
    const k = d.givens.filter(Boolean).length;
    return { n: d.n, puzzle: d.givens.slice(), solution: r.solution, level: lvName(d.n, k) };
  }
  const sdLines = (N) => range(N * N).map((i) => {
    const g = GEO[N], r = (i / N) | 0, c = i % N, out = [];
    if (c === N - 1) out.push('lc'); else if ((c + 1) % g.BC === 0) out.push('br');
    if (r === N - 1) out.push('lr'); else if ((r + 1) % g.BR === 0) out.push('bb');
    return out.join(' ');
  });

  function sudokuEditor(root, ed) {
    const { h } = ed;
    const d = ed.data, N = d.n, NN = N * N, lines = sdLines(N);
    let sel = Math.max(0, d.givens.findIndex((x) => !x)), amb = [], solution = null, showSol = !!ed.setting('mk-sol', false);
    const undo = [];
    const board = h('div', { class: 'sd board sd-mk-board' + (N === 6 ? ' n6' : ''), style: { '--n': N }, role: 'grid', 'aria-label': 'Sudoku' });
    const cells = range(NN).map((i) => { const c = h('div', { role: 'gridcell', onclick: () => { sel = i; render(); } }); board.appendChild(c); return c; });
    const pad = h('div', { class: 'pad sd-mk-pad', style: { gridTemplateColumns: `repeat(${N + 1}, 1fr)` } });
    range(N).forEach((k) => pad.appendChild(h('button', { 'aria-label': String(k + 1), onclick: () => put(k + 1) }, String(k + 1))));
    pad.appendChild(h('button', { 'aria-label': T('Erase', 'Wis'), onclick: () => put(0) }, App.icon('erase')));
    const status = h('p', { class: 'pg-note sd-mk-status', 'aria-live': 'polite' });

    function edit(fn) { undo.push(d.givens.slice()); if (undo.length > 200) undo.shift(); fn(); amb = []; solution = null; ed.change(); render(); }
    function put(x) {
      if (sel < 0) return;
      const v = x && d.givens[sel] === x ? 0 : x;
      if (d.givens[sel] === v) return;
      edit(() => { d.givens[sel] = v; });
      App.sfx.tap();
    }
    function addGiven() {
      if (validSudoku(d).length) { App.toast(T('First fix the rules in the checklist.', 'Los eerst de regels in de controle op.')); return; }
      const r = solveSudoku(d);
      if (r.count === 1) { App.toast(T('There is already exactly one solution.', 'Er is al precies één oplossing.')); return; }
      if (r.count !== 2) { App.toast(T('There is no solution: remove a given first.', 'Er is geen oplossing: haal eerst een cijfer weg.')); return; }
      // the cell where the two solutions differ that cuts away the most: try a few and keep the best
      let best = r.at[0], bestLeft = Infinity;
      for (const i of App.shuffle(r.at.slice()).slice(0, 6)) {
        const g = d.givens.slice(); g[i] = r.solution[i];
        const s = withGeo(N, () => search(g, 2, false, 40000));
        const left = s.n === 1 ? 0 : s.n === 2 ? range(NN).filter((k) => s.sols[0][k] !== s.sols[1][k]).length : Infinity;
        if (left < bestLeft) { bestLeft = left; best = i; }
      }
      sel = best;
      edit(() => { d.givens[best] = r.solution[best]; });
      App.sfx.good();
    }
    function trim() {
      const r = validSudoku(d).length ? null : solveSudoku(d);
      if (!r || r.count !== 1) { App.toast(T('This only works when there is exactly one solution.', 'Dit kan alleen als er precies één oplossing is.')); return; }
      const g = d.givens.slice();
      let gone = 0;
      for (const i of App.shuffle(range(NN).filter((k) => g[k]))) {
        const v = g[i]; g[i] = 0;
        if (withGeo(N, () => search(g, 2, false, 40000)).n !== 1) g[i] = v; else gone++;
      }
      edit(() => { d.givens = g; });
      App.toast(T(gone + ' removed', gone + ' weggehaald'));
    }
    function random() {
      const level = ed.setting('mk-level', 'medium');
      const p = withGeo(N, () => generate(N === 6 ? LV6[level] : LV[level][0], App.makeRng(App.randomSeed()), N));
      edit(() => { d.givens = p.puzzle; });
      App.sfx.good();
    }
    function render() {
      const bad = clashes(N, d.givens), sr = (sel / N) | 0, sc = sel % N, sb = geoBox(N, sel);
      cells.forEach((el, i) => {
        const x = d.givens[i];
        el.className = lines[i] + (x ? ' given' : '') + (i === sel ? ' sel' : ((i / N) | 0) === sr || i % N === sc || geoBox(N, i) === sb ? ' peer' : '')
          + (bad.has(i) ? ' err' : '') + (amb.includes(i) ? ' sd-mk-amb' : '');
        if (x) el.textContent = x;
        else if (showSol && solution) el.replaceChildren(h('span', { class: 'sd-mk-sol' }, solution[i]));
        else el.textContent = '';
        el.setAttribute('aria-label', String.fromCharCode(65 + (i % N)) + (((i / N) | 0) + 1) + ': ' + (x || T('empty', 'leeg')));
      });
      const k = d.givens.filter(Boolean).length;
      status.textContent = T(`${k} givens`, `${k} gegeven cijfers`) + (k >= MIN_GIVENS[N] ? ' · ' + T('level about ', 'niveau ongeveer ') + LV[lvName(N, k)][1].toLowerCase() : ' · ' + T(`at least ${MIN_GIVENS[N]} needed`, `minstens ${MIN_GIVENS[N]} nodig`));
    }
    ed.onCheck((res) => {
      const s = res.solve;
      amb = s && s.count === 2 && s.at ? s.at : [];
      solution = s && s.count >= 1 ? s.solution : null;
      render();
    });
    ed.keys((e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) { if ((e.metaKey || e.ctrlKey) && e.key === 'z') doUndo(); return; }
      if (new RegExp('^[1-' + N + ']$').test(e.key)) put(+e.key);
      else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') put(0);
      else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        sel = (sel + { ArrowUp: -N, ArrowDown: N, ArrowLeft: -1, ArrowRight: 1 }[e.key] + NN) % NN; render();
      }
    });
    function doUndo() { const u = undo.pop(); if (!u) return; d.givens = u; amb = []; solution = null; ed.change(); render(); }
    const lvSeg = ed.seg(Object.entries(LV).map(([k, x]) => [k, x[1]]), ed.setting('mk-level', 'medium'), (v) => ed.setSetting('mk-level', v));
    root.append(h('div', { class: 'sd-mk' },
      h('div', { class: 'sd-mk-main' }, board, pad),
      h('div', { class: 'sd-mk-side' },
        ed.panel(T('Givens', 'Gegeven cijfers'),
          status,
          ed.hint(T('Tap a square and enter the digits the player starts with. Red means a digit clashes; after the check, yellow squares can still go more than one way.',
            'Tik op een vakje en vul de cijfers in waarmee de speler begint. Rood betekent dat een cijfer botst; na de controle kunnen gele vakjes nog op meer manieren.')),
          ed.tools(
            ed.btn(T('Undo', 'Ongedaan'), doUndo, '', 'undo'),
            ed.btn(T('Add a given', 'Cijfer erbij'), addGiven, '', 'bulb'),
            ed.btn(T('Remove extra', 'Overbodige weg'), trim, '', 'erase')),
          ed.toggle(T('Show the solution', 'Toon de oplossing'), showSol, (x) => { showSol = x; ed.setSetting('mk-sol', x); render(); })),
        ed.panel(T('Start from a random sudoku', 'Begin met een willekeurige sudoku'),
          lvSeg,
          ed.tools(
            ed.btn(T('Random', 'Willekeurig'), random, '', 'restart'),
            ed.btn(T('Clear', 'Wissen'), () => edit(() => { d.givens = Array(NN).fill(0); }), 'ghost', 'x'))))));
    render();
  }
  function thumbSudoku(d) {
    const N = d.n, s = 44 / N, g = GEO[N];
    let out = '<rect x="2" y="2" width="44" height="44" rx="3" fill="#FBF6EA"/>';
    d.givens.forEach((x, i) => { if (x) out += `<rect x="${(2 + (i % N) * s + s * 0.2).toFixed(2)}" y="${(2 + ((i / N) | 0) * s + s * 0.2).toFixed(2)}" width="${(s * 0.6).toFixed(2)}" height="${(s * 0.6).toFixed(2)}" rx="1" fill="#3A78C9"/>`; });
    let p = '';
    for (let k = 1; k < N; k++) {
      const w = k % g.BC === 0 ? 1.4 : 0.4, hgt = k % g.BR === 0 ? 1.4 : 0.4, x = (2 + k * s).toFixed(2);
      p += `<path d="M${x} 2v44" stroke="#231F2A" stroke-width="${w}"/><path d="M2 ${x}h44" stroke="#231F2A" stroke-width="${hgt}"/>`;
    }
    return out + p + '<rect x="2" y="2" width="44" height="44" rx="3" fill="none" stroke="#231F2A" stroke-width="2"/>';
  }
  const CREATE = {
    check: 'unique',
    sizes: [[9, T('9×9 · classic', '9×9 · klassiek')], [6, T('6×6 · mini', '6×6 · mini')]],
    blank: (n) => { n = +n === 6 ? 6 : 9; return { v: 1, n, givens: Array(n * n).fill(0) }; },
    editor: sudokuEditor,
    validate: validSudoku,
    solve: solveSudoku,
    summary: (d) => T(`${d.n}×${d.n} · ${d.givens.filter(Boolean).length} givens`, `${d.n}×${d.n} · ${d.givens.filter(Boolean).length} gegeven`),
    thumb: thumbSudoku,
    css: `
    .pad button.pen { outline: 3px solid var(--hi, #F2C641); outline-offset: -4px; }
    .sd-mk { display: flex; flex-direction: column; gap: 16px; align-items: center; width: 100%; }
    .sd-mk-main { display: flex; flex-direction: column; align-items: center; width: 100%; max-width: 470px; }
    .sd-mk-board { margin-inline: auto; }
    .sd-mk-pad { width: 100%; }
    .sd-mk-pad svg { width: 20px; height: 20px; }
    .sd-mk-side { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 470px; }
    .sd-mk-status { margin: 0; font: 850 15px var(--round); color: var(--ink); font-variant-numeric: tabular-nums; }
    @container mk-stage (min-width: 740px) {
      .sd-mk { display: grid; grid-template-columns: minmax(0, 470px) minmax(240px, 300px); justify-content: center; align-items: start; gap: 22px; }
    }
    .sd .sd-mk-amb { background: color-mix(in srgb, var(--p-yellow) 55%, var(--p-paper)); }
    .sd .sd-mk-amb.sel { background: color-mix(in srgb, var(--p-yellow) 80%, var(--p-paper)); }
    .sd .sd-mk-sol { color: color-mix(in srgb, var(--ill-ink) 35%, var(--p-paper)); font-weight: 450; font-size: 85%; }
    `,
  };

  /* ---------- Explained hints: the easiest logical step (App.hintCoach in js/shell/assist.js) ----------
     Works on the digits on the board alone (never on the solution), with candidates worked out from scratch. First the
     singles (last square of a unit, hidden single in a box, row or column, naked single); without one, the eliminations
     in order of difficulty (pointing pair, box-line reduction, naked pair and triple, hidden pair, X-wing), applied one
     after the other until a single appears. Every step is sound, so on a board without mistakes it is always right. */
  const list = (a) => (a.length < 2 ? String(a[0]) : a.slice(0, -1).join(', ') + T(' and ', ' en ') + a[a.length - 1]);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function sdSteps(grid, N) {
    const { BR, BC } = GEO[N], NN = N * N, ALL = (1 << (N + 1)) - 2;
    const rowOf = (i) => (i / N) | 0, colOf = (i) => i % N, boxOf = (i) => ((rowOf(i) / BR) | 0) * (N / BC) + ((colOf(i) / BC) | 0);
    const units = [];
    for (let k = 0; k < N; k++) units.push({ kind: 'box', n: k, cells: range(NN).filter((i) => boxOf(i) === k) });
    for (let k = 0; k < N; k++) units.push({ kind: 'row', n: k, cells: range(N).map((c) => k * N + c) });
    for (let k = 0; k < N; k++) units.push({ kind: 'col', n: k, cells: range(N).map((r) => r * N + k) });
    const uName = (u) => (u.kind === 'row' ? T(`row ${u.n + 1}`, `rij ${u.n + 1}`) : u.kind === 'col' ? T(`column ${u.n + 1}`, `kolom ${u.n + 1}`) : T(`box ${u.n + 1}`, `blok ${u.n + 1}`));
    const unitsOf = (i) => [units[N + rowOf(i)], units[2 * N + colOf(i)], units[boxOf(i)]];
    const sees = (a, b) => a !== b && (rowOf(a) === rowOf(b) || colOf(a) === colOf(b) || boxOf(a) === boxOf(b));
    const digits = (m) => range(N).map((k) => k + 1).filter((d) => m & (1 << d));
    // candidates from the placed digits only; `out` remembers which candidates an elimination took away
    const cand = grid.map((v, i) => {
      if (v) return 0;
      let m = ALL;
      for (const u of unitsOf(i)) for (const j of u.cells) if (grid[j]) m &= ~(1 << grid[j]);
      return m;
    });
    const out = Array(NN).fill(0);
    const blocker = (j, d) => { for (let k = 0; k < NN; k++) if (grid[k] === d && sees(j, k)) return k; return -1; };

    /* ---- singles ---- */
    function single() {
      for (const u of units) { // the last open square of a unit
        const open = u.cells.filter((i) => !grid[i]);
        if (open.length !== 1) continue;
        const i = open[0], d = digits(cand[i])[0];
        if (!d || pc(cand[i]) !== 1) continue;
        return { i, d, name: T('Last square', 'Laatste vakje'), zone: u.cells, why: u.cells.filter((k) => grid[k]),
          nudge: T(`Look at ${uName(u)}: only one square is still open.`, `Kijk naar ${uName(u)}: er is nog maar één vakje open.`),
          text: T(`${cap(uName(u))} has one open square left, and the only digit missing there is ${d}.`, `${cap(uName(u))} heeft nog één leeg vakje, en het enige cijfer dat daar ontbreekt is de ${d}.`) };
      }
      for (const u of units) for (let d = 1; d <= N; d++) { // hidden single: boxes first, then rows and columns
        if (u.cells.some((i) => grid[i] === d)) continue;
        const at = u.cells.filter((i) => cand[i] & (1 << d));
        if (at.length !== 1) continue;
        const i = at[0], others = u.cells.filter((k) => !grid[k] && k !== i);
        const why = [], chained = others.some((k) => out[k] & (1 << d));
        for (const k of others) { const b = blocker(k, d); if (b >= 0 && !why.includes(b)) why.push(b); }
        return { i, d, name: T('Hidden single', 'Verborgen enkeling'), zone: u.cells, why,
          nudge: T(`Look at ${uName(u)}: where can the ${d} go?`, `Kijk naar ${uName(u)}: waar kan de ${d} heen?`),
          text: chained
            ? T(`In ${uName(u)} the ${d} only fits here: the other open squares see a ${d} in their row, column or box, or were ruled out above.`, `In ${uName(u)} past de ${d} alleen hier: de andere lege vakjes zien een ${d} in hun rij, kolom of blok, of vielen hierboven af.`)
            : T(`In ${uName(u)} the ${d} only fits here: every other open square already sees a ${d} in its row, column or box.`, `In ${uName(u)} past de ${d} alleen hier: elk ander leeg vakje ziet al een ${d} in zijn rij, kolom of blok.`) };
      }
      for (let i = 0; i < NN; i++) { // naked single
        if (grid[i] || pc(cand[i]) !== 1) continue;
        const d = digits(cand[i])[0], [ru, cu, bu] = unitsOf(i);
        const seen = new Set(), why = [];
        for (const u of [ru, cu, bu]) for (const j of u.cells) if (grid[j] && !seen.has(grid[j])) { seen.add(grid[j]); why.push(j); }
        const have = [...seen].sort((a, b) => a - b), gone = digits(out[i]).filter((x) => !seen.has(x));
        const where = T(`where ${uName(ru)}, ${uName(cu)} and ${uName(bu)} cross`, `waar ${uName(ru)}, ${uName(cu)} en ${uName(bu)} elkaar kruisen`);
        return { i, d, name: T('Naked single', 'Enige kandidaat'), zone: [...new Set([...ru.cells, ...cu.cells, ...bu.cells])], why,
          nudge: T(`Look at the square ${where}: which digits can still go there?`, `Kijk naar het vakje ${where}: welke cijfers kunnen daar nog?`),
          text: gone.length
            ? T(`This square’s row, column and box already hold ${list(have)}, and the step above ruled out ${list(gone)}, so only the ${d} is left.`, `De rij, kolom en het blok van dit vakje bevatten al ${list(have)}, en de stap hierboven sloot ${list(gone)} uit, dus alleen de ${d} blijft over.`)
            : T(`This square’s row, column and box already hold ${list(have)}, so only the ${d} is left.`, `De rij, kolom en het blok van dit vakje bevatten al ${list(have)}, dus alleen de ${d} blijft over.`) };
      }
      return null;
    }

    /* ---- eliminations, easiest first; each returns every instance that takes away at least one candidate ---- */
    const lines = units.slice(N);
    function* eliminations() {
      for (const b of units.slice(0, N)) for (let d = 1; d <= N; d++) { // pointing pair / triple
        const at = b.cells.filter((i) => cand[i] & (1 << d));
        if (at.length < 2) continue;
        for (const L of lines) {
          if (!at.every((i) => L.cells.includes(i))) continue;
          const el = L.cells.filter((i) => !b.cells.includes(i) && cand[i] & (1 << d));
          if (el.length) yield { name: at.length === 2 ? T('Pointing pair', 'Wijzend paar') : T('Pointing triple', 'Wijzend drietal'), zone: b.cells, pattern: at, elims: el.map((i) => [i, 1 << d]),
            nudge: T(`Look at ${uName(b)}: where can the ${d} go?`, `Kijk naar ${uName(b)}: waar kan de ${d} heen?`),
            text: T(`In ${uName(b)} the ${d} can only go in ${uName(L)}, so no other square in ${uName(L)} can hold a ${d}.`, `In ${uName(b)} kan de ${d} alleen in ${uName(L)}, dus geen ander vakje in ${uName(L)} kan nog een ${d} bevatten.`) };
        }
      }
      for (const L of lines) for (let d = 1; d <= N; d++) { // box-line reduction
        const at = L.cells.filter((i) => cand[i] & (1 << d));
        if (at.length < 2) continue;
        const b = units[boxOf(at[0])];
        if (!at.every((i) => b.cells.includes(i))) continue;
        const el = b.cells.filter((i) => !L.cells.includes(i) && cand[i] & (1 << d));
        if (el.length) yield { name: T('Box-line reduction', 'Blok-lijnreductie'), zone: L.cells, pattern: at, elims: el.map((i) => [i, 1 << d]),
          nudge: T(`Look at ${uName(L)}: where can the ${d} go?`, `Kijk naar ${uName(L)}: waar kan de ${d} heen?`),
          text: T(`In ${uName(L)} the ${d} can only go inside ${uName(b)}, so the rest of ${uName(b)} can’t hold a ${d}.`, `In ${uName(L)} kan de ${d} alleen binnen ${uName(b)}, dus de rest van ${uName(b)} kan geen ${d} bevatten.`) };
      }
      for (const k of [2, 3]) for (const u of units) { // naked pair / triple
        const open = u.cells.filter((i) => cand[i] && pc(cand[i]) <= k);
        const pick = (from, need, acc) => {
          if (acc.length === k) return [acc];
          const res = [];
          for (let x = from; x < open.length; x++) res.push(...pick(x + 1, need, acc.concat(open[x])));
          return res;
        };
        for (const set of pick(0, k, [])) {
          const m = set.reduce((a, i) => a | cand[i], 0);
          if (pc(m) !== k) continue;
          const el = u.cells.filter((i) => !set.includes(i) && cand[i] & m).map((i) => [i, cand[i] & m]);
          if (el.length) yield { name: k === 2 ? T('Naked pair', 'Naakt paar') : T('Naked triple', 'Naakt drietal'), zone: u.cells, pattern: set, elims: el,
            nudge: k === 2 ? T(`Look at ${uName(u)}: two squares can only hold the same two digits.`, `Kijk naar ${uName(u)}: twee vakjes kunnen alleen dezelfde twee cijfers bevatten.`)
              : T(`Look at ${uName(u)}: three squares share just three digits.`, `Kijk naar ${uName(u)}: drie vakjes delen samen maar drie cijfers.`),
            text: k === 2
              ? T(`The two marked squares in ${uName(u)} can only hold ${list(digits(m))} between them, so those digits can’t go anywhere else in ${uName(u)}.`, `De twee gemarkeerde vakjes in ${uName(u)} kunnen samen alleen ${list(digits(m))} bevatten, dus die cijfers kunnen nergens anders in ${uName(u)}.`)
              : T(`The three marked squares in ${uName(u)} can only hold ${list(digits(m))} between them, so those digits can’t go anywhere else in ${uName(u)}.`, `De drie gemarkeerde vakjes in ${uName(u)} kunnen samen alleen ${list(digits(m))} bevatten, dus die cijfers kunnen nergens anders in ${uName(u)}.`) };
        }
      }
      for (const u of units) for (let a = 1; a <= N; a++) for (let b = a + 1; b <= N; b++) { // hidden pair
        const pa = u.cells.filter((i) => cand[i] & (1 << a)), pb = u.cells.filter((i) => cand[i] & (1 << b));
        if (pa.length !== 2 || pb.length !== 2 || pa[0] !== pb[0] || pa[1] !== pb[1]) continue;
        const keep = (1 << a) | (1 << b), el = pa.filter((i) => cand[i] & ~keep).map((i) => [i, cand[i] & ~keep]);
        if (el.length) yield { name: T('Hidden pair', 'Verborgen paar'), zone: u.cells, pattern: pa, elims: el,
          nudge: T(`Look at ${uName(u)}: where can the ${a} and the ${b} go?`, `Kijk naar ${uName(u)}: waar kunnen de ${a} en de ${b} heen?`),
          text: T(`In ${uName(u)} the ${a} and the ${b} only fit in the two marked squares, so those squares can’t hold any other digit.`, `In ${uName(u)} passen de ${a} en de ${b} alleen in de twee gemarkeerde vakjes, dus daar kan geen ander cijfer meer in.`) };
      }
      for (const [A, Bs] of [[units.slice(N, 2 * N), units.slice(2 * N)], [units.slice(2 * N), units.slice(N, 2 * N)]]) for (let d = 1; d <= N; d++) { // X-wing
        const pos = A.map((L) => L.cells.map((i, k) => (cand[i] & (1 << d) ? k : -1)).filter((k) => k >= 0));
        for (let x = 0; x < N; x++) for (let y = x + 1; y < N; y++) {
          if (pos[x].length !== 2 || pos[y].length !== 2 || pos[x][0] !== pos[y][0] || pos[x][1] !== pos[y][1]) continue;
          const M1 = Bs[pos[x][0]], M2 = Bs[pos[x][1]], corners = [A[x].cells[pos[x][0]], A[x].cells[pos[x][1]], A[y].cells[pos[x][0]], A[y].cells[pos[x][1]]];
          const el = [...M1.cells, ...M2.cells].filter((i) => !corners.includes(i) && cand[i] & (1 << d)).map((i) => [i, 1 << d]);
          if (el.length) yield { name: 'X-wing', zone: [...A[x].cells, ...A[y].cells], pattern: corners, elims: el,
            nudge: T(`Look at the ${d}s in ${uName(A[x])} and ${uName(A[y])}.`, `Kijk naar de ${d}’s in ${uName(A[x])} en ${uName(A[y])}.`),
            text: T(`In ${uName(A[x])} and ${uName(A[y])} the ${d} only fits in ${uName(M1)} and ${uName(M2)}. Whichever way round, those two ${d}s fill ${uName(M1)} and ${uName(M2)}, so no other square there can hold a ${d}.`,
              `In ${uName(A[x])} en ${uName(A[y])} past de ${d} alleen in ${uName(M1)} en ${uName(M2)}. Hoe je ze ook zet, die twee ${d}’s vullen ${uName(M1)} en ${uName(M2)}, dus geen ander vakje daar kan een ${d} bevatten.`) };
        }
      }
    }
    const take = (e, sign) => e.elims.forEach(([i, m]) => { if (sign > 0) { cand[i] &= ~m; out[i] |= m; } else { cand[i] |= m; out[i] &= ~m; } });

    /* ---- the step: a single, or eliminations (at most eight) that lead to one ---- */
    let s = single();
    if (s) return Object.assign(s, { chain: [], goal: [s.i] });
    const chain = [];
    for (let depth = 0; depth < 8 && !s; depth++) {
      let first = null;
      for (const e of eliminations()) { // prefer an elimination that gives a single straight away
        if (!first) first = e;
        take(e, 1);
        s = single();
        if (s) { chain.push(e); break; }
        take(e, -1);
      }
      if (!first) return null;
      if (!s) { take(first, 1); chain.push(first); }
    }
    if (!s) return null;
    const why = new Set();
    chain.forEach((e) => e.pattern.forEach((i) => why.add(i)));
    s.why.forEach((i) => why.add(i));
    return { i: s.i, d: s.d, chain: chain.map((e) => ({ name: e.name, elims: e.elims })), name: chain[0].name, zone: chain[0].zone, why: [...why], goal: [s.i],
      nudge: chain[0].nudge, text: chain.map((e) => e.text).concat(s.text).join(' ') };
  }

  App.register({
    id: 'sudoku', name: 'Sudoku', cat: 'logic', tags: 'number place nummers cijferpuzzel',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own puzzles in the editor and share them in the gallery.', 'Maak je eigen puzzels in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('A guided first round on a mini sudoku.', 'Een begeleid eerste potje op een mini-sudoku.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the givens, mistakes allowed, a time limit and red marks.', 'Zandbak: speel met de gegeven cijfers, toegestane fouten, een tijdslimiet en rode markeringen.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Hints explain themselves: first where to look, then why (from singles to X-wings), then the digit.', 'Hints leggen zichzelf uit: eerst waar je moet kijken, dan waarom (van enkelingen tot X-wings), dan het cijfer.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }],
    tutorial: {
      options: { level: 'easy', var: 'mini' },
      seed: 2026,
      steps: [
        { target: '.sd.board', text: T('This is a mini sudoku. Fill the grid so every row, every column and every box of six holds the numbers 1 to 6 exactly once.', 'Dit is een mini-sudoku. Vul het rooster zo dat elke rij, elke kolom en elk vak van zes de cijfers 1 tot en met 6 precies één keer bevat.') },
        { target: '.sd.board > div:not(.given)', waitFor: 'select', text: T('Tap an empty cell to select it. Its row, column and box light up.', 'Tik op een leeg vakje om het te kiezen. De rij, kolom en het vak lichten op.') },
        { target: '.sd-pad', waitFor: 'place', text: T('Now tap a number to fill it in. A wrong number turns red and counts as a mistake.', 'Tik nu op een cijfer om het in te vullen. Een fout cijfer wordt rood en telt als fout.') },
        { target: '.sd-notes', text: T('Not sure yet? Turn on Notes to pencil in small candidates first.', 'Twijfel je nog? Zet Notities aan om eerst kleine kandidaten te noteren.') },
        { target: '.tb-hint', text: T('Stuck? Hint first shows where to look, then explains why, then fills in the cell. A round with hints does not set a record. Now solve the rest!', 'Vast? Hint wijst eerst aan waar je moet kijken, legt dan uit waarom en vult daarna het vakje in. Een potje met hints zet geen record. Los nu de rest op!') },
      ],
    },
    tune: TUNE,
    desc: T('The classic, with notes, hints and four levels.', 'De klassieker, met notities, hints en vier niveaus.'),
    daily: true,
    score: { unit: 'time', better: 'min' },
    zen: { hide: ['time', 'mis'] }, // Zen: no clock, no mistake count, no time race or flawless variant
    undo: true, hints: { explain: true }, // the shell's Undo and Hint buttons (top bar, Ctrl/Cmd+Z and H); hints explain the step
    icon: '<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17"/>',
    bestLabel: (s) => { const v = s.get('best:medium', null); return v != null ? App.fmtTime(v) : null; },
    controls: [
      { keys: 'Arrows', pad: 'dpad', touch: T('Tap a square', 'Tik op een vakje'), do: T('Choose a cell', 'Kies een vakje') },
      { keys: '1-9', touch: T('Tap a digit', 'Tik op een cijfer'), do: T('Write a digit', 'Cijfer invullen') },
      { pad: ['LT', 'RT'], do: T('Choose a digit on the pad', 'Kies een cijfer op het toetsenblok') },
      { pad: 'A', do: T('Write that digit', 'Dat cijfer invullen') },
      { keys: ['Backspace', '0'], pad: 'X', touch: T('Tap Erase', 'Tik op Wis'), do: T('Erase', 'Wissen') },
      { keys: 'N', pad: 'Y', touch: T('Tap Notes', 'Tik op Notities'), do: T('Notes on or off', 'Notities aan of uit') },
      { keys: 'Ctrl+Z', pad: 'LB', touch: T('Tap the Undo button', 'Tik op Ongedaan maken'), do: T('Undo', 'Ongedaan maken') },
    ],
    help: T(`<p>Fill the grid so every row, every column and every 3×3 box contains the digits 1 to 9 exactly once.</p>
      <h3>Variants</h3><ul>
      <li><b>Mini 6×6</b>: digits 1 to 6, with boxes of 2 rows by 3 columns. Quick to squeeze in.</li>
      <li><b>Time race</b>: solve it before time runs out (10 minutes on Easy up to 25 minutes on Expert).</li>
      <li><b>Flawless</b>: one wrong digit and the game is over.</li></ul>
      <h3>Tips</h3><ul><li>Use <b>Notes</b> to keep track of candidates.</li><li><b>Hint</b> first shows where to look, then explains why, then fills in the square. Tap it again for each part.</li><li>On a keyboard: digits, arrow keys, Backspace and N for notes.</li><li>Your game is saved automatically.</li></ul>
      <p>In the <b>levels</b> you start with mini sudokus and work your way up to expert. Fast and without hints earns three stars.</p>`, `<p>Vul het raster zodat elke rij, elke kolom en elk blok van 3×3 de cijfers 1 tot en met 9 precies één keer bevat.</p>
      <h3>Varianten</h3><ul>
      <li><b>Mini 6×6</b>: cijfers 1 tot en met 6, met blokken van 2 rijen bij 3 kolommen. Snel tussendoor.</li>
      <li><b>Tijdrace</b>: los op voor de tijd om is (10 minuten op Makkelijk tot 25 minuten op Expert).</li>
      <li><b>Foutloos</b>: één verkeerd cijfer en het spel is voorbij.</li></ul>
      <h3>Tips</h3><ul><li>Gebruik <b>Notities</b> om kandidaten bij te houden.</li><li><b>Hint</b> wijst eerst aan waar je moet kijken, legt dan uit waarom en vult daarna het vakje in. Tik opnieuw voor elk deel.</li><li>Op een toetsenbord: cijfers, pijltjes, Backspace en N voor notities.</li><li>Je spel wordt automatisch bewaard.</li></ul>
      <p>In de <b>levels</b> begin je met mini-sudoku’s en werk je toe naar expert. Snel en zonder hints levert drie sterren op.</p>`),
    css,
    create: CREATE,
    levels: {
      count: LEVELS.length,
      get: (k) => sudokuLevel(LEVELS[k - 1]),
      endless: (k) => sudokuLevel(endlessLevel(k)),
      worlds: [['Mini', 1], ['Mini plus', 11], [T('Classic', 'Klassiek'), 21], [T('Advanced', 'Gevorderd'), 36], [T('Tricky', 'Lastig'), 51], ['Expert', 66]],
    },
    achievements: [
      { id: 'spotless', name: T('Spotless', 'Smetteloos'), desc: T('Solve a 9×9 without mistakes and without hints.', 'Los een 9×9 op zonder fouten en zonder hints.'), icon: 'check', test: (e) => e.win && e.hints === 0 && e.data && e.data.n === 9 && e.data.mistakes === 0 },
      { id: 'expert', name: T('Expert eye', 'Expertblik'), desc: T('Solve Expert without hints.', 'Los Expert op zonder hints.'), icon: 'crown', test: (e) => e.win && e.hints === 0 && e.data && e.data.n === 9 && e.data.level === 'expert' },
      { id: 'mini', name: T('Little wonder', 'Klein wonder'), desc: T('Solve a mini sudoku within 2 minutes.', 'Los een mini-sudoku op binnen 2 minuten.'), icon: 'star', test: (e) => e.win && e.data && e.data.n === 6 && e.score <= 120 },
      { id: 'lightning', name: T('Lightning', 'Bliksem'), desc: T('Solve a 9×9 within 5 minutes.', 'Los een 9×9 op binnen 5 minuten.'), icon: 'bolt', test: (e) => e.win && e.data && e.data.n === 9 && e.score <= 300 },
      { id: 'race', name: T('Against the clock', 'Tegen de klok'), desc: T('Win a time race.', 'Win een tijdrace.'), icon: 'clock', test: (e) => e.win && e.data && e.data.limit > 0 },
      { id: 'flawless', name: T('No missteps', 'Zonder misstap'), desc: T('Win a flawless sudoku on Hard or Expert.', 'Win een foutloze sudoku op Moeilijk of Expert.'), icon: 'flame', test: (e) => e.win && e.data && e.data.maxmis === 0 && e.data.n === 9 && (e.data.level === 'hard' || e.data.level === 'expert') },
      { id: 'w50', name: T('Number king', 'Cijferkoning'), desc: T('Solve 50 sudokus.', 'Los 50 sudoku’s op.'), icon: 'trophy', test: () => App.records('sudoku').get('stat:solved', 0) >= 50 },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const custom = ctx.custom ? fromData(ctx.custom) : null; // Make: a sudoku someone made themselves
      if (ctx.custom && !custom) { root.append(ctx.placeholder({ big: true, alert: true, art: 'x', text: T('This sudoku is damaged and cannot be played.', 'Deze sudoku is beschadigd en kan niet gespeeld worden.') })); return; }
      const fixed = isLevel || !!custom;
      const v0 = fixed ? 'std' : vOpt(ctx, 'var', 'std');
      const v = ctx.zen && v0 !== 'mini' ? 'std' : v0; // Zen: no fail state, so no time race or flawless
      let level = custom ? custom.level : isLevel ? lvOpt(ctx, 'level', 'easy') : ctx.option('level', 'easy');
      const N = custom ? custom.n : isLevel ? lvOpt(ctx, 'n', 9) : v === 'mini' ? 6 : 9;
      const NN = N * N;
      const target = custom ? 0 : isLevel ? lvOpt(ctx, 'givens', 36) : Math.min(NN - 1, (N === 6 ? LV6[level] : LV[level][0]) + ctx.tune('givens'));
      const limit = custom ? 0 : isLevel ? lvOpt(ctx, 'limit', 0) : ctx.tune('limit') ? ctx.tune('limit') * 60 : v === 'race' ? RACE[level] : 0;
      const maxmis = custom ? -1 : isLevel ? lvOpt(ctx, 'maxmis', -1) : v === 'flawless' ? 0 : ctx.tune('mis') >= 11 ? -1 : ctx.tune('mis');
      let st = ctx.load();
      if (custom) st = { level, n: N, var: v, puzzle: custom.puzzle, solution: custom.solution, grid: custom.puzzle.slice(), notes: Array(NN).fill(0), mistakes: 0, time: 0, hints: 0 };
      else if (!st || st.done || st.level !== level || (st.n || 9) !== N || (st.var || 'std') !== v || (ctx.sandbox && st.tk !== [target, limit, maxmis].join())) {
        const g = generate(target, ctx.rng, N);
        st = { level, n: N, var: v, tk: ctx.sandbox ? [target, limit, maxmis].join() : undefined, puzzle: g.puzzle, solution: g.solution, grid: g.puzzle.slice(), notes: Array(NN).fill(0), mistakes: 0, time: 0, hints: 0 };
      }
      G = GEO[N];
      level = st.level;
      let sel = st.puzzle.findIndex((x) => !x), notesMode = false;
      const undo = [];

      const bar = ctx.bar([{ key: 'lv', label: N === 6 ? 'Mini' : T('Level', 'Niveau'), value: LV[level][1] }, { key: 'time', label: limit ? T('Left', 'Nog') : T('Time', 'Tijd'), value: limit ? ctx.fmtTime(limit) : '0:00' }, { key: 'mis', label: maxmis === 0 ? T('Flawless', 'Foutloos') : T('Mistakes', 'Fouten'), value: st.mistakes }]);
      let ready = false;
      const timer = ctx.timer((s) => {
        if (!limit) { bar.set('time', ctx.fmtTime(s)); return; }
        bar.set('time', ctx.fmtTime(Math.max(0, limit - s)));
        bar.querySelectorAll('.stat')[1].classList.toggle('warn', limit - s <= 30);
        if (s >= limit && !st.done && ready) lose(T('Time’s up', 'Tijd is op'), T('You had ' + ctx.fmtTime(limit) + '.', 'Je had ' + ctx.fmtTime(limit) + '.'));
      });
      timer.reset(st.time);
      const persist = () => { st.time = timer.get(); ctx.save(st); };

      const seg = fixed ? null : ctx.optionSeg('level', Object.entries(LV).map(([k, x]) => [k, x[1]]), 'easy');
      const vseg = fixed || ctx.locked || ctx.zen ? null : ctx.choice(VARS, v, (nv) => { ctx.setSetting('var', nv); ctx.restart(); }, 'var');
      const board = h('div', { class: 'sd board' + (N === 6 ? ' n6' : ''), style: { '--n': N } });
      const baseCls = range(NN).map((i) => {
        const r = (i / N) | 0, c = i % N, out = [];
        if (c === N - 1) out.push('lc'); else if ((c + 1) % G.BC === 0) out.push('br');
        if (r === N - 1) out.push('lr'); else if ((r + 1) % G.BR === 0) out.push('bb');
        return out.join(' ');
      });
      const cells = range(NN).map((i) => { const d = h('div', { onclick: () => { sel = i; render(); if (!st.puzzle[i]) ctx.tutorialStep('select'); } }); board.appendChild(d); return d; });

      const pad = h('div', { class: 'pad sd-pad', style: { gridTemplateColumns: `repeat(${N}, 1fr)` } });
      const padBtns = range(N).map((k) => { const b = h('button', { onclick: () => input(k + 1) }, String(k + 1), h('small')); pad.appendChild(b); return b; });
      const notesBtn = ctx.btn(T('Notes', 'Notities'), () => { notesMode = !notesMode; notesBtn.classList.toggle('on', notesMode); }, '', 'pencil');
      notesBtn.classList.add('sd-notes');
      const tools = h('div', { class: 'g-row' }, ctx.btn(T('Erase', 'Wis'), () => input(0), '', 'erase'), notesBtn);
      ctx.onUndo(doUndo);
      // explained hints (js/shell/assist.js): where to look, then why, then fill it in; a mistake on the board comes first
      const coach = App.hintCoach(ctx, {
        cell: (i) => cells[i],
        key: () => st.grid.join(''),
        find: () => (st.done ? null : sdHint()),
        counted: () => { st.hints++; persist(); },
        reveal: () => { const i = st.grid.findIndex((x, k) => x !== st.solution[k]); return i < 0 || st.done ? null : { goal: [i], apply: () => place(i) }; },
      });
      ctx.onHint(hint);

      function render() {
        const sv = st.grid[sel], sr = (sel / N) | 0, sc = sel % N, sb = box(sel);
        const counts = Array(N + 1).fill(0);
        st.grid.forEach((x, i) => { if (x && x === st.solution[i]) counts[x]++; });
        cells.forEach((d, i) => {
          const x = st.grid[i], r = (i / N) | 0, c = i % N;
          d.className = baseCls[i];
          if (st.puzzle[i]) d.classList.add('given');
          if (r === sr || c === sc || box(i) === sb) d.classList.add('peer');
          if (sv && x === sv) d.classList.add('same');
          if (i === sel) d.classList.add('sel');
          if (x && !st.puzzle[i] && x !== st.solution[i] && ctx.tune('marks')) d.classList.add('err');
          if (x) d.textContent = x;
          else if (st.notes[i]) {
            d.replaceChildren(h('div', { class: 'notes' }, range(N).map((k) => h('span', { class: sv === k + 1 ? 'hl' : '' }, st.notes[i] & (1 << (k + 1)) ? k + 1 : ''))));
          } else d.textContent = '';
        });
        padBtns.forEach((b, k) => { b.classList.toggle('done', counts[k + 1] >= N); b.lastChild.textContent = N - counts[k + 1] || ''; });
        bar.set('mis', maxmis === 0 ? (st.mistakes ? '✗' : '✓') : maxmis > 0 ? st.mistakes + '/' + maxmis : st.mistakes);
        ctx.canUndo(undo.length > 0 && !st.done);
        coach.check();
      }

      function input(x) {
        if (st.done || sel < 0 || st.puzzle[sel]) return;
        timer.start();
        undo.push({ i: sel, v: st.grid[sel], n: st.notes[sel] });
        if (x === 0) { st.grid[sel] = 0; st.notes[sel] = 0; }
        else if (notesMode && !st.grid[sel]) { st.notes[sel] ^= 1 << x; ctx.sfx.tap(); }
        else {
          if (st.grid[sel] === x) { st.grid[sel] = 0; }
          else {
            st.grid[sel] = x; st.notes[sel] = 0;
            ctx.tutorialStep('place');
            if (x !== st.solution[sel]) { st.mistakes++; ctx.sfx.bad(); ctx.vibrate(25); }
            else {
              ctx.sfx.tap();
              // clear notes from peers
              const r = (sel / N) | 0, c = sel % N, b = box(sel);
              for (let i = 0; i < NN; i++) if ((i / N | 0) === r || i % N === c || box(i) === b) st.notes[i] &= ~(1 << x);
              flashUnits(sel);
            }
          }
        }
        render(); persist();
        if (maxmis >= 0 && st.mistakes > maxmis) { lose(maxmis ? T('Too many mistakes', 'Te veel fouten') : T('A mistake', 'Een fout'), maxmis ? T('You could make ' + maxmis + (maxmis === 1 ? ' mistake.' : ' mistakes.'), 'Je mocht ' + maxmis + (maxmis === 1 ? ' fout' : ' fouten') + ' maken.') : T('In this variant you can’t make a single mistake.', 'In deze variant mag je geen enkele fout maken.')); return; }
        checkWin();
      }
      function flashUnits(i) {
        const r = (i / N) | 0, c = i % N, b = box(i);
        const groups = [range(N).map((k) => r * N + k), range(N).map((k) => k * N + c), range(NN).filter((k) => box(k) === b)];
        groups.forEach((g) => { if (g.every((k) => st.grid[k] === st.solution[k])) g.forEach((k, j) => setTimeout(() => { cells[k].classList.remove('flash'); void cells[k].offsetWidth; cells[k].classList.add('flash'); }, j * 25)); });
      }
      function doUndo() { const u = undo.pop(); if (!u || st.done) return; st.grid[u.i] = u.v; st.notes[u.i] = u.n; sel = u.i; render(); persist(); }
      function hint() { return st.done ? false : coach.hint(); }
      /** Puts the right digit in square i (a hint's last step). */
      function place(i) {
        if (st.done) return;
        sel = i;
        if (st.grid[i] === st.solution[i]) { render(); return; }
        const keep = notesMode; notesMode = false; input(st.solution[i]); notesMode = keep;
      }
      /** The next hint: a wrong digit on the board first, then the easiest logical step. */
      function sdHint() {
        const bad = st.grid.findIndex((x, k) => x && x !== st.solution[k]);
        if (bad >= 0) {
          const x = st.grid[bad], d = st.solution[bad], r = (bad / N) | 0;
          return { name: T('A mistake', 'Een fout'), zone: range(N).map((c) => r * N + c), why: [], goal: [bad], apply: () => place(bad),
            nudge: T(`Something in row ${r + 1} isn’t right yet.`, `Er klopt iets nog niet in rij ${r + 1}.`),
            text: T(`The ${x} in this square isn’t right, so it has to go: the ${d} belongs here. Hints only reason from correct digits, so this comes first.`, `De ${x} in dit vakje klopt niet en moet weg: hier hoort de ${d}. Hints redeneren alleen vanuit goede cijfers, dus dit gaat voor.`) };
        }
        const s = sdSteps(st.grid, N);
        if (!s) return null;
        s.apply = () => place(s.i);
        return s;
      }
      const data = (t) => ({ n: N, level, mistakes: st.mistakes, var: v, limit, maxmis, time: t });
      function lose(title, text) {
        if (st.done) return;
        st.done = true; timer.stop();
        ctx.clearSave();
        ctx.finish({ win: false, score: limit || timer.get(), hints: st.hints, data: data(timer.get()), title, text, stats: [[T('Time', 'Tijd'), ctx.fmtTime(timer.get())], [T('Mistakes', 'Fouten'), st.mistakes]] });
      }
      function checkWin() {
        if (!st.grid.every((x, i) => x === st.solution[i])) return;
        st.done = true; timer.stop();
        const t = timer.get();
        const nb = !fixed && v === 'std' && st.hints === 0 && ctx.setBest(level, t, 'min');
        ctx.setStat('solved', ctx.stat('solved', 0) + 1);
        ctx.clearSave();
        ctx.finish({ win: true, score: t, hints: st.hints, data: data(t), title: N === 6 ? T('Mini sudoku solved', 'Mini-sudoku opgelost') : T('Sudoku solved', 'Sudoku opgelost'), text: fixed ? '' : T('Nicely done on ' + LV[level][1].toLowerCase() + ' level.', 'Netjes gedaan op niveau ' + LV[level][1].toLowerCase() + '.'), stats: [[T('Time', 'Tijd'), ctx.fmtTime(t), nb], [T('Mistakes', 'Fouten'), st.mistakes], ['Hints', st.hints]] });
      }

      ctx.keys((e) => {
        if (new RegExp('^[1-' + N + ']$').test(e.key)) input(+e.key);
        else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') input(0);
        else if (e.key === 'n' || e.key === 'N') notesBtn.click();
        else if (e.key.startsWith('Arrow')) {
          e.preventDefault();
          const d = { ArrowUp: -N, ArrowDown: N, ArrowLeft: -1, ArrowRight: 1 }[e.key];
          sel = (sel + d + NN) % NN; render();
        }
      });

      // controller: LT/RT choose a digit on the pad below, A writes it, X erases, Y switches notes
      let pen = 0;
      const showPen = () => padBtns.forEach((b, k) => b.classList.toggle('pen', k === pen));
      ctx.input.on((a) => {
        if (a.action === 'prev' || a.action === 'next') { pen = (pen + (a.action === 'next' ? 1 : N - 1)) % N; showPen(); return; }
        if (a.action === 'confirm' && a.pad) { showPen(); input(pen + 1); return; }
        if (a.action === 'secondary' && a.pad) { input(0); return; }
        if (a.action === 'tertiary') { notesBtn.click(); return; }
        return false;
      });

      root.append(bar, seg || vseg ? h('div', { class: 'g-row' }, seg, vseg) : '', board, coach.el, tools, pad);
      render();
      ready = true;
      if (st.grid.some((x, i) => x && !st.puzzle[i]) || limit) timer.start();
      persist();
    },
  });
  // for the tests (tests/hint-steps.spec.mjs)
  if (App.byId && App.byId.sudoku) App.byId.sudoku._steps = { next: sdSteps, generate: (target, seed, N) => generate(target, App.makeRng(seed), N) };
})();
