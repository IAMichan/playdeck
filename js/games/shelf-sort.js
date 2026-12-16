/* Shelf Sort: every shelf has three spots at the front and sometimes more goods stacked behind. Move goods from shelf to
   shelf; three of the same on one shelf are sold and vanish, and the layer behind moves forward. Clear every shelf.
   Every round is built backwards from empty shelves (deal): putting three of a kind back on a shelf (the layer that was
   there moves back), then moving goods back to where they came from. Played forwards, those steps are a solution, so
   every round can be cleared, and its length is the target number of moves.
   The rules are exposed as App.shelfSortRules for the tests (tests/shelf-sort.spec.mjs). */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- rules ----------
     A shelf: { f: [a, b, c] (the front spots, a kind or null), back: [[…3], …] (back[0] comes forward next) }. */
  const empty = (f) => f.every((x) => x == null);
  const triple = (f) => f[0] != null && f[0] === f[1] && f[1] === f[2];
  /** The layer behind comes forward when the front is empty. */
  function settle(s) { while (empty(s.f) && s.back.length) s.f = s.back.shift(); }
  const clone = (st) => st.map((s) => ({ f: s.f.slice(), back: s.back.map((l) => l.slice()) }));
  /** Move the item at shelf a, spot i to shelf b, spot j. Mutates; returns null (not allowed) or { sold }. */
  function move(st, a, i, b, j) {
    if (a === b || !st[a] || !st[b] || st[a].f[i] == null || st[b].f[j] != null) return null;
    st[b].f[j] = st[a].f[i];
    st[a].f[i] = null;
    let sold = null;
    if (triple(st[b].f)) { sold = st[b].f[0]; st[b].f = [null, null, null]; settle(st[b]); }
    settle(st[a]);
    return { sold };
  }
  const solved = (st) => st.every((s) => empty(s.f) && !s.back.length);
  const freeSpots = (st) => st.reduce((n, s) => n + s.f.filter((x) => x == null).length, 0);
  /** Can anything still move? (An item and a free spot on another shelf.) */
  function canMove(st) {
    for (let a = 0; a < st.length; a++) {
      if (empty(st[a].f)) continue;
      for (let b = 0; b < st.length; b++) if (b !== a && st[b].f.some((x) => x == null)) return true;
    }
    return false;
  }

  /** Builds a round backwards. n triples of `kinds` kinds on `shelves` shelves, at most `depth` layers per shelf.
      Returns { st, sol: [[a, i, b, j], ...] } (sol is a forward solution) or null. */
  function build(rng, n, kinds, shelves, depth) {
    const st = Array.from({ length: shelves }, () => ({ f: [null, null, null], back: [] }));
    const rev = []; // reverse moves; forward = reversed list, each [b, j, a, i]
    const order = [];
    for (let t = 0; t < n; t++) order.push(t % kinds);
    rng.shuffle(order);
    const layers = (s) => 1 + s.back.length;
    const pushBack = (s) => { s.back.unshift(s.f); s.f = [null, null, null]; };
    /** Move the item at (a, i) back to another shelf: into a free spot, or onto a shelf whose front layer moves back. */
    function unMove(a, i, preferFull) {
      const A = st[a], k = A.f[i];
      if (k == null) return false;
      const rest = A.f.filter((x, x2) => x2 !== i && x != null).length;
      if (!rest && A.back.length) return false; // the front would be empty with goods behind: never a resting state
      const opts = [];
      st.forEach((B, b) => {
        if (b === a) return;
        B.f.forEach((x, j) => {
          if (x != null) return;
          const others = B.f.filter((y, y2) => y2 !== j);
          if (others[0] === k && others[1] === k) return; // would make three: sold at once
          opts.push([b, j, false]);
        });
        if (!empty(B.f) && layers(B) < depth) opts.push([b, rng.int(3), true]);
      });
      if (!opts.length) return false;
      let pick = opts.filter((o) => o[2] === !!preferFull);
      if (!pick.length) pick = opts;
      const [b, j, back] = pick[rng.int(pick.length)];
      if (back) pushBack(st[b]);
      st[b].f[j] = k;
      A.f[i] = null;
      rev.push([a, i, b, j]);
      return true;
    }
    for (const k of order) {
      // a shelf to put three back on: an empty one, or one whose front can move back
      let cands = st.map((s, i) => i).filter((i) => empty(st[i].f) || layers(st[i]) < depth);
      if (!cands.length) {
        // no room: first move the goods of the emptiest shelf away (that shelf was empty before they came)
        const fill = (x) => x.f.filter((y) => y != null).length;
        const s0 = st.map((x, i) => i).filter((i) => !st[i].back.length).sort((a, b) => fill(st[a]) - fill(st[b]))[0];
        if (s0 == null) return null;
        for (let i = 0; i < 3; i++) if (st[s0].f[i] != null && !unMove(s0, i, false)) return null;
        cands = [s0];
      }
      const full = cands.filter((i) => st[i].f.every((x) => x != null));
      const pickFrom = full.length && rng.chance(0.7) ? full : cands;
      const s = pickFrom[rng.int(pickFrom.length)];
      const snap = clone(st), revLen = rev.length;
      if (!empty(st[s].f)) pushBack(st[s]);
      st[s].f = [k, k, k];
      // the third one came from somewhere else
      if (!unMove(s, rng.int(3), rng.chance(0.25))) { st.splice(0, st.length, ...snap); rev.length = revLen; return null; }
      // and a few more goods were moved around before that
      const extra = rng.int(3);
      for (let e = 0; e < extra; e++) {
        const filled = [];
        st.forEach((S, a) => S.f.forEach((x, i) => { if (x != null) filled.push([a, i]); }));
        const [a, i] = filled[rng.int(filled.length)];
        unMove(a, i, rng.chance(0.15));
      }
    }
    // the starting position must be a resting state with a first move
    if (st.some((s) => empty(s.f) && s.back.length) || st.some((s) => triple(s.f))) return null;
    const sol = rev.slice().reverse().map(([a, i, b, j]) => [b, j, a, i]);
    return { st, sol };
  }
  /** A round that always comes out: tries a few builds and keeps the one closest to a few free spots. */
  function deal(rng, n, kinds, shelves, depth) {
    let best = null;
    for (let t = 0; t < 30; t++) {
      const r = build(rng, n, kinds, shelves + Math.floor(t / 10), depth);
      if (!r) continue;
      const free = freeSpots(r.st), want = 3;
      const cost = Math.abs(free - want) + r.st.filter((s) => empty(s.f)).length * 2;
      if (!best || cost < best.cost) best = Object.assign(r, { cost });
      if (cost <= 1) break;
    }
    if (best) return best;
    // never reached in practice: every triple on a shelf of its own, the last spot of each from the next shelf
    const st = Array.from({ length: n + 1 }, () => ({ f: [null, null, null], back: [] }));
    for (let t = 0; t < n; t++) { st[t].f = [t % kinds, t % kinds, null]; st[t + 1].f[2] = t % kinds; }
    return { st, sol: Array.from({ length: n }, (_, t) => [t + 1, 2, t, 2]), cost: 0 };
  }

  /* ---------- goods: simple drawings, each with its own shape ---------- */
  const K = '#231F2A', S = `stroke="${K}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;
  const HL = (d) => `<path d="${d}" stroke="rgba(255,255,255,.75)" stroke-width="2.4" stroke-linecap="round" fill="none"/>`;
  const GOODS = [
    [T('apple', 'appel'), T('apples', 'appels'), `<path d="M20 12c-3-3-11-3-12 6-1 8 5 16 9 16 2 0 2-1 3-1s1 1 3 1c4 0 10-8 9-16-1-9-9-9-12-6z" fill="#D6453D" ${S}/><path d="M20 12c0-3 1-5 3-6" fill="none" ${S}/><path d="M21 9c3-3 7-2 8-1-2 3-5 3-8 1z" fill="#4E9F5E" ${S}/>${HL('M12 18c0-2 1-3 3-3.5')}`],
    [T('pear', 'peer'), T('pears', 'peren'), `<path d="M20 9c-3 0-4 3-4 6 0 3-6 6-6 12 0 6 5 9 10 9s10-3 10-9c0-6-6-9-6-12 0-3-1-6-4-6z" fill="#A8C94A" ${S}/><path d="M20 9V5" fill="none" ${S}/>${HL('M14 25c0-2 1-4 2.5-5')}`],
    [T('lemon', 'citroen'), T('lemons', 'citroenen'), `<path d="M6 21c2-7 8-11 14-11s12 4 14 11c-2 7-8 11-14 11S8 28 6 21z" fill="#F2C641" ${S}/><path d="M6 21H3M34 21h3" ${S}/>${HL('M12 17c2-2 4-3 6-3')}`],
    [T('bunch of grapes', 'tros druiven'), T('grapes', 'druiven'), `<g fill="#7B5CC8" ${S}><circle cx="14" cy="15" r="4.5"/><circle cx="23" cy="15" r="4.5"/><circle cx="18.5" cy="22" r="4.5"/><circle cx="27" cy="22" r="4.5"/><circle cx="14" cy="27" r="4.5"/><circle cx="22.5" cy="30" r="4.5"/></g><path d="M18 11c0-3 2-5 4-6" fill="none" ${S}/>`],
    [T('carrot', 'wortel'), T('carrots', 'wortels'), `<path d="M27 13L9 33c-1 1-2 0-1.5-1.5L20 10c2-2 6-1 7 3z" fill="#EE8E33" ${S}/><path d="M25 11c1-4 4-6 7-6-1 3-3 5-6 6M26 12c3-2 7-2 9 0-3 2-6 2-9 0" fill="#4E9F5E" ${S}/><path d="M15 22l3 2M12 27l2.5 1.5" fill="none" ${S}/>`],
    [T('honey jar', 'honingpot'), T('honey jars', 'honingpotten'), `<rect x="9" y="13" width="22" height="22" rx="6" fill="#D9A86C" ${S}/><rect x="11" y="7" width="18" height="6.5" rx="2" fill="#A8743F" ${S}/><path d="M9 19c4 3 6 0 9 2s5-2 13-1" fill="none" ${S}/><rect x="14" y="23" width="12" height="7" rx="2" fill="#FBF6EA" ${S}/>`],
    [T('milk bottle', 'melkfles'), T('milk bottles', 'melkflessen'), `<path d="M16 6h8v5l4 6v16a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V17l4-6z" fill="#FBF6EA" ${S}/><rect x="15" y="3.5" width="10" height="4.5" rx="1.5" fill="#3A78C9" ${S}/><path d="M12 22h16v6H12z" fill="#3A78C9" ${S}/>${HL('M15.5 18v-1.5')}`],
    [T('cupcake', 'cupcake'), T('cupcakes', 'cupcakes'), `<path d="M10 22h20l-3 13H13z" fill="#3A78C9" ${S}/><path d="M15 22l1 13M20 22v13M25 22l-1 13" fill="none" stroke="${K}" stroke-width="1.6"/><path d="M8 22c0-5 3-7 6-7 1-4 4-6 6-6s5 2 6 6c3 0 6 2 6 7z" fill="#E0679A" ${S}/><circle cx="20" cy="8" r="2.6" fill="#D6453D" ${S}/>`],
    [T('rubber duck', 'badeend'), T('rubber ducks', 'badeendjes'), `<path d="M8 24c0 6 5 10 13 10s12-4 12-9c0-3-2-5-5-5h-3c2-2 3-4 3-6 0-4-3-7-7-7s-7 3-7 7c0 2 1 3 2 5-3 0-8 1-8 5z" fill="#F2C641" ${S}/><path d="M28 13l6 1-6 3" fill="#EE8E33" ${S}/><circle cx="23" cy="12" r="1.5" fill="${K}"/>`],
    [T('ball', 'bal'), T('balls', 'ballen'), `<circle cx="20" cy="21" r="13" fill="#3A78C9" ${S}/><path d="M7.5 17c7 3 18 3 25 0M7.5 25c7 3 18 3 25 0" fill="none" stroke="#FBF6EA" stroke-width="3.2"/><circle cx="20" cy="21" r="13" fill="none" ${S}/>${HL('M13 12c2-1.5 4-2 6-2')}`],
    [T('toy block', 'speelblok'), T('toy blocks', 'speelblokken'), `<path d="M8 14l12-6 12 6v14l-12 6-12-6z" fill="#2E9C9A" ${S}/><path d="M8 14l12 6 12-6M20 20v14" fill="none" ${S}/><path d="M11.5 24l3 -6 3 7.5M12.5 22.5h4" fill="none" stroke="#FBF6EA" stroke-width="1.8" stroke-linecap="round"/>`],
    [T('doughnut', 'donut'), T('doughnuts', 'donuts'), `<ellipse cx="20" cy="22" rx="14" ry="11" fill="#D9A86C" ${S}/><path d="M7 20c2-7 24-7 26 0 0 3-3 3-5 2-2 2-4 1-6 2-3-1-5 1-8-1-3 1-6 1-7-3z" fill="#E0679A" ${S}/><ellipse cx="20" cy="20" rx="4.5" ry="3" fill="#F6EBD3" ${S}/><path d="M12 17l1.5-1M27 16.5l1.6 1M24 13l1.6-.5M15 23l1.5.5" stroke="#F2C641" stroke-width="2" stroke-linecap="round"/>`],
  ];
  const goodSvg = (k, cls) => `<svg viewBox="0 0 40 40" class="${cls || ''}" aria-hidden="true">${GOODS[k][2]}</svg>`;

  const DIFF = { easy: [8, 2], normal: [12, 3], hard: [16, 3] };
  const shelvesFor = (n, depth, extra) => Math.ceil(n / depth) + 2 + (extra || 0);
  const TUNE = [
    { key: 'more', name: T('Sets of three', 'Drietallen'), desc: T('More or fewer sets than the difficulty gives.', 'Meer of minder drietallen dan de moeilijkheid geeft.'), min: -4, max: 8, step: 1, def: 0, restart: true, fmt: (v) => (v > 0 ? '+' + v : String(v)) },
    { key: 'kinds', name: T('Kinds of goods', 'Soorten waren'), desc: T('With fewer kinds the same goods come back more often.', 'Met minder soorten komen dezelfde waren vaker terug.'), min: 3, max: GOODS.length, step: 1, def: GOODS.length, restart: true },
    { key: 'depth', name: T('Layers', 'Lagen'), desc: T('How many layers a shelf can hold, the front one included.', 'Hoeveel lagen een plank kan hebben, de voorste meegeteld.'), min: 1, max: 4, step: 1, def: 3, restart: true },
    { key: 'extra', name: T('Extra shelves', 'Extra planken'), desc: T('More shelves give more room to move.', 'Meer planken geven meer ruimte om te schuiven.'), min: 0, max: 3, step: 1, def: 0, restart: true },
  ];

  /* levels: four worlds of ten, more sets and more layers; stars against the target the round was built with */
  function shelfLevel(n) {
    const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
    const o = [
      { n: 4 + Math.floor(i / 2), depth: i < 3 ? 1 : 2 },
      { n: 8 + Math.floor(i * 0.7), depth: 2 },
      { n: 11 + Math.floor(i * 0.7), depth: 3 },
      { n: 15 + Math.floor(i * 0.8), depth: i < 5 ? 3 : 4 },
    ][w];
    o.kinds = Math.min(GOODS.length, o.n);
    return shelfCfg(o);
  }
  function shelfCfg(o) {
    return {
      options: o,
      goal: T('Sell ' + o.n * 3 + ' goods', 'Verkoop ' + o.n * 3 + ' waren') + (o.depth > 1 ? T(' · ' + o.depth + ' layers', ' · ' + o.depth + ' lagen') : ''),
      stars: (r) => { if (!r.win) return 0; const p = (r.data && r.data.par) || 1; return r.score <= p ? 3 : r.score <= Math.ceil(p * 1.3) ? 2 : 1; },
      starsText: T('Stars: 3★ within the target · 2★ within a third more', 'Sterren: 3★ binnen het doel · 2★ binnen een derde meer'),
    };
  }
  const shelfEndless = (k) => shelfCfg({ n: Math.round(App.levels.grow(k, 22, 32, 30)), depth: App.levels.cycle(k, [3, 4, 4]), kinds: GOODS.length });

  const css = `
  .ss-wrap { width: min(100%, 640px); display: flex; flex-direction: column; gap: 12px; align-items: center; }
  .ss-board { --ss-sh: var(--ill-shadow); width: 100%; box-sizing: border-box; padding: 14px clamp(8px, 2.5vw, 16px) 16px; border-radius: 18px; border: 2px solid var(--ill-ink);
    background: linear-gradient(180deg, #F3E3C4, #E9D2A8); box-shadow: 0 4px 0 var(--ss-sh), inset 0 -4px 0 rgba(35, 31, 42, .1);
    display: grid; grid-template-columns: repeat(var(--per, 2), minmax(0, 1fr)); gap: 18px clamp(8px, 2.6vw, 16px); touch-action: manipulation; user-select: none; -webkit-user-select: none; }
  [data-theme="dark"] .ss-board { --ss-sh: rgba(0, 0, 0, .6); }
  .ss-shelf { position: relative; display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px; padding: 4px 6px 12px; cursor: pointer; }
  .ss-shelf::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 12px; border-radius: 4px; border: 2px solid var(--ill-ink); background: linear-gradient(#C98E4E, #A8743F); box-shadow: 0 3px 0 rgba(35, 31, 42, .35); }
  .ss-shelf.done::after { background: linear-gradient(#7FC08B, #4E9F5E); }
  .ss-count { position: absolute; right: -4px; top: -10px; z-index: 2; min-width: 20px; height: 20px; padding: 0 5px; box-sizing: border-box; border-radius: 99px; border: 2px solid var(--ill-ink); background: #FBF6EA; color: #231F2A; font: 850 11.5px/16px var(--round); text-align: center; }
  .ss-slot { position: relative; aspect-ratio: 1 / 1.08; border: 0; padding: 0; margin: 0; background: transparent; border-radius: 10px; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .ss-slot:focus-visible { outline: 3px solid var(--p-yellow); outline-offset: 1px; }
  .ss-slot.open { background: rgba(255, 255, 255, .35); box-shadow: inset 0 0 0 2px rgba(35, 31, 42, .12); }
  .ss-slot.drop { background: color-mix(in srgb, var(--p-yellow) 55%, transparent); }
  .ss-slot svg { position: absolute; left: 4%; bottom: 0; width: 92%; height: 92%; overflow: visible; transition: transform .15s var(--ease); }
  .ss-slot svg.peek { left: 22%; bottom: 38%; width: 56%; height: 56%; filter: grayscale(.6) brightness(.8); opacity: .5; }
  .ss-slot.sel svg:not(.peek) { transform: translateY(-14%) scale(1.08); filter: drop-shadow(0 6px 0 rgba(35, 31, 42, .25)); }
  .ss-slot.sel::before { content: ""; position: absolute; inset: 6% 4% 0; border-radius: 10px; background: color-mix(in srgb, var(--p-yellow) 45%, transparent); }
  .ss-slot.in svg:not(.peek) { animation: ss-in .25s var(--ease); }
  .ss-slot.hint svg:not(.peek) { animation: ss-hint .7s ease-in-out 3; }
  .ss-slot.hint-to { background: color-mix(in srgb, var(--p-green) 45%, transparent); }
  .ss-slot.sold svg:not(.peek) { animation: ss-sold .32s ease-in forwards; }
  .ss-shelf.bad { animation: ss-shake .28s; }
  @keyframes ss-in { 0% { transform: translateY(-30%) scale(.85); } 70% { transform: translateY(3%) scaleY(.94); } 100% { transform: none; } }
  @keyframes ss-hint { 50% { transform: translateY(-16%); } }
  @keyframes ss-sold { 0% { transform: scale(1.15); filter: brightness(1.5); } 100% { transform: translateY(-40%) scale(.2); opacity: 0; } }
  @keyframes ss-shake { 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
  .ss-float { position: fixed; z-index: 50; width: 56px; height: 56px; pointer-events: none; transform: translate(-50%, -60%); filter: drop-shadow(0 8px 6px rgba(0, 0, 0, .3)); }
  .ss-float svg { width: 100%; height: 100%; }
  .ss-msg { font-size: 13px; color: var(--muted); text-align: center; min-height: 1.3em; max-width: 520px; }
  @media (min-width: 560px) { .ss-board { --per: 3; } }
  @media (prefers-reduced-motion: reduce) { .ss-slot svg { transition: none; } .ss-slot.in svg, .ss-slot.hint svg, .ss-slot.sold svg, .ss-shelf.bad { animation: none !important; } }
  `;

  const O = 'stroke="#231F2A" stroke-width="2" stroke-linejoin="round"';
  const art = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#3A78C9" ${O}/>` +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
    '<ellipse cx="24" cy="42" rx="18" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
    `<g transform="translate(4 15) scale(.36)">${GOODS[0][2]}</g><g transform="translate(16.5 15) scale(.36)">${GOODS[0][2]}</g><g transform="translate(29 15) scale(.36)">${GOODS[0][2]}</g>` +
    `<rect x="4" y="30.5" width="40" height="6" rx="2" fill="#A8743F" ${O}/><rect x="4" y="29" width="40" height="6" rx="2" fill="#D9A86C" ${O}/>` +
    '<path d="M10 9.5l1.4-2.6 1.4 2.6M24 7.5l1.4-2.6 1.4 2.6M38 9.5l1.4-2.6 1.4 2.6" fill="none" stroke="#F2C641" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';

  App.shelfSortRules = { move, settle, solved, canMove, build, deal, clone, freeSpots };

  App.register({
    id: 'shelf-sort',
    name: T('Shelf Sort', 'Schappen sorteren'),
    cat: 'puzzle',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Move goods between shelves: three of a kind on one shelf are sold and the layer behind moves forward.', 'Schuif waren tussen planken: drie dezelfde op één plank worden verkocht en de laag erachter schuift naar voren.'),
    tags: 'sort goods shelves triple match sorteren waren planken drie dezelfde winkel',
    icon: '<path d="M3 11h18M3 20h18"/><circle cx="7" cy="7.5" r="2.5"/><circle cx="12" cy="7.5" r="2.5"/><circle cx="17" cy="7.5" r="2.5"/><rect x="5" y="14" width="4" height="5" rx="1"/><rect x="15" y="14" width="4" height="5" rx="1"/>',
    art,
    score: { unit: 'moves', better: 'min' },
    daily: true,
    undo: true,
    hints: { max: 3 },
    tune: TUNE,
    bestLabel: (rec) => { const v = rec.get('stat:wins', 0); return v ? T(v + ' cleared', v + ' leeggemaakt') : null; },
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a spot', 'Kies een plekje') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Drag an item, or tap it and then a free spot', 'Sleep, of tik erop en dan op een vrij plekje'), do: T('Pick up or put down', 'Oppakken of neerzetten') },
    ],
    help: T(`<p>Every shelf has three spots at the front. Drag an item to a free spot on another shelf, or tap it and then tap the spot (or the shelf).</p>
      <p>When a shelf holds <b>three of the same</b>, they are sold and vanish. Some shelves have more goods <b>behind</b> (you see them faintly, the number tells how many layers): when the front is empty, the next layer moves forward.</p>
      <p>Clear every shelf in as few moves as you can. The <b>target</b> is the number of moves the round was built with. No free spot left? Use <b>Undo</b>; a <b>Hint</b> shows a good move.</p>`,
    `<p>Elke plank heeft voorin drie plekjes. Sleep iets naar een vrij plekje op een andere plank, of tik erop en tik dan op het plekje (of de plank).</p>
      <p>Staan er <b>drie dezelfde</b> op een plank, dan worden ze verkocht en verdwijnen ze. Op sommige planken staan nog meer waren <b>erachter</b> (je ziet ze vaag, het getal zegt hoeveel lagen): is de voorkant leeg, dan schuift de volgende laag naar voren.</p>
      <p>Maak alle planken leeg in zo weinig mogelijk zetten. Het <b>doel</b> is het aantal zetten waarmee de ronde gebouwd is. Geen vrij plekje meer? Gebruik <b>Ongedaan</b>; een <b>Hint</b> laat een goede zet zien.</p>`),
    levels: {
      count: 40,
      get: shelfLevel,
      endless: (k) => shelfEndless(k),
      worlds: [[T('Corner shop', 'Buurtwinkel'), 1], [T('Market stall', 'Marktkraam'), 11], [T('Supermarket', 'Supermarkt'), 21], [T('Warehouse', 'Magazijn'), 31]],
    },
    achievements: [
      { id: 'par', name: T('Shopkeeper', 'Winkelier'), desc: T('Clear the shelves within the target.', 'Maak de planken leeg binnen het doel.'), icon: 'star', test: (e) => e.win && e.data && e.score <= e.data.par },
      { id: 'beat', name: T('Smart stacker', 'Slimme vakkenvuller'), desc: T('Need fewer moves than the target.', 'Gebruik minder zetten dan het doel.'), icon: 'bulb', test: (e) => e.win && e.data && e.score < e.data.par },
      { id: 'big', name: T('Warehouse boss', 'Magazijnbaas'), desc: T('Sell 60 goods in one round.', 'Verkoop 60 waren in één ronde.'), icon: 'crown', test: (e) => e.win && e.data && e.data.goods >= 60 },
      { id: 'clean', name: T('Straight from the shelf', 'Zo uit het schap'), desc: T('Clear a round with three layers without Undo or hints.', 'Maak een ronde met drie lagen leeg zonder Ongedaan of hints.'), icon: 'flame', test: (e) => e.win && e.data && e.data.depth >= 3 && !e.data.undos && !e.hints },
    ],
    tutorial: {
      options: { level: 'easy' },
      seed: 4,
      steps: [
        { target: '.ss-board', text: T('Three of the same on one shelf are sold. Goods behind the front come forward when the front is empty.', 'Drie dezelfde op één plank worden verkocht. Waren erachter schuiven naar voren als de voorkant leeg is.') },
        { target: '.ss-board', waitFor: 'move', text: T('Drag an item to a free spot on another shelf, or tap it and then the spot.', 'Sleep iets naar een vrij plekje op een andere plank, of tik erop en dan op het plekje.') },
        { text: T('Keep going until every shelf is empty. Undo and Hint are in the top bar.', 'Ga door tot elke plank leeg is. Ongedaan en Hint staan bovenin.') },
      ],
    },
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const free = !lvl && !ctx.locked;
      const diff = lvl ? 'normal' : ctx.option('level', 'normal');
      const [baseN, baseD] = DIFF[diff] || DIFF.normal;
      const N = lvl ? Math.max(2, +ctx.option('n', 6)) : Math.max(2, baseN + (free ? ctx.tune('more') : 0));
      const DEPTH = lvl ? Math.max(1, Math.min(4, +ctx.option('depth', 2))) : free ? ctx.tune('depth') : baseD;
      const KINDS = lvl ? Math.max(1, Math.min(GOODS.length, +ctx.option('kinds', GOODS.length))) : free ? ctx.tune('kinds') : GOODS.length;
      const SH = shelvesFor(N, DEPTH, free ? ctx.tune('extra') : 0);
      const round = deal(ctx.rng, N, Math.min(KINDS, N), SH, DEPTH);
      const st = clone(round.st);
      const par = round.sol.length || N * 3;
      let moves = 0, sel = null, done = false, undos = 0, landed = null;
      const history = [];

      const bar = ctx.bar([{ key: 'm', label: T('Moves', 'Zetten'), value: 0, hl: true }, { key: 'par', label: T('Target', 'Doel'), value: par }, { key: 'g', label: T('Goods left', 'Waren over'), value: N * 3 }]);
      root.append(bar);
      if (!lvl && !ctx.locked) root.append(h('div', { class: 'g-row' }, ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const board = h('div', { class: 'ss-board', role: 'group', 'aria-label': T('Shelves', 'Planken') });
      const msg = h('div', { class: 'ss-msg', 'aria-live': 'polite' });
      root.append(h('div', { class: 'ss-wrap' }, board, msg));

      const shelves = st.map((_, s) => {
        const slots = [0, 1, 2].map((i) => h('button', { type: 'button', class: 'ss-slot', 'data-s': s, 'data-i': i }));
        const el = h('div', { class: 'ss-shelf', 'data-s': s }, slots);
        board.appendChild(el);
        return { el, slots };
      });

      const goodsLeft = () => st.reduce((n, s) => n + s.f.filter((x) => x != null).length + s.back.reduce((m, l) => m + l.filter((x) => x != null).length, 0), 0);
      function render() {
        st.forEach((s, si) => {
          const { el, slots } = shelves[si];
          const peek = s.back[0] || [null, null, null];
          el.classList.toggle('done', empty(s.f) && !s.back.length);
          const old = el.querySelector('.ss-count');
          if (old) old.remove();
          if (s.back.length) el.appendChild(h('span', { class: 'ss-count', title: T('Layers behind', 'Lagen erachter') }, '+' + s.back.length));
          slots.forEach((b, i) => {
            const k = s.f[i];
            b.className = 'ss-slot' + (k == null ? ' open' : '') + (sel && sel[0] === si && sel[1] === i ? ' sel' : '') + (landed && landed[0] === si && landed[1] === i ? ' in' : '');
            b.innerHTML = (peek[i] != null ? goodSvg(peek[i], 'peek') : '') + (k != null ? goodSvg(k) : '');
            b.setAttribute('aria-label', T('Shelf ' + (si + 1) + ', spot ' + (i + 1) + ': ', 'Plank ' + (si + 1) + ', plekje ' + (i + 1) + ': ') + (k != null ? GOODS[k][0] : T('free', 'vrij'))
              + (peek[i] != null ? T(', behind it: ' + GOODS[peek[i]][0], ', erachter: ' + GOODS[peek[i]][0]) : ''));
            b.setAttribute('aria-pressed', String(!!(sel && sel[0] === si && sel[1] === i)));
          });
        });
        landed = null;
        bar.set('m', moves);
        bar.set('g', goodsLeft());
        ctx.canUndo(history.length > 0 && !done);
        ctx.canHint(!done);
      }

      const wait = (ms) => new Promise((res) => ctx.timeout(res, App.reducedMotion() ? 20 : ms));
      let busy = false;
      async function doMove(a, i, b, j) {
        if (busy || done) return false;
        const before = clone(st);
        const prevF = st[b].f.slice();
        const res = move(st, a, i, b, j);
        if (!res) return false;
        busy = true;
        history.push(before);
        moves++; sel = null;
        clearHint();
        ctx.tutorialStep('move');
        if (res.sold != null) {
          // show the three on the shelf, then sell them
          const s = st[b], keep = { f: s.f, back: s.back };
          s.f = prevF.slice(); s.f[j] = res.sold;
          s.back = before[b].back.map((l) => l.slice());
          render();
          shelves[b].slots.forEach((el) => el.classList.add('sold'));
          ctx.tone(660, 0.08, 'triangle', 0.06); ctx.timeout(() => ctx.tone(990, 0.12, 'triangle', 0.06), 90);
          ctx.vibrate([10, 30, 10]);
          await wait(320);
          s.f = keep.f; s.back = keep.back;
          msg.textContent = T('Sold: three ' + GOODS[res.sold][1] + '!', 'Verkocht: drie ' + GOODS[res.sold][1] + '!');
        } else {
          landed = [b, j];
          ctx.tone(420 + b * 15, 0.06, 'sine', 0.05);
          msg.textContent = '';
        }
        render();
        busy = false;
        if (solved(st)) return win();
        if (!canMove(st)) msg.textContent = T('No free spot left: undo a move.', 'Geen vrij plekje meer: maak een zet ongedaan.');
        return true;
      }
      function win() {
        done = true;
        render();
        ctx.setStat('wins', ctx.stat('wins', 0) + 1);
        ctx.timeout(() => ctx.finish({
          win: true, score: moves, data: { par, goods: N * 3, depth: DEPTH, undos },
          title: moves <= par ? T('Perfectly stocked', 'Perfect gesorteerd') : T('All sold', 'Alles verkocht'),
          text: moves < par ? T('Fewer moves than the target. Impressive!', 'Minder zetten dan het doel. Knap!') : moves <= par ? T('Right on target.', 'Precies binnen het doel.') : T('Can you do it in ' + par + ' moves?', 'Lukt het ook in ' + par + ' zetten?'),
          stats: [[T('Moves', 'Zetten'), moves], [T('Target', 'Doel'), par], [T('Goods', 'Waren'), N * 3]],
        }), 500);
      }

      function undo() {
        if (!history.length || done || busy) return;
        const prev = history.pop();
        prev.forEach((s, i) => { st[i] = s; });
        moves++; undos++; sel = null;
        clearHint();
        render();
        msg.textContent = T('Undone (counts as a move).', 'Ongedaan gemaakt (telt als zet).');
      }
      ctx.onUndo(undo);

      // hints: the first move of a solution from here (a short search), else the next move of the built solution
      let hinted = [];
      function clearHint() { hinted.forEach((el) => el.classList.remove('hint', 'hint-to')); hinted = []; }
      function solveFrom(start, limit) {
        const seen = new Set();
        let nodes = 0;
        const key = (x) => x.map((s) => s.f.join(',') + '|' + s.back.map((l) => l.join(',')).join('/')).sort().join(';');
        function dfs(cur, depth) {
          if (solved(cur)) return [];
          if (++nodes > limit || depth > 200) return null;
          const k = key(cur);
          if (seen.has(k)) return null;
          seen.add(k);
          const opts = [];
          cur.forEach((A, a) => A.f.forEach((x, i) => {
            if (x == null) return;
            cur.forEach((B, b) => {
              if (b === a) return;
              const j = B.f.indexOf(null);
              if (j < 0) return;
              const same = B.f.filter((y) => y === x).length;
              opts.push([a, i, b, j, same * 10 + (empty(B.f) ? -5 : 0) - A.f.filter((y) => y === x).length * 3]);
            });
          }));
          opts.sort((p, q) => q[4] - p[4]);
          for (const [a, i, b, j] of opts) {
            const nx = clone(cur);
            move(nx, a, i, b, j);
            const r = dfs(nx, depth + 1);
            if (r) return [[a, i, b, j]].concat(r);
            if (nodes > limit) return null;
          }
          return null;
        }
        return dfs(clone(start), 0);
      }
      ctx.onHint(() => {
        if (done || busy) return false;
        const sol = solveFrom(st, 20000);
        if (!sol || !sol.length) { msg.textContent = T('No sure way out from here: try Undo.', 'Vanaf hier is er geen zekere weg: probeer Ongedaan.'); return false; }
        const [a, i, b, j] = sol[0];
        sel = null; render(); clearHint();
        const from = shelves[a].slots[i], to = shelves[b].slots[j];
        from.classList.add('hint'); to.classList.add('hint-to'); hinted = [from, to];
        msg.textContent = T('Move the ' + GOODS[st[a].f[i]][0] + ' from shelf ' + (a + 1) + ' to shelf ' + (b + 1) + '.', 'Zet de ' + GOODS[st[a].f[i]][0] + ' van plank ' + (a + 1) + ' naar plank ' + (b + 1) + '.');
        return true;
      });

      /** Tap on spot (s, i): pick it up, or put the picked item there (or on that shelf's first free spot). */
      function tapSpot(s, i) {
        if (done || busy) return;
        const k = st[s].f[i];
        if (!sel) {
          if (k == null) return;
          sel = [s, i]; ctx.sfx.tap(); clearHint(); render(); return;
        }
        if (sel[0] === s && sel[1] === i) { sel = null; render(); return; }
        if (sel[0] === s) { if (k != null) { sel = [s, i]; ctx.sfx.tap(); render(); } return; }
        const j = k == null ? i : st[s].f.indexOf(null);
        if (j < 0) {
          // a full shelf: pick up from there instead
          sel = [s, i]; ctx.sfx.tap(); render(); return;
        }
        doMove(sel[0], sel[1], s, j);
      }
      function nudge(s) { const el = shelves[s].el; el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad'); ctx.sfx.bad(); }

      // pointer: drag an item, or tap
      let drag = null;
      ctx.on(board, 'pointerdown', (e) => {
        const slot = e.target.closest('.ss-slot');
        if (!slot || done || busy) return;
        const s = +slot.dataset.s, i = +slot.dataset.i;
        if (st[s].f[i] == null) return;
        drag = { s, i, x: e.clientX, y: e.clientY, el: null, over: null };
      });
      const slotAt = (x, y) => { const el = document.elementFromPoint(x, y); return el && el.closest ? el.closest('.ss-slot, .ss-shelf') : null; };
      ctx.on(window, 'pointermove', (e) => {
        if (!drag) return;
        if (!drag.el) {
          if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
          drag.el = h('div', { class: 'ss-float', html: goodSvg(st[drag.s].f[drag.i]) });
          document.body.appendChild(drag.el);
          sel = [drag.s, drag.i]; render();
        }
        drag.el.style.left = e.clientX + 'px'; drag.el.style.top = e.clientY + 'px';
        if (drag.over) drag.over.classList.remove('drop');
        const t = slotAt(e.clientX, e.clientY);
        drag.over = t && t.classList.contains('ss-slot') && st[+t.dataset.s].f[+t.dataset.i] == null ? t : null;
        if (drag.over) drag.over.classList.add('drop');
      });
      ctx.on(window, 'pointerup', (e) => {
        if (!drag) return;
        const d = drag; drag = null;
        if (d.over) d.over.classList.remove('drop');
        if (!d.el) return; // a tap: the click handler does it
        d.el.remove();
        const t = slotAt(e.clientX, e.clientY);
        if (!t) { sel = null; render(); return; }
        const s = +t.dataset.s;
        if (s === d.s) { sel = null; render(); return; }
        let j = t.classList.contains('ss-slot') ? +t.dataset.i : -1;
        if (j < 0 || st[s].f[j] != null) j = st[s].f.indexOf(null);
        if (j < 0) { sel = null; render(); nudge(s); return; }
        doMove(d.s, d.i, s, j);
        board.dataset.dragged = '1';
      });
      ctx.on(window, 'pointercancel', () => { if (drag && drag.el) drag.el.remove(); drag = null; });
      ctx.cleanup(() => { if (drag && drag.el) drag.el.remove(); });
      ctx.on(board, 'click', (e) => {
        if (board.dataset.dragged) { delete board.dataset.dragged; return; }
        const slot = e.target.closest('.ss-slot');
        if (slot) { tapSpot(+slot.dataset.s, +slot.dataset.i); return; }
        const shelf = e.target.closest('.ss-shelf');
        if (shelf && sel) { const s = +shelf.dataset.s, j = st[s].f.indexOf(null); if (s !== sel[0] && j >= 0) doMove(sel[0], sel[1], s, j); else if (s !== sel[0]) nudge(s); }
      });
      // keyboard: the spots in reading order, shelf by shelf
      const perRow = () => { const els = shelves.map((x) => x.el); const top = els[0].offsetTop; let n = 0; while (n < els.length && els[n].offsetTop === top) n++; return Math.max(1, n) * 3; };
      ctx.input.grid(board, '.ss-slot', { cols: perRow });

      msg.textContent = T('Drag an item to a free spot on another shelf.', 'Sleep iets naar een vrij plekje op een andere plank.');
      render();
    },
  });
})(window.App);
