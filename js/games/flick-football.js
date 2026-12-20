/* Flick Football: table football with flat discs. Two teams of five discs and one ball; players take turns flicking
   one of their own discs (pull it back and let go) to knock the ball into the other goal. First to the goal target wins.
   A move is { d, x, y, p }: disc 0-4 of the player to move, direction ×1000 as integers, power 1-100. rules.apply
   runs a deterministic simulation (only + - * / and sqrt, a fixed time step, positions rounded) until everything lies
   still or the ball is in a goal, so a replay from the seed gives the same pitch on every device.
   With the option 'Line-up: your own' every kick-off starts with a line-up: first the team that kicks off, then the
   other places its five discs in its own half (outside the centre circle). That move is { f: [[x, y] × 5] }. */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- pitch geometry (pitch units: 100 wide, 150 long) ----------
     Team 0 starts at the bottom (high y) and attacks the top goal (y = 0); team 1 the other way round. */
  const FW = 100, FH = 150, DR = 5.5, BR = 3.4, POST = 1.2, NET = 7;
  const N = 11, BALL = 10; // 0-4 team 0, 5-9 team 1, 10 the ball
  const MASS_BALL = 0.55, RESTITUTION = 0.9, MAXSTEPS = 2200, PLY_LIMIT = 200;
  const FRICTION = 0.96, DRAG = 0.006, CUSHION = 0.78, MAXV = 7;
  const HOME = [[50, 140], [27, 123], [73, 123], [36, 99], [64, 99]];
  const CIRCLE = 13; // radius of the centre circle: no disc inside it at the kick-off
  /* Line-ups for team 0 (attacking up, own goal at the bottom), the keeper first. Team 1 gets them mirrored. */
  const LINEUPS = [
    ['2-2', HOME],
    ['1-2-1', [[50, 140], [50, 121], [24, 106], [76, 106], [50, 94]]],
    ['3-1', [[50, 140], [24, 124], [50, 125], [76, 124], [50, 100]]],
    ['1-3', [[50, 140], [50, 120], [22, 97], [50, 95], [78, 97]]],
  ];
  const r2 = (v) => Math.round(v * 100) / 100;
  const rad = (i) => (i === BALL ? BR : DR);
  const team = (i) => (i < 5 ? 0 : i < 10 ? 1 : -1);

  /* Sandbox values (tune, docs/game-contract.md). The rules are pure, so setup copies them into the state (s.tn) and the
     simulation reads them from there; a state without them plays with the defaults, so every device simulates the same. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'grass', name: T('Pitch speed', 'Snelheid van het veld'), desc: T('How far the discs and the ball slide before they stop.', 'Hoe ver de schijven en de bal doorglijden voor ze stilliggen.'), min: 0.94, max: 0.98, step: 0.002, def: FRICTION, restart: true, fmt: (v) => Math.round(((1 - FRICTION) / (1 - v)) * 100) + '%' },
    { key: 'bounce', name: T('Wall bounce', 'Stuit van de rand'), desc: T('How much speed is kept after bouncing off the edge.', 'Hoeveel vaart er overblijft na het stuiten tegen de rand.'), min: 0.3, max: 0.95, step: 0.01, def: CUSHION, restart: true, fmt: pct(CUSHION) },
    { key: 'power', name: T('Flick power', 'Kracht van een schot'), desc: T('How hard the hardest flick is.', 'Hoe hard het hardste schot is.'), min: 4, max: 9, step: 0.5, def: MAXV, restart: true, fmt: pct(MAXV) },
    { key: 'goal', name: T('Goal width', 'Breedte van het doel'), min: 0.7, max: 1.6, step: 0.05, def: 1, restart: true, fmt: pct(1) },
    { key: 'err', name: T('Computer\'s aim', 'Richten van de computer'), desc: T('How far the computer\'s flicks can stray, compared to normal.', 'Hoe ver de schoten van de computer kunnen afwijken, vergeleken met normaal.'), min: 0, max: 4, step: 0.1, def: 1, restart: true, fmt: pct(1) },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));
  const halfGoal = (s) => 13 * tn(s, 'goal');

  /** A line-up given for team 0 as it lies for team t (team 1 mirrored). */
  const side = (f, t) => f.map(([x, y]) => (t ? [r2(FW - x), r2(FH - y)] : [x, y]));
  /** The kick-off position: both teams in their line-up (fm, from the line-up phase) or the standard one. */
  function kickoff(fm) {
    const p = [];
    for (let t = 0; t < 2; t++) for (const q of fm ? fm[t] : side(HOME, t)) p.push(q.slice());
    p.push([50, 75]);
    return p;
  }
  /** Whether f is a line-up team t may take: five discs in its own half, on the pitch, outside the centre circle,
      not on top of each other, positions rounded to two decimals (so a replay places them the same everywhere). */
  function lineupOk(f, t) {
    if (!Array.isArray(f) || f.length !== 5) return false;
    for (let i = 0; i < 5; i++) {
      const q = f[i];
      if (!Array.isArray(q) || q.length !== 2 || !q.every((v) => Number.isFinite(v) && r2(v) === v)) return false;
      const x = q[0], y = t ? FH - q[1] : q[1];
      if (x < DR || x > FW - DR || y < FH / 2 + DR || y > FH - DR) return false;
      if ((x - 50) ** 2 + (y - FH / 2) ** 2 < (CIRCLE + DR) ** 2) return false;
      for (let j = 0; j < i; j++) if ((f[j][0] - q[0]) ** 2 + (f[j][1] - q[1]) ** 2 < (2 * DR) ** 2) return false;
    }
    return true;
  }

  /* ---------- the simulation ---------- */
  /** Flicks disc d of pos in direction (dx, dy) with power. rec(step, x, y) is called for animation frames.
      Returns { pos, goal: null | team that scored, touched: whether the ball moved }. */
  function simulate(pos, d, dirX, dirY, power, rec, st) {
    const x = [], y = [], vx = [], vy = [], inv = [];
    const fric = tn(st, 'grass'), cush = tn(st, 'bounce'), maxv = tn(st, 'power'), hg = halfGoal(st);
    const mL = 50 - hg, mR = 50 + hg;
    const posts = [[mL, 0], [mR, 0], [mL, FH], [mR, FH]];
    // a hit ball can go faster than the disc that hit it: never more than about 1.3 per substep
    const sub = Math.max(4, Math.ceil((maxv * 1.7) / 1.3));
    for (let i = 0; i < N; i++) { x[i] = pos[i][0]; y[i] = pos[i][1]; vx[i] = 0; vy[i] = 0; inv[i] = i === BALL ? 1 / MASS_BALL : 1; }
    const len = Math.sqrt(dirX * dirX + dirY * dirY) || 1;
    const v0 = (Math.max(1, Math.min(100, power)) / 100) * maxv;
    vx[d] = (dirX / len) * v0; vy[d] = (dirY / len) * v0;
    let goal = null, touched = false, steps = 0;
    for (; steps < MAXSTEPS && goal == null; steps++) {
      let moving = false;
      for (let s = 0; s < sub && goal == null; s++) {
        for (let i = 0; i < N; i++) {
          if (vx[i] === 0 && vy[i] === 0) continue;
          x[i] += vx[i] / sub; y[i] += vy[i] / sub;
          const r = rad(i);
          if (x[i] < r) { x[i] = r + (r - x[i]); vx[i] = -vx[i] * cush; vy[i] *= 0.97; }
          else if (x[i] > FW - r) { x[i] = FW - r - (x[i] - (FW - r)); vx[i] = -vx[i] * cush; vy[i] *= 0.97; }
          // the ball may pass the goal line between the posts; everything else bounces off the end lines
          const mouth = i === BALL && x[i] > mL && x[i] < mR;
          if (mouth) {
            if (y[i] < -BR) { goal = 0; break; }
            if (y[i] > FH + BR) { goal = 1; break; }
          } else {
            if (y[i] < r) { y[i] = r + (r - y[i]); vy[i] = -vy[i] * cush; vx[i] *= 0.97; }
            else if (y[i] > FH - r) { y[i] = FH - r - (y[i] - (FH - r)); vy[i] = -vy[i] * cush; vx[i] *= 0.97; }
          }
          for (let k = 0; k < 4; k++) {
            const ex = x[i] - posts[k][0], ey = y[i] - posts[k][1], e2 = ex * ex + ey * ey, rr = r + POST;
            if (e2 >= rr * rr || e2 === 0) continue;
            const e = Math.sqrt(e2), nx = ex / e, ny = ey / e;
            x[i] = posts[k][0] + nx * rr; y[i] = posts[k][1] + ny * rr;
            const vn = vx[i] * nx + vy[i] * ny;
            if (vn < 0) { vx[i] -= (1 + cush) * vn * nx; vy[i] -= (1 + cush) * vn * ny; }
          }
        }
        if (goal != null) break;
        for (let i = 0; i < N; i++) {
          for (let j = i + 1; j < N; j++) {
            const dx = x[j] - x[i], dy = y[j] - y[i], d2 = dx * dx + dy * dy, rr = rad(i) + rad(j);
            if (d2 >= rr * rr || d2 === 0) continue;
            const dd = Math.sqrt(d2), nx = dx / dd, ny = dy / dd, w = inv[i] + inv[j];
            // push apart (the lighter one moves more), then exchange the velocity along the line between the centres
            const push = rr - dd;
            x[i] -= nx * push * (inv[i] / w); y[i] -= ny * push * (inv[i] / w);
            x[j] += nx * push * (inv[j] / w); y[j] += ny * push * (inv[j] / w);
            const vn = (vx[i] - vx[j]) * nx + (vy[i] - vy[j]) * ny;
            if (vn <= 0) continue;
            if (i === BALL || j === BALL) touched = true;
            const imp = (vn * (1 + RESTITUTION)) / w;
            vx[i] -= imp * inv[i] * nx; vy[i] -= imp * inv[i] * ny;
            vx[j] += imp * inv[j] * nx; vy[j] += imp * inv[j] * ny;
          }
        }
        // a push from a disc can also put the ball over the line
        if (x[BALL] > mL && x[BALL] < mR) { if (y[BALL] < -BR) goal = 0; else if (y[BALL] > FH + BR) goal = 1; }
        // a push can also put a disc past an edge: back onto the pitch (the ball only outside the goal mouth)
        for (let i = 0; i < N; i++) {
          const r = rad(i);
          if (x[i] < r) x[i] = r; else if (x[i] > FW - r) x[i] = FW - r;
          if (i === BALL && x[i] > mL && x[i] < mR) continue;
          if (y[i] < r) y[i] = r; else if (y[i] > FH - r) y[i] = FH - r;
        }
      }
      if (goal == null) for (let i = 0; i < N; i++) {
        let sx = vx[i] * fric, sy = vy[i] * fric;
        const sp = Math.sqrt(sx * sx + sy * sy);
        if (sp <= DRAG) { sx = 0; sy = 0; } else { const f = (sp - DRAG) / sp; sx *= f; sy *= f; }
        vx[i] = sx; vy[i] = sy;
        if (sx !== 0 || sy !== 0) moving = true;
      }
      if (rec) rec(steps, x, y, goal);
      if (!moving) break;
    }
    const out = [];
    for (let i = 0; i < N; i++) out.push([r2(x[i]), r2(y[i])]);
    return { pos: out, goal, touched, steps };
  }

  /* ---------- rules ---------- */
  const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const rules = {
    setup(rng, o) {
      const goals = Math.max(1, Math.min(9, parseInt(o && o.goals, 10) || 3));
      const s = { p: kickoff(), turn: 0, sc: [0, 0], goals, ply: 0, win: null, ev: null, tn: tuneOf(o) };
      // your own line-up: fm holds both teams' line-ups, line how many teams still have to place theirs
      if (o && o.lineup === 'own') { s.fm = [side(HOME, 0), side(HOME, 1)]; s.line = 2; }
      return s;
    },
    moves(s) { return s.win == null ? [{}] : []; },
    valid(s, m) {
      if (s.win != null || !m || typeof m !== 'object') return false;
      if (s.line) return Object.keys(m).length === 1 && lineupOk(m.f, s.turn);
      return isInt(m.d, 0, 4) && isInt(m.x, -1000, 1000) && isInt(m.y, -1000, 1000) && !(m.x === 0 && m.y === 0) && isInt(m.p, 1, 100);
    },
    apply(s, m) {
      const me = s.turn, other = 1 - me;
      if (s.line) {
        // a line-up: the team's discs go where it put them, then the other team places (or the kick-off follows)
        const fm = s.fm.slice(), p = s.p.map((q) => q.slice());
        fm[me] = m.f.map((q) => q.slice());
        for (let k = 0; k < 5; k++) p[me * 5 + k] = fm[me][k].slice();
        // the goal that led to this kick-off stays in ev, so its message stays on screen
        const ev = { by: me, line: true, goal: s.ev ? s.ev.goal : null, own: !!(s.ev && s.ev.own) };
        return { p, turn: other, sc: s.sc.slice(), goals: s.goals, ply: s.ply + 1, win: null, ev, tn: s.tn, fm, line: s.line - 1 };
      }
      const sim = simulate(s.p, me * 5 + m.d, m.x, m.y, m.p, null, s);
      const ns = { p: sim.pos, turn: other, sc: s.sc.slice(), goals: s.goals, ply: s.ply + 1, win: null, ev: { by: me, d: m.d, goal: sim.goal }, tn: s.tn };
      if (s.fm) { ns.fm = s.fm; ns.line = 0; }
      if (sim.goal != null) {
        ns.sc[sim.goal]++;
        ns.ev.own = sim.goal !== me;
        if (ns.sc[sim.goal] >= s.goals) { ns.win = sim.goal; return ns; }
        // back to the kick-off; the team that conceded starts (with your own line-up: first both teams line up again)
        ns.p = kickoff(s.fm);
        ns.turn = 1 - sim.goal;
        if (s.fm) ns.line = 2;
      }
      if (ns.ply >= PLY_LIMIT) { ns.win = ns.sc[0] === ns.sc[1] ? -1 : ns.sc[0] > ns.sc[1] ? 0 : 1; ns.ev.limit = true; }
      return ns;
    },
    result(s) { return s.win == null ? null : { winner: s.win }; },
    score(s, i) { return s.sc[i]; },
    ai(s, level, rng) { return aiShot(s, level, rng); },
  };

  /* ---------- computer ---------- */
  function aiShot(s, level, rng) {
    if (s.line) return { f: side(rng.pick(LINEUPS)[1], s.turn) };
    const me = s.turn, other = 1 - me;
    const atkY = me === 0 ? 0 : FH, ownY = me === 0 ? FH : 0, fwd = me === 0 ? -1 : 1;
    const b = s.p[BALL], hg = halfGoal(s);
    const goalPts = [[50, atkY], [50 - hg * 0.55, atkY], [50 + hg * 0.55, atkY]];
    const powers = level === 0 ? [55, 85] : [35, 60, 88];
    const cands = [];
    for (let k = 0; k < 5; k++) {
      const dp = s.p[me * 5 + k];
      for (const t of goalPts) {
        const ux = b[0] - t[0], uy = b[1] - t[1], ul = Math.sqrt(ux * ux + uy * uy) || 1;
        const gx = b[0] + (ux / ul) * (DR + BR), gy = b[1] + (uy / ul) * (DR + BR);
        const ax = gx - dp[0], ay = gy - dp[1], al = Math.sqrt(ax * ax + ay * ay);
        if (al < 0.5) continue;
        const q = -(ax * ux + ay * uy) / (al * ul); // 1: the disc, the ball and the goal on one line
        if (q < 0.2) continue;
        for (const p of powers) cands.push({ d: k, x: ax / al, y: ay / al, p, q });
      }
      // straight at the ball
      const bx = b[0] - dp[0], by = b[1] - dp[1], bl = Math.sqrt(bx * bx + by * by) || 1;
      for (const p of [40, 75]) cands.push({ d: k, x: bx / bl, y: by / bl, p, q: 0 });
      // back to guard the own goal
      const kx = 50 - dp[0], ky = ownY - fwd * 10 - dp[1], kl = Math.sqrt(kx * kx + ky * ky);
      if (kl > 8) for (const p of [22, 38]) cands.push({ d: k, x: kx / kl, y: ky / kl, p, q: 0 });
    }
    rng.shuffle(cands);
    cands.sort((a, c) => c.q - a.q);
    const err = [0.08, 0.035, 0.012][level] * tn(s, 'err');
    const toMove = (c) => {
      const a = Math.atan2(c.y, c.x) + (rng.next() * 2 - 1) * err;
      const m = { d: c.d, x: Math.round(Math.cos(a) * 1000), y: Math.round(Math.sin(a) * 1000), p: Math.max(1, Math.min(100, Math.round(c.p))) };
      if (m.x === 0 && m.y === 0) m.x = 1;
      return m;
    };
    if (!cands.length) return toMove({ d: 0, x: 0, y: fwd, p: 50 });
    if (level === 0 && rng.chance(Math.min(1, 0.3 * tn(s, 'err')))) return toMove(rng.pick(cands));
    const deadline = performance.now() + [250, 500, 900][level];
    const dist = (a, c) => Math.sqrt((a[0] - c[0]) ** 2 + (a[1] - c[1]) ** 2);
    let best = null, bv = -Infinity;
    for (const c of cands) {
      if (best && performance.now() > deadline) break;
      const m = toMove(c);
      const ns = rules.apply(s, m);
      let v = 0;
      if (ns.win === me) v += 1e6; else if (ns.win === other) v -= 1e6;
      if (ns.ev.goal === me) v += 1e4; else if (ns.ev.goal === other) v -= 1e4;
      else {
        const nb = ns.p[BALL];
        v += (FH - dist(nb, [50, atkY])) * 0.6;
        v -= Math.max(0, 60 - dist(nb, [50, ownY])) * 3;
        // somebody near the own goal
        let keep = Infinity;
        for (let k = 0; k < 5; k++) keep = Math.min(keep, dist(ns.p[me * 5 + k], [50, ownY - fwd * 10]));
        v -= Math.min(keep, 40) * 0.5;
        // an opponent's disc lined up behind the ball towards my goal
        for (let k = 0; k < 5; k++) {
          const op = ns.p[other * 5 + k], ox = nb[0] - op[0], oy = nb[1] - op[1], ol = Math.sqrt(ox * ox + oy * oy) || 1;
          const gx = 50 - nb[0], gy = ownY - nb[1], gl = Math.sqrt(gx * gx + gy * gy) || 1;
          const q = (ox * gx + oy * gy) / (ol * gl);
          if (q > 0.6 && ol < 50) v -= 25 * q * (1 - ol / 50) * (1 + Math.max(0, 70 - gl) / 35);
        }
      }
      v += c.q * 3 + rng.next();
      if (v > bv) { bv = v; best = m; }
    }
    return best || toMove(cands[0]);
  }

  /* ---------- the game ---------- */
  App.registerBoardGame({
    id: 'flick-football',
    name: T('Flick Football', 'Schijfjesvoetbal'),
    cat: 'board',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Take turns flicking one of your discs to knock the ball into the other goal.', 'Schiet om de beurt een van je schijven weg en tik de bal in het doel van de ander.'),
    tags: 'football soccer voetbal disc discs schijf schijfjes flick button football penny tafelvoetbal knopenvoetbal sport',
    icon: '<circle cx="9" cy="15" r="5.5"/><circle cx="9" cy="15" r="2"/><circle cx="17.5" cy="8.5" r="2.6"/><path d="M13 3h9"/>',
    controls: [
      { keys: 'S', pad: 'X', touch: T('Tap one of your discs', 'Tik op een van je schijven'), do: T('Pick a disc', 'Kies een schijf') },
      { keys: ['Left', 'Right'], pad: 'dpad', touch: T('Pull your disc back, or tap the pitch', 'Trek je schijf terug, of tik op het veld'), do: T('Aim', 'Richten') },
      { keys: ['Up', 'Down'], touch: T('Pull further back, or drag Power', 'Trek verder terug, of sleep Kracht'), do: T('Power', 'Kracht') },
      { keys: 'Space', pad: 'A', touch: T('Tap Shoot', 'Tik op Schiet'), do: T('Shoot', 'Schieten') },
      { keys: ['S', 'Arrows', '1–4', 'Space'], touch: T('Drag your discs, or tap a line-up', 'Sleep je schijven, of tik op een opstelling'), do: T('Line up your team (with Line-up: your own)', 'Je team opstellen (bij Opstelling: eigen)') },
    ],
    changes: [{ by: 'IAMichan', date: '2026-12-20', what: T('Line up your team your own way before every kick-off: drag your discs or pick a line-up (option Line-up).', 'Stel je team voor elke aftrap op zoals jij wilt: sleep je schijven of kies een opstelling (optie Opstelling).') }],
    help: T(
      '<p>Both teams have five discs and there is one ball. Knock the ball into the other goal; the first to reach the goal target wins.</p>'
      + '<ul><li>Take turns: each turn you flick <b>one</b> of your own discs.</li>'
      + '<li>Press on one of your discs and pull back, like a slingshot. The further you pull, the harder the shot. Let go to aim, then press <b>Shoot</b>. Changed your mind? Just pick another disc first.</li>'
      + '<li>Or pick a disc, tap on the pitch to aim, set the power and press <b>Shoot</b>. Keyboard: S picks the next disc, arrows aim and set the power, space shoots.</li>'
      + '<li>A goal counts once the ball is fully over the line between the posts. Discs can\'t go into the goal, so a disc in front of your goal is a keeper.</li>'
      + '<li>After a goal everything goes back to the kick-off and the team that conceded starts. Watch out for own goals: they count for the other team.</li>'
      + '<li>Want to choose your own line-up? Set <b>Line-up</b> to <b>Your own</b>. Before every kick-off both teams then place their discs in their own half, outside the centre circle: drag them, or pick a line-up such as 1-2-1 or 3-1, and press <b>Ready</b>. The team that kicks off places first.</li></ul>',
      '<p>Beide teams hebben vijf schijven en er is één bal. Tik de bal in het doel van de ander; wie het eerst het aantal doelpunten haalt, wint.</p>'
      + '<ul><li>Om de beurt: elke beurt schiet je met <b>één</b> van je eigen schijven.</li>'
      + '<li>Druk op een van je schijven en trek naar achteren, als een katapult. Hoe verder je trekt, hoe harder het schot. Laat los om te richten en druk dan op <b>Schiet</b>. Toch een andere? Kies dan eerst gewoon een andere schijf.</li>'
      + '<li>Of kies een schijf, tik op het veld om te richten, kies de kracht en druk op <b>Schiet</b>. Toetsenbord: S kiest de volgende schijf, pijltjes richten en kiezen de kracht, spatie schiet.</li>'
      + '<li>Een doelpunt telt als de bal helemaal over de lijn tussen de palen is. Schijven kunnen het doel niet in, dus een schijf voor je doel is een keeper.</li>'
      + '<li>Na een doelpunt gaat alles terug naar de aftrap en begint het team dat het doelpunt kreeg. Pas op voor eigen doelpunten: die tellen voor de ander.</li>'
      + '<li>Zelf je opstelling kiezen? Zet <b>Opstelling</b> op <b>Eigen</b>. Voor elke aftrap zetten beide teams dan hun schijven neer op hun eigen helft, buiten de middencirkel: sleep ze, of kies een opstelling zoals 1-2-1 of 3-1, en druk op <b>Klaar</b>. Het team dat de aftrap neemt, stelt eerst op.</li></ul>'),
    players: { min: 2, max: 2 },
    options: [
      { key: 'goals', label: T('Play to', 'Spelen tot'), choices: [['1', T('1 goal', '1 doelpunt')], ['3', T('3 goals', '3 doelpunten')], ['5', T('5 goals', '5 doelpunten')]], def: '3' },
      { key: 'lineup', label: T('Line-up', 'Opstelling'), choices: [['std', T('Standard', 'Standaard')], ['own', T('Your own', 'Eigen')]], def: 'std' },
    ],
    undo: true,
    rules,
    tune: TUNE,
    art: (function () {
      const K = '#231F2A', O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
      return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#EE8E33" ${O}/>`
        + '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)" stroke="none"/>'
        + '<ellipse cx="24" cy="41" rx="17" ry="2.6" fill="rgba(35,31,42,.24)" stroke="none"/>'
        + `<rect x="7" y="7" width="34" height="32" rx="4" fill="#3E8A55" ${O}/>`
        + '<path d="M8 23h32" stroke="rgba(255,255,255,.75)" stroke-width="1.4"/><circle cx="24" cy="23" r="5" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1.4"/>'
        + `<path d="M17 7.5v-3h14v3" fill="none" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`
        + `<ellipse cx="18" cy="32" rx="8.5" ry="7.5" fill="#8E2F35" ${O}/><ellipse cx="18" cy="29.5" rx="8.5" ry="7.5" fill="#D6453D" ${O}/>`
        + '<circle cx="18" cy="29.5" r="3" fill="#FBF6EA" stroke="none"/><circle cx="14.5" cy="26.5" r="1.4" fill="rgba(255,255,255,.7)" stroke="none"/>'
        + `<circle cx="31" cy="15" r="4" fill="#FBF6EA" ${O}/><path d="M29.6 14.2l1.4-1.1 1.4 1.1-.5 1.6h-1.8z" fill="${K}" stroke="none"/>`;
    })(),
    css: `
    .ff { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .ff-top { width: 100%; max-width: 420px; display: flex; justify-content: center; align-items: center; gap: 10px; font-size: 13px; color: var(--muted); min-height: 20px; }
    .ff-top b { color: var(--ink); font-weight: 650; font-size: 18px; font-variant-numeric: tabular-nums; }
    .ff-top i { width: 10px; height: 10px; border-radius: 50%; border: 1.5px solid var(--ill-ink); display: inline-block; }
    .ff-msg { text-align: center; font-size: 13.5px; min-height: 19px; }
    .ff-msg.goal { color: var(--accent); font-weight: 650; }
    /* the pitch as tall as the screen allows with the bars above and the power and Shoot row below it in view
       (also above the home bar of a phone), never shorter than half the screen */
    .ff .canvas-wrap { max-width: min(100%, max(calc(52vh * 360 / 552), calc((100vh - 320px - var(--safe-t) - var(--safe-b)) * 360 / 552)));
      max-width: min(100%, max(calc(52svh * 360 / 552), calc((100svh - 320px - var(--safe-t) - var(--safe-b)) * 360 / 552))); border: 2px solid var(--ill-ink); background: #2F6B44; box-shadow: 0 5px 0 var(--ill-shadow); cursor: crosshair; touch-action: none; }
    .ff-ctl { display: flex; align-items: center; gap: 10px; width: 100%; max-width: 420px; }
    .ff-ctl label { font-size: 12px; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); font-weight: 600; }
    .ff-ctl input[type=range] { flex: 1; min-width: 0; accent-color: var(--accent); }
    .ff-ctl .btn { flex: none; }
    .ff-line { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 8px 10px; width: 100%; max-width: 420px; }
    .ff-line .seg button { font-variant-numeric: tabular-nums; }
    .ff [hidden] { display: none; }
    `,
    view: {
      mount(el, api) {
        const ctx = api.ctx, h = ctx.h;
        const K = 3.2, SIDE = 20, END = 36;
        const CW = FW * K + 2 * SIDE, CH = FH * K + 2 * END;
        const wrapEl = h('div', { class: 'ff' });
        const top = h('div', { class: 'ff-top' });
        const msg = h('div', { class: 'ff-msg', 'aria-live': 'polite' });
        wrapEl.append(top);
        el.append(wrapEl);
        const cv = ctx.canvas(CW, CH, wrapEl);
        const g = cv.g;
        cv.cv.setAttribute('tabindex', '0');
        cv.cv.setAttribute('aria-label', T('Football pitch. S picks a disc, arrows aim, space shoots.', 'Voetbalveld. S kiest een schijf, pijltjes richten, spatie schiet.'));
        const power = h('input', { type: 'range', min: '1', max: '100', value: '60', 'aria-label': T('Power', 'Kracht') });
        const shootBtn = h('button', { class: 'btn primary sm', onclick: () => shoot() }, T('Shoot', 'Schiet'));
        const ctlBar = h('div', { class: 'ff-ctl' }, h('label', null, T('Power', 'Kracht')), power, shootBtn);
        // the line-up before a kick-off (option Line-up: your own): ready-made line-ups and Ready
        const presetBtns = LINEUPS.map(([name], i) => h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => usePreset(i) }, name));
        const readyBtn = h('button', { class: 'btn primary sm', onclick: () => ready() }, T('Ready', 'Klaar'));
        const lineBar = h('div', { class: 'ff-line', hidden: true }, h('div', { class: 'seg', role: 'group', 'aria-label': T('Line-up', 'Opstelling') }, presetBtns), readyBtn);
        wrapEl.append(msg, ctlBar, lineBar);
        ctx.on(power, 'input', () => draw());

        let state = api.state, info = null, shown = null, anim = null, queue = [], cur = null;
        let sel = 0, aim = -Math.PI / 2, drag = null, flip = false;
        let lu = null; // the line-up being placed (pitch positions of my five discs), while it is my turn to line up
        // the local player plays upwards: on the device of seat 1 the pitch is turned around
        const toC = (x, y) => (flip ? [SIDE + (FW - x) * K, END + (FH - y) * K] : [SIDE + x * K, END + y * K]);
        const fromC = (cx, cy) => (flip ? [FW - (cx - SIDE) / K, FH - (cy - END) / K] : [(cx - SIDE) / K, (cy - END) / K]);
        const busy = () => !!anim || queue.length > 0;
        const canShoot = () => info && info.myTurn && !busy() && !info.over && !state.line;
        const canLine = () => !!(lu && info && info.myTurn && !busy() && !info.over && state.line);
        const discOf = (s, k) => s.p[s.turn * 5 + k];

        /* ---------- the line-up ---------- */
        const same = (a, b) => a.every((q, i) => Math.abs(q[0] - b[i][0]) < 0.01 && Math.abs(q[1] - b[i][1]) < 0.01);
        function startLineup() {
          const t = state.turn, mine = state.fm[t];
          // your line-up from last time, as long as this round has not had one of yours yet
          const saved = ctx.setting('myLineup', null);
          lu = (same(mine, side(HOME, t)) && lineupOk(saved, 0) ? side(saved, t) : mine).map((q) => q.slice());
          sel = 0;
        }
        function usePreset(i) {
          if (!canLine()) return;
          lu = side(LINEUPS[i][1], state.turn);
          ctx.sfx.tap();
          texts(); draw();
        }
        /** Puts disc k of the line-up at (x, y), or as close as it may get: in the own half, outside the centre circle.
            Refused (false) where it would lie on another disc. */
        function place(k, x, y) {
          const t = state.turn;
          let lx = Math.max(DR, Math.min(FW - DR, x)), ly = Math.max(FH / 2 + DR, Math.min(FH - DR, t ? FH - y : y));
          const cx = lx - 50, cy = ly - FH / 2, cd = Math.sqrt(cx * cx + cy * cy), min = CIRCLE + DR + 0.05;
          if (cd < min) { lx = 50 + (cx / (cd || 1)) * min; ly = FH / 2 + ((cd ? cy : 1) / (cd || 1)) * min; }
          const q = [r2(lx), r2(t ? FH - ly : ly)];
          for (let j = 0; j < 5; j++) if (j !== k && (lu[j][0] - q[0]) ** 2 + (lu[j][1] - q[1]) ** 2 < (2 * DR + 0.02) ** 2) return false;
          lu[k] = q;
          return true;
        }
        function ready() {
          if (!canLine()) return;
          const f = lu.map((q) => [r2(q[0]), r2(q[1])]);
          if (!lineupOk(f, state.turn)) return;
          ctx.setSetting('myLineup', side(f, state.turn));
          lu = null;
          api.move({ f });
        }

        function defaultPick(s) {
          const b = s.p[BALL];
          let bd = Infinity;
          for (let k = 0; k < 5; k++) { const p = discOf(s, k), d = (p[0] - b[0]) ** 2 + (p[1] - b[1]) ** 2; if (d < bd) { bd = d; sel = k; } }
          const p = discOf(s, sel);
          aim = Math.atan2(b[1] - p[1], b[0] - p[0]);
        }
        function pointAim(tx, ty) {
          const p = discOf(state, sel), dx = tx - p[0], dy = ty - p[1];
          if (dx * dx + dy * dy >= 1) aim = Math.atan2(dy, dx);
        }
        function shoot() {
          if (!canShoot()) return;
          const m = { d: sel, x: Math.round(Math.cos(aim) * 1000), y: Math.round(Math.sin(aim) * 1000), p: +power.value };
          if (m.x === 0 && m.y === 0) m.x = 1;
          api.move(m);
        }

        /* ---------- pointer and keys ---------- */
        const pitchPt = (e) => { const p = cv.pt(e); return fromC(p.x, p.y); };
        ctx.on(cv.cv, 'pointerdown', (e) => {
          if (canLine()) {
            // the line-up: press one of your discs and drag it to where you want it
            const [tx, ty] = pitchPt(e);
            let hit = -1, hd = (DR * 1.6) ** 2;
            for (let k = 0; k < 5; k++) { const d = (lu[k][0] - tx) ** 2 + (lu[k][1] - ty) ** 2; if (d < hd) { hd = d; hit = k; } }
            if (hit < 0) return;
            sel = hit; drag = { line: true, ox: lu[hit][0] - tx, oy: lu[hit][1] - ty };
            if (cv.cv.setPointerCapture) cv.cv.setPointerCapture(e.pointerId);
            e.preventDefault();
            draw();
            return;
          }
          if (!canShoot()) return;
          const [tx, ty] = pitchPt(e);
          let hit = -1, hd = (DR * 1.6) ** 2;
          for (let k = 0; k < 5; k++) { const p = discOf(state, k), d = (p[0] - tx) ** 2 + (p[1] - ty) ** 2; if (d < hd) { hd = d; hit = k; } }
          // the yellow band behind the chosen disc is a handle too: grab it anywhere and pull,
          // it moves on from where it is instead of turning the aim towards your finger
          const p = discOf(state, sel), ux = Math.cos(aim), uy = Math.sin(aim), len = DR + (+power.value / 100) * 34;
          const along = Math.max(0, Math.min(len, -((tx - p[0]) * ux + (ty - p[1]) * uy)));
          const bx = p[0] - ux * along, by = p[1] - uy * along, bandD = (tx - bx) ** 2 + (ty - by) ** 2;
          const onOther = hit >= 0 && hit !== sel && hd < DR * DR;
          if (!onOther && along > DR * 0.6 && bandD < 36) {
            // keep the grip: the knob stays as far from the finger as it was
            const kx = p[0] - ux * len, ky = p[1] - uy * len;
            drag = { sling: true, ox: kx - tx, oy: ky - ty };
          } else if (hit >= 0) { sel = hit; drag = { sling: true, ox: 0, oy: 0 }; }
          else { drag = { sling: false }; pointAim(tx, ty); }
          if (cv.cv.setPointerCapture) cv.cv.setPointerCapture(e.pointerId);
          e.preventDefault();
          draw();
        });
        ctx.on(cv.cv, 'pointermove', (e) => {
          if (drag && drag.line) {
            if (!canLine()) return;
            const [tx, ty] = pitchPt(e);
            if (place(sel, tx + drag.ox, ty + drag.oy)) { texts(); draw(); }
            return;
          }
          if (!drag || !canShoot()) return;
          let [tx, ty] = pitchPt(e);
          if (drag.sling) {
            tx += drag.ox; ty += drag.oy;
            const p = discOf(state, sel), vx = p[0] - tx, vy = p[1] - ty, l = Math.sqrt(vx * vx + vy * vy);
            if (l > DR) {
              aim = Math.atan2(vy, vx);
              power.value = String(Math.max(1, Math.min(100, Math.round(((l - DR) / 34) * 100))));
            }
          } else pointAim(tx, ty);
          draw();
        });
        // letting go only aims: the shot waits for Shoot, so you can still pick another disc
        const up = () => { drag = null; draw(); };
        ctx.on(cv.cv, 'pointerup', up);
        ctx.on(cv.cv, 'pointercancel', up);
        ctx.keys((e) => {
          const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
          if (canLine()) {
            // S picks the next disc, the arrows move it (on the screen as you see it), 1-4 a line-up, space is Ready
            const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
            if (key === 's') sel = (sel + 1) % 5;
            else if (arrows[key]) {
              const st = (e.shiftKey ? 0.5 : 2) * K, [cx, cy] = toC(lu[sel][0], lu[sel][1]);
              const [tx, ty] = fromC(cx + arrows[key][0] * st, cy + arrows[key][1] * st);
              place(sel, tx, ty);
            } else if (/^[1-4]$/.test(key)) { usePreset(+key - 1); e.preventDefault(); return; }
            else if (key === ' ' || key === 'Enter') { if (e.target === readyBtn || presetBtns.includes(e.target)) return; e.preventDefault(); ready(); return; }
            else return;
            e.preventDefault();
            texts(); draw();
            return;
          }
          if (!canShoot()) return;
          const step = e.shiftKey ? 0.004 : 0.03;
          if (key === 'ArrowLeft') aim -= step;
          else if (key === 'ArrowRight') aim += step;
          else if (key === 'ArrowUp') power.value = String(Math.min(100, +power.value + 5));
          else if (key === 'ArrowDown') power.value = String(Math.max(1, +power.value - 5));
          else if (key === 's') { sel = (sel + 1) % 5; const p = discOf(state, sel), b = state.p[BALL]; aim = Math.atan2(b[1] - p[1], b[0] - p[0]); }
          else if (key === ' ' || key === 'Enter') { if (e.target === shootBtn || e.target === power) return; e.preventDefault(); shoot(); return; }
          else return;
          e.preventDefault();
          draw();
        });

        /* ---------- drawing ---------- */
        function circle(x, y, r, fill) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); }
        function line(pts, close) { g.beginPath(); pts.forEach((p, i) => { const c = toC(p[0], p[1]); if (i) g.lineTo(c[0], c[1]); else g.moveTo(c[0], c[1]); }); if (close) g.closePath(); g.stroke(); }
        function drawPitch() {
          g.fillStyle = '#2F6B44'; g.fillRect(0, 0, CW, CH);
          for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#3E8A55' : '#438F5A'; const a = toC(0, i * 15), b = toC(FW, (i + 1) * 15); g.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); }
          const hg = halfGoal(state), mL = 50 - hg, mR = 50 + hg;
          // the nets
          for (const gy of [0, FH]) {
            const back = gy === 0 ? -NET : FH + NET;
            const a = toC(mL, gy), b = toC(mR, back);
            g.fillStyle = 'rgba(251,246,234,.22)'; g.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
            g.strokeStyle = 'rgba(251,246,234,.35)'; g.lineWidth = 1;
            for (let xx = mL + 3; xx < mR; xx += 3) line([[xx, gy], [xx, back]]);
            for (let k = 1; k < 3; k++) line([[mL, gy + (back - gy) * k / 3], [mR, gy + (back - gy) * k / 3]]);
            g.strokeStyle = '#FBF6EA'; g.lineWidth = 2.5; line([[mL, gy], [mL, back], [mR, back], [mR, gy]]);
          }
          g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2;
          line([[0, 0], [FW, 0], [FW, FH], [0, FH]], true);
          line([[0, FH / 2], [FW, FH / 2]]);
          const c = toC(50, FH / 2); g.beginPath(); g.arc(c[0], c[1], 13 * K, 0, Math.PI * 2); g.stroke(); circle(c[0], c[1], 2.5, 'rgba(255,255,255,.85)');
          for (const [gy, s] of [[0, 1], [FH, -1]]) {
            line([[22, gy], [22, gy + s * 22], [78, gy + s * 22], [78, gy]]);
            line([[38, gy], [38, gy + s * 8], [62, gy + s * 8], [62, gy]]);
            const p = toC(50, gy + s * 16); circle(p[0], p[1], 2.2, 'rgba(255,255,255,.85)');
          }
          for (const [px, py] of [[mL, 0], [mR, 0], [mL, FH], [mR, FH]]) { const p = toC(px, py); circle(p[0], p[1], POST * K + 1.5, '#231F2A'); circle(p[0], p[1], POST * K, '#FBF6EA'); }
        }
        function colorOf(t) { return (info && info.players[t] && info.players[t].color) || ['#D6453D', '#3A78C9'][t]; }
        function drawDisc(i, x, y) {
          const [cx, cy] = toC(x, y), r = DR * K, t = team(i);
          circle(cx + 1, cy + 3, r, 'rgba(0,0,0,.3)');
          circle(cx, cy + 2, r, '#231F2A');
          circle(cx, cy, r, colorOf(t));
          g.lineWidth = 1.6; g.strokeStyle = '#231F2A'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
          g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, r * 0.7, 0, Math.PI * 2); g.stroke();
          // a shape per team, so the teams differ without colour too: a dot and a square
          g.fillStyle = '#FBF6EA';
          if (t === 0) circle(cx, cy, r * 0.3, '#FBF6EA'); else g.fillRect(cx - r * 0.27, cy - r * 0.27, r * 0.54, r * 0.54);
          circle(cx - r * 0.42, cy - r * 0.45, r * 0.16, 'rgba(255,255,255,.6)');
        }
        function drawBall(x, y) {
          const [cx, cy] = toC(x, y), r = BR * K;
          circle(cx + 1, cy + 2, r, 'rgba(0,0,0,.3)');
          circle(cx, cy, r, '#FBF6EA');
          g.fillStyle = '#231F2A'; g.beginPath();
          for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5, px = cx + Math.cos(a) * r * 0.42, py = cy + Math.sin(a) * r * 0.42; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
          g.closePath(); g.fill();
          g.lineWidth = 1.5; g.strokeStyle = '#231F2A'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
        }
        function drawAim() {
          const p = discOf(state, sel), [cx, cy] = toC(p[0], p[1]);
          g.save();
          g.strokeStyle = 'rgba(242,198,65,.95)'; g.lineWidth = 2.5; g.setLineDash([4, 3]);
          g.beginPath(); g.arc(cx, cy, DR * K + 4, 0, Math.PI * 2); g.stroke();
          const ux = Math.cos(aim), uy = Math.sin(aim), pw = +power.value / 100;
          // where it goes (dotted, longer for a harder shot) and the pulled-back band behind the disc
          const a = toC(p[0] + ux * DR, p[1] + uy * DR), b = toC(p[0] + ux * (DR + 8 + pw * 40), p[1] + uy * (DR + 8 + pw * 40));
          g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.setLineDash([2, 5]); g.lineCap = 'round';
          g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
          g.setLineDash([]);
          const hx = b[0] - a[0], hy = b[1] - a[1], hl = Math.sqrt(hx * hx + hy * hy) || 1, nx = hx / hl, ny = hy / hl;
          g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.moveTo(b[0] + nx * 6, b[1] + ny * 6); g.lineTo(b[0] - ny * 5, b[1] + nx * 5); g.lineTo(b[0] + ny * 5, b[1] - nx * 5); g.closePath(); g.fill();
          const back = toC(p[0] - ux * (DR + pw * 34), p[1] - uy * (DR + pw * 34)), bs = toC(p[0] - ux * DR, p[1] - uy * DR);
          g.strokeStyle = 'rgba(242,198,65,.95)'; g.lineWidth = 3;
          g.beginPath(); g.moveTo(bs[0], bs[1]); g.lineTo(back[0], back[1]); g.stroke();
          circle(back[0], back[1], 4, 'rgba(242,198,65,.95)');
          g.restore();
        }
        /** While lining up: your own half lit up, the centre circle shaded (no disc may go there) and the disc you move. */
        function drawLineupArea() {
          const t = state.turn, a = toC(0, t ? 0 : FH / 2), b = toC(FW, t ? FH / 2 : FH);
          g.fillStyle = 'rgba(251,246,234,.10)'; g.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
          const c = toC(50, FH / 2);
          g.fillStyle = 'rgba(35,31,42,.22)'; g.beginPath(); g.arc(c[0], c[1], CIRCLE * K, 0, Math.PI * 2); g.fill();
        }
        function drawLineupSel() {
          const [cx, cy] = toC(lu[sel][0], lu[sel][1]);
          g.save();
          g.strokeStyle = 'rgba(242,198,65,.95)'; g.lineWidth = 2.5; g.setLineDash([4, 3]);
          g.beginPath(); g.arc(cx, cy, DR * K + 4, 0, Math.PI * 2); g.stroke();
          g.restore();
        }
        function draw(frame, banner) {
          drawPitch();
          const lining = !frame && canLine();
          if (lining) drawLineupArea();
          let pos = frame || state.p;
          if (lining) { pos = pos.slice(); for (let k = 0; k < 5; k++) pos[state.turn * 5 + k] = lu[k]; }
          for (let i = 0; i < 10; i++) drawDisc(i, pos[i][0], pos[i][1]);
          drawBall(pos[BALL][0], pos[BALL][1]);
          if (lining) drawLineupSel();
          if (!frame && canShoot()) drawAim();
          if (banner) {
            g.save();
            g.fillStyle = 'rgba(35,31,42,.55)'; g.fillRect(0, CH / 2 - 34, CW, 68);
            g.fillStyle = '#FBF6EA'; g.font = '800 40px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillText(banner, CW / 2, CH / 2 + 2);
            g.restore();
          }
        }

        /* ---------- status texts ---------- */
        function texts() {
          const s = state, ps = info.players;
          const dot = (t) => h('i', { style: { background: colorOf(t), borderRadius: t === 0 ? '50%' : '2px' } });
          top.replaceChildren(dot(0), h('span', null, ps[0].name), h('b', null, s.sc[0] + ' – ' + s.sc[1]), h('span', null, ps[1].name), dot(1),
            h('span', null, '· ' + T(`first to ${s.goals}`, `eerst tot ${s.goals}`)));
          const ev = s.ev;
          let t = '', goal = false;
          if (ev && ev.limit) t = T('Time is up: the turn limit was reached.', 'Tijd voorbij: het maximale aantal beurten is bereikt.');
          else if (ev && ev.goal != null) {
            goal = true;
            t = ev.own ? T(`Own goal by ${ps[ev.by].name}!`, `Eigen doelpunt van ${ps[ev.by].name}!`) : T(`Goal for ${ps[ev.goal].name}!`, `Doelpunt voor ${ps[ev.goal].name}!`);
            if (!info.over && !s.line) t += ' ' + T(`${ps[s.turn].name} kicks off.`, `${ps[s.turn].name} neemt de aftrap.`);
          } else if (!info.over && s.ply === (s.fm ? 2 : 0) && info.myTurn) t = T('Kick-off! Press on one of your discs, pull back, let go and press Shoot.', 'Aftrap! Druk op een van je schijven, trek naar achteren, laat los en druk op Schiet.');
          if (!info.over && s.line) {
            const who = ps[s.turn].name;
            const line = info.myTurn
              ? T('Line up your team: drag your discs in your own half or pick a line-up, then press Ready.', 'Stel je team op: sleep je schijven op je eigen helft of kies een opstelling, en druk op Klaar.')
              : T(`${who} is lining up.`, `${who} stelt het team op.`);
            t = goal ? `${t} ${line}` : line;
          }
          msg.textContent = t;
          msg.classList.toggle('goal', goal);
          shootBtn.disabled = !canShoot();
          power.disabled = !canShoot();
          // the line-up bar instead of power and Shoot while it is your turn to line up
          const lining = canLine();
          lineBar.hidden = !lining;
          ctlBar.hidden = lining;
          readyBtn.disabled = !lining;
          if (lining) LINEUPS.forEach(([, f], i) => presetBtns[i].setAttribute('aria-pressed', String(same(lu, side(f, s.turn)))));
          presetBtns.forEach((b) => b.classList.toggle('active', lining && b.getAttribute('aria-pressed') === 'true'));
        }

        /* ---------- animation ---------- */
        function animate(from, move, done) {
          const frames = [];
          const step = App.reducedMotion() ? 4 : 2;
          const sim = simulate(from.p, from.turn * 5 + move.d, move.x, move.y, move.p, (st, x, y) => { if (st % step === 0) frames.push(x.map((v, i) => [v, y[i]])); }, from);
          if (!frames.length) frames.push(sim.pos);
          let i = 0, ballMoved = false;
          ctx.sfx.tap();
          anim = ctx.loop(() => {
            if (i >= frames.length) {
              anim(); anim = null;
              if (sim.goal != null) {
                ctx.sfx.good();
                draw(frames[frames.length - 1], T('GOAL!', 'GOAL!'));
                const wait = { stop: false };
                anim = () => { wait.stop = true; };
                ctx.timeout(() => { if (wait.stop) return; anim = null; done(); }, App.reducedMotion() ? 500 : 1000);
              } else done();
              return;
            }
            const f = frames[i++];
            if (!ballMoved && (f[BALL][0] !== from.p[BALL][0] || f[BALL][1] !== from.p[BALL][1])) { ballMoved = true; ctx.sfx.tap(); }
            draw(f);
          });
        }
        function next() {
          if (anim || !queue.length) return;
          const job = (cur = queue.shift());
          const finish = () => {
            cur = null; shown = job.s; state = job.s; info = job.info;
            flip = info.localSeat === 1;
            if (info.myTurn) defaultPick(state);
            lu = null; if (info.myTurn && state.line && !info.over) startLineup();
            texts(); draw(); next();
          };
          if (job.anim) animate(job.anim.from, job.anim.move, finish); else finish();
        }

        return {
          render(s, inf) {
            // the move still on screen counts: otherwise a second render of the same state would play it again
            const prev = queue.length ? queue[queue.length - 1].s : cur ? cur.s : shown;
            // a line-up is not a shot: nothing to animate
            if (prev && s !== prev && inf.last && s.ply === prev.ply + 1) queue.push({ s, info: inf, anim: inf.last.f ? null : { from: prev, move: inf.last } });
            else if (prev && s === prev) { if (queue.length) queue[queue.length - 1].info = inf; else if (cur) cur.info = inf; else { info = inf; if (!lu && info.myTurn && state.line && !info.over) startLineup(); texts(); draw(); } return; }
            else { if (anim) { anim(); anim = null; } cur = null; queue = [{ s, info: inf }]; }
            next();
          },
        };
      },
    },
  });
})(window.App);
