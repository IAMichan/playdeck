/* Bounce Shot: a puzzle shooter. Drag to aim a rubber ball from the cardboard cannon at the bottom; the dotted line shows
   the way to the first bounce. The ball ricochets off steel, smashes through wooden planks and knocks over every
   cardboard robot it touches. A broken plank drops what stood on it: robots fall, crates fall and squash the robots
   below. Knock over every robot within the shots you have.
   Every stage is generated from a seed and proved before you see it: the generator fires its own shots through the
   real simulation and puts the robots on their paths, so there is always a solution in that many shots. */
(function (App) {
  'use strict';
  const T = App.T;
  const W = 360, H = 540, K = '#231F2A';
  const R = 5, V = 760, STEP = 1 / 120, GRAV = 1500, FLOOR = 520, WALL = 10, RR = 15, CR = 28;
  const AMIN = -Math.PI + 0.16, AMAX = -0.16, STAGES = 5;
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'speed', name: T('Ball speed', 'Snelheid van de bal'), min: 400, max: 1200, step: 20, def: V, fmt: pct(V) },
    { key: 'spare', name: T('Spare shots', 'Reserveschoten'), desc: T('Shots you get on top of the fewest a stage needs.', 'Schoten die je krijgt bovenop het minste dat een ronde nodig heeft.'), min: 0, max: 4, step: 1, def: 1, restart: true },
    { key: 'preview', name: T('Aim line', 'Richtlijn'), desc: T('How far the dotted line goes after the first bounce.', 'Hoe ver de stippellijn doorloopt na de eerste stuiter.'), min: 0, max: 300, step: 10, def: 70 },
    { key: 'grav', name: T('Crate gravity', 'Zwaartekracht van de kisten'), min: 800, max: 2600, step: 50, def: GRAV, fmt: pct(GRAV) },
  ];

  /* ---------- levels: 40 in four worlds, then endless ----------
     sol: shots the generator uses, rob: robots wanted, wood/crate/diag: which parts appear. */
  const WORLD_OPTS = [
    (i) => ({ sol: i < 6 ? 1 : 2, rob: 2 + Math.floor(i / 3), wood: 0, crate: 0, diag: 0 }),
    (i) => ({ sol: i < 4 ? 1 : 2, rob: 3 + Math.floor(i / 4), wood: 1, crate: 0, diag: 0 }),
    (i) => ({ sol: i < 5 ? 2 : 3, rob: 3 + Math.floor(i / 3), wood: 1, crate: 1, diag: 0 }),
    (i) => ({ sol: i < 3 ? 2 : 3, rob: 4 + Math.floor(i / 3), wood: 1, crate: 1, diag: 1 }),
  ];
  function bsLevel(n) {
    let o;
    if (n <= 40) { const w = Math.floor((n - 1) / 10), i = (n - 1) % 10; o = WORLD_OPTS[w](i); }
    else { const k = n - 40; o = { sol: 2 + (k % 3 === 0 ? 1 : 0) + (k % 7 === 0 ? 1 : 0), rob: Math.round(App.levels.grow(k, 5, 9, 25)), wood: 1, crate: 1, diag: k % 2 }; }
    o.seed = n * 7919 + 17;
    const goal = T('Knock over every robot · ' + o.sol + (o.sol === 1 ? ' shot does it' : ' shots do it'), 'Gooi elke robot om · het kan in ' + o.sol + (o.sol === 1 ? ' schot' : ' schoten'));
    return {
      options: o,
      goal,
      stars: (r) => { if (!r.win) return 0; const d = r.data || {}, par = d.par || o.sol; return d.shots <= par ? 3 : d.shots <= par + 1 ? 2 : 1; },
      starsText: T('Stars: 3★ in the fewest shots · 2★ with one more', 'Sterren: 3★ in het minste aantal schoten · 2★ met één meer'),
    };
  }
  function stageOpts(s) {
    return { sol: s <= 2 ? 1 : s <= 4 ? 2 : 3, rob: 2 + s, wood: s >= 2 ? 1 : 0, crate: s >= 3 ? 1 : 0, diag: s >= 4 ? 1 : 0 };
  }

  /* ---------- geometry ---------- */
  const rectPoly = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  function edgesOf(poly) {
    let cx = 0, cy = 0;
    for (const p of poly) { cx += p[0] / poly.length; cy += p[1] / poly.length; }
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], ex = b[0] - a[0], ey = b[1] - a[1], len = Math.hypot(ex, ey);
      let nx = ey / len, ny = -ex / len;
      if (nx * ((a[0] + b[0]) / 2 - cx) + ny * ((a[1] + b[1]) / 2 - cy) < 0) { nx = -nx; ny = -ny; }
      // the edge pushed out by the ball's radius and stretched a radius at each end
      const ux = ex / len, uy = ey / len;
      out.push({ ax: a[0] + nx * R - ux * R, ay: a[1] + ny * R - uy * R, ux, uy, len: len + 2 * R, nx, ny });
    }
    return out;
  }
  function makeWall(x, y, w, h, kind) { const poly = rectPoly(x, y, w, h); return { x, y, w, h, kind, poly, edges: edgesOf(poly), broken: false }; }
  function makeDiag(cx, cy, len, ang) {
    const c = Math.cos(ang), s = Math.sin(ang), hw = len / 2, ht = 5;
    const poly = [[-hw, -ht], [hw, -ht], [hw, ht], [-hw, ht]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
    const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, kind: 'diag', poly, edges: edgesOf(poly), broken: false, cx, cy, len, ang };
  }
  const overlap = (a, b, m) => a.x < b.x + b.w + m && a.x + a.w + m > b.x && a.y < b.y + b.h + m && a.y + a.h + m > b.y;

  /* ---------- the world: walls, crates, robots and one ball at a time ---------- */
  function newWorld(L) {
    const walls = [makeWall(0, 0, WALL, H, 'frame'), makeWall(W - WALL, 0, WALL, H, 'frame'), makeWall(0, 0, W, WALL, 'frame'), makeWall(0, FLOOR, W, H - FLOOR, 'floor')];
    for (const w of L.walls) walls.push(w.kind === 'diag' ? makeDiag(w.cx, w.cy, w.len, w.ang) : makeWall(w.x, w.y, w.w, w.h, w.kind));
    const at = (i) => (i == null ? null : walls[i + 4]);
    const crates = L.crates.map((c) => ({ x: c.x, y: c.y, vy: 0, on: at(c.on), falling: false, onCrate: null }));
    const robots = L.robots.map((r) => ({ x: r.x, y: r.y, on: at(r.on), knocked: false, kt: 0, vy: 0, by: null, bounces: 0 }));
    return { walls, crates, robots, gun: { x: L.gx, y: FLOOR - 16 }, ball: null, events: [] };
  }
  const muzzle = (wd, a) => [wd.gun.x + Math.cos(a) * 24, wd.gun.y + Math.sin(a) * 24];
  function solids(wd) {
    const out = [];
    for (const w of wd.walls) if (!w.broken) out.push([w.edges, w]);
    for (const c of wd.crates) out.push([edgesOf(rectPoly(c.x, c.y, CR, CR)), c]);
    return out;
  }
  function cast(px, py, dx, dy, max, list) {
    let best = max, hit = null;
    for (const [edges, obj] of list) {
      for (const e of edges) {
        const den = dx * e.nx + dy * e.ny;
        if (den >= -1e-6) continue;
        const t = ((e.ax - px) * e.nx + (e.ay - py) * e.ny) / den;
        if (t < -0.01 || t > best) continue;
        const qx = px + dx * t, qy = py + dy * t, s = (qx - e.ax) * e.ux + (qy - e.ay) * e.uy;
        if (s < 0 || s > e.len) continue;
        best = Math.max(0, t); hit = { t: best, nx: e.nx, ny: e.ny, obj };
      }
    }
    return hit;
  }
  function segCircle(ax, ay, bx, by, cx, cy, r) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    const k = Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / l2));
    return Math.hypot(ax + dx * k - cx, ay + dy * k - cy) <= r;
  }
  function knock(wd, rb, by, bounces) { if (rb.knocked) return; rb.knocked = true; rb.by = by; rb.bounces = bounces || 0; wd.events.push(['robot', rb]); }
  function breakWall(wd, w) { if (w.broken) return; w.broken = true; wd.events.push(['wood', w]); }
  function fire(wd, a, speed, maxB) {
    const [x, y] = muzzle(wd, a);
    wd.ball = { x, y, dx: Math.cos(a), dy: Math.sin(a), b: 0, maxB, len: 0, v: speed, trail: [[x, y]] };
  }
  /* one step of everything: the ball (with every bounce inside the step), falling crates, falling robots */
  function step(wd, dt, grav) {
    const b = wd.ball;
    if (b) {
      let rem = b.v * dt, guard = 0;
      const list = solids(wd);
      while (rem > 0 && wd.ball && guard++ < 12) {
        const hit = cast(b.x, b.y, b.dx, b.dy, rem, list);
        const t = hit ? hit.t : rem, nx = b.x + b.dx * t, ny = b.y + b.dy * t;
        for (const rb of wd.robots) if (!rb.knocked && segCircle(b.x, b.y, nx, ny, rb.x, rb.y, RR + R)) knock(wd, rb, 'ball', b.b);
        b.x = nx; b.y = ny; rem -= t; b.len += t;
        if (!hit) break;
        if (hit.obj.kind === 'wood') { breakWall(wd, hit.obj); const i = list.findIndex((s) => s[1] === hit.obj); if (i >= 0) list.splice(i, 1); b.x += b.dx * 0.5; b.y += b.dy * 0.5; continue; }
        const d = b.dx * hit.nx + b.dy * hit.ny;
        b.dx -= 2 * d * hit.nx; b.dy -= 2 * d * hit.ny;
        b.x += hit.nx * 0.05; b.y += hit.ny * 0.05;
        b.b++; b.trail.push([b.x, b.y]);
        wd.events.push(['bounce', hit.obj]);
        if (b.b > b.maxB) { wd.ball = null; break; }
      }
      if (wd.ball && b.len > 4200) wd.ball = null;
      if (wd.ball) { if (b.trail.length > 40) b.trail.shift(); }
    }
    // crates: a crate falls when what it stands on is gone
    for (const c of wd.crates) {
      if (!c.falling && ((c.on && c.on.broken) || (c.onCrate && c.onCrate.falling))) { c.falling = true; c.on = null; c.onCrate = null; }
      if (!c.falling) continue;
      const y0 = c.y + CR;
      c.vy += grav * dt; c.y += c.vy * dt;
      const y1 = c.y + CR;
      for (const rb of wd.robots) if (!rb.knocked && c.vy > 60 && rb.x > c.x - RR && rb.x < c.x + CR + RR && rb.y + RR > c.y && rb.y - RR < y1) knock(wd, rb, 'crate', 0);
      let land = null, top = Infinity;
      for (const w of wd.walls) {
        if (w.broken || w.kind === 'frame' || c.x + CR <= w.x + 1 || c.x >= w.x + w.w - 1) continue;
        if (y0 <= w.y + 1 && y1 >= w.y && w.y < top) { land = w; top = w.y; }
      }
      for (const o of wd.crates) {
        if (o === c || o.falling || c.x + CR <= o.x + 1 || c.x >= o.x + CR - 1) continue;
        if (y0 <= o.y + 1 && y1 >= o.y && o.y < top) { land = o; top = o.y; }
      }
      if (land) {
        if (land.kind === 'wood' && c.vy > 520) { breakWall(wd, land); continue; }
        c.y = top - CR; c.vy = 0; c.falling = false;
        if (land.kind) c.on = land; else c.onCrate = land;
        wd.events.push(['thud', c]);
      }
    }
    for (const rb of wd.robots) {
      if (!rb.knocked && rb.on && rb.on.broken) knock(wd, rb, 'fall', 0);
      if (rb.knocked) {
        rb.kt += dt;
        if (rb.on && rb.on.broken) { rb.vy += grav * dt; rb.y += rb.vy * dt; if (rb.y > FLOOR - RR * 0.6) { rb.y = FLOOR - RR * 0.6; rb.vy = 0; rb.on = null; } }
      }
    }
  }
  const busy = (wd) => !!wd.ball || wd.crates.some((c) => c.falling) || wd.robots.some((r) => r.knocked && r.on && r.on.broken && r.vy > 0);
  /* fires one shot and runs the world until everything is still (the generator and the tests use this) */
  let spent = 0; // steps the generator used: it gives up (deterministically) after a budget
  function settle(wd, a, speed, grav, maxB) {
    fire(wd, a, speed, maxB);
    let i = 0;
    for (; i < 2400 && busy(wd); i++) step(wd, STEP, grav);
    wd.ball = null;
    for (let j = 0; j < 600 && busy(wd); j++, i++) step(wd, STEP, grav);
    wd.events.length = 0;
    spent += i;
  }

  /* ---------- the generator ---------- */
  const MAXB = 6;
  function surfaceBelow(L, x, y) {
    // the highest top (shelf or floor) under x, at or below y
    let best = { top: FLOOR, on: null };
    L.walls.forEach((w, i) => { if (w.kind !== 'diag' && x > w.x + 9 && x < w.x + w.w - 9 && w.y >= y && w.y < best.top) best = { top: w.y, on: i }; });
    return best;
  }
  function freeSpot(L, x, y, r) {
    const box = { x: x - r, y: y - r - 10, w: 2 * r, h: 2 * r + 6 };
    if (x < WALL + r + 2 || x > W - WALL - r - 2 || y < WALL + r + 4) return false;
    for (const w of L.walls) if (overlap(box, w, 2)) return false;
    for (const c of L.crates) if (overlap(box, { x: c.x, y: c.y, w: CR, h: CR }, 4)) return false;
    for (const o of L.robots) if (Math.hypot(o.x - x, o.y - y) < 2 * RR + 8) return false;
    if (Math.hypot(L.gx - x, FLOOR - 16 - y) < 70) return false;
    return true;
  }
  function layout(r, o) {
    const L = { gx: 60 + r.int(240), walls: [], crates: [], robots: [] };
    const gunBox = { x: L.gx - 50, y: FLOOR - 90, w: 100, h: 90 };
    const fits = (b) => !overlap(b, gunBox, 0) && L.walls.every((w) => !overlap(b, w, 26));
    const shelves = 2 + r.int(3);
    for (let i = 0, tries = 0; i < shelves && tries < 60; tries++) {
      const w = 60 + r.int(80), x = WALL + 6 + r.int(W - 2 * WALL - 12 - w), y = 90 + r.int(320);
      const s = { x, y, w, h: 12, kind: o.wood && r.next() < 0.45 ? 'wood' : 'steel' };
      if (fits(s)) { L.walls.push(s); i++; }
    }
    const pillars = r.int(3);
    for (let i = 0, tries = 0; i < pillars && tries < 40; tries++) {
      const hh = 60 + r.int(100), x = 40 + r.int(W - 92), y = 70 + r.int(330 - hh);
      const s = { x, y, w: 12, h: hh, kind: 'steel' };
      if (fits(s)) { L.walls.push(s); i++; }
    }
    if (o.diag) {
      const n = 1 + r.int(2);
      for (let i = 0, tries = 0; i < n && tries < 40; tries++) {
        const cx = 50 + r.int(W - 100), cy = 80 + r.int(330), ang = r.next() < 0.5 ? Math.PI / 4 : -Math.PI / 4;
        const d = makeDiag(cx, cy, 64, ang);
        if (fits(d)) { L.walls.push({ kind: 'diag', cx, cy, len: 64, ang, x: d.x, y: d.y, w: d.w, h: d.h }); i++; }
      }
    }
    return L;
  }
  function genStage(seed, o, speed) {
    spent = 0;
    const fast = speed * 3; // the generator traces at triple speed: the same lines in fewer steps
    for (let attempt = 0; attempt < 50 && spent < 250000; attempt++) {
      const r = App.makeRng(seed + attempt * 977);
      const L = layout(r, o);
      const angles = [];
      for (let j = 0; j < o.sol; j++) {
        const want = Math.max(1, Math.ceil((o.rob - L.robots.length) / (o.sol - j)));
        let done = false;
        for (let tries = 0; tries < 30 && !done && spent < 250000; tries++) {
          const a = AMIN + r.next() * (AMAX - AMIN);
          // trace the ball through the world as the earlier shots left it
          const probe = newWorld(L);
          for (const pa of angles) settle(probe, pa, fast, GRAV, MAXB);
          fire(probe, a, fast, MAXB);
          const path = [], broke = [];
          for (let i = 0; i < 2400 && probe.ball; i++) {
            step(probe, STEP, GRAV);
            for (const ev of probe.events) if (ev[0] === 'wood') broke.push(probe.walls.indexOf(ev[1]) - 4);
            probe.events.length = 0;
            if (probe.ball) path.push([probe.ball.x, probe.ball.y, probe.ball.b]);
            spent++;
          }
          const spots = [];
          const minB = o.sol === 1 || j > 0 ? 1 : 0;
          for (let i = path.length - 1; i >= 0 && spots.length < want; i -= 1) {
            const [px, py, pb] = path[i];
            if (pb < minB) continue;
            const s = surfaceBelow(L, px, py);
            const cy = s.top - RR - 1;
            if (Math.abs(cy - py) > 9) continue;
            if (s.on != null && broke.includes(s.on)) continue; // it would be standing on a plank this shot breaks
            if (!freeSpot(L, px, cy, RR) || spots.some((q) => Math.hypot(q.x - px, q.y - cy) < 60)) continue;
            spots.push({ x: Math.round(px), y: Math.round(cy), on: s.on });
          }
          // a crate on a plank this shot breaks, with a robot under it
          if (o.crate && broke.length && L.robots.length + spots.length < o.rob) {
            const wi = broke[0], w = L.walls[wi];
            if (w && w.kind === 'wood') {
              const cx = Math.round(w.x + 6 + r.next() * Math.max(1, w.w - CR - 12)), c = { x: cx, y: w.y - CR, on: wi };
              const below = surfaceBelow(L, cx + CR / 2, w.y + w.h + 2), ry = below.top - RR - 1;
              if (L.crates.every((q) => !overlap({ x: c.x, y: c.y, w: CR, h: CR }, { x: q.x, y: q.y, w: CR, h: CR }, 2)) && freeSpot(L, cx + CR / 2, ry, RR)) {
                L.crates.push(c);
                spots.push({ x: cx + CR / 2, y: ry, on: below.on });
              }
            }
          }
          if (spots.length) { L.robots.push(...spots); angles.push(a); done = true; }
        }
      }
      const need = attempt < 25 ? Math.min(o.rob, 3 * o.sol) : attempt < 40 ? Math.min(o.rob, 2 * o.sol) : 1;
      if (L.robots.length < need || !angles.length) continue;
      // a crate or two to stand in the way
      if (o.crate) for (let i = 0; i < 2; i++) {
        const sh = L.walls.filter((w) => w.kind === 'steel' && w.h === 12 && w.w >= CR + 10);
        if (!sh.length) break;
        const w = sh[r.int(sh.length)], c = { x: Math.round(w.x + 4 + r.next() * (w.w - CR - 8)), y: w.y - CR, on: L.walls.indexOf(w) };
        if (freeSpot(L, c.x + CR / 2, c.y + CR / 2, CR / 2 + 2)) L.crates.push(c);
      }
      // prove it: play the found shots through the real simulation
      const wd = newWorld(L);
      let par = 0;
      for (const a of angles) { if (wd.robots.every((q) => q.knocked)) break; settle(wd, a, speed, GRAV, MAXB); par++; }
      if (wd.robots.every((q) => q.knocked)) return Object.assign(L, { angles, par });
    }
    // fallback: one robot on the floor, reached over the ceiling
    const L = { gx: 90, walls: [], crates: [], robots: [{ x: 270, y: FLOOR - RR - 1, on: null }] };
    const ty = 2 * (WALL + R) - (FLOOR - RR - 1), a = Math.atan2(ty - (FLOOR - 16), 270 - 90);
    return Object.assign(L, { angles: [a], par: 1 });
  }

  const css = `
  .bs-wrap { max-width: min(440px, calc((100vh - 300px) * ${W} / ${H} + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px;
    background: var(--p-wood); box-shadow: 0 4px 0 var(--bs-sh); --bs-sh: var(--ill-shadow); cursor: crosshair; user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .bs-wrap { --bs-sh: rgba(0, 0, 0, .6); }
  .bs-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .bs-wrap .overlay { inset: 8px; border-radius: 10px; background: rgba(35, 31, 42, .25); backdrop-filter: none; }
  .bs-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; max-width: 84%; }
  .bs-wrap .overlay p { color: #5b5560; }
  .bs-hint { font-size: 13px; color: var(--muted); text-align: center; max-width: 440px; }
  `;

  const ART = '<g stroke-linejoin="round" stroke-linecap="round">' +
    '<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" stroke="#231F2A" stroke-width="2"/>' +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)" stroke="none"/>' +
    '<ellipse cx="24" cy="42" rx="15" ry="2.6" fill="rgba(35,31,42,.24)" stroke="none"/>' +
    '<path d="M7 12l9 14 10-16" fill="none" stroke="#FBF6EA" stroke-width="1.6" stroke-dasharray="1.5 3"/>' +
    '<circle cx="26" cy="10" r="3.2" fill="#F2C641" stroke="#231F2A" stroke-width="1.6"/>' +
    '<path d="M24 16v-3" stroke="#231F2A" stroke-width="1.6"/><circle cx="24" cy="12.4" r="1.6" fill="#D6453D" stroke="#231F2A" stroke-width="1.2"/>' +
    '<rect x="13" y="19.5" width="22" height="20" rx="3" fill="#A8743F" stroke="none"/>' +
    '<rect x="13" y="16.5" width="22" height="20" rx="3" fill="#E2B57A" stroke="#231F2A" stroke-width="2"/>' +
    '<path d="M13 22h22" stroke="#C99558" stroke-width="2.4"/>' +
    '<rect x="16.5" y="24.5" width="15" height="8" rx="2" fill="#2B3E66" stroke="#231F2A" stroke-width="1.5"/>' +
    '<circle cx="20.5" cy="28.5" r="1.6" fill="#9FE3F2" stroke="none"/><circle cx="27.5" cy="28.5" r="1.6" fill="#9FE3F2" stroke="none"/>' +
    '<path d="M16 19.5l5-1.5" stroke="rgba(255,255,255,.7)" stroke-width="1.6"/>' +
    '<rect x="15.5" y="36.5" width="5" height="4" rx="1" fill="#6E513A" stroke="#231F2A" stroke-width="1.5"/><rect x="27.5" y="36.5" width="5" height="4" rx="1" fill="#6E513A" stroke="#231F2A" stroke-width="1.5"/></g>';

  App.register({
    id: 'bounce-shot',
    name: T('Bounce Shot', 'Kaatsschot'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-16',
    badge: T('New', 'Nieuw'),
    desc: T('Aim one bouncing shot off the walls to knock over every cardboard robot, with as few shots as you can.', 'Laat één schot via de muren stuiteren en gooi elke kartonnen robot om, met zo min mogelijk schoten.'),
    tags: 'ricochet bounce stuiteren kaatsen shoot schieten aim richten puzzle puzzel robot cardboard karton crate kist physics',
    icon: '<path d="M5 20l5-12 6 9 4-11"/><circle cx="20" cy="5" r="2"/><path d="M3 21h6"/>',
    art: ART,
    score: { unit: 'points', better: 'max' },
    daily: true,
    css,
    tune: TUNE,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + v : null; },
    controls: [
      { keys: ['Left', 'Right'], pad: 'dpad', touch: T('Drag anywhere', 'Sleep ergens'), do: T('Aim (hold Shift for fine aiming)', 'Richten (houd Shift vast om fijn te richten)') },
      { keys: ['Space', 'Enter'], pad: 'A', touch: T('Let go', 'Loslaten'), do: T('Shoot', 'Schieten') },
    ],
    help: T(`<p>Knock over every cardboard robot. <b>Drag</b> anywhere to aim the cannon and <b>let go</b> to shoot; the dotted line shows the way to the first bounce. Drag back onto the cannon to cancel.</p>
      <ul><li>The ball bounces off <b>steel</b> and the frame up to six times and knocks over every robot it touches on the way.</li><li><b>Wooden planks</b> break when the ball hits them: what stood on them falls. A falling <b>crate</b> squashes the robots under it.</li><li>The <b>diagonal plates</b> send the ball around corners.</li><li>You have a few shots per stage. Clear a stage with shots to spare for bonus points, and trick shots after two bounces score extra.</li></ul>
      <p><b>Solo</b> and the daily challenge are five stages in a row; run out of shots and the run ends. Every stage can be done in the number of shots the goal says. In the <b>levels</b> you get stars for using as few shots as possible.</p>`,
    `<p>Gooi elke kartonnen robot om. <b>Sleep</b> ergens om het kanon te richten en <b>laat los</b> om te schieten; de stippellijn toont de weg tot de eerste stuiter. Sleep terug naar het kanon om te annuleren.</p>
      <ul><li>De bal stuitert tot zes keer tegen <b>staal</b> en de rand en gooit elke robot om die hij onderweg raakt.</li><li><b>Houten planken</b> breken als de bal ze raakt: wat erop stond valt. Een vallende <b>kist</b> plet de robots eronder.</li><li>De <b>schuine platen</b> sturen de bal de hoek om.</li><li>Je hebt een paar schoten per ronde. Haal een ronde met schoten over voor bonuspunten, en trickshots na twee stuiters leveren extra op.</li></ul>
      <p><b>Solo</b> en de dagelijkse uitdaging zijn vijf rondes achter elkaar; zijn je schoten op, dan is de run voorbij. Elke ronde kan in het aantal schoten dat het doel noemt. In de <b>levels</b> krijg je sterren voor zo min mogelijk schoten.</p>`),
    tutorial: {
      seed: 3,
      steps: [
        { target: '.bs-wrap canvas', text: T('Drag anywhere to aim the cannon. The dotted line shows the first bounce.', 'Sleep ergens om het kanon te richten. De stippellijn toont de eerste stuiter.'), waitFor: 'aim' },
        { target: '.bs-wrap canvas', text: T('Let go to shoot. Knock over every cardboard robot.', 'Laat los om te schieten. Gooi elke kartonnen robot om.'), waitFor: 'shot' },
        { target: '.g-bar', text: T('Keep an eye on your shots. Fewer shots means more points.', 'Let op je schoten. Hoe minder schoten, hoe meer punten.') },
      ],
    },
    levels: {
      count: 40,
      get: bsLevel,
      endless: (k, n) => bsLevel(n),
      worlds: [[T('Cardboard Town', 'Kartonstad'), 1], [T('Plank Yard', 'Plankenwerf'), 11], [T('Crate Hill', 'Kistenheuvel'), 21], [T('Mirror Works', 'Spiegelfabriek'), 31]],
    },
    achievements: [
      { id: 'run', name: T('Robot recycler', 'Robotrecycler'), desc: T('Clear all five stages of a run.', 'Haal alle vijf rondes van een run.'), icon: 'trophy', test: (e) => e.mode !== 'level' && e.win },
      { id: 'trick', name: T('Trick shot', 'Trickshot'), desc: T('Knock over a robot after four bounces.', 'Gooi een robot om na vier stuiters.'), icon: 'bolt', test: (e) => !!(e.data && e.data.maxB >= 4) },
      { id: 'multi', name: T('Strike', 'Strike'), desc: T('Knock over four robots with one shot.', 'Gooi vier robots om met één schot.'), icon: 'starFill', test: (e) => !!(e.data && e.data.multi >= 4) },
      { id: 'crush', name: T('Special delivery', 'Speciale levering'), desc: T('Squash a robot with a crate.', 'Plet een robot met een kist.'), icon: 'crown', test: (e) => !!(e.data && e.data.crushed >= 1) },
    ],

    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const LO = lvl ? Object.assign(bsLevel(ctx.session.level || 1).options, ctx.session.options || {}) : null;
      const best = lvl ? 0 : ctx.best('score') || 0;
      const items = [{ key: 's', label: T('Points', 'Punten'), value: 0, hl: true }, { key: 'h', label: T('Shots', 'Schoten'), value: 0 }, { key: 'r', label: T('Robots', 'Robots'), value: 0 }];
      items.push(lvl ? { key: 'p', label: T('Fewest', 'Minste'), value: 0 } : { key: 'g', label: T('Stage', 'Ronde'), value: '1/' + STAGES });
      const bar = ctx.bar(items);
      root.appendChild(bar);
      const { wrap, cv, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('bs-wrap');
      cv.setAttribute('aria-label', T('The workshop with the cannon and the cardboard robots. Drag to aim, let go to shoot.', 'De werkplaats met het kanon en de kartonnen robots. Sleep om te richten, laat los om te schieten.'));
      const touch = matchMedia('(pointer: coarse)').matches;
      root.appendChild(h('div', { class: 'bs-hint' }, touch
        ? T('Drag to aim · let go to shoot · drag back to the cannon to cancel', 'Sleep om te richten · laat los om te schieten · sleep terug naar het kanon om te annuleren')
        : T('Drag to aim and let go · or Left/Right and Space', 'Sleep om te richten en laat los · of links/rechts en spatie')));
      const calm = App.reducedMotion();
      const fx = App.makeRng(ctx.rng.int(2 ** 30));
      const seeds = Array.from({ length: STAGES }, () => ctx.rng.int(2 ** 30));

      let stage = 0, L = null, wd = null, shotsLeft = 0, shots = 0, totalShots = 0, points = 0, state = 'aim', aimA = -Math.PI / 2 - 0.35;
      let maxB = 0, multi = 0, crushed = 0, shotHits = 0, banner = null, idle = 0, over = false;
      const parts = [], pops = [];
      function loadStage() {
        const o = lvl ? LO : stageOpts(stage + 1);
        L = genStage(lvl ? +LO.seed : seeds[stage], o, V);
        wd = newWorld(L);
        shots = 0;
        shotsLeft = L.par + (lvl ? Math.max(1, ctx.tune('spare')) : ctx.tune('spare'));
        if (shotsLeft < L.par) shotsLeft = L.par;
        state = 'aim';
        banner = { text: lvl ? T('Level ' + (ctx.session.level || 1), 'Level ' + (ctx.session.level || 1)) : T('Stage ' + (stage + 1), 'Ronde ' + (stage + 1)), sub: T(L.par === 1 ? 'Can be done in 1 shot' : 'Can be done in ' + L.par + ' shots', L.par === 1 ? 'Kan in 1 schot' : 'Kan in ' + L.par + ' schoten'), t: 1.6 };
        sync();
      }
      function sync() {
        bar.set('s', points); bar.set('h', shotsLeft); bar.set('r', wd.robots.filter((r) => !r.knocked).length);
        if (lvl) bar.set('p', L.par); else bar.set('g', stage + 1 + '/' + STAGES);
        ctx.live(points);
      }
      loadStage();

      /* ---------- aiming and shooting ---------- */
      const clampA = (a) => Math.max(AMIN, Math.min(AMAX, a));
      let drag = null;
      function shoot() {
        if (state !== 'aim' || shotsLeft <= 0 || over) return;
        state = 'fly'; shotsLeft--; shots++; totalShots++; shotHits = 0; idle = 0;
        fire(wd, aimA, ctx.tune('speed'), MAXB);
        ctx.tone(260, 0.09, 'square', 0.04); ctx.tone(520, 0.05, 'triangle', 0.04);
        ctx.tutorialStep('shot');
        sync();
      }
      ctx.on(cv, 'pointerdown', (e) => {
        e.preventDefault();
        if (state !== 'aim') return;
        try { cv.setPointerCapture(e.pointerId); } catch (_e) { /* not supported */ }
        const p = pt(e);
        drag = { id: e.pointerId };
        aimAt(p);
      });
      function aimAt(p) {
        const dx = p.x - wd.gun.x, dy = p.y - wd.gun.y;
        if (Math.hypot(dx, dy) < 26) { if (drag) drag.cancel = true; return; }
        if (drag) drag.cancel = false;
        aimA = clampA(Math.atan2(Math.min(dy, -1), dx));
        ctx.tutorialStep('aim');
      }
      ctx.on(cv, 'pointermove', (e) => { if (drag && e.pointerId === drag.id) aimAt(pt(e)); });
      const up = (e) => { if (!drag || e.pointerId !== drag.id) return; const c = drag.cancel; drag = null; if (!c && e.type === 'pointerup') shoot(); };
      ctx.on(cv, 'pointerup', up);
      ctx.on(cv, 'pointercancel', up);
      const keys = ctx.input ? ctx.input.buttons({ left: ['ArrowLeft', 'a'], right: ['ArrowRight', 'd'], fire: [' ', 'Enter'] }) : null;
      let shift = false;
      ctx.on(window, 'keydown', (e) => { shift = e.shiftKey; });
      ctx.on(window, 'keyup', (e) => { shift = e.shiftKey; });

      /* ---------- the stage, shot by shot ---------- */
      function endRun(win) {
        if (over) return;
        over = true; state = 'over';
        if (!lvl) ctx.setBest('score', points, 'max');
        const data = { shots: lvl ? shots : totalShots, par: L.par, maxB, multi, crushed, stage: stage + 1 };
        if (win) { ctx.sfx.good(); ctx.vibrate(20); } else ctx.sfx.bad();
        ctx.timeout(() => ctx.finish({
          win, score: points, data,
          title: !lvl && best && points > best ? T('New best', 'Nieuw record') : win ? (lvl ? T('Level cleared', 'Level gehaald') : T('All robots down', 'Alle robots om')) : T('Out of shots', 'Geen schoten meer'),
          text: lvl ? T(shots === 1 ? 'In 1 shot (fewest: ' + L.par + ').' : 'In ' + shots + ' shots (fewest: ' + L.par + ').', shots === 1 ? 'In 1 schot (minste: ' + L.par + ').' : 'In ' + shots + ' schoten (minste: ' + L.par + ').')
            : win ? T('Five stages in ' + totalShots + ' shots.', 'Vijf rondes in ' + totalShots + ' schoten.') : T('You reached stage ' + (stage + 1) + '.', 'Je haalde ronde ' + (stage + 1) + '.'),
          stats: [[T('Points', 'Punten'), points], [T('Shots', 'Schoten'), lvl ? shots : totalShots], lvl ? [T('Fewest', 'Minste'), L.par] : [T('Stage', 'Ronde'), stage + 1 + '/' + STAGES]],
        }), 900);
      }
      function resolved() {
        const left = wd.robots.filter((r) => !r.knocked).length;
        multi = Math.max(multi, shotHits);
        if (!left) {
          const bonus = 200 + shotsLeft * 250;
          points += bonus;
          pops.push({ x: W / 2, y: H / 2 - 40, text: '+' + bonus, t: 1.2, col: '#F2C641' });
          ctx.sfx.good();
          sync();
          if (lvl || stage + 1 >= STAGES) { endRun(true); return; }
          state = 'clear';
          ctx.timeout(() => { stage++; loadStage(); }, 1300);
          return;
        }
        if (shotsLeft <= 0) { endRun(false); return; }
        state = 'aim';
        sync();
      }
      function onEvents() {
        for (const [k, o] of wd.events) {
          if (k === 'robot') {
            shotHits++;
            const trick = o.by === 'ball' && o.bounces >= 2, add = 100 + (trick ? 50 : 0) + (o.by === 'crate' ? 50 : 0);
            points += add; maxB = Math.max(maxB, o.by === 'ball' ? o.bounces : 0);
            if (o.by === 'crate') crushed++;
            pops.push({ x: o.x, y: o.y - 24, text: '+' + add, t: 0.9, col: trick ? '#F2C641' : '#FBF6EA' });
            ctx.tone(700 + shotHits * 90, 0.08, 'triangle', 0.05);
            if (!calm) for (let i = 0; i < 8; i++) parts.push({ x: o.x, y: o.y, vx: (fx.next() - 0.5) * 220, vy: -fx.next() * 220, life: 0.6, col: i % 2 ? '#E2B57A' : '#F2C641' });
            sync();
          } else if (k === 'wood') {
            ctx.tone(150, 0.12, 'sawtooth', 0.04);
            if (!calm) for (let i = 0; i < 10; i++) parts.push({ x: o.x + fx.next() * o.w, y: o.y + 6, vx: (fx.next() - 0.5) * 160, vy: -fx.next() * 160, life: 0.8, col: '#C98F55', sq: 1 });
          } else if (k === 'bounce') ctx.tone(o.kind === 'diag' ? 880 : 440 + Math.min(6, wd.ball ? wd.ball.b : 0) * 40, 0.04, 'sine', 0.035);
          else if (k === 'thud') ctx.tone(90, 0.1, 'sine', 0.05);
        }
        wd.events.length = 0;
      }

      ctx.loop((dt) => {
        dt = Math.min(dt, 1 / 30);
        if (keys && state === 'aim') {
          const sp = shift ? 0.25 : 1.3;
          if (keys.held('left')) { aimA = clampA(aimA - sp * dt); ctx.tutorialStep('aim'); }
          if (keys.held('right')) { aimA = clampA(aimA + sp * dt); ctx.tutorialStep('aim'); }
          if (keys.pressed('fire')) shoot();
        } else if (keys) keys.pressed('fire');
        if (state === 'fly') {
          const n = Math.max(1, Math.round(dt / STEP));
          for (let i = 0; i < n; i++) { step(wd, dt / n, ctx.tune('grav')); onEvents(); }
          if (!busy(wd)) { idle += dt; if (idle > 0.35) resolved(); } else idle = 0;
        } else if (wd) for (const rb of wd.robots) if (rb.knocked) rb.kt += dt;
        for (const q of parts) { q.vy += 600 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
        for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
        for (const q of pops) q.t -= dt;
        for (let i = pops.length - 1; i >= 0; i--) if (pops[i].t <= 0) pops.splice(i, 1);
        if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
        draw();
      });

      /* ---------- drawing ---------- */
      const outlined = (text, cx, cy, size, fill) => { g.font = '800 ' + size + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = Math.max(4, size / 7); g.strokeStyle = K; g.strokeText(text, cx, cy); g.fillStyle = fill; g.fillText(text, cx, cy); };
      function backdrop() {
        g.fillStyle = '#EAD8B4'; g.fillRect(0, 0, W, H);
        g.strokeStyle = 'rgba(35,31,42,.07)'; g.lineWidth = 1;
        g.beginPath();
        for (let x = 20; x < W; x += 20) { g.moveTo(x, 0); g.lineTo(x, FLOOR); }
        for (let y = 20; y < FLOOR; y += 20) { g.moveTo(0, y); g.lineTo(W, y); }
        g.stroke();
        // floorboards
        g.fillStyle = '#8A6748'; g.fillRect(0, FLOOR, W, H - FLOOR);
        g.strokeStyle = K; g.lineWidth = 2; g.beginPath(); g.moveTo(0, FLOOR); g.lineTo(W, FLOOR); g.stroke();
        g.strokeStyle = 'rgba(35,31,42,.35)'; g.beginPath();
        for (let x = 30; x < W; x += 60) { g.moveTo(x, FLOOR + 2); g.lineTo(x, H); }
        g.stroke();
        // the steel frame
        g.fillStyle = '#5B6B85'; g.fillRect(0, 0, W, WALL); g.fillRect(0, 0, WALL, FLOOR); g.fillRect(W - WALL, 0, WALL, FLOOR);
        g.strokeStyle = K; g.lineWidth = 2; g.strokeRect(WALL, WALL, W - 2 * WALL, FLOOR - WALL);
      }
      function wall(w) {
        if (w.broken || w.kind === 'frame' || w.kind === 'floor') return;
        g.lineWidth = 2; g.strokeStyle = K;
        if (w.kind === 'diag') {
          g.fillStyle = '#9FB3CC';
          g.beginPath(); w.poly.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); g.stroke();
          g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.6;
          g.beginPath(); g.moveTo((w.poly[0][0] * 3 + w.poly[1][0]) / 4, (w.poly[0][1] * 3 + w.poly[1][1]) / 4 + 2); g.lineTo((w.poly[0][0] + w.poly[1][0]) / 2, (w.poly[0][1] + w.poly[1][1]) / 2 + 2); g.stroke();
          return;
        }
        const wood = w.kind === 'wood';
        g.fillStyle = wood ? '#8A5E33' : '#3E4A60'; g.fillRect(w.x, w.y + 3, w.w, w.h);
        g.fillStyle = wood ? '#C98F55' : '#6E7F9C'; g.fillRect(w.x, w.y, w.w, w.h); g.strokeRect(w.x, w.y, w.w, w.h);
        if (wood) {
          g.strokeStyle = 'rgba(35,31,42,.35)'; g.lineWidth = 1;
          g.beginPath();
          if (w.w > w.h) { g.moveTo(w.x + 6, w.y + w.h / 2); g.lineTo(w.x + w.w * 0.45, w.y + w.h / 2); g.moveTo(w.x + w.w * 0.6, w.y + w.h / 2 + 1); g.lineTo(w.x + w.w - 6, w.y + w.h / 2 + 1); }
          else { g.moveTo(w.x + w.w / 2, w.y + 6); g.lineTo(w.x + w.w / 2, w.y + w.h - 6); }
          g.stroke();
        } else {
          g.fillStyle = 'rgba(35,31,42,.5)';
          if (w.w > w.h) { g.beginPath(); g.arc(w.x + 5, w.y + w.h / 2, 1.6, 0, 7); g.arc(w.x + w.w - 5, w.y + w.h / 2, 1.6, 0, 7); g.fill(); }
          else { g.beginPath(); g.arc(w.x + w.w / 2, w.y + 5, 1.6, 0, 7); g.arc(w.x + w.w / 2, w.y + w.h - 5, 1.6, 0, 7); g.fill(); }
          g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(w.x + 2, w.y + 2, Math.max(2, w.w - 4), 2);
        }
      }
      function crate(c) {
        g.fillStyle = '#8A5E33'; g.fillRect(c.x, c.y + 3, CR, CR - 3);
        g.fillStyle = '#C98F55'; g.strokeStyle = K; g.lineWidth = 2;
        g.fillRect(c.x, c.y, CR, CR); g.strokeRect(c.x, c.y, CR, CR);
        g.strokeStyle = '#8A5E33'; g.lineWidth = 2.5;
        g.beginPath(); g.moveTo(c.x + 4, c.y + 4); g.lineTo(c.x + CR - 4, c.y + CR - 4); g.moveTo(c.x + CR - 4, c.y + 4); g.lineTo(c.x + 4, c.y + CR - 4); g.stroke();
        g.strokeStyle = K; g.lineWidth = 1.2; g.strokeRect(c.x + 3, c.y + 3, CR - 6, CR - 6);
      }
      function robot(rb) {
        const fall = rb.knocked ? Math.min(1, rb.kt * 5) : 0;
        const bob = !rb.knocked && !calm ? Math.sin(performance.now() / 300 + rb.x) * 0.8 : 0;
        g.save();
        g.translate(rb.x, rb.y + RR + 1);
        g.rotate(fall * (rb.x < W / 2 ? -1.4 : 1.4));
        g.scale(1.2, 1.2);
        g.globalAlpha = rb.knocked ? 0.85 : 1;
        g.lineWidth = 2; g.strokeStyle = K; g.lineJoin = 'round';
        // antenna
        g.beginPath(); g.moveTo(0, -24 + bob); g.lineTo(0, -30 + bob); g.stroke();
        g.fillStyle = '#D6453D'; g.beginPath(); g.arc(0, -31 + bob, 2.6, 0, 7); g.fill(); g.stroke();
        // feet
        g.fillStyle = '#6E513A'; g.fillRect(-9, -5, 6, 5); g.strokeRect(-9, -5, 6, 5); g.fillRect(3, -5, 6, 5); g.strokeRect(3, -5, 6, 5);
        // the box body
        g.fillStyle = '#A8743F'; g.fillRect(-12, -22 + bob, 24, 18);
        g.fillStyle = rb.knocked ? '#CDB48E' : '#E2B57A'; g.beginPath(); g.roundRect(-12, -25 + bob, 24, 20, 3); g.fill(); g.stroke();
        g.strokeStyle = '#C99558'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-11, -20 + bob); g.lineTo(11, -20 + bob); g.stroke();
        g.fillStyle = '#2B3E66'; g.strokeStyle = K; g.lineWidth = 1.5; g.beginPath(); g.roundRect(-8, -17 + bob, 16, 9, 2); g.fill(); g.stroke();
        if (rb.knocked) {
          g.strokeStyle = '#9FE3F2'; g.lineWidth = 1.4; g.beginPath();
          for (const ex of [-4, 4]) { g.moveTo(ex - 2, -14.5 + bob); g.lineTo(ex + 2, -10.5 + bob); g.moveTo(ex + 2, -14.5 + bob); g.lineTo(ex - 2, -10.5 + bob); }
          g.stroke();
        } else { g.fillStyle = '#9FE3F2'; g.beginPath(); g.arc(-4, -12.5 + bob, 1.8, 0, 7); g.arc(4, -12.5 + bob, 1.8, 0, 7); g.fill(); }
        g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-9, -22.5 + bob); g.lineTo(-4, -23.5 + bob); g.stroke();
        g.restore();
      }
      function cannon() {
        const { x, y } = wd.gun;
        g.save(); g.translate(x, y); g.rotate(aimA);
        g.fillStyle = '#5B6B85'; g.strokeStyle = K; g.lineWidth = 2;
        g.beginPath(); g.roundRect(0, -6.5, 28, 13, 3); g.fill(); g.stroke();
        g.fillStyle = '#3E4A60'; g.fillRect(24, -7.5, 5, 15); g.strokeRect(24, -7.5, 5, 15);
        g.restore();
        g.fillStyle = '#A8743F'; g.beginPath(); g.arc(x, FLOOR, 19, Math.PI, 0); g.fill();
        g.fillStyle = '#E2B57A'; g.strokeStyle = K; g.lineWidth = 2;
        g.beginPath(); g.arc(x, FLOOR - 1, 17, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#F2C641'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.stroke();
        // shots left as little balls on the cannon's base
        for (let i = 0; i < Math.min(shotsLeft, 8); i++) { g.fillStyle = '#F2C641'; g.lineWidth = 1.5; g.beginPath(); g.arc(x - (Math.min(shotsLeft, 8) - 1) * 5 + i * 10, FLOOR + 10, 3.6, 0, 7); g.fill(); g.stroke(); }
      }
      function preview() {
        const list = solids(wd), [mx, my] = muzzle(wd, aimA);
        let dx = Math.cos(aimA), dy = Math.sin(aimA);
        const hit = cast(mx, my, dx, dy, 900, list);
        const len = hit ? hit.t : 900;
        g.fillStyle = 'rgba(35,31,42,.75)';
        for (let s = 6; s < len; s += 11) { g.beginPath(); g.arc(mx + dx * s, my + dy * s, 2.2, 0, 7); g.fill(); }
        if (!hit) return;
        const hx = mx + dx * len, hy = my + dy * len;
        g.strokeStyle = K; g.lineWidth = 2; g.fillStyle = '#FBF6EA'; g.beginPath(); g.arc(hx, hy, R, 0, 7); g.fill(); g.stroke();
        const more = ctx.tune('preview');
        if (!more) return;
        if (hit.obj.kind !== 'wood') { const d = dx * hit.nx + dy * hit.ny; dx -= 2 * d * hit.nx; dy -= 2 * d * hit.ny; }
        const hit2 = cast(hx + dx * 0.5, hy + dy * 0.5, dx, dy, more, list.filter((s) => s[1] !== hit.obj || hit.obj.kind !== 'wood'));
        const l2 = hit2 ? hit2.t : more;
        for (let s = 9; s < l2; s += 11) { g.fillStyle = `rgba(35,31,42,${0.6 * (1 - s / (more + 20))})`; g.beginPath(); g.arc(hx + dx * s, hy + dy * s, 1.9, 0, 7); g.fill(); }
      }
      function draw() {
        backdrop();
        for (const w of wd.walls) wall(w);
        for (const c of wd.crates) crate(c);
        for (const rb of wd.robots) robot(rb);
        if (state === 'aim' && !over) preview();
        cannon();
        const b = wd.ball;
        if (b) {
          g.strokeStyle = 'rgba(242,198,65,.55)'; g.lineWidth = 3; g.lineCap = 'round';
          g.beginPath(); const tr = b.trail.slice(-6); tr.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.lineTo(b.x, b.y); g.stroke();
          g.fillStyle = '#F2C641'; g.strokeStyle = K; g.lineWidth = 2; g.beginPath(); g.arc(b.x, b.y, R + 1, 0, 7); g.fill(); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(b.x - 2, b.y - 2, 1.6, 0, 7); g.fill();
        }
        for (const q of parts) {
          g.globalAlpha = Math.min(1, q.life * 2); g.fillStyle = q.col; g.strokeStyle = K; g.lineWidth = 1;
          if (q.sq) { g.fillRect(q.x - 3, q.y - 1.5, 6, 3); g.strokeRect(q.x - 3, q.y - 1.5, 6, 3); } else { g.beginPath(); g.arc(q.x, q.y, 2.6, 0, 7); g.fill(); g.stroke(); }
        }
        g.globalAlpha = 1;
        for (const q of pops) outlined(q.text, q.x, q.y - (1 - q.t) * 30, 16, q.col);
        if (banner) {
          const a = Math.min(1, banner.t * 2);
          g.globalAlpha = a;
          g.fillStyle = 'rgba(35,31,42,.6)'; g.beginPath(); g.roundRect(W / 2 - 120, 120, 240, 70, 14); g.fill();
          outlined(banner.text, W / 2, 156, 26, '#FBF6EA');
          g.font = '700 13px system-ui, sans-serif'; g.fillStyle = '#F2C641'; g.textAlign = 'center'; g.fillText(banner.sub, W / 2, 178);
          g.globalAlpha = 1;
        }
        if (state === 'clear') outlined(T('All down!', 'Allemaal om!'), W / 2, H / 2, 32, '#F2C641');
      }
      draw();

      // for tests: the stage with its solution, and a shot at an angle
      wrap.bs = {
        get: () => ({ state, stage, shotsLeft, shots, points, par: L.par, left: wd.robots.filter((r) => !r.knocked).length, robots: wd.robots.length }),
        angles: () => L.angles.slice(), aim: (a) => { aimA = clampA(a); }, shoot, stage: (n) => { stage = n; loadStage(); }, world: () => wd, setShots: (n) => { shotsLeft = n; sync(); },
        gen: (seed, o) => { const S = genStage(seed, o, V), w = newWorld(S); for (const a of S.angles) settle(w, a, V, GRAV, MAXB); return { par: S.par, robots: w.robots.length, down: w.robots.filter((r) => r.knocked).length }; },
      };
    },
  });
})(window.App);
