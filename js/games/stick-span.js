/* Stick Span: hold to grow a stick, let go to drop it as a bridge to the next pillar. Not too short, not too long. */
(function (App) {
  'use strict';
  const T = App.T;
  const css = `
  .ssp-wrap { max-width: min(420px, calc((100vh - 230px) * 360 / 560 + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px; background: var(--p-purple); box-shadow: 0 4px 0 var(--ssp-sh); --ssp-sh: var(--ill-shadow); cursor: pointer; user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .ssp-wrap { --ssp-sh: rgba(0, 0, 0, .6); }
  .ssp-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .ssp-wrap .overlay { inset: 8px; border-radius: 10px; background: rgba(35, 31, 42, .25); backdrop-filter: none; }
  .ssp-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; }
  .ssp-wrap .overlay p { color: var(--ill-ink); opacity: .75; }
  .ssp-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;
  const W = 360, H = 560, PY = 372, ANCHOR = 108, RIGHT = W - 12, MARK = 8, ROT = 0.32;
  /* Sandbox values (docs/game-contract.md). The next pillar is always placed so that it fits on the screen (gap plus
     width plus swing stay within RIGHT - ANCHOR) and never narrower than 16 px, so every tune mix stays playable. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'grow', name: T('Stick speed', 'Groeisnelheid'), desc: T('How fast the stick grows while you hold.', 'Hoe snel de stok groeit terwijl je vasthoudt.'), min: 150, max: 700, step: 10, def: 300, fmt: pct(300) },
    { key: 'gap', name: T('Gaps', 'Afgronden'), desc: T('How wide the gaps between the pillars are.', 'Hoe breed de afgronden tussen de pilaren zijn.'), min: 0.6, max: 1.4, step: 0.05, def: 1, fmt: pct(1) },
    { key: 'width', name: T('Pillar width', 'Breedte van de pilaren'), min: 0.6, max: 1.6, step: 0.05, def: 1, fmt: pct(1) },
    { key: 'mark', name: T('Centre mark', 'Middenstreep'), desc: T('How wide the mark for a perfect bonus is.', 'Hoe breed de streep voor een perfecte bonus is.'), min: 0.5, max: 3, step: 0.1, def: 1, fmt: pct(1) },
    { key: 'walk', name: T('Walking speed', 'Loopsnelheid'), desc: T('How fast the little walker crosses the bridge.', 'Hoe snel het loopmannetje over de brug gaat.'), min: 120, max: 520, step: 10, def: 240, feel: true, fmt: pct(240) },
  ];

  /* 40 levels in four worlds. k: c = cross pillars, p = perfects, pt = points. w/g: pillar width and gap scale,
     mv: how many pillars swing, sp: stick speed. */
  const LV = [
    // Meadow
    { k: 'c', t: 4 }, { k: 'c', t: 6 }, { k: 'c', t: 8 }, { k: 'p', t: 1 }, { k: 'c', t: 10 }, { k: 'pt', t: 14 }, { k: 'c', t: 12 }, { k: 'p', t: 2 }, { k: 'c', t: 15 }, { k: 'pt', t: 22 },
    // Canyon: narrow pillars, wide gaps
    { k: 'c', t: 8, w: 0.8, g: 1.15 }, { k: 'c', t: 10, w: 0.8, g: 1.15 }, { k: 'p', t: 2, w: 0.85 }, { k: 'c', t: 12, w: 0.75, g: 1.2 }, { k: 'pt', t: 22, w: 0.8 }, { k: 'c', t: 14, w: 0.75, g: 1.2 }, { k: 'p', t: 3, w: 0.8 }, { k: 'c', t: 16, w: 0.7, g: 1.2 }, { k: 'pt', t: 30, w: 0.75, g: 1.15 }, { k: 'c', t: 20, w: 0.7, g: 1.25 },
    // Swinging pillars
    { k: 'c', t: 6, mv: 0.4 }, { k: 'c', t: 8, mv: 0.5 }, { k: 'c', t: 10, mv: 0.6 }, { k: 'p', t: 2, mv: 0.5 }, { k: 'c', t: 12, mv: 0.7 }, { k: 'pt', t: 25, mv: 0.6 }, { k: 'c', t: 14, mv: 0.8, w: 0.85 }, { k: 'p', t: 3, mv: 0.7 }, { k: 'c', t: 16, mv: 0.9, w: 0.8 }, { k: 'pt', t: 35, mv: 0.8, w: 0.85 },
    // Night: everything, and a faster stick
    { k: 'c', t: 12, mv: 0.5, w: 0.8, sp: 1.15 }, { k: 'p', t: 4, mv: 0.4, sp: 1.1 }, { k: 'pt', t: 35, mv: 0.5, w: 0.8, sp: 1.15 }, { k: 'c', t: 15, mv: 0.6, w: 0.75, g: 1.2, sp: 1.2 }, { k: 'p', t: 5, mv: 0.5, w: 0.85, sp: 1.15 },
    { k: 'c', t: 18, mv: 0.7, w: 0.75, sp: 1.2 }, { k: 'pt', t: 45, mv: 0.6, w: 0.8, sp: 1.2 }, { k: 'c', t: 20, mv: 0.8, w: 0.7, g: 1.2, sp: 1.25 }, { k: 'p', t: 6, mv: 0.6, w: 0.8, sp: 1.2 }, { k: 'c', t: 25, mv: 0.8, w: 0.7, g: 1.25, sp: 1.3 },
  ];
  /* Endless level k (after 40): the three goals in turn, narrower pillars (towards 0.62), wider gaps (towards 1.3), more
     swinging pillars (towards 0.9) and a faster stick (towards 1.4), with targets that keep rising. */
  function sspEndless(k) {
    const G = App.levels, up = (a, b) => Math.round(G.grow(k, a, b, 40));
    const kind = G.cycle(k, ['c', 'p', 'pt', 'c']);
    const t = { c: up(22, 45), p: up(5, 10), pt: up(45, 90) }[kind];
    const r2 = (v) => Math.round(v * 100) / 100;
    return { k: kind, t, w: r2(G.grow(k, 0.75, 0.62, 40)), g: r2(G.grow(k, 1.2, 1.3, 40)), mv: r2(G.grow(k, 0.5, 0.9, 30)), sp: r2(G.grow(k, 1.2, 1.4, 40)) };
  }
  function sspLevel(n, k) {
    const L = k ? sspEndless(k) : LV[n - 1] || LV[0], t = L.t;
    const goal = {
      c: T('Cross ' + t + (t === 1 ? ' gap' : ' gaps'), 'Steek ' + t + (t === 1 ? ' afgrond' : ' afgronden') + ' over'),
      p: T('Hit the centre mark ' + t + (t === 1 ? ' time' : ' times'), 'Raak ' + t + ' keer de middenstreep'),
      pt: T('Score ' + t + ' points', 'Haal ' + t + ' punten'),
    }[L.k];
    const extra = [L.mv ? T('swinging pillars', 'schommelende pilaren') : '', L.w && L.w < 0.9 ? T('narrow', 'smal') : ''].filter(Boolean);
    const d = (r) => (r && r.data) || {};
    let stars, starsText;
    if (L.k === 'c') {
      const a = Math.max(2, Math.ceil(t * 0.3)), b = Math.max(1, Math.ceil(t * 0.15));
      stars = (r) => (d(r).perfects >= a ? 3 : d(r).perfects >= b ? 2 : 1);
      starsText = T('Stars: 3★ with ' + a + ' perfects · 2★ with ' + b, 'Sterren: 3★ met ' + a + ' keer perfect · 2★ met ' + b);
    } else if (L.k === 'p') {
      const a = t * 3, b = t * 5;
      stars = (r) => (d(r).crossed <= a ? 3 : d(r).crossed <= b ? 2 : 1);
      starsText = T('Stars: 3★ within ' + a + ' pillars · 2★ within ' + b, 'Sterren: 3★ binnen ' + a + ' pilaren · 2★ binnen ' + b);
    } else {
      stars = (r) => (d(r).bestRun >= 4 ? 3 : d(r).bestRun >= 2 ? 2 : 1);
      starsText = T('Stars: 3★ with 4 perfects in a row · 2★ with 2', 'Sterren: 3★ met 4 keer perfect op rij · 2★ met 2');
    }
    return {
      options: { goal: L.k, target: t, w: L.w || 1, g: L.g || 1, mv: L.mv || 0, sp: L.sp || 1 },
      goal: goal + (extra.length ? ' · ' + extra.join(', ') : ''),
      stars, starsText,
    };
  }

  App.register({
    id: 'stick-span',
    name: T('Stick Span', 'Stokbrug'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Hold to grow a stick and drop it as a bridge to the next pillar.', 'Houd vast om een stok te laten groeien en leg hem als brug naar de volgende pilaar.'),
    tags: 'stok brug pilaar timing vasthouden stick bridge pillar hold timing one tap stick hero',
    icon: '<path d="M3 21v-8h5v8M16 21v-8h5v8M8 13h8"/><circle cx="5.5" cy="9.5" r="2"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="41" rx="18" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<rect x="6" y="26" width="12" height="16" rx="2" fill="#2A2433"/><rect x="31" y="26" width="11" height="16" rx="2" fill="#2A2433"/>' +
      '<rect x="6" y="24" width="12" height="16" rx="2" fill="#4A4060" stroke="#231F2A" stroke-width="2"/><rect x="31" y="24" width="11" height="16" rx="2" fill="#4A4060" stroke="#231F2A" stroke-width="2"/>' +
      '<rect x="35" y="23.2" width="3" height="3" fill="#F2C641" stroke="#231F2A" stroke-width="1"/>' +
      '<rect x="17" y="20.5" width="16" height="3.4" rx="1.2" fill="#D9A15E" stroke="#231F2A" stroke-width="1.8"/>' +
      '<path d="M8 15.5l-4.5 1.6 1.4 2.4z" fill="#E8604C" stroke="#231F2A" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<circle cx="12.5" cy="17" r="5.6" fill="#F2A541" stroke="#231F2A" stroke-width="2"/><circle cx="14.3" cy="16" r="1.4" fill="#231F2A"/>' +
      '<path d="M9.4 14.6a3.6 3.6 0 0 1 2.4-2" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>',
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + v : null; },
    controls: [
      { keys: ['Space', 'Enter', 'Up'], pad: 'A', touch: T('Hold, then let go', 'Vasthouden, dan loslaten'), do: T('Grow the stick, let go to drop it', 'Stok laten groeien, loslaten om hem neer te leggen') },
    ],
    help: T(`<p>Your little walker stands on a pillar. <b>Hold</b> (the screen, space or Enter) and a stick grows up from the edge. <b>Let go</b> and the stick falls over as a bridge.</p>
      <p>If the stick reaches the next pillar, the walker crosses: 1 point. Too short or too long and the walker falls into the gap.</p>
      <p>Land the tip on the small <b>centre mark</b> for a perfect: an extra point, and more for perfects in a row (up to 3).</p>
      <p><b>Easy</b>: wide pillars. <b>Hard</b>: narrow pillars and wider gaps. In the <b>levels</b> you play to a goal; later worlds have narrow pillars and pillars that swing to and fro.</p>`,
    `<p>Je loopmannetje staat op een pilaar. <b>Houd vast</b> (het scherm, spatie of Enter) en er groeit een stok omhoog vanaf de rand. <b>Laat los</b> en de stok valt om als brug.</p>
      <p>Haalt de stok de volgende pilaar, dan loopt het mannetje over: 1 punt. Te kort of te lang en het mannetje valt in de afgrond.</p>
      <p>Laat het puntje op de kleine <b>middenstreep</b> landen voor een perfect: een extra punt, en meer voor perfects op rij (tot 3).</p>
      <p><b>Makkelijk</b>: brede pilaren. <b>Moeilijk</b>: smalle pilaren en bredere afgronden. In de <b>levels</b> speel je naar een doel; latere werelden hebben smalle pilaren en pilaren die heen en weer schommelen.</p>`),
    levels: {
      count: LV.length,
      get: (n) => sspLevel(n),
      endless: (k, n) => sspLevel(n, k),
      worlds: [[T('Meadow', 'Weide'), 1], [T('Canyon', 'Kloof'), 11], [T('Swinging Pillars', 'Schommelpilaren'), 21], [T('Night', 'Nacht'), 31]],
    },
    achievements: [
      { id: 'c25', name: T('Bridge builder', 'Bruggenbouwer'), desc: T('Cross 25 gaps in one game.', 'Steek 25 afgronden over in één potje.'), icon: 'flag', test: (e) => e.data && e.data.crossed >= 25 },
      { id: 'c60', name: T('Over the horizon', 'Tot over de horizon'), desc: T('Cross 60 gaps in one game.', 'Steek 60 afgronden over in één potje.'), icon: 'crown', test: (e) => e.data && e.data.crossed >= 60 },
      { id: 'run5', name: T('Dead centre', 'Precies in het midden'), desc: T('Hit the centre mark 5 times in a row.', 'Raak 5 keer op rij de middenstreep.'), icon: 'starFill', test: (e) => e.data && e.data.bestRun >= 5 },
    ],
    css,
    tune: TUNE,
    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const opt = (k, d) => (ctx.locked && !(k in ctx.session.options) ? d : ctx.option(k, d));
      const goal = lvl ? opt('goal', 'c') : null, target = lvl ? opt('target', 10) : 0;
      const lv = lvl ? 'normal' : ctx.option('level', 'normal');
      const DIFF = { easy: { w: 1.3, g: 0.9 }, normal: { w: 1, g: 1 }, hard: { w: 0.78, g: 1.15 } }[lv] || { w: 1, g: 1 };
      const LW = lvl ? opt('w', 1) : 1, LG = lvl ? opt('g', 1) : 1, LMV = lvl ? opt('mv', 0) : 0, LSP = lvl ? opt('sp', 1) : 1;
      const bestKey = lv === 'normal' ? 'score' : 'score:' + lv;
      const best = lvl ? 0 : ctx.best(bestKey) || 0;
      const items = [{ key: 's', label: T('Points', 'Punten'), value: 0, hl: true }];
      if (lvl) items.push({ key: 'g', label: T('Goal', 'Doel'), value: '0/' + target });
      items.push({ key: 'p', label: 'Perfect', value: 0 });
      if (!lvl) items.push({ key: 'b', label: T('Best', 'Record'), value: best || '–' });
      const bar = ctx.bar(items);
      root.appendChild(bar);
      if (!lvl && (!ctx.locked || 'level' in ctx.session.options)) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const { wrap, g } = ctx.canvas(W, H);
      wrap.classList.add('ssp-wrap');
      root.appendChild(h('div', { class: 'ssp-hint' }, T('Hold to grow the stick, let go to drop it', 'Houd vast om de stok te laten groeien, laat los om hem neer te leggen')));
      const calm = App.reducedMotion();

      // the world: pillars from left to right; the walker stands on pillars[cur]
      const pillars = [];
      let cur = 0, camX = 0, state = 'ready', paused = false, needRelease = false;
      let stick = 0, ang = -Math.PI / 2, rotT = 0, walkX = 0, fallY = 0, fallV = 0, fallR = 0, tip = 0, landed = 'ok';
      let crossed = 0, perfects = 0, run = 0, bestRun = 0, bonus = 0, pop = null, flash = 0, sparks = [], t = 0;
      const sticks = []; // bridges left behind
      const stars = Array.from({ length: 40 }, () => ({ x: ctx.rand(W), y: ctx.rand(300), r: 0.6 + ctx.rng.next() * 1.3 }));
      // scenery: its own little generator, so the seeded pillars stay the same whatever is drawn
      let sd = 1 + ctx.rand(100000);
      const lcg = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      const hills = Array.from({ length: 14 }, (_, i) => ({ x: i * 90 + lcg() * 40, h: 60 + lcg() * 90, r: 70 + lcg() * 50 }));
      const far = Array.from({ length: 18 }, (_, i) => ({ x: i * 70 + lcg() * 30, h: 40 + lcg() * 60 }));

      const score = () => crossed + bonus;
      const diff = () => Math.min(1, crossed / 40);
      const progress = () => (goal === 'p' ? perfects : goal === 'pt' ? score() : crossed);
      const markW = () => MARK * ctx.tune('mark');
      /** Places the pillar after pillar i: always on the screen once the camera has moved, never narrower than 16 px. */
      function addPillar() {
        const prev = pillars[pillars.length - 1], d = diff();
        const ws = ctx.tune('width') * DIFF.w * LW, gs = ctx.tune('gap') * DIFF.g * LG;
        const swing = pillars.length > 2 && ctx.rng.next() < LMV;
        const amp = swing ? Math.round(14 + ctx.rng.next() * 16) : 0;
        const pa = prev.amp || 0; // the pillar before may still stop anywhere within its swing
        // never so wide that the shortest gap (clear of both swings) would not fit
        const wCap = RIGHT - ANCHOR - amp - pa - (30 + amp + pa);
        const wMin = Math.min(wCap, Math.max(16, (50 - 26 * d) * ws)), wMax = Math.min(wCap, Math.max(wMin + 4, (84 - 34 * d) * ws));
        const w = Math.round(wMin + ctx.rng.next() * (wMax - wMin));
        const room = RIGHT - ANCHOR - w - amp - pa; // the furthest the gap can go
        const gMin = Math.min(room, 22 + amp + pa), gMax = Math.min(room, Math.max(gMin + 8, (110 + 100 * d) * gs));
        const gap = Math.round(gMin + ctx.rng.next() * (gMax - gMin));
        const x = prev.base + prev.w + gap;
        pillars.push({ x, w, base: x, amp, ph: ctx.rng.next() * Math.PI * 2, sp: 1.2 + ctx.rng.next() * 0.8 });
      }
      pillars.push({ x: ANCHOR - 70, w: 70, base: ANCHOR - 70, amp: 0 });
      addPillar(); addPillar();
      camX = 0;
      walkX = pillars[0].x + pillars[0].w - 12;

      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(T('Tap to start', 'Tik om te starten'), lvl ? ctx.session.goal || T('Bridge the gaps', 'Overbrug de afgronden') : T('Hold to grow, let go to drop', 'Vasthouden om te groeien, loslaten om te laten vallen'));

      let pDown = false;
      const btn = ctx.input.buttons({ grow: [' ', 'Enter', 'ArrowUp'] });
      function press() {
        if (paused) { paused = false; ov.remove(); needRelease = true; return; }
        if (state === 'ready') { state = 'aim'; ov.remove(); needRelease = true; ctx.sfx.tap(); }
      }
      ctx.on(wrap, 'pointerdown', (e) => { e.preventDefault(); try { wrap.setPointerCapture(e.pointerId); } catch { /* not supported */ } pDown = true; press(); });
      const lift = () => { pDown = false; };
      ctx.on(wrap, 'pointerup', lift);
      ctx.on(wrap, 'pointercancel', lift);
      ctx.on(wrap, 'lostpointercapture', lift);
      ctx.on(document, 'visibilitychange', () => { if (document.hidden && (state === 'aim' || state === 'grow') && !paused) { paused = true; showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); } });

      const anchorX = () => pillars[cur].x + pillars[cur].w;
      function release() {
        state = 'rot'; rotT = 0;
        ctx.tone(300, 0.05, 'triangle', 0.04);
      }
      /** The stick is down: where its tip landed decides what happens. */
      function land() {
        const next = pillars[cur + 1];
        if (next.amp) { next.base = next.x; next.amp = 0; } // a swinging pillar stops once the stick is down
        tip = anchorX() + stick;
        const sticksOut = tip > next.x + next.w, short = tip < next.x;
        ctx.tone(180, 0.06, 'sine', 0.05);
        if (short || sticksOut) { landed = short ? 'short' : 'long'; state = 'walk'; return; }
        landed = 'ok';
        const centre = next.x + next.w / 2;
        if (Math.abs(tip - centre) <= markW() / 2 + 1) {
          run++; perfects++; bestRun = Math.max(bestRun, run);
          const b = Math.min(run, 3);
          bonus += b;
          say('Perfect +' + (b + 1));
          flash = calm ? 0 : 1;
          if (!calm) for (let k = 0; k < 14; k++) sparks.push({ x: centre, y: PY, vx: Math.cos(k / 14 * Math.PI * 2) * (80 + lcg() * 60), vy: Math.sin(k / 14 * Math.PI * 2) * (60 + lcg() * 40) - 40, life: 0.6 });
          ctx.tone(620 + Math.min(run, 10) * 70, 0.1, 'triangle', 0.07);
          ctx.vibrate(12);
        } else run = 0;
        state = 'walk';
      }
      function say(text) { pop = { text, t: 1 }; }
      function arrive() {
        // the walker is on the next pillar
        sticks.push({ x: anchorX(), len: stick });
        cur++; crossed++;
        stick = 0; ang = -Math.PI / 2;
        ctx.tone(440 + Math.min(crossed, 30) * 8, 0.05, 'sine', 0.04);
        bar.set('s', score()); bar.set('p', perfects);
        if (lvl) bar.set('g', Math.min(progress(), target) + '/' + target);
        else if (score() > best && best) bar.set('b', score());
        if (lvl && progress() >= target) return win();
        addPillar();
        state = 'shift';
        needRelease = pDown || btn.held('grow');
      }
      const data = () => ({ crossed, perfects, bestRun, points: score() });
      function win() {
        state = 'won';
        ctx.sfx.good(); ctx.vibrate(20);
        ctx.timeout(() => ctx.finish({
          win: true, score: score(), data: data(),
          title: T('Goal reached', 'Doel gehaald'),
          text: T('You crossed ' + crossed + (crossed === 1 ? ' gap.' : ' gaps.'), 'Je stak ' + crossed + (crossed === 1 ? ' afgrond' : ' afgronden') + ' over.'),
          stats: [[T('Gaps', 'Afgronden'), crossed], ['Perfect', perfects], [T('Best run', 'Langste reeks'), bestRun], [T('Points', 'Punten'), score()]],
        }), 800);
      }
      function die() {
        state = 'dead';
        const sc = score();
        if (!lvl) ctx.setBest(bestKey, sc, 'max');
        ctx.timeout(() => ctx.finish({
          win: lvl ? false : sc > 0 ? true : undefined, score: sc, data: data(),
          title: lvl ? T('Not quite', 'Niet gehaald') : sc > best && best ? T('New best', 'Nieuw record') : T('Into the gap', 'In de afgrond'),
          text: lvl ? T('You got to ' + Math.min(progress(), target) + ' of ' + target + '.', 'Je kwam tot ' + Math.min(progress(), target) + ' van de ' + target + '.')
            : T(sc + ' points over ' + crossed + (crossed === 1 ? ' gap.' : ' gaps.'), sc + ' punten over ' + crossed + (crossed === 1 ? ' afgrond.' : ' afgronden.')),
          stats: [[T('Gaps', 'Afgronden'), crossed], ['Perfect', perfects], [T('Best run', 'Langste reeks'), bestRun], [T('Points', 'Punten'), sc]],
        }), 900);
      }

      // for tests: drop a stick of a given length right away
      wrap.ssp = {
        get state() { return state; }, get cur() { return cur; }, pillars, get anchor() { return anchorX(); }, get score() { return score(); }, get crossed() { return crossed; }, get perfects() { return perfects; },
        drop(len) { if (state === 'ready') { state = 'aim'; ov.remove(); } if (state !== 'aim' && state !== 'grow') return false; stick = len; release(); return true; },
      };

      ctx.loop((dt) => {
        if (paused) { draw(); return; }
        t += dt;
        const holding = pDown || btn.held('grow');
        if (btn.pressed('grow')) press();
        for (const p of pillars) if (p.amp) p.x = p.base + Math.sin(t * p.sp + p.ph) * p.amp;
        if (state === 'aim' || state === 'shift') {
          if (needRelease && !holding) needRelease = false;
          if (state === 'aim' && !needRelease && holding) { state = 'grow'; stick = 0; }
        }
        if (state === 'grow') {
          stick = Math.min(PY - 24, stick + ctx.tune('grow') * LSP * dt);
          if (!calm && Math.floor(stick / 18) !== Math.floor((stick - ctx.tune('grow') * LSP * dt) / 18)) ctx.tone(500 + stick, 0.02, 'sine', 0.015);
          if (!holding) release();
        } else if (state === 'rot') {
          rotT += dt;
          const k = Math.min(1, rotT / ROT);
          ang = -Math.PI / 2 + (Math.PI / 2) * k * k;
          if (k >= 1) { ang = 0; land(); }
        } else if (state === 'walk') {
          const dest = landed === 'ok' ? pillars[cur + 1].x + pillars[cur + 1].w - 12 : tip;
          walkX = Math.min(dest, walkX + ctx.tune('walk') * dt);
          if (walkX >= dest) {
            if (landed === 'ok') arrive();
            else { state = 'fall'; fallY = 0; fallV = 0; fallR = 0; ctx.sfx.bad(); ctx.vibrate([20, 40, 20]); }
          }
        } else if (state === 'fall') {
          fallV += 1500 * dt; fallY += fallV * dt; fallR += dt * 6;
          if (landed === 'short') ang = Math.min(Math.PI / 2, ang + dt * 5);
          if (fallY > H) die();
        } else if (state === 'dead' && landed === 'short') ang = Math.min(Math.PI / 2, ang + dt * 5);
        // camera: the walker's pillar edge at ANCHOR
        const camT = anchorX() - ANCHOR;
        camX = calm || state === 'ready' ? camT : camX + (camT - camX) * Math.min(1, dt * 6);
        if (state === 'shift' && Math.abs(camT - camX) < 1) { camX = camT; state = 'aim'; }
        for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 200 * dt; s.life -= dt; }
        sparks = sparks.filter((s) => s.life > 0);
        flash = Math.max(0, flash - dt * 2.5);
        if (pop) { pop.t -= dt * 1.1; if (pop.t <= 0) pop = null; }
        draw();
      });

      /* ---------- drawing ---------- */
      // sky by progress: day, sunset, night and round again (night in the Night world)
      const SKIES = [['#8FCBEA', '#E6F3F5', '#7FB069'], ['#F29E6D', '#FBE0B4', '#B0785A'], ['#2D3561', '#6E5A8F', '#3E3A5C']];
      const mix = (a, b, k) => { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const c = (s) => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k); return `rgb(${c(16)},${c(8)},${c(0)})`; };
      const night = lvl && (ctx.session.level || 0) > 30;
      function skyAt() {
        if (night) return [SKIES[2], 1];
        const p = (crossed / 15) % 3, i = Math.floor(p), k = p - i, a = SKIES[i], b = SKIES[(i + 1) % 3];
        const e = k < 0.7 ? 0 : (k - 0.7) / 0.3;
        return [[mix(a[0], b[0], e), mix(a[1], b[1], e), mix(a[2], b[2], e)], i === 2 ? 1 - e : i === 1 ? e : 0];
      }
      const outlined = (text, x, y, size, fill) => { g.font = '800 ' + size + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = Math.max(4, size / 7); g.strokeStyle = '#231F2A'; g.strokeText(text, x, y); g.fillStyle = fill; g.fillText(text, x, y); };
      function drawWalker(x, y, rot, walking) {
        g.save();
        g.translate(x, y);
        g.rotate(rot);
        g.scale(1.3, 1.3);
        g.lineWidth = 2; g.strokeStyle = '#231F2A'; g.lineCap = 'round';
        // legs
        const s = walking ? Math.sin(t * 22) * 4 : 0;
        g.beginPath(); g.moveTo(-3, -6); g.lineTo(-3 + s, 0); g.moveTo(3, -6); g.lineTo(3 - s, 0); g.stroke();
        // scarf tail
        const fl = Math.sin(t * 9) * 2;
        g.fillStyle = '#E8604C'; g.beginPath(); g.moveTo(-6, -15); g.lineTo(-15, -13 + fl); g.lineTo(-13, -9 + fl); g.closePath(); g.fill(); g.stroke();
        // body
        g.fillStyle = '#F2A541'; g.beginPath(); g.arc(0, -14, 9, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#E8604C'; g.fillRect(-8, -12, 16, 3.5); g.strokeRect(-8, -12, 16, 3.5);
        g.fillStyle = '#231F2A'; g.beginPath(); g.arc(3.5, -17, 1.8, 0, 7); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, -14, 5.5, Math.PI * 1.1, Math.PI * 1.45); g.stroke();
        g.restore();
      }
      function drawPillar(p, sx, top) {
        g.fillStyle = '#2A2433'; g.fillRect(sx + 3, top + 3, p.w, H - top);
        g.fillStyle = '#4A4060'; g.fillRect(sx, top, p.w, H - top);
        g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(sx + 4, top + 8, Math.min(6, p.w / 4), H - top);
        g.fillStyle = '#5E527A'; g.fillRect(sx, top, p.w, 8);
        g.strokeStyle = '#231F2A'; g.lineWidth = 2; g.strokeRect(sx + 1, top + 1, p.w - 2, H - top + 4);
        // the centre mark: a small notch with an outline, so it shows on any sky
        const mw = markW();
        g.fillStyle = '#F2C641'; g.fillRect(sx + p.w / 2 - mw / 2, top, mw, 5);
        g.lineWidth = 1.2; g.strokeRect(sx + p.w / 2 - mw / 2, top, mw, 5);
        if (p.amp) { // a swinging pillar: little arrows under the top
          g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2;
          const cx = sx + p.w / 2, cy = top + 22;
          g.beginPath(); g.moveTo(cx - 8, cy); g.lineTo(cx + 8, cy); g.moveTo(cx - 5, cy - 3); g.lineTo(cx - 8, cy); g.lineTo(cx - 5, cy + 3); g.moveTo(cx + 5, cy - 3); g.lineTo(cx + 8, cy); g.lineTo(cx + 5, cy + 3); g.stroke();
        }
      }
      function drawStick(x, len, a) {
        g.save();
        g.translate(x, PY); g.rotate(a);
        g.fillStyle = '#D9A15E'; g.fillRect(0, -2.5, len, 5);
        g.strokeStyle = '#231F2A'; g.lineWidth = 1.6; g.strokeRect(0, -2.5, len, 5);
        g.restore();
      }
      function draw() {
        const [sky, dark] = skyAt();
        const grad = g.createLinearGradient(0, 0, 0, PY);
        grad.addColorStop(0, sky[0]); grad.addColorStop(1, sky[1]);
        g.fillStyle = grad; g.fillRect(0, 0, W, H);
        if (dark > 0) { g.fillStyle = `rgba(255,255,255,${dark * 0.8})`; for (const s of stars) { g.beginPath(); g.arc(((s.x - camX * 0.05) % W + W) % W, s.y, s.r, 0, 7); g.fill(); } }
        // sun or moon
        g.fillStyle = dark > 0.5 ? '#F4EBC9' : '#F8DC72';
        g.beginPath(); g.arc(W - 70, 90, 26, 0, 7); g.fill();
        // far ridges and near hills (parallax)
        g.fillStyle = 'rgba(35,31,42,.12)';
        for (const f of far) { const x = ((f.x - camX * 0.15) % 1260 + 1260) % 1260 - 120; g.beginPath(); g.moveTo(x - 60, PY + 40); g.lineTo(x, PY - f.h - 40); g.lineTo(x + 60, PY + 40); g.fill(); }
        g.fillStyle = sky[2]; g.globalAlpha = 0.55;
        for (const hl of hills) { const x = ((hl.x - camX * 0.35) % 1260 + 1260) % 1260 - 120; g.beginPath(); g.ellipse(x, PY + 60, hl.r, hl.h, 0, Math.PI, 0); g.fill(); }
        g.fillRect(0, PY + 60, W, H - PY);
        g.globalAlpha = 1;
        // the gap below: a soft dark mist
        const mist = g.createLinearGradient(0, PY + 40, 0, H);
        mist.addColorStop(0, 'rgba(35,31,42,0)'); mist.addColorStop(1, 'rgba(35,31,42,.7)');
        g.fillStyle = mist; g.fillRect(0, PY + 40, W, H - PY - 40);
        g.save();
        g.translate(-camX, 0);
        for (const s of sticks) if (s.x + s.len > camX - 10 && s.x < camX + W + 10) drawStick(s.x, s.len, 0);
        for (let i = Math.max(0, cur - 2); i < pillars.length; i++) {
          const p = pillars[i];
          if (p.x - camX > W + 20 || p.x + p.w - camX < -20) continue;
          drawPillar(p, p.x, PY);
        }
        if (flash > 0) {
          const p = pillars[cur + (state === 'walk' ? 1 : 0)];
          if (p) { g.strokeStyle = `rgba(255,255,255,${flash})`; g.lineWidth = 3; const q = (1 - flash) * 14; g.strokeRect(p.x - q, PY - q, p.w + q * 2, 30 + q * 2); }
        }
        if (stick > 0) drawStick(anchorX(), stick, ang);
        // the walker
        if (state === 'fall') drawWalker(walkX, PY + fallY, fallR, false);
        else if (state !== 'dead') drawWalker(state === 'walk' ? walkX : anchorX() - 12, PY, 0, state === 'walk');
        if (state === 'aim' || state === 'shift' || state === 'ready') walkX = anchorX() - 12;
        for (const s of sparks) { g.fillStyle = `rgba(255,236,150,${s.life / 0.6})`; g.beginPath(); g.arc(s.x, s.y, 3, 0, 7); g.fill(); }
        g.restore();
        // the score, big at the top
        if (state !== 'ready') {
          outlined(String(score()), W / 2, 62, 44, '#FBF6EA');
          if (run >= 2 && state !== 'dead') outlined('Perfect ×' + run, W / 2, 88, 16, '#F2C641');
          if (lvl) { g.font = '700 13px system-ui, sans-serif'; g.textAlign = 'left'; g.fillStyle = 'rgba(35,31,42,.75)'; g.fillRect(8, 8, 80, 24); g.fillStyle = '#FBF6EA'; g.fillText(T('Goal ', 'Doel ') + Math.min(progress(), target) + '/' + target, 14, 25); }
        }
        if (pop) outlined(pop.text, W / 2, 140 - (calm ? 0 : (1 - pop.t) * 20), 22, '#F2C641');
      }
      draw();
    },
  });
})(window.App);
