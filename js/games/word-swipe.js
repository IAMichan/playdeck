/* Word Swipe: swipe across the letters in a wheel to make words, and every word you find fills its place in a small
   crossword. The crossword is generated from the shared dictionaries (js/data/dict-*.js) with ctx.rng, so daily
   challenges, duels and levels are the same for everyone. Content in English, Dutch and German: the content language
   follows the app language and is fixed in daily challenges and duels (option 'lang'). */
(function (App) {
  'use strict';
  const T = App.T;
  const DATA = App.DATA || {};
  const LANGS = ['en', 'nl', 'de'];

  // Dictionaries (3 to 7 letters), sorted and front-coded: a digit = the number of letters shared with the previous word.
  function decode(D) {
    const out = []; let prev = '', i = 0;
    while (i < D.length) {
      const p = D.charCodeAt(i++) - 48; let j = i;
      while (j < D.length && D.charCodeAt(j) > 57) j++;
      prev = prev.slice(0, p) + D.slice(i, j); out.push(prev); i = j;
    }
    return out;
  }
  const plain = (w) => w.length >= 3 && w.length <= 7 && /^[a-zäöü]+$/.test(w);
  const memo = {};
  /** Per content language: the answers (words that may go in the grid, common ones) and the extra accepted words. */
  function dict(lang) {
    if (memo[lang]) return memo[lang];
    let ans, extra = [];
    if (lang === 'nl') ans = decode(DATA['dict-nl'] || '');
    else if (lang === 'de') ans = decode(DATA['dict-de'] || '');
    else { ans = decode(DATA['dict-en'] || ''); extra = decode(DATA['dict-en-x'] || ''); }
    ans = ans.filter(plain); extra = extra.filter(plain);
    const byLen = {};
    for (const w of ans) (byLen[w.length] = byLen[w.length] || []).push(w);
    return (memo[lang] = { ans, extra, byLen });
  }
  const tally = (s) => { const m = {}; for (const c of s) m[c] = (m[c] || 0) + 1; return m; };
  const fits = (w, m) => { const k = {}; for (const c of w) { k[c] = (k[c] || 0) + 1; if (k[c] > (m[c] || 0)) return false; } return true; };

  /* Size of a puzzle per number of letters: [fewest words, most words, columns, rows]. */
  const SIZES = { 4: [3, 4, 7, 7], 5: [4, 6, 8, 8], 6: [5, 8, 9, 9], 7: [6, 10, 10, 10] };

  /* Crossword layout: the longest word first, then the others crossing what is already there. A word never touches
     another word except where they cross, so no accidental words appear. */
  function layout(rng, subs, maxW, cols, rows) {
    const cells = new Map(), placed = [];
    const K = (r, c) => (r + 64) * 256 + (c + 64);
    let r0 = 0, r1 = 0, c0 = 0, c1 = 0;
    const put = (w, r, c, d) => {
      const dr = d, dc = 1 - d;
      for (let k = 0; k < w.length; k++) {
        const key = K(r + dr * k, c + dc * k), cell = cells.get(key) || { ch: w[k], h: false, v: false };
        if (d) cell.v = true; else cell.h = true;
        cells.set(key, cell);
      }
      r0 = Math.min(r0, r); c0 = Math.min(c0, c); r1 = Math.max(r1, r + dr * (w.length - 1)); c1 = Math.max(c1, c + dc * (w.length - 1));
      placed.push({ w, r, c, d });
    };
    const spot = (w, r, c, d) => {
      const dr = d, dc = 1 - d, L = w.length;
      if (cells.has(K(r - dr, c - dc)) || cells.has(K(r + dr * L, c + dc * L))) return null;
      let cross = 0;
      for (let k = 0; k < L; k++) {
        const y = r + dr * k, x = c + dc * k, cell = cells.get(K(y, x));
        if (cell) { if (cell.ch !== w[k] || (d ? cell.v : cell.h)) return null; cross++; }
        else if (cells.has(K(y + dc, x + dr)) || cells.has(K(y - dc, x - dr))) return null;
      }
      if (!cross || cross === L) return null;
      const nr0 = Math.min(r0, r), nc0 = Math.min(c0, c), nr1 = Math.max(r1, r + dr * (L - 1)), nc1 = Math.max(c1, c + dc * (L - 1));
      if (nc1 - nc0 + 1 > cols || nr1 - nr0 + 1 > rows) return null;
      return { r, c, d, cross, area: (nc1 - nc0 + 1) * (nr1 - nr0 + 1) };
    };
    const longest = Math.max(...subs.map((w) => w.length));
    const tops = subs.filter((w) => w.length === longest), first = tops[Math.floor(rng() * tops.length)];
    put(first, 0, 0, rng() < 0.5 || first.length > rows ? 0 : 1);
    const rest = subs.filter((w) => w !== first).map((w) => [w, w.length + rng() * 2.5]).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
    for (let pass = 0; pass < 2 && placed.length < maxW; pass++) {
      for (const w of rest) {
        if (placed.length >= maxW) break;
        if (placed.some((p) => p.w === w)) continue;
        let best = null, bs = -Infinity;
        for (const [key, cell] of cells) {
          const y = Math.floor(key / 256) - 64, x = (key % 256) - 64;
          for (let i = 0; i < w.length; i++) {
            if (w[i] !== cell.ch) continue;
            for (const d of [0, 1]) {
              const s = spot(w, d ? y - i : y, d ? x : x - i, d);
              if (!s) continue;
              const sc = s.cross * 6 - s.area * 0.15 + rng() * 4;
              if (sc > bs) { bs = sc; best = s; }
            }
          }
        }
        if (best) put(w, best.r, best.c, best.d);
      }
    }
    return { cols: c1 - c0 + 1, rows: r1 - r0 + 1, words: placed.map((p) => ({ w: p.w, r: p.r - r0, c: p.c - c0, d: p.d })) };
  }

  /** A puzzle: the letters of a seed word and a crossword of words made from them. */
  function generate(rng, lang, n, minW, maxW, cols, rows) {
    const D = dict(lang);
    let best = null;
    const better = (a, b) => !b || Math.min(a.words.length, maxW) > Math.min(b.words.length, maxW) || (a.words.length === b.words.length && a.cols * a.rows < b.cols * b.rows);
    for (let len = n; len >= 3 && !(best && best.words.length >= minW); len--) {
      const seeds = D.byLen[len] || [];
      for (let a = 0; a < 60 && seeds.length; a++) {
        const seed = seeds[Math.floor(rng() * seeds.length)], pool = tally(seed);
        const subs = D.ans.filter((w) => w.length <= len && fits(w, pool));
        if (subs.length < minW && best) continue;
        for (let b = 0; b < 6; b++) {
          const lay = layout(rng, subs, maxW, cols, rows);
          if (better(lay, best)) best = Object.assign(lay, { seed });
        }
        // a full grid, or after a few seeds one that is big enough
        if (best.words.length >= maxW || (a >= 6 && best.words.length >= minW)) break;
      }
    }
    if (!best) return null;
    // the wheel: the seed's letters in a mixed order that doesn't spell a grid word
    let letters = best.seed.split('');
    for (let k = 0; k < 12; k++) {
      letters = shuffleWith(rng, letters);
      if (!best.words.some((x) => x.w === letters.join(''))) break;
    }
    best.words.sort((a, b) => a.w.length - b.w.length || (a.w < b.w ? -1 : 1));
    return { lang, letters, cols: best.cols, rows: best.rows, words: best.words };
  }
  function shuffleWith(rng, a) {
    const b = a.slice();
    for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
    return b;
  }
  /** Every word the letters make that counts (grid words and extra words). */
  function accepted(lang, letters) {
    const D = dict(lang), pool = tally(letters.join(''));
    return new Set(D.ans.concat(D.extra).filter((w) => w.length <= letters.length && fits(w, pool)));
  }

  /* Levels: 4 letters (1–10), 5 (11–25), 6 (26–45) and 7 (46–60), with a few more words further into each world.
     Endless levels after that: 6 and 7 letters, the number of words rising towards 11. */
  const WORLDS = [[T('Four letters', 'Vier letters'), 1], [T('Five letters', 'Vijf letters'), 11], [T('Six letters', 'Zes letters'), 26], [T('Seven letters', 'Zeven letters'), 46]];
  const starsOf = (r) => (r.hints ? (r.hints <= 2 ? 2 : 1) : 3);
  const STARS_TEXT = T('3★ without hints · 2★ with at most 2 hints', '3★ zonder hints · 2★ met hoogstens 2 hints');
  function levelCfg(n) {
    const size = n <= 10 ? 4 : n <= 25 ? 5 : n <= 45 ? 6 : 7;
    const from = { 4: 1, 5: 11, 6: 26, 7: 46 }[size], len = { 4: 10, 5: 15, 6: 20, 7: 15 }[size], k = (n - from) / (len - 1);
    const [lo, hi] = SIZES[size], words = Math.round(lo + (hi - lo) * k);
    return { options: { size, words }, goal: T(`Fill the grid: up to ${words} words from ${size} letters`, `Vul het rooster: tot ${words} woorden uit ${size} letters`), stars: starsOf, starsText: STARS_TEXT };
  }
  function endlessCfg(k) {
    const G = App.levels, size = G.cycle(k, [6, 7, 7]), words = Math.round(G.grow(k, size === 6 ? 8 : 9, 11, 30));
    return { options: { size, words }, goal: T(`Fill the grid: up to ${words} words from ${size} letters`, `Vul het rooster: tot ${words} woorden uit ${size} letters`), stars: starsOf, starsText: STARS_TEXT };
  }

  const SHUFFLE = '<path d="M3.5 7.5h3c4.5 0 6.5 9 11 9h3"/><path d="M18 13.5l3 3-3 3"/><path d="M3.5 16.5h3c1.6 0 2.8-1.2 3.9-2.8M13.6 10.3c1.1-1.6 2.3-2.8 3.9-2.8h3"/><path d="M18 4.5l3 3-3 3"/>';

  const css = `
  .wsw { display: flex; flex-direction: column; align-items: center; gap: 10px; width: 100%; }
  .wsw-board { --cs: min(46px, calc((min(100vw, 540px) - 40px) / var(--cols) - 3px), calc((100dvh - 590px) / var(--rows) - 3px)); --cs2: max(var(--cs), 21px);
    display: grid; gap: 3px; grid-template-columns: repeat(var(--cols), var(--cs2)); grid-template-rows: repeat(var(--rows), var(--cs2)); margin: 4px auto 0; }
  .wsw-cell { display: grid; place-items: center; border-radius: 6px; background: var(--p-cream); border: 2px solid var(--ill-ink); box-shadow: 0 2px 0 var(--ill-shadow);
    font-size: calc(var(--cs2) * .56); font-weight: 800; line-height: 1; color: #231F2A; text-transform: uppercase; user-select: none; }
  .wsw-cell.hint { color: #6B6372; }
  .wsw-cell.on { background: var(--p-green); color: #fff; text-shadow: 0 1px 0 rgba(35,31,42,.35); }
  .wsw-cell.new { animation: wsw-pop .38s var(--ease) both; }
  .wsw-cell.flash { animation: wsw-flash .55s var(--ease); }
  @keyframes wsw-pop { 0% { transform: scale(.6); } 60% { transform: scale(1.12); } 100% { transform: none; } }
  @keyframes wsw-flash { 0%, 100% { transform: none; } 30% { transform: scale(1.15); filter: brightness(1.15); } }
  .wsw-cur { min-height: 42px; display: flex; align-items: center; justify-content: center; gap: 8px; flex-wrap: wrap; }
  .wsw-word { display: flex; gap: 3px; min-height: 38px; align-items: center; padding: 3px 10px; border-radius: 9px; background: var(--accent); color: var(--accent-ink); font-size: 22px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
  .wsw-word:empty { display: none; }
  .wsw-word.bad { background: var(--bad); color: #fff; animation: shake .35s; }
  .wsw-word.old { background: var(--surface-3); color: var(--ink); }
  .wsw-word.good { background: var(--p-green); color: #fff; }
  .wsw-word.extra { background: var(--p-yellow); color: #231F2A; }
  .wsw-cur .btn { min-width: 40px; padding-inline: 10px; }
  .wsw-word small { font-size: 13px; font-weight: 700; letter-spacing: 0; text-transform: none; margin-left: 6px; }
  .wsw-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .wsw-play { display: grid; grid-template-columns: 52px auto 52px; align-items: end; gap: 10px; width: min(100%, 420px); justify-content: center; }
  .wsw-wheel { container-type: inline-size; position: relative; width: min(62vw, 260px, max(170px, calc(100dvh - 590px))); aspect-ratio: 1; border-radius: 50%; touch-action: none; user-select: none; -webkit-user-select: none;
    background: var(--surface-2); border: 2px solid var(--line-2); box-shadow: inset 0 0 0 10px var(--surface); }
  .wsw-wheel svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .wsw-wheel polyline { fill: none; stroke: var(--accent); stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; opacity: .75; }
  .wsw-l { position: absolute; width: 25%; aspect-ratio: 1; transform: translate(-50%, -50%); border-radius: 50%; border: 0; padding: 0; background: transparent; color: var(--ink);
    font: inherit; font-size: 15cqw; font-weight: 800; line-height: 1; text-transform: uppercase; display: grid; place-items: center; cursor: pointer; transition: background .12s, color .12s, transform .12s; }
  .wsw-l.sel { background: var(--accent); color: var(--accent-ink); transform: translate(-50%, -50%) scale(1.06); }
  .wsw-wheel.mix .wsw-l { animation: wsw-mix .32s var(--ease); }
  @keyframes wsw-mix { 0% { opacity: 0; transform: translate(-50%, -50%) scale(.4) rotate(-40deg); } }
  .wsw-round { position: relative; width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; padding: 0; border: 2px solid var(--ill-ink); cursor: pointer;
    background: var(--p-pink); color: #fff; box-shadow: 0 3px 0 var(--ill-shadow); }
  .wsw-round:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--ill-shadow); }
  .wsw-round svg { width: 26px; height: 26px; stroke-width: 2.2; }
  .wsw-round.ext { background: var(--p-yellow); color: #231F2A; }
  .wsw-round b { position: absolute; top: -6px; right: -6px; min-width: 22px; height: 22px; padding: 0 5px; border-radius: 11px; display: grid; place-items: center; font-size: 12px;
    background: var(--surface); color: var(--ink); border: 2px solid var(--ill-ink); }
  @media (prefers-reduced-motion: reduce) { .wsw-cell.new, .wsw-cell.flash, .wsw-wheel.mix .wsw-l, .wsw-word.bad { animation: none; } }
  `;

  /* Illustrated tile: a letter wheel with three wooden letter tiles and a swipe through them. */
  const K = '#231F2A', O = `stroke="${K}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
  const L = { T: 'M-2.1-2.4h4.2M0-2.4v4.8', O: 'M0-2.5c-2.6 0-2.6 5 0 5s2.6-5 0-5z', N: 'M-1.9 2.4v-4.8l3.8 4.8v-4.8' };
  const letterTile = (ch, x, y) => `<rect x="${x - 5}" y="${y - 3.2}" width="10" height="10" rx="2.4" fill="#A8743F" ${O}/>` +
    `<rect x="${x - 5}" y="${y - 5.2}" width="10" height="10" rx="2.4" fill="#EBC48E" ${O}/>` +
    `<path d="M${x - 3} ${y - 3.2}h2.4" stroke="rgba(255,255,255,.55)" stroke-width="1.4" stroke-linecap="round"/>` +
    `<path d="${L[ch]}" transform="translate(${x} ${y + .2}) scale(1.05)" fill="none" stroke="${K}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`;
  const swipe = 'M24 11.8L13.6 29.4H34.4';
  const art = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#4E9F5E" ${O}/>` +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
    '<ellipse cx="24" cy="43" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
    `<circle cx="24" cy="25.4" r="16.5" fill="#CDBF9F" ${O}/><circle cx="24" cy="23" r="16.5" fill="#FBF6EA" ${O}/>` +
    '<path d="M12.6 18.2a12.4 12.4 0 0 1 6-6.4" fill="none" stroke="rgba(35,31,42,.12)" stroke-width="1.6" stroke-linecap="round"/>' +
    `<path d="${swipe}" fill="none" stroke="${K}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${swipe}" fill="none" stroke="#F2C641" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    letterTile('T', 24, 11.8) + letterTile('O', 13.6, 29.4) + letterTile('N', 34.4, 29.4);

  App.register({
    id: 'word-swipe',
    name: T('Word Swipe', 'Woordswipe'),
    cat: 'words',
    by: 'IAMichan',
    added: '2026-12-12',
    desc: T('Swipe across the letters in the wheel and fill the crossword with every word they make.', 'Swipe over de letters in het wiel en vul het kruiswoordraadsel met alle woorden die ze vormen.'),
    tags: 'swipe wheel letters anagram crossword kruiswoord letterwiel woorden words wort kreuzwort wordscapes',
    icon: '<circle cx="12" cy="14.5" r="7"/><path d="M12 11l-3 5.5h6"/><path d="M5.5 2.5h13v4h-13zM9.8 2.5v4M14.2 2.5v4"/>',
    art,
    help: T(`<p>Make words with the letters in the wheel. Every word in the crossword above is made from them.</p>
      <ul><li><b>Swipe</b> across the letters, without lifting your finger, and let go to try the word.</li>
      <li>Or <b>tap</b> the letters one by one and press the check mark. On a keyboard, just type the word and press Enter.</li>
      <li>A word from the crossword fills its squares. Found a real word that isn't in it? That's an <b>extra word</b>.</li>
      <li><b>Shuffle</b> mixes the letters, which often helps you see a new word. A <b>hint</b> shows one letter.</li></ul>
      <p>The words come from the language you play Playdeck in: English, Dutch or German.</p>
      <h3>Levels</h3><p>Sixty levels from four to seven letters, then endless levels. Three stars without hints.</p>`,
    `<p>Maak woorden met de letters in het wiel. Elk woord in het kruiswoordraadsel erboven is ervan gemaakt.</p>
      <ul><li><b>Swipe</b> over de letters, zonder je vinger op te tillen, en laat los om het woord te proberen.</li>
      <li>Of <b>tik</b> de letters een voor een aan en druk op het vinkje. Met een toetsenbord typ je het woord en druk je op Enter.</li>
      <li>Een woord uit het kruiswoordraadsel vult zijn vakjes. Een echt woord gevonden dat er niet in staat? Dat is een <b>extra woord</b>.</li>
      <li><b>Husselen</b> zet de letters anders neer, zo zie je vaak een nieuw woord. Een <b>hint</b> laat één letter zien.</li></ul>
      <p>De woorden zijn in de taal waarin je Playdeck speelt: Nederlands, Engels of Duits.</p>
      <h3>Levels</h3><p>Zestig levels van vier tot zeven letters, daarna eindeloze levels. Drie sterren zonder hints.</p>`),
    controls: [
      { keys: 'A–Z', touch: T('Swipe across the letters', 'Swipe over de letters'), do: T('Make a word', 'Maak een woord') },
      { keys: 'Enter', pad: 'A', touch: T('Let go, or tap the check mark', 'Loslaten, of tik op het vinkje'), do: T('Try the word', 'Probeer het woord') },
      { keys: 'Backspace', do: T('Remove the last letter', 'Laatste letter weghalen') },
      { keys: 'Space', pad: 'Y', touch: T('Tap the shuffle button', 'Tik op de husselknop'), do: T('Shuffle the letters', 'Letters husselen') },
    ],
    score: { unit: 'time', better: 'min' },
    daily: true,
    zen: { hide: ['t'] },
    hints: { cost: T('Shows one letter', 'Laat één letter zien') },
    data: ['dict-en', 'dict-en-x', 'dict-nl', 'dict-de'],
    credits: T('English words from the public-domain ENABLE list; Dutch words from wordfreq and OpenTaal.', 'Engelse woorden uit de ENABLE-lijst (publiek domein); Nederlandse woorden uit wordfreq en OpenTaal.'),
    tune: [
      { key: 'words', name: T('Words in the grid', 'Woorden in het rooster'), desc: T('Compared with the normal puzzle.', 'Vergeleken met de gewone puzzel.'), min: 50, max: 150, step: 10, def: 100, restart: true, fmt: (v) => v + '%' },
      { key: 'reach', name: T('Swipe reach', 'Bereik van de swipe'), desc: T('How close to a letter your finger has to come.', 'Hoe dicht je vinger bij een letter moet komen.'), min: 60, max: 140, step: 5, def: 100, feel: true, fmt: (v) => v + '%' },
    ],
    levels: { count: 60, get: levelCfg, endless: (k) => endlessCfg(k), worlds: WORLDS },
    bestLabel: (s) => { const v = s.get('best:6', null); return v != null ? App.fmtTime(v) : null; },
    achievements: [
      { id: 'extra', name: T('Treasure hunter', 'Schatzoeker'), desc: T('Find 5 extra words in one puzzle.', 'Vind 5 extra woorden in één puzzel.'), icon: 'sparkle', test: (e) => e.data && e.data.extra >= 5 },
      { id: 'clean', name: T('No help needed', 'Geen hulp nodig'), desc: T('Solve a seven-letter puzzle without hints.', 'Los een puzzel met zeven letters op zonder hints.'), icon: 'starFill', test: (e) => e.win && !e.hints && e.data && e.data.size === 7 },
      { id: 'fast', name: T('Swift fingers', 'Snelle vingers'), desc: T('Solve a six-letter puzzle within one minute.', 'Los een puzzel met zes letters op binnen een minuut.'), icon: 'bolt', test: (e) => e.win && e.data && e.data.size === 6 && e.score <= 60 && e.mode !== 'zen' },
      { id: 'many', name: T('Word collector', 'Woordverzamelaar'), desc: T('Find 300 words in total.', 'Vind in totaal 300 woorden.'), icon: 'medal', test: () => App.records('word-swipe').get('stat:words', 0) >= 300 },
    ],
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const isLevel = ctx.mode === 'level';
      const lang = ctx.option('lang', LANGS.includes(App.lang) ? App.lang : 'en');
      const L = LANGS.includes(lang) ? lang : 'en';
      const sizeSeg = isLevel ? null : ctx.optionSeg('size', [[5, T('5 letters', '5 letters')], [6, T('6 letters', '6 letters')], [7, T('7 letters', '7 letters')]], 6);
      const size = Math.max(4, Math.min(7, Number(ctx.option('size', 6)) || 6));
      const [lo, hi, cols, rows] = SIZES[size];
      const pct = ctx.tune('words') / 100;
      const maxW = Math.max(2, Math.round((isLevel ? ctx.option('words', hi) : hi) * pct));
      const minW = Math.max(2, Math.min(maxW, Math.round(Math.min(lo, maxW - 1) * Math.min(1, pct))));
      const sig = [L, size, maxW, ctx.mode, ctx.session && ctx.session.level].join('|');

      // resume a round that was left, or make a new puzzle
      const saved = ctx.load();
      let P = saved && saved.v === 1 && saved.sig === sig && saved.p ? saved.p : null;
      if (!P) P = generate(ctx.rng.next, L, size, minW, maxW, cols + (size === 7 && pct > 1 ? 2 : 0), rows + (pct > 1 ? 2 : 0));
      if (!P) { root.append(ctx.placeholder({ title: T('No words', 'Geen woorden'), text: T('The word list could not be loaded.', 'De woordenlijst kon niet worden geladen.') })); return; }
      const valid = accepted(L, P.letters);
      const found = new Set(saved && P === saved.p ? saved.found : []);
      const extras = new Set(saved && P === saved.p ? saved.extra : []);
      const shown = new Set(saved && P === saved.p ? saved.shown : []); // cells shown by a hint
      const hintsBefore = saved && P === saved.p ? saved.hints || 0 : 0;
      let letters = P.letters.slice(), done = false;

      // the grid: one element per square that a word uses
      const key = (r, c) => r * 32 + c;
      const cellEl = new Map();
      const wordCells = P.words.map((x) => x.w.split('').map((_, k) => key(x.r + x.d * k, x.c + (1 - x.d) * k)));
      const board = h('div', { class: 'wsw-board', role: 'img', style: { '--cols': P.cols, '--rows': P.rows } });
      P.words.forEach((x, i) => wordCells[i].forEach((k, j) => {
        if (cellEl.has(k)) return;
        const el = h('div', { class: 'wsw-cell', style: { gridRow: Math.floor(k / 32) + 1, gridColumn: (k % 32) + 1 } });
        el.dataset.ch = x.w[j];
        cellEl.set(k, el); board.appendChild(el);
      }));
      const filled = () => { const s = new Set(); P.words.forEach((x, i) => { if (found.has(x.w)) wordCells[i].forEach((k) => s.add(k)); }); return s; };
      function paint(fresh) {
        const on = filled();
        for (const [k, el] of cellEl) {
          const isOn = on.has(k), vis = isOn || shown.has(k);
          el.textContent = vis ? el.dataset.ch : '';
          el.classList.toggle('on', isOn);
          el.classList.toggle('hint', !isOn && shown.has(k));
          if (fresh && fresh.has(k)) { el.classList.remove('new'); void el.offsetWidth; el.classList.add('new'); }
        }
        board.setAttribute('aria-label', T(`Crossword: ${found.size} of ${P.words.length} words found`, `Kruiswoord: ${found.size} van de ${P.words.length} woorden gevonden`));
        bar.set('f', found.size + ' / ' + P.words.length);
        extBtn.lastChild.textContent = extras.size;
      }

      const bar = ctx.bar([{ key: 't', label: T('Time', 'Tijd'), value: ctx.fmtTime(0) }, { key: 'f', label: T('Words', 'Woorden'), value: '0 / ' + P.words.length, hl: true }]);
      const timer = ctx.timer((s) => bar.set('t', ctx.fmtTime(s)));

      // the current word, with a check mark and a cross when it was tapped together
      const wordEl = h('div', { class: 'wsw-word' });
      const okBtn = ctx.btn('', () => submit(), 'primary', 'check');
      okBtn.setAttribute('aria-label', T('Try the word', 'Probeer het woord'));
      const clrBtn = ctx.btn('', () => { sel = []; tapMode = false; render(); }, '', 'x');
      clrBtn.setAttribute('aria-label', T('Clear', 'Wissen'));
      const cur = h('div', { class: 'wsw-cur' }, wordEl, okBtn, clrBtn);
      const msg = h('p', { class: 'wsw-sr', role: 'status' }); // for screen readers; the word itself shows it

      // the wheel
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      const svg = ctx.svg('', '', '0 0 100 100'); svg.appendChild(line);
      const wheel = h('div', { class: 'wsw-wheel' }, svg);
      let btns = [];
      const pos = (i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / letters.length, R = letters.length <= 4 ? 30 : 33; return [50 + R * Math.cos(a), 50 + R * Math.sin(a)]; };
      function buildWheel() {
        btns.forEach((b) => b.remove());
        btns = letters.map((ch, i) => {
          const [x, y] = pos(i);
          const b = h('button', { type: 'button', class: 'wsw-l', style: { left: x + '%', top: y + '%' }, 'aria-label': T('Letter ', 'Letter ') + ch.toUpperCase() }, ch);
          b.addEventListener('click', (e) => { if (e.detail === 0) tap(i); });
          wheel.appendChild(b);
          return b;
        });
      }
      const shuffleBtn = h('button', { type: 'button', class: 'wsw-round', 'aria-label': T('Shuffle the letters', 'Letters husselen'), title: T('Shuffle', 'Husselen'), onclick: () => shuffle() }, ctx.svg(SHUFFLE));
      const extBtn = h('button', { type: 'button', class: 'wsw-round ext', title: T('Extra words', 'Extra woorden'), onclick: () => {
        ctx.toast(extras.size ? T('Extra words: ', 'Extra woorden: ') + [...extras].join(', ').toUpperCase() : T('No extra words yet. Find real words that are not in the crossword.', 'Nog geen extra woorden. Vind echte woorden die niet in het kruiswoord staan.'));
      } }, App.icon('sparkle'), h('span', { class: 'wsw-sr' }, T('Extra words', 'Extra woorden') + ' '), h('b', null, '0'));

      let sel = [], tapMode = false, drag = null, moved = false, ptr = null, msgT = null;
      function render() {
        btns.forEach((b, i) => b.classList.toggle('sel', sel.includes(i)));
        wordEl.className = 'wsw-word';
        wordEl.textContent = sel.map((i) => letters[i]).join('');
        const showTools = tapMode && sel.length > 0;
        okBtn.hidden = clrBtn.hidden = !showTools;
        const pts = sel.map(pos);
        if (ptr && drag != null) pts.push(ptr);
        line.setAttribute('points', pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
      }
      function say(text, cls) {
        msg.textContent = text ? wordEl.textContent.toUpperCase() + ': ' + text : '';
        if (text) wordEl.appendChild(h('small', null, text));
        if (cls) { wordEl.className = 'wsw-word ' + cls; }
        clearTimeout(msgT);
        msgT = setTimeout(() => { if (!sel.length) { wordEl.textContent = ''; wordEl.className = 'wsw-word'; } msg.textContent = ''; }, 1100);
      }
      ctx.cleanup(() => clearTimeout(msgT));
      function tap(i) {
        if (done) return;
        if (!timer.running) timer.start();
        if (!tapMode) { sel = []; tapMode = true; }
        const at = sel.indexOf(i);
        if (at < 0) sel.push(i); else sel = sel.slice(0, at);
        ctx.sfx.tap(); render();
      }
      function shuffle() {
        if (done) return;
        const pick = sel.map((i) => letters[i]);
        letters = shuffleWith(ctx.rng.next, letters);
        sel = []; tapMode = false;
        buildWheel();
        // keep a word you were tapping, on the letters' new places
        const used = new Set();
        for (const ch of pick) { const j = letters.findIndex((c, k) => c === ch && !used.has(k)); used.add(j); sel.push(j); }
        if (sel.length) tapMode = true;
        wheel.classList.remove('mix'); void wheel.offsetWidth; if (!App.reducedMotion()) wheel.classList.add('mix');
        ctx.sfx.tap(); render(); store();
      }
      function store() {
        if (done) return;
        ctx.save({ v: 1, sig, p: Object.assign({}, P, { letters }), found: [...found], extra: [...extras], shown: [...shown], hints: hintsBefore + (ctx.hintsUsed || 0), t: timer.get() });
      }
      function submit() {
        const w = sel.map((i) => letters[i]).join('');
        sel = []; tapMode = false;
        render();
        if (!w) return;
        wordEl.textContent = w;
        if (w.length < 3) { say(T('Too short', 'Te kort'), 'bad'); ctx.sfx.soft(); return; }
        const idx = P.words.findIndex((x) => x.w === w);
        if (idx >= 0 && !found.has(w)) {
          const before = filled();
          found.add(w);
          ctx.sfx.good(); ctx.vibrate(12);
          say('', 'good');
          paint(new Set(wordCells[idx].filter((k) => !before.has(k))));
          autoComplete(); store(); checkWin();
        } else if (idx >= 0) {
          say(T('Already found', 'Al gevonden'), 'old'); ctx.sfx.soft();
          wordCells[idx].forEach((k) => { const el = cellEl.get(k); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); });
        } else if (valid.has(w)) {
          if (extras.has(w)) { say(T('Already found', 'Al gevonden'), 'old'); ctx.sfx.soft(); return; }
          extras.add(w); ctx.setStat('extra', ctx.stat('extra', 0) + 1);
          say(T('Extra word!', 'Extra woord!'), 'extra'); ctx.sfx.tap(); paint(); store();
        } else { say(T('Not a word here', 'Geen woord hier'), 'bad'); ctx.sfx.soft(); ctx.vibrate(30); }
      }
      // a word whose squares are all filled or shown counts as found
      function autoComplete() {
        let more = true;
        while (more) {
          more = false;
          const on = filled();
          P.words.forEach((x, i) => { if (!found.has(x.w) && wordCells[i].every((k) => on.has(k) || shown.has(k))) { found.add(x.w); more = true; } });
        }
        paint();
      }
      function checkWin() {
        if (found.size < P.words.length || done) return;
        done = true; timer.stop(); ctx.clearSave();
        const t = Math.max(1, timer.get()), hints = hintsBefore + (ctx.hintsUsed || 0);
        const rec = !ctx.zen && ctx.mode === 'solo' && !hints, had = ctx.best(size) != null;
        const nb = rec && ctx.setBest(size, t, 'min') && had;
        ctx.setStat('words', ctx.stat('words', 0) + P.words.length);
        const longest = P.words.reduce((a, x) => (x.w.length > a.length ? x.w : a), '');
        ctx.timeout(() => ctx.finish({
          win: true, score: t, hints,
          title: hints ? T('Crossword complete', 'Kruiswoord vol') : T('All found on your own', 'Alles zelf gevonden'),
          text: T('Longest word: <b>', 'Langste woord: <b>') + longest.toUpperCase() + '</b>.',
          data: { size, extra: extras.size, words: P.words.length, lang: L },
          stats: [[T('Time', 'Tijd'), ctx.fmtTime(t), nb], [T('Words', 'Woorden'), P.words.length], [T('Extra words', 'Extra woorden'), extras.size], [T('Hints', 'Hints'), hints]],
        }), 650);
      }
      ctx.onHint(() => {
        if (done) return false;
        const on = filled();
        const open = P.words.map((x, i) => i).filter((i) => !found.has(P.words[i].w));
        if (!open.length) return false;
        // the word with the fewest missing letters gets its first missing letter
        open.sort((a, b) => wordCells[a].filter((k) => !on.has(k) && !shown.has(k)).length - wordCells[b].filter((k) => !on.has(k) && !shown.has(k)).length);
        const k = wordCells[open[0]].find((c) => !on.has(c) && !shown.has(c));
        if (k == null) return false;
        if (!timer.running) timer.start();
        shown.add(k);
        paint(new Set([k]));
        autoComplete(); store();
        ctx.timeout(checkWin, 0);
        return true;
      });

      // swiping: the letter under the finger joins the word; back over the previous letter takes the last one off
      const at = (e) => { const r = wheel.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100]; };
      const hit = (p) => {
        const reach = 12.5 * (ctx.tune('reach') / 100);
        let best = -1, bd = Infinity;
        letters.forEach((_, i) => { const [x, y] = pos(i), d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = i; } });
        return bd <= reach ? best : -1;
      };
      ctx.on(wheel, 'pointerdown', (e) => {
        if (done || drag != null) return;
        const p = at(e), i = hit(p);
        if (i < 0) return;
        e.preventDefault();
        drag = e.pointerId; moved = false; ptr = p;
        try { wheel.setPointerCapture(e.pointerId); } catch (_e) { /* no real pointer */ }
        if (!timer.running) timer.start();
        if (tapMode && sel.length) {
          const k = sel.indexOf(i);
          if (k < 0) sel.push(i); else if (k === sel.length - 1) sel.pop(); else sel = sel.slice(0, k + 1);
        } else { sel = [i]; tapMode = false; }
        ctx.sfx.tap(); render();
      });
      ctx.on(wheel, 'pointermove', (e) => {
        if (e.pointerId !== drag) return;
        ptr = at(e);
        const i = hit(ptr);
        if (i >= 0 && !sel.includes(i)) { sel.push(i); moved = true; ctx.sfx.tap(); ctx.vibrate(5); }
        else if (i >= 0 && sel.length >= 2 && sel[sel.length - 2] === i) { sel.pop(); moved = true; }
        render();
      });
      const up = (e) => {
        if (e.pointerId !== drag) return;
        drag = null; ptr = null;
        if (moved) submit(); else { tapMode = sel.length > 0; render(); }
      };
      ctx.on(wheel, 'pointerup', up);
      ctx.on(wheel, 'pointercancel', (e) => { if (e.pointerId !== drag) return; drag = null; ptr = null; sel = []; tapMode = false; render(); });

      ctx.keys((e) => {
        if (done || e.metaKey || e.ctrlKey || e.altKey) return;
        const onBtn = e.target && e.target.tagName === 'BUTTON';
        if (e.key === 'Enter') { if (onBtn) return; e.preventDefault(); submit(); }
        else if (e.key === 'Backspace') { e.preventDefault(); if (sel.length) { sel.pop(); tapMode = sel.length > 0; render(); } }
        else if (e.key === 'Escape' && sel.length) { e.preventDefault(); sel = []; tapMode = false; render(); }
        else if ((e.key === ' ' && !onBtn) || e.key === 'GamepadY') { e.preventDefault(); shuffle(); }
        else if (e.key.length === 1) {
          const ch = e.key.toLowerCase(), j = letters.findIndex((c, k) => c === ch && !sel.includes(k));
          if (j < 0) return;
          e.preventDefault();
          if (!tapMode) { sel = []; tapMode = true; }
          if (!timer.running) timer.start();
          sel.push(j); ctx.sfx.tap(); render();
        }
      });

      buildWheel();
      const play = h('div', { class: 'wsw-play' }, shuffleBtn, wheel, extBtn);
      const wrap = h('div', { class: 'wsw' }, ...[sizeSeg ? h('div', { class: 'g-row' }, sizeSeg) : null, bar, board, cur, play, msg].filter(Boolean));
      wrap.wsw = { words: () => P.words.map((x) => x.w), letters: () => letters.slice(), found, extras, valid }; // for the tests
      root.append(wrap);
      if (saved && P === saved.p && saved.t) timer.reset(saved.t);
      autoComplete(); render();
      ctx.canHint(true);
    },
  });
  // for the tests
  if (App.byId && App.byId['word-swipe']) App.byId['word-swipe']._ws = { generate, accepted, dict };
})(window.App);
