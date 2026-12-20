(function () {
  const T = App.T;
  const css = `
  .rd-setup { --rd-sh: var(--ill-shadow); width: min(100%, 440px); box-sizing: border-box; display: flex; flex-direction: column; align-items: center; gap: 16px; padding: 18px; border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); }
  [data-theme="dark"] .rd-setup, [data-theme="dark"] .rd-arena { --rd-sh: rgba(0, 0, 0, .6); }
  .rd-setup h3 { margin: 0; font-size: 19px; letter-spacing: -.02em; }
  .rd-setup p { margin: -8px 0 0; color: var(--muted); font-size: 14px; text-align: center; }
  .rd-chips { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: 100%; }
  .rd-chip { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border: 2px solid var(--ill-ink); border-radius: 12px; font-weight: 700; font-size: 14px; background: var(--pc); color: #fff; box-shadow: 0 3px 0 var(--ill-ink); text-shadow: 0 1px 0 rgba(0, 0, 0, .3); animation: pop .25s; }
  .rd-chip i { width: 14px; height: 14px; border-radius: 50%; flex: none; background: var(--p-paper); border: 2px solid var(--ill-ink); }
  .rd-arena { --rd-sh: var(--ill-shadow); --gap: 12px; position: relative; width: 100%; max-width: 760px; height: max(440px, calc(100dvh - 170px - var(--safe-b))); display: grid; gap: var(--gap); padding-bottom: 5px; box-sizing: border-box; user-select: none; -webkit-user-select: none; touch-action: none; }
  .rd-arena.n2 { grid-template: 1fr 1fr / 1fr; }
  .rd-arena.n3 { grid-template: 1fr 1fr / 1fr 1fr; }
  .rd-arena.n3 .rd-zone:first-child { grid-column: 1 / 3; }
  .rd-arena.n4 { grid-template: 1fr 1fr / 1fr 1fr; }
  .rd-zone { position: relative; border-radius: 20px; border: 2px solid var(--ill-ink); overflow: hidden; touch-action: none; cursor: pointer; display: grid;
    background: repeating-linear-gradient(135deg, rgba(255, 255, 255, .07) 0 14px, transparent 14px 28px), var(--pc);
    box-shadow: 0 5px 0 var(--ill-ink), inset 0 -6px 0 rgba(0, 0, 0, .16); transition: transform .06s, box-shadow .06s, filter .15s; }
  .rd-zone:active { transform: translateY(3px); box-shadow: 0 2px 0 var(--ill-ink), inset 0 -4px 0 rgba(0, 0, 0, .16); }
  .rd-zone.win { box-shadow: 0 5px 0 var(--ill-ink), inset 0 0 0 5px rgba(255, 255, 255, .7); }
  .rd-zone.win .rd-card { animation: pop .3s; }
  .rd-zone.foul { background: repeating-linear-gradient(135deg, var(--ill-ink) 0 12px, #6B2328 12px 24px); }
  .rd-zone.foul .rd-card { animation: shake .35s; }
  .rd-zone.out { filter: saturate(.35) brightness(.8); }
  .rd-in { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 10px; min-height: 0; }
  .rd-zone.flip .rd-in { transform: rotate(180deg); }
  .rd-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; max-width: 340px; box-sizing: border-box; padding: 5px 10px; border-radius: 12px; background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(0, 0, 0, .3); }
  .rd-name { font-weight: 750; font-size: 15px; display: flex; align-items: center; gap: 6px; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .rd-name em { font-style: normal; }
  .rd-pips { display: flex; gap: 4px; flex: none; }
  .rd-pips i { width: 12px; height: 12px; border-radius: 50%; box-sizing: border-box; border: 2px solid var(--ill-ink); background: var(--p-cream); }
  .rd-pips i.on { background: var(--pc); animation: pop .3s; }
  .rd-task { font-size: 13px; color: var(--p-paper); background: var(--ill-ink); font-weight: 650; text-align: center; min-height: 18px; padding: 3px 12px; border-radius: 99px; max-width: 100%; box-sizing: border-box; }
  .rd-task:empty { visibility: hidden; }
  .rd-card { width: min(100%, 340px); flex: 1; max-height: 190px; min-height: 84px; border-radius: 14px; background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); box-shadow: 0 4px 0 rgba(0, 0, 0, .3), inset 0 -4px 0 rgba(168, 116, 63, .18); display: grid; place-items: center; position: relative; overflow: hidden; }
  .rd-card .big { font-size: clamp(24px, 7vw, 36px); font-weight: 900; letter-spacing: .02em; -webkit-text-stroke: 1px var(--ill-ink); }
  .rd-card .info { text-align: center; padding: 6px 10px; }
  .rd-card .info b { display: block; font-size: 18px; letter-spacing: -.01em; }
  .rd-card .info span { display: block; font-size: 13px; color: #6b6470; margin-top: 3px; }
  .rd-card .lamp { position: relative; width: 58px; height: 58px; border-radius: 50%; background: #3B4458; border: 2px solid var(--ill-ink); box-shadow: 0 4px 0 var(--ill-ink), inset 0 -5px 0 rgba(0, 0, 0, .25); transition: none; }
  .rd-card .lamp::before { content: ""; position: absolute; left: 22%; top: 18%; width: 28%; height: 14%; border-radius: 99px; background: rgba(255, 255, 255, .35); transform: rotate(-28deg); }
  .rd-card .lamp.on { background: #5FD36F; box-shadow: 0 4px 0 var(--ill-ink), inset 0 -5px 0 rgba(0, 0, 0, .15), 0 0 0 7px rgba(95, 211, 111, .3), 0 0 34px rgba(95, 211, 111, .8); animation: pop .18s; }
  .rd-card .pair { display: flex; gap: 22px; }
  .rd-card .pair svg { width: 54px; height: 54px; overflow: visible; }
  .rd-card .sky { position: absolute; inset: 8px; }
  .rd-card .sky svg { position: absolute; width: 26px; height: 26px; transform: translate(-50%, -50%); overflow: visible; }
  .rd-card .msg { font-size: 20px; font-weight: 800; letter-spacing: -.01em; }
  .rd-key { position: absolute; right: 10px; bottom: 10px; font-size: 11px; color: var(--ill-ink); font-weight: 750; border: 2px solid var(--ill-ink); border-radius: 6px; padding: 1px 6px; background: var(--p-paper); box-shadow: 0 2px 0 var(--ill-ink); }
  .rd-zone.flip .rd-key { right: auto; bottom: auto; left: 10px; top: 10px; transform: rotate(180deg); }
  @media (pointer: coarse) { .rd-key { display: none; } }
  .rd-arena.n1 { grid-template: 1fr / 1fr; max-width: 560px; }
  /* a phone on its side (the shell's own fitting steps aside, data-fit-self): the arena fills the screen, two players side by side */
  @media (orientation: landscape) and (max-height: 600px) {
    .rd-arena { --gap: 10px; }
    .rd-arena.n2 { grid-template: 1fr / 1fr 1fr; }
    .rd-arena.n3 { grid-template: 1fr / 1fr 1fr 1fr; }
    .rd-arena.n3 .rd-zone:first-child { grid-column: auto; }
  }
  .rd-card .big.sm { font-size: clamp(20px, 6vw, 30px); }
  .rd-card .arrows { font-size: clamp(30px, 9vw, 46px); font-weight: 900; letter-spacing: .06em; color: var(--ill-ink); }
  .rd-opts { display: flex; flex-direction: column; align-items: center; gap: 8px; width: 100%; }
  .rd-opts small { color: var(--muted); font-size: 12px; font-weight: 650; text-transform: uppercase; letter-spacing: .06em; }
  `;
  const GOAL = 5;
  const DEF_COLORS = ['#3A78C9', '#D6453D', '#4E9F5E', '#EE8E33'];
  const KEYS = ['a', 'l', 'z', 'm'];
  // colour words: the first (red) is the target word in Stroop
  const WORDS = [[T('RED', 'ROOD'), '#D6453D'], [T('BLUE', 'BLAUW'), '#3A78C9'], [T('GREEN', 'GROEN'), '#4E9F5E'], [T('YELLOW', 'GEEL'), '#F2C641']];
  const SHAPES = {
    circle: '<circle cx="12" cy="12" r="8.5"/>',
    square: '<rect x="4" y="4" width="16" height="16" rx="2"/>',
    triangle: '<path d="M12 3.5l9 16H3z"/>',
    diamond: '<path d="M12 2.5l8.5 9.5-8.5 9.5L3.5 12z"/>',
    star: '<path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/>',
  };
  const TASKS = {
    green: { title: T('Tap as soon as it turns green', 'Tik zodra het groen wordt') },
    stroop: { title: T('Tap when it says RED', 'Tik als er ROOD staat') },
    shapes: { title: T('Tap when the two shapes match', 'Tik als de twee vormen gelijk zijn') },
    stars: { title: T('Tap at exactly 5 stars', 'Tik bij precies 5 sterren') },
    sum: { title: T('Tap when the sum is 10', 'Tik als de som 10 is') },
    wordcolor: { title: T('Tap when word and colour match', 'Tik als woord en kleur kloppen') },
    arrows: { title: T('Tap when all arrows point the same way', 'Tik als alle pijlen dezelfde kant op wijzen') },
    fruit: { title: T('Tap on a piece of fruit', 'Tik bij een stuk fruit') },
  };
  const CLASSIC = ['green', 'stroop', 'shapes', 'stars'], NEW = ['sum', 'wordcolor', 'arrows', 'fruit'];
  const FRUIT = App.lang === 'nl' ? ['APPEL', 'PEER', 'BANAAN', 'KERS', 'DRUIF', 'MANGO', 'CITROEN', 'PRUIM', 'KIWI', 'MELOEN'] : ['APPLE', 'PEAR', 'BANANA', 'CHERRY', 'GRAPE', 'MANGO', 'LEMON', 'PLUM', 'KIWI', 'MELON'];
  const THINGS = App.lang === 'nl' ? ['STOEL', 'FIETS', 'LAMP', 'BOEK', 'SOK', 'EMMER', 'KLOK', 'PAN', 'SLEUTEL', 'TAFEL', 'HAMER', 'JAS'] : ['CHAIR', 'BIKE', 'LAMP', 'BOOK', 'SOCK', 'BUCKET', 'CLOCK', 'PAN', 'KEY', 'TABLE', 'HAMMER', 'COAT'];

  /* Solo levels: get enough rounds right, each within the target time. */
  const LV_WORLDS = [
    ['green', 'shapes', 'stroop', 'stars'],
    ['stroop', 'wordcolor', 'shapes', 'green'],
    ['stars', 'sum', 'fruit', 'shapes'],
    ['arrows', 'green', 'wordcolor', 'sum'],
    ['green', 'stroop', 'shapes', 'stars', 'sum', 'wordcolor', 'arrows', 'fruit'],
  ];
  const sec = (ms) => { const v = String(Math.round(ms / 100) / 10); return T(v, v.replace('.', ',')); };
  const secs = (ms) => sec(ms) + ' s';
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  /* Sandbox values (docs/game-contract.md), for the party game on one device. The solo levels keep their own target times. */
  const TUNE = [
    { key: 'gap', name: T('Picture time', 'Tijd per plaatje'), desc: T('How long each picture stays before the next one.', 'Hoe lang elk plaatje blijft staan voor het volgende komt.'), min: 500, max: 2500, step: 50, def: 1050, fmt: secs },
    { key: 'late', name: T('Time to react', 'Tijd om te reageren'), desc: T('How long you have to tap once the right one shows.', 'Hoe lang je hebt om te tikken als de goede verschijnt.'), min: 0.4, max: 3, step: 0.05, def: 1, fmt: pct(1) },
    { key: 'ready', name: T('Pause between rounds', 'Pauze tussen rondes'), desc: T('How long the task is shown before the round starts.', 'Hoe lang de opdracht te zien is voordat de ronde begint.'), min: 600, max: 5000, step: 100, def: 2100, fmt: secs },
    { key: 'wait', name: T('Random wait for green', 'Willekeurige wachttijd op groen'), desc: T('Up to how much extra time the light may take to turn green.', 'Tot hoeveel extra tijd het lampje nodig mag hebben om groen te worden.'), min: 0, max: 8000, step: 100, def: 3200, fmt: secs },
    { key: 'foul', name: T('Penalty for a wrong tap', 'Straf voor fout tikken'), desc: T('Points lost for tapping too early or on the wrong one.', 'Punten die je kwijtraakt als je te vroeg of fout tikt.'), min: 0, max: 3, step: 1, def: 1 },
  ];
  /* Endless (k): rounds rise from 10 towards 14 and the target time drops from 0.7 towards 0.6 s (a human limit);
     the task mix rotates through the worlds and the full set. */
  const LV_ENDLESS = [4, 3, 1, 2, 0].map((w) => LV_WORLDS[w]);
  function rdLevel(n, k) {
    const w = Math.floor((n - 1) / 10), i = (n - 1) % 10, G = App.levels;
    const pool = k ? G.cycle(k, LV_ENDLESS) : LV_WORLDS[w];
    const tasks = k || w === 4 ? pool : pool.slice(0, Math.min(pool.length, 1 + Math.ceil((i + 1) / 3)));
    const rounds = k ? Math.round(G.grow(k, 10, 14, 30)) : [5, 6, 6, 7, 8][w] + (i >= 5 ? 1 : 0) + (w === 4 && i >= 8 ? 1 : 0);
    const need = rounds - (!k && w < 2 && i < 5 ? 2 : 1);
    const limit = Math.round((k ? G.grow(k, 700, 575, 40) : [1500, 1200, 1400, 1000, 900][w] - i * [40, 30, 40, 25, 25][w]) / 50) * 50;
    return {
      options: { tasks: tasks.join(','), rounds, need, limit },
      goal: T('Get ' + need + ' of ' + rounds + ' rounds, each within ' + sec(limit) + ' s', 'Haal ' + need + ' van ' + rounds + ' rondes, steeds binnen ' + sec(limit) + ' s'),
      stars: (r) => { const m = r.data ? r.data.misses : 9; return m === 0 ? 3 : m <= 1 ? 2 : 1; },
      starsText: T('Stars: 3★ with no misses · 2★ with one miss', 'Sterren: 3★ zonder misser · 2★ met één misser'),
    };
  }

  App.register({
    id: 'reaction-duel', name: T('Reaction Duel', 'Reactieduel'), cat: 'arcade',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the time per picture, the time to react, the pauses and the penalty.', 'Zandbak: speel met de tijd per plaatje, de tijd om te reageren, de pauzes en de straf.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') },
      { by: 'IAMichan', date: '2026-12-12', what: T('Fits a phone on its side.', 'Past op een liggende telefoon.') },
      { by: 'IAMichan', date: '2026-12-12', what: T('The result stays on screen when everyone is out.', 'De uitslag blijft staan als iedereen eruit is.') }
    ],
    tune: TUNE,
    desc: T('2 to 4 players around one screen: who taps right first?', 'Met 2 tot 4 spelers rond één scherm: wie tikt het eerst goed?'),
    tags: 'party feest samen reactie snel stroop snap',
    duel: false,
    setup: true,
    players: { min: 2, max: 4 },
    icon: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 3v18M3 12h18"/><circle cx="7.5" cy="7.5" r="1.2"/><circle cx="16.5" cy="16.5" r="1.2"/>',
    bestLabel: (s) => { const v = s.get('stat:games', 0); return v ? T(v + (v === 1 ? ' game played' : ' games played'), v + '× gespeeld') : null; },
    controls: [
      { keys: ['Space', 'Enter'], pad: 'A', touch: T('Tap your zone', 'Tik op je vak'), do: T('Tap (alone)', 'Tikken (alleen)') },
    ],
    help: T(`<p>A party game for 2 to 4 players around one device. Everyone gets their own zone, turned towards their side of the table.</p>
      <ul><li>Each round has a different task: tap when it turns green, when it says <b>RED</b> (in any colour), when the two shapes match, or at exactly 5 stars.</li>
      <li>Whoever taps right first gets a point. Too early or wrong costs a point and you're out for that round.</li>
      <li>First to ${GOAL} points wins. On a keyboard, players tap with A, L, Z and M.</li></ul>
      <p><b>New tasks</b>: tap when the sum is 10, when word and colour match (BLUE in blue), when all arrows point the same way, or at a piece of fruit.</p>
      <p><b>Variants</b>: choose <b>Classic</b> (the four original tasks), <b>New</b> (only the new ones) or <b>All</b>, and play to 3, 5 or 10 points.</p>
      <p>On your own? In the <b>levels</b> you play solo against the clock: get enough rounds right, each within the target time.</p>`, `<p>Een feestspel voor 2 tot 4 spelers rond één toestel. Iedereen krijgt een eigen vak, gedraaid naar zijn kant van de tafel.</p>
      <ul><li>Elke ronde is er een andere opdracht: tik als het groen wordt, als er <b>ROOD</b> staat (in welke kleur dan ook), als de twee vormen gelijk zijn of bij precies 5 sterren.</li>
      <li>Wie het eerst goed tikt, krijgt een punt. Te vroeg of fout kost een punt en je ligt eruit voor die ronde.</li>
      <li>Wie als eerste ${GOAL} punten heeft, wint. Op een toetsenbord tikken spelers met A, L, Z en M.</li></ul>
      <p><b>Nieuwe opdrachten</b>: tik als de som 10 is, als woord en kleur kloppen (BLAUW in blauw), als alle pijlen dezelfde kant op wijzen of bij een stuk fruit.</p>
      <p><b>Varianten</b>: kies <b>Klassiek</b> (de vier oude opdrachten), <b>Nieuw</b> (alleen de nieuwe) of <b>Alles</b>, en speel tot 3, 5 of 10 punten.</p>
      <p>Alleen? In de <b>levels</b> speel je solo tegen de klok: haal genoeg rondes goed, steeds binnen de doeltijd.</p>`),
    css,
    levels: {
      count: 50,
      get: rdLevel,
      endless: (k, n) => rdLevel(n, k),
      worlds: [[T('Warm-up', 'Opwarmen'), 1], [T('Colours and Shapes', 'Kleuren en vormen'), 11], [T('Counting and Sums', 'Tellen en rekenen'), 21], [T('Arrow Storm', 'Pijlenregen'), 31], [T('Lightning', 'Bliksem'), 41]],
    },
    achievements: [
      { id: 'four', name: T('Full Table', 'Volle tafel'), desc: T('Play a Reaction Duel with 4 players.', 'Speel een reactieduel met 4 spelers.'), icon: 'users', test: (e) => e.data && e.data.n === 4 },
      { id: 'flawless', name: T('Flawless', 'Foutloos'), desc: T('Win a Reaction Duel without a single mistake.', 'Win een reactieduel zonder één fout.'), icon: 'check', test: (e) => e.data && e.data.n >= 2 && e.data.winnerFouls === 0 },
      { id: 'quick', name: T('Quick Finger', 'Flitsvinger'), desc: T('Tap correctly within 300 ms.', 'Tik binnen 300 ms raak.'), icon: 'bolt', test: (e) => e.data && e.data.fastest < 300 },
      { id: 'marathon', name: 'Marathon', desc: T('Play a Reaction Duel to 10 points.', 'Speel een reactieduel tot 10 punten uit.'), icon: 'clock', test: (e) => e.data && e.data.n >= 2 && e.data.goal === 10 },
      { id: 'short', name: T('Short and Sweet', 'Kort en krachtig'), desc: T('Win to 3 points without anyone else scoring.', 'Win tot 3 punten zonder dat een ander scoort.'), icon: 'crown', test: (e) => e.data && e.data.n >= 2 && e.data.goal === 3 && e.data.othersZero },
      { id: 'perfect', name: T('Perfect Run', 'Perfecte reeks'), desc: T('Complete a level without a single miss.', 'Haal een level zonder één misser.'), icon: 'starFill', test: (e) => e.mode === 'level' && e.win && e.data && e.data.misses === 0 },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const opt = (k, d) => (ctx.locked && !(k in ctx.session.options) ? d : ctx.option(k, d));
      if (lvl) {
        const tasks = String(opt('tasks', 'green')).split(',').filter((t) => TASKS[t]);
        return play([{ name: T('You', 'Jij'), color: DEF_COLORS[0] }], { tasks: tasks.length ? tasks : ['green'], rounds: opt('rounds', 6), need: opt('need', 5), limit: opt('limit', 1200) });
      }
      const set = opt('set', 'all');
      const goalN = opt('goal', GOAL);
      const pool = set === 'classic' ? CLASSIC : set === 'new' ? NEW : CLASSIC.concat(NEW);
      if (ctx.mode === 'local' && ctx.players && ctx.players.length >= 2) return play(ctx.players.slice(0, 4).map((p, i) => ({ name: p.name, avatar: p.avatar, color: p.color || DEF_COLORS[i] })));

      // opened solo: quick choice of the number of players
      let n = ctx.setting('n', 2);
      const chips = h('div', { class: 'rd-chips' });
      const renderChips = () => chips.replaceChildren(...Array.from({ length: n }, (_, i) => h('div', { class: 'rd-chip', style: { '--pc': DEF_COLORS[i] } }, h('i'), T('Player ', 'Speler ') + (i + 1))));
      renderChips();
      const setup = h('div', { class: 'rd-setup' },
        h('h3', null, T('How many players?', 'Hoeveel spelers?')),
        h('p', null, T('Lay the device flat in the middle. Everyone taps in their own zone.', 'Leg het toestel plat in het midden. Iedereen tikt in het eigen vak.')),
        ctx.seg([[2, T('2 players', '2 spelers')], [3, T('3 players', '3 spelers')], [4, T('4 players', '4 spelers')]], n, (v) => { n = v; ctx.setSetting('n', v); renderChips(); }),
        chips,
        h('div', { class: 'rd-opts' }, h('small', null, T('Tasks', 'Opdrachten')), ctx.optionSeg('set', [['all', T('All', 'Alles')], ['classic', T('Classic', 'Klassiek')], ['new', T('New', 'Nieuw')]], 'all'), h('small', null, T('Play to', 'Spelen tot')), ctx.optionSeg('goal', [[3, T('3 points', '3 punten')], [5, T('5 points', '5 punten')], [10, T('10 points', '10 punten')]], GOAL)),
        h('button', { class: 'btn primary block', onclick: () => { setup.remove(); play(Array.from({ length: n }, (_, i) => ({ name: T('Player ', 'Speler ') + (i + 1), color: DEF_COLORS[i] }))); } }, 'Start'));
      root.appendChild(setup);

      function play(players, solo) {
        const N = players.length;
        const GOALP = solo ? solo.rounds : goalN;
        const scores = players.map(() => 0), fouls = players.map(() => 0);
        let hits = 0, misses = 0, fastest = Infinity;
        const arena = h('div', { dataset: { fitSelf: '' }, class: 'rd-arena n' + N });
        const flipFor = (i) => (N === 1 ? false : N === 2 ? i === 0 : N === 3 ? i === 0 : i < 2);
        const zones = players.map((p, i) => {
          const pips = h('div', { class: 'rd-pips' }, Array.from({ length: GOALP }, () => h('i')));
          const task = h('div', { class: 'rd-task' });
          const card = h('div', { class: 'rd-card' });
          const el = h('div', { class: 'rd-zone' + (flipFor(i) ? ' flip' : ''), style: { '--pc': p.color } },
            h('div', { class: 'rd-in' }, h('div', { class: 'rd-head' }, h('div', { class: 'rd-name' }, p.avatar ? App.profile.avatar(p.avatar, 22) : null, p.name), pips), task, card),
            h('span', { class: 'rd-key' }, KEYS[i].toUpperCase()));
          el.style.setProperty('--pc', p.color);
          ctx.on(el, 'pointerdown', (e) => { e.preventDefault(); tap(i); });
          ctx.on(el, 'contextmenu', (e) => e.preventDefault());
          arena.appendChild(el);
          return { el, pips, task, card };
        });
        root.appendChild(arena);
        // fill the remaining screen height, regardless of bars above the game
        const fit = () => { const top = arena.getBoundingClientRect().top + window.scrollY; arena.style.height = Math.max(innerWidth > innerHeight && innerHeight <= 600 ? 220 : 420, Math.round(window.innerHeight - top - 20)) + 'px'; };
        fit(); requestAnimationFrame(fit);
        ctx.on(window, 'resize', fit);
        ctx.keys((e) => {
          if (solo && (e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); return tap(0); }
          const i = KEYS.indexOf(e.key.toLowerCase()); if (i >= 0 && i < N && !e.repeat) { e.preventDefault(); tap(i); }
        });

        const renderPips = (i) => [...zones[i].pips.children].forEach((d, k) => d.classList.toggle('on', k < scores[i]));
        const setTask = (t) => zones.forEach((z) => (z.task.textContent = t));
        const setCard = (html) => zones.forEach((z) => (z.card.innerHTML = html));
        const setZoneCard = (i, html) => (zones[i].card.innerHTML = html);

        let order = [], round = 0, phase = 'intro', target = false, out = new Set(), token = 0, stimT = 0;
        const taskName = () => { if (!order.length) order = ctx.shuffle((solo ? solo.tasks : pool).slice()); return order.shift(); };

        /* ---------- stimuli ---------- */
        const svg = (inner, color, extra) => `<svg viewBox="0 0 24 24" ${extra || ''} fill="${color}" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round">${inner}</svg>`;
        function stimGreen(on) { return `<div class="lamp${on ? ' on' : ''}"></div>`; }
        function stimStroop(isTarget) {
          let word, ink;
          if (isTarget) { word = WORDS[0][0]; ink = ctx.pick(WORDS.slice(1))[1]; if (ctx.rng.next() < 0.25) ink = WORDS[0][1]; }
          else { const w = ctx.pick(WORDS.slice(1)); word = w[0]; ink = ctx.rng.next() < 0.45 ? WORDS[0][1] : ctx.pick(WORDS.filter((x) => x[0] !== word))[1]; }
          return `<div class="big" style="color:${ink}">${word}</div>`;
        }
        function stimShapes(isTarget) {
          const keys = Object.keys(SHAPES);
          const a = ctx.pick(keys);
          let b = a;
          if (!isTarget) while (b === a) b = ctx.pick(keys);
          const col = 'var(--p-purple)';
          return `<div class="pair">${svg(SHAPES[a], col)}${svg(SHAPES[b], col)}</div>`;
        }
        function stimStars(isTarget) {
          let count = 5;
          if (!isTarget) { const opts = [2, 3, 4, 6, 7]; count = ctx.pick(opts); }
          // positions on a 5×3 grid so stars don't overlap
          const cells = ctx.shuffle(Array.from({ length: 15 }, (_, k) => k)).slice(0, count);
          const stars = cells.map((k) => { const cx = 10 + (k % 5) * 20 + (ctx.rng.next() - 0.5) * 6, cy = 18 + Math.floor(k / 5) * 32 + (ctx.rng.next() - 0.5) * 8; return `<svg viewBox="0 0 24 24" style="left:${cx}%;top:${cy}%" fill="#F2C641" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round">${SHAPES.star}</svg>`; });
          return `<div class="sky">${stars.join('')}</div>`;
        }

        function stimSum(isTarget) {
          let a, b;
          if (isTarget) { a = 1 + ctx.rand(9); b = 10 - a; }
          else { const tot = ctx.pick([7, 8, 9, 11, 12, 13]); a = Math.max(1, Math.min(9, 1 + ctx.rand(9))); if (a >= tot) a = tot - 1; b = tot - a; if (b > 9) { b = 9; a = tot - 9; } }
          return `<div class="big" style="color:var(--ill-ink)">${a} + ${b}</div>`;
        }
        function stimWordColor(isTarget) {
          const w = ctx.pick(WORDS);
          const ink = isTarget ? w[1] : ctx.pick(WORDS.filter((x) => x !== w))[1];
          return `<div class="big" style="color:${ink}">${w[0]}</div>`;
        }
        function stimArrows(isTarget) {
          const d = ctx.rng.next() < 0.5 ? '←' : '→', o = d === '←' ? '→' : '←';
          const arr = [d, d, d, d, d];
          if (!isTarget) { const k = ctx.rand(5); arr[k] = o; if (ctx.rng.next() < 0.3) arr[(k + 2) % 5] = o; }
          return `<div class="arrows">${arr.join('')}</div>`;
        }
        function stimFruit(isTarget) {
          const w = ctx.pick(isTarget ? FRUIT : THINGS);
          return `<div class="big${w.length > 6 ? ' sm' : ''}" style="color:var(--ill-ink)">${w}</div>`;
        }
        const STIM = { stroop: stimStroop, shapes: stimShapes, stars: stimStars, sum: stimSum, wordcolor: stimWordColor, arrows: stimArrows, fruit: stimFruit };

        /* ---------- rounds ---------- */
        // after a finished round: continue, or (solo) done after the last round
        function afterRound(my, ms) {
          ctx.timeout(() => { if (my !== token) return; if (solo && round >= solo.rounds) endSolo(); else nextRound(); }, ms);
        }
        function nextRound() {
          const my = ++token;
          round++;
          out = new Set(); target = false; phase = 'intro';
          zones.forEach((z) => z.el.classList.remove('win', 'foul', 'out'));
          const t = taskName();
          setTask(T('Round ', 'Ronde ') + round + (solo ? T(' of ', ' van ') + solo.rounds : ''));
          setCard(`<div class="info"><b>${TASKS[t].title}</b><span>${T('Ready…', 'Klaar…')}</span></div>`);
          ctx.timeout(() => { if (my === token) run(t, my); }, ctx.tune('ready'));
        }

        function run(t, my) {
          phase = 'live';
          setTask(TASKS[t].title);
          if (t === 'green') {
            setCard(stimGreen(false));
            ctx.timeout(() => { if (my !== token || phase !== 'live') return; target = true; stimT = performance.now(); setCard(stimGreen(true)); ctx.tone(880, 0.08, 'sine', 0.05); timeoutRound(my, solo ? solo.limit : 2500 * ctx.tune('late')); }, 1300 + ctx.rng.next() * ctx.tune('wait'));
            return;
          }
          const make = STIM[t] || stimStroop;
          const hit = 2 + ctx.rand(5); // which picture is the hit
          // read once per round: the slow tasks (counting, sums) get 200 ms more
          const gap = ctx.tune('gap') + (t === 'stars' || t === 'arrows' || t === 'sum' ? 200 : 0);
          let k = 0;
          const show = () => {
            if (my !== token || phase !== 'live') return; // everyone was out already: keep the message up
            const isT = k === hit;
            target = isT;
            setCard(make(isT));
            k++;
            if (isT) { stimT = performance.now(); timeoutRound(my, solo ? solo.limit : (gap + 500) * ctx.tune('late')); return; }
            ctx.timeout(show, gap);
          };
          show();
        }

        function timeoutRound(my, ms) {
          ctx.timeout(() => {
            if (my !== token || phase !== 'live') return;
            phase = 'done';
            if (solo) { misses++; zones[0].el.classList.add('out'); }
            setTask(solo ? T('Too slow', 'Te traag') : T('Nobody was in time', 'Niemand was op tijd'));
            setCard('<div class="msg" style="color:#6b6470">' + T('Too late', 'Te laat') + '</div>');
            afterRound(my, 1500);
          }, ms);
        }

        function tap(i) {
          if (phase !== 'live' || out.has(i)) return;
          if (!target) {
            // too early or wrong
            out.add(i);
            fouls[i]++;
            if (solo) misses++;
            else scores[i] = Math.max(0, scores[i] - ctx.tune('foul'));
            renderPips(i);
            zones[i].el.classList.add('foul');
            const pen = ctx.tune('foul');
            setZoneCard(i, '<div class="msg" style="color:var(--p-red)">' + (solo || !pen ? T('Wrong', 'Fout') : T('Wrong, −' + pen, 'Fout, −' + pen)) + '</div>');
            ctx.sfx.bad(); ctx.vibrate(30);
            if (out.size >= N) {
              phase = 'done';
              const my = token;
              setTask(solo ? T('Wrong tap', 'Fout getikt') : T('Everyone is out', 'Iedereen lag eruit'));
              afterRound(my, 1500);
            }
            return;
          }
          phase = 'done';
          const ms = Math.round(performance.now() - stimT);
          fastest = Math.min(fastest, ms);
          scores[i]++; hits++;
          renderPips(i);
          ctx.sfx.good(); ctx.vibrate(15);
          zones.forEach((z, j) => {
            if (j === i) { z.el.classList.add('win'); z.card.innerHTML = `<div class="info"><b style="color:var(--ill-ink)">${T('+1 point', '+1 punt')}</b><span>${ms} ms</span></div>`; }
            else if (!out.has(j)) { z.el.classList.add('out'); z.card.innerHTML = `<div class="info"><b>${players[i].name}</b><span>${T('was faster', 'was sneller')}</span></div>`; }
          });
          setTask(solo ? T('Hit in ' + ms + ' ms', 'Raak in ' + ms + ' ms') : T(players[i].name + ' scores', players[i].name + ' scoort'));
          const my = token;
          if (solo) return afterRound(my, 1200);
          if (scores[i] >= goalN) return ctx.timeout(() => end(i), 1100);
          ctx.timeout(() => { if (my === token) nextRound(); }, 1600);
        }

        function endSolo() {
          phase = 'over';
          const win = hits >= solo.need;
          ctx.finish({
            win, score: hits,
            data: { hits, misses, fastest: fastest === Infinity ? null : fastest, n: 1 },
            title: win ? T('Made it', 'Gehaald') : T('Not quite', 'Niet gehaald'),
            text: T(hits + ' of ' + solo.rounds + ' rounds right' + (win ? '.' : ', you needed ' + solo.need + '.'), hits + ' van de ' + solo.rounds + ' rondes goed' + (win ? '.' : ', nodig waren er ' + solo.need + '.')),
            stats: [[T('Right', 'Goed'), hits], [T('Missed', 'Mis'), misses], [T('Fastest', 'Snelste'), fastest === Infinity ? '–' : fastest + ' ms']],
          });
        }

        function end(w) {
          ctx.setStat('games', ctx.stat('games', 0) + 1);
          const ranking = players.map((p, i) => [p.name, scores[i]]).sort((a, b) => b[1] - a[1]);
          const order = players.map((_, i) => i).sort((a, b) => scores[b] - scores[a] || (a === w ? -1 : b === w ? 1 : a - b));
          ctx.finish({
            win: true, winner: w, ranking: order, points: scores.slice(),
            data: { n: N, goal: goalN, rounds: round, winnerFouls: fouls[w], fastest: fastest === Infinity ? null : fastest, othersZero: scores.every((v, j) => j === w || v === 0) },
            title: T(players[w].name + ' wins', players[w].name + ' wint'),
            text: T('First to ' + goalN + ' points, after ' + round + (round === 1 ? ' round.' : ' rounds.'), 'Als eerste ' + goalN + ' punten, na ' + round + ' rondes.'),
            stats: ranking.map(([nm, s]) => [nm, s + (s === 1 ? T(' point', ' punt') : T(' points', ' punten'))]),
          });
        }

        zones.forEach((_, i) => renderPips(i));
        setTask(T('Get your finger ready', 'Leg je vinger klaar'));
        if (solo) setCard('<div class="info"><b>' + T('Get ' + solo.need + ' of ' + solo.rounds + ' rounds', 'Haal ' + solo.need + ' van ' + solo.rounds + ' rondes') + '</b><span>' + T('Tap each time within ' + sec(solo.limit) + ' seconds', 'Tik steeds binnen ' + sec(solo.limit) + ' seconde') + '</span></div>');
        else setCard('<div class="info"><b>' + T('First to ' + goalN + ' points', 'Eerst tot ' + goalN + ' punten') + '</b><span>' + ({ 0: T('Too early or wrong: out for that round', 'Te vroeg of fout: die ronde lig je eruit'), 1: T('Too early or wrong costs a point', 'Te vroeg of fout kost een punt') }[ctx.tune('foul')] || T('Too early or wrong costs ' + ctx.tune('foul') + ' points', 'Te vroeg of fout kost ' + ctx.tune('foul') + ' punten')) + '</span></div>');
        ctx.timeout(nextRound, 1800);
      }
    },
  });
})();
