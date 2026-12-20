/* Gem Swap: swap neighbouring gems to make rows of three or more. */
(function () {
  const T = App.T;
  const N = 8, COLS = 6;
  const css = `
  .gs-wrap { width: min(100%, 440px); display: flex; flex-direction: column; gap: 12px; align-items: center; }
  .gs { --gs-sh: var(--ill-shadow); --g: clamp(5px, 1.6vw, 8px); position: relative; width: 100%; aspect-ratio: 1; box-sizing: border-box; border-radius: 16px; border: 2px solid var(--ill-ink); padding: var(--g); overflow: hidden;
    background: repeating-conic-gradient(rgba(255, 255, 255, .05) 0 25%, transparent 0 50%) 0 0 / calc(200% / var(--gs-n, ${N})) calc(200% / var(--gs-n, ${N})), #33285A; box-shadow: 0 4px 0 var(--gs-sh), inset 0 -4px 0 rgba(0, 0, 0, .25); touch-action: none; user-select: none; -webkit-user-select: none; }
  [data-theme="dark"] .gs { --gs-sh: rgba(0, 0, 0, .6); }
  .gs-in { position: absolute; inset: var(--g); }
  .gs-t { position: absolute; left: 0; top: 0; width: calc(100% / var(--gs-n, ${N})); height: calc(100% / var(--gs-n, ${N})); transform: translate(calc(var(--x) * 100%), calc(var(--y) * 100%)); transition: transform .17s ease-in; cursor: pointer; }
  .gs-t.fall { transition-duration: var(--fd, .22s); transition-timing-function: cubic-bezier(.4, 0, .9, .6); }
  .gs-t.still { transition: none; }
  .gs-t svg { position: absolute; inset: 8%; width: 84%; height: 84%; overflow: visible; transition: transform .12s; }
  .gs-t.sel svg { transform: scale(1.16); filter: drop-shadow(0 0 6px rgba(255, 255, 255, .9)); }
  .gs-t.sel.held { outline: 3px dashed var(--hi, #F2C641); outline-offset: -3px; border-radius: 30%; }
  .gs-t.hint svg { animation: gshint .7s ease-in-out 2; }
  .gs-t.pop svg { animation: gspop .22s ease-in forwards; }
  .gs-t.born svg { animation: pop .25s var(--ease); }
  @keyframes gspop { 0% { transform: scale(1.15); filter: brightness(1.8); } 100% { transform: scale(0); opacity: 0; } }
  @keyframes gshint { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.2) rotate(8deg); } }
  .gs-beam { position: absolute; z-index: 3; pointer-events: none; background: linear-gradient(90deg, transparent, #fff 30%, #FFF3B0 50%, #fff 70%, transparent); animation: gsbeam .32s ease-out forwards; }
  .gs-beam.v { background: linear-gradient(180deg, transparent, #fff 30%, #FFF3B0 50%, #fff 70%, transparent); }
  @keyframes gsbeam { 0% { opacity: 1; } 100% { opacity: 0; } }
  .gs-boom { position: absolute; z-index: 3; pointer-events: none; border-radius: 50%; background: radial-gradient(circle, #fff 0 20%, rgba(255, 220, 120, .8) 45%, transparent 70%); animation: gsboom .35s ease-out forwards; }
  @keyframes gsboom { 0% { transform: scale(.3); opacity: 1; } 100% { transform: scale(1.2); opacity: 0; } }
  .gs-fx { position: absolute; z-index: 4; pointer-events: none; transform: translate(-50%, -50%); font-weight: 850; font-size: clamp(16px, 5vw, 22px); color: #fff; white-space: nowrap;
    text-shadow: 0 2px 0 var(--ill-ink), 2px 0 0 var(--ill-ink), -2px 0 0 var(--ill-ink), 0 -2px 0 var(--ill-ink); animation: gsup .8s ease-out forwards; }
  .gs-fx.big { font-size: clamp(22px, 7vw, 32px); color: var(--p-yellow); }
  @keyframes gsup { 0% { opacity: 0; margin-top: 8px; } 20% { opacity: 1; } 100% { opacity: 0; margin-top: -40px; } }
  .gs-hint { font-size: 12.5px; color: var(--muted); text-align: center; }
  .gs-ice { position: absolute; left: 0; top: 0; width: calc(100% / var(--gs-n, ${N})); height: calc(100% / var(--gs-n, ${N})); transform: translate(calc(var(--x) * 100%), calc(var(--y) * 100%)); box-sizing: border-box; pointer-events: none;
    border: 2px solid rgba(255, 255, 255, .7); border-radius: 18%; background: repeating-linear-gradient(45deg, rgba(255, 255, 255, .34) 0 3px, rgba(190, 227, 242, .12) 3px 8px); }
  .gs-ice.thick { border-width: 3px; background: repeating-linear-gradient(45deg, rgba(255, 255, 255, .34) 0 3px, transparent 3px 8px), repeating-linear-gradient(-45deg, rgba(255, 255, 255, .34) 0 3px, rgba(190, 227, 242, .16) 3px 8px); }
  .gs-ice.melt { animation: gsmelt .3s ease-out forwards; }
  @keyframes gsmelt { 100% { opacity: 0; transform: translate(calc(var(--x) * 100%), calc(var(--y) * 100%)) scale(1.25); } }
  .gs-goal { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; font: 800 14px var(--round); color: var(--ink); }
  .gs-chip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px 4px 6px; border-radius: 99px; border: 2px solid var(--line-2); background: var(--surface-2); font-variant-numeric: tabular-nums; }
  .gs-chip.done { border-color: var(--ok); }
  .gs-chip svg { width: 22px; height: 22px; }
  .gs-chip .gs-ico { width: 20px; height: 20px; border-radius: 5px; border: 2px solid var(--ill-ink); background: repeating-linear-gradient(45deg, var(--surface) 0 3px, var(--line-2) 3px 6px); }
  @media (prefers-reduced-motion: reduce) { .gs-ice.melt { animation: none; opacity: 0; } }
  `;
  /* Six gems, each with its own colour and shape (also clear without colour vision). */
  const K = '#231F2A';
  const GEMS = [
    ['#D6453D', '<path d="M20 3l15 17-15 17L5 20z"/>'],
    ['#3A78C9', '<circle cx="20" cy="20" r="15.5"/>'],
    ['#4E9F5E', '<rect x="5" y="5" width="30" height="30" rx="6"/>'],
    ['#F2C641', '<path d="M20 4l16 29H4z"/>'],
    ['#9B6FE0', '<path d="M20 3.5l14.5 8.4v16.2L20 36.5 5.5 28.1V11.9z"/>'],
    ['#EE8E33', '<path d="M20 3l4.8 10.3 11.2 1.4-8.3 7.7 2.2 11.1L20 28l-9.9 5.5 2.2-11.1L4 14.7l11.2-1.4z"/>'],
  ];
  const gemSvg = (c, sp) => {
    const [col, shape] = GEMS[c];
    const extra = sp === 'h' ? `<path d="M7 16h26M7 24h26" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`
      : sp === 'v' ? `<path d="M16 7v26M24 7v26" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`
        : sp === 'b' ? `<circle cx="20" cy="20" r="7" fill="#fff" stroke="${K}" stroke-width="2"/><circle cx="20" cy="20" r="3" fill="${col}"/>` : '';
    return `<svg viewBox="0 0 40 40" aria-hidden="true"><g fill="${col}" stroke="${K}" stroke-width="2.4" stroke-linejoin="round">${shape}</g>` +
      `<path d="M13 11.5l4-2" stroke="rgba(255,255,255,.75)" stroke-width="2.6" stroke-linecap="round"/>${extra}</svg>`;
  };
  const MODES = { moves: 25, blitz: 60 };
  /* Sandbox values (docs/game-contract.md). Moves, time and the hint are read where they are used, so the sliders work
     at once; the board and the gems are laid out at the start. */
  const TUNE = [
    { key: 'size', name: T('Board size', 'Bordgrootte'), min: 5, max: 10, step: 1, def: N, restart: true, fmt: (v) => v + '×' + v },
    { key: 'cols', name: T('Kinds of gems', 'Soorten stenen'), desc: T('Fewer kinds make rows and chain reactions easier.', 'Met minder soorten maak je makkelijker rijen en kettingreacties.'), min: 3, max: COLS, step: 1, def: COLS, restart: true },
    { key: 'moves', name: T('Moves', 'Zetten'), desc: T('The moves you get in the 25 moves mode.', 'De zetten die je krijgt in de stand 25 zetten.'), min: 5, max: 80, step: 1, def: MODES.moves },
    { key: 'time', name: T('Blitz time', 'Blitztijd'), min: 10, max: 180, step: 5, def: MODES.blitz, fmt: (v) => v + ' s' },
    { key: 'hint', name: T('Hint after', 'Hint na'), desc: T('Seconds without a move before a swap lights up.', 'Seconden zonder zet voordat een wissel oplicht.'), min: 2, max: 30, step: 1, def: 7, fmt: (v) => v + ' s' },
  ];

  /* 40 levels in four worlds. Everything is fixed per level: the moves, the kinds of gems and the goal; the board itself
     comes from the level's fixed ctx.rng. Goals: a score, gems of one or two kinds to collect, or ice to break (one hit,
     or two for thick ice). The last world mixes ice and collecting with fewer moves. */
  const GEM_NAME = [T('diamonds', 'ruiten'), T('circles', 'rondjes'), T('squares', 'vierkantjes'), T('triangles', 'driehoekjes'), T('hexagons', 'zeshoeken'), T('stars', 'sterren')];
  const GEM_NAME1 = [T('Diamonds', 'Ruiten'), T('Circles', 'Rondjes'), T('Squares', 'Vierkantjes'), T('Triangles', 'Driehoekjes'), T('Hexagons', 'Zeshoeken'), T('Stars', 'Sterren')];
  /* Endless level k (after 40): a score, two kinds to collect, ice, or ice with collecting, in turn. Every level asks a
     little more in fewer moves, rising towards a limit that still fits the board. */
  function gemEndless(o, k) {
    const G = App.levels, r = (a, b, half) => Math.round(G.grow(k, a, b, half || 30)), a = (k * 5) % 6, b = (k * 5 + 3) % 6;
    o.kinds = 6;
    switch ((k - 1) % 4) {
      case 0: o.moves = r(20, 14); o.score = Math.round(G.grow(k, 2600, 4400, 30) / 50) * 50; break;
      case 1: o.moves = r(24, 17); o.col = [[a, r(16, 28)], [b, r(16, 28)]]; break;
      case 2: o.moves = r(24, 17); o.ice = r(12, 26); o.thick = r(4, 14); break;
      default: o.moves = r(25, 18); o.ice = r(8, 18); o.thick = r(3, 10); o.col = [[a, r(14, 24)]];
    }
  }
  function gemLevel(n) {
    const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
    const o = { mode: 'moves', kinds: w === 0 ? 5 : 6, moves: 25 };
    if (n > 40) gemEndless(o, n - 40);
    else if (w === 0) {
      // Gem Garden: a score, then one kind to collect
      if (i < 5) { o.moves = 20 + i; o.score = 2000 + i * 400; } else { o.moves = 22 - (i - 5); o.col = [[(i * 2) % 5, 20 + (i - 5) * 4]]; }
    } else if (w === 1) {
      // Frozen Cave: ice under the gems, thick ice from level 16
      o.moves = 20 + Math.floor(i / 2) + (i >= 5 ? 2 : 0); o.ice = 8 + i * 2; if (i >= 5) o.thick = 2 + (i - 5) * 2;
      if (i < 3) o.kinds = 5;
    } else if (w === 2) {
      // Crystal Mine: two kinds at once, or a big score with few moves
      if (i % 3 === 2) { o.moves = 20; o.score = 2200 + i * 100; } else { o.moves = 22 + Math.floor(i / 3); const a = i % 6, b = (i + 3) % 6; o.col = [[a, 14 + i], [b, 14 + i]]; }
    } else {
      // Treasure Vault: ice and gems to collect together, fewer moves
      o.moves = 26 - Math.floor(i / 2); o.ice = 6 + i; o.thick = 2 + Math.floor(i / 2); o.col = [[(i * 5) % 6, 12 + i]];
      if (i === 9) o.col.push([(i * 5 + 3) % 6, 15]);
    }
    const parts = [];
    if (o.score) parts.push(T('Score ' + App.fmtNum(o.score), 'Scoor ' + App.fmtNum(o.score)));
    if (o.col) parts.push(T('Collect ', 'Verzamel ') + o.col.map(([c, k]) => k + ' ' + GEM_NAME[c]).join(T(' and ', ' en ')));
    if (o.ice) parts.push(o.thick ? T('Break all ' + (o.ice + o.thick) + ' ice', 'Breek al het ijs (' + (o.ice + o.thick) + ')') : T('Break all ' + o.ice + ' ice', 'Breek al het ijs (' + o.ice + ')'));
    const goal = parts.join(' · ') + T(' in ' + o.moves + ' moves', ' in ' + o.moves + ' zetten');
    if (o.score && !o.col && !o.ice) {
      const s2 = Math.round((o.score * 1.35) / 50) * 50, s3 = Math.round((o.score * 1.7) / 50) * 50;
      return { options: o, goal, stars: [o.score, s2, s3] };
    }
    // the goal ends the level at once: the more moves left over, the more stars
    const t3 = Math.max(2, Math.round(o.moves * 0.3)), t2 = Math.max(1, Math.round(o.moves * 0.12));
    return {
      options: o, goal,
      stars: (r) => { const left = (r.data && r.data.left) || 0; return left >= t3 ? 3 : left >= t2 ? 2 : 1; },
      starsText: T('Stars: 3★ with ' + t3 + ' moves left · 2★ with ' + t2 + ' left', 'Sterren: 3★ met ' + t3 + ' zetten over · 2★ met ' + t2 + ' over'),
    };
  }

  App.register({
    id: 'gem-swap', name: T('Gem Swap', 'Edelstenen'), cat: 'puzzle',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing.') }, { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the board size, the kinds of gems, the moves, the Blitz time and the hint.', 'Zandbak: speel met de bordgrootte, de soorten stenen, de zetten, de Blitztijd en de hint.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('40 levels in four worlds: reach a score, collect gems and break ice in a set number of moves.', '40 levels in vier werelden: haal een score, verzamel stenen en breek ijs in een vast aantal zetten.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }],
    levels: {
      count: 40,
      get: gemLevel,
      endless: (k, n) => gemLevel(n),
      worlds: [[T('Gem Garden', 'Edelsteentuin'), 1], [T('Frozen Cave', 'IJsgrot'), 11], [T('Crystal Mine', 'Kristalmijn'), 21], [T('Treasure Vault', 'Schatkamer'), 31]],
    },
    desc: T('Swap gems to make rows of three and set off chain reactions.', 'Wissel stenen om rijen van drie te maken en kettingreacties te ontketenen.'),
    tune: TUNE,
    tags: 'match 3 drie op een rij edelstenen wisselen gems swap combo cascade candy crush bejeweled',
    daily: true,
    score: { unit: 'points', better: 'max' },
    icon: '<path d="M7 3l4 4.5L7 12 3 7.5z"/><circle cx="17" cy="7.5" r="3.6"/><rect x="3.5" y="14" width="7" height="7" rx="1.5"/><path d="M17 13.5l4 7h-8z"/>',
    bestLabel: (rec) => { const v = rec.get('best:moves', null); return v != null ? T('Best ', 'Record ') + App.fmtNum(v) : null; },
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Move the cursor', 'Cursor verplaatsen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a gem, then a neighbour', 'Tik op een steen, dan op een buur'), do: T('Pick up the gem; the next arrow swaps it', 'Steen oppakken; de volgende pijl wisselt hem') },
      { keys: 'Shift+Arrows', touch: T('Swipe a gem', 'Veeg een steen'), do: T('Swap right away', 'Meteen wisselen') },
    ],
    help: T(`<p>Swap two neighbouring gems by swiping, or by tapping one gem and then the other. A swap only counts when it makes a row or column of <b>three or more</b> of the same gem.</p>
      <p>Matched gems disappear, the rest fall down and new gems drop in. Chain reactions score more and more points.</p>
      <h3>Special gems</h3><ul><li><b>Four in a row</b> makes a striped gem. When it goes, it clears its whole row or column.</li><li><b>Five in a row</b>, or an <b>L or T shape</b>, makes a bomb. It blows up everything around it, and you can swap a bomb with any gem to set it off.</li></ul>
      <h3>Variants</h3><ul><li><b>25 moves</b>: score as much as you can in 25 swaps.</li><li><b>Blitz</b>: as many points as you can in 60 seconds.</li></ul>
      <h3>Levels</h3><p>Each level has a goal and a fixed number of moves: reach a score, collect a number of gems of one kind, or break all the <b>ice</b>. Ice sits under a gem and breaks when that gem is matched; <b>thick ice</b> (cross-hatched) needs two matches. The more moves you have left, the more stars.</p>`,
    `<p>Wissel twee stenen die naast elkaar liggen door te vegen, of door eerst de ene en dan de andere aan te tikken. Een wissel telt alleen als er een rij of kolom van <b>drie of meer</b> dezelfde stenen ontstaat.</p>
      <p>Die stenen verdwijnen, de rest valt naar beneden en er vallen nieuwe stenen bij. Kettingreacties leveren steeds meer punten op.</p>
      <h3>Speciale stenen</h3><ul><li><b>Vier op een rij</b> maakt een gestreepte steen. Verdwijnt die, dan gaat zijn hele rij of kolom mee.</li><li><b>Vijf op een rij</b>, of een <b>L- of T-vorm</b>, maakt een bom. Die blaast alles eromheen weg, en je kunt een bom met elke steen wisselen om hem te laten ontploffen.</li></ul>
      <h3>Varianten</h3><ul><li><b>25 zetten</b>: scoor zoveel mogelijk in 25 wissels.</li><li><b>Blitz</b>: zoveel mogelijk punten in 60 seconden.</li></ul>
      <h3>Levels</h3><p>Elk level heeft een doel en een vast aantal zetten: haal een score, verzamel een aantal stenen van één soort, of breek al het <b>ijs</b>. IJs ligt onder een steen en breekt als die steen wegvalt in een rij; <b>dik ijs</b> (dubbel gestreept) heeft er twee nodig. Hoe meer zetten je overhoudt, hoe meer sterren.</p>`),
    achievements: [
      { id: 'cascade5', name: T('Chain reaction', 'Kettingreactie'), desc: T('Get a cascade of 5 in one move.', 'Haal een kettingreactie van 5 in één zet.'), icon: 'bolt', test: (e) => e.data && e.data.maxCascade >= 5 },
      { id: 'bomb', name: T('Kaboom', 'Kaboem'), desc: T('Set off 5 bombs in one game.', 'Laat 5 bommen ontploffen in één potje.'), icon: 'flame', test: (e) => e.data && e.data.bombs >= 5 },
      { id: 'p5000', name: T('Treasure hunter', 'Schattenjager'), desc: T('Score 5,000 points in 25 moves.', 'Scoor 5.000 punten in 25 zetten.'), icon: 'star', test: (e) => e.data && e.data.mode === 'moves' && e.score >= 5000 },
      { id: 'p10000', name: T('Crown jewels', 'Kroonjuwelen'), desc: T('Score 10,000 points in one game.', 'Scoor 10.000 punten in één potje.'), icon: 'crown', test: (e) => e.score >= 10000 },
      { id: 'blitz', name: T('Lightning hands', 'Bliksemhanden'), desc: T('Score 4,000 points in Blitz.', 'Scoor 4.000 punten in Blitz.'), icon: 'clock', test: (e) => e.data && e.data.mode === 'blitz' && e.score >= 4000 },
      { id: 'icebreaker', name: T('Icebreaker', 'IJsbreker'), desc: T('Pass a level with ice with 8 or more moves left.', 'Haal een level met ijs met 8 of meer zetten over.'), icon: 'bolt', test: (e) => e.mode === 'level' && e.win && e.data && e.data.ice > 0 && e.data.left >= 8 },
      { id: 'vault', name: T('Vault cracker', 'Kluiskraker'), desc: T('Pass level 40.', 'Haal level 40.'), icon: 'trophy', test: (e) => e.mode === 'level' && e.win && e.level === 40 },
    ],
    css,
    mount(root, ctx) {
      const { h } = ctx;
      // a level: a fixed board size, kinds and moves, and a goal (gemLevel); otherwise the endless modes
      const lvl = ctx.mode === 'level';
      const mode = lvl ? 'moves' : ctx.option('mode', 'moves');
      const best = lvl ? 0 : ctx.best(mode) || 0;
      // this game's board and gems (N and COLS shadow the module's 8 and 6)
      const N = lvl ? 8 : ctx.tune('size'), COLS = lvl ? Math.max(3, Math.min(6, +ctx.option('kinds', 6))) : ctx.tune('cols');
      const goalScore = lvl ? +ctx.option('score', 0) : 0;
      const goalCol = lvl ? (ctx.option('col', []) || []).filter((g) => Array.isArray(g) && g[0] < COLS) : [];
      const iceN = lvl ? +ctx.option('ice', 0) : 0, thickN = lvl ? +ctx.option('thick', 0) : 0;
      const totalMoves = () => (lvl ? +ctx.option('moves', 25) : ctx.tune('moves'));
      let used = 0, moves = totalMoves(), timeLeft = ctx.tune('time'), score = 0, busy = false, over = false, sel = null, nextId = 1;
      let maxCascade = 0, bombs = 0, stripes = 0, started = false, idleT = 0, hinted = false;
      const got = goalCol.map(() => 0); // gems collected per goal kind
      const ice = new Map(); // cell → { hp, el }

      const bar = ctx.bar([{ key: 's', label: 'Score', value: 0, hl: true }, { key: 'm', label: mode === 'blitz' ? T('Time', 'Tijd') : T('Moves', 'Zetten'), value: mode === 'blitz' ? timeLeft + ' s' : moves },
        lvl ? (goalScore ? { key: 'b', label: T('Goal', 'Doel'), value: App.fmtNum(goalScore) } : null) : { key: 'b', label: T('Best', 'Record'), value: best ? App.fmtNum(best) : '–' }].filter(Boolean));
      const inner = h('div', { class: 'gs-in' });
      const board = h('div', { class: 'gs board', role: 'grid', 'aria-label': T('Gems', 'Edelstenen'), style: { '--gs-n': N } }, inner);
      const newBtn = lvl ? ctx.btn(T('Start over', 'Opnieuw'), () => { if (!over) ctx.restart(); }, 'ghost', 'restart')
        : ctx.btn(T('New game', 'Nieuw spel'), () => { if (score && !over) finish(T('Stopped', 'Gestopt')); else ctx.restart(); }, 'ghost', 'restart');
      const goalRow = lvl && (goalCol.length || iceN) ? h('div', { class: 'gs-goal', 'aria-live': 'polite' }) : null;
      if (!lvl) root.append(bar, h('div', { class: 'g-row' }, ctx.optionSeg('mode', [['moves', T('25 moves', '25 zetten')], ['blitz', T('Blitz · 60 s', 'Blitz · 60 s')]], 'moves')));
      else root.append(bar);
      root.append(h('div', { class: 'gs-wrap' }, goalRow, board, h('div', { class: 'g-row' }, newBtn), h('div', { class: 'gs-hint' }, T('Swipe a gem, or tap two neighbours to swap them', 'Veeg een steen, of tik twee buren aan om ze te wisselen'))));

      /* grid[y][x] = { c, sp, el } or null */
      const grid = ctx.range(N).map(() => Array(N).fill(null));
      const at = (x, y) => (x >= 0 && y >= 0 && x < N && y < N ? grid[y][x] : null);
      const wait = (ms) => new Promise((res) => ctx.timeout(res, ms));
      const pos = (gm, x, y) => { gm.x = x; gm.y = y; gm.el.style.setProperty('--x', x); gm.el.style.setProperty('--y', y); };
      function make(c, sp, x, y) {
        const gm = { id: nextId++, c, sp: sp || null, el: h('div', { class: 'gs-t', html: gemSvg(c, sp) }) };
        gm.el.gem = gm;
        pos(gm, x, y);
        inner.appendChild(gm.el);
        return gm;
      }
      function setSpecial(gm, sp) { gm.sp = sp; gm.el.innerHTML = gemSvg(gm.c, sp); gm.el.classList.remove('born'); void gm.el.offsetWidth; gm.el.classList.add('born'); }

      // start: random gems without ready-made rows (again = recolour the gems on the board)
      function fill(again) {
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          let c;
          do c = ctx.rand(COLS);
          while ((x >= 2 && grid[y][x - 1].c === c && grid[y][x - 2].c === c) || (y >= 2 && grid[y - 1][x].c === c && grid[y - 2][x].c === c));
          if (!again) grid[y][x] = make(c, null, x, y);
          else { const gm = grid[y][x]; gm.c = c; gm.sp = null; gm.el.innerHTML = gemSvg(c, null); }
        }
      }
      fill(false);
      // levels: ice under some gems (thick ice takes two matches), on cells from the level's fixed rng
      if (iceN + thickN) {
        const cells = ctx.shuffle(ctx.range(N * N)).slice(0, Math.min(N * N, iceN + thickN));
        cells.forEach((k, j) => {
          const x = k % N, y = (k - x) / N, hp = j < thickN ? 2 : 1;
          const el = h('div', { class: 'gs-ice' + (hp > 1 ? ' thick' : ''), style: { '--x': x, '--y': y } });
          inner.insertBefore(el, inner.firstChild);
          ice.set(k, { hp, el });
        });
      }
      function crack(k) {
        const c = ice.get(k);
        if (!c) return;
        c.hp--;
        if (c.hp > 0) { c.el.classList.remove('thick'); return; }
        ice.delete(k);
        c.el.classList.add('melt');
        ctx.timeout(() => c.el.remove(), 320);
      }
      /** Gems collected and ice broken (levels with a score goal play every move and are judged at the end). */
      const goalMet = () => goalCol.every(([, k], j) => got[j] >= k) && !ice.size;
      function renderGoal() {
        if (!goalRow) return;
        const chips = goalCol.map(([c, k], j) => h('span', { class: 'gs-chip' + (got[j] >= k ? ' done' : ''), title: GEM_NAME1[c] + '' }, h('span', { html: gemSvg(c, null) }), Math.min(got[j], k) + '/' + k));
        if (iceN + thickN) chips.push(h('span', { class: 'gs-chip' + (!ice.size ? ' done' : ''), title: T('Ice left', 'IJs over') }, h('span', { class: 'gs-ico' }), T(ice.size + ' ice', ice.size + ' ijs')));
        goalRow.replaceChildren(...chips);
        goalRow.setAttribute('aria-label', T('Goal', 'Doel') + ': ' + goalCol.map(([c, k], j) => GEM_NAME1[c] + ' ' + Math.min(got[j], k) + '/' + k).concat(iceN + thickN ? [T('ice left ', 'ijs over ') + ice.size] : []).join(', '));
      }

      /** All runs of 3+ in rows and columns. */
      function runs() {
        const out = [];
        for (let y = 0; y < N; y++) for (let x = 0; x < N;) {
          const c = grid[y][x] && grid[y][x].c;
          let e = x + 1;
          while (e < N && grid[y][e] && grid[y][e].c === c) e++;
          if (c != null && e - x >= 3) out.push({ dir: 'h', cells: ctx.range(e - x).map((k) => [x + k, y]) });
          x = e;
        }
        for (let x = 0; x < N; x++) for (let y = 0; y < N;) {
          const c = grid[y][x] && grid[y][x].c;
          let e = y + 1;
          while (e < N && grid[e][x] && grid[e][x].c === c) e++;
          if (c != null && e - y >= 3) out.push({ dir: 'v', cells: ctx.range(e - y).map((k) => [x, y + k]) });
          y = e;
        }
        return out;
      }
      function swapCells(a, b) {
        const ga = grid[a[1]][a[0]], gb = grid[b[1]][b[0]];
        grid[a[1]][a[0]] = gb; grid[b[1]][b[0]] = ga;
        if (gb) pos(gb, a[0], a[1]);
        if (ga) pos(ga, b[0], b[1]);
      }
      /** A swap that would make a row, or null when there is none. */
      function findMove() {
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
          const b = [x + dx, y + dy];
          if (b[0] >= N || b[1] >= N) continue;
          const ga = grid[y][x], gb = grid[b[1]][b[0]];
          if (ga.sp === 'b' || gb.sp === 'b') return [[x, y], b];
          [grid[y][x], grid[b[1]][b[0]]] = [gb, ga];
          const ok = runs().length > 0;
          [grid[y][x], grid[b[1]][b[0]]] = [ga, gb];
          if (ok) return [[x, y], b];
        }
        return null;
      }

      const fx = (text, x, y, big) => { const el = h('div', { class: 'gs-fx' + (big ? ' big' : ''), style: { left: Math.max(12, Math.min(88, ((x + 0.5) / N) * 100)) + '%', top: Math.max(6, ((y + 0.5) / N) * 100) + '%' } }, text); inner.appendChild(el); ctx.timeout(() => el.remove(), 820); };
      function beam(dir, k) {
        const el = h('div', { class: 'gs-beam' + (dir === 'v' ? ' v' : ''), style: dir === 'h' ? { left: 0, right: 0, top: (k / N) * 100 + 2 + '%', height: 100 / N - 4 + '%' } : { top: 0, bottom: 0, left: (k / N) * 100 + 2 + '%', width: 100 / N - 4 + '%' } });
        inner.appendChild(el); ctx.timeout(() => el.remove(), 340);
      }
      function boom(x, y) {
        const el = h('div', { class: 'gs-boom', style: { left: ((x - 1) / N) * 100 + '%', top: ((y - 1) / N) * 100 + '%', width: 300 / N + '%', height: 300 / N + '%' } });
        inner.appendChild(el); ctx.timeout(() => el.remove(), 360);
      }

      /** Clears matches (and special gems) until the board is still. moved = the cells of the swap. */
      async function resolve(moved, forced) {
        let level = 0;
        for (;;) {
          const rs = runs();
          const clear = new Map(); // key → [x, y]
          const create = []; // [x, y, colour, special]
          const key = (x, y) => y * N + x;
          if (forced) { forced.forEach(([x, y]) => clear.set(key(x, y), [x, y])); forced = null; }
          // cells that are in a horizontal and a vertical run: L/T shape → bomb
          const hs = new Set(), vs = new Set();
          rs.forEach((r) => r.cells.forEach(([x, y]) => (r.dir === 'h' ? hs : vs).add(key(x, y))));
          const used = new Set();
          for (const k of hs) if (vs.has(k) && !used.has(k)) { const x = k % N, y = (k - x) / N; create.push([x, y, grid[y][x].c, 'b']); used.add(k); }
          for (const r of rs) {
            r.cells.forEach(([x, y]) => clear.set(key(x, y), [x, y]));
            if (r.cells.some(([x, y]) => used.has(key(x, y)))) continue;
            if (r.cells.length >= 4) {
              const pick = r.cells.find(([x, y]) => moved && moved.some((m) => m[0] === x && m[1] === y)) || r.cells[Math.floor(r.cells.length / 2)];
              create.push([pick[0], pick[1], grid[pick[1]][pick[0]].c, r.cells.length >= 5 ? 'b' : r.dir]);
            }
          }
          if (!clear.size) break;
          level++;
          // special gems that get cleared go off and take more with them
          const queue = [...clear.values()];
          const fired = new Set();
          while (queue.length) {
            const [x, y] = queue.pop();
            const gm = grid[y][x];
            if (!gm || !gm.sp || fired.has(gm.id)) continue;
            fired.add(gm.id);
            const extra = [];
            if (gm.sp === 'h') { for (let i = 0; i < N; i++) extra.push([i, y]); beam('h', y); stripes++; }
            else if (gm.sp === 'v') { for (let i = 0; i < N; i++) extra.push([x, i]); beam('v', x); stripes++; }
            else { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (at(x + dx, y + dy)) extra.push([x + dx, y + dy]); boom(x, y); bombs++; ctx.vibrate(25); }
            for (const [ex, ey] of extra) if (!clear.has(key(ex, ey))) { clear.set(key(ex, ey), [ex, ey]); queue.push([ex, ey]); }
          }
          renderGoal();
          // points
          const gain = clear.size * 10 * level + create.length * 30;
          score += gain;
          maxCascade = Math.max(maxCascade, level);
          const cx = [...clear.values()].reduce((a, [x]) => a + x, 0) / clear.size, cy = [...clear.values()].reduce((a, [, y]) => a + y, 0) / clear.size;
          fx('+' + gain + (level > 1 ? '  ×' + level : ''), cx, cy, level > 2 || clear.size >= 8);
          ctx.tone(440 + Math.min(level, 8) * 110, 0.08, 'triangle', 0.06);
          if (fired.size) ctx.tone(160, 0.18, 'sawtooth', 0.04);
          update();
          // pop
          for (const [x, y] of clear.values()) {
            crack(key(x, y));
            const gm = grid[y][x];
            if (!gm) continue;
            goalCol.forEach(([c], j) => { if (gm.c === c) got[j]++; });
            const keep = create.find((c) => c[0] === x && c[1] === y);
            if (keep) { setSpecial(gm, keep[3]); gm.c = keep[2]; continue; }
            gm.el.classList.add('pop');
            grid[y][x] = null;
            ctx.timeout(() => gm.el.remove(), 230);
          }
          await wait(230);
          // fall
          let maxDrop = 0;
          for (let x = 0; x < N; x++) {
            let w = N - 1;
            for (let y = N - 1; y >= 0; y--) {
              const gm = grid[y][x];
              if (!gm) continue;
              if (w !== y) { grid[w][x] = gm; grid[y][x] = null; gm.el.classList.add('fall'); gm.el.style.setProperty('--fd', (0.12 + (w - y) * 0.045) + 's'); pos(gm, x, w); maxDrop = Math.max(maxDrop, w - y); }
              w--;
            }
            const missing = w + 1;
            for (let k = 0; k < missing; k++) {
              const y = w - k;
              const gm = make(ctx.rand(COLS), null, x, y - missing);
              gm.el.classList.add('still');
              grid[y][x] = gm;
              maxDrop = Math.max(maxDrop, missing);
              requestAnimationFrame(() => requestAnimationFrame(() => { gm.el.classList.remove('still'); gm.el.classList.add('fall'); gm.el.style.setProperty('--fd', (0.12 + missing * 0.045) + 's'); pos(gm, x, y); }));
            }
          }
          await wait(140 + maxDrop * 45 + 60);
          inner.querySelectorAll('.fall').forEach((el) => el.classList.remove('fall'));
          moved = null;
        }
        return level;
      }
      async function trySwap(a, b) {
        if (busy || over || (mode === 'blitz' && started && timeLeft <= 0)) return;
        const ga = at(a[0], a[1]), gb = at(b[0], b[1]);
        if (!ga || !gb || Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) return;
        busy = true; idleT = 0; clearHint();
        if (!started) { started = true; if (mode === 'blitz') startClock(); }
        swapCells(a, b);
        ctx.sfx.tap();
        await wait(180);
        const bombsIn = [ga, gb].filter((g) => g.sp === 'b');
        if (!runs().length && !bombsIn.length) {
          swapCells(a, b);
          ctx.sfx.soft();
          await wait(180);
          busy = false;
          return;
        }
        if (mode === 'moves') used++;
        update();
        const forced = bombsIn.map((g) => [g.x, g.y]);
        await resolve([a, b], forced.length ? forced : null);
        if (over) return;
        if (lvl && (goalCol.length || iceN + thickN) && goalMet()) return finish(T('Goal reached', 'Doel gehaald'), true);
        if (mode === 'moves' && moves <= 0) return finish(T('Out of moves', 'Zetten op'), lvl && !goalCol.length && !(iceN + thickN) && score >= goalScore);
        if (mode === 'blitz' && timeLeft <= 0) return finish(T("Time's up", 'Tijd op'));
        if (!findMove()) await reshuffle();
        busy = false;
      }

      async function reshuffle() {
        ctx.toast(T('No moves left: shuffling', 'Geen zetten meer: schudden'));
        const all = [];
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) all.push(grid[y][x]);
        for (let tries = 0; tries < 50; tries++) {
          const order = ctx.shuffle(all.slice());
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) grid[y][x] = order[y * N + x];
          if (!runs().length && findMove()) break;
        }
        // a small board with many kinds can have no move in any order: then new gems, drawn like at the start
        for (let tries = 0; tries < 400 && (runs().length || !findMove()); tries++) fill(true);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) pos(grid[y][x], x, y);
        await wait(250);
      }

      function update() {
        if (mode === 'moves') moves = Math.max(0, totalMoves() - used); // the Sandbox slider works at once
        bar.set('s', App.fmtNum(score));
        bar.set('m', mode === 'blitz' ? Math.max(0, Math.ceil(timeLeft)) + ' s' : moves);
        if (!lvl && score > best && best) bar.set('b', App.fmtNum(score));
      }
      function startClock() {
        const t0 = performance.now();
        const id = ctx.interval(() => {
          if (over) return clearInterval(id);
          timeLeft = Math.max(0, ctx.tune('time') - (performance.now() - t0) / 1000);
          update();
          if (timeLeft <= 5 && timeLeft > 0 && Math.abs(timeLeft - Math.round(timeLeft)) < 0.13) ctx.tone(900, 0.04, 'square', 0.02);
          if (timeLeft <= 0 && !busy) { clearInterval(id); finish(T("Time's up", 'Tijd op')); }
        }, 250);
      }
      function finish(title, won) {
        if (over) return;
        over = true; busy = true;
        if (lvl) {
          if (!won) ctx.sfx.lose();
          const short = goalCol.map(([c, k], j) => (got[j] < k ? (k - got[j]) + ' ' + GEM_NAME[c] : '')).filter(Boolean);
          ctx.finish({
            win: !!won, score,
            data: { mode, maxCascade, bombs, stripes, left: moves, ice: iceN + thickN, collected: got.reduce((a, b) => a + b, 0) },
            title: won ? T('Goal reached', 'Doel gehaald') : title,
            text: won ? (moves ? T('With ' + moves + (moves === 1 ? ' move' : ' moves') + ' to spare.', 'Met ' + moves + (moves === 1 ? ' zet' : ' zetten') + ' over.') : T('On the very last move.', 'Op de allerlaatste zet.'))
              : goalScore && !goalCol.length && !(iceN + thickN) ? T('You scored ' + App.fmtNum(score) + ' of ' + App.fmtNum(goalScore) + '.', 'Je scoorde ' + App.fmtNum(score) + ' van de ' + App.fmtNum(goalScore) + '.')
                : T('Still to go: ', 'Nog te gaan: ') + short.concat(ice.size ? [T(ice.size + ' ice', ice.size + ' ijs')] : []).join(', ') + '.',
            stats: [['Score', App.fmtNum(score)], [T('Moves left', 'Zetten over'), moves], [T('Best chain', 'Langste ketting'), maxCascade ? '×' + maxCascade : '–']],
          });
          return;
        }
        ctx.setBest(mode, score, 'max');
        ctx.finish({
          win: score > 0 ? true : undefined, score,
          data: { mode, maxCascade, bombs, stripes },
          title: score > best && best ? T('New best', 'Nieuw record') : title,
          text: T('Longest chain reaction: ' + maxCascade + '.', 'Langste kettingreactie: ' + maxCascade + '.'),
          stats: [['Score', App.fmtNum(score)], [T('Best chain', 'Langste ketting'), maxCascade ? '×' + maxCascade : '–'], [T('Bombs', 'Bommen'), bombs]],
        });
      }

      // hint after a while without moving
      function clearHint() { inner.querySelectorAll('.hint').forEach((el) => el.classList.remove('hint')); hinted = false; }
      ctx.interval(() => {
        if (busy || over) return;
        idleT += 1;
        if (idleT >= ctx.tune('hint') && !hinted) { const m = findMove(); if (m) { hinted = true; m.forEach(([x, y]) => grid[y][x].el.classList.add('hint')); ctx.timeout(clearHint, 1500); } idleT = 0; }
      }, 1000);

      // input: swipe or two taps
      let down = null;
      const cellOf = (e) => { const r = inner.getBoundingClientRect(); return [Math.floor(((e.clientX - r.left) / r.width) * N), Math.floor(((e.clientY - r.top) / r.height) * N)]; };
      const select = (c) => { if (sel) { const g0 = at(sel[0], sel[1]); if (g0) g0.el.classList.remove('sel'); } sel = c; if (c) { const g1 = at(c[0], c[1]); if (g1) g1.el.classList.add('sel'); } };
      ctx.on(board, 'pointerdown', (e) => {
        if (busy || over) return;
        e.preventDefault();
        const c = cellOf(e);
        if (!at(c[0], c[1])) return;
        down = { c, x: e.clientX, y: e.clientY, done: false };
      });
      ctx.on(board, 'pointermove', (e) => {
        if (!down || down.done) return;
        const dx = e.clientX - down.x, dy = e.clientY - down.y, cs = inner.getBoundingClientRect().width / N;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < cs * 0.35) return;
        down.done = true;
        const [x, y] = down.c;
        const to = Math.abs(dx) > Math.abs(dy) ? [x + Math.sign(dx), y] : [x, y + Math.sign(dy)];
        select(null);
        trySwap(down.c, to);
      });
      ctx.on(window, 'pointerup', () => {
        if (!down) return;
        const d = down; down = null;
        if (d.done) return;
        if (sel && Math.abs(sel[0] - d.c[0]) + Math.abs(sel[1] - d.c[1]) === 1) { const a = sel; select(null); trySwap(a, d.c); }
        else if (sel && sel[0] === d.c[0] && sel[1] === d.c[1]) select(null);
        else { select(d.c); ctx.sfx.tap(); }
      });
      ctx.on(board, 'touchmove', (e) => e.preventDefault(), { passive: false });
      // keyboard: arrows move a cursor, Enter picks up the gem (or Shift+arrow) and the next arrow swaps
      let held = false;
      const hold = (v) => { held = v; const g = sel && at(sel[0], sel[1]); if (g) g.el.classList.toggle('held', v); };
      ctx.keys((e) => {
        const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        if ((e.key === 'Enter' || e.key === ' ') && sel) { e.preventDefault(); hold(!held); ctx.sfx.tap(); return; }
        if (dirs[e.key]) {
          e.preventDefault();
          const cur = sel || [3, 3];
          const nx = Math.max(0, Math.min(N - 1, cur[0] + dirs[e.key][0])), ny = Math.max(0, Math.min(N - 1, cur[1] + dirs[e.key][1]));
          if ((e.shiftKey || held) && sel) { hold(false); select(null); trySwap(cur, [nx, ny]); } else select([nx, ny]);
        }
      });

      if (!findMove()) reshuffle();
      update(); renderGoal();
    },
  });
})();
