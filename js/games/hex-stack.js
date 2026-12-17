/* Hex Stack: put stacks of coloured hex tiles on a honeycomb board. After every stack, the top tiles of the same colour
   slide over from neighbouring stacks onto each other; a top run of ten equal tiles clears for points. The board is
   full when no stack fits any more.
   The rules live in `lib` (no drawing), also what tests/hex-stack.spec.mjs checks through App.hexStack. The stacks you
   get come from their own generator seeded by ctx.rng, so daily challenges, duels and levels deal the same stacks. */
(function (App) {
  'use strict';
  const T = App.T;
  const INK = '#231F2A';
  const SQ3 = Math.sqrt(3);
  const KY = 0.76; // the board seen from above at an angle: hexagons are squashed to 76 % of their height

  /* ---------- colours: each one with its own symbol, so colour never carries meaning alone ---------- */
  const COLS = [
    { f: '#D6453D', d: '#A3302A', name: T('red', 'rood') },
    { f: '#3A78C9', d: '#2A5796', name: T('blue', 'blauw') },
    { f: '#F2C641', d: '#C49A22', name: T('yellow', 'geel') },
    { f: '#4E9F5E', d: '#377645', name: T('green', 'groen') },
    { f: '#7B5CC8', d: '#5A3F9A', name: T('purple', 'paars') },
    { f: '#EE8E33', d: '#B96620', name: T('orange', 'oranje') },
    { f: '#E0679A', d: '#AE4772', name: T('pink', 'roze') },
  ];
  const SYM_NAMES = [T('dot', 'stip'), T('triangle', 'driehoek'), T('square', 'vierkant'), T('diamond', 'ruit'), T('star', 'ster'), T('cross', 'kruis'), T('ring', 'ring')];

  /* ---------- the rules ---------- */
  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  const lib = {
    /** Every cell [q, r] of a hexagonal board with `R` rings around the middle (axial coordinates). */
    board(R) {
      const out = [];
      for (let q = -R; q <= R; q++) for (let r = -R; r <= R; r++) if (Math.abs(q + r) <= R) out.push([q, r]);
      return out;
    },
    /** For every cell the indexes of its neighbours. */
    neighbours(cells) {
      const at = new Map(cells.map(([q, r], i) => [q + ',' + r, i]));
      return cells.map(([q, r]) => DIRS.map(([dq, dr]) => at.get(q + dq + ',' + (r + dr))).filter((i) => i != null));
    },
    top: (s) => (s && s.length ? s[s.length - 1] : -1),
    /** How many equal tiles lie on top of a stack. */
    run(s) {
      if (!s || !s.length) return 0;
      const c = s[s.length - 1];
      let n = 0;
      for (let i = s.length - 1; i >= 0 && s[i] === c; i--) n++;
      return n;
    },
    /** After a stack lands on cell `start`: slide equal top tiles together and clear runs of `K` or more, until nothing
        changes. Changes `stacks` (null = a blocked cell, [] = empty) and returns what happened, in order:
        { t: 'move', from, to, n, c } and { t: 'clear', at, n, c, chain }.
        Where the tiles go: of the stacks with the same top colour, the one that is a single colour wins (so a mixed
        stack gets uncovered), then the one with the longest top run, then the stack just placed. */
    resolve(stacks, nb, start, K) {
      const ev = [], q = [start];
      let chain = 0, guard = 0;
      while (q.length && guard++ < 4000) {
        const x = q.shift(), s = stacks[x];
        if (!s || !s.length) continue;
        const c = s[s.length - 1];
        const grp = nb[x].filter((n) => stacks[n] && stacks[n].length && stacks[n][stacks[n].length - 1] === c);
        if (grp.length) {
          const rank = (i) => { const st = stacks[i], run = lib.run(st); return (run === st.length ? 1000 : 0) + run * 10 + (i === x ? 1 : 0); };
          let target = x;
          for (const i of grp) if (rank(i) > rank(target)) target = i;
          const srcs = target === x ? grp : [x];
          for (const from of srcs) {
            const st = stacks[from], n = lib.run(st);
            st.length -= n;
            for (let k = 0; k < n; k++) stacks[target].push(c);
            ev.push({ t: 'move', from, to: target, n, c });
          }
          for (const from of srcs) if (!q.includes(from)) q.push(from);
          q.unshift(target);
          continue;
        }
        const run = lib.run(s);
        if (run >= K) {
          s.length -= run;
          ev.push({ t: 'clear', at: x, n: run, c, chain: ++chain });
          q.unshift(x);
        }
      }
      return ev;
    },
    /** Points for a clear: one per tile, times its place in the chain of this placement. */
    points: (n, chain) => n * chain,
    /** A new stack: 2 to `tall` tiles in one to three runs of the first `cols` colours. */
    stack(rng, cols, tall) {
      const hgt = 2 + Math.floor(rng.next() ** 1.25 *(Math.max(2, tall) - 1));
      const roll = rng.next(), runs = Math.min(hgt, roll < 0.42 ? 1 : roll < 0.88 ? 2 : 3);
      const cuts = [];
      while (cuts.length < runs - 1) { const k = 1 + Math.floor(rng.next() * (hgt - 1)); if (!cuts.includes(k)) cuts.push(k); }
      cuts.sort((a, b) => a - b);
      const out = [];
      let c = Math.floor(rng.next() * cols), from = 0;
      for (const end of [...cuts, hgt]) {
        for (let i = from; i < end; i++) out.push(c);
        from = end;
        if (cols > 1) { let d = Math.floor(rng.next() * (cols - 1)); if (d >= c) d++; c = d; }
      }
      return out;
    },
    /** Colours in play in a free game: three at first, one more for every 30 tiles cleared, up to `max`. */
    colours: (cleared, max) => Math.max(2, Math.min(max, 3 + Math.floor(cleared / 30))),
    free: (stacks) => stacks.reduce((n, s) => n + (s && !s.length ? 1 : 0), 0),
  };
  App.hexStack = lib;

  /* ---------- levels: three worlds of ten, then endless ----------
     A goal (tiles to clear), the colours in play, blocked cells and stacks already on the board. Stars for the stacks
     you needed. The par comes from bots that play the real rules (about 3.3 stacks for every ten tiles, a little
     more with blocked cells); 3★ asks for a bit of planning, 2★ for a bit less. Six colours stay out: too tight on 19 cells. */
  function hsLevel(n, k) {
    let o;
    if (k) {
      const G = App.levels;
      o = { goal: Math.round(G.grow(k, 100, 170, 30) / 10) * 10, cols: 5, block: Math.round(G.grow(k, 1, 3, 30)), pre: Math.round(G.grow(k, 4, 7, 30)) };
    } else {
      const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
      if (w === 0) o = { goal: 20 + i * 5, cols: i < 4 ? 3 : 4, block: 0, pre: i < 3 ? 0 : Math.min(4, i - 2) };
      else if (w === 1) o = { goal: 50 + i * 4, cols: i < 6 ? 4 : 5, block: 1 + Math.floor(i / 5), pre: 3 + Math.floor(i / 4) };
      else o = { goal: 70 + i * 5, cols: 5, block: 1 + Math.floor(i / 4), pre: 4 + Math.floor(i / 3) };
    }
    const par = Math.ceil((o.goal / 10) * 3.4) + 2, p2 = Math.ceil(par * 1.35);
    return {
      options: o,
      goal: T(`Clear ${o.goal} tiles`, `Ruim ${o.goal} tegels op`),
      stars: (r) => { const u = (r.data && r.data.used) || 1e9; return u <= par ? 3 : u <= p2 ? 2 : 1; },
      starsText: T(`Stars: 3★ with ${par} stacks or fewer · 2★ with ${p2} or fewer`, `Sterren: 3★ met ${par} stapels of minder · 2★ met ${p2} of minder`),
    };
  }

  /* ---------- tune (docs/game-contract.md): levels keep the standard board ---------- */
  const TUNE = [
    { key: 'size', name: T('Board size', 'Bordgrootte'), desc: T('Rings of cells around the middle: 2 is 19 cells, 3 is 37.', 'Ringen vakjes rond het midden: 2 is 19 vakjes, 3 is 37.'), min: 2, max: 3, step: 1, def: 2, restart: true },
    { key: 'clear', name: T('Tiles to clear', 'Tegels om op te ruimen'), desc: T('How many equal tiles on top of a stack clear it.', 'Hoeveel gelijke tegels bovenop een stapel hem laten verdwijnen.'), min: 6, max: 12, step: 1, def: 10 },
    { key: 'cols', name: T('Most colours', 'Meeste kleuren'), desc: T('A new colour joins every 30 tiles, up to this many.', 'Elke 30 tegels komt er een kleur bij, tot zoveel.'), min: 4, max: 7, step: 1, def: 6 },
    { key: 'tall', name: T('Tallest new stack', 'Hoogste nieuwe stapel'), min: 3, max: 8, step: 1, def: 6 },
    { key: 'speed', name: T('Animation speed', 'Animatiesnelheid'), min: 0.5, max: 2.5, step: 0.1, def: 1, feel: true, fmt: (v) => Math.round(v * 100) + '%' },
  ];

  /* ---------- drawing ---------- */
  function hexPath(g, x, y, r, ky) {
    g.beginPath();
    for (let k = 0; k < 6; k++) { const a = (Math.PI / 3) * k; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * ky); }
    g.closePath();
  }
  /** The side of a tile: the front half of the hexagon pushed down by its thickness. */
  function sidePath(g, x, y, r, ky, t) {
    g.beginPath();
    for (let k = 0; k <= 3; k++) { const a = (Math.PI / 3) * k; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * ky); }
    for (let k = 3; k >= 0; k--) { const a = (Math.PI / 3) * k; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * ky + t); }
    g.closePath();
  }
  function symbol(g, k, x, y, s, ky, col) {
    g.save(); g.translate(x, y); g.scale(1, ky);
    g.fillStyle = col; g.strokeStyle = col; g.lineWidth = Math.max(1.2, s * 0.32); g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath();
    if (k === 0) { g.arc(0, 0, s * 0.62, 0, 7); g.fill(); }
    else if (k === 1) { g.moveTo(0, -s); g.lineTo(s * 0.95, s * 0.7); g.lineTo(-s * 0.95, s * 0.7); g.closePath(); g.fill(); }
    else if (k === 2) { g.rect(-s * 0.72, -s * 0.72, s * 1.44, s * 1.44); g.fill(); }
    else if (k === 3) { g.moveTo(0, -s); g.lineTo(s * 0.8, 0); g.lineTo(0, s); g.lineTo(-s * 0.8, 0); g.closePath(); g.fill(); }
    else if (k === 4) { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (Math.PI / 5) * i, rr = i % 2 ? s * 0.45 : s * 1.05; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); }
    else if (k === 5) { g.moveTo(-s * 0.75, -s * 0.75); g.lineTo(s * 0.75, s * 0.75); g.moveTo(s * 0.75, -s * 0.75); g.lineTo(-s * 0.75, s * 0.75); g.stroke(); }
    else { g.arc(0, 0, s * 0.7, 0, 7); g.stroke(); }
    g.restore();
  }
  /** One tile (top face and side), its symbol only when `top`. */
  function tile(g, c, x, y, r, t, ky, top) {
    const C = COLS[c], lw = Math.max(1.2, r * 0.05);
    sidePath(g, x, y, r, ky, t); g.fillStyle = C.d; g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
    hexPath(g, x, y, r, ky); g.fillStyle = C.f; g.fill(); g.stroke();
    if (top) {
      g.save(); hexPath(g, x, y, r, ky); g.clip();
      g.fillStyle = 'rgba(255, 255, 255, .22)'; g.beginPath(); g.ellipse(x - r * 0.25, y - r * ky * 0.45, r * 0.55, r * ky * 0.28, -0.2, 0, 7); g.fill();
      g.restore();
      symbol(g, c, x, y + r * ky * 0.06, r * 0.3, ky, 'rgba(35, 31, 42, .55)');
    }
  }
  /** A whole stack standing on (x, y): thinner tiles when it is tall, a small symbol where a run of a colour starts. */
  function drawStack(g, s, x, y, r, ky, maxH) {
    if (!s || !s.length) return y;
    const t = Math.min(r * 0.18, maxH / s.length);
    for (let i = 0; i < s.length; i++) {
      const yy = y - i * t;
      tile(g, s[i], x, yy, r, t, ky, i === s.length - 1);
      if (i < s.length - 1 && s[i + 1] !== s[i] && t >= 4.5) symbol(g, s[i], x, yy + r * ky + t / 2, Math.min(t * 0.4, 3), 1, 'rgba(255, 255, 255, .8)');
    }
    return y - (s.length - 1) * t;
  }

  const css = `
  .hs-wrap { max-width: min(440px, calc((100vh - 320px) * 360 / 560 + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px; background: var(--p-navy); box-shadow: 0 4px 0 var(--hs-sh); --hs-sh: var(--ill-shadow); user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .hs-wrap { --hs-sh: rgba(0, 0, 0, .6); }
  .hs-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; cursor: pointer; }
  .hs-hint { font-size: 13px; color: var(--muted); text-align: center; max-width: 380px; }
  .hs-live { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  `;

  App.register({
    id: 'hex-stack',
    name: T('Hex Stack', 'Zeshoekstapels'),
    cat: 'puzzle',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Place stacks of hex tiles so equal colours slide together, and clear ten of a kind.', 'Zet stapels zeshoektegels neer zodat gelijke kleuren naar elkaar schuiven, en ruim tien dezelfde op.'),
    tags: 'hexa sort stack hexagon tiles colours merge honeycomb zeshoek stapels tegels kleuren sorteren',
    icon: '<path d="M4 8l4-3h8l4 3-4 3H8z"/><path d="M4 8v3l4 3h8l4-3V8"/><path d="M4 14v3l4 3h8l4-3v-3"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#3A78C9" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="41.5" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<g stroke="#231F2A" stroke-width="2" stroke-linejoin="round">' +
      '<path d="M39 25l-7.5 7.1h-15L9 25v6l7.5 7.1h15L39 31z" fill="#A3302A"/><path d="M39 25l-7.5 7.1h-15L9 25l7.5-7.1h15z" fill="#D6453D"/>' +
      '<path d="M39 19l-7.5 7.1h-15L9 19v6l7.5 7.1h15L39 25z" fill="#377645"/><path d="M39 19l-7.5 7.1h-15L9 19l7.5-7.1h15z" fill="#4E9F5E"/>' +
      '<path d="M39 13l-7.5 7.1h-15L9 13v6l7.5 7.1h15L39 19z" fill="#C49A22"/><path d="M39 13l-7.5 7.1h-15L9 13l7.5-7.1h15z" fill="#F2C641"/></g>' +
      '<path d="M24 9.6l4 5.6h-8z" fill="rgba(35,31,42,.55)"/><path d="M14.5 11.5l2.6-2.2h4" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>',
    help: T(`<p>Drag one of the three stacks onto an empty cell of the board, or tap a stack and then a cell. When the top tile of the new stack has the same colour as the top of a neighbouring stack, those tiles <b>slide together</b>, and that can set off more slides around it.</p>
      <p>A stack with <b>10 equal tiles</b> on top clears them for points. Clears that follow from the same stack count double, triple and so on (a <b>chain</b>). Every colour has its own symbol.</p>
      <p>Place all three stacks to get three new ones. More colours join as you clear more tiles. The game is over when the board is full.</p>
      <h3>Levels</h3><p>Clear a number of tiles on boards with blocked cells and stacks already in place. The fewer stacks you need, the more stars.</p>`,
    `<p>Sleep een van de drie stapels naar een leeg vakje van het bord, of tik op een stapel en daarna op een vakje. Heeft de bovenste tegel van de nieuwe stapel dezelfde kleur als de bovenkant van een stapel ernaast, dan <b>schuiven die tegels samen</b>, en dat kan er nog meer in gang zetten.</p>
      <p>Een stapel met <b>10 gelijke tegels</b> bovenop ruimt die op voor punten. Opruimingen die volgen uit dezelfde stapel tellen dubbel, driedubbel enzovoort (een <b>ketting</b>). Elke kleur heeft een eigen symbool.</p>
      <p>Zet alle drie de stapels neer om drie nieuwe te krijgen. Hoe meer tegels je opruimt, hoe meer kleuren erbij komen. Het spel is voorbij als het bord vol is.</p>
      <h3>Levels</h3><p>Ruim een aantal tegels op, op borden met geblokkeerde vakjes en stapels die er al staan. Hoe minder stapels je nodig hebt, hoe meer sterren.</p>`),
    controls: [
      { keys: ['1-3', 'X'], pad: 'X', touch: T('Tap a stack', 'Tik op een stapel'), do: T('Pick a stack', 'Kies een stapel') },
      { keys: 'Arrows', pad: 'dpad', touch: T('Drag it over the board', 'Sleep hem over het bord'), do: T('Choose a cell', 'Kies een vakje') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Let go, or tap a cell', 'Loslaten, of tik op een vakje'), do: T('Place the stack', 'Stapel neerzetten') },
    ],
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v != null ? T('Best ', 'Record ') + App.fmtNum(v) : null; },
    achievements: [
      { id: 'chain3', name: T('Domino', 'Domino'), desc: T('Clear three times with one stack.', 'Ruim drie keer op met één stapel.'), icon: 'bolt', test: (e) => e.data && e.data.chain >= 3 },
      { id: 'rainbow', name: T('All the colours', 'Alle kleuren'), desc: T('Play on until six colours are in play.', 'Speel door tot er zes kleuren meedoen.'), icon: 'starFill', test: (e) => e.mode !== 'level' && e.data && e.data.cols >= 6 },
      { id: 'p300', name: T('Tile tower', 'Tegeltoren'), desc: T('Score 300 points in one game.', 'Haal 300 punten in één spel.'), icon: 'trophy', test: (e) => e.mode !== 'level' && e.score >= 300 },
      { id: 'lv30', name: T('Honeycomb master', 'Meester van de raat'), desc: T('Pass level 30.', 'Haal level 30.'), icon: 'crown', test: (e) => e.mode === 'level' && e.win && e.level === 30 },
    ],
    levels: {
      count: 30,
      get: (n) => hsLevel(n),
      endless: (k, n) => hsLevel(n, k),
      worlds: [[T('First stacks', 'Eerste stapels'), 1], [T('Blocked cells', 'Geblokkeerd'), 11], [T('Full colours', 'Vol kleur'), 21]],
    },
    tune: TUNE,
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const L = lvl ? { goal: +ctx.option('goal', 30), cols: +ctx.option('cols', 4), block: +ctx.option('block', 0), pre: +ctx.option('pre', 0) } : null;
      const R = lvl ? 2 : ctx.tune('size');
      const clearK = () => (lvl ? 10 : ctx.tune('clear'));
      const tall = () => (lvl ? 6 : ctx.tune('tall'));
      const speed = () => ctx.tune('speed') * (App.reducedMotion() ? 3 : 1);
      const POS = lib.board(R), NB = lib.neighbours(POS), N = POS.length;
      const W = 360, H = 560;
      const S = R === 2 ? 42 : 30, CX = W / 2, CY = 82 + SQ3 * S * (R + 0.5) * KY;
      const RT = S * 0.86; // a tile's radius
      const thick = (n) => Math.min(RT * 0.18, 88 / Math.max(1, n)); // a tile's thickness in a stack of n (as drawStack)
      const cellXY = (i) => [CX + S * 1.5 * POS[i][0], CY + S * SQ3 * (POS[i][1] + POS[i][0] / 2) * KY];
      const TRAY_Y = 492, TRAY_X = [66, 180, 294], TR = 33; // tray stacks: where they stand and their tile radius
      const best = ctx.best('score') || 0;

      // the stacks come from their own generator, so animations and timing never change them
      let st = lvl ? null : ctx.load();
      const fresh = !st || !Array.isArray(st.stacks) || st.stacks.length !== N || !Array.isArray(st.tray) || st.tray.length !== 3 || typeof st.seed !== 'number';
      if (fresh) st = { seed: Math.floor(ctx.rng.next() * 4294967296), draws: 0, stacks: POS.map(() => []), tray: [null, null, null], score: 0, cleared: 0, used: 0, chain: 0, cols: 3 };
      const colsNow = () => (lvl ? L.cols : lib.colours(st.cleared, ctx.tune('cols')));
      if (fresh && lvl) {
        // blocked cells and stacks already in place, from the level's fixed rng; no two neighbours start with the same top
        const order = ctx.shuffle(ctx.range(N));
        let at = 0;
        for (let b = 0; b < L.block && at < N; at++) { const i = order[at]; if (POS[i][0] === 0 && POS[i][1] === 0) continue; st.stacks[i] = null; b++; }
        for (let p = 0; p < L.pre && at < N; at++) {
          const i = order[at];
          const s = lib.stack(ctx.rng, L.cols, 5);
          const near = NB[i].map((n) => lib.top(st.stacks[n]));
          if (near.includes(s[s.length - 1])) { let c = s[s.length - 1]; for (let k = 0; k < L.cols && near.includes(c); k++) c = (c + 1) % L.cols; for (let k = s.length - 1; k >= 0 && s[k] === s[s.length - 1]; k--) s[k] = c; }
          st.stacks[i] = s; p++;
        }
      }
      const disp = st.stacks.map((s) => (s ? s.slice() : null)); // what is drawn: catches up with st.stacks through the animation
      let over = false, sel = -1, cursor = -1, kbd = false, drag = null, hover = -1;

      /* ---------- the bar, the canvas and the text under it ---------- */
      const bar = lvl
        ? ctx.bar([{ key: 's', label: 'Score', value: 0, hl: true }, { key: 'g', label: T('Cleared', 'Opgeruimd'), value: '0/' + L.goal }, { key: 'u', label: T('Stacks', 'Stapels'), value: 0 }])
        : ctx.bar([{ key: 's', label: 'Score', value: 0, hl: true }, { key: 'c', label: T('Colours', 'Kleuren'), value: 3 }, { key: 'b', label: T('Best', 'Record'), value: best ? App.fmtNum(best) : '–' }]);
      root.appendChild(bar);
      const { wrap, cv, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('hs-wrap');
      cv.setAttribute('role', 'img');
      cv.setAttribute('aria-label', T('A honeycomb board with stacks of hex tiles, and three stacks to place below it', 'Een honingraatbord met stapels zeshoektegels, en daaronder drie stapels om neer te zetten'));
      const live = h('div', { class: 'hs-live', 'aria-live': 'polite' });
      const newBtn = lvl ? ctx.btn(T('Start over', 'Opnieuw'), () => { if (!over) ctx.restart(); }, 'ghost', 'restart')
        : ctx.btn(T('New game', 'Nieuw spel'), () => { if (st.score && !over) end(T('Stopped', 'Gestopt')); else { ctx.clearSave(); ctx.restart(); } }, 'ghost', 'restart');
      root.append(live, h('div', { class: 'g-row' }, newBtn),
        h('div', { class: 'hs-hint' }, T('Drag a stack onto the board, or tap a stack and then a cell. Keys: 1–3 and the arrows, Enter places.', 'Sleep een stapel naar het bord, of tik een stapel en daarna een vakje. Toetsen: 1–3 en de pijltjes, Enter zet neer.')));

      const describe = (s) => {
        if (!s || !s.length) return T('empty', 'leeg');
        const runs = [];
        for (let i = s.length - 1; i >= 0;) { const c = s[i]; let n = 0; while (i >= 0 && s[i] === c) { n++; i--; } runs.push(n + ' ' + COLS[c].name + ' ' + SYM_NAMES[c]); }
        return runs.join(T(', then ', ', dan '));
      };
      function update() {
        bar.set('s', App.fmtNum(st.score));
        if (lvl) { bar.set('g', Math.min(st.cleared, L.goal) + '/' + L.goal); bar.set('u', st.used); }
        else { bar.set('c', colsNow()); if (st.score > best) bar.set('b', App.fmtNum(st.score)); }
      }
      function refill() {
        // every set of three from its own generator (the seed and the set's number), so a resumed game goes on the same
        const cols = colsNow(), gen = App.makeRng((st.seed ^ Math.imul(st.draws + 1, 0x9e3779b1)) >>> 0);
        st.draws++;
        st.tray = [0, 1, 2].map(() => lib.stack(gen, cols, tall()));
      }
      const saveNow = () => { if (!lvl) ctx.save(st); };

      /* ---------- placing and the animation of what follows ---------- */
      const queue = []; // events still to show
      let ev = null, evT = 0;
      const flying = [], parts = [], floats = [];
      let pseed = 11; // effects only, never ctx.rng
      const prand = () => (pseed = (pseed * 16807) % 2147483647) / 2147483647;
      const busy = () => !!ev || queue.length > 0 || flying.length > 0;
      let settle = false; // a stack was placed: check the board once everything has moved

      function place(slot, cell) {
        const s = st.tray[slot];
        if (over || busy() || !s || cell < 0 || !st.stacks[cell] || st.stacks[cell].length) return false;
        st.tray[slot] = null; sel = -1; drag = null; hover = -1;
        st.stacks[cell] = s.slice(); disp[cell] = s.slice();
        st.used++;
        ctx.tone(260 + s.length * 30, 0.06, 'triangle', 0.05); ctx.vibrate(8);
        const events = lib.resolve(st.stacks, NB, cell, clearK());
        let chain = 0;
        for (const e of events) {
          if (e.t !== 'clear') continue;
          chain = e.chain;
          const pts = lib.points(e.n, e.chain);
          st.score += pts; st.cleared += e.n; e.pts = pts;
        }
        st.chain = Math.max(st.chain, chain);
        st.cols = Math.max(st.cols, colsNow());
        if (st.tray.every((x) => !x)) refill();
        queue.push(...events);
        settle = true;
        update(); saveNow();
        ctx.tutorialStep('place');
        say();
        return true;
      }
      function nextEvent() {
        ev = queue.shift() || null; evT = 0;
        if (!ev) return;
        ev.done = 0;
        if (ev.t === 'clear') {
          ctx.tone(520 + ev.chain * 120, 0.12, 'triangle', 0.06); ctx.timeout(() => ctx.tone(780 + ev.chain * 120, 0.14, 'triangle', 0.05), 90);
          ctx.vibrate(ev.chain > 1 ? [12, 30, 12] : 14);
          const [x, y] = cellXY(ev.at);
          floats.push({ x, y: y - 50, text: '+' + ev.pts + (ev.chain > 1 ? '  ×' + ev.chain : ''), t: 0 });
        }
      }
      function afterAll() {
        // the animation caught up: make sure what is drawn is exactly the board
        st.stacks.forEach((s, i) => { disp[i] = s ? s.slice() : null; });
        if (lvl && st.cleared >= L.goal) { over = true; ctx.timeout(() => end(T('Goal reached', 'Doel gehaald'), true), 500); return; }
        if (st.tray.some(Boolean) && lib.free(st.stacks) === 0) { over = true; ctx.sfx.bad(); ctx.timeout(() => end(T('The board is full', 'Het bord is vol'), false), 900); }
      }
      function stepAnim(dt) {
        const sp = speed();
        if (!ev && queue.length) nextEvent();
        if (ev && ev.t === 'move') {
          evT += dt * sp;
          const stag = 0.06, fly = 0.3;
          while (ev.done < ev.n && evT >= ev.done * stag) {
            const c = disp[ev.from].pop();
            const [x0, y0] = cellXY(ev.from), [x1, y1] = cellXY(ev.to);
            const t0 = thick(disp[ev.from].length + 1), t1 = thick(disp[ev.to].length + 1);
            flying.push({ c: c == null ? ev.c : c, x0, y0: y0 - disp[ev.from].length * t0, x1, y1: y1 - disp[ev.to].length * t1, to: ev.to, t: 0, dur: fly, flip: Math.atan2(y1 - y0, x1 - x0) });
            ev.done++;
            ctx.tone(500 + ev.done * 25, 0.03, 'sine', 0.015);
          }
          if (ev.done >= ev.n && !flying.some((f) => f.to === ev.to)) ev = null;
        } else if (ev && ev.t === 'clear') {
          evT += dt * sp;
          const stag = 0.035;
          while (ev.done < ev.n && evT >= ev.done * stag) {
            const c = disp[ev.at].pop();
            const [x, y] = cellXY(ev.at), t = thick(disp[ev.at].length + 1);
            for (let k = 0; k < 3; k++) parts.push({ c: c == null ? ev.c : c, x: x + (prand() - 0.5) * RT, y: y - disp[ev.at].length * t, vx: (prand() - 0.5) * 160, vy: -120 - prand() * 160, a: prand() * 6, va: (prand() - 0.5) * 10, t: 0 });
            ev.done++;
          }
          if (ev.done >= ev.n && evT >= ev.n * stag + 0.15) ev = null;
        }
        for (let i = flying.length - 1; i >= 0; i--) {
          const f = flying[i];
          f.t += dt * sp;
          if (f.t >= f.dur) { disp[f.to].push(f.c); flying.splice(i, 1); }
        }
        for (const p of parts) { p.t += dt; p.vy += 700 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; }
        while (parts.length && parts[0].t > 0.8) parts.shift();
        for (const f of floats) f.t += dt;
        while (floats.length && floats[0].t > 1.1) floats.shift();
        if (settle && !busy()) { settle = false; if (!over) afterAll(); }
      }

      function end(title, won) {
        over = true;
        const data = { cleared: st.cleared, used: st.used, chain: st.chain, cols: st.cols };
        const stats = [['Score', App.fmtNum(st.score)], [T('Tiles cleared', 'Tegels opgeruimd'), st.cleared], [T('Stacks placed', 'Stapels geplaatst'), st.used]];
        if (lvl) {
          if (!won) ctx.sfx.lose();
          ctx.finish({
            win: !!won, score: st.score, data, stats, title,
            text: won ? T(`You did it with ${st.used} stacks.`, `Gelukt met ${st.used} stapels.`) : T(`${Math.max(0, L.goal - st.cleared)} tiles still to go.`, `Nog ${Math.max(0, L.goal - st.cleared)} tegels te gaan.`),
          });
          return;
        }
        ctx.clearSave();
        ctx.setBest('score', st.score, 'max');
        if (title !== T('Stopped', 'Gestopt')) ctx.sfx.lose();
        ctx.finish({
          win: st.score > 0 ? true : undefined, score: st.score, data, stats,
          title: st.score > best && best ? T('New best', 'Nieuw record') : title,
          text: T(`You cleared ${st.cleared} tiles.`, `Je ruimde ${st.cleared} tegels op.`),
        });
      }

      /* ---------- input: pointer ---------- */
      const trayHit = (p) => { for (let i = 0; i < 3; i++) if (Math.abs(p.x - TRAY_X[i]) < 56 && p.y > TRAY_Y - 110 && p.y < TRAY_Y + 40) return i; return -1; };
      /** The empty cell nearest to a point (in board space), or -1 when none is close. */
      function cellAt(x, y, emptyOnly) {
        let bestI = -1, bd = Infinity;
        for (let i = 0; i < N; i++) {
          if (emptyOnly && (!st.stacks[i] || st.stacks[i].length)) continue;
          if (!st.stacks[i]) continue;
          const [cx, cy] = cellXY(i), d = Math.hypot(x - cx, (y - cy) / KY);
          if (d < bd) { bd = d; bestI = i; }
        }
        return bd < S * 0.95 ? bestI : -1;
      }
      ctx.on(cv, 'pointerdown', (e) => {
        if (over) return;
        const p = pt(e);
        kbd = false;
        const slot = trayHit(p);
        if (slot >= 0 && st.tray[slot]) {
          e.preventDefault();
          try { cv.setPointerCapture(e.pointerId); } catch (_) { /* not every browser */ }
          const lift = e.pointerType === 'mouse' ? 30 : 80;
          drag = { slot, id: e.pointerId, sx: p.x, sy: p.y, x: p.x, y: p.y, lift, moved: false };
          return;
        }
        if (sel >= 0) {
          const c = cellAt(p.x, p.y, false);
          if (c >= 0 && !place(sel, c)) nope();
        }
      });
      ctx.on(cv, 'pointermove', (e) => {
        const p = pt(e);
        if (drag && e.pointerId === drag.id) {
          drag.x = p.x; drag.y = p.y;
          if (Math.hypot(p.x - drag.sx, p.y - drag.sy) > 8) drag.moved = true;
          hover = drag.moved ? cellAt(p.x, p.y - drag.lift, true) : -1;
        } else if (sel >= 0 && e.pointerType === 'mouse') hover = cellAt(p.x, p.y, true);
      });
      const up = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag; drag = null;
        if (!d.moved) { pick(sel === d.slot ? -1 : d.slot); return; }
        const c = hover; hover = -1;
        if (c < 0 || !place(d.slot, c)) ctx.sfx.soft();
      };
      ctx.on(cv, 'pointerup', up);
      ctx.on(cv, 'pointercancel', () => { drag = null; hover = -1; });
      ctx.on(cv, 'pointerleave', () => { if (!drag) hover = -1; });
      function nope() { ctx.sfx.soft(); }
      function pick(i) {
        if (i >= 0 && !st.tray[i]) return;
        sel = i;
        if (i >= 0) { ctx.sfx.tap(); ctx.tutorialStep('select'); say(); }
      }
      function say() {
        const parts2 = [];
        if (sel >= 0 && st.tray[sel]) parts2.push(T(`Stack ${sel + 1}: `, `Stapel ${sel + 1}: `) + describe(st.tray[sel]));
        if (kbd && cursor >= 0) parts2.push(T('Cell: ', 'Vakje: ') + (st.stacks[cursor] ? describe(st.stacks[cursor]) : T('blocked', 'geblokkeerd')));
        live.textContent = parts2.join('. ');
      }

      /* ---------- input: keys and controller ---------- */
      const firstFree = () => { let c = st.stacks.findIndex((s) => s && !s.length); if (c < 0) c = st.stacks.findIndex(Boolean); return c; };
      const nextStack = () => { for (let k = 1; k <= 3; k++) { const j = ((sel < 0 ? -1 : sel) + k) % 3; if (st.tray[j]) { pick(j); return; } } };
      function moveCursor(dir) {
        if (cursor < 0) { cursor = firstFree(); return; }
        const [x0, y0] = cellXY(cursor);
        const [vx, vy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir];
        let bestI = -1, bs = Infinity;
        for (let i = 0; i < N; i++) {
          if (i === cursor || !st.stacks[i]) continue;
          const [x, y] = cellXY(i), dx = x - x0, dy = (y - y0) / KY, along = dx * vx + dy * vy;
          if (along <= 1) continue;
          const score = along + Math.abs(dx * vy - dy * vx) * 2.2;
          if (score < bs) { bs = score; bestI = i; }
        }
        if (bestI >= 0) cursor = bestI;
      }
      ctx.input.on((a) => {
        if (over) return false;
        const act = a.action;
        if (/^s[123]$/.test(act)) { kbd = true; pick(+act[1] - 1); if (cursor < 0) cursor = firstFree(); say(); return true; }
        if (act === 'secondary') { kbd = true; nextStack(); if (cursor < 0) cursor = firstFree(); say(); return true; }
        if (['up', 'down', 'left', 'right'].includes(act)) { kbd = true; moveCursor(act); if (sel < 0) nextStack(); say(); return true; }
        if (act === 'confirm') {
          kbd = true;
          if (sel < 0) { nextStack(); if (cursor < 0) cursor = firstFree(); say(); return true; }
          if (cursor < 0) cursor = firstFree();
          if (!place(sel, cursor)) nope();
          return true;
        }
        return false;
      }, { keys: { 1: 's1', 2: 's2', 3: 's3', x: 'secondary' } });

      /* ---------- drawing ---------- */
      const BG = (() => {
        const dpr = Math.min(3, devicePixelRatio || 1), c = document.createElement('canvas');
        c.width = W * dpr; c.height = H * dpr;
        const x = c.getContext('2d'); x.scale(dpr, dpr);
        const gr = x.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, '#2E4470'); gr.addColorStop(1, '#1D2A44');
        x.fillStyle = gr; x.fillRect(0, 0, W, H);
        x.fillStyle = 'rgba(255, 255, 255, .04)';
        for (let i = 0; i < 40; i++) { x.beginPath(); x.arc((i * 97) % W, (i * 53) % 400, 1 + (i % 3), 0, 7); x.fill(); }
        // the tray: a cream shelf
        x.fillStyle = 'rgba(0, 0, 0, .25)'; x.beginPath(); x.roundRect(10, 412, W - 20, 132, 16); x.fill();
        x.fillStyle = '#F6EBD3'; x.strokeStyle = INK; x.lineWidth = 2; x.beginPath(); x.roundRect(10, 406, W - 20, 132, 16); x.fill(); x.stroke();
        return c;
      })();
      function draw() {
        g.clearRect(0, 0, W, H);
        g.drawImage(BG, 0, 0, W, H);
        const tt = performance.now() / 1000;
        // the cells: blocked ones as stone, free ones as sockets
        for (let i = 0; i < N; i++) {
          const [x, y] = cellXY(i);
          if (!st.stacks[i] && !disp[i]) {
            sidePath(g, x, y, RT, KY, 6); g.fillStyle = '#56606E'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke();
            hexPath(g, x, y, RT, KY); g.fillStyle = '#8A93A0'; g.fill(); g.stroke();
            g.strokeStyle = 'rgba(35, 31, 42, .35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - RT * 0.35, y - RT * KY * 0.2); g.lineTo(x + RT * 0.1, y + RT * KY * 0.15); g.lineTo(x + RT * 0.35, y - RT * KY * 0.05); g.stroke();
            continue;
          }
          hexPath(g, x, y + 3, RT, KY); g.fillStyle = 'rgba(0, 0, 0, .28)'; g.fill();
          hexPath(g, x, y, RT, KY); g.fillStyle = '#3B5283'; g.fill(); g.strokeStyle = 'rgba(255, 255, 255, .18)'; g.lineWidth = 2; g.stroke();
          hexPath(g, x, y, RT * 0.62, KY); g.fillStyle = 'rgba(0, 0, 0, .12)'; g.fill();
        }
        // where a stack would go
        const tgt = drag && drag.moved ? hover : sel >= 0 && kbd ? cursor : sel >= 0 ? hover : -1;
        if (tgt >= 0) {
          const [x, y] = cellXY(tgt), ok = st.stacks[tgt] && !st.stacks[tgt].length;
          hexPath(g, x, y, RT + 3, KY); g.strokeStyle = ok ? '#F2C641' : '#F07A72'; g.lineWidth = 3.5; g.stroke();
        }
        // the stacks, back to front
        const order = ctx.range(N).sort((a, b) => cellXY(a)[1] - cellXY(b)[1]);
        for (const i of order) {
          const s = disp[i];
          if (!s || !s.length) continue;
          const [x, y] = cellXY(i);
          const topY = drawStack(g, s, x, y, RT, KY, 88);
          const run = lib.run(s);
          if (run > 1) badge(x + RT * 0.62, topY - RT * KY * 0.55, run, run >= clearK() - 2);
        }
        // the keyboard cursor on top, so it shows on a full cell too
        if (kbd && cursor >= 0) { const [x, y] = cellXY(cursor); hexPath(g, x, y, RT + 3, KY); g.strokeStyle = '#FBF6EA'; g.lineWidth = 2.5; g.setLineDash([5, 4]); g.stroke(); g.setLineDash([]); }
        // the ghost of the stack being placed
        if (tgt >= 0 && st.stacks[tgt] && !st.stacks[tgt].length) {
          const s = st.tray[drag ? drag.slot : sel];
          if (s) { const [x, y] = cellXY(tgt); g.globalAlpha = 0.35; drawStack(g, s, x, y, RT, KY, 88); g.globalAlpha = 1; }
        }
        // flying tiles: an arc with a flip
        for (const f of flying) {
          const p = Math.min(1, f.t / f.dur), e = p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p);
          const x = f.x0 + (f.x1 - f.x0) * e, y = f.y0 + (f.y1 - f.y0) * e - Math.sin(Math.PI * p) * 46;
          const ky = KY * Math.max(0.12, Math.abs(Math.cos(Math.PI * p)));
          tile(g, f.c, x, y, RT, RT * 0.18, ky, true);
        }
        for (const p of parts) {
          g.save(); g.globalAlpha = Math.max(0, 1 - p.t / 0.8); g.translate(p.x, p.y); g.rotate(p.a);
          hexPath(g, 0, 0, 7, 1); g.fillStyle = COLS[p.c].f; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
          g.restore();
        }
        // the tray
        for (let i = 0; i < 3; i++) {
          const s = st.tray[i], x = TRAY_X[i];
          if (i === sel) { g.fillStyle = 'rgba(242, 198, 65, .35)'; g.strokeStyle = '#C49A22'; g.lineWidth = 2.5; g.beginPath(); g.roundRect(x - 52, 418, 104, 112, 12); g.fill(); g.stroke(); }
          g.fillStyle = 'rgba(35, 31, 42, .5)'; g.font = '800 11px system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top';
          g.fillText(String(i + 1), x - 46, 422);
          hexPath(g, x, TRAY_Y + 3, TR, KY); g.fillStyle = 'rgba(35, 31, 42, .14)'; g.fill();
          if (!s || (drag && drag.slot === i && drag.moved)) continue;
          const bob = i === sel && !App.reducedMotion() ? Math.sin(tt * 5) * 2 - 3 : 0;
          drawStack(g, s, x, TRAY_Y + bob, TR, KY, 62);
        }
        // the stack on the finger
        if (drag && drag.moved) {
          const s = st.tray[drag.slot];
          if (s) drawStack(g, s, drag.x, drag.y - drag.lift + 20, RT, KY, 88);
        }
        for (const f of floats) {
          const a = Math.max(0, 1 - f.t / 1.1);
          g.globalAlpha = a; g.font = '900 22px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.lineWidth = 5; g.strokeStyle = INK; g.strokeText(f.text, f.x, f.y - f.t * 40); g.fillStyle = '#F2C641'; g.fillText(f.text, f.x, f.y - f.t * 40);
          g.globalAlpha = 1;
        }
      }
      function badge(x, y, n, hot) {
        g.font = '900 12px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        const w = n >= 10 ? 22 : 17;
        g.fillStyle = hot ? '#F2C641' : '#FBF6EA'; g.strokeStyle = INK; g.lineWidth = 1.6;
        g.beginPath(); g.roundRect(x - w / 2, y - 8, w, 16, 8); g.fill(); g.stroke();
        g.fillStyle = INK; g.fillText(String(n), x, y + 0.5);
      }

      ctx.loop((dt) => { stepAnim(Math.min(dt, 0.05)); draw(); });

      if (fresh) refill();
      update(); saveNow(); say();
      if (st.tray.some(Boolean) && lib.free(st.stacks) === 0) { over = true; ctx.timeout(() => end(T('The board is full', 'Het bord is vol'), false), 300); }
    },
  });
})(window.App);
