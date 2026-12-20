(function () {
  const T = App.T;
  const css = `
  .sq { --sq-sh: var(--ill-shadow); position: relative; width: min(100%, 420px); aspect-ratio: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 14px; padding: 16px 16px 20px; box-sizing: border-box; user-select: none; -webkit-user-select: none; touch-action: none;
    border: 2px solid var(--ill-ink); border-radius: 26px; box-shadow: 0 5px 0 var(--sq-sh);
    background: repeating-linear-gradient(94deg, transparent 0 9px, rgba(120, 72, 30, .13) 9px 11px, transparent 11px 23px), var(--p-wood); }
  [data-theme="dark"] .sq { --sq-sh: rgba(0, 0, 0, .6); }
  .sq-pad { position: relative; border: 2px solid var(--ill-ink); border-radius: 22px; cursor: pointer; background: var(--c); touch-action: none; padding: 0;
    box-shadow: 0 6px 0 var(--ill-ink), inset 0 -8px 0 rgba(0, 0, 0, .14); filter: brightness(.74) saturate(.8);
    transition: filter .2s, transform .08s, box-shadow .08s; }
  .sq-pad::before { content: ""; position: absolute; left: 30%; top: 24%; width: 30%; height: 8%; border-radius: 99px; background: rgba(255, 255, 255, .5); }
  .sq-pad::after { content: ""; position: absolute; left: 63%; top: 24%; width: 8%; height: 8%; border-radius: 50%; background: rgba(255, 255, 255, .5); }
  .sq-pad:nth-child(n+3)::before, .sq-pad:nth-child(n+3)::after { top: 12%; }
  .sq-pad:nth-child(1) { border-top-left-radius: 56% 56%; }
  .sq-pad:nth-child(2) { border-top-right-radius: 56% 56%; }
  .sq-pad:nth-child(3) { border-bottom-left-radius: 56% 56%; }
  .sq-pad:nth-child(odd)::before { left: 26%; } .sq-pad:nth-child(odd)::after { left: 59%; }
  .sq-pad:nth-child(even)::before { left: 14%; } .sq-pad:nth-child(even)::after { left: 47%; }
  .sq-pad:nth-child(4) { border-bottom-right-radius: 56% 56%; }
  .sq.sq-in .sq-pad { filter: brightness(.9) saturate(.95); }
  .sq-pad.lit { filter: brightness(1.12) saturate(1.1); transition: filter .03s, transform .08s, box-shadow .08s;
    box-shadow: 0 6px 0 var(--ill-ink), inset 0 -8px 0 rgba(0, 0, 0, .1), inset 0 0 0 4px rgba(255, 255, 255, .55), 0 0 0 5px color-mix(in srgb, var(--c) 45%, transparent), 0 0 34px color-mix(in srgb, var(--c) 70%, transparent); }
  .sq-pad.press { transform: translateY(4px); box-shadow: 0 2px 0 var(--ill-ink), inset 0 -5px 0 rgba(0, 0, 0, .14); }
  .sq-pad.wrong { filter: grayscale(1) brightness(.55); animation: sq-shake .35s; }
  @keyframes sq-shake { 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
  .sq-hub { position: absolute; left: 50%; top: calc(50% - 2px); width: 34%; aspect-ratio: 1; transform: translate(-50%, -50%); border-radius: 50%; background: var(--p-cream); color: var(--ill-ink); border: 2px solid var(--ill-ink); box-shadow: 0 5px 0 var(--ill-ink), inset 0 -5px 0 rgba(168, 116, 63, .3); display: grid; place-items: center; text-align: center; pointer-events: none; }
  .sq-hub b { display: block; font-size: clamp(28px, 9vw, 40px); font-weight: 800; letter-spacing: -.03em; font-variant-numeric: tabular-nums; line-height: 1; }
  .sq-hub span { display: block; font-size: 11px; color: #6b6470; text-transform: uppercase; letter-spacing: .07em; font-weight: 700; margin-top: 4px; }
  .sq-hub.go { pointer-events: auto; cursor: pointer; background: var(--p-red); color: #fff; box-shadow: 0 5px 0 var(--ill-ink), inset 0 -5px 0 rgba(0, 0, 0, .18); transition: transform .08s, box-shadow .08s; }
  .sq-hub.go:active { transform: translate(-50%, calc(-50% + 3px)); box-shadow: 0 2px 0 var(--ill-ink), inset 0 -3px 0 rgba(0, 0, 0, .18); }
  .sq-hub.go span { color: inherit; opacity: .85; }
  .sq-hub.go b { font-size: clamp(17px, 5vw, 21px); letter-spacing: -.01em; }
  .sq-hub > div { animation: pop .25s; }
  .sq.six { grid-template-columns: 1fr 1fr 1fr; aspect-ratio: 3 / 2; width: min(100%, 480px); gap: 12px; }
  .sq.six .sq-pad { border-radius: 22px; }
  .sq.six .sq-pad:nth-child(1) { border-top-left-radius: 56% 56%; }
  .sq.six .sq-pad:nth-child(3) { border-top-right-radius: 56% 56%; }
  .sq.six .sq-pad:nth-child(4) { border-bottom-left-radius: 56% 56%; }
  .sq.six .sq-pad:nth-child(6) { border-bottom-right-radius: 56% 56%; }
  .sq.six .sq-pad::before, .sq.six .sq-pad::after { top: 18%; }
  .sq.six .sq-pad::before { left: 22%; } .sq.six .sq-pad::after { left: 55%; }
  .sq.six .sq-hub { width: 24%; }
  .sq.eight { grid-template-columns: repeat(4, 1fr); aspect-ratio: 2 / 1; width: min(100%, 560px); gap: 10px; padding: 12px 12px 16px; }
  .sq.eight .sq-pad { border-radius: 18px; }
  .sq.eight .sq-pad:nth-child(1) { border-top-left-radius: 56% 56%; }
  .sq.eight .sq-pad:nth-child(4) { border-top-right-radius: 56% 56%; }
  .sq.eight .sq-pad:nth-child(5) { border-bottom-left-radius: 56% 56%; }
  .sq.eight .sq-pad:nth-child(8) { border-bottom-right-radius: 56% 56%; }
  .sq.eight .sq-pad::before, .sq.eight .sq-pad::after { top: 16%; }
  .sq.eight .sq-pad::before { left: 20%; } .sq.eight .sq-pad::after { left: 56%; }
  .sq.eight .sq-hub { width: 19%; }
  .sq.eight .sq-hub b { font-size: clamp(18px, 5vw, 28px); }
  .sq.eight .sq-hub span { font-size: 9px; margin-top: 2px; }
  .sq.eight .sq-hub.go b { font-size: clamp(13px, 3.6vw, 17px); }
  :root[data-cb="on"] .sq-pad:nth-child(7) { --cb: var(--cb-6); } :root[data-cb="on"] .sq-pad:nth-child(8) { --cb: var(--cb-7); }
  :root[data-cb="on"] .sq.eight:not(.six) .sq-pad:nth-child(n) { background-position: center !important; background-size: 40% !important; }
  .sq-opts { flex-wrap: wrap; justify-content: center; gap: 8px; }
  .sq-lives { letter-spacing: 2px; }
  `;
  const COLORS = ['--p-teal', '--p-orange', '--p-purple', '--p-yellow'];
  const COLORS6 = ['--p-teal', '--p-orange', '--p-purple', '--p-yellow', '--p-red', '--p-blue'];
  const FREQ = [329.6, 392, 493.9, 587.3];
  const FREQ6 = [329.6, 392, 493.9, 587.3, 659.3, 784];
  const COLORS8 = ['--p-teal', '--p-orange', '--p-purple', '--p-yellow', '--p-red', '--p-blue', '--p-green', '--p-pink'];
  const FREQ8 = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];
  const KEYS8 = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6, 8: 7, q: 0, w: 1, e: 2, r: 3, a: 4, s: 5, d: 6, f: 7, Q: 0, W: 1, E: 2, R: 3, A: 4, S: 5, D: 6, F: 7 };
  // Mirror: the pad on the other side of the same row (2, 3 or 4 columns)
  const MIRROR = { 4: [1, 0, 3, 2], 6: [2, 1, 0, 5, 4, 3], 8: [3, 2, 1, 0, 7, 6, 5, 4] };
  const KEYS = { 1: 0, 2: 1, 3: 2, 4: 3, q: 0, w: 1, a: 2, s: 3, Q: 0, W: 1, A: 2, S: 3 };
  const KEYS6 = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, q: 0, w: 1, e: 2, a: 3, s: 4, d: 5, Q: 0, W: 1, E: 2, A: 3, S: 4, D: 5 };
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const secs = (v) => T(v + ' s', String(v).replace('.', ',') + ' s');
  /* Sandbox values (docs/game-contract.md). Levels keep their own lives; the rest applies in every mode at the default. */
  const TUNE = [
    { key: 'tempo', name: 'Tempo', desc: T('How fast the lights play the sequence.', 'Hoe snel de lampjes de reeks voorspelen.'), min: 0.5, max: 2.5, step: 0.05, def: 1, fmt: pct(1) },
    { key: 'flash', name: T('First flash', 'Eerste flits'), desc: T('How long a light stays on in the first round.', 'Hoe lang een lampje in de eerste ronde aan blijft.'), min: 0.2, max: 1, step: 0.02, def: 0.46, fmt: secs },
    { key: 'ramp', name: T('Speed-up per round', 'Versnelling per ronde'), desc: T('How much shorter the flashes get each round.', 'Hoeveel korter de flitsen elke ronde worden.'), min: 0, max: 0.04, step: 0.002, def: 0.016, fmt: pct(0.016) },
    { key: 'start', name: T('Starting length', 'Beginlengte'), desc: T('How many lights the first round shows.', 'Hoeveel lampjes de eerste ronde laat zien.'), min: 1, max: 8, step: 1, def: 1, restart: true },
    { key: 'lives', name: T('Chances', 'Kansen'), desc: T('How many mistakes end the game. After a mistake you see the same sequence again.', 'Na hoeveel fouten het spel voorbij is. Na een fout zie je dezelfde reeks nog een keer.'), min: 1, max: 5, step: 1, def: 1, restart: true },
  ];

  /* 60 levels: reach a target length. Later faster, with six buttons and in reverse, and in the last world with eight
     buttons, a new sequence every round (fresh) or mirrored. You get three tries per level. */
  const TWISTS = [[8, '', 6, 1], [4, 'fresh', 5, 1], [4, 'mirror', 5, 1], [8, '', 7, 1.05], [4, 'fresh', 6, 1.05], [6, 'mirror', 6, 1], [8, 'fresh', 5, 1], [4, 'mirror', 7, 1.2], [8, '', 9, 1.15], [4, 'both', 6, 1]];
  /* Endless level k (after level 60): the twists of the last world in turn, a longer sequence and a higher tempo every
     time, rising towards 22 and 1.8× without end. */
  const ENDLESS = [[4, 0, ''], [6, 0, 'fresh'], [8, 0, ''], [4, 1, ''], [6, 0, 'mirror'], [4, 0, 'both'], [8, 0, 'fresh'], [6, 1, '']];
  function rkLevel(n, k) {
    const w = Math.floor((n - 1) / 10), i = (n - 1) % 10;
    const o = { pads: 4, rev: 0, speed: 1, target: 4, lives: 3 };
    if (k) {
      const G = App.levels, [p, rev, tw] = G.cycle(k, ENDLESS), hard = p === 8 || rev || tw === 'both';
      o.pads = p; o.rev = rev; if (tw) o.tw = tw;
      o.target = Math.round(G.grow(k, hard ? 8 : 10, hard ? 18 : 22, 30));
      o.speed = Math.round(G.grow(k, 1.2, 1.8, 40) * 100) / 100;
    } else if (w >= 5) { const [p, tw, t, sp] = TWISTS[i]; o.pads = p; o.target = t; o.speed = sp; if (tw) o.tw = tw; }
    if (k) { /* set above */ } else if (w === 0) { o.target = 4 + i; o.speed = 1; }
    else if (w === 1) { o.target = 7 + Math.floor(i * 0.8); o.speed = Math.round((1.15 + i * 0.05) * 100) / 100; }
    else if (w === 2) { o.pads = 6; o.target = 5 + Math.floor(i * 0.7); o.speed = Math.round((1 + i * 0.04) * 100) / 100; }
    else if (w === 3) { o.rev = 1; o.target = 4 + Math.floor(i * 0.6); o.speed = Math.round((1 + i * 0.04) * 100) / 100; }
    else if (w === 4) { o.pads = i % 2 ? 6 : 4; o.rev = i % 3 === 2 ? 1 : 0; o.target = (o.rev ? 8 : 10) + Math.floor(i / 2); o.speed = Math.round((1.2 + i * 0.04) * 100) / 100; }
    const extra = [o.pads === 6 ? T('six buttons', 'zes knoppen') : o.pads === 8 ? T('eight buttons', 'acht knoppen') : '', o.rev ? T('backwards', 'achterstevoren') : '', o.tw === 'fresh' || o.tw === 'both' ? T('new every round', 'elke ronde nieuw') : '', o.tw === 'mirror' || o.tw === 'both' ? T('mirrored', 'gespiegeld') : '', o.speed >= 1.3 ? T('fast', 'snel') : ''].filter(Boolean);
    return {
      options: o,
      goal: T('Reach a sequence of ' + o.target, 'Haal een reeks van ' + o.target) + (extra.length ? ' · ' + extra.join(', ') : ''),
      stars: (r) => { const m = r.data ? r.data.misses : 2; return m === 0 ? 3 : m === 1 ? 2 : 1; },
      starsText: T('Stars: 3★ with no mistakes · 2★ with one mistake', 'Sterren: 3★ zonder fout · 2★ met één fout'),
    };
  }

  App.register({
    id: 'sequence', name: T('Sequence', 'Reeks'), cat: 'arcade',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing.') },
      { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the tempo, the flashes, the starting length and extra chances.', 'Zandbak: speel met het tempo, de flitsen, de beginlengte en extra kansen.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('New variants: 8 buttons, Fresh (a new sequence every round), Mirror and Second chance, plus ten new levels in the world Twists.', 'Nieuwe varianten: 8 knoppen, Steeds nieuw (elke ronde een nieuwe reeks), Spiegel en Tweede kans, plus tien nieuwe levels in de wereld Kronkels.') },
      { by: 'IAMichan', date: '2026-12-11', what: T('Endless levels after the last level, each a little harder.', 'Eindeloze levels na het laatste level, telkens iets moeilijker.') }, { by: 'IAMichan', date: '2026-12-12', what: T('The pads work with Enter, Space and a controller.', 'De knoppen werken met Enter, spatie en een controller.') }],
    tune: TUNE,
    desc: T('Remember the sequence of lights and tones. One longer every round.', 'Onthoud de reeks van licht en toon. Elke ronde één langer.'),
    tags: 'simon geheugen memory simon says',
    daily: true,
    score: { unit: 'points', better: 'max' },
    icon: '<path d="M11 3.5A8.5 8.5 0 0 0 3.5 11H11z"/><path d="M13 3.5a8.5 8.5 0 0 1 7.5 7.5H13z"/><path d="M11 20.5A8.5 8.5 0 0 1 3.5 13H11z"/><path d="M13 20.5a8.5 8.5 0 0 0 7.5-7.5H13z"/>',
    bestLabel: (s) => { const v = s.get('best:score', null); return v ? T('sequence of ' + v, 'reeks van ' + v) : null; },
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Choose a button', 'Kies een knop') },
      { keys: 'Enter', pad: 'A', touch: T('Tap a pad', 'Tik op een vlak'), do: T('Press a button', 'Knop indrukken') },
      { keys: 'Space', touch: T('Tap Start in the middle', 'Tik op Start in het midden'), do: T('Next round', 'Volgende ronde') },
    ],
    help: T(`<p>Watch and listen: the pads light up one by one. Then tap the same sequence back. Each round adds one more and goes a little faster.</p>
      <ul><li>One mistake and it's over. Your score is the longest sequence you repeated without a mistake.</li><li>On a keyboard: 1 to 4, or Q, W, A and S. With six buttons: 1 to 6, or Q, W, E, A, S and D. With eight: 1 to 8, or Q, W, E, R, A, S, D and F.</li><li>The daily challenge has the same sequence for everyone.</li></ul>
      <p><b>Variants</b>: <b>6 buttons</b> and <b>8 buttons</b> (more colours and tones), <b>Backwards</b> (tap the sequence back from last to first), <b>Fast</b> (everything goes at a higher tempo), <b>Fresh</b> (every round a whole new sequence, one longer), <b>Mirror</b> (tap the pad on the other side of the same row) and <b>Second chance</b> (one mistake is allowed).</p>
      <p>In the <b>levels</b> you need to reach a set length. You get three chances: after a mistake you see the same sequence again.</p>`, `<p>Kijk en luister: de vlakken lichten één voor één op. Tik daarna dezelfde reeks na. Elke ronde komt er één bij en gaat het iets sneller.</p>
      <ul><li>Eén fout en het is voorbij. Je score is de langste reeks die je foutloos nadeed.</li><li>Op een toetsenbord: 1 tot 4, of Q, W, A en S. Met zes knoppen: 1 tot 6, of Q, W, E, A, S en D. Met acht: 1 tot 8, of Q, W, E, R, A, S, D en F.</li><li>De dagelijkse uitdaging heeft voor iedereen dezelfde reeks.</li></ul>
      <p><b>Varianten</b>: <b>6 knoppen</b> en <b>8 knoppen</b> (meer kleuren en tonen), <b>Achterstevoren</b> (tik de reeks van achter naar voren na), <b>Snel</b> (alles gaat in een hoger tempo), <b>Steeds nieuw</b> (elke ronde een hele nieuwe reeks, één langer), <b>Spiegel</b> (tik het vlak aan de andere kant van dezelfde rij) en <b>Tweede kans</b> (één fout mag).</p>
      <p>In de <b>levels</b> haal je een vaste lengte. Je hebt drie kansen: na een fout zie je dezelfde reeks nog een keer.</p>`),
    css,
    levels: {
      count: 60,
      get: rkLevel,
      endless: (k, n) => rkLevel(n, k),
      worlds: [[T('Warm-up', 'Opwarmen'), 1], ['Tempo', 11], [T('Six Buttons', 'Zes knoppen'), 21], [T('Backwards', 'Achterstevoren'), 31], [T('Memory Master', 'Geheugenmeester'), 41], [T('Twists', 'Kronkels'), 51]],
    },
    achievements: [
      { id: 'r10', name: T('Ten in a Row', 'Tien op een rij'), desc: T('Repeat a sequence of 10 without a mistake.', 'Doe een reeks van 10 foutloos na.'), icon: 'star', test: (e) => e.score >= 10 },
      { id: 'r20', name: T('Memory of an Elephant', 'Olifantengeheugen'), desc: T('Repeat a sequence of 20 without a mistake.', 'Doe een reeks van 20 foutloos na.'), icon: 'crown', test: (e) => e.score >= 20 },
      { id: 'six12', name: T('Six Shooter', 'Zesklapper'), desc: T('Reach a sequence of 12 with six buttons.', 'Haal een reeks van 12 met zes knoppen.'), icon: 'starFill', test: (e) => e.data && e.data.pads === 6 && e.score >= 12 },
      { id: 'rev10', name: T('Rear-view Mirror', 'Achteruitkijker'), desc: T('Reach a sequence of 10 backwards.', 'Haal een reeks van 10 achterstevoren.'), icon: 'undo', test: (e) => e.data && e.data.rev && e.score >= 10 },
      { id: 'fast15', name: T('Lightning Memory', 'Bliksemgeheugen'), desc: T('Reach a sequence of 15 in Fast.', 'Haal een reeks van 15 bij Snel.'), icon: 'bolt', test: (e) => e.options && e.options.var === 'fast' && e.score >= 15 },
      { id: 'eight10', name: T('Octopus', 'Octopus'), desc: T('Reach a sequence of 10 with eight buttons.', 'Haal een reeks van 10 met acht knoppen.'), icon: 'starFill', test: (e) => e.data && e.data.pads === 8 && e.score >= 10 },
      { id: 'fresh8', name: T('Clean Slate', 'Schone lei'), desc: T('Reach a sequence of 8 in Fresh.', 'Haal een reeks van 8 bij Steeds nieuw.'), icon: 'sparkle', test: (e) => e.data && e.data.fresh && e.score >= 8 },
      { id: 'mirror8', name: T('Looking Glass', 'Spiegelbeeld'), desc: T('Reach a sequence of 8 in Mirror.', 'Haal een reeks van 8 bij Spiegel.'), icon: 'undo', test: (e) => e.data && e.data.mirror && e.score >= 8 },
      { id: 'taps1000', name: T('Light Show', 'Lichtshow'), desc: T('Tap 1,000 pads correctly in total.', 'Tik in totaal 1.000 vlakken goed.'), icon: 'flame', test: () => App.records('sequence').get('stat:taps', 0) >= 1000 },
    ],
    mount(root, ctx) {
      const { h } = ctx;
      const lvl = ctx.mode === 'level';
      const opt = (k, d) => (ctx.locked && !(k in ctx.session.options) ? d : ctx.option(k, d));
      const variant = lvl ? 'level' : opt('var', 'classic');
      const NP = lvl ? opt('pads', 4) : variant === 'six' ? 6 : variant === 'eight' ? 8 : 4;
      const rev = lvl ? !!opt('rev', 0) : variant === 'reverse';
      const tempo = lvl ? opt('speed', 1) : variant === 'fast' ? 1.6 : 1;
      const target = lvl ? opt('target', 8) : 0;
      const tw = lvl ? opt('tw', '') : variant;
      // fresh: a whole new sequence every round; mirror: tap the pad on the other side of the row
      const fresh = tw === 'fresh' || tw === 'both', mirror = tw === 'mirror' || tw === 'both';
      // the new variants keep their own record, so the classic record means the same as before
      const bestKey = ['eight', 'fresh', 'mirror', 'spare'].includes(variant) ? 'score:' + variant : 'score';
      const best = ctx.best(bestKey) || 0;
      let lives = lvl ? opt('lives', 3) : variant === 'spare' ? Math.max(2, ctx.tune('lives')) : ctx.tune('lives'), misses = 0, taps = 0;
      const tries = lvl || lives > 1; // chances in the bar: in levels, and in the Sandbox when it gives extra ones
      const COLS = NP === 8 ? COLORS8 : NP === 6 ? COLORS6 : COLORS, FRQ = NP === 8 ? FREQ8 : NP === 6 ? FREQ6 : FREQ, KMAP = NP === 8 ? KEYS8 : NP === 6 ? KEYS6 : KEYS;
      const items = [{ key: 'l', label: T('Sequence', 'Reeks'), value: target ? '0/' + target : 0, hl: true }];
      if (tries) items.push({ key: 'k', label: T('Chances', 'Kansen'), value: '●'.repeat(lives) });
      if (!lvl) items.push({ key: 'b', label: T('Best', 'Record'), value: best || '–' });
      const bar = ctx.bar(items);
      const msg = h('div', { class: 'g-msg' }, rev ? T('Tap Start. Then tap the sequence back in reverse.', 'Tik op Start. Daarna tik je de reeks achterstevoren na.') : mirror ? T('Tap Start. Then tap each pad on the other side of its row.', 'Tik op Start. Daarna tik je steeds het vlak aan de andere kant van de rij.') : fresh ? T('Tap Start. Every round is a whole new sequence.', 'Tik op Start. Elke ronde is een hele nieuwe reeks.') : T('Tap Start and watch closely.', 'Tik op Start en kijk goed.'));
      const hub = h('div', { class: 'sq-hub go' }, h('div', null, h('b', null, 'Start'), h('span', null, T('tap here', 'tik hier'))));
      const pads = COLS.map((c, i) => {
        const b = h('button', { class: 'sq-pad', 'aria-label': T('Pad ', 'Vlak ') + (i + 1) });
        b.style.setProperty('--c', 'var(' + c + ')');
        ctx.on(b, 'pointerdown', (e) => { e.preventDefault(); press(i); });
        // Enter / Space / controller A on a focused pad: a click without a pointer (detail 0)
        ctx.on(b, 'click', (e) => { if (e.detail === 0) press(i); });
        return b;
      });
      const board = h('div', { class: 'sq' + (NP === 6 ? ' six' : NP === 8 ? ' eight' : '') }, pads, hub);
      root.appendChild(bar);
      if (!lvl && (!ctx.locked || 'var' in ctx.session.options)) root.appendChild(h('div', { class: 'g-row sq-opts' }, ctx.optionSeg('var', [['classic', T('Classic', 'Klassiek')], ['six', T('6 buttons', '6 knoppen')], ['eight', T('8 buttons', '8 knoppen')], ['reverse', T('Backwards', 'Achterstevoren')], ['fast', T('Fast', 'Snel')], ['fresh', T('Fresh', 'Steeds nieuw')], ['mirror', T('Mirror', 'Spiegel')], ['spare', T('Second chance', 'Tweede kans')]], 'classic')));
      root.append(board, msg);

      const seq = [];
      let pos = 0, state = 'ready', done = 0;
      // read on every round, so the Sandbox sliders apply at once; the gap shrinks in step with the flash (0.005 per 0.016)
      const timing = () => {
        const n = seq.length, fl = ctx.tune('flash'), r = ctx.tune('ramp'), t = tempo * ctx.tune('tempo');
        return { on: Math.max(Math.min(0.2, fl), fl - n * r) / t, gap: Math.max(0.07, 0.16 - n * r * 0.3125) / t };
      };
      const expected = () => { const i = rev ? seq[seq.length - 1 - pos] : seq[pos]; return mirror ? MIRROR[NP][i] : i; };
      const showLen = () => bar.set('l', target ? Math.min(done, target) + '/' + target : done);

      const setHub = (big, small, go) => { hub.className = 'sq-hub' + (go ? ' go' : ''); hub.replaceChildren(h('div', null, h('b', null, big), h('span', null, small))); };
      const light = (i, ms) => { pads[i].classList.add('lit'); ctx.tone(FRQ[i], ms / 1000, 'triangle', 0.07); ctx.timeout(() => pads[i].classList.remove('lit'), ms); };

      ctx.on(hub, 'click', () => { if (state === 'ready') { ctx.sfx.tap(); nextRound(); } });

      function nextRound(again) {
        if (!again) {
          const len = Math.max(seq.length + 1, ctx.tune('start'));
          if (fresh) seq.length = 0;
          while (seq.length < len) seq.push(ctx.rand(NP));
        }
        pos = 0; state = 'show';
        board.classList.remove('sq-in');
        setHub(seq.length, T('watch', 'kijk'));
        msg.textContent = T('Watch and listen…', 'Kijk en luister…');
        const { on, gap } = timing();
        let t = 550;
        seq.forEach((i) => { ctx.timeout(() => light(i, on * 1000), t); t += (on + gap) * 1000; });
        ctx.timeout(() => { state = 'input'; board.classList.add('sq-in'); setHub(seq.length, rev ? T('backwards', 'achteruit') : mirror ? T('mirrored', 'gespiegeld') : T('your turn', 'jouw beurt')); msg.textContent = rev ? T('Tap the sequence back in reverse.', 'Tik de reeks achterstevoren na.') : mirror ? T('Tap the mirrored pads.', 'Tik de gespiegelde vlakken.') : T('Tap the sequence back.', 'Tik de reeks na.'); }, t);
      }

      function press(i) {
        if (state !== 'input') return;
        pads[i].classList.add('press');
        ctx.timeout(() => pads[i].classList.remove('press'), 110);
        if (i !== expected()) return fail(i);
        light(i, 180);
        pos++; taps++;
        if (pos === seq.length) {
          done = seq.length;
          showLen();
          if (target && done >= target) return finishGame(true);
          state = 'wait';
          board.classList.remove('sq-in');
          setHub('✓', T('correct', 'goed'));
          msg.textContent = done >= 5 && done % 5 === 0 ? T(done + ' in a row already!', 'Al ' + done + ' op een rij!') : T('Well done.', 'Goed zo.');
          ctx.timeout(nextRound, 750);
        }
      }

      function fail(i) {
        board.classList.remove('sq-in');
        pads[i].classList.add('wrong');
        const right = expected();
        ctx.tone(150, 0.4, 'sawtooth', 0.04);
        ctx.vibrate([30, 40, 30]);
        let k = 0;
        const blink = ctx.interval(() => { if (k++ < 6) pads[right].classList.toggle('lit'); else clearInterval(blink); }, 160);
        misses++; lives--;
        if (lives > 0) {
          state = 'wait';
          bar.set('k', '●'.repeat(lives));
          setHub('×', T('try again', 'nog eens'));
          msg.textContent = T("Miss. You'll see the same sequence again.", 'Mis. Je ziet dezelfde reeks nog een keer.');
          ctx.timeout(() => { pads[i].classList.remove('wrong'); pads[right].classList.remove('lit'); nextRound(true); }, 1500);
          return;
        }
        state = 'over';
        if (tries) bar.set('k', '–');
        setHub(done, T('reached', 'bereikt'));
        msg.textContent = T('Miss. It was this pad.', 'Mis. Dit vlak was het.');
        ctx.timeout(() => finishGame(false), 1300);
      }

      function finishGame(won) {
        state = 'over';
        board.classList.remove('sq-in');
        ctx.setStat('taps', ctx.stat('taps', 0) + taps);
        const data = { pads: NP, rev, misses, fresh, mirror, var: variant };
        if (lvl) {
          setHub(done, won ? T('done', 'gehaald') : T('reached', 'bereikt'));
          return ctx.timeout(() => ctx.finish({
            win: won, score: done, data,
            title: won ? T('Sequence of ' + done, 'Reeks van ' + done) : T('Not quite', 'Niet gehaald'),
            text: won ? (misses ? T('Done with ' + misses + (misses === 1 ? ' mistake.' : ' mistakes.'), 'Gehaald met ' + misses + (misses === 1 ? ' fout.' : ' fouten.')) : T('Done without a mistake.', 'Foutloos gehaald.')) : T('You got to ' + done + ' of ' + target + '.', 'Je kwam tot ' + done + ' van de ' + target + '.'),
            stats: [[T('Sequence', 'Reeks'), done], [T('Mistakes', 'Fouten'), misses]],
          }), won ? 600 : 0);
        }
        ctx.setBest(bestKey, done, 'max');
        ctx.finish({
          win: done > 0, score: done, data,
          title: done > best && best ? T('New best', 'Nieuw record') : done ? T('Sequence of ' + done, 'Reeks van ' + done) : T('Better luck next time', 'Volgende keer beter'),
          text: done ? T('You repeated a sequence of ' + done + ' without a mistake.', 'Je deed een reeks van ' + done + ' foutloos na.') : T('The very first colour went wrong.', 'De eerste kleur ging al mis.'),
          stats: [[T('Sequence', 'Reeks'), done], [T('Best', 'Record'), Math.max(best, done)]],
        });
      }

      ctx.keys((e) => {
        if (e.key === ' ' || e.key === 'Enter') { if (state === 'ready') { e.preventDefault(); nextRound(); } return; }
        const i = KMAP[e.key];
        if (i != null) { e.preventDefault(); press(i); }
      });
    },
  });
})();
