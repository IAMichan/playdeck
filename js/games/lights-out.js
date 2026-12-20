(function () {
  const T = App.T;
  const css = `
  .lo { --lo-sh: var(--ill-shadow); --lo-screw: radial-gradient(circle, color-mix(in srgb, var(--p-cream) 60%, var(--p-navy)) 0 3px, var(--ill-ink) 3px 4.5px, transparent 5px);
    display: grid; gap: clamp(7px, 2.2vw, 11px); width: min(100%, 420px); aspect-ratio: 1; padding: clamp(16px, 5vw, 24px); box-sizing: border-box; border: 2px solid var(--ill-ink); border-radius: 16px;
    background: var(--lo-screw) 0 0 / 22px 22px no-repeat, var(--lo-screw) 100% 0 / 22px 22px no-repeat, var(--lo-screw) 0 100% / 22px 22px no-repeat, var(--lo-screw) 100% 100% / 22px 22px no-repeat, var(--p-navy);
    background-origin: padding-box; box-shadow: inset 0 -5px 0 rgba(0, 0, 0, .3), 0 4px 0 var(--lo-sh); }
  [data-theme="dark"] .lo { --lo-sh: rgba(0, 0, 0, .55); }
  .lo button { position: relative; display: grid; place-items: center; padding: 0; border: 2px solid var(--ill-ink); border-radius: 12px; cursor: pointer;
    background: color-mix(in srgb, var(--p-cream) 14%, var(--p-navy)); box-shadow: 0 4px 0 var(--ill-ink); transition: transform .08s, box-shadow .08s, background .2s; }
  .lo button::before { content: ""; width: 58%; aspect-ratio: 1; border-radius: 50%; border: 2px solid var(--ill-ink); box-sizing: border-box;
    background: color-mix(in srgb, var(--p-yellow) 22%, var(--p-navy)); box-shadow: inset 0 3px 0 rgba(0, 0, 0, .35); transition: background .18s, box-shadow .25s; }
  .lo button::after { content: ""; position: absolute; left: 32%; top: 27%; width: 14%; height: 9%; border-radius: 50%; background: rgba(255, 255, 255, .18); transform: rotate(-30deg); transition: background .18s; }
  .lo button:active { transform: translateY(3px); box-shadow: 0 1px 0 var(--ill-ink); }
  .lo button.on { background: color-mix(in srgb, var(--p-yellow) 22%, var(--p-navy)); }
  .lo button.on::before { background: var(--p-yellow); box-shadow: inset 0 -4px 0 var(--p-orange), 0 0 0 4px color-mix(in srgb, var(--p-yellow) 30%, transparent), 0 0 22px 6px color-mix(in srgb, var(--p-yellow) 55%, transparent); animation: lo-on .22s var(--ease); }
  .lo button.on::after { background: rgba(255, 255, 255, .85); }
  @keyframes lo-on { 0% { transform: scale(.85); filter: brightness(1.4); } 100% { transform: none; filter: none; } }
  .lo button.s2 { background: color-mix(in srgb, var(--p-red) 22%, var(--p-navy)); }
  .lo button.s2::before { background: var(--p-red); box-shadow: inset 0 -4px 0 color-mix(in srgb, var(--ill-ink) 35%, var(--p-red)), 0 0 0 4px color-mix(in srgb, var(--p-red) 30%, transparent), 0 0 22px 6px color-mix(in srgb, var(--p-red) 50%, transparent); animation: lo-on .22s var(--ease); }
  .lo button.s2::after { background: rgba(255, 255, 255, .8); }
  .lo.diag button::before { border-radius: 30%; transform: rotate(45deg); }
  .lo-legend { font-size: 12.5px; color: var(--muted); text-align: center; max-width: 420px; }
  `;
  /* Variants: classic (plus), diagonal, three states (off → yellow → red → off) and large (7×7). */
  const VARS = [['std', T('Classic', 'Klassiek')], ['diag', T('Diagonal', 'Schuin')], ['tri', T('Three states', 'Drie standen')], ['big', '7×7']];
  const vOpt = (ctx, k, d) => { const v = ctx.locked ? ((ctx.session.options || {})[k] ?? d) : ctx.setting(k, d); if (v !== d) ctx.option(k, v); return v; };
  const lvOpt = (ctx, k, d) => (ctx.locked && k in (ctx.session.options || {}) ? ctx.option(k, d) : d);

  /* Levels: fixed puzzles per level (same seed = same board), ever larger and with more moves. */
  const LEVELS = (() => {
    const out = [];
    const add = (n, presses, v, extra) => out.push(Object.assign({ n, presses, var: v }, extra || {}));
    [[3, 1], [3, 2], [3, 2], [3, 3], [4, 2], [4, 3], [4, 3], [4, 4], [4, 4], [4, 5]].forEach(([n, p]) => add(n, p, 'std'));
    [4, 5, 5, 6, 6, 7, 7, 8, 9, 10].forEach((p) => add(5, p, 'std'));
    [[4, 2], [4, 3], [5, 3], [5, 4], [5, 4], [5, 5], [5, 6], [5, 6], [5, 7], [5, 8]].forEach(([n, p]) => add(n, p, 'diag'));
    [[3, 2], [3, 3], [4, 3], [4, 4], [4, 5], [5, 4], [5, 5], [5, 6], [5, 7], [5, 8]].forEach(([n, p]) => add(n, p, 'tri'));
    [[6, 6], [6, 7], [6, 8], [6, 9], [6, 10], [7, 8], [7, 9], [7, 10], [7, 12], [7, 14]].forEach(([n, p]) => add(n, p, 'std'));
    [[5, 8, 'std'], [6, 8, 'diag'], [6, 6, 'tri'], [6, 11, 'std'], [7, 10, 'diag'], [6, 8, 'tri'], [7, 14, 'std'], [7, 12, 'diag'], [7, 9, 'tri'], [7, 16, 'std']].forEach(([n, p, v]) => add(n, p, v, { limit: Math.round(p * 1.5) + 2 }));
    return out;
  })();
  function lightsLevel(L) {
    const options = { n: L.n, presses: L.presses, var: L.var };
    if (L.limit) options.limit = L.limit;
    const par = L.presses;
    return {
      options,
      goal: L.limit ? T('All off in at most ' + L.limit + ' moves', 'Alles uit in hoogstens ' + L.limit + ' zetten') : T('All off' + VNAME[L.var] + ', target ' + par + (par === 1 ? ' move' : ' moves'), 'Alles uit' + VNAME[L.var] + ', doel ' + par + ' zetten'),
      pass: (r) => r.win && (!L.limit || r.score <= L.limit),
      stars: [L.limit || par * 3, Math.round(par * 1.5), par],
    };
  }
  /* Endless levels (after the fixed 60): the three variants in turn, the board from 7×7 rising towards 8×8 and the scramble
     from 12 taps towards 22; every fourth level has a move limit. */
  function endlessLevel(k) {
    const G = App.levels, n = Math.round(G.grow(k, 7, 8.4, 30)), p = Math.round(G.grow(k, 12, 22, 40));
    const L = { n, presses: Math.min(p, n * n - 4), var: G.cycle(k, ['std', 'diag', 'tri']) };
    if (k % 4 === 0) L.limit = Math.round(L.presses * 1.5) + 2;
    return L;
  }
  /* Sandbox values (docs/game-contract.md, "Tune"). The size is an offset on the variant's board (5×5, or 7×7 for the big
     one), kept between 3×3 and 9×9 so it fits a phone. The scramble is made by taps, so every board stays solvable. */
  const sign = (v) => (v > 0 ? '+' + v : String(v));
  const TUNE = [
    { key: 'size', name: T('Board size', 'Bordgrootte'), desc: T('Rows and columns more or fewer than the variant (3×3 to 9×9).', 'Rijen en kolommen meer of minder dan de variant (3×3 tot 9×9).'), min: -2, max: 2, step: 1, def: 0, restart: true, fmt: sign },
    { key: 'mess', name: T('Scramble', 'Door elkaar'), desc: T('How many taps mix up the board, compared with the level.', 'Hoeveel tikken het bord door elkaar gooien, vergeleken met het niveau.'), min: 0.2, max: 3, step: 0.1, def: 1, restart: true, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'wrap', name: T('Wrap around', 'Rondom'), desc: T('A tap at the edge also switches the lights on the other side.', 'Een tik aan de rand schakelt ook de lampen aan de overkant.'), min: 0, max: 1, step: 1, def: 0, restart: true, fmt: (v) => (v ? T('On', 'Aan') : T('Off', 'Uit')) },
    { key: 'limit', name: T('Move limit', 'Zettenlimiet'), desc: T('At most this many moves, or no limit.', 'Hoogstens zoveel zetten, of geen limiet.'), min: 0, max: 60, step: 1, def: 0, restart: true, fmt: (v) => (v ? String(v) : T('None', 'Geen')) },
  ];
  const VNAME = { std: '', diag: T(' diagonal', ' schuin'), tri: T(' with three states', ' met drie standen') };

  /* ---------- Make: a board of your own (js/core/creator.js) ----------
     data: { v: 1, n: 3..7, kind: 'std' | 'diag' | 'tri', g: [n*n light states, 0..1 or 0..2 for three states] }
     The check: the rules, and a linear-algebra proof (over GF(2), or GF(3) for three states) that the lights can all be
     turned off. The fewest taps that do it become the target of the round. */
  const MK_KINDS = [['std', T('Classic', 'Klassiek')], ['diag', T('Diagonal', 'Schuin')], ['tri', T('Three states', 'Drie standen')]];
  const MK_SIZES = [[3, '3×3'], [4, '4×4'], [5, '5×5'], [6, '6×6'], [7, '7×7']];
  const PLUS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]], DIAG = [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  /** Cells that a tap on cell i switches. */
  const reach = (n, kind, i) => { const r = (i / n) | 0, c = i % n, o = []; (kind === 'diag' ? DIAG : PLUS).forEach(([dr, dc]) => { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < n && cc >= 0 && cc < n) o.push(rr * n + cc); }); return o; };
  /** The fewest taps that turn every light off: { taps, x: taps per cell }, or taps -1 when it cannot be done.
      Gauss-Jordan elimination modulo 2 or 3, then the cheapest choice for the free taps. */
  function solveBoard(n, kind, g) {
    const mod = kind === 'tri' ? 3 : 2, N = n * n;
    const A = [];
    for (let cell = 0; cell < N; cell++) { const row = new Array(N + 1).fill(0); row[N] = (mod - g[cell]) % mod; A.push(row); }
    for (let p = 0; p < N; p++) reach(n, kind, p).forEach((cell) => { A[cell][p] = 1; });
    const piv = [];
    let r = 0;
    for (let c = 0; c < N && r < N; c++) {
      let p = r;
      while (p < N && !A[p][c]) p++;
      if (p === N) continue;
      [A[r], A[p]] = [A[p], A[r]];
      const inv = A[r][c] === 1 ? 1 : 2; // 2 · 2 = 4 = 1 (mod 3)
      for (let k = c; k <= N; k++) A[r][k] = (A[r][k] * inv) % mod;
      for (let i = 0; i < N; i++) {
        if (i === r || !A[i][c]) continue;
        const f = A[i][c];
        for (let k = c; k <= N; k++) A[i][k] = (((A[i][k] - f * A[r][k]) % mod) + mod) % mod;
      }
      piv.push(c); r++;
    }
    for (let i = r; i < N; i++) if (A[i][N]) return { taps: -1, x: null };
    const isPiv = new Set(piv), free = [];
    for (let c = 0; c < N; c++) if (!isPiv.has(c)) free.push(c);
    const combos = Math.pow(mod, free.length) <= 4096 ? Math.pow(mod, free.length) : 1;
    let best = null, bestN = Infinity;
    for (let m = 0; m < combos; m++) {
      const x = new Array(N).fill(0);
      let k = m;
      free.forEach((f) => { x[f] = k % mod; k = Math.floor(k / mod); });
      for (let i = 0; i < piv.length; i++) {
        let s = A[i][N];
        free.forEach((f) => { s -= A[i][f] * x[f]; });
        x[piv[i]] = ((s % mod) + mod) % mod;
      }
      const taps = x.reduce((a, b) => a + b, 0);
      if (taps < bestN) { bestN = taps; best = x; }
    }
    return { taps: bestN, x: best };
  }
  function validateBoard(d) {
    if (!d || typeof d !== 'object' || !Number.isInteger(d.n) || d.n < 3 || d.n > 7) return [T('The board must be 3×3 to 7×7.', 'Het bord moet 3×3 tot 7×7 zijn.')];
    if (!MK_KINDS.some(([k]) => k === d.kind)) return [T('Pick a variant: Classic, Diagonal or Three states.', 'Kies een variant: Klassiek, Schuin of Drie standen.')];
    const mod = d.kind === 'tri' ? 3 : 2;
    if (!Array.isArray(d.g) || d.g.length !== d.n * d.n || !d.g.every((x) => Number.isInteger(x) && x >= 0 && x < mod)) return [T('This board is damaged.', 'Dit bord is beschadigd.')];
    if (!d.g.some(Boolean)) return [T('Turn on at least one light.', 'Zet minstens één lamp aan.')];
    if (solveBoard(d.n, d.kind, d.g).taps < 0) return [T('These lights can never all be turned off. Change a few lights, or build the pattern with Tap mode: that always works.', 'Deze lampen kunnen nooit allemaal uit. Verander een paar lampen, of bouw het patroon met Tikken: dat lukt altijd.')];
    return [];
  }
  function blankBoard(n) {
    n = MK_SIZES.some(([s]) => s === +n) ? +n : 5;
    const g = new Array(n * n).fill(0);
    reach(n, 'std', ((n / 2) | 0) * n + ((n / 2) | 0)).forEach((c) => { g[c] = 1; }); // a plus in the middle: one tap
    return { v: 1, n, kind: 'std', g };
  }
  function thumbBoard(d) {
    if (!d || !Number.isInteger(d.n) || d.n < 3 || d.n > 7 || !Array.isArray(d.g)) return '';
    const n = d.n, s = 44 / n;
    let out = '<rect x="0" y="0" width="48" height="48" rx="7" fill="#22324F"/>';
    for (let i = 0; i < n * n; i++) {
      const x = 2 + (i % n) * s + s / 2, y = 2 + ((i / n) | 0) * s + s / 2;
      out += `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${(s * 0.34).toFixed(2)}" fill="${d.g[i] === 2 ? '#D6453D' : d.g[i] ? '#F2C641' : '#3D4A66'}"/>`;
    }
    return out;
  }
  function boardEditor(root, ed) {
    const { h } = ed;
    const d = ed.data, n = d.n, N = n * n, mod = d.kind === 'tri' ? 3 : 2;
    let tool = ed.setting('mk-tool', 'paint'), paintTo = null, hints = false;
    const sizeCh = ed.choice(MK_SIZES, n, (v) => ed.reset(Object.assign(blankBoard(v), { kind: d.kind })), 'size');
    const kindCh = ed.choice(MK_KINDS, d.kind, (v) => ed.reset({ v: 1, n, kind: v, g: d.g.map((x) => (v === 'tri' ? x : Math.min(1, x))) }), 'var');
    const note = h('p', { class: 'mk-hint lo-mk-note' });
    const toolSeg = ed.seg([['paint', T('Paint', 'Schilderen')], ['tap', T('Tap', 'Tikken')]], tool, (v) => { tool = v; ed.setSetting('mk-tool', v); renderNote(); });
    const board = h('div', { class: 'lo board' + (d.kind === 'diag' ? ' diag' : ''), style: { gridTemplateColumns: `repeat(${n}, 1fr)`, gridTemplateRows: `repeat(${n}, 1fr)`, gap: n >= 7 ? 'clamp(4px, 1.4vw, 7px)' : null } });
    const cells = d.g.map((_, i) => {
      const b = h('button', { type: 'button', 'aria-label': T('light ', 'lamp ') + (i + 1) });
      ed.on(b, 'pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); act(i, true); });
      ed.on(b, 'click', (e) => { if (e.detail === 0) act(i, true); }); // keyboard
      board.appendChild(b);
      return b;
    });
    ed.on(window, 'pointerup', () => { paintTo = null; });
    ed.on(board, 'pointermove', (e) => {
      if (paintTo == null) return;
      const el = document.elementFromPoint(e.clientX, e.clientY), i = cells.indexOf(el && el.closest('button'));
      if (i >= 0) act(i, false);
    });
    function act(i, first) {
      if (tool === 'tap') { if (!first) return; reach(n, d.kind, i).forEach((c) => { d.g[c] = (d.g[c] + mod - 1) % mod; }); }
      else {
        if (first) paintTo = (d.g[i] + 1) % mod;
        if (paintTo == null || d.g[i] === paintTo) return;
        d.g[i] = paintTo;
      }
      ed.tone(d.g[i] ? 880 : 520, 0.05, 'sine', 0.03);
      ed.change(); render();
    }
    const status = h('p', { class: 'lo-mk-status', 'aria-live': 'polite' });
    const hintT = ed.toggle(T('Show the solution', 'Toon de oplossing'), hints, (x) => { hints = x; render(); });
    function render() {
      const sol = d.g.some(Boolean) ? solveBoard(n, d.kind, d.g) : { taps: 0, x: null };
      cells.forEach((b, i) => {
        b.classList.toggle('on', d.g[i] === 1); b.classList.toggle('s2', d.g[i] === 2);
        b.classList.toggle('hint', hints && !!sol.x && sol.x[i] > 0); b.classList.toggle('hint2', hints && !!sol.x && sol.x[i] === 2);
      });
      const on = d.g.filter(Boolean).length;
      status.classList.toggle('bad', sol.taps < 0);
      status.textContent = !on ? T('All lights are off. Switch some on.', 'Alle lampen zijn uit. Zet er een paar aan.')
        : sol.taps < 0 ? T('Cannot be solved: these lights never all go off.', 'Niet op te lossen: deze lampen gaan nooit allemaal uit.')
          : T(`${on} on · solvable in ${sol.taps} ${sol.taps === 1 ? 'tap' : 'taps'} (the target)`, `${on} aan · op te lossen in ${sol.taps} ${sol.taps === 1 ? 'tik' : 'tikken'} (het doel)`);
    }
    function renderNote() {
      note.textContent = tool === 'tap' ? T('Each tap works like in the game: the light and its neighbours switch. A pattern made this way can always be solved.', 'Elke tik werkt zoals in het spel: de lamp en zijn buren schakelen. Een patroon dat je zo maakt is altijd op te lossen.')
        : T('Tap or drag to switch lights on' + (mod === 3 ? ' (yellow, then red)' : '') + ' and off. Any pattern goes, as long as it can be solved.', 'Tik of sleep om lampen aan' + (mod === 3 ? ' (geel, dan rood)' : '') + ' en uit te zetten. Elk patroon mag, als het maar op te lossen is.');
    }
    const shuffle = () => {
      const rng = App.makeRng(App.randomSeed());
      d.g.fill(0);
      rng.shuffle(App.range(N)).slice(0, Math.max(2, Math.round(N / 3))).forEach((p) => reach(n, d.kind, p).forEach((c) => { d.g[c] = (d.g[c] + mod - 1) % mod; }));
      if (!d.g.some(Boolean)) d.g[0] = 1;
      ed.change(); render();
    };
    root.append(h('div', { class: 'lo-mk' },
      h('div', { class: 'lo-mk-main' }, board),
      h('div', { class: 'lo-mk-side' },
        ed.panel(T('Lights', 'Lampen'),
          status,
          toolSeg,
          note,
          hintT),
        ed.panel(T('Board', 'Bord'),
          h('div', { class: 'lo-mk-opts' }, sizeCh, kindCh),
          ed.tools(
            ed.btn(T('Shuffle', 'Schudden'), shuffle, '', 'restart'),
            ed.btn(T('Clear', 'Wissen'), () => { d.g.fill(0); ed.change(); render(); }, 'ghost', 'erase'))))));
    renderNote(); render();
  }
  /** A creation ready to play, or null when it is damaged. */
  function fromBoard(d) {
    if (validateBoard(d).length) return null;
    return { n: d.n, kind: d.kind, g: d.g.slice(), par: solveBoard(d.n, d.kind, d.g).taps };
  }
  const CREATE = {
    check: 'valid',
    sizes: MK_SIZES,
    blank: (n) => blankBoard(n),
    editor: boardEditor,
    validate: validateBoard,
    summary: (d) => { const s = solveBoard(d.n, d.kind, d.g).taps; return `${d.n}×${d.n} · ${(MK_KINDS.find(([k]) => k === d.kind) || MK_KINDS[0])[1]} · ` + T(s + (s === 1 ? ' tap' : ' taps'), s + (s === 1 ? ' tik' : ' tikken')); },
    thumb: thumbBoard,
    css: `
    .lo-mk { display: flex; flex-direction: column; align-items: center; gap: 16px; width: 100%; }
    .lo-mk-main { display: flex; justify-content: center; width: 100%; max-width: 470px; }
    .lo-mk-side { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 470px; }
    .lo-mk .lo { touch-action: none; user-select: none; -webkit-user-select: none; }
    .lo-mk .lo button.hint { outline: 3px dashed var(--p-green); outline-offset: -6px; }
    .lo-mk .lo button.hint2 { outline-style: double; outline-width: 5px; }
    .lo-mk-status { margin: 0; font: 850 15px/1.35 var(--round); color: var(--ink); font-variant-numeric: tabular-nums; }
    .lo-mk-status.bad { color: var(--bad); }
    .lo-mk-opts { display: grid; grid-template-columns: repeat(auto-fit, minmax(118px, 1fr)); gap: 8px; }
    .lo-mk-opts .choice, .lo-mk-opts .choice-btn { width: 100%; }
    .lo-mk-opts .choice-btn { justify-content: space-between; }
    @container mk-stage (min-width: 740px) {
      .lo-mk { display: grid; grid-template-columns: minmax(0, 470px) minmax(240px, 300px); justify-content: center; align-items: start; gap: 22px; }
    }
    `,
  };

  App.register({
    id: 'lights-out', name: T('Lights Out', 'Lichtjes uit'), cat: 'logic',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own puzzles in the editor and share them in the gallery.', 'Maak je eigen puzzels in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls. Zen mode: play without a clock or a way to fail.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing. Zen-modus: spelen zonder klok en zonder te kunnen verliezen.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the board size, the scramble, a move limit and lights that wrap around.', 'Zandbak: speel met de bordgrootte, het husselen, een zettenlimiet en lampen die rondom doorlopen.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }],
    tune: TUNE,
    desc: T('Each tap toggles a light and its neighbours. Turn them all off.', 'Elke tik schakelt een lamp en zijn buren. Doe ze allemaal uit.'),
    tags: 'lights out lichtjes uit',
    daily: true,
    score: { unit: 'moves', better: 'min' },
    zen: { hide: ['m', 'par'] },
    icon: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    bestLabel: (s) => { const v = s.get('stat:wins', 0); return v ? T(v + ' solved', v + ' opgelost') : null; },
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a square', 'Kies een vak') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a light', 'Tik op een lamp'), do: T('Toggle the light', 'Lamp omzetten') },
    ],
    help: T(`<p>Tap a light to toggle it and the lights above, below, left and right of it. Turn all the lights off in as few moves as possible.</p>
      <h3>Variants</h3><ul>
      <li><b>Classic</b>: a tap toggles the light and its four neighbours (above, below, left, right).</li>
      <li><b>Diagonal</b>: a tap toggles the light and its four diagonal neighbours.</li>
      <li><b>Three states</b>: each light goes from off to yellow to red and back to off. Everything must be off.</li>
      <li><b>7×7</b>: the classic game on a big board.</li></ul>
      <p>In the <b>levels</b> you solve fixed puzzles. Stay within the target to earn stars; some levels have a maximum number of moves.</p>`, `<p>Tik op een lamp om die lamp en de lampen erboven, eronder, links en rechts om te schakelen. Doe alle lampen uit in zo weinig mogelijk zetten.</p>
      <h3>Varianten</h3><ul>
      <li><b>Klassiek</b>: een tik schakelt de lamp en zijn vier buren (boven, onder, links, rechts).</li>
      <li><b>Schuin</b>: een tik schakelt de lamp en zijn vier schuine buren.</li>
      <li><b>Drie standen</b>: elke lamp gaat van uit naar geel naar rood en weer uit. Alles moet uit.</li>
      <li><b>7×7</b>: het klassieke spel op een groot bord.</li></ul>
      <p>In de <b>levels</b> los je vaste puzzels op. Sterren krijg je door binnen het doel te blijven; sommige levels hebben een maximum aantal zetten.</p>`),
    css,
    levels: {
      count: LEVELS.length,
      get: (k) => lightsLevel(LEVELS[k - 1]),
      endless: (k) => lightsLevel(endlessLevel(k)),
      worlds: [[T('Pilot light', 'Waakvlam'), 1], [T('Candlelight', 'Kaarslicht'), 11], [T('Slanted shadow', 'Schuine schaduw'), 21], [T('Three states', 'Drie standen'), 31], [T('Great hall', 'Grote zaal'), 41], [T('Fireworks', 'Vuurwerk'), 51]],
    },
    achievements: [
      { id: 'thrifty', name: T('Thrifty', 'Zuinig'), desc: T('Solve Hard in fewer moves than the target.', 'Los Moeilijk op in minder zetten dan het doel.'), icon: 'bulb', test: (e) => e.win && e.mode !== 'level' && e.data && e.data.lvl === 2 && e.data.var === 'std' && e.score < e.data.par },
      { id: 'diag', name: T('Thinking sideways', 'Schuin denken'), desc: T('Solve the Diagonal variant.', 'Los de variant Schuin op.'), icon: 'star', test: (e) => e.win && e.data && e.data.var === 'diag' },
      { id: 'tri', name: T('Traffic light', 'Stoplicht'), desc: T('Solve a three-state puzzle.', 'Los een puzzel met drie standen op.'), icon: 'flame', test: (e) => e.win && e.data && e.data.var === 'tri' },
      { id: 'big', name: T('Spring clean', 'Grote schoonmaak'), desc: T('Solve a 7×7 board.', 'Los een bord van 7×7 op.'), icon: 'trophy', test: (e) => e.win && e.data && e.data.n >= 7 },
      { id: 'fast', name: T('Flash', 'Lichtflits'), desc: T('Turn all the lights off within 10 seconds.', 'Doe alle lampen uit binnen 10 seconden.'), icon: 'bolt', test: (e) => e.win && e.data && e.data.time < 10 && e.data.n >= 5 },
      { id: 'precise', name: T('Precision work', 'Precisiewerk'), desc: T('Solve a level with a move limit with three stars.', 'Los een level met zettenlimiet op met drie sterren.'), icon: 'starFill', test: (e) => e.mode === 'level' && e.levelStars === 3 && e.data && e.data.limit > 0 },
      { id: 'w100', name: T('Grid operator', 'Netbeheerder'), desc: T('Solve 100 puzzles.', 'Los 100 puzzels op.'), icon: 'crown', test: () => App.records('lights-out').get('stat:wins', 0) >= 100 },
    ],
    create: CREATE,
    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const made = ctx.custom ? fromBoard(ctx.custom) : null; // Make: a board someone made themselves
      if (ctx.custom && !made) { root.append(ctx.placeholder({ big: true, alert: true, art: 'x', text: T('This board is damaged.', 'Dit bord is beschadigd.') })); return; }
      const lvl = made ? -1 : isLevel ? 1 : ctx.option('lvl', 1);
      const v = made ? made.kind : isLevel ? lvOpt(ctx, 'var', 'std') : vOpt(ctx, 'var', 'std');
      const kind = v === 'big' ? 'std' : v;
      const free = !made && !isLevel; // the Sandbox values only apply to a normal round
      const n0 = made ? made.n : isLevel ? lvOpt(ctx, 'n', 5) : v === 'big' ? 7 : 5;
      const n = free ? Math.min(9, Math.max(3, n0 + ctx.tune('size'))) : n0;
      const presses0 = made ? made.par : isLevel ? lvOpt(ctx, 'presses', 5) : v === 'big' ? [10, 16, 24][lvl] : [5, 9, 14][lvl];
      // more or fewer scramble taps, and as many more as the board has more squares
      const presses = free ? Math.max(1, Math.min(n * n, Math.round(presses0 * ctx.tune('mess') * (n * n) / (n0 * n0)))) : presses0;
      const limit = made || ctx.zen ? 0 : isLevel ? lvOpt(ctx, 'limit', 0) : ctx.tune('limit');
      const wrap = free && !!ctx.tune('wrap');
      const mod = kind === 'tri' ? 3 : 2;
      const dirs = kind === 'diag' ? [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]] : [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
      const g = Array(n * n).fill(0);
      const flip = (i, d) => { const r = (i / n) | 0, c = i % n; dirs.forEach(([dr, dc]) => {
        let rr = r + dr, cc = c + dc;
        if (wrap) { rr = (rr + n) % n; cc = (cc + n) % n; } // the scramble uses the same taps, so a wrapped board stays solvable
        if (rr >= 0 && rr < n && cc >= 0 && cc < n) g[rr * n + cc] = (g[rr * n + cc] + (d || 1)) % mod;
      }); };
      if (made) made.g.forEach((x, i) => { g[i] = x; });
      else {
        // scramble: tap 'in reverse', so exactly the same taps turn the board off again
        ctx.shuffle(ctx.range(n * n)).slice(0, presses).forEach((i) => flip(i, mod - 1));
        if (!g.some(Boolean)) flip((n * n) >> 1, mod - 1);
      }
      let moves = 0, done = false, t0 = 0;
      const bar = ctx.bar([{ key: 'm', label: T('Moves', 'Zetten'), value: 0 }, { key: 'par', label: limit ? T('Max', 'Maximaal') : T('Target', 'Doel'), value: limit ? limit : '≤ ' + presses }, { key: 'on', label: T('On', 'Aan'), value: '' }]);
      const seg = isLevel || made ? null : ctx.optionSeg('lvl', [[0, T('Easy', 'Makkelijk')], [1, T('Normal', 'Normaal')], [2, T('Hard', 'Moeilijk')]], 1);
      const vseg = isLevel || made ? null : ctx.locked ? null : ctx.choice(VARS, v, (nv) => { ctx.setSetting('var', nv); ctx.restart(); }, 'var');
      const board = h('div', { class: 'lo board' + (kind === 'diag' ? ' diag' : ''), style: { gridTemplateColumns: `repeat(${n}, 1fr)`, gridTemplateRows: `repeat(${n}, 1fr)`, gap: n >= 7 ? 'clamp(4px, 1.4vw, 7px)' : null } });
      const cells = g.map((_, i) => { const b = h('button', { 'aria-label': T('light', 'lamp'), onclick: () => tap(i) }); board.appendChild(b); return b; });
      function render() { cells.forEach((b, i) => { b.classList.toggle('on', g[i] === 1); b.classList.toggle('s2', g[i] === 2); }); bar.set('m', moves); bar.set('on', g.filter(Boolean).length); }
      function tap(i) {
        if (done) return;
        if (!t0) t0 = performance.now();
        flip(i); moves++; ctx.tone(g[i] ? 880 : 520, 0.06, 'sine', 0.04); render();
        const data = { var: kind, n, par: presses, lvl, limit, time: (performance.now() - t0) / 1000 };
        if (!g.some(Boolean)) {
          done = true; ctx.setStat('wins', ctx.stat('wins', 0) + 1);
          ctx.finish({ win: true, score: moves, data, title: T('All dark', 'Alles donker'), text: moves <= presses ? T('Within the target, nice.', 'Binnen het doel, knap.') : T('Solved! Can you do it in ' + presses + (presses === 1 ? ' move?' : ' moves?'), 'Opgelost! Lukt het ook binnen ' + presses + ' zetten?'), stats: [[T('Moves', 'Zetten'), moves], [T('Target', 'Doel'), presses]] });
        } else if (limit && moves >= limit) {
          done = true;
          ctx.finish({ win: false, score: moves, data, title: T('Out of moves', 'Zetten op'), text: T('You had at most ' + limit + ' moves. Try again.', 'Je had maximaal ' + limit + ' zetten. Probeer het nog eens.'), stats: [[T('Moves', 'Zetten'), moves], [T('Still on', 'Nog aan'), g.filter(Boolean).length]] });
        }
      }
      const legend = wrap ? T('The edges wrap around: a tap at the edge also switches the lights on the other side.', 'De randen lopen rond: een tik aan de rand schakelt ook de lampen aan de overkant.') : kind === 'tri' ? T('Off, yellow, red and off again: each tap moves the lights one step on.', 'Uit, geel, rood en weer uit: elke tik zet de lampen één stand verder.') : kind === 'diag' ? T('A tap toggles the light and its diagonal neighbours.', 'Een tik schakelt de lamp en zijn schuine buren.') : null;
      root.append(bar, seg || vseg ? h('div', { class: 'g-row' }, seg, vseg) : '', board, legend ? h('div', { class: 'lo-legend' }, legend) : '');
      ctx.input.grid(board, 'button', { cols: n });
      render();
    },
  });
})();
