/* Dots and boxes for 2 to 4 players. Whoever closes a box goes again. */
(function () {
  const T = App.T;
  /* Lines: first the horizontal ones ((n+1) rows × n), then the vertical ones (n rows × (n+1)).
     Box k = r*n + c has top h(r,c), bottom h(r+1,c), left v(r,c), right v(r,c+1). */
  const geo = (n) => {
    const H = (n + 1) * n, L = H + n * (n + 1);
    const hl = (r, c) => r * n + c, vl = (r, c) => H + r * (n + 1) + c;
    const boxLines = [], lineBoxes = Array.from({ length: L }, () => []);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const ls = [hl(r, c), hl(r + 1, c), vl(r, c), vl(r, c + 1)];
      boxLines.push(ls);
      ls.forEach((l) => lineBoxes[l].push(r * n + c));
    }
    return { n, H, L, boxLines, lineBoxes };
  };
  const GEO = {};
  const G = (n) => GEO[n] || (GEO[n] = geo(n));
  const sides = (s, g, k) => g.boxLines[k].reduce((a, l) => a + (s.lines[l] != null ? 1 : 0), 0);

  const valOf = (s, k) => (s.val ? s.val[k] : 1);
  const RULES = ['normal', 'gold', 'noextra'];

  /* Sandbox values (tune, docs/game-contract.md). The rules are pure, so setup uses them (the golden boxes) and copies
     the computer's into the state (s.tn); a state without them (At your pace replays, older saves) plays with the defaults. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'gold', name: T('Golden box value', 'Waarde gouden vakje'), desc: T('Points for a golden box (with Golden boxes).', 'Punten voor een gouden vakje (bij Gouden vakjes).'), min: 2, max: 10, step: 1, def: 3, restart: true },
    { key: 'golds', name: T('Number of golden boxes', 'Aantal gouden vakjes'), desc: T('With Golden boxes. They never lie side by side, so there is a limit.', 'Bij Gouden vakjes. Ze liggen nooit naast elkaar, dus er is een grens.'), min: 0.5, max: 3, step: 0.25, def: 1, restart: true, fmt: pct(1) },
    { key: 'err', name: T('Computer mistakes', 'Fouten van de computer'), desc: T('How often the computer plays a careless move. Above 100% even the hard computer slips up.', 'Hoe vaak de computer een slordige zet doet. Boven 100% vergist zelfs de moeilijke computer zich.'), min: 0, max: 2.5, step: 0.1, def: 1, restart: true, fmt: pct(1) },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));

  const rules = {
    setup: (rng, o, np) => {
      const n = [3, 4, 5, 6, 7].includes(+(o && o.size)) ? +o.size : 4, g = G(n);
      const rule = RULES.includes(o && o.rule) ? o.rule : 'normal';
      const tune = tuneOf(o);
      const s = { n, np: np || 2, rule, lines: Array(g.L).fill(null), boxes: Array(n * n).fill(null), turn: 0, tn: { err: tune.err } };
      if (rule === 'gold') {
        // a few golden boxes worth 3 points, preferably not adjacent
        s.val = Array(n * n).fill(1);
        const want = Math.max(2, Math.round(((n * n) / 6) * tune.golds));
        const order = rng.shuffle(Array.from({ length: n * n }, (_, k) => k));
        for (const k of order) {
          if (s.val.filter((v) => v > 1).length >= want) break;
          const r = Math.floor(k / n), c = k % n;
          const near = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].some(([rr, cc]) => rr >= 0 && rr < n && cc >= 0 && cc < n && s.val[rr * n + cc] > 1);
          if (!near) s.val[k] = tune.gold;
        }
      }
      return s;
    },
    moves: (s) => { const out = []; for (let i = 0; i < s.lines.length; i++) if (s.lines[i] == null) out.push(i); return out; },
    apply(s, l) {
      const g = G(s.n), lines = s.lines.slice(), boxes = s.boxes.slice();
      lines[l] = s.turn;
      let closed = 0;
      for (const k of g.lineBoxes[l]) if (g.boxLines[k].every((x) => lines[x] != null)) { boxes[k] = s.turn; closed++; }
      const out = { n: s.n, np: s.np, rule: s.rule, lines, boxes, turn: closed && s.rule !== 'noextra' ? s.turn : (s.turn + 1) % s.np };
      if (s.val) out.val = s.val;
      if (s.tn) out.tn = s.tn;
      return out;
    },
    result(s) {
      if (s.boxes.some((b) => b == null)) return null;
      const sc = Array(s.np).fill(0); s.boxes.forEach((b, k) => (sc[b] += valOf(s, k)));
      const top = Math.max(...sc), who = sc.map((v, i) => (v === top ? i : -1)).filter((i) => i >= 0);
      return { winner: who.length === 1 ? who[0] : -1 };
    },
    score: (s, i) => s.boxes.reduce((a, b, k) => a + (b === i ? valOf(s, k) : 0), 0),
    ai(s, level, rng) {
      const g = G(s.n), free = rules.moves(s);
      if (!free.length) return null;
      const gain = (l) => g.lineBoxes[l].reduce((a, k) => a + (sides(s, g, k) === 3 ? valOf(s, k) : 0), 0);
      const closing = free.filter((l) => gain(l) > 0);
      const safe = free.filter((l) => g.lineBoxes[l].every((k) => sides(s, g, k) < 2));
      // Sandbox: err scales the chance of a careless move (1 in the real game: the same draws)
      const e = tn(s, 'err');
      if (e > 1 && rng.chance((e - 1) / 4)) return rng.pick(free);
      if (level === 0) {
        const p = Math.max(0, 1 - 0.4 * e); // 0.6
        if (closing.length && rng.chance(p)) return rng.pick(closing);
        if (safe.length && rng.chance(p)) return rng.pick(safe);
        return rng.pick(free);
      }
      if (closing.length) {
        // take the most valuable box
        const top = Math.max(...closing.map(gain));
        return rng.pick(closing.filter((l) => gain(l) === top));
      }
      if (safe.length) {
        // with golden boxes: avoid setting up a third-side threat around gold
        if (s.val && level === 2) {
          const calm = safe.filter((l) => g.lineBoxes[l].every((k) => valOf(s, k) === 1 || sides(s, g, k) === 0));
          if (calm.length) return rng.pick(calm);
        }
        return rng.pick(safe);
      }
      if (level === 1 && rng.chance(Math.min(1, 0.4 * e))) return rng.pick(free);
      // give away the smallest chain: count how many (points) the other then takes in a row
      let best = [], bc = Infinity;
      for (const l of free) {
        const lines = s.lines.slice(); lines[l] = 0;
        let taken = 0, again = true;
        const done = new Set();
        while (again) {
          again = false;
          for (let k = 0; k < g.boxLines.length; k++) {
            if (done.has(k) || s.boxes[k] != null) continue;
            const miss = g.boxLines[k].filter((x) => lines[x] == null);
            if (miss.length === 0) { done.add(k); if (!g.lineBoxes[l].includes(k)) taken += valOf(s, k); }
            else if (miss.length === 1) { lines[miss[0]] = 0; done.add(k); taken += valOf(s, k); again = true; }
          }
          if (s.rule === 'noextra') break; // without an extra turn the other takes only one box at a time
        }
        if (taken < bc) { bc = taken; best = [l]; } else if (taken === bc) best.push(l);
      }
      return rng.pick(best);
    },
  };

  /* ---------- levels ---------- */
  const LV = [];
  const add = (n, size, rule, ai) => { for (let i = 0; i < n; i++) LV.push([size, rule, ai]); };
  add(3, 3, 'normal', '0'); add(3, 4, 'normal', '0'); add(2, 3, 'normal', '1'); add(2, 4, 'normal', '1');
  add(2, 4, 'gold', '0'); add(2, 5, 'gold', '1'); add(2, 4, 'noextra', '0'); add(2, 5, 'noextra', '1'); add(2, 5, 'normal', '1');
  add(2, 6, 'normal', '0'); add(3, 6, 'normal', '1'); add(2, 6, 'gold', '1'); add(1, 6, 'noextra', '1');
  add(2, 4, 'normal', '2'); add(2, 5, 'normal', '2'); add(2, 5, 'gold', '2'); add(1, 5, 'noextra', '2');
  add(2, 7, 'normal', '1'); add(2, 7, 'gold', '1'); add(2, 6, 'normal', '2'); add(1, 7, 'noextra', '2'); add(2, 7, 'normal', '2'); add(1, 7, 'gold', '2');
  const AI_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('hard', 'moeilijke') };
  const RULE_TXT = { gewoon: '', goud: T(', golden boxes', ', gouden vakjes'), eenmaal: T(', no extra turn', ', geen extra beurt') };
  const levels = {
    count: LV.length,
    worlds: [[T('Exercise book', 'Schoolschrift'), 1], [T('Gold and patience', 'Goud en geduld'), 11], [T('Big graph paper', 'Groot ruitjespapier'), 21], [T('Chain reaction', 'Kettingreactie'), 29], [T('Landlord', 'Huisbaas'), 36]],
    get(n) {
      const [size, rule, ai] = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      return {
        options: { size, rule, ai },
        goal: T('Beat the ' + AI_TXT[ai] + ' computer (', 'Win van de ' + AI_TXT[ai] + ' computer (') + size + '×' + size + RULE_TXT[rule] + ')',
        stars: (r) => (r.hints ? 1 : r.data && r.data.share >= 0.6 ? 3 : 2),
        starsText: T('Three stars: win without Undo with at least 60% of the points.', 'Drie sterren: win zonder Ongedaan met minstens 60% van de punten.'),
      };
    },
  };

  /* ---------- extra facts for levels and achievements ---------- */
  let final = null;
  const seatOf = (info) => { const hs = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0); return hs.length === 1 ? hs[0] : null; };
  function collect(ctx) {
    if (!final) return {};
    const { s, info } = final, r = info.result || {}, me = seatOf(info);
    const vsAI = info.players.some((p) => p.ai);
    if (me == null) return { vsAI, size: s.n, players: s.np };
    const total = s.boxes.reduce((a, b, k) => a + valOf(s, k), 0), mine = rules.score(s, me);
    const gold = s.val ? s.boxes.filter((b, k) => b === me && s.val[k] > 1).length : 0;
    const d = { vsAI, size: s.n, rule: s.rule || 'normal', players: s.np, won: r.winner === me, mine, total, share: total ? mine / total : 0, gold, run: ctx.__run || 0 };
    return d;
  }

  const game = App.registerBoardGame({
    id: 'dots-and-boxes', name: T('Dots and Boxes', 'Kamertje verhuren'), cat: 'board',
    by: 'IAMichan', added: '2026-12-07',
    desc: T('Draw lines and close the most boxes.', 'Trek lijntjes en sluit de meeste vakjes.'),
    tags: 'dots and boxes stippen lijnen hokjes kamertje verhuren',
    icon: '<circle cx="5" cy="5" r="1.2" fill="currentColor"/><circle cx="12" cy="5" r="1.2" fill="currentColor"/><circle cx="19" cy="5" r="1.2" fill="currentColor"/><circle cx="5" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="19" cy="12" r="1.2" fill="currentColor"/><circle cx="5" cy="19" r="1.2" fill="currentColor"/><circle cx="12" cy="19" r="1.2" fill="currentColor"/><circle cx="19" cy="19" r="1.2" fill="currentColor"/><path d="M5 5h7v7H5zM12 12h7"/>',
    help: T(
      '<p>Take turns drawing a line between two neighbouring dots. If you draw the fourth side of a box, that box is yours and you go again.</p><p>When all boxes are filled, whoever has the most wins. Watch out for the third side: then the other player can take the box.</p>'
      + '<h3>Variants</h3><ul><li><b>Size</b>: from a quick 3×3 to a big 7×7.</li>'
      + '<li><b>Golden boxes</b>: a few boxes are worth 3 points. Whoever has the most points wins.</li>'
      + '<li><b>No extra turn</b>: even when you close a box, it\'s the next player\'s turn. You can no longer grab long chains in one go.</li></ul>',
      '<p>Om de beurt trek je een lijntje tussen twee stippen die naast elkaar liggen. Maak je de vierde zijde van een vakje, dan is dat vakje van jou en ben je nog een keer.</p><p>Als alle vakjes vol zijn, wint wie de meeste heeft. Pas op met de derde zijde: dan kan de ander het vakje pakken.</p>'
        + '<h3>Varianten</h3><ul><li><b>Formaat</b>: van een snel 3×3 tot een groot 7×7.</li>'
        + '<li><b>Gouden vakjes</b>: een paar vakjes zijn 3 punten waard. Wie de meeste punten heeft, wint.</li>'
        + '<li><b>Geen extra beurt</b>: ook als je een vakje sluit, is daarna de volgende aan de beurt. Lange ketens pak je dan niet meer in één keer.</li></ul>'),
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Choose a line', 'Kies een lijntje') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap between two dots', 'Tik tussen twee stippen'), do: T('Draw the line', 'Lijntje trekken') },
    ],
    players: { min: 2, max: 4 },
    options: [
      { key: 'size', label: T('Size', 'Formaat'), choices: [[3, '3×3'], [4, '4×4'], [5, '5×5'], [6, '6×6'], [7, '7×7']], def: 4 },
      { key: 'rule', label: T('Rules', 'Regels'), choices: [['normal', T('Normal', 'Gewoon')], ['gold', T('Golden boxes', 'Gouden vakjes')], ['noextra', T('No extra turn', 'Geen extra beurt')]], def: 'normal' },
    ],
    levels,
    tune: TUNE,
    changes: [{ by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the value and number of golden boxes and the computer\'s mistakes.', 'Zandbak: speel met de waarde en het aantal gouden vakjes en de fouten van de computer.') }],
    achievements: [
      { id: 'gold', name: T('Gold digger', 'Goudzoeker'), desc: T('Take three golden boxes in one game.', 'Pak drie gouden vakjes in één potje.'), icon: 'starFill', test: (e) => !!(e.data && e.data.gold >= 3) },
      { id: 'chain', name: T('Chain reaction', 'Kettingreactie'), desc: T('Close five boxes in a row in one turn.', 'Sluit vijf vakjes achter elkaar in één beurt.'), icon: 'bolt', test: (e) => !!(e.data && e.data.run >= 5) },
      { id: 'big', name: T('Property tycoon', 'Groot verhuurder'), desc: T('Beat the computer on 7×7.', 'Win op 7×7 van de computer.'), icon: 'trophy', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.size === 7) },
      { id: 'dominant', name: T('Slumlord', 'Huisjesmelker'), desc: T('Beat the computer with at least 75% of the points.', 'Win van de computer met minstens 75% van de punten.'), icon: 'crown', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.share >= 0.75) },
      { id: 'noextra', name: T('Easy does it', 'Rustig aan'), desc: T('Beat the computer in a game of No extra turn.', 'Win een potje Geen extra beurt van de computer.'), icon: 'clock', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.rule === 'noextra') },
      { id: 'master', name: T('Line master', 'Lijntjesmeester'), desc: T('Beat the hard computer on 5×5 or bigger.', 'Win van de moeilijke computer op 5×5 of groter.'), icon: 'medal', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.size >= 5 && String(e.options && e.options.ai) === '2') },
      { id: 'party', name: T('Full table', 'Volle tafel'), desc: T('Play a game with four players on one device.', 'Speel een potje met vier spelers op één toestel.'), icon: 'users', test: (e) => !!(e.data && e.data.players === 4) },
    ],
    rules,
    css: `
    .db { position: relative; width: min(100%, 440px); padding: 18px 16px 16px 30px; border-radius: 6px; transform: rotate(-.6deg); margin: 4px 0 10px;
      background: linear-gradient(90deg, transparent 0 17px, rgba(214, 69, 61, .45) 17px 19px, transparent 19px),
        repeating-linear-gradient(0deg, rgba(58, 120, 201, .13) 0 1px, transparent 1px 22px), var(--p-paper);
      border: 2px solid var(--ill-ink); box-shadow: 0 4px 0 var(--ill-shadow), 4px 4px 0 -1px #E9DFC8, 4px 4px 0 1px var(--ill-ink); }
    .db::before { content: ""; position: absolute; top: -9px; left: 50%; width: 88px; height: 20px; margin-left: -44px; transform: rotate(2deg); background: rgba(242, 198, 65, .6); border: 1.5px solid rgba(35, 31, 42, .3); }
    .db svg { width: 100%; height: auto; overflow: visible; touch-action: manipulation; }
    .db-box { opacity: 0; transition: opacity .3s; }
    .db-box.on { opacity: 1; animation: db-fill .35s var(--ease); transform-box: fill-box; transform-origin: center; }
    .db-box rect { fill: var(--c); fill-opacity: .3; }
    .db-box .hatch { fill: url(#db-hatch); stroke: none; }
    .db-box text { fill: var(--c); stroke: var(--ill-ink); stroke-width: .018; paint-order: stroke; font: 800 .44px var(--font); letter-spacing: -.02px; text-anchor: middle; dominant-baseline: central; }
    .db-line { stroke: rgba(35, 31, 42, .22); stroke-width: .035; stroke-linecap: round; stroke-dasharray: .03 .09; transition: stroke .15s; }
    .db-line.on { stroke: var(--c); stroke-width: .075; stroke-dasharray: none; animation: db-draw .3s var(--ease); }
    .db-ink { stroke: var(--ill-ink); stroke-width: .125; stroke-linecap: round; opacity: 0; pointer-events: none; }
    .db-ink.on { opacity: 1; animation: db-draw .3s var(--ease); }
    .db-line.last { stroke-width: .075; filter: brightness(1.15); }
    .db-hit { stroke: transparent; stroke-width: .46; stroke-linecap: butt; cursor: pointer; pointer-events: stroke; }
    .db-hit:hover + .db-ink + .db-line:not(.on), .db-hit:focus-visible + .db-ink + .db-line:not(.on) { stroke: var(--turn); stroke-dasharray: none; opacity: .6; stroke-width: .09; }
    .db.wait .db-hit { cursor: default; pointer-events: none; }
    .db-gold rect { fill: var(--p-yellow); fill-opacity: .35; }
    .db-gold circle { fill: var(--p-yellow); stroke: var(--ill-ink); stroke-width: .035; }
    .db-gold text { fill: var(--ill-ink); font: 800 .26px var(--font); text-anchor: middle; dominant-baseline: central; }
    .db-gold.taken circle, .db-gold.taken text { opacity: 0; transition: opacity .3s; }
    .db-box.gold text { font-size: .4px; }
    .db-dot { fill: var(--ill-ink); pointer-events: none; }
    .db-line { pointer-events: none; }
    [data-theme="dark"] .db { box-shadow: 0 4px 0 rgba(0,0,0,.5), 4px 4px 0 -1px #CFC4AC, 4px 4px 0 1px var(--ill-ink); }
    .tb-players:has(+ .board-stage .db) .tb-player b { display: block; }
    @media (max-width: 520px) {
      .db { padding: 16px 10px 12px 24px; background-size: auto, auto, auto; }
      .tb-players:has(+ .board-stage .db):has(> :nth-child(4)) { display: grid; grid-template-columns: 1fr 1fr; }
      .tb-players:has(+ .board-stage .db):has(> :nth-child(3)) .tb-player { padding: 8px 10px; gap: 7px; }
    }
    @keyframes db-draw { from { stroke-dashoffset: 1; stroke-dasharray: 1 1; } to { stroke-dashoffset: 0; stroke-dasharray: 1 1; } }
    @keyframes db-fill { from { transform: scale(.4); } to { transform: none; } }
    `,
    view: {
      mount(el, api) {
        const { h } = api.ctx;
        const g = G(api.state.n);
        final = null;
        api.ctx.__run = 0;
        let run = 0, prevS = null;
        const NS = 'http://www.w3.org/2000/svg', pad = 0.35;
        const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
        const svg = mk('svg', { viewBox: [-pad, -pad, g.n + 2 * pad, g.n + 2 * pad].join(' '), role: 'group', 'aria-label': T('Playing field', 'Speelveld') });
        const defs = mk('defs', {}, svg);
        const pat = mk('pattern', { id: 'db-hatch', width: 0.09, height: 0.09, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(35)' }, defs);
        mk('line', { x1: 0, y1: 0, x2: 0, y2: 0.09, stroke: 'rgba(35,31,42,.16)', 'stroke-width': 0.025 }, pat);
        const goldLayer = mk('g', {}, svg), boxLayer = mk('g', {}, svg), lineLayer = mk('g', {}, svg), dotLayer = mk('g', {}, svg);
        const boxes = g.boxLines.map((_, k) => {
          const r = Math.floor(k / g.n), c = k % g.n;
          const gr = mk('g', { class: 'db-box' }, boxLayer);
          mk('rect', { x: c + 0.07, y: r + 0.07, width: 0.86, height: 0.86, rx: 0.05 }, gr);
          mk('rect', { class: 'hatch', x: c + 0.07, y: r + 0.07, width: 0.86, height: 0.86, rx: 0.05 }, gr);
          gr._t = mk('text', { x: c + 0.5, y: r + 0.53 }, gr);
          if (api.state.val && api.state.val[k] > 1) {
            const coin = mk('g', { class: 'db-gold' }, goldLayer);
            mk('rect', { x: c + 0.07, y: r + 0.07, width: 0.86, height: 0.86, rx: 0.05 }, coin);
            mk('circle', { cx: c + 0.5, cy: r + 0.5, r: 0.22 }, coin);
            mk('text', { x: c + 0.5, y: r + 0.52 }, coin).textContent = api.state.val[k];
            gr._coin = coin;
            gr.classList.add('gold');
          }
          return gr;
        });
        const lineEls = [];
        for (let l = 0; l < g.L; l++) {
          let x1, y1, x2, y2;
          if (l < g.H) { const r = Math.floor(l / g.n), c = l % g.n; x1 = c; y1 = r; x2 = c + 1; y2 = r; }
          else { const k = l - g.H, r = Math.floor(k / (g.n + 1)), c = k % (g.n + 1); x1 = c; y1 = r; x2 = c; y2 = r + 1; }
          const s = 0.16; // hit area stops short of the dot, otherwise they overlap
          const hx1 = x1 + (x2 - x1) * s, hy1 = y1 + (y2 - y1) * s, hx2 = x2 - (x2 - x1) * s, hy2 = y2 - (y2 - y1) * s;
          const hit = mk('line', { class: 'db-hit', x1: hx1, y1: hy1, x2: hx2, y2: hy2, tabindex: 0, role: 'button', 'aria-label': T('Line ', 'Lijn ') + (l + 1) }, lineLayer);
          hit.addEventListener('click', () => api.move(l));
          hit.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); api.move(l); } });
          const ink = mk('line', { class: 'db-ink', x1, y1, x2, y2, pathLength: 1 }, lineLayer);
          const ln = mk('line', { class: 'db-line', x1, y1, x2, y2, pathLength: 1 }, lineLayer);
          lineEls.push({ hit, ln, ink });
        }
        for (let r = 0; r <= g.n; r++) for (let c = 0; c <= g.n; c++) mk('circle', { class: 'db-dot', cx: c, cy: r, r: 0.07 }, dotLayer);
        const wrap = h('div', { class: 'db board' }, svg);
        el.appendChild(wrap);
        return {
          render(s, info) {
            if (info.over) final = { s, info };
            // longest run of boxes in one turn by the local player
            if (prevS && s !== prevS) {
              const p = prevS.turn, got = s.boxes.filter((b, k) => b != null && prevS.boxes[k] == null).length;
              const mine = !info.players[p].ai && !info.players[p].remote;
              if (got && mine) { run += got; if (run > (api.ctx.__run || 0)) api.ctx.__run = run; if (s.turn !== p) run = 0; } else run = 0;
            }
            prevS = s;
            wrap.classList.toggle('wait', !info.myTurn);
            svg.style.setProperty('--turn', info.players[s.turn].color);
            lineEls.forEach(({ hit, ln, ink }, l) => {
              const v = s.lines[l];
              const on = v != null;
              if (on) ln.style.setProperty('--c', info.players[v].color);
              ln.classList.toggle('on', on);
              ink.classList.toggle('on', on);
              ln.classList.toggle('last', on && info.last === l);
              hit.style.display = on ? 'none' : '';
            });
            boxes.forEach((b, k) => {
              const v = s.boxes[k];
              b.classList.toggle('on', v != null);
              if (b._coin) b._coin.classList.toggle('taken', v != null);
              if (v != null) { b.style.setProperty('--c', info.players[v].color); b._t.textContent = (info.players[v].name || '?').trim().charAt(0).toUpperCase(); }
            });
          },
        };
      },
    },
  });

  /* Pass extra facts to the game on finish (levels and achievements read them as data). */
  const mount0 = game.mount;
  game.mount = function (root, ctx) {
    const c = Object.create(ctx);
    c.__run = 0;
    c.finish = (o) => ctx.finish(Object.assign({}, o, { data: Object.assign({}, o && o.data, collect(c)) }));
    return mount0.call(this, root, c);
  };
})();
