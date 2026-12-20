/* Tower Stack: tap at the right moment to stack sliding blocks as high as you can. */
(function () {
  const T = App.T;
  const css = `
  .ts-wrap { max-width: min(420px, calc((100vh - 230px) * 360 / 560 + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px; background: var(--p-navy); box-shadow: 0 4px 0 var(--ts-sh); --ts-sh: var(--ill-shadow); cursor: pointer; user-select: none; -webkit-user-select: none; }
  [data-theme="dark"] .ts-wrap { --ts-sh: rgba(0, 0, 0, .6); }
  .ts-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .ts-wrap .overlay { inset: 8px; border-radius: 10px; background: rgba(35, 31, 42, .25); backdrop-filter: none; }
  .ts-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; }
  .ts-wrap .overlay p { color: #5b5560; }
  .ts-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;
  const W = 360, H = 560, BH = 26, BASE = 200, FLOOR = 70, PERFECT = 5;
  // Power blocks: the bonus for a golden block (double for a perfect), a perfect on a fast block, and how much a wide block grows
  const GOLD = 5, FAST = 3, WIDE = 60, SLOW = 3;
  // sky zones by height: the name shows when you get there
  const ZONES = [[0, T('City', 'Stad')], [20, T('Clouds', 'Wolken')], [45, T('Space', 'Ruimte')]];
  /* Sandbox values (docs/game-contract.md). The block moves at most 1300 px/s × 0.05 s per frame and the drop is a tap,
     so there is nothing to tunnel through; the base stays narrower than the field. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'speed', name: T('Start speed', 'Beginsnelheid'), desc: T('How fast the first blocks slide.', 'Hoe snel de eerste blokken schuiven.'), min: 50, max: 400, step: 10, def: 150, fmt: pct(150) },
    { key: 'ramp', name: T('Speed-up', 'Versnelling'), desc: T('How much faster every next block is.', 'Hoeveel sneller elk volgend blok is.'), min: 0, max: 20, step: 0.5, def: 6.5, fmt: pct(6.5) },
    { key: 'top', name: T('Top speed', 'Topsnelheid'), min: 150, max: 1000, step: 10, def: 390, fmt: pct(390) },
    { key: 'perfect', name: T('Perfect margin', 'Marge voor perfect'), desc: T('How close is close enough for a perfect.', 'Hoe dichtbij genoeg is voor een perfect.'), min: 0, max: 4, step: 0.1, def: 1, fmt: pct(1) },
    { key: 'regrow', name: T('Growth after perfects', 'Groei na perfects'), desc: T('How much a block grows back after three perfects in a row.', 'Hoeveel een blok terug groeit na drie keer perfect op rij.'), min: 0, max: 60, step: 2, def: 12, fmt: (v) => v + ' px' },
    { key: 'base', name: T('Base width', 'Breedte van de basis'), min: 60, max: 340, step: 10, def: BASE, restart: true, fmt: pct(BASE) },
  ];

  /* 36 levels in four worlds. k: h = height, p = perfects in total, s = perfects in a row, g = golden blocks, pt = points.
     b: a narrower base, sp: faster blocks, pw: with power blocks. */
  const LV = [
    // City
    { k: 'h', t: 6 }, { k: 'h', t: 8 }, { k: 'h', t: 10 }, { k: 'p', t: 2 }, { k: 'h', t: 12 }, { k: 'h', t: 14 }, { k: 's', t: 2 }, { k: 'h', t: 16 }, { k: 'h', t: 20 },
    // Clouds
    { k: 'p', t: 3 }, { k: 'h', t: 12, b: 150 }, { k: 's', t: 3 }, { k: 'h', t: 15, b: 130 }, { k: 'p', t: 5 }, { k: 'h', t: 15, b: 110 }, { k: 's', t: 4 }, { k: 'h', t: 18, b: 100 }, { k: 'p', t: 6, sp: 1.1 },
    // Power blocks
    { k: 'g', t: 1, pw: 1 }, { k: 'pt', t: 25, pw: 1 }, { k: 'h', t: 20, pw: 1 }, { k: 'g', t: 2, pw: 1 }, { k: 'pt', t: 35, pw: 1 }, { k: 's', t: 4, pw: 1 }, { k: 'g', t: 3, pw: 1 }, { k: 'pt', t: 50, pw: 1 }, { k: 'h', t: 25, b: 140, pw: 1 },
    // Space
    { k: 'h', t: 25, sp: 1.15 }, { k: 's', t: 5 }, { k: 'pt', t: 60, pw: 1, sp: 1.1 }, { k: 'h', t: 30, b: 130 }, { k: 'p', t: 8, sp: 1.2 }, { k: 'g', t: 4, pw: 1, sp: 1.15 }, { k: 'h', t: 35, sp: 1.25 }, { k: 's', t: 6, sp: 1.2 }, { k: 'h', t: 45, pw: 1, sp: 1.3 },
  ];
  /* Endless level k (after 36): the five goals in turn, power blocks on every other level and for golden blocks and
     points, blocks rising towards 1.4× speed, a base narrowing towards 110 on every third level, and targets rising
     towards 60 floors, 12 perfects, 8 in a row, 6 golden blocks or 90 points. */
  function tsEndless(k) {
    const G = App.levels, up = (a, b) => Math.round(G.grow(k, a, b, 40));
    const kind = G.cycle(k, ['h', 's', 'pt', 'p', 'g', 'h']);
    const t = { h: up(30, 60), p: up(8, 12), s: up(5, 8), g: up(4, 6), pt: up(55, 90) }[kind];
    const L = { k: kind, t, sp: Math.round(G.grow(k, 1.15, 1.4, 40) * 100) / 100 };
    if (kind === 'g' || kind === 'pt' || k % 2 === 0) L.pw = 1;
    if (k % 3 === 0) L.b = up(150, 110);
    return L;
  }
  function tsLevel(n, k) {
    const L = k ? tsEndless(k) : LV[n - 1] || LV[0], t = L.t;
    const extra = [L.b ? T('narrow base', 'smalle basis') : '', L.sp ? T('fast', 'snel') : '', L.pw && L.k !== 'g' && L.k !== 'pt' ? T('power blocks', 'powerblokken') : ''].filter(Boolean);
    const goal = {
      h: T('Reach ' + t + ' floors', 'Bouw ' + t + ' verdiepingen'),
      p: T('Get ' + t + ' perfects', 'Haal ' + t + ' keer perfect'),
      s: T(t + ' perfects in a row', t + ' keer perfect op rij'),
      g: T('Place ' + t + (t === 1 ? ' golden block' : ' golden blocks'), 'Plaats ' + t + (t === 1 ? ' gouden blok' : ' gouden blokken')),
      pt: T('Score ' + t + ' points', 'Haal ' + t + ' punten'),
    }[L.k];
    const d = (r) => (r && r.data) || {};
    let stars, starsText;
    if (L.k === 'h') {
      const a = Math.ceil(t * 0.4), b = Math.ceil(t * 0.2);
      stars = (r) => (d(r).perfects >= a ? 3 : d(r).perfects >= b ? 2 : 1);
      starsText = T('Stars: 3★ with ' + a + ' perfects · 2★ with ' + b, 'Sterren: 3★ met ' + a + ' perfects · 2★ met ' + b);
    } else if (L.k === 'p' || L.k === 's') {
      const a = L.k === 'p' ? t * 2 : t + 3, b = L.k === 'p' ? t * 3 : t + 8;
      stars = (r) => (d(r).height <= a ? 3 : d(r).height <= b ? 2 : 1);
      starsText = T('Stars: 3★ within ' + a + ' floors · 2★ within ' + b, 'Sterren: 3★ binnen ' + a + ' verdiepingen · 2★ binnen ' + b);
    } else {
      const a = L.k === 'g' ? 4 : 5, b = L.k === 'g' ? 2 : 3;
      stars = (r) => (d(r).bestRun >= a ? 3 : d(r).bestRun >= b ? 2 : 1);
      starsText = T('Stars: 3★ with ' + a + ' perfects in a row · 2★ with ' + b, 'Sterren: 3★ met ' + a + ' keer perfect op rij · 2★ met ' + b);
    }
    return {
      options: { var: L.pw ? 'power' : 'classic', goal: L.k, target: t, base: L.b || BASE, sp: L.sp || 1 },
      goal: goal + (extra.length ? ' · ' + extra.join(', ') : ''),
      stars, starsText,
    };
  }

  App.register({
    id: 'tower-stack', name: T('Tower Stack', 'Torenbouwer'), cat: 'arcade',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing.') }, { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the speed of the blocks, the margin for a perfect, the growth and the width of the base.', 'Zandbak: speel met de snelheid van de blokken, de marge voor een perfect, de groei en de breedte van de basis.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('36 levels in four worlds, the Power blocks variant (golden, wide and fast blocks, slow motion after a combo) and sky zones from the city to space.', '36 levels in vier werelden, de variant Powerblokken (gouden, brede en snelle blokken, slowmotion na een combo) en luchtzones van de stad tot de ruimte.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }],
    desc: T('Tap at the right moment and stack your tower to the clouds.', 'Tik op het goede moment en bouw je toren tot in de wolken.'),
    tags: 'toren stapelen timing tik tower stack tap timing blocks stack stapel',
    daily: true,
    score: { unit: 'points', better: 'max' },
    icon: '<rect x="5" y="16" width="14" height="4" rx="1"/><rect x="6.5" y="11.5" width="11" height="4" rx="1"/><rect x="8" y="7" width="8" height="4" rx="1"/><path d="M12 3v2"/>',
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + v : null; },
    controls: [
      { keys: ['Space', 'Enter'], pad: 'A', touch: T('Tap', 'Tikken'), do: T('Drop the block', 'Blok laten vallen') },
    ],
    help: T(`<p>A block slides back and forth above your tower. Tap (or press space) to drop it. Whatever sticks out over the edge falls off, so your next block gets smaller.</p>
      <p>Drop a block exactly on top for a <b>perfect</b>: nothing gets cut off. Three perfects in a row and your block grows a little again.</p>
      <p>The blocks keep getting faster. The game is over when you miss the tower completely.</p>
      <p><b>Easy</b>: slower blocks and a perfect is easier to get. <b>Hard</b>: faster blocks and you have to be spot on.</p>
      <p><b>Power blocks</b>: now and then a special block comes along. <b>Golden</b> (star): ${GOLD} bonus points, ${GOLD * 2} for a perfect. <b>Wide</b> (arrows): your tower grows wider again. <b>Fast</b> (chevrons): slides faster, ${FAST} bonus points for a perfect. Five perfects in a row give ${SLOW} blocks in slow motion.</p>
      <p>In the <b>levels</b> you build to a goal: a height, a number of perfects, golden blocks or points.</p>`,
    `<p>Boven je toren schuift een blok heen en weer. Tik (of druk op spatie) om het te laten vallen. Wat over de rand steekt valt eraf, dus je volgende blok wordt kleiner.</p>
      <p>Laat een blok precies bovenop vallen voor een <b>perfect</b>: er gaat niets af. Drie keer achter elkaar perfect en je blok groeit weer een stukje.</p>
      <p>De blokken gaan steeds sneller. Het spel is voorbij als je de toren helemaal mist.</p>
      <p><b>Makkelijk</b>: tragere blokken en een perfect is makkelijker. <b>Moeilijk</b>: snellere blokken en je moet het precies raken.</p>
      <p><b>Powerblokken</b>: af en toe komt er een speciaal blok langs. <b>Goud</b> (ster): ${GOLD} bonuspunten, ${GOLD * 2} bij perfect. <b>Breed</b> (pijlen): je toren wordt weer breder. <b>Snel</b> (pijltjes): schuift sneller, ${FAST} bonuspunten bij perfect. Vijf keer perfect op rij geeft ${SLOW} blokken in slowmotion.</p>
      <p>In de <b>levels</b> bouw je naar een doel: een hoogte, een aantal perfects, gouden blokken of punten.</p>`),
    levels: {
      count: LV.length,
      get: (n) => tsLevel(n),
      endless: (k, n) => tsLevel(n, k),
      worlds: [[T('City', 'Stad'), 1], [T('Clouds', 'Wolken'), 10], [T('Power Blocks', 'Powerblokken'), 19], [T('Space', 'Ruimte'), 28]],
    },
    achievements: [
      { id: 'h25', name: T('Skyscraper', 'Wolkenkrabber'), desc: T('Stack 25 blocks.', 'Stapel 25 blokken.'), icon: 'flag', test: (e) => (e.data && e.data.height != null ? e.data.height : e.score) >= 25 },
      { id: 'h50', name: T('Into the clouds', 'In de wolken'), desc: T('Stack 50 blocks.', 'Stapel 50 blokken.'), icon: 'star', test: (e) => (e.data && e.data.height != null ? e.data.height : e.score) >= 50 },
      { id: 'h100', name: T('Space tower', 'Ruimtetoren'), desc: T('Stack 100 blocks.', 'Stapel 100 blokken.'), icon: 'crown', test: (e) => (e.data && e.data.height != null ? e.data.height : e.score) >= 100 },
      { id: 'perfect8', name: T('Steady hand', 'Vaste hand'), desc: T('Get 8 perfects in a row.', 'Haal 8 keer achter elkaar perfect.'), icon: 'flame', test: (e) => e.data && e.data.bestRun >= 8 },
      { id: 'gold5', name: T('Gold Tower', 'Gouden toren'), desc: T('Place 5 golden blocks in one game.', 'Plaats 5 gouden blokken in één potje.'), icon: 'starFill', test: (e) => e.data && e.data.gold >= 5 },
      { id: 'pts100', name: T('Power Builder', 'Powerbouwer'), desc: T('Score 100 points with Power blocks.', 'Haal 100 punten met Powerblokken.'), icon: 'bolt', test: (e) => e.data && e.data.var === 'power' && e.score >= 100 },
    ],
    css,
    tune: TUNE,
    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      // new options: always the default in the daily challenge (locked without this option)
      const opt = (k, d) => (ctx.locked && !(k in ctx.session.options) ? d : ctx.option(k, d));
      const power = opt('var', 'classic') === 'power';
      const goal = lvl ? opt('goal', 'h') : null, target = lvl ? opt('target', 10) : 0;
      // difficulty: speed of the blocks and how precise a perfect must be (daily/duel without it: normal)
      const lv = ctx.option('level', 'normal');
      const DIFF = { easy: { speed: 0.75, perfect: 8 }, normal: { speed: 1, perfect: PERFECT }, hard: { speed: 1.3, perfect: 3 } }[lv] || { speed: 1, perfect: PERFECT };
      const speedMul = DIFF.speed * (lvl ? opt('sp', 1) : 1);
      const bestKey = (lv === 'normal' ? 'score' : 'score:' + lv) + (power ? ':power' : '');
      const best = lvl ? 0 : ctx.best(bestKey) || 0;
      const items = [{ key: 's', label: power ? T('Points', 'Punten') : T('Height', 'Hoogte'), value: 0, hl: true }];
      if (lvl) items.push({ key: 'g', label: T('Goal', 'Doel'), value: '0/' + target });
      if (power && !lvl) items.push({ key: 'h', label: T('Height', 'Hoogte'), value: 0 });
      if (!power || lvl) items.push({ key: 'p', label: 'Perfect', value: 0 });
      if (!lvl) items.push({ key: 'b', label: T('Best', 'Record'), value: best || '–' });
      const bar = ctx.bar(items);
      root.appendChild(bar);
      const segs = [];
      if (!ctx.locked || 'level' in ctx.session.options) segs.push(ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal'));
      if (!lvl && (!ctx.locked || 'var' in ctx.session.options)) segs.push(ctx.optionSeg('var', [['classic', T('Classic', 'Klassiek')], ['power', T('Power blocks', 'Powerblokken')]], 'classic'));
      if (segs.length) root.appendChild(h('div', { class: 'g-row' }, segs));
      const { wrap, g } = ctx.canvas(W, H);
      wrap.classList.add('ts-wrap');
      root.appendChild(h('div', { class: 'ts-hint' }, T('Tap the tower or press space', 'Tik op de toren of druk op spatie')));

      const hue0 = ctx.rand(360);
      const color = (i, l) => `hsl(${(hue0 + i * 8) % 360}, 62%, ${l || 60}%)`;
      // the stack: { x, w, kind } from the bottom up; the first is the base
      const base = lvl ? opt('base', BASE) : ctx.tune('base'); // the widest a block can grow back to
      const stack = [{ x: (W - base) / 2, w: base }];
      let cur = null, falling = [], sparks = [], state = 'ready', run = 0, bestRun = 0, perfects = 0, cam = 0, flash = 0;
      let bonus = 0, gold = 0, slow = 0, zone = 0, zoneT = 0, pop = null;
      const clouds = Array.from({ length: 7 }, (_, i) => ({ x: ctx.rand(W), y: 140 + i * 210 + ctx.rand(80), s: 0.7 + ctx.rng.next() * 0.6, v: 6 + ctx.rand(10) }));
      const stars = Array.from({ length: 60 }, () => ({ x: ctx.rand(W), y: ctx.rand(H), r: 0.6 + ctx.rng.next() * 1.2 }));
      // the city skyline is only scenery: its own little generator, so the seeded game stays exactly as before
      let sd = hue0 * 7919 + 17;
      const lcg = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      const city = [];
      for (let x = -6; x < W;) { const w = 26 + lcg() * 34; city.push({ x, w, h: 50 + lcg() * 130, lit: lcg() }); x += w + 2; }
      // power blocks: which layer gets which block is fixed at the start, so a duel or level is the same for everyone
      const plan = [];
      if (power) {
        let sinceGold = 0;
        for (let n = 0; n < 400; n++) {
          const r = ctx.rng.next();
          let k = n < 2 ? null : r < 0.15 ? 'gold' : r < 0.26 ? 'wide' : n >= 6 && r < 0.36 ? 'fast' : null;
          if (n >= 2 && k !== 'gold' && ++sinceGold >= 8) k = 'gold';
          if (k === 'gold') sinceGold = 0;
          plan.push(k);
        }
      }
      const calm = App.reducedMotion();
      const height = () => stack.length - 1;
      const score = () => height() + bonus;
      const progress = () => (goal === 'h' ? height() : goal === 'p' ? perfects : goal === 's' ? bestRun : goal === 'g' ? gold : score());

      function spawn() {
        const top = stack[stack.length - 1], n = stack.length;
        const fromLeft = n % 2 === 0;
        cur = { x: fromLeft ? -top.w : W, w: top.w, dir: fromLeft ? 1 : -1, n, kind: plan[n] || null };
      }
      const yOf = (i) => H - FLOOR - (i + 1) * BH; // world y of layer i (0 = base)

      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(T('Tap to start', 'Tik om te starten'), lvl ? ctx.session.goal || T('Drop each block right on top', 'Laat elk blok precies bovenop vallen') : T('Drop each block right on top', 'Laat elk blok precies bovenop vallen'));

      function drop() {
        if (state === 'ready') { state = 'play'; ov.remove(); spawn(); ctx.sfx.tap(); return; }
        if (state === 'paused') { state = 'play'; ov.remove(); return; }
        if (state !== 'play' || !cur) return;
        const top = stack[stack.length - 1];
        const dx = cur.x - top.x;
        const layer = stack.length, kind = cur.kind;
        let perfect = false;
        if (Math.abs(dx) <= DIFF.perfect * ctx.tune('perfect')) {
          perfect = true;
          run++; perfects++; bestRun = Math.max(bestRun, run);
          let w = top.w, x = top.x;
          if (run >= 3 && w < base) { const grow = Math.min(ctx.tune('regrow'), base - w); w += grow; x -= grow / 2; }
          stack.push({ x, w, kind });
          flash = calm ? 0 : 1;
          if (!calm) for (let k = 0; k < 14; k++) sparks.push({ x: x + w / 2, y: yOf(layer) + BH / 2, vx: (Math.cos(k / 14 * Math.PI * 2)) * (90 + ctx.rand(60)), vy: Math.sin(k / 14 * Math.PI * 2) * (60 + ctx.rand(40)), life: 0.6 });
          ctx.tone(520 + Math.min(run, 12) * 60, 0.09, 'triangle', 0.07);
          ctx.vibrate(12);
        } else {
          run = 0;
          const left = Math.max(cur.x, top.x), right = Math.min(cur.x + cur.w, top.x + top.w);
          const w = right - left;
          if (w <= 0) {
            falling.push({ x: cur.x, w: cur.w, y: yOf(layer), vy: 0, vr: cur.dir * 1.5, r: 0, layer, kind });
            cur = null;
            return die();
          }
          stack.push({ x: left, w, kind });
          // the piece that sticks out falls off
          const cutX = dx > 0 ? right : cur.x, cutW = cur.w - w;
          falling.push({ x: cutX, w: cutW, y: yOf(layer), vy: 0, vr: (dx > 0 ? 1 : -1) * (1 + ctx.rng.next()), r: 0, layer, kind });
          ctx.tone(330 + Math.min(layer, 40) * 6, 0.06, 'sine', 0.05);
        }
        // what a power block does once it is on the tower
        if (kind === 'gold') { gold++; bonus += perfect ? GOLD * 2 : GOLD; say('+' + (perfect ? GOLD * 2 : GOLD)); ctx.tone(1046, 0.12, 'triangle', 0.07); }
        else if (kind === 'wide') { const s = stack[stack.length - 1], grow = Math.min(WIDE, base - s.w); if (grow > 0) { s.w += grow; s.x = Math.max(0, Math.min(W - s.w, s.x - grow / 2)); say(T('Wider', 'Breder')); } }
        else if (kind === 'fast' && perfect) { bonus += FAST; say('+' + FAST); }
        if (slow > 0) slow--; // this block was one of the slow ones
        if (power && perfect && run % 5 === 0) { slow = SLOW; say(T('Slow motion', 'Slowmotion')); }
        cur = null;
        bar.set('s', score());
        if (power && !lvl) bar.set('h', height());
        if (!power || lvl) bar.set('p', perfects);
        if (lvl) bar.set('g', Math.min(progress(), target) + '/' + target);
        else if (score() > best && best) bar.set('b', score());
        const z = ZONES.reduce((a, zz, i) => (height() >= zz[0] ? i : a), 0);
        if (z > zone) { zone = z; zoneT = 2; }
        if (lvl && progress() >= target) return win();
        spawn();
      }
      function say(text) { pop = { text, t: 1 }; }

      const data = () => ({ perfects, bestRun, height: height(), gold, bonus, var: power ? 'power' : 'classic' });
      function win() {
        state = 'won';
        ctx.sfx.good(); ctx.vibrate(20);
        ctx.timeout(() => ctx.finish({
          win: true, score: score(), data: data(),
          title: T('Goal reached', 'Doel gehaald'),
          text: T('Your tower is ' + height() + (height() === 1 ? ' block' : ' blocks') + ' high.', 'Je toren is ' + height() + (height() === 1 ? ' blok' : ' blokken') + ' hoog.'),
          stats: [[T('Height', 'Hoogte'), height()], ['Perfect', perfects], [T('Best run', 'Langste reeks'), bestRun]].concat(power ? [[T('Points', 'Punten'), score()]] : []),
        }), 800);
      }

      function die() {
        state = 'dead';
        const sc = score(), ht = height();
        ctx.sfx.bad(); ctx.vibrate([20, 40, 20]);
        if (!lvl) ctx.setBest(bestKey, sc, 'max');
        const stats = [[T('Height', 'Hoogte'), ht], ['Perfect', perfects], [T('Best run', 'Langste reeks'), bestRun]];
        if (power) stats.push([T('Golden blocks', 'Gouden blokken'), gold], [T('Points', 'Punten'), sc]);
        ctx.timeout(() => ctx.finish({
          win: lvl ? false : sc > 0 ? true : undefined, score: sc,
          data: data(),
          title: lvl ? T('Not quite', 'Niet gehaald') : sc > best && best ? T('New best', 'Nieuw record') : T('The tower is done', 'De toren is af'),
          text: lvl ? T('You got to ' + Math.min(progress(), target) + ' of ' + target + '.', 'Je kwam tot ' + Math.min(progress(), target) + ' van de ' + target + '.')
            : power ? T(sc + ' points with a tower of ' + ht + (ht === 1 ? ' block.' : ' blocks.'), sc + ' punten met een toren van ' + ht + (ht === 1 ? ' blok.' : ' blokken.'))
              : T('Your tower is ' + sc + (sc === 1 ? ' block' : ' blocks') + ' high.', 'Je toren is ' + sc + (sc === 1 ? ' blok' : ' blokken') + ' hoog.'),
          stats,
        }), 1100);
      }

      ctx.on(wrap, 'pointerdown', (e) => { e.preventDefault(); drop(); });
      ctx.keys((e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); drop(); } });
      ctx.on(document, 'visibilitychange', () => { if (document.hidden && state === 'play') { state = 'paused'; showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); } });

      ctx.loop((dt) => {
        if (state === 'play' && cur) {
          // the speed is read every frame, so the Sandbox sliders apply at once
          const mul = (cur.kind === 'fast' ? 1.45 : 1) * (slow > 0 ? 0.55 : 1);
          cur.x += cur.dir * Math.min(ctx.tune('top'), ctx.tune('speed') + cur.n * ctx.tune('ramp')) * speedMul * mul * dt;
          const lim = W * 0.08;
          if (cur.x > W - cur.w + lim) { cur.x = W - cur.w + lim; cur.dir = -1; }
          if (cur.x < -lim) { cur.x = -lim; cur.dir = 1; }
        }
        for (const f of falling) { f.vy += 1500 * dt; f.y += f.vy * dt; f.r += f.vr * dt; }
        falling = falling.filter((f) => f.y < yOf(0) + H);
        for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; }
        sparks = sparks.filter((s) => s.life > 0);
        if (!calm) for (const c of clouds) { c.x += c.v * dt; if (c.x > W + 80) c.x = -80; }
        flash = Math.max(0, flash - dt * 3);
        zoneT = Math.max(0, zoneT - dt);
        if (pop) { pop.t -= dt * 1.2; if (pop.t <= 0) pop = null; }
        // camera: keep the top of the tower in the upper half
        const camT = Math.max(0, (stack.length + 1) * BH - (H - FLOOR) * 0.52);
        cam = calm ? camT : cam + (camT - cam) * Math.min(1, dt * 5);
        draw();
      });

      const cloud = (x, y, rx, ry) => { g.moveTo(x + rx, y); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); };
      const KIND_COL = { gold: '#F2C641', wide: '#7FCFC4', fast: '#E8604C' };
      // the symbol on a power block, so it never depends on colour alone
      function mark(kind, x, y, w) {
        if (!kind || w < 22) return;
        const cx = x + w / 2, cy = y + BH / 2 - 1;
        g.save();
        g.fillStyle = '#231F2A'; g.strokeStyle = '#231F2A'; g.lineWidth = 2.4; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath();
        if (kind === 'gold') { for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 3.6 : 8.5; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.closePath(); g.fill(); }
        else if (kind === 'wide') { const s = Math.min(18, w / 2 - 6); g.moveTo(cx - s, cy); g.lineTo(cx + s, cy); g.moveTo(cx - s + 5, cy - 5); g.lineTo(cx - s, cy); g.lineTo(cx - s + 5, cy + 5); g.moveTo(cx + s - 5, cy - 5); g.lineTo(cx + s, cy); g.lineTo(cx + s - 5, cy + 5); g.stroke(); }
        else { for (const o of [-6, 3]) { g.moveTo(cx + o, cy - 6); g.lineTo(cx + o + 6, cy); g.lineTo(cx + o, cy + 6); } g.stroke(); }
        g.restore();
      }
      function block(x, y, w, col, i, kind) {
        g.fillStyle = kind ? KIND_COL[kind] : col; g.fillRect(x, y, w, BH);
        g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, y + BH - 6, w, 6);
        g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 4, y + 4, Math.max(0, Math.min(18, w - 8)), 3);
        g.strokeStyle = '#231F2A'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, BH - 2);
        if (kind) mark(kind, x, y, w);
        else if (i % 5 === 0 && i > 0 && w > 30) { g.fillStyle = 'rgba(35,31,42,.35)'; g.font = '700 12px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(String(i), x + w / 2, y + 16); }
      }
      const outlined = (text, x, y, size, fill) => { g.font = '800 ' + size + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = Math.max(4, size / 7); g.strokeStyle = '#231F2A'; g.strokeText(text, x, y); g.fillStyle = fill; g.fillText(text, x, y); };
      function draw() {
        const ht = cam / BH;
        // sky: blue by day, getting darker higher up, into space
        const k = Math.min(1, ht / 70);
        const top = `hsl(${210 + k * 30}, ${60 - k * 20}%, ${70 - k * 58}%)`, bottom = `hsl(${200 + k * 30}, ${65 - k * 20}%, ${85 - k * 55}%)`;
        const grad = g.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, top); grad.addColorStop(1, bottom);
        g.fillStyle = grad; g.fillRect(0, 0, W, H);
        if (k > 0.3) { g.fillStyle = `rgba(255,255,255,${(k - 0.3) * 1.2})`; for (const s of stars) { g.beginPath(); g.arc(s.x, (s.y + cam * 0.2) % H, s.r, 0, 7); g.fill(); } }
        // space: a ringed planet drifts into view
        if (k > 0.55) {
          const a = Math.min(1, (k - 0.55) * 3), px = 280, py = 120 + ((cam * 0.04) % 60);
          g.globalAlpha = a;
          g.fillStyle = '#C98BD9'; g.beginPath(); g.arc(px, py, 26, 0, 7); g.fill();
          g.strokeStyle = '#F2C641'; g.lineWidth = 4; g.beginPath(); g.ellipse(px, py, 44, 10, -0.35, 0, 7); g.stroke();
          g.globalAlpha = 1;
        }
        // clouds (parallax)
        g.fillStyle = `rgba(255,255,255,${0.85 - k * 0.6})`;
        for (const c of clouds) {
          const y = ((c.y + cam * 0.5) % (H + 1500)) - 200;
          if (y < -60 || y > H) continue;
          g.beginPath(); cloud(c.x, y, 34 * c.s, 13 * c.s); cloud(c.x + 22 * c.s, y - 8 * c.s, 22 * c.s, 14 * c.s); cloud(c.x - 20 * c.s, y + 2, 20 * c.s, 10 * c.s); g.fill();
        }
        // the city skyline behind the tower, sinking away slower than the ground
        const cy = H - FLOOR + cam * 0.6;
        if (cy - 190 < H) {
          for (const b of city) {
            g.fillStyle = 'rgba(52,62,92,.55)'; g.fillRect(b.x, cy - b.h, b.w, b.h);
            g.fillStyle = 'rgba(255,236,150,.55)';
            for (let wy = cy - b.h + 8; wy < cy - 8; wy += 14) for (let wx = b.x + 5; wx < b.x + b.w - 8; wx += 9) if ((wx * 7 + wy * 3 + b.lit * 100) % 5 < 1.6) g.fillRect(wx, wy, 4, 6);
          }
        }
        g.save();
        g.translate(0, cam);
        // ground
        g.fillStyle = '#6EAD4F'; g.fillRect(-10, H - FLOOR, W + 20, FLOOR + cam + 20);
        g.fillStyle = '#5C9A40'; g.fillRect(-10, H - FLOOR, W + 20, 6);
        g.strokeStyle = '#231F2A'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, H - FLOOR); g.lineTo(W, H - FLOOR); g.stroke();
        // tower
        const from = Math.max(0, Math.floor((cam - FLOOR) / BH) - 1);
        for (let i = from; i < stack.length; i++) block(stack[i].x, yOf(i), stack[i].w, i === 0 ? '#8a8190' : color(i), i, stack[i].kind);
        if (flash > 0 && stack.length > 1) {
          const s = stack[stack.length - 1], y = yOf(stack.length - 1);
          g.strokeStyle = `rgba(255,255,255,${flash})`; g.lineWidth = 3;
          const p = (1 - flash) * 12;
          g.strokeRect(s.x - p, y - p, s.w + p * 2, BH + p * 2);
        }
        if (cur) block(cur.x, yOf(stack.length), cur.w, color(stack.length), stack.length, cur.kind);
        for (const f of falling) {
          g.save(); g.translate(f.x + f.w / 2, f.y + BH / 2); g.rotate(f.r); g.translate(-f.w / 2, -BH / 2);
          block(0, 0, f.w, color(f.layer, 52), -1, f.kind);
          g.restore();
        }
        for (const s of sparks) { g.fillStyle = `rgba(255,236,150,${s.life / 0.6})`; g.beginPath(); g.arc(s.x, s.y, 3, 0, 7); g.fill(); }
        g.restore();
        // the score, big at the top
        if (state !== 'ready') {
          outlined(String(score()), W / 2, 62, 44, '#FBF6EA');
          if (run >= 2 && state === 'play') outlined('Perfect ×' + run, W / 2, 86, 16, '#F2C641');
          if (slow > 0 && state === 'play') outlined(T('Slow motion', 'Slowmotion') + ' ×' + slow, W / 2, 108, 14, '#9FD8F2');
          if (lvl) { g.font = '700 13px system-ui, sans-serif'; g.textAlign = 'left'; g.fillStyle = 'rgba(35,31,42,.75)'; g.fillRect(8, 8, 74, 24); g.fillStyle = '#FBF6EA'; g.fillText(T('Goal ', 'Doel ') + Math.min(progress(), target) + '/' + target, 14, 25); }
        }
        if (pop) outlined(pop.text, W / 2, 140 - (calm ? 0 : (1 - pop.t) * 20), 22, '#F2C641');
        if (zoneT > 0) { g.globalAlpha = Math.min(1, zoneT); outlined(ZONES[zone][1], W / 2, H / 2 - 40, 30, '#FBF6EA'); g.globalAlpha = 1; }
      }
      draw();
    },
  });
})();
