/* Sumo Ring: heavy balls on a round platform floating in the sky. Roll into the others to push them over the edge,
   dash for a hard shove (with a cooldown), and stay on yourself: the platform crumbles from the edge and keeps
   shrinking, so every round ends. Last one standing wins. Alone against one to three computer balls (a tournament
   that keeps going, or the levels), or two players on one device, each steering on their own half of the screen.
   The start positions and the computer's little doubts come from ctx.rng. */
(function (App) {
  'use strict';
  const T = App.T;
  const css = `
  .sr-wrap { max-width: min(440px, calc((100vh - 240px) * 360 / 420 + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px; background: var(--p-wood); box-shadow: 0 4px 0 var(--sr-sh); --sr-sh: var(--ill-shadow); user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .sr-wrap { --sr-sh: rgba(0, 0, 0, .6); }
  .sr-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .sr-wrap .overlay { inset: 8px; border-radius: 10px; background: rgba(35, 31, 42, .25); backdrop-filter: none; }
  .sr-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; max-width: 260px; }
  .sr-wrap .overlay p { color: #5b5560; }
  .sr-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;
  const W = 360, H = 420, CX = 180, CY = 214, INK = '#231F2A';
  const R0 = 158, RMIN = 56, ACC = 400, FRICTION = 2.2, DASH = 250, STICK = 36, WINS = 3;
  const CPU_COLS = [['#D6453D', '#A8322C'], ['#7B5CC8', '#5E43A3'], ['#4E9F5E', '#3A7A47']];
  const DIFF = { easy: 0.1, normal: 0.3, hard: 0.55 };

  const pct = (v) => `${Math.round(v * 100)}%`;
  const TUNE = [
    { key: 'bump', name: T('Bounce', 'Terugkaatsen'), desc: T('How hard the balls bounce off each other.', 'Hoe hard de ballen van elkaar afketsen.'), min: 0.6, max: 1.8, step: 0.05, def: 1, fmt: pct },
    { key: 'dash', name: T('Dash cooldown', 'Wachttijd sprint'), min: 0.5, max: 3, step: 0.1, def: 1.5, fmt: (v) => `${v} s` },
    { key: 'shrink', name: T('Shrinking platform', 'Krimpend platform'), desc: T('How fast the edge crumbles away.', 'Hoe snel de rand afbrokkelt.'), min: 0, max: 2.5, step: 0.1, def: 1, fmt: pct },
    { key: 'grip', name: T('Grip', 'Grip'), desc: T('How quickly the balls slow down by themselves.', 'Hoe snel de ballen vanzelf afremmen.'), min: 0.4, max: 1.6, step: 0.05, def: 1, fmt: pct },
    { key: 'cpu', name: T("Computer's speed", 'Snelheid van de computer'), min: 0.6, max: 1.4, step: 0.05, def: 1, fmt: pct },
  ];

  /* ---------- levels: three worlds of ten, then endless ----------
     One round per level. options: opp (computer balls), skill (0 to 1), ring (start radius), shrink (px/s), ice (0/1). */
  function srLevel(n, k) {
    let o;
    if (k) {
      const G = App.levels;
      o = { opp: 3, skill: +G.grow(k, 0.8, 1, 25).toFixed(2), ring: Math.round(G.grow(k, 150, 128, 25)), shrink: +G.grow(k, 4.2, 5.5, 25).toFixed(2), ice: G.cycle(k, [0, 1, 0]) };
    } else {
      const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
      if (w === 0) o = { opp: i < 4 ? 1 : 2, skill: +(0.08 + i * 0.04).toFixed(2), ring: 160, shrink: 3.2, ice: 0 };
      else if (w === 1) o = { opp: i < 5 ? 2 : 3, skill: +(0.3 + i * 0.03).toFixed(2), ring: 156, shrink: 3.6, ice: 1 };
      else o = { opp: 3, skill: +(0.55 + i * 0.03).toFixed(2), ring: 150 - i, shrink: 4 + i * 0.05, ice: 0 };
    }
    return {
      options: o,
      goal: o.opp === 1 ? T('Push the other ball off the platform', 'Duw de andere bal van het platform') : T(`Be the last of ${o.opp + 1} balls on the platform`, `Blijf als laatste van ${o.opp + 1} ballen op het platform`),
      stars: (r) => (!r.win ? 0 : r.data && r.data.kos >= o.opp ? 3 : r.data && r.data.kos >= 1 ? 2 : 1),
      starsText: T('Stars: 3★ if you pushed every rival off yourself · 2★ at least one', 'Sterren: 3★ als je elke tegenstander zelf eraf duwde · 2★ minstens één'),
    };
  }

  /* ---------- drawing ---------- */
  function drawBall(g, b, calm) {
    const s = b.falling ? Math.max(0, 1 - b.fallT * 1.3) : 1;
    if (s <= 0) return;
    g.save();
    g.translate(b.x, b.y + (b.falling ? b.fallT * 60 : 0));
    g.scale(s, s);
    if (!b.falling) { g.fillStyle = 'rgba(35, 31, 42, .28)'; g.beginPath(); g.ellipse(3, b.r * 0.55, b.r * 0.95, b.r * 0.5, 0, 0, 7); g.fill(); }
    if (b.dashT > 0 && !calm) {
      g.fillStyle = 'rgba(255, 255, 255, .45)';
      for (let i = 1; i <= 3; i++) { g.beginPath(); g.arc(-b.fx * i * 7, -b.fy * i * 7, b.r * (1 - i * 0.18), 0, 7); g.fill(); }
    }
    g.fillStyle = b.col; g.strokeStyle = INK; g.lineWidth = 2.5;
    g.beginPath(); g.arc(0, 0, b.r, 0, 7); g.fill(); g.stroke();
    g.fillStyle = b.dark; g.beginPath(); g.arc(0, 0, b.r - 1.4, 0.35, Math.PI - 0.35); g.fill();
    g.fillStyle = 'rgba(255, 255, 255, .6)'; g.beginPath(); g.ellipse(-b.r * 0.35, -b.r * 0.42, b.r * 0.3, b.r * 0.18, -0.6, 0, 7); g.fill();
    // eyes that look where the ball is heading (and brows: humans calm, the computer cross)
    const ex = b.fx * b.r * 0.25, ey = b.fy * b.r * 0.25 - b.r * 0.12;
    for (const sd of [-1, 1]) {
      const x = ex + sd * b.r * 0.32, y = ey;
      g.fillStyle = '#FFFFFF'; g.beginPath(); g.ellipse(x, y, b.r * 0.2, b.r * 0.24, 0, 0, 7); g.fill(); g.lineWidth = 1.5; g.stroke();
      g.fillStyle = INK; g.beginPath(); g.arc(x + b.fx * 2, y + b.fy * 2, b.r * 0.1, 0, 7); g.fill();
      g.lineWidth = 2.2; g.beginPath();
      if (b.human) { g.moveTo(x - b.r * 0.16, y - b.r * 0.34); g.lineTo(x + b.r * 0.16, y - b.r * 0.34); }
      else { g.moveTo(x - sd * b.r * 0.18, y - b.r * 0.42); g.lineTo(x + sd * b.r * 0.16, y - b.r * 0.28); }
      g.stroke();
    }
    if (b.human && !b.falling) {
      // the dash: a ring that fills up again after a dash
      const f = 1 - Math.max(0, b.cd) / b.cdMax;
      g.strokeStyle = f >= 1 ? '#FBF6EA' : 'rgba(251, 246, 234, .5)'; g.lineWidth = 3;
      g.beginPath(); g.arc(0, 0, b.r + 5, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); g.stroke();
    }
    g.restore();
    if (b.human && !b.falling && b.tag) {
      g.font = '800 11px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
      g.lineWidth = 3.5; g.strokeStyle = INK; g.strokeText(b.tag, b.x, b.y - b.r - 10);
      g.fillStyle = '#FBF6EA'; g.fillText(b.tag, b.x, b.y - b.r - 10);
    }
  }

  App.register({
    id: 'sumo-ring',
    name: T('Sumo Ring', 'Sumoring'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Push the other balls off a shrinking platform in the sky. Last one standing wins.', 'Duw de andere ballen van een krimpend platform in de lucht. Wie als laatste blijft staan, wint.'),
    tags: 'sumo push balls arena knock off shrinking platform dash two players duwen ballen arena eraf krimpend platform sprint samen twee spelers',
    players: { min: 2, max: 2 },
    computer: true,
    online: false, // real time on one platform: on two devices it would be a race against the computer, not one ring
    icon: '<ellipse cx="12" cy="14" rx="9.5" ry="6.5"/><circle cx="8.5" cy="12" r="2.6"/><circle cx="15.5" cy="11" r="2.6"/><path d="M11.5 11.5h1"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="42.5" rx="15" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<ellipse cx="24" cy="31" rx="19" ry="9" fill="#9C7A45" stroke="#231F2A" stroke-width="2"/>' +
      '<ellipse cx="24" cy="28" rx="19" ry="9" fill="#E3C68F" stroke="#231F2A" stroke-width="2"/>' +
      '<ellipse cx="24" cy="28" rx="14" ry="6.4" fill="none" stroke="#C9A25E" stroke-width="2"/>' +
      '<circle cx="17" cy="22" r="7" fill="#F2C641" stroke="#231F2A" stroke-width="2"/><path d="M12.6 24.5a6 6 0 0 0 8.8 0" fill="none" stroke="#C99A2E" stroke-width="2"/>' +
      '<circle cx="32" cy="19" r="6" fill="#3A78C9" stroke="#231F2A" stroke-width="2"/><path d="M28.3 21a5 5 0 0 0 7.4 0" fill="none" stroke="#2A5C9E" stroke-width="2"/>' +
      '<path d="M14.2 19.4a3 3 0 0 1 2.4-1.6M29.8 16.6a2.6 2.6 0 0 1 2-1.3" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M24.5 13.5l2-3M27 16l3.4-1.6" stroke="#FBF6EA" stroke-width="1.8" stroke-linecap="round"/>',
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (s) => { const v = s.get('best:score', null); return v ? T(`Best ${v}`, `Record ${v}`) : null; },
    controls: [
      { keys: ['Arrows', 'WASD'], pad: ['dpad', 'stick'], touch: T('Drag to steer', 'Sleep om te sturen'), do: T('Roll', 'Rollen') },
      { keys: ['Space', 'Enter'], pad: 'A', touch: T('Tap (with a second finger while steering)', 'Tik (met een tweede vinger tijdens het sturen)'), do: T('Dash', 'Sprinten') },
      { keys: 'P', touch: T('Tap to start or continue', 'Tik om te starten of verder te gaan'), do: T('Pause', 'Pauze') },
      { keys: ['W A S D', 'Space'], do: T('Together on one device: the first player (bottom half)', 'Samen op één toestel: de eerste speler (onderste helft)') },
      { keys: ['Arrows', 'Enter'], do: T('Together on one device: the second player (top half)', 'Samen op één toestel: de tweede speler (bovenste helft)') },
    ],
    help: T(`<p>A sumo match for balls on a platform high in the sky. Push the others over the edge and stay on yourself. The last ball on the platform wins the round.</p>
      <ul><li>Drag anywhere to steer: your finger works like a joystick. Or use the arrow keys or W A S D.</li>
      <li><b>Dash</b>: tap (with a second finger while you steer) or press space for a hard shove. The ring around your ball fills up again before the next dash.</li>
      <li>You are heavy, so a ball you hit flies further than you do. Hit them from the middle towards the edge.</li>
      <li>The platform crumbles from the edge and keeps shrinking, so no round lasts forever.</li></ul>
      <p><b>Alone</b>, every round you win brings more and smarter computer balls; points for a quick win and for every ball you push off yourself. <b>Together</b>: put the device between you, each steers on their own half (or W A S D and Space against the arrow keys and Enter). First to ${WINS} rounds wins.</p>
      <p>In the <b>levels</b> you win one round; three stars if you pushed every rival off yourself.</p>`,
    `<p>Een sumopartij voor ballen op een platform hoog in de lucht. Duw de anderen over de rand en blijf zelf staan. De laatste bal op het platform wint de ronde.</p>
      <ul><li>Sleep waar je wilt om te sturen: je vinger werkt als een joystick. Of gebruik de pijltjes of W A S D.</li>
      <li><b>Sprint</b>: tik (met een tweede vinger tijdens het sturen) of druk op spatie voor een flinke duw. De ring om je bal loopt eerst weer vol voor de volgende sprint.</li>
      <li>Jij bent zwaar, dus een bal die je raakt vliegt verder dan jij. Raak ze vanuit het midden richting de rand.</li>
      <li>Het platform brokkelt af vanaf de rand en wordt steeds kleiner, dus geen ronde duurt eeuwig.</li></ul>
      <p><b>Alleen</b> brengt elke gewonnen ronde meer en slimmere computerballen; punten voor een snelle winst en voor elke bal die je zelf eraf duwt. <b>Samen</b>: leg het toestel tussen jullie in, ieder stuurt op de eigen helft (of W A S D en spatie tegen de pijltjes en Enter). Wie het eerst ${WINS} rondes wint, wint.</p>
      <p>In de <b>levels</b> win je één ronde; drie sterren als je elke tegenstander zelf eraf duwde.</p>`),
    css,
    tune: TUNE,
    levels: {
      count: 30,
      get: (n) => srLevel(n),
      endless: (k, n) => srLevel(n, k),
      worlds: [[T('Dojo', 'Dojo'), 1], [T('Ice Ring', 'IJsring'), 11], [T('Sky Temple', 'Hemeltempel'), 21]],
    },
    achievements: [
      { id: 'r3', name: T('Champion', 'Kampioen'), desc: T('Win three rounds in a row alone.', 'Win drie rondes op rij in je eentje.'), icon: 'trophy', test: (e) => e.mode !== 'local' && e.data && e.data.rounds >= 3 },
      { id: 'triple', name: T('Clean Sweep', 'Schoon geveegd'), desc: T('Push three computer balls off yourself in one round.', 'Duw zelf drie computerballen eraf in één ronde.'), icon: 'bolt', test: (e) => e.data && e.data.bestKos >= 3 },
      { id: 'duo', name: T('Sumo for Two', 'Sumo met z’n tweeën'), desc: T('Play a match together on one device.', 'Speel samen een potje op één toestel.'), icon: 'medal', test: (e) => e.mode === 'local' },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      const local = ctx.mode === 'local' && ctx.players && ctx.players.length >= 2;
      const lvl = ctx.mode === 'level';
      const LV = lvl ? Object.assign({ opp: 2, skill: 0.3, ring: 156, shrink: 3, ice: 0 }, ctx.session.options || {}) : null;
      const diff = local || lvl ? 'normal' : ctx.option('diff', 'normal');
      const base = DIFF[diff] ?? DIFF.normal;
      const names = local ? [ctx.players[0].name, ctx.players[1].name] : [T('You', 'Jij')];
      const best = local || lvl ? 0 : ctx.best('score') || 0;
      const calm = App.reducedMotion();
      const rnd = () => ctx.rng.next();

      const bar = ctx.bar(local
        ? [{ key: 'a', label: names[0], value: 0, hl: true }, { key: 'b', label: names[1], value: 0 }, { key: 'g', label: T('Target', 'Doel'), value: WINS }]
        : [{ key: 's', label: 'Score', value: 0, hl: true }, lvl ? { key: 'k', label: T('Pushed off', 'Eraf geduwd'), value: 0 } : { key: 'r', label: T('Round', 'Ronde'), value: 1 }, lvl ? { key: 'o', label: T('Rivals', 'Tegenstanders'), value: LV.opp } : { key: 'b', label: T('Best', 'Record'), value: best || '–' }]);
      root.appendChild(bar);
      if (!lvl && !local && (!ctx.locked || 'diff' in ctx.session.options)) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('diff', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const { wrap, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('sr-wrap');
      const touch = matchMedia('(pointer: coarse)').matches;
      root.appendChild(h('div', { class: 'sr-hint' }, local ? (touch ? T('Each player drags on their own half · tap to dash', 'Ieder sleept op de eigen helft · tik om te sprinten') : T('Bottom: W A S D + Space · top: arrows + Enter', 'Onder: W A S D + spatie · boven: pijltjes + Enter'))
        : touch ? T('Drag to steer · tap to dash', 'Sleep om te sturen · tik om te sprinten') : T('Arrows or W A S D to roll · Space to dash', 'Pijltjes of W A S D om te rollen · spatie om te sprinten')));

      /* ---------- state ---------- */
      let state = 'ready', t = 0, roundT = 0, count = 0, endT = 0, R = R0, Rstart = R0, round = 1, score = 0, rounds = 0;
      let kos = 0, bestKos = 0, totalKos = 0, balls = [], msg = null, shake = 0;
      const wins = [0, 0];
      const parts = [];
      const opponents = () => (lvl ? LV.opp : Math.min(3, round));
      const skillNow = () => (lvl ? LV.skill : Math.min(1, base + (round - 1) * 0.09));
      const friction = () => FRICTION * ctx.tune('grip') * (LV && LV.ice ? 0.4 : 1);

      function makeBall(o) {
        return Object.assign({ vx: 0, vy: 0, fx: 0, fy: -1, cd: 0, cdMax: 1.5, dashT: 0, alive: true, falling: false, fallT: 0, last: null, lastT: -9, ix: 0, iy: 0, want: false, think: 0.4 + rnd() * 0.5 }, o);
      }
      function setupRound() {
        Rstart = R = lvl ? LV.ring : R0;
        roundT = 0; kos = 0; parts.length = 0;
        balls = [];
        const humans = local ? 2 : 1, n = humans + (local ? 0 : opponents());
        const a0 = Math.PI / 2 + (local ? 0 : (rnd() - 0.5) * 0.6);
        const dist = R * 0.55;
        for (let i = 0; i < n; i++) {
          const a = a0 + (i / n) * Math.PI * 2;
          const x = CX + Math.cos(a) * dist, y = CY + Math.sin(a) * dist;
          const fx = (CX - x) / dist, fy = (CY - y) / dist;
          if (i < humans) {
            const col = i === 0 ? ['#F2C641', '#C99A2E'] : ['#3A78C9', '#2A5C9E'];
            balls.push(makeBall({ x, y, fx, fy, r: local ? 18 : 19, m: local ? 1.4 : 1.55, human: true, pi: i, col: col[0], dark: col[1], tag: local ? names[i] : T('You', 'Jij') }));
          } else {
            const s = Math.min(1, skillNow() + (rnd() - 0.5) * 0.1), c = CPU_COLS[(i - humans) % CPU_COLS.length];
            balls.push(makeBall({ x, y, fx, fy, r: 15 + Math.round(s * 2), m: 0.95 + s * 0.25, human: false, s, col: c[0], dark: c[1] }));
          }
        }
        state = 'count'; count = 1.8;
      }

      /* ---------- input ---------- */
      const sticks = new Map(); // pointerId → { owner, ox, oy, x, y, t0, moved }
      const owner = (y) => (local ? (y > H / 2 ? 0 : 1) : 0);
      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(T('Tap to start', 'Tik om te beginnen'), lvl ? ctx.session.goal || '' : local ? T('Each player steers on their own half. Push the other one off!', 'Ieder stuurt op de eigen helft. Duw de ander eraf!') : T('Push the other balls off the platform and stay on yourself.', 'Duw de andere ballen van het platform en blijf zelf staan.'));
      function begin() { if (state === 'ready') { ov.remove(); setupRound(); } else if (state === 'paused') { ov.remove(); state = resumeTo; } }
      let resumeTo = 'play';
      function pause() { if (state === 'play' || state === 'count') { resumeTo = state; state = 'paused'; sticks.clear(); showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); } }
      ctx.on(wrap, 'pointerdown', (e) => {
        e.preventDefault();
        if (state === 'ready' || state === 'paused') { begin(); return; }
        const p = pt(e);
        try { wrap.setPointerCapture(e.pointerId); } catch { /* not supported */ }
        sticks.set(e.pointerId, { owner: owner(p.y), ox: p.x, oy: p.y, x: p.x, y: p.y, t0: performance.now(), moved: false });
      });
      ctx.on(wrap, 'pointermove', (e) => {
        const s = sticks.get(e.pointerId);
        if (!s) return;
        const p = pt(e);
        s.x = p.x; s.y = p.y;
        if (Math.hypot(s.x - s.ox, s.y - s.oy) > 10) s.moved = true;
      });
      const up = (e) => {
        const s = sticks.get(e.pointerId);
        if (!s) return;
        sticks.delete(e.pointerId);
        if (!s.moved && performance.now() - s.t0 < 260) { const b = balls.find((q) => q.human && q.pi === s.owner); if (b) b.want = true; }
      };
      ctx.on(wrap, 'pointerup', up);
      ctx.on(wrap, 'pointercancel', (e) => sticks.delete(e.pointerId));
      const kb = ctx.input.buttons({
        u1: ['w'], d1: ['s'], l1: ['a'], r1: ['d'], x1: [' '],
        u2: ['ArrowUp'], d2: ['ArrowDown'], l2: ['ArrowLeft'], r2: ['ArrowRight'], x2: ['Enter'], p: ['p'],
      });
      ctx.on(document, 'visibilitychange', () => { if (document.hidden) pause(); });
      let testBot = null; // tests: steer the human balls with a function
      function inputFor(b) {
        if (testBot) return testBot(b, balls, R);
        let x = 0, y = 0;
        const sets = local ? [b.pi === 0 ? '1' : '2'] : ['1', '2'];
        for (const k of sets) { x += (kb.held(`r${k}`) ? 1 : 0) - (kb.held(`l${k}`) ? 1 : 0); y += (kb.held(`d${k}`) ? 1 : 0) - (kb.held(`u${k}`) ? 1 : 0); }
        for (const s of sticks.values()) {
          if (s.owner !== b.pi || !s.moved) continue;
          x += (s.x - s.ox) / STICK; y += (s.y - s.oy) / STICK;
        }
        const l = Math.hypot(x, y);
        if (l > 1) { x /= l; y /= l; }
        if (l < 0.12) { x = 0; y = 0; }
        return [x, y];
      }

      /* ---------- the computer ---------- */
      function think(b) {
        const s = b.s;
        b.think = 0.34 - 0.24 * s + rnd() * 0.08;
        let tgt = null, bestV = Infinity;
        for (const o of balls) {
          if (o === b || !o.alive) continue;
          const d = Math.hypot(o.x - b.x, o.y - b.y), edge = R - Math.hypot(o.x - CX, o.y - CY);
          const v = d * (o.human ? 0.85 - 0.6 * s : 1) + edge * 0.6 * s;
          if (v < bestV) { bestV = v; tgt = o; }
        }
        if (!tgt) { b.ix = b.iy = 0; return; }
        // push from the middle outwards: get between the target and the centre, then charge
        let ux = tgt.x - CX, uy = tgt.y - CY;
        const ul = Math.hypot(ux, uy);
        if (ul < 8) { ux = tgt.x - b.x; uy = tgt.y - b.y; }
        const ul2 = Math.hypot(ux, uy) || 1;
        ux /= ul2; uy /= ul2;
        const spotX = tgt.x - ux * (tgt.r + b.r + 8), spotY = tgt.y - uy * (tgt.r + b.r + 8);
        const tx = tgt.x - b.x, ty = tgt.y - b.y, td = Math.hypot(tx, ty) || 1;
        const behind = (-(tx / td) * ux - (ty / td) * uy) < -0.35; // I am on the inside of the target
        let dx, dy;
        if (behind || Math.hypot(spotX - b.x, spotY - b.y) < 22) {
          dx = tx + ux * 30; dy = ty + uy * 30;
          if (td < 80 + 40 * s && b.cd <= 0 && rnd() < 0.25 + 0.6 * s) b.want = true;
        } else {
          dx = spotX - b.x; dy = spotY - b.y;
          // go around the target rather than through it
          const dl = Math.hypot(dx, dy) || 1;
          if ((dx / dl) * (tx / td) + (dy / dl) * (ty / td) > 0.6 && td < dl) { dx += -ty / td * 60; dy += tx / td * 60; }
        }
        let l = Math.hypot(dx, dy) || 1;
        dx /= l; dy /= l;
        // stay away from the edge
        const mx = b.x - CX, my = b.y - CY, md = Math.hypot(mx, my) || 1, margin = 26 + 36 * s;
        if (md > R - margin) {
          const w = Math.min(1, 0.55 + (md - (R - margin)) / margin);
          dx = dx * (1 - w) - (mx / md) * w; dy = dy * (1 - w) - (my / md) * w;
          l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        }
        // a little doubt, less for a better computer
        const a = (rnd() - 0.5) * (1 - s) * 0.9, c = Math.cos(a), sn = Math.sin(a);
        b.ix = dx * c - dy * sn; b.iy = dx * sn + dy * c;
      }

      /* ---------- physics ---------- */
      function step(dt) {
        roundT += dt;
        const shrinkRate = (lvl ? LV.shrink : 3.6 + (round - 1) * 0.15) * ctx.tune('shrink');
        const R2 = Math.max(RMIN, Rstart - shrinkRate * Math.max(0, roundT - 6));
        if (R2 < R && !calm && rnd() < 0.5) { const a = rnd() * Math.PI * 2; parts.push({ x: CX + Math.cos(a) * R, y: CY + Math.sin(a) * R, vy: 0, life: 1 }); }
        R = R2;
        const fr = Math.exp(-friction() * dt), cdMax = ctx.tune('dash');
        for (const b of balls) {
          if (!b.alive) { if (b.falling) b.fallT += dt; continue; }
          b.cdMax = cdMax;
          let ix, iy, acc = ACC;
          if (b.human) [ix, iy] = inputFor(b);
          else { b.think -= dt; if (b.think <= 0) think(b); ix = b.ix; iy = b.iy; acc = ACC * (0.7 + 0.3 * b.s) * ctx.tune('cpu'); }
          b.vx += ix * acc * dt; b.vy += iy * acc * dt;
          if (ix || iy) { const l = Math.hypot(ix, iy); b.fx += (ix / l - b.fx) * Math.min(1, dt * 10); b.fy += (iy / l - b.fy) * Math.min(1, dt * 10); }
          else { const sp = Math.hypot(b.vx, b.vy); if (sp > 30) { b.fx += (b.vx / sp - b.fx) * Math.min(1, dt * 4); b.fy += (b.vy / sp - b.fy) * Math.min(1, dt * 4); } }
          const fl = Math.hypot(b.fx, b.fy) || 1; b.fx /= fl; b.fy /= fl;
          b.cd -= dt; b.dashT -= dt;
          if (b.want) {
            b.want = false;
            if (b.cd <= 0) {
              b.vx += b.fx * DASH; b.vy += b.fy * DASH; b.cd = b.human ? cdMax : cdMax * (1.3 - 0.3 * b.s); b.dashT = 0.28;
              ctx.tone(b.human ? 300 : 240, 0.08, 'triangle', 0.035);
            }
          }
          b.vx *= fr; b.vy *= fr;
          b.x += b.vx * dt; b.y += b.vy * dt;
        }
        // bumps
        for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
          const a = balls[i], c = balls[j];
          if (!a.alive || !c.alive) continue;
          let nx = c.x - a.x, ny = c.y - a.y;
          const d = Math.hypot(nx, ny), min = a.r + c.r;
          if (d >= min || d === 0) continue;
          nx /= d; ny /= d;
          const ma = a.m * (a.dashT > 0 ? 1.4 : 1), mc = c.m * (c.dashT > 0 ? 1.4 : 1);
          const over = min - d;
          a.x -= nx * over * (mc / (ma + mc)); a.y -= ny * over * (mc / (ma + mc));
          c.x += nx * over * (ma / (ma + mc)); c.y += ny * over * (ma / (ma + mc));
          const rel = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
          if (rel >= 0) continue;
          const jmp = (-(1 + 0.55) * rel / (1 / ma + 1 / mc)) * ctx.tune('bump');
          a.vx -= (jmp / ma) * nx; a.vy -= (jmp / ma) * ny;
          c.vx += (jmp / mc) * nx; c.vy += (jmp / mc) * ny;
          a.last = c; a.lastT = roundT; c.last = a; c.lastT = roundT;
          if (-rel > 70) {
            ctx.tone(120 + Math.min(200, -rel * 0.3), 0.07, 'sine', Math.min(0.08, -rel / 5000));
            if ((a.human || c.human) && -rel > 160) { ctx.vibrate(15); if (!calm) shake = Math.min(6, -rel / 80); }
          }
        }
        // over the edge
        for (const b of balls) {
          if (!b.alive) continue;
          if (Math.hypot(b.x - CX, b.y - CY) > R) {
            b.alive = false; b.falling = true; b.fallT = 0;
            ctx.tone(420, 0.25, 'sine', 0.04); ctx.timeout(() => ctx.tone(260, 0.3, 'sine', 0.035), 120);
            const by = b.last && roundT - b.lastT < 2.5 ? b.last : null;
            if (!b.human && by && by.human && !local) { kos++; totalKos++; bestKos = Math.max(bestKos, kos); if (lvl) bar.set('k', kos); msg = { text: T('Pushed off!', 'Eraf geduwd!'), t: 0 }; }
            if (lvl) bar.set('o', balls.filter((q) => !q.human && q.alive).length);
          }
        }
        // the end of the round
        const humans = balls.filter((b) => b.human && b.alive), alive = balls.filter((b) => b.alive);
        if (local ? humans.length <= 1 : humans.length === 0 || alive.length === 1) { state = 'end'; endT = 0; endRound(humans); }
      }
      function endRound(humans) {
        if (local) {
          if (humans.length === 1) { wins[humans[0].pi]++; bar.set(humans[0].pi ? 'b' : 'a', wins[humans[0].pi]); msg = { text: T(`${names[humans[0].pi]} wins the round`, `${names[humans[0].pi]} wint de ronde`), t: 0 }; ctx.sfx.good(); }
          else msg = { text: T('Both fell off', 'Allebei eraf'), t: 0 };
          return;
        }
        if (humans.length) {
          rounds++;
          const pts = 100 + Math.max(0, Math.round(40 - roundT)) * 2 + kos * 25;
          score += pts;
          bar.set('s', score);
          if (!lvl && score > best && best) bar.set('b', score);
          msg = { text: lvl ? T('You win!', 'Gewonnen!') : T(`Round won · +${pts}`, `Ronde gewonnen · +${pts}`), t: 0 };
          ctx.sfx.good(); ctx.vibrate([20, 40, 20]);
        } else { msg = { text: T('Off the edge!', 'Over de rand!'), t: 0 }; ctx.sfx.bad(); ctx.vibrate([40, 40, 40]); }
      }
      function afterRound() {
        if (local) {
          const w = wins[0] >= WINS ? 0 : wins[1] >= WINS ? 1 : -1;
          if (w < 0) { setupRound(); return; }
          state = 'over';
          return ctx.finish({ win: true, winner: w, ranking: [w, 1 - w], points: wins.slice(), title: T(`${names[w]} wins`, `${names[w]} wint`), text: T(`${wins[0]} to ${wins[1]}.`, `${wins[0]} tegen ${wins[1]}.`), stats: [[names[0], wins[0]], [names[1], wins[1]]], data: { rounds: 0, bestKos: 0 } });
        }
        const won = balls.some((b) => b.human && b.alive);
        if (won && !lvl) { round++; bar.set('r', round); setupRound(); return; }
        state = 'over';
        const data = { rounds, kos: lvl ? kos : totalKos, bestKos };
        const stats = [['Score', score], [T('Rounds won', 'Rondes gewonnen'), rounds], [T('Pushed off', 'Eraf geduwd'), lvl ? kos : totalKos]];
        if (lvl) {
          return ctx.finish({ win: won, score, data, stats, title: won ? T('Last one standing', 'Als laatste over') : T('Off the edge', 'Over de rand'), text: won ? T(`You pushed ${kos} of ${LV.opp} off yourself.`, `Je duwde er zelf ${kos} van de ${LV.opp} af.`) : T('Stay in the middle and hit them towards the edge.', 'Blijf in het midden en raak ze richting de rand.') });
        }
        ctx.setBest('score', score, 'max');
        ctx.finish({ win: rounds > 0, score, data, stats, title: score > best && best ? T('New best', 'Nieuw record') : T('Off the edge', 'Over de rand'), text: T(`You won ${rounds} ${rounds === 1 ? 'round' : 'rounds'} in a row.`, `Je won ${rounds} ${rounds === 1 ? 'ronde' : 'rondes'} op rij.`) });
      }

      /* for tests: the balls and the platform */
      wrap.sr = { setup: setupRound, lv: LV, bot: (fn) => { testBot = fn; }, get balls() { return balls; }, get state() { return state; }, get R() { return R; }, get score() { return score; }, get round() { return round; }, begin, step, CX, CY, go: () => { if (state === 'count') { count = 0; state = 'play'; } } };

      ctx.loop((dt) => {
        t += dt;
        if (kb.pressed('p')) { if (state === 'paused') begin(); else pause(); }
        const d1 = kb.pressed('x1'), d2 = kb.pressed('x2');
        if (state === 'ready' && (d1 || d2)) begin();
        if ((state === 'play' || state === 'count') && document.querySelector('.modal-bg')) pause();
        if (state === 'count') { count -= dt; if (count <= 0) state = 'play'; }
        if (state === 'play') {
          // Space is the first player's dash, Enter the second's (alone: either)
          for (const b of balls) if (b.human && (local ? (b.pi === 0 ? d1 : d2) : d1 || d2)) b.want = true;
          step(dt);
        } else if (state === 'end') {
          endT += dt;
          for (const b of balls) { if (b.falling) b.fallT += dt; b.vx *= 0.9; b.vy *= 0.9; b.x += b.vx * dt; b.y += b.vy * dt; }
          if (endT > 1.6) afterRound();
        }
        for (const p of parts) { p.vy += 300 * dt; p.y += p.vy * dt; p.life -= dt * 1.5; }
        while (parts.length && parts[0].life <= 0) parts.shift();
        if (msg) { msg.t += dt; if (msg.t > 1.6) msg = null; }
        shake = Math.max(0, shake - dt * 20);
        draw();
      });

      /* ---------- drawing ---------- */
      const clouds = [[40, 60, 1], [300, 40, 0.8], [250, 370, 1.1], [60, 380, 0.7], [330, 250, 0.6], [20, 220, 0.9]];
      function draw() {
        const sky = g.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#8FCBEA'); sky.addColorStop(1, '#DDF0F5');
        g.fillStyle = sky; g.fillRect(0, 0, W, H);
        g.fillStyle = 'rgba(255, 255, 255, .85)';
        for (const [x0, y, s] of clouds) {
          const x = ((x0 + (calm ? 0 : t * 6 * s)) % (W + 120)) - 60;
          g.beginPath(); g.ellipse(x, y, 34 * s, 12 * s, 0, 0, 7); g.ellipse(x + 20 * s, y - 8 * s, 20 * s, 13 * s, 0, 0, 7); g.fill();
        }
        g.save();
        if (shake) g.translate((rnd() - 0.5) * shake, (rnd() - 0.5) * shake);
        // the platform: a thick slab, its top sand with a straw ring
        g.strokeStyle = INK; g.lineWidth = 2.5;
        g.fillStyle = '#7A5A33'; g.beginPath(); g.ellipse(CX, CY + 16, R, R, 0, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#9C7A45'; g.beginPath(); g.ellipse(CX, CY + 8, R, R, 0, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#E3C68F'; g.beginPath(); g.arc(CX, CY, R, 0, 7); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255, 255, 255, .18)'; g.beginPath(); g.arc(CX, CY, R - 4, Math.PI * 1.05, Math.PI * 1.6); g.arc(CX, CY, R - 18, Math.PI * 1.6, Math.PI * 1.05, true); g.fill();
        if (LV && LV.ice) { g.fillStyle = 'rgba(191, 227, 242, .55)'; g.beginPath(); g.arc(CX, CY, R - 2, 0, 7); g.fill(); }
        g.strokeStyle = '#C9A25E'; g.lineWidth = 4; g.beginPath(); g.arc(CX, CY, Math.max(10, R - 12), 0, 7); g.stroke();
        g.strokeStyle = 'rgba(35, 31, 42, .25)'; g.lineWidth = 1.5; g.beginPath(); g.arc(CX, CY, Math.max(8, R - 14.5), 0, 7); g.stroke();
        // the two start lines in the middle
        g.fillStyle = '#FBF6EA'; g.fillRect(CX - 14, CY - 14, 28, 4); g.fillRect(CX - 14, CY + 10, 28, 4);
        // the edge crumbles while it shrinks
        if (R < Rstart && R > RMIN) { g.save(); g.setLineDash([5, 7]); g.strokeStyle = 'rgba(214, 69, 61, .7)'; g.lineWidth = 2; g.beginPath(); g.arc(CX, CY, R - 3, 0, 7); g.stroke(); g.restore(); }
        for (const p of parts) { g.fillStyle = `rgba(156, 122, 69, ${Math.max(0, p.life)})`; g.fillRect(p.x - 2, p.y - 2, 4, 4); }
        const order = balls.slice().sort((a, b) => (a.falling === b.falling ? a.y - b.y : a.falling ? -1 : 1));
        for (const b of order) drawBall(g, b, calm);
        g.restore();
        // sticks under the fingers
        for (const s of sticks.values()) {
          if (!s.moved) continue;
          g.strokeStyle = 'rgba(35, 31, 42, .35)'; g.lineWidth = 2; g.beginPath(); g.arc(s.ox, s.oy, STICK, 0, 7); g.stroke();
          let dx = s.x - s.ox, dy = s.y - s.oy; const l = Math.hypot(dx, dy); if (l > STICK) { dx = (dx / l) * STICK; dy = (dy / l) * STICK; }
          g.fillStyle = 'rgba(251, 246, 234, .7)'; g.beginPath(); g.arc(s.ox + dx, s.oy + dy, 13, 0, 7); g.fill(); g.stroke();
        }
        if (local) { g.strokeStyle = 'rgba(35, 31, 42, .15)'; g.setLineDash([6, 8]); g.lineWidth = 2; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke(); g.setLineDash([]); }
        const big = (text, y, size, col) => {
          g.font = `800 ${size}px system-ui, sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round';
          g.lineWidth = size / 6; g.strokeStyle = INK; g.strokeText(text, CX, y); g.fillStyle = col; g.fillText(text, CX, y);
        };
        if (state === 'count') big(count > 1.2 ? '3' : count > 0.6 ? '2' : '1', CY + 18, 56, '#FBF6EA');
        else if (state === 'play' && roundT < 0.6) big(T('Go!', 'Ga!'), CY + 18, 52, '#F2C641');
        if (msg) { g.save(); g.globalAlpha = Math.min(1, (1.6 - msg.t) * 3); big(msg.text, 44, 22, '#F2C641'); g.restore(); }
        if (!local && !lvl && state !== 'ready') { g.font = '800 13px system-ui, sans-serif'; g.textAlign = 'left'; g.lineWidth = 3.5; g.strokeStyle = INK; const tx = T(`Round ${round}`, `Ronde ${round}`); g.strokeText(tx, 12, H - 12); g.fillStyle = '#FBF6EA'; g.fillText(tx, 12, H - 12); }
      }
      draw();
    },
  });
})(window.App);
