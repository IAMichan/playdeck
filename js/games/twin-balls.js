/* Twin Balls: two balls roll down two roads at once, one on the left half of the screen and one on the right. Each
   road has two lanes, and each ball has its own control: tap the left half (or A) to move the left ball to its other
   lane, tap the right half (or L) for the right one. Collect the circles, dodge the squares; it keeps speeding up.
   Shapes tell the two apart, never colour alone. Objects come from ctx.rng and are spaced by distance, so there is
   always time to switch lanes, at any speed. */
(function (App) {
  'use strict';
  const T = App.T;
  const css = `
  .tb-wrap { max-width: min(420px, calc((100vh - 240px) * 360 / 560 + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px; background: var(--p-wood); box-shadow: 0 4px 0 var(--tb-sh); --tb-sh: var(--ill-shadow); cursor: pointer; user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .tb-wrap { --tb-sh: rgba(0, 0, 0, .6); }
  .tb-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .tb-wrap .overlay { inset: 8px; border-radius: 10px; background: rgba(35, 31, 42, .3); backdrop-filter: none; }
  .tb-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; max-width: 260px; }
  .tb-wrap .overlay p { color: #5b5560; }
  .tb-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;
  const W = 360, H = 560, BY = H - 92, R = 19, OR = 17, INK = '#231F2A';
  const LANES = [48, 132, 228, 312];
  const SIDE = [{ col: '#D6453D', dark: '#A8322C', tint: '#33262F' }, { col: '#2E9C9A', dark: '#1F7473', tint: '#232B33' }];
  const DIFF = { easy: { v0: 190, acc: 3 }, normal: { v0: 220, acc: 4 }, hard: { v0: 260, acc: 5 } };

  const pct = (v) => `${Math.round(v * 100)}%`;
  const TUNE = [
    { key: 'speed', name: T('Speed', 'Snelheid'), min: 0.6, max: 1.6, step: 0.05, def: 1, fmt: pct },
    { key: 'ramp', name: T('Speeding up', 'Versnellen'), desc: T('How quickly it gets faster.', 'Hoe snel het sneller gaat.'), min: 0, max: 2.5, step: 0.1, def: 1, fmt: pct },
    { key: 'squares', name: T('Squares', 'Vierkanten'), desc: T('How many of the objects are squares to dodge.', 'Hoeveel van de dingen vierkanten zijn om te ontwijken.'), min: 0.15, max: 0.7, step: 0.05, def: 0.42, fmt: pct },
    { key: 'space', name: T('Space between objects', 'Ruimte tussen de dingen'), min: 0.7, max: 2, step: 0.05, def: 1, fmt: pct },
    { key: 'lives', name: T('Lives', 'Levens'), min: 1, max: 9, step: 1, def: 1, restart: true },
  ];

  /* ---------- levels: three worlds of ten, then endless ----------
     options: v0 (start speed), vmax (speed at the goal), sq (share of squares), goal (circles), strict (a missed circle
     costs a life). */
  function tbLevel(n, k) {
    let o;
    if (k) {
      const G = App.levels, v0 = Math.round(G.grow(k, 290, 380, 30));
      o = { v0, vmax: v0 + 100, sq: +G.grow(k, 0.45, 0.55, 30).toFixed(2), goal: Math.round(G.grow(k, 30, 70, 30)), strict: G.cycle(k, [0, 1]) };
    } else {
      const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
      if (w === 0) o = { v0: 195 + i * 6, vmax: 255 + i * 6, sq: +(0.3 + i * 0.012).toFixed(2), goal: 12 + i * 2, strict: 0 };
      else if (w === 1) o = { v0: 245 + i * 6, vmax: 335 + i * 6, sq: +(0.42 + i * 0.01).toFixed(2), goal: 20 + i * 2, strict: 0 };
      else o = { v0: 235 + i * 6, vmax: 315 + i * 6, sq: 0.4, goal: 18 + i * 2, strict: 1 };
    }
    return {
      options: o,
      goal: o.strict ? T(`Collect ${o.goal} circles and miss none`, `Pak ${o.goal} rondjes en mis er geen`) : T(`Collect ${o.goal} circles`, `Pak ${o.goal} rondjes`),
      stars: (r) => (!r.win ? 0 : r.data && r.data.hits + r.data.missed === 0 ? 3 : r.data && r.data.hits + r.data.missed <= 2 ? 2 : 1),
      starsText: T('Stars: 3★ without a bump or a missed circle · 2★ at most two', 'Sterren: 3★ zonder botsing of gemist rondje · 2★ hooguit twee'),
    };
  }

  /* ---------- drawing ---------- */
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  function drawBall(g, x, y, side, squash) {
    const c = SIDE[side];
    g.fillStyle = 'rgba(0, 0, 0, .3)'; g.beginPath(); g.ellipse(x + 3, y + 5, R, R * 0.9, 0, 0, 7); g.fill();
    g.save(); g.translate(x, y); g.scale(1 + squash, 1 - squash);
    g.fillStyle = c.col; g.strokeStyle = INK; g.lineWidth = 2.5;
    g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.stroke();
    g.fillStyle = c.dark; g.beginPath(); g.arc(0, 0, R - 1.5, 0.3, Math.PI - 0.3); g.fill();
    g.fillStyle = 'rgba(255, 255, 255, .7)'; g.beginPath(); g.ellipse(-6, -7, 6, 4, -0.6, 0, 7); g.fill();
    g.restore();
  }
  function drawCircle(g, x, y, side, t) {
    const c = SIDE[side], s = 1 + Math.sin(t * 6 + x) * 0.04;
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = c.col; g.strokeStyle = INK; g.lineWidth = 2.5;
    g.beginPath(); g.arc(0, 0, OR, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#FBF6EA'; g.beginPath(); g.arc(0, 0, OR - 7, 0, 7); g.fill(); g.lineWidth = 2; g.stroke();
    g.fillStyle = c.col; g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fill();
    g.restore();
  }
  function drawSquare(g, x, y, side) {
    const c = SIDE[side], s = OR + 1;
    g.fillStyle = 'rgba(0, 0, 0, .3)'; rr(g, x - s + 3, y - s + 5, s * 2, s * 2, 6); g.fill();
    g.fillStyle = c.col; g.strokeStyle = INK; g.lineWidth = 2.5;
    rr(g, x - s, y - s, s * 2, s * 2, 6); g.fill(); g.stroke();
    g.fillStyle = c.dark; rr(g, x - s + 2, y + 2, s * 2 - 4, s - 4, 4); g.fill();
    g.strokeStyle = '#FBF6EA'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - 7, y - 7); g.lineTo(x + 7, y + 7); g.moveTo(x + 7, y - 7); g.lineTo(x - 7, y + 7); g.stroke();
    g.lineCap = 'butt';
  }

  App.register({
    id: 'twin-balls',
    name: T('Twin Balls', 'Tweelingballen'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Steer two balls at once, one with each hand: collect the circles and dodge the squares.', 'Stuur twee ballen tegelijk, met elke hand één: pak de rondjes en ontwijk de vierkanten.'),
    tags: 'two balls lanes switch dodge collect circles squares split brain twee ballen banen wisselen ontwijken rondjes vierkanten',
    icon: '<path d="M12 3v18"/><circle cx="7" cy="17" r="2.6"/><circle cx="17" cy="17" r="2.6"/><circle cx="7" cy="7" r="2"/><rect x="15" y="5" width="4" height="4" rx="1"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="42" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<rect x="22.6" y="6" width="2.8" height="30" rx="1.4" fill="rgba(35,31,42,.35)"/>' +
      '<circle cx="14" cy="12" r="5" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/><circle cx="14" cy="12" r="1.8" fill="#D6453D"/>' +
      '<rect x="29.5" y="7.5" width="9" height="9" rx="2.4" fill="#2E9C9A" stroke="#231F2A" stroke-width="2"/><path d="M32 10l4 4M36 10l-4 4" stroke="#FBF6EA" stroke-width="1.8" stroke-linecap="round"/>' +
      '<circle cx="14.5" cy="31" r="8.5" fill="#F2C641" stroke="#231F2A" stroke-width="2"/><path d="M8 33a8 8 0 0 0 13 0" fill="none" stroke="#C99A2E" stroke-width="2.4"/>' +
      '<circle cx="33.5" cy="31" r="8.5" fill="#6CC27D" stroke="#231F2A" stroke-width="2"/><path d="M27 33a8 8 0 0 0 13 0" fill="none" stroke="#3E8E4F" stroke-width="2.4"/>' +
      '<path d="M11.2 27.6a3.6 3.6 0 0 1 3-1.8M30.2 27.6a3.6 3.6 0 0 1 3-1.8" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1.8" stroke-linecap="round"/>',
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (s) => { const v = s.get('best:score', null); return v ? T(`Best ${v}`, `Record ${v}`) : null; },
    controls: [
      { keys: ['A', 'Left'], pad: 'LB', touch: T('Tap the left half', 'Tik op de linkerhelft'), do: T('Switch the left ball', 'De linkerbal wisselen') },
      { keys: ['L', 'Right'], pad: 'RB', touch: T('Tap the right half', 'Tik op de rechterhelft'), do: T('Switch the right ball', 'De rechterbal wisselen') },
      { keys: ['Space', 'P'], pad: 'A', touch: T('Tap to start or continue', 'Tik om te starten of verder te gaan'), do: T('Start or pause', 'Starten of pauze') },
    ],
    help: T(`<p>Two balls, two roads, one player. Each ball rolls down its own half of the screen and has two lanes.</p>
      <ul><li>Tap the <b>left half</b> (or press A or the left arrow) to move the left ball to its other lane. Tap the <b>right half</b> (or L or the right arrow) for the right ball. Use both thumbs!</li>
      <li>Collect the <b>circles</b> (a ring with a dot) for a point each.</li>
      <li>Dodge the <b>squares</b> (with a cross): one bump and the round is over.</li>
      <li>It keeps getting faster.</li></ul>
      <p>In the <b>levels</b> you collect a set number of circles with three lives. In the last world a missed circle costs a life too. Three stars without a bump or a missed circle.</p>`,
    `<p>Twee ballen, twee wegen, één speler. Elke bal rolt over zijn eigen helft van het scherm en heeft twee banen.</p>
      <ul><li>Tik op de <b>linkerhelft</b> (of druk op A of het pijltje naar links) om de linkerbal naar zijn andere baan te sturen. Tik op de <b>rechterhelft</b> (of L of het pijltje naar rechts) voor de rechterbal. Gebruik allebei je duimen!</li>
      <li>Pak de <b>rondjes</b> (een ring met een stip) voor een punt per stuk.</li>
      <li>Ontwijk de <b>vierkanten</b> (met een kruis): één botsing en de ronde is voorbij.</li>
      <li>Het gaat steeds sneller.</li></ul>
      <p>In de <b>levels</b> pak je een vast aantal rondjes met drie levens. In de laatste wereld kost een gemist rondje ook een leven. Drie sterren zonder botsing of gemist rondje.</p>`),
    css,
    tune: TUNE,
    levels: {
      count: 30,
      get: (n) => tbLevel(n),
      endless: (k, n) => tbLevel(n, k),
      worlds: [[T('Warm-up', 'Opwarmen'), 1], [T('Fast Lane', 'Snelle baan'), 11], [T('No Misses', 'Niks missen'), 21]],
    },
    achievements: [
      { id: 's50', name: T('Two-Handed', 'Tweehandig'), desc: T('Collect 50 circles in one game.', 'Pak 50 rondjes in één potje.'), icon: 'flag', test: (e) => e.mode !== 'level' && e.score >= 50 },
      { id: 's150', name: T('Split Brain', 'Gespleten brein'), desc: T('Collect 150 circles in one game.', 'Pak 150 rondjes in één potje.'), icon: 'trophy', test: (e) => e.mode !== 'level' && e.score >= 150 },
      { id: 'streak', name: T('Clean Sweep', 'Niks laten liggen'), desc: T('Collect 30 circles in a row without missing one.', 'Pak 30 rondjes op rij zonder er een te missen.'), icon: 'bolt', test: (e) => e.data && e.data.streak >= 30 },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const diff = lvl ? 'normal' : ctx.option('diff', 'normal');
      const D = DIFF[diff] || DIFF.normal;
      const LV = lvl ? Object.assign({ v0: 220, vmax: 300, sq: 0.4, goal: 20, strict: 0 }, ctx.session.options || {}) : null;
      const goal = LV ? LV.goal : 0;
      const lives0 = lvl ? 3 : ctx.tune('lives');
      const best = lvl ? 0 : ctx.best('score') || 0;
      const calm = App.reducedMotion();
      const rnd = () => ctx.rng.next();

      const bar = ctx.bar([
        { key: 's', label: 'Score', value: 0, hl: true },
        lives0 > 1 ? { key: 'l', label: T('Lives', 'Levens'), value: lives0 } : { key: 'm', label: T('Missed', 'Gemist'), value: 0 },
        lvl ? { key: 'g', label: T('To go', 'Te gaan'), value: goal } : { key: 'b', label: T('Best', 'Record'), value: best || '–' },
      ]);
      root.appendChild(bar);
      if (!lvl && (!ctx.locked || 'diff' in ctx.session.options)) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('diff', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const { wrap, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('tb-wrap');
      root.appendChild(h('div', { class: 'tb-hint' }, T('Left half: left ball · right half: right ball (A / L)', 'Linkerhelft: linkerbal · rechterhelft: rechterbal (A / L)')));

      /* ---------- state ---------- */
      const balls = [{ lane: 0, x: LANES[0], sq: 0 }, { lane: 3, x: LANES[3], sq: 0 }];
      const objs = [];
      const halves = [{ next: 140 }, { next: 260 }];
      let state = 'ready', t = 0, playT = 0, dist = 0, v = LV ? LV.v0 : D.v0, score = 0, lives = lives0, missed = 0, hits = 0;
      let streak = 0, bestStreak = 0, endT = 0, hurtT = 0, flashSide = -1, flashT = 0;
      const pops = [];
      let auto = true; // tests switch the spawning off

      function speed() {
        if (LV) return (LV.v0 + (LV.vmax - LV.v0) * Math.min(1, score / Math.max(1, goal))) * ctx.tune('speed');
        return Math.min(620, (D.v0 + playT * D.acc * ctx.tune('ramp')) * ctx.tune('speed'));
      }
      function spawn(side) {
        const sq = rnd() < (LV ? LV.sq : ctx.tune('squares'));
        const lane = side * 2 + (rnd() < 0.5 ? 0 : 1);
        objs.push({ side, lane, x: LANES[lane], y: -30, kind: sq ? 's' : 'c', done: false });
        // the next object on this side comes at least far enough behind to switch lanes in time
        const min = Math.max(120, v * 0.45) * ctx.tune('space');
        halves[side].next = dist + min * (1 + rnd() * 1.1);
      }
      function switchBall(side) {
        if (state === 'ready' || state === 'paused') { start(); return; }
        if (state !== 'play') return;
        const b = balls[side];
        b.lane = b.lane === side * 2 ? side * 2 + 1 : side * 2;
        b.sq = 0.18;
        ctx.tone(side ? 660 : 520, 0.04, 'triangle', 0.03);
        ctx.tutorialStep('switch');
      }
      function hurt(side, why) {
        lives--; hurtT = 0.5; flashSide = side; flashT = 0.5;
        if (lives0 > 1) bar.set('l', Math.max(0, lives));
        ctx.sfx.bad(); ctx.vibrate([30, 40, 30]);
        pops.push({ x: side ? W * 0.75 : W * 0.25, y: BY - 50, text: why, life: 1, col: '#F07A72' });
        if (lives <= 0) { state = 'dead'; endT = 0; }
      }
      function step(dt) {
        playT += dt;
        v = speed();
        dist += v * dt;
        if (auto) for (let s = 0; s < 2; s++) if (dist >= halves[s].next) spawn(s);
        for (const o of objs) o.y += v * dt;
        for (const o of objs) {
          if (o.done) continue;
          const b = balls[o.side];
          if (Math.abs(o.y - BY) < R + OR - 6 && Math.abs(o.x - b.x) < R + OR - 8) {
            o.done = true;
            if (o.kind === 'c') {
              score++; streak++; bestStreak = Math.max(bestStreak, streak);
              o.got = 0.25;
              bar.set('s', score);
              if (lvl) bar.set('g', Math.max(0, goal - score)); else if (score > best && best) bar.set('b', score);
              ctx.tone(o.side ? 990 : 880, 0.05, 'sine', 0.04);
            } else {
              hits++; o.hit = true;
              hurt(o.side, T('Bump!', 'Bots!'));
              if (state !== 'play') return;
            }
          } else if (o.y > BY + R + OR) {
            o.done = true;
            if (o.kind === 'c') {
              missed++; streak = 0;
              if (lives0 <= 1) bar.set('m', missed);
              if (LV && LV.strict) { hurt(o.side, T('Missed!', 'Gemist!')); if (state !== 'play') return; }
            }
          }
        }
        while (objs.length && objs[0].y > H + 40) objs.shift();
        if (lvl && score >= goal) { state = 'won'; endT = 0; ctx.sfx.win(); ctx.vibrate([20, 40, 20, 40, 60]); }
      }
      function finish() {
        state = 'over';
        const data = { missed, hits, streak: bestStreak, time: Math.round(playT) };
        const stats = [['Score', score], [T('Missed', 'Gemist'), missed], [T('Best streak', 'Langste reeks'), bestStreak]];
        if (lvl) {
          const won = score >= goal;
          return ctx.finish({
            win: won, score, data, stats,
            title: won ? T('All collected', 'Alles gepakt') : T('Out of lives', 'Geen levens meer'),
            text: won ? (hits + missed ? T(`${hits} ${hits === 1 ? 'bump' : 'bumps'} and ${missed} missed.`, `${hits} keer gebotst en ${missed} gemist.`) : T('Not a single bump or miss.', 'Geen enkele botsing of misser.')) : T(`${goal - score} more to go.`, `Nog ${goal - score} te gaan.`),
          });
        }
        ctx.setBest('score', score, 'max');
        ctx.finish({
          win: score > 0, score, data, stats,
          title: score > best && best ? T('New best', 'Nieuw record') : T('Bump!', 'Bots!'),
          text: T(`You collected ${score} ${score === 1 ? 'circle' : 'circles'}.`, `Je pakte ${score} ${score === 1 ? 'rondje' : 'rondjes'}.`),
        });
      }

      /* ---------- start, pause, input ---------- */
      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(T('Tap to start', 'Tik om te beginnen'), LV ? ctx.session.goal || '' : T('Left thumb for the left ball, right thumb for the right ball. Circles yes, squares no!', 'Linkerduim voor de linkerbal, rechterduim voor de rechterbal. Rondjes wel, vierkanten niet!'));
      function start() { if (state === 'ready' || state === 'paused') { state = 'play'; ov.remove(); } }
      function pause() { if (state === 'play') { state = 'paused'; showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); } }
      ctx.on(wrap, 'pointerdown', (e) => { e.preventDefault(); switchBall(pt(e).x < W / 2 ? 0 : 1); });
      const b = ctx.input.buttons({ l: ['a', 'ArrowLeft'], r: ['l', 'ArrowRight'], go: [' ', 'p'] });
      ctx.on(document, 'visibilitychange', () => { if (document.hidden) pause(); });

      /* for tests: the balls, the objects and the rules */
      wrap.tb = { set auto(v) { auto = v; }, balls, objs, LANES, BY, get state() { return state; }, get score() { return score; }, get lives() { return lives; }, get missed() { return missed; }, switchBall, start, step, spawn, halves };

      ctx.loop((dt) => {
        t += dt;
        if (b.pressed('go')) { if (state === 'play') pause(); else start(); }
        if (b.pressed('l')) switchBall(0);
        if (b.pressed('r')) switchBall(1);
        if (state === 'play' && document.querySelector('.modal-bg')) pause();
        if (state === 'play') step(dt);
        else if (state === 'dead' || state === 'won') { endT += dt; if (endT > 1) finish(); }
        for (const bl of balls) { bl.x += (LANES[bl.lane] - bl.x) * Math.min(1, dt * 20); bl.sq = Math.max(0, bl.sq - dt); }
        for (const o of objs) if (o.got > 0) o.got -= dt;
        for (const p of pops) { p.life -= dt * 1.2; p.y -= dt * 40; }
        while (pops.length && pops[0].life <= 0) pops.shift();
        hurtT = Math.max(0, hurtT - dt); flashT = Math.max(0, flashT - dt);
        draw();
      });

      /* ---------- drawing ---------- */
      function draw() {
        for (let s = 0; s < 2; s++) {
          g.fillStyle = SIDE[s].tint; g.fillRect(s * W / 2, 0, W / 2, H);
          if (flashSide === s && flashT > 0) { g.fillStyle = `rgba(214, 69, 61, ${flashT * 0.5})`; g.fillRect(s * W / 2, 0, W / 2, H); }
        }
        // lane stripes, scrolling with the road
        const off = calm ? 0 : dist % 48;
        g.fillStyle = 'rgba(255, 255, 255, .14)';
        for (const x of [90, 270]) for (let y = -48 + off; y < H; y += 48) g.fillRect(x - 2, y, 4, 24);
        g.fillStyle = 'rgba(255, 255, 255, .06)';
        for (const x of LANES) g.fillRect(x - 1, 0, 2, H);
        g.fillStyle = INK; g.fillRect(W / 2 - 3, 0, 6, H);
        g.fillStyle = 'rgba(255, 255, 255, .25)'; g.fillRect(W / 2 - 1, 0, 2, H);
        for (const o of objs) {
          if (o.got !== undefined && o.got <= 0 && o.kind === 'c') continue;
          if (o.kind === 'c') {
            if (o.got > 0) { const k = 1 + (0.25 - o.got) * 4; g.save(); g.globalAlpha = o.got * 4; g.translate(o.x, o.y); g.scale(k, k); g.translate(-o.x, -o.y); drawCircle(g, o.x, o.y, o.side, t); g.restore(); }
            else drawCircle(g, o.x, o.y, o.side, t);
          } else drawSquare(g, o.x, o.y, o.side);
        }
        for (let s = 0; s < 2; s++) {
          const bl = balls[s];
          const shake = !calm && hurtT > 0 && flashSide === s ? Math.sin(t * 60) * 3 : 0;
          drawBall(g, bl.x + shake, BY, s, bl.sq);
        }
        for (const p of pops) {
          g.save(); g.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
          g.font = '800 18px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
          g.lineWidth = 5; g.strokeStyle = INK; g.strokeText(p.text, p.x, p.y); g.fillStyle = p.col; g.fillText(p.text, p.x, p.y);
          g.restore();
        }
        if (state !== 'ready') {
          g.font = '800 40px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
          g.lineWidth = 6; g.strokeStyle = INK; g.strokeText(String(score), W / 2, 56);
          g.fillStyle = '#FBF6EA'; g.fillText(String(score), W / 2, 56);
        }
        if (lives0 > 1) {
          for (let i = 0; i < lives0; i++) {
            const x = W - 20 - i * 20, y = 22, on = i < lives;
            g.fillStyle = on ? '#F07A72' : 'rgba(255, 255, 255, .15)'; g.strokeStyle = INK; g.lineWidth = 1.5;
            g.beginPath(); g.moveTo(x, y + 6); g.bezierCurveTo(x - 9, y - 1, x - 5, y - 9, x, y - 4); g.bezierCurveTo(x + 5, y - 9, x + 9, y - 1, x, y + 6); g.fill(); g.stroke();
          }
        }
      }
      draw();
    },
  });
})(window.App);
