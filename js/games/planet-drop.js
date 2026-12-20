/* Planet Drop: drop space pebbles into a glass jar; two of a kind melt into the next bigger body, all the way up to a sun.
   Physics: position-based circles (Müller et al., "small steps"): 8 substeps per 1/60 s step with two solver passes,
   then a velocity pass for friction and bounce. The velocity pass replaces the push-apart speed of every contact with
   the bounce of the approach speed, so stacks rest without jitter and a merged body that grows into its neighbours
   nudges them instead of launching them. The fastest body moves 1500 / 480 ≈ 3 px per substep, less than the smallest
   radius, so nothing tunnels. The drop sequence is the only thing drawn from ctx.rng (daily, duels and levels match). */
(function (App) {
  'use strict';
  const T = App.T;
  const W = 360, H = 570, JT = 96, JB = 518, DANGER = JT + 18, STEP = 1 / 60, SUB = 8, ITER = 2, POP = 60, VMAX = 1500, GRACE = 1, CHAIN = 1;
  const INK = '#231F2A';
  /* The eleven stages: name, radius, colour (each also has its own surface pattern, so colour is never the only cue). */
  const STAGES = [
    ['Space pebble', 'Ruimtekiezel', 12, '#B7ADC9'], ['Asteroid', 'Asteroïde', 16, '#9A7350'], ['Moon', 'Maan', 21, '#E7E3D4'],
    ['Ice moon', 'IJsmaan', 27, '#A6DCEE'], ['Lava world', 'Lavawereld', 33, '#3D2D38'], ['Red planet', 'Rode planeet', 40, '#D2573E'],
    ['Ocean planet', 'Oceaanplaneet', 48, '#3A7DD0'], ['Ice giant', 'IJsreus', 56, '#35A9AA'], ['Gas giant', 'Gasreus', 65, '#E8A25C'],
    ['Ringed giant', 'Ringreus', 75, '#3B2C6E'], ['Sun', 'Zon', 87, '#FFC845'],
  ].map(([en, nl, r, col], k) => ({ en, nl, name: T(en, nl), r, col, pts: k * (k + 1) }));
  const TOP = STAGES.length - 1, NOVA = 400;
  /* Difficulty: the weights of the droppable stages (the drop sequence) and the width of the jar. */
  const DIFF = {
    easy: { jar: 1, w: [32, 28, 24, 16] },
    normal: { jar: 1, w: [28, 24, 20, 16, 12] },
    hard: { jar: 0.88, w: [24, 22, 20, 18, 16] },
  };
  const AVG = { easy: 3.12, normal: 4.76, hard: 5.48 }; // average pebble units per drop: 2^stage, weighted
  const aEn = (en) => (/^[aeiou]/i.test(en) ? 'an ' : 'a ') + en.toLowerCase();
  const goalText = (k) => T('Make ' + aEn(STAGES[k].en), 'Maak een ' + STAGES[k].nl.toLowerCase());
  /* Levels: make a certain body; three stars for doing it in few drops. */
  const LV = [[4, 'easy'], [5, 'easy'], [5, 'normal'], [6, 'easy'], [6, 'normal'], [7, 'easy'],
    [7, 'normal'], [6, 'hard'], [8, 'easy'], [7, 'hard'], [8, 'normal'], [9, 'easy'],
    [8, 'hard'], [9, 'normal'], [10, 'easy'], [9, 'hard'], [10, 'normal'], [10, 'hard']];
  const par = (goal, lv) => Math.ceil((2 ** goal / AVG[lv]) * 2);
  /* Endless (k): a sun or a ringed giant, mostly on hard, within a drop limit that falls from 2× towards 1.4× the
     three-star par (so three stars always stay within the limit); two stars halfway between par and the limit. */
  const LV_END = [[10, 'hard'], [9, 'hard'], [10, 'normal']];
  function pdEndless(k) {
    const [goal, lv] = App.levels.cycle(k, LV_END), p = par(goal, lv), max = Math.ceil(p * App.levels.grow(k, 2, 1.4, 30)), p2 = Math.round((p + max) / 2);
    return {
      options: { level: lv, goal, max }, goal: goalText(goal) + T(' within ' + max + ' drops', ' binnen ' + max + ' worpen'),
      pass: (res) => !!res.win && !!res.data && res.data.drops <= max,
      stars: (res) => { const d = res.data ? res.data.drops : Infinity; return d <= p ? 3 : d <= p2 ? 2 : 1; },
      starsText: T('Stars: 3★ within ' + p + ' drops · 2★ within ' + p2, 'Sterren: 3★ binnen ' + p + ' worpen · 2★ binnen ' + p2),
    };
  }

  /* Sandbox values (docs/game-contract.md), tested at both ends. Gravity, bounce, friction, cooldown and danger time
     are read where they are used; the jar width is read once. Even at 3000 px/s² the speed cap keeps every substep
     under 3.2 px, and the sun (174 px) still fits the narrowest jar (240 × 0.88 = 211 px). */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'grav', name: T('Gravity', 'Zwaartekracht'), min: 600, max: 3000, step: 100, def: 1600, fmt: pct(1600) },
    { key: 'bounce', name: T('Bounciness', 'Stuiteren'), desc: T('How much a body bounces back when it lands.', 'Hoeveel een hemellichaam terugveert als het landt.'), min: 0, max: 0.6, step: 0.05, def: 0.15, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'fric', name: T('Friction', 'Wrijving'), desc: T('How much bodies grip each other and the glass.', 'Hoeveel hemellichamen elkaar en het glas vasthouden.'), min: 0, max: 1, step: 0.05, def: 0.3, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'cool', name: T('Drop cooldown', 'Wachttijd na een worp'), desc: T('How long before the next body is ready.', 'Hoe lang het duurt voor het volgende hemellichaam klaarhangt.'), min: 0.1, max: 1.5, step: 0.05, def: 0.45, fmt: (v) => v.toFixed(2) + ' s' },
    { key: 'width', name: T('Jar width', 'Breedte van de pot'), min: 240, max: 340, step: 10, def: 300, restart: true, fmt: pct(300) },
    { key: 'danger', name: T('Time above the line', 'Tijd boven de lijn'), desc: T('How long a body may stay above the dashed line.', 'Hoe lang een hemellichaam boven de stippellijn mag blijven.'), min: 0.5, max: 5, step: 0.25, def: 2, fmt: (v) => v + ' s' },
  ];

  const css = `
  .pd-wrap { max-width: min(440px, calc((100vh - 260px) * 360 / 570 + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px; background: var(--p-navy); box-shadow: 0 4px 0 var(--pd-sh); --pd-sh: var(--ill-shadow); cursor: crosshair; user-select: none; -webkit-user-select: none; }
  [data-theme="dark"] .pd-wrap { --pd-sh: rgba(0, 0, 0, .6); }
  .pd-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .pd-wrap .overlay { inset: 8px; border-radius: 10px; background: rgba(35, 31, 42, .3); backdrop-filter: none; }
  .pd-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; }
  .pd-wrap .overlay p { color: #5b5560; }
  .pd-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;

  const icon = '<path d="M4.5 5v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V5"/><circle cx="9" cy="17" r="2.6"/><circle cx="15.2" cy="16.2" r="3.3"/><circle cx="12" cy="8" r="2.2"/><path d="M8.4 9.4c2.2-.5 5.2-1.8 7.2-3.2"/>';
  const O = `stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
  const art = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#3A78C9" ${O}/>` +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
    '<ellipse cx="25" cy="42" rx="14" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
    '<path d="M36.5 7.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" fill="#FBF6EA"/><circle cx="30" cy="13" r="1" fill="#FBF6EA"/><circle cx="41" cy="20" r=".9" fill="#FBF6EA"/>' +
    `<circle cx="11.5" cy="11.5" r="4.6" fill="#E7E3D4" stroke="${INK}" stroke-width="1.6"/><circle cx="12.8" cy="10.2" r="1.2" fill="#CFC8B2"/>` +
    '<g transform="rotate(-16 25 28)">' +
    `<path d="M8 28a17 5.6 0 0 1 34 0" fill="none" stroke="${INK}" stroke-width="5.8" stroke-linecap="round"/><path d="M8 28a17 5.6 0 0 1 34 0" fill="none" stroke="#E7D7F6" stroke-width="2.2" stroke-linecap="round"/></g>` +
    `<circle cx="25" cy="28" r="11.5" fill="#F2C641" ${O}/>` +
    '<path d="M15 24.5c4 1.4 16 1.4 20 0M14 30.5c5 1.6 17 1.6 22 0" fill="none" stroke="#D99E35" stroke-width="2.2" stroke-linecap="round"/>' +
    `<circle cx="25" cy="28" r="11.5" fill="none" ${O}/>` +
    '<path d="M18.6 21.6a8.4 8.4 0 0 1 5.4-3" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="1.6" stroke-linecap="round"/>' +
    '<g transform="rotate(-16 25 28)">' +
    `<path d="M8 28a17 5.6 0 0 0 34 0" fill="none" stroke="${INK}" stroke-width="5.8" stroke-linecap="round"/><path d="M8 28a17 5.6 0 0 0 34 0" fill="none" stroke="#E7D7F6" stroke-width="2.2" stroke-linecap="round"/></g>`;

  /* ---------- drawing the bodies (pre-rendered once per stage, then rotated) ---------- */
  function pts(c, list, r) { c.beginPath(); list.forEach(([x, y], i) => (i ? c.lineTo(x * r, y * r) : c.moveTo(x * r, y * r))); }
  function dot(c, x, y, rad, fill) { c.beginPath(); c.arc(x, y, rad, 0, 7); c.fillStyle = fill; c.fill(); }
  function band(c, r, y0, y1, col, amp, ph) {
    c.beginPath();
    for (let i = 0; i <= 12; i++) { const x = -r + (2 * r * i) / 12; c.lineTo(x, y0 * r + Math.sin(i * 0.9 + ph) * amp * r); }
    for (let i = 12; i >= 0; i--) { const x = -r + (2 * r * i) / 12; c.lineTo(x, y1 * r + Math.sin(i * 0.9 + ph + 1) * amp * r); }
    c.closePath(); c.fillStyle = col; c.fill();
  }
  function blob(c, cx, cy, rx, ry, seed) {
    c.beginPath();
    for (let i = 0; i <= 10; i++) {
      const a = (i % 10) / 10 * Math.PI * 2, q = 1 + 0.22 * Math.sin(i * 2.3 + seed) * Math.cos(i * 1.1 + seed * 2);
      const x = cx + Math.cos(a) * rx * q, y = cy + Math.sin(a) * ry * q;
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.closePath();
  }
  function face(c, r, happy) {
    c.strokeStyle = INK; c.lineWidth = Math.max(1.5, r * 0.075); c.lineCap = 'round';
    [-1, 1].forEach((s) => {
      c.beginPath();
      if (happy) c.arc(s * 0.3 * r, -0.05 * r, 0.12 * r, Math.PI * 1.1, Math.PI * 1.9);
      else c.arc(s * 0.3 * r, -0.12 * r, 0.12 * r, Math.PI * 0.1, Math.PI * 0.9);
      c.stroke();
    });
    c.beginPath(); c.arc(0, happy ? 0.1 * r : 0.12 * r, happy ? 0.28 * r : 0.13 * r, Math.PI * 0.2, Math.PI * 0.8); c.stroke();
    dot(c, -0.5 * r, 0.2 * r, 0.1 * r, happy ? 'rgba(240,120,60,.55)' : 'rgba(235,120,150,.45)');
    dot(c, 0.5 * r, 0.2 * r, 0.1 * r, happy ? 'rgba(240,120,60,.55)' : 'rgba(235,120,150,.45)');
  }
  function paint(c, k, r) {
    const S = STAGES[k];
    c.save();
    c.beginPath(); c.arc(0, 0, r, 0, 7);
    if (k === TOP) {
      const gr = c.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
      gr.addColorStop(0, '#FFF3B0'); gr.addColorStop(0.6, '#FFCC4D'); gr.addColorStop(1, '#F59A2F');
      c.fillStyle = gr;
    } else c.fillStyle = S.col;
    c.fill(); c.clip();
    const lw = (f) => Math.max(1.2, r * f);
    if (k === 0) {
      [[-0.35, -0.2, 0.16], [0.3, 0.25, 0.2], [0.1, -0.48, 0.11], [-0.15, 0.45, 0.13], [0.5, -0.15, 0.1]].forEach(([x, y, s]) => dot(c, x * r, y * r, s * r, '#8C80A3'));
      dot(c, -0.05 * r, 0.08 * r, 0.08 * r, '#D9D1E7');
    } else if (k === 1) {
      [[-0.3, -0.25, 0.28], [0.36, 0.2, 0.22], [-0.12, 0.48, 0.15], [0.42, -0.42, 0.13]].forEach(([x, y, s]) => {
        dot(c, x * r, y * r, s * r, '#7A573A');
        c.beginPath(); c.arc(x * r, y * r, s * r, 0.1 * Math.PI, 0.9 * Math.PI); c.strokeStyle = '#C29A71'; c.lineWidth = lw(0.07); c.stroke();
      });
    } else if (k === 2) {
      [[0.45, -0.42, 0.16], [-0.52, -0.42, 0.12], [0.5, 0.5, 0.11], [-0.2, 0.62, 0.09]].forEach(([x, y, s]) => dot(c, x * r, y * r, s * r, '#CFC8B2'));
      face(c, r, false);
    } else if (k === 3) {
      dot(c, 0.3 * r, 0.32 * r, 0.32 * r, '#86C8DE'); dot(c, -0.42 * r, -0.3 * r, 0.22 * r, '#86C8DE');
      c.strokeStyle = '#F3FBFF'; c.lineWidth = lw(0.075); c.lineJoin = 'round'; c.lineCap = 'round';
      pts(c, [[-0.95, -0.1], [-0.45, 0], [-0.22, -0.32], [0.2, -0.26], [0.5, -0.58], [0.9, -0.62]], r); c.stroke();
      pts(c, [[-0.25, 0.95], [0, 0.45], [0.35, 0.4], [0.6, 0.1], [0.98, 0.18]], r); c.stroke();
    } else if (k === 4) {
      const veins = [[[-0.95, 0.2], [-0.45, 0.1], [-0.2, 0.36], [0.15, 0.2], [0.42, 0.46], [0.9, 0.36]], [[-0.2, 0.36], [-0.1, 0.95]],
        [[0.15, 0.2], [0.25, -0.2], [0.6, -0.4], [0.95, -0.7]], [[0.25, -0.2], [-0.2, -0.5], [-0.5, -0.9]]];
      c.lineJoin = 'round'; c.lineCap = 'round';
      veins.forEach((v) => { pts(c, v, r); c.strokeStyle = '#F28A35'; c.lineWidth = lw(0.14); c.stroke(); });
      veins.forEach((v) => { pts(c, v, r); c.strokeStyle = '#FFD66E'; c.lineWidth = lw(0.05); c.stroke(); });
      dot(c, -0.55 * r, -0.25 * r, 0.08 * r, '#FFB347'); dot(c, 0.55 * r, 0.05 * r, 0.06 * r, '#FFB347');
    } else if (k === 5) {
      band(c, r, 0.18, 0.4, '#B4462F', 0.05, 0); band(c, r, -0.22, -0.12, '#E07A55', 0.04, 2); band(c, r, 0.6, 0.7, '#B4462F', 0.04, 1);
      c.beginPath(); c.ellipse(0, -0.95 * r, 0.6 * r, 0.3 * r, 0, 0, 7); c.fillStyle = '#F6EFE4'; c.fill();
      [[-0.4, 0.05, 0.07], [0.35, -0.35, 0.06], [0.1, 0.55, 0.05]].forEach(([x, y, s]) => dot(c, x * r, y * r, s * r, '#9E3B28'));
    } else if (k === 6) {
      c.fillStyle = '#5DB06A'; c.strokeStyle = '#2F7A47'; c.lineWidth = lw(0.04);
      blob(c, -0.35 * r, -0.22 * r, 0.4 * r, 0.3 * r, 1); c.fill(); c.stroke();
      blob(c, 0.42 * r, 0.38 * r, 0.32 * r, 0.24 * r, 3); c.fill(); c.stroke();
      blob(c, 0.48 * r, -0.48 * r, 0.11 * r, 0.08 * r, 5); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = lw(0.08); c.lineCap = 'round';
      c.beginPath(); c.moveTo(-0.65 * r, 0.42 * r); c.quadraticCurveTo(-0.35 * r, 0.3 * r, -0.05 * r, 0.5 * r); c.stroke();
      c.beginPath(); c.moveTo(0.02 * r, -0.62 * r); c.quadraticCurveTo(0.25 * r, -0.72 * r, 0.42 * r, -0.66 * r); c.stroke();
      c.beginPath(); c.moveTo(-0.2 * r, 0.05 * r); c.quadraticCurveTo(0.05 * r, -0.05 * r, 0.25 * r, 0.06 * r); c.stroke();
    } else if (k === 7) {
      band(c, r, -0.58, -0.46, '#69CFCB', 0.02, 0); band(c, r, -0.2, -0.1, '#69CFCB', 0.02, 1); band(c, r, 0.36, 0.5, '#69CFCB', 0.02, 2); band(c, r, 0.72, 0.8, '#2A8E8F', 0.02, 3);
      c.beginPath(); c.ellipse(0.3 * r, 0.12 * r, 0.21 * r, 0.11 * r, 0, 0, 7); c.fillStyle = '#1E7474'; c.fill();
      c.strokeStyle = '#0F5455'; c.lineWidth = lw(0.03); c.stroke();
    } else if (k === 8) {
      band(c, r, -0.8, -0.58, '#F6D7A6', 0.03, 0); band(c, r, -0.38, -0.2, '#C9764A', 0.035, 1); band(c, r, -0.02, 0.1, '#F3CFA0', 0.03, 2);
      band(c, r, 0.32, 0.5, '#C26A44', 0.035, 3); band(c, r, 0.7, 0.84, '#F6D7A6', 0.03, 4);
      c.beginPath(); c.ellipse(0.28 * r, 0.22 * r, 0.27 * r, 0.15 * r, 0, 0, 7); c.fillStyle = '#C9433A'; c.fill();
      c.strokeStyle = INK; c.lineWidth = lw(0.03); c.stroke();
      c.beginPath(); c.ellipse(0.3 * r, 0.2 * r, 0.14 * r, 0.07 * r, 0, 0, 7); c.fillStyle = '#E8735C'; c.fill();
    } else if (k === 9) {
      [[-0.6, -0.5, 0.025], [0.55, -0.62, 0.03], [-0.7, 0.45, 0.02], [0.68, 0.5, 0.025], [0.05, -0.85, 0.02], [-0.1, 0.85, 0.02]].forEach(([x, y, s]) => dot(c, x * r, y * r, Math.max(0.8, s * r), 'rgba(255,255,255,.8)'));
      const ring = (front) => {
        c.save(); c.rotate(-0.35);
        c.beginPath(); c.ellipse(0, 0, 0.94 * r, 0.3 * r, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
        c.strokeStyle = INK; c.lineWidth = r * 0.15 + 3; c.lineCap = 'round'; c.stroke();
        c.strokeStyle = '#E7D7F6'; c.lineWidth = r * 0.15; c.stroke();
        c.strokeStyle = '#B9A3DA'; c.lineWidth = r * 0.035; c.stroke();
        c.restore();
      };
      ring(false);
      c.save();
      c.beginPath(); c.arc(0, 0, 0.58 * r, 0, 7); c.fillStyle = '#F2C641'; c.fill(); c.clip();
      band(c, 0.58 * r, -0.45, -0.2, '#D99E35', 0.03, 0); band(c, 0.58 * r, 0.25, 0.5, '#D99E35', 0.03, 2);
      c.restore();
      c.beginPath(); c.arc(0, 0, 0.58 * r, 0, 7); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
      ring(true);
    } else {
      c.beginPath();
      for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, q = 0.8 + 0.05 * Math.sin(i * 1.5); c.lineTo(Math.cos(a) * q * r, Math.sin(a) * q * r); }
      c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = lw(0.06); c.stroke();
      face(c, r, true);
    }
    c.restore();
    c.beginPath(); c.arc(0, 0, r - 1, 0, 7); c.lineWidth = 2; c.strokeStyle = INK; c.stroke();
  }

  App.register({
    id: 'planet-drop',
    name: T('Planet Drop', 'Planetenval'),
    cat: 'puzzle',
    by: 'IAMichan',
    added: '2026-12-10',
    changes: [{ by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }],
    badge: T('New', 'Nieuw'),
    desc: T('Drop space pebbles into a jar and melt them together into moons, planets and finally a sun.', 'Laat ruimtekiezels in een pot vallen en smelt ze samen tot manen, planeten en uiteindelijk een zon.'),
    tags: 'planets merge drop physics space jar sun moon stars planeten samensmelten vallen ruimte pot zon maan sterren suika watermelon game watermeloen',
    icon,
    art,
    help: T(`<p>Move the saucer over the jar and let go to drop a body. When two of the same kind touch, they melt into the next bigger one: pebble, asteroid, moon … all the way up to a <b>sun</b>. Two suns explode in a <b>supernova</b> for a big bonus.</p>
      <p>Only the five smallest bodies can be dropped. The box at the bottom left shows the next one, the strip next to it the whole chain.</p>
      <p>When a new body melts together again right away, that's a <b>chain</b>: every next link scores extra. Don't let anything stay above the dashed line: after two seconds the jar overflows and the game is over.</p>
      <p><b>Easy</b>: only the four smallest drop. <b>Hard</b>: a narrower jar and bigger drops.</p>`,
    `<p>Schuif het schoteltje over de pot en laat los om een hemellichaam te laten vallen. Raken er twee van dezelfde soort elkaar, dan smelten ze samen tot de volgende maat: kiezel, asteroïde, maan … helemaal tot een <b>zon</b>. Twee zonnen ontploffen in een <b>supernova</b> voor een flinke bonus.</p>
      <p>Alleen de vijf kleinste kun je laten vallen. Het vakje linksonder laat zien welke hierna komt, de strook ernaast de hele reeks.</p>
      <p>Smelt een nieuw hemellichaam meteen weer samen, dan is dat een <b>ketting</b>: elke volgende schakel levert extra punten op. Laat niets boven de stippellijn hangen: na twee seconden loopt de pot over en is het spel voorbij.</p>
      <p><b>Makkelijk</b>: alleen de vier kleinste vallen. <b>Moeilijk</b>: een smallere pot en grotere brokken.</p>`),
    controls: [
      { keys: ['Left', 'Right'], pad: 'dpad', touch: T('Drag', 'Slepen'), do: T('Move the saucer', 'Schoteltje verplaatsen') },
      { keys: ['Space', 'Enter', 'Down'], pad: 'A', touch: T('Let go', 'Loslaten'), do: T('Drop', 'Laten vallen') },
    ],
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + v : null; },
    achievements: [
      { id: 'chain3', name: T('Chain reaction', 'Kettingreactie'), desc: T('Merge three times in one chain.', 'Smelt drie keer samen in één ketting.'), icon: 'bolt', test: (e) => e.data && e.data.bestChain >= 3 },
      { id: 'ringed', name: T('Ring master', 'Ringmeester'), desc: T('Make a ringed giant.', 'Maak een ringreus.'), icon: 'moon', test: (e) => e.data && e.data.maxStage >= 9 },
      { id: 'sun', name: T('Let there be light', 'Er zij licht'), desc: T('Make a sun.', 'Maak een zon.'), icon: 'starFill', test: (e) => e.data && e.data.maxStage >= 10 },
      { id: 'nova', name: 'Supernova', desc: T('Let two suns explode.', 'Laat twee zonnen ontploffen.'), icon: 'flame', test: (e) => e.data && e.data.novas >= 1 },
      { id: 'p5000', name: T('Star gazer', 'Sterrenkijker'), desc: T('Score 5000 points in one game.', 'Haal 5000 punten in één spel.'), icon: 'trophy', test: (e) => e.score >= 5000 },
    ],
    levels: {
      count: LV.length,
      worlds: [[T('Inner orbit', 'Binnenbaan'), 1], [T('Gas giants', 'Gasreuzen'), 7], [T('Deep space', 'Diepe ruimte'), 13]],
      get(n) {
        const [goal, lv] = LV[n - 1] || LV[0], p = par(goal, lv);
        return { options: { level: lv, goal }, goal: goalText(goal), stars: (res) => { const d = res.data ? res.data.drops : Infinity; return d <= p ? 3 : d <= p * 1.5 ? 2 : 1; } };
      },
      endless: (k) => pdEndless(k),
    },
    css,
    tune: TUNE,

    mount(root, ctx) {
      const { h } = ctx;
      let lvl = ctx.option('level', 'normal');
      if (!DIFF[lvl]) lvl = 'normal';
      const D = DIFF[lvl];
      const goal = Math.max(0, Math.min(TOP, Math.round(+ctx.option('goal', 0) || 0)));
      const maxDrops = goal ? Math.max(0, Math.round(+ctx.option('max', 0) || 0)) : 0; // endless levels: a drop limit
      const jw = Math.round(ctx.tune('width') * D.jar), L = (W - jw) / 2, R = L + jw;
      const bestKey = lvl === 'normal' ? 'score' : 'score:' + lvl;
      const best = ctx.best(bestKey) || 0;
      const reduced = App.reducedMotion();

      // in a level: the drops so far and the most drops that still give three stars
      const bar = ctx.bar([{ key: 'p', label: T('Points', 'Punten'), value: 0, hl: true },
        goal ? null : { key: 'b', label: T('Best', 'Record'), value: best || '–' },
        { key: 'd', label: T('Dropped', 'Losgelaten'), value: 0 },
        goal ? { key: 's', label: T('3 stars', '3 sterren'), value: '≤ ' + par(goal, lvl) } : null,
        maxDrops ? { key: 'm', label: T('Limit', 'Limiet'), value: maxDrops } : null]);
      root.appendChild(bar);
      if (!ctx.locked || 'level' in ctx.session.options) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const { wrap, cv, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('pd-wrap');
      cv.setAttribute('role', 'img');
      cv.setAttribute('aria-label', T('A glass jar with planets', 'Een glazen pot met planeten'));
      const touch = matchMedia('(pointer: coarse)').matches;
      root.appendChild(h('div', { class: 'pd-hint' }, touch ? T('Drag along the top, let go to drop', 'Sleep langs de bovenkant, laat los om te laten vallen') : T('Move the mouse and click, or use the arrows and space', 'Beweeg de muis en klik, of gebruik de pijltjes en spatie')));

      // cosmetic randomness (particles, stars): never ctx.rng, so the drop sequence only depends on the drops
      let cs = 20261210;
      const fr = () => ((cs = (cs * 1664525 + 1013904223) >>> 0) / 4294967296);
      const dpr = Math.min(3, devicePixelRatio || 1);
      const off = (w, hh) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * dpr); c.height = Math.ceil(hh * dpr); const x = c.getContext('2d'); x.scale(dpr, dpr); return [c, x]; };
      // one sprite per stage, plus the light (it doesn't turn with the body) and a soft shadow
      const SPR = STAGES.map((s, k) => { const m = s.r + 3, [c, x] = off(m * 2, m * 2); x.translate(m, m); paint(x, k, s.r); return c; });
      const LIGHT = (() => {
        const r = 64, [c, x] = off(r * 2, r * 2);
        x.translate(r, r);
        x.beginPath(); x.arc(0, 0, r - 1.5, 0, 7); x.clip();
        const gr = x.createRadialGradient(-0.32 * r, -0.38 * r, r * 0.05, -0.1 * r, -0.1 * r, r * 1.2);
        gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(25,12,45,.42)');
        x.fillStyle = gr; x.fillRect(-r, -r, r * 2, r * 2);
        x.beginPath(); x.arc(0, 0, r * 0.7, Math.PI * 1.12, Math.PI * 1.42); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = r * 0.1; x.lineCap = 'round'; x.stroke();
        return c;
      })();
      const SHADOW = (() => {
        const r = 64, [c, x] = off(r * 2, r * 2);
        const gr = x.createRadialGradient(r, r, r * 0.55, r, r, r);
        gr.addColorStop(0, 'rgba(8,4,20,.45)'); gr.addColorStop(1, 'rgba(8,4,20,0)');
        x.fillStyle = gr; x.fillRect(0, 0, r * 2, r * 2);
        return c;
      })();
      const stars = Array.from({ length: 26 }, () => ({ x: fr() * W, y: fr() * H, r: 0.7 + fr() * 1.1, p: fr() * 6.28, s: 1 + fr() * 2 }));
      const BG = (() => {
        const [c, x] = off(W, H);
        const gr = x.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, '#121735'); gr.addColorStop(0.6, '#1E1840'); gr.addColorStop(1, '#2A1C47');
        x.fillStyle = gr; x.fillRect(0, 0, W, H);
        [[70, 150, 140, 'rgba(123,92,200,.22)'], [300, 380, 160, 'rgba(46,156,154,.16)'], [120, 470, 120, 'rgba(224,103,154,.12)']].forEach(([cx, cy, rr, col]) => {
          const n = x.createRadialGradient(cx, cy, 0, cx, cy, rr); n.addColorStop(0, col); n.addColorStop(1, 'rgba(0,0,0,0)');
          x.fillStyle = n; x.fillRect(0, 0, W, H);
        });
        for (let i = 0; i < 110; i++) { x.globalAlpha = 0.25 + fr() * 0.6; dot(x, fr() * W, fr() * H, 0.4 + fr() * 0.9, '#FFFFFF'); }
        x.globalAlpha = 1;
        return c;
      })();

      /* ---------- state ---------- */
      let bodies = [], parts = [], rings = [], pops = [];
      let state = 'play', points = 0, maxStage = -1, chain = 0, bestChain = 0, novas = 0, drops = 0, merges = 0;
      let simT = 0, acc = 0, t = 0, dangerT = 0, tick = 0, flash = 0, shake = 0, heldIn = 1, coolT = 0, uid = 1, thuds = 0;
      const reached = STAGES.map(() => false);
      const pickK = () => {
        const w = D.w, tot = w.reduce((a, b) => a + b, 0);
        let v = ctx.rng.next() * tot;
        for (let i = 0; i < w.length; i++) { v -= w[i]; if (v < 0) return i; }
        return 0;
      };
      let cur = pickK(), nextK = pickK();
      let aimX = W / 2, aiming = false;
      const heldR = () => STAGES[cur >= 0 ? cur : nextK].r;
      const dropY = (r) => 30 + r;

      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };

      function addBody(k, x, y, vx, vy, r0, age) {
        const R0 = STAGES[k].r;
        const b = { id: uid++, k, x, y, vx, vy, ox: x, oy: y, pvx: vx, pvy: vy, r: r0 || R0, R: R0, im: 1 / (R0 * R0), a: 0, w: 0, age: age || 0, wob: 0, hit: false, dead: false };
        bodies.push(b);
        reach(k, b);
        return b;
      }
      function reach(k, b) {
        reached[k] = true;
        if (k <= maxStage) return;
        const first = maxStage >= 0 && k >= 5;
        maxStage = k;
        if (first) { pops.push({ x: b.x, y: b.y - b.R - 8, text: STAGES[k].name + '!', life: 1.6, max: 1.6, big: true }); ctx.sfx.good(); }
        if (goal && k >= goal) endGame(true);
      }

      function drop() {
        if (state !== 'play' || cur < 0) return;
        if (maxDrops && drops >= maxDrops) return endGame(false, true);
        const r = STAGES[cur].r;
        const x = Math.max(L + r + 0.5, Math.min(R - r - 0.5, aimX));
        addBody(cur, x, dropY(r), 0, 40);
        drops++; bar.set('d', drops);
        cur = -1; coolT = ctx.tune('cool');
        ctx.tone(420, 0.05, 'sine', 0.04);
      }

      /* ---------- physics ---------- */
      const C = [];
      let nc = 0;
      const mergeList = [];
      function contact(a, b, nx, ny, ov) {
        const c = C[nc] || (C[nc] = {});
        c.a = a; c.b = b; c.nx = nx; c.ny = ny; c.ov = ov; nc++;
      }
      function walls(b, rec) {
        if (b.x - b.r < L) { const o = L - (b.x - b.r); b.x += o; if (rec) contact(null, b, 1, 0, o); }
        else if (b.x + b.r > R) { const o = b.x + b.r - R; b.x -= o; if (rec) contact(null, b, -1, 0, o); }
        if (b.y + b.r > JB) { const o = b.y + b.r - JB; b.y -= o; if (rec) contact(null, b, 0, -1, o); }
      }
      function substep(hs) {
        const G = ctx.tune('grav'), e = ctx.tune('bounce'), mu = ctx.tune('fric'), damp = 1 - 0.2 * hs;
        for (const b of bodies) {
          if (b.r < b.R) b.r = Math.min(b.R, b.r + Math.max(0.04, (b.R - b.r) * 0.05));
          b.vy += G * hs; b.vx *= damp; b.vy *= damp;
          b.pvx = b.vx; b.pvy = b.vy; b.ox = b.x; b.oy = b.y;
          b.x += b.vx * hs; b.y += b.vy * hs;
        }
        // sort by left edge (insertion sort: almost sorted already), so the pair loop can stop early
        for (let i = 1; i < bodies.length; i++) {
          const b = bodies[i], e0 = b.x - b.r;
          let j = i - 1;
          while (j >= 0 && bodies[j].x - bodies[j].r > e0) { bodies[j + 1] = bodies[j]; j--; }
          bodies[j + 1] = b;
        }
        nc = 0; mergeList.length = 0;
        const n = bodies.length;
        for (let it = 0; it < ITER; it++) {
          const rec = it === 0;
          for (let i = 0; i < n; i++) {
            const a = bodies[i], right = a.x + a.r;
            for (let j = i + 1; j < n; j++) {
              const b = bodies[j];
              if (b.x - b.r > right) break;
              const dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r;
              if (dy > rr || dy < -rr) continue;
              const d2 = dx * dx + dy * dy;
              if (d2 >= rr * rr) continue;
              let d = Math.sqrt(d2), nx = 0, ny = 1;
              if (d > 1e-6) { nx = dx / d; ny = dy / d; } else d = 0;
              const o = rr - d, s = o / (a.im + b.im);
              a.x -= nx * s * a.im; a.y -= ny * s * a.im;
              b.x += nx * s * b.im; b.y += ny * s * b.im;
              if (rec) { contact(a, b, nx, ny, o); if (a.k === b.k) mergeList.push(a, b); }
            }
          }
          for (let i = 0; i < n; i++) walls(bodies[i], rec);
        }
        // velocity from the projected positions, but a push-apart may add at most POP px/s per substep (a squeezed or
        // growing neighbour nudges a body instead of launching it)
        for (const b of bodies) {
          const dx = (b.x - b.ox) / hs - b.vx, dy = (b.y - b.oy) / hs - b.vy, d = Math.hypot(dx, dy), f = d > POP ? POP / d : 1;
          b.vx += dx * f; b.vy += dy * f;
        }
        // velocity pass: friction (Coulomb, from the push), then the normal speed of every contact becomes the bounce
        // of its approach speed, so resting contacts end at exactly zero: no jitter
        for (let i = 0; i < nc; i++) {
          const c = C[i], a = c.a, b = c.b, nx = c.nx, ny = c.ny;
          const aim = a ? a.im : 0, sum = aim + b.im;
          const rvx = b.vx - (a ? a.vx : 0), rvy = b.vy - (a ? a.vy : 0);
          const vn = rvx * nx + rvy * ny;
          const tx = rvx - vn * nx, ty = rvy - vn * ny, vt = Math.hypot(tx, ty);
          if (vt > 1e-6 && mu > 0) {
            const dv = Math.min(vt, (mu * c.ov) / hs), fx = (tx / vt) * dv, fy = (ty / vt) * dv;
            b.vx -= (fx * b.im) / sum; b.vy -= (fy * b.im) / sum;
            if (a) { a.vx += (fx * aim) / sum; a.vy += (fy * aim) / sum; }
          }
          const pre = (b.pvx - (a ? a.pvx : 0)) * nx + (b.pvy - (a ? a.pvy : 0)) * ny;
          const vn2 = (b.vx - (a ? a.vx : 0)) * nx + (b.vy - (a ? a.vy : 0)) * ny;
          const dvn = (pre < -40 ? -e * pre : 0) - vn2;
          b.vx += (nx * dvn * b.im) / sum; b.vy += (ny * dvn * b.im) / sum;
          if (a) { a.vx -= (nx * dvn * aim) / sum; a.vy -= (ny * dvn * aim) / sum; }
          // a body resting on something rolls along with it (only for the look)
          if (ny < -0.4) b.w += ((b.vx - (a ? a.vx : 0)) / b.r - b.w) * 0.08;
          if (pre < -260 && !b.hit && b.age < 4) { b.hit = true; if (thuds < 2) { thuds++; ctx.tone(150 + b.k * -8 + fr() * 30, 0.07, 'triangle', 0.05); } }
        }
        for (const b of bodies) {
          const sp = Math.hypot(b.vx, b.vy);
          if (sp > VMAX) { b.vx *= VMAX / sp; b.vy *= VMAX / sp; }
          b.a += b.w * hs;
        }
        // merges, in a fixed order
        let gone = false;
        for (let i = 0; i < mergeList.length; i += 2) {
          const a = mergeList[i], b = mergeList[i + 1];
          if (a.dead || b.dead || a.k !== b.k) continue;
          a.dead = b.dead = true; gone = true;
          if (a.k === TOP) nova(a, b); else merge(a, b);
        }
        if (gone) bodies = bodies.filter((b) => !b.dead);
      }
      /* A chain is a cascade: a body made by a merge that merges again within a second continues its chain. */
      function chainUp(a, b) {
        const c = (p) => (p.born != null && simT - p.born <= CHAIN ? p.chain : 0);
        chain = Math.max(c(a), c(b)) + 1;
        bestChain = Math.max(bestChain, chain);
        return 1 + (chain - 1) * 0.5;
      }
      function merge(a, b) {
        const k = a.k + 1, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
        const nb = addBody(k, x, y, (a.vx + b.vx) / 2, (a.vy + b.vy) / 2, Math.max(a.r, b.r), Math.max(a.age, b.age));
        nb.wob = 1; nb.a = a.a; nb.hit = true;
        merges++;
        const gain = Math.round(STAGES[k].pts * chainUp(a, b));
        nb.born = simT; nb.chain = chain;
        points += gain; bar.set('p', points);
        if (points > best && best && !goal) bar.set('b', points);
        burst(x, y, STAGES[k].r, STAGES[k].col, 8 + k * 2);
        pops.push({ x, y: y - 6, text: '+' + gain, life: 0.9, max: 0.9 });
        if (chain >= 2) pops.push({ x, y: y + 14, text: T('Chain ×' + chain, 'Ketting ×' + chain), life: 1.1, max: 1.1, chain: true });
        const f = 720 * Math.pow(0.9, k) * (1 + Math.min(chain - 1, 6) * 0.1);
        ctx.tone(f, 0.11, 'sine', 0.08);
        ctx.timeout(() => ctx.tone(f * 1.5, 0.09, 'triangle', 0.05), 55);
        if (k >= 4) ctx.vibrate(8 + k);
      }
      function nova(a, b) {
        const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
        novas++; merges++;
        const gain = Math.round(NOVA * chainUp(a, b));
        points += gain; bar.set('p', points);
        if (points > best && best && !goal) bar.set('b', points);
        for (const o of bodies) {
          if (o.dead) continue;
          const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy) || 1;
          if (d < 220) { const p = 700 * (1 - d / 220); o.vx += (dx / d) * p; o.vy += (dy / d) * p - p * 0.3; }
        }
        burst(x, y, 90, '#FFE58A', 60); burst(x, y, 60, '#FF8A3D', 30);
        rings.push({ x, y, r: 20, max: 1, life: 1, col: '#FFF3B0', w: 6 });
        pops.push({ x, y: y - 10, text: 'Supernova! +' + gain, life: 1.8, max: 1.8, big: true });
        flash = 1; if (!reduced) shake = 7;
        [520, 660, 880, 1170].forEach((fq, i) => ctx.timeout(() => ctx.tone(fq, 0.18, 'triangle', 0.07), i * 70));
        ctx.vibrate([30, 40, 70]);
      }
      function burst(x, y, r, col, n) {
        rings.push({ x, y, r: r * 0.6, max: 0.45, life: 0.45, col, w: 3 });
        for (let i = 0; i < n; i++) {
          const a = fr() * 6.28, s = 60 + fr() * 160;
          parts.push({ x: x + Math.cos(a) * r * 0.6, y: y + Math.sin(a) * r * 0.6, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.5 + fr() * 0.4, max: 0.9, col: i % 3 ? col : '#FFFFFF', s: 1.5 + fr() * 2 });
        }
      }
      function step() {
        simT += STEP;
        thuds = 0;
        const hs = STEP / SUB;
        for (let s = 0; s < SUB && state === 'play'; s++) substep(hs);
        let above = false;
        for (const b of bodies) { b.age += STEP; if (b.age > GRACE && b.y - b.r < DANGER) above = true; }
        if (state !== 'play') return;
        if (above) {
          dangerT += STEP;
          if (dangerT - tick >= 0.5) { tick = Math.floor(dangerT / 0.5) * 0.5; ctx.tone(880, 0.05, 'square', 0.03); }
          if (dangerT >= ctx.tune('danger')) endGame(false);
        } else { dangerT = 0; tick = 0; }
      }

      function endGame(win, out) {
        if (state !== 'play') return;
        state = win ? 'won' : 'over';
        const score = points, name = STAGES[Math.max(0, maxStage)].name;
        if (ctx.mode !== 'level') ctx.setBest(bestKey, score, 'max');
        if (!win) { ctx.sfx.bad(); ctx.vibrate([20, 40, 20]); }
        const stats = [[T('Points', 'Punten'), score], [T('Biggest', 'Grootste'), name], [T('Longest chain', 'Langste ketting'), bestChain], [T('Dropped', 'Losgelaten'), drops]];
        if (novas) stats.push(['Supernova', novas]);
        ctx.timeout(() => ctx.finish({
          win: win ? true : goal ? false : score > 0 ? true : undefined,
          score,
          data: { maxStage, bestChain, novas, drops, merges },
          title: win ? T('Goal reached', 'Doel gehaald') : score > best && best && !goal ? T('New best', 'Nieuw record') : out ? T('Out of drops', 'Geen worpen meer') : T('The jar is full', 'De pot is vol'),
          text: win ? T('You made ' + aEn(STAGES[goal].en) + ' in ' + drops + ' drops.', 'Je maakte een ' + STAGES[goal].nl.toLowerCase() + ' met ' + drops + ' hemellichamen.')
            : T('You scored ' + score + ' points. Your biggest body: ' + name + '.', 'Je haalde ' + score + ' punten. Je grootste hemellichaam: ' + name + '.'),
          stats,
        }), 1400);
      }

      /* ---------- input ---------- */
      const btn = ctx.input.buttons({ left: ['ArrowLeft', 'a'], right: ['ArrowRight', 'd'], drop: [' ', 'Enter', 'ArrowDown', 's'] });
      function resume() { if (state === 'paused') { state = 'play'; ov.remove(); acc = 0; } }
      ctx.on(wrap, 'pointerdown', (e) => {
        e.preventDefault();
        if (state === 'paused') { resume(); return; }
        aiming = true; aimX = pt(e).x;
        try { wrap.setPointerCapture(e.pointerId); } catch (_e) { /* not capturable */ }
      });
      ctx.on(wrap, 'pointermove', (e) => { if (aiming || e.pointerType === 'mouse') aimX = pt(e).x; });
      ctx.on(wrap, 'pointerup', (e) => { if (!aiming) return; aiming = false; aimX = pt(e).x; drop(); });
      ctx.on(wrap, 'pointercancel', () => { aiming = false; });
      ctx.on(document, 'visibilitychange', () => { if (document.hidden && state === 'play') { state = 'paused'; aiming = false; showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); } });

      ctx.loop((dt) => {
        t += dt;
        if (state === 'paused') { if (btn.pressed('drop')) resume(); }
        else if (state === 'play') {
          const dir = (btn.held('right') ? 1 : 0) - (btn.held('left') ? 1 : 0);
          if (dir) aimX += dir * 300 * dt;
          if (btn.pressed('drop')) drop();
          if (cur < 0) { coolT -= dt; if (coolT <= 0) { cur = nextK; nextK = pickK(); heldIn = 0; } }
          acc += dt;
          let n = 0;
          while (acc >= STEP && n < 3 && state === 'play') { step(); acc -= STEP; n++; }
          if (n === 3) acc = 0;
        } else btn.pressed('drop');
        const r = heldR();
        aimX = Math.max(L + r + 0.5, Math.min(R - r - 0.5, aimX));
        heldIn = Math.min(1, heldIn + dt * 7);
        for (const b of bodies) b.wob = Math.max(0, b.wob - dt * 2.2);
        for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.vx *= 1 - dt * 1.5; p.life -= dt; }
        parts = parts.filter((p) => p.life > 0);
        for (const q of rings) q.life -= dt;
        rings = rings.filter((q) => q.life > 0);
        for (const q of pops) { q.life -= dt; q.y -= dt * (q.big ? 18 : 32); }
        pops = pops.filter((q) => q.life > 0);
        flash = Math.max(0, flash - dt * 2.2);
        shake = Math.max(0, shake - dt * 18);
        draw();
      });

      /* ---------- drawing ---------- */
      function body(k, x, y, r, a, sx, sy) {
        const m = STAGES[k].r + 3, f = r / STAGES[k].r;
        g.save();
        g.translate(x, y);
        if (sx !== 1 || sy !== 1) g.scale(sx, sy);
        g.rotate(a);
        g.drawImage(SPR[k], -m * f, -m * f, 2 * m * f, 2 * m * f);
        g.rotate(-a);
        g.drawImage(LIGHT, -r, -r, r * 2, r * 2);
        g.restore();
      }
      function glow(x, y, r, s) {
        const gr = g.createRadialGradient(x, y, r * 0.9, x, y, r * s);
        gr.addColorStop(0, 'rgba(255,200,80,.45)'); gr.addColorStop(1, 'rgba(255,170,60,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * s, 0, 7); g.fill();
      }
      function jarPath(p) {
        g.beginPath();
        g.moveTo(L - p, JT - 6); g.lineTo(L - p, JB - 12);
        g.quadraticCurveTo(L - p, JB + p, L + 12, JB + p);
        g.lineTo(R - 12, JB + p);
        g.quadraticCurveTo(R + p, JB + p, R + p, JB - 12);
        g.lineTo(R + p, JT - 6);
      }
      function text(s, x, y, size, fill, lw) {
        g.font = '800 ' + size + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
        g.lineWidth = lw || 4; g.strokeStyle = INK; g.strokeText(s, x, y);
        g.fillStyle = fill; g.fillText(s, x, y);
      }
      function draw() {
        g.save();
        if (shake > 0) g.translate((fr() - 0.5) * shake, (fr() - 0.5) * shake);
        g.drawImage(BG, -8, -8, W + 16, H + 16);
        for (const s of stars) {
          const a = reduced ? 0.6 : 0.35 + 0.35 * Math.sin(t * s.s + s.p);
          g.globalAlpha = a; dot(g, s.x, s.y, s.r, '#FFFFFF');
        }
        g.globalAlpha = 1;
        // the jar: the back of the glass
        jarPath(4); g.lineTo(L - 4, JT - 6); g.closePath();
        g.fillStyle = 'rgba(160,195,255,.07)'; g.fill();
        // bodies: soft shadows first, then the bodies
        for (const b of bodies) g.drawImage(SHADOW, b.x + 3 - b.r * 1.12, b.y + 5 - b.r * 1.12, b.r * 2.24, b.r * 2.24);
        for (const b of bodies) {
          if (b.k === TOP) glow(b.x, b.y, b.r, reduced ? 1.4 : 1.35 + 0.08 * Math.sin(t * 3 + b.id));
          const wv = reduced ? 0 : b.wob * 0.12 * Math.sin((1 - b.wob) * 22);
          body(b.k, b.x, b.y, b.r, b.a, 1 + wv, 1 - wv);
        }
        // the front of the glass
        jarPath(4);
        g.lineCap = 'round'; g.lineJoin = 'round';
        g.strokeStyle = INK; g.lineWidth = 9; g.stroke();
        g.strokeStyle = '#9FC2E8'; g.lineWidth = 4.5; g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(L - 5, JT); g.lineTo(L - 5, JB - 16); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 6;
        g.beginPath(); g.moveTo(L + 12, JT + 30); g.lineTo(L + 12, JB - 40); g.stroke();
        g.beginPath(); g.moveTo(R - 14, JT + 60); g.lineTo(R - 14, JT + 120); g.stroke();
        [L - 4, R + 4].forEach((x) => { g.fillStyle = '#9FC2E8'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.roundRect(x - 7, JT - 12, 14, 8, 4); g.fill(); g.stroke(); });
        // the danger line: dashed; with a body above it, it blinks and fills up as a countdown
        const warn = dangerT > 0 && state !== 'won';
        const frac = Math.min(1, dangerT / ctx.tune('danger'));
        const blink = reduced ? 1 : 0.55 + 0.45 * Math.cos(t * Math.PI * (3 + frac * 2));
        g.setLineDash([7, 6]);
        g.strokeStyle = warn ? `rgba(255,95,95,${blink})` : 'rgba(255,255,255,.28)'; g.lineWidth = warn ? 2.5 : 1.5;
        g.beginPath(); g.moveTo(L + 2, DANGER); g.lineTo(R - 2, DANGER); g.stroke();
        g.setLineDash([]);
        if (warn) {
          g.fillStyle = 'rgba(255,95,95,.85)'; g.fillRect(L + 2, DANGER - 7, (jw - 4) * frac, 4);
          const wx = R - 16, wy = DANGER - 22;
          g.beginPath(); g.moveTo(wx, wy - 9); g.lineTo(wx + 10, wy + 8); g.lineTo(wx - 10, wy + 8); g.closePath();
          g.fillStyle = '#F2C641'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
          g.fillStyle = INK; g.font = '900 12px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('!', wx, wy + 6);
        }
        // the saucer, its beam, the body it holds and where it will land
        if (state === 'play' || state === 'paused') {
          const k = cur >= 0 ? cur : -1, r = heldR(), y = dropY(r);
          if (k >= 0) {
            let land = JB - r;
            for (const b of bodies) {
              const dx = Math.abs(b.x - aimX), rr = b.r + r;
              if (dx < rr) land = Math.min(land, b.y - Math.sqrt(rr * rr - dx * dx));
            }
            if (land > y + r) {
              g.setLineDash([3, 6]); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
              g.beginPath(); g.moveTo(aimX, y + r + 4); g.lineTo(aimX, land + r); g.stroke(); g.setLineDash([]);
            }
            g.fillStyle = 'rgba(140,220,255,.16)';
            g.beginPath(); g.moveTo(aimX - 8, 26); g.lineTo(aimX + 8, 26); g.lineTo(aimX + r + 4, y); g.lineTo(aimX - r - 4, y); g.closePath(); g.fill();
            const s = 0.4 + 0.6 * heldIn;
            body(k, aimX, y, r * s, 0, 1, 1);
          }
          g.lineWidth = 2; g.strokeStyle = INK;
          g.fillStyle = '#8FD3F0'; g.beginPath(); g.arc(aimX, 19, 9, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = '#C9D3E6'; g.beginPath(); g.ellipse(aimX, 21, 24, 7, 0, 0, 7); g.fill(); g.stroke();
          for (let i = -1; i <= 1; i++) dot(g, aimX + i * 11, 22, 2, (Math.floor(t * 4) + i) % 3 === 0 && !reduced ? '#FFF3B0' : '#F2C641');
          g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(aimX - 3, 15, 2.5, 0, 7); g.fill();
        }
        // sparks, rings and score pops
        for (const q of rings) {
          const k = 1 - q.life / q.max;
          g.globalAlpha = q.life / q.max; g.strokeStyle = q.col; g.lineWidth = q.w;
          g.beginPath(); g.arc(q.x, q.y, q.r * (1 + k * (q.w > 4 ? 5 : 0.9)), 0, 7); g.stroke();
        }
        for (const p of parts) { g.globalAlpha = Math.min(1, p.life / 0.4); dot(g, p.x, p.y, p.s, p.col); }
        for (const q of pops) {
          g.globalAlpha = Math.min(1, q.life / 0.35);
          text(q.text, q.x, q.y, q.big ? 20 : q.chain ? 13 : 16, q.chain ? '#F2C641' : q.big ? '#FFF3B0' : '#FBF6EA', q.big ? 5 : 4);
        }
        g.globalAlpha = 1;
        g.restore();
        // the strip at the bottom: the next body and the whole chain
        const sy = 545;
        g.fillStyle = 'rgba(255,255,255,.08)'; g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1.5;
        g.beginPath(); g.roundRect(6, sy - 19, 56, 38, 9); g.fill(); g.stroke();
        g.font = '700 9px system-ui, sans-serif'; g.textAlign = 'left'; g.fillStyle = 'rgba(255,255,255,.7)';
        g.fillText(T('Next', 'Volgende'), 11, sy - 8);
        body(nextK, 44, sy + 4, Math.min(STAGES[nextK].r, 12), 0, 1, 1);
        const x0 = 76, step = (W - x0 - 10) / STAGES.length;
        for (let k = 0; k < STAGES.length; k++) {
          const x = x0 + step * (k + 0.5), rr = 4.5 + k * 0.72;
          if (k) dot(g, x - step / 2, sy, 1.3, 'rgba(255,255,255,.3)');
          g.globalAlpha = reached[k] ? 1 : 0.32;
          body(k, x, sy, rr, 0, 1, 1);
          g.globalAlpha = 1;
          if (goal && k === goal) {
            g.setLineDash([3, 3]); g.strokeStyle = '#F2C641'; g.lineWidth = 1.5;
            g.beginPath(); g.arc(x, sy, rr + 4, 0, 7); g.stroke(); g.setLineDash([]);
          }
        }
        if (flash > 0 && !reduced) { g.fillStyle = `rgba(255,245,210,${flash * 0.7})`; g.fillRect(0, 0, W, H); }
        else if (flash > 0) { g.fillStyle = `rgba(255,245,210,${flash * 0.25})`; g.fillRect(0, 0, W, H); }
      }
      draw();
    },
  });
})(window.App);
