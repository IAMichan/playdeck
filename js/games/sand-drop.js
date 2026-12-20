/* Sand Drop: blocks of four squares made of coloured sand fall into a well. As soon as one lands it crumbles into
   grains that slide and pour down. A band of one colour that runs unbroken from the left wall to the right wall
   disappears; the well must not fill up to the top.
   The sand is a grid of grains (a falling-sand simulation): a grain drops when the cell below is free, otherwise it
   slides diagonally down when it can. The grid is drawn into one small image that is scaled up, so it stays fast on a
   phone. Every colour has its own texture (stripes, dots, lines, checks), so colour never carries meaning alone.
   The order and colours of the blocks come from a generator seeded by ctx.rng, the same for everyone in a daily
   challenge, a duel or a level; how the sand pours uses its own generator. Rules for tests: App.sandDrop. */
(function (App) {
  'use strict';
  const T = App.T;
  const INK = '#231F2A';

  /* ---------- colours and textures ---------- */
  const COLS = [
    { rgb: [214, 69, 61], name: T('red', 'rood') },
    { rgb: [58, 120, 201], name: T('blue', 'blauw') },
    { rgb: [242, 198, 65], name: T('yellow', 'geel') },
    { rgb: [78, 159, 94], name: T('green', 'groen') },
    { rgb: [123, 92, 200], name: T('purple', 'paars') },
    { rgb: [238, 142, 51], name: T('orange', 'oranje') },
  ];
  /** The texture of each colour, fixed on the screen: plain, stripes, dots, lines, checks, columns. */
  const PATTERN = [
    () => false,
    (x, y) => (x + y) % 4 === 0,
    (x, y) => x % 3 === 1 && y % 3 === 1,
    (x, y) => y % 3 === 0,
    (x, y) => ((x >> 1) + (y >> 1)) % 2 === 0,
    (x) => x % 3 === 0,
  ];

  /* ---------- the shapes: the seven blocks of four squares, in four turns ---------- */
  const BASE = [
    [4, [[0, 1], [1, 1], [2, 1], [3, 1]]], [3, [[0, 0], [0, 1], [1, 1], [2, 1]]], [3, [[2, 0], [0, 1], [1, 1], [2, 1]]],
    [2, [[0, 0], [1, 0], [0, 1], [1, 1]]], [3, [[1, 0], [2, 0], [0, 1], [1, 1]]], [3, [[1, 0], [0, 1], [1, 1], [2, 1]]],
    [3, [[0, 0], [1, 0], [1, 1], [2, 1]]],
  ];
  const SHAPES = BASE.map(([n, cells]) => {
    const rots = [cells];
    for (let r = 1; r < 4; r++) rots.push(rots[r - 1].map(([x, y]) => [n - 1 - y, x]));
    return { n, rots };
  });

  /* ---------- the rules without drawing ---------- */
  const lib = {
    SHAPES, PATTERN,
    /** One step of the sand: bottom up; a grain falls, or slides diagonally down. Returns how many grains moved. */
    step(grid, noise, w, hgt, rnd, frozen) {
      let moved = 0;
      for (let y = hgt - 2; y >= 0; y--) {
        const ltr = rnd() < 0.5, row = y * w;
        for (let k = 0; k < w; k++) {
          const x = ltr ? k : w - 1 - k, i = row + x;
          const v = grid[i];
          if (!v || (frozen && frozen[i])) continue;
          const b = i + w;
          let to = -1;
          if (!grid[b]) to = b;
          else {
            const l = x > 0 && !grid[b - 1] && !grid[i - 1], r = x < w - 1 && !grid[b + 1] && !grid[i + 1];
            if (l && r) to = rnd() < 0.5 ? b - 1 : b + 1;
            else if (l) to = b - 1;
            else if (r) to = b + 1;
          }
          if (to >= 0) { grid[to] = v; grid[i] = 0; const nz = noise[i]; noise[i] = noise[to]; noise[to] = nz; moved++; }
        }
      }
      return moved;
    },
    /** Every grain of a band of one colour that touches both walls (grains touching at corners count). */
    bands(grid, w, hgt) {
      const seen = new Uint8Array(w * hgt), q = new Int32Array(w * hgt), out = [];
      for (let y = 0; y < hgt; y++) {
        const s = y * w;
        if (!grid[s] || seen[s]) continue;
        const c = grid[s];
        let head = 0, tail = 0, right = false;
        q[tail++] = s; seen[s] = 1;
        while (head < tail) {
          const i = q[head++], x = i % w, yy = (i / w) | 0;
          if (x === w - 1) right = true;
          for (let dy = -1; dy <= 1; dy++) {
            const ny = yy + dy;
            if (ny < 0 || ny >= hgt) continue;
            for (let dx = -1; dx <= 1; dx++) {
              const nx = x + dx;
              if (nx < 0 || nx >= w || (!dx && !dy)) continue;
              const j = ny * w + nx;
              if (!seen[j] && grid[j] === c) { seen[j] = 1; q[tail++] = j; }
            }
          }
        }
        if (right) out.push(Array.from(q.subarray(0, tail)));
      }
      return out;
    },
    /** Does block `type` in turn `rot` with its box at grain (px, py) overlap sand or a wall? */
    hits(grid, w, hgt, u, type, rot, px, py) {
      for (const [bx, by] of SHAPES[type].rots[rot & 3]) {
        const x0 = px + bx * u, y0 = py + by * u;
        if (x0 < 0 || x0 + u > w || y0 + u > hgt) return true;
        for (let y = Math.max(0, y0); y < y0 + u; y++) { const row = y * w; for (let x = x0; x < x0 + u; x++) if (grid[row + x]) return true; }
      }
      return false;
    },
    /** Points for a band: one for every ten grains (at least one), times the chain. */
    points: (grains, chain) => Math.max(1, Math.round(grains / 10)) * chain,
  };
  App.sandDrop = lib;

  /* ---------- levels: three worlds of ten, then endless ---------- */
  function sandLevel(n, k) {
    let o;
    if (k) {
      const G = App.levels;
      o = { bands: Math.round(G.grow(k, 8, 14, 30)), cols: G.cycle(k, [4, 5, 5]), sp: Math.round(G.grow(k, 1.4, 2.2, 30) * 10) / 10 };
    } else {
      const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
      if (w === 0) o = { bands: 1 + Math.floor(i / 2), cols: 3, sp: Math.round((0.8 + i * 0.03) * 100) / 100 };
      else if (w === 1) o = { bands: 4 + Math.floor(i / 2), cols: 4, sp: Math.round((1 + i * 0.03) * 100) / 100 };
      else o = { bands: 5 + Math.floor(i / 2), cols: i < 5 ? 4 : 5, sp: Math.round((1.2 + i * 0.04) * 100) / 100 };
    }
    const par = o.bands * 30 + 20, p2 = Math.round(par * 1.6);
    const mmss = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    return {
      options: o,
      goal: T(`Clear ${o.bands} bands`, `Ruim ${o.bands} banen op`),
      stars: (r) => { const t = r.data && r.data.t; return t == null ? 1 : t <= par ? 3 : t <= p2 ? 2 : 1; },
      starsText: T(`Stars: 3★ within ${mmss(par)} · 2★ within ${mmss(p2)}`, `Sterren: 3★ binnen ${mmss(par)} · 2★ binnen ${mmss(p2)}`),
    };
  }

  const pct = (v) => Math.round(v * 100) + '%';
  const TUNE = [
    { key: 'speed', name: T('Fall speed', 'Valsnelheid'), desc: T('How fast the blocks fall.', 'Hoe snel de blokken vallen.'), min: 0.5, max: 2, step: 0.05, def: 1, fmt: pct },
    { key: 'cols', name: T('Colours', 'Kleuren'), desc: T('Fewer colours make bands much easier.', 'Minder kleuren maken banen veel makkelijker.'), min: 3, max: 6, step: 1, def: 4, restart: true },
    { key: 'width', name: T('Well width', 'Breedte van de put'), desc: T('In blocks. A wider well needs longer bands.', 'In blokken. Een bredere put vraagt langere banen.'), min: 8, max: 12, step: 1, def: 10, restart: true },
    { key: 'grain', name: T('Grains per square', 'Korrels per vakje'), desc: T('Finer sand flows more smoothly.', 'Fijner zand stroomt soepeler.'), min: 4, max: 8, step: 1, def: 6, restart: true, fmt: (v) => v + '×' + v },
    { key: 'flow', name: T('Sand flow', 'Zandstroom'), desc: T('How fast the sand pours and settles.', 'Hoe snel het zand stroomt en tot rust komt.'), min: 1, max: 4, step: 1, def: 2 },
  ];

  const css = `
  .sdr-wrap { max-width: min(400px, calc((100vh - 270px) * var(--sdr-ar) + 20px)); min-width: min(100%, 250px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 16px; background: var(--p-orange); box-shadow: 0 4px 0 var(--sdr-sh); --sdr-sh: var(--ill-shadow); user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .sdr-wrap { --sdr-sh: rgba(0, 0, 0, .6); }
  .sdr-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 8px; }
  .sdr-wrap .overlay { inset: 8px; border-radius: 8px; background: rgba(35, 31, 42, .3); backdrop-filter: none; }
  .sdr-wrap .overlay > div { max-width: 82%; background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 18px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; }
  .sdr-wrap .overlay p { color: #5b5560; }
  .sdr-hint { font-size: 13px; color: var(--muted); text-align: center; max-width: 360px; }
  .sdr-live { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  @media (prefers-reduced-motion: reduce) { .sdr-wrap .overlay > div { animation: none; } }
  `;

  App.register({
    id: 'sand-drop',
    name: T('Sand Drop', 'Zandval'),
    cat: 'puzzle',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Falling blocks of coloured sand crumble as they land: pour one colour from wall to wall to clear it.', 'Vallende blokken gekleurd zand brokkelen af als ze landen: laat één kleur van muur tot muur lopen om hem weg te spelen.'),
    tags: 'sand falling blocks grains pour bands colours tetromino zand vallende blokken korrels kleuren sandtris',
    icon: '<path d="M5 4h9v4.5H9.5V13H5z"/><path d="M3 20c2.5-4 5-5.5 9-5.5s6.5 1.5 9 5.5z"/><path d="M12 15v-1M16 11v.01M18.5 8v.01"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#3A78C9" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="41" rx="17" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<g stroke="#231F2A" stroke-width="2" stroke-linejoin="round">' +
      '<path d="M6 40c3-7 8-11.5 18-11.5S39 33 42 40z" fill="#F2C641"/>' +
      '<path d="M7.4 37.4c4.3-3.6 9.6-5 16.6-5s12.3 1.4 16.6 5L42 40H6z" fill="#D6453D"/>' +
      '<path d="M14 6h15v6.5h-5V19h-5v-6.5h-5z" fill="#2A5796" transform="translate(0 2)"/>' +
      '<path d="M14 6h15v6.5h-5V19h-5v-6.5h-5z" fill="#4E9F5E"/></g>' +
      '<g fill="#FBF6EA" opacity=".85"><circle cx="17" cy="9" r=".9"/><circle cx="22" cy="8.5" r=".9"/><circle cx="26" cy="10" r=".9"/><circle cx="21" cy="15" r=".9"/></g>' +
      '<g fill="#4E9F5E" stroke="#231F2A" stroke-width=".8"><circle cx="21.2" cy="23.6" r="1.4"/><circle cx="23.6" cy="26.4" r="1.2"/><circle cx="20" cy="27" r="1"/></g>' +
      '<path d="M10 35.4c2.6-1.6 4.6-2.2 6.6-2.4" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>',
    help: T(`<p>Blocks of four squares made of <b>coloured sand</b> fall into the well. Slide and turn them while they fall. As soon as a block lands it crumbles: the grains pour down and slide off slopes.</p>
      <p>When sand of one colour runs in an unbroken band from the <b>left wall to the right wall</b>, the whole band disappears for points. A band that forms while the sand is still settling is a <b>chain</b> and counts double, triple and so on.</p>
      <p>Every colour has its own texture (stripes, dots, lines, checks). The game is over when a new block has no room at the top. The faster you play, the faster the blocks fall.</p>
      <h3>Levels</h3><p>Clear a number of bands before the well is full: the quicker, the more stars.</p>`,
    `<p>Blokken van vier vakjes van <b>gekleurd zand</b> vallen in de put. Schuif en draai ze terwijl ze vallen. Zodra een blok landt brokkelt het af: de korrels stromen omlaag en glijden van hellingen.</p>
      <p>Loopt zand van één kleur in een ononderbroken baan van de <b>linkermuur tot de rechtermuur</b>, dan verdwijnt die hele baan voor punten. Een baan die ontstaat terwijl het zand nog zakt is een <b>ketting</b> en telt dubbel, driedubbel enzovoort.</p>
      <p>Elke kleur heeft een eigen structuur (strepen, stippen, lijnen, ruitjes). Het spel is voorbij als een nieuw blok bovenin geen plek meer heeft. Hoe langer je speelt, hoe sneller de blokken vallen.</p>
      <h3>Levels</h3><p>Ruim een aantal banen op voordat de put vol is: hoe sneller, hoe meer sterren.</p>`),
    controls: [
      { keys: ['Left', 'Right', 'A', 'D'], pad: 'dpad', touch: T('Drag left or right', 'Sleep naar links of rechts'), do: T('Slide the block', 'Blok schuiven') },
      { keys: ['Up', 'X', 'W'], pad: 'X', touch: T('Tap the right half', 'Tik op de rechterhelft'), do: T('Turn right', 'Rechtsom draaien') },
      { keys: ['Z'], pad: 'Y', touch: T('Tap the left half', 'Tik op de linkerhelft'), do: T('Turn left', 'Linksom draaien') },
      { keys: ['Down', 'S'], pad: 'dpad', touch: T('Drag down', 'Sleep omlaag'), do: T('Fall faster', 'Sneller vallen') },
      { keys: ['Space'], pad: 'A', touch: T('Flick down quickly', 'Veeg snel omlaag'), do: T('Drop at once', 'Meteen laten vallen') },
      { keys: ['P'], touch: T('Tap to start or continue', 'Tik om te starten of verder te gaan'), do: T('Pause', 'Pauze') },
    ],
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + v : null; },
    achievements: [
      { id: 'chain2', name: T('Landslide', 'Aardverschuiving'), desc: T('Clear two bands in one chain.', 'Ruim twee banen op in één ketting.'), icon: 'bolt', test: (e) => e.data && e.data.chain >= 2 },
      { id: 'bands20', name: T('Sand sweeper', 'Zandveger'), desc: T('Clear 20 bands in one game.', 'Ruim 20 banen op in één spel.'), icon: 'trophy', test: (e) => e.mode !== 'level' && e.data && e.data.bands >= 20 },
      { id: 'big', name: T('Wide river', 'Brede rivier'), desc: T('Clear a band of 600 grains or more.', 'Ruim een baan van 600 korrels of meer op.'), icon: 'starFill', test: (e) => e.data && e.data.biggest >= 600 },
      { id: 'lv30', name: T('Dune master', 'Duinmeester'), desc: T('Pass level 30.', 'Haal level 30.'), icon: 'crown', test: (e) => e.mode === 'level' && e.win && e.level === 30 },
    ],
    levels: {
      count: 30,
      get: (n) => sandLevel(n),
      endless: (k, n) => sandLevel(n, k),
      worlds: [[T('Dunes', 'Duinen'), 1], [T('Quicksand', 'Drijfzand'), 11], [T('Sandstorm', 'Zandstorm'), 21]],
    },
    tune: TUNE,
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const L = lvl ? { bands: +ctx.option('bands', 4), cols: +ctx.option('cols', 3), sp: +ctx.option('sp', 1) } : null;
      const NC = lvl ? L.cols : ctx.tune('cols');
      const BW = lvl ? 10 : ctx.tune('width'), BH = 16, U = lvl ? 6 : ctx.tune('grain');
      const GW = BW * U, GH = BH * U;
      const P = 240 / GW; // screen size of a grain
      const WX = 8, WY = 8, PX = WX + GW * P + 10, PW = 72, W = PX + PW + 8, H = WY + GH * P + 8;
      const best = ctx.best('score') || 0;
      const calm = App.reducedMotion();
      // their own generators from ctx.rng: the blocks never depend on how the sand pours
      const bagRng = App.makeRng(Math.floor(ctx.rng.next() * 4294967296));
      let ss = (Math.floor(ctx.rng.next() * 2147483646) + 1) | 0;
      const srnd = () => (ss = (ss * 16807) % 2147483647) / 2147483647;

      /* ---------- the bar, the canvas ---------- */
      const items = [{ key: 's', label: 'Score', value: 0, hl: true }, { key: 'b', label: T('Bands', 'Banen'), value: lvl ? '0/' + L.bands : 0 }];
      if (lvl) items.push({ key: 'time', label: T('Time', 'Tijd'), value: App.fmtTime(0) });
      else items.push({ key: 'best', label: T('Best', 'Record'), value: best || '–' });
      const bar = ctx.bar(items);
      root.appendChild(bar);
      const { wrap, cv, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('sdr-wrap');
      wrap.style.setProperty('--sdr-ar', (W / H).toFixed(4));
      cv.setAttribute('role', 'img');
      cv.setAttribute('aria-label', T('A well filling with coloured sand', 'Een put die volloopt met gekleurd zand'));
      const live = h('div', { class: 'sdr-live', 'aria-live': 'polite' });
      const touch = matchMedia('(pointer: coarse)').matches;
      const howTo = touch ? T('Drag to slide · tap to turn · flick down to drop', 'Sleep om te schuiven · tik om te draaien · veeg omlaag om te laten vallen')
        : T('Arrows slide · Up turns · Space drops', 'Pijltjes schuiven · omhoog draait · spatie laat vallen');
      root.append(live, h('div', { class: 'sdr-hint' }, howTo + T(' · P pauses', ' · P pauzeert')));

      /* ---------- state ---------- */
      const grid = new Uint8Array(GW * GH), noise = new Uint8Array(GW * GH), frozen = new Uint8Array(GW * GH);
      const queue = [];
      const bag = () => { const a = [0, 1, 2, 3, 4, 5, 6]; for (let i = 6; i > 0; i--) { const j = Math.floor(bagRng.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.map((t) => ({ t, c: 1 + Math.floor(bagRng.next() * NC) })); };
      const refill = () => { while (queue.length < 3) queue.push(...bag()); };
      let cur = null, state = 'ready', stateT = 0, playT = 0, t = 0;
      let score = 0, bands = 0, pieces = 0, chain = 0, maxChain = 0, biggest = 0, level = 1, won = false;
      let fallAcc = 0, simAcc = 0, settleT = 0, clearing = null, checkT = 0, active = false;
      const floats = [];

      /* ---------- overlay, pause, screen lock ---------- */
      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      const hideOverlay = () => ov.remove();
      showOverlay(lvl && ctx.session.goal ? String(ctx.session.goal) : T('Tap to start', 'Tik om te starten'), howTo);
      ctx.on(ov, 'pointerup', (e) => { e.stopPropagation(); go(); });
      let unwake = null;
      const wakeOn = () => { if (!unwake && App.wake && App.wake.hold) unwake = App.wake.hold(); };
      const wakeOff = () => { if (unwake) { unwake(); unwake = null; } };
      ctx.cleanup(wakeOff);
      function go() {
        if (state !== 'ready' && state !== 'paused') return false;
        if (state === 'ready') spawn();
        if (state === 'ready' || state === 'paused') state = 'play';
        hideOverlay(); wakeOn(); ctx.sfx.tap();
        if (document.activeElement && root.contains(document.activeElement)) document.activeElement.blur();
        return true;
      }
      function pause() {
        if (state !== 'play') return;
        state = 'paused'; wakeOff();
        showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan'));
      }
      ctx.on(document, 'visibilitychange', () => { if (document.hidden) pause(); });
      ctx.on(window, 'blur', pause);

      /* ---------- the block ---------- */
      const hits = (type, rot, px, py) => lib.hits(grid, GW, GH, U, type, rot, px, py);
      function spawn() {
        refill();
        const nx = queue.shift(); refill();
        const n = SHAPES[nx.t].n;
        cur = { t: nx.t, c: nx.c, rot: 0, x: Math.round((BW - n) / 2) * U, y: -U * (nx.t === 0 ? 1 : 0) };
        fallAcc = 0;
        if (hits(cur.t, cur.rot, cur.x, Math.max(0, cur.y))) { cur = null; end(false, 'top'); }
      }
      function shift(dx) {
        if (!cur) return false;
        let moved = false;
        for (let k = 0; k < Math.abs(dx); k++) { const s = Math.sign(dx); if (hits(cur.t, cur.rot, cur.x + s, Math.floor(cur.y))) break; cur.x += s; moved = true; }
        return moved;
      }
      function turn(dir) {
        if (!cur || cur.t === 3) return false;
        const to = (cur.rot + (dir > 0 ? 1 : 3)) % 4, y = Math.floor(cur.y);
        for (const k of [0, -1, 1, -2, 2, -3, 3].map((v) => Math.round((v * U) / 2))) {
          if (!hits(cur.t, to, cur.x + k, y)) { cur.rot = to; cur.x += k; ctx.tone(dir > 0 ? 560 : 500, 0.04, 'triangle', 0.015); return true; }
        }
        return false;
      }
      const dropY = () => { let y = Math.floor(cur.y); while (!hits(cur.t, cur.rot, cur.x, y + 1)) y++; return y; };
      function land() {
        const y0 = Math.floor(cur.y);
        let above = false;
        for (const [bx, by] of SHAPES[cur.t].rots[cur.rot]) {
          for (let y = y0 + by * U; y < y0 + by * U + U; y++) {
            if (y < 0) { above = true; continue; }
            for (let x = cur.x + bx * U; x < cur.x + bx * U + U; x++) { const i = y * GW + x; grid[i] = cur.c; noise[i] = (srnd() * 4) | 0; }
          }
        }
        pieces++; chain = 0; active = true; settleT = 0;
        ctx.tone(150 + cur.c * 20, 0.08, 'triangle', 0.035); ctx.vibrate(8);
        cur = null;
        if (above) return end(false, 'top');
        spawn();
      }

      /* ---------- bands ---------- */
      function findBands() {
        const found = lib.bands(grid, GW, GH);
        if (!found.length) return;
        chain++; maxChain = Math.max(maxChain, chain);
        let gain = 0, n = 0;
        for (const b of found) { n += b.length; biggest = Math.max(biggest, b.length); gain += lib.points(b.length, chain); for (const i of b) frozen[i] = 1; }
        bands += found.length; score += gain;
        clearing = { cells: found.flat(), t: 0, dur: calm ? 0.15 : 0.45 };
        const yMid = WY + (found[0].reduce((s, i) => s + ((i / GW) | 0), 0) / found[0].length) * P;
        floats.push({ text: '+' + gain + (chain > 1 ? '  ×' + chain : ''), y: yMid, t: 0 });
        bar.set('s', score); bar.set('b', lvl ? Math.min(bands, L.bands) + '/' + L.bands : bands);
        live.textContent = T(`Band cleared: ${n} grains, ${score} points.`, `Baan opgeruimd: ${n} korrels, ${score} punten.`);
        ctx.tone(620 + chain * 90, 0.1, 'triangle', 0.05); ctx.timeout(() => ctx.tone(880 + chain * 90, 0.14, 'triangle', 0.05), 80);
        ctx.vibrate(chain > 1 ? [12, 30, 12] : 14);
        const lv = 1 + Math.floor(bands / 3);
        if (lv > level) level = lv;
      }
      function finishClear() {
        for (const i of clearing.cells) { grid[i] = 0; frozen[i] = 0; }
        clearing = null; active = true; settleT = 0;
        if (lvl && bands >= L.bands) end(true, 'goal');
      }

      function end(win, reason) {
        if (state === 'over' || state === 'dead' || state === 'won') return;
        won = win;
        state = win ? 'won' : 'dead'; stateT = 0;
        wakeOff(); hideOverlay();
        if (win) ctx.sfx.good(); else { ctx.sfx.bad(); ctx.vibrate([20, 40, 20]); }
      }
      function finish() {
        state = 'over';
        const data = { t: Math.round(playT), bands, pieces, chain: maxChain, biggest };
        const stats = [['Score', score], [T('Bands', 'Banen'), bands], [T('Blocks', 'Blokken'), pieces]];
        if (lvl) {
          return ctx.finish({
            win: won, score, data, stats,
            title: won ? T('Level cleared', 'Level gehaald') : T('The well is full', 'De put is vol'),
            text: won ? T(`Done in ${App.fmtTime(Math.round(playT))}.`, `Klaar in ${App.fmtTime(Math.round(playT))}.`) : T(`${Math.max(0, L.bands - bands)} bands to go.`, `Nog ${Math.max(0, L.bands - bands)} banen te gaan.`),
          });
        }
        ctx.setBest('score', score, 'max');
        ctx.finish({
          win: score > 0 ? true : undefined, score, data, stats,
          title: score > best && best ? T('New best', 'Nieuw record') : T('The well is full', 'De put is vol'),
          text: T(`You cleared ${bands} ${bands === 1 ? 'band' : 'bands'} for ${score} points.`, `Je ruimde ${bands} ${bands === 1 ? 'baan' : 'banen'} op voor ${score} punten.`),
        });
      }

      /* ---------- input: keyboard and controller ---------- */
      const b = ctx.input ? ctx.input.buttons({ left: ['ArrowLeft', 'a'], right: ['ArrowRight', 'd'], soft: ['ArrowDown', 's'], hard: [' '], cw: ['ArrowUp', 'x', 'w'], ccw: ['z'], pause: ['p'] })
        : { held: () => false, pressed: () => false };
      const vHits = {}, vHeld = {};
      const pressed = (n) => { const a = b.pressed(n), v = vHits[n] > 0; vHits[n] = 0; return a || v; };
      const held = (n) => b.held(n) || !!vHeld[n];
      const tapV = (n) => { vHits[n] = (vHits[n] || 0) + 1; };
      const ACTIONS = ['left', 'right', 'soft', 'hard', 'cw', 'ccw', 'pause'];

      /* ---------- input: touch and mouse on the well ---------- */
      let gest = null;
      ctx.on(cv, 'pointerdown', (e) => {
        if (state === 'ready' || state === 'paused') { go(); gest = null; return; }
        if (state !== 'play') return;
        const p = pt(e);
        try { cv.setPointerCapture(e.pointerId); } catch (_) { /* not every browser */ }
        gest = { id: e.pointerId, sx: p.x, sy: p.y, ly: p.y, lt: performance.now(), t0: performance.now(), x0: cur ? cur.x : 0, piece: cur, axis: null, vy: 0, down: false };
      });
      ctx.on(cv, 'pointermove', (e) => {
        if (!gest || e.pointerId !== gest.id || state !== 'play') return;
        const p = pt(e), now = performance.now(), dx = p.x - gest.sx, dy = p.y - gest.sy;
        gest.vy = gest.vy * 0.5 + ((p.y - gest.ly) / Math.max(1, now - gest.lt)) * 0.5;
        gest.ly = p.y; gest.lt = now;
        if (!gest.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 9) gest.axis = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
        if (cur !== gest.piece) { gest.piece = cur; gest.x0 = cur ? cur.x : 0; gest.sx = p.x; gest.sy = p.y; return; }
        if (!cur) return;
        if (gest.axis === 'h') shift(gest.x0 + Math.round(dx / P) - cur.x);
        gest.down = gest.axis === 'v' && dy > 14;
        vHeld.soft = gest.down;
      });
      const gestEnd = (e) => {
        if (!gest || e.pointerId !== gest.id) return;
        const gs = gest; gest = null; vHeld.soft = false;
        if (state !== 'play') return;
        const p = pt(e), dy = p.y - gs.sy;
        if (!gs.axis) { if (performance.now() - gs.t0 < 400) tapV(p.x >= WX + (GW * P) / 2 ? 'cw' : 'ccw'); }
        else if (gs.axis === 'v' && dy > 40 && gs.vy > 0.8 && cur === gs.piece) tapV('hard');
      };
      ctx.on(cv, 'pointerup', gestEnd);
      ctx.on(cv, 'pointercancel', () => { gest = null; vHeld.soft = false; });

      /* ---------- the loop ---------- */
      let dasDir = 0, dasT = 0, lastSec = -1;
      function step(dt) {
        playT += dt;
        const p = {};
        for (const n of ACTIONS) p[n] = pressed(n);
        if (p.pause) return pause();
        if (lvl) { const s = Math.floor(playT); if (s !== lastSec) { lastSec = s; bar.set('time', App.fmtTime(s)); } }
        // the sand: a fixed number of steps per 60th of a second
        simAcc += dt * 60;
        let steps = 0;
        while (simAcc >= 1 && steps < 8) {
          simAcc -= 1; steps++;
          for (let k = 0; k < ctx.tune('flow'); k++) {
            const moved = lib.step(grid, noise, GW, GH, srnd, clearing ? frozen : null);
            if (moved) { active = true; settleT = 0; }
          }
        }
        if (!clearing) {
          checkT += dt;
          if (active && checkT > 0.1) { checkT = 0; findBands(); }
          settleT += dt;
          if (settleT > 0.3) active = false;
        } else { clearing.t += dt; if (clearing.t >= clearing.dur) finishClear(); }
        if (state !== 'play' || !cur) return;
        if (p.cw) turn(1);
        if (p.ccw) turn(-1);
        const step2 = Math.max(1, Math.round(U / 2)); // a press: half a square
        if (p.left) { dasDir = -1; dasT = 0; shift(-step2); }
        if (p.right) { dasDir = 1; dasT = 0; shift(step2); }
        if (dasDir && !held(dasDir < 0 ? 'left' : 'right')) dasDir = 0;
        if (dasDir) { dasT += dt; if (dasT > 0.16) { const n = Math.round((dt * 80 * U) / 6); shift(dasDir * Math.max(1, n)); } }
        if (p.hard) { cur.y = dropY(); return land(); }
        const sp = (lvl ? L.sp : 1 + (level - 1) * 0.08) * ctx.tune('speed');
        let rate = 1.6 * U * sp; // grains per second: about a square and a half a second at the start
        if (held('soft')) rate = Math.max(rate, 22 * U);
        fallAcc += dt * rate;
        let guard = GH;
        while (fallAcc >= 1 && guard-- > 0) {
          if (hits(cur.t, cur.rot, cur.x, Math.floor(cur.y) + 1)) { fallAcc = 0; return land(); }
          cur.y = Math.floor(cur.y) + 1; fallAcc -= 1;
        }
      }
      ctx.loop((dt) => {
        dt = Math.min(dt, 0.05);
        if (state === 'play' && document.querySelector('.modal-bg')) pause();
        t += dt;
        if (state === 'ready' || state === 'paused') { if (ACTIONS.map(pressed).some(Boolean) && !document.querySelector('.modal-bg')) go(); }
        else if (state === 'play') step(dt);
        else if (state === 'dead' || state === 'won') {
          for (const n of ACTIONS) pressed(n);
          stateT += dt;
          if (clearing) { clearing.t += dt; if (clearing.t >= clearing.dur) { for (const i of clearing.cells) { grid[i] = 0; frozen[i] = 0; } clearing = null; } }
          if (stateT > (state === 'dead' ? 1.1 : 0.7)) finish();
        }
        for (const f of floats) f.t += dt;
        while (floats.length && floats[0].t > 1.2) floats.shift();
        draw();
      });

      /* ---------- drawing ---------- */
      const sc = document.createElement('canvas');
      sc.width = GW; sc.height = GH;
      const sg = sc.getContext('2d');
      const img = sg.createImageData(GW, GH), px32 = new Uint32Array(img.data.buffer);
      const pack = (r, gg, bb) => (255 << 24) | (Math.max(0, Math.min(255, bb)) << 16) | (Math.max(0, Math.min(255, gg)) << 8) | Math.max(0, Math.min(255, r));
      // per colour, textured or not, four shades of noise
      const LUT = new Uint32Array(COLS.length * 8);
      COLS.forEach((c, k) => { for (let pat = 0; pat < 2; pat++) for (let n = 0; n < 4; n++) { const f = (pat ? 0.72 : 1) * (0.94 + n * 0.04); LUT[k * 8 + pat * 4 + n] = pack(c.rgb[0] * f, c.rgb[1] * f, c.rgb[2] * f); } });
      const PATBIT = new Uint8Array(COLS.length * GW * GH);
      for (let k = 0; k < COLS.length; k++) for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) PATBIT[k * GW * GH + y * GW + x] = PATTERN[k](x, y) ? 1 : 0;
      const EMPTY = [pack(34, 50, 79), pack(38, 55, 86)];
      const WHITE = pack(255, 250, 235);
      function paintSand() {
        const N = GW * GH, flashOn = clearing && Math.floor(clearing.t * 14) % 2 === 0;
        for (let i = 0; i < N; i++) {
          const v = grid[i];
          if (!v) { px32[i] = EMPTY[(((i % GW) / U | 0) + ((i / GW / U) | 0)) & 1]; continue; }
          px32[i] = frozen[i] && flashOn ? WHITE : LUT[(v - 1) * 8 + PATBIT[(v - 1) * N + i] * 4 + noise[i]];
        }
        if (cur) {
          const y0 = Math.floor(cur.y), k = cur.c - 1;
          for (const [bx, by] of SHAPES[cur.t].rots[cur.rot]) for (let y = Math.max(0, y0 + by * U); y < y0 + by * U + U; y++) for (let x = cur.x + bx * U; x < cur.x + bx * U + U; x++) {
            const i = y * GW + x;
            px32[i] = LUT[k * 8 + PATBIT[k * N + i] * 4 + ((x * 7 + y * 13) & 3)];
          }
        }
        sg.putImageData(img, 0, 0);
      }
      /** The outer edge of the block (or its landing spot), as lines on the main canvas. */
      function outline(type, rot, gx, gy, stroke, lw, dash) {
        const cells = SHAPES[type].rots[rot], has = (x, y) => cells.some((c) => c[0] === x && c[1] === y), s = U * P;
        g.save(); g.beginPath(); g.rect(WX, WY, GW * P, GH * P); g.clip();
        g.strokeStyle = stroke; g.lineWidth = lw; if (dash) g.setLineDash(dash); g.lineCap = 'round';
        g.beginPath();
        for (const [bx, by] of cells) {
          const x = WX + (gx + bx * U) * P, y = WY + (gy + by * U) * P;
          if (!has(bx, by - 1)) { g.moveTo(x, y); g.lineTo(x + s, y); }
          if (!has(bx, by + 1)) { g.moveTo(x, y + s); g.lineTo(x + s, y + s); }
          if (!has(bx - 1, by)) { g.moveTo(x, y); g.lineTo(x, y + s); }
          if (!has(bx + 1, by)) { g.moveTo(x + s, y); g.lineTo(x + s, y + s); }
        }
        g.stroke(); g.restore();
      }
      function mini(type, c, cx, cy, s) {
        const cells = SHAPES[type].rots[0], xs = cells.map((q) => q[0]), ys = cells.map((q) => q[1]);
        const ox = cx - ((Math.max(...xs) - Math.min(...xs) + 1) * s) / 2, oy = cy - ((Math.max(...ys) - Math.min(...ys) + 1) * s) / 2;
        const [r, gg, bb] = COLS[c - 1].rgb;
        for (const [x, y] of cells) {
          const X = ox + (x - Math.min(...xs)) * s, Y = oy + (y - Math.min(...ys)) * s;
          g.fillStyle = `rgb(${r},${gg},${bb})`; g.fillRect(X, Y, s, s);
          // its texture, so the colour can be told apart without colour
          g.fillStyle = 'rgba(0, 0, 0, .28)';
          for (let yy = 0; yy < 6; yy++) for (let xx = 0; xx < 6; xx++) if (PATTERN[c - 1](xx, yy)) g.fillRect(X + (xx * s) / 6, Y + (yy * s) / 6, s / 6, s / 6);
          g.strokeStyle = INK; g.lineWidth = 1.5; g.strokeRect(X + 0.75, Y + 0.75, s - 1.5, s - 1.5);
        }
      }
      function panel(x, y, w, hh, label) {
        g.fillStyle = 'rgba(35, 31, 42, .2)'; g.beginPath(); g.roundRect(x + 1, y + 3, w, hh, 9); g.fill();
        g.fillStyle = '#FBF6EA'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.roundRect(x, y, w, hh, 9); g.fill(); g.stroke();
        g.fillStyle = '#5b5560'; g.font = '800 10px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(label.toUpperCase(), x + w / 2, y + 6);
      }
      function draw() {
        g.clearRect(0, 0, W, H);
        const sky = g.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#F6D59A'); sky.addColorStop(1, '#EDB86A');
        g.fillStyle = sky; g.fillRect(0, 0, W, H);
        // the well
        g.fillStyle = 'rgba(35, 31, 42, .25)'; g.beginPath(); g.roundRect(WX - 2, WY + 2, GW * P + 4, GH * P + 4, 6); g.fill();
        g.fillStyle = '#22324F'; g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.roundRect(WX - 2, WY - 2, GW * P + 4, GH * P + 4, 6); g.fill(); g.stroke();
        paintSand();
        g.imageSmoothingEnabled = false;
        g.drawImage(sc, WX, WY, GW * P, GH * P);
        g.imageSmoothingEnabled = true;
        // danger near the top
        let top = GH;
        for (let y = 0; y < GH && top === GH; y++) for (let x = 0; x < GW; x++) if (grid[y * GW + x]) { top = y; break; }
        if (top < U * 3 && state !== 'over') {
          const a = calm ? 0.22 : 0.16 + Math.sin(t * 6) * 0.08;
          const grd = g.createLinearGradient(0, WY, 0, WY + U * 4 * P);
          grd.addColorStop(0, `rgba(214, 69, 61, ${a + 0.15})`); grd.addColorStop(1, 'rgba(214, 69, 61, 0)');
          g.fillStyle = grd; g.fillRect(WX, WY, GW * P, U * 4 * P);
        }
        if (cur && state === 'play') {
          outline(cur.t, cur.rot, cur.x, dropY(), 'rgba(255, 255, 255, .55)', 1.5, [4, 3]);
          outline(cur.t, cur.rot, cur.x, Math.floor(cur.y), INK, 2, null);
        }
        // the side: the next block and the level
        panel(PX, WY, PW, 74, T('Next', 'Volgende'));
        if (queue.length) mini(queue[0].t, queue[0].c, PX + PW / 2, WY + 44, 13);
        panel(PX, WY + 86, PW, 54, lvl ? T('Goal', 'Doel') : 'Level');
        g.fillStyle = INK; g.font = '900 20px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(lvl ? Math.max(0, L.bands - bands) + '' : String(level), PX + PW / 2, WY + 122);
        // the colours in play, with their textures
        panel(PX, WY + 152, PW, 22 + NC * 22, T('Colours', 'Kleuren'));
        for (let k = 0; k < NC; k++) {
          const y = WY + 172 + k * 22, [r, gg, bb] = COLS[k].rgb;
          g.fillStyle = `rgb(${r},${gg},${bb})`; g.fillRect(PX + 14, y, PW - 28, 16);
          g.fillStyle = 'rgba(0, 0, 0, .28)';
          for (let yy = 0; yy < 4; yy++) for (let xx = 0; xx < 11; xx++) if (PATTERN[k](xx, yy)) g.fillRect(PX + 14 + xx * 4, y + yy * 4, 4, 4);
          g.strokeStyle = INK; g.lineWidth = 1.5; g.strokeRect(PX + 14, y, PW - 28, 16);
        }
        for (const f of floats) {
          g.globalAlpha = Math.max(0, 1 - f.t / 1.2);
          g.font = '900 22px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          const y = f.y - f.t * 30;
          g.lineWidth = 5; g.strokeStyle = INK; g.strokeText(f.text, WX + (GW * P) / 2, y); g.fillStyle = '#F2C641'; g.fillText(f.text, WX + (GW * P) / 2, y);
          g.globalAlpha = 1;
        }
      }
      refill();
      draw();
    },
  });
})(window.App);
