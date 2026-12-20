/* Marble Chain: a chain of coloured marbles rolls along a winding track towards a hole. The shooter in the middle fires
   marbles into it: three or more of a colour pop. When the marbles on both sides of the gap match, the front part rolls
   back to meet them, which can pop again (a combo). If the chain reaches the hole, the game is over.
   Tracks are smooth curves (Catmull-Rom through control points, or a spiral and a heart from a formula), resampled per
   pixel so a position along the track is a table lookup. Classic is waves for points; 40 levels and endless levels. */
(function (App) {
  'use strict';
  const T = App.T;

  const W = 360, H = 560, R = 11, D = 2 * R, SX = 180, SY = 300;
  const K = '#231F2A';
  /* Six colours, each with its own symbol (as in Bubble Pop), so they also read without colour vision. */
  const COLORS = ['#E04B43', '#F2C641', '#4FB063', '#3F86D9', '#8E66D6', '#F08A35'];
  const NAMES = [T('red heart', 'rood hart'), T('yellow star', 'gele ster'), T('green diamond', 'groene ruit'), T('blue drop', 'blauwe druppel'), T('purple triangle', 'paarse driehoek'), T('orange square', 'oranje vierkant')];
  const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];

  /* ---------- tracks ---------- */
  /** Smooth curve through control points (Catmull-Rom), as a dense list of points. */
  function catmull(cp) {
    const out = [];
    for (let i = 0; i < cp.length - 1; i++) {
      const p0 = cp[Math.max(0, i - 1)], p1 = cp[i], p2 = cp[i + 1], p3 = cp[Math.min(cp.length - 1, i + 2)];
      const n = Math.max(4, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 4));
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map((a) => 0.5 * ((2 * p1[a]) + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3)));
      }
    }
    out.push(cp[cp.length - 1].slice());
    return out;
  }
  function formula(f, n) { const out = []; for (let i = 0; i <= n; i++) out.push(f(i / n)); return out; }
  /** Resampled every pixel: x, y and the length. */
  function resample(pts) {
    const xs = [pts[0][0]], ys = [pts[0][1]];
    let carry = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], l = Math.hypot(bx - ax, by - ay);
      let d = 1 - carry;
      while (d <= l) { xs.push(ax + ((bx - ax) * d) / l); ys.push(ay + ((by - ay) * d) / l); d += 1; }
      carry = l - (d - 1);
    }
    return { x: Float32Array.from(xs), y: Float32Array.from(ys), len: xs.length - 1 };
  }
  const TRACKS = [
    { id: 'ring', name: T('Square spiral', 'Vierkante spiraal'), pts: () => catmull([[392, 30], [55, 30], [24, 62], [24, 498], [55, 530], [305, 530], [336, 498], [336, 126], [305, 95], [118, 95], [88, 126], [88, 434], [118, 465], [242, 465], [272, 434], [272, 192], [242, 162], [168, 162]]) },
    { id: 'loop', name: T('Horseshoe', 'Hoefijzer'), pts: () => catmull([[392, 40], [60, 40], [28, 72], [28, 492], [60, 525], [300, 525], [332, 492], [332, 152], [300, 120], [130, 120], [98, 152], [98, 412], [130, 445], [230, 445], [262, 412], [262, 250], [232, 218], [196, 218]]) },
    { id: 'serpent', name: T('Serpent', 'Slang'), pts: () => catmull([[-30, 52], [296, 52], [332, 88], [296, 124], [64, 124], [28, 160], [28, 444], [64, 482], [296, 482], [332, 446], [296, 410], [112, 410]]) },
    { id: 'spiral', name: T('Spiral', 'Spiraal'), pts: () => formula((t) => { const a = -Math.PI / 2 + t * Math.PI * 2 * 1.62, r = 162 - 92 * t; return [SX + r * Math.cos(a), SY + 1.42 * r * Math.sin(a)]; }, 900) },
    { id: 'zigzag', name: T('Zigzag', 'Zigzag'), pts: () => catmull([[34, -30], [34, 476], [67, 512], [100, 476], [100, 92], [132, 56], [228, 56], [260, 92], [260, 476], [293, 512], [326, 476], [326, 132]]) },
    { id: 'heart', name: T('Heart', 'Hart'), pts: () => formula((u) => { const t = Math.PI + u * Math.PI * 2, s = 10.4 - 4.2 * u; return [SX + s * 16 * Math.sin(t) ** 3, SY - 18 - 1.32 * s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; }, 900) },
  ];
  const trackCache = {};
  const track = (i) => trackCache[i] || (trackCache[i] = resample(TRACKS[i].pts()));

  /* ---------- levels ---------- */
  const LEVELS = 40;
  const TRACK_ORDER = [0, 1, 2, 3, 4, 5];
  function levelSpec(n) {
    if (n > LEVELS) {
      const k = n - LEVELS, G = App.levels;
      return { track: (k + 2) % 6, cols: k % 4 === 3 ? 5 : 6, count: Math.round(G.grow(k, 84, 130, 30)), speed: Math.round(G.grow(k, 34, 50, 30)) };
    }
    const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
    return { track: TRACK_ORDER[(n - 1) % 6], cols: [3, 4, 5, 5 + (i >= 5)][w], count: Math.round(28 + n * 1.4), speed: Math.round(15 + n * 0.45) };
  }
  function levelCfg(n, k) {
    const sp = levelSpec(n);
    return {
      options: { stage: n },
      goal: k ? T(`Clear ${sp.count} marbles · endless ${k}`, `Ruim ${sp.count} knikkers op · eindeloos ${k}`) : T(`Clear all ${sp.count} marbles`, `Ruim alle ${sp.count} knikkers op`),
      stars: (r) => { const c = r.data && r.data.closest; return !r.win ? 0 : c == null ? 1 : c <= 0.6 ? 3 : c <= 0.8 ? 2 : 1; },
      starsText: T('Stars: 3★ if the chain never gets past 60% of the track · 2★ past no more than 80%', 'Sterren: 3★ als de ketting nooit voorbij 60% van de baan komt · 2★ niet voorbij 80%'),
    };
  }

  /* Sandbox values (docs/game-contract.md). Speeds are read every frame; the shot is traced in 4 px steps, far below a
     marble (22 px), so nothing tunnels at any speed. Colours and marbles build the Classic waves. */
  const TUNE = [
    { key: 'speed', name: T('Chain speed', 'Snelheid van de ketting'), min: 0.4, max: 2.5, step: 0.1, def: 1, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'shot', name: T('Shot speed', 'Snelheid van het schot'), min: 400, max: 1500, step: 50, def: 850, fmt: (v) => Math.round((v / 850) * 100) + '%' },
    { key: 'colors', name: T('Colours', 'Kleuren'), desc: T('Fewer colours make groups easier.', 'Met minder kleuren maak je makkelijker groepjes.'), min: 2, max: 6, step: 1, def: 4, restart: true },
    { key: 'count', name: T('Marbles per wave', 'Knikkers per golf'), min: 10, max: 140, step: 5, def: 50, restart: true },
    { key: 'aim', name: T('Aim line', 'Richtlijn'), desc: T('How far the dotted line reaches.', 'Hoe ver de stippellijn reikt.'), min: 0, max: 600, step: 20, def: 160, fmt: (v) => `${v} px` },
    { key: 'back', name: T('Roll back', 'Terugrollen'), desc: T('How fast the front of a broken chain rolls back when the colours on both sides match.', 'Hoe snel het voorste stuk van een gebroken ketting terugrolt als de kleuren aan beide kanten gelijk zijn.'), min: 80, max: 800, step: 20, def: 300, fmt: (v) => `${v} px/s` },
  ];

  /* ---------- drawing marbles ---------- */
  function symbol(g, k, s) {
    g.beginPath();
    if (k === 0) { g.moveTo(0, s * 0.95); g.bezierCurveTo(-s * 1.5, -s * 0.1, -s * 0.75, -s * 1.25, 0, -s * 0.38); g.bezierCurveTo(s * 0.75, -s * 1.25, s * 1.5, -s * 0.1, 0, s * 0.95); }
    else if (k === 1) for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? s * 0.46 : s * 1.1; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
    else if (k === 2) { g.moveTo(0, -s * 1.1); g.lineTo(s * 0.8, 0); g.lineTo(0, s * 1.1); g.lineTo(-s * 0.8, 0); }
    else if (k === 3) { g.moveTo(0, -s * 1.15); g.bezierCurveTo(s * 0.4, -s * 0.5, s * 0.82, -s * 0.05, s * 0.82, s * 0.32); g.arc(0, s * 0.32, s * 0.82, 0, Math.PI); g.bezierCurveTo(-s * 0.82, -s * 0.05, -s * 0.4, -s * 0.5, 0, -s * 1.15); }
    else if (k === 4) { g.moveTo(0, -s * 1.05); g.lineTo(s * 1.0, s * 0.75); g.lineTo(-s * 1.0, s * 0.75); }
    else g.rect(-s * 0.75, -s * 0.75, s * 1.5, s * 1.5);
    g.closePath();
  }
  /** The body of a marble (colour and symbol, turns as it rolls) and one shared highlight (stays put). */
  function sprites(dpr) {
    const S = D + 6;
    const mk = () => { const cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(S * dpr); const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, (S * dpr) / 2, (S * dpr) / 2); return [cv, g]; };
    const bodies = COLORS.map((col, k) => {
      const [cv, g] = mk(), r = R - 0.8;
      g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fillStyle = col; g.fill();
      symbol(g, k, r * 0.46); g.fillStyle = 'rgba(35,31,42,.55)'; g.fill();
      g.lineWidth = 1.2; g.strokeStyle = 'rgba(255,255,255,.6)'; g.stroke();
      return cv;
    });
    const [hl, g] = mk(), r = R - 0.8;
    const gr = g.createRadialGradient(-r * 0.4, -r * 0.45, r * 0.1, 0, 0, r);
    gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.45, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(35,31,42,.28)');
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fillStyle = gr; g.fill();
    g.lineWidth = 2; g.strokeStyle = K; g.stroke();
    g.beginPath(); g.arc(0, 0, r * 0.66, Math.PI * 1.12, Math.PI * 1.42); g.lineWidth = 2.2; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke();
    return { bodies, hl, S };
  }

  const css = `
  .mc-wrap { position: relative; width: 100%; max-width: min(430px, calc((100vh - 290px) * 360 / 560 + 18px), calc((100svh - 290px) * 360 / 560 + 18px)); min-width: min(100%, 250px); padding: 7px; border: 2px solid var(--ill-ink); border-radius: 18px;
    background: #2C5A4C; box-shadow: 0 4px 0 var(--mc-sh); --mc-sh: var(--ill-shadow); touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; cursor: crosshair; box-sizing: border-box; }
  [data-theme="dark"] .mc-wrap { --mc-sh: rgba(0, 0, 0, .6); background: #1B3A31; }
  .mc-wrap canvas { display: block; width: 100%; height: auto; border: 2px solid var(--ill-ink); border-radius: 11px; box-sizing: border-box; }
  .mc-hint { font-size: 12.5px; color: var(--muted); text-align: center; max-width: 430px; line-height: 1.4; }
  .mc-keys { display: block; }
  @media (pointer: coarse) { .mc-keys { display: none; } }
  `;

  App.register({
    id: 'marble-chain',
    name: T('Marble Chain', 'Knikkerketting'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-16',
    badge: T('New', 'Nieuw'),
    desc: T('Shoot marbles into the rolling chain and pop three of a colour before it reaches the hole.', 'Schiet knikkers in de rollende ketting en knal drie van een kleur voordat hij het gat bereikt.'),
    tags: 'marbles chain shooter match three colours combo knikkers ketting schieten kleuren combo arcade zuma luxor',
    icon: '<circle cx="12" cy="12" r="3.2"/><path d="M12 8.8V5"/><circle cx="4.5" cy="16.5" r="2.2"/><circle cx="8.5" cy="19.8" r="2.2"/><circle cx="13.2" cy="20.6" r="2.2"/><circle cx="17.8" cy="19" r="2.2"/><circle cx="20.6" cy="5.5" r="1.6"/>',
    art: (function () {
      const O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
      const m = (x, y, c) => `<circle cx="${x}" cy="${y}" r="5" fill="${c}" ${O}/><path d="M${x - 2.8} ${y - 0.8}a3 3 0 0 1 2-2.2" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1.4" stroke-linecap="round"/>`;
      return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" ${O}/>` +
        '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
        '<ellipse cx="24" cy="42" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
        `<path d="M7 33c3 6 12 8 19 5s12-10 11-18" fill="none" stroke="${K}" stroke-width="13" stroke-linecap="round"/>` +
        '<path d="M7 33c3 6 12 8 19 5s12-10 11-18" fill="none" stroke="#7A4A2E" stroke-width="9" stroke-linecap="round"/>' +
        m(8.5, 34.5, '#3F86D9') + m(15.5, 39.5, '#3F86D9') + m(24.5, 38.5, '#F2C641') + m(31.5, 33.5, '#4FB063') + m(36, 25.5, '#4FB063') +
        `<circle cx="20" cy="17" r="8.5" fill="#F6EBD3" ${O}/><rect x="22" y="7" width="6" height="8" rx="2" transform="rotate(35 25 11)" fill="#E9D6AE" ${O}/>` +
        m(20, 17, '#E04B43');
    })(),
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + App.fmtNum(v) : null; },
    controls: [
      { keys: ['Left', 'Right'], pad: 'dpad', touch: T('Drag', 'Slepen'), do: T('Aim (hold to turn faster)', 'Richten (vasthouden draait sneller)') },
      { keys: ['Space', 'Enter', 'Up'], pad: 'A', touch: T('Let go', 'Loslaten'), do: T('Shoot', 'Schieten') },
      { keys: ['X', 'Down'], pad: 'X', touch: T('Tap the shooter', 'Tik op de schieter'), do: T('Swap with the next marble', 'Wisselen met de volgende knikker') },
    ],
    help: T(`<p>A chain of marbles rolls along the track towards the hole. Aim from the shooter in the middle (drag, or point with a mouse) and let go to shoot a marble into the chain.</p>
      <ul><li>Three or more of the same colour <b>pop</b>.</li>
      <li>When the marbles on both sides of the gap match, the front part rolls back to them. If that makes three again, they pop too: a <b>combo</b>, worth more.</li>
      <li>Tap the shooter to swap with the next marble (shown in its middle). Every colour has its own symbol.</li></ul>
      <p>If the chain reaches the hole, the game is over. <b>Classic</b>: clear wave after wave for points. <b>Levels</b>: clear the chain; the further you keep it from the hole, the more stars.</p>`,
    `<p>Een ketting knikkers rolt over de baan naar het gat. Richt vanuit de schieter in het midden (slepen, of wijzen met een muis) en laat los om een knikker in de ketting te schieten.</p>
      <ul><li>Drie of meer van dezelfde kleur <b>knallen</b>.</li>
      <li>Zijn de knikkers aan beide kanten van het gat gelijk, dan rolt het voorste stuk terug. Zijn het er dan weer drie, dan knallen die ook: een <b>combo</b>, die meer waard is.</li>
      <li>Tik op de schieter om te wisselen met de volgende knikker (in het midden ervan). Elke kleur heeft een eigen symbool.</li></ul>
      <p>Bereikt de ketting het gat, dan is het spel voorbij. <b>Klassiek</b>: ruim golf na golf op voor punten. <b>Levels</b>: ruim de ketting op; hoe verder je hem van het gat houdt, hoe meer sterren.</p>`),
    tutorial: {
      seed: 11,
      steps: [
        { target: '.mc-wrap', text: T('The chain rolls towards the hole at the end of the track. Keep it away from there!', 'De ketting rolt naar het gat aan het eind van de baan. Houd hem daar weg!') },
        { target: '.mc-wrap', waitFor: 'shot', text: T('Drag to aim, then let go to shoot a marble into the chain.', 'Sleep om te richten en laat los om een knikker in de ketting te schieten.') },
        { target: '.mc-wrap', text: T('Three or more of one colour pop. If the colours on both sides of the gap match, the chain rolls back for a combo.', 'Drie of meer van één kleur knallen. Zijn de kleuren aan beide kanten van het gat gelijk, dan rolt de ketting terug voor een combo.') },
        { target: '.mc-swap', waitFor: 'swap', text: T('Tap the shooter or this button to swap with the next marble.', 'Tik op de schieter of op deze knop om te wisselen met de volgende knikker.') },
      ],
    },
    levels: {
      count: LEVELS,
      worlds: [[T('Pebble beach', 'Kiezelstrand'), 1, 'fields'], [T('Jungle', 'Jungle'), 11, 'club'], [T('Temple', 'Tempel'), 21, 'attic'], [T('Volcano', 'Vulkaan'), 31, 'arena']],
      get: (n) => levelCfg(n, 0),
      endless: (k, n) => levelCfg(n, k),
    },
    achievements: [
      { id: 'combo', name: T('Domino', 'Domino'), desc: T('Make a combo of 3 or more with one shot.', 'Maak een combo van 3 of meer met één schot.'), icon: 'bolt', test: (e) => e.data && e.data.maxCombo >= 3 },
      { id: 'safe', name: T('Far from the edge', 'Ver van de rand'), desc: T('Clear a level with three stars.', 'Haal een level met drie sterren.'), icon: 'medal', test: (e) => e.win && e.mode === 'level' && e.data && e.data.closest <= 0.6 },
      { id: 'big', name: T('Big pop', 'Grote knal'), desc: T('Pop 7 marbles at once.', 'Laat 7 knikkers tegelijk knallen.'), icon: 'sparkle', test: (e) => e.data && e.data.maxPop >= 7 },
      { id: 'p10k', name: T('Marble master', 'Knikkermeester'), desc: T('Score 10,000 points in Classic.', 'Scoor 10.000 punten in Klassiek.'), icon: 'crown', test: (e) => e.data && e.data.mode === 'classic' && e.score >= 10000 },
    ],
    tune: TUNE,
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const lvN = isLevel ? Math.max(1, ctx.option('stage', 1) | 0) : 0;
      const reduced = App.reducedMotion();
      const best = ctx.best('score') || 0;
      // effects only, so particles never change the game's own random numbers
      let fxSeed = ctx.rand(1e9) | 1;
      const deco = () => { fxSeed ^= fxSeed << 13; fxSeed ^= fxSeed >>> 17; fxSeed ^= fxSeed << 5; return ((fxSeed >>> 0) % 100000) / 100000; };

      /* ---------- the round ---------- */
      let wave = 0, spec, TR, L, chain = [], toSpawn = 0, lastCol = -1, runLen = 0;
      let score = 0, shots = 0, combo = 0, maxCombo = 0, maxPop = 0, popped = 0, closest = 0, rolling = true;
      let phase = 'play', ang = -Math.PI / 2, fly = null, cur = 0, nxt = 0, cool = 0, banner = null, danger = 0, overT = 0, swapT = 0;
      const parts = [], texts = [], checks = [];
      const startTrack = ctx.rand(6);
      function waveSpec(w) {
        if (isLevel) return levelSpec(lvN);
        return { track: (startTrack + w) % 6, cols: Math.min(6, ctx.tune('colors') + Math.floor(w / 2)), count: ctx.tune('count') + w * 8, speed: 20 * (1 + w * 0.1) };
      }
      function startWave() {
        spec = waveSpec(wave);
        TR = track(spec.track); L = TR.len;
        chain = []; toSpawn = spec.count; lastCol = -1; runLen = 0; rolling = true; closest = 0; checks.length = 0;
        bgCache = null;
        cur = ctx.rand(spec.cols); nxt = ctx.rand(spec.cols);
      }
      /** The next colour in the chain: often the same as the last (groups), never three in a row. */
      function spawnColour() {
        let c = lastCol >= 0 && runLen < 2 && ctx.rng.next() < 0.42 ? lastCol : ctx.rand(spec.cols);
        if (c === lastCol && runLen >= 2) c = (c + 1 + ctx.rand(spec.cols - 1)) % spec.cols;
        runLen = c === lastCol ? runLen + 1 : 1;
        lastCol = c;
        return c;
      }
      const posAt = (s) => {
        const i = Math.max(0, Math.min(L - 1, Math.floor(s))), f = Math.max(0, Math.min(1, s - i));
        return [TR.x[i] + (TR.x[i + 1] - TR.x[i]) * f, TR.y[i] + (TR.y[i + 1] - TR.y[i]) * f];
      };
      const gapNeed = (i) => R * chain[i - 1].w + R * chain[i].w;
      const touching = (i) => chain[i].s - chain[i - 1].s <= gapNeed(i) + 1;
      function present() { const seen = new Set(chain.map((m) => m.c)); return [...seen]; }
      function pickColour() { const p = present(); return p.length ? ctx.pick(p) : ctx.rand(spec.cols); }

      /* ---------- layout ---------- */
      const bar = ctx.bar([
        { key: 's', label: 'Score', value: 0, hl: true },
        { key: 'l', label: T('Left', 'Over'), value: '' },
        isLevel ? { key: 'w', label: T('Track', 'Baan'), value: '' } : { key: 'w', label: T('Wave', 'Golf'), value: 1 },
      ]);
      root.appendChild(bar);
      const { wrap, cv, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('mc-wrap');
      cv.setAttribute('role', 'img');
      const swapBtn = ctx.btn(T('Swap', 'Wissel'), () => swap(), 'ghost mc-swap');
      const newBtn = isLevel ? null : ctx.btn(T('New game', 'Nieuw spel'), () => { if (score && phase === 'play') lose(true); else ctx.restart(); }, 'ghost', 'restart');
      root.append(h('div', { class: 'g-row' }, swapBtn, newBtn),
        h('div', { class: 'mc-hint' }, T('Drag to aim, let go to shoot · tap the shooter to swap', 'Sleep om te richten, laat los om te schieten · tik op de schieter om te wisselen'),
          h('span', { class: 'mc-keys' }, T(' · ← → aim · Space shoots · X swaps', ' · ← → richten · spatie schiet · X wisselt'))));
      const dpr = Math.min(3, devicePixelRatio || 1);
      const SP = sprites(dpr);

      function updateBar() {
        bar.set('s', App.fmtNum(score));
        bar.set('l', chain.length + toSpawn);
        bar.set('w', isLevel ? TRACKS[spec.track].name : wave + 1);
        cv.setAttribute('aria-label', T(`Marble track: ${chain.length + toSpawn} marbles left, the front is ${Math.round(frontFrac() * 100)}% of the way to the hole. In the shooter: ${NAMES[cur]}. Next: ${NAMES[nxt]}.`,
          `Knikkerbaan: nog ${chain.length + toSpawn} knikkers, de voorste is op ${Math.round(frontFrac() * 100)}% van de weg naar het gat. In de schieter: ${NAMES[cur]}. Volgende: ${NAMES[nxt]}.`));
      }
      const frontFrac = () => (chain.length ? Math.max(0, chain[chain.length - 1].s) / L : 0);

      /* ---------- input ---------- */
      const angFrom = (p) => Math.atan2(p.y - SY, p.x - SX);
      const nearShooter = (p) => (p.x - SX) ** 2 + (p.y - SY) ** 2 < 34 * 34;
      let drag = null;
      ctx.on(cv, 'pointerdown', (e) => {
        e.preventDefault();
        if (phase !== 'play') return;
        const p = pt(e);
        drag = { id: e.pointerId, onShooter: nearShooter(p), moved: false };
        try { cv.setPointerCapture(e.pointerId); } catch (_) { /* not every browser captures synthetic pointers */ }
        if (!drag.onShooter) { ang = angFrom(p); drag.moved = true; }
      });
      ctx.on(cv, 'pointermove', (e) => {
        const p = pt(e);
        if (drag && e.pointerId === drag.id) {
          if (drag.onShooter && nearShooter(p)) return;
          drag.moved = true; ang = angFrom(p);
        } else if (!drag && e.pointerType === 'mouse' && !nearShooter(p)) ang = angFrom(p);
      });
      const up = (e, cancel) => {
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag;
        drag = null;
        if (cancel || phase !== 'play') return;
        if (d.onShooter && !d.moved) { swap(); return; }
        fire();
      };
      ctx.on(cv, 'pointerup', (e) => up(e, false));
      ctx.on(cv, 'pointercancel', (e) => up(e, true));
      const keys = ctx.input ? ctx.input.buttons({ left: ['ArrowLeft', 'a'], right: ['ArrowRight', 'd'], fire: [' ', 'Enter', 'ArrowUp', 'w'], swap: ['x', 'ArrowDown', 's'] }) : null;
      let turnT = 0;

      function swap() {
        if (phase !== 'play') return;
        [cur, nxt] = [nxt, cur];
        swapT = 1;
        ctx.tone(700, 0.05, 'triangle', 0.04);
        ctx.tutorialStep('swap');
        updateBar();
      }
      function fire() {
        if (phase !== 'play' || fly || cool > 0) return;
        fly = { c: cur, x: SX + Math.cos(ang) * 26, y: SY + Math.sin(ang) * 26, dx: Math.cos(ang), dy: Math.sin(ang) };
        cur = nxt; nxt = pickColour();
        shots++; combo = 0;
        cool = 0.12;
        ctx.tone(440, 0.05, 'sine', 0.05);
        ctx.tutorialStep('shot');
        updateBar();
      }

      /* ---------- the chain ---------- */
      function spawn() {
        while (toSpawn > 0 && (!chain.length || chain[0].s >= 0)) {
          const s = chain.length ? Math.min(chain[0].s - D, 0) : 0;
          chain.unshift({ c: spawnColour(), s, w: 1, touch: chain.length > 0 && s === chain[0].s - D });
          toSpawn--;
        }
      }
      /** The shot hits marble j: it joins the chain in front of or behind it, and grows into place. */
      function insert(j) {
        const m = chain[j], [px, py] = posAt(m.s), [ax, ay] = posAt(m.s + 2), [bx, by] = posAt(m.s - 2);
        const ahead = (fly.x - px) * (ax - bx) + (fly.y - py) * (ay - by) > 0;
        const nm = { c: fly.c, w: 0.12, touch: true, fx: fly.x, fy: fly.y, ft: 0, pending: true };
        if (ahead) { nm.s = m.s + R + R * nm.w; chain.splice(j + 1, 0, nm); }
        else { nm.s = j > 0 && touching(j) ? chain[j - 1].s + R + R * nm.w : m.s - R - R * nm.w; chain.splice(j, 0, nm); }
        fly = null;
        ctx.tone(360, 0.04, 'triangle', 0.04);
      }
      /** Pops the run of one colour around marble m when it is three or more. */
      function check(m) {
        const i = chain.indexOf(m);
        if (i < 0) return false;
        let a = i, b = i;
        while (a > 0 && chain[a - 1].c === m.c && touching(a) && !chain[a - 1].pending) a--;
        while (b < chain.length - 1 && chain[b + 1].c === m.c && touching(b + 1) && !chain[b + 1].pending) b++;
        const n = b - a + 1;
        if (n < 3) return false;
        combo++;
        maxCombo = Math.max(maxCombo, combo);
        maxPop = Math.max(maxPop, n);
        popped += n;
        const pts = n * 10 * combo + (combo > 1 ? 50 * (combo - 1) : 0) + (n > 3 ? (n - 3) * 20 : 0);
        score += pts;
        const [mx, my] = posAt(chain[a + (n >> 1)].s);
        for (let k = a; k <= b; k++) { const [x, y] = posAt(chain[k].s); spark(x, y, COLORS[chain[k].c], 6); }
        chain.splice(a, n);
        if (chain[a]) chain[a].touch = false;
        popup(`+${pts}`, mx, my - 14, pts >= 200);
        if (combo >= 2) popup(T(`Combo ×${combo}`, `Combo ×${combo}`), mx, my + 12, false, '#F2C641');
        for (let k = 0; k < Math.min(n, 6); k++) ctx.timeout(() => ctx.tone(NOTES[Math.min(NOTES.length - 1, k + combo - 1)], 0.07, 'triangle', 0.05), k * 40);
        ctx.vibrate(combo > 1 ? [12, 20, 12] : 10);
        updateBar();
        return true;
      }
      function spark(x, y, col, n) {
        for (let i = 0; i < (reduced ? Math.ceil(n / 3) : n); i++) {
          const a = deco() * Math.PI * 2, v = 50 + deco() * 150;
          parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.4 + deco() * 0.25, t: 0, col, r: 2 + deco() * 2 });
        }
      }
      function popup(text, x, y, big, col) { texts.push({ text, x: Math.max(50, Math.min(W - 50, x)), y, t: 0, big, col }); }

      function step(dt) {
        const speed = (rolling ? 280 : spec.speed * ctx.tune('speed'));
        // the back of the chain is pushed out of the tunnel; new marbles follow it
        if (chain.length) chain[0].s += speed * dt;
        spawn();
        if (rolling && (frontFrac() >= 0.26 || (!toSpawn && chain.length))) rolling = false;
        // inserted marbles grow into place
        for (const m of chain) {
          if (m.w < 1) m.w = Math.min(1, m.w + dt * 7);
          if (m.ft != null && m.ft < 1) m.ft = Math.min(1, m.ft + dt * 7);
        }
        // a front part whose colour matches across the gap rolls back
        const back = ctx.tune('back');
        for (let i = 1; i < chain.length; i++) {
          if (touching(i) || chain[i].c !== chain[i - 1].c || chain[i].w < 1 || chain[i - 1].w < 1) continue;
          let j = i;
          while (j + 1 < chain.length && touching(j + 1)) j++;
          const move = Math.min(back * dt, chain[i].s - chain[i - 1].s - gapNeed(i));
          for (let k = i; k <= j; k++) chain[k].s -= move;
          i = j;
        }
        // contact: what is pushed moves on
        for (let i = 1; i < chain.length; i++) {
          const need = chain[i - 1].s + gapNeed(i);
          if (chain[i].s < need) chain[i].s = need;
        }
        // newly touching marbles of one colour (a gap closed): check for a combo
        for (let i = 1; i < chain.length; i++) {
          const t = touching(i);
          if (t && !chain[i].touch && chain[i].c === chain[i - 1].c && chain[i].w >= 1) checks.push(chain[i]);
          chain[i].touch = t;
        }
        if (chain.length) chain[0].touch = true;
        // inserted marbles check once they are in place
        for (const m of chain) if (m.pending && m.w >= 1) { m.pending = false; checks.push(m); }
        while (checks.length) check(checks.shift());
        if (!rolling) closest = Math.max(closest, frontFrac());
        // the shot
        if (fly) {
          const dist = ctx.tune('shot') * dt;
          for (let d = 0; d < dist && fly; d += 4) {
            fly.x += fly.dx * 4; fly.y += fly.dy * 4;
            if (fly.x < -R || fly.x > W + R || fly.y < -R || fly.y > H + R) { fly = null; ctx.tone(220, 0.04, 'triangle', 0.03); break; }
            let hit = -1, hd = (D * 0.92) ** 2;
            for (let j = 0; j < chain.length; j++) {
              if (chain[j].s < R) continue;
              const [x, y] = posAt(chain[j].s), q = (x - fly.x) ** 2 + (y - fly.y) ** 2;
              if (q < hd) { hd = q; hit = j; }
            }
            if (hit >= 0) insert(hit);
          }
        }
        // the end
        if (chain.length && chain[chain.length - 1].s >= L) return lose(false);
        if (!toSpawn && !chain.length && !fly) return cleared();
        const f = frontFrac();
        if (f > 0.82 && !rolling) { danger += dt; if (danger > 0.7) { danger = 0; ctx.tone(150, 0.12, 'square', 0.025); } }
        // a colour that is gone from the chain is swapped for one that is there (and the label says so)
        const there = present();
        if (chain.length && (!there.includes(cur) || !there.includes(nxt))) {
          if (!there.includes(cur)) cur = pickColour();
          if (!there.includes(nxt)) nxt = pickColour();
          updateBar();
        }
      }

      /* ---------- the end ---------- */
      function data() { return { mode: isLevel ? 'level' : 'classic', maxCombo, maxPop, popped, shots, waves: wave, closest: Math.round(closest * 100) / 100 }; }
      function cleared() {
        const bonus = 300 + Math.round(1000 * Math.max(0, 1 - closest));
        score += bonus;
        ctx.sfx.good();
        if (!isLevel) {
          wave++;
          banner = { text: T(`Wave ${wave + 1}!`, `Golf ${wave + 1}!`), sub: `+${App.fmtNum(bonus)}`, t: 0 };
          phase = 'next';
          ctx.timeout(() => { if (phase === 'next') { startWave(); phase = 'play'; updateBar(); } }, 1400);
          updateBar();
          return;
        }
        phase = 'over';
        banner = { text: T('Track cleared!', 'Baan leeg!'), sub: `+${App.fmtNum(bonus)}`, t: 0 };
        updateBar();
        ctx.timeout(() => ctx.finish({
          win: true, score, data: data(),
          title: T('Track cleared!', 'Baan leeg!'),
          text: T(`Level ${lvN} cleared with ${shots} shots.`, `Level ${lvN} leeggemaakt met ${shots} schoten.`),
          stats: [['Score', App.fmtNum(score)], [T('Shots', 'Schoten'), shots], [T('Longest combo', 'Langste combo'), maxCombo], [T('Closest to the hole', 'Dichtst bij het gat'), Math.round(closest * 100) + '%']],
        }), 1300);
      }
      function lose(stopped) {
        if (phase === 'over') return;
        phase = 'over';
        overT = 0;
        fly = null;
        if (!stopped) { ctx.sfx.bad(); ctx.vibrate([20, 40, 20]); }
        const newBest = !isLevel && ctx.setBest('score', score, 'max') && best, points = App.fmtNum(score);
        ctx.timeout(() => ctx.finish({
          win: isLevel ? false : score > 0 ? true : undefined, score, data: data(),
          title: stopped ? T('Stopped', 'Gestopt') : newBest ? T('New best', 'Nieuw record') : T('The chain reached the hole', 'De ketting bereikte het gat'),
          text: isLevel ? T('Pop marbles near the front first, and look for gaps where the colours match.', 'Knal eerst knikkers vooraan, en zoek gaten waar de kleuren gelijk zijn.')
            : T(`You scored ${points} points in ${wave + 1} ${wave ? 'waves' : 'wave'}.`, `Je scoorde ${points} punten in ${wave + 1} ${wave ? 'golven' : 'golf'}.`),
          stats: [['Score', App.fmtNum(score)], [T('Shots', 'Schoten'), shots], [T('Popped', 'Geknald'), popped], [T('Longest combo', 'Langste combo'), maxCombo]],
        }), stopped ? 300 : 1700);
      }

      /* ---------- the loop ---------- */
      ctx.loop((dt) => {
        if (keys && phase === 'play') {
          const dir = (keys.held('right') ? 1 : 0) - (keys.held('left') ? 1 : 0);
          if (dir) { turnT += dt; ang += dir * dt * (turnT > 0.35 ? 3 : 1.2); } else turnT = 0;
          if (keys.pressed('fire')) fire();
          if (keys.pressed('swap')) swap();
        }
        cool = Math.max(0, cool - dt);
        swapT = Math.max(0, swapT - dt * 4);
        if (phase === 'play') step(dt);
        else if (phase === 'over' && chain.length) {
          // everything rolls into the hole
          overT += dt;
          for (const m of chain) m.s += (300 + overT * 600) * dt;
          for (let i = chain.length - 1; i >= 0; i--) if (chain[i].s >= L) chain.splice(i, 1);
        }
        for (const p of parts) { p.t += dt; p.vy += 400 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
        for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t > parts[i].life) parts.splice(i, 1);
        for (const s of texts) s.t += dt;
        for (let i = texts.length - 1; i >= 0; i--) if (texts[i].t > 1) texts.splice(i, 1);
        if (banner) { banner.t += dt; if (banner.t > 1.6 && phase === 'play') banner = null; }
        draw();
      });

      /* ---------- drawing ---------- */
      let bgCache = null, clock = 0;
      function background() {
        const c = document.createElement('canvas');
        c.width = Math.ceil(W * dpr); c.height = Math.ceil(H * dpr);
        const b = c.getContext('2d');
        b.setTransform(dpr, 0, 0, dpr, 0, 0);
        const gr = b.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, '#2F6152'); gr.addColorStop(1, '#244C40');
        b.fillStyle = gr; b.fillRect(0, 0, W, H);
        // pebbles in the grass
        let s = 7 + spec.track * 13;
        const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
        b.fillStyle = 'rgba(255,255,255,.05)';
        for (let i = 0; i < 70; i++) { b.beginPath(); b.ellipse(r() * W, r() * H, 2 + r() * 5, 1.5 + r() * 3, r() * 3, 0, 7); b.fill(); }
        // the groove
        const path = () => { b.beginPath(); b.moveTo(TR.x[0], TR.y[0]); for (let i = 4; i <= L; i += 4) b.lineTo(TR.x[i], TR.y[i]); b.lineTo(TR.x[L], TR.y[L]); };
        b.lineCap = 'round'; b.lineJoin = 'round';
        path(); b.strokeStyle = 'rgba(0,0,0,.25)'; b.lineWidth = D + 14; b.save(); b.translate(0, 3); b.stroke(); b.restore();
        path(); b.strokeStyle = K; b.lineWidth = D + 10; b.stroke();
        path(); b.strokeStyle = '#C79A62'; b.lineWidth = D + 6; b.stroke();
        path(); b.strokeStyle = '#A9784A'; b.lineWidth = D - 2; b.stroke();
        path(); b.strokeStyle = 'rgba(255,255,255,.12)'; b.lineWidth = 2; b.setLineDash([2, 10]); b.stroke(); b.setLineDash([]);
        // the tunnel at the start (when it starts on screen) and the hole at the end
        const sx = TR.x[0], sy = TR.y[0];
        if (sx > 0 && sx < W && sy > 0 && sy < H) {
          b.fillStyle = '#5A5262'; b.strokeStyle = K; b.lineWidth = 2;
          b.beginPath(); b.arc(sx, sy, R + 9, 0, 7); b.fill(); b.stroke();
          b.fillStyle = '#1A1620'; b.beginPath(); b.arc(sx, sy, R + 3, 0, 7); b.fill();
        }
        const hx = TR.x[L], hy = TR.y[L];
        b.fillStyle = '#5A5262'; b.strokeStyle = K; b.lineWidth = 2;
        b.beginPath(); b.arc(hx, hy, R + 11, 0, 7); b.fill(); b.stroke();
        const hg = b.createRadialGradient(hx, hy, 2, hx, hy, R + 6);
        hg.addColorStop(0, '#000'); hg.addColorStop(1, '#2A2431');
        b.fillStyle = hg; b.beginPath(); b.arc(hx, hy, R + 6, 0, 7); b.fill();
        // the shooter's stone pad
        b.fillStyle = 'rgba(0,0,0,.2)'; b.beginPath(); b.ellipse(SX, SY + 8, 40, 30, 0, 0, 7); b.fill();
        b.fillStyle = '#8C8296'; b.strokeStyle = K; b.lineWidth = 2; b.beginPath(); b.arc(SX, SY + 3, 37, 0, 7); b.fill(); b.stroke();
        return c;
      }
      function marble(c, x, y, rot, scale) {
        const d = SP.S * (scale || 1);
        g.save(); g.translate(x, y);
        if (rot) g.rotate(rot);
        g.drawImage(SP.bodies[c], -d / 2, -d / 2, d, d);
        g.restore();
        g.drawImage(SP.hl, x - d / 2, y - d / 2, d, d);
      }
      function draw() {
        clock += 1 / 60;
        if (!bgCache) bgCache = background();
        g.drawImage(bgCache, 0, 0, W, H);
        // the hole glows red when the chain gets close
        const f = frontFrac();
        if (f > 0.7 && phase !== 'next') {
          const a = Math.min(1, (f - 0.7) / 0.25) * (0.45 + 0.35 * Math.sin(clock * 9));
          g.fillStyle = `rgba(255,90,70,${a.toFixed(3)})`;
          g.beginPath(); g.arc(TR.x[L], TR.y[L], R + 14, 0, 7); g.fill();
        }
        if (phase === 'play' && !fly) drawAim();
        for (const m of chain) {
          if (m.s < -R) continue;
          let [x, y] = posAt(m.s);
          if (m.ft != null && m.ft < 1) { x = m.fx + (x - m.fx) * m.ft; y = m.fy + (y - m.fy) * m.ft; }
          const sink = phase === 'over' && m.s > L - D ? Math.max(0.3, (L - m.s) / D) : 1;
          marble(m.c, x, y, reduced ? 0 : m.s / R, Math.min(1, 0.55 + m.w * 0.45) * sink);
        }
        if (fly) marble(fly.c, fly.x, fly.y, 0);
        drawShooter();
        for (const p of parts) { g.globalAlpha = Math.max(0, 1 - p.t / p.life); g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }
        g.globalAlpha = 1;
        g.textAlign = 'center'; g.lineJoin = 'round';
        for (const s of texts) {
          g.globalAlpha = Math.max(0, Math.min(1, (1 - s.t) * 2.5));
          g.font = `800 ${s.big ? 22 : 16}px system-ui, sans-serif`;
          const y = s.y - s.t * 34;
          g.lineWidth = 5; g.strokeStyle = K; g.strokeText(s.text, s.x, y);
          g.fillStyle = s.col || '#FBF6EA'; g.fillText(s.text, s.x, y);
        }
        g.globalAlpha = 1;
        if (banner) {
          const a = Math.min(1, banner.t * 4), y = H * 0.18 - (reduced ? 0 : (1 - a) * 20);
          g.globalAlpha = a;
          g.font = '800 32px system-ui, sans-serif'; g.lineWidth = 7; g.strokeStyle = K; g.strokeText(banner.text, W / 2, y);
          g.fillStyle = '#FBF6EA'; g.fillText(banner.text, W / 2, y);
          g.font = '800 20px system-ui, sans-serif'; g.lineWidth = 5; g.strokeText(banner.sub, W / 2, y + 28);
          g.fillStyle = '#F2C641'; g.fillText(banner.sub, W / 2, y + 28);
          g.globalAlpha = 1;
        }
      }
      function drawAim() {
        const max = ctx.tune('aim');
        if (!max) return;
        const dx = Math.cos(ang), dy = Math.sin(ang);
        let x = SX + dx * 34, y = SY + dy * 34, len = 0;
        const vis = chain.filter((m) => m.s >= R).map((m) => posAt(m.s));
        g.fillStyle = '#FFFFFF';
        for (; len < max; len += 4) {
          x += dx * 4; y += dy * 4;
          if (x < 0 || x > W || y < 0 || y > H) break;
          if (vis.some(([mx, my]) => (mx - x) ** 2 + (my - y) ** 2 < (D * 0.92) ** 2)) {
            g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; g.setLineDash([3, 3]);
            g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke(); g.setLineDash([]);
            break;
          }
          if (len % 12 === 0) { g.globalAlpha = 0.8 * (1 - len / (max + 40)); g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); }
        }
        g.globalAlpha = 1;
      }
      function drawShooter() {
        g.save(); g.translate(SX, SY);
        // barrel
        g.save(); g.rotate(ang);
        g.fillStyle = '#E9D6AE'; g.strokeStyle = K; g.lineWidth = 2;
        g.beginPath(); if (g.roundRect) g.roundRect(4, -11, 34, 22, 7); else g.rect(4, -11, 34, 22); g.fill(); g.stroke();
        g.fillStyle = '#C9A877'; g.fillRect(28, -9, 4, 18);
        g.restore();
        // body
        g.fillStyle = '#F6EBD3'; g.strokeStyle = K; g.lineWidth = 2;
        g.beginPath(); g.arc(0, 0, 24, 0, 7); g.fill(); g.stroke();
        g.fillStyle = 'rgba(35,31,42,.1)'; g.beginPath(); g.arc(0, 0, 18, 0, 7); g.fill();
        g.restore();
        if (phase === 'play' || phase === 'next') {
          // the marble in the barrel, and the next one in the middle
          marble(cur, SX + Math.cos(ang) * 30, SY + Math.sin(ang) * 30, 0, 1 - swapT * 0.2);
          marble(nxt, SX, SY, 0, 0.62 + swapT * 0.2);
        }
      }

      startWave();
      updateBar();
      draw();
    },
  });
})(window.App);
