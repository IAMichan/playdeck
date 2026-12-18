/* Tangram: the seven classic tans (two large triangles, a medium one, two small ones, a square and a parallelogram).
   Drag, turn (45° steps) and flip them to fill a silhouette exactly.
   Every figure is stored as a solution: seven pieces on the half-square grid (type, turn, flip, where), found with an
   exact-cover solver, so each one is solvable. The silhouette is drawn from that solution. Endless levels are mystery
   shapes, assembled from the seven pieces piece by piece from a seed. Any arrangement that fills the silhouette counts:
   the check samples the silhouette and wants it covered (97% by default), so another solution wins as well. */
(function (App) {
  'use strict';
  const T = App.T;
  const K = '#231F2A';

  /* ---------- the pieces ----------
     Canonical shapes in grid units (a small triangle has legs of 1). y points down; a turn k is k × 45° clockwise,
     applied after an optional flip (mirror in x). Even turns keep the corners on the grid, odd turns put them on the
     grid that is turned 45°. */
  const POLY = { L: [[0, 0], [2, 0], [0, 2]], M: [[0, 1], [2, 1], [1, 0]], Q: [[0, 0], [1, 0], [1, 1], [0, 1]], P: [[0, 0], [1, 0], [2, 1], [1, 1]], S: [[0, 0], [0, 1], [1, 1]] };
  const SET = ['L', 'L', 'M', 'Q', 'P', 'S', 'S'];
  const COLORS = ['#D6453D', '#3A78C9', '#F2C641', '#4E9F5E', '#7B5CC8', '#EE8E33', '#2E9C9A'];
  const PNAME = { L: T('large triangle', 'grote driehoek'), M: T('medium triangle', 'middelgrote driehoek'), Q: T('square', 'vierkant'), P: T('parallelogram', 'parallellogram'), S: T('small triangle', 'kleine driehoek') };
  const COS = [], SIN = [];
  for (let k = 0; k < 8; k++) { COS.push(Math.round(Math.cos((k * Math.PI) / 4) * 1e12) / 1e12); SIN.push(Math.round(Math.sin((k * Math.PI) / 4) * 1e12) / 1e12); }
  /** Turns a point k × 45° clockwise. k may be negative (snap turns back with -1): it wraps into 0..7 first. */
  const turn = ([x, y], k) => { k = ((k % 8) + 8) % 8; return [x * COS[k] - y * SIN[k], x * SIN[k] + y * COS[k]]; };
  /** The canonical piece t, flipped (f) and turned (k), around its own origin. */
  function shape(t, k, f) { return POLY[t].map(([x, y]) => turn([f ? -x : x, y], ((k % 8) + 8) % 8)); }
  const at = (s) => shape(s.t, s.k, s.f).map(([x, y]) => [x + s.x, y + s.y]);
  const mid = (pts) => { let x = 0, y = 0; pts.forEach((p) => { x += p[0]; y += p[1]; }); return [x / pts.length, y / pts.length]; };
  function inPoly(px, py, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  /* ---------- the figures ----------
     [id, name, solution, turned 45°]. A solution is seven pieces of five characters: type, turn (0, 2, 4, 6), flip,
     and the corner of the piece's box on the grid (x, y). Found with an exact-cover search on half squares. */
  const FIGS = [
    ['house', T('House', 'Huis'), 'L4000L6020M4012P2112S6022S0013Q0023'],
    ['rocket', T('Rocket', 'Raket'), 'M0010L0011L4011P0103S6013Q0023S0033'],
    ['tophat', T('Top hat', 'Hoge hoed'), 'L0010L4010M4002S0002P0112S6022Q0032'],
    ['t', T('Letter T', 'Letter T'), 'L2000S0000S2020M6020Q0030L6011P2121'],
    ['tree', T('Fir tree', 'Dennenboom'), 'L4000L6020M0012P0103S6013Q0023S0033'],
    ['boot', T('Boot', 'Laars'), 'L0000L4000M4002S0002P0112S6022Q0032'],
    ['fish', T('Fish', 'Vis'), 'L4000L6020M6041P0002S4012Q0022S2032'],
    ['sailboat', T('Sailboat', 'Zeilboot'), 'L6010L6012M4004P0114S6024Q0034S2044'],
    ['mushroom', T('Mushroom', 'Paddenstoel'), 'M6000Q0010P0020S0020L0011L4011S2031'],
    ['cat', T('Cat', 'Kat'), 'S0010S6020M4011L4002L6022P0033Q0014'],
    ['car', T('Car', 'Auto'), 'P0100S6010Q0020S0030L0001M0011L2021'],
    ['hourglass', T('Hourglass', 'Zandloper'), 'L2000L0020M0012P0103S6013Q0023S0033'],
    ['swan', T('Swan', 'Zwaan'), 'S4020M2030L4021P0102L4002S2022Q0023'],
    ['trophy', T('Trophy', 'Beker'), 'M0000L2010S0030Q0011L6021P0102S6012'],
    ['shield', T('Shield', 'Schild'), 'M4000S0000P0110S6020Q0030L2001L0021'],
    ['owl', T('Owl', 'Uil'), 'L6000L4020M4011P0002S4012Q0022S2032'],
    ['arrow', T('Arrow', 'Pijl'), 'Q0000L0010S2001P2001M0011L2012S0032', 1],
    ['turtle', T('Turtle', 'Schildpad'), 'L4000P0020L6020M4031S6041S2002Q0032'],
    ['chair', T('Chair', 'Stoel'), 'Q0000L0001L4001S2022P0122M6032S2003'],
    ['goblet', T('Goblet', 'Kelk'), 'Q0000L0010L4010S2030P2030S4001M0012'],
    ['pawn', T('Pawn', 'Pion'), 'Q0010M0001L2011S0031P0012L6012S4023'],
    ['duck', T('Duck', 'Eend'), 'L2000L6011P2121Q0002S2032S6032M4013'],
    ['bell', T('Bell', 'Klok'), 'L0010L4010P0102M6012Q0022S0032S2023'],
    ['penguin', T('Penguin', 'Pinguïn'), 'Q0010M0001L2011P0012L6012S0032S4023'],
    ['vase', T('Vase', 'Vaas'), 'Q0010L4001L6021M4003P0113S6023S2033'],
    ['kite', T('Kite', 'Vlieger'), 'L4000L6020Q0012S2022P2022S4013M0014'],
    ['crown', T('Crown', 'Kroon'), 'L6000L6020M6030P0002S4012Q0022S2032'],
    ['chick', T('Chick', 'Kuiken'), 'P0010S0010M6001L0011L4011S0002Q0013'],
    ['spade', T('Spade', 'Schep'), 'L0010L4010P0002S4012Q0022S2032M4013'],
    ['bird', T('Bird', 'Vogel'), 'L6000M6010L6021Q0012P0032S4023S2033'],
    ['gem', T('Gem', 'Edelsteen'), 'P2000L0010L4010S0030S6001Q0031M4012'],
    ['saucer', T('Flying saucer', 'Vliegende schotel'), 'P0100M6010L0020L4020Q0040S0050S2041'],
    ['sled', T('Sled', 'Slee'), 'Q0000L6010L4030S2050P2050S4001M4021'],
    ['signpost', T('Signpost', 'Wegwijzer'), 'Q0000L6010S2001M6001P2102L0012S0003'],
    ['key', T('Key', 'Sleutel'), 'L0000L4000M4021S0021P0131S6041Q0051'],
    ['m', T('Letter M', 'Letter M'), 'L6000L4020Q0002M4012S4032P2132S2003'],
    ['v', T('Letter V', 'Letter V'), 'L6000L4020P0002S4012Q0022S2032M4013'],
    ['mountain', T('Mountain', 'Berg'), 'L2000P2100L0020S0001M2011Q0002S2003', 1],
    ['brick', T('Brick', 'Baksteen'), 'L0000L4000M4020P2120S6030S0021Q0031'],
    ['trapezoid', T('Trapezoid', 'Trapezium'), 'L4000L0020M0030P0121S6031Q0041S0051'],
    ['parallelogram', T('Parallelogram', 'Parallellogram'), 'L4000M4020P2120S6030L0040S0021Q0031'],
    ['triangle', T('Triangle', 'Driehoek'), 'L6000L0002M0012P0103S6013Q0023S0033'],
    ['square', T('Square', 'Vierkant'), 'L4000L6020P0002S4012Q0022S2032M4013', 1],
  ];
  const BY_ID = {};
  FIGS.forEach((f, i) => { BY_ID[f[0]] = i; });
  const decode = (code) => { const out = []; for (let i = 0; i < code.length; i += 5) out.push({ t: code[i], k: +code[i + 1], f: +code[i + 2], dx: +code[i + 3], dy: +code[i + 4] }); return out; };

  /* ---------- mystery shapes (endless levels) ----------
     The seven pieces put together on a grid of quarter squares (each square cut along both diagonals), one by one:
     each new piece must share an edge with the shape so far, and compact shapes are preferred. */
  const QP = {
    L: [[0, 0, 0], [0, 0, 1], [0, 0, 2], [0, 0, 3], [1, 0, 0], [1, 0, 3], [0, 1, 0], [0, 1, 3]],
    M: [[0, 0, 2], [0, 0, 1], [1, 0, 2], [1, 0, 3]],
    Q: [[0, 0, 0], [0, 0, 1], [0, 0, 2], [0, 0, 3]],
    P: [[0, 0, 0], [0, 0, 1], [1, 0, 2], [1, 0, 3]],
    S: [[0, 0, 2], [0, 0, 3]],
  };
  let ORIENTS = null;
  function orients() {
    if (ORIENTS) return ORIENTS;
    const rot = (q) => q.map(([x, y, k]) => [-y - 1, x, (k + 1) % 4]);
    const mir = (q) => q.map(([x, y, k]) => [-x - 1, y, k === 1 ? 3 : k === 3 ? 1 : k]);
    const norm = (q) => { const mx = Math.min(...q.map((p) => p[0])), my = Math.min(...q.map((p) => p[1])); return q.map(([x, y, k]) => [x - mx, y - my, k]).sort((a, b) => a[1] - b[1] || a[0] - b[0] || a[2] - b[2]); };
    ORIENTS = {};
    Object.keys(QP).forEach((t) => {
      const out = [], seen = new Set();
      for (let f = 0; f < 2; f++) {
        let q = f ? mir(QP[t]) : QP[t];
        for (let m = 0; m < 4; m++) { const n = norm(q), key = JSON.stringify(n); if (!seen.has(key)) { seen.add(key); out.push({ k: 2 * m, f, q: n }); } q = rot(q); }
      }
      ORIENTS[t] = out;
    });
    return ORIENTS;
  }
  function mulberry(a) {
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /** A mystery shape from seed: a solution in the same form as decode() gives. */
  function mystery(seed) {
    const O = orients();
    for (let attempt = 0; attempt < 20; attempt++) {
      const rnd = mulberry(seed * 7919 + attempt * 104729 + 17);
      const order = ['L', 'L', 'M', 'Q', 'P', 'S', 'S'];
      for (let i = order.length - 1; i > 1; i--) { const j = 1 + Math.floor(rnd() * i); [order[i], order[j]] = [order[j], order[i]]; }
      const occ = new Set(), out = [];
      let x0 = 0, y0 = 0, x1 = 0, y1 = 0, ok = true;
      const key = (x, y, k) => x + ',' + y + ',' + k;
      for (let n = 0; n < order.length && ok; n++) {
        const t = order[n];
        let best = null, bs = -Infinity;
        if (!n) { const o = O[t][Math.floor(rnd() * O[t].length)]; best = { o, dx: 0, dy: 0 }; } else {
          for (const o of O[t]) for (let dy = y0 - 2; dy <= y1 + 1; dy++) for (let dx = x0 - 2; dx <= x1 + 1; dx++) {
            let adj = 0, clash = false, nx0 = x0, ny0 = y0, nx1 = x1, ny1 = y1;
            for (const [x, y, k] of o.q) {
              const X = x + dx, Y = y + dy;
              if (occ.has(key(X, Y, k))) { clash = true; break; }
              if (occ.has(key(X, Y, (k + 1) % 4))) adj++;
              if (occ.has(key(X, Y, (k + 3) % 4))) adj++;
              if (k === 0 && occ.has(key(X, Y - 1, 2))) adj++;
              if (k === 2 && occ.has(key(X, Y + 1, 0))) adj++;
              if (k === 1 && occ.has(key(X + 1, Y, 3))) adj++;
              if (k === 3 && occ.has(key(X - 1, Y, 1))) adj++;
              nx0 = Math.min(nx0, X); ny0 = Math.min(ny0, Y); nx1 = Math.max(nx1, X); ny1 = Math.max(ny1, Y);
            }
            if (clash || !adj) continue;
            const w = nx1 - nx0 + 1, hgt = ny1 - ny0 + 1;
            if (w > 5 || hgt > 5) continue;
            const s = Math.min(adj, 6) - w * hgt * 0.3 + rnd() * 2.2;
            if (s > bs) { bs = s; best = { o, dx, dy }; }
          }
        }
        if (!best) { ok = false; break; }
        best.o.q.forEach(([x, y, k]) => { const X = x + best.dx, Y = y + best.dy; occ.add(key(X, Y, k)); x0 = Math.min(x0, X); y0 = Math.min(y0, Y); x1 = Math.max(x1, X); y1 = Math.max(y1, Y); });
        out.push({ t, k: best.o.k, f: best.o.f, dx: best.dx, dy: best.dy });
      }
      if (ok) { const mx = Math.min(...out.map((p) => p.dx)), my = Math.min(...out.map((p) => p.dy)); return out.map((p) => Object.assign(p, { dx: p.dx - mx, dy: p.dy - my })); }
    }
    return decode(FIGS[0][2]);
  }

  /** A figure: pieces from a solution, turned 45° when rot, laid out with its centre at (cx, cy). */
  function build(sol, rot, cx, cy) {
    let polys = sol.map((p) => {
      const pts = shape(p.t, p.k, p.f), mx = Math.min(...pts.map((q) => q[0])), my = Math.min(...pts.map((q) => q[1]));
      return { t: p.t, k: p.k, f: p.f, pts: pts.map(([x, y]) => [x - mx + p.dx, y - my + p.dy]) };
    });
    if (rot) polys = polys.map((p) => ({ t: p.t, k: p.k + 1, f: p.f, pts: p.pts.map((q) => turn(q, 1)) }));
    const all = polys.flatMap((p) => p.pts);
    const bx0 = Math.min(...all.map((q) => q[0])), bx1 = Math.max(...all.map((q) => q[0])), by0 = Math.min(...all.map((q) => q[1])), by1 = Math.max(...all.map((q) => q[1]));
    const ox = cx - (bx0 + bx1) / 2, oy = cy - (by0 + by1) / 2;
    polys.forEach((p) => {
      p.pts = p.pts.map(([x, y]) => [x + ox, y + oy]);
      const s0 = shape(p.t, p.k, p.f)[0];
      p.x = p.pts[0][0] - s0[0]; p.y = p.pts[0][1] - s0[1]; p.k = ((p.k % 8) + 8) % 8;
    });
    return { polys, w: bx1 - bx0, h: by1 - by0, origin: [ox, oy], rot: !!rot };
  }
  const sizeOf = (sol, rot) => { const b = build(sol, rot, 0, 0); return [b.w, b.h]; };

  /* ---------- levels ---------- */
  const T3 = (n) => 100 + n * 4; // seconds for three stars
  function figLevel(n) {
    const f = FIGS[n - 1];
    return {
      options: { fig: f[0] },
      goal: T('Make the ' + String(f[1]).toLowerCase(), 'Leg: ' + String(f[1]).toLowerCase()),
      stars: (r) => (!r.hints && r.score <= T3(n) ? 3 : (r.hints || 0) <= 1 ? 2 : 1),
      starsText: T('Stars: 3★ without hints within ' + App.fmtTime(T3(n)) + ' · 2★ with at most one hint', 'Sterren: 3★ zonder hints binnen ' + App.fmtTime(T3(n)) + ' · 2★ met hoogstens één hint'),
    };
  }
  function endlessLevel(k) {
    const t3 = Math.round(App.levels.grow(k, 240, 360, 30));
    return {
      options: { fig: 'x' + k },
      goal: T('Fill mystery shape ' + k, 'Vul raadselvorm ' + k),
      stars: (r) => (!r.hints && r.score <= t3 ? 3 : (r.hints || 0) <= 1 ? 2 : 1),
      starsText: T('Stars: 3★ without hints within ' + App.fmtTime(t3) + ' · 2★ with at most one hint', 'Sterren: 3★ zonder hints binnen ' + App.fmtTime(t3) + ' · 2★ met hoogstens één hint'),
    };
  }

  /* Sandbox values (docs/game-contract.md). The snap and the fit are read on every drop; the head start when the
     figure is laid out. Every figure has a stored solution, so a head start of up to six pieces always fits. */
  const TUNE = [
    { key: 'snap', name: T('Snap distance', 'Klikafstand'), desc: T('How close to a grid point a piece must be to click into place.', 'Hoe dicht een stuk bij een rasterpunt moet zijn om op zijn plek te klikken.'), min: 0, max: 0.5, step: 0.05, def: 0.3, fmt: (v) => (v ? Math.round(v * 100) + '%' : T('Off', 'Uit')) },
    { key: 'fit', name: T('Fit needed', 'Nodige pasvorm'), desc: T('How much of the silhouette must be covered to win.', 'Hoeveel van het silhouet bedekt moet zijn om te winnen.'), min: 0.9, max: 0.99, step: 0.01, def: 0.97, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'start', name: T('Head start', 'Voorsprong'), desc: T('Pieces already in place at the start.', 'Stukken die bij de start al op hun plek liggen.'), min: 0, max: 6, step: 1, def: 0, restart: true },
    { key: 'edges', name: T('Inner lines', 'Binnenlijnen'), desc: T('Shows where the pieces of the solution meet.', 'Laat zien waar de stukken van de oplossing elkaar raken.'), min: 0, max: 1, step: 0.1, def: 0, fmt: (v) => Math.round(v * 100) + '%' },
  ];

  const css = `
  .tg-board { position: relative; width: min(100%, 540px); box-sizing: border-box; border: 2px solid var(--ill-ink); border-radius: 16px; overflow: hidden;
    background: var(--p-paper); box-shadow: 0 4px 0 var(--tg-sh, var(--ill-shadow)); touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; outline: none; }
  [data-theme="dark"] .tg-board { --tg-sh: rgba(0, 0, 0, .55); background: color-mix(in srgb, var(--p-paper) 88%, var(--p-navy)); }
  .tg-board:focus-visible { box-shadow: 0 0 0 3px var(--accent), 0 4px 0 var(--tg-sh, var(--ill-shadow)); }
  .tg-board svg { display: block; width: 100%; height: auto; }
  .tg-dots { fill: color-mix(in srgb, var(--ill-ink) 14%, transparent); }
  .tg-tray { fill: color-mix(in srgb, var(--ill-ink) 7%, transparent); }
  .tg-trayline { stroke: color-mix(in srgb, var(--ill-ink) 22%, transparent); stroke-width: .03; stroke-dasharray: .12 .1; }
  .tg-sil-o { fill: var(--ill-ink); stroke: var(--ill-ink); stroke-width: .14; stroke-linejoin: round; }
  .tg-sil { fill: #4A4352; stroke: #4A4352; stroke-width: .06; stroke-linejoin: round; }
  .tg-edge { fill: none; stroke: rgba(255, 255, 255, .55); stroke-width: .035; stroke-linejoin: round; }
  .tg-p { stroke: var(--ill-ink); stroke-width: .07; stroke-linejoin: round; cursor: grab; transition: filter .15s; }
  .tg-p.sel { filter: brightness(1.12) drop-shadow(0 .06px .1px rgba(0, 0, 0, .35)); }
  .tg-p.drag { cursor: grabbing; }
  .tg-ring { fill: none; stroke: var(--ill-ink); stroke-width: .05; stroke-dasharray: .14 .09; pointer-events: none; }
  .tg-gl { fill: none; stroke: rgba(255, 255, 255, .55); stroke-width: .06; stroke-linecap: round; pointer-events: none; }
  .tg-board.won .tg-p { animation: tg-glow .7s ease-in-out 2; }
  .tg-board.won .tg-sil-o { stroke: var(--p-yellow); }
  .tg-name { margin: 0; font: 850 16px var(--round); color: var(--ink); text-align: center; }
  .tg-tools { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
  .tg-tools .btn svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
  .tg-keys { font-size: 12px; color: var(--muted); text-align: center; max-width: 540px; }
  @media (pointer: coarse) { .tg-keys { display: none; } }
  @keyframes tg-glow { 50% { filter: brightness(1.3); } }
  @media (prefers-reduced-motion: reduce) { .tg-board.won .tg-p { animation: none; } .tg-p { transition: none; } }
  `;

  const ICON_L = '<path d="M9 5H5v4"/><path d="M5.6 9A7.5 7.5 0 1 1 6 16.5"/>';
  const ICON_R = '<path d="M15 5h4v4"/><path d="M18.4 9A7.5 7.5 0 1 0 18 16.5"/>';
  const ICON_F = '<path d="M12 3v18" stroke-dasharray="2 2"/><path d="M9 7L4 17h5z"/><path d="M15 7l5 10h-5z"/>';

  App.register({
    id: 'tangram',
    name: T('Tangram', 'Tangram'),
    cat: 'logic',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Turn, flip and slide the seven classic pieces to fill a silhouette exactly.', 'Draai, spiegel en schuif de zeven klassieke stukken tot ze een silhouet precies vullen.'),
    tags: 'tangram tans shapes silhouette puzzle pieces triangles geometry vormen stukken driehoeken figuren',
    badge: T('New', 'Nieuw'),
    icon: '<rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><path d="M3.5 3.5L12 12l8.5-8.5M3.5 20.5L12 12M12 20.5l8.5-8.5M16.2 16.2L12 12M16.2 7.8L20.5 12"/>',
    art: (function () {
      const O = `stroke="${K}" stroke-width="2" stroke-linejoin="round"`;
      const s = 7, ox = 10, oy = 7;
      const P = (pts) => pts.map(([x, y]) => (ox + x * s).toFixed(1) + ',' + (oy + y * s).toFixed(1)).join(' ');
      const tans = [[[[0, 0], [4, 0], [2, 2]], '#D6453D'], [[[0, 0], [2, 2], [0, 4]], '#3A78C9'], [[[4, 0], [4, 2], [3, 1]], '#EE8E33'], [[[3, 1], [4, 2], [3, 3], [2, 2]], '#4E9F5E'],
        [[[2, 2], [3, 3], [1, 3]], '#2E9C9A'], [[[0, 4], [1, 3], [3, 3], [2, 4]], '#9A7BE0'], [[[2, 4], [4, 2], [4, 4]], '#F2C641']];
      return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#7B5CC8" ${O}/>` +
        '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
        '<ellipse cx="24" cy="41.5" rx="15" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
        `<rect x="${ox}" y="${oy + 2.6}" width="28" height="28" rx="1.5" fill="${K}"/>` +
        tans.map(([pts, c]) => `<polygon points="${P(pts)}" fill="${c}" ${O}/>`).join('') +
        `<path d="M${ox + 4} ${oy + 3}l6 0" stroke="rgba(255,255,255,.7)" stroke-width="2" stroke-linecap="round"/>`;
    })(),
    score: { unit: 'time', better: 'min' },
    daily: true,
    zen: { hide: ['t'] },
    undo: true,
    hints: true,
    bestLabel: (rec) => { const v = rec.get('stat:wins', 0); return v ? T(v + ' solved', v + ' opgelost') : null; },
    controls: [
      { keys: 'Arrows', pad: 'dpad', touch: T('Drag a piece', 'Sleep een stuk'), do: T('Move the piece', 'Stuk verplaatsen') },
      { keys: ['E', 'Q'], pad: ['X', 'Y'], touch: T('Tap a piece', 'Tik op een stuk'), do: T('Turn 45° (right, left)', 'Draai 45° (rechts, links)') },
      { keys: 'F', pad: 'RT', touch: T('Flip button', 'Knop Spiegel'), do: T('Flip the piece', 'Stuk spiegelen') },
      { keys: ['Enter', 'Space'], pad: 'A', do: T('Pick the next piece', 'Volgend stuk kiezen') },
    ],
    help: T(`<p>Use all seven pieces to fill the dark silhouette exactly: two large triangles, a medium one, two small ones, a square and a parallelogram.</p>
      <ul><li><b>Drag</b> a piece to move it. Close to the right spot it clicks into place on the grid.</li>
      <li><b>Tap</b> a piece to turn it 45°. The buttons turn it the other way and <b>flip</b> it (the parallelogram needs that sometimes).</li>
      <li>Pieces may not stick out or overlap: the figure is done when the silhouette is filled.</li></ul>
      <p>Stuck? A <b>hint</b> puts one piece where it belongs. In the <b>levels</b> the figures get harder; after the last one come mystery shapes. Fewer hints and less time give more stars.</p>`,
    `<p>Leg met alle zeven stukken het donkere silhouet precies vol: twee grote driehoeken, een middelgrote, twee kleine, een vierkant en een parallellogram.</p>
      <ul><li><b>Sleep</b> een stuk om het te verplaatsen. Dicht bij de goede plek klikt het vast op het raster.</li>
      <li><b>Tik</b> op een stuk om het 45° te draaien. Met de knoppen draai je de andere kant op en <b>spiegel</b> je het (het parallellogram heeft dat soms nodig).</li>
      <li>Stukken mogen niet uitsteken of overlappen: de figuur is klaar als het silhouet gevuld is.</li></ul>
      <p>Vast? Een <b>hint</b> legt één stuk op zijn plek. In de <b>levels</b> worden de figuren moeilijker; na de laatste komen raadselvormen. Minder hints en minder tijd geven meer sterren.</p>`),
    tutorial: {
      options: { fig: 'house' },
      seed: 7,
      steps: [
        { target: '.tg-board', text: T('Fill the dark house with all seven pieces from the tray below it.', 'Vul het donkere huis met alle zeven stukken uit de bak eronder.') },
        { target: '.tg-board', waitFor: 'moved', text: T('Drag a piece onto the house. Close to the right spot it clicks into place.', 'Sleep een stuk naar het huis. Dicht bij de goede plek klikt het vast.') },
        { target: '.tg-board', waitFor: 'turned', text: T('Tap a piece to turn it 45°.', 'Tik op een stuk om het 45° te draaien.') },
        { target: '.tg-tools', text: T('These buttons turn the chosen piece the other way, flip it or send everything back. Now fill the house!', 'Met deze knoppen draai je het gekozen stuk de andere kant op, spiegel je het of leg je alles terug. Vul nu het huis!') },
      ],
    },
    levels: {
      count: FIGS.length,
      get: (n) => figLevel(n),
      endless: (k) => endlessLevel(k),
      worlds: [[T('Playroom', 'Speelkamer'), 1], [T('Garden', 'Tuin'), 12], [T('Workshop', 'Werkplaats'), 23], [T('Masters', 'Meesters'), 34]],
    },
    achievements: [
      { id: 'quick', name: T('Quick fingers', 'Vlugge vingers'), desc: T('Solve a figure within a minute without a hint.', 'Los een figuur op binnen een minuut, zonder hint.'), icon: 'bolt', test: (e) => e.win && !e.hints && e.score < 60 },
      { id: 'master', name: T('Grand master', 'Grootmeester'), desc: T('Solve one of the Masters figures without a hint.', 'Los een van de Meesters-figuren op zonder hint.'), icon: 'crown', test: (e) => e.win && !e.hints && e.data && e.data.n >= 34 },
      { id: 'mystery', name: T('Mystery solved', 'Raadsel opgelost'), desc: T('Fill a mystery shape.', 'Vul een raadselvorm.'), icon: 'sparkle', test: (e) => e.win && e.data && e.data.gen },
      { id: 'w25', name: T('Shape shifter', 'Vormenmaker'), desc: T('Solve 25 figures.', 'Los 25 figuren op.'), icon: 'trophy', test: () => App.records('tangram').get('stat:wins', 0) >= 25 },
    ],
    tune: TUNE,
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const NS = 'http://www.w3.org/2000/svg';

      /* ---------- which figure ---------- */
      const saved = !isLevel && !ctx.locked && !ctx.sandbox ? ctx.load() : null;
      let fig = String(ctx.option('fig', '') || '');
      const resume = saved && saved.v === 1 && Array.isArray(saved.pcs) && saved.pcs.length === 7 && (BY_ID[saved.fig] != null || /^x\d+$/.test(saved.fig || '')) && (!fig || fig === saved.fig);
      if (resume) fig = saved.fig;
      if (!(fig in BY_ID) && !/^x\d+$/.test(fig)) fig = FIGS[ctx.rand(FIGS.length)][0];
      const gen = fig[0] === 'x';
      const idx = gen ? -1 : BY_ID[fig];
      const sol = gen ? mystery(+fig.slice(1)) : decode(FIGS[idx][2]);
      const rot = gen ? +fig.slice(1) % 3 === 0 : !!FIGS[idx][3];
      const title = gen ? T('Mystery shape', 'Raadselvorm') : FIGS[idx][1];

      /* ---------- layout (grid units) ---------- */
      const fh = sizeOf(sol, rot)[1];
      const VW = 11, FH = Math.max(4.8, fh + 1.2), TY = FH + 0.35, VH = TY + 2.55;
      const F = build(sol, rot, VW / 2, FH / 2);
      const HOME = [[0.75, 0], [3.15, 0], [5.55, 0], [8.05, 0], [5.55, 1.25], [9.25, 0.05], [8.05, 1.3]].map(([x, y]) => [x, y + TY]);
      const home = (i) => ({ t: SET[i], k: 0, f: 0, x: HOME[i][0], y: HOME[i][1] });
      let pcs = resume ? saved.pcs.map((p, i) => ({ t: SET[i], k: ((p.k | 0) % 8 + 8) % 8, f: p.f ? 1 : 0, x: +p.x || HOME[i][0], y: +p.y || HOME[i][1] })) : SET.map((_, i) => home(i));
      // head start (Sandbox): some pieces already where the solution has them
      if (!resume) {
        const used = new Set();
        for (let n = 0; n < ctx.tune('start'); n++) {
          const tp = F.polys[n], i = SET.findIndex((t, j) => t === tp.t && !used.has(j));
          used.add(i);
          pcs[i] = { t: tp.t, k: tp.k, f: tp.f, x: tp.x, y: tp.y };
        }
      }
      let sel = -1, order = SET.map((_, i) => i), done = false, hints = resume ? saved.hints | 0 : 0, history = [];
      const ox = F.origin[0], oy = F.origin[1];

      /* ---------- view ---------- */
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', `0 0 ${VW} ${VH.toFixed(2)}`);
      svg.setAttribute('role', 'img');
      let dots = '';
      for (let x = 0.5; x < VW; x += 1) for (let y = 0.5; y < FH; y += 1) dots += `<circle cx="${x}" cy="${y}" r=".035"/>`;
      const polyStr = (pts) => pts.map((q) => q[0].toFixed(3) + ',' + q[1].toFixed(3)).join(' ');
      const silO = F.polys.map((p) => `<polygon class="tg-sil-o" points="${polyStr(p.pts)}"/>`).join('');
      const sil = F.polys.map((p) => `<polygon class="tg-sil" points="${polyStr(p.pts)}"/>`).join('');
      const edges = F.polys.map((p) => `<polygon class="tg-edge" points="${polyStr(p.pts)}"/>`).join('');
      svg.innerHTML = `<g class="tg-dots">${dots}</g><rect class="tg-tray" x="0" y="${FH}" width="${VW}" height="${(VH - FH).toFixed(2)}"/>` +
        `<path class="tg-trayline" d="M0 ${FH}H${VW}"/><g>${silO}</g><g>${sil}</g><g class="tg-edges">${edges}</g><g class="tg-pcs"></g><g class="tg-fx"></g>`;
      const gP = svg.querySelector('.tg-pcs'), gEdges = svg.querySelector('.tg-edges'), gFx = svg.querySelector('.tg-fx');
      const els = pcs.map((p, i) => {
        const g = document.createElementNS(NS, 'g');
        g.innerHTML = `<polygon class="tg-p" fill="${COLORS[i]}" data-i="${i}"/><polyline class="tg-gl"/>`;
        gP.appendChild(g);
        return g;
      });
      const ring = document.createElementNS(NS, 'polygon');
      ring.setAttribute('class', 'tg-ring');
      gFx.appendChild(ring);
      const board = h('div', { class: 'tg-board', tabindex: '0', 'aria-label': T('Tangram board', 'Tangrambord') }, svg);
      const name = h('p', { class: 'tg-name', 'aria-live': 'polite' });
      const bar = ctx.bar([
        { key: 'f', label: T('Figure', 'Figuur'), value: gen ? '?' : String(idx + 1), hl: true },
        { key: 'p', label: T('Placed', 'Gelegd'), value: '0/7' },
        { key: 't', label: T('Time', 'Tijd'), value: '0:00' },
      ]);
      const timer = ctx.timer((s) => bar.set('t', ctx.fmtTime(s)));
      const tool = (label, icon, fn, cls) => { const b = ctx.btn(label, fn, 'ghost ' + (cls || '')); b.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>`); return b; };
      const tools = h('div', { class: 'tg-tools' },
        tool(T('Left', 'Links'), ICON_L, () => act('turn', -1)),
        tool(T('Right', 'Rechts'), ICON_R, () => act('turn', 1)),
        tool(T('Flip', 'Spiegel'), ICON_F, () => act('flip'), 'tg-flip'),
        ctx.btn(T('Reset', 'Terugleggen'), () => resetAll(), 'ghost', 'erase'),
        isLevel || ctx.locked ? null : ctx.btn(T('New figure', 'Nieuwe figuur'), () => { ctx.clearSave(); ctx.restart(); }, 'ghost', 'restart'));
      root.append(bar, name, board, tools,
        h('div', { class: 'tg-keys' }, T('Arrows move · E and Q turn · F flips · Enter picks the next piece', 'Pijltjes schuiven · E en Q draaien · F spiegelt · Enter kiest het volgende stuk')));

      /** Pieces that sit exactly where the stored solution has a piece of the same type. */
      function matched() {
        const used = new Set(), slots = new Set();
        F.polys.forEach((tp, si) => {
          for (let i = 0; i < 7; i++) {
            if (used.has(i) || pcs[i].t !== tp.t) continue;
            const pts = at(pcs[i]);
            if (pts.every((q) => tp.pts.some((r) => Math.abs(r[0] - q[0]) < 0.04 && Math.abs(r[1] - q[1]) < 0.04))) { used.add(i); slots.add(si); break; }
          }
        });
        return { used, slots };
      }
      /** Share of the silhouette that is covered, sampled on a fine grid. */
      function coverage() {
        const all = F.polys.flatMap((p) => p.pts), polys = pcs.map(at);
        const x0 = Math.min(...all.map((q) => q[0])), x1 = Math.max(...all.map((q) => q[0])), y0 = Math.min(...all.map((q) => q[1])), y1 = Math.max(...all.map((q) => q[1]));
        let inside = 0, cov = 0;
        for (let x = x0 + 0.0437; x < x1; x += 0.1) for (let y = y0 + 0.0291; y < y1; y += 0.1) {
          if (!F.polys.some((p) => inPoly(x, y, p.pts))) continue;
          inside++;
          if (polys.some((p) => inPoly(x, y, p))) cov++;
        }
        return inside ? cov / inside : 0;
      }
      function render() {
        pcs.forEach((p, i) => {
          const pts = at(p), poly = els[i].firstChild, gl = els[i].lastChild;
          poly.setAttribute('points', polyStr(pts));
          poly.classList.toggle('sel', i === sel);
          // a small white glint along the first edge, inside the piece
          const c = mid(pts), a = pts[0], b = pts[1];
          const ia = [a[0] + (c[0] - a[0]) * 0.3, a[1] + (c[1] - a[1]) * 0.3], ib = [b[0] + (c[0] - b[0]) * 0.3, b[1] + (c[1] - b[1]) * 0.3];
          gl.setAttribute('points', polyStr([[ia[0] + (ib[0] - ia[0]) * 0.15, ia[1] + (ib[1] - ia[1]) * 0.15], [ia[0] + (ib[0] - ia[0]) * 0.45, ia[1] + (ib[1] - ia[1]) * 0.45]]));
        });
        order.forEach((i) => gP.appendChild(els[i]));
        if (sel >= 0) ring.setAttribute('points', polyStr(grow(at(pcs[sel]), 0.12))); else ring.removeAttribute('points');
        ring.style.display = sel >= 0 && !done ? '' : 'none';
        gEdges.style.opacity = ctx.tune('edges');
        const m = matched().used.size;
        bar.set('p', m + '/7');
        name.textContent = title + (sel >= 0 ? ' · ' + PNAME[pcs[sel].t] : '');
        svg.setAttribute('aria-label', T(`Tangram: ${title}. ${m} of 7 pieces where the solution has them.`, `Tangram: ${title}. ${m} van de 7 stukken liggen waar de oplossing ze heeft.`));
      }
      const grow = (pts, d) => { const c = mid(pts); return pts.map(([x, y]) => { const dx = x - c[0], dy = y - c[1], l = Math.hypot(dx, dy) || 1; return [x + (dx / l) * d, y + (dy / l) * d]; }); };

      /* ---------- moves ---------- */
      const snapshot = () => JSON.stringify(pcs);
      function remember(before) {
        if (before === snapshot()) return;
        history.push(before);
        if (history.length > 200) history.shift();
        ctx.canUndo(!done && history.length > 0);
        save();
      }
      function save() { if (!isLevel && !ctx.locked && !done) ctx.save({ v: 1, fig, pcs, hints }); }
      /** Snap a piece's position to the figure's grid when it is close enough. */
      function snap(p, dist) {
        if (!(dist > 0)) return;
        let u = p.x - ox, v = p.y - oy;
        if (F.rot) [u, v] = turn([u, v], -1);
        const ru = Math.round(u), rv = Math.round(v);
        if (Math.hypot(ru - u, rv - v) > dist) return;
        let [x, y] = [ru, rv];
        if (F.rot) [x, y] = turn([x, y], 1);
        p.x = x + ox; p.y = y + oy;
      }
      /** Keep a piece on the board. */
      function clamp(p) {
        const c = mid(at(p));
        const dx = Math.max(0.2, Math.min(VW - 0.2, c[0])) - c[0], dy = Math.max(0.2, Math.min(VH - 0.2, c[1])) - c[1];
        p.x += dx; p.y += dy;
      }
      function turnPiece(i, dir) {
        const p = pcs[i], c0 = mid(at(p));
        p.k = (p.k + dir + 8) % 8;
        const c1 = mid(at(p));
        p.x += c0[0] - c1[0]; p.y += c0[1] - c1[1];
        snap(p, ctx.tune('snap'));
        clamp(p);
      }
      function flipPiece(i) {
        const p = pcs[i], c0 = mid(at(p));
        p.f ^= 1; p.k = (8 - p.k) % 8;
        const c1 = mid(at(p));
        p.x += c0[0] - c1[0]; p.y += c0[1] - c1[1];
        snap(p, ctx.tune('snap'));
        clamp(p);
      }
      function select(i) {
        sel = i;
        if (i >= 0) { order = order.filter((j) => j !== i); order.push(i); }
      }
      function act(what, dir) {
        if (done) return;
        if (sel < 0) { select(order[order.length - 1]); }
        const before = snapshot();
        if (what === 'turn') { turnPiece(sel, dir); ctx.tutorialStep('turned'); ctx.tone(dir > 0 ? 660 : 590, 0.04, 'triangle', 0.035); }
        else { flipPiece(sel); ctx.tone(520, 0.05, 'triangle', 0.035); }
        timer.start();
        remember(before);
        after();
      }
      function resetAll() {
        if (done) return;
        const before = snapshot();
        pcs = SET.map((_, i) => home(i));
        select(-1);
        remember(before);
        render();
      }
      /** After every change: draw, and check whether the silhouette is filled. */
      function after() {
        render();
        if (!done && coverage() >= ctx.tune('fit')) win();
      }
      function win() {
        done = true;
        timer.stop();
        ctx.clearSave();
        ctx.canUndo(false);
        sel = -1;
        render();
        board.classList.add('won');
        ctx.sfx.good();
        ctx.vibrate([15, 30, 15]);
        ctx.setStat('wins', ctx.stat('wins', 0) + 1);
        const time = timer.get();
        ctx.timeout(() => ctx.finish({
          win: true, score: time, hints,
          data: { fig, gen, n: isLevel ? ctx.session.level : idx + 1, time },
          title: T('Figure complete', 'Figuur af'),
          text: hints ? T(`${title} in ${ctx.fmtTime(time)}, with ${hints} ${hints === 1 ? 'hint' : 'hints'}.`, `${title} in ${ctx.fmtTime(time)}, met ${hints} ${hints === 1 ? 'hint' : 'hints'}.`) : T(`${title} in ${ctx.fmtTime(time)}, all by yourself.`, `${title} in ${ctx.fmtTime(time)}, helemaal zelf.`),
          stats: [[T('Time', 'Tijd'), ctx.fmtTime(time)], [T('Hints', 'Hints'), hints]],
        }), 1000);
      }

      /* ---------- pointer ---------- */
      let drag = null;
      const ptOf = (e) => { const r = svg.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * VW, ((e.clientY - r.top) / r.height) * VH]; };
      function pieceAt(x, y) {
        for (let n = order.length - 1; n >= 0; n--) { const i = order[n]; if (inPoly(x, y, at(pcs[i]))) return i; }
        // a near miss on a thin piece still picks it: the closest centre within half a square
        let best = -1, bd = 0.5;
        order.forEach((i) => { const c = mid(at(pcs[i])), d = Math.hypot(c[0] - x, c[1] - y); if (d < bd) { bd = d; best = i; } });
        return best;
      }
      ctx.on(board, 'pointerdown', (e) => {
        if (done || drag || (e.button != null && e.button > 0)) return;
        const [x, y] = ptOf(e), i = pieceAt(x, y);
        if (i < 0) { select(-1); render(); return; }
        e.preventDefault();
        select(i);
        drag = { id: e.pointerId, i, x0: x, y0: y, px: pcs[i].x, py: pcs[i].y, moved: false, before: snapshot(), cx: e.clientX, cy: e.clientY };
        try { board.setPointerCapture(e.pointerId); } catch (_) { /* synthetic event */ }
        els[i].firstChild.classList.add('drag');
        render();
      });
      ctx.on(board, 'pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const [x, y] = ptOf(e);
        if (!drag.moved && Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) < 7) return;
        drag.moved = true;
        const p = pcs[drag.i];
        p.x = drag.px + x - drag.x0; p.y = drag.py + y - drag.y0;
        clamp(p);
        render();
      });
      const up = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag;
        drag = null;
        els[d.i].firstChild.classList.remove('drag');
        timer.start();
        if (!d.moved) { turnPiece(d.i, 1); ctx.tutorialStep('turned'); ctx.tone(660, 0.04, 'triangle', 0.035); }
        else {
          const p = pcs[d.i], bx = p.x, by = p.y;
          snap(p, ctx.tune('snap'));
          ctx.tutorialStep('moved');
          if (p.x !== bx || p.y !== by) { ctx.tone(880, 0.05, 'sine', 0.04); ctx.vibrate(8); }
        }
        remember(d.before);
        after();
      };
      ctx.on(board, 'pointerup', up);
      ctx.on(board, 'pointercancel', up);
      ctx.on(board, 'lostpointercapture', up);

      /* ---------- keyboard ---------- */
      const STEP = 0.25;
      ctx.keys((e) => {
        if (done || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.target && e.target.closest && e.target.closest('button, a, input, select, .choice')) return;
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
        if (dir) {
          e.preventDefault();
          if (sel < 0) { select(order[order.length - 1]); render(); return; }
          const before = snapshot(), p = pcs[sel];
          p.x += dir[0] * STEP; p.y += dir[1] * STEP;
          clamp(p);
          snap(p, Math.min(ctx.tune('snap'), 0.13));
          timer.start();
          remember(before);
          after();
        } else if (k === 'e' || k === 'q') { e.preventDefault(); act('turn', k === 'e' ? 1 : -1); }
        else if (k === 'f') { e.preventDefault(); act('flip'); }
        else if (k === 'Enter' || k === ' ') {
          e.preventDefault();
          select(sel < 0 ? 0 : (sel + 1) % 7);
          render();
        } else if (k === 'Escape' && sel >= 0) { e.preventDefault(); select(-1); render(); }
      });

      /* ---------- undo and hint ---------- */
      ctx.onUndo(() => {
        if (done || !history.length) return;
        pcs = JSON.parse(history.pop());
        ctx.canUndo(history.length > 0);
        save();
        render();
      });
      ctx.onHint(() => {
        if (done) return false;
        const m = matched(), si = F.polys.findIndex((_, s) => !m.slots.has(s));
        if (si < 0) return false;
        const tp = F.polys[si], i = SET.findIndex((t, j) => t === tp.t && !m.used.has(j));
        if (i < 0) return false;
        const before = snapshot();
        pcs[i] = { t: tp.t, k: tp.k, f: tp.f, x: tp.x, y: tp.y };
        // loose pieces lying in that spot go back to the tray
        const c = mid(tp.pts);
        pcs.forEach((p, j) => { if (j !== i && !m.used.has(j) && (inPoly(c[0], c[1], at(p)) || tp.pts.some((q) => inPoly(q[0] * 0.8 + c[0] * 0.2, q[1] * 0.8 + c[1] * 0.2, at(p))))) pcs[j] = home(j); });
        select(i);
        hints++;
        timer.start();
        ctx.tone(990, 0.08, 'sine', 0.04);
        remember(before);
        after();
        return true;
      });
      ctx.canUndo(false);
      render();
      if (resume || ctx.tune('start')) after();
    },
  });
})(window.App);
