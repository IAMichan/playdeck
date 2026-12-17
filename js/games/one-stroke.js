/* One Stroke: draw one line from the start square through every open square of the board, each exactly once
   (a Hamiltonian path). Drag back along the line to take it back.
   Boards come from ctx.rng: a random path through the whole grid (backbite moves on a serpentine) is cut short at
   both ends; the squares it no longer visits become the holes. So every board has a solution, and any line that
   visits every open square once counts, not just the generated one. */
(function (App) {
  'use strict';
  const T = App.T;
  const SIZES = [[5, '5×5'], [6, '6×6'], [7, '7×7'], [8, '8×8']];
  const LINE = '#3A78C9';
  const NOTES = [523, 587, 659, 698, 784, 880, 988, 1047];

  /* Sandbox values (docs/game-contract.md). Every cut of the random path is a board with a solution, so any number of
     holes works; the holes stay below a third of the board so there is something to draw. */
  const TUNE = [
    { key: 'holes', name: T('Holes', 'Gaten'), desc: T('Share of the squares that are holes.', 'Deel van de vakjes dat een gat is.'), min: 0, max: 0.3, step: 0.02, def: 0.12, restart: true, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'wind', name: T('Winding', 'Kronkels'), desc: T('Low: the solution runs back and forth in neat rows. High: it twists all over the board.', 'Laag: de oplossing loopt netjes heen en weer in rijen. Hoog: hij kronkelt over het hele bord.'), min: 0, max: 60, step: 5, def: 30, restart: true },
    { key: 'end', name: T('Show the end', 'Toon het eind'), desc: T('Marks the square where the solution ends.', 'Markeert het vakje waar de oplossing eindigt.'), min: 0, max: 1, step: 1, def: 0, fmt: (v) => (v ? T('On', 'Aan') : T('Off', 'Uit')) },
    { key: 'hint', name: T('Squares per hint', 'Vakjes per hint'), desc: T('How far a hint draws the line for you.', 'Hoe ver een hint de lijn voor je trekt.'), min: 1, max: 6, step: 1, def: 2 },
  ];

  const css = `
  .os-board { position: relative; width: min(100%, 460px); aspect-ratio: 1; box-sizing: border-box; padding: clamp(6px, 2vw, 10px); border: 2px solid var(--ill-ink); border-radius: 16px;
    background: var(--p-paper); box-shadow: inset 0 -4px 0 color-mix(in srgb, var(--ill-ink) 10%, transparent), 0 4px 0 var(--os-sh, var(--ill-shadow));
    touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; outline: none; cursor: pointer; }
  [data-theme="dark"] .os-board { --os-sh: rgba(0, 0, 0, .55); background: color-mix(in srgb, var(--p-paper) 88%, var(--p-navy)); }
  .os-board:focus-visible { box-shadow: 0 0 0 3px var(--accent), 0 4px 0 var(--os-sh, var(--ill-shadow)); }
  .os-board svg { display: block; width: 100%; height: 100%; overflow: visible; }
  .os-cell { fill: color-mix(in srgb, var(--ill-ink) 6%, transparent); }
  .os-hole { fill: #4A4352; stroke: var(--ill-ink); stroke-width: .06; }
  .os-hole-gl { fill: none; stroke: rgba(255, 255, 255, .22); stroke-width: .06; stroke-linecap: round; }
  .os-fill { fill: ${LINE}; fill-opacity: .2; }
  .os-out { fill: none; stroke: var(--ill-ink); stroke-width: .42; stroke-linecap: round; stroke-linejoin: round; }
  .os-line { fill: none; stroke: ${LINE}; stroke-width: .28; stroke-linecap: round; stroke-linejoin: round; }
  .os-hintl { fill: none; stroke: var(--p-yellow); stroke-width: .12; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: .12 .12; }
  .os-start circle { stroke: var(--ill-ink); stroke-width: .07; }
  .os-start text { font-size: .3px; font-weight: 900; fill: var(--ill-ink); text-anchor: middle; dominant-baseline: central; pointer-events: none; }
  .os-head { fill: #FFFCF5; stroke: var(--ill-ink); stroke-width: .07; }
  .os-end { fill: none; stroke: var(--ill-ink); stroke-width: .06; stroke-dasharray: .1 .07; }
  .os-ring { fill: none; stroke: ${LINE}; stroke-width: .07; transform-box: fill-box; transform-origin: center; animation: os-ring .5s ease-out forwards; pointer-events: none; }
  .os-board.won .os-fill { animation: os-wave .6s var(--ease) both; animation-delay: var(--d); }
  .os-board.won .os-line { stroke: var(--p-green); }
  .os-keys { font-size: 12px; color: var(--muted); text-align: center; max-width: 460px; }
  @media (pointer: coarse) { .os-keys { display: none; } }
  @keyframes os-ring { from { transform: scale(.6); opacity: .9; } to { transform: scale(1.8); opacity: 0; } }
  @keyframes os-wave { 0%, 100% { fill-opacity: .2; } 40% { fill-opacity: .55; } }
  @media (prefers-reduced-motion: reduce) { .os-ring, .os-board.won .os-fill { animation: none !important; } }
  `;

  /* ---------- generator ---------- */
  /** A random path through every square of an n×n grid: a serpentine, shuffled with backbite moves. */
  function fullPath(n, rng, wind) {
    const N = n * n;
    const nb = (i) => { const r = (i / n) | 0, c = i % n, o = []; if (r > 0) o.push(i - n); if (r < n - 1) o.push(i + n); if (c > 0) o.push(i - 1); if (c < n - 1) o.push(i + 1); return o; };
    const path = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) path.push(r * n + (r % 2 ? n - 1 - c : c));
    const pos = new Int32Array(N);
    path.forEach((x, i) => (pos[x] = i));
    const rev = (a, b) => { for (; a < b; a++, b--) { const t = path[a]; path[a] = path[b]; path[b] = t; pos[path[a]] = a; pos[path[b]] = b; } };
    for (let t = 0, times = N * wind; t < times; t++) {
      if (rng.next() < 0.5) { const o = nb(path[0]), j = pos[o[rng.int(o.length)]]; if (j > 1) rev(0, j - 1); }
      else { const o = nb(path[N - 1]), j = pos[o[rng.int(o.length)]]; if (j < N - 2) rev(j + 1, N - 1); }
    }
    return path;
  }
  /** A board: the path cut to N - holes squares; the rest are holes. Returns { n, hole: Uint8Array, sol }. */
  function generate(n, holes, rng, wind) {
    const N = n * n;
    holes = Math.max(0, Math.min(Math.floor(N / 3), holes | 0));
    const path = fullPath(n, rng, wind);
    const a = rng.int(holes + 1);
    let sol = path.slice(a, a + N - holes);
    if (rng.next() < 0.5) sol = sol.reverse();
    const hole = new Uint8Array(N).fill(1);
    sol.forEach((x) => (hole[x] = 0));
    return { n, hole, sol };
  }

  /** Can the line be finished from path? Depth-first search with the fewest-exits-first rule, giving up after budget
      steps. Returns the rest of the line, or null. */
  function complete(n, hole, path, budget) {
    const N = n * n, used = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (hole[i]) used[i] = 1;
    path.forEach((x) => (used[x] = 1));
    let left = 0;
    for (let i = 0; i < N; i++) if (!used[i]) left++;
    const nb = [];
    for (let i = 0; i < N; i++) { const r = (i / n) | 0, c = i % n, o = []; if (r > 0) o.push(i - n); if (r < n - 1) o.push(i + n); if (c > 0) o.push(i - 1); if (c < n - 1) o.push(i + 1); nb.push(o); }
    const free = (i) => { let k = 0; for (const j of nb[i]) if (!used[j]) k++; return k; };
    const out = [], stack = new Int16Array(N), seen = new Uint8Array(N);
    let nodes = 0;
    function ok(head) {
      // every free square must be reachable from the head, and at most one may be a dead end (the last square)
      seen.fill(0);
      let sp = 0, reach = 0, dead = 0;
      for (const j of nb[head]) if (!used[j] && !seen[j]) { seen[j] = 1; stack[sp++] = j; }
      while (sp) { const k = stack[--sp]; reach++; for (const j of nb[k]) if (!used[j] && !seen[j]) { seen[j] = 1; stack[sp++] = j; } }
      if (reach !== left) return false;
      for (let i = 0; i < N; i++) {
        if (used[i]) continue;
        let f = 0, nh = false;
        for (const j of nb[i]) { if (!used[j]) f++; if (j === head) nh = true; }
        if (f === 0 && !nh) return false;
        if (f <= 1 && !nh && ++dead > 1) return false;
      }
      return true;
    }
    function go(head) {
      if (!left) return true;
      if (++nodes > budget) return false;
      const opts = nb[head].filter((j) => !used[j]).sort((a, b) => free(a) - free(b));
      for (const j of opts) {
        used[j] = 1; left--; out.push(j);
        if ((!left || ok(j)) && go(j)) return true;
        out.pop(); left++; used[j] = 0;
        if (nodes > budget) return false;
      }
      return false;
    }
    if (!path.length) return null;
    return go(path[path.length - 1]) ? out : null;
  }

  /* ---------- levels: four worlds, one per board size; more holes as they go ---------- */
  const LEVELS = (() => {
    const out = [];
    [[5, [0, 2, 1, 3, 2, 4, 3, 2, 5, 3, 4, 6, 4, 5, 6]], [6, [0, 2, 3, 4, 3, 5, 4, 6, 5, 4, 7, 6, 5, 8, 7]],
      [7, [2, 3, 4, 5, 6, 5, 7, 6, 8, 7, 9, 8, 10, 9, 11]], [8, [3, 4, 6, 5, 7, 8, 6, 9, 8, 10, 9, 11, 10, 12, 12]]]
      .forEach(([size, hs]) => hs.forEach((holes) => out.push({ size, holes })));
    return out;
  })();
  /* Endless levels (after the fixed 60): 8×8 boards, every third one 7×7, with more and more holes (towards a fifth of
     the board), which make the line twist harder. */
  function endlessLevel(k) {
    const size = k % 3 === 2 ? 7 : 8;
    return { size, holes: Math.round(App.levels.grow(k, size + 4, Math.floor((size * size) / 5), 30)) };
  }
  const t3Of = (L) => Math.round(L.size * L.size * 1.6 + 10);
  function strokeLevel(L) {
    const t3 = t3Of(L);
    return {
      options: { size: L.size, holes: L.holes },
      goal: T('Fill ' + L.size + '×' + L.size + ' in one stroke', 'Vul ' + L.size + '×' + L.size + ' in één streep'),
      stars: (r) => (!r.hints && r.score <= t3 ? 3 : (r.hints || 0) <= 1 ? 2 : 1),
      starsText: T('Stars: 3★ without hints within ' + App.fmtTime(t3) + ' · 2★ with at most one hint', 'Sterren: 3★ zonder hints binnen ' + App.fmtTime(t3) + ' · 2★ met hoogstens één hint'),
    };
  }

  App.register({
    id: 'one-stroke',
    name: T('One Stroke', 'Eén streep'),
    cat: 'logic',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Draw one line from the start through every open square, each exactly once.', 'Trek één lijn vanaf de start door elk open vakje, elk precies één keer.'),
    tags: 'one line stroke path hamiltonian draw route maze lijn pad route tekenen doolhof',
    badge: T('New', 'Nieuw'),
    icon: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M8 8h8v4H8v4h8"/><circle cx="8" cy="8" r="1.6"/>',
    art: (function () {
      const O = `stroke="${'#231F2A'}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
      const d = 'M14 14h20v10H14v10h20';
      return '<rect x="1" y="1" width="46" height="46" rx="11" fill="#7B5CC8" ' + O + '/>' +
        '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
        '<ellipse cx="24" cy="42" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
        '<rect x="7" y="9.5" width="34" height="31" rx="6" fill="#231F2A"/>' +
        '<rect x="7" y="7" width="34" height="31" rx="6" fill="#FBF6EA" ' + O + '/>' +
        `<path d="${d}" fill="none" stroke="#231F2A" stroke-width="7.4" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="${d}" fill="none" stroke="${LINE}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>` +
        '<path d="M15 12.6h5" stroke="rgba(255,255,255,.7)" stroke-width="1.4" stroke-linecap="round"/>' +
        `<circle cx="14" cy="14" r="4.4" fill="#F2C641" ${O}/>` +
        `<circle cx="34" cy="34" r="3.2" fill="#FFFCF5" ${O}/>`;
    })(),
    score: { unit: 'time', better: 'min' },
    daily: true,
    zen: { hide: ['t'] },
    undo: true,
    hints: true,
    bestLabel: (rec) => { const v = rec.get('stat:wins', 0); return v ? T(v + ' solved', v + ' opgelost') : null; },
    controls: [
      { keys: 'Arrows', pad: 'dpad', touch: T('Drag from the start', 'Sleep vanaf de start'), do: T('Draw the line (back along it to undo)', 'Lijn trekken (terug erover om te wissen)') },
      { keys: 'Backspace', pad: 'X', touch: T('Tap a square of the line', 'Tik op een vakje van de lijn'), do: T('Take back to that square', 'Terug tot dat vakje') },
      { keys: 'Esc', touch: T('Tap the start', 'Tik op de start'), do: T('Start again', 'Opnieuw beginnen') },
    ],
    help: T(`<p>Draw <b>one line</b> that starts on the yellow square and passes through <b>every open square exactly once</b>. Dark squares are holes: the line goes around them.</p>
      <ul><li>Drag from the start, or from the end of your line, to the next square (up, down, left or right).</li>
      <li>Drag back along the line to take it back, or tap a square of the line to cut it there. Tap the start to begin again.</li>
      <li>Every board has a solution, but any line that fills the board counts.</li></ul>
      <p>On a keyboard the arrow keys draw; moving back onto the line takes a step back. A <b>hint</b> draws a few squares of a line that works. In the <b>levels</b> the boards grow from 5×5 to 8×8; without hints and quick gives three stars.</p>`,
    `<p>Trek <b>één lijn</b> die op het gele vakje begint en door <b>elk open vakje precies één keer</b> gaat. Donkere vakjes zijn gaten: daar gaat de lijn omheen.</p>
      <ul><li>Sleep vanaf de start, of vanaf het eind van je lijn, naar het volgende vakje (boven, onder, links of rechts).</li>
      <li>Sleep terug over de lijn om hem in te korten, of tik op een vakje van de lijn om hem daar af te knippen. Tik op de start om opnieuw te beginnen.</li>
      <li>Elk bord heeft een oplossing, maar elke lijn die het bord vult telt.</li></ul>
      <p>Op een toetsenbord tekenen de pijltjes; terug op de lijn zet een stap terug. Een <b>hint</b> tekent een paar vakjes van een lijn die werkt. In de <b>levels</b> groeit het bord van 5×5 naar 8×8; zonder hints en snel geeft drie sterren.</p>`),
    tutorial: {
      options: { size: 5, holes: 2 },
      seed: 2026,
      steps: [
        { target: '.os-start', text: T('Your line starts on the yellow square.', 'Je lijn begint op het gele vakje.') },
        { target: '.os-board', waitFor: 'drawn', text: T('Drag from it to the next squares. The line must pass every open square once.', 'Sleep ervandaan naar de volgende vakjes. De lijn moet elk open vakje één keer halen.') },
        { target: '.os-board', waitFor: 'back', text: T('Drag back along your line to take a step back.', 'Sleep terug over je lijn om een stap terug te zetten.') },
        { target: '.g-bar', text: T('You win when every open square is on the line. Stuck? Ask for a hint. Now fill the board!', 'Je wint als elk open vakje op de lijn ligt. Vast? Vraag een hint. Vul nu het bord!') },
      ],
    },
    levels: {
      count: LEVELS.length,
      get: (k) => strokeLevel(LEVELS[k - 1]),
      endless: (k) => strokeLevel(endlessLevel(k)),
      worlds: [[T('Doodles', 'Krabbels'), 1], [T('Trails', 'Paadjes'), 16], [T('Mazes', 'Doolhoven'), 31], [T('Labyrinth', 'Labyrint'), 46]],
    },
    achievements: [
      { id: 'clean', name: T('Clean line', 'Strakke lijn'), desc: T('Solve an 8×8 board without a hint and without taking anything back.', 'Los een bord van 8×8 op zonder hint en zonder iets terug te nemen.'), icon: 'starFill', test: (e) => e.win && !e.hints && e.data && e.data.n >= 8 && e.data.backs === 0 },
      { id: 'quick', name: T('Quick pen', 'Vlotte pen'), desc: T('Solve a 7×7 or bigger board within 40 seconds.', 'Los een bord van 7×7 of groter op binnen 40 seconden.'), icon: 'bolt', test: (e) => e.win && e.data && e.data.n >= 7 && e.score < 40 },
      { id: 'w30', name: T('Pathfinder', 'Padvinder'), desc: T('Solve 30 boards.', 'Los 30 borden op.'), icon: 'trophy', test: () => App.records('one-stroke').get('stat:wins', 0) >= 30 },
    ],
    tune: TUNE,
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const lockedOpt = (k) => ctx.locked && k in (ctx.session.options || {});
      // the size comes from a fixed list (not the option's own value), so nothing from outside reaches the SVG markup
      const SIDES = [4, 5, 6, 7, 8, 9];
      const n = SIDES[SIDES.indexOf(+ctx.option('size', 6))] || 6;
      const N = n * n;
      const tk = [ctx.tune('holes'), ctx.tune('wind')].join();

      /* ---------- the board: resume a saved one of the same size, otherwise generate one from the seed ---------- */
      const st = !isLevel && !ctx.locked ? ctx.load() : null;
      const resume = !!st && st.v === 1 && st.n === n && st.tk === tk && Array.isArray(st.hole) && st.hole.length === N && Array.isArray(st.sol) && Array.isArray(st.path);
      let B;
      if (resume) B = { n, hole: Uint8Array.from(st.hole), sol: st.sol };
      else {
        const holes = lockedOpt('holes') ? ctx.option('holes', 0) : Math.round(N * ctx.tune('holes'));
        B = generate(n, holes, ctx.rng, lockedOpt('holes') ? 30 : ctx.tune('wind'));
      }
      const hole = B.hole, sol = B.sol, open = sol.length, start = sol[0];
      let path = resume && st.path[0] === start ? st.path.filter((x) => x >= 0 && x < N && !hole[x]) : [start];
      let hints = resume ? st.hints | 0 : 0, backs = resume ? st.backs | 0 : 0, done = false, history = [], hintCells = [], plan = null;
      const adjacent = (a, b) => Math.abs(((a / n) | 0) - ((b / n) | 0)) + Math.abs((a % n) - (b % n)) === 1;

      /* ---------- view ---------- */
      const NS = 'http://www.w3.org/2000/svg';
      const ctr = (i) => [(i % n) + 0.5, ((i / n) | 0) + 0.5];
      // built with DOM calls, not markup: no value (saved game, shared board, option) is ever parsed as HTML
      const el = (tag, attrs, parent) => {
        const e = document.createElementNS(NS, tag);
        for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
        if (parent) parent.appendChild(e);
        return e;
      };
      const [sx, sy] = ctr(start), [ex, ey] = ctr(sol[sol.length - 1]);
      const svg = el('svg', { viewBox: `0 0 ${n} ${n}`, role: 'img' });
      const gGrid = el('g', {}, svg);
      for (let i = 0; i < N; i++) {
        const x = i % n, y = (i / n) | 0;
        if (hole[i]) {
          el('rect', { class: 'os-hole', x: x + 0.07, y: y + 0.07, width: '.86', height: '.86', rx: '.16' }, gGrid);
          el('path', { class: 'os-hole-gl', d: `M${x + 0.25} ${y + 0.22}h.3` }, gGrid);
        } else el('rect', { class: 'os-cell', x: x + 0.05, y: y + 0.05, width: '.9', height: '.9', rx: '.14' }, gGrid);
      }
      el('g', { class: 'os-fills' }, svg);
      el('rect', { class: 'os-end', x: ex - 0.36, y: ey - 0.36, width: '.72', height: '.72', rx: '.14' }, svg);
      el('g', { class: 'os-paths' }, svg);
      const gStart = el('g', { class: 'os-start' }, svg);
      el('circle', { cx: sx, cy: sy + 0.04, r: '.32', fill: '#231F2A' }, gStart);
      el('circle', { cx: sx, cy: sy, r: '.32', fill: '#F2C641' }, gStart);
      el('text', { x: sx, y: sy + 0.01 }, gStart).textContent = T('GO', 'GA');
      el('circle', { class: 'os-head', r: '.17' }, svg);
      el('g', { class: 'os-fx' }, svg);
      const gFills = svg.querySelector('.os-fills'), gPaths = svg.querySelector('.os-paths'), headEl = svg.querySelector('.os-head'), endEl = svg.querySelector('.os-end'), gFx = svg.querySelector('.os-fx');
      const board = h('div', { class: 'os-board', tabindex: '0', 'aria-label': T('Board: draw one line through every open square', 'Bord: trek één lijn door elk open vakje') }, svg);
      const bar = ctx.bar([
        { key: 'f', label: T('Filled', 'Gevuld'), value: '1/' + open, hl: true },
        { key: 'b', label: T('Board', 'Bord'), value: n + '×' + n },
        { key: 't', label: T('Time', 'Tijd'), value: '0:00' },
      ]);
      const timer = ctx.timer((s) => bar.set('t', ctx.fmtTime(s)));

      function render() {
        gFills.replaceChildren();
        path.forEach((x, i) => {
          el('rect', { class: 'os-fill', x: (x % n) + 0.05, y: ((x / n) | 0) + 0.05, width: '.9', height: '.9', rx: '.14' }, gFills)
            .style.setProperty('--d', (i * 0.015).toFixed(3) + 's');
        });
        gPaths.replaceChildren();
        if (path.length > 1) {
          const pts = path.map((x) => ctr(x).join(',')).join(' ');
          el('polyline', { class: 'os-out', points: pts }, gPaths);
          el('polyline', { class: 'os-line', points: pts }, gPaths);
        }
        if (hintCells.length) el('polyline', { class: 'os-hintl', points: [path[path.length - 1], ...hintCells].map((x) => ctr(x).join(',')).join(' ') }, gPaths);
        const [hx, hy] = ctr(path[path.length - 1]);
        headEl.setAttribute('cx', hx); headEl.setAttribute('cy', hy);
        headEl.style.display = path.length > 1 ? '' : 'none';
        endEl.style.display = ctx.tune('end') ? '' : 'none';
        bar.set('f', path.length + '/' + open);
        svg.setAttribute('aria-label', T(`${path.length} of ${open} squares on the line.`, `${path.length} van de ${open} vakjes op de lijn.`));
      }
      function ring(x) {
        const [cx, cy] = ctr(x);
        const el = document.createElementNS(NS, 'circle');
        el.setAttribute('class', 'os-ring'); el.setAttribute('cx', cx); el.setAttribute('cy', cy); el.setAttribute('r', '.3');
        gFx.appendChild(el);
        ctx.timeout(() => el.remove(), 550);
      }

      /* ---------- drawing ---------- */
      const snap = () => path.join();
      function remember(before) {
        if (before === snap()) return;
        history.push(before);
        if (history.length > 300) history.shift();
        ctx.canUndo(!done && history.length > 0);
        save();
      }
      function save() { if (!isLevel && !ctx.locked && !done) ctx.save({ v: 1, n, tk, hole: Array.from(hole), sol, path, hints, backs }); }
      /** One step of the head towards square y: forward onto a free square, or back onto the square before. */
      function step(y) {
        const hd = path[path.length - 1];
        if (y < 0 || y >= N || hole[y] || !adjacent(hd, y)) return false;
        if (path.length > 1 && path[path.length - 2] === y) {
          path.pop(); backs++;
          ctx.tutorialStep('back');
          ctx.tone(330, 0.03, 'triangle', 0.025);
          return true;
        }
        if (path.includes(y)) return false;
        path.push(y);
        if (hintCells[0] === y) hintCells.shift(); else hintCells = [];
        ctx.tutorialStep('drawn');
        ctx.tone(NOTES[(path.length - 1) % NOTES.length], 0.05, 'triangle', 0.03);
        return true;
      }
      /** Walk the head towards square t one orthogonal step at a time (fast drags skip squares). */
      function toward(t) {
        let moved = false;
        for (let guard = 0; guard < 2 * n; guard++) {
          const hd = path[path.length - 1];
          if (hd === t) break;
          const dr = ((t / n) | 0) - ((hd / n) | 0), dc = (t % n) - (hd % n);
          const a = Math.abs(dr) >= Math.abs(dc) ? hd + Math.sign(dr) * n : hd + Math.sign(dc);
          if (!step(a)) {
            const b = Math.abs(dr) >= Math.abs(dc) ? (dc ? hd + Math.sign(dc) : -1) : (dr ? hd + Math.sign(dr) * n : -1);
            if (b < 0 || !step(b)) break;
          }
          moved = true;
        }
        if (moved) { timer.start(); render(); check(); }
        return moved;
      }
      function cutTo(x) {
        const i = path.indexOf(x);
        if (i < 0 || i === path.length - 1) return false;
        backs += path.length - 1 - i;
        path = path.slice(0, i + 1);
        hintCells = [];
        ctx.tutorialStep('back');
        ctx.tone(300, 0.05, 'triangle', 0.03);
        return true;
      }
      function check() {
        if (done || path.length < open) return;
        done = true;
        timer.stop();
        ctx.clearSave();
        ctx.canUndo(false);
        board.classList.add('won');
        ring(path[path.length - 1]);
        ctx.sfx.good();
        ctx.vibrate([15, 30, 15]);
        ctx.setStat('wins', ctx.stat('wins', 0) + 1);
        const time = timer.get();
        ctx.timeout(() => ctx.finish({
          win: true, score: time, hints,
          data: { n, open, time, backs },
          title: T('One stroke!', 'In één streep!'),
          text: hints ? T(`${open} squares in ${ctx.fmtTime(time)}, with ${hints} ${hints === 1 ? 'hint' : 'hints'}.`, `${open} vakjes in ${ctx.fmtTime(time)}, met ${hints} ${hints === 1 ? 'hint' : 'hints'}.`)
            : T(`${open} squares in ${ctx.fmtTime(time)}, all by yourself.`, `${open} vakjes in ${ctx.fmtTime(time)}, helemaal zelf.`),
          stats: [[T('Time', 'Tijd'), ctx.fmtTime(time)], [T('Squares', 'Vakjes'), open], [T('Steps back', 'Stappen terug'), backs], [T('Hints', 'Hints'), hints]],
        }), 900);
      }

      /* ---------- pointer ---------- */
      let pid = null, down = null;
      const cellAt = (e) => {
        const r = svg.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * n, y = ((e.clientY - r.top) / r.height) * n;
        if (x < 0 || y < 0 || x >= n || y >= n) return -1;
        return ((y | 0) * n) + (x | 0);
      };
      ctx.on(board, 'pointerdown', (e) => {
        if (pid !== null || done || (e.button != null && e.button > 0)) return;
        const cell = cellAt(e);
        if (cell < 0) return;
        e.preventDefault();
        const hd = path[path.length - 1];
        // from the head: draw on; from a square of the line: cut it there once the finger moves; next to the head: draw
        const mode = cell === hd ? 'draw' : path.includes(cell) ? 'cut' : adjacent(hd, cell) && !hole[cell] ? 'draw' : 'none';
        pid = e.pointerId;
        down = { cell, mode, moved: false, before: snap() };
        try { board.setPointerCapture(pid); } catch (_e) { /* not capturable (synthetic event) */ }
        if (mode === 'draw' && cell !== hd) down.moved = toward(cell);
      });
      ctx.on(board, 'pointermove', (e) => {
        if (e.pointerId !== pid || !down) return;
        const cell = cellAt(e);
        if (cell < 0 || cell === down.cell) return;
        if (down.mode === 'cut') { cutTo(down.cell); down.mode = 'draw'; down.moved = true; render(); }
        if (down.mode === 'draw' && toward(cell)) down.moved = true;
      });
      const up = (e) => {
        if (e.pointerId !== pid) return;
        pid = null;
        const d = down;
        down = null;
        if (!d || done) return;
        if (!d.moved) {
          // a tap: on the start begins again, on the line cuts it there
          if (d.cell === start && path.length > 1) { backs += path.length - 1; path = [start]; hintCells = []; ctx.tone(260, 0.06, 'triangle', 0.03); }
          else cutTo(d.cell);
          render();
        }
        remember(d.before);
      };
      ctx.on(board, 'pointerup', up);
      ctx.on(board, 'pointercancel', up);
      ctx.on(board, 'lostpointercapture', up);

      /* ---------- keyboard ---------- */
      const DIRS = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 };
      ctx.keys((e) => {
        if (done) return;
        if (e.target && e.target.closest && e.target.closest('button, a, input, select, .choice')) return;
        const d = DIRS[e.key];
        if (d != null) {
          e.preventDefault();
          const hd = path[path.length - 1], nx = hd + d;
          if (nx < 0 || nx >= N || !adjacent(hd, nx)) { ctx.sfx.bad(); return; }
          const before = snap();
          if (!step(nx)) { ctx.sfx.bad(); return; }
          timer.start();
          render();
          remember(before);
          check();
        } else if (e.key === 'Backspace' || e.key === 'x' || e.key === 'X') {
          if (path.length < 2) return;
          e.preventDefault();
          const before = snap();
          path.pop(); backs++; hintCells = [];
          render();
          remember(before);
        } else if (e.key === 'Escape' && path.length > 1) {
          e.preventDefault();
          const before = snap();
          backs += path.length - 1; path = [start]; hintCells = [];
          render();
          remember(before);
        }
      });

      /* ---------- undo and hint ---------- */
      ctx.onUndo(() => {
        if (done || !history.length) return;
        path = history.pop().split(',').map(Number);
        hintCells = [];
        ctx.canUndo(history.length > 0);
        save();
        render();
      });
      ctx.onHint(() => {
        if (done) return false;
        const before = snap();
        // the line so far follows a known solution (the stored one, or the one the last hint found): go on along it;
        // otherwise search for a way on from here; failing that, back to where the stored solution and the line part ways
        const along = (full) => path.length < full.length && path.every((x, i) => full[i] === x);
        let rest = null;
        if (along(sol)) rest = sol.slice(path.length);
        else if (plan && along(plan)) rest = plan.slice(path.length);
        else {
          rest = complete(n, hole, path, 20000);
          if (!rest) {
            let k = 0;
            while (k < path.length && path[k] === sol[k]) k++;
            path = path.slice(0, Math.max(1, k));
            rest = sol.slice(path.length);
            ctx.toast(T('That part was a dead end: the line goes back to where it still works.', 'Dat stuk liep dood: de lijn gaat terug naar waar hij nog werkt.'));
          }
        }
        plan = path.concat(rest);
        const add = rest.slice(0, ctx.tune('hint'));
        if (!add.length) return false;
        add.forEach((x) => path.push(x));
        hintCells = rest.slice(add.length, add.length + 2);
        hints++;
        timer.start();
        add.forEach((x, i) => ctx.timeout(() => ring(x), i * 90));
        ctx.tone(990, 0.08, 'sine', 0.04);
        render();
        remember(before);
        check();
        return true;
      });

      /* ---------- controls ---------- */
      const restartBtn = ctx.btn(T('Start again', 'Opnieuw'), () => {
        if (done || path.length < 2) return;
        const before = snap();
        backs += path.length - 1; path = [start]; hintCells = [];
        render(); remember(before);
      }, 'ghost os-again', 'erase');
      const newBtn = isLevel || ctx.locked ? null : ctx.btn(T('New board', 'Nieuw bord'), () => { ctx.clearSave(); ctx.restart(); }, 'ghost', 'restart');
      const sizeSeg = isLevel || ctx.locked ? null : ctx.optionSeg('size', SIZES, 6);
      root.append(bar, board, h('div', { class: 'g-row' }, sizeSeg, restartBtn, newBtn),
        h('div', { class: 'os-keys' }, T('Arrows draw · back onto the line steps back · Backspace undoes a step', 'Pijltjes tekenen · terug op de lijn zet een stap terug · Backspace haalt een stap weg')));
      ctx.canUndo(false);
      render();
    },
  });
})(window.App);
