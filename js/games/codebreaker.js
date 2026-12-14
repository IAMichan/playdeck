(function () {
  const T = App.T;
  const COLS = ['var(--p-red)', 'var(--p-yellow)', 'var(--p-green)', 'var(--p-blue)', 'var(--p-purple)', 'var(--p-pink)', 'var(--p-orange)', 'var(--p-teal)', 'var(--p-paper)', 'var(--p-wood-d)'];
  const css = `
  .ck { --ck-sh: var(--ill-shadow); --ck-grain: repeating-linear-gradient(92deg, transparent 0 9px, rgba(110, 62, 20, .09) 9px 11px, transparent 11px 23px, rgba(255, 240, 210, .12) 23px 25px);
    display: flex; flex-direction: column; gap: 4px; width: min(100%, 400px); padding: 10px; box-sizing: border-box; border: 2px solid var(--ill-ink); border-radius: 14px;
    background: var(--ck-grain), var(--p-wood); box-shadow: inset 0 -4px 0 var(--p-wood-d), 0 4px 0 var(--ck-sh); }
  [data-theme="dark"] .ck, [data-theme="dark"] .ck-palette { --ck-sh: rgba(0, 0, 0, .55); }
  .ck-row { display: grid; grid-template-columns: 22px 1fr 44px; align-items: center; gap: 10px; padding: 5px 10px; border-radius: 9px; border: 2px solid transparent; transition: opacity .2s; }
  .ck-row.cur { border-color: var(--ill-ink); background: color-mix(in srgb, var(--p-cream) 55%, var(--p-wood)); box-shadow: 0 2px 0 var(--p-wood-d); }
  .ck-row .no { font-size: 12px; color: color-mix(in srgb, var(--ill-ink) 70%, var(--p-wood-d)); font-weight: 750; text-align: right; font-variant-numeric: tabular-nums; }
  .ck-pegs { display: flex; gap: 8px; }
  .ck-peg { position: relative; width: 32px; height: 32px; border-radius: 50%; border: 0; padding: 0; cursor: default; background: color-mix(in srgb, var(--ill-ink) 55%, var(--p-wood-d)); box-shadow: inset 0 3px 0 rgba(0, 0, 0, .35), 0 1px 0 rgba(255, 240, 210, .35); transform: scale(.62); transition: transform .12s; }
  .ck-row.cur .ck-peg { cursor: pointer; }
  .ck-peg.f { transform: none; box-shadow: inset 0 0 0 2px var(--ill-ink), inset 0 -4px 0 rgba(0, 0, 0, .22), 0 3px 0 var(--ill-ink); animation: pop .2s var(--ease); }
  .ck-peg.f::after, .ck-palette button::after { content: ""; position: absolute; left: 22%; top: 16%; width: 30%; height: 20%; border-radius: 50%; background: rgba(255, 255, 255, .6); transform: rotate(-30deg); }
  .ck-fb { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px; padding: 4px; border-radius: 7px; background: color-mix(in srgb, var(--ill-ink) 14%, var(--p-wood)); }
  .ck-fb i { width: 9px; height: 9px; border-radius: 50%; background: color-mix(in srgb, var(--ill-ink) 50%, var(--p-wood-d)); box-shadow: inset 0 1.5px 0 rgba(0, 0, 0, .35); }
  .ck-fb i.b { background: var(--ill-ink); box-shadow: 0 0 0 1px var(--ill-ink), inset 1.5px 1.5px 0 rgba(255, 255, 255, .25); animation: pop .2s var(--ease); }
  .ck-fb i.w { background: var(--p-paper); box-shadow: 0 0 0 1.5px var(--ill-ink); animation: pop .2s var(--ease); }
  .ck-palette { --ck-sh: var(--ill-shadow); display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; padding: 10px 14px 12px; border: 2px solid var(--ill-ink); border-radius: 30px; background: var(--p-felt); box-shadow: inset 0 3px 0 var(--p-felt-d), 0 4px 0 var(--ck-sh); }
  .ck-palette button { position: relative; width: 40px; height: 40px; border-radius: 50%; border: 0; cursor: pointer; box-shadow: inset 0 0 0 2px var(--ill-ink), inset 0 -4px 0 rgba(0, 0, 0, .22), 0 3px 0 var(--ill-ink); transition: transform .1s, box-shadow .1s; }
  @media (hover: hover) { .ck-palette button:hover { transform: translateY(-2px); box-shadow: inset 0 0 0 2px var(--ill-ink), inset 0 -4px 0 rgba(0, 0, 0, .22), 0 5px 0 var(--ill-ink); } }
  .ck-palette button:active { transform: translateY(2px); box-shadow: inset 0 0 0 2px var(--ill-ink), inset 0 -4px 0 rgba(0, 0, 0, .22), 0 1px 0 var(--ill-ink); }
  .ck-secret { display: flex; justify-content: center; margin: 4px 0 2px; padding: 8px 12px; border-radius: 9px; border: 2px solid var(--ill-ink); background: var(--p-navy); box-shadow: inset 0 3px 0 rgba(0, 0, 0, .3); }
  .ck-secret .ck-peg:not(.f) { transform: none; background: var(--p-navy); box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--p-cream) 45%, var(--p-navy)); display: grid; place-items: center; color: color-mix(in srgb, var(--p-cream) 70%, var(--p-navy)); font-weight: 750; font-size: 15px; }
  .ck-secret .ck-peg:not(.f)::before { content: "?"; }
  .ck-secret.open { background: color-mix(in srgb, var(--p-cream) 55%, var(--p-wood)); box-shadow: none; }
  .ck-info { font-size: 12.5px; color: var(--muted); text-align: center; }
  `;
  /* Variants (solo): classic, no duplicate colours, tight turns and more colours. */
  const VARS = [['std', T('Classic', 'Klassiek')], ['unique', T('No repeats', 'Geen dubbele')], ['tight', T('Fewer turns', 'Minder beurten')], ['colours', T('More colours', 'Meer kleuren')]];
  const vOpt = (ctx, k, d) => { const v = ctx.locked ? ((ctx.session.options || {})[k] ?? d) : ctx.setting(k, d); if (v !== d) ctx.option(k, v); return v; };
  const lvOpt = (ctx, k, d) => (ctx.locked && k in (ctx.session.options || {}) ? ctx.option(k, d) : d);
  /** Settings for a variant: pegs, colours, turns and whether colours may repeat. */
  function setupOf(len, v) {
    const base = len === 4 ? 6 : 8;
    if (v === 'unique') return { len, nc: base, tries: 10, uniq: true };
    if (v === 'tight') return { len, nc: base, tries: len === 4 ? 7 : 8, uniq: false };
    if (v === 'colours') return { len, nc: base + 2, tries: 12, uniq: false };
    return { len, nc: base, tries: 10, uniq: false };
  }
  /* Sandbox values (docs/game-contract.md, "Tune"). Offsets on the variant's own setup, so 0 is the real game in every
     variant. Colours stay within the 10 there are, and without repeats never below the number of pegs. */
  const sign = (v) => (v > 0 ? '+' + v : String(v));
  const TUNE = [
    { key: 'tries', name: T('Extra guesses', 'Extra pogingen'), desc: T('More or fewer guesses than the variant gives.', 'Meer of minder pogingen dan de variant geeft.'), min: -5, max: 6, step: 1, def: 0, restart: true, fmt: sign },
    { key: 'cols', name: T('Extra colours', 'Extra kleuren'), desc: T('More or fewer colours to choose from (2 to 10).', 'Meer of minder kleuren om uit te kiezen (2 tot 10).'), min: -4, max: 4, step: 1, def: 0, restart: true, fmt: sign },
    { key: 'peek', name: T('Pegs shown', 'Pinnen voorgezegd'), desc: T('Pegs of the secret code you get to see at the start.', 'Pinnen van de geheime code die je aan het begin al ziet.'), min: 0, max: 3, step: 1, def: 0, restart: true },
  ];
  const three = (L) => Math.round(L.len + L.nc / 4 - 1 + (L.uniq ? -0.5 : 0));

  /* ---------- Make: a code of your own (js/core/creator.js) ----------
     data: { v: 1, len: 3..6, nc: 4..10, tries: 4..12, uniq: boolean, code: [len colours, -1 = not picked yet] }
     The check: the rules (every peg has a colour that exists, no repeats when they are off). Any code can be cracked. */
  const HEX = ['#D6453D', '#F2C641', '#4E9F5E', '#3A78C9', '#7B5CC8', '#E0679A', '#EE8E33', '#2E9C9A', '#FBF6EA', '#8A5A35'];
  function validateCode(d) {
    if (!d || typeof d !== 'object' || !Number.isInteger(d.len) || d.len < 3 || d.len > 6) return [T('Use 3 to 6 pegs.', 'Gebruik 3 tot 6 pinnen.')];
    if (!Number.isInteger(d.nc) || d.nc < 4 || d.nc > COLS.length) return [T(`Use 4 to ${COLS.length} colours.`, `Gebruik 4 tot ${COLS.length} kleuren.`)];
    if (!Number.isInteger(d.tries) || d.tries < 4 || d.tries > 12) return [T('Allow 4 to 12 guesses.', 'Geef 4 tot 12 pogingen.')];
    if (typeof d.uniq !== 'boolean') return [T('This code is damaged.', 'Deze code is beschadigd.')];
    if (!Array.isArray(d.code) || d.code.length !== d.len || !d.code.every((x) => Number.isInteger(x) && x >= -1 && x < d.nc)) return [T('This code is damaged.', 'Deze code is beschadigd.')];
    const e = [];
    if (d.uniq && d.nc < d.len) e.push(T('Without repeats you need at least as many colours as pegs.', 'Zonder herhaling heb je minstens zoveel kleuren als pinnen nodig.'));
    if (d.code.includes(-1)) e.push(T('Give every peg of the secret code a colour.', 'Geef elke pin van de geheime code een kleur.'));
    else if (d.uniq && new Set(d.code).size < d.len) e.push(T('A colour appears twice, but repeats are off.', 'Een kleur komt twee keer voor, maar herhalen staat uit.'));
    return e;
  }
  const blankCode = () => ({ v: 1, len: 4, nc: 6, tries: 10, uniq: false, code: [-1, -1, -1, -1] });
  function codeEditor(root, ed) {
    const { h } = ed;
    const d = ed.data;
    let at = Math.max(0, d.code.indexOf(-1));
    const range = (a, b) => App.range(b - a + 1).map((i) => a + i);
    const lenCh = ed.choice(range(3, 6).map((x) => [x, T(x + ' pegs', x + ' pinnen')]), d.len, (v) => {
      d.code = range(0, v - 1).map((i) => (i < d.code.length ? d.code[i] : -1)); ed.data.code = d.code; d.len = v; at = Math.min(at, v - 1); changed();
    }, T('Pegs', 'Pinnen'));
    const ncCh = ed.choice(range(4, COLS.length).map((x) => [x, T(x + ' colours', x + ' kleuren')]), d.nc, (v) => { d.nc = v; d.code = d.code.map((x) => (x < v ? x : -1)); ed.data.code = d.code; changed(); }, T('Colours', 'Kleuren'));
    const triesCh = ed.choice(range(4, 12).map((x) => [x, T(x + ' guesses', x + ' pogingen')]), d.tries, (v) => { d.tries = v; changed(); }, T('Guesses', 'Pogingen'));
    const uniqT = ed.toggle(T('No repeated colours', 'Geen dubbele kleuren'), d.uniq, (v) => { d.uniq = v; changed(); });
    const slots = h('div', { class: 'ck-pegs ck-mk-code' });
    const palette = h('div', { class: 'ck-palette' });
    const info = h('p', { class: 'ck-mk-info', 'aria-live': 'polite' });
    function changed() { ed.change(); render(); }
    function pick(c) {
      if (d.uniq && d.code.includes(c) && d.code[at] !== c) { ed.toast(T('Repeats are off: this colour is already in the code', 'Herhalen staat uit: deze kleur zit al in de code')); return; }
      d.code[at] = c; ed.sfx.tap();
      const next = App.range(d.len).map((k) => (at + 1 + k) % d.len).find((k) => d.code[k] < 0);
      if (next != null) at = next;
      changed();
    }
    function render() {
      slots.replaceChildren(...d.code.map((x, i) => h('button', { type: 'button', class: 'ck-peg' + (x >= 0 ? ' f' : '') + (i === at ? ' on' : ''), style: x >= 0 ? { background: COLS[x] } : null, 'data-sym': x >= 0 ? x : null,
        'aria-label': T('Peg ', 'Pin ') + (i + 1) + (x >= 0 ? '' : T(', empty', ', leeg')), 'aria-pressed': String(i === at),
        onclick: () => { if (at === i && d.code[i] >= 0) { d.code[i] = -1; changed(); } else { at = i; render(); } } })));
      palette.replaceChildren(...COLS.slice(0, d.nc).map((c, i) => h('button', { type: 'button', style: { background: c }, 'data-sym': i, 'aria-label': T('colour ', 'kleur ') + (i + 1), onclick: () => pick(i) })));
      info.textContent = T(d.len + ' pegs · ' + d.nc + ' colours · ' + d.tries + ' guesses' + (d.uniq ? ' · no repeated colours' : ' · colours can repeat'), d.len + ' pinnen · ' + d.nc + ' kleuren · ' + d.tries + ' pogingen' + (d.uniq ? ' · geen dubbele kleuren' : ' · kleuren kunnen herhalen'));
    }
    const random = () => {
      const rng = App.makeRng(App.randomSeed());
      d.code = d.uniq ? rng.shuffle(App.range(d.nc)).slice(0, d.len) : App.range(d.len).map(() => rng.int(d.nc));
      ed.data.code = d.code; changed();
    };
    root.append(h('div', { class: 'ck-mk' },
      h('div', { class: 'ck-mk-main' },
        h('div', { class: 'ck-secret open ck-mk-secret' }, slots),
        palette),
      h('div', { class: 'ck-mk-side' },
        ed.panel(T('Secret code', 'Geheime code'),
          ed.hint(T('Tap a peg, then a colour. Tap a filled peg twice to empty it.', 'Tik op een pin en dan op een kleur. Tik twee keer op een gevulde pin om hem leeg te maken.')),
          ed.tools(
            ed.btn(T('Random', 'Willekeurig'), random, '', 'restart'),
            ed.btn(T('Clear', 'Wissen'), () => { d.code.fill(-1); at = 0; changed(); }, 'ghost', 'erase'))),
        ed.panel(T('Rules of the game', 'Spelregels'),
          info,
          h('div', { class: 'ck-mk-rules' }, lenCh, ncCh, triesCh),
          uniqT))));
    render();
  }
  function fromCode(d) { return validateCode(d).length ? null : { len: d.len, nc: d.nc, tries: d.tries, uniq: d.uniq, code: d.code.slice() }; }
  function thumbCode(d) {
    if (validateCode(d).length && !(d && Number.isInteger(d.len) && d.len >= 3 && d.len <= 6 && Number.isInteger(d.nc) && d.nc >= 4 && d.nc <= 10)) return '';
    // the code itself stays secret: hidden pegs, and the colours that may be in it
    const s = 40 / d.len;
    let out = '<rect x="1" y="1" width="46" height="46" rx="9" fill="#C99A62" stroke="#231F2A" stroke-width="2"/><rect x="4" y="9" width="40" height="16" rx="5" fill="#22324F"/>';
    for (let i = 0; i < d.len; i++) out += `<circle cx="${(4 + s * i + s / 2).toFixed(2)}" cy="17" r="${Math.min(5.5, s * 0.36).toFixed(2)}" fill="none" stroke="#F6EBD3" stroke-width="1.4"/>`;
    const w = 40 / d.nc;
    for (let i = 0; i < d.nc; i++) out += `<circle cx="${(4 + w * i + w / 2).toFixed(2)}" cy="36" r="${Math.min(4.5, w * 0.4).toFixed(2)}" fill="${HEX[i]}" stroke="#231F2A" stroke-width="1"/>`;
    return out;
  }
  const CREATE = {
    check: 'valid',
    blank: blankCode,
    editor: codeEditor,
    validate: validateCode,
    summary: (d) => T(d.len + ' pegs · ' + d.nc + ' colours · ' + d.tries + ' guesses' + (d.uniq ? ' · no repeats' : ''), d.len + ' pinnen · ' + d.nc + ' kleuren · ' + d.tries + ' pogingen' + (d.uniq ? ' · geen dubbele' : '')),
    thumb: thumbCode,
    css: `
    .ck-mk { display: flex; flex-direction: column; align-items: center; gap: 16px; width: 100%; }
    .ck-mk-main { display: flex; flex-direction: column; align-items: center; gap: 14px; width: 100%; max-width: 470px; }
    .ck-mk-side { display: flex; flex-direction: column; gap: 14px; width: 100%; max-width: 470px; }
    .ck-mk-secret { width: 100%; box-sizing: border-box; margin: 0; padding: 18px 12px; }
    .ck-mk-code { gap: 12px; justify-content: center; flex-wrap: wrap; }
    .ck-mk-code .ck-peg { width: 48px; height: 48px; transform: none; cursor: pointer; }
    .ck-mk .ck-palette { gap: 12px; padding: 12px 16px 14px; }
    .ck-mk .ck-palette button { width: 46px; height: 46px; }
    .ck-mk-code .ck-peg:not(.f) { background: color-mix(in srgb, var(--ill-ink) 55%, var(--p-wood-d)); }
    .ck-mk-code .ck-peg.on { outline: 3px solid var(--p-yellow); outline-offset: 3px; }
    .ck-mk-info { margin: 0; font: 850 15px/1.35 var(--round); color: var(--ink); font-variant-numeric: tabular-nums; }
    .ck-mk-rules { display: grid; grid-template-columns: repeat(auto-fit, minmax(118px, 1fr)); gap: 8px; }
    .ck-mk-rules .choice, .ck-mk-rules .choice-btn { width: 100%; }
    .ck-mk-rules .choice-btn { justify-content: space-between; }
    .ck-mk-side .toggle { align-self: flex-start; }
    @container mk-stage (max-width: 420px) {
      .ck-mk .ck-palette { gap: 8px; padding: 10px 12px 12px; }
      .ck-mk .ck-palette button { width: 38px; height: 38px; }
      .ck-mk-code .ck-peg { width: 42px; height: 42px; }
    }
    @container mk-stage (min-width: 740px) {
      .ck-mk { display: grid; grid-template-columns: minmax(0, 470px) minmax(240px, 300px); justify-content: center; align-items: start; gap: 22px; }
    }
    `,
  };
  const LEVELS = (() => {
    const out = [];
    const add = (len, nc, tries, uniq) => out.push({ len, nc, tries, uniq });
    // Locker: 3 pegs
    [[4, 8, 1], [4, 8, 1], [5, 8, 1], [5, 8, 1], [5, 8, 0], [5, 8, 0], [6, 8, 1], [6, 8, 0], [6, 7, 0], [6, 6, 0]].forEach(([nc, t, u]) => add(3, nc, t, !!u));
    // Safe: 4 pegs without duplicate colours
    [[5, 10], [5, 10], [5, 9], [6, 10], [6, 10], [6, 9], [6, 9], [7, 10], [7, 9], [7, 8]].forEach(([nc, t]) => add(4, nc, t, true));
    // Bank vault: 4 pegs with duplicate colours, fewer and fewer turns
    [[6, 12], [6, 11], [6, 10], [6, 10], [6, 9], [6, 9], [7, 10], [7, 9], [6, 8], [6, 7]].forEach(([nc, t]) => add(4, nc, t, false));
    // Treasury: 5 pegs
    [[6, 12, 1], [7, 12, 1], [7, 11, 0], [8, 12, 0], [8, 11, 0], [8, 10, 0], [8, 10, 0], [8, 10, 1], [8, 9, 0], [8, 9, 0]].forEach(([nc, t, u]) => add(5, nc, t, !!u));
    // Colour vault: many colours
    [[4, 9, 12, 0], [4, 10, 12, 0], [4, 10, 11, 0], [5, 9, 12, 0], [5, 10, 12, 1], [5, 10, 12, 0], [5, 10, 11, 0], [4, 10, 9, 0], [5, 10, 11, 0], [5, 10, 10, 0]].forEach(([l, nc, t, u]) => add(l, nc, t, !!u));
    // Master cracker: 6 pegs
    [[6, 12, 1], [7, 12, 1], [7, 12, 0], [8, 12, 0], [8, 12, 0], [8, 11, 0], [9, 12, 0], [9, 12, 0], [10, 12, 0], [10, 11, 0]].forEach(([nc, t, u]) => add(6, nc, t, !!u));
    return out;
  })();

  /* Endless levels (after the fixed 60): 6, 5, 6 and 4 pegs in turn with 10 colours (8 without repeats, every fourth
     level), and fewer guesses each time: from 11, 10 and 9 (for 6, 5 and 4 pegs) down to two fewer. */
  function endlessLevel(k) {
    const G = App.levels, len = G.cycle(k, [6, 5, 6, 4]), uniq = k % 4 === 0, base = len + 5;
    return { len, nc: uniq ? 8 : 10, tries: Math.round(G.grow(k, base, base - 2.5, 40)), uniq };
  }
  function codeLevel(L) {
    const t3 = three(L);
    return {
      options: { len: L.len, nc: L.nc, tries: L.tries, uniq: L.uniq ? 1 : 0 },
      goal: T('Crack ' + L.len + ' pegs, ' + L.nc + ' colours' + (L.uniq ? ', no repeats' : '') + ' in ' + L.tries + ' guesses', 'Kraak ' + L.len + ' pinnen, ' + L.nc + ' kleuren' + (L.uniq ? ', geen dubbele' : '') + ' in ' + L.tries + ' pogingen'),
      stars: [L.tries, Math.min(L.tries, t3 + 2), t3],
    };
  }

  App.register({
    id: 'codebreaker', name: T('Codebreaker', 'Codekraker'), cat: 'logic',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-08', what: T('Make your own puzzles in the editor and share them in the gallery.', 'Maak je eigen puzzels in de editor en deel ze in de galerij.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls. Colour-blind mode puts a symbol on every colour.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing. Kleurenblindmodus zet een symbool op elke kleur.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the number of guesses and colours, and peek at the code.', 'Zandbak: speel met het aantal pogingen en kleuren, en spiek in de code.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }],
    tune: TUNE,
    desc: T('Crack the secret colour code in as few guesses as possible.', 'Kraak de geheime kleurencode in zo min mogelijk pogingen.'),
    tags: 'mastermind',
    daily: true,
    score: { unit: 'moves', better: 'min' },
    icon: '<circle cx="6" cy="12" r="2.5"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><circle cx="18" cy="12" r="2.5"/><path d="M4 6h16M4 18h16"/>',
    bestLabel: (s) => { const v = s.get('best:4', null); return v != null ? T(v === 1 ? '1 guess' : v + ' guesses', v + ' pogingen') : null; },
    controls: [
      { keys: ['Left', 'Right'], pad: 'dpad', do: T('Choose a colour', 'Kies een kleur') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a colour, then Check', 'Tik op een kleur, dan Controleer'), do: T('Add the colour; with a full row: check', 'Kleur toevoegen; met een volle rij: controleren') },
      { keys: '1-8', touch: T('Tap a colour', 'Tik op een kleur'), do: T('Add colour 1 to 8', 'Kleur 1 tot 8 toevoegen') },
      { keys: 'Backspace', pad: 'X', touch: T('Tap a peg in your row', 'Tik op een pin in je rij'), do: T('Remove the last peg', 'Laatste pin weghalen') },
    ],
    help: T(`<p>The computer picks a secret code of coloured pegs. Guess the code.</p><ul>
      <li>A <b>filled</b> dot: right colour in the right spot.</li><li>An <b>open</b> dot: right colour in the wrong spot.</li>
      <li>Colours can repeat. You have 10 guesses.</li></ul>
      <h3>Variants</h3><ul>
      <li><b>No repeats</b>: each colour appears at most once in the code.</li>
      <li><b>Fewer turns</b>: 7 guesses with 4 pegs, 8 with 5 pegs.</li>
      <li><b>More colours</b>: two extra colours and 12 guesses.</li></ul>
      <p>In the <b>levels</b> it builds up from 3 to 6 pegs. The fewer guesses, the more stars.</p>`, `<p>De computer kiest een geheime code van gekleurde pinnen. Raad de code.</p><ul>
      <li>Een <b>dichte</b> stip: goede kleur op de goede plek.</li><li>Een <b>open</b> stip: goede kleur op de verkeerde plek.</li>
      <li>Kleuren kunnen vaker voorkomen. Je hebt 10 pogingen.</li></ul>
      <h3>Varianten</h3><ul>
      <li><b>Geen dubbele</b>: elke kleur komt hoogstens één keer in de code voor.</li>
      <li><b>Minder beurten</b>: 7 pogingen bij 4 pinnen, 8 bij 5 pinnen.</li>
      <li><b>Meer kleuren</b>: twee kleuren extra en 12 pogingen.</li></ul>
      <p>In de <b>levels</b> loopt het op van 3 tot 6 pinnen. Hoe minder pogingen, hoe meer sterren.</p>`),
    css,
    levels: {
      count: LEVELS.length,
      get: (k) => codeLevel(LEVELS[k - 1]),
      endless: (k) => codeLevel(endlessLevel(k)),
      worlds: [[T('Lockbox', 'Kluisje'), 1], [T('Safe', 'Brandkast'), 11], [T('Bank vault', 'Bankkluis'), 21], [T('Treasure room', 'Schatkamer'), 31], [T('Colour vault', 'Kleurenkluis'), 41], [T('Master cracker', 'Meesterkraker'), 51]],
    },
    achievements: [
      { id: 'two', name: T('Clairvoyant', 'Helderziende'), desc: T('Crack a code of 4 or more pegs in 2 guesses.', 'Kraak een code van 4 pinnen of meer in 2 pogingen.'), icon: 'bulb', test: (e) => e.win && e.data && e.data.len >= 4 && e.data.used <= 2 },
      { id: 'sharp', name: T('Sharp eye', 'Scherpe blik'), desc: T('Crack 4 pegs with repeated colours in 4 guesses or fewer.', 'Kraak 4 pinnen met dubbele kleuren in 4 pogingen of minder.'), icon: 'bolt', test: (e) => e.win && e.data && e.data.len === 4 && !e.data.uniq && e.data.used <= 4 },
      { id: 'lastgasp', name: T('Just in time', 'Op het nippertje'), desc: T('Crack a code with your very last guess.', 'Kraak een code met je allerlaatste poging.'), icon: 'flame', test: (e) => e.win && e.data && e.data.used === e.data.tries },
      { id: 'tight', name: T('Tight vault', 'Krappe kluis'), desc: T('Win the Fewer turns variant.', 'Win de variant met minder beurten.'), icon: 'lock', test: (e) => e.win && e.data && e.data.var === 'tight' },
      { id: 'rainbow', name: T('Rainbow', 'Regenboog'), desc: T('Crack a code with 10 colours.', 'Kraak een code met 10 kleuren.'), icon: 'star', test: (e) => e.win && e.data && e.data.nc >= 10 },
      { id: 'six', name: T('Six-pegger', 'Zespinner'), desc: T('Crack a code of 6 pegs.', 'Kraak een code van 6 pinnen.'), icon: 'trophy', test: (e) => e.win && e.data && e.data.len >= 6 },
      { id: 'w50', name: T('Burglar', 'Inbreker'), desc: T('Crack 50 codes.', 'Kraak 50 codes.'), icon: 'crown', test: () => App.records('codebreaker').get('stat:cracked', 0) >= 50 },
    ],
    create: CREATE,
    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const made = ctx.custom ? fromCode(ctx.custom) : null; // Make: a code someone picked themselves
      if (ctx.custom && !made) { root.append(ctx.placeholder({ big: true, alert: true, art: 'x', text: T('This code is damaged.', 'Deze code is beschadigd.') })); return; }
      const v = made ? 'custom' : isLevel ? 'std' : vOpt(ctx, 'var', 'std');
      let cfg;
      if (made) cfg = { len: made.len, nc: made.nc, tries: made.tries, uniq: made.uniq };
      else if (isLevel) cfg = { len: lvOpt(ctx, 'len', 4), nc: lvOpt(ctx, 'nc', 6), tries: lvOpt(ctx, 'tries', 10), uniq: !!lvOpt(ctx, 'uniq', 0) };
      else {
        cfg = setupOf(ctx.option('len', 4), v);
        cfg.tries = Math.max(1, cfg.tries + ctx.tune('tries'));
        cfg.nc = Math.min(COLS.length, Math.max(cfg.uniq ? cfg.len : 2, cfg.nc + ctx.tune('cols')));
      }
      const { len, nc, tries, uniq } = cfg;
      const secret = made ? made.code : uniq ? ctx.shuffle(ctx.range(nc)).slice(0, len) : ctx.range(len).map(() => ctx.rand(nc));
      // peeked pegs: drawn after the secret, and only when asked, so the normal game draws exactly the same numbers
      const nPeek = made || isLevel ? 0 : Math.min(len - 1, ctx.tune('peek'));
      const peek = nPeek ? ctx.shuffle(ctx.range(len)).slice(0, nPeek) : [];
      const rows = []; let cur = Array(len).fill(-1), over = false;
      const seg = isLevel || made ? null : ctx.optionSeg('len', [[4, T('4 pegs', '4 pinnen')], [5, T('5 pegs', '5 pinnen')]], 4);
      const vseg = isLevel || made || ctx.locked ? null : ctx.choice(VARS, v, (nv) => { ctx.setSetting('var', nv); ctx.restart(); }, 'var');
      const list = h('div', { class: 'ck' });
      const palette = h('div', { class: 'ck-palette' }, COLS.slice(0, nc).map((c, i) => h('button', { style: { background: c }, 'data-sym': i, 'aria-label': T('colour ', 'kleur ') + (i + 1), onclick: () => add(i) })));
      const submit = h('button', { class: 'btn primary', onclick: guess }, T('Check', 'Controleer'));
      const info = h('div', { class: 'ck-info' }, T(len + ' pegs · ' + nc + ' colours · ' + tries + ' guesses' + (uniq ? ' · no repeated colours' : ' · colours can repeat'), len + ' pinnen · ' + nc + ' kleuren · ' + tries + ' pogingen' + (uniq ? ' · geen dubbele kleuren' : ' · kleuren kunnen herhalen')));
      function score(g) {
        let b = 0, w = 0; const s = Array(nc).fill(0), q = Array(nc).fill(0);
        g.forEach((x, i) => { if (x === secret[i]) b++; else { s[secret[i]]++; q[x]++; } });
        for (let k = 0; k < nc; k++) w += Math.min(s[k], q[k]);
        return { b, w };
      }
      function add(c) { if (over) return; const i = cur.indexOf(-1); if (i < 0) return; cur[i] = c; ctx.sfx.tap(); render(); }
      function guess() {
        if (over || cur.includes(-1)) { ctx.toast(T('Fill in all the pegs first', 'Vul eerst alle pinnen')); return; }
        const sc = score(cur); rows.push({ g: cur, ...sc }); cur = Array(len).fill(-1);
        const data = { len, nc, tries, uniq, var: v, used: rows.length };
        if (sc.b === len) {
          over = true;
          const nb = !isLevel && v === 'std' && ctx.setBest(len, rows.length, 'min');
          ctx.setStat('cracked', ctx.stat('cracked', 0) + 1);
          render();
          ctx.finish({ win: true, score: rows.length, data, title: T('Code cracked', 'Code gekraakt'), stats: [[T('Guesses', 'Pogingen'), rows.length, nb]] });
          return;
        }
        ctx.sfx.soft();
        if (rows.length >= tries) { over = true; render(); ctx.finish({ win: false, score: tries + 1, data, title: T('Not cracked', 'Niet gekraakt'), text: T('The code is shown below the board.', 'De code staat onder het spelbord.') }); return; }
        render();
      }
      function pegs(g, editable) {
        return h('div', { class: 'ck-pegs', style: len >= 6 ? { gap: '5px' } : null }, g.map((x, i) => h('button', { class: 'ck-peg' + (x >= 0 ? ' f' : ''), style: x >= 0 ? { background: COLS[x] } : null, 'data-sym': x >= 0 ? x : null, onclick: editable ? () => { cur[i] = -1; render(); } : null })));
      }
      function render() {
        list.replaceChildren();
        for (let r = 0; r < tries; r++) {
          const row = rows[r], isCur = !over && r === rows.length;
          const g = row ? row.g : isCur ? cur : Array(len).fill(-1);
          const fb = h('div', { class: 'ck-fb', style: { gridTemplateColumns: len === 4 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)' } }, ctx.range(len).map((k) => h('i', { class: row ? (k < row.b ? 'b' : k < row.b + row.w ? 'w' : '') : '' })));
          list.appendChild(h('div', { class: 'ck-row' + (isCur ? ' cur' : ''), style: { opacity: row || isCur ? 1 : 0.45 } }, h('span', { class: 'no' }, r + 1), pegs(g, isCur), fb));
        }
        list.appendChild(h('div', { class: 'ck-secret' + (over ? ' open' : ''), 'aria-label': over ? T('Secret code', 'Geheime code') : T('Hidden code', 'Verborgen code') }, pegs(over ? secret : secret.map((x, i) => (peek.includes(i) ? x : -1)))));
        submit.disabled = over;
      }
      root.append(seg || vseg ? h('div', { class: 'g-row' }, seg, vseg) : '', info, list, palette, submit);
      render();
      // keys and controller: pick colours on the palette; with a full row Enter/A checks it
      ctx.input.grid(palette, 'button', { activate: (b) => (cur.includes(-1) ? b.click() : guess()) });
      const keys = { Backspace: 'erase' };
      for (let k = 1; k <= nc; k++) keys[k] = 'c' + k;
      ctx.input.on((a) => {
        if (a.action === 'erase') { const i = cur.findLastIndex((x) => x >= 0); if (i >= 0 && !over) { cur[i] = -1; render(); } return; }
        if (/^c\d$/.test(a.action)) { add(+a.action.slice(1) - 1); return; }
        return false;
      }, { keys });
    },
  });
})();
