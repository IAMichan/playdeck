(function () {
  const T = App.T;
  const css = `
  .tt-wrap { max-width: 720px; border: 2px solid var(--ill-ink); border-radius: 10px; background: #2B5F9E; box-shadow: 0 5px 0 var(--tt-sh); --tt-sh: var(--ill-shadow); }
  [data-theme="dark"] .tt-wrap { --tt-sh: rgba(0, 0, 0, .6); }
  .tt-wrap .overlay { background: rgba(20, 24, 40, .3); backdrop-filter: none; }
  .tt-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .4); animation: pop .3s; }
  .tt-wrap .overlay p { color: #5b5560; }
  .tt-hint { font-size: 13px; color: var(--muted); text-align: center; }
  .tt-opts { flex-wrap: wrap; justify-content: center; gap: 8px; }
  .tt-names { display: flex; justify-content: space-between; width: 100%; max-width: 720px; font-size: 14px; font-weight: 600; }
  .tt-names span { display: inline-flex; align-items: center; gap: 6px; }
  .tt-names i { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
  `;
  const W = 600, H = 360, PW = 9, PH = 66, R = 6.5, GOAL = 11, MARGIN = 20;
  /* Sandbox values (docs/game-contract.md). The ball moves in steps of at most 3 px (see update), so even the fastest ball
     can't slip past a bat; the tallest bat still fits the table with room to move. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'goal', name: T('Points to win', 'Punten om te winnen'), min: 1, max: 21, step: 1, def: GOAL, restart: true },
    { key: 'speed', name: T('Ball speed', 'Snelheid van de bal'), desc: T('The serve and the top speed.', 'De opslag en de topsnelheid.'), min: 0.5, max: 2, step: 0.05, def: 1, fmt: pct(1) },
    { key: 'acc', name: T('Speed-up per hit', 'Versnelling per slag'), desc: T('Fast adds 3% to this.', 'Bij Snel komt er 3% bij.'), min: 0, max: 15, step: 0.5, def: 5, fmt: (v) => '+' + v + '%' },
    { key: 'bat', name: T('Bat size', 'Grootte van het batje'), min: 30, max: 160, step: 2, def: PH, fmt: pct(PH) },
    { key: 'aiSpeed', name: T("Computer's speed", 'Snelheid van de computer'), min: 0.3, max: 2.5, step: 0.05, def: 1, fmt: pct(1) },
    { key: 'aiErr', name: T("Computer's mistakes", 'Fouten van de computer'), desc: T('How far the computer misjudges the ball.', 'Hoe ver de computer naast de bal mikt.'), min: 0, max: 3, step: 0.1, def: 1, fmt: pct(1) },
  ];
  /* ---------- match rules (also used by the tests: App.tableTennisRules) ---------- */
  /** Who serves (0 or 1) at score a-b when `first` served first: the serve switches every 2 points, and after every
      point once both have goal - 1 (deuce, 10-10 in a game to 11). */
  function server(first, a, b, goal) {
    const n = a + b, deuce = goal - 1;
    if (deuce > 0 && a >= deuce && b >= deuce) return (first + deuce + (n - 2 * deuce)) % 2;
    return (first + Math.floor(n / 2)) % 2;
  }
  /** Has the player with `a` points won against `b`? At least goal points and a lead of 2. */
  const won = (a, b, goal) => a >= goal && a - b >= 2;
  App.tableTennisRules = { server, won, GOAL };
  const AI = { easy: { speed: 210, err: 46, react: 0.5 }, normal: { speed: 320, err: 24, react: 0.75 }, hard: { speed: 470, err: 8, react: 1 } };

  /* 50 levels: an ever better computer, longer matches and later two balls, a fast ball or shrinking paddles.
     Endless (k): the computer's speed rises from 540 towards 620 and its mistakes shrink from 6 towards 4 px, matches
     grow from 9 towards 13 points; the variants rotate. */
  function ttLevel(n, k) {
    const w = Math.floor((n - 1) / 10), i = (n - 1) % 10, f = (n - 1) / 49, G = App.levels;
    const o = k ? {
      aiSpeed: Math.round(G.grow(k, 540, 620, 30)), aiErr: Math.round(G.grow(k, 6, 4, 30)), aiReact: 1,
      goal: Math.round(G.grow(k, 9, 13, 30)), var: G.cycle(k, ['classic', 'fast', 'two', 'shrink']),
    } : {
      aiSpeed: Math.round(180 + f * 360), aiErr: Math.round(50 - f * 44), aiReact: Math.round((0.45 + f * 0.55) * 100) / 100,
      goal: [3, 3, 4, 4, 5, 5, 5, 6, 6, 7][i] + (w >= 3 ? 2 : w >= 1 ? 1 : 0),
      var: ['classic', 'fast', 'two', 'shrink', ['classic', 'two', 'fast', 'shrink', 'two'][i % 5]][w],
    };
    if (w === 0 && !k) o.var = 'classic';
    const third = Math.floor(o.goal / 3);
    const names = { classic: '', fast: T(', fast ball', ', snelle bal'), two: T(', two balls', ', twee ballen'), shrink: T(', shrinking bats', ', krimpende batjes') };
    return {
      options: o,
      goal: T('Win a game to ' + o.goal + ' (by 2)', 'Win een game tot ' + o.goal + ' (met 2 verschil)') + names[o.var],
      stars: [1, o.goal - 2 * third, o.goal - third],
    };
  }

  App.register({
    id: 'table-tennis', name: T('Table Tennis', 'Tafeltennis'), cat: 'arcade',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing.') }, { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the points to win, the ball, the bats and how good the computer is.', 'Zandbak: speel met de punten om te winnen, de bal, de batjes en hoe goed de computer is.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }, { by: 'IAMichan', date: '2026-12-12', what: T('Official scoring: games to 11, win by 2, the serve changes every 2 points.', 'Officiële telling: games tot 11, winnen met 2 punten verschil, de service wisselt om de 2 punten.') }],
    desc: T('Fast back and forth. Against the computer or together on one screen.', 'Snel heen en weer. Tegen de computer of samen op één scherm.'),
    tags: 'pong tennis pingpong ping pong',
    score: { unit: 'points', better: 'max' },
    duel: false,
    players: { min: 2, max: 2 },
    computer: true,
    icon: '<path d="M4 6v5M20 13v5"/><circle cx="12" cy="11" r="1.6"/><path d="M12 3v2M12 7.5v2M12 14v2M12 19v2"/>',
    bestLabel: (s) => { const v = s.get('stat:wins', 0); return v ? T(v + (v === 1 ? ' win' : ' wins'), v + '× gewonnen') : null; },
    controls: [
      { keys: ['Up', 'Down'], pad: 'dpad', touch: T('Drag', 'Slepen'), do: T('Move your bat', 'Batje bewegen') },
      { keys: 'Space', pad: 'A', touch: T('Tap to start or continue', 'Tik om te starten of verder te gaan'), do: T('Start or pause', 'Starten of pauze') },
      { touch: T('Tap How to play or Settings', 'Tik op Uitleg of Instellingen'), do: T('Pause', 'Pauze') },
      { keys: ['W', 'S'], touch: T('Drag on the left half', 'Sleep op de linkerhelft'), do: T('Left player, together on this device', 'Linker speler, samen op dit toestel') },
    ],
    help: T(`<p>Hit the ball past your opponent. A game goes to ${GOAL} points, but you must win by 2: at ${GOAL - 1}-${GOAL - 1} play goes on until one player leads by 2. The serve switches every 2 points, and after every point from ${GOAL - 1}-${GOAL - 1}.</p>
      <ul><li>Where the ball hits your bat decides the angle. The ball gets a little faster every time.</li><li>Solo: drag across the field, or use W/S or the arrow keys.</li><li>Together: the left player uses the left half of the screen or W/S, the right player the right half or the arrow keys.</li></ul>
      <p><b>Variants</b>: <b>Two balls</b> (two balls in play at once), <b>Shrinking</b> (each bat gets a little smaller with every hit, until the next point) and <b>Fast</b> (the ball starts hard and speeds up faster).</p>
      <p>In the <b>levels</b> you play shorter games (also won by 2) against a computer that keeps getting better. The fewer points it scores, the more stars.</p>`, `<p>Sla de bal langs je tegenstander. Een game gaat tot ${GOAL} punten, maar je moet met 2 punten verschil winnen: bij ${GOAL - 1}-${GOAL - 1} speel je door tot iemand 2 punten voorstaat. De opslag wisselt na elke 2 punten, en vanaf ${GOAL - 1}-${GOAL - 1} na elk punt.</p>
      <ul><li>Waar de bal je batje raakt, bepaalt de hoek. De bal gaat steeds iets sneller.</li><li>Alleen: sleep over het veld, of gebruik W/S of de pijltjes.</li><li>Samen: de linkerspeler gebruikt de linkerhelft van het scherm of W/S, de rechterspeler de rechterhelft of de pijltjes.</li></ul>
      <p><b>Varianten</b>: <b>Twee ballen</b> (twee ballen tegelijk in het spel), <b>Krimpend</b> (elk batje wordt bij iedere slag iets kleiner, tot het volgende punt) en <b>Snel</b> (de bal start hard en versnelt sneller).</p>
      <p>In de <b>levels</b> speel je kortere games (ook met 2 punten verschil) tegen een computer die steeds beter wordt. Hoe minder punten hij maakt, hoe meer sterren.</p>`),
    css,
    tune: TUNE,
    levels: {
      count: 50,
      get: ttLevel,
      endless: (k, n) => ttLevel(n, k),
      worlds: [[T('Attic', 'Zolder'), 1, 'attic'], [T('Community Centre', 'Buurthuis'), 11, 'hall'], [T('Club Championship', 'Clubkampioenschap'), 21, 'club'], [T('Regional', 'Regio'), 31, 'region'], [T('National', 'Nationaal'), 41, 'arena']],
    },
    achievements: [
      { id: 'shutout', name: T('Clean Sheet', 'Brilstand'), desc: T('Win without the computer scoring a single point.', 'Win zonder dat de computer één punt maakt.'), icon: 'crown', test: (e) => e.mode !== 'local' && e.win && e.data && e.data.opp === 0 },
      { id: 'rally20', name: T('Endless Rally', 'Eindeloze rally'), desc: T('Play a rally of 20 hits.', 'Speel een rally van 20 slagen.'), icon: 'restart', test: (e) => e.data && e.data.longest >= 20 },
      { id: 'hard', name: 'Topspin', desc: T('Beat the computer on Hard.', 'Versla de computer op Moeilijk.'), icon: 'trophy', test: (e) => e.mode !== 'local' && e.mode !== 'level' && e.win && e.options && e.options.ai === 'hard' },
      { id: 'twoballs', name: T('Juggler', 'Jongleur'), desc: T('Win a game with two balls.', 'Win een potje met twee ballen.'), icon: 'starFill', test: (e) => e.mode !== 'local' && e.win && e.options && e.options.var === 'two' },
      { id: 'shrink', name: T('Small but Brave', 'Klein maar dapper'), desc: T('Win a game with shrinking bats.', 'Win een potje met krimpende batjes.'), icon: 'medal', test: (e) => e.mode !== 'local' && e.win && e.options && e.options.var === 'shrink' },
      { id: 'comeback', name: 'Comeback', desc: T('Win after being 4 points behind.', 'Win na een achterstand van 4 punten.'), icon: 'flame', test: (e) => e.mode !== 'local' && e.win && e.data && e.data.maxBehind >= 4 },
      { id: 'fast', name: T('Quick Hands', 'Snelle handen'), desc: T('Win a game with the fast ball on Hard.', 'Win een potje met de snelle bal op Moeilijk.'), icon: 'bolt', test: (e) => e.mode !== 'local' && e.mode !== 'level' && e.win && e.options && e.options.var === 'fast' && e.options.ai === 'hard' },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      const local = ctx.mode === 'local' && ctx.players && ctx.players.length >= 2;
      const inLevel = ctx.mode === 'level';
      const opt = (k, d) => (ctx.locked && !(k in ctx.session.options) ? d : ctx.option(k, d));
      let ai = null;
      if (inLevel) ai = { speed: opt('aiSpeed', 320), err: opt('aiErr', 24), react: opt('aiReact', 0.75) };
      else if (!local) { const lvl = ctx.option('ai', 'normal'); ai = AI[lvl] || AI.normal; }
      const variant = opt('var', 'classic');
      const two = variant === 'two', shrinking = variant === 'shrink', fastBall = variant === 'fast';
      const GOAL_N = inLevel ? opt('goal', GOAL) : ctx.tune('goal');
      const names = local ? [ctx.players[0], ctx.players[1]] : [{ name: T('You', 'Jij') }, { name: 'Computer' }];

      const bar = ctx.bar([{ key: 'a', label: names[0].name, value: 0, hl: true }, { key: 'b', label: names[1].name, value: 0 }, { key: 'g', label: T('Target', 'Doel'), value: GOAL_N }]);
      root.appendChild(bar);
      if (!inLevel) {
        const segs = [];
        if (!local) segs.push(ctx.optionSeg('ai', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal'));
        if (!ctx.locked || 'var' in ctx.session.options) segs.push(ctx.optionSeg('var', [['classic', T('Classic', 'Klassiek')], ['two', T('Two balls', 'Twee ballen')], ['shrink', T('Shrinking', 'Krimpend')], ['fast', T('Fast', 'Snel')]], 'classic'));
        root.appendChild(h('div', { class: 'g-row tt-opts' }, segs));
      }
      const { wrap, cv, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('tt-wrap');
      const touch = matchMedia('(pointer: coarse)').matches;
      root.appendChild(h('div', { class: 'tt-hint' }, local ? (touch ? T('Each player drags on their own half', 'Ieder sleept op de eigen helft') : T('Left W/S · right arrow keys', 'Links W/S · rechts pijltjes')) : touch ? T('Drag to move your bat', 'Sleep om je batje te bewegen') : T('W/S, arrow keys or mouse', 'W/S, pijltjes of muis')));

      let pal = null, palTheme = null;
      const colors = () => {
        const t = document.documentElement.dataset.theme;
        if (t !== palTheme) {
          palTheme = t;
          pal = { ink: ctx.css('--ill-ink'), red: ctx.css('--p-red'), blue: ctx.css('--p-blue'), navy: ctx.css('--p-navy'), wood: ctx.css('--p-wood'), woodD: ctx.css('--p-wood-d'), orange: ctx.css('--p-orange'), yellow: ctx.css('--p-yellow'), paper: ctx.css('--p-paper'), font: ctx.css('--font') };
        }
        return pal;
      };
      const pcol = (i, P) => (local && names[i].color) || (i === 0 ? P.red : P.yellow);

      const pads = [{ y: H / 2, ph: PH, target: null, up: false, down: false }, { y: H / 2, ph: PH, target: null, up: false, down: false }];
      const score = [0, 0];
      // who served first; the serve switches every 2 points, and every point once both have GOAL_N - 1 (deuce)
      const firstServer = ctx.rand(2);
      let balls = [], serveT = 0.9, serveTo = 1 - firstServer, state = 'ready', hits = 0, longest = 0, aiOff = 0, flash = [0, 0], maxBehind = 0;
      // read where they are used, so the Sandbox sliders apply at once (the fast ball keeps its 3% extra speed-up)
      const START = () => (fastBall ? 400 : 290) * ctx.tune('speed'), ACC = () => (fastBall ? 1.08 : 1.05) + (ctx.tune('acc') - 5) / 100, MAXV = () => (fastBall ? 860 : 760) * ctx.tune('speed');
      const batH = () => ctx.tune('bat');

      function serve() {
        serveTo = 1 - server(firstServer, score[0], score[1], GOAL_N);
        // one ball: it starts on the server's side; two balls: from the middle, one to each side
        const x0 = two ? W / 2 : serveTo === 1 ? W * 0.2 : W * 0.8;
        balls = (two ? [H / 2 - 50, H / 2 + 50] : [H / 2]).map((y) => ({ x: x0, y, vx: 0, vy: 0 }));
        serveT = 0.9; hits = 0;
        pads[0].ph = pads[1].ph = batH();
      }
      function launch() {
        balls.forEach((b, k) => {
          const a = (ctx.rng.next() - 0.5) * 0.8, s = START();
          const dir = (serveTo === 0 ? -1 : 1) * (k === 1 ? -1 : 1);
          b.vx = Math.cos(a) * s * dir;
          b.vy = Math.sin(a) * s;
        });
      }

      /* ---------- overlay ---------- */
      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(T('Tap to start', 'Tik om te starten'), local ? T(names[0].name + ' left, ' + names[1].name + ' right', names[0].name + ' links, ' + names[1].name + ' rechts') : T('Game to ' + GOAL_N + ' points, win by 2', 'Game tot ' + GOAL_N + ' punten, winnen met 2 verschil'));
      ctx.on(ov, 'pointerup', (e) => { e.stopPropagation(); start(); });
      function start() { if (state === 'ready' || state === 'paused') { state = 'play'; ov.remove(); ctx.sfx.tap(); } }
      function pause() { if (state === 'play') { state = 'paused'; showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); } }
      ctx.on(document, 'visibilitychange', () => { if (document.hidden) pause(); });
      ctx.on(window, 'blur', pause);

      /* ---------- input ---------- */
      const owner = new Map();
      const sideOf = (e) => (local ? (pt(e).x < W / 2 ? 0 : 1) : 0);
      ctx.on(cv, 'pointerdown', (e) => { const s = sideOf(e); owner.set(e.pointerId, s); pads[s].target = pt(e).y; try { cv.setPointerCapture(e.pointerId); } catch (_) {} });
      ctx.on(cv, 'pointermove', (e) => {
        if (owner.has(e.pointerId)) pads[owner.get(e.pointerId)].target = pt(e).y;
        else if (!local && e.pointerType === 'mouse') pads[0].target = pt(e).y;
      });
      const release = (e) => owner.delete(e.pointerId);
      ctx.on(cv, 'pointerup', release);
      ctx.on(cv, 'pointercancel', release);
      const keymap = (k) => {
        if (k === 'w' || k === 'W') return [0, 'up'];
        if (k === 's' || k === 'S') return [0, 'down'];
        if (k === 'ArrowUp') return [local ? 1 : 0, 'up'];
        if (k === 'ArrowDown') return [local ? 1 : 0, 'down'];
        return null;
      };
      ctx.keys((e) => {
        if (e.key === ' ') { e.preventDefault(); if (state === 'play') pause(); else start(); return; }
        const m = keymap(e.key);
        if (m) { e.preventDefault(); pads[m[0]][m[1]] = true; pads[m[0]].target = null; if (state === 'ready') start(); }
      });
      ctx.on(window, 'keyup', (e) => { const m = keymap(e.key); if (m) pads[m[0]][m[1]] = false; });

      /* ---------- game ---------- */
      const clampPad = (y, p) => Math.max(p.ph / 2 + 4, Math.min(H - p.ph / 2 - 4, y));
      function movePad(p, dt) {
        if (p.target != null) p.y += (p.target - p.y) * Math.min(1, dt * 22);
        if (p.up) p.y -= 430 * dt;
        if (p.down) p.y += 430 * dt;
        p.y = clampPad(p.y, p);
      }
      // the ball that reaches the computer first
      function threat() {
        let best = null, bt = Infinity;
        for (const b of balls) if (b.vx > 0) { const t = (W - MARGIN - PW - b.x) / b.vx; if (t < bt) { bt = t; best = b; } }
        return best;
      }
      function predictY(ball) {
        // where the ball arrives at the right side (with bounces)
        if (!ball || ball.vx <= 0) return H / 2;
        const t = (W - MARGIN - PW - ball.x) / ball.vx;
        let y = ball.y + ball.vy * t;
        const span = H - 2 * R;
        y = ((y - R) % (2 * span) + 2 * span) % (2 * span);
        return (y > span ? 2 * span - y : y) + R;
      }
      function aiMove(dt) {
        const p = pads[1];
        let goal = H / 2;
        const ball = threat();
        if (ball) goal = ball.y + (predictY(ball) - ball.y) * ai.react + aiOff;
        const d = goal - p.y, m = ai.speed * ctx.tune('aiSpeed') * dt;
        p.y = clampPad(p.y + Math.max(-m, Math.min(m, d)), p);
      }
      function paddleHit(i, ball) {
        const p = pads[i], dir = i === 0 ? 1 : -1;
        const off = Math.max(-1, Math.min(1, (ball.y - p.y) / (p.ph / 2 + R)));
        const s = Math.min(Math.hypot(ball.vx, ball.vy) * ACC() + 6, MAXV()), a = off * 0.95;
        ball.vx = Math.cos(a) * s * dir; ball.vy = Math.sin(a) * s;
        if (shrinking) p.ph = Math.max(Math.min(30, batH()), p.ph - 4);
        hits++; longest = Math.max(longest, hits); flash[i] = 1;
        // a very long rally wears the computer down: from 30 hits on its mistakes grow by the standard amount
        // every 30 hits, so a rally always ends, even with no mistakes set and no speed-up
        aiOff = ai ? (ctx.rng.next() - 0.5) * 2 * ai.err * Math.max(ctx.tune('aiErr'), Math.max(0, hits - 30) / 30) : 0;
        ctx.tone(i === 0 ? 520 : 440, 0.05, 'sine', 0.05);
      }
      function point(winner) {
        score[winner]++;
        maxBehind = Math.max(maxBehind, score[1] - score[0]);
        bar.set(winner === 0 ? 'a' : 'b', score[winner]);
        if (!local) (winner === 0 ? ctx.sfx.good : ctx.sfx.bad)(); else ctx.sfx.good();
        ctx.vibrate(12);
        if (won(score[winner], score[1 - winner], GOAL_N)) return end(winner);
        serve();
      }
      function end(winner) {
        state = 'over';
        balls.forEach((b) => (b.vx = b.vy = 0));
        const data = { opp: score[1], longest, maxBehind };
        const stats = [[names[0].name, score[0]], [names[1].name, score[1]], [T('Longest rally', 'Langste rally'), longest]];
        ctx.timeout(() => {
          if (local) return ctx.finish({ win: true, winner, ranking: [winner, 1 - winner], points: score.slice(), title: T(names[winner].name + ' wins', names[winner].name + ' wint'), text: T(score[0] + ' to ' + score[1] + '.', score[0] + ' tegen ' + score[1] + '.'), stats, data });
          const win = winner === 0;
          if (win && !inLevel) ctx.setStat('wins', ctx.stat('wins', 0) + 1);
          ctx.finish({ win, score: score[0] - score[1], data, title: win ? T('You won', 'Gewonnen') : T('You lost', 'Verloren'), text: T(score[0] + ' to ' + score[1] + (win ? '. Well played.' : '. Give it another go.'), score[0] + ' tegen ' + score[1] + (win ? '. Mooi gespeeld.' : '. Probeer het nog eens.')), stats });
        }, 600);
      }
      function update(dt) {
        // a new bat size applies at once (with shrinking bats it applies from the next serve)
        if (!shrinking) pads[0].ph = pads[1].ph = batH();
        movePad(pads[0], dt);
        if (local) movePad(pads[1], dt); else aiMove(dt);
        if (serveT > 0) { serveT -= dt; if (serveT <= 0) launch(); return; }
        for (const ball of balls) {
          const n = Math.max(1, Math.ceil((Math.hypot(ball.vx, ball.vy) * dt) / 3)), sdt = dt / n;
          for (let k = 0; k < n; k++) {
            ball.x += ball.vx * sdt; ball.y += ball.vy * sdt;
            if (ball.y < R) { ball.y = R; ball.vy = Math.abs(ball.vy); }
            if (ball.y > H - R) { ball.y = H - R; ball.vy = -Math.abs(ball.vy); }
            const lx = MARGIN + PW, rx = W - MARGIN - PW;
            if (ball.vx < 0 && ball.x - R <= lx && ball.x - R >= MARGIN - 4 && Math.abs(ball.y - pads[0].y) <= pads[0].ph / 2 + R) { ball.x = lx + R; paddleHit(0, ball); }
            if (ball.vx > 0 && ball.x + R >= rx && ball.x + R <= W - MARGIN + 4 && Math.abs(ball.y - pads[1].y) <= pads[1].ph / 2 + R) { ball.x = rx - R; paddleHit(1, ball); }
            if (ball.x < -R * 2) return point(1);
            if (ball.x > W + R * 2) return point(0);
          }
        }
      }
      serve();

      ctx.loop((dt) => {
        if (document.querySelector('.modal-bg')) pause(); // the help or the settings are open (touch has no pause key)
        if (state === 'play') update(dt);
        flash[0] = Math.max(0, flash[0] - dt * 5); flash[1] = Math.max(0, flash[1] - dt * 5);
        draw();
      });

      const rr = (x, y, w, hh, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, hh, r) : g.rect(x, y, w, hh); };
      const TABLE = '#2F6CB0', TABLE_D = '#2C66A6';
      function drawBat(i, P) {
        const p = pads[i], left = i === 0, x = left ? MARGIN : W - MARGIN - PW, fl = flash[i], PH = p.ph;
        const top = p.y - PH / 2, bw = PW + 5 + fl * 2, bx = left ? x - 2 - fl : x - 3 - fl;
        // handle sticks out
        const hx = left ? bx - 15 : bx + bw - 1, hy = p.y - 6;
        g.fillStyle = 'rgba(0, 0, 0, .28)'; rr(bx + 2, top + 4, bw, PH, bw / 2); g.fill(); rr(hx + 2, hy + 3, 16, 12, 4); g.fill();
        g.fillStyle = P.wood; rr(hx, hy, 16, 12, 4); g.fill();
        g.fillStyle = P.woodD; g.fillRect(hx + (left ? 2 : 6), hy + 3, 8, 1.5); g.fillRect(hx + (left ? 2 : 6), hy + 7.5, 8, 1.5);
        g.strokeStyle = P.ink; g.lineWidth = 1.8; rr(hx, hy, 16, 12, 4); g.stroke();
        // blade with rubber in the player colour
        g.fillStyle = pcol(i, P); rr(bx, top, bw, PH, bw / 2); g.fill();
        g.fillStyle = 'rgba(255, 255, 255, .4)'; rr(bx + 3, top + 6, 3, PH * 0.38, 1.5); g.fill();
        g.strokeStyle = P.ink; g.lineWidth = 2; rr(bx, top, bw, PH, bw / 2); g.stroke();
      }
      function draw() {
        const P = colors();
        g.fillStyle = TABLE; g.fillRect(0, 0, W, H);
        // subtle board strips
        g.fillStyle = TABLE_D;
        for (let y = 0; y < H; y += 60) g.fillRect(0, y, W, 30);
        // white lines
        g.strokeStyle = 'rgba(255, 255, 255, .92)'; g.lineWidth = 4; g.strokeRect(6, 6, W - 12, H - 12);
        g.lineWidth = 2; g.beginPath(); g.moveTo(6, H / 2); g.lineTo(W - 6, H / 2); g.stroke();
        // score on the table
        g.fillStyle = 'rgba(255, 255, 255, .16)'; g.font = '800 104px ' + P.font; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(score[0], W / 4, H / 2 + 6); g.fillText(score[1], (W * 3) / 4, H / 2 + 6);
        // who serves: a small ball under that player's score
        if (state !== 'over') { g.fillStyle = 'rgba(255, 255, 255, .5)'; g.beginPath(); g.arc(serveTo === 1 ? W / 4 : (W * 3) / 4, H / 2 + 72, 6, 0, Math.PI * 2); g.fill(); }
        // net with posts
        const nx = W / 2;
        g.fillStyle = 'rgba(0, 0, 0, .25)'; g.fillRect(nx - 1, 0, 8, H);
        g.fillStyle = 'rgba(255, 255, 255, .85)'; g.fillRect(nx - 4, 0, 8, H);
        g.strokeStyle = 'rgba(35, 31, 42, .45)'; g.lineWidth = 1;
        g.beginPath(); for (let y = 0; y < H; y += 5) { g.moveTo(nx - 4, y); g.lineTo(nx + 4, y + 4); } g.stroke();
        g.strokeStyle = P.ink; g.lineWidth = 1.6; g.strokeRect(nx - 4, -2, 8, H + 4);
        for (const py of [0, H]) { g.fillStyle = P.navy; rr(nx - 7, py - 7, 14, 14, 3); g.fill(); g.strokeStyle = P.ink; g.lineWidth = 1.8; g.stroke(); }
        // paddles
        drawBat(0, P); drawBat(1, P);
        // ball with shadow
        for (const ball of balls) {
          const blink = serveT > 0 && Math.floor(serveT * 6) % 2 === 0 && state === 'play';
          g.globalAlpha = blink ? 0.35 : 1;
          g.fillStyle = 'rgba(0, 0, 0, .3)'; g.beginPath(); g.ellipse(ball.x + 3, ball.y + 5, R, R * 0.8, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = P.orange; g.beginPath(); g.arc(ball.x, ball.y, R, 0, Math.PI * 2); g.fill();
          g.strokeStyle = P.ink; g.lineWidth = 1.6; g.stroke();
          g.fillStyle = 'rgba(255, 255, 255, .75)'; g.beginPath(); g.arc(ball.x - 2, ball.y - 2, 1.8, 0, Math.PI * 2); g.fill();
          g.globalAlpha = 1;
        }
      }
    },
  });
})();
