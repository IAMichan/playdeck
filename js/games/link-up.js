/* Link Up: a path puzzle on a square grid. Every pair of numbered dots must be joined by
   a line through neighbouring cells; lines can't cross and together they fill the whole board.
   Puzzles are generated from ctx.rng: a random path through every cell (backbite moves on a
   serpentine) is cut into pieces of at least three cells, and only the ends of each piece are shown.
   Any full, valid solution counts, not just the generated one. */
(function (App) {
  'use strict';
  const T = App.T;
  /* Pair colours: the illustrated palette, plus a sky blue and a lilac grey for the biggest boards.
     Each dot also carries its number, so colours never have to be told apart on their own. */
  const COLORS = ['#D6453D', '#3A78C9', '#F2C641', '#4E9F5E', '#7B5CC8', '#EE8E33', '#E0679A', '#2E9C9A', '#22324F', '#A8743F', '#86BDE8', '#A49CB4'];
  const NOTES = [523, 587, 659, 784, 880, 988, 1047, 1175, 1319, 1568, 1760, 1976];
  const SIZES = [[5, '5×5'], [6, '6×6'], [7, '7×7'], [8, '8×8']];
  /* Sandbox values (docs/game-contract.md), all read when a puzzle is generated. Any cut of the random path is a valid
     puzzle, so every combination is solvable; the pairs are capped to the colours and to what the minimum length allows.
     Made boards and the editor keep the standard generator. */
  const TUNE = [
    { key: 'pairs', name: T('Pairs', 'Paren'), desc: T('Pairs added to (or taken from) the usual number for the board size.', 'Paren erbij (of eraf) ten opzichte van het gewone aantal voor de bordgrootte.'), min: -3, max: 4, step: 1, def: 0, restart: true, fmt: (v) => (v > 0 ? '+' : '') + v },
    { key: 'len', name: T('Shortest line', 'Kortste lijn'), desc: T('Every line runs through at least this many cells.', 'Elke lijn loopt door minstens zoveel vakjes.'), min: 2, max: 6, step: 1, def: 3, restart: true },
    { key: 'wind', name: T('Winding', 'Kronkels'), desc: T('Low: the lines run back and forth in neat rows. High: they twist all over the board.', 'Laag: de lijnen lopen netjes heen en weer in rijen. Hoog: ze kronkelen over het hele bord.'), min: 0, max: 60, step: 5, def: 30, restart: true },
  ];
  const css = `
  .lu-board { position: relative; width: min(100%, 460px); aspect-ratio: 1; box-sizing: border-box; padding: clamp(6px, 2vw, 10px); border: 2px solid var(--ill-ink); border-radius: 16px;
    background: var(--p-paper); box-shadow: inset 0 -4px 0 color-mix(in srgb, var(--ill-ink) 10%, transparent), 0 4px 0 var(--lu-sh, var(--ill-shadow));
    touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; outline: none; cursor: pointer; }
  [data-theme="dark"] .lu-board { --lu-sh: rgba(0, 0, 0, .55); background: color-mix(in srgb, var(--p-paper) 88%, var(--p-navy)); }
  .lu-board:focus-visible { box-shadow: 0 0 0 3px var(--accent), 0 4px 0 var(--lu-sh, var(--ill-shadow)); }
  .lu-board svg { display: block; width: 100%; height: 100%; overflow: visible; }
  .lu-cell { fill: color-mix(in srgb, var(--ill-ink) 4%, transparent); }
  .lu-gl { stroke: color-mix(in srgb, var(--ill-ink) 13%, transparent); stroke-width: .03; }
  .lu-fill { fill-opacity: .2; transition: fill-opacity .2s; }
  .lu-out { fill: none; stroke: var(--ill-ink); stroke-width: .44; stroke-linecap: round; stroke-linejoin: round; }
  .lu-line { fill: none; stroke-width: .3; stroke-linecap: round; stroke-linejoin: round; }
  .lu-halo { fill-opacity: .22; pointer-events: none; }
  .lu-dot { transform-box: fill-box; transform-origin: center; }
  .lu-dot .lu-dsh { fill: var(--ill-ink); }
  .lu-dot .lu-dc { stroke: var(--ill-ink); stroke-width: .07; }
  .lu-dot .lu-gli { fill: none; stroke: rgba(255, 255, 255, .55); stroke-width: .06; stroke-linecap: round; }
  .lu-dot text { font-size: .36px; font-weight: 900; fill: #fff; stroke: var(--ill-ink); stroke-width: .09px; paint-order: stroke; text-anchor: middle; dominant-baseline: central; pointer-events: none; }
  .lu-dot.on { animation: lu-pop .38s var(--ease); }
  .lu-ring { fill: none; stroke-width: .08; transform-box: fill-box; transform-origin: center; animation: lu-ring .5s ease-out forwards; pointer-events: none; }
  .lu-cur { fill: none; stroke: var(--ill-ink); stroke-width: .07; stroke-dasharray: .16 .1; opacity: 0; pointer-events: none; }
  .lu-board.kb .lu-cur { opacity: .85; }
  .lu-board.won .lu-dot { animation: lu-wave .6s var(--ease) both; animation-delay: var(--d); }
  .lu-board.won .lu-fill { fill-opacity: .34; }
  .lu-keys { font-size: 12px; color: var(--muted); text-align: center; max-width: 460px; }
  @media (pointer: coarse) { .lu-keys { display: none; } }
  @keyframes lu-pop { 0% { transform: scale(1); } 45% { transform: scale(1.32); } 100% { transform: scale(1); } }
  @keyframes lu-ring { from { transform: scale(.7); opacity: .9; } to { transform: scale(1.9); opacity: 0; } }
  @keyframes lu-wave { 0%, 100% { transform: translateY(0) scale(1); } 40% { transform: translateY(-.14px) scale(1.25); } }
  @media (prefers-reduced-motion: reduce) { .lu-dot.on, .lu-board.won .lu-dot, .lu-ring { animation: none !important; } }
  `;

  /* ---------- generator ---------- */
  /** Random full partition of an n×n grid into k paths of at least 3 cells, from rng. */
  function generate(n, k, rng, minLen = 3, wind = 30) {
    const N = n * n;
    const nb = (i) => { const r = (i / n) | 0, c = i % n, o = []; if (r > 0) o.push(i - n); if (r < n - 1) o.push(i + n); if (c > 0) o.push(i - 1); if (c < n - 1) o.push(i + 1); return o; };
    const path = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) path.push(r * n + (r % 2 ? n - 1 - c : c));
    const pos = new Int32Array(N);
    path.forEach((x, i) => (pos[x] = i));
    const rev = (a, b) => { for (; a < b; a++, b--) { const t = path[a]; path[a] = path[b]; path[b] = t; pos[path[a]] = a; pos[path[b]] = b; } };
    const backbite = (times) => {
      for (let t = 0; t < times; t++) {
        if (rng.next() < 0.5) {
          const opts = nb(path[0]), j = pos[opts[rng.int(opts.length)]];
          if (j > 1) rev(0, j - 1);
        } else {
          const opts = nb(path[N - 1]), j = pos[opts[rng.int(opts.length)]];
          if (j < N - 2) rev(j + 1, N - 1);
        }
      }
    };
    const adj = (a, b) => Math.abs(((a / n) | 0) - ((b / n) | 0)) + Math.abs((a % n) - (b % n)) === 1;
    backbite(N * wind);
    let best = null, bestBad = Infinity;
    for (let tries = 0; tries < 60 && bestBad > 0; tries++) {
      if (tries) backbite(N * 4);
      // lengths: 3 each, the rest spread with random weights so some lines are long and winding
      const len = Array(k).fill(minLen), w = len.map(() => 0.25 + rng.next());
      const tw = w.reduce((a, b) => a + b, 0);
      for (let e = N - minLen * k; e > 0; e--) { let x = rng.next() * tw, i = 0; while (x > w[i] && i < k - 1) x -= w[i++]; len[i]++; }
      const segs = [];
      let at = 0;
      len.forEach((l) => { segs.push(path.slice(at, at + l)); at += l; });
      // a pair whose dots touch while its line is longer invites a shortcut: avoid those
      const bad = segs.filter((s) => s.length > minLen && adj(s[0], s[s.length - 1])).length;
      if (bad < bestBad) { bestBad = bad; best = segs; }
    }
    return rng.shuffle(best).map((s) => [s[0], s[s.length - 1]]);
  }

  /* ---------- Make: a board of your own (js/core/creator.js) ----------
     data: { v: 1, n: 5..8, pairs: [[cell, cell], ...] } (while editing the second cell of a pair can be -1)
     The check: the rules, and the solver below finds exactly one way to fill the board. */
  /** Count the ways to fill the board (up to 2): every pair joined, every cell used. Lines grow from the most constrained
      end; dead cells, cut-off pairs and regions nobody can reach end a branch early. Gives up (-1) after `budget` steps. */
  function solveLinks(n, pairs, budget) {
    budget = budget || 200000;
    const N = n * n, K = pairs.length;
    const nb = [];
    for (let i = 0; i < N; i++) { const r = (i / n) | 0, c = i % n, o = []; if (r > 0) o.push(i - n); if (r < n - 1) o.push(i + n); if (c > 0) o.push(i - 1); if (c < n - 1) o.push(i + 1); nb.push(o); }
    const own = new Int8Array(N).fill(-1);
    pairs.forEach(([a, b], c) => { own[a] = c; own[b] = c; });
    const head = pairs.map((p) => p[0]), tgt = pairs.map((p) => p[1]), done = new Uint8Array(K);
    const paths = pairs.map((p) => [p[0]]);
    const isEnd = new Int8Array(N).fill(-1); // live line ends (heads and targets of unfinished pairs) → colour
    const region = new Int16Array(N);
    let count = 0, nodes = 0, aborted = false, empty = N - 2 * K;
    const sols = [];
    const stack = new Int16Array(N);
    function feasible() {
      isEnd.fill(-1);
      for (let c = 0; c < K; c++) if (!done[c]) { isEnd[head[c]] = c; isEnd[tgt[c]] = c; }
      // every empty cell needs two ways in; every target needs one
      for (let i = 0; i < N; i++) {
        if (own[i] === -1) {
          let deg = 0;
          for (const j of nb[i]) if (own[j] === -1 || isEnd[j] >= 0) deg++;
          if (deg < 2) return false;
        }
      }
      for (let c = 0; c < K; c++) {
        if (done[c]) continue;
        let ok = false;
        for (const j of nb[tgt[c]]) if (own[j] === -1 || j === head[c]) { ok = true; break; }
        if (!ok) return false;
      }
      // regions of empty cells: each unfinished pair must reach its twin, each region must be filled by some pair
      region.fill(-1);
      let R = 0;
      for (let i = 0; i < N; i++) {
        if (own[i] !== -1 || region[i] >= 0) continue;
        let sp = 0; stack[sp++] = i; region[i] = R;
        while (sp) { const k = stack[--sp]; for (const j of nb[k]) if (own[j] === -1 && region[j] < 0) { region[j] = R; stack[sp++] = j; } }
        R++;
      }
      if (!R) return true;
      const served = new Uint8Array(R), mark = new Int32Array(R).fill(-1);
      for (let c = 0; c < K; c++) {
        if (done[c]) continue;
        for (const j of nb[head[c]]) if (own[j] === -1) mark[region[j]] = c;
        let reach = false;
        for (const j of nb[tgt[c]]) {
          if (j === head[c]) reach = true;
          else if (own[j] === -1 && mark[region[j]] === c) { reach = true; served[region[j]] = 1; }
        }
        if (!reach) return false;
      }
      for (let r = 0; r < R; r++) if (!served[r]) return false;
      return true;
    }
    function search() {
      if (count >= 2 || aborted) return;
      if (++nodes > budget) { aborted = true; return; }
      let best = -1, bestN = 99;
      for (let c = 0; c < K; c++) {
        if (done[c]) continue;
        let m = 0;
        for (const j of nb[head[c]]) if (own[j] === -1 || j === tgt[c]) m++;
        if (m < bestN) { bestN = m; best = c; if (m <= 1) break; }
      }
      if (best < 0) { if (!empty) { count++; sols.push(paths.map((p) => p.slice())); } return; }
      if (!bestN) return;
      const c = best, h0 = head[c];
      for (const j of nb[h0]) {
        if (j === tgt[c]) {
          done[c] = 1; paths[c].push(j);
          if (feasible()) search();
          paths[c].pop(); done[c] = 0;
        } else if (own[j] === -1) {
          own[j] = c; head[c] = j; empty--; paths[c].push(j);
          if (feasible()) search();
          paths[c].pop(); empty++; head[c] = h0; own[j] = -1;
        }
        if (count >= 2 || aborted) return;
      }
    }
    if (feasible()) search();
    return { count: aborted && count < 2 ? -1 : count, sols, nodes };
  }
  const solveMemo = new Map();
  function solveLinksMemo(n, pairs) {
    const key = n + ':' + JSON.stringify(pairs);
    if (!solveMemo.has(key)) { if (solveMemo.size > 40) solveMemo.clear(); solveMemo.set(key, solveLinks(n, pairs)); }
    return solveMemo.get(key);
  }
  function validateLinks(d) {
    if (!d || typeof d !== 'object' || !Number.isInteger(d.n) || d.n < 5 || d.n > 8) return [T('The board must be 5×5 to 8×8.', 'Het bord moet 5×5 tot 8×8 zijn.')];
    const N = d.n * d.n, cell = (x) => Number.isInteger(x) && x >= 0 && x < N;
    if (!Array.isArray(d.pairs) || d.pairs.length > COLORS.length || !d.pairs.every((p) => Array.isArray(p) && p.length === 2 && cell(p[0]) && (cell(p[1]) || p[1] === -1)))
      return [T('This board is damaged.', 'Dit bord is beschadigd.')];
    const dots = d.pairs.flat().filter((x) => x >= 0);
    if (new Set(dots).size !== dots.length) return [T('This board is damaged.', 'Dit bord is beschadigd.')];
    const e = [];
    const open = d.pairs.map((p, c) => (p[1] < 0 ? c + 1 : 0)).filter(Boolean);
    if (open.length) e.push(T(`Pair ${open.join(', ')} needs a second dot.`, `Paar ${open.join(', ')} heeft nog een tweede stip nodig.`));
    if (d.pairs.length < 2) e.push(T('Place at least 2 pairs of dots.', 'Zet minstens 2 paren stippen neer.'));
    return e;
  }
  function solveData(d) {
    const r = solveLinksMemo(d.n, d.pairs);
    const out = { count: r.count, solution: r.sols[0] || null };
    if (r.count === 2) {
      const own = (s) => { const o = new Array(d.n * d.n).fill(-1); s.forEach((p, c) => p.forEach((x) => { o[x] = c; })); return o; };
      const a = own(r.sols[0]), b = own(r.sols[1]);
      out.at = a.map((x, i) => (x !== b[i] ? i : -1)).filter((i) => i >= 0);
      if (!out.at.length) out.at = r.sols[0].flatMap((p, c) => (p.join() !== r.sols[1][c].join() ? p : []));
      out.msg = T('There is more than one way to fill the board: the marked squares can go either way. Add a pair or move a dot.', 'Het bord kan op meer dan één manier gevuld worden: de gemarkeerde vakjes kunnen alle kanten op. Voeg een paar toe of verplaats een stip.');
    }
    return out;
  }
  const MK_SIZES = SIZES.map(([n, label]) => [n, label]);
  /** A random board with exactly one solution, from the game's own generator (null if none turned up). */
  function uniqueBoard(n, rng) {
    const hi = { 5: 6, 6: 9, 7: 12, 8: 12 }[n];
    for (let t = 0; t < 400; t++) {
      const pairs = generate(n, hi - rng.int(2), rng);
      if (solveLinks(n, pairs, 40000).count === 1) return pairs;
    }
    return null;
  }
  function blankLinks(n) {
    n = n >= 5 && n <= 8 ? +n : 6;
    return { v: 1, n, pairs: [] };
  }
  function linksEditor(root, ed) {
    const { h } = ed;
    const d = ed.data, n = d.n, N = n * n;
    let sel = d.pairs.length && d.pairs[d.pairs.length - 1][1] < 0 ? d.pairs.length - 1 : d.pairs.length, drag = null, cur = -1;
    let sol = null, at = [], showSol = false;
    const sizeCh = ed.choice(MK_SIZES, n, (v) => {
      const map = (x) => { if (x < 0) return -1; const r = (x / n) | 0, c = x % n; return r < v && c < v ? r * v + c : -1; };
      const pairs = d.pairs.map(([a, b]) => [map(a), map(b)]).map(([a, b]) => (a < 0 ? [b, -1] : [a, b])).filter(([a]) => a >= 0);
      ed.reset({ v: 1, n: v, pairs });
    }, 'size');
    const board = h('div', { class: 'lu-board lu-mk-board', tabindex: '0', 'aria-label': T('Board editor', 'Bord-editor') });
    const chips = h('div', { class: 'lu-mk-chips' });
    const status = h('p', { class: 'lu-mk-status', 'aria-live': 'polite' });
    const dotAt = () => { const m = new Map(); d.pairs.forEach(([a, b], c) => { m.set(a, [c, 0]); if (b >= 0) m.set(b, [c, 1]); }); return m; };
    const changed = () => { sol = null; at = []; ed.change(); render(); };
    function place(cell) {
      if (sel < d.pairs.length && d.pairs[sel][1] < 0) { d.pairs[sel][1] = cell; ed.sfx.tap(); changed(); return; }
      if (d.pairs.length >= COLORS.length) { ed.toast(T('All 12 colours are in use', 'Alle 12 kleuren zijn in gebruik')); return; }
      d.pairs.push([cell, -1]); sel = d.pairs.length - 1; ed.sfx.tap(); changed();
    }
    function remove(c, e) {
      const p = d.pairs[c];
      if (e === 0) { p[0] = p[1]; p[1] = -1; } else p[1] = -1;
      if (p[0] < 0) { d.pairs.splice(c, 1); sel = d.pairs.length; }
      changed();
    }
    const cellAt = (e) => {
      const r = board.getBoundingClientRect(), pad = parseFloat(getComputedStyle(board).paddingLeft) || 0, b = parseFloat(getComputedStyle(board).borderLeftWidth) || 0;
      const x = ((e.clientX - r.left - pad - b) / (r.width - 2 * (pad + b))) * n, y = ((e.clientY - r.top - pad - b) / (r.height - 2 * (pad + b))) * n;
      return x < 0 || y < 0 || x >= n || y >= n ? -1 : ((y | 0) * n) + (x | 0);
    };
    ed.on(board, 'pointerdown', (e) => {
      if (e.button > 0) return;
      const cell = cellAt(e);
      if (cell < 0) return;
      e.preventDefault();
      board.classList.remove('kb');
      const hit = dotAt().get(cell);
      if (!hit) { place(cell); return; }
      drag = { c: hit[0], e: hit[1], cell, moved: false, wasSel: sel === hit[0], id: e.pointerId };
      sel = hit[0];
      try { board.setPointerCapture(e.pointerId); } catch (_e) { /* synthetic event */ }
      render();
    });
    ed.on(board, 'pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const cell = cellAt(e);
      if (cell < 0 || cell === drag.cell || dotAt().has(cell)) return;
      d.pairs[drag.c][drag.e] = cell; drag.cell = cell; drag.moved = true;
      changed();
    });
    const up = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const g = drag; drag = null;
      if (!g.moved && g.wasSel) remove(g.c, g.e);
    };
    ed.on(board, 'pointerup', up);
    ed.on(board, 'pointercancel', () => { drag = null; });
    ed.keys((e) => {
      if (document.activeElement !== board) return;
      const dir = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (dir != null) {
        e.preventDefault(); board.classList.add('kb');
        if (cur < 0) cur = 0;
        else { const nx = cur + dir; if (nx >= 0 && nx < N && (Math.abs(dir) === n || ((nx / n) | 0) === ((cur / n) | 0))) cur = nx; }
        render();
      } else if ((e.key === 'Enter' || e.key === ' ') && cur >= 0) {
        e.preventDefault();
        const hit = dotAt().get(cur);
        if (!hit) place(cur);
        else if (sel === hit[0]) remove(hit[0], hit[1]);
        else { sel = hit[0]; render(); }
      }
    });
    const solBtn = ed.toggle(T('Show solution', 'Toon oplossing'), showSol, (x) => { showSol = x; render(); });
    solBtn.classList.add('lu-mk-soltg');
    function render() {
      const ctr = (i) => [(i % n) + 0.5, ((i / n) | 0) + 0.5];
      let s = '';
      for (let i = 0; i < N; i++) s += `<rect class="lu-cell" x="${(i % n) + 0.04}" y="${((i / n) | 0) + 0.04}" width=".92" height=".92" rx=".14"/>`;
      for (let j = 1; j < n; j++) s += `<path class="lu-gl" d="M${j} .1V${n - 0.1}M.1 ${j}H${n - 0.1}"/>`;
      at.forEach((i) => { s += `<rect class="lu-mk-at" x="${(i % n) + 0.04}" y="${((i / n) | 0) + 0.04}" width=".92" height=".92" rx=".14"/>`; });
      if (showSol && sol) sol.forEach((p, c) => { if (p.length > 1 && COLORS[c]) s += `<polyline class="lu-line lu-mk-sol" points="${p.map((x) => ctr(x).join(',')).join(' ')}" stroke="${COLORS[c]}"/>`; });
      d.pairs.forEach((p, c) => p.forEach((x) => {
        if (x < 0) return;
        const [cx, cy] = ctr(x);
        s += `<g class="lu-dot${c === sel ? ' lu-mk-sel' : ''}"><circle class="lu-dsh" cx="${cx}" cy="${cy + 0.05}" r=".33"/><circle class="lu-dc" cx="${cx}" cy="${cy}" r=".33" fill="${COLORS[c]}"/><text x="${cx}" y="${cy + 0.01}">${c + 1}</text></g>`;
        if (c === sel) s += `<circle class="lu-mk-ring" cx="${cx}" cy="${cy}" r=".44"/>`;
      }));
      if (cur >= 0) { const [cx, cy] = ctr(cur); s += `<rect class="lu-cur" x="${cx - 0.45}" y="${cy - 0.45}" width=".9" height=".9" rx=".16"/>`; }
      board.innerHTML = `<svg viewBox="0 0 ${n} ${n}" role="img">${s}</svg>`;
      chips.replaceChildren(...d.pairs.map((p, c) => h('button', { type: 'button', class: 'lu-mk-chip' + (c === sel ? ' on' : ''), 'aria-pressed': String(c === sel), 'aria-label': T('Pair ', 'Paar ') + (c + 1), onclick: () => { sel = c; render(); } },
        h('i', { style: { background: COLORS[c] } }, String(c + 1)), h('span', null, p[1] < 0 ? '1/2' : '2/2'))),
      d.pairs.length < COLORS.length ? h('button', { type: 'button', class: 'lu-mk-chip new' + (sel >= d.pairs.length ? ' on' : ''), 'aria-pressed': String(sel >= d.pairs.length), onclick: () => { sel = d.pairs.length; render(); } }, App.icon('plus'), h('span', null, T('New pair', 'Nieuw paar'))) : '');
      solBtn.classList.toggle('off', !sol);
      const k = d.pairs.length, open = d.pairs.some((p) => p[1] < 0);
      status.textContent = T(`${k} ${k === 1 ? 'pair' : 'pairs'}`, `${k} ${k === 1 ? 'paar' : 'paren'}`) + (open ? T(' · one dot still to place', ' · nog één stip te zetten') : '');
    }
    ed.onCheck((res) => {
      sol = res.solve && res.solve.count >= 1 ? res.solve.solution : null;
      at = res.solve && res.solve.count === 2 && res.solve.at ? res.solve.at : [];
      render();
    });
    const gen = () => {
      const pairs = uniqueBoard(n, App.makeRng(App.randomSeed()));
      if (!pairs) { ed.toast(T('No board turned up this time. Try again.', 'Er kwam deze keer geen bord uit. Probeer het nog eens.')); return; }
      d.pairs = pairs; ed.data.pairs = pairs; sel = pairs.length; changed();
    };
    root.append(h('div', { class: 'lu-mk' },
      h('div', { class: 'lu-mk-main' }, board),
      h('div', { class: 'lu-mk-side' },
        ed.panel(T('Pairs', 'Paren'),
          status,
          ed.hint(T('Tap two squares to place a pair of dots. Drag a dot to move it; tap a dot of the chosen pair to remove it. Every square must end up in a line.', 'Tik op twee vakjes om een paar stippen te zetten. Sleep een stip om hem te verplaatsen; tik op een stip van het gekozen paar om hem weg te halen. Elk vakje moet in een lijntje komen.')),
          chips,
          solBtn),
        ed.panel(T('Board', 'Bord'),
          sizeCh,
          ed.tools(
            ed.btn(T('Make one for me', 'Maak er een'), gen, '', 'restart'),
            ed.btn(T('Clear', 'Wissen'), () => { d.pairs = []; ed.data.pairs = d.pairs; sel = 0; changed(); }, 'ghost', 'erase'))))));
    render();
  }
  function fromLinks(d) { return validateLinks(d).length ? null : { n: d.n, pairs: d.pairs.map((p) => p.slice()) }; }
  function thumbLinks(d) {
    if (validateLinks(d).length && !(d && Number.isInteger(d.n) && d.n >= 5 && d.n <= 8 && Array.isArray(d.pairs))) return '';
    const s = 44 / d.n;
    let out = '<rect x="1" y="1" width="46" height="46" rx="7" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/>';
    for (let j = 1; j < d.n; j++) out += `<path d="M${(2 + j * s).toFixed(2)} 3V45M3 ${(2 + j * s).toFixed(2)}H45" stroke="rgba(35,31,42,.13)" stroke-width=".8"/>`;
    d.pairs.forEach((p, c) => (Array.isArray(p) ? p : []).forEach((x) => {
      if (!Number.isInteger(x) || x < 0) return;
      out += `<circle cx="${(2 + (x % d.n) * s + s / 2).toFixed(2)}" cy="${(2 + ((x / d.n) | 0) * s + s / 2).toFixed(2)}" r="${(s * 0.34).toFixed(2)}" fill="${COLORS[c % COLORS.length]}" stroke="#231F2A" stroke-width=".9"/>`;
    }));
    return out;
  }
  const CREATE = {
    check: 'unique',
    sizes: MK_SIZES,
    blank: (n) => blankLinks(n),
    editor: linksEditor,
    validate: validateLinks,
    solve: solveData,
    summary: (d) => T(`${d.n}×${d.n} · ${d.pairs.length} pairs`, `${d.n}×${d.n} · ${d.pairs.length} paren`),
    thumb: thumbLinks,
    css: `
    .lu-mk { display: flex; flex-direction: column; align-items: center; gap: 16px; width: 100%; }
    .lu-mk-main { display: flex; justify-content: center; width: 100%; max-width: 460px; }
    .lu-mk-side { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 460px; }
    .lu-mk-side .choice { align-self: flex-start; }
    .lu-mk-status { margin: 0; font: 850 15px var(--round); color: var(--ink); font-variant-numeric: tabular-nums; }
    .lu-mk-soltg { align-self: flex-start; }
    .lu-mk-soltg.off { opacity: .45; pointer-events: none; }
    @container mk-stage (min-width: 740px) {
      .lu-mk { display: grid; grid-template-columns: minmax(0, 460px) minmax(240px, 300px); justify-content: center; align-items: start; gap: 22px; }
    }
    .lu-mk-board .lu-mk-ring { fill: none; stroke: var(--ill-ink); stroke-width: .06; stroke-dasharray: .12 .08; }
    .lu-mk-board .lu-mk-at { fill: color-mix(in srgb, var(--p-orange) 45%, transparent); }
    .lu-mk-board .lu-mk-sol { opacity: .55; }
    .lu-mk-chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .lu-mk-chip { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px 0 4px; border-radius: 99px; border: 1px solid var(--line); background: var(--surface-2); color: var(--ink); cursor: pointer; font-size: 12.5px; font-weight: 650; }
    .lu-mk-chip.new { padding-left: 10px; }
    .lu-mk-chip.new svg { width: 16px; height: 16px; }
    .lu-mk-chip.on { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent); }
    .lu-mk-chip i { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; border: 2px solid var(--ill-ink); box-sizing: border-box; color: #fff; font-style: normal; font-weight: 900; font-size: 12px; text-shadow: 0 1px 0 var(--ill-ink); }
    `,
  };

  /* ---------- levels: four worlds, one per board size ---------- */
  const LEVELS = (() => {
    const out = [];
    [[5, [6, 6, 6, 5, 6, 5, 5, 5, 5, 5, 4, 5, 4, 4, 4]], [6, [8, 8, 7, 8, 7, 7, 7, 6, 7, 6, 6, 6, 6, 5, 5]],
      [7, [10, 9, 9, 9, 8, 9, 8, 8, 8, 7, 8, 7, 7, 7, 6]], [8, [12, 11, 11, 10, 11, 10, 10, 9, 10, 9, 9, 9, 8, 8, 8]]]
      .forEach(([size, ks]) => ks.forEach((pairs) => out.push({ size, pairs })));
    return out;
  })();

  /* Endless levels (after the fixed 60): 8×8 boards, with every third one 7×7, and fewer and longer lines: the pairs drop
     from the size of the board towards 5 on 8×8 and 4 on 7×7. */
  function endlessLevel(k) {
    const size = k % 3 === 2 ? 7 : 8;
    return { size, pairs: Math.round(App.levels.grow(k, size, size - 3, 40)) };
  }
  function linkLevel(L) {
    const p = L.pairs;
    return {
      options: { size: L.size, pairs: p },
      goal: T('Join ' + p + ' pairs on ' + L.size + '×' + L.size, 'Verbind ' + p + ' paren op ' + L.size + '×' + L.size),
      stars: (r) => (r.score <= p ? 3 : r.score <= p * 2 ? 2 : 1),
      starsText: T('Stars: 3★ = ' + p + ' moves · 2★ ≤ ' + p * 2 + ' moves', 'Sterren: 3★ = ' + p + ' zetten · 2★ ≤ ' + p * 2 + ' zetten'),
    };
  }

  App.register({
    id: 'link-up',
    name: T('Link Up', 'Lijntjes'),
    cat: 'puzzle',
    by: 'IAMichan',
    added: '2026-12-08',
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own puzzles in the editor and share them in the gallery.', 'Maak je eigen puzzels in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('A guided first round.', 'Een begeleid eerste potje.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the number of pairs, the shortest line and how much the lines twist.', 'Zandbak: speel met het aantal paren, de kortste lijn en hoeveel de lijnen kronkelen.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }],
    tutorial: {
      options: { size: 5 },
      seed: 2026,
      steps: [
        { target: '.lu-dot', text: T('Every coloured dot has a twin with the same number. Your job: link each pair with a line.', 'Elke gekleurde stip heeft een tweeling met hetzelfde nummer. Jouw taak: verbind elk paar met een lijn.') },
        { target: '.lu-board', waitFor: 'linked', text: T('Drag from a dot through the cells (up, down, left or right) to its twin. Try one pair now.', 'Sleep van een stip door de vakjes (omhoog, omlaag, links of rechts) naar zijn tweeling. Probeer nu één paar.') },
        { target: '.lu-board', text: T('Lines cannot cross. Drawing over another line cuts it, and dragging from the end of a line changes its route.', 'Lijnen mogen niet kruisen. Over een andere lijn tekenen knipt die door, en slepen vanaf het eind van een lijn verandert de route.') },
        { target: '.g-bar', text: T('You win when every pair is linked and every cell is filled. Perfect is one stroke per pair.', 'Je wint als elk paar verbonden is en elk vakje gevuld. Perfect is één streek per paar.') },
        { target: '.lu-clear', text: T('Made a mess? Clear removes every line. Now finish the puzzle!', 'Er een rommeltje van gemaakt? Wissen haalt alle lijnen weg. Maak de puzzel nu af!') },
      ],
    },
    tune: TUNE,
    desc: T('Join every pair of dots and fill the whole board with lines.', 'Verbind elk paar stippen en vul het hele bord met lijntjes.'),
    tags: 'numberlink lines paths pipes connect dots lijnen paden verbinden stippen flow free',
    badge: T('New', 'Nieuw'),
    daily: true,
    score: { unit: 'moves', better: 'min' },
    zen: { hide: ['m'] },
    icon: '<circle cx="6" cy="6" r="2.4"/><circle cx="18" cy="18" r="2.4"/><path d="M8.4 6H14a4 4 0 0 1 4 4v5.6"/><circle cx="6" cy="17" r="1.6"/><path d="M6 15.4V11"/>',
    art: (function () {
      const K = '#231F2A', O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
      const dbl = (d, col) => `<path d="${d}" fill="none" stroke="${K}" stroke-width="7.6" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="${d}" fill="none" stroke="${col}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
      const dot = (x, y, c) => `<circle cx="${x}" cy="${y + 1.4}" r="4.6" fill="${K}"/><circle cx="${x}" cy="${y}" r="4.6" fill="${c}" ${O}/>` +
        `<path d="M${x - 2.4} ${y - 1}a2.8 2.8 0 0 1 2-2" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="1.5" stroke-linecap="round"/>`;
      return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#3A78C9" ${O}/>` +
        `<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>` +
        `<ellipse cx="24" cy="42" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>` +
        `<rect x="7" y="6.5" width="34" height="34" rx="6" fill="#FBF6EA" ${O}/>` +
        `<path d="M18.3 8v31M29.7 8v31M8.5 17.8h31M8.5 29.2h31" stroke="rgba(35,31,42,.13)" stroke-width="1"/>` +
        dbl('M13 12.5V35h11.3', '#D6453D') + dbl('M24.3 23.8V12.5h11.3V35', '#F2C641') +
        dot(13, 12.5, '#D6453D') + dot(24.3, 35, '#D6453D') + dot(24.3, 23.8, '#F2C641') + dot(35.6, 35, '#F2C641');
    })(),
    bestLabel: (rec) => { const v = rec.get('stat:wins', 0); return v ? T(v + ' solved', v + ' opgelost') : null; },
    controls: [
      { keys: 'Arrows', pad: 'dpad', touch: T('Drag', 'Slepen'), do: T('Move, or draw the line', 'Bewegen, of de lijn trekken') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Touch a dot, then let go', 'Stip aanraken, dan loslaten'), do: T('Start or finish a line', 'Lijn beginnen of afmaken') },
      { keys: 'Esc', touch: T('Let go', 'Loslaten'), do: T('Stop drawing', 'Stoppen met tekenen') },
    ],
    help: T(`<p>Every coloured dot has a twin with the same number. Drag from a dot to draw a line through neighbouring cells (up, down, left or right) to its twin.</p>
      <ul><li>Lines can't cross. Draw over another line and you cut it; back off and it comes back.</li>
      <li>Drag back along your own line to undo part of it. Tap a dot to clear its line.</li>
      <li>The puzzle is solved when every pair is joined <b>and</b> every cell is filled.</li></ul>
      <p>A move is a stroke with a different colour than the last one, so one stroke per pair is perfect. On a keyboard, the arrow keys move the cursor; Enter or Space picks up a dot or line, then the arrows draw. Enter again lets go.</p>
      <p>In the <b>levels</b> the boards grow from 5×5 to 8×8. The fewer moves, the more stars.</p>`,
    `<p>Elke gekleurde stip heeft een tweeling met hetzelfde nummer. Sleep vanaf een stip om een lijntje door aangrenzende vakjes (boven, onder, links of rechts) naar zijn tweeling te trekken.</p>
      <ul><li>Lijntjes mogen elkaar niet kruisen. Teken je over een ander lijntje, dan knip je het door; ga je terug, dan komt het weer terug.</li>
      <li>Sleep terug over je eigen lijntje om een stuk ongedaan te maken. Tik op een stip om zijn lijntje te wissen.</li>
      <li>De puzzel is opgelost als elk paar verbonden is <b>en</b> elk vakje gevuld is.</li></ul>
      <p>Een zet is een streek met een andere kleur dan de vorige, dus één streek per paar is perfect. Op een toetsenbord verplaatsen de pijltjes de cursor; Enter of Spatie pakt een stip of lijntje op, daarna tekenen de pijltjes. Nog een keer Enter laat los.</p>
      <p>In de <b>levels</b> groeit het bord van 5×5 naar 8×8. Hoe minder zetten, hoe meer sterren.</p>`),
    css,
    levels: {
      count: LEVELS.length,
      get: (k) => linkLevel(LEVELS[k - 1]),
      endless: (k) => linkLevel(endlessLevel(k)),
      worlds: [[T('Doodles', 'Krabbels'), 1], [T('Threads', 'Draadjes'), 16], [T('Wiring', 'Bedrading'), 31], [T('Tangle', 'Kluwen'), 46]],
    },
    achievements: [
      { id: 'steady', name: T('Steady hand', 'Vaste hand'), desc: T('Solve a 6×6 or bigger board with one stroke per pair.', 'Los een bord van 6×6 of groter op met één streek per paar.'), icon: 'starFill', test: (e) => e.win && e.data && e.data.n >= 6 && e.data.perfect },
      { id: 'quick', name: T('Quick draw', 'Vlotte pen'), desc: T('Solve a 7×7 or bigger board within 45 seconds.', 'Los een bord van 7×7 of groter op binnen 45 seconden.'), icon: 'bolt', test: (e) => e.win && e.data && e.data.n >= 7 && e.data.time < 45 },
      { id: 'wide', name: T('Wide open', 'Wijde vlakte'), desc: T('Solve an 8×8 board.', 'Los een bord van 8×8 op.'), icon: 'trophy', test: (e) => e.win && e.data && e.data.n >= 8 },
      { id: 'rainbow', name: T('Rainbow', 'Regenboog'), desc: T('Solve a puzzle with 11 or more pairs.', 'Los een puzzel op met 11 of meer paren.'), icon: 'star', test: (e) => e.win && e.data && e.data.pairs >= 11 },
      { id: 'w50', name: T('Line master', 'Lijnenmeester'), desc: T('Solve 50 puzzles.', 'Los 50 puzzels op.'), icon: 'crown', test: () => App.records('link-up').get('stat:wins', 0) >= 50 },
    ],

    create: CREATE,
    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const made = ctx.custom ? fromLinks(ctx.custom) : null; // Make: a board someone made themselves
      if (ctx.custom && !made) { root.append(ctx.placeholder({ big: true, alert: true, art: 'x', text: T('This board is damaged.', 'Dit bord is beschadigd.') })); return; }
      const lockedOpt = (k) => ctx.locked && k in (ctx.session.options || {});
      let n = made ? made.n : +ctx.option('size', 6);
      if (!(n >= 5 && n <= 8)) n = 6;
      const N = n * n;

      // puzzle: resume a saved game of the same size, otherwise generate one from the seed
      const st = made ? null : ctx.load();
      // the generator values this puzzle was made with: a saved puzzle from other Sandbox values is not resumed
      const minLen = ctx.tune('len'), tk = [ctx.tune('pairs'), minLen, ctx.tune('wind')].join();
      const resume = !!st && st.v === 1 && (st.tk || '0,3,30') === tk && st.n === n && Array.isArray(st.pairs) && st.pairs.length >= 2 && Array.isArray(st.paths) && st.paths.length === st.pairs.length && (!lockedOpt('pairs') || st.pairs.length === ctx.option('pairs', 0));
      let pairs;
      if (made) pairs = made.pairs;
      else if (resume) pairs = st.pairs;
      else {
        const k = lockedOpt('pairs') ? ctx.option('pairs', 6) : { 5: 4 + ctx.rand(2), 6: 5 + ctx.rand(3), 7: 7 + ctx.rand(2), 8: 8 + ctx.rand(3) }[n];
        pairs = generate(n, Math.max(2, Math.min(COLORS.length, k + ctx.tune('pairs'), Math.floor(N / minLen))), ctx.rng, minLen, ctx.tune('wind'));
      }
      const K = pairs.length;
      const dotAt = new Int16Array(N).fill(-1);
      pairs.forEach(([a, b], c) => { dotAt[a] = c; dotAt[b] = c; });

      let paths = resume ? st.paths.map((p) => (Array.isArray(p) ? p.filter((x) => x >= 0 && x < N) : [])) : pairs.map(() => []);
      let moves = resume ? st.moves | 0 : 0, last = resume ? st.last : -1;
      let active = -1, base = null, before = '', done = false, t0 = 0;
      let cur = pairs[0][0], prevConn = new Set();

      const isConn = (c) => { const p = paths[c]; return p.length >= 2 && p[0] !== p[p.length - 1] && dotAt[p[0]] === c && dotAt[p[p.length - 1]] === c; };
      const owners = () => { const o = new Int16Array(N).fill(-1); paths.forEach((p, c) => { if (p.length >= 2) p.forEach((x) => (o[x] = c)); }); return o; };
      const adjacent = (a, b) => Math.abs(((a / n) | 0) - ((b / n) | 0)) + Math.abs((a % n) - (b % n)) === 1;

      /* ---------- view ---------- */
      const ctr = (i) => [(i % n) + 0.5, ((i / n) | 0) + 0.5];
      let grid = '';
      for (let i = 0; i < N; i++) grid += `<rect class="lu-cell" x="${(i % n) + 0.04}" y="${((i / n) | 0) + 0.04}" width=".92" height=".92" rx=".14"/>`;
      for (let j = 1; j < n; j++) grid += `<path class="lu-gl" d="M${j} .1V${n - 0.1}M.1 ${j}H${n - 0.1}"/>`;
      const dotsSvg = pairs.map(([a, b], c) => [a, b].map((x) => {
        const [cx, cy] = ctr(x);
        return `<g class="lu-dot" data-c="${c}" data-cell="${x}" style="--d:${(c * 0.06).toFixed(2)}s"><circle class="lu-dsh" cx="${cx}" cy="${cy + 0.05}" r=".33"/>` +
          `<circle class="lu-dc" cx="${cx}" cy="${cy}" r=".33" fill="${COLORS[c]}"/><path class="lu-gli" d="M${cx - 0.18} ${cy - 0.06}a.2 .2 0 0 1 .14-.15"/><text x="${cx}" y="${cy + 0.01}">${c + 1}</text></g>`;
      }).join('')).join('');
      const wrap = h('div', { html: `<svg viewBox="0 0 ${n} ${n}" data-n="${n}" role="img"><g>${grid}</g><g class="lu-fills"></g><g class="lu-paths"></g><g>${dotsSvg}</g><g class="lu-fx"></g><rect class="lu-cur" width=".9" height=".9" rx=".16"/></svg>` });
      const svg = wrap.firstChild;
      const board = h('div', { class: 'lu-board', tabindex: '0', 'aria-label': T('Puzzle board', 'Puzzelbord') }, svg);
      const gFills = svg.querySelector('.lu-fills'), gPaths = svg.querySelector('.lu-paths'), gFx = svg.querySelector('.lu-fx'), curEl = svg.querySelector('.lu-cur');
      const dotEls = Array.from(svg.querySelectorAll('.lu-dot'));

      const bar = ctx.bar([{ key: 'p', label: T('Pairs', 'Paren'), value: '0/' + K, hl: true }, { key: 'f', label: T('Filled', 'Gevuld'), value: '0%' }, { key: 'm', label: T('Moves', 'Zetten'), value: moves }]);

      function ring(x, c) {
        const [cx, cy] = ctr(x);
        const el = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        el.setAttribute('class', 'lu-ring'); el.setAttribute('cx', cx); el.setAttribute('cy', cy); el.setAttribute('r', '.36'); el.setAttribute('stroke', COLORS[c]);
        gFx.appendChild(el);
        ctx.timeout(() => el.remove(), 600);
      }
      function render() {
        const own = owners();
        let fills = '', lines = '', filled = 0;
        for (let i = 0; i < N; i++) if (own[i] >= 0) { filled++; fills += `<rect class="lu-fill" x="${(i % n) + 0.04}" y="${((i / n) | 0) + 0.04}" width=".92" height=".92" rx=".14" fill="${COLORS[own[i]]}"/>`; }
        paths.forEach((p, c) => {
          if (p.length < 2) return;
          const pts = p.map((x) => ctr(x).join(',')).join(' ');
          lines += `<polyline class="lu-out" points="${pts}"/><polyline class="lu-line" points="${pts}" stroke="${COLORS[c]}"/>`;
        });
        if (active >= 0 && paths[active].length) {
          const [hx, hy] = ctr(paths[active][paths[active].length - 1]);
          lines += `<circle class="lu-halo" cx="${hx}" cy="${hy}" r=".48" fill="${COLORS[active]}"/>`;
        }
        gFills.innerHTML = fills;
        gPaths.innerHTML = lines;
        const conn = new Set();
        for (let c = 0; c < K; c++) if (isConn(c)) conn.add(c);
        dotEls.forEach((el) => el.classList.toggle('on', conn.has(+el.dataset.c)));
        bar.set('p', conn.size + '/' + K);
        bar.set('f', Math.floor((filled / N) * 100) + '%');
        bar.set('m', moves);
        const [cx, cy] = ctr(cur);
        curEl.setAttribute('x', cx - 0.45); curEl.setAttribute('y', cy - 0.45);
        return conn;
      }
      /** Render and give feedback for lines that were just joined. */
      function update(quiet) {
        const conn = render();
        if (!quiet) {
          conn.forEach((c) => {
            if (prevConn.has(c)) return;
            ctx.tutorialStep('linked');
            ctx.tone(NOTES[Math.min(NOTES.length - 1, conn.size - 1)], 0.16, 'triangle', 0.06);
            ctx.vibrate(12);
            pairs[c].forEach((x) => ring(x, c));
          });
        }
        prevConn = conn;
      }

      /* ---------- drawing ---------- */
      function begin(cell) {
        if (done) return false;
        const snap = paths.map((p) => p.slice());
        const d = dotAt[cell];
        if (d >= 0) { paths[d] = [cell]; active = d; }
        else {
          const o = owners()[cell];
          if (o < 0) return false;
          paths[o] = paths[o].slice(0, paths[o].indexOf(cell) + 1);
          active = o;
        }
        base = snap;
        before = JSON.stringify(snap);
        if (!t0) t0 = performance.now();
        ctx.tone(440 + active * 30, 0.04, 'sine', 0.03);
        update();
        return true;
      }
      /** Cut other lines where the active line runs over them (measured from the state at the start of the stroke). */
      function cuts() {
        const on = new Set(paths[active]);
        for (let c = 0; c < K; c++) {
          if (c === active) continue;
          const bp = base[c], i = bp.findIndex((x) => on.has(x));
          paths[c] = i < 0 ? bp.slice() : bp.slice(0, i);
        }
      }
      /** Move the head of the active line one cell to y. Returns false when blocked. */
      function step(y) {
        const p = paths[active];
        if (!adjacent(p[p.length - 1], y)) return false;
        const i = p.indexOf(y);
        if (i >= 0) paths[active] = p.slice(0, i + 1);
        else {
          if (isConn(active)) return false;
          if (dotAt[y] >= 0 && dotAt[y] !== active) return false;
          p.push(y);
        }
        cuts();
        return true;
      }
      /** Walk the head towards cell t, one orthogonal step at a time (fast drags skip cells). */
      function toward(t) {
        let moved = false;
        for (let guard = 0; guard < 2 * n; guard++) {
          const p = paths[active], hd = p[p.length - 1];
          if (hd === t) break;
          const dr = ((t / n) | 0) - ((hd / n) | 0), dc = (t % n) - (hd % n);
          const nx = Math.abs(dr) >= Math.abs(dc) ? hd + Math.sign(dr) * n : hd + Math.sign(dc);
          if (!step(nx)) {
            // try the other axis once before giving up
            const alt = Math.abs(dr) >= Math.abs(dc) ? (dc ? hd + Math.sign(dc) : -1) : (dr ? hd + Math.sign(dr) * n : -1);
            if (alt < 0 || !step(alt)) break;
          }
          moved = true;
        }
        if (moved) { cur = paths[active][paths[active].length - 1]; update(); if (solved()) end(); }
        return moved;
      }
      function end() {
        if (active < 0) return;
        if (paths[active].length === 1) paths[active] = [];
        if (JSON.stringify(paths) !== before && active !== last) { moves++; last = active; }
        active = -1; base = null;
        update(true);
        if (solved()) win();
        else ctx.save({ v: 1, n, pairs, paths, moves, last, tk });
      }
      function solved() {
        for (let c = 0; c < K; c++) if (!isConn(c)) return false;
        return owners().every((o) => o >= 0);
      }
      function win() {
        if (done) return;
        done = true;
        ctx.clearSave();
        board.classList.add('won');
        const time = t0 ? (performance.now() - t0) / 1000 : 0;
        ctx.setStat('wins', ctx.stat('wins', 0) + 1);
        const perfect = moves <= K;
        ctx.timeout(() => ctx.finish({
          win: true, score: moves,
          data: { n, pairs: K, moves, time, perfect },
          title: T('All linked up', 'Alles verbonden'),
          text: perfect ? T('Flawless: one stroke per pair.', 'Foutloos: één streek per paar.') : T('Solved in ' + moves + ' moves. Perfect is ' + K + '.', 'Opgelost in ' + moves + ' zetten. Perfect is ' + K + '.'),
          stats: [[T('Moves', 'Zetten'), moves], [T('Pairs', 'Paren'), K], [T('Time', 'Tijd'), ctx.fmtTime(Math.round(time))]],
        }), 900);
      }

      /* ---------- pointer ---------- */
      let pid = null;
      const cellAt = (e) => {
        const r = svg.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * n, y = ((e.clientY - r.top) / r.height) * n;
        if (x < 0 || y < 0 || x >= n || y >= n) return -1;
        return ((y | 0) * n) + (x | 0);
      };
      ctx.on(board, 'pointerdown', (e) => {
        if (pid !== null || done || (e.button != null && e.button > 0)) return;
        board.classList.remove('kb');
        if (active >= 0) end();
        const cell = cellAt(e);
        if (cell < 0) return;
        cur = cell;
        if (!begin(cell)) return;
        pid = e.pointerId;
        try { board.setPointerCapture(pid); } catch (_e) { /* not capturable (synthetic event) */ }
        e.preventDefault();
      });
      ctx.on(board, 'pointermove', (e) => {
        if (e.pointerId !== pid || active < 0) return;
        const cell = cellAt(e);
        if (cell >= 0) toward(cell);
      });
      const up = (e) => { if (e.pointerId !== pid) return; pid = null; end(); };
      ctx.on(board, 'pointerup', up);
      ctx.on(board, 'pointercancel', up);
      ctx.on(board, 'lostpointercapture', up);

      /* ---------- keyboard ---------- */
      const DIRS = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 };
      ctx.keys((e) => {
        if (done) return;
        const d = DIRS[e.key];
        if (d != null) {
          e.preventDefault();
          board.classList.add('kb');
          const nx = cur + d;
          if (nx < 0 || nx >= N || !adjacent(cur, nx)) return;
          if (active >= 0) {
            if (!step(nx)) { ctx.sfx.bad(); return; }
            cur = paths[active][paths[active].length - 1];
            update();
            if (solved() || isConn(active)) end();
          } else { cur = nx; render(); }
          return;
        }
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
          if (e.target && e.target.closest && e.target.closest('button, a, .choice, input, select') && e.key !== 'Escape') return;
          if (e.key === 'Escape' && active < 0) return; // nothing to cancel: Escape opens the game menu
          e.preventDefault();
          board.classList.add('kb');
          if (active >= 0) end();
          else if (e.key !== 'Escape' && !begin(cur)) ctx.sfx.bad();
          else if (e.key !== 'Escape') render();
        }
      });

      /* ---------- controls ---------- */
      const clearBtn = ctx.btn(T('Clear', 'Wissen'), () => {
        if (done || !paths.some((p) => p.length)) return;
        paths = pairs.map(() => []); last = -1; active = -1;
        update(true); ctx.save({ v: 1, n, pairs, paths, moves, last, tk });
      }, 'ghost', 'erase');
      clearBtn.classList.add('lu-clear');
      const newBtn = isLevel || ctx.locked ? null : ctx.btn(T('New puzzle', 'Nieuwe puzzel'), () => { ctx.clearSave(); ctx.restart(); }, 'ghost', 'restart');
      const sizeSeg = isLevel || made ? null : ctx.optionSeg('size', SIZES, 6);
      // like every game: the actions under the board (the size lives behind the gear)
      root.append(bar, board, h('div', { class: 'g-row' }, sizeSeg, clearBtn, newBtn),
        h('div', { class: 'lu-keys' }, T('Arrows move · Enter picks up a dot or line · arrows draw', 'Pijltjes verplaatsen · Enter pakt een stip of lijntje · pijltjes tekenen')));
      update(true);
    },
  });
})(window.App);
