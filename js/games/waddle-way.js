/* Waddle Way: a duckling hops up an endless country road, row by row: across busy roads, rivers with drifting logs
   and lily pads, and railway tracks where a train rushes by after the signal flashes. The view creeps up slowly, so
   dawdling too long leaves the duckling behind.
   Rows are generated one by one from ctx.rng and everything moves on the play clock, so daily challenges, duels and
   levels get the same road and the same traffic for everyone. */
(function (App) {
  'use strict';
  const T = App.T;
  const css = `
  .ww-wrap { max-width: min(400px, calc((100vh - 250px) * 360 / 440 + 20px)); min-width: min(100%, 260px); padding: 9px; border: 2px solid var(--ill-ink); border-radius: 16px; background: var(--p-wood); box-shadow: 0 4px 0 var(--ww-sh); --ww-sh: var(--ill-shadow); user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .ww-wrap { --ww-sh: rgba(0, 0, 0, .6); }
  .ww-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 8px; }
  .ww-wrap .overlay { inset: 9px; border-radius: 8px; background: rgba(35, 31, 42, .28); backdrop-filter: none; }
  .ww-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; }
  .ww-wrap .overlay p { color: #5b5560; }
  .ww-pad { display: grid; grid-template-columns: repeat(3, 58px); grid-template-rows: repeat(2, 50px); gap: 8px; justify-content: center; --ww-sh: var(--ill-shadow); }
  [data-theme="dark"] .ww-pad { --ww-sh: rgba(0, 0, 0, .6); }
  .ww-pad button { border: 2px solid var(--ill-ink); background: var(--p-cream); border-radius: 12px; color: var(--ill-ink); display: grid; place-items: center; cursor: pointer; touch-action: none; box-shadow: 0 4px 0 var(--ww-sh); transition: transform .06s, box-shadow .06s; }
  .ww-pad button:active { transform: translateY(3px); box-shadow: 0 1px 0 var(--ww-sh); }
  .ww-pad button svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
  .ww-pad .up { grid-column: 2; grid-row: 1; }
  .ww-pad .left { grid-column: 1; grid-row: 2; }
  .ww-pad .down { grid-column: 2; grid-row: 2; }
  .ww-pad .right { grid-column: 3; grid-row: 2; }
  .ww-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;
  const COLS = 9, VIS = 11, C = 40, W = COLS * C, H = VIS * C;
  const SIDE = 3, L = COLS + SIDE * 2; // moving lanes loop over a track a little wider than the screen
  const DIRS = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] };
  const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
  const INK = '#231F2A';
  const CAR_COLORS = ['#D6453D', '#3A78C9', '#EE8E33', '#7B5CC8', '#2E9C9A', '#E0679A'];
  const DIFF = { easy: { v: 0.8, dense: 0.8 }, normal: { v: 1, dense: 1 }, hard: { v: 1.2, dense: 1.15 } };
  const HOP = 0.13; // seconds per hop
  const LEVEL_LIVES = 3;
  const mod = (a, n) => ((a % n) + n) % n;

  /* Sandbox values (docs/game-contract.md). */
  const pct = (v) => Math.round(v * 100) + '%';
  const TUNE = [
    { key: 'traffic', name: T('Traffic speed', 'Snelheid verkeer'), desc: T('Cars, logs and trains.', 'Auto’s, boomstammen en treinen.'), min: 0.5, max: 1.6, step: 0.05, def: 1, fmt: pct },
    { key: 'hop', name: T('Hop speed', 'Hupsnelheid'), min: 0.6, max: 1.8, step: 0.05, def: 1, fmt: pct },
    { key: 'creep', name: T('Creeping view', 'Kruipend beeld'), desc: T('How fast the view moves up on its own.', 'Hoe snel het beeld vanzelf omhoog schuift.'), min: 0, max: 2.5, step: 0.1, def: 1, fmt: pct },
    { key: 'lives', name: T('Lives', 'Levens'), min: 1, max: 9, step: 1, def: 1, restart: true },
    { key: 'logs', name: T('Log length', 'Lengte boomstammen'), min: 0.6, max: 1.6, step: 0.1, def: 1, restart: true, fmt: pct },
  ];

  /* ---------- levels: three worlds of ten, then endless ---------- */
  const KINDS = ['road', 'road river', 'road river rail'];
  function waddleLevel(n, k) {
    let o;
    if (k) o = { diff: 'hard', kinds: KINDS[2], goal: Math.round(App.levels.grow(k, 50, 140, 25)) };
    else {
      const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
      o = { diff: w === 0 ? (i < 5 ? 'easy' : 'normal') : w === 1 ? 'normal' : (i < 5 ? 'normal' : 'hard'), kinds: KINDS[w], goal: 15 + i * 3 + w * 6 };
    }
    return {
      options: o,
      goal: T(`Reach the pond: ${o.goal} rows`, `Bereik de vijver: ${o.goal} rijen`),
      stars: (r) => (r.data && r.data.lost === 0 ? 3 : r.data && r.data.lost === 1 ? 2 : 1),
      starsText: T('Stars: 3★ without losing a life · 2★ one life lost', 'Sterren: 3★ zonder een leven te verliezen · 2★ één leven kwijt'),
    };
  }

  /* ---------- drawing ---------- */
  function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  function drawTree(g, x, y, s) {
    g.fillStyle = 'rgba(35, 31, 42, .22)'; g.beginPath(); g.ellipse(x + 2, y + 5, 15, 9, 0, 0, 7); g.fill();
    g.strokeStyle = INK; g.lineWidth = 2;
    if (s % 3 === 2) { // a rock
      g.fillStyle = '#A8A39B'; g.beginPath(); g.moveTo(x - 13, y + 7); g.lineTo(x - 10, y - 7); g.lineTo(x + 3, y - 11); g.lineTo(x + 13, y - 2); g.lineTo(x + 11, y + 8); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255, 255, 255, .35)'; g.beginPath(); g.moveTo(x - 8, y - 5); g.lineTo(x + 1, y - 8); g.lineTo(x - 2, y - 3); g.closePath(); g.fill();
      return;
    }
    g.fillStyle = s % 3 ? '#3F8E52' : '#4E9F5E';
    g.beginPath(); g.arc(x - 6, y + 2, 10, 0, 7); g.arc(x + 6, y + 2, 10, 0, 7); g.arc(x, y - 7, 11, 0, 7); g.fill();
    g.beginPath(); g.arc(x - 6, y + 2, 10, 1.6, 4.4); g.stroke();
    g.beginPath(); g.arc(x + 6, y + 2, 10, -1.3, 1.6); g.stroke();
    g.beginPath(); g.arc(x, y - 7, 11, 3.6, 5.9); g.stroke();
    g.beginPath(); g.moveTo(x - 6, y + 12); g.quadraticCurveTo(x, y + 14, x + 6, y + 12); g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, .25)'; g.beginPath(); g.arc(x - 4, y - 9, 3.5, 0, 7); g.fill();
  }
  function drawCrumb(g, x, y, t, calm) {
    const b = calm ? 0 : Math.sin(t * 4 + x) * 1.5;
    g.fillStyle = 'rgba(35, 31, 42, .2)'; g.beginPath(); g.ellipse(x, y + 7, 6, 2, 0, 0, 7); g.fill();
    g.fillStyle = '#E3B46B'; g.strokeStyle = INK; g.lineWidth = 1.6;
    rr(g, x - 7, y - 5 + b, 14, 10, 4); g.fill(); g.stroke();
    g.fillStyle = '#F6E2B4'; rr(g, x - 4, y - 2 + b, 8, 5, 2); g.fill();
  }
  function drawCar(g, x, y, len, dir, col) {
    const w = len * C - 6, h = C - 12, x0 = x + 3, y0 = y + 6;
    g.fillStyle = 'rgba(35, 31, 42, .25)'; rr(g, x0 + 2, y0 + 4, w, h, 8); g.fill();
    g.fillStyle = INK;
    for (const wx of [x0 + 6, x0 + w - 14]) { g.fillRect(wx, y0 - 3, 8, 4); g.fillRect(wx, y0 + h - 1, 8, 4); }
    g.strokeStyle = INK; g.lineWidth = 2;
    if (len > 1) { // a truck: a cab and a box
      const cab = 26, bx = dir > 0 ? x0 : x0 + cab + 3, cx = dir > 0 ? x0 + w - cab : x0;
      g.fillStyle = '#EDE6D6'; rr(g, bx, y0, w - cab - 3, h, 5); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(35, 31, 42, .25)'; g.lineWidth = 1.5;
      for (let k = 1; k < 4; k++) { const lx = bx + ((w - cab - 3) * k) / 4; g.beginPath(); g.moveTo(lx, y0 + 4); g.lineTo(lx, y0 + h - 4); g.stroke(); }
      g.strokeStyle = INK; g.lineWidth = 2;
      g.fillStyle = col; rr(g, cx, y0, cab, h, 7); g.fill(); g.stroke();
      g.fillStyle = '#BFE0F2'; rr(g, dir > 0 ? cx + cab - 11 : cx + 4, y0 + 4, 7, h - 8, 2); g.fill(); g.stroke();
      return;
    }
    g.fillStyle = col; rr(g, x0, y0, w, h, 9); g.fill(); g.stroke();
    g.fillStyle = '#BFE0F2';
    rr(g, dir > 0 ? x0 + w - 13 : x0 + 5, y0 + 4, 8, h - 8, 3); g.fill(); g.stroke();
    rr(g, dir > 0 ? x0 + 6 : x0 + w - 12, y0 + 5, 6, h - 10, 2); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, .35)'; rr(g, x0 + 14, y0 + 3, w - 28, 3, 2); g.fill();
    g.fillStyle = '#FFE58A'; const hx = dir > 0 ? x0 + w - 3 : x0 - 1;
    g.fillRect(hx, y0 + 3, 4, 4); g.fillRect(hx, y0 + h - 7, 4, 4);
  }
  function drawLog(g, x, y, len) {
    const w = len * C - 6, x0 = x + 3, y0 = y + 7, h = C - 14;
    g.fillStyle = 'rgba(20, 50, 80, .3)'; rr(g, x0 + 2, y0 + 5, w, h, 9); g.fill();
    g.fillStyle = '#9A6B3F'; g.strokeStyle = INK; g.lineWidth = 2;
    rr(g, x0, y0, w, h, 9); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(35, 31, 42, .35)'; g.lineWidth = 1.5;
    for (let k = 0; k < len * 2; k++) { const lx = x0 + 12 + k * 18; if (lx > x0 + w - 16) break; g.beginPath(); g.moveTo(lx, y0 + 5); g.lineTo(lx + 8, y0 + 5); g.stroke(); g.beginPath(); g.moveTo(lx + 4, y0 + h - 6); g.lineTo(lx + 12, y0 + h - 6); g.stroke(); }
    g.fillStyle = '#D9A86C'; g.strokeStyle = INK; g.lineWidth = 1.8;
    g.beginPath(); g.ellipse(x0 + w - 5, y0 + h / 2, 4.5, h / 2 - 1, 0, 0, 7); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(35, 31, 42, .4)'; g.lineWidth = 1; g.beginPath(); g.ellipse(x0 + w - 5, y0 + h / 2, 2, h / 4, 0, 0, 7); g.stroke();
  }
  function drawPad(g, x, y) {
    g.fillStyle = 'rgba(20, 50, 80, .3)'; g.beginPath(); g.ellipse(x + 2, y + 4, 15, 13, 0, 0, 7); g.fill();
    g.fillStyle = '#5FAE57'; g.strokeStyle = INK; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, y); g.arc(x, y, 15, -0.9, Math.PI * 2 - 1.5); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(35, 31, 42, .3)'; g.lineWidth = 1.2;
    for (const a of [0.6, 1.8, 3, 4.2]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11); g.stroke(); }
  }
  function drawTrain(g, x, y, len, dir) {
    const cars = Math.round(len / 3), cw = (len * C) / cars;
    for (let k = 0; k < cars; k++) {
      const cx = x + k * cw + 2, front = dir > 0 ? k === cars - 1 : k === 0;
      g.fillStyle = 'rgba(35, 31, 42, .3)'; rr(g, cx + 2, y + 8, cw - 4, C - 10, 6); g.fill();
      g.fillStyle = front ? '#A9362C' : '#D6453D'; g.strokeStyle = INK; g.lineWidth = 2;
      rr(g, cx, y + 4, cw - 4, C - 10, front ? 12 : 6); g.fill(); g.stroke();
      g.fillStyle = '#BFE0F2';
      for (let m = 0; m < 3; m++) { rr(g, cx + 10 + m * ((cw - 24) / 3), y + 10, (cw - 24) / 3 - 6, C - 22, 3); g.fill(); g.stroke(); }
      g.fillStyle = 'rgba(255, 255, 255, .3)'; g.fillRect(cx + 6, y + 6, cw - 16, 2);
    }
  }
  /** The duckling seen from above, facing its direction; z lifts it during a hop. */
  function drawDuck(g, x, y, face, z, dead, calm) {
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(35, 31, 42, .25)'; g.beginPath(); g.ellipse(0, 9, 11 - z * 3, 4, 0, 0, 7); g.fill();
    if (dead === 'squash') { g.scale(1.45, 0.45); }
    else if (dead === 'splash') { g.restore(); return; }
    g.translate(0, -z * 8);
    g.rotate({ up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }[face] || 0);
    if (!calm && z) g.scale(1 + z * 0.08, 1 + z * 0.08);
    g.strokeStyle = INK; g.lineWidth = 2; g.lineJoin = 'round';
    // body with a little tail
    g.fillStyle = '#F2C641';
    g.beginPath(); g.moveTo(-4, 11); g.lineTo(0, 16); g.lineTo(4, 11); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(0, 3, 10.5, 11, 0, 0, 7); g.fill(); g.stroke();
    // wings
    g.fillStyle = '#E6AE2E';
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 8.5, 4, 3.6, 7, s * 0.25, 0, 7); g.fill(); g.stroke(); }
    // head and beak
    g.fillStyle = '#EE8E33'; g.beginPath(); g.ellipse(0, -14, 4.4, 4, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#F6D35B'; g.beginPath(); g.arc(0, -7, 7.5, 0, 7); g.fill(); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(-3.4, -8.5, 1.5, 0, 7); g.arc(3.4, -8.5, 1.5, 0, 7); g.fill();
    g.fillStyle = 'rgba(255, 255, 255, .5)'; g.beginPath(); g.arc(-2, -4, 2, 0, 7); g.fill();
    g.restore();
  }

  App.register({
    id: 'waddle-way', name: T('Waddle Way', 'Waggelweg'), cat: 'arcade',
    by: 'IAMichan', added: '2026-12-13',
    desc: T('Hop a duckling across busy roads, rivers and railway tracks, one row at a time.', 'Laat een eendje hup voor hup oversteken: drukke wegen, rivieren en het spoor.'),
    tags: 'crossing hop road traffic river logs train duck endless crossy road frogger kikker oversteken',
    daily: true,
    score: { unit: 'points', better: 'max' },
    icon: '<path d="M3 4h18M3 20h18M3 12h3M10 12h4M18 12h3"/><circle cx="12" cy="16.5" r="2"/><path d="M12 14.5v-1"/>',
    bestLabel: (s) => { const v = s.get('best:score', null); return v ? v + T(' rows', ' rijen') : null; },
    controls: [
      { keys: ['Arrows', 'WASD'], pad: 'dpad', touch: T('Tap to hop, swipe or tap the arrows', 'Tik om te huppen, veeg of tik op de pijlen'), do: T('Hop', 'Huppen') },
      { keys: ['Space', 'P'], pad: 'A', touch: T('Tap to start or continue', 'Tik om te starten of verder te gaan'), do: T('Start or pause', 'Starten of pauze') },
    ],
    help: T(`<p>Hop the duckling up the road as far as you can. Every new row is a point.</p>
      <ul><li>Tap or press up to hop forward; swipe, use the arrow keys or WASD to hop in any direction.</li>
      <li><b>Roads</b>: cars and trucks never stop. Wait for a gap.</li>
      <li><b>Rivers</b>: ducklings can't swim yet. Hop onto the logs and lily pads; a log carries you along, so get off before it drifts out of sight.</li>
      <li><b>Railway</b>: when the signal flashes and the bell rings, a train is coming. Fast.</li>
      <li>Trees and rocks are in the way. Pick up <b>bread</b> on the grass for the collection.</li>
      <li>The view creeps up on its own: dawdle too long and the duckling is left behind.</li></ul>
      <p>In the <b>levels</b> you hop to the pond at the end with three lives; you get three stars if you lose none.</p>`,
    `<p>Laat het eendje zo ver mogelijk de weg op huppen. Elke nieuwe rij is een punt.</p>
      <ul><li>Tik of druk omhoog om vooruit te huppen; veeg, gebruik de pijltjes of WASD om alle kanten op te huppen.</li>
      <li><b>Wegen</b>: auto’s en vrachtwagens stoppen nooit. Wacht op een gat.</li>
      <li><b>Rivieren</b>: eendjes kunnen nog niet zwemmen. Hup op de boomstammen en waterlelies; een stam neemt je mee, dus spring eraf voor hij uit beeld drijft.</li>
      <li><b>Spoor</b>: knippert het sein en klinkt de bel, dan komt er een trein aan. Snel.</li>
      <li>Bomen en stenen staan in de weg. Pak het <b>brood</b> op het gras voor je verzameling.</li>
      <li>Het beeld schuift vanzelf omhoog: treuzel je te lang, dan blijft het eendje achter.</li></ul>
      <p>In de <b>levels</b> hup je met drie levens naar de vijver aan het eind; verlies je er geen, dan krijg je drie sterren.</p>`),
    css,
    tune: TUNE,
    levels: {
      count: 30,
      get: waddleLevel,
      endless: (k, n) => waddleLevel(n, k),
      worlds: [[T('Country Lane', 'Landweggetje'), 1], [T('Riverside', 'Langs de rivier'), 11], [T('Railway Town', 'Spoorstadje'), 21]],
    },
    achievements: [
      { id: 'd50', name: T('Off We Go', 'Op pad'), desc: T('Hop 50 rows in one game.', 'Hup 50 rijen in één potje.'), icon: 'chart', test: (e) => e.mode !== 'level' && e.score >= 50 },
      { id: 'd150', name: T('Long Waddle', 'Lange wandeling'), desc: T('Hop 150 rows in one game.', 'Hup 150 rijen in één potje.'), icon: 'trophy', test: (e) => e.mode !== 'level' && e.score >= 150 },
      { id: 'logs', name: T('Log Rider', 'Stammenrijder'), desc: T('Ride 25 logs in one game.', 'Rij mee op 25 boomstammen in één potje.'), icon: 'bolt', test: (e) => e.data && e.data.logs >= 25 },
      { id: 'rails', name: T('Mind the Gap', 'Kijk uit, trein'), desc: T('Cross 10 railway tracks in one game.', 'Steek 10 keer het spoor over in één potje.'), icon: 'starFill', test: (e) => e.data && e.data.rails >= 10 },
      { id: 'bread', name: T('Breadwinner', 'Broodwinner'), desc: T('Pick up 300 pieces of bread in total.', 'Pak in totaal 300 stukjes brood.'), icon: 'crown', test: () => App.records('waddle-way').get('stat:bread', 0) >= 300 },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const diff = ctx.option('diff', 'normal');
      const D = DIFF[diff] || DIFF.normal;
      const kinds = (lvl ? ctx.option('kinds', KINDS[2]) : KINDS[2]).split(' ');
      const goal = lvl ? ctx.option('goal', 30) : 0;
      const best = ctx.best('score') || 0;
      const lives0 = lvl ? LEVEL_LIVES : ctx.tune('lives');
      const logLen = ctx.tune('logs');
      let lives = lives0;
      const bar = ctx.bar([
        { key: 's', label: 'Score', value: 0, hl: true },
        lives0 > 1 ? { key: 'l', label: T('Lives', 'Levens'), value: lives } : { key: 'b', label: T('Bread', 'Brood'), value: 0 },
        lvl ? { key: 'g', label: T('To go', 'Te gaan'), value: goal } : { key: 'r', label: T('Best', 'Record'), value: best },
      ]);
      root.appendChild(bar);
      if (!lvl) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('diff', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const { wrap, cv, g } = ctx.canvas(W, H);
      wrap.classList.add('ww-wrap');
      const calm = App.reducedMotion();
      const rnd = () => ctx.rng.next();
      const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));

      /* ---------- the road, generated row by row ---------- */
      const rows = [];
      let plan = []; // row types still to come in the current stretch
      const EDGE = { type: 'edge' };
      const rowAt = (r) => { if (r < 0) return EDGE; while (rows.length <= r) genRow(rows.length); return rows[r]; };
      const isStatic = (row) => row && (row.type === 'grass' || row.type === 'pads' || row.type === 'goal');
      const freeCols = (row) => {
        if (!row) return null;
        if (row.type === 'grass') return [...Array(COLS).keys()].filter((c) => !row.trees[c]);
        if (row.type === 'pads') return row.pads.slice();
        return null;
      };
      function nextStretch(r) {
        const opts = kinds.slice();
        const prev = rows[r - 1] ? rows[r - 1].type : 'grass';
        let type = opts[Math.floor(rnd() * opts.length)];
        if ((type === 'rail' || type === 'river') && prev === type && opts.length > 1) type = 'road';
        const far = Math.min(1, r / 150);
        const n = type === 'road' ? ri(1, 2 + Math.round(far * 2 + (diff === 'hard' ? 1 : 0))) : type === 'river' ? ri(1, 2 + Math.round(far)) : ri(1, 2);
        plan = Array(n).fill(type);
        if (rnd() < 0.75 || n > 2) plan.push(...Array(ri(1, 2)).fill('grass'));
      }
      function genRow(r) {
        let row;
        const prev = rows[r - 1];
        if (lvl && r === goal) row = { type: 'goal', trees: new Uint8Array(COLS), bread: new Uint8Array(COLS) };
        else if (r < 4 || (lvl && r > goal)) row = grassRow(r, r < 4 ? 0.12 : 0.5, prev);
        else {
          if (!plan.length) nextStretch(r);
          const type = plan.shift();
          if (type === 'grass') row = grassRow(r, 0.22 + Math.min(0.12, r / 1000), prev);
          else if (type === 'road') row = roadRow(r);
          else if (type === 'river') row = riverRow(r, prev);
          else row = railRow(r);
        }
        rows[r] = row;
      }
      function grassRow(r, treeP, prev) {
        const trees = new Uint8Array(COLS), bread = new Uint8Array(COLS);
        for (let c = 0; c < COLS; c++) if (rnd() < treeP) trees[c] = 1 + Math.floor(rnd() * 6);
        if (r < 4) { trees.fill(0); trees[0] = 1; trees[COLS - 1] = 4; }
        // stay passable: at least three free squares, one of them reachable from a grass or lily row below
        const need = isStatic(prev) ? freeCols(prev) : null;
        if (need && need.length && !need.some((c) => !trees[c])) trees[need[Math.floor(rnd() * need.length)]] = 0;
        let free = trees.reduce((n, v) => n + (v ? 0 : 1), 0);
        while (free < 3) { const c = Math.floor(rnd() * COLS); if (trees[c]) { trees[c] = 0; free++; } }
        if (r >= 4 && rnd() < 0.28) { const c = Math.floor(rnd() * COLS); if (!trees[c]) bread[c] = 1; }
        return { type: 'grass', trees, bread };
      }
      const speedAt = (r) => D.v * (1 + Math.min(0.7, r / 260));
      function lane(objs, v) { return { dir: rnd() < 0.5 ? 1 : -1, v, objs }; }
      function spread(lens, gapMin) {
        // offsets along the looping track, with at least gapMin free squares between two objects
        const n = lens.length, step = L / n, objs = [];
        for (let i = 0; i < n; i++) {
          const room = Math.max(0, step - lens[i] - gapMin);
          objs.push({ off: i * step + rnd() * room, len: lens[i], col: CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)] });
        }
        return objs;
      }
      function roadRow(r) {
        const far = Math.min(1, r / 200);
        const n = Math.min(4, Math.max(1, Math.round((1.6 + far * 1.6 + rnd() * 1.2) * D.dense)));
        const lens = Array.from({ length: n }, () => (rnd() < 0.25 ? 2 : 1));
        while (lens.length > 1 && lens.reduce((a, b) => a + b, 0) + lens.length * 2.4 > L) lens.pop();
        const fast = lens.every((l) => l === 1) && rnd() < 0.35;
        return { type: 'road', lane: lane(spread(lens, 2.4), (fast ? 3.4 : 1.6 + rnd() * 1.6) * speedAt(r)) };
      }
      function riverRow(r, prev) {
        // lily pads when it's not the first water row and the row below can reach them, otherwise drifting logs
        if (prev && prev.type === 'river' && prev.lane && rnd() < 0.3) {
          const pads = [];
          for (let c = 0; c < COLS; c++) if (rnd() < 0.35) pads.push(c);
          if (pads.length < 2) pads.push(...[2, 6].filter((c) => !pads.includes(c)));
          pads.sort((a, b) => a - b);
          return { type: 'pads', pads };
        }
        const n = ri(2, 3);
        const lens = Array.from({ length: n }, () => Math.max(1.5, Math.min(5, (2 + rnd() * 2) * logLen * (n === 3 ? 0.85 : 1))));
        const lanePrev = prev && prev.type === 'river' && prev.lane;
        const ln = lane(spread(lens, 1), (0.9 + rnd() * 1.1) * speedAt(r) * 0.85);
        if (lanePrev) ln.dir = -prev.lane.dir; // water rows alternate
        return { type: 'river', lane: ln };
      }
      function railRow(r) {
        const v = 22 * Math.min(1.3, speedAt(r));
        const len = 9, warn = 1.4, travel = (COLS + len + SIDE * 2) / v;
        const period = warn + travel + 2.4 + rnd() * 4.5 / D.dense;
        return { type: 'rail', train: { dir: rnd() < 0.5 ? 1 : -1, v, len, warn, travel, period, phase: rnd() * period } };
      }

      // moving things, all from the play clock
      const traffic = () => ctx.tune('traffic');
      const objX = (row, o, tt) => mod(o.off + row.lane.dir * row.lane.v * traffic() * tt, L) - SIDE;
      function trainAt(row, tt) {
        const tr = row.train, s = mod(tt * traffic() + tr.phase, tr.period);
        const warn = s < tr.warn + tr.travel;
        if (s < tr.warn || s >= tr.warn + tr.travel) return { x: null, warn };
        const d = (s - tr.warn) * tr.v;
        return { x: tr.dir > 0 ? -tr.len - SIDE + d : COLS + SIDE - d, warn };
      }
      const logUnder = (row, px, tt) => row.lane.objs.find((o) => { const x = objX(row, o, tt); return px + 0.5 > x + 0.12 && px + 0.5 < x + o.len - 0.12; });
      const padUnder = (row, px) => row.pads.find((c) => Math.abs(px - c) < 0.5);

      /* ---------- state ---------- */
      let state = 'ready', stateT = 0, t = 0, playT = 0, started = false;
      let score = 0, lost = 0, bread = 0, logs = 0, rails = 0, dead = null, deadMsg = '';
      const duck = { x: 4, row: 1, face: 'up', hop: null };
      let lastSafe = 1, queued = null, cam = -1, creepT = 0;
      const floats = [];
      wrap.ww = { get state() { return state; }, duck, rowAt, get score() { return score; }, hop: (d) => press(d), get cam() { return cam; } };

      // overlay
      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      const hideOverlay = () => ov.remove();
      const touch = matchMedia('(pointer: coarse)').matches;
      showOverlay(lvl ? T(`Hop ${goal} rows to the pond`, `Hup ${goal} rijen naar de vijver`) : T('Tap to start', 'Tik om te starten'), touch ? T('Tap to hop forward, swipe to turn', 'Tik om vooruit te huppen, veeg om te draaien') : T('Arrow keys or WASD to hop', 'Pijltjes of WASD om te huppen'));
      ctx.on(ov, 'pointerup', (e) => { e.stopPropagation(); go(); });
      function go() { if (state === 'ready' || state === 'paused') { state = 'play'; hideOverlay(); ctx.sfx.tap(); return true; } return false; }
      function pause() { if (state !== 'play') return; state = 'paused'; showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); }
      ctx.on(document, 'visibilitychange', () => { if (document.hidden) pause(); });
      ctx.on(window, 'blur', pause);

      function press(d) {
        if (state === 'ready' || state === 'paused') { go(); if (d !== 'up') return; }
        if (state !== 'play') return;
        if (duck.hop) { queued = d; return; }
        hop(d);
      }
      ctx.keys((e) => {
        if (e.key === ' ' || e.key === 'p' || e.key === 'P') { e.preventDefault(); if (state === 'play') pause(); else go(); return; }
        const d = KEYS[e.key];
        if (d) { e.preventDefault(); if (!e.repeat) press(d); }
      });
      let sx = 0, sy = 0, down = false, swiped = false;
      ctx.on(cv, 'pointerdown', (e) => { down = true; swiped = false; sx = e.clientX; sy = e.clientY; });
      ctx.on(cv, 'pointermove', (e) => {
        if (!down || swiped) return;
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
        swiped = true;
        press(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
      });
      ctx.on(cv, 'pointerup', () => { if (down && !swiped) press('up'); down = false; });
      ctx.on(window, 'pointercancel', () => (down = false));
      if (touch) {
        const arrow = { up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6' };
        root.appendChild(h('div', { class: 'ww-pad' }, Object.keys(arrow).map((d) => {
          const b = h('button', { class: d, 'aria-label': { up: T('Up', 'Omhoog'), down: T('Down', 'Omlaag'), left: T('Left', 'Links'), right: T('Right', 'Rechts') }[d], html: `<svg viewBox="0 0 24 24"><path d="${arrow[d]}"/></svg>` });
          ctx.on(b, 'pointerdown', (e) => { e.preventDefault(); press(d); });
          return b;
        })));
      } else root.appendChild(h('div', { class: 'ww-hint' }, T('Arrow keys or WASD · space pauses', 'Pijltjes of WASD · spatie pauzeert')));

      /* ---------- hopping ---------- */
      const snaps = (row) => row.type !== 'river';
      function hop(d) {
        const [dx, dy] = DIRS[d];
        duck.face = d;
        const tr = duck.row + dy;
        if (tr < 0) return bump();
        const to = rowAt(tr);
        let tx = duck.x + dx;
        if (snaps(to)) tx = Math.round(tx);
        if (tx < -0.45 || tx > COLS - 0.55) return bump();
        if (to.type === 'grass' && to.trees[Math.max(0, Math.min(COLS - 1, Math.round(tx)))]) return bump();
        duck.hop = { fx: duck.x, fr: duck.row, tx, tr, k: 0 };
        started = true;
        ctx.tone(d === 'up' ? 520 : 440, 0.05, 'triangle', 0.025);
      }
      function bump() { ctx.tone(180, 0.05, 'triangle', 0.02); }
      function land() {
        const hp = duck.hop; duck.hop = null;
        duck.x = hp.tx; duck.row = hp.tr;
        const row = rowAt(duck.row);
        if (row.type === 'river') {
          const lg = logUnder(row, duck.x, playT);
          if (lg) { logs++; ctx.vibrate(6); }
          else return die('splash');
        } else if (row.type === 'pads') {
          const p = padUnder(row, duck.x);
          if (p == null) return die('splash');
          duck.x = p;
        } else duck.x = Math.max(0, Math.min(COLS - 1, Math.round(duck.x)));
        if (row.type === 'grass' || row.type === 'goal') {
          lastSafe = duck.row;
          if (row.bread && row.bread[duck.x]) { row.bread[duck.x] = 0; bread++; if (lives0 === 1) bar.set('b', bread); floats.push({ x: duck.x, r: duck.row, n: '+1', t: 0 }); ctx.tone(880, 0.07, 'sine', 0.04); }
        }
        if (hp.tr > hp.fr && rows[hp.fr] && rows[hp.fr].type === 'rail') rails++;
        if (duck.row > score) {
          score = duck.row; bar.set('s', score);
          if (lvl) bar.set('g', Math.max(0, goal - score));
        }
        if (lvl && duck.row >= goal) { state = 'won'; stateT = 0; ctx.sfx.good(); return; }
        if (queued) { const q = queued; queued = null; hop(q); }
      }

      /* ---------- dying ---------- */
      const MSG = {
        squash: T('Hit by a car', 'Aangereden'),
        splash: T('Splash!', 'Plons!'),
        train: T('Hit by the train', 'Door de trein gegrepen'),
        swept: T('Drifted away', 'Weggedreven'),
        behind: T('Left behind', 'Achtergebleven'),
      };
      function die(kind) {
        if (state !== 'play') return;
        dead = kind; deadMsg = MSG[kind];
        lives--; lost++;
        if (lives0 > 1) bar.set('l', lives);
        state = 'dead'; stateT = 0; duck.hop = null; queued = null;
        ctx.sfx.bad(); ctx.vibrate([20, 40, 20]);
        if (kind === 'splash') ctx.tone(220, 0.25, 'sine', 0.05);
      }
      function respawn() {
        const row = rowAt(lastSafe);
        const want = Math.max(0, Math.min(COLS - 1, Math.round(duck.x)));
        let c = want;
        if (row.trees) for (let k = 0; k < COLS; k++) { const a = want + (k % 2 ? -1 : 1) * Math.ceil(k / 2); if (a >= 0 && a < COLS && !row.trees[a]) { c = a; break; } }
        Object.assign(duck, { x: c, row: lastSafe, face: 'up', hop: null });
        cam = Math.min(cam, lastSafe - 2);
        dead = null; state = 'play';
      }
      function finish() {
        state = 'over';
        ctx.setStat('bread', ctx.stat('bread', 0) + bread);
        const data = { lost, logs, rails, bread, time: Math.round(playT) };
        const stats = [['Score', score], [T('Bread', 'Brood'), bread], [T('Logs ridden', 'Stammen bereden'), logs]];
        if (lvl) {
          const won = score >= goal;
          return ctx.finish({
            win: won, score, data, stats,
            title: won ? T('Made it to the pond', 'De vijver gehaald') : deadMsg,
            text: won ? (lost ? T(`You lost ${lost} ${lost === 1 ? 'life' : 'lives'} on the way.`, `Je verloor onderweg ${lost} ${lost === 1 ? 'leven' : 'levens'}.`) : T('Not a feather out of place.', 'Geen veertje verloren.')) : T(`${goal - score} rows to go.`, `Nog ${goal - score} rijen te gaan.`),
          });
        }
        ctx.setBest('score', score, 'max');
        ctx.finish({
          win: score > 0, score, data, stats,
          title: score > best && best ? T('New best', 'Nieuw record') : deadMsg,
          text: T(`You hopped ${score} ${score === 1 ? 'row' : 'rows'}.`, `Je hupte ${score} ${score === 1 ? 'rij' : 'rijen'}.`),
        });
      }

      /* ---------- the loop ---------- */
      function rowOfDuck() { const hp = duck.hop; return hp ? (hp.k < 0.5 ? hp.fr : hp.tr) : duck.row; }
      function duckX() { const hp = duck.hop; return hp ? hp.fx + (hp.tx - hp.fx) * hp.k : duck.x; }
      function hits() {
        const r = rowOfDuck(), row = rowAt(r), px = duckX() + 0.5;
        if (row.type === 'road') {
          for (const o of row.lane.objs) { const x = objX(row, o, playT); if (px + 0.3 > x + 0.1 && px - 0.3 < x + o.len - 0.1) return die('squash'); }
        } else if (row.type === 'rail') {
          const tr = trainAt(row, playT);
          if (tr.x != null && px + 0.3 > tr.x && px - 0.3 < tr.x + row.train.len) return die('train');
        }
      }
      const bells = new Map();
      ctx.loop((rawDt) => {
        if (document.querySelector('.modal-bg')) pause();
        const dt = Math.min(rawDt, 0.05);
        t += dt;
        if (state === 'play') {
          playT += dt;
          const hopT = HOP / ctx.tune('hop');
          if (duck.hop) {
            const hp = duck.hop;
            // hopping sideways along a log: the log keeps carrying you
            const same = rows[hp.fr];
            if (hp.fr === hp.tr && same.type === 'river') { const v = same.lane.dir * same.lane.v * traffic() * dt; hp.fx += v; hp.tx += v; }
            hp.k += dt / hopT;
            if (hp.k >= 1) land();
          } else {
            const row = rowAt(duck.row);
            if (row.type === 'river') {
              duck.x += row.lane.dir * row.lane.v * traffic() * dt;
              if (duck.x < -0.45 || duck.x > COLS - 0.55) die('swept');
              else if (!logUnder(row, duck.x, playT)) die('splash');
            }
          }
          if (state === 'play') hits();
          // the view follows the duckling and, once it has set off, creeps up on its own
          if (started) creepT += dt;
          const creep = started ? (0.22 + Math.min(0.35, creepT / 300)) * ctx.tune('creep') * (lvl ? 0.8 : 1) : 0;
          const follow = rowOfDuck() - 3;
          cam = Math.max(cam + creep * dt, cam + Math.max(0, follow - cam) * Math.min(1, dt * 4));
          if (state === 'play' && rowOfDuck() < cam - 0.55) die('behind');
          // bells for trains on screen
          for (let r = Math.floor(cam); r < cam + VIS + 1; r++) {
            const row = rowAt(r);
            if (row.type !== 'rail') continue;
            const s = mod(playT * traffic() + row.train.phase, row.train.period), p = bells.get(r);
            if (p != null && s < p) ctx.tone(1320, 0.12, 'square', 0.018);
            bells.set(r, s);
          }
        } else if (state === 'dead') {
          stateT += dt;
          if (stateT > 1.3) { if (lives <= 0) finish(); else respawn(); }
        } else if (state === 'won') {
          stateT += dt;
          if (stateT > 0.9) finish();
        }
        for (const fl of floats) fl.t += dt;
        while (floats.length && floats[0].t > 1) floats.shift();
        draw();
      });

      /* ---------- drawing ---------- */
      const sy0 = (r) => H - (r + 1 - cam) * C; // top of row r on the canvas
      function drawRow(r) {
        const row = rowAt(r), y = sy0(r);
        if (r < 0) { g.fillStyle = '#6FA957'; g.fillRect(0, y, W, C); for (let c = 0; c < COLS; c++) drawTree(g, c * C + C / 2, y + C / 2, (c * 5 - r * 3) & 7); return; }
        if (row.type === 'grass' || row.type === 'goal') {
          g.fillStyle = r % 2 ? '#8CC56B' : '#84BD63'; g.fillRect(0, y, W, C);
          g.fillStyle = 'rgba(255, 255, 255, .12)';
          for (let k = 0; k < 4; k++) { const gx = ((r * 53 + k * 97) % (W - 10)) + 5; g.fillRect(gx, y + ((k * 13 + r * 7) % (C - 8)) + 4, 2, 5); }
        } else if (row.type === 'road') {
          g.fillStyle = '#5B5866'; g.fillRect(0, y, W, C);
          const below = rows[r - 1], above = rows[r + 1];
          g.fillStyle = 'rgba(255, 255, 255, .55)';
          if (below && below.type === 'road') for (let x = 6; x < W; x += 30) g.fillRect(x, y + C - 2, 16, 3);
          g.fillStyle = 'rgba(35, 31, 42, .25)';
          if (!above || above.type !== 'road') g.fillRect(0, y, W, 3);
          if (!below || below.type !== 'road') g.fillRect(0, y + C - 3, W, 3);
        } else if (row.type === 'river' || row.type === 'pads') {
          g.fillStyle = '#5DA9D6'; g.fillRect(0, y, W, C);
          g.strokeStyle = 'rgba(255, 255, 255, .35)'; g.lineWidth = 2;
          const drift = calm ? 0 : (t * 14) % 60;
          for (let k = -1; k < 7; k++) { const wx = k * 60 + ((r * 23) % 60) + (r % 2 ? drift : -drift); g.beginPath(); g.moveTo(wx, y + 14 + (r % 3) * 6); g.quadraticCurveTo(wx + 8, y + 10 + (r % 3) * 6, wx + 16, y + 14 + (r % 3) * 6); g.stroke(); }
          const below = rows[r - 1];
          if (!below || (below.type !== 'river' && below.type !== 'pads')) { g.fillStyle = 'rgba(35, 31, 42, .22)'; g.fillRect(0, y + C - 4, W, 4); }
        } else if (row.type === 'rail') {
          g.fillStyle = '#A49A8C'; g.fillRect(0, y, W, C);
          g.fillStyle = '#7A5A3C'; for (let x = 4; x < W; x += 20) g.fillRect(x, y + 6, 8, C - 12);
          g.fillStyle = '#5E6470'; g.fillRect(0, y + 11, W, 4); g.fillRect(0, y + C - 15, W, 4);
        }
      }
      function drawRowThings(r) {
        const row = rowAt(r), y = sy0(r);
        if (r < 0) return;
        if (row.type === 'grass') {
          for (let c = 0; c < COLS; c++) {
            if (row.trees[c]) drawTree(g, c * C + C / 2, y + C / 2, row.trees[c]);
            else if (row.bread[c]) drawCrumb(g, c * C + C / 2, y + C / 2, t, calm);
          }
        } else if (row.type === 'goal') {
          // the pond with a nest: the finish of a level
          g.fillStyle = '#5DA9D6'; g.strokeStyle = INK; g.lineWidth = 2;
          g.beginPath(); g.ellipse(W / 2, y + C / 2, W / 2 - 40, C / 2 - 6, 0, 0, 7); g.fill(); g.stroke();
          g.fillStyle = '#C9A26B'; g.beginPath(); g.ellipse(W / 2, y + C / 2 + 1, 17, 10, 0, 0, 7); g.fill(); g.stroke();
          g.fillStyle = '#FBF6EA'; g.beginPath(); g.ellipse(W / 2 - 5, y + C / 2, 4, 5, 0, 0, 7); g.ellipse(W / 2 + 5, y + C / 2 + 1, 4, 5, 0, 0, 7); g.fill();
          for (const fx of [14, W - 14]) {
            g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(fx, y + C - 4); g.lineTo(fx, y + 4); g.stroke();
            g.fillStyle = '#D6453D'; g.beginPath(); g.moveTo(fx, y + 4); g.lineTo(fx + (fx < W / 2 ? 14 : -14), y + 9); g.lineTo(fx, y + 14); g.closePath(); g.fill(); g.stroke();
          }
        } else if (row.type === 'pads') {
          for (const c of row.pads) drawPad(g, c * C + C / 2, y + C / 2);
        } else if (row.type === 'river') {
          for (const o of row.lane.objs) { const x = objX(row, o, playT); if (x < COLS && x + o.len > 0) drawLog(g, x * C, y, o.len); }
        }
      }
      function drawMovers(r) {
        const row = rowAt(r), y = sy0(r);
        if (row.type === 'road') {
          for (const o of row.lane.objs) { const x = objX(row, o, playT); if (x < COLS && x + o.len > 0) drawCar(g, x * C, y, o.len, row.lane.dir, o.col); }
        } else if (row.type === 'rail') {
          const tr = trainAt(row, playT), on = tr.warn && Math.floor(t * 6) % 2 === 0;
          if (tr.x != null) drawTrain(g, tr.x * C, y, row.train.len, row.train.dir);
          // the signal post at the left edge: a light that flashes and a ring of rays, so it never rests on colour
          const sx = 10, syy = y + 2;
          g.strokeStyle = INK; g.lineWidth = 2;
          g.fillStyle = '#3B3742'; rr(g, sx - 6, syy, 12, 16, 4); g.fill(); g.stroke();
          g.fillStyle = on ? '#FF5A43' : '#6B5E5E'; g.beginPath(); g.arc(sx, syy + 8, 4, 0, 7); g.fill();
          if (on) { g.strokeStyle = '#FFD24D'; g.lineWidth = 2; for (let a = 0; a < 6; a++) { const an = a * Math.PI / 3; g.beginPath(); g.moveTo(sx + Math.cos(an) * 7, syy + 8 + Math.sin(an) * 7); g.lineTo(sx + Math.cos(an) * 10, syy + 8 + Math.sin(an) * 10); g.stroke(); } }
        }
      }
      function draw() {
        g.clearRect(0, 0, W, H);
        const r0 = Math.floor(cam) - 1, r1 = Math.ceil(cam + VIS);
        for (let r = r1; r >= r0; r--) drawRow(r);
        for (let r = r1; r >= r0; r--) drawRowThings(r);
        // the duckling: over the traffic of the rows above it, under the traffic of its own row and the rows below,
        // so a passing car drives over it
        const dr = duck.hop ? duck.hop.fr + (duck.hop.tr - duck.hop.fr) * duck.hop.k : duck.row;
        const z = duck.hop ? Math.sin(duck.hop.k * Math.PI) : 0;
        const dx = duckX() * C + C / 2, dy = H - (dr + 1 - cam) * C + C / 2;
        for (let r = r1; r >= r0; r--) { if (r <= Math.floor(dr)) break; drawMovers(r); }
        const deadLook = state === 'dead' ? dead : null;
        if (deadLook === 'splash' && !calm) {
          const k = Math.min(1, stateT / 0.8);
          g.strokeStyle = `rgba(255, 255, 255, ${1 - k})`; g.lineWidth = 3;
          g.beginPath(); g.ellipse(dx, dy, 8 + k * 18, 5 + k * 10, 0, 0, 7); g.stroke();
        }
        if (!(state === 'dead' && (dead === 'splash' || (dead === 'behind' && Math.floor(stateT * 8) % 2)))) drawDuck(g, dx, dy, duck.face, z, deadLook === 'squash' || deadLook === 'train' ? 'squash' : deadLook === 'splash' ? 'splash' : null, calm);
        for (let r = Math.min(r1, Math.floor(dr)); r >= r0; r--) drawMovers(r);
        // floating +1s
        g.font = '800 14px system-ui, sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.lineJoin = 'round';
        for (const fl of floats) {
          const fx = fl.x * C + C / 2, fy = sy0(fl.r) + 6 - fl.t * 22;
          g.globalAlpha = 1 - fl.t; g.strokeStyle = INK; g.strokeText(fl.n, fx, fy); g.fillStyle = '#FBF6EA'; g.fillText(fl.n, fx, fy);
        }
        g.globalAlpha = 1;
        if (state === 'dead' && stateT > 0.15) {
          g.font = '800 20px system-ui, sans-serif'; g.lineWidth = 5;
          g.strokeStyle = INK; g.strokeText(deadMsg, W / 2, 44); g.fillStyle = '#FBF6EA'; g.fillText(deadMsg, W / 2, 44);
        }
        if (state === 'won' && Math.floor(stateT * 6) % 2 === 0) { g.fillStyle = 'rgba(251, 246, 234, .25)'; g.fillRect(0, 0, W, H); }
      }

      for (let r = 0; r < VIS + 4; r++) rowAt(r);
      draw();
    },
  });
})(App);
