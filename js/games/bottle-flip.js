/* Bottle Flip: a water bottle hops from one piece of furniture to the next, seen from the side. Hold to charge, let go
   to throw: the bottle flies in an arc and spins, and the water inside slows the spin down. It has to land upright on
   the next table, chair, stool or shelf. A dead-straight landing is a perfect, and perfects in a row build a combo.
   The furniture comes from ctx.rng, and every next surface is checked to be reachable with the bottle's strength, so
   daily challenges, duels and levels get the same room for everyone. */
(function (App) {
  'use strict';
  const T = App.T;
  const css = `
  .bf-wrap { max-width: min(420px, calc((100vh - 240px) * 360 / 520 + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px; background: var(--p-wood); box-shadow: 0 4px 0 var(--bf-sh); --bf-sh: var(--ill-shadow); cursor: pointer; user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .bf-wrap { --bf-sh: rgba(0, 0, 0, .6); }
  .bf-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .bf-wrap .overlay { inset: 8px; border-radius: 10px; background: rgba(35, 31, 42, .25); backdrop-filter: none; }
  .bf-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; max-width: 260px; }
  .bf-wrap .overlay p { color: #5b5560; }
  .bf-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;
  const W = 360, H = 520, FLOOR = 466, BH = 50, BW = 20, INK = '#231F2A';
  const ANG = (62 * Math.PI) / 180, COS = Math.cos(ANG), SIN = Math.sin(ANG), TAN = Math.tan(ANG);
  const G0 = 1500, VMIN0 = 320, VMAX0 = 900; // gravity and throw speeds; with another gravity the speeds scale along
  const VIEW = 330; // the current surface, the gap and the next surface always fit on screen
  const DIFF = {
    easy: { wmin: 80, wmax: 120, gmin: 50, gmax: 130, dh: 50, guide: 1 },
    normal: { wmin: 60, wmax: 100, gmin: 60, gmax: 170, dh: 90, guide: 0.35 },
    hard: { wmin: 44, wmax: 72, gmin: 70, gmax: 210, dh: 140, guide: 0 },
  };
  const ROOMS = [
    { wall: '#F3E3C3', stripe: 'rgba(214, 69, 61, .08)', floor: '#C99A5E', plank: '#B4864D' }, // kitchen
    { wall: '#CFE3EE', stripe: 'rgba(58, 120, 201, .1)', floor: '#A8743F', plank: '#946433' }, // living room
    { wall: '#E1D6EF', stripe: 'rgba(123, 92, 200, .1)', floor: '#8A5D36', plank: '#774F2D' }, // study
  ];

  const pct = (v) => `${Math.round(v * 100)}%`;
  const TUNE = [
    { key: 'tol', name: T('Upright margin', 'Marge rechtop'), desc: T('How far the bottle may lean when it lands and still stand.', 'Hoe scheef de fles mag landen en toch blijven staan.'), min: 0.25, max: 0.8, step: 0.05, def: 0.45, fmt: (v) => `${Math.round((v * 180) / Math.PI)}°` },
    { key: 'charge', name: T('Charge speed', 'Oplaadsnelheid'), min: 0.5, max: 2, step: 0.05, def: 1, fmt: pct },
    { key: 'grav', name: T('Gravity', 'Zwaartekracht'), min: 1000, max: 2200, step: 50, def: G0, restart: true, fmt: (v) => pct(v / G0) },
    { key: 'width', name: T('Surface width', 'Breedte van de plekken'), min: 0.7, max: 1.6, step: 0.05, def: 1, restart: true, fmt: pct },
    { key: 'lives', name: T('Bottles', 'Flessen'), min: 1, max: 9, step: 1, def: 1, restart: true },
  ];

  /* ---------- levels: three rooms of ten, then endless ---------- */
  function bfLevel(n, k) {
    let o;
    if (k) {
      const G = App.levels, up = (a, b) => Math.round(G.grow(k, a, b, 30));
      o = { room: G.cycle(k, [0, 1, 2]), goal: up(14, 30), wmin: up(44, 34), wmax: up(70, 54), gmin: 70, gmax: up(200, 240), dh: up(130, 170), guide: 0 };
    } else {
      const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
      if (w === 0) o = { room: 0, goal: 5 + Math.floor(i * 0.8), wmin: 82 - i * 2, wmax: 122 - i * 2, gmin: 50, gmax: 110 + i * 6, dh: 30 + i * 4, guide: i < 5 ? 1 : 0.4 };
      else if (w === 1) o = { room: 1, goal: 8 + Math.floor(i * 0.8), wmin: 62 - i, wmax: 96 - i * 2, gmin: 60, gmax: 150 + i * 4, dh: 70 + i * 4, guide: 0.3 };
      else o = { room: 2, goal: 10 + i, wmin: 48 - Math.floor(i * 0.5), wmax: 76 - i, gmin: 70, gmax: 180 + i * 3, dh: 110 + i * 5, guide: 0 };
    }
    return {
      options: o,
      goal: T(`Land ${o.goal} flips`, `Land ${o.goal} flips`),
      stars: [o.goal, o.goal + Math.ceil(o.goal / 2), o.goal * 2],
      starsText: T('Perfect landings and combos give extra points for more stars.', 'Perfecte landingen en combo’s geven extra punten voor meer sterren.'),
    };
  }

  /* ---------- the throw ----------
     The bottle leaves at a fixed angle; the charge sets the speed. The speed that lands it on the middle of the next
     surface follows from the flight curve; the spin is set so that throw makes exactly one turn. The water damps the
     spin (k), so most of the turn happens early and the bottle comes down slowly turning. */
  function speedFor(dx, dy, g) {
    const d = dx * TAN - dy;
    if (dx <= 0 || d <= 4) return Infinity;
    return Math.sqrt((g * dx * dx) / (2 * COS * COS * d));
  }
  /** Can the bottle get from (sx, sy) onto surface s, coming down onto it, with a speed in range? */
  function reachable(sx, sy, s, g, vmin, vmax) {
    const tx = (s.x0 + s.x1) / 2, dx = tx - sx, dy = sy - s.top;
    const v = speedFor(dx, dy, g);
    if (!(v > vmin * 1.08 && v < vmax * 0.93)) return false;
    const t = dx / (v * COS);
    if (t < (v * SIN) / g + 0.06) return false; // must be on the way down when it gets there
    // clears the near edge: at the left edge of the surface the bottom of the bottle is above it
    const te = (s.x0 - BW / 2 - sx) / (v * COS);
    if (te > 0) { const ye = sy - v * SIN * te + (g * te * te) / 2; if (ye + BH / 2 > s.top - 2) return false; }
    return true;
  }
  function wrapAng(a) { a %= Math.PI * 2; if (a > Math.PI) a -= Math.PI * 2; if (a <= -Math.PI) a += Math.PI * 2; return a; }

  /* ---------- drawing ---------- */
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  function drawFurniture(g, s, cx) {
    const x0 = s.x0 - cx, x1 = s.x1 - cx, w = x1 - x0, top = s.top;
    g.lineWidth = 2; g.strokeStyle = INK;
    const shadow = () => { g.fillStyle = 'rgba(35, 31, 42, .18)'; g.beginPath(); g.ellipse((x0 + x1) / 2, FLOOR + 3, w / 2 + 6, 4, 0, 0, 7); g.fill(); };
    if (s.kind === 'shelf') {
      g.fillStyle = 'rgba(35, 31, 42, .15)'; g.fillRect(x0 + 4, top + 4, w, 10);
      g.fillStyle = '#8A5D36';
      for (const bx of [x0 + 10, x1 - 18]) { g.beginPath(); g.moveTo(bx, top + 10); g.lineTo(bx + 8, top + 10); g.lineTo(bx + 8, top + 32); g.closePath(); g.fill(); g.stroke(); }
      g.fillStyle = '#C98B4F'; rr(g, x0, top, w, 10, 2); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255, 255, 255, .25)'; g.fillRect(x0 + 3, top + 2, w - 6, 2);
      return;
    }
    shadow();
    if (s.kind === 'box') {
      g.fillStyle = '#D9A86C'; rr(g, x0, top, w, FLOOR - top, 2); g.fill(); g.stroke();
      g.fillStyle = 'rgba(0, 0, 0, .1)'; g.fillRect(x0 + w * 0.55, top + 1, w * 0.45 - 1, FLOOR - top - 2);
      g.strokeStyle = 'rgba(35, 31, 42, .45)'; g.beginPath(); g.moveTo(x0 + w / 2, top); g.lineTo(x0 + w / 2, top + 14); g.stroke();
      g.fillStyle = '#FBF6EA'; g.fillRect(x0 + 8, top + (FLOOR - top) * 0.45, Math.min(22, w - 16), 10);
      return;
    }
    if (s.kind === 'stool') {
      const mx = (x0 + x1) / 2;
      g.fillStyle = '#6B4A2B';
      rr(g, mx - 4, top + 8, 8, FLOOR - top - 12, 2); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(mx, FLOOR - 4, Math.min(w / 2, 26), 5, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = s.col; rr(g, x0, top, w, 10, 5); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255, 255, 255, .3)'; g.fillRect(x0 + 5, top + 2, w - 10, 2);
      return;
    }
    if (s.kind === 'cabinet') {
      g.fillStyle = '#B98A55'; rr(g, x0 + 3, top + 8, w - 6, FLOOR - top - 8, 2); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(35, 31, 42, .5)';
      for (let y = top + 8 + (FLOOR - top - 8) / 3; y < FLOOR - 6; y += (FLOOR - top - 8) / 3) { g.beginPath(); g.moveTo(x0 + 3, y); g.lineTo(x1 - 3, y); g.stroke(); }
      g.strokeStyle = INK; g.fillStyle = '#C98B4F'; rr(g, x0, top, w, 10, 2); g.fill(); g.stroke();
      return;
    }
    // table or chair: a top on legs (a chair has a back on the far side)
    const legC = s.kind === 'chair' ? '#6B4A2B' : '#8A5D36';
    g.fillStyle = legC;
    g.fillRect(x0 + 5, top + 8, 7, FLOOR - top - 8); g.strokeRect(x0 + 5, top + 8, 7, FLOOR - top - 8);
    g.fillRect(x1 - 12, top + 8, 7, FLOOR - top - 8); g.strokeRect(x1 - 12, top + 8, 7, FLOOR - top - 8);
    if (s.kind === 'chair') {
      g.fillRect(x1 - 12, top - 46, 7, 50); g.strokeRect(x1 - 12, top - 46, 7, 50);
      g.fillStyle = s.col; rr(g, x1 - 16, top - 50, 15, 26, 4); g.fill(); g.stroke();
    }
    g.fillStyle = s.kind === 'chair' ? s.col : '#C98B4F'; rr(g, x0, top, w, 10, 3); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, .25)'; g.fillRect(x0 + 4, top + 2, w - 8, 2);
  }
  /** The bottle around its middle; the water stays level whichever way the bottle turns. */
  function drawBottle(g, x, y, th, fill) {
    g.save();
    g.translate(x, y); g.rotate(th);
    const body = () => {
      g.beginPath();
      g.moveTo(-BW / 2, BH / 2 - 4);
      g.lineTo(-BW / 2, -BH / 2 + 18);
      g.quadraticCurveTo(-BW / 2, -BH / 2 + 10, -4.5, -BH / 2 + 6);
      g.lineTo(-4.5, -BH / 2 + 3); g.lineTo(4.5, -BH / 2 + 3); g.lineTo(4.5, -BH / 2 + 6);
      g.quadraticCurveTo(BW / 2, -BH / 2 + 10, BW / 2, -BH / 2 + 18);
      g.lineTo(BW / 2, BH / 2 - 4);
      g.quadraticCurveTo(BW / 2, BH / 2, BW / 2 - 4, BH / 2);
      g.lineTo(-BW / 2 + 4, BH / 2);
      g.quadraticCurveTo(-BW / 2, BH / 2, -BW / 2, BH / 2 - 4);
      g.closePath();
    };
    body();
    g.fillStyle = 'rgba(214, 238, 248, .92)'; g.fill();
    // the water: a level surface in the world, so undo the turn inside the clip
    g.save(); body(); g.clip();
    g.rotate(-th);
    g.fillStyle = '#5FA8D9';
    g.fillRect(-40, BH / 2 - BH * fill - 2 + Math.max(0, Math.abs(Math.sin(th)) * 6), 80, 80);
    g.restore();
    g.fillStyle = '#F6EBD3'; g.fillRect(-BW / 2 + 1, -2, BW - 2, 12);
    g.fillStyle = '#3A78C9'; g.fillRect(-BW / 2 + 1, 2, BW - 2, 4);
    body(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#D6453D'; rr(g, -5.5, -BH / 2 - 3, 11, 7, 2); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, .7)'; g.fillRect(-BW / 2 + 3, -BH / 2 + 16, 3, 12);
    g.restore();
  }

  App.register({
    id: 'bottle-flip',
    name: T('Bottle Flip', 'Flessenflip'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Hold, let go and flip a water bottle from table to chair to shelf: it has to land upright.', 'Houd vast, laat los en flip een waterfles van tafel naar stoel naar plank: hij moet rechtop landen.'),
    tags: 'bottle flip water hold release spin land upright furniture fles flippen water rechtop landen meubels',
    icon: '<path d="M10 3h4M10.5 3v3.5c-2 1-3 2.4-3 4.5v8a2 2 0 0 0 2 2h5a2 2 0 0 0 2-2v-8c0-2.1-1-3.5-3-4.5V3"/><path d="M7.5 14h9"/><path d="M3 9a9 9 0 0 1 3-5"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="25" cy="41.5" rx="13" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<path d="M8 20a14 14 0 0 1 7-11" fill="none" stroke="#F6EBD3" stroke-width="2" stroke-linecap="round" stroke-dasharray="2.5 3.5"/>' +
      '<path d="M21 12.5v2.5c-3.6 1.8-5 4-5 7.2V37a3.5 3.5 0 0 0 3.5 3.5h11A3.5 3.5 0 0 0 34 37V22.2c0-3.2-1.4-5.4-5-7.2v-2.5z" fill="#D6EEF8" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M17 27h16v10a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 17 37z" fill="#5FA8D9"/>' +
      '<rect x="16.6" y="22.5" width="16.8" height="5" fill="#3A78C9"/>' +
      '<path d="M21 12.5v2.5c-3.6 1.8-5 4-5 7.2V37a3.5 3.5 0 0 0 3.5 3.5h11A3.5 3.5 0 0 0 34 37V22.2c0-3.2-1.4-5.4-5-7.2v-2.5z" fill="none" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
      '<rect x="20" y="7.5" width="10" height="6" rx="1.6" fill="#F2C641" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M19.5 20.5v13" stroke="rgba(255,255,255,.8)" stroke-width="2" stroke-linecap="round"/>',
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (s) => { const v = s.get('best:score', null); return v ? T(`Best ${v}`, `Record ${v}`) : null; },
    controls: [
      { keys: ['Space', 'Up', 'W'], pad: 'A', touch: T('Hold, then let go', 'Vasthouden, dan loslaten'), do: T('Charge and throw', 'Opladen en gooien') },
      { keys: 'P', touch: T('Tap to continue', 'Tik om verder te gaan'), do: T('Pause', 'Pauze') },
    ],
    help: T(`<p>Flip the water bottle from one piece of furniture to the next. It has to land <b>upright</b>.</p>
      <ul><li>Hold your finger down (or hold space): the meter fills up and then drops again. Let go to throw. The longer the charge, the further and faster the throw.</li>
      <li>The bottle spins once on the way. A throw that lands on the middle of the next surface comes down straight; too short or too far and it lands at a slant and topples over.</li>
      <li>A dead-straight landing is a <b>perfect</b>: an extra point, and perfects in a row build a combo. Landing on the cap is worth 5 points.</li>
      <li>On easier settings a dotted line shows where the throw goes.</li></ul>
      <p>In the <b>levels</b> you land a set number of flips with three bottles. Extra points mean more stars.</p>`,
    `<p>Flip de waterfles van het ene meubel naar het volgende. Hij moet <b>rechtop</b> landen.</p>
      <ul><li>Houd je vinger op het scherm (of houd spatie vast): de meter loopt vol en zakt daarna weer. Laat los om te gooien. Hoe voller de meter, hoe verder en harder de worp.</li>
      <li>De fles draait onderweg één keer rond. Een worp die op het midden van de volgende plek landt, komt recht neer; te kort of te ver en hij landt scheef en valt om.</li>
      <li>Een kaarsrechte landing is <b>perfect</b>: een punt extra, en perfecte landingen op rij bouwen een combo op. Op de dop landen is 5 punten waard.</li>
      <li>Op makkelijkere standen laat een stippellijn zien waar de worp heen gaat.</li></ul>
      <p>In de <b>levels</b> land je een vast aantal flips met drie flessen. Extra punten geven meer sterren.</p>`),
    css,
    tune: TUNE,
    levels: {
      count: 30,
      get: (n) => bfLevel(n),
      endless: (k, n) => bfLevel(n, k),
      worlds: [[T('Kitchen', 'Keuken'), 1], [T('Living Room', 'Woonkamer'), 11], [T('Study', 'Studeerkamer'), 21]],
    },
    achievements: [
      { id: 's20', name: T('Bottle Hopper', 'Flessenhopper'), desc: T('Score 20 points in one game.', 'Haal 20 punten in één potje.'), icon: 'flag', test: (e) => e.mode !== 'level' && e.score >= 20 },
      { id: 's60', name: T('Flip Master', 'Flipmeester'), desc: T('Score 60 points in one game.', 'Haal 60 punten in één potje.'), icon: 'trophy', test: (e) => e.mode !== 'level' && e.score >= 60 },
      { id: 'combo5', name: T('In the Zone', 'In de flow'), desc: T('Land five perfects in a row.', 'Land vijf keer op rij perfect.'), icon: 'bolt', test: (e) => e.data && e.data.bestCombo >= 5 },
      { id: 'cap', name: T('Cap Trick', 'Doptruc'), desc: T('Land the bottle on its cap.', 'Laat de fles op zijn dop landen.'), icon: 'starFill', test: (e) => e.data && e.data.caps >= 1 },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const diff = lvl ? 'normal' : ctx.option('diff', 'normal');
      const O = lvl ? Object.assign({ room: 0 }, DIFF.normal, { goal: 10 }, ctx.session.options || {}) : Object.assign({ room: 0 }, DIFF[diff] || DIFF.normal);
      const goal = lvl ? O.goal : 0;
      const room = ROOMS[O.room] || ROOMS[0];
      const GR = ctx.tune('grav'), vs = Math.sqrt(GR / G0), VMIN = VMIN0 * vs, VMAX = VMAX0 * vs;
      const wScale = ctx.tune('width');
      const lives0 = lvl ? 3 : ctx.tune('lives');
      const best = lvl ? 0 : ctx.best('score') || 0;
      const calm = App.reducedMotion();
      const rnd = () => ctx.rng.next();

      const bar = ctx.bar([
        { key: 's', label: 'Score', value: 0, hl: true },
        lives0 > 1 ? { key: 'l', label: T('Bottles', 'Flessen'), value: lives0 } : { key: 'c', label: 'Combo', value: 0 },
        lvl ? { key: 'g', label: T('To go', 'Te gaan'), value: goal } : { key: 'b', label: T('Best', 'Record'), value: best || '–' },
      ]);
      root.appendChild(bar);
      if (!lvl && (!ctx.locked || 'diff' in ctx.session.options)) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('diff', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const { wrap, g } = ctx.canvas(W, H);
      wrap.classList.add('bf-wrap');
      root.appendChild(h('div', { class: 'bf-hint' }, T('Hold to charge, let go to flip', 'Houd vast om op te laden, laat los om te flippen')));

      /* ---------- the room ---------- */
      const COLS = ['#D6453D', '#3A78C9', '#4E9F5E', '#EE8E33', '#7B5CC8', '#2E9C9A'];
      const surfs = [];
      function kindFor(hgt) {
        if (hgt > 185) return rnd() < 0.6 ? 'shelf' : 'cabinet';
        if (hgt > 120) return rnd() < 0.75 ? 'table' : 'cabinet';
        if (hgt > 80) return rnd() < 0.55 ? 'chair' : 'stool';
        return rnd() < 0.5 ? 'box' : 'stool';
      }
      function addSurface() {
        const prev = surfs[surfs.length - 1];
        const shrink = lvl ? 1 : Math.max(0.72, 1 - (surfs.length - 1) * 0.008);
        const ph = FLOOR - prev.top;
        for (let tries = 0; tries < 40; tries++) {
          const w = Math.round((O.wmin + rnd() * (O.wmax - O.wmin)) * wScale * shrink);
          const room2 = Math.max(O.gmin, Math.min(O.gmax, VIEW - (prev.x1 - prev.x0) - w));
          const gap = Math.round(O.gmin + rnd() * (room2 - O.gmin));
          const hgt = Math.round(Math.max(50, Math.min(270, ph + (rnd() * 2 - 1) * O.dh + (125 - ph) * 0.35)));
          const s = { x0: prev.x1 + gap, x1: prev.x1 + gap + w, top: FLOOR - hgt, kind: kindFor(hgt), col: COLS[Math.floor(rnd() * COLS.length)] };
          if (s.x1 - prev.x0 > VIEW) continue;
          // reachable from anywhere the bottle can stand on the surface before
          const sy = prev.top - BH / 2;
          if ([prev.x0 + 10, (prev.x0 + prev.x1) / 2, prev.x1 - 10].every((sx) => reachable(sx, sy, s, GR, VMIN, VMAX))) { surfs.push(s); return; }
        }
        // the safe fallback: as high as the last one, a short hop away
        const w = Math.max(40, Math.round(O.wmin * wScale)), gap = 60;
        surfs.push({ x0: prev.x1 + gap, x1: prev.x1 + gap + w, top: prev.top, kind: kindFor(FLOOR - prev.top), col: COLS[Math.floor(rnd() * COLS.length)] });
      }
      surfs.push({ x0: 24, x1: 24 + Math.round(120 * Math.min(1.2, wScale)), top: FLOOR - 120, kind: 'table', col: '#C98B4F' });
      const ensure = () => { while (surfs.length < cur + 4) addSurface(); };

      /* ---------- state ---------- */
      let cur = 0; // the surface the bottle stands on
      ensure();
      const startX = (surfs[0].x0 + surfs[0].x1) / 2;
      const B = { x: startX, y: surfs[0].top - BH / 2, vx: 0, vy: 0, th: 0, w0: 0, k: 0, tau: 0, th0: 0 };
      let state = 'ready', t = 0, score = 0, lives = lives0, landed = 0, combo = 0, bestCombo = 0, perfects = 0, caps = 0;
      let charge = 0, cdir = 1, charging = false, camX = surfs[0].x0 - 20, camTo = camX, anim = null, endT = 0;
      const pops = [];
      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(T('Hold to charge', 'Houd vast om op te laden'), lvl ? ctx.session.goal || T('Land the flips', 'Land de flips') : T('Let go to flip the bottle onto the next surface. Land it upright!', 'Laat los om de fles op de volgende plek te flippen. Land hem rechtop!'));

      const power = () => VMIN + charge * (VMAX - VMIN);
      function beginCharge() {
        if (state === 'over' || state === 'won') return;
        if (state === 'paused') { state = 'rest'; ov.remove(); return; }
        if (state === 'ready') { state = 'rest'; ov.remove(); }
        if (state !== 'rest') return;
        charging = true; charge = 0; cdir = 1;
      }
      function release() {
        if (!charging) return;
        charging = false;
        if (state !== 'rest') return;
        throwBottle(power());
      }
      function throwBottle(v) {
        const target = surfs[cur + 1];
        const vc = speedFor((target.x0 + target.x1) / 2 - B.x, B.y - (target.top - BH / 2), GR);
        const tc = ((target.x0 + target.x1) / 2 - B.x) / (vc * COS);
        const k = 3.2 / tc;
        const w0c = (Math.PI * 2 * k) / (1 - Math.exp(-k * tc));
        B.vx = v * COS; B.vy = -v * SIN;
        B.k = k; B.w0 = w0c * (0.5 + (0.5 * v) / vc); B.tau = 0; B.th0 = 0;
        state = 'fly';
        ctx.tone(500 + charge * 300, 0.06, 'triangle', 0.04);
        ctx.tutorialStep('flip');
      }
      function pop(text, col, big) { pops.push({ x: B.x, y: B.y - 40, text, col, big, life: 1 }); }
      function land(s, idx, a) {
        const tol = ctx.tune('tol');
        B.vx = B.vy = 0;
        B.y = s.top - BH / 2;
        const cap = Math.abs(a) > Math.PI - Math.min(0.22, tol * 0.5);
        if (Math.abs(a) < tol || cap) {
          const fwd = idx - cur;
          cur = idx;
          anim = { kind: cap ? 'cap' : 'wobble', a: cap ? wrapAng(a - Math.PI) : a, t: 0 };
          state = 'settle';
          if (fwd <= 0) { pop(T('Again', 'Nog eens'), '#FBF6EA'); ctx.tone(600, 0.05, 'sine', 0.03); return; }
          const perfect = !cap && Math.abs(a) < tol * 0.28;
          let pts = fwd;
          if (cap) { pts += 4; caps++; combo = 0; pop(T('Cap landing! +5', 'Op de dop! +5'), '#F2C641', true); ctx.sfx.good(); }
          else if (perfect) { combo++; perfects++; bestCombo = Math.max(bestCombo, combo); pts += combo; pop(combo > 1 ? T(`Perfect ×${combo}`, `Perfect ×${combo}`) : T('Perfect!', 'Perfect!'), '#F2C641', true); ctx.tone(880, 0.08, 'sine', 0.05); ctx.timeout(() => ctx.tone(1320, 0.1, 'sine', 0.05), 70); }
          else { combo = 0; pop(`+${pts}`, '#FBF6EA'); ctx.tone(700, 0.06, 'sine', 0.04); }
          if (fwd > 1) pop(T('Skipped one!', 'Eentje overgeslagen!'), '#F2C641', true);
          score += pts; landed += fwd;
          ctx.vibrate(perfect || cap ? [15, 30, 15] : 12);
          bar.set('s', score);
          if (lives0 <= 1) bar.set('c', combo);
          if (lvl) bar.set('g', Math.max(0, goal - landed)); else if (score > best && best) bar.set('b', score);
          ensure();
          camTo = surfs[cur].x0 - 20;
        } else fail(Math.sign(a) || 1, s);
      }
      function fail(dir, s) {
        state = 'fall'; combo = 0;
        if (lives0 <= 1) bar.set('c', 0);
        anim = { kind: 'tip', dir, t: 0, s };
        ctx.sfx.bad(); ctx.vibrate([30, 40, 30]);
        ctx.tone(180, 0.2, 'sine', 0.05);
      }
      function lifeLost() {
        lives--;
        if (lives0 > 1) bar.set('l', lives);
        if (lives <= 0) return end();
        // back on the surface it stood on
        const s = surfs[cur];
        Object.assign(B, { x: Math.min(s.x1 - 12, Math.max(s.x0 + 12, (s.x0 + s.x1) / 2)), y: s.top - BH / 2, vx: 0, vy: 0, th: 0 });
        anim = null; state = 'rest';
        camTo = s.x0 - 20;
      }
      function end() {
        state = 'over';
        const data = { landed, perfects, bestCombo, caps };
        const stats = [['Score', score], [T('Flips', 'Flips'), landed], [T('Perfect', 'Perfect'), perfects], [T('Best combo', 'Beste combo'), bestCombo]];
        if (lvl) {
          const won = landed >= goal;
          return ctx.timeout(() => ctx.finish({
            win: won, score, data, stats,
            title: won ? T('All flips landed', 'Alle flips geland') : T('Out of bottles', 'Geen flessen meer'),
            text: won ? T(`${perfects} perfect ${perfects === 1 ? 'landing' : 'landings'}.`, `${perfects} perfecte ${perfects === 1 ? 'landing' : 'landingen'}.`) : T(`${goal - landed} more to go.`, `Nog ${goal - landed} te gaan.`),
          }), 500);
        }
        ctx.setBest('score', score, 'max');
        ctx.timeout(() => ctx.finish({
          win: landed > 0, score, data, stats,
          title: score > best && best ? T('New best', 'Nieuw record') : T('Splash!', 'Plons!'),
          text: T(`You landed ${landed} ${landed === 1 ? 'flip' : 'flips'}.`, `Je landde ${landed} ${landed === 1 ? 'flip' : 'flips'}.`),
        }), 500);
      }

      /* ---------- input ---------- */
      ctx.on(wrap, 'pointerdown', (e) => { e.preventDefault(); beginCharge(); });
      ctx.on(window, 'pointerup', () => release());
      ctx.on(window, 'pointercancel', () => { charging = false; });
      const b = ctx.input.buttons({ flip: [' ', 'ArrowUp', 'w', 'Enter'], pause: ['p'] });
      let keyWas = false, wantPause = false;
      function pause() { if (state === 'ready' || state === 'over' || state === 'won' || state === 'paused') return; charging = false; if (state === 'rest') { state = 'paused'; showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); } else wantPause = true; }
      ctx.on(document, 'visibilitychange', () => { if (document.hidden) pause(); });

      /* for tests: the room and a throw at a given speed */
      wrap.bf = { surfs, B, get state() { return state; }, get cur() { return cur; }, get score() { return score; }, get landed() { return landed; }, throwAt: (v) => { if (state === 'ready') { state = 'rest'; ov.remove(); } if (state === 'rest') throwBottle(v); }, speedFor, reachable, G: GR, VMIN, VMAX, BH, COS, SIN };

      /** One small step of the flight. The loop splits a frame into steps of at most 1/240 s, so where and how
          straight the bottle lands is the same at 30 or 120 frames a second (a slow phone lands perfects too). */
      function flyStep(h) {
        const py = B.y;
        B.tau += h;
        B.x += B.vx * h; B.y += B.vy * h + (GR * h * h) / 2; B.vy += GR * h;
        B.th = B.th0 + (B.w0 / B.k) * (1 - Math.exp(-B.k * B.tau));
        // landing on a surface (coming down), bumping into one, or the floor
        for (let i = Math.max(0, cur); i < surfs.length; i++) {
          const s = surfs[i];
          if (B.x < s.x0 - 4 || B.x > s.x1 + 4) continue;
          if (B.vy > 0 && py + BH / 2 <= s.top + 1 && B.y + BH / 2 >= s.top) {
            if (B.x < s.x0 + 3 || B.x > s.x1 - 3) { fail(B.x < s.x0 + 3 ? -1 : 1, s); B.y = s.top - BH / 2; break; }
            land(s, i, wrapAng(B.th)); break;
          }
          const solidTop = s.top, solidBot = s.kind === 'shelf' ? s.top + 12 : FLOOR;
          if (B.y + BH / 2 > solidTop + 6 && B.y - BH / 2 < solidBot) { B.vx = -Math.abs(B.vx) * 0.3; B.x = s.x0 - 6; fail(-1, null); break; }
        }
        if (state === 'fly' && B.y + BH / 2 >= FLOOR) { B.y = FLOOR - BH / 2; fail(Math.sign(wrapAng(B.th)) || 1, null); }
      }

      /* ---------- the loop ---------- */
      ctx.loop((dt) => {
        t += dt;
        const k = b.held('flip');
        if (k && !keyWas) beginCharge();
        if (!k && keyWas) release();
        keyWas = k;
        if (b.pressed('pause')) pause();
        if (document.querySelector('.modal-bg')) pause();
        if (wantPause && state === 'rest') { wantPause = false; pause(); }
        if (charging && state === 'rest') {
          charge += cdir * dt * 1.05 * ctx.tune('charge');
          if (charge >= 1) { charge = 1; cdir = -1; } else if (charge <= 0) { charge = 0; cdir = 1; }
        }
        if (state === 'fly') {
          for (let n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; n > 0 && state === 'fly'; n--) flyStep(h);
        } else if (state === 'settle') {
          anim.t += dt;
          const d = Math.exp(-anim.t * 6) * Math.cos(anim.t * 22);
          B.th = (anim.kind === 'cap' ? Math.PI : 0) + anim.a * d;
          if (anim.kind === 'cap' && anim.t > 0.6) B.th = Math.PI * (1 - Math.min(1, (anim.t - 0.6) / 0.35)) * (calm ? 0 : 1);
          if (anim.t > (anim.kind === 'cap' ? 1 : 0.45)) {
            B.th = 0; anim = null;
            if (lvl && landed >= goal) { state = 'won'; ctx.sfx.win(); endT = 0; } else state = 'rest';
          }
        } else if (state === 'fall') {
          anim.t += dt;
          // tip over, then tumble down to the floor
          B.th += anim.dir * dt * 7 * Math.max(0.2, 1 - anim.t);
          if (anim.t > 0.15) { B.vy += GR * dt; B.y += B.vy * dt; B.x += anim.dir * 70 * dt + B.vx * dt; }
          if (B.y + BW / 2 > FLOOR) { B.y = FLOOR - BW / 2; B.vy = 0; B.vx = 0; B.th = anim.dir * Math.PI / 2; }
          if (anim.t > 1.1) lifeLost();
        } else if (state === 'won') {
          endT += dt;
          if (endT > 0.6) { state = 'over'; end(); }
        }
        camX += (camTo - camX) * Math.min(1, dt * 4);
        for (const p of pops) { p.life -= dt * 0.9; p.y -= dt * 30; }
        while (pops.length && pops[0].life <= 0) pops.shift();
        draw();
      });

      /* ---------- drawing ---------- */
      function drawRoom() {
        g.fillStyle = room.wall; g.fillRect(0, 0, W, H);
        const off = -((camX * 0.5) % 36);
        g.fillStyle = room.stripe;
        for (let x = off - 36; x < W + 36; x += 36) g.fillRect(x, 0, 16, FLOOR);
        // a window and frames on the wall, further back
        for (let i = Math.floor((camX * 0.5) / 260) - 1; i < Math.floor((camX * 0.5 + W) / 260) + 2; i++) {
          const x = i * 260 - camX * 0.5 + 40;
          if (((i % 3) + 3) % 3 === 0) {
            g.fillStyle = '#BFE3F2'; g.strokeStyle = INK; g.lineWidth = 2;
            rr(g, x, 70, 110, 120, 6); g.fill(); g.stroke();
            g.fillStyle = 'rgba(255, 255, 255, .6)'; g.beginPath(); g.moveTo(x + 14, 180); g.lineTo(x + 60, 80); g.lineTo(x + 76, 80); g.lineTo(x + 30, 180); g.fill();
            g.beginPath(); g.moveTo(x + 55, 70); g.lineTo(x + 55, 190); g.moveTo(x, 130); g.lineTo(x + 110, 130); g.stroke();
          } else {
            g.fillStyle = '#FBF6EA'; g.strokeStyle = INK; g.lineWidth = 2;
            rr(g, x + 20, 90, 64, 50, 3); g.fill(); g.stroke();
            g.fillStyle = ((i % 2) + 2) % 2 ? '#8CC56B' : '#F2C641';
            g.beginPath(); g.moveTo(x + 26, 134); g.lineTo(x + 46, 108); g.lineTo(x + 60, 124); g.lineTo(x + 68, 116); g.lineTo(x + 78, 134); g.closePath(); g.fill();
          }
        }
        // the skirting board and the floor
        g.fillStyle = '#FBF6EA'; g.fillRect(0, FLOOR - 12, W, 12);
        g.fillStyle = room.floor; g.fillRect(0, FLOOR, W, H - FLOOR);
        g.fillStyle = room.plank;
        const po = -(camX % 70);
        for (let x = po - 70; x < W + 70; x += 70) g.fillRect(x, FLOOR + 6, 3, H - FLOOR);
        g.fillRect(0, FLOOR + 26, W, 2);
        g.strokeStyle = INK; g.lineWidth = 2;
        g.beginPath(); g.moveTo(0, FLOOR - 12); g.lineTo(W, FLOOR - 12); g.moveTo(0, FLOOR); g.lineTo(W, FLOOR); g.stroke();
      }
      function drawGuide() {
        const frac = O.guide;
        if (!frac || !charging || state !== 'rest') return;
        const v = power(), vx = v * COS, vy = -v * SIN;
        const tEnd = ((2 * v * SIN) / GR) * 1.15 * frac;
        g.fillStyle = 'rgba(35, 31, 42, .45)';
        for (let tt = 0.04; tt < tEnd; tt += 0.035) {
          const x = B.x + vx * tt - camX, y = B.y + vy * tt + (GR * tt * tt) / 2 + BH / 2;
          if (y > FLOOR) break;
          g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill();
        }
      }
      function drawMeter() {
        if (!charging || state !== 'rest') return;
        const x = B.x - camX - 34, y = B.y - 34, hgt = 64;
        g.fillStyle = '#FBF6EA'; g.strokeStyle = INK; g.lineWidth = 2;
        rr(g, x - 6, y, 12, hgt, 6); g.fill(); g.stroke();
        const f = charge;
        g.fillStyle = f > 0.8 ? '#D6453D' : f > 0.45 ? '#EE8E33' : '#F2C641';
        rr(g, x - 4, y + 2 + (hgt - 4) * (1 - f), 8, (hgt - 4) * f, 4); g.fill();
        for (let i = 1; i < 4; i++) { g.fillStyle = 'rgba(35, 31, 42, .35)'; g.fillRect(x - 6, y + (hgt * i) / 4, 4, 1.5); }
      }
      function draw() {
        drawRoom();
        for (let i = Math.max(0, cur - 2); i < surfs.length; i++) {
          const s = surfs[i];
          if (s.x1 - camX < -40 || s.x0 - camX > W + 40) continue;
          drawFurniture(g, s, camX);
        }
        // the next target: a little marker above its middle
        const nx = surfs[cur + 1];
        if (nx && (state === 'rest' || state === 'ready')) {
          const mx = (nx.x0 + nx.x1) / 2 - camX, my = nx.top - 12 + (calm ? 0 : Math.sin(t * 4) * 3);
          g.fillStyle = 'rgba(35, 31, 42, .5)'; g.beginPath(); g.moveTo(mx - 6, my - 6); g.lineTo(mx + 6, my - 6); g.lineTo(mx, my); g.closePath(); g.fill();
        }
        drawGuide();
        // the bottle (and its shadow on the floor or the surface below)
        g.fillStyle = 'rgba(35, 31, 42, .18)';
        const under = surfs.find((s) => B.x >= s.x0 && B.x <= s.x1 && s.top >= B.y + BH / 2 - 2);
        const shY = under ? under.top : FLOOR;
        g.beginPath(); g.ellipse(B.x - camX, shY + 2, 11, 3, 0, 0, 7); g.fill();
        const squash = charging && state === 'rest' ? charge * 0.08 : 0;
        g.save(); g.translate(B.x - camX, B.y + BH / 2); g.scale(1 + squash, 1 - squash); g.translate(0, -BH / 2);
        drawBottle(g, 0, 0, B.th, 0.42);
        g.restore();
        drawMeter();
        for (const p of pops) {
          g.save(); g.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
          g.font = `800 ${p.big ? 20 : 16}px system-ui, sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round';
          g.lineWidth = 5; g.strokeStyle = INK; g.strokeText(p.text, p.x - camX, p.y);
          g.fillStyle = p.col; g.fillText(p.text, p.x - camX, p.y);
          g.restore();
        }
        if (state !== 'ready') {
          g.font = '800 40px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
          g.lineWidth = 6; g.strokeStyle = INK; g.strokeText(String(score), W / 2, 56);
          g.fillStyle = '#FBF6EA'; g.fillText(String(score), W / 2, 56);
          if (combo > 1) {
            g.font = '800 14px system-ui, sans-serif'; g.lineWidth = 4;
            g.strokeText(T(`Combo ×${combo}`, `Combo ×${combo}`), W / 2, 78); g.fillStyle = '#F2C641'; g.fillText(T(`Combo ×${combo}`, `Combo ×${combo}`), W / 2, 78);
          }
        }
      }
      draw();
    },
  });
})(window.App);
