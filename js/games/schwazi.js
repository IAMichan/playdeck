/* Schwazi: a finger chooser. Everyone puts a finger on the screen; after a short
   countdown the game picks one (or several), splits the table into teams or decides the order.
   No score and no end screen: lift all fingers and the next round starts straight away. */
(function (App) {
  'use strict';
  const T = App.T;
  const COLORS = ['#D6453D', '#3A78C9', '#F2C641', '#4E9F5E', '#7B5CC8', '#EE8E33', '#E0679A', '#2E9C9A', '#8A5A35', '#22324F'];
  const TEAM = ['#D6453D', '#3A78C9', '#4E9F5E', '#F2C641'];
  const TEAM_NAME = ['A', 'B', 'C', 'D'];
  const WAIT = 1200; // fingers must be still in number for this long before the countdown
  const COUNT = 2400; // countdown length
  const MODES = () => [['pick', T('Pick', 'Kiezen')], ['teams', 'Teams'], ['order', T('Order', 'Volgorde')]];
  const PICKS = () => [[1, T('1 person', '1 persoon')], [2, T('2 people', '2 mensen')], [3, T('3 people', '3 mensen')]];
  const TEAMS = () => [[2, T('2 teams', '2 teams')], [3, T('3 teams', '3 teams')], [4, T('4 teams', '4 teams')]];
  const labelOf = (list, v) => (list.find((x) => x[0] === v) || list[0])[1];
  /** What Schwazi does, in a few words: "Pick · 1 person", "Teams · 3 teams", "Order". */
  const summary = (mode, n, teams) => mode === 'pick' ? labelOf(MODES(), 'pick') + ' · ' + labelOf(PICKS(), n)
    : mode === 'teams' ? labelOf(TEAMS(), teams) : labelOf(MODES(), 'order');
  let wizardNext = false; // the button above the arena asked for the wizard: the next mount shows it
  const secs = (v) => { const t = String(Math.round(v / 100) / 10); return T(t + ' s', t.replace('.', ',') + ' s'); };
  /* docs/game-contract.md. The waits are feel settings (under the gear): they never change who gets picked, the shuffle is
     drawn the same. The roulette values are for the Sandbox; ctx.rand(4) is still drawn, so the picks stay the same too. */
  const TUNE = [
    { key: 'wait', name: T('Wait for more fingers', 'Wachten op meer vingers'), desc: T('How long nobody may join before the countdown starts.', 'Hoe lang er niemand meer bij mag komen voordat het aftellen begint.'), min: 400, max: 4000, step: 100, def: WAIT, feel: true, fmt: secs },
    { key: 'count', name: T('Countdown', 'Aftellen'), min: 900, max: 6000, step: 100, def: COUNT, feel: true, fmt: secs },
    { key: 'hops', name: T('Roulette length', 'Lengte van de roulette'), desc: T('How many fingers the light passes before it stops.', 'Langs hoeveel vingers het licht gaat voordat het stopt.'), min: 2, max: 40, step: 1, def: 10 },
    { key: 'slow', name: T('Roulette slowdown', 'Afremmen van de roulette'), desc: T('How much the roulette slows down towards the end.', 'Hoeveel de roulette op het eind afremt.'), min: 0, max: 4, step: 0.1, def: 1.2 },
  ];
  const css = `
  .sz-arena { --sz-ink: var(--ill-ink); position: relative; width: 100%; max-width: 760px; height: 440px; box-sizing: border-box; border-radius: 22px; border: 2px solid var(--line); overflow: hidden;
    background: radial-gradient(circle at 50% 45%, var(--surface) 0 30%, transparent 70%), repeating-radial-gradient(circle at 50% 45%, transparent 0 38px, rgba(127, 127, 127, .07) 38px 40px), var(--surface);
    touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; cursor: crosshair; outline: none; }
  .sz-arena:focus-visible { box-shadow: 0 0 0 3px var(--accent); }
  .sz-hint { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 24px; text-align: center; pointer-events: none; color: var(--muted); transition: opacity .2s; }
  .sz-hint svg { width: 62px; height: 62px; color: var(--ink); opacity: .75; animation: sz-bob 1.6s ease-in-out infinite; }
  .sz-hint b { color: var(--ink); font-size: 20px; letter-spacing: -.02em; }
  .sz-hint span { font-size: 14px; max-width: 300px; }
  .sz-arena.has .sz-hint { opacity: 0; }
  .sz-status { position: absolute; left: 50%; top: 12px; transform: translateX(-50%); z-index: 5; max-width: calc(100% - 24px); box-sizing: border-box; padding: 6px 14px; border-radius: 99px; background: var(--ill-ink); color: var(--p-paper); font-weight: 700; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: none; }
  .sz-status:empty { display: none; }
  .sz-count { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 5; font-size: 40px; font-weight: 900; color: var(--ink); opacity: .2; pointer-events: none; }
  .sz-f { position: absolute; left: 0; top: 0; width: 92px; height: 92px; margin: -46px 0 0 -46px; z-index: 2; pointer-events: none; transition: opacity .35s, filter .35s; }
  .sz-dot { position: absolute; inset: 10px; border-radius: 50%; background: var(--c); border: 3px solid var(--sz-ink); box-shadow: 0 4px 0 var(--sz-ink), inset 0 -6px 0 rgba(0, 0, 0, .18); animation: pop .25s; transition: transform .3s, background .3s; display: grid; place-items: center; }
  .sz-dot::before { content: ""; position: absolute; left: 20%; top: 16%; width: 26%; height: 14%; border-radius: 99px; background: rgba(255, 255, 255, .4); transform: rotate(-30deg); }
  .sz-dot b { position: relative; font-size: 28px; font-weight: 900; color: #fff; -webkit-text-stroke: 1.5px var(--sz-ink); paint-order: stroke; animation: pop .3s; }
  .sz-ring { position: absolute; inset: 0; border-radius: 50%; border: 4px solid var(--c); opacity: .55; animation: sz-pulse 1.2s ease-out infinite; }
  .sz-arena.arming .sz-ring { animation: sz-close var(--sz-t) linear forwards; opacity: .9; }
  .sz-f.hot .sz-dot { transform: scale(1.18); }
  .sz-f.won { z-index: 4; }
  .sz-f.won .sz-dot { transform: scale(1.35); box-shadow: 0 0 0 4px var(--p-paper), 0 0 0 6px var(--sz-ink), 0 8px 0 6px rgba(0, 0, 0, .25); }
  .sz-f.won .sz-ring { animation: sz-pulse .9s ease-out infinite; border-color: var(--p-paper); opacity: .9; }
  .sz-f.lost { opacity: .18; filter: saturate(.3); }
  .sz-f.lost .sz-ring { display: none; }
  .sz-flood { position: absolute; left: 0; top: 0; width: 40px; height: 40px; margin: -20px 0 0 -20px; border-radius: 50%; background: var(--c); z-index: 1; transform: scale(0); transition: transform .7s cubic-bezier(.2, .7, .2, 1); pointer-events: none; }
  .sz-flood.on { transform: scale(var(--s)); }
  .sz-arena.flooded .sz-status { background: var(--p-paper); color: var(--ill-ink); }
  .sz-arena.flooded .sz-count { display: none; }
  .sz-setup { width: 100%; max-width: 560px; margin: 0 auto; }
  .sz-keys { font-size: 12px; color: var(--muted); text-align: center; }
  @media (pointer: coarse) { .sz-keys { display: none; } }
  @keyframes sz-pulse { from { transform: scale(.8); opacity: .7; } to { transform: scale(1.35); opacity: 0; } }
  @keyframes sz-close { from { transform: scale(2.2); opacity: .2; } to { transform: scale(.82); opacity: 1; } }
  @keyframes sz-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
  @media (prefers-reduced-motion: reduce) { .sz-ring, .sz-hint svg { animation: none !important; } .sz-flood { transition: none; } }
  `;
  const HAND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M12 10V9a1.5 1.5 0 0 1 3 0v2"/><path d="M15 10.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.2a5 5 0 0 1-3.9-1.9L4.6 16a1.6 1.6 0 0 1 2.4-2.1L9 15.5"/></svg>';

  App.register({
    id: 'schwazi',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-09', what: T('Set how long it waits and counts down under the gear, and play with the roulette in the Sandbox.', 'Stel onder het tandwiel in hoe lang het wacht en aftelt, en speel met de roulette in de zandbak.') }, { by: 'IAMichan', date: '2026-12-12', what: T('Enter decides right away during the countdown.', 'Enter beslist meteen tijdens het aftellen.') }, { by: 'IAMichan', date: '2026-12-16', what: T('The first time, a short wizard asks whether to pick, make teams or decide the order; the button above the arena opens it again.', 'De eerste keer vraagt een korte wizard of je wilt kiezen, teams maken of de volgorde bepalen; de knop boven het speelveld opent hem opnieuw.') }],
    tune: TUNE,
    name: 'Schwazi',
    cat: 'arcade',
    surprise: false, // a picker for a group, not a round you finish: not for 'Surprise me'
    desc: T('Everyone puts a finger on the screen: who gets picked?', 'Iedereen een vinger op het scherm: wie wordt er gekozen?'),
    tags: 'kiezer finger chooser vinger kiezen wie begint who starts teams volgorde order random willekeurig party feest',
    badge: T('New', 'Nieuw'),
    duel: false,
    icon: '<circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="7"/><path d="M12 2v2.2M12 19.8V22M2 12h2.2M19.8 12H22"/>',
    art: (function () {
      const K = '#231F2A', O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
      const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y + 2}" r="${r}" fill="${K}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${O}/><path d="M${x - r * .55} ${y - r * .25}a${r * .6} ${r * .6} 0 0 1 ${r * .45}-${r * .4}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.6" stroke-linecap="round"/>`;
      return `<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" ${O}/>` +
        `<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>` +
        `<rect x="7" y="7" width="34" height="34" rx="8" fill="#FBF6EA" ${O}/>` +
        dot(16, 16, 4.2, '#3A78C9') + dot(32, 15, 4.2, '#4E9F5E') + dot(15, 32, 4.2, '#7B5CC8') +
        `<circle cx="31" cy="31" r="8.6" fill="none" stroke="#F2C641" stroke-width="2.4"/>` + dot(31, 31, 5.4, '#F2C641');
    })(),
    bestLabel: (rec) => { const v = rec.get('stat:picks', 0); return v ? T(v + (v === 1 ? ' pick' : ' picks'), v + '× gekozen') : null; },
    help: T(`<p>Can't decide who starts, who does the dishes or who is on which team? Let Schwazi choose.</p>
      <ul><li>Everyone puts one finger on the screen and keeps it there.</li>
      <li>Once nobody joins for a moment, the countdown starts. Then the game decides.</li>
      <li><b>Pick</b>: chooses 1, 2 or 3 people. <b>Teams</b>: splits everyone into 2, 3 or 4 fair teams. <b>Order</b>: gives everyone a number.</li>
      <li>Lift all fingers and play again.</li></ul>
      <p>With a mouse you click to place or remove a dot; on a keyboard, Space adds one, Backspace removes one and Enter starts right away.</p>`,
    `<p>Kunnen jullie niet kiezen wie begint, wie afwast of wie bij wie in het team zit? Laat Schwazi het doen.</p>
      <ul><li>Iedereen legt één vinger op het scherm en houdt hem daar.</li>
      <li>Komt er even niemand meer bij, dan begint het aftellen. Daarna kiest het spel.</li>
      <li><b>Kiezen</b>: kiest 1, 2 of 3 mensen. <b>Teams</b>: verdeelt iedereen over 2, 3 of 4 eerlijke teams. <b>Volgorde</b>: geeft iedereen een nummer.</li>
      <li>Til alle vingers op en speel opnieuw.</li></ul>
      <p>Met een muis klik je om een stip te zetten of weg te halen; op een toetsenbord zet Spatie er een bij, haalt Backspace er een weg en start Enter meteen.</p>`),
    controls: [
      { keys: 'Space', pad: 'X', touch: T('Put a finger on the screen', 'Leg een vinger op het scherm'), do: T('Add a player', 'Speler toevoegen') },
      { keys: 'Backspace', pad: 'Y', touch: T('Lift your finger', 'Til je vinger op'), do: T('Remove a player', 'Speler weghalen') },
      { keys: 'Enter', pad: 'A', do: T('Choose right away', 'Meteen kiezen') },
      { keys: 'Esc', touch: T('Lift all fingers', 'Til alle vingers op'), do: T('Clear and start again', 'Leegmaken en opnieuw beginnen') },
    ],
    css,

    mount(root, ctx) {
      const { h } = ctx;
      /* What Schwazi does (pick, teams or order) is the point of the game, so the first time it asks in a short wizard.
         After that it opens straight on the arena, with one small button that shows the choice and opens the wizard
         again. The same choices are also behind the gear, like every game's settings. */
      const free = !ctx.locked && !ctx.sandbox;
      if (free && (wizardNext || !ctx.setting('wizard:setup', false))) { wizardNext = false; return setup(); }
      const mode = ctx.option('mode', 'pick');
      const pickN = ctx.option('n', 1);
      const teams = ctx.option('teams', 2);
      const need = mode === 'pick' ? pickN + 1 : mode === 'teams' ? teams : 2;

      const row = h('div', { class: 'g-row' },
        free ? h('button', { type: 'button', class: 'btn sm sz-mode', onclick: () => { wizardNext = true; ctx.restart(); } },
          ctx.icon('pencil'), summary(mode, pickN, teams)) : null,
        ctx.optionSeg('mode', MODES(), 'pick'),
        mode === 'pick' ? ctx.optionSeg('n', PICKS(), 1) : null,
        mode === 'teams' ? ctx.optionSeg('teams', TEAMS(), 2) : null);

      const status = h('div', { class: 'sz-status', 'aria-live': 'polite' });
      const count = h('div', { class: 'sz-count' });
      const hint = h('div', { class: 'sz-hint' });
      hint.innerHTML = HAND;
      hint.append(h('b', null, T('Everyone, one finger on the screen', 'Iedereen een vinger op het scherm')),
        h('span', null, T('At least ' + need + ' fingers. Keep them still until the game decides.', 'Minstens ' + need + ' vingers. Houd ze stil tot het spel kiest.')));
      const arena = h('div', { class: 'sz-arena', tabindex: '0', role: 'application', 'aria-label': 'Schwazi' }, hint, status, count);
      const keysInfo = h('p', { class: 'sz-keys' }, T('Mouse: click to place or remove a dot · Space adds · Backspace removes · Enter starts', 'Muis: klik om een stip te zetten of weg te halen · Spatie zet er een bij · Backspace haalt weg · Enter start'));
      root.append(row, arena, keysInfo);

      const fit = () => { const top = arena.getBoundingClientRect().top + window.scrollY; arena.style.height = Math.max(380, Math.round(window.innerHeight - top - 54)) + 'px'; };
      fit(); requestAnimationFrame(fit);
      ctx.on(window, 'resize', fit);

      /* ---------- fingers ---------- */
      const fingers = new Map(); // id → { x, y, el, dot, color, sticky }
      let phase = 'wait'; // wait → arming → spin → done
      let token = 0, seq = 0;
      const used = () => new Set([...fingers.values()].map((f) => f.color));
      const freeColor = () => { const u = used(); return COLORS.find((c) => !u.has(c)) || COLORS[fingers.size % COLORS.length]; };
      const local = (e) => { const r = arena.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
      const place = (f) => (f.el.style.transform = `translate(${f.x}px, ${f.y}px)`);

      function add(id, x, y, sticky) {
        if (fingers.size >= COLORS.length) return;
        const color = freeColor();
        const dot = h('div', { class: 'sz-dot' });
        const el = h('div', { class: 'sz-f', style: { '--c': color } }, h('div', { class: 'sz-ring' }), dot);
        const f = { id, x, y, el, dot, color, sticky };
        place(f);
        arena.appendChild(el);
        fingers.set(id, f);
        ctx.tone(440 + fingers.size * 60, 0.05, 'sine', 0.04);
        ctx.vibrate(8);
        changed();
      }
      function remove(id) {
        const f = fingers.get(id);
        if (!f) return;
        f.el.remove();
        fingers.delete(id);
        if (phase === 'done') { if (!fingers.size) reset(); return; }
        changed();
      }
      function reset() {
        token++;
        fingers.forEach((f) => f.el.remove());
        fingers.clear();
        arena.querySelectorAll('.sz-flood').forEach((x) => x.remove());
        arena.classList.remove('flooded', 'arming');
        phase = 'wait';
        changed();
      }

      /* Any change in the number of fingers restarts the wait. */
      function changed() {
        if (phase === 'spin' || phase === 'done') return;
        const my = ++token;
        arena.classList.toggle('has', fingers.size > 0);
        arena.classList.remove('arming');
        count.textContent = '';
        phase = 'wait';
        if (fingers.size < need) {
          status.textContent = fingers.size ? T((need - fingers.size) + ' more…', 'Nog ' + (need - fingers.size) + '…') : '';
          return;
        }
        status.textContent = T('Anyone else?', 'Nog iemand?');
        ctx.timeout(() => { if (my === token) arm(my); }, ctx.tune('wait'));
      }
      function arm(my) {
        phase = 'arming';
        const COUNT = ctx.tune('count'); // read once per countdown, so the ring and the numbers stay in step
        arena.style.setProperty('--sz-t', COUNT + 'ms');
        // restart the closing ring animation
        fingers.forEach((f) => { const r = f.el.querySelector('.sz-ring'); r.style.animation = 'none'; void r.offsetWidth; r.style.animation = ''; });
        arena.classList.add('arming');
        status.textContent = T('Keep still…', 'Niet bewegen…');
        const steps = 3;
        for (let i = 0; i < steps; i++) {
          ctx.timeout(() => {
            if (my !== token) return;
            count.textContent = String(steps - i);
            ctx.tone(520 + i * 80, 0.06, 'sine', 0.05);
          }, (COUNT / steps) * i);
        }
        ctx.timeout(() => { if (my === token) decide(my); }, COUNT);
      }

      function decide(my) {
        arena.classList.remove('arming');
        count.textContent = '';
        const list = ctx.shuffle([...fingers.values()]);
        ctx.setStat('picks', ctx.stat('picks', 0) + 1);
        if (mode === 'pick') return spin(my, list);
        phase = 'done';
        if (mode === 'teams') {
          list.forEach((f, i) => {
            const t = i % teams;
            f.el.style.setProperty('--c', TEAM[t]);
            ctx.timeout(() => f.dot.replaceChildren(h('b', null, TEAM_NAME[t])), 80 * i);
          });
          status.textContent = T(teams + ' teams. Lift your fingers to play again', teams + ' teams. Til je vingers op voor een nieuwe ronde');
        } else {
          list.forEach((f, i) => ctx.timeout(() => { if (my !== token) return; f.dot.replaceChildren(h('b', null, String(i + 1))); ctx.tone(500 + i * 60, 0.05, 'sine', 0.04); }, 220 * i));
          status.textContent = T('This is the order', 'Dit is de volgorde');
        }
        ctx.sfx.good();
        ctx.vibrate(30);
      }

      /* Pick: a short roulette over the fingers that slows down and stops on the winners. */
      function spin(my, list) {
        phase = 'spin';
        status.textContent = T('And it is…', 'En het is…');
        const all = [...fingers.values()];
        const winners = list.slice(0, pickN);
        const last = winners[0];
        const hops = ctx.tune('hops') + ctx.rand(4), slow = ctx.tune('slow');
        const path = [];
        for (let i = 0; i < hops; i++) { const n = all.length; path.push(all[(((all.indexOf(last) - (hops - i)) % n) + n) % n]); }
        path.push(last);
        let t = 0;
        path.forEach((f, i) => {
          t += 45 + Math.min(i * i * slow, 600); // a long roulette stops slowing down at under a second per step
          ctx.timeout(() => {
            if (my !== token) return;
            all.forEach((x) => x.el.classList.toggle('hot', x === f));
            if (i < path.length - 1) ctx.tone(700, 0.03, 'square', 0.03);
          }, t);
        });
        ctx.timeout(() => { if (my === token) reveal(winners); }, t + 260);
      }
      function reveal(winners) {
        phase = 'done';
        fingers.forEach((f) => { f.el.classList.remove('hot'); f.el.classList.add(winners.includes(f) ? 'won' : 'lost'); });
        if (winners.length === 1) {
          const w = winners[0];
          const r = arena.getBoundingClientRect();
          const far = Math.hypot(Math.max(w.x, r.width - w.x), Math.max(w.y, r.height - w.y));
          const flood = h('div', { class: 'sz-flood', style: { '--c': w.color, '--s': String(Math.ceil((far * 2) / 40) + 1) } });
          flood.style.left = w.x + 'px';
          flood.style.top = w.y + 'px';
          arena.appendChild(flood);
          requestAnimationFrame(() => requestAnimationFrame(() => flood.classList.add('on')));
          arena.classList.add('flooded');
          status.textContent = T('Picked! Lift your fingers to play again', 'Gekozen! Til je vingers op voor een nieuwe ronde');
        } else {
          winners.forEach((w, i) => w.dot.replaceChildren(h('b', null, String(i + 1))));
          status.textContent = T(winners.length + ' picked! Lift your fingers to play again', winners.length + ' gekozen! Til je vingers op voor een nieuwe ronde');
        }
        ctx.sfx.win();
        ctx.vibrate([40, 40, 80]);
      }

      /* ---------- input ---------- */
      ctx.on(arena, 'pointerdown', (e) => {
        e.preventDefault();
        arena.focus({ preventScroll: true });
        const p = local(e);
        if (e.pointerType === 'mouse') {
          if (e.button !== 0) return;
          if (phase === 'done') return reset();
          if (phase === 'spin') return;
          // click on an existing dot removes it
          const hit = [...fingers.values()].find((f) => f.sticky && Math.hypot(f.x - p.x, f.y - p.y) < 40);
          if (hit) return remove(hit.id);
          return add('m' + ++seq, p.x, p.y, true);
        }
        if (phase === 'spin' || phase === 'done') return; // wait until everyone has let go
        try { arena.setPointerCapture(e.pointerId); } catch (_) { /* not supported */ }
        add(e.pointerId, p.x, p.y, false);
      });
      ctx.on(arena, 'pointermove', (e) => {
        const f = fingers.get(e.pointerId);
        if (!f || f.sticky) return;
        const p = local(e);
        f.x = p.x; f.y = p.y;
        place(f);
      });
      const up = (e) => { const f = fingers.get(e.pointerId); if (f && !f.sticky) remove(e.pointerId); };
      ctx.on(arena, 'pointerup', up);
      ctx.on(arena, 'pointercancel', up);
      ctx.on(arena, 'contextmenu', (e) => e.preventDefault());

      ctx.keys((e) => {
        if (e.target.closest && e.target.closest('.choice, button')) return;
        if (e.key === ' ' && !e.repeat) {
          e.preventDefault();
          if (phase === 'done') return reset();
          if (phase === 'spin') return;
          const r = arena.getBoundingClientRect();
          // spread the dots over a circle so they never overlap
          const k = fingers.size, a = -Math.PI / 2 + k * (Math.PI * 2 / 10);
          const rad = Math.min(r.width, r.height) * 0.32;
          add('k' + ++seq, r.width / 2 + Math.cos(a) * rad, r.height / 2 + Math.sin(a) * rad, true);
        } else if ((e.key === 'Backspace' || e.key === 'Delete') && phase !== 'spin') {
          e.preventDefault();
          if (phase === 'done') return reset();
          const sticky = [...fingers.values()].filter((f) => f.sticky).pop();
          if (sticky) remove(sticky.id);
        } else if (e.key === 'Enter' && (phase === 'wait' || phase === 'arming') && fingers.size >= need) {
          e.preventDefault();
          token++;
          count.textContent = '';
          decide(token);
        } else if (e.key === 'Escape' && fingers.size) {
          e.preventDefault();
          reset();
        }
      });

      changed();

      /** The wizard: what Schwazi does, then how many. Start saves it and opens the arena. */
      function setup() {
        const pick = (k, list, d) => { const v = ctx.setting(k, d); return list.some((x) => x[0] === v) ? v : d; };
        const mode = () => pick('mode', MODES(), 'pick');
        const n = () => pick('n', PICKS(), 1);
        const t = () => pick('teams', TEAMS(), 2);
        const MODE_INFO = {
          pick: T('Picks one or more people: who starts, who does the dishes.', 'Kiest een of meer mensen: wie begint, wie wast af.'),
          teams: T('Splits everyone into fair teams.', 'Verdeelt iedereen over eerlijke teams.'),
          order: T('Gives everyone a number, from first to last.', 'Geeft iedereen een nummer, van eerste tot laatste.'),
        };
        const wiz = ctx.wizard({
          steps: [
            { label: T('What', 'Wat'),
              title: T('What should Schwazi do?', 'Wat moet Schwazi doen?'),
              body: () => ctx.cards(MODES().map(([v, l]) => [v, l, MODE_INFO[v]]), mode(), (v) => ctx.setSetting('mode', v), T('What', 'Wat')),
              summary: () => MODES().find((x) => x[0] === mode())[1] },
            { label: T('How many', 'Hoeveel'),
              title: T('How many?', 'Hoeveel?'),
              hint: () => ({ pick: T('How many people should Schwazi pick?', 'Hoeveel mensen moet Schwazi kiezen?'), teams: T('Into how many teams?', 'Over hoeveel teams?'),
                order: T('Nothing to choose here: everyone gets a number.', 'Hier valt niets te kiezen: iedereen krijgt een nummer.') })[mode()],
              body: () => {
                const m = mode();
                if (m === 'pick') return ctx.cards(PICKS(), n(), (v) => ctx.setSetting('n', v), T('How many', 'Hoeveel'));
                if (m === 'teams') return ctx.cards(TEAMS(), t(), (v) => ctx.setSetting('teams', v), T('How many', 'Hoeveel'));
                return h('span');
              },
              summary: () => summary(mode(), n(), t()) },
          ],
          done: { label: T('Play', 'Spelen'), icon: 'play', onClick: () => { ctx.setSetting('wizard:setup', true); ctx.clearSave(); ctx.restart(); } },
        });
        root.appendChild(h('div', { class: 'sz-setup' }, wiz));
      }
    },
  });
})(window.App);
