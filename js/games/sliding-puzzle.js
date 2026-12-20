(function () {
  const T = App.T;
  const css = `
  .sp { --sp-sh: var(--ill-shadow); --g: clamp(4px, 1.3vw, 6px); --sp-grain: repeating-linear-gradient(97deg, transparent 0 6px, rgba(110, 62, 20, .1) 6px 7.5px, transparent 7.5px 15px, rgba(255, 240, 210, .18) 15px 16px);
    position: relative; width: min(100%, 440px); aspect-ratio: 1; padding: clamp(14px, 4.2vw, 20px); box-sizing: border-box; border-radius: 14px; touch-action: none; container-type: inline-size;
    border: 2px solid var(--ill-ink); background: var(--sp-grain), var(--p-wood-d); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .22), 0 4px 0 var(--sp-sh); }
  [data-theme="dark"] .sp { --sp-sh: rgba(0, 0, 0, .55); }
  .sp::before { content: ""; position: absolute; inset: clamp(9px, 2.8vw, 14px); border-radius: 8px; border: 2px solid var(--ill-ink); background: color-mix(in srgb, var(--ill-ink) 55%, var(--p-wood-d)); box-shadow: inset 0 4px 0 rgba(0, 0, 0, .3); }
  .sp-in { position: absolute; inset: clamp(14px, 4.2vw, 20px); }
  .sp-t { all: unset; box-sizing: border-box; position: absolute; left: 0; top: 0; width: calc((100% - (var(--n) - 1) * var(--g)) / var(--n)); height: calc((100% - (var(--n) - 1) * var(--g)) / var(--n));
    transform: translate(calc(var(--x) * (100% + var(--g))), calc(var(--y) * (100% + var(--g)))); transition: transform var(--sp-glide, .14s) var(--ease), background .3s, color .3s; cursor: pointer;
    display: grid; place-items: center; border-radius: 7px; border: 2px solid var(--ill-ink); background: var(--sp-grain), var(--p-wood);
    box-shadow: inset 0 -4px 0 color-mix(in srgb, var(--p-wood-d) 80%, transparent), inset 0 2px 0 rgba(255, 240, 210, .45);
    font-weight: 800; letter-spacing: -.02em; font-variant-numeric: tabular-nums; color: var(--ill-ink); font-size: calc(36cqw / var(--n)); text-shadow: 0 1.5px 0 rgba(255, 240, 210, .55); }
  .sp-t.ok { color: var(--p-blue); }
  .sp-t.ok::after { content: ""; position: absolute; bottom: 13%; width: 16%; height: 4px; border-radius: 2px; background: currentColor; }
  .sp-t:focus-visible { outline: 3px solid var(--p-yellow); outline-offset: 1px; }
  .sp.done .sp-t { background: var(--sp-grain), var(--p-yellow); color: var(--ill-ink); box-shadow: inset 0 -4px 0 var(--p-orange), inset 0 2px 0 rgba(255, 255, 255, .5); }
  .sp.done .sp-t::after { display: none; }
  .sp-hint { font-size: 12.5px; color: var(--muted); text-align: center; }
  .sp-t.pic { color: transparent; text-shadow: none; background-repeat: no-repeat; }
  .sp-t.pic i { position: absolute; left: 5px; top: 3px; font-style: normal; font-size: 11px; font-weight: 800; color: rgba(255, 255, 255, .92); text-shadow: 0 1px 0 rgba(0, 0, 0, .55); }
  .sp-t.pic.ok::after { display: none; }
  .sp.done .sp-t.pic { background-color: transparent; box-shadow: none; border-color: transparent; border-radius: 0; }
  .sp.done .sp-t.pic i { display: none; }
  .sp-t.col { color: transparent; text-shadow: none; background: var(--sp-grain), var(--tc); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, .18), inset 0 2px 0 rgba(255, 255, 255, .35); }
  .sp-t.col.ok::after { background: rgba(255, 255, 255, .8); }
  .sp.done .sp-t.col { background: var(--sp-grain), var(--tc); }
  .sp-goal { display: flex; align-items: center; gap: 10px; font-size: 12.5px; color: var(--muted); }
  .sp-goal .mini { display: grid; width: 54px; height: 54px; gap: 2px; padding: 3px; box-sizing: border-box; border: 2px solid var(--ill-ink); border-radius: 6px; background: var(--p-wood-d); }
  .sp-goal .mini i { border-radius: 2px; }
  .sp-goal .pic { width: 54px; height: 54px; border: 2px solid var(--ill-ink); border-radius: 6px; background-size: cover; }
  `;

  /* Pictures for the Picture variant: hand-drawn scenes (viewBox 0 0 100 100). */
  const K = '#231F2A';
  const PICS = [
    [T('Sunset', 'Zonsondergang'), `<rect width="100" height="100" fill="#F6C76B"/><rect width="100" height="38" fill="#EE8E33"/><rect y="38" width="100" height="16" fill="#F2A65A"/><circle cx="50" cy="56" r="17" fill="#D6453D" stroke="${K}" stroke-width="2"/><path d="M0 62h100v38H0z" fill="#3A78C9" stroke="${K}" stroke-width="2"/><path d="M14 72h20M58 70h26M30 82h28M70 86h18M8 92h14" stroke="#F6EBD3" stroke-width="2.5" stroke-linecap="round"/><path d="M0 62c14-10 26-12 38-4c-12 2-24 4-38 4zM100 62c-16-12-30-12-40-3c12 1 26 3 40 3z" fill="#4E9F5E" stroke="${K}" stroke-width="2"/><path d="M16 20l5-3 5 3M66 14l5-3 5 3M78 26l4-2 4 2" fill="none" stroke="${K}" stroke-width="2" stroke-linecap="round"/>`],
    [T('Cottage', 'Huisje'), `<rect width="100" height="100" fill="#A9D4F0"/><circle cx="82" cy="18" r="9" fill="#F2C641" stroke="${K}" stroke-width="2"/><path d="M0 74h100v26H0z" fill="#4E9F5E" stroke="${K}" stroke-width="2"/><rect x="22" y="46" width="44" height="34" fill="#F6EBD3" stroke="${K}" stroke-width="2.5"/><path d="M16 48l28-24 28 24z" fill="#D6453D" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/><rect x="38" y="60" width="12" height="20" fill="#8A5A35" stroke="${K}" stroke-width="2"/><rect x="27" y="53" width="9" height="9" fill="#3A78C9" stroke="${K}" stroke-width="2"/><rect x="53" y="53" width="9" height="9" fill="#3A78C9" stroke="${K}" stroke-width="2"/><rect x="56" y="26" width="7" height="12" fill="#8A5A35" stroke="${K}" stroke-width="2"/><rect x="80" y="52" width="6" height="26" fill="#8A5A35" stroke="${K}" stroke-width="2"/><circle cx="83" cy="46" r="13" fill="#2E9C9A" stroke="${K}" stroke-width="2.5"/><path d="M8 30c4-4 10-4 14 0c3-3 8-2 9 2H6c-1-1 0-2 2-2z" fill="#fff" stroke="${K}" stroke-width="1.8"/>`],
    [T('Sailboat', 'Zeilboot'), `<rect width="100" height="100" fill="#BDE3F2"/><path d="M10 22c3-5 10-6 14-2c3-4 10-3 11 2z" fill="#fff" stroke="${K}" stroke-width="1.8"/><path d="M62 14c3-5 10-6 14-2c3-4 10-3 11 2z" fill="#fff" stroke="${K}" stroke-width="1.8"/><path d="M0 66h100v34H0z" fill="#22324F"/><path d="M0 66c8 4 17 4 25 0s17-4 25 0 17 4 25 0 17-4 25 0v8H0z" fill="#3A78C9"/><path d="M50 18v46" stroke="${K}" stroke-width="2.5"/><path d="M52 20l28 40H52z" fill="#F6EBD3" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/><path d="M48 26L26 58h22z" fill="#D6453D" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/><path d="M20 62h62l-9 12H29z" fill="#8A5A35" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/><path d="M50 18l10 4-10 4" fill="#F2C641" stroke="${K}" stroke-width="2"/><path d="M14 86h14M60 84h20M34 92h18" stroke="#BDE3F2" stroke-width="2.5" stroke-linecap="round"/>`],
    [T('Fish', 'Vis'), `<rect width="100" height="100" fill="#2E9C9A"/><path d="M0 88c10-6 20-6 30 0s20 6 30 0 20-6 40 0v12H0z" fill="#E7C595" stroke="${K}" stroke-width="2"/><path d="M12 92c0-10 4-16 4-24M20 94c0-8-3-12-2-18" stroke="#4E9F5E" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M22 48c10-18 38-20 52 0c-14 20-42 18-52 0z" fill="#EE8E33" stroke="${K}" stroke-width="2.5"/><path d="M74 48l16-14v28z" fill="#F2C641" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/><path d="M44 34v28M54 36v24" stroke="#F6EBD3" stroke-width="4"/><circle cx="32" cy="45" r="3.4" fill="#fff" stroke="${K}" stroke-width="2"/><circle cx="32" cy="45" r="1.4" fill="${K}"/><path d="M42 30l8-10 8 12" fill="#D6453D" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><g fill="none" stroke="#F6EBD3" stroke-width="2"><circle cx="16" cy="32" r="3"/><circle cx="12" cy="20" r="4"/><circle cx="18" cy="10" r="2.5"/><circle cx="82" cy="16" r="3"/></g>`],
    [T('Rocket', 'Raket'), `<rect width="100" height="100" fill="#22324F"/><g fill="#F2C641"><circle cx="14" cy="16" r="2"/><circle cx="80" cy="12" r="2.4"/><circle cx="88" cy="44" r="1.8"/><circle cx="10" cy="60" r="2.2"/><circle cx="24" cy="86" r="1.6"/><circle cx="84" cy="80" r="2"/></g><circle cx="22" cy="36" r="9" fill="#E0679A" stroke="${K}" stroke-width="2"/><path d="M13 36c4-2 14-2 18 0" stroke="${K}" stroke-width="1.6" fill="none"/><path d="M50 12c12 10 14 30 10 50H40c-4-20-2-40 10-50z" fill="#F6EBD3" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/><path d="M50 12c5 4 8 8 9 14H41c1-6 4-10 9-14z" fill="#D6453D" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="50" cy="38" r="6" fill="#3A78C9" stroke="${K}" stroke-width="2.5"/><path d="M40 48l-10 16h11zM60 48l10 16H59z" fill="#D6453D" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/><path d="M42 62c2 10 4 16 8 22 4-6 6-12 8-22z" fill="#EE8E33" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/><path d="M46 64c1 6 2 9 4 12 2-3 3-6 4-12z" fill="#F2C641"/>`],
    [T('Mushroom', 'Paddenstoel'), `<rect width="100" height="100" fill="#DCEFD8"/><path d="M0 76h100v24H0z" fill="#4E9F5E" stroke="${K}" stroke-width="2"/><path d="M8 76l3-8 3 8M84 76l3-9 3 9M64 78l2-6 2 6" fill="#2E7D4A" stroke="${K}" stroke-width="1.6"/><path d="M40 52h20l3 26H37z" fill="#F6EBD3" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/><path d="M14 52c0-22 16-34 36-34s36 12 36 34z" fill="#D6453D" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/><g fill="#F6EBD3" stroke="${K}" stroke-width="1.8"><circle cx="34" cy="34" r="5"/><circle cx="54" cy="27" r="4"/><circle cx="70" cy="40" r="5"/><circle cx="24" cy="46" r="3"/><circle cx="48" cy="44" r="3.5"/></g><circle cx="46" cy="64" r="2" fill="${K}"/><circle cx="54" cy="64" r="2" fill="${K}"/><path d="M80 12l3 3M86 8l-1 5M90 16l-5 1" stroke="#EE8E33" stroke-width="2" stroke-linecap="round"/>`],
    [T('Owl', 'Uil'), `<rect width="100" height="100" fill="#3B2E5A"/><circle cx="80" cy="20" r="11" fill="#F6EBD3" stroke="${K}" stroke-width="2"/><circle cx="76" cy="17" r="2.5" fill="#E5D8BC"/><g fill="#F2C641"><circle cx="12" cy="12" r="1.8"/><circle cx="30" cy="22" r="1.4"/><circle cx="58" cy="8" r="1.6"/></g><path d="M0 82c30-6 70-6 100 0" stroke="#8A5A35" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M28 80c-4-30 6-48 22-48s26 18 22 48z" fill="#8A5A35" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/><path d="M30 36l4-12 8 9M70 36l-4-12-8 9" fill="#8A5A35" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/><path d="M36 60c4 12 24 12 28 0c-2 14-26 14-28 0z" fill="#E7C595" stroke="${K}" stroke-width="2"/><circle cx="40" cy="46" r="8" fill="#F6EBD3" stroke="${K}" stroke-width="2.5"/><circle cx="60" cy="46" r="8" fill="#F6EBD3" stroke="${K}" stroke-width="2.5"/><circle cx="40" cy="46" r="3.5" fill="${K}"/><circle cx="60" cy="46" r="3.5" fill="${K}"/><path d="M47 53l3 6 3-6z" fill="#EE8E33" stroke="${K}" stroke-width="1.8" stroke-linejoin="round"/><path d="M40 80l-2 5M46 80l0 5M56 80l0 5M62 80l2 5" stroke="#F2C641" stroke-width="2.5" stroke-linecap="round"/>`],
    [T('Windmill', 'Molen'), `<rect width="100" height="100" fill="#BFE1F5"/><path d="M0 70h100v30H0z" fill="#4E9F5E" stroke="${K}" stroke-width="2"/><g stroke="${K}" stroke-width="1.6"><circle cx="10" cy="82" r="3" fill="#D6453D"/><circle cx="22" cy="88" r="3" fill="#F2C641"/><circle cx="76" cy="84" r="3" fill="#E0679A"/><circle cx="88" cy="90" r="3" fill="#D6453D"/><circle cx="64" cy="92" r="3" fill="#F2C641"/><circle cx="14" cy="94" r="3" fill="#E0679A"/></g><path d="M40 82l4-40h12l4 40z" fill="#8A5A35" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/><path d="M40 44l10-10 10 10z" fill="#5E3B22" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/><rect x="46" y="66" width="8" height="16" fill="#F6EBD3" stroke="${K}" stroke-width="2"/><g fill="#F6EBD3" stroke="${K}" stroke-width="2" stroke-linejoin="round"><path d="M50 40L24 14l6-6 24 28z"/><path d="M50 40l26-26 6 6-28 24z"/><path d="M50 40L76 66l-6 6-24-28z"/><path d="M50 40L24 66l-6-6 28-24z"/></g><circle cx="50" cy="40" r="3.5" fill="#D6453D" stroke="${K}" stroke-width="2"/>`],
  ];
  const picUrl = (k) => 'url("data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">${PICS[k][1]}</svg>`) + '")';
  const COLORS = ['var(--p-red)', 'var(--p-orange)', 'var(--p-yellow)', 'var(--p-green)', 'var(--p-teal)', 'var(--p-blue)', 'var(--p-purple)', 'var(--p-pink)', 'var(--p-navy)'];
  const PATS = {
    rows: (r, c) => r, cols: (r, c) => c, diag: (r, c) => r + c,
    rings: (r, c, n) => Math.min(r, c, n - 1 - r, n - 1 - c), halves: (r, c, n) => (r < n / 2 ? 0 : 2) + (c < n / 2 ? 0 : 1),
  };
  const VARS = [['std', T('Numbers', 'Getallen')], ['col', T('Colours', 'Kleuren')], ['pic', T('Picture', 'Plaatje')], ['lim', T('Move limit', 'Zettenlimiet')]];
  const LIMIT = { 3: 70, 4: 220, 5: 550 };
  const FAIR = { 3: 30, 4: 90, 5: 200 };
  const SHUFFLE = { 3: 120, 4: 400, 5: 800 };
  /* Sandbox values (docs/game-contract.md). The shuffle is still made of random legal moves from the solved puzzle, so
     every shuffle stays solvable. glide is a feel setting: only how fast a tile slides on screen, not the moves. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'mix', name: T('Shuffle', 'Schudden'), desc: T('How many random moves shuffle the puzzle, compared to normal.', 'Met hoeveel willekeurige zetten de puzzel geschud wordt, vergeleken met normaal.'), min: 0.05, max: 3, step: 0.05, def: 1, restart: true, fmt: pct(1) },
    { key: 'lim', name: T('Move limit', 'Zettenlimiet'), desc: T('How many moves you get in the Move limit variant.', 'Hoeveel zetten je krijgt in de variant Zettenlimiet.'), min: 0.3, max: 3, step: 0.05, def: 1, fmt: pct(1) },
    { key: 'glide', name: T('Slide speed', 'Schuiftijd'), desc: T('How long a tile takes to slide on screen.', 'Hoe lang een tegel over het scherm schuift.'), min: 0, max: 400, step: 10, def: 140, feel: true, fmt: (v) => v + ' ms' },
  ];
  const vOpt = (ctx, k, d) => { const v = ctx.locked ? ((ctx.session.options || {})[k] ?? d) : ctx.setting(k, d); if (v !== d) ctx.option(k, v); return v; };
  const lvOpt = (ctx, k, d) => (ctx.locked && k in (ctx.session.options || {}) ? ctx.option(k, d) : d);

  /* ---------- Make: a sliding puzzle of your own (js/core/creator.js) ----------
     data: { v: 1, n: 3..5, kind: 'num' | 'col' | 'pic', pic?: picture (pic), cols?: [n*n-1 colours, goal per cell] (col),
             start: [tile per cell, 0 = the gap] }
     The check: the rules, and the parity proof that the start can be slid into the goal (with two tiles of one colour,
     any start of a colour pattern can). */
  const MK_SIZES = [[3, '3×3'], [4, '4×4'], [5, '5×5']];
  const MK_KINDS = [['num', T('Numbers', 'Getallen')], ['col', T('Colours', 'Kleuren')], ['pic', T('Picture', 'Plaatje')]];
  const solvedStart = (n) => App.range(n * n).map((i) => (i + 1) % (n * n));
  const patCols = (n, pat) => App.range(n * n - 1).map((c) => PATS[pat]((c / n) | 0, c % n, n) % COLORS.length);
  /** Can the start be slid into the goal? Permutation parity must match the gap's distance from its home. */
  function slideSolvable(d) {
    const N = d.n * d.n, goal = d.start.map((t) => (t === 0 ? N - 1 : t - 1));
    const seen = new Uint8Array(N);
    let cycles = 0;
    for (let i = 0; i < N; i++) { if (seen[i]) continue; cycles++; for (let j = i; !seen[j]; j = goal[j]) seen[j] = 1; }
    const gap = d.start.indexOf(0), dist = (d.n - 1 - ((gap / d.n) | 0)) + (d.n - 1 - (gap % d.n));
    if ((N - cycles) % 2 === dist % 2) return true;
    // a colour pattern: two tiles of the same colour can trade places, which flips the parity
    return d.kind === 'col' && new Set(d.cols).size < d.cols.length;
  }
  const slideSolved = (d) => {
    const N = d.n * d.n;
    if (d.kind !== 'col') return d.start.every((t, i) => t === (i + 1) % N);
    return d.start[N - 1] === 0 && d.start.every((t, i) => !t || d.cols[t - 1] === d.cols[i]);
  };
  function validateSlide(d) {
    if (!d || typeof d !== 'object' || ![3, 4, 5].includes(d.n)) return [T('The board must be 3×3, 4×4 or 5×5.', 'Het bord moet 3×3, 4×4 of 5×5 zijn.')];
    const N = d.n * d.n;
    if (!MK_KINDS.some(([k]) => k === d.kind)) return [T('Pick numbers, colours or a picture.', 'Kies getallen, kleuren of een plaatje.')];
    if (!Array.isArray(d.start) || d.start.length !== N || !d.start.every((t) => Number.isInteger(t) && t >= 0 && t < N) || new Set(d.start).size !== N) return [T('This puzzle is damaged.', 'Deze puzzel is beschadigd.')];
    if (d.kind === 'pic' && !(Number.isInteger(d.pic) && d.pic >= 0 && d.pic < PICS.length)) return [T('Pick a picture.', 'Kies een plaatje.')];
    if (d.kind === 'col') {
      if (!Array.isArray(d.cols) || d.cols.length !== N - 1 || !d.cols.every((c) => Number.isInteger(c) && c >= 0 && c < COLORS.length)) return [T('This puzzle is damaged.', 'Deze puzzel is beschadigd.')];
      if (new Set(d.cols).size < 2) return [T('Use at least two colours in the pattern.', 'Gebruik minstens twee kleuren in het patroon.')];
    }
    if (slideSolved(d)) return [T('The start is already solved. Shuffle it, or slide a few tiles.', 'Het begin is al opgelost. Schud het, of schuif een paar tegels.')];
    if (!slideSolvable(d)) return [T('This start can never be solved: swap two tiles (not the gap) to fix it.', 'Dit begin is nooit op te lossen: wissel twee tegels (niet het gat) om het te herstellen.')];
    return [];
  }
  function blankSlide(n) {
    n = [3, 4, 5].includes(+n) ? +n : 4;
    const d = { v: 1, n, kind: 'num', start: solvedStart(n) };
    shuffleStart(d, App.makeRng(App.randomSeed()));
    return d;
  }
  /** Shuffle the start with random legal slides from the goal, so it can always be solved. */
  function shuffleStart(d, rng) {
    const n = d.n, N = n * n, g = solvedStart(n);
    let gap = N - 1, prev = -1;
    const nbs = (c) => { const r = (c / n) | 0, k = c % n, o = []; if (r > 0) o.push(c - n); if (r < n - 1) o.push(c + n); if (k > 0) o.push(c - 1); if (k < n - 1) o.push(c + 1); return o; };
    const steps = { 3: 120, 4: 400, 5: 800 }[n];
    d.start = g;
    for (let s = 0; s < steps || slideSolved(d); s++) {
      const c = rng.pick(nbs(gap).filter((x) => x !== prev));
      g[gap] = g[c]; g[c] = 0; prev = gap; gap = c;
    }
  }
  const tileLook = (d, el, t) => {
    const n = d.n, tc = t - 1, x = tc % n, y = (tc / n) | 0;
    if (d.kind === 'pic') { el.style.backgroundImage = picUrl(d.pic); el.style.backgroundSize = n * 100 + '% ' + n * 100 + '%'; el.style.backgroundPosition = (x / (n - 1)) * 100 + '% ' + (y / (n - 1)) * 100 + '%'; }
    if (d.kind === 'col') el.style.setProperty('--tc', COLORS[d.cols[tc]]);
  };
  function slideEditor(root, ed) {
    const { h } = ed;
    const d = ed.data, n = d.n, N = n * n;
    let tab = d.kind === 'num' ? 'start' : ed.setting('mk-tab', 'goal'), tool = ed.setting('mk-tool', 'slide'), sel = -1, paint = 0, painting = null;
    const sizeCh = ed.choice(MK_SIZES, n, (v) => {
      const nd = { v: 1, n: v, kind: d.kind, start: solvedStart(v) };
      if (d.kind === 'pic') nd.pic = d.pic;
      if (d.kind === 'col') nd.cols = patCols(v, 'rows');
      shuffleStart(nd, App.makeRng(App.randomSeed()));
      ed.reset(nd);
    }, 'size');
    const kindCh = ed.choice(MK_KINDS, d.kind, (k) => {
      const nd = { v: 1, n, kind: k, start: d.start.slice() };
      if (k === 'pic') nd.pic = 0;
      if (k === 'col') nd.cols = patCols(n, 'rows');
      ed.reset(nd);
    }, 'kind');
    const tabs = d.kind === 'num' ? null : ed.seg([['goal', d.kind === 'pic' ? T('Picture', 'Plaatje') : T('Pattern', 'Patroon')], ['start', T('Start', 'Begin')]], tab, (v) => { tab = v; ed.setSetting('mk-tab', v); show(); });
    const status = h('p', { class: 'sp-mk-status', 'aria-live': 'polite' });

    /* the goal: a picture to pick, or a colour pattern to paint (the big view on the left, the tools in a panel beside it) */
    const goal = h('div', { class: 'sp-mk-goal' });
    const goalTools = [];
    let pcells = [];
    if (d.kind === 'pic') {
      const preview = h('div', { class: 'sp-mk-preview', 'aria-hidden': 'true', style: { backgroundImage: picUrl(d.pic) } });
      const pics = h('div', { class: 'sp-mk-pics' }, PICS.map((p, k) => h('button', { type: 'button', class: 'sp-mk-pic' + (k === d.pic ? ' on' : ''), 'aria-pressed': String(k === d.pic), 'aria-label': p[0], title: p[0], style: { backgroundImage: picUrl(k) },
        onclick: (e) => { d.pic = k; pics.querySelectorAll('.sp-mk-pic').forEach((b) => { b.classList.toggle('on', b === e.currentTarget); b.setAttribute('aria-pressed', String(b === e.currentTarget)); }); preview.style.backgroundImage = picUrl(k); ed.change(); render(); } })));
      goal.append(preview);
      goalTools.push(ed.hint(T('Pick the picture to put back together.', 'Kies het plaatje dat weer heel moet.')), pics);
    } else if (d.kind === 'col') {
      const pal = h('div', { class: 'sp-mk-pal' }, COLORS.map((c, k) => h('button', { type: 'button', class: k === paint ? 'on' : '', style: { background: c }, 'aria-label': T('colour ', 'kleur ') + (k + 1),
        onclick: (e) => { paint = k; pal.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.currentTarget)); } })));
      const grid = h('div', { class: 'sp-mk-pat', style: { gridTemplateColumns: `repeat(${n}, 1fr)` } });
      pcells = App.range(N).map((c) => {
        const b = h('button', { type: 'button', class: c === N - 1 ? 'gap' : '', disabled: c === N - 1, 'aria-label': c === N - 1 ? T('Gap', 'Gat') : T('Square ', 'Vak ') + (c + 1) });
        if (c < N - 1) {
          ed.on(b, 'pointerdown', (e) => { e.preventDefault(); painting = true; setCol(c); });
          ed.on(b, 'click', (e) => { if (e.detail === 0) setCol(c); });
        }
        grid.appendChild(b);
        return b;
      });
      ed.on(grid, 'pointermove', (e) => {
        if (!painting) return;
        const el = document.elementFromPoint(e.clientX, e.clientY), c = pcells.indexOf(el && el.closest('button'));
        if (c >= 0 && c < N - 1) setCol(c);
      });
      goal.append(grid);
      goalTools.push(ed.hint(T('Paint the pattern to recreate. Tiles of the same colour are interchangeable; the gap stays at the bottom right.', 'Schilder het patroon dat gelegd moet worden. Tegels met dezelfde kleur zijn uitwisselbaar; het gat blijft rechtsonder.')),
        pal,
        ed.tools(...[['rows', T('Rows', 'Rijen')], ['cols', T('Columns', 'Kolommen')], ['rings', T('Rings', 'Ringen')], ['diag', T('Diagonal', 'Schuin')], ['halves', T('Quarters', 'Kwarten')]].map(([p, label]) =>
          ed.btn(label, () => { d.cols = patCols(n, p); ed.data.cols = d.cols; ed.change(); render(); }, ''))));
    }
    function setCol(c) { if (d.cols[c] === paint) return; d.cols[c] = paint; ed.change(); render(); }
    ed.on(window, 'pointerup', () => { painting = null; });

    /* the start: slide like in the game, or swap any two squares */
    const toolSeg = ed.seg([['slide', T('Slide', 'Schuiven')], ['swap', T('Swap', 'Wisselen')]], tool, (v) => { tool = v; sel = -1; ed.setSetting('mk-tool', v); show(); render(); });
    const toolNote = ed.hint('');
    const inner = h('div', { class: 'sp-in' });
    const board = h('div', { class: 'sp board sp-mk-board', style: { '--n': n } }, inner);
    const tiles = [];
    for (let t = 0; t < N; t++) {
      const el = h('button', { type: 'button', class: t === 0 ? 'sp-t sp-mk-gap' : 'sp-t' + (d.kind === 'pic' ? ' pic' : d.kind === 'col' ? ' col' : ''), 'aria-label': t === 0 ? T('Gap', 'Gat') : T('Tile ', 'Tegel ') + t },
        t === 0 ? '' : d.kind === 'pic' ? h('i', null, String(t)) : d.kind === 'col' ? '' : String(t));
      ed.on(el, 'pointerdown', (e) => { e.preventDefault(); tap(d.start.indexOf(t)); });
      ed.on(el, 'click', (e) => { if (e.detail === 0) tap(d.start.indexOf(t)); });
      tiles[t] = el; inner.appendChild(el);
    }
    function tap(c) {
      const gap = d.start.indexOf(0);
      if (tool === 'swap') {
        if (sel < 0) { sel = c; render(); return; }
        if (sel !== c) { const t = d.start[sel]; d.start[sel] = d.start[c]; d.start[c] = t; ed.change(); ed.tone(620, 0.05, 'sine', 0.03); }
        sel = -1; render(); return;
      }
      const gr = (gap / n) | 0, gc = gap % n, r = (c / n) | 0, k = c % n;
      if (c === gap || (r !== gr && k !== gc)) return;
      const step = r === gr ? (k < gc ? -1 : 1) : (r < gr ? -n : n);
      for (let g = gap; g !== c; g += step) { d.start[g] = d.start[g + step]; d.start[g + step] = 0; }
      ed.tone(480, 0.04, 'sine', 0.03); ed.change(); render();
    }
    function render() {
      const g = d.start;
      g.forEach((t, c) => {
        const el = tiles[t];
        el.style.setProperty('--x', c % n); el.style.setProperty('--y', (c / n) | 0);
        if (t) { tileLook(d, el, t); el.classList.toggle('ok', d.kind === 'col' ? d.cols[t - 1] === d.cols[c] && c < N - 1 : t === c + 1); }
        el.classList.toggle('mk-sel', c === sel);
      });
      pcells.forEach((b, c) => { if (c < N - 1) b.style.background = COLORS[d.cols[c]]; });
      const errs = validateSlide(d);
      status.classList.toggle('bad', errs.length > 0);
      const off = g.filter((t, c) => t && !(d.kind === 'col' ? d.cols[t - 1] === d.cols[c] && c < N - 1 : t === c + 1)).length;
      status.textContent = errs.length ? errs[0] : T(`Solvable · ${off} of ${N - 1} tiles out of place`, `Op te lossen · ${off} van ${N - 1} tegels niet op hun plek`);
    }
    const startBox = h('div', { class: 'sp-mk-start' }, board);
    const startPanel = ed.panel(T('Start position', 'Beginstand'),
      toolSeg,
      toolNote,
      ed.tools(
        ed.btn(T('Shuffle', 'Schudden'), () => { shuffleStart(d, App.makeRng(App.randomSeed())); ed.data.start = d.start; sel = -1; ed.change(); render(); }, '', 'restart'),
        ed.btn(T('Solved', 'Opgelost'), () => { d.start = solvedStart(n); ed.data.start = d.start; sel = -1; ed.change(); render(); }, '', 'undo')));
    const goalPanel = d.kind === 'num' ? null : ed.panel(d.kind === 'pic' ? T('Picture', 'Plaatje') : T('Pattern', 'Patroon'), ...goalTools);
    function show() {
      goal.hidden = tab !== 'goal' || d.kind === 'num';
      startBox.hidden = !goal.hidden;
      startPanel.hidden = startBox.hidden;
      if (goalPanel) goalPanel.hidden = goal.hidden;
      board.classList.toggle('swap', tool === 'swap');
      toolNote.textContent = tool === 'swap' ? T('Tap two squares to swap them, the gap too. Half of all swaps make a puzzle that can never be solved; the check below tells you.', 'Tik op twee vakjes om ze te wisselen, ook het gat. De helft van alle wissels maakt een puzzel die nooit op te lossen is; de controle hieronder zegt het je.')
        : T('Tap a tile in the row or column of the gap to slide it, like in the game. A start made this way can always be solved.', 'Tik op een tegel in de rij of kolom van het gat om te schuiven, zoals in het spel. Een begin dat je zo maakt is altijd op te lossen.');
    }
    root.append(h('div', { class: 'sp-mk' },
      h('div', { class: 'sp-mk-main' }, goal, startBox),
      h('div', { class: 'sp-mk-side' },
        ed.panel(T('Puzzle', 'Puzzel'),
          status,
          h('div', { class: 'sp-mk-opts' }, sizeCh, kindCh),
          tabs),
        goalPanel,
        startPanel)));
    show(); render();
  }
  function fromSlide(d) {
    if (validateSlide(d).length) return null;
    return { n: d.n, kind: d.kind, pic: d.kind === 'pic' ? d.pic : 0, cols: d.kind === 'col' ? d.cols.slice() : null, start: d.start.slice() };
  }
  function thumbSlide(d) {
    if (validateSlide(d).length && !(d && [3, 4, 5].includes(d.n) && Array.isArray(d.start) && d.start.every(Number.isInteger))) return ''; // only numbers go into the picture
    const n = d.n, s = 44 / n, N = n * n;
    let out = '<rect width="48" height="48" rx="6" fill="#8A5A35"/>';
    if (d.kind === 'pic') out += `<svg x="2" y="2" width="44" height="44" viewBox="0 0 100 100" preserveAspectRatio="none">${PICS[d.pic] ? PICS[d.pic][1] : ''}</svg>`;
    const fills = { col: ['#D6453D', '#EE8E33', '#F2C641', '#4E9F5E', '#2E9C9A', '#3A78C9', '#7B5CC8', '#E0679A', '#22324F'] };
    for (let c = 0; c < N; c++) {
      const t = d.start[c], x = 2 + (c % n) * s, y = 2 + ((c / n) | 0) * s;
      if (!t) { out += `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${s.toFixed(2)}" height="${s.toFixed(2)}" fill="#3B2A1E"/>`; continue; }
      if (d.kind === 'pic') { out += `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${s.toFixed(2)}" height="${s.toFixed(2)}" fill="none" stroke="#231F2A" stroke-width=".8"/>`; continue; }
      out += `<rect x="${(x + 0.6).toFixed(2)}" y="${(y + 0.6).toFixed(2)}" width="${(s - 1.2).toFixed(2)}" height="${(s - 1.2).toFixed(2)}" rx="1.5" fill="${d.kind === 'col' ? fills.col[d.cols[t - 1]] || '#C99A62' : '#E7C595'}" stroke="#231F2A" stroke-width=".8"/>`;
      if (d.kind === 'num') out += `<text x="${(x + s / 2).toFixed(2)}" y="${(y + s / 2).toFixed(2)}" font-size="${(s * 0.5).toFixed(1)}" font-weight="800" text-anchor="middle" dominant-baseline="central" fill="#231F2A" font-family="sans-serif">${t}</text>`;
    }
    return out;
  }
  const CREATE = {
    check: 'valid',
    sizes: MK_SIZES,
    blank: (n) => blankSlide(n),
    editor: slideEditor,
    validate: validateSlide,
    summary: (d) => `${d.n}×${d.n} · ` + (d.kind === 'pic' && PICS[d.pic] ? PICS[d.pic][0] : (MK_KINDS.find(([k]) => k === d.kind) || MK_KINDS[0])[1]),
    thumb: thumbSlide,
    css: `
    .sp-mk { display: flex; flex-direction: column; align-items: center; gap: 16px; width: 100%; }
    .sp-mk-main { display: flex; flex-direction: column; align-items: center; width: 100%; max-width: 440px; }
    .sp-mk-side { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 440px; }
    @container mk-stage (min-width: 740px) {
      .sp-mk { display: grid; grid-template-columns: minmax(0, 440px) minmax(240px, 300px); justify-content: center; align-items: start; gap: 22px; }
    }
    .sp-mk-goal, .sp-mk-start { display: flex; flex-direction: column; align-items: center; width: 100%; }
    .sp-mk-opts { display: flex; flex-wrap: wrap; gap: 8px; }
    .sp-mk-preview { width: min(100%, 440px); aspect-ratio: 1; box-sizing: border-box; border: 2px solid var(--ill-ink); border-radius: 14px; background-size: cover; box-shadow: 0 4px 0 var(--ill-shadow); }
    .sp-mk-pics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
    .sp-mk-pic { aspect-ratio: 1; border-radius: 10px; border: 2px solid var(--ill-ink); background-size: cover; cursor: pointer; padding: 0; }
    .sp-mk-pic.on { outline: 3px solid var(--accent); outline-offset: 2px; }
    .sp-mk-pat { display: grid; gap: 5px; width: min(100%, 440px); aspect-ratio: 1; padding: 6px; box-sizing: border-box; border: 2px solid var(--ill-ink); border-radius: 10px; background: var(--p-wood-d); touch-action: none; }
    .sp-mk-pat button { border: 2px solid var(--ill-ink); border-radius: 6px; padding: 0; cursor: pointer; }
    .sp-mk-pat button.gap { background: color-mix(in srgb, var(--ill-ink) 55%, var(--p-wood-d)); border-style: dashed; cursor: default; }
    .sp-mk-pal { display: flex; flex-wrap: wrap; gap: 8px; }
    .sp-mk-pal button { width: 36px; height: 36px; border-radius: 50%; border: 2px solid var(--ill-ink); cursor: pointer; padding: 0; }
    .sp-mk-pal button.on { outline: 3px solid var(--accent); outline-offset: 2px; }
    .sp-mk-board .sp-t.mk-sel { outline: 3px solid var(--p-yellow); outline-offset: 1px; z-index: 2; }
    .sp-mk-board .sp-t.sp-mk-gap { visibility: hidden; background: none; box-shadow: none; border: 2px dashed color-mix(in srgb, var(--p-cream) 60%, transparent); }
    .sp-mk-board.swap .sp-t.sp-mk-gap { visibility: visible; }
    .sp-mk-status { margin: 0; font: 850 15px var(--round); color: var(--ink); font-variant-numeric: tabular-nums; }
    .sp-mk-status.bad { color: var(--bad); }
    `,
  };

  const LEVELS = (() => {
    const out = [];
    const add = (size, steps, kind, extra) => out.push(Object.assign({ size, steps, kind }, extra || {}));
    [6, 8, 10, 12, 14, 16, 20, 24, 28, 34].forEach((s) => add(3, s, 'num'));
    [12, 16, 20, 26, 40].forEach((s) => add(3, s, 'col', { pat: 'rows' }));
    [20, 26, 32, 40, 50].forEach((s) => add(4, s, 'col', { pat: 'rows' }));
    [12, 18, 24, 30, 40].forEach((s, i) => add(3, s, 'pic', { pic: i }));
    [20, 30, 40, 50, 60].forEach((s, i) => add(4, s, 'pic', { pic: (i + 5) % PICS.length }));
    [20, 26, 32, 40, 60].forEach((s) => add(3, s, 'num', { limit: Math.round(Math.min(s, FAIR[3]) * 1.6 + 10) }));
    [30, 40, 50, 60, 80].forEach((s) => add(4, s, 'num', { limit: Math.round(Math.min(s, FAIR[4]) * 1.5 + 20) }));
    [[4, 40, 'cols'], [4, 50, 'diag'], [4, 60, 'rings'], [4, 80, 'halves'], [4, 120, 'diag'], [5, 50, 'rows'], [5, 70, 'rings'], [5, 90, 'cols'], [5, 110, 'diag'], [5, 140, 'halves']].forEach(([n, s, pat]) => add(n, s, 'col', { pat }));
    [[5, 60, 'num'], [5, 80, 'pic', 1], [5, 100, 'num'], [5, 120, 'pic', 3], [5, 150, 'num'], [5, 180, 'pic', 7], [5, 200, 'num'], [4, 400, 'num', null, LIMIT[4]], [5, 300, 'pic', 4, 500], [5, 800, 'num', null, LIMIT[5]]].forEach(([n, s, k, pic, limit]) => add(n, s, k, Object.assign(pic != null ? { pic } : {}, limit ? { limit } : {})));
    return out;
  })();

  /* Endless levels (after the fixed 60): 5×5 numbers, pictures and colour patterns in turn, shuffled further each time
     (from 200 towards 800 random moves, a full shuffle), and every fourth a 4×4 race with a move limit that drops from
     220 towards 180. */
  function endlessLevel(k) {
    const G = App.levels, steps = Math.round(G.grow(k, 200, 800, 30) / 10) * 10;
    if (k % 4 === 0) return { size: 4, steps: 400, kind: 'num', limit: Math.round(G.grow(k, 220, 180, 40)) };
    if (k % 4 === 2) return { size: 5, steps, kind: 'pic', pic: (k >> 2) % PICS.length };
    if (k % 4 === 3) return { size: 5, steps, kind: 'col', pat: G.cycle(Math.ceil(k / 4), Object.keys(PATS)) };
    return { size: 5, steps, kind: 'num' };
  }
  function slideLevel(L) {
    const options = { size: L.size, steps: L.steps, kind: L.kind };
    if (L.pat) options.pat = L.pat;
    if (L.pic != null) options.pic = L.pic;
    if (L.limit) options.limit = L.limit;
    const t3 = Math.round(Math.min(L.steps, FAIR[L.size]) * 1.25), t2 = Math.round(t3 * 1.6);
    const what = L.kind === 'pic' ? T('Complete the picture', 'Maak het plaatje heel') : L.kind === 'col' ? T('Recreate the colour pattern', 'Leg het kleurpatroon') : T('Slide into order', 'Schuif op volgorde');
    return {
      options,
      goal: what + T(L.limit ? ' in at most ' + L.limit + ' moves' : ', 3 stars at ≤ ' + t3 + ' moves', L.limit ? ' in hoogstens ' + L.limit + ' zetten' : ', 3 sterren bij ≤ ' + t3 + ' zetten'),
      pass: (r) => r.win && (!L.limit || r.score <= L.limit),
      stars: [L.limit || t2 * 3, Math.min(L.limit || 1e9, t2), t3],
    };
  }

  App.register({
    id: 'sliding-puzzle', name: T('Sliding Puzzle', 'Schuifpuzzel'), cat: 'puzzle',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own puzzles in the editor and share them in the gallery.', 'Maak je eigen puzzels in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls. Zen mode: play without a clock or a way to fail.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing. Zen-modus: spelen zonder klok en zonder te kunnen verliezen.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with how far the puzzle is shuffled and the move limit. The slide speed is under the gear.', 'Zandbak: speel met hoe ver de puzzel geschud is en de zettenlimiet. De schuiftijd staat onder het tandwiel.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }],
    tune: TUNE,
    desc: T('Slide the tiles back into order.', 'Schuif de tegels terug op volgorde.'),
    tags: 'vijftien 15 puzzle schuiven fifteen sliding schuifpuzzel',
    daily: true,
    score: { unit: 'moves', better: 'min' },
    zen: { hide: ['t', 'm'] },
    icon: '<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path d="M3.5 12h17M12 3.5V12"/><path d="M14.5 16.2h3M16 14.7l1.5 1.5-1.5 1.5"/>',
    bestLabel: (rec) => { const v = rec.get('rec:size=4', null) ?? rec.get('rec:size=3', null); return v != null ? T(v + (v === 1 ? ' move' : ' moves'), v + ' zetten') : null; },
    controls: [
      { keys: 'Arrows', pad: 'dpad', touch: T('Tap a tile', 'Tik op een tegel'), do: T('Slide a tile into the gap', 'Tegel in het gat schuiven') },
    ],
    help: T(`<p>Put the tiles in order from 1 at the top left to the highest number, with the empty space at the bottom right.</p>
      <h3>Controls</h3><ul><li>Tap a tile in the same row or column as the empty space: all the tiles in between slide along.</li>
      <li>The arrow keys slide a tile in that direction into the empty space.</li>
      <li>A tile in its correct spot gets a small line. Every tile you slide counts as one move.</li></ul>
      <h3>Variants</h3><ul>
      <li><b>Colours</b>: recreate the colour pattern. Tiles of the same colour are interchangeable.</li>
      <li><b>Picture</b>: put the drawing back together. The small number helps you along.</li>
      <li><b>Move limit</b>: solve within a maximum number of moves (70 on 3×3, 220 on 4×4, 550 on 5×5).</li></ul>
      <p>In the <b>levels</b> the puzzle is shuffled less and you know exactly how many moves you need for stars.</p>`, `<p>Zet de tegels op volgorde van 1 linksboven tot het hoogste getal, met het lege vak rechtsonder.</p>
      <h3>Bediening</h3><ul><li>Tik op een tegel in dezelfde rij of kolom als het lege vak: alle tegels ertussen schuiven mee.</li>
      <li>Pijltjestoetsen schuiven een tegel in die richting het lege vak in.</li>
      <li>Een tegel op zijn juiste plek krijgt een streepje. Elke verschoven tegel telt als één zet.</li></ul>
      <h3>Varianten</h3><ul>
      <li><b>Kleuren</b>: leg het kleurpatroon na. Tegels met dezelfde kleur zijn uitwisselbaar.</li>
      <li><b>Plaatje</b>: maak de tekening weer heel. Het kleine getal helpt je op weg.</li>
      <li><b>Zettenlimiet</b>: los op binnen een maximum aantal zetten (70 bij 3×3, 220 bij 4×4, 550 bij 5×5).</li></ul>
      <p>In de <b>levels</b> is de puzzel minder ver geschud en weet je precies hoeveel zetten er nodig zijn om sterren te halen.</p>`),
    css,
    levels: {
      count: LEVELS.length,
      get: (k) => slideLevel(LEVELS[k - 1]),
      endless: (k) => slideLevel(endlessLevel(k)),
      worlds: [[T('First slides', 'Eerste schuifjes'), 1], [T('Colourful', 'Kleurrijk'), 11], [T('Pictures', 'Plaatjes'), 21], [T('Thrifty sliding', 'Zuinig schuiven'), 31], [T('Patterns', 'Patronen'), 41], [T('Master slider', 'Meesterschuiver'), 51]],
    },
    achievements: [
      { id: 'thrifty3', name: T('Thrifty slider', 'Zuinige schuiver'), desc: T('Solve a fully shuffled 3×3 in at most 40 moves.', 'Los een volledig geschudde 3×3 op in hoogstens 40 zetten.'), icon: 'bulb', test: (e) => e.win && e.mode !== 'level' && e.data && e.data.n === 3 && e.score <= 40 },
      { id: 'nimble4', name: T('Nimble fingers', 'Vlotte vingers'), desc: T('Solve a 4×4 within 2 minutes.', 'Los een 4×4 op binnen 2 minuten.'), icon: 'bolt', test: (e) => e.win && e.data && e.data.n === 4 && e.data.steps >= 300 && e.data.time <= 120 },
      { id: 'grandmaster', name: T('Grandmaster', 'Grootmeester'), desc: T('Solve a fully shuffled 5×5.', 'Los een volledig geschudde 5×5 op.'), icon: 'crown', test: (e) => e.win && e.data && e.data.n === 5 && e.data.steps >= 800 },
      { id: 'art', name: T('Art lover', 'Kunstkenner'), desc: T('Put a picture back together.', 'Maak een plaatje weer heel.'), icon: 'camera', test: (e) => e.win && e.data && e.data.kind === 'pic' },
      { id: 'colour', name: T('Colour splendour', 'Kleurenpracht'), desc: T('Recreate a colour pattern.', 'Leg een kleurpatroon na.'), icon: 'star', test: (e) => e.win && e.data && e.data.kind === 'col' },
      { id: 'limit', name: T('Inside the lines', 'Binnen de lijntjes'), desc: T('Win the Move limit variant.', 'Win de variant met zettenlimiet.'), icon: 'flag', test: (e) => e.win && e.mode !== 'level' && e.data && e.data.limit > 0 },
      { id: 'w50', name: T('Sliding champion', 'Schuifkampioen'), desc: T('Solve 50 sliding puzzles.', 'Los 50 schuifpuzzels op.'), icon: 'trophy', test: () => App.records('sliding-puzzle').get('stat:solved', 0) >= 50 },
    ],
    create: CREATE,
    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const made = ctx.custom ? fromSlide(ctx.custom) : null; // Make: a puzzle someone made themselves
      if (ctx.custom && !made) { root.append(ctx.placeholder({ big: true, alert: true, art: 'x', text: T('This puzzle is damaged.', 'Deze puzzel is beschadigd.') })); return; }
      const v = made ? 'std' : isLevel ? 'std' : vOpt(ctx, 'var', 'std');
      let n = made ? made.n : isLevel ? +lvOpt(ctx, 'size', 3) : +ctx.option('size', 4);
      if (![3, 4, 5].includes(n)) n = 4;
      const kind = made ? made.kind : isLevel ? lvOpt(ctx, 'kind', 'num') : v === 'col' ? 'col' : v === 'pic' ? 'pic' : 'num';
      const baseLimit = made || ctx.zen ? 0 : isLevel ? lvOpt(ctx, 'limit', 0) : v === 'lim' ? LIMIT[n] : 0;
      let limit = baseLimit; // read again before every move: the Sandbox slider works at once
      const readLimit = () => { limit = baseLimit ? Math.max(1, Math.round(baseLimit * ctx.tune('lim'))) : 0; };
      readLimit();
      const total = n * n;
      // pos[tile] = cell; tile 0 = the gap
      let grid = made ? made.start.slice() : ctx.range(total).map((i) => (i + 1) % total); // cell → tile
      const solvedNum = () => grid.every((t, i) => t === (i + 1) % total);

      // shuffle with random legal moves from the solved state
      let gap = grid.indexOf(0), prev = -1;
      const neighbours = (c) => { const r = (c / n) | 0, k = c % n, o = []; if (r > 0) o.push(c - n); if (r < n - 1) o.push(c + n); if (k > 0) o.push(c - 1); if (k < n - 1) o.push(c + 1); return o; };
      const steps = made ? 0 : isLevel ? lvOpt(ctx, 'steps', 20) : Math.max(1, Math.round(SHUFFLE[n] * ctx.tune('mix')));
      for (let s = 0; !made && (s < steps || solvedNum()); s++) {
        const opts = neighbours(gap).filter((c) => c !== prev);
        const c = ctx.pick(opts);
        grid[gap] = grid[c]; grid[c] = 0; prev = gap; gap = c;
      }
      // variant: picture or colour pattern (chosen after shuffling, so the regular puzzle stays the same)
      const pic = kind === 'pic' ? (made ? made.pic : isLevel ? lvOpt(ctx, 'pic', 0) : ctx.rand(PICS.length)) % PICS.length : -1;
      const pat = kind === 'col' ? (made ? 'made' : isLevel ? lvOpt(ctx, 'pat', 'rows') : ctx.pick(['rows', 'cols', 'rings', 'diag'])) : null;
      const colorOfCell = (c) => { if (made) return made.cols[c]; const r = (c / n) | 0, k = c % n; return PATS[pat](r, k, n) % COLORS.length; };
      const colorOf = (t) => colorOfCell(t - 1);
      const goodAt = (t, c) => (kind === 'col' ? colorOf(t) === colorOfCell(c) : t === c + 1);
      const solved = () => (kind === 'col' ? grid[total - 1] === 0 && grid.every((t, i) => !t || goodAt(t, i)) : solvedNum());
      if (!made && kind === 'col' && solved()) { // (rarely) solved by chance: shuffle a bit more
        for (let s = 0; s < 6 || solved(); s++) { const opts = neighbours(gap).filter((c) => c !== prev); const c = ctx.pick(opts); grid[gap] = grid[c]; grid[c] = 0; prev = gap; gap = c; }
      }

      let moves = 0, done = false;
      const bar = ctx.bar([{ key: 'm', label: limit ? T('Moves / max', 'Zetten / max') : T('Moves', 'Zetten'), value: 0, hl: true }, { key: 't', label: T('Time', 'Tijd'), value: '0:00' }, { key: 'ok', label: T('In place', 'Op zijn plek'), value: '' }]);
      const timer = ctx.timer((s) => bar.set('t', ctx.fmtTime(s)));
      const seg = isLevel || made ? null : ctx.optionSeg('size', [[3, '3×3'], [4, '4×4'], [5, '5×5']], 4);
      const vseg = isLevel || made || ctx.locked ? null : ctx.choice(VARS, v, (nv) => { ctx.setSetting('var', nv); ctx.restart(); }, 'var');
      const inner = h('div', { class: 'sp-in' });
      const board = h('div', { class: 'sp board', style: { '--n': n } }, inner);
      const tiles = [];
      for (let t = 1; t < total; t++) {
        const tc = t - 1, x = tc % n, y = (tc / n) | 0;
        const el = h('button', { class: 'sp-t' + (kind === 'pic' ? ' pic' : kind === 'col' ? ' col' : ''), 'aria-label': T('Tile ', 'Tegel ') + t, onpointerdown: (e) => { e.preventDefault(); tap(t); }, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(t); } } }, kind === 'pic' ? h('i', null, String(t)) : String(t));
        if (kind === 'pic') { el.style.backgroundImage = picUrl(pic); el.style.backgroundSize = n * 100 + '% ' + n * 100 + '%'; el.style.backgroundPosition = (x / (n - 1)) * 100 + '% ' + (y / (n - 1)) * 100 + '%'; }
        if (kind === 'col') el.style.setProperty('--tc', COLORS[colorOf(t)]);
        tiles[t] = el; inner.appendChild(el);
      }
      let goalEl = null;
      if (kind === 'pic') goalEl = h('div', { class: 'sp-goal' }, h('div', { class: 'pic', style: { backgroundImage: picUrl(pic) } }), h('span', null, T('Put the ', 'Maak '), h('b', null, App.lang === 'nl' ? PICS[pic][0] : PICS[pic][0].toLowerCase()), T(' back together', ' weer heel')));
      else if (kind === 'col') goalEl = h('div', { class: 'sp-goal' }, h('div', { class: 'mini', style: { gridTemplateColumns: `repeat(${n}, 1fr)` } }, ctx.range(total).map((c) => h('i', { style: { background: c === total - 1 ? 'transparent' : COLORS[colorOfCell(c)] } }))), h('span', null, T('Recreate this pattern, with the gap at the bottom right', 'Leg dit patroon, met het gat rechtsonder')));

      function render() {
        readLimit();
        board.style.setProperty('--sp-glide', ctx.tune('glide') / 1000 + 's');
        let ok = 0;
        grid.forEach((t, c) => {
          if (!t) return;
          const el = tiles[t];
          el.style.setProperty('--x', c % n); el.style.setProperty('--y', (c / n) | 0);
          const good = goodAt(t, c); if (good) ok++;
          el.classList.toggle('ok', good);
        });
        bar.set('m', limit ? moves + ' / ' + limit : moves); bar.set('ok', ok + '/' + (total - 1));
      }

      function slideFrom(c) {
        // slides the group between cell c and the gap towards the gap
        if (done || c === gap) return false;
        const gr = (gap / n) | 0, gc = gap % n, r = (c / n) | 0, k = c % n;
        if (r !== gr && k !== gc) return false;
        const step = r === gr ? (k < gc ? -1 : 1) : (r < gr ? -n : n);
        let cnt = 0;
        while (gap !== c) { const nx = gap + step; grid[gap] = grid[nx]; grid[nx] = 0; gap = nx; cnt++; }
        moves += cnt;
        timer.start();
        ctx.tone(440 + Math.min(cnt, 4) * 40, 0.04, 'sine', 0.03);
        render();
        if (solved()) win();
        else if (limit && moves >= limit) lose();
        return true;
      }
      function tap(t) {
        if (done) return;
        const c = grid.indexOf(t);
        if (!slideFrom(c)) { const el = tiles[t]; el.animate([{ translate: '0 0' }, { translate: '3px 0' }, { translate: '-3px 0' }, { translate: '0 0' }], { duration: 180 }); }
      }
      const data = () => ({ n, kind, steps, limit, time: timer.get(), pic, pat });
      function win() {
        done = true; timer.stop();
        board.classList.add('done');
        const t = timer.get();
        ctx.setStat('solved', ctx.stat('solved', 0) + 1);
        const what = kind === 'pic' ? T('The ' + PICS[pic][0].toLowerCase() + ' is whole again.', PICS[pic][0] + ' is weer heel.') : kind === 'col' ? T(n + '×' + n + ' colour pattern done.', 'Kleurpatroon van ' + n + '×' + n + ' gelegd.') : T(n + '×' + n + ' puzzle solved.', 'Puzzel van ' + n + '×' + n + ' opgelost.');
        ctx.timeout(() => ctx.finish({ win: true, score: moves, data: data(), title: T('In order', 'Op volgorde'), text: what, stats: [[T('Moves', 'Zetten'), moves], [T('Time', 'Tijd'), ctx.fmtTime(t)]] }), 500);
      }
      function lose() {
        done = true; timer.stop();
        ctx.timeout(() => ctx.finish({ win: false, score: moves, data: data(), title: T('Out of moves', 'Zetten op'), text: T('You had at most ' + limit + ' moves.', 'Je had maximaal ' + limit + ' zetten.'), stats: [[T('Moves', 'Zetten'), moves], [T('Time', 'Tijd'), ctx.fmtTime(timer.get())]] }), 300);
      }

      ctx.keys((e) => {
        const gr = (gap / n) | 0, gc = gap % n;
        // arrow = direction the tile moves; so the tile is on the other side of the gap
        const map = { ArrowLeft: gc < n - 1 ? gap + 1 : -1, ArrowRight: gc > 0 ? gap - 1 : -1, ArrowUp: gr < n - 1 ? gap + n : -1, ArrowDown: gr > 0 ? gap - n : -1 };
        if (e.key in map) { e.preventDefault(); if (map[e.key] >= 0) slideFrom(map[e.key]); }
      });

      root.append(bar, seg || vseg ? h('div', { class: 'g-row' }, seg, vseg) : '', goalEl || '', board, h('div', { class: 'g-row' }, ctx.btn(isLevel || made || ctx.locked ? T('Play again', 'Opnieuw') : T('Shuffle again', 'Opnieuw schudden'), () => ctx.restart(), 'ghost', 'restart')), h('div', { class: 'sp-hint' }, T('Tap a tile or use the arrow keys', 'Tik op een tegel of gebruik de pijltjestoetsen')));
      render();
    },
  });
})();
