(function () {
  const T = App.T;
  const css = `
  .rf { --rf-sh: var(--ill-shadow); --lamp: var(--p-yellow); width: min(100%, 520px); aspect-ratio: 4 / 5; max-height: 62vh; box-sizing: border-box; border-radius: 26px; border: 2px solid var(--ill-ink); background: var(--p-navy); color: var(--p-paper);
    box-shadow: 0 6px 0 var(--rf-sh), inset 0 -8px 0 rgba(0, 0, 0, .2); display: grid; place-items: center; text-align: center; cursor: pointer; user-select: none; -webkit-user-select: none; touch-action: none; transition: background .12s, transform .06s, box-shadow .06s; padding: 20px; outline-offset: 4px; }
  [data-theme="dark"] .rf { --rf-sh: rgba(0, 0, 0, .6); border-color: #000; }
  .rf:active { transform: translateY(3px); box-shadow: 0 3px 0 var(--rf-sh), inset 0 -6px 0 rgba(0, 0, 0, .2); }
  .rf-lamp { position: relative; width: min(46vw, 180px); max-height: 26vh; aspect-ratio: 1; margin: 0 auto 18px; border-radius: 50%; background: var(--lamp); border: 2px solid var(--ill-ink);
    box-shadow: 0 7px 0 var(--ill-ink), inset 0 -10px 0 rgba(0, 0, 0, .18); display: grid; place-items: center; color: var(--ill-ink); }
  .rf-lamp::before { content: ""; position: absolute; left: 20%; top: 16%; width: 26%; height: 12%; border-radius: 99px; background: rgba(255, 255, 255, .55); transform: rotate(-28deg); }
  .rf-lamp svg { width: 40%; height: 40%; stroke: currentColor; fill: none; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  .rf h3 { margin: 0; font-size: clamp(26px, 8vw, 40px); letter-spacing: -.03em; font-weight: 800; font-variant-numeric: tabular-nums; }
  .rf p { margin: 8px 0 0; font-size: 15px; color: rgba(251, 246, 234, .72); }
  .rf.wait { --lamp: #8E2B26; }
  .rf.wait .rf-lamp { box-shadow: 0 7px 0 var(--ill-ink), inset 0 -10px 0 rgba(0, 0, 0, .25), inset 0 0 0 10px rgba(0, 0, 0, .12); }
  .rf.wait h3 { color: var(--p-paper); }
  .rf.go { --lamp: #7FE08F; background: var(--p-green); transition: none; }
  .rf.go .rf-lamp { box-shadow: 0 7px 0 var(--ill-ink), inset 0 -10px 0 rgba(0, 0, 0, .12), 0 0 0 10px rgba(255, 255, 255, .25), 0 0 60px rgba(200, 255, 200, .8); animation: pop .18s; }
  .rf.go p { color: rgba(255, 255, 255, .85); }
  .rf.early { --lamp: var(--p-red); background: #5A1E22; }
  .rf.early .rf-lamp { animation: shake .35s; color: #fff; }
  .rf.early h3 { color: #FFB4AE; }
  .rf.res { --lamp: var(--p-teal); }
  .rf.res .rf-lamp { color: #fff; }
  .rf.res h3 { color: var(--p-yellow); animation: pop .3s; }
  .rf-dots { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
  .rf-dots span { min-width: 58px; height: 32px; padding: 0 8px; box-sizing: border-box; border-radius: 10px; border: 2px solid var(--ill-ink); background: var(--p-cream); color: #8a8190; box-shadow: 0 3px 0 var(--ill-ink); display: grid; place-items: center; font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .rf-dots span.done { color: var(--ill-ink); background: var(--p-paper); }
  .rf-dots span.cur { background: var(--p-yellow); color: var(--ill-ink); }
  .rf.decoy { background: var(--dc); transition: none; }
  .rf.decoy .rf-lamp { --lamp: var(--dc); box-shadow: 0 7px 0 var(--ill-ink), inset 0 -10px 0 rgba(0, 0, 0, .15), 0 0 0 8px rgba(255, 255, 255, .18); }
  .rf.decoy p { color: rgba(255, 255, 255, .85); }
  .rf-want { display: inline-block; padding: 2px 10px; border-radius: 99px; border: 2px solid var(--ill-ink); background: var(--want); color: #fff; text-shadow: 0 1px 0 rgba(0, 0, 0, .35); font-weight: 800; }
  .rf-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; width: min(78vw, 300px); margin: 0 auto 14px; }
  .rf-cell { aspect-ratio: 1; border-radius: 50%; border: 2px solid var(--ill-ink); background: #3B4458; box-shadow: 0 5px 0 var(--ill-ink), inset 0 -6px 0 rgba(0, 0, 0, .25); position: relative; }
  .rf-cell::before { content: ""; position: absolute; left: 22%; top: 16%; width: 28%; height: 13%; border-radius: 99px; background: rgba(255, 255, 255, .3); transform: rotate(-28deg); }
  .rf-cell.on { background: #7FE08F; box-shadow: 0 5px 0 var(--ill-ink), inset 0 -6px 0 rgba(0, 0, 0, .12), 0 0 0 6px rgba(127, 224, 143, .35), 0 0 30px rgba(127, 224, 143, .8); animation: pop .18s; }
  .rf-cell.bad { background: var(--p-red); }
  .rf-cell.fake { background: var(--p-orange); }
  .rf-cell.on::after, .rf-cell.fake::after { content: ""; position: absolute; inset: 24%; background: var(--cb-8) center / contain no-repeat; }
  .rf-cell.fake::after { background-image: var(--cb-1); }
  .rf-cell.hit { background: var(--p-teal); }
  .rf-cell.hit::after { content: "✓"; position: absolute; inset: 0; display: grid; place-items: center; color: #fff; font-size: 26px; font-weight: 800; text-shadow: 0 1px 0 rgba(0, 0, 0, .4); }
  .rf.stop { --lamp: var(--p-red); background: color-mix(in srgb, var(--p-red) 40%, var(--p-navy)); transition: none; }
  .rf.stop .rf-lamp { color: #fff; box-shadow: 0 7px 0 var(--ill-ink), inset 0 -10px 0 rgba(0, 0, 0, .2), 0 0 0 8px rgba(255, 255, 255, .2); }
  .rf.stop p { color: rgba(255, 255, 255, .85); }
  .rf.grid { cursor: default; }
  .rf.grid.go { background: var(--p-navy); }
  .rf-opts { flex-wrap: wrap; justify-content: center; gap: 8px; }
  `;
  const ROUNDS = 5, PENALTY = 100;
  // target colours for 'Pick the colour' (name, colour)
  const HUES = [[T('green', 'groen'), '#4E9F5E'], [T('blue', 'blauw'), '#3A78C9'], [T('purple', 'paars'), '#8B5FBF'], [T('orange', 'oranje'), '#EE8E33'], [T('pink', 'roze'), '#E0679A']];
  const DECOY = ['#EE8E33', '#3A78C9', '#8B5FBF', '#E0679A'];
  const ms = (v) => v + ' ms';
  const secs = (v) => { const t = String(Math.round(v / 100) / 10); return T(t + ' s', t.replace('.', ',') + ' s'); };
  /* Sandbox values (docs/game-contract.md); levels keep their own rounds and decoys. */
  const TUNE = [
    { key: 'rounds', name: T('Rounds', 'Rondes'), min: 1, max: 10, step: 1, def: ROUNDS, restart: true },
    { key: 'penalty', name: T('Penalty', 'Straftijd'), desc: T('Added to your total when you tap too early.', 'Komt bij je totaal als je te vroeg tikt.'), min: 0, max: 500, step: 25, def: PENALTY, fmt: ms },
    { key: 'wait', name: T('Shortest wait', 'Kortste wachttijd'), desc: T('The least time before the panel turns green.', 'De minste tijd voordat het vlak groen wordt.'), min: 200, max: 4000, step: 100, def: 1100, fmt: secs },
    { key: 'spread', name: T('Random extra wait', 'Willekeurige extra wachttijd'), desc: T('Up to how much longer it may take: the higher, the harder to guess.', 'Tot hoeveel langer het kan duren: hoe hoger, hoe moeilijker te raden.'), min: 0, max: 6000, step: 100, def: 2900, fmt: secs },
    { key: 'decoys', name: T('Extra decoys', 'Extra afleiders'), desc: T('Flashes in another colour before green. Pick the colour already has two.', 'Flitsen in een andere kleur vóór groen. Kleur kiezen heeft er al twee.'), min: 0, max: 4, step: 1, def: 0 },
  ];

  /* 60 levels: reach a target average. Later with distractors, colour picking, targets in a grid, and at the end stop signs
     and several targets at once. */
  /* Endless level k (after 60): every variant in turn, more rounds and a sharper target every time. The targets rise
     towards a human limit (FLOOR), never past it, so the levels get harder without becoming impossible. */
  const START = { classic: 400, color: 470, grid: 560, nogo: 430, multi: 800 }, FLOOR = { classic: 300, color: 360, grid: 430, nogo: 340, multi: 620 };
  function rfLevel(n, k) {
    const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
    const o = { var: 'classic', rounds: 3 + Math.min(4, Math.floor(i / 2)), decoys: 0 };
    let t;
    if (k) {
      const G = App.levels;
      o.var = G.cycle(k, ['classic', 'color', 'grid', 'nogo', 'multi']);
      o.rounds = Math.round(G.grow(k, 6, 10, 30)); o.decoys = o.var === 'nogo' || o.var === 'multi' ? (k > 20 ? 1 : 0) : 2;
      t = G.grow(k, START[o.var], FLOOR[o.var], 35);
    } else if (w === 0) t = 600 - i * 22;
    else if (w === 1) { o.decoys = 1 + Math.floor(i / 4); t = 560 - i * 18; }
    else if (w === 2) { o.var = 'color'; o.decoys = 2 + Math.floor(i / 4); t = 640 - i * 18; }
    else if (w === 3) { o.var = 'grid'; o.decoys = i < 5 ? 0 : 1; t = 760 - i * 22; }
    else if (w === 4) { o.var = ['classic', 'color', 'grid'][i % 3]; o.decoys = 2; o.rounds = 7; t = { classic: 400, color: 470, grid: 560 }[o.var] - i * 6; }
    else { o.var = i % 2 ? 'multi' : 'nogo'; o.rounds = 4 + Math.floor(i / 3); o.decoys = i >= 6 ? 1 : 0; t = o.var === 'nogo' ? 520 - i * 10 : 980 - i * 20; }
    o.target = Math.round(t / 10) * 10;
    const names = { classic: '', color: T(' · pick the colour', ' · kleur kiezen'), grid: T(' · targets', ' · doelen'), nogo: T(' · stop signs', ' · stopborden'), multi: T(' · multiple targets', ' · meerdere doelen') };
    return {
      options: o,
      goal: T('Average ' + o.target + ' ms or faster over ' + o.rounds + ' rounds', 'Gemiddeld ' + o.target + ' ms of sneller in ' + o.rounds + ' rondes') + names[o.var] + (o.decoys && o.var !== 'color' ? T(' · with decoys', ' · met afleiders') : ''),
      pass: (r) => r.score != null && r.score <= o.target,
      stars: [o.target, o.target - 40, o.target - 80],
    };
  }

  App.register({
    id: 'reflex', name: 'Reflex', cat: 'arcade',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the rounds, the penalty, the wait and extra decoys.', 'Zandbak: speel met de rondes, de straftijd, de wachttijd en extra afleiders.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('New variants Stop signs (don\'t tap when it says stop) and Multi targets (tap every green light), a reaction streak and ten new levels in the world Stop and Go.', 'Nieuwe varianten Stopborden (niet tikken bij stop) en Meerdere doelen (tik alle groene lampjes), een reactiereeks en tien nieuwe levels in de wereld Stop en ga.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }, { by: 'IAMichan', date: '2026-12-12', what: T('A decoy from an earlier round no longer lights up in the next one.', 'Een afleider uit een vorige ronde licht niet meer op in de volgende.') }],
    tune: TUNE,
    desc: T('Wait for green and tap as fast as you can.', 'Wacht op groen en tik zo snel als je kunt.'),
    tags: 'reactie reactietijd snelheid reaction reflexes',
    daily: true,
    score: { unit: 'points', better: 'min' },
    icon: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
    bestLabel: (s) => { const v = s.get('best:avg', null); return v ? v + ' ms' : null; },
    controls: [
      { keys: ['Space', 'Enter'], pad: 'A', touch: T('Tap the panel', 'Tik op het vlak'), do: T('Tap', 'Tikken') },
      { keys: '1-9', do: T('Targets: tap a light (laid out like a number pad)', 'Doelen: tik op een lampje (zoals een numeriek toetsenblok)') },
    ],
    help: T(`<p>After a random wait, the panel turns green. Tap it as fast as you can. After ${ROUNDS} rounds you'll see your average reaction time in milliseconds: the lower, the better.</p>
      <ul><li>Tapped too early? Then you redo that round and ${PENALTY} ms is added to your total.</li><li>Space or Enter works too.</li></ul>
      <p><b>Variants</b></p>
      <ul><li><b>Pick the colour</b>: each round you get a target colour. The panel changes colour first; only tap on the right one.</li><li><b>Targets</b>: nine lights. Tap the light that turns green as fast as you can. The wrong light counts as too early.</li><li><b>Stop signs</b>: sometimes a red stop sign shows instead of green. Don't tap it; wait until it goes away.</li><li><b>Multi targets</b>: two or three lights turn green at once. Tap them all; your time runs until the last one.</li></ul>
      <p>Several rounds in a row under 300 ms make a <b>streak</b>.</p>
      <p>In the <b>levels</b> your average has to stay under a target time. Sometimes a decoy lights up first: don't tap that one.</p>`, `<p>Het vlak wordt na een willekeurige tijd groen. Tik dan zo snel mogelijk. Na ${ROUNDS} rondes zie je je gemiddelde reactietijd in milliseconden: hoe lager, hoe beter.</p>
      <ul><li>Te vroeg getikt? Dan doe je die ronde opnieuw en komt er ${PENALTY} ms bij je totaal.</li><li>Spatie of Enter werkt ook.</li></ul>
      <p><b>Varianten</b></p>
      <ul><li><b>Kleur kiezen</b>: elke ronde krijg je een doelkleur. Het vlak wisselt eerst van kleur; tik pas bij de goede.</li><li><b>Doelen</b>: negen lampjes. Tik zo snel mogelijk op het lampje dat groen wordt. Het verkeerde lampje telt als te vroeg.</li><li><b>Stopborden</b>: soms verschijnt een rood stopbord in plaats van groen. Niet tikken; wacht tot het weg is.</li><li><b>Meerdere doelen</b>: twee of drie lampjes worden tegelijk groen. Tik ze allemaal; je tijd loopt tot het laatste.</li></ul>
      <p>Meerdere rondes achter elkaar onder 300 ms vormen een <b>reeks</b>.</p>
      <p>In de <b>levels</b> moet je gemiddelde onder een doeltijd blijven. Soms licht eerst een afleider op: daar niet op tikken.</p>`),
    css,
    levels: {
      count: 60,
      get: rfLevel,
      endless: (k, n) => rfLevel(n, k),
      worlds: [[T('Waking Up', 'Wakker worden'), 1], [T('Distraction', 'Afleiding'), 11], [T('Colour Expert', 'Kleurenkenner'), 21], [T('Target Seeker', 'Doelzoeker'), 31], [T('Reflex King', 'Reflexkoning'), 41], [T('Stop and Go', 'Stop en ga'), 51]],
    },
    achievements: [
      { id: 'sub250', name: T('Lightning', 'Bliksem'), desc: T('Average under 250 ms in the classic variant.', 'Gemiddeld onder 250 ms in de klassieke variant.'), icon: 'bolt', test: (e) => e.mode !== 'level' && e.data && e.data.var === 'classic' && e.score < 250 },
      { id: 'sub200', name: T('Supersonic', 'Supersonisch'), desc: T('Average under 200 ms in the classic variant.', 'Gemiddeld onder 200 ms in de klassieke variant.'), icon: 'flame', test: (e) => e.mode !== 'level' && e.data && e.data.var === 'classic' && e.score < 200 },
      { id: 'flash', name: T('Flash', 'Flits'), desc: T('React within 180 ms in a single round.', 'Reageer in één ronde binnen 180 ms.'), icon: 'clock', test: (e) => e.data && e.data.fastest < 180 },
      { id: 'icecold', name: T('Ice Cold', 'IJskoud'), desc: T('Finish Pick the colour without tapping too early even once.', 'Speel Kleur kiezen uit zonder één keer te vroeg te tikken.'), icon: 'check', test: (e) => e.data && e.data.var === 'color' && e.data.early === 0 && e.data.rounds >= 5 },
      { id: 'sharp', name: T('Sharpshooter', 'Scherpschutter'), desc: T('Average under 400 ms in Targets.', 'Doelen gemiddeld onder 400 ms.'), icon: 'flag', test: (e) => e.data && e.data.var === 'grid' && e.data.rounds >= 5 && e.score < 400 },
      { id: 'iron', name: T('Iron Will', 'IJzeren wil'), desc: T('Hold back at 3 stop signs in one game without a slip.', 'Houd je in één potje 3 keer in bij een stopbord, zonder misser.'), icon: 'lock', test: (e) => e.data && e.data.var === 'nogo' && e.data.held >= 3 && e.data.stopFails === 0 },
      { id: 'juggler', name: T('Juggler', 'Jongleur'), desc: T('Average under 700 ms in Multi targets.', 'Meerdere doelen gemiddeld onder 700 ms.'), icon: 'starFill', test: (e) => e.data && e.data.var === 'multi' && e.data.rounds >= 5 && e.score < 700 },
      { id: 'zone5', name: T('In the Zone', 'In de zone'), desc: T('React under 300 ms five rounds in a row.', 'Reageer vijf rondes op rij onder 300 ms.'), icon: 'flame', test: (e) => e.data && e.data.streak >= 5 },
      { id: 'hundred', name: T('Hundred Flashes', 'Honderd flitsen'), desc: T('React 100 times in total.', 'Reageer in totaal 100 keer.'), icon: 'chart', test: () => App.records('reflex').get('stat:taps', 0) >= 100 },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const opt = (k, d) => (ctx.locked && !(k in ctx.session.options) ? d : ctx.option(k, d));
      const variant = opt('var', 'classic');
      const ROUNDS_N = lvl ? opt('rounds', ROUNDS) : ctx.tune('rounds');
      const decoyBase = lvl ? opt('decoys', 0) : variant === 'color' ? 2 : 0;
      const decoys = () => decoyBase + (lvl ? 0 : ctx.tune('decoys')); // read every round, so the slider applies at once
      const target = lvl ? opt('target', 500) : 0;
      const isMulti = variant === 'multi', isGrid = variant === 'grid' || isMulti, isColor = variant === 'color', isNogo = variant === 'nogo';
      const best = ctx.best(variant === 'classic' ? 'avg' : 'avg:' + variant);
      const bar = ctx.bar([{ key: 'r', label: T('Round', 'Ronde'), value: '1/' + ROUNDS_N }, { key: 'a', label: T('Average', 'Gemiddeld'), value: '–', hl: true }, lvl ? { key: 'b', label: T('Target', 'Doel'), value: '≤ ' + target + ' ms' } : { key: 'b', label: T('Best', 'Record'), value: best ? best + ' ms' : '–' }]);
      const panel = h('div', { class: 'rf' + (isGrid ? ' grid' : ''), role: 'button', tabindex: 0 });
      const dots = h('div', { class: 'rf-dots' });
      root.appendChild(bar);
      if (!lvl && (!ctx.locked || 'var' in ctx.session.options)) root.appendChild(h('div', { class: 'g-row rf-opts' }, ctx.optionSeg('var', [['classic', T('Classic', 'Klassiek')], ['color', T('Pick the colour', 'Kleur kiezen')], ['grid', T('Targets', 'Doelen')], ['nogo', T('Stop signs', 'Stopborden')], ['multi', T('Multi targets', 'Meerdere doelen')]], 'classic')));
      root.append(panel, dots);

      const times = [];
      let state = 'ready', goAt = 0, early = 0, penalty = 0, waitId = null, want = null, goCell = -1, taps = 0;
      // stop signs: how many you held back on, tapped by mistake, and how many came in a row (at most two)
      let held = 0, stopFails = 0, stopsInRow = 0;
      // multi targets: the lights that are on and how many you hit; streak: rounds in a row under 300 ms
      let goCells = [], hits = 0, streak = 0, bestStreak = 0;
      const ICON = { bolt: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>', hand: '<path d="M12 6v8M12 18v.01"/>', tap: '<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.5a6 6 0 0 1-4.6-2.2L4.6 16a1.5 1.5 0 0 1 2.3-2l2.1 2V11"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', stop: '<path d="M8.5 3h7L21 8.5v7L15.5 21h-7L3 15.5v-7z"/><path d="M7.5 12h9"/>' };
      let cells = [];
      const set = (cls, title, text, ic, extra) => {
        panel.className = 'rf ' + (isGrid ? 'grid ' : '') + cls;
        let top;
        if (isGrid && (cls === 'wait' || cls === 'go' || cls === 'decoy')) {
          goCells = []; hits = 0;
          cells = Array.from({ length: 9 }, (_, i) => h('div', { class: 'rf-cell', 'data-i': i }));
          top = h('div', { class: 'rf-grid' }, cells);
        } else top = h('div', { class: 'rf-lamp', html: ic ? `<svg viewBox="0 0 24 24">${ICON[ic]}</svg>` : '' });
        panel.replaceChildren(h('div', null, top, h('h3', null, title), text ? h('p', null, text) : null, extra || null));
      };
      const wantTag = () => (want ? h('p', null, T('Tap on ', 'Tik bij '), h('span', { class: 'rf-want', style: { '--want': want[1] } }, want[0])) : null);
      const renderDots = () => {
        dots.replaceChildren(...Array.from({ length: ROUNDS_N }, (_, i) => h('span', { class: i < times.length ? 'done' : i === times.length && state !== 'ready' ? 'cur' : '' }, i < times.length ? times[i] + ' ms' : String(i + 1))));
        bar.set('r', Math.min(times.length + 1, ROUNDS_N) + '/' + ROUNDS_N);
        if (times.length) bar.set('a', Math.round(times.reduce((a, b) => a + b, 0) / times.length) + ' ms');
      };
      const intro = isMulti ? T('Tap every light that turns green.', 'Tik alle lampjes die groen worden.') : isNogo ? T('Tap on green, but never on the red stop sign.', 'Tik bij groen, maar nooit bij het rode stopbord.') : isGrid ? T('Tap the light that turns green.', 'Tik op het lampje dat groen wordt.') : isColor ? T('Only tap when the panel turns the requested colour.', 'Tik pas als het vlak de gevraagde kleur krijgt.') : decoys() ? T('Only tap on green, not on any other colour.', 'Tik alleen bij groen, niet bij een andere kleur.') : T('Wait for the panel to turn green, then tap right away.', 'Wacht tot het vlak groen wordt en tik dan meteen.');
      set('', T('Tap to start', 'Tik om te starten'), intro, 'bolt');
      renderDots();

      let round = 0; // the decoy flashes of a round that was cut short (too early, paused) must not fire in the next one
      function arm() {
        const my = ++round;
        state = 'wait';
        want = isColor ? ctx.pick(HUES) : null;
        const waitText = isColor ? null : T('Don\'t tap yet', 'Nog niet tikken');
        const showWait = () => { set('wait' + (want ? ' tint' : ''), isColor ? T('Wait…', 'Wacht…') : T('Wait for green…', 'Wacht op groen…'), waitText, null, wantTag()); if (want) panel.style.setProperty('--want', want[1]); };
        showWait();
        renderDots();
        // distractors: short flashes in another colour (or an orange light in the grid)
        const nDec = decoys();
        const nd = nDec ? ctx.rand(nDec + 1) + (isColor ? 1 : 0) : 0;
        let t = 0;
        const plan = [];
        for (let k = 0; k < nd; k++) { t += 700 + ctx.rng.next() * 900; plan.push(t); }
        // with decoys the random part is shorter (1800 of the standard 2900 ms): the flashes already make it hard to guess
        const spread = ctx.tune('spread');
        const delay = t + ctx.tune('wait') + ctx.rng.next() * (nDec ? (spread === 2900 ? 1800 : spread * 18 / 29) : spread);
        plan.forEach((at, k) => {
          ctx.timeout(() => {
            if (state !== 'wait' || round !== my) return;
            if (isGrid) { const c = cells[ctx.rand(9)]; c.classList.add('fake'); ctx.timeout(() => c.classList.remove('fake'), 420); return; }
            const col = isColor ? ctx.pick(HUES.filter((x) => x !== want))[1] : DECOY[k % DECOY.length];
            panel.className = 'rf decoy'; panel.style.setProperty('--dc', col);
            ctx.timeout(() => { if (state === 'wait' && round === my) { panel.className = 'rf wait' + (want ? ' tint' : ''); } }, isColor ? 520 : 380);
          }, at);
        });
        // stop signs: about one round in three shows a stop sign instead of green (never three in a row)
        const stop = isNogo && stopsInRow < 2 && ctx.rng.next() < 0.35;
        waitId = ctx.timeout(() => {
          if (stop) {
            state = 'stop';
            set('stop', T('Stop!', 'Stop!'), T('Don\'t tap', 'Niet tikken'), 'stop');
            waitId = ctx.timeout(() => {
              if (state !== 'stop') return;
              held++; stopsInRow++; state = 'held';
              ctx.tone(660, 0.08, 'sine', 0.05);
              set('res', T('Held back', 'Ingehouden'), T('Well done. Get ready…', 'Goed zo. Maak je klaar…'), 'check');
              waitId = ctx.timeout(() => { if (state === 'held') arm(); }, 800);
            }, 1100);
            return;
          }
          stopsInRow = 0;
          state = 'go';
          if (isMulti) { goCells = ctx.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 2 + (ctx.rng.next() < 0.45 ? 1 : 0)); hits = 0; panel.className = 'rf grid go'; goCells.forEach((c) => cells[c].classList.add('on')); }
          else if (isGrid) { goCell = ctx.rand(9); panel.className = 'rf grid go'; cells[goCell].classList.add('on'); }
          else if (isColor) { set('go', T('Tap!', 'Tik!'), null, 'tap'); panel.style.background = want[1]; }
          else set('go', T('Tap!', 'Tik!'), null, 'tap');
          requestAnimationFrame(() => (goAt = performance.now()));
          goAt = performance.now();
        }, delay);
      }

      function tooEarly(cell) {
        clearTimeout(waitId);
        const onStop = state === 'stop';
        if (onStop) stopFails++;
        early++; streak = 0;
        penalty += ctx.tune('penalty'); // the penalty as it was when you tapped
        state = 'early';
        panel.style.background = '';
        ctx.sfx.bad(); ctx.vibrate([20, 30, 20]);
        const pen = ctx.tune('penalty');
        set('early', onStop ? T('That was a stop sign', 'Dat was een stopbord') : cell ? T('Miss', 'Mis') : T('Too early', 'Te vroeg'), pen ? T('+' + pen + ' ms penalty · tap to redo this round', '+' + pen + ' ms straftijd · tik om deze ronde opnieuw te doen') : T('Tap to redo this round', 'Tik om deze ronde opnieuw te doen'), 'hand');
      }

      function tap(cellIdx) {
        if (state === 'ready' || state === 'res' || state === 'early') { ctx.sfx.tap(); panel.style.background = ''; return arm(); }
        if (state === 'wait' || state === 'stop') return tooEarly(false);
        if (state === 'go') {
          if (isMulti) {
            if (!goCells.includes(cellIdx)) return tooEarly(true);
            const c = cells[cellIdx];
            if (c.classList.contains('hit')) return;
            c.classList.remove('on'); c.classList.add('hit');
            ctx.tone(700 + hits * 120, 0.05, 'sine', 0.05);
            if (++hits < goCells.length) return;
          } else if (isGrid && cellIdx !== goCell) return tooEarly(true);
          const ms = Math.max(1, Math.round(performance.now() - goAt));
          times.push(ms); taps++;
          if (ms < 300) { streak++; bestStreak = Math.max(bestStreak, streak); } else streak = 0;
          panel.style.background = '';
          ctx.tone(ms < 250 ? 990 : ms < 350 ? 770 : 560, 0.08, 'sine', 0.06);
          if (times.length >= ROUNDS_N) return done();
          state = 'res';
          const next = ms < 220 ? T('Lightning fast! Tap for the next round.', 'Bliksemsnel! Tik voor de volgende ronde.') : ms < 300 ? T('Fast. Tap for the next round.', 'Snel. Tik voor de volgende ronde.') : T('Tap for the next round.', 'Tik voor de volgende ronde.');
          set('res', ms + ' ms', streak >= 2 ? T('Streak ×' + streak + '. ', 'Reeks ×' + streak + '. ') + next : next, 'check');
          renderDots();
        }
      }

      function done() {
        state = 'over';
        renderDots();
        const sum = times.reduce((a, b) => a + b, 0) + penalty;
        const avg = Math.round(sum / ROUNDS_N);
        const fastest = Math.min(...times);
        const stats = () => [[T('Average', 'Gemiddeld'), avg + ' ms'], [T('Fastest', 'Snelste'), fastest + ' ms'], [T('Too early', 'Te vroeg'), early]].concat(isNogo ? [[T('Held back', 'Ingehouden'), held]] : [], bestStreak >= 2 ? [[T('Best streak', 'Langste reeks'), bestStreak]] : []);
        set('res', avg + ' ms', T('average over ' + ROUNDS_N + ' rounds', 'gemiddeld over ' + ROUNDS_N + ' rondes'), 'check');
        bar.set('a', avg + ' ms');
        ctx.setStat('taps', ctx.stat('taps', 0) + taps);
        const data = { var: variant, fastest, early, rounds: ROUNDS_N, held, stopFails, streak: bestStreak };
        if (lvl) {
          const ok = avg <= target;
          return ctx.timeout(() => ctx.finish({
            win: ok, score: avg, data,
            title: T(avg + ' ms average', avg + ' ms gemiddeld'),
            text: ok ? T('Under the target time of ' + target + ' ms.', 'Onder de doeltijd van ' + target + ' ms.') : T('Just too slow: the target was ' + target + ' ms.', 'Net te langzaam: het doel was ' + target + ' ms.'),
            stats: stats(),
          }), 700);
        }
        ctx.setBest(variant === 'classic' ? 'avg' : 'avg:' + variant, avg, 'min');
        ctx.timeout(() => ctx.finish({
          win: true, score: avg, data,
          title: T(avg + ' ms average', avg + ' ms gemiddeld'),
          text: avg < 230 ? T('Lightning reflexes.', 'Razendsnelle reflexen.') : avg < 300 ? T('Nice and fast.', 'Mooi snel.') : avg < 400 ? T('Not bad. Can you go even faster?', 'Netjes. Lukt het nog sneller?') : T('Try again, with full focus.', 'Probeer het nog eens, met volle focus.'),
          stats: stats(),
        }), 700);
      }

      ctx.on(panel, 'pointerdown', (e) => {
        e.preventDefault();
        const c = e.target.closest && e.target.closest('.rf-cell');
        tap(c ? +c.dataset.i : -1);
      });
      ctx.keys((e) => { if (!isGrid && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!e.repeat) tap(-1); } else if (isGrid && (e.key === ' ' || e.key === 'Enter') && state !== 'wait' && state !== 'go') { e.preventDefault(); tap(-1); } else if (isGrid && /^[1-9]$/.test(e.key)) { const k = +e.key - 1; tap([6, 7, 8, 3, 4, 5, 0, 1, 2][k]); } });
      // switching tabs while waiting: restart the round without penalty
      ctx.on(document, 'visibilitychange', () => {
        if (document.hidden && (state === 'wait' || state === 'go' || state === 'stop' || state === 'held')) { clearTimeout(waitId); state = 'ready'; panel.style.background = ''; set('', T('Paused', 'Gepauzeerd'), T('Tap to redo this round', 'Tik om deze ronde opnieuw te doen'), 'bolt'); }
      });
    },
  });
})();
