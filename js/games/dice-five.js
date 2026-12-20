/* Dice Five: five dice, three rolls per turn, thirteen rows to fill.
   Solo (with a score, daily and duels) or 2 to 6 players taking turns on one device.
   Every die value comes from a table drawn from the seed up front: turn × roll × die slot.
   That way everyone with the same seed gets exactly the same rolls, whichever dice they hold. */
(function (App) {
  'use strict';
  const T = App.T;
  const ROLLS = 3, DICE = 5, BONUS_AT = 63, BONUS = 35, FIVE = 50, EXTRA = 100;
  /* The values players may change in the Sandbox (App.tune, docs/game-contract.md). The rules below keep these constants
     as their defaults (App.diceFiveRules is shared), mount passes the tuned values in. */
  const TUNE = [
    { key: 'rolls', name: T('Rolls per turn', 'Worpen per beurt'), min: 1, max: 6, step: 1, def: ROLLS, restart: true },
    { key: 'turns', name: T('Turns', 'Beurten'), desc: T('How many rows you get to fill before the game ends.', 'Hoeveel rijen je mag vullen voordat het spel eindigt.'), min: 1, max: 13, step: 1, def: 13, restart: true },
    { key: 'bonusAt', name: T('Bonus threshold', 'Grens voor de bonus'), desc: T('What the numbers column needs for the bonus.', 'Wat de getallenkolom nodig heeft voor de bonus.'), min: 0, max: 105, step: 3, def: BONUS_AT },
    { key: 'bonus', name: T('Bonus points', 'Bonuspunten'), min: 0, max: 150, step: 5, def: BONUS },
    { key: 'five', name: T('Five alike points', 'Punten voor vijf gelijk'), min: 0, max: 200, step: 10, def: FIVE },
  ];

  /* ---------- rules ---------- */
  const counts = (d) => { const c = [0, 0, 0, 0, 0, 0, 0]; d.forEach((v) => c[v]++); return c; };
  const sum = (d) => d.reduce((a, b) => a + b, 0);
  const run = (c, from, len) => { for (let v = from; v < from + len; v++) if (!c[v]) return false; return true; };
  const CATS = [
    { id: 'n1', up: 1, name: T('Ones', 'Enen') },
    { id: 'n2', up: 2, name: T('Twos', 'Tweeën') },
    { id: 'n3', up: 3, name: T('Threes', 'Drieën') },
    { id: 'n4', up: 4, name: T('Fours', 'Vieren') },
    { id: 'n5', up: 5, name: T('Fives', 'Vijven') },
    { id: 'n6', up: 6, name: T('Sixes', 'Zessen') },
    { id: 'three', name: T('Three alike', 'Drie gelijk'), hint: T('sum', 'som') },
    { id: 'four', name: T('Four alike', 'Vier gelijk'), hint: T('sum', 'som') },
    { id: 'full', name: T('Full house', 'Full house'), hint: '25' },
    { id: 'small', name: T('Short run', 'Kleine reeks'), hint: '30' },
    { id: 'large', name: T('Long run', 'Grote reeks'), hint: '40' },
    { id: 'five', name: T('Five alike', 'Vijf gelijk'), hint: '50' },
    { id: 'chance', name: T('Chance', 'Kans'), hint: T('sum', 'som') },
  ];
  /** Points for row `id` with dice d (values 1..6); five = what Five alike is worth. joker: the dice are an extra
      Five alike used as a joker (official joker rules), so Full house and both runs score their full value. */
  function points(id, d, five = FIVE, joker = false) {
    const c = counts(d), max = Math.max(...c), s = sum(d);
    switch (id) {
      case 'three': return max >= 3 ? s : 0;
      case 'four': return max >= 4 ? s : 0;
      case 'full': return joker || (c.includes(3) && c.includes(2)) ? 25 : 0;
      case 'small': return joker || run(c, 1, 4) || run(c, 2, 4) || run(c, 3, 4) ? 30 : 0;
      case 'large': return joker || run(c, 1, 5) || run(c, 2, 5) ? 40 : 0;
      case 'five': return max === 5 ? five : 0;
      case 'chance': return s;
      default: { const v = +id.slice(1); return c[v] * v; }
    }
  }
  /** { upper, bonus, lower, total } of one score sheet (at, bonus: the bonus rule). Like on the official sheet the
      extra Five alike bonuses (sheet.xb of them, 100 each) count in the lower section. */
  function totals(sheet, at = BONUS_AT, bonusPts = BONUS) {
    let upper = 0, lower = (sheet.xb || 0) * EXTRA;
    CATS.forEach((k) => { const v = sheet[k.id]; if (v == null) return; if (k.up) upper += v; else lower += v; });
    const bonus = upper >= at ? bonusPts : 0;
    return { upper, bonus, lower, total: upper + bonus + lower };
  }
  /** Official joker rules for dice d on a sheet. null when d is no extra Five alike (the Five alike row is still open,
      or the dice differ). Otherwise { bonus: true when the Five alike row holds points (then +100), rows: the rows
      that may be filled }: the matching number row if it is open, else any open combo row, else any open number row. */
  function joker(sheet, d) {
    if (!d[0] || d.some((v) => v !== d[0]) || sheet.five == null) return null;
    const open = (k) => sheet[k.id] == null, up = 'n' + d[0];
    let rows = sheet[up] == null ? [up] : CATS.filter((k) => !k.up && open(k)).map((k) => k.id);
    if (!rows.length) rows = CATS.filter((k) => k.up && open(k)).map((k) => k.id);
    return { bonus: sheet.five > 0, rows };
  }
  App.diceFiveRules = { CATS, points, totals, joker, EXTRA };

  /* Pip positions in a 3×3 grid (0..8) per value. */
  const PIPS = { 0: [], 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

  const css = `
  .dice-five { width: min(100%, 440px); display: flex; flex-direction: column; gap: 12px; align-items: stretch; }
  .dice-five-players { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
  .dice-five-p { display: flex; align-items: center; gap: 6px; padding: 4px 10px 4px 6px; border-radius: 99px; border: 1.5px solid var(--line); background: var(--surface); font-size: 13px; max-width: 100%; }
  .dice-five-p span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 9em; }
  .dice-five-p b { font-variant-numeric: tabular-nums; }
  .dice-five-p.on { border-color: var(--c-board); background: color-mix(in srgb, var(--c-board) 12%, var(--surface)); font-weight: 600; }
  .dice-five-tray { --gap: clamp(6px, 2.4vw, 12px); position: relative; display: flex; justify-content: center; gap: var(--gap); padding: 18px 12px 26px; border-radius: 18px;
    background: radial-gradient(ellipse at 50% 30%, color-mix(in srgb, var(--p-felt) 82%, var(--p-paper)), var(--p-felt) 70%); border: 2px solid var(--ill-ink);
    box-shadow: inset 0 0 0 5px var(--p-wood-d), inset 0 0 0 7px var(--ill-ink), inset 0 10px 18px rgba(0, 0, 0, .3), 0 4px 0 var(--ill-shadow); }
  .dice-five-die { position: relative; flex: 0 1 60px; aspect-ratio: 1; padding: 0; border: 0; background: none; cursor: pointer; transition: transform .18s var(--ease); -webkit-tap-highlight-color: transparent; }
  .dice-five-die:disabled { cursor: default; }
  .dice-five-face { position: absolute; inset: 0; display: grid; grid-template: repeat(3, 1fr) / repeat(3, 1fr); padding: 15%; border-radius: 22%;
    background: var(--p-paper); border: 2px solid var(--ill-ink); box-shadow: inset 0 -4px 0 rgba(35, 31, 42, .16), 0 3px 0 var(--ill-ink); transition: background .15s; }
  .dice-five-face i { place-self: center; width: 78%; aspect-ratio: 1; border-radius: 50%; background: var(--ill-ink); opacity: 0; transform: scale(.4); transition: opacity .08s, transform .12s; }
  .dice-five-face i.on { opacity: 1; transform: none; }
  .dice-five-die.blank .dice-five-face { background: color-mix(in srgb, var(--p-paper) 55%, var(--p-felt)); box-shadow: inset 0 -4px 0 rgba(35, 31, 42, .16), 0 3px 0 var(--ill-ink); }
  .dice-five-die.held { transform: translateY(-8px); }
  .dice-five-die.held .dice-five-face { background: var(--p-yellow); }
  .dice-five-tag { position: absolute; left: 50%; bottom: -21px; transform: translateX(-50%); font-size: 10px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--p-paper); opacity: 0; transition: opacity .15s; white-space: nowrap; }
  .dice-five-die.held .dice-five-tag { opacity: 1; }
  .dice-five-die:focus-visible { outline: none; }
  .dice-five-die:focus-visible .dice-five-face { outline: 3px solid var(--p-yellow); outline-offset: 2px; }
  .dice-five-die.roll .dice-five-face { animation: dice-five-tumble .5s cubic-bezier(.3, .7, .3, 1) both; }
  @keyframes dice-five-tumble {
    0% { transform: translate(-30%, -70%) rotate(-260deg) scale(.7); }
    45% { transform: translate(6%, 6%) rotate(30deg) scale(1.05); }
    65% { transform: translate(-2%, -12%) rotate(-12deg); }
    82% { transform: translate(0, 2%) rotate(4deg); }
    100% { transform: none; }
  }
  @media (prefers-reduced-motion: reduce) { .dice-five-die.roll .dice-five-face { animation: none; } }
  .dice-five-controls { display: flex; gap: 8px; justify-content: center; align-items: center; }
  .dice-five-roll { min-width: 170px; }
  .dice-five-pips { display: inline-flex; gap: 4px; margin-left: 4px; }
  .dice-five-pips i { width: 7px; height: 7px; border-radius: 50%; background: currentColor; opacity: .3; }
  .dice-five-pips i.on { opacity: 1; }
  .dice-five-sheet { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .dice-five-col { display: flex; flex-direction: column; gap: 4px; min-width: 0; padding: 8px; border-radius: 14px; border: 1px solid var(--line); background: var(--surface); }
  .dice-five-col h3 { margin: 0 0 2px 4px; font-size: 10.5px; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; font-weight: 600; }
  .dice-five-row { display: flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 8px; border-radius: 9px; border: 1.5px dashed var(--line-2); background: transparent; color: var(--ink); font: inherit; font-size: 13px; text-align: left; cursor: pointer; min-width: 0; }
  .dice-five-row .nm { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dice-five-row b { font-variant-numeric: tabular-nums; font-weight: 650; min-width: 2ch; text-align: right; }
  .dice-five-row small { color: var(--muted); font-size: 11px; }
  .dice-five-row:disabled { cursor: default; }
  .dice-five-row.filled { border-style: solid; border-color: transparent; background: var(--surface-2); }
  .dice-five-row.filled b { color: var(--ink); }
  .dice-five-row.pot { border-color: color-mix(in srgb, var(--c-board) 55%, var(--line)); }
  .dice-five-row.pot b { color: var(--c-board); }
  .dice-five-row.pot.zero b { color: var(--muted); }
  .dice-five-row.pot:hover, .dice-five-row.pot:focus-visible { background: color-mix(in srgb, var(--c-board) 10%, transparent); outline: none; border-color: var(--c-board); }
  .dice-five-row.top { border-style: solid; border-color: var(--c-board); background: color-mix(in srgb, var(--c-board) 9%, transparent); }
  .dice-five-row.just { animation: bump .3s var(--ease); }
  .dice-five-mini { flex: none; width: 16px; height: 16px; display: grid; grid-template: repeat(3, 1fr) / repeat(3, 1fr); padding: 2px; border-radius: 4px; border: 1.5px solid currentColor; box-sizing: border-box; color: var(--ink-2); }
  .dice-five-mini i { place-self: center; width: 2.4px; height: 2.4px; border-radius: 50%; background: currentColor; visibility: hidden; }
  .dice-five-mini i.on { visibility: visible; }
  .dice-five-sub { display: flex; align-items: center; gap: 6px; padding: 4px 8px 0; font-size: 12px; color: var(--muted); }
  .dice-five-sub span { flex: 1; }
  .dice-five-sub b { color: var(--ink); font-variant-numeric: tabular-nums; }
  .dice-five-sub.got b { color: var(--ok); }
  .dice-five-meter { height: 4px; margin: 2px 8px 0; border-radius: 99px; background: var(--surface-2); overflow: hidden; }
  .dice-five-meter i { display: block; height: 100%; background: var(--c-board); border-radius: inherit; transition: width .3s var(--ease); }
  .dice-five-total { display: flex; justify-content: space-between; align-items: baseline; padding: 10px 14px; border-radius: 14px; background: var(--surface-2); font-size: 13px; color: var(--muted); }
  .dice-five-total b { font-size: 20px; color: var(--ink); font-variant-numeric: tabular-nums; }
  /* a phone on its side: a tighter score sheet so it fits beside the dice */
  @media (orientation: landscape) and (max-height: 600px) {
    .dice-five { gap: 8px; }
    .dice-five-tray { padding: 12px 10px 20px; }
    .dice-five-row { min-height: 26px; }
    .dice-five-col { gap: 3px; padding: 6px; }
    .dice-five-total { padding: 6px 12px; }
    .dice-five-total b { font-size: 17px; }
  }
  `;

  const icon = '<rect x="3" y="7" width="12" height="12" rx="2.5"/><path d="M11.5 4.6l4-1.5a2 2 0 0 1 2.6 1.2l2.3 6.4a2 2 0 0 1-1.2 2.6l-3.2 1.2"/><path d="M7 11h.01M11 15h.01M9 13h.01"/>';
  const K = '#231F2A', O = `stroke="${K}" stroke-width="2" stroke-linejoin="round"`;
  const pip = (x, y) => `<circle cx="${x}" cy="${y}" r="1.7" fill="${K}"/>`;
  const art = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#EE8E33" ${O}/>` +
    '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>' +
    '<ellipse cx="24" cy="41" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
    `<g transform="rotate(-12 16 27)"><rect x="6.5" y="18.5" width="18" height="18" rx="4" fill="#C9BC9F" ${O}/><rect x="6.5" y="16" width="18" height="18" rx="4" fill="#FBF6EA" ${O}/>` +
    pip(11, 20.5) + pip(15.5, 25) + pip(20, 29.5) + '<path d="M9.6 18.4h4" stroke="rgba(255,255,255,.9)" stroke-width="1.4" stroke-linecap="round"/></g>' +
    `<g transform="rotate(14 32 21)"><rect x="23" y="12.5" width="18" height="18" rx="4" fill="#C99A1E" ${O}/><rect x="23" y="10" width="18" height="18" rx="4" fill="#F2C641" ${O}/>` +
    pip(27.5, 14.5) + pip(36.5, 14.5) + pip(27.5, 19) + pip(36.5, 19) + pip(27.5, 23.5) + pip(36.5, 23.5) + '</g>' +
    '<path d="M30 33.5c2.2 1.6 5 1.8 7.4.4M33 37.2c1.3.5 2.6.5 3.8 0" fill="none" stroke="#231F2A" stroke-width="1.6" stroke-linecap="round"/>';

  App.register({
    id: 'dice-five',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing.') }, { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the rolls per turn, the number of turns, the bonus and the points for five alike.', 'Zandbak: speel met de worpen per beurt, het aantal beurten, de bonus en de punten voor vijf gelijk.') },
      { by: 'IAMichan', date: '2026-12-12', what: T('Fits a phone on its side.', 'Past op een liggende telefoon.') },
      { by: 'IAMichan', date: '2026-12-12', what: T('Official Yahtzee rules: a bonus of 100 for each extra five alike, and the joker rules.', 'Officiële Yahtzee-regels: 100 bonus voor elke extra vijf gelijke, en de jokerregels.') }
    ],
    name: T('Dice Five', 'Vijf Dobbel'),
    cat: 'board',
    desc: T('Roll five dice up to three times a turn and fill all thirteen rows for the highest score.', 'Gooi vijf dobbelstenen tot drie keer per beurt en vul alle dertien rijen voor de hoogste score.'),
    tags: 'dice dobbelstenen yacht poker dice kniffel full house straat reeks yahtzee yatzy yatzee',
    icon,
    art,
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Move between the dice and the score rows', 'Tussen de stenen en de scorerijen bewegen') },
      { keys: 'Enter', pad: 'A', touch: T('Tap a die or a score row', 'Tik op een steen of een scorerij'), do: T('Hold a die or score a row', 'Steen vasthouden of rij invullen') },
      { keys: '1-5', touch: T('Tap a die', 'Tik op een steen'), do: T('Hold or release a die', 'Steen vasthouden of loslaten') },
      { keys: ['R', 'Space'], pad: 'X', touch: T('Tap Roll', 'Tik op Gooi'), do: T('Roll', 'Gooien') },
    ],
    help: T(
      `<p>Each turn you roll five dice up to <b>three times</b>. Tap a die (or press 1–5) to <b>hold</b> it; held dice stay put on the next roll. Then pick one open row on the score sheet. Every row is used exactly once, so after 13 turns the game is over.</p>
      <p><b>Numbers</b>: Ones to Sixes score the total of that number. Reach <b>63</b> or more in this column for a <b>bonus of 35</b>.</p>
      <p><b>Combos</b>: Three alike and Four alike score the sum of all dice; Full house (three and two alike) 25; Short run (four in a row) 30; Long run (five in a row) 40; Five alike 50; Chance is the sum of all dice. A row that doesn't fit scores 0, which is sometimes the smart choice.</p>
      <p><b>Extra five alike</b>: roll five alike again after scoring 50 in Five alike and you get <b>100 bonus points</b> (none if you put a 0 there). The dice then act as a <b>joker</b>: fill the matching number row if it is still open; otherwise any open combo row, where Full house and the runs score their full 25, 30 or 40; if those are all used, put a 0 in an open number row.</p>
      <p>After a roll each open row shows what it would score. Press Space or R to roll. Play alone for a high score, or tap <b>Play together</b> for 2 to 6 players on one device.</p>`,
      `<p>Elke beurt gooi je vijf dobbelstenen tot <b>drie keer</b>. Tik op een steen (of druk 1–5) om hem <b>vast te houden</b>; vastgehouden stenen blijven liggen bij de volgende worp. Kies daarna één open rij op het scoreblad. Elke rij gebruik je precies één keer, dus na 13 beurten is het spel voorbij.</p>
      <p><b>Getallen</b>: Enen tot en met Zessen scoren het totaal van dat getal. Haal je in deze kolom <b>63</b> of meer, dan krijg je <b>35 bonuspunten</b>.</p>
      <p><b>Combinaties</b>: Drie gelijk en Vier gelijk scoren de som van alle stenen; Full house (drie en twee gelijk) 25; Kleine reeks (vier op een rij) 30; Grote reeks (vijf op een rij) 40; Vijf gelijk 50; Kans is de som van alle stenen. Past een rij niet, dan scoor je 0, en soms is dat juist slim.</p>
      <p><b>Extra vijf gelijk</b>: gooi je opnieuw vijf gelijk nadat je 50 bij Vijf gelijk hebt gescoord, dan krijg je <b>100 bonuspunten</b> (niet als daar een 0 staat). De stenen werken dan als <b>joker</b>: vul de bijbehorende getallenrij als die nog open is; anders een open combinatierij, waarbij Full house en de reeksen hun volle 25, 30 of 40 scoren; zijn die allemaal gebruikt, zet dan een 0 in een open getallenrij.</p>
      <p>Na een worp toont elke open rij wat hij zou opleveren. Druk op Spatie of R om te gooien. Speel alleen voor een hoge score, of tik op <b>Samen spelen</b> voor 2 tot 6 spelers op één toestel.</p>`),
    score: { unit: 'points', better: 'max' },
    daily: true,
    players: { min: 2, max: 6 },
    online: false, // on two devices it is a race with the same rolls, not a shared table
    achievements: [
      { id: 'five', name: T('Five alike', 'Vijf gelijk'), desc: T('Roll five of the same number.', 'Gooi vijf keer hetzelfde getal.'), icon: 'starFill', test: (e) => e.data && e.data.fives > 0 },
      { id: 'bonus', name: T('Top marks', 'Bovenste beste'), desc: T('Earn the bonus for 63 in the numbers column.', 'Verdien de bonus voor 63 in de getallenkolom.'), icon: 'medal', test: (e) => e.mode !== 'local' && e.data && e.data.bonus },
      { id: 'clean', name: T('No blanks', 'Geen nullen'), desc: T('Finish a game without a single 0 on your sheet.', 'Speel een potje uit zonder één 0 op je blad.'), icon: 'check', test: (e) => e.mode !== 'local' && e.data && e.data.zeros === 0 },
      { id: 's250', name: T('High roller', 'Grote gooier'), desc: T('Score 250 points in one game.', 'Scoor 250 punten in één potje.'), icon: 'flame', test: (e) => e.mode !== 'local' && e.score >= 250 },
      { id: 's300', name: T('Dice master', 'Dobbelmeester'), desc: T('Score 300 points in one game.', 'Scoor 300 punten in één potje.'), icon: 'crown', test: (e) => e.mode !== 'local' && e.score >= 300 },
      { id: 'table', name: T('Full table', 'Volle tafel'), desc: T('Play together with 4 or more players.', 'Speel samen met 4 of meer spelers.'), icon: 'users', test: (e) => e.mode === 'local' && e.data && e.data.players >= 4 },
    ],
    css,
    tune: TUNE,

    mount(root, ctx) {
      const { h } = ctx;
      const local = ctx.mode === 'local' && ctx.players && ctx.players.length >= 2;
      const players = local ? ctx.players.slice(0, 6) : [{ name: T('You', 'Jij') }];
      // tune: rolls and turns shape the die table and the save (restart); the bonus and five alike are read where they count
      const ROLLS = ctx.tune('rolls'), ROUNDS = ctx.tune('turns');
      const N = players.length, TURNS = ROUNDS * N;
      const tot = (sh) => totals(sh, ctx.tune('bonusAt'), ctx.tune('bonus'));

      /* ---------- state (resumable in solo and daily) ---------- */
      const saved = !local ? ctx.load() : null;
      // a save from other rolls or turns (the Sandbox) would read the wrong dice: start fresh
      const ok = saved && saved.v === 1 && Array.isArray(saved.sheets) && saved.sheets.length === N && saved.t < TURNS && (saved.rolls ?? 3) === ROLLS && (saved.turns ?? 13) === ROUNDS;
      const st = ok ? saved : { v: 1, seed: ctx.seed, t: 0, roll: 0, dice: [0, 0, 0, 0, 0], held: [false, false, false, false, false], sheets: players.map(() => ({})), fives: 0 };
      if (ROLLS !== 3) st.rolls = ROLLS;
      if (ROUNDS !== 13) st.turns = ROUNDS;
      // all die values up front: index (turn × ROLLS + roll) × DICE + slot
      const table = (() => { const r = App.makeRng(st.seed), out = new Array(TURNS * ROLLS * DICE); for (let i = 0; i < out.length; i++) out[i] = 1 + r.int(6); return out; })();
      const valueAt = (t, roll, s) => table[(t * ROLLS + roll) * DICE + s];
      let busy = false, justFilled = null;
      const cur = () => st.t % N;
      const sheet = () => st.sheets[cur()];
      const save = () => { if (!local) ctx.save(st); };

      /* ---------- view ---------- */
      const bar = ctx.bar([
        { key: 'round', label: T('Round', 'Ronde'), value: '1/' + ROUNDS },
        { key: 'score', label: local ? players[0].name : T('Score', 'Score'), value: 0, hl: true },
      ].concat(local ? [] : [{ key: 'best', label: T('Best', 'Record'), value: App.records(ctx.game.id).get('rec:std', null) ?? '–' }]));
      const chips = local ? h('div', { class: 'dice-five-players' }) : null;
      const msg = h('p', { class: 'g-msg', 'aria-live': 'polite' });
      const dieEls = Array.from({ length: DICE }, (_, s) => {
        const face = h('span', { class: 'dice-five-face' }, Array.from({ length: 9 }, () => h('i')));
        const b = h('button', { class: 'dice-five-die blank', type: 'button', 'aria-pressed': 'false', onclick: () => toggle(s) }, face, h('span', { class: 'dice-five-tag' }, T('Held', 'Vast')));
        b.face = face;
        return b;
      });
      const tray = h('div', { class: 'dice-five-tray' }, dieEls);
      const pipsLeft = h('span', { class: 'dice-five-pips', 'aria-hidden': 'true' }, Array.from({ length: ROLLS }, () => h('i')));
      const rollLabel = h('span');
      const rollBtn = h('button', { class: 'btn primary dice-five-roll', type: 'button', onclick: () => roll() }, rollLabel, pipsLeft);
      const rowEls = {};
      const mini = (v) => h('span', { class: 'dice-five-mini', 'aria-hidden': 'true' }, Array.from({ length: 9 }, (_, i) => h('i', { class: PIPS[v].includes(i) ? 'on' : '' })));
      CATS.forEach((k) => {
        const val = h('b');
        rowEls[k.id] = h('button', { class: 'dice-five-row', type: 'button', dataset: { cat: k.id }, onclick: () => choose(k.id) },
          k.up ? mini(k.up) : null, h('span', { class: 'nm' }, k.name), val);
        rowEls[k.id].val = val;
      });
      const bonusVal = h('b'), meter = h('i'), bonusRow = h('div', { class: 'dice-five-sub' }, h('span', null, T('Bonus at 63', 'Bonus bij 63')), bonusVal);
      const upSum = h('b'), loSum = h('b'), total = h('b'), extraVal = h('b');
      const extraRow = h('div', { class: 'dice-five-sub got', hidden: true }, h('span', null, T('Extra five alike', 'Extra vijf gelijk')), extraVal);
      const sheetEl = h('div', { class: 'dice-five-sheet' },
        h('div', { class: 'dice-five-col' }, h('h3', null, T('Numbers', 'Getallen')), CATS.filter((k) => k.up).map((k) => rowEls[k.id]),
          h('div', { class: 'dice-five-meter' }, meter), bonusRow, h('div', { class: 'dice-five-sub' }, h('span', null, T('Subtotal', 'Subtotaal')), upSum)),
        h('div', { class: 'dice-five-col' }, h('h3', null, T('Combos', 'Combinaties')), CATS.filter((k) => !k.up).map((k) => rowEls[k.id]), extraRow,
          h('div', { class: 'dice-five-sub' }, h('span', null, T('Subtotal', 'Subtotaal')), loSum)));
      const totalEl = h('div', { class: 'dice-five-total' }, h('span', null, local ? '' : T('Total', 'Totaal')), total);
      const wrap = h('div', { class: 'dice-five' }, chips, tray, h('div', { class: 'dice-five-controls' }, rollBtn), msg, sheetEl, totalEl);
      root.append(bar, wrap);

      function drawDie(s, v) {
        const b = dieEls[s];
        b.face.childNodes.forEach((p, i) => p.classList.toggle('on', PIPS[v].includes(i)));
        b.classList.toggle('blank', !v);
      }
      function render() {
        const sh = sheet(), tt = tot(sh), rolled = st.roll > 0, AT = ctx.tune('bonusAt'), FV = ctx.tune('five');
        const pots = {}, jk = rolled ? joker(sh, st.dice) : null;
        CATS.forEach((k) => { if (sh[k.id] == null && rolled && (!jk || jk.rows.includes(k.id))) pots[k.id] = points(k.id, st.dice, FV, !!jk); });
        const best = Math.max(0, ...Object.values(pots));
        CATS.forEach((k) => {
          const el = rowEls[k.id], v = sh[k.id], filled = v != null, pot = pots[k.id], can = pot != null;
          el.className = 'dice-five-row' + (filled ? ' filled' : rolled && can ? ' pot' + (pot ? '' : ' zero') + (pot && pot === best ? ' top' : '') : '') + (justFilled === k.id ? ' just' : '');
          el.disabled = filled || !rolled || !can || busy;
          el.val.replaceChildren(filled ? String(v) : rolled && can ? String(pot) : k.hint ? h('small', null, k.id === 'five' ? String(FV) : k.hint) : '');
          el.setAttribute('aria-label', k.name + ': ' + (filled ? v : rolled && can ? T(pot + ' if you pick this', pot + ' als je deze kiest') : T('open', 'open')));
        });
        meter.style.width = (AT ? Math.min(100, (tt.upper / AT) * 100) : 100) + '%';
        bonusRow.classList.toggle('got', tt.bonus > 0);
        bonusRow.firstChild.textContent = T('Bonus at ' + AT, 'Bonus bij ' + AT);
        bonusVal.textContent = tt.bonus ? '+' + tt.bonus : Math.min(tt.upper, AT) + '/' + AT;
        upSum.textContent = tt.upper + tt.bonus;
        extraRow.hidden = !sh.xb;
        extraVal.textContent = '+' + (sh.xb || 0) * EXTRA;
        loSum.textContent = tt.lower;
        total.textContent = tt.total;
        if (local) totalEl.firstChild.textContent = T(players[cur()].name + "'s total", 'Totaal van ' + players[cur()].name);
        dieEls.forEach((b, s) => {
          drawDie(s, st.dice[s]);
          b.classList.toggle('held', !!st.held[s]);
          b.setAttribute('aria-pressed', String(!!st.held[s]));
          b.setAttribute('aria-label', st.dice[s] ? T('Die ' + (s + 1) + ': ' + st.dice[s] + (st.held[s] ? ', held' : ''), 'Steen ' + (s + 1) + ': ' + st.dice[s] + (st.held[s] ? ', vast' : '')) : T('Die ' + (s + 1), 'Steen ' + (s + 1)));
          b.disabled = !rolled || st.roll >= ROLLS || busy;
        });
        const left = ROLLS - st.roll;
        rollLabel.textContent = st.roll === 0 ? T('Roll', 'Gooi') : left ? T('Roll again', 'Gooi opnieuw') : T('No rolls left', 'Geen worpen meer');
        pipsLeft.childNodes.forEach((p, i) => p.classList.toggle('on', i < left));
        rollBtn.setAttribute('aria-label', rollLabel.textContent + ' · ' + T(left + ' left', 'nog ' + left));
        rollBtn.disabled = !left || busy || st.held.every(Boolean);
        const round = Math.floor(st.t / N) + 1;
        bar.set('round', Math.min(round, ROUNDS) + '/' + ROUNDS);
        if (local) bar.label('score', players[cur()].name);
        bar.set('score', tt.total);
        if (chips) chips.replaceChildren(...players.map((p, i) => h('div', { class: 'dice-five-p' + (i === cur() ? ' on' : ''), style: p.color ? { borderColor: i === cur() ? p.color : '' } : null },
          p.avatar ? App.profile.avatar(p.avatar, 20) : null, h('span', null, p.name), h('b', null, tot(st.sheets[i]).total))));
        msg.replaceChildren(...(st.roll === 0
          ? [local ? h('b', null, players[cur()].name + ': ') : '', T('roll the dice.', 'gooi de stenen.')]
          : left ? [T('Tap dice to hold them, roll again or pick a row.', 'Tik stenen om ze vast te houden, gooi opnieuw of kies een rij.')]
            : [h('b', null, T('Pick a row', 'Kies een rij')), T(' to score.', ' om te scoren.')]));
      }

      /* ---------- actions ---------- */
      function toggle(s) {
        if (busy || st.roll === 0 || st.roll >= ROLLS) return;
        st.held[s] = !st.held[s];
        ctx.sfx.tap();
        save(); render();
      }
      function roll() {
        if (busy || ctx.finished || st.roll >= ROLLS) return;
        if (st.roll === 0) st.held = [false, false, false, false, false];
        if (st.held.every(Boolean)) return;
        const moving = [];
        for (let s = 0; s < DICE; s++) if (!st.held[s]) { st.dice[s] = valueAt(st.t, st.roll, s); moving.push(s); }
        st.roll++;
        if (Math.max(...counts(st.dice)) === 5) st.fives++;
        justFilled = null;
        save();
        busy = true;
        ctx.sfx.tap();
        ctx.vibrate(8);
        render();
        // cosmetic tumble: the faces flick through a few values, then settle on the real one
        moving.forEach((s, k) => {
          const b = dieEls[s], v = st.dice[s];
          b.classList.remove('roll'); void b.offsetWidth; b.classList.add('roll');
          b.face.style.animationDelay = k * 45 + 'ms';
          [1, 2, 3].forEach((step) => ctx.timeout(() => drawDie(s, ((v + step * (s + 2)) % 6) + 1), k * 45 + step * 80));
          ctx.timeout(() => drawDie(s, v), k * 45 + 320);
        });
        ctx.timeout(() => {
          busy = false;
          dieEls.forEach((b) => b.classList.remove('roll'));
          render();
          if (Math.max(...counts(st.dice)) === 5) { ctx.sfx.good(); ctx.toast(T('Five alike!', 'Vijf gelijk!')); }
        }, moving.length * 45 + 480);
      }
      function choose(id) {
        const sh = sheet();
        if (busy || ctx.finished || st.roll === 0 || sh[id] != null) return;
        const jk = joker(sh, st.dice);
        if (jk && !jk.rows.includes(id)) return;
        const pts = points(id, st.dice, ctx.tune('five'), !!jk);
        const before = tot(sh).bonus;
        if (jk && jk.bonus) { sh.xb = (sh.xb || 0) + 1; ctx.toast(T('Extra five alike! +' + EXTRA, 'Extra vijf gelijk! +' + EXTRA)); }
        sh[id] = pts;
        if (!before && tot(sh).bonus) ctx.toast(T('Bonus! +' + tot(sh).bonus, 'Bonus! +' + tot(sh).bonus));
        pts ? ctx.sfx.good() : ctx.sfx.tap();
        st.t++;
        st.roll = 0;
        st.dice = [0, 0, 0, 0, 0];
        st.held = [false, false, false, false, false];
        if (st.t >= TURNS) { render(); return end(); }
        justFilled = local ? null : id;
        save();
        render();
        if (local) ctx.toast(T(players[cur()].name + ', your turn', players[cur()].name + ', jouw beurt'));
      }
      function end() {
        ctx.clearSave();
        const tots = st.sheets.map(tot);
        const zeros = CATS.filter((k) => st.sheets[0][k.id] === 0).length;
        if (!local) {
          const t = tots[0];
          return ctx.finish({
            score: t.total,
            title: T(t.total + ' points', t.total + ' punten'),
            data: { fives: st.fives, bonus: t.bonus > 0, zeros, players: 1 },
            stats: [[T('Numbers', 'Getallen'), t.upper], [T('Bonus', 'Bonus'), t.bonus], [T('Combos', 'Combinaties'), t.lower], [T('Extra five alike', 'Extra vijf gelijk'), (st.sheets[0].xb || 0) * EXTRA], [T('Five alike rolled', 'Vijf gelijk gegooid'), st.fives]],
          });
        }
        const pts = tots.map((t) => t.total);
        const order = players.map((_, i) => i).sort((a, b) => pts[b] - pts[a] || a - b);
        const winner = pts[order[0]] > pts[order[1]] ? order[0] : -1;
        ctx.finish({
          win: true, winner, ranking: order, points: pts,
          title: winner >= 0 ? T(players[winner].name + ' wins', players[winner].name + ' wint') : T('A tie at the top', 'Gelijk aan de top'),
          data: { fives: st.fives, players: N },
          stats: order.map((i) => [players[i].name, pts[i]]),
        });
      }

      ctx.keys((e) => {
        if (/^[1-5]$/.test(e.key)) { e.preventDefault(); toggle(+e.key - 1); }
        else if (e.key === 'r' || e.key === 'R' || (e.key === ' ' && !(e.target instanceof HTMLButtonElement))) { e.preventDefault(); roll(); }
      });
      render();
    },
  });
})(window.App);
