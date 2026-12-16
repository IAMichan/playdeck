/* Draw the Road: a little car waits on the left, the flag stands on the right, and in between are gaps, hills, towers
   and spikes. Draw lines with a limited pot of ink: every line becomes solid road. Press Go and the car drives by
   itself (two wheels on a rigid axle, gravity and a motor) across whatever you drew. Redraw at any time.
   The course is generated from the seed and is always solvable: the ink pot holds at least the length of a road that
   runs above every hill and spike (the upper hull from the start to the flag), and no rising part of that road is
   steeper than the car can climb. The less ink you use, the better. */
(function (App) {
  'use strict';
  const T = App.T;
  const W = 480, H = 400, K = '#231F2A';
  const WR = 9, AXLE = 36, LINE = 3, SUB = 4, SX = 100, FX = W - 90, MAXUP = 0.62;
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'speed', name: T('Car speed', 'Snelheid van de auto'), min: 90, max: 260, step: 10, def: 160, fmt: pct(160) },
    { key: 'grav', name: T('Gravity', 'Zwaartekracht'), min: 500, max: 1400, step: 50, def: 900, fmt: pct(900) },
    { key: 'power', name: T('Engine', 'Motor'), desc: T('How steep a slope the car can climb.', 'Hoe steil de auto een helling op kan.'), min: 0.7, max: 1.3, step: 0.05, def: 0.85, fmt: pct(0.85) },
    { key: 'ink', name: T('Ink', 'Inkt'), desc: T('How much ink is in the pot.', 'Hoeveel inkt er in de pot zit.'), min: 1, max: 2.5, step: 0.1, def: 1, fmt: pct(1), restart: true },
  ];
  const DIFF = {
    easy: { n: [1, 2], gap: 46, spk: 0, ink: 1.5, hv: 30 },
    normal: { n: [1, 3], gap: 58, spk: 0.25, ink: 1.25, hv: 50 },
    hard: { n: [2, 3], gap: 70, spk: 0.45, ink: 1.08, hv: 70 },
  };

  /* 30 levels in three worlds, then endless. n: pieces between start and flag, gap: their spacing, spk: chance of
     spikes, ink: ink as a factor of the safe road, hv: how much the heights vary. */
  const WORLDS = ['meadow', 'canyon', 'volcano'];
  function drLevel(n) {
    let o;
    if (n <= 30) {
      const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
      o = { n: Math.min(3, 1 + Math.floor((i + w * 4) / 5)), gap: 40 + w * 10 + i * 2, spk: w === 0 ? 0 : 0.15 + w * 0.15, ink: Math.round((1.55 - w * 0.15 - i * 0.015) * 100) / 100, hv: 25 + w * 15 + i * 2, w };
    } else {
      const k = n - 30;
      o = { n: 3, gap: Math.round(App.levels.grow(k, 70, 90, 30)), spk: 0.5, ink: Math.round(App.levels.grow(k, 1.1, 1.02, 30) * 100) / 100, hv: Math.round(App.levels.grow(k, 70, 95, 30)), w: k % 3 };
    }
    o.seed = n * 4099 + 7;
    return {
      options: o,
      goal: T('Get the car to the flag', 'Breng de auto naar de vlag'),
      stars: (r) => { if (!r.win) return 0; const d = r.data || {}; return d.used <= d.p3 ? 3 : d.used <= d.p2 ? 2 : 1; },
      starsText: T('Stars: the less ink you use, the more stars', 'Sterren: hoe minder inkt je gebruikt, hoe meer sterren'),
    };
  }

  /* ---------- the course ---------- */
  function makeCourse(rng, o) {
    const y0 = 220 + rng.int(70), y1 = Math.max(180, Math.min(300, y0 + rng.int(121) - 60));
    const base = (x) => y0 + ((y1 - y0) * (x - SX)) / (FX - SX);
    for (let attempt = 0; attempt < 30; attempt++) {
      const n = o.n[0] + rng.int(o.n[1] - o.n[0] + 1), span = FX - SX;
      const gaps = Array.from({ length: n + 1 }, () => o.gap * (0.7 + rng.next() * 0.6));
      let G = gaps.reduce((a, b) => a + b, 0);
      const minP = 46 * n;
      if (span - G < minP) { const f = (span - minP) / G; for (let i = 0; i < gaps.length; i++) gaps[i] *= f; G = span - minP; }
      const P = span - G, cuts = Array.from({ length: n }, () => 0.6 + rng.next());
      const cs = cuts.reduce((a, b) => a + b, 0);
      const pieces = [];
      let x = SX;
      for (let i = 0; i < n; i++) {
        x += gaps[i];
        const w = (P * cuts[i]) / cs, a = x, b = x + w;
        const hill = rng.next() < 0.5, top = Math.round(Math.max(110, Math.min(330, base((a + b) / 2) + (rng.next() - 0.55) * o.hv * 2)));
        const pc = { a: Math.round(a), b: Math.round(b), top, hill, spikes: null };
        if (!hill && w > 60 && rng.next() < o.spk) { const sw = w * (0.35 + rng.next() * 0.25), s0 = a + (w - sw) / 2; pc.spikes = [Math.round(s0), Math.round(s0 + sw)]; }
        pieces.push(pc);
        x = b;
      }
      const C = { y0, y1, pieces };
      C.tops = pieces.map(topLine);
      // the safe road: the upper hull over everything, which must not climb too steeply
      const hull = upperHull(C);
      let ok = true, len = 0;
      for (let i = 1; i < hull.length; i++) {
        const dx = hull[i][0] - hull[i - 1][0], dy = hull[i][1] - hull[i - 1][1];
        if (dy < 0 && -dy > dx * MAXUP) ok = false;
        len += Math.hypot(dx, dy);
      }
      if (!ok) continue;
      C.hull = hull; C.safe = len;
      C.par = parInk(C);
      return C;
    }
    // fallback: one flat tower in the middle
    const C = { y0, y1, pieces: [{ a: 190, b: 300, top: Math.round(base(245)) + 20, hill: false, spikes: null }] };
    C.tops = C.pieces.map(topLine);
    C.hull = upperHull(C);
    C.safe = 0; for (let i = 1; i < C.hull.length; i++) C.safe += Math.hypot(C.hull[i][0] - C.hull[i - 1][0], C.hull[i][1] - C.hull[i - 1][1]);
    C.par = parInk(C);
    return C;
  }
  function topLine(p) {
    if (!p.hill) return [[p.a, p.top], [p.b, p.top]];
    const out = [];
    for (let i = 0; i <= 12; i++) { const k = i / 12; out.push([p.a + (p.b - p.a) * k, p.top + 26 * (1 - Math.sin(Math.PI * k))]); }
    return out;
  }
  function upperHull(C) {
    const pts = [[SX, C.y0]];
    C.pieces.forEach((p, i) => { for (const q of C.tops[i]) { const sp = p.spikes && q[0] >= p.spikes[0] - 4 && q[0] <= p.spikes[1] + 4; pts.push([q[0], q[1] - (sp ? 26 : 12)]); } if (p.spikes) for (const sx of p.spikes) pts.push([sx, p.top - 26]); });
    pts.push([FX, C.y1]);
    pts.sort((a, b) => a[0] - b[0]);
    const hull = [];
    for (const p of pts) {
      // y grows downwards: keep the points that are highest on screen
      while (hull.length >= 2) {
        const a = hull[hull.length - 2], b = hull[hull.length - 1];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) <= 0) hull.pop(); else break;
      }
      hull.push(p);
    }
    return hull;
  }
  function parInk(C) {
    // roughly the least ink: span every gap between two tops and every patch of spikes
    let par = 0, px = SX, py = C.y0;
    C.pieces.forEach((p, i) => {
      const tl = C.tops[i];
      par += Math.hypot(tl[0][0] - px, tl[0][1] - py);
      if (p.spikes) par += p.spikes[1] - p.spikes[0] + 16;
      px = tl[tl.length - 1][0]; py = tl[tl.length - 1][1];
    });
    par += Math.hypot(FX - px, C.y1 - py);
    return Math.round(par);
  }

  const css = `
  .dr-wrap { max-width: min(640px, calc((100vh - 330px) * ${W} / ${H} + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px;
    background: var(--p-green); box-shadow: 0 4px 0 var(--dr-sh); --dr-sh: var(--ill-shadow); cursor: crosshair; user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .dr-wrap { --dr-sh: rgba(0, 0, 0, .6); }
  .dr-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .dr-tools { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
  .dr-tools .btn { min-width: 92px; }
  .dr-hint { font-size: 13px; color: var(--muted); text-align: center; max-width: 560px; }
  `;

  const ART = '<g stroke-linejoin="round" stroke-linecap="round">' +
    '<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" stroke="#231F2A" stroke-width="2"/>' +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)" stroke="none"/>' +
    '<ellipse cx="24" cy="42" rx="16" ry="2.6" fill="rgba(35,31,42,.24)" stroke="none"/>' +
    '<path d="M3 31c8-1 13-9 21-9s14 6 21 5" fill="none" stroke="#231F2A" stroke-width="5"/>' +
    '<path d="M3 31c8-1 13-9 21-9s14 6 21 5" fill="none" stroke="#5B6B85" stroke-width="2.4"/>' +
    '<path d="M40 27V9" stroke="#231F2A" stroke-width="2"/><path d="M40 9l6 2.5-6 2.5z" fill="#F2C641" stroke="#231F2A" stroke-width="1.6"/>' +
    '<g transform="rotate(-14 21 18)"><rect x="10" y="12" width="22" height="8" rx="3" fill="#F2C641" stroke="#231F2A" stroke-width="2"/>' +
    '<path d="M14 12l2.5-5h8l3 5z" fill="#9FD8F2" stroke="#231F2A" stroke-width="2"/>' +
    '<circle cx="15" cy="21" r="3.4" fill="#3E4A60" stroke="#231F2A" stroke-width="2"/><circle cx="27" cy="21" r="3.4" fill="#3E4A60" stroke="#231F2A" stroke-width="2"/>' +
    '<path d="M12.5 14.5h4" stroke="rgba(255,255,255,.75)" stroke-width="1.6"/></g>' +
    '<path d="M34 34l6-6 3 3-6 6-4 1z" fill="#FBF6EA" stroke="#231F2A" stroke-width="1.6"/></g>';

  App.register({
    id: 'draw-road',
    name: T('Draw the Road', 'Teken de weg'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-16',
    badge: T('New', 'Nieuw'),
    desc: T('Draw a road with a little ink and watch the car drive it over gaps and hills to the flag.', 'Teken met een beetje inkt een weg en kijk hoe de auto erover over gaten en heuvels naar de vlag rijdt.'),
    tags: 'draw tekenen line lijn road weg car auto physics natuurkunde bridge brug puzzle puzzel ink inkt',
    icon: '<path d="M2 17c5 0 7-6 11-6s6 4 9 4"/><rect x="6" y="4" width="10" height="5" rx="1.5"/><circle cx="8" cy="10" r="1.5"/><circle cx="14" cy="10" r="1.5"/>',
    art: ART,
    score: { unit: 'points', better: 'max' },
    daily: true,
    undo: true,
    css,
    tune: TUNE,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + v : null; },
    controls: [
      { touch: T('Drag on the course', 'Sleep over het parcours'), keys: ['Arrows'], pad: 'dpad', do: T('Draw a line (keys: move the pen)', 'Een lijn tekenen (toetsen: de pen bewegen)') },
      { keys: 'Space', pad: 'X', do: T('Hold to put the pen down', 'Vasthouden om de pen neer te zetten') },
      { keys: 'Enter', pad: 'A', touch: T('Tap Go', 'Tik op Rijden'), do: T('Drive, or put the car back', 'Rijden, of de auto terugzetten') },
      { keys: ['Ctrl+Z', 'Backspace'], pad: 'LB', touch: T('Tap Undo', 'Tik op Ongedaan maken'), do: T('Take back the last line', 'De laatste lijn terugnemen') },
    ],
    help: T(`<p>Get the little car to the flag. <b>Draw</b> lines on the course with your finger or the mouse: every line becomes solid road. Then press <b>Go</b> and the car drives by itself.</p>
      <ul><li>You only have so much <b>ink</b>: the bar at the top shows what is left. There is always enough for a road over everything.</li><li>Use the hills and towers: only bridge the gaps, and keep off the <b>spikes</b>.</li><li>The car falls into gaps, crashes on its roof and can't climb walls that are too steep. Then it goes back to the start: change your road and try again. You can draw while it drives, too.</li><li><b>Undo</b> takes back the last line, <b>Clear</b> wipes them all.</li></ul>
      <p>The less ink you use, the more points (and stars in the <b>levels</b>).</p>`,
    `<p>Breng het autootje naar de vlag. <b>Teken</b> lijnen op het parcours met je vinger of de muis: elke lijn wordt een stevige weg. Druk dan op <b>Rijden</b> en de auto rijdt vanzelf.</p>
      <ul><li>Je hebt maar zoveel <b>inkt</b>: de balk bovenin toont wat er over is. Er is altijd genoeg voor een weg over alles heen.</li><li>Gebruik de heuvels en torens: overbrug alleen de gaten, en blijf van de <b>spijkers</b> af.</li><li>De auto valt in gaten, crasht op zijn dak en kan niet tegen te steile wanden op. Dan gaat hij terug naar de start: pas je weg aan en probeer het opnieuw. Je kunt ook tekenen terwijl hij rijdt.</li><li><b>Ongedaan maken</b> neemt de laatste lijn terug, <b>Wissen</b> haalt ze allemaal weg.</li></ul>
      <p>Hoe minder inkt je gebruikt, hoe meer punten (en sterren in de <b>levels</b>).</p>`),
    tutorial: {
      seed: 5,
      options: { level: 'easy' },
      steps: [
        { target: '.dr-wrap canvas', text: T('Draw a line from the car across the gap: it becomes a road.', 'Teken een lijn van de auto over het gat: die wordt een weg.'), waitFor: 'draw' },
        { target: '.dr-go', text: T('Now press Go and watch the car drive.', 'Druk nu op Rijden en kijk hoe de auto rijdt.'), waitFor: 'go' },
        { text: T('Didn\'t make it? Change your road and try again. The less ink you use, the more points.', 'Niet gehaald? Pas je weg aan en probeer het opnieuw. Hoe minder inkt, hoe meer punten.') },
      ],
    },
    levels: {
      count: 30,
      get: drLevel,
      endless: (k, n) => drLevel(n),
      worlds: [[T('Meadow', 'Weide'), 1], [T('Canyon', 'Kloof'), 11], [T('Volcano', 'Vulkaan'), 21]],
    },
    achievements: [
      { id: 'thrifty', name: T('Thrifty', 'Zuinig'), desc: T('Reach the flag with half of the ink left.', 'Haal de vlag met de helft van de inkt over.'), icon: 'starFill', test: (e) => !!(e.win && e.data && e.data.left >= 50) },
      { id: 'first', name: T('First try', 'In één keer'), desc: T('Reach the flag on the first drive.', 'Haal de vlag bij de eerste rit.'), icon: 'bolt', test: (e) => !!(e.win && e.data && e.data.tries === 1) },
      { id: 'hard', name: T('Road builder', 'Wegenbouwer'), desc: T('Reach the flag on Hard.', 'Haal de vlag op Moeilijk.'), icon: 'trophy', test: (e) => !!(e.win && e.options && e.options.level === 'hard') },
      { id: 'volcano', name: T('Hot wheels', 'Hete banden'), desc: T('Pass a Volcano level.', 'Haal een level in de Vulkaan.'), icon: 'flame', test: (e) => e.mode === 'level' && e.win && e.level >= 21 },
    ],

    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const LO = lvl ? Object.assign(drLevel(ctx.session.level || 1).options, ctx.session.options || {}) : null;
      const diff = lvl ? null : ctx.option('level', 'normal');
      const D = lvl ? { n: [+LO.n, +LO.n], gap: +LO.gap, spk: +LO.spk, ink: +LO.ink, hv: +LO.hv } : DIFF[diff] || DIFF.normal;
      const world = lvl ? WORLDS[+LO.w % 3] : WORLDS[ctx.rng.int(3)];
      const C = makeCourse(lvl ? App.makeRng(+LO.seed) : ctx.rng, D);
      const INK = Math.round(C.safe * D.ink * ctx.tune('ink') + 30);
      const p3 = Math.min(INK, Math.round(C.par * 1.3 + 25)), p2 = Math.min(INK, Math.round(C.par * 1.8 + 50));
      const best = lvl ? 0 : ctx.best('score') || 0;

      const bar = ctx.bar([
        { key: 'i', label: T('Ink left', 'Inkt over'), value: '100%', hl: true },
        { key: 't', label: T('Drives', 'Ritten'), value: 0 },
        lvl ? { key: 'p', label: T('3 stars', '3 sterren'), value: Math.round((100 * (INK - p3)) / INK) + '%' } : { key: 'b', label: T('Best', 'Record'), value: best || '–' },
      ]);
      root.appendChild(bar);
      if (!lvl && (!ctx.locked || 'level' in (ctx.session.options || {}))) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const { wrap, cv, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('dr-wrap');
      cv.setAttribute('aria-label', T('The course. Draw lines to build a road for the car.', 'Het parcours. Teken lijnen om een weg voor de auto te bouwen.'));
      const goBtn = ctx.btn(T('Go', 'Rijden'), () => toggle(), 'primary dr-go', 'play');
      const undoBtn = ctx.btn(T('Undo', 'Ongedaan maken'), () => undo(), '', 'undo');
      const clearBtn = ctx.btn(T('Clear', 'Wissen'), () => clear(), '', 'erase');
      root.appendChild(h('div', { class: 'dr-tools' }, goBtn, undoBtn, clearBtn));
      root.appendChild(h('div', { class: 'dr-hint' }, T('Draw a road on the course, then press Go. Redraw any time.', 'Teken een weg op het parcours en druk op Rijden. Je mag altijd opnieuw tekenen.')));
      const calm = App.reducedMotion();

      /* ---------- solid things: terrain and drawn lines, as segments ---------- */
      const terrain = [];
      const seg = (ax, ay, bx, by, spike) => terrain.push({ ax, ay, bx, by, th: 0, spike: !!spike });
      // start and flag platforms: towers from the bottom
      seg(0, C.y0, SX, C.y0); seg(SX, C.y0, SX, H + 50);
      seg(FX, C.y1, W, C.y1); seg(FX, C.y1, FX, H + 50);
      C.pieces.forEach((p, i) => {
        const tl = C.tops[i];
        seg(p.a, H + 50, tl[0][0], tl[0][1]);
        for (let j = 1; j < tl.length; j++) {
          const a = tl[j - 1], b = tl[j];
          if (p.spikes && a[0] >= p.spikes[0] && b[0] <= p.spikes[1]) seg(a[0], a[1], b[0], b[1], true);
          else if (p.spikes && a[0] < p.spikes[0] && b[0] > p.spikes[0]) { seg(a[0], a[1], p.spikes[0], a[1]); seg(p.spikes[0], a[1], p.spikes[1], a[1], true); seg(p.spikes[1], a[1], b[0], b[1]); }
          else seg(a[0], a[1], b[0], b[1]);
        }
        seg(tl[tl.length - 1][0], tl[tl.length - 1][1], p.b, H + 50);
        // spikes stick up: their tips are spikes too
        if (p.spikes) seg(p.spikes[0], p.top - 12, p.spikes[1], p.top - 12, true);
      });
      const lines = []; // each: { pts: [[x, y]], len }
      let inkUsed = 0, cur = null;
      const inkLeft = () => Math.max(0, INK - inkUsed);
      const lineSegs = () => { const out = []; for (const l of lines) for (let i = 1; i < l.pts.length; i++) out.push({ ax: l.pts[i - 1][0], ay: l.pts[i - 1][1], bx: l.pts[i][0], by: l.pts[i][1], th: LINE }); return out; };
      let segs = terrain.slice();
      const rebuild = () => { segs = terrain.concat(lineSegs()); };

      /* ---------- the car: two wheels on a rigid axle ---------- */
      const car = { a: { x: 0, y: 0, vx: 0, vy: 0, g: false, nx: 0, ny: 0, rot: 0 }, b: { x: 0, y: 0, vx: 0, vy: 0, g: false, nx: 0, ny: 0, rot: 0 } };
      let state = 'draw', tries = 0, bestX = 0, stuckT = 0, flipT = 0, msg = null, t = 0, won = false, over = false;
      const parts = [];
      function park() {
        Object.assign(car.a, { x: 30, y: C.y0 - WR - 0.5, vx: 0, vy: 0, g: true });
        Object.assign(car.b, { x: 30 + AXLE, y: C.y0 - WR - 0.5, vx: 0, vy: 0, g: true });
        bestX = car.b.x; stuckT = 0; flipT = 0;
      }
      park();
      function setGo() {
        goBtn.lastChild.textContent = state === 'drive' ? T('Stop', 'Stoppen') : T('Go', 'Rijden');
        goBtn.replaceChild(App.icon(state === 'drive' ? 'restart' : 'play'), goBtn.firstChild);
        ctx.canUndo(lines.length > 0);
        undoBtn.disabled = !lines.length; clearBtn.disabled = !lines.length;
      }
      function sync() {
        const left = Math.round((100 * inkLeft()) / INK);
        bar.set('i', left + '%'); bar.set('t', tries);
        ctx.live(left * 10);
      }
      function toggle() {
        if (over) return;
        if (state === 'drive') { state = 'draw'; park(); msg = null; ctx.sfx.tap(); setGo(); return; }
        if (state === 'reset') return;
        state = 'drive'; tries++; msg = null; park(); ctx.sfx.tap(); ctx.tutorialStep('go');
        setGo(); sync();
      }
      function undo() {
        const l = lines.pop();
        if (!l) return;
        inkUsed -= l.len; rebuild(); setGo(); sync(); ctx.sfx.tap();
      }
      function clear() { if (!lines.length) return; lines.length = 0; inkUsed = 0; rebuild(); setGo(); sync(); ctx.sfx.tap(); }
      ctx.onUndo(undo);

      function fail(text) {
        if (state !== 'drive') return;
        state = 'reset'; msg = { text, t: 1.3 };
        ctx.sfx.bad(); ctx.vibrate([20, 30, 20]);
        if (!calm) for (let i = 0; i < 12; i++) parts.push({ x: (car.a.x + car.b.x) / 2, y: (car.a.y + car.b.y) / 2, vx: (Math.random() - 0.5) * 200, vy: -Math.random() * 200, life: 0.7 });
        ctx.timeout(() => { if (state === 'reset') { state = 'draw'; park(); setGo(); } }, 1300);
      }
      function finish() {
        if (over) return;
        over = true; won = true; state = 'won';
        const left = Math.round((100 * inkLeft()) / INK), sc = left * 10 + Math.max(0, 100 - (tries - 1) * 20);
        if (!lvl) ctx.setBest('score', sc, 'max');
        ctx.sfx.good(); ctx.vibrate(20); setGo();
        ctx.timeout(() => ctx.finish({
          win: true, score: sc, data: { used: Math.round(inkUsed), p3, p2, left, tries },
          title: !lvl && best && sc > best ? T('New best', 'Nieuw record') : T('Made it!', 'Gehaald!'),
          text: T(left + '% of the ink left, ' + (tries === 1 ? 'on the first drive.' : 'after ' + tries + ' drives.'), left + '% van de inkt over, ' + (tries === 1 ? 'bij de eerste rit.' : 'na ' + tries + ' ritten.')),
          stats: [[T('Ink left', 'Inkt over'), left + '%'], [T('Drives', 'Ritten'), tries], [T('Points', 'Punten'), sc]],
        }), 900);
      }

      function wheel(w, dt, grav) {
        w.vy += grav * dt;
        const sp = Math.hypot(w.vx, w.vy);
        if (sp > 900) { w.vx *= 900 / sp; w.vy *= 900 / sp; }
        w.x += w.vx * dt; w.y += w.vy * dt;
        w.g = false; w.nx = 0; w.ny = 0;
        let spike = false;
        for (const s of segs) {
          const ex = s.bx - s.ax, ey = s.by - s.ay, l2 = ex * ex + ey * ey || 1;
          const k = Math.max(0, Math.min(1, ((w.x - s.ax) * ex + (w.y - s.ay) * ey) / l2));
          const dx = w.x - (s.ax + ex * k), dy = w.y - (s.ay + ey * k), d = Math.hypot(dx, dy), rr = WR + s.th;
          if (d >= rr || d < 1e-6) continue;
          const nx = dx / d, ny = dy / d;
          w.x += nx * (rr - d); w.y += ny * (rr - d);
          const vn = w.vx * nx + w.vy * ny;
          if (vn < 0) { w.vx -= vn * nx; w.vy -= vn * ny; }
          w.g = true; w.nx += nx; w.ny += ny;
          if (s.spike) spike = true;
        }
        return spike;
      }
      function physics(dt) {
        const grav = ctx.tune('grav'), S = ctx.tune('speed'), A = ctx.tune('power') * grav;
        let spike = false;
        for (const w of [car.a, car.b]) {
          if (wheel(w, dt, grav)) spike = true;
          if (w.g) {
            const n = Math.hypot(w.nx, w.ny) || 1, nx = w.nx / n, ny = w.ny / n, tx = -ny, ty = nx;
            const vt = w.vx * tx + w.vy * ty;
            if (vt < S) { const dv = Math.min(A * dt, S - vt); w.vx += tx * dv; w.vy += ty * dv; }
            w.vx *= 1 - 0.3 * dt; w.vy *= 1 - 0.3 * dt;
          }
          w.rot += (w.vx / WR) * dt;
        }
        // the axle keeps the wheels apart
        const dx = car.b.x - car.a.x, dy = car.b.y - car.a.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, diff = (len - AXLE) / 2;
        car.a.x += ux * diff; car.a.y += uy * diff; car.b.x -= ux * diff; car.b.y -= uy * diff;
        const rv = (car.b.vx - car.a.vx) * ux + (car.b.vy - car.a.vy) * uy;
        car.a.vx += (ux * rv) / 2; car.a.vy += (uy * rv) / 2; car.b.vx -= (ux * rv) / 2; car.b.vy -= (uy * rv) / 2;
        return spike;
      }
      function roofHit() {
        const mx = (car.a.x + car.b.x) / 2, my = (car.a.y + car.b.y) / 2, dx = (car.b.x - car.a.x) / AXLE, dy = (car.b.y - car.a.y) / AXLE;
        const rx = mx + dy * 22, ry = my - dx * 22;
        for (const s of segs) {
          const ex = s.bx - s.ax, ey = s.by - s.ay, l2 = ex * ex + ey * ey || 1;
          const k = Math.max(0, Math.min(1, ((rx - s.ax) * ex + (ry - s.ay) * ey) / l2));
          if (Math.hypot(rx - (s.ax + ex * k), ry - (s.ay + ey * k)) < 5 + s.th) return true;
        }
        return false;
      }

      /* ---------- drawing lines: finger, mouse or the keyboard pen ---------- */
      function addPoint(x, y) {
        if (!cur) return;
        const last = cur.pts[cur.pts.length - 1], d = Math.hypot(x - last[0], y - last[1]);
        if (d < 7) return;
        const room = inkLeft();
        if (room <= 0.5) return;
        const k = Math.min(1, room / d), nx = last[0] + (x - last[0]) * k, ny = last[1] + (y - last[1]) * k;
        cur.pts.push([nx, ny]); cur.len += d * k; inkUsed += d * k;
        rebuild(); sync();
        if (k < 1) ctx.tone(220, 0.06, 'square', 0.03);
      }
      function startLine(x, y) {
        if (over || inkLeft() <= 0.5) { if (!over) ctx.sfx.bad(); return; }
        cur = { pts: [[x, y]], len: 0 };
        lines.push(cur);
      }
      function endLine() {
        if (!cur) return;
        if (cur.pts.length < 2) lines.splice(lines.indexOf(cur), 1);
        else ctx.tutorialStep('draw');
        cur = null; rebuild(); setGo(); sync();
      }
      let dragId = null;
      ctx.on(cv, 'pointerdown', (e) => {
        e.preventDefault();
        if (dragId != null) return;
        try { cv.setPointerCapture(e.pointerId); } catch (_e) { /* not supported */ }
        dragId = e.pointerId;
        const p = pt(e);
        startLine(p.x, p.y);
      });
      ctx.on(cv, 'pointermove', (e) => { if (e.pointerId !== dragId) return; const p = pt(e); addPoint(p.x, p.y); });
      const up = (e) => { if (e.pointerId !== dragId) return; dragId = null; endLine(); };
      ctx.on(cv, 'pointerup', up);
      ctx.on(cv, 'pointercancel', up);
      const pen = { x: SX + 10, y: C.y0, show: 0, down: false };
      const keys = ctx.input ? ctx.input.buttons({ left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], pen: [' ', 'GamepadX'], go: ['Enter'], undo: ['Backspace'] }) : null;

      ctx.loop((dt) => {
        dt = Math.min(dt, 1 / 30);
        t += dt;
        if (keys) {
          const mx = (keys.held('right') ? 1 : 0) - (keys.held('left') ? 1 : 0), my = (keys.held('down') ? 1 : 0) - (keys.held('up') ? 1 : 0);
          if (mx || my) { pen.show = 4; pen.x = Math.max(4, Math.min(W - 4, pen.x + mx * 150 * dt)); pen.y = Math.max(4, Math.min(H - 4, pen.y + my * 150 * dt)); }
          const down = keys.held('pen');
          if (down && !pen.down) { pen.show = 4; startLine(pen.x, pen.y); }
          if (down && pen.down) addPoint(pen.x, pen.y);
          if (!down && pen.down) endLine();
          pen.down = down && !!cur;
          if (keys.pressed('go')) toggle();
          if (keys.pressed('undo')) undo();
        }
        pen.show = Math.max(0, pen.show - dt);
        if (state === 'drive') {
          const n = Math.max(1, Math.round((dt * 240) / SUB) * SUB);
          for (let i = 0; i < n && state === 'drive'; i++) {
            if (physics(dt / n)) fail(T('Ouch, spikes!', 'Au, spijkers!'));
          }
          if (state === 'drive') {
            const mx = (car.a.x + car.b.x) / 2, my = (car.a.y + car.b.y) / 2;
            if (my > H + 30) fail(T('Fell into the gap', 'In het gat gevallen'));
            else if (roofHit()) fail(T('Crashed!', 'Gecrasht!'));
            else if (car.a.x > W - 52 && car.a.y < C.y1 + 4) finish();
            else {
              if (mx > bestX + 3) { bestX = mx; stuckT = 0; } else { stuckT += dt; if (stuckT > 2.5) fail(T('Stuck', 'Vastgelopen')); }
              const up = (car.b.x - car.a.x) / AXLE; // the car points left: upside down or climbing a wall backwards
              if (up < -0.2) { flipT += dt; if (flipT > 0.8) fail(T('Flipped over', 'Omgeslagen')); } else flipT = 0;
            }
          }
        }
        if (msg) { msg.t -= dt; if (msg.t <= 0) msg = null; }
        for (const q of parts) { q.vy += 500 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
        for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
        draw();
      });

      /* ---------- drawing ---------- */
      const THEME = {
        meadow: { sky: ['#9FD8F2', '#E9F6FB'], grass: '#4E9F5E', grassD: '#3B7F49', soil: '#A8743F', soilD: '#8A5E33', far: 'rgba(78,159,94,.35)', pit: '#3A78C9' },
        canyon: { sky: ['#F6C98A', '#FBEBD0'], grass: '#D9A066', grassD: '#B87A3E', soil: '#C98466', soilD: '#A1624A', far: 'rgba(201,132,102,.35)', pit: '#3A78C9' },
        volcano: { sky: ['#6E4B7A', '#D88A7A'], grass: '#6E6470', grassD: '#4E4652', soil: '#4E4652', soilD: '#3A333D', far: 'rgba(35,31,42,.35)', pit: '#E2572B' },
      }[world];
      const outlined = (text, cx, cy, size, fill) => { g.font = '800 ' + size + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = Math.max(4, size / 7); g.strokeStyle = K; g.strokeText(text, cx, cy); g.fillStyle = fill; g.fillText(text, cx, cy); };
      let sd = 777 + C.y0;
      const lcg = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      const clouds = Array.from({ length: 4 }, (_, i) => ({ x: 40 + i * 120 + lcg() * 40, y: 40 + lcg() * 70, s: 0.7 + lcg() * 0.5 }));
      const far = Array.from({ length: 7 }, (_, i) => ({ x: i * 80 - 20 + lcg() * 30, r: 60 + lcg() * 50 }));
      function block(xa, xb, top, idx) {
        g.fillStyle = THEME.soil; g.strokeStyle = K; g.lineWidth = 2;
        g.beginPath(); g.moveTo(xa, H + 4);
        const tl = idx == null ? [[xa, top], [xb, top]] : C.tops[idx];
        for (const q of tl) g.lineTo(q[0], q[1]);
        g.lineTo(xb, H + 4); g.closePath(); g.fill(); g.stroke();
        // a band of grass along the top
        g.save(); g.clip();
        g.strokeStyle = THEME.grass; g.lineWidth = 16; g.lineJoin = 'round';
        g.beginPath(); tl.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke();
        g.fillStyle = THEME.soilD;
        for (let x = xa + 12; x < xb - 6; x += 26) for (let y = top + 30 + ((x * 7) % 20); y < H; y += 44) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
        g.restore();
        g.strokeStyle = K; g.lineWidth = 2; g.beginPath(); g.moveTo(xa, H + 4);
        for (const q of tl) g.lineTo(q[0], q[1]);
        g.lineTo(xb, H + 4); g.stroke();
      }
      function spikes(p) {
        g.fillStyle = '#B9C0CC'; g.strokeStyle = K; g.lineWidth = 1.6;
        const n = Math.max(2, Math.round((p.spikes[1] - p.spikes[0]) / 12)), w = (p.spikes[1] - p.spikes[0]) / n;
        for (let i = 0; i < n; i++) {
          const x = p.spikes[0] + i * w;
          g.beginPath(); g.moveTo(x, p.top); g.lineTo(x + w / 2, p.top - 14); g.lineTo(x + w, p.top); g.closePath(); g.fill(); g.stroke();
        }
      }
      function carShape() {
        const a = car.a, b = car.b, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, ang = Math.atan2(b.y - a.y, b.x - a.x);
        g.save(); g.translate(mx, my); g.rotate(ang);
        g.strokeStyle = K; g.lineWidth = 2; g.lineJoin = 'round';
        g.fillStyle = '#9FD8F2'; g.beginPath(); g.moveTo(-12, -12); g.lineTo(-7, -23); g.lineTo(8, -23); g.lineTo(14, -12); g.closePath(); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(1, -23); g.lineTo(1, -12); g.stroke();
        g.fillStyle = '#B8871E'; g.beginPath(); g.roundRect(-25, -10, 50, 12, 4); g.fill();
        g.fillStyle = '#F2C641'; g.beginPath(); g.roundRect(-25, -13, 50, 12, 4); g.fill(); g.stroke();
        g.fillStyle = '#D6453D'; g.beginPath(); g.arc(23, -8, 2.2, 0, 7); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(-20, -10); g.lineTo(-12, -10); g.stroke();
        g.restore();
        for (const w of [a, b]) {
          g.fillStyle = '#3E4A60'; g.strokeStyle = K; g.lineWidth = 2;
          g.beginPath(); g.arc(w.x, w.y, WR, 0, 7); g.fill(); g.stroke();
          g.fillStyle = '#B9C0CC'; g.beginPath(); g.arc(w.x, w.y, 3.6, 0, 7); g.fill(); g.stroke();
          g.strokeStyle = '#B9C0CC'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(w.x + Math.cos(w.rot) * 4, w.y + Math.sin(w.rot) * 4); g.lineTo(w.x + Math.cos(w.rot) * 7, w.y + Math.sin(w.rot) * 7); g.stroke();
        }
      }
      function draw() {
        const sky = g.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, THEME.sky[0]); sky.addColorStop(1, THEME.sky[1]);
        g.fillStyle = sky; g.fillRect(0, 0, W, H);
        g.fillStyle = world === 'volcano' ? '#F2A33A' : '#FFE08A'; g.strokeStyle = K; g.lineWidth = 2;
        g.beginPath(); g.arc(W - 70, 60, 22, 0, 7); g.fill(); g.stroke();
        g.fillStyle = world === 'volcano' ? 'rgba(255,255,255,.25)' : 'rgba(255,255,255,.85)';
        for (const c of clouds) { const cx = (c.x + (calm ? 0 : t * 6 * c.s)) % (W + 80) - 40; g.beginPath(); g.ellipse(cx, c.y, 28 * c.s, 10 * c.s, 0, 0, 7); g.ellipse(cx + 16 * c.s, c.y - 7 * c.s, 16 * c.s, 10 * c.s, 0, 0, 7); g.fill(); }
        g.fillStyle = THEME.far;
        for (const f of far) { g.beginPath(); g.ellipse(f.x, H - 30, f.r, f.r * 0.9, 0, Math.PI, 0); g.fill(); }
        // water (or lava) at the bottom of the gaps
        g.fillStyle = THEME.pit; g.fillRect(0, H - 22, W, 22);
        g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.beginPath();
        for (let x = 0; x < W; x += 24) { const o = calm ? 0 : Math.sin(t * 2 + x) * 2; g.moveTo(x + 4, H - 14 + o); g.quadraticCurveTo(x + 10, H - 18 + o, x + 16, H - 14 + o); }
        g.stroke();
        block(-4, SX, C.y0, null);
        block(FX, W + 4, C.y1, null);
        C.pieces.forEach((p, i) => { block(p.a, p.b, p.top, i); if (p.spikes) spikes(p); });
        // the flag
        const fxp = W - 40;
        g.strokeStyle = K; g.lineWidth = 3; g.beginPath(); g.moveTo(fxp, C.y1); g.lineTo(fxp, C.y1 - 62); g.stroke();
        const wave = calm ? 0 : Math.sin(t * 5) * 3;
        g.fillStyle = '#D6453D'; g.lineWidth = 2; g.beginPath(); g.moveTo(fxp, C.y1 - 62); g.quadraticCurveTo(fxp + 14, C.y1 - 60 + wave, fxp + 28, C.y1 - 54); g.quadraticCurveTo(fxp + 14, C.y1 - 48 + wave, fxp, C.y1 - 44); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#FBF6EA'; g.beginPath(); g.arc(fxp + 11, C.y1 - 53, 3, 0, 7); g.fill();
        // the roads
        g.lineCap = 'round'; g.lineJoin = 'round';
        for (const l of lines) {
          if (l.pts.length < 2) continue;
          const path = () => { g.beginPath(); l.pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); };
          path(); g.strokeStyle = K; g.lineWidth = LINE * 2 + 3; g.stroke();
          path(); g.strokeStyle = '#5B6B85'; g.lineWidth = LINE * 2 - 1; g.stroke();
          g.setLineDash([5, 7]); path(); g.strokeStyle = 'rgba(251,246,234,.8)'; g.lineWidth = 1.2; g.stroke(); g.setLineDash([]);
        }
        g.lineCap = 'butt';
        carShape();
        for (const q of parts) { g.globalAlpha = Math.min(1, q.life * 2); g.fillStyle = '#FBF6EA'; g.strokeStyle = K; g.lineWidth = 1; g.beginPath(); g.arc(q.x, q.y, 3, 0, 7); g.fill(); g.stroke(); }
        g.globalAlpha = 1;
        // the pen for keyboard and controller
        if (pen.show > 0 && !over) {
          g.strokeStyle = K; g.lineWidth = 3; g.beginPath(); g.arc(pen.x, pen.y, 7, 0, 7); g.stroke();
          g.strokeStyle = pen.down ? '#D6453D' : '#F2C641'; g.lineWidth = 2; g.beginPath(); g.arc(pen.x, pen.y, 7, 0, 7); g.stroke();
        }
        // the ink pot
        const f = inkLeft() / INK;
        g.fillStyle = 'rgba(35,31,42,.55)'; g.beginPath(); g.roundRect(12, 12, 150, 22, 11); g.fill();
        g.fillStyle = f > 0.25 ? '#3A78C9' : '#D6453D'; g.beginPath(); g.roundRect(40, 18, 114 * f, 10, 5); g.fill();
        g.strokeStyle = '#FBF6EA'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(40, 18, 114, 10, 5); g.stroke();
        // a little pen icon
        g.save(); g.translate(26, 23); g.rotate(-0.8);
        g.fillStyle = '#F2C641'; g.strokeStyle = K; g.lineWidth = 1.5; g.fillRect(-7, -3, 12, 6); g.strokeRect(-7, -3, 12, 6);
        g.fillStyle = '#FBF6EA'; g.beginPath(); g.moveTo(5, -3); g.lineTo(10, 0); g.lineTo(5, 3); g.closePath(); g.fill(); g.stroke();
        g.restore();
        if (lvl) { // the 3-star mark on the pot
          const m = 40 + 114 * ((INK - p3) / INK);
          g.fillStyle = '#F2C641'; g.strokeStyle = K; g.lineWidth = 1.2; g.beginPath(); g.moveTo(m, 14); g.lineTo(m + 4, 10); g.lineTo(m - 4, 10); g.closePath(); g.fill(); g.stroke();
        }
        if (msg) outlined(msg.text, W / 2, H / 2 - 40, 26, '#FBF6EA');
        else if (state === 'draw' && !lines.length && !over) outlined(T('Draw a road!', 'Teken een weg!'), W / 2, 78, 22, '#FBF6EA');
        if (won) outlined(T('Made it!', 'Gehaald!'), W / 2, H / 2 - 40, 32, '#F2C641');
      }
      setGo(); sync(); draw();

      // for tests: the course, the car and a way to draw
      wrap.dr = {
        get: () => ({ state, tries, inkUsed, INK, lines: lines.length, car: { x: (car.a.x + car.b.x) / 2, y: (car.a.y + car.b.y) / 2 }, won }),
        course: () => JSON.parse(JSON.stringify({ y0: C.y0, y1: C.y1, hull: C.hull, safe: C.safe, par: C.par, pieces: C.pieces })),
        draw: (pts) => { startLine(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) addPoint(pts[i][0], pts[i][1]); endLine(); },
        go: toggle, undo, clear,
      };
    },
  });
})(window.App);
