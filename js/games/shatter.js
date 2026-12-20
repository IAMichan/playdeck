/* Shatter: you glide down a long glass hall. Tap to throw a metal ball where you tap: it flies in a little arc and
   shatters the glass panes in your way. Crashing into a pane costs balls, every throw costs one, and a blue crystal
   gives you more. Out of balls is game over.
   The hall is built ahead of you with the seeded rng, row by row in a fixed order, so a daily or a duel is the same
   hall for everyone; only the throws differ. The world is in metres: x across (-2..2), y up (-1.5..1.5), z ahead. */
(function (App) {
  'use strict';
  const T = App.T;
  const W = 360, H = 540, HY = 236, F = 250, K = '#231F2A';
  const CW = 2, CH = 1.5, NEAR = 0.3, FAR = 44, SEG = 2;
  const BALL_R = 0.14, EYE_M = 0.22; // ball radius; how close to the middle a pane must reach to be in your face
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'speed', name: T('Speed', 'Snelheid'), min: 4, max: 11, step: 0.5, def: 7, fmt: pct(7) },
    { key: 'ramp', name: T('Speed-up', 'Versnelling'), desc: T('How much faster you glide the further you get.', 'Hoeveel sneller je gaat naarmate je verder komt.'), min: 0, max: 1, step: 0.05, def: 0.5, fmt: pct(0.5) },
    { key: 'balls', name: T('Balls at the start', 'Ballen bij de start'), min: 5, max: 60, step: 1, def: 25, restart: true },
    { key: 'crash', name: T('Crash cost', 'Prijs van een botsing'), desc: T('Balls you lose when you glide into a pane.', 'Ballen die je verliest als je tegen een ruit aan glijdt.'), min: 3, max: 20, step: 1, def: 10 },
    { key: 'gem', name: T('Crystal bonus', 'Kristalbonus'), desc: T('Balls you get for a crystal.', 'Ballen die je krijgt voor een kristal.'), min: 1, max: 8, step: 1, def: 3 },
    { key: 'arc', name: T('Throw arc', 'Boog van de worp'), desc: T('How high the ball loops on its way.', 'Hoe hoog de bal onderweg boogt.'), min: 0, max: 18, step: 1, def: 9, fmt: pct(9) },
  ];

  /* 30 levels in three halls, then endless. dist: metres to glide; v: speed; s: sliding panes; b: crystal blocks;
     g: chance of crystals. Stars by balls left at the end. */
  const G = () => App.levels;
  function shLevel(n) {
    let o;
    if (n <= 30) {
      const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
      o = { dist: 120 + i * 20 + w * 110, v: Math.round((6 + w * 1.2 + i * 0.12) * 10) / 10, s: n >= 5 ? 1 : 0, b: n >= 11 ? 1 : 0, g: w === 2 ? 0.3 : 0.4 };
    } else {
      const k = n - 30;
      o = { dist: Math.round(G().grow(k, 460, 1100, 30) / 10) * 10, v: Math.round(G().grow(k, 9.6, 12.5, 30) * 10) / 10, s: 1, b: 1, g: 0.3 };
    }
    const parts = [T('Glide ' + o.dist + ' m', 'Glij ' + o.dist + ' m')];
    if (o.b && (n === 11 || n > 30)) parts.push(T('crystal blocks', 'kristalblokken'));
    else if (o.s && n < 11) parts.push(T('sliding panes', 'schuivende ruiten'));
    return {
      options: o,
      goal: parts.join(' · '),
      stars: (r) => { const b = r.data ? r.data.balls : 0; return !r.win ? 0 : b >= 20 ? 3 : b >= 10 ? 2 : 1; },
      starsText: T('Stars: 3★ with 20 balls left · 2★ with 10', 'Sterren: 3★ met 20 ballen over · 2★ met 10'),
    };
  }

  const css = `
  .sh-wrap { max-width: min(440px, calc((100vh - 300px) * ${W} / ${H} + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px;
    background: var(--p-navy); box-shadow: 0 4px 0 var(--sh-sh); --sh-sh: var(--ill-shadow); cursor: crosshair; user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .sh-wrap { --sh-sh: rgba(0, 0, 0, .6); }
  .sh-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .sh-wrap .overlay { inset: 8px; border-radius: 10px; background: rgba(20, 24, 40, .3); backdrop-filter: none; }
  .sh-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; max-width: 84%; }
  .sh-wrap .overlay p { color: #5b5560; }
  .sh-hint { font-size: 13px; color: var(--muted); text-align: center; max-width: 440px; }
  `;

  const ART = '<g stroke-linejoin="round" stroke-linecap="round">' +
    '<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" stroke="#231F2A" stroke-width="2"/>' +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)" stroke="none"/>' +
    '<ellipse cx="24" cy="42" rx="15" ry="2.6" fill="rgba(35,31,42,.24)" stroke="none"/>' +
    '<rect x="9" y="10.5" width="26" height="29" rx="2.5" fill="#4A6FA5" stroke="none"/>' +
    '<rect x="9" y="8" width="26" height="29" rx="2.5" fill="#9FD8F2" stroke="#231F2A" stroke-width="2"/>' +
    '<path d="M12.5 15l5-4M12.5 20.5l9.5-8" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1.6"/>' +
    '<path d="M23 21l-3-10M23 21l11-5M23 21l-9 6-1 9M23 21l4 9 1 6M23 21l-13-2" fill="none" stroke="#FBF6EA" stroke-width="1.4"/>' +
    '<path d="M20 18.5l3.6-2.4 3.4 2.6-.8 3.8-3.8 1.2-3-2.4z" fill="#2B3E66" stroke="#231F2A" stroke-width="1.5"/>' +
    '<path d="M38.5 9.5l4.5-1.2-1.6 4.4z" fill="#9FD8F2" stroke="#231F2A" stroke-width="1.5"/>' +
    '<path d="M40 18l3.5 1.6-3 2.2z" fill="#9FD8F2" stroke="#231F2A" stroke-width="1.5"/>' +
    '<path d="M4.5 25l3.2 1.6-3 2.4z" fill="#9FD8F2" stroke="#231F2A" stroke-width="1.5"/>' +
    '<circle cx="33" cy="31" r="7" fill="#B9C0CC" stroke="#231F2A" stroke-width="2"/>' +
    '<path d="M35.6 33.8a4 4 0 0 1-5.2.9" fill="none" stroke="#8A93A3" stroke-width="1.6"/>' +
    '<path d="M30 28.5a3.6 3.6 0 0 1 3-1.6" fill="none" stroke="#FFFFFF" stroke-width="1.8"/></g>';

  /* the halls change colour every 300 m: floor, walls, ceiling, fog */
  const HALLS = [
    { f: ['#6A8CC8', '#4A68A0'], w: ['#86A9E0', '#7598D2'], c: ['#3C4F80', '#30406C'], fog: [27, 35, 64] },
    { f: ['#8A70C8', '#634C9E'], w: ['#A48EDD', '#937CD0'], c: ['#4B3C80', '#3D316B'], fog: [33, 26, 60] },
    { f: ['#48A8A5', '#2F7E7C'], w: ['#6CC2BE', '#5AB2AE'], c: ['#2B5E66', '#214B52'], fog: [18, 42, 48] },
    { f: ['#C87E6A', '#9C5747'], w: ['#E09A86', '#D38A76'], c: ['#6E3F3C', '#5A3230'], fog: [48, 26, 30] },
  ];
  const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const fogged = (c, fog, k) => { const a = hex(c); return `rgb(${a.map((v, i) => Math.round(v + (fog[i] - v) * k)).join(',')})`; };

  App.register({
    id: 'shatter',
    name: T('Shatter', 'Scherven'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-16',
    badge: T('New', 'Nieuw'),
    desc: T('Glide down a glass hall and throw metal balls to shatter every pane before you crash into it.', 'Glij door een glazen hal en gooi met metalen ballen om elke ruit te breken voordat je erop botst.'),
    tags: 'glass glas ruit pane shatter scherven ball bal throw gooien smash breken tunnel 3d crystal kristal smash hit',
    icon: '<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M12 3l-1.5 6 3.5 3-2.5 9M10.5 9L4 11M14 12l6-3"/>',
    art: ART,
    score: { unit: 'points', better: 'max' },
    daily: true,
    css,
    tune: TUNE,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + v : null; },
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Move the aim', 'Richtpunt verplaatsen') },
      { keys: ['Space', 'Enter'], pad: 'A', touch: T('Tap where you want to throw', 'Tik waar je heen wilt gooien'), do: T('Throw a ball', 'Een bal gooien') },
    ],
    help: T(`<p>You glide down a long glass hall by yourself. <b>Tap</b> anywhere to throw a metal ball at that spot: it flies in a little arc and <b>shatters</b> the glass it hits.</p>
      <ul><li>Every throw costs <b>1 ball</b>. Glide into a pane that is still whole and you lose <b>10 balls</b>.</li><li>Only the glass right in front of you has to go: panes off to the side are worth points, but you can let them pass.</li><li>Hit a blue <b>crystal</b> for 3 extra balls.</li><li><b>Sliding panes</b> move from side to side, and purple <b>crystal blocks</b> need two hits.</li><li>Out of balls is game over. Every metre is a point and every pane 5 more.</li></ul>
      <p>With a keyboard or controller, move the aim with the arrows and throw with space. In the <b>levels</b> you glide a set distance; the more balls you have left, the more stars.</p>`,
    `<p>Je glijdt vanzelf door een lange glazen hal. <b>Tik</b> ergens om een metalen bal naar die plek te gooien: hij vliegt in een boogje en <b>verbrijzelt</b> het glas dat hij raakt.</p>
      <ul><li>Elke worp kost <b>1 bal</b>. Glijd je tegen een ruit die nog heel is, dan ben je <b>10 ballen</b> kwijt.</li><li>Alleen het glas recht voor je moet weg: ruiten opzij zijn punten waard, maar je mag ze laten zitten.</li><li>Raak een blauw <b>kristal</b> voor 3 ballen extra.</li><li><b>Schuivende ruiten</b> gaan heen en weer, en paarse <b>kristalblokken</b> moet je twee keer raken.</li><li>Geen ballen meer is game over. Elke meter is een punt en elke ruit 5 extra.</li></ul>
      <p>Met een toetsenbord of controller verplaats je het richtpunt met de pijltjes en gooi je met spatie. In de <b>levels</b> glijd je een vaste afstand; hoe meer ballen je overhoudt, hoe meer sterren.</p>`),
    tutorial: {
      seed: 7,
      steps: [
        { target: '.sh-wrap canvas', text: T('You glide down this hall by yourself. Tap to start.', 'Je glijdt vanzelf door deze hal. Tik om te beginnen.'), waitFor: 'start' },
        { target: '.sh-wrap canvas', text: T('Tap a glass pane to throw a ball at it before you reach it.', 'Tik op een glazen ruit om er een bal naar te gooien voordat je erbij bent.'), waitFor: 'shatter' },
        { text: T('Glass right in front of you must break, or you lose 10 balls. Blue crystals give you 3 more. Good luck!', 'Glas recht voor je moet kapot, anders ben je 10 ballen kwijt. Blauwe kristallen geven je er 3 bij. Succes!') },
      ],
    },
    levels: {
      count: 30,
      get: shLevel,
      endless: (k, n) => shLevel(n),
      worlds: [[T('Glass Hall', 'Glazen hal'), 1], [T('Crystal Caves', 'Kristalgrotten'), 11], [T('Mirror Maze', 'Spiegeldoolhof'), 21]],
    },
    achievements: [
      { id: 'm1000', name: T('Long hallway', 'Lange gang'), desc: T('Glide 1,000 m in one game.', 'Glij 1.000 m in één potje.'), icon: 'flag', test: (e) => !!(e.data && e.data.dist >= 1000) },
      { id: 'p100', name: T('Glazier\'s nightmare', 'Nachtmerrie van de glazenmaker'), desc: T('Shatter 100 panes in one game.', 'Verbrijzel 100 ruiten in één potje.'), icon: 'bolt', test: (e) => !!(e.data && e.data.panes >= 100) },
      { id: 'clean', name: T('Not a scratch', 'Geen schrammetje'), desc: T('Glide 500 m without crashing.', 'Glij 500 m zonder te botsen.'), icon: 'medal', test: (e) => !!(e.data && e.data.dist >= 500 && !e.data.crashes) },
      { id: 'rich', name: T('Pockets full', 'Volle zakken'), desc: T('Have 60 balls at once.', 'Heb 60 ballen tegelijk.'), icon: 'starFill', test: (e) => !!(e.data && e.data.most >= 60) },
    ],

    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const LO = lvl ? Object.assign(shLevel(ctx.session.level || 1).options, ctx.session.options || {}) : null;
      const target = lvl ? +LO.dist : 0;
      const best = lvl ? 0 : ctx.best('score') || 0;
      const items = [{ key: 's', label: T('Points', 'Punten'), value: 0, hl: true }, { key: 'b', label: T('Balls', 'Ballen'), value: 0 }, { key: 'd', label: T('Distance', 'Afstand'), value: '0 m' }];
      if (lvl) items.push({ key: 'g', label: T('Goal', 'Doel'), value: target + ' m' });
      else items.push({ key: 'r', label: T('Best', 'Record'), value: best || '–' });
      const bar = ctx.bar(items);
      root.appendChild(bar);
      const { wrap, cv, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('sh-wrap');
      cv.setAttribute('aria-label', T('The glass hall. Tap where you want to throw a ball.', 'De glazen hal. Tik waar je een bal heen wilt gooien.'));
      const touch = matchMedia('(pointer: coarse)').matches;
      root.appendChild(h('div', { class: 'sh-hint' }, touch
        ? T('Tap the glass in your way to shatter it · blue crystals give balls', 'Tik op het glas in je weg om het te breken · blauwe kristallen geven ballen')
        : T('Click to throw · or aim with the arrows and throw with space', 'Klik om te gooien · of richt met de pijltjes en gooi met spatie')));
      const calm = App.reducedMotion();
      const fx = App.makeRng(ctx.rng.int(2 ** 30)); // only looks: shards and sparkle

      /* ---------- the hall: rows of glass, built ahead in a fixed order ---------- */
      const rows = []; // { k, z, x0, x1, y0, y1, hp, broken, block?, slide?, gem? }
      let genZ = 16;
      const opt = lvl ? { s: +LO.s, b: +LO.b, g: +LO.g } : null;
      function hard() { return lvl ? Math.min(1, (+LO.v - 6) / 6) : Math.min(1, genZ / 1500); }
      function addGem(z, x, y) { rows.push({ k: 'gem', z, x, y, r: 0.3, got: false, spin: fx.next() * 6 }); }
      function build() {
        const hd = hard(), rnd = ctx.rng;
        const slideOk = lvl ? opt.s : genZ > 150, blockOk = lvl ? opt.b : genZ > 350, gemP = lvl ? opt.g : 0.36;
        const z = genZ;
        const kinds = [['wall', 3], ['grid', 2], ['half', 2], ['side', 1.2], ['gems', 1.2]];
        if (slideOk) kinds.push(['slide', 1.8 + hd]);
        if (blockOk) kinds.push(['block', 1.2 + hd]);
        let sum = 0; for (const k of kinds) sum += k[1];
        let r = rnd.next() * sum, kind = 'wall';
        for (const k of kinds) { r -= k[1]; if (r <= 0) { kind = k[0]; break; } }
        const pane = (x0, x1, y0, y1, extra) => rows.push(Object.assign({ k: 'pane', z, x0, x1, y0, y1, hp: 1, broken: false }, extra || null));
        if (kind === 'wall') pane(-CW, CW, -CH, CH);
        else if (kind === 'grid') {
          const nx = 3, ny = 3;
          for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) pane(-CW + (i * 2 * CW) / nx, -CW + ((i + 1) * 2 * CW) / nx, -CH + (j * 2 * CH) / ny, -CH + ((j + 1) * 2 * CH) / ny);
        } else if (kind === 'half') {
          const side = rnd.next() < 0.5 ? -1 : 1, cut = 0.4 + rnd.next() * 0.5;
          if (rnd.next() < 0.5) pane(side < 0 ? -CW : -cut, side < 0 ? cut : CW, -CH, CH);
          else pane(-CW, CW, side < 0 ? -CH : -cut, side < 0 ? cut : CH);
        } else if (kind === 'side') {
          const side = rnd.next() < 0.5 ? -1 : 1;
          pane(side < 0 ? -CW : 0.7, side < 0 ? -0.7 : CW, -CH, CH);
          if (rnd.next() < 0.5) addGem(z + 1.5, -side * (0.8 + rnd.next() * 0.6), -0.6 + rnd.next() * 1.2);
        } else if (kind === 'slide') {
          const w = 1.5 - hd * 0.2, amp = CW - w / 2;
          pane(-w / 2, w / 2, -CH, CH, { slide: { amp, ph: rnd.next() * 6.28, w: 1.1 + hd * 0.9 + rnd.next() * 0.4 } });
        } else if (kind === 'block') {
          rows.push({ k: 'pane', block: true, z, x0: -0.75, x1: 0.75, y0: -CH, y1: 0.45 + rnd.next() * 0.4, hp: 2, broken: false });
        } else {
          const n = 2 + rnd.int(2);
          for (let i = 0; i < n; i++) addGem(z + i * 1.6, -1.3 + rnd.next() * 2.6, -0.9 + rnd.next() * 1.8);
        }
        if (kind !== 'gems' && rnd.next() < gemP * 0.6) addGem(z - 3 - rnd.next() * 2, -1.4 + rnd.next() * 2.8, -1 + rnd.next() * 2);
        genZ += 8.5 + rnd.next() * 4 - hd * 2.5;
      }

      /* ---------- state ---------- */
      let state = 'ready', camZ = 0, t = 0, balls = ctx.tune('balls'), most = balls, panes = 0, crashes = 0, bonus = 0, throws = 0;
      let shake = 0, flash = 0, kbT = 0;
      const aim = { x: W / 2, y: HY };
      const shots = [], shards = [], pops = [];
      while (genZ < FAR + 20) build();
      const metres = () => Math.floor(camZ);
      const score = () => metres() + bonus;
      const speed = () => (lvl ? +LO.v : ctx.tune('speed') * (1 + ctx.tune('ramp') * Math.min(2, camZ / 600)));

      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(T('Tap to start', 'Tik om te beginnen'), lvl ? ctx.session.goal || '' : T('Shatter the glass in your way', 'Verbrijzel het glas in je weg'));
      function start() { if (state !== 'ready' && state !== 'paused') return; state = 'play'; ov.remove(); ctx.sfx.tap(); ctx.tutorialStep('start'); }

      /* ---------- projection ---------- */
      const P = (x, y, dz) => [W / 2 + (x * F) / dz, HY - (y * F) / dz];
      const slideX = (o) => (o.slide ? o.slide.amp * Math.sin(o.slide.ph + t * o.slide.w) : 0);
      const rectOf = (o) => { const d = slideX(o); return [o.x0 + d, o.x1 + d, o.y0, o.y1]; };

      /* ---------- throwing ---------- */
      function throwAt(sx, sy) {
        if (state !== 'play' || balls <= 0) { if (state === 'play') ctx.sfx.bad(); return false; }
        const dx = (sx - W / 2) / F, dy = -(sy - HY) / F;
        // what is under the finger: the nearest glass or crystal along the ray
        let best = Infinity;
        for (const o of rows) {
          const dz = o.z - camZ;
          if (dz < 1 || dz > 34 || dz > best) continue;
          const x = dx * dz, y = dy * dz;
          if (o.k === 'gem') { if (!o.got && Math.hypot(x - o.x, y - o.y) < o.r + 0.2) best = dz; continue; }
          if (o.broken) continue;
          const [x0, x1, y0, y1] = rectOf(o);
          if (x > x0 - 0.1 && x < x1 + 0.1 && y > y0 - 0.1 && y < y1 + 0.1) best = dz;
        }
        if (!Number.isFinite(best)) best = 14;
        const tx = Math.max(-CW + 0.1, Math.min(CW - 0.1, dx * best)), ty = Math.max(-CH + 0.1, Math.min(CH - 0.1, dy * best));
        const x0 = 0, y0 = -0.55, z0 = camZ + 0.4, tz = camZ + best;
        const tf = Math.max(0.14, (tz - z0) / 26), grav = ctx.tune('arc');
        shots.push({ x: x0, y: y0, z: z0, vx: (tx - x0) / tf, vy: (ty - y0) / tf + 0.5 * grav * tf, vz: (tz - z0) / tf, life: 3, bounce: 0 });
        balls--; throws++;
        ctx.tone(330, 0.07, 'triangle', 0.05);
        bar.set('b', balls);
        return true;
      }

      /* ---------- glass breaking ---------- */
      function burst(o, near) {
        if (calm && !near) return;
        const [x0, x1, y0, y1] = rectOf(o), n = calm ? 6 : o.block ? 22 : Math.min(36, 10 + Math.round((x1 - x0) * (y1 - y0) * 3));
        for (let i = 0; i < n; i++) {
          shards.push({ x: x0 + fx.next() * (x1 - x0), y: y0 + fx.next() * (y1 - y0), z: o.z, vx: (fx.next() - 0.5) * 3, vy: fx.next() * 2.4 - 0.4, vz: (near ? -1 : 1) * (1 + fx.next() * 4),
            a: fx.next() * 6.28, va: (fx.next() - 0.5) * 14, s: 0.06 + fx.next() * 0.12, life: 1 + fx.next() * 0.6, block: !!o.block });
        }
      }
      function pop(text, x, y, col) { pops.push({ text, x, y, t: 0.9, col }); }
      function hitPane(o, ball) {
        o.hp--;
        if (o.hp > 0) { ctx.tone(620, 0.06, 'square', 0.03); burst(Object.assign({}, o, { x0: ball.x - 0.2, x1: ball.x + 0.2, y0: ball.y - 0.2, y1: ball.y + 0.2 }), false); return; }
        o.broken = true; panes++; bonus += 5;
        ctx.tone(1300 + fx.next() * 500, 0.09, 'triangle', 0.04);
        ctx.tone(2100 + fx.next() * 400, 0.05, 'sine', 0.03);
        burst(o, false);
        const [sx, sy] = P(ball.x, ball.y, Math.max(NEAR, o.z - camZ));
        pop('+5', sx, sy, '#FBF6EA');
        ctx.tutorialStep('shatter');
      }
      function crash(o) {
        o.broken = true; crashes++;
        const cost = Math.min(balls, ctx.tune('crash'));
        balls -= cost;
        bar.set('b', balls);
        burst(o, true);
        shake = calm ? 0 : 0.35; flash = 0.5;
        ctx.sfx.bad(); ctx.vibrate([30, 30, 30]);
        pop('−' + cost, W / 2, HY + 40, '#FF8A7A');
      }

      /* ---------- the loop ---------- */
      const keys = ctx.input ? ctx.input.buttons({ left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], fire: [' ', 'Enter'] }) : null;
      const held = (k) => !!(keys && keys.held(k));
      let lastS = -1, over = false;
      function endGame(win) {
        if (over) return;
        over = true; state = win ? 'won' : 'dead';
        const sc = score();
        const data = { dist: metres(), panes, crashes, balls, most, throws };
        if (!lvl) ctx.setBest('score', sc, 'max');
        if (win) { ctx.sfx.good(); ctx.vibrate(20); } else ctx.sfx.bad();
        ctx.timeout(() => ctx.finish({
          win: lvl ? win : sc > 0 ? true : undefined, score: sc, data,
          title: lvl ? (win ? T('Goal reached', 'Doel gehaald') : T('Out of balls', 'Geen ballen meer')) : sc > best && best ? T('New best', 'Nieuw record') : T('Out of balls', 'Geen ballen meer'),
          text: lvl && !win ? T('You got to ' + metres() + ' of ' + target + ' m.', 'Je kwam tot ' + metres() + ' van de ' + target + ' m.')
            : T(metres() + ' m and ' + panes + (panes === 1 ? ' pane.' : ' panes.'), metres() + ' m en ' + panes + (panes === 1 ? ' ruit.' : ' ruiten.')),
          stats: [[T('Distance', 'Afstand'), metres() + ' m'], [T('Panes', 'Ruiten'), panes], [T('Balls left', 'Ballen over'), balls], [T('Points', 'Punten'), sc]],
        }), win ? 700 : 1000);
      }

      function step(dt) {
        t += dt;
        const v = speed(), prev = camZ;
        camZ += v * dt;
        // the ball flies in world space; glass it passes through breaks
        for (const b of shots) {
          const z0 = b.z, x0 = b.x, y0 = b.y;
          b.vy -= ctx.tune('arc') * dt;
          b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.life -= dt;
          if (b.x < -CW + BALL_R) { b.x = -CW + BALL_R; b.vx = Math.abs(b.vx) * 0.6; }
          if (b.x > CW - BALL_R) { b.x = CW - BALL_R; b.vx = -Math.abs(b.vx) * 0.6; }
          if (b.y > CH - BALL_R) { b.y = CH - BALL_R; b.vy = -Math.abs(b.vy) * 0.5; }
          if (b.y < -CH + BALL_R) { b.y = -CH + BALL_R; b.vy = Math.abs(b.vy) * 0.45; b.vz *= 0.8; b.bounce++; if (b.bounce === 1) ctx.tone(180, 0.05, 'sine', 0.04); }
          for (const o of rows) {
            if (o.z <= z0 || o.z > b.z) continue;
            const k = (o.z - z0) / (b.z - z0), x = x0 + (b.x - x0) * k, y = y0 + (b.y - y0) * k;
            if (o.k === 'gem') {
              if (o.got || Math.hypot(x - o.x, y - o.y) > o.r + BALL_R + 0.1) continue;
              o.got = true;
              const add = ctx.tune('gem');
              balls += add; most = Math.max(most, balls); bonus += 10;
              bar.set('b', balls);
              ctx.tone(1500, 0.08, 'sine', 0.05); ctx.tone(1900, 0.1, 'sine', 0.04);
              const [sx, sy] = P(o.x, o.y, Math.max(NEAR, o.z - camZ));
              pop('+' + add, sx, sy, '#9FE3F2');
              continue;
            }
            if (o.broken) continue;
            const [rx0, rx1, ry0, ry1] = rectOf(o);
            if (x < rx0 - BALL_R || x > rx1 + BALL_R || y < ry0 - BALL_R || y > ry1 + BALL_R) continue;
            hitPane(o, { x, y });
            if (o.block && !o.broken) { b.z = o.z - 0.05; b.vz = -Math.abs(b.vz) * 0.15; b.life = Math.min(b.life, 0.6); }
          }
        }
        for (let i = shots.length - 1; i >= 0; i--) { const b = shots[i]; if (b.life <= 0 || b.z < camZ + NEAR || b.z - camZ > FAR) shots.splice(i, 1); }
        // glass you reach: whole glass in your face is a crash
        for (const o of rows) {
          if (o.k !== 'pane' || o.broken || o.z <= prev + 0.15 || o.z > camZ + 0.15) continue;
          const [x0, x1, y0, y1] = rectOf(o);
          if (x0 - EYE_M < 0 && x1 + EYE_M > 0 && y0 - EYE_M < 0 && y1 + EYE_M > 0) crash(o);
        }
        while (genZ < camZ + FAR + 20) build();
        while (rows.length && rows[0].z < camZ - 2) rows.shift();
        if (lvl && camZ >= target) { camZ = target; endGame(true); }
        else if (balls <= 0 && !shots.length) endGame(false);
      }

      ctx.loop((dt) => {
        dt = Math.min(dt, 1 / 30);
        if (keys) {
          let mx = 0, my = 0;
          if (held('left')) mx--; if (held('right')) mx++; if (held('up')) my--; if (held('down')) my++;
          if (mx || my) { kbT = 3; aim.x = Math.max(10, Math.min(W - 10, aim.x + mx * 260 * dt)); aim.y = Math.max(40, Math.min(H - 10, aim.y + my * 260 * dt)); }
          if (keys.pressed('fire')) { kbT = 3; if (state === 'ready' || state === 'paused') start(); else throwAt(aim.x, aim.y); }
        }
        kbT = Math.max(0, kbT - dt);
        if (state === 'play') {
          // two half steps keep the fast balls from skipping glass
          step(dt / 2); if (state === 'play') step(dt / 2);
          if (score() !== lastS) {
            lastS = score(); bar.set('s', lastS); bar.set('d', metres() + ' m'); ctx.live(lastS);
            if (!lvl && best && lastS > best) bar.set('r', lastS);
          }
        } else if (state === 'won' || state === 'dead') t += dt;
        for (const s of shards) { s.vy -= 6 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.a += s.va * dt; s.life -= dt; if (s.y < -CH) { s.y = -CH; s.vy = Math.abs(s.vy) * 0.3; s.vx *= 0.6; } }
        for (let i = shards.length - 1; i >= 0; i--) if (shards[i].life <= 0 || shards[i].z < camZ + NEAR * 0.5) shards.splice(i, 1);
        for (const q of pops) q.t -= dt;
        for (let i = pops.length - 1; i >= 0; i--) if (pops[i].t <= 0) pops.splice(i, 1);
        shake = Math.max(0, shake - dt); flash = Math.max(0, flash - dt * 1.6);
        draw();
      });

      ctx.on(cv, 'pointerdown', (e) => {
        e.preventDefault();
        if (state === 'ready' || state === 'paused') { start(); return; }
        const p = pt(e);
        throwAt(p.x, p.y);
      });
      ctx.on(ov, 'pointerdown', (e) => { e.preventDefault(); start(); });
      ctx.on(document, 'visibilitychange', () => { if (document.hidden && state === 'play') { state = 'paused'; showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); } });

      /* ---------- drawing ---------- */
      const outlined = (text, cx, cy, size, fill) => { g.font = '800 ' + size + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = Math.max(4, size / 7); g.strokeStyle = K; g.strokeText(text, cx, cy); g.fillStyle = fill; g.fillText(text, cx, cy); };
      const hallAt = (z) => HALLS[Math.floor(Math.max(0, z) / 300) % HALLS.length];
      function quad(a, b, c, d, fill) {
        g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.closePath();
        g.fillStyle = fill; g.fill();
      }
      function hall() {
        const hl = hallAt(camZ + FAR * 0.5), fog = hl.fog;
        g.fillStyle = `rgb(${fog.join(',')})`; g.fillRect(0, 0, W, H);
        const z0 = Math.floor(camZ / SEG) * SEG;
        // the light at the end of the hall
        const end = z0 + FAR + SEG - camZ, [ex0, ey0] = P(-CW, CH, end), [ex1, ey1] = P(CW, -CH, end);
        g.fillStyle = '#FFF3C4'; g.fillRect(ex0, ey0, ex1 - ex0, ey1 - ey0);
        for (let zz = z0 + FAR; zz >= z0; zz -= SEG) {
          const a = zz - camZ, b = a + SEG;
          if (b <= NEAR) continue;
          const na = Math.max(a, NEAR), i = Math.round(zz / SEG) & 1, H2 = hallAt(zz);
          const k = Math.min(1, Math.max(0, (b - 6) / (FAR - 6))) ** 0.8;
          // floor and ceiling in two lanes, a checker along the hall
          for (let c = 0; c < 2; c++) {
            const xa = c ? 0 : -CW, xb = c ? CW : 0;
            quad(P(xa, -CH, na), P(xb, -CH, na), P(xb, -CH, b), P(xa, -CH, b), fogged(H2.f[(i + c) & 1], hl.fog, k));
            quad(P(xa, CH, na), P(xb, CH, na), P(xb, CH, b), P(xa, CH, b), fogged(H2.c[(i + c) & 1], hl.fog, k));
          }
          quad(P(-CW, -CH, na), P(-CW, CH, na), P(-CW, CH, b), P(-CW, -CH, b), fogged(H2.w[i], hl.fog, k));
          quad(P(CW, -CH, na), P(CW, CH, na), P(CW, CH, b), P(CW, -CH, b), fogged(H2.w[i], hl.fog, k));
          // every 4 m: a frame of ink, light strips on the walls and a lamp in the ceiling
          if (Math.round(zz / SEG) % 2 === 0 && a > NEAR) {
            const a2 = a + 0.35, lamp = fogged('#FFF3C4', hl.fog, k);
            quad(P(-CW, -CH * 0.6, a), P(-CW, CH * 0.6, a), P(-CW, CH * 0.6, a2), P(-CW, -CH * 0.6, a2), lamp);
            quad(P(CW, -CH * 0.6, a), P(CW, CH * 0.6, a), P(CW, CH * 0.6, a2), P(CW, -CH * 0.6, a2), lamp);
            quad(P(-0.6, CH, a), P(0.6, CH, a), P(0.6, CH, a2), P(-0.6, CH, a2), lamp);
            const [lx, ty] = P(-CW, CH, a), [rx, by] = P(CW, -CH, a);
            g.strokeStyle = `rgba(35,31,42,${0.6 * (1 - k)})`; g.lineWidth = Math.max(1, 6 / a);
            g.strokeRect(lx, ty, rx - lx, by - ty);
          }
        }
        const glow = g.createRadialGradient(W / 2, HY, 4, W / 2, HY, 90);
        glow.addColorStop(0, 'rgba(255,243,196,.55)'); glow.addColorStop(1, 'rgba(255,243,196,0)');
        g.fillStyle = glow; g.fillRect(0, 0, W, H);
      }
      function drawPane(o, dz) {
        const [x0, x1, y0, y1] = rectOf(o);
        const [ax, ay] = P(x0, y1, dz), [bx, by] = P(x1, y0, dz);
        const w = bx - ax, hh = by - ay, k = Math.min(1, dz / FAR);
        if (o.block) {
          // a purple crystal block with a depth
          const D = 0.9, [cx0, cy0] = P(x0, y1, dz + D), [cx1, cy1] = P(x1, y0, dz + D);
          g.fillStyle = `rgba(110,80,190,${0.75 - k * 0.3})`; g.strokeStyle = K; g.lineWidth = Math.max(1, 2.4 - k * 2);
          g.beginPath(); g.moveTo(ax, ay); g.lineTo(cx0, cy0); g.lineTo(cx1, cy0); g.lineTo(bx, ay); g.closePath(); g.fill(); g.stroke();
          g.beginPath(); g.moveTo(ax, ay); g.lineTo(cx0, cy0); g.lineTo(cx0, cy1); g.lineTo(ax, by); g.closePath(); g.fill(); g.stroke();
          g.beginPath(); g.moveTo(bx, ay); g.lineTo(cx1, cy0); g.lineTo(cx1, cy1); g.lineTo(bx, by); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = `rgba(165,135,235,${0.82 - k * 0.3})`; g.fillRect(ax, ay, w, hh); g.strokeRect(ax, ay, w, hh);
          g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = Math.max(1, 2 - k * 1.5);
          g.beginPath(); g.moveTo(ax + w * 0.15, ay + hh * 0.3); g.lineTo(ax + w * 0.4, ay + hh * 0.1); g.stroke();
          if (o.hp < 2) { // cracked
            g.strokeStyle = '#FBF6EA'; g.beginPath();
            const mx = ax + w * 0.55, my = ay + hh * 0.45;
            g.moveTo(mx, my); g.lineTo(ax + w * 0.2, ay + hh * 0.1); g.moveTo(mx, my); g.lineTo(bx - w * 0.1, ay + hh * 0.3); g.moveTo(mx, my); g.lineTo(ax + w * 0.4, by - hh * 0.05); g.moveTo(mx, my); g.lineTo(bx - w * 0.2, by - hh * 0.2);
            g.stroke();
          }
          return;
        }
        g.fillStyle = `rgba(175,228,250,${0.42 - k * 0.18})`; g.fillRect(ax, ay, w, hh);
        g.strokeStyle = K; g.lineWidth = Math.max(1, 2.6 - k * 2); g.strokeRect(ax, ay, w, hh);
        g.strokeStyle = `rgba(255,255,255,${0.8 - k * 0.5})`; g.lineWidth = Math.max(1, 3 - k * 2.4);
        const s = Math.min(w, hh);
        g.beginPath(); g.moveTo(ax + s * 0.12, ay + s * 0.32); g.lineTo(ax + s * 0.32, ay + s * 0.12); g.moveTo(ax + s * 0.12, ay + s * 0.55); g.lineTo(ax + s * 0.55, ay + s * 0.12); g.stroke();
        if (o.slide) { // rails along the floor and the ceiling
          const [lx, ry] = P(-CW, -CH, dz), [rx] = P(CW, -CH, dz), [, ty] = P(0, CH, dz);
          g.strokeStyle = `rgba(35,31,42,${0.7 - k * 0.4})`; g.lineWidth = Math.max(1, 3 - k * 2.4);
          g.beginPath(); g.moveTo(lx, ry); g.lineTo(rx, ry); g.moveTo(lx, ty); g.lineTo(rx, ty); g.stroke();
        }
      }
      function drawGem(o, dz) {
        const [cx, cy] = P(o.x, o.y, dz), s = (o.r * F) / dz, sp = calm ? 0.6 : Math.cos(t * 3 + o.spin);
        const k = Math.min(1, dz / FAR), wd = s * (0.55 + 0.45 * Math.abs(sp));
        g.lineWidth = Math.max(1, 2.4 - k * 2); g.strokeStyle = K;
        g.fillStyle = '#4FC3E8';
        g.beginPath(); g.moveTo(cx, cy - s * 1.3); g.lineTo(cx + wd, cy); g.lineTo(cx, cy + s * 1.3); g.lineTo(cx - wd, cy); g.closePath(); g.fill();
        g.fillStyle = '#2E86B5';
        g.beginPath(); g.moveTo(cx, cy - s * 1.3); g.lineTo(cx + wd * sp * 0.6, cy); g.lineTo(cx, cy + s * 1.3); g.lineTo(cx + wd, cy); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(cx, cy - s * 1.3); g.lineTo(cx + wd, cy); g.lineTo(cx, cy + s * 1.3); g.lineTo(cx - wd, cy); g.closePath(); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.moveTo(cx - wd * 0.5, cy - s * 0.2); g.lineTo(cx - wd * 0.15, cy - s * 0.85); g.stroke();
      }
      function drawBall(b, dz) {
        const [cx, cy] = P(b.x, b.y, dz), r = Math.max(1.5, (BALL_R * F) / dz);
        const [, fy] = P(b.x, -CH, dz);
        g.fillStyle = 'rgba(20,18,30,.3)'; g.beginPath(); g.ellipse(cx, fy, r * 1.1, r * 0.35, 0, 0, 7); g.fill();
        const gr = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
        gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(0.35, '#C9CFDA'); gr.addColorStop(1, '#6E7686');
        g.fillStyle = gr; g.strokeStyle = K; g.lineWidth = Math.max(1, Math.min(2.4, r / 5));
        g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.stroke();
      }
      function drawShard(s, dz) {
        const [cx, cy] = P(s.x, s.y, dz), r = Math.max(1, (s.s * F) / dz);
        g.save(); g.translate(cx, cy); g.rotate(s.a);
        g.globalAlpha = Math.min(1, s.life * 1.5);
        g.fillStyle = s.block ? '#B49BEA' : '#BFEAFA'; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.8, r * 0.7); g.lineTo(-r * 0.7, r * 0.4); g.closePath(); g.fill(); g.stroke();
        g.restore();
      }
      function draw() {
        g.save();
        if (shake > 0) g.translate((fx.next() - 0.5) * 12 * shake, (fx.next() - 0.5) * 12 * shake);
        hall();
        // everything in the hall, far to near
        const list = [];
        for (const o of rows) { const dz = o.z - camZ; if (dz > NEAR && dz < FAR && !(o.k === 'gem' ? o.got : o.broken)) list.push([dz, o.k === 'gem' ? 1 : 0, o]); }
        for (const b of shots) { const dz = b.z - camZ; if (dz > NEAR) list.push([dz - 0.01, 2, b]); }
        for (const s of shards) { const dz = s.z - camZ; if (dz > NEAR * 0.6) list.push([dz, 3, s]); }
        list.sort((a, b) => b[0] - a[0]);
        for (const [dz, k, o] of list) { if (k === 0) drawPane(o, dz); else if (k === 1) drawGem(o, dz); else if (k === 2) drawBall(o, dz); else drawShard(o, dz); }
        g.restore();
        if (flash > 0) { g.fillStyle = `rgba(214,69,61,${flash * 0.6})`; g.fillRect(0, 0, W, H); }
        for (const q of pops) outlined(q.text, q.x, q.y - (0.9 - q.t) * 50, 20, q.col);
        // aim for keyboard and controller
        if (kbT > 0 && state === 'play') {
          g.strokeStyle = K; g.lineWidth = 4; g.beginPath(); g.arc(aim.x, aim.y, 13, 0, 7); g.stroke();
          g.strokeStyle = '#F2C641'; g.lineWidth = 2; g.beginPath(); g.arc(aim.x, aim.y, 13, 0, 7); g.moveTo(aim.x - 20, aim.y); g.lineTo(aim.x - 7, aim.y); g.moveTo(aim.x + 7, aim.y); g.lineTo(aim.x + 20, aim.y); g.moveTo(aim.x, aim.y - 20); g.lineTo(aim.x, aim.y - 7); g.moveTo(aim.x, aim.y + 7); g.lineTo(aim.x, aim.y + 20); g.stroke();
        }
        // balls left: a metal ball and the count, big at the top
        const low = balls <= 5;
        g.fillStyle = 'rgba(20,18,30,.55)'; g.beginPath(); g.roundRect(W / 2 - 54, 10, 108, 40, 20); g.fill();
        const gr = g.createRadialGradient(W / 2 - 30, 25, 2, W / 2 - 26, 30, 13);
        gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(0.4, '#C9CFDA'); gr.addColorStop(1, '#6E7686');
        g.fillStyle = gr; g.strokeStyle = K; g.lineWidth = 2; g.beginPath(); g.arc(W / 2 - 26, 30, 12, 0, 7); g.fill(); g.stroke();
        outlined(String(balls), W / 2 + 14, 41, 28, low && Math.floor(t * 4) % 2 ? '#FF8A7A' : '#FBF6EA');
        if (lvl) {
          const pc = Math.min(1, camZ / target);
          g.fillStyle = 'rgba(20,18,30,.55)'; g.fillRect(14, H - 20, W - 28, 8);
          g.fillStyle = '#F2C641'; g.fillRect(14, H - 20, (W - 28) * pc, 8);
          g.strokeStyle = K; g.lineWidth = 2; g.strokeRect(14, H - 20, W - 28, 8);
        } else if (state !== 'ready') outlined(metres() + ' m', W - 46, 36, 16, '#FBF6EA');
      }
      draw();

      // for tests: the hall, the state and a throw at a point
      wrap.sh = {
        get: () => ({ state, camZ, balls, panes, crashes, shots: shots.length, score: score() }),
        rows, start, throwAt, P: (x, y, z) => P(x, y, z - camZ),
        setCam: (z) => { camZ = z; while (genZ < camZ + FAR + 20) build(); },
        setBalls: (n) => { balls = n; bar.set('b', balls); },
      };
    },
  });
})(window.App);
