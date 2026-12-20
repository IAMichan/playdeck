/* Bubble Pop: aim, bounce and shoot bubbles into the field that hangs from the ceiling. Three of a colour pop,
   loose clusters fall. Classic is an endless round for points; 40 levels are generated from a seed per level. */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- the field ---------- */
  const W = 360, H = 600, R = 18, COLS = 10, RH = R * Math.sqrt(3), TOP0 = 8, DEAD = 498;
  const LX = W / 2, LY = H - 50, NX = LX - 92, NY = LY + 10; // launcher and the next bubble
  const STONE = 7, RAIN = 8, BOMB = 9, EMPTY = -1;
  const COLL = 2 * R * 0.8; // a shot hits a bubble a little before they touch, so it can slip through gaps
  const MIN_A = (11 * Math.PI) / 180;
  const K = '#231F2A';
  /* Seven colours, each with its own symbol, so they also read without colour vision. */
  const COLORS = ['#E04B43', '#F2C641', '#4FB063', '#3F86D9', '#8E66D6', '#F08A35', '#2EB3B0'];
  const NAMES = [T('red heart', 'rood hart'), T('yellow star', 'gele ster'), T('green diamond', 'groene ruit'), T('blue drop', 'blauwe druppel'), T('purple triangle', 'paarse driehoek'), T('orange square', 'oranje vierkant'), T('teal cross', 'blauwgroen kruis')];
  const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];

  /* Sandbox values (docs/game-contract.md). The shot is traced in 3 px steps, far below a bubble (36 px), so nothing
     tunnels at any speed; the speed is read every frame. Rows and colours build the Classic field at the start. */
  const pct = (d) => (v) => `${Math.round((v / d) * 100)}%`;
  const TUNE = [
    { key: 'aim', name: T('Aim line', 'Richtlijn'), desc: T('How far the dotted line goes on after the first bounce.', 'Hoe ver de stippellijn doorloopt na de eerste stuiter.'), min: 0, max: 600, step: 10, def: 120, fmt: (v) => `${v} px` },
    { key: 'drop', name: T('Shots before the ceiling drops', 'Schoten voor het plafond zakt'), desc: T('Shots in a row without a pop before a new row comes in.', 'Schoten op rij zonder knal voordat er een nieuwe rij bijkomt.'), min: 2, max: 15, step: 1, def: 5 },
    { key: 'colors', name: T('Colours', 'Kleuren'), desc: T('Fewer colours make groups easier.', 'Met minder kleuren maak je makkelijker groepjes.'), min: 3, max: 7, step: 1, def: 5, restart: true },
    { key: 'rows', name: T('Starting rows', 'Rijen bij de start'), min: 2, max: 11, step: 1, def: 6, restart: true },
    { key: 'special', name: T('Special bubbles', 'Speciale bellen'), desc: T('Chance that the next bubble is a bomb or a rainbow.', 'Kans dat de volgende bel een bom of een regenboog is.'), min: 0, max: 0.5, step: 0.01, def: 0.06, fmt: (v) => `${Math.round(v * 100)}%` },
    { key: 'speed', name: T('Bubble speed', 'Snelheid van de bel'), min: 400, max: 1800, step: 20, def: 900, fmt: pct(900) },
  ];

  /* ---------- pure field logic: F = { g: rows of cells, par, ceil } ---------- */
  const topY = (F) => TOP0 + F.ceil * RH;
  const shf = (F, r) => (r + F.par) & 1; // shifted rows sit half a bubble to the right and hold one bubble less
  const ncol = (F, r) => COLS - shf(F, r);
  const cx = (F, r, c) => R + c * 2 * R + shf(F, r) * R;
  const cy = (F, r) => topY(F) + R + r * RH;
  const at = (F, r, c) => (r >= 0 && r < F.g.length && c >= 0 && c < ncol(F, r) ? F.g[r][c] : EMPTY);
  const emptyRow = () => Array(COLS).fill(EMPTY);
  function ensureRows(F, n) { while (F.g.length < n) F.g.push(emptyRow()); }
  function trim(F) { while (F.g.length && F.g[F.g.length - 1].every((v) => v === EMPTY)) F.g.pop(); }
  function nbrs(F, r, c) {
    const a = shf(F, r) ? c : c - 1;
    return [[r, c - 1], [r, c + 1], [r - 1, a], [r - 1, a + 1], [r + 1, a], [r + 1, a + 1]].filter(([p, q]) => p >= 0 && q >= 0 && q < ncol(F, p));
  }
  function each(F, fn) { for (let r = 0; r < F.g.length; r++) for (let c = 0; c < ncol(F, r); c++) if (F.g[r][c] !== EMPTY) fn(r, c, F.g[r][c]); }
  function hitsAny(F, x, y) {
    const r0 = Math.round((y - topY(F) - R) / RH);
    for (let r = Math.max(0, r0 - 1); r <= Math.min(F.g.length - 1, r0 + 1); r++) {
      const yy = cy(F, r);
      for (let c = 0; c < ncol(F, r); c++) if (F.g[r][c] !== EMPTY && (cx(F, r, c) - x) ** 2 + (yy - y) ** 2 < COLL * COLL) return true;
    }
    return false;
  }
  /** The path of a shot at angle ang: a polyline that bounces off the side walls. extra = how far to go on after the
      first bounce (Infinity for the real shot). */
  function trace(F, ang, extra) {
    let x = LX, y = LY - 4, dx = Math.cos(ang), dy = -Math.sin(ang), after = -1;
    const pts = [[x, y]], top = topY(F), STEP = 3;
    for (let i = 0; i < 6000; i++) {
      x += dx * STEP; y += dy * STEP;
      if (after >= 0) after += STEP;
      if (x < R || x > W - R) { x = x < R ? 2 * R - x : 2 * (W - R) - x; dx = -dx; pts.push([x, y]); if (after < 0) after = 0; }
      if (y - R <= top) { y = top + R; pts.push([x, y]); return { pts, x, y, hit: true }; }
      if (hitsAny(F, x, y)) { pts.push([x, y]); return { pts, x, y, hit: true }; }
      if (after > extra) { pts.push([x, y]); return { pts, x, y, hit: false }; }
    }
    pts.push([x, y]);
    return { pts, x, y, hit: false };
  }
  /** The empty cell where a bubble at (x, y) sticks: next to a bubble or against the ceiling, nearest first. */
  function snap(F, x, y) {
    const r0 = Math.max(0, Math.round((y - topY(F) - R) / RH));
    for (let wide = 1; wide < 30; wide++) {
      let best = null, bd = Infinity;
      for (let r = Math.max(0, r0 - wide); r <= r0 + wide; r++) for (let c = 0; c < ncol(F, r); c++) {
        if (at(F, r, c) !== EMPTY) continue;
        if (r > 0 && !nbrs(F, r, c).some(([p, q]) => at(F, p, q) !== EMPTY)) continue;
        const d = (cx(F, r, c) - x) ** 2 + (cy(F, r) - y) ** 2;
        if (d < bd) { bd = d; best = [r, c]; }
      }
      if (best) return best;
    }
    return [0, Math.max(0, Math.min(COLS - 1, Math.round((x - R) / (2 * R))))];
  }
  /** Cells connected to (r, c) with colour col; rainbows count as every colour. */
  function flood(F, r, c, col) {
    const seen = new Set([r * 16 + c]), out = [[r, c]], st = [[r, c]];
    while (st.length) {
      const [a, b] = st.pop();
      for (const [p, q] of nbrs(F, a, b)) {
        const v = at(F, p, q), k = p * 16 + q;
        if (seen.has(k) || (v !== col && v !== RAIN)) continue;
        seen.add(k); out.push([p, q]); st.push([p, q]);
      }
    }
    return out;
  }
  /** Bubbles that no longer hang from the ceiling. */
  function floating(F) {
    const seen = new Set(), st = [];
    for (let c = 0; c < ncol(F, 0); c++) if (at(F, 0, c) !== EMPTY) { seen.add(c); st.push([0, c]); }
    while (st.length) {
      const [a, b] = st.pop();
      for (const [p, q] of nbrs(F, a, b)) { const k = p * 16 + q; if (!seen.has(k) && at(F, p, q) !== EMPTY) { seen.add(k); st.push([p, q]); } }
    }
    const out = [];
    each(F, (r, c, v) => { if (!seen.has(r * 16 + c)) out.push([r, c, v]); });
    return out;
  }
  /** Puts bubble k in (r, c) and pops what it matches. Returns { popped, dropped } as [r, c, kind] (from before). */
  function land(F, r, c, k) {
    ensureRows(F, r + 1);
    const pop = new Map();
    const add = (p, q) => { const v = at(F, p, q); if (v !== EMPTY) pop.set(p * 16 + q, [p, q, v]); };
    if (k === BOMB) {
      const x = cx(F, r, c), y = cy(F, r), reach = (2 * R * 1.8) ** 2;
      for (let p = Math.max(0, r - 3); p <= r + 3; p++) for (let q = 0; q < ncol(F, p); q++) if ((cx(F, p, q) - x) ** 2 + (cy(F, p) - y) ** 2 <= reach) add(p, q);
      pop.set(r * 16 + c, [r, c, BOMB]);
    } else {
      F.g[r][c] = k;
      const cols = k === RAIN ? [...new Set(nbrs(F, r, c).map(([p, q]) => at(F, p, q)).filter((v) => v >= 0 && v < STONE))] : [k];
      for (const col of cols) { const grp = flood(F, r, c, col); if (grp.length >= 3) grp.forEach(([p, q]) => add(p, q)); }
    }
    const popped = [...pop.values()];
    popped.forEach(([p, q]) => { if (p < F.g.length) F.g[p][q] = EMPTY; });
    const dropped = popped.length ? floating(F) : [];
    dropped.forEach(([p, q]) => (F.g[p][q] = EMPTY));
    trim(F);
    return { popped, dropped };
  }
  function counts(F) { const n = Array(10).fill(0); each(F, (r, c, v) => n[v]++); return n; }
  const colourLeft = (F) => counts(F).slice(0, STONE).reduce((a, b) => a + b, 0);
  function bottom(F) { let b = -Infinity; each(F, (r) => (b = Math.max(b, cy(F, r) + R))); return b; }
  /** Points for one shot: 10 a pop, more and more for every bubble that falls, times the chain of popping shots. */
  function shotPoints(pops, drops, chain) {
    const base = pops * 10 + drops * 20 * (1 + Math.min(3, Math.floor(drops / 5)));
    return Math.round(base * (1 + 0.5 * Math.min(Math.max(chain - 1, 0), 4)));
  }

  /* ---------- generating fields ---------- */
  function mulberry(a) {
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /* Shapes (which cells start filled) and colour layouts. Every shape keeps its top row full, so it all hangs. */
  const SHAPES = {
    full: () => true,
    pyramid: (r, x, rows) => r === 0 || Math.abs(x - W / 2) <= (W / 2) * (1 - r / (rows + 1)) + 6,
    vee: (r, x, rows) => r < 2 || Math.abs(x - W / 2) >= (W / 2) * (r / rows) * 0.85,
    pillars: (r, x) => r < 2 || Math.floor(x / (4 * R)) % 2 === 0,
    holes: (r, x) => r % 3 !== 2 || Math.floor(x / (2 * R)) % 3 !== 1,
    wave: (r, x, rows, ph) => r < Math.max(2, Math.round(rows * (0.62 + 0.38 * Math.sin(x / 46 + ph)))),
    diamond: (r, x, rows) => r === 0 || Math.abs(x - W / 2) / (W / 2) + Math.abs(r - rows / 2) / (rows / 2 + 0.6) <= 1.08,
  };
  const SHAPE_KEYS = Object.keys(SHAPES);
  const LAYOUTS = ['clumps', 'bands', 'columns', 'clumps', 'mixed'];
  /** Fills F with rows of bubbles: shape, layout, colours, chance of stones; rnd() gives 0..1. */
  function fill(F, o, rnd) {
    const pick = (n) => Math.floor(rnd() * n);
    const rot = pick(o.cols), ph = rnd() * 6;
    for (let r = 0; r < o.rows; r++) {
      const row = emptyRow();
      F.g.push(row);
      for (let c = 0; c < ncol(F, r); c++) {
        const x = cx(F, r, c);
        if (!SHAPES[o.shape](r, x, o.rows, ph)) continue;
        let v = pick(o.cols);
        if (o.layout === 'bands' && r > 0 && rnd() < 0.6) v = (r + rot) % o.cols;
        else if (o.layout === 'columns' && rnd() < 0.78) v = (Math.floor((x / W) * o.cols) + rot) % o.cols;
        else if (o.layout === 'clumps' && rnd() < 0.5) {
          const near = nbrs(F, r, c).map(([p, q]) => at(F, p, q)).filter((k) => k >= 0 && k < STONE);
          if (near.length) v = near[pick(near.length)];
        }
        if (o.stone && r > 0 && rnd() < o.stone) v = STONE;
        row[c] = v;
      }
    }
    floating(F).forEach(([p, q]) => (F.g[p][q] = EMPTY));
    trim(F);
  }
  /* 40 levels in four worlds: more colours and rows, the ceiling drops sooner, stones from world 3. */
  const LEVELS = 40;
  /* Endless level k = n - 40: the deep-sea mix of shapes and layouts, with colours rising towards 7, rows towards 11,
     stones towards 12% and the ceiling dropping after 4 misses instead of 5 (all within the Classic sandbox ranges). */
  function endlessSpec(n) {
    const G = App.levels, k = n - LEVELS, up = (a, b, half) => Math.round(G.grow(k, a, b, half));
    return {
      cols: up(6, 7, 20), rows: up(9.6, 11, 30), drop: up(5, 4, 30), special: 0.06,
      stone: Math.round(G.grow(k, 0.08, 0.12, 30) * 100) / 100,
      shape: SHAPE_KEYS[(n * 5 + 3) % SHAPE_KEYS.length], layout: LAYOUTS[(n * 3 + 3) % LAYOUTS.length],
    };
  }
  function levelSpec(n) {
    if (n > LEVELS) return endlessSpec(n);
    const w = Math.min(3, Math.floor((n - 1) / 10)), i = (n - 1) % 10;
    return {
      cols: [3 + (i >= 5), 4 + (i >= 5), 5, 5 + (i >= 4)][w],
      rows: [4 + Math.floor(i / 3), 5 + Math.floor(i / 3), 6 + Math.floor(i / 4), 7 + Math.floor(i / 3)][w],
      drop: [8, 7, 6, 5][w],
      special: n < 5 ? 0 : 0.06,
      stone: [0, 0, 0.06, 0.08][w],
      shape: n === 1 ? 'full' : SHAPE_KEYS[(n * 5 + w) % SHAPE_KEYS.length],
      layout: n <= 2 ? 'clumps' : LAYOUTS[(n * 3 + w) % LAYOUTS.length],
    };
  }
  function buildLevel(n) {
    const o = levelSpec(n), F = { g: [], par: 0, ceil: 0 };
    fill(F, o, mulberry(n * 7919 + 1013));
    return { F, o };
  }
  /* Three stars: 80% of what a careful greedy player scored (simulated, ten rounds per level); two stars: 62% of that.
     Re-run the simulation when the generator or the points change. */
  const STAR3 = [2400, 2300, 1850, 2300, 4350, 2500, 2450, 2450, 4600, 2100, 2000, 1950, 3000, 3950, 2000, 2600, 4550, 4400, 2250, 2350,
    2050, 4700, 1850, 1900, 2650, 3750, 3400, 1900, 3800, 2300, 2550, 2250, 4150, 3650, 2700, 2700, 3300, 3100, 2250, 3600];
  const levelStars = (n) => { const t = STAR3[n - 1] || 2000; return [0, Math.round((t * 0.62) / 50) * 50, t]; };
  const clearBonus = (shots, par) => 400 + 150 * Math.max(0, 2 * par - shots); // every shot saved is worth more than the pop it would give
  const parOf = (b) => Math.ceil(b / 2.4);
  /* An endless level has no simulated score, so its stars go by the shots against the field's par (as the clear bonus). */
  function endlessLevel(n) {
    const par = parOf(colourLeft(buildLevel(n).F)), a = Math.round(par * 1.2), b = Math.round(par * 1.6);
    return {
      options: { stage: n }, goal: T('Clear the field', 'Maak het veld leeg'),
      stars: (r) => { const s = r.data && r.data.shots; return s == null ? 1 : s <= a ? 3 : s <= b ? 2 : 1; },
      starsText: T('Stars: 3★ within ' + a + ' shots · 2★ within ' + b, 'Sterren: 3★ binnen ' + a + ' schoten · 2★ binnen ' + b),
    };
  }

  /* ---------- drawing bubbles ---------- */
  function symbol(g, k, s) {
    g.beginPath();
    if (k === 0) { g.moveTo(0, s * 0.95); g.bezierCurveTo(-s * 1.5, -s * 0.1, -s * 0.75, -s * 1.25, 0, -s * 0.38); g.bezierCurveTo(s * 0.75, -s * 1.25, s * 1.5, -s * 0.1, 0, s * 0.95); }
    else if (k === 1) for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? s * 0.46 : s * 1.1; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
    else if (k === 2) { g.moveTo(0, -s * 1.1); g.lineTo(s * 0.8, 0); g.lineTo(0, s * 1.1); g.lineTo(-s * 0.8, 0); }
    else if (k === 3) { g.moveTo(0, -s * 1.15); g.bezierCurveTo(s * 0.4, -s * 0.5, s * 0.82, -s * 0.05, s * 0.82, s * 0.32); g.arc(0, s * 0.32, s * 0.82, 0, Math.PI); g.bezierCurveTo(-s * 0.82, -s * 0.05, -s * 0.4, -s * 0.5, 0, -s * 1.15); }
    else if (k === 4) { g.moveTo(0, -s * 1.05); g.lineTo(s * 1.0, s * 0.75); g.lineTo(-s * 1.0, s * 0.75); }
    else if (k === 5) g.rect(-s * 0.75, -s * 0.75, s * 1.5, s * 1.5);
    else { const a = s * 0.34, b = s * 1.0; g.moveTo(-a, -b); g.lineTo(a, -b); g.lineTo(a, -a); g.lineTo(b, -a); g.lineTo(b, a); g.lineTo(a, a); g.lineTo(a, b); g.lineTo(-a, b); g.lineTo(-a, a); g.lineTo(-b, a); g.lineTo(-b, -a); g.lineTo(-a, -a); }
    g.closePath();
  }
  /** One bubble sprite (kind k) on its own canvas, drawn once per size. */
  function sprite(k, dpr) {
    const S = 2 * R + 12, cv = document.createElement('canvas');
    cv.width = cv.height = Math.ceil(S * dpr);
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, (S * dpr) / 2, (S * dpr) / 2);
    const r = R - 1.2;
    const ball = (col, dark) => {
      const gr = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
      gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.35, col); gr.addColorStop(1, dark || col);
      g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fillStyle = col; g.fill(); g.fillStyle = gr; g.fill();
    };
    if (k < STONE) {
      ball(COLORS[k], 'rgba(0,0,0,0)');
      g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fillStyle = 'rgba(35,31,42,.14)'; g.save(); g.clip(); g.beginPath(); g.arc(r * 0.25, r * 0.35, r * 1.05, 0, Math.PI * 2); g.arc(0, 0, r * 2, 0, Math.PI * 2, true); g.fill(); g.restore();
      symbol(g, k, r * 0.46); g.fillStyle = 'rgba(35,31,42,.5)'; g.fill();
      g.lineWidth = 1.4; g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke();
    } else if (k === STONE) {
      ball('#9A93A3', '#6C6676');
      g.strokeStyle = 'rgba(35,31,42,.55)'; g.lineWidth = 1.6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-r * 0.6, -r * 0.1); g.lineTo(-r * 0.15, r * 0.05); g.lineTo(r * 0.1, -r * 0.35); g.moveTo(-r * 0.15, r * 0.05); g.lineTo(-r * 0.05, r * 0.55); g.moveTo(r * 0.3, r * 0.2); g.lineTo(r * 0.65, r * 0.35); g.stroke();
      g.fillStyle = 'rgba(35,31,42,.3)'; [[r * 0.45, -r * 0.5], [-r * 0.45, r * 0.5], [r * 0.25, r * 0.6]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); });
    } else if (k === RAIN) {
      for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, (i * Math.PI) / 3 - Math.PI / 2, ((i + 1) * Math.PI) / 3 - Math.PI / 2); g.closePath(); g.fillStyle = COLORS[[0, 5, 1, 2, 3, 4][i]]; g.fill(); }
      const gr = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
      gr.addColorStop(0, 'rgba(255,255,255,.6)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)');
      g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fillStyle = gr; g.fill();
      symbol(g, 1, r * 0.5); g.fillStyle = '#FFFCF5'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = K; g.stroke();
    } else {
      ball('#3A3342', '#1E1A24');
      g.fillStyle = '#8A8194'; g.strokeStyle = K; g.lineWidth = 1.5; g.beginPath(); g.rect(-r * 0.22, -r - 3, r * 0.44, 5); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(r * 0.12, -r * 0.62); g.lineTo(-r * 0.32, r * 0.08); g.lineTo(-r * 0.02, r * 0.08); g.lineTo(-r * 0.16, r * 0.66); g.lineTo(r * 0.34, -r * 0.08); g.lineTo(r * 0.04, -r * 0.08); g.closePath();
      g.fillStyle = '#F2C641'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = K; g.stroke();
    }
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.lineWidth = 2; g.strokeStyle = K; g.stroke();
    g.beginPath(); g.arc(0, 0, r * 0.68, Math.PI * 1.12, Math.PI * 1.42); g.lineWidth = 2.6; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.8)'; g.stroke();
    return cv;
  }

  const css = `
  .bp-wrap { position: relative; width: 100%; max-width: min(430px, calc((100vh - 300px) * 360 / 600 + 18px), calc((100svh - 300px) * 360 / 600 + 18px)); min-width: min(100%, 250px); padding: 7px; border: 2px solid var(--ill-ink); border-radius: 18px; background: #2A3A62; box-shadow: 0 4px 0 var(--bp-sh); --bp-sh: var(--ill-shadow); touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; cursor: crosshair; box-sizing: border-box; }
  [data-theme="dark"] .bp-wrap { --bp-sh: rgba(0, 0, 0, .6); background: #18213A; }
  .bp-wrap canvas { display: block; width: 100%; height: auto; border: 2px solid var(--ill-ink); border-radius: 11px; box-sizing: border-box; }
  .bp-hint { font-size: 12.5px; color: var(--muted); text-align: center; max-width: 430px; line-height: 1.4; }
  .bp-keys { display: block; }
  @media (pointer: coarse) { .bp-keys { display: none; } }
  `;

  App.register({
    id: 'bubble-pop',
    name: T('Bubble Pop', 'Bellenknaller'),
    cat: 'puzzle',
    by: 'IAMichan',
    added: '2026-12-10',
    changes: [{ by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }],
    badge: T('New', 'Nieuw'),
    desc: T('Bounce bubbles off the walls, pop three of a colour and drop whole clusters.', 'Kaats bellen via de wanden, knal drie van een kleur en laat hele trossen vallen.'),
    tags: 'bubble shooter bellen schieten knallen kleuren matchen pop bubbles aim bounce kaatsen puzzel arcade puzzle bobble',
    icon: '<circle cx="6" cy="5" r="2.7"/><circle cx="12" cy="5" r="2.7"/><circle cx="18" cy="5" r="2.7"/><circle cx="9" cy="9.9" r="2.7"/><circle cx="15" cy="9.9" r="2.7"/><circle cx="12" cy="19.3" r="2.7"/><path d="M13.2 15.6l1-1.9" stroke-dasharray="1.2 1.6"/>',
    art: (function () {
      const O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
      const bub = (x, y, r, col) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}" ${O}/>` +
        `<path d="M${x - r * 0.62} ${y - r * 0.12}a${r * 0.66} ${r * 0.66} 0 0 1 ${r * 0.5} -${r * 0.5}" fill="none" stroke="rgba(255,255,255,.8)" stroke-width="1.6" stroke-linecap="round"/>`;
      return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#3A78C9" ${O}/>` +
        `<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>` +
        `<ellipse cx="24" cy="41.5" rx="13" ry="2.6" fill="rgba(35,31,42,.24)"/>` +
        bub(11, 11, 5.2, '#F2C641') + bub(37.5, 13, 4.6, '#4FB063') +
        `<circle cx="24" cy="26" r="13" fill="#E04B43" ${O}/>` +
        `<path d="M24 32.5c-5.2-3.6-6.8-6.2-6.8-8.6 0-2 1.5-3.5 3.4-3.5 1.4 0 2.6.8 3.4 2 .8-1.2 2-2 3.4-2 1.9 0 3.4 1.5 3.4 3.5 0 2.4-1.6 5-6.8 8.6z" fill="rgba(35,31,42,.45)"/>` +
        `<path d="M15.5 22.5a9.5 9.5 0 0 1 6-6" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="2.4" stroke-linecap="round"/>` +
        `<path d="M40 30l3-1.6M40.5 35l3.2.8M7.5 31.5l-3-1.2" fill="none" stroke="#FBF6EA" stroke-width="1.8" stroke-linecap="round"/>`;
    })(),
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + App.fmtNum(v) : null; },
    controls: [
      { keys: ['Left', 'Right'], pad: 'dpad', touch: T('Drag', 'Slepen'), do: T('Aim (hold to turn faster)', 'Richten (vasthouden draait sneller)') },
      { keys: ['Space', 'Enter', 'Up'], pad: 'A', touch: T('Let go', 'Loslaten'), do: T('Shoot', 'Schieten') },
      { keys: ['X', 'Down'], pad: 'X', touch: T('Tap the small bubble', 'Tik op de kleine bel'), do: T('Swap with the next bubble', 'Wisselen met de volgende bel') },
    ],
    help: T(`<p>Shoot bubbles into the field that hangs from the ceiling. Drag (or point) to aim and let go to shoot. Bubbles bounce off the side walls, and the dotted line shows the way.</p>
      <p>Make a group of <b>three or more</b> of the same colour to pop it. Bubbles that no longer hang from the ceiling fall off for bonus points. Pop with several shots in a row for a <b>chain</b> bonus.</p>
      <p>After a few shots without a pop the ceiling comes down a row. In Classic a new row slides in instead, and every so many shots one comes anyway. When a bubble crosses the line at the bottom, the game is over. The dots next to the launcher count down.</p>
      <h3>Special bubbles</h3><ul><li><b>Bomb</b> (lightning bolt): blows up everything around it.</li><li><b>Rainbow</b>: matches any colour.</li><li><b>Stone</b> (grey): can't be popped, only dropped or blown up.</li></ul>
      <p><b>Classic</b>: score as many points as you can; clear the field for a new wave. <b>Levels</b>: clear the field; fewer shots and big drops earn more stars. Tap the small bubble to swap it with the one in the launcher. Every colour has its own symbol.</p>`,
    `<p>Schiet bellen in het veld dat aan het plafond hangt. Sleep (of wijs) om te richten en laat los om te schieten. Bellen kaatsen tegen de zijwanden, en de stippellijn wijst de weg.</p>
      <p>Maak een groepje van <b>drie of meer</b> dezelfde kleur om het te laten knallen. Bellen die niet meer aan het plafond hangen vallen eraf, voor extra punten. Knal met een paar schoten achter elkaar voor een <b>kettingbonus</b>.</p>
      <p>Na een paar schoten zonder knal zakt het plafond een rij. Bij Klassiek schuift er dan een nieuwe rij bij, en na een aantal schoten komt er sowieso een. Komt een bel over de lijn onderaan, dan is het spel voorbij. De stippen naast de schieter tellen af.</p>
      <h3>Speciale bellen</h3><ul><li><b>Bom</b> (bliksemschicht): blaast alles eromheen weg.</li><li><b>Regenboog</b>: past bij elke kleur.</li><li><b>Steen</b> (grijs): knalt niet, maar valt wel mee of ontploft.</li></ul>
      <p><b>Klassiek</b>: scoor zoveel mogelijk punten; maak het veld leeg voor een nieuwe golf. <b>Levels</b>: maak het veld leeg; met minder schoten en grote trossen haal je meer sterren. Tik op de kleine bel om hem te wisselen met die in de schieter. Elke kleur heeft een eigen symbool.</p>`),
    tutorial: {
      seed: 7,
      steps: [
        { target: '.bp-wrap', waitFor: 'shot', text: T('Drag on the field to aim, then let go to shoot. The bubble bounces off the walls.', 'Sleep over het veld om te richten en laat los om te schieten. De bel kaatst tegen de wanden.') },
        { target: '.bp-wrap', text: T('Three or more of one colour pop. Bubbles that hang loose fall off for bonus points.', 'Drie of meer van één kleur knallen. Bellen die los hangen vallen eraf, voor extra punten.') },
        { target: '.bp-swap', waitFor: 'swap', text: T('Swap the bubble in the launcher with the next one: tap the small bubble or this button.', 'Wissel de bel in de schieter met de volgende: tik op de kleine bel of op deze knop.') },
        { target: '.bp-wrap', text: T('A few shots without a pop and a new row comes in. Keep the bubbles above the line!', 'Een paar schoten zonder knal en er komt een rij bij. Houd de bellen boven de lijn!') },
      ],
    },
    levels: {
      count: LEVELS,
      worlds: [[T('Shallows', 'Ondiep water'), 1, 'fields'], [T('Coral reef', 'Koraalrif'), 11, 'club'], [T('Stone caves', 'Stenen grotten'), 21, 'attic'], [T('Deep sea', 'Diepzee'), 31, 'arena']],
      get: (n) => ({ options: { stage: n }, goal: T('Clear the field', 'Maak het veld leeg'), stars: levelStars(n) }),
      endless: (k, n) => endlessLevel(n),
    },
    achievements: [
      { id: 'avalanche', name: T('Avalanche', 'Lawine'), desc: T('Drop 10 bubbles with one shot.', 'Laat 10 bellen vallen met één schot.'), icon: 'bolt', test: (e) => e.data && e.data.maxDrop >= 10 },
      { id: 'steady', name: T('Not an inch', 'Geen centimeter'), desc: T('Clear a level without the ceiling dropping.', 'Maak een level leeg zonder dat het plafond zakt.'), icon: 'medal', test: (e) => e.win && e.mode === 'level' && e.data && e.data.drops === 0 },
      { id: 'chain', name: T('Hot streak', 'Op dreef'), desc: T('Pop bubbles with 6 shots in a row.', 'Laat bellen knallen met 6 schoten op rij.'), icon: 'flame', test: (e) => e.data && e.data.maxChain >= 6 },
      { id: 'boom', name: T('Big bang', 'Oerknal'), desc: T('Clear 12 bubbles with one bomb.', 'Ruim 12 bellen op met één bom.'), icon: 'sparkle', test: (e) => e.data && e.data.maxBomb >= 12 },
      { id: 'sweep', name: T('Clean sweep', 'Schoon schip'), desc: T('Clear the whole field in Classic.', 'Maak het hele veld leeg in Klassiek.'), icon: 'star', test: (e) => e.data && e.data.waves >= 1 },
      { id: 'p10k', name: T('Bubble legend', 'Bellenlegende'), desc: T('Score 10,000 points in Classic.', 'Scoor 10.000 punten in Klassiek.'), icon: 'crown', test: (e) => e.data && e.data.mode === 'classic' && e.score >= 10000 },
    ],
    tune: TUNE,
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const lvN = isLevel ? Math.max(1, ctx.option('stage', 1) | 0) : 0;
      const reduced = App.reducedMotion();
      const deco = mulberry(ctx.rand(1e9)); // effects only, so particles never change the game's own random numbers
      const best = ctx.best('score') || 0;

      /* ---------- the round ---------- */
      let F, spec;
      if (isLevel) { const b = buildLevel(lvN); F = b.F; spec = b.o; }
      else {
        spec = { cols: ctx.tune('colors'), rows: ctx.tune('rows'), shape: 'full', layout: 'clumps', stone: 0 };
        F = { g: [], par: 0, ceil: 0 };
        fill(F, spec, () => ctx.rng.next());
      }
      const nCols = spec.cols;
      const startBubbles = colourLeft(F), par = parOf(startBubbles);
      let score = 0, shots = 0, misses = 0, sinceRow = 0, chain = 0, maxChain = 0, maxDrop = 0, maxBomb = 0, drops = 0, waves = 0, popsTotal = 0;
      let phase = 'aim', ang = Math.PI / 2, fly = null, cool = 0, ver = 0, aimCache = null, slide = 0, shake = 0, danger = false, swapT = 0, banner = null;
      const pops = [], parts = [], falls = [], texts = [];
      const dropLimit = () => (isLevel ? spec.drop : ctx.tune('drop'));
      const special = () => (isLevel ? spec.special : ctx.tune('special'));
      const pace = () => Math.max(5, 12 - Math.floor(shots / 30)); // Classic: a row also comes in every so many shots, sooner and sooner
      const nowCols = () => Math.min(7, nCols + waves); // and every wave brings one more colour

      function pickColour() {
        const n = counts(F), present = ctx.range(STONE).filter((k) => n[k] > 0);
        return present.length ? ctx.pick(present) : ctx.rand(nowCols());
      }
      function newBubble() {
        if (shots >= 2 && special() > 0 && ctx.rng.next() < special()) return ctx.rng.next() < 0.5 ? BOMB : RAIN;
        return pickColour();
      }
      let cur = pickColour(), nxt = pickColour();

      /* ---------- layout ---------- */
      const bar = ctx.bar([
        { key: 's', label: 'Score', value: 0, hl: true },
        { key: 'd', label: T('Drop in', 'Zakt over'), value: '' },
        isLevel ? { key: 'b', label: T('Bubbles', 'Bellen'), value: startBubbles } : { key: 'b', label: T('Best', 'Record'), value: best ? App.fmtNum(best) : '–' },
      ]);
      root.appendChild(bar);
      const { wrap, cv, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('bp-wrap');
      cv.setAttribute('role', 'img');
      const swapBtn = ctx.btn(T('Swap', 'Wissel'), () => swap(), 'ghost bp-swap');
      const newBtn = isLevel ? null : ctx.btn(T('New game', 'Nieuw spel'), () => { if (score && phase !== 'over') lose(true); else ctx.restart(); }, 'ghost', 'restart');
      root.append(h('div', { class: 'g-row' }, swapBtn, newBtn),
        h('div', { class: 'bp-hint' }, T('Drag to aim, let go to shoot · tap the small bubble to swap', 'Sleep om te richten, laat los om te schieten · tik op de kleine bel om te wisselen'),
          h('span', { class: 'bp-keys' }, T('← → aim · Space shoots · X swaps', '← → richten · spatie schiet · X wisselt'))));

      const dpr = Math.min(3, devicePixelRatio || 1);
      const SPR = ctx.range(10).map((k) => sprite(k, dpr));
      const SS = 2 * R + 12;
      const bubble = (k, x, y, s, a) => {
        if (a != null && a < 1) g.globalAlpha = Math.max(0, a);
        const d = SS * (s || 1);
        g.drawImage(SPR[k], x - d / 2, y - d / 2, d, d);
        g.globalAlpha = 1;
      };

      function dropInfo() {
        const a = dropLimit() - misses;
        if (isLevel) return { left: a, total: dropLimit() };
        const b = pace() - sinceRow;
        return a <= b ? { left: a, total: dropLimit() } : { left: b, total: pace() };
      }
      function updateBar() {
        bar.set('s', App.fmtNum(score));
        bar.set('d', Math.max(0, dropInfo().left));
        if (isLevel) bar.set('b', colourLeft(F));
        else if (best && score > best) bar.set('b', App.fmtNum(score));
        const left = colourLeft(F), stones = counts(F)[STONE], now = label(cur), then = label(nxt);
        cv.setAttribute('aria-label', T(`Bubble field: ${left} bubbles left. In the launcher: ${now}. Next: ${then}.`, `Bellenveld: nog ${left} bellen. In de schieter: ${now}. Volgende: ${then}.`) +
          (stones ? ` ${T(`${stones} stones.`, `${stones} stenen.`)}` : ''));
      }
      const label = (k) => (k == null ? '–' : k < STONE ? NAMES[k] : k === BOMB ? T('bomb', 'bom') : T('rainbow', 'regenboog'));

      /* ---------- input ---------- */
      const angFrom = (p) => Math.max(MIN_A, Math.min(Math.PI - MIN_A, Math.atan2(Math.max(4, LY - p.y), p.x - LX)));
      let drag = null; // { id, fromLauncher, moved }
      const nearNext = (p) => (p.x - NX) ** 2 + (p.y - NY) ** 2 < 28 * 28;
      const nearLauncher = (p) => (p.x - LX) ** 2 + (p.y - LY) ** 2 < 30 * 30;
      ctx.on(cv, 'pointerdown', (e) => {
        e.preventDefault();
        const p = pt(e);
        if (phase === 'over') return;
        if (nearNext(p)) { swap(); return; }
        drag = { id: e.pointerId, fromLauncher: nearLauncher(p), moved: false };
        try { cv.setPointerCapture(e.pointerId); } catch (_) { /* not every browser captures synthetic pointers */ }
        if (!drag.fromLauncher) { ang = angFrom(p); drag.moved = true; }
      });
      ctx.on(cv, 'pointermove', (e) => {
        const p = pt(e);
        if (drag && e.pointerId === drag.id) {
          if (drag.fromLauncher && nearLauncher(p)) return;
          drag.moved = true; ang = angFrom(p);
        } else if (!drag && e.pointerType === 'mouse' && p.y < LY - 20) ang = angFrom(p);
      });
      const up = (e, cancel) => {
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag, p = pt(e);
        drag = null;
        if (cancel) return;
        if (d.fromLauncher && !d.moved) { swap(); return; }
        if (p.y < LY - 24) fire();
      };
      ctx.on(cv, 'pointerup', (e) => up(e, false));
      ctx.on(cv, 'pointercancel', (e) => up(e, true));
      const keys = ctx.input ? ctx.input.buttons({ left: ['ArrowLeft', 'a'], right: ['ArrowRight', 'd'], fire: [' ', 'Enter', 'ArrowUp', 'w'], swap: ['x', 'ArrowDown', 's'] }) : null;
      let turnT = 0;

      function swap() {
        if (phase === 'over') return;
        [cur, nxt] = [nxt, cur];
        swapT = 1;
        ctx.tone(700, 0.05, 'triangle', 0.04);
        ctx.tutorialStep('swap');
        updateBar();
      }

      /* ---------- shooting ---------- */
      function fire() {
        if (phase !== 'aim' || cool > 0) return;
        const path = trace(F, ang, Infinity);
        const segs = [];
        let total = 0;
        for (let i = 1; i < path.pts.length; i++) {
          const [x0, y0] = path.pts[i - 1], [x1, y1] = path.pts[i], l = Math.hypot(x1 - x0, y1 - y0);
          segs.push([x0, y0, x1, y1, total, l]); total += l;
        }
        fly = { k: cur, segs, total, s: 0, x: LX, y: LY, end: path };
        cur = nxt; nxt = newBubble();
        phase = 'fly';
        shots++;
        ctx.tone(420, 0.06, 'sine', 0.05);
        ctx.tutorialStep('shot');
      }
      function flyStep(dt) {
        fly.s = Math.min(fly.total, fly.s + ctx.tune('speed') * dt);
        let si = fly.si || 0;
        while (si < fly.segs.length - 1 && fly.s > fly.segs[si][4] + fly.segs[si][5]) {
          si++;
          const [bx, by] = fly.segs[si];
          if (bx < R + 4 || bx > W - R - 4) { ctx.tone(300, 0.03, 'triangle', 0.03); spark(bx < W / 2 ? 3 : W - 3, by, '#FFFFFF', 5); }
        }
        fly.si = si;
        const sg = fly.segs[si], t = sg[5] ? Math.min(1, (fly.s - sg[4]) / sg[5]) : 1;
        fly.x = sg[0] + (sg[2] - sg[0]) * t; fly.y = sg[1] + (sg[3] - sg[1]) * t;
        if (fly.s >= fly.total) settle();
      }
      function spark(x, y, col, n) {
        for (let i = 0; i < (reduced ? Math.ceil(n / 3) : n); i++) {
          const a = deco() * Math.PI * 2, v = 60 + deco() * 160;
          parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.45 + deco() * 0.25, t: 0, col, r: 2 + deco() * 2 });
        }
      }
      function popup(text, x, y, big, col) { texts.push({ text, x: Math.max(50, Math.min(W - 50, x)), y, t: 0, big, col }); }

      function settle() {
        const { x, y } = fly;
        const [r, c] = snap(F, x, y);
        const k = fly.k, lx = cx(F, r, c), ly = cy(F, r);
        fly = null;
        const res = land(F, r, c, k);
        const pv = res.popped.filter((q) => q[2] !== BOMB);
        const nPop = res.popped.length, nDrop = res.dropped.length;
        if (nPop) { chain++; misses = 0; } else { chain = 0; misses++; }
        maxChain = Math.max(maxChain, chain);
        maxDrop = Math.max(maxDrop, nDrop);
        if (k === BOMB) maxBomb = Math.max(maxBomb, pv.length + nDrop);
        popsTotal += pv.length;
        const pts = nPop ? shotPoints(pv.length + (k === BOMB ? 1 : 0), nDrop, chain) : 0;
        score += pts;
        // pops ripple out from where the bubble landed, each a note higher
        res.popped.forEach(([p, q, v], i) => {
          const px = cx(F, p, q), py = cy(F, p), d = Math.hypot(px - lx, py - ly) / (2 * R);
          pops.push({ x: px, y: py, k: v, t: -d * 0.045, done: false });
          if (i < 9) ctx.timeout(() => ctx.tone(NOTES[Math.min(NOTES.length - 1, i + Math.min(chain - 1, 4))], 0.07, 'triangle', 0.05), d * 45);
        });
        res.dropped.forEach(([p, q, v]) => falls.push({ x: cx(F, p, q), y: cy(F, p), vx: (deco() - 0.5) * 160, vy: -60 - deco() * 160, k: v, rot: 0, delay: deco() * 0.08 }));
        if (k === BOMB) { shake = reduced ? 0 : 0.3; ctx.tone(120, 0.25, 'sawtooth', 0.05); ctx.vibrate(30); spark(lx, ly, '#F2C641', 22); }
        if (nDrop) { ctx.timeout(() => [330, 262, 196].forEach((f, i) => ctx.timeout(() => ctx.tone(f, 0.12, 'sine', 0.05), i * 70)), 120); ctx.vibrate(nDrop >= 6 ? [15, 30, 15] : 12); }
        if (!nPop) ctx.tone(220, 0.05, 'triangle', 0.04);
        if (pts) popup(`+${App.fmtNum(pts)}`, lx, ly - 10, pts >= 300);
        if (chain >= 2 && nPop) popup(T(`Chain ×${chain}`, `Ketting ×${chain}`), lx, ly + 18, false, '#F2C641');
        if (nDrop >= 4) popup(T(`${nDrop} dropped!`, `${nDrop} gevallen!`), W / 2, Math.min(DEAD - 40, ly + 50), true, '#7FE0FF');

        if (colourLeft(F) === 0) return cleared();
        // the ceiling comes down (levels) or a new row slides in (Classic)
        if (isLevel) { if (misses >= dropLimit()) { misses = 0; F.ceil++; drops++; lower(); } }
        else {
          sinceRow++;
          if (misses >= dropLimit() || sinceRow >= pace()) { misses = 0; sinceRow = 0; addRow(); }
        }
        reload();
        if (bottom(F) > DEAD) return lose(false);
        const wasDanger = danger;
        danger = bottom(F) > DEAD - RH * 1.5;
        if (danger && !wasDanger) ctx.tone(196, 0.16, 'square', 0.03);
      }
      function lower() { slide = -RH; shake = reduced ? 0 : 0.22; ctx.tone(110, 0.2, 'sawtooth', 0.05); ctx.vibrate(25); ver++; }
      function addRow() {
        F.par ^= 1;
        const row = emptyRow();
        F.g.unshift(row);
        for (let c = 0; c < ncol(F, 0); c++) {
          const near = nbrs(F, 0, c).map(([p, q]) => at(F, p, q)).filter((v) => v >= 0 && v < STONE);
          row[c] = near.length && ctx.rng.next() < 0.35 ? ctx.pick(near) : ctx.rand(nowCols());
        }
        drops++;
        lower();
      }
      function reload() {
        const n = counts(F);
        const fix = (k) => (k != null && k < STONE && !n[k] ? pickColour() : k);
        cur = fix(cur);
        nxt = fix(nxt);
        phase = 'aim'; cool = 0.08; ver++;
        updateBar();
      }

      /* ---------- the end ---------- */
      function data() { return { mode: isLevel ? 'level' : 'classic', maxDrop, maxChain, maxBomb, drops, waves, shots }; }
      function cleared() {
        // what is left (stones, rainbows) crumbles away
        each(F, (r, c, v) => pops.push({ x: cx(F, r, c), y: cy(F, r), k: v, t: -0.05 - r * 0.04, done: false }));
        F.g = [];
        if (!isLevel) {
          waves++;
          const bonus = 1000 * waves;
          score += bonus;
          const wave = waves + 1;
          banner = { text: T(`Wave ${wave}!`, `Golf ${wave}!`), sub: `+${App.fmtNum(bonus)}`, t: 0 };
          ctx.sfx.good();
          F.par = 0;
          fill(F, Object.assign({}, spec, { cols: nowCols(), rows: Math.min(9, spec.rows + waves) }), () => ctx.rng.next());
          slide = -RH * 3; misses = 0; sinceRow = 0;
          reload();
          return;
        }
        phase = 'over';
        const bonus = clearBonus(shots, par);
        score += bonus;
        banner = { text: T('Field cleared!', 'Veld leeg!'), sub: `+${App.fmtNum(bonus)}`, t: 0 };
        updateBar();
        ctx.timeout(() => ctx.finish({
          win: true, score, data: data(),
          title: T('Field cleared!', 'Veld leeg!'),
          text: T(`Level ${lvN} cleared in ${shots} shots.`, `Level ${lvN} leeggemaakt in ${shots} schoten.`),
          stats: [['Score', App.fmtNum(score)], [T('Shots', 'Schoten'), shots], [T('Biggest drop', 'Grootste val'), maxDrop], [T('Longest chain', 'Langste ketting'), maxChain]],
        }), 1300);
      }
      function lose(stopped) {
        if (phase === 'over') return;
        phase = 'over';
        fly = null;
        // everything falls, top rows last
        each(F, (r, c, v) => falls.push({ x: cx(F, r, c), y: cy(F, r) + slide, vx: (deco() - 0.5) * 120, vy: -40 - deco() * 80, k: v, rot: 0, delay: (F.g.length - r) * 0.05 + deco() * 0.05 }));
        F.g = [];
        if (!stopped) { ctx.sfx.bad(); ctx.vibrate([20, 40, 20]); }
        const newBest = !isLevel && ctx.setBest('score', score, 'max') && best, points = App.fmtNum(score);
        ctx.timeout(() => ctx.finish({
          win: isLevel ? false : score > 0 ? true : undefined, score, data: data(),
          title: stopped ? T('Stopped', 'Gestopt') : newBest ? T('New best', 'Nieuw record') : T('The bubbles reached the line', 'De bellen raakten de lijn'),
          text: isLevel ? T('Pop groups near the bottom and drop big clusters before the ceiling comes down.', 'Knal groepjes onderaan en laat grote trossen vallen voordat het plafond zakt.')
            : T(`You scored ${points} points in ${shots} shots.`, `Je scoorde ${points} punten in ${shots} schoten.`),
          stats: [['Score', App.fmtNum(score)], [T('Shots', 'Schoten'), shots], [T('Popped', 'Geknald'), popsTotal], [T('Biggest drop', 'Grootste val'), maxDrop]],
        }), stopped ? 300 : 1500);
      }

      /* ---------- the loop ---------- */
      ctx.loop((dt) => {
        if (keys && phase !== 'over') {
          const dir = (keys.held('left') ? 1 : 0) - (keys.held('right') ? 1 : 0);
          if (dir) { turnT += dt; ang = Math.max(MIN_A, Math.min(Math.PI - MIN_A, ang + dir * dt * (turnT > 0.35 ? 2.2 : 0.9))); } else turnT = 0;
          if (keys.pressed('fire')) fire();
          if (keys.pressed('swap')) swap();
        }
        cool = Math.max(0, cool - dt);
        if (fly) flyStep(dt);
        slide = Math.min(0, slide + RH * dt * 5);
        shake = Math.max(0, shake - dt);
        swapT = Math.max(0, swapT - dt * 4);
        for (const p of pops) p.t += dt;
        for (let i = pops.length - 1; i >= 0; i--) {
          const p = pops[i];
          if (p.t >= 0 && !p.done) { p.done = true; spark(p.x, p.y, p.k < STONE ? COLORS[p.k] : '#C9C2D2', 7); }
          if (p.t > 0.22) pops.splice(i, 1);
        }
        for (const f of falls) { if (f.delay > 0) { f.delay -= dt; continue; } f.vy += 1500 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vx * dt * 0.02; if (f.x < R || f.x > W - R) f.vx = -f.vx * 0.6; }
        for (let i = falls.length - 1; i >= 0; i--) if (falls[i].y > H + R * 2) falls.splice(i, 1);
        for (const p of parts) { p.t += dt; p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
        for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t > parts[i].life) parts.splice(i, 1);
        for (const s of texts) s.t += dt;
        for (let i = texts.length - 1; i >= 0; i--) if (texts[i].t > 1) texts.splice(i, 1);
        if (banner) { banner.t += dt; if (banner.t > 1.6 && phase !== 'over') banner = null; }
        draw();
      });

      /* ---------- drawing ---------- */
      const bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#1C2747'); bg.addColorStop(0.75, '#2B3F6E'); bg.addColorStop(1, '#22335A');
      const motes = Array.from({ length: 16 }, () => ({ x: deco() * W, y: deco() * H, r: 2 + deco() * 5, v: 6 + deco() * 14 }));
      let clock = 0;
      function draw() {
        clock += 1 / 60;
        g.save();
        if (shake > 0) g.translate(Math.sin(clock * 90) * shake * 10, Math.cos(clock * 70) * shake * 6);
        g.fillStyle = bg; g.fillRect(-12, -12, W + 24, H + 24);
        g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1.5;
        for (const m of motes) { if (!reduced) m.y -= m.v / 60; if (m.y < -10) { m.y = H + 10; m.x = deco() * W; } g.beginPath(); g.arc(m.x, m.y, m.r, 0, 7); g.stroke(); }
        const top = topY(F) + slide;
        // ceiling: a plank that grows as it comes down
        if (top > 0) {
          g.fillStyle = '#B9814A'; g.fillRect(0, 0, W, top);
          g.fillStyle = 'rgba(35,31,42,.18)';
          for (let y = top - RH; y > -RH; y -= RH) g.fillRect(0, y, W, 2);
          g.fillStyle = '#8E5F33'; g.fillRect(0, top - 4, W, 4);
          g.strokeStyle = K; g.lineWidth = 2; g.beginPath(); g.moveTo(0, top); g.lineTo(W, top); g.stroke();
        }
        // the line
        g.setLineDash([8, 7]); g.lineWidth = 2;
        g.strokeStyle = danger ? `rgba(255,110,100,${0.55 + 0.35 * Math.sin(clock * 8)})` : 'rgba(255,255,255,.28)';
        g.beginPath(); g.moveTo(4, DEAD); g.lineTo(W - 4, DEAD); g.stroke(); g.setLineDash([]);
        // the field
        for (let r = 0; r < F.g.length; r++) {
          const y = cy(F, r) + slide;
          for (let c = 0; c < ncol(F, r); c++) if (F.g[r][c] !== EMPTY) bubble(F.g[r][c], cx(F, r, c), y);
        }
        // aim line up to the first bounce and a bit after; a ring where the bubble would stick
        if (phase === 'aim' && cur != null) drawAim();
        // floor and launcher
        g.fillStyle = 'rgba(12,16,32,.45)'; g.fillRect(0, DEAD + 12, W, H - DEAD);
        g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, DEAD + 12, W, 2);
        drawLauncher();
        for (const p of pops) {
          if (p.t < 0) { bubble(p.k, p.x, p.y); continue; }
          const q = p.t / 0.22;
          bubble(p.k, p.x, p.y, 1 + q * 0.5, 1 - q);
          g.strokeStyle = `rgba(255,255,255,${0.8 * (1 - q)})`; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, R * (1 + q * 1.1), 0, 7); g.stroke();
        }
        for (const f of falls) { g.save(); g.translate(f.x, f.y); g.rotate(f.rot); bubble(f.k, 0, 0); g.restore(); }
        if (fly) bubble(fly.k, fly.x, fly.y);
        for (const p of parts) { g.globalAlpha = Math.max(0, 1 - p.t / p.life); g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }
        g.globalAlpha = 1;
        g.textAlign = 'center'; g.lineJoin = 'round';
        for (const s of texts) {
          const a = Math.min(1, (1 - s.t) * 2.5);
          g.globalAlpha = Math.max(0, a);
          g.font = `800 ${s.big ? 24 : 17}px system-ui, sans-serif`;
          const y = s.y - s.t * 38;
          g.lineWidth = 5; g.strokeStyle = K; g.strokeText(s.text, s.x, y);
          g.fillStyle = s.col || '#FBF6EA'; g.fillText(s.text, s.x, y);
        }
        g.globalAlpha = 1;
        if (banner) {
          const a = Math.min(1, banner.t * 4), y = H * 0.4 - (reduced ? 0 : (1 - a) * 20);
          g.globalAlpha = a;
          g.font = '800 34px system-ui, sans-serif'; g.lineWidth = 7; g.strokeStyle = K; g.strokeText(banner.text, W / 2, y);
          g.fillStyle = '#FBF6EA'; g.fillText(banner.text, W / 2, y);
          g.font = '800 20px system-ui, sans-serif'; g.lineWidth = 5; g.strokeText(banner.sub, W / 2, y + 30);
          g.fillStyle = '#F2C641'; g.fillText(banner.sub, W / 2, y + 30);
          g.globalAlpha = 1;
        }
        g.restore();
      }
      function drawAim() {
        const key = `${ang.toFixed(4)}:${ver}:${ctx.tune('aim')}`;
        if (!aimCache || aimCache.key !== key) aimCache = { key, path: trace(F, ang, ctx.tune('aim')) };
        const { path } = aimCache;
        // dots every 14 px along the polyline, fading towards the end
        let total = 0;
        const segs = [];
        for (let i = 1; i < path.pts.length; i++) { const [x0, y0] = path.pts[i - 1], [x1, y1] = path.pts[i], l = Math.hypot(x1 - x0, y1 - y0); segs.push([x0, y0, x1, y1, total, l]); total += l; }
        const off = reduced ? 0 : (clock * 40) % 14;
        g.fillStyle = '#FFFFFF';
        let si = 0;
        for (let s = 34 + off; s < total - 6; s += 14) {
          while (si < segs.length - 1 && s > segs[si][4] + segs[si][5]) si++;
          const sg = segs[si], t = sg[5] ? (s - sg[4]) / sg[5] : 0;
          g.globalAlpha = 0.85 * Math.max(0.15, 1 - s / (total + 60));
          g.beginPath(); g.arc(sg[0] + (sg[2] - sg[0]) * t, sg[1] + (sg[3] - sg[1]) * t, 3, 0, 7); g.fill();
        }
        g.globalAlpha = 1;
        if (path.hit) {
          const [r, c] = snap(F, path.x, path.y);
          g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.setLineDash([4, 4]);
          g.beginPath(); g.arc(cx(F, r, c), cy(F, r) + slide, R - 2, 0, 7); g.stroke(); g.setLineDash([]);
        }
      }
      function drawLauncher() {
        // barrel
        g.save(); g.translate(LX, LY); g.rotate(-ang);
        g.fillStyle = '#E9D6AE'; g.strokeStyle = K; g.lineWidth = 2;
        g.beginPath(); g.roundRect ? g.roundRect(0, -9, 46, 18, 6) : g.rect(0, -9, 46, 18); g.fill(); g.stroke();
        g.fillStyle = '#C9A877'; g.fillRect(34, -7, 4, 14);
        g.restore();
        // base
        g.fillStyle = 'rgba(35,31,42,.35)'; g.beginPath(); g.ellipse(LX, LY + 26, 34, 6, 0, 0, 7); g.fill();
        g.fillStyle = '#F6EBD3'; g.strokeStyle = K; g.lineWidth = 2; g.beginPath(); g.arc(LX, LY, 26, 0, 7); g.fill(); g.stroke();
        g.fillStyle = 'rgba(35,31,42,.12)'; g.beginPath(); g.arc(LX, LY, 21, 0, 7); g.fill();
        if (cur != null && phase !== 'over') bubble(cur, LX, LY, 1 - swapT * 0.25);
        // next bubble with a swap arrow
        if (nxt != null && phase !== 'over') {
          g.fillStyle = 'rgba(255,255,255,.1)'; g.beginPath(); g.arc(NX, NY, 22, 0, 7); g.fill();
          bubble(nxt, NX, NY, 0.72 + swapT * 0.2);
          g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; g.lineCap = 'round';
          g.beginPath(); g.arc((NX + LX) / 2 - 2, NY + 4, 34, Math.PI * 1.18, Math.PI * 1.62); g.stroke();
          g.beginPath(); g.moveTo(LX - 42, NY - 25); g.lineTo(LX - 36, NY - 26); g.lineTo(LX - 39, NY - 20); g.stroke();
        }
        // shots before the ceiling drops: dots, red when it is the last one
        const info = dropInfo(), n = Math.min(info.total, 16), per = n > 8 ? Math.ceil(n / 2) : n;
        for (let i = 0; i < n; i++) {
          const x = LX + 48 + (i % per) * 11, y = LY - 6 + Math.floor(i / per) * 12;
          const lit = i < info.left;
          g.fillStyle = lit ? (info.left <= 1 ? '#FF6B5E' : '#FBF6EA') : 'rgba(255,255,255,.16)';
          g.beginPath(); g.arc(x, y, 3.6, 0, 7); g.fill();
        }
      }

      updateBar();
      draw();
    },
  });
})(window.App);
