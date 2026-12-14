/* Cloud Jumper: Pip, a little frog with a balloon, bounces up from cloud to cloud on its own. Steer left and right
   (the sky wraps around at the edges), grab stars, ride springs and rainbow rockets, and keep clear of thunderclouds
   and buzzing bees (or stomp a bee from above). The view only moves up: fall below it and the climb is over.
   The sky is generated row by row from one seed (ctx.rng), and everything that moves runs on the play clock, so daily
   challenges, duels and levels share one sky. Every row has one "path" cloud that is always within reach of the one
   below it (see makeSky), whatever the gravity and jump power in the Sandbox. */
(function (App) {
  'use strict';
  const T = App.T;
  const css = `
  .cj-wrap { max-width: min(420px, calc((100vh - 250px) * 360 / 560 + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px; background: var(--p-wood); box-shadow: 0 4px 0 var(--cj-sh); --cj-sh: var(--ill-shadow); cursor: pointer; user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .cj-wrap { --cj-sh: rgba(0, 0, 0, .6); }
  .cj-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .cj-wrap .overlay { inset: 8px; border-radius: 10px; background: rgba(35, 31, 42, .22); backdrop-filter: none; }
  .cj-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; max-width: 80%; text-align: center; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; }
  .cj-wrap .overlay p { color: #5b5560; }
  .cj-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;
  const W = 360, H = 560, PR = 13, VX = 300, ACC = 3000, MAXFALL = 1300, STEP = 1 / 120;
  const SPRING = 1.6, BOOST_T = 1.5, BOOST_V = 950, PW = 66;
  const GRAV = 1500, JUMP = 760;
  const INK = '#231F2A';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrapX = (x) => ((x % W) + W) % W;
  /** Shortest horizontal distance from a to b on the wrapping sky (signed). */
  const wdx = (a, b) => { let d = wrapX(b - a); if (d > W / 2) d -= W; return d; };

  /* Sandbox values (docs/game-contract.md). Gravity and jump power shape the sky (how far apart the clouds may be), so
     they start a new round; the generator reads them through phys(). At the weakest jump (600 at 2200) Pip still
     rises 82 px, and the rows then stay within 65 px. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'grav', name: T('Gravity', 'Zwaartekracht'), min: 900, max: 2200, step: 50, def: GRAV, restart: true, fmt: pct(GRAV) },
    { key: 'jump', name: T('Jump power', 'Springkracht'), desc: T('How hard a cloud bounces Pip up.', 'Hoe hard een wolk Pip omhoog laat stuiteren.'), min: 600, max: 950, step: 10, def: JUMP, restart: true, fmt: pct(JUMP) },
    { key: 'width', name: T('Cloud width', 'Breedte wolken'), min: 0.7, max: 1.4, step: 0.05, def: 1, restart: true, fmt: pct(1) },
    { key: 'haz', name: T('Hazards', 'Gevaren'), desc: T('How many thunderclouds and bees.', 'Hoeveel onweerswolken en bijen.'), min: 0, max: 2, step: 0.1, def: 1, restart: true, fmt: pct(1) },
    { key: 'steer', name: T('Steering sensitivity', 'Stuurgevoeligheid'), desc: T('How quickly Pip answers the keys or your finger.', 'Hoe snel Pip reageert op de toetsen of je vinger.'), min: 0.5, max: 2, step: 0.05, def: 1, feel: true, fmt: pct(1) },
    { key: 'tilt', name: T('Tilt sensitivity', 'Kantelgevoeligheid'), desc: T('How far you tilt the phone to steer.', 'Hoe ver je de telefoon kantelt om te sturen.'), min: 0.5, max: 2, step: 0.05, def: 1, feel: true, fmt: pct(1) },
  ];

  /* ---------- physics and the sky generator ---------- */
  /** What a bounce can do at this gravity and jump power: how high Pip rises, how long it is in the air to land dy
      higher, and how far sideways the generator may put the next path cloud (70% of flat-out steering). */
  function phys(grav, jump) {
    const rise = (jump * jump) / (2 * grav);
    const air = (dy) => { const d = jump * jump - 2 * grav * dy; return d < 0 ? 0 : (jump + Math.sqrt(d)) / grav; };
    return { grav, jump, rise, safe: rise * 0.8, air, reach: (dy) => 0.7 * VX * air(dy) };
  }
  /** Solo: what comes in at which height (metres). */
  const SOLO_MIX = { n: 0, s: 0, m: 40, b: 80, r: 150, t: 180, v: 240, c: 320 };
  const mixOf = (letters) => { const o = {}; for (const k of letters) o[k] = 0; return o; };

  /** The sky for one seed. o: { grav, jump, width, haz, f0, ramp, mix: { kind: from metres }, star }.
      Kinds: g ground, n normal, m moving, b breaking (no bounce), v vanishing (one bounce), s spring; hazards t
      thundercloud, c bee; rockets; stars. World y grows upward, 10 px is a metre. */
  function makeSky(seed, o) {
    const rnd = App.makeRng(seed).next;
    const P = phys(o.grav, o.jump);
    const plats = [], hazards = [], stars = [], rockets = [], path = [];
    let y = 0, row = 0;
    const ground = { k: 'g', x: W / 2, y: 0, w: W * 2, amp: 0, sp: 0, ph: 0, row: 0 };
    plats.push(ground); path.push(ground);
    const on = (k, yy) => o.mix[k] != null && yy / 10 >= o.mix[k];
    const diffAt = (yy) => clamp(o.f0 + yy / 10 / o.ramp, 0, 1);
    function pick(weights) {
      let r = rnd() * weights.reduce((a, w) => a + w[1], 0);
      for (const [k, w] of weights) { if ((r -= w) < 0) return k; }
      return weights[0][0];
    }
    function clearOf(x, yy, half, amp, list, pad) {
      return list.every((p) => Math.abs(p.y - yy) > 30 || Math.abs(wdx(p.x, x)) >= half + p.w / 2 + amp + p.amp + pad);
    }
    function genRow() {
      const f = diffAt(y);
      const hi = Math.min(P.safe, 62 + f * 100), lo = Math.min(hi * 0.75, 32 + f * 48);
      const gap = lo + rnd() * (hi - lo), ny = y + gap;
      const prev = path[path.length - 1];
      row++;
      // the path cloud: always within reach of the one below (also when either of them moves)
      let k = pick([['n', 1], ['s', on('s', ny) ? 0.06 : 0], ['v', on('v', ny) ? 0.06 + 0.12 * f : 0], ['m', on('m', ny) ? 0.12 + 0.2 * f : 0]]);
      let amp = k === 'm' ? 25 + rnd() * (30 + 30 * f) : 0;
      const room = P.reach(gap) - (prev.k === 'g' ? 0 : prev.amp);
      amp = Math.min(amp, Math.max(0, room * 0.5));
      if (k === 'm' && amp < 12) { k = 'n'; amp = 0; }
      const span = Math.min(W / 2, room - amp);
      const x = prev.k === 'g' ? 60 + rnd() * (W - 120) : wrapX(prev.x + (rnd() * 2 - 1) * span);
      const w = PW * o.width * (k === 's' ? 1 : 1 - 0.25 * f);
      const pl = { k, x, y: ny, w, amp, sp: 0.7 + rnd() * 0.9, ph: rnd() * TAU, row };
      plats.push(pl); path.push(pl);
      const near = plats.slice(-8);
      // a rainbow rocket on a still cloud now and then
      if (k === 'n' && on('r', ny) && rnd() < 0.02) rockets.push({ x, y: ny + 22, got: false });
      // a star above the path cloud, within a bounce
      else if (rnd() < o.star) stars.push({ x: wrapX(x + (rnd() * 2 - 1) * 18), y: ny + 34 + rnd() * Math.min(70, P.rise * 0.45), got: false });
      // extra clouds beside it: decoys that crumble, more to land on, some that move or vanish
      let extra = rnd() < 0.8 - 0.5 * f ? 1 : 0;
      if (rnd() < 0.3 - 0.25 * f) extra++;
      for (let e = 0; e < extra; e++) {
        const ek = pick([['n', 0.4], ['b', on('b', ny) ? 0.45 : 0], ['m', on('m', ny) ? 0.2 : 0], ['v', on('v', ny) ? 0.15 : 0]]);
        const eamp = ek === 'm' ? 20 + rnd() * 30 : 0, ew = PW * o.width * (1 - 0.2 * f);
        for (let tries = 0; tries < 6; tries++) {
          const ex = rnd() * W, ey = ny + (rnd() * 2 - 1) * Math.min(14, gap * 0.25);
          if (!clearOf(ex, ey, ew / 2, eamp, near, 10)) continue;
          const ep = { k: ek, x: ex, y: ey, w: ew, amp: eamp, sp: 0.6 + rnd() * 0.9, ph: rnd() * TAU, row };
          plats.push(ep); near.push(ep);
          break;
        }
      }
      // hazards between this row and the one below: far from the path clouds around them, so the way up stays open
      if (gap > 55 && path.length > 2) {
        const hz = pick([['-', 1], ['t', on('t', ny) ? o.haz * (0.05 + 0.12 * f) : 0], ['c', on('c', ny) ? o.haz * (0.04 + 0.1 * f) : 0]]);
        if (hz !== '-') {
          const hy = y + gap * 0.5, hw = hz === 't' ? 74 : 26, hamp = hz === 'c' ? 20 + rnd() * 25 : 0;
          const around = path.slice(-3);
          for (let tries = 0; tries < 8; tries++) {
            const hx = rnd() * W;
            if (!around.every((p) => Math.abs(wdx(p.x, hx)) >= hw / 2 + PR + 60 + (p.k === 'g' ? 0 : p.amp) + hamp)) continue;
            if (!clearOf(hx, hy, hw / 2, hamp, near, 8)) continue;
            if (stars.some((s) => Math.abs(s.y - hy) < 40 && Math.abs(wdx(s.x, hx)) < hw / 2 + hamp + 20)) continue;
            hazards.push({ k: hz, x: hx, y: hy, w: hw, amp: hamp, sp: 1 + rnd() * 1.2, ph: rnd() * TAU, dead: false, fall: 0 });
            break;
          }
        }
      }
      y = ny;
    }
    return { plats, hazards, stars, rockets, path, P, ensure(top) { while (y < top) genRow(); }, get top() { return y; } };
  }

  /* ---------- levels: three worlds of ten, then endless ----------
     Options: goal (metres), need (stars), mix (the kinds in the sky), haz (how many hazards), f0 (how spread out the
     clouds are from the start) and zone (which sky you start in). */
  const WORLDS = [[T('Meadow Hop', 'Weidesprongen'), 1], [T('Sunset Sky', 'Avondrood'), 11], [T('Starry Space', 'Sterrenruimte'), 21]];
  function cjOptions(n) {
    const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
    if (w === 0) return {
      goal: 100 + i * 25, need: [0, 0, 0, 3, 0, 4, 0, 5, 0, 7][i],
      mix: ['n', 'ns', 'nsm', 'nm', 'nsmb', 'nmb', 'nsmbc', 'nsmbv', 'nsmbvr', 'nsmbvc'][i],
      haz: i >= 6 ? 0.6 : 0, f0: +(i * 0.03).toFixed(2), zone: 0,
    };
    if (w === 1) return {
      goal: 250 + i * 30, need: [0, 3, 0, 5, 4, 0, 6, 5, 8, 10][i],
      mix: ['nsmb', 'nsmbt', 'nmbvt', 'nsmbvr', 'nsmbvtr', 'nsmbvc', 'nsmbvtc', 'nmbvtcr', 'nsmbvtcr', 'nsmbvtcr'][i],
      haz: +(0.7 + i * 0.06).toFixed(2), f0: +(0.25 + i * 0.03).toFixed(2), zone: 1,
    };
    return {
      goal: 400 + i * 40, need: [0, 4, 6, 0, 8, 6, 10, 0, 10, 12][i],
      mix: ['nmbvtc', 'nsmbvtcr', 'nmbvc', 'nsbvtr', 'nsmbvtcr', 'nmvtc', 'nsmbvtcr', 'nbvtc', 'nsmbvtcr', 'nsmbvtcr'][i],
      haz: +(1 + i * 0.06).toFixed(2), f0: +(0.5 + i * 0.04).toFixed(2), zone: 2,
    };
  }
  function cjEndless(k) {
    const G = App.levels;
    return {
      goal: Math.round(G.grow(k, 600, 2400, 30) / 10) * 10, need: Math.round(G.grow(k, 6, 26, 30)), mix: 'nsmbvtcr',
      haz: +G.grow(k, 1.1, 1.8, 30).toFixed(2), f0: +G.grow(k, 0.6, 0.95, 30).toFixed(2), zone: G.cycle(k, [2, 0, 1]),
    };
  }
  function cjLevel(n, k) {
    const o = k ? cjEndless(k) : cjOptions(n);
    const two = o.need + 2, three = o.need + 4;
    return {
      options: o,
      goal: o.need ? T(`Climb ${o.goal} m and collect ${o.need} stars`, `Klim ${o.goal} m en verzamel ${o.need} sterren`) : T(`Climb ${o.goal} m`, `Klim ${o.goal} m`),
      stars: (r) => (!r.win ? 0 : r.data && r.data.stars >= three ? 3 : r.data && r.data.stars >= two ? 2 : 1),
      starsText: T(`Stars: 2★ with ${two} stars, 3★ with ${three}`, `Sterren: 2★ met ${two} sterren, 3★ met ${three}`),
    };
  }

  /* ---------- drawing ---------- */
  function lerpCol(a, b, k) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const ch = (s) => Math.round(((pa >> s) & 255) + (((pb >> s) & 255) - ((pa >> s) & 255)) * k);
    return 'rgb(' + ch(16) + ',' + ch(8) + ',' + ch(0) + ')';
  }
  const SKY = [[0, '#8FCBEA', '#DDF0F5'], [260, '#8FCBEA', '#DDF0F5'], [400, '#E98A6B', '#F9D88B'], [560, '#5B3F86', '#E07A6A'], [760, '#141432', '#3B2D6B']];
  function skyAt(m) {
    for (let i = 1; i < SKY.length; i++) {
      if (m < SKY[i][0]) { const a = SKY[i - 1], b = SKY[i], k = (m - a[0]) / (b[0] - a[0]); return [lerpCol(a[1], b[1], k), lerpCol(a[2], b[2], k)]; }
    }
    const l = SKY[SKY.length - 1]; return [l[1], l[2]];
  }
  /** A puffy cloud whose landing top is at (x, y) on the canvas: ink outline first, then the fill on top. */
  function cloudShape(g, x, y, w) {
    const r1 = Math.min(12, w * 0.2), r2 = Math.min(15, w * 0.25), r3 = Math.min(10, w * 0.16);
    g.beginPath();
    g.roundRect(x - w / 2, y - 2, w, 15, 7.5);
    g.moveTo(x - w * 0.2 + r1, y + 2); g.arc(x - w * 0.2, y + 2, r1, 0, TAU);
    g.moveTo(x + w * 0.08 + r2, y + 3); g.arc(x + w * 0.08, y + 3, r2, 0, TAU);
    g.moveTo(x + w * 0.32 + r3, y + 4); g.arc(x + w * 0.32, y + 4, r3, 0, TAU);
  }
  function drawCloud(g, x, y, w, fill, shade, opts) {
    opts = opts || {};
    g.save();
    if (opts.alpha != null) g.globalAlpha = opts.alpha;
    g.lineJoin = 'round';
    cloudShape(g, x, y + 3, w); g.fillStyle = shade; g.fill(); // thickness edge
    cloudShape(g, x, y, w);
    if (opts.dash) { g.setLineDash([5, 4]); g.lineWidth = 2; g.strokeStyle = INK; g.stroke(); g.setLineDash([]); }
    else { g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); }
    g.fillStyle = fill; g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(x - w * 0.22, y - 2, Math.min(5, w * 0.08), 2.2, -0.3, 0, TAU); g.fill();
    g.restore();
  }
  function starPath(g, cx, cy, r, rot) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; g.lineTo(cx + q * Math.cos(a), cy + q * Math.sin(a)); }
    g.closePath();
  }
  function drawStar(g, x, y, rot) { starPath(g, x, y, 11, rot); g.fillStyle = '#F2C641'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); }
  function drawFrog(g, x, y, face, vy, squash, hurt, boost, t) {
    g.save();
    g.translate(x, y);
    g.lineWidth = 2; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round';
    // the balloon on its string, leaning back
    const sway = Math.sin(t * 3) * 2;
    g.beginPath(); g.moveTo(face * -2, -10); g.quadraticCurveTo(face * -10 + sway, -24, face * -8 + sway, -36); g.stroke();
    g.fillStyle = hurt ? '#9A95A0' : '#D6453D'; g.beginPath(); g.ellipse(face * -8 + sway, -45, 8, 10, face * -0.15, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(face * -8 + sway - 2, -34); g.lineTo(face * -8 + sway + 2, -34); g.lineTo(face * -8 + sway, -36.5); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(face * -8 + sway - 3, -48, 2, 3.2, -0.4, 0, TAU); g.fill();
    if (boost) {
      // the rainbow rocket under Pip
      const cols = ['#D6453D', '#EE8E33', '#F2C641', '#4E9F5E', '#3A78C9', '#7B5CC8'];
      cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(-9 + i * 3, 10, 3, 14 + ((i + Math.floor(t * 20)) % 3) * 4); });
      g.strokeRect(-9, 10, 18, 6);
    }
    g.scale(1 + squash * 0.25, 1 - squash * 0.25);
    // legs: tucked going up, dangling coming down
    g.fillStyle = '#58A443';
    const down = vy < -100;
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 9, down ? 11 : 9, 5, down ? 3 : 2.6, s * (down ? 0.5 : 0.2), 0, TAU); g.fill(); g.stroke(); }
    // body and belly
    g.fillStyle = hurt ? '#8FA88A' : '#6DBE52'; g.beginPath(); g.ellipse(0, 0, 14, 11.5, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#CDEB9C'; g.beginPath(); g.ellipse(face * 2, 4, 8, 5, 0, 0, TAU); g.fill();
    // eyes on top, looking where Pip goes
    for (const s of [-1, 1]) {
      g.fillStyle = '#FBF6EA'; g.beginPath(); g.arc(s * 6, -10, 5, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = INK;
      if (hurt) { g.beginPath(); g.moveTo(s * 6 - 2.5, -12.5); g.lineTo(s * 6 + 2.5, -7.5); g.moveTo(s * 6 + 2.5, -12.5); g.lineTo(s * 6 - 2.5, -7.5); g.stroke(); }
      else { g.beginPath(); g.arc(s * 6 + face * 1.6, -10 + (vy < 0 ? 1 : -0.5), 2, 0, TAU); g.fill(); }
    }
    g.beginPath();
    if (hurt) g.arc(face * 2, 4, 3, Math.PI * 1.1, Math.PI * 1.9); else g.arc(face * 2, 0, 4, 0.3, Math.PI - 0.3);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(-7, -2, 2.5, 1.6, -0.5, 0, TAU); g.fill();
    g.restore();
  }
  function drawThunder(g, x, y, w, t, calm) {
    drawCloud(g, x, y - 8, w, '#5B5866', '#3B3742');
    const on = calm || Math.floor(t * 5) % 3 !== 0;
    if (!on) return;
    g.save();
    g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x - 4, y + 8); g.lineTo(x + 5, y + 8); g.lineTo(x, y + 16); g.lineTo(x + 7, y + 16); g.lineTo(x - 5, y + 30); g.lineTo(x - 1, y + 19); g.lineTo(x - 7, y + 19); g.closePath();
    g.fillStyle = '#FFD24D'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    g.restore();
  }
  function drawBee(g, x, y, dir, t, calm, dead) {
    g.save();
    g.translate(x, y);
    if (dead) g.rotate(Math.PI);
    g.scale(dir, 1);
    g.lineWidth = 2; g.strokeStyle = INK;
    const flap = calm ? 0.5 : (Math.sin(t * 40) + 1) / 2;
    g.fillStyle = 'rgba(220,240,250,.9)';
    g.beginPath(); g.ellipse(-2, -10, 6, 3 + flap * 4, -0.5, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(4, -10, 5, 3 + flap * 3, 0.4, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#F2C641'; g.beginPath(); g.ellipse(0, 0, 13, 9, 0, 0, TAU); g.fill();
    g.save(); g.clip(); g.fillStyle = INK; g.fillRect(-5, -10, 4, 20); g.fillRect(2, -10, 4, 20); g.restore();
    g.beginPath(); g.ellipse(0, 0, 13, 9, 0, 0, TAU); g.stroke();
    g.beginPath(); g.moveTo(-13, 0); g.lineTo(-18, 0); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(8, -2, 1.8, 0, TAU); g.fill();
    g.restore();
  }
  function drawRocket(g, x, y, t, calm) {
    g.save();
    g.translate(x, y + (calm ? 0 : Math.sin(t * 4) * 2));
    g.lineWidth = 2; g.strokeStyle = INK; g.lineJoin = 'round';
    g.fillStyle = '#D6453D';
    g.beginPath(); g.moveTo(-7, 6); g.lineTo(-12, 13); g.lineTo(-6, 12); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(7, 6); g.lineTo(12, 13); g.lineTo(6, 12); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, -16); g.quadraticCurveTo(9, -8, 7, 12); g.lineTo(-7, 12); g.quadraticCurveTo(-9, -8, 0, -16); g.closePath();
    g.save(); g.clip();
    ['#D6453D', '#EE8E33', '#F2C641', '#4E9F5E', '#3A78C9', '#7B5CC8'].forEach((c, i) => { g.fillStyle = c; g.fillRect(-10, -16 + i * 5, 20, 5); });
    g.restore();
    g.stroke();
    g.fillStyle = '#BFE3F2'; g.beginPath(); g.arc(0, -4, 3, 0, TAU); g.fill(); g.stroke();
    g.restore();
  }
  function drawSpring(g, x, y, k) {
    const h = 12 - k * 6;
    g.save();
    g.strokeStyle = INK; g.lineWidth = 2; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x - 6, y);
    for (let i = 1; i <= 4; i++) g.lineTo(x + (i % 2 ? 6 : -6), y - (h * i) / 4);
    g.stroke();
    g.fillStyle = '#D6453D'; g.beginPath(); g.roundRect(x - 11, y - h - 5, 22, 6, 3); g.fill(); g.stroke();
    g.restore();
  }

  App.register({
    id: 'cloud-jumper',
    name: T('Cloud Jumper', 'Wolkenspringer'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-13',
    desc: T('Bounce a balloon frog up from cloud to cloud, as high as you dare.', 'Laat een kikker met ballon van wolk naar wolk omhoog stuiteren, zo hoog als je durft.'),
    tags: 'jump jumper doodle clouds endless climb frog balloon springen wolken klimmen',
    icon: '<path d="M5 20h12a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 8 12.2 4 4 0 0 0 5 20z"/><path d="M12 9V3M9.5 5.5 12 3l2.5 2.5"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="43" rx="14" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<path d="M9 40.5h30a4.5 4.5 0 0 0 0-9a6 6 0 0 0-10-4a7.5 7.5 0 0 0-13.5 1a5 5 0 0 0-6.5 3a4.5 4.5 0 0 0 0 9z" fill="#BFD0E0" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M9 38h30a4.5 4.5 0 0 0 0-9a6 6 0 0 0-10-4a7.5 7.5 0 0 0-13.5 1a5 5 0 0 0-6.5 3a4.5 4.5 0 0 0 0 9z" fill="#FBF6EA" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M26 17q5-4 7-10" fill="none" stroke="#231F2A" stroke-width="1.4" stroke-linecap="round"/>' +
      '<ellipse cx="34.5" cy="7.4" rx="5" ry="5.6" fill="#F2C641" stroke="#231F2A" stroke-width="2"/><path d="M32.4 5.6a2.4 2.4 0 0 1 1.5-1.5" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>' +
      '<ellipse cx="22" cy="23.5" rx="8.5" ry="6.8" fill="#6DBE52" stroke="#231F2A" stroke-width="2"/><ellipse cx="22.5" cy="26" rx="4.6" ry="2.8" fill="#CDEB9C"/>' +
      '<circle cx="18.3" cy="17.2" r="3.1" fill="#FBF6EA" stroke="#231F2A" stroke-width="1.6"/><circle cx="25.7" cy="17.2" r="3.1" fill="#FBF6EA" stroke="#231F2A" stroke-width="1.6"/>' +
      '<circle cx="19" cy="17.5" r="1.2" fill="#231F2A"/><circle cx="26.4" cy="17.5" r="1.2" fill="#231F2A"/><path d="M19.6 23.6q2.6 1.8 5.2 0" fill="none" stroke="#231F2A" stroke-width="1.4" stroke-linecap="round"/>' +
      '<path d="M16.5 21.5a2 2 0 0 1 1-1.4" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity=".7"/>',
    help: T(`<p>Pip bounces on its own every time it lands on a cloud. You only steer left and right; go off one side of the sky and Pip comes back on the other.</p>
      <ul><li><b>Clouds</b>: white ones are solid, blue ones drift to and fro, cracked ones crumble when you land on them, see-through ones vanish after one bounce, and a red spring sends you sky-high.</li>
      <li>Grab a <b>rainbow rocket</b> for a flying start, and collect <b>stars</b> for 10 points each.</li>
      <li>Stay clear of <b>thunderclouds</b>. <b>Bees</b> knock you down, unless you land on them from above.</li>
      <li>The view only goes up: fall below it and the climb is over. Every metre is a point. The dashed line in the sky is your best height.</li></ul>
      <p>On a phone, hold the left or right half of the screen, or drag. You can also switch on tilting to steer.</p>
      <p>In the <b>levels</b> you climb to a set height, sometimes collecting a number of stars on the way.</p>`,
    `<p>Pip stuitert vanzelf omhoog als hij op een wolk landt. Jij stuurt alleen naar links en rechts; ga je aan één kant uit de lucht, dan kom je er aan de andere kant weer in.</p>
      <ul><li><b>Wolken</b>: witte zijn stevig, blauwe drijven heen en weer, gebarsten wolken brokkelen af als je erop landt, doorzichtige verdwijnen na één sprong en een rode veer schiet je hoog de lucht in.</li>
      <li>Pak een <b>regenboograket</b> voor een vliegende start en verzamel <b>sterren</b> voor 10 punten per stuk.</li>
      <li>Blijf weg bij <b>onweerswolken</b>. <b>Bijen</b> gooien je naar beneden, tenzij je er van bovenaf op landt.</li>
      <li>Het beeld gaat alleen omhoog: val je eronder, dan is de klim voorbij. Elke meter is een punt. De stippellijn in de lucht is je hoogste hoogte.</li></ul>
      <p>Op een telefoon houd je de linker- of rechterhelft van het scherm vast, of je sleept. Je kunt ook kantelen om te sturen aanzetten.</p>
      <p>In de <b>levels</b> klim je naar een vaste hoogte, soms met een aantal sterren dat je onderweg moet verzamelen.</p>`),
    controls: [
      { keys: ['Left', 'Right', 'A', 'D'], pad: ['dpad', 'stick'], touch: T('Hold the left or right half, or drag', 'Houd links of rechts vast, of sleep'), do: T('Steer', 'Sturen') },
      { keys: ['Space', 'Enter'], pad: 'A', touch: T('Tap to start or continue', 'Tik om te starten of verder te gaan'), do: T('Start or continue', 'Starten of verder') },
      { keys: 'P', do: T('Pause', 'Pauze') },
      { touch: T('Tilt the phone (switch it on below the sky)', 'Kantel de telefoon (zet het aan onder de lucht)'), do: T('Steer by tilting', 'Sturen door te kantelen') },
    ],
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (rec) => { const v = rec.get('best:height', null); return v ? T('Best ', 'Record ') + v + ' m' : null; },
    achievements: [
      { id: 'm100', name: T('Up and Away', 'Hoog en droog'), desc: T('Climb 100 m in one go.', 'Klim 100 m in één keer.'), icon: 'flag', test: (e) => e.data && e.data.height >= 100 },
      { id: 'm500', name: T('Sunset Rider', 'Avondroodrijder'), desc: T('Climb 500 m in one go.', 'Klim 500 m in één keer.'), icon: 'star', test: (e) => e.data && e.data.height >= 500 },
      { id: 'm1000', name: T('Space Frog', 'Ruimtekikker'), desc: T('Climb 1000 m in one go.', 'Klim 1000 m in één keer.'), icon: 'crown', test: (e) => e.data && e.data.height >= 1000 },
      { id: 'stars20', name: T('Star Catcher', 'Sterrenvanger'), desc: T('Collect 20 stars in one climb.', 'Verzamel 20 sterren in één klim.'), icon: 'starFill', test: (e) => e.data && e.data.stars >= 20 },
      { id: 'stomp5', name: T('Bee Stomper', 'Bijenstamper'), desc: T('Stomp 5 bees in one climb.', 'Stamp 5 bijen in één klim.'), icon: 'bolt', test: (e) => e.data && e.data.stomps >= 5 },
    ],
    levels: { count: 30, get: (n) => cjLevel(n), endless: (k, n) => cjLevel(n, k), worlds: WORLDS },
    tune: TUNE,
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const LV = lvl ? { goal: ctx.option('goal', 200), need: ctx.option('need', 0), mix: ctx.option('mix', 'nsmb'), haz: ctx.option('haz', 0), f0: ctx.option('f0', 0), zone: ctx.option('zone', 0) } : null;
      const diff = lvl ? 'normal' : ctx.option('diff', 'normal');
      const D = { easy: { haz: 0.5, ramp: 1800 }, normal: { haz: 1, ramp: 1200 }, hard: { haz: 1.35, ramp: 800 } }[diff] || { haz: 1, ramp: 1200 };
      const best = lvl ? 0 : ctx.best('height') || 0;
      const zoneM = LV ? [0, 330, 680][LV.zone] || 0 : 0;
      const calm = App.reducedMotion();
      const touch = matchMedia('(pointer: coarse)').matches;

      const bar = ctx.bar([
        { key: 's', label: 'Score', value: 0, hl: true },
        { key: 'h', label: T('Height', 'Hoogte'), value: LV ? '0/' + LV.goal + ' m' : '0 m' },
        { key: 'st', label: T('Stars', 'Sterren'), value: LV && LV.need ? '0/' + LV.need : 0 },
      ]);
      root.appendChild(bar);
      if (!lvl && !ctx.locked) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('diff', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const { wrap, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('cj-wrap');

      // one seed for the sky, one for the decoration, both from ctx.rng: the same sky for everyone in a daily or duel
      const skySeed = ctx.rng.int(4294967296), fx = App.makeRng(ctx.rng.int(4294967296));
      const sky = makeSky(skySeed, {
        grav: ctx.tune('grav'), jump: ctx.tune('jump'), width: ctx.tune('width'),
        haz: (LV ? LV.haz : D.haz) * ctx.tune('haz'), f0: LV ? LV.f0 : 0, ramp: LV ? 1500 : D.ramp,
        mix: LV ? mixOf(LV.mix) : SOLO_MIX, star: LV ? 0.34 : 0.3,
      });
      const P = sky.P;
      sky.ensure(H + 300);

      /* ---------- state ---------- */
      let state = 'ready', t = 0, playT = 0, acc = 0, cam = -60, maxY = 0, meters = 0, stars = 0, stomps = 0, score = 0;
      let hurt = false, shake = 0, endT = 0, lo = 0;
      const p = { x: W / 2, y: 0, vx: 0, vy: 0, face: 1, squash: 0, boost: 0 };
      const pops = [], bits = [];
      const platX = (pl) => (pl.amp ? wrapX(pl.x + pl.amp * Math.sin(playT * pl.sp + pl.ph)) : pl.x);
      const hazX = (hz) => (hz.amp ? wrapX(hz.x + hz.amp * Math.sin(playT * hz.sp + hz.ph)) : hz.x);
      wrap.cj = {
        makeSky, phys, VX, ACC, PR, player: p, sky,
        get state() { return state; }, get cam() { return cam; }, get meters() { return meters; }, get score() { return score; }, get stars() { return stars; },
      };

      /* ---------- overlay, pause, wake lock ---------- */
      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      const steerText = touch ? T('Hold the left or right half to steer', 'Houd links of rechts vast om te sturen') : T('Left and right arrows to steer', 'Pijltjes links en rechts om te sturen');
      showOverlay(LV ? ctx.session.goal || T(`Climb ${LV.goal} m`, `Klim ${LV.goal} m`) : T('Tap to start', 'Tik om te starten'), steerText);
      let unhold = null;
      const hold = () => { if (!unhold && App.wake && App.wake.hold) unhold = App.wake.hold(); };
      const release = () => { if (unhold) { unhold(); unhold = null; } };
      ctx.cleanup(release);
      function go() {
        if (state !== 'ready' && state !== 'paused') return false;
        if (state === 'ready') ctx.sfx.tap();
        state = 'play'; ov.remove(); hold();
        return true;
      }
      function pause() {
        if (state !== 'play') return;
        state = 'paused'; release();
        touches.clear();
        showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan'));
      }
      ctx.on(document, 'visibilitychange', () => { if (document.hidden) pause(); });
      ctx.on(window, 'blur', pause);

      /* ---------- input: keys and controller, touch (hold a half or drag), tilt ---------- */
      const keys = ctx.input ? ctx.input.buttons({ left: ['ArrowLeft', 'a'], right: ['ArrowRight', 'd'], go: [' ', 'Enter'], pause: ['p'] }) : null;
      const touches = new Map();
      ctx.on(wrap, 'pointerdown', (e) => {
        e.preventDefault();
        askTilt();
        if (state === 'ready' || state === 'paused') go();
        try { wrap.setPointerCapture(e.pointerId); } catch (_x) { /* not supported */ }
        const q = pt(e);
        touches.set(e.pointerId, { x0: q.x, x: q.x, drag: false });
      });
      ctx.on(wrap, 'pointermove', (e) => {
        const tc = touches.get(e.pointerId);
        if (!tc) return;
        tc.x = pt(e).x;
        if (Math.abs(tc.x - tc.x0) > 14) tc.drag = true;
      });
      const lift = (e) => touches.delete(e.pointerId);
      ctx.on(wrap, 'pointerup', lift);
      ctx.on(wrap, 'pointercancel', lift);
      // tilting: opt-in, and on iOS only after the permission prompt, which needs a tap
      const D0 = window.DeviceOrientationEvent;
      const canTilt = touch && !!D0;
      const needAsk = canTilt && typeof D0.requestPermission === 'function';
      let tiltWanted = canTilt && !!ctx.setting('tilt', false), tiltOn = false, tiltVal = 0, asked = false, tiltBox = null;
      ctx.on(window, 'deviceorientation', (e) => {
        if (!tiltOn || e.gamma == null) return;
        const ang = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
        tiltVal = ang === 90 ? e.beta : ang === -90 || ang === 270 ? -e.beta : e.gamma;
      });
      function askTilt() {
        if (!tiltWanted || tiltOn || asked) return;
        asked = true;
        if (!needAsk) { tiltOn = true; return; }
        D0.requestPermission().then((r) => {
          if (r === 'granted') tiltOn = true;
          else { tiltWanted = false; ctx.setSetting('tilt', false); if (tiltBox) tiltBox.querySelector('input').checked = false; ctx.toast(T('Tilting is not allowed; steer by touch instead.', 'Kantelen mag niet; stuur dan met je vinger.')); }
        }).catch(() => { tiltWanted = false; if (tiltBox) tiltBox.querySelector('input').checked = false; });
      }
      if (tiltWanted && !needAsk) tiltOn = true;
      if (canTilt) {
        tiltBox = ctx.toggle(T('Tilt to steer', 'Kantelen om te sturen'), tiltWanted, (v) => {
          tiltWanted = v; ctx.setSetting('tilt', v);
          if (!v) { tiltOn = false; tiltVal = 0; return; }
          asked = false; askTilt();
        });
        root.appendChild(h('div', { class: 'g-row' }, tiltBox));
      }
      root.appendChild(h('div', { class: 'cj-hint' }, touch ? T('Hold left or right, or drag, to steer', 'Houd links of rechts vast, of sleep, om te sturen') : T('Left and right arrows or A and D · P pauses', 'Pijltjes of A en D · P pauzeert')));

      function steer() {
        const l = keys && keys.held('left'), r = keys && keys.held('right');
        if (l || r) return (r ? 1 : 0) - (l ? 1 : 0);
        if (touches.size) {
          const tc = [...touches.values()].pop();
          return tc.drag ? clamp((tc.x - tc.x0) / (40 / ctx.tune('steer')), -1, 1) : tc.x < W / 2 ? -1 : 1;
        }
        if (tiltOn && Math.abs(tiltVal) > 2) return clamp((tiltVal - Math.sign(tiltVal) * 2) / (22 / ctx.tune('tilt')), -1, 1);
        return 0;
      }

      /* ---------- the simulation, at a fixed 120 steps a second ---------- */
      function addPop(x, y, text, col) { pops.push({ x, y, text, col, life: 0.8 }); }
      function burst(x, y, col, n) {
        if (calm) return;
        for (let i = 0; i < n; i++) { const a = fx.next() * TAU, s = 60 + fx.next() * 120; bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + fx.next() * 0.3, col }); }
      }
      function land(prev) {
        for (let i = lo; i < sky.plats.length; i++) {
          const pl = sky.plats[i];
          if (pl.y > prev + 30) break;
          if (pl.gone || pl.y > prev || pl.y < p.y) continue;
          if (Math.abs(wdx(p.x, platX(pl))) > pl.w / 2 + PR * 0.5) continue;
          if (pl.k === 'b') { pl.gone = true; pl.fall = 0; pl.fx = platX(pl); ctx.tone(160, 0.12, 'square', 0.03); burst(pl.fx, pl.y, '#D9C9A8', 8); continue; }
          p.y = pl.y;
          p.vy = P.jump * (pl.k === 's' ? SPRING : 1);
          p.squash = calm ? 0 : 1;
          if (pl.k === 's') { pl.spr = 1; ctx.tone(520, 0.12, 'triangle', 0.05); ctx.timeout(() => ctx.tone(880, 0.1, 'triangle', 0.04), 60); ctx.vibrate(15); }
          else ctx.tone(380 + Math.min(400, meters * 0.4), 0.05, 'sine', 0.035);
          if (pl.k === 'v') { pl.gone = true; pl.poof = 0; pl.fx = platX(pl); burst(pl.fx, pl.y, '#FFFFFF', 10); }
          return;
        }
      }
      function hit() {
        hurt = true; p.boost = 0;
        p.vy = Math.min(p.vy, 150);
        shake = calm ? 0 : 0.35;
        ctx.sfx.bad(); ctx.vibrate([30, 40, 30]);
      }
      function step() {
        playT += STEP;
        const s = hurt || state === 'won' ? 0 : steer();
        const a = ACC * ctx.tune('steer') * (s ? 1 : 0.6), target = s * VX;
        p.vx = p.vx < target ? Math.min(target, p.vx + a * STEP) : Math.max(target, p.vx - a * STEP);
        if (p.boost > 0) { p.boost -= STEP; p.vy = BOOST_V; if (p.boost <= 0) p.vy = P.jump; }
        else p.vy = Math.max(-MAXFALL, p.vy - P.grav * STEP);
        const prev = p.y;
        p.y += p.vy * STEP;
        p.x = wrapX(p.x + p.vx * STEP);
        if (p.vx > 30) p.face = 1; else if (p.vx < -30) p.face = -1;
        if (!hurt && p.vy < 0 && p.boost <= 0) land(prev);
        const cy = p.y + PR;
        // stars and rockets
        for (const st of sky.stars) {
          if (st.got || st.y < cam - 60 || st.y > cam + H + 60) continue;
          if (Math.hypot(wdx(p.x, st.x), cy - st.y) < PR + 12) {
            st.got = true; stars++;
            addPop(st.x, st.y, '+10', '#F2C641'); burst(st.x, st.y, '#F2C641', 6);
            ctx.tone(1180, 0.08, 'sine', 0.05); ctx.timeout(() => ctx.tone(1480, 0.08, 'sine', 0.04), 60);
          }
        }
        if (!hurt) for (const rk of sky.rockets) {
          if (rk.got || Math.abs(rk.y - cy) > 40) continue;
          if (Math.hypot(wdx(p.x, rk.x), cy - rk.y) < PR + 16) { rk.got = true; p.boost = BOOST_T; ctx.tone(330, 0.3, 'sawtooth', 0.03); ctx.vibrate(25); }
        }
        // hazards
        if (!hurt && p.boost <= 0) for (const hz of sky.hazards) {
          if (hz.dead || Math.abs(hz.y - cy) > 50) continue;
          const dx = Math.abs(wdx(p.x, hazX(hz)));
          if (hz.k === 't') {
            if (dx < hz.w / 2 + PR - 8 && Math.abs(cy - hz.y) < 14 + PR - 4) { hit(); break; }
          } else if (Math.hypot(dx, cy - hz.y) < 13 + PR - 3) {
            if (p.vy < 0 && cy > hz.y + 4) {
              hz.dead = true; hz.fx = hazX(hz); stomps++; p.vy = P.jump; p.squash = calm ? 0 : 1;
              addPop(hz.fx, hz.y, '+5', '#FBF6EA'); ctx.tone(260, 0.1, 'square', 0.04); ctx.vibrate(15);
            } else { hit(); break; }
          }
        }
        // height and score
        if (p.y > maxY) { maxY = p.y; meters = Math.floor(maxY / 10); }
        score = meters + stars * 10 + stomps * 5;
        // the view only moves up
        const want = p.y - H * 0.42;
        if (want > cam) cam += (want - cam) * (1 - Math.exp(-12 * STEP));
        sky.ensure(cam + H + 300);
        while (lo < sky.plats.length - 1 && sky.plats[lo].y < cam - 250) lo++;
        if (state === 'play' && LV && meters >= LV.goal && stars >= LV.need) win();
        if (state === 'play' && p.y < cam - 40) fall();
        if (state === 'won' && p.y < cam + 20) { p.y = cam + 20; p.vy = P.jump; } // a soft floor while the level ends
      }
      function win() {
        state = 'won'; endT = 0; ctx.sfx.win(); ctx.vibrate([20, 40, 20, 40, 60]);
        hurt = false;
      }
      function fall() {
        state = 'over'; endT = 0; release();
        ctx.tone(300, 0.4, 'sine', 0.04); ctx.timeout(() => ctx.tone(180, 0.4, 'sine', 0.04), 150);
        ctx.timeout(finish, 900);
      }
      const statsOf = () => [['Score', score], [T('Height', 'Hoogte'), meters + ' m'], [T('Stars', 'Sterren'), stars], [T('Bees stomped', 'Bijen gestampt'), stomps]];
      const dataOf = () => ({ height: meters, stars, stomps, time: Math.round(playT) });
      function finish() {
        if (LV) {
          const won = state === 'won';
          return ctx.finish({
            win: won, score, data: dataOf(), stats: statsOf(),
            title: won ? T('Made it!', 'Gehaald!') : T('Fell down', 'Naar beneden gevallen'),
            text: won ? T(`You climbed ${meters} m and collected ${stars} ${stars === 1 ? 'star' : 'stars'}.`, `Je klom ${meters} m en verzamelde ${stars} ${stars === 1 ? 'ster' : 'sterren'}.`)
              : meters < LV.goal ? T(`${LV.goal - meters} m to go.`, `Nog ${LV.goal - meters} m te gaan.`) : T(`You needed ${LV.need - stars} more ${LV.need - stars === 1 ? 'star' : 'stars'}.`, `Je had nog ${LV.need - stars} ${LV.need - stars === 1 ? 'ster' : 'sterren'} nodig.`),
          });
        }
        ctx.setBest('height', meters, 'max');
        ctx.finish({
          win: score > 0, score, data: dataOf(), stats: statsOf(),
          title: meters > best && best ? T('New best height', 'Nieuwe hoogterecord') : T('Fell down', 'Naar beneden gevallen'),
          text: T(`You climbed ${meters} m and collected ${stars} ${stars === 1 ? 'star' : 'stars'}.`, `Je klom ${meters} m en verzamelde ${stars} ${stars === 1 ? 'ster' : 'sterren'}.`),
        });
      }

      ctx.loop((dt) => {
        if (state === 'play' && document.querySelector('.modal-bg')) pause();
        t += dt;
        if (keys) {
          if (keys.pressed('go') && (state === 'ready' || state === 'paused')) { askTilt(); go(); }
          if (keys.pressed('pause')) { if (state === 'play') pause(); else go(); }
          if (state === 'ready' && (keys.held('left') || keys.held('right'))) go();
        }
        if (state === 'play' || state === 'won') {
          acc += dt;
          while (acc >= STEP) { step(); acc -= STEP; }
          bar.set('s', score);
          bar.set('h', LV ? Math.min(meters, LV.goal) + '/' + LV.goal + ' m' : meters + ' m');
          bar.set('st', LV && LV.need ? Math.min(stars, LV.need) + '/' + LV.need : stars);
          if (state === 'won') { endT += dt; if (endT > 1.2 && endT - dt <= 1.2) finish(); }
        } else if (state === 'over') {
          endT += dt;
          p.vy = Math.max(-MAXFALL, p.vy - P.grav * dt); p.y += p.vy * dt;
        }
        p.squash = Math.max(0, p.squash - dt * 6);
        shake = Math.max(0, shake - dt);
        for (const pl of sky.plats) { if (pl.spr) pl.spr = Math.max(0, pl.spr - dt * 5); if (pl.gone) { pl.fall = (pl.fall || 0) + dt; } }
        for (const hz of sky.hazards) if (hz.dead) hz.fall += dt;
        for (const q of pops) { q.life -= dt; q.y += 40 * dt; }
        for (const b of bits) { b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= 300 * dt; }
        while (pops.length && pops[0].life <= 0) pops.shift();
        for (let i = bits.length - 1; i >= 0; i--) if (bits[i].life <= 0) bits.splice(i, 1);
        draw();
      });

      /* ---------- drawing ---------- */
      const sy = (wy) => H - (wy - cam);
      function drawBack() {
        const m = Math.max(0, cam / 10) + zoneM;
        const [top, bot] = skyAt(m);
        const grad = g.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, top); grad.addColorStop(1, bot);
        g.fillStyle = grad; g.fillRect(0, 0, W, H);
        // space: stars that fade in, far behind (parallax 0.15)
        const space = clamp((m - 520) / 200, 0, 1);
        if (space > 0) {
          const pY = cam * 0.15, j0 = Math.floor(pY / 160);
          for (let j = j0; j < j0 + 5; j++) for (let s = 0; s < 7; s++) {
            const hsh = App.hash('cj' + j + ':' + s), x = hsh % W, y = H - (j * 160 + ((hsh >> 9) % 160) - pY);
            const tw = calm ? 1 : 0.6 + 0.4 * Math.sin(t * 2 + s + j);
            g.fillStyle = 'rgba(255,255,255,' + (space * tw * 0.9).toFixed(2) + ')';
            g.fillRect(x, y, (hsh >> 20) % 3 ? 2 : 3, (hsh >> 20) % 3 ? 2 : 3);
          }
          // a ringed planet
          const px = 280, py = 130 + ((cam * 0.05) % 900);
          if (py < H + 60) {
            g.save(); g.globalAlpha = space;
            g.fillStyle = '#E0679A'; g.strokeStyle = INK; g.lineWidth = 2;
            g.beginPath(); g.arc(px, py, 26, 0, TAU); g.fill(); g.stroke();
            g.strokeStyle = '#F2C641'; g.lineWidth = 4; g.beginPath(); g.ellipse(px, py, 44, 10, -0.3, 0, TAU); g.stroke();
            g.restore();
          }
        }
        // sunset: a big low sun
        const sun = clamp((m - 280) / 120, 0, 1) * (1 - clamp((m - 620) / 120, 0, 1));
        if (sun > 0) {
          g.save(); g.globalAlpha = sun;
          g.fillStyle = '#FFD27A'; g.beginPath(); g.arc(90, 250 + (m - 400) * 0.5, 46, 0, TAU); g.fill();
          g.restore();
        } else if (m < 300) { g.fillStyle = '#F8DC72'; g.beginPath(); g.arc(W - 70, 80, 28, 0, TAU); g.fill(); }
        // far clouds (parallax 0.4), fewer in space
        const cA = 1 - space;
        if (cA > 0) {
          const pY = cam * 0.4, j0 = Math.floor(pY / 220);
          g.fillStyle = 'rgba(255,255,255,' + (0.55 * cA).toFixed(2) + ')';
          for (let j = j0 - 1; j < j0 + 4; j++) {
            const hsh = App.hash('cl' + j), x = hsh % W, y = H - (j * 220 + ((hsh >> 10) % 200) - pY), s = 0.7 + ((hsh >> 4) % 50) / 100;
            g.beginPath(); g.ellipse(x, y, 34 * s, 11 * s, 0, 0, TAU); g.ellipse(x + 18 * s, y - 8 * s, 20 * s, 12 * s, 0, 0, TAU); g.fill();
          }
        }
        // the meadow at the start: hills behind (parallax 0.6), then the grass
        const gy = sy(0);
        if (gy < H + 80 && zoneM) {
          // the sunset and space worlds start on a bank of clouds
          drawCloud(g, W / 2, gy, W + 80, '#FBF6EA', '#BFD0E0');
          g.fillStyle = '#FBF6EA'; g.fillRect(0, gy + 10, W, H - gy);
        } else if (gy < H + 80) {
          g.fillStyle = '#9FCF86';
          const hy = H - (0 - cam * 0.6) - 20;
          for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(i * 95 - 10, hy + 30, 60 + (i % 2) * 20, Math.PI, 0); g.fill(); }
          g.fillStyle = '#6EAD4F'; g.fillRect(0, gy, W, H - gy + 4);
          g.fillStyle = '#5C9A40'; for (let x = 6; x < W; x += 26) g.fillRect(x, gy + 8, 12, 5);
          g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(0, gy); g.lineTo(W, gy); g.stroke();
        }
      }
      /** Draws f at x and, near an edge, again on the other side, so things slide across the wrap. */
      const wrapDraw = (x, half, f) => { f(x); if (x - half < 0) f(x + W); if (x + half > W) f(x - W); };
      function drawPlat(pl) {
        if (pl.k === 'g') return;
        const y = sy(pl.y);
        if (y < -40 || y > H + 40) return;
        if (pl.gone) {
          const k = pl.fall || 0;
          if (pl.k === 'b' && k < 0.8) {
            // two halves that tumble away
            wrapDraw(pl.fx, pl.w / 2, (x) => {
              for (const s of [-1, 1]) drawCloud(g, x + s * (pl.w / 4 + k * 30), y + k * k * 400, pl.w / 2, '#E9DFC9', '#C9B994', { alpha: 1 - k / 0.8 });
            });
          } else if (pl.k === 'v' && k < 0.4) {
            g.save(); g.strokeStyle = 'rgba(255,255,255,' + (1 - k / 0.4) + ')'; g.lineWidth = 3;
            g.beginPath(); g.ellipse(pl.fx, y + 4, pl.w / 2 + k * 60, 8 + k * 20, 0, 0, TAU); g.stroke(); g.restore();
          }
          return;
        }
        const x = platX(pl);
        wrapDraw(x, pl.w / 2 + 10, (xx) => {
          if (pl.k === 'n') drawCloud(g, xx, y, pl.w, '#FBF6EA', '#BFD0E0');
          else if (pl.k === 'm') {
            drawCloud(g, xx, y, pl.w, '#CFE8F7', '#8DB8D6');
            g.strokeStyle = 'rgba(35,31,42,.5)'; g.lineWidth = 2;
            for (const s of [-1, 1]) { const ax = xx + s * (pl.w / 2 - 6); g.beginPath(); g.moveTo(ax - s * 4, y + 3); g.lineTo(ax, y + 6); g.lineTo(ax - s * 4, y + 9); g.stroke(); }
          } else if (pl.k === 'b') {
            drawCloud(g, xx, y, pl.w, '#E9DFC9', '#C9B994');
            g.strokeStyle = 'rgba(35,31,42,.55)'; g.lineWidth = 1.6;
            g.beginPath(); g.moveTo(xx - 3, y - 4); g.lineTo(xx + 2, y + 2); g.lineTo(xx - 2, y + 6); g.lineTo(xx + 3, y + 11); g.stroke();
            g.beginPath(); g.moveTo(xx + pl.w * 0.25, y); g.lineTo(xx + pl.w * 0.22, y + 6); g.stroke();
          } else if (pl.k === 'v') drawCloud(g, xx, y, pl.w, 'rgba(251,246,234,.45)', 'rgba(191,208,224,.35)', { dash: true });
          else if (pl.k === 's') { drawCloud(g, xx, y, pl.w, '#FBF6EA', '#BFD0E0'); drawSpring(g, xx, y - 1, pl.spr || 0); }
        });
      }
      function drawFinish(wy, label) {
        const y = sy(wy);
        if (y < -30 || y > H + 10) return;
        const s = 10;
        for (let x = 0; x < W; x += s) for (let k = 0; k < 2; k++) { g.fillStyle = (x / s + k) % 2 ? INK : '#FBF6EA'; g.fillRect(x, y - 2 * s + k * s, s, s); }
        g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(0, y - 2 * s, W, 2 * s);
        pill(label, W / 2, y - 2 * s - 12);
      }
      function pill(text, x, y) {
        g.font = '800 12px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        const w = g.measureText(text).width + 16;
        g.fillStyle = '#FBF6EA'; g.strokeStyle = INK; g.lineWidth = 2;
        g.beginPath(); g.roundRect(x - w / 2, y - 10, w, 20, 10); g.fill(); g.stroke();
        g.fillStyle = INK; g.fillText(text, x, y + 1);
        g.textBaseline = 'alphabetic';
      }
      function draw() {
        g.save();
        if (shake > 0) g.translate((fx.next() - 0.5) * 8 * shake, (fx.next() - 0.5) * 8 * shake);
        drawBack();
        // the best height so far: a dashed line across the sky
        if (best > 0) {
          const by = sy(best * 10);
          if (by > -10 && by < H + 10) {
            g.save(); g.setLineDash([8, 6]); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2;
            g.beginPath(); g.moveTo(0, by); g.lineTo(W, by); g.stroke(); g.restore();
            pill(T(`Best ${best} m`, `Record ${best} m`), W - 60, by - 12);
          }
        }
        if (LV) drawFinish(LV.goal * 10, LV.need && stars < LV.need ? T(`${LV.goal} m · ${LV.need - stars} more ★`, `${LV.goal} m · nog ${LV.need - stars} ★`) : T(`Goal ${LV.goal} m`, `Doel ${LV.goal} m`));
        for (let i = lo; i < sky.plats.length; i++) { const pl = sky.plats[i]; if (pl.y > cam + H + 60) break; drawPlat(pl); }
        for (const rk of sky.rockets) { const y = sy(rk.y); if (!rk.got && y > -30 && y < H + 30) drawRocket(g, rk.x, y, t, calm); }
        for (const st of sky.stars) { const y = sy(st.y); if (!st.got && y > -20 && y < H + 20) wrapDraw(st.x, 12, (x) => drawStar(g, x, y + (calm ? 0 : Math.sin(t * 3 + st.x) * 2), calm ? 0 : Math.sin(t * 2 + st.y) * 0.25)); }
        for (const hz of sky.hazards) {
          const y = sy(hz.y) + (hz.dead ? hz.fall * hz.fall * 500 : 0);
          if (y < -40 || y > H + 40) continue;
          const x = hz.dead ? hz.fx : hazX(hz);
          if (hz.k === 't') wrapDraw(x, hz.w / 2 + 6, (xx) => drawThunder(g, xx, y, hz.w, t + hz.ph, calm));
          else wrapDraw(x, 20, (xx) => drawBee(g, xx, y + (calm || hz.dead ? 0 : Math.sin(t * 6 + hz.ph) * 3), Math.cos(playT * hz.sp + hz.ph) >= 0 ? 1 : -1, t, calm, hz.dead));
        }
        // Pip (the feet at p.y)
        const fy = sy(p.y) - PR;
        if (fy > -80 && fy < H + 60) wrapDraw(p.x, 20, (x) => drawFrog(g, x, fy, p.face, p.vy, p.squash, hurt, p.boost > 0, t));
        for (const b of bits) { g.globalAlpha = clamp(b.life * 2, 0, 1); g.fillStyle = b.col; g.fillRect(b.x - 2, sy(b.y) - 2, 4, 4); }
        g.globalAlpha = 1;
        g.font = '800 16px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
        for (const q of pops) { g.globalAlpha = clamp(q.life / 0.8, 0, 1); g.lineWidth = 4; g.strokeStyle = INK; g.strokeText(q.text, q.x, sy(q.y)); g.fillStyle = q.col; g.fillText(q.text, q.x, sy(q.y)); }
        g.globalAlpha = 1;
        // the height, big at the top
        if (state !== 'ready') {
          g.font = '800 38px system-ui, sans-serif'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = INK;
          g.strokeText(meters + ' m', W / 2, 52); g.fillStyle = '#FBF6EA'; g.fillText(meters + ' m', W / 2, 52);
        }
        g.restore();
      }
      draw();
    },
  });
})(window.App);
