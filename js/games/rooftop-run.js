/* Rooftop Run: an endless runner over the rooftops. Tap to jump, hold for higher, tap again in the air for a double jump.
   The city is built ahead of the runner with the seeded rng, in a fixed order, so a daily or duel run is the same street
   for everyone; only the player's jumps differ. */
(function (App) {
  'use strict';
  const T = App.T;
  const W = 360, H = 480, PX = 92, PW = 22, PH = 28, COIN = 5;
  const INK = '#231F2A';
  const css = `
  .rr-wrap { max-width: min(460px, calc((100vh - 230px) * ${W} / ${H} + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px;
    background: var(--p-navy); box-shadow: 0 4px 0 var(--rr-sh); --rr-sh: var(--ill-shadow); cursor: pointer; user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .rr-wrap { --rr-sh: rgba(0, 0, 0, .6); }
  .rr-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .rr-wrap .overlay { inset: 8px; border-radius: 10px; background: rgba(35, 31, 42, .25); backdrop-filter: none; }
  .rr-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; text-align: center; }
  .rr-wrap .overlay p { color: #5b5560; }
  .rr-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'speed', name: T('Start speed', 'Beginsnelheid'), min: 150, max: 420, step: 10, def: 250, fmt: pct(250) },
    { key: 'ramp', name: T('Speed-up', 'Versnelling'), desc: T('How much faster you run every 100 metres.', 'Hoeveel sneller je elke 100 meter rent.'), min: 0, max: 40, step: 1, def: 14, fmt: pct(14) },
    { key: 'grav', name: T('Gravity', 'Zwaartekracht'), min: 1400, max: 3200, step: 50, def: 2300, fmt: pct(2300) },
    { key: 'jump', name: T('Jump power', 'Spronkracht'), min: 560, max: 900, step: 10, def: 720, fmt: pct(720) },
    { key: 'air', name: T('Air jumps', 'Sprongen in de lucht'), desc: T('Extra jumps before you land again.', 'Extra sprongen voordat je weer landt.'), min: 0, max: 3, step: 1, def: 1 },
    { key: 'gap', name: T('Gaps', 'Gaten'), desc: T('How wide the gaps between the roofs are.', 'Hoe breed de gaten tussen de daken zijn.'), min: 0.5, max: 1.3, step: 0.05, def: 1, fmt: pct(1) },
  ];

  /* 30 levels in three worlds: k 'd' = run a distance, 'c' = collect coins. ch: more chimneys, fast: faster start. */
  const LV = [
    { k: 'd', t: 150 }, { k: 'd', t: 250 }, { k: 'c', t: 6 }, { k: 'd', t: 350 }, { k: 'c', t: 10 }, { k: 'd', t: 450, ch: 1 }, { k: 'c', t: 14 }, { k: 'd', t: 550 }, { k: 'c', t: 18, ch: 1 }, { k: 'd', t: 700 },
    { k: 'd', t: 400, fast: 1 }, { k: 'c', t: 12, fast: 1 }, { k: 'd', t: 600, ch: 1 }, { k: 'c', t: 20 }, { k: 'd', t: 800, fast: 1 }, { k: 'c', t: 25, ch: 1 }, { k: 'd', t: 900 }, { k: 'c', t: 30, fast: 1 }, { k: 'd', t: 1000, ch: 1 }, { k: 'd', t: 1200 },
    { k: 'd', t: 800, fast: 1, ch: 1 }, { k: 'c', t: 30, fast: 1, ch: 1 }, { k: 'd', t: 1100, fast: 1 }, { k: 'c', t: 38 }, { k: 'd', t: 1300, ch: 1 }, { k: 'c', t: 45, fast: 1 }, { k: 'd', t: 1500, fast: 1 }, { k: 'c', t: 50, ch: 1 }, { k: 'd', t: 1700, fast: 1, ch: 1 }, { k: 'd', t: 2000, fast: 1, ch: 1 },
  ];
  function level(n) {
    const L = LV[n - 1] || LV[0], t = L.t;
    const extra = [L.fast ? T('fast', 'snel') : '', L.ch ? T('many chimneys', 'veel schoorstenen') : ''].filter(Boolean);
    const goal = L.k === 'd' ? T('Run ' + t + ' m', 'Ren ' + t + ' m') : T('Collect ' + t + ' coins', 'Verzamel ' + t + ' munten');
    // stars: coins on a distance level, distance used on a coin level
    const a = L.k === 'd' ? Math.round(t / 40) : Math.round(t * 22), b = L.k === 'd' ? Math.round(t / 80) : Math.round(t * 32);
    const d = (r) => (r && r.data) || {};
    return {
      options: { goal: L.k, target: t, ch: L.ch ? 1 : 0, fast: L.fast ? 1 : 0 },
      goal: goal + (extra.length ? ' · ' + extra.join(', ') : ''),
      stars: L.k === 'd' ? (r) => (!r.win ? 0 : d(r).coins >= a ? 3 : d(r).coins >= b ? 2 : 1) : (r) => (!r.win ? 0 : d(r).dist <= a ? 3 : d(r).dist <= b ? 2 : 1),
      starsText: L.k === 'd' ? T('Stars: 3★ with ' + a + ' coins · 2★ with ' + b, 'Sterren: 3★ met ' + a + ' munten · 2★ met ' + b)
        : T('Stars: 3★ within ' + a + ' m · 2★ within ' + b + ' m', 'Sterren: 3★ binnen ' + a + ' m · 2★ binnen ' + b + ' m'),
    };
  }
  const ROOF = ['#D6453D', '#3A78C9', '#7B5CC8', '#2E9C9A', '#EE8E33', '#4E9F5E', '#E0679A', '#A8743F'];

  App.register({
    id: 'rooftop-run',
    name: T('Rooftop Run', 'Dakrenner'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-11',
    desc: T('Leap from roof to roof, grab the coins and run as far as you can, from sunrise into the night.', 'Spring van dak naar dak, pak de munten en ren zo ver je kunt, van zonsopgang tot diep in de nacht.'),
    tags: 'runner endless jump platform rooftop city rennen springen daken stad canabalt',
    badge: T('New', 'Nieuw'),
    icon: '<path d="M2 20h6v-7H2M14 20h8v-9h-8z"/><circle cx="11" cy="5" r="2"/><path d="M9 9l2 1 2-2M11 10l-1 3"/>',
    art: '<g stroke-linejoin="round" stroke-linecap="round"><rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" stroke="#231F2A" stroke-width="2"/><path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)" stroke="none"/><ellipse cx="24" cy="42" rx="16" ry="2.6" fill="rgba(35,31,42,.24)" stroke="none"/><circle cx="36" cy="11" r="4.6" fill="#F2C641" stroke="#231F2A" stroke-width="2"/><rect x="7" y="29" width="12" height="11" fill="#3A78C9" stroke="#231F2A" stroke-width="2"/><rect x="5.5" y="27" width="15" height="3.2" rx="1" fill="#F6EBD3" stroke="#231F2A" stroke-width="2"/><rect x="29" y="25" width="12" height="15" fill="#7B5CC8" stroke="#231F2A" stroke-width="2"/><rect x="27.5" y="23" width="15" height="3.2" rx="1" fill="#F6EBD3" stroke="#231F2A" stroke-width="2"/><rect x="10" y="32.5" width="2.6" height="3.4" fill="#F2C641" stroke="none"/><rect x="14.4" y="32.5" width="2.6" height="3.4" fill="rgba(35,31,42,.35)" stroke="none"/><rect x="32" y="29" width="2.6" height="3.4" fill="#F2C641" stroke="none"/><rect x="36.4" y="29" width="2.6" height="3.4" fill="#F2C641" stroke="none"/><path d="M17.5 15.5l-6.5-1.6 1 4.2z" fill="#D6453D" stroke="#231F2A" stroke-width="1.5"/><rect x="17" y="10" width="10" height="11" rx="4.2" fill="#F2C641" stroke="#231F2A" stroke-width="2"/><circle cx="22" cy="14.4" r=".95" fill="#231F2A" stroke="none"/><circle cx="24.4" cy="14.4" r=".95" fill="#231F2A" stroke="none"/><path d="M19.5 21l-2.2 3.2M24 21l3 2.2" fill="none" stroke="#231F2A" stroke-width="1.8"/><path d="M19.3 12.4h2.2" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.6"/></g>',
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + v : null; },
    controls: [
      { keys: ['Space', 'ArrowUp', 'W'], pad: 'A', touch: T('Tap or hold; tap again in the air', 'Tik of houd vast; tik nog eens in de lucht'), do: T('Jump (hold for higher, again in the air)', 'Springen (vasthouden voor hoger, nog eens in de lucht)') },
    ],
    help: T(`<p>You run by yourself. <b>Tap</b> (or press space) to jump from roof to roof. <b>Hold</b> for a higher jump, and tap again in the air for a <b>double jump</b>.</p>
      <p>Land on chimneys, but don't run into their side, and don't fall between the buildings. Every metre counts, every coin is worth ${COIN} points.</p>
      <p>The further you get, the faster you run, from sunrise to a starry night. In the <b>levels</b> you run a distance or collect coins.</p>`,
    `<p>Je rent vanzelf. <b>Tik</b> (of druk op spatie) om van dak naar dak te springen. <b>Houd vast</b> voor een hogere sprong en tik nog eens in de lucht voor een <b>dubbele sprong</b>.</p>
      <p>Je mag op schoorstenen landen, maar ren niet tegen hun zijkant en val niet tussen de gebouwen. Elke meter telt, elke munt is ${COIN} punten waard.</p>
      <p>Hoe verder je komt, hoe sneller je rent, van zonsopgang tot een sterrennacht. In de <b>levels</b> ren je een afstand of verzamel je munten.</p>`),
    levels: { count: LV.length, get: level, worlds: [[T('Sunrise', 'Zonsopgang'), 1], [T('Sunset', 'Zonsondergang'), 11], [T('Night run', 'Nachtloop'), 21]] },
    achievements: [
      { id: 'd500', name: T('City sprinter', 'Stadssprinter'), desc: T('Run 500 m in one go.', 'Ren 500 m in één keer.'), icon: 'flag', test: (e) => e.data && e.data.dist >= 500 },
      { id: 'd1500', name: T('Night owl', 'Nachtuil'), desc: T('Run 1,500 m in one go.', 'Ren 1.500 m in één keer.'), icon: 'crown', test: (e) => e.data && e.data.dist >= 1500 },
      { id: 'c50', name: T('Pockets full', 'Volle zakken'), desc: T('Collect 50 coins in one run.', 'Verzamel 50 munten in één run.'), icon: 'starFill', test: (e) => e.data && e.data.coins >= 50 },
      { id: 'nod', name: T('Feet on the ground', 'Met beide benen'), desc: T('Run 400 m without a double jump.', 'Ren 400 m zonder dubbele sprong.'), icon: 'bolt', test: (e) => e.data && e.data.dist >= 400 && !e.data.doubles },
    ],
    css,
    tune: TUNE,
    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const lo = (k, d) => (ctx.locked && k in (ctx.session.options || {}) ? ctx.option(k, d) : d);
      const goal = lvl ? lo('goal', 'd') : null, target = lvl ? lo('target', 200) : 0;
      const manyCh = lvl && lo('ch', 0) === 1, fast = lvl && lo('fast', 0) === 1;
      const best = lvl ? 0 : ctx.best('score') || 0;
      const items = [{ key: 's', label: T('Points', 'Punten'), value: 0, hl: true }, { key: 'd', label: T('Distance', 'Afstand'), value: '0 m' }, { key: 'c', label: T('Coins', 'Munten'), value: 0 }];
      if (lvl) items.push({ key: 'g', label: T('Goal', 'Doel'), value: '0/' + target });
      else items.push({ key: 'b', label: T('Best', 'Record'), value: best || '–' });
      const bar = ctx.bar(items);
      root.appendChild(bar);
      const { wrap, g } = ctx.canvas(W, H);
      wrap.classList.add('rr-wrap');
      root.appendChild(h('div', { class: 'rr-hint' }, T('Tap to jump · hold for higher · tap again in the air', 'Tik om te springen · houd vast voor hoger · tik nog eens in de lucht')));
      const calm = App.reducedMotion();

      /* ---------- the city ---------- */
      const blds = [], coins = [], birds = [];
      let genX = -40, lastTop = 330, bi = 0;
      function build() {
        const run = Math.max(0, genX) / 10; // metres so far, makes the city harder further on
        const hard = Math.min(1, run / 1500);
        const w = bi === 0 ? 520 : 150 + ctx.rand(170) - hard * 40;
        const top = bi === 0 ? 330 : Math.max(220, Math.min(400, lastTop + (ctx.rand(120) - 60) - hard * ctx.rand(30)));
        const b = { x: genX, w, y: top, col: ROOF[ctx.rand(ROOF.length)], win: ctx.rand(3), ch: [] };
        // chimneys: never at the very edge, so a landing is always possible
        const nch = bi === 0 ? 0 : (manyCh ? 1 : 0) + (ctx.rng.next() < 0.35 + hard * 0.35 ? 1 : 0) + (w > 260 && ctx.rng.next() < 0.3 ? 1 : 0);
        for (let i = 0; i < nch; i++) {
          const cw = 22 + ctx.rand(14), ch = 22 + ctx.rand(16 + Math.round(hard * 14));
          const cx = b.x + 70 + ctx.rand(Math.max(1, w - 140));
          if (b.ch.some((c) => Math.abs(c.x - cx) < 110)) continue;
          b.ch.push({ x: cx, w: cw, h: ch });
        }
        blds.push(b);
        // coins: a row on the roof, or an arc over the next gap
        const gapBase = 50 + ctx.rand(50) + hard * 50;
        const gap = Math.round(gapBase * ctx.tune('gap'));
        if (bi > 0 && ctx.rng.next() < 0.55) {
          const n = 3 + ctx.rand(3), cx0 = b.x + 40 + ctx.rand(Math.max(1, w - 80 - n * 26));
          for (let i = 0; i < n; i++) {
            const x = cx0 + i * 26, onCh = b.ch.find((c) => x > c.x - 14 && x < c.x + c.w + 14);
            coins.push({ x, y: (onCh ? b.y - onCh.h : b.y) - 26, got: false, t: ctx.rng.next() * 6 });
          }
        }
        if (bi > 0 && ctx.rng.next() < 0.5) for (let i = 0; i < 5; i++) coins.push({ x: b.x + w + (gap * i) / 4, y: b.y - 60 - Math.sin((i / 4) * Math.PI) * 50, got: false, t: i });
        if (bi > 2 && ctx.rng.next() < 0.18) birds.push({ x: b.x + w * 0.5, y: b.y - 130 - ctx.rand(60), f: ctx.rng.next() * 6 });
        genX = b.x + w + gap;
        lastTop = top;
        bi++;
      }
      while (genX < W * 3) build();
      // scenery with its own little generator, so the seeded city stays the same
      let sd = 99991;
      const lcg = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      const far = Array.from({ length: 24 }, (_, i) => ({ x: i * 34, w: 26 + lcg() * 22, h: 60 + lcg() * 120 }));
      const stars = Array.from({ length: 50 }, () => ({ x: lcg() * W, y: lcg() * H * 0.6, r: 0.6 + lcg() * 1.2 }));
      const clouds = Array.from({ length: 5 }, (_, i) => ({ x: i * 90 + lcg() * 60, y: 40 + lcg() * 120, s: 0.6 + lcg() * 0.6 }));

      /* ---------- the runner ---------- */
      const air = () => ctx.tune('air');
      const p = { y: 330 - PH, vy: 0, ground: true, jumps: 0, hold: 0, dead: false };
      let x = 0, speed = 0, state = 'ready', coinsGot = 0, doubles = 0, t = 0, shake = 0, held = false, dust = [], pops = [];
      const dist = () => Math.max(0, Math.floor(x / 10));
      const score = () => dist() + coinsGot * COIN;
      const progress = () => (goal === 'c' ? coinsGot : dist());

      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(T('Tap to run', 'Tik om te rennen'), lvl ? ctx.session.goal || '' : T('Jump from roof to roof', 'Spring van dak naar dak'));

      function press() {
        if (state === 'ready') { state = 'play'; ov.remove(); speed = ctx.tune('speed') * (fast ? 1.2 : 1); ctx.sfx.tap(); return; }
        if (state === 'paused') { state = 'play'; ov.remove(); return; }
        if (state !== 'play') return;
        held = true;
        if (p.ground) { p.vy = -ctx.tune('jump'); p.ground = false; p.hold = 0.22; p.jumps = 0; ctx.tone(520, 0.08, 'triangle', 0.05); puff(PX + PW / 2, p.y + PH, 6); }
        else if (p.jumps < air()) { p.jumps++; doubles++; p.vy = -ctx.tune('jump') * 0.88; p.hold = 0.12; ctx.tone(700, 0.08, 'triangle', 0.05); puff(PX + PW / 2, p.y + PH, 8); }
      }
      const release = () => { held = false; };
      function puff(px, py, n) { if (calm) return; for (let i = 0; i < n; i++) dust.push({ x: px + x, y: py, vx: -40 - Math.random() * 60 + (i - n / 2) * 10, vy: -20 - Math.random() * 40, life: 0.4 }); }

      ctx.on(wrap, 'pointerdown', (e) => { e.preventDefault(); press(); });
      ctx.on(window, 'pointerup', release);
      ctx.on(window, 'pointercancel', release);
      const JUMP = [' ', 'ArrowUp', 'w', 'W', 'Enter'];
      ctx.keys((e) => { if (JUMP.includes(e.key)) { e.preventDefault(); if (!e.repeat) press(); } });
      ctx.on(window, 'keyup', (e) => { if (JUMP.includes(e.key)) release(); });
      ctx.on(document, 'visibilitychange', () => { if (document.hidden && state === 'play') { state = 'paused'; held = false; showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); } });

      function die() {
        if (state !== 'play') return;
        state = 'dead'; p.dead = true;
        shake = calm ? 0 : 0.4;
        ctx.sfx.bad(); ctx.vibrate([20, 40, 20]);
        const sc = score();
        if (!lvl) ctx.setBest('score', sc, 'max');
        ctx.timeout(() => ctx.finish({
          win: lvl ? false : sc > 0 ? true : undefined, score: sc,
          data: { dist: dist(), coins: coinsGot, doubles },
          title: lvl ? T('Not quite', 'Niet gehaald') : sc > best && best ? T('New best', 'Nieuw record') : T('Nice run', 'Mooie run'),
          text: lvl ? T('You got to ' + Math.min(progress(), target) + ' of ' + target + '.', 'Je kwam tot ' + Math.min(progress(), target) + ' van de ' + target + '.')
            : T(dist() + ' m and ' + coinsGot + (coinsGot === 1 ? ' coin.' : ' coins.'), dist() + ' m en ' + coinsGot + (coinsGot === 1 ? ' munt.' : ' munten.')),
          stats: [[T('Distance', 'Afstand'), dist() + ' m'], [T('Coins', 'Munten'), coinsGot], [T('Points', 'Punten'), sc]],
        }), 1000);
      }
      function win() {
        state = 'won';
        ctx.sfx.good(); ctx.vibrate(20);
        ctx.timeout(() => ctx.finish({
          win: true, score: score(), data: { dist: dist(), coins: coinsGot, doubles },
          title: T('Goal reached', 'Doel gehaald'),
          text: T(dist() + ' m and ' + coinsGot + (coinsGot === 1 ? ' coin.' : ' coins.'), dist() + ' m en ' + coinsGot + (coinsGot === 1 ? ' munt.' : ' munten.')),
          stats: [[T('Distance', 'Afstand'), dist() + ' m'], [T('Coins', 'Munten'), coinsGot], [T('Points', 'Punten'), score()]],
        }), 700);
      }

      let lastS = -1;
      ctx.loop((dt) => {
        dt = Math.min(dt, 1 / 30);
        t += dt;
        if (state === 'play') {
          speed = Math.min(620, ctx.tune('speed') * (fast ? 1.2 : 1) + (dist() / 100) * ctx.tune('ramp'));
          const prevBottom = p.y + PH;
          x += speed * dt;
          // gravity: lighter while the jump is held, for a higher jump
          const grav = ctx.tune('grav');
          if (held && p.hold > 0 && p.vy < 0) { p.hold -= dt; p.vy += grav * 0.35 * dt; } else p.vy += grav * dt;
          p.y += p.vy * dt;
          const wx = x + PX;
          // solid things: roofs and chimneys. Land on the highest one below; overlapping one lower than its top is a crash.
          p.ground = false;
          const near = [];
          for (const b of blds) {
            if (b.x > wx + PW + 40 || b.x + b.w < wx - 40) continue;
            near.push({ x: b.x, w: b.w, y: b.y });
            for (const c of b.ch) near.push({ x: c.x, w: c.w, y: b.y - c.h });
          }
          const over = near.filter((s) => wx + PW > s.x + 1 && wx < s.x + s.w - 1);
          if (p.vy >= 0) {
            let land = null;
            for (const s of over) if (prevBottom <= s.y + 6 && p.y + PH >= s.y && (!land || s.y < land.y)) land = s;
            if (land) { p.y = land.y - PH; p.vy = 0; p.ground = true; p.jumps = 0; }
          }
          if (over.some((s) => p.y + PH > s.y + 6)) die();
          if (p.y > H + 40) die();
          if (p.ground && !calm && Math.floor(t * 12) !== Math.floor((t - dt) * 12)) dust.push({ x: wx, y: p.y + PH, vx: -30, vy: -10, life: 0.25 });
          // coins
          for (const c of coins) {
            if (c.got || Math.abs(c.x - (wx + PW / 2)) > 18 || Math.abs(c.y - (p.y + PH / 2)) > 22) continue;
            c.got = true; coinsGot++;
            ctx.tone(980 + (coinsGot % 5) * 60, 0.06, 'square', 0.03);
            pops.push({ x: c.x, y: c.y, t: 0.6 });
          }
          while (genX < x + W * 2.5) build();
          while (blds.length && blds[0].x + blds[0].w < x - 200) blds.shift();
          while (coins.length && coins[0].x < x - 100) coins.shift();
          if (score() !== lastS) { lastS = score(); bar.set('s', lastS); bar.set('d', dist() + ' m'); bar.set('c', coinsGot); ctx.live(lastS); if (lvl) bar.set('g', Math.min(progress(), target) + '/' + target); else if (best && lastS > best) bar.set('b', lastS); }
          if (lvl && progress() >= target) win();
        } else if (state === 'dead') { p.vy += 1800 * dt; p.y += p.vy * dt; }
        for (const d of dust) { d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt; }
        dust = dust.filter((d) => d.life > 0);
        for (const q of pops) q.t -= dt;
        pops = pops.filter((q) => q.t > 0);
        shake = Math.max(0, shake - dt);
        draw();
      });

      /* ---------- drawing ---------- */
      const outlined = (text, cx, cy, size, fill) => { g.font = '800 ' + size + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = Math.max(4, size / 7); g.strokeStyle = INK; g.strokeText(text, cx, cy); g.fillStyle = fill; g.fillText(text, cx, cy); };
      const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
      const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
      // sky keyframes: sunrise, day, sunset, night, by metres
      const SKY = [[0, [255, 196, 150], [255, 236, 200]], [250, [120, 190, 240], [200, 232, 250]], [800, [235, 110, 90], [255, 190, 120]], [1300, [24, 28, 62], [70, 60, 120]]];
      function sky(m) {
        let i = 0;
        while (i < SKY.length - 1 && m > SKY[i + 1][0]) i++;
        if (i === SKY.length - 1) return [SKY[i][1], SKY[i][2], 1];
        const k = (m - SKY[i][0]) / (SKY[i + 1][0] - SKY[i][0]);
        return [mix(SKY[i][1], SKY[i + 1][1], k), mix(SKY[i][2], SKY[i + 1][2], k), i === 2 ? k : 0];
      }
      function runner(px, py) {
        const run = p.ground && state === 'play' ? Math.sin(t * 22) : 0;
        g.save();
        g.translate(px + PW / 2, py + PH / 2);
        if (p.dead) g.rotate(t * 8);
        else if (!p.ground) g.rotate(Math.max(-0.3, Math.min(0.3, p.vy / 2000)));
        g.lineWidth = 2; g.strokeStyle = INK; g.lineCap = 'round';
        // legs
        g.beginPath(); g.moveTo(-4, 8); g.lineTo(-4 + run * 6, 15); g.moveTo(4, 8); g.lineTo(4 - run * 6, 15); g.stroke();
        // scarf trailing behind
        g.fillStyle = '#D6453D';
        g.beginPath(); g.moveTo(-6, -4); g.lineTo(-20, -6 + Math.sin(t * 16) * 3); g.lineTo(-18, 0 + Math.sin(t * 16 + 1) * 3); g.lineTo(-6, 1); g.closePath(); g.fill(); g.stroke();
        // body
        g.fillStyle = '#F2C641';
        g.beginPath(); g.roundRect(-11, -14, 22, 24, 9); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(-7, -10, 5, 3);
        // eyes
        g.fillStyle = INK;
        if (p.dead) { g.font = '900 9px system-ui'; g.textAlign = 'center'; g.fillText('x x', 3, -1); }
        else { g.beginPath(); g.arc(2, -4, 2, 0, 7); g.arc(8, -4, 2, 0, 7); g.fill(); }
        g.restore();
      }
      function draw() {
        const m = x / 10;
        const [top, bottom, night] = sky(m);
        g.save();
        if (shake > 0) g.translate((Math.random() - 0.5) * 8 * shake, (Math.random() - 0.5) * 8 * shake);
        const grad = g.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, rgb(top)); grad.addColorStop(1, rgb(bottom));
        g.fillStyle = grad; g.fillRect(-10, -10, W + 20, H + 20);
        // sun or moon
        const nightK = m > 1300 ? 1 : m > 800 ? night : 0;
        if (nightK > 0.2) {
          g.fillStyle = `rgba(255,255,255,${Math.min(1, (nightK - 0.2) * 1.4)})`;
          for (const s of stars) { g.beginPath(); g.arc((s.x - x * 0.02 + W * 10) % W, s.y, s.r, 0, 7); g.fill(); }
          g.fillStyle = '#F6EBD3'; g.strokeStyle = INK; g.lineWidth = 2;
          g.beginPath(); g.arc(280, 80, 22, 0, 7); g.fill(); g.stroke();
          g.fillStyle = rgb(top); g.beginPath(); g.arc(292, 72, 18, 0, 7); g.fill();
        } else {
          const sy = 70 + Math.max(0, (m - 400) / 6);
          g.fillStyle = '#FFE08A'; g.strokeStyle = INK; g.lineWidth = 2;
          g.beginPath(); g.arc(270, sy, 26, 0, 7); g.fill(); g.stroke();
        }
        // clouds
        g.fillStyle = `rgba(255,255,255,${0.75 - nightK * 0.6})`;
        for (const c of clouds) {
          const cx = ((c.x - x * 0.08) % (W + 140) + W + 140) % (W + 140) - 70;
          g.beginPath(); g.ellipse(cx, c.y, 30 * c.s, 11 * c.s, 0, 0, 7); g.ellipse(cx + 18 * c.s, c.y - 7 * c.s, 18 * c.s, 11 * c.s, 0, 0, 7); g.fill();
        }
        // far skyline
        g.fillStyle = nightK > 0.5 ? 'rgba(20,18,40,.85)' : `rgba(60,60,100,${0.35 + nightK * 0.4})`;
        const fo = (x * 0.25) % (34 * far.length);
        for (const f of far) {
          let fx = f.x - fo; if (fx < -40) fx += 34 * far.length;
          g.fillRect(fx, H - 110 - f.h, f.w, f.h + 110);
          if (nightK > 0.5) { g.fillStyle = 'rgba(255,224,138,.5)'; for (let wy = H - 100 - f.h; wy < H - 20; wy += 16) if ((f.x + wy) % 3 < 1) g.fillRect(fx + 6, wy, 4, 5); g.fillStyle = 'rgba(20,18,40,.85)'; }
        }
        // buildings
        for (const b of blds) {
          const bx = b.x - x;
          if (bx > W + 10 || bx + b.w < -10) continue;
          g.fillStyle = b.col; g.strokeStyle = INK; g.lineWidth = 2;
          g.fillRect(bx, b.y, b.w, H - b.y + 10); g.strokeRect(bx, b.y, b.w, H - b.y + 10);
          g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(bx, b.y + 9, b.w, 4);
          // roof ledge
          g.fillStyle = '#E9DFC8'; g.fillRect(bx - 4, b.y, b.w + 8, 8); g.strokeRect(bx - 4, b.y, b.w + 8, 8);
          // windows
          const lit = nightK > 0.4;
          for (let wy = b.y + 26; wy < H; wy += 34) for (let wx = bx + 16; wx < bx + b.w - 24; wx += 30) {
            const on = lit ? ((wx - bx + wy + b.win * 7) % 4 < 2) : false;
            g.fillStyle = on ? '#FFE08A' : 'rgba(35,31,42,.35)';
            g.fillRect(wx, wy, 14, 18);
            g.strokeStyle = 'rgba(35,31,42,.6)'; g.lineWidth = 1.5; g.strokeRect(wx, wy, 14, 18);
          }
          // chimneys
          for (const c of b.ch) {
            const cx = c.x - x;
            g.fillStyle = '#A8743F'; g.strokeStyle = INK; g.lineWidth = 2;
            g.fillRect(cx, b.y - c.h, c.w, c.h); g.strokeRect(cx, b.y - c.h, c.w, c.h);
            g.fillStyle = '#7A5230'; g.fillRect(cx - 3, b.y - c.h, c.w + 6, 6); g.strokeRect(cx - 3, b.y - c.h, c.w + 6, 6);
            g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(cx + 3, b.y - c.h + 3, 3, c.h - 6);
          }
        }
        // birds (scenery: they fly off)
        g.strokeStyle = INK; g.lineWidth = 2;
        for (const bd of birds) {
          const bx = bd.x - x * 1.0 - t * 30, by = bd.y + Math.sin(t * 3 + bd.f) * 6;
          if (bx < -20 || bx > W + 20) continue;
          const f = Math.sin(t * 12 + bd.f) * 5;
          g.beginPath(); g.moveTo(bx - 8, by - f); g.quadraticCurveTo(bx - 3, by - 2, bx, by); g.quadraticCurveTo(bx + 3, by - 2, bx + 8, by - f); g.stroke();
        }
        // coins
        for (const c of coins) {
          if (c.got) continue;
          const cx = c.x - x;
          if (cx < -12 || cx > W + 12) continue;
          const sx = calm ? 1 : Math.abs(Math.cos(t * 4 + c.t));
          g.fillStyle = '#F2C641'; g.strokeStyle = INK; g.lineWidth = 2;
          g.beginPath(); g.ellipse(cx, c.y + (calm ? 0 : Math.sin(t * 3 + c.t) * 2), Math.max(2, 8 * sx), 8, 0, 0, 7); g.fill(); g.stroke();
          if (sx > 0.5) { g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(cx - 2, c.y - 4, 2, 4); }
        }
        for (const q of pops) outlined('+' + COIN, q.x - x, q.y - (0.6 - q.t) * 40, 14, '#F2C641');
        // dust
        for (const d of dust) { g.fillStyle = `rgba(255,255,255,${d.life * 2})`; g.beginPath(); g.arc(d.x - x, d.y, 3, 0, 7); g.fill(); }
        runner(PX, p.y);
        g.restore();
        if (state !== 'ready') {
          outlined(String(score()), W / 2, 50, 36, '#FBF6EA');
          if (air() > 0 && state === 'play' && !p.ground) {
            for (let i = 0; i < air(); i++) { g.fillStyle = i < air() - p.jumps ? '#9FD8F2' : 'rgba(255,255,255,.25)'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(W / 2 - (air() - 1) * 8 + i * 16, 70, 5, 0, 7); g.fill(); g.stroke(); }
          }
          if (lvl) { g.font = '700 13px system-ui, sans-serif'; g.textAlign = 'left'; g.fillStyle = 'rgba(35,31,42,.75)'; g.fillRect(8, 8, 96, 24); g.fillStyle = '#FBF6EA'; g.fillText(T('Goal ', 'Doel ') + Math.min(progress(), target) + '/' + target, 14, 25); }
        }
      }
      draw();
    },
  });
})(window.App);
