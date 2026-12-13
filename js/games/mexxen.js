/* Mexxen: the Dutch dice game with two dice under a cup, family style (lives instead of drinks).
   - A throw is worth the higher die ×10 + the lower (6 and 5 make 65). Doubles beat every other throw (11 lowest … 66),
     and 2-1 is Mex, the best throw of all.
   - The first player of a round may roll up to 3 times and stops when they like; the number of throws they used is the
     most anyone else may use that round. The last throw counts, not the best one.
   - The lowest throw of the round loses a life (a tie for lowest is settled with a roll-off). Every Mex thrown in the
     round doubles what the loser loses. Last one with lives left wins.
   - Solo against 1 to 5 computer players (with a score, daily and duels), or 2 to 12 players around one phone
     (Play together), with computer players added if you like.
   - Every die comes from the seed and the throw's place (round, seat, throw), so your choices never change anyone
     else's dice: a daily challenge is the same table for everyone. */
(function (App) {
  'use strict';
  const T = App.T;
  const MAXP = 12, MEX = 1000;

  /* ---------- rules (pure, App.mexxenRules for the tests) ---------- */
  /** The rank of a throw: Mex (2-1) beats everything, then the doubles (11 lowest … 66), then higher die ×10 + lower. */
  const rank = (a, b) => {
    const hi = Math.max(a, b), lo = Math.min(a, b);
    return hi === 2 && lo === 1 ? MEX : hi === lo ? 100 + hi : hi * 10 + lo;
  };
  const ALL = [];
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) ALL.push(rank(a, b));
  /** Chance that one throw ranks above / below r. */
  const pAbove = (r) => ALL.filter((x) => x > r).length / 36;
  const pBelow = (r) => ALL.filter((x) => x < r).length / 36;
  /** Lives the loser of a round loses: mult to the power of the number of Mexes thrown (1, 2, 4 … at the default 2). */
  const stake = (mexes, mult = 2) => Math.max(1, Math.round(mult ** mexes));
  /** The seats with the lowest result: res = { seat: rank }, seats in order. */
  const lowest = (res, seats) => {
    const min = Math.min(...seats.map((s) => res[s]));
    return seats.filter((s) => res[s] === min);
  };
  /** The two dice of one throw, from the seed and its place, so other players' choices never change your dice. */
  const diceAt = (seed, round, seat, k) => {
    const r = App.makeRng((seed ^ App.hash('mex:' + round + ':' + seat + ':' + k)) >>> 0);
    return [1 + r.int(6), 1 + r.int(6)];
  };
  /** Who starts the first round. */
  const starterFor = (seed, n) => App.makeRng((seed ^ App.hash('mex:start')) >>> 0).int(n);
  /** Does a computer player keep throw r? left: throws it still has; min: the lowest result so far this round (null for
      the starter); dare: the chance of a better throw under which a starting computer stops. */
  function botKeeps(r, { left, min, dare = 0.45 }) {
    if (left <= 0 || r === MEX) return true;
    if (min == null) return pAbove(r) <= dare;
    if (r > min) return true; // above the lowest: whatever happens next, someone else loses
    if (r < min) return false; // the lowest right now: throw again
    return pAbove(r) <= pBelow(r); // tied for lowest: only throw again when better is likelier than worse
  }
  /** Short text for a throw: 'Mex!', a double as hundreds ('400' for 4-4, as at the pub table) or '65'. */
  const label = (r) => (r === MEX ? 'Mex!' : r > 100 ? String((r - 100) * 100) : String(r));
  App.mexxenRules = { rank, pAbove, pBelow, stake, lowest, diceAt, starterFor, botKeeps, label, MEX };

  /* ---------- look ---------- */
  const PIPS = { 0: [], 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const AV = ['🦊', '🐻', '🐰', '🐼', '🐸', '🐯', '🐨', '🐵', '🐷', '🐙', '🦄', '🐧'];
  const BOT_AV = ['🐼', '🐸', '🐯', '🐨', '🐙'];
  const BOT_NAMES = ['Bo', 'Kiki', 'Max', 'Noor', 'Pip'];
  const LIVES = [['3', T('3 lives', '3 levens')], ['5', T('5 lives', '5 levens')], ['7', T('7 lives', '7 levens')]];
  const LIVES_INFO = {
    3: T('A quick game: one round with a Mex can cost two lives.', 'Een kort potje: één ronde met Mex kan twee levens kosten.'),
    5: T('A normal game for a group.', 'Een gewoon potje voor een groep.'),
    7: T('A long game with room for a comeback.', 'Een lang potje met ruimte voor een comeback.'),
  };

  const ICON = '<path d="M7.5 3.5h7l3 11.5h-13z"/><path d="M3 15h16"/><rect x="13" y="15.5" width="7.5" height="5" rx="1.4"/><path d="M6 6.5l-1.5 6"/>';
  const K = '#231F2A', O = `stroke="${K}" stroke-width="2" stroke-linejoin="round"`;
  const pip = (x, y) => `<circle cx="${x}" cy="${y}" r="1.6" fill="${K}"/>`;
  const ART = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#EE8E33" ${O}/>` +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
    '<ellipse cx="24" cy="43.2" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
    // the cup, lifted and tilted
    `<g transform="translate(-1 2) rotate(-18 24 14)"><path d="M18 5h12l4.6 15.5H13.4z" fill="#A8322B" ${O} transform="translate(0 2.5)"/><path d="M18 5h12l4.6 15.5H13.4z" fill="#D6453D" ${O}/>` +
    `<rect x="10.5" y="18.5" width="27" height="5" rx="2" fill="#A8743F" ${O}/><path d="M15.5 12.5h17" stroke="#A8322B" stroke-width="2"/>` +
    '<path d="M19.6 7.5l-1.8 8" stroke="rgba(255,255,255,.6)" stroke-width="2" stroke-linecap="round"/></g>' +
    // the dice: 2 and 1, Mex
    `<g transform="rotate(-9 15 36)"><rect x="8.5" y="31.5" width="13" height="13" rx="3" fill="#C9BC9F" ${O}/><rect x="8.5" y="29" width="13" height="13" rx="3" fill="#FBF6EA" ${O}/>${pip(12, 32.5)}${pip(18, 38.5)}</g>` +
    `<g transform="rotate(11 32 36)"><rect x="26" y="31.5" width="13" height="13" rx="3" fill="#C9BC9F" ${O}/><rect x="26" y="29" width="13" height="13" rx="3" fill="#FBF6EA" ${O}/>${pip(32.5, 35.5)}` +
    '<path d="M28.4 31.4h3.4" stroke="rgba(255,255,255,.9)" stroke-width="1.3" stroke-linecap="round"/></g>';

  /** The cup on the table (viewBox 0 0 100 110), coloured by CSS classes. */
  const CUP = '<path class="mex-cup-edge" d="M24 10h52l14 82H10z" transform="translate(0 6)"/>' +
    '<path class="mex-cup-body" d="M24 10h52l14 82H10z"/>' +
    '<path class="mex-cup-band" d="M17.5 50h65"/><path class="mex-cup-band" d="M15.5 62h69"/>' +
    '<rect class="mex-cup-top" x="20" y="4" width="60" height="10" rx="4"/>' +
    '<rect class="mex-cup-rim" x="4" y="86" width="92" height="16" rx="5"/>' +
    '<path class="mex-cup-glint" d="M33 20l-7 52"/>';

  const css = `
  .mex { width: min(100%, 520px); display: flex; flex-direction: column; gap: 10px; align-items: stretch; }
  .mex-card { box-sizing: border-box; border: 1px solid var(--line); border-radius: var(--r); background: var(--surface); padding: 16px; display: flex; flex-direction: column; gap: 10px; align-items: center; text-align: center; }
  .mex-card h3 { margin: 0; font-size: 21px; letter-spacing: -.02em; }
  .mex-card p { margin: 0; color: var(--muted); font-size: 14px; }
  .mex-hero { width: 88px; height: 88px; }
  .mex-board { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr; gap: 5px; }
  .mex-board.two { grid-template-columns: 1fr 1fr; }
  .mex-board li { display: flex; align-items: center; gap: 7px; min-width: 0; min-height: 36px; padding: 3px 8px; border: 1.5px solid var(--line); border-radius: var(--r-sm); background: var(--surface); transition: background-color .25s, border-color .25s, opacity .25s; }
  .mex-board .n { flex: 1; min-width: 0; font-weight: 650; font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mex-board .n small { font-weight: 500; color: var(--muted); font-size: 11px; margin-left: 4px; }
  .mex-board .hp { color: var(--bad); font-size: 14px; letter-spacing: 1px; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .mex-board .hp .gone { color: var(--line-2, var(--line)); }
  .mex-board .r { min-width: 2.6em; text-align: right; font-weight: 750; font-variant-numeric: tabular-nums; font-size: 14px; color: var(--muted); white-space: nowrap; }
  .mex-board .r.set { color: var(--ink); }
  .mex-board .r.mex { color: var(--c-board); }
  .mex-board li.cur { border-color: var(--c-board); background: color-mix(in srgb, var(--c-board) 10%, var(--surface)); }
  .mex-board li.low .r.set::before { content: '▼ '; color: var(--bad); font-size: 10px; }
  .mex-board li.hit { border-color: var(--bad); background: var(--bad-soft); }
  .mex-board li.out { opacity: .5; }
  .mex-board li.out .n { text-decoration: line-through; }
  .mex-board.two li { padding: 3px 6px; gap: 5px; }
  .mex-board.two .n { font-size: 13px; }
  .mex-board.two .n small { display: none; }
  .mex-info { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; font-size: 13px; color: var(--muted); min-height: 1.4em; }
  .mex-info b { color: var(--ink); }
  .mex-stake.hot b { color: var(--bad); }
  .mex-table { position: relative; height: 200px; border-radius: 18px; overflow: hidden; border: 2px solid var(--ill-ink);
    background: radial-gradient(ellipse at 50% 35%, color-mix(in srgb, var(--p-felt) 80%, var(--p-paper)), var(--p-felt) 72%);
    box-shadow: inset 0 0 0 5px var(--p-wood-d), inset 0 0 0 7px var(--ill-ink), inset 0 10px 18px rgba(0, 0, 0, .3); }
  .mex-who { position: absolute; left: 14px; top: 12px; right: 14px; display: flex; align-items: center; gap: 6px; color: var(--p-paper); font-weight: 750; font-size: 15px; z-index: 3; pointer-events: none; text-shadow: 0 1px 0 rgba(0, 0, 0, .35); }
  .mex-who span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mex-pips { position: absolute; right: 14px; top: 14px; display: flex; gap: 5px; z-index: 3; }
  .mex-pips i { width: 9px; height: 9px; border-radius: 50%; background: var(--p-paper); opacity: .3; }
  .mex-pips i.on { opacity: 1; }
  .mex-pips i.used { opacity: 1; background: var(--p-yellow); }
  .mex-dice { position: absolute; left: 50%; bottom: 22px; transform: translateX(-50%); display: flex; gap: 14px; }
  .mex-die { position: relative; width: 58px; height: 58px; display: grid; grid-template: repeat(3, 1fr) / repeat(3, 1fr); padding: 9px; box-sizing: border-box; border-radius: 13px;
    background: var(--p-paper); border: 2px solid var(--ill-ink); box-shadow: inset 0 -4px 0 rgba(35, 31, 42, .16), 0 3px 0 var(--ill-ink); }
  .mex-die i { place-self: center; width: 78%; aspect-ratio: 1; border-radius: 50%; background: var(--ill-ink); visibility: hidden; }
  .mex-die i.on { visibility: visible; }
  .mex-die.blank { background: color-mix(in srgb, var(--p-paper) 55%, var(--p-felt)); }
  .mex-dice.mex .mex-die { background: var(--p-yellow); }
  .mex-say { position: absolute; left: 50%; bottom: 88px; transform: translateX(-50%); min-width: 3ch; padding: 2px 12px; border-radius: 99px; background: var(--p-paper); color: var(--ill-ink); border: 2px solid var(--ill-ink); font-weight: 850; font-size: 20px; text-align: center; white-space: nowrap; font-variant-numeric: tabular-nums; z-index: 1; }
  .mex-say:empty { display: none; }
  .mex-say.mex { background: var(--p-yellow); }
  .mex-say.pop { animation: mex-pop .35s var(--ease) both; }
  .mex-cupbtn { position: absolute; left: 50%; bottom: 6px; width: 132px; height: 146px; margin-left: -66px; padding: 0; border: 0; background: none; cursor: pointer; z-index: 2; transform-origin: 50% 100%;
    transition: transform .26s var(--ease); -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
  .mex-cupbtn:disabled { cursor: default; }
  .mex-cupbtn.up { transform: translate(96px, -34%) rotate(20deg) scale(.74); }
  .mex-cupbtn svg { width: 100%; height: 100%; overflow: visible; display: block; }
  .mex-cupbtn:focus-visible { outline: none; }
  .mex-cupbtn:focus-visible .mex-cup-body { stroke: var(--p-yellow); stroke-width: 5; }
  .mex-cupbtn.shake svg { animation: mex-shake .16s ease-in-out infinite alternate; }
  .mex-cupbtn.ready:not(:disabled) svg { animation: mex-hint 1.6s ease-in-out infinite; }
  .mex-cup-body { fill: var(--p-red); stroke: var(--ill-ink); stroke-width: 3; stroke-linejoin: round; }
  .mex-cup-edge { fill: var(--ill-ink); opacity: .55; }
  .mex-cup-band { stroke: rgba(35, 31, 42, .35); stroke-width: 4; fill: none; }
  .mex-cup-top { fill: var(--p-wood-d); stroke: var(--ill-ink); stroke-width: 3; }
  .mex-cup-rim { fill: var(--p-wood); stroke: var(--ill-ink); stroke-width: 3; }
  .mex-cup-glint { stroke: rgba(255, 255, 255, .55); stroke-width: 5; stroke-linecap: round; fill: none; }
  .mex-tap { position: absolute; left: 0; right: 0; bottom: 8px; text-align: center; font-size: 12px; font-weight: 700; color: var(--p-paper); z-index: 3; pointer-events: none; opacity: .9; }
  .mex-tap:empty { display: none; }
  .mex-ctl { display: flex; gap: 8px; justify-content: center; }
  .mex-ctl .btn { flex: 1; max-width: 220px; }
  .mex-msg { margin: 0; text-align: center; font-size: 14px; color: var(--muted); min-height: 1.4em; }
  .mex-msg b { color: var(--ink); }
  .mex-res { border-color: var(--bad); }
  .mex-res h3 { color: var(--bad); }
  .mex-res .btn.block { width: 100%; }
  .mex-big { font-size: 40px; line-height: 1; animation: mex-grow .45s var(--ease) both; }
  @keyframes mex-shake { 0% { transform: translateX(-5px) rotate(-6deg); } 100% { transform: translateX(5px) rotate(6deg); } }
  @keyframes mex-hint { 0%, 80%, 100% { transform: none; } 88% { transform: rotate(-4deg); } 94% { transform: rotate(3deg); } }
  @keyframes mex-grow { 0% { transform: scale(.4); opacity: 0; } 70% { transform: scale(1.12); opacity: 1; } 100% { transform: none; } }
  @keyframes mex-pop { 0% { transform: translateX(-50%) scale(.4); opacity: 0; } 70% { transform: translateX(-50%) scale(1.12); opacity: 1; } 100% { transform: translateX(-50%) scale(1); } }
  @media (max-height: 620px) { .mex-table { height: 176px; } .mex-cupbtn { width: 118px; height: 130px; margin-left: -59px; } .mex-say { bottom: 84px; } }
  @media (prefers-reduced-motion: reduce) {
    .mex-cupbtn, .mex-board li { transition: none; }
    .mex-cupbtn.shake svg, .mex-cupbtn.ready:not(:disabled) svg, .mex-say.pop, .mex-big { animation: none; }
  }`;

  App.register({
    id: 'mexxen',
    name: T('Mexxen', 'Mexxen'),
    cat: 'board',
    by: 'IAMichan',
    added: '2026-12-13',
    desc: T('Shake the cup, beat the lowest throw and hope for Mex: the Dutch dice game for 2 to 12 players.', 'Schud de beker, gooi niet het laagst en hoop op Mex: het Nederlandse dobbelspel voor 2 tot 12 spelers.'),
    tags: 'mexen mexxen mex dice cup dobbelstenen beker dobbelen party feest groep family familie lives levens bluff',
    icon: ICON,
    art: ART,
    players: { min: 2, max: MAXP },
    online: false, // one table around one phone; on two devices it is a race with the same dice
    computer: true,
    score: { unit: 'points', better: 'max' },
    daily: true,
    tune: [
      { key: 'throws', name: T('Throws for the starter', 'Worpen voor de beginner'), desc: T('How often the first player of a round may roll.', 'Hoe vaak de eerste speler van een ronde mag gooien.'), min: 1, max: 5, step: 1, def: 3 },
      { key: 'mult', name: T('Mex multiplier', 'Mex-vermenigvuldiger'), desc: T('Every Mex multiplies the lives the loser loses by this.', 'Elke Mex vermenigvuldigt de levens die de verliezer kwijtraakt hiermee.'), min: 1, max: 3, step: 1, def: 2, fmt: (v) => '×' + v },
      { key: 'dare', name: T('Computer daring', 'Durf van de computer'), desc: T('How readily a starting computer throws again.', 'Hoe snel een beginnende computer opnieuw gooit.'), min: 0.1, max: 0.9, step: 0.05, def: 0.45, fmt: (v) => Math.round(v * 100) + '%' },
      { key: 'speed', name: T('Computer speed', 'Snelheid van de computer'), min: 0.5, max: 3, step: 0.1, def: 1, feel: true, fmt: (v) => Math.round(v * 100) + '%' },
      { key: 'shake', name: T('Shake time', 'Schudtijd'), desc: T('How long the cup rattles before it lifts.', 'Hoe lang de beker rammelt voor hij omhoog gaat.'), min: 0.2, max: 1.5, step: 0.1, def: 0.6, feel: true, fmt: (v) => v.toFixed(1) + ' s' },
    ],
    controls: [
      { keys: ['R', 'Space'], pad: 'X', touch: T('Tap the cup', 'Tik op de beker'), do: T('Shake the cup and roll', 'Beker schudden en gooien') },
      { keys: 'K', pad: 'Y', touch: T('Tap Keep', 'Tik op Houden'), do: T('Keep this throw', 'Deze worp houden') },
      { keys: 'N', touch: T('Tap Next round', 'Tik op Volgende ronde'), do: T('Next round', 'Volgende ronde') },
      { keys: ['Tab', 'Arrows'], pad: 'dpad', do: T('Move between the buttons', 'Tussen de knoppen bewegen') },
      { keys: 'Enter', pad: 'A', do: T('Press the chosen button', 'De gekozen knop indrukken') },
    ],
    help: T(`<p>Two dice under a cup. Shake, lift, and whatever you do: don't throw the lowest.</p>
      <ul><li><b>Value</b>: the higher die ×10 plus the lower one, so 6 and 5 make <b>65</b>. The lowest throw is 31.</li>
      <li><b>Doubles</b> count as hundreds and beat every other throw: 1-1 is 100, 6-6 is 600.</li>
      <li><b>2-1 is Mex</b>, the best throw of all. Your turn ends at once.</li>
      <li>The <b>first player</b> of a round may roll up to 3 times and stops whenever they like. The number of throws they used is the most anyone else may use this round. Your <b>last</b> throw counts, not your best.</li>
      <li>The <b>lowest</b> throw of the round loses a life. A tie for lowest? Those players roll once more until one is lowest.</li>
      <li>Every <b>Mex</b> in the round doubles the stake: one Mex and the loser loses 2 lives, two Mexes 4.</li>
      <li>The loser starts the next round. Last one with lives left wins.</li>
      <li><b>Alone</b> you play against 1 to 5 computer players. Score: 25 points for every opponent you outlast, 2 per round you survive and 15 per life left if you win. Tap <b>Play together</b> for 2 to 12 players around one phone.</li></ul>`,
    `<p>Twee dobbelstenen onder een beker. Schudden, optillen en vooral: niet het laagst gooien.</p>
      <ul><li><b>Waarde</b>: de hoogste steen ×10 plus de laagste, dus 6 en 5 is <b>65</b>. De laagste worp is 31.</li>
      <li><b>Dubbels</b> tellen als honderdtallen en winnen van elke andere worp: 1-1 is 100, 6-6 is 600.</li>
      <li><b>2-1 is Mex</b>, de beste worp van allemaal. Je beurt is dan meteen voorbij.</li>
      <li>De <b>eerste speler</b> van een ronde mag tot 3 keer gooien en stopt wanneer hij wil. Zoveel worpen als hij gebruikte, mag iedereen deze ronde hooguit gooien. Je <b>laatste</b> worp telt, niet je beste.</li>
      <li>De <b>laagste</b> worp van de ronde kost een leven. Gelijk voor de laagste plek? Die spelers gooien nog een keer tot er één het laagst is.</li>
      <li>Elke <b>Mex</b> in de ronde verdubbelt de inzet: één Mex en de verliezer verliest 2 levens, twee Mexen 4.</li>
      <li>De verliezer begint de volgende ronde. Wie als laatste nog levens heeft, wint.</li>
      <li><b>Alleen</b> speel je tegen 1 tot 5 computerspelers. Score: 25 punten per tegenstander die je overleeft, 2 per ronde die je doorkomt en 15 per leven dat over is als je wint. Tik op <b>Samen spelen</b> voor 2 tot 12 spelers rond één telefoon.</li></ul>`),
    tutorial: {
      options: { bots: '1', lives: '3' },
      seed: 10,
      steps: [
        { target: '.mex-cupbtn', waitFor: 'roll', text: T('Tap the cup to shake it and roll the two dice.', 'Tik op de beker om te schudden en de twee stenen te gooien.') },
        { target: '.mex-say', text: T('The higher die counts as tens: 5 and 3 make 53. Doubles count as hundreds, and 2-1 is Mex, the best throw.', 'De hoogste steen telt als tientallen: 5 en 3 is 53. Dubbels tellen als honderdtallen, en 2-1 is Mex, de beste worp.') },
        { target: '.mex-keep', waitFor: 'keep', text: T('Keep this throw, or tap the cup to try again. Your last throw counts.', 'Houd deze worp, of tik op de beker om het opnieuw te proberen. Je laatste worp telt.') },
        { target: '.mex-board', text: T('The lowest throw of the round loses a life. Last one with lives left wins!', 'De laagste worp van de ronde kost een leven. Wie als laatste levens over heeft, wint!') },
      ],
    },
    achievements: [
      { id: 'mex', name: T('Mex!', 'Mex!'), desc: T('Throw Mex: a 2 and a 1.', 'Gooi Mex: een 2 en een 1.'), icon: 'starFill', test: (e) => e.data && e.data.mexes > 0 },
      { id: 'mex3', name: T('Mex machine', 'Mexmachine'), desc: T('Throw Mex three times in one game against the computer.', 'Gooi drie keer Mex in één potje tegen de computer.'), icon: 'bolt', test: (e) => e.mode !== 'local' && e.data && e.data.mexes >= 3 },
      { id: 'clean', name: T('Untouchable', 'Onaantastbaar'), desc: T('Beat the computer without losing a single life.', 'Versla de computer zonder één leven te verliezen.'), icon: 'medal', test: (e) => e.mode !== 'local' && e.win && e.data && e.data.flawless },
      { id: 'edge', name: T('By a hair', 'Op het nippertje'), desc: T('Beat the computer with one life left.', 'Versla de computer met nog één leven over.'), icon: 'flame', test: (e) => e.mode !== 'local' && e.win && e.data && e.data.left === 1 },
      { id: 'five', name: T('Full table', 'Volle tafel'), desc: T('Beat five computer players at once.', 'Versla vijf computerspelers tegelijk.'), icon: 'crown', test: (e) => e.mode !== 'local' && e.win && e.data && e.data.bots >= 5 },
      { id: 'crowd', name: T('Pub table', 'Stamtafel'), desc: T('Play together with 8 or more players.', 'Speel samen met 8 of meer spelers.'), icon: 'users', test: (e) => e.mode === 'local' && e.data && e.data.n >= 8 },
    ],
    css,

    mount(root, ctx) {
      const { h } = ctx;
      const local = ctx.mode === 'local' && Array.isArray(ctx.players) && ctx.players.length >= 2;
      const app = h('div', { class: 'mex' });
      const valid = (list, v, d) => (list.some((o) => o[0] === String(v)) ? String(v) : d);
      const BOTS = [1, 2, 3, 4, 5].map((n) => [String(n), T(n + (n === 1 ? ' computer player' : ' computer players'), n + (n === 1 ? ' computerspeler' : ' computerspelers'))]);
      const XBOTS = [0, 1, 2, 3].map((n) => [String(n), n ? T('+' + n + (n === 1 ? ' computer player' : ' computer players'), '+' + n + (n === 1 ? ' computerspeler' : ' computerspelers')) : T('No computers', 'Geen computers')]);
      const labelOf = (list, v) => (list.find((o) => o[0] === v) || list[0])[1];
      const hero = () => App.svg(ART, 'mex-hero', '0 0 48 48');
      root.append(app);

      /* ---------- setup ---------- */
      const given = local ? ctx.players.slice(0, MAXP) : null;
      const maxExtra = given ? Math.min(3, MAXP - given.length) : 0;
      const optLives = () => valid(LIVES, ctx.option('lives', '3'), '3');
      const optBots = () => valid(BOTS, ctx.option('bots', '3'), '3');
      const optExtra = () => String(Math.min(maxExtra, +valid(XBOTS, ctx.option('xbots', '0'), '0')));
      function setup() {
        const me = App.profile.active() || {};
        const steps = local ? [
          { label: T('Players', 'Spelers'), title: T('Who is playing?', 'Wie spelen er mee?'), summary: () => given.map((p) => p.name).join(' · ') },
          { label: T('Lives', 'Levens'), title: T('How many lives each?', 'Hoeveel levens per speler?'),
            hint: T('The lowest throw of a round costs a life, and a Mex doubles it.', 'De laagste worp van een ronde kost een leven, en een Mex verdubbelt dat.'),
            body: () => ctx.cards(LIVES.map(([v, l]) => [v, l, LIVES_INFO[v]]), optLives(), (v) => ctx.setSetting('lives', v), T('Lives', 'Levens')),
            summary: () => labelOf(LIVES, optLives()) },
        ].concat(maxExtra ? [{ label: T('Computer', 'Computer'), title: T('Add computer players?', 'Computerspelers erbij?'),
          hint: T('They roll by themselves and play to win.', 'Ze gooien zelf en spelen om te winnen.'),
          body: () => ctx.cards(XBOTS.slice(0, maxExtra + 1).map(([v, l]) => [v, l]), optExtra(), (v) => ctx.setSetting('xbots', v), T('Computer players', 'Computerspelers')),
          summary: () => labelOf(XBOTS, optExtra()) }] : []) : [
          { label: T('Opponents', 'Tegenstanders'), title: T('How many computer players?', 'Hoeveel computerspelers?'),
            hint: T('More opponents: a longer game and more points if you outlast them.', 'Meer tegenstanders: een langer potje en meer punten als je ze overleeft.'),
            body: () => ctx.cards(BOTS, optBots(), (v) => ctx.setSetting('bots', v), T('Opponents', 'Tegenstanders')),
            summary: () => labelOf(BOTS, optBots()) },
          { label: T('Lives', 'Levens'), title: T('How many lives each?', 'Hoeveel levens per speler?'),
            hint: T('The lowest throw of a round costs a life, and a Mex doubles it.', 'De laagste worp van een ronde kost een leven, en een Mex verdubbelt dat.'),
            body: () => ctx.cards(LIVES.map(([v, l]) => [v, l, LIVES_INFO[v]]), optLives(), (v) => ctx.setSetting('lives', v), T('Lives', 'Levens')),
            summary: () => labelOf(LIVES, optLives()) },
        ];
        const wizard = ctx.wizard({ remember: 'setup', steps, done: { label: T('Start', 'Beginnen'), icon: 'play', onClick: () => start(me) } });
        app.replaceChildren(h('div', { class: 'mex-card' }, hero(), h('h3', null, T('Mexxen', 'Mexxen')),
          h('p', null, T('Shake the cup, keep a good throw and never be the lowest. A Mex (2-1) doubles the stake!', 'Schud de beker, houd een goede worp en wees nooit de laagste. Een Mex (2-1) verdubbelt de inzet!'))),
        h('div', { class: 'mex-card' }, wizard));
      }

      function start(me) {
        const lives = +optLives();
        let players;
        if (local) {
          players = given.map((p, i) => ({ name: p.name, avatar: p.avatar || AV[i % AV.length], color: p.color, bot: false }));
          for (let k = 0; k < +optExtra(); k++) players.push({ name: BOT_NAMES[k], avatar: BOT_AV[k], bot: true });
        } else {
          players = [{ name: T('You', 'Jij'), avatar: me.avatar || '🦊', color: me.color, bot: false }];
          for (let k = 0; k < +optBots(); k++) players.push({ name: BOT_NAMES[k], avatar: BOT_AV[k], bot: true });
        }
        game(players, lives);
      }

      /* ---------- the game ---------- */
      function game(players, LIVES0) {
        const N = players.length;
        players.forEach((p) => { p.lives = LIVES0; p.outRound = 0; });
        const st = { round: 0, starter: starterFor(ctx.seed, N), out: [], mexes: 0, survived: 0, lost: 0, rounds: 0 };
        let R = null; // the round: { order, i, limit, used, dice, res, mexes, phase, off, loser, amount }
        let busy = false;
        const alive = (s) => players[s].lives > 0;
        const nextAlive = (s) => { for (let k = 1; k <= N; k++) { const j = (s + k) % N; if (alive(j)) return j; } return s; };
        const aliveCount = () => players.filter((p) => p.lives > 0).length;
        const humanOut = () => !local && !alive(0);
        const isOver = () => aliveCount() <= 1 || humanOut();
        const pace = (ms) => (App.reducedMotion() ? ms * 0.5 : ms) / ctx.tune('speed');
        const outlasted = () => st.out.filter((s) => s !== 0).length;
        const score = () => outlasted() * 25 + st.survived * 2 + (!local && isOver() && alive(0) ? players[0].lives * 15 : 0);

        /* view */
        const bar = local ? null : ctx.bar([
          { key: 'round', label: T('Round', 'Ronde'), value: 1 },
          { key: 'lives', label: T('Lives', 'Levens'), value: LIVES0 },
          { key: 'score', label: T('Score', 'Score'), value: 0, hl: true },
        ]);
        const board = h('ol', { class: 'mex-board' + (N > 6 ? ' two' : ''), 'aria-label': T('Players and lives', 'Spelers en levens') });
        const turnInfo = h('span');
        const stakeEl = h('span', { class: 'mex-stake' });
        const info = h('div', { class: 'mex-info' }, turnInfo, stakeEl);
        const whoEl = h('div', { class: 'mex-who' });
        const pipsEl = h('div', { class: 'mex-pips', 'aria-hidden': 'true' });
        const dieEls = [0, 1].map(() => h('div', { class: 'mex-die blank', 'aria-hidden': 'true' }, Array.from({ length: 9 }, () => h('i'))));
        const diceEl = h('div', { class: 'mex-dice' }, dieEls);
        const sayEl = h('div', { class: 'mex-say', 'aria-hidden': 'true' });
        const cupBtn = h('button', { class: 'mex-cupbtn', type: 'button', onclick: () => humanRoll() }, App.svg(CUP, null, '0 0 100 110'));
        const tapEl = h('div', { class: 'mex-tap', 'aria-hidden': 'true' });
        const table = h('div', { class: 'mex-table' }, whoEl, pipsEl, diceEl, sayEl, cupBtn, tapEl);
        const rollBtn = h('button', { class: 'btn mex-roll', type: 'button', onclick: () => humanRoll() }, App.icon('restart'), h('span', null, T('Roll', 'Gooi')));
        const keepBtn = h('button', { class: 'btn primary mex-keep', type: 'button', onclick: () => humanKeep() }, App.icon('check'), h('span', null, T('Keep', 'Houden')));
        const ctl = h('div', { class: 'mex-ctl' }, rollBtn, keepBtn);
        const msg = h('p', { class: 'mex-msg', 'aria-live': 'polite' });
        const panel = h('div');
        app.replaceChildren(...[bar, board, info, table, ctl, msg, panel].filter(Boolean));
        if (bar) root.insertBefore(bar, app);

        const cur = () => (!R ? -1 : R.phase === 'off' ? R.off.seats[R.off.i] : R.phase === 'turn' ? R.order[R.i] : -1);
        const curP = () => players[cur()];
        const maxThrows = () => (R.phase === 'off' ? 1 : R.i === 0 ? ctx.tune('throws') : R.limit);
        const humanTurn = () => R && (R.phase === 'turn' || R.phase === 'off') && cur() >= 0 && !curP().bot;
        const canRoll = () => humanTurn() && !busy && !ctx.finished && R.used < maxThrows() && !R.done;
        const canKeep = () => humanTurn() && !busy && !ctx.finished && R.used > 0 && !R.done;
        const current = () => (R && R.used ? rank(R.dice[0], R.dice[1]) : 0);
        const hpText = (n) => (n > 5 || N > 6 ? '♥' + n : null);

        function drawDice(d) {
          dieEls.forEach((el, k) => {
            const v = d[k] || 0;
            el.childNodes.forEach((p, i) => p.classList.toggle('on', PIPS[v].includes(i)));
            el.classList.toggle('blank', !v);
          });
        }
        function render() {
          const c = cur();
          const res = R ? (R.phase === 'off' ? R.off.res : R.res) : {};
          const seats = R ? (R.phase === 'off' ? R.off.seats : R.order) : [];
          const done = seats.filter((s) => res[s] != null);
          const low = R && R.phase !== 'done' && done.length ? lowest(res, done) : [];
          board.replaceChildren(...players.map((p, s) => {
            const r = R ? (R.phase === 'off' ? R.off.res[s] : R.res[s]) : null;
            const rk = R && R.phase === 'off' && R.res[s] != null && !R.off.seats.includes(s) ? R.res[s] : r;
            const cls = [!alive(s) && !(R && R.loser === s) ? 'out' : '', s === c ? 'cur' : '', low.includes(s) && done.length > 1 ? 'low' : '', R && R.loser === s ? 'hit' : ''].filter(Boolean).join(' ');
            const hp = hpText(p.lives);
            return h('li', { class: cls || null },
              App.profile.avatar(p, 24),
              h('span', { class: 'n' }, p.name, p.bot ? h('small', null, T('computer', 'computer')) : null),
              alive(s) || (R && R.loser === s)
                ? h('span', { class: 'hp', role: 'img', 'aria-label': T(p.lives + (p.lives === 1 ? ' life' : ' lives'), p.lives + (p.lives === 1 ? ' leven' : ' levens')) },
                  hp || Array.from({ length: LIVES0 }, (_, k) => h('span', { class: k < p.lives ? null : 'gone' }, '♥')))
                : h('span', { class: 'hp' }, T('out', 'af')),
              h('span', { class: 'r' + (rk != null ? ' set' : '') + (rk === MEX ? ' mex' : '') }, rk != null ? label(rk) : '–'));
          }));
          if (bar) {
            bar.set('round', st.round || 1);
            bar.set('lives', players[0].lives);
            bar.set('score', score());
          }
          if (!R) return;
          const n = stake(R.mexes, ctx.tune('mult'));
          stakeEl.classList.toggle('hot', R.mexes > 0);
          stakeEl.replaceChildren(T('Stake: ', 'Inzet: '), h('b', null, T(n + (n === 1 ? ' life' : ' lives'), n + (n === 1 ? ' leven' : ' levens'))), R.mexes ? ' (' + R.mexes + ' × Mex)' : '');
          if (R.phase === 'off') turnInfo.replaceChildren(h('b', null, T('Roll-off', 'Afgooien')), T(': one throw each', ': één worp per speler'));
          else if (R.phase === 'turn' && R.i > 0) turnInfo.replaceChildren(T('At most ', 'Hooguit '), h('b', null, String(R.limit)), T(R.limit === 1 ? ' throw' : ' throws', R.limit === 1 ? ' worp' : ' worpen'), T(' (set by ', ' (bepaald door ') + players[R.order[0]].name + ')');
          else if (R.phase === 'turn') turnInfo.replaceChildren(T('Starter: up to ', 'Beginner: tot ') + ctx.tune('throws') + T(' throws', ' worpen'));
          else turnInfo.textContent = T('Round ', 'Ronde ') + st.round;
          if (c >= 0) {
            const p = curP(), mx = maxThrows();
            whoEl.replaceChildren(App.profile.avatar(p, 24), h('span', null, local || p.bot ? p.name : T('Your turn', 'Jouw beurt')));
            pipsEl.replaceChildren(...Array.from({ length: mx }, (_, k) => h('i', { class: k < R.used ? 'used' : 'on' })));
            const r = current();
            tapEl.textContent = canRoll() && !R.used ? T('Tap the cup to roll', 'Tik op de beker om te gooien') : '';
            msg.replaceChildren(...(R.done ? [] : p.bot ? [h('b', null, p.name), T(' is rolling…', ' gooit…')]
              : !R.used ? [local ? h('b', null, p.name + ': ') : '', T('shake the cup.', 'schud de beker.')]
                : R.used < mx ? [T('You have ', 'Je hebt '), h('b', null, label(r)), T('. Keep it or roll again?', '. Houden of opnieuw gooien?')]
                  : [h('b', null, label(r))]));
          } else { whoEl.textContent = ''; pipsEl.textContent = ''; tapEl.textContent = ''; }
          const show = R.phase === 'turn' || R.phase === 'off';
          ctl.hidden = !show;
          rollBtn.disabled = !canRoll();
          keepBtn.disabled = !canKeep();
          keepBtn.lastChild.textContent = R.used && canKeep() ? T('Keep ', 'Houd ') + label(current()) : T('Keep', 'Houden');
          cupBtn.disabled = !canRoll();
          cupBtn.classList.toggle('ready', canRoll() && !R.used);
          cupBtn.setAttribute('aria-label', canRoll() ? T('Shake the cup and roll', 'Beker schudden en gooien') + ' · ' + T((maxThrows() - R.used) + ' left', 'nog ' + (maxThrows() - R.used)) : T('Dice cup', 'Dobbelbeker'));
        }
        function showThrow(pop) {
          const r = current();
          sayEl.textContent = r ? label(r) : '';
          sayEl.classList.toggle('mex', r === MEX);
          diceEl.classList.toggle('mex', r === MEX);
          if (pop && r) { sayEl.classList.remove('pop'); void sayEl.offsetWidth; sayEl.classList.add('pop'); }
        }
        function cup(up) { cupBtn.classList.toggle('up', up); }

        /* rounds and turns */
        function startRound() {
          st.round++;
          const order = [];
          for (let k = 0, s = st.starter; k < N; k++, s = (s + 1) % N) if (alive(s)) order.push(s);
          R = { order, i: 0, limit: null, used: 0, dice: [0, 0], res: {}, mexes: 0, phase: 'turn', off: null, loser: -1, amount: 0, done: false };
          panel.replaceChildren();
          startTurn();
        }
        function startTurn() {
          R.used = 0; R.dice = [0, 0]; R.done = false;
          drawDice(R.dice); showThrow(false); cup(false);
          render();
          if (curP().bot) ctx.timeout(() => roll(), pace(650));
          else if (local && R.phase === 'turn') ctx.toast(T(curP().name + ', your turn', curP().name + ', jouw beurt'));
        }
        function humanRoll() { if (canRoll()) { ctx.tutorialStep('roll'); roll(); } }
        function humanKeep() { if (canKeep()) keep(); }
        /** One throw: the cup comes down, rattles, lifts and shows the dice. */
        function roll() {
          if (busy || !R || R.done || R.used >= maxThrows()) return;
          busy = true;
          const s = cur(), k = R.phase === 'off' ? 'off' + R.off.n + ':' + R.off.i : R.used;
          const d = diceAt(ctx.seed, st.round, s, k);
          const reduce = App.reducedMotion();
          cup(false);
          render();
          ctx.sfx.tap();
          const shake = reduce ? 0 : ctx.tune('shake') * 1000;
          const down = reduce || !R.used ? 0 : 220;
          ctx.timeout(() => {
            if (shake) {
              cupBtn.classList.add('shake');
              ctx.vibrate(15);
              for (let t = 0; t < shake; t += 110) ctx.timeout(() => App.tone(700 + ((t / 110) % 3) * 160, 0.025, 'square', 0.02), t);
            }
            ctx.timeout(() => {
              cupBtn.classList.remove('shake');
              R.dice = d; R.used++;
              drawDice(d);
              cup(true);
              App.tone(220, 0.06, 'triangle', 0.05);
              ctx.timeout(() => { busy = false; showThrow(true); afterThrow(); }, reduce ? 60 : 280);
            }, shake);
          }, down);
        }
        function afterThrow() {
          const r = current(), p = curP();
          if (r === MEX) { ctx.sfx.good(); ctx.vibrate([30, 40, 30]); }
          const left = maxThrows() - R.used;
          if (R.phase === 'turn' && r === MEX) {
            R.done = true; render();
            msg.replaceChildren(h('b', null, 'Mex! '), T('The stake goes up.', 'De inzet gaat omhoog.'));
            return ctx.timeout(keep, pace(1100));
          }
          if (left <= 0) { R.done = true; render(); return ctx.timeout(keep, pace(p.bot ? 800 : 900)); }
          render();
          if (p.bot) {
            const seats = R.phase === 'off' ? [] : R.order.slice(0, R.i);
            const min = seats.length ? Math.min(...seats.map((x) => R.res[x])) : null;
            const keepIt = botKeeps(r, { left, min, dare: ctx.tune('dare') });
            ctx.timeout(() => (keepIt ? keep() : roll()), pace(750));
          }
        }
        function keep() {
          if (!R || busy || !R.used || ctx.finished) return;
          if (R.phase !== 'turn' && R.phase !== 'off') return;
          const s = cur(), r = current();
          R.done = true;
          if (!curP().bot) ctx.tutorialStep('keep');
          if (R.phase === 'turn') {
            R.res[s] = r;
            if (r === MEX) { R.mexes++; if (local || !players[s].bot) st.mexes++; }
            if (R.i === 0) R.limit = R.used;
            R.i++;
            render();
            if (R.i < R.order.length) ctx.timeout(startTurn, pace(curP() && curP().bot ? 700 : 500));
            else ctx.timeout(settle, pace(700));
          } else {
            R.off.res[s] = r;
            R.off.i++;
            render();
            if (R.off.i < R.off.seats.length) ctx.timeout(startTurn, pace(600));
            else ctx.timeout(settle, pace(700));
          }
        }
        /** End of the round (or of a roll-off): one lowest loses, a tie rolls off. */
        function settle() {
          const seats = R.phase === 'off' ? R.off.seats : R.order;
          const res = R.phase === 'off' ? R.off.res : R.res;
          const low = lowest(res, seats);
          if (low.length === 1) return lose(low[0]);
          const names = low.map((s) => players[s].name).join(' · ');
          const n = R.off ? R.off.n + 1 : 1;
          R.phase = 'off';
          R.off = { seats: low, i: 0, res: {}, n };
          ctx.sfx.soft();
          ctx.toast(T('A tie for lowest: ', 'Gelijk voor de laagste plek: ') + names);
          startTurn();
          msg.replaceChildren(h('b', null, T('Roll-off! ', 'Afgooien! ')), names);
        }
        function lose(s) {
          const p = players[s];
          const amount = Math.min(p.lives, stake(R.mexes, ctx.tune('mult')));
          p.lives -= amount;
          R.phase = 'done'; R.loser = s; R.amount = amount;
          const out = p.lives <= 0;
          if (out) { p.outRound = st.round; st.out.push(s); }
          if (!local && s === 0) st.lost += amount;
          st.rounds = st.round;
          if (!local && alive(0)) st.survived++;
          st.starter = alive(s) ? s : nextAlive(s);
          if (p.bot || local) ctx.sfx.tap(); else ctx.sfx.bad();
          ctx.vibrate(out ? [200, 60, 200] : 120);
          cup(true);
          render();
          const over = isOver();
          const you = !local && s === 0;
          const head = you
            ? (out ? T('You are out!', 'Je ligt eruit!') : T('You lose ' + (amount === 1 ? 'a life' : amount + ' lives'), 'Je verliest ' + (amount === 1 ? 'een leven' : amount + ' levens')))
            : out ? T(p.name + ' is out!', p.name + ' ligt eruit!') : T(p.name + ' loses ' + (amount === 1 ? 'a life' : amount + ' lives'), p.name + ' verliest ' + (amount === 1 ? 'een leven' : amount + ' levens'));
          const why = T('Lowest throw: ', 'Laagste worp: ') + label(R.off ? R.off.res[s] : R.res[s]) + (R.off ? T(' in the roll-off', ' bij het afgooien') : '') + (R.mexes ? T(' · ' + R.mexes + ' × Mex', ' · ' + R.mexes + ' × Mex') : '');
          msg.textContent = '';
          const btn = over
            ? h('button', { class: 'btn primary block lg mex-next', type: 'button', onclick: end }, App.icon('trophy'), local || alive(0) ? T('See the winner', 'Bekijk de winnaar') : T('See your result', 'Bekijk je uitslag'))
            : h('button', { class: 'btn primary block lg mex-next', type: 'button', onclick: () => startRound() }, App.icon('play'), T('Next round', 'Volgende ronde'));
          panel.replaceChildren(h('div', { class: 'mex-card mex-res', role: 'status' },
            h('div', { class: 'mex-big', 'aria-hidden': 'true' }, out ? '💥' : '💔'), h('h3', null, head), h('p', null, why),
            over ? null : h('p', null, !local && st.starter === 0 ? T('You start the next round.', 'Jij begint de volgende ronde.')
              : [h('b', null, players[st.starter].name), T(' starts the next round.', ' begint de volgende ronde.')]),
            btn));
          if (!panel.contains(document.activeElement)) btn.focus({ preventScroll: true });
        }
        function end() {
          if (ctx.finished) return;
          // ranking: alive by lives, then the players who went out, last out first
          const idx = players.map((_, i) => i);
          const order = idx.filter(alive).sort((a, b) => players[b].lives - players[a].lives || a - b).concat(st.out.slice().reverse());
          const winner = order[0];
          const points = players.map((p) => p.lives);
          const stats = order.map((i) => [players[i].name, alive(i) ? '♥'.repeat(Math.min(players[i].lives, 10)) : T('out in round ' + players[i].outRound, 'af in ronde ' + players[i].outRound)]);
          if (local) {
            return ctx.finish({
              win: true, winner, ranking: order, points,
              title: T(players[winner].name + ' wins', players[winner].name + ' wint'),
              text: T('Last one with lives left after ' + st.rounds + (st.rounds === 1 ? ' round.' : ' rounds.'), 'Als laatste levens over na ' + st.rounds + (st.rounds === 1 ? ' ronde.' : ' rondes.')),
              data: { n: N, mexes: st.mexes, rounds: st.rounds, bots: players.filter((p) => p.bot).length },
              stats,
            });
          }
          const win = winner === 0 && alive(0);
          const sc = score();
          ctx.finish({
            win, score: sc,
            title: win ? T('You win!', 'Je wint!') : T('Out in round ' + players[0].outRound, 'Af in ronde ' + players[0].outRound),
            text: T(sc + ' points', sc + ' punten'),
            data: { mexes: st.mexes, flawless: win && st.lost === 0, left: players[0].lives, bots: N - 1, rounds: st.rounds, n: N },
            stats: stats.concat([[T('Opponents outlasted', 'Tegenstanders overleefd'), outlasted()], [T('Mex thrown', 'Mex gegooid'), st.mexes]]),
          });
        }

        /* keyboard, and shaking the phone (if the device reports motion; never needed) */
        ctx.keys((e) => {
          const k = e.key, onBtn = e.target instanceof HTMLButtonElement;
          if (k === 'r' || k === 'R' || (k === ' ' && !onBtn)) { e.preventDefault(); humanRoll(); }
          else if (k === 'k' || k === 'K') { e.preventDefault(); humanKeep(); }
          else if (k === 'n' || k === 'N') { const b = panel.querySelector('.mex-next'); if (b) { e.preventDefault(); b.click(); } }
        });
        let lastShake = 0;
        ctx.on(window, 'devicemotion', (e) => {
          const a = e.accelerationIncludingGravity;
          if (!a || a.x == null) return;
          const now = performance.now();
          if (Math.hypot(a.x, a.y || 0, a.z || 0) > 24 && now - lastShake > 1200) { lastShake = now; humanRoll(); }
        });

        startRound();
      }

      if (ctx.locked) start(App.profile.active() || {});
      else setup();
    },
  });
})(window.App);
