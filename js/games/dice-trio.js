/* Dice Trio: put dice on a small board; three or more touching dice with the same pips merge into one die of the next
   value. Three sixes make a star that clears the 3×3 area around it. The pieces come from a fixed stream drawn from the
   seed (piece k always uses the k-th draws), so daily challenges, duels and levels give everyone the same dice.
   The rules are pure functions on a flat grid, exposed as App.diceTrioRules for the tests (tests/dice-trio.spec.mjs). */
(function (App) {
  'use strict';
  const T = App.T;
  const ROCK = 7; // a stone in a level: only a star blast clears it
  const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // where the second die of a pair sits: right, below, left, above

  /* ---------- rules ---------- */
  /** The cells a piece covers with its anchor at (r, c): [[index, value], ...], or null when it does not fit. */
  function cellsOf(grid, n, piece, r, c) {
    const out = [];
    const add = (rr, cc, v) => { if (rr < 0 || cc < 0 || rr >= n || cc >= n || grid[rr * n + cc]) return false; out.push([rr * n + cc, v]); return true; };
    if (!add(r, c, piece.a)) return null;
    if (piece.b) { const [dr, dc] = DIRS[piece.o || 0]; if (!add(r + dr, c + dc, piece.b)) return null; }
    return out;
  }
  /** Can the piece go anywhere, in any turn? */
  function fitsAnywhere(grid, n, piece) {
    for (let i = 0; i < n * n; i++) {
      if (grid[i]) continue;
      if (!piece.b) return true;
      const r = (i / n) | 0, c = i % n;
      if ((c + 1 < n && !grid[i + 1]) || (r + 1 < n && !grid[i + n])) return true;
    }
    return false;
  }
  /** The connected group of dice with the value at i (up, down, left, right). */
  function group(grid, n, i) {
    const v = grid[i], seen = new Set([i]), st = [i];
    while (st.length) {
      const k = st.pop(), r = (k / n) | 0, c = k % n;
      for (const [dr, dc] of DIRS) {
        const rr = r + dr, cc = c + dc, j = rr * n + cc;
        if (rr >= 0 && cc >= 0 && rr < n && cc < n && !seen.has(j) && grid[j] === v) { seen.add(j); st.push(j); }
      }
    }
    return [...seen];
  }
  /** Merges after a placement until the board is still. Mutates grid and returns the steps (for the animation) and the
      points: { steps: [{ kind: 'merge', at, from, v } | { kind: 'star', at, from, cleared }], gained, chain, stars, top }. */
  function resolve(grid, n, placed, need) {
    const steps = [];
    let gained = 0, chain = 0, stars = 0, top = 0;
    let queue = placed.slice();
    while (queue.length) {
      const next = [];
      for (const at of queue) {
        const v = grid[at];
        if (!v || v === ROCK) continue;
        const g = group(grid, n, at);
        if (g.length < need) continue;
        chain++;
        if (v === 6) {
          // a star: the sixes go, and so does everything in the 3×3 around it (stones too)
          g.forEach((k) => { grid[k] = 0; });
          const r = (at / n) | 0, c = at % n, cleared = [];
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            const rr = r + dr, cc = c + dc, k = rr * n + cc;
            if (rr >= 0 && cc >= 0 && rr < n && cc < n && grid[k]) { cleared.push([k, grid[k]]); grid[k] = 0; }
          }
          stars++;
          gained += (300 + cleared.length * 20) * chain;
          steps.push({ kind: 'star', at, from: g, cleared });
        } else {
          g.forEach((k) => { if (k !== at) grid[k] = 0; });
          grid[at] = v + 1;
          top = Math.max(top, v + 1);
          gained += (v + 1) * 10 * g.length * chain;
          steps.push({ kind: 'merge', at, from: g.filter((k) => k !== at), v: v + 1 });
          next.push(at); // the new die may merge again
        }
      }
      queue = next;
    }
    return { steps, gained, chain, stars, top };
  }
  /** Piece k of a round: drawn from the k-th part of the stream, so the same seed always gives the same dice. */
  function drawPiece(rng, top, pairs) {
    const val = () => {
      // lower values come more often: weight top - v + 2 (top 3: 4, 3, 2 out of 9)
      let tot = 0;
      for (let v = 1; v <= top; v++) tot += top - v + 2;
      let x = rng() * tot;
      for (let v = 1; v <= top; v++) { x -= top - v + 2; if (x < 0) return v; }
      return 1;
    };
    const pair = rng() < pairs;
    const a = val(), b = val();
    return { a, b: pair ? b : 0, o: 0 };
  }

  /* ---------- levels ----------
     Goals: make a die of a value, set off stars, or reach a score, on boards with stones from world two on. Stars for
     the fewest pieces: par is what a careful player needs (measured with a bot that looks one piece ahead). */
  const LV = [
    // [goal, target, stones, highest new die, pairs %, par]
    ['make', 4, 0, 3, 0, 12], ['make', 4, 0, 3, 20, 10], ['score', 600, 0, 3, 30, 18], ['make', 5, 0, 3, 0, 40], ['make', 5, 0, 3, 30, 32],
    ['score', 1500, 0, 3, 35, 30], ['make', 5, 0, 4, 35, 16], ['score', 2500, 0, 4, 35, 42], ['make', 6, 0, 4, 35, 48], ['make', 6, 0, 5, 40, 26],
    ['make', 4, 2, 3, 30, 10], ['make', 5, 2, 3, 30, 32], ['score', 1500, 3, 3, 30, 33], ['make', 5, 3, 4, 35, 16], ['score', 2500, 3, 4, 35, 42],
    ['make', 5, 4, 3, 35, 30], ['make', 6, 3, 4, 35, 48], ['score', 3000, 4, 4, 35, 48], ['make', 6, 3, 5, 40, 25], ['score', 3500, 3, 4, 40, 52],
    ['star', 1, 0, 5, 40, 50], ['score', 5000, 2, 4, 35, 68], ['star', 1, 2, 5, 40, 50], ['make', 6, 5, 5, 40, 28], ['score', 6000, 0, 5, 40, 68],
    ['star', 1, 3, 5, 40, 52], ['score', 7000, 2, 5, 40, 72], ['star', 2, 0, 5, 40, 90], ['score', 8000, 2, 5, 40, 90], ['star', 2, 2, 5, 40, 95],
  ];
  function levelCfg(o, par) {
    const what = o.goal === 'make' ? T('Make a ' + o.target, 'Maak een ' + o.target)
      : o.goal === 'star' ? (o.target === 1 ? T('Set off a star', 'Laat een ster ontploffen') : T('Set off ' + o.target + ' stars', 'Laat ' + o.target + ' sterren ontploffen'))
        : T('Score ' + App.fmtNum(o.target), 'Scoor ' + App.fmtNum(o.target));
    const p2 = Math.round(par * 1.4);
    return {
      options: o,
      goal: what + (o.rocks ? T(' · ' + o.rocks + ' stones', ' · ' + o.rocks + ' stenen') : ''),
      stars: (r) => { const u = (r.data && r.data.used) || 1e9; return u <= par ? 3 : u <= p2 ? 2 : 1; },
      starsText: T('Stars: 3★ with ' + par + ' pieces or fewer · 2★ with ' + p2 + ' or fewer', 'Sterren: 3★ met ' + par + ' stukken of minder · 2★ met ' + p2 + ' of minder'),
    };
  }
  function diceLevel(n) {
    const [goal, target, rocks, top, pairs, par] = LV[n - 1] || LV[0];
    return levelCfg({ goal, target, rocks, top, pairs }, par);
  }
  /** Endless level k: a score, a 6 and a star in turn, with more stones and a higher score, both towards a limit. */
  function diceEndless(k) {
    const G = App.levels, kind = G.cycle(k, ['score', 'make', 'score', 'star']);
    const rocks = Math.round(G.grow(k, 2, 6, 30));
    const o = { goal: kind, target: kind === 'make' ? 6 : kind === 'star' ? 1 : Math.round(G.grow(k, 6000, 12000, 30) / 500) * 500, rocks, top: 5, pairs: 40 };
    const par = kind === 'score' ? Math.round(o.target / 80) : kind === 'make' ? 30 : 55;
    return levelCfg(o, par);
  }

  const TUNE = [
    { key: 'size', name: T('Board size', 'Bordgrootte'), min: 4, max: 7, step: 1, def: 5, restart: true, fmt: (v) => v + '×' + v },
    { key: 'need', name: T('Dice to merge', 'Dobbelstenen om samen te voegen'), desc: T('How many touching dice with the same pips merge.', 'Hoeveel aanrakende dobbelstenen met dezelfde ogen samengaan.'), min: 2, max: 4, step: 1, def: 3, restart: true },
    { key: 'top', name: T('Highest new die', 'Hoogste nieuwe steen'), desc: T('The most pips a new die can have.', 'Het hoogste aantal ogen dat een nieuwe steen kan hebben.'), min: 2, max: 5, step: 1, def: 3, restart: true },
    { key: 'pairs', name: T('Pairs', 'Paren'), desc: T('How often you get two dice at once.', 'Hoe vaak je twee stenen tegelijk krijgt.'), min: 0, max: 0.8, step: 0.05, def: 0.3, restart: true, fmt: (v) => Math.round(v * 100) + '%' },
  ];

  /* faces: colour per value (the pips carry the meaning) and pip places on a 3×3 grid */
  const FACE = ['', '#FBF6EA', '#F2C641', '#EE8E33', '#E0679A', '#3A78C9', '#7B5CC8'];
  const PIPS = { 1: [5], 2: [3, 7], 3: [3, 5, 7], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  const STAR = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3l5 10.6 11.6 1.5-8.5 8 2.2 11.5L20 29l-10.3 5.6 2.2-11.5-8.5-8L15 13.6z" fill="#F2C641" stroke="#231F2A" stroke-width="2.4" stroke-linejoin="round"/><path d="M15 16.5l2.4-1.2" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>';

  const css = `
  .dt-wrap { width: min(100%, 420px); display: flex; flex-direction: column; gap: 12px; align-items: center; }
  .dt-board { --dt-sh: var(--ill-shadow); position: relative; width: 100%; aspect-ratio: 1; box-sizing: border-box; padding: clamp(6px, 2vw, 10px); border-radius: 18px; border: 2px solid var(--ill-ink);
    background: radial-gradient(120% 90% at 50% 0%, color-mix(in srgb, var(--p-felt) 70%, #fff) 0%, var(--p-felt) 65%, var(--p-felt-d) 100%); box-shadow: 0 4px 0 var(--dt-sh), inset 0 -4px 0 rgba(0, 0, 0, .25); touch-action: manipulation; }
  [data-theme="dark"] .dt-board { --dt-sh: rgba(0, 0, 0, .6); }
  .dt-grid { display: grid; gap: clamp(3px, 1vw, 6px); width: 100%; height: 100%; }
  .dt-c { position: relative; border: 0; padding: 0; margin: 0; border-radius: 22%; background: rgba(255, 255, 255, .09); box-shadow: inset 0 2px 0 rgba(0, 0, 0, .22); cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .dt-c:focus-visible { outline: 3px solid var(--p-yellow); outline-offset: 1px; }
  .dt-c.gh { background: rgba(255, 255, 255, .24); }
  .dt-c.gh .dt-die { opacity: .55; }
  .dt-c.gh.hit { box-shadow: inset 0 0 0 3px var(--p-yellow); }
  .dt-c.no { background: rgba(214, 69, 61, .35); }
  .dt-die { position: absolute; inset: 7%; box-sizing: border-box; border-radius: 24%; border: 2px solid var(--ill-ink); background: var(--dc); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .18);
    display: grid; grid-template: repeat(3, 1fr) / repeat(3, 1fr); padding: 13%; pointer-events: none; }
  .dt-die::before { content: ""; position: absolute; left: 14%; top: 9%; width: 26%; height: 10%; border-radius: 99px; background: rgba(255, 255, 255, .6); }
  .dt-die i { width: 70%; aspect-ratio: 1; border-radius: 50%; background: var(--pc, #231F2A); place-self: center; }
  .dt-die.light { --pc: #FBF6EA; }
  .dt-die.star { background: none; border: 0; box-shadow: none; padding: 0; }
  .dt-die.star::before { display: none; }
  .dt-die.star svg { width: 100%; height: 100%; }
  .dt-die.rock { background: #8C8496; box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .28), inset 0 3px 0 rgba(255, 255, 255, .2); }
  .dt-die.rock::after { content: ""; position: absolute; left: 30%; top: 30%; width: 40%; height: 34%; border-left: 2px solid rgba(35, 31, 42, .55); border-bottom: 2px solid rgba(35, 31, 42, .55); transform: skewX(-18deg); }
  .dt-c.new .dt-die { animation: pop .22s var(--ease); }
  .dt-c.up .dt-die { animation: dt-up .34s var(--ease); }
  .dt-c.suck .dt-die { animation: dt-suck .24s ease-in forwards; }
  .dt-c.boom .dt-die { animation: dt-boom .32s ease-in forwards; }
  @keyframes dt-up { 0% { transform: scale(.6); filter: brightness(1.6); } 60% { transform: scale(1.18); } 100% { transform: none; } }
  @keyframes dt-suck { to { transform: translate(calc(var(--dx) * 110%), calc(var(--dy) * 110%)) scale(.4); opacity: 0; } }
  @keyframes dt-boom { 0% { transform: scale(1); filter: brightness(1.8); } 100% { transform: scale(.1) rotate(40deg); opacity: 0; } }
  .dt-fx { position: absolute; left: 50%; top: 42%; transform: translate(-50%, -50%); pointer-events: none; z-index: 3; font: 850 clamp(20px, 6.5vw, 30px) var(--round); color: var(--p-yellow); white-space: nowrap;
    text-shadow: 0 3px 0 var(--ill-ink), 2px 0 0 var(--ill-ink), -2px 0 0 var(--ill-ink), 0 -2px 0 var(--ill-ink); animation: dt-rise .9s ease-out forwards; }
  @keyframes dt-rise { 0% { opacity: 0; transform: translate(-50%, -30%) scale(.6); } 20% { opacity: 1; transform: translate(-50%, -50%) scale(1.1); } 100% { opacity: 0; transform: translate(-50%, -140%); } }
  .dt-tray { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 10px; width: 100%; }
  .dt-now { justify-self: center; display: grid; place-items: center; width: 128px; height: 128px; border-radius: 16px; border: 2px solid var(--edge); background: var(--surface); box-shadow: 0 3px 0 var(--edge); cursor: pointer; padding: 0; color: var(--ink); }
  .dt-now:active { transform: translateY(3px); box-shadow: none; }
  .dt-now:focus-visible { outline: 3px solid var(--p-yellow); outline-offset: 2px; }
  .dt-piece { display: grid; gap: 4px; }
  .dt-piece .dt-slot { position: relative; width: var(--s, 50px); height: var(--s, 50px); }
  .dt-piece .dt-die { inset: 0; }
  .dt-side { display: flex; flex-direction: column; align-items: center; gap: 4px; font: 750 12.5px var(--round); color: var(--muted); }
  .dt-next { display: grid; place-items: center; width: 76px; height: 76px; border-radius: 14px; border: 2px dashed var(--line-2); background: var(--surface-2); }
  .dt-goal { font: 800 14px var(--round); color: var(--ink); text-align: center; }
  .dt-hint { font-size: 12.5px; color: var(--muted); text-align: center; }
  @media (prefers-reduced-motion: reduce) { .dt-c .dt-die { animation: none !important; } .dt-fx { animation: none; opacity: 0; } }
  `;

  /** A die (1-6), a star or a stone as a DOM element. */
  function dieEl(h, v) {
    if (v === 'star') return h('span', { class: 'dt-die star', html: STAR });
    if (v === ROCK) return h('span', { class: 'dt-die rock' });
    const el = h('span', { class: 'dt-die' + (v >= 5 ? ' light' : ''), style: { '--dc': FACE[v] } });
    PIPS[v].forEach((p) => el.appendChild(h('i', { style: { gridArea: Math.ceil(p / 3) + ' / ' + (((p - 1) % 3) + 1) } })));
    return el;
  }
  const valueName = (v) => (v === ROCK ? T('stone', 'steen') : T('die ' + v, 'steen ' + v));

  const pip = (x, y, f) => `<circle cx="${x}" cy="${y}" r="1.9" fill="${f || '#231F2A'}"/>`;
  const O = 'stroke="#231F2A" stroke-width="2" stroke-linejoin="round"';
  const art = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#3A78C9" ${O}/>` +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
    '<ellipse cx="24" cy="41.5" rx="17" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
    `<rect x="5" y="26" width="13" height="13" rx="3.2" fill="#C99A1E" ${O}/><rect x="5" y="24" width="13" height="13" rx="3.2" fill="#F2C641" ${O}/>` + pip(8.6, 27.6) + pip(14.4, 33.4) + pip(11.5, 30.5) +
    `<rect x="17.5" y="26" width="13" height="13" rx="3.2" fill="#C99A1E" ${O}/><rect x="17.5" y="24" width="13" height="13" rx="3.2" fill="#F2C641" ${O}/>` + pip(21.1, 27.6) + pip(26.9, 33.4) + pip(24, 30.5) +
    `<rect x="30" y="26" width="13" height="13" rx="3.2" fill="#C99A1E" ${O}/><rect x="30" y="24" width="13" height="13" rx="3.2" fill="#F2C641" ${O}/>` + pip(33.6, 27.6) + pip(39.4, 33.4) + pip(36.5, 30.5) +
    `<g transform="rotate(-8 24 12)"><rect x="16" y="6.5" width="16" height="16" rx="3.8" fill="#B5527F" ${O}/><rect x="16" y="4.5" width="16" height="16" rx="3.8" fill="#E0679A" ${O}/>` +
    pip(20.2, 8.7) + pip(27.8, 8.7) + pip(20.2, 16.3) + pip(27.8, 16.3) + '<path d="M18.6 6.6h3.4" stroke="rgba(255,255,255,.8)" stroke-width="1.4" stroke-linecap="round"/></g>' +
    '<path d="M11.5 21.5l3.5-3M36.5 21.5l-3.5-3" fill="none" stroke="#FBF6EA" stroke-width="1.8" stroke-linecap="round"/>';

  App.diceTrioRules = { cellsOf, fitsAnywhere, group, resolve, drawPiece, ROCK };

  App.register({
    id: 'dice-trio',
    name: T('Dice Trio', 'Dobbeltrio'),
    cat: 'puzzle',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Put dice on the board: three alike merge into a higher die, three sixes make a star.', 'Zet dobbelstenen op het bord: drie gelijke worden één hogere, drie zessen worden een ster.'),
    tags: 'dice merge dobbelstenen samenvoegen drie puzzle pips ogen',
    icon: '<rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/><rect x="8" y="3" width="8" height="8" rx="2"/><circle cx="7" cy="17" r=".9"/><circle cx="17" cy="17" r=".9"/><circle cx="10.5" cy="5.5" r=".9"/><circle cx="13.5" cy="8.5" r=".9"/>',
    art,
    score: { unit: 'points', better: 'max' },
    daily: true,
    tune: TUNE,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v != null ? T('Best ', 'Record ') + App.fmtNum(v) : null; },
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a square', 'Kies een vakje') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a square, then tap it again', 'Tik op een vakje en tik er nog eens op'), do: T('Put the dice there', 'Zet de stenen daar neer') },
      { keys: ['R', 'X'], pad: 'X', touch: T('Tap the piece', 'Tik op het stuk'), do: T('Turn a pair', 'Draai een paar') },
    ],
    help: T(`<p>Put the die you get on an empty square. When <b>three or more</b> dice with the same pips touch (up, down, left or right), they merge into <b>one die with one pip more</b>, on the square you just filled. A new die can set off the next merge: a chain scores more.</p>
      <p>Sometimes you get <b>two dice at once</b>. Tap the piece (or press R) to turn it before you put it down.</p>
      <p>Three <b>sixes</b> make a <b>star</b> that clears the 3×3 area around it. The game is over when the piece no longer fits anywhere. The next piece is shown beside it, so you can plan ahead.</p>
      <h3>Levels</h3><p>Make a die of a value, set off stars or reach a score. Grey <b>stones</b> take up room until a star clears them. The fewer pieces you need, the more stars.</p>`,
    `<p>Zet de dobbelsteen die je krijgt op een leeg vakje. Raken <b>drie of meer</b> stenen met dezelfde ogen elkaar (boven, onder, links of rechts), dan worden ze <b>één steen met één oog meer</b>, op het vakje dat je net vulde. Een nieuwe steen kan weer samengaan: een ketting scoort meer.</p>
      <p>Soms krijg je <b>twee stenen tegelijk</b>. Tik op het stuk (of druk op R) om het te draaien voordat je het neerzet.</p>
      <p>Drie <b>zessen</b> worden een <b>ster</b> die het 3×3-gebied eromheen leegmaakt. Het spel is voorbij als het stuk nergens meer past. Het volgende stuk staat ernaast, zodat je vooruit kunt denken.</p>
      <h3>Levels</h3><p>Maak een steen met een bepaald aantal ogen, laat sterren ontploffen of haal een score. Grijze <b>stenen</b> nemen ruimte in tot een ster ze wegblaast. Hoe minder stukken je nodig hebt, hoe meer sterren.</p>`),
    levels: {
      count: LV.length,
      get: diceLevel,
      endless: (k) => diceEndless(k),
      worlds: [[T('First rolls', 'Eerste worpen'), 1], [T('Stony ground', 'Stenige grond'), 11], [T('Starlight', 'Sterrenlicht'), 21]],
    },
    achievements: [
      { id: 'six', name: T('Full house', 'Volle zes'), desc: T('Make a 6.', 'Maak een 6.'), icon: 'star', test: (e) => e.data && e.data.top >= 6 },
      { id: 'star', name: T('Supernova', 'Supernova'), desc: T('Set off a star.', 'Laat een ster ontploffen.'), icon: 'bolt', test: (e) => e.data && e.data.stars > 0 },
      { id: 'chain3', name: T('Domino effect', 'Domino-effect'), desc: T('Merge three times with one piece.', 'Voeg drie keer samen met één stuk.'), icon: 'flame', test: (e) => e.data && e.data.maxChain >= 3 },
      { id: 'p15000', name: T('High roller', 'Grote gokker'), desc: T('Score 15,000 points in one game.', 'Scoor 15.000 punten in één potje.'), icon: 'crown', test: (e) => e.mode !== 'level' && e.score >= 15000 },
    ],
    tutorial: {
      seed: 11,
      steps: [
        { target: '.dt-board', text: T('Three or more touching dice with the same pips merge into one die with one pip more.', 'Drie of meer aanrakende stenen met dezelfde ogen worden één steen met één oog meer.') },
        { target: '.dt-tray', text: T('This is your piece, and beside it the next one. Tap a pair to turn it.', 'Dit is je stuk, met het volgende ernaast. Tik op een paar om het te draaien.') },
        { target: '.dt-board', waitFor: 'place', text: T('Tap an empty square to see where the piece lands, and tap it again to put it down.', 'Tik op een leeg vakje om te zien waar het stuk komt, en tik er nog eens op om het neer te zetten.') },
        { text: T('Keep going! Three sixes make a star that clears the area around it. The game ends when nothing fits.', 'Ga zo door! Drie zessen worden een ster die het gebied eromheen leegmaakt. Het spel stopt als niets meer past.') },
      ],
    },
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const N = lvl ? 5 : ctx.tune('size');
      const NEED = lvl ? 3 : ctx.tune('need');
      const L = lvl ? { goal: ctx.option('goal', 'make'), target: +ctx.option('target', 4), rocks: +ctx.option('rocks', 0) } : null;
      const TOP = lvl ? Math.max(2, Math.min(5, +ctx.option('top', 3))) : ctx.tune('top');
      const PAIRS = lvl ? Math.max(0, Math.min(0.8, +ctx.option('pairs', 30) / 100)) : ctx.tune('pairs');

      // the piece stream: piece k always comes from the k-th draws, whatever happened before
      const stream = [];
      const piece = (k) => { while (stream.length <= k) stream.push(drawPiece(ctx.rng.next, TOP, PAIRS)); return Object.assign({}, stream[k]); };
      let st = lvl ? null : ctx.load();
      const fresh = !st || !Array.isArray(st.grid) || st.grid.length !== N * N;
      if (fresh) st = { grid: Array(N * N).fill(0), k: 0, o: 0, score: 0, stars: 0, top: 0, maxChain: 0, merges: 0 };
      if (fresh && L && L.rocks) {
        // stones on squares from the level's fixed rng, never two side by side, so the board stays open
        const order = ctx.shuffle(ctx.range(N * N));
        let put = 0;
        for (const i of order) {
          if (put >= L.rocks) break;
          const r = (i / N) | 0, c = i % N;
          if ([[0, 1], [1, 0], [0, -1], [-1, 0]].some(([dr, dc]) => { const rr = r + dr, cc = c + dc; return rr >= 0 && cc >= 0 && rr < N && cc < N && st.grid[rr * N + cc]; })) continue;
          st.grid[i] = ROCK; put++;
        }
      }
      let cur = piece(st.k);
      cur.o = st.o || 0;
      const best = lvl ? 0 : ctx.best('score') || 0;
      let over = false, busy = false, ghost = -1;

      const goalLabel = L && L.goal === 'star' ? T('Stars', 'Sterren') : T('Goal', 'Doel');
      const bar = ctx.bar([
        { key: 's', label: 'Score', value: 0, hl: true },
        lvl ? { key: 'g', label: goalLabel, value: '' } : { key: 'b', label: T('Best', 'Record'), value: best ? App.fmtNum(best) : '–' },
        { key: 'p', label: T('Pieces', 'Stukken'), value: 0 },
      ]);
      const cells = ctx.range(N * N).map((i) => h('button', { type: 'button', class: 'dt-c', 'data-i': i }));
      const grid = h('div', { class: 'dt-grid', style: { gridTemplateColumns: `repeat(${N}, 1fr)`, gridTemplateRows: `repeat(${N}, 1fr)` } }, cells);
      const board = h('div', { class: 'dt-board', role: 'group', 'aria-label': T('Board', 'Speelbord') }, grid);
      const nowBtn = h('button', { type: 'button', class: 'dt-now' });
      const nextBox = h('div', { class: 'dt-next', 'aria-hidden': 'true' });
      const turnBtn = ctx.btn(T('Turn', 'Draai'), () => turn(), 'ghost', 'restart');
      const tray = h('div', { class: 'dt-tray' },
        h('div', { class: 'dt-side' }, turnBtn),
        nowBtn,
        h('div', { class: 'dt-side' }, nextBox, T('Next', 'Volgende')));
      const status = h('div', { class: 'dt-hint', 'aria-live': 'polite' });
      const goalEl = L ? h('div', { class: 'dt-goal' }, T('Goal: ', 'Doel: ') + diceGoalText()) : null;
      const newBtn = lvl ? ctx.btn(T('Start over', 'Opnieuw'), () => { if (!over) ctx.restart(); }, 'ghost', 'restart')
        : ctx.btn(T('New game', 'Nieuw spel'), () => { if (st.score && !over) end(T('Stopped', 'Gestopt')); else { ctx.clearSave(); ctx.restart(); } }, 'ghost', 'restart');
      root.append(bar, h('div', { class: 'dt-wrap' }, goalEl, board, tray, status, h('div', { class: 'g-row' }, newBtn)));

      function diceGoalText() {
        return L.goal === 'make' ? T('make a die with ' + L.target + ' pips', 'maak een steen met ' + L.target + ' ogen')
          : L.goal === 'star' ? (L.target === 1 ? T('set off a star', 'laat een ster ontploffen') : T('set off ' + L.target + ' stars', 'laat ' + L.target + ' sterren ontploffen'))
            : T('score ' + App.fmtNum(L.target) + ' points', 'scoor ' + App.fmtNum(L.target) + ' punten');
      }
      const goalDone = () => (L.goal === 'make' ? st.top >= L.target : L.goal === 'star' ? st.stars >= L.target : st.score >= L.target);
      const goalProgress = () => (L.goal === 'make' ? (st.top || '–') + '/' + L.target : L.goal === 'star' ? st.stars + '/' + L.target : App.fmtNum(Math.min(st.score, L.target)));

      function pieceEl(p, size) {
        const two = !!p.b;
        const [dr, dc] = DIRS[p.o || 0];
        const cols = two && dc ? 2 : 1, rows = two && dr ? 2 : 1;
        const el = h('div', { class: 'dt-piece', style: { gridTemplateColumns: `repeat(${cols}, auto)`, '--s': size + 'px' } });
        const slots = ctx.range(cols * rows).map(() => h('span', { class: 'dt-slot' }));
        // the anchor (a) and the second die (b) in their places for this turn
        const ai = (dr < 0 ? 1 : 0) * cols + (dc < 0 ? 1 : 0);
        slots[ai].appendChild(dieEl(h, p.a));
        if (two) slots[Math.max(0, dr) * cols + Math.max(0, dc)].appendChild(dieEl(h, p.b));
        el.append(...slots);
        return el;
      }
      const pieceName = (p) => (p.b ? T('pair ' + p.a + ' and ' + p.b, 'paar ' + p.a + ' en ' + p.b) : T('die ' + p.a, 'steen ' + p.a));

      function renderBoard() {
        cells.forEach((el, i) => {
          const v = st.grid[i];
          el.className = 'dt-c';
          el.replaceChildren(v ? dieEl(h, v) : '');
          const r = (i / N) | 0, c = i % N;
          el.setAttribute('aria-label', T('Row ' + (r + 1) + ', column ' + (c + 1), 'Rij ' + (r + 1) + ', kolom ' + (c + 1)) + ': ' + (v ? valueName(v) : T('empty', 'leeg')));
        });
        ghost = -1;
      }
      function renderTray() {
        nowBtn.replaceChildren(pieceEl(cur, cur.b ? 50 : 62));
        nowBtn.setAttribute('aria-label', T('Your piece: ', 'Je stuk: ') + pieceName(cur) + (cur.b ? T('. Tap to turn it.', '. Tik om te draaien.') : ''));
        const nx = piece(st.k + 1);
        nextBox.replaceChildren(pieceEl(nx, nx.b ? 26 : 34));
        turnBtn.disabled = !cur.b || over;
      }
      function update() {
        bar.set('s', App.fmtNum(st.score));
        bar.set('p', st.k);
        if (lvl) bar.set('g', goalProgress());
        else if (st.score > best && best) bar.set('b', App.fmtNum(st.score));
      }

      function clearGhost() {
        cells.forEach((el, i) => { if (el.classList.contains('gh')) { el.classList.remove('gh', 'hit'); if (!st.grid[i]) el.replaceChildren(''); } el.classList.remove('no'); });
        ghost = -1;
      }
      function showGhost(i) {
        clearGhost();
        if (over || busy || i < 0) return;
        ghost = i;
        const r = (i / N) | 0, c = i % N;
        const cs = cellsOf(st.grid, N, cur, r, c);
        if (!cs) { if (!st.grid[i]) cells[i].classList.add('no'); return; }
        // show what would merge: light up the squares of a group that reaches the size
        const g = st.grid.slice();
        cs.forEach(([k, v]) => { g[k] = v; });
        const hit = new Set();
        cs.forEach(([k]) => { const gr = group(g, N, k); if (gr.length >= NEED) gr.forEach((x) => hit.add(x)); });
        cs.forEach(([k, v]) => { cells[k].classList.add('gh'); cells[k].replaceChildren(dieEl(h, v)); });
        hit.forEach((k) => cells[k].classList.add('gh', 'hit'));
      }

      function turn() {
        if (!cur.b || over || busy) return;
        cur.o = (cur.o + 1) % 4;
        st.o = cur.o;
        ctx.sfx.tap();
        renderTray();
        if (ghost >= 0) showGhost(ghost);
        ctx.tutorialStep('turn');
      }

      const wait = (ms) => new Promise((res) => ctx.timeout(res, App.reducedMotion() ? Math.min(ms, 40) : ms));
      async function place(i) {
        if (over || busy) return false;
        const r = (i / N) | 0, c = i % N;
        const cs = cellsOf(st.grid, N, cur, r, c);
        if (!cs) { ctx.sfx.soft(); cells[i].animate([{ transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }], { duration: 150 }); return false; }
        busy = true;
        clearGhost();
        cs.forEach(([k, v]) => { st.grid[k] = v; });
        st.k++; st.score += cs.length;
        renderBoard();
        cs.forEach(([k]) => cells[k].classList.add('new'));
        ctx.tone(330 + cur.a * 40, 0.05, 'sine', 0.04);
        ctx.tutorialStep('place');
        cur = piece(st.k); st.o = 0;
        renderTray(); update();
        // merges, shown one step at a time
        const res = resolve(st.grid, N, cs.map(([k]) => k), NEED);
        if (res.steps.length) {
          // what is on screen: the board as it was before the merges, then each step played on it
          const shown = beforeMerges(res.steps);
          let chain = 0;
          for (const s of res.steps) {
            chain++;
            await wait(150);
            s.from.forEach((k) => {
              const el = cells[k], dr = ((s.at / N) | 0) - ((k / N) | 0), dc = (s.at % N) - (k % N);
              el.style.setProperty('--dx', dc); el.style.setProperty('--dy', dr);
              el.classList.add('suck');
            });
            if (s.kind === 'star') s.cleared.forEach(([k]) => { cells[k].classList.add('boom'); });
            ctx.tone(s.kind === 'star' ? 220 : 440 + chain * 90 + (s.v || 0) * 30, s.kind === 'star' ? 0.25 : 0.09, s.kind === 'star' ? 'sawtooth' : 'triangle', 0.06);
            if (s.kind === 'star') ctx.vibrate([20, 30, 20]); else ctx.vibrate(12);
            await wait(230);
            s.from.forEach((k) => { shown[k] = 0; });
            if (s.kind === 'star') { s.cleared.forEach(([k]) => { shown[k] = 0; }); shown[s.at] = 0; } else shown[s.at] = s.v;
            cells.forEach((el, k) => { el.className = 'dt-c'; el.replaceChildren(shown[k] ? dieEl(h, shown[k]) : ''); });
            if (s.kind === 'star') { cells[s.at].replaceChildren(dieEl(h, 'star')); cells[s.at].classList.add('boom'); }
            else cells[s.at].classList.add('up');
          }
          st.score += res.gained;
          st.stars += res.stars; st.top = Math.max(st.top, res.top); st.merges += res.steps.length; st.maxChain = Math.max(st.maxChain, res.chain);
          const fx = h('div', { class: 'dt-fx' }, (res.stars ? T('Star! ', 'Ster! ') : res.chain > 1 ? T('Chain ×' + res.chain + ' ', 'Ketting ×' + res.chain + ' ') : '') + '+' + App.fmtNum(res.gained));
          board.appendChild(fx);
          ctx.timeout(() => fx.remove(), 950);
          await wait(200);
        }
        renderBoard(); update();
        busy = false;
        if (L && goalDone()) { over = true; ctx.timeout(() => end(T('Goal reached', 'Doel gehaald'), true), 450); return true; }
        if (!fitsAnywhere(st.grid, N, cur)) { over = true; if (!lvl) ctx.save(st); ctx.timeout(() => end(T('No room left', 'Geen ruimte meer'), false), 600); return true; }
        if (!lvl) ctx.save(st);
        status.textContent = '';
        return true;
      }
      /** The grid as it was right after the dice were put down, before the merges of these steps. */
      function beforeMerges(steps) {
        const g = st.grid.slice();
        for (let s = steps.length - 1; s >= 0; s--) {
          const step = steps[s];
          if (step.kind === 'star') { step.cleared.forEach(([k, v]) => { g[k] = v; }); step.from.forEach((k) => { g[k] = 6; }); g[step.at] = 6; }
          else { g[step.at] = step.v - 1; step.from.forEach((k) => { g[k] = step.v - 1; }); }
        }
        return g;
      }

      function end(title, won) {
        over = true;
        renderTray();
        const data = { top: st.top, stars: st.stars, maxChain: st.maxChain, merges: st.merges, used: st.k };
        if (lvl) {
          if (!won) ctx.sfx.lose();
          ctx.finish({
            win: !!won, score: st.score, data, title,
            text: won ? T('You did it with ' + st.k + (st.k === 1 ? ' piece.' : ' pieces.'), 'Gelukt met ' + st.k + (st.k === 1 ? ' stuk.' : ' stukken.')) : T('Goal: ', 'Doel: ') + diceGoalText() + '.',
            stats: [['Score', App.fmtNum(st.score)], [T('Highest die', 'Hoogste steen'), st.top || '–'], [T('Pieces', 'Stukken'), st.k]],
          });
          return;
        }
        ctx.clearSave();
        ctx.setBest('score', st.score, 'max');
        if (title !== T('Stopped', 'Gestopt')) ctx.sfx.lose();
        ctx.finish({
          win: st.score > 0 ? true : undefined, score: st.score, data,
          title: st.score > best && best ? T('New best', 'Nieuw record') : title,
          text: st.stars ? T('You set off ' + st.stars + (st.stars === 1 ? ' star.' : ' stars.'), 'Je liet ' + st.stars + (st.stars === 1 ? ' ster' : ' sterren') + ' ontploffen.')
            : T('Your highest die: ' + (st.top || '–') + '.', 'Je hoogste steen: ' + (st.top || '–') + '.'),
          stats: [['Score', App.fmtNum(st.score)], [T('Highest die', 'Hoogste steen'), st.top || '–'], [T('Merges', 'Samengevoegd'), st.merges]],
        });
      }

      // input: on a touch screen the first tap shows where the piece goes and the second puts it there; a mouse shows
      // that while hovering and places on click
      let lastType = 'mouse';
      ctx.on(grid, 'pointerdown', (e) => { lastType = e.pointerType || 'mouse'; });
      ctx.on(grid, 'pointermove', (e) => {
        if (e.pointerType !== 'mouse' || busy || over) return;
        const el = e.target.closest('.dt-c');
        if (el && +el.dataset.i !== ghost) showGhost(+el.dataset.i);
      });
      ctx.on(grid, 'pointerleave', (e) => { if (e.pointerType === 'mouse') clearGhost(); });
      ctx.on(grid, 'click', (e) => {
        const el = e.target.closest('.dt-c');
        if (!el || busy || over) return;
        const i = +el.dataset.i;
        if (lastType !== 'mouse' && ghost !== i) { showGhost(i); ctx.sfx.tap(); return; }
        place(i);
      });
      ctx.on(nowBtn, 'click', turn);
      ctx.input.grid(grid, '.dt-c', {
        cols: N,
        onMove: (el) => showGhost(+el.dataset.i),
        activate: (el) => place(+el.dataset.i),
        secondary: () => turn(),
      });
      ctx.keys((e) => { if (e.key === 'r' || e.key === 'R') { e.preventDefault(); turn(); } });

      renderBoard(); renderTray(); update();
      status.textContent = T('Tap a square to see where the piece lands, then tap it again.', 'Tik op een vakje om te zien waar het stuk komt, en tik er dan nog eens op.');
      if (!fitsAnywhere(st.grid, N, cur)) { over = true; ctx.timeout(() => end(T('No room left', 'Geen ruimte meer'), false), 300); }
    },
  });
})(window.App);
