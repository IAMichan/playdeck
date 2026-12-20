/* Pool: eight-ball on one table, against the computer, together, Nearby, Online and At your pace.
   A move is a shot { x, y, p } (direction ×1000 as integers, power 1-100) plus, with ball in hand,
   c: [x×10, y×10] for the cue ball. rules.apply runs a deterministic simulation (only + - * / and
   sqrt, fixed time step, positions rounded) until every ball lies still, so a replay from the seed
   gives exactly the same table on every device. */
(function () {
  const T = App.T;

  /* ---------- table geometry (table units: 200 × 100) ---------- */
  const TW = 200, TH = 100, R = 2.6, KITCHEN = 50, SPOT = [50, 50], FOOT = [150, 50];
  const POCKETS = [[0.6, 0.6, 6.2], [100, -1.6, 5.6], [199.4, 0.6, 6.2], [0.6, 99.4, 6.2], [100, 101.6, 5.6], [199.4, 99.4, 6.2]];
  const SUB = 4, FRICTION = 0.985, DRAG = 0.004, CUSHION = 0.78, RESTITUTION = 0.96, MAXV = 6, MAXSTEPS = 2400;
  const SOLIDS = [1, 2, 3, 4, 5, 6, 7], STRIPES = [9, 10, 11, 12, 13, 14, 15];
  const group = (g) => (g === 's' ? SOLIDS : STRIPES);
  const groupOf = (id) => (id >= 1 && id <= 7 ? 's' : id >= 9 ? 't' : null);
  const r2 = (v) => Math.round(v * 100) / 100;

  /* Sandbox values (tune, docs/game-contract.md): the table's physics and the computer's aim. The rules are pure, so setup
     copies them into the state (s.tn) and the simulation reads them from there; a state without them (At your pace
     replays, older saves) plays with the defaults, so every device still simulates the same table. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'cloth', name: T('Cloth speed', 'Snelheid van het laken'), desc: T('How far the balls roll before they stop.', 'Hoe ver de ballen doorrollen voor ze stilliggen.'), min: 0.978, max: 0.992, step: 0.001, def: FRICTION, restart: true, fmt: (v) => Math.round((0.015 / (1 - v)) * 100) + '%' },
    { key: 'bounce', name: T('Cushion bounce', 'Stuit van de band'), desc: T('How much speed a ball keeps when it bounces off a cushion.', 'Hoeveel vaart een bal houdt als hij tegen de band stuit.'), min: 0.3, max: 0.98, step: 0.02, def: CUSHION, restart: true, fmt: pct(CUSHION) },
    { key: 'power', name: T('Cue power', 'Kracht van de keu'), desc: T('How hard the hardest shot is.', 'Hoe hard de hardste stoot is.'), min: 5, max: 10, step: 0.5, def: MAXV, restart: true, fmt: pct(MAXV) },
    { key: 'pocket', name: T('Pocket size', 'Grootte van de zakken'), min: 0.7, max: 1.8, step: 0.05, def: 1, restart: true, fmt: pct(1) },
    { key: 'err', name: T('Computer\'s aim', 'Richten van de computer'), desc: T('How far the computer\'s shots can stray, compared to normal.', 'Hoe ver de stoten van de computer kunnen afwijken, vergeleken met normaal.'), min: 0, max: 4, step: 0.1, def: 1, restart: true, fmt: pct(1) },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));

  /* ---------- rack ---------- */
  function rack(rng) {
    const b = Array(16).fill(null);
    b[0] = SPOT.slice();
    const dx = Math.sqrt(3) * R + 0.02, dy = 2 * R + 0.02;
    const spots = [];
    for (let row = 0; row < 5; row++) for (let k = 0; k <= row; k++) spots.push([FOOT[0] + row * dx, FOOT[1] + (k - row / 2) * dy]);
    // apex: any ball, centre of row 3: the black, back corners: one solid and one stripe
    const rest = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15]);
    const corner = [rest.splice(rest.findIndex((i) => i < 8), 1)[0], rest.splice(rest.findIndex((i) => i > 8), 1)[0]];
    if (rng.next() < 0.5) corner.reverse();
    const order = Array(15).fill(null);
    order[4] = 8; order[10] = corner[0]; order[14] = corner[1];
    for (let i = 0; i < 15; i++) if (order[i] == null) order[i] = rest.shift();
    order.forEach((id, i) => (b[id] = [r2(spots[i][0]), r2(spots[i][1])]));
    return b;
  }

  /* ---------- the simulation ---------- */
  /** Runs one shot. rec(step, pos) is called for animation frames. st: the state, for its physics (tn). Returns the events. */
  function simulate(balls, dirX, dirY, power, rec, st) {
    const n = 16, x = [], y = [], vx = [], vy = [], on = [];
    const fric = tn(st, 'cloth'), cush = tn(st, 'bounce'), maxv = tn(st, 'power'), pk = tn(st, 'pocket');
    // more substeps for a harder cue: a ball never moves more than 1.5 per substep, so nothing passes through another
    const sub = Math.max(SUB, Math.ceil(maxv / 1.5));
    for (let i = 0; i < n; i++) { const p = balls[i]; on[i] = !!p; x[i] = p ? p[0] : 0; y[i] = p ? p[1] : 0; vx[i] = 0; vy[i] = 0; }
    const len = Math.sqrt(dirX * dirX + dirY * dirY) || 1;
    const v0 = (Math.max(1, Math.min(100, power)) / 100) * maxv;
    vx[0] = (dirX / len) * v0; vy[0] = (dirY / len) * v0;
    const potted = [];
    let first = null, cushions = 0, rail = false, steps = 0;
    const D2 = 4 * R * R;
    for (; steps < MAXSTEPS; steps++) {
      let moving = false;
      for (let s = 0; s < sub; s++) {
        for (let i = 0; i < n; i++) {
          if (!on[i] || (vx[i] === 0 && vy[i] === 0)) continue;
          x[i] += vx[i] / sub; y[i] += vy[i] / sub;
          // pockets first, then the cushions
          let gone = false;
          for (let k = 0; k < 6; k++) {
            const P = POCKETS[k], ex = x[i] - P[0], ey = y[i] - P[1];
            const pr = P[2] * pk;
            if (ex * ex + ey * ey < pr * pr) { gone = true; break; }
          }
          if (gone) { on[i] = false; vx[i] = 0; vy[i] = 0; potted.push(i); continue; }
          if (x[i] < R) { x[i] = R + (R - x[i]); vx[i] = -vx[i] * cush; vy[i] *= 0.96; cushions++; if (first != null) rail = true; }
          else if (x[i] > TW - R) { x[i] = TW - R - (x[i] - (TW - R)); vx[i] = -vx[i] * cush; vy[i] *= 0.96; cushions++; if (first != null) rail = true; }
          if (y[i] < R) { y[i] = R + (R - y[i]); vy[i] = -vy[i] * cush; vx[i] *= 0.96; cushions++; if (first != null) rail = true; }
          else if (y[i] > TH - R) { y[i] = TH - R - (y[i] - (TH - R)); vy[i] = -vy[i] * cush; vx[i] *= 0.96; cushions++; if (first != null) rail = true; }
        }
        for (let i = 0; i < n; i++) {
          if (!on[i]) continue;
          for (let j = i + 1; j < n; j++) {
            if (!on[j]) continue;
            const dx = x[j] - x[i], dy = y[j] - y[i], d2 = dx * dx + dy * dy;
            if (d2 >= D2 || d2 === 0) continue;
            const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
            const vn = (vx[i] - vx[j]) * nx + (vy[i] - vy[j]) * ny;
            // push apart, then exchange the velocity along the line between the centres
            const push = (2 * R - d) / 2;
            x[i] -= nx * push; y[i] -= ny * push; x[j] += nx * push; y[j] += ny * push;
            if (vn <= 0) continue;
            if (first == null && (i === 0 || j === 0)) first = i === 0 ? j : i;
            const imp = vn * (1 + RESTITUTION) / 2;
            vx[i] -= imp * nx; vy[i] -= imp * ny; vx[j] += imp * nx; vy[j] += imp * ny;
          }
        }
      }
      for (let i = 0; i < n; i++) {
        if (!on[i]) continue;
        let sx = vx[i] * fric, sy = vy[i] * fric;
        const sp = Math.sqrt(sx * sx + sy * sy);
        if (sp <= DRAG) { sx = 0; sy = 0; } else { const f = (sp - DRAG) / sp; sx *= f; sy *= f; }
        vx[i] = sx; vy[i] = sy;
        if (sx !== 0 || sy !== 0) moving = true;
      }
      if (rec) rec(steps, x, y, on);
      if (!moving) break;
    }
    const out = [];
    for (let i = 0; i < n; i++) out.push(on[i] ? [r2(x[i]), r2(y[i])] : null);
    return { balls: out, potted, first, cushions, rail, steps };
  }

  const free = (b, px, py) => b.every((p, i) => i === 0 || !p || (p[0] - px) * (p[0] - px) + (p[1] - py) * (p[1] - py) >= 4 * R * R + 0.01);
  /** May the cue ball be placed at px, py? kitchen: only behind the head string (after a scratch on the break). */
  const okHand = (b, px, py, kitchen) => px >= R && px <= (kitchen ? KITCHEN : TW - R) && py >= R && py <= TH - R && free(b, px, py);
  function respot(b, at) {
    let px = at[0];
    while (!free(b, px, at[1]) && px > R) px -= 0.5;
    return [r2(px), at[1]];
  }
  const left = (s, p) => (s.g ? group(s.g[p]).filter((i) => s.b[i]).length : 7);

  /* ---------- rules ---------- */
  const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const rules = {
    setup(rng, o) {
      return { b: rack(rng), turn: 0, g: null, hand: false, ply: 0, win: null, ev: null, tn: tuneOf(o) };
    },
    moves(s) { return s.win == null ? [{}] : []; },
    valid(s, m) {
      if (!m || typeof m !== 'object') return false;
      if (!isInt(m.x, -1000, 1000) || !isInt(m.y, -1000, 1000) || (m.x === 0 && m.y === 0) || !isInt(m.p, 1, 100)) return false;
      if (m.c != null) {
        if (!s.hand || !Array.isArray(m.c) || m.c.length !== 2 || !isInt(m.c[0], 0, 2000) || !isInt(m.c[1], 0, 1000)) return false;
        if (!okHand(s.b, m.c[0] / 10, m.c[1] / 10, s.hand === 'k')) return false;
      }
      return true;
    },
    apply(s, m) {
      const me = s.turn, other = 1 - me;
      const b = s.b.map((p) => (p ? p.slice() : null));
      if (m.c != null && s.hand) b[0] = [m.c[0] / 10, m.c[1] / 10];
      if (!b[0]) b[0] = respot(b, SPOT);
      const sim = simulate(b, m.x, m.y, m.p, null, s);
      const nb = sim.balls;
      const brk = s.ply === 0;
      const mine = s.g ? s.g[me] : null;
      const clearedBefore = mine ? group(mine).every((i) => !b[i]) : false;
      const cueIn = sim.potted.includes(0);
      const blackIn = sim.potted.includes(8);
      let foul = null;
      if (cueIn) foul = 'scratch';
      else if (sim.first == null) foul = 'miss';
      else if (mine && !clearedBefore && groupOf(sim.first) !== mine) foul = 'wrong';
      else if (mine && clearedBefore && sim.first !== 8) foul = 'wrong';
      else if (!mine && sim.first === 8 && !brk) foul = 'black';
      // after the cue ball hits the first ball, a ball must be pocketed or some ball must touch a cushion
      else if (!brk && !sim.rail && !sim.potted.length) foul = 'rail';
      const ns = { b: nb, turn: me, g: s.g ? s.g.slice() : null, hand: false, ply: s.ply + 1, win: null, ev: { by: me, pot: sim.potted.filter((i) => i !== 0), foul } };
      if (s.tn) ns.tn = s.tn;
      if (blackIn) {
        // the black on the break is spotted again (also with a scratch, which is then a normal foul)
        if (brk) { nb[8] = respot(nb, FOOT); ns.ev.respot = true; }
        else { ns.win = clearedBefore && !foul ? me : other; ns.ev.black = true; return ns; }
      }
      if (cueIn) nb[0] = null;
      const pots = sim.potted.filter((i) => i !== 0 && i !== 8);
      // open table: the first ball you pocket (not on the break) decides your group
      if (!ns.g && !foul && !brk && pots.length) {
        const g = groupOf(pots[0]);
        ns.g = me === 0 ? [g, g === 's' ? 't' : 's'] : [g === 's' ? 't' : 's', g];
        ns.ev.group = g;
      }
      const own = ns.g ? pots.some((i) => groupOf(i) === ns.g[me]) : pots.length > 0;
      if (foul || !own) ns.turn = other;
      // ball in hand anywhere on the table; after a scratch on the break only behind the head string
      if (foul) { ns.hand = brk ? 'k' : true; if (!nb[0] || brk) nb[0] = respot(nb, SPOT); }
      return ns;
    },
    result(s) { return s.win == null ? null : { winner: s.win }; },
    ai(s, level, rng) { return aiShot(s, level, rng); },
  };

  /* ---------- computer ---------- */
  function aiShot(s, level, rng) {
    const me = s.turn;
    const mine = s.g ? s.g[me] : null;
    const cleared = mine && group(mine).every((i) => !s.b[i]);
    const targets = s.ply === 0 ? [] : cleared ? [8] : (mine ? group(mine) : SOLIDS.concat(STRIPES)).filter((i) => s.b[i]);
    const kit = s.hand === 'k';
    const spots = [[25, 50], [40, 30], [40, 70], [15, 20], [15, 80], [45, 50]];
    // ball in hand anywhere: also straight behind a target ball, lined up with a pocket
    if (s.hand && !kit && s.ply > 0) for (const t of targets.slice(0, 4)) for (const P of POCKETS) {
      const tb = s.b[t], ux = P[0] - tb[0], uy = P[1] - tb[1], ul = Math.sqrt(ux * ux + uy * uy) || 1;
      spots.push([r2(tb[0] - (ux / ul) * 16), r2(tb[1] - (uy / ul) * 16)]);
    }
    const cuePos = s.hand ? [null].concat(spots.filter((p) => okHand(s.b, p[0], p[1], kit)).slice(0, 14)) : [null];
    const deadline = performance.now() + [250, 500, 800][level];
    const powers = level === 0 ? [45, 70] : [30, 50, 75];
    const cands = [];
    for (const cp of cuePos) {
      const cue = cp || s.b[0];
      if (s.ply === 0) { cands.push({ x: 1000, y: rng.int(41) - 20, p: 100, c: cp }); continue; }
      for (const t of targets) for (const P of POCKETS) {
        const tb = s.b[t];
        const ux = P[0] - tb[0], uy = P[1] - tb[1], ul = Math.sqrt(ux * ux + uy * uy);
        const gx = tb[0] - (ux / ul) * 2 * R, gy = tb[1] - (uy / ul) * 2 * R;
        const ax = gx - cue[0], ay = gy - cue[1], al = Math.sqrt(ax * ax + ay * ay);
        if (al < 0.1) continue;
        const cut = (ax * ux + ay * uy) / (al * ul);
        if (cut < 0.25) continue; // too thin a cut
        for (const p of powers) cands.push({ x: ax / al, y: ay / al, p, c: cp, q: cut });
      }
    }
    // a few safety shots straight at a target ball
    for (const t of targets.slice(0, 4)) { const cue = (cuePos[0] || s.b[0]); const ax = s.b[t][0] - cue[0], ay = s.b[t][1] - cue[1], al = Math.sqrt(ax * ax + ay * ay) || 1; cands.push({ x: ax / al, y: ay / al, p: 35, c: cuePos[0], q: 0 }); }
    if (!cands.length) cands.push({ x: 1, y: 0, p: 50, c: cuePos[0] });
    rng.shuffle(cands);
    cands.sort((a, b) => (b.q || 0) - (a.q || 0));
    const err = [0.09, 0.03, 0.006][level] * tn(s, 'err'); // Sandbox: err scales how far a shot strays (1 in the real game)
    const toMove = (c) => {
      const a = Math.atan2(c.y, c.x) + (rng.next() * 2 - 1) * err;
      const m = { x: Math.round(Math.cos(a) * 1000), y: Math.round(Math.sin(a) * 1000), p: Math.max(1, Math.min(100, Math.round(c.p))) };
      if (m.x === 0 && m.y === 0) m.x = 1;
      if (c.c) m.c = [Math.round(c.c[0] * 10), Math.round(c.c[1] * 10)];
      return m;
    };
    if (level === 0 && rng.chance(Math.min(1, 0.25 * tn(s, 'err')))) return toMove(rng.pick(cands));
    let best = null, bv = -Infinity;
    for (const c of cands) {
      if (best && performance.now() > deadline) break;
      const m = toMove(c);
      if (!rules.valid(s, m)) continue;
      const ns = rules.apply(s, m);
      let v = 0;
      if (ns.win === me) v += 1e5; else if (ns.win === 1 - me) v -= 1e5;
      if (ns.ev.foul) v -= 60;
      if (ns.turn === me) v += 50;
      const g = ns.g ? ns.g[me] : null;
      if (g) v += (7 - left(ns, me)) * 8 - (7 - left(ns, 1 - me)) * 6;
      else v += ns.ev.pot.length * 6;
      v += (c.q || 0) * 4 + rng.next();
      if (v > bv) { bv = v; best = m; }
    }
    return best || toMove(cands[0]);
  }

  /* ---------- drawing ---------- */
  const COL = ['#FBF6EA', '#F2C641', '#3A78C9', '#D6453D', '#7B5CC8', '#EE8E33', '#4E9F5E', '#8E2F35', '#1C1A22'];
  const colOf = (id) => COL[id > 8 ? id - 8 : id];
  const FOUL_TXT = {
    scratch: T('Foul: the cue ball went in.', 'Fout: de witte bal ging erin.'),
    miss: T('Foul: no ball hit.', 'Fout: geen bal geraakt.'),
    wrong: T('Foul: wrong ball hit first.', 'Fout: eerst de verkeerde bal geraakt.'),
    black: T('Foul: the black first on an open table.', 'Fout: eerst de zwarte op een open tafel.'),
    rail: T('Foul: nothing pocketed and no ball touched a cushion after the hit.', 'Fout: niets gepot en na het raken kwam geen bal tegen de band.'),
  };
  const GROUP_TXT = { s: T('solids', 'heel'), t: T('stripes', 'half') };

  App.registerBoardGame({
    id: 'pool', name: T('Pool', 'Pool'), cat: 'board',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing.') }, { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the cloth, the cushions, the cue power, the pocket size and the computer\'s aim.', 'Zandbak: speel met het laken, de banden, de kracht van de keu, de grootte van de zakken en het richten van de computer.') }, { by: 'IAMichan', date: '2026-12-12', what: T('Official eight-ball fouls: a ball must reach a cushion after contact; ball in hand anywhere on the table.', 'Officiële eight-ball-fouten: na het raken moet een bal een band raken; bal in hand overal op de tafel.') }],
    desc: T('Eight-ball on a felt table. Pocket your group, then the black.', 'Eight-ball op een groen laken. Pot je groep, daarna de zwarte.'),
    tags: 'pool billiards biljart eight ball 8-ball snooker keu cue poolbiljart',
    icon: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.6"/><path d="M11 10.6h2l-1 3"/>',
    controls: [
      { keys: ['Left', 'Right'], pad: 'dpad', touch: T('Tap or drag on the table', 'Tik of sleep op de tafel'), do: T('Aim', 'Richten') },
      { keys: ['Up', 'Down'], touch: T('Drag the Power slider', 'Sleep de schuif Kracht'), do: T('Shot power', 'Stootkracht') },
      { keys: 'Space', pad: 'A', touch: T('Tap the Shoot button', 'Tik op Stoot'), do: T('Shoot', 'Stoten') },
    ],
    help: T(
      '<p>Pocket all balls of your group (<b>solids</b> 1 to 7 or <b>stripes</b> 9 to 15), then the black 8.</p>'
      + '<ul><li>Tap or drag on the table to aim, set the power and press <b>Shoot</b>. Keyboard: arrows to aim, up and down for power, space to shoot.</li>'
      + '<li>Pocket a ball on the break and you shoot again. If the black goes in on the break, it is put back on its spot.</li>'
      + '<li>The table is open after the break: you may hit any ball except the black first. The first ball you pocket without a foul decides your group. You don\'t need to call your shots.</li>'
      + '<li>Hit a ball of your own group first (the black once your group is cleared). Pocket one of your own balls and you shoot again.</li>'
      + '<li>Foul: the cue ball goes in, no ball is hit, the wrong ball is hit first, or after the hit nothing is pocketed and no ball touches a cushion. Your opponent then gets the cue ball in hand and may place it anywhere on the table (after a foul on the break: behind the line).</li>'
      + '<li>You win by pocketing the black after your group is cleared. Pocket the black before that, in the same shot as your last ball, or with a foul, and you lose.</li></ul>',
      '<p>Pot alle ballen van je groep (<b>heel</b> 1 tot 7 of <b>half</b> 9 tot 15), daarna de zwarte 8.</p>'
      + '<ul><li>Tik of sleep op de tafel om te richten, kies de kracht en druk op <b>Stoot</b>. Toetsenbord: pijltjes om te richten, omhoog en omlaag voor kracht, spatie om te stoten.</li>'
      + '<li>Pot je een bal bij de afstoot, dan mag je nog een keer. Valt de zwarte bij de afstoot, dan gaat hij terug op zijn plek.</li>'
      + '<li>Na de afstoot is de tafel open: je mag elke bal behalve de zwarte als eerste raken. De eerste bal die je zonder fout pot, bepaalt je groep. Je hoeft je stoten niet aan te kondigen.</li>'
      + '<li>Raak eerst een bal van je eigen groep (de zwarte als je groep weg is). Pot je een eigen bal, dan mag je nog een keer.</li>'
      + '<li>Fout: de witte gaat erin, je raakt geen bal, je raakt eerst de verkeerde bal, of na het raken gaat er niets in en komt geen bal tegen de band. Je tegenstander krijgt dan de witte in de hand en mag hem overal op de tafel leggen (na een fout bij de afstoot: achter de lijn).</li>'
      + '<li>Je wint door de zwarte te potten als je groep weg is. Pot je de zwarte eerder, in dezelfde stoot als je laatste bal, of met een fout, dan verlies je.</li></ul>'),
    players: { min: 2, max: 2 },
    undo: true,
    rules,
    tune: TUNE,
    art: (function () {
      const K = '#231F2A', O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
      const ball = (cx, cy, c, stripe) => `<circle cx="${cx}" cy="${cy}" r="5" fill="${stripe ? '#FBF6EA' : c}" ${O}/>`
        + (stripe ? `<path d="M${cx - 4.6} ${cy - 2}h9.2v4h-9.2z" fill="${c}" stroke="none"/><circle cx="${cx}" cy="${cy}" r="5" fill="none" ${O}/>` : '')
        + `<circle cx="${cx - 1.7}" cy="${cy - 1.8}" r="1.1" fill="rgba(255,255,255,.7)" stroke="none"/>`;
      return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#EE8E33" ${O}/>`
        + '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)" stroke="none"/>'
        + '<ellipse cx="24" cy="41" rx="17" ry="2.6" fill="rgba(35,31,42,.24)" stroke="none"/>'
        + `<rect x="6" y="9" width="36" height="30" rx="5" fill="#A8743F" ${O}/><rect x="9.5" y="12.5" width="29" height="23" rx="2" fill="#2F6B4F" stroke="${K}" stroke-width="1.5"/>`
        + `<circle cx="10.5" cy="13.5" r="2" fill="${K}" stroke="none"/><circle cx="37.5" cy="13.5" r="2" fill="${K}" stroke="none"/><circle cx="10.5" cy="34.5" r="2" fill="${K}" stroke="none"/><circle cx="37.5" cy="34.5" r="2" fill="${K}" stroke="none"/>`
        + ball(28, 21, '#D6453D') + ball(31.5, 28, '#3A78C9', true) + ball(24, 28.5, '#1C1A22')
        + `<circle cx="15" cy="25" r="3.6" fill="#FBF6EA" ${O}/>`
        + `<path d="M3 37.5L12.4 27.8" stroke="${K}" stroke-width="4.4" stroke-linecap="round"/><path d="M3 37.5L12.4 27.8" stroke="#EBC48E" stroke-width="2" stroke-linecap="round"/>`;
    })(),
    css: `
    .pool-top { width: 100%; max-width: 560px; display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 13px; color: var(--muted); min-height: 20px; }
    .pool-top b { color: var(--ink); font-weight: 620; }
    .pool-msg { text-align: center; font-size: 13.5px; min-height: 19px; }
    .pool-msg.foul { color: var(--accent); font-weight: 600; }
    .pool .canvas-wrap { max-width: 560px; border: 2px solid var(--ill-ink); background: #6E4526; box-shadow: 0 5px 0 var(--ill-shadow); cursor: crosshair; }
    .pool.portrait .canvas-wrap { max-width: min(100%, calc(62vh * 300 / 560)); }
    .pool-ctl { display: flex; align-items: center; gap: 10px; width: 100%; max-width: 560px; }
    .pool-ctl label { font-size: 12px; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); font-weight: 600; }
    .pool-ctl input[type=range] { flex: 1; min-width: 0; accent-color: var(--accent); }
    .pool-ctl .btn { flex: none; }
    .pool-balls { display: inline-flex; gap: 2px; vertical-align: middle; margin-left: 4px; }
    .pool-balls i { width: 10px; height: 10px; border-radius: 50%; border: 1px solid var(--ill-ink); display: inline-block; }
    `,
    view: {
      mount(el, api) {
        const { h, ctx } = { h: api.ctx.h, ctx: api.ctx };
        const portrait = (el.getBoundingClientRect().width || innerWidth) < 600;
        const K = 2.6, RAIL = 20;
        const CW = portrait ? TH * K + 2 * RAIL : TW * K + 2 * RAIL, CH = portrait ? TW * K + 2 * RAIL : TH * K + 2 * RAIL;
        const wrapEl = h('div', { class: 'pool' + (portrait ? ' portrait' : ''), style: { width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' } });
        const top = h('div', { class: 'pool-top' });
        const msg = h('div', { class: 'pool-msg', 'aria-live': 'polite' });
        wrapEl.append(top);
        el.append(wrapEl);
        const cv = ctx.canvas(CW, CH, wrapEl);
        const g = cv.g;
        cv.cv.setAttribute('tabindex', '0');
        cv.cv.setAttribute('aria-label', T('Pool table. Arrows to aim, space to shoot.', 'Pooltafel. Pijltjes om te richten, spatie om te stoten.'));
        const power = h('input', { type: 'range', min: '1', max: '100', value: '55', 'aria-label': T('Power', 'Kracht') });
        const shootBtn = h('button', { class: 'btn primary sm', onclick: () => shoot() }, T('Shoot', 'Stoot'));
        wrapEl.append(msg, h('div', { class: 'pool-ctl' }, h('label', null, T('Power', 'Kracht')), power, shootBtn));

        // table → canvas
        const toC = (x, y) => (portrait ? [RAIL + y * K, RAIL + (TW - x) * K] : [RAIL + x * K, RAIL + y * K]);
        const fromC = (cx, cy) => (portrait ? [TW - (cy - RAIL) / K, (cx - RAIL) / K] : [(cx - RAIL) / K, (cy - RAIL) / K]);

        let state = api.state, info = null, shown = null, anim = null, queue = [], cur = null;
        let aim = Math.PI, hand = null, dragging = null;
        const busy = () => !!anim || queue.length > 0;
        const canShoot = () => info && info.myTurn && !busy() && !info.over;

        function pointAim(tx, ty) {
          const c = hand || state.b[0];
          if (!c) return;
          const dx = tx - c[0], dy = ty - c[1];
          if (dx * dx + dy * dy < 1) return;
          aim = Math.atan2(dy, dx);
        }
        function defaultAim(s) {
          const c = s.b[0];
          if (!c) return;
          const me = s.turn, mine = s.g ? s.g[me] : null;
          const ids = s.ply === 0 ? [] : mine ? (group(mine).some((i) => s.b[i]) ? group(mine) : [8]) : SOLIDS.concat(STRIPES);
          let best = null, bd = Infinity;
          ids.forEach((i) => { const p = s.b[i]; if (!p) return; const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2; if (d < bd) { bd = d; best = p; } });
          aim = best ? Math.atan2(best[1] - c[1], best[0] - c[0]) : 0;
        }
        function shoot() {
          if (!canShoot()) return;
          const m = { x: Math.round(Math.cos(aim) * 1000), y: Math.round(Math.sin(aim) * 1000), p: +power.value };
          if (m.x === 0 && m.y === 0) m.x = 1;
          if (state.hand && hand && okHand(state.b, hand[0], hand[1], state.hand === 'k') && (!state.b[0] || hand[0] !== state.b[0][0] || hand[1] !== state.b[0][1])) m.c = [Math.round(hand[0] * 10), Math.round(hand[1] * 10)];
          api.move(m);
        }

        /* ---------- pointer and keys ---------- */
        const tablePt = (e) => { const p = cv.pt(e); return fromC(p.x, p.y); };
        ctx.on(cv.cv, 'pointerdown', (e) => {
          if (!canShoot()) return;
          const [tx, ty] = tablePt(e);
          const c = hand || state.b[0];
          if (state.hand && c && (tx - c[0]) ** 2 + (ty - c[1]) ** 2 < (3 * R) ** 2) dragging = 'cue';
          else { dragging = 'aim'; pointAim(tx, ty); }
          cv.cv.setPointerCapture && cv.cv.setPointerCapture(e.pointerId);
          draw();
        });
        ctx.on(cv.cv, 'pointermove', (e) => {
          if (!dragging || !canShoot()) return;
          const [tx, ty] = tablePt(e);
          if (dragging === 'cue') {
            const px = Math.max(R, Math.min(state.hand === 'k' ? KITCHEN : TW - R, tx)), py = Math.max(R, Math.min(TH - R, ty));
            if (free(state.b, px, py)) hand = [Math.round(px * 10) / 10, Math.round(py * 10) / 10];
          } else pointAim(tx, ty);
          draw();
        });
        const up = () => { dragging = null; };
        ctx.on(cv.cv, 'pointerup', up);
        ctx.on(cv.cv, 'pointercancel', up);
        ctx.keys((e) => {
          if (!canShoot()) return;
          const step = e.shiftKey ? 0.002 : 0.02;
          const rot = portrait ? -1 : 1;
          if (e.key === 'ArrowLeft') { aim -= step * rot; e.preventDefault(); }
          else if (e.key === 'ArrowRight') { aim += step * rot; e.preventDefault(); }
          else if (e.key === 'ArrowUp') { power.value = Math.min(100, +power.value + 5); e.preventDefault(); }
          else if (e.key === 'ArrowDown') { power.value = Math.max(1, +power.value - 5); e.preventDefault(); }
          else if (e.key === ' ' || e.key === 'Enter') { if (e.target === shootBtn) return; e.preventDefault(); shoot(); return; }
          else return;
          draw();
        });

        /* ---------- drawing ---------- */
        function circle(x, y, r, fill) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); }
        function drawTable() {
          g.fillStyle = '#6E4526'; g.fillRect(0, 0, CW, CH);
          g.fillStyle = '#8A5A35'; g.fillRect(6, 6, CW - 12, CH - 12);
          g.fillStyle = '#24553E'; g.fillRect(RAIL - 6, RAIL - 6, CW - 2 * RAIL + 12, CH - 2 * RAIL + 12);
          g.fillStyle = '#2F6B4F'; g.fillRect(RAIL, RAIL, CW - 2 * RAIL, CH - 2 * RAIL);
          // head string and spot
          g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1.2;
          const a = toC(KITCHEN, 0), b = toC(KITCHEN, TH);
          g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
          const f = toC(FOOT[0], FOOT[1]); circle(f[0], f[1], 1.8, 'rgba(255,255,255,.25)');
          // diamonds on the rails
          g.fillStyle = '#F6EBD3';
          for (let i = 1; i < 8; i++) { if (i === 4) continue; const p1 = toC(i * 25, -4.8), p2 = toC(i * 25, TH + 4.8); circle(p1[0], p1[1], 1.6, '#F6EBD3'); circle(p2[0], p2[1], 1.6, '#F6EBD3'); }
          for (let i = 1; i < 4; i++) { const p1 = toC(-4.8, i * 25), p2 = toC(TW + 4.8, i * 25); circle(p1[0], p1[1], 1.6, '#F6EBD3'); circle(p2[0], p2[1], 1.6, '#F6EBD3'); }
          const pk = tn(state, 'pocket');
          POCKETS.forEach((P) => { const c = toC(P[0], P[1]); circle(c[0], c[1], P[2] * pk * K * 0.95 + 1, '#231F2A'); circle(c[0], c[1], P[2] * pk * K * 0.95 - 2, '#0F0D12'); });
        }
        function drawBall(id, x, y) {
          const [cx, cy] = toC(x, y), r = R * K;
          g.save();
          circle(cx + 1, cy + 2, r, 'rgba(0,0,0,.28)');
          const c = colOf(id);
          circle(cx, cy, r, id > 8 ? '#FBF6EA' : c);
          if (id > 8) {
            g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
            g.fillStyle = c;
            if (portrait) g.fillRect(cx - r * 0.55, cy - r, r * 1.1, 2 * r); else g.fillRect(cx - r, cy - r * 0.55, 2 * r, r * 1.1);
            g.restore();
          }
          if (id > 0) {
            circle(cx, cy, r * 0.46, '#FBF6EA');
            g.fillStyle = '#231F2A'; g.font = '600 ' + Math.round(r * 0.72) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillText(String(id), cx, cy + 0.5);
          }
          g.lineWidth = 1.4; g.strokeStyle = '#231F2A'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
          circle(cx - r * 0.35, cy - r * 0.4, r * 0.22, 'rgba(255,255,255,.65)');
          g.restore();
        }
        /** First thing the cue ball meets along the aim: a ball (ghost position) or a cushion. */
        function trace(c, balls) {
          const dx = Math.cos(aim), dy = Math.sin(aim);
          let best = Infinity, hit = null;
          for (let i = 1; i < 16; i++) {
            const p = balls[i]; if (!p) continue;
            const ox = p[0] - c[0], oy = p[1] - c[1];
            const along = ox * dx + oy * dy; if (along <= 0) continue;
            const perp2 = ox * ox + oy * oy - along * along, rr = 4 * R * R;
            if (perp2 > rr) continue;
            const t = along - Math.sqrt(rr - perp2);
            if (t < best) { best = t; hit = i; }
          }
          let tw = Infinity;
          if (dx > 0) tw = Math.min(tw, (TW - R - c[0]) / dx); if (dx < 0) tw = Math.min(tw, (R - c[0]) / dx);
          if (dy > 0) tw = Math.min(tw, (TH - R - c[1]) / dy); if (dy < 0) tw = Math.min(tw, (R - c[1]) / dy);
          if (tw < best) return { t: tw, ball: null };
          return { t: best, ball: hit };
        }
        function drawAim(c, balls) {
          const tr = trace(c, balls);
          const gx = c[0] + Math.cos(aim) * tr.t, gy = c[1] + Math.sin(aim) * tr.t;
          const a = toC(c[0], c[1]), b = toC(gx, gy);
          g.save();
          g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.5; g.setLineDash([5, 5]);
          g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
          g.setLineDash([]);
          g.beginPath(); g.arc(b[0], b[1], R * K, 0, Math.PI * 2); g.stroke();
          if (tr.ball != null) {
            const p = balls[tr.ball], nx = p[0] - gx, ny = p[1] - gy, nl = Math.sqrt(nx * nx + ny * ny) || 1;
            const e = toC(p[0] + (nx / nl) * 14, p[1] + (ny / nl) * 14), s0 = toC(p[0], p[1]);
            g.strokeStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(s0[0], s0[1]); g.lineTo(e[0], e[1]); g.stroke();
          }
          // the cue, pulled back by the power
          const back = 3 + (+power.value / 100) * 14;
          const ux = Math.cos(aim), uy = Math.sin(aim);
          const q1 = toC(c[0] - ux * (R + back), c[1] - uy * (R + back)), q2 = toC(c[0] - ux * (R + back + 70), c[1] - uy * (R + back + 70));
          g.lineCap = 'round';
          g.strokeStyle = '#231F2A'; g.lineWidth = 7; g.beginPath(); g.moveTo(q1[0], q1[1]); g.lineTo(q2[0], q2[1]); g.stroke();
          g.strokeStyle = '#EBC48E'; g.lineWidth = 4; g.beginPath(); g.moveTo(q1[0], q1[1]); g.lineTo(q2[0], q2[1]); g.stroke();
          g.strokeStyle = '#F6EBD3'; g.lineWidth = 4; const q3 = toC(c[0] - ux * (R + back + 3), c[1] - uy * (R + back + 3)); g.beginPath(); g.moveTo(q1[0], q1[1]); g.lineTo(q3[0], q3[1]); g.stroke();
          g.restore();
        }
        function draw(frame) {
          drawTable();
          const balls = frame || state.b.map((p, i) => (i === 0 && hand && state.hand && info && info.myTurn && !busy() ? hand : p));
          for (let i = 15; i >= 0; i--) if (balls[i]) drawBall(i, balls[i][0], balls[i][1]);
          if (!frame && canShoot() && balls[0]) drawAim(balls[0], balls);
          if (!frame && canShoot() && state.hand) {
            const [cx, cy] = toC(balls[0][0], balls[0][1]);
            g.strokeStyle = 'rgba(242,198,65,.95)'; g.lineWidth = 2; g.setLineDash([3, 3]); g.beginPath(); g.arc(cx, cy, R * K + 5, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
          }
        }

        /* ---------- status texts ---------- */
        function texts() {
          const s = state, ps = info.players;
          const chip = (p) => {
            const name = ps[p].name;
            if (!s.g) return h('span', null, h('b', null, name), ': ', T('open table', 'open tafel'));
            const ids = group(s.g[p]).filter((i) => s.b[i]);
            return h('span', null, h('b', null, name), ': ', GROUP_TXT[s.g[p]], h('span', { class: 'pool-balls' }, (ids.length ? ids : [8]).map((i) => h('i', { style: { background: i > 8 ? 'linear-gradient(#FBF6EA 30%, ' + colOf(i) + ' 30% 70%, #FBF6EA 70%)' : colOf(i) } }))));
          };
          top.replaceChildren(chip(0), chip(1));
          const ev = s.ev;
          msg.classList.toggle('foul', !!(ev && ev.foul) && !info.over);
          let t = '';
          if (info.over) t = '';
          else if (ev && ev.foul) t = FOUL_TXT[ev.foul] + ' ' + ps[s.turn].name + T(' has the cue ball in hand.', ' heeft de witte in de hand.');
          else if (ev && ev.group) t = ps[ev.by].name + T(' plays ', ' speelt ') + GROUP_TXT[ev.group] + '.';
          else if (ev && ev.respot) t = T('The black went in on the break and is back on its spot.', 'De zwarte viel bij de afstoot en ligt weer op zijn plek.');
          else if (ev && ev.pot.length && ev.by === s.turn) t = ps[s.turn].name + T(' shoots again.', ' mag nog een keer.');
          else if (s.ply === 0) t = info.myTurn ? T('Break! Aim at the rack and shoot hard.', 'Afstoot! Richt op de driehoek en stoot hard.') : '';
          else if (info.myTurn && s.hand) t = s.hand === 'k' ? T('Drag the cue ball to place it behind the line.', 'Sleep de witte om hem achter de lijn te leggen.') : T('Drag the cue ball to place it anywhere.', 'Sleep de witte om hem ergens neer te leggen.');
          msg.textContent = t;
          shootBtn.disabled = !canShoot();
          power.disabled = !canShoot();
        }

        /* ---------- animation ---------- */
        function animate(from, move, done) {
          const b = from.b.map((p) => (p ? p.slice() : null));
          if (move.c != null && from.hand) b[0] = [move.c[0] / 10, move.c[1] / 10];
          if (!b[0]) b[0] = respot(b, SPOT);
          const frames = [];
          simulate(b, move.x, move.y, move.p, (st, x, y, on) => { if (st % 3 === 0) frames.push(x.map((v, i) => (on[i] ? [v, y[i]] : null))); }, from);
          let i = 0, lastPot = frames[0] ? frames[0].filter(Boolean).length : 0;
          ctx.sfx.tap();
          anim = ctx.loop(() => {
            if (i >= frames.length) { anim(); anim = null; done(); return; }
            const f = frames[i++];
            const cnt = f.filter(Boolean).length;
            if (cnt < lastPot) { ctx.sfx.good(); lastPot = cnt; }
            draw(f);
          });
        }
        function next() {
          if (anim || !queue.length) return;
          const job = (cur = queue.shift());
          const finish = () => {
            cur = null; shown = job.s; state = job.s; info = job.info; hand = state.hand ? (state.b[0] || SPOT).slice() : null;
            if (state.ev && state.ev.foul && queue.length === 0) ctx.sfx.bad();
            defaultAim(state); texts(); draw(); next();
          };
          if (job.anim) animate(job.anim.from, job.anim.move, finish); else finish();
        }

        return {
          render(s, inf) {
            // the move still on screen counts: otherwise a second render of the same state would play it again
            const prev = queue.length ? queue[queue.length - 1].s : cur ? cur.s : shown;
            if (prev && s !== prev && inf.last && s.ply === prev.ply + 1) queue.push({ s, info: inf, anim: { from: prev, move: inf.last } });
            else if (prev && s === prev) { if (queue.length) queue[queue.length - 1].info = inf; else if (cur) cur.info = inf; else { info = inf; texts(); draw(); } return; }
            else { if (anim) { anim(); anim = null; } cur = null; queue = [{ s, info: inf }]; }
            next();
          },
        };
      },
    },
  });
})();
