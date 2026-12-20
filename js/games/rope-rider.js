/* Rope Rider: hold to shoot a rope at the nearest hook, let go to fly, and swing your way to the finish. */
(function (App) {
  'use strict';
  const T = App.T;
  const css = `
  .rr-wrap { max-width: min(420px, calc((100vh - 230px) * 360 / 560 + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px; background: var(--p-wood); box-shadow: 0 4px 0 var(--rr-sh); --rr-sh: var(--ill-shadow); cursor: pointer; user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .rr-wrap { --rr-sh: rgba(0, 0, 0, .6); }
  .rr-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .rr-wrap .overlay { inset: 8px; border-radius: 10px; background: rgba(35, 31, 42, .2); backdrop-filter: none; }
  .rr-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; }
  .rr-wrap .overlay p { color: #5b5560; }
  .rr-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;
  const W = 360, H = 560, WATER = 46, R = 11, SEA = H - WATER;
  const START_X = 70, START_Y = 300, PLAT_W = 120; // the start platform: its top at START_Y, from x = 0 to PLAT_W
  const GRAV = 1100, RANGE = 270, PUMP = 150, VMAX = 950, BOUNCE = 760, PX_PER_M = 30;
  const TUNE = [
    { key: 'grav', name: T('Gravity', 'Zwaartekracht'), min: 600, max: 1800, step: 50, def: GRAV, fmt: (v) => Math.round((v / GRAV) * 100) + '%' },
    { key: 'range', name: T('Rope length', 'Touwlengte'), desc: T('How far away a hook can be to reach it.', 'Hoe ver een haak weg mag zijn om hem te halen.'), min: 180, max: 380, step: 10, def: RANGE, fmt: (v) => Math.round((v / RANGE) * 100) + '%' },
    { key: 'pump', name: T('Swing boost', 'Zwaaikracht'), desc: T('How much speed you gain while swinging.', 'Hoeveel vaart je wint tijdens het slingeren.'), min: 0, max: 400, step: 10, def: PUMP, fmt: (v) => Math.round((v / PUMP) * 100) + '%' },
    { key: 'bounce', name: T('Bounce pads', 'Springkussens'), min: 500, max: 1000, step: 20, def: BOUNCE, fmt: (v) => Math.round((v / BOUNCE) * 100) + '%' },
  ];

  /* ---------- drawing ---------- */
  const INK = '#231F2A';
  function starPath(g, cx, cy, r, rot) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; g.lineTo(cx + q * Math.cos(a), cy + q * Math.sin(a)); }
    g.closePath();
  }
  function drawStar(g, x, y, t) { starPath(g, x, y, 11, Math.sin(t * 2) * 0.25); g.fillStyle = '#F2C641'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); }
  /** A hook: a ring on a little bolt. `on` when it is the one the rope will go to. */
  function drawHook(g, x, y, on, t) {
    if (on) {
      g.save(); g.setLineDash([4, 5]); g.lineDashOffset = -t * 20;
      g.strokeStyle = '#FBF6EA'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 17 + Math.sin(t * 6) * 1.5, 0, 7); g.stroke();
      g.restore();
    }
    g.fillStyle = on ? '#F2C641' : '#C9C2B4'; g.strokeStyle = INK; g.lineWidth = 2;
    g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#5E7FA8'; g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); g.stroke();
  }
  /** A spiked ball. */
  function drawSpike(g, x, y, r, t) {
    g.save(); g.translate(x, y); g.rotate(t * 1.5);
    g.beginPath();
    for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, q = i % 2 ? r * 0.72 : r + 5; g.lineTo(q * Math.cos(a), q * Math.sin(a)); }
    g.closePath(); g.fillStyle = '#6B6475'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    g.beginPath(); g.arc(0, 0, r * 0.55, 0, 7); g.fillStyle = '#8E8798'; g.fill(); g.stroke();
    g.restore();
  }
  /** A bounce pad floating on the water: a red and white float with a spring top. */
  function drawPad(g, x, w, squash) {
    const y = SEA - 6 + squash;
    g.fillStyle = '#D6453D'; g.strokeStyle = INK; g.lineWidth = 2;
    g.beginPath(); g.roundRect(x, y, w, 16, 7); g.fill(); g.stroke();
    g.fillStyle = '#FBF6EA';
    for (let k = 1; k < 4; k++) g.fillRect(x + (w * k) / 4 - 4, y + 2, 8, 12);
    g.beginPath(); g.roundRect(x, y, w, 16, 7); g.stroke();
  }
  /** The rider: a round little acrobat with big eyes and a long scarf. */
  function drawRider(g, x, y, rot, scarf, dead) {
    g.save();
    g.lineJoin = 'round'; g.lineCap = 'round';
    // the scarf trails behind in world space
    g.strokeStyle = INK; g.lineWidth = 7.5;
    g.beginPath(); g.moveTo(x, y + 3); for (const p of scarf) g.lineTo(p.x, p.y); g.stroke();
    g.strokeStyle = '#D6453D'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(x, y + 3); for (const p of scarf) g.lineTo(p.x, p.y); g.stroke();
    g.translate(x, y); g.rotate(rot);
    g.fillStyle = '#4FA3C7'; g.strokeStyle = INK; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(-4, -5, 3.5, 0, 7); g.fill();
    // eyes
    g.fillStyle = '#FBF6EA';
    g.beginPath(); g.arc(3, -2, 3.6, 0, 7); g.arc(8.5, -2, 3, 0, 7); g.fill();
    g.strokeStyle = INK; g.lineWidth = 1.4;
    g.beginPath(); g.arc(3, -2, 3.6, 0, 7); g.stroke(); g.beginPath(); g.arc(8.5, -2, 3, 0, 7); g.stroke();
    g.fillStyle = INK;
    if (dead) { g.lineWidth = 1.6; g.beginPath(); g.moveTo(1.5, -3.5); g.lineTo(4.5, -0.5); g.moveTo(4.5, -3.5); g.lineTo(1.5, -0.5); g.stroke(); }
    else { g.beginPath(); g.arc(4, -2, 1.6, 0, 7); g.arc(9.2, -2, 1.4, 0, 7); g.fill(); }
    g.restore();
  }
  function drawFinish(g, x) {
    // a pole with a chequered flag on an island
    g.fillStyle = '#D9A86C'; g.strokeStyle = INK; g.lineWidth = 2;
    g.beginPath(); g.ellipse(x + 40, SEA + 4, 90, 18, 0, Math.PI, 0); g.fill(); g.stroke();
    g.fillStyle = '#6EAD4F'; g.beginPath(); g.ellipse(x + 40, SEA - 8, 80, 10, 0, Math.PI, 0); g.fill(); g.stroke();
    g.fillStyle = '#FBF6EA'; g.fillRect(x - 2, 120, 5, SEA - 128); g.strokeRect(x - 2, 120, 5, SEA - 128);
    const s = 11;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { g.fillStyle = (r + c) % 2 ? INK : '#FBF6EA'; g.fillRect(x + 3 + c * s, 122 + r * s, s, s); }
    g.strokeRect(x + 3, 122, 4 * s, 3 * s);
  }

  /* ---------- courses ----------
     A course is a list of hooks [{ x, y, amp, ph }], stars [{ x, y }], spiked balls [{ x, y, r, amp, ph }] and bounce
     pads [{ x, w }]. Each hook is within reach of a rider who lets go past the one before; a wide gap has a pad below it. */
  function makeCourse(o, rng) {
    const hooks = [], stars = [], spikes = [], pads = [];
    let x = 250, prevY = 170;
    for (let i = 0; i < o.hooks; i++) {
      const wide = o.wide && i > 1 && i % o.wide === 0;
      const gap = wide ? o.spacing + 150 : o.spacing + Math.round((rng() - 0.5) * 40);
      if (i) x += gap;
      const y = Math.round(Math.max(100, Math.min(215, prevY + (rng() - 0.5) * 110)));
      const amp = o.move && i > 0 && rng() < 0.5 ? o.move : 0;
      hooks.push({ x, y, amp, ph: rng() * Math.PI * 2 });
      if (wide) pads.push({ x: x - gap / 2 - 40, w: 80 });
      prevY = y;
    }
    // stars: on the low part of the swing below a hook, or high in the flight between two hooks
    for (let i = 0; i < hooks.length; i++) {
      if ((i + 1) % o.star) continue;
      const a = hooks[i], b = hooks[i + 1];
      if (b && rng() < 0.5) stars.push({ x: Math.round((a.x + b.x) / 2), y: Math.round(Math.min(a.y, b.y) - 20 - rng() * 40) });
      else stars.push({ x: a.x + Math.round((rng() - 0.3) * 60), y: Math.round(a.y + 120 + rng() * 50) });
    }
    // spiked balls between two hooks, high or low, never on a hook's own swing line
    if (o.spikes) for (let i = 1; i < hooks.length - 1; i++) {
      if (i % o.spikes) continue;
      const a = hooks[i], b = hooks[i + 1], high = rng() < 0.5;
      spikes.push({ x: Math.round((a.x + b.x) / 2), y: high ? Math.round(Math.min(a.y, b.y) - 55) : Math.round(Math.max(a.y, b.y) + 175), r: 13, amp: o.spikeMove ? 30 : 0, ph: rng() * 6.3 });
    }
    const last = hooks[hooks.length - 1];
    return { hooks, stars, spikes, pads, finish: last.x + 230 };
  }

  /* ---------- levels: 30 fixed courses in three worlds ---------- */
  const RR_WORLDS = [[T('Treetops', 'Boomtoppen'), 1], [T('Bounce Bay', 'Stuiterbaai'), 11], [T('Spike Canyon', 'Stekelkloof'), 21]];
  function rrOptions(n) {
    const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
    const o = { hooks: 6, spacing: 190, star: 2, wide: 0, move: 0, spikes: 0, spikeMove: 0, need: 0 };
    if (w === 0) { o.hooks = 5 + i; o.spacing = 180 + i * 3; o.star = 2; }
    else if (w === 1) { o.hooks = 9 + i; o.spacing = 195 + i * 2; o.wide = i < 5 ? 4 : 3; o.star = 2; o.move = i >= 6 ? 20 : 0; }
    else { o.hooks = 10 + i; o.spacing = 200 + i * 2; o.spikes = i < 4 ? 3 : 2; o.spikeMove = i >= 5 ? 1 : 0; o.move = i >= 3 ? 22 : 0; o.wide = i >= 7 ? 5 : 0; o.star = 2; }
    return o;
  }
  const starsOf = (o) => Math.floor(o.hooks / o.star);
  function rrLevel(n) {
    const o = rrOptions(n), max = starsOf(o);
    return {
      options: o,
      goal: T('Swing to the finish flag', 'Slinger naar de finishvlag'),
      // score = stars caught: all of them for three level stars
      stars: [0, Math.ceil(max / 2), max],
    };
  }

  App.register({
    id: 'rope-rider',
    name: T('Rope Rider', 'Touwslinger'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-11',
    desc: T('Hold to throw a rope at a hook, let go to fly, and swing your way across the water.', 'Houd vast om een touw naar een haak te gooien, laat los om te vliegen en slinger je over het water.'),
    tags: 'touw slingeren swing rope hook haak grapple one tap arcade physics natuurkunde stickman hook',
    daily: true,
    score: { unit: 'points', better: 'max' },
    icon: '<circle cx="15" cy="5" r="2"/><path d="M15 7l-6 9"/><circle cx="8" cy="18" r="3"/><path d="M3 21h18"/>',
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + v : null; },
    controls: [
      { keys: ['Space', 'Up', 'W'], pad: 'A', touch: T('Hold anywhere, let go to fly', 'Houd ergens vast, laat los om te vliegen'), do: T('Hold to grab a hook, let go to fly', 'Vasthouden om een haak te pakken, loslaten om te vliegen') },
    ],
    help: T(`<p>Press and <b>hold</b> anywhere (or hold space) to throw your rope at the hook with the dashed ring. You swing around it, and you pick up speed as you go. <b>Let go</b> to fly off, then grab the next hook.</p>
      <ul><li>Let go on the way up, just past the bottom of the swing, to fly far and high.</li><li>Don't fall in the water. Red and white floats bounce you back up.</li><li>Grab <b>stars</b> for 5 extra points and keep clear of the spiked balls.</li><li>Every metre you travel is a point.</li></ul>
      <p><b>Easy</b>: hooks closer together. <b>Hard</b>: further apart and more spikes.</p>
      <p>In the <b>levels</b> you swing to the finish flag. Catch every star for three level stars.</p>`,
    `<p>Druk en <b>houd vast</b> waar je wilt (of houd spatie ingedrukt) om je touw naar de haak met de stippelring te gooien. Je slingert eromheen en krijgt steeds meer vaart. <b>Laat los</b> om weg te vliegen en pak dan de volgende haak.</p>
      <ul><li>Laat los op weg omhoog, net voorbij het laagste punt, om ver en hoog te vliegen.</li><li>Val niet in het water. Rood-witte drijvers laten je terugstuiteren.</li><li>Pak <b>sterren</b> voor 5 extra punten en blijf weg van de stekelballen.</li><li>Elke meter die je aflegt is een punt.</li></ul>
      <p><b>Makkelijk</b>: haken dichter bij elkaar. <b>Moeilijk</b>: verder uit elkaar en meer stekels.</p>
      <p>In de <b>levels</b> slinger je naar de finishvlag. Vang alle sterren voor drie levelsterren.</p>`),
    achievements: [
      { id: 's50', name: T('Swinger', 'Slingeraar'), desc: T('Score 50 points.', 'Haal 50 punten.'), icon: 'flag', test: (e) => e.score >= 50 },
      { id: 's200', name: T('Rope master', 'Touwmeester'), desc: T('Score 200 points.', 'Haal 200 punten.'), icon: 'star', test: (e) => e.score >= 200 },
      { id: 's500', name: T('Never touched water', 'Nooit nat geworden'), desc: T('Score 500 points.', 'Haal 500 punten.'), icon: 'crown', test: (e) => e.score >= 500 },
      { id: 'lvall', name: T('Star Swinger', 'Sterrenslinger'), desc: T('Catch every star in a level.', 'Vang alle sterren in een level.'), icon: 'starFill', test: (e) => e.mode === 'level' && e.win && e.data && e.data.starsMax > 0 && e.data.stars >= e.data.starsMax },
      { id: 'lvspike', name: T('Spike Dodger', 'Stekelontwijker'), desc: T('Pass a Spike Canyon level.', 'Haal een level in de Stekelkloof.'), icon: 'flame', test: (e) => e.mode === 'level' && e.win && e.level >= 21 },
    ],
    css,
    tune: TUNE,
    levels: { count: 30, get: rrLevel, worlds: RR_WORLDS },

    mount(root, ctx) {
      const { h } = ctx;
      const LV = ctx.mode === 'level' ? Object.assign(rrOptions(ctx.session.level || 1), ctx.session.options) : null;
      const lv = LV ? 'normal' : ctx.option('level', 'normal');
      const DIFF = { easy: { spacing: 170, spikes: 0 }, normal: { spacing: 195, spikes: 1 }, hard: { spacing: 225, spikes: 1 } }[lv] || { spacing: 195, spikes: 1 };
      const bestKey = lv === 'normal' ? 'score' : 'score:' + lv;
      const best = LV ? 0 : ctx.best(bestKey) || 0;
      const rnd = () => ctx.rng.next();

      // the course: a level is made at once, the endless run grows as you go
      let hooks, stars, spikes, pads, finishX = Infinity;
      if (LV) ({ hooks, stars, spikes, pads, finish: finishX } = makeCourse(LV, rnd));
      else { hooks = []; stars = []; spikes = []; pads = []; }
      const starsMax = stars.length;
      let genX = 250, genY = 170, genN = 0;
      /** Endless: add hooks up to x, harder the further you get. */
      function grow(upTo) {
        while (genX < upTo) {
          const far = Math.min(1, genN / 60);
          const wide = genN > 6 && rnd() < 0.08 + far * 0.1;
          const gap = genN ? (wide ? DIFF.spacing + 150 : DIFF.spacing + far * 25 + (rnd() - 0.5) * 50) : 0;
          genX += gap;
          const y = Math.round(Math.max(100, Math.min(215, genY + (rnd() - 0.5) * 110)));
          const amp = genN > 20 && rnd() < 0.15 + far * 0.25 ? 22 : 0;
          const prev = hooks[hooks.length - 1];
          hooks.push({ x: genX, y, amp, ph: rnd() * 6.3 });
          if (wide) pads.push({ x: genX - gap / 2 - 40, w: 80 });
          if (prev && genN > 3 && rnd() < 0.3) stars.push({ x: Math.round((prev.x + genX) / 2), y: Math.round(Math.min(prev.y, y) - 20 - rnd() * 40) });
          else if (genN > 1 && rnd() < 0.15) stars.push({ x: genX, y: y + 130 });
          if (DIFF.spikes && prev && genN > 10 && !wide && rnd() < 0.12 + far * 0.25 + (lv === 'hard' ? 0.1 : 0)) {
            spikes.push({ x: Math.round((prev.x + genX) / 2), y: rnd() < 0.5 ? Math.min(prev.y, y) - 55 : Math.max(prev.y, y) + 175, r: 13, amp: genN > 30 && rnd() < 0.4 ? 30 : 0, ph: rnd() * 6.3 });
          }
          genY = y; genN++;
        }
      }
      if (!LV) grow(W * 3);

      const bar = ctx.bar([
        { key: 's', label: 'Score', value: 0, hl: true },
        { key: 'st', label: T('Stars', 'Sterren'), value: LV ? '0/' + starsMax : 0 },
        LV ? { key: 'b', label: T('Distance', 'Afstand'), value: '0%' } : { key: 'b', label: T('Best', 'Record'), value: best || '–' },
      ]);
      root.appendChild(bar);
      if (!LV && (!ctx.locked || 'level' in ctx.session.options)) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const { wrap, g } = ctx.canvas(W, H);
      wrap.classList.add('rr-wrap');
      root.appendChild(h('div', { class: 'rr-hint' }, T('Hold to grab a hook, let go to fly', 'Houd vast om een haak te pakken, laat los om te vliegen')));

      // state
      let x = START_X, y = START_Y - R, vx = 0, vy = 0, rot = 0, state = 'ready', t = 0, camX = 0;
      let rope = null, ropeLen = 0, holding = false, maxX = START_X, starCount = 0, score = 0, swings = 0;
      const scarf = Array.from({ length: 6 }, (_, i) => ({ x: x - 4 - i * 4, y: y + 3 }));
      const pops = [], splashes = [];
      const trees = Array.from({ length: 7 }, (_, i) => ({ x: i * 70 + ctx.rand(30), h: 70 + ctx.rand(70) }));
      const clouds = Array.from({ length: 5 }, (_, i) => ({ x: i * 90 + ctx.rand(60), y: 30 + ctx.rand(160), s: 0.6 + rnd() * 0.6 }));

      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(T('Hold to swing', 'Houd vast om te slingeren'), LV ? ctx.session.goal || T('Swing to the finish flag', 'Slinger naar de finishvlag') : T('Let go to fly, hold again to grab the next hook', 'Laat los om te vliegen, houd weer vast voor de volgende haak'));

      const hookPos = (k) => ({ x: k.x, y: k.y + (k.amp ? Math.sin(t * 1.4 + k.ph) * k.amp : 0) });
      const spikePos = (s) => ({ x: s.x, y: s.y + (s.amp ? Math.sin(t * 1.8 + s.ph) * s.amp : 0) });
      /** The hook the rope goes to: the nearest one in reach that is not behind you. */
      function target() {
        let bestK = null, bestD = Infinity;
        const range = ctx.tune('range');
        for (const k of hooks) {
          if (k.x < x - 40 || k.x > x + range) continue;
          const p = hookPos(k), d = Math.hypot(p.x - x, p.y - y);
          if (d <= range && d < bestD && p.y < y + 30) { bestD = d; bestK = k; }
        }
        return bestK;
      }
      function grab() {
        if (state !== 'play' || rope) return;
        const k = target();
        if (!k) return;
        const p = hookPos(k);
        rope = k; ropeLen = Math.max(30, Math.hypot(p.x - x, p.y - y));
        swings++;
        ctx.tone(520, 0.05, 'triangle', 0.035);
      }
      function letGo() {
        if (!rope) return;
        rope = null;
        // a little kick forward when you let go while moving forward
        if (vx > 0) vx += 40;
        ctx.tone(760, 0.04, 'sine', 0.03);
      }
      function press() {
        if (state === 'dead' || state === 'won') return;
        holding = true;
        if (state === 'ready' || state === 'paused') {
          if (state === 'ready') { vx = 330; vy = -430; }
          state = 'play'; ov.remove();
        }
        grab();
      }
      function release() { holding = false; letGo(); }

      ctx.on(wrap, 'pointerdown', (e) => { e.preventDefault(); try { wrap.setPointerCapture(e.pointerId); } catch {} press(); });
      ctx.on(wrap, 'pointerup', release);
      ctx.on(wrap, 'pointercancel', release);
      ctx.on(window, 'blur', release);
      const isKey = (e) => e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w';
      ctx.keys((e) => { if (!isKey(e)) return; e.preventDefault(); if (!e.repeat) press(); });
      ctx.on(window, 'keyup', (e) => { if (!isKey(e)) return; e.preventDefault(); release(); });
      ctx.on(document, 'visibilitychange', () => { if (document.hidden && state === 'play') { state = 'paused'; release(); showOverlay(T('Paused', 'Pauze'), T('Hold to continue', 'Houd vast om verder te gaan')); } });

      const progress = () => (LV ? Math.min(100, Math.round(((maxX - START_X) / (finishX - START_X)) * 100)) : 0);
      function end(win) {
        const short = !win;
        if (short) { ctx.sfx.bad(); ctx.vibrate([30, 40, 30]); } else { ctx.sfx.win(); ctx.vibrate([20, 40, 20, 40, 60]); }
        if (LV) {
          ctx.timeout(() => ctx.finish({
            win, score: starCount, data: { stars: starCount, starsMax, swings },
            title: win ? T('Made it to the flag!', 'De vlag gehaald!') : T('Splash!', 'Plons!'),
            text: win ? T(`You caught ${starCount} of the ${starsMax} stars.`, `Je ving ${starCount} van de ${starsMax} sterren.`)
              : T(`You got ${progress()}% of the way.`, `Je kwam ${progress()}% ver.`),
            stats: [[T('Stars', 'Sterren'), starCount + '/' + starsMax], [T('Swings', 'Zwaaien'), swings], [T('Distance', 'Afstand'), progress() + '%']],
          }), 1000);
          return;
        }
        ctx.setBest(bestKey, score, 'max');
        const m = Math.floor((maxX - START_X) / PX_PER_M);
        ctx.timeout(() => ctx.finish({
          win: score > 0 ? true : undefined, score, data: { stars: starCount, metres: m, swings },
          title: score > best && best ? T('New best', 'Nieuw record') : T('Splash!', 'Plons!'),
          text: T(`You swung ${m} m and caught ${starCount} ${starCount === 1 ? 'star' : 'stars'}.`, `Je slingerde ${m} m en ving ${starCount} ${starCount === 1 ? 'ster' : 'sterren'}.`),
          stats: [['Score', score], [T('Distance', 'Afstand'), m + ' m'], [T('Stars', 'Sterren'), starCount], [T('Swings', 'Zwaaien'), swings]],
        }), 1000);
      }
      function crash(splash) {
        if (state !== 'play') return;
        state = 'dead'; rope = null;
        if (splash) { for (let i = 0; i < 10; i++) splashes.push({ x, y: SEA, vx: (rnd() - 0.5) * 200, vy: -150 - rnd() * 220, life: 0.8 }); }
        end(false);
      }
      function finishLine() {
        if (state !== 'play') return;
        state = 'won'; rope = null;
        end(true);
      }

      /** One small physics step of h seconds. */
      function step(dt) {
        vy += ctx.tune('grav') * dt;
        let hp = null;
        if (rope) {
          hp = hookPos(rope);
          const dx = x - hp.x, dy = y - hp.y, d = Math.hypot(dx, dy) || 1;
          // swinging builds up speed along the swing
          const tx = -dy / d, ty = dx / d, vt = vx * tx + vy * ty;
          if (Math.abs(vt) > 30) { const s = Math.sign(vt) * ctx.tune('pump') * dt; vx += tx * s; vy += ty * s; }
        }
        x += vx * dt; y += vy * dt;
        if (rope) {
          const dx = x - hp.x, dy = y - hp.y, d = Math.hypot(dx, dy) || 1;
          if (d > ropeLen) {
            const nx = dx / d, ny = dy / d;
            x = hp.x + nx * ropeLen; y = hp.y + ny * ropeLen;
            const vr = vx * nx + vy * ny;
            if (vr > 0) { vx -= vr * nx; vy -= vr * ny; }
          }
        }
        const sp = Math.hypot(vx, vy);
        if (sp > VMAX) { vx *= VMAX / sp; vy *= VMAX / sp; }
        // bounce pads
        for (const p of pads) {
          if (vy > 0 && x > p.x - 4 && x < p.x + p.w + 4 && y + R >= SEA - 6 && y + R <= SEA + 14) {
            y = SEA - 6 - R; vy = -ctx.tune('bounce'); vx = Math.max(vx, 220); p.sq = 8;
            ctx.tone(330, 0.12, 'sine', 0.06); ctx.timeout(() => ctx.tone(660, 0.1, 'sine', 0.05), 50);
          }
        }
        if (y + R > SEA + 4) crash(true);
        for (const s of spikes) { const p = spikePos(s); if (Math.hypot(p.x - x, p.y - y) < s.r + R - 2) crash(false); }
        for (const s of stars) {
          if (!s.got && Math.hypot(s.x - x, s.y - y) < R + 12) {
            s.got = true; starCount++;
            pops.push({ x: s.x, y: s.y, life: 0.6 });
            ctx.tone(1180, 0.08, 'sine', 0.06); ctx.timeout(() => ctx.tone(1480, 0.08, 'sine', 0.05), 60);
          }
        }
        if (x > finishX) finishLine();
      }

      ctx.loop((dt) => {
        dt = Math.min(dt, 1 / 30);
        t += dt;
        if (state === 'ready') { y = START_Y - R + Math.sin(t * 4) * 1.5; }
        else if (state === 'play') {
          if (holding && !rope) grab();
          const n = 4;
          for (let i = 0; i < n && state === 'play'; i++) step(dt / n);
          // rotation: hang from the rope, tumble in the air
          if (rope) { const p = hookPos(rope); rot += (Math.atan2(y - p.y, x - p.x) - Math.PI / 2 - rot) * Math.min(1, dt * 12); }
          else rot += vx * dt * 0.02;
          maxX = Math.max(maxX, x);
          score = Math.max(0, Math.floor((maxX - START_X) / PX_PER_M)) + starCount * 5;
          if (!LV) { grow(x + W * 2); bar.set('s', score); if (score > best && best) bar.set('b', score); }
          else { bar.set('s', starCount); bar.set('b', progress() + '%'); }
          bar.set('st', LV ? starCount + '/' + starsMax : starCount);
          // forget what is far behind
          if (!LV) {
            while (hooks.length > 3 && hooks[0].x < camX - 300) hooks.shift();
            while (spikes.length && spikes[0].x < camX - 300) spikes.shift();
            while (pads.length && pads[0].x < camX - 300) pads.shift();
            while (stars.length && stars[0].x < camX - 300) stars.shift();
          }
        } else if (state === 'won') {
          vy += 600 * dt; x += vx * dt * 0.5; y = Math.min(SEA - 18 - R, y + vy * dt);
          if (y >= SEA - 18 - R) { vy = 0; vx *= 0.9; }
        } else if (state === 'dead') {
          vy = Math.min(500, vy + 900 * dt); y = Math.min(SEA + 40, y + vy * dt); vx *= 0.95; x += vx * dt;
        }
        // the camera keeps the rider a third of the way in
        camX += (x - 120 - camX) * Math.min(1, dt * 6);
        // the scarf follows
        let px = x, py = y + 3;
        for (const s of scarf) { const dx = s.x - px, dy = s.y - py, d = Math.hypot(dx, dy) || 1; s.x = px + (dx / d) * 5; s.y = py + (dy / d) * 5 + dt * 70; px = s.x; py = s.y; }
        for (const p of pops) p.life -= dt;
        while (pops.length && pops[0].life <= 0) pops.shift();
        for (const s of splashes) { s.vy += 900 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; }
        while (splashes.length && splashes[0].life <= 0) splashes.shift();
        for (const p of pads) if (p.sq) p.sq = Math.max(0, p.sq - dt * 40);
        draw();
      });

      function draw() {
        // sky
        const grad = g.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#8FCBEA'); grad.addColorStop(1, '#DDF0F5');
        g.fillStyle = grad; g.fillRect(0, 0, W, H);
        g.fillStyle = '#F8DC72'; g.beginPath(); g.arc(W - 64, 70, 26, 0, 7); g.fill();
        // clouds and far trees scroll slower than the course
        g.fillStyle = 'rgba(255,255,255,.85)';
        for (const c of clouds) {
          const cx = ((c.x - camX * 0.15) % (W + 160) + W + 160) % (W + 160) - 80;
          g.beginPath(); g.ellipse(cx, c.y, 30 * c.s, 12 * c.s, 0, 0, 7); g.ellipse(cx + 20 * c.s, c.y - 8 * c.s, 20 * c.s, 12 * c.s, 0, 0, 7); g.fill();
        }
        g.fillStyle = '#9CC9A0';
        for (const tr of trees) {
          const tx = ((tr.x - camX * 0.4) % (W + 140) + W + 140) % (W + 140) - 70;
          g.beginPath(); g.ellipse(tx, SEA - tr.h * 0.5, 34, tr.h * 0.6, 0, 0, 7); g.fill();
        }
        g.save();
        g.translate(-Math.round(camX), 0);
        const vis = (wx) => wx > camX - 120 && wx < camX + W + 120;
        // start platform
        if (vis(0)) {
          g.fillStyle = '#A8743F'; g.strokeStyle = INK; g.lineWidth = 2;
          g.fillRect(PLAT_W - 30, START_Y, 14, SEA - START_Y); g.strokeRect(PLAT_W - 30, START_Y, 14, SEA - START_Y);
          g.fillStyle = '#D9A86C'; g.fillRect(-20, START_Y, PLAT_W + 20, 14); g.strokeRect(-20, START_Y, PLAT_W + 20, 14);
        }
        if (vis(finishX) || vis(finishX + 80)) drawFinish(g, finishX);
        // the rope and the hook it will go to
        const tgt = state === 'play' && !rope ? target() : state === 'ready' ? hooks[0] : null;
        if (rope) {
          const p = hookPos(rope);
          g.strokeStyle = INK; g.lineWidth = 4.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(x, y); g.stroke();
          g.strokeStyle = '#E8D3A6'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(x, y); g.stroke();
        }
        for (const k of hooks) { if (!vis(k.x)) continue; const p = hookPos(k); drawHook(g, p.x, p.y, k === tgt || k === rope, t); }
        for (const s of stars) if (!s.got && vis(s.x)) drawStar(g, s.x, s.y, t);
        for (const s of spikes) if (vis(s.x)) { const p = spikePos(s); drawSpike(g, p.x, p.y, s.r, t); }
        drawRider(g, x, y, rot, scarf, state === 'dead');
        for (const p of pops) { const a = Math.max(0, p.life / 0.6); g.globalAlpha = a; starPath(g, p.x, p.y - (1 - a) * 20, 11 + (1 - a) * 12, 0); g.strokeStyle = '#F2C641'; g.lineWidth = 3; g.stroke(); g.globalAlpha = 1; }
        // water
        g.restore();
        g.fillStyle = '#3A78C9'; g.fillRect(0, SEA, W, WATER);
        g.fillStyle = '#5B96DA';
        const off = ((camX % 40) + 40) % 40;
        for (let wx = -off - 40; wx < W + 40; wx += 40) { g.beginPath(); g.ellipse(wx + 20, SEA, 20, 5, 0, 0, Math.PI); g.fill(); }
        g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(0, SEA); g.lineTo(W, SEA); g.stroke();
        g.save(); g.translate(-Math.round(camX), 0);
        for (const p of pads) if (vis(p.x)) drawPad(g, p.x, p.w, p.sq || 0);
        g.fillStyle = '#BFE3F2'; g.strokeStyle = INK; g.lineWidth = 1.5;
        for (const s of splashes) { g.beginPath(); g.arc(s.x, s.y, 3.5, 0, 7); g.fill(); g.stroke(); }
        g.restore();
        // above the top: an arrow that shows where the rider is
        if (y < -R) {
          g.fillStyle = '#FBF6EA'; g.strokeStyle = INK; g.lineWidth = 2;
          const ax = x - camX;
          g.beginPath(); g.moveTo(ax, 6); g.lineTo(ax - 8, 18); g.lineTo(ax + 8, 18); g.closePath(); g.fill(); g.stroke();
        }
        // endless: the score big at the top
        if (!LV && state !== 'ready') {
          g.font = '800 40px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
          g.lineWidth = 6; g.strokeStyle = INK; g.strokeText(String(score), W / 2, 60);
          g.fillStyle = '#FBF6EA'; g.fillText(String(score), W / 2, 60);
        }
      }
      draw();
    },
  });
})(window.App);
