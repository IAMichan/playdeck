/* Lava Dash: a ball rolls forward by itself over a road of floating stone tiles above a sea of lava, seen from above.
   Drag (or hold left and right) to steer from tile to tile, tap to jump over gaps. Moving rafts, crumbling tiles and
   yellow boost pads come and go; gems are worth points.
   The road is built ahead of the ball with the seeded rng, segment by segment, around a safe lane that always goes on:
   it shifts one lane at a time over two rows where both lanes have a tile, a gap is at most two rows (a jump clears
   2.2 rows at the shortest jump length in the Sandbox) and a raft has a full row before and after it. */
(function (App) {
  'use strict';
  const T = App.T;
  const W = 360, H = 540, K = '#231F2A';
  const TS = 60, LANES = 5, X0 = (W - TS * LANES) / 2, BALLY = 420, BR = 15;
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'speed', name: T('Start speed', 'Beginsnelheid'), min: 170, max: 400, step: 10, def: 250, fmt: pct(250) },
    { key: 'ramp', name: T('Speed-up', 'Versnelling'), desc: T('How much faster you roll every 100 m.', 'Hoeveel sneller je elke 100 m rolt.'), min: 0, max: 60, step: 2, def: 24, fmt: pct(24) },
    { key: 'jump', name: T('Jump length', 'Spronglengte'), desc: T('How many tiles a jump carries you.', 'Hoeveel tegels een sprong je meeneemt.'), min: 2.2, max: 3.6, step: 0.1, def: 2.7, fmt: (v) => String(v).replace('.', App.lang === 'nl' ? ',' : '.') },
    { key: 'extra', name: T('Extra tiles', 'Extra tegels'), desc: T('How many tiles lie beside the safe way.', 'Hoeveel tegels er naast de veilige weg liggen.'), min: 0, max: 2, step: 0.1, def: 1, fmt: pct(1) },
    { key: 'sens', name: T('Steering', 'Sturen'), desc: T('How far the ball moves when you drag.', 'Hoe ver de bal beweegt als je sleept.'), min: 0.6, max: 2, step: 0.05, def: 1.2, feel: true, fmt: pct(1.2) },
  ];

  /* 30 levels in three worlds, then endless. dist in metres (one tile row is a metre), v the speed, mv rafts,
     cr crumbling tiles, zz narrow zigzags, g2 two-row gaps. Stars by the gems you catch. */
  function ldLevel(n) {
    let o;
    if (n <= 30) {
      const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
      o = { dist: 60 + i * 10 + w * 40, v: 220 + w * 35 + i * 4, mv: n >= 6 ? 1 : 0, cr: n >= 11 ? 1 : 0, zz: n >= 16 ? 1 : 0, g2: n >= 21 ? 1 : 0 };
    } else {
      const k = n - 30;
      o = { dist: Math.round(App.levels.grow(k, 200, 420, 30) / 10) * 10, v: Math.round(App.levels.grow(k, 330, 440, 30)), mv: 1, cr: 1, zz: 1, g2: 1 };
    }
    const parts = [T('Roll ' + o.dist + ' m', 'Rol ' + o.dist + ' m')];
    if (n === 6) parts.push(T('rafts', 'vlotten'));
    else if (n === 11) parts.push(T('crumbling tiles', 'brokkelige tegels'));
    else if (n === 16) parts.push(T('zigzags', 'zigzags'));
    else if (n === 21) parts.push(T('wide gaps', 'brede gaten'));
    return {
      options: o,
      goal: parts.join(' · '),
      stars: (r) => { if (!r.win) return 0; const d = r.data || {}, m = d.gemsMax || 1; return d.gems >= m * 0.8 ? 3 : d.gems >= m * 0.4 ? 2 : 1; },
      starsText: T('Stars: 3★ for 80% of the gems · 2★ for 40%', 'Sterren: 3★ voor 80% van de edelstenen · 2★ voor 40%'),
    };
  }

  const css = `
  .ld-wrap { max-width: min(440px, calc((100vh - 300px) * ${W} / ${H} + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px;
    background: var(--p-red); box-shadow: 0 4px 0 var(--ld-sh); --ld-sh: var(--ill-shadow); cursor: pointer; user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .ld-wrap { --ld-sh: rgba(0, 0, 0, .6); }
  .ld-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .ld-wrap .overlay { inset: 8px; border-radius: 10px; background: rgba(35, 31, 42, .25); backdrop-filter: none; }
  .ld-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; max-width: 84%; }
  .ld-wrap .overlay p { color: #5b5560; }
  .ld-hint { font-size: 13px; color: var(--muted); text-align: center; max-width: 440px; }
  `;

  const ART = '<g stroke-linejoin="round" stroke-linecap="round">' +
    '<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" stroke="#231F2A" stroke-width="2"/>' +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)" stroke="none"/>' +
    '<path d="M3 33c5-3 9 2 14 0s9-4 14-1 9 2 14-1v8a7 7 0 0 1-7 7H10a7 7 0 0 1-7-7z" fill="#EE8E33" stroke="none"/>' +
    '<circle cx="11" cy="40" r="1.6" fill="#F2C641" stroke="none"/><circle cx="37" cy="41" r="1.3" fill="#F2C641" stroke="none"/>' +
    '<rect x="6" y="27.5" width="15" height="8" rx="2" fill="#7E7468" stroke="none"/><rect x="6" y="24" width="15" height="9" rx="2" fill="#C9C0B2" stroke="#231F2A" stroke-width="2"/>' +
    '<rect x="27" y="27.5" width="15" height="8" rx="2" fill="#7E7468" stroke="none"/><rect x="27" y="24" width="15" height="9" rx="2" fill="#C9C0B2" stroke="#231F2A" stroke-width="2"/>' +
    '<ellipse cx="24" cy="23" rx="9" ry="2.4" fill="rgba(35,31,42,.3)" stroke="none"/>' +
    '<circle cx="24" cy="14" r="8.5" fill="#3A78C9" stroke="#231F2A" stroke-width="2"/>' +
    '<path d="M16.5 12.5c4 2.4 11 2.4 15 0" fill="none" stroke="#FBF6EA" stroke-width="2.4"/>' +
    '<path d="M19.5 9a6 6 0 0 1 4-2.4" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1.8"/>' +
    '<path d="M9 8l3-1M7 13l3.5 0M10 18l2.5-1" stroke="#FBF6EA" stroke-width="1.6"/></g>';

  App.register({
    id: 'lava-dash',
    name: T('Lava Dash', 'Lavarace'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-16',
    badge: T('New', 'Nieuw'),
    desc: T('Steer a rolling ball over floating stone tiles, jump the gaps and never touch the lava.', 'Stuur een rollende bal over zwevende stenen tegels, spring over de gaten en raak nooit de lava.'),
    tags: 'lava ball bal roll rollen tiles tegels jump springen runner endless steer sturen platform',
    icon: '<circle cx="12" cy="8" r="4"/><path d="M3 15h7v3H3zM14 15h7v3h-7zM2 21c3-1.5 5 1 8 0s5-1.5 8 0 3 0 4-.5"/>',
    art: ART,
    score: { unit: 'points', better: 'max' },
    daily: true,
    css,
    tune: TUNE,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + v : null; },
    controls: [
      { keys: ['Left', 'Right', 'A', 'D'], pad: 'dpad', touch: T('Drag left and right', 'Sleep naar links en rechts'), do: T('Steer', 'Sturen') },
      { keys: ['Space', 'Up', 'W'], pad: 'A', touch: T('Tap', 'Tik'), do: T('Jump', 'Springen') },
    ],
    help: T(`<p>Your ball rolls forward by itself over stone tiles floating on a sea of lava. <b>Drag</b> left and right to steer (or use the arrow keys) and <b>tap</b> to jump (or press space).</p>
      <ul><li>Roll off the tiles and you fall into the lava: game over.</li><li><b>Jump</b> over the gaps. A jump carries you almost three tiles, so jump on the last tile before the gap.</li><li><b>Rafts</b> slide from side to side and carry you along. Wait for one to come under you.</li><li><b>Cracked tiles</b> crumble just after you roll over them, and yellow <b>boost pads</b> give you a burst of speed and 5 points.</li><li>Every metre is a point and every gem 10. The further you roll, the faster it goes.</li></ul>
      <p>In the <b>levels</b> you roll a set distance; catch the gems for stars.</p>`,
    `<p>Je bal rolt vanzelf vooruit over stenen tegels die op een zee van lava drijven. <b>Sleep</b> naar links en rechts om te sturen (of gebruik de pijltjes) en <b>tik</b> om te springen (of druk op spatie).</p>
      <ul><li>Rol je van de tegels af, dan val je in de lava: game over.</li><li><b>Spring</b> over de gaten. Een sprong brengt je bijna drie tegels verder, dus spring op de laatste tegel voor het gat.</li><li><b>Vlotten</b> schuiven heen en weer en nemen je mee. Wacht tot er een onder je komt.</li><li><b>Gebarsten tegels</b> brokkelen af vlak nadat je eroverheen rolt, en gele <b>boostpads</b> geven je even extra vaart en 5 punten.</li><li>Elke meter is een punt en elke edelsteen 10. Hoe verder je rolt, hoe sneller het gaat.</li></ul>
      <p>In de <b>levels</b> rol je een vaste afstand; vang de edelstenen voor sterren.</p>`),
    tutorial: {
      seed: 11,
      steps: [
        { target: '.ld-wrap canvas', text: T('Your ball rolls by itself. Tap to start.', 'Je bal rolt vanzelf. Tik om te beginnen.'), waitFor: 'start' },
        { target: '.ld-wrap canvas', text: T('Drag left and right to stay on the tiles.', 'Sleep naar links en rechts om op de tegels te blijven.'), waitFor: 'steer' },
        { target: '.ld-wrap canvas', text: T('Tap to jump over a gap. Never touch the lava!', 'Tik om over een gat te springen. Raak nooit de lava!'), waitFor: 'jump' },
      ],
    },
    levels: {
      count: 30,
      get: ldLevel,
      endless: (k, n) => ldLevel(n),
      worlds: [[T('Ember Path', 'Gloedpad'), 1], [T('Crumbling Bridge', 'Brokkelbrug'), 11], [T('Magma Run', 'Magmarace'), 21]],
    },
    achievements: [
      { id: 'm300', name: T('Hot feet', 'Hete voeten'), desc: T('Roll 300 m in one go.', 'Rol 300 m in één keer.'), icon: 'flag', test: (e) => !!(e.data && e.data.dist >= 300) },
      { id: 'm1000', name: T('Fireproof', 'Vuurvast'), desc: T('Roll 1,000 m in one go.', 'Rol 1.000 m in één keer.'), icon: 'crown', test: (e) => !!(e.data && e.data.dist >= 1000) },
      { id: 'gems', name: T('Gem hunter', 'Edelsteenjager'), desc: T('Catch 40 gems in one run.', 'Vang 40 edelstenen in één run.'), icon: 'starFill', test: (e) => !!(e.data && e.data.gems >= 40) },
      { id: 'nojump', name: T('Feet on the ground', 'Met beide benen'), desc: T('Roll 150 m without jumping.', 'Rol 150 m zonder te springen.'), icon: 'bolt', test: (e) => !!(e.data && e.data.dist >= 150 && !e.data.jumps) },
    ],

    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const LO = lvl ? Object.assign(ldLevel(ctx.session.level || 1).options, ctx.session.options || {}) : null;
      const target = lvl ? +LO.dist : 0;
      const best = lvl ? 0 : ctx.best('score') || 0;
      const items = [{ key: 's', label: T('Points', 'Punten'), value: 0, hl: true }, { key: 'd', label: T('Distance', 'Afstand'), value: '0 m' }, { key: 'g', label: T('Gems', 'Edelstenen'), value: 0 }];
      if (lvl) items.push({ key: 't', label: T('Goal', 'Doel'), value: target + ' m' });
      else items.push({ key: 'b', label: T('Best', 'Record'), value: best || '–' });
      const bar = ctx.bar(items);
      root.appendChild(bar);
      const { wrap, cv, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('ld-wrap');
      cv.setAttribute('aria-label', T('The tiles over the lava. Drag to steer, tap to jump.', 'De tegels boven de lava. Sleep om te sturen, tik om te springen.'));
      const touch = matchMedia('(pointer: coarse)').matches;
      root.appendChild(h('div', { class: 'ld-hint' }, touch
        ? T('Drag to steer · tap to jump', 'Sleep om te sturen · tik om te springen')
        : T('Arrows or A/D to steer · space to jump · or drag and click', 'Pijltjes of A/D om te sturen · spatie om te springen · of sleep en klik')));
      const calm = App.reducedMotion();
      const fx = App.makeRng(ctx.rng.int(2 ** 30));

      /* ---------- the road: rows of five cells, rafts, all ahead of the ball ---------- */
      // cell: 0 lava, 1 stone, 2 boost, 3 crumbling
      const rows = [], gems = new Map(), movers = [], crumble = new Map();
      let genR = 0, lane = 2, gemsMax = 0;
      const rowAt = (r) => rows[r] || (rows[r] = [0, 0, 0, 0, 0]);
      const put = (r, l, v) => { if (l >= 0 && l < LANES) { const row = rowAt(r); if (!row[l] || v === 1) row[l] = row[l] || v; if (v > 1) row[l] = v; } };
      const gemAt = (r, l) => { if (!gems.has(r * 8 + l)) { gems.set(r * 8 + l, { r, l, got: false, t: fx.next() * 6 }); if (!lvl || r < target) gemsMax++; } };
      function hard() { return lvl ? Math.min(1, (+LO.v - 220) / 200) : Math.min(1, genR / 700); }
      function feat(k) { return lvl ? +LO[k] === 1 : k === 'mv' ? genR > 60 : k === 'cr' ? genR > 140 : k === 'zz' ? genR > 220 : genR > 320; }
      function extras(r, p) { const q = p * ctx.tune('extra'); for (let l = 0; l < LANES; l++) if (l !== lane && ctx.rng.next() < q) put(r, l, 1); }
      function path(len, opt) {
        const hd = hard(), every = opt.zig ? 3 : 3 + ctx.rand(3);
        for (let i = 0; i < len; i++) {
          const r = genR + i;
          put(r, lane, opt.crumble && i > 0 && i < len - 1 ? 3 : 1);
          if (!opt.zig) extras(r, Math.max(0.08, 0.42 - hd * 0.3));
          if (i > 0 && i % every === 0 && i < len - 2) {
            const nl = lane === 0 ? 1 : lane === LANES - 1 ? LANES - 2 : lane + (ctx.rng.next() < 0.5 ? -1 : 1);
            put(r, nl, 1); put(r + 1, nl, 1); put(r + 1, lane, 1);
            lane = nl;
          }
          if (ctx.rng.next() < 0.22) gemAt(r, lane);
        }
        if (opt.boost) { const r = genR + 2 + ctx.rand(Math.max(1, len - 4)); rowAt(r)[lane] = rowAt(r)[lane] === 1 ? 2 : rowAt(r)[lane]; }
        genR += len;
      }
      function gap() {
        const wide = feat('g2') && ctx.rng.next() < 0.5 ? 2 : 1;
        for (let i = 0; i < 2; i++) for (let l = lane - 1; l <= lane + 1; l++) put(genR + i, l, 1);
        genR += 2;
        for (let i = 0; i < wide; i++) { rowAt(genR + i); if (ctx.rng.next() < 0.6) gemAt(genR + i, lane); }
        genR += wide;
        for (let i = 0; i < 2; i++) for (let l = lane - 1; l <= lane + 1; l++) put(genR + i, l, 1);
        genR += 2;
      }
      function raft() {
        const hd = hard(), len = 3 + ctx.rand(3);
        for (let l = 0; l < LANES; l++) put(genR, l, 1);
        movers.push({ r0: genR + 1, r1: genR + len, w: TS * 2, amp: TS * 1.5, ph: ctx.rng.next() * 6.28, sp: 1.2 + hd * 0.9 + ctx.rng.next() * 0.4 });
        for (let i = 1; i <= len; i++) { rowAt(genR + i); if (ctx.rng.next() < 0.3) gemAt(genR + i, 2); }
        genR += len + 1;
        for (let l = 0; l < LANES; l++) put(genR, l, 1);
        genR++;
        lane = 2;
      }
      function build() {
        if (genR === 0) { for (let i = 0; i < 8; i++) for (let l = 0; l < LANES; l++) put(i, l, 1); genR = 8; return; }
        const kinds = [['path', 3], ['gap', 2.2]];
        if (feat('mv')) kinds.push(['raft', 1.3]);
        if (feat('cr')) kinds.push(['crumble', 1.2]);
        if (feat('zz')) kinds.push(['zig', 1.2]);
        let sum = 0; for (const k of kinds) sum += k[1];
        let x = ctx.rng.next() * sum, kind = 'path';
        for (const k of kinds) { x -= k[1]; if (x <= 0) { kind = k[0]; break; } }
        if (kind === 'gap') gap();
        else if (kind === 'raft') raft();
        else path(6 + ctx.rand(6), { crumble: kind === 'crumble', zig: kind === 'zig', boost: kind === 'path' && ctx.rng.next() < 0.5 });
      }
      const ahead = () => Math.ceil(BALLY / TS) + 4;
      while (genR < ahead() + 4) build();

      /* ---------- the ball ---------- */
      let state = 'ready', d = TS * 1.5, x = W / 2, t = 0, z = 0, jumpAt = -1, jumps = 0, gemsGot = 0, boosts = 0, boostT = 0, coyote = 0, fallT = 0, best0 = best;
      let steer = 0, lastS = -1, over = false;
      const rowsDone = () => Math.max(0, Math.floor(d / TS) - 1);
      const score = () => rowsDone() + gemsGot * 10 + boosts * 5;
      const speed = () => (lvl ? +LO.v : Math.min(560, ctx.tune('speed') + (rowsDone() / 100) * ctx.tune('ramp'))) * (boostT > 0 ? 1.45 : 1);
      const moverX = (m) => W / 2 + m.amp * Math.sin(m.ph + t * m.sp);

      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(T('Tap to roll', 'Tik om te rollen'), lvl ? ctx.session.goal || '' : T('Stay on the stones', 'Blijf op de stenen'));
      function start() { if (state !== 'ready' && state !== 'paused') return; state = 'play'; ov.remove(); ctx.sfx.tap(); ctx.tutorialStep('start'); }
      function jump() {
        if (state !== 'play' || jumpAt >= 0 || fallT > 0) return;
        jumpAt = d; jumps++;
        ctx.tone(480, 0.08, 'triangle', 0.05); ctx.tone(720, 0.06, 'triangle', 0.03);
        ctx.tutorialStep('jump');
      }

      /* what is under the ball: a raft, a tile, or lava */
      function under(px, q) {
        const r = Math.floor(q / TS);
        for (const m of movers) if (r >= m.r0 && r <= m.r1 && Math.abs(px - moverX(m)) <= m.w / 2 + 4) return { k: 'm', m };
        const row = rows[r];
        if (!row) return null;
        for (const dx of [0, -7, 7]) {
          const l = Math.floor((px + dx - X0) / TS);
          if (l < 0 || l >= LANES || !row[l]) continue;
          const c = crumble.get(r * 8 + l);
          if (c != null && c > 0.45) continue;
          return { k: row[l], r, l };
        }
        return null;
      }

      /* ---------- input: drag to steer, tap to jump ---------- */
      let drag = null;
      ctx.on(cv, 'pointerdown', (e) => {
        e.preventDefault();
        if (state === 'ready' || state === 'paused') { start(); return; }
        try { cv.setPointerCapture(e.pointerId); } catch (_e) { /* not supported */ }
        const p = pt(e);
        drag = { id: e.pointerId, x0: p.x, bx: x, t0: performance.now(), moved: 0 };
      });
      ctx.on(cv, 'pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id || state !== 'play') return;
        const p = pt(e), dx = p.x - drag.x0;
        drag.moved = Math.max(drag.moved, Math.abs(dx));
        if (fallT > 0) return;
        x = Math.max(X0 - 20, Math.min(W - X0 + 20, drag.bx + dx * ctx.tune('sens')));
        if (drag.moved > 14) ctx.tutorialStep('steer');
      });
      const up = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        if (e.type === 'pointerup' && drag.moved < 12 && performance.now() - drag.t0 < 320) jump();
        drag = null;
      };
      ctx.on(cv, 'pointerup', up);
      ctx.on(cv, 'pointercancel', up);
      ctx.on(ov, 'pointerdown', (e) => { e.preventDefault(); start(); });
      const keys = ctx.input ? ctx.input.buttons({ left: ['ArrowLeft', 'a'], right: ['ArrowRight', 'd'], jump: [' ', 'ArrowUp', 'w', 'Enter'] }) : null;
      ctx.on(document, 'visibilitychange', () => { if (document.hidden && state === 'play') { state = 'paused'; drag = null; showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); } });

      /* ---------- the end ---------- */
      function endGame(win) {
        if (over) return;
        over = true; state = win ? 'won' : 'dead';
        const sc = score(), data = { dist: rowsDone(), gems: gemsGot, gemsMax, jumps, boosts };
        if (!lvl) ctx.setBest('score', sc, 'max');
        if (win) { ctx.sfx.good(); ctx.vibrate(20); }
        ctx.timeout(() => ctx.finish({
          win: lvl ? win : sc > 0 ? true : undefined, score: sc, data,
          title: lvl ? (win ? T('Goal reached', 'Doel gehaald') : T('Into the lava', 'In de lava')) : sc > best0 && best0 ? T('New best', 'Nieuw record') : T('Into the lava', 'In de lava'),
          text: lvl && !win ? T('You got to ' + rowsDone() + ' of ' + target + ' m.', 'Je kwam tot ' + rowsDone() + ' van de ' + target + ' m.')
            : T(rowsDone() + ' m and ' + gemsGot + (gemsGot === 1 ? ' gem.' : ' gems.'), rowsDone() + ' m en ' + gemsGot + (gemsGot === 1 ? ' edelsteen.' : ' edelstenen.')),
          stats: [[T('Distance', 'Afstand'), rowsDone() + ' m'], [T('Gems', 'Edelstenen'), lvl ? gemsGot + '/' + gemsMax : gemsGot], [T('Points', 'Punten'), sc]],
        }), win ? 700 : 900);
      }

      const pops = [], sparks = [];
      ctx.loop((dt) => {
        dt = Math.min(dt, 1 / 30);
        t += dt;
        if (keys) {
          if (keys.pressed('jump')) { if (state === 'ready' || state === 'paused') start(); else jump(); }
          steer = (keys.held('right') ? 1 : 0) - (keys.held('left') ? 1 : 0);
        }
        if (state === 'play') {
          const v = speed();
          const prevD = d;
          d += v * dt;
          if (steer && fallT <= 0) { x = Math.max(X0 - 20, Math.min(W - X0 + 20, x + steer * Math.max(300, v * 1.35) * dt)); ctx.tutorialStep('steer'); }
          boostT = Math.max(0, boostT - dt);
          // the jump: an arc over a fixed distance, so it clears the same gap at every speed
          const JL = ctx.tune('jump') * TS;
          if (jumpAt >= 0) { const k = (d - jumpAt) / JL; if (k >= 1) { jumpAt = -1; z = 0; ctx.tone(160, 0.05, 'sine', 0.04); } else z = Math.sin(k * Math.PI) * 46; }
          if (fallT > 0) {
            fallT += dt;
            if (fallT > 0.7) endGame(false);
          } else if (jumpAt < 0) {
            const u = under(x, d);
            if (!u) { coyote += dt; if (coyote > 0.07) { fallT = 0.001; ctx.sfx.bad(); ctx.vibrate([30, 30, 60]); if (!calm) for (let i = 0; i < 14; i++) sparks.push({ x, y: BALLY, vx: (fx.next() - 0.5) * 200, vy: -fx.next() * 260, life: 0.8 }); } }
            else {
              coyote = 0;
              if (u.k === 'm') {
                // carried along by the raft
                const m = u.m, x1 = moverX(m), x0 = W / 2 + m.amp * Math.sin(m.ph + (t - dt) * m.sp);
                x += x1 - x0;
              } else if (u.k === 2 && boostT < 1) { if (boostT <= 0) { boosts++; pops.push({ x, y: BALLY - 30, text: '+5', t: 0.8, col: '#F2C641' }); ctx.tone(900, 0.1, 'sawtooth', 0.03); } boostT = 1.2; }
              else if (u.k === 3) { const key = u.r * 8 + u.l; if (!crumble.has(key)) { crumble.set(key, 0.001); ctx.tone(110, 0.08, 'square', 0.02); } }
            }
          }
          // gems: caught on the ground or in the air
          const r = Math.floor(d / TS);
          for (let rr = Math.floor(prevD / TS); rr <= r; rr++) for (let l = 0; l < LANES; l++) {
            const gm = gems.get(rr * 8 + l);
            if (!gm || gm.got) continue;
            const gx = X0 + l * TS + TS / 2, gy = rr * TS + TS / 2;
            if (Math.abs(gx - x) < 26 && Math.abs(gy - d) < 26) {
              gm.got = true; gemsGot++;
              pops.push({ x: gx, y: BALLY - 30 - z, text: '+10', t: 0.8, col: '#9FE3F2' });
              ctx.tone(1200 + (gemsGot % 4) * 120, 0.07, 'sine', 0.04);
            }
          }
          for (const [k, c] of crumble) if (c > 0) crumble.set(k, c + dt);
          while (genR < r + ahead() + 6) build();
          if (score() !== lastS) {
            lastS = score(); bar.set('s', lastS); bar.set('d', rowsDone() + ' m'); bar.set('g', gemsGot); ctx.live(lastS);
            if (!lvl && best0 && lastS > best0) bar.set('b', lastS);
          }
          if (lvl && rowsDone() >= target && fallT <= 0) endGame(true);
        } else if (state === 'dead' && fallT > 0) fallT += dt;
        for (const s of sparks) { s.vy += 700 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; }
        for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].life <= 0) sparks.splice(i, 1);
        for (const q of pops) q.t -= dt;
        for (let i = pops.length - 1; i >= 0; i--) if (pops[i].t <= 0) pops.splice(i, 1);
        draw();
      });

      /* ---------- drawing ---------- */
      const outlined = (text, cx, cy, size, fill) => { g.font = '800 ' + size + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = Math.max(4, size / 7); g.strokeStyle = K; g.strokeText(text, cx, cy); g.fillStyle = fill; g.fillText(text, cx, cy); };
      let sd = 4242;
      const lcg = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      const blobs = Array.from({ length: 22 }, () => ({ x: lcg() * W, y: lcg() * 900, r: 18 + lcg() * 40, p: lcg() * 6 }));
      const bubbles = Array.from({ length: 16 }, () => ({ x: lcg() * W, y: lcg() * 900, p: lcg() * 6, s: 0.6 + lcg() * 0.8 }));
      const sy = (q) => BALLY - (q - d); // world distance → screen y
      function lava() {
        g.fillStyle = '#E2572B'; g.fillRect(0, 0, W, H);
        const off = d % 900;
        g.fillStyle = '#C2401F';
        for (const b of blobs) for (const k of [0, 900]) {
          const y = b.y + off - k, wob = calm ? 0 : Math.sin(t * 1.2 + b.p) * 4;
          if (y < -60 || y > H + 60) continue;
          g.beginPath(); g.ellipse(b.x + wob, y, b.r, b.r * 0.55, 0, 0, 7); g.fill();
        }
        g.fillStyle = '#F2A33A';
        for (const b of blobs) for (const k of [0, 900]) {
          const y = b.y + off - k + 30;
          if (y < -40 || y > H + 40) continue;
          g.beginPath(); g.ellipse(b.x - b.r * 0.6, y, b.r * 0.35, b.r * 0.12, 0, 0, 7); g.fill();
        }
        for (const b of bubbles) for (const k of [0, 900]) {
          const y = b.y + off - k;
          if (y < -20 || y > H + 20) continue;
          const ph = calm ? 0.5 : (t * b.s + b.p) % 1;
          g.fillStyle = `rgba(255,214,90,${0.9 - ph * 0.8})`; g.strokeStyle = 'rgba(35,31,42,.5)'; g.lineWidth = 1.2;
          g.beginPath(); g.arc(b.x, y, 2 + ph * 6, 0, 7); g.fill(); g.stroke();
        }
      }
      function tile(px, py, k) {
        const ww = TS - 6, x0 = px + 3, y0 = py + 3, hh = TS - 6;
        const top = k === 2 ? '#F2C641' : k === 3 ? '#D8CDBB' : k === 'm' ? '#8FA3C0' : '#C9C0B2';
        const side = k === 2 ? '#B8871E' : k === 'm' ? '#55667F' : '#7E7468';
        g.fillStyle = side; g.strokeStyle = K; g.lineWidth = 2;
        g.beginPath(); g.roundRect(x0, y0 + 8, ww, hh, 6); g.fill(); g.stroke();
        g.fillStyle = top; g.beginPath(); g.roundRect(x0, y0, ww, hh, 6); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(x0 + 7, y0 + 6); g.lineTo(x0 + 18, y0 + 6); g.stroke();
        if (k === 2) {
          g.strokeStyle = K; g.lineWidth = 3; g.lineCap = 'round';
          for (const o of [10, 24]) { g.beginPath(); g.moveTo(x0 + ww / 2 - 10, y0 + o + 10); g.lineTo(x0 + ww / 2, y0 + o); g.lineTo(x0 + ww / 2 + 10, y0 + o + 10); g.stroke(); }
          g.lineCap = 'butt';
        } else if (k === 3) {
          g.strokeStyle = 'rgba(35,31,42,.6)'; g.lineWidth = 1.6;
          g.beginPath(); g.moveTo(x0 + 10, y0 + 12); g.lineTo(x0 + 24, y0 + 24); g.lineTo(x0 + 20, y0 + 40); g.moveTo(x0 + 24, y0 + 24); g.lineTo(x0 + 42, y0 + 20); g.moveTo(x0 + 30, y0 + 36); g.lineTo(x0 + 44, y0 + 44); g.stroke();
        } else if (k === 'm') {
          g.fillStyle = 'rgba(35,31,42,.45)';
          for (const ox of [8, ww - 8]) for (const oy of [8, hh - 8]) { g.beginPath(); g.arc(x0 + ox, y0 + oy, 2, 0, 7); g.fill(); }
        } else {
          g.fillStyle = 'rgba(35,31,42,.12)'; g.beginPath(); g.arc(x0 + ww * 0.65, y0 + hh * 0.6, 6, 0, 7); g.arc(x0 + ww * 0.3, y0 + hh * 0.75, 3.5, 0, 7); g.fill();
        }
      }
      function gem(gx, gy, gt) {
        const b = calm ? 0 : Math.sin(t * 4 + gt) * 2;
        g.fillStyle = 'rgba(35,31,42,.25)'; g.beginPath(); g.ellipse(gx, gy + 10, 7, 2.5, 0, 0, 7); g.fill();
        g.fillStyle = '#4FC3E8'; g.strokeStyle = K; g.lineWidth = 2;
        g.beginPath(); g.moveTo(gx, gy - 10 + b); g.lineTo(gx + 8, gy - 2 + b); g.lineTo(gx, gy + 7 + b); g.lineTo(gx - 8, gy - 2 + b); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(gx - 4, gy - 3 + b); g.lineTo(gx - 1, gy - 7 + b); g.stroke();
      }
      function draw() {
        lava();
        const rBot = Math.floor((d - (H - BALLY) - 20) / TS), rTop = rBot + Math.ceil(H / TS) + 3;
        // far rows first, so the thickness of a near tile covers the one behind it
        for (let r = rTop; r >= rBot; r--) {
          const row = rows[r];
          const y = sy((r + 1) * TS);
          if (row) for (let l = 0; l < LANES; l++) {
            if (!row[l]) continue;
            const c = crumble.get(r * 8 + l);
            if (c != null && c > 0.45) {
              const f = Math.min(1, (c - 0.45) / 0.5);
              if (f >= 1) continue;
              g.save(); g.globalAlpha = 1 - f; g.translate(X0 + l * TS + TS / 2, y + TS / 2 + f * 16); g.scale(1 - f * 0.4, 1 - f * 0.4);
              tile(-TS / 2, -TS / 2, 3); g.restore(); continue;
            }
            const sh = c != null && !calm ? Math.sin(t * 60) * 1.5 : 0;
            tile(X0 + l * TS + sh, y, row[l]);
          }
          for (const m of movers) if (r === m.r1) {
            // a raft spans its rows: draw it once, from its far end
            const mx = moverX(m), yTop = sy((m.r1 + 1) * TS), len = (m.r1 - m.r0 + 1) * TS;
            g.fillStyle = '#55667F'; g.strokeStyle = K; g.lineWidth = 2;
            g.beginPath(); g.roundRect(mx - m.w / 2 + 3, yTop + 11, m.w - 6, len - 6, 8); g.fill(); g.stroke();
            g.fillStyle = '#8FA3C0'; g.beginPath(); g.roundRect(mx - m.w / 2 + 3, yTop + 3, m.w - 6, len - 6, 8); g.fill(); g.stroke();
            g.strokeStyle = 'rgba(35,31,42,.3)'; g.lineWidth = 2;
            g.beginPath(); for (let i = 1; i < m.r1 - m.r0 + 1; i++) { g.moveTo(mx - m.w / 2 + 10, yTop + 3 + i * TS); g.lineTo(mx + m.w / 2 - 10, yTop + 3 + i * TS); } g.stroke();
            const cy = yTop + 3 + (len - 6) / 2;
            g.strokeStyle = K; g.lineWidth = 3; g.lineCap = 'round';
            g.beginPath(); g.moveTo(mx - 14, cy - 7); g.lineTo(mx - 22, cy); g.lineTo(mx - 14, cy + 7); g.moveTo(mx + 14, cy - 7); g.lineTo(mx + 22, cy); g.lineTo(mx + 14, cy + 7); g.stroke();
            g.lineCap = 'butt';
          }
        }
        for (const gm of gems.values()) {
          if (gm.got || gm.r < rBot || gm.r > rTop) continue;
          gem(X0 + gm.l * TS + TS / 2, sy(gm.r * TS + TS / 2), gm.t);
        }
        // the ball
        const sink = fallT > 0 ? Math.min(1, fallT / 0.6) : 0, rad = BR * (1 + z / 90) * (1 - sink * 0.7);
        if (sink < 1) {
          if (!sink) { g.fillStyle = 'rgba(35,31,42,.32)'; g.beginPath(); g.ellipse(x + z * 0.15, BALLY + 9, BR * (1 - z / 140), BR * 0.45, 0, 0, 7); g.fill(); }
          const by = BALLY - z;
          g.save(); g.globalAlpha = 1 - sink * 0.6;
          g.fillStyle = sink ? '#7A3A2A' : '#3A78C9'; g.strokeStyle = K; g.lineWidth = 2;
          g.beginPath(); g.arc(x, by, rad, 0, 7); g.fill();
          // a stripe that rolls
          g.save(); g.beginPath(); g.arc(x, by, rad, 0, 7); g.clip();
          const ph = ((d * 0.7) % (rad * 4)) - rad * 2;
          g.fillStyle = '#FBF6EA';
          g.fillRect(x - rad, by - ph - rad * 0.22, rad * 2, rad * 0.44);
          g.fillRect(x - rad, by - ph + rad * 2 - rad * 0.22, rad * 2, rad * 0.44);
          g.restore();
          g.beginPath(); g.arc(x, by, rad, 0, 7); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(x - rad * 0.35, by - rad * 0.4, rad * 0.25, rad * 0.16, -0.6, 0, 7); g.fill();
          g.restore();
          if (boostT > 0 && !calm) { g.strokeStyle = 'rgba(242,198,65,.8)'; g.lineWidth = 3; g.beginPath(); for (const o of [-8, 0, 8]) { g.moveTo(x + o, by + rad + 6); g.lineTo(x + o, by + rad + 20); } g.stroke(); }
        }
        for (const s of sparks) { g.fillStyle = `rgba(255,${150 + Math.round(s.life * 100)},60,${Math.min(1, s.life * 2)})`; g.beginPath(); g.arc(s.x, s.y, 3, 0, 7); g.fill(); }
        for (const q of pops) outlined(q.text, q.x, q.y - (0.8 - q.t) * 40, 16, q.col);
        if (state !== 'ready') {
          outlined(rowsDone() + ' m', W / 2, 40, 28, '#FBF6EA');
          if (lvl) {
            const pc = Math.min(1, rowsDone() / target);
            g.fillStyle = 'rgba(35,31,42,.55)'; g.fillRect(14, 54, W - 28, 8);
            g.fillStyle = '#F2C641'; g.fillRect(14, 54, (W - 28) * pc, 8);
            g.strokeStyle = K; g.lineWidth = 2; g.strokeRect(14, 54, W - 28, 8);
          }
        }
      }
      draw();

      // for tests: the road, the ball and a few levers
      wrap.ld = {
        get: () => ({ state, d, x, z, rows: rowsDone(), gems: gemsGot, falling: fallT > 0, score: score() }),
        under: (px, q) => under(px, q), rows, movers, start, jump, X0, TS, LANES,
        setX: (v) => { x = v; }, setD: (v) => { d = v; while (genR < Math.floor(d / TS) + ahead() + 6) build(); },
        ensure: (r) => { while (genR < r) build(); return genR; },
      };
    },
  });
})(window.App);
