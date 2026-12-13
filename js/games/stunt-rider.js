/* Stunt Rider: a motorbike over hills and ramps in four maps. Hold to speed up on the ground and to flip backwards in
   the air, land on both wheels, and race computer riders to the flag. */
(function (App) {
  'use strict';
  const T = App.T;
  const css = `
  .sr-wrap { max-width: min(420px, calc((100vh - 230px) * 360 / 560 + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px; background: var(--p-wood); box-shadow: 0 4px 0 var(--sr-sh); --sr-sh: var(--ill-shadow); cursor: pointer; user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .sr-wrap { --sr-sh: rgba(0, 0, 0, .6); }
  .sr-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .sr-wrap .overlay { inset: 8px; border-radius: 10px; background: rgba(35, 31, 42, .2); backdrop-filter: none; }
  .sr-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; }
  .sr-wrap .overlay p { color: #5b5560; }
  .sr-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;
  const W = 360, H = 560;
  const RW = 9, WB = 15; // wheel radius, half the wheelbase
  const HEAD = { x: 5, y: -30, r: 6 }; // the helmet, relative to the middle of the bike
  const GRAV = 900, SPIN = 9, SPEED = 290, BOOST = 1.5, PX_PER_M = 25;
  const TURBO = 1.3; // speed while a boost pad or a landed flip gives you turbo
  const START_X = 120, TOP = 300, BOTTOM = 450; // the ground stays between TOP and BOTTOM
  const RIVER = 520; // world y of the water (or lava) at the bottom of a gap
  const TUNE = [
    { key: 'grav', name: T('Gravity', 'Zwaartekracht'), min: 650, max: 1300, step: 25, def: GRAV, fmt: (v) => Math.round((v / GRAV) * 100) + '%' },
    { key: 'speed', name: T('Speed', 'Snelheid'), min: 220, max: 380, step: 10, def: SPEED, fmt: (v) => Math.round((v / SPEED) * 100) + '%' },
    { key: 'boost', name: T('Throttle', 'Gas'), desc: T('How much faster you go while holding on the ground.', 'Hoeveel sneller je gaat als je op de grond vasthoudt.'), min: 1.2, max: 1.9, step: 0.05, def: BOOST, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'spin', name: T('Flip speed', 'Draaisnelheid'), desc: T('How fast the bike turns in the air.', 'Hoe snel de motor in de lucht draait.'), min: 6, max: 13, step: 0.5, def: SPIN, fmt: (v) => Math.round((v / SPIN) * 100) + '%' },
    { key: 'rivals', name: T('Rival speed', 'Snelheid tegenstanders'), desc: T('How fast the computer riders go in a race.', 'Hoe snel de computerrijders gaan in een race.'), min: 0.8, max: 1.15, step: 0.01, def: 1, fmt: (v) => Math.round(v * 100) + '%' },
  ];
  const DIFF = {
    easy: { tol: 0.95, gap: 0.38, big: 0.1, assist: 2.4, rival: -0.05 },
    normal: { tol: 0.75, gap: 0.5, big: 0.18, assist: 1.6, rival: 0 },
    hard: { tol: 0.6, gap: 0.62, big: 0.26, assist: 1.1, rival: 0.03 },
  };

  /* ---------- the maps ----------
     Each map has its own sky, far scenery and ground, and its own trick: boost pads in the valley, ice in the snow and
     lava under the gaps of the volcano. */
  const SPLASH = T('Splash!', 'Plons!');
  const MAPS = [
    { name: T('Dusty Hills', 'Stoffige heuvels'), sky: ['#F4B76A', '#F8DDA4', '#FBEFD2'], sun: '#FBF6EA', far: '#E3A270', band: '#EBB585', ground: '#B9774A', top: '#E8C27E', ramp: '#EBC48E', post: '#A8743F', water: '#3A78C9', wave: '#5B96DA', cloud: 'rgba(255,255,255,.7)', shape: 'mesa', ice: 0, pads: 0.25, fall: SPLASH },
    { name: T('Pine Valley', 'Dennendal'), sky: ['#8FCBEA', '#BFE3F2', '#E3F3EA'], sun: '#F8DC72', far: '#5E9470', band: '#8DBB92', ground: '#7A5A3A', top: '#6EAD4F', ramp: '#D9A86C', post: '#A8743F', water: '#3A78C9', wave: '#5B96DA', cloud: 'rgba(255,255,255,.85)', shape: 'pine', ice: 0, pads: 0.7, fall: SPLASH },
    { name: T('Frost Peaks', 'IJspieken'), sky: ['#5E7FA8', '#A9C3DE', '#E6EEF6'], sun: '#FBF6EA', far: '#B4C4D8', band: '#CBD8E6', ground: '#7D8AA0', top: '#F4F8FC', ramp: '#D9A86C', post: '#A8743F', water: '#2C5C9A', wave: '#4F7FBF', cloud: 'rgba(255,255,255,.6)', shape: 'peak', ice: 0.55, pads: 0.3, fall: SPLASH },
    { name: T('Lava Rocks', 'Lavarotsen'), sky: ['#3B2A3F', '#7A3B3B', '#D9663A'], sun: '#F2C641', far: '#4A3540', band: '#5A3D45', ground: '#4A3F48', top: '#8E8798', ramp: '#A8743F', post: '#6B4A2F', water: '#E8622C', wave: '#F2C641', cloud: 'rgba(255,220,180,.25)', shape: 'volcano', ice: 0, pads: 0.45, fall: T('Too hot!', 'Te heet!') },
  ];
  const RIVALS = [
    { name: 'Rosa', frame: '#2E9C9A', suit: '#E0679A', helmet: '#FBF6EA' },
    { name: 'Bram', frame: '#7B5CC8', suit: '#4E9F5E', helmet: '#EE8E33' },
    { name: 'Noor', frame: '#EE8E33', suit: '#22324F', helmet: '#E0679A' },
  ];
  const ME = { frame: '#D6453D', suit: '#3A78C9', helmet: '#F2C641' };
  const PLACES = [T('1st', '1e'), T('2nd', '2e'), T('3rd', '3e'), T('4th', '4e')];
  const place = (n) => PLACES[n - 1] || String(n);

  /* ---------- the track ----------
     The ground is a list of parts { x0, x1, kind, map, ice, f(x) → y }, in order. Between two parts there may be a gap
     with water far below. A ramp ends in a lip, the part after it starts lower, so you fly off. */
  const ease = (u) => (1 - Math.cos(Math.PI * u)) / 2;
  /** How far a bike flies from a lip with slope s (dy/dx, negative is up) at speed v before it has dropped `drop` px. */
  function reach(v, s, drop, g) {
    const n = Math.hypot(1, s), vx = v / n, up = (-s * v) / n;
    const t = (up + Math.sqrt(up * up + 2 * g * Math.max(0, drop))) / g;
    return { dist: vx * t, apexX: (vx * up) / g, apexY: (up * up) / (2 * g) };
  }
  /** A track builder. section(o) adds hills, a kicker, a jump or a big jump; o = { map, gap, big, hillP, rampP, stars }. */
  function makeTrack(rng, tuneOf, startMap) {
    const parts = [], stars = [], pads = [];
    let x = 0, y = 400, map = startMap || 0, icy = false;
    const add = (len, kind, f) => { const p = { x0: x, x1: x + len, kind, f, map, ice: icy && kind === 'dirt' }; parts.push(p); x += len; return p; };
    function flat(len) { const y0 = y; add(len, 'dirt', () => y0); }
    function hill(len, amp) { const y0 = y, x0 = x; add(len, 'dirt', (px) => y0 - amp * (1 - Math.cos((2 * Math.PI * (px - x0)) / len)) / 2); }
    function slope(len, dy) { const y0 = y, x0 = x; add(len, 'dirt', (px) => y0 + dy * ease((px - x0) / len)); y += dy; }
    function bumps(n) { for (let i = 0; i < n; i++) hill(46, 10); }
    /** A ramp of height hgt, then (maybe) a gap, then a landing slope that starts at landY. */
    function jump(len, hgt, gapFrac, v, landDrop, starAt) {
      const y0 = y, x0 = x, s = (-2 * hgt) / len;
      add(len, 'ramp', (px) => y0 - hgt * ((px - x0) / len) ** 2);
      const lipX = x, lipY = y0 - hgt;
      const landY = Math.min(BOTTOM, y0 - hgt * 0.35 + landDrop);
      const g = tuneOf('grav'), r = reach(v, s, landY - lipY, g);
      const gap = gapFrac > 0 ? Math.max(0, Math.round(r.dist * gapFrac)) : 0;
      x += gap;
      if (starAt) stars.push({ x: Math.round(lipX + r.apexX), y: Math.round(lipY - r.apexY - RW - 8) });
      y = landY;
      // the landing: down to a level a little below where the ramp started, long enough for a long jump
      const end = Math.max(TOP, Math.min(BOTTOM, y0 + (rng() - 0.3) * 60));
      slope(Math.max(150, Math.round(r.dist * (1 - gapFrac) + 60)) + Math.round(rng() * 60), end - y);
    }
    flat(320);
    return {
      parts, stars, pads,
      get end() { return x; },
      section(o) {
        map = o.map || 0;
        const M = MAPS[map];
        icy = rng() < M.ice;
        const base = tuneOf('speed'), fast = base * tuneOf('boost');
        const r = rng();
        if (r < o.hillP) {
          const n = 1 + Math.floor(rng() * 2);
          for (let i = 0; i < n; i++) {
            const len = 220 + Math.round(rng() * 120), amp = 30 + Math.round(rng() * 40);
            if (rng() < 0.5 && y < BOTTOM - 40) { const s0 = Math.min(BOTTOM - y, 50 + rng() * 40); slope(len / 2, s0); slope(len / 2, -s0); }
            else hill(len, amp);
            if (o.stars && i === n - 1 && rng() < 0.6) stars.push({ x: x - Math.round(len / 2), y: Math.round(y - amp - 34) });
          }
          if (rng() < 0.3) bumps(3 + Math.floor(rng() * 3));
        } else if (r < o.hillP + o.rampP) {
          // a kicker: a small ramp with a drop behind it, no gap
          jump(130 + Math.round(rng() * 40), 45 + Math.round(rng() * 25), 0, base * 0.9, 10, o.stars && rng() < 0.7);
        } else if (rng() < o.big) {
          // a big jump: take it at full throttle
          if (y > TOP + 60) slope(140, -40);
          jump(190 + Math.round(rng() * 30), 110 + Math.round(rng() * 30), o.gap, fast * 0.85, 70, o.stars);
        } else {
          jump(160 + Math.round(rng() * 40), 75 + Math.round(rng() * 30), o.gap, base * 0.8, 30, o.stars);
        }
        const len = 90 + Math.round(rng() * 80);
        if (rng() < M.pads) pads.push({ x: x + 14, w: 56 });
        icy = false;
        flat(len);
      },
      flat,
    };
  }

  /* ---------- drawing ---------- */
  const INK = '#231F2A';
  function starPath(g, cx, cy, r, rot) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; g.lineTo(cx + q * Math.cos(a), cy + q * Math.sin(a)); }
    g.closePath();
  }
  function drawStar(g, x, y, t) { starPath(g, x, y, 11, Math.sin(t * 2) * 0.25); g.fillStyle = '#F2C641'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); }
  function wheel(g, x, y, spin) {
    g.fillStyle = '#3B3542'; g.strokeStyle = INK; g.lineWidth = 2;
    g.beginPath(); g.arc(x, y, RW, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#C9C2B4'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); g.lineWidth = 1.4; g.stroke();
    g.strokeStyle = '#C9C2B4'; g.lineWidth = 1.4;
    for (let k = 0; k < 3; k++) { const a = spin + (k * Math.PI * 2) / 3; g.beginPath(); g.moveTo(x + Math.cos(a) * 4, y + Math.sin(a) * 4); g.lineTo(x + Math.cos(a) * (RW - 2), y + Math.sin(a) * (RW - 2)); g.stroke(); }
  }
  /** Draw a line twice: ink below, colour on top. */
  function dbl(g, pts, col, w) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [c, lw] of [[INK, w + 3.5], [col, w]]) {
      g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
      g.stroke();
    }
  }
  /** The rider, around (0, 0) = the middle of the bike. */
  function drawRiderBody(g, lean, look) {
    dbl(g, [-3, -12, 2, -3], look.suit, 3.2); // leg
    dbl(g, [-3, -13, 3 + lean, -25], look.suit, 4.5); // body
    dbl(g, [3 + lean, -23, 11, -16], look.suit, 3); // arm
    g.fillStyle = look.helmet; g.strokeStyle = INK; g.lineWidth = 2;
    g.beginPath(); g.arc(HEAD.x + lean, HEAD.y, HEAD.r, 0, 7); g.fill(); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(HEAD.x + lean + 1.5, HEAD.y + 0.5, 3.6, -0.9, 1.1); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(HEAD.x + lean - 2.5, HEAD.y - 2.5, 1.6, 0, 7); g.fill();
  }
  function drawBike(g, b, look, rider, t) {
    g.save(); g.translate(b.x, b.y); g.rotate(b.rot);
    if (b.turbo > 0) { // a flame from the exhaust
      const f = 8 + Math.sin(t * 40) * 3;
      g.fillStyle = '#F2C641'; g.strokeStyle = INK; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(-12, -8); g.lineTo(-12 - f * 1.6, -5); g.lineTo(-12, -2); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#EE8E33'; g.beginPath(); g.moveTo(-12, -7); g.lineTo(-12 - f, -5); g.lineTo(-12, -3); g.closePath(); g.fill();
    }
    wheel(g, -WB, 0, b.wheelSpin); wheel(g, WB, 0, b.wheelSpin);
    dbl(g, [WB, 0, 10, -16], '#8E8798', 2.6); // fork
    dbl(g, [-WB, 0, -3, -9, 9, -10, WB - 2, -3], look.frame, 3.6); // frame
    g.fillStyle = look.frame; g.strokeStyle = INK; g.lineWidth = 2;
    g.beginPath(); g.roundRect(-5, -14, 15, 7, 3); g.fill(); g.stroke(); // tank
    g.fillStyle = INK; g.beginPath(); g.roundRect(-11, -14, 8, 3.5, 1.5); g.fill(); // seat
    dbl(g, [8, -17, 13, -17], '#8E8798', 2.2); // handlebar
    if (rider) drawRiderBody(g, b.lean, look);
    g.restore();
  }
  function drawFinish(g, x, y) {
    g.fillStyle = '#FBF6EA'; g.strokeStyle = INK; g.lineWidth = 2;
    g.fillRect(x - 2, y - 120, 5, 120); g.strokeRect(x - 2, y - 120, 5, 120);
    const s = 11;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { g.fillStyle = (r + c) % 2 ? INK : '#FBF6EA'; g.fillRect(x + 3 + c * s, y - 118 + r * s, s, s); }
    g.strokeRect(x + 3, y - 118, 4 * s, 3 * s);
  }
  /** Far scenery that scrolls slowly: flat-topped mesas, pine trees, snowy peaks or smoking volcanoes. */
  function drawFar(g, M, objs, camX, camY, t) {
    const base = 430 - camY * 0.4;
    g.fillStyle = M.far; g.strokeStyle = 'rgba(35,31,42,.25)'; g.lineWidth = 1.5;
    for (const o of objs) {
      const mx = ((o.x - camX * 0.3) % (W + 180) + W + 180) % (W + 180) - 90;
      g.beginPath();
      if (M.shape === 'mesa') { g.moveTo(mx - 50, base); g.lineTo(mx - 32, base - o.h); g.lineTo(mx + 32, base - o.h); g.lineTo(mx + 50, base); g.fill(); }
      else if (M.shape === 'pine') {
        for (const [dx, s] of [[-26, 0.7], [0, 1], [24, 0.8]]) { const hh = o.h * s + 20; g.moveTo(mx + dx - 16, base); g.lineTo(mx + dx, base - hh); g.lineTo(mx + dx + 16, base); }
        g.fill();
      } else if (M.shape === 'peak') {
        const hh = o.h + 50;
        g.moveTo(mx - 70, base); g.lineTo(mx, base - hh); g.lineTo(mx + 70, base); g.fill();
        g.fillStyle = '#F4F8FC'; g.beginPath(); g.moveTo(mx - 20, base - hh + 28); g.lineTo(mx, base - hh); g.lineTo(mx + 20, base - hh + 28); g.lineTo(mx + 8, base - hh + 22); g.lineTo(mx, base - hh + 30); g.lineTo(mx - 8, base - hh + 22); g.closePath(); g.fill();
        g.fillStyle = M.far;
      } else {
        const hh = o.h + 30;
        g.moveTo(mx - 70, base); g.lineTo(mx - 14, base - hh); g.lineTo(mx + 14, base - hh); g.lineTo(mx + 70, base); g.fill();
        g.fillStyle = 'rgba(242,198,65,.75)'; g.fillRect(mx - 12, base - hh - 2, 24, 4);
        g.fillStyle = 'rgba(80,70,85,.35)';
        for (let k = 0; k < 3; k++) { const p = (t * 0.25 + k / 3 + o.x * 0.01) % 1; g.beginPath(); g.arc(mx + Math.sin(p * 6 + k) * 6, base - hh - 10 - p * 60, 6 + p * 10, 0, 7); g.fill(); }
        g.fillStyle = M.far;
      }
    }
    g.fillStyle = M.band; g.fillRect(0, base, W, H);
  }

  /* ---------- levels: 40 tracks in four maps ----------
     Every map mixes three kinds of level: catch the stars on the way to the flag, race the computer riders, and land a
     number of flips. */
  const SR_WORLDS = MAPS.map((m, i) => [m.name, i * 10 + 1]);
  const KINDS = ['stars', 'stars', 'race', 'flips', 'stars', 'race', 'flips', 'stars', 'race', 'race'];
  function srOptions(n) {
    const w = Math.min(3, Math.floor((n - 1) / 10)), i = (n - 1) % 10, kind = KINDS[i];
    const o = {
      map: w, kind, sections: 5 + w * 2 + Math.floor(i / 2),
      hillP: [0.5, 0.35, 0.25, 0.15][w], rampP: [0.35, 0.25, 0.2, 0.15][w], gap: [0.3, 0.4, 0.48, 0.56][w] + i * 0.01,
      big: [0, 0.1, 0.25, 0.35][w], tol: [0.85, 0.8, 0.72, 0.68][w], assist: [2.4, 2, 1.6, 1.3][w],
    };
    if (kind === 'race') o.rivals = Array.from({ length: Math.min(3, 1 + Math.floor(i / 4)) }, (_, j) => +(0.87 + w * 0.025 + i * 0.004 + j * 0.02).toFixed(3));
    if (kind === 'flips') o.need = 1 + w + (i >= 6 ? 1 : 0);
    return o;
  }
  function srLevel(n) {
    const o = srOptions(n);
    if (o.kind === 'race') {
      const names = RIVALS.slice(0, o.rivals.length).map((r) => r.name), who = names.join(' & '), wie = names.join(' en ');
      return {
        options: o, goal: T(`Beat ${who} to the flag`, `Wees eerder bij de vlag dan ${wie}`),
        // the score is your lead at the finish, in tenths of a second
        stars: [1, 6, 16],
      };
    }
    if (o.kind === 'flips') {
      return {
        options: o, goal: T(`Land ${o.need} ${o.need === 1 ? 'flip' : 'flips'} and reach the flag`, `Land ${o.need} ${o.need === 1 ? 'salto' : 'salto\'s'} en haal de vlag`),
        pass: (res) => !!res.win && (res.score || 0) >= o.need,
        stars: [o.need, o.need + 1, o.need + 3],
      };
    }
    return {
      options: o, goal: T('Ride to the flag and catch the stars', 'Rijd naar de vlag en vang de sterren'),
      // the score is the stars you catch; how many there are is only known once the track is built
      stars: (res) => {
        const max = (res.data && res.data.starsMax) || 0, got = res.score || 0;
        return max && got >= max ? 3 : got >= Math.ceil(max / 2) ? 2 : 1;
      },
    };
  }

  App.register({
    id: 'stunt-rider',
    name: T('Stunt Rider', 'Stuntrijder'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-13',
    desc: T('Race a motorbike over hills and ramps in four maps, flip in the air and beat the other riders to the flag.', 'Race met een motor over heuvels en schansen in vier werelden, maak salto\'s en wees eerder bij de vlag dan de rest.'),
    tags: 'motor motorbike bike fiets race racen stunt flip salto ramp schans jump springen one tap arcade physics natuurkunde',
    daily: true,
    score: { unit: 'points', better: 'max' },
    icon: '<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M6 17l4-6h5l3 6M14 11l1-3h2"/><circle cx="11" cy="5" r="2"/>',
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + v : null; },
    controls: [
      { keys: ['Space', 'Up', 'W'], pad: 'A', touch: T('Hold anywhere', 'Houd ergens vast'), do: T('Hold to speed up, or to flip in the air', 'Vasthouden om gas te geven, of om te draaien in de lucht') },
    ],
    help: T(`<p>Your bike rides by itself. Press and <b>hold</b> anywhere (or hold space):</p>
      <ul><li>On the ground you <b>speed up</b>. Take big ramps at full speed to clear the gap.</li><li>In the air the bike <b>flips backwards</b>. Let go in time.</li><li>Land on <b>both wheels</b>, roughly in line with the ground. Landing on your head or at a steep angle is a crash, and so is falling into a gap.</li></ul>
      <p>A landed flip and a yellow <b>boost pad</b> give you a burst of turbo. Watch out for ice in Frost Peaks: you speed up more slowly there.</p>
      <p><b>Ride</b> goes on and on through all four maps. Every metre is a point, a flip 10, a double flip 30 and a triple 60, a <b>perfect</b> flat landing and every star 5 more.</p>
      <p><b>Race</b> puts you against three computer riders. If you crash, you get back on a bit further back. Flips and boost pads are how you win.</p>
      <p>The <b>levels</b> mix star hunts, races and flip tasks in Dusty Hills, Pine Valley, Frost Peaks and Lava Rocks.</p>`,
    `<p>Je motor rijdt vanzelf. Druk en <b>houd vast</b> waar je wilt (of houd spatie ingedrukt):</p>
      <ul><li>Op de grond geef je <b>gas</b>. Neem grote schansen met volle snelheid om over het gat te komen.</li><li>In de lucht maakt de motor een <b>salto achterover</b>. Laat op tijd los.</li><li>Land op <b>twee wielen</b>, ongeveer in lijn met de grond. Op je hoofd of te schuin landen is een crash, net als in een gat vallen.</li></ul>
      <p>Een gelande salto en een geel <b>boostpad</b> geven je even turbo. Pas op voor ijs in de IJspieken: daar trek je langzamer op.</p>
      <p><b>Rijden</b> gaat eindeloos door alle vier werelden. Elke meter is een punt, een salto 10, een dubbele 30 en een driedubbele 60, een <b>perfecte</b> vlakke landing en elke ster 5 extra.</p>
      <p><b>Race</b> zet je tegen drie computerrijders. Val je, dan stap je iets verderop terug weer op. Met salto's en boostpads win je.</p>
      <p>De <b>levels</b> wisselen sterrenjachten, races en salto-opdrachten af in de Stoffige heuvels, het Dennendal, de IJspieken en de Lavarotsen.</p>`),
    achievements: [
      { id: 'flip', name: T('Head over heels', 'Over de kop'), desc: T('Land a flip.', 'Land een salto.'), icon: 'star', test: (e) => !!(e.data && e.data.flips >= 1) },
      { id: 'double', name: T('Double trouble', 'Dubbel gedraaid'), desc: T('Land a double flip in one jump.', 'Land een dubbele salto in één sprong.'), icon: 'flame', test: (e) => !!(e.data && e.data.most >= 2) },
      { id: 's300', name: T('Daredevil', 'Waaghals'), desc: T('Score 300 points in Ride.', 'Haal 300 punten bij Rijden.'), icon: 'crown', test: (e) => e.mode !== 'level' && !(e.data && e.data.race) && e.score >= 300 },
      { id: 'race', name: T('Podium top', 'Bovenaan het podium'), desc: T('Win a race against three riders.', 'Win een race tegen drie rijders.'), icon: 'trophy', test: (e) => !!(e.data && e.data.race && e.data.place === 1 && e.data.riders >= 4) },
      { id: 'lvall', name: T('Star Rider', 'Sterrenrijder'), desc: T('Catch every star in a level.', 'Vang alle sterren in een level.'), icon: 'starFill', test: (e) => e.mode === 'level' && e.win && e.data && e.data.starsMax > 0 && e.data.stars >= e.data.starsMax },
      { id: 'lvlava', name: T('Fireproof', 'Vuurvast'), desc: T('Pass a Lava Rocks level.', 'Haal een level in de Lavarotsen.'), icon: 'flag', test: (e) => e.mode === 'level' && e.win && e.level >= 31 },
    ],
    css,
    tune: TUNE,
    levels: { count: 40, get: srLevel, worlds: SR_WORLDS },

    mount(root, ctx) {
      const { h } = ctx;
      const LV = ctx.mode === 'level' ? Object.assign(srOptions(ctx.session.level || 1), ctx.session.options) : null;
      const lv = LV ? 'normal' : ctx.option('level', 'normal');
      const D = DIFF[lv] || DIFF.normal;
      const kind = LV ? LV.kind : ctx.option('mode', 'ride') === 'race' ? 'race' : 'ride';
      const RACE = kind === 'race', FINITE = !!LV || RACE;
      const bestKey = (RACE ? 'race' : 'score') + (lv === 'normal' ? '' : ':' + lv);
      const best = LV ? 0 : ctx.best(bestKey) || 0;
      const rnd = () => ctx.rng.next();
      const tune = (k) => ctx.tune(k);

      // the track: a level or a race is built at once, Ride grows as you go and moves on to the next map every 12 sections
      const raceMap = RACE && !LV ? Math.floor(rnd() * MAPS.length) : 0;
      const track = makeTrack(rnd, tune, LV ? LV.map : raceMap);
      const { parts, stars, pads } = track;
      let finishX = Infinity, finishY = 0, sections = 0;
      if (FINITE) {
        const n = LV ? LV.sections : 14;
        for (let i = 0; i < n; i++) {
          track.section(LV ? Object.assign({ stars: LV.kind === 'stars' }, LV)
            : { map: raceMap, hillP: 0.3, rampP: 0.25, gap: D.gap, big: D.big + 0.1, stars: false });
        }
        finishX = track.end + 60; finishY = parts[parts.length - 1].f(track.end - 1);
        track.flat(W + 400);
      }
      const starsMax = stars.length;
      const mapOf = () => Math.floor(sections / 12) % MAPS.length;
      function grow(upTo) {
        while (track.end < upTo) {
          const far = Math.min(1, sections / 40);
          track.section({
            map: mapOf(), hillP: 0.45 - far * 0.25, rampP: 0.3 - far * 0.12, gap: D.gap + far * 0.2, big: sections < 4 ? 0 : D.big + far * 0.12,
            stars: sections > 1 && rnd() < 0.5,
          });
          sections++;
        }
      }
      if (!FINITE) grow(W * 3);

      function partAt(px) {
        let lo = 0, hi = parts.length - 1;
        while (lo <= hi) {
          const m = (lo + hi) >> 1, p = parts[m];
          if (px < p.x0) hi = m - 1; else if (px >= p.x1) lo = m + 1; else return p;
        }
        return null;
      }
      const slopeOf = (p, px) => { const a = Math.max(p.x0, px - 1.5), b = Math.min(p.x1 - 0.001, px + 1.5); return b > a ? (p.f(b) - p.f(a)) / (b - a) : 0; };

      /* ---------- riders ---------- */
      function makeBike(x0, look, k) {
        const p = partAt(x0);
        return { x: x0, y: p.f(x0) - RW, v: 0, vx: 0, vy: 0, rot: 0, spinV: 0, ground: true, airT: 0, turned: 0, takeoffRot: 0, turbo: 0, wheelSpin: 0, lean: 0, cp: x0, out: 0, done: 0, look, k, me: !k };
      }
      const me = makeBike(START_X, ME, 0);
      const rivalK = RACE ? (LV ? LV.rivals : [0.93, 0.97, 1.01].map((k) => k + D.rival)) : [];
      const rivals = rivalK.map((k, i) => Object.assign(makeBike(START_X - 26 * (i + 1), RIVALS[i], k), { name: RIVALS[i].name }));

      const bar = ctx.bar(RACE ? [
        { key: 'p', label: T('Place', 'Plek'), value: '1/' + (rivals.length + 1) },
        { key: 'f', label: T('Flips', 'Salto\'s'), value: 0 },
        { key: 't', label: T('Time', 'Tijd'), value: '0.0' },
      ] : LV ? [
        LV.kind === 'flips' ? { key: 's', label: T('Flips', 'Salto\'s'), value: '0/' + LV.need, hl: true } : { key: 's', label: T('Stars', 'Sterren'), value: '0/' + starsMax, hl: true },
        { key: 'b', label: T('Distance', 'Afstand'), value: '0%' },
      ] : [
        { key: 's', label: 'Score', value: 0, hl: true },
        { key: 'f', label: T('Flips', 'Salto\'s'), value: 0 },
        { key: 'b', label: T('Best', 'Record'), value: best || '–' },
      ]);
      root.appendChild(bar);
      // Ride or Race stays in view until you start, so it is easy to find; the difficulty lives behind the gear
      const modeRow = !LV && !ctx.locked ? h('div', { class: 'g-row setup-opts' }, ctx.optionSeg('mode', [['ride', T('Ride', 'Rijden')], ['race', T('Race', 'Race')]], 'ride')) : null;
      if (modeRow) root.appendChild(modeRow);
      if (!LV && (!ctx.locked || 'level' in ctx.session.options)) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const { wrap, g } = ctx.canvas(W, H);
      wrap.classList.add('sr-wrap');
      root.appendChild(h('div', { class: 'sr-hint' }, T('Hold to speed up, hold in the air to flip', 'Houd vast voor gas, in de lucht voor een salto')));

      let state = 'ready', t = 0, raceT = 0, count = 0, camX = 0, camY = 0, maxX = START_X, bonus = 0, score = 0;
      let flips = 0, most = 0, perfects = 0, starCount = 0, holding = false, why = '', rider = null, curMap = FINITE ? (LV ? LV.map : raceMap) : 0, prevMap = curMap, fade = 1;
      const pops = [], dust = [], texts = [];
      let banner = { text: MAPS[curMap].name, life: 2.2 };
      const farObjs = Array.from({ length: 6 }, (_, i) => ({ x: i * 90 + ctx.rand(40), h: 60 + ctx.rand(70) }));
      const clouds = Array.from({ length: 5 }, (_, i) => ({ x: i * 90 + ctx.rand(60), y: 40 + ctx.rand(140), s: 0.6 + rnd() * 0.6 }));

      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(RACE ? T('Hold to start the race', 'Houd vast om de race te starten') : T('Hold to ride', 'Houd vast om te rijden'),
        LV ? ctx.session.goal || T('Ride to the flag', 'Rijd naar de vlag')
          : RACE ? T(`${MAPS[curMap].name}: beat Rosa, Bram and Noor to the flag`, `${MAPS[curMap].name}: wees eerder bij de vlag dan Rosa, Bram en Noor`)
            : T('Hold on the ground to speed up, in the air to flip', 'Houd vast op de grond voor gas, in de lucht voor een salto'));

      function go() {
        state = 'play';
        me.v = tune('speed') * 0.6;
        for (const r of rivals) r.v = tune('speed') * 0.6;
      }
      function press() {
        if (state === 'dead' || state === 'won') return;
        holding = true;
        if (state === 'ready') {
          ov.remove();
          if (modeRow) modeRow.style.display = 'none';
          if (RACE) { state = 'count'; count = 2.4; ctx.tone(440, 0.12, 'square', 0.04); } else go();
        } else if (state === 'paused') { state = 'play'; ov.remove(); }
      }
      function release() { holding = false; }
      ctx.on(wrap, 'pointerdown', (e) => { e.preventDefault(); try { wrap.setPointerCapture(e.pointerId); } catch {} press(); });
      ctx.on(wrap, 'pointerup', release);
      ctx.on(wrap, 'pointercancel', release);
      ctx.on(window, 'blur', release);
      const isKey = (e) => e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w';
      ctx.keys((e) => { if (!isKey(e)) return; e.preventDefault(); if (!e.repeat) press(); });
      ctx.on(window, 'keyup', (e) => { if (!isKey(e)) return; e.preventDefault(); release(); });
      ctx.on(document, 'visibilitychange', () => { if (document.hidden && (state === 'play' || state === 'count')) { state = 'paused'; release(); showOverlay(T('Paused', 'Pauze'), T('Hold to continue', 'Houd vast om verder te gaan')); } });

      const progress = () => (FINITE ? Math.min(100, Math.round(((maxX - START_X) / (finishX - START_X)) * 100)) : 0);
      const metres = () => Math.max(0, Math.floor((maxX - START_X) / PX_PER_M));
      const clock = (s) => (s >= 60 ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : Math.floor(s)) + '.' + Math.floor((s * 10) % 10);
      const say = (text, col, dy) => texts.push({ x: me.x, y: me.y - 46 + (dy || 0), text, col: col || '#FBF6EA', life: 1.1 });
      /** Your place: rivals that finished before you, or that are ahead of you now. */
      const myPlace = () => 1 + rivals.filter((r) => (r.done && (!me.done || r.done < me.done)) || (!r.done && !me.done && r.x > me.x)).length;

      function end(win) {
        if (LV && LV.kind === 'flips' && flips < LV.need) win = false;
        if (win) { ctx.sfx.win(); ctx.vibrate([20, 40, 20, 40, 60]); } else { ctx.sfx.bad(); ctx.vibrate([30, 40, 30]); }
        const data = { stars: starCount, starsMax, flips, most, perfects, metres: metres() };
        if (RACE) {
          const pl = myPlace(), riders = rivals.length + 1;
          // your lead on the next rider: the time they still need to the flag
          const lead = pl === 1 ? Math.min(...rivals.map((r) => (finishX - r.x) / Math.max(120, r.vx || 120))) : 0;
          Object.assign(data, { race: true, place: pl, riders, time: +raceT.toFixed(1), lead: +lead.toFixed(1) });
          const pts = LV ? Math.max(0, Math.round(lead * 10)) : [100, 60, 30, 10][pl - 1] + bonus;
          if (!LV) ctx.setBest(bestKey, pts, 'max');
          ctx.timeout(() => ctx.finish({
            win: pl === 1, score: pts, data,
            title: pl === 1 ? T('You won the race!', 'Je hebt de race gewonnen!') : T(`You came ${place(pl)}`, `Je werd ${place(pl)}`),
            text: pl === 1 ? T(`${lead.toFixed(1)} s ahead of the rest, in ${clock(raceT)}.`, `${lead.toFixed(1).replace('.', ',')} s voor de rest, in ${clock(raceT)}.`)
              : T(`${place(pl)} of ${riders}, in ${clock(raceT)}.`, `${place(pl)} van ${riders}, in ${clock(raceT)}.`),
            stats: [[T('Place', 'Plek'), place(pl) + '/' + riders], [T('Time', 'Tijd'), clock(raceT)], [T('Flips', 'Salto\'s'), flips], LV ? [T('Lead', 'Voorsprong'), lead.toFixed(1) + ' s'] : ['Score', pts]],
          }), 1100);
          return;
        }
        if (LV) {
          const isFlips = LV.kind === 'flips';
          ctx.timeout(() => ctx.finish({
            win, score: isFlips ? flips : starCount, data,
            title: win ? T('Made it to the flag!', 'De vlag gehaald!') : me.done ? T('Not enough flips', 'Te weinig salto\'s') : why,
            text: win || me.done ? (isFlips ? T(`You landed ${flips} of the ${LV.need} flips.`, `Je landde ${flips} van de ${LV.need} salto's.`) : T(`You caught ${starCount} of the ${starsMax} stars.`, `Je ving ${starCount} van de ${starsMax} sterren.`))
              : T(`You got ${progress()}% of the way.`, `Je kwam ${progress()}% ver.`),
            stats: isFlips ? [[T('Flips', 'Salto\'s'), flips + '/' + LV.need], [T('Best jump', 'Beste sprong'), most ? most + '×' : '–'], [T('Distance', 'Afstand'), progress() + '%']]
              : [[T('Stars', 'Sterren'), starCount + '/' + starsMax], [T('Flips', 'Salto\'s'), flips], [T('Distance', 'Afstand'), progress() + '%']],
          }), 1100);
          return;
        }
        ctx.setBest(bestKey, score, 'max');
        ctx.timeout(() => ctx.finish({
          win: score > 0 ? true : undefined, score, data,
          title: score > best && best ? T('New best', 'Nieuw record') : why,
          text: T(`You rode ${metres()} m and landed ${flips} ${flips === 1 ? 'flip' : 'flips'}.`, `Je reed ${metres()} m en landde ${flips} ${flips === 1 ? 'salto' : 'salto\'s'}.`),
          stats: [['Score', score], [T('Distance', 'Afstand'), metres() + ' m'], [T('Flips', 'Salto\'s'), flips], [T('Best jump', 'Beste sprong'), most ? most + '×' : '–'], [T('Perfect landings', 'Perfecte landingen'), perfects]],
        }), 1100);
      }

      /** A crash: the rider tumbles off. In a race you get back on after a moment, otherwise the run is over. */
      function crash(b, reason) {
        if (!b.me) { b.out = 0.9; return; }
        if (state !== 'play' || b.out) return;
        why = reason; holding = false;
        const c = Math.cos(b.rot), s = Math.sin(b.rot);
        rider = { x: b.x + (-3 * c + 13 * s), y: b.y + (-3 * s - 13 * c), vx: b.vx * 0.8 + 40, vy: Math.min(b.vy, 0) - 260, rot: b.rot, spin: -6 };
        for (let i = 0; i < 12; i++) dust.push({ x: b.x, y: b.y + RW, vx: (rnd() - 0.5) * 220, vy: -60 - rnd() * 160, life: 0.7, r: 3 + rnd() * 3 });
        ctx.sfx.bad(); ctx.vibrate([30, 40, 30]);
        if (RACE) { b.out = 1.3; b.turbo = 0; return; }
        state = 'dead';
        end(false);
      }
      /** Put a rider back on the track at its last safe spot. */
      function respawn(b) {
        const p = partAt(b.cp) || parts[0];
        b.x = Math.max(p.x0 + 1, b.cp); b.ground = true; b.v = tune('speed') * 0.5; b.vy = 0; b.spinV = 0; b.turbo = 0;
        const s = slopeOf(p, b.x); b.rot = Math.atan(s); b.y = p.f(b.x) - RW * Math.hypot(1, s);
        if (b.me) rider = null;
      }
      function land(b, p, s, pen) {
        const ga = Math.atan(s);
        let d = b.rot - ga;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        // Ride: landings get a little stricter the further you go
        const tol = LV ? LV.tol : D.tol - (RACE ? 0 : Math.min(1, sections / 50) * 0.2);
        if (b.me && Math.abs(d) > tol) { crash(b, T('Crash!', 'Gevallen!')); return; }
        if (b.me && pen > 22) { crash(b, T('Hit the edge!', 'Tegen de rand!')); return; }
        // the turns made on the way: what is left after the difference between take-off and landing slope
        const k = b.me ? Math.round(Math.abs(b.turned - (ga - b.takeoffRot)) / (Math.PI * 2)) : 0;
        const n = Math.hypot(1, s);
        b.v = Math.max(150, (b.vx + b.vy * s) / n);
        if (Math.abs(d) < 0.3) b.v += 30;
        b.ground = true; b.rot = ga; b.spinV = 0;
        b.y = p.f(b.x) - RW * n;
        if (!b.me) return;
        for (let i = 0; i < 6; i++) dust.push({ x: b.x + (rnd() - 0.5) * 30, y: p.f(b.x), vx: (rnd() - 0.5) * 120, vy: -30 - rnd() * 80, life: 0.5, r: 2 + rnd() * 3 });
        if (k > 0) {
          const pts = 10 * k + 5 * k * (k - 1);
          bonus += pts; flips += k; most = Math.max(most, k);
          b.turbo = Math.max(b.turbo, 0.9 + 0.6 * k); b.v += 40 * k;
          say([T('Flip!', 'Salto!'), T('Double flip!', 'Dubbele salto!'), T('Triple flip!', 'Driedubbel!')][Math.min(k, 3) - 1] + ' +' + pts, '#F2C641');
          ctx.tone(660, 0.08, 'triangle', 0.05); ctx.timeout(() => ctx.tone(990, 0.12, 'triangle', 0.05), 70);
          ctx.vibrate(15);
        }
        if (b.airT > 0.45 && Math.abs(d) < 0.15) {
          bonus += 5; perfects++;
          say(T('Perfect +5', 'Perfect +5'), '#BFE3F2', k > 0 ? 20 : 0);
          if (!k) ctx.tone(880, 0.06, 'sine', 0.04);
        } else if (b.airT > 0.3 && !k) ctx.tone(220, 0.06, 'sine', 0.05);
      }

      /** One small physics step of dt seconds for one rider. */
      function step(b, dt, hold) {
        const G = tune('grav');
        if (b.ground) {
          const p = partAt(b.x);
          if (!p) { b.ground = false; return; }
          let s = slopeOf(p, b.x);
          if (p.kind === 'dirt' && b.x < p.x1 - 30) b.cp = b.x;
          // the engine pulls towards the cruising speed (or full throttle while holding), slopes speed you up or slow you down
          const want = tune('speed') * (hold ? tune('boost') : 1) * (b.turbo > 0 ? TURBO : 1) * (b.k ? b.k * tune('rivals') : 1);
          const grip = p.ice ? 0.45 : 1;
          b.v += Math.sign(want - b.v) * Math.min(Math.abs(want - b.v), (hold || b.turbo > 0 ? 320 : 200) * grip * dt);
          b.v += G * 0.3 * (s / Math.hypot(1, s)) * dt;
          b.v = Math.max(120, b.v);
          for (const pd of pads) if (b.x > pd.x && b.x < pd.x + pd.w && b.turbo < 1) { b.turbo = 1.2; if (b.me) ctx.tone(700, 0.1, 'sawtooth', 0.03); }
          let n = Math.hypot(1, s);
          b.vx = b.v / n; b.vy = b.vx * s;
          const nx = b.x + b.vx * dt;
          const np = partAt(nx);
          const by = b.y + b.vy * dt + 0.5 * G * dt * dt; // where a free bike would be
          const lift = () => { b.ground = false; b.x = nx; b.y = by; b.vy += G * dt; b.airT = 0; b.turned = 0; b.takeoffRot = b.rot; b.spinV = 0; };
          if (!np) { lift(); return; }
          s = slopeOf(np, nx); n = Math.hypot(1, s);
          const gy = np.f(nx) - RW * n;
          if (gy > by + 0.5) { lift(); return; }
          b.x = nx; b.y = gy; b.vy = b.vx * s;
          b.rot += (Math.atan(s) - b.rot) * Math.min(1, dt * 30);
        } else {
          b.airT += dt;
          b.vy += G * dt;
          // holding turns the bike backwards; let go and it soon stops turning
          if (hold) b.spinV += (-tune('spin') - b.spinV) * Math.min(1, dt * 10);
          else b.spinV *= Math.exp(-dt * 10);
          b.x += b.vx * dt; b.y += b.vy * dt;
          b.rot += b.spinV * dt; b.turned += b.spinV * dt;
          // let go and the bike slowly lines up with the ground ahead (or the way it flies over a gap)
          if (!hold) {
            const ax = b.x + b.vx * 0.15, ap = partAt(ax);
            let d = (ap ? Math.atan(slopeOf(ap, ax)) : Math.atan2(b.vy, b.vx)) - b.rot;
            d = Math.atan2(Math.sin(d), Math.cos(d));
            const assist = b.me ? (LV ? LV.assist : D.assist * (1 - (RACE ? 0 : Math.min(1, sections / 50) * 0.4))) : 4;
            const r = d * Math.min(1, dt * assist);
            b.rot += r; b.turned += r;
          }
          if (b.y > RIVER + 30) { crash(b, MAPS[(partAt(b.cp) || parts[0]).map].fall); return; }
          if (b.airT < 0.06) return;
          const c = Math.cos(b.rot), sn = Math.sin(b.rot);
          // the helmet touching the ground is a crash
          const hx = b.x + HEAD.x * c - HEAD.y * sn, hy = b.y + HEAD.x * sn + HEAD.y * c, hp = partAt(hx);
          if (b.me && hp && hy + HEAD.r >= hp.f(hx)) { crash(b, T('Crash!', 'Gevallen!')); return; }
          for (const side of [1, -1]) {
            const wx = b.x + side * WB * c, wy = b.y + side * WB * sn, wp = partAt(wx);
            if (!wp) continue;
            const pen = wy + RW - wp.f(wx);
            if (pen < 0) continue;
            const p = partAt(b.x);
            if (!p) { if (pen > 12 && b.me) crash(b, T('Hit the edge!', 'Tegen de rand!')); return; }
            land(b, p, slopeOf(p, b.x), pen);
            return;
          }
        }
      }
      /** A rider that is off the bike falls on, then gets back on. */
      function tick(b, dt, hold) {
        if (b.done) { // past the flag: roll out
          const p = partAt(b.x);
          b.v *= Math.exp(-dt * 1.5); b.x += b.v * dt; if (p) b.y = p.f(b.x) - RW; b.rot = 0;
          b.wheelSpin += (b.v * dt) / RW;
          return;
        }
        if (b.out) {
          b.out = Math.max(0, b.out - dt);
          const p = partAt(b.x);
          if (!b.ground || !p) {
            b.vy += tune('grav') * dt; b.x += b.vx * dt * 0.6; b.y += b.vy * dt; b.rot += b.spinV * dt;
            if (p && b.y + RW > p.f(b.x)) { b.y = p.f(b.x) - RW; b.vy = 0; b.vx *= 0.3; b.ground = true; }
            b.y = Math.min(b.y, RIVER + 60);
          } else { b.v *= Math.exp(-dt * 4); b.x += b.v * dt * 0.5; b.y = p.f(b.x) - RW; }
          if (!b.out) respawn(b);
          return;
        }
        const n = 4;
        for (let i = 0; i < n && !b.out; i++) step(b, dt / n, hold);
        if (b.turbo > 0) b.turbo = Math.max(0, b.turbo - dt);
        b.wheelSpin += ((b.ground ? b.v : Math.hypot(b.vx, b.vy) * 0.6) * dt) / RW;
        b.lean += ((b.ground && hold ? 2.5 : 0) - b.lean) * Math.min(1, dt * 8);
        if (b.x > finishX && !b.done) {
          b.done = raceT || t;
          if (!b.me && RACE) say(T(`${b.name} finished ${place(rivals.filter((r) => r.done).length)}`, `${b.name} is binnen als ${place(rivals.filter((r) => r.done).length)}`), '#FBF6EA', -30);
        }
      }

      ctx.loop((dt) => {
        dt = Math.min(dt, 1 / 30);
        t += dt;
        if (state === 'count') {
          const before = Math.ceil(count);
          count -= dt;
          if (Math.ceil(count) !== before && count > 0) ctx.tone(440, 0.12, 'square', 0.04);
          if (count <= 0) { go(); ctx.tone(880, 0.25, 'square', 0.05); texts.push({ x: me.x + 60, y: me.y - 70, text: T('Go!', 'Start!'), col: '#F2C641', life: 1 }); }
        } else if (state === 'play') {
          if (RACE) raceT += dt;
          tick(me, dt, holding && !me.out);
          for (const r of rivals) tick(r, dt, r.ground);
          maxX = Math.max(maxX, me.x);
          for (const s of stars) {
            if (!s.got && !me.out && Math.hypot(s.x - me.x, s.y - (me.y - 12)) < 26) {
              s.got = true; starCount++; if (!LV) bonus += 5;
              pops.push({ x: s.x, y: s.y, life: 0.6 });
              ctx.tone(1180, 0.08, 'sine', 0.06); ctx.timeout(() => ctx.tone(1480, 0.08, 'sine', 0.05), 60);
            }
          }
          score = metres() + bonus;
          if (RACE) {
            bar.set('p', myPlace() + '/' + (rivals.length + 1)); bar.set('f', flips); bar.set('t', clock(raceT));
          } else if (LV) {
            bar.set('s', LV.kind === 'flips' ? flips + '/' + LV.need : starCount + '/' + starsMax); bar.set('b', progress() + '%');
          } else {
            grow(me.x + W * 2);
            bar.set('s', score); bar.set('f', flips);
            if (score > best && best) bar.set('b', score);
            // forget what is far behind
            while (parts.length > 4 && parts[0].x1 < camX - 400) parts.shift();
            while (stars.length && stars[0].x < camX - 400) stars.shift();
            while (pads.length && pads[0].x < camX - 400) pads.shift();
          }
          if (me.done) { state = 'won'; holding = false; end(true); }
        } else if (state === 'won') {
          tick(me, dt, false);
          for (const r of rivals) tick(r, dt, r.ground);
        } else if (state === 'dead') {
          const b = me, G = tune('grav'), p = partAt(b.x);
          if (!b.ground || !p) {
            b.vy += G * dt; b.x += b.vx * dt * 0.6; b.y += b.vy * dt; b.rot += b.spinV * dt;
            if (p && b.y + RW > p.f(b.x)) { b.y = p.f(b.x) - RW; b.vy = 0; b.vx *= 0.3; b.spinV = 0; b.ground = true; }
            b.y = Math.min(b.y, RIVER + 60);
          } else { b.v *= Math.exp(-dt * 4); b.x += b.v * dt * 0.5; b.y = p.f(b.x) - RW; }
          for (const r of rivals) tick(r, dt, r.ground);
        }
        if (rider) {
          const G = tune('grav');
          rider.vy += G * dt; rider.x += rider.vx * dt; rider.y += rider.vy * dt; rider.rot += rider.spin * dt;
          const rp = partAt(rider.x);
          if (rp && rider.y + 6 > rp.f(rider.x)) { rider.y = rp.f(rider.x) - 6; rider.vy *= -0.3; rider.vx *= 0.6; rider.spin *= 0.6; }
          rider.y = Math.min(rider.y, RIVER + 60);
        }
        // Ride: a new map every 12 sections, with the sky fading over
        const here = partAt(camX + W / 2);
        if (here && here.map !== curMap) { prevMap = curMap; curMap = here.map; fade = 0; banner = { text: MAPS[curMap].name, life: 2.2 }; }
        fade = Math.min(1, fade + dt * 0.7);
        // the camera keeps the bike a third of the way in, and goes up with high jumps
        camX += (me.x - 110 - camX) * Math.min(1, dt * 6);
        camY += (Math.min(0, me.y - 200) - camY) * Math.min(1, dt * 4);
        for (const p of pops) p.life -= dt;
        while (pops.length && pops[0].life <= 0) pops.shift();
        for (const d of dust) { d.vy += 500 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt; }
        for (let i = dust.length - 1; i >= 0; i--) if (dust[i].life <= 0) dust.splice(i, 1);
        for (const s of texts) { s.y -= 30 * dt; s.life -= dt; }
        for (let i = texts.length - 1; i >= 0; i--) if (texts[i].life <= 0) texts.splice(i, 1);
        banner.life -= dt;
        draw();
      });

      function sky(M, alpha) {
        g.globalAlpha = alpha;
        const grad = g.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, M.sky[0]); grad.addColorStop(0.6, M.sky[1]); grad.addColorStop(1, M.sky[2]);
        g.fillStyle = grad; g.fillRect(0, 0, W, H);
        g.fillStyle = M.sun; g.beginPath(); g.arc(W - 70, 90 - camY * 0.1, 30, 0, 7); g.fill();
        g.fillStyle = M.cloud;
        for (const c of clouds) {
          const cx = ((c.x - camX * 0.12) % (W + 160) + W + 160) % (W + 160) - 80, cy = c.y - camY * 0.2;
          g.beginPath(); g.ellipse(cx, cy, 30 * c.s, 11 * c.s, 0, 0, 7); g.ellipse(cx + 20 * c.s, cy - 7 * c.s, 19 * c.s, 11 * c.s, 0, 0, 7); g.fill();
        }
        drawFar(g, M, farObjs, camX, camY, t);
        g.globalAlpha = 1;
      }
      function label(text, x, y, size, fill) {
        g.font = `800 ${size}px system-ui, sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round';
        g.lineWidth = size > 24 ? 6 : 4; g.strokeStyle = INK; g.strokeText(text, x, y);
        g.fillStyle = fill || '#FBF6EA'; g.fillText(text, x, y);
      }
      function draw() {
        if (fade < 1) sky(MAPS[prevMap], 1);
        sky(MAPS[curMap], Math.min(fade, 1));
        const Mw = MAPS[curMap];
        g.save();
        g.translate(-Math.round(camX), -Math.round(camY));
        const L = camX - 40, R = camX + W + 40, bottom = camY + H + 10;
        // water (or lava) at the bottom of the gaps
        g.fillStyle = Mw.water; g.fillRect(L, RIVER, R - L, bottom - RIVER);
        g.fillStyle = Mw.wave;
        const bob = Math.sin(t * 2) * 2;
        for (let wx = Math.floor(L / 40) * 40; wx < R; wx += 40) { g.beginPath(); g.ellipse(wx + 20, RIVER + bob * (curMap === 3 ? 1 : 0), 20, 5, 0, 0, Math.PI); g.fill(); }
        g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(L, RIVER); g.lineTo(R, RIVER); g.stroke();
        // the ground
        for (let i = 0; i < parts.length; i++) {
          const p = parts[i];
          if (p.x1 < L || p.x0 > R) continue;
          const M = MAPS[p.map];
          const a = Math.max(p.x0, L), b = Math.min(p.x1, R);
          g.beginPath(); g.moveTo(a, bottom);
          for (let px = a; px < b; px += 6) g.lineTo(px, p.f(px));
          g.lineTo(b, p.f(b - 0.001)); g.lineTo(b, bottom); g.closePath();
          g.fillStyle = M.ground; g.fill();
          // a side edge only where the ground breaks off: at a gap or a drop
          g.strokeStyle = INK; g.lineWidth = 2;
          const prev = parts[i - 1], next = parts[i + 1];
          if (p.x0 >= L && !(prev && prev.x1 === p.x0 && Math.abs(prev.f(p.x0 - 0.001) - p.f(p.x0)) < 1)) { g.beginPath(); g.moveTo(p.x0, p.f(p.x0)); g.lineTo(p.x0, bottom); g.stroke(); }
          if (p.x1 <= R && !(next && next.x0 === p.x1 && Math.abs(next.f(p.x1) - p.f(p.x1 - 0.001)) < 1)) { g.beginPath(); g.moveTo(p.x1, p.f(p.x1 - 0.001)); g.lineTo(p.x1, bottom); g.stroke(); }
          // a top layer: sand, grass, snow or ash; planks on a ramp, blue on ice
          g.beginPath();
          for (let px = a; px < b; px += 6) g.lineTo(px, p.f(px) + 4);
          g.lineTo(b, p.f(b - 0.001) + 4);
          g.strokeStyle = p.kind === 'ramp' ? M.ramp : p.ice ? '#BFE3F2' : M.top; g.lineWidth = 6; g.stroke();
          g.beginPath();
          for (let px = a; px < b; px += 6) g.lineTo(px, p.f(px));
          g.lineTo(b, p.f(b - 0.001));
          g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke();
          if (p.kind === 'ramp' && p.x1 <= R) { // the lip of a ramp: a little support post
            const ty = p.f(p.x1 - 0.001);
            g.fillStyle = M.post; g.fillRect(p.x1 - 8, ty, 6, bottom - ty); g.strokeRect(p.x1 - 8, ty, 6, bottom - ty);
          }
        }
        // boost pads: yellow arrows on the ground
        for (const pd of pads) {
          if (pd.x + pd.w < L || pd.x > R) continue;
          const p = partAt(pd.x + 1);
          if (!p) continue;
          const gy = p.f(pd.x + 1);
          g.fillStyle = '#F2C641'; g.strokeStyle = INK; g.lineWidth = 1.5;
          g.beginPath(); g.roundRect(pd.x, gy - 3, pd.w, 6, 3); g.fill(); g.stroke();
          g.fillStyle = INK;
          for (let k = 0; k < 3; k++) { const ax = pd.x + 12 + k * 16 + ((t * 30) % 16) - 8; g.beginPath(); g.moveTo(ax - 4, gy - 2); g.lineTo(ax + 1, gy); g.lineTo(ax - 4, gy + 2); g.closePath(); g.fill(); }
        }
        if (finishX < R + 60) drawFinish(g, finishX, finishY);
        for (const s of stars) if (!s.got && s.x > L && s.x < R) drawStar(g, s.x, s.y, t);
        g.fillStyle = 'rgba(214,180,130,.9)';
        for (const d of dust) { g.globalAlpha = Math.max(0, d.life * 1.6); g.beginPath(); g.arc(d.x, d.y, d.r, 0, 7); g.fill(); }
        g.globalAlpha = 1;
        // the other riders first, a little see-through, with their name above them
        for (const r of rivals) {
          if (r.x < L - 40 || r.x > R + 40) continue;
          g.globalAlpha = r.out ? 0.35 + 0.3 * Math.abs(Math.sin(t * 12)) : 0.92;
          drawBike(g, r, r.look, true, t);
          g.globalAlpha = 1;
          g.font = '700 11px system-ui, sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = INK; const ny = r.y - 44 - (rivals.indexOf(r) % 2) * 13; g.strokeText(r.name, r.x, ny); g.fillStyle = '#FBF6EA'; g.fillText(r.name, r.x, ny);
        }
        if (me.out && !rider) g.globalAlpha = 0.5;
        drawBike(g, me, ME, !rider, t);
        g.globalAlpha = 1;
        if (rider) { g.save(); g.translate(rider.x, rider.y); g.rotate(rider.rot); drawRiderBody(g, 0, ME); g.restore(); }
        for (const p of pops) { const a = Math.max(0, p.life / 0.6); g.globalAlpha = a; starPath(g, p.x, p.y - (1 - a) * 20, 11 + (1 - a) * 12, 0); g.strokeStyle = '#F2C641'; g.lineWidth = 3; g.stroke(); g.globalAlpha = 1; }
        for (const s of texts) { g.globalAlpha = Math.min(1, s.life * 2); label(s.text, s.x, s.y, 17, s.col); }
        g.globalAlpha = 1;
        g.restore();
        // riders off the screen: a tag at the edge with how far away they are
        for (const r of rivals) {
          const sx = r.x - camX;
          if (sx > -10 && sx < W + 10) continue;
          const right = sx >= W, m = Math.round(Math.abs(r.x - me.x) / PX_PER_M);
          const tx = right ? W - 44 : 44, ty = 120 + rivals.indexOf(r) * 30;
          g.fillStyle = r.look.frame; g.strokeStyle = INK; g.lineWidth = 2;
          g.beginPath(); g.roundRect(tx - 38, ty - 11, 76, 22, 11); g.fill(); g.stroke();
          g.font = '700 11px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#FBF6EA';
          g.fillText(`${right ? '' : '◀ '}${r.name} ${m} m${right ? ' ▶' : ''}`, tx, ty + 4);
        }
        if (state === 'count') label(String(Math.max(1, Math.ceil(count))), W / 2, 220, 64, '#F2C641');
        // Ride: the score big at the top
        if (!FINITE && state !== 'ready') label(String(score), W / 2, 60, 40);
        if (RACE && state !== 'ready') label(place(myPlace()), W / 2, 60, 34);
        if (banner.life > 0) { g.globalAlpha = Math.min(1, banner.life * 2); label(banner.text, W / 2, FINITE && !RACE ? 60 : 100, 22, '#F2C641'); g.globalAlpha = 1; }
      }
      draw();
    },
  });
})(window.App);
