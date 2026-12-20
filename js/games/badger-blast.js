/* Badger Blast: a badger clears an overgrown garden of beetles and wasps with fuse bombs. Bombs blow open the crates
   (some hide a power-up, one hides the burrow to the next garden) and set off any bomb their flames reach.
   Every garden is generated from a seed taken from ctx.rng at the start, one seed per garden, so daily challenges,
   duels and levels get the same gardens for everyone, however the play went before. */
(function (App) {
  'use strict';
  const T = App.T;
  const css = `
  .bb-wrap { max-width: min(460px, calc((100vh - 300px) * 364 / 308 + 20px)); min-width: min(100%, 260px); padding: 9px; border: 2px solid var(--ill-ink); border-radius: 16px; background: var(--p-wood); box-shadow: 0 4px 0 var(--bb-sh); --bb-sh: var(--ill-shadow); user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .bb-wrap { --bb-sh: rgba(0, 0, 0, .6); }
  .bb-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 8px; }
  .bb-wrap .overlay { inset: 9px; border-radius: 8px; background: rgba(35, 31, 42, .28); backdrop-filter: none; }
  .bb-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; }
  .bb-wrap .overlay p { color: #5b5560; }
  .bb-ctl { display: flex; align-items: center; justify-content: center; gap: 22px; --bb-sh: var(--ill-shadow); }
  [data-theme="dark"] .bb-ctl { --bb-sh: rgba(0, 0, 0, .6); }
  .bb-pad { display: grid; grid-template-columns: repeat(3, 54px); grid-template-rows: repeat(2, 48px); gap: 7px; }
  .bb-ctl button { border: 2px solid var(--ill-ink); background: var(--p-cream); border-radius: 12px; color: var(--ill-ink); display: grid; place-items: center; cursor: pointer; touch-action: none; box-shadow: 0 4px 0 var(--bb-sh); transition: transform .06s, box-shadow .06s; -webkit-touch-callout: none; }
  .bb-ctl button:active, .bb-ctl button.on { transform: translateY(3px); box-shadow: 0 1px 0 var(--bb-sh); }
  .bb-ctl button svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
  .bb-pad .up { grid-column: 2; grid-row: 1; }
  .bb-pad .left { grid-column: 1; grid-row: 2; }
  .bb-pad .down { grid-column: 2; grid-row: 2; }
  .bb-pad .right { grid-column: 3; grid-row: 2; }
  .bb-ctl .bb-bomb { width: 84px; height: 84px; border-radius: 50%; background: #F2C641; font-weight: 800; font-size: 13px; }
  .bb-ctl .bb-bomb svg { width: 34px; height: 34px; stroke-width: 2.2; }
  .bb-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;
  const COLS = 13, ROWS = 11, C = 28, W = COLS * C, H = ROWS * C;
  const DIRS = { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] };
  const ORDER = ['up', 'left', 'down', 'right'];
  const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const START = { x: 1, y: 1 };
  const INK = '#231F2A';
  const EMPTY = 0, PILLAR = 1, CRATE = 2;
  const KINDS = {
    beetle: { speed: 1.9, pts: 100 },
    wasp: { speed: 2.7, pts: 200 },
  };
  const DIFF = { easy: { e: 0.85, extra: -1 }, normal: { e: 1, extra: 0 }, hard: { e: 1.12, extra: 1 } };
  const FLAME_T = 0.55;

  /* Sandbox values (docs/game-contract.md). Movement steps through whole cells, so no speed can pass a wall. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'speed', name: T('Badger speed', 'Snelheid das'), min: 2.5, max: 6.5, step: 0.25, def: 4, fmt: pct(4) },
    { key: 'espeed', name: T('Critter speed', 'Snelheid beestjes'), min: 0.5, max: 1.5, step: 0.05, def: 1, fmt: pct(1) },
    { key: 'fuse', name: T('Fuse time', 'Lonttijd'), desc: T('How long a bomb burns before it goes off.', 'Hoe lang een bom brandt voordat hij afgaat.'), min: 1.2, max: 4, step: 0.1, def: 2.4, fmt: (v) => v + ' s' },
    { key: 'lives', name: T('Lives', 'Levens'), min: 1, max: 9, step: 1, def: 3, restart: true },
    { key: 'crates', name: T('Crates', 'Kisten'), desc: T('How full of crates each garden is.', 'Hoe vol kisten elke tuin staat.'), min: 0.2, max: 0.8, step: 0.05, def: 0.55, restart: true, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'range', name: T('Starting blast', 'Ontploffing bij de start'), desc: T('How many squares a blast reaches before any power-up.', 'Hoeveel vakjes een ontploffing haalt zonder power-ups.'), min: 1, max: 5, step: 1, def: 2, restart: true },
  ];

  /* ---------- gardens ---------- */
  /** What lives in garden `stage`: how many beetles and wasps, and which power-ups hide in the crates. */
  function stagePlan(stage, diff) {
    const D = DIFF[diff] || DIFF.normal;
    const beetles = Math.max(1, Math.min(6, 2 + Math.floor(stage / 2) + D.extra));
    const wasps = Math.max(0, Math.min(5, Math.floor((stage - 1) / 2) + (diff === 'hard' ? 1 : 0)));
    const items = ['bomb', 'fire'];
    if (stage % 3 === 1) items.push('speed');
    if (stage % 2 === 0) items.push(stage % 4 === 0 ? 'bomb' : 'fire');
    if (diff === 'easy') items.push('life');
    return { beetles, wasps, items };
  }
  /** A garden: pillars on the even squares, crates on the rest (never near the start), critters far from the badger
      and the items under the crates, the burrow under one far away. */
  function makeGarden(seed, plan, density) {
    const r = App.makeRng(seed);
    const grid = new Uint8Array(COLS * ROWS);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1 || (x % 2 === 0 && y % 2 === 0)) grid[y * COLS + x] = PILLAR;
    }
    const dist = (x, y) => Math.abs(x - START.x) + Math.abs(y - START.y);
    const free = [];
    for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) if (!grid[y * COLS + x]) free.push([x, y]);
    // critters first, on free squares far from the start, each keeping a free neighbour so it can move
    const far = r.shuffle(free.filter(([x, y]) => dist(x, y) >= 7));
    const critters = [], taken = new Set();
    const kinds = [].concat(Array(plan.beetles).fill('beetle'), Array(plan.wasps).fill('wasp'));
    for (const kind of kinds) {
      const spot = far.find(([x, y]) => !taken.has(x + ',' + y) && ![...taken].some((k) => { const [a, b] = k.split(',').map(Number); return Math.abs(a - x) + Math.abs(b - y) < 2; }));
      if (!spot) break;
      taken.add(spot[0] + ',' + spot[1]);
      critters.push({ kind, x: spot[0], y: spot[1] });
    }
    const keepFree = new Set(taken);
    for (const k of taken) { const [x, y] = k.split(',').map(Number); for (const d of ORDER) keepFree.add(x + DIRS[d][0] + ',' + (y + DIRS[d][1])); }
    const crates = [];
    for (const [x, y] of free) {
      if (dist(x, y) <= 2 || keepFree.has(x + ',' + y)) continue;
      if (r.next() < density) { grid[y * COLS + x] = CRATE; crates.push([x, y]); }
    }
    // the burrow under a far crate, power-ups under others (a garden without crates still gets a burrow)
    const items = new Map();
    const pool = r.shuffle(crates.slice());
    const exitAt = pool.find(([x, y]) => dist(x, y) >= 8) || pool[0] || [COLS - 2, ROWS - 2];
    items.set(exitAt[0] + ',' + exitAt[1], 'exit');
    if (!pool.length) grid[exitAt[1] * COLS + exitAt[0]] = CRATE;
    let i = 0;
    for (const [x, y] of pool) {
      if (i >= plan.items.length) break;
      const k = x + ',' + y;
      if (items.has(k)) continue;
      items.set(k, plan.items[i++]);
    }
    return { grid, critters, items };
  }

  /* ---------- levels: three worlds of ten, then endless ---------- */
  function gardenLevel(n, k) {
    let o;
    if (k) o = { diff: 'hard', stage: Math.round(App.levels.grow(k, 10, 16, 20)) };
    else {
      const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
      o = { diff: ['easy', 'normal', 'hard'][w], stage: 1 + i + w * 2 };
    }
    const p = stagePlan(o.stage, o.diff);
    const what = p.wasps ? T(`${p.beetles} beetles, ${p.wasps} wasps`, `${p.beetles} kevers, ${p.wasps} wespen`) : T(`${p.beetles} beetles`, `${p.beetles} kevers`);
    return {
      options: o,
      goal: T('Clear the garden', 'Maak de tuin vrij') + ' · ' + what,
      stars: (r) => (r.data && r.data.lost === 0 ? 3 : r.data && r.data.lost === 1 ? 2 : 1),
      starsText: T('Stars: 3★ without losing a life · 2★ losing one', 'Sterren: 3★ zonder een leven te verliezen · 2★ met één verloren leven'),
    };
  }

  /* ---------- drawing ---------- */
  function drawField(grid) {
    const dpr = Math.min(3, devicePixelRatio || 1);
    const off = document.createElement('canvas');
    off.width = W * dpr; off.height = H * dpr;
    const g = off.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // a mown lawn in two greens
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      g.fillStyle = (x + y) % 2 ? '#7FBF6A' : '#88C773';
      g.fillRect(x * C, y * C, C, C);
    }
    g.fillStyle = 'rgba(40, 90, 40, .22)';
    for (let i = 0; i < 90; i++) { const x = (i * 97) % W, y = (i * 53) % H; g.fillRect(x, y, 1.4, 3); }
    // stone pillars and the wall around the garden
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (grid[y * COLS + x] !== PILLAR) continue;
      const px = x * C, py = y * C;
      g.fillStyle = 'rgba(35, 31, 42, .28)'; g.beginPath(); g.roundRect(px + 2, py + 5, C - 4, C - 4, 5); g.fill();
      g.fillStyle = '#9AA3AD'; g.strokeStyle = INK; g.lineWidth = 2;
      g.beginPath(); g.roundRect(px + 2, py + 2, C - 4, C - 5, 5); g.fill(); g.stroke();
      g.fillStyle = '#B9C1C9'; g.beginPath(); g.roundRect(px + 5, py + 5, C - 10, C - 14, 3); g.fill();
      g.strokeStyle = 'rgba(35, 31, 42, .35)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(px + C / 2, py + C - 9); g.lineTo(px + C / 2, py + C - 4); g.stroke();
    }
    return off;
  }
  function drawCrate(g, x, y, burn) {
    const px = x * C, py = y * C;
    g.save();
    if (burn) { g.globalAlpha = 1 - burn; g.translate(px + C / 2, py + C / 2); g.scale(1 - burn * 0.3, 1 - burn * 0.3); g.translate(-px - C / 2, -py - C / 2); }
    g.fillStyle = 'rgba(35, 31, 42, .25)'; g.fillRect(px + 3, py + 6, C - 6, C - 6);
    g.fillStyle = burn ? '#EE8E33' : '#D9A86C'; g.strokeStyle = INK; g.lineWidth = 2;
    g.beginPath(); g.roundRect(px + 3, py + 3, C - 6, C - 6, 3); g.fill(); g.stroke();
    g.strokeStyle = '#A8743F'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(px + 4, py + C / 2); g.lineTo(px + C - 4, py + C / 2); g.stroke();
    g.beginPath(); g.moveTo(px + 7, py + 7); g.lineTo(px + C - 7, py + C - 7); g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, .25)'; g.fillRect(px + 6, py + 5, C - 12, 2);
    g.restore();
  }
  function drawBomb(g, x, y, t, left, fuse, calm) {
    const k = 1 - left / fuse, pulse = calm ? 0 : Math.sin(t * (8 + k * 16)) * (0.6 + k * 1.2);
    const r = 9 + pulse;
    g.fillStyle = 'rgba(35, 31, 42, .25)'; g.beginPath(); g.ellipse(x, y + 10, 9, 2.6, 0, 0, 7); g.fill();
    g.strokeStyle = INK; g.lineWidth = 2;
    g.fillStyle = left < 0.6 && Math.floor(t * 10) % 2 ? '#D6453D' : '#22324F';
    g.beginPath(); g.arc(x, y + 1, r, 0, 7); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, .35)'; g.beginPath(); g.arc(x - r * 0.38, y - r * 0.3, r * 0.28, 0, 7); g.fill();
    g.fillStyle = '#9AA3AD'; g.fillRect(x + 3, y - r - 1, 5, 4); g.strokeRect(x + 3, y - r - 1, 5, 4);
    // the fuse shortens as it burns
    const len = 7 * (1 - k * 0.8);
    g.strokeStyle = '#A8743F'; g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(x + 5.5, y - r - 1); g.quadraticCurveTo(x + 7, y - r - 1 - len, x + 5.5 + len * 0.6, y - r - 2 - len); g.stroke();
    const sx = x + 5.5 + len * 0.6, sy = y - r - 2 - len, s = calm ? 3 : 2.5 + Math.random() * 1.5;
    g.fillStyle = '#F2C641'; g.beginPath(); g.arc(sx, sy, s, 0, 7); g.fill();
    g.fillStyle = '#FBF6EA'; g.beginPath(); g.arc(sx, sy, s * 0.4, 0, 7); g.fill();
  }
  function drawFlame(g, x, y, life, horiz, vert, calm) {
    const k = life / FLAME_T, px = x * C + C / 2, py = y * C + C / 2;
    const w = (C * 0.66) * (calm ? 1 : 0.7 + 0.3 * Math.sin(k * Math.PI));
    g.globalAlpha = Math.min(1, k * 2.5);
    for (const [col, f] of [['#D6453D', 1], ['#EE8E33', 0.72], ['#F2C641', 0.45], ['#FBF6EA', 0.2]]) {
      g.fillStyle = col;
      const ww = w * f;
      g.beginPath();
      if (horiz) g.roundRect(x * C, py - ww / 2, C, ww, ww / 2);
      if (vert) g.roundRect(px - ww / 2, y * C, ww, C, ww / 2);
      g.arc(px, py, ww / 2 + (f === 1 ? 1.5 : 0), 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  function drawItem(g, x, y, kind, open, t, calm) {
    const px = x * C + C / 2, py = y * C + C / 2;
    g.strokeStyle = INK; g.lineWidth = 2;
    if (kind === 'exit') {
      if (open) {
        const glow = calm ? 0.35 : 0.3 + 0.15 * Math.sin(t * 5);
        g.fillStyle = `rgba(242, 198, 65, ${glow})`; g.beginPath(); g.arc(px, py, 13, 0, 7); g.fill();
        g.fillStyle = '#8A6238'; g.beginPath(); g.ellipse(px, py + 1, 11, 9, 0, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#2B2117'; g.beginPath(); g.ellipse(px, py + 2, 7.5, 5.5, 0, 0, 7); g.fill();
      } else {
        g.fillStyle = '#A8743F'; g.beginPath(); g.roundRect(px - 10, py - 9, 20, 18, 3); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(35, 31, 42, .5)'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(px - 10, py - 3); g.lineTo(px + 10, py - 3); g.moveTo(px - 10, py + 3); g.lineTo(px + 10, py + 3); g.stroke();
        g.fillStyle = '#9AA3AD'; g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.roundRect(px - 3, py - 3, 6, 6, 1.5); g.fill(); g.stroke();
      }
      return;
    }
    const bob = calm ? 0 : Math.sin(t * 4 + x) * 1.2;
    g.fillStyle = { bomb: '#3A78C9', fire: '#D6453D', speed: '#4E9F5E', life: '#E0679A' }[kind];
    g.beginPath(); g.roundRect(px - 10, py - 10 + bob, 20, 20, 5); g.fill(); g.stroke();
    g.fillStyle = '#FBF6EA'; g.strokeStyle = '#FBF6EA'; g.lineWidth = 2; g.lineCap = 'round';
    const cy = py + bob;
    if (kind === 'bomb') { g.beginPath(); g.arc(px - 1, cy + 1.5, 5, 0, 7); g.fill(); g.beginPath(); g.moveTo(px + 2.5, cy - 2.5); g.lineTo(px + 5, cy - 5.5); g.stroke(); }
    else if (kind === 'fire') { g.beginPath(); g.moveTo(px, cy - 7); g.quadraticCurveTo(px + 7, cy, px + 4, cy + 5); g.quadraticCurveTo(px, cy + 8, px - 4, cy + 5); g.quadraticCurveTo(px - 7, cy, px, cy - 7); g.fill(); }
    else if (kind === 'speed') { g.beginPath(); g.moveTo(px - 4, cy - 6); g.lineTo(px - 4, cy + 4); g.lineTo(px + 6, cy + 4); g.lineTo(px + 6, cy + 1); g.lineTo(px, cy - 1); g.lineTo(px, cy - 6); g.closePath(); g.fill(); g.beginPath(); g.moveTo(px - 8, cy - 2); g.lineTo(px - 6, cy - 2); g.moveTo(px - 8, cy + 2); g.lineTo(px - 6, cy + 2); g.stroke(); }
    else if (kind === 'life') { g.beginPath(); g.moveTo(px, cy + 6); g.bezierCurveTo(px - 9, cy - 1, px - 4, cy - 8, px, cy - 3); g.bezierCurveTo(px + 4, cy - 8, px + 9, cy - 1, px, cy + 6); g.fill(); }
    g.lineCap = 'butt';
  }
  /** The badger: grey body, white face with the black stripes, a little red scarf. Looks where it walks. */
  function drawBadger(g, x, y, dir, t, moving, dead, blink) {
    if (blink && Math.floor(t * 12) % 2) return;
    const [dx, dy] = DIRS[dir] || [0, 1];
    g.save(); g.translate(x, y);
    if (dead) { g.rotate(dead * 6); g.scale(1 - dead * 0.7, 1 - dead * 0.7); }
    const bob = moving ? Math.abs(Math.sin(t * 16)) * -1.5 : 0;
    g.strokeStyle = INK; g.lineWidth = 1.8; g.lineJoin = 'round';
    g.fillStyle = 'rgba(35, 31, 42, .25)'; g.beginPath(); g.ellipse(0, 11, 10, 3, 0, 0, 7); g.fill();
    // feet
    g.fillStyle = INK;
    const step = moving ? Math.sin(t * 16) * 2 : 0;
    g.beginPath(); g.ellipse(-5, 10 + step * 0.5, 3, 2, 0, 0, 7); g.ellipse(5, 10 - step * 0.5, 3, 2, 0, 0, 7); g.fill();
    // body
    g.fillStyle = '#7D8590'; g.beginPath(); g.ellipse(0, 3 + bob, 9.5, 8.5, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#D6453D'; g.beginPath(); g.roundRect(-7, -3 + bob, 14, 4, 2); g.fill(); g.stroke();
    // head
    const hy = -6 + bob;
    g.fillStyle = '#FBF6EA'; g.beginPath(); g.ellipse(dx * 1.5, hy, 9, 8, 0, 0, 7); g.fill(); g.stroke();
    for (const s of [-1, 1]) { g.fillStyle = '#7D8590'; g.beginPath(); g.arc(s * 7 + dx, hy - 6, 2.8, 0, 7); g.fill(); g.stroke(); }
    // the two dark stripes over the eyes
    g.fillStyle = INK;
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 4 + dx * 1.5, hy - 1, 2.4, 6, s * 0.15, 0, 7); g.fill(); }
    if (dy < 0) { g.restore(); return; }
    g.fillStyle = '#fff';
    for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 4 + dx * 2.5, hy, 1.4, 0, 7); g.fill(); }
    g.fillStyle = INK; g.beginPath(); g.arc(dx * 4, hy + 4, 1.9, 0, 7); g.fill();
    g.fillStyle = 'rgba(224, 103, 154, .45)';
    for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 6 + dx, hy + 3, 1.6, 0, 7); g.fill(); }
    g.restore();
  }
  function drawCritter(g, x, y, kind, dir, t, dying, calm) {
    const [dx, dy] = DIRS[dir] || [0, 1];
    g.save(); g.translate(x, y);
    if (dying) { g.globalAlpha = 1 - dying; g.scale(1 + dying * 0.4, 1 - dying * 0.7); }
    g.strokeStyle = INK; g.lineWidth = 1.6; g.lineJoin = 'round';
    if (kind === 'beetle') {
      g.fillStyle = 'rgba(35, 31, 42, .25)'; g.beginPath(); g.ellipse(0, 10, 9, 2.6, 0, 0, 7); g.fill();
      const wig = calm ? 0 : Math.sin(t * 18) * 1.5;
      g.beginPath();
      for (const s of [-1, 1]) for (const ly of [-3, 1, 5]) { g.moveTo(s * 6, ly); g.lineTo(s * 11, ly + (ly === 1 ? wig * s : -wig * s)); }
      g.stroke();
      g.fillStyle = '#4E9F5E'; g.beginPath(); g.ellipse(0, 2, 8.5, 9, 0, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(0, -6); g.lineTo(0, 10.5); g.stroke();
      g.fillStyle = '#2E6B3E'; g.beginPath(); g.arc(-3.5, 5, 1.8, 0, 7); g.arc(3.5, 1, 1.8, 0, 7); g.fill();
      g.fillStyle = INK; g.beginPath(); g.ellipse(dx * 2, -7 + dy, 5.5, 4, 0, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(-2 + dx * 3, -8 + dy, 1.4, 0, 7); g.arc(2 + dx * 3, -8 + dy, 1.4, 0, 7); g.fill();
    } else {
      const hover = calm ? 0 : Math.sin(t * 7 + x) * 2;
      g.fillStyle = 'rgba(35, 31, 42, .2)'; g.beginPath(); g.ellipse(0, 11, 7, 2.2, 0, 0, 7); g.fill();
      g.translate(0, -2 + hover);
      const flap = calm ? 0.6 : 0.4 + Math.abs(Math.sin(t * 40)) * 0.6;
      g.fillStyle = 'rgba(220, 235, 250, .8)';
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 7, -6, 6, 3.5 * flap + 1, s * -0.5, 0, 7); g.fill(); g.stroke(); }
      g.fillStyle = '#F2C641'; g.beginPath(); g.ellipse(0, 1, 6.5, 8.5, 0, 0, 7); g.fill(); g.stroke();
      g.save(); g.clip();
      g.fillStyle = INK; g.fillRect(-7, 0, 14, 2.6); g.fillRect(-7, 5, 14, 2.6);
      g.restore();
      g.beginPath(); g.ellipse(0, 1, 6.5, 8.5, 0, 0, 7); g.stroke();
      g.fillStyle = INK; g.beginPath(); g.moveTo(-1.5, 9); g.lineTo(0, 12.5); g.lineTo(1.5, 9); g.fill();
      g.fillStyle = INK; g.beginPath(); g.arc(dx * 1.5, -7 + dy, 4.5, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(-1.8 + dx * 2, -8 + dy, 1.3, 0, 7); g.arc(1.8 + dx * 2, -8 + dy, 1.3, 0, 7); g.fill();
    }
    g.restore();
  }

  App.register({
    id: 'badger-blast', name: T('Badger Blast', 'Dassenknal'), cat: 'arcade',
    by: 'IAMichan', added: '2026-12-13',
    desc: T('Drop fuse bombs, blow open the crates and clear the garden of beetles and wasps.', 'Leg lontbommen, blaas de kisten open en maak de tuin vrij van kevers en wespen.'),
    tags: 'bombs maze crates blast arcade badger power-ups bomberman',
    daily: true,
    score: { unit: 'points', better: 'max' },
    icon: '<circle cx="10" cy="14" r="6"/><path d="M14.2 9.8l2.3-2.3M19 3.5v1.6M21.5 6.5h-1.6M20.6 4.4l-1.1 1.1"/>',
    bestLabel: (s) => { const v = s.get('best:score', null); return v ? v + T(' points', ' punten') : null; },
    controls: [
      { keys: ['Arrows', 'WASD'], pad: 'dpad', touch: T('Hold the arrows', 'Houd de pijlen vast'), do: T('Walk', 'Lopen') },
      { keys: ['Space', 'Enter', 'X'], pad: 'A', touch: T('Tap the bomb button or the garden', 'Tik op de bomknop of in de tuin'), do: T('Drop a bomb', 'Bom leggen') },
      { keys: 'P', pad: 'Y', touch: T('Tap to start or continue', 'Tik om te starten of verder te gaan'), do: T('Pause', 'Pauze') },
    ],
    help: T(`<p>Walk the badger through the garden and drop fuse bombs. A bomb goes off after a moment and sends flames in four directions: they blow open crates, defeat beetles and wasps, and set off other bombs. Stone pillars stop them.</p>
      <ul><li>Defeat every critter, then find the <b>burrow</b> under one of the crates and walk in to reach the next garden.</li>
      <li>Some crates hide a power-up: <b>blue</b> one more bomb at a time, <b>red</b> a longer blast, <b>green</b> faster feet, <b>pink</b> an extra life. Flames burn power-ups that lie in the open.</li>
      <li>Watch out for your own flames. A critter that touches you, or a flame, costs a life.</li>
      <li><b>Beetles</b> wander around. <b>Wasps</b> are faster and come after you.</li></ul>
      <p>A crate is 10 points, a beetle 100, a wasp 200, and a quick garden gives a time bonus. In the <b>levels</b> you clear one garden; you get three stars without losing a life.</p>`,
    `<p>Loop met de das door de tuin en leg lontbommen. Een bom gaat na een tel af en spuit vlammen in vier richtingen: die blazen kisten open, verslaan kevers en wespen en laten andere bommen ook afgaan. Stenen pilaren houden ze tegen.</p>
      <ul><li>Versla alle beestjes, zoek dan het <b>hol</b> onder een van de kisten en loop erin om naar de volgende tuin te gaan.</li>
      <li>Onder sommige kisten ligt een power-up: <b>blauw</b> een bom meer tegelijk, <b>rood</b> een langere ontploffing, <b>groen</b> snellere pootjes, <b>roze</b> een extra leven. Vlammen verbranden power-ups die open en bloot liggen.</li>
      <li>Pas op voor je eigen vlammen. Een beestje dat je raakt, of een vlam, kost een leven.</li>
      <li><b>Kevers</b> scharrelen rond. <b>Wespen</b> zijn sneller en komen op je af.</li></ul>
      <p>Een kist is 10 punten, een kever 100, een wesp 200, en een snelle tuin geeft tijdbonus. In de <b>levels</b> maak je één tuin vrij; zonder een leven te verliezen krijg je drie sterren.</p>`),
    css,
    tune: TUNE,
    levels: {
      count: 30,
      get: gardenLevel,
      endless: (k, n) => gardenLevel(n, k),
      worlds: [[T('Allotment', 'Volkstuin'), 1], [T('Orchard', 'Boomgaard'), 11], [T('Wild Meadow', 'Wilde wei'), 21]],
    },
    achievements: [
      { id: 'chain3', name: T('Chain Reaction', 'Kettingreactie'), desc: T('Set off three bombs in one chain.', 'Laat drie bommen in één ketting afgaan.'), icon: 'bolt', test: (e) => e.data && e.data.chain >= 3 },
      { id: 'double', name: T('Two in One', 'Twee in één klap'), desc: T('Defeat two critters with one blast.', 'Versla twee beestjes met één ontploffing.'), icon: 'starFill', test: (e) => e.data && e.data.multi >= 2 },
      { id: 'garden5', name: T('Head Gardener', 'Hoofdtuinier'), desc: T('Clear five gardens in one game.', 'Maak vijf tuinen vrij in één potje.'), icon: 'chart', test: (e) => e.data && e.data.cleared >= 5 },
      { id: 'clean', name: T('Not a Scratch', 'Geen schrammetje'), desc: T('Clear a garden without losing a life.', 'Maak een tuin vrij zonder een leven te verliezen.'), icon: 'crown', test: (e) => e.data && e.data.clean },
      { id: 'crates1000', name: T('Crate Cracker', 'Kistenkraker'), desc: T('Blow open 1,000 crates in total.', 'Blaas in totaal 1.000 kisten open.'), icon: 'trophy', test: () => App.records('badger-blast').get('stat:crates', 0) >= 1000 },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const diff = ctx.option('diff', 'normal');
      const D = DIFF[diff] || DIFF.normal;
      let stage = lvl ? ctx.option('stage', 1) : 1;
      const best = ctx.best('score') || 0;
      let lives = ctx.tune('lives');
      const bar = ctx.bar([
        { key: 's', label: 'Score', value: 0, hl: true },
        { key: 'l', label: T('Lives', 'Levens'), value: lives },
        lvl ? { key: 'c', label: T('Critters', 'Beestjes'), value: '–' } : { key: 'c', label: T('Garden', 'Tuin'), value: 1 },
      ]);
      root.appendChild(bar);
      if (!lvl) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('diff', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const { wrap, cv, g } = ctx.canvas(W, H);
      wrap.classList.add('bb-wrap');
      const calm = App.reducedMotion();
      const rnd = () => ctx.rng.next();
      // one seed for all gardens, drawn before anything else uses the rng
      const seed0 = Math.floor(rnd() * 4294967296);

      // state
      let grid, fieldImg, items, critters, bombs, flames, burning, floats;
      let score = 0, state = 'ready', stateT = 0, t = 0, playT = 0, stageT = 0, shake = 0;
      let cleared = 0, lost = 0, lostHere = 0, clean = false, crates = 0, critterKills = 0, bestChain = 0, bestMulti = 0;
      let maxBombs = 1, range = ctx.tune('range'), shoes = 0, invuln = 0, blastId = 0, exitOpen = false, announced = false;
      const blastKills = {};
      const pl = { x: START.x, y: START.y, tx: START.x, ty: START.y, p: 0, dir: null, face: 'down' };

      const at = (x, y) => (x < 0 || y < 0 || x >= COLS || y >= ROWS ? PILLAR : grid[y * COLS + x]);
      const key = (x, y) => x + ',' + y;
      const bombAt = (x, y) => bombs.find((b) => b.x === x && b.y === y);
      const walkable = (x, y) => at(x, y) === EMPTY && !bombAt(x, y);
      const pos = (e) => ({ x: (e.x + (e.tx - e.x) * e.p) * C + C / 2, y: (e.y + (e.ty - e.y) * e.p) * C + C / 2 });
      const cellOf = (e) => (e.p >= 0.5 && e.dir ? { x: e.tx, y: e.ty } : { x: e.x, y: e.y });
      const set = (e, d) => { e.dir = d; if (d) { e.tx = e.x + DIRS[d][0]; e.ty = e.y + DIRS[d][1]; } else { e.tx = e.x; e.ty = e.y; e.p = 0; } };
      const alive = () => critters.filter((c) => !c.dying);

      function newGarden() {
        const plan = stagePlan(stage, diff);
        const gd = makeGarden((seed0 + stage * 7919) >>> 0, plan, ctx.tune('crates'));
        grid = gd.grid; items = gd.items;
        fieldImg = drawField(grid);
        critters = gd.critters.map((c) => ({ kind: c.kind, x: c.x, y: c.y, tx: c.x, ty: c.y, p: 0, dir: null, dying: 0 }));
        bombs = []; flames = new Map(); burning = []; floats = [];
        exitOpen = false; announced = false; lostHere = 0; stageT = 0;
        resetBadger();
        showCount();
      }
      function resetBadger() {
        Object.assign(pl, { x: START.x, y: START.y, tx: START.x, ty: START.y, p: 0, dir: null, face: 'down' });
        invuln = 2;
      }
      const showCount = () => { if (lvl) bar.set('c', alive().length); };

      // overlay, pause
      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      const hideOverlay = () => ov.remove();
      const touch = matchMedia('(pointer: coarse)').matches;
      showOverlay(T('Tap to start', 'Tik om te starten'), touch ? T('Hold the arrows to walk, tap the bomb to drop one', 'Houd de pijlen vast om te lopen, tik op de bom om er een te leggen') : T('Arrow keys or WASD to walk, space drops a bomb', 'Pijltjes of WASD om te lopen, spatie legt een bom'));
      ctx.on(ov, 'pointerup', (e) => { e.stopPropagation(); go(); });
      function go() { if (state === 'ready' || state === 'paused') { state = 'play'; hideOverlay(); ctx.sfx.tap(); return true; } return false; }
      function pause() { if (state !== 'play') return; state = 'paused'; showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); }
      ctx.on(document, 'visibilitychange', () => { if (document.hidden) pause(); });
      ctx.on(window, 'blur', pause);

      // input: keyboard and controller through buttons(), touch through the pad
      const b = ctx.input.buttons({
        up: ['ArrowUp', 'w'], down: ['ArrowDown', 's'], left: ['ArrowLeft', 'a'], right: ['ArrowRight', 'd'],
        bomb: [' ', 'Enter', 'x'], pause: ['p'],
      });
      const touchHeld = {};
      let lastDir = null, wantBomb = false;
      const held = (d) => b.held(d) || touchHeld[d];
      const heldDir = () => (lastDir && held(lastDir) ? lastDir : ORDER.find(held) || null);
      ctx.on(cv, 'pointerdown', (e) => { e.preventDefault(); if (!go() && state === 'play') wantBomb = true; });
      if (touch) {
        const arrow = { up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6' };
        const names = { up: T('Up', 'Omhoog'), down: T('Down', 'Omlaag'), left: T('Left', 'Links'), right: T('Right', 'Rechts') };
        const pad = h('div', { class: 'bb-pad' }, Object.keys(arrow).map((d) => {
          const btn = h('button', { class: d, 'aria-label': names[d], html: `<svg viewBox="0 0 24 24"><path d="${arrow[d]}"/></svg>` });
          const release = () => { touchHeld[d] = false; btn.classList.remove('on'); };
          ctx.on(btn, 'pointerdown', (e) => { e.preventDefault(); go(); touchHeld[d] = true; lastDir = d; btn.classList.add('on'); });
          ctx.on(btn, 'pointerup', release); ctx.on(btn, 'pointerleave', release); ctx.on(btn, 'pointercancel', release);
          ctx.on(btn, 'contextmenu', (e) => e.preventDefault());
          return btn;
        }));
        const bombBtn = h('button', { class: 'bb-bomb', 'aria-label': T('Drop a bomb', 'Bom leggen'), html: '<svg viewBox="0 0 24 24"><circle cx="10" cy="14" r="6"/><path d="M14.2 9.8l2.3-2.3M19 3.5v1.6M21.5 6.5h-1.6M20.6 4.4l-1.1 1.1"/></svg>' });
        ctx.on(bombBtn, 'pointerdown', (e) => { e.preventDefault(); if (!go()) wantBomb = true; });
        ctx.on(bombBtn, 'contextmenu', (e) => e.preventDefault());
        root.appendChild(h('div', { class: 'bb-ctl' }, pad, bombBtn));
      } else root.appendChild(h('div', { class: 'bb-hint' }, T('Arrow keys or WASD · space drops a bomb · P pauses', 'Pijltjes of WASD · spatie legt een bom · P pauzeert')));

      const addScore = (n, x, y) => { score += n; bar.set('s', score); if (x != null) floats.push({ x, y, n, t: 0 }); };

      /* ---------- the badger ---------- */
      const speed = () => ctx.tune('speed') + shoes * 0.55;
      function badgerArrive() {
        const k = key(pl.x, pl.y), it = items.get(k);
        if (it && at(pl.x, pl.y) === EMPTY) {
          if (it === 'exit') { if (exitOpen) return clearGarden(); }
          else {
            items.delete(k);
            if (it === 'bomb') maxBombs = Math.min(8, maxBombs + 1);
            else if (it === 'fire') range = Math.min(9, range + 1);
            else if (it === 'speed') shoes = Math.min(4, shoes + 1);
            else if (it === 'life') { lives++; bar.set('l', lives); }
            addScore(50, pl.x * C + C / 2, pl.y * C + C / 2);
            ctx.tone(880, 0.1, 'triangle', 0.05); ctx.timeout(() => ctx.tone(1320, 0.12, 'triangle', 0.04), 70);
            ctx.toast({ bomb: T('One more bomb', 'Een bom extra'), fire: T('Longer blast', 'Langere ontploffing'), speed: T('Faster feet', 'Snellere pootjes'), life: T('Extra life', 'Extra leven') }[it]);
          }
        }
      }
      function moveBadger(dt) {
        const d = heldDir();
        if (!pl.dir) {
          if (!d) return;
          pl.face = d;
          if (!walkable(pl.x + DIRS[d][0], pl.y + DIRS[d][1])) return;
          set(pl, d);
        } else if (d === OPP[pl.dir] && (pl.p < 0.5 || walkable(pl.x, pl.y))) {
          [pl.x, pl.tx] = [pl.tx, pl.x]; [pl.y, pl.ty] = [pl.ty, pl.y]; pl.p = 1 - pl.p; pl.dir = d; pl.face = d;
        }
        pl.p += speed() * dt;
        while (pl.p >= 1 && pl.dir) {
          pl.p -= 1; pl.x = pl.tx; pl.y = pl.ty;
          badgerArrive();
          if (state !== 'play') return;
          const n = heldDir();
          if (n) pl.face = n;
          if (n && walkable(pl.x + DIRS[n][0], pl.y + DIRS[n][1])) set(pl, n);
          else set(pl, null);
        }
      }
      function dropBomb() {
        const c = cellOf(pl);
        if (bombs.length >= maxBombs || bombAt(c.x, c.y) || at(c.x, c.y) !== EMPTY) return;
        bombs.push({ x: c.x, y: c.y, left: ctx.tune('fuse'), fuse: ctx.tune('fuse'), range });
        ctx.tone(220, 0.06, 'square', 0.03);
      }

      /* ---------- blasts ---------- */
      function explode(bm, id, chain) {
        bombs = bombs.filter((o) => o !== bm);
        chain.n++;
        const flame = (x, y, hz, vt) => {
          const k = key(x, y), f = flames.get(k) || { x, y, life: FLAME_T, h: false, v: false, id };
          f.life = FLAME_T; f.id = id; f.h = f.h || hz; f.v = f.v || vt;
          flames.set(k, f);
          const it = items.get(k);
          if (it && it !== 'exit' && at(x, y) === EMPTY) items.delete(k);
        };
        flame(bm.x, bm.y, true, true);
        for (const d of ORDER) {
          const [dx, dy] = DIRS[d], horiz = dx !== 0;
          for (let i = 1; i <= bm.range; i++) {
            const x = bm.x + dx * i, y = bm.y + dy * i, c = at(x, y);
            if (c === PILLAR) break;
            if (c === CRATE) {
              grid[y * COLS + x] = EMPTY;
              burning.push({ x, y, t: 0 });
              crates++;
              addScore(10);
              checkExit();
              break;
            }
            flame(x, y, horiz, !horiz);
            const other = bombAt(x, y);
            if (other) { explode(other, id, chain); }
          }
        }
      }
      function boom(bm) {
        const id = ++blastId, chain = { n: 0 };
        explode(bm, id, chain);
        bestChain = Math.max(bestChain, chain.n);
        if (!calm) shake = 0.25;
        ctx.tone(90, 0.35, 'sawtooth', 0.06); ctx.tone(60, 0.4, 'square', 0.03);
        ctx.vibrate(15);
      }
      /** The burrow opens once every critter is gone; it is announced as soon as it lies in the open. */
      const exitCell = () => { for (const [k, v] of items) if (v === 'exit') { const [x, y] = k.split(',').map(Number); return { x, y }; } return null; };
      function checkExit() {
        if (alive().length) return;
        if (!exitOpen) { exitOpen = true; ctx.tone(660, 0.12, 'sine', 0.05); ctx.timeout(() => ctx.tone(990, 0.18, 'sine', 0.05), 110); }
        const e = exitCell();
        if (!announced && e && at(e.x, e.y) === EMPTY) { announced = true; ctx.toast(T('The burrow is open!', 'Het hol is open!')); }
      }

      /* ---------- critters ---------- */
      function bfsDir(e) {
        const goal = cellOf(pl), seen = new Set([key(e.x, e.y)]);
        let front = ORDER.filter((d) => walkable(e.x + DIRS[d][0], e.y + DIRS[d][1])).map((d) => ({ x: e.x + DIRS[d][0], y: e.y + DIRS[d][1], first: d }));
        for (let depth = 0; depth < 12 && front.length; depth++) {
          const next = [];
          for (const n of front) {
            if (n.x === goal.x && n.y === goal.y) return n.first;
            const k = key(n.x, n.y);
            if (seen.has(k)) continue;
            seen.add(k);
            for (const d of ORDER) { const x = n.x + DIRS[d][0], y = n.y + DIRS[d][1]; if (walkable(x, y) && !seen.has(key(x, y))) next.push({ x, y, first: n.first }); }
          }
          front = next;
        }
        return null;
      }
      function critterArrive(e) {
        const opts = ORDER.filter((d) => walkable(e.x + DIRS[d][0], e.y + DIRS[d][1]));
        if (!opts.length) return set(e, null);
        if (e.kind === 'wasp' && rnd() < 0.7) { const d = bfsDir(e); if (d) return set(e, d); }
        if (e.dir && opts.includes(e.dir) && rnd() < 0.78) return set(e, e.dir);
        const turn = opts.filter((d) => d !== OPP[e.dir]);
        const pool = turn.length ? turn : opts;
        set(e, pool[Math.floor(rnd() * pool.length)]);
      }
      function moveCritter(e, dt) {
        if (!e.dir) { critterArrive(e); if (!e.dir) return; }
        // a bomb dropped in its path: turn back while still on its own square
        if (bombAt(e.tx, e.ty) && e.p < 0.5) { [e.x, e.tx] = [e.tx, e.x]; [e.y, e.ty] = [e.ty, e.y]; e.p = 1 - e.p; e.dir = OPP[e.dir]; }
        e.p += KINDS[e.kind].speed * D.e * ctx.tune('espeed') * (1 + Math.min(0.2, (stage - 1) * 0.02)) * dt;
        while (e.p >= 1 && e.dir) { e.p -= 1; e.x = e.tx; e.y = e.ty; critterArrive(e); }
      }
      function defeat(e, f) {
        e.dying = 0.001;
        critterKills++;
        const n = (blastKills[f.id] = (blastKills[f.id] || 0) + 1);
        bestMulti = Math.max(bestMulti, n);
        const p = pos(e);
        addScore(KINDS[e.kind].pts * n, p.x, p.y);
        ctx.tone(520 + n * 120, 0.12, 'square', 0.04);
        showCount();
        checkExit();
      }

      /* ---------- the round ---------- */
      function hurt() {
        lives--; lost++; lostHere++;
        bar.set('l', lives);
        state = 'dead'; stateT = 0;
        ctx.sfx.bad(); ctx.vibrate([20, 40, 20]);
      }
      function clearGarden() {
        cleared++;
        if (!lostHere) clean = true;
        const bonus = 500 + Math.max(0, Math.round(150 - stageT)) * 5;
        addScore(bonus, pl.x * C + C / 2, pl.y * C + C / 2);
        state = 'clear'; stateT = 0;
        ctx.sfx.good();
      }
      function finish() {
        state = 'over';
        ctx.setStat('crates', ctx.stat('crates', 0) + crates);
        const data = { cleared, lost, chain: bestChain, multi: bestMulti, clean, critters: critterKills, time: Math.round(playT) };
        const stats = [['Score', score], [T('Gardens cleared', 'Tuinen vrij'), cleared], [T('Critters defeated', 'Beestjes verslagen'), critterKills], [T('Crates', 'Kisten'), crates]];
        if (lvl) {
          const won = cleared > 0;
          return ctx.finish({
            win: won, score, data, stats,
            title: won ? T('Garden cleared', 'Tuin vrij') : T('Out of lives', 'Geen levens meer'),
            text: won ? (lost ? T(`You lost ${lost} ${lost === 1 ? 'life' : 'lives'}.`, `Je verloor ${lost} ${lost === 1 ? 'leven' : 'levens'}.`) : T('Not a single scratch.', 'Geen schrammetje.')) : T(`${alive().length} critters were left.`, `Er waren nog ${alive().length} beestjes over.`),
          });
        }
        ctx.setBest('score', score, 'max');
        ctx.finish({
          win: cleared > 0, score, data, stats,
          title: score > best && best ? T('New best', 'Nieuw record') : T('Out of lives', 'Geen levens meer'),
          text: cleared ? T(`You cleared ${cleared} ${cleared === 1 ? 'garden' : 'gardens'}.`, `Je maakte ${cleared} ${cleared === 1 ? 'tuin' : 'tuinen'} vrij.`) : T('Defeat every critter and find the burrow to reach the next garden.', 'Versla alle beestjes en vind het hol om naar de volgende tuin te gaan.'),
        });
      }

      ctx.loop((rawDt) => {
        if (document.querySelector('.modal-bg')) pause(); // help or settings open (touch has no pause key)
        const dt = Math.min(rawDt, 0.05);
        t += dt;
        for (const d of ORDER) if (b.pressed(d)) { lastDir = d; if (state === 'ready' || state === 'paused') go(); }
        if (b.pressed('pause')) { if (state === 'play') pause(); else go(); }
        if (b.pressed('bomb')) { if (!go() && state === 'play') wantBomb = true; }
        if (state === 'play') {
          playT += dt; stageT += dt;
          if (invuln > 0) invuln -= dt;
          if (wantBomb) dropBomb();
          wantBomb = false;
          moveBadger(dt);
          // standing on the burrow when it opens
          const ex = exitOpen && !pl.dir && exitCell();
          if (ex && ex.x === pl.x && ex.y === pl.y && at(ex.x, ex.y) === EMPTY) clearGarden();
          if (state === 'play') {
            for (const bm of bombs.slice()) { bm.left -= dt; if (bm.left <= 0 && bombs.includes(bm)) boom(bm); }
            for (const e of critters) if (!e.dying) moveCritter(e, dt);
            for (const [k, f] of flames) { f.life -= dt; if (f.life <= 0) flames.delete(k); }
            // flames hurt whatever stands in them
            for (const e of critters) { if (e.dying) continue; const c = cellOf(e), f = flames.get(key(c.x, c.y)); if (f) defeat(e, f); }
            const pc = cellOf(pl);
            if (invuln <= 0 && flames.has(key(pc.x, pc.y))) hurt();
            else if (invuln <= 0) {
              const pp = pos(pl);
              for (const e of critters) { if (e.dying) continue; const ep = pos(e); if ((ep.x - pp.x) ** 2 + (ep.y - pp.y) ** 2 < (C * 0.62) ** 2) { hurt(); break; } }
            }
          }
        } else if (state === 'dead') {
          stateT += dt;
          for (const [k, f] of flames) { f.life -= dt; if (f.life <= 0) flames.delete(k); }
          if (stateT > 1.4) {
            if (lives <= 0) finish();
            else { bombs = []; flames.clear(); resetBadger(); state = 'play'; }
          }
        } else if (state === 'clear') {
          stateT += dt;
          if (stateT > 1.3) {
            if (lvl) finish();
            else { stage++; bar.set('c', stage); newGarden(); state = 'play'; ctx.toast(T(`Garden ${stage}`, `Tuin ${stage}`)); }
          }
        }
        for (const e of critters) if (e.dying) e.dying += dt * 2;
        critters = critters.filter((e) => e.dying < 1);
        for (const c of burning) c.t += dt * 2.5;
        burning = burning.filter((c) => c.t < 1);
        for (const fl of floats) fl.t += dt;
        while (floats.length && floats[0].t > 1) floats.shift();
        if (shake > 0) shake -= dt;
        draw();
      });

      function draw() {
        g.save();
        if (shake > 0) g.translate(Math.sin(t * 90) * shake * 8, Math.cos(t * 70) * shake * 6);
        g.drawImage(fieldImg, 0, 0, W, H);
        for (const [k, it] of items) { const [x, y] = k.split(',').map(Number); if (at(x, y) === EMPTY) drawItem(g, x, y, it, exitOpen, t, calm); }
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (grid[y * COLS + x] === CRATE) drawCrate(g, x, y, 0);
        for (const c of burning) drawCrate(g, c.x, c.y, c.t);
        for (const bm of bombs) drawBomb(g, bm.x * C + C / 2, bm.y * C + C / 2, t, bm.left, bm.fuse, calm);
        for (const e of critters) { const p = pos(e); drawCritter(g, p.x, p.y, e.kind, e.dir, t, e.dying, calm); }
        const pp = pos(pl);
        drawBadger(g, pp.x, pp.y, pl.face, t, state === 'play' && !!pl.dir, state === 'dead' ? Math.min(1, stateT / 1.2) : 0, state === 'play' && invuln > 0);
        for (const f of flames.values()) drawFlame(g, f.x, f.y, f.life, f.h, f.v, calm);
        g.font = '800 12px system-ui, sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.lineJoin = 'round';
        for (const fl of floats) {
          const y = fl.y - 6 - fl.t * 18;
          g.globalAlpha = 1 - fl.t; g.strokeStyle = INK; g.strokeText(fl.n, fl.x, y); g.fillStyle = '#FBF6EA'; g.fillText(fl.n, fl.x, y);
        }
        g.globalAlpha = 1;
        if (state === 'clear' && Math.floor(stateT * 6) % 2 === 0) { g.fillStyle = 'rgba(251, 246, 234, .25)'; g.fillRect(0, 0, W, H); }
        g.restore();
      }

      newGarden();
      draw();
      // for the tests
      wrap.bb = {
        get state() { return state; }, get score() { return score; }, get lives() { return lives; }, get exitOpen() { return exitOpen; },
        get stage() { return stage; }, pl, at, bombs: () => bombs, flames: () => flames, critters: () => critters, items: () => items,
        go, drop: () => { wantBomb = true; },
      };
    },
  });
  if (App.byId && App.byId['badger-blast']) App.byId['badger-blast']._bb = { makeGarden, stagePlan };
})(App);
