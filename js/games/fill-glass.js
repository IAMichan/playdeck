/* Fill the Glass: hold to pour, let go in time, and fill each glass up to the marked band without spilling. */
(function (App) {
  'use strict';
  const T = App.T;
  const css = `
  .fg-wrap { max-width: min(420px, calc((100vh - 230px) * 360 / 560 + 20px)); min-width: min(100%, 260px); padding: 8px; border: 2px solid var(--ill-ink); border-radius: 18px; background: var(--p-wood); box-shadow: 0 4px 0 var(--fg-sh); --fg-sh: var(--ill-shadow); cursor: pointer; user-select: none; -webkit-user-select: none; touch-action: none; }
  [data-theme="dark"] .fg-wrap { --fg-sh: rgba(0, 0, 0, .6); }
  .fg-wrap canvas { border: 2px solid var(--ill-ink); border-radius: 10px; }
  .fg-wrap .overlay { inset: 8px; border-radius: 10px; background: rgba(35, 31, 42, .25); backdrop-filter: none; }
  .fg-wrap .overlay > div { background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); border-radius: 14px; padding: 14px 22px; box-shadow: 0 4px 0 rgba(0, 0, 0, .35); animation: pop .3s; }
  .fg-wrap .overlay p { color: var(--ill-ink); opacity: .75; }
  .fg-hint { font-size: 13px; color: var(--muted); text-align: center; }
  `;
  const W = 360, H = 560, TAPX = 180, NOZ = 100, TY = 468, WALL = 4, V0 = 150, BELT_GAP = 165;
  /* The glasses: inner height gh, the height of the foot or stem under the inside, and the inner half width at height h. */
  const RAW = {
    tumbler: { gh: 118, foot: 8, hw: (h) => 30 + h * 0.07 },
    mug: { gh: 96, foot: 8, hw: () => 40, handle: true },
    pint: { gh: 150, foot: 8, hw: (h) => 24 + h * 0.1 },
    wine: { gh: 88, foot: 58, hw: (h) => 6 + 34 * Math.sqrt(h / 88) - 4 * (h / 88), stem: true },
    flute: { gh: 130, foot: 56, hw: (h) => 13 + h * 0.03, stem: true },
    vase: { gh: 140, foot: 8, hw: (h) => 20 + 16 * Math.sin(Math.PI * Math.min(1, h / 140) * 0.9) },
    cone: { gh: 70, foot: 62, hw: (h) => 3 + h * 0.62, stem: true },
    jar: { gh: 118, foot: 8, hw: (h) => (h < 92 ? 36 : 36 - (h - 92) * 0.55) },
  };
  /** The shapes above, drawn a quarter larger. */
  const GS = 1.25, SHAPES = {};
  for (const [k, r] of Object.entries(RAW)) SHAPES[k] = Object.assign({}, r, { gh: Math.round(r.gh * GS), hw: (h) => r.hw(h / GS) * GS });
  const POOL = ['tumbler', 'mug', 'pint', 'wine', 'flute', 'vase', 'cone', 'jar'];
  /* Sandbox values (docs/game-contract.md). The band always stays inside the glass (between 15% and 96%), the water
     falls in small steps per frame and the number of lives only changes when a round ends, so every mix plays. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'flow', name: T('Flow', 'Straal'), desc: T('How much water comes out of the tap per second.', 'Hoeveel water er per seconde uit de kraan komt.'), min: 4000, max: 14000, step: 100, def: 8000, fmt: pct(8000) },
    { key: 'grav', name: T('Gravity', 'Zwaartekracht'), desc: T('How fast the water falls: slower water keeps coming after you let go.', 'Hoe snel het water valt: trager water blijft nog even komen als je loslaat.'), min: 600, max: 2400, step: 50, def: 1300, fmt: pct(1300) },
    { key: 'band', name: T('Band width', 'Breedte van de band'), desc: T('How wide the marked band on each glass is.', 'Hoe breed de gemarkeerde band op elk glas is.'), min: 0.5, max: 2, step: 0.05, def: 1, fmt: pct(1) },
    { key: 'swing', name: T('Moving glasses', 'Bewegende glazen'), desc: T('How fast the moving glasses slide to and fro.', 'Hoe snel de bewegende glazen heen en weer schuiven.'), min: 0, max: 2, step: 0.1, def: 1, fmt: pct(1) },
    { key: 'lives', name: T('Lives', 'Levens'), min: 1, max: 6, step: 1, def: 3, restart: true },
  ];

  /* 40 levels in four worlds. n: glasses, d: how hard the glasses are (0 to 1), sw: share of moving glasses,
     belt: a belt of glasses that keeps moving, tank: limited water (a share more than the glasses need), miss: misses
     allowed. */
  const LV = [
    // Kitchen
    { n: 3, d: 0, miss: 1 }, { n: 3, d: 0.05, miss: 1 }, { n: 4, d: 0.1, miss: 1 }, { n: 4, d: 0.15, miss: 1 }, { n: 5, d: 0.2, miss: 1 },
    { n: 4, d: 0.25 }, { n: 5, d: 0.3, miss: 1 }, { n: 5, d: 0.3 }, { n: 6, d: 0.35, miss: 1 }, { n: 6, d: 0.4 },
    // Bar: odd glasses and narrow bands
    { n: 4, d: 0.45, miss: 1 }, { n: 4, d: 0.5 }, { n: 5, d: 0.5, miss: 1 }, { n: 5, d: 0.55 }, { n: 5, d: 0.6, tank: 1.35 },
    { n: 6, d: 0.6, miss: 1 }, { n: 6, d: 0.65, tank: 1.3 }, { n: 6, d: 0.7 }, { n: 7, d: 0.7, miss: 1, tank: 1.3 }, { n: 7, d: 0.75 },
    // Moving glasses
    { n: 4, d: 0.3, sw: 1, miss: 1 }, { n: 4, d: 0.35, sw: 1 }, { n: 5, d: 0.4, sw: 0.6, miss: 1 }, { n: 5, d: 0.45, sw: 1 }, { n: 5, d: 0.5, sw: 1, tank: 1.4 },
    { n: 6, d: 0.55, sw: 0.7, miss: 1 }, { n: 6, d: 0.6, sw: 1 }, { n: 6, d: 0.65, sw: 1, tank: 1.35 }, { n: 7, d: 0.7, sw: 1, miss: 1 }, { n: 7, d: 0.75, sw: 1 },
    // Party: a belt full of glasses
    { n: 4, d: 0.3, belt: 1, miss: 1 }, { n: 5, d: 0.35, belt: 1, miss: 1 }, { n: 5, d: 0.4, belt: 1 }, { n: 6, d: 0.45, belt: 1, miss: 1 }, { n: 6, d: 0.5, belt: 1, tank: 1.4 },
    { n: 7, d: 0.55, belt: 1, miss: 1 }, { n: 7, d: 0.6, belt: 1 }, { n: 8, d: 0.65, belt: 1, miss: 1, tank: 1.35 }, { n: 8, d: 0.7, belt: 1, miss: 1 }, { n: 9, d: 0.75, belt: 1, tank: 1.3 },
  ];
  /* Endless level k (after 40): still, moving and belt rounds in turn, harder glasses (towards 0.95), more glasses
     (towards 10) and limited water on every third level. */
  function fgEndless(k) {
    const G = App.levels, kind = G.cycle(k, ['still', 'swing', 'belt']);
    const L = { n: Math.round(G.grow(k, 6, 10, 40)), d: Math.round(G.grow(k, 0.75, 0.95, 40) * 100) / 100, miss: k % 2 };
    if (kind === 'swing') L.sw = 1;
    if (kind === 'belt') L.belt = 1;
    if (k % 3 === 0) L.tank = 1.3;
    return L;
  }
  function fgLevel(n, k) {
    const L = k ? fgEndless(k) : LV[n - 1] || LV[0];
    const a = L.n * 17, b = L.n * 14;
    const extra = [L.sw ? T('moving', 'bewegend') : '', L.belt ? T('belt', 'lopende band') : '', L.tank ? T('limited water', 'beperkt water') : ''].filter(Boolean);
    return {
      options: { n: L.n, d: L.d, sw: L.sw || 0, belt: L.belt || 0, tank: L.tank || 0, miss: L.miss || 0 },
      goal: T('Fill ' + L.n + ' glasses', 'Vul ' + L.n + ' glazen') + (L.miss ? T(' · 1 miss allowed', ' · 1 misser mag') : '') + (extra.length ? ' · ' + extra.join(', ') : ''),
      stars: [0, b, a],
      starsText: T('Stars: 3★ with ' + a + ' points · 2★ with ' + b, 'Sterren: 3★ met ' + a + ' punten · 2★ met ' + b),
    };
  }
  /** The volume up to every whole height of a glass, for turning water into a level and back. */
  function table(s) {
    const cum = [0];
    for (let k = 0; k < s.gh; k++) cum.push(cum[k] + 2 * s.hw(k + 0.5));
    return cum;
  }
  const TABLES = {};
  for (const k of POOL) TABLES[k] = table(SHAPES[k]);
  /** The height of the water for a volume (never above the glass). */
  function levelOf(kind, vol) {
    const cum = TABLES[kind], top = cum.length - 1;
    if (vol >= cum[top]) return top;
    let lo = 0, hi = top;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= vol) lo = m; else hi = m; }
    return lo + (vol - cum[lo]) / (cum[hi] - cum[lo] || 1);
  }
  const volOf = (kind, h) => { const cum = TABLES[kind], k = Math.max(0, Math.min(cum.length - 2, Math.floor(h))); return cum[k] + (cum[k + 1] - cum[k]) * (h - k); };

  App.register({
    id: 'fill-glass',
    name: T('Fill the Glass', 'Vul het glas'),
    cat: 'arcade',
    by: 'IAMichan',
    added: '2026-12-16',
    desc: T('Hold to pour and let go in time to fill each glass to the line without spilling.', 'Houd vast om te schenken en laat op tijd los om elk glas tot de streep te vullen zonder te morsen.'),
    tags: 'water schenken glas kraan timing vasthouden pour glass tap fill timing hold',
    icon: '<path d="M6 4h12l-1.5 16h-9z"/><path d="M7 11h10"/><path d="M12 1v2"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#D6453D" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="25" cy="42" rx="12" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<path d="M17 4h10v5h-3v3h-4V9h-3z" fill="#9AA0B8" stroke="#231F2A" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<path d="M21 12.5v11" stroke="#5BB8E8" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M15.5 19h16l-2 21h-12z" fill="#2F7FB0"/>' +
      '<path d="M14.5 16.5h17l-2 22h-13z" fill="#E6F3F5" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M15.4 26h15.2l-1.1 12.5h-13z" fill="#5BB8E8"/>' +
      '<path d="M15 23.5h16" stroke="#F2C641" stroke-width="1.8" stroke-dasharray="2.5 1.6"/>' +
      '<path d="M14.5 16.5h17l-2 22h-13z" fill="none" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M18 19.5l.7 8" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>',
    score: { unit: 'points', better: 'max' },
    daily: true,
    bestLabel: (rec) => { const v = rec.get('best:score', null); return v ? T('Best ', 'Record ') + v : null; },
    controls: [
      { keys: ['Space', 'Enter', 'Down'], pad: 'A', touch: T('Hold, then let go', 'Vasthouden, dan loslaten'), do: T('Pour water, let go to stop', 'Water schenken, loslaten om te stoppen') },
    ],
    help: T(`<p>Hold (the screen, space or Enter) to open the tap and let go to close it. Fill each glass up to the <b>marked band</b>: not too little, not too much, and never let it overflow.</p>
      <p>Mind the water that is still falling when you let go: it lands in the glass too. You get one pour per glass.</p>
      <p>A glass in the band is worth 10 to 20 points: the closer to the middle of the band, the more. A glass outside the band costs a life.</p>
      <p>Glasses come in many shapes: a wide bowl fills slowly at the top, a narrow flute fast. In the <b>levels</b> glasses also slide to and fro, ride past on a belt (pour as often as you like there) or you only have a tank of water for the whole round.</p>`,
    `<p>Houd vast (het scherm, spatie of Enter) om de kraan open te zetten en laat los om hem dicht te draaien. Vul elk glas tot in de <b>gemarkeerde band</b>: niet te weinig, niet te veel, en laat het nooit overlopen.</p>
      <p>Let op het water dat nog valt als je loslaat: dat komt ook in het glas. Je schenkt één keer per glas.</p>
      <p>Een glas in de band is 10 tot 20 punten waard: hoe dichter bij het midden van de band, hoe meer. Een glas buiten de band kost een leven.</p>
      <p>Glazen zijn er in alle vormen: een brede kom vult bovenin langzaam, een smalle fluit snel. In de <b>levels</b> schuiven glazen ook heen en weer, rijden ze voorbij op een lopende band (daar schenk je zo vaak je wilt) of heb je maar één tank water voor de hele ronde.</p>`),
    levels: {
      count: LV.length,
      get: (n) => fgLevel(n),
      endless: (k, n) => fgLevel(n, k),
      worlds: [[T('Kitchen', 'Keuken'), 1], [T('Bar', 'Bar'), 11], [T('Moving Glasses', 'Bewegende glazen'), 21], [T('Party', 'Feest'), 31]],
    },
    achievements: [
      { id: 'g20', name: T('Steady hand', 'Vaste hand'), desc: T('Fill 20 glasses in one game.', 'Vul 20 glazen in één potje.'), icon: 'flag', test: (e) => e.data && e.data.filled >= 20 },
      { id: 'perfect5', name: T('Bartender', 'Barkeeper'), desc: T('Get 5 perfect glasses in a row.', 'Schenk 5 perfecte glazen op rij.'), icon: 'starFill', test: (e) => e.data && e.data.bestRun >= 5 },
      { id: 'clean', name: T('Not a drop wasted', 'Geen druppel verspild'), desc: T('Pass a level without missing a glass.', 'Haal een level zonder een glas te missen.'), icon: 'crown', test: (e) => e.mode === 'level' && e.win && e.data && e.data.missed === 0 && e.data.spilled === 0 },
    ],
    css,
    tune: TUNE,
    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const opt = (k, d) => (ctx.locked && !(k in ctx.session.options) ? d : ctx.option(k, d));
      const LN = lvl ? opt('n', 4) : 0, LD = lvl ? opt('d', 0) : 0, LSW = lvl ? opt('sw', 0) : 0, belt = lvl ? !!opt('belt', 0) : false, tankK = lvl ? opt('tank', 0) : 0;
      const lv = lvl ? 'normal' : ctx.option('level', 'normal');
      const DIFF = { easy: { band: 1.35, d: -0.15 }, normal: { band: 1, d: 0 }, hard: { band: 0.8, d: 0.15 } }[lv] || { band: 1, d: 0 };
      const bestKey = lv === 'normal' ? 'score' : 'score:' + lv;
      const best = lvl ? 0 : ctx.best(bestKey) || 0;
      let lives = lvl ? 1 + opt('miss', 0) : ctx.tune('lives');
      const items = [{ key: 's', label: T('Points', 'Punten'), value: 0, hl: true }];
      items.push({ key: 'g', label: T('Glasses', 'Glazen'), value: lvl ? '0/' + LN : 0 });
      if (!lvl) items.push({ key: 'b', label: T('Best', 'Record'), value: best || '–' });
      const bar = ctx.bar(items);
      root.appendChild(bar);
      if (!lvl && (!ctx.locked || 'level' in ctx.session.options)) root.appendChild(h('div', { class: 'g-row' }, ctx.optionSeg('level', [['easy', T('Easy', 'Makkelijk')], ['normal', T('Normal', 'Normaal')], ['hard', T('Hard', 'Moeilijk')]], 'normal')));
      const { wrap, g } = ctx.canvas(W, H);
      wrap.classList.add('fg-wrap');
      root.appendChild(h('div', { class: 'fg-hint' }, T('Hold to pour, let go to stop', 'Houd vast om te schenken, laat los om te stoppen')));
      const calm = App.reducedMotion();

      /* ---------- the glasses, made from ctx.rng ---------- */
      const R = (a, b) => a + ctx.rng.next() * (b - a);
      function makeGlass(i) {
        const d = Math.max(0, Math.min(1, (lvl ? LD + (i / Math.max(1, LN - 1)) * 0.1 : i / 30) + DIFF.d));
        const kinds = POOL.slice(0, Math.min(POOL.length, 3 + Math.round(d * 5)));
        const kind = i === 0 && !lvl ? 'tumbler' : kinds[ctx.rand(kinds.length)];
        const s = SHAPES[kind];
        const hb0 = 0.1 - 0.05 * d;
        const mid = R(0.42, 0.84);
        const swing = lvl ? ctx.rng.next() < LSW : !belt && i >= 8 && ctx.rng.next() < Math.min(0.5, (i - 6) * 0.04);
        return {
          kind, s, cap: TABLES[kind][s.gh], mid, hb0, vol: 0, wob: 0, over: false, spill: 0,
          x: W + 80, swing, amp: swing ? R(34, 58) : 0, ph: R(0, Math.PI * 2), sp: R(1.1, 1.7), res: null, resT: 0, poured: false,
        };
      }
      /** The band of a glass, as a share of its height, read now so the Sandbox slider applies at once. */
      const band = (gl) => { const hb = Math.max(0.025, gl.hb0 * ctx.tune('band') * DIFF.band); const mid = Math.max(0.15 + hb, Math.min(0.96 - hb, gl.mid)); return [mid - hb, mid + hb, mid, hb]; };
      // effects use their own little generator, so ctx.rng (the glasses) never depends on how you play
      let fxs = 11 + ctx.rand(100000);
      const fx = (a, b) => a + ((fxs = (fxs * 16807) % 2147483647) / 2147483647) * (b - a);
      const glasses = [];
      if (lvl) for (let i = 0; i < LN; i++) glasses.push(makeGlass(i));
      else glasses.push(makeGlass(0));
      let tank = tankK ? glasses.reduce((s, gl) => s + volOf(gl.kind, band(gl)[2] * gl.s.gh), 0) * tankK : Infinity;
      const tankMax = tank;
      if (belt) glasses.forEach((gl, i) => { gl.x = W + 70 + i * BELT_GAP; });

      let cur = 0, state = 'ready', paused = false, needRelease = false, pouring = false, settleT = 0, slideT = 0, t = 0;
      let points = 0, filled = 0, missed = 0, spilled = 0, run = 0, bestRun = 0, perfects = 0, pop = null;
      let parcels = [], drops = [], streamId = 0;
      const glassAt = (i) => glasses[i] || (lvl ? null : (glasses[i] = makeGlass(i)));
      const done = () => filled + missed;

      const ov = h('div', { class: 'overlay' });
      const showOverlay = (title, text) => { ov.replaceChildren(h('div', null, h('h3', null, title), h('p', null, text))); if (!ov.parentNode) wrap.appendChild(ov); };
      showOverlay(T('Tap to start', 'Tik om te starten'), lvl ? ctx.session.goal || T('Fill each glass to the band', 'Vul elk glas tot de band') : T('Fill each glass to the band', 'Vul elk glas tot de band'));

      let pDown = false;
      const btn = ctx.input.buttons({ pour: [' ', 'Enter', 'ArrowDown'] });
      function press() {
        if (paused) { paused = false; ov.remove(); needRelease = true; return; }
        if (state === 'ready') { state = belt ? 'belt' : 'in'; slideT = 0; ov.remove(); needRelease = true; ctx.sfx.tap(); }
      }
      ctx.on(wrap, 'pointerdown', (e) => { e.preventDefault(); try { wrap.setPointerCapture(e.pointerId); } catch { /* not supported */ } pDown = true; press(); });
      const lift = () => { pDown = false; };
      ctx.on(wrap, 'pointerup', lift);
      ctx.on(wrap, 'pointercancel', lift);
      ctx.on(wrap, 'lostpointercapture', lift);
      ctx.on(document, 'visibilitychange', () => { if (document.hidden && state !== 'ready' && state !== 'over' && !paused) { paused = true; showOverlay(T('Paused', 'Pauze'), T('Tap to continue', 'Tik om verder te gaan')); } });

      /* ---------- geometry ---------- */
      const bottomY = (gl) => TY - gl.s.foot; // the inside bottom
      const rimY = (gl) => bottomY(gl) - gl.s.gh;
      const levelH = (gl) => levelOf(gl.kind, gl.vol);
      const swingX = (gl) => TAPX + (gl.swing ? Math.sin(gl.ph) * gl.amp : 0);

      /** Judges a glass once its water has settled. */
      function judge(gl) {
        const f = levelH(gl) / gl.s.gh, [lo, hi, mid, hb] = band(gl);
        let res;
        if (gl.over) res = 'over';
        else if (f < lo) res = 'low';
        else if (f > hi) res = 'high';
        else res = 'ok';
        gl.res = res; gl.resT = 0;
        if (res === 'ok') {
          const acc = Math.max(0, 1 - Math.abs(f - mid) / hb), pts = 10 + Math.round(10 * acc), perfect = acc >= 0.75;
          points += pts; filled++;
          if (perfect) { perfects++; run++; bestRun = Math.max(bestRun, run); } else run = 0;
          gl.pts = pts; gl.perfect = perfect;
          pop = { text: (perfect ? T('Perfect', 'Perfect') + ' ' : '') + '+' + pts, t: 1, x: gl.x };
          ctx.tone(perfect ? 880 : 660, 0.1, 'triangle', 0.07); ctx.vibrate(12);
        } else {
          missed++; run = 0; lives--;
          ctx.sfx.bad(); ctx.vibrate([20, 40, 20]);
        }
        bar.set('s', points); bar.set('g', lvl ? done() + '/' + LN : filled);
        if (!lvl && points > best && best) bar.set('b', points);
        if (lives <= 0) return end(false);
        if (lvl && done() >= LN) return end(true);
        return null;
      }
      const data = () => ({ filled, missed, perfects, bestRun, spilled: Math.round(spilled) });
      function end(won) {
        state = 'over'; pouring = false;
        if (!lvl) ctx.setBest(bestKey, points, 'max');
        const stats = [[T('Glasses', 'Glazen'), filled], ['Perfect', perfects], [T('Best run', 'Langste reeks'), bestRun], [T('Points', 'Punten'), points]];
        ctx.timeout(() => ctx.finish({
          win: lvl ? won : points > 0 ? true : undefined, score: points, data: data(),
          title: lvl ? (won ? T('All glasses filled', 'Alle glazen gevuld') : T('Not quite', 'Niet gehaald')) : points > best && best ? T('New best', 'Nieuw record') : T('Last round', 'Laatste ronde'),
          text: T('You filled ' + filled + (filled === 1 ? ' glass' : ' glasses') + ' for ' + points + ' points.', 'Je vulde ' + filled + (filled === 1 ? ' glas' : ' glazen') + ' voor ' + points + ' punten.'),
          stats,
        }), won ? 900 : 1300);
      }

      // for tests
      wrap.fg = {
        glasses, get cur() { return cur; }, get state() { return state; }, get points() { return points; }, get filled() { return filled; }, get missed() { return missed; }, get lives() { return lives; }, get tank() { return tank; },
        band, levelOf, volOf, judge, start: press,
        /** Pours an exact volume straight into the current glass (as if the stream had landed) and lets it settle. */
        fill(vol) { const gl = glasses[cur]; if (!gl || state !== 'pour') return false; gl.vol = Math.min(gl.cap, vol); gl.over = vol > gl.cap; gl.poured = true; state = 'settle'; settleT = 0; return true; },
      };

      /* ---------- the water ---------- */
      function emit(dt) {
        let vol = ctx.tune('flow') * dt;
        if (tank !== Infinity) { vol = Math.min(vol, tank); tank -= vol; }
        if (vol <= 0) return false;
        parcels.push({ x: TAPX + (calm ? 0 : Math.sin(t * 40) * 0.8), y: NOZ, vy: V0, vol, id: streamId, into: null });
        return true;
      }
      function landIn(gl, p) {
        gl.vol += p.vol;
        gl.wob = Math.min(3.5, gl.wob + p.vol * 0.002);
        if (gl.vol > gl.cap) { const extra = gl.vol - gl.cap; gl.vol = gl.cap; gl.over = true; gl.spill += extra; spilled += extra; }
        if (!calm && fx(0, 1) < 0.25) drops.push({ x: p.x + fx(-6, 6), y: p.y, vx: fx(-40, 40), vy: fx(-110, -50), life: 0.4, floor: p.y + 1 });
      }
      function moveWater(dt) {
        const grav = ctx.tune('grav');
        for (const p of parcels) {
          const y0 = p.y;
          p.vy += grav * dt; p.y += p.vy * dt;
          if (!p.into) {
            // crossing the rim of a glass: in through the mouth, or onto the rim and the table
            for (const gl of glasses) {
              if (gl.res || gl.x < -100 || gl.x > W + 100) continue;
              const ry = rimY(gl);
              if (y0 < ry && p.y >= ry) {
                const mouth = gl.s.hw(gl.s.gh);
                if (Math.abs(p.x - gl.x) < mouth - 1) p.into = gl;
                else if (Math.abs(p.x - gl.x) < mouth + WALL + 2) { p.dead = true; spilled += p.vol; if (!calm) drops.push({ x: p.x, y: ry, vx: (p.x < gl.x ? -1 : 1) * fx(40, 90), vy: fx(-120, -40), life: 0.5 }); }
              }
            }
          }
          if (p.into) {
            const gl = p.into, surf = bottomY(gl) - levelH(gl);
            p.x += (gl.x - (p.lastGx == null ? gl.x : p.lastGx)); p.lastGx = gl.x; // inside the glass the water moves along with it
            if (p.y >= surf) { landIn(gl, p); p.dead = true; }
          } else if (!p.dead && p.y >= TY) {
            p.dead = true; spilled += p.vol;
            if (!calm && fx(0, 1) < 0.3) drops.push({ x: p.x, y: TY, vx: fx(-70, 70), vy: fx(-120, -40), life: 0.4 });
          }
        }
        parcels = parcels.filter((p) => !p.dead);
      }
      const inFlight = (gl) => parcels.some((p) => p.into === gl || (!p.into && p.y < rimY(gl) && Math.abs(p.x - gl.x) < gl.s.hw(gl.s.gh) + WALL + 4));

      ctx.loop((dt) => {
        if (paused) { draw(); return; }
        t += dt;
        const holding = pDown || btn.held('pour');
        if (btn.pressed('pour')) press();
        if (needRelease && !holding) needRelease = false;
        const want = holding && !needRelease;
        const gl = glasses[cur];
        if (state === 'in' || state === 'out') {
          slideT += dt * 1.8;
          const k = Math.min(1, slideT), e = 1 - (1 - k) * (1 - k);
          if (state === 'in') { gl.x = W + 80 + (swingX(gl) - W - 80) * e; if (k >= 1) state = 'pour'; }
          else {
            gl.x = gl.x0 + (-90 - gl.x0) * k * k;
            if (k >= 1) {
              cur++;
              const nx = glassAt(cur);
              if (!nx) return end(true);
              state = 'in'; slideT = 0; needRelease = holding;
            }
          }
        } else if (state === 'pour') {
          if (gl.swing) { gl.ph += dt * gl.sp * ctx.tune('swing'); gl.x = swingX(gl); }
          if (want) { pouring = emit(dt); if (pouring) { gl.poured = true; ctx.tutorialStep('pour'); } }
          else if (gl.poured) { pouring = false; state = 'settle'; settleT = 0; streamId++; }
          if (tank !== Infinity && tank <= 1 && !gl.poured) { state = 'settle'; settleT = 0; }
        } else if (state === 'settle') {
          pouring = false;
          if (gl.swing) { gl.ph += dt * gl.sp * ctx.tune('swing'); gl.x = swingX(gl); }
          if (!inFlight(gl)) settleT += dt;
          if (settleT > 0.45) {
            judge(gl);
            if (state === 'settle') { state = 'out'; slideT = 0; gl.x0 = gl.x; }
          }
        } else if (state === 'belt') {
          const speed = 46 + 10 * LD;
          for (const b of glasses) if (!b.gone) b.x -= speed * dt;
          if (want) pouring = emit(dt); else { if (pouring) streamId++; pouring = false; }
          // a glass that has passed the tap is judged once its water has landed
          for (const b of glasses) {
            if (b.res || b.x > TAPX - 70 || inFlight(b)) continue;
            judge(b);
            if (state !== 'belt') break;
          }
          if (state === 'belt' && glasses.every((b) => b.res)) end(true);
        }
        moveWater(dt);
        for (const b of glasses) { b.wob *= Math.exp(-2.5 * dt); if (b.res) b.resT += dt; }
        for (const d of drops) { d.vy += 900 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt; if (d.y > (d.floor || TY)) d.life = 0; }
        drops = drops.filter((d) => d.life > 0);
        if (pop) { pop.t -= dt * 0.9; if (pop.t <= 0) pop = null; }
        draw();
      });

      /* ---------- drawing ---------- */
      const outlined = (text, x, y, size, fill) => { g.font = '800 ' + size + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = Math.max(4, size / 7); g.strokeStyle = '#231F2A'; g.strokeText(text, x, y); g.fillStyle = fill; g.fillText(text, x, y); };
      const world = lvl ? Math.floor(((ctx.session.level || 1) - 1) / 10) % 4 : 0;
      const WALLS = [['#F4ECD8', '#E6DCC4'], ['#4B3F5E', '#3E3350'], ['#DCEBEA', '#C8DDDB'], ['#F3D9E4', '#E7C3D3']];
      function drawRoom() {
        const [a, b] = WALLS[world];
        g.fillStyle = a; g.fillRect(0, 0, W, H);
        // wall tiles
        g.strokeStyle = b; g.lineWidth = 2;
        for (let y = 24; y < TY; y += 36) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
        for (let y = 24, r = 0; y < TY; y += 36, r++) for (let x = (r % 2) * 18; x < W; x += 36) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, Math.min(TY, y + 36)); g.stroke(); }
        // the table or the belt
        if (belt) {
          g.fillStyle = '#5E5670'; g.fillRect(0, TY, W, 22);
          g.fillStyle = '#3E3A4C';
          const off = (t * (46 + 10 * LD)) % 24;
          for (let x = -off; x < W; x += 24) g.fillRect(x, TY + 4, 12, 4);
          g.strokeStyle = '#231F2A'; g.lineWidth = 2; g.strokeRect(-2, TY, W + 4, 22);
          g.fillStyle = '#8A8199'; for (let x = 20; x < W; x += 50) { g.beginPath(); g.arc(x, TY + 34, 9, 0, 7); g.fill(); g.stroke(); }
          g.fillStyle = '#4A4060'; g.fillRect(0, TY + 46, W, H - TY - 46);
        } else {
          g.fillStyle = '#C98A4B'; g.fillRect(0, TY, W, 16);
          g.fillStyle = '#A8743F'; g.fillRect(0, TY + 16, W, H - TY - 16);
          g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, TY + 2, W, 3);
          g.strokeStyle = '#231F2A'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, TY); g.lineTo(W, TY); g.moveTo(0, TY + 16); g.lineTo(W, TY + 16); g.stroke();
        }
      }
      function drawTap() {
        g.lineWidth = 2; g.strokeStyle = '#231F2A';
        g.fillStyle = '#9AA0B8';
        g.fillRect(TAPX - 12, -4, 24, 60); g.strokeRect(TAPX - 12, -4, 24, 60);
        g.beginPath(); g.roundRect(TAPX - 22, 50, 44, 34, 8); g.fill(); g.stroke();
        g.fillRect(TAPX - 9, 82, 18, NOZ - 82); g.strokeRect(TAPX - 9, 82, 18, NOZ - 82);
        g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(TAPX - 7, 2, 4, 48); g.fillRect(TAPX - 16, 56, 4, 22);
        // the handle turns when the tap is open
        g.save(); g.translate(TAPX, 50); g.rotate(pouring ? -0.6 : 0);
        g.fillStyle = '#E8604C'; g.beginPath(); g.roundRect(-30, -10, 60, 10, 5); g.fill(); g.stroke();
        g.restore();
      }
      function glassPath(gl, inset) {
        const s = gl.s, yb = bottomY(gl), x = gl.x;
        g.beginPath();
        for (let hh = 0; hh <= s.gh; hh += 4) g.lineTo(x - s.hw(Math.min(hh, s.gh)) - inset, yb - hh);
        g.lineTo(x - s.hw(s.gh) - inset, yb - s.gh);
        g.lineTo(x + s.hw(s.gh) + inset, yb - s.gh);
        for (let hh = s.gh; hh >= 0; hh -= 4) g.lineTo(x + s.hw(hh) + inset, yb - hh);
        g.lineTo(x + s.hw(0) + inset, yb + inset);
        g.lineTo(x - s.hw(0) - inset, yb + inset);
        g.closePath();
      }
      function drawGlass(gl) {
        const s = gl.s, x = gl.x, yb = bottomY(gl);
        if (x < -100 || x > W + 100) return;
        g.lineWidth = 2; g.strokeStyle = '#231F2A';
        // shadow on the table
        g.fillStyle = 'rgba(35,31,42,.2)'; g.beginPath(); g.ellipse(x, TY + 1, s.hw(0) + 16, 4, 0, 0, 7); g.fill();
        // foot and stem
        if (s.stem) {
          g.fillStyle = 'rgba(230,243,245,.85)';
          g.beginPath(); g.ellipse(x, TY - 3, 26, 5, 0, 0, 7); g.fill(); g.stroke();
          g.fillRect(x - 3, yb, 6, TY - yb - 5); g.strokeRect(x - 3, yb + 2, 6, TY - yb - 7);
        }
        if (s.handle) { g.strokeStyle = '#231F2A'; g.lineWidth = 8; g.beginPath(); g.arc(x + s.hw(50) + 8, yb - 50, 18, -1.2, 1.2); g.stroke(); g.strokeStyle = '#F4ECD8'; g.lineWidth = 4; g.stroke(); g.lineWidth = 2; g.strokeStyle = '#231F2A'; }
        // the glass itself, then the water inside
        glassPath(gl, WALL);
        g.fillStyle = s.handle ? 'rgba(244,236,216,.65)' : 'rgba(230,243,245,.55)'; g.fill();
        const lh = levelH(gl);
        // the band: a striped zone with ticks on both sides, so it reads without colour
        const [lo, hi] = band(gl), y1 = yb - hi * s.gh, y2 = yb - lo * s.gh;
        g.save(); glassPath(gl, 0); g.clip();
        g.fillStyle = 'rgba(242,198,65,.28)'; g.fillRect(x - 80, y1, 160, y2 - y1);
        if (lh > 0) {
          g.fillStyle = 'rgba(91,184,232,.82)';
          g.beginPath();
          const wob = calm ? 0 : gl.wob;
          for (let hh = 0; hh <= lh; hh += 3) g.lineTo(x - s.hw(hh) - 1, yb - hh);
          const top = yb - lh, wl = s.hw(lh) + 1;
          for (let k = 0; k <= 12; k++) { const xx = x - wl + (2 * wl * k) / 12; g.lineTo(xx, top + Math.sin(t * 14 + k * 0.9) * wob); }
          for (let hh = lh; hh >= 0; hh -= 3) g.lineTo(x + s.hw(hh) + 1, yb - hh);
          g.lineTo(x + s.hw(0) + 1, yb + 2); g.lineTo(x - s.hw(0) - 1, yb + 2);
          g.closePath(); g.fill();
          g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; g.beginPath();
          for (let k = 0; k <= 12; k++) { const xx = x - wl + (2 * wl * k) / 12; g.lineTo(xx, top + Math.sin(t * 14 + k * 0.9) * wob + 1); }
          g.stroke();
          g.fillStyle = 'rgba(255,255,255,.25)'; for (let k = 0; k < 3; k++) { const by = yb - ((t * 30 + k * 37 + gl.mid * 100) % Math.max(1, lh)); g.beginPath(); g.arc(x - 6 + k * 6, by, 1.8, 0, 7); g.fill(); }
        }
        g.strokeStyle = '#231F2A'; g.lineWidth = 1.6; g.setLineDash([5, 4]);
        g.beginPath(); g.moveTo(x - 80, y1); g.lineTo(x + 80, y1); g.moveTo(x - 80, y2); g.lineTo(x + 80, y2); g.stroke();
        g.setLineDash([]);
        g.restore();
        // ticks outside the glass
        for (const side of [-1, 1]) {
          const wx1 = x + side * (s.hw(hi * s.gh) + WALL + 3), wx2 = x + side * (s.hw(lo * s.gh) + WALL + 3);
          g.fillStyle = '#F2C641'; g.strokeStyle = '#231F2A'; g.lineWidth = 1.6;
          g.beginPath(); g.moveTo(wx1, y1); g.lineTo(wx1 + side * 8, y1 - 4); g.lineTo(wx1 + side * 8, y1 + 4); g.closePath(); g.fill(); g.stroke();
          g.beginPath(); g.moveTo(wx2, y2); g.lineTo(wx2 + side * 8, y2 - 4); g.lineTo(wx2 + side * 8, y2 + 4); g.closePath(); g.fill(); g.stroke();
        }
        // glass outline and a glint
        glassPath(gl, WALL);
        g.strokeStyle = '#231F2A'; g.lineWidth = 2; g.stroke();
        glassPath(gl, 0); g.strokeStyle = 'rgba(35,31,42,.35)'; g.lineWidth = 1; g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x - s.hw(s.gh * 0.8) + 3, yb - s.gh * 0.8); g.lineTo(x - s.hw(s.gh * 0.35) + 3, yb - s.gh * 0.35); g.stroke(); g.lineCap = 'butt';
        // overflow: water running down the outside
        if (gl.over) {
          g.fillStyle = 'rgba(91,184,232,.8)';
          for (const side of [-1, 1]) { const ox = x + side * (s.hw(s.gh) + WALL); g.beginPath(); g.moveTo(ox, rimY(gl)); g.quadraticCurveTo(ox + side * 4, (rimY(gl) + TY) / 2, ox + side * 2, TY); g.lineTo(ox - side * 3, TY); g.quadraticCurveTo(ox, (rimY(gl) + TY) / 2, ox - side * 2, rimY(gl)); g.closePath(); g.fill(); }
          g.beginPath(); g.ellipse(x, TY + 2, s.hw(s.gh) + 20, 4, 0, 0, 7); g.fill();
        }
        // the verdict
        if (gl.res) {
          const ok = gl.res === 'ok', y = rimY(gl) - 26 - (calm ? 0 : Math.min(1, gl.resT * 3) * 6);
          const text = ok ? (gl.perfect ? '✓ ' + T('Perfect', 'Perfect') : '✓ ' + T('Good', 'Goed')) : gl.res === 'over' ? '✗ ' + T('Overflow', 'Overgelopen') : gl.res === 'low' ? '✗ ' + T('Too little', 'Te weinig') : '✗ ' + T('Too much', 'Te veel');
          g.font = '800 14px system-ui, sans-serif';
          const w = g.measureText(text).width + 16;
          g.fillStyle = ok ? '#8FD07A' : '#F29E6D'; g.strokeStyle = '#231F2A'; g.lineWidth = 2;
          g.beginPath(); g.roundRect(x - w / 2, y - 14, w, 22, 11); g.fill(); g.stroke();
          g.fillStyle = '#231F2A'; g.textAlign = 'center'; g.fillText(text, x, y + 2);
        }
      }
      function drawStream() {
        // the parcels of one pour make one stream; a gap in time or a landing breaks it
        g.strokeStyle = 'rgba(91,184,232,.9)'; g.lineCap = 'round';
        for (let i = 1; i < parcels.length; i++) {
          const a = parcels[i - 1], b = parcels[i];
          if (a.id !== b.id || a.y - b.y > 40) continue;
          g.lineWidth = Math.max(3, 7 - (b.y - NOZ) * 0.006);
          g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        }
        if (pouring && parcels.length) { const b = parcels[parcels.length - 1]; g.lineWidth = 7; g.beginPath(); g.moveTo(TAPX, NOZ); g.lineTo(b.x, b.y); g.stroke(); }
        g.lineCap = 'butt';
        g.fillStyle = 'rgba(91,184,232,.9)';
        for (const d of drops) { g.beginPath(); g.arc(d.x, d.y, 2.4, 0, 7); g.fill(); }
      }
      function heart(x, y, full) {
        g.beginPath(); g.moveTo(x, y + 6); g.bezierCurveTo(x - 10, y - 2, x - 6, y - 9, x, y - 4); g.bezierCurveTo(x + 6, y - 9, x + 10, y - 2, x, y + 6); g.closePath();
        g.fillStyle = full ? '#E8604C' : 'rgba(255,255,255,.6)'; g.fill(); g.strokeStyle = '#231F2A'; g.lineWidth = 1.8; g.stroke();
      }
      function draw() {
        drawRoom();
        for (const gl of glasses) drawGlass(gl);
        drawStream();
        drawTap();
        // lives (hearts) and the glass count
        const maxL = lvl ? 1 + opt('miss', 0) : ctx.tune('lives');
        for (let i = 0; i < maxL; i++) heart(22 + i * 22, 24, i < lives);
        g.font = '800 15px system-ui, sans-serif'; g.textAlign = 'right'; g.fillStyle = world === 1 ? '#FBF6EA' : '#231F2A';
        g.fillText(lvl ? Math.min(done() + (state === 'over' ? 0 : 1), LN) + '/' + LN : '#' + (done() + 1), W - 12, 30);
        // a limited tank: a gauge with the share that is left
        if (tank !== Infinity) {
          const k = Math.max(0, tank / tankMax), x = W - 40, y = 48, hh = 120;
          g.fillStyle = 'rgba(255,255,255,.75)'; g.strokeStyle = '#231F2A'; g.lineWidth = 2;
          g.beginPath(); g.roundRect(x, y, 26, hh, 8); g.fill();
          g.fillStyle = '#5BB8E8'; g.fillRect(x + 3, y + 3 + (hh - 6) * (1 - k), 20, (hh - 6) * k);
          g.beginPath(); g.roundRect(x, y, 26, hh, 8); g.stroke();
          outlined(Math.round(k * 100) + '%', x + 13, y + hh + 18, 13, '#FBF6EA');
        }
        if (pop) outlined(pop.text, Math.max(70, Math.min(W - 70, pop.x)), 150 - (calm ? 0 : (1 - pop.t) * 16), 20, '#F2C641');
      }
      draw();
    },
  });
})(window.App);
