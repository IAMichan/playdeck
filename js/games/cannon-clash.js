/* Cannon Clash: a turn-based artillery duel for 2–4 tanks on rolling hills that you blow to bits.
   A move is { a, p, w }: angle 0–180 (90 is straight up), power 5–100 and weapon 0–3. rules.apply flies the shot
   with a fixed time step and only + - * / sqrt floor and round (the sines come from a table built the same way), so
   every device, replay and At your pace game lands the same shell in the same crater. The ground is one height per
   column; a blast cuts a round crater and the dirt above it drops down, and tanks slide down with the ground. */
(function () {
  const T = App.T;

  /* ---------- the world (units: "metres"; y points up) ---------- */
  const W = 480, H = 300, STEP = 4, COLS = W / STEP + 1, FLOOR = 6;
  const G0 = 0.05, VMAX = 5.4, WIND_A = 0.0007, MAXSTEPS = 2600, CAP = 25;
  const TANK_HW = 9, TANK_H = 11, PIV = 8, BARREL = 11;
  const LANDS = ['hills', 'valley', 'peak'];
  const WINDS = { calm: 2, breezy: 7, stormy: 13 };
  const SPECIAL = [2, 2, 1]; // big bombs, triple shots, bouncers per tank
  // r: blast radius, d: damage of a direct hit, n: shells in a fan, b: times it touches the ground (bouncer)
  const WEAP = [{ r: 20, d: 34 }, { r: 36, d: 50 }, { r: 14, d: 22, n: 3 }, { r: 20, d: 38, b: 3 }];
  const WNAME = [T('Shell', 'Granaat'), T('Big bomb', 'Grote bom'), T('Triple', 'Drieschot'), T('Bouncer', 'Stuiterbom')];

  /** sin(x) with + - * / and floor only: Math.sin may differ in the last bit between browsers, this never does. */
  const PI = Math.PI;
  function dsin(x) {
    x -= Math.floor((x + PI) / (2 * PI)) * 2 * PI;
    const x2 = x * x;
    let term = x, sum = x;
    for (let k = 1; k < 14; k++) { term = (-term * x2) / (2 * k * (2 * k + 1)); sum += term; }
    return sum;
  }
  const SIN = [], COS = [];
  for (let d = 0; d <= 180; d++) { SIN[d] = dsin((d * PI) / 180); COS[d] = dsin(((90 - d) * PI) / 180); }

  /* Sandbox values (tune, docs/game-contract.md). The rules are pure, so setup copies them into the state (s.tn); a state
     without them plays with the defaults, so every device still flies the same shells. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'grav', name: T('Gravity', 'Zwaartekracht'), desc: T('How hard the shells are pulled down. Less gravity: longer, higher shots.', 'Hoe hard de granaten naar beneden worden getrokken. Minder zwaartekracht: langere, hogere schoten.'), min: 0.6, max: 1.6, step: 0.05, def: 1, restart: true, fmt: pct(1) },
    { key: 'gust', name: T('Wind strength', 'Windkracht'), desc: T('How strong the wind can blow, compared to normal. 0% is no wind at all.', 'Hoe hard het kan waaien, vergeleken met normaal. 0% is helemaal geen wind.'), min: 0, max: 2, step: 0.1, def: 1, restart: true, fmt: pct(1) },
    { key: 'blast', name: T('Blast size', 'Grootte van de ontploffing'), desc: T('How big the craters are and how far the blast reaches.', 'Hoe groot de kraters zijn en hoe ver de klap reikt.'), min: 0.6, max: 1.8, step: 0.05, def: 1, restart: true, fmt: pct(1) },
    { key: 'hp', name: T('Tank health', 'Pantser van de tanks'), desc: T('How much damage a tank can take.', 'Hoeveel schade een tank kan hebben.'), min: 40, max: 200, step: 10, def: 100, restart: true },
    { key: 'ammo', name: T('Special ammo', 'Speciale munitie'), desc: T('How many big bombs, triple shots and bouncers each tank gets, compared to normal.', 'Hoeveel grote bommen, drieschoten en stuiterbommen elke tank krijgt, vergeleken met normaal.'), min: 0, max: 3, step: 1, def: 1, restart: true, fmt: (v) => '×' + v },
    { key: 'err', name: T('Computer\'s aim', 'Richten van de computer'), desc: T('How far the computer\'s shots can stray, compared to normal.', 'Hoe ver de schoten van de computer kunnen afwijken, vergeleken met normaal.'), min: 0, max: 3, step: 0.1, def: 1, restart: true, fmt: pct(1) },
    { key: 'speed', name: T('Flight speed', 'Vliegsnelheid'), desc: T('How fast a shot flies across the screen. Only the animation, not the shot itself.', 'Hoe snel een schot over het scherm vliegt. Alleen de animatie, niet het schot zelf.'), min: 0.5, max: 2.5, step: 0.1, def: 1, feel: true, fmt: pct(1) },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.filter((t) => !t.feel).map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));

  /* ---------- ground ---------- */
  function groundAt(g, x) {
    if (x <= 0) return g[0];
    if (x >= W) return g[COLS - 1];
    const f = x / STEP, i = Math.floor(f);
    return g[i] + (g[i + 1] - g[i]) * (f - i);
  }
  function landscape(rng, land, xs) {
    const ph = [rng.next() * 6.28, rng.next() * 6.28, rng.next() * 6.28];
    const amp = [26 + rng.next() * 24, 10 + rng.next() * 12, 3 + rng.next() * 5];
    const fr = [1 + rng.next() * 1.2, 3 + rng.next() * 2, 8 + rng.next() * 5];
    const g = [];
    for (let i = 0; i < COLS; i++) {
      const u = i / (COLS - 1);
      let y = 0;
      for (let k = 0; k < 3; k++) y += amp[k] * dsin(u * fr[k] * PI + ph[k]);
      if (land === 'valley') y = y * 0.7 + 165 - 105 * dsin(u * PI);
      else if (land === 'peak') { const d = (u - 0.5) / 0.12; y = y * 0.5 + 62 + 158 / (1 + d * d); }
      else y += 112;
      g.push(Math.round(Math.max(24, Math.min(H - 66, y))));
    }
    // a flat pad under every tank, blended into the slope
    xs.forEach((x) => {
      const c = Math.round(x / STEP), lvl = g[c];
      for (let k = -6; k <= 6; k++) {
        const i = c + k;
        if (i < 0 || i >= COLS) continue;
        const a = Math.abs(k);
        g[i] = a <= 3 ? lvl : Math.round(g[i] + (lvl - g[i]) * (7 - a) / 4);
      }
    });
    return g;
  }

  /** The wind for the next turn: from a small random generator kept in the state (rs), so it is the same everywhere. */
  function mix(rs) {
    const s = (rs + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return [s, (t ^ (t >>> 14)) >>> 0];
  }
  function nextWind(rs, wind, wm) {
    const [ns, r] = mix(rs);
    if (!wm) return [ns, 0];
    // mostly a small change, sometimes a whole new wind
    const w = r % 100 < 30 ? ((r >>> 8) % (2 * wm + 1)) - wm : Math.max(-wm, Math.min(wm, wind + ((r >>> 8) % 7) - 3));
    return [ns, w];
  }

  /* ---------- the shot ---------- */
  /** Flies move m from state s. rec (optional, for the animation) gets step(projectiles), boom(x, y, r, ground, hits) and
      bounce(x, y). Returns the new ground, the tanks and what happened. */
  function fire(s, m, rec) {
    const g = s.g.slice();
    const t = s.t.map((o) => ({ x: o.x, hp: o.hp, am: o.am.slice(), a: o.a, p: o.p }));
    const me = s.turn, wp = WEAP[m.w];
    const grav = G0 * tn(s, 'grav'), wa = s.wind * WIND_A;
    const R = wp.r * tn(s, 'blast'), D = wp.d;
    const y0 = t.map((o) => groundAt(g, o.x));
    const ev = { by: me, w: m.w, hits: [], kills: [], falls: [], booms: [], direct: 0, lg: 0, out: 0 };
    const v = (m.p / 100) * VMAX, px = t[me].x, py = y0[me] + PIV;
    const angs = wp.n ? [m.a - 4, m.a, m.a + 4].map((a) => Math.max(0, Math.min(180, a))) : [m.a];
    const ps = angs.map((a) => ({ x: px + COS[a] * BARREL, y: py + SIN[a] * BARREL, vx: COS[a] * v, vy: SIN[a] * v, on: true, b: 0 }));
    let live = ps.length;

    function tankAt(x, y) {
      for (let i = 0; i < t.length; i++) {
        const o = t[i];
        if (o.hp <= 0) continue;
        const gy = groundAt(g, o.x);
        if (x >= o.x - TANK_HW && x <= o.x + TANK_HW && y >= gy - 1 && y <= gy + TANK_H) return i;
      }
      return -1;
    }
    function boom(x, y, direct) {
      const hits = [];
      for (let i = 0; i < t.length; i++) {
        const o = t[i];
        if (o.hp <= 0) continue;
        const dx = o.x - x, dy = groundAt(g, o.x) + 5 - y, d = Math.sqrt(dx * dx + dy * dy);
        let dmg = i === direct ? D : d < R + 7 ? Math.round(D * (1 - d / (R + 7))) : 0;
        if (dmg <= 0) continue;
        dmg = Math.min(dmg, o.hp);
        o.hp -= dmg;
        hits.push([i, dmg, i === direct ? 1 : 0]);
        if (i !== me) {
          if (i === direct) ev.direct++;
          const far = Math.abs(o.x - px);
          if (far > ev.lg) ev.lg = Math.round(far);
        }
        if (o.hp <= 0) ev.kills.push(i);
      }
      ev.hits.push(...hits);
      // the crater: the ground inside the circle is blown away and the dirt above it drops down
      const c0 = Math.max(0, Math.ceil((x - R) / STEP)), c1 = Math.min(COLS - 1, Math.floor((x + R) / STEP));
      for (let c = c0; c <= c1; c++) {
        const dx = c * STEP - x, q = R * R - dx * dx;
        if (q <= 0) continue;
        const hh = Math.sqrt(q), bot = y - hh;
        if (g[c] <= bot) continue;
        g[c] = Math.max(FLOOR, Math.round(g[c] - (Math.min(g[c], y + hh) - bot)));
      }
      ev.booms.push([Math.round(x), Math.round(y), Math.round(R)]);
      if (rec && rec.boom) rec.boom(x, y, R, g.slice(), hits);
    }

    for (let step = 0; step < MAXSTEPS && live > 0; step++) {
      for (const p of ps) {
        if (!p.on) continue;
        p.vx += wa; p.vy -= grav;
        for (let k = 0; k < 2 && p.on; k++) {
          const nx = p.x + p.vx / 2, ny = p.y + p.vy / 2;
          if (nx < -8 || nx > W + 8 || ny < -20) { p.on = false; live--; ev.out++; break; }
          const ti = tankAt(nx, ny);
          if (ti >= 0) { p.x = nx; p.y = ny; p.on = false; live--; boom(nx, ny, ti); break; }
          if (nx >= 0 && nx <= W && ny <= groundAt(g, nx)) {
            if (wp.b && p.b < wp.b - 1 && p.vx * p.vx + p.vy * p.vy > 0.5) {
              // the bouncer skips off the slope and loses some speed
              const sl = (groundAt(g, nx + 2) - groundAt(g, nx - 2)) / 4, nl = Math.sqrt(sl * sl + 1), ux = -sl / nl, uy = 1 / nl;
              const dot = p.vx * ux + p.vy * uy;
              if (dot < 0) { p.vx = (p.vx - 2 * dot * ux) * 0.62; p.vy = (p.vy - 2 * dot * uy) * 0.62; }
              p.b++;
              if (rec && rec.bounce) rec.bounce(p.x, p.y);
              break;
            }
            p.x = nx; p.y = ny; p.on = false; live--;
            boom(nx, ny, -1);
            break;
          }
          p.x = nx; p.y = ny;
        }
      }
      if (rec && rec.step) rec.step(ps);
    }
    ps.forEach((p) => { if (p.on) ev.out++; });
    // tanks whose ground was blown away slide down: a small drop is free, a deep one costs health
    t.forEach((o, i) => {
      if (o.hp <= 0) return;
      const drop = y0[i] - groundAt(g, o.x);
      if (drop <= 6) return;
      const dmg = Math.min(o.hp, 30, Math.round((drop - 6) * 0.5));
      if (dmg <= 0) return;
      o.hp -= dmg;
      ev.falls.push([i, dmg]);
      if (o.hp <= 0) ev.kills.push(i);
    });
    return { g, t, ev };
  }

  /* ---------- rules ---------- */
  const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const alive = (s) => s.t.map((o, i) => (o.hp > 0 ? i : -1)).filter((i) => i >= 0);
  const rules = {
    setup(rng, o, n) {
      const tune = tuneOf(o);
      const land = LANDS.includes(o && o.land) ? o.land : 'hills';
      const wk = o && WINDS[o.wind] != null ? o.wind : 'breezy';
      n = Math.max(2, Math.min(4, n || 2));
      const xs = [];
      for (let i = 0; i < n; i++) {
        let x = 38 + ((W - 76) * i) / (n - 1) + (rng.next() * 2 - 1) * 12;
        if (i === 0) x += rng.next() * 18;
        if (i === n - 1) x -= rng.next() * 18;
        xs.push(Math.round(Math.max(26, Math.min(W - 26, x))));
      }
      const g = landscape(rng, land, xs);
      const wm = Math.round(WINDS[wk] * tune.gust);
      const [rs, wind] = nextWind((rng.int(4294967295) + 1) >>> 0, 0, wm);
      const am = SPECIAL.map((c) => Math.round(c * tune.ammo));
      return {
        g, turn: 0, ply: 0, wind, wm, rs, land, tn: tune, ev: null,
        t: xs.map((x) => ({ x, hp: tune.hp, am: am.slice(), a: x < W / 2 ? 45 : 135, p: 60 })),
        st: xs.map(() => ({ dh: 0, dt: 0, dd: 0, mk: 0, lg: 0, sh: 0 })),
      };
    },
    moves(s) { return rules.result(s) ? [] : [{}]; },
    valid(s, m) {
      if (!m || typeof m !== 'object') return false;
      if (!isInt(m.a, 0, 180) || !isInt(m.p, 5, 100) || !isInt(m.w, 0, 3)) return false;
      const me = s.t[s.turn];
      if (!me || me.hp <= 0) return false;
      return m.w === 0 || me.am[m.w - 1] > 0;
    },
    apply(s, m) {
      const r = fire(s, m), me = s.turn, t = r.t, ev = r.ev;
      t[me].a = m.a; t[me].p = m.p;
      if (m.w) t[me].am[m.w - 1]--;
      const st = s.st.map((o) => Object.assign({}, o));
      st[me].sh++;
      st[me].dh += ev.direct;
      st[me].mk = Math.max(st[me].mk, ev.kills.filter((i) => i !== me).length);
      st[me].lg = Math.max(st[me].lg, ev.lg);
      ev.hits.forEach((x) => { st[x[0]].dt += x[1]; if (x[0] !== me) st[me].dd = (st[me].dd || 0) + x[1]; });
      ev.falls.forEach((x) => (st[x[0]].dt += x[1]));
      let turn = me;
      for (let k = 1; k <= t.length; k++) { const i = (me + k) % t.length; if (t[i].hp > 0) { turn = i; break; } }
      const [rs, wind] = nextWind(s.rs, s.wind, s.wm);
      return { g: r.g, t, turn, ply: s.ply + 1, wind, wm: s.wm, rs, land: s.land, tn: s.tn, ev, st };
    },
    result(s) {
      const a = alive(s);
      if (!a.length) return { winner: -1 };
      if (a.length === 1) return { winner: a[0] };
      if (s.ply >= CAP * s.t.length) {
        // out of shells: the healthiest tank wins
        const best = Math.max(...a.map((i) => s.t[i].hp)), top = a.filter((i) => s.t[i].hp === best);
        return { winner: top.length === 1 ? top[0] : -1, timeout: true };
      }
      return null;
    },
    ai(s, level, rng) { return aiShot(s, level, rng); },
    /* Score against the computer (records, daily challenge, duels): the damage you did as a share of the others' total
       health (0–99); a win instead scores 100 + your health left in % + 10 for every shot under 10. Any win beats any loss. */
    points(s, i) {
      const r = rules.result(s), full = tn(s, 'hp'), st = (s.st && s.st[i]) || {};
      if (r && r.winner === i) return 100 + Math.round((100 * Math.max(0, s.t[i].hp)) / full) + 10 * Math.max(0, 10 - (st.sh || 0));
      return Math.min(99, Math.round((100 * (st.dd || 0)) / (full * Math.max(1, s.t.length - 1))));
    },
  };

  /* ---------- the computer: tries shots with the real rules, then aims a little off depending on its level ---------- */
  const AIM_ERR = [[10, 17], [5, 9], [2.2, 4]]; // [angle, power] spread for easy, normal, hard
  function aiShot(s, level, rng) {
    level = AIM_ERR[level] ? level : 1;
    const me = s.turn, my = s.t[me];
    const foes = alive(s).filter((i) => i !== me);
    if (!foes.length) return { a: 90, p: 50, w: 0 };
    const dist = (i) => Math.abs(s.t[i].x - my.x);
    // hard picks on the weakest tank in reach, the others on the nearest
    let target = foes.slice().sort((a, b) => (level === 2 ? s.t[a].hp + dist(a) * 0.15 - (s.t[b].hp + dist(b) * 0.15) : dist(a) - dist(b)))[0];
    if (level === 0 && foes.length > 1 && rng.chance(0.4)) target = rng.pick(foes);
    const tx = s.t[target].x, ty = groundAt(s.g, tx) + 5, right = tx > my.x;
    const value = (m) => {
      const r = fire(s, m);
      let v = 0;
      r.ev.hits.concat(r.ev.falls).forEach((x) => { v += x[0] === me ? -2.2 * x[1] : x[1] * (x[0] === target ? 1.2 : 1); });
      r.ev.kills.forEach((i) => { v += i === me ? -400 : 120; });
      const b = r.ev.booms[0];
      if (b) { const dx = b[0] - tx, dy = b[1] - ty; v -= Math.sqrt(dx * dx + dy * dy) * 0.35; } else v -= 80;
      return v;
    };
    const deadline = performance.now() + 700;
    const cands = [];
    for (let a = right ? 10 : 95; a <= (right ? 85 : 170); a += 5) {
      for (let p = 20; p <= 100; p += 5) cands.push({ a, p, w: 0, v: value({ a, p, w: 0 }) });
      if (performance.now() > deadline) break;
    }
    cands.sort((x, y) => y.v - x.v);
    let best = cands[0] || { a: right ? 45 : 135, p: 60, w: 0, v: -1e9 };
    // refine around the best few
    for (const c of cands.slice(0, level === 0 ? 1 : 4)) {
      for (let da = -3; da <= 3; da++) for (let dp = -3; dp <= 3; dp++) {
        if (performance.now() > deadline + 300) break;
        const m = { a: Math.max(0, Math.min(180, c.a + da)), p: Math.max(5, Math.min(100, c.p + dp)), w: 0 };
        const v = value(m);
        if (v > best.v) best = Object.assign(m, { v });
      }
    }
    // the weapon: specials only when they are clearly worth it (easy just tries one now and then)
    const has = [0].concat([1, 2, 3].filter((w) => my.am[w - 1] > 0));
    let w = 0;
    if (level === 0) { if (has.length > 1 && rng.chance(0.25)) w = rng.pick(has.slice(1)); }
    else {
      const cost = [0, 14, 8, 10];
      let bv = best.v;
      // normal first finds its range with shells, then sometimes reaches for a special
      const shots = (s.st && s.st[me] && s.st[me].sh) || 0;
      if (level === 2 || (shots >= 2 && rng.chance(0.45))) has.slice(1).forEach((k) => { const v = value({ a: best.a, p: best.p, w: k }) - cost[k] * (level === 1 ? 1.5 : 1); if (v > bv) { bv = v; w = k; } });
    }
    // aim error: big for easy, small for hard, and it shrinks as the computer finds its range
    const learn = Math.max(0.45, 1 - 0.11 * ((s.st && s.st[me] && s.st[me].sh) || 0));
    const e = tn(s, 'err') * learn;
    const wob = (amp) => (rng.next() + rng.next() - 1) * amp * 1.6 * e;
    const a = Math.round(best.a + wob(AIM_ERR[level][0]));
    const p = Math.round(best.p + wob(AIM_ERR[level][1]));
    return { a: Math.max(0, Math.min(180, a)), p: Math.max(5, Math.min(100, p)), w };
  }

  /* ---------- levels ---------- */
  const LV = [
    ['0', 'hills', 'calm'], ['0', 'hills', 'breezy'], ['0', 'valley', 'calm'], ['0', 'valley', 'breezy'], ['0', 'peak', 'calm'], ['0', 'peak', 'breezy'], ['0', 'hills', 'stormy'], ['0', 'valley', 'stormy'],
    ['1', 'hills', 'calm'], ['1', 'hills', 'breezy'], ['1', 'valley', 'breezy'], ['1', 'peak', 'breezy'], ['1', 'hills', 'stormy'], ['1', 'valley', 'stormy'], ['1', 'peak', 'calm'], ['1', 'peak', 'stormy'],
    ['2', 'hills', 'calm'], ['2', 'hills', 'breezy'], ['2', 'valley', 'breezy'], ['2', 'peak', 'breezy'], ['2', 'hills', 'stormy'], ['2', 'valley', 'stormy'], ['2', 'valley', 'calm'], ['2', 'peak', 'stormy'],
  ];
  const LAND_TXT = { hills: T('hills', 'heuvels'), valley: T('valley', 'dal'), peak: T('mountain', 'berg') };
  const WIND_TXT = { calm: T('calm', 'kalm'), breezy: T('breezy', 'bries'), stormy: T('stormy', 'storm') };
  const levels = {
    count: LV.length,
    worlds: [[T('Boot camp', 'Rekrutenschool'), 1], [T('Front line', 'Frontlinie'), 9], [T('Battle-hardened', 'Doorgewinterd'), 17]],
    get(n) {
      const [ai, land, wind] = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      const where = LAND_TXT[land] + ', ' + WIND_TXT[wind];
      const who = { 0: T('Beat the easy computer (' + where + ')', 'Win van de makkelijke computer (' + where + ')'), 1: T('Beat the normal computer (' + where + ')', 'Win van de normale computer (' + where + ')'), 2: T('Beat the hard computer (' + where + ')', 'Win van de moeilijke computer (' + where + ')') }[ai];
      return {
        options: { ai, land, wind },
        goal: who,
        stars: (r) => (r.data && r.data.hp >= 70 ? 3 : r.data && r.data.hp >= 35 ? 2 : 1),
        starsText: T('Win with at least 35% of your health left for 2 stars, at least 70% for 3 stars.', 'Win met minstens 35% van je pantser over voor 2 sterren, minstens 70% voor 3 sterren.'),
      };
    },
  };

  /* ---------- extra facts for levels and achievements ---------- */
  let final = null, curView = null, pendingFinish = null;
  function collect() {
    if (!final) return {};
    const { s, info } = final, r = info.result || {};
    const humans = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0);
    const me = humans.length === 1 ? humans[0] : null;
    const st = s.st || [];
    const most = (k) => humans.reduce((m, i) => Math.max(m, (st[i] && st[i][k]) || 0), 0);
    return {
      vsAI: info.players.some((p) => p.ai), tanks: s.t.length, won: me != null && r.winner === me,
      dh: most('dh'), mk: most('mk'), lg: most('lg'),
      dt: me != null && st[me] ? st[me].dt : -1,
      hp: me != null ? Math.round((100 * s.t[me].hp) / tn(s, 'hp')) : 0,
    };
  }

  /* ---------- drawing helpers (only for the screen, so plain Math is fine here) ---------- */
  const INK = '#231F2A';
  const SYM = ['circle', 'tri', 'square', 'diamond'];
  // distant hills and stones in the dirt: the same on every screen
  const FAR = [[], []];
  for (let i = 0; i <= 60; i++) {
    const x = (i / 60) * W;
    FAR[0].push(H - (150 + 26 * Math.sin(x / 47 + 1.3) + 14 * Math.sin(x / 19)));
    FAR[1].push(H - (118 + 20 * Math.sin(x / 61 + 4) + 10 * Math.sin(x / 23 + 2)));
  }
  const STONES = [];
  for (let i = 0, q = 7; i < 70; i++) {
    q = (q * 16807) % 2147483647;
    const x = (q % 4800) / 10;
    q = (q * 16807) % 2147483647;
    STONES.push([x, 8 + (q % 2000) / 10, 1 + (q % 7) / 3.5]);
  }
  const WICON = [
    '<circle cx="12" cy="12" r="4.6"/>',
    '<circle cx="11" cy="14" r="6.3"/><path d="M15.4 9.6l2.3-2.3M18.6 3.8l.8 1.4M21 6.6l-1.5.3"/>',
    '<circle cx="5.5" cy="14" r="2.6"/><circle cx="12" cy="8.5" r="2.6"/><circle cx="18.5" cy="14" r="2.6"/>',
    '<circle cx="18" cy="6.5" r="3"/><path d="M2.5 20.5c1.6-5 3.6-5 5.2 0 1.3-3.4 3-3.4 4.3 0 .9-2 2-2.6 3-2.4"/>',
  ];

  const game = App.registerBoardGame({
    id: 'cannon-clash',
    name: T('Cannon Clash', 'Kanonnenduel'),
    cat: 'board',
    by: 'IAMichan',
    added: '2026-12-10',
    badge: T('New', 'Nieuw'),
    score: { unit: 'points', better: 'max' }, daily: true,
    desc: T('Artillery duel on hills you blow to bits. Mind the wind!', 'Artillerieduel op heuvels die je aan flarden schiet. Let op de wind!'),
    tags: 'cannon tank artillery shoot shooting wind explosion crater bomb duel aim kanon tanks artillerie schieten wind ontploffing krater bom richten',
    icon: '<path d="M2.5 20h19"/><rect x="4.5" y="13.5" width="12" height="4.5" rx="2.2"/><path d="M7.5 13.5a3 3 0 0 1 6 0"/><path d="M11.5 11.2l6-4"/><circle cx="20.3" cy="5" r="1.4"/>',
    help: T(
      '<p>Take turns firing your cannon across the hills. The last tank standing wins.</p>'
      + '<ul><li><b>Aim</b>: drag back anywhere on the field, like a slingshot. The direction sets the angle, the length sets the power. Or use the sliders. Then press <b>Fire!</b></li>'
      + '<li><b>Wind</b> (top of the field) blows every shot sideways and changes each turn.</li>'
      + '<li>Every blast digs a crater. A tank whose ground is blown away slides down, and a deep drop costs health.</li>'
      + '<li><b>Weapons</b>: shells never run out. You also get 2 big bombs, 2 triple shots (three shells in a fan) and 1 bouncer that skips off the ground twice before it goes off.</li>'
      + '<li>A direct hit does the most damage. Careful: your own blast hurts you too.</li></ul>'
      + '<p>Against the computer, in the levels, together on one device (up to 4 tanks), Nearby, Online or At your pace.</p>'
      + '<h3>Score</h3><p>Against the computer (and in the daily challenge and duels) a win scores 100, plus your health left in percent, plus 10 for every shot under ten. Lose, and you score the damage you did, in percent.</p>',
      '<p>Om de beurt vuur je je kanon af over de heuvels. De laatste tank die overeind staat, wint.</p>'
      + '<ul><li><b>Richten</b>: trek ergens op het veld terug, als een katapult. De richting bepaalt de hoek, de lengte de kracht. Of gebruik de schuifjes. Druk dan op <b>Vuur!</b></li>'
      + '<li>De <b>wind</b> (boven in het veld) blaast elk schot opzij en draait elke beurt.</li>'
      + '<li>Elke ontploffing slaat een krater. Een tank die zijn grond kwijtraakt, glijdt omlaag, en een diepe val kost pantser.</li>'
      + '<li><b>Wapens</b>: granaten raken nooit op. Je krijgt ook 2 grote bommen, 2 drieschoten (drie granaten in een waaier) en 1 stuiterbom die twee keer van de grond stuitert voor hij ontploft.</li>'
      + '<li>Een voltreffer doet de meeste schade. Pas op: je eigen ontploffing raakt jou ook.</li></ul>'
      + '<p>Tegen de computer, in de levels, samen op één toestel (tot 4 tanks), Dichtbij, Online of Op je gemak.</p>'
      + '<h3>Score</h3><p>Tegen de computer (en in de dagelijkse uitdaging en duels) levert winnen 100 punten op, plus je pantser dat over is in procenten, plus 10 voor elk schot onder de tien. Verlies je, dan scoor je de schade die je deed, in procenten.</p>'),
    controls: [
      { keys: ['Left', 'Right'], pad: 'dpad', touch: T('Drag back, or use the Angle slider', 'Terugslepen, of de schuif Hoek'), do: T('Turn the barrel (Shift: faster)', 'Loop draaien (Shift: sneller)') },
      { keys: ['Up', 'Down'], touch: T('Drag back, or use the Power slider', 'Terugslepen, of de schuif Kracht'), do: T('More or less power', 'Meer of minder kracht') },
      { keys: ['Space', 'Enter'], pad: 'A', touch: T('Tap Fire!', 'Tik op Vuur!'), do: T('Fire', 'Vuren') },
      { keys: ['W', 'Q', '1–4'], pad: 'X', touch: T('Tap a weapon', 'Tik op een wapen'), do: T('Switch weapon', 'Ander wapen') },
    ],
    players: { min: 2, max: 4 },
    options: [
      { key: 'land', label: T('Land', 'Landschap'), choices: [['hills', T('Hills', 'Heuvels')], ['valley', T('Valley', 'Dal')], ['peak', T('Mountain', 'Berg')]], def: 'hills' },
      { key: 'wind', label: T('Wind', 'Wind'), choices: [['calm', T('Calm', 'Kalm')], ['breezy', T('Breezy', 'Bries')], ['stormy', T('Stormy', 'Storm')]], def: 'breezy' },
    ],
    levels,
    tune: TUNE,
    achievements: [
      { id: 'bullseye', name: T('Bullseye', 'Voltreffer'), desc: T('Land a direct hit on another tank.', 'Raak een andere tank vol.'), icon: 'bolt', test: (e) => !!(e.data && e.data.dh > 0) },
      { id: 'scratch', name: T('Not a scratch', 'Zonder kras'), desc: T('Win a battle without taking any damage.', 'Win een gevecht zonder één schrammetje.'), icon: 'medal', test: (e) => !!(e.data && e.data.won && e.data.dt === 0) },
      { id: 'double', name: T('Two in one blow', 'Twee in één klap'), desc: T('Knock out two tanks with a single shot.', 'Schakel twee tanks uit met één schot.'), icon: 'flame', test: (e) => !!(e.data && e.data.mk >= 2) },
      { id: 'sniper', name: T('Long shot', 'Verre voltreffer'), desc: T('Hit a tank more than 300 metres away.', 'Raak een tank op meer dan 300 meter afstand.'), icon: 'starFill', test: (e) => !!(e.data && e.data.lg >= 300) },
      { id: 'general', name: T('Artillery general', 'Artilleriegeneraal'), desc: T('Beat the hard computer.', 'Win van de moeilijke computer.'), icon: 'crown', test: (e) => !!(e.data && e.data.vsAI && e.data.won && String(e.options && e.options.ai) === '2') },
    ],
    rules,
    art: (function () {
      const K = INK, O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
      return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#EE8E33" ${O}/>`
        + '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)" stroke="none"/>'
        + '<ellipse cx="24" cy="41" rx="17" ry="2.6" fill="rgba(35,31,42,.24)" stroke="none"/>'
        + `<path d="M5 40c2.5-8 10-11.5 19-11.5S40.5 32 43 40z" fill="#4E9F5E" ${O}/>`
        + '<path d="M10 35.5c2-2.6 4.6-4 7.6-4.6" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.6" stroke-linecap="round"/>'
        + `<path d="M23 21.5L35 12.5" stroke="${K}" stroke-width="6.6" stroke-linecap="round"/><path d="M23 21.5L35 12.5" stroke="#9A95A3" stroke-width="3" stroke-linecap="round"/>`
        + `<rect x="11.5" y="26" width="23" height="7" rx="3.5" fill="#4A4552" ${O}/>`
        + '<circle cx="15.5" cy="29.5" r="1.3" fill="#C9C4D0" stroke="none"/><circle cx="20" cy="29.5" r="1.3" fill="#C9C4D0" stroke="none"/><circle cx="24.5" cy="29.5" r="1.3" fill="#C9C4D0" stroke="none"/><circle cx="29" cy="29.5" r="1.3" fill="#C9C4D0" stroke="none"/>'
        + `<path d="M13.5 26.5l2.6-5.5h13.8l2.6 5.5z" fill="#D6453D" ${O}/>`
        + `<path d="M18.5 21a4.6 4.6 0 0 1 9.2 0z" fill="#D6453D" ${O}/>`
        + '<path d="M17.2 23.4h5" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.6" stroke-linecap="round"/>'
        + `<circle cx="38" cy="11.5" r="2.4" fill="#F6EBD3" stroke="${K}" stroke-width="1.5"/><circle cx="40.5" cy="7" r="3.3" fill="${K}" stroke="none"/>`
        + '<circle cx="39.5" cy="5.9" r="1" fill="rgba(255,255,255,.7)" stroke="none"/>';
    })(),
    css: `
    .cc { width: 100%; max-width: 760px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .cc .canvas-wrap { max-width: min(760px, max(320px, calc((100vh - 330px) * 1.6))); border: 2px solid var(--ill-ink); background: #8EC5EA; box-shadow: 0 5px 0 var(--ill-shadow); cursor: crosshair; }
    .cc .canvas-wrap:focus-within { outline: 2px solid var(--accent); outline-offset: 2px; }
    .cc canvas:focus { outline: none; }
    .cc-msg { min-height: 20px; font-size: 13.5px; text-align: center; max-width: 560px; }
    .cc-msg b { font-weight: 650; }
    .cc-panel { width: 100%; display: flex; flex-direction: column; gap: 10px; }
    .cc-panel[hidden] { display: none; }
    .cc-weap { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; width: 100%; }
    .cc-w { height: auto; min-height: 54px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; min-width: 0; padding: 5px 4px; line-height: 1.15; }
    .cc-w .cc-wi { width: 18px; height: 18px; }
    .cc-w span { font-size: 12.5px; font-weight: 600; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cc-w small { font-size: 11px; color: var(--muted); font-variant-numeric: tabular-nums; }
    .cc-w[aria-pressed="true"] { background: var(--surface-2); border-color: var(--ink); box-shadow: inset 0 0 0 1.5px var(--ink); }
    .cc-w[aria-pressed="true"] span { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 3px; }
    .cc-w:disabled { opacity: .45; }
    .cc-ctl { display: grid; grid-template-columns: 1fr 1fr auto; gap: 8px 16px; align-items: center; width: 100%; }
    .cc-sl { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .cc-sl label { font-size: 11.5px; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); font-weight: 650; flex: none; width: 48px; }
    .cc-sl input[type=range] { flex: 1; min-width: 0; accent-color: var(--accent); }
    .cc-sl output { flex: none; min-width: 44px; text-align: right; font-weight: 650; font-variant-numeric: tabular-nums; font-size: 14px; }
    .cc-fire { min-width: 110px; }
    @media (max-width: 620px) {
      .cc-ctl { grid-template-columns: 1fr; gap: 6px; }
      .cc-fire { width: 100%; }
    }
    `,

    view: {
      mount(el, api) {
        const ctx = api.ctx, h = ctx.h;
        // a round that ended while its last shot was still flying: record it now (another round starts)
        if (pendingFinish) { const f = pendingFinish; f(); document.querySelectorAll('.modal-bg').forEach((m) => m.remove()); if (ctx.finishedReset) ctx.finishedReset(); }
        final = null;
        const K = 1.5, CW = W * K, CH = H * K;
        const wrap = h('div', { class: 'cc' });
        el.append(wrap);
        const cv = ctx.canvas(CW, CH, wrap), g = cv.g;
        cv.cv.setAttribute('tabindex', '0');
        cv.cv.setAttribute('aria-label', T('Battlefield. Drag back to aim, arrows to aim, space to fire.', 'Slagveld. Trek terug om te richten, pijltjes om te richten, spatie om te vuren.'));
        const msg = h('div', { class: 'cc-msg', 'aria-live': 'polite' });
        const weapBtns = WEAP.map((_, i) => h('button', { type: 'button', class: 'btn cc-w', 'aria-pressed': 'false', onclick: () => pickWeapon(i) }, App.svg(WICON[i], 'cc-wi'), h('span', null, WNAME[i]), h('small', null, '')));
        const angIn = h('input', { type: 'range', min: '0', max: '180', step: '1', id: 'cc-ang', 'aria-label': T('Angle', 'Hoek') });
        const powIn = h('input', { type: 'range', min: '5', max: '100', step: '1', id: 'cc-pow', 'aria-label': T('Power', 'Kracht') });
        const angOut = h('output', { for: 'cc-ang' }), powOut = h('output', { for: 'cc-pow' });
        const fireBtn = h('button', { type: 'button', class: 'btn primary cc-fire', onclick: () => shoot() }, T('Fire!', 'Vuur!'));
        const panel = h('div', { class: 'cc-panel' },
          h('div', { class: 'cc-weap', role: 'group', 'aria-label': T('Weapon', 'Wapen') }, weapBtns),
          h('div', { class: 'cc-ctl' },
            h('div', { class: 'cc-sl' }, h('label', { for: 'cc-ang' }, T('Angle', 'Hoek')), angIn, angOut),
            h('div', { class: 'cc-sl' }, h('label', { for: 'cc-pow' }, T('Power', 'Kracht')), powIn, powOut),
            fireBtn));
        wrap.append(msg, panel);
        // the engine's result line and buttons wait until the last shot has landed
        const after = api.replay ? [] : [el.nextElementSibling, el.nextElementSibling && el.nextElementSibling.nextElementSibling].filter(Boolean);

        const players = api.players;
        const g0 = api.state.g.slice(); // the untouched ground: grass grows only there
        let state = api.state, info = null, shown = null, queue = [], play = null;
        let terr = state.g, hpShown = state.t.map((o) => o.hp), ty = state.t.map((o) => groundAt(state.g, o.x)), tvy = state.t.map(() => 0);
        let proj = null, drag = null, shake = 0, time = 0, lastMsg = '', firing = null, job = null;
        const parts = [], floats = [];
        const aims = {};
        const reduced = () => App.reducedMotion();
        const busy = () => !!play || queue.length > 0;
        const canAct = () => !!(info && info.myTurn && !busy() && !info.over && !api.replay);
        curView = { busy };

        /* ---------- aim: per seat, so players on one device each keep their own ---------- */
        function aimOf(i) {
          const o = state.t[i];
          if (!aims[i]) aims[i] = { a: o.a, p: o.p, w: 0 };
          const a = aims[i];
          if (a.w && !(o.am[a.w - 1] > 0)) a.w = 0;
          return a;
        }
        function setAim(a, p) {
          if (!canAct()) return;
          const m = aimOf(state.turn);
          if (a != null) m.a = Math.max(0, Math.min(180, Math.round(a)));
          if (p != null) m.p = Math.max(5, Math.min(100, Math.round(p)));
          syncCtl();
        }
        function pickWeapon(i) {
          if (!canAct()) return;
          const o = state.t[state.turn];
          if (i && !(o.am[i - 1] > 0)) { ctx.sfx.bad(); return; }
          aimOf(state.turn).w = i;
          ctx.sfx.tap();
          syncCtl();
        }
        function cycleWeapon(d) {
          if (!canAct()) return;
          const o = state.t[state.turn], m = aimOf(state.turn);
          for (let k = 1; k <= 4; k++) { const i = (m.w + d * k + 8) % 4; if (!i || o.am[i - 1] > 0) { pickWeapon(i); return; } }
        }
        function shoot() {
          if (!canAct()) return;
          const m = aimOf(state.turn);
          api.move({ a: m.a, p: m.p, w: m.w });
        }
        const angTxt = (a) => (a === 90 ? '90°' : a < 90 ? a + '° →' : '← ' + (180 - a) + '°');
        function syncCtl() {
          const watch = api.replay || (info && info.localSeat === -1);
          panel.hidden = !!watch;
          if (watch) return;
          const on = canAct(), seat = state.turn, o = state.t[seat];
          const m = info && !info.over ? aimOf(seat) : { a: o.a, p: o.p, w: 0 };
          angIn.value = String(180 - m.a); powIn.value = String(m.p);
          angOut.textContent = angTxt(m.a); powOut.textContent = String(m.p);
          angIn.disabled = powIn.disabled = fireBtn.disabled = !on;
          weapBtns.forEach((b, i) => {
            b.setAttribute('aria-pressed', String(m.w === i));
            b.disabled = !on || (i > 0 && !(o.am[i - 1] > 0));
            b.lastChild.textContent = i ? T(`${o.am[i - 1]} left`, `nog ${o.am[i - 1]}`) : '∞';
          });
        }
        ctx.on(angIn, 'input', () => setAim(180 - +angIn.value, null));
        ctx.on(powIn, 'input', () => setAim(null, +powIn.value));

        /* ---------- pointer: drag back like a slingshot ---------- */
        const worldPt = (e) => { const p = cv.pt(e); return { x: p.x / K, y: H - p.y / K }; };
        ctx.on(cv.cv, 'pointerdown', (e) => {
          if (!canAct()) return;
          const p = worldPt(e);
          drag = { sx: p.x, sy: p.y, x: p.x, y: p.y };
          if (cv.cv.setPointerCapture) cv.cv.setPointerCapture(e.pointerId);
          e.preventDefault();
        });
        ctx.on(cv.cv, 'pointermove', (e) => {
          if (!drag) return;
          if (!canAct()) { drag = null; return; }
          const p = worldPt(e);
          drag.x = p.x; drag.y = p.y;
          const dx = drag.sx - p.x, dy = drag.sy - p.y, len = Math.sqrt(dx * dx + dy * dy);
          if (len < 5) return;
          let a = (Math.atan2(dy, dx) * 180) / Math.PI;
          if (a < 0) a = a > -90 ? 0 : 180;
          setAim(a, (len / 115) * 100);
        });
        const up = () => { drag = null; };
        ctx.on(cv.cv, 'pointerup', up);
        ctx.on(cv.cv, 'pointercancel', up);

        /* ---------- keys and controller ---------- */
        ctx.keys((e) => {
          if (!canAct()) return;
          const k = e.key, m = aimOf(state.turn), big = e.shiftKey ? 5 : 1;
          if (k === 'ArrowLeft') setAim(m.a + big, null);
          else if (k === 'ArrowRight') setAim(m.a - big, null);
          else if (k === 'ArrowUp') setAim(null, m.p + big);
          else if (k === 'ArrowDown') setAim(null, m.p - big);
          else if (k === ' ' || k === 'Enter') { if (e.target && e.target.tagName === 'BUTTON') return; shoot(); }
          else if (k === 'w' || k === 'W') cycleWeapon(1);
          else if (k === 'q' || k === 'Q') cycleWeapon(-1);
          else if (k >= '1' && k <= '4') pickWeapon(+k - 1);
          else return;
          e.preventDefault();
        });

        /* ---------- effects ---------- */
        const rnd = (a, b) => a + Math.random() * (b - a); // only for sparks and smoke, never for the game
        function burst(x, y, r, big) {
          const n = reduced() ? 8 : Math.round(16 + r * 0.9);
          parts.push({ k: 'flash', x, y, r, life: 0, max: 0.38 });
          for (let i = 0; i < n; i++) {
            const a = rnd(0, Math.PI * 2), v = rnd(30, 90 + r * 2.2);
            parts.push({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 30, life: 0, max: rnd(0.3, 0.7), s: rnd(1, 2.2), c: ['#FFF3B0', '#F6C343', '#EE8E33', '#D6453D'][i % 4] });
          }
          for (let i = 0; i < n * 0.6; i++) {
            const a = rnd(0.15, Math.PI - 0.15), v = rnd(40, 70 + r * 2);
            parts.push({ k: 'dirt', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: rnd(0.6, 1.1), s: rnd(1.2, 2.6), c: i % 3 ? '#8A5A35' : '#5E3B22' });
          }
          for (let i = 0; i < (reduced() ? 3 : 7 + r / 5); i++) parts.push({ k: 'smoke', x: x + rnd(-r / 2, r / 2), y: y + rnd(-r / 3, r / 3), vx: rnd(-8, 8) + state.wind * 2, vy: rnd(8, 22), life: 0, max: rnd(0.9, 1.6), s: rnd(4, 7 + r / 5) });
          if (!reduced()) shake = Math.min(9, 2 + r * 0.16) * (big ? 1.4 : 1);
          ctx.tone(big ? 58 : 82, big ? 0.55 : 0.38, 'sawtooth', 0.07);
          ctx.timeout(() => ctx.tone(big ? 40 : 52, 0.45, 'square', 0.035), 40);
          ctx.vibrate(big ? 40 : 18);
        }
        function float(x, y, text, col) { floats.push({ x, y, text, col, life: 0 }); }

        /* ---------- playing a shot back: re-fly it from the position before, with the same rules ---------- */
        function animate(from, move, done) {
          const frames = [], evs = [];
          const r = fire(from, move, {
            step(ps) { frames.push(ps.map((p) => (p.on ? [p.x, p.y] : null))); },
            boom(x, y, R, gnew, hits) { evs.push({ at: frames.length, k: 'boom', x, y, r: R, g: gnew, hits }); },
            bounce(x, y) { evs.push({ at: frames.length, k: 'bounce', x, y }); },
          });
          const big = move.w === 1;
          let fi = 0, ei = 0, settle = 0;
          ctx.tone(150, 0.14, 'square', 0.05); ctx.tone(92, 0.22, 'triangle', 0.08);
          // muzzle flash and smoke at the barrel
          const sh = from.t[from.turn], a = move.a, bx = sh.x + Math.cos((a * Math.PI) / 180) * BARREL, by = groundAt(from.g, sh.x) + PIV + Math.sin((a * Math.PI) / 180) * BARREL;
          for (let i = 0; i < 5; i++) parts.push({ k: 'smoke', x: bx, y: by, vx: Math.cos((a * Math.PI) / 180) * rnd(10, 30), vy: Math.sin((a * Math.PI) / 180) * rnd(10, 30), life: 0, max: rnd(0.5, 0.9), s: rnd(2.5, 4.5) });
          parts.push({ k: 'flash', x: bx, y: by, r: 7, life: 0, max: 0.16 });
          hpShown = from.t.map((o) => o.hp);
          firing = { i: from.turn, a: move.a };
          play = {
            tick(dt) {
              const speed = 150 * ctx.tune('speed') * (queue.length ? 2 : 1); // a queue behind it: catch up
              if (fi < frames.length) {
                fi = Math.min(frames.length, fi + dt * speed);
                while (ei < evs.length && evs[ei].at <= fi) {
                  const e = evs[ei++];
                  if (e.k === 'bounce') { ctx.tone(520, 0.06, 'sine', 0.05); parts.push({ k: 'flash', x: e.x, y: e.y, r: 5, life: 0, max: 0.15 }); continue; }
                  terr = e.g;
                  burst(e.x, e.y, e.r, big);
                  e.hits.forEach(([i, d, dir]) => {
                    hpShown[i] = Math.max(0, hpShown[i] - d);
                    const tx = from.t[i].x;
                    float(tx, ty[i] + 30, '−' + d, dir ? '#FFE070' : '#FFFFFF');
                    if (dir) float(tx, ty[i] + 42, T('Direct hit!', 'Voltreffer!'), '#FFE070');
                    if (hpShown[i] <= 0) { burst(tx, ty[i] + 5, 26, true); ctx.timeout(() => ctx.sfx.lose(), 120); }
                    else if (i !== from.turn) ctx.timeout(() => ctx.sfx.good(), 90);
                  });
                }
                const f = frames[Math.max(0, Math.min(frames.length - 1, Math.floor(fi) - 1))];
                proj = f ? f.filter(Boolean) : null;
                if (proj && !reduced()) proj.forEach((p) => { if (Math.random() < 0.7) parts.push({ k: 'trail', x: p[0], y: p[1], vx: 0, vy: 4, life: 0, max: 0.55, s: 1.6 }); });
                return;
              }
              proj = null;
              if (settle === 0) {
                // fall damage once the tanks have landed
                r.ev.falls.forEach(([i, d]) => ctx.timeout(() => { hpShown[i] = Math.max(0, hpShown[i] - d); float(from.t[i].x, ty[i] + 30, '−' + d, '#FFFFFF'); if (hpShown[i] <= 0) burst(from.t[i].x, ty[i] + 5, 26, true); }, 380));
                if (!r.ev.booms.length) ctx.sfx.soft();
              }
              settle += dt;
              const falling = ty.some((y, i) => y > groundAt(terr, from.t[i].x) + 0.3);
              if (settle > (r.ev.falls.length ? 0.85 : 0.45) && !falling) { play = null; firing = null; done(); }
            },
          };
        }
        function next() {
          if (play || !queue.length) return;
          const cur = (job = queue.shift());
          const finish = () => {
            job = null;
            shown = cur.s; state = cur.s; info = cur.info;
            terr = state.g; hpShown = state.t.map((o) => o.hp);
            texts(); syncCtl();
            if (queue.length) next(); else after.forEach((x) => (x.style.visibility = ''));
          };
          if (cur.anim) {
            info = Object.assign({}, cur.info, { myTurn: false }); state = cur.anim.from; syncCtl();
            after.forEach((x) => (x.style.visibility = 'hidden'));
            animate(cur.anim.from, cur.anim.move, finish);
          } else finish();
        }

        /* ---------- status line ---------- */
        function texts() {
          const s = state, ev = s.ev, name = (i) => (players[i] ? players[i].name : '?');
          let parts2 = [];
          if (ev) {
            const kills = ev.kills.filter((i, k, a) => a.indexOf(i) === k);
            const others = new Map();
            ev.hits.concat(ev.falls).forEach(([i, d]) => others.set(i, (others.get(i) || 0) + d));
            if (kills.length) parts2.push(kills.map((i) => T(`${name(i)} is knocked out!`, `${name(i)} is uitgeschakeld!`)).join(' '));
            const by = name(ev.by);
            others.forEach((d, i) => {
              if (kills.includes(i)) return;
              if (i === ev.by) parts2.push(T(`Oops, ${by} hits their own tank (−${d}).`, `Oeps, ${by} raakt de eigen tank (−${d}).`));
              else parts2.push(T(`${by} hits ${name(i)} (−${d}).`, `${by} raakt ${name(i)} (−${d}).`));
            });
            if (ev.direct && !kills.length) parts2.unshift(T('Direct hit!', 'Voltreffer!'));
            if (!parts2.length) parts2.push(ev.out && !ev.booms.length ? T(`${by} shoots out of the field.`, `${by} schiet buiten het veld.`) : T(`${by} misses.`, `${by} schiet mis.`));
          }
          if (info && !info.over && canAct()) {
            if (!ev) parts2 = [T('Drag back on the field to aim, like a slingshot. Then fire!', 'Trek terug op het veld om te richten, als een katapult. Vuur dan!')];
            else if (s.ply >= (CAP - 1) * s.t.length) parts2.push(T('Last round: the healthiest tank wins.', 'Laatste ronde: de sterkste tank wint.'));
          }
          const t = parts2.join(' ');
          if (t !== lastMsg) { msg.textContent = t; lastMsg = t; }
        }

        /* ---------- drawing ---------- */
        const Y = (y) => H - y;
        const textScale = () => Math.max(1, 520 / (cv.cv.clientWidth || CW));
        function drawSky() {
          const sky = g.createLinearGradient(0, 0, 0, H);
          sky.addColorStop(0, '#7DB8E8'); sky.addColorStop(0.65, '#BFE0F2'); sky.addColorStop(1, '#F7E3B8');
          g.fillStyle = sky; g.fillRect(-20, -20, W + 40, H + 40);
          g.fillStyle = 'rgba(255,240,190,.55)'; g.beginPath(); g.arc(396, 62, 26, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#FFE9A6'; g.beginPath(); g.arc(396, 62, 17, 0, Math.PI * 2); g.fill();
          // clouds drift with the wind
          for (let i = 0; i < 4; i++) {
            const base = [40, 170, 300, 420][i], cy = [48, 82, 36, 96][i], sz = [1, 0.8, 1.15, 0.7][i];
            const x = ((base + time * (state.wind * 3.2 + 1.5) * (0.6 + i * 0.15)) % (W + 120) + W + 120) % (W + 120) - 60;
            g.fillStyle = 'rgba(255,255,255,.85)';
            g.beginPath();
            g.ellipse(x, cy, 22 * sz, 8 * sz, 0, 0, Math.PI * 2); g.ellipse(x - 13 * sz, cy + 2, 12 * sz, 6 * sz, 0, 0, Math.PI * 2); g.ellipse(x + 10 * sz, cy - 4 * sz, 12 * sz, 8 * sz, 0, 0, Math.PI * 2);
            g.fill();
          }
          [['#A9CBB8', FAR[0]], ['#8DB79F', FAR[1]]].forEach(([c, ys]) => {
            g.fillStyle = c; g.beginPath(); g.moveTo(0, H);
            ys.forEach((y, i) => g.lineTo((i / 60) * W, y));
            g.lineTo(W, H); g.closePath(); g.fill();
          });
        }
        function drawGround() {
          g.beginPath(); g.moveTo(-10, H + 10); g.lineTo(-10, Y(terr[0]));
          for (let c = 0; c < COLS; c++) g.lineTo(c * STEP, Y(terr[c]));
          g.lineTo(W + 10, Y(terr[COLS - 1])); g.lineTo(W + 10, H + 10); g.closePath();
          const dirt = g.createLinearGradient(0, H - 230, 0, H);
          dirt.addColorStop(0, '#C08A55'); dirt.addColorStop(1, '#6E4526');
          g.fillStyle = dirt; g.fill();
          g.save(); g.clip();
          g.fillStyle = 'rgba(60,35,18,.28)';
          STONES.forEach(([x, y, r]) => { if (y < groundAt(terr, x) - 4) { g.beginPath(); g.ellipse(x, Y(y), r * 1.5, r, 0, 0, Math.PI * 2); g.fill(); } });
          g.fillStyle = '#4A2F1B'; g.fillRect(-10, Y(FLOOR + 2), W + 20, 20);
          g.restore();
          // the edge: ink first, then grass where the ground is untouched and scorched earth in the craters
          g.lineJoin = 'round'; g.lineCap = 'round';
          g.strokeStyle = INK; g.lineWidth = 3.6;
          g.beginPath(); for (let c = 0; c < COLS; c++) (c ? g.lineTo : g.moveTo).call(g, c * STEP, Y(terr[c])); g.stroke();
          for (const [col, test] of [['#6BBF5E', true], ['#5A3A24', false]]) {
            g.strokeStyle = col; g.lineWidth = 2;
            g.beginPath();
            for (let c = 0; c < COLS - 1; c++) {
              const ok = terr[c] >= g0[c] - 1 && terr[c + 1] >= g0[c + 1] - 1;
              if (ok !== test) continue;
              g.moveTo(c * STEP, Y(terr[c])); g.lineTo((c + 1) * STEP, Y(terr[c + 1]));
            }
            g.stroke();
          }
        }
        function symbol(kind, x, y, r) {
          g.beginPath();
          if (kind === 'circle') g.arc(x, y, r, 0, Math.PI * 2);
          else if (kind === 'tri') { g.moveTo(x, y - r * 1.1); g.lineTo(x + r, y + r * 0.8); g.lineTo(x - r, y + r * 0.8); g.closePath(); }
          else if (kind === 'square') g.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
          else { g.moveTo(x, y - r * 1.15); g.lineTo(x + r, y); g.lineTo(x, y + r * 1.15); g.lineTo(x - r, y); g.closePath(); }
          g.fill();
        }
        /** Tanks are drawn a little bigger on a small screen, so they stay easy to see. */
        const tankScale = () => Math.min(1.3, Math.max(1, textScale() * 0.8));
        function drawTank(i) {
          const o = state.t[i], x = o.x, yg = ty[i], dead = hpShown[i] <= 0, ts = tankScale();
          const col = dead ? '#5C5762' : (players[i] && players[i].color) || '#D6453D';
          const sl = (groundAt(terr, x + 7) - groundAt(terr, x - 7)) / 14;
          // barrel (absolute angle, so drawn before the body turns with the slope)
          if (!dead) {
            const deg = firing && firing.i === i ? firing.a : canAct() && i === state.turn ? aimOf(i).a : o.a;
            const a = (deg * Math.PI) / 180, px = x, py = Y(yg + PIV * ts);
            const ex = px + Math.cos(a) * BARREL * ts, ey = py - Math.sin(a) * BARREL * ts;
            g.lineCap = 'round';
            g.strokeStyle = INK; g.lineWidth = 4.6 * ts; g.beginPath(); g.moveTo(px, py); g.lineTo(ex, ey); g.stroke();
            g.strokeStyle = '#A8A3AF'; g.lineWidth = 2.2 * ts; g.beginPath(); g.moveTo(px, py); g.lineTo(ex, ey); g.stroke();
          }
          g.save();
          g.translate(x, Y(yg));
          g.rotate(-Math.atan(sl));
          g.scale(ts, ts);
          g.lineJoin = 'round'; g.lineWidth = 1.3; g.strokeStyle = INK;
          // tracks
          g.fillStyle = '#3B3742'; g.beginPath(); g.roundRect(-10.5, -5.2, 21, 5.6, 2.8); g.fill(); g.stroke();
          g.fillStyle = '#9A95A3'; for (let k = -7; k <= 7; k += 4.67) { g.beginPath(); g.arc(k, -2.4, 1.2, 0, Math.PI * 2); g.fill(); }
          // the hull: a different shape per player, so it never depends on colour alone
          g.fillStyle = col; g.beginPath();
          const shape = i % 4;
          if (shape === 0) { g.moveTo(-9, -5); g.lineTo(-6, -10); g.lineTo(6, -10); g.lineTo(9, -5); }
          else if (shape === 1) { g.rect(-8.5, -10.5, 17, 5.5); }
          else if (shape === 2) { g.moveTo(-9.5, -5); g.lineTo(-4, -11); g.lineTo(4.5, -10); g.lineTo(9.5, -5); }
          else { g.moveTo(-9, -5); g.lineTo(-7.5, -9); g.lineTo(-3, -11); g.lineTo(3, -11); g.lineTo(7.5, -9); g.lineTo(9, -5); }
          g.closePath(); g.fill(); g.stroke();
          // turret
          g.beginPath();
          if (shape === 1 || shape === 3) g.rect(-3.6, -13.6, 7.2, 3.6); else g.arc(0, -10, 3.8, Math.PI, 0);
          g.fill(); g.stroke();
          g.fillStyle = dead ? '#2F2B34' : 'rgba(255,255,255,.92)';
          symbol(SYM[shape], 0, -7.4, 1.7);
          if (!dead) { g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-5.5, -9); g.lineTo(-2, -9); g.stroke(); }
          g.restore();
          if (dead && !reduced() && Math.random() < 0.06) parts.push({ k: 'smoke', x: x + rnd(-3, 3), y: yg + 8, vx: state.wind * 2, vy: rnd(10, 18), life: 0, max: 1.4, s: rnd(2.5, 4) });
        }
        function drawTags() {
          const fs = textScale(), ts = tankScale();
          g.font = `650 ${(6.4 * fs).toFixed(1)}px system-ui, sans-serif`;
          state.t.forEach((o, i) => {
            const nm = players[i] ? players[i].name : '';
            const label = (nm.length > 11 ? nm.slice(0, 10) + '…' : nm) + ' ' + Math.max(0, hpShown[i]);
            const half = g.measureText(label).width / 2 + 2;
            const x = Math.max(half, Math.min(W - half, o.x)), yb = Y(ty[i] + 17 * ts + 3);
            const frac = Math.max(0, hpShown[i]) / tn(state, 'hp');
            const bw = 22 * Math.min(fs, 1.5), bh = 3.2 * Math.min(fs, 1.5);
            g.fillStyle = 'rgba(35,31,42,.75)'; g.beginPath(); g.roundRect(x - bw / 2 - 1, yb - 1, bw + 2, bh + 2, 2); g.fill();
            g.fillStyle = frac > 0.5 ? '#5DBB63' : frac > 0.25 ? '#F2C641' : '#E5534B';
            if (frac > 0) { g.beginPath(); g.roundRect(x - bw / 2, yb, bw * frac, bh, 1.5); g.fill(); }
            g.textAlign = 'center'; g.textBaseline = 'bottom';
            g.lineWidth = 2.4; g.strokeStyle = 'rgba(35,31,42,.8)'; g.strokeText(label, x, yb - 1.5);
            g.fillStyle = hpShown[i] > 0 ? '#FFFFFF' : 'rgba(255,255,255,.55)'; g.fillText(label, x, yb - 1.5);
            // whose turn: a bouncing arrow
            if (!busy() && info && !info.over && i === state.turn) {
              const bob = reduced() ? 0 : Math.sin(time * 5) * 1.6, ay = yb - 9 * fs - 6 + bob;
              g.fillStyle = (players[i] && players[i].color) || '#fff'; g.strokeStyle = INK; g.lineWidth = 1.2;
              g.beginPath(); g.moveTo(x - 4, ay - 4); g.lineTo(x + 4, ay - 4); g.lineTo(x, ay + 1.5); g.closePath(); g.fill(); g.stroke();
            }
          });
        }
        function drawWind() {
          const fs = Math.min(textScale(), 1.8), w = state.wind, cx = W / 2, cy = 13 * fs;
          const txt = w ? T(`Wind ${Math.abs(w)}`, `Wind ${Math.abs(w)}`) : T('No wind', 'Windstil');
          g.font = `700 ${(7 * fs).toFixed(1)}px system-ui, sans-serif`;
          const tw = g.measureText(txt).width, al = w ? (8 + Math.abs(w) * 1.6) * fs : 0, bw = tw + al + 14 * fs;
          g.fillStyle = 'rgba(255,255,255,.82)'; g.strokeStyle = INK; g.lineWidth = 1.2;
          g.beginPath(); g.roundRect(cx - bw / 2, cy - 7 * fs, bw, 14 * fs, 7 * fs); g.fill(); g.stroke();
          g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'middle';
          const tx = cx - bw / 2 + 7 * fs + (w < 0 ? al + 3 * fs : 0);
          g.fillText(txt, tx, cy + 0.5);
          if (w) {
            const x0 = w > 0 ? tx + tw + 4 * fs : cx - bw / 2 + 6 * fs, x1 = x0 + al - 4 * fs, dir = w > 0 ? 1 : -1;
            const a0 = dir > 0 ? x0 : x1, a1 = dir > 0 ? x1 : x0;
            g.strokeStyle = '#3A78C9'; g.lineWidth = 1.8 * fs; g.lineCap = 'round';
            g.beginPath(); g.moveTo(a0, cy); g.lineTo(a1, cy); g.moveTo(a1 - dir * 3 * fs, cy - 3 * fs); g.lineTo(a1, cy); g.lineTo(a1 - dir * 3 * fs, cy + 3 * fs); g.stroke();
          }
        }
        function drawAim() {
          if (!canAct()) return;
          const i = state.turn, o = state.t[i], m = aimOf(i);
          const a = (m.a * Math.PI) / 180, v = (m.p / 100) * VMAX, grav = G0 * tn(state, 'grav');
          let x = o.x + Math.cos(a) * BARREL, y = ty[i] + PIV + Math.sin(a) * BARREL, vx = Math.cos(a) * v, vy = Math.sin(a) * v;
          g.fillStyle = 'rgba(255,255,255,.9)';
          for (let k = 1; k <= 54; k++) {
            vy -= grav; x += vx; y += vy;
            if (y < groundAt(terr, x) || x < 0 || x > W) break;
            if (k % 4 === 0) { g.globalAlpha = 1 - k / 60; g.beginPath(); g.arc(x, Y(y), 1.5, 0, Math.PI * 2); g.fill(); }
          }
          g.globalAlpha = 1;
          if (drag) {
            g.strokeStyle = 'rgba(35,31,42,.55)'; g.lineWidth = 1.5; g.setLineDash([3, 3]);
            g.beginPath(); g.moveTo(drag.sx, Y(drag.sy)); g.lineTo(drag.x, Y(drag.y)); g.stroke(); g.setLineDash([]);
            g.fillStyle = 'rgba(255,255,255,.9)'; g.strokeStyle = INK; g.lineWidth = 1.2;
            g.beginPath(); g.arc(drag.sx, Y(drag.sy), 3, 0, Math.PI * 2); g.fill(); g.stroke();
            g.beginPath(); g.arc(drag.x, Y(drag.y), 4.5, 0, Math.PI * 2); g.fill(); g.stroke();
          }
        }
        function drawShells() {
          if (!proj) return;
          proj.forEach(([x, y]) => {
            if (y > H - 2) {
              // above the screen: a marker shows where it is
              const mx = Math.max(6, Math.min(W - 6, x));
              g.fillStyle = INK; g.beginPath(); g.moveTo(mx, 3); g.lineTo(mx - 4, 10); g.lineTo(mx + 4, 10); g.closePath(); g.fill();
              return;
            }
            g.fillStyle = 'rgba(255,220,120,.45)'; g.beginPath(); g.arc(x, Y(y), 4.2, 0, Math.PI * 2); g.fill();
            g.fillStyle = INK; g.beginPath(); g.arc(x, Y(y), 2.4, 0, Math.PI * 2); g.fill();
            g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(x - 0.8, Y(y) - 0.8, 0.8, 0, Math.PI * 2); g.fill();
          });
        }
        function drawParts(dt) {
          for (let i = parts.length - 1; i >= 0; i--) {
            const p = parts[i];
            p.life += dt;
            if (p.life >= p.max) { parts.splice(i, 1); continue; }
            const f = p.life / p.max;
            if (p.k === 'flash') {
              const r = p.r * (0.5 + f * 0.9), gr = g.createRadialGradient(p.x, Y(p.y), 0, p.x, Y(p.y), r);
              gr.addColorStop(0, `rgba(255,255,235,${1 - f})`); gr.addColorStop(0.45, `rgba(255,200,80,${0.85 * (1 - f)})`); gr.addColorStop(1, 'rgba(230,90,40,0)');
              g.fillStyle = gr; g.beginPath(); g.arc(p.x, Y(p.y), r, 0, Math.PI * 2); g.fill();
              continue;
            }
            if (p.k === 'spark' || p.k === 'dirt') p.vy -= (p.k === 'dirt' ? 220 : 120) * dt;
            p.x += p.vx * dt; p.y += p.vy * dt;
            if (p.k === 'dirt' && p.y < groundAt(terr, p.x)) { p.y = groundAt(terr, p.x); p.vx *= 0.5; p.vy = 0; }
            if (p.k === 'smoke' || p.k === 'trail') {
              g.fillStyle = p.k === 'trail' ? `rgba(240,240,240,${0.55 * (1 - f)})` : `rgba(90,85,95,${0.5 * (1 - f)})`;
              g.beginPath(); g.arc(p.x, Y(p.y), p.s * (1 + f * 1.6), 0, Math.PI * 2); g.fill();
            } else {
              g.globalAlpha = 1 - f * 0.6; g.fillStyle = p.c;
              g.fillRect(p.x - p.s / 2, Y(p.y) - p.s / 2, p.s, p.s);
              g.globalAlpha = 1;
            }
          }
          const fs = textScale();
          for (let i = floats.length - 1; i >= 0; i--) {
            const f = floats[i];
            f.life += dt;
            if (f.life > 1.3) { floats.splice(i, 1); continue; }
            const yy = Y(f.y + f.life * 16);
            g.globalAlpha = Math.min(1, 2.6 - f.life * 2);
            g.font = `800 ${(8.5 * fs).toFixed(1)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.lineWidth = 3; g.strokeStyle = INK; g.strokeText(f.text, f.x, yy);
            g.fillStyle = f.col; g.fillText(f.text, f.x, yy);
            g.globalAlpha = 1;
          }
        }
        function frame(dt) {
          time += dt;
          if (play) play.tick(dt);
          // tanks drop onto the ground below them
          state.t.forEach((o, i) => {
            const target = groundAt(terr, o.x);
            if (ty[i] <= target + 0.01) { ty[i] = target; tvy[i] = 0; return; }
            tvy[i] += 260 * dt; ty[i] = Math.max(target, ty[i] - tvy[i] * dt);
            if (ty[i] === target) { tvy[i] = 0; if (!reduced()) for (let k = 0; k < 6; k++) parts.push({ k: 'smoke', x: o.x + rnd(-10, 10), y: target + 1, vx: rnd(-14, 14), vy: rnd(2, 8), life: 0, max: 0.7, s: rnd(1.5, 3) }); }
          });
          g.save();
          if (shake > 0.05) { g.translate(rnd(-shake, shake) * K, rnd(-shake, shake) * K); shake *= 0.02 ** dt; } else shake = 0;
          g.scale(K, K);
          drawSky();
          drawGround();
          state.t.forEach((_, i) => drawTank(i));
          drawAim();
          drawShells();
          drawParts(dt);
          drawTags();
          drawWind();
          g.restore();
        }
        ctx.loop((dt) => frame(dt));

        function syncNow(s) {
          terr = s.g; hpShown = s.t.map((o) => o.hp);
          ty = s.t.map((o) => groundAt(s.g, o.x)); tvy = s.t.map(() => 0);
          proj = null; parts.length = 0; floats.length = 0;
        }

        return {
          render(s, inf) {
            if (inf.over) final = { s, info: inf };
            // the shot still flying counts: otherwise a second render of the same state would fire it again
            const prev = queue.length ? queue[queue.length - 1].s : job ? job.s : shown;
            if (prev && s !== prev && inf.last && s.ply === prev.ply + 1) queue.push({ s, info: inf, anim: { from: prev, move: inf.last } });
            else if (prev && s === prev) {
              if (queue.length) queue[queue.length - 1].info = inf;
              else if (job) job.info = inf;
              else { info = inf; texts(); syncCtl(); }
              return;
            } else {
              // a jump (Undo, a replay scrubbed back, catching up): draw the position as it is
              play = null; firing = null; job = null; queue = []; syncNow(s);
              queue.push({ s, info: inf });
            }
            next();
          },
        };
      },
    },
  });

  /* Pass extra facts to the end screen (levels and achievements read them as data), and wait with it until the
     last shot has landed. */
  const mount0 = game.mount;
  game.mount = function (root, ctx) {
    const c = Object.create(ctx);
    pendingFinish = null; curView = null;
    c.finish = (o) => {
      const go = () => { pendingFinish = null; return ctx.finish(Object.assign({}, o, { data: Object.assign({}, o && o.data, collect()) })); };
      if (!curView || !curView.busy()) return go();
      pendingFinish = go;
      const t0 = performance.now();
      const wait = () => { if (pendingFinish !== go) return; if (curView && curView.busy() && performance.now() - t0 < 12000) ctx.timeout(wait, 120); else go(); };
      ctx.timeout(wait, 120);
    };
    return mount0.call(this, root, c);
  };
})();
