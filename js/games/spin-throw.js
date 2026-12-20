/* Spin Throw: tap to throw darts into a spinning target. Stick them all without hitting another dart to break it. */
(function (App) {
  'use strict';
  const T = App.T;
  const css = `
  .st-wrap { max-width: min(420px, calc((100vh - 230px) * 360 / 560 + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px; background: var(--p-wood); box-shadow: 0 4px 0 var(--st-sh); --st-sh: var(--ill-shadow); cursor: pointer; user-select: none; -webkit-user-select: none; touch-action: manipulation; }
  [data-theme="dark"] .st-wrap { --st-sh: rgba(0, 0, 0, .6); }
  .st-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .st-wrap .overlay { inset: 8px; border-radius: 10px; background: rgba(35, 31, 42, .25); backdrop-filter: none; }
  .st-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; text-align: center; max-width: 260px; }
  .st-wrap .overlay p { color: #5b5560; }
  .st-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;
  const W = 360, H = 560, CX = 180, CY = 212, R0 = 82, DL = 64, SINK = 11, DART_Y = 486, COMBO_T = 0.6;
  const TAU = Math.PI * 2;
  const K = '#231F2A';
  /* Sandbox values (docs/game-contract.md). The dart is snapped to the rim the frame its tip passes it, so even the
     fastest throw (4000 px/s × 0.05 s = 200 px a frame) cannot fly through the target. The number of darts and fixed
     darts on a target is capped by the spacing (300° / spacing), so there is always room for every dart. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'spin', name: T('Spin speed', 'Draaisnelheid'), desc: T('How fast the targets turn.', 'Hoe snel de schijven draaien.'), min: 0.8, max: 5, step: 0.1, def: 2.4, fmt: pct(2.4) },
    { key: 'flight', name: T('Dart speed', 'Snelheid van de pijl'), desc: T('How fast a thrown dart flies to the target.', 'Hoe snel een gegooide pijl naar de schijf vliegt.'), min: 700, max: 4000, step: 100, def: 2300, fmt: pct(2300) },
    { key: 'darts', name: T('Darts per target', 'Pijlen per schijf'), desc: T('Darts on the first target; later targets get more.', 'Pijlen bij de eerste schijf; latere schijven krijgen er meer.'), min: 3, max: 12, step: 1, def: 6, restart: true },
    { key: 'gap', name: T('Dart spacing', 'Ruimte tussen pijlen'), desc: T('How far apart two darts must land. More is harder.', 'Hoe ver twee pijlen uit elkaar moeten zitten. Meer is moeilijker.'), min: 3, max: 16, step: 0.5, def: 8, fmt: (v) => v + '°' },
    { key: 'gems', name: T('Gem chance', 'Kans op edelstenen'), desc: T('How often a target has gems on its edge.', 'Hoe vaak er edelstenen op de rand van een schijf zitten.'), min: 0, max: 1, step: 0.05, def: 0.5, fmt: (v) => Math.round(v * 100) + '%' },
    { key: 'lives', name: T('Lives', 'Levens'), min: 1, max: 5, step: 1, def: 1, restart: true },
  ];
  /* The boss targets, one every 5th target, in turn. */
  const BOSSES = [
    { look: 'iron', pattern: 'jerk', name: T('Iron wheel', 'IJzeren wiel') },
    { look: 'ice', pattern: 'frenzy', name: T('Ice disc', 'IJsschijf') },
    { look: 'lava', pattern: 'surge', name: T('Lava ring', 'Lavaring') },
    { look: 'clock', pattern: 'tick', name: T('Clockwork', 'Uurwerk') },
  ];
  const LOOKS = ['wood', 'bull', 'walnut'];
  const DART_COLS = [['#3A78C9', '#F2C641'], ['#2E9C9A', '#E0679A'], ['#7B5CC8', '#EE8E33'], ['#4E9F5E', '#F6EBD3'], ['#D6453D', '#F2C641']];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

  /* The illustrated tile (same build as js/shell/gameart.js): a wooden target with three darts in it and a gem. */
  const artDart = (deg, col, fl) => {
    const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), P = (r, o) => (24 + r * c - o * s).toFixed(2) + ' ' + (21 + r * s + o * c).toFixed(2);
    return `<path d="M${P(10, 0)}L${P(19, 0)}" fill="none" stroke="${K}" stroke-width="4.4" stroke-linecap="round"/><path d="M${P(10, 0)}L${P(19, 0)}" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round"/>` +
      `<path d="M${P(17, 0)}L${P(22, -3.6)}L${P(20.5, 0)}L${P(22, 3.6)}z" fill="${fl}" stroke="${K}" stroke-width="1.5" stroke-linejoin="round"/>`;
  };
  const ART = '<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" stroke="#231F2A" stroke-width="2"/><path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
    '<ellipse cx="24" cy="41.5" rx="13" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
    artDart(-135, '#3A78C9', '#F2C641') + artDart(-25, '#2E9C9A', '#E0679A') + artDart(150, '#7B5CC8', '#EE8E33') +
    '<circle cx="24" cy="21" r="13" fill="#A8743F" stroke="#231F2A" stroke-width="2"/><circle cx="24" cy="21" r="10.4" fill="#D9A86C"/>' +
    '<circle cx="24" cy="21" r="6.6" fill="none" stroke="#B98149" stroke-width="1.3"/><circle cx="24" cy="21" r="2.6" fill="#8A5A2B" stroke="#231F2A" stroke-width="1.3"/>' +
    '<path d="M16.5 15.5a10 10 0 0 1 5-3.6" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.6" stroke-linecap="round"/>' +
    '<path d="M30.5 29.2l3.2 3.6-3.2 3.6-3.2-3.6z" fill="#7FD3E8" stroke="#231F2A" stroke-width="1.5" stroke-linejoin="round"/><path d="M29.4 31.6l1.1-1.2" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>' +
    '<path d="M36.5 4.5a17 17 0 0 1 6.5 7M40.5 15.5l.8 2.6" fill="none" stroke="#F6EBD3" stroke-width="1.4" stroke-linecap="round"/>';

  App.register({
    id: 'spin-throw',
    name: T('Spin Throw', 'Draaischijf'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-10',
    badge: T('New', 'Nieuw'),
    desc: T('Throw darts into a spinning target, but never hit a dart that is already there.', 'Gooi pijlen in een draaiende schijf, maar raak nooit een pijl die er al in zit.'),
    tags: 'spin throw darts knife target timing tap arcade draaischijf pijlen gooien schijf mes timing tikken knife hit',
    icon: '<circle cx="12" cy="9" r="6"/><circle cx="12" cy="9" r="1.6"/><path d="M12 15v7M10.2 20.5 12 22l1.8-1.5M7.6 4.6 4.5 1.8M16.4 4.6l3.1-2.8"/>',
    art: ART,
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ' + v, 'Record ' + v) : null; },
    controls: [
      { keys: ['Space', 'Enter'], pad: 'A', touch: T('Tap', 'Tikken'), do: T('Throw a dart', 'Pijl gooien') },
    ],
    help: T(`<p>A target spins in the middle. Tap (or press space) to throw a dart straight up. It sticks in the target and spins along with it.</p>
      <p>Stick <b>every dart</b> from your stack to break the target and go on to the next one. But if your dart hits a dart that is already in the target, it bounces off and your run is over.</p>
      <p>Hit the <b>gems</b> on the edge for bonus points, and throw quickly one after another for a <b>combo</b>. Every 5th target is a <b>boss</b> with a nasty way of spinning.</p>`,
    `<p>In het midden draait een schijf. Tik (of druk op spatie) om een pijl recht omhoog te gooien. Hij blijft in de schijf steken en draait mee.</p>
      <p>Krijg <b>al je pijlen</b> erin om de schijf te breken en door te gaan naar de volgende. Maar raakt je pijl een pijl die er al in zit, dan stuitert hij terug en is het afgelopen.</p>
      <p>Raak de <b>edelstenen</b> op de rand voor bonuspunten, en gooi snel achter elkaar voor een <b>combo</b>. Elke 5e schijf is een <b>eindbaas</b> die gemeen draait.</p>`),
    achievements: [
      { id: 'stage10', name: T('Sharp shooter', 'Scherpschutter'), desc: T('Reach target 10.', 'Haal schijf 10.'), icon: 'flag', test: (e) => e.data && e.data.stage >= 10 },
      { id: 'stage20', name: T('Dart master', 'Pijlenmeester'), desc: T('Reach target 20.', 'Haal schijf 20.'), icon: 'crown', test: (e) => e.data && e.data.stage >= 20 },
      { id: 'boss', name: T('Boss breaker', 'Bazenbreker'), desc: T('Break a boss target.', 'Breek een eindbaas.'), icon: 'trophy', test: (e) => e.data && e.data.bosses >= 1 },
      { id: 'boss3', name: T('Wheel smasher', 'Wielenbreker'), desc: T('Break three boss targets in one run.', 'Breek drie eindbazen in één potje.'), icon: 'medal', test: (e) => e.data && e.data.bosses >= 3 },
      { id: 'gems5', name: T('Gem collector', 'Edelsteenjager'), desc: T('Hit 5 gems in one run.', 'Raak 5 edelstenen in één potje.'), icon: 'starFill', test: (e) => e.data && e.data.gems >= 5 },
      { id: 'combo8', name: T('Rapid fire', 'Snelvuur'), desc: T('Get a combo of 8.', 'Haal een combo van 8.'), icon: 'flame', test: (e) => e.data && e.data.chain >= 8 },
    ],
    css,
    tune: TUNE,
    tutorial: {
      seed: 2026,
      steps: [
        { target: '.st-wrap', waitFor: 'stick', text: T('Tap the target (or press space) to start, then tap again to throw a dart.', 'Tik op de schijf (of druk op spatie) om te beginnen en tik nog eens om een pijl te gooien.') },
        { target: '.st-wrap', text: T('Stick all darts to break the target. Never hit a dart that is already in it!', 'Krijg alle pijlen erin om de schijf te breken. Raak nooit een pijl die er al in zit!') },
      ],
    },

    mount(root, ctx) {
      const { h } = ctx;
      const calm = App.reducedMotion();
      const lv = ctx.option('level', 'normal');
      const DIFF = { easy: { speed: 0.8, tol: 0.8, darts: -1 }, normal: { speed: 1, tol: 1, darts: 0 }, hard: { speed: 1.2, tol: 1.15, darts: 1 } }[lv] || { speed: 1, tol: 1, darts: 0 };
      const bestKey = lv === 'normal' ? 'score' : 'score:' + lv;
      const best = ctx.best(bestKey) || 0;
      const bar = ctx.bar([{ key: 's', label: T('Points', 'Punten'), value: 0, hl: true }, { key: 'n', label: T('Target', 'Schijf'), value: 1 }, { key: 'b', label: T('Best', 'Record'), value: best || '–' }]);
      root.appendChild(bar);
      if (!ctx.locked || 'level' in ctx.session.options) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const { wrap, g } = ctx.canvas(W, H);
      wrap.classList.add('st-wrap');
      root.appendChild(h('div', { class: 'st-hint' }, T('Tap the target or press space to throw', 'Tik op de schijf of druk op spatie om te gooien')));

      // Every target gets its own generator from one seed, so target n is the same for everyone (daily, duels) however
      // many gems or particles came before it. Effects use their own generator and never touch the targets.
      const seed = ctx.rand(2147483647);
      const fxr = App.makeRng(seed ^ 0x5bd1e995);
      const fr = (a, b) => a + fxr.next() * (b - a);

      let st = null, rot = 0, state = 'ready', pausedFrom = null, wait = 0, clock = 0;
      let fly = null, buffered = false, reload = 0, kick = 0, flash = 0, redFlash = 0, appear = 1, shake = 0;
      let score = 0, thrown = 0, gems = 0, chain = 0, bestChain = 0, lastStick = -9, bosses = 0, cleared = 0, comboShow = 0;
      let lives = ctx.tune('lives');
      const maxLives = lives;
      let parts = [], pieces = [], loose = [], pops = [];

      const tolRad = () => (ctx.tune('gap') * DIFF.tol * Math.PI) / 180;

      function makeStage(n) {
        const r = App.makeRng((seed + n * 7919) >>> 0);
        const boss = n % 5 === 0;
        const bt = boss ? BOSSES[(n / 5 - 1) % BOSSES.length] : null;
        const tolDeg = ctx.tune('gap') * DIFF.tol;
        const cap = Math.max(3, Math.floor(300 / tolDeg));
        const N = clamp(ctx.tune('darts') + DIFF.darts + Math.floor((n - 1) / 3) + (boss ? 2 : 0), 3, Math.min(16, cap));
        let obsN = n < 3 ? 0 : Math.min(5, Math.floor((n - 1) / 3)) + (boss ? 2 : 0) + r.int(2);
        obsN = clamp(obsN, 0, Math.min(7, cap - N));
        const tol = (tolDeg * Math.PI) / 180;
        const stuck = [];
        for (let tries = 0; stuck.length < obsN && tries < 300; tries++) {
          const a = r.next() * TAU;
          if (stuck.every((s) => Math.abs(angDiff(a, s.a)) > tol * 2.4)) stuck.push({ a, obs: true, col: ['#8a8190', '#5b5560'] });
        }
        const gemList = [];
        const gemN = boss ? 2 : r.next() < ctx.tune('gems') ? 1 + (r.next() < 0.4 ? 1 : 0) + (n >= 8 && r.next() < 0.3 ? 1 : 0) : 0;
        for (let tries = 0; gemList.length < gemN && tries < 300; tries++) {
          const a = r.next() * TAU;
          if (stuck.every((s) => Math.abs(angDiff(a, s.a)) > tol * 1.8) && gemList.every((q) => Math.abs(angDiff(a, q.a)) > 0.6)) gemList.push({ a, alive: true });
        }
        let pattern = 'steady';
        if (boss) pattern = bt.pattern;
        else if (n >= 3) pattern = r.pick(['reverse', 'pulse', 'stopgo', 'wobble'].slice(0, n >= 8 ? 4 : n >= 6 ? 3 : n >= 4 ? 2 : 1).concat(n < 5 ? ['steady'] : []));
        return {
          n, boss, bt, N, left: N, stuck, gems: gemList, pattern, t: 0,
          P: 3 + r.next() * 2.4, dir: r.next() < 0.5 ? 1 : -1,
          speedF: Math.min(1.9, 1 + 0.045 * (n - 1)) * (boss ? 1.08 : 1),
          R: boss ? R0 + 4 : R0, look: boss ? bt.look : LOOKS[(n - 1) % LOOKS.length],
        };
      }
      /* Angular speed (as a part of the spin speed) at time t in the target's spin pattern. */
      function spinAt(s, t) {
        const P = s.P, w = (p) => Math.sin((TAU * t) / p);
        switch (s.pattern) {
          case 'reverse': return clamp(1.8 * Math.cos((TAU * t) / P), -1, 1);
          case 'pulse': return 0.3 + 1.1 * (0.5 - 0.5 * Math.cos((TAU * t) / P));
          case 'stopgo': { const ph = (t / P) % 1; return ph < 0.6 ? 1.6 * Math.sin((Math.PI * ph) / 0.6) : 0; }
          case 'wobble': return 0.5 + 1.25 * w(P);
          case 'jerk': { const p = P * 0.7, ph = (t / p) % 1, sg = Math.floor(t / p) % 2 ? -1 : 1; return ph < 0.55 ? sg * 1.8 * Math.sin((Math.PI * ph) / 0.55) : 0; }
          case 'frenzy': return clamp(2 * Math.cos((TAU * t) / P), -1, 1) * (0.75 + 0.55 * w(P * 0.37));
          case 'surge': return 0.4 + 1.2 * w(P) + 0.35 * w(P * 0.29);
          case 'tick': { const ph = (t / 0.5) % 1, sg = Math.floor(t / 4) % 2 ? -1 : 1; return ph < 0.35 ? sg * 2.6 * Math.sin((Math.PI * ph) / 0.35) : 0; }
          default: return 1;
        }
      }

      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(T('Tap to start', 'Tik om te starten'), T('Stick every dart, but never hit another one', 'Krijg elke pijl erin, maar raak nooit een andere'));

      function startStage(n) {
        st = makeStage(n);
        rot = fr(0, TAU);
        fly = null; buffered = false; reload = 0.2; appear = calm ? 1 : 0;
        bar.set('n', n);
        if (st.boss) { ctx.tone(196, 0.25, 'sawtooth', 0.035); ctx.timeout(() => ctx.tone(147, 0.35, 'sawtooth', 0.035), 160); }
      }
      startStage(1);

      function act() {
        if (state === 'ready') { state = 'play'; ov.remove(); ctx.sfx.tap(); return; }
        if (state === 'paused') { state = pausedFrom; ov.remove(); return; }
        if (state !== 'play') return;
        if (fly || reload > 0) { buffered = true; return; }
        throwDart();
      }
      function throwDart() {
        if (!st || st.left <= 0) return;
        buffered = false;
        const k = (st.N - st.left) % DART_COLS.length;
        fly = { y: DART_Y, col: DART_COLS[k] };
        st.left--; thrown++;
        ctx.tone(900, 0.05, 'sine', 0.025);
        ctx.timeout(() => ctx.tone(1300, 0.04, 'sine', 0.02), 25);
      }
      const pop = (x, y, text, col, big) => pops.push({ x, y, text, col: col || '#FBF6EA', life: 1, big });
      function splinters(x, y, n, cols, spd) {
        for (let i = 0; i < n; i++) {
          const a = fr(-Math.PI, 0) + (spd < 0 ? Math.PI : 0);
          const v = fr(80, 260) * Math.abs(spd || 1);
          parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: fr(0.4, 0.8), max: 0.8, col: cols[i % cols.length], r: fr(1.5, 3.5), rot: fr(0, TAU), vr: fr(-12, 12) });
        }
      }

      function contact() {
        const a = (((Math.PI / 2 - rot) % TAU) + TAU) % TAU;
        const tol = tolRad();
        const col = fly.col;
        fly = null;
        const hit = st.stuck.find((s) => Math.abs(angDiff(a, s.a)) < tol);
        const yHit = CY + st.R;
        if (hit) {
          // bounce off: the dart flips away and the run (or a life) is over
          loose.push({ x: CX, y: yHit + 10, vx: (angDiff(a, hit.a) >= 0 ? -1 : 1) * fr(120, 200), vy: fr(-260, -180), r: -Math.PI / 2, vr: fr(10, 16) * (fxr.next() < 0.5 ? -1 : 1), col });
          splinters(CX, yHit + 8, 10, ['#FBF6EA', '#cfc7d6', '#F2C641'], -1);
          ctx.tone(1500, 0.05, 'square', 0.03);
          ctx.timeout(() => ctx.sfx.bad(), 60);
          ctx.vibrate([30, 40, 60]);
          redFlash = 1; shake = calm ? 0 : 1; chain = 0;
          return die();
        }
        st.stuck.push({ a, col });
        kick = 1; flash = 1;
        reload = 0.07;
        // combo: quick throws one after another
        if (clock - lastStick < COMBO_T) chain++; else chain = 0;
        lastStick = clock;
        bestChain = Math.max(bestChain, chain);
        const pts = 10 + 5 * Math.min(chain, 8);
        score += pts;
        if (chain >= 1) { comboShow = 1; ctx.tone(520 + Math.min(chain, 10) * 70, 0.07, 'triangle', 0.05); }
        pops = pops.filter((p) => p.big); // a quick run of darts shows one number at a time
        pop(CX + 34, yHit + 18, '+' + pts, chain >= 1 ? '#F2C641' : '#FBF6EA');
        splinters(CX, yHit, 7, woodCols(st.look), -1);
        ctx.tone(160, 0.07, 'triangle', 0.08);
        ctx.tone(95, 0.06, 'square', 0.02);
        ctx.vibrate(10);
        ctx.tutorialStep('stick');
        // gems on the rim near the dart
        for (const q of st.gems) {
          if (!q.alive || Math.abs(angDiff(a, q.a)) > Math.max(tol * 1.25, 0.13)) continue;
          q.alive = false; gems++;
          score += 40;
          pop(CX - 30, yHit - 6, '+40', '#7FD3E8', true);
          splinters(CX, yHit - 2, 14, ['#7FD3E8', '#FBF6EA', '#3A78C9'], -1.3);
          ctx.tone(1320, 0.08, 'sine', 0.05);
          ctx.timeout(() => ctx.tone(1760, 0.12, 'sine', 0.05), 70);
        }
        bar.set('s', score);
        if (best && score > best) bar.set('b', score);
        if (st.stuck.filter((s) => !s.obs).length >= st.N) clear();
      }

      function clear() {
        state = 'clear'; wait = st.boss ? 1.7 : 1.15;
        cleared++;
        const bonus = 20 * st.n + (st.boss ? 150 : 0);
        score += bonus;
        if (st.boss) bosses++;
        bar.set('s', score);
        if (best && score > best) bar.set('b', score);
        // break the target into wedges, and every dart flies off
        const n = 8, sp = calm ? 0.12 : 1;
        for (let i = 0; i < n; i++) {
          const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, mid = (a0 + a1) / 2 + rot;
          const v = fr(160, 280) * sp;
          pieces.push({ a0, a1, x: CX, y: CY, vx: Math.cos(mid) * v, vy: Math.sin(mid) * v - 140 * sp, r: rot, vr: fr(-5, 5) * sp, life: 1.3, look: st.look, R: st.R });
        }
        for (const s of st.stuck) {
          const wa = s.a + rot, v = fr(220, 380) * sp;
          loose.push({ x: CX + Math.cos(wa) * (st.R + 20), y: CY + Math.sin(wa) * (st.R + 20), vx: Math.cos(wa) * v, vy: Math.sin(wa) * v - 120 * sp, r: wa, vr: fr(-8, 8) * sp, col: s.col, obs: s.obs });
        }
        splinters(CX, CY, calm ? 12 : 34, woodCols(st.look), -1.6);
        splinters(CX, CY, calm ? 8 : 20, woodCols(st.look), 1.6);
        pop(CX, CY - 10, st.boss ? T('Boss broken!', 'Eindbaas gebroken!') : T('Target cleared!', 'Schijf gebroken!'), '#F2C641', true);
        pop(CX, CY + 22, '+' + bonus, '#FBF6EA', true);
        st.gone = true;
        if (st.boss) ctx.sfx.win();
        else [330, 440, 554, 660].forEach((f, i) => ctx.timeout(() => ctx.tone(f, 0.1, 'triangle', 0.06), i * 55));
        ctx.tone(110, 0.2, 'sawtooth', 0.04);
        ctx.vibrate(st.boss ? [20, 30, 60] : 25);
        chain = 0;
      }

      function die() {
        state = 'dead';
        lives--;
        wait = lives > 0 ? 1.1 : 1.2;
        if (lives > 0) pop(CX, CY + st.R + 150, lives === 1 ? T('1 life left', 'Nog 1 leven') : T(lives + ' lives left', 'Nog ' + lives + ' levens'), '#FBF6EA', true);
      }
      function end() {
        state = 'over';
        ctx.setBest(bestKey, score, 'max');
        const reached = st.n;
        ctx.finish({
          win: cleared > 0 ? true : undefined, score,
          data: { stage: reached, cleared, bosses, gems, chain: bestChain },
          title: score > best && best ? T('New best', 'Nieuw record') : T('Bounced off', 'Teruggekaatst'),
          text: cleared === 1 ? T('You broke 1 target and scored ' + score + ' points.', 'Je brak 1 schijf en scoorde ' + score + ' punten.') : T('You broke ' + cleared + ' targets and scored ' + score + ' points.', 'Je brak ' + cleared + ' schijven en scoorde ' + score + ' punten.'),
          stats: [[T('Points', 'Punten'), score], [T('Target', 'Schijf'), reached], [T('Bosses', 'Eindbazen'), bosses], [T('Gems', 'Edelstenen'), gems], [T('Best combo', 'Beste combo'), bestChain], [T('Darts thrown', 'Pijlen gegooid'), thrown]],
        });
      }

      ctx.on(wrap, 'pointerdown', (e) => { e.preventDefault(); act(); });
      ctx.keys((e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) act(); } });
      ctx.on(document, 'visibilitychange', () => {
        if (document.hidden && (state === 'play' || state === 'clear' || state === 'dead')) { pausedFrom = state; state = 'paused'; showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); }
      });

      ctx.loop((dt) => {
        if (state !== 'paused' && state !== 'over') update(dt);
        draw();
      });

      function update(dt) {
        clock += dt;
        if (st && !st.gone) {
          st.t += dt;
          rot += spinAt(st, st.t) * st.dir * ctx.tune('spin') * DIFF.speed * st.speedF * (state === 'ready' ? 0.5 : 1) * dt;
        }
        appear = Math.min(1, appear + dt * 3.2);
        kick = Math.max(0, kick - dt * 9);
        flash = Math.max(0, flash - dt * 5);
        redFlash = Math.max(0, redFlash - dt * 1.6);
        shake = Math.max(0, shake - dt * 3);
        comboShow = Math.max(0, comboShow - dt * 1.2);
        reload = Math.max(0, reload - dt);
        if (fly) {
          fly.y -= ctx.tune('flight') * dt;
          if (fly.y <= CY + st.R) contact();
        }
        if (state === 'play' && !fly && buffered && reload <= 0) throwDart();
        for (const p of parts) { p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt; }
        parts = parts.filter((p) => p.life > 0);
        for (const p of pieces) { p.vy += 700 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.life -= dt; }
        pieces = pieces.filter((p) => p.life > 0 && p.y < H + 140);
        for (const d of loose) { d.vy += 1100 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.r += d.vr * dt; }
        loose = loose.filter((d) => d.y < H + 100);
        for (const p of pops) { p.y -= 34 * dt; p.life -= dt * (p.big ? 0.8 : 1.3); }
        pops = pops.filter((p) => p.life > 0);
        if (state === 'clear' || state === 'dead') {
          wait -= dt;
          if (wait <= 0) {
            if (state === 'clear') { state = 'play'; startStage(st.n + 1); }
            else if (lives > 0) { state = 'play'; const keep = st.n; loose = []; startStage(keep); }
            else end();
          }
        }
      }

      /* ---------- drawing ---------- */
      function woodCols(look) {
        return { wood: ['#D9A86C', '#A8743F', '#EBC48E'], bull: ['#F6EBD3', '#D6453D', '#A8743F'], walnut: ['#8A5A2B', '#5e3b1c', '#B98149'], iron: ['#8a939c', '#5d6670', '#cfd5db'], ice: ['#c9ecf8', '#7FD3E8', '#ffffff'], lava: ['#EE8E33', '#D6453D', '#F2C641'], clock: ['#E2B955', '#B8862F', '#F6EBD3'] }[look];
      }
      function dart(col, ghost) {
        // a dart along +x: tip at 0, tail at DL
        g.lineJoin = 'round'; g.lineCap = 'round';
        g.fillStyle = '#d9dde2'; g.strokeStyle = K; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(13, -2.2); g.lineTo(13, 2.2); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = ghost ? '#6a6370' : '#3b3640';
        g.beginPath(); g.rect(13, -3.6, 15, 7.2); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1;
        g.beginPath(); for (let x = 16; x < 27; x += 3) { g.moveTo(x, -3); g.lineTo(x, 3); } g.stroke();
        g.fillStyle = col[0]; g.strokeStyle = K; g.lineWidth = 1.5;
        g.beginPath(); g.rect(28, -1.6, 24, 3.2); g.fill(); g.stroke();
        g.fillStyle = col[1];
        g.beginPath(); g.moveTo(46, -1.5); g.lineTo(DL, -9); g.lineTo(DL - 3, -1.5); g.closePath(); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(46, 1.5); g.lineTo(DL, 9); g.lineTo(DL - 3, 1.5); g.closePath(); g.fill(); g.stroke();
      }
      function disc(look, R, t) {
        const c = woodCols(look);
        g.lineWidth = 3; g.strokeStyle = K;
        if (look === 'clock') {
          // a brass gear with teeth
          g.fillStyle = c[1];
          g.beginPath();
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * TAU, d = TAU / 64;
            g.lineTo(Math.cos(a - d * 1.4) * (R - 4), Math.sin(a - d * 1.4) * (R - 4));
            g.lineTo(Math.cos(a - d) * (R + 5), Math.sin(a - d) * (R + 5));
            g.lineTo(Math.cos(a + d) * (R + 5), Math.sin(a + d) * (R + 5));
            g.lineTo(Math.cos(a + d * 1.4) * (R - 4), Math.sin(a + d * 1.4) * (R - 4));
          }
          g.closePath(); g.fill(); g.stroke();
        } else {
          g.fillStyle = c[1]; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); g.stroke();
        }
        g.fillStyle = c[0]; g.beginPath(); g.arc(0, 0, R - 7, 0, TAU); g.fill();
        if (look === 'bull') {
          for (const [rr, cc] of [[R * 0.66, '#D6453D'], [R * 0.48, '#F6EBD3'], [R * 0.3, '#D6453D'], [R * 0.13, '#F6EBD3']]) { g.fillStyle = cc; g.beginPath(); g.arc(0, 0, rr, 0, TAU); g.fill(); }
        } else if (look === 'iron') {
          g.strokeStyle = c[1]; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, R * 0.62, 0, TAU); g.stroke();
          g.fillStyle = c[2];
          for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; g.beginPath(); g.arc(Math.cos(a) * (R - 14), Math.sin(a) * (R - 14), 3.2, 0, TAU); g.fill(); g.strokeStyle = K; g.lineWidth = 1.2; g.stroke(); }
          g.strokeStyle = 'rgba(35,31,42,.35)'; g.lineWidth = 3;
          g.beginPath(); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; g.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); g.lineTo(Math.cos(a) * R * 0.58, Math.sin(a) * R * 0.58); } g.stroke();
        } else if (look === 'ice') {
          g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.6;
          g.beginPath();
          for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.moveTo(0, 0); g.lineTo(Math.cos(a) * (R - 12), Math.sin(a) * (R - 12)); const m = R * 0.45; g.moveTo(Math.cos(a) * m, Math.sin(a) * m); g.lineTo(Math.cos(a + 0.25) * (m + 12), Math.sin(a + 0.25) * (m + 12)); g.moveTo(Math.cos(a) * m, Math.sin(a) * m); g.lineTo(Math.cos(a - 0.25) * (m + 12), Math.sin(a - 0.25) * (m + 12)); }
          g.stroke();
        } else if (look === 'lava') {
          g.fillStyle = '#5a1e1e'; g.beginPath(); g.arc(0, 0, R - 7, 0, TAU); g.fill();
          const glow = 0.55 + 0.35 * Math.sin(t * 5);
          g.strokeStyle = `rgba(242,198,65,${glow})`; g.lineWidth = 3;
          g.beginPath();
          for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; g.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); g.lineTo(Math.cos(a + 0.3) * R * 0.5, Math.sin(a + 0.3) * R * 0.5); g.lineTo(Math.cos(a + 0.1) * (R - 10), Math.sin(a + 0.1) * (R - 10)); }
          g.stroke();
          g.strokeStyle = c[0]; g.lineWidth = 1.4; g.stroke();
        } else if (look === 'clock') {
          g.strokeStyle = c[1]; g.lineWidth = 2;
          g.beginPath(); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; g.moveTo(Math.cos(a) * (R - 20), Math.sin(a) * (R - 20)); g.lineTo(Math.cos(a) * (R - 12), Math.sin(a) * (R - 12)); } g.stroke();
          g.strokeStyle = K; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R * 0.55); g.moveTo(0, 0); g.lineTo(R * 0.35, 0); g.stroke();
        } else {
          // wood: growth rings and a bit of grain
          g.strokeStyle = look === 'walnut' ? 'rgba(35,31,42,.35)' : 'rgba(122,78,36,.45)'; g.lineWidth = 1.6;
          for (const rr of [0.72, 0.5, 0.3]) { g.beginPath(); g.arc(1.5, -1, R * rr, 0, TAU); g.stroke(); }
          g.lineWidth = 1.2; g.beginPath(); g.moveTo(-R * 0.55, -R * 0.2); g.quadraticCurveTo(-R * 0.3, -R * 0.28, -R * 0.1, -R * 0.62); g.moveTo(R * 0.2, R * 0.6); g.quadraticCurveTo(R * 0.45, R * 0.4, R * 0.62, R * 0.12); g.stroke();
        }
        g.lineWidth = 3; g.strokeStyle = K; g.beginPath(); g.arc(0, 0, R - 7, 0, TAU); g.stroke();
        g.fillStyle = look === 'iron' || look === 'clock' ? '#5b5560' : '#8A5A2B';
        g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.fill(); g.lineWidth = 2; g.stroke();
      }
      function gem(R) {
        g.save(); g.translate(R - 1, 0);
        g.fillStyle = '#7FD3E8'; g.strokeStyle = K; g.lineWidth = 2; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(-9, 0); g.lineTo(0, -8); g.lineTo(10, 0); g.lineTo(0, 8); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-4, -2); g.lineTo(0, -5); g.stroke();
        g.strokeStyle = 'rgba(35,31,42,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-9, 0); g.lineTo(10, 0); g.stroke();
        g.restore();
      }
      function pip(x, y, kind, boss) {
        g.lineWidth = 2; g.strokeStyle = K;
        g.fillStyle = kind === 'done' ? '#F2C641' : kind === 'now' ? '#FBF6EA' : 'rgba(251,246,234,.18)';
        g.beginPath();
        if (boss) {
          // a little crown for the boss target
          g.moveTo(x - 9, y + 6); g.lineTo(x - 9, y - 5); g.lineTo(x - 4.5, y); g.lineTo(x, y - 8); g.lineTo(x + 4.5, y); g.lineTo(x + 9, y - 5); g.lineTo(x + 9, y + 6); g.closePath();
        } else g.arc(x, y, kind === 'now' ? 7 : 6, 0, TAU);
        g.fill(); g.stroke();
      }
      function heart(x, y) {
        g.fillStyle = '#E0679A'; g.strokeStyle = K; g.lineWidth = 1.8;
        g.beginPath(); g.moveTo(x, y + 6); g.bezierCurveTo(x - 10, y - 1, x - 5, y - 9, x, y - 3); g.bezierCurveTo(x + 5, y - 9, x + 10, y - 1, x, y + 6); g.fill(); g.stroke();
      }
      const text = (s, x, y, size, col, lw) => {
        g.font = `800 ${size}px system-ui, sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round';
        g.lineWidth = lw || Math.max(3, size / 5); g.strokeStyle = K; g.strokeText(s, x, y);
        g.fillStyle = col; g.fillText(s, x, y);
      };

      function draw() {
        const boss = st && st.boss;
        const grad = g.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, boss ? '#3a1730' : '#22324F'); grad.addColorStop(1, boss ? '#1b0f1f' : '#151d30');
        g.fillStyle = grad; g.fillRect(0, 0, W, H);
        const glow = g.createRadialGradient(CX, CY, 10, CX, CY, 220);
        glow.addColorStop(0, boss ? 'rgba(214,69,61,.35)' : 'rgba(242,198,65,.18)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = glow; g.fillRect(0, 0, W, H);
        // floor line for the thrower
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, H - 40, W, 40);
        g.strokeStyle = 'rgba(251,246,234,.12)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, H - 40); g.lineTo(W, H - 40); g.stroke();
        if (!st) return;

        // title and the 5 pips of this group of targets (the 5th is the boss)
        text(boss ? T('Boss: ' + st.bt.name, 'Eindbaas: ' + st.bt.name) : T('Target ' + st.n, 'Schijf ' + st.n), CX, 38, boss ? 20 : 22, boss ? '#F2C641' : '#FBF6EA');
        const g0 = Math.floor((st.n - 1) / 5) * 5;
        for (let i = 1; i <= 5; i++) pip(CX + (i - 3) * 26, 64, g0 + i < st.n ? 'done' : g0 + i === st.n ? 'now' : 'todo', i === 5);
        if (maxLives > 1) for (let i = 0; i < Math.max(0, lives); i++) heart(W - 22 - i * 20, 30);

        // the target
        const R = st.R;
        let ox = 0, oy = 0;
        if (!calm) { oy = -kick * 6; ox = Math.sin(clock * 70) * shake * 6; }
        if (!st.gone) {
          g.save();
          g.translate(CX + ox, CY + oy);
          const sc = calm ? 1 : appear < 1 ? 1 - Math.cos(appear * Math.PI * 2.5) * (1 - appear) * 0.5 - (1 - appear) * 0.5 : 1;
          g.scale(sc, sc);
          g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(4, 8, R + 6, R + 6, 0, 0, TAU); g.fill();
          g.rotate(rot);
          for (const s of st.stuck) { g.save(); g.rotate(s.a); g.translate(R - SINK, 0); dart(s.col, s.obs); g.restore(); }
          disc(st.look, R, clock);
          for (const q of st.gems) if (q.alive) { g.save(); g.rotate(q.a); gem(R); g.restore(); }
          g.restore();
          if (flash > 0) { g.strokeStyle = `rgba(255,255,255,${flash * 0.8})`; g.lineWidth = 4; g.beginPath(); g.arc(CX + ox, CY + oy, R + 4 + (1 - flash) * 10, 0, TAU); g.stroke(); }
          if (redFlash > 0) { g.strokeStyle = `rgba(214,69,61,${redFlash})`; g.lineWidth = 6; g.beginPath(); g.arc(CX + ox, CY + oy, R + 6, 0, TAU); g.stroke(); }
        }
        for (const p of pieces) {
          const c = woodCols(p.look);
          g.save(); g.globalAlpha = Math.min(1, p.life / 0.5);
          g.translate(p.x, p.y); g.rotate(p.r);
          g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, p.R, p.a0, p.a1); g.closePath();
          g.fillStyle = c[1]; g.fill();
          g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, p.R - 7, p.a0, p.a1); g.closePath(); g.fillStyle = c[0]; g.fill();
          g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, p.R, p.a0, p.a1); g.closePath(); g.strokeStyle = K; g.lineWidth = 2.5; g.stroke();
          g.restore();
        }

        // the dart in flight, with a streak behind it
        if (fly) {
          const tail = fly.y + DL;
          const sg = g.createLinearGradient(0, tail, 0, tail + 90);
          sg.addColorStop(0, 'rgba(251,246,234,.55)'); sg.addColorStop(1, 'rgba(251,246,234,0)');
          g.fillStyle = sg; g.fillRect(CX - 3, tail, 6, 90);
          g.save(); g.translate(CX, fly.y); g.rotate(Math.PI / 2); dart(fly.col); g.restore();
        } else if ((state === 'play' || state === 'ready') && st.left > 0) {
          // the next dart, ready to throw
          const k = (st.N - st.left) % DART_COLS.length;
          g.save(); g.translate(CX, DART_Y + reload * 160); g.rotate(Math.PI / 2); dart(DART_COLS[k]); g.restore();
        }

        // darts left: a column of little darts at the bottom left, with the count
        const total = Math.min(st.N, 11);
        for (let i = 0; i < total; i++) {
          const y = H - 76 - i * 24, used = i >= st.left;
          g.save(); g.translate(26, y); g.rotate(Math.PI / 2); g.scale(0.36, 0.85);
          g.globalAlpha = used ? 0.28 : 1;
          dart(used ? ['#5b5560', '#8a8190'] : DART_COLS[(st.N - 1 - i) % DART_COLS.length]);
          g.restore();
        }
        text('×' + st.left, 30, H - 14, 18, '#FBF6EA', 4);

        for (const d of loose) { g.save(); g.translate(d.x, d.y); g.rotate(d.r); g.translate(-DL / 2, 0); dart(d.col, d.obs); g.restore(); }
        for (const p of parts) {
          g.save(); g.globalAlpha = Math.max(0, p.life / p.max); g.translate(p.x, p.y); g.rotate(p.rot);
          g.fillStyle = p.col; g.fillRect(-p.r, -p.r * 0.45, p.r * 2, p.r * 0.9);
          g.restore();
        }
        if (comboShow > 0 && chain >= 1) { g.globalAlpha = Math.min(1, comboShow * 2); text('Combo ×' + (chain + 1), CX, CY + R + 96, 20, '#F2C641'); g.globalAlpha = 1; }
        for (const p of pops) { g.globalAlpha = Math.min(1, p.life * 2); text(p.text, p.x, p.y, p.big ? 22 : 17, p.col); }
        g.globalAlpha = 1;
      }
      draw();
    },
  });
})(window.App);
