/* Spider Solitaire: two decks (104 cards) in ten columns, a stock of fifty dealt ten at a time.
   Build down regardless of suit; only a run of one suit moves as a whole; a full king-to-ace run of one suit leaves
   the table. Eight runs win. Score: 500 − moves (an undo counts as a move) + 100 per run.

   Cards are numbers 0-103: rank = id % 13 + 1, the suit depends on the variant (1, 2 or 4 suits, see suitFn).
   Deal: a shuffled deck, columns filled one after another (6,6,6,6,5,5,5,5,5,5, top cards face up), the remaining
   50 form the stock; a deal pops one card onto every column, left to right.
   The level deals in LV were checked beforehand with a best-first solver (step cap 60,000): every 1-suit deal and
   the 2-suit deals of the full-solve levels can be solved. The 4-suit deals are plain fixed deals. */
(function () {
  const T = App.T;
  const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'V', 'H'];
  const RANK_SHOW = App.lang === 'nl' ? {} : { B: 'J', V: 'Q', H: 'K' };
  const showRank = (r) => RANK_SHOW[r] || r;
  const SU = ['s', 'h', 'r', 'k'];
  const SUIT_NAME = [T('spades', 'schoppen'), T('hearts', 'harten'), T('diamonds', 'ruiten'), T('clubs', 'klaveren')];
  const RANK_NAME = { 1: T('ace', 'aas'), 11: T('jack', 'boer'), 12: T('queen', 'vrouw'), 13: T('king', 'heer') };
  const rankOf = (id) => (id % 13) + 1;
  /** The suit of a card in a game with n suits: 1 → all spades, 2 → spades and hearts, 4 → all four. */
  const suitFn = (n) => (n === 1 ? () => 0 : n === 2 ? (id) => ((id / 13) | 0) % 2 : (id) => ((id / 13) | 0) % 4);

  /* ---------- card drawings (the deck of js/games/solitaire.js) ---------- */
  const INK = '#231F2A';
  const SUIT_SVG = {
    h: '<path d="M12 21C5 15.6 2.5 12.2 2.5 8.6 2.5 5.7 4.7 3.5 7.4 3.5c1.9 0 3.6 1 4.6 2.7 1-1.7 2.7-2.7 4.6-2.7 2.7 0 4.9 2.2 4.9 5.1 0 3.6-2.5 7-9.5 12.4z"/>',
    r: '<path d="M12 1.8l7.6 10.2L12 22.2 4.4 12z"/>',
    s: '<path d="M12 2C9 6 3 9.5 3 14c0 2.7 2 4.6 4.5 4.6 1.6 0 3-.8 3.7-2L10 21.5h4l-1.2-4.9c.7 1.2 2.1 2 3.7 2 2.5 0 4.5-1.9 4.5-4.6C21 9.5 15 6 12 2z"/>',
    k: '<circle cx="12" cy="7.3" r="4.4"/><circle cx="6.8" cy="14" r="4.4"/><circle cx="17.2" cy="14" r="4.4"/><path d="M12 11l-1.8 10.5h3.6z"/>',
  };
  const suitSvg = (su, cls) => '<svg class="' + (cls || 'su') + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + SUIT_SVG[su] + '</svg>';
  function faceSvg(r, su) {
    const isRed = su === 'h' || su === 'r';
    const tint = isRed ? '#FBE3DC' : '#E1E8F4', body = isRed ? '#D6453D' : '#22324F';
    const st = ' stroke="' + INK + '" stroke-width="1.5" stroke-linejoin="round"';
    let back = '', top = '';
    if (r === 'V') back = '<path d="M9.5 34c-1.5-12 3-19 10.5-19s12 7 10.5 19c-2 1.5-4 1.5-5 0V26c-2.5-1-4.5-2.5-5.5-4.5-1 2-3 3.5-5.5 4.5v8c-1 1.5-3 1.5-5 0z" fill="#9A5530"' + st + '/>';
    if (r === 'H') top = '<path d="M13 30c.5 6 3.5 8.5 7 8.5s6.5-2.5 7-8.5c-2 1.8-4.3 2.4-7 2.4s-5-.6-7-2.4z" fill="#F6EBD3"' + st + '/><path d="M17 30.6q3-1.6 6 0" fill="none" stroke="' + INK + '" stroke-width="1.2" stroke-linecap="round"/>'
      + '<path d="M11.8 19.5l.8-9.5 3.9 4.6L20 8l3.5 6.6 3.9-4.6.8 9.5z" fill="#F2C641"' + st + '/><circle cx="20" cy="15.5" r="1.3" fill="#D6453D"/>';
    if (r === 'V') top = '<path d="M14.5 18.5l1.6-3.6 2.4 1.8L20 13l1.5 3.7 2.4-1.8 1.6 3.6z" fill="#F2C641"' + st + '/>';
    if (r === 'B') top = '<path d="M11.4 23.5c-.4-6.5 3.6-10 8.6-10s9 3.5 8.6 10c-2.6-1.4-5.5-2-8.6-2s-6 .6-8.6 2z" fill="#4E9F5E"' + st + '/><path d="M26.5 16c3-4.5 6.5-6 9-5-2 1.5-4.5 4-6.5 7.5z" fill="#F2C641"' + st + '/>';
    const chest = '<g transform="translate(16.4 42.5) scale(.3)" fill="' + (isRed ? '#FBE3DC' : '#F6EBD3') + '">' + SUIT_SVG[su] + '</g>';
    return '<svg class="fig" viewBox="0 0 40 54" aria-hidden="true"><rect x="1" y="1" width="38" height="52" rx="4" fill="' + tint + '"' + st + '/>'
      + back + '<path d="M4.5 53c0-10.5 6.5-15.5 15.5-15.5s15.5 5 15.5 15.5z" fill="' + body + '"' + st + '/>'
      + '<path d="M14 38.4l6 5.6 6-5.6" fill="none" stroke="#F2C641" stroke-width="2.4" stroke-linejoin="round"/>' + chest
      + '<rect x="17.5" y="32" width="5" height="6" fill="#EFC39A"' + st + '/>'
      + '<circle cx="20" cy="26.5" r="7.8" fill="#F5CFA8"' + st + '/>'
      + '<circle cx="17.3" cy="26" r=".95" fill="' + INK + '"/><circle cx="22.7" cy="26" r=".95" fill="' + INK + '"/>'
      + '<circle cx="15.6" cy="29" r="1.3" fill="#E0679A" opacity=".45"/><circle cx="24.4" cy="29" r="1.3" fill="#E0679A" opacity=".45"/>'
      + (r === 'H' ? '' : '<path d="M18 29.6q2 1.5 4 0" fill="none" stroke="' + INK + '" stroke-width="1.1" stroke-linecap="round"/>')
      + top + '</svg>';
  }

  const css = `
  .sp-felt { width: min(100%, 664px); padding: 12px; border-radius: 18px; border: 8px solid var(--p-wood-d);
    background: radial-gradient(ellipse at 50% 30%, rgba(255,255,255,.08), transparent 70%), radial-gradient(rgba(0,0,0,.08) 1px, transparent 1.4px) 0 0 / 5px 5px, var(--p-felt);
    box-shadow: 0 0 0 2px var(--ill-ink), inset 0 0 0 2px var(--ill-ink), inset 0 4px 0 2px rgba(0,0,0,.18), 0 6px 0 2px var(--ill-shadow); }
  .sp { --gap: clamp(2px, .9vw, 8px); --sp-dur: .22s; position: relative; isolation: isolate; width: 100%; user-select: none; -webkit-user-select: none; touch-action: none; }
  .sp-slot { position: absolute; border-radius: calc(var(--cw) * .1); border: 2px dashed rgba(246, 235, 211, .35); background: rgba(0,0,0,.1); display: grid; place-items: center; color: rgba(246, 235, 211, .45); font-size: calc(var(--cw) * .4); font-weight: 800; }
  .sp-slot svg { width: 46%; height: 46%; }
  .sp-slot.stock { cursor: pointer; color: rgba(246, 235, 211, .5); }
  .sp-slot.stock.hint, .sp-slot.hint { box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink); opacity: 1 !important; z-index: 450; }
  .sp-card { position: absolute; left: 0; top: 0; width: var(--cw); height: var(--ch); border-radius: calc(var(--cw) * .11); background: #FFFCF3; color: var(--ill-ink);
    border: 1.5px solid var(--ill-ink); box-shadow: 0 2px 0 rgba(35,31,42,.3); cursor: pointer; will-change: transform;
    transition: transform var(--sp-dur) var(--ease); font-weight: 800; line-height: 1; overflow: hidden; padding: 0; font-family: var(--font); }
  .sp-card.red { color: #B5302A; }
  .sp-card .c { position: absolute; z-index: 1; left: 6%; top: 4%; display: flex; align-items: center; gap: 1px; font-size: calc(var(--cw) * .3); letter-spacing: -.06em; }
  .sp-card .c .su { width: calc(var(--cw) * .22); height: calc(var(--cw) * .22); flex: none; }
  .sp-card .m { position: absolute; inset: 25% 13% 15% 13%; display: grid; place-items: center; }
  .sp-card .m .big { width: 62%; height: auto; filter: drop-shadow(0 1.5px 0 rgba(35,31,42,.22)); }
  .sp-card .m .fig { width: auto; height: 100%; max-width: 100%; }
  .sp-card .b { position: absolute; right: 6%; bottom: 4%; font-size: calc(var(--cw) * .22); transform: rotate(180deg); opacity: .9; }
  .sp.sm .sp-card { border-width: 1.2px; }
  .sp.sm .sp-card .c { left: 4%; top: 3%; flex-direction: column; align-items: flex-start; gap: 0; font-size: calc(var(--cw) * .42); letter-spacing: -.1em; }
  .sp.sm .sp-card .c .su { width: calc(var(--cw) * .36); height: calc(var(--cw) * .36); margin-top: 1px; }
  .sp.sm .sp-card .m { inset: 48% 8% 6% 30%; }
  .sp.sm .sp-card .b { display: none; }
  .sp-card.down { background-color: #B83A33; cursor: default;
    background-image: radial-gradient(circle at 50% 50%, #F2C641 0 calc(var(--cw) * .09), var(--ill-ink) calc(var(--cw) * .09 + .5px) calc(var(--cw) * .12), transparent calc(var(--cw) * .12 + .5px)),
      repeating-linear-gradient(45deg, rgba(246,235,211,.35) 0 1.2px, transparent 1.2px 6px), repeating-linear-gradient(-45deg, rgba(246,235,211,.35) 0 1.2px, transparent 1.2px 6px); }
  .sp-card.down::after { content: ""; position: absolute; inset: 5%; border-radius: calc(var(--cw) * .07); border: 1.5px solid rgba(255, 252, 243, .8); }
  .sp-card.down > * { display: none; }
  .sp-card.stk { cursor: pointer; }
  .sp-card.drag { transition: none; box-shadow: 0 2px 0 rgba(35,31,42,.3), 0 10px 0 rgba(0,0,0,.18); }
  .sp-card.nope { animation: spNope .32s; }
  .sp-card.hint { box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink); }
  .sp-card.dest { box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink); outline: 2px dashed var(--ill-ink); outline-offset: 5px; }
  @keyframes spNope { 0%,100% { translate: 0 0; } 25%,75% { translate: -4px 0; } 50% { translate: 4px 0; } }
  .sp .cnt { position: absolute; min-width: 20px; height: 20px; padding: 0 5px; border-radius: 10px; background: var(--p-yellow); color: var(--ill-ink); border: 1.5px solid var(--ill-ink); font-size: 11.5px; font-weight: 800; display: grid; place-items: center; z-index: 400; pointer-events: none; }
  .sp-tools { display: flex; gap: 8px; justify-content: space-between; align-items: center; width: min(100%, 640px); flex-wrap: wrap; }
  .sp-msg { font-size: 13.5px; color: var(--muted); text-align: center; min-height: 18px; }
  @media (max-width: 520px) { .sp-felt { padding: 6px; border-width: 6px; border-radius: 14px; } }
  @media (prefers-reduced-motion: reduce) { .sp-card { transition: none; } .sp-card.nope { animation: none; } }
  `;

  /* ---------- levels ---------- */
  // [suits, runs to complete (8 = solve), time limit in seconds, max moves, deal seed]
  const LV = [
    [1, 1, 0, 0, 1001], [1, 2, 0, 0, 1002], [1, 3, 0, 0, 1003], [1, 4, 0, 0, 1005], [1, 5, 0, 0, 1006],
    [1, 6, 0, 0, 1007], [1, 8, 0, 0, 1008], [1, 8, 0, 0, 1009], [1, 4, 300, 0, 1010], [1, 8, 0, 0, 1011],
    [1, 8, 0, 240, 1012], [1, 8, 0, 0, 1013], [1, 8, 900, 0, 1015], [1, 8, 0, 220, 1016], [1, 8, 0, 0, 1017],
    [1, 8, 720, 0, 1018], [1, 8, 0, 200, 1019], [1, 8, 0, 0, 1020], [1, 8, 600, 0, 1021], [1, 8, 0, 180, 1022],
    [2, 1, 0, 0, 2002], [2, 1, 0, 0, 2003], [2, 2, 0, 0, 2006], [2, 2, 0, 0, 2014], [2, 3, 0, 0, 2016],
    [2, 3, 0, 0, 2004], [2, 4, 0, 0, 2005], [2, 4, 0, 0, 2007], [2, 2, 300, 0, 2008], [2, 5, 0, 0, 2009],
    [2, 5, 0, 0, 2010], [2, 6, 0, 0, 2011], [2, 8, 0, 0, 2001], [2, 3, 0, 120, 2015], [2, 6, 0, 0, 2017],
    [2, 8, 0, 0, 2012], [2, 4, 600, 0, 2018], [2, 7, 0, 0, 2019], [2, 8, 1500, 0, 2013], [2, 8, 0, 300, 2001],
    [4, 1, 0, 0, 4001], [4, 1, 0, 0, 4002], [4, 1, 0, 0, 4003], [4, 2, 0, 0, 4004], [4, 2, 0, 0, 4005],
    [4, 2, 0, 0, 4006], [4, 3, 0, 0, 4007], [4, 3, 0, 0, 4008], [4, 1, 300, 0, 4009], [4, 3, 0, 0, 4010],
    [4, 4, 0, 0, 4011], [4, 4, 0, 0, 4012], [4, 2, 600, 0, 4013], [4, 5, 0, 0, 4014], [4, 5, 0, 0, 4015],
    [4, 6, 0, 0, 4016], [4, 6, 0, 0, 4017], [4, 7, 0, 0, 4018], [4, 8, 0, 0, 4019], [4, 8, 0, 0, 4020],
  ];
  const mmss = (t) => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  const suitsLabel = (n) => (n === 1 ? T('1 suit', '1 kleur') : n === 2 ? T('2 suits', '2 kleuren') : T('4 suits', '4 kleuren'));
  /** Points for a level with the default tune: 500 − moves − undos + 100 per run. Stars by moves per run. */
  function levelStars(suits, n) {
    const f = { 1: 1, 2: 1.6, 4: 2.4 }[suits];
    const base = 500 + 100 * n;
    return { s3: Math.round(base - 18 * n * f - 10), s2: Math.round(base - 28 * n * f - 20) };
  }
  const levels = {
    count: LV.length,
    worlds: [[T('One suit', 'Eén kleur'), 1], [T('Two suits', 'Twee kleuren'), 21], [T('Four suits', 'Vier kleuren'), 41]],
    get(n) {
      const [suits, runs, limit, maxMoves, deal] = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      let goal = runs >= 8 ? T('Solve the game', 'Los het spel op') : T('Complete ' + runs + (runs === 1 ? ' run' : ' runs'), 'Maak ' + runs + (runs === 1 ? ' complete reeks' : ' complete reeksen'));
      if (maxMoves) goal += T(' in at most ' + maxMoves + ' moves', ' in hoogstens ' + maxMoves + ' zetten');
      if (limit) goal += T(' within ', ' binnen ') + mmss(limit);
      goal += ' (' + suitsLabel(suits) + ')';
      const { s3, s2 } = levelStars(suits, runs);
      const res = {
        options: { suits, goal: 'runs', n: runs, limit, maxMoves, deal },
        goal,
        stars: (r) => (r.score >= s3 ? 3 : r.score >= s2 ? 2 : 1),
        starsText: T('Stars: 2★ with ' + s2 + ' points, 3★ with ' + s3 + ' points.', 'Sterren: 2★ met ' + s2 + ' punten, 3★ met ' + s3 + ' punten.'),
      };
      if (maxMoves) res.pass = (r) => !!(r.win && r.data && r.data.moves <= maxMoves);
      return res;
    },
  };

  const onOff = (v) => (v ? T('On', 'Aan') : T('Off', 'Uit'));
  const TUNE = [
    { key: 'emptyDeal', name: T('Deal onto empty columns', 'Delen op lege kolommen'), desc: T('Allow a deal while a column is empty.', 'Delen mag ook als er een kolom leeg is.'), min: 0, max: 1, step: 1, def: 0, fmt: onOff },
    { key: 'open', name: T('Deal face up', 'Open delen'), desc: T('Every card in the columns starts face up.', 'Alle kaarten in de kolommen liggen meteen open.'), min: 0, max: 1, step: 1, def: 0, restart: true, fmt: onOff },
    { key: 'start', name: T('Starting points', 'Startpunten'), min: 0, max: 1000, step: 50, def: 500 },
    { key: 'bonus', name: T('Points per run', 'Punten per reeks'), min: 50, max: 200, step: 10, def: 100 },
    { key: 'speed', name: T('Card speed', 'Snelheid kaarten'), desc: T('How fast cards fly across the table.', 'Hoe snel kaarten over de tafel vliegen.'), min: 0.5, max: 2.5, step: 0.25, def: 1, feel: true, fmt: (v) => Math.round(v * 100) + '%' },
  ];

  App.register({
    id: 'spider',
    name: T('Spider Solitaire', 'Spider Solitaire'),
    cat: 'cards',
    by: 'IAMichan',
    added: '2026-12-13',
    desc: T('Two decks, ten columns: build runs from king to ace and clear the table.', 'Twee spellen kaarten, tien kolommen: bouw reeksen van heer tot aas en maak de tafel leeg.'),
    tags: 'spider spin solitaire patience kaarten cards',
    icon: '<rect x="3" y="6" width="11" height="15" rx="2"/><path d="M17.5 2.5v5.3"/><circle cx="17.5" cy="11" r="2.6"/><path d="M15 9.6l-2.2-1.5M15 12.4l-2.2 1.5M20 9.6l2.2-1.5M20 12.4l2.2 1.5"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#2E9C9A" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="23" cy="41.5" rx="14" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<g transform="rotate(-9 20 26)"><rect x="9" y="12" width="20" height="27" rx="2.6" fill="#22324F" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/><rect x="11.4" y="14.4" width="15.2" height="22.2" rx="1.2" fill="none" stroke="#F6EBD3" stroke-width="1.2"/></g>' +
      '<rect x="14" y="13" width="20" height="27" rx="2.6" fill="#F6EBD3" stroke="#231F2A" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M24 22.5c2.6 1.9 4.6 3.6 4.6 5.6 0 1.5-1.1 2.5-2.4 2.5-.9 0-1.7-.5-2.2-1.3-.5.8-1.3 1.3-2.2 1.3-1.3 0-2.4-1-2.4-2.5 0-2 2-3.7 4.6-5.6zM24 28.6l-1.6 3.4h3.2z" fill="#22324F" stroke="#231F2A" stroke-width="1.1" stroke-linejoin="round"/>' +
      '<path d="M35 2.5V10" stroke="#F6EBD3" stroke-width="1.3"/>' +
      '<path d="M31.5 12.5l-3.6-2.6M31 15l-4.2.2M31.5 17.5l-3.4 2.8M38.5 12.5l3.6-2.6M39 15l4.2.2M38.5 17.5l3.4 2.8" fill="none" stroke="#231F2A" stroke-width="1.9" stroke-linecap="round"/>' +
      '<ellipse cx="35" cy="16.5" rx="4.6" ry="5" fill="#D6453D" stroke="#231F2A" stroke-width="2"/><circle cx="35" cy="11.2" r="2.8" fill="#D6453D" stroke="#231F2A" stroke-width="2"/>' +
      '<circle cx="33.9" cy="10.8" r=".8" fill="#FBF6EA"/><circle cx="36.1" cy="10.8" r=".8" fill="#FBF6EA"/><path d="M33.4 15c.5-1 1.3-1.5 2.1-1.5" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.4" stroke-linecap="round"/>',
    help: T(
      `<p>Clear the table: build eight runs from king down to ace, each in one suit. A finished run leaves the table by itself.</p>
      <h3>Rules</h3><ul>
      <li>Two decks of cards (104) lie in ten columns; only the bottom card of each column starts face up.</li>
      <li>Put a card on a card one higher, whatever its suit: a 7 goes on any 8.</li>
      <li>You can only move several cards at once if they form a run of <b>one suit</b>, in order.</li>
      <li>Any card or run may go on an empty column. A face-down card turns over once it is uncovered.</li>
      <li>Tap the stock at the top left to deal one new card onto every column. That is only allowed when no column is empty.</li></ul>
      <h3>Points</h3><p>You start with 500 points. Every move costs a point (an undo too) and every finished run gives 100.</p>
      <h3>Controls</h3><ul>
      <li><b>Tap</b> a card or run and it goes to the best column: preferably onto the same suit.</li>
      <li>Or <b>drag</b> it where you want it. Hint shows a useful move.</li></ul>
      <p>With 1 suit it is a fine pastime, with 2 suits a challenge and with 4 suits a real puzzle. The levels go through all three.</p>`,
      `<p>Maak de tafel leeg: bouw acht reeksen van heer tot aas, elk in één kleur. Een complete reeks verdwijnt vanzelf.</p>
      <h3>Regels</h3><ul>
      <li>Twee spellen kaarten (104) liggen in tien kolommen; alleen de onderste kaart van elke kolom ligt open.</li>
      <li>Leg een kaart op een kaart die één hoger is, de kleur maakt niet uit: een 7 mag op elke 8.</li>
      <li>Meerdere kaarten tegelijk verplaatsen kan alleen als ze een reeks van <b>één kleur</b> vormen, op volgorde.</li>
      <li>Op een lege kolom mag elke kaart of reeks. Een dichte kaart draait om zodra hij vrijkomt.</li>
      <li>Tik op de stapel linksboven om op elke kolom een nieuwe kaart te delen. Dat mag alleen als er geen kolom leeg is.</li></ul>
      <h3>Punten</h3><p>Je begint met 500 punten. Elke zet kost een punt (ongedaan maken ook) en elke complete reeks levert 100 op.</p>
      <h3>Bediening</h3><ul>
      <li><b>Tik</b> op een kaart of reeks en hij gaat naar de beste kolom: het liefst op dezelfde kleur.</li>
      <li>Of <b>sleep</b> hem naar de plek die je wilt. Hint wijst een nuttige zet aan.</li></ul>
      <p>Met 1 kleur is het lekker ontspannen, met 2 kleuren een uitdaging en met 4 kleuren echt puzzelen. De levels gaan langs alle drie.</p>`),
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a card', 'Kies een kaart') },
      { keys: 'Enter', pad: 'A', touch: T('Tap a card', 'Tik op een kaart'), do: T('Move the card or run to the best column', 'Kaart of reeks naar de beste kolom') },
      { touch: T('Drag a card or run', 'Sleep een kaart of reeks'), do: T('Move it to a column of your choice', 'Naar een kolom naar keuze') },
      { keys: ['Space', 'D'], pad: 'X', touch: T('Tap the stock', 'Tik op de stapel'), do: T('Deal a new row', 'Nieuwe rij delen') },
      { keys: ['U', 'Ctrl+Z'], pad: 'LB', touch: T('Tap the Undo button', 'Tik op Ongedaan maken'), do: T('Undo', 'Ongedaan maken') },
      { keys: 'H', pad: 'RB', touch: T('Tap Hint', 'Tik op Hint'), do: T('Show a useful move', 'Nuttige zet tonen') },
    ],
    tutorial: {
      options: { suits: 1 },
      seed: 2026,
      steps: [
        { target: '.sp.board', text: T('Goal: build eight runs from king down to ace, each in one suit. A finished run leaves the table.', 'Doel: bouw acht reeksen van heer tot aas, elk in één kleur. Een complete reeks verdwijnt van tafel.') },
        { target: '.sp-felt', waitFor: 'move', text: T('Tap a face-up card. It jumps onto a card one higher, if there is one. Try it!', 'Tik op een open kaart. Hij springt op een kaart die één hoger is, als die er is. Probeer maar!') },
        { target: '.sp-slot.stock', waitFor: 'deal', text: T('No good move left? Tap the stock to deal a new card onto every column.', 'Geen goede zet meer? Tik op de stapel om op elke kolom een nieuwe kaart te delen.') },
        { target: '.sp-felt', text: T('Cards of one suit in order move together. Empty columns are gold: any card may go there.', 'Kaarten van één kleur op volgorde verhuizen samen. Lege kolommen zijn goud waard: daar mag elke kaart op.') },
        { target: '.tb-undo', text: T('Every move costs a point, so think ahead. Undo and Hint are up here. Good luck!', 'Elke zet kost een punt, dus denk vooruit. Ongedaan maken en Hint vind je hier. Succes!') },
      ],
    },
    score: { unit: 'points', better: 'max' },
    daily: true,
    zen: true,
    undo: true,
    hints: true,
    bestLabel: (rec) => { const v = rec.get('rec:suits=1', null) ?? rec.get('rec:suits=2', null) ?? rec.get('rec:suits=4', null); return v != null ? v + T(' points', ' punten') : null; },
    css,
    levels,
    tune: TUNE,
    achievements: [
      { id: 'web1', name: T('Spider catcher', 'Spinnenvanger'), desc: T('Solve a game with 1 suit.', 'Los een spel met 1 kleur op.'), icon: 'flag', test: (e) => !!(e.win && e.data && e.data.full && e.data.suits === 1) },
      { id: 'web2', name: T('Two-tone web', 'Tweekleurig web'), desc: T('Solve a game with 2 suits.', 'Los een spel met 2 kleuren op.'), icon: 'starFill', test: (e) => !!(e.win && e.data && e.data.full && e.data.suits === 2) },
      { id: 'web4', name: T('Tarantula', 'Vogelspin'), desc: T('Solve a game with 4 suits.', 'Los een spel met 4 kleuren op.'), icon: 'crown', test: (e) => !!(e.win && e.data && e.data.full && e.data.suits === 4) },
      { id: 'thrifty', name: T('Thrifty spinner', 'Zuinige spinner'), desc: T('Solve a game in at most 150 moves.', 'Los een spel op in hoogstens 150 zetten.'), icon: 'medal', test: (e) => !!(e.win && e.data && e.data.full && e.data.moves + e.data.undos <= 150) },
      { id: 'nopeek', name: T('No peeking', 'Zonder spieken'), desc: T('Solve a game without Undo or hints.', 'Los een spel op zonder Ongedaan of hints.'), icon: 'bulb', test: (e) => !!(e.win && e.data && e.data.full && !e.hints) },
      { id: 'fast', name: T('Quick legs', 'Vlugge pootjes'), desc: T('Solve a game within 6 minutes.', 'Los een spel op binnen 6 minuten.'), icon: 'bolt', test: (e) => !!(e.win && e.data && e.data.full && e.data.time <= 360) },
    ],

    mount(root, ctx) {
      const { h } = ctx;
      const level = ctx.mode === 'level';
      let suits = +ctx.option('suits', 1);
      if (![1, 2, 4].includes(suits)) suits = 1;
      const L = level ? { n: Math.max(1, Math.min(8, +ctx.option('n', 8))), limit: ctx.zen ? 0 : +ctx.option('limit', 0), maxMoves: ctx.zen ? 0 : +ctx.option('maxMoves', 0), deal: +ctx.option('deal', 0) } : null;
      const suitOf = suitFn(suits);
      const red = (id) => suitOf(id) === 1 || suitOf(id) === 2;
      const cardName = (id) => T((RANK_NAME[rankOf(id)] || rankOf(id)) + ' of ' + SUIT_NAME[suitOf(id)], SUIT_NAME[suitOf(id)] + ' ' + (RANK_NAME[rankOf(id)] || rankOf(id)));

      // ----- state -----
      const deck = L && L.deal ? App.makeRng(L.deal).shuffle(ctx.range(104)) : ctx.shuffle(ctx.range(104));
      const open = !!ctx.tune('open');
      let S = { tab: [], up: Array(104).fill(false), stock: [], found: ctx.range(8).map(() => []), moves: 0 };
      let k = 0;
      for (let c = 0; c < 10; c++) {
        const n = c < 4 ? 6 : 5;
        S.tab.push(deck.slice(k, k + n));
        S.tab[c].forEach((id, r) => { S.up[id] = open || r === n - 1; });
        k += n;
      }
      S.stock = deck.slice(k);
      const history = [];
      const snap = () => JSON.stringify(S);
      let done = false, undos = 0;

      const runs = () => S.found.filter((p) => p.length).length;
      const goalRuns = L ? L.n : 8;
      const score = () => Math.max(0, ctx.tune('start') + runs() * ctx.tune('bonus') - S.moves - undos);

      // ----- UI -----
      const items = [
        { key: 'p', label: T('Points', 'Punten'), value: score(), hl: true },
        { key: 'm', label: T('Moves', 'Zetten'), value: L && L.maxMoves ? '0/' + L.maxMoves : 0 },
        { key: 'r', label: T('Runs', 'Reeksen'), value: '0/' + goalRuns },
        { key: 'time', label: L && L.limit ? T('Left', 'Nog') : T('Time', 'Tijd'), value: L && L.limit ? mmss(L.limit) : '0:00' },
      ];
      const bar = ctx.bar(items);
      const timer = ctx.timer((sec) => {
        if (L && L.limit) {
          bar.set('time', mmss(Math.max(0, L.limit - sec)));
          if (sec >= L.limit && !done) fail(T('Time\'s up', 'De tijd is op'));
        } else bar.set('time', ctx.fmtTime(sec));
      });
      const board = h('div', { class: 'sp board' });
      const slots = {
        stock: h('div', { class: 'sp-slot stock', role: 'button', 'aria-label': T('Stock: deal a new row', 'Stapel: nieuwe rij delen') }),
        found: ctx.range(8).map(() => h('div', { class: 'sp-slot', 'aria-hidden': 'true' }, showRank('H'))),
        tab: ctx.range(10).map(() => h('div', { class: 'sp-slot', 'aria-hidden': 'true' })),
      };
      const dealCount = h('span', { class: 'cnt', 'aria-hidden': 'true' });
      board.append(slots.stock, ...slots.found, ...slots.tab, dealCount);
      const els = ctx.range(104).map((id) => {
        const r = RANKS[rankOf(id)], su = SU[suitOf(id)], face = 'BVH'.includes(r);
        const el = h('div', { class: 'sp-card' + (red(id) ? ' red' : ''), dataset: { id }, role: 'img', 'aria-label': cardName(id) },
          h('span', { class: 'c', html: showRank(r) + suitSvg(su) }), h('span', { class: 'm', html: face ? faceSvg(r, su) : suitSvg(su, 'big') }), h('span', { class: 'b' }, showRank(r)));
        board.appendChild(el);
        return el;
      });
      const msg = h('div', { class: 'sp-msg', 'aria-live': 'polite' });
      ctx.onUndo(undo);
      ctx.onHint(hint);
      const tools = h('div', { class: 'sp-tools' },
        ctx.btn(ctx.locked ? T('Start over', 'Opnieuw') : T('New game', 'Nieuw spel'), () => ctx.restart(), 'ghost', 'restart'),
        ctx.btn(T('Stop', 'Stoppen'), () => stop(), 'ghost', 'flag'));
      const segs = level || ctx.mode === 'daily' ? null : h('div', { class: 'g-row' }, ctx.optionSeg('suits', [[1, T('1 suit', '1 kleur')], [2, T('2 suits', '2 kleuren')], [4, T('4 suits', '4 kleuren')]], 1));

      // ----- geometry -----
      let G = null;
      const pos = {};
      function geom() {
        const W = board.clientWidth || 320;
        const gap = parseFloat(getComputedStyle(board).getPropertyValue('--gap')) || 4;
        const cw = (W - gap * 9) / 10, ch = cw * 1.4;
        board.style.setProperty('--cw', cw + 'px'); board.style.setProperty('--ch', ch + 'px');
        board.classList.toggle('sm', cw < 44);
        const top = board.getBoundingClientRect().top;
        const avail = Math.max(ch * 4, window.innerHeight - top - ch * 2 - 70);
        G = { W, gap, cw, ch, colX: (c) => c * (cw + gap), y0: ch + Math.max(gap * 2, cw * 0.24), avail };
      }
      /** Offsets in a column: face-down cards close together, face-up cards far enough apart to read the corner. */
      function colOffsets(col) {
        const sm = G.cw < 44;
        let dn = G.cw * (sm ? 0.2 : 0.16), upO = Math.max(G.cw * (sm ? 0.62 : 0.42), 14);
        const need = () => col.slice(0, -1).reduce((s, id) => s + (S.up[id] ? upO : dn), 0);
        if (col.length > 1 && need() > G.avail) {
          const f = Math.max(sm ? 0.62 : 0.5, G.avail / need());
          dn *= f; upO *= f;
        }
        return { dn, upO };
      }
      const foundX = (f) => G.colX(2 + f);
      function layout() {
        if (!G) geom();
        const { cw, ch, colX, y0 } = G;
        board.style.setProperty('--sp-dur', (App.reducedMotion() ? 0 : 0.22 / ctx.tune('speed')) + 's');
        const place = (el, x, y) => { el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.width = cw + 'px'; el.style.height = ch + 'px'; };
        place(slots.stock, colX(0), 0);
        slots.stock.style.opacity = S.stock.length ? 0 : 1;
        slots.found.forEach((s, i) => place(s, foundX(i), 0));
        slots.tab.forEach((s, i) => place(s, colX(i), y0));
        let z = 1;
        S.stock.forEach((id, i) => { pos[id] = { x: colX(0) + Math.min(4, Math.floor(i / 10)) * cw * 0.09, y: 0, z: z++ }; });
        S.found.forEach((p, f) => p.forEach((id) => { pos[id] = { x: foundX(f), y: 0, z: z++ }; }));
        let maxY = y0 + ch;
        S.tab.forEach((col, c) => {
          const { dn, upO } = colOffsets(col);
          let y = y0;
          col.forEach((id) => { pos[id] = { x: colX(c), y, z: 100 + z++ }; y += S.up[id] ? upO : dn; });
          if (col.length) maxY = Math.max(maxY, y - (S.up[col[col.length - 1]] ? upO : dn) + ch);
        });
        board.style.height = Math.ceil(maxY + 4) + 'px';
        const inStock = new Set(S.stock);
        els.forEach((el, id) => {
          const p = pos[id];
          el.style.transform = `translate(${p.x}px, ${p.y}px)`;
          el.style.zIndex = p.z;
          el.classList.toggle('down', !S.up[id] || inStock.has(id));
          el.classList.toggle('stk', inStock.has(id));
        });
        const left = Math.ceil(S.stock.length / 10);
        dealCount.textContent = left;
        dealCount.style.display = left ? '' : 'none';
        dealCount.style.left = colX(0) + cw - 12 + 'px'; dealCount.style.top = '-8px';
        bar.set('p', score());
        bar.set('m', L && L.maxMoves ? S.moves + '/' + L.maxMoves : S.moves);
        bar.set('r', runs() + '/' + goalRuns);
        ctx.canUndo(history.length > 0 && !done);
        ctx.canHint(!done);
      }

      // ----- rules -----
      function where(id) {
        let i = S.stock.indexOf(id); if (i >= 0) return { t: 'stock', i };
        for (let f = 0; f < 8; f++) { i = S.found[f].indexOf(id); if (i >= 0) return { t: 'found', p: f, i }; }
        for (let c = 0; c < 10; c++) { i = S.tab[c].indexOf(id); if (i >= 0) return { t: 'tab', p: c, i }; }
        return null;
      }
      /** The cards from index i to the bottom of column c move together: face up, descending, one suit. */
      function movable(c, i) {
        const col = S.tab[c];
        if (!S.up[col[i]]) return false;
        for (let j = i + 1; j < col.length; j++) if (rankOf(col[j]) !== rankOf(col[j - 1]) - 1 || suitOf(col[j]) !== suitOf(col[i])) return false;
        return true;
      }
      /** Card id may go on column d: empty, or a face-up card one higher (any suit). */
      function canPlace(id, d) {
        const col = S.tab[d];
        if (!col.length) return true;
        const t = col[col.length - 1];
        return S.up[t] && rankOf(t) === rankOf(id) + 1;
      }
      function flipTop(c) { const col = S.tab[c]; if (col.length) S.up[col[col.length - 1]] = true; }
      /** A complete run (king to ace, one suit, face up) at the bottom of a column leaves the table. */
      function clearRuns() {
        let got = 0;
        S.tab.forEach((col, c) => {
          if (col.length < 13) return;
          const run = col.slice(-13);
          if (run.every((id, j) => S.up[id] && rankOf(id) === 13 - j && suitOf(id) === suitOf(run[0]))) {
            col.splice(-13);
            const f = S.found.findIndex((p) => !p.length);
            S.found[f].push(...run.slice().reverse());
            flipTop(c);
            got++;
            if (!App.reducedMotion()) run.forEach((id, j) => { els[id].style.transitionDelay = ((12 - j) * 28) / ctx.tune('speed') + 'ms'; });
          }
        });
        if (got) { ctx.sfx.good(); ctx.vibrate(20); ctx.timeout(clearDelays, 900); }
        return got;
      }
      function clearDelays() { els.forEach((el) => { el.style.transitionDelay = ''; }); }
      function doMove(c, i, d) {
        history.push(snap());
        S.tab[d].push(...S.tab[c].splice(i));
        flipTop(c);
        S.moves++;
        timer.start();
        ctx.tone(560, 0.04, 'sine', 0.03);
        clearRuns();
        clearHint();
        commit();
        ctx.tutorialStep('move');
      }
      const emptyCol = () => S.tab.some((col) => !col.length);
      function canDeal() { return S.stock.length > 0 && (!emptyCol() || !!ctx.tune('emptyDeal')); }
      function drawStock() {
        if (done || !S.stock.length) return;
        if (!canDeal()) { ctx.toast(T('First put a card on every empty column', 'Leg eerst een kaart op elke lege kolom')); ctx.sfx.bad(); return; }
        history.push(snap());
        const dealt = [];
        for (let c = 0; c < 10 && S.stock.length; c++) { const id = S.stock.pop(); S.up[id] = true; S.tab[c].push(id); dealt.push(id); }
        if (!App.reducedMotion()) dealt.forEach((id, j) => { els[id].style.transitionDelay = (j * 35) / ctx.tune('speed') + 'ms'; });
        ctx.timeout(clearDelays, 900);
        S.moves++;
        timer.start();
        ctx.sfx.tap();
        clearRuns();
        clearHint();
        commit();
        ctx.tutorialStep('deal');
      }
      /** The best column for the cards from index i of column c: same suit first, then any card, then an empty column. */
      function bestTarget(c, i) {
        const id = S.tab[c][i];
        const cands = ctx.range(10).filter((d) => d !== c && canPlace(id, d));
        const filled = cands.filter((d) => S.tab[d].length);
        const top = (d) => S.tab[d][S.tab[d].length - 1];
        const same = filled.filter((d) => suitOf(top(d)) === suitOf(id));
        // on the same suit: the column where the run becomes longest
        same.sort((a, b) => runLen(b) - runLen(a));
        const empty = cands.filter((d) => !S.tab[d].length && i > 0);
        return same.length ? same[0] : filled.length ? filled[0] : empty.length ? empty[0] : -1;
      }
      /** Length of the one-suit run at the bottom of column d. */
      function runLen(d) { const col = S.tab[d]; let i = col.length - 1; while (i > 0 && movable(d, i - 1)) i--; return col.length - i; }

      /** Useful moves, best first: building on the same suit, uncovering a face-down card, emptying a column. Moves
          that only shuffle a run between two equal places are left out. */
      function usefulMoves() {
        const out = [];
        for (let c = 0; c < 10; c++) {
          const col = S.tab[c];
          if (!col.length) continue;
          let rs = col.length - 1;
          while (rs > 0 && movable(c, rs - 1)) rs--;
          for (let j = rs; j < col.length; j++) {
            const id = col[j], parent = j > 0 ? col[j - 1] : -1;
            const natural = parent >= 0 && S.up[parent] && rankOf(parent) === rankOf(id) + 1;
            const reveals = parent >= 0 && !S.up[parent];
            let emptyDone = false;
            for (let d = 0; d < 10; d++) {
              if (d === c) continue;
              const t = S.tab[d];
              if (!t.length) {
                if (j === 0 || natural || emptyDone) continue;
                emptyDone = true;
                out.push({ c, j, d, v: reveals ? 45 : 6 });
                continue;
              }
              const top = t[t.length - 1];
              if (!S.up[top] || rankOf(top) !== rankOf(id) + 1) continue;
              const same = suitOf(top) === suitOf(id);
              if (natural && (suitOf(parent) === suitOf(id) || !same)) continue;
              out.push({ c, j, d, v: (same ? 50 : 20) + (reveals ? 40 : 0) + (j === 0 ? 30 : 0) + (j === rs ? 5 : 0) + (same ? runLen(d) : 0) });
            }
          }
        }
        return out.sort((a, b) => b.v - a.v);
      }
      let hinted = [];
      function clearHint() { hinted.forEach((el) => el.classList.remove('hint', 'dest')); hinted = []; }
      function mark(el, cls) { el.classList.add(cls); hinted.push(el); }
      function hint() {
        if (done) return false;
        clearHint();
        const ms = usefulMoves();
        const best = ms[0];
        if (best && (best.v >= 15 || !canDeal())) {
          S.tab[best.c].slice(best.j).forEach((id) => mark(els[id], 'hint'));
          const t = S.tab[best.d];
          mark(t.length ? els[t[t.length - 1]] : slots.tab[best.d], t.length ? 'dest' : 'hint');
          return true;
        }
        if (canDeal()) {
          mark(slots.stock, 'hint');
          if (S.stock.length) mark(els[S.stock[S.stock.length - 1]], 'hint');
          ctx.toast(T('Deal a new row from the stock', 'Deel een nieuwe rij van de stapel'));
          return true;
        }
        ctx.toast(T('No useful move: try Undo.', 'Geen nuttige zet: probeer Ongedaan.'));
        return false;
      }
      function check() {
        if (done) return;
        const stuck = !usefulMoves().length && !canDeal();
        msg.textContent = stuck
          ? (S.stock.length ? T('Fill the empty columns before you deal, or undo a few moves.', 'Vul de lege kolommen voordat je deelt, of maak een paar zetten ongedaan.') : T('No useful moves left. Undo a few moves, or stop.', 'Geen nuttige zetten meer. Maak een paar zetten ongedaan, of stop.'))
          : '';
      }
      function undo() {
        if (done || !history.length) return;
        S = JSON.parse(history.pop());
        undos++;
        clearHint();
        clearDelays();
        ctx.sfx.tap();
        layout();
        check();
      }
      function nope(id) { const el = els[id]; el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); ctx.vibrate(15); }

      function commit() {
        layout();
        if (runs() >= goalRuns) return win();
        if (L && L.maxMoves && S.moves >= L.maxMoves) return fail(T('Out of moves', 'Geen zetten meer'));
        check();
      }
      const data = () => ({ suits, runs: runs(), moves: S.moves, undos, time: timer.get(), full: runs() === 8 });
      const statsOf = () => [[T('Points', 'Punten'), score()], [T('Moves', 'Zetten'), S.moves], [T('Runs', 'Reeksen'), runs() + T(' of 8', ' van 8')], [T('Time', 'Tijd'), ctx.fmtTime(timer.get())], [T('Suits', 'Kleuren'), suits]];
      function win() {
        if (done) return;
        done = true; timer.stop(); layout();
        const full = runs() === 8;
        ctx.timeout(() => ctx.finish({
          win: true, score: score(), hints: undos + ctx.hintsUsed,
          title: full ? T('Spider solved', 'Spider opgelost') : T('Goal reached', 'Doel gehaald'),
          text: full ? T('All eight runs are complete: the table is clear.', 'Alle acht reeksen zijn compleet: de tafel is leeg.') : T('Goal reached.', 'Doel gehaald.'),
          stats: statsOf(), data: data(), shareGrid: [S.found.map((p) => (p.length ? '🕷️' : '⬜')).join('')],
        }), App.reducedMotion() ? 200 : 700);
      }
      function fail(title) {
        if (done) return;
        done = true; timer.stop(); layout();
        ctx.finish({ win: false, score: score(), hints: undos + ctx.hintsUsed, title, text: T('Try again: the same deal is ready for you.', 'Probeer het nog eens: hetzelfde spel ligt weer klaar.'), stats: statsOf(), data: data() });
      }
      function stop() {
        if (done) return;
        done = true; timer.stop(); layout();
        ctx.finish({ win: false, score: score(), hints: undos + ctx.hintsUsed, title: T('Stopped', 'Gestopt'), text: T('You finish with ' + score() + ' points and ' + runs() + (runs() === 1 ? ' run.' : ' runs.'), 'Je eindigt met ' + score() + ' punten en ' + runs() + (runs() === 1 ? ' reeks.' : ' reeksen.')), stats: statsOf(), data: data() });
      }

      // ----- input: tap and drag -----
      let drag = null;
      function dropCol(px) {
        const r = board.getBoundingClientRect();
        return Math.max(0, Math.min(9, Math.floor((px - r.left + G.gap / 2) / (G.cw + G.gap))));
      }
      ctx.on(board, 'pointerdown', (e) => {
        if (done || (e.pointerType === 'mouse' && e.button !== 0)) return;
        const el = e.target.closest('.sp-card');
        const w = el ? where(+el.dataset.id) : null;
        if (e.target.closest('.sp-slot.stock') || (w && w.t === 'stock')) { e.preventDefault(); drawStock(); return; }
        if (!w || w.t !== 'tab') return;
        const id = +el.dataset.id;
        if (!S.up[id]) return;
        if (!movable(w.p, w.i)) { nope(id); return; }
        drag = { id, c: w.p, i: w.i, group: S.tab[w.p].slice(w.i), sx: e.clientX, sy: e.clientY, moved: false, pid: e.pointerId };
        try { board.setPointerCapture(e.pointerId); } catch (_) { /* no capture */ }
      });
      ctx.on(board, 'pointermove', (e) => {
        if (!drag || e.pointerId !== drag.pid) return;
        const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
        if (!drag.moved && Math.hypot(dx, dy) <= 6) return;
        if (!drag.moved) { drag.moved = true; clearHint(); drag.group.forEach((id, i) => { els[id].classList.add('drag'); els[id].style.zIndex = 1000 + i; }); }
        drag.group.forEach((id) => { const p = pos[id]; els[id].style.transform = `translate(${p.x + dx}px, ${p.y + dy}px)`; });
      });
      const endDrag = (e, cancel) => {
        if (!drag || (e && e.pointerId !== drag.pid)) return;
        const d = drag; drag = null;
        d.group.forEach((id) => els[id].classList.remove('drag'));
        if (cancel) { layout(); return; }
        if (!d.moved) {
          const t = bestTarget(d.c, d.i);
          if (t >= 0) doMove(d.c, d.i, t); else nope(d.id);
          return;
        }
        const r = els[d.id].getBoundingClientRect();
        const t = dropCol(r.left + r.width / 2);
        if (t !== d.c && canPlace(d.id, t)) doMove(d.c, d.i, t);
        else layout();
      };
      ctx.on(board, 'pointerup', (e) => endDrag(e, false));
      ctx.on(board, 'pointercancel', (e) => endDrag(e, true));
      ctx.on(board, 'contextmenu', (e) => e.preventDefault());
      ctx.on(window, 'resize', () => { geom(); layout(); });
      if (window.ResizeObserver) {
        // the board can change width after the resize event (WebKit settles the page a frame later): lay out again then,
        // in the next frame and not inside the observer (WebKit reports a "ResizeObserver loop")
        const ro = new ResizeObserver(() => requestAnimationFrame(() => { if (board.isConnected && G && board.clientWidth !== G.W) { geom(); layout(); } }));
        ro.observe(board);
        ctx.cleanup(() => ro.disconnect());
      }
      ctx.keys((e) => {
        if (e.key === ' ' || e.key === 'd' || e.key === 'D') { e.preventDefault(); drawStock(); }
        else if (e.key === 'u' || e.key === 'U') { e.preventDefault(); undo(); }
      });

      if (segs) root.append(segs);
      root.append(bar, h('div', { class: 'sp-felt' }, board), msg, tools);
      ctx.input.grid(board, '.sp-card:not(.down), .sp-slot.stock', { keys: { ' ': false } });
      geom(); layout();
      ctx.timeout(() => { geom(); layout(); }, 60);

      // for tests: the state and a way to set up a position (no effect on play)
      root.spider = {
        get state() { return JSON.parse(snap()); },
        set(state) { S = Object.assign(JSON.parse(snap()), state); history.length = 0; layout(); check(); },
        move(c, i, d) {
          const col = S.tab[c];
          if (done || !col || i < 0 || i >= col.length || d === c || !S.tab[d] || !movable(c, i) || !canPlace(col[i], d)) return false;
          doMove(c, i, d);
          return true;
        },
        deal: () => { const n = S.moves; drawStock(); return S.moves > n; },
      };
    },
  });
})();
