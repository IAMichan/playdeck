/* Crossroads: a busy junction seen from above. Cars, buses and bikes come in from up to four roads and drive straight
   across. Every road has a traffic light: tap the road (or its light) to switch it between go and stop. Two vehicles that
   meet in the middle crash and the round is over; a driver who waits too long at a red light loses patience and goes
   anyway. Get the vehicles through: in the levels a set number, in the free game as many as you can, with rush-hour
   waves. Vehicles come from ctx.rng on the play clock, so daily challenges, duels and levels get the same traffic. */
(function (App) {
  'use strict';
  const T = App.T;
  const css = `
  .xr-wrap { max-width: min(420px, calc((100vh - 240px) * 360 / 480 + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px; background: var(--p-wood); box-shadow: 0 4px 0 var(--xr-sh); --xr-sh: var(--ill-shadow); cursor: pointer; user-select: none; -webkit-user-select: none; touch-action: manipulation; }
  [data-theme="dark"] .xr-wrap { --xr-sh: rgba(0, 0, 0, .6); }
  .xr-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .xr-wrap .overlay { inset: 8px; border-radius: 10px; background: rgba(35, 31, 42, .28); backdrop-filter: none; }
  .xr-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; max-width: 260px; }
  .xr-wrap .overlay p { color: #5b5560; }
  .xr-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;
  const W = 360, H = 480, CX = 180, CY = 240, RH = 28; // RH: half the width of a road (two lanes of 28)
  const INK = '#231F2A';
  const ACC = 150, DEC = 620; // px/s²: speeding up, braking
  /* The four roads in: where a vehicle starts (off screen) and which way it drives. Traffic keeps to the right. */
  const AP = {
    w: { dx: 1, dy: 0, ox: -70, oy: CY + 14 },
    e: { dx: -1, dy: 0, ox: W + 70, oy: CY - 14 },
    n: { dx: 0, dy: 1, ox: CX - 14, oy: -70 },
    s: { dx: 0, dy: -1, ox: CX + 14, oy: H + 70 },
  };
  const KEYS = ['w', 'n', 'e', 's'];
  for (const k of KEYS) {
    const a = AP[k];
    a.hor = a.dx !== 0;
    // distance from the start to the edge of the junction, and from the start to beyond the far side of the screen
    const edge = a.hor ? (CX - RH * a.dx - a.ox) * a.dx : (CY - RH * a.dy - a.oy) * a.dy;
    a.stop = edge - 16; // the stop line, before the zebra crossing
    a.end = a.hor ? ((a.dx > 0 ? W + 70 : -70) - a.ox) * a.dx : ((a.dy > 0 ? H + 70 : -70) - a.oy) * a.dy;
    a.ang = Math.atan2(a.dy, a.dx);
    // the traffic light: on the kerb to the right of the lane, at the stop line
    a.lx = a.hor ? CX - (RH + 15) * a.dx : CX - (RH + 13) * a.dy;
    a.ly = a.hor ? CY + (RH + 13) * a.dx : CY - (RH + 15) * a.dy;
  }
  const TYPES = {
    car: { len: 30, wid: 17, v: 76 },
    bus: { len: 52, wid: 21, v: 54 },
    bike: { len: 18, wid: 9, v: 50 },
  };
  const CAR_COLORS = ['#D6453D', '#3A78C9', '#EE8E33', '#7B5CC8', '#2E9C9A', '#E0679A', '#FBF6EA'];
  const DIFF = { easy: { iv: 2.3, v: 0.9 }, normal: { iv: 1.85, v: 1 }, hard: { iv: 1.5, v: 1.12 } };

  const pct = (v) => `${Math.round(v * 100)}%`;
  const TUNE = [
    { key: 'speed', name: T('Traffic speed', 'Snelheid verkeer'), min: 0.6, max: 1.6, step: 0.05, def: 1, fmt: pct },
    { key: 'rate', name: T('Busy roads', 'Drukte'), desc: T('How often a new vehicle arrives.', 'Hoe vaak er een nieuw voertuig aankomt.'), min: 0.5, max: 1.8, step: 0.05, def: 1, fmt: pct },
    { key: 'patience', name: T('Patience', 'Geduld'), desc: T('How long a driver waits at a red light before going anyway.', 'Hoe lang een bestuurder voor rood wacht voordat hij toch gaat.'), min: 3, max: 15, step: 0.5, def: 7, fmt: (v) => `${v} s` },
    { key: 'buses', name: T('Buses', 'Bussen'), min: 0, max: 0.5, step: 0.05, def: 0.15, fmt: pct },
    { key: 'bikes', name: T('Bikes', 'Fietsen'), min: 0, max: 0.6, step: 0.05, def: 0.2, fmt: pct },
  ];

  /* ---------- levels: three worlds of ten, then endless ----------
     options: ap (which roads have traffic), iv (seconds between vehicles), v (speed), bus (0/1), rush (0/1), goal. */
  function xrLevel(n, k) {
    let o;
    if (k) {
      const G = App.levels;
      o = { ap: 'wnes', iv: +G.grow(k, 1.3, 0.95, 30).toFixed(2), v: +G.grow(k, 1.18, 1.45, 30).toFixed(2), bus: 1, rush: G.cycle(k, [1, 0, 1]), goal: Math.round(G.grow(k, 40, 90, 30)) };
    } else {
      const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
      if (w === 0) o = { ap: i < 4 ? 'wn' : i < 7 ? 'wne' : 'wnes', iv: +(2.5 - i * 0.07).toFixed(2), v: 1, bus: 0, rush: 0, goal: 8 + i * 2 };
      else if (w === 1) o = { ap: 'wnes', iv: +(1.95 - i * 0.04).toFixed(2), v: +(1.04 + i * 0.01).toFixed(2), bus: 1, rush: 0, goal: 20 + i * 2 };
      else o = { ap: 'wnes', iv: +(1.6 - i * 0.03).toFixed(2), v: +(1.12 + i * 0.012).toFixed(2), bus: 1, rush: 1, goal: 28 + i * 2 };
    }
    return {
      options: o,
      goal: T(`Get ${o.goal} vehicles across`, `Laat ${o.goal} voertuigen oversteken`),
      stars: (r) => (!r.win ? 0 : r.data && r.data.honks === 0 ? 3 : r.data && r.data.honks <= 2 ? 2 : 1),
      starsText: T('Stars: 3★ if no driver loses patience · 2★ at most two', 'Sterren: 3★ als geen bestuurder zijn geduld verliest · 2★ hooguit twee'),
    };
  }

  /* ---------- drawing ---------- */
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  function drawTree(g, x, y, r) {
    g.fillStyle = 'rgba(35, 31, 42, .2)'; g.beginPath(); g.ellipse(x + 3, y + 4, r, r * 0.8, 0, 0, 7); g.fill();
    g.fillStyle = '#4E9F5E'; g.strokeStyle = INK; g.lineWidth = 2;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, .22)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, 7); g.fill();
  }
  function drawHouse(g, x, y, w, h, roof) {
    g.fillStyle = 'rgba(35, 31, 42, .22)'; g.fillRect(x + 4, y + 5, w, h);
    g.fillStyle = roof; g.strokeStyle = INK; g.lineWidth = 2;
    rr(g, x, y, w, h, 3); g.fill(); g.stroke();
    // the roof seen from above: a ridge and two slopes
    g.fillStyle = 'rgba(0, 0, 0, .14)';
    if (w >= h) { g.fillRect(x + 1, y + h / 2, w - 2, h / 2 - 1); g.beginPath(); g.moveTo(x + 2, y + h / 2); g.lineTo(x + w - 2, y + h / 2); g.stroke(); }
    else { g.fillRect(x + w / 2, y + 1, w / 2 - 1, h - 2); g.beginPath(); g.moveTo(x + w / 2, y + 2); g.lineTo(x + w / 2, y + h - 2); g.stroke(); }
    g.fillStyle = '#A8A39B'; rr(g, x + w * 0.68, y + h * 0.15, 7, 7, 1); g.fill(); g.stroke();
  }
  /** A vehicle in its own frame: the front points along +x. */
  function drawVehicle(g, v) {
    const ty = TYPES[v.type], L = ty.len, Wd = ty.wid;
    g.lineWidth = 2; g.strokeStyle = INK;
    if (v.type === 'bike') {
      g.fillStyle = 'rgba(35, 31, 42, .25)'; g.beginPath(); g.ellipse(-L / 2 + 2, 3, L / 2, 4, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(L / 2, 0); g.lineWidth = 3; g.stroke();
      g.lineWidth = 2;
      g.fillStyle = v.col; g.beginPath(); g.ellipse(-L / 2 + 1, 0, 4, 6.5, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#F6D35B'; g.beginPath(); g.arc(-L / 2 + 3, 0, 3.6, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(L / 2 - 4, -5); g.lineTo(L / 2 - 4, 5); g.stroke();
      return;
    }
    g.fillStyle = 'rgba(35, 31, 42, .25)'; rr(g, -L + 3, -Wd / 2 + 3, L, Wd, 5); g.fill();
    g.fillStyle = v.col; rr(g, -L, -Wd / 2, L, Wd, v.type === 'bus' ? 4 : 6); g.fill(); g.stroke();
    if (v.type === 'bus') {
      g.fillStyle = '#BFE3F2';
      for (let x = -L + 7; x < -8; x += 9) { g.fillRect(x, -Wd / 2 + 2, 6, 3); g.fillRect(x, Wd / 2 - 5, 6, 3); }
      rr(g, -6, -Wd / 2 + 3, 4, Wd - 6, 1); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255, 255, 255, .35)'; g.fillRect(-L + 6, -2, L - 16, 4);
    } else {
      g.fillStyle = '#2F3A4E'; rr(g, -11, -Wd / 2 + 2.5, 6, Wd - 5, 2); g.fill();
      g.fillStyle = 'rgba(255, 255, 255, .3)'; rr(g, -L + 8, -Wd / 2 + 3, 12, Wd - 6, 2); g.fill();
      g.fillStyle = '#2F3A4E'; rr(g, -L + 3, -Wd / 2 + 3, 3, Wd - 6, 1); g.fill();
    }
    g.fillStyle = '#FBE9A6'; g.fillRect(-2.5, -Wd / 2 + 1.5, 2, 3); g.fillRect(-2.5, Wd / 2 - 4.5, 2, 3);
  }
  /** The light of one road: a stop sign (a bar across a red disc) or a go arrow on a green disc. */
  function drawLight(g, a, go, blink) {
    const x = a.lx, y = a.ly;
    g.fillStyle = 'rgba(35, 31, 42, .25)'; rr(g, x - 11 + 2, y - 11 + 3, 22, 22, 6); g.fill();
    g.fillStyle = '#3B3542'; g.strokeStyle = INK; g.lineWidth = 2; rr(g, x - 11, y - 11, 22, 22, 6); g.fill(); g.stroke();
    g.fillStyle = go ? '#4E9F5E' : blink ? '#F07A72' : '#D6453D';
    g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.lineWidth = 1.5; g.stroke();
    g.strokeStyle = '#FFFFFF'; g.lineWidth = 2.4; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath();
    if (go) { // an arrow the way the traffic drives
      g.moveTo(x - a.dx * 4.5, y - a.dy * 4.5); g.lineTo(x + a.dx * 4.5, y + a.dy * 4.5);
      g.moveTo(x + a.dx * 4.5 - a.dx * 3.5 - a.dy * 3.5, y + a.dy * 4.5 - a.dy * 3.5 - a.dx * 3.5);
      g.lineTo(x + a.dx * 4.5, y + a.dy * 4.5);
      g.lineTo(x + a.dx * 4.5 - a.dx * 3.5 + a.dy * 3.5, y + a.dy * 4.5 - a.dy * 3.5 + a.dx * 3.5);
    } else { g.moveTo(x - 4.5, y); g.lineTo(x + 4.5, y); }
    g.stroke();
    g.lineCap = 'butt';
  }

  App.register({
    id: 'crossroads',
    name: T('Crossroads', 'Kruispunt'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Switch the traffic lights at a busy junction and get every car, bus and bike across without a crash.', 'Zet de stoplichten op een druk kruispunt om en laat elke auto, bus en fiets oversteken zonder botsing.'),
    tags: 'traffic lights junction crossroads cars bus bike rush hour verkeer stoplicht kruispunt auto fiets spits',
    icon: '<path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6"/><rect x="10.5" y="10" width="3" height="4" rx="1"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="42" rx="12" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<rect x="21.5" y="31" width="5" height="11" fill="#3B3542" stroke="#231F2A" stroke-width="2"/>' +
      '<rect x="14" y="8.5" width="20" height="27" rx="6" fill="#2A2531" stroke="#231F2A" stroke-width="2"/>' +
      '<rect x="14" y="6" width="20" height="27" rx="6" fill="#4A4352" stroke="#231F2A" stroke-width="2"/>' +
      '<circle cx="24" cy="13.5" r="5" fill="#D6453D" stroke="#231F2A" stroke-width="2"/><path d="M21.4 13.5h5.2" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="24" cy="25.5" r="5" fill="#6CC27D" stroke="#231F2A" stroke-width="2"/><path d="M24 28v-5M21.8 25l2.2-2.2 2.2 2.2" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M17 10.5a3 3 0 0 1 3-2.5" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.6" stroke-linecap="round"/>',
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (s) => { const v = s.get('best:score', null); return v ? T(`${v} across`, `${v} overgestoken`) : null; },
    controls: [
      { keys: ['Arrows', 'WASD'], pad: 'dpad', touch: T('Tap a road or its light', 'Tik op een weg of zijn stoplicht'), do: T('Switch the light of the road on that side', 'Het stoplicht van de weg aan die kant omzetten') },
      { keys: 'Space', pad: 'A', touch: T('Tap to start or continue', 'Tik om te starten of verder te gaan'), do: T('Start or pause', 'Starten of pauze') },
    ],
    help: T(`<p>You run the traffic lights at a busy junction. Cars, buses and bikes drive straight across, and two of them meeting in the middle is a crash: the round is over.</p>
      <ul><li>Tap a road (or its light) to switch its light. A <b>red disc with a bar</b> means stop, a <b>green disc with an arrow</b> means go. You can also use the arrow keys: left switches the road on the left, and so on.</li>
      <li>Vehicles stop at the line before a red light. A vehicle that is already on the crossing drives on.</li>
      <li>Drivers don't wait forever: the little clock fills up, and when it is full the driver honks and goes anyway, red or not.</li>
      <li>Buses are long and slow, bikes are small and slow, cars are quick.</li>
      <li>Every vehicle that gets across is a point. Now and then it is <b>rush hour</b>: a wave of extra traffic.</li></ul>
      <p>In the <b>levels</b> you get a set number of vehicles across. Three stars if no driver loses patience.</p>`,
    `<p>Jij bedient de stoplichten op een druk kruispunt. Auto’s, bussen en fietsen rijden rechtdoor, en als er twee elkaar in het midden tegenkomen, botsen ze: de ronde is voorbij.</p>
      <ul><li>Tik op een weg (of zijn stoplicht) om het licht om te zetten. Een <b>rode schijf met een streep</b> betekent stoppen, een <b>groene schijf met een pijl</b> betekent rijden. Met de pijltjestoetsen kan het ook: links zet de weg links om, enzovoort.</li>
      <li>Voertuigen stoppen bij de streep voor een rood licht. Wie al op het kruispunt rijdt, rijdt door.</li>
      <li>Bestuurders wachten niet eeuwig: het klokje loopt vol, en dan toetert de bestuurder en gaat toch, rood of niet.</li>
      <li>Bussen zijn lang en traag, fietsen klein en traag, auto’s snel.</li>
      <li>Elk voertuig dat oversteekt is een punt. Af en toe is het <b>spits</b>: een golf extra verkeer.</li></ul>
      <p>In de <b>levels</b> laat je een vast aantal voertuigen oversteken. Drie sterren als geen bestuurder zijn geduld verliest.</p>`),
    css,
    tune: TUNE,
    levels: {
      count: 30,
      get: (n) => xrLevel(n),
      endless: (k, n) => xrLevel(n, k),
      worlds: [[T('Quiet Village', 'Stil dorp'), 1], [T('Town Centre', 'Centrum'), 11], [T('Rush Hour', 'Spitsuur'), 21]],
    },
    achievements: [
      { id: 'x50', name: T('Traffic Warden', 'Verkeersregelaar'), desc: T('Get 50 vehicles across in one game.', 'Laat 50 voertuigen oversteken in één potje.'), icon: 'flag', test: (e) => e.mode !== 'level' && e.score >= 50 },
      { id: 'x120', name: T('Gridlock Buster', 'Filebreker'), desc: T('Get 120 vehicles across in one game.', 'Laat 120 voertuigen oversteken in één potje.'), icon: 'trophy', test: (e) => e.mode !== 'level' && e.score >= 120 },
      { id: 'calm', name: T('Nobody Honked', 'Niemand toeterde'), desc: T('Get 40 vehicles across without a single honk.', 'Laat 40 voertuigen oversteken zonder één keer getoeter.'), icon: 'starFill', test: (e) => e.score >= 40 && e.data && e.data.honks === 0 },
      { id: 'rush', name: T('Rush Hour Hero', 'Held van de spits'), desc: T('Get through three rush hours in one game.', 'Kom door drie spitsuren in één potje.'), icon: 'bolt', test: (e) => e.data && e.data.rushes >= 3 },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const diff = lvl ? 'normal' : ctx.option('diff', 'normal');
      const D = DIFF[diff] || DIFF.normal;
      const LV = lvl ? Object.assign({ ap: 'wnes', iv: 1.9, v: 1, bus: 1, rush: 0, goal: 20 }, ctx.session.options || {}) : null;
      const goal = LV ? LV.goal : 0;
      const roads = LV ? KEYS.filter((k) => LV.ap.includes(k)) : KEYS.slice();
      const busOn = LV ? !!LV.bus : true, rushOn = LV ? !!LV.rush : true;
      const best = lvl ? 0 : ctx.best('score') || 0;
      const calm = App.reducedMotion();

      const bar = ctx.bar([
        { key: 's', label: 'Score', value: 0, hl: true },
        { key: 'k', label: T('Honks', 'Getoeter'), value: 0 },
        lvl ? { key: 'g', label: T('To go', 'Te gaan'), value: goal } : { key: 'b', label: T('Best', 'Record'), value: best || '–' },
      ]);
      root.appendChild(bar);
      if (!lvl && (!ctx.locked || 'diff' in ctx.session.options)) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('diff', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const { wrap, g, pt } = ctx.canvas(W, H);
      wrap.classList.add('xr-wrap');
      root.appendChild(h('div', { class: 'xr-hint' }, T('Tap a road to switch its light · arrow keys work too', 'Tik op een weg om zijn licht om te zetten · pijltjes werken ook')));

      /* ---------- state ---------- */
      let state = 'ready', t = 0, playT = 0, score = 0, honks = 0, rushes = 0, spawnT = 1.2, nextId = 1;
      let crash = null, endT = 0, rush = false, banner = null;
      const light = { w: true, n: true, e: true, s: true };
      const flash = { w: 0, n: 0, e: 0, s: 0 }; // a short glow after switching
      const lanes = { w: [], n: [], e: [], s: [] }; // per road, front vehicle first
      let auto = true; // tests switch the traffic off
      const rnd = () => ctx.rng.next();

      const speedF = () => (LV ? LV.v : D.v) * ctx.tune('speed');
      function interval() {
        const base = LV ? LV.iv : D.iv * (0.6 + 0.4 * Math.exp(-playT / 100));
        return base * (rush ? 0.55 : 1) / ctx.tune('rate');
      }
      function pickType() {
        const r = rnd(), bus = busOn ? ctx.tune('buses') : 0;
        if (r < bus) return 'bus';
        if (r < bus + ctx.tune('bikes')) return 'bike';
        return 'car';
      }
      function spawn(ap, type) {
        const q = lanes[ap], last = q[q.length - 1];
        const ty = TYPES[type];
        if (last && last.s - TYPES[last.type].len < ty.len + 10) return false;
        const v = { id: nextId++, ap, type, s: 0, v: ty.v * speedF() * 0.9, go: false, run: false, wait: 0, honkT: 0,
          col: type === 'bus' ? (rnd() < 0.5 ? '#F2C641' : '#4E9F5E') : CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)], spin: 0 };
        q.push(v);
        return true;
      }
      function trySpawn() {
        const type = pickType();
        const order = ctx.shuffle(roads.slice());
        for (const ap of order) if (spawn(ap, type)) return true;
        return false;
      }

      /* ---------- the rules ---------- */
      function toggle(ap) {
        if (!roads.includes(ap) || state === 'over' || state === 'crash') return;
        if (state === 'ready' || state === 'paused') start();
        light[ap] = !light[ap];
        flash[ap] = 0.35;
        ctx.tone(light[ap] ? 760 : 420, 0.06, 'triangle', 0.04);
        ctx.tutorialStep('switch');
      }
      function rectOf(v) {
        const a = AP[v.ap], ty = TYPES[v.type];
        const fx = a.ox + a.dx * v.s, fy = a.oy + a.dy * v.s;
        const bx = fx - a.dx * ty.len, by = fy - a.dy * ty.len;
        if (a.hor) return { x0: Math.min(fx, bx), x1: Math.max(fx, bx), y0: a.oy - ty.wid / 2, y1: a.oy + ty.wid / 2 };
        return { x0: a.ox - ty.wid / 2, x1: a.ox + ty.wid / 2, y0: Math.min(fy, by), y1: Math.max(fy, by) };
      }
      const overlap = (p, q) => p.x0 < q.x1 - 2 && q.x0 < p.x1 - 2 && p.y0 < q.y1 - 2 && q.y0 < p.y1 - 2;
      function step(dt) {
        playT += dt;
        // rush hour: every 34 seconds a wave of 11 seconds with almost twice the traffic
        if (rushOn) {
          const ph = (playT + 6) % 34, was = rush;
          rush = playT > 20 && ph > 23;
          if (rush && !was) { banner = { text: T('Rush hour!', 'Spitsuur!'), t: 0 }; ctx.tone(520, 0.12, 'square', 0.03); }
          if (!rush && was) rushes++;
        }
        if (auto) spawnT -= dt;
        if (spawnT <= 0) spawnT = trySpawn() ? interval() * (0.7 + rnd() * 0.6) : 0.3;
        const patience = ctx.tune('patience');
        for (const ap of KEYS) {
          const a = AP[ap], q = lanes[ap];
          let lead = true;
          for (let i = 0; i < q.length; i++) {
            const v = q[i], ty = TYPES[v.type], ahead = q[i - 1];
            const vmax = ty.v * speedF();
            let want = vmax;
            if (ahead) want = Math.min(want, Math.max(0, (ahead.s - TYPES[ahead.type].len - v.s - 7) * 3));
            if (!v.go && v.s > a.stop) v.go = true; // over the line: committed
            const red = !light[ap] && !v.go;
            if (red) {
              const d = a.stop - v.s;
              if (d < 10 && (v.v * v.v) / (2 * DEC) > d + 2) v.go = true; // too late to stop: drives on
              else want = Math.min(want, Math.max(0, d * 3));
            }
            if (want > v.v) v.v = Math.min(want, v.v + ACC * dt); else v.v = Math.max(want, v.v - DEC * dt);
            v.s += v.v * dt;
            if (ahead) v.s = Math.min(v.s, ahead.s - TYPES[ahead.type].len - 3);
            if (!v.go && !light[ap]) v.s = Math.min(v.s, a.stop);
            // the first vehicle waiting at a red light slowly runs out of patience
            if (lead && !v.go) {
              if (!light[ap] && v.v < 4 && a.stop - v.s < 8) {
                v.wait += dt;
                if (v.wait >= patience) {
                  v.go = true; v.run = true; v.honkT = 1.2; honks++;
                  bar.set('k', honks);
                  ctx.tone(330, 0.18, 'sawtooth', 0.04); ctx.timeout(() => ctx.tone(330, 0.18, 'sawtooth', 0.04), 220);
                }
              } else v.wait = Math.max(0, v.wait - dt * 2);
              lead = false;
            }
            if (v.honkT > 0) v.honkT -= dt;
          }
          // out the other side: a point
          while (q.length && q[0].s - TYPES[q[0].type].len > a.end) {
            const v = q.shift();
            score++;
            bar.set('s', score);
            if (lvl) bar.set('g', Math.max(0, goal - score));
            else if (score > best && best) bar.set('b', score);
            ctx.tone(880 + (v.type === 'bus' ? -200 : 0), 0.04, 'sine', 0.03);
          }
        }
        // a crash: two vehicles from crossing roads touch
        const hor = lanes.w.concat(lanes.e), ver = lanes.n.concat(lanes.s);
        for (const p of hor) {
          const rp = rectOf(p);
          for (const q of ver) {
            const rq = rectOf(q);
            if (overlap(rp, rq)) return doCrash(p, q, rp, rq);
          }
        }
        if (lvl && score >= goal) win();
      }
      function doCrash(p, q, rp, rq) {
        state = 'crash'; endT = 0;
        crash = { x: (Math.max(rp.x0, rq.x0) + Math.min(rp.x1, rq.x1)) / 2, y: (Math.max(rp.y0, rq.y0) + Math.min(rp.y1, rq.y1)) / 2, a: p, b: q };
        p.spin = q.spin = 1;
        ctx.sfx.bad(); ctx.vibrate([40, 30, 60]);
        ctx.tone(140, 0.35, 'sawtooth', 0.06);
      }
      function win() {
        state = 'won'; endT = 0;
        ctx.sfx.win(); ctx.vibrate([20, 40, 20, 40, 60]);
      }
      function finish() {
        state = 'over';
        const data = { honks, rushes, time: Math.round(playT) };
        const stats = [['Score', score], [T('Honks', 'Getoeter'), honks], [T('Rush hours', 'Spitsuren'), rushes]];
        if (lvl) {
          const won = score >= goal;
          return ctx.finish({
            win: won, score, data, stats,
            title: won ? T('Everyone made it across', 'Iedereen is overgestoken') : T('Crash!', 'Botsing!'),
            text: won ? (honks ? T(`${honks} ${honks === 1 ? 'driver' : 'drivers'} lost patience.`, `${honks} ${honks === 1 ? 'bestuurder verloor' : 'bestuurders verloren'} het geduld.`) : T('Not one driver had to honk.', 'Geen enkele bestuurder hoefde te toeteren.'))
              : T(`${goal - score} more to go.`, `Nog ${goal - score} te gaan.`),
          });
        }
        ctx.setBest('score', score, 'max');
        ctx.finish({
          win: score > 0, score, data, stats,
          title: score > best && best ? T('New best', 'Nieuw record') : T('Crash!', 'Botsing!'),
          text: T(`You got ${score} ${score === 1 ? 'vehicle' : 'vehicles'} across.`, `Je liet ${score} ${score === 1 ? 'voertuig' : 'voertuigen'} oversteken.`),
        });
      }

      /* ---------- start, pause, input ---------- */
      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(T('Tap to start', 'Tik om te beginnen'), LV ? ctx.session.goal || T('Keep the junction safe', 'Houd het kruispunt veilig') : T('Tap a road to switch its light and keep the traffic from crashing.', 'Tik op een weg om zijn licht om te zetten en voorkom botsingen.'));
      function start() { if (state === 'ready' || state === 'paused') { state = 'play'; ov.remove(); } }
      function pause() { if (state === 'play') { state = 'paused'; showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); } }
      function roadAt(x, y) {
        for (const k of roads) if (Math.hypot(x - AP[k].lx, y - AP[k].ly) < 18) return k;
        const dx = x - CX, dy = y - CY;
        if (Math.abs(dx) < RH && Math.abs(dy) < RH) return null; // the crossing itself
        return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'w' : 'e') : dy < 0 ? 'n' : 's';
      }
      ctx.on(wrap, 'pointerdown', (e) => {
        e.preventDefault();
        if (state === 'ready' || state === 'paused') { start(); return; }
        if (state !== 'play') return;
        const p = pt(e), k = roadAt(p.x, p.y);
        if (k) toggle(k);
      });
      const b = ctx.input.buttons({ w: ['ArrowLeft', 'a'], e: ['ArrowRight', 'd'], n: ['ArrowUp', 'w'], s: ['ArrowDown', 's'], go: [' ', 'p'] });
      ctx.on(document, 'visibilitychange', () => { if (document.hidden) pause(); });

      /* for tests and the curious: the state of the junction */
      wrap.xr = { set auto(v) { auto = v; }, get honks() { return honks; }, get state() { return state; }, get score() { return score; }, set score(v) { score = v; }, light, lanes, AP, spawn, toggle, start, step, roads };

      ctx.loop((dt) => {
        t += dt;
        if (b.pressed('go')) { if (state === 'play') pause(); else start(); }
        for (const k of KEYS) if (b.pressed(k) && state !== 'ready' && state !== 'paused') toggle(k);
        if (state === 'play' && document.querySelector('.modal-bg')) pause();
        if (state === 'play') step(dt);
        else if (state === 'crash') {
          endT += dt;
          for (const v of [crash.a, crash.b]) { v.spin += dt * (calm ? 0 : 6); v.s += v.v * dt * Math.max(0, 1 - endT * 3); }
          if (endT > 1.4) finish();
        } else if (state === 'won') {
          endT += dt;
          if (endT > 0.9) finish();
        }
        for (const k of KEYS) flash[k] = Math.max(0, flash[k] - dt);
        if (banner) { banner.t += dt; if (banner.t > 2.2) banner = null; }
        draw();
      });

      /* ---------- drawing ---------- */
      const decor = [
        { k: 'h', x: 22, y: 30, w: 52, h: 40, c: '#D6453D' }, { k: 'h', x: 92, y: 120, w: 40, h: 54, c: '#7B5CC8' },
        { k: 'h', x: 226, y: 26, w: 58, h: 38, c: '#3A78C9' }, { k: 'h', x: 300, y: 110, w: 40, h: 50, c: '#EE8E33' },
        { k: 'h', x: 30, y: 310, w: 46, h: 56, c: '#2E9C9A' }, { k: 'h', x: 96, y: 400, w: 40, h: 46, c: '#E0679A' },
        { k: 'h', x: 236, y: 300, w: 52, h: 40, c: '#EE8E33' }, { k: 'h', x: 280, y: 392, w: 58, h: 44, c: '#D6453D' },
        { k: 't', x: 40, y: 150, r: 14 }, { k: 't', x: 120, y: 52, r: 11 }, { k: 't', x: 252, y: 108, r: 13 }, { k: 't', x: 322, y: 40, r: 10 },
        { k: 't', x: 120, y: 330, r: 13 }, { k: 't', x: 38, y: 430, r: 12 }, { k: 't', x: 318, y: 320, r: 12 }, { k: 't', x: 240, y: 440, r: 13 },
      ];
      function drawScene() {
        g.fillStyle = '#8CC56B'; g.fillRect(0, 0, W, H);
        g.fillStyle = 'rgba(255, 255, 255, .1)';
        for (let i = 0; i < 40; i++) g.fillRect((i * 97) % W, (i * 53) % H, 2, 5);
        // pavements, then the roads
        g.fillStyle = '#D9CBB0';
        g.fillRect(0, CY - RH - 9, W, (RH + 9) * 2); g.fillRect(CX - RH - 9, 0, (RH + 9) * 2, H);
        g.strokeStyle = 'rgba(35, 31, 42, .35)'; g.lineWidth = 2;
        g.fillStyle = '#5B5866';
        g.fillRect(0, CY - RH, W, RH * 2); g.fillRect(CX - RH, 0, RH * 2, H);
        g.beginPath();
        g.moveTo(0, CY - RH); g.lineTo(CX - RH, CY - RH); g.lineTo(CX - RH, 0);
        g.moveTo(CX + RH, 0); g.lineTo(CX + RH, CY - RH); g.lineTo(W, CY - RH);
        g.moveTo(W, CY + RH); g.lineTo(CX + RH, CY + RH); g.lineTo(CX + RH, H);
        g.moveTo(CX - RH, H); g.lineTo(CX - RH, CY + RH); g.lineTo(0, CY + RH);
        g.stroke();
        // centre lines
        g.fillStyle = 'rgba(255, 255, 255, .6)';
        for (let x = 4; x < CX - RH - 20; x += 26) g.fillRect(x, CY - 1.5, 14, 3);
        for (let x = W - 18; x > CX + RH + 20; x -= 26) g.fillRect(x, CY - 1.5, 14, 3);
        for (let y = 4; y < CY - RH - 20; y += 26) g.fillRect(CX - 1.5, y, 3, 14);
        for (let y = H - 18; y > CY + RH + 20; y -= 26) g.fillRect(CX - 1.5, y, 3, 14);
        // zebra crossings
        g.fillStyle = 'rgba(255, 255, 255, .75)';
        for (let i = -RH + 3; i < RH - 3; i += 8) {
          g.fillRect(CX - RH - 14, CY + i, 11, 5); g.fillRect(CX + RH + 3, CY + i, 11, 5);
          g.fillRect(CX + i, CY - RH - 14, 5, 11); g.fillRect(CX + i, CY + RH + 3, 5, 11);
        }
        for (const d of decor) if (d.k === 'h') drawHouse(g, d.x, d.y, d.w, d.h, d.c); else drawTree(g, d.x, d.y, d.r);
      }
      function drawStopLines() {
        for (const k of roads) {
          const a = AP[k], red = !light[k];
          const sx = a.ox + a.dx * (a.stop + 3), sy = a.oy + a.dy * (a.stop + 3);
          g.fillStyle = red ? '#FBF6EA' : 'rgba(255, 255, 255, .35)';
          if (a.hor) g.fillRect(sx - 2, a.oy - 13, 4, 26); else g.fillRect(a.ox - 13, sy - 2, 26, 4);
          if (red) { // a row of little studs before the line, so a stop reads without colour too
            g.fillStyle = '#D6453D'; g.strokeStyle = INK; g.lineWidth = 1.5;
            for (let i = -9; i <= 9; i += 9) {
              const px = a.hor ? sx - a.dx * 6 : a.ox + i, py = a.hor ? a.oy + i : sy - a.dy * 6;
              g.beginPath(); g.arc(px, py, 2.6, 0, 7); g.fill(); g.stroke();
            }
          }
        }
      }
      function vehiclePos(v) {
        const a = AP[v.ap], len = TYPES[v.type].len;
        return { x: a.ox + a.dx * v.s, y: a.oy + a.dy * v.s, mx: a.ox + a.dx * (v.s - len / 2), my: a.oy + a.dy * (v.s - len / 2) };
      }
      function drawPatience(v) {
        const p = vehiclePos(v), f = Math.min(1, v.wait / ctx.tune('patience'));
        const a = AP[v.ap];
        // the clock sits beside the vehicle, on the kerb side
        const x = p.mx - a.dy * 22, y = p.my + a.dx * 22;
        const shake = !calm && f > 0.7 ? Math.sin(t * 40) * 1.5 : 0;
        g.fillStyle = '#FBF6EA'; g.strokeStyle = INK; g.lineWidth = 2;
        g.beginPath(); g.arc(x + shake, y, 9, 0, 7); g.fill(); g.stroke();
        g.fillStyle = f > 0.7 ? '#D6453D' : '#F2C641';
        g.beginPath(); g.moveTo(x + shake, y); g.arc(x + shake, y, 7, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); g.closePath(); g.fill();
      }
      function drawHonk(v) {
        const p = vehiclePos(v), al = Math.min(1, v.honkT / 0.3);
        g.save(); g.globalAlpha = al;
        g.font = '800 13px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
        const label = T('Honk!', 'Toet!');
        g.lineWidth = 4; g.strokeStyle = INK; g.strokeText(label, p.mx, p.my - 18);
        g.fillStyle = '#F2C641'; g.fillText(label, p.mx, p.my - 18);
        g.restore();
      }
      function draw() {
        drawScene();
        drawStopLines();
        for (const k of KEYS) for (const v of lanes[k]) {
          const p = vehiclePos(v), a = AP[k];
          if (p.x < -80 || p.x > W + 80 || p.y < -80 || p.y > H + 80) continue;
          g.save(); g.translate(p.x, p.y); g.rotate(a.ang + v.spin * (v === (crash && crash.a) ? 1 : -1)); drawVehicle(g, v); g.restore();
        }
        for (const k of roads) {
          drawLight(g, AP[k], light[k], false);
          if (flash[k] > 0) { g.strokeStyle = `rgba(255, 255, 255, ${flash[k] * 2.4})`; g.lineWidth = 3; g.beginPath(); g.arc(AP[k].lx, AP[k].ly, 16 + (0.35 - flash[k]) * 20, 0, 7); g.stroke(); }
          const q = lanes[k], lead = q.find((v) => !v.go);
          if (lead && lead.wait > 0.4) drawPatience(lead);
        }
        for (const k of KEYS) for (const v of lanes[k]) if (v.honkT > 0) drawHonk(v);
        if (crash) {
          const s = 1 + Math.min(1, endT * 4) * 0.6;
          g.save(); g.translate(crash.x, crash.y); g.scale(s, s);
          g.fillStyle = '#F2C641'; g.strokeStyle = INK; g.lineWidth = 2;
          g.beginPath();
          for (let i = 0; i < 16; i++) { const an = (i / 16) * Math.PI * 2, r = i % 2 ? 9 : 20; g.lineTo(Math.cos(an) * r, Math.sin(an) * r); }
          g.closePath(); g.fill(); g.stroke();
          g.fillStyle = '#D6453D'; g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill();
          g.restore();
        }
        if (banner) {
          const al = Math.min(1, banner.t * 4, (2.2 - banner.t) * 3);
          g.save(); g.globalAlpha = Math.max(0, al);
          g.fillStyle = '#FBF6EA'; g.strokeStyle = INK; g.lineWidth = 2;
          rr(g, CX - 80, 14, 160, 34, 12); g.fill(); g.stroke();
          g.font = '800 18px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillStyle = '#D6453D'; g.fillText(banner.text, CX, 31);
          g.textBaseline = 'alphabetic';
          g.restore();
        } else if (rush) {
          g.font = '800 12px system-ui, sans-serif'; g.textAlign = 'center';
          g.lineWidth = 4; g.strokeStyle = INK; g.strokeText(T('Rush hour', 'Spitsuur'), CX, 24);
          g.fillStyle = '#F2C641'; g.fillText(T('Rush hour', 'Spitsuur'), CX, 24);
        }
      }
      draw();
    },
  });
})(window.App);
