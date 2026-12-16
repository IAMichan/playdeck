/* Zigzag: a ball rolls along a narrow path in the sky; tap to turn at the corners and pick the forks with gems. */
(function (App) {
  'use strict';
  const T = App.T;
  const css = `
  .zz-wrap { max-width: min(420px, calc((100vh - 230px) * 360 / 560 + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px; background: var(--p-teal); box-shadow: 0 4px 0 var(--zz-sh); --zz-sh: var(--ill-shadow); cursor: pointer; user-select: none; -webkit-user-select: none; touch-action: manipulation; }
  [data-theme="dark"] .zz-wrap { --zz-sh: rgba(0, 0, 0, .6); }
  .zz-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .zz-wrap .overlay { inset: 8px; border-radius: 10px; background: rgba(35, 31, 42, .25); backdrop-filter: none; }
  .zz-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; }
  .zz-wrap .overlay p { color: var(--ill-ink); opacity: .75; }
  .zz-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;
  const W = 360, H = 560, HW = 30, HH = 17, D = 22, BAND = 3, BALL_Y = H * 0.64, GEM = 2;
  /* Sandbox values (docs/game-contract.md). The path is always one tile wide with corners the ball can take at any
     speed (a turn is instant), forks only where both routes fit within the band, so every mix stays playable. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'speed', name: T('Start speed', 'Beginsnelheid'), desc: T('How fast the ball rolls at the start, in tiles a second.', 'Hoe snel de bal aan het begin rolt, in tegels per seconde.'), min: 1.5, max: 4.5, step: 0.1, def: 2.6, fmt: pct(2.6) },
    { key: 'ramp', name: T('Speed-up', 'Versnelling'), desc: T('How much faster the ball gets with every tile.', 'Hoeveel sneller de bal wordt met elke tegel.'), min: 0, max: 0.04, step: 0.002, def: 0.012, fmt: pct(0.012) },
    { key: 'top', name: T('Top speed', 'Topsnelheid'), min: 3.5, max: 9, step: 0.1, def: 6.2, fmt: pct(6.2) },
    { key: 'edge', name: T('Edge grip', 'Randgrip'), desc: T('How far over the edge the ball can roll before it falls.', 'Hoe ver de bal over de rand kan rollen voor hij valt.'), min: 0.45, max: 0.75, step: 0.01, def: 0.55, fmt: pct(0.55) },
    { key: 'fork', name: T('Distance between forks', 'Afstand tussen splitsingen'), desc: T('How often the path splits, with gems on one side.', 'Hoe vaak het pad zich splitst, met edelstenen aan één kant.'), min: 8, max: 40, step: 1, def: 16 },
    { key: 'run', name: T('Longest straight', 'Langste rechte stuk'), min: 2, max: 7, step: 1, def: 5 },
  ];

  /* 40 levels in four worlds. k: d = reach a distance, g = collect gems. sp: start speed, top: top speed, f: tiles
     between forks, r: longest straight. */
  const LV = [
    // Meadow: reach the flag
    { k: 'd', t: 40, sp: 2.2, top: 4 }, { k: 'd', t: 60, sp: 2.3, top: 4.4 }, { k: 'd', t: 80, sp: 2.4, top: 4.8 }, { k: 'd', t: 100, sp: 2.5 }, { k: 'd', t: 120 },
    { k: 'd', t: 100, r: 3 }, { k: 'd', t: 140 }, { k: 'd', t: 160, r: 4 }, { k: 'd', t: 180 }, { k: 'd', t: 200, r: 4 },
    // Gem fields: forks everywhere
    { k: 'g', t: 3, f: 12 }, { k: 'g', t: 4, f: 12 }, { k: 'g', t: 5, f: 12 }, { k: 'd', t: 150, f: 10 }, { k: 'g', t: 6, f: 12 },
    { k: 'g', t: 7, f: 12, r: 4 }, { k: 'd', t: 200, f: 10 }, { k: 'g', t: 8, f: 11 }, { k: 'g', t: 9, f: 11, r: 4 }, { k: 'g', t: 10, f: 10 },
    // Fast lane: quick starts and short straights
    { k: 'd', t: 100, sp: 3.4, top: 6.4 }, { k: 'd', t: 120, sp: 3.4, r: 3 }, { k: 'g', t: 5, sp: 3.5, f: 14 }, { k: 'd', t: 150, sp: 3.6, top: 6.8 }, { k: 'd', t: 150, sp: 3.6, r: 2 },
    { k: 'g', t: 7, sp: 3.7, f: 13 }, { k: 'd', t: 180, sp: 3.8, top: 7 }, { k: 'd', t: 180, sp: 3.8, r: 3, top: 7 }, { k: 'g', t: 9, sp: 3.9, f: 12 }, { k: 'd', t: 220, sp: 4, top: 7.2 },
    // Night run
    { k: 'd', t: 200, sp: 3.6, top: 7 }, { k: 'g', t: 8, sp: 3.8, f: 12, r: 4 }, { k: 'd', t: 240, sp: 3.8, r: 3, top: 7.2 }, { k: 'g', t: 10, sp: 4, f: 12 }, { k: 'd', t: 260, sp: 4, top: 7.4 },
    { k: 'd', t: 220, sp: 4.1, r: 2, top: 7.4 }, { k: 'g', t: 12, sp: 4.1, f: 11, r: 3 }, { k: 'd', t: 300, sp: 4.2, top: 7.6 }, { k: 'g', t: 14, sp: 4.3, f: 11 }, { k: 'd', t: 350, sp: 4.4, r: 3, top: 7.8 },
  ];
  /* Endless level k (after 40): distance and gem goals in turn, a faster start (towards 4.8 tiles a second), a higher
     top speed (towards 8.4) and shorter straights on every third level, with targets that keep rising. */
  function zzEndless(k) {
    const G = App.levels, up = (a, b) => Math.round(G.grow(k, a, b, 40));
    const kind = G.cycle(k, ['d', 'g', 'd']);
    const r1 = (v) => Math.round(v * 10) / 10;
    const L = { k: kind, t: kind === 'd' ? up(300, 600) : up(12, 24), sp: r1(G.grow(k, 4.2, 4.8, 40)), top: r1(G.grow(k, 7.6, 8.4, 40)), f: up(12, 10) };
    if (k % 3 === 0) L.r = 3;
    return L;
  }
  function zzLevel(n, k) {
    const L = k ? zzEndless(k) : LV[n - 1] || LV[0], t = L.t, f = L.f || 16;
    const d = (r) => (r && r.data) || {};
    let goal, stars, starsText;
    if (L.k === 'd') {
      goal = T('Roll ' + t + ' tiles to the flag', 'Rol ' + t + ' tegels ver tot de vlag');
      stars = (r) => { const q = d(r).gemsMax ? d(r).gems / d(r).gemsMax : 1; return q >= 0.8 ? 3 : q >= 0.5 ? 2 : 1; };
      starsText = T('Stars: 3★ with 80% of the gems · 2★ with half', 'Sterren: 3★ met 80% van de edelstenen · 2★ met de helft');
    } else {
      const a = Math.round(t * f * 1.3), b = Math.round(t * f * 1.8);
      goal = T('Collect ' + t + ' gems', 'Verzamel ' + t + ' edelstenen');
      stars = (r) => (d(r).dist <= a ? 3 : d(r).dist <= b ? 2 : 1);
      starsText = T('Stars: 3★ within ' + a + ' tiles · 2★ within ' + b, 'Sterren: 3★ binnen ' + a + ' tegels · 2★ binnen ' + b);
    }
    return { options: { goal: L.k, target: t, sp: L.sp || 2.6, top: L.top || 6.2, f, r: L.r || 5 }, goal, stars, starsText };
  }

  App.register({
    id: 'zigzag',
    name: T('Zigzag', 'Zigzag'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Tap to turn the rolling ball at every corner of a narrow path in the sky.', 'Tik om de rollende bal bij elke bocht van een smal pad in de lucht te laten draaien.'),
    tags: 'bal pad bocht tikken edelstenen ball path turn tap gems isometric reflex',
    icon: '<path d="M5 21l6-6-4-4 6-6"/><circle cx="16.5" cy="4.5" r="2.5"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="23" cy="44" rx="13" ry="2.2" fill="rgba(35,31,42,.24)"/>' +
      '<path d="M7 16v4.2l8 4.6v-4.2zM15 20.6v4.2l8-4.6V16z" fill="#3E8C86" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/><path d="M7 16L15 11.4L23 16L15 20.6z" fill="#7FCFC4" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="M15 20.6v4.2l8 4.6v-4.2zM23 25.2v4.2l8-4.6V20.6z" fill="#3E8C86" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/><path d="M15 20.6L23 16L31 20.6L23 25.2z" fill="#7FCFC4" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="M23 25.2v4.2l8 4.6v-4.2zM31 29.8v4.2l8-4.6V25.2z" fill="#3E8C86" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/><path d="M23 25.2L31 20.6L39 25.2L31 29.8z" fill="#7FCFC4" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="M15 29.8v4.2l8 4.6v-4.2zM23 34.4v4.2l8-4.6V29.8z" fill="#3E8C86" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/><path d="M15 29.8L23 25.2L31 29.8L23 34.4z" fill="#7FCFC4" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="M7 34.4v4.2l8 4.6v-4.2zM15 39v4.2l8-4.6V34.4z" fill="#3E8C86" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/><path d="M7 34.4L15 29.8L23 34.4L15 39z" fill="#7FCFC4" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="M15 5.5l-3.6 3.8 3.6 4.4 3.6-4.4z" fill="#B57EDC" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<circle cx="31" cy="19.6" r="5" fill="#F2C641" stroke="#231F2A" stroke-width="2"/><path d="M28.6 18a2.6 2.6 0 0 1 1.8-1.6" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>',
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + v : null; },
    controls: [
      { keys: ['Space', 'Enter', 'Up'], pad: 'A', touch: T('Tap', 'Tikken'), do: T('Turn the other way', 'Andere kant op') },
      { keys: 'Left', pad: 'dpad', do: T('Roll up to the left', 'Naar linksboven rollen') },
      { keys: 'Right', do: T('Roll up to the right', 'Naar rechtsboven rollen') },
    ],
    help: T(`<p>The ball rolls by itself along a narrow path in the sky. <b>Tap</b> (or press space) to make it turn the other way. Turn right at the corners: roll off the edge and you fall.</p>
      <p>Every tile you get further is worth a point. Now and then the path <b>splits</b>: one way has a <b>gem</b> for ${GEM} extra points.</p>
      <p>The ball keeps getting faster. With the arrow keys you can also choose the direction yourself: left goes up to the left, right goes up to the right.</p>
      <p><b>Easy</b>: slower and more grip at the edges. <b>Hard</b>: faster. In the <b>levels</b> you roll to a flag or collect gems.</p>`,
    `<p>De bal rolt vanzelf over een smal pad in de lucht. <b>Tik</b> (of druk op spatie) om hem de andere kant op te laten gaan. Draai op tijd bij de bochten: rol je over de rand, dan val je.</p>
      <p>Elke tegel verder is een punt waard. Af en toe <b>splitst</b> het pad: aan één kant ligt een <b>edelsteen</b> voor ${GEM} extra punten.</p>
      <p>De bal gaat steeds sneller. Met de pijltjestoetsen kies je ook zelf de richting: links gaat naar linksboven, rechts naar rechtsboven.</p>
      <p><b>Makkelijk</b>: trager en meer grip aan de randen. <b>Moeilijk</b>: sneller. In de <b>levels</b> rol je naar een vlag of verzamel je edelstenen.</p>`),
    levels: {
      count: LV.length,
      get: (n) => zzLevel(n),
      endless: (k, n) => zzLevel(n, k),
      worlds: [[T('Meadow', 'Weide'), 1], [T('Gem Fields', 'Edelsteenvelden'), 11], [T('Fast Lane', 'Snelle baan'), 21], [T('Night Run', 'Nachtrit'), 31]],
    },
    achievements: [
      { id: 'd200', name: T('Long roll', 'Lange rit'), desc: T('Roll 200 tiles in one game.', 'Rol 200 tegels ver in één potje.'), icon: 'flag', test: (e) => e.data && e.data.dist >= 200 },
      { id: 'd500', name: T('Sky road', 'Hemelweg'), desc: T('Roll 500 tiles in one game.', 'Rol 500 tegels ver in één potje.'), icon: 'crown', test: (e) => e.data && e.data.dist >= 500 },
      { id: 'gems15', name: T('Gem hunter', 'Edelsteenjager'), desc: T('Collect 15 gems in one game.', 'Verzamel 15 edelstenen in één potje.'), icon: 'starFill', test: (e) => e.data && e.data.gems >= 15 },
    ],
    css,
    tune: TUNE,
    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const opt = (k, d) => (ctx.locked && !(k in ctx.session.options) ? d : ctx.option(k, d));
      const goal = lvl ? opt('goal', 'd') : null, target = lvl ? opt('target', 100) : 0;
      const lv = lvl ? 'normal' : ctx.option('level', 'normal');
      const DIFF = { easy: { sp: 0.85, edge: 0.06 }, normal: { sp: 1, edge: 0 }, hard: { sp: 1.15, edge: -0.03 } }[lv] || { sp: 1, edge: 0 };
      const bestKey = lv === 'normal' ? 'score' : 'score:' + lv;
      const best = lvl ? 0 : ctx.best(bestKey) || 0;
      const items = [{ key: 's', label: T('Points', 'Punten'), value: 0, hl: true }];
      if (lvl) items.push({ key: 'g', label: T('Goal', 'Doel'), value: '0/' + target });
      items.push({ key: 'm', label: T('Gems', 'Edelstenen'), value: 0 });
      if (!lvl) items.push({ key: 'b', label: T('Best', 'Record'), value: best || '–' });
      const bar = ctx.bar(items);
      root.appendChild(bar);
      if (!lvl && (!ctx.locked || 'level' in ctx.session.options)) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const { wrap, g } = ctx.canvas(W, H);
      wrap.classList.add('zz-wrap');
      root.appendChild(h('div', { class: 'zz-hint' }, T('Tap to turn, or use the arrow keys', 'Tik om te draaien, of gebruik de pijltjestoetsen')));
      const calm = App.reducedMotion();
      // the level's values, or the Sandbox values (read where they are used, so the sliders apply at once)
      const val = (k, lk) => (lvl ? opt(lk, ctx.tune(k)) : ctx.tune(k));
      const forkGap = () => Math.round(lvl ? opt('f', 16) : ctx.tune('fork'));
      const maxRun = () => Math.round(lvl ? opt('r', 5) : ctx.tune('run'));

      /* ---------- the path: tiles on a grid; +i rolls up to the right, +j up to the left ---------- */
      const tiles = new Map(); // "i,j" → { i, j, gem, got, fall, flag }
      const key = (i, j) => i + ',' + j;
      const add = (i, j, extra) => { const k = key(i, j); if (!tiles.has(k)) tiles.set(k, Object.assign({ i, j, gem: false, got: false, fall: 0 }, extra)); return tiles.get(k); };
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) add(i, j);
      let hi = 1, hj = 0, hdir = 0, nextFork = 14, gemsMax = 0, flagAt = goal === 'd' ? target : Infinity;
      /** Extends the path past sum s (i + j = the distance from the start). */
      function grow(s) {
        while (hi + hj < s) {
          const off = hi - hj, sum = hi + hj;
          if (sum >= nextFork && sum + 8 < flagAt) {
            // a fork: two routes around a rectangle, a gem on one of them
            const aMax = BAND - off, bMax = BAND + off;
            if (aMax >= 2 && bMax >= 2) {
              const a = 2 + ctx.rand(Math.min(3, aMax - 1)), b = 2 + ctx.rand(Math.min(3, bMax - 1));
              const gemOnA = ctx.rng.next() < 0.5, i0 = hi, j0 = hj;
              const routeA = [], routeB = [];
              for (let s1 = 1; s1 <= a; s1++) routeA.push(add(i0 + s1, j0));
              for (let s1 = 1; s1 <= b; s1++) routeA.push(add(i0 + a, j0 + s1));
              for (let s1 = 1; s1 <= b; s1++) routeB.push(add(i0, j0 + s1));
              for (let s1 = 1; s1 <= a; s1++) routeB.push(add(i0 + s1, j0 + b));
              routeA.pop(); routeB.pop(); // the shared end tile carries no gem
              const r = gemOnA ? routeA : routeB, pick = r[Math.floor(r.length / 2)];
              pick.gem = true; gemsMax++;
              hi = i0 + a; hj = j0 + b;
              hdir = ctx.rng.next() < 0.5 ? 0 : 1;
              nextFork = hi + hj + forkGap();
              continue;
            }
          }
          // a straight: up to maxRun tiles, staying within the band
          const room = hdir === 0 ? BAND - off : BAND + off;
          const len = Math.max(1, Math.min(room, 1 + ctx.rand(maxRun())));
          for (let s1 = 0; s1 < len; s1++) {
            if (hdir === 0) hi++; else hj++;
            const tl = add(hi, hj);
            if (hi + hj === flagAt) tl.flag = true;
          }
          hdir = 1 - hdir;
        }
      }
      grow(60);

      // the ball: a position on the grid, rolling along dir
      let bi = 0, bj = 0, dir = 0, state = 'ready', paused = false, fallY = 0, fallV = 0, t = 0;
      let dist = 0, gems = 0, camX = 0, sparks = [], pop = null, trail = [];
      const score = () => dist + gems * GEM;
      const progress = () => (goal === 'g' ? gems : Math.min(dist, target));
      const speed = () => Math.min(Math.max(val('top', 'top'), val('speed', 'sp')), val('speed', 'sp') + dist * (lvl ? 0.012 : ctx.tune('ramp'))) * DIFF.sp;
      const edge = () => ctx.tune('edge') + DIFF.edge;
      const hue0 = ctx.rand(360);
      const nightWorld = lvl && (ctx.session.level || 0) > 30;

      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(T('Tap to roll', 'Tik om te rollen'), lvl ? ctx.session.goal || T('Turn at every corner', 'Draai bij elke bocht') : T('Tap to turn at every corner', 'Tik om bij elke bocht te draaien'));

      function turn(to) {
        if (paused) { paused = false; ov.remove(); return; }
        if (state === 'ready') { state = 'roll'; ov.remove(); ctx.sfx.tap(); return; }
        if (state !== 'roll') return;
        const nd = to == null ? 1 - dir : to;
        if (nd === dir) return;
        // the ball keeps its place along the old direction and centres on the tile it is on
        dir = nd;
        ctx.tone(dir ? 520 : 600, 0.04, 'triangle', 0.04);
      }
      ctx.on(wrap, 'pointerdown', (e) => { e.preventDefault(); turn(); });
      const btn = ctx.input.buttons({ flip: [' ', 'Enter', 'ArrowUp'], left: ['ArrowLeft', 'a'], right: ['ArrowRight', 'd'] });
      ctx.on(document, 'visibilitychange', () => { if (document.hidden && state === 'roll' && !paused) { paused = true; showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); } });

      /** Is the ball standing on a tile? */
      function onPath() {
        const e = edge();
        for (const i of [Math.floor(bi), Math.ceil(bi)]) for (const j of [Math.floor(bj), Math.ceil(bj)]) {
          if (Math.abs(bi - i) <= e && Math.abs(bj - j) <= e && tiles.has(key(i, j))) return true;
        }
        return false;
      }
      const data = () => ({ dist, gems, gemsMax: goal === 'd' ? gemsMax : undefined });
      function fall() {
        state = 'fall'; fallY = 0; fallV = -60;
        ctx.sfx.bad(); ctx.vibrate([20, 40, 20]);
        const sc = score();
        if (!lvl) ctx.setBest(bestKey, sc, 'max');
        ctx.timeout(() => ctx.finish({
          win: lvl ? false : sc > 0 ? true : undefined, score: sc, data: data(),
          title: lvl ? T('Not quite', 'Niet gehaald') : sc > best && best ? T('New best', 'Nieuw record') : T('Over the edge', 'Over de rand'),
          text: lvl ? T('You got to ' + progress() + ' of ' + target + '.', 'Je kwam tot ' + progress() + ' van de ' + target + '.')
            : T('You rolled ' + dist + (dist === 1 ? ' tile' : ' tiles') + ' and collected ' + gems + (gems === 1 ? ' gem.' : ' gems.'), 'Je rolde ' + dist + (dist === 1 ? ' tegel' : ' tegels') + ' ver en verzamelde ' + gems + (gems === 1 ? ' edelsteen.' : ' edelstenen.')),
          stats: [[T('Tiles', 'Tegels'), dist], [T('Gems', 'Edelstenen'), gems], [T('Points', 'Punten'), sc]],
        }), 1100);
      }
      function win() {
        state = 'won';
        ctx.sfx.good(); ctx.vibrate(20);
        ctx.timeout(() => ctx.finish({
          win: true, score: score(), data: data(),
          title: T('Goal reached', 'Doel gehaald'),
          text: T('You rolled ' + dist + (dist === 1 ? ' tile' : ' tiles') + ' and collected ' + gems + (gems === 1 ? ' gem.' : ' gems.'), 'Je rolde ' + dist + (dist === 1 ? ' tegel' : ' tegels') + ' ver en verzamelde ' + gems + (gems === 1 ? ' edelsteen.' : ' edelstenen.')),
          stats: [[T('Tiles', 'Tegels'), dist], [T('Gems', 'Edelstenen'), goal === 'd' ? gems + '/' + gemsMax : gems], [T('Points', 'Punten'), score()]],
        }), 700);
      }

      // for tests: the path and the ball
      wrap.zz = {
        tiles, get state() { return state; }, get dir() { return dir; }, get pos() { return [bi, bj]; }, get dist() { return dist; }, get gems() { return gems; }, get gemsMax() { return gemsMax; },
        turn, has: (i, j) => tiles.has(key(i, j)), grow,
      };

      ctx.loop((dt) => {
        if (paused) { draw(); return; }
        t += dt;
        if (btn.pressed('flip')) turn();
        if (btn.pressed('left')) turn(1);
        if (btn.pressed('right')) turn(0);
        if (state === 'roll') {
          // move in small steps, so a fast ball never skips a check
          let left = speed() * dt;
          while (left > 0 && state === 'roll') {
            const st = Math.min(0.1, left); left -= st;
            if (dir === 0) { bi += st; bj += (Math.round(bj) - bj) * Math.min(1, st * 6); } else { bj += st; bi += (Math.round(bi) - bi) * Math.min(1, st * 6); }
            const ti = Math.round(bi), tj = Math.round(bj), here = tiles.get(key(ti, tj));
            if (here) {
              if (ti + tj > dist) { dist = ti + tj; bar.set('s', score()); if (lvl) bar.set('g', progress() + '/' + target); else if (score() > best && best) bar.set('b', score()); }
              if (here.gem && !here.got) {
                here.got = true; gems++;
                bar.set('m', gems); bar.set('s', score());
                pop = { text: '+' + GEM, t: 1 };
                ctx.tone(880, 0.08, 'triangle', 0.07); ctx.vibrate(10);
                if (!calm) for (let k = 0; k < 10; k++) sparks.push({ i: ti, j: tj, x: 0, y: -14, vx: Math.cos(k / 10 * Math.PI * 2) * 80, vy: Math.sin(k / 10 * Math.PI * 2) * 60 - 30, life: 0.5 });
              }
            }
            if (!onPath()) { fall(); break; }
            if (lvl && progress() >= target) { win(); break; }
          }
          grow(dist + 60);
          // tiles far behind the ball crumble away
          for (const tl of tiles.values()) if (tl.i + tl.j < dist - 4 && !tl.fall) tl.fall = 0.001;
        } else if (state === 'fall') {
          fallV += 900 * dt; fallY += fallV * dt;
          if (dir === 0) bi += dt * 1.2; else bj += dt * 1.2;
        }
        for (const tl of tiles.values()) if (tl.fall) { tl.fall += dt; if (tl.fall > 1.6) tiles.delete(key(tl.i, tl.j)); }
        for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 180 * dt; s.life -= dt; }
        sparks = sparks.filter((s) => s.life > 0);
        if (!calm && state === 'roll') { trail.push({ i: bi, j: bj, life: 0.3 }); }
        for (const p of trail) p.life -= dt;
        trail = trail.filter((p) => p.life > 0);
        if (pop) { pop.t -= dt * 1.3; if (pop.t <= 0) pop = null; }
        const bx = (bi - bj) * HW * 0.5; // the camera follows half way, so the whole band stays on the screen
        camX = calm || state === 'ready' ? bx : camX + (bx - camX) * Math.min(1, dt * 4);
        draw();
      });

      /* ---------- drawing ---------- */
      const sx = (i, j) => W / 2 + (i - j) * HW - camX;
      const sy = (i, j) => BALL_Y - (i + j - bi - bj) * HH;
      const outlined = (text, x, y, size, fill) => { g.font = '800 ' + size + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = Math.max(4, size / 7); g.strokeStyle = '#231F2A'; g.strokeText(text, x, y); g.fillStyle = fill; g.fillText(text, x, y); };
      const clouds = Array.from({ length: 6 }, (_, i) => ({ x: ctx.rand(W), y: i * 110 + ctx.rand(60), s: 0.6 + ctx.rng.next() * 0.7 }));
      const starsBg = Array.from({ length: 50 }, () => ({ x: ctx.rand(W), y: ctx.rand(H), r: 0.6 + ctx.rng.next() * 1.2 }));
      function tileHue() { return (hue0 + Math.floor(dist / 50) * 47) % 360; }
      function drawTile(tl, hue) {
        const x = sx(tl.i, tl.j), y = sy(tl.i, tl.j) + (tl.fall ? 500 * tl.fall * tl.fall : 0);
        if (y < -40 || y > H + 60 || x < -40 || x > W + 40) return;
        g.globalAlpha = tl.fall ? Math.max(0, 1 - tl.fall / 1.4) : 1;
        g.lineWidth = 1.6; g.strokeStyle = '#231F2A'; g.lineJoin = 'round';
        g.fillStyle = `hsl(${hue}, 42%, 50%)`;
        g.beginPath(); g.moveTo(x - HW, y); g.lineTo(x, y + HH); g.lineTo(x, y + HH + D); g.lineTo(x - HW, y + D); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = `hsl(${hue}, 42%, 38%)`;
        g.beginPath(); g.moveTo(x, y + HH); g.lineTo(x + HW, y); g.lineTo(x + HW, y + D); g.lineTo(x, y + HH + D); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = tl.flag ? '#FBF6EA' : `hsl(${hue}, 60%, 72%)`;
        g.beginPath(); g.moveTo(x, y - HH); g.lineTo(x + HW, y); g.lineTo(x, y + HH); g.lineTo(x - HW, y); g.closePath(); g.fill(); g.stroke();
        if (tl.flag) {
          // a chequered finish tile with a flag
          g.fillStyle = '#231F2A';
          for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if ((a + b) % 2) {
            const u0 = a / 4, v0 = b / 4, u1 = (a + 1) / 4, v1 = (b + 1) / 4;
            const P = (u, v) => [x - HW + (u + v) * HW, y + (u - v) * HH];
            g.beginPath(); g.moveTo(...P(u0, v0)); g.lineTo(...P(u1, v0)); g.lineTo(...P(u1, v1)); g.lineTo(...P(u0, v1)); g.closePath(); g.fill();
          }
          g.strokeStyle = '#231F2A'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x + 10, y + 2); g.lineTo(x + 10, y - 40); g.stroke();
          g.fillStyle = '#E8604C'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 10, y - 40); g.lineTo(x + 30, y - 33); g.lineTo(x + 10, y - 26); g.closePath(); g.fill(); g.stroke();
        }
        if (tl.gem && !tl.got) {
          const b = calm ? 0 : Math.sin(t * 4 + tl.i) * 3, gy = y - 18 + b;
          g.fillStyle = 'rgba(35,31,42,.25)'; g.beginPath(); g.ellipse(x, y, 7, 3.5, 0, 0, 7); g.fill();
          g.fillStyle = '#B57EDC'; g.strokeStyle = '#231F2A'; g.lineWidth = 2;
          g.beginPath(); g.moveTo(x - 6, gy - 11); g.lineTo(x + 6, gy - 11); g.lineTo(x + 10, gy - 5); g.lineTo(x, gy + 9); g.lineTo(x - 10, gy - 5); g.closePath(); g.fill(); g.stroke();
          g.beginPath(); g.moveTo(x - 10, gy - 5); g.lineTo(x + 10, gy - 5); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.moveTo(x - 5, gy - 9); g.lineTo(x - 1, gy - 9); g.lineTo(x - 4, gy - 6); g.closePath(); g.fill();
        }
        g.globalAlpha = 1;
      }
      function drawBall() {
        const x = W / 2 + (bi - bj) * HW - camX, y = BALL_Y - 9 + fallY;
        if (state !== 'fall') { g.fillStyle = 'rgba(35,31,42,.25)'; g.beginPath(); g.ellipse(x, BALL_Y, 9, 4.5, 0, 0, 7); g.fill(); }
        g.fillStyle = '#F2C641'; g.strokeStyle = '#231F2A'; g.lineWidth = 2;
        g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 5.5, Math.PI * 1.1, Math.PI * 1.5); g.stroke();
      }
      function draw() {
        const hue = tileHue();
        const grad = g.createLinearGradient(0, 0, 0, H);
        if (nightWorld) { grad.addColorStop(0, '#1E2348'); grad.addColorStop(1, '#4B3F78'); }
        else { grad.addColorStop(0, `hsl(${(hue + 180) % 360}, 45%, 78%)`); grad.addColorStop(1, `hsl(${(hue + 200) % 360}, 50%, 90%)`); }
        g.fillStyle = grad; g.fillRect(0, 0, W, H);
        const scroll = (bi + bj) * HH;
        if (nightWorld) { g.fillStyle = 'rgba(255,255,255,.75)'; for (const s of starsBg) { g.beginPath(); g.arc(((s.x - camX * 0.1) % W + W) % W, (s.y + scroll * 0.1) % H, s.r, 0, 7); g.fill(); } }
        g.fillStyle = nightWorld ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.55)';
        for (const c of clouds) {
          const x = ((c.x - camX * 0.3) % (W + 160) + W + 160) % (W + 160) - 80, y = ((c.y + scroll * 0.35) % (H + 120)) - 60;
          g.beginPath(); g.ellipse(x, y, 40 * c.s, 13 * c.s, 0, 0, 7); g.ellipse(x + 22 * c.s, y - 8 * c.s, 24 * c.s, 13 * c.s, 0, 0, 7); g.fill();
        }
        // far tiles first; the ball after the tile it is on
        const list = [...tiles.values()].sort((a, b) => b.i + b.j - (a.i + a.j) || (a.i - a.j) - (b.i - b.j));
        const ballSum = state === 'fall' ? Math.ceil(bi + bj) + 1 : Math.round(bi + bj);
        let drawn = false;
        for (const p of trail) { g.fillStyle = `rgba(255,255,255,${p.life})`; g.beginPath(); g.arc(W / 2 + (p.i - p.j) * HW - camX, sy(p.i, p.j) - 9, 5 * p.life / 0.3 + 1, 0, 7); g.fill(); }
        for (const tl of list) {
          if (!drawn && tl.i + tl.j < ballSum) { drawBall(); drawn = true; }
          drawTile(tl, hue);
        }
        if (!drawn) drawBall();
        for (const s of sparks) { g.fillStyle = `rgba(255,236,150,${s.life / 0.5})`; g.beginPath(); g.arc(sx(s.i, s.j) + s.x, sy(s.i, s.j) + s.y, 3, 0, 7); g.fill(); }
        if (state !== 'ready') {
          outlined(String(score()), W / 2, 62, 44, '#FBF6EA');
          if (lvl) { g.font = '700 13px system-ui, sans-serif'; g.textAlign = 'left'; g.fillStyle = 'rgba(35,31,42,.75)'; g.fillRect(8, 8, 92, 24); g.fillStyle = '#FBF6EA'; g.fillText(T('Goal ', 'Doel ') + progress() + '/' + target, 14, 25); }
        }
        if (pop) outlined(pop.text, W / 2, 110 - (calm ? 0 : (1 - pop.t) * 18), 22, '#E9D3FA');
      }
      draw();
    },
  });
})(window.App);
