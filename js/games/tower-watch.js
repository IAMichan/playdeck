/* Tower Watch: waves of garden critters walk a winding path to the castle gate; build and upgrade towers beside the
   path to stop them. The maps are drawn in compact strings (10 × 13 cells), the waves come from the wave number alone
   (plus a seed from ctx.rng for the mixed groups), and the simulation runs on a fixed step of 1/60 s, so the same seed
   and the same builds at the same moments always give the same result (daily challenge, duels, levels).
   The simulation (makeSim) has no DOM: the tests and the game use the same code. */
(function (App) {
  'use strict';
  const T = App.T;
  const css = `
  .tw-wrap { max-width: min(400px, calc((100vh - 290px) * 360 / 468 + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 16px; background: var(--p-wood); box-shadow: 0 4px 0 var(--tw-sh); --tw-sh: var(--ill-shadow); user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .tw-wrap { --tw-sh: rgba(0, 0, 0, .6); }
  .tw-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 8px; cursor: pointer; }
  .tw-wrap .overlay { inset: 8px; border-radius: 8px; background: rgba(35, 31, 42, .28); backdrop-filter: none; }
  .tw-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; max-width: 80%; }
  .tw-wrap .overlay p { color: #5b5560; margin: 4px 0 0; }
  .tw-menu { position: absolute; z-index: 3; display: flex; flex-direction: column; gap: 6px; padding: 8px; background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; box-shadow: 0 4px 0 rgba(0, 0, 0, .3); animation: pop .18s; }
  .tw-menu h4 { margin: 0; font: 800 13px var(--round, system-ui); text-align: center; }
  .tw-menu .tw-info { margin: 0; font-size: 11.5px; color: #5b5560; text-align: center; max-width: 250px; }
  .tw-menu .tw-row { display: flex; gap: 6px; justify-content: center; }
  .tw-opt { display: flex; flex-direction: column; align-items: center; gap: 1px; min-width: 56px; padding: 5px 4px 4px; border: 2px solid var(--ill-ink); border-radius: 12px; background: var(--p-cream); color: var(--ill-ink); font: 800 11px var(--round, system-ui); cursor: pointer; box-shadow: 0 3px 0 rgba(35, 31, 42, .35); }
  .tw-opt:active { transform: translateY(2px); box-shadow: 0 1px 0 rgba(35, 31, 42, .35); }
  .tw-opt[disabled] { opacity: .45; cursor: default; }
  .tw-opt svg { width: 30px; height: 30px; }
  .tw-opt .tw-cost { display: flex; align-items: center; gap: 2px; font-variant-numeric: tabular-nums; }
  .tw-opt .tw-cost::before { content: ''; width: 9px; height: 9px; border-radius: 50%; background: #F2C641; border: 1.5px solid var(--ill-ink); }
  .tw-opt.sell .tw-cost::before { background: #9BD08A; }
  .tw-ctl { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; align-items: center; }
  .tw-ctl .btn { min-height: 44px; }
  .tw-next { font-variant-numeric: tabular-nums; }
  .tw-status { margin: 0; min-height: 1.3em; font: 800 13.5px var(--round, system-ui); color: var(--ink); text-align: center; }
  .tw-hint { font-size: 12.5px; color: var(--muted); text-align: center; max-width: 420px; margin: 0; }
  @media (prefers-reduced-motion: reduce) { .tw-menu, .tw-wrap .overlay > div { animation: none; } }
  `;
  const COLS = 10, ROWS = 13, C = 36, W = COLS * C, H = ROWS * C;
  const STEP = 1 / 60;
  const INK = '#231F2A', PAPER = '#FBF6EA';
  const GRASS = 0, PATH = 1, TREE = 2, WATER = 3, ROCK = 4;
  const CHAR = { '.': GRASS, '#': PATH, S: PATH, G: PATH, T: TREE, '~': WATER, r: ROCK };

  /* ---------- maps: 10 columns × 13 rows. '.' grass you can build on, '#' path, S where the critters come in, G the
     gate, T trees, ~ water, r stone walls. The path never touches itself, so it has exactly one way from S to G. ---------- */
  const MAPS = [
    // Garden
    ['..S.......', '..#..T....', '..#.......', '..######..', '.......#..', '.T.....#..', '..######..', '..#.....T.', '..#.......', '..######..', '.......#..', '..T....#..', '.......G..'],
    ['S###......', '...#..T...', '...#......', '...#####..', 'T......#..', '.......#..', '.####..#..', '.#..#..#..', '.#..#..#.T', '.#..####..', '.#........', '.#####....', '.....####G'],
    ['....S.....', '....#.....', '.T..#..T..', '.####.....', '.#........', '.#..####..', '.#..#..#..', '.####..#..', '.......#..', '..T....#..', '.#######..', '.#........', '.G........'],
    ['..........', 'S######...', '......#...', '..T...#..T', '..#####...', '..#.......', '..#..####.', '..#..#..#.', '..####..#.', '........#.', '.T......#.', '..G######.', '..........'],
    ['.S..#####.', '.#..#...#.', '.#..#.T.#.', '.#..#...#.', '.####...#.', '........#.', '.T..#####.', '....#.....', '....#..T..', '.####.....', '.#........', '.########.', '........G.'],
    // Castle
    ['rrrrSrrrrr', 'r...#....r', 'r...#..T.r', 'r.###....r', 'r.#......r', 'r.#####..r', 'r.....#..r', 'r~~~..#..r', 'r.....#..r', 'r..####..r', 'r..#.....r', 'r..####..r', 'rrrrrrGrrr'],
    ['rrrrrrrrrr', 'S###.....r', 'r..#..r..r', 'r..#####.r', 'r......#.r', 'r.T....#.r', 'r.######.r', 'r.#......r', 'r.#..~~..r', 'r.####...r', 'r....#...r', 'r....####G', 'rrrrrrrrrr'],
    ['rrrrrrrSrr', 'r......#.r', 'r.####.#.r', 'r.#..#.#.r', 'r.#..#.#.r', 'r.#..###.r', 'r.#......r', 'r.######.r', 'r......#.r', 'r.T.~~.#.r', 'r.####.#.r', 'r.#..###.r', 'rrGrrrrrrr'],
    ['rrrrrrrrrr', 'r........r', 'S######..r', 'r.....#..r', 'r.T...#..r', 'r..####..r', 'r..#.....r', 'r..#.~~~~r', 'r..#.....r', 'r..######G', 'r........r', 'r..T.....r', 'rrrrrrrrrr'],
    ['rSrrrrrrrr', 'r#.......r', 'r#.####..r', 'r#.#..#..r', 'r###..#..r', 'r.....#..r', 'r.T####..r', 'r..#.....r', 'r..#.####r', 'r..#.#..#r', 'r..###..#r', 'r.......#r', 'rrrrrrrrGr'],
    // Marsh
    ['~~~~S~~~~~', '~...#....~', '~...#.T..~', '~.###....~', '~.#..~~..~', '~.#####..~', '~.....#..~', '~..~..#..~', '~.T...#..~', '~.#####..~', '~.#......~', '~.####...~', '~~~~~G~~~~'],
    ['~~~~~~~~~~', 'S#####...~', '~....#.T.~', '~.~..#...~', '~.####...~', '~.#......~', '~.#.####.~', '~.#.#..#.~', '~.###..#.~', '~......#.~', '~.T~~..#.~', '~......##G', '~~~~~~~~~~'],
    ['~~~~~~~S~~', '~.T....#.~', '~.######.~', '~.#......~', '~.#.~~~~.~', '~.#......~', '~.######.~', '~......#.~', '~.~~~..#.~', '~.######.~', '~.#....T.~', '~.#......~', '~~G~~~~~~~'],
    ['~~~~~~~~~~', '~........~', '~.T......~', 'S#######.~', '~......#.~', '~.~~~..#.~', '~.######.~', '~.#......~', '~.#..T...~', '~.######.~', '~......#.~', '~..~~..#.~', '~~~~~~~G~~'],
    ['S###.###.~', '~..#.#.#.~', '~..#.#.#.~', '~..###.#.~', '~......#.~', '~.######.~', '~.#......~', '~.#.####.~', '~.#.#..#.~', '~.###..#.~', '~......#.~', '~.T~~..#.~', '~~~~~~~G~~'],
  ];
  const mirror = (rows) => rows.map((r) => r.split('').reverse().join(''));
  const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  /** Reads a map: the cells, the path from S to G as cell centres, and what is wrong with it (in words). */
  function parseMap(rows) {
    const errors = [];
    if (!Array.isArray(rows) || rows.length !== ROWS || !rows.every((r) => typeof r === 'string' && r.length === COLS && /^[.#SGT~r]+$/.test(r))) {
      return { errors: [T('The map is damaged.', 'De kaart is beschadigd.')] };
    }
    const grid = new Uint8Array(COLS * ROWS);
    let S = null, G = null, nS = 0, nG = 0, nPath = 0;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const ch = rows[y][x];
      grid[y * COLS + x] = CHAR[ch];
      if (ch === 'S') { S = [x, y]; nS++; }
      if (ch === 'G') { G = [x, y]; nG++; }
      if (CHAR[ch] === PATH) nPath++;
    }
    if (nS !== 1) errors.push(T('Put exactly one start (where the critters come in).', 'Zet precies één start neer (waar de beestjes binnenkomen).'));
    if (nG !== 1) errors.push(T('Put exactly one gate.', 'Zet precies één poort neer.'));
    if (errors.length) return { grid, errors };
    const isPath = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS && grid[y * COLS + x] === PATH;
    const nb = (x, y) => DIRS4.map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => isPath(a, b));
    // walk from the start; every step must have exactly one way on
    const path = [S], seen = new Set([S[1] * COLS + S[0]]);
    let cur = S, broken = false;
    if (nb(S[0], S[1]).length !== 1) broken = true;
    while (!broken && !(cur[0] === G[0] && cur[1] === G[1])) {
      const next = nb(cur[0], cur[1]).filter(([a, b]) => !seen.has(b * COLS + a));
      if (next.length !== 1) { broken = true; break; }
      cur = next[0];
      seen.add(cur[1] * COLS + cur[0]);
      path.push(cur);
    }
    if (broken) errors.push(T('The path must run from the start to the gate in one line, without forks or loops.', 'Het pad moet in één lijn van de start naar de poort lopen, zonder splitsingen of rondjes.'));
    else if (nb(G[0], G[1]).length !== 1) errors.push(T('The gate must sit at the end of the path.', 'De poort moet aan het eind van het pad staan.'));
    else if (path.length !== nPath) errors.push(T('Every path square must be part of the one path.', 'Elk padvakje moet bij het ene pad horen.'));
    else if (path.length < 10) errors.push(T('The path is too short: make it at least 10 squares.', 'Het pad is te kort: maak het minstens 10 vakjes lang.'));
    let free = 0;
    for (let i = 0; i < grid.length; i++) if (grid[i] === GRASS) free++;
    if (!errors.length && free < 6) errors.push(T('Leave at least 6 grass squares to build on.', 'Laat minstens 6 grasvakjes over om op te bouwen.'));
    // the points the critters walk: in from outside the map when the start lies on the edge
    const pts = path.map(([x, y]) => [x + 0.5, y + 0.5]);
    if (pts.length > 1) {
      const [sx, sy] = S;
      const out = sx === 0 ? [-1, 0] : sx === COLS - 1 ? [1, 0] : sy === 0 ? [0, -1] : sy === ROWS - 1 ? [0, 1] : null;
      if (out) pts.unshift([sx + 0.5 + out[0] * 0.9, sy + 0.5 + out[1] * 0.9]);
    }
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { grid, path, pts, cum, len: cum[cum.length - 1], S, G, errors };
  }

  /* ---------- towers and critters ---------- */
  const TOWERS = {
    pebble: { cost: [50, 45, 75], range: [2.3, 2.5, 2.8], rate: [0.6, 0.48, 0.38], dmg: [5, 9, 15], air: true },
    frost: { cost: [70, 60, 90], range: [1.7, 1.95, 2.25], rate: [1.3, 1.2, 1.0], dmg: [2, 4, 7], slow: [0.35, 0.45, 0.55], air: false },
    honey: { cost: [90, 80, 120], range: [2.4, 2.6, 2.9], rate: [1.7, 1.55, 1.4], dmg: [14, 22, 34], splash: [0.85, 1.0, 1.2], air: false },
    light: { cost: [110, 95, 140], range: [3.4, 3.8, 4.3], rate: [1.5, 1.35, 1.2], dmg: [15, 26, 42], air: true },
  };
  const TOWER_IDS = ['pebble', 'frost', 'honey', 'light'];
  const TOWER_NAME = {
    pebble: () => T('Pebble thrower', 'Kiezelwerper'),
    frost: () => T('Frost bell', 'Vorstbel'),
    honey: () => T('Honey cannon', 'Honingkanon'),
    light: () => T('Lighthouse', 'Vuurtoren'),
  };
  const TOWER_INFO = {
    pebble: () => T('Quick single shots. Hits flyers.', 'Snelle losse schoten. Raakt vliegers.'),
    frost: () => T('Rings to slow every walker around it.', 'Luidt en vertraagt elke loper eromheen.'),
    honey: () => T('Sticky blobs hurt a whole group. Not flyers.', 'Kleverige klodders raken een hele groep. Geen vliegers.'),
    light: () => T('Long range, double damage to flyers.', 'Ver bereik, dubbele schade aan vliegers.'),
  };
  const ENEMIES = {
    beetle: { hp: 26, speed: 1.0, coin: 4, r: 0.26 },
    mouse: { hp: 15, speed: 1.75, coin: 4, r: 0.24 },
    snail: { hp: 52, speed: 0.6, coin: 8, armour: 4, r: 0.28 },
    moth: { hp: 22, speed: 1.15, coin: 6, fly: true, r: 0.26 },
    ant: { hp: 8, speed: 1.3, coin: 2, r: 0.16 },
    toad: { hp: 360, speed: 0.45, coin: 60, armour: 5, lives: 5, boss: true, r: 0.42 },
  };
  const ENEMY_NAME = {
    beetle: () => T('Beetles', 'Kevers'), mouse: () => T('Mice', 'Muizen'), snail: () => T('Snails', 'Slakken'),
    moth: () => T('Moths', 'Motten'), ant: () => T('Ants', 'Mieren'), toad: () => T('Toad king', 'Paddenkoning'),
  };
  const GAP = { beetle: 0.9, mouse: 0.6, snail: 1.4, moth: 1.0, ant: 0.18, toad: 4 };
  const hpMul = (w) => 1 + 0.2 * (w - 1) + 0.008 * (w - 1) * (w - 1);
  const count = (k, w) => Math.round({ beetle: 6 + 0.7 * w, mouse: 6 + 0.6 * w, snail: 3 + 0.35 * w, moth: 4 + 0.45 * w, ant: 6 * (2 + Math.floor(w / 5)), toad: 1 }[k]);

  /** The groups of wave w: [kind, count]. A boss wave every tenth wave, a swarm every fifth, a second mixed group from
      wave 6 on (picked with the seed). world 0 holds the armoured and flying critters back a little longer. */
  function wavePlan(w, world, seed) {
    const r = App.makeRng(((seed >>> 0) + w * 7919) >>> 0);
    const armOk = w >= (world ? 3 : 5), flyOk = w >= (world ? 4 : 8);
    if (w % 10 === 0) return [['toad', 1 + Math.floor((w - 10) / 20)], ['beetle', 4 + Math.floor(w / 5)]];
    const c = w % 5;
    const main = c === 1 ? 'beetle' : c === 2 ? 'mouse' : c === 3 ? (armOk ? 'snail' : 'beetle') : c === 4 ? (flyOk ? 'moth' : 'mouse') : 'ant';
    const out = [[main, count(main, w)]];
    if (w >= 6) {
      const pool = ['beetle', 'mouse', armOk && 'snail', flyOk && 'moth', 'ant'].filter((k) => k && k !== main);
      const k2 = r.pick(pool);
      out.push([k2, k2 === 'ant' ? 12 : Math.ceil(count(k2, w) * 0.5)]);
    }
    return out;
  }
  /** Spawn times of a wave: [time after the wave starts, kind]. Ants come in clusters of six. */
  function waveSpawns(w, world, seed) {
    const list = [];
    let t = 0;
    for (const [k, n] of wavePlan(w, world, seed)) {
      for (let i = 0; i < n; i++) {
        list.push([t, k]);
        t += k === 'ant' ? (i % 6 === 5 ? 1.6 : GAP.ant) : GAP[k];
      }
      t += 1.2;
    }
    return list;
  }

  /* ---------- the simulation (fixed step, no DOM) ---------- */
  /** cfg: { rows, waves (Infinity for endless), coins, lives, hp (toughness), world, seed, tune(key) }. */
  function makeSim(cfg) {
    const map = parseMap(cfg.rows);
    if (map.errors.length) throw new Error(`bad map: ${map.errors[0]}`);
    const tune = cfg.tune || ((k) => ({ hp: 1, speed: 1, gap: 14, refund: 0.7 }[k]));
    const rng = App.makeRng(cfg.seed >>> 0);
    const seed = Math.floor(rng.next() * 4294967296);
    const s = {
      seed,
      map, t: 0, tick: 0, coins: cfg.coins, lives: cfg.lives, maxLives: cfg.lives, waves: cfg.waves, wave: 0,
      enemies: [], towers: [], shots: [], events: [], queue: [], left: {}, cleared: 0, kills: 0, leaked: 0,
      timer: -1, over: false, won: false, early: 0, bosses: 0, built: 0, spent: 0, maxLevel: 1, nextId: 1,
    };
    const ev = (e) => { if (s.events.length < 400) s.events.push(e); };
    const free = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS && map.grid[y * COLS + x] === GRASS && !s.towers.some((t) => t.x === x && t.y === y);
    s.canBuild = free;
    s.towerAt = (x, y) => s.towers.find((t) => t.x === x && t.y === y) || null;
    s.build = (x, y, type) => {
      const spec = TOWERS[type];
      if (s.over || !spec || !free(x, y) || s.coins < spec.cost[0]) return false;
      s.coins -= spec.cost[0]; s.spent += spec.cost[0]; s.built++;
      s.towers.push({ id: s.nextId++, type, x, y, lvl: 0, cd: 0, ang: -Math.PI / 2, spent: spec.cost[0], fired: 0, kills: 0 });
      ev({ k: 'build', x: x + 0.5, y: y + 0.5 });
      return true;
    };
    s.upgradeCost = (t) => (t.lvl < 2 ? TOWERS[t.type].cost[t.lvl + 1] : null);
    s.upgrade = (x, y) => {
      const t = s.towerAt(x, y);
      if (s.over || !t || t.lvl >= 2) return false;
      const c = TOWERS[t.type].cost[t.lvl + 1];
      if (s.coins < c) return false;
      s.coins -= c; s.spent += c; t.spent += c; t.lvl++;
      s.maxLevel = Math.max(s.maxLevel, t.lvl + 1);
      ev({ k: 'upgrade', x: x + 0.5, y: y + 0.5, lvl: t.lvl });
      return true;
    };
    s.refund = (t) => Math.floor(t.spent * tune('refund'));
    s.sell = (x, y) => {
      const t = s.towerAt(x, y);
      if (s.over || !t) return 0;
      const back = s.refund(t);
      s.coins += back;
      s.towers = s.towers.filter((o) => o !== t);
      ev({ k: 'sell', x: x + 0.5, y: y + 0.5, n: back });
      return back;
    };
    /** Starts the next wave now. Called early (while the countdown runs), it pays a coin per second left. */
    s.canNext = () => !s.over && s.wave < s.waves;
    s.next = () => {
      if (!s.canNext()) return -1;
      let bonus = 0;
      if (s.wave > 0 && s.timer > 0) { bonus = Math.ceil(s.timer); s.coins += bonus; s.early++; }
      startWave();
      if (bonus) ev({ k: 'early', n: bonus });
      return bonus;
    };
    s.bonusNow = () => (s.wave > 0 && s.timer > 0 ? Math.ceil(s.timer) : 0);
    function startWave() {
      s.wave++;
      s.timer = -1;
      const list = waveSpawns(s.wave, cfg.world || 0, seed);
      s.left[s.wave] = list.length;
      for (const [dt, k] of list) s.queue.push({ at: s.t + dt, k, w: s.wave });
      s.queue.sort((a, b) => a.at - b.at || a.w - b.w);
      ev({ k: 'wave', n: s.wave });
    }
    s.spawnsLeft = (w) => s.queue.some((q) => q.w === w);
    s.pos = (e) => {
      const { pts, cum } = map;
      while (e.seg < pts.length - 2 && cum[e.seg + 1] <= e.d) e.seg++;
      const a = pts[e.seg], b = pts[e.seg + 1], L = cum[e.seg + 1] - cum[e.seg] || 1, f = Math.min(1, (e.d - cum[e.seg]) / L);
      e.x = a[0] + (b[0] - a[0]) * f; e.y = a[1] + (b[1] - a[1]) * f;
      e.dx = b[0] - a[0]; e.dy = b[1] - a[1];
    };
    function spawn(q) {
      const spec = ENEMIES[q.k];
      const hp = Math.round(spec.hp * hpMul(q.w || 1) * (cfg.hp || 1) * tune('hp'));
      const e = { id: s.nextId++, k: q.k, w: q.w, hp, max: hp, d: 0, seg: 0, x: 0, y: 0, dx: 1, dy: 0, slowT: 0, slowF: 0, off: (rng.next() - 0.5) * 0.3, hit: 0 };
      s.pos(e);
      s.enemies.push(e);
      return e;
    }
    /** For the tests: puts a critter of kind k on the path at distance d (wave 0, which pays no wave bonus). */
    s.add = (k, d, hp) => { const e = spawn({ k, w: 0 }); if (hp) { e.hp = hp; e.max = hp; } e.d = d || 0; s.pos(e); return e; };
    function resolve(e) {
      if (!e.w) return;
      s.left[e.w]--;
      if (s.left[e.w] === 0 && s.lives > 0) {
        s.cleared++;
        const bonus = 10 + 2 * e.w;
        s.coins += bonus;
        ev({ k: 'cleared', n: e.w, bonus });
      }
    }
    function hurt(e, dmg, src) {
      if (e.hp <= 0) return;
      const spec = ENEMIES[e.k];
      let d = dmg;
      if (src === 'light' && spec.fly) d *= 2;
      d = Math.max(1, d - (spec.armour || 0));
      e.hp -= d; e.hit = 0.12;
      if (e.hp <= 0) {
        const coin = spec.coin + Math.floor(e.w / 6);
        s.coins += coin; s.kills++;
        if (spec.boss) s.bosses++;
        ev({ k: 'kill', x: e.x, y: e.y, n: coin, e: e.k, fly: !!spec.fly });
        resolve(e);
      }
    }
    const canHit = (t, e) => (TOWERS[t.type].air || !ENEMIES[e.k].fly);
    const dist2 = (t, e) => (e.x - t.x - 0.5) ** 2 + (e.y - t.y - 0.5) ** 2;
    function target(t, range) {
      let best = null, flyBest = null;
      for (const e of s.enemies) {
        if (e.hp <= 0 || !canHit(t, e) || dist2(t, e) > range * range) continue;
        if (!best || e.d > best.d) best = e;
        if (ENEMIES[e.k].fly && (!flyBest || e.d > flyBest.d)) flyBest = e;
      }
      return t.type === 'light' && flyBest ? flyBest : best;
    }
    function fire(t) {
      const spec = TOWERS[t.type], L = t.lvl, range = spec.range[L];
      if (t.type === 'frost') {
        let any = false;
        for (const e of s.enemies) {
          if (e.hp <= 0 || ENEMIES[e.k].fly || dist2(t, e) > range * range) continue;
          any = true;
          const f = spec.slow[L] * (ENEMIES[e.k].boss ? 0.5 : 1);
          e.slowF = Math.max(e.slowT > 0 ? e.slowF : 0, f); e.slowT = 1.6;
          hurt(e, spec.dmg[L], 'frost');
        }
        if (any) { t.cd = spec.rate[L]; t.fired = 0.4; ev({ k: 'ring', x: t.x + 0.5, y: t.y + 0.5, r: range }); }
        return;
      }
      const e = target(t, range);
      if (!e) return;
      t.cd = spec.rate[L]; t.fired = 0.2;
      t.ang = Math.atan2(e.y - t.y - 0.5, e.x - t.x - 0.5);
      if (t.type === 'light') { hurt(e, spec.dmg[L], 'light'); ev({ k: 'beam', x: t.x + 0.5, y: t.y + 0.5, tx: e.x, ty: e.y }); return; }
      if (t.type === 'pebble') s.shots.push({ k: 'pebble', x: t.x + 0.5, y: t.y + 0.5, to: e.id, tx: e.x, ty: e.y, v: 10, dmg: spec.dmg[L] });
      else s.shots.push({ k: 'honey', x: t.x + 0.5, y: t.y + 0.5, sx: t.x + 0.5, sy: t.y + 0.5, tx: e.x, ty: e.y, v: 6, dmg: spec.dmg[L], r: spec.splash[L], p: 0 });
      ev({ k: 'shot', type: t.type });
    }
    s.step = () => {
      if (s.over) return;
      s.tick++;
      s.t = s.tick * STEP;
      // spawning and the countdown to the next wave
      while (s.queue.length && s.queue[0].at <= s.t + 1e-9) spawn(s.queue.shift());
      if (s.wave > 0 && s.wave < s.waves && s.timer < 0 && !s.spawnsLeft(s.wave)) s.timer = tune('gap');
      if (s.timer > 0) { s.timer -= STEP; if (s.timer <= 0) startWave(); }
      // critters walk
      const sp = tune('speed');
      for (const e of s.enemies) {
        if (e.hp <= 0) continue;
        if (e.slowT > 0) e.slowT -= STEP;
        if (e.hit > 0) e.hit -= STEP;
        e.d += ENEMIES[e.k].speed * sp * (e.slowT > 0 ? 1 - e.slowF : 1) * STEP;
        if (e.d >= map.len) {
          e.hp = 0; e.gone = true;
          const n = ENEMIES[e.k].lives || 1;
          s.lives = Math.max(0, s.lives - n); s.leaked += n;
          ev({ k: 'leak', n, e: e.k });
          resolve(e);
        } else s.pos(e);
      }
      // towers
      for (const t of s.towers) {
        if (t.fired > 0) t.fired -= STEP;
        if (t.cd > 0) t.cd -= STEP;
        if (t.cd <= 0) fire(t);
      }
      // shots fly
      for (const p of s.shots) {
        if (p.k === 'pebble') {
          const e = s.enemies.find((o) => o.id === p.to && o.hp > 0);
          if (e) { p.tx = e.x; p.ty = e.y; }
          const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), m = p.v * STEP;
          if (d <= m) { p.done = true; if (e) hurt(e, p.dmg, 'pebble'); } else { p.x += (dx / d) * m; p.y += (dy / d) * m; }
        } else {
          const L = Math.hypot(p.tx - p.sx, p.ty - p.sy) || 0.01;
          p.p = Math.min(1, p.p + (p.v * STEP) / L);
          p.x = p.sx + (p.tx - p.sx) * p.p; p.y = p.sy + (p.ty - p.sy) * p.p;
          if (p.p >= 1) {
            p.done = true;
            for (const e of s.enemies) if (e.hp > 0 && !ENEMIES[e.k].fly && (e.x - p.tx) ** 2 + (e.y - p.ty) ** 2 <= p.r * p.r) hurt(e, p.dmg, 'honey');
            ev({ k: 'splash', x: p.tx, y: p.ty, r: p.r });
          }
        }
      }
      s.shots = s.shots.filter((p) => !p.done);
      s.enemies = s.enemies.filter((e) => e.hp > 0);
      if (s.lives <= 0) { s.over = true; s.won = false; ev({ k: 'over', won: false }); }
      else if (s.wave >= s.waves && !s.queue.length && !s.enemies.length) { s.over = true; s.won = true; ev({ k: 'over', won: true }); }
    };
    s.run = (sec) => { const n = Math.round(sec / STEP); for (let i = 0; i < n && !s.over; i++) s.step(); };
    s.score = () => s.cleared * 100 + s.lives * 25 + s.coins + (s.won ? 250 : 0);
    s.summary = () => ({ t: Math.round(s.t * 1000) / 1000, coins: s.coins, lives: s.lives, wave: s.wave, cleared: s.cleared, kills: s.kills, leaked: s.leaked, won: s.won, over: s.over, score: s.score(), towers: s.towers.map((t) => `${t.type + t.lvl}@${t.x},${t.y}`).join(' ') });
    return s;
  }

  /* ---------- levels: three worlds of ten, then endless ---------- */
  const WORLD_NAMES = [T('Garden', 'Tuin'), T('Castle', 'Kasteel'), T('Marsh', 'Moeras')];
  const STARS_TEXT = T('Stars: 3★ with 85% of your lives left · 2★ with half', 'Sterren: 3★ met 85% van je levens over · 2★ met de helft');
  const starsOf = (r) => {
    if (!r.win || !r.data) return 0;
    const f = r.data.lives / (r.data.maxLives || 1);
    return f >= 0.85 ? 3 : f >= 0.5 ? 2 : 1;
  };
  function towerLevel(n, k) {
    let o;
    if (k) {
      o = { map: (k - 1) % MAPS.length, mir: Math.floor((k - 1) / MAPS.length) % 2, waves: Math.round(App.levels.grow(k, 22, 40, 30)), coins: 240, hp: Math.round(App.levels.grow(k, 1.25, 3, 40) * 100) / 100, world: 2 };
    } else {
      const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
      o = { map: w * 5 + (i % 5), mir: i >= 5 ? 1 : 0, waves: [6, 7, 8, 9, 10, 10, 11, 12, 13, 15][i] + w * 4, coins: [150, 170, 200][w], hp: Math.round((0.9 + i * 0.03 + w * 0.1) * 100) / 100, world: w };
    }
    return {
      options: o,
      goal: T(`Hold the gate for ${o.waves} waves`, `Houd de poort ${o.waves} golven lang`),
      stars: starsOf,
      starsText: STARS_TEXT,
    };
  }
  const SOLO_MAPS = { garden: 1, castle: 7, marsh: 14 };
  const DIFF = { easy: { hp: 0.8, coins: 220 }, normal: { hp: 1, coins: 170 }, hard: { hp: 1.25, coins: 150 } };

  const pct = (d) => (v) => `${Math.round((v / d) * 100)}%`;
  const TUNE = [
    { key: 'hp', name: T('Critter toughness', 'Taaiheid van de beestjes'), min: 0.4, max: 2, step: 0.05, def: 1, fmt: pct(1) },
    { key: 'speed', name: T('Critter speed', 'Snelheid van de beestjes'), min: 0.5, max: 1.6, step: 0.05, def: 1, fmt: pct(1) },
    { key: 'gap', name: T('Time between waves', 'Tijd tussen golven'), desc: T('The countdown before the next wave starts by itself.', 'Het aftellen voordat de volgende golf vanzelf begint.'), min: 4, max: 30, step: 1, def: 14, fmt: (v) => `${v} s` },
    { key: 'refund', name: T('Refund when selling', 'Terug bij verkopen'), min: 0.3, max: 1, step: 0.05, def: 0.7, fmt: pct(1) },
    { key: 'coins', name: T('Coins at the start', 'Munten bij de start'), min: 60, max: 600, step: 10, def: 170, restart: true },
    { key: 'lives', name: T('Lives', 'Levens'), min: 1, max: 50, step: 1, def: 20, restart: true },
  ];

  /* ---------- drawing ---------- */
  const THEMES = [
    { g1: '#86C46F', g2: '#7DBB67', path: '#E6C88F', edge: '#C9A56A', dot: 'rgba(40, 90, 40, .22)' },
    { g1: '#8EBF74', g2: '#85B66C', path: '#C9C1B4', edge: '#A39B8E', dot: 'rgba(40, 80, 40, .2)' },
    { g1: '#79AD6B', g2: '#71A463', path: '#B88C5C', edge: '#8E6A42', dot: 'rgba(20, 60, 40, .25)' },
  ];
  const hash = (x, y) => { let v = (x * 374761393 + y * 668265263) >>> 0; v = Math.imul(v ^ (v >>> 13), 1274126177) >>> 0; return (v ^ (v >>> 16)) / 4294967296; };
  function drawMap(g, map, theme) {
    const P = THEMES[theme] || THEMES[0];
    const at = (x, y) => (x < 0 || y < 0 || x >= COLS || y >= ROWS ? -1 : map.grid[y * COLS + x]);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { g.fillStyle = (x + y) % 2 ? P.g1 : P.g2; g.fillRect(x * C, y * C, C, C); }
    g.fillStyle = P.dot;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (at(x, y) !== GRASS) continue;
      for (let i = 0; i < 3; i++) { const hx = hash(x * 3 + i, y), hy = hash(y * 5 + i, x); g.fillRect(x * C + 4 + hx * (C - 8), y * C + 4 + hy * (C - 10), 1.6, 4); }
      if (hash(x, y * 7) < 0.12) { // a little flower
        const fx = x * C + 8 + hash(y, x) * (C - 16), fy = y * C + 8 + hash(x + 9, y) * (C - 16);
        g.fillStyle = ['#FBF6EA', '#F2C641', '#E0679A'][Math.floor(hash(x + 3, y + 3) * 3)];
        for (let a = 0; a < 5; a++) { g.beginPath(); g.arc(fx + Math.cos(a * 1.26) * 2.4, fy + Math.sin(a * 1.26) * 2.4, 1.7, 0, 7); g.fill(); }
        g.fillStyle = '#EE8E33'; g.beginPath(); g.arc(fx, fy, 1.4, 0, 7); g.fill();
        g.fillStyle = P.dot;
      }
    }
    // water
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (at(x, y) !== WATER) continue;
      g.fillStyle = '#5FA8CF'; g.fillRect(x * C, y * C, C, C);
      g.strokeStyle = 'rgba(255, 255, 255, .45)'; g.lineWidth = 1.5;
      for (let i = 0; i < 2; i++) { const wy = y * C + 10 + i * 14 + hash(x, y + i) * 4; g.beginPath(); g.moveTo(x * C + 6, wy); g.quadraticCurveTo(x * C + 12, wy - 3, x * C + 18, wy); g.quadraticCurveTo(x * C + 24, wy + 3, x * C + 30, wy); g.stroke(); }
    }
    // the path: a band with a darker edge, joined to its neighbours
    const band = (pad, col) => {
      g.fillStyle = col;
      for (const [x, y] of map.path) {
        const cx = x * C + C / 2, cy = y * C + C / 2, r = C / 2 - pad;
        g.beginPath(); g.roundRect(cx - r, cy - r, r * 2, r * 2, 6); g.fill();
        for (const [dx, dy] of DIRS4) if (at(x + dx, y + dy) === PATH) g.fillRect(dx < 0 ? x * C : dx > 0 ? cx : cx - r, dy < 0 ? y * C : dy > 0 ? cy : cy - r, dx ? C / 2 : r * 2, dy ? C / 2 : r * 2);
      }
    };
    band(3, P.edge); band(6, P.path);
    // the way in from the edge
    if (map.pts.length > map.path.length) {
      const [ax, ay] = map.pts[0], [bx, by] = map.pts[1];
      g.strokeStyle = P.edge; g.lineWidth = C - 6; g.beginPath(); g.moveTo(ax * C, ay * C); g.lineTo(bx * C, by * C); g.stroke();
      g.strokeStyle = P.path; g.lineWidth = C - 12; g.beginPath(); g.moveTo(ax * C, ay * C); g.lineTo(bx * C, by * C); g.stroke();
    }
    g.fillStyle = 'rgba(35, 31, 42, .12)';
    for (const [x, y] of map.path) for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x * C + 9 + hash(x + i, y) * 18, y * C + 9 + hash(y + i, x) * 18, 1.3, 0, 7); g.fill(); }
    // walls, trees
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const v = at(x, y), px = x * C, py = y * C;
      if (v === ROCK) {
        g.fillStyle = '#8E969F'; g.fillRect(px, py, C, C);
        g.strokeStyle = INK; g.lineWidth = 1.2; g.fillStyle = '#A9B1B9';
        for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) { const o = r % 2 ? -C / 4 : 0; g.beginPath(); g.rect(px + o + c * (C / 2) + 1, py + r * (C / 3) + 1, C / 2 - 2, C / 3 - 2); g.fill(); g.stroke(); }
      } else if (v === TREE) {
        g.fillStyle = 'rgba(35, 31, 42, .25)'; g.beginPath(); g.ellipse(px + C / 2, py + C - 6, 12, 4, 0, 0, 7); g.fill();
        g.fillStyle = '#8A6238'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.roundRect(px + C / 2 - 3, py + C / 2 + 2, 6, 11, 2); g.fill(); g.stroke();
        g.fillStyle = theme === 2 ? '#3F7A4E' : '#4E9F5E'; g.beginPath(); g.arc(px + C / 2, py + C / 2 - 2, 12, 0, 7); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255, 255, 255, .25)'; g.beginPath(); g.arc(px + C / 2 - 4, py + C / 2 - 6, 4, 0, 7); g.fill();
      }
    }
    // the burrow where they come in, and the gate
    const [sx, sy] = map.S, [gx, gy] = map.G;
    g.fillStyle = '#5A4130'; g.strokeStyle = INK; g.lineWidth = 2;
    g.beginPath(); g.ellipse(sx * C + C / 2, sy * C + C / 2, 11, 8, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#2B2117'; g.beginPath(); g.ellipse(sx * C + C / 2, sy * C + C / 2 + 1.5, 7, 4.5, 0, 0, 7); g.fill();
    drawGate(g, gx * C + C / 2, gy * C + C / 2);
  }
  function drawGate(g, x, y) {
    g.save(); g.translate(x, y);
    g.strokeStyle = INK; g.lineWidth = 2; g.lineJoin = 'round';
    g.fillStyle = 'rgba(35, 31, 42, .28)'; g.beginPath(); g.ellipse(0, 15, 16, 3.5, 0, 0, 7); g.fill();
    g.fillStyle = '#C9CFD6';
    g.beginPath(); g.moveTo(-15, 14); g.lineTo(-15, -8); g.lineTo(-11, -8); g.lineTo(-11, -12); g.lineTo(-6, -12); g.lineTo(-6, -8); g.lineTo(6, -8); g.lineTo(6, -12); g.lineTo(11, -12); g.lineTo(11, -8); g.lineTo(15, -8); g.lineTo(15, 14); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#8A6238'; g.beginPath(); g.moveTo(-7, 14); g.lineTo(-7, 2); g.arc(0, 2, 7, Math.PI, 0); g.lineTo(7, 14); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(35, 31, 42, .5)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-3, 14); g.lineTo(-3, -2); g.moveTo(3, 14); g.lineTo(3, -2); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -8); g.lineTo(0, -19); g.stroke();
    g.fillStyle = '#D6453D'; g.beginPath(); g.moveTo(0, -19); g.lineTo(9, -16.5); g.lineTo(0, -14); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
  /** A tower at the centre (x, y): a stone pad, the tower itself (turned to its target), and its level as pips. */
  function drawTower(g, t, x, y, time, calm) {
    const k = Math.max(0, t.fired);
    g.save(); g.translate(x, y);
    g.strokeStyle = INK; g.lineWidth = 2; g.lineJoin = 'round'; g.lineCap = 'round';
    g.fillStyle = 'rgba(35, 31, 42, .28)'; g.beginPath(); g.ellipse(0, 12, 14, 4, 0, 0, 7); g.fill();
    g.fillStyle = '#B9C1C9'; g.beginPath(); g.ellipse(0, 7, 14, 8, 0, 0, 7); g.fill(); g.stroke();
    if (t.type === 'pebble') {
      g.fillStyle = '#A8743F'; g.beginPath(); g.roundRect(-9, -4, 18, 11, 3); g.fill(); g.stroke();
      const a = t.ang, r = 11 - k * 10;
      g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r, Math.sin(a) * r - 4); g.stroke();
      g.strokeStyle = '#D9A86C'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r, Math.sin(a) * r - 4); g.stroke();
      g.fillStyle = '#9AA3AD'; g.strokeStyle = INK; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r - 4, 4, 0, 7); g.fill(); g.stroke();
    } else if (t.type === 'frost') {
      g.fillStyle = '#8A6238'; g.beginPath(); g.roundRect(-2, -8, 4, 14, 1); g.fill(); g.stroke();
      const sw = calm ? 0 : Math.sin(time * 18) * k * 0.6;
      g.rotate(sw);
      g.fillStyle = '#9ED8F2'; g.beginPath(); g.moveTo(-9, 2); g.quadraticCurveTo(-9, -14, 0, -14); g.quadraticCurveTo(9, -14, 9, 2); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#FBF6EA'; g.beginPath(); g.arc(0, 3, 2.6, 0, 7); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(255, 255, 255, .8)'; g.beginPath(); g.moveTo(-4.5, -9); g.lineTo(-5.5, -2); g.stroke();
    } else if (t.type === 'honey') {
      const a = t.ang;
      g.fillStyle = '#8A6238'; g.beginPath(); g.roundRect(-8, -1, 16, 8, 3); g.fill(); g.stroke();
      g.save(); g.translate(0, -2); g.rotate(a);
      g.fillStyle = '#5B4636'; g.beginPath(); g.roundRect(2 - k * 6, -4, 12, 8, 3); g.fill(); g.stroke();
      g.restore();
      g.fillStyle = '#F2C641'; g.beginPath(); g.arc(0, -3, 8, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#E0A91E'; g.beginPath(); g.arc(-2, 2, 2, 0, 7); g.fill();
      g.fillStyle = 'rgba(255, 255, 255, .5)'; g.beginPath(); g.arc(-3, -6, 2.2, 0, 7); g.fill();
    } else {
      g.fillStyle = '#FBF6EA'; g.beginPath(); g.moveTo(-7, 6); g.lineTo(-5, -12); g.lineTo(5, -12); g.lineTo(7, 6); g.closePath(); g.fill(); g.stroke();
      g.save(); g.clip(); g.fillStyle = '#D6453D'; g.fillRect(-8, -6, 16, 4); g.fillRect(-8, 1, 16, 4); g.restore();
      g.beginPath(); g.moveTo(-7, 6); g.lineTo(-5, -12); g.lineTo(5, -12); g.lineTo(7, 6); g.closePath(); g.stroke();
      const glow = calm ? 0.5 : 0.4 + 0.3 * Math.abs(Math.sin(time * 3)) + k;
      g.fillStyle = `rgba(242, 198, 65, ${Math.min(0.9, glow) * 0.5})`; g.beginPath(); g.arc(0, -16, 8, 0, 7); g.fill();
      g.fillStyle = '#F2C641'; g.beginPath(); g.roundRect(-4, -19, 8, 7, 2); g.fill(); g.stroke();
      g.fillStyle = '#D6453D'; g.beginPath(); g.moveTo(-5, -19); g.lineTo(0, -24); g.lineTo(5, -19); g.closePath(); g.fill(); g.stroke();
    }
    g.restore();
    // level pips
    for (let i = 0; i <= t.lvl; i++) {
      const px = x - (t.lvl * 4) + i * 8, py = y + 15;
      g.fillStyle = '#F2C641'; g.strokeStyle = INK; g.lineWidth = 1.4;
      g.beginPath(); g.arc(px, py, 3, 0, 7); g.fill(); g.stroke();
    }
  }
  /** A critter at (x, y) facing (dx, dy). */
  function drawEnemy(g, e, x, y, time, calm) {
    const spec = ENEMIES[e.k], R = spec.r * C;
    const face = Math.atan2(e.dy, e.dx);
    const bob = calm ? 0 : Math.sin(time * 14 + e.id) * 1.2;
    g.save(); g.translate(x, y);
    g.strokeStyle = INK; g.lineWidth = 1.6; g.lineJoin = 'round';
    if (spec.fly) {
      g.fillStyle = 'rgba(35, 31, 42, .2)'; g.beginPath(); g.ellipse(0, R + 4, R * 0.8, 2.4, 0, 0, 7); g.fill();
      g.translate(0, -8 + bob);
      const flap = calm ? 0.7 : 0.35 + Math.abs(Math.sin(time * 22 + e.id)) * 0.65;
      g.fillStyle = '#C9B6EC';
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * R * 0.75, -1, R * 0.7, R * 0.55 * flap + 1, s * 0.4, 0, 7); g.fill(); g.stroke(); }
      g.fillStyle = '#7B5CC8'; g.beginPath(); g.ellipse(0, 1, R * 0.35, R * 0.75, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(-2, -R * 0.45, 1.4, 0, 7); g.arc(2, -R * 0.45, 1.4, 0, 7); g.fill();
    } else {
      g.fillStyle = 'rgba(35, 31, 42, .22)'; g.beginPath(); g.ellipse(0, R * 0.8, R, R * 0.3, 0, 0, 7); g.fill();
      g.rotate(face + Math.PI / 2);
      g.translate(0, bob * 0.5);
      if (e.k === 'beetle' || e.k === 'ant') {
        const col = e.k === 'ant' ? '#9C3B2E' : '#4E9F5E';
        const wig = calm ? 0 : Math.sin(time * 20 + e.id) * 1.5;
        g.beginPath();
        for (const s of [-1, 1]) for (const ly of [-0.3, 0.1, 0.5]) { g.moveTo(s * R * 0.6, ly * R); g.lineTo(s * R * 1.15, ly * R + wig * s); }
        g.stroke();
        g.fillStyle = col; g.beginPath(); g.ellipse(0, R * 0.15, R * 0.75, R * 0.85, 0, 0, 7); g.fill(); g.stroke();
        if (e.k === 'beetle') { g.beginPath(); g.moveTo(0, -R * 0.55); g.lineTo(0, R); g.stroke(); }
        g.fillStyle = INK; g.beginPath(); g.ellipse(0, -R * 0.75, R * 0.45, R * 0.35, 0, 0, 7); g.fill();
      } else if (e.k === 'mouse') {
        g.strokeStyle = '#E0679A'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, R * 0.8); g.quadraticCurveTo(R * 0.6, R * 1.3, 0, R * 1.7); g.stroke();
        g.strokeStyle = INK;
        g.fillStyle = '#A7A2AE'; g.beginPath(); g.ellipse(0, R * 0.15, R * 0.65, R * 0.9, 0, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#F4B6CF'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * R * 0.5, -R * 0.55, R * 0.33, 0, 7); g.fill(); g.stroke(); }
        g.fillStyle = INK; g.beginPath(); g.arc(0, -R * 0.95, 1.6, 0, 7); g.fill();
      } else if (e.k === 'snail') {
        g.fillStyle = '#C9B48C'; g.beginPath(); g.ellipse(0, 0, R * 0.45, R * 1.05, 0, 0, 7); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(-2, -R); g.lineTo(-4, -R * 1.35); g.moveTo(2, -R); g.lineTo(4, -R * 1.35); g.stroke();
        g.fillStyle = '#C46A2E'; g.beginPath(); g.arc(0, R * 0.2, R * 0.78, 0, 7); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(35, 31, 42, .6)'; g.beginPath(); g.arc(0, R * 0.2, R * 0.45, 0, 5); g.stroke();
        g.strokeStyle = INK;
      } else if (e.k === 'toad') {
        g.fillStyle = '#6D8F3A'; g.beginPath(); g.ellipse(0, R * 0.1, R * 0.95, R * 0.85, 0, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#88AA4C'; for (const [a, b] of [[-0.4, 0.3], [0.35, 0.5], [0, -0.1]]) { g.beginPath(); g.arc(a * R, b * R, R * 0.13, 0, 7); g.fill(); }
        g.fillStyle = '#FBF6EA'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * R * 0.45, -R * 0.6, R * 0.24, 0, 7); g.fill(); g.stroke(); }
        g.fillStyle = INK; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * R * 0.45, -R * 0.66, R * 0.1, 0, 7); g.fill(); }
        // a little crown
        g.fillStyle = '#F2C641'; g.beginPath(); g.moveTo(-R * 0.35, -R * 0.7); g.lineTo(-R * 0.35, -R * 1.05); g.lineTo(-R * 0.15, -R * 0.88); g.lineTo(0, -R * 1.12); g.lineTo(R * 0.15, -R * 0.88); g.lineTo(R * 0.35, -R * 1.05); g.lineTo(R * 0.35, -R * 0.7); g.closePath(); g.fill(); g.stroke();
      }
    }
    g.restore();
    if (e.slowT > 0) { g.fillStyle = 'rgba(158, 216, 242, .45)'; g.beginPath(); g.arc(x, y - (spec.fly ? 8 : 0), R + 3, 0, 7); g.fill(); }
    if (e.hit > 0) { g.fillStyle = 'rgba(255, 255, 255, .5)'; g.beginPath(); g.arc(x, y - (spec.fly ? 8 : 0), R, 0, 7); g.fill(); }
    if (e.hp < e.max) {
      const bw = Math.max(16, R * 2), by = y - R - (spec.fly ? 14 : 7);
      g.fillStyle = INK; g.fillRect(x - bw / 2 - 1, by - 1, bw + 2, 5);
      g.fillStyle = '#5b5560'; g.fillRect(x - bw / 2, by, bw, 3);
      const f = Math.max(0, e.hp / e.max);
      g.fillStyle = f > 0.5 ? '#6CC04A' : f > 0.25 ? '#F2C641' : '#D6453D'; g.fillRect(x - bw / 2, by, bw * f, 3);
    }
  }
  /** Small icons (24 × 24) for the build menu. */
  const TOWER_SVG = {
    pebble: '<ellipse cx="12" cy="17" rx="8" ry="4.5" fill="#B9C1C9" stroke="#231F2A" stroke-width="1.6"/><rect x="7" y="11" width="10" height="6" rx="2" fill="#A8743F" stroke="#231F2A" stroke-width="1.6"/><path d="M12 13l5-7" stroke="#231F2A" stroke-width="2.6" stroke-linecap="round"/><circle cx="17" cy="6" r="2.6" fill="#9AA3AD" stroke="#231F2A" stroke-width="1.4"/>',
    frost: '<ellipse cx="12" cy="18" rx="8" ry="4" fill="#B9C1C9" stroke="#231F2A" stroke-width="1.6"/><path d="M6.5 15c0-9 2-11 5.5-11s5.5 2 5.5 11z" fill="#9ED8F2" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="16" r="1.8" fill="#FBF6EA" stroke="#231F2A" stroke-width="1.2"/>',
    honey: '<ellipse cx="12" cy="18" rx="8" ry="4" fill="#B9C1C9" stroke="#231F2A" stroke-width="1.6"/><rect x="12" y="7" width="9" height="5" rx="2" fill="#5B4636" stroke="#231F2A" stroke-width="1.5"/><circle cx="11" cy="12" r="5.5" fill="#F2C641" stroke="#231F2A" stroke-width="1.6"/><circle cx="9.3" cy="10" r="1.4" fill="#fff" opacity=".6"/>',
    light: '<ellipse cx="12" cy="20" rx="7" ry="3" fill="#B9C1C9" stroke="#231F2A" stroke-width="1.6"/><path d="M8.5 19l1.5-11h4l1.5 11z" fill="#FBF6EA" stroke="#231F2A" stroke-width="1.5" stroke-linejoin="round"/><path d="M9.4 13h5.2M9 16.5h6" stroke="#D6453D" stroke-width="2"/><rect x="9.5" y="5" width="5" height="3.5" rx="1" fill="#F2C641" stroke="#231F2A" stroke-width="1.3"/><path d="M9 5l3-3 3 3z" fill="#D6453D" stroke="#231F2A" stroke-width="1.2" stroke-linejoin="round"/>',
    up: '<path d="M12 4l7 8h-4v7H9v-7H5z" fill="#F2C641" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/>',
    sell: '<circle cx="12" cy="12" r="8" fill="#F2C641" stroke="#231F2A" stroke-width="1.6"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="#C9971B" stroke-width="1.5"/>',
  };

  /* ---------- Make: a map of your own (js/core/creator.js) ----------
     data: { v: 1, rows: 13 strings of 10 (see MAPS), waves, coins, theme (0 garden, 1 castle, 2 marsh) }
     The check: the rules below, and the maker held the gate in Test (a real-time game has no solver). */
  const MAKE_WAVES = [5, 8, 10, 12, 15, 20, 25, 30];
  const MAKE_COINS = [100, 150, 200, 250, 300, 400];
  function validMap(d) {
    if (!d || typeof d !== 'object' || d.v !== 1) return [T('The map is damaged.', 'De kaart is beschadigd.')];
    const errs = parseMap(d.rows).errors.slice();
    if (!MAKE_WAVES.includes(d.waves)) errs.push(T('Pick a number of waves.', 'Kies een aantal golven.'));
    if (!MAKE_COINS.includes(d.coins)) errs.push(T('Pick the coins at the start.', 'Kies de munten bij de start.'));
    if (![0, 1, 2].includes(d.theme)) errs.push(T('Pick a look.', 'Kies een uiterlijk.'));
    return errs;
  }
  function thumbMap(d) {
    const ok = d && Array.isArray(d.rows) && d.rows.length === ROWS;
    const P = THEMES[(d && d.theme) || 0] || THEMES[0];
    const s = 3.4, ox = (48 - COLS * s) / 2, oy = (48 - ROWS * s) / 2;
    let out = `<rect x="${ox}" y="${oy}" width="${COLS * s}" height="${ROWS * s}" rx="3" fill="${P.g1}"/>`;
    if (ok) for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const ch = String(d.rows[y] || '')[x];
      const col = ch === '#' ? P.path : ch === 'S' ? '#5A4130' : ch === 'G' ? '#D6453D' : ch === 'T' ? '#3F7A4E' : ch === '~' ? '#5FA8CF' : ch === 'r' ? '#8E969F' : null;
      if (col) out += `<rect x="${(ox + x * s).toFixed(1)}" y="${(oy + y * s).toFixed(1)}" width="${s}" height="${s}" fill="${col}"/>`;
    }
    return `${out}<rect x="${ox}" y="${oy}" width="${COLS * s}" height="${ROWS * s}" rx="3" fill="none" stroke="#231F2A" stroke-width="1.5"/>`;
  }
  function mapEditor(root, ed) {
    const { h } = ed;
    const d = ed.data;
    let rows = d.rows.map((r) => r.split(''));
    let tool = '#', painting = null;
    const store = () => { d.rows = rows.map((r) => r.join('')); ed.change(); draw(); };
    const TOOLS = [['#', T('Path', 'Pad')], ['.', T('Grass', 'Gras')], ['T', T('Tree', 'Boom')], ['~', T('Water', 'Water')], ['r', T('Wall', 'Muur')], ['S', T('Start', 'Start')], ['G', T('Gate', 'Poort')]];
    const tools = ed.seg(TOOLS, tool, (v) => { tool = v; });
    const status = h('p', { class: 'tw-ed-st' });
    const main = h('div', { class: 'tw-mk-main' });
    const { wrap, cv, g, pt } = ed.canvas(W, H, main);
    wrap.classList.add('tw-wrap', 'tw-ed');
    root.append(h('div', { class: 'tw-mk' }, main, h('div', { class: 'tw-mk-side' },
      ed.panel(T('Draw', 'Tekenen'), tools,
        ed.hint(T('Draw one path from the start to the gate. Grass is where towers go; trees, water and walls block building.', 'Teken één pad van de start naar de poort. Op gras komen torens; bomen, water en muren houden bouwen tegen.')),
        status,
        ed.tools(ed.btn(T('Mirror', 'Spiegel'), () => { rows = mirror(d.rows).map((r) => r.split('')); store(); }, '', 'restart'),
          ed.btn(T('Empty', 'Leeg'), () => { rows = Array.from({ length: ROWS }, () => Array(COLS).fill('.')); store(); }, 'ghost', 'erase'))),
      ed.panel(T('Round', 'Ronde'),
        ed.choice(MAKE_WAVES.map((n) => [n, T(`${n} waves`, `${n} golven`)]), d.waves, (v) => { d.waves = v; ed.change(); }, T('Waves', 'Golven')),
        ed.choice(MAKE_COINS.map((n) => [n, T(`${n} coins`, `${n} munten`)]), d.coins, (v) => { d.coins = v; ed.change(); }, T('Coins', 'Munten')),
        ed.seg([[0, WORLD_NAMES[0]], [1, WORLD_NAMES[1]], [2, WORLD_NAMES[2]]], d.theme, (v) => { d.theme = v; ed.change(); draw(); })))));
    const cellAt = (e) => { const p = pt(e), x = Math.floor(p.x / C), y = Math.floor(p.y / C); return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null; };
    function put(at) {
      const cur = rows[at.y][at.x];
      if (painting === 'S' || painting === 'G') {
        for (const r of rows) for (let i = 0; i < COLS; i++) if (r[i] === painting) r[i] = '#';
        rows[at.y][at.x] = painting;
        return true;
      }
      if (cur === painting) return false;
      rows[at.y][at.x] = painting;
      return true;
    }
    ed.on(cv, 'pointerdown', (e) => {
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* not supported */ }
      const at = cellAt(e);
      if (!at) return;
      // tapping a path square with the path tool erases it
      painting = tool === '#' && rows[at.y][at.x] === '#' ? '.' : tool;
      if (put(at)) store();
      if (painting === 'S' || painting === 'G') painting = null;
    });
    ed.on(cv, 'pointermove', (e) => { if (!painting) return; const at = cellAt(e); if (at && put(at)) store(); });
    const end = () => { painting = null; };
    ed.on(cv, 'pointerup', end); ed.on(cv, 'pointercancel', end);
    function draw() {
      const m = parseMap(d.rows);
      g.clearRect(0, 0, W, H);
      const P = THEMES[d.theme] || THEMES[0];
      if (m.errors.length || !m.path) {
        // a broken map: draw the cells plainly, so the maker can see and fix it
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
          const ch = rows[y][x];
          g.fillStyle = (x + y) % 2 ? P.g1 : P.g2;
          if (ch === '#') g.fillStyle = P.path;
          if (ch === 'T') g.fillStyle = '#3F7A4E';
          if (ch === '~') g.fillStyle = '#5FA8CF';
          if (ch === 'r') g.fillStyle = '#8E969F';
          g.fillRect(x * C, y * C, C, C);
          if (ch === 'S' || ch === 'G') {
            g.fillStyle = P.path; g.fillRect(x * C, y * C, C, C);
            if (ch === 'G') drawGate(g, x * C + C / 2, y * C + C / 2);
            else { g.fillStyle = '#5A4130'; g.beginPath(); g.ellipse(x * C + C / 2, y * C + C / 2, 11, 8, 0, 0, 7); g.fill(); }
          }
        }
        status.textContent = m.errors[0] || '';
      } else {
        drawMap(g, m, d.theme);
        status.textContent = T(`Path of ${m.path.length} squares`, `Pad van ${m.path.length} vakjes`);
      }
      g.strokeStyle = 'rgba(35, 31, 42, .12)'; g.lineWidth = 1;
      for (let x = 1; x < COLS; x++) { g.beginPath(); g.moveTo(x * C, 0); g.lineTo(x * C, H); g.stroke(); }
      for (let y = 1; y < ROWS; y++) { g.beginPath(); g.moveTo(0, y * C); g.lineTo(W, y * C); g.stroke(); }
    }
    draw();
  }
  const CREATE = {
    check: 'beaten',
    blank: () => ({ v: 1, rows: MAPS[0].slice(), waves: 10, coins: 200, theme: 0 }),
    editor: mapEditor,
    validate: validMap,
    summary: (d) => T(`${d.waves} waves · ${d.coins} coins`, `${d.waves} golven · ${d.coins} munten`),
    thumb: thumbMap,
    options: () => ({}),
    css: `
    .tw-ed canvas { cursor: crosshair; }
    .tw-mk { display: flex; flex-direction: column; gap: 16px; align-items: center; width: 100%; }
    .tw-mk-main { display: flex; flex-direction: column; align-items: center; width: 100%; max-width: 420px; }
    .tw-mk-side { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 420px; }
    .tw-mk-side .choice, .tw-mk-side .choice-btn { width: 100%; }
    .tw-mk-side .choice-btn { justify-content: space-between; }
    .tw-mk-side .seg { flex-wrap: wrap; }
    .tw-ed-st { margin: 0; font: 800 14px var(--round, system-ui); color: var(--ink); }
    @container mk-stage (min-width: 740px) {
      .tw-mk { display: grid; grid-template-columns: minmax(0, 420px) minmax(240px, 300px); justify-content: center; align-items: start; gap: 22px; }
    }
    `,
  };

  App.register({
    id: 'tower-watch',
    name: T('Tower Watch', 'Torenwacht'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-13',
    desc: T('Build towers along the winding path and keep the critters away from the castle gate.', 'Bouw torens langs het kronkelpad en houd de beestjes weg van de kasteelpoort.'),
    tags: 'tower defense defence waves towers castle garden strategy bloons',
    icon: '<path d="M6 21V10h12v11M6 10V5h2.5v2h2V5h3v2h2V5H18v5"/><path d="M10 21v-3.5a2 2 0 0 1 4 0V21M4 21h16"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="41" rx="14" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<path d="M24 13V4.5" stroke="#231F2A" stroke-width="2" stroke-linecap="round"/><path d="M24 4.5l9 2.6-9 2.6z" fill="#F2C641" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="M14.5 22h19l-1.6 18.5H16.1z" fill="#7D8590" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M14.5 19.5h19l-1.6 18.5H16.1z" fill="#C9CFD6" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M12 12.5h5v3h3.4v-3h7.2v3H31v-3h5v8H12z" fill="#E4E8EC" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M20.5 38v-5.5a3.5 3.5 0 0 1 7 0V38z" fill="#8A6238" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
      '<rect x="22" y="23.5" width="4" height="5" rx="2" fill="#231F2A"/><path d="M17.5 22.5l.6 9" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".75"/>',
    help: T(`<p>Critters walk the path from their burrow to your castle gate. Tap a grass square to build a tower beside the path, and tap a tower to upgrade it (twice) or sell it.</p>
      <ul><li><b>Pebble thrower</b>: quick single shots, also at flyers.</li>
      <li><b>Frost bell</b>: rings now and then and slows every walking critter around it.</li>
      <li><b>Honey cannon</b>: a sticky blob that hurts a whole group. It can't reach flyers.</li>
      <li><b>Lighthouse</b>: the longest reach, and double damage to flyers.</li></ul>
      <p><b>Mice</b> are fast, <b>snails</b> wear a shell that takes some damage off every hit, <b>moths</b> fly (only pebbles and lighthouses reach them), <b>ants</b> come in swarms, and every tenth wave the <b>toad king</b> comes along. A critter that reaches the gate costs a life, the toad king five.</p>
      <p>Every critter pays coins, every wave you clear pays a bonus, and <b>Next wave</b> starts the next one early for a coin per second left on the clock. 2× runs the game twice as fast.</p>
      <p>Score: 100 per wave cleared, 25 per life left and your coins. In the <b>levels</b> you hold the gate for a set number of waves; stars go by the lives you keep.</p>`,
    `<p>Beestjes lopen over het pad van hun hol naar je kasteelpoort. Tik op een grasvakje om naast het pad een toren te bouwen, en tik op een toren om hem te verbeteren (twee keer) of te verkopen.</p>
      <ul><li><b>Kiezelwerper</b>: snelle losse schoten, ook op vliegers.</li>
      <li><b>Vorstbel</b>: luidt af en toe en vertraagt elk lopend beestje eromheen.</li>
      <li><b>Honingkanon</b>: een kleverige klodder die een hele groep raakt. Kan niet bij vliegers.</li>
      <li><b>Vuurtoren</b>: het verste bereik, en dubbele schade aan vliegers.</li></ul>
      <p><b>Muizen</b> zijn snel, <b>slakken</b> dragen een huisje dat van elke treffer wat schade afhaalt, <b>motten</b> vliegen (alleen kiezels en vuurtorens raken ze), <b>mieren</b> komen in zwermen, en elke tiende golf komt de <b>paddenkoning</b> langs. Een beestje dat de poort haalt kost een leven, de paddenkoning vijf.</p>
      <p>Elk beestje levert munten op, elke golf die je opruimt een bonus, en <b>Volgende golf</b> start de volgende eerder, voor een munt per seconde die nog op de klok stond. 2× laat het spel twee keer zo snel lopen.</p>
      <p>Score: 100 per opgeruimde golf, 25 per leven dat over is en je munten. In de <b>levels</b> houd je de poort een vast aantal golven; de sterren hangen af van de levens die je houdt.</p>`),
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Move the cursor over the map', 'Cursor over de kaart bewegen') },
      { keys: 'Enter', pad: 'A', touch: T('Tap a square or a tower', 'Tik op een vakje of een toren'), do: T('Build, or open a tower', 'Bouwen, of een toren openen') },
      { keys: ['1', '2', '3', '4'], do: T('Build a tower at the cursor', 'Toren bouwen bij de cursor') },
      { keys: ['U', 'S'], do: T('Upgrade or sell the tower at the cursor', 'Toren bij de cursor verbeteren of verkopen') },
      { keys: ['N', 'Space'], pad: 'X', touch: T('Tap Next wave', 'Tik op Volgende golf'), do: T('Start the next wave', 'Volgende golf starten') },
      { keys: 'F', pad: 'Y', touch: T('Tap 2×', 'Tik op 2×'), do: T('Normal or double speed', 'Normale of dubbele snelheid') },
      { keys: 'P', touch: T('Tap Pause', 'Tik op Pauze'), do: T('Pause', 'Pauze') },
    ],
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (s) => { const v = s.get('best:score', null); return v ? v + T(' points', ' punten') : null; },
    css,
    tune: TUNE,
    create: CREATE,
    levels: {
      count: 30,
      get: towerLevel,
      endless: (k, n) => towerLevel(n, k),
      worlds: [[T('Garden', 'Tuin'), 1], [T('Castle', 'Kasteel'), 11], [T('Marsh', 'Moeras'), 21]],
    },
    achievements: [
      { id: 'boss', name: T('Toad Tamer', 'Paddentemmer'), desc: T('Defeat the toad king.', 'Versla de paddenkoning.'), icon: 'crown', test: (e) => e.data && e.data.bosses >= 1 },
      { id: 'flawless', name: T('Not One Through', 'Niemand erdoor'), desc: T('Hold the gate without losing a life.', 'Houd de poort zonder een leven te verliezen.'), icon: 'starFill', test: (e) => e.win && e.data && e.data.leaked === 0 },
      { id: 'max', name: T('Top Floor', 'Bovenste verdieping'), desc: T('Upgrade a tower all the way.', 'Verbeter een toren helemaal.'), icon: 'trophy', test: (e) => e.data && e.data.maxLevel >= 3 },
      { id: 'early', name: T('Bring It On', 'Kom maar op'), desc: T('Call five waves early in one game.', 'Roep in één potje vijf golven eerder op.'), icon: 'bolt', test: (e) => e.data && e.data.early >= 5 },
      { id: 'twenty', name: T('Watchkeeper', 'Wachter'), desc: T('Clear 20 waves in one game.', 'Ruim 20 golven op in één potje.'), icon: 'chart', test: (e) => e.data && e.data.cleared >= 20 },
    ],

    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      // Make: a map someone built (checked again here: it can come from a link)
      const custom = ctx.custom ? (validMap(ctx.custom).length ? false : ctx.custom) : null;
      if (custom === false) { root.append(ctx.placeholder({ big: true, alert: true, art: 'x', text: T('This map is damaged and cannot be played.', 'Deze kaart is beschadigd en kan niet gespeeld worden.') })); return; }
      const seed = Math.floor(ctx.rng.next() * 4294967296);
      let cfg;
      if (custom) cfg = { rows: custom.rows, waves: custom.waves, coins: custom.coins, hp: 1, world: 1, theme: custom.theme };
      else if (lvl) {
        const o = { map: ctx.option('map', 0), mir: ctx.option('mir', 0), waves: ctx.option('waves', 8), coins: ctx.option('coins', 150), hp: ctx.option('hp', 1), world: ctx.option('world', 0) };
        const m = MAPS[o.map] || MAPS[0];
        cfg = { rows: o.mir ? mirror(m) : m, waves: o.waves, coins: o.coins + (ctx.tune('coins') - 170), hp: o.hp, world: o.world, theme: Math.floor((o.map || 0) / 5) };
      } else {
        const diff = ctx.option('diff', 'normal'), D = DIFF[diff] || DIFF.normal;
        let mi;
        if (ctx.mode === 'daily') mi = Math.floor(ctx.rng.next() * MAPS.length);
        else mi = SOLO_MAPS[ctx.option('map', 'garden')] != null ? SOLO_MAPS[ctx.option('map', 'garden')] : 1;
        const mir = ctx.mode === 'daily' && ctx.rng.next() < 0.5;
        cfg = { rows: mir ? mirror(MAPS[mi]) : MAPS[mi], waves: 20, coins: D.coins + (ctx.tune('coins') - 170), hp: D.hp, world: 1, theme: Math.floor(mi / 5) };
      }
      cfg.coins = Math.max(40, cfg.coins);
      cfg.lives = ctx.tune('lives');
      cfg.seed = seed;
      cfg.tune = (k) => ctx.tune(k);
      const sim = makeSim(cfg);
      const map = sim.map;
      const best = ctx.best('score') || 0;

      const bar = ctx.bar([
        { key: 'w', label: T('Wave', 'Golf'), value: `0/${cfg.waves}` },
        { key: 'l', label: T('Lives', 'Levens'), value: sim.lives },
        { key: 'c', label: T('Coins', 'Munten'), value: sim.coins },
      ]);
      root.appendChild(bar);
      if (!lvl && !custom) {
        const segs = [];
        if (ctx.mode !== 'daily') segs.push(ctx.optionSeg('map', [['garden', WORLD_NAMES[0]], ['castle', WORLD_NAMES[1]], ['marsh', WORLD_NAMES[2]]], 'garden'));
        segs.push(ctx.optionSeg('diff', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal'));
        root.appendChild(h('div', { class: 'g-row' }, segs));
      }
      const { wrap, cv, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('tw-wrap');
      const calm = App.reducedMotion();
      const release = App.wake && App.wake.hold ? App.wake.hold() : null;
      if (release) ctx.cleanup(release);

      // the map is drawn once
      const dpr = Math.min(3, devicePixelRatio || 1);
      const bg = document.createElement('canvas');
      bg.width = W * dpr; bg.height = H * dpr;
      const bgc = bg.getContext('2d');
      bgc.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawMap(bgc, map, cfg.theme);

      // controls under the map
      const nextBtn = h('button', { class: 'btn tw-next', type: 'button', onclick: () => callNext() });
      const speedBtn = h('button', { class: 'btn ghost', type: 'button', 'aria-pressed': 'false', onclick: () => toggleSpeed() }, '1×');
      const pauseBtn = h('button', { class: 'btn ghost', type: 'button', 'aria-label': T('Pause', 'Pauze'), onclick: () => (state === 'paused' ? resume() : pause()) }, App.icon('pause'));
      root.appendChild(h('div', { class: 'tw-ctl' }, nextBtn, speedBtn, pauseBtn));
      const status = h('p', { class: 'tw-status', 'aria-live': 'polite' }, T('Build towers beside the path, then start the first wave.', 'Bouw torens naast het pad en start dan de eerste golf.'));
      root.appendChild(status);
      const touch = matchMedia('(pointer: coarse)').matches;
      root.appendChild(h('p', { class: 'tw-hint' }, touch
        ? T('Tap grass to build, tap a tower to upgrade or sell.', 'Tik op gras om te bouwen, tik op een toren om te verbeteren of te verkopen.')
        : T('Click or use the arrows and Enter · 1–4 build · U upgrade · S sell · N next wave · F speed · P pause', 'Klik of gebruik de pijltjes en Enter · 1–4 bouwen · U verbeteren · S verkopen · N volgende golf · F snelheid · P pauze')));

      // state
      let state = 'build'; // build (before the first wave) · play · paused · over
      let fast = false, acc = 0, time = 0, overT = 0, finished = false, shake = 0;
      const cur = { x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2), show: false };
      let sel = null; // { x, y } the square whose menu is open
      let preview = null; // a tower type whose range is shown on the selected square
      const floats = [], parts = [], rings = [], beams = [];

      /* ---------- the menu over the map ---------- */
      const menu = h('div', { class: 'tw-menu', role: 'dialog', 'aria-label': T('Build menu', 'Bouwmenu') });
      function closeMenu() { sel = null; preview = null; menu.remove(); }
      function openMenu(x, y, focus) {
        sel = { x, y }; preview = null;
        renderMenu();
        if (!menu.parentNode) wrap.appendChild(menu);
        placeMenu();
        if (focus) { const b = menu.querySelector('button:not([disabled])') || menu.querySelector('button'); if (b) b.focus(); }
      }
      function optBtn(svg, label, cost, onClick, disabled, cls, aria) {
        const b = h('button', { type: 'button', class: `tw-opt${cls ? ` ${cls}` : ''}`, 'aria-label': aria || label, disabled: disabled ? true : null, onclick: (e) => { e.stopPropagation(); onClick(); } },
          h('span', { html: `<svg viewBox="0 0 24 24">${svg}</svg>` }), h('span', null, label), h('span', { class: 'tw-cost' }, String(cost)));
        return b;
      }
      function renderMenu() {
        if (!sel) return;
        const t = sim.towerAt(sel.x, sel.y);
        menu.replaceChildren();
        if (t) {
          const up = sim.upgradeCost(t);
          menu.append(h('h4', null, `${TOWER_NAME[t.type]()} · ${T('level', 'niveau')} ${t.lvl + 1}`), h('p', { class: 'tw-info' }, TOWER_INFO[t.type]()));
          const row = h('div', { class: 'tw-row' });
          if (up != null) {
            const ub = optBtn(TOWER_SVG.up, T('Upgrade', 'Verbeter'), up, () => doUpgrade(sel.x, sel.y), sim.coins < up, '', T(`Upgrade for ${up} coins`, `Verbeteren voor ${up} munten`));
            ctx.on(ub, 'pointerenter', () => { preview = 'up'; }); ctx.on(ub, 'focus', () => { preview = 'up'; });
            row.append(ub);
          }
          row.append(optBtn(TOWER_SVG.sell, T('Sell', 'Verkoop'), `+${sim.refund(t)}`, () => doSell(sel.x, sel.y), false, 'sell', T(`Sell for ${sim.refund(t)} coins`, `Verkopen voor ${sim.refund(t)} munten`)));
          menu.append(row);
        } else {
          menu.append(h('h4', null, T('Build a tower', 'Bouw een toren')));
          const info = h('p', { class: 'tw-info' }, T('Pick one. Tap again to close.', 'Kies er een. Tik nog eens om te sluiten.'));
          const row = h('div', { class: 'tw-row' });
          TOWER_IDS.forEach((id, i) => {
            const cost = TOWERS[id].cost[0];
            const b = optBtn(TOWER_SVG[id], TOWER_NAME[id]().split(' ')[0], cost, () => doBuild(sel.x, sel.y, id), sim.coins < cost, '', `${TOWER_NAME[id]()}, ${T(`${cost} coins`, `${cost} munten`)} (${i + 1})`);
            const show = () => { preview = id; info.textContent = `${TOWER_NAME[id]()}: ${TOWER_INFO[id]()}`; };
            ctx.on(b, 'pointerenter', show); ctx.on(b, 'focus', show);
            row.append(b);
          });
          menu.append(row, info);
        }
      }
      function placeMenu() {
        if (!sel || !menu.parentNode) return;
        const r = cv.getBoundingClientRect(), wr = wrap.getBoundingClientRect(), k = r.width / W;
        const mw = menu.offsetWidth, mh = menu.offsetHeight;
        const cx = r.left - wr.left + (sel.x + 0.5) * C * k, top = r.top - wr.top + sel.y * C * k, bottom = top + C * k;
        let y = sel.y < ROWS / 2 ? bottom + 6 : top - mh - 6;
        y = Math.max(4, Math.min(wr.height - mh - 4, y));
        const x = Math.max(4, Math.min(wr.width - mw - 4, cx - mw / 2));
        menu.style.left = `${x}px`; menu.style.top = `${y}px`;
      }
      ctx.on(window, 'resize', placeMenu);

      /* ---------- actions ---------- */
      function refresh() {
        bar.set('w', `${sim.wave}/${Number.isFinite(cfg.waves) ? cfg.waves : '∞'}`);
        bar.set('l', sim.lives);
        bar.set('c', sim.coins);
        const b = sim.bonusNow();
        if (sim.wave === 0) { nextBtn.replaceChildren(App.icon('play'), T('Start wave 1', 'Start golf 1')); }
        else nextBtn.replaceChildren(App.icon('arrowR'), T('Next wave', 'Volgende golf') + (b ? ` +${b}` : ''));
        nextBtn.disabled = !sim.canNext() || state === 'over';
        ctx.live(sim.score());
      }
      let lastKey = '';
      function refreshMenu() {
        if (!sel) return;
        const t = sim.towerAt(sel.x, sel.y);
        const k = `${t ? t.type + t.lvl : '-'}:${sim.coins}`;
        if (k === lastKey) return;
        lastKey = k;
        const had = menu.contains(document.activeElement) ? [...menu.querySelectorAll('button')].indexOf(document.activeElement) : -1;
        renderMenu();
        placeMenu();
        if (had >= 0) { const bs = menu.querySelectorAll('button'); const b = bs[Math.min(had, bs.length - 1)]; if (b) b.focus(); }
      }
      function doBuild(x, y, type) {
        if (state === 'over' || state === 'paused') return false;
        if (!sim.build(x, y, type)) { if (sim.canBuild(x, y)) { ctx.toast(T('Not enough coins', 'Niet genoeg munten')); ctx.sfx.bad(); } return false; }
        ctx.sfx.tap();
        ctx.tone(520, 0.08, 'triangle', 0.05);
        closeMenu(); drain(); refresh();
        return true;
      }
      function doUpgrade(x, y) {
        if (state === 'over' || state === 'paused') return false;
        if (!sim.upgrade(x, y)) { ctx.sfx.bad(); return false; }
        ctx.tone(660, 0.08, 'triangle', 0.05); ctx.timeout(() => ctx.tone(990, 0.1, 'triangle', 0.04), 70);
        lastKey = ''; refreshMenu(); drain(); refresh();
        return true;
      }
      function doSell(x, y) {
        if (state === 'over' || state === 'paused') return false;
        if (!sim.sell(x, y)) return false;
        ctx.tone(440, 0.1, 'sine', 0.04);
        closeMenu(); drain(); refresh();
        return true;
      }
      function callNext() {
        if (state === 'over' || !sim.canNext()) return;
        if (state === 'paused') resume();
        if (state === 'build') state = 'play';
        sim.next();
        drain(); refresh();
      }
      function toggleSpeed() {
        fast = !fast;
        speedBtn.textContent = fast ? '2×' : '1×';
        speedBtn.setAttribute('aria-pressed', String(fast));
        speedBtn.classList.toggle('active', fast);
      }

      // overlay and pause
      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      ctx.on(ov, 'pointerup', (e) => { e.stopPropagation(); resume(); });
      function pause() {
        if (state !== 'play') return;
        state = 'paused';
        closeMenu();
        pauseBtn.replaceChildren(App.icon('play')); pauseBtn.setAttribute('aria-label', T('Continue', 'Verder'));
        showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan'));
      }
      function resume() {
        if (state !== 'paused') return;
        state = 'play';
        ov.remove();
        pauseBtn.replaceChildren(App.icon('pause')); pauseBtn.setAttribute('aria-label', T('Pause', 'Pauze'));
      }
      ctx.on(document, 'visibilitychange', () => { if (document.hidden) pause(); });
      ctx.on(window, 'blur', pause);

      // pointer: tap a square
      const cellAt = (e) => { const p = pt(e), x = Math.floor(p.x / C), y = Math.floor(p.y / C); return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null; };
      ctx.on(cv, 'pointerdown', (e) => {
        e.preventDefault();
        if (state === 'over' || state === 'paused') return;
        const at = cellAt(e);
        if (!at) return;
        cur.x = at.x; cur.y = at.y; cur.show = false;
        tapCell(at.x, at.y, false);
      });
      function tapCell(x, y, focus) {
        if (sel && sel.x === x && sel.y === y) { closeMenu(); return; }
        if (sim.towerAt(x, y) || sim.canBuild(x, y)) { lastKey = ''; openMenu(x, y, focus); ctx.sfx.tap(); }
        else closeMenu();
      }

      // keyboard (and the controller through it)
      const MOVE = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      ctx.keys((e) => {
        const k = e.key, onBtn = e.target && e.target.closest && e.target.closest('button');
        const inMenu = onBtn && menu.contains(e.target);
        if (k === 'Escape' || k === 'GamepadB') {
          if (sel) { e.preventDefault(); closeMenu(); }
          return;
        }
        if (state === 'over') return;
        if (MOVE[k]) {
          if (inMenu && (k === 'ArrowLeft' || k === 'ArrowRight')) {
            e.preventDefault();
            const bs = [...menu.querySelectorAll('button')], i = bs.indexOf(e.target);
            const n = bs[(i + (k === 'ArrowLeft' ? -1 : 1) + bs.length) % bs.length];
            if (n) n.focus();
            return;
          }
          if (onBtn && !inMenu) return; // the buttons under the map: let the shell move the focus
          e.preventDefault();
          if (sel) closeMenu();
          if (document.activeElement && menu.contains(document.activeElement)) document.activeElement.blur();
          const [dx, dy] = MOVE[k];
          if (cur.show) { cur.x = Math.max(0, Math.min(COLS - 1, cur.x + dx)); cur.y = Math.max(0, Math.min(ROWS - 1, cur.y + dy)); }
          cur.show = true;
          return;
        }
        if (onBtn) return; // Enter and Space on a focused button press it
        if (k === 'Enter') { e.preventDefault(); if (state === 'paused') { resume(); return; } cur.show = true; tapCell(cur.x, cur.y, true); return; }
        if (k === 'n' || k === 'N' || k === ' ' || k === 'GamepadX') { e.preventDefault(); callNext(); return; }
        if (k === 'f' || k === 'F' || k === 'GamepadY') { e.preventDefault(); toggleSpeed(); return; }
        if (k === 'p' || k === 'P') { e.preventDefault(); if (state === 'paused') resume(); else pause(); return; }
        if (/^[1-4]$/.test(k)) { e.preventDefault(); const at = sel || cur; cur.show = !sel || cur.show; doBuild(at.x, at.y, TOWER_IDS[+k - 1]); return; }
        if (k === 'u' || k === 'U') { e.preventDefault(); const at = sel || cur; doUpgrade(at.x, at.y); return; }
        if (k === 's' || k === 'S') { e.preventDefault(); const at = sel || cur; doSell(at.x, at.y); }
      });

      /* ---------- what the simulation reports: sound, particles, coins ---------- */
      function drain() {
        for (const e of sim.events) {
          if (e.k === 'kill') {
            floats.push({ x: e.x * C, y: e.y * C - (e.fly ? 8 : 0), text: `+${e.n}`, t: 0, col: '#F2C641' });
            const n = calm ? 4 : e.e === 'toad' ? 22 : 9;
            const col = { beetle: '#4E9F5E', mouse: '#A7A2AE', snail: '#C46A2E', moth: '#C9B6EC', ant: '#9C3B2E', toad: '#6D8F3A' }[e.e];
            for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + time, v = 30 + ((i * 37) % 40); parts.push({ x: e.x * C, y: e.y * C - (e.fly ? 8 : 0), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, t: 0, life: 0.5, col, r: 2.5 }); }
            ctx.tone(e.e === 'toad' ? 180 : 700 + ((e.n * 53) % 300), 0.07, 'square', 0.025);
            if (e.e === 'toad') { ctx.sfx.good(); if (!calm) shake = 0.35; }
          } else if (e.k === 'leak') {
            ctx.sfx.bad(); ctx.vibrate(e.n > 1 ? [30, 40, 30] : 25);
            if (!calm) shake = Math.max(shake, 0.25);
            floats.push({ x: map.G[0] * C + C / 2, y: map.G[1] * C, text: `−${e.n}`, t: 0, col: '#D6453D' });
          } else if (e.k === 'cleared') {
            const txt = T(`Wave ${e.n} cleared +${e.bonus}`, `Golf ${e.n} opgeruimd +${e.bonus}`);
            floats.push({ x: W / 2, y: H / 2, text: txt, t: 0, col: '#FBF6EA', big: true });
            status.textContent = txt;
            ctx.tone(660, 0.1, 'sine', 0.05); ctx.timeout(() => ctx.tone(880, 0.14, 'sine', 0.05), 90);
          } else if (e.k === 'wave') {
            const plan = wavePlan(e.n, cfg.world || 0, sim.seed).map(([kk]) => ENEMY_NAME[kk]());
            const txt = `${T(`Wave ${e.n}`, `Golf ${e.n}`)}: ${[...new Set(plan)].join(', ')}`;
            floats.push({ x: W / 2, y: 64, text: txt, t: 0, col: '#FBF6EA', big: true });
            status.textContent = txt;
          } else if (e.k === 'early') {
            floats.push({ x: W / 2, y: H - 30, text: T(`Early +${e.n}`, `Vroeg +${e.n}`), t: 0, col: '#F2C641' });
          } else if (e.k === 'ring') rings.push({ x: e.x * C, y: e.y * C, r: e.r * C, t: 0 });
          else if (e.k === 'beam') beams.push({ x: e.x * C, y: e.y * C - 16, tx: e.tx * C, ty: e.ty * C, t: 0 });
          else if (e.k === 'splash') {
            rings.push({ x: e.x * C, y: e.y * C, r: e.r * C, t: 0, honey: true });
            for (let i = 0; i < (calm ? 3 : 8); i++) { const a = i * 0.785, v = 40 + (i % 3) * 15; parts.push({ x: e.x * C, y: e.y * C, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, t: 0, life: 0.45, col: '#F2C641', r: 3 }); }
          } else if (e.k === 'shot') { if (e.type === 'honey') ctx.tone(150, 0.08, 'sine', 0.03); }
          else if (e.k === 'build' || e.k === 'upgrade') {
            for (let i = 0; i < (calm ? 3 : 10); i++) { const a = (i / 10) * Math.PI * 2; parts.push({ x: e.x * C, y: e.y * C + 6, vx: Math.cos(a) * 45, vy: Math.sin(a) * 20 - 15, t: 0, life: 0.4, col: '#E8DCC0', r: 3 }); }
          } else if (e.k === 'sell') floats.push({ x: e.x * C, y: e.y * C, text: `+${e.n}`, t: 0, col: '#9BD08A' });
          else if (e.k === 'over') { state = 'over'; overT = 0; closeMenu(); status.textContent = e.won ? T('The gate held!', 'De poort hield stand!') : T('The gate fell.', 'De poort is gevallen.'); }
        }
        sim.events.length = 0;
      }

      function finish() {
        if (finished) return;
        finished = true;
        const score = sim.score();
        const data = { lives: sim.lives, maxLives: sim.maxLives, leaked: sim.leaked, cleared: sim.cleared, waves: sim.wave, kills: sim.kills, bosses: sim.bosses, early: sim.early, maxLevel: sim.maxLevel, built: sim.built };
        const stats = [['Score', score], [T('Waves cleared', 'Golven opgeruimd'), `${sim.cleared}/${cfg.waves}`], [T('Lives left', 'Levens over'), `${sim.lives}/${sim.maxLives}`], [T('Critters stopped', 'Beestjes tegengehouden'), sim.kills], [T('Coins left', 'Munten over'), sim.coins]];
        if (!lvl && !custom) ctx.setBest('score', score, 'max');
        const won = sim.won;
        ctx.finish({
          win: won, score, data, stats,
          title: won ? (sim.leaked ? T('The gate held', 'De poort hield stand') : T('Not one got through', 'Niemand kwam erdoor')) : T('The gate fell', 'De poort is gevallen'),
          text: won ? T(`You held the gate for ${cfg.waves} waves with ${sim.lives} ${sim.lives === 1 ? 'life' : 'lives'} left.`, `Je hield de poort ${cfg.waves} golven lang, met nog ${sim.lives} ${sim.lives === 1 ? 'leven' : 'levens'} over.`)
            : T(`The critters broke through in wave ${sim.wave}.`, `De beestjes braken door in golf ${sim.wave}.`) + (best && score > best && !lvl ? ` ${T('New best!', 'Nieuw record!')}` : ''),
          shareGrid: [Array.from({ length: Math.min(10, cfg.waves) }, (_, i) => (i < Math.round((sim.cleared / cfg.waves) * Math.min(10, cfg.waves)) ? '🟩' : '⬜')).join('')],
        });
      }

      /* ---------- the loop: fixed steps, drawn every frame ---------- */
      ctx.loop((dt) => {
        if (document.querySelector('.modal-bg')) pause();
        time += dt;
        if (state === 'play') {
          acc += dt * (fast ? 2 : 1);
          let n = 0;
          while (acc >= STEP && n < 8 && !sim.over) { sim.step(); acc -= STEP; n++; }
          if (n >= 8) acc = 0;
          if (sim.events.length) { drain(); refresh(); }
          else if (time % 0.25 < dt) refresh();
          refreshMenu();
        } else if (state === 'over') {
          overT += dt;
          if (overT > 1.2) finish();
        }
        for (const f of floats) f.t += dt;
        for (let i = floats.length - 1; i >= 0; i--) if (floats[i].t > (floats[i].big ? 2.2 : 1.2)) floats.splice(i, 1);
        for (const p of parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 * dt; }
        for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t > parts[i].life) parts.splice(i, 1);
        for (const r of rings) r.t += dt;
        for (let i = rings.length - 1; i >= 0; i--) if (rings[i].t > 0.45) rings.splice(i, 1);
        for (const b of beams) b.t += dt;
        for (let i = beams.length - 1; i >= 0; i--) if (beams[i].t > 0.16) beams.splice(i, 1);
        if (shake > 0) shake -= dt;
        draw();
      });

      function rangeCircle(x, y, r, dashed, col) {
        g.save();
        g.fillStyle = col || 'rgba(251, 246, 234, .18)'; g.strokeStyle = 'rgba(251, 246, 234, .9)'; g.lineWidth = 2;
        if (dashed) g.setLineDash([6, 5]);
        g.beginPath(); g.arc(x, y, r, 0, 7); if (!dashed) g.fill(); g.stroke();
        g.restore();
      }
      function draw() {
        g.save();
        if (shake > 0) g.translate(Math.sin(time * 90) * shake * 6, Math.cos(time * 70) * shake * 4);
        g.drawImage(bg, 0, 0, W, H);
        // the selected square and its range
        if (sel) {
          const t = sim.towerAt(sel.x, sel.y), cx = sel.x * C + C / 2, cy = sel.y * C + C / 2;
          if (t) {
            rangeCircle(cx, cy, TOWERS[t.type].range[t.lvl] * C);
            if (preview === 'up' && t.lvl < 2) rangeCircle(cx, cy, TOWERS[t.type].range[t.lvl + 1] * C, true);
          } else if (preview && TOWERS[preview]) rangeCircle(cx, cy, TOWERS[preview].range[0] * C);
          g.strokeStyle = PAPER; g.lineWidth = 3; g.beginPath(); g.roundRect(sel.x * C + 2, sel.y * C + 2, C - 4, C - 4, 6); g.stroke();
        }
        // towers, back to front
        const towers = sim.towers.slice().sort((a, b) => a.y - b.y);
        for (const t of towers) drawTower(g, t, t.x * C + C / 2, t.y * C + C / 2 + 2, time, calm);
        // walkers, then flyers on top
        const walkers = sim.enemies.filter((e) => !ENEMIES[e.k].fly), flyers = sim.enemies.filter((e) => ENEMIES[e.k].fly);
        for (const e of walkers.concat(flyers)) {
          const ox = -e.dy * e.off * C, oy = e.dx * e.off * C;
          drawEnemy(g, e, e.x * C + (Number.isFinite(ox) ? ox : 0), e.y * C + (Number.isFinite(oy) ? oy : 0), time, calm);
        }
        // shots
        for (const p of sim.shots) {
          if (p.k === 'pebble') { g.fillStyle = '#7D8590'; g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.arc(p.x * C, p.y * C - 4, 3, 0, 7); g.fill(); g.stroke(); }
          else { const lift = Math.sin(p.p * Math.PI) * 22; g.fillStyle = '#F2C641'; g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.arc(p.x * C, p.y * C - lift, 5, 0, 7); g.fill(); g.stroke(); }
        }
        for (const b of beams) {
          g.globalAlpha = 1 - b.t / 0.16;
          g.strokeStyle = '#F2C641'; g.lineWidth = 5; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.tx, b.ty); g.stroke();
          g.strokeStyle = PAPER; g.lineWidth = 2; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.tx, b.ty); g.stroke();
          g.globalAlpha = 1;
        }
        for (const r of rings) {
          const k = r.t / 0.45;
          g.globalAlpha = 1 - k;
          g.strokeStyle = r.honey ? '#E0A91E' : '#9ED8F2'; g.lineWidth = r.honey ? 3 : 4;
          g.beginPath(); g.arc(r.x, r.y, r.r * (calm ? 1 : 0.3 + 0.7 * k), 0, 7); g.stroke();
          g.globalAlpha = 1;
        }
        for (const p of parts) { g.globalAlpha = 1 - p.t / p.life; g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }
        g.globalAlpha = 1;
        // the keyboard cursor
        if (cur.show && !sel) {
          g.strokeStyle = '#F2C641'; g.lineWidth = 3; g.setLineDash([7, 4]);
          g.beginPath(); g.roundRect(cur.x * C + 2, cur.y * C + 2, C - 4, C - 4, 6); g.stroke(); g.setLineDash([]);
          g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.roundRect(cur.x * C + 0.5, cur.y * C + 0.5, C - 1, C - 1, 7); g.stroke();
        }
        // floating texts
        g.textAlign = 'center'; g.lineJoin = 'round';
        for (const f of floats) {
          const life = f.big ? 2.2 : 1.2, y = f.y - 8 - (calm ? 0 : f.t * (f.big ? 8 : 22));
          g.font = f.big ? '800 17px system-ui, sans-serif' : '800 13px system-ui, sans-serif';
          g.globalAlpha = Math.max(0, Math.min(1, (life - f.t) / 0.5)); g.lineWidth = 3.5; g.strokeStyle = INK; g.strokeText(f.text, f.x, y); g.fillStyle = f.col; g.fillText(f.text, f.x, y);
        }
        g.globalAlpha = 1;
        // the countdown to the next wave
        if (state !== 'over' && sim.timer > 0) {
          const s = Math.ceil(sim.timer);
          g.font = '800 13px system-ui, sans-serif'; g.textAlign = 'left';
          const txt = T(`Next wave in ${s} s`, `Volgende golf over ${s} s`), tw = g.measureText(txt).width;
          g.fillStyle = 'rgba(35, 31, 42, .55)'; g.beginPath(); g.roundRect(6, 6, tw + 16, 22, 8); g.fill();
          g.fillStyle = PAPER; g.fillText(txt, 14, 22);
        }
        g.restore();
      }

      refresh();
      draw();
      // for the tests: drive the round without pointers
      wrap.tw = {
        sim, get state() { return state; },
        build: (x, y, type) => doBuild(x, y, type), upgrade: (x, y) => doUpgrade(x, y), sell: (x, y) => doSell(x, y), next: () => callNext(),
        /** Runs the simulation for sec seconds at once (as fast as it goes), then reports. */
        ff(sec) { if (state === 'build') state = 'play'; const n = Math.round(sec / STEP); for (let i = 0; i < n && !sim.over; i++) { sim.step(); if (sim.events.length > 200) drain(); } drain(); refresh(); return sim.summary(); },
        get menuOpen() { return !!sel; }, get cursor() { return { x: cur.x, y: cur.y }; }, get fast() { return fast; },
      };
    },
  });
  if (App.byId && App.byId['tower-watch']) App.byId['tower-watch']._tw = { MAPS, mirror, parseMap, makeSim, wavePlan, waveSpawns, TOWERS, ENEMIES, towerLevel, validMap, COLS, ROWS, STEP };
})(window.App);
