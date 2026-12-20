(function () {
  const { range } = App;
  const T = App.T;
  /** English: 'a heart', 'an owl', 'mushrooms'. */
  const enA = (name) => { const w = name.toLowerCase(); return /s$/.test(w) && w !== 'bus' ? w : (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w; };
  let R = App.makeRng(App.randomSeed());
  const rand = (n) => R.int(n), pick = (a) => R.pick(a), shuffle = (a) => R.shuffle(a), random = () => R.next();
  const clueOf = (line) => { const out = []; let run = 0; line.forEach((v) => { if (v === 1) run++; else if (run) { out.push(run); run = 0; } }); if (run) out.push(run); return out.length ? out : [0]; };

  /* Fixed pictures (# = filled). All verified: solvable with row and column logic alone, so a single solution. */
  const PICS = {
    5: [
      [T('Heart', 'Hart'), '.#.#.|#####|#####|.###.|..#..'],
      [T('Star', 'Ster'), '..#..|.###.|#####|.###.|.#.#.'],
      [T('House', 'Huis'), '..#..|.###.|#####|.#.#.|.###.'],
      [T('Arrow', 'Pijl'), '..#..|.###.|#.#.#|..#..|..#..'],
      [T('Little boat', 'Bootje'), '..#..|..##.|..#..|#####|.###.'],
      [T('Cat', 'Kat'), '#...#|##.##|#####|#.#.#|.###.'],
      [T('Cup', 'Beker'), '#####|#####|.###.|..#..|.###.'],
      [T('Tree', 'Boom'), '..#..|.###.|#####|..#..|..#..'],
      [T('Fish', 'Vis'), '..#..|.##.#|#####|.##.#|..#..'],
      [T('Crown', 'Kroon'), '#.#.#|#####|#.#.#|#####|.....'],
      [T('Hourglass', 'Zandloper'), '#####|.###.|..#..|.###.|#####'],
      [T('Table', 'Tafel'), '#####|#####|.#.#.|.#.#.|.#.#.'],
      [T('Umbrella', 'Paraplu'), '.###.|#####|..#..|..#..|.##..'],
      [T('Key', 'Sleutel'), '###..|#.###|###.#|.....|.....'],
      [T('Church', 'Kerk'), '..#..|.###.|..#..|#####|##.##'],
    ],
    10: [
      [T('Heart', 'Hart'), '..##..##..|.########.|##########|##########|##########|.########.|..######..|...####...|....##....|..........'],
      [T('House', 'Huis'), '....##....|...####...|..######..|.########.|##########|.########.|.#..##..#.|.#..##..#.|.###..###.|.###..###.'],
      [T('Star', 'Ster'), '....##....|....##....|...####...|##########|.########.|..######..|..######..|.###..###.|.##....##.|.#......#.'],
      [T('Christmas tree', 'Kerstboom'), '....##....|...####...|..######..|.########.|...####...|..######..|.########.|##########|....##....|...####...'],
      [T('Fish', 'Vis'), '..........|...####...|.#######.#|##.#######|##########|.########.|..######.#|...####...|..........|..........'],
      [T('Cat', 'Kat'), '.#......#.|.##....##.|.########.|##.####.##|##########|###.##.###|.###..###.|..######..|...####...|..........'],
      [T('Mushroom', 'Paddenstoel'), '...####...|.########.|###.##.###|##########|#.######.#|..........|...####...|...####...|...####...|..######..'],
      [T('Sailboat', 'Zeilboot'), '....#.....|....##....|....###...|....####..|....#####.|....#.....|##########|.########.|..######..|..........'],
      [T('Apple', 'Appel'), '.....#....|....#.....|..##.###..|.########.|##########|##########|##########|.########.|..######..|...#..#...'],
      [T('Rocket', 'Raket'), '....##....|...####...|...#..#...|...####...|...####...|..######..|.########.|##..##..##|....##....|...#..#...'],
      [T('Ice cream', 'IJsje'), '...####...|..######..|.########.|.########.|..######..|...####...|...####...|....##....|....##....|....##....'],
      [T('Coffee', 'Koffie'), '..#.#.#...|...#.#....|..........|#######...|#######.##|#######..#|#######.##|.#####....|..###.....|##########'],
      [T('Bell', 'Bel'), '....##....|...####...|..######..|..######..|..######..|.########.|.########.|##########|..........|....##....'],
      [T('Music note', 'Muzieknoot'), '....######|....######|....#....#|....#....#|....#....#|..###..###|.####.####|.####.####|..##...##.|..........'],
      [T('Umbrella', 'Paraplu'), '....##....|..######..|.########.|##########|#.#.##.#.#|....##....|....##....|....##....|.#..##....|..###.....'],
      [T('Moon', 'Maan'), '...####...|..###.....|.###......|.##.......|.##.......|.##.......|.###......|..###.....|...####...|..........'],
      [T('Sun', 'Zon'), '....##....|.#..##..#.|..######..|.########.|##########|##########|.########.|..######..|.#..##..#.|....##....'],
      [T('Anchor', 'Anker'), '....##....|...#..#...|....##....|..######..|....##....|....##....|#...##...#|##..##..##|.###..###.|..######..'],
      [T('Crown', 'Kroon'), '#...##...#|##.####.##|##########|##########|#.##.#.##.|##########|..........|##########|##########|..........'],
      [T('Turtle', 'Schildpad'), '..........|...####...|..######..|.##.##.##.|##########|.########.|.#.#..#.#.|.#......#.|..........|..........'],
      [T('Butterfly', 'Vlinder'), '##......##|###....###|####..####|#####.####|.###..###.|..##..##..|#####.###.|#####.####|#####.####|.##....##.'],
      [T('Duck', 'Eend'), '..###.....|.#.###....|#######...|..####....|..####....|.#######.#|##########|.########.|..######..|..........'],
      [T('Snail', 'Slak'), '.....#..#.|.....#..#.|..####.##.|.#....####|#..##..###|#.#..#.###|#..##..###|.#....#.##|##########|..........'],
      [T('Hat', 'Hoed'), '..........|...####...|..######..|..######..|..######..|..#....#..|..######..|##########|.########.|..........'],
      [T('Castle', 'Kasteel'), '#.#....#.#|###....###|###.##.###|###.##.###|##########|#.#.##.#.#|##########|####..####|###....###|###....###'],
      [T('Car', 'Auto'), '..........|...####...|..#..#.#..|.#...#..#.|##########|##########|##.####.##|.#.#..#.#.|..#....#..|..........'],
      [T('Pear', 'Peer'), '.....#....|....##....|....##....|...####...|...####...|..######..|.########.|.########.|.########.|..######..'],
      [T('Mouse', 'Muis'), '.##....##.|####..####|##########|.########.|.#.####.#.|.########.|..##..##..|...####...|....##....|.......###'],
      [T('Hammer', 'Hamer'), '.######...|########..|########..|.######...|...##.....|...##.....|...##.....|...##.....|...##.....|..####....'],
      [T('Train', 'Trein'), '.....###..|.##..###..|.##..###..|#########.|##########|##########|##########|.##..#..##|.#.#.#.#..|..........'],
    ],
    15: [
      [T('Elephant', 'Olifant'), '...............|....#######....|...#########...|..###########..|.##.#########..|.#############.|.##############|.##############|..#####.#######|..#.##..##..###|..#.##..##..##.|..#.##..##..##.|.##.##..##..##.|...............|...............'],
      [T('Cottage', 'Huisje'), '.......#.......|......###......|.....#####..##.|....#######.##.|...#########.#.|..###########..|.#############.|###############|.#############.|.#..##...##..#.|.#..##...##..#.|.#.......##..#.|.#.......##..#.|.##############|...............'],
      [T('Boat', 'Boot'), '.......#.......|.......##......|.......###.....|.......####....|....#..#####...|...##..######..|..###..#######.|.####..########|.......#.......|###############|.#############.|..###########..|...#########...|###############|...............'],
      [T('Owl', 'Uil'), '..##.......##..|..###.....###..|..###########..|.####.###.####.|.###.#.#.#.###.|.####.###.####.|..#####.#####..|..#####.#####..|..####...####..|..###.#.#.###..|..####.#.####..|...#########...|....#######....|....#.#.#.#....|###############'],
      [T('Sheep', 'Schaap'), '...............|...#########...|..###########..|.#############.|###############|#.#############|#.#############|###############|.#############.|..###########..|...#.#...#.#...|...#.#...#.#...|...#.#...#.#...|..##.##.##.##..|...............'],
      [T('Robot', 'Robot'), '......###......|.......#.......|...#########...|...#.##.##.#...|...#.##.##.#...|...#########...|...#.#####.#...|...#########...|.#...#####...#.|.#############.|.#.#########.#.|...#########...|...###...###...|...###...###...|..####...####..'],
      [T('Rabbit', 'Konijn'), '...##....##....|...##....##....|...##....##....|...##....##....|...#########...|..###########..|..##.#####.##..|..###########..|..#####.#####..|...####.####...|....#######....|..###########..|.#############.|.#############.|..####...####..'],
      [T('Mushrooms', 'Paddenstoelen'), '....#######....|..###########..|.###..###..###.|###############|#.##.#####.##.#|.....#####.....|.....#####.....|.....#####.....|....#######....|...............|#######.#######|.##.##...##.##.|..#.#.....#.#..|...#.......#...|###############'],
      [T('Lighthouse', 'Vuurtoren'), '......###......|.....#####.....|.....#...#.....|.....#####.....|......###......|......###......|.....#####.....|.....#...#.....|.....#####.....|.....#####.....|....#######....|....##...##....|....#######....|...............|###############'],
      [T('Cat', 'Kat'), '.#.....#.......|.##...##.......|.#######.......|.##.#.##.......|.#######.......|..#####........|..######.......|.########......|.#########...#.|.##########.##.|.#############.|.############..|.############..|..##.##..##.##.|...............'],
      [T('Heart', 'Hart'), '..####...####..|.######.######.|###############|###############|###############|###############|.#############.|..###########..|...#########...|....#######....|.....#####.....|......###......|.......#.......|...............|...............'],
      [T('Castle', 'Kasteel'), '#.#.#.....#.#.#|#####.....#####|#####..#..#####|#####.###.#####|#####.###.#####|###############|#.#.#.#.#.#.#.#|###############|###############|######...######|#####.....#####|#####.....#####|#####.....#####|###############|...............'],
      [T('Whale', 'Walvis'), '...............|.........#.#...|..........#....|...######.#....|.##########....|###########...#|#.#########..##|#############.#|##############.|.#############.|..###########..|...............|...............|...............|...............'],
      [T('Cake', 'Taart'), '....#..#..#....|....#..#..#....|...............|..###########..|..#.#.#.#.#.#..|..###########..|.#############.|.#..#..#..#..#.|.#############.|###############|#.#.#.#.#.#.#.#|###############|###############|...............|...............'],
      [T('Penguin', 'Pinguin'), '.....#####.....|....#######....|...###.#.###...|...#########...|...###...###...|..####.#.####..|.#####...#####.|.####.....####.|.####.....####.|..###.....###..|..###.....###..|...##.....##...|....#######....|...###...###...|...............'],
    ],
  };
  function fromPic(n, k) {
    const [name, rowsTxt] = PICS[n][k];
    const sol = rowsTxt.split('|').join('').split('').map((c) => (c === '#' ? 1 : 0));
    const rows = range(n).map((r) => clueOf(sol.slice(r * n, r * n + n)));
    const cols = range(n).map((c) => clueOf(range(n).map((r) => sol[r * n + c])));
    return { sol, rows, cols, name, key: n + ':' + k };
  }

  // line solver: known: -1 unknown, 0 empty, 1 filled. returns new known or null if contradiction
  function solveLine(clue, known) {
    const L = known.length, blocks = clue[0] === 0 ? [] : clue;
    const canF = Array(L).fill(false), canE = Array(L).fill(false);
    let any = false;
    const cur = Array(L).fill(0);
    const memo = new Map();
    function place(b, start) {
      const key = b * 64 + start;
      if (memo.has(key)) return memo.get(key);
      let ok = false;
      if (b === blocks.length) {
        ok = true;
        for (let i = start; i < L; i++) if (known[i] === 1) { ok = false; break; }
        memo.set(key, ok);
        return ok;
      }
      const len = blocks[b];
      for (let s = start; s + len <= L; s++) {
        if (s > start && known[s - 1] === 1) break;
        let fits = true;
        for (let i = s; i < s + len; i++) if (known[i] === 0) { fits = false; break; }
        if (!fits) continue;
        if (s + len < L && known[s + len] === 1) continue;
        if (place(b + 1, s + len + 1)) ok = true;
      }
      memo.set(key, ok);
      return ok;
    }
    // collect possibilities via second pass
    function mark(b, start) {
      if (b === blocks.length) { for (let i = start; i < L; i++) canE[i] = true; any = true; return; }
      const len = blocks[b];
      for (let s = start; s + len <= L; s++) {
        if (s > start && known[s - 1] === 1) break;
        let fits = true;
        for (let i = s; i < s + len; i++) if (known[i] === 0) { fits = false; break; }
        if (!fits) continue;
        if (s + len < L && known[s + len] === 1) continue;
        if (!place(b + 1, s + len + 1)) continue;
        for (let i = start; i < s; i++) canE[i] = true;
        for (let i = s; i < s + len; i++) canF[i] = true;
        if (s + len < L) canE[s + len] = true;
        mark(b + 1, s + len + 1);
      }
    }
    if (!place(0, 0)) return null;
    mark(0, 0);
    if (!any) return null;
    return known.map((v, i) => (canF[i] && !canE[i] ? 1 : canE[i] && !canF[i] ? 0 : v));
  }
  function lineSolvable(rows, cols, n) {
    const g = Array(n * n).fill(-1);
    let changed = true;
    while (changed) {
      changed = false;
      for (let r = 0; r < n; r++) {
        const k = g.slice(r * n, r * n + n), s = solveLine(rows[r], k);
        if (!s) return false;
        s.forEach((v, i) => { if (v !== k[i]) { g[r * n + i] = v; changed = true; } });
      }
      for (let c = 0; c < n; c++) {
        const k = range(n).map((r) => g[r * n + c]), s = solveLine(cols[c], k);
        if (!s) return false;
        s.forEach((v, i) => { if (v !== k[i]) { g[i * n + c] = v; changed = true; } });
      }
    }
    return !g.includes(-1);
  }
  function generate(n, rng, fill) {
    if (rng) R = rng;
    for (let t = 0; t < 400; t++) {
      const d = (fill ?? 0.52) + random() * 0.12;
      const sol = range(n * n).map(() => (random() < d ? 1 : 0));
      const rows = range(n).map((r) => clueOf(sol.slice(r * n, r * n + n)));
      const cols = range(n).map((c) => clueOf(range(n).map((r) => sol[r * n + c])));
      if (lineSolvable(rows, cols, n)) return { sol, rows, cols };
    }
    return null;
  }

  const css = `
  .ng { --ng-line: color-mix(in srgb, var(--ill-ink) 20%, var(--p-paper)); --ng-sh: var(--ill-shadow); display: grid; width: min(100%, 520px); user-select: none; touch-action: none; padding: 10px 12px 12px 6px; box-sizing: border-box;
    background: var(--p-paper); border: 2px solid var(--ill-ink); border-radius: 6px; box-shadow: 0 4px 0 var(--ng-sh); color: var(--ill-ink); }
  [data-theme="dark"] .ng { --ng-sh: rgba(0, 0, 0, .55); }
  .ng .cc, .ng .rc { color: var(--ill-ink); font-weight: 700; font-variant-numeric: tabular-nums; transition: color .2s, opacity .2s; }
  .ng .cc { display: flex; flex-direction: column; justify-content: flex-end; align-items: center; padding-bottom: 4px; gap: 1px; line-height: 1.05; }
  .ng .cc:nth-child(odd), .ng .rc.alt { background: color-mix(in srgb, var(--p-yellow) 14%, transparent); border-radius: 3px 3px 0 0; }
  .ng .rc.alt { border-radius: 3px 0 0 3px; }
  .ng .rc { display: flex; justify-content: flex-end; align-items: center; padding-right: 6px; gap: 5px; }
  .ng .ok { color: color-mix(in srgb, var(--ill-ink) 35%, var(--p-paper)); text-decoration: line-through 1.5px; }
  .ng .cl { position: relative; background: var(--p-paper); box-shadow: inset -1px -1px 0 var(--ng-line); display: grid; place-items: center; cursor: pointer; }
  .ng .cl.f::before { content: ""; position: absolute; inset: 2px; border-radius: 2px; box-shadow: inset 0 0 0 1.5px var(--ill-ink), inset 0 -3px 0 rgba(0, 0, 0, .28); animation: pop .16s var(--ease);
    background: linear-gradient(rgba(255, 255, 255, .3), rgba(255, 255, 255, .3)) 22% 20% / 28% 14% no-repeat, var(--p-navy); transition: background .3s; }
  .ng .cl.x::after { content: "×"; color: #8A8273; font-size: 78%; line-height: 1; font-weight: 600; }
  .ng .cl.hl { background: color-mix(in srgb, var(--p-yellow) 26%, var(--p-paper)); }
  .ng.solved .cl.x::after { content: ""; }
  .ng.solved .cl.f::before { inset: 0; border-radius: 0; box-shadow: none; background: var(--p-teal); animation: none; }
  .ng-note { font-size: 12.5px; color: var(--muted); text-align: center; }
  .ng-note b { color: var(--ink); }
  .g-bar .stat.warn b { color: var(--p-red); }
  `;

  const VARS = [['std', T('Random', 'Willekeurig')], ['pic', T('Pictures', 'Plaatjes')], ['race', T('Time race', 'Tijdrace')]];
  const RACE = { 5: 60, 10: 300, 15: 720, 20: 1200 };
  const BASE = { 5: 30, 10: 180, 15: 480, 20: 900 };
  /* Sandbox values (docs/game-contract.md, "Tune"). 'fill' moves the share of filled squares in a random puzzle; when the
     generator finds no puzzle that is solvable without guessing at that share, the round falls back to the normal one. */
  const onOff = (v) => (v ? T('On', 'Aan') : T('Off', 'Uit'));
  const TUNE = [
    { key: 'fill', name: T('Filled squares', 'Gekleurde vakjes'), desc: T('How full a random puzzle is. Fuller is usually easier.', 'Hoe vol een willekeurige puzzel is. Voller is meestal makkelijker.'), min: 0.46, max: 0.76, step: 0.02, def: 0.52, restart: true, fmt: (v) => Math.round((v + 0.06) * 100) + '%' },
    { key: 'reveal', name: T('Head start', 'Voorsprong'), desc: T('Part of the squares already filled in or crossed at the start.', 'Deel van de vakjes dat aan het begin al gekleurd of gekruist is.'), min: 0, max: 0.5, step: 0.05, def: 0, restart: true, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'autox', name: T('Auto-cross', 'Automatisch kruisen'), desc: T('A finished row or column gets crosses in its empty squares.', 'Een afgemaakte rij of kolom krijgt kruisjes in de lege vakjes.'), min: 0, max: 1, step: 1, def: 0, fmt: onOff },
    { key: 'limit', name: T('Time limit', 'Tijdslimiet'), desc: T('0: as in the variant (only Time race has one).', '0: zoals in de variant (alleen Tijdrace heeft er een).'), min: 0, max: 2400, step: 30, def: 0, restart: true, fmt: (v) => (v ? App.fmtTime(v) : T('Variant', 'Variant')) },
  ];
  const vOpt = (ctx, k, d) => { const v = ctx.locked ? ((ctx.session.options || {})[k] ?? d) : ctx.setting(k, d); if (v !== d) ctx.option(k, v); return v; };
  const lvOpt = (ctx, k, d) => (ctx.locked && k in (ctx.session.options || {}) ? ctx.option(k, d) : d);
  const PIC_TOTAL = PICS[5].length + PICS[10].length + PICS[15].length;
  const LEVELS = (() => {
    const out = [];
    PICS[5].forEach((_, k) => out.push({ size: 5, pic: k }));
    PICS[10].forEach((_, k) => out.push({ size: 10, pic: k }));
    PICS[15].forEach((_, k) => out.push({ size: 15, pic: k }));
    [[10], [10], [10, 300], [10], [10, 240], [10], [10, 200], [15], [15], [15, 720]].forEach(([n, lim]) => out.push({ size: n, limit: lim || 0 }));
    [[15], [15, 600], [15], [15, 540], [20], [20], [20, 1200], [20], [20, 1000], [20, 900]].forEach(([n, lim]) => out.push({ size: n, limit: lim || 0 }));
    return out;
  })();
  function nonoLevel(L) {
    const t3 = L.t3 || BASE[L.size], t2 = t3 * 2;
    const options = { size: L.size };
    if (L.pic != null) options.pic = L.pic;
    if (L.limit) options.limit = L.limit;
    return {
      options,
      goal: T((L.pic != null ? 'Discover the ' : 'Solve a ') + L.size + '×' + L.size + (L.pic != null ? ' picture' : ' puzzle') + (L.limit ? ' within ' + App.fmtTime(L.limit) : ''),
        (L.pic != null ? 'Ontdek het plaatje van ' : 'Los een puzzel op van ') + L.size + '×' + L.size + (L.limit ? ' binnen ' + App.fmtTime(L.limit) : '')),
      stars: (r) => (r.hints ? 1 : r.score <= t3 ? 3 : r.score <= t2 ? 2 : 1),
      starsText: T('Stars without checking: ', 'Sterren zonder controleren: ') + '3★ ≤ ' + App.fmtTime(t3) + ' · 2★ ≤ ' + App.fmtTime(t2),
    };
  }
  /* Endless levels (after the fixed ones): random 15×15 and 20×20 puzzles (the pictures are all used by then, the generator
     always finds a new grid), most of them against the clock; the time limits shrink towards 6:00 (15×15) and 10:00 (20×20)
     and the three-star time towards 60% of the fixed levels' one. */
  function endlessLevel(k) {
    const G = App.levels, size = G.cycle(k, [20, 15, 20, 15, 20]), race = k % 5 !== 1;
    const limit = !race ? 0 : size === 15 ? Math.round(G.grow(k, 540, 360, 40) / 15) * 15 : Math.round(G.grow(k, 900, 600, 40) / 15) * 15;
    return { size, limit, t3: Math.round(G.grow(k, BASE[size], BASE[size] * 0.6, 40) / 15) * 15 };
  }
  /* ---------- Make: a picture of your own (js/core/creator.js) ----------
     data: { v: 1, n: 5 | 10 | 15 | 20, cells: [n×n of 0 or 1], name?: what it is (shown when solved) }
     The clues follow from the picture. The check: the solver (line logic, then trying) finds exactly one picture. */
  const SIZES = [5, 10, 15, 20];
  const BUDGET = 5000;
  const cluesOf = (n, cells) => ({ rows: range(n).map((r) => clueOf(cells.slice(r * n, r * n + n))), cols: range(n).map((c) => clueOf(range(n).map((r) => cells[r * n + c]))) });
  /** Row and column logic on g (-1 unknown) until nothing changes; false on a contradiction.
      Only lines with a changed square are solved again (queue: rows 0..n-1, columns n..2n-1); work.n counts line solves. */
  function lineLogic(g, rows, cols, n, queue, work) {
    const inQ = new Uint8Array(2 * n);
    queue.forEach((l) => { inQ[l] = 1; });
    while (queue.length) {
      const l = queue.shift(), isRow = l < n, k = l % n;
      inQ[l] = 0;
      const idx = isRow ? range(n).map((j) => k * n + j) : range(n).map((j) => j * n + k);
      const known = idx.map((i) => g[i]);
      if (!known.includes(-1)) { if (clueOf(known).join() !== (isRow ? rows : cols)[k].join()) return false; continue; }
      work.n++;
      const s = solveLine(isRow ? rows[k] : cols[k], known);
      if (!s) return false;
      for (let j = 0; j < n; j++) {
        if (s[j] === known[j]) continue;
        g[idx[j]] = s[j];
        const cross = isRow ? n + j : j;
        if (!inQ[cross]) { inQ[cross] = 1; queue.push(cross); }
      }
    }
    return true;
  }
  /** Up to `limit` solutions of the clues (deterministic: the budget counts line solves, not time);
      also which squares line logic alone leaves open. With `prefer` (a known solution: the maker's picture) every guess
      tries the other value first, so a second picture turns up quickly. */
  function solveClues(rows, cols, n, limit, budget, prefer) {
    const sols = [], work = { n: 0 };
    let over = false, open = null;
    (function rec(g, queue) {
      if (sols.length >= limit || over) return;
      const ok = lineLogic(g, rows, cols, n, queue, work);
      if (work.n > budget) { over = true; return; }
      if (!open) open = ok ? range(n * n).filter((i) => g[i] < 0) : [];
      if (!ok) return;
      const i = g.indexOf(-1);
      if (i < 0) { sols.push(g); return; }
      for (const v of prefer ? [1 - prefer[i], prefer[i]] : [1, 0]) { const c = g.slice(); c[i] = v; rec(c, [(i / n) | 0, n + (i % n)]); if (sols.length >= limit || over) return; }
    })(Array(n * n).fill(-1), range(2 * n));
    return { n: over && sols.length < limit ? -1 : sols.length, sols, open: open || [] };
  }
  function validPicture(d) {
    if (!d || typeof d !== 'object' || !SIZES.includes(d.n)) return [T('The grid must be 5×5, 10×10, 15×15 or 20×20.', 'Het raster moet 5×5, 10×10, 15×15 of 20×20 zijn.')];
    const n = d.n;
    if (!Array.isArray(d.cells) || d.cells.length !== n * n || !d.cells.every((x) => x === 0 || x === 1)) return [T('This picture is damaged.', 'Dit plaatje is beschadigd.')];
    if (d.name != null && (typeof d.name !== 'string' || d.name.length > 24)) return [T('The name of the picture can be at most 24 characters.', 'De naam van het plaatje mag maximaal 24 tekens zijn.')];
    const k = d.cells.filter(Boolean).length;
    if (k < n) return [T(`Draw a picture: fill at least ${n} squares.`, `Teken een plaatje: kleur minstens ${n} vakjes.`)];
    if (k === n * n) return [T('Leave some squares empty.', 'Laat een paar vakjes leeg.')];
    return [];
  }
  function solvePicture(d) {
    const { rows, cols } = cluesOf(d.n, d.cells), r = solveClues(rows, cols, d.n, 2, BUDGET, d.cells);
    if (r.n < 0) return { count: -1 };
    if (r.n < 2) return { count: r.n, line: !r.open.length, open: r.open };
    const [a, b] = r.sols, at = range(d.n * d.n).filter((i) => a[i] !== b[i]);
    return { count: 2, at, line: false, open: r.open,
      msg: T(`More than one picture fits these clues: the ${at.length} marked squares can flip. Change the picture around them.`,
        `Er passen meer plaatjes bij deze getallen: de ${at.length} gemarkeerde vakjes kunnen omklappen. Pas het plaatje daar aan.`) };
  }
  function fromData(d) {
    if (validPicture(d).length || solvePicture(d).count !== 1) return null;
    const { rows, cols } = cluesOf(d.n, d.cells), name = String(d.name || '').trim();
    return { n: d.n, sol: d.cells.slice(), rows, cols, own: name || null };
  }

  function pictureEditor(root, ed) {
    const { h } = ed;
    const d = ed.data, n = d.n, NN = n * n;
    let amb = [], open = [], res = null, paint = null, mirror = !!ed.setting('mk-mirror', false);
    const undo = [];
    const fs = n >= 20 ? 9 : n >= 15 ? 10 : n >= 10 ? 12 : 15;
    const maxR = Math.ceil(n / 2), maxC = Math.ceil(n / 2);
    const board = h('div', { class: 'ng board ng-mk-board', style: { gridTemplateColumns: `minmax(${maxR * fs}px, auto) repeat(${n}, 1fr)`, fontSize: fs + 'px' } });
    board.appendChild(h('div'));
    const colEls = range(n).map(() => { const e = h('div', { class: 'cc' }); board.appendChild(e); return e; });
    const rowEls = [], cells = [];
    for (let r = 0; r < n; r++) {
      const e = h('div', { class: 'rc' + (r % 2 ? '' : ' alt') });
      rowEls.push(e); board.appendChild(e);
      for (let c = 0; c < n; c++) {
        const i = r * n + c, cl = h('div', { class: 'cl', style: { aspectRatio: '1' } });
        cl.dataset.i = i;
        if (c % 5 === 4 || c === n - 1) cl.style.borderRight = '2px solid var(--ill-ink)';
        if (r % 5 === 4 || r === n - 1) cl.style.borderBottom = '2px solid var(--ill-ink)';
        if (!c) cl.style.borderLeft = '2px solid var(--ill-ink)';
        if (!r) cl.style.borderTop = '2px solid var(--ill-ink)';
        cells.push(cl); board.appendChild(cl);
      }
    }
    board.style.gridTemplateRows = `${Math.max(maxC * (fs + 2), 24)}px repeat(${n}, auto)`;
    const status = h('p', { class: 'pg-note ng-mk-status', 'aria-live': 'polite' });
    const name = h('input', { class: 'input', value: d.name || '', maxlength: 24, placeholder: T('What is it?', 'Wat is het?'), 'aria-label': T('Name of the picture', 'Naam van het plaatje'),
      oninput: () => { d.name = name.value; ed.change(); } });

    const snap = () => { undo.push(d.cells.slice()); if (undo.length > 200) undo.shift(); };
    const changed = () => { amb = []; open = []; res = null; ed.change(); render(); };
    function set(i) {
      const tw = mirror ? ((i / n) | 0) * n + (n - 1 - (i % n)) : i;
      if (d.cells[i] === paint && d.cells[tw] === paint) return;
      d.cells[i] = paint; d.cells[tw] = paint;
      render();
    }
    ed.on(board, 'pointerdown', (e) => {
      const t = e.target.closest('.cl');
      if (!t) return;
      e.preventDefault();
      const i = +t.dataset.i;
      snap();
      paint = d.cells[i] ? 0 : 1;
      set(i); App.sfx.tap();
    });
    ed.on(window, 'pointermove', (e) => {
      if (paint == null) return;
      const el = document.elementFromPoint(e.clientX, e.clientY), t = el && el.closest && el.closest('.ng-mk-board .cl');
      if (t) set(+t.dataset.i);
    });
    const up = () => { if (paint == null) return; paint = null; if (undo.length && undo[undo.length - 1].join() === d.cells.join()) undo.pop(); else changed(); };
    ed.on(window, 'pointerup', up);
    ed.on(window, 'pointercancel', up);
    function edit(fn) { snap(); fn(); changed(); }
    function render() {
      const { rows, cols } = cluesOf(n, d.cells);
      rows.forEach((cl, r) => rowEls[r].replaceChildren(...cl.map((x) => h('span', null, x))));
      cols.forEach((cl, c) => colEls[c].replaceChildren(...cl.map((x) => h('span', null, x))));
      cells.forEach((el, i) => {
        el.classList.toggle('f', d.cells[i] === 1);
        el.classList.toggle('ng-mk-amb', amb.includes(i));
        el.classList.toggle('ng-mk-open', !amb.length && open.includes(i));
      });
      const k = d.cells.filter(Boolean).length;
      status.textContent = !res ? T(`${k} squares filled`, `${k} vakjes gekleurd`)
        : res.count === 1 && res.line ? T('One solution, and it can be found with row and column logic alone. Great puzzle!', 'Eén oplossing, en die is te vinden met alleen rij- en kolomlogica. Prima puzzel!')
          : res.count === 1 ? T('One solution, but the player has to try things in the marked area: a tough one. Change the picture there to make it easier.', 'Eén oplossing, maar in het gemarkeerde stuk moet de speler proberen: een pittige. Pas het plaatje daar aan om hem makkelijker te maken.')
            : res.count === 2 ? T('More than one picture fits these clues (marked).', 'Er passen meer plaatjes bij deze getallen (gemarkeerd).')
              : res.count < 0 ? T('Too hard to check. Make the picture a bit simpler.', 'Te lastig om te controleren. Maak het plaatje iets eenvoudiger.') : '';
    }
    ed.onCheck((r) => {
      res = r.solve;
      amb = res && res.count === 2 && res.at ? res.at : [];
      open = res && res.count >= 1 && res.open ? res.open : [];
      render();
    });
    ed.keys((e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'z') doUndo(); });
    function doUndo() { const u = undo.pop(); if (!u) return; d.cells = u; changed(); }
    root.append(h('div', { class: 'ng-mk' },
      h('div', { class: 'ng-mk-main' }, board),
      h('div', { class: 'ng-mk-side' },
        ed.panel(T('Picture', 'Plaatje'),
          status,
          ed.hint(T('Tap or drag to draw your picture; the numbers follow by themselves. Red squares can flip, so more than one picture fits; yellow ones can only be found by trying.',
            'Tik of sleep om je plaatje te tekenen; de getallen komen vanzelf. Rode vakjes kunnen omklappen, dan passen er meer plaatjes; gele zijn alleen door proberen te vinden.')),
          ed.tools(
            ed.btn(T('Undo', 'Ongedaan'), doUndo, '', 'undo'),
            ed.btn(T('Invert', 'Omkeren'), () => edit(() => { d.cells = d.cells.map((x) => 1 - x); }), '', 'restart'),
            ed.btn(T('Flip', 'Spiegel'), () => edit(() => { d.cells = range(NN).map((i) => d.cells[((i / n) | 0) * n + (n - 1 - (i % n))]); }), '', 'copy')),
          ed.toggle(T('Mirror', 'Spiegelen'), mirror, (x) => { mirror = x; ed.setSetting('mk-mirror', x); })),
        ed.panel(T('Name of the picture', 'Naam van het plaatje'), name,
          ed.hint(T('The player only sees it once the puzzle is solved.', 'De speler ziet de naam pas na het oplossen.'))),
        ed.panel(T('Start from an example', 'Begin met een voorbeeld'),
          ed.tools(
            // an example to start from: one of the built-in pictures, or random squares on 20×20
            ed.btn(T('Example', 'Voorbeeld'), () => { const p = PICS[n] ? fromPic(n, App.rand(PICS[n].length)) : generate(n, App.makeRng(App.randomSeed())); if (p) edit(() => { d.cells = p.sol; }); }, '', 'bulb'),
            ed.btn(T('Clear', 'Wissen'), () => edit(() => { d.cells = Array(NN).fill(0); }), 'ghost', 'x'))))));
    render();
  }
  /** Gallery picture: the grid with its clue bars, not the picture itself (that would give it away). */
  function thumbPicture(d) {
    const n = d.n, { rows, cols } = cluesOf(n, d.cells), m = 12, s = (46 - m) / n;
    let out = `<rect x="1" y="1" width="46" height="46" rx="5" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/><rect x="${m}" y="${m}" width="${(46 - m).toFixed(2)}" height="${(46 - m).toFixed(2)}" fill="#fff" stroke="#231F2A" stroke-width="1"/>`;
    rows.forEach((cl, r) => { const w = cl[0] ? Math.min(m - 4, cl.length * 2.2) : 0; if (w) out += `<rect x="${(m - 2 - w).toFixed(2)}" y="${(m + r * s + s * 0.25).toFixed(2)}" width="${w.toFixed(2)}" height="${(s * 0.5).toFixed(2)}" rx=".6" fill="#22324F"/>`; });
    cols.forEach((cl, c) => { const w = cl[0] ? Math.min(m - 4, cl.length * 2.2) : 0; if (w) out += `<rect x="${(m + c * s + s * 0.25).toFixed(2)}" y="${(m - 2 - w).toFixed(2)}" width="${(s * 0.5).toFixed(2)}" height="${w.toFixed(2)}" rx=".6" fill="#22324F"/>`; });
    for (let k = 5; k < n; k += 5) out += `<path d="M${(m + k * s).toFixed(2)} ${m}V47M${m} ${(m + k * s).toFixed(2)}H47" stroke="#231F2A" stroke-width=".6"/>`;
    return out + `<text x="${((m + 47) / 2).toFixed(1)}" y="${((m + 47) / 2 + 6).toFixed(1)}" text-anchor="middle" font-size="17" font-weight="800" fill="#3A78C9" font-family="system-ui, sans-serif">?</text>`;
  }
  const CREATE = {
    check: 'unique',
    sizes: SIZES.map((n) => [n, n + '×' + n]),
    blank: (n) => { n = SIZES.includes(+n) ? +n : 10; return { v: 1, n, cells: Array(n * n).fill(0), name: '' }; },
    editor: pictureEditor,
    validate: validPicture,
    solve: solvePicture,
    texts: (d) => (d && typeof d.name === 'string' && d.name.trim() ? [d.name] : []),
    summary: (d) => T(`${d.n}×${d.n} picture`, `Plaatje van ${d.n}×${d.n}`),
    thumb: thumbPicture,
    css: `
    .ng-mk { display: flex; flex-direction: column; gap: 16px; align-items: center; width: 100%; }
    .ng-mk-main { display: flex; justify-content: center; width: 100%; max-width: 520px; }
    .ng-mk-board { margin-inline: auto; }
    .ng .cl.ng-mk-amb { background: color-mix(in srgb, var(--p-red) 30%, var(--p-paper)); }
    .ng .cl.ng-mk-open { background: color-mix(in srgb, var(--p-yellow) 45%, var(--p-paper)); }
    .ng-mk-side { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 520px; }
    .ng-mk-status { margin: 0; font: 850 15px/1.35 var(--round); color: var(--ink); font-variant-numeric: tabular-nums; }
    @container mk-stage (min-width: 740px) {
      .ng-mk { display: grid; grid-template-columns: minmax(0, 520px) minmax(240px, 300px); justify-content: center; align-items: start; gap: 22px; }
    }
    `,
  };

  App.register({
    id: 'nonogram', name: 'Nonogram', cat: 'logic',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own puzzles in the editor and share them in the gallery.', 'Maak je eigen puzzels in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('A guided first round.', 'Een begeleid eerste potje.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with how full the puzzle is, a head start, auto-crosses and a time limit.', 'Zandbak: speel met hoe vol de puzzel is, een voorsprong, automatische kruisjes en een tijdslimiet.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }],
    tutorial: {
      options: { size: 5, var: 'std' },
      seed: 515,
      steps: [
        { target: '.ng.board', text: T('Each number is a run of filled squares in that row or column, in that order. Between two runs there is at least one empty square.', 'Elk getal is een reeks gekleurde vakjes in die rij of kolom, in die volgorde. Tussen twee reeksen zit minstens één leeg vakje.') },
        { target: '.ng.board', waitFor: 'fill', text: T('Tap a square to fill it. You can also drag across a row or column.', 'Tik op een vakje om het te kleuren. Je kunt ook over een rij of kolom slepen.') },
        { target: '.ng-mode', waitFor: 'cross', text: T('Sure a square stays empty? Choose Cross and tap that square to mark it.', 'Weet je zeker dat een vakje leeg blijft? Kies Kruisje en tik op dat vakje.') },
        { target: '.ng.board', text: T('A clue turns green as soon as its row or column matches it.', 'Een getal wordt groen zodra de rij of kolom ermee klopt.') },
        { target: '.ng-check', text: T('Check shows your mistakes, but a checked round does not set a record. Now colour in the rest!', 'Controleer laat je fouten zien, maar een gecontroleerd potje zet geen record. Kleur nu de rest in!') },
      ],
    },
    tune: TUNE,
    desc: T('Fill in squares based on the numbers along the edges.', 'Kleur vakjes op basis van de getallen langs de randen.'),
    tags: 'picross griddler hanjie nonogrammen',
    daily: true,
    score: { unit: 'time', better: 'min' },
    zen: true,
    icon: '<rect x="8" y="8" width="12.5" height="12.5" rx="1.5"/><path d="M3.5 9.5h2M3.5 13.5h2M3.5 17.5h2M10 3.5v2M14 3.5v2M18 3.5v2"/><rect x="10.5" y="10.5" width="3" height="3" fill="currentColor"/><rect x="14.5" y="14.5" width="3" height="3" fill="currentColor"/>',
    bestLabel: (s) => { const v = s.get('best:10', null); return v != null ? App.fmtTime(v) : null; },
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a square', 'Kies een vak') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap or drag', 'Tikken of slepen'), do: T('Fill the square (or cross it in Cross mode)', 'Vak kleuren (of een kruisje in Kruisje-stand)') },
      { keys: 'X', pad: 'X', touch: T('Tap Cross, then a square', 'Tik op Kruisje, dan op een vak'), do: T('Put a cross', 'Kruisje zetten') },
    ],
    help: T(`<p>The numbers tell you how many consecutive squares in that row or column are filled, in that order. There is at least one empty square between two groups.</p>
      <h3>Controls</h3><ul><li>Tap or drag to fill squares.</li><li>Choose <b>Cross</b> to mark squares as empty.</li><li>Every puzzle has exactly one solution. Random puzzles and pictures can be solved without guessing.</li></ul>
      <h3>Variants</h3><ul><li><b>Pictures</b>: there’s a drawing hidden behind the puzzle (5×5, 10×10 or 15×15). What will it be?</li>
      <li><b>Time race</b>: solve it before time runs out (1 minute on 5×5 up to 20 minutes on 20×20).</li></ul>
      <p>In the <b>levels</b> you colour in all ${PIC_TOTAL} pictures, then ever bigger puzzles. Checking costs a star.</p>`, `<p>De getallen geven aan hoeveel aaneengesloten vakjes in die rij of kolom gekleurd zijn, in die volgorde. Tussen twee groepen zit minstens één leeg vakje.</p>
      <h3>Bediening</h3><ul><li>Tik of sleep om vakjes te kleuren.</li><li>Kies <b>Kruisje</b> om vakjes als leeg te markeren.</li><li>Elke puzzel heeft precies één oplossing. Willekeurige puzzels en plaatjes zijn zonder gokken op te lossen.</li></ul>
      <h3>Varianten</h3><ul><li><b>Plaatjes</b>: achter de puzzel zit een tekening (5×5, 10×10 of 15×15). Wat wordt het?</li>
      <li><b>Tijdrace</b>: los op voor de tijd om is (1 minuut bij 5×5 tot 20 minuten bij 20×20).</li></ul>
      <p>In de <b>levels</b> kleur je alle ${PIC_TOTAL} plaatjes in en daarna steeds grotere puzzels. Controleren kost een ster.</p>`),
    css,
    create: CREATE,
    levels: {
      count: LEVELS.length,
      get: (k) => nonoLevel(LEVELS[k - 1]),
      endless: (k) => nonoLevel(endlessLevel(k)),
      worlds: [[T('Doodles', 'Krabbels'), 1], [T('Sketchbook', 'Schetsboek'), 16], [T('Gallery', 'Galerij'), 31], [T('Big canvas', 'Groot doek'), 46], [T('Quick sketch', 'Snelschets'), 61], [T('Masterpiece', 'Meesterwerk'), 71]],
    },
    achievements: [
      { id: 'art10', name: T('Gallery owner', 'Galeriehouder'), desc: T('Discover 10 different pictures.', 'Ontdek 10 verschillende plaatjes.'), icon: 'camera', test: () => (App.records('nonogram').get('stat:pics', []) || []).length >= 10 },
      { id: 'artall', name: T('Complete collection', 'Volledige collectie'), desc: T('Discover every picture.', 'Ontdek alle plaatjes.'), icon: 'crown', test: () => (App.records('nonogram').get('stat:pics', []) || []).length >= PIC_TOTAL },
      { id: 'large', name: T('Large format', 'Groot formaat'), desc: T('Solve a 20×20 puzzle.', 'Los een puzzel van 20×20 op.'), icon: 'trophy', test: (e) => e.win && e.data && e.data.n >= 20 },
      { id: 'fast10', name: T('Quick pen', 'Snelle pen'), desc: T('Solve a 10×10 within 2 minutes.', 'Los een 10×10 op binnen 2 minuten.'), icon: 'bolt', test: (e) => e.win && e.data && e.data.n === 10 && e.score <= 120 },
      { id: 'nocheck', name: T('No checking', 'Zonder controle'), desc: T('Solve a 15×15 without checking.', 'Los een 15×15 op zonder te controleren.'), icon: 'check', test: (e) => e.win && e.hints === 0 && e.data && e.data.n >= 15 },
      { id: 'race', name: T('Clockwork', 'Klokwerk'), desc: T('Win a time race.', 'Win een tijdrace.'), icon: 'clock', test: (e) => e.win && e.data && e.data.limit > 0 },
      { id: 'five', name: T('Warm-up', 'Opwarmertje'), desc: T('Solve a 5×5 within 15 seconds.', 'Los een 5×5 op binnen 15 seconden.'), icon: 'flame', test: (e) => e.win && e.data && e.data.n === 5 && e.score <= 15 },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const custom = ctx.custom ? fromData(ctx.custom) : null; // Make: a picture someone drew themselves
      if (ctx.custom && !custom) { root.append(ctx.placeholder({ big: true, alert: true, art: 'x', text: T('This picture is damaged and cannot be played.', 'Dit plaatje is beschadigd en kan niet gespeeld worden.') })); return; }
      const fixed = isLevel || !!custom;
      const v = fixed ? 'std' : vOpt(ctx, 'var', 'std');
      const n = custom ? custom.n : isLevel ? lvOpt(ctx, 'size', 10) : ctx.option('size', 10);
      const limit = custom || ctx.zen ? 0 : isLevel ? lvOpt(ctx, 'limit', 0) : ctx.tune('limit') || (v === 'race' ? RACE[n] || 300 : 0);
      let picK = isLevel ? lvOpt(ctx, 'pic', -1) : -1;
      if (v === 'pic' && PICS[n]) { // preferably a picture you have not discovered yet
        const seen = ctx.stat('pics', []) || [], fresh = range(PICS[n].length).filter((k) => !seen.includes(n + ':' + k));
        picK = ctx.pick(fresh.length ? fresh : range(PICS[n].length));
      }
      let pz = custom || (picK >= 0 && PICS[n] && PICS[n][picK] ? fromPic(n, picK) : generate(n, ctx.rng, isLevel ? undefined : ctx.tune('fill')));
      while (!pz) pz = generate(n, ctx.rng);
      let checks = 0;
      const g = Array(n * n).fill(0); // 0 empty, 1 filled, 2 cross
      const reveal = fixed ? 0 : ctx.tune('reveal'); // a head start: only drawn when asked, so the normal game draws the same numbers
      if (reveal) ctx.shuffle(range(n * n)).slice(0, Math.round(n * n * reveal)).forEach((i) => { g[i] = pz.sol[i] ? 1 : 2; });
      let mode = 'fill', done = false, drag = null, mistakesShown = false;
      const bar = ctx.bar([{ key: 'size', label: pz.name ? T('Picture', 'Plaatje') : T('Grid', 'Raster'), value: n + '×' + n }, { key: 'time', label: limit ? T('Left', 'Nog') : T('Time', 'Tijd'), value: limit ? ctx.fmtTime(limit) : '0:00' }]);
      const timer = ctx.timer((s) => {
        if (!limit) { bar.set('time', ctx.fmtTime(s)); return; }
        bar.set('time', ctx.fmtTime(Math.max(0, limit - s)));
        bar.querySelectorAll('.stat')[1].classList.toggle('warn', limit - s <= 15);
        if (s >= limit && !done) timeUp();
      });
      const seg = fixed ? null : ctx.optionSeg('size', v === 'pic' ? [[5, '5×5'], [10, '10×10'], [15, '15×15']] : [[5, '5×5'], [10, '10×10'], [15, '15×15'], [20, '20×20']], 10);
      const vseg = fixed || ctx.locked ? null : ctx.choice(VARS, v, (nv) => { ctx.setSetting('var', nv); ctx.restart(); }, 'var');
      const modeSeg = ctx.seg([['fill', T('Fill', 'Kleuren')], ['cross', T('Cross', 'Kruisje')]], mode, (v) => (mode = v));
      modeSeg.classList.add('ng-mode');
      const maxR = Math.max(...pz.rows.map((r) => r.length)), maxC = Math.max(...pz.cols.map((c) => c.length));
      const fs = n >= 20 ? 9 : n >= 15 ? 10 : n >= 10 ? 12 : 15;
      const board = h('div', { class: 'ng board', style: { gridTemplateColumns: `minmax(${maxR * fs}px, auto) repeat(${n}, 1fr)`, fontSize: fs + 'px' } });
      board.appendChild(h('div'));
      const colEls = pz.cols.map((c) => { const e = h('div', { class: 'cc' }, c.map((x) => h('span', null, x))); board.appendChild(e); return e; });
      const rowEls = [], cells = [];
      for (let r = 0; r < n; r++) {
        const e = h('div', { class: 'rc' + (r % 2 ? '' : ' alt') }, pz.rows[r].map((x) => h('span', null, x)));
        rowEls.push(e); board.appendChild(e);
        for (let c = 0; c < n; c++) {
          const i = r * n + c;
          const cl = h('div', { class: 'cl', style: { aspectRatio: '1' } });
          cl.dataset.i = i;
          if (c % 5 === 4 || c === n - 1) cl.style.borderRight = '2px solid var(--ill-ink)';
          if (r % 5 === 4 || r === n - 1) cl.style.borderBottom = '2px solid var(--ill-ink)';
          if (!c) cl.style.borderLeft = '2px solid var(--ill-ink)';
          if (!r) cl.style.borderTop = '2px solid var(--ill-ink)';
          cells.push(cl); board.appendChild(cl);
        }
      }
      board.style.gridTemplateRows = `${Math.max(maxC * (fs + 2), 24)}px repeat(${n}, auto)`;

      function lineState(idx) { return idx.map((i) => (g[i] === 1 ? 1 : 0)); }
      function render() {
        cells.forEach((el, i) => { el.classList.toggle('f', g[i] === 1); el.classList.toggle('x', g[i] === 2); });
        for (let r = 0; r < n; r++) rowEls[r].classList.toggle('ok', clueOf(lineState(range(n).map((c) => r * n + c))).join() === pz.rows[r].join());
        for (let c = 0; c < n; c++) colEls[c].classList.toggle('ok', clueOf(lineState(range(n).map((r) => r * n + c))).join() === pz.cols[c].join());
      }
      function apply(i) {
        if (drag.done.has(i)) return;
        drag.done.add(i);
        g[i] = drag.value;
        render();
      }
      function highlight(i) {
        const r = (i / n) | 0, c = i % n;
        cells.forEach((el, k) => el.classList.toggle('hl', (k / n | 0) === r || k % n === c));
      }
      // keys and controller: Enter/A fills (or crosses, in Cross mode), X always crosses
      ctx.input.grid(board, '.cl', { cols: n, secondary: (cell) => { const m = mode; mode = 'cross'; App.input.tapAt(cell); mode = m; } });
      ctx.on(board, 'pointerdown', (e) => {
        const t = e.target.closest('.cl');
        if (!t || done) return;
        e.preventDefault();
        timer.start();
        const i = +t.dataset.i;
        const target = mode === 'fill' ? 1 : 2;
        drag = { value: g[i] === target ? 0 : target, done: new Set(), axis: null, start: i };
        apply(i); highlight(i); ctx.sfx.tap();
        if (drag.value) ctx.tutorialStep(drag.value === 1 ? 'fill' : 'cross');
      });
      ctx.on(window, 'pointermove', (e) => {
        if (!drag) return;
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const t = el && el.closest && el.closest('.ng .cl');
        if (!t) return;
        let i = +t.dataset.i;
        const sr = (drag.start / n) | 0, sc = drag.start % n, r = (i / n) | 0, c = i % n;
        if (!drag.axis && i !== drag.start) drag.axis = r === sr ? 'row' : c === sc ? 'col' : null;
        if (drag.axis === 'row') i = sr * n + c; else if (drag.axis === 'col') i = r * n + sc;
        // fill the gap between start and current
        const a = drag.axis === 'row' ? [sc, c] : drag.axis === 'col' ? [sr, r] : null;
        if (a) for (let k = Math.min(a[0], a[1]); k <= Math.max(a[0], a[1]); k++) apply(drag.axis === 'row' ? sr * n + k : k * n + sc);
        else apply(i);
        highlight(i);
      });
      /** Auto-cross (Sandbox): the empty squares of a finished line get a cross. */
      function autoCross() {
        if (!ctx.tune('autox')) return;
        let any = false;
        for (let k = 0; k < n; k++) {
          if (rowEls[k].classList.contains('ok')) for (let c = 0; c < n; c++) if (!g[k * n + c]) { g[k * n + c] = 2; any = true; }
          if (colEls[k].classList.contains('ok')) for (let r = 0; r < n; r++) if (!g[r * n + k]) { g[r * n + k] = 2; any = true; }
        }
        if (any) render();
      }
      const up = () => { if (!drag) return; drag = null; cells.forEach((el) => el.classList.remove('hl')); autoCross(); check(); };
      ctx.on(window, 'pointerup', up);
      ctx.on(window, 'pointercancel', up);
      function check() {
        const ok = range(n).every((r) => rowEls[r].classList.contains('ok')) && range(n).every((c) => colEls[c].classList.contains('ok'));
        if (!ok) return;
        done = true; timer.stop();
        board.classList.add('solved');
        const t = timer.get(), nb = !fixed && v === 'std' && !mistakesShown && ctx.setBest(n, t, 'min');
        ctx.setStat('solved', ctx.stat('solved', 0) + 1);
        if (pz.key) { const seen = ctx.stat('pics', []) || []; if (!seen.includes(pz.key)) ctx.setStat('pics', seen.concat(pz.key)); }
        if (pz.name) note.replaceChildren(T('It’s ', 'Het is '), h('b', null, T(enA(pz.name), pz.name.toLowerCase())), '!');
        if (pz.own) note.replaceChildren(T('It’s ', 'Het is '), h('b', null, pz.own), '!');
        setTimeout(() => ctx.finish({ win: true, score: t, hints: checks, data: { n, limit, pic: pz.key || null, var: v }, title: pz.name ? T('It’s ' + enA(pz.name), 'Het is een plaatje: ' + pz.name.toLowerCase()) : pz.own ? T('It’s: ', 'Het is: ') + pz.own : T('Puzzle solved', 'Puzzel opgelost'), stats: [[T('Grid', 'Raster'), n + '×' + n], [T('Time', 'Tijd'), ctx.fmtTime(t), nb], [T('Checks', 'Gecontroleerd'), checks]] }), 700);
      }
      function timeUp() {
        done = true; timer.stop(); drag = null;
        ctx.finish({ win: false, score: limit, hints: checks, data: { n, limit, var: v }, title: T('Time’s up', 'Tijd is op'), text: T('You had ' + ctx.fmtTime(limit) + ' for this puzzle.', 'Je had ' + ctx.fmtTime(limit) + ' voor deze puzzel.'), stats: [[T('Grid', 'Raster'), n + '×' + n]] });
      }
      const note = h('div', { class: 'ng-note' }, pz.name || pz.own ? T('What picture is hiding here?', 'Welk plaatje zit hierachter?') : '');
      root.append(bar, seg || vseg ? h('div', { class: 'g-row' }, seg, vseg) : '', board, note, h('div', { class: 'g-row' }, modeSeg,
        ctx.btn(T('Check', 'Controleer'), () => {
          if (done) return;
          mistakesShown = true; checks++;
          let wrong = 0;
          cells.forEach((el, i) => { if ((g[i] === 1 && !pz.sol[i]) || (g[i] === 2 && pz.sol[i])) { wrong++; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); el.style.outline = '2px solid var(--bad)'; setTimeout(() => (el.style.outline = ''), 1400); } });
          ctx.toast(wrong ? T(wrong + (wrong === 1 ? ' mistake found' : ' mistakes found'), wrong + (wrong === 1 ? ' fout gevonden' : ' fouten gevonden')) : T('No mistakes so far', 'Nog geen fouten'));
        }, 'ng-check', 'check')));
      render();
      if (limit) timer.start();
    },
  });
})();
