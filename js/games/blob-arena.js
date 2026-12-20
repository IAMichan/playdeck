/* Blob Arena: a big arena full of blobs. Eat the dots and every blob smaller than you, stay away from the bigger ones.
   Solo against computer blobs (works offline), or 2–6 devices together, Nearby or Online, with computer blobs filling the
   arena. Modes: Classic (the biggest blob when time is up), Royale (a shrinking zone; the last blob standing wins) and
   Teams (two teams that can't eat each other; the heaviest team wins).

   How the multiplayer works (see Arena below):
   - "The victim decides": every device runs its own blob (its cells and its ejected mass) and decides itself when one of
     its cells is eaten, with the positions it sees. Nobody is eaten by a blob that wasn't on their screen.
   - The host (seat 0) runs the shared world: the computer blobs, the thorns, the power-ups, the clock and the end.
   - The dots are the same on every device (position from the seed and a generation per dot); only "dot i, generation g
     was eaten" goes over the wire.
   - Packets go 14 times a second Nearby and about 3 times a second Online. Other blobs are extrapolated from their speed
     and eased into place, so they glide even when packets are slow. */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- the rules, in world units (an arena is 5000 wide by default) ---------- */
  const TAU = Math.PI * 2;
  const R = (m) => 6 * Math.sqrt(Math.max(0, m)); // radius of a cell of mass m
  const SPEED = (m) => 560 * Math.pow(Math.max(1, m), -0.24); // big blobs are slow
  const EAT = 1.25; // you eat a blob when you are at least 25% heavier and cover most of it
  const START = 20, MAX_CELLS = 16, BOT_CELLS = 8, MIN_SPLIT = 36, MIN_EJECT = 35;
  const EJ_COST = 16, EJ_MASS = 13, EJ_R = R(EJ_MASS);
  const THORN = 110, THORN_R = R(THORN), THORN_FEEDS = 6;
  const BIG_EVERY = 23, BIG_MASS = 6, CELL_CAP = 22000, GRID = 250, FRICTION = 4;
  const POWER = { shield: 6, magnet: 9, turbo: 6 };
  const PW = ['shield', 'magnet', 'turbo'];
  const PW_COL = { shield: '#5BC0EB', magnet: '#E0679A', turbo: '#F2C641' };
  const TEAM_COL = ['#D6453D', '#3A78C9'];
  const BOT_COLORS = ['#F2C641', '#4E9F5E', '#EE8E33', '#7B5CC8', '#2E9C9A', '#E0679A', '#F2715F', '#5BC0EB', '#9BC53D', '#C98BDB', '#E8A33D', '#3A78C9'];
  const PEL_COLORS = ['#F2C641', '#6CCB7A', '#EE8E33', '#B79CF0', '#2EC4B6', '#E0679A', '#F2715F', '#5BC0EB'];
  const INK = '#231F2A';
  const BOT_NAMES = ['Bubbles', 'Gloop', 'Mochi', 'Pip', 'Jelly', 'Nugget', 'Squish', 'Blorb', 'Wobble', 'Dot', 'Puddle', 'Sprout',
    'Noodle', 'Biscuit', 'Pebble', 'Marble', 'Taffy', 'Zippy', 'Fizz', 'Comet', 'Pixel', 'Olive', 'Tofu', 'Gumdrop', 'Waffle',
    'Bean', 'Nimbus', 'Ziggy', 'Plum', 'Momo', 'Kiwi', 'Dumpling', 'Clover', 'Rascal', 'Muffin', 'Sprinkles', 'Bloop', 'Echo'];
  /* Computer blobs: how quickly they react, how much they fear and hunt, whether they split to attack, how sloppy they steer */
  const AI = {
    easy: { react: 0.42, fear: 0.75, hunt: 0.6, aggr: 0.6, split: 0, err: 0.8, spd: 0.9, mass: 0.6 },
    normal: { react: 0.24, fear: 1, hunt: 0.9, aggr: 1, split: 0.3, err: 0.35, spd: 1, mass: 1 },
    hard: { react: 0.12, fear: 1.2, hunt: 1.25, aggr: 1.35, split: 0.75, err: 0.12, spd: 1, mass: 1.25 },
  };
  const PERS = [{ aggr: 1.45, fear: 0.85 }, { aggr: 0.55, fear: 1.3 }, { aggr: 1, fear: 1 }]; // hunter, grazer, roamer

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  /** Seeded random numbers (mulberry32), so a daily challenge or duel has the same arena for everyone. */
  function mkRng(seed) {
    let a = seed >>> 0 || 1;
    const next = () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return { next, range: (lo, hi) => lo + next() * (hi - lo), int: (n) => Math.floor(next() * n) };
  }
  function hash(a, b, c) {
    let x = (a ^ Math.imul(b + 0x9E3779B1, 0x85EBCA77) ^ Math.imul(c + 0x27D4EB2F, 0xC2B2AE3D)) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x7FEB352D);
    x = Math.imul(x ^ (x >>> 15), 0x846CA68B);
    return (x ^ (x >>> 16)) >>> 0;
  }
  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) { const j = rng.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const massOf = (p) => { let m = 0; for (const c of p.cells) m += c.m; return m; };
  const biggest = (p) => { let b = null; for (const c of p.cells) if (!b || c.m > b.m) b = c; return b; };
  const centre = (p) => {
    let m = 0, x = 0, y = 0;
    for (const c of p.cells) { m += c.m; x += c.x * c.m; y += c.y * c.m; }
    return m ? { x: x / m, y: y / m, m } : null;
  };

  /* ---------- the arena: the whole simulation, without any DOM ----------
     o: { seed, mode, len (s), ai, bots, size, pellets, startMass, role: solo|host|guest|watch, seat, me (key), humans: [{ key,
          name, avatar, color, team }], send(msg), rate (s between packets), extrap (s), tune(key), on(type, data), fx } */
  function Arena(o) {
    const size = o.size, teams = o.mode === 'teams', royale = o.mode === 'royale';
    const role = o.role, auth = role === 'solo' || role === 'host', net = role !== 'solo';
    const rng = mkRng(auth ? o.seed : (o.seed ^ Math.imul((o.seat | 0) + 11, 0x5BD1E995)) >>> 0);
    const tune = (k, d) => { const v = o.tune ? o.tune(k) : null; return typeof v === 'number' && Number.isFinite(v) ? v : d; };
    const emit = (type, d) => { if (o.on) { try { o.on(type, d || {}); } catch (e) { console.error(e); } } };
    const lv = AI[o.ai] || AI.normal;
    const A = {
      size, mode: o.mode, teams, royale, role, auth, len: o.len || 180, now: 0, time: 0, phase: 'count',
      count: o.countdown == null ? 3 : o.countdown, players: new Map(), thorns: [], ejects: new Map(), pups: [], fx: [],
      me: null, elim: [], result: null, feed: [], zr: royale ? size * 0.74 : 0, startMass: o.startMass || START,
      startN: 0, fxOn: !!o.fx, extrap: o.extrap || 0.3, endAt: 0,
    };
    const out = { pe: [], ej: [], xe: [], ev: [] };

    /* ---------- dots: the same on every device ---------- */
    const NP = Math.max(0, o.pellets | 0), cols = Math.max(1, Math.ceil(size / GRID));
    const pg = new Uint32Array(NP), px = new Float32Array(NP), py = new Float32Array(NP), pb = new Float32Array(NP);
    const buckets = Array.from({ length: cols * cols }, () => []);
    const cellOf = (x, y) => clamp((x / GRID) | 0, 0, cols - 1) + clamp((y / GRID) | 0, 0, cols - 1) * cols;
    function place(i) {
      const a = hash(o.seed, i, pg[i]), b = hash(o.seed ^ 0x2545F491, i, pg[i]);
      px[i] = 25 + (a / 4294967296) * (size - 50);
      py[i] = 25 + (b / 4294967296) * (size - 50);
      buckets[cellOf(px[i], py[i])].push(i);
    }
    function regen(i, gen) {
      const b = buckets[cellOf(px[i], py[i])], k = b.indexOf(i);
      if (k >= 0) b.splice(k, 1);
      pg[i] = gen >>> 0;
      pb[i] = A.now;
      place(i);
    }
    for (let i = 0; i < NP; i++) { place(i); pb[i] = -9; }
    const pelMass = (i) => (i % BIG_EVERY === 0 ? BIG_MASS : 1);
    function eatPellet(i) { if (net) out.pe.push(i, pg[i]); regen(i, pg[i] + 1); }
    function gotPellet(i, g) {
      i = Math.floor(i);
      if (!(i >= 0 && i < NP) || !(g >= 0)) return;
      if (pg[i] <= g) regen(i, g + 1);
    }
    A.pellets = { px, py, pb, pg, buckets, cols, n: NP, mass: pelMass };

    /* ---------- effects (only for the eye; Math.random is fine here) ---------- */
    function fx(kind, x, y, col, n, to) {
      if (!A.fxOn || A.fx.length > 500) return;
      if (kind === 'suck') { A.fx.push({ k: 1, x, y, to, t: 0, life: 0.3, col, r: 6 }); return; }
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, s = 80 + Math.random() * 280;
        A.fx.push({ k: 0, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: 0.35 + Math.random() * 0.4, col, r: 4 + Math.random() * 7 });
      }
    }
    function stepFx(dt) {
      if (!A.fx.length) return;
      const fr = Math.exp(-3 * dt);
      for (const f of A.fx) {
        f.t += dt;
        if (f.k === 1) {
          if (f.to) { const k = Math.min(1, dt * 14); f.x += (f.to.x - f.x) * k; f.y += (f.to.y - f.y) * k; }
        } else { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= fr; f.vy *= fr; }
      }
      A.fx = A.fx.filter((f) => f.t < f.life);
    }

    /* ---------- players and cells ---------- */
    function addPlayer(d) {
      const p = {
        key: d.key, name: String(d.name || '?').slice(0, 20), avatar: String(d.avatar || '').slice(0, 8), color: d.color || BOT_COLORS[0],
        team: teams ? (d.team | 0) % 2 : -1, bot: !!d.bot, local: !!d.local, cells: [], seq: 0, ejs: 0, ejT: 0,
        alive: false, out: false, peak: 0, kills: 0, deaths: 0, flags: 0, tx: size / 2, ty: size / 2,
        pw: { shield: 0, magnet: 0, turbo: 0 }, safe: 0, respawn: 0, born: 0, diedAt: 0, by: null, ai: null, seen: false, place: 0,
      };
      A.players.set(p.key, p);
      return p;
    }
    const mkCell = (p, x, y, m) => ({ id: ++p.seq, x, y, m, dm: m, vx: 0, vy: 0, ix: 0, iy: 0, merge: 0, born: A.now, chomp: -9, hide: 0 });
    const mergeDelay = (m) => Math.min(20, 7 + m * 0.02) * tune('merge', 1);
    const flagsOf = (p) => (p.pw.shield > A.time || p.safe > A.now ? 1 : 0) | (p.pw.turbo > A.time ? 2 : 0) | (p.pw.magnet > A.time ? 4 : 0);
    const shielded = (p) => (p.local ? p.pw.shield > A.time || p.safe > A.now : !!(p.flags & 1));
    const mates = (a, b) => teams && a.team >= 0 && a.team === b.team;
    const notOut = () => { let n = 0; for (const p of A.players.values()) if (!p.out) n++; return n; };

    /** A free spot: the best of a few random points, far from bigger blobs and thorns (inside the zone in Royale). */
    function freeSpot(clear) {
      let best = null, bd = -Infinity;
      for (let k = 0; k < 16; k++) {
        let x, y;
        if (royale) {
          const a = rng.next() * TAU, r = Math.sqrt(rng.next()) * Math.max(100, A.zr * 0.8);
          x = clamp(size / 2 + Math.cos(a) * r, 120, size - 120);
          y = clamp(size / 2 + Math.sin(a) * r, 120, size - 120);
        } else { x = rng.range(150, size - 150); y = rng.range(150, size - 150); }
        let d = Infinity;
        for (const q of A.players.values()) for (const c of q.cells) if (c.m > START * 1.1) d = Math.min(d, Math.hypot(c.x - x, c.y - y) - R(c.m));
        for (const t of A.thorns) d = Math.min(d, Math.hypot(t.x - x, t.y - y) - THORN_R - (clear || 0));
        d = Math.min(d, 1000, Math.min(x, y, size - x, size - y) * 2); // far enough is enough; and not in a corner
        if (d > bd) { bd = d; best = [x, y]; }
      }
      return best;
    }
    function spawn(p, m) {
      const pt = freeSpot(60);
      p.cells = [mkCell(p, pt[0], pt[1], Math.max(10, m || A.startMass))];
      p.alive = true;
      p.born = A.now;
      p.safe = A.now + 3 + (A.phase === 'count' ? Math.max(0, A.count) : 0); // a moment to get your bearings (after the countdown)
      p.tx = pt[0]; p.ty = pt[1];
      p.pw.shield = p.pw.magnet = p.pw.turbo = 0;
      emit('spawn', { p });
    }
    function botMass(first) {
      if (royale) return 30;
      if (!first) return START + rng.next() * 30;
      const r = rng.next();
      const m = r < 0.45 ? START + rng.next() * 40 : r < 0.85 ? 60 + rng.next() * 160 : 220 + rng.next() * 380;
      return Math.max(START, m * lv.mass);
    }

    const tc = [0, 0];
    (o.humans || []).forEach((hd) => {
      const p = addPlayer(Object.assign({}, hd, { local: hd.key === o.me, bot: false }));
      if (p.team >= 0) tc[p.team]++;
      if (p.local) A.me = p;
    });
    if (auth) {
      const names = shuffle(BOT_NAMES.slice(), rng);
      for (let i = 0; i < (o.bots | 0); i++) {
        let team = -1;
        if (teams) { team = tc[0] <= tc[1] ? 0 : 1; tc[team]++; }
        const per = PERS[rng.int(PERS.length)];
        const name = names[i % names.length] + (i >= names.length ? ' ' + (1 + Math.floor(i / names.length)) : '');
        const b = addPlayer({ key: 'b' + i, name, color: BOT_COLORS[(i * 5 + 2) % BOT_COLORS.length], team, bot: true, local: true });
        b.ai = { aggr: per.aggr, fear: per.fear, t: rng.next() * 0.4, food: -1, fg: 0, wander: rng.next() * TAU };
      }
    }

    /* ---------- thorns and power-ups (run by the host) ---------- */
    let thornSeq = 0, pupSeq = 0;
    A.maxThorns = Math.max(3, Math.round((size * size) / 1.3e6));
    A.maxPups = Math.max(2, Math.round(size / 1300));
    A.nextPup = 5;
    function addThorn(x, y, vx, vy) {
      if (x == null) { const pt = freeSpot(THORN_R + 160); x = pt[0]; y = pt[1]; }
      A.thorns.push({ id: ++thornSeq, x, y, m: THORN, vx: vx || 0, vy: vy || 0, feed: 0, gone: 0 });
    }
    function removeThorn(id) {
      const i = A.thorns.findIndex((t) => t.id === id);
      if (i < 0) return;
      A.thorns.splice(i, 1);
      if (auth && A.thorns.length < A.maxThorns) addThorn();
    }
    if (auth) for (let i = 0; i < A.maxThorns; i++) addThorn();

    function grant(id, key) {
      const i = A.pups.findIndex((u) => u.id === id);
      const p = A.players.get(key);
      if (i < 0 || !p) return;
      const ty = A.pups[i].type;
      A.pups.splice(i, 1);
      if (net) out.ev.push({ e: 'pug', id, k: key, ty });
      if (p.local) power(p, ty);
    }
    function power(p, ty) {
      if (!POWER[ty]) return;
      p.pw[ty] = A.time + POWER[ty];
      emit('power', { p, ty });
    }

    // everyone starts: this device's own blobs (the others start on their own device)
    for (const p of A.players.values()) if (p.local) spawn(p, p.bot ? botMass(true) : royale ? 30 : A.startMass);
    A.startN = A.players.size;

    /* ---------- moving ---------- */
    function moveLocal(p, dt) {
      const sp = tune('speed', 1) * (p.pw.turbo > A.time ? 1.45 : 1) * (p.bot ? lv.spd : 1);
      const decay = tune('decay', 1) * 0.002, fr = Math.exp(-FRICTION * dt);
      for (const c of p.cells) {
        const r = R(c.m), dx = p.tx - c.x, dy = p.ty - c.y, d = Math.hypot(dx, dy);
        const v = SPEED(c.m) * sp * Math.min(1, d / (r * 0.5 + 24)); // slow down when the pointer is close
        const ox = c.x, oy = c.y;
        if (d > 0.5) { c.x += (dx / d) * v * dt; c.y += (dy / d) * v * dt; }
        c.x += c.ix * dt; c.y += c.iy * dt;
        c.ix *= fr; c.iy *= fr;
        const lim = Math.min(r, size / 2) * 0.5;
        c.x = clamp(c.x, lim, size - lim);
        c.y = clamp(c.y, lim, size - lim);
        const k = Math.min(1, dt * 10);
        c.vx += ((c.x - ox) / dt - c.vx) * k;
        c.vy += ((c.y - oy) / dt - c.vy) * k;
        if (c.m > 150 && decay) c.m -= c.m * decay * dt;
        if (royale) {
          const zx = c.x - size / 2, zy = c.y - size / 2;
          if (zx * zx + zy * zy > A.zr * A.zr) { c.m -= (c.m * 0.09 + 5) * dt; c.hurt = A.now; }
        }
        if (c.m > CELL_CAP) c.m = CELL_CAP;
      }
      ownPhysics(p, dt);
      if (royale) {
        const before = p.cells.length;
        p.cells = p.cells.filter((c) => c.m >= 9);
        if (before && !p.cells.length) die(p, null);
      }
    }
    /** Your own cells push each other apart until they may merge again; then they flow together. */
    function ownPhysics(p, dt) {
      const cs = p.cells;
      if (cs.length < 2) return;
      let ready = 0;
      for (const c of cs) if (A.now >= c.merge) ready++;
      const ct = ready > 1 ? centre(p) : null;
      for (let i = 0; i < cs.length; i++) {
        const a = cs[i];
        if (!a.m) continue;
        if (ct && A.now >= a.merge) {
          const dx = ct.x - a.x, dy = ct.y - a.y, d = Math.hypot(dx, dy);
          if (d > 1) { const v = Math.min(d, 70 * dt); a.x += (dx / d) * v; a.y += (dy / d) * v; }
        }
        for (let j = i + 1; j < cs.length; j++) {
          const b = cs[j];
          if (!b.m) continue;
          const ra = R(a.m), rb = R(b.m);
          let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
          if (A.now >= a.merge && A.now >= b.merge) {
            if (d < Math.max(ra, rb) * 0.75) {
              const [big, small] = a.m >= b.m ? [a, b] : [b, a];
              big.m += small.m;
              small.m = 0;
              big.merge = Math.max(big.merge, small.merge);
            }
            continue;
          }
          if (A.now - a.born < 0.25 || A.now - b.born < 0.25) continue; // just split: let it fly out first
          const min = ra + rb;
          if (d >= min) continue;
          if (d < 0.01) { dx = 1; dy = 0; d = 1; }
          const push = (min - d) * Math.min(1, dt * 14), wa = b.m / (a.m + b.m);
          a.x -= (dx / d) * push * wa; a.y -= (dy / d) * push * wa;
          b.x += (dx / d) * push * (1 - wa); b.y += (dy / d) * push * (1 - wa);
        }
      }
      if (cs.some((c) => !c.m)) p.cells = cs.filter((c) => c.m > 0);
    }
    /** Other devices' blobs: extrapolate from the last packet, then ease the shown position towards it. */
    function moveRemote(p, dt) {
      const k = 1 - Math.exp(-dt * 10);
      for (const c of p.cells) {
        if (c.tt == null) continue;
        const age = Math.min(A.now - c.tt, A.extrap);
        const ex = clamp(c.tx + c.tvx * age, 0, size), ey = clamp(c.ty + c.tvy * age, 0, size);
        c.x += (ex - c.x) * k;
        c.y += (ey - c.y) * k;
        c.vx = c.tvx; c.vy = c.tvy;
        if (c.hide && A.now - c.hide > 1.1) c.hide = 0; // it wasn't eaten after all
      }
    }
    function moveEjects(dt) {
      const fr = Math.exp(-FRICTION * dt);
      for (const e of A.ejects.values()) {
        e.x += e.vx * dt; e.y += e.vy * dt;
        e.vx *= fr; e.vy *= fr;
        if (e.x < EJ_R) { e.x = EJ_R; e.vx = Math.abs(e.vx); }
        if (e.x > size - EJ_R) { e.x = size - EJ_R; e.vx = -Math.abs(e.vx); }
        if (e.y < EJ_R) { e.y = EJ_R; e.vy = Math.abs(e.vy); }
        if (e.y > size - EJ_R) { e.y = size - EJ_R; e.vy = -Math.abs(e.vy); }
        if (A.now - e.born > 90) A.ejects.delete(e.id);
      }
    }

    /* ---------- actions ---------- */
    function aimOf(p, c) {
      let dx = p.tx - c.x, dy = p.ty - c.y, d = Math.hypot(dx, dy);
      if (d < 1) { dx = c.vx || 1; dy = c.vy || 0; d = Math.hypot(dx, dy) || 1; }
      return [dx / d, dy / d];
    }
    function split(p) {
      if (!p || !p.alive || A.phase !== 'play') return false;
      const cap = p.bot ? BOT_CELLS : MAX_CELLS;
      let n = p.cells.length, did = false;
      for (const c of p.cells.slice().sort((a, b) => b.m - a.m)) {
        if (n >= cap) break;
        if (c.m < MIN_SPLIT) continue;
        const [ux, uy] = aimOf(p, c), half = c.m / 2, r = R(half);
        c.m = half;
        const nc = mkCell(p, c.x + ux * r * 0.5, c.y + uy * r * 0.5, half);
        const dist = 140 + r * 2.6; // launched about 2.6 radii forward
        nc.ix = ux * dist * FRICTION + c.ix * 0.3;
        nc.iy = uy * dist * FRICTION + c.iy * 0.3;
        nc.vx = c.vx; nc.vy = c.vy; nc.dm = half;
        c.merge = nc.merge = Math.max(c.merge, A.now + mergeDelay(half));
        p.cells.push(nc);
        n++;
        did = true;
      }
      if (did) emit('split', { p });
      return did;
    }
    function eject(p) {
      if (!p || !p.alive || A.phase !== 'play' || A.now < p.ejT) return false;
      p.ejT = A.now + 0.1;
      let did = false;
      for (const c of p.cells) {
        if (c.m < MIN_EJECT) continue;
        const [ux, uy] = aimOf(p, c), r = R(c.m);
        c.m -= EJ_COST;
        const a = Math.atan2(uy, ux) + (rng.next() - 0.5) * 0.18;
        const id = p.key + ':' + (++p.ejs);
        const e = { id, owner: p.key, x: c.x + Math.cos(a) * (r + EJ_R + 2), y: c.y + Math.sin(a) * (r + EJ_R + 2), vx: Math.cos(a) * 1500, vy: Math.sin(a) * 1500, m: EJ_MASS, born: A.now, col: p.team >= 0 ? TEAM_COL[p.team] : p.color };
        e.x = clamp(e.x, EJ_R, size - EJ_R); e.y = clamp(e.y, EJ_R, size - EJ_R);
        A.ejects.set(id, e);
        if (net) out.ej.push([id, Math.round(e.x), Math.round(e.y), Math.round(e.vx), Math.round(e.vy)]);
        did = true;
      }
      if (did) emit('eject', { p });
      return did;
    }
    /** A big cell on a thorn bursts into pieces (and gets the thorn's mass). */
    function pop(p, c, t) {
      if (auth) removeThorn(t.id);
      else t.gone = A.now;
      if (net) out.ev.push({ e: 'pop', id: t.id });
      c.m += t.m;
      const cap = p.bot ? BOT_CELLS : MAX_CELLS, room = cap - p.cells.length;
      const n = Math.min(room, Math.floor(c.m / 24), 10);
      if (n > 0) {
        const piece = (c.m * 0.5) / n;
        c.m -= piece * n;
        const off = rng.next() * TAU, delay = A.now + mergeDelay(c.m);
        for (let k = 0; k < n; k++) {
          const a = off + (k / n) * TAU, nc = mkCell(p, c.x, c.y, piece), dist = 90 + R(piece) * 2.6;
          nc.ix = Math.cos(a) * dist * FRICTION;
          nc.iy = Math.sin(a) * dist * FRICTION;
          nc.merge = delay;
          p.cells.push(nc);
        }
        c.merge = Math.max(c.merge, delay);
      }
      fx('burst', t.x, t.y, '#9A80E0', 14);
      emit('pop', { p });
    }

    /* ---------- eating ---------- */
    function eatFood(p) {
      const mag = p.pw.magnet > A.time;
      for (const c of p.cells) {
        const r = R(c.m), reach = mag ? r + 150 + r * 0.25 : r;
        const gx0 = clamp(((c.x - reach) / GRID) | 0, 0, cols - 1), gx1 = clamp(((c.x + reach) / GRID) | 0, 0, cols - 1);
        const gy0 = clamp(((c.y - reach) / GRID) | 0, 0, cols - 1), gy1 = clamp(((c.y + reach) / GRID) | 0, 0, cols - 1);
        for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
          const b = buckets[gx + gy * cols];
          for (let k = b.length - 1; k >= 0; k--) {
            const i = b[k];
            if (i === undefined) continue;
            const dx = px[i] - c.x, dy = py[i] - c.y, d2 = dx * dx + dy * dy;
            if (d2 >= reach * reach) continue;
            if (mag && d2 > r * r) fx('suck', px[i], py[i], PEL_COLORS[i % PEL_COLORS.length], 1, c);
            c.m += pelMass(i);
            eatPellet(i);
            if (p === A.me) emit('pellet', { big: pelMass(i) > 1 });
          }
        }
        // ejected mass: anyone heavier can eat it (your own only after a moment, so you can't swallow it back at once)
        if (c.m > EJ_MASS * 1.2) {
          for (const e of A.ejects.values()) {
            if (e.owner === p.key && A.now - e.born < 0.8) continue;
            const dx = e.x - c.x, dy = e.y - c.y, lim = r - EJ_R * 0.3;
            if (lim > 0 && dx * dx + dy * dy < lim * lim) {
              c.m += e.m;
              c.chomp = A.now;
              A.ejects.delete(e.id);
              if (net) out.xe.push(e.id);
            }
          }
        }
        if (c.m > THORN * 1.2) {
          for (const t of A.thorns) {
            if (t.gone) continue;
            const dx = t.x - c.x, dy = t.y - c.y, lim = r - R(t.m) * 0.4;
            if (lim > 0 && dx * dx + dy * dy < lim * lim) { pop(p, c, t); break; }
          }
        }
        for (const u of A.pups) {
          if (u.pend) continue;
          const dx = u.x - c.x, dy = u.y - c.y, lim = r + 18;
          if (dx * dx + dy * dy < lim * lim) {
            if (auth) grant(u.id, p.key);
            else { u.pend = A.now; out.ev.push({ e: 'puc', id: u.id, k: p.key }); }
            break;
          }
        }
      }
    }
    /** This device's blob p: is one of its cells inside a bigger blob? Then it is eaten (the victim decides). */
    function victimCheck(p) {
      if (shielded(p)) return;
      for (let i = p.cells.length - 1; i >= 0; i--) {
        const v = p.cells[i];
        if (!v) continue;
        const rv = R(v.m);
        let hit = null;
        for (const q of A.players.values()) {
          if (q === p || mates(p, q)) continue;
          for (const a of q.cells) {
            if (a.hide || a.m < v.m * EAT) continue;
            const lim = R(a.m) - rv * 0.45, dx = a.x - v.x, dy = a.y - v.y;
            if (lim > 0 && dx * dx + dy * dy < lim * lim) { hit = [q, a]; break; }
          }
          if (hit) break;
        }
        if (hit) eaten(p, i, hit[0], hit[1]);
        if (!p.alive) return;
      }
    }
    function eaten(p, i, q, a) {
      const v = p.cells[i];
      p.cells.splice(i, 1);
      const whole = p.cells.length === 0;
      if (q.local) {
        a.m = Math.min(CELL_CAP, a.m + v.m);
        a.chomp = A.now;
        if (whole) q.kills++;
        emit('ate', { p: q, v: p, m: v.m, kill: whole });
      } else if (net) out.ev.push({ e: 'eat', by: q.key, c: a.id, m: Math.round(v.m * 10) / 10, v: p.key, w: whole ? 1 : 0 });
      fx('burst', v.x, v.y, p.team >= 0 ? TEAM_COL[p.team] : p.color, 8);
      emit('lost', { p, by: q, m: v.m });
      if (whole) die(p, q);
    }
    function die(p, by) {
      p.alive = false;
      p.cells = [];
      p.deaths++;
      p.diedAt = A.now;
      p.by = by ? by.key : null;
      addFeed(by, p);
      if (net) out.ev.push({ e: 'die', k: p.key, by: by ? by.key : null });
      if (royale) eliminate(p);
      else if (p.bot) p.respawn = A.now + 1.5 + rng.next() * 3;
      emit('die', { p, by });
    }
    function eliminate(p) {
      if (p.out) return;
      p.out = true;
      p.place = notOut() + 1;
      if (!A.elim.includes(p.key)) A.elim.push(p.key);
    }
    function addFeed(by, v) {
      const f = { t: A.now, a: by ? by.name : null, ka: by ? by.key : null, b: v.name, kb: v.key };
      A.feed.push(f);
      if (A.feed.length > 12) A.feed.shift();
      emit('feed', f);
    }
    /** My cells swallowing other devices' cells: hide those at once, so eating feels instant (they come back if it
        turns out the other device saw it differently). */
    function predictEats() {
      if (!net) return;
      for (const q of A.players.values()) {
        if (!q.local || !q.alive) continue;
        for (const a of q.cells) {
          const ra = R(a.m);
          for (const p of A.players.values()) {
            if (p.local || mates(p, q) || shielded(p)) continue;
            for (const v of p.cells) {
              if (v.hide || a.m < v.m * EAT) continue;
              const lim = ra - R(v.m) * 0.45, dx = a.x - v.x, dy = a.y - v.y;
              if (lim > 0 && dx * dx + dy * dy < lim * lim) { v.hide = A.now; fx('burst', v.x, v.y, p.team >= 0 ? TEAM_COL[p.team] : p.color, 6); }
            }
          }
        }
      }
    }

    /* ---------- the computer blobs ---------- */
    function nearFood(x, y) {
      const gx = clamp((x / GRID) | 0, 0, cols - 1), gy = clamp((y / GRID) | 0, 0, cols - 1);
      let best = -1, bd = Infinity;
      for (let ring = 0; ring <= 3 && best < 0; ring++) {
        for (let yy = gy - ring; yy <= gy + ring; yy++) for (let xx = gx - ring; xx <= gx + ring; xx++) {
          if (xx < 0 || yy < 0 || xx >= cols || yy >= cols) continue;
          if (Math.max(Math.abs(xx - gx), Math.abs(yy - gy)) !== ring) continue;
          for (const i of buckets[xx + yy * cols]) {
            const d = ((px[i] - x) ** 2 + (py[i] - y) ** 2) / (pelMass(i) > 1 ? 3 : 1);
            if (d < bd) { bd = d; best = i; }
          }
        }
      }
      return best;
    }
    function think(b) {
      const ai = b.ai;
      ai.t = lv.react * (0.7 + rng.next() * 0.6);
      const big = biggest(b);
      if (!big) return;
      const br = R(big.m);
      let fx2 = 0, fy2 = 0, prey = null, pv = 0, danger = 0;
      for (const q of A.players.values()) {
        if (q === b || !q.alive || mates(q, b)) continue;
        for (const c of q.cells) {
          if (c.hide) continue;
          const dx = c.x - big.x, dy = c.y - big.y, dist = Math.hypot(dx, dy) || 1, edge = dist - R(c.m) - br;
          if (c.m >= big.m * EAT) {
            if (shielded(b)) continue;
            const reach = (260 + R(c.m) * 0.6 + (c.m >= big.m * 2.6 ? 200 + R(c.m) * 2.4 : 0)) * lv.fear * ai.fear;
            if (edge < reach) {
              const w = Math.pow(1 - Math.max(0, edge) / reach, 1.5) * 5;
              fx2 -= (dx / dist) * w; fy2 -= (dy / dist) * w;
              danger = Math.max(danger, w);
            }
          } else if (big.m >= c.m * EAT * 1.05 && !shielded(q)) {
            if (edge < 520 * lv.hunt) {
              const v = c.m / (Math.max(0, edge) + 120);
              if (v > pv) { pv = v; prey = { c, dx, dy, dist }; }
            }
          }
        }
      }
      if (prey) {
        const w = 2.2 * lv.aggr * ai.aggr;
        fx2 += (prey.dx / prey.dist) * w; fy2 += (prey.dy / prey.dist) * w;
        const half = big.m / 2, hr = R(half);
        if (lv.split > 0 && half >= prey.c.m * EAT * 1.1 && b.cells.length <= 2 && danger < 0.6 &&
          prey.dist < 140 + hr * 3.6 && rng.next() < lv.split) {
          b.tx = prey.c.x + (prey.c.vx || 0) * 0.25;
          b.ty = prey.c.y + (prey.c.vy || 0) * 0.25;
          split(b);
          return;
        }
      }
      if (big.m > THORN * 1.2) {
        for (const t of A.thorns) {
          const dx = t.x - big.x, dy = t.y - big.y, d = Math.hypot(dx, dy) || 1, edge = d - br - THORN_R;
          if (edge < 140) { const w = 3 * (1 - Math.max(0, edge) / 140); fx2 -= (dx / d) * w; fy2 -= (dy / d) * w; }
        }
      }
      for (const u of A.pups) {
        const dx = u.x - big.x, dy = u.y - big.y, d = Math.hypot(dx, dy) || 1;
        if (d < 600) { fx2 += (dx / d) * 1.6; fy2 += (dy / d) * 1.6; }
      }
      if (!prey && danger < 1.5) {
        if (ai.food < 0 || pg[ai.food] !== ai.fg) { ai.food = nearFood(big.x, big.y); ai.fg = ai.food >= 0 ? pg[ai.food] : 0; }
        if (ai.food >= 0) {
          const dx = px[ai.food] - big.x, dy = py[ai.food] - big.y, d = Math.hypot(dx, dy) || 1;
          fx2 += (dx / d) * 1.2; fy2 += (dy / d) * 1.2;
        }
      }
      const m = 220;
      if (big.x < m) fx2 += ((m - big.x) / m) * 3;
      if (big.x > size - m) fx2 -= ((big.x - size + m) / m) * 3;
      if (big.y < m) fy2 += ((m - big.y) / m) * 3;
      if (big.y > size - m) fy2 -= ((big.y - size + m) / m) * 3;
      if (royale) {
        const zx = size / 2 - big.x, zy = size / 2 - big.y, zd = Math.hypot(zx, zy) || 1, edge = zd - (A.zr * 0.78 - br);
        if (edge > 0) { const w = 4 * Math.min(2, edge / 200 + 0.3); fx2 += (zx / zd) * w; fy2 += (zy / zd) * w; }
      }
      let ang = Math.hypot(fx2, fy2) > 0.01 ? Math.atan2(fy2, fx2) : ai.wander + (rng.next() - 0.5) * 0.6;
      ang += (rng.next() - 0.5) * lv.err * (danger > 1 ? 0.3 : 1);
      ai.wander = ang;
      b.tx = big.x + Math.cos(ang) * 600;
      b.ty = big.y + Math.sin(ang) * 600;
    }

    /* ---------- the host: shared world, clock and the end ---------- */
    function hostTick(dt) {
      for (const t of A.thorns) {
        if (!t.vx && !t.vy) continue;
        const f = Math.exp(-2.5 * dt);
        t.x = clamp(t.x + t.vx * dt, THORN_R, size - THORN_R);
        t.y = clamp(t.y + t.vy * dt, THORN_R, size - THORN_R);
        t.vx *= f; t.vy *= f;
        if (Math.abs(t.vx) + Math.abs(t.vy) < 4) t.vx = t.vy = 0;
      }
      // ejected mass feeds a thorn; a full thorn shoots a new one the way it was fed
      for (const e of A.ejects.values()) {
        for (const t of A.thorns) {
          const dx = e.x - t.x, dy = e.y - t.y, lim = R(t.m);
          if (dx * dx + dy * dy >= lim * lim) continue;
          A.ejects.delete(e.id);
          if (net) out.xe.push(e.id);
          t.m += EJ_MASS;
          if (++t.feed >= THORN_FEEDS) {
            t.m = THORN;
            t.feed = 0;
            const v = Math.hypot(e.vx, e.vy) || 1, ux = e.vx / v || 1, uy = e.vy / v;
            if (A.thorns.length < A.maxThorns * 1.6) addThorn(t.x + ux * THORN_R * 1.2, t.y + uy * THORN_R * 1.2, ux * 900, uy * 900);
          }
          break;
        }
      }
      if (A.pups.length < A.maxPups && A.now >= A.nextPup) {
        const pt = freeSpot(40);
        A.pups.push({ id: ++pupSeq, x: pt[0], y: pt[1], type: PW[rng.int(PW.length)], pend: 0 });
        A.nextPup = A.now + 7 + rng.next() * 9;
      }
      for (const b of A.players.values()) {
        if (!b.bot || !b.local) continue;
        if (!b.alive) { if (!royale && A.now >= b.respawn) spawn(b, botMass(false)); continue; }
        b.ai.t -= dt;
        if (b.ai.t <= 0) think(b);
      }
      if (!royale) { if (A.time >= A.len) end(); return; }
      if (A.time >= A.len + 75) return end();
      if (A.startN > 1 && notOut() <= 1) {
        if (!A.endAt) A.endAt = A.now + 1.2;
        else if (A.now >= A.endAt) end();
      }
    }
    function standings() {
      const ei = (p) => A.elim.indexOf(p.key);
      const list = [...A.players.values()].map((p) => ({ p, mass: p.alive ? massOf(p) : 0 }));
      list.sort((a, b) => {
        if (royale) {
          const oa = a.p.out ? 1 : 0, ob = b.p.out ? 1 : 0;
          if (oa !== ob) return oa - ob;
          if (oa) return ei(b.p) - ei(a.p);
        }
        return b.mass - a.mass || b.p.peak - a.p.peak;
      });
      return list.map(({ p, mass }) => [p.key, p.name, Math.round(mass), Math.round(p.peak), p.kills, p.team, p.bot ? 1 : 0]);
    }
    function teamMass() {
      const s = [0, 0];
      for (const p of A.players.values()) if (p.team >= 0 && p.alive) s[p.team] += massOf(p);
      return s;
    }
    function end() {
      if (A.phase === 'over' || !auth) return;
      A.phase = 'over';
      const st = standings(), tm = teams ? teamMass().map(Math.round) : null;
      const tw = teams ? (tm[0] === tm[1] ? -1 : tm[0] > tm[1] ? 0 : 1) : -1;
      A.result = { st, tw, tm };
      if (role === 'host' && o.send) o.send({ t: 'end', st, tw, tm });
      emit('end', A.result);
    }

    /* ---------- the network ---------- */
    let netT = 0, metaT = -9;
    function cellsArr(p) {
      const a = [];
      for (const c of p.cells) a.push(c.id, Math.round(c.x), Math.round(c.y), Math.round(c.m * 10), Math.round(c.vx), Math.round(c.vy));
      return a;
    }
    function packet() {
      const pk = { t: 's' };
      const me = A.me;
      if (me) Object.assign(pk, { k: me.key, a: me.alive ? 1 : 0, c: cellsArr(me), pk: Math.round(me.peak), ki: me.kills, f: flagsOf(me), o: me.out ? 1 : 0 });
      if (out.pe.length) pk.pe = out.pe.splice(0);
      if (out.ej.length) pk.ej = out.ej.splice(0);
      if (out.xe.length) pk.xe = out.xe.splice(0);
      if (out.ev.length) pk.ev = out.ev.splice(0);
      if (role === 'host') {
        const bots = [...A.players.values()].filter((p) => p.bot);
        pk.B = bots.map((b) => [b.key, b.alive ? 1 : 0, cellsArr(b), Math.round(b.peak), b.kills, flagsOf(b), b.out ? 1 : 0]);
        pk.th = A.thorns.map((t) => [t.id, Math.round(t.x), Math.round(t.y), Math.round(t.m)]);
        pk.pu = A.pups.map((u) => [u.id, Math.round(u.x), Math.round(u.y), PW.indexOf(u.type)]);
        pk.clk = Math.round(A.time * 100) / 100;
        pk.ph = A.phase === 'play' ? 1 : 0;
        if (A.now - metaT > 1.5) { metaT = A.now; pk.bm = bots.map((b) => [b.key, b.name, b.color, b.team]); }
      }
      return pk;
    }
    function netTick(dt) {
      if (!net || role === 'watch' || !o.send || A.phase === 'over') return;
      netT -= dt;
      if (netT > 0) return;
      netT = o.rate || 0.1;
      o.send(packet());
    }
    function syncCells(p, arr) {
      if (!Array.isArray(arr)) return;
      const seen = new Set();
      for (let i = 0; i + 5 < arr.length && i < 6 * 20; i += 6) {
        const id = arr[i], x = +arr[i + 1], y = +arr[i + 2], m = +arr[i + 3] / 10;
        if (!Number.isFinite(x) || !Number.isFinite(y) || !(m > 0)) continue;
        seen.add(id);
        let c = p.cells.find((q) => q.id === id);
        if (!c) {
          c = { id, x, y, m, dm: m, vx: 0, vy: 0, ix: 0, iy: 0, merge: 0, born: A.now, chomp: -9, hide: 0 };
          // a new cell from a split or a burst comes out of the cell it came from
          let near = null, nd = Infinity;
          for (const q of p.cells) { const d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < nd) { nd = d; near = q; } }
          if (near && nd < (R(near.m) * 6) ** 2) { c.x = near.x; c.y = near.y; c.dm = m * 0.6; }
          p.cells.push(c);
        } else if (m > c.m + Math.max(3, c.m * 0.08)) c.chomp = A.now; // a big gulp
        c.tx = clamp(x, 0, size); c.ty = clamp(y, 0, size);
        c.tvx = clamp(+arr[i + 4] || 0, -4000, 4000); c.tvy = clamp(+arr[i + 5] || 0, -4000, 4000);
        c.tt = A.now;
        c.m = Math.min(CELL_CAP, m);
      }
      if (seen.size !== p.cells.length) p.cells = p.cells.filter((c) => seen.has(c.id));
    }
    function applyRemote(p, alive, cells, peak, kills, flags, isOut) {
      p.seen = true;
      p.alive = !!alive;
      syncCells(p, alive ? cells : []);
      if (Number.isFinite(+peak)) p.peak = +peak;
      if (Number.isFinite(+kills)) p.kills = +kills;
      p.flags = (flags | 0) & 7;
      if (royale && isOut && !p.out) eliminate(p);
    }
    function handleEvent(e) {
      if (!e || typeof e !== 'object') return;
      if (e.e === 'eat') {
        const q = A.players.get(e.by), m = +e.m;
        if (!q || !q.local || !(m > 0)) return;
        const c = q.cells.find((x) => x.id === e.c) || biggest(q);
        if (!c) return;
        c.m = Math.min(CELL_CAP, c.m + Math.min(m, CELL_CAP));
        c.chomp = A.now;
        if (e.w) q.kills++;
        emit('ate', { p: q, v: A.players.get(e.v) || null, m, kill: !!e.w });
      } else if (e.e === 'die') {
        const v = A.players.get(e.k);
        if (!v || v.local) return;
        addFeed(A.players.get(e.by) || null, v);
        if (royale) eliminate(v);
      } else if (e.e === 'pop') {
        if (auth) removeThorn(e.id);
        else { const t = A.thorns.find((x) => x.id === e.id); if (t) t.gone = A.now; }
      } else if (e.e === 'puc') {
        if (auth) grant(e.id, e.k);
      } else if (e.e === 'pug') {
        const i = A.pups.findIndex((u) => u.id === e.id);
        if (i >= 0) A.pups.splice(i, 1);
        const p = A.players.get(e.k);
        if (p && p.local && !auth) power(p, e.ty);
      }
    }
    A.receive = function (msg, from) {
      if (!msg || typeof msg !== 'object') return;
      if (msg.t === 'end') {
        if (from !== 0 || auth || A.phase === 'over' || !Array.isArray(msg.st)) return;
        A.phase = 'over';
        A.result = { st: msg.st, tw: msg.tw == null ? -1 : msg.tw, tm: msg.tm || null };
        emit('end', A.result);
        return;
      }
      if (msg.t !== 's') return;
      if (msg.k === 'p' + from) {
        const p = A.players.get(msg.k);
        if (p && !p.local) applyRemote(p, msg.a, msg.c, msg.pk, msg.ki, msg.f, msg.o);
      }
      if (Array.isArray(msg.pe)) for (let i = 0; i + 1 < msg.pe.length; i += 2) gotPellet(+msg.pe[i], +msg.pe[i + 1]);
      if (Array.isArray(msg.ej)) {
        for (const e of msg.ej) {
          if (!Array.isArray(e) || typeof e[0] !== 'string' || A.ejects.has(e[0])) continue;
          const owner = A.players.get(e[0].split(':')[0]);
          if (!owner || owner.local) continue;
          const x = +e[1], y = +e[2];
          if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
          A.ejects.set(e[0], { id: e[0], owner: owner.key, x, y, vx: clamp(+e[3] || 0, -3000, 3000), vy: clamp(+e[4] || 0, -3000, 3000), m: EJ_MASS, born: A.now, col: owner.team >= 0 ? TEAM_COL[owner.team] : owner.color });
        }
      }
      if (Array.isArray(msg.xe)) for (const id of msg.xe) A.ejects.delete(id);
      if (Array.isArray(msg.ev)) for (const e of msg.ev.slice(0, 200)) handleEvent(e);
      if (from !== 0 || auth) return;
      // the host's part: computer blobs, thorns, power-ups and the clock
      if (Array.isArray(msg.bm)) {
        for (const b of msg.bm) {
          if (!Array.isArray(b) || !/^b\d{1,3}$/.test(b[0])) continue;
          const p = A.players.get(b[0]) || addPlayer({ key: b[0], bot: true });
          p.name = String(b[1] || '?').slice(0, 20);
          if (typeof b[2] === 'string' && /^#[0-9a-f]{6}$/i.test(b[2])) p.color = b[2];
          if (teams) p.team = (b[3] | 0) % 2;
        }
      }
      if (Array.isArray(msg.B)) {
        for (const b of msg.B) {
          if (!Array.isArray(b) || !/^b\d{1,3}$/.test(b[0])) continue;
          const p = A.players.get(b[0]) || addPlayer({ key: b[0], name: '…', bot: true });
          applyRemote(p, b[1], b[2], b[3], b[4], b[5], b[6]);
        }
      }
      if (Array.isArray(msg.th)) {
        const next = [];
        for (const t of msg.th) {
          if (!Array.isArray(t)) continue;
          const old = A.thorns.find((x) => x.id === t[0]);
          if (old && old.gone && A.now - old.gone < 1.5) continue; // just burst here; the host hasn't heard yet
          const x = +t[1], y = +t[2], m = clamp(+t[3] || THORN, THORN * 0.5, THORN * 3);
          if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
          if (old) { old.tx = x; old.ty = y; old.m = m; old.gone = 0; next.push(old); } else next.push({ id: t[0], x, y, tx: x, ty: y, m, vx: 0, vy: 0, feed: 0, gone: 0 });
        }
        A.thorns = next;
      }
      if (Array.isArray(msg.pu)) {
        const next = [];
        for (const u of msg.pu) {
          if (!Array.isArray(u) || !PW[u[3]]) continue;
          const old = A.pups.find((x) => x.id === u[0]);
          const x = +u[1], y = +u[2];
          if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
          next.push(old ? Object.assign(old, { x, y }) : { id: u[0], x, y, type: PW[u[3]], pend: 0 });
        }
        A.pups = next;
      }
      if (Number.isFinite(+msg.clk)) {
        if (msg.ph && A.phase === 'count') { A.phase = 'play'; A.count = 0; emit('go'); }
        if (A.phase === 'play' && Math.abs(+msg.clk - A.time) > 0.35) A.time = +msg.clk;
      }
    };

    /* ---------- one frame ---------- */
    A.step = function (dt) {
      if (!(dt > 0)) return;
      A.now += dt;
      if (A.phase === 'count') {
        A.count -= dt;
        if (A.count <= 0) { A.phase = 'play'; emit('go'); }
      } else if (A.phase === 'play') A.time += dt;
      if (royale) {
        const r0 = size * 0.74, r1 = size * 0.06, hold = 20, span = Math.max(30, A.len - hold);
        A.zr = A.time <= hold ? r0 : Math.max(r1, r0 - ((r0 - r1) * (A.time - hold)) / span);
      }
      for (const p of A.players.values()) if (!p.local) moveRemote(p, dt);
      if (!auth) {
        const k = 1 - Math.exp(-dt * 8);
        for (const t of A.thorns) if (t.tx != null) { t.x += (t.tx - t.x) * k; t.y += (t.ty - t.y) * k; }
      }
      if (A.phase === 'play') {
        if (auth) hostTick(dt);
        if (A.phase === 'play') {
          for (const p of A.players.values()) if (p.local && p.alive) moveLocal(p, dt);
          moveEjects(dt);
          for (const p of A.players.values()) if (p.local && p.alive) eatFood(p);
          for (const p of A.players.values()) if (p.local && p.alive) victimCheck(p);
          predictEats();
          for (const p of A.players.values()) {
            if (!p.local) continue;
            const m = massOf(p);
            if (m > p.peak) p.peak = m;
            p.flags = flagsOf(p);
          }
          for (const u of A.pups) if (u.pend && A.now - u.pend > 2) u.pend = 0; // the host never answered
          for (const t of A.thorns) if (t.gone && A.now - t.gone > 1.5) t.gone = 0;
        }
      }
      stepFx(dt);
      const k = Math.min(1, dt * 9);
      for (const p of A.players.values()) for (const c of p.cells) c.dm += (c.m - c.dm) * k;
      netTick(dt);
    };

    /* ---------- for the screen around it ---------- */
    A.split = split;
    A.eject = eject;
    A.end = end;
    A.massOf = massOf;
    A.centre = centre;
    A.biggest = biggest;
    A.shielded = shielded;
    A.mates = mates;
    A.standings = standings;
    A.teamMass = teamMass;
    A.notOut = notOut;
    A.respawn = (p) => { if (p && p.local && !p.alive && !royale && A.phase === 'play') spawn(p, A.startMass); };
    A.remove = (key) => {
      const p = A.players.get(key);
      if (!p || p.local) return;
      if (royale) eliminate(p);
      A.players.delete(key);
    };
    /** The board: every blob in the arena by mass (alive ones). */
    A.board = () => [...A.players.values()].filter((p) => p.alive && p.cells.length).map((p) => ({ p, m: massOf(p) })).sort((a, b) => b.m - a.m);
    /** What a spectator who joins mid-round needs (the dots that were eaten, the clock). */
    A.snapshot = () => {
      const pe = [];
      for (let i = 0; i < NP; i++) if (pg[i]) pe.push(i, pg[i] - 1);
      return { pe, clk: A.time, ph: A.phase === 'play' ? 1 : 0 };
    };
    A.applySnapshot = (s) => {
      if (!s || typeof s !== 'object') return;
      if (Array.isArray(s.pe)) for (let i = 0; i + 1 < s.pe.length; i += 2) gotPellet(+s.pe[i], +s.pe[i + 1]);
      if (Number.isFinite(+s.clk)) A.time = +s.clk;
      if (s.ph) { A.phase = 'play'; A.count = 0; }
    };
    A.addThorn = addThorn;
    A.power = power;
    return A;
  }

  /* ---------- levels ---------- */
  // [mode, computer level, minutes, goal, needed, extra stars by, 2 stars, 3 stars]
  const LV = [
    ['classic', 'easy', '3', 'mass', 150, 'mass', 300, 500],
    ['classic', 'easy', '3', 'kills', 1, 'kills', 3, 5],
    ['royale', 'easy', '3', 'rank', 5, 'rank', 3, 1],
    ['classic', 'easy', '3', 'rank', 3, 'rank', 2, 1],
    ['teams', 'easy', '3', 'team', 1, 'mass', 300, 600],
    ['classic', 'normal', '3', 'mass', 300, 'mass', 600, 900],
    ['classic', 'normal', '3', 'kills', 3, 'kills', 5, 8],
    ['royale', 'normal', '3', 'rank', 3, 'rank', 2, 1],
    ['teams', 'normal', '3', 'team', 1, 'mass', 500, 900],
    ['classic', 'normal', '5', 'rank', 1, 'mass', 1000, 1600],
    ['classic', 'hard', '3', 'mass', 500, 'mass', 900, 1400],
    ['royale', 'hard', '3', 'rank', 3, 'rank', 2, 1],
    ['classic', 'hard', '5', 'kills', 5, 'kills', 8, 12],
    ['teams', 'hard', '5', 'team', 1, 'mass', 900, 1500],
    ['royale', 'hard', '5', 'rank', 1, 'mass', 800, 1400],
  ];
  function lvMet(kind, need, d) {
    if (!d) return false;
    if (kind === 'mass') return d.peak >= need;
    if (kind === 'kills') return d.kills >= need;
    if (kind === 'rank') return d.rank > 0 && d.rank <= need;
    if (kind === 'team') return !!d.teamWin;
    return false;
  }
  function lvGoal(kind, need) {
    if (kind === 'mass') return T(`Grow to a mass of ${need}`, `Groei tot een massa van ${need}`);
    if (kind === 'kills') return need === 1 ? T('Eat another blob', 'Eet een andere blob op') : T(`Eat ${need} blobs`, `Eet ${need} blobs op`);
    if (kind === 'rank') return need === 1 ? T('Finish first', 'Eindig als eerste') : T(`Finish in the top ${need}`, `Eindig in de top ${need}`);
    return T('Win with your team', 'Win met je team');
  }

  /* ---------- look ---------- */
  const css = `
  .ba { display: flex; flex-direction: column; gap: 10px; width: 100%; }
  .ba-wrap { position: relative; width: 100%; max-width: 1100px; margin: 0 auto; height: 460px; border: 2px solid var(--ill-ink); border-radius: 14px; overflow: hidden; background: #0F1729; box-shadow: 0 4px 0 var(--ill-shadow); touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  .ba-wrap canvas { display: block; width: 100%; height: 100%; touch-action: none; cursor: crosshair; }
  .ba-wrap:fullscreen { border: 0; border-radius: 0; max-width: none; width: 100vw; height: 100vh !important; }
  .ba-lb { position: absolute; top: 8px; right: 8px; margin: 0; padding: 6px 9px 7px; list-style: none; min-width: 130px; max-width: 44%; background: rgba(10, 14, 28, .62); color: #fff; border-radius: 10px; font-size: 12px; pointer-events: none; }
  .ba-lb h4 { margin: 0 0 3px; font-size: 11px; letter-spacing: .04em; text-transform: uppercase; opacity: .75; }
  .ba-lb li { display: flex; gap: 8px; justify-content: space-between; white-space: nowrap; line-height: 1.5; }
  .ba-lb li .n { overflow: hidden; text-overflow: ellipsis; }
  .ba-lb li b { font-variant-numeric: tabular-nums; font-weight: 600; opacity: .9; }
  .ba-lb li.me { color: #F2C641; font-weight: 700; }
  .ba-lb li.gap { opacity: .5; justify-content: center; line-height: 1; }
  .ba-feed { position: absolute; top: 8px; left: 8px; margin: 0; padding: 0; list-style: none; max-width: 50%; pointer-events: none; font-size: 12px; color: #fff; }
  .ba-feed li { background: rgba(10, 14, 28, .55); border-radius: 8px; padding: 2px 8px; margin-bottom: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; animation: ba-in .25s ease-out; }
  .ba-feed li.me { background: rgba(242, 198, 65, .85); color: #231F2A; font-weight: 700; }
  .ba-teams { position: absolute; top: 8px; left: 50%; transform: translateX(-50%); display: flex; gap: 4px; pointer-events: none; font-size: 12px; font-weight: 700; color: #fff; }
  .ba-teams span { padding: 3px 9px; border-radius: 999px; border: 2px solid var(--ill-ink); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .ba-btns { position: absolute; right: 10px; bottom: 10px; display: flex; gap: 10px; align-items: flex-end; }
  .ba-btns button { width: 60px; height: 60px; padding: 0; border-radius: 50%; border: 2px solid var(--ill-ink); background: var(--p-cream); color: var(--ill-ink); display: grid; place-items: center; align-content: center; gap: 0; font: 700 10px/1.1 var(--font); box-shadow: 0 4px 0 rgba(0, 0, 0, .45); touch-action: none; cursor: pointer; opacity: .92; }
  .ba-btns .ba-split { width: 72px; height: 72px; background: var(--p-yellow); }
  .ba-btns button:active, .ba-btns button.on { transform: translateY(3px); box-shadow: 0 1px 0 rgba(0, 0, 0, .45); }
  .ba-btns button:disabled { opacity: .45; }
  .ba-btns svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  .ba-pw { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); display: flex; flex-direction: column; gap: 6px; pointer-events: none; }
  .ba-pw span { display: flex; align-items: center; gap: 6px; padding: 3px 9px 3px 4px; border-radius: 999px; background: rgba(10, 14, 28, .62); color: #fff; font-size: 12px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .ba-pw i { width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--ill-ink); display: grid; place-items: center; }
  .ba-pw svg { width: 12px; height: 12px; fill: #231F2A; }
  .ba-ov { position: absolute; inset: 0; display: grid; place-items: center; padding: 12px; background: rgba(10, 14, 28, .35); }
  .ba-ov[hidden] { display: none; }
  .ba-card { width: 100%; max-width: 360px; max-height: 100%; overflow: auto; text-align: center; background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 16px; padding: 14px 18px 16px; box-shadow: 0 5px 0 rgba(0, 0, 0, .35); animation: pop .3s; }
  .ba-card h3 { margin: 2px 0 6px; font-size: 20px; }
  .ba-card p { margin: 6px 0; color: #5b5560; font-size: 14px; }
  .ba-card .ba-acts { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 12px; }
  .ba-card .ba-keys { font-size: 12px; color: #6b6570; }
  .ba-card ol { text-align: left; margin: 8px auto 0; padding-left: 22px; max-width: 260px; font-size: 14px; }
  .ba-card ol li.me { font-weight: 700; }
  .ba-joy { position: absolute; width: 112px; height: 112px; margin: -56px 0 0 -56px; border-radius: 50%; border: 2px solid rgba(255, 255, 255, .35); background: rgba(255, 255, 255, .07); pointer-events: none; }
  .ba-joy i { position: absolute; left: 50%; top: 50%; width: 46px; height: 46px; margin: -23px 0 0 -23px; border-radius: 50%; background: rgba(255, 255, 255, .4); border: 2px solid rgba(255, 255, 255, .6); }
  .ba-tools { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
  .ba-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; }
  .ba-back { align-self: flex-start; }
  .ba-setup { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 560px; margin: 0 auto; }
  .ba-setup .ba-friends { align-self: center; }
  .ba-hero { display: flex; gap: 12px; align-items: center; }
  .ba-hero svg { width: 64px; height: 64px; flex: none; }
  .ba-hero p { margin: 4px 0 0; color: var(--muted); font-size: 14px; }
  @keyframes ba-in { from { opacity: 0; transform: translateX(-8px); } to { opacity: 1; transform: none; } }
  @media (max-width: 520px) {
    .ba-lb { font-size: 11px; min-width: 0; padding: 4px 7px; }
    .ba-feed { font-size: 11px; }
    .ba-btns button { width: 54px; height: 54px; }
    .ba-btns .ba-split { width: 64px; height: 64px; }
  }
  @media (prefers-reduced-motion: reduce) { .ba-feed li, .ba-card { animation: none; } }
  `;

  const ART = (() => {
    const K = '#231F2A', O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
    return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#22324F" ${O}/>` +
      '<path d="M1 16h46M1 32h46M16 1v46M32 1v46" stroke="rgba(255,255,255,.08)" stroke-width="1.2"/>' +
      '<circle cx="9" cy="9" r="2" fill="#F2715F"/><circle cx="40" cy="40" r="2" fill="#6CCB7A"/><circle cx="9" cy="39" r="2" fill="#5BC0EB"/><circle cx="27" cy="7" r="1.8" fill="#B79CF0"/>' +
      `<path d="M38.5 30l1.6 3.2 3.5.5-2.5 2.5.6 3.5-3.2-1.7-3.2 1.7.6-3.5-2.5-2.5 3.5-.5z" fill="#F2C641" ${O} stroke-width="1.4"/>` +
      `<circle cx="37" cy="13" r="5" fill="#3A78C9" ${O}/>` +
      `<circle cx="20" cy="27" r="13" fill="#F2C641" ${O}/>` +
      '<ellipse cx="15.5" cy="21.5" rx="4" ry="2.2" fill="rgba(255,255,255,.35)" transform="rotate(-30 15.5 21.5)"/>' +
      `<ellipse cx="17" cy="24" rx="2.6" ry="3" fill="#fff" ${O} stroke-width="1.5"/><ellipse cx="24.5" cy="24" rx="2.6" ry="3" fill="#fff" ${O} stroke-width="1.5"/>` +
      `<circle cx="18.2" cy="23.4" r="1.3" fill="${K}"/><circle cx="25.7" cy="23.4" r="1.3" fill="${K}"/>` +
      `<ellipse cx="22" cy="31.5" rx="3" ry="2.4" fill="${K}"/>` +
      '<circle cx="36" cy="12" r="1.1" fill="#fff"/><circle cx="38.6" cy="12" r="1.1" fill="#fff"/>';
  })();
  const SVG = {
    split: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8.5" cy="14.5" r="5"/><circle cx="17.5" cy="7.5" r="3.5"/><path d="M12.5 11.2l1.8-1.4"/></svg>',
    eject: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="12" r="6"/><circle cx="20" cy="12" r="1.8"/><path d="M15.6 12h1.2"/></svg>',
    full: '<svg viewBox="0 0 24 24" aria-hidden="true" class="icon"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    shield: '<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0-9L7.5-6 6.5 3Q4.5 8 0 10-4.5 8-6.5 3L-7.5-6Z"/></svg>',
    magnet: '<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M-8-8h5v7a3 3 0 0 0 6 0v-7h5v7a8 8 0 0 1-16 0z"/></svg>',
    turbo: '<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M2-11L-6 2h5L-3 11 6-2H1z"/></svg>',
  };
  const PW_PATH = {
    shield: 'M0-9L7.5-6 6.5 3Q4.5 8 0 10-4.5 8-6.5 3L-7.5-6Z',
    magnet: 'M-8-8h5v7a3 3 0 0 0 6 0v-7h5v7a8 8 0 0 1-16 0z',
    turbo: 'M2-11L-6 2h5L-3 11 6-2H1z',
  };
  const PW_PATHS = {};
  const pwPath = (ty) => PW_PATHS[ty] || (PW_PATHS[ty] = typeof Path2D === 'function' ? new Path2D(PW_PATH[ty]) : null);

  const MODES = () => [['classic', T('Classic', 'Klassiek')], ['royale', 'Royale'], ['teams', T('Teams', 'Teams')]];
  const AIS = () => [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]];
  const LENS = () => [['3', T('3 min', '3 min')], ['5', T('5 min', '5 min')], ['8', T('8 min', '8 min')], ['inf', T('Endless', 'Oneindig')]];
  /** The length of a round in seconds: Infinity for an endless one. Royale always has a clock (its zone shrinks over
      it, and the last blob standing wins anyway), so Endless gives it 5 minutes. */
  const lenOf = (mode, v) => (v === 'inf' ? (mode === 'royale' ? 300 : Infinity) : (+v || 3) * 60);
  /** The length choice as it counts for this mode (Royale has no Endless: it gets 5 minutes). */
  const lenPick = (mode, v) => (mode === 'royale' && v === 'inf' ? '5' : v);
  const labelOf = (list, v) => (list.find((x) => x[0] === v) || list[0])[1];
  /** The length for achievements: the set time, or for an endless round the time it lasted. */
  const playedLen = (info) => Math.round(info.endless ? info.time : info.len);
  const modeText = (m) => (m === 'royale'
    ? T('The arena shrinks. Outside the zone you lose mass fast, and once eaten you are out. The last blob standing wins.', 'De arena krimpt. Buiten de zone verlies je snel massa, en wie opgegeten wordt is af. De laatste blob die overblijft wint.')
    : m === 'teams'
      ? T('Two teams: you can\'t eat your teammates, and they can\'t eat you. Feed them with ejected mass. The heaviest team wins.', 'Twee teams: je kunt je teamgenoten niet opeten en zij jou niet. Voer ze met uitgestoten massa. Het zwaarste team wint.')
      : T('Eat dots and smaller blobs, flee from bigger ones. Eaten? Jump straight back in. The biggest blob when time is up wins.', 'Eet stipjes en kleinere blobs, vlucht voor grotere. Opgegeten? Spring meteen weer in. De grootste blob als de tijd om is wint.'));
  const modeName = (m) => (MODES().find((x) => x[0] === m) || MODES()[0])[1];
  const fmt = (n) => Math.round(n).toLocaleString(App.locale);
  const mmss = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const ord = (n) => (App.lang === 'nl' ? n + 'e' : n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'));
  const TEAM_NAME = () => [T('Team ▲', 'Team ▲'), T('Team ●', 'Team ●')];

  /** The size of an arena for this many blobs: the same on every device. */
  const arenaSize = (n) => Math.round(clamp(5000 * Math.sqrt(Math.max(1, n) / 15), 4000, 7000) / 50) * 50;

  /* ---------- one round on the screen: canvas, controls, HUD ----------
     S: { role, seed, mode, len (s), ai, bots, size, pellets, humans, me, send, rate, extrap, snapshot, solo, above, onEnd } */
  function round(ctx, parent, S) {
    const { h } = ctx;
    const life = [];
    const listen = (t, ev, fn, opt) => { t.addEventListener(ev, fn, opt); life.push(() => t.removeEventListener(ev, fn, opt)); };
    const timers = [];
    const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
    const motion = !App.reducedMotion();
    const touch = matchMedia('(pointer: coarse)').matches;
    const watch = S.role === 'watch';
    const endless = !Number.isFinite(S.len); // no clock: the round goes on until you (or the host) end it

    const el = h('div', { class: 'ba' });
    const bar = ctx.bar([
      { key: 'mass', label: T('Mass', 'Massa'), value: '–' },
      { key: 'best', label: T('Biggest', 'Grootste'), value: '0', hl: true },
      { key: 'rank', label: S.mode === 'royale' ? T('Left', 'Over') : T('Place', 'Plek'), value: '–' },
      { key: 'time', label: S.mode === 'royale' ? T('Zone', 'Zone') : endless ? T('Played', 'Gespeeld') : T('Time', 'Tijd'), value: endless ? '0:00' : mmss(S.len) },
    ]);
    el.appendChild(bar);
    if (S.above) el.appendChild(S.above);
    const wrap = h('div', { class: 'ba-wrap' });
    const cv = h('canvas', { role: 'img', 'aria-label': T('The arena. Steer with the mouse, a finger or the arrow keys.', 'De arena. Stuur met de muis, een vinger of de pijltjestoetsen.') });
    const lb = h('ol', { class: 'ba-lb', 'aria-hidden': 'true' });
    const feed = h('ul', { class: 'ba-feed', 'aria-hidden': 'true' });
    const teamsEl = S.mode === 'teams' ? h('div', { class: 'ba-teams', 'aria-hidden': 'true' }) : null;
    const pwEl = h('div', { class: 'ba-pw', 'aria-hidden': 'true' });
    const ejectBtn = h('button', { type: 'button', class: 'ba-eject', 'aria-label': T('Eject mass (E)', 'Massa uitstoten (E)'), html: SVG.eject });
    const splitBtn = h('button', { type: 'button', class: 'ba-split', 'aria-label': T('Split (Space)', 'Splitsen (spatie)'), html: SVG.split });
    const btns = h('div', { class: 'ba-btns' }, ejectBtn, splitBtn);
    if (watch) btns.hidden = true;
    const joy = h('div', { class: 'ba-joy', hidden: true }, h('i'));
    const ov = h('div', { class: 'ba-ov', hidden: true });
    const live = h('p', { class: 'ba-sr', 'aria-live': 'polite' });
    App.append(wrap, [cv, teamsEl, lb, feed, pwEl, joy, btns, ov]);
    el.appendChild(wrap);
    const fsBtn = document.fullscreenEnabled && wrap.requestFullscreen
      ? h('button', { type: 'button', class: 'btn sm', onclick: () => (document.fullscreenElement ? document.exitFullscreen() : wrap.requestFullscreen()).catch(() => {}) }, h('span', { html: SVG.full }), T('Full screen', 'Volledig scherm'))
      : null;
    // an endless round ends when the player (alone) or the host says so: the standings at that moment count
    const stopBtn = endless && (S.solo || S.role === 'host')
      ? h('button', { type: 'button', class: 'btn sm', onclick: () => askStop() }, ctx.icon('flag'), T('End the round', 'Ronde beëindigen'))
      : null;
    const tools = h('div', { class: 'ba-tools' }, stopBtn, fsBtn, S.tools || null);
    if (stopBtn || fsBtn || S.tools) el.appendChild(tools);
    el.appendChild(live);
    parent.appendChild(el);
    const say = (t) => { live.textContent = ''; later(() => { live.textContent = t; }, 30); };

    /* ---------- the arena ---------- */
    let A = null;
    const tuneOf = (k) => ctx.tune(k);
    A = Arena({
      seed: S.seed, mode: S.mode, len: S.len, ai: S.ai, bots: S.bots, size: S.size, pellets: S.pellets, startMass: S.startMass,
      role: S.role, seat: S.seat, me: S.me, humans: S.humans, send: S.send, rate: S.rate, extrap: S.extrap,
      tune: tuneOf, fx: motion, countdown: S.countdown, on: onEvent,
    });
    if (S.snapshot) A.applySnapshot(S.snapshot);
    wrap.ba = A; // for tests: the running arena (read only)
    const me = A.me;

    /* ---------- events from the arena ---------- */
    let tickSnd = 0, lastCount = 4, warned = false, ended = false;
    function onEvent(type, d) {
      if (!A) return; // the first spawns, while the arena is being built
      const mine = d.p && d.p === A.me;
      if (type === 'go') { ctx.tone(990, 0.08, 'sine', 0.05); hideOv(); }
      else if (type === 'pellet') {
        if (A.now - tickSnd > 0.09) { tickSnd = A.now; ctx.tone(d.big ? 880 : 1100 + Math.random() * 300, 0.025, 'sine', d.big ? 0.025 : 0.012); }
      } else if (type === 'ate' && mine) {
        ctx.tone(330, 0.09, 'triangle', 0.05);
        later(() => ctx.tone(220, 0.1, 'triangle', 0.04), 70);
        if (d.kill) { ctx.vibrate(25); if (d.v) say(T(`You ate ${d.v.name}`, `Je hebt ${d.v.name} opgegeten`)); }
      } else if (type === 'lost' && mine) { ctx.tone(180, 0.12, 'sawtooth', 0.03); }
      else if (type === 'die' && mine) {
        ctx.sfx.bad();
        ctx.vibrate([40, 40, 80]);
        say(d.by ? T(`${d.by.name} ate you`, `${d.by.name} heeft je opgegeten`) : T('The zone got you', 'De zone heeft je te pakken'));
        later(deathCard, 650);
      } else if (type === 'split' && mine) ctx.tone(620, 0.05, 'square', 0.02);
      else if (type === 'eject' && mine) ctx.tone(300, 0.03, 'sine', 0.025);
      else if (type === 'pop' && mine) { ctx.tone(140, 0.16, 'sawtooth', 0.045); ctx.vibrate(30); }
      else if (type === 'power' && mine) {
        ctx.sfx.good();
        say({ shield: T('Shield: nobody can eat you for 6 seconds', 'Schild: 6 seconden kan niemand je opeten'), magnet: T('Magnet: you pull in dots for 9 seconds', 'Magneet: 9 seconden trek je stipjes aan'), turbo: T('Turbo: extra speed for 6 seconds', 'Turbo: 6 seconden extra snel') }[d.ty]);
      } else if (type === 'feed') addFeed(d);
      else if (type === 'end') later(over, 50);
    }

    /* ---------- sizes ---------- */
    let cw = 0, ch = 0, dpr = 1;
    const g = cv.getContext('2d');
    function fitHeight() {
      if (document.fullscreenElement === wrap) return;
      const top = wrap.getBoundingClientRect().top + window.scrollY;
      const w = wrap.clientWidth || 360;
      const avail = window.innerHeight - Math.min(top, window.innerHeight * 0.45) - (S.tools || fsBtn || stopBtn ? 64 : 20);
      // at least 320px, or less on a phone on its side (a short screen), so the arena still fits without scrolling
      const least = Math.min(320, Math.max(200, window.innerHeight - 64));
      wrap.style.height = Math.round(clamp(avail, least, Math.min(900, w * 1.55))) + 'px';
    }
    function fitCanvas() {
      cw = wrap.clientWidth; ch = wrap.clientHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cw * ch > 1.6e6) dpr = Math.min(dpr, 1.5);
      cv.width = Math.max(1, Math.round(cw * dpr));
      cv.height = Math.max(1, Math.round(ch * dpr));
    }
    fitHeight();
    fitCanvas();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fitCanvas) : null;
    if (ro) { ro.observe(wrap); life.push(() => ro.disconnect()); }
    listen(window, 'resize', () => { fitHeight(); fitCanvas(); });
    listen(document, 'fullscreenchange', () => { if (document.fullscreenElement !== wrap) fitHeight(); fitCanvas(); });

    /* ---------- camera ---------- */
    const cam = { x: S.size / 2, y: S.size / 2, view: 1000, s: 0.5 };
    if (me && me.cells.length) { cam.x = me.cells[0].x; cam.y = me.cells[0].y; }
    let follow = null; // after you are eaten: who ate you
    function camTarget() {
      if (me && me.alive) {
        const c = A.centre(me);
        if (c) {
          let spread = 0;
          for (const k of me.cells) spread = Math.max(spread, Math.hypot(k.x - c.x, k.y - c.y) + R(k.m));
          const view = Math.max(950 * Math.pow(Math.max(1, R(c.m)) / R(START), 0.42), spread * 2.2 + 300);
          return { x: c.x, y: c.y, view };
        }
      }
      let who = follow ? A.players.get(follow) : null;
      if (watch || !who || !who.alive) { const top = A.board()[0]; who = top ? top.p : null; }
      const c = who ? A.centre(who) : null;
      if (c) return { x: c.x, y: c.y, view: Math.max(1300, 950 * Math.pow(R(c.m) / R(START), 0.42)) };
      return { x: cam.x, y: cam.y, view: Math.max(cam.view, 1400) };
    }
    function camStep(dt) {
      const t = camTarget();
      const sm = Math.max(0.05, ctx.tune('smooth') == null ? 1 : ctx.tune('smooth'));
      const k = 1 - Math.exp((-dt * 7) / sm);
      cam.x += (t.x - cam.x) * k;
      cam.y += (t.y - cam.y) * k;
      const view = t.view * (ctx.tune('zoom') || 1);
      cam.view += (view - cam.view) * (1 - Math.exp(-dt * 2.5));
      cam.s = Math.min(cw, ch) / Math.max(200, cam.view);
    }
    const toWorld = (sx, sy) => ({ x: cam.x + (sx - cw / 2) / cam.s, y: cam.y + (sy - ch / 2) / cam.s });

    /* ---------- input ---------- */
    let mouse = null, kb = { l: 0, r: 0, u: 0, d: 0 }, kbOn = false, joyS = null, ejectHeld = false;
    const local = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    listen(cv, 'pointerdown', (e) => {
      if (e.pointerType === 'mouse') { mouse = local(e); kbOn = false; return; }
      if (joyS) return;
      const p = local(e);
      joyS = { id: e.pointerId, x0: p.x, y0: p.y, x: p.x, y: p.y };
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* fine */ }
      joy.style.left = p.x + 'px'; joy.style.top = p.y + 'px'; joy.hidden = false;
      joy.firstChild.style.transform = '';
      kbOn = false;
      e.preventDefault();
    });
    listen(cv, 'pointermove', (e) => {
      if (e.pointerType === 'mouse') { mouse = local(e); kbOn = false; return; }
      if (!joyS || e.pointerId !== joyS.id) return;
      const p = local(e);
      joyS.x = p.x; joyS.y = p.y;
      const dx = p.x - joyS.x0, dy = p.y - joyS.y0, d = Math.hypot(dx, dy), k = d > 40 ? 40 / d : 1;
      joy.firstChild.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    });
    const joyEnd = (e) => { if (joyS && e.pointerId === joyS.id) { joyS = null; joy.hidden = true; } };
    listen(cv, 'pointerup', joyEnd);
    listen(cv, 'pointercancel', joyEnd);
    listen(cv, 'mouseleave', () => { /* keep the last direction */ });
    function applyInput(dt) {
      if (!me || !me.alive) return;
      const c = A.centre(me);
      if (!c) return;
      if (kbOn) {
        const dx = kb.r - kb.l, dy = kb.d - kb.u;
        if (dx || dy) { const d = Math.hypot(dx, dy); me.tx = c.x + (dx / d) * 800; me.ty = c.y + (dy / d) * 800; } else { me.tx = c.x; me.ty = c.y; }
      } else if (joyS) {
        const dx = joyS.x - joyS.x0, dy = joyS.y - joyS.y0, d = Math.hypot(dx, dy);
        const sens = ctx.tune('sens') || 1;
        if (d < 6) { me.tx = c.x; me.ty = c.y; } else {
          const k = Math.min(1, (d * sens) / 44);
          const reach = R(c.m) * 0.5 + 24 + k * 700;
          me.tx = c.x + (dx / d) * reach; me.ty = c.y + (dy / d) * reach;
        }
      } else if (mouse) {
        const w = toWorld(mouse.x, mouse.y);
        me.tx = w.x; me.ty = w.y;
      } else if (touch) { me.tx = c.x; me.ty = c.y; }
      if (ejectHeld) A.eject(me);
      void dt;
    }
    const doSplit = () => { if (A.phase === 'play' && me && me.alive) { A.split(me); ctx.tutorialStep('split'); } };
    const doEject = () => { if (A.phase === 'play' && me && me.alive) { A.eject(me); ctx.tutorialStep('eject'); } };
    listen(splitBtn, 'pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); splitBtn.classList.add('on'); doSplit(); });
    listen(splitBtn, 'pointerup', () => splitBtn.classList.remove('on'));
    listen(splitBtn, 'pointerleave', () => splitBtn.classList.remove('on'));
    listen(splitBtn, 'click', (e) => { if (!e.detail) doSplit(); });
    listen(ejectBtn, 'pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); ejectBtn.classList.add('on'); ejectHeld = true; doEject(); });
    const ejOff = () => { ejectHeld = false; ejectBtn.classList.remove('on'); };
    listen(ejectBtn, 'pointerup', ejOff);
    listen(ejectBtn, 'pointerleave', ejOff);
    listen(ejectBtn, 'pointercancel', ejOff);
    listen(ejectBtn, 'click', (e) => { if (!e.detail) doEject(); });
    const DIRS = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd' };
    const busy = () => document.querySelector('.modal-bg') || (document.activeElement && document.activeElement.tagName === 'INPUT');
    listen(window, 'keydown', (e) => {
      if (busy() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (DIRS[e.key]) { e.preventDefault(); kb[DIRS[e.key]] = 1; kbOn = true; return; }
      if (e.key === ' ' || e.key === 'Enter') {
        if (document.activeElement && document.activeElement.tagName === 'BUTTON' && document.activeElement !== cv) return; // the button handles it
        e.preventDefault();
        if (!ov.hidden && ovAction) return ovAction();
        if (e.key === ' ' && !e.repeat) doSplit();
        return;
      }
      if (e.key === 'e' || e.key === 'E' || e.key === 'w' || e.key === 'W') { e.preventDefault(); ejectHeld = true; if (!e.repeat) doEject(); return; }
      if ((e.key === 'p' || e.key === 'P') && S.solo) { e.preventDefault(); pause(); }
    });
    listen(window, 'keyup', (e) => {
      if (DIRS[e.key]) kb[DIRS[e.key]] = 0;
      if (e.key === 'e' || e.key === 'E' || e.key === 'w' || e.key === 'W') ejectHeld = false;
    });
    listen(window, 'blur', () => { kb = { l: 0, r: 0, u: 0, d: 0 }; ejectHeld = false; if (S.solo) pause(); });
    listen(document, 'visibilitychange', () => { if (document.hidden && S.solo) pause(); });

    /* ---------- overlay cards ---------- */
    let ovAction = null, paused = false;
    function showOv(card, action) {
      ov.replaceChildren(card);
      ov.hidden = false;
      ovAction = action || null;
      const b = card.querySelector('.btn.primary');
      if (b && !touch) later(() => b.focus({ preventScroll: true }), 30);
    }
    function hideOv() { ov.hidden = true; ov.replaceChildren(); ovAction = null; }
    const card = (...kids) => h('div', { class: 'ba-card' }, kids);
    function pause() {
      if (!S.solo || paused || A.phase === 'over' || !ov.hidden) return;
      paused = true;
      showOv(card(h('h3', null, T('Paused', 'Pauze')), h('div', { class: 'ba-acts' },
        h('button', { type: 'button', class: 'btn primary', onclick: resume }, T('Continue', 'Verder')),
        stopBtn ? h('button', { type: 'button', class: 'btn', onclick: endNow }, ctx.icon('flag'), T('End the round', 'Ronde beëindigen')) : null)), resume);
    }
    function resume() { paused = false; hideOv(); }
    function endNow() { paused = false; hideOv(); if (A.phase === 'play') A.end(); }
    /** Endless: are you sure? Alone the arena waits while you choose; with friends it plays on. */
    function askStop() {
      if (A.phase !== 'play' || ov.querySelector('.ba-stop')) return;
      // a card that was up (eaten, paused) comes back when you play on
      const prev = ov.hidden ? null : ov.firstChild, prevAction = ovAction, wasPaused = paused;
      if (S.solo) paused = true;
      const back = () => { paused = wasPaused; if (prev) showOv(prev, prevAction); else hideOv(); };
      const c = card(
        h('h3', null, T('End the round?', 'Ronde beëindigen?')),
        h('p', null, S.solo ? T('The standings right now count: your place and your biggest mass.', 'De stand van nu telt: je plek en je grootste massa.')
          : T('The round ends for everyone, with the standings right now.', 'De ronde stopt voor iedereen, met de stand van nu.')),
        h('div', { class: 'ba-acts' },
          h('button', { type: 'button', class: 'btn primary', onclick: endNow }, ctx.icon('flag'), T('End it', 'Beëindigen')),
          h('button', { type: 'button', class: 'btn', onclick: back }, T('Play on', 'Verder spelen'))));
      c.classList.add('ba-stop');
      showOv(c, back);
    }
    function deathCard() {
      if (A.phase === 'over' || !me || me.alive) return;
      const by = me.by ? A.players.get(me.by) : null;
      follow = me.by;
      const lived = mmss(me.diedAt - me.born);
      if (A.royale) {
        const place = me.place || A.notOut() + 1;
        if (S.solo) { later(() => A.end(), 1400); }
        return showOv(card(
          h('h3', null, T(`Out! ${ord(place)} place`, `Af! ${ord(place)} plaats`)),
          h('p', null, by ? T(`Eaten by ${by.name} after ${lived}.`, `Opgegeten door ${by.name} na ${lived}.`) : T(`The zone caught you after ${lived}.`, `De zone pakte je na ${lived}.`)),
          S.solo ? null : h('p', null, T('Watch how it ends…', 'Kijk hoe het afloopt…'))));
      }
      const again = () => { hideOv(); A.respawn(me); follow = null; };
      showOv(card(
        h('h3', null, by ? T(`${by.name} ate you`, `${by.name} heeft je opgegeten`) : T('Eaten!', 'Opgegeten!')),
        h('p', null, T(`You lasted ${lived} and grew to ${fmt(me.peak)}.`, `Je hield het ${lived} vol en groeide tot ${fmt(me.peak)}.`)),
        h('div', { class: 'ba-acts' }, h('button', { type: 'button', class: 'btn primary', onclick: again }, ctx.icon('play'), T('Back in', 'Weer meedoen')))), again);
      later(() => { if (!me.alive && A.phase === 'play' && ovAction === again) again(); }, 8000); // don't sit out the round by accident
    }
    function startCard(onPlay) {
      const keys = touch ? T('Drag anywhere to steer. Buttons: split and eject.', 'Sleep waar je wilt om te sturen. Knoppen: splitsen en uitstoten.')
        : T('Mouse or arrow keys to steer · Space: split · E: eject', 'Muis of pijltjes om te sturen · spatie: splitsen · E: uitstoten');
      showOv(card(
        h('h3', null, modeName(S.mode)),
        h('p', null, modeText(S.mode)),
        S.goal ? h('p', null, h('b', null, S.goal)) : null,
        h('p', { class: 'ba-keys' }, keys),
        h('div', { class: 'ba-acts' },
          h('button', { type: 'button', class: 'btn primary lg', onclick: onPlay }, ctx.icon('play'), T('Play', 'Spelen')),
          S.friends ? h('button', { type: 'button', class: 'btn lg', onclick: S.friends }, ctx.icon('users'), T('With friends', 'Met vrienden')) : null)), onPlay);
    }

    /* ---------- HUD ---------- */
    const feedItems = [];
    function addFeed(f) {
      const mine = me && (f.ka === me.key || f.kb === me.key);
      const text = f.a ? T(`${f.a} ate ${f.b}`, `${f.a} at ${f.b} op`) : T(`The zone got ${f.b}`, `De zone pakte ${f.b}`);
      const li = h('li', { class: mine ? 'me' : '' }, text);
      feed.appendChild(li);
      feedItems.push({ li, t: A.now });
      while (feedItems.length > 4) feedItems.shift().li.remove();
    }
    let hudT = 0;
    const lbHead = h('h4', null, T('Biggest', 'Grootste'));
    function hud(dt) {
      hudT -= dt;
      if (hudT > 0) return;
      hudT = 0.2;
      while (feedItems.length && A.now - feedItems[0].t > 5) feedItems.shift().li.remove();
      const board = A.board();
      const myMass = me && me.alive ? A.massOf(me) : 0;
      bar.set('mass', me ? (me.alive ? fmt(myMass) : '–') : '–');
      bar.set('best', me ? fmt(me.peak) : '0');
      if (S.mode === 'royale') bar.set('rank', String(A.notOut()));
      else { const i = me ? board.findIndex((b) => b.p === me) : -1; bar.set('rank', i >= 0 ? '#' + (i + 1) + '/' + board.length : '–'); }
      bar.set('time', endless ? mmss(A.time) : mmss(A.len - A.time));
      const rows = [lbHead];
      const top = board.slice(0, touch && cw < 520 ? 5 : 8);
      const mark = (p) => (p.team === 0 ? '▲ ' : p.team === 1 ? '● ' : '');
      top.forEach((b, i) => rows.push(h('li', { class: b.p === me ? 'me' : '' }, h('span', { class: 'n' }, (i + 1) + '. ' + mark(b.p) + b.p.name), h('b', null, fmt(b.m)))));
      const mi = me ? board.findIndex((b) => b.p === me) : -1;
      if (mi >= top.length) {
        rows.push(h('li', { class: 'gap' }, '⋯'));
        rows.push(h('li', { class: 'me' }, h('span', { class: 'n' }, (mi + 1) + '. ' + mark(me) + me.name), h('b', null, fmt(myMass))));
      }
      lb.replaceChildren(...rows);
      if (teamsEl) {
        const tm = A.teamMass(), names = TEAM_NAME();
        teamsEl.replaceChildren(...[0, 1].map((t) => h('span', { style: { background: TEAM_COL[t] } }, names[t] + ' ' + fmt(tm[t]))));
      }
      const pws = [];
      if (me) for (const ty of PW) {
        const left = me.pw[ty] - A.time;
        if (left > 0) pws.push(h('span', null, h('i', { style: { background: PW_COL[ty] }, html: SVG[ty] }), Math.ceil(left) + ' s'));
      }
      pwEl.replaceChildren(...pws);
      splitBtn.disabled = !me || !me.alive || !me.cells.some((c) => c.m >= MIN_SPLIT);
      ejectBtn.disabled = !me || !me.alive || !me.cells.some((c) => c.m >= MIN_EJECT);
      // scared eyes: something that can eat you is close
      if (me && me.alive) {
        const big = A.biggest(me);
        me.scared = false;
        if (big) {
          for (const b of board) {
            if (b.p === me || A.mates(b.p, me)) continue;
            for (const c of b.p.cells) if (c.m >= big.m * EAT && Math.hypot(c.x - big.x, c.y - big.y) - R(c.m) - R(big.m) < 260) { me.scared = true; break; }
            if (me.scared) break;
          }
        }
      }
      if (A.phase === 'play' && S.mode !== 'royale') {
        const left = A.len - A.time;
        if (left <= 10 && !warned) { warned = true; say(T('10 seconds left', 'Nog 10 seconden')); }
        const n = Math.ceil(left);
        if (left <= 5 && n !== lastCount && n > 0) { lastCount = n; ctx.tone(700, 0.05, 'sine', 0.04); }
      }
    }

    /* ---------- drawing ---------- */
    function blob(c, r, wob, stretch, va, n) {
      g.beginPath();
      for (let k = 0; k <= n; k++) {
        const a = (k / n) * TAU;
        const w = 1 + wob * Math.sin(A.now * 3 + a * 6 + c.id * 1.9) + wob * 0.6 * Math.sin(A.now * 2.1 - a * 4 + c.id) + stretch * Math.cos(2 * (a - va));
        const x = c.x + Math.cos(a) * r * w, y = c.y + Math.sin(a) * r * w;
        if (k) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.closePath();
    }
    function star(x, y, r, rot, pts) {
      g.beginPath();
      for (let k = 0; k < pts * 2; k++) {
        const a = rot + (k / (pts * 2)) * TAU, rr = k % 2 ? r * 0.5 : r;
        if (k) g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      g.closePath();
    }
    function drawCell(c, p, rel, crown) {
      const s = cam.s, r = R(c.dm), sr = r * s;
      const col = p.team >= 0 ? TEAM_COL[p.team] : p.color;
      const sp = Math.hypot(c.vx || 0, c.vy || 0), va = Math.atan2(c.vy || 0, c.vx || 0);
      const wob = motion ? 0.012 + Math.min(0.02, sp / 25000) : 0, stretch = motion ? Math.min(0.07, sp / 7000) : 0;
      const n = clamp(Math.round(sr / 2.5), 14, 80);
      const flags = p.local ? (p.pw.shield > A.time || p.safe > A.now ? 1 : 0) | (p.pw.turbo > A.time ? 2 : 0) | (p.pw.magnet > A.time ? 4 : 0) : p.flags;
      if (flags & 2 && motion) { // turbo: speed lines
        g.strokeStyle = 'rgba(242,198,65,.55)'; g.lineWidth = 3 / s;
        g.beginPath();
        for (const o of [-0.5, 0, 0.5]) {
          const bx = c.x - Math.cos(va) * r * 1.05 + Math.cos(va + Math.PI / 2) * r * o, by = c.y - Math.sin(va) * r * 1.05 + Math.sin(va + Math.PI / 2) * r * o;
          g.moveTo(bx, by); g.lineTo(bx - Math.cos(va) * r * 0.5, by - Math.sin(va) * r * 0.5);
        }
        g.stroke();
      }
      blob(c, r, wob, stretch, va, n);
      g.fillStyle = col; g.fill();
      g.lineWidth = clamp(sr * 0.06, 2, 5) / s; g.strokeStyle = INK; g.stroke();
      if (sr > 8) {
        g.fillStyle = 'rgba(255,255,255,.22)';
        g.beginPath(); g.ellipse(c.x - r * 0.38, c.y - r * 0.42, r * 0.3, r * 0.15, -0.6, 0, TAU); g.fill();
      }
      if (c.hurt && A.now - c.hurt < 0.3) { g.fillStyle = 'rgba(214,69,61,.35)'; blob(c, r, 0, 0, 0, n); g.fill(); }
      // shield bubble and magnet ring
      if (flags & 1) {
        g.beginPath(); g.arc(c.x, c.y, r + 9 / s, 0, TAU);
        g.fillStyle = 'rgba(91,192,235,.13)'; g.fill();
        g.strokeStyle = `rgba(91,192,235,${motion ? 0.6 + 0.3 * Math.sin(A.now * 6) : 0.8})`; g.lineWidth = 3 / s; g.stroke();
      }
      if (flags & 4) {
        g.save(); g.setLineDash([10 / s, 8 / s]); g.lineDashOffset = motion ? (-A.now * 40) / s : 0;
        g.beginPath(); g.arc(c.x, c.y, r + 18 / s, 0, TAU); g.strokeStyle = 'rgba(224,103,154,.8)'; g.lineWidth = 2.5 / s; g.stroke(); g.restore();
      }
      // who can eat whom (shapes, not only colour): a spiky ring for danger, a dotted ring for food
      if (rel === 'danger') {
        const m = Math.max(16, Math.round(sr / 6)), r1 = r + 5 / s, r2 = r + 12 / s;
        g.beginPath();
        for (let k = 0; k <= m * 2; k++) { const a = (k / (m * 2)) * TAU + (motion ? A.now * 0.4 : 0), rr = k % 2 ? r1 : r2; if (k) g.lineTo(c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr); else g.moveTo(c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr); }
        g.strokeStyle = 'rgba(242,113,95,.9)'; g.lineWidth = 2.5 / s; g.stroke();
      } else if (rel === 'food') {
        g.save(); g.setLineDash([0.1, 9 / s]); g.lineCap = 'round';
        g.beginPath(); g.arc(c.x, c.y, r + 6 / s, 0, TAU); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3.5 / s; g.stroke(); g.restore();
      }
      if (sr < 9) return;
      // the face
      const er = r * 0.15, ey = c.y - r * 0.14, ex = r * 0.28;
      const mine = p === me;
      const tdx = mine ? p.tx - c.x : c.vx || 0, tdy = mine ? p.ty - c.y : c.vy || 0, tl = Math.hypot(tdx, tdy);
      const lx = tl > 1 ? (tdx / tl) * er * 0.45 : 0, ly = tl > 1 ? (tdy / tl) * er * 0.45 : 0;
      const blink = motion && (A.now + c.id * 1.37 + (p.key.length * 0.7)) % 4.3 < 0.12;
      const mood = mine && p.scared ? 'scared' : rel === 'danger' ? 'angry' : null;
      g.lineCap = 'round';
      for (const sx of [-1, 1]) {
        const x = c.x + sx * ex;
        if (blink) { g.beginPath(); g.moveTo(x - er, ey); g.lineTo(x + er, ey); g.strokeStyle = INK; g.lineWidth = er * 0.32; g.stroke(); }
        else {
          g.beginPath(); g.ellipse(x, ey, er, er * 1.18, 0, 0, TAU); g.fillStyle = '#fff'; g.fill();
          g.lineWidth = er * 0.24; g.strokeStyle = INK; g.stroke();
          g.beginPath(); g.arc(x + lx, ey + ly + (mood === 'scared' ? -er * 0.2 : 0), er * (mood === 'scared' ? 0.36 : 0.5), 0, TAU); g.fillStyle = INK; g.fill();
        }
        if (mood) {
          g.beginPath();
          const by = ey - er * 1.45;
          if (mood === 'angry') { g.moveTo(x - sx * er * 1.1, by - er * 0.35); g.lineTo(x + sx * er * 0.9, by + er * 0.3); }
          else { g.moveTo(x - sx * er * 1.0, by + er * 0.3); g.lineTo(x + sx * er * 0.9, by - er * 0.3); }
          g.strokeStyle = INK; g.lineWidth = er * 0.3; g.stroke();
        }
      }
      const my = c.y + r * 0.13;
      if (A.now - c.chomp < 0.28) { g.beginPath(); g.ellipse(c.x, my + r * 0.02, r * 0.11, r * 0.09, 0, 0, TAU); g.fillStyle = INK; g.fill(); }
      else {
        g.beginPath();
        if (mood === 'scared') g.arc(c.x, my + r * 0.1, r * 0.08, Math.PI * 1.15, Math.PI * 1.85);
        else g.arc(c.x, my - r * 0.04, r * 0.09, Math.PI * 0.15, Math.PI * 0.85);
        g.strokeStyle = INK; g.lineWidth = er * 0.28; g.stroke();
      }
      // name, mass, hat (players' avatar) and crown (the leader)
      if (sr > 15 && p.name) {
        const fs = Math.max(r * 0.27, 11 / s);
        g.font = `700 ${fs}px ${font}`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = fs * 0.2; g.strokeStyle = INK; g.lineJoin = 'round';
        const nm = p.team >= 0 ? (p.team === 0 ? '▲ ' : '● ') + p.name : p.name;
        g.strokeText(nm, c.x, c.y + r * 0.43); g.fillStyle = '#fff'; g.fillText(nm, c.x, c.y + r * 0.43);
        if (mine && sr > 26) {
          const ms = fs * 0.72;
          g.font = `600 ${ms}px ${font}`; g.lineWidth = ms * 0.2;
          g.strokeText(fmt(c.m), c.x, c.y + r * 0.43 + fs * 0.95); g.fillText(fmt(c.m), c.x, c.y + r * 0.43 + fs * 0.95);
        }
      }
      if (crown) {
        const cx0 = c.x, cy0 = c.y - r - Math.max(10 / s, r * 0.12), w = Math.max(16 / s, r * 0.32), hh = w * 0.6;
        g.beginPath();
        g.moveTo(cx0 - w / 2, cy0 + hh / 2); g.lineTo(cx0 - w / 2, cy0 - hh / 2); g.lineTo(cx0 - w / 4, cy0); g.lineTo(cx0, cy0 - hh / 1.6);
        g.lineTo(cx0 + w / 4, cy0); g.lineTo(cx0 + w / 2, cy0 - hh / 2); g.lineTo(cx0 + w / 2, cy0 + hh / 2); g.closePath();
        g.fillStyle = '#F2C641'; g.fill(); g.lineWidth = 2 / s; g.strokeStyle = INK; g.stroke();
      } else if (!p.bot && p.avatar && sr > 22) {
        const fs = r * 0.42;
        g.font = `${fs}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(p.avatar, c.x + r * 0.5, c.y - r * 0.78);
      }
    }
    function drawThorn(t) {
      const r = R(t.m), s = cam.s, rot = (motion ? A.now * 0.15 : 0) + t.id;
      g.beginPath();
      const n = 22;
      for (let k = 0; k < n * 2; k++) {
        const a = rot + (k / (n * 2)) * TAU, rr = k % 2 ? r * 0.88 : r * 1.1;
        if (k) g.lineTo(t.x + Math.cos(a) * rr, t.y + Math.sin(a) * rr); else g.moveTo(t.x + Math.cos(a) * rr, t.y + Math.sin(a) * rr);
      }
      g.closePath();
      g.fillStyle = '#7B5CC8'; g.fill(); g.lineWidth = 2.5 / s; g.strokeStyle = INK; g.stroke();
      g.beginPath(); g.arc(t.x, t.y, r * 0.6, 0, TAU); g.fillStyle = '#9A80E0'; g.fill();
      g.fillStyle = 'rgba(35,31,42,.35)';
      for (let k = 0; k < 5; k++) { const a = rot * 2 + (k / 5) * TAU; g.beginPath(); g.arc(t.x + Math.cos(a) * r * 0.32, t.y + Math.sin(a) * r * 0.32, r * 0.07, 0, TAU); g.fill(); }
    }
    function drawPup(u) {
      const s = cam.s, bob = motion ? Math.sin(A.now * 3 + u.id) * 5 : 0, x = u.x, y = u.y + bob, r = 24;
      if (u.pend) return;
      g.beginPath(); g.arc(x, y, r + (motion ? 6 + 4 * Math.sin(A.now * 4 + u.id) : 8), 0, TAU);
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fill();
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = PW_COL[u.type]; g.fill();
      g.lineWidth = 3 / s; g.strokeStyle = INK; g.stroke();
      const path = pwPath(u.type);
      if (path) { g.save(); g.translate(x, y); g.scale(1.25, 1.25); g.fillStyle = INK; g.fill(path); g.restore(); }
    }
    let font = 'system-ui, sans-serif';
    try { font = ctx.css('--font') || font; } catch (_) { /* default */ }
    function draw() {
      if (!cw || !ch) return;
      const s = cam.s, P = A.pellets;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = '#0F1729'; g.fillRect(0, 0, cw, ch);
      g.setTransform(dpr * s, 0, 0, dpr * s, dpr * (cw / 2 - cam.x * s), dpr * (ch / 2 - cam.y * s));
      const x0 = cam.x - cw / 2 / s, x1 = cam.x + cw / 2 / s, y0 = cam.y - ch / 2 / s, y1 = cam.y + ch / 2 / s;
      const vis = (x, y, r) => x + r > x0 && x - r < x1 && y + r > y0 && y - r < y1;
      g.fillStyle = '#18243F'; g.fillRect(0, 0, A.size, A.size);
      let step = 100;
      while (step * s < 26) step *= 2;
      g.beginPath();
      const gx0 = Math.max(0, Math.floor(x0 / step) * step), gy0 = Math.max(0, Math.floor(y0 / step) * step);
      for (let x = gx0; x <= Math.min(A.size, x1); x += step) { g.moveTo(x, Math.max(0, y0)); g.lineTo(x, Math.min(A.size, y1)); }
      for (let y = gy0; y <= Math.min(A.size, y1); y += step) { g.moveTo(Math.max(0, x0), y); g.lineTo(Math.min(A.size, x1), y); }
      g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 1.2 / s; g.stroke();
      g.save(); g.setLineDash([26 / s, 16 / s]); g.lineWidth = 6 / s; g.strokeStyle = 'rgba(242,198,65,.6)'; g.strokeRect(0, 0, A.size, A.size); g.restore();
      if (A.royale) {
        g.beginPath(); g.rect(-A.size, -A.size, A.size * 3, A.size * 3); g.arc(A.size / 2, A.size / 2, A.zr, 0, TAU, true);
        g.fillStyle = 'rgba(214,69,61,.2)'; g.fill('evenodd');
        g.save(); g.setLineDash([30 / s, 18 / s]); g.beginPath(); g.arc(A.size / 2, A.size / 2, A.zr, 0, TAU);
        g.strokeStyle = '#F2715F'; g.lineWidth = 5 / s; g.stroke(); g.restore();
      }
      // dots
      const cx0 = clamp(Math.floor(x0 / GRID), 0, P.cols - 1), cx1 = clamp(Math.floor(x1 / GRID), 0, P.cols - 1);
      const cy0 = clamp(Math.floor(y0 / GRID), 0, P.cols - 1), cy1 = clamp(Math.floor(y1 / GRID), 0, P.cols - 1);
      const bigs = [];
      for (let gy = cy0; gy <= cy1; gy++) for (let gx = cx0; gx <= cx1; gx++) {
        for (const i of P.buckets[gx + gy * P.cols]) {
          const x = P.px[i], y = P.py[i];
          if (!vis(x, y, 16)) continue;
          if (i % BIG_EVERY === 0) { bigs.push(i); continue; }
          const age = A.now - P.pb[i], k = age < 0.4 ? Math.max(0.05, age / 0.4) : 1;
          g.fillStyle = PEL_COLORS[i % PEL_COLORS.length];
          g.beginPath(); g.arc(x, y, 7 * k, 0, TAU); g.fill();
        }
      }
      g.lineWidth = 2 / s; g.strokeStyle = INK;
      for (const i of bigs) {
        const age = A.now - P.pb[i], k = age < 0.4 ? Math.max(0.05, age / 0.4) : 1;
        star(P.px[i], P.py[i], 14 * k, (motion ? A.now * 0.8 : 0) + i, 5);
        g.fillStyle = '#F2C641'; g.fill(); g.stroke();
      }
      // ejected mass
      for (const e of A.ejects.values()) {
        if (!vis(e.x, e.y, EJ_R)) continue;
        g.beginPath(); g.arc(e.x, e.y, EJ_R, 0, TAU); g.fillStyle = e.col; g.fill();
        g.lineWidth = 2 / s; g.strokeStyle = INK; g.stroke();
      }
      for (const u of A.pups) if (vis(u.x, u.y, 40)) drawPup(u);
      // cells, smallest first; thorns over small cells (they can hide under them) and under big ones
      const list = [];
      for (const p of A.players.values()) for (const c of p.cells) if (!c.hide && vis(c.x, c.y, R(c.dm) + 30)) list.push([c, p]);
      list.sort((a, b) => a[0].dm - b[0].dm);
      const myBig = me && me.alive ? A.biggest(me) : null;
      const rings = ctx.setting('rings', true);
      const leader = A.board()[0];
      const crownCell = leader && leader.m > 60 ? A.biggest(leader.p) : null;
      let thornsDone = false;
      const thorns = () => { thornsDone = true; for (const t of A.thorns) if (!t.gone && vis(t.x, t.y, R(t.m) * 1.2)) drawThorn(t); };
      for (const [c, p] of list) {
        if (!thornsDone && c.dm >= THORN) thorns();
        let rel = null;
        if (rings && myBig && p !== me && !A.mates(p, me)) {
          if (c.m >= myBig.m * EAT && !A.shielded(me)) rel = 'danger';
          else if (myBig.m >= c.m * EAT && !A.shielded(p)) rel = 'food';
        }
        drawCell(c, p, rel, c === crownCell);
      }
      if (!thornsDone) thorns();
      // effects
      for (const f of A.fx) {
        const a = 1 - f.t / f.life;
        g.globalAlpha = Math.max(0, a);
        g.fillStyle = f.col;
        g.beginPath(); g.arc(f.x, f.y, f.r * (f.k ? 1 : 0.5 + a * 0.5), 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
      // screen space: minimap, countdown, warnings
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      minimap();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (A.phase === 'count') {
        const n = Math.ceil(A.count);
        if (n !== lastCount && n > 0) { lastCount = n; ctx.tone(660, 0.06, 'sine', 0.05); }
        g.font = `800 ${Math.min(96, ch * 0.2)}px ${font}`;
        g.lineWidth = 8; g.strokeStyle = INK; g.strokeText(String(Math.max(1, n)), cw / 2, ch * 0.42);
        g.fillStyle = '#fff'; g.fillText(String(Math.max(1, n)), cw / 2, ch * 0.42);
      } else if (A.phase === 'play') {
        const left = A.len - A.time;
        if (S.mode !== 'royale' && left <= 10 && left > 0) {
          g.font = `800 ${Math.min(72, ch * 0.14)}px ${font}`;
          g.globalAlpha = 0.85; g.lineWidth = 7; g.strokeStyle = INK; g.strokeText(String(Math.ceil(left)), cw / 2, 64);
          g.fillStyle = '#F2C641'; g.fillText(String(Math.ceil(left)), cw / 2, 64); g.globalAlpha = 1;
        }
        if (S.mode === 'royale' && A.time > 18 && A.time < 23) {
          g.font = `800 ${Math.min(28, cw * 0.06)}px ${font}`;
          g.lineWidth = 5; g.strokeStyle = INK; g.strokeText(T('The zone is closing in!', 'De zone komt dichterbij!'), cw / 2, ch * 0.22);
          g.fillStyle = '#F2715F'; g.fillText(T('The zone is closing in!', 'De zone komt dichterbij!'), cw / 2, ch * 0.22);
        }
      }
    }
    function minimap() {
      const m = clamp(Math.min(cw, ch) * 0.2, 64, 120), pad = 10, x = pad, y = ch - m - pad, k = m / A.size;
      g.fillStyle = 'rgba(10,14,28,.6)'; g.fillRect(x, y, m, m);
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5; g.strokeRect(x, y, m, m);
      if (A.royale) { g.beginPath(); g.arc(x + m / 2, y + m / 2, A.zr * k, 0, TAU); g.strokeStyle = '#F2715F'; g.stroke(); }
      g.fillStyle = 'rgba(154,128,224,.7)';
      for (const t of A.thorns) { g.beginPath(); g.arc(x + t.x * k, y + t.y * k, 1.6, 0, TAU); g.fill(); }
      const board = A.board();
      const lead = board[0];
      if (lead && lead.p !== me) { const c = A.centre(lead.p); if (c) { g.fillStyle = '#F2C641'; star(x + c.x * k, y + c.y * k, 4.5, -Math.PI / 2, 5); g.fill(); } }
      if (A.teams && me) {
        for (const b of board) {
          if (b.p === me || !A.mates(b.p, me)) continue;
          const c = A.centre(b.p);
          if (c) { g.fillStyle = TEAM_COL[me.team]; g.beginPath(); g.arc(x + c.x * k, y + c.y * k, 2.4, 0, TAU); g.fill(); }
        }
      }
      // what you see
      const vw = cw / cam.s, vh = ch / cam.s;
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1;
      g.strokeRect(x + (cam.x - vw / 2) * k, y + (cam.y - vh / 2) * k, vw * k, vh * k);
      if (me && me.alive) for (const c of me.cells) { g.beginPath(); g.arc(x + c.x * k, y + c.y * k, Math.max(2.5, R(c.m) * k), 0, TAU); g.fillStyle = '#fff'; g.fill(); }
    }

    /* ---------- the end ---------- */
    function over() {
      if (ended) return;
      ended = true;
      ejectHeld = false;
      const r = A.result || { st: [], tw: -1 };
      const st = r.st || [];
      const myKey = me ? me.key : null;
      const rank = st.findIndex((x) => x[0] === myKey) + 1;
      const info = {
        rank, n: st.length, st, tw: r.tw, tm: r.tm, peak: me ? Math.round(me.peak) : 0, kills: me ? me.kills : 0, deaths: me ? me.deaths : 0,
        teamWin: !!(me && S.mode === 'teams' && r.tw === me.team), team: me ? me.team : -1, mode: S.mode,
        time: A.time, len: A.len, endless,
      };
      hideOv();
      if (watch || !me) {
        showOv(card(h('h3', null, T('Round over', 'Ronde voorbij')), standingsList(st, 5), h('p', null, T('Waiting for the next round…', 'Wachten op de volgende ronde…'))));
        return;
      }
      later(() => S.onEnd(info), 700);
    }
    function standingsList(st, n) {
      return h('ol', null, st.slice(0, n).map((x) => h('li', { class: me && x[0] === me.key ? 'me' : '' }, x[1] + ' · ' + fmt(x[2]))));
    }

    /* ---------- the loop ---------- */
    const release = App.wake && App.wake.hold ? App.wake.hold() : null;
    let stopLoop = null;
    let started = !S.solo;
    function frame(dt) {
      if (started && !paused && !(S.solo && A.phase !== 'over' && document.querySelector('.modal-bg'))) {
        applyInput(dt);
        A.step(dt);
      }
      camStep(dt);
      hud(dt);
      draw();
    }
    stopLoop = ctx.loop(frame);
    const go = () => { hideOv(); started = true; ctx.tutorialStep('play'); wrap.scrollIntoView({ block: 'nearest', behavior: motion ? 'smooth' : 'auto' }); };
    if (S.solo) { if (S.autostart) go(); else startCard(go); }
    else wrap.scrollIntoView({ block: 'nearest' });

    function stop() {
      if (stopLoop) stopLoop();
      stopLoop = null;
      while (life.length) { try { life.pop()(); } catch (e) { console.error(e); } }
      timers.forEach(clearTimeout);
      if (release) release();
      if (document.fullscreenElement === wrap) document.exitFullscreen().catch(() => {});
      el.remove();
    }
    return { stop, get A() { return A; }, get over() { return A.phase === 'over'; }, start: () => ovAction && ovAction() };
  }

  /* ---------- the game ---------- */
  const TUNE = [
    { key: 'bots', name: T('Computer blobs', 'Computerblobs'), min: 0, max: 30, step: 1, def: 14, restart: true },
    { key: 'arena', name: T('Arena size', 'Grootte van de arena'), min: 2500, max: 9000, step: 250, def: 5000, restart: true },
    { key: 'food', name: T('Dots', 'Stipjes'), desc: T('How many dots there are to eat.', 'Hoeveel stipjes er te eten zijn.'), min: 0.2, max: 3, step: 0.1, def: 1, restart: true, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'start', name: T('Starting mass', 'Startmassa'), min: 10, max: 600, step: 10, def: START, restart: true },
    { key: 'speed', name: T('Speed', 'Snelheid'), min: 0.5, max: 2, step: 0.05, def: 1, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'decay', name: T('Shrinking', 'Krimpen'), desc: T('How fast big blobs lose mass.', 'Hoe snel grote blobs massa verliezen.'), min: 0, max: 4, step: 0.1, def: 1, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'merge', name: T('Merge time', 'Samenvoegtijd'), desc: T('How long split halves stay apart.', 'Hoe lang gesplitste helften los blijven.'), min: 0.2, max: 3, step: 0.1, def: 1, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'zoom', name: T('View', 'Zicht'), desc: T('How much of the arena you see.', 'Hoeveel van de arena je ziet.'), min: 0.6, max: 1.8, step: 0.05, def: 1, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'smooth', name: T('Camera smoothing', 'Camerademping'), desc: T('How softly the view follows your blob.', 'Hoe zacht het beeld je blob volgt.'), min: 0.3, max: 2.5, step: 0.1, def: 1, feel: true, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'sens', name: T('Stick sensitivity', 'Gevoeligheid stick'), desc: T('How far you drag on a touch screen for full speed.', 'Hoe ver je op een aanraakscherm sleept voor volle snelheid.'), min: 0.5, max: 2, step: 0.05, def: 1, feel: true, fmt: (v) => Math.round(v * 100) + '%' },
  ];

  App.register({
    id: 'blob-arena',
    by: 'IAMichan', added: '2026-12-10',
    name: T('Blob Arena', 'Blobarena'),
    cat: 'arcade',
    desc: T('Eat, grow and outsmart: a big blob arena, alone against computer blobs or with friends on their own phones.', 'Eten, groeien en te slim af zijn: een grote blobarena, alleen tegen computerblobs of met vrienden op hun eigen telefoon.'),
    tags: 'blob arena io eat grow cells split multiplayer royale teams online nearby blobs eten groeien cellen agar io agario',
    badge: T('New', 'Nieuw'),
    icon: '<circle cx="10" cy="13.5" r="6.5"/><circle cx="18.5" cy="6" r="2.5"/><path d="M8 12.4h.01M12 12.4h.01"/><path d="M4 4.5h.01M20.5 15h.01M16 20.5h.01"/>',
    art: ART,
    css,
    tune: TUNE,
    score: { unit: 'points', better: 'max' },
    daily: true,
    computer: true,
    multiplayer: { min: 2, max: 6 },
    bestLabel: (s) => { const v = s.get('best:score', null); return v ? T('Biggest ' + fmt(v), 'Grootste ' + fmt(v)) : null; },
    controls: [
      { keys: ['Mouse', 'Arrows'], pad: 'stick', touch: T('Drag anywhere', 'Overal slepen'), do: T('Steer', 'Sturen') },
      { keys: 'Space', pad: 'A', touch: T('Tap the yellow button', 'Tik op de gele knop'), do: T('Split (and start)', 'Splitsen (en starten)') },
      { keys: 'E', pad: 'X', touch: T('Hold the small button', 'Houd de kleine knop vast'), do: T('Eject mass (hold to keep going)', 'Massa uitstoten (vasthouden om door te gaan)') },
      { keys: 'P', touch: T('Tap How to play or Settings', 'Tik op Uitleg of Instellingen'), do: T('Pause (alone)', 'Pauze (alleen)') },
    ],
    help: T(`<p>You are a blob in a big arena. <b>Eat the dots</b> to grow, and <b>eat every blob that is clearly smaller than you</b> by rolling over it. Bigger blobs eat you, and the bigger you get, the slower you move.</p>
      <ul>
        <li><b>Steer</b>: point with the mouse, drag anywhere on a touch screen (a stick appears under your finger), or use the arrow keys.</li>
        <li><b>Split</b> (Space or the yellow button): half of every big enough cell shoots forward. Great for catching prey, risky when bigger blobs are around. Your pieces join up again after a while.</li>
        <li><b>Eject</b> (E or the small button): throw out a bit of mass, to feed a teammate or to feed a thorn bush until it shoots a new one.</li>
        <li><b>Thorns</b>: small blobs can hide under them; a big blob that touches one bursts into pieces.</li>
        <li><b>Rings</b>: a blob with a spiky ring can eat you, a blob with a dotted ring is food (switch off with "Size rings").</li>
        <li><b>Power-ups</b>: shield (nobody can eat you for 6 s), magnet (pull in dots for 9 s), turbo (extra speed for 6 s). Big gold stars are worth extra.</li>
      </ul>
      <p><b>Modes</b>: Classic (the biggest blob at the end wins; a top 3 place counts as a win), Royale (a shrinking zone, eaten is out, the last blob wins) and Teams (two teams, the heaviest team wins). Your score is the biggest mass you reached.</p>
      <p><b>Length</b>: 3, 5 or 8 minutes, or Endless in Classic and Teams: no clock, you end the round yourself with End the round (with friends: the host), and the standings at that moment count.</p>
      <p><b>With friends</b>: 2 to 6 players, each on their own device, Nearby without internet or Online with a room code. Computer blobs fill up the arena.</p>`,
    `<p>Je bent een blob in een grote arena. <b>Eet de stipjes</b> om te groeien, en <b>eet elke blob die duidelijk kleiner is dan jij</b> door eroverheen te rollen. Grotere blobs eten jou op, en hoe groter je wordt, hoe trager je gaat.</p>
      <ul>
        <li><b>Sturen</b>: wijs met de muis, sleep ergens op een aanraakscherm (er verschijnt een stick onder je vinger), of gebruik de pijltjestoetsen.</li>
        <li><b>Splitsen</b> (spatie of de gele knop): de helft van elke cel die groot genoeg is schiet naar voren. Handig om prooi te vangen, riskant als er grotere blobs in de buurt zijn. Je stukken voegen na een tijdje weer samen.</li>
        <li><b>Uitstoten</b> (E of de kleine knop): gooi een beetje massa weg, om een teamgenoot te voeren of een doornstruik te voeren tot hij een nieuwe afschiet.</li>
        <li><b>Doorns</b>: kleine blobs kunnen eronder schuilen; een grote blob die er een raakt, spat uiteen in stukken.</li>
        <li><b>Cirkels</b>: een blob met een stekelige cirkel kan jou opeten, een blob met een stippelcirkel is eten (uit te zetten met "Groottecirkels").</li>
        <li><b>Power-ups</b>: schild (6 s kan niemand je opeten), magneet (9 s stipjes aantrekken), turbo (6 s extra snel). Grote gouden sterren zijn extra veel waard.</li>
      </ul>
      <p><b>Standen</b>: Klassiek (de grootste blob aan het eind wint; een plek in de top 3 telt als winst), Royale (een krimpende zone, opgegeten is af, de laatste blob wint) en Teams (twee teams, het zwaarste team wint). Je score is de grootste massa die je haalde.</p>
      <p><b>Duur</b>: 3, 5 of 8 minuten, of Oneindig bij Klassiek en Teams: geen klok, je stopt de ronde zelf met Ronde beëindigen (met vrienden: de host), en de stand op dat moment telt.</p>
      <p><b>Met vrienden</b>: 2 tot 6 spelers, ieder op een eigen toestel, Dichtbij zonder internet of Online met een kamercode. Computerblobs vullen de arena aan.</p>`),
    achievements: [
      { id: 'first-bite', name: T('First Bite', 'Eerste hap'), desc: T('Eat another blob.', 'Eet een andere blob op.'), icon: 'flame', test: (e) => !!(e.data && e.data.kills >= 1) },
      { id: 'heavy', name: T('Heavyweight', 'Zwaargewicht'), desc: T('Reach a mass of 1,000.', 'Haal een massa van 1.000.'), icon: 'medal', test: (e) => !!(e.data && e.data.peak >= 1000) },
      { id: 'giant', name: T('Colossus', 'Kolos'), desc: T('Reach a mass of 4,000.', 'Haal een massa van 4.000.'), icon: 'trophy', test: (e) => !!(e.data && e.data.peak >= 4000) },
      { id: 'crown', name: T('Top Blob', 'Topblob'), desc: T('Finish first in Classic.', 'Eindig als eerste in Klassiek.'), icon: 'crown', test: (e) => !!(e.data && e.data.mode === 'classic' && e.data.rank === 1) },
      { id: 'royale', name: T('Last One Standing', 'Als laatste over'), desc: T('Win a Royale round.', 'Win een ronde Royale.'), icon: 'swords', test: (e) => !!(e.data && e.data.mode === 'royale' && e.data.rank === 1) },
      { id: 'team', name: T('Team Spirit', 'Teamgeest'), desc: T('Win a Teams round.', 'Win een ronde Teams.'), icon: 'users', test: (e) => !!(e.data && e.data.teamWin) },
      { id: 'shark', name: T('Shark', 'Haai'), desc: T('Eat 10 blobs in one round.', 'Eet 10 blobs op in één ronde.'), icon: 'bolt', test: (e) => !!(e.data && e.data.kills >= 10) },
      { id: 'untouched', name: T('Slippery', 'Glibberig'), desc: T('Finish a Classic round of 5 minutes or more without being eaten.', 'Speel een ronde Klassiek van 5 minuten of langer zonder opgegeten te worden.'), icon: 'star', test: (e) => !!(e.data && e.data.mode === 'classic' && e.data.len >= 300 && e.data.deaths === 0) },
      { id: 'friends', name: T('Blob Party', 'Blobfeest'), desc: T('Play a round with friends on their own devices.', 'Speel een ronde met vrienden op hun eigen toestel.'), icon: 'party', test: (e) => !!(e.data && e.data.mp) },
    ],
    levels: {
      count: LV.length,
      worlds: [[T('Puddle', 'Plas'), 1], [T('Pond', 'Vijver'), 6], [T('Ocean', 'Oceaan'), 11]],
      get(n) {
        const L = LV[clamp(n, 1, LV.length) - 1];
        const [mode, ai, len, goal, need, sk, s2, s3] = L;
        return {
          options: { mode, ai, match: len },
          goal: modeName(mode) + ': ' + lvGoal(goal, need),
          pass: (res) => lvMet(goal, need, res.data),
          stars: (res) => (lvMet(goal, need, res.data) ? 1 + (lvMet(sk, s2, res.data) ? 1 : 0) + (lvMet(sk, s3, res.data) ? 1 : 0) : 0),
        };
      },
    },
    tutorial: {
      options: { mode: 'classic', ai: 'easy', match: '3' },
      seed: 4242,
      steps: [
        { target: '.ba-wrap', text: T('This is the arena. Tap Play: your blob has a name and a mass, and you start small.', 'Dit is de arena. Tik op Spelen: je blob heeft een naam en een massa, en je begint klein.') },
        { target: '.ba-wrap', text: T('Steer with the mouse, or drag anywhere with a finger. Eat the coloured dots to grow.', 'Stuur met de muis, of sleep ergens met een vinger. Eet de gekleurde stipjes om te groeien.') },
        { target: '.ba-lb', text: T('The biggest blobs are listed here. A spiky ring means it can eat you; a dotted ring means you can eat it.', 'Hier staan de grootste blobs. Een stekelige cirkel betekent dat hij jou kan opeten; een stippelcirkel dat jij hem kunt opeten.') },
        { target: '.ba-split', text: T('Split shoots half of you forward to catch a smaller blob. Your halves join again after a while.', 'Splitsen schiet de helft van je naar voren om een kleinere blob te vangen. Je helften voegen na een tijdje weer samen.') },
        { target: '.ba-eject', text: T('Eject throws out a little mass: to feed a teammate, or a thorn bush until it shoots.', 'Uitstoten gooit een beetje massa weg: om een teamgenoot te voeren, of een doornstruik tot hij schiet.') },
      ],
    },

    mount(root, ctx) {
      const { h } = ctx;
      let run = null, mp = null;
      ctx.cleanup(() => { if (run) run.stop(); run = null; });
      // a join from #/join, #/online or #/nearby, or "Host Nearby/Online" from the shell: straight to the room
      const pend = App.room && App.room.takePending ? App.room.takePending('blob-arena') : null;
      if (pend) App.room.setPending(pend);
      if (pend || (ctx.session && (ctx.session.room || ctx.session.hostVia))) return friends(false);
      // free play (not a level, the daily, the tutorial or the Sandbox): choose mode, length and opponents in the setup
      // wizard first; once you have started from it, it opens on the overview, so playing again is one tap
      const free = ctx.mode === 'solo' && !ctx.sandbox && !(ctx.session && ctx.session.tutorial);

      if (free) setup(); else solo(false);

      /** The saved choice for k, if it is still one of the choices. */
      function pick(k, list, d) { const v = ctx.setting(k, d); return list.some((x) => x[0] === v) ? v : d; }

      function setup() {
        const mode = () => pick('mode', MODES(), 'classic');
        const len = () => lenPick(mode(), pick('match', LENS(), '3'));
        const ai = () => pick('ai', AIS(), 'normal');
        const LEN_INFO = {
          3: T('A quick round.', 'Een snel potje.'),
          5: T('More time to grow big.', 'Meer tijd om groot te worden.'),
          8: T('A long battle for the top.', 'Een lange strijd om de top.'),
          inf: T('No clock: play as long as you like and end the round yourself.', 'Geen klok: speel zo lang je wilt en beëindig de ronde zelf.'),
        };
        const AI_INFO = {
          easy: T('Slow and careless: good for learning.', 'Traag en onoplettend: fijn om te leren.'),
          normal: T('They hunt and flee like real players.', 'Ze jagen en vluchten als echte spelers.'),
          hard: T('Fast and sharp, and they split to catch you.', 'Snel en scherp, en ze splitsen om je te vangen.'),
        };
        const wiz = ctx.wizard({
          remember: 'setup',
          steps: [
            { label: T('Mode', 'Stand'),
              title: T('What do you want to play?', 'Wat wil je spelen?'),
              body: () => ctx.cards(MODES().map(([v, l]) => [v, l, modeText(v)]), mode(), (v) => ctx.setSetting('mode', v), T('Mode', 'Stand')),
              summary: () => modeName(mode()) },
            { label: T('Duration', 'Duur'),
              title: T('How long does a round last?', 'Hoe lang duurt een ronde?'),
              hint: () => (mode() === 'royale'
                ? T('In Royale the zone shrinks over this time. The last blob standing wins, so there is no Endless.', 'In Royale krimpt de zone in deze tijd. De laatste blob die overblijft wint, dus Oneindig is er niet.')
                : T('Endless has no clock: stop whenever you want, and the standings at that moment count.', 'Oneindig heeft geen klok: stop wanneer je wilt, en de stand op dat moment telt.')),
              body: () => ctx.cards(LENS().filter(([v]) => !(mode() === 'royale' && v === 'inf')).map(([v, l]) => [v, l, LEN_INFO[v]]),
                len(), (v) => ctx.setSetting('match', v), T('Duration', 'Duur')),
              summary: () => labelOf(LENS(), len()) },
            { label: T('Opponents', 'Tegenstanders'),
              title: T('How good are the computer blobs?', 'Hoe goed zijn de computerblobs?'),
              body: () => ctx.cards(AIS().map(([v, l]) => [v, l, AI_INFO[v]]), ai(), (v) => ctx.setSetting('ai', v), T('Opponents', 'Tegenstanders')),
              summary: () => labelOf(AIS(), ai()) },
          ],
          done: { label: T('Play', 'Spelen'), icon: 'play', onClick: () => { root.replaceChildren(); solo(true); } },
        });
        const keys = matchMedia('(pointer: coarse)').matches
          ? T('Drag anywhere to steer. Buttons: split and eject.', 'Sleep waar je wilt om te sturen. Knoppen: splitsen en uitstoten.')
          : T('Mouse or arrow keys to steer · Space: split · E: eject', 'Muis of pijltjes om te sturen · spatie: splitsen · E: uitstoten');
        root.appendChild(h('div', { class: 'ba-setup' },
          h('div', { class: 'ba-hero' }, h('span', { html: '<svg viewBox="0 0 48 48" aria-hidden="true">' + ART + '</svg>' }),
            h('div', null, h('b', null, T('Blob Arena', 'Blobarena')), h('p', null, keys))),
          wiz,
          h('button', { type: 'button', class: 'btn ba-friends', onclick: () => friends(true) }, ctx.icon('users'), T('With friends', 'Met vrienden'))));
      }

      function solo(fromSetup) {
        const mode = ctx.option('mode', 'classic'), ai = ctx.option('ai', 'normal'), len = ctx.option('match', '3');
        const rings = ctx.choice([['on', T('On', 'Aan')], ['off', T('Off', 'Uit')]], ctx.setting('rings', true) ? 'on' : 'off', (v) => ctx.setSetting('rings', v === 'on'), T('Size rings', 'Groottecirkels'));
        // after the wizard: what you chose, with a way back to it; otherwise the choices themselves (or locked labels)
        const row = fromSetup
          ? h('div', { class: 'g-row' },
            h('button', { type: 'button', class: 'btn sm', onclick: () => ctx.restart() }, ctx.icon('pencil'),
              [modeName(mode), labelOf(LENS(), lenPick(mode, len)), labelOf(AIS(), ai)].join(' · ')),
            rings)
          : h('div', { class: 'g-row' },
            ctx.optionSeg('mode', MODES(), 'classic'),
            ctx.optionSeg('ai', AIS(), 'normal'),
            ctx.optionSeg('match', LENS(), '3'),
            rings);
        const size = ctx.tune('arena') || 5000;
        const area = (size / 5000) ** 2;
        const bots = ctx.tune('bots') == null ? 14 : ctx.tune('bots');
        const p = App.profile && App.profile.active ? App.profile.active() : {};
        const lvNum = ctx.mode === 'level' && ctx.session ? ctx.session.level : 0;
        const lvRow = lvNum ? LV[clamp(lvNum, 1, LV.length) - 1] : null;
        run = round(ctx, root, {
          role: 'solo', solo: true, autostart: fromSetup, seed: ctx.seed, mode, len: lenOf(mode, len), ai, bots, size,
          pellets: Math.round(900 * area * (ctx.tune('food') || 1)), startMass: ctx.tune('start') || START,
          humans: [{ key: 'p0', name: (p && p.name) || T('You', 'Jij'), avatar: p && p.avatar, color: (p && p.color) || '#F2C641', team: 0 }],
          me: 'p0', above: row,
          goal: lvRow ? lvGoal(lvRow[3], lvRow[4]) : null,
          friends: free ? () => friends(true) : null,
          onEnd: (info) => finishSolo(info, mode),
        });
      }

      function resultText(info) {
        const top = info.st.slice(0, 3).map((x, i) => (i + 1) + '. ' + x[1] + ' (' + fmt(x[2]) + ')').join(' · ');
        return top;
      }
      function outcome(info) {
        const won = info.mode === 'teams' ? info.teamWin : info.rank > 0 && info.rank <= 3;
        let title;
        if (info.mode === 'teams') title = info.tw === -1 ? T('A draw between the teams', 'Gelijkspel tussen de teams') : info.teamWin ? T('Your team wins!', 'Jouw team wint!') : T('The other team wins', 'Het andere team wint');
        else if (info.rank === 1) title = info.mode === 'royale' ? T('Last blob standing!', 'Als laatste over!') : T('Biggest blob in the arena!', 'De grootste blob van de arena!');
        else title = T(`${ord(info.rank)} place`, `${ord(info.rank)} plaats`);
        const stats = [
          [T('Place', 'Plek'), info.rank ? `${info.rank} / ${info.n}` : '–'],
          [T('Biggest mass', 'Grootste massa'), fmt(info.peak)],
          [T('Blobs eaten', 'Blobs opgegeten'), String(info.kills)],
        ];
        if (info.mode === 'classic' || info.mode === 'teams') stats.push([T('Times eaten', 'Keer opgegeten'), String(info.deaths)]);
        if (info.mode === 'teams' && info.tm) stats.push([T('Teams', 'Teams'), '▲ ' + fmt(info.tm[0]) + ' · ● ' + fmt(info.tm[1])]);
        if (info.endless) stats.push([T('Played', 'Gespeeld'), mmss(info.time)]);
        return { won, title, stats };
      }
      function finishSolo(info, mode) {
        const o = outcome(info);
        ctx.finish({
          win: o.won, score: info.peak, title: o.title, text: resultText(info), stats: o.stats,
          data: { rank: info.rank, n: info.n, peak: info.peak, kills: info.kills, deaths: info.deaths, mode, len: playedLen(info), endless: info.endless, teamWin: info.teamWin, mp: false },
        });
      }

      /* ---------- with friends: 2–6 devices ---------- */
      function friends(fromSolo) {
        if (run) { run.stop(); run = null; }
        root.replaceChildren();
        if (fromSolo) root.appendChild(h('button', { type: 'button', class: 'btn sm ghost ba-back', onclick: () => ctx.restart() }, ctx.icon('back'), T('Play alone', 'Alleen spelen')));
        const box = h('div');
        root.appendChild(box);
        const opts = () => ({ mode: ctx.setting('mode', 'classic'), match: ctx.setting('match', '3'), bots: ctx.setting('bots', '8'), ai: ctx.setting('ai', 'normal') });
        mp = ctx.multiplayer({
          min: 2, max: 6,
          className: 'ba-rm',
          startLabel: T('Start the round', 'Start de ronde'),
          shareText: (code) => T(`Come and eat me in Blob Arena in Playdeck! Code: ${code}`, `Kom me opeten in Blobarena in Playdeck! Code: ${code}`),
          hero: () => h('div', { class: 'ba-hero' }, h('span', { html: '<svg viewBox="0 0 48 48" aria-hidden="true">' + ART + '</svg>' }),
            h('div', null, h('b', null, T('Blob Arena with friends', 'Blobarena met vrienden')), h('p', null, T('2 to 6 players, each on their own device, in one arena with computer blobs. Nearby works without internet; Online uses a room code.', '2 tot 6 spelers, ieder op een eigen toestel, in één arena met computerblobs. Dichtbij werkt zonder internet; Online met een kamercode.')))),
          optionsTitle: T('Arena', 'Arena'),
          options: [
            { key: 'mode', label: T('Mode', 'Stand'), choices: MODES(), def: 'classic' },
            { key: 'match', label: T('Round', 'Ronde'), choices: LENS(), def: '3' },
            { key: 'bots', label: T('Computer blobs', 'Computerblobs'), choices: [['0', T('None', 'Geen')], ['8', T('A few (8)', 'Een paar (8)')], ['16', T('Lots (16)', 'Veel (16)')]], def: '8' },
            { key: 'ai', label: T('Their level', 'Hun niveau'), choices: AIS(), def: 'normal' },
          ],
          lobbyNote: (o) => modeText(o.mode || 'classic'),
          renderGuestSummary: (o) => h('p', { class: 'rm-note' }, h('b', null, modeName(o.mode || 'classic')), ' · ' + modeText(o.mode || 'classic')),
          beforeStart: () => ({ seed: App.randomSeed(), options: opts() }),
          onStart: (room, stage, info) => {
            if (run) { run.stop(); run = null; }
            const o = Object.assign(opts(), room.options || {}, info.options || {});
            const mode = ['classic', 'royale', 'teams'].includes(o.mode) ? o.mode : 'classic';
            const bots = clamp(+o.bots || 0, 0, 16);
            const humans = room.players.map((pl) => ({ key: 'p' + pl.seat, name: pl.name, avatar: pl.avatar, color: pl.color, team: pl.seat % 2 }));
            const size = arenaSize(humans.length + bots);
            const role = room.spectator ? 'watch' : room.host ? 'host' : 'guest';
            const online = room.via === 'online';
            let offMsg = null, offLeave = null;
            run = round(ctx, stage, {
              role, seat: room.seat, seed: info.seed >>> 0, mode, len: lenOf(mode, o.match), ai: AI[o.ai] ? o.ai : 'normal', bots, size,
              pellets: Math.round(900 * (size / 5000) ** 2), startMass: START,
              humans, me: role === 'watch' ? null : 'p' + room.seat,
              send: (m) => room.send(m), rate: online ? 0.34 : 1 / 14, extrap: online ? 0.7 : 0.25,
              snapshot: info.snapshot || null, countdown: info.snapshot ? 0 : 3,
              onEnd: (res) => finishRoom(res, mode, room),
            });
            const A = run.A;
            offMsg = room.onMessage((m, from) => A.receive(m, from));
            offLeave = room.onLeave((pl) => A.remove('p' + pl.seat));
            if (room.host && room.setSnapshot) room.setSnapshot(() => A.snapshot());
            const stopRun = run.stop;
            run.stop = () => { if (offMsg) offMsg(); if (offLeave) offLeave(); offMsg = offLeave = null; stopRun(); };
          },
          onStop: () => { if (run) { run.stop(); run = null; } },
          onHostLeave: () => !!(run && run.over),
        }, box);
      }
      function finishRoom(info, mode, room) {
        const o = outcome(info);
        ctx.finish({
          win: o.won, score: info.peak, title: o.title, text: resultText(info), stats: o.stats,
          data: { rank: info.rank, n: info.n, peak: info.peak, kills: info.kills, deaths: info.deaths, mode, len: playedLen(info), endless: info.endless, teamWin: info.teamWin, mp: true },
          again: room.host ? T('Back to the lobby', 'Terug naar de lobby') : T('Wait for the next round', 'Wacht op de volgende ronde'),
          onAgain: () => { ctx.finishedReset(); if (mp) mp.showLobby(); },
        });
      }
    },
  });

  App.blobArena = { Arena, R, EAT, LV, arenaSize };
})(window.App);
