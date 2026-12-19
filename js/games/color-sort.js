/* Color Sort: pour balls between tubes until every tube holds one colour.
   Rounds are dealt with the seeded rng and proved solvable by a depth-first solver, which also gives the hints and the
   target number of moves. Mystery: only the top ball of a tube shows until it has been on top once. */
(function (App) {
  'use strict';
  const T = App.T;
  /* the balls: colour, a darker rim and a symbol (shown with the colour-blind setting) */
  const BALLS = [
    ['#E8574A', '#A8322A', '●'], ['#F29A38', '#B76616', '▲'], ['#F5CE47', '#B8921A', '■'], ['#5BB46A', '#2F7A3E', '◆'],
    ['#3FB2AE', '#1E7473', '★'], ['#4A86D8', '#24569A', '♥'], ['#8D6BD8', '#5A3DA0', '✚'], ['#EC7AAC', '#B0466F', '✕'],
    ['#9B6A43', '#674126', '☾'], ['#F4EFE2', '#B4AA92', '♣'], ['#3B3A4A', '#15141C', '♠'], ['#B4DB4C', '#7A9E22', '♦'],
  ];
  const MAXC = BALLS.length;
  const DIFF = { easy: 5, normal: 8, hard: 11 };

  const css = `
  .cs { --cs-ball: clamp(26px, 8.6vw, 40px); display: flex; flex-direction: column; align-items: center; gap: 12px; width: 100%; }
  .cs-board { display: flex; flex-wrap: wrap; justify-content: center; align-content: flex-start; gap: clamp(10px, 3vw, 18px) clamp(8px, 2.6vw, 16px);
    width: min(100%, 560px); padding: 22px 12px 18px; box-sizing: border-box; border: 2px solid var(--ill-ink); border-radius: 18px;
    background: radial-gradient(120% 80% at 50% 0%, color-mix(in srgb, var(--p-blue) 22%, var(--p-navy)) 0%, var(--p-navy) 70%);
    box-shadow: inset 0 -5px 0 rgba(0, 0, 0, .3), 0 4px 0 var(--cs-sh); --cs-sh: var(--ill-shadow); }
  [data-theme="dark"] .cs-board { --cs-sh: rgba(0, 0, 0, .55); }
  .cs-tube { position: relative; display: flex; flex-direction: column-reverse; align-items: center; justify-content: flex-start; gap: 3px;
    width: calc(var(--cs-ball) + 12px); height: calc(var(--cap) * (var(--cs-ball) + 3px) + 16px); padding: 0 0 6px; box-sizing: border-box;
    border: 2px solid var(--ill-ink); border-top: 0; border-radius: 0 0 calc(var(--cs-ball) / 2 + 6px) calc(var(--cs-ball) / 2 + 6px);
    background: linear-gradient(90deg, rgba(255, 255, 255, .10), rgba(255, 255, 255, .22) 30%, rgba(255, 255, 255, .06) 60%, rgba(255, 255, 255, .14));
    box-shadow: 0 3px 0 rgba(0, 0, 0, .35); cursor: pointer; transition: transform .16s var(--ease), box-shadow .16s; touch-action: manipulation; }
  .cs-tube::before { content: ""; position: absolute; top: -6px; left: -6px; right: -6px; height: 8px; border: 2px solid var(--ill-ink); border-radius: 6px;
    background: color-mix(in srgb, var(--p-cream) 35%, var(--p-navy)); }
  .cs-tube:focus-visible { outline: 3px solid var(--p-yellow); outline-offset: 6px; }
  .cs-tube.sel { transform: translateY(-6px); box-shadow: 0 9px 0 rgba(0, 0, 0, .35), 0 0 0 4px color-mix(in srgb, var(--p-yellow) 45%, transparent); }
  .cs-tube.sel .cs-ball.top { transform: translateY(calc(-1 * var(--lift, 0px))); }
  .cs-tube.done { background: linear-gradient(90deg, rgba(255, 236, 150, .18), rgba(255, 236, 150, .36) 30%, rgba(255, 236, 150, .12) 60%, rgba(255, 236, 150, .24)); }
  .cs-tube.done::after { content: "✓"; position: absolute; top: -32px; left: 50%; transform: translateX(-50%); font: 900 16px/1 var(--round); color: var(--p-yellow);
    text-shadow: 0 2px 0 var(--ill-ink); animation: pop .3s; }
  .cs-tube.hint { animation: cs-hint 1s ease-in-out 2; }
  .cs-tube.hint-to { box-shadow: 0 3px 0 rgba(0, 0, 0, .35), 0 0 0 4px color-mix(in srgb, var(--p-green) 70%, transparent); }
  .cs-tube.bad { animation: cs-shake .3s; }
  @keyframes cs-hint { 50% { transform: translateY(-8px); box-shadow: 0 0 0 5px color-mix(in srgb, var(--p-green) 70%, transparent); } }
  @keyframes cs-shake { 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
  .cs-ball { position: relative; flex: none; width: var(--cs-ball); height: var(--cs-ball); border-radius: 50%; border: 2px solid var(--ill-ink); box-sizing: border-box;
    background: radial-gradient(circle at 34% 30%, rgba(255, 255, 255, .85) 0 12%, transparent 13%), radial-gradient(circle at 40% 36%, var(--c) 0 55%, var(--d) 100%);
    box-shadow: inset 0 -3px 0 rgba(0, 0, 0, .18); transition: transform .18s var(--ease); display: grid; place-items: center; }
  .cs-ball.in { animation: cs-in .28s var(--ease); }
  @keyframes cs-in { 0% { transform: translateY(-40px) scale(.9); } 70% { transform: translateY(2px) scaleY(.92); } 100% { transform: none; } }
  .cs-ball::after { content: attr(data-g); font: 900 calc(var(--cs-ball) * .38)/1 system-ui, sans-serif; color: rgba(35, 31, 42, .55); opacity: 0; }
  :root[data-cb="on"] .cs-ball::after { opacity: 1; }
  .cs-ball.hid { --c: #6E6880; --d: #45405A; }
  .cs-ball.hid::after { content: "?"; opacity: 1; color: rgba(255, 255, 255, .8); }
  .cs-msg { font-size: 13px; color: var(--muted); text-align: center; max-width: 520px; min-height: 1.3em; }
  @media (prefers-reduced-motion: reduce) { .cs-ball.in, .cs-tube.hint, .cs-tube.bad { animation: none; } .cs-tube, .cs-ball { transition: none; } }
  `;

  /* ---------- rules ---------- */
  const top = (t) => t[t.length - 1];
  /** How many balls of the top colour sit together at the top. */
  const run = (t) => { let k = 0; const c = top(t); for (let i = t.length - 1; i >= 0 && t[i] === c; i--) k++; return k; };
  const solid = (t, cap) => t.length === cap && run(t) === cap;
  const canPour = (tubes, a, b, cap) => a !== b && tubes[a].length > 0 && tubes[b].length < cap && (tubes[b].length === 0 || top(tubes[b]) === top(tubes[a]));
  /** Pour as many balls of the top colour as fit; returns the number moved. */
  function pour(tubes, a, b, cap) {
    const n = Math.min(run(tubes[a]), cap - tubes[b].length);
    for (let i = 0; i < n; i++) tubes[b].push(tubes[a].pop());
    return n;
  }
  const solved = (tubes, cap) => tubes.every((t) => t.length === 0 || solid(t, cap));

  /** Depth-first search for a solution: a list of [from, to] or null. Stops after `limit` positions. */
  function solve(start, cap, limit) {
    const seen = new Set();
    const key = (ts) => ts.map((t) => t.join(',')).sort().join('|');
    let nodes = 0;
    const path = [];
    function moves(ts) {
      const out = [];
      for (let a = 0; a < ts.length; a++) {
        const A = ts[a];
        if (!A.length || solid(A, cap)) continue;
        const r = run(A);
        let toEmpty = false; // all empty tubes are alike: try only one
        for (let b = 0; b < ts.length; b++) {
          if (!canPour(ts, a, b, cap)) continue;
          const B = ts[b];
          if (!B.length) {
            if (r === A.length || toEmpty) continue; // a single-colour tube into an empty one changes nothing
            toEmpty = true;
            out.push([a, b, 0]);
          } else {
            const n = Math.min(r, cap - B.length);
            // pouring the whole run and finishing a tube first
            out.push([a, b, (n === r ? 4 : 1) + (run(B) === B.length && B.length + n === cap ? 10 : 0)]);
          }
        }
      }
      return out.sort((x, y) => y[2] - x[2]);
    }
    function dfs(ts) {
      if (solved(ts, cap)) return true;
      if (++nodes > limit) return false;
      const k = key(ts);
      if (seen.has(k)) return false;
      seen.add(k);
      for (const [a, b] of moves(ts)) {
        const next = ts.map((t) => t.slice());
        pour(next, a, b, cap);
        path.push([a, b]);
        if (dfs(next)) return true;
        path.pop();
        if (nodes > limit) return false;
      }
      return false;
    }
    return dfs(start.map((t) => t.slice())) ? path.slice() : null;
  }
  /** Remove pairs of moves that undo each other and moves that pour back right away (shorter target). */
  function tidy(start, cap, sol) {
    let s = sol.slice(), changed = true;
    while (changed) {
      changed = false;
      for (let i = 0; i + 1 < s.length; i++) {
        if (s[i][0] === s[i + 1][1] && s[i][1] === s[i + 1][0]) {
          const test = s.slice(0, i).concat(s.slice(i + 2));
          if (replays(start, cap, test)) { s = test; changed = true; break; }
        }
      }
    }
    return s;
  }
  function replays(start, cap, sol) {
    const ts = start.map((t) => t.slice());
    for (const [a, b] of sol) { if (!canPour(ts, a, b, cap)) return false; pour(ts, a, b, cap); }
    return solved(ts, cap);
  }

  /** Deal a round: colours × cap balls over `colours` tubes plus `empty` empty ones, solvable. */
  function deal(rng, colours, cap, empty) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const balls = [];
      for (let c = 0; c < colours; c++) for (let i = 0; i < cap; i++) balls.push(c);
      rng.shuffle(balls);
      const tubes = [];
      for (let c = 0; c < colours; c++) tubes.push(balls.slice(c * cap, c * cap + cap));
      for (let e = 0; e < empty; e++) tubes.push([]);
      if (tubes.some((t) => solid(t, cap)) || tubes.filter((t) => t.length && run(t) >= cap - 1).length > 1) continue;
      const sol = solve(tubes, cap, 60000);
      if (sol) return { tubes, par: tidy(tubes, cap, sol).length };
    }
    // fallback, always solvable: a rotation of solved tubes with two empties
    const tubes = [];
    for (let c = 0; c < colours; c++) tubes.push(Array.from({ length: cap }, (_, i) => (c + (i % 2)) % colours));
    for (let e = 0; e < Math.max(2, empty); e++) tubes.push([]);
    const sol = solve(tubes, cap, 200000);
    return { tubes, par: sol ? sol.length : colours * cap };
  }

  /* ---------- levels: six worlds of ten ---------- */
  const LEVELS = (() => {
    const out = [];
    const add = (c, cap, e, myst) => out.push({ c, cap, e, myst: !!myst });
    [3, 3, 4, 4, 4, 5, 5, 5, 6, 6].forEach((c) => add(c, 4, 2));
    [6, 7, 7, 7, 8, 8, 8, 9, 9, 9].forEach((c) => add(c, 4, 2));
    [4, 5, 5, 6, 6, 7, 7, 8, 8, 9].forEach((c) => add(c, 4, 2, 1));
    [4, 5, 5, 6, 6, 7, 7, 8, 8, 9].forEach((c) => add(c, 5, 2));
    [9, 10, 10, 10, 11, 11, 11, 12, 12, 12].forEach((c) => add(c, 4, 2));
    [[7, 5, 2, 1], [8, 4, 2, 1], [9, 4, 2, 1], [8, 5, 2], [10, 4, 2, 1], [9, 5, 2], [11, 4, 2, 1], [10, 5, 2, 1], [12, 4, 2, 1], [12, 5, 2, 1]].forEach(([c, cap, e, m]) => add(c, cap, e, m));
    return out;
  })();
  /** Stars from the moves against the target the solver found (in data.par). */
  const starsOf = (r) => { const d = (r && r.data) || {}, p = d.par || 1; return !r.win ? 0 : r.score <= p ? 3 : r.score <= Math.ceil(p * 1.35) ? 2 : 1; };
  /** A level from { c, cap, e, myst }; min > 1 asks for that many stars to pass (deep endless levels). */
  function csLevel(L, min) {
    const need = min > 1 ? (min === 3 ? T(' · within the target', ' · binnen het doel') : T(' · within a third more than the target', ' · binnen een derde meer dan het doel')) : '';
    return {
      options: { c: L.c, cap: L.cap, e: L.e, myst: L.myst ? 1 : 0 },
      goal: T(L.c + ' colours' + (L.cap !== 4 ? ', tubes of ' + L.cap : '') + (L.myst ? ', mystery' : ''), L.c + ' kleuren' + (L.cap !== 4 ? ', buizen van ' + L.cap : '') + (L.myst ? ', mysterie' : '')) + need,
      pass: min > 1 ? (r) => starsOf(r) >= min : undefined,
      stars: starsOf,
      starsText: T('Stars: 3★ within the target · 2★ within a third more', 'Sterren: 3★ binnen het doel · 2★ binnen een derde meer'),
    };
  }

  const TUNE = [
    { key: 'cap', name: T('Tube size', 'Buisgrootte'), desc: T('Balls per tube.', 'Ballen per buis.'), min: 3, max: 6, step: 1, def: 4, restart: true },
    { key: 'empty', name: T('Empty tubes', 'Lege buizen'), desc: T('Extra tubes to work with. Fewer is much harder.', 'Extra buizen om mee te schuiven. Minder is veel moeilijker.'), min: 1, max: 4, step: 1, def: 2, restart: true },
    { key: 'more', name: T('Colours', 'Kleuren'), desc: T('More or fewer colours than the difficulty gives.', 'Meer of minder kleuren dan de moeilijkheid geeft.'), min: -3, max: 3, step: 1, def: 0, restart: true, fmt: (v) => (v > 0 ? '+' + v : String(v)) },
    { key: 'myst', name: T('Mystery balls', 'Mysterieballen'), desc: T('Hide every ball that has not been on top yet.', 'Verberg elke bal die nog niet bovenop heeft gelegen.'), min: 0, max: 1, step: 1, def: 0, restart: true, fmt: (v) => (v ? T('On', 'Aan') : T('Off', 'Uit')) },
  ];

  App.register({
    id: 'color-sort',
    name: T('Color Sort', 'Kleuren sorteren'),
    cat: 'puzzle',
    by: 'IAMichan',
    added: '2026-12-11',
    desc: T('Pour the balls from tube to tube until every tube holds one colour.', 'Giet de ballen van buis naar buis tot elke buis één kleur heeft.'),
    tags: 'ball sort water sort colour color tubes bottles ballen sorteren buizen kleuren',
    badge: T('New', 'Nieuw'),
    icon: '<path d="M5 4v13a2.5 2.5 0 0 0 5 0V4M14 4v13a2.5 2.5 0 0 0 5 0V4"/><circle cx="7.5" cy="16.5" r="1.2"/><circle cx="7.5" cy="12.5" r="1.2"/><circle cx="16.5" cy="16.5" r="1.2"/>',
    art: '<g stroke-linejoin="round" stroke-linecap="round"><rect x="1" y="1" width="46" height="46" rx="11" fill="#3A78C9" stroke="#231F2A" stroke-width="2"/><path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)" stroke="none"/><ellipse cx="24" cy="42.5" rx="17" ry="2.6" fill="rgba(35,31,42,.24)" stroke="none"/><path d="M6 11v22.5a5 5 0 0 0 10 0V11z" fill="rgba(255,255,255,.3)" stroke="#231F2A" stroke-width="2"/><rect x="4.6" y="8.5" width="12.8" height="3.2" rx="1.4" fill="#F6EBD3" stroke="#231F2A" stroke-width="2"/><circle cx="11" cy="34" r="3.5" fill="#D6453D" stroke="#231F2A" stroke-width="1.5"/><circle cx="9.8" cy="32.8" r=".9" fill="#fff" stroke="none"/><circle cx="11" cy="26.8" r="3.5" fill="#F2C641" stroke="#231F2A" stroke-width="1.5"/><circle cx="9.8" cy="25.6" r=".9" fill="#fff" stroke="none"/><circle cx="11" cy="19.6" r="3.5" fill="#D6453D" stroke="#231F2A" stroke-width="1.5"/><circle cx="9.8" cy="18.40" r=".9" fill="#fff" stroke="none"/><path d="M19 11v22.5a5 5 0 0 0 10 0V11z" fill="rgba(255,255,255,.3)" stroke="#231F2A" stroke-width="2"/><rect x="17.6" y="8.5" width="12.8" height="3.2" rx="1.4" fill="#F6EBD3" stroke="#231F2A" stroke-width="2"/><circle cx="24" cy="34" r="3.5" fill="#4E9F5E" stroke="#231F2A" stroke-width="1.5"/><circle cx="22.8" cy="32.8" r=".9" fill="#fff" stroke="none"/><circle cx="24" cy="26.8" r="3.5" fill="#4E9F5E" stroke="#231F2A" stroke-width="1.5"/><circle cx="22.8" cy="25.6" r=".9" fill="#fff" stroke="none"/><circle cx="24" cy="19.6" r="3.5" fill="#4E9F5E" stroke="#231F2A" stroke-width="1.5"/><circle cx="22.8" cy="18.40" r=".9" fill="#fff" stroke="none"/><path d="M32 11v22.5a5 5 0 0 0 10 0V11z" fill="rgba(255,255,255,.3)" stroke="#231F2A" stroke-width="2"/><rect x="30.6" y="8.5" width="12.8" height="3.2" rx="1.4" fill="#F6EBD3" stroke="#231F2A" stroke-width="2"/><circle cx="37" cy="34" r="3.5" fill="#F2C641" stroke="#231F2A" stroke-width="1.5"/><circle cx="35.8" cy="32.8" r=".9" fill="#fff" stroke="none"/><circle cx="37" cy="26.8" r="3.5" fill="#D6453D" stroke="#231F2A" stroke-width="1.5"/><circle cx="35.8" cy="25.6" r=".9" fill="#fff" stroke="none"/><path d="M21 14.5v4" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.6"/></g>',
    score: { unit: 'moves', better: 'min' },
    daily: true,
    undo: true,
    hints: { max: 3 },
    zen: { hide: ['par'] },
    bestLabel: (rec) => { const v = rec.get('stat:wins', 0); return v ? T(v + ' sorted', v + ' gesorteerd') : null; },
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a tube', 'Kies een buis') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a tube', 'Tik op een buis'), do: T('Pick up or pour', 'Oppakken of gieten') },
      { keys: '1–9', do: T('Tap that tube', 'Tik die buis') },
    ],
    help: T(`<p>Tap a tube to pick up its top ball, then tap another tube to pour it there. You can only pour onto the <b>same colour</b> or into an <b>empty</b> tube, and only when there is room. All balls of the same colour on top go together.</p>
      <p>Sort every colour into a tube of its own in as few moves as you can. The <b>target</b> is the number of moves our solver needed.</p>
      <p><b>Mystery</b>: balls below the top are hidden as <b>?</b> until they have been on top once.</p>
      <p>Stuck? Use <b>Undo</b>, or a <b>Hint</b> shows a good next pour.</p>`,
    `<p>Tik op een buis om de bovenste bal op te pakken en tik daarna op een andere buis om hem daarin te gieten. Dat mag alleen op <b>dezelfde kleur</b> of in een <b>lege</b> buis, en alleen als er plek is. Alle ballen van dezelfde kleur bovenop gaan samen.</p>
      <p>Sorteer elke kleur in een eigen buis, in zo weinig mogelijk zetten. Het <b>doel</b> is het aantal zetten dat onze oplosser nodig had.</p>
      <p><b>Mysterie</b>: ballen onder de bovenste zijn verborgen als <b>?</b> tot ze één keer bovenop hebben gelegen.</p>
      <p>Vast? Gebruik <b>Ongedaan</b>, of een <b>Hint</b> laat een goede zet zien.</p>`),
    levels: {
      count: LEVELS.length,
      get: (n) => csLevel(LEVELS[n - 1] || LEVELS[0]),
      // endless: 10 to 12 colours, taller tubes and more mystery ring by ring; from ring 7 the target counts too
      endless(k) {
        const t = App.levels.tier(k, 10), cycle = App.levels.cycle;
        const cap = t < 2 ? cycle(k, [4, 5]) : t < 5 ? 5 : cycle(k, [5, 5, 6]);
        const myst = t < 1 ? 0 : t < 4 ? cycle(k, [0, 1]) : 1;
        return csLevel({ c: 10 + ((k - 1) % 3), cap, e: 2, myst }, t < 6 ? 1 : t < 12 ? 2 : 3);
      },
      worlds: [[T('First pours', 'Eerste scheutjes'), 1], [T('Busy shelf', 'Volle plank'), 11], [T('Mystery', 'Mysterie'), 21], [T('Tall tubes', 'Hoge buizen'), 31], [T('Rainbow', 'Regenboog'), 41], [T('Master mixer', 'Meestermenger'), 51]],
    },
    achievements: [
      { id: 'par', name: T('By the book', 'Volgens het boekje'), desc: T('Sort a round within the target.', 'Sorteer een ronde binnen het doel.'), icon: 'star', test: (e) => e.win && e.data && e.score <= e.data.par },
      { id: 'beat', name: T('Better than the machine', 'Slimmer dan de machine'), desc: T('Need fewer moves than the target.', 'Gebruik minder zetten dan het doel.'), icon: 'bulb', test: (e) => e.win && e.data && e.score < e.data.par },
      { id: 'rainbow', name: T('Full rainbow', 'Volle regenboog'), desc: T('Sort 12 colours.', 'Sorteer 12 kleuren.'), icon: 'crown', test: (e) => e.win && e.data && e.data.colours >= 12 },
      { id: 'myst', name: T('In the dark', 'In het duister'), desc: T('Sort a mystery round without hints.', 'Sorteer een mysterieronde zonder hints.'), icon: 'flame', test: (e) => e.win && e.data && e.data.myst && !e.hints },
      { id: 'w50', name: T('Tidy mind', 'Opgeruimd hoofd'), desc: T('Sort 50 rounds.', 'Sorteer 50 rondes.'), icon: 'trophy', test: () => App.records('color-sort').get('stat:wins', 0) >= 50 },
    ],
    css,
    tune: TUNE,
    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const lo = (k, d) => (ctx.locked && k in (ctx.session.options || {}) ? ctx.option(k, d) : d);
      const free = !isLevel && !ctx.locked;
      const lv = isLevel ? 'normal' : ctx.option('level', 'normal');
      const colours = isLevel ? lo('c', 5) : Math.max(3, Math.min(MAXC, (DIFF[lv] || 8) + (free ? ctx.tune('more') : 0)));
      const cap = isLevel ? lo('cap', 4) : free ? ctx.tune('cap') : 4;
      const empty = isLevel ? lo('e', 2) : free ? ctx.tune('empty') : 2;
      const myst = isLevel ? !!lo('myst', 0) : free ? !!ctx.tune('myst') : ctx.option('myst', 0) === 1;

      const round = deal(ctx.rng, colours, cap, empty);
      const tubes = round.tubes.map((t) => t.slice());
      const par = round.par;
      // mystery: which balls have been seen, per tube and position (a ball keeps its place until it is on top)
      const seen = tubes.map((t) => t.map((_, i) => !myst || i === t.length - 1));

      let moves = 0, sel = -1, done = false, landed = null;
      const history = [];
      const bar = ctx.bar([{ key: 'm', label: T('Moves', 'Zetten'), value: 0, hl: true }, { key: 'par', label: T('Target', 'Doel'), value: par }, { key: 'd', label: T('Sorted', 'Klaar'), value: '0/' + colours }]);
      root.appendChild(bar);
      if (!isLevel && !ctx.locked) {
        root.appendChild(h('div', { class: 'g-row' },
          ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal'),
          ctx.optionSeg('myst', [[0, T('Classic', 'Klassiek')], [1, T('Mystery', 'Mysterie')]], 0)));
      }
      const board = h('div', { class: 'cs-board', role: 'group', 'aria-label': T('Tubes', 'Buizen') });
      const msg = h('div', { class: 'cs-msg', 'aria-live': 'polite' });
      root.appendChild(h('div', { class: 'cs' }, board, msg));
      board.style.setProperty('--cap', cap);
      // fit the balls: fewer, bigger balls for small rounds; tall tubes get a bit smaller
      const per = Math.min(tubes.length, tubes.length > 7 ? Math.ceil(tubes.length / 2) : tubes.length);
      board.style.setProperty('--cs-ball', `clamp(22px, min(${(78 / per).toFixed(1)}vw, ${cap > 4 ? 6.2 : 7.4}vh), ${cap > 4 ? 36 : 42}px)`);

      const els = tubes.map((_, i) => {
        const b = h('button', { type: 'button', class: 'cs-tube' });
        b.addEventListener('click', () => tap(i));
        board.appendChild(b);
        return b;
      });

      function render() {
        let sorted = 0;
        tubes.forEach((t, i) => {
          const el = els[i];
          const isDone = solid(t, cap);
          if (isDone) sorted++;
          el.classList.toggle('sel', i === sel);
          el.classList.toggle('done', isDone);
          const r = t.length ? run(t) : 0;
          el.replaceChildren(...t.map((c, k) => {
            const hid = myst && !seen[i][k];
            const ball = h('span', { class: 'cs-ball' + (hid ? ' hid' : '') + (k >= t.length - r && i === sel ? ' top' : '') + (landed && landed.to === i && k >= t.length - landed.n ? ' in' : ''), 'data-g': BALLS[c][2] });
            if (!hid) { ball.style.setProperty('--c', BALLS[c][0]); ball.style.setProperty('--d', BALLS[c][1]); }
            return ball;
          }));
          el.style.setProperty('--lift', '14px');
          el.setAttribute('aria-label', T('Tube ' + (i + 1), 'Buis ' + (i + 1)) + ': ' + (t.length ? t.length + '/' + cap : T('empty', 'leeg')) + (isDone ? T(', sorted', ', gesorteerd') : '') + (i === sel ? T(', picked up', ', opgepakt') : ''));
          el.setAttribute('aria-pressed', String(i === sel));
        });
        landed = null;
        bar.set('m', moves);
        bar.set('d', sorted + '/' + colours);
        ctx.canUndo(history.length > 0 && !done);
        ctx.canHint(!done);
      }
      const reveal = () => tubes.forEach((t, i) => { if (t.length) seen[i][t.length - 1] = true; });

      function tap(i) {
        if (done) return;
        clearHint();
        if (sel < 0) {
          if (!tubes[i].length || solid(tubes[i], cap)) { nudge(i); return; }
          sel = i; ctx.tone(620, 0.05, 'sine', 0.04); render(); return;
        }
        if (i === sel) { sel = -1; render(); return; }
        if (!canPour(tubes, sel, i, cap)) {
          // tapping another full-ish tube: switch the selection to it when that makes sense
          if (tubes[i].length && !solid(tubes[i], cap)) { sel = i; ctx.tone(620, 0.05, 'sine', 0.04); render(); return; }
          nudge(i); return;
        }
        move(sel, i);
      }
      function move(a, b) {
        history.push({ t: tubes.map((t) => t.slice()), s: seen.map((x) => x.slice()) });
        const n = pour(tubes, a, b, cap);
        // the poured balls were seen (they were on top); copy that to their new place
        for (let k = tubes[b].length - n; k < tubes[b].length; k++) seen[b][k] = true;
        seen[a].length = tubes[a].length; seen[b].length = tubes[b].length;
        reveal();
        moves++; sel = -1; landed = { to: b, n };
        ctx.tone(440 + tubes[b].length * 70, 0.07, 'triangle', 0.05);
        ctx.vibrate(8);
        if (solid(tubes[b], cap)) { ctx.tone(880, 0.12, 'triangle', 0.06); ctx.timeout(() => ctx.tone(1175, 0.12, 'triangle', 0.05), 90); }
        render();
        ctx.tutorialStep('pour');
        if (solved(tubes, cap)) win();
      }
      function nudge(i) { const el = els[i]; el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad'); ctx.sfx.bad(); }

      function undo() {
        if (!history.length || done) return;
        const prev = history.pop();
        prev.t.forEach((t, i) => { tubes[i] = t; });
        prev.s.forEach((s, i) => { seen[i] = s; });
        moves++; // an undo still counts as a move
        sel = -1; render();
        msg.textContent = T('Undone (counts as a move).', 'Ongedaan gemaakt (telt als zet).');
      }
      ctx.onUndo(undo);

      let hintEls = [];
      function clearHint() { hintEls.forEach((e) => e.classList.remove('hint', 'hint-to')); hintEls = []; }
      ctx.onHint(() => {
        if (done) return false;
        const sol = solve(tubes, cap, 80000);
        if (!sol || !sol.length) { msg.textContent = T('No sure way out from here: try Undo.', 'Vanaf hier is er geen zekere weg: probeer Ongedaan.'); return false; }
        const [a, b] = sol[0];
        sel = -1; render(); clearHint();
        els[a].classList.add('hint'); els[b].classList.add('hint-to'); hintEls = [els[a], els[b]];
        msg.textContent = T('Pour tube ' + (a + 1) + ' into tube ' + (b + 1) + '.', 'Giet buis ' + (a + 1) + ' in buis ' + (b + 1) + '.');
        return true;
      });

      function win() {
        done = true;
        render();
        if (!ctx.sandbox) ctx.setStat('wins', ctx.stat('wins', 0) + 1);
        const data = { par, colours, cap, myst };
        ctx.timeout(() => ctx.finish({
          win: true, score: moves, data,
          title: moves <= par ? T('Perfectly sorted', 'Perfect gesorteerd') : T('All sorted', 'Alles gesorteerd'),
          text: moves < par ? T('Fewer moves than our solver. Impressive!', 'Minder zetten dan onze oplosser. Knap!')
            : moves <= par ? T('Right on target.', 'Precies binnen het doel.')
              : T('Can you do it in ' + par + ' moves?', 'Lukt het ook in ' + par + ' zetten?'),
          stats: [[T('Moves', 'Zetten'), moves], [T('Target', 'Doel'), par], [T('Colours', 'Kleuren'), colours]],
          shareGrid: [tubes.filter((t) => t.length).slice(0, 8).map((t) => ['🔴', '🟠', '🟡', '🟢', '🟢', '🔵', '🟣', '🩷', '🟤', '⚪', '⚫', '🟢'][t[0]]).join('')],
        }), 600);
      }

      // keyboard: arrows move between tubes, number keys tap one
      ctx.input.grid(board, '.cs-tube', { cols: per });
      ctx.keys((e) => {
        if (/^[1-9]$/.test(e.key)) { const i = +e.key - 1; if (i < tubes.length) { e.preventDefault(); tap(i); } }
        else if (e.key === '0' && tubes.length >= 10) { e.preventDefault(); tap(9); }
      });
      msg.textContent = myst ? T('Hidden balls show once they are on top.', 'Verborgen ballen verschijnen zodra ze bovenop liggen.') : T('Tap a tube, then the tube to pour into.', 'Tik op een buis en daarna op de buis om in te gieten.');
      render();
    },
    tutorial: {
      options: { level: 'easy', myst: 0 },
      seed: 7,
      steps: [
        { target: '.cs-board', text: T('Each tube should end up with one colour.', 'Elke buis moet uiteindelijk één kleur hebben.') },
        { target: '.cs-board', waitFor: 'pour', text: T('Tap a tube to pick up its top ball, then tap an empty tube or one with the same colour on top.', 'Tik op een buis om de bovenste bal te pakken en tik dan op een lege buis of een buis met dezelfde kleur bovenop.') },
        { text: T('Nice pour! Keep going until every tube is sorted. Hints and Undo are in the top bar.', 'Mooi gegoten! Ga door tot elke buis gesorteerd is. Hints en Ongedaan staan bovenin.') },
      ],
    },
  });
})(window.App);
