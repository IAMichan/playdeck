/* Ricochet: a minimalist physics bounce puzzle inspired by Okay?.
   Place the ball anywhere in open space, drag to aim, and clear every coloured block in one shot.
   Four worlds of 40 handcrafted levels introduce angled bounces, steel walls & 45° wedges,
   sturdy 2-hit blocks and paired teleportation portals. Fixed-timestep physics keeps every
   trajectory deterministic across refresh rates, daily challenges and duels. */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- constants ---------- */
  const W = 360;
  const H = 480;
  const BALL_R = 7;
  const SPEED = 460;
  const FIXED_DT = 1 / 240;
  const PORTAL_R = 14;
  const PORTAL_CD = 0.085;
  const MAX_TIME = 10;
  const MAX_BOUNCES = 42;
  const CANCEL_DIST = 12;
  const STAGES = 5;
  const AIM_STUB = 76; // how far the aim line goes on after the first bounce

  /* Sandbox values (docs/game-contract.md). Only a running round reads them (via ctx.tune, into phys in mount); the
     handcrafted levels, the editor's checks (validLevel, openSpot) and the course builder keep the constants above.
     Limits: a physics step (speed / 240) stays under the smallest ball radius (900 / 240 = 3.75 < 4), so the ball can't
     pass through a block; a shot always ends (time and bounce limits), also when a big ball gets stuck between blocks. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'speed', name: T('Ball speed', 'Snelheid van de bal'), min: 200, max: 900, step: 10, def: SPEED, fmt: pct(SPEED) },
    { key: 'ball', name: T('Ball size', 'Grootte van de bal'), desc: T('A bigger ball hits more, but fits through fewer gaps.', 'Een grotere bal raakt meer, maar past door minder gaten.'), min: 4, max: 12, step: 0.5, def: BALL_R, fmt: pct(BALL_R) },
    { key: 'aim', name: T('Aim line', 'Richtlijn'), desc: T('How far the aim line shows the ball after its first bounce.', 'Hoe ver de richtlijn de bal na zijn eerste stuiter laat zien.'), min: 0, max: 400, step: 4, def: AIM_STUB, fmt: pct(AIM_STUB) },
    { key: 'bounces', name: T('Bounces per shot', 'Stuiters per schot'), desc: T('After this many bounces the shot stops.', 'Na zoveel stuiters stopt het schot.'), min: 5, max: 120, step: 1, def: MAX_BOUNCES },
    { key: 'time', name: T('Time per shot', 'Tijd per schot'), desc: T('After this many seconds of flying the shot stops.', 'Na zoveel seconden vliegen stopt het schot.'), min: 3, max: 30, step: 1, def: MAX_TIME, fmt: (v) => v + ' s' },
    { key: 'stages', name: T('Puzzles per course', 'Puzzels per reeks'), desc: T('Solo only; a level is always one puzzle.', 'Alleen bij Solo; een level is altijd één puzzel.'), min: 1, max: 10, step: 1, def: STAGES, restart: true },
  ];
  /** The physics values of a running round: the constants, or what ctx.tune() gives (see mount). */
  const PHYS = { speed: SPEED, r: BALL_R, aim: AIM_STUB, bounces: MAX_BOUNCES, time: MAX_TIME };

  const COLORS = ['#D6453D', '#EE8E33', '#F2C641', '#4E9F5E', '#2E9C9A', '#3A78C9', '#7B5CC8', '#E0679A'];
  const PORTAL_COLORS = ['#2E9C9A', '#7B5CC8'];
  const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];

  const css = `
  .rc-wrap { position: relative; width: min(100%, 400px); max-width: 400px; border: 2px solid var(--ill-ink); border-radius: 16px;
    background: var(--p-paper); box-shadow: 0 4px 0 var(--rc-sh, var(--ill-shadow)); overflow: hidden;
    touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; cursor: crosshair; }
  [data-theme="dark"] .rc-wrap { --rc-sh: rgba(0, 0, 0, .58); background: #1C2230; }
  .rc-wrap canvas { display: block; width: 100%; height: auto; }
  .rc-wrap.flying { cursor: pointer; }
  .rc-banner { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); pointer-events: none;
    background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px;
    padding: 10px 18px; font-weight: 800; font-size: 16px; letter-spacing: -.01em; white-space: nowrap;
    box-shadow: 0 4px 0 rgba(35, 31, 42, .35); opacity: 0; transition: opacity .18s var(--ease), transform .18s var(--ease); }
  [data-theme="dark"] .rc-banner { background: #2A2531; color: #F6EEE0; border-color: #0B0910; box-shadow: 0 4px 0 rgba(0, 0, 0, .6); }
  .rc-banner.on { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  .rc-keys { font-size: 12px; color: var(--muted); text-align: center; max-width: 400px; line-height: 1.4; }
  @media (pointer: coarse) { .rc-keys { display: none; } }
  @media (prefers-reduced-motion: reduce) { .rc-banner { transition: none; } }
  `;

  /* ---------- geometry & physics helpers ---------- */
  function rectPts(cx, cy, w, h, deg) {
    const rad = ((deg || 0) * Math.PI) / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const hw = w / 2;
    const hh = h / 2;
    return [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
  }

  function wedgePts(cx, cy, size, deg) {
    const rad = ((deg || 0) * Math.PI) / 180;
    const c = Math.cos(rad);
    const sn = Math.sin(rad);
    const h = size / 2;
    return [
      [-h, -h],
      [h, h],
      [-h, h],
    ].map(([x, y]) => [cx + x * c - y * sn, cy + x * sn + y * c]);
  }

  function closestOnPoly(px, py, pts) {
    let bestD2 = Infinity;
    let bestX = 0;
    let bestY = 0;
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % n];
      const abx = bx - ax;
      const aby = by - ay;
      const len2 = abx * abx + aby * aby;
      let t = len2 > 0 ? ((px - ax) * abx + (py - ay) * aby) / len2 : 0;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const qx = ax + abx * t;
      const qy = ay + aby * t;
      const dx = px - qx;
      const dy = py - qy;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestX = qx;
        bestY = qy;
      }
    }
    return { d2: bestD2, qx: bestX, qy: bestY };
  }

  function pointInPoly(px, py, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function canPlace(sx, sy, shapes, portals, r = BALL_R) {
    if (sx < 18 || sx > W - 18 || sy < 18 || sy > H - 18) return false;
    const pad = r + 5;
    const pad2 = pad * pad;
    for (let i = 0; i < shapes.length; i++) {
      const s = shapes[i];
      if (pointInPoly(sx, sy, s.pts)) return false;
      if (closestOnPoly(sx, sy, s.pts).d2 < pad2) return false;
    }
    const pr2 = (PORTAL_R + r + 4) * (PORTAL_R + r + 4);
    for (let i = 0; i < portals.length; i++) {
      const p = portals[i];
      if ((sx - p.ax) * (sx - p.ax) + (sy - p.ay) * (sy - p.ay) < pr2) return false;
      if ((sx - p.bx) * (sx - p.bx) + (sy - p.by) * (sy - p.by) < pr2) return false;
    }
    return true;
  }

  /** Build live shape & portal objects from a level definition, with optional H/V mirror flips. */
  function buildStage(def, fx, fy) {
    const tx = (x) => (fx ? W - x : x);
    const ty = (y) => (fy ? H - y : y);
    const shapes = def.b.map((b) => {
      const raw = b.t === 'w' ? wedgePts(b.x, b.y, b.s, b.a) : rectPts(b.x, b.y, b.w, b.h, b.a);
      const pts = raw.map(([x, y]) => [tx(x), ty(y)]);
      const kind = b.k || 'target';
      const hp = kind === 'steel' ? Infinity : kind === 'hard' ? 2 : 1;
      let cx = 0;
      let cy = 0;
      for (const [x, y] of pts) {
        cx += x;
        cy += y;
      }
      cx /= pts.length;
      cy /= pts.length;
      return {
        pts,
        cx,
        cy,
        kind,
        hp,
        maxHp: hp,
        col: b.c || 0,
        alive: true,
        flash: 0,
        spawn: 0,
      };
    });
    const portals = (def.p || []).map((p, idx) => ({
      ax: tx(p[0]),
      ay: ty(p[1]),
      bx: tx(p[2]),
      by: ty(p[3]),
      col: idx % PORTAL_COLORS.length,
      pulseA: 0,
      pulseB: 0,
    }));
    const sol = def.sol;
    const sx = tx(sol[0]);
    const sy = ty(sol[1]);
    let dx = Math.cos(sol[2]);
    let dy = Math.sin(sol[2]);
    if (fx) dx = -dx;
    if (fy) dy = -dy;
    return {
      name: def.n,
      shapes,
      portals,
      sol: { x: sx, y: sy, a: Math.atan2(dy, dx) },
      totalTargets: shapes.filter((s) => s.kind !== 'steel').length,
    };
  }

  /** Advance a ball one fixed physics step. Returns collision / portal event info. */
  function stepBall(ball, shapes, portals, r = BALL_R) {
    if (ball.pcd > 0) ball.pcd -= FIXED_DT;
    ball.x += ball.vx * FIXED_DT;
    ball.y += ball.vy * FIXED_DT;

    // Portal warp check
    let warped = null;
    if (ball.pcd <= 0) {
      for (let i = 0; i < portals.length; i++) {
        const p = portals[i];
        const da2 = (ball.x - p.ax) * (ball.x - p.ax) + (ball.y - p.ay) * (ball.y - p.ay);
        if (da2 < PORTAL_R * PORTAL_R) {
          warped = { portal: p, from: 'a', fx: p.ax, fy: p.ay, tx: p.bx, ty: p.by };
          ball.x = p.bx;
          ball.y = p.by;
          ball.pcd = PORTAL_CD;
          break;
        }
        const db2 = (ball.x - p.bx) * (ball.x - p.bx) + (ball.y - p.by) * (ball.y - p.by);
        if (db2 < PORTAL_R * PORTAL_R) {
          warped = { portal: p, from: 'b', fx: p.bx, fy: p.by, tx: p.ax, ty: p.ay };
          ball.x = p.ax;
          ball.y = p.ay;
          ball.pcd = PORTAL_CD;
          break;
        }
      }
    }

    // Closest penetrating polygon
    let hit = null;
    let bestD2 = r * r;
    let bestQ = null;
    for (let i = 0; i < shapes.length; i++) {
      const s = shapes[i];
      if (!s.alive) continue;
      const c = closestOnPoly(ball.x, ball.y, s.pts);
      if (c.d2 < bestD2) {
        bestD2 = c.d2;
        hit = s;
        bestQ = c;
      }
    }

    let hitInfo = null;
    if (hit) {
      const d = Math.sqrt(bestD2);
      let nx;
      let ny;
      if (d > 1e-6) {
        nx = (ball.x - bestQ.qx) / d;
        ny = (ball.y - bestQ.qy) / d;
      } else {
        const sp = Math.hypot(ball.vx, ball.vy) || 1;
        nx = -ball.vx / sp;
        ny = -ball.vy / sp;
      }
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.x = bestQ.qx + nx * (r + 0.02);
        ball.y = bestQ.qy + ny * (r + 0.02);
        hitInfo = { shape: hit, qx: bestQ.qx, qy: bestQ.qy };
      }
    }

    const out =
      ball.x < -r - 8 || ball.x > W + r + 8 || ball.y < -r - 8 || ball.y > H + r + 8;
    return { warped, hitInfo, out };
  }

  /** Trace aim preview up to first bounce + short reflection stub (without mutating board). */
  function tracePreview(sx, sy, angle, shapes, portals, ph = PHYS) {
    const segs = [];
    let cur = [[sx, sy]];
    const b = { x: sx, y: sy, vx: Math.cos(angle) * ph.speed, vy: Math.sin(angle) * ph.speed, pcd: 0 };
    let bounced = false;
    let stubDist = 0;
    let impact = null;
    const stepLen = ph.speed * FIXED_DT;
    // the same distance at any ball speed (360 steps at the standard speed), plus room for a longer aim line
    const steps = Math.max(360, Math.ceil((360 * SPEED) / ph.speed)) + Math.ceil(Math.max(0, ph.aim - AIM_STUB) / stepLen);

    for (let step = 0; step < steps; step++) {
      const ev = stepBall(b, shapes, portals, ph.r);
      if (ev.warped) {
        cur.push([ev.warped.fx, ev.warped.fy]);
        segs.push(cur);
        cur = [[ev.warped.tx, ev.warped.ty]];
        if (bounced) stubDist += 18;
      }
      if (ev.hitInfo) {
        cur.push([b.x, b.y]);
        if (!bounced) {
          bounced = true;
          impact = { x: ev.hitInfo.qx, y: ev.hitInfo.qy, bx: b.x, by: b.y };
        } else {
          break;
        }
      } else if (bounced) {
        stubDist += stepLen;
        if (stubDist >= ph.aim) {
          cur.push([b.x, b.y]);
          break;
        }
      }
      if (ev.out) {
        cur.push([b.x, b.y]);
        break;
      }
      if (step % 12 === 0) cur.push([b.x, b.y]);
    }
    if (cur.length > 1) segs.push(cur);
    return { segs, impact };
  }

  /* ---------- 40 handcrafted levels (all 100% solver-verified 1-shot solvable) ---------- */
  const R = (x, y, w, h, a, c) => ({ x, y, w, h, a: a || 0, k: 'target', c: c || 0 });
  const H2 = (x, y, w, h, a, c) => ({ x, y, w, h, a: a || 0, k: 'hard', c: c || 1 });
  const S = (x, y, w, h, a) => ({ x, y, w, h, a: a || 0, k: 'steel' });
  const Wg = (x, y, s, a) => ({ t: 'w', x, y, s, a: a || 0, k: 'steel' });

  const LEVELS = [
    /* World 1: First Bounces (1–10) */
    {
      n: [T('Hello Bounce', 'Hallo stuiter'), 'Hello Bounce'],
      b: [R(180, 130, 140, 22, 0, 0), R(180, 350, 140, 22, 0, 2)],
      sol: [180, 240, 1.4665],
    },
    {
      n: [T('Bank Trio', 'Drie op een rij'), 'Bank Trio'],
      b: [R(180, 110, 130, 20, 0, 0), R(78, 250, 20, 130, 0, 5), R(282, 250, 20, 130, 0, 3)],
      sol: [180, 340, 4.0195],
    },
    {
      n: [T('Ping Pong', 'Pingpong'), 'Ping Pong'],
      b: [R(95, 330, 20, 96, 0, 0), R(265, 270, 20, 96, 0, 2), R(95, 200, 20, 96, 0, 5), R(265, 130, 20, 96, 0, 3)],
      sol: [180, 400, 3.6469],
    },
    {
      n: [T('The Arch', 'De boog'), 'The Arch'],
      b: [
        R(72, 290, 20, 100, 0, 0),
        R(115, 170, 90, 20, -45, 1),
        R(180, 125, 96, 20, 0, 2),
        R(245, 170, 90, 20, 45, 3),
        R(288, 290, 20, 100, 0, 5),
      ],
      sol: [96, 270, 4.1652],
    },
    {
      n: [T('Staircase', 'Trap'), 'Staircase'],
      b: [
        R(100, 130, 90, 20, -45, 0),
        R(260, 130, 90, 20, 45, 1),
        R(260, 310, 90, 20, -45, 5),
        R(100, 310, 90, 20, 45, 3),
      ],
      sol: [100, 220, 1.5368],
    },
    {
      n: [T('Diamond', 'Diamant'), 'Diamond'],
      b: [
        R(115, 175, 92, 20, -45, 0),
        R(245, 175, 92, 20, 45, 2),
        R(245, 305, 92, 20, -45, 4),
        R(115, 305, 92, 20, 45, 5),
        R(180, 95, 110, 20, 0, 6),
      ],
      sol: [96, 240, 4.8228],
    },
    {
      n: [T('Corridor', 'Gang'), 'Corridor'],
      b: [
        R(95, 155, 76, 20, 0, 0),
        R(180, 155, 76, 20, 0, 1),
        R(265, 155, 76, 20, 0, 2),
        R(95, 325, 76, 20, 0, 3),
        R(180, 325, 76, 20, 0, 4),
        R(265, 325, 76, 20, 0, 5),
      ],
      sol: [68, 270, 1.2785],
    },
    {
      n: [T('Pinwheel', 'Windmolen'), 'Pinwheel'],
      b: [
        R(180, 95, 120, 20, 0, 0),
        R(285, 215, 20, 120, 0, 2),
        R(180, 365, 120, 20, 0, 5),
        R(75, 245, 20, 120, 0, 3),
        R(180, 230, 80, 20, -45, 6),
      ],
      sol: [180, 160, 0.4568],
    },
    {
      n: [T('Canyon', 'Kloof'), 'Canyon'],
      b: [
        R(85, 115, 20, 74, 0, 0),
        R(275, 150, 20, 74, 0, 1),
        R(85, 215, 20, 74, 0, 2),
        R(275, 255, 20, 74, 0, 3),
        R(85, 320, 20, 74, 0, 4),
        R(275, 360, 20, 74, 0, 5),
      ],
      sol: [124, 120, 2.851],
    },
    {
      n: [T('Crown', 'Kroon'), 'Crown'],
      b: [
        R(180, 105, 96, 20, 0, 2),
        R(270, 165, 92, 20, 45, 0),
        R(270, 295, 92, 20, -45, 5),
        R(180, 375, 96, 20, 0, 3),
        R(90, 295, 92, 20, 45, 6),
        R(90, 165, 92, 20, -45, 1),
        R(180, 238, 72, 20, 0, 7),
      ],
      sol: [124, 180, 0.48],
    },

    /* World 2: Steel & Wedges (11–20) */
    {
      n: [T('Bank Shot', 'Bandstoot'), 'Bank Shot'],
      b: [S(180, 95, 240, 20), S(180, 280, 20, 180), R(95, 280, 85, 22, 0, 0), R(265, 280, 85, 22, 0, 5)],
      sol: [40, 90, 1.1537],
    },
    {
      n: [T('Periscope', 'Periscoop'), 'Periscope'],
      b: [
        Wg(75, 110, 68, 90),
        Wg(285, 110, 68, 180),
        R(180, 110, 90, 20, 0, 2),
        R(75, 260, 22, 95, 0, 0),
        R(285, 260, 22, 95, 0, 5),
      ],
      sol: [120, 350, 4.1958],
    },
    {
      n: [T('Chamber', 'Kamer'), 'Chamber'],
      b: [
        S(180, 95, 230, 18),
        S(74, 225, 18, 245),
        S(286, 225, 18, 245),
        R(180, 130, 140, 20, 0, 0),
        R(115, 215, 20, 95, 0, 2),
        R(245, 215, 20, 95, 0, 5),
        R(180, 305, 120, 20, 0, 3),
      ],
      sol: [180, 410, 4.016],
    },
    {
      n: [T('Twin Mirrors', 'Spiegels'), 'Twin Mirrors'],
      b: [
        Wg(75, 140, 66, 90),
        Wg(285, 340, 66, 270),
        R(75, 270, 76, 20, 0, 0),
        R(180, 140, 20, 82, 0, 2),
        R(285, 210, 76, 20, 0, 5),
        R(180, 340, 20, 82, 0, 3),
      ],
      sol: [68, 240, 5.853],
    },
    {
      n: [T('Slalom', 'Slalom'), 'Slalom'],
      b: [
        S(58, 240, 16, 310),
        S(302, 240, 16, 310),
        S(115, 195, 92, 16),
        S(245, 295, 92, 16),
        R(125, 130, 82, 20, 0, 3),
        R(235, 210, 82, 20, 0, 0),
        R(125, 310, 82, 20, 0, 2),
        R(235, 380, 82, 20, 0, 5),
      ],
      sol: [208, 180, 2.7629],
    },
    {
      n: [T('Prism', 'Prisma'), 'Prism'],
      b: [
        S(180, 240, 76, 76, 45),
        R(180, 95, 110, 20, 0, 0),
        R(295, 240, 20, 110, 0, 2),
        R(180, 385, 110, 20, 0, 5),
        R(65, 240, 20, 110, 0, 3),
      ],
      sol: [100, 140, 5.4952],
    },
    {
      n: [T('Boomerang', 'Boemerang'), 'Boomerang'],
      b: [
        S(120, 120, 115, 18, -45),
        S(240, 120, 115, 18, 45),
        R(115, 250, 75, 20, 0, 0),
        R(245, 250, 75, 20, 0, 5),
        R(115, 345, 75, 20, 0, 2),
        R(245, 345, 75, 20, 0, 3),
      ],
      sol: [124, 210, 1.5734],
    },
    {
      n: [T('Ricochet Hall', 'Kaatshal'), 'Ricochet Hall'],
      b: [
        S(180, 135, 280, 18),
        S(180, 345, 280, 18),
        R(95, 180, 62, 20, 0, 0),
        R(180, 300, 62, 20, 0, 2),
        R(265, 180, 62, 20, 0, 5),
        R(95, 300, 62, 20, 0, 3),
        R(265, 300, 62, 20, 0, 6),
      ],
      sol: [68, 210, 1.2409],
    },
    {
      n: [T('The Vault', 'De kluis'), 'The Vault'],
      b: [
        S(180, 90, 240, 18),
        S(68, 240, 18, 285),
        S(292, 240, 18, 285),
        S(125, 375, 100, 18),
        Wg(260, 125, 56, 180),
        R(145, 135, 90, 20, 0, 0),
        R(115, 235, 20, 95, 0, 2),
        R(245, 255, 20, 95, 0, 5),
        R(180, 330, 88, 20, 0, 3),
      ],
      sol: [235, 430, 5.0191],
    },
    {
      n: [T('Clockwork', 'Uurwerk'), 'Clockwork'],
      b: [
        Wg(65, 115, 64, 90),
        Wg(295, 115, 64, 180),
        Wg(295, 365, 64, 270),
        Wg(65, 365, 64, 0),
        R(180, 115, 100, 20, 0, 0),
        R(295, 240, 20, 100, 0, 2),
        R(180, 365, 100, 20, 0, 5),
        R(65, 240, 20, 100, 0, 3),
        R(180, 240, 74, 20, 0, 6),
      ],
      sol: [96, 150, 0.9259],
    },

    /* World 3: Double Trouble (21–30) */
    {
      n: [T('Double Tap', 'Dubbel tik'), 'Double Tap'],
      b: [S(180, 100, 220, 20), H2(180, 270, 120, 24, 0, 1), R(95, 185, 76, 20, 0, 0), R(265, 185, 76, 20, 0, 5)],
      sol: [40, 60, 1.261],
    },
    {
      n: [T('Echo Chamber', 'Echokamer'), 'Echo Chamber'],
      b: [
        S(60, 240, 18, 260),
        S(300, 240, 18, 260),
        H2(130, 180, 24, 95, 0, 1),
        H2(230, 300, 24, 95, 0, 6),
        R(180, 115, 110, 20, 0, 0),
        R(180, 365, 110, 20, 0, 3),
      ],
      sol: [96, 120, 0.7413],
    },
    {
      n: [T('Retro Corner', 'Terugkaats'), 'Retro Corner'],
      b: [
        S(115, 125, 110, 18, -45),
        S(245, 125, 110, 18, 45),
        S(180, 390, 200, 18),
        H2(180, 250, 110, 24, 0, 1),
        R(95, 250, 20, 88, 0, 0),
        R(265, 250, 20, 88, 0, 5),
      ],
      sol: [124, 210, 2.5168],
    },
    {
      n: [T('Twin Anvils', 'Aambeelden'), 'Twin Anvils'],
      b: [
        S(180, 90, 220, 18),
        S(180, 390, 220, 18),
        H2(180, 185, 105, 24, 0, 1),
        H2(180, 295, 105, 24, 0, 6),
        R(85, 240, 20, 110, 0, 0),
        R(275, 240, 20, 110, 0, 3),
      ],
      sol: [180, 240, 0.7618],
    },
    {
      n: [T('Crucible', 'Smeltkroes'), 'Crucible'],
      b: [
        S(180, 95, 230, 18),
        S(74, 235, 18, 265),
        S(286, 235, 18, 265),
        H2(180, 175, 100, 24, 0, 1),
        R(125, 275, 20, 88, 0, 0),
        R(235, 275, 20, 88, 0, 5),
        H2(180, 345, 100, 24, 0, 6),
      ],
      sol: [68, 420, 5.3904],
    },
    {
      n: [T('Stairway Echo', 'Trapecho'), 'Stairway Echo'],
      b: [
        Wg(68, 120, 66, 90),
        Wg(292, 120, 66, 180),
        S(180, 385, 230, 18),
        H2(180, 120, 96, 24, 0, 1),
        R(95, 250, 76, 20, 0, 0),
        R(265, 250, 76, 20, 0, 5),
        R(180, 330, 96, 20, 0, 3),
      ],
      sol: [124, 210, 1.4046],
    },
    {
      n: [T('Pinball Dome', 'Flipperkoepel'), 'Pinball Dome'],
      b: [
        S(110, 115, 110, 18, -32),
        S(250, 115, 110, 18, 32),
        S(64, 270, 18, 210),
        S(296, 270, 18, 210),
        H2(180, 185, 96, 24, 0, 1),
        H2(130, 285, 76, 22, 0, 6),
        H2(230, 285, 76, 22, 0, 7),
      ],
      sol: [152, 240, 1.275],
    },
    {
      n: [T('Crossfire', 'Kruisvuur'), 'Crossfire'],
      b: [
        Wg(65, 115, 64, 90),
        Wg(295, 115, 64, 180),
        Wg(295, 365, 64, 270),
        Wg(65, 365, 64, 0),
        H2(180, 240, 72, 72, 45, 1),
        R(180, 110, 92, 20, 0, 0),
        R(295, 240, 20, 92, 0, 2),
        R(180, 370, 92, 20, 0, 5),
        R(65, 240, 20, 92, 0, 3),
      ],
      sol: [264, 210, 0.5873],
    },
    {
      n: [T('Gauntlet', 'Spitsroeden'), 'Gauntlet'],
      b: [
        S(180, 105, 280, 18),
        S(180, 375, 280, 18),
        H2(115, 240, 24, 95, 0, 1),
        H2(245, 240, 24, 95, 0, 6),
        R(180, 155, 86, 20, 0, 0),
        R(180, 325, 86, 20, 0, 3),
        R(60, 240, 20, 90, 0, 5),
        R(300, 240, 20, 90, 0, 2),
      ],
      sol: [208, 180, 0.6698],
    },
    {
      n: [T('Fortress', 'Vesting'), 'Fortress'],
      b: [
        S(180, 90, 248, 18),
        S(64, 235, 18, 275),
        S(296, 235, 18, 275),
        S(115, 370, 90, 18),
        S(245, 370, 90, 18),
        H2(180, 155, 108, 24, 0, 1),
        H2(125, 255, 24, 88, 0, 6),
        H2(235, 255, 24, 88, 0, 7),
        R(180, 255, 62, 20, 0, 0),
        R(180, 320, 88, 20, 0, 3),
      ],
      sol: [96, 120, 1.1947],
    },

    /* World 4: Portals (31–40) */
    {
      n: [T('First Warp', 'Eerste sprong'), 'First Warp'],
      b: [S(180, 240, 310, 20), R(180, 95, 120, 22, 0, 0), R(180, 405, 120, 22, 0, 5)],
      p: [[180, 185, 180, 315]],
      sol: [180, 140, 1.5704],
    },
    {
      n: [T('Loop-de-Loop', 'Looping'), 'Loop-de-Loop'],
      b: [H2(180, 210, 120, 24, 0, 1), R(180, 310, 120, 20, 0, 0), S(180, 90, 180, 18)],
      p: [[180, 415, 180, 135]],
      sol: [180, 260, 1.5712],
    },
    {
      n: [T('Split Chambers', 'Twee kamers'), 'Split Chambers'],
      b: [
        S(180, 240, 310, 20),
        S(180, 75, 250, 16),
        S(180, 405, 250, 16),
        R(100, 135, 86, 20, 0, 0),
        R(260, 135, 86, 20, 0, 2),
        R(100, 345, 86, 20, 0, 5),
        R(260, 345, 86, 20, 0, 3),
      ],
      p: [[260, 195, 100, 290]],
      sol: [100, 195, 5.3193],
    },
    {
      n: [T('Warp Bank', 'Sprongbank'), 'Warp Bank'],
      b: [
        S(180, 240, 310, 18),
        Wg(75, 405, 64, 0),
        S(295, 345, 18, 135),
        R(115, 115, 96, 20, 0, 0),
        R(255, 115, 96, 20, 0, 2),
        R(185, 405, 86, 20, 0, 5),
        R(210, 315, 92, 20, 0, 3),
      ],
      p: [[255, 192, 75, 295]],
      sol: [208, 360, 4.0919],
    },
    {
      n: [T('Double Warp', 'Dubbelsprong'), 'Double Warp'],
      b: [
        S(180, 175, 310, 16),
        S(180, 315, 310, 16),
        R(115, 90, 92, 20, 0, 0),
        R(245, 90, 92, 20, 0, 1),
        R(180, 225, 110, 20, 0, 2),
        R(115, 405, 92, 20, 0, 5),
        R(245, 405, 92, 20, 0, 3),
      ],
      p: [
        [255, 140, 85, 265],
        [275, 265, 115, 355],
      ],
      sol: [180, 60, 2.0804],
    },
    {
      n: [T('Portal Pinball', 'Portaalflipper'), 'Portal Pinball'],
      b: [
        S(180, 85, 230, 18),
        S(180, 395, 230, 18),
        H2(180, 240, 120, 24, 0, 1),
        R(95, 155, 76, 20, 0, 0),
        R(265, 155, 76, 20, 0, 2),
        R(95, 325, 76, 20, 0, 5),
        R(265, 325, 76, 20, 0, 3),
      ],
      p: [[285, 240, 75, 240]],
      sol: [96, 180, 4.479],
    },
    {
      n: [T('Mirror World', 'Spiegelwereld'), 'Mirror World'],
      b: [
        S(180, 240, 18, 350),
        S(58, 240, 16, 300),
        S(302, 240, 16, 300),
        R(118, 160, 74, 20, 0, 0),
        R(118, 290, 74, 20, 0, 2),
        R(242, 205, 74, 20, 0, 5),
        R(242, 335, 74, 20, 0, 3),
      ],
      p: [[118, 395, 242, 100]],
      sol: [124, 330, 1.5708],
    },
    {
      n: [T('Orbital', 'Baan'), 'Orbital'],
      b: [
        S(180, 80, 220, 16),
        S(180, 400, 220, 16),
        H2(180, 240, 80, 24, 0, 1),
        R(90, 160, 76, 20, 0, 0),
        R(270, 160, 76, 20, 0, 2),
        R(90, 320, 76, 20, 0, 5),
        R(270, 320, 76, 20, 0, 3),
      ],
      p: [
        [55, 240, 305, 240],
        [180, 125, 180, 355],
      ],
      sol: [124, 210, 1.2723],
    },
    {
      n: [T('Quantum Vault', 'Kwantumkluis'), 'Quantum Vault'],
      b: [
        S(180, 85, 250, 16),
        S(62, 240, 16, 295),
        S(298, 240, 16, 295),
        S(180, 240, 150, 16),
        H2(180, 145, 96, 24, 0, 1),
        H2(180, 335, 96, 24, 0, 6),
        R(105, 190, 20, 70, 0, 0),
        R(255, 190, 20, 70, 0, 2),
        R(105, 290, 20, 70, 0, 5),
        R(255, 290, 20, 70, 0, 3),
      ],
      p: [[180, 195, 180, 385]],
      sol: [152, 300, 0.3517],
    },
    {
      n: [T('Grand Finale', 'Grote finale'), 'Grand Finale'],
      b: [
        Wg(62, 102, 60, 90),
        Wg(298, 102, 60, 180),
        Wg(298, 378, 60, 270),
        Wg(62, 378, 60, 0),
        H2(180, 185, 88, 24, 0, 1),
        H2(180, 295, 88, 24, 0, 6),
        R(95, 240, 20, 90, 0, 0),
        R(265, 240, 20, 90, 0, 2),
        R(180, 96, 92, 20, 0, 5),
        R(180, 384, 92, 20, 0, 3),
      ],
      p: [[118, 140, 242, 340]],
      sol: [124, 240, 1.0249],
    },
  ];

  function targetCount(def) {
    let n = 0;
    for (const b of def.b) if (b.k !== 'steel') n++;
    return n;
  }

  /** Build a deterministic 5-stage course from ctx.rng for Solo / Daily / Duel. */
  function buildCourse(diff, rng) {
    const pickFrom = (from, to, count) => {
      const pool = [];
      for (let i = from; i <= to; i++) pool.push(i);
      return rng.shuffle(pool).slice(0, count);
    };
    let indices;
    if (diff === 'easy') {
      indices = [...pickFrom(0, 9, 3), ...pickFrom(10, 19, 2)];
    } else if (diff === 'hard') {
      indices = [...pickFrom(20, 29, 2), ...pickFrom(30, 39, 3)];
    } else {
      indices = [
        ...pickFrom(0, 9, 1),
        ...pickFrom(10, 19, 2),
        ...pickFrom(20, 29, 1),
        ...pickFrom(30, 39, 1),
      ];
    }
    return indices.map((idx) => ({ idx, fx: rng.next() < 0.5, fy: rng.next() < 0.5 }));
  }


  /* ---------- Make: a level of your own (js/core/creator.js) ----------
     data: { v: 1, b: [{ x, y, w, h, a, k: 'target'|'hard'|'steel', c } | { t: 'w', x, y, s, a, k: 'steel' }], p: [[ax, ay, bx, by]] }
     The check: the rules below, and the maker cleared it in Test (a physics shot has no cheap solver). */
  const KINDS = ['target', 'hard', 'steel'];
  const MAX_ITEMS = 40, MAX_PORTALS = 2;
  const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
  function rcDamaged(d) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.b) || !Array.isArray(d.p) || d.b.length > MAX_ITEMS || d.p.length > MAX_PORTALS) return true;
    const okB = (b) => b && typeof b === 'object' && num(b.x, 0, W) && num(b.y, 0, H) && num(b.a || 0, -360, 360) && KINDS.includes(b.k) &&
      (b.t === 'w' ? b.k === 'steel' && num(b.s, 16, 140) : b.t == null && num(b.w, 6, 340) && num(b.h, 6, 340) && (b.k === 'steel' || (Number.isInteger(b.c) && b.c >= 0 && b.c < COLORS.length)));
    const okP = (p) => Array.isArray(p) && p.length === 4 && num(p[0], 0, W) && num(p[1], 0, H) && num(p[2], 0, W) && num(p[3], 0, H);
    return !d.b.every(okB) || !d.p.every(okP);
  }
  const customDef = (d, name) => ({ n: [name], b: d.b, p: d.p, sol: [W / 2, H - 80, -Math.PI / 2] });
  /** A free spot for the ball somewhere on the board (null = the board is full). */
  function openSpot(stage) {
    for (let y = H - 40; y >= 30; y -= 10) for (let x = 30; x <= W - 30; x += 10) if (canPlace(x, y, stage.shapes, stage.portals)) return { x, y };
    return null;
  }
  function validLevel(d) {
    if (rcDamaged(d)) return [T('This level is damaged.', 'Dit level is beschadigd.')];
    const e = [];
    if (!d.b.some((b) => b.k !== 'steel')) e.push(T('Add at least one coloured block to clear.', 'Voeg minstens één gekleurd blok toe om op te ruimen.'));
    if (d.p.some((p) => Math.hypot(p[0] - p[2], p[1] - p[3]) < 2 * PORTAL_R + 10)) e.push(T('The two ends of a portal are too close together.', 'De twee kanten van een portaal staan te dicht bij elkaar.'));
    if (!e.length && !openSpot(buildStage(customDef(d, ''), false, false))) e.push(T('There is no room left to place the ball.', 'Er is geen ruimte meer om de bal neer te zetten.'));
    return e;
  }
  const itemPts = (b) => (b.t === 'w' ? wedgePts(b.x, b.y, b.s, b.a) : rectPts(b.x, b.y, b.w, b.h, b.a));
  const itemFill = (b) => (b.k === 'steel' ? '#5E6B82' : COLORS[b.c || 0]);
  function thumbLevel(d) {
    const k = 0.1, ox = 6;
    let out = `<rect x="${ox}" y="0" width="36" height="48" rx="4" fill="#FBF6EA" stroke="#231F2A" stroke-width="1"/>`;
    d.p.forEach((p, i) => { out += `<circle cx="${(ox + p[0] * k).toFixed(1)}" cy="${(p[1] * k).toFixed(1)}" r="1.6" fill="${PORTAL_COLORS[i % 2]}"/><circle cx="${(ox + p[2] * k).toFixed(1)}" cy="${(p[3] * k).toFixed(1)}" r="1.6" fill="${PORTAL_COLORS[i % 2]}"/>`; });
    d.b.forEach((b) => { out += `<polygon points="${itemPts(b).map(([x, y]) => (ox + x * k).toFixed(1) + ',' + (y * k).toFixed(1)).join(' ')}" fill="${itemFill(b)}" stroke="#231F2A" stroke-width=".5"/>`; });
    return out;
  }
  function levelEditor(root, ed) {
    const { h } = ed;
    const d = ed.data;
    let tool = ed.setting('mk-tool', 'target'), colour = 0, sel = null, drag = null; // sel: { b } a block, or { p, end } a portal end
    const { wrap, cv, g, pt } = ed.canvas(W, H, h('div'));
    wrap.classList.add('rc-wrap', 'mk-rc-wrap');
    const snap = (v) => Math.round(v / 5) * 5;
    const clampX = (x) => Math.max(10, Math.min(W - 10, x)), clampY = (y) => Math.max(10, Math.min(H - 10, y));
    function hit(p) {
      for (let i = d.p.length - 1; i >= 0; i--) {
        const q = d.p[i];
        if (Math.hypot(q[0] - p.x, q[1] - p.y) < PORTAL_R + 4) return { p: q, end: 0 };
        if (Math.hypot(q[2] - p.x, q[3] - p.y) < PORTAL_R + 4) return { p: q, end: 1 };
      }
      for (let i = d.b.length - 1; i >= 0; i--) {
        const pts = itemPts(d.b[i]);
        if (pointInPoly(p.x, p.y, pts) || closestOnPoly(p.x, p.y, pts).d2 < 64) return { b: d.b[i] };
      }
      return null;
    }
    function add(p) {
      const x = clampX(snap(p.x)), y = clampY(snap(p.y));
      if (tool === 'portal') {
        if (d.p.length >= MAX_PORTALS) { App.toast(T('At most 2 portals', 'Maximaal 2 portalen')); return null; }
        const bx = x < W / 2 ? Math.min(W - 30, x + 160) : Math.max(30, x - 160);
        const q = [x, y, bx, y];
        d.p.push(q);
        return { p: q, end: 0 };
      }
      if (d.b.length >= MAX_ITEMS) { App.toast(T(`At most ${MAX_ITEMS} pieces`, `Maximaal ${MAX_ITEMS} stukken`)); return null; }
      const b = tool === 'wedge' ? { t: 'w', x, y, s: 50, a: 0, k: 'steel' }
        : tool === 'steel' ? { x, y, w: 100, h: 16, a: 0, k: 'steel' }
          : { x, y, w: 80, h: 20, a: 0, k: tool, c: colour };
      d.b.push(b);
      return { b };
    }
    function remove(it) {
      if (!it) return;
      if (it.b) d.b.splice(d.b.indexOf(it.b), 1);
      else d.p.splice(d.p.indexOf(it.p), 1);
      if (sel && (sel.b === it.b && sel.p === it.p)) sel = null;
    }
    ed.on(cv, 'pointerdown', (e) => {
      e.preventDefault();
      const p = pt(e);
      let it = hit(p);
      if (tool === 'erase') { if (it) { remove(it); ed.change(); renderSel(); render(); } return; }
      let fresh = false;
      if (!it) { it = add(p); fresh = true; if (!it) return; ed.change(); }
      sel = it;
      const at = it.b ? [it.b.x, it.b.y] : it.end ? [it.p[2], it.p[3]] : [it.p[0], it.p[1]];
      drag = { dx: at[0] - p.x, dy: at[1] - p.y, moved: fresh };
      cv.setPointerCapture(e.pointerId);
      renderSel(); render();
    });
    ed.on(cv, 'pointermove', (e) => {
      if (!drag || !sel) return;
      const p = pt(e), x = clampX(snap(p.x + drag.dx)), y = clampY(snap(p.y + drag.dy));
      if (sel.b) { if (sel.b.x === x && sel.b.y === y) return; sel.b.x = x; sel.b.y = y; }
      else if (sel.end) { sel.p[2] = x; sel.p[3] = y; } else { sel.p[0] = x; sel.p[1] = y; }
      drag.moved = true;
      render();
    });
    const up = () => { if (drag && drag.moved) ed.change(); drag = null; };
    ed.on(cv, 'pointerup', up);
    ed.on(cv, 'pointercancel', up);
    function render() {
      g.fillStyle = '#FBF6EA'; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(35,31,42,.1)';
      for (let y = 20; y < H; y += 20) for (let x = 20; x < W; x += 20) g.fillRect(x - 1, y - 1, 2, 2);
      d.p.forEach((q, i) => {
        g.strokeStyle = PORTAL_COLORS[i % 2]; g.lineWidth = 1.5; g.setLineDash([4, 5]);
        g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); g.stroke(); g.setLineDash([]);
        [[q[0], q[1]], [q[2], q[3]]].forEach(([x, y]) => {
          g.fillStyle = PORTAL_COLORS[i % 2]; g.strokeStyle = '#231F2A'; g.lineWidth = 2.5;
          g.beginPath(); g.arc(x, y, PORTAL_R, 0, Math.PI * 2); g.fill(); g.stroke();
          g.fillStyle = '#231F2A'; g.beginPath(); g.arc(x, y, PORTAL_R * 0.45, 0, Math.PI * 2); g.fill();
        });
      });
      d.b.forEach((b) => {
        const pts = itemPts(b);
        g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
        g.fillStyle = itemFill(b); g.fill(); g.strokeStyle = '#231F2A'; g.lineWidth = 2.5; g.stroke();
        if (b.k === 'hard') { g.fillStyle = 'rgba(255,255,255,.85)'; pts.forEach(([x, y]) => { g.beginPath(); g.arc(x + (b.x - x) * 0.18, y + (b.y - y) * 0.18, 2, 0, Math.PI * 2); g.fill(); }); }
      });
      if (sel) {
        g.strokeStyle = '#F2C641'; g.lineWidth = 3; g.setLineDash([6, 4]);
        if (sel.b) { const pts = itemPts(sel.b); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke(); }
        else { const [x, y] = sel.end ? [sel.p[2], sel.p[3]] : [sel.p[0], sel.p[1]]; g.beginPath(); g.arc(x, y, PORTAL_R + 5, 0, Math.PI * 2); g.stroke(); }
        g.setLineDash([]);
      }
      if (!d.b.length && !d.p.length) { g.fillStyle = 'rgba(35,31,42,.5)'; g.font = '600 14px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(T('Pick a piece and tap the board', 'Kies een stuk en tik op het bord'), W / 2, H / 2); }
    }
    // tools
    const TOOLS = () => [['target', T('Block', 'Blok')], ['hard', T('Tough block', 'Stevig blok')], ['steel', T('Steel', 'Staal')], ['wedge', T('Wedge', 'Wig')], ['portal', T('Portal', 'Portaal')], ['erase', T('Eraser', 'Gum')]];
    const tools = h('div', { class: 'mk-rc-tools' });
    function renderTools() {
      tools.replaceChildren(...TOOLS().map(([k, label]) => h('button', { class: 'mk-rc-tool t-' + k + (tool === k ? ' on' : ''), 'aria-pressed': String(tool === k), onclick: () => { tool = k; ed.setSetting('mk-tool', k); renderTools(); } },
        h('i', { style: { '--c': k === 'target' || k === 'hard' ? COLORS[colour] : '' } }), h('small', null, label))));
    }
    // the selected piece: its own card with the name, the steppers, the colour and Copy/Remove
    const selBox = ed.panel(null);
    selBox.classList.add('mk-rc-sel');
    const keysHint = h('p', { class: 'mk-hint mk-rc-keys' }, T('Arrows move the selected piece · [ ] turn it · Delete removes it', 'Pijltjes verplaatsen het gekozen stuk · [ ] draaien · Delete haalt het weg'));
    const change = (fn) => () => { if (!sel) return; fn(); ed.change(); render(); renderSel(); };
    const lim = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    function renderSel() {
      const b = sel && sel.b;
      const head = h('h3', { class: 'mk-tool-h' }, T('Selected piece', 'Gekozen stuk'));
      const swatches = h('div', { class: 'mk-rc-cols' }, COLORS.map((c, i) => h('button', { class: 'mk-rc-col' + ((b ? b.c : colour) === i ? ' on' : ''), style: { background: c }, 'aria-label': T('Colour ', 'Kleur ') + (i + 1),
        onclick: () => { colour = i; if (b && b.k !== 'steel') { b.c = i; ed.change(); render(); } renderSel(); renderTools(); } })));
      if (!sel) { selBox.replaceChildren(head, ed.hint(T('Tap a piece to select it, drag to move it.', 'Tik op een stuk om het te kiezen, sleep om het te verplaatsen.')), swatches, keysHint); return; }
      if (!b) {
        selBox.replaceChildren(head, h('p', { class: 'mk-rc-name' }, T('Portal', 'Portaal')), ed.hint(T('Drag both ends. The ball comes out of the other end in the same direction.', 'Sleep beide kanten. De bal komt in dezelfde richting uit de andere kant.')),
          ed.tools(ed.btn(T('Remove', 'Weghalen'), change(() => remove(sel)), 'ghost', 'x')), keysHint);
        return;
      }
      const row = (label, value, minus, plus) => h('div', { class: 'mk-rc-row' }, h('span', null, label), h('b', null, value), ed.btn('−', change(minus)), ed.btn('+', change(plus)));
      selBox.replaceChildren(...[
        head,
        h('p', { class: 'mk-rc-name' }, b.t === 'w' ? T('Wedge', 'Wig') : b.k === 'steel' ? T('Steel', 'Staal') : b.k === 'hard' ? T('Tough block (2 hits)', 'Stevig blok (2 treffers)') : T('Block', 'Blok')),
        row(T('Turn', 'Draai'), `${b.a || 0}°`, () => { b.a = ((b.a || 0) - 15 + 540) % 360 - 180; }, () => { b.a = ((b.a || 0) + 15 + 540) % 360 - 180; }),
        b.t === 'w' ? row(T('Size', 'Grootte'), b.s, () => { b.s = lim(b.s - 10, 20, 120); }, () => { b.s = lim(b.s + 10, 20, 120); })
          : row(T('Length', 'Lengte'), b.w, () => { b.w = lim(b.w - 10, 10, 320); }, () => { b.w = lim(b.w + 10, 10, 320); }),
        b.t === 'w' ? null : row(T('Thickness', 'Dikte'), b.h, () => { b.h = lim(b.h - 4, 8, 320); }, () => { b.h = lim(b.h + 4, 8, 320); }),
        b.k === 'steel' ? null : swatches,
        ed.tools(
          ed.btn(T('Copy', 'Kopie'), change(() => { if (d.b.length >= MAX_ITEMS) return; const c = Object.assign({}, b, { x: clampX(b.x + 20), y: clampY(b.y + 20) }); d.b.push(c); sel = { b: c }; }), '', 'copy'),
          ed.btn(T('Remove', 'Weghalen'), change(() => remove(sel)), 'ghost', 'x')),
        keysHint].filter(Boolean));
    }
    ed.keys((e) => {
      if (!sel) return;
      const mv = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key];
      if (mv) {
        e.preventDefault();
        if (sel.b) { sel.b.x = clampX(sel.b.x + mv[0]); sel.b.y = clampY(sel.b.y + mv[1]); }
        else if (sel.end) { sel.p[2] = clampX(sel.p[2] + mv[0]); sel.p[3] = clampY(sel.p[3] + mv[1]); } else { sel.p[0] = clampX(sel.p[0] + mv[0]); sel.p[1] = clampY(sel.p[1] + mv[1]); }
      } else if (e.key === 'Delete' || e.key === 'Backspace') remove(sel);
      else if ((e.key === '[' || e.key === ']') && sel.b) sel.b.a = ((sel.b.a || 0) + (e.key === ']' ? 15 : -15) + 540) % 360 - 180;
      else return;
      ed.change(); render(); renderSel();
    });
    root.append(h('div', { class: 'mk-rc' },
      h('div', { class: 'mk-rc-left' }, wrap),
      h('div', { class: 'mk-rc-right' },
        ed.panel(T('Pieces', 'Stukken'), tools, ed.hint(T('Pick a piece, then tap the board to put it down.', 'Kies een stuk en tik dan op het bord om het neer te zetten.'))),
        selBox)));
    renderTools(); renderSel(); render();
  }
  const CREATE = {
    check: 'beaten',
    blank: () => ({ v: 1, b: [{ x: 180, y: 140, w: 120, h: 20, a: 0, k: 'target', c: 0 }, { x: 180, y: 300, w: 120, h: 20, a: 0, k: 'target', c: 5 }], p: [] }),
    editor: levelEditor,
    validate: validLevel,
    summary: (d) => { const n = d.b.filter((b) => b.k !== 'steel').length; return T(`${n} ${n === 1 ? 'block' : 'blocks'}`, `${n} ${n === 1 ? 'blok' : 'blokken'}`) + (d.p.length ? T(` · ${d.p.length} ${d.p.length === 1 ? 'portal' : 'portals'}`, ` · ${d.p.length} ${d.p.length === 1 ? 'portaal' : 'portalen'}`) : ''); },
    thumb: thumbLevel,
    css: `
    .mk-rc { display: flex; flex-direction: column; gap: 16px; align-items: center; width: 100%; }
    .mk-rc-left { width: 100%; max-width: 400px; }
    .mk-rc-wrap { cursor: pointer; }
    .mk-rc-wrap canvas { width: 100%; display: block; touch-action: none; }
    .mk-rc-right { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 400px; }
    @container mk-stage (min-width: 680px) {
      .mk-rc { display: grid; grid-template-columns: minmax(0, 400px) minmax(240px, 300px); justify-content: center; align-items: start; gap: 22px; }
    }
    .mk-rc-tools { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .mk-rc-tool { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; min-height: 62px; padding: 8px 4px; border-radius: var(--r-sm); border: 2px solid var(--edge); background: var(--surface-2); color: var(--ink); box-shadow: var(--toy-sm); font: inherit; cursor: pointer; transition: transform .08s, box-shadow .08s; }
    .mk-rc-tool:active { transform: translateY(2px); box-shadow: none; }
    .mk-rc-tool.on { background: var(--hi); color: var(--hi-ink); }
    .mk-rc-tool i { width: 34px; height: 12px; border-radius: 3px; border: 2px solid #231F2A; background: var(--c); }
    .mk-rc-tool.t-hard i { box-shadow: inset 0 0 0 2px rgba(255, 255, 255, .7); }
    .mk-rc-tool.t-steel i { background: #5E6B82; height: 8px; }
    .mk-rc-tool.t-wedge i { width: 0; height: 0; border-radius: 0; border: 0; border-left: 14px solid #5E6B82; border-top: 14px solid transparent; background: none; }
    .mk-rc-tool.t-portal i { width: 16px; height: 16px; border-radius: 50%; background: #2E9C9A; }
    .mk-rc-tool.t-erase i { width: 16px; height: 16px; border-radius: 4px; background: var(--surface); border-style: dashed; border-color: var(--ink-2); }
    .mk-rc-tool small { font: 750 12px/1.1 var(--round); }
    .mk-rc-name { margin: 0; font: 850 15px var(--round); color: var(--ink); }
    .mk-rc-row { display: flex; align-items: center; gap: 6px; font-size: 14px; }
    .mk-rc-row span { flex: 1; color: var(--ink-2); }
    .mk-rc-row b { min-width: 44px; text-align: right; font: 800 14px var(--round); font-variant-numeric: tabular-nums; }
    .mk-rc-row .btn { min-width: 44px; font-size: 18px; }
    .mk-rc-cols { display: grid; grid-template-columns: repeat(8, minmax(0, 34px)); gap: 6px; padding: 3px 0; }
    .mk-rc-col { width: 100%; aspect-ratio: 1; border-radius: 8px; border: 2px solid #231F2A; cursor: pointer; padding: 0; }
    .mk-rc-col.on { outline: 3px solid var(--accent); outline-offset: 2px; }
    @media (pointer: coarse) { .mk-rc-keys { display: none; } }
    `,
  };

  /* ---------- registration ---------- */
  App.register({
    id: 'ricochet',
    name: T('Ricochet', 'Kaats'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-08',
    changes: [
      { by: 'IAMichan', date: '2026-12-08', what: T('Make your own levels in the editor and share them in the gallery.', 'Maak je eigen levels in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the ball speed and size, the aim line, the limits of a shot and the length of a course.', 'Zandbak: speel met de snelheid en grootte van de bal, de richtlijn, de grenzen van een schot en de lengte van een reeks.') },
    ],
    tune: TUNE,
    desc: T(
      'Clear every block in a single shot with clever angled bounces.',
      'Ruim alle blokken in één schot op met slimme schuine stuiters.'
    ),
    tags: 'ricochet bounce physics okay angles portals puzzle kaatsen stuiteren hoeken portalen',
    badge: T('New', 'Nieuw'),
    daily: true,
    score: { unit: 'moves', better: 'min' },
    icon: '<rect x="3" y="4" width="8" height="3.5" rx="1"/><rect x="14" y="10" width="7" height="3.5" rx="1"/><path d="M5 19l5.5-9.5L17 15" stroke-dasharray="2 2"/><circle cx="18.5" cy="17.5" r="2.2"/>',
    art: (function () {
      const K = '#231F2A';
      const O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
      return (
        `<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" ${O}/>` +
        `<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>` +
        `<ellipse cx="24" cy="41.5" rx="15" ry="2.6" fill="rgba(35,31,42,.24)"/>` +
        `<rect x="7" y="7" width="34" height="33" rx="6" fill="#FBF6EA" ${O}/>` +
        `<path d="M13 33.5L17.5 17L30.5 23.5L26 33.5" fill="none" stroke="#231F2A" stroke-width="1.8" stroke-dasharray="2.6 2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<g transform="rotate(-14 17 13.5)"><rect x="10.5" y="10.5" width="13" height="5.5" rx="2" fill="#F2C641" ${O}/></g>` +
        `<rect x="28.5" y="16" width="6.5" height="14" rx="2" fill="#3A78C9" ${O}/>` +
        `<polygon points="21,36 33,36 33,27" fill="#5D6A80" ${O}/>` +
        `<circle cx="13" cy="34.2" r="4" fill="${K}"/>` +
        `<circle cx="13" cy="33" r="4" fill="#FFFCF5" ${O}/>` +
        `<circle cx="11.7" cy="31.7" r="1.1" fill="#F2C641"/>`
      );
    })(),
    bestLabel: (rec) => {
      const b = rec.get('best:score', null);
      if (b != null) return b + T(b === 1 ? ' shot' : ' shots', b === 1 ? ' schot' : ' schoten');
      const w = rec.get('stat:wins', 0);
      return w ? T(`${w} cleared`, `${w} opgelost`) : null;
    },
    controls: [
      { keys: 'Arrows', pad: 'dpad', touch: T('Press on an open spot', 'Druk op een open plek'), do: T('Move the cannon', 'Kanon verplaatsen') },
      { keys: ['A', 'D'], pad: ['LT', 'RT'], touch: T('Drag', 'Slepen'), do: T('Turn (Shift: fine)', 'Draaien (Shift: fijn)') },
      { keys: ['Space', 'Enter'], pad: 'A', touch: T('Let go', 'Loslaten'), do: T('Shoot', 'Schieten') },
      { keys: 'R', pad: 'X', touch: T('Tap the Reset button', 'Tik op Herstel'), do: T('Reset', 'Opnieuw') },
      { keys: 'H', pad: 'RB', touch: T('Tap the Hint button', 'Tik op Hint'), do: T('Hint', 'Hint') },
    ],
    help: T(
      `<p>Place the ball anywhere in open space, drag to aim and release to shoot. Your goal is to clear <b>every coloured block in a single shot</b>.</p>
      <ul>
        <li><b>Drag forward</b> from your launch spot to aim; drag back to the start to cancel without spending a shot.</li>
        <li>If any coloured block remains when the ball flies off the board, all blocks reset and your previous shot stays visible as a faint <b>ghost line</b> so you can adjust your angle.</li>
        <li><b>Riveted blocks</b> take two hits (cracking on the first). <b>Dark steel</b> bars and 45° wedges never break. <b>Portals</b> teleport the ball while keeping its direction.</li>
        <li>Tap anywhere (or press <b>R</b>) while the ball is flying to cancel early. On a keyboard, arrows move your launch point, <b>A/D</b> or <b>[/]</b> rotate your aim (hold <b>Shift</b> for fine control) and <b>Space</b> shoots.</li>
      </ul>
      <p>In <b>Solo, Daily and Duel</b> you play a 5-stage course: fewest total shots wins. In the <b>40 levels</b> you solve one puzzle at a time: 3★ for 1 shot, 2★ for 2 shots.</p>`,
      `<p>Plaats de bal ergens in de open ruimte, sleep om te richten en laat los om te schieten. Je doel is om <b>alle gekleurde blokken in één schot</b> op te ruimen.</p>
      <ul>
        <li><b>Sleep vooruit</b> vanaf je startpunt om te richten; sleep terug naar het begin om te annuleren zonder een schot te verbruiken.</li>
        <li>Blijft er een gekleurd blok over als de bal van het bord vliegt, dan komen alle blokken terug en blijft je vorige schot zichtbaar als een vage <b>spooklijn</b> zodat je je hoek kunt bijstellen.</li>
        <li><b>Blokken met klinknagels</b> hebben twee treffers nodig (ze barsten bij de eerste). <b>Donker staal</b> en 45°-wiggen breken nooit. <b>Portalen</b> teleporteren de bal in dezelfde richting.</li>
        <li>Tik ergens (of druk op <b>R</b>) terwijl de bal vliegt om eerder te stoppen. Op een toetsenbord verplaatsen de pijltjes het startpunt, draaien <b>A/D</b> of <b>[/]</b> de richting (houd <b>Shift</b> ingedrukt voor fijn afstellen) en schiet <b>Spatie</b>.</li>
      </ul>
      <p>In <b>Solo, Dagelijks en Duel</b> speel je een reeks van 5 puzzels: zo min mogelijk schoten wint. In de <b>40 levels</b> los je één puzzel per keer op: 3★ voor 1 schot, 2★ voor 2 schoten.</p>`
    ),
    css,
    levels: {
      count: LEVELS.length,
      endless: false, // hand-made levels: no endless ones
      get(k) {
        const L = LEVELS[k - 1];
        const cnt = targetCount(L);
        return {
          options: { stage: k },
          goal: T(
            `${L.n[0]}: clear all ${cnt} blocks in 1 shot`,
            `${L.n[0]}: ruim alle ${cnt} blokken in 1 schot`
          ),
          stars: (r) => (r.score <= 1 ? 3 : r.score <= 2 ? 2 : 1),
          starsText: T('Stars: 3★ = 1 shot · 2★ ≤ 2 shots', 'Sterren: 3★ = 1 schot · 2★ ≤ 2 schoten'),
        };
      },
      worlds: [
        [T('First Bounces', 'Eerste stuiters'), 1],
        [T('Steel & Wedges', 'Staal & wiggen'), 11],
        [T('Double Trouble', 'Dubbel geraakt'), 21],
        [T('Portals', 'Portalen'), 31],
      ],
    },
    achievements: [
      {
        id: 'ace',
        name: T('Hole in One', 'In één keer'),
        desc: T('Clear a level on the first shot without hints.', 'Los een level op in één schot zonder hints.'),
        icon: 'starFill',
        test: (e) => e.win && e.mode === 'level' && e.score === 1 && e.data && !e.data.hints,
      },
      {
        id: 'flawless',
        name: T('Perfect Five', 'Vijf op een rij'),
        desc: T('Finish a 5-stage course in just 5 shots.', 'Voltooi een reeks van 5 puzzels in 5 schoten.'),
        icon: 'trophy',
        test: (e) => e.win && e.mode !== 'level' && e.score <= STAGES,
      },
      {
        id: 'chain',
        name: T('Pinball Wizard', 'Flipperkoning'),
        desc: T('Clear a puzzle with 8 or more bounces in one shot.', 'Ruim een puzzel op met 8 of meer stuiters in één schot.'),
        icon: 'bolt',
        test: (e) => e.win && e.data && e.data.maxBounces >= 8,
      },
      {
        id: 'portal',
        name: T('Through the Rift', 'Door de kloof'),
        desc: T('Clear a puzzle using a portal.', 'Los een puzzel op via een portaal.'),
        icon: 'medal',
        test: (e) => e.win && e.data && e.data.usedPortal,
      },
      {
        id: 'master',
        name: T('Angle Master', 'Hoekenmeester'),
        desc: T('Clear 30 puzzles in total.', 'Los in totaal 30 puzzels op.'),
        icon: 'crown',
        test: () => App.records('ricochet').get('stat:wins', 0) >= 30,
      },
    ],

    create: CREATE,
    mount(root, ctx) {
      const { h } = ctx;
      // Make: a level someone made plays like a single level, without hints (there is no stored solution)
      const custom = ctx.custom && !rcDamaged(ctx.custom) ? ctx.custom : null;
      const customName = custom ? String((ctx.session.creation && ctx.session.creation.title) || T('Own level', 'Eigen level')).slice(0, 40) : '';
      const isLevel = ctx.mode === 'level' || !!custom;
      const opt = (k, d) => (ctx.locked && !(k in (ctx.session.options || {})) ? d : ctx.option(k, d));
      const stageOpt = isLevel ? Math.max(1, Math.min(LEVELS.length, +opt('stage', 1))) : 0;
      const diff = isLevel ? 'level' : opt('lvl', 'normal');
      const best = ctx.best('score');
      // the physics values: the constants everywhere, other values only in the Sandbox; read every frame, so they apply at once
      const phys = Object.assign({}, PHYS);
      const readPhys = () => {
        phys.speed = ctx.tune('speed'); phys.r = ctx.tune('ball'); phys.aim = ctx.tune('aim');
        phys.bounces = ctx.tune('bounces'); phys.time = ctx.tune('time');
      };
      readPhys();

      /* ---------- course & resume state ---------- */
      const saved = ctx.load();
      let course;
      let stageIdx = 0;
      let totalShots = 0;
      let hintsUsed = 0;
      let maxBounces = 0;
      let usedPortal = false;

      if (isLevel) {
        course = [custom ? { def: customDef(custom, customName), fx: false, fy: false } : { idx: stageOpt - 1, fx: false, fy: false }];
        if (saved && saved.v === 1 && saved.level === stageOpt) {
          totalShots = saved.shots | 0;
          hintsUsed = saved.hints | 0;
        }
      } else {
        course = buildCourse(diff, ctx.rng);
        // a shorter or longer course (Sandbox): the extra puzzles come from all 40, with fresh random draws only then
        const nStages = ctx.tune('stages');
        if (nStages < course.length) course = course.slice(0, nStages);
        while (course.length < nStages) course.push({ idx: ctx.rand(LEVELS.length), fx: ctx.rng.next() < 0.5, fy: ctx.rng.next() < 0.5 });
        if (
          saved &&
          saved.v === 1 &&
          saved.diff === diff &&
          saved.seed === ctx.seed &&
          saved.stageIdx >= 0 &&
          saved.stageIdx < course.length
        ) {
          stageIdx = saved.stageIdx | 0;
          totalShots = saved.shots | 0;
          hintsUsed = saved.hints | 0;
          maxBounces = saved.maxBounces | 0;
          usedPortal = !!saved.usedPortal;
        }
      }

      /* ---------- UI ---------- */
      const bar = ctx.bar(
        isLevel
          ? [
              { key: 'sh', label: T('Shots', 'Schoten'), value: totalShots, hl: true },
              { key: 'bl', label: T('Blocks', 'Blokken'), value: '0' },
              { key: 'lv', label: 'Level', value: custom ? '★' : stageOpt },
            ]
          : [
              { key: 'sh', label: T('Shots', 'Schoten'), value: totalShots, hl: true },
              { key: 'st', label: T('Stage', 'Puzzel'), value: `${stageIdx + 1}/${course.length}` },
              { key: 'bl', label: T('Blocks', 'Blokken'), value: '0' },
              { key: 'best', label: T('Best', 'Record'), value: best != null ? best : '–' },
            ]
      );
      root.appendChild(bar);

      let stage = null;
      let state = 'aim'; // 'aim' | 'fly' | 'clear' | 'over'
      let ball = null;
      let acc = 0;
      let shotTime = 0;
      let shotBounces = 0;
      let shotPortal = false;
      let comboNote = 0;
      let trail = [];
      const particles = [];
      const rings = [];
      let ghost = null;
      let hintLevel = 0;
      let badPulse = null;
      let animT = 0;
      let t0 = 0;

      // Pointer & keyboard aiming state
      let dragging = false;
      let pid = null;
      let aimOrigin = null;
      let aimPt = null;
      let aimPreview = null;
      let kbMode = false;
      let kbPos = { x: W / 2, y: H - 80 };
      let kbAngle = -Math.PI / 2;

      const diffSeg = isLevel
        ? null
        : ctx.optionSeg(
            'lvl',
            [
              ['easy', T('Easy', 'Makkelijk')],
              ['normal', T('Normal', 'Normaal')],
              ['hard', T('Hard', 'Moeilijk')],
            ],
            'normal'
          );

      const hintBtn = custom ? null : ctx.btn(
        T('Hint', 'Hint'),
        () => {
          if (state === 'over' || state === 'clear') return;
          if (hintLevel < 2) {
            hintLevel++;
            hintsUsed++;
            ctx.tone(660 + hintLevel * 120, 0.08, 'sine', 0.04);
            saveProgress();
          }
        },
        '',
        'bulb'
      );

      const cancelBtn = ctx.btn(
        T('Reset', 'Herstel'),
        () => {
          if (state === 'fly') cancelShot();
          else if (state === 'aim' && ghost) {
            ghost = null;
            ctx.tone(300, 0.04, 'sine', 0.03);
          }
        },
        'ghost',
        'restart'
      );

      const newBtn =
        isLevel || ctx.locked
          ? null
          : ctx.btn(
              T('New', 'Nieuw'),
              () => {
                ctx.clearSave();
                ctx.restart();
              },
              'ghost',
              'restart'
            );

      const { wrap, cv, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('rc-wrap');
      const banner = h('div', { class: 'rc-banner' });
      wrap.appendChild(banner);

      // like every game: the actions under the board (the difficulty lives behind the gear)
      root.appendChild(h('div', { class: 'g-row' }, diffSeg, hintBtn, cancelBtn, newBtn));
      root.appendChild(
        h(
          'div',
          { class: 'rc-keys' },
          T(
            'Arrows move · A/D or [/] rotate (Shift: fine) · Space shoots · R resets · H hint',
            'Pijltjes verplaatsen · A/D of [/] draaien (Shift: fijn) · Spatie schiet · R herstelt · H hint'
          )
        )
      );

      /* ---------- theme palette cache ---------- */
      let pal = null;
      let palTheme = null;
      const palette = () => {
        const th = document.documentElement.dataset.theme || 'light';
        if (th !== palTheme) {
          palTheme = th;
          const dark = th === 'dark';
          pal = {
            dark,
            bg: dark ? '#1C2230' : ctx.css('--p-paper') || '#FBF6EA',
            dot: dark ? 'rgba(255,255,255,.07)' : 'rgba(35,31,42,.08)',
            corner: dark ? 'rgba(255,255,255,.16)' : 'rgba(35,31,42,.18)',
            ink: dark ? '#0F0D16' : ctx.css('--ill-ink') || '#231F2A',
            text: dark ? 'rgba(246,238,224,.55)' : 'rgba(35,31,42,.45)',
            steel: dark ? '#505E78' : '#5E6B82',
            steelHi: dark ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.26)',
            ball: '#FFFCF5',
            aim: dark ? '#F2C641' : '#231F2A',
            ghost: dark ? 'rgba(246,238,224,.24)' : 'rgba(35,31,42,.2)',
            shadow: dark ? 'rgba(0,0,0,.42)' : 'rgba(35,31,42,.22)',
            font: ctx.css('--round') || ctx.css('--font') || 'sans-serif',
          };
        }
        return pal;
      };

      /* ---------- stage lifecycle ---------- */
      function showBanner(msg, ms) {
        banner.textContent = msg;
        banner.classList.add('on');
        ctx.timeout(() => banner.classList.remove('on'), ms || 950);
      }

      function saveProgress() {
        if (isLevel) {
          ctx.save({ v: 1, level: stageOpt, shots: totalShots, hints: hintsUsed });
        } else {
          ctx.save({
            v: 1,
            diff,
            seed: ctx.seed,
            stageIdx,
            shots: totalShots,
            hints: hintsUsed,
            maxBounces,
            usedPortal,
          });
        }
      }

      function remainingTargets() {
        let n = 0;
        for (let i = 0; i < stage.shapes.length; i++) {
          const s = stage.shapes[i];
          if (s.kind !== 'steel' && s.alive) n++;
        }
        return n;
      }

      function syncBar() {
        bar.set('sh', totalShots);
        bar.set('bl', `${remainingTargets()}/${stage.totalTargets}`);
        if (!isLevel) bar.set('st', `${stageIdx + 1}/${course.length}`);
      }

      function loadCurrentStage() {
        const item = course[stageIdx];
        stage = buildStage(item.def || LEVELS[item.idx], item.fx, item.fy);
        for (const s of stage.shapes) s.spawn = 0;
        state = 'aim';
        wrap.classList.remove('flying');
        ball = null;
        trail = [];
        ghost = null;
        hintLevel = 0;
        aimOrigin = null;
        aimPt = null;
        aimPreview = null;
        dragging = false;
        pid = null;
        // Place keyboard cursor at a guaranteed open spot near center/bottom
        kbPos = findOpenCursor(W / 2, H - 82);
        kbAngle = -Math.PI / 2;
        syncBar();
      }

      function findOpenCursor(x, y) {
        if (canPlace(x, y, stage.shapes, stage.portals, phys.r)) return { x, y };
        for (let rad = 20; rad <= 180; rad += 20) {
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            const nx = Math.round(x + Math.cos(a) * rad);
            const ny = Math.round(y + Math.sin(a) * rad);
            if (canPlace(nx, ny, stage.shapes, stage.portals, phys.r)) return { x: nx, y: ny };
          }
        }
        return { x: stage.sol.x, y: stage.sol.y };
      }

      function resetBlocksAfterMiss() {
        for (const s of stage.shapes) {
          if (s.kind !== 'steel') {
            if (!s.alive || s.hp < s.maxHp) s.spawn = 0;
            s.alive = true;
            s.hp = s.maxHp;
            s.flash = 0;
          }
        }
        ball = null;
        state = 'aim';
        wrap.classList.remove('flying');
        syncBar();
      }

      function launch(sx, sy, angle) {
        if (state !== 'aim') return;
        if (!canPlace(sx, sy, stage.shapes, stage.portals, phys.r)) {
          badPulse = { x: sx, y: sy, t: 0.35 };
          ctx.sfx.bad();
          return;
        }
        if (!t0) t0 = performance.now();
        totalShots++;
        shotTime = 0;
        shotBounces = 0;
        shotPortal = false;
        comboNote = 0;
        acc = 0;
        trail = [{ x: sx, y: sy, a: 1 }];
        const prev = tracePreview(sx, sy, angle, stage.shapes, stage.portals, phys);
        ghost = { x: sx, y: sy, angle, segs: prev.segs };
        ball = { x: sx, y: sy, vx: Math.cos(angle) * phys.speed, vy: Math.sin(angle) * phys.speed, pcd: 0 };
        state = 'fly';
        wrap.classList.add('flying');
        ctx.tone(420, 0.045, 'triangle', 0.04);
        syncBar();
        saveProgress();
      }

      function cancelShot() {
        if (state !== 'fly') return;
        ctx.tone(240, 0.06, 'sine', 0.035);
        resetBlocksAfterMiss();
      }

      function spawnShards(s) {
        const col = COLORS[s.col % COLORS.length];
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
          const sp = 60 + Math.random() * 140;
          particles.push({
            x: s.cx + (Math.random() - 0.5) * 20,
            y: s.cy + (Math.random() - 0.5) * 14,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 30,
            size: 4 + Math.random() * 4,
            rot: Math.random() * Math.PI,
            vr: (Math.random() - 0.5) * 10,
            col,
            t: 0.52,
            maxT: 0.52,
          });
        }
        rings.push({ x: s.cx, y: s.cy, r: 10, maxR: 38, col, t: 0.36, maxT: 0.36 });
      }

      function spawnSparks(x, y, col, count) {
        for (let i = 0; i < count; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 45 + Math.random() * 100;
          particles.push({
            x,
            y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            size: 2.8 + Math.random() * 2.2,
            rot: 0,
            vr: 0,
            col,
            t: 0.3,
            maxT: 0.3,
          });
        }
      }

      function onStageCleared() {
        state = 'clear';
        wrap.classList.remove('flying');
        ball = null;
        if (shotBounces > maxBounces) maxBounces = shotBounces;
        if (shotPortal) usedPortal = true;
        ctx.setStat('wins', ctx.stat('wins', 0) + 1);
        ctx.sfx.win();
        ctx.vibrate(20);

        const isLast = stageIdx >= course.length - 1;
        if (isLast) {
          state = 'over';
          ctx.clearSave();
          const time = t0 ? Math.round((performance.now() - t0) / 1000) : 0;
          if (!isLevel && ctx.mode === 'solo') ctx.setBest('score', totalShots, 'min');
          showBanner(
            isLevel
              ? totalShots === 1
                ? T('One-shot clear!', 'In één schot!')
                : T('Cleared!', 'Opgeruimd!')
              : T('Course complete!', 'Reeks voltooid!'),
            850
          );
          ctx.timeout(() => {
            const title = isLevel
              ? totalShots === 1
                ? T('Bullseye!', 'Roos!')
                : T('Level cleared', 'Level gehaald')
              : totalShots <= course.length
                ? T('Flawless course!', 'Foutloze reeks!')
                : T('Course complete', 'Reeks voltooid');
            const text = isLevel
              ? totalShots === 1
                ? T('Cleared on the very first shot.', 'Opgeruimd met je allereerste schot.')
                : T(`Cleared in ${totalShots} shots.`, `Opgeruimd in ${totalShots} schoten.`)
              : T(
                  `All ${course.length} puzzles cleared in ${totalShots} shots.`,
                  `Alle ${course.length} puzzels opgelost in ${totalShots} schoten.`
                );
            ctx.finish({
              win: true,
              score: totalShots,
              data: {
                shots: totalShots,
                hints: hintsUsed,
                maxBounces,
                usedPortal,
                stages: course.length,
                level: stageOpt,
                time,
              },
              title,
              text,
              stats: [
                [T('Shots', 'Schoten'), totalShots],
                [T('Max bounces', 'Max stuiters'), maxBounces],
                [T('Time', 'Tijd'), ctx.fmtTime(time)],
              ],
            });
          }, 900);
        } else {
          showBanner(T(`Stage ${stageIdx + 1} cleared!`, `Puzzel ${stageIdx + 1} gehaald!`), 850);
          stageIdx++;
          saveProgress();
          ctx.timeout(() => {
            loadCurrentStage();
          }, 900);
        }
      }

      /* ---------- physics loop ---------- */
      function stepPhysics() {
        if (!ball || state !== 'fly') return;
        shotTime += FIXED_DT;
        const ev = stepBall(ball, stage.shapes, stage.portals, phys.r);

        if (ev.warped) {
          shotPortal = true;
          const p = ev.warped.portal;
          const col = PORTAL_COLORS[p.col];
          if (ev.warped.from === 'a') {
            p.pulseA = 1;
            p.pulseB = 1;
          } else {
            p.pulseB = 1;
            p.pulseA = 1;
          }
          rings.push({ x: ev.warped.fx, y: ev.warped.fy, r: 8, maxR: 30, col, t: 0.32, maxT: 0.32 });
          rings.push({ x: ev.warped.tx, y: ev.warped.ty, r: 26, maxR: 8, col, t: 0.28, maxT: 0.28 });
          trail.push({ x: ev.warped.fx, y: ev.warped.fy, a: 0.85, cut: true });
          trail.push({ x: ev.warped.tx, y: ev.warped.ty, a: 1 });
          ctx.tone(988, 0.09, 'sine', 0.045);
          ctx.tone(1318, 0.08, 'triangle', 0.03);
        }

        if (ev.hitInfo) {
          const s = ev.hitInfo.shape;
          shotBounces++;
          s.flash = 1;
          if (s.kind === 'steel') {
            rings.push({ x: ev.hitInfo.qx, y: ev.hitInfo.qy, r: 4, maxR: 18, col: '#9AA6BC', t: 0.22, maxT: 0.22 });
            spawnSparks(ev.hitInfo.qx, ev.hitInfo.qy, '#D7DFEE', 4);
            ctx.tone(210 + (shotBounces % 4) * 18, 0.045, 'triangle', 0.032);
          } else {
            s.hp--;
            if (s.hp <= 0) {
              s.alive = false;
              spawnShards(s);
              const freq = NOTES[Math.min(NOTES.length - 1, comboNote++)];
              ctx.tone(freq, 0.14, 'triangle', 0.06);
              ctx.vibrate(8);
              syncBar();
              if (remainingTargets() === 0) {
                onStageCleared();
                return;
              }
            } else {
              spawnSparks(ev.hitInfo.qx, ev.hitInfo.qy, COLORS[s.col % COLORS.length], 6);
              rings.push({
                x: ev.hitInfo.qx,
                y: ev.hitInfo.qy,
                r: 5,
                maxR: 22,
                col: COLORS[s.col % COLORS.length],
                t: 0.25,
                maxT: 0.25,
              });
              ctx.tone(360, 0.08, 'triangle', 0.05);
              ctx.vibrate(10);
            }
          }
        }

        if (ev.out || shotTime >= phys.time || shotBounces >= phys.bounces) {
          ctx.tone(220, 0.09, 'sine', 0.035);
          resetBlocksAfterMiss();
        }
      }

      /* ---------- pointer input ---------- */
      ctx.on(cv, 'pointerdown', (e) => {
        if (state === 'over' || state === 'clear') return;
        if (e.button != null && e.button > 0) return;
        kbMode = false;
        if (state === 'fly') {
          e.preventDefault();
          cancelShot();
          return;
        }
        if (pid !== null) return;
        const p = pt(e);
        if (!canPlace(p.x, p.y, stage.shapes, stage.portals, phys.r)) {
          badPulse = { x: p.x, y: p.y, t: 0.35 };
          ctx.tone(180, 0.05, 'sine', 0.03);
          return;
        }
        pid = e.pointerId;
        dragging = true;
        aimOrigin = { x: p.x, y: p.y };
        aimPt = { x: p.x, y: p.y };
        aimPreview = null;
        try {
          cv.setPointerCapture(pid);
        } catch (_err) {
          /* synthetic pointer event */
        }
        e.preventDefault();
      });

      ctx.on(cv, 'pointermove', (e) => {
        if (!dragging || e.pointerId !== pid) return;
        const p = pt(e);
        aimPt = { x: p.x, y: p.y };
        const dx = aimPt.x - aimOrigin.x;
        const dy = aimPt.y - aimOrigin.y;
        const dist = Math.hypot(dx, dy);
        if (dist >= CANCEL_DIST) {
          aimPreview = tracePreview(aimOrigin.x, aimOrigin.y, Math.atan2(dy, dx), stage.shapes, stage.portals, phys);
        } else {
          aimPreview = null;
        }
      });

      function endDrag(e, canceled) {
        if (!dragging || e.pointerId !== pid) return;
        dragging = false;
        pid = null;
        const orig = aimOrigin;
        const cur = aimPt;
        aimOrigin = null;
        aimPt = null;
        aimPreview = null;
        if (canceled || !orig || !cur) return;
        const dx = cur.x - orig.x;
        const dy = cur.y - orig.y;
        if (Math.hypot(dx, dy) >= CANCEL_DIST) {
          launch(orig.x, orig.y, Math.atan2(dy, dx));
        }
      }

      ctx.on(cv, 'pointerup', (e) => endDrag(e, false));
      ctx.on(cv, 'pointercancel', (e) => endDrag(e, true));

      /* ---------- keyboard input ---------- */
      ctx.keys((e) => {
        if (state === 'over' || state === 'clear') return;
        const k = e.key;
        if (k === 'r' || k === 'R') {
          e.preventDefault();
          if (state === 'fly') cancelShot();
          return;
        }
        if (k === 'h' || k === 'H') {
          e.preventDefault();
          if (hintBtn) hintBtn.click();
          return;
        }
        const fine = e.shiftKey;
        const moveStep = fine ? 2 : 10;
        const rotStep = ((fine ? 1 : 5) * Math.PI) / 180;
        if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') {
          e.preventDefault();
          kbMode = true;
          if (k === 'ArrowLeft') kbPos.x = Math.max(20, kbPos.x - moveStep);
          else if (k === 'ArrowRight') kbPos.x = Math.min(W - 20, kbPos.x + moveStep);
          else if (k === 'ArrowUp') kbPos.y = Math.max(20, kbPos.y - moveStep);
          else kbPos.y = Math.min(H - 20, kbPos.y + moveStep);
          return;
        }
        if (k === 'a' || k === 'A' || k === '[' || k === 'q' || k === 'Q') {
          e.preventDefault();
          kbMode = true;
          kbAngle -= rotStep;
          return;
        }
        if (k === 'd' || k === 'D' || k === ']' || k === 'e' || k === 'E') {
          e.preventDefault();
          kbMode = true;
          kbAngle += rotStep;
          return;
        }
        if (k === ' ' || k === 'Enter') {
          if (e.target && e.target.closest && e.target.closest('button, a, .choice, input, select')) return;
          e.preventDefault();
          if (state === 'fly') {
            cancelShot();
          } else {
            kbMode = true;
            launch(kbPos.x, kbPos.y, kbAngle);
          }
        }
      });

      /* ---------- drawing helpers ---------- */
      function tracePoly(pts, ox, oy) {
        g.beginPath();
        g.moveTo(pts[0][0] + ox, pts[0][1] + oy);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0] + ox, pts[i][1] + oy);
        g.closePath();
      }

      function drawShape(s, P) {
        if (!s.alive) return;
        const scale = s.spawn < 1 ? 0.55 + 0.45 * Math.sin((s.spawn * Math.PI) / 2) : 1;
        g.save();
        if (scale < 0.999) {
          g.translate(s.cx, s.cy);
          g.scale(scale, scale);
          g.translate(-s.cx, -s.cy);
        }

        // Ground shadow
        tracePoly(s.pts, 0, 3);
        g.fillStyle = P.shadow;
        g.fill();

        // Fill
        const baseCol = s.kind === 'steel' ? P.steel : COLORS[s.col % COLORS.length];
        tracePoly(s.pts, 0, 0);
        g.fillStyle = baseCol;
        g.fill();

        // Clipped surface detail (highlight, bevel, rivets, cracks)
        g.save();
        tracePoly(s.pts, 0, 0);
        g.clip();

        if (s.kind === 'steel') {
          // Metallic sheen stripes
          g.strokeStyle = P.steelHi;
          g.lineWidth = 7;
          g.beginPath();
          g.moveTo(s.cx - 50, s.cy - 50);
          g.lineTo(s.cx + 50, s.cy + 50);
          g.moveTo(s.cx - 32, s.cy - 68);
          g.lineTo(s.cx + 68, s.cy + 32);
          g.stroke();
        } else {
          // Top gloss highlight along first edge
          g.strokeStyle = 'rgba(255,255,255,.38)';
          g.lineWidth = 4;
          g.beginPath();
          g.moveTo(s.pts[0][0], s.pts[0][1]);
          g.lineTo(s.pts[1][0], s.pts[1][1]);
          g.stroke();

          if (s.kind === 'hard' && s.hp === 1) {
            // Subtle pale wash + crisp crack on damaged 2-hit block
            g.fillStyle = 'rgba(255,255,255,.2)';
            g.fillRect(s.cx - 120, s.cy - 120, 240, 240);
          }
        }
        g.restore();

        // Rivets on steel & sturdy 2-hit blocks
        if (s.kind === 'steel' || s.kind === 'hard') {
          g.fillStyle = P.ink;
          for (let i = 0; i < s.pts.length; i++) {
            const rx = s.cx + (s.pts[i][0] - s.cx) * 0.72;
            const ry = s.cy + (s.pts[i][1] - s.cy) * 0.72;
            g.beginPath();
            g.arc(rx, ry, s.kind === 'hard' ? 2 : 1.5, 0, Math.PI * 2);
            g.fill();
          }
        }

        // Jagged crack across a damaged hard block
        if (s.kind === 'hard' && s.hp === 1) {
          const mx = (s.pts[0][0] + s.pts[1][0]) / 2;
          const my = (s.pts[0][1] + s.pts[1][1]) / 2;
          const bx = (s.pts[2][0] + s.pts[3][0]) / 2;
          const by = (s.pts[2][1] + s.pts[3][1]) / 2;
          const vx = bx - mx;
          const vy = by - my;
          const px = -vy * 0.16;
          const py = vx * 0.16;
          g.strokeStyle = P.ink;
          g.lineWidth = 1.8;
          g.lineJoin = 'round';
          g.beginPath();
          g.moveTo(mx, my);
          g.lineTo(mx + vx * 0.35 + px, my + vy * 0.35 + py);
          g.lineTo(mx + vx * 0.65 - px, my + vy * 0.65 - py);
          g.lineTo(bx, by);
          g.stroke();
        }

        // Hit flash
        if (s.flash > 0) {
          tracePoly(s.pts, 0, 0);
          g.fillStyle = `rgba(255,255,255,${(s.flash * 0.65).toFixed(2)})`;
          g.fill();
        }

        // Bold illustrated ink outline
        tracePoly(s.pts, 0, 0);
        g.strokeStyle = P.ink;
        g.lineWidth = 2;
        g.lineJoin = 'round';
        g.stroke();

        g.restore();
      }

      function drawPortalEnd(x, y, col, pairIdx, pulse, P) {
        const r = PORTAL_R + pulse * 3;
        // Soft aura
        g.fillStyle = col;
        g.globalAlpha = 0.16 + pulse * 0.2;
        g.beginPath();
        g.arc(x, y, r + 5, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 1;

        // Outer ring with dark ink outline
        g.lineWidth = 5.4;
        g.strokeStyle = P.ink;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.stroke();

        g.lineWidth = 2.6;
        g.strokeStyle = col;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.stroke();

        // Spinning inner orbit
        g.save();
        g.translate(x, y);
        g.rotate(animT * (pairIdx === 0 ? 1.8 : -1.8));
        g.strokeStyle = col;
        g.lineWidth = 1.6;
        g.setLineDash([4, 4]);
        g.beginPath();
        g.arc(0, 0, r - 5, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
        g.restore();

        // Pair glyph in center (dot vs diamond for colour-independent clarity)
        g.fillStyle = col;
        if (pairIdx === 0) {
          g.beginPath();
          g.arc(x, y, 3, 0, Math.PI * 2);
          g.fill();
        } else {
          g.beginPath();
          g.moveTo(x, y - 4);
          g.lineTo(x + 4, y);
          g.lineTo(x, y + 4);
          g.lineTo(x - 4, y);
          g.closePath();
          g.fill();
        }
      }

      function drawBall(x, y, P, alpha) {
        g.save();
        g.globalAlpha = alpha == null ? 1 : alpha;
        g.fillStyle = P.shadow;
        g.beginPath();
        g.arc(x, y + 2.5, phys.r, 0, Math.PI * 2);
        g.fill();

        g.fillStyle = P.ball;
        g.beginPath();
        g.arc(x, y, phys.r, 0, Math.PI * 2);
        g.fill();

        g.strokeStyle = P.ink;
        g.lineWidth = 2;
        g.stroke();

        g.fillStyle = '#F2C641';
        g.beginPath();
        g.arc(x - 2.2, y - 2.2, 1.8, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      function drawDashedPath(segs, color, width, dash) {
        g.save();
        g.strokeStyle = color;
        g.lineWidth = width;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.setLineDash(dash);
        for (const pts of segs) {
          if (pts.length < 2) continue;
          g.beginPath();
          g.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
          g.stroke();
        }
        g.restore();
      }

      function draw() {
        const P = palette();
        // Board paper background
        g.fillStyle = P.bg;
        g.fillRect(0, 0, W, H);

        // Architectural dot grid
        g.fillStyle = P.dot;
        for (let y = 24; y < H; y += 24) {
          for (let x = 24; x < W; x += 24) {
            g.beginPath();
            g.arc(x, y, 1.2, 0, Math.PI * 2);
            g.fill();
          }
        }

        // Open-border corner brackets
        g.strokeStyle = P.corner;
        g.lineWidth = 2;
        g.lineCap = 'round';
        const m = 10;
        const cl = 14;
        g.beginPath();
        g.moveTo(m, m + cl);
        g.lineTo(m, m);
        g.lineTo(m + cl, m);
        g.moveTo(W - m - cl, m);
        g.lineTo(W - m, m);
        g.lineTo(W - m, m + cl);
        g.moveTo(m, H - m - cl);
        g.lineTo(m, H - m);
        g.lineTo(m + cl, H - m);
        g.moveTo(W - m - cl, H - m);
        g.lineTo(W - m, H - m);
        g.lineTo(W - m, H - m - cl);
        g.stroke();

        // Subtle stage watermark at top
        g.fillStyle = P.text;
        g.font = `700 12px ${P.font}`;
        g.textAlign = 'center';
        g.textBaseline = 'top';
        const title = custom
          ? stage.name[0]
          : isLevel
          ? `L${String(stageOpt).padStart(2, '0')} · ${stage.name[0]}`
          : `${stageIdx + 1}/${course.length} · ${stage.name[0]}`;
        g.fillText(title, W / 2, 12);

        // Last-shot ghost line
        if (ghost && state === 'aim') {
          drawDashedPath(ghost.segs, P.ghost, 2, [4, 6]);
          g.strokeStyle = P.ghost;
          g.lineWidth = 1.6;
          g.beginPath();
          g.arc(ghost.x, ghost.y, phys.r + 2, 0, Math.PI * 2);
          g.stroke();
        }

        // Hint overlay
        if (hintLevel >= 1 && state === 'aim') {
          const pulse = 1 + Math.sin(animT * 5) * 0.1;
          const { x: hx, y: hy, a: ha } = stage.sol;
          g.save();
          g.strokeStyle = '#F2C641';
          g.fillStyle = 'rgba(242,198,65,.18)';
          g.lineWidth = 2.4;
          g.setLineDash([5, 4]);
          g.beginPath();
          g.arc(hx, hy, 20 * pulse, 0, Math.PI * 2);
          g.fill();
          g.stroke();
          g.setLineDash([]);
          if (hintLevel >= 2) {
            const ex = hx + Math.cos(ha) * 44;
            const ey = hy + Math.sin(ha) * 44;
            g.strokeStyle = P.ink;
            g.lineWidth = 4.6;
            g.lineCap = 'round';
            g.beginPath();
            g.moveTo(hx, hy);
            g.lineTo(ex, ey);
            g.stroke();
            g.strokeStyle = '#F2C641';
            g.lineWidth = 2.4;
            g.beginPath();
            g.moveTo(hx, hy);
            g.lineTo(ex, ey);
            g.stroke();
            // Arrowhead
            const head = 8;
            g.fillStyle = '#F2C641';
            g.strokeStyle = P.ink;
            g.lineWidth = 1.6;
            g.beginPath();
            g.moveTo(ex + Math.cos(ha) * 5, ey + Math.sin(ha) * 5);
            g.lineTo(ex + Math.cos(ha + 2.4) * head, ey + Math.sin(ha + 2.4) * head);
            g.lineTo(ex + Math.cos(ha - 2.4) * head, ey + Math.sin(ha - 2.4) * head);
            g.closePath();
            g.fill();
            g.stroke();
          }
          g.restore();
        }

        // Portals
        for (const p of stage.portals) {
          const col = PORTAL_COLORS[p.col];
          drawPortalEnd(p.ax, p.ay, col, p.col, p.pulseA, P);
          drawPortalEnd(p.bx, p.by, col, p.col, p.pulseB, P);
        }

        // Blocks & wedges
        for (const s of stage.shapes) drawShape(s, P);

        // Expanding rings
        for (const r of rings) {
          const p = 1 - r.t / r.maxT;
          const rad = r.r + (r.maxR - r.r) * p;
          g.save();
          g.globalAlpha = Math.max(0, 1 - p);
          g.strokeStyle = r.col;
          g.lineWidth = 2.5 * (1 - p * 0.5);
          g.beginPath();
          g.arc(r.x, r.y, Math.max(1, rad), 0, Math.PI * 2);
          g.stroke();
          g.restore();
        }

        // Particles
        for (const ptc of particles) {
          g.save();
          g.globalAlpha = Math.max(0, ptc.t / ptc.maxT);
          g.translate(ptc.x, ptc.y);
          g.rotate(ptc.rot);
          g.fillStyle = ptc.col;
          g.fillRect(-ptc.size / 2, -ptc.size / 2, ptc.size, ptc.size * 0.72);
          g.strokeStyle = P.ink;
          g.lineWidth = 1.1;
          g.strokeRect(-ptc.size / 2, -ptc.size / 2, ptc.size, ptc.size * 0.72);
          g.restore();
        }

        // Invalid placement pulse
        if (badPulse) {
          g.save();
          g.globalAlpha = Math.max(0, badPulse.t / 0.35);
          g.strokeStyle = '#D6453D';
          g.lineWidth = 2.2;
          g.beginPath();
          g.arc(badPulse.x, badPulse.y, 12 + (0.35 - badPulse.t) * 28, 0, Math.PI * 2);
          g.stroke();
          g.restore();
        }

        // Ball trail
        if (trail.length > 1) {
          for (let i = 0; i < trail.length; i++) {
            const tr = trail[i];
            if (tr.cut) continue;
            g.fillStyle = P.aim;
            g.globalAlpha = tr.a * 0.35;
            g.beginPath();
            g.arc(tr.x, tr.y, 1.5 + tr.a * 2.4, 0, Math.PI * 2);
            g.fill();
          }
          g.globalAlpha = 1;
        }

        // Active aiming preview (pointer drag OR keyboard mode)
        if (state === 'aim') {
          let sx = null;
          let sy = null;
          let preview = null;
          let valid = true;
          let canceledZone = false;

          if (dragging && aimOrigin && aimPt) {
            sx = aimOrigin.x;
            sy = aimOrigin.y;
            const d = Math.hypot(aimPt.x - sx, aimPt.y - sy);
            canceledZone = d < CANCEL_DIST;
            preview = aimPreview;
          } else if (kbMode) {
            sx = kbPos.x;
            sy = kbPos.y;
            valid = canPlace(sx, sy, stage.shapes, stage.portals, phys.r);
            if (valid) preview = tracePreview(sx, sy, kbAngle, stage.shapes, stage.portals, phys);
          }

          if (sx != null) {
            if (preview && preview.segs.length) {
              drawDashedPath(preview.segs, P.aim, 2.2, [5, 6]);
              if (preview.impact) {
                g.fillStyle = '#F2C641';
                g.strokeStyle = P.ink;
                g.lineWidth = 1.6;
                g.beginPath();
                g.arc(preview.impact.bx, preview.impact.by, 4, 0, Math.PI * 2);
                g.fill();
                g.stroke();
              }
            }
            // Launch origin halo ring
            g.strokeStyle = !valid ? '#D6453D' : canceledZone ? P.text : P.aim;
            g.lineWidth = 2;
            g.beginPath();
            g.arc(sx, sy, phys.r + 6, 0, Math.PI * 2);
            g.stroke();
            drawBall(sx, sy, P, valid && !canceledZone ? 1 : 0.45);
          } else if (totalShots === 0 && stageIdx === 0) {
            // Subtle first-shot onboarding hint
            g.fillStyle = P.text;
            g.font = `700 13px ${P.font}`;
            g.textAlign = 'center';
            g.textBaseline = 'bottom';
            g.fillText(
              T('Drag anywhere to aim & shoot', 'Sleep ergens om te richten en schieten'),
              W / 2,
              H - 16
            );
          }
        }

        // Flying ball
        if (ball) drawBall(ball.x, ball.y, P, 1);
      }

      /* ---------- main loop ---------- */
      loadCurrentStage();

      ctx.loop((dt) => {
        animT += dt;
        readPhys();
        if (state === 'fly' && ball) {
          acc += dt;
          let sub = 0;
          while (acc >= FIXED_DT && state === 'fly' && sub < 24) {
            stepPhysics();
            acc -= FIXED_DT;
            sub++;
          }
          if (ball && state === 'fly') {
            const last = trail[trail.length - 1];
            if (!last || Math.hypot(ball.x - last.x, ball.y - last.y) >= 8) {
              trail.push({ x: ball.x, y: ball.y, a: 1 });
              if (trail.length > 44) trail.shift();
            }
          }
        }

        for (let i = trail.length - 1; i >= 0; i--) {
          trail[i].a -= dt * (state === 'fly' ? 1.4 : 3.2);
          if (trail[i].a <= 0) trail.splice(i, 1);
        }
        for (const s of stage.shapes) {
          if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 5);
          if (s.spawn < 1) s.spawn = Math.min(1, s.spawn + dt * 5.5);
        }
        for (const p of stage.portals) {
          if (p.pulseA > 0) p.pulseA = Math.max(0, p.pulseA - dt * 3);
          if (p.pulseB > 0) p.pulseB = Math.max(0, p.pulseB - dt * 3);
        }
        for (let i = particles.length - 1; i >= 0; i--) {
          const ptc = particles[i];
          ptc.x += ptc.vx * dt;
          ptc.y += ptc.vy * dt;
          ptc.vy += 260 * dt;
          ptc.rot += ptc.vr * dt;
          ptc.t -= dt;
          if (ptc.t <= 0) particles.splice(i, 1);
        }
        for (let i = rings.length - 1; i >= 0; i--) {
          rings[i].t -= dt;
          if (rings[i].t <= 0) rings.splice(i, 1);
        }
        if (badPulse) {
          badPulse.t -= dt;
          if (badPulse.t <= 0) badPulse = null;
        }

        draw();
      });
    },
  });
})(window.App);
