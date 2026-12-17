/* Arrow Out: a grid of blocks, each with an arrow. Tap a block and it slides out of the board in the direction of its
   arrow, but only when nothing stands between it and the edge; otherwise it bumps into the block in its way and you
   lose a life. Clear the whole board. A puzzle is built backwards: blocks are placed one by one, each with an arrow
   whose path to the edge is clear of the blocks already placed, so taking them away in the reverse order always works
   (and taking away a free block never blocks another, so any free block is a safe move). See docs/game-contract.md for
   the contract and all ctx functions. */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- the board ----------
     g[i]: -1 empty, -2 stone (never moves), 0..3 a block with its arrow up, right, down, left. */
  const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];
  const STONE = -2, EMPTY = -1;
  /** The first blocked cell from cell i in direction d (its index), or -1 when the way to the edge is clear; also the
      number of free cells before it. */
  function ray(g, C, R, i, d) {
    let r = ((i / C) | 0) + DR[d], c = (i % C) + DC[d], free = 0;
    while (r >= 0 && c >= 0 && r < R && c < C) {
      const j = r * C + c;
      if (g[j] !== EMPTY) return { hit: j, free };
      free++; r += DR[d]; c += DC[d];
    }
    return { hit: -1, free };
  }
  /** Builds a board backwards. Each block gets an arrow with a clear way out among the blocks placed before it; longer
      ways are preferred, so later blocks are more likely to end up in the way and the order matters. */
  function generate(rng, C, R, fill, stones) {
    const N = C * R, g = new Array(N).fill(EMPTY);
    const cells = rng.shuffle(Array.from({ length: N }, (_, i) => i));
    let s = 0;
    for (const i of cells) {
      if (s >= stones) break;
      const r = (i / C) | 0, c = i % C;
      if (r === 0 || c === 0 || r === R - 1 || c === C - 1) continue; // stones inside, so every edge cell can get out
      g[i] = STONE; s++;
    }
    const want = Math.max(2, Math.round((N - s) * fill));
    let placed = 0;
    for (const i of rng.shuffle(cells.slice())) {
      if (placed >= want) break;
      if (g[i] !== EMPTY) continue;
      const opts = [];
      let tot = 0;
      for (let d = 0; d < 4; d++) { const w = ray(g, C, R, i, d); if (w.hit < 0) { const wt = 1 + w.free * 1.5; opts.push([d, wt]); tot += wt; } }
      if (!opts.length) continue;
      let x = rng.next() * tot, k = 0;
      while (k < opts.length - 1 && (x -= opts[k][1]) >= 0) k++;
      g[i] = opts[k][0]; placed++;
    }
    return g;
  }
  const freeBlocks = (g, C, R) => g.map((d, i) => (d >= 0 && ray(g, C, R, i, d).hit < 0 ? i : -1)).filter((i) => i >= 0);

  /* ---------- difficulty, levels, tune ---------- */
  const LVL = { easy: [5, 5, 0.7, 0], normal: [6, 7, 0.8, 0], hard: [7, 8, 0.86, 2], expert: [8, 9, 0.9, 4] }; // cols, rows, fill, stones
  const LVL_SEG = [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')], ['expert', T('Expert', 'Expert')]];
  const LEVELS = (() => {
    const out = [];
    for (let k = 0; k < 10; k++) out.push({ c: 4 + (k >= 4 ? 1 : 0), r: 4 + (k >= 2 ? 1 : 0) + (k >= 7 ? 1 : 0), fill: 0.55 + k * 0.02, stones: 0, lives: 3 });
    for (let k = 0; k < 10; k++) out.push({ c: 5, r: 6 + (k >= 5 ? 1 : 0), fill: 0.7 + k * 0.01, stones: 0, lives: 3 });
    for (let k = 0; k < 10; k++) out.push({ c: 6, r: 7, fill: 0.74 + k * 0.01, stones: k >= 5 ? 1 + (k >> 3) : 0, lives: 3 });
    for (let k = 0; k < 10; k++) out.push({ c: 6, r: 8, fill: 0.8 + k * 0.006, stones: 2 + (k >> 2), lives: 3 });
    for (let k = 0; k < 10; k++) out.push({ c: 7, r: 8 + (k >= 5 ? 1 : 0), fill: 0.83 + k * 0.006, stones: 3, lives: k % 5 === 4 ? 2 : 3 });
    for (let k = 0; k < 10; k++) out.push({ c: 8, r: 9 + (k >= 5 ? 1 : 0), fill: 0.86 + k * 0.006, stones: 3 + (k >> 2), lives: k % 3 === 2 ? 1 : 2 });
    return out;
  })();
  /* Endless levels (after the fixed 60): 8 columns, rows from 9 towards 11, the board filling up from 88% towards 96%,
     three to six stones in turn, and every fifth level a single life. */
  function endlessLevel(k) {
    const G = App.levels;
    return { c: 8, r: Math.round(G.grow(k, 9, 11.4, 30)), fill: Math.round(G.grow(k, 0.88, 0.96, 30) * 100) / 100, stones: 3 + (k % 4), lives: k % 5 === 0 ? 1 : 2 };
  }
  function arrowLevel(L) {
    return {
      options: { c: L.c, r: L.r, fill: L.fill, stones: L.stones, lives: L.lives },
      goal: L.lives === 1 ? T(`Clear a ${L.c}×${L.r} board without a single bump`, `Maak een bord van ${L.c}×${L.r} leeg zonder één keer te botsen`) : T(`Clear a ${L.c}×${L.r} board with ${L.lives} lives`, `Maak een bord van ${L.c}×${L.r} leeg met ${L.lives} levens`),
      stars: (r) => (!r.win ? 0 : !r.data ? 1 : r.data.bumps === 0 && !r.hints ? 3 : r.data.bumps <= 1 ? 2 : 1),
      starsText: T('3★ without a bump or a hint · 2★ with one bump', '3★ zonder botsing of hint · 2★ met één botsing'),
    };
  }
  const TUNE = [
    { key: 'size', name: T('Board size', 'Bordgrootte'), desc: T('Rows and columns more or fewer than the difficulty.', 'Rijen en kolommen meer of minder dan de moeilijkheid.'), min: -2, max: 2, step: 1, def: 0, restart: true, fmt: (v) => (v > 0 ? '+' + v : String(v)) },
    { key: 'dense', name: T('Crowding', 'Drukte'), desc: T('How full the board is, compared with the difficulty.', 'Hoe vol het bord is, vergeleken met de moeilijkheid.'), min: 0.5, max: 1.2, step: 0.05, def: 1, restart: true, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'stones', name: T('Extra stones', 'Extra stenen'), desc: T('Stones that never move, on top of the difficulty’s.', 'Stenen die nooit bewegen, bovenop die van de moeilijkheid.'), min: 0, max: 8, step: 1, def: 0, restart: true },
    { key: 'lives', name: T('Lives', 'Levens'), desc: T('How many bumps you may make before the round is lost.', 'Hoe vaak je mag botsen voor de ronde verloren is.'), min: 1, max: 9, step: 1, def: 3, restart: true },
    { key: 'pen', name: T('Bump penalty', 'Botsstraf'), desc: T('Seconds added to your time for each bump and hint.', 'Seconden die elke botsing en hint bij je tijd optellen.'), min: 0, max: 30, step: 1, def: 10, fmt: (v) => v + ' s' },
    { key: 'speed', name: T('Slide speed', 'Schuifsnelheid'), desc: T('How fast a block flies off the board.', 'Hoe snel een blok van het bord vliegt.'), min: 0.5, max: 2, step: 0.1, def: 1, feel: true, fmt: (v) => Math.round(v * 100) + '%' },
  ];

  /* ---------- look ---------- */
  const K = '#231F2A';
  const DNAME = [T('up', 'omhoog'), T('right', 'rechts'), T('down', 'omlaag'), T('left', 'links')];
  const ARROW = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 7L33 21H25V33H15V21H7Z" fill="#FBF6EA" stroke="${K}" stroke-width="2.6" stroke-linejoin="round"/><path d="M18 26v4" stroke="rgba(35,31,42,.25)" stroke-width="2.2" stroke-linecap="round"/></svg>`;
  const css = `
  .ao { display: flex; flex-direction: column; align-items: center; gap: 10px; width: 100%; }
  .ao-board { --ao-sh: var(--ill-shadow); width: min(100%, var(--ao-w)); box-sizing: border-box; padding: clamp(6px, 2vw, 10px); border: 2px solid var(--ill-ink); border-radius: 16px;
    background: var(--p-navy); box-shadow: inset 0 -5px 0 rgba(0, 0, 0, .3), 0 4px 0 var(--ao-sh); user-select: none; -webkit-user-select: none; touch-action: manipulation; }
  [data-theme="dark"] .ao-board { --ao-sh: rgba(0, 0, 0, .55); }
  .ao-grid { --gap: clamp(3px, 1vw, 5px); display: grid; gap: var(--gap); width: 100%; overflow: hidden; border-radius: 8px; padding: 2px; box-sizing: border-box; }
  .ao-c { all: unset; position: relative; box-sizing: border-box; aspect-ratio: 1; border-radius: 9px; background: color-mix(in srgb, var(--p-cream) 10%, var(--p-navy)); box-shadow: inset 0 2px 0 rgba(0, 0, 0, .3); cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .ao-c.stone { cursor: default; background: #7C7486; border: 2px solid var(--ill-ink); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .28), inset 0 2px 0 rgba(255, 255, 255, .25); }
  .ao-c.stone::before { content: ""; position: absolute; inset: 24% 30% 40% 22%; border-radius: 50%; background: rgba(255, 255, 255, .16); }
  .ao-c.stone::after { content: ""; position: absolute; left: 52%; top: 55%; width: 22%; height: 14%; border-radius: 50%; background: rgba(35, 31, 42, .25); }
  .ao-c:focus-visible { outline: none; }
  .ao-k { position: absolute; inset: 0; display: grid; place-items: center; box-sizing: border-box; border: 2px solid var(--ill-ink); border-radius: 9px; background: var(--bc);
    box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .22), inset 0 2px 0 rgba(255, 255, 255, .35); z-index: 1; will-change: transform; }
  .ao-k svg { width: 74%; height: 74%; transform: rotate(var(--rot)); }
  .ao-k[data-d="0"] { --bc: var(--p-blue); --rot: 0deg; }
  .ao-k[data-d="1"] { --bc: var(--p-orange); --rot: 90deg; }
  .ao-k[data-d="2"] { --bc: var(--p-green); --rot: 180deg; }
  .ao-k[data-d="3"] { --bc: var(--p-pink); --rot: 270deg; }
  .ao-k.fly { z-index: 3; }
  .ao-k.hit { animation: ao-hit .3s; }
  .ao-c.hx .ao-k { outline: 3px dashed var(--p-yellow); outline-offset: 2px; animation: ao-pulse 1s ease-in-out infinite; }
  .ao-board.done .ao-c { background: color-mix(in srgb, var(--p-yellow) 24%, var(--p-navy)); transition: background .4s; }
  .ao-legend { margin: 0; font-size: 12.5px; color: var(--muted); text-align: center; max-width: 440px; line-height: 1.4; }
  @keyframes ao-hit { 25% { transform: translateX(-3px) rotate(-3deg); } 75% { transform: translateX(3px) rotate(3deg); } }
  @keyframes ao-pulse { 50% { transform: scale(1.06); } }
  @media (prefers-reduced-motion: reduce) { .ao-k.hit, .ao-c.hx .ao-k { animation: none; } }
  `;

  App.register({
    id: 'arrow-out',
    name: T('Arrow Out', 'Pijlen weg'),
    cat: 'logic',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Tap the blocks out of the board along their arrows, in the right order, without bumping.', 'Tik de blokken langs hun pijl van het bord, in de goede volgorde, zonder te botsen.'),
    tags: 'arrows blocks clear order tap escape unblock pijlen blokken volgorde wegtikken',
    icon: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/><path d="M7 9V5.5M5.5 7L7 5.5 8.5 7"/><path d="M15.5 17h3.5M17.5 15.5L19 17l-1.5 1.5"/><path d="M13.5 7h7M18.5 5l2 2-2 2"/>',
    art: (function () {
      const O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
      return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#7B5CC8" ${O}/>` +
        '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
        '<ellipse cx="23" cy="41" rx="15" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
        `<rect x="7" y="23" width="15" height="15" rx="3.5" fill="#2E7D4A" ${O}/><rect x="7" y="20.5" width="15" height="15" rx="3.5" fill="#4E9F5E" ${O}/>` +
        `<path d="M14.5 32v-7M11.5 28l3 3 3-3" fill="none" stroke="#FBF6EA" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" transform="rotate(180 14.5 28)"/>` +
        `<rect x="18" y="11" width="18" height="18" rx="4" fill="#B5631D" ${O}/><rect x="18" y="8" width="18" height="18" rx="4" fill="#EE8E33" ${O}/>` +
        `<path d="M22 17h9M27.5 13l4 4-4 4" fill="none" stroke="#FBF6EA" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>` +
        '<path d="M21 10.8h5" stroke="rgba(255,255,255,.65)" stroke-width="1.6" stroke-linecap="round"/>' +
        `<path d="M38.5 13h4M39.5 17h4.5M38.5 21h4" stroke="${K}" stroke-width="2" stroke-linecap="round"/>`;
    })(),
    help: T(`<p>Every block has an arrow. <b>Tap</b> a block and it slides off the board in the direction of its arrow, but only if nothing is in its way. If another block (or a grey <b>stone</b>) is in the way, the block bumps into it and you <b>lose a life</b>.</p>
      <ul><li>Clear the whole board to win. Look first: which blocks have a free path to the edge?</li>
      <li>Taking a free block away never blocks anything else, so a free block is always a safe move.</li>
      <li>Your time counts, and every bump or hint adds a penalty to it.</li></ul>
      <p><b>Hint</b> marks a block that can go. In the <b>levels</b>, clear the board without a single bump for three stars.</p>`,
    `<p>Elk blok heeft een pijl. <b>Tik</b> op een blok en het schuift in de richting van zijn pijl van het bord, maar alleen als er niets in de weg staat. Staat er een ander blok (of een grijze <b>steen</b>) in de weg, dan botst het blok en <b>verlies je een leven</b>.</p>
      <ul><li>Maak het hele bord leeg om te winnen. Kijk eerst goed: welke blokken hebben een vrije weg naar de rand?</li>
      <li>Een vrij blok weghalen zet nooit iets anders vast, dus een vrij blok is altijd een veilige zet.</li>
      <li>Je tijd telt, en elke botsing of hint telt er een straf bij op.</li></ul>
      <p><b>Hint</b> wijst een blok aan dat weg kan. In de <b>levels</b> krijg je drie sterren als je het bord leegmaakt zonder één keer te botsen.</p>`),
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a block', 'Kies een blok') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a block', 'Tik op een blok'), do: T('Slide the block out', 'Blok wegschuiven') },
      { keys: 'H', pad: 'RB', touch: T('Tap the Hint button', 'Tik op Hint'), do: T('Hint', 'Hint') },
    ],
    tutorial: {
      options: { lvl: 'easy' },
      seed: 2026,
      steps: [
        { target: '.ao-board', text: T('Every block slides off the board in the direction of its arrow, as long as nothing is in its way.', 'Elk blok schuift in de richting van zijn pijl van het bord, zolang er niets in de weg staat.') },
        { target: '.ao-board', waitFor: 'out', text: T('Find a block with a clear path to the edge and tap it.', 'Zoek een blok met een vrije weg naar de rand en tik erop.') },
        { target: '.game-top', text: T('A block that bumps into another costs a life. Clear the whole board! Stuck? Hint marks a block that can go.', 'Een blok dat tegen een ander botst kost een leven. Maak het hele bord leeg! Vast? Hint wijst een blok aan dat weg kan.') },
      ],
    },
    score: { unit: 'time', better: 'min' },
    daily: true,
    zen: { hide: ['time', 'lives'] },
    hints: { cost: T('Adds time', 'Kost tijd') },
    tune: TUNE,
    css,
    bestLabel: (rec) => { const w = rec.get('stat:wins', 0); return w ? T(w + ' cleared', w + ' leeg') : null; },
    levels: {
      count: LEVELS.length,
      get: (k) => arrowLevel(LEVELS[k - 1]),
      endless: (k) => arrowLevel(endlessLevel(k)),
      worlds: [[T('First arrows', 'Eerste pijlen'), 1], [T('Crossroads', 'Kruispunt'), 11], [T('Stepping stones', 'Stapstenen'), 21], [T('Rush', 'Drukte'), 31], [T('Gridlock', 'Opstopping'), 41], [T('One shot', 'Eén kans'), 51]],
    },
    achievements: [
      { id: 'clean', name: T('Clean sweep', 'Schoon schip'), desc: T('Clear a Hard or Expert board without a bump or a hint.', 'Maak een Moeilijk of Expert-bord leeg zonder botsing of hint.'), icon: 'starFill', test: (e) => e.win && !e.hints && e.data && e.data.bumps === 0 && e.data.n >= 56 },
      { id: 'fast', name: T('Quick fingers', 'Vlugge vingers'), desc: T('Clear a board of 40 blocks or more within a minute.', 'Maak een bord van 40 blokken of meer leeg binnen een minuut.'), icon: 'bolt', test: (e) => e.win && e.data && e.data.blocks >= 40 && e.data.time <= 60 },
      { id: 'edge', name: T('On the edge', 'Op het randje'), desc: T('Clear a board with your very last life.', 'Maak een bord leeg met je allerlaatste leven.'), icon: 'flame', test: (e) => e.win && e.data && e.data.lives > 1 && e.data.left === 1 },
      { id: 'w50', name: T('Arrow master', 'Pijlenmeester'), desc: T('Clear 50 boards.', 'Maak 50 borden leeg.'), icon: 'trophy', test: () => App.records('arrow-out').get('stat:wins', 0) >= 50 },
    ],

    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const lvl = isLevel ? null : ctx.option('lvl', 'normal');
      const base = LVL[lvl] || LVL.normal;
      const C = isLevel ? ctx.option('c', 6) : Math.max(3, Math.min(10, base[0] + ctx.tune('size')));
      const R = isLevel ? ctx.option('r', 7) : Math.max(3, Math.min(11, base[1] + ctx.tune('size')));
      const fill = isLevel ? ctx.option('fill', 0.8) : Math.min(0.97, base[2] * ctx.tune('dense'));
      const stones = Math.min(Math.max(0, (C - 2) * (R - 2) - 1), isLevel ? ctx.option('stones', 0) : base[3] + ctx.tune('stones'));
      const lives = ctx.zen ? 0 : isLevel ? ctx.option('lives', 3) : ctx.tune('lives');
      const N = C * R;
      const reduced = App.reducedMotion();

      /* ---------- the board: resume a saved one made with the same values, or make one from the seed ---------- */
      const tk = [C, R, fill, stones, lives, isLevel ? ctx.session.level : lvl].join();
      let st = ctx.load();
      const okSave = st && st.v === 1 && st.tk === tk && Array.isArray(st.g) && st.g.length === N;
      if (!okSave) {
        const g = generate(ctx.rng, C, R, fill, stones);
        st = { v: 1, tk, g, total: g.filter((d) => d >= 0).length, bumps: 0, hints: 0, time: 0 };
      }
      const g = st.g;
      let done = false, hintAt = -1;
      const left = () => g.filter((d) => d >= 0).length;
      const livesLeft = () => (lives ? Math.max(0, lives - st.bumps) : Infinity);

      const bar = ctx.bar([
        { key: 'left', label: T('Blocks', 'Blokken'), value: left(), hl: true },
        { key: 'lives', label: T('Lives', 'Levens'), value: '' },
        { key: 'time', label: T('Time', 'Tijd'), value: ctx.fmtTime(st.time) },
      ]);
      const timer = ctx.timer((s) => bar.set('time', ctx.fmtTime(s)));
      timer.reset(st.time);

      const grid = h('div', { class: 'ao-grid', style: { gridTemplateColumns: `repeat(${C}, 1fr)` } });
      const board = h('div', { class: 'ao-board', style: { '--ao-w': Math.min(480, C * 62) + 'px' } }, grid);
      const cells = g.map((d, i) => {
        const b = h('button', { type: 'button', class: 'ao-c' + (d === STONE ? ' stone' : ''), dataset: { i } });
        grid.appendChild(b);
        if (d >= 0) b.appendChild(blockEl(d));
        return b;
      });
      function blockEl(d) { const k = h('span', { class: 'ao-k', dataset: { d } }); k.innerHTML = ARROW; return k; }
      const pos = (i) => T(`row ${((i / C) | 0) + 1}, column ${(i % C) + 1}`, `rij ${((i / C) | 0) + 1}, kolom ${(i % C) + 1}`);
      function render() {
        cells.forEach((b, i) => {
          const d = g[i];
          b.setAttribute('aria-label', (d >= 0 ? T('Block pointing ', 'Blok met pijl naar ') + DNAME[d] : d === STONE ? T('Stone', 'Steen') : T('Empty', 'Leeg')) + ', ' + pos(i));
          b.classList.toggle('hx', i === hintAt);
        });
        bar.set('left', left());
        bar.set('lives', lives ? '♥'.repeat(livesLeft()) + '♡'.repeat(lives - livesLeft()) : '∞');
        ctx.canHint(!done);
      }
      const persist = () => { st.time = timer.get(); if (!done) ctx.save(st); };

      /** Slides the block of cell i out, or bumps it into whatever is in its way. */
      function tap(i) {
        if (done || i < 0 || i >= N || g[i] < 0) return;
        const d = g[i], w = ray(g, C, R, i, d), k = cells[i].querySelector('.ao-k');
        timer.start();
        if (w.hit < 0) {
          g[i] = EMPTY;
          if (hintAt === i) hintAt = -1;
          ctx.tutorialStep('out');
          const dist = w.free + 1.2, ms = reduced ? 0 : Math.round((140 + dist * 45) / ctx.tune('speed'));
          if (k) {
            k.classList.add('fly');
            k.dataset.gone = '1'; // on its way out: no longer on the board
            const to = `translate(calc(${DC[d] * dist} * (100% + var(--gap))), calc(${DR[d] * dist} * (100% + var(--gap))))`;
            if (ms) k.animate([{ transform: 'none' }, { transform: to }], { duration: ms, easing: 'cubic-bezier(.5, 0, .9, .5)', fill: 'forwards' }).onfinish = () => k.remove();
            else k.remove();
          }
          ctx.tone(520 + (1 - left() / Math.max(1, st.total)) * 500, 0.06, 'triangle', 0.04);
          render(); persist();
          if (!left()) win(ms);
          return;
        }
        // a bump: the block jumps towards what is in its way and back, and that one shakes
        st.bumps++;
        ctx.vibrate(40);
        ctx.tone(140, 0.12, 'square', 0.03);
        if (k && !reduced) {
          const go = Math.max(0.12, w.free + 0.12);
          k.classList.add('fly');
          k.animate([{ transform: 'none' }, { transform: `translate(calc(${DC[d] * go} * (100% + var(--gap))), calc(${DR[d] * go} * (100% + var(--gap))))`, offset: 0.45 }, { transform: 'none' }], { duration: 260 + w.free * 40, easing: 'ease-out' }).onfinish = () => k.classList.remove('fly');
          const hk = cells[w.hit].querySelector('.ao-k');
          if (hk) ctx.timeout(() => { hk.classList.remove('hit'); void hk.offsetWidth; hk.classList.add('hit'); }, 110 + w.free * 18);
        }
        render(); persist();
        if (lives && st.bumps >= lives) lose();
      }
      ctx.onHint(() => {
        if (done) return false;
        const free = freeBlocks(g, C, R);
        if (!free.length) return false;
        if (free.includes(hintAt)) return false; // the marked block can still go
        // the free block nearest the top left, so hints read in order
        hintAt = free[0];
        st.hints++;
        timer.start();
        ctx.sfx.good();
        render(); persist();
        return true;
      });

      const score = () => timer.get() + (st.bumps + st.hints) * ctx.tune('pen');
      const data = () => ({ bumps: st.bumps, hints: st.hints, blocks: st.total, n: N, lives, left: livesLeft(), time: timer.get() });
      function win(ms) {
        if (done) return;
        done = true; timer.stop();
        ctx.clearSave();
        ctx.setStat('wins', ctx.stat('wins', 0) + 1);
        board.classList.add('done');
        render();
        [523, 659, 784, 1047].forEach((f, k) => ctx.timeout(() => ctx.tone(f, 0.12, 'triangle', 0.05), (ms || 0) + k * 90));
        const sc = score(), t = timer.get();
        const stats = [[T('Time', 'Tijd'), ctx.fmtTime(t)], [T('Bumps', 'Botsingen'), st.bumps], [T('Blocks', 'Blokken'), st.total]];
        if (st.bumps || st.hints) stats.unshift([T('Score', 'Score'), ctx.fmtTime(sc)]);
        ctx.timeout(() => ctx.finish({
          win: true, score: sc, hints: st.hints, data: data(), stats,
          title: T('All clear', 'Alles weg'),
          text: st.bumps ? T(`Cleared with ${st.bumps} ${st.bumps === 1 ? 'bump' : 'bumps'}. Can you do it without?`, `Leeg met ${st.bumps} ${st.bumps === 1 ? 'botsing' : 'botsingen'}. Lukt het ook zonder?`) : T('Not a single bump. Sharp eyes!', 'Geen enkele botsing. Scherp gezien!'),
        }), (ms || 0) + (reduced ? 200 : 450));
      }
      function lose() {
        if (done) return;
        done = true; timer.stop();
        ctx.clearSave();
        render();
        const l = left();
        ctx.timeout(() => ctx.finish({ win: false, score: score(), hints: st.hints, data: data(), title: T('Out of lives', 'Levens op'),
          text: T(`${l} ${l === 1 ? 'block was' : 'blocks were'} still on the board. Look for a clear path before you tap.`, `Er ${l === 1 ? 'stond nog 1 blok' : 'stonden nog ' + l + ' blokken'} op het bord. Zoek eerst een vrije weg voor je tikt.`),
          stats: [[T('Time', 'Tijd'), ctx.fmtTime(timer.get())], [T('Blocks left', 'Blokken over'), l]] }), 500);
      }

      ctx.on(grid, 'click', (e) => { const b = e.target.closest && e.target.closest('.ao-c'); if (b && grid.contains(b)) tap(+b.dataset.i); });
      ctx.input.grid(grid, '.ao-c', { cols: C });

      const newBtn = isLevel || ctx.locked ? null : ctx.btn(T('New board', 'Nieuw bord'), () => { ctx.clearSave(); ctx.restart(); }, 'ghost', 'restart');
      const seg = isLevel ? null : ctx.optionSeg('lvl', LVL_SEG, 'normal');
      const legend = h('p', { class: 'ao-legend' }, stones
        ? T('Grey stones never move and stay on the board. A block only leaves when its whole path to the edge is clear.', 'Grijze stenen bewegen nooit en blijven liggen. Een blok gaat alleen weg als zijn hele weg naar de rand vrij is.')
        : T('A block only leaves when its whole path to the edge is clear.', 'Een blok gaat alleen weg als zijn hele weg naar de rand vrij is.'));
      root.append(bar, h('div', { class: 'ao' }, board, legend), seg || newBtn ? h('div', { class: 'g-row' }, seg, newBtn) : '');
      render();
      if (st.bumps || st.total !== left()) timer.start();
      persist();
    },
  });

  /* For tests: the generator (tests/arrow-out.spec.mjs). */
  App.arrowOut = { generate, ray, freeBlocks };
})(window.App);
