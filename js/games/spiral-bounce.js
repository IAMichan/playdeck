/* Spiral Bounce: a ball bounces on the rings of a tower. Turn the tower so it drops through the gaps, all the way down. */
(function () {
  const T = App.T;
  const css = `
  .sb-wrap { max-width: min(420px, calc((100vh - 230px) * 360 / 560)); min-width: min(100%, 260px); border: 2px solid var(--ill-ink); border-radius: 18px; overflow: hidden; background: var(--p-navy); box-shadow: 0 4px 0 var(--sb-sh); --sb-sh: var(--ill-shadow); cursor: grab; user-select: none; -webkit-user-select: none; touch-action: none; }
  .sb-wrap.drag { cursor: grabbing; }
  [data-theme="dark"] .sb-wrap { --sb-sh: rgba(0, 0, 0, .6); }
  .sb-wrap canvas { display: block; width: 100%; touch-action: none; }
  .sb-wrap .overlay { inset: 0; border-radius: 0; background: rgba(35, 31, 42, .3); backdrop-filter: none; }
  .sb-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 16px; padding: 16px 24px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; text-align: center; }
  .sb-wrap .overlay h3 { font-family: var(--round, var(--font)); font-weight: 900; }
  .sb-wrap .overlay p { color: #5b5560; }
  .sb-hint { font-size: 13px; color: var(--muted); text-align: center; }
  /* full screen: the tower from edge to edge, the scene as large as the screen (the canvas takes its shape, see fill()).
     The HUD sits a little lower there, under the notch and the corner button. */
  :root[data-fs] .sb-wrap { position: fixed; inset: 0; z-index: 30; width: 100%; max-width: none; min-width: 0; height: 100%;
    border: 0; border-radius: 0; box-shadow: none; }
  :root[data-fs] .sb-wrap canvas { height: 100%; }
  :root[data-fs] .sb-hint { display: none; }
  .sb-safe { position: fixed; top: 0; padding-top: env(safe-area-inset-top, 0px); visibility: hidden; pointer-events: none; }
  `;
  const W0 = 360, H0 = 560; // the scene outside full screen; in full screen one side stays this, the other grows
  const R_OUT = 124, R_IN = 30, TH = 20, D = 124, N = 12, BR = 12;
  const RB = (R_IN + R_OUT) / 2 + 4; // the ball's distance from the middle of the tower
  const S = (Math.PI * 2) / N, TAU = Math.PI * 2;
  const GAP = 0, SOLID = 1, HAZ = 2;
  const K = '#231F2A', PAPER = '#FBF6EA', RED = '#D6453D', BALL = '#EE8E33';
  // the colour of the rings per stage: [top, side]
  const THEMES = [['#F2C641', '#C99A1F'], ['#2E9C9A', '#1F7472'], ['#3A78C9', '#285A9C'], ['#7B5CC8', '#5B419C'], ['#4E9F5E', '#387A45'], ['#F6EBD3', '#CDBF9F']];
  const SKIES = [['#1E2C47', '#46679A'], ['#2A2142', '#5E4A8C'], ['#16393A', '#2F7A70'], ['#3A2233', '#8A4A62'], ['#1B2944', '#3F63A8'], ['#262A36', '#5C6478']];
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  /* Sandbox values (docs/game-contract.md). The ball falls at most 1100 px/s, so it moves at most 55 px in a frame of
     0.05 s: less than the 124 px between two rings, so it can never skip a ring. Bouncing higher than a ring is no
     problem either: the ring above is always gone already. Danger zones always leave three safe parts and a gap. */
  const TUNE = [
    { key: 'grav', name: T('Gravity', 'Zwaartekracht'), desc: T('How fast the ball falls.', 'Hoe snel de bal valt.'), min: 900, max: 2600, step: 50, def: 1700, fmt: pct(1700) },
    { key: 'bounce', name: T('Bounce height', 'Stuiterhoogte'), min: 40, max: 130, step: 2, def: 76, fmt: (v) => v + ' px' },
    { key: 'smash', name: T('Rings for a smash', 'Ringen voor een doorbraak'), desc: T('How many rings in a row the ball must fall through before it breaks anything.', 'Door hoeveel ringen op rij de bal moet vallen voordat hij alles breekt.'), min: 2, max: 6, step: 1, def: 3 },
    { key: 'danger', name: T('Danger zones', 'Gevaarlijke stukken'), desc: T('How many red parts the rings get.', 'Hoeveel rode stukken de ringen krijgen.'), min: 0, max: 2, step: 0.1, def: 1, restart: true, fmt: pct(1) },
    { key: 'turn', name: T('Turn speed', 'Draaisnelheid'), desc: T('How far the tower turns when you drag or hold an arrow key.', 'Hoe ver de toren draait als je sleept of een pijltjestoets vasthoudt.'), min: 0.5, max: 2, step: 0.05, def: 1, feel: true, fmt: pct(1) },
  ];

  /* 24 levels in three worlds: d = how hard the rings are, n = how many rings down to the finish. */
  const LV = [
    { d: 0, n: 8 }, { d: 0, n: 10 }, { d: 1, n: 10 }, { d: 1, n: 12 }, { d: 1, n: 14 }, { d: 2, n: 12 }, { d: 2, n: 14 }, { d: 2, n: 16 },
    { d: 3, n: 14 }, { d: 3, n: 16 }, { d: 3, n: 18 }, { d: 4, n: 16 }, { d: 4, n: 18 }, { d: 4, n: 20 }, { d: 5, n: 18 }, { d: 5, n: 22 },
    { d: 6, n: 18 }, { d: 6, n: 20 }, { d: 6, n: 24 }, { d: 7, n: 20 }, { d: 7, n: 24 }, { d: 8, n: 24 }, { d: 8, n: 28 }, { d: 9, n: 30 },
  ];
  function sbLevel(n) {
    const L = LV[n - 1] || LV[0];
    const a = n > 12 ? 3 : 2;
    return {
      options: { d: L.d, n: L.n },
      goal: T('Reach the finish, ' + L.n + ' rings down', 'Haal de finish, ' + L.n + ' ringen diep'),
      stars: (r) => { const s = (r && r.data && r.data.smashes) || 0; return s >= a ? 3 : s >= 1 ? 2 : 1; },
      starsText: T('Stars: 3★ with ' + a + ' smashes · 2★ with 1', 'Sterren: 3★ met ' + a + ' doorbraken · 2★ met 1'),
    };
  }

  App.register({
    id: 'spiral-bounce', name: T('Spiral Bounce', 'Spiraalstuiter'), cat: 'arcade',
    by: 'IAMichan', added: '2026-12-11',
    changes: [{ by: 'IAMichan', date: '2026-12-14', what: T('In full screen the tower fills the whole screen.', 'In volledig scherm vult de toren het hele scherm.') }],
    desc: T('Turn the tower and let the ball bounce down through the gaps. Stay off the red!', 'Draai de toren en laat de bal door de gaten naar beneden stuiteren. Blijf van het rood af!'),
    tags: 'bal stuiteren toren draaien spiraal vallen ball bounce tower helix spin drop fall helix jump',
    daily: true,
    score: { unit: 'points', better: 'max' },
    icon: '<path d="M12 7v15"/><ellipse cx="12" cy="11" rx="8" ry="2.6"/><ellipse cx="12" cy="18" rx="8" ry="2.6"/><circle cx="12" cy="4" r="1.8"/>',
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + v : null; },
    controls: [
      { keys: ['ArrowLeft', 'ArrowRight'], pad: 'dpad', touch: T('Drag left or right', 'Sleep naar links of rechts'), do: T('Turn the tower', 'Toren draaien') },
      { keys: ['Space', 'Enter'], pad: 'A', touch: T('Tap to start or continue', 'Tik om te starten of verder te gaan'), do: T('Start or continue', 'Starten of verder') },
    ],
    help: T(`<p>A ball keeps bouncing on the rings of a tower. Drag left or right (or use the arrow keys) to turn the tower, so the ball drops through the <b>gaps</b>.</p>
      <p>Every ring you pass gives points; more when you fall through several rings in a row. Landing on a <b>red</b> part (with stripes) ends the game.</p>
      <p>Fall through three rings without bouncing and the ball glows: the next ring it hits <b>breaks</b>, red parts too.</p>
      <p>At the checkered ring at the bottom you clear the stage. The next stage is a bit harder: more red, smaller gaps and rings that turn by themselves.</p>
      <p><b>Easy</b>: less red. <b>Hard</b>: more red and turning rings sooner. In the <b>levels</b> you play to the finish of one tower.</p>`,
    `<p>Een bal stuitert steeds op de ringen van een toren. Sleep naar links of rechts (of gebruik de pijltjestoetsen) om de toren te draaien, zodat de bal door de <b>gaten</b> valt.</p>
      <p>Elke ring die je passeert geeft punten; meer als je door meerdere ringen achter elkaar valt. Land je op een <b>rood</b> stuk (met strepen), dan is het spel voorbij.</p>
      <p>Val door drie ringen zonder te stuiteren en de bal gaat gloeien: de volgende ring die hij raakt <b>breekt</b>, ook rode stukken.</p>
      <p>Bij de geblokte ring onderaan haal je de etappe. De volgende etappe is iets moeilijker: meer rood, kleinere gaten en ringen die zelf draaien.</p>
      <p><b>Makkelijk</b>: minder rood. <b>Moeilijk</b>: meer rood en eerder draaiende ringen. In de <b>levels</b> speel je naar de finish van één toren.</p>`),
    levels: {
      count: LV.length,
      get: sbLevel,
      worlds: [[T('First steps', 'Eerste stappen'), 1], [T('Red zone', 'Rode zone'), 9], [T('Spinning rings', 'Draaiende ringen'), 17]],
    },
    achievements: [
      { id: 'stage5', name: T('Deep down', 'Diep gezonken'), desc: T('Reach stage 5.', 'Haal etappe 5.'), icon: 'flag', test: (e) => e.data && e.data.stage >= 5 },
      { id: 'stage10', name: T('Bottomless', 'Bodemloos'), desc: T('Reach stage 10.', 'Haal etappe 10.'), icon: 'crown', test: (e) => e.data && e.data.stage >= 10 },
      { id: 'smash10', name: T('Wrecking ball', 'Sloopkogel'), desc: T('Break 10 rings in one game.', 'Breek 10 ringen in één potje.'), icon: 'bolt', test: (e) => e.data && e.data.smashes >= 10 },
      { id: 'fall6', name: T('Free fall', 'Vrije val'), desc: T('Fall through 6 rings without bouncing.', 'Val door 6 ringen zonder te stuiteren.'), icon: 'flame', test: (e) => e.data && e.data.bestFall >= 6 },
      { id: 'pts300', name: T('Spiral master', 'Spiraalmeester'), desc: T('Score 300 points.', 'Haal 300 punten.'), icon: 'star', test: (e) => e.mode !== 'level' && e.score >= 300 },
    ],
    css,
    tune: TUNE,
    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const lv = ctx.option('level', 'normal');
      const DIFF = { easy: { haz: 0.55, d: 0 }, normal: { haz: 1, d: 0 }, hard: { haz: 1.35, d: 2 } }[lv] || { haz: 1, d: 0 };
      const bestKey = lv === 'normal' ? 'score' : 'score:' + lv;
      const best = lvl ? 0 : ctx.best(bestKey) || 0;
      const lvD = lvl ? ctx.option('d', 0) : 0, lvN = lvl ? ctx.option('n', 10) : 0;
      const items = [{ key: 's', label: T('Points', 'Punten'), value: 0, hl: true }];
      items.push(lvl ? { key: 'g', label: T('Rings', 'Ringen'), value: '0/' + lvN } : { key: 'e', label: T('Stage', 'Etappe'), value: 1 });
      if (!lvl) items.push({ key: 'b', label: T('Best', 'Record'), value: best || '–' });
      const bar = ctx.bar(items);
      root.appendChild(bar);
      if (!lvl && (!ctx.locked || 'level' in ctx.session.options)) root.appendChild(h('div', { class: 'g-row' }, [ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')]));
      let W = W0, H = H0, CX = W0 / 2, top = 0; // top: the HUD lower in full screen, under the notch and the corner button
      const { wrap, cv, g, pt, resize } = ctx.canvas(W, H);
      wrap.classList.add('sb-wrap');
      wrap.dataset.fill = 'own'; // full screen: the scene in the shape of the screen, see fill() (not the shell's edge to edge)
      root.appendChild(h('div', { class: 'sb-hint' }, T('Drag to turn the tower, or use the arrow keys', 'Sleep om de toren te draaien, of gebruik de pijltjestoetsen')));
      const safe = h('div', { class: 'sb-safe', 'aria-hidden': 'true' });
      root.appendChild(safe);
      /** In full screen the scene takes the shape of the screen: the narrow side keeps its size, the other grows. */
      function fill() {
        let w = W0, hh = H0, t = 0;
        if (App.fullscreen && App.fullscreen.active() && wrap.clientWidth > 0 && wrap.clientHeight > 0) {
          const s = Math.min(wrap.clientWidth / W0, wrap.clientHeight / H0);
          w = Math.round(wrap.clientWidth / s);
          hh = Math.round(wrap.clientHeight / s);
          t = Math.round((parseFloat(getComputedStyle(safe).paddingTop) || 0) / s) + 40;
        }
        const was = top;
        top = t;
        if (w !== W || hh !== H) { W = w; H = hh; CX = W / 2; resize(W, H); }
        cam += was - top;
        draw();
      }

      const calm = App.reducedMotion();
      // scenery and splashes only: their own little generator, so the seeded tower is the same for everyone
      let sd = 12345 + ctx.rand(1000);
      const fx = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

      /* ---------- the tower ---------- */
      const rings = [];
      const stageLen = (s) => Math.min(8 + s * 2, 24);
      let genStage = 1, genIdx = 0; // the stage and ring number within it of the next ring to generate
      function makeRing(d, j, last, prev) {
        const segs = new Array(N).fill(SOLID);
        const r = { y: (rings.length + 1) * D, segs, goal: last, spin: 0, off: 0, gone: false, splats: [], stage: genStage, j };
        if (last) return r;
        // the gap: wide at first, narrower further down
        let gw = Math.max(1, 3 - Math.floor(d / 3)) + (ctx.rng.next() < 0.3 ? 1 : 0);
        gw = Math.min(gw, 3);
        const g0 = j === 0 && rings.length === 0 ? N / 2 - 1 : ctx.rand(N);
        for (let k = 0; k < gw; k++) segs[(g0 + k) % N] = GAP;
        if (d >= 2 && ctx.rng.next() < 0.25) segs[(g0 + gw + 3 + ctx.rand(N - gw - 6)) % N] = GAP;
        // danger zones: none on the first ring of a stage, then more and more
        const tuneHaz = ctx.tune('danger');
        const free = segs.filter((s) => s === SOLID).length;
        let haz = j === 0 ? 0 : Math.floor(ctx.rng.next() * (1.2 + Math.min(5, d * 0.75)) * DIFF.haz * tuneHaz);
        haz = Math.min(haz, free - 3);
        // the parts right under the previous ring's gap stay safe early on, so a straight drop never ends the game
        const under = new Set();
        if (prev && d < 3) prev.segs.forEach((s, k) => { if (s === GAP) under.add(k); });
        for (let tries = 0; haz > 0 && tries < 60; tries++) {
          const k = ctx.rand(N);
          if (segs[k] !== SOLID || under.has(k)) continue;
          segs[k] = HAZ; haz--;
          // red comes in pairs from difficulty 3
          if (d >= 3 && haz > 0 && segs[(k + 1) % N] === SOLID && !under.has((k + 1) % N)) { segs[(k + 1) % N] = HAZ; haz--; }
        }
        // rings that turn by themselves
        if (d >= 4 && ctx.rng.next() < Math.min(0.55, 0.12 + (d - 4) * 0.08)) r.spin = (ctx.rng.next() < 0.5 ? -1 : 1) * (0.5 + ctx.rng.next() * 0.7);
        return r;
      }
      function addRing() {
        const len = lvl ? lvN + 1 : stageLen(genStage);
        const d = lvl ? lvD : genStage - 1 + DIFF.d;
        const last = genIdx === len - 1;
        const r = makeRing(d, genIdx, last, rings[rings.length - 1]);
        r.len = len;
        rings.push(r);
        genIdx++;
        if (last && !lvl) { genStage++; genIdx = 0; }
      }
      const ensure = (i) => { while (rings.length <= i + 8 && !(lvl && rings.length && rings[rings.length - 1].goal)) addRing(); };
      ensure(0);

      /* ---------- state ---------- */
      const grav = () => ctx.tune('grav'), bounceV = () => Math.sqrt(2 * grav() * ctx.tune('bounce'));
      let rot = 0, next = 0, state = 'ready', score = 0, stage = 1, fall = 0, bestFall = 0, smashes = 0, bounces = 0, passedInStage = 0;
      const ball = { y: rings[0].y, vy: -bounceV(), sq: 0 };
      let cam = rings[0].y - 240 - top, shake = 0, pop = null, bits = [], trail = [], floats = [], stageT = 0;
      const segAt = (r) => { const a = (((-(rot + r.off)) % TAU) + TAU) % TAU; return Math.floor(a / S) % N; };
      const smashing = () => fall >= ctx.tune('smash');

      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(T('Tap to start', 'Tik om te starten'), lvl ? ctx.session.goal || T('Drop through the gaps', 'Val door de gaten') : T('Turn the tower, drop through the gaps', 'Draai de toren, val door de gaten'));
      function go() {
        if (state === 'ready') { state = 'play'; ov.remove(); ctx.sfx.tap(); return true; }
        if (state === 'paused') { state = 'play'; ov.remove(); return true; }
        return false;
      }

      /* ---------- what happens at a ring ---------- */
      function shatter(r) {
        r.gone = true;
        if (calm) return;
        const th = THEMES[(r.stage - 1) % THEMES.length];
        r.segs.forEach((s, k) => {
          if (s === GAP && !r.goal) return;
          const a = rot + r.off + (k + 0.5) * S, out = 160 + fx() * 160, sy = r.y - cam, sc = scaleAt(sy);
          bits.push({ x: CX + Math.sin(a) * (RB + 10) * sc, y: r.y + Math.cos(a) * RB * sc * tiltAt(sy), s: sc, vx: Math.sin(a) * out, vy: -120 - fx() * 160 + Math.cos(a) * 60, r: fx() * 6, vr: (fx() - 0.5) * 12, life: 0.9, col: r.goal ? (k % 2 ? K : PAPER) : s === HAZ ? RED : th[0] });
        });
      }
      function pass(r, broke) {
        shatter(r);
        next++; passedInStage++;
        ensure(next);
        if (!broke) { fall++; bestFall = Math.max(bestFall, fall); }
        const pts = (lvl ? 1 : stage) + (broke ? stage * 2 : Math.max(0, fall - 1));
        score += pts;
        bar.set('s', score);
        if (!calm) floats.push({ text: '+' + pts, y: ball.y, t: 1, x: (fx() - 0.5) * 30 });
        if (lvl) bar.set('g', Math.min(next, lvN) + '/' + lvN);
        else if (best && score > best) bar.set('b', score);
        ctx.tone(440 + Math.min(fall, 10) * 70, 0.07, 'triangle', 0.06);
      }
      function land(r) {
        ball.y = r.y; ball.vy = -bounceV(); ball.sq = calm ? 0 : 1;
        fall = 0; bounces++;
        if (r.splats.length > 5) r.splats.shift();
        r.splats.push({ a: -r.off - rot, s: 0.8 + fx() * 0.5, d: RB + (fx() - 0.5) * 16 });
        ctx.tone(220, 0.05, 'sine', 0.05);
      }
      function cross(r) {
        if (r.goal) {
          // the finish: a checkered ring
          land(r);
          shatter(r); next++; ensure(next);
          if (lvl) return win();
          score += 10 * stage; bar.set('s', score);
          if (best && score > best) bar.set('b', score);
          stage++; passedInStage = 0; stageT = 1.6;
          bar.set('e', stage);
          say('+' + 10 * (stage - 1));
          ctx.sfx.good(); ctx.vibrate(15);
          return;
        }
        const s = r.segs[segAt(r)];
        if (s === GAP) return pass(r, false);
        if (smashing()) {
          smashes++;
          pass(r, true);
          land(r);
          shake = calm ? 0 : 1;
          say(T('Smash!', 'Doorbraak!'));
          ctx.tone(160, 0.14, 'sawtooth', 0.06); ctx.vibrate(18);
          return;
        }
        if (s === HAZ) return die(r);
        land(r);
      }
      function say(text) { pop = { text, t: 1 }; }

      const data = () => ({ stage: lvl ? 1 : stage, smashes, bestFall, bounces, rings: next });
      function win() {
        state = 'won';
        ctx.sfx.good(); ctx.vibrate(20);
        ctx.timeout(() => ctx.finish({
          win: true, score, data: data(),
          title: T('Finish!', 'Finish!'),
          text: T('You reached the bottom of the tower.', 'Je bent onderaan de toren.'),
          stats: [[T('Points', 'Punten'), score], [T('Smashes', 'Doorbraken'), smashes], [T('Longest fall', 'Langste val'), bestFall]],
        }), 900);
      }
      function die(r) {
        state = 'dead';
        ball.y = r.y; ball.vy = 0; ball.sq = 1;
        r.splats.push({ a: -r.off - rot, s: 1.5, d: RB, bad: true });
        shake = calm ? 0 : 1.2;
        ctx.sfx.bad(); ctx.vibrate([20, 40, 20]);
        if (!lvl) ctx.setBest(bestKey, score, 'max');
        ctx.timeout(() => ctx.finish({
          win: lvl ? false : score > 0 ? true : undefined, score, data: data(),
          title: lvl ? T('Not quite', 'Niet gehaald') : best && score > best ? T('New best', 'Nieuw record') : T('Splat!', 'Pats!'),
          text: lvl ? T('You got ' + Math.min(next, lvN) + ' of ' + lvN + ' rings down.', 'Je kwam ' + Math.min(next, lvN) + ' van de ' + lvN + ' ringen diep.')
            : T('You reached stage ' + stage + ' with ' + score + ' points.', 'Je haalde etappe ' + stage + ' met ' + score + ' punten.'),
          stats: (lvl ? [] : [[T('Stage', 'Etappe'), stage]]).concat([[T('Rings', 'Ringen'), next], [T('Smashes', 'Doorbraken'), smashes], [T('Longest fall', 'Langste val'), bestFall]]),
        }), 1100);
      }

      /* ---------- input ---------- */
      const btns = ctx.input.buttons({ left: ['ArrowLeft', 'a'], right: ['ArrowRight', 'd'], go: [' ', 'Enter'] });
      let drag = null;
      ctx.on(cv, 'pointerdown', (e) => {
        e.preventDefault();
        go();
        drag = { id: e.pointerId, x: pt(e).x };
        wrap.classList.add('drag');
        try { cv.setPointerCapture(e.pointerId); } catch (_) { /* not supported */ }
      });
      ctx.on(wrap, 'pointerdown', (e) => { if (ov.contains(e.target)) go(); });
      ctx.on(cv, 'pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const x = pt(e).x;
        if (state === 'play') rot += (x - drag.x) * 0.018 * ctx.tune('turn');
        drag.x = x;
      });
      const release = (e) => { if (drag && e.pointerId === drag.id) { drag = null; wrap.classList.remove('drag'); } };
      ctx.on(cv, 'pointerup', release);
      ctx.on(cv, 'pointercancel', release);
      ctx.on(document, 'visibilitychange', () => { if (document.hidden && state === 'play') { state = 'paused'; drag = null; showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); } });

      /* ---------- the loop ---------- */
      ctx.loop((dt) => {
        dt = Math.min(dt, 0.05);
        const goHit = btns.pressed('go');
        if (state === 'ready' || state === 'paused') { if (goHit || btns.held('left') || btns.held('right')) go(); }
        if (state === 'play') {
          const turn = (btns.held('right') ? 1 : 0) - (btns.held('left') ? 1 : 0);
          rot += turn * 3.4 * ctx.tune('turn') * dt;
        }
        if (state === 'play' || state === 'ready') {
          for (let i = next; i < Math.min(rings.length, next + 10); i++) rings[i].off += rings[i].spin * dt;
          const prevY = ball.y;
          ball.vy = Math.min(1100, ball.vy + grav() * dt);
          ball.y += ball.vy * dt;
          const r = rings[next];
          if (r && ball.vy > 0 && prevY <= r.y && ball.y >= r.y) {
            if (state === 'ready') land(r); else cross(r);
          }
          if (!calm && state === 'play' && smashing()) trail.push({ y: ball.y, life: 0.25 });
        }
        ball.sq = Math.max(0, ball.sq - dt * 6);
        for (const b of bits) { b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; b.life -= dt; }
        bits = bits.filter((b) => b.life > 0);
        for (const t of trail) t.life -= dt;
        trail = trail.filter((t) => t.life > 0);
        shake = Math.max(0, shake - dt * 4);
        stageT = Math.max(0, stageT - dt);
        if (pop) { pop.t -= dt * 1.3; if (pop.t <= 0) pop = null; }
        for (const f of floats) f.t -= dt * 1.4;
        floats = floats.filter((f) => f.t > 0);
        const camT = ball.y - 190 - top;
        if (camT > cam) cam = calm ? camT : cam + (camT - cam) * Math.min(1, dt * 7);
        draw();
      });

      /* ---------- drawing ---------- */
      const FONT = '"Nunito", ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
      /* Perspective: the camera looks down on the tower, so a ring lower on the screen is farther away (smaller) and
         seen more from above (a rounder ellipse). Both change linearly with the height on the screen, so the pillar is
         a straight, tapering column. */
      const depth = (sy) => Math.max(-0.5, Math.min(1.4, (sy - 150 - top) / H0));
      function scaleAt(sy) { return 1.05 - 0.2 * depth(sy); }
      function tiltAt(sy) { return 0.26 + 0.2 * depth(sy); }
      // colours: mix towards white ('w') or ink ('k'), remembered because they are asked for every frame
      const mixes = new Map();
      function mix(c, to, f) {
        const key = c + to + f;
        let v = mixes.get(key);
        if (!v) {
          const a = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), b = to === 'w' ? [255, 255, 255] : [35, 31, 42];
          v = `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * f)).join(',')})`;
          mixes.set(key, v);
        }
        return v;
      }
      const P = (sy, a, r, sc, tl, dy) => [CX + Math.sin(a) * r * sc, sy + Math.cos(a) * r * sc * tl + (dy || 0)];
      function arcTo(sy, a0, a1, r, sc, tl, dy, first) {
        const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.1));
        for (let i = 0; i <= n; i++) { const p = P(sy, a0 + (a1 - a0) * i / n, r, sc, tl, dy); if (i === 0 && first) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); }
      }
      const seg = (sy, a, r0, r1, sc, tl, dy0, dy1) => { const p = P(sy, a, r0, sc, tl, dy0), q = P(sy, a, r1, sc, tl, dy1); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); };
      // a ring as runs of equal parts, so a solid stretch is one smooth piece instead of twelve tiles
      function runs(r) {
        const kind = (k) => (r.goal ? 10 : r.segs[k]);
        let s = 0;
        while (s < N && kind((s + N - 1) % N) === kind(s)) s++;
        if (s === N) return [{ k0: 0, len: N, t: kind(0), full: true }];
        const out = [];
        for (let i = 0; i < N;) {
          const k = (s + i) % N, t = kind(k);
          let len = 1;
          while (i + len < N && kind((k + len) % N) === t) len++;
          out.push({ k0: k, len, t });
          i += len;
        }
        return out;
      }
      const colOf = (r, t) => (t === 10 ? PAPER : t === HAZ ? RED : THEMES[(r.stage - 1) % THEMES.length][0]);
      let grads = new Map();
      function grad(kind, col, sc) {
        const key = kind + col + sc.toFixed(2);
        let v = grads.get(key);
        if (!v) {
          v = g.createLinearGradient(CX - R_OUT * sc, 0, CX + R_OUT * sc, 0);
          if (kind === 't') { v.addColorStop(0, mix(col, 'w', 0.3)); v.addColorStop(0.42, col); v.addColorStop(1, mix(col, 'k', 0.22)); }
          else { v.addColorStop(0, mix(col, 'k', 0.12)); v.addColorStop(0.3, mix(col, 'k', 0.26)); v.addColorStop(1, mix(col, 'k', 0.55)); }
          grads.set(key, v);
        }
        return v;
      }
      function ringDraw(r, phase) {
        const front = phase !== 'back';
        const sy = r.y - cam, sc = scaleAt(sy), tl = tiltAt(sy), th = TH * sc;
        const base = rot + r.off;
        if (!r.runs) r.runs = runs(r);
        g.lineJoin = 'round'; g.lineCap = 'round';
        for (const run of r.runs) {
          if (run.t === GAP) continue;
          const col = colOf(r, run.t);
          const A0 = base + run.k0 * S, A1 = A0 + run.len * S;
          const cuts = [A0];
          for (let b = Math.PI / 2 + Math.ceil((A0 - Math.PI / 2) / Math.PI) * Math.PI; b < A1 - 1e-6; b += Math.PI) if (b > A0 + 1e-6) cuts.push(b);
          cuts.push(A1);
          for (let i = 0; i < cuts.length - 1; i++) {
            const a0 = cuts[i], a1 = cuts[i + 1];
            if ((Math.cos((a0 + a1) / 2) > 0) !== front) continue;
            const start = !run.full && i === 0, end = !run.full && i === cuts.length - 2;
            // a cut face only shows next to a gap, on the side that faces you
            const capS = start && r.segs[(run.k0 + N - 1) % N] === GAP && Math.sin(a0) > 0;
            const capE = end && r.segs[(run.k0 + run.len) % N] === GAP && Math.sin(a1) < 0;
            // where a piece is only split for drawing order, overlap a little so no seam shows
            const f0 = start ? a0 : a0 - 0.04, f1 = end ? a1 : a1 + 0.04;
            if (phase === 'side') {
              // the cut faces where the ring opens, then the outer side
              for (const [on, a] of [[capS, a0], [capE, a1]]) {
                if (!on) continue;
                g.beginPath(); arcTo(sy, a, a, R_IN, sc, tl, 0, true);
                const q = [P(sy, a, R_OUT, sc, tl), P(sy, a, R_OUT, sc, tl, th), P(sy, a, R_IN, sc, tl, th)];
                q.forEach((p) => g.lineTo(p[0], p[1]));
                g.closePath(); g.fillStyle = mix(col, 'k', 0.38); g.fill(); g.strokeStyle = K; g.lineWidth = 1.6; g.stroke();
              }
              g.beginPath(); arcTo(sy, f0, f1, R_OUT, sc, tl, 0, true); arcTo(sy, f1, f0, R_OUT, sc, tl, th);
              g.closePath(); g.fillStyle = grad('s', col, sc); g.fill();
              // a soft band of light along the middle of the side
              g.beginPath(); arcTo(sy, a0, a1, R_OUT, sc, tl, th * 0.3, true); arcTo(sy, a1, a0, R_OUT, sc, tl, th * 0.45);
              g.closePath(); g.fillStyle = 'rgba(255,255,255,.08)'; g.fill();
              g.beginPath(); arcTo(sy, a0, a1, R_OUT, sc, tl, th, true);
              if (start) seg(sy, a0, R_OUT, R_OUT, sc, tl, 0, th);
              if (end) seg(sy, a1, R_OUT, R_OUT, sc, tl, 0, th);
              g.strokeStyle = K; g.lineWidth = 2; g.stroke();
              continue;
            }
            // the top, with a shadow where it meets the pillar
            g.beginPath(); arcTo(sy, f0, f1, R_OUT, sc, tl, 0, true); arcTo(sy, f1, f0, R_IN, sc, tl, 0); g.closePath();
            g.fillStyle = grad('t', col, sc); g.fill();
            g.save(); g.clip();
            if (r.goal) {
              // the finish: a checkered ring
              g.fillStyle = 'rgba(35,31,42,.78)';
              for (let k = 1; k < N; k += 2) for (let band = 0; band < 2; band++) {
                const b0 = base + k * S - band * S, q0 = band ? R_IN + (R_OUT - R_IN) / 2 : R_IN, q1 = band ? R_OUT : R_IN + (R_OUT - R_IN) / 2;
                g.beginPath(); arcTo(sy, b0, b0 + S, q1, sc, tl, 0, true); arcTo(sy, b0 + S, b0, q0, sc, tl, 0); g.closePath(); g.fill();
              }
            }
            if (run.t === HAZ) {
              g.strokeStyle = 'rgba(35,31,42,.3)'; g.lineWidth = 4 * sc;
              g.beginPath();
              for (let x = CX - R_OUT * sc - 60; x < CX + R_OUT * sc; x += 11 * sc) { g.moveTo(x, sy + 60); g.lineTo(x + 60, sy - 60); }
              g.stroke();
            }
            g.translate(CX, sy); g.scale(1, tl);
            const rg = g.createRadialGradient(0, 0, R_IN * sc, 0, 0, (R_IN + 30) * sc);
            rg.addColorStop(0, 'rgba(35,31,42,.3)'); rg.addColorStop(1, 'rgba(35,31,42,0)');
            g.fillStyle = rg; g.fillRect(-R_OUT * sc, -R_OUT * sc, R_OUT * 2 * sc, R_OUT * 2 * sc);
            g.restore();
            if (front) { g.beginPath(); arcTo(sy, a0 + 0.04, a1 - 0.04, R_OUT - 5, sc, tl, 0, true); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2.2 * sc; g.stroke(); }
            g.beginPath(); arcTo(sy, a0, a1, R_OUT, sc, tl, 0, true);
            if (start) seg(sy, a0, R_IN, R_OUT, sc, tl, 0, 0);
            if (end) seg(sy, a1, R_IN, R_OUT, sc, tl, 0, 0);
            g.strokeStyle = K; g.lineWidth = 2; g.stroke();
          }
        }
        if (phase === 'side') return;
        // the ball's paint marks
        for (const p of r.splats) {
          const a = p.a + rot + r.off;
          if ((Math.cos(a) > 0) !== front || r.segs[Math.floor((((p.a % TAU) + TAU) % TAU) / S) % N] === GAP) continue;
          const [x, y] = P(sy, a, p.d, sc, tl);
          g.fillStyle = p.bad ? 'rgba(35,31,42,.75)' : mix(BALL, 'k', 0.08);
          g.beginPath(); g.ellipse(x, y, 10 * p.s * sc, 10 * p.s * sc * tl * 1.2, 0, 0, TAU); g.fill();
          for (let k = 0; k < 3; k++) {
            const [dx, dy] = P(sy, a + (k - 1) * 0.16, p.d + (k === 1 ? 16 : 10), sc, tl);
            g.beginPath(); g.ellipse(dx, dy, (2 + k) * p.s * sc * 0.8, (2 + k) * p.s * sc * tl, 0, 0, TAU); g.fill();
          }
        }
      }
      const SKY_SEED = Array.from({ length: 6 }, (_, i) => ({ f: (20 + i * 64 + fx() * 30) / W0, w: 10 + fx() * 14, o: fx() * 300 }));
      function pillar() {
        const y0 = -20, y1 = H + 20, w0 = R_IN * scaleAt(y0), w1 = R_IN * scaleAt(y1);
        const pg = g.createLinearGradient(CX - R_IN, 0, CX + R_IN, 0);
        pg.addColorStop(0, '#E4D8BE'); pg.addColorStop(0.28, '#FFFDF6'); pg.addColorStop(0.6, PAPER); pg.addColorStop(1, '#B9AB8C');
        g.beginPath(); g.moveTo(CX - w0, y0); g.lineTo(CX + w0, y0); g.lineTo(CX + w1, y1); g.lineTo(CX - w1, y1); g.closePath();
        g.fillStyle = pg; g.fill();
        g.strokeStyle = K; g.lineWidth = 2;
        g.beginPath(); g.moveTo(CX - w0, y0); g.lineTo(CX - w1, y1); g.moveTo(CX + w0, y0); g.lineTo(CX + w1, y1); g.stroke();
      }
      const outlined = (text, x, y, size, fill, weight) => {
        g.font = (weight || 900) + ' ' + size + 'px ' + FONT; g.textAlign = 'center'; g.lineJoin = 'round';
        g.lineWidth = Math.max(4, size / 6); g.strokeStyle = K;
        g.fillStyle = 'rgba(35,31,42,.35)'; g.fillText(text, x, y + Math.max(2, size / 14));
        g.strokeText(text, x, y); g.fillStyle = fill; g.fillText(text, x, y);
      };
      function rrect(x, y, w, hh, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + hh, r); g.arcTo(x + w, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
      function draw() {
        grads = grads.size > 400 ? new Map() : grads;
        const sk = SKIES[(stage - 1) % SKIES.length];
        const bg = g.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, sk[0]); bg.addColorStop(1, sk[1]);
        g.fillStyle = bg; g.fillRect(0, 0, W, H);
        // a soft light behind the tower
        const glow = g.createRadialGradient(CX, H * 0.38, 20, CX, H * 0.38, 300);
        glow.addColorStop(0, 'rgba(255,240,210,.22)'); glow.addColorStop(1, 'rgba(255,240,210,0)');
        g.fillStyle = glow; g.fillRect(0, 0, W, H);
        // far-away towers, moving slower than ours
        for (const t of SKY_SEED) {
          const x = t.f * W;
          if (Math.abs(x - CX) < 70) continue;
          g.fillStyle = 'rgba(251,246,234,.05)';
          g.fillRect(x - t.w / 2, 0, t.w, H);
          for (let y = ((t.o - cam * 0.35) % 90 + 90) % 90 - 20; y < H; y += 90) { g.beginPath(); g.ellipse(x, y, t.w * 2.2, t.w * 0.55, 0, 0, TAU); g.fill(); }
        }
        g.save();
        if (shake > 0) g.translate(Math.sin(shake * 40) * shake * 5, 0);
        const vis = [];
        for (let i = next; i < rings.length; i++) { const r = rings[i]; if (r.y - cam > H + 80) break; if (r.y - cam > -80) vis.push(r); }
        for (let i = vis.length - 1; i >= 0; i--) ringDraw(vis[i], 'back');
        pillar();
        // each ring casts a shadow on the pillar just below it
        for (const r of vis) {
          const sy = r.y - cam, sc = scaleAt(sy), w = R_IN * sc;
          const sg = g.createLinearGradient(0, sy, 0, sy + 44 * sc);
          sg.addColorStop(0, 'rgba(35,31,42,.4)'); sg.addColorStop(1, 'rgba(35,31,42,0)');
          g.fillStyle = sg; g.fillRect(CX - w + 1, sy, w * 2 - 2, 44 * sc);
        }
        for (let i = vis.length - 1; i >= 0; i--) { ringDraw(vis[i], 'side'); ringDraw(vis[i], 'top'); }
        drawBall();
        for (const b of bits) {
          g.save(); g.translate(b.x, b.y - cam); g.rotate(b.r); g.globalAlpha = Math.min(1, b.life * 2);
          const w = 20 * b.s, hh = 8 * b.s;
          g.fillStyle = mix(b.col, 'k', 0.35); g.fillRect(-w / 2, -hh / 2 + 4 * b.s, w, hh);
          g.fillStyle = b.col; g.fillRect(-w / 2, -hh / 2, w, hh);
          g.strokeStyle = K; g.lineWidth = 1.5; g.strokeRect(-w / 2, -hh / 2, w, hh + 4 * b.s);
          g.restore();
        }
        for (const f of floats) { g.globalAlpha = Math.min(1, f.t * 2); outlined(f.text, CX + 46 + f.x, f.y - cam - 30 - (1 - f.t) * 40, 18, '#F2C641', 900); g.globalAlpha = 1; }
        g.restore();
        // fog at the bottom: the tower fades into the depth
        const fog = g.createLinearGradient(0, H * 0.62, 0, H);
        fog.addColorStop(0, 'rgba(0,0,0,0)'); fog.addColorStop(1, sk[1]);
        g.globalAlpha = 0.75; g.fillStyle = fog; g.fillRect(0, H * 0.62, W, H * 0.38); g.globalAlpha = 1;
        // the score, the stage and how far down you are
        hud();
        if (pop) outlined(pop.text, W / 2, top + 158 - (calm ? 0 : (1 - pop.t) * 20), 26, '#F2C641');
        if (stageT > 0) { g.globalAlpha = Math.min(1, stageT); outlined(T('Stage ', 'Etappe ') + stage, W / 2, H / 2 - 70, 34, PAPER); g.globalAlpha = 1; }
      }
      function drawBall() {
        const bsy = ball.y - cam, sc = scaleAt(bsy), tl = tiltAt(bsy), br = BR * sc;
        const fy = bsy + RB * sc * tl;
        const glowing = state === 'play' && smashing();
        // the shadow on the ring below, smaller and lighter the higher the ball is
        const r = rings[next];
        if (r && !r.gone && r.segs[segAt(r)] !== GAP || (r && r.goal)) {
          const rsy = r.y - cam, rsc = scaleAt(rsy), k = Math.max(0, 1 - (r.y - ball.y) / 260);
          const [x, y] = P(rsy, 0, RB, rsc, tiltAt(rsy));
          g.fillStyle = `rgba(35,31,42,${0.12 + 0.3 * k})`;
          g.beginPath(); g.ellipse(x, y, br * (0.5 + 0.5 * k), br * (0.5 + 0.5 * k) * tiltAt(rsy) * 1.3, 0, 0, TAU); g.fill();
        }
        for (const t of trail) {
          const s2 = t.y - cam, c2 = scaleAt(s2);
          g.fillStyle = `rgba(242,198,65,${t.life * 1.6})`;
          g.beginPath(); g.arc(CX, s2 + RB * c2 * tiltAt(s2) - BR * c2, BR * c2 * (0.4 + t.life * 2.4), 0, TAU); g.fill();
        }
        const sq = ball.sq * 0.35;
        const cy = fy - br * (1 - sq);
        if (glowing) {
          const gg = g.createRadialGradient(CX, cy, br, CX, cy, br * 2.4);
          gg.addColorStop(0, 'rgba(242,198,65,.6)'); gg.addColorStop(1, 'rgba(242,198,65,0)');
          g.fillStyle = gg; g.beginPath(); g.arc(CX, cy, br * 2.4, 0, TAU); g.fill();
        }
        const col = glowing ? '#F2C641' : BALL;
        const bg = g.createRadialGradient(CX - br * 0.4, cy - br * 0.45, br * 0.1, CX, cy, br * 1.1);
        bg.addColorStop(0, mix(col, 'w', 0.65)); bg.addColorStop(0.45, col); bg.addColorStop(1, mix(col, 'k', 0.35));
        g.fillStyle = bg;
        g.beginPath(); g.ellipse(CX, cy, br * (1 + sq), br * (1 - sq), 0, 0, TAU); g.fill();
        g.strokeStyle = K; g.lineWidth = 2; g.stroke();
        g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(CX - br * 0.38, cy - br * 0.42, br * 0.28, br * 0.18, -0.6, 0, TAU); g.fill();
      }
      function hud() {
        const cur = rings[next] || rings[rings.length - 1];
        const len = lvl ? lvN : stageLen(stage), done = lvl ? Math.min(next, lvN) : Math.min(passedInStage, len - 1);
        const f = Math.max(0, Math.min(1, done / Math.max(1, len - 1)));
        const x0 = CX - 116, x1 = CX + 116, y = top + 26, bh = 14;
        // the progress track: a pill in the house style
        g.fillStyle = 'rgba(35,31,42,.35)'; rrect(x0, y - bh / 2 + 3, x1 - x0, bh, bh / 2); g.fill();
        g.fillStyle = 'rgba(251,246,234,.9)'; rrect(x0, y - bh / 2, x1 - x0, bh, bh / 2); g.fill();
        if (f > 0) {
          g.save(); rrect(x0, y - bh / 2, x1 - x0, bh, bh / 2); g.clip();
          g.fillStyle = THEMES[((cur ? cur.stage : stage) - 1) % THEMES.length][0]; g.fillRect(x0, y - bh / 2, (x1 - x0) * f, bh);
          g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x0, y - bh / 2 + 2, (x1 - x0) * f, 3);
          g.restore();
        }
        g.strokeStyle = K; g.lineWidth = 2; rrect(x0, y - bh / 2, x1 - x0, bh, bh / 2); g.stroke();
        const badge = (x, text, on) => {
          const s = 32;
          g.fillStyle = 'rgba(35,31,42,.35)'; rrect(x - s / 2, y - s / 2 + 3, s, s, 10); g.fill();
          g.fillStyle = on ? '#F2C641' : PAPER; rrect(x - s / 2, y - s / 2, s, s, 10); g.fill();
          g.strokeStyle = K; g.lineWidth = 2; g.stroke();
          g.fillStyle = K; g.font = '900 15px ' + FONT; g.textAlign = 'center'; g.fillText(text, x, y + 5.5);
        };
        if (lvl) { badge(x0 - 24, String(ctx.session.level || 1), true); badge(x1 + 24, '★', false); }
        else { badge(x0 - 24, String(stage), true); badge(x1 + 24, String(stage + 1), false); }
        if (state === 'ready') return;
        outlined(String(score), W / 2, top + 92, 46, PAPER);
        if (state === 'play' && fall >= 2) {
          const text = (smashing() ? T('Smash ×', 'Doorbraak ×') : T('Fall ×', 'Val ×')) + fall;
          g.font = '900 14px ' + FONT;
          const w = g.measureText(text).width + 22;
          g.fillStyle = 'rgba(35,31,42,.35)'; rrect(W / 2 - w / 2, top + 106 + 3, w, 24, 12); g.fill();
          g.fillStyle = smashing() ? '#F2C641' : PAPER; rrect(W / 2 - w / 2, top + 106, w, 24, 12); g.fill();
          g.strokeStyle = K; g.lineWidth = 2; g.stroke();
          g.fillStyle = K; g.textAlign = 'center'; g.fillText(text, W / 2, top + 123);
        }
      }
      // in and out of full screen, and a phone turned or its browser bars sliding away: the scene follows the screen
      if (typeof ResizeObserver === 'function') {
        const ro = new ResizeObserver(() => requestAnimationFrame(fill));
        ro.observe(wrap);
        ctx.cleanup(() => ro.disconnect());
      }
      ctx.on(window, 'resize', fill);
      fill();
    },
  });
})();
