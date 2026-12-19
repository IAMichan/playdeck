/* Mini Golf: drag back from the ball and let go to putt. 18 hand-made holes with walls, bumpers, sand, water, slopes,
   windmills, sliding blocks, tunnels and one-way gates. A round is the front 9, the back 9 or all 18 with a scorecard
   between holes; 1 to 4 players take turns on one device; every hole is also a level (stars for strokes against par).
   The physics (App.miniGolf, also used by the tests) works in canvas units (360 × 560) in substeps of at most 2 units,
   so even the hardest putt cannot pass through a wall. Moving obstacles run on their own clock. */
(function (App) {
  'use strict';
  const T = App.T;
  const W = 360, H = 560, R = 6, CUP = 9, PULL = 130, TUN = 10;
  const FR = 120, DRAG = 0.55, SANDF = 7, MAXV = 950, CAP = 250, BOUNCE = 0.72, LIMIT = 4;
  const K = '#231F2A', TAU = Math.PI * 2;
  const COLORS = ['#D6453D', '#3A78C9', '#F2C641', '#7B5CC8'];

  /* ---------- the holes ----------
     poly: the outline of the green (walls), walls: thin walls [x1, y1, x2, y2], blocks: solid boxes [x, y, w, h],
     bumpers: [x, y, r], sand / water / dry (island and bridge on water): zones [x, y, w, h] or circles [x, y, r],
     slopes: { r: zone, f: [fx, fy] } or a hill (k > 0) / bowl (k < 0) { c: circle, k }, mills: [x, y, arm, rad/s, arms],
     sliders: [x, y, w, h, dx, dy, seconds, phase], tunnels: [inX, inY, outX, outY, exit angle°],
     gates: [x1, y1, x2, y2, px, py] (the ball may only pass in direction px, py). */
  const HOLES = [
    { n: T('Warm-up', 'Inspelen'), par: 2, tee: [180, 455], cup: [180, 125], poly: [120, 70, 240, 70, 240, 500, 120, 500] },
    { n: T('Dogleg', 'Hondenpoot'), par: 2, tee: [100, 460], cup: [262, 135], poly: [50, 505, 150, 505, 150, 205, 310, 205, 310, 65, 50, 65] },
    { n: T('Bumper Garden', 'Stuitertuin'), par: 3, tee: [180, 465], cup: [180, 100], poly: [90, 60, 270, 60, 270, 505, 90, 505],
      bumpers: [[180, 300, 14], [132, 228, 11], [228, 228, 11], [180, 168, 10], [128, 378, 10], [232, 378, 10]] },
    { n: T('Bunker', 'Bunker'), par: 2, tee: [180, 478], cup: [180, 112], poly: [180, 40, 310, 140, 310, 420, 180, 525, 50, 420, 50, 140],
      sand: [[180, 196, 46], [104, 330, 24]] },
    { n: T('Side Slope', 'Scheve helling'), par: 2, tee: [180, 465], cup: [125, 110], poly: [70, 50, 290, 50, 290, 505, 70, 505],
      slopes: [{ r: [70, 200, 220, 150], f: [170, 0] }] },
    { n: T('The Pond', 'De vijver'), par: 3, tee: [120, 478], cup: [235, 105], poly: [60, 40, 300, 40, 300, 520, 60, 520],
      water: [[60, 235, 95, 90], [205, 235, 95, 90]] },
    { n: T('Windmill', 'Molen'), par: 2, tee: [180, 465], cup: [180, 105], poly: [100, 50, 260, 50, 260, 505, 100, 505],
      mills: [[180, 285, 68, 1.7, 2]] },
    { n: T('Zig-Zag', 'Zigzag'), par: 3, tee: [95, 470], cup: [255, 115], poly: [50, 40, 310, 40, 310, 520, 50, 520],
      walls: [[50, 380, 230, 380], [130, 230, 310, 230]] },
    { n: T('The Hill', 'De heuvel'), par: 3, tee: [180, 475], cup: [180, 150], poly: [80, 40, 280, 40, 310, 70, 310, 490, 280, 520, 80, 520, 50, 490, 50, 70],
      slopes: [{ c: [180, 150, 75], k: 220 }], bumpers: [[110, 330, 12], [250, 330, 12]] },
    { n: T('Tunnel Vision', 'Tunnelvisie'), par: 2, tee: [95, 92], cup: [265, 100], poly: [40, 40, 150, 40, 150, 420, 210, 420, 210, 40, 320, 40, 320, 520, 40, 520],
      tunnels: [[95, 300, 265, 330, -90]] },
    { n: T('Sliding Doors', 'Schuifdeuren'), par: 2, tee: [180, 478], cup: [180, 100], poly: [90, 40, 270, 40, 270, 520, 90, 520],
      sliders: [[106, 330, 60, 22, 88, 0, 2.6, 0], [106, 215, 60, 22, 88, 0, 2.2, 0.5]] },
    { n: T('One-Way Loop', 'Rondje eenrichting'), par: 3, tee: [180, 470], cup: [180, 105], poly: [50, 40, 310, 40, 310, 520, 50, 520],
      blocks: [[130, 170, 100, 220]], gates: [[54, 280, 126, 280, 0, 1], [234, 280, 306, 280, 0, -1]], bumpers: [[90, 455, 10]] },
    { n: T('Treasure Island', 'Schateiland'), par: 3, tee: [180, 470], cup: [180, 140], poly: [40, 40, 320, 40, 320, 520, 40, 520],
      water: [[180, 150, 95]], dry: [[180, 150, 42], [160, 150, 40, 98]], walls: [[160, 186, 160, 246], [200, 186, 200, 246]] },
    { n: T('Twin Bowls', 'Twee kommen'), par: 2, tee: [180, 478], cup: [180, 110], poly: [60, 40, 300, 40, 300, 520, 60, 520],
      slopes: [{ c: [122, 300, 58], k: -210 }, { c: [238, 250, 58], k: -210 }, { c: [180, 110, 38], k: -120 }] },
    { n: T('Double Mill', 'Dubbele molen'), par: 3, tee: [180, 480], cup: [205, 95], poly: [100, 40, 260, 40, 260, 520, 100, 520],
      mills: [[180, 375, 70, 1.8, 2], [180, 200, 70, -2.3, 2]], sand: [[138, 108, 22]] },
    { n: T('Pinball', 'Flipperkast'), par: 3, tee: [180, 480], cup: [180, 92], poly: [40, 40, 320, 40, 320, 520, 40, 520],
      slopes: [{ r: [40, 40, 280, 480], f: [0, 90] }], water: [[40, 440, 62, 80], [258, 440, 62, 80]],
      bumpers: [[110, 215, 13], [180, 265, 13], [250, 215, 13], [145, 345, 11], [215, 345, 11], [180, 165, 10]] },
    { n: T('Maze Runner', 'Doolhof'), par: 4, tee: [70, 475], cup: [90, 110], poly: [30, 40, 330, 40, 330, 520, 30, 520],
      walls: [[30, 420, 240, 420], [120, 310, 330, 310], [30, 200, 240, 200]], tunnels: [[300, 365, 295, 120, 180]], bumpers: [[180, 255, 11]], sand: [[75, 255, 22]] },
    { n: T('Grand Finale', 'Grote finale'), par: 4, tee: [180, 480], cup: [180, 85], poly: [40, 40, 320, 40, 320, 520, 40, 520],
      water: [[40, 300, 108, 52], [212, 300, 108, 52]], mills: [[180, 240, 52, 1.6, 4]], sliders: [[100, 145, 50, 20, 110, 0, 2.4, 0]],
      bumpers: [[85, 200, 12], [275, 200, 12]], sand: [[100, 425, 26]] },
  ];

  /* ---------- physics ---------- */
  const inZone = (z, x, y) => (z.length === 3 ? (x - z[0]) ** 2 + (y - z[1]) ** 2 < z[2] * z[2] : x > z[0] && x < z[0] + z[2] && y > z[1] && y < z[1] + z[3]);
  function inPoly(p, x, y) {
    let c = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const xi = p[i], yi = p[i + 1], xj = p[j], yj = p[j + 1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function segDist(x, y, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    let t = L2 ? ((x - ax) * dx + (y - ay) * dy) / L2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(x - ax - dx * t, y - ay - dy * t);
  }
  function build(hd) {
    const segs = [], P = hd.poly;
    for (let i = 0; i < P.length; i += 2) { const j = (i + 2) % P.length; segs.push([P[i], P[i + 1], P[j], P[j + 1], 0]); }
    for (const w of hd.walls || []) segs.push([w[0], w[1], w[2], w[3], 4]);
    for (const [x, y, w, h] of hd.blocks || []) segs.push([x, y, x + w, y, 0], [x + w, y, x + w, y + h, 0], [x + w, y + h, x, y + h, 0], [x, y + h, x, y, 0]);
    const bump = hd.bumpers || [], mills = hd.mills || [], sliders = hd.sliders || [];
    return { hd, segs, bump, mills, sliders, sand: hd.sand || [], water: hd.water || [], dry: hd.dry || [], slopes: hd.slopes || [],
      tunnels: hd.tunnels || [], gates: hd.gates || [], blocks: hd.blocks || [], moving: mills.length + sliders.length > 0, flash: bump.map(() => 0) };
  }
  /** Is (x, y) a place where a ball may lie: on the green, not inside a block. */
  const onGreen = (wd, x, y) => inPoly(wd.hd.poly, x, y) && !wd.blocks.some((b) => x > b[0] && x < b[0] + b[2] && y > b[1] && y < b[1] + b[3]);
  const wet = (wd, x, y) => wd.water.some((z) => inZone(z, x, y)) && !wd.dry.some((z) => inZone(z, x, y));
  const millAngle = (m, tm) => m[3] * tm + 0.4;
  /** A slider at clock tm: [x, y, vx, vy] (velocity per unit of the obstacle clock). */
  function sliderAt(s, tm) {
    const th = TAU * (tm / s[6] + (s[7] || 0)), u = 0.5 - 0.5 * Math.cos(th), v = (0.5 * Math.sin(th) * TAU) / s[6];
    return [s[0] + s[4] * u, s[1] + s[5] * u, s[4] * v, s[5] * v];
  }
  /** Pushes the ball out of a point obstacle (px, py) of radius rad that moves with (wx, wy). Returns the impact speed, or -1. */
  function push(b, px, py, rad, e, wx, wy) {
    let nx = b.x - px, ny = b.y - py;
    const d2 = nx * nx + ny * ny, min = R + rad;
    if (d2 >= min * min) return -1;
    const d = Math.sqrt(d2);
    if (d < 1e-6) { nx = 0; ny = -1; } else { nx /= d; ny /= d; }
    b.x = px + nx * min; b.y = py + ny * min;
    const rvx = b.vx - wx, rvy = b.vy - wy, vn = rvx * nx + rvy * ny;
    if (vn >= 0) return 0;
    b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
    // a little grip along the wall
    const tx = -ny, ty = nx, vt = (b.vx - wx) * tx + (b.vy - wy) * ty;
    b.vx -= vt * 0.04 * tx; b.vy -= vt * 0.04 * ty;
    return -vn;
  }
  function segHit(b, ax, ay, bx, by, rad, e, wv) {
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    let t = L2 ? ((b.x - ax) * dx + (b.y - ay) * dy) / L2 : 0;
    t = Math.max(0, Math.min(1, t));
    const px = ax + dx * t, py = ay + dy * t;
    const w = wv ? wv(px, py) : null;
    return push(b, px, py, rad, e, w ? w[0] : 0, w ? w[1] : 0);
  }
  function boxHit(b, x, y, w, h, e, vx, vy) {
    let px = Math.max(x, Math.min(x + w, b.x)), py = Math.max(y, Math.min(y + h, b.y));
    if (px === b.x && py === b.y) {
      // the centre is inside the box (it moved into a ball at rest): out over the nearest side
      const l = b.x - x, r = x + w - b.x, t = b.y - y, d = y + h - b.y, m = Math.min(l, r, t, d);
      if (m === l) { px = x; b.x = x - 0.01; } else if (m === r) { px = x + w; b.x = px + 0.01; } else if (m === t) { py = y; b.y = y - 0.01; } else { py = y + h; b.y = py + 0.01; }
    }
    return push(b, px, py, 0, e, vx, vy);
  }
  /** Collisions with what moves (windmills and sliders) at clock tm. os: obstacle speed. */
  function hitMoving(wd, b, tm, os, e, ev) {
    for (const m of wd.mills) {
      const a0 = millAngle(m, tm), om = m[3] * os;
      const wv = (px, py) => [-om * (py - m[1]), om * (px - m[0])];
      for (let k = 0; k < m[4]; k++) {
        const a = a0 + (k * TAU) / m[4];
        const imp = segHit(b, m[0], m[1], m[0] + Math.cos(a) * m[2], m[1] + Math.sin(a) * m[2], 4, e, wv);
        if (imp > 0) { ev.hit = Math.max(ev.hit, imp); if (imp > 30) ev.bounces++; ev.mill = true; }
      }
      const imp = push(b, m[0], m[1], 9, e, 0, 0);
      if (imp > 0) { ev.hit = Math.max(ev.hit, imp); if (imp > 30) ev.bounces++; }
    }
    for (const s of wd.sliders) {
      const p = sliderAt(s, tm);
      const imp = boxHit(b, p[0], p[1], s[2], s[3], e, p[2] * os, p[3] * os);
      if (imp > 0) { ev.hit = Math.max(ev.hit, imp); if (imp > 30) ev.bounces++; }
    }
  }
  const newEv = () => ({ hit: 0, bounces: 0, bumper: -1, mill: false, cup: false, lip: false, water: false, tunnel: -1, sand: false, out: false });
  /** Rolls the ball for dt seconds. tm0: obstacle clock at the start, os: obstacle speed, k: { fric, bounce, cap, slope }. */
  function step(wd, b, dt, tm0, os, k) {
    const ev = newEv();
    const sp0 = Math.hypot(b.vx, b.vy);
    // substeps of at most 2 units: nothing can pass through a wall, and moving obstacles get small steps too
    const n = Math.max(1, Math.min(120, Math.ceil((Math.max(sp0, wd.moving ? 300 : 0) * dt) / 2)));
    const hs = dt / n, cup = wd.hd.cup, e = k.bounce;
    for (let s = 0; s < n; s++) {
      const tm = tm0 + (dt * os * (s + 1)) / n;
      // slopes, then friction (much more in sand)
      let ax = 0, ay = 0;
      for (const sl of wd.slopes) {
        if (sl.r) { if (inZone(sl.r, b.x, b.y)) { ax += sl.f[0]; ay += sl.f[1]; } } else {
          const dx = b.x - sl.c[0], dy = b.y - sl.c[1], d = Math.hypot(dx, dy);
          if (d < sl.c[2] && d > 0.01) { const f = (sl.k * d) / sl.c[2] / d; ax += dx * f; ay += dy * f; }
        }
      }
      b.vx += ax * k.slope * hs; b.vy += ay * k.slope * hs;
      const sand = wd.sand.some((z) => inZone(z, b.x, b.y));
      if (sand) ev.sand = true;
      let sp = Math.hypot(b.vx, b.vy);
      // the lip of the cup pulls a slow ball in
      const cx = cup[0] - b.x, cy = cup[1] - b.y, cd = Math.hypot(cx, cy);
      if (cd < CUP + 4 && cd > 0.01 && sp < k.cap) { b.vx += (cx / cd) * 500 * hs; b.vy += (cy / cd) * 500 * hs; sp = Math.hypot(b.vx, b.vy); }
      const dec = k.fric * (sand ? FR * SANDF + DRAG * 3 * sp : FR + DRAG * sp) * hs;
      if (sp <= dec) { b.vx = 0; b.vy = 0; sp = 0; } else { const f = (sp - dec) / sp; b.vx *= f; b.vy *= f; sp -= dec; }
      b.x += b.vx * hs; b.y += b.vy * hs;
      // walls, bumpers, gates, then what moves
      for (const g of wd.segs) {
        const imp = segHit(b, g[0], g[1], g[2], g[3], g[4], e, null);
        if (imp > 0) { ev.hit = Math.max(ev.hit, imp); if (imp > 30) ev.bounces++; }
      }
      for (let i = 0; i < wd.bump.length; i++) {
        const c = wd.bump[i];
        const imp = push(b, c[0], c[1], c[2], Math.min(1, e + 0.2), 0, 0);
        if (imp > 0) { ev.hit = Math.max(ev.hit, imp); ev.bumper = i; if (imp > 30) ev.bounces++; }
      }
      for (let i = 0; i < wd.gates.length; i++) {
        const g = wd.gates[i], pl = Math.hypot(g[4], g[5]), nx = g[4] / pl, ny = g[5] / pl;
        const side = (b.x - g[0]) * nx + (b.y - g[1]) * ny;
        if (side >= R + 3) b.gs[i] = 1; else if (side <= -R - 3) b.gs[i] = -1;
        if (b.gs[i] === 1) {
          const imp = segHit(b, g[0], g[1], g[2], g[3], 3, e, null);
          if (imp > 0) { ev.hit = Math.max(ev.hit, imp); if (imp > 30) ev.bounces++; ev.gate = i; }
        }
      }
      if (wd.moving) hitMoving(wd, b, tm, os, e, ev);
      // water, tunnels, the cup
      if (wet(wd, b.x, b.y)) { ev.water = true; return ev; }
      for (let i = 0; i < wd.tunnels.length; i++) {
        const t = wd.tunnels[i];
        if (b.tc === i) { if (Math.hypot(b.x - t[2], b.y - t[3]) > TUN + R + 6) b.tc = -1; continue; }
        if (Math.hypot(b.x - t[0], b.y - t[1]) < TUN) {
          const v = Math.max(140, Math.hypot(b.vx, b.vy) * 0.92), a = (t[4] * Math.PI) / 180;
          b.x = t[2]; b.y = t[3]; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.tc = i;
          ev.tunnel = i;
        }
      }
      const qx = b.x - cup[0], qy = b.y - cup[1], qd = Math.hypot(qx, qy);
      sp = Math.hypot(b.vx, b.vy);
      if (qd < CUP) {
        if (sp <= k.cap) { ev.cup = true; return ev; }
        if (!b.lip) {
          // too fast: it rattles over the rim and curls away, slower
          b.lip = true; ev.lip = true;
          const off = (b.vx * qy - b.vy * qx) / (sp * CUP), a = Math.max(-0.8, Math.min(0.8, off * 0.8)), c = Math.cos(a), si = Math.sin(a);
          const f = 0.78;
          const vx = (b.vx * c - b.vy * si) * f, vy = (b.vx * si + b.vy * c) * f;
          b.vx = vx; b.vy = vy;
        }
      } else if (qd > CUP + R) b.lip = false;
      if (sp === 0 && !wd.moving) break;
    }
    if (!onGreen(wd, b.x, b.y)) ev.out = true;
    return ev;
  }
  /** A ball at rest: does something that moves hit it? Then it rolls again. */
  function nudge(wd, b, tm, os, k) {
    if (!wd.moving) return false;
    const ev = newEv();
    hitMoving(wd, b, tm, os, k.bounce, ev);
    return Math.hypot(b.vx, b.vy) > 1;
  }
  const newBall = (wd, x, y) => {
    const b = { x, y, vx: 0, vy: 0, lip: false, tc: -1, gs: [] };
    wd.gates.forEach((g, i) => { const pl = Math.hypot(g[4], g[5]); b.gs[i] = (x - g[0]) * g[4] / pl + (y - g[1]) * g[5] / pl >= 0 ? 1 : -1; });
    return b;
  };
  App.miniGolf = { HOLES, build, step, nudge, newBall, onGreen, R, CUP, W, H, MAXV, CAP, BOUNCE, FR };

  /* ---------- drawing helpers (fixed toy palette, the same in light and dark) ---------- */
  const PAL = { bg: '#5E9C4B', bg2: '#66A653', green: '#8ACF5E', green2: '#82C657', wood: '#D9A86C', woodD: '#A8743F', woodL: '#EBC48E',
    sand: '#EFDCA4', sandD: '#D8BD7C', water: '#3E9BD6', waterL: '#9AD3F5', paper: '#FBF6EA', red: '#D6453D', yellow: '#F2C641', blue: '#3A78C9', stone: '#8A8190' };
  const TUNSYM = ['●', '▲', '■'];
  function zonePath(c, z) { c.beginPath(); if (z.length === 3) c.arc(z[0], z[1], z[2], 0, TAU); else c.rect(z[0], z[1], z[2], z[3]); }
  function polyPath(c, p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); }
  function lcg(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

  /** The parts that never move: grass around, decoration, the outer wall and the green. */
  function paintStatic(c, wd, idx) {
    const hd = wd.hd, P = hd.poly;
    c.fillStyle = PAL.bg; c.fillRect(0, 0, W, H);
    c.fillStyle = PAL.bg2;
    for (let i = -H; i < W; i += 36) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 18, 0); c.lineTo(i + 18 + H, H); c.lineTo(i + H, H); c.fill(); }
    // decoration outside the green, the same for every visit of this hole
    const rnd = lcg(idx * 7919 + 17);
    const clear = (x, y, m) => !inPoly(P, x, y) && P.every((_, i) => i % 2 || segDist(x, y, P[i], P[i + 1], P[(i + 2) % P.length], P[(i + 3) % P.length]) > m);
    for (let n = 0, tries = 0; n < 16 && tries < 400; tries++) {
      const x = 8 + rnd() * (W - 16), y = 8 + rnd() * (H - 16), kind = rnd();
      if (!clear(x, y, kind < 0.25 ? 26 : 14)) continue;
      n++;
      if (kind < 0.25) { // a round bush
        c.fillStyle = 'rgba(35,31,42,.22)'; c.beginPath(); c.ellipse(x + 3, y + 12, 15, 5, 0, 0, TAU); c.fill();
        c.fillStyle = '#3F7D3A'; c.strokeStyle = K; c.lineWidth = 2;
        c.beginPath(); c.arc(x - 6, y + 2, 9, 0, TAU); c.arc(x + 6, y + 1, 10, 0, TAU); c.arc(x, y - 6, 10, 0, TAU); c.fill(); c.stroke();
        c.beginPath(); c.arc(x - 6, y + 2, 8, 0, TAU); c.arc(x + 6, y + 1, 9, 0, TAU); c.arc(x, y - 6, 9, 0, TAU); c.fill();
        c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.arc(x - 3, y - 9, 3, 0, TAU); c.fill();
      } else if (kind < 0.4) { // a stone
        c.fillStyle = '#B5AEB8'; c.strokeStyle = K; c.lineWidth = 1.6;
        c.beginPath(); c.ellipse(x, y, 7, 5, 0.3, 0, TAU); c.fill(); c.stroke();
      } else { // a flower
        c.fillStyle = [PAL.paper, PAL.yellow, '#E0679A', '#F6EBD3'][Math.floor(rnd() * 4)];
        for (let k = 0; k < 5; k++) { const a = (k * TAU) / 5; c.beginPath(); c.arc(x + Math.cos(a) * 3, y + Math.sin(a) * 3, 2.4, 0, TAU); c.fill(); }
        c.fillStyle = '#EE8E33'; c.beginPath(); c.arc(x, y, 1.8, 0, TAU); c.fill();
      }
    }
    // the outer wall: drawn outside the edge, so the ball touches it exactly where it shows
    c.lineJoin = 'round';
    c.save(); c.translate(2, 4); polyPath(c, P); c.strokeStyle = 'rgba(35,31,42,.25)'; c.lineWidth = 20; c.stroke(); c.restore();
    polyPath(c, P); c.strokeStyle = K; c.lineWidth = 20; c.stroke();
    c.strokeStyle = PAL.wood; c.lineWidth = 15; c.stroke();
    c.strokeStyle = PAL.woodL; c.lineWidth = 5; c.stroke();
    polyPath(c, P); c.fillStyle = PAL.green; c.fill();
    c.save(); polyPath(c, P); c.clip();
    c.fillStyle = PAL.green2;
    for (let y = 0; y < H; y += 44) c.fillRect(0, y, W, 22);
    // a soft shadow along the walls
    polyPath(c, P); c.strokeStyle = 'rgba(35,31,42,.14)'; c.lineWidth = 10; c.stroke();
    c.restore();
    polyPath(c, P); c.strokeStyle = K; c.lineWidth = 2; c.stroke();
  }

  /* ---------- tune (Sandbox values, docs/game-contract.md) ----------
     Tested at every corner: the ball moves at most 2 units per substep, so the hardest putt (1400) never passes a wall;
     the weakest putt with the most friction still crosses the longest lane in two or three strokes; hills and bowls at
     double strength can still be climbed and left; obstacles never stop, so a windmill never blocks a gap for good. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'power', name: T('Putting power', 'Puttkracht'), desc: T('How fast the hardest putt rolls.', 'Hoe hard de hardste putt rolt.'), min: 600, max: 1400, step: 25, def: MAXV, fmt: pct(MAXV) },
    { key: 'fric', name: T('Friction', 'Wrijving'), desc: T('How quickly the ball slows down on the grass.', 'Hoe snel de bal afremt op het gras.'), min: 0.5, max: 2, step: 0.05, def: 1, fmt: pct(1) },
    { key: 'cup', name: T('Cup grip', 'Grip van de hole'), desc: T('How fast the ball may roll and still drop into the cup.', 'Hoe hard de bal mag rollen om nog in de hole te vallen.'), min: 120, max: 520, step: 10, def: CAP, fmt: pct(CAP) },
    { key: 'bounce', name: T('Wall bounce', 'Stuit van de wand'), desc: T('How much speed the ball keeps when it hits a wall.', 'Hoeveel vaart de bal houdt als hij een wand raakt.'), min: 0.3, max: 0.95, step: 0.05, def: BOUNCE, fmt: pct(BOUNCE) },
    { key: 'obst', name: T('Obstacle speed', 'Snelheid van obstakels'), desc: T('How fast windmills turn and blocks slide.', 'Hoe snel molens draaien en blokken schuiven.'), min: 0.3, max: 2.5, step: 0.1, def: 1, fmt: pct(1) },
    { key: 'slope', name: T('Slopes', 'Hellingen'), desc: T('How hard slopes, hills and bowls push the ball.', 'Hoe hard hellingen, heuvels en kommen de bal duwen.'), min: 0, max: 2, step: 0.1, def: 1, fmt: pct(1) },
    { key: 'limit', name: T('Pick up after', 'Oprapen na'), desc: T('Strokes over par before the ball is picked up.', 'Slagen boven par voordat de bal wordt opgeraapt.'), min: 2, max: 8, step: 1, def: LIMIT, fmt: (v) => 'par + ' + v },
  ];

  const css = `
  .mg-wrap { max-width: min(440px, calc((100vh - 300px) * 360 / 560 + 16px)); min-width: min(100%, 250px); padding: 6px; border: 2px solid var(--ill-ink); border-radius: 18px; background: #4E8A3E; box-shadow: 0 4px 0 var(--mg-sh); --mg-sh: var(--ill-shadow); user-select: none; -webkit-user-select: none; }
  [data-theme="dark"] .mg-wrap { --mg-sh: rgba(0, 0, 0, .6); }
  .mg-wrap canvas { border-radius: 12px; touch-action: none; cursor: crosshair; }
  .mg-wrap .overlay { inset: 6px; border-radius: 12px; background: rgba(35, 31, 42, .35); backdrop-filter: none; cursor: default; }
  .mg-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 12px 12px 14px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; max-width: calc(100% - 16px); max-height: calc(100% - 16px); overflow: auto; box-sizing: border-box; }
  .mg-wrap .overlay p { color: #5b5560; }
  .mg-wrap .overlay .btn { margin-top: 10px; }
  .mg-card { border-collapse: collapse; font-size: 11px; margin: 8px auto 0; font-variant-numeric: tabular-nums; color: var(--ill-ink); }
  .mg-card th, .mg-card td { padding: 3px 1px; min-width: 19px; text-align: center; border-bottom: 1px solid rgba(35, 31, 42, .15); }
  .mg-card th:first-child, .mg-card td:first-child { text-align: left; max-width: 62px; min-width: 40px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding-right: 4px; }
  .mg-card .tot { font-weight: 800; padding-left: 4px; }
  .mg-card .par td, .mg-card .par th { color: #6b6570; }
  .mg-card .cur { background: rgba(242, 198, 65, .35); }
  .mg-card span { display: inline-grid; place-items: center; min-width: 15px; height: 15px; line-height: 1; }
  .mg-card .s-b span { border: 1.5px solid var(--ill-ink); border-radius: 50%; }
  .mg-card .s-e span { border: 1.5px solid var(--ill-ink); border-radius: 50%; box-shadow: 0 0 0 1.5px var(--p-paper), 0 0 0 3px var(--ill-ink); }
  .mg-card .s-a span { background: #F2C641; border: 1.5px solid var(--ill-ink); border-radius: 50%; font-weight: 800; }
  .mg-card .s-o span { border: 1.5px solid var(--ill-ink); }
  .mg-card .s-d span { border: 1.5px solid var(--ill-ink); box-shadow: 0 0 0 1.5px var(--p-paper), 0 0 0 3px var(--ill-ink); }
  .mg-card i { display: inline-block; width: 8px; height: 8px; border-radius: 50%; border: 1px solid var(--ill-ink); margin-right: 3px; vertical-align: -1px; }
  .mg-key { font-size: 11px; color: #6b6570; margin-top: 6px; }
  .mg-players { display: flex; gap: 6px; width: 100%; max-width: 440px; flex-wrap: wrap; justify-content: center; }
  .mg-p { flex: 1 1 0; min-width: 70px; display: flex; flex-direction: column; align-items: center; padding: 5px 8px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); font-size: 12px; color: var(--muted); }
  .mg-p small { font-size: 11px; }
  .mg-p b { font-size: 17px; color: var(--ink); font-variant-numeric: tabular-nums; }
  .mg-p span { display: flex; align-items: center; gap: 5px; max-width: 100%; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .mg-p i { width: 10px; height: 10px; border-radius: 50%; flex: none; border: 1.5px solid var(--ill-ink); }
  .mg-p.on { border-color: var(--ink); box-shadow: 0 0 0 1px var(--ink); color: var(--ink); }
  .mg-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;

  const ART = '<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" stroke="#231F2A" stroke-width="2"/><path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
    '<ellipse cx="24" cy="41.5" rx="18" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
    '<ellipse cx="24" cy="34" rx="19" ry="7.5" fill="#8ACF5E" stroke="#231F2A" stroke-width="2"/>' +
    '<path d="M9 32.5c6 2.2 24 2.2 30 0" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.6" stroke-linecap="round"/>' +
    '<ellipse cx="30" cy="34" rx="4" ry="2" fill="#231F2A"/>' +
    '<path d="M30 34V8" stroke="#231F2A" stroke-width="3.4" stroke-linecap="round"/><path d="M30 33V8.5" stroke="#FBF6EA" stroke-width="1.2" stroke-linecap="round"/>' +
    '<path d="M30.5 8l11 4.5-11 4.5z" fill="#F2C641" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
    '<circle cx="15" cy="29" r="6.5" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/>' +
    '<circle cx="13" cy="30" r=".9" fill="rgba(35,31,42,.3)"/><circle cx="16.5" cy="31.5" r=".9" fill="rgba(35,31,42,.3)"/><circle cx="17" cy="28" r=".9" fill="rgba(35,31,42,.3)"/>' +
    '<path d="M11.5 26.5a4 4 0 0 1 3-2" fill="none" stroke="rgba(255,255,255,.9)" stroke-width="1.6" stroke-linecap="round"/>';

  /** Name of a hole score against par. */
  function verdict(s, par) {
    if (s === 1) return T('Hole in one!', 'Hole-in-one!');
    const d = s - par;
    return d <= -3 ? T('Albatross!', 'Albatros!') : d === -2 ? T('Eagle!', 'Eagle!') : d === -1 ? T('Birdie!', 'Birdie!') : d === 0 ? T('Par', 'Par') : d === 1 ? T('Bogey', 'Bogey') : d === 2 ? T('Double bogey', 'Dubbele bogey') : '+' + d;
  }
  const toPar = (d) => (d === 0 ? 'E' : d > 0 ? '+' + d : '−' + -d);

  App.register({
    id: 'mini-golf',
    name: T('Mini Golf', 'Midgetgolf'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-10',
    badge: T('New', 'Nieuw'),
    desc: T('Putt past windmills, bumpers, sand and water on 18 cheerful holes, alone or with up to 4 players.', 'Put langs molens, stuiters, zand en water op 18 vrolijke banen, alleen of met maximaal 4 spelers.'),
    tags: 'mini golf minigolf midgetgolf putt putten hole par birdie windmill molen bal ball course baan',
    icon: '<path d="M13 19V4l7 3-7 3"/><ellipse cx="13" cy="19.5" rx="8" ry="2"/><circle cx="6" cy="15" r="2.2"/>',
    art: ART,
    controls: [
      { keys: ['Left', 'Right'], pad: 'dpad', touch: T('Pull back, away from the target', 'Trek terug, weg van het doel'), do: T('Aim (up/down: fine aim)', 'Richten (omhoog/omlaag: fijn richten)') },
      { keys: ['Space', 'Enter'], pad: 'A', touch: T('Pull further, let go to putt', 'Verder trekken, loslaten om te putten'), do: T('Hold to build power, let go to putt', 'Vasthouden voor kracht, loslaten om te putten') },
    ],
    help: T(`<p>Get the ball into the cup in as few strokes as possible.</p>
      <ul><li><b>Putt</b>: put your finger or mouse down anywhere and pull back, away from where you want the ball to go, like a slingshot. The arrow shows the direction and the dots the power. Let go to putt.</li>
      <li><b>Keyboard</b>: arrows to aim, hold <b>space</b>: the power goes up and down; let go to putt.</li>
      <li>The cup only catches a ball that rolls slowly enough: a fast ball lips out.</li>
      <li><b>Sand</b> slows the ball right down. <b>Water</b> costs a penalty stroke and puts the ball back where it was. <b>Arrows</b> on the grass are slopes, <b>rings</b> are hills or bowls. Windmills turn, blocks slide, a <b>tunnel</b> sends the ball to its exit with the same symbol, and a <b>gate</b> only lets the ball through in the direction of its arrows.</li>
      <li>After par + 4 strokes the ball is picked up and you score par + 4.</li></ul>
      <p>A round is 9 holes (front or back nine) or all 18, with a scorecard after every hole. Lowest total wins. Play <b>together</b> with up to 4 players on one device: everyone plays the hole in turn. Every hole is also a <b>level</b>: three stars at par or better.</p>`,
    `<p>Speel de bal in zo weinig mogelijk slagen in de hole.</p>
      <ul><li><b>Putten</b>: zet je vinger of muis ergens neer en trek terug, weg van waar de bal heen moet, als een katapult. De pijl laat de richting zien en de stippen de kracht. Laat los om te putten.</li>
      <li><b>Toetsenbord</b>: pijltjes om te richten, houd <b>spatie</b> ingedrukt: de kracht gaat op en neer; laat los om te putten.</li>
      <li>De hole vangt alleen een bal die rustig genoeg rolt: een harde bal springt eroverheen.</li>
      <li><b>Zand</b> remt de bal flink af. <b>Water</b> kost een strafslag en de bal gaat terug naar waar hij lag. <b>Pijlen</b> op het gras zijn hellingen, <b>ringen</b> zijn heuvels of kommen. Molens draaien, blokken schuiven, een <b>tunnel</b> stuurt de bal naar de uitgang met hetzelfde teken en een <b>poortje</b> laat de bal alleen door in de richting van de pijlen.</li>
      <li>Na par + 4 slagen wordt de bal opgeraapt en noteer je par + 4.</li></ul>
      <p>Een ronde is 9 banen (de eerste of de laatste negen) of alle 18, met na elke baan de scorekaart. De laagste totaalscore wint. Speel <b>samen</b> met maximaal 4 spelers op één toestel: iedereen speelt de baan om de beurt. Elke baan is ook een <b>level</b>: drie sterren voor par of beter.</p>`),
    score: { unit: 'moves', better: 'min' },
    daily: true,
    players: { min: 1, max: 4 },
    bestLabel: (rec) => { const v = rec.get('best:front', null); return v ? T('Front nine: ' + v, 'Eerste negen: ' + v) : null; },
    levels: {
      count: HOLES.length,
      endless: false, // hand-made holes: no endless ones
      worlds: [[T('Front Nine', 'Eerste negen'), 1], [T('Back Nine', 'Laatste negen'), 10]],
      get: (n) => {
        const p = HOLES[n - 1].par;
        return { options: { hole: n }, goal: T('Par ' + p + ': three stars at par or better', 'Par ' + p + ': drie sterren voor par of beter'), stars: [p + 2, p + 1, p], pass: (res) => !!res.win };
      },
    },
    achievements: [
      { id: 'ace', name: T('Hole in One', 'Hole-in-one'), desc: T('Sink a ball with your first stroke.', 'Speel een bal in één slag in de hole.'), icon: 'starFill', test: (e) => e.data && e.data.aces >= 1 },
      { id: 'under', name: T('Under Par', 'Onder par'), desc: T('Finish a round of 9 or 18 holes under par.', 'Speel een ronde van 9 of 18 banen onder par.'), icon: 'trophy', test: (e) => e.data && e.data.full && e.data.toPar < 0 },
      { id: 'dry', name: T('Dry Feet', 'Droge voeten'), desc: T('Finish a round without a single ball in the water.', 'Speel een ronde zonder één bal in het water.'), icon: 'medal', test: (e) => e.data && e.data.full && e.data.water === 0 },
      { id: 'birdies', name: T('Birdwatcher', 'Vogelaar'), desc: T('Make 3 birdies or better in one round.', 'Maak 3 birdies of beter in één ronde.'), icon: 'flame', test: (e) => e.data && e.data.birdies >= 3 },
      { id: 'trick', name: T('Trick Shot', 'Trickshot'), desc: T('Sink a ball after it bounced off 3 walls or bumpers in one stroke.', 'Speel een bal in de hole nadat hij in één slag 3 wanden of stuiters raakte.'), icon: 'bolt', test: (e) => e.data && e.data.trick },
      { id: 'marathon', name: T('Marathon', 'Marathon'), desc: T('Play all 18 holes in one round at par or better.', 'Speel alle 18 banen in één ronde op par of beter.'), icon: 'crown', test: (e) => e.data && e.data.full && e.data.holes >= 18 && e.data.toPar <= 0 },
    ],
    css,
    tune: TUNE,

    mount(root, ctx) {
      const { h } = ctx;
      const calm = App.reducedMotion();
      const lvl = ctx.mode === 'level' ? Math.max(1, Math.min(HOLES.length, ctx.session.level | 0 || 1)) : 0;
      const local = ctx.mode === 'local' && ctx.players && ctx.players.length >= 1;
      const daily = ctx.mode === 'daily';
      const course = lvl ? 'level' : daily ? 'daily' : ctx.option('course', 'front');
      const all = HOLES.map((_, i) => i);
      const holes = lvl ? [lvl - 1] : daily ? ctx.shuffle(all.slice()).slice(0, 9).sort((a, b) => a - b) : course === 'back' ? all.slice(9) : course === 'all' ? all : all.slice(0, 9);
      const players = local ? ctx.players.slice(0, 4).map((p, i) => ({ name: p.name, avatar: p.avatar, color: p.color || COLORS[i] })) : [{ name: T('You', 'Jij'), color: PAL.paper }];
      const N = players.length;
      const k = () => ({ fric: ctx.tune('fric'), bounce: ctx.tune('bounce'), cap: ctx.tune('cup'), slope: ctx.tune('slope') });
      const limitOf = (hd) => hd.par + ctx.tune('limit');

      /* ---------- UI ---------- */
      const bar = ctx.bar([
        { key: 'hole', label: T('Hole', 'Baan'), value: '1/' + holes.length },
        { key: 'par', label: 'Par', value: HOLES[holes[0]].par },
        { key: 'st', label: T('Shots', 'Slagen'), value: 0 },
        { key: 'tot', label: T('Total', 'Totaal'), value: 'E', hl: true },
      ]);
      // together: the players with their totals take the place of the bar, so the course still fits on a phone
      const chips = h('div', { class: 'mg-players' });
      root.appendChild(N > 1 ? chips : bar);
      if (!lvl && !daily) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('course', [['front', T('Front nine', 'Eerste negen')], ['back', T('Back nine', 'Laatste negen')], ['all', T('All 18 holes', 'Alle 18 banen')]], 'front')));
      const { wrap, cv, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('mg-wrap');
      const touch = matchMedia('(pointer: coarse)').matches;
      root.appendChild(h('div', { class: 'mg-hint' }, touch ? T('Put your finger down, pull back and let go to putt', 'Zet je vinger neer, trek terug en laat los om te putten') : T('Drag back and let go to putt, or arrows + hold space', 'Sleep terug en laat los om te putten, of pijltjes + spatie vasthouden')));
      root.appendChild(h('div', { class: 'g-row' }, ctx.btn(T('Scorecard', 'Scorekaart'), () => { if (!ov.parentNode) showCard(false); }, '', 'chart')));
      const ov = h('div', { class: 'overlay' });
      let ovAction = null;
      const closeOv = () => { ov.remove(); ovAction = null; };

      /* ---------- state ---------- */
      const cards = players.map(() => holes.map(() => null));
      const stats = players.map(() => ({ aces: 0, birdies: 0, water: 0, trick: false }));
      let hi = 0, order = [], oi = 0, wd = null, hd = null, ball = null, last = null, strokes = 0;
      let phase = 'aim', paused = false, tm = 0, rollT = 0, restT = 0, sinkT = 0, shotBounces = 0, nudged = false, hideT = 0;
      let aim = -Math.PI / 2, power = 0, drag = null, charging = false, chargeT = 0, kbAim = false;
      let off = null, banner = null, trail = [];
      const parts = [], pops = [];
      const fxr = lcg(ctx.seed ^ 0x5eed); // effects only, so the game's own ctx.rng stays untouched
      const total = (p) => cards[p].reduce((a, s) => a + (s || 0), 0);
      const parSoFar = (p) => cards[p].reduce((a, s, i) => a + (s ? HOLES[holes[i]].par : 0), 0);
      const cur = () => order[Math.min(oi, order.length - 1)];
      /** The number on the flag and the scorecard: the real hole number, or the place in the daily round. */
      const holeNo = (i) => (daily ? i + 1 : holes[i] + 1);

      // daily: resume the same attempt (js/shell/view.js); a save from another set of holes starts fresh
      const saved = daily ? ctx.load() : null;
      if (saved && saved.v === 1 && saved.holes && saved.holes.join() === holes.join() && Array.isArray(saved.cards) && saved.cards.length === 1 && saved.hi < holes.length) {
        cards[0] = saved.cards[0]; Object.assign(stats[0], saved.stats || {}); hi = saved.hi;
      }

      function renderUI() {
        const p = cur();
        bar.set('hole', (hi + 1) + '/' + holes.length);
        bar.set('par', hd.par);
        bar.set('st', strokes);
        bar.set('tot', toPar(total(p) - parSoFar(p)));
        if (N > 1) chips.replaceChildren(...players.map((pl, i) => h('div', { class: 'mg-p' + (i === p ? ' on' : '') },
          h('span', null, h('i', { style: { background: pl.color } }), pl.avatar && App.profile && App.profile.who ? App.profile.who(pl) : pl.name),
          h('b', null, total(i)),
          h('small', null, T('this hole: ', 'deze baan: ') + (i === p && phase !== 'done' ? strokes : cards[i][hi] != null ? cards[i][hi] : '·')))));
      }

      function paintOff() {
        off = document.createElement('canvas');
        off.width = cv.width; off.height = cv.height;
        const c = off.getContext('2d');
        c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
        paintStatic(c, wd, holes[hi]);
      }

      function startHole() {
        hd = HOLES[holes[hi]];
        wd = build(hd);
        tm = 0;
        paintOff();
        // honours: the best score on the last hole goes first
        order = players.map((_, i) => i);
        if (hi > 0) order.sort((a, b) => (cards[a][hi - 1] || 0) - (cards[b][hi - 1] || 0) || a - b);
        oi = 0;
        if (daily) ctx.save({ v: 1, holes, hi, cards: [cards[0]], stats: stats[0] });
        startTurn(true);
      }
      function startTurn(first) {
        ball = newBall(wd, hd.tee[0], hd.tee[1]);
        last = { x: ball.x, y: ball.y };
        strokes = 0; phase = 'aim'; power = 0; charging = false; drag = null; trail = [];
        aim = Math.atan2(hd.cup[1] - hd.tee[1], hd.cup[0] - hd.tee[0]);
        const p = players[cur()];
        const head = T('Hole ' + holeNo(hi) + ' · Par ' + hd.par, 'Baan ' + holeNo(hi) + ' · Par ' + hd.par);
        banner = { t: 2.6, title: N > 1 ? T(p.name + "'s turn", p.name + ' is aan de beurt') : head, sub: N > 1 ? head + ' · ' + hd.n : hd.n, col: N > 1 ? p.color : null };
        if (!first) ctx.sfx.soft();
        renderUI();
      }

      /* ---------- putting ---------- */
      function shoot(p) {
        if (phase !== 'aim' || paused || p < 0.02) return;
        const v = ctx.tune('power') * p ** 1.3;
        strokes++;
        last = { x: ball.x, y: ball.y };
        ball.vx = Math.cos(aim) * v; ball.vy = Math.sin(aim) * v;
        phase = 'roll'; rollT = 0; restT = 0; shotBounces = 0; nudged = false; trail = [];
        power = 0; charging = false; drag = null;
        ctx.tone(180 + p * 260, 0.06, 'triangle', 0.09);
        ctx.tone(900, 0.02, 'square', 0.025);
        ctx.vibrate(8);
        if (cur() === 0) ctx.live(total(0) + strokes);
        renderUI();
      }
      function toRest() {
        ball.vx = 0; ball.vy = 0;
        if (nudged) { nudged = false; phase = 'aim'; return; }
        if (strokes >= limitOf(hd)) return pickUp();
        phase = 'aim';
      }
      function pickUp() {
        phase = 'done';
        pop(T('Picked up', 'Opgeraapt'), T('Max ' + limitOf(hd) + ' strokes', 'Max ' + limitOf(hd) + ' slagen'));
        ctx.sfx.bad();
        ctx.timeout(() => endTurn(limitOf(hd), false), 1300);
      }
      function sunk() {
        phase = 'sink'; sinkT = 0;
        const p = cur(), d = strokes - hd.par;
        if (strokes === 1) stats[p].aces++;
        if (d <= -1) stats[p].birdies++;
        if (shotBounces >= 3) stats[p].trick = true;
        pop(verdict(strokes, hd.par), strokes === 1 ? '' : T(strokes + ' strokes', strokes + ' slagen'), d < 0 || strokes === 1);
        [880, 700, 1040].forEach((f, i) => ctx.timeout(() => ctx.tone(f, 0.07, 'sine', 0.07), i * 70));
        if (d <= -1 || strokes === 1) ctx.timeout(() => ctx.sfx.win(), 250); else if (d <= 0) ctx.timeout(() => ctx.sfx.good(), 250);
        ctx.vibrate(strokes === 1 ? [30, 40, 30, 40, 60] : 20);
        burst(hd.cup[0], hd.cup[1], d < 0 || strokes === 1 ? 46 : 18, true);
        ctx.timeout(() => endTurn(strokes, true), strokes === 1 ? 2000 : 1400);
      }
      function endTurn(score, holed) {
        const p = cur();
        cards[p][hi] = score;
        phase = 'done';
        if (lvl) return finishLevel(score, holed);
        if (p === 0) ctx.live(total(0));
        oi++;
        if (oi < order.length) return startTurn(false);
        renderUI();
        showCard(true);
      }
      function nextHole() {
        closeOv();
        hi++;
        if (hi < holes.length) startHole(); else finishRound();
      }

      /* ---------- the scorecard ---------- */
      function cellClass(s, par) { if (s == null) return ''; if (s === 1) return 's-a'; const d = s - par; return d <= -2 ? 's-e' : d === -1 ? 's-b' : d === 1 ? 's-o' : d >= 2 ? 's-d' : ''; }
      function cardTable(from, to) {
        const cols = holes.slice(from, to);
        const sub = (p) => cards[p].slice(from, to).reduce((a, s) => a + (s || 0), 0);
        return h('table', { class: 'mg-card' },
          h('tr', null, h('th', null, T('Hole', 'Baan')), cols.map((_, i) => h('th', { class: from + i === hi ? 'cur' : '' }, String(holeNo(from + i)))), h('th', { class: 'tot' }, from === 0 && to === holes.length ? T('Tot', 'Tot') : from === 0 ? T('Out', 'Uit') : T('In', 'In'))),
          h('tr', { class: 'par' }, h('td', null, 'Par'), cols.map((ix) => h('td', null, String(HOLES[ix].par))), h('td', { class: 'tot' }, String(cols.reduce((a, ix) => a + HOLES[ix].par, 0)))),
          players.map((pl, p) => h('tr', null, h('td', null, h('i', { style: { background: pl.color } }), pl.name),
            cols.map((ix, i) => { const s = cards[p][from + i]; return h('td', { class: cellClass(s, HOLES[ix].par) + (from + i === hi ? ' cur' : '') }, h('span', null, s == null ? '·' : String(s))); }),
            h('td', { class: 'tot' }, String(sub(p))))));
      }
      function showCard(between) {
        const last9 = hi >= holes.length - 1;
        const kids = [];
        if (between) {
          const best = Math.min(...players.map((_, p) => total(p)));
          const lead = players.filter((_, p) => total(p) === best);
          kids.push(h('h3', null, last9 ? T('Round complete', 'Ronde klaar') : T('After hole ' + holeNo(hi), 'Na baan ' + holeNo(hi))));
          kids.push(h('p', null, N > 1 ? (lead.length > 1 ? T('Tied for the lead', 'Gedeelde koppositie') : T(lead[0].name + ' leads', lead[0].name + ' staat voor')) : T('Total ' + total(0) + ' · ' + toPar(total(0) - parSoFar(0)) + ' against par', 'Totaal ' + total(0) + ' · ' + toPar(total(0) - parSoFar(0)) + ' tegen par')));
        } else kids.push(h('h3', null, T('Scorecard', 'Scorekaart')));
        if (holes.length > 9) kids.push(cardTable(0, 9), cardTable(9, holes.length));
        else kids.push(cardTable(0, holes.length));
        kids.push(h('p', { class: 'mg-key' }, T('○ birdie · ◎ eagle · □ bogey', '○ birdie · ◎ eagle · □ bogey')));
        const go = between ? (last9 ? T('See the result', 'Naar de uitslag') : T('Next hole', 'Volgende baan')) : T('Back to the game', 'Terug naar het spel');
        ovAction = between ? nextHole : closeOv;
        const btn = h('button', { class: 'btn', onclick: () => ovAction && ovAction() }, go);
        ov.replaceChildren(h('div', null, kids, btn));
        wrap.appendChild(ov);
        if (between) ctx.sfx.tap();
      }

      /* ---------- the end ---------- */
      const dataOf = (p) => ({ aces: stats[p].aces, birdies: stats[p].birdies, water: stats[p].water, trick: stats[p].trick, full: cards[p].every((s) => s != null) && holes.length >= 9, toPar: total(p) - parSoFar(p), holes: holes.length, players: N });
      const shareGrid = (p) => [cards[p].map((s, i) => { const d = s - HOLES[holes[i]].par; return s === 1 ? '⭐' : d < 0 ? '🟦' : d === 0 ? '🟩' : d === 1 ? '🟨' : '🟥'; }).join('')];
      function finishLevel(score, holed) {
        ctx.timeout(() => ctx.finish({
          win: holed, score, data: dataOf(0),
          title: holed ? verdict(score, hd.par) : T('Picked up', 'Opgeraapt'),
          text: holed ? T('Hole ' + (holes[0] + 1) + ' in ' + score + (score === 1 ? ' stroke' : ' strokes') + ' (par ' + hd.par + ').', 'Baan ' + (holes[0] + 1) + ' in ' + score + (score === 1 ? ' slag' : ' slagen') + ' (par ' + hd.par + ').') : T('Too many strokes: try again.', 'Te veel slagen: probeer het nog eens.'),
          stats: [[T('Strokes', 'Slagen'), score], ['Par', hd.par], [T('Water', 'Water'), stats[0].water]],
        }), 200);
      }
      function finishRound() {
        phase = 'over';
        ctx.clearSave();
        if (N > 1) {
          const ranking = players.map((_, i) => i).sort((a, b) => total(a) - total(b) || a - b);
          const best = total(ranking[0]), tied = ranking.filter((i) => total(i) === best).length > 1;
          return ctx.finish({
            win: true, winner: tied ? -1 : ranking[0], ranking, data: dataOf(0),
            title: tied ? T("It's a tie", 'Gelijkspel') : T(players[ranking[0]].name + ' wins', players[ranking[0]].name + ' wint'),
            text: T('Lowest total: ' + best + ' strokes.', 'Laagste totaal: ' + best + ' slagen.'),
            stats: ranking.map((i) => [players[i].name, total(i) + ' (' + toPar(total(i) - parSoFar(i)) + ')']),
          });
        }
        const s = total(0), d = s - parSoFar(0);
        const key = course === 'daily' ? null : course;
        const prev = key ? ctx.best(key) : null;
        if (key) ctx.setBest(key, s, 'min');
        ctx.finish({
          win: true, score: s, data: dataOf(0), shareGrid: shareGrid(0),
          title: prev != null && s < prev ? T('New best round', 'Nieuw record') : d < 0 ? T('Under par!', 'Onder par!') : T('Round complete', 'Ronde klaar'),
          text: T(holes.length + ' holes in ' + s + ' strokes, ' + toPar(d) + ' against par.', holes.length + ' banen in ' + s + ' slagen, ' + toPar(d) + ' tegen par.'),
          stats: [[T('Strokes', 'Slagen'), s], [T('Against par', 'Tegen par'), toPar(d)], ['Birdies', stats[0].birdies], [T('Holes in one', 'Holes-in-one'), stats[0].aces], [T('In the water', 'In het water'), stats[0].water]],
        });
      }

      /* ---------- effects ---------- */
      function pop(text, sub, big) { pops.push({ text, sub: sub || '', t: 0, big: !!big }); }
      function burst(x, y, n, confetti) {
        if (calm) n = Math.min(n, 6);
        const cols = [PAL.yellow, PAL.red, PAL.blue, PAL.paper, '#4E9F5E', '#E0679A'];
        for (let i = 0; i < n; i++) {
          const a = fxr() * TAU, v = 40 + fxr() * (confetti ? 220 : 90);
          parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (confetti ? 120 : 0), life: 0.7 + fxr() * 0.6, max: 1.3, col: cols[i % cols.length], r: confetti ? 2.5 : 2, g: confetti ? 260 : 0, sq: confetti });
        }
      }
      function puff(x, y, col, n, sp) { for (let i = 0; i < (calm ? 2 : n); i++) { const a = fxr() * TAU, v = fxr() * sp; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5, max: 0.5, col, r: 2.2, g: 0 }); } }
      function rings(x, y) { for (let i = 0; i < 3; i++) parts.push({ x, y, ring: true, life: 0.9 + i * 0.25, max: 0.9 + i * 0.25, r: 4 + i * 3, col: PAL.waterL }); }

      /* ---------- input ---------- */
      const btns = ctx.input.buttons({ left: ['ArrowLeft', 'a'], right: ['ArrowRight', 'd'], up: ['ArrowUp', 'w'], down: ['ArrowDown', 's'], shot: [' ', 'Enter'] });
      ctx.on(cv, 'pointerdown', (e) => {
        if (phase !== 'aim' || paused || ov.parentNode) return;
        e.preventDefault();
        const p = pt(e);
        drag = { sx: p.x, sy: p.y, id: e.pointerId }; power = 0; kbAim = false; charging = false;
        try { cv.setPointerCapture(e.pointerId); } catch (_) {}
      });
      ctx.on(cv, 'pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const p = pt(e), dx = drag.sx - p.x, dy = drag.sy - p.y, L = Math.hypot(dx, dy);
        if (L > 7) { aim = Math.atan2(dy, dx); power = Math.min(1, (L - 7) / PULL); } else power = 0;
      });
      const release = (e) => {
        if (!drag || (e && e.pointerId !== drag.id)) return;
        drag = null;
        if (e && e.type === 'pointerup' && power >= 0.02) shoot(power); else power = 0;
      };
      ctx.on(cv, 'pointerup', release);
      ctx.on(cv, 'pointercancel', release);
      ctx.on(wrap, 'pointerdown', (e) => { if (paused && ov.contains(e.target)) resume(); });
      function resume() { if (!paused) return; paused = false; closeOv(); }
      ctx.on(document, 'visibilitychange', () => {
        if (!document.hidden || paused || ov.parentNode || phase === 'over') return;
        paused = true; drag = null; charging = false; power = 0;
        ov.replaceChildren(h('div', null, h('h3', null, T('Paused', 'Pauze')), h('p', null, T('Tap to continue', 'Tik om verder te gaan'))));
        ovAction = resume;
        wrap.appendChild(ov);
      });

      function keys(dt) {
        if (ov.parentNode) { if (btns.pressed('shot') && ovAction) ovAction(); return; }
        const shotHit = btns.pressed('shot');
        if (phase !== 'aim' || drag) { charging = false; return; }
        const turn = (btns.held('left') ? -1 : 0) + (btns.held('right') ? 1 : 0), fine = (btns.held('up') ? -1 : 0) + (btns.held('down') ? 1 : 0);
        if (turn || fine) { aim += (turn * 1.7 + fine * 0.3) * dt; kbAim = true; }
        if (shotHit && !charging) { charging = true; chargeT = 0; kbAim = true; }
        if (charging) {
          if (btns.held('shot')) { chargeT += dt; const c = (chargeT / 1.3) % 2; power = c < 1 ? c : 2 - c; }
          else { charging = false; const p = power; power = 0; shoot(p); }
        }
      }

      /* ---------- the loop ---------- */
      ctx.loop((dt) => {
        keys(dt);
        if (paused) return draw();
        const os = ctx.tune('obst');
        if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
        for (let i = 0; i < wd.flash.length; i++) wd.flash[i] = Math.max(0, wd.flash[i] - dt * 4);
        if (phase === 'roll') {
          rollT += dt;
          const ev = step(wd, ball, dt, tm, os, k());
          if (!calm || trail.length < 1) { trail.push([ball.x, ball.y]); if (trail.length > 16) trail.shift(); }
          shotBounces += ev.bounces;
          if (ev.hit > 25) ctx.tone(ev.bumper >= 0 ? 620 + Math.min(ev.hit, 600) * 0.4 : 140 + Math.min(ev.hit, 600) * 0.15, 0.05, ev.bumper >= 0 ? 'sine' : 'square', Math.min(0.06, 0.012 + ev.hit / 12000));
          if (ev.bumper >= 0 && ev.hit > 25) { wd.flash[ev.bumper] = 1; puff(ball.x, ball.y, PAL.yellow, 5, 70); }
          if (ev.sand && fxr() < 0.3) puff(ball.x, ball.y, PAL.sandD, 1, 30);
          if (ev.lip) { pop(T('Lipped out!', 'Over de rand!'), ''); ctx.tone(1300, 0.03, 'square', 0.03); }
          if (ev.tunnel >= 0) { const t = wd.tunnels[ev.tunnel]; puff(t[0], t[1], PAL.paper, 8, 60); puff(t[2], t[3], PAL.paper, 8, 60); ctx.tone(520, 0.08, 'sine', 0.05); ctx.timeout(() => ctx.tone(880, 0.1, 'sine', 0.05), 80); trail = []; }
          if (ev.cup) { ball.x = hd.cup[0]; ball.y = hd.cup[1]; ball.vx = ball.vy = 0; sunk(); }
          else if (ev.water) {
            stats[cur()].water++;
            strokes++;
            rings(ball.x, ball.y); puff(ball.x, ball.y, PAL.waterL, 10, 80);
            ctx.sfx.bad(); ctx.vibrate([30, 30, 30]);
            pop(T('Splash!', 'Plons!'), T('+1 penalty stroke', '+1 strafslag'));
            phase = 'water'; hideT = 0.8;
            renderUI();
          } else if (ev.out || rollT > 30) {
            ball = newBall(wd, last.x, last.y);
            pop(T('Out of bounds', 'Buiten de baan'), '');
            toRest();
          } else {
            const sp = Math.hypot(ball.vx, ball.vy);
            restT = sp < 9 ? restT + dt : 0;
            if (sp === 0 || restT > 0.35) toRest();
          }
        } else if (phase === 'water') {
          hideT -= dt;
          if (hideT <= 0) { ball = newBall(wd, last.x, last.y); trail = []; if (strokes >= limitOf(hd)) pickUp(); else phase = 'aim'; }
        } else if (phase === 'sink') sinkT += dt;
        else if (phase === 'aim' && wd.moving && nudge(wd, ball, tm, os, k())) { phase = 'roll'; nudged = true; rollT = 0; restT = 0; drag = null; charging = false; power = 0; }
        tm += dt * os;
        for (const p of parts) { p.life -= dt; if (!p.ring) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt; p.vx *= 0.97; p.vy *= p.g ? 1 : 0.97; } }
        for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
        for (const p of pops) p.t += dt;
        while (pops.length && pops[0].t > 1.8) pops.shift();
        draw();
      });

      /* ---------- drawing ---------- */
      function chevron(x, y, a, s) {
        g.save(); g.translate(x, y); g.rotate(a);
        g.beginPath(); g.moveTo(-s * 0.5, -s * 0.7); g.lineTo(s * 0.4, 0); g.lineTo(-s * 0.5, s * 0.7); g.stroke();
        g.restore();
      }
      function drawSlopes(t) {
        for (const sl of wd.slopes) {
          g.save();
          if (sl.r) {
            const z = sl.r;
            zonePath(g, z); g.fillStyle = 'rgba(35,31,42,.06)'; g.fill();
            g.strokeStyle = 'rgba(35,31,42,.3)'; g.lineWidth = 1.5; g.setLineDash([6, 5]); g.stroke(); g.setLineDash([]); g.clip();
            const big = z[2] * z[3] > 60000, a = Math.atan2(sl.f[1], sl.f[0]), sp = big ? 56 : 34, ux = Math.cos(a), uy = Math.sin(a), shift = calm ? 0 : (t * 18) % sp;
            g.strokeStyle = big ? 'rgba(255,255,255,.38)' : 'rgba(255,255,255,.5)'; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round';
            for (let x = z[0] - sp; x < z[0] + z[2] + sp; x += sp) for (let y = z[1] - sp; y < z[1] + z[3] + sp; y += sp) {
              const row = Math.round((y - z[1]) / sp) % 2 ? sp / 2 : 0;
              chevron(x + row * -uy + ux * shift, y + row * ux + uy * shift, a, 9);
            }
          } else {
            const [cx, cy, r] = sl.c, hill = sl.k > 0;
            const gr = g.createRadialGradient(cx, cy, 2, cx, cy, r);
            gr.addColorStop(0, hill ? 'rgba(255,255,255,.28)' : 'rgba(35,31,42,.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
            g.strokeStyle = 'rgba(35,31,42,.22)'; g.lineWidth = 1.5; g.setLineDash([5, 5]);
            for (const f of [0.4, 0.7, 1]) { g.beginPath(); g.arc(cx, cy, r * f, 0, TAU); g.stroke(); }
            g.setLineDash([]);
            g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2.5; g.lineCap = 'round'; g.lineJoin = 'round';
            const ph = calm ? 0.5 : (t * 0.35) % 1;
            for (let i = 0; i < 8; i++) {
              const a = (i * TAU) / 8 + 0.2, f = hill ? 0.45 + 0.45 * ph : 0.9 - 0.45 * ph;
              chevron(cx + Math.cos(a) * r * f, cy + Math.sin(a) * r * f, hill ? a : a + Math.PI, 7);
            }
          }
          g.restore();
        }
      }
      function drawWater(t) {
        for (const z of wd.water) {
          g.save(); zonePath(g, z); g.fillStyle = PAL.water; g.fill(); g.clip();
          g.strokeStyle = PAL.waterL; g.lineWidth = 2; g.lineCap = 'round';
          const bx = z[0] - (z.length === 3 ? z[2] : 0), by = z[1] - (z.length === 3 ? z[2] : 0), bw = z.length === 3 ? z[2] * 2 : z[2], bh = z.length === 3 ? z[2] * 2 : z[3];
          const sh = calm ? 0 : Math.sin(t * 1.5) * 4;
          for (let y = by + 10; y < by + bh; y += 18) for (let x = bx + ((y / 18) % 2) * 14; x < bx + bw; x += 28) {
            g.beginPath(); g.moveTo(x + sh, y); g.quadraticCurveTo(x + 4 + sh, y - 4, x + 8 + sh, y); g.quadraticCurveTo(x + 12 + sh, y + 4, x + 16 + sh, y); g.stroke();
          }
          g.restore();
          zonePath(g, z); g.strokeStyle = K; g.lineWidth = 2; g.stroke();
        }
        if (wd.dry.length) {
          // the shore of an island or bridge, only where it meets the water
          g.save(); g.beginPath();
          for (const z of wd.water) { if (z.length === 3) { g.moveTo(z[0] + z[2], z[1]); g.arc(z[0], z[1], z[2], 0, TAU); } else g.rect(z[0], z[1], z[2], z[3]); }
          g.clip();
          for (const z of wd.dry) { zonePath(g, z); g.strokeStyle = K; g.lineWidth = 4; g.stroke(); }
          g.restore();
          for (const z of wd.dry) { zonePath(g, z); g.fillStyle = PAL.green; g.fill(); }
        }
      }
      function drawSand() {
        for (const z of wd.sand) {
          zonePath(g, z); g.fillStyle = PAL.sand; g.fill(); g.strokeStyle = 'rgba(35,31,42,.45)'; g.lineWidth = 2; g.stroke();
          g.save(); zonePath(g, z); g.clip(); g.fillStyle = PAL.sandD;
          const rnd = lcg(Math.round(z[0] * 31 + z[1]));
          const bx = z.length === 3 ? z[0] - z[2] : z[0], by = z.length === 3 ? z[1] - z[2] : z[1], bw = z.length === 3 ? z[2] * 2 : z[2], bh = z.length === 3 ? z[2] * 2 : z[3];
          for (let i = 0; i < (bw * bh) / 70; i++) { g.beginPath(); g.arc(bx + rnd() * bw, by + rnd() * bh, 1.1, 0, TAU); g.fill(); }
          g.restore();
        }
      }
      function drawWalls() {
        g.lineCap = 'round';
        for (const w of hd.walls || []) {
          g.strokeStyle = 'rgba(35,31,42,.25)'; g.lineWidth = 10; g.beginPath(); g.moveTo(w[0] + 2, w[1] + 3); g.lineTo(w[2] + 2, w[3] + 3); g.stroke();
          g.strokeStyle = K; g.lineWidth = 10; g.beginPath(); g.moveTo(w[0], w[1]); g.lineTo(w[2], w[3]); g.stroke();
          g.strokeStyle = PAL.wood; g.lineWidth = 6; g.stroke();
          g.strokeStyle = PAL.woodL; g.lineWidth = 2; g.stroke();
        }
        for (const [x, y, w, bh] of wd.blocks) {
          g.fillStyle = 'rgba(35,31,42,.25)'; g.fillRect(x + 3, y + 4, w, bh);
          g.fillStyle = PAL.wood; g.fillRect(x, y, w, bh);
          g.fillStyle = PAL.woodD; g.fillRect(x, y + bh - 6, w, 6);
          g.strokeStyle = 'rgba(168,116,63,.6)'; g.lineWidth = 1.5;
          for (let yy = y + 14; yy < y + bh - 8; yy += 14) { g.beginPath(); g.moveTo(x + 4, yy); g.lineTo(x + w - 4, yy); g.stroke(); }
          g.strokeStyle = K; g.lineWidth = 2; g.strokeRect(x, y, w, bh);
          g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x + 4, y + 4, Math.min(24, w - 8), 3);
        }
      }
      function drawGates(t) {
        for (let i = 0; i < wd.gates.length; i++) {
          const q = wd.gates[i], pl = Math.hypot(q[4], q[5]), nx = q[4] / pl, ny = q[5] / pl;
          g.lineCap = 'round';
          g.strokeStyle = K; g.lineWidth = 8; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); g.stroke();
          g.strokeStyle = PAL.yellow; g.lineWidth = 4; g.setLineDash([8, 6]); g.stroke(); g.setLineDash([]);
          const L = Math.hypot(q[2] - q[0], q[3] - q[1]), n = Math.max(2, Math.floor(L / 22)), bob = calm ? 0 : Math.sin(t * 4) * 2;
          g.strokeStyle = K; g.lineWidth = 2.5; g.lineJoin = 'round';
          for (let j = 0; j < n; j++) {
            const f = (j + 0.5) / n, x = q[0] + (q[2] - q[0]) * f + nx * (12 + bob), y = q[1] + (q[3] - q[1]) * f + ny * (12 + bob);
            chevron(x, y, Math.atan2(ny, nx), 8);
          }
        }
      }
      function drawBumpers() {
        wd.bump.forEach((c, i) => {
          const f = wd.flash[i], r = c[2] + f * 2;
          g.fillStyle = 'rgba(35,31,42,.25)'; g.beginPath(); g.arc(c[0] + 2, c[1] + 3, r, 0, TAU); g.fill();
          g.fillStyle = f > 0 ? PAL.yellow : PAL.red; g.strokeStyle = K; g.lineWidth = 2;
          g.beginPath(); g.arc(c[0], c[1], r, 0, TAU); g.fill(); g.stroke();
          g.fillStyle = PAL.paper; g.beginPath(); g.arc(c[0], c[1], r * 0.55, 0, TAU); g.fill(); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(c[0] - r * 0.4, c[1] - r * 0.45, r * 0.18, 0, TAU); g.fill();
        });
      }
      function drawTunnels(t) {
        wd.tunnels.forEach((q, i) => {
          const sym = TUNSYM[i % TUNSYM.length];
          // the entrance: a dark hole with a stone ring and a swirl
          g.fillStyle = PAL.stone; g.strokeStyle = K; g.lineWidth = 2;
          g.beginPath(); g.arc(q[0], q[1], TUN + 5, 0, TAU); g.fill(); g.stroke();
          g.fillStyle = '#2B2633'; g.beginPath(); g.arc(q[0], q[1], TUN, 0, TAU); g.fill();
          g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5;
          const sp = calm ? 0 : t * 3;
          for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(q[0], q[1], 3 + k * 2.4, sp + k * 2, sp + k * 2 + 2.2); g.stroke(); }
          // the exit: a ring with an arrow in the exit direction
          const a = (q[4] * Math.PI) / 180;
          g.fillStyle = PAL.stone; g.strokeStyle = K; g.lineWidth = 2;
          g.beginPath(); g.arc(q[2], q[3], TUN + 3, 0, TAU); g.fill(); g.stroke();
          g.fillStyle = '#4A4452'; g.beginPath(); g.arc(q[2], q[3], TUN - 2, 0, TAU); g.fill();
          g.strokeStyle = PAL.paper; g.lineWidth = 2.5; g.lineCap = 'round'; g.lineJoin = 'round';
          chevron(q[2] + Math.cos(a) * (TUN + 9), q[3] + Math.sin(a) * (TUN + 9), a, 8);
          // the same symbol on both ends
          g.font = '800 11px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          for (const [x, y] of [[q[0], q[1] - TUN - 12], [q[2] - Math.cos(a) * (TUN + 11), q[3] - Math.sin(a) * (TUN + 11)]]) {
            g.fillStyle = PAL.paper; g.strokeStyle = K; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 7.5, 0, TAU); g.fill(); g.stroke();
            g.fillStyle = K; g.fillText(sym, x, y + 0.5);
          }
        });
      }
      function drawCup() {
        const [cx, cy] = hd.cup;
        g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(cx, cy, CUP + 4, 0, TAU); g.fill();
        g.fillStyle = '#1A1620'; g.strokeStyle = K; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, CUP, 0, TAU); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(cx, cy + 2, CUP - 3, 0, Math.PI); g.fill();
        // tee mat
        const [tx, ty] = hd.tee;
        g.fillStyle = 'rgba(35,31,42,.18)'; g.strokeStyle = 'rgba(35,31,42,.35)'; g.lineWidth = 1.5;
        g.beginPath(); g.roundRect(tx - 15, ty - 10, 30, 20, 5); g.fill(); g.stroke();
      }
      function drawFlag() {
        const [cx, cy] = hd.cup;
        const near = ball && phase !== 'sink' ? Math.hypot(ball.x - cx, ball.y - cy) : 999;
        g.save();
        g.globalAlpha = near < 60 ? 0.35 : 1;
        g.strokeStyle = 'rgba(35,31,42,.25)'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + 14, cy - 6); g.stroke();
        g.strokeStyle = K; g.lineWidth = 4; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + 4, cy - 40); g.stroke();
        g.strokeStyle = PAL.paper; g.lineWidth = 1.6; g.stroke();
        g.fillStyle = PAL.yellow; g.strokeStyle = K; g.lineWidth = 2; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(cx + 4, cy - 41); g.lineTo(cx + 26, cy - 34); g.lineTo(cx + 3, cy - 27); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = K; g.font = '800 9px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(String(holeNo(hi)), cx + 11, cy - 34);
        g.restore();
      }
      function drawMovers(t) {
        for (const s of wd.sliders) {
          const p = sliderAt(s, t), [x, y] = p, w = s[2], bh = s[3];
          g.fillStyle = 'rgba(35,31,42,.25)'; g.fillRect(x + 3, y + 4, w, bh);
          g.save(); g.beginPath(); g.rect(x, y, w, bh); g.clip();
          g.fillStyle = PAL.yellow; g.fillRect(x, y, w, bh);
          g.fillStyle = K;
          for (let i = -bh; i < w; i += 12) { g.beginPath(); g.moveTo(x + i, y + bh); g.lineTo(x + i + 6, y + bh); g.lineTo(x + i + 6 + bh, y); g.lineTo(x + i + bh, y); g.fill(); }
          g.restore();
          g.strokeStyle = K; g.lineWidth = 2; g.strokeRect(x, y, w, bh);
          g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x + 3, y + 3, w - 6, 2);
        }
        for (const m of wd.mills) {
          const a0 = millAngle(m, t);
          g.lineCap = 'round';
          for (let i = 0; i < m[4]; i++) {
            const a = a0 + (i * TAU) / m[4], ex = m[0] + Math.cos(a) * m[2], ey = m[1] + Math.sin(a) * m[2];
            g.strokeStyle = 'rgba(35,31,42,.25)'; g.lineWidth = 9; g.beginPath(); g.moveTo(m[0] + 3, m[1] + 5); g.lineTo(ex + 3, ey + 5); g.stroke();
          }
          for (let i = 0; i < m[4]; i++) {
            const a = a0 + (i * TAU) / m[4], c = Math.cos(a), s = Math.sin(a), ex = m[0] + c * m[2], ey = m[1] + s * m[2];
            // the arm, with a sail along it
            g.strokeStyle = K; g.lineWidth = 9; g.beginPath(); g.moveTo(m[0], m[1]); g.lineTo(ex, ey); g.stroke();
            g.strokeStyle = PAL.woodD; g.lineWidth = 5; g.stroke();
            const s0 = 14, s1 = m[2] - 2, wv = 10;
            g.fillStyle = i % 2 ? PAL.paper : PAL.red; g.strokeStyle = K; g.lineWidth = 1.6;
            g.beginPath();
            g.moveTo(m[0] + c * s0 - s * 3, m[1] + s * s0 + c * 3);
            g.lineTo(m[0] + c * s1 - s * 3, m[1] + s * s1 + c * 3);
            g.lineTo(m[0] + c * s1 - s * wv, m[1] + s * s1 + c * wv);
            g.lineTo(m[0] + c * s0 - s * wv, m[1] + s * s0 + c * wv);
            g.closePath(); g.fill(); g.stroke();
          }
          g.fillStyle = PAL.wood; g.strokeStyle = K; g.lineWidth = 2; g.beginPath(); g.arc(m[0], m[1], 9, 0, TAU); g.fill(); g.stroke();
          g.fillStyle = PAL.red; g.beginPath(); g.arc(m[0], m[1], 4, 0, TAU); g.fill(); g.stroke();
        }
      }
      function drawBall() {
        if (!ball || ball.sunk || phase === 'water') return;
        const p = players[cur()];
        let r = R, x = ball.x, y = ball.y;
        if (phase === 'sink') { const f = Math.min(1, sinkT / 0.35); r = R * (1 - f * 0.75); x += (hd.cup[0] - x) * f; y += (hd.cup[1] - y) * f; if (f >= 1) { ball.sunk = true; return; } }
        if (trail.length > 1 && phase === 'roll') {
          g.lineCap = 'round';
          for (let i = 1; i < trail.length; i++) {
            g.strokeStyle = 'rgba(255,255,255,' + (i / trail.length) * 0.35 + ')'; g.lineWidth = (i / trail.length) * R * 1.4;
            g.beginPath(); g.moveTo(trail[i - 1][0], trail[i - 1][1]); g.lineTo(trail[i][0], trail[i][1]); g.stroke();
          }
        }
        g.fillStyle = 'rgba(35,31,42,.3)'; g.beginPath(); g.arc(x + 1.5, y + 2.5, r, 0, TAU); g.fill();
        g.fillStyle = p.color; g.strokeStyle = K; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(x - r * 0.35, y - r * 0.38, r * 0.32, 0, TAU); g.fill();
        // the ball marker: whose ball this is, in colour and with the first letter of the name
        if (N > 1 && phase === 'aim') {
          const my = y - 24;
          g.fillStyle = K; g.beginPath(); g.moveTo(x - 4, my + 8); g.lineTo(x + 4, my + 8); g.lineTo(x, my + 14); g.fill();
          g.fillStyle = p.color; g.strokeStyle = K; g.lineWidth = 2; g.beginPath(); g.arc(x, my, 10, 0, TAU); g.fill(); g.stroke();
          g.fillStyle = K; g.font = '800 11px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText((p.name || '?').trim().charAt(0).toUpperCase(), x, my + 0.5);
        }
      }
      function drawAim() {
        if (phase !== 'aim' || paused) return;
        const showing = drag || charging || kbAim;
        if (!showing) return;
        const ux = Math.cos(aim), uy = Math.sin(aim), p = power;
        // the slingshot band behind the ball
        if (drag && p > 0) {
          g.strokeStyle = 'rgba(35,31,42,.45)'; g.lineWidth = 3; g.lineCap = 'round';
          g.beginPath(); g.moveTo(ball.x, ball.y); g.lineTo(ball.x - ux * (12 + p * 36), ball.y - uy * (12 + p * 36)); g.stroke();
          g.fillStyle = PAL.paper; g.strokeStyle = K; g.lineWidth = 1.5; g.beginPath(); g.arc(ball.x - ux * (12 + p * 36), ball.y - uy * (12 + p * 36), 4, 0, TAU); g.fill(); g.stroke();
        }
        // dots in the direction of the putt: more and further for more power
        const col = p < 0.5 ? '#4E9F5E' : p < 0.8 ? PAL.yellow : PAL.red;
        const n = p > 0 ? 3 + Math.round(p * 11) : 5;
        for (let i = 1; i <= n; i++) {
          const d = 10 + i * 11, x = ball.x + ux * d, y = ball.y + uy * d;
          g.fillStyle = p > 0 ? col : 'rgba(255,255,255,.7)'; g.strokeStyle = K; g.lineWidth = 1.2;
          g.globalAlpha = p > 0 ? 1 - (i / (n + 2)) * 0.5 : 0.55;
          g.beginPath(); g.arc(x, y, p > 0 ? 3 : 2.2, 0, TAU); g.fill(); g.stroke();
        }
        g.globalAlpha = 1;
        const ex = ball.x + ux * (14 + (n + 1) * 11), ey = ball.y + uy * (14 + (n + 1) * 11);
        g.save(); g.translate(ex, ey); g.rotate(aim);
        g.fillStyle = p > 0 ? col : 'rgba(255,255,255,.8)'; g.strokeStyle = K; g.lineWidth = 1.6; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(8, 0); g.lineTo(-5, -7); g.lineTo(-2, 0); g.lineTo(-5, 7); g.closePath(); g.fill(); g.stroke();
        g.restore();
        if (p > 0) {
          const tx = Math.max(22, Math.min(W - 22, ex + ux * 18)), ty = Math.max(14, Math.min(H - 10, ey + uy * 18));
          g.font = '800 12px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
          g.lineWidth = 4; g.strokeStyle = K; g.strokeText(Math.round(p * 100) + '%', tx, ty);
          g.fillStyle = PAL.paper; g.fillText(Math.round(p * 100) + '%', tx, ty);
        }
      }
      function outlined(text, x, y, size, fill) {
        g.font = '800 ' + size + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        g.lineWidth = Math.max(3, size / 6); g.strokeStyle = K; g.strokeText(text, x, y);
        g.fillStyle = fill; g.fillText(text, x, y);
      }
      function drawText() {
        if (banner) {
          const a = Math.min(1, banner.t / 0.5, (2.6 - banner.t) / 0.25 + 0.2);
          g.save(); g.globalAlpha = Math.max(0, Math.min(1, a));
          g.fillStyle = 'rgba(35,31,42,.55)'; g.beginPath(); g.roundRect(30, 10, W - 60, 56, 14); g.fill();
          let tx = W / 2;
          if (banner.col) { g.fillStyle = banner.col; g.strokeStyle = PAL.paper; g.lineWidth = 2; g.beginPath(); g.arc(52, 38, 9, 0, TAU); g.fill(); g.stroke(); tx += 8; }
          outlined(banner.title, tx, 30, 17, PAL.paper);
          g.font = '600 12px system-ui, sans-serif'; g.fillStyle = 'rgba(251,246,234,.85)'; g.fillText(banner.sub, tx, 52);
          g.restore();
        }
        if (N > 1 && !banner) {
          // together there is no bar: the hole and its par in a tag in the corner
          const tag = T('Hole ' + (hi + 1) + '/' + holes.length + ' · Par ' + hd.par, 'Baan ' + (hi + 1) + '/' + holes.length + ' · Par ' + hd.par);
          g.font = '700 11px system-ui, sans-serif';
          const tw = g.measureText(tag).width + 16;
          g.fillStyle = 'rgba(35,31,42,.6)'; g.beginPath(); g.roundRect(6, 6, tw, 20, 10); g.fill();
          g.fillStyle = PAL.paper; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(tag, 14, 16.5);
        }
        for (const p of pops) {
          const a = Math.min(1, (1.8 - p.t) / 0.4), rise = calm ? 0 : p.t * 14, s = calm ? 1 : Math.min(1, 0.6 + p.t * 4);
          g.save(); g.globalAlpha = Math.max(0, a);
          g.translate(W / 2, H * 0.4 - rise); g.scale(s, s);
          outlined(p.text, 0, 0, p.big ? 34 : 24, p.big ? PAL.yellow : PAL.paper);
          if (p.sub) outlined(p.sub, 0, p.big ? 30 : 24, 13, PAL.paper);
          g.restore();
        }
      }
      function draw() {
        if (!wd) return;
        if (off) g.drawImage(off, 0, 0, W, H);
        drawWater(tm);
        drawSand();
        drawSlopes(tm);
        drawCup();
        drawTunnels(tm);
        drawWalls();
        drawGates(tm);
        drawBumpers();
        drawBall();
        drawMovers(tm);
        drawFlag();
        drawAim();
        for (const p of parts) {
          const a = Math.max(0, p.life / p.max);
          if (p.ring) { g.strokeStyle = 'rgba(154,211,245,' + a + ')'; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, p.r + (1 - a) * 22, 0, TAU); g.stroke(); continue; }
          g.fillStyle = p.col; g.globalAlpha = a;
          if (p.sq) g.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); else { g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); }
          g.globalAlpha = 1;
        }
        drawText();
      }

      startHole();
      draw();
    },
  });
})(window.App);
