/* Goofspiel (the game of pure strategy) for 2 players. Each player holds the 13 cards of one suit (spades and hearts);
   the 13 diamonds are the prizes. Every round one prize is turned up, both players bid one card in secret, and the
   higher bid wins the prize's value (ace 1 … king 13). A tie: the prize is discarded, or (option) carried over to the
   next round. Bid cards are gone. After 13 rounds the highest total wins.
   Bidding is secret but the engine is turn-based: the player to bid first in a round (it alternates) puts a card face
   down, then the other bids, then both are revealed. A pending bid stays in the hand until the reveal, so the cards
   left in a hand (which are public) never give it away, and the computer never looks at it.
   Cards are numbers 1..13. Moves: { b: value }. setup and apply are pure. */
(function (App) {
  'use strict';
  const T = App.T;
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const RANK_NL = { J: 'B', Q: 'V', K: 'H' };
  const show = (v) => (App.lang === 'nl' && RANK_NL[RANKS[v - 1]]) || RANKS[v - 1];
  const SEAT_SUIT = ['s', 'h'];
  const SUIT_NAME = { s: T('spades', 'schoppen'), h: T('hearts', 'harten'), d: T('diamonds', 'ruiten') };

  /* Sandbox values (tune, docs/game-contract.md). The rules are pure: setup copies them into the state (s.tn). */
  const pct = (v) => Math.round(v * 100) + '%';
  const TUNE = [
    { key: 'cards', name: T('Cards per suit', 'Kaarten per kleur'), desc: T('How many rounds a game has: the ace up to this card.', 'Hoeveel rondes een spel heeft: de aas tot en met deze kaart.'), min: 5, max: 13, step: 1, def: 13, restart: true },
    { key: 'last', name: T('Last prize counts double', 'Laatste prijs telt dubbel'), desc: T('1: the prize of the last round is worth twice its value.', '1: de prijs van de laatste ronde is twee keer zoveel waard.'), min: 0, max: 1, step: 1, def: 0, restart: true },
    { key: 'err', name: T('Computer mistakes', 'Fouten van de computer'), desc: T('How often the computer bids carelessly. Above 100% even the hard computer slips up.', 'Hoe vaak de computer slordig biedt. Boven 100% vergist zelfs de moeilijke computer zich.'), min: 0, max: 3, step: 0.1, def: 1, restart: true, fmt: pct },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));

  /** The value of the prize on the table: the card, plus what was carried over, doubled in the last round (Sandbox). */
  const prizeValue = (s) => (s.prize + s.carry) * (tn(s, 'last') && s.round === s.size - 1 ? 2 : 1);
  const clone = (s) => Object.assign({}, s, { hands: s.hands.map((x) => x.slice()), bids: s.bids.slice(), tot: s.tot.slice(), hist: s.hist.slice() });

  /* ---------- the computer ---------- */
  /** A plain bidding habit: bid the card that ranks among your cards as the prize ranks among the prizes left, now and
      then one step off. Used by the easy and normal computer, and as the model of both players in the hard one. */
  function habit(cards, prizes, val, rng, noise) {
    const my = cards.slice().sort((a, b) => a - b);
    let i = Math.min(my.length - 1, prizes.filter((p) => p < val).length);
    if (noise && rng.chance(noise)) i = Math.max(0, Math.min(my.length - 1, i + (rng.chance(0.5) ? 1 : -1)));
    return my[i];
  }
  /** The hard computer: try every card, and play the rest of the game out many times with both players on the habit
      above (the prizes to come in a random order, since nobody knows it). Pick the card that wins most often. */
  function think(s, me, rng) {
    const op = 1 - me, cand = s.hands[me].slice().sort((a, b) => a - b);
    const future = s.prizes.slice(s.round + 1);
    const lastDouble = !!tn(s, 'last');
    const N = 40;
    let best = cand[0], bv = -Infinity;
    for (const b of cand) {
      let sum = 0;
      for (let k = 0; k < N; k++) {
        const mine = s.hands[me].filter((x) => x !== b), theirs = s.hands[op].slice();
        const tot = s.tot.slice();
        let carry = s.carry, prize = s.prize, round = s.round, bid = b;
        const order = rng.shuffle(future.slice());
        let left = [prize].concat(order);
        for (;;) {
          const val = (prize + carry) * (lastDouble && round === s.size - 1 ? 2 : 1);
          const x = habit(theirs, left, val, rng, 0.45);
          theirs.splice(theirs.indexOf(x), 1);
          if (bid > x) { tot[me] += val; carry = 0; } else if (x > bid) { tot[op] += val; carry = 0; } else carry = s.rule === 'carry' ? prize + carry : 0;
          round++;
          if (!order.length) break;
          prize = order.shift();
          left = [prize].concat(order);
          const v2 = (prize + carry) * (lastDouble && round === s.size - 1 ? 2 : 1);
          bid = habit(mine, left, v2, rng, 0.3);
          mine.splice(mine.indexOf(bid), 1);
        }
        const d = tot[me] - tot[op];
        sum += (d > 0 ? 1 : d < 0 ? 0 : 0.5) + d * 0.01;
      }
      if (sum > bv) { bv = sum; best = b; }
    }
    return best;
  }

  const rules = {
    setup(rng, options, n) {
      const tune = tuneOf(options);
      const size = Math.max(5, Math.min(13, Math.round(tune.cards)));
      const all = Array.from({ length: size }, (_, i) => i + 1);
      const prizes = rng.shuffle(all.slice());
      return {
        n: 2, size, rule: options && options.ties === 'carry' ? 'carry' : 'discard',
        hands: [all.slice(), all.slice()], prizes, round: 0, prize: prizes[0], carry: 0,
        bids: [null, null], turn: 0, tot: [0, 0], hist: [], last: null, tn: tune,
      };
    },
    moves(s) {
      if (rules.result(s)) return [];
      return s.hands[s.turn].map((b) => ({ b }));
    },
    apply(s0, m) {
      const s = clone(s0), p = s.turn, first = s.round % 2;
      s.bids[p] = m.b;
      if (p === first) { s.turn = 1 - p; return s; }
      // both have bid: reveal
      const val = prizeValue(s), b = s.bids.slice();
      s.hands = s.hands.map((x, i) => x.filter((c) => c !== b[i]));
      const w = b[0] > b[1] ? 0 : b[1] > b[0] ? 1 : -1;
      if (w >= 0) { s.tot[w] += val; s.carry = 0; } else s.carry = s.rule === 'carry' ? s.prize + s.carry : 0;
      s.last = { p: s.prize, val, b, w, carried: w < 0 && s.rule === 'carry' };
      s.hist.push(s.last);
      s.round++;
      s.bids = [null, null];
      if (s.round < s.size) { s.prize = s.prizes[s.round]; s.turn = s.round % 2; } else s.prize = 0;
      return s;
    },
    result(s) {
      if (s.round < s.size) return null;
      return { winner: s.tot[0] > s.tot[1] ? 0 : s.tot[1] > s.tot[0] ? 1 : -1 };
    },
    score: (s, i) => s.tot[i],
    /** Against the computer: a win scores 100 plus the margin; a loss or a draw scores your prize points (always below
        100, since the prizes add up to 91). */
    points(s, seat) {
      const r = rules.result(s);
      if (r && r.winner === seat) return 100 + s.tot[seat] - s.tot[1 - seat];
      return s.tot[seat];
    },
    ai(s, level, rng) {
      if (rules.result(s)) return null;
      const me = s.turn, cards = s.hands[me];
      if (cards.length === 1) return { b: cards[0] };
      const e = tn(s, 'err');
      if (e > 1 && rng.chance((e - 1) / 4)) return { b: rng.pick(cards) };
      const left = [s.prize].concat(s.prizes.slice(s.round + 1));
      if (level === 0) return { b: rng.chance(Math.min(1, 0.45 * e)) ? rng.pick(cards) : habit(cards, left, prizeValue(s), rng, Math.min(1, 0.6 * e)) };
      if (level === 1 || (e > 0 && rng.chance(Math.min(1, 0.06 * e)))) return { b: habit(cards, left, prizeValue(s), rng, Math.min(1, 0.3 * e)) };
      return { b: think(s, me, rng) };
    },
  };
  rules.habit = habit; // for tests

  /* ---------- facts for achievements ---------- */
  let final = null;
  function collect(ctx, fin) {
    if (!fin) return {};
    const { s, info } = fin, r = info.result || {};
    const humans = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0);
    const vsAI = info.players.some((p) => p.ai);
    if (humans.length !== 1) return { vsAI };
    const me = humans[0];
    const d = { vsAI, won: r.winner === me, margin: s.tot[me] - s.tot[1 - me],
      bargain: s.hist.some((x) => x.p === 13 && x.w === me && x.b[me] <= 7), prizes: s.hist.filter((x) => x.w === me).length };
    if (vsAI) ctx.setStat('streak', d.won ? ctx.stat('streak', 0) + 1 : 0);
    return d;
  }

  /* ---------- card drawings ---------- */
  const SUIT_SVG = {
    h: '<path d="M12 21C5 15.6 2.5 12.2 2.5 8.6 2.5 5.7 4.7 3.5 7.4 3.5c1.9 0 3.6 1 4.6 2.7 1-1.7 2.7-2.7 4.6-2.7 2.7 0 4.9 2.2 4.9 5.1 0 3.6-2.5 7-9.5 12.4z"/>',
    d: '<path d="M12 1.8l7.6 10.2L12 22.2 4.4 12z"/>',
    s: '<path d="M12 2C9 6 3 9.5 3 14c0 2.7 2 4.6 4.5 4.6 1.6 0 3-.8 3.7-2L10 21.5h4l-1.2-4.9c.7 1.2 2.1 2 3.7 2 2.5 0 4.5-1.9 4.5-4.6C21 9.5 15 6 12 2z"/>',
  };
  const suitSvg = (su, cls) => '<svg class="' + (cls || 'su') + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + SUIT_SVG[su] + '</svg>';
  const ONE = [T('ace', 'aas'), T('two', 'twee'), T('three', 'drie'), T('four', 'vier'), T('five', 'vijf'), T('six', 'zes'), T('seven', 'zeven'), T('eight', 'acht'), T('nine', 'negen'), T('ten', 'tien'), T('jack', 'boer'), T('queen', 'vrouw'), T('king', 'heer')];
  const cardName = (v, su) => T(ONE[v - 1] + ' of ' + SUIT_NAME[su], SUIT_NAME[su] + ' ' + ONE[v - 1]);

  const game = App.registerBoardGame({
    undo: false,
    replay: false,
    id: 'goofspiel',
    name: T('Goofspiel', 'Goofspiel'),
    cat: 'cards',
    by: 'IAMichan', // your GitHub username (or a list): shown in the credits and the changelog
    added: '2026-12-16', // the day the game was added
    desc: T('Bid in secret for the prize cards: no luck in your hand, only nerve and a sharp mind.', 'Bied in het geheim op de prijskaarten: geen geluk in je hand, alleen lef en een scherp hoofd.'),
    tags: 'kaarten bieden goofspiel game of pure strategy gops veiling cards bidding',
    icon: '<rect x="8" y="3" width="8" height="11" rx="1.5"/><path d="M12 6.2l2 2.6-2 2.6-2-2.6z"/><rect x="3" y="13" width="7" height="8" rx="1.4"/><rect x="14" y="13" width="7" height="8" rx="1.4"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#2E9C9A" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="41" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<g transform="rotate(-16 12 34)"><rect x="5" y="20" width="13" height="18" rx="2.2" fill="#22324F" stroke="#231F2A" stroke-width="2"/><rect x="7.4" y="22.4" width="8.2" height="13.2" rx="1" fill="none" stroke="#FBF6EA" stroke-width="1.1"/></g>' +
      '<g transform="rotate(16 36 34)"><rect x="30" y="20" width="13" height="18" rx="2.2" fill="#B83A33" stroke="#231F2A" stroke-width="2"/><rect x="32.4" y="22.4" width="8.2" height="13.2" rx="1" fill="none" stroke="#FBF6EA" stroke-width="1.1"/></g>' +
      '<rect x="14" y="10" width="20" height="28" rx="3" fill="#C9BFA8" stroke="#231F2A" stroke-width="2"/><rect x="14" y="7" width="20" height="28" rx="3" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M24 12.5l6 8.5-6 8.5-6-8.5z" fill="#D6453D" stroke="#231F2A" stroke-width="1.6" stroke-linejoin="round"/><path d="M24 15.5l-3.6 5" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".8"/>' +
      '<path d="M17 10h5" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>',
    help: T(
      '<p>Win the most prize points. You hold the 13 cards of one suit (ace 1 up to king 13), and so does your opponent. The 13 diamonds are the <b>prizes</b>.</p>'
      + '<p>Every round one prize card is turned up. Both players <b>bid one card in secret</b>; then both bids are shown. The higher bid wins the prize and its value in points. A bid card is gone, whoever wins.</p>'
      + '<p>Equal bids: nobody gets the prize, it is discarded. After 13 rounds the highest total wins.</p>'
      + '<p><b>Tips</b>: there is no luck in your hand, only in the order of the prizes. Do not waste a king on a small prize, and let a prize go now and then to win two others cheaply. Keep an eye on the cards your opponent still has.</p>'
      + '<h3>Variants</h3><ul><li><b>Ties carry over</b>: after equal bids the prize stays on the table and goes on top of the next prize.</li></ul>'
      + '<p>Playing together on one device, hand the device over when it says so, so the other does not see your bid.</p>',
      '<p>Win de meeste prijspunten. Je hebt de 13 kaarten van één kleur (aas 1 tot en met heer 13), en je tegenstander ook. De 13 ruiten zijn de <b>prijzen</b>.</p>'
      + '<p>Elke ronde wordt er één prijskaart omgedraaid. Beide spelers <b>bieden in het geheim één kaart</b>; daarna worden beide biedingen getoond. Het hoogste bod wint de prijs en de waarde ervan in punten. Een gebode kaart is weg, wie er ook wint.</p>'
      + '<p>Gelijke biedingen: niemand krijgt de prijs, die gaat weg. Na 13 rondes wint wie de meeste punten heeft.</p>'
      + '<p><b>Tips</b>: in je hand zit geen geluk, alleen in de volgorde van de prijzen. Verspil geen heer aan een kleine prijs, en laat af en toe een prijs lopen om er twee andere goedkoop te winnen. Let op de kaarten die je tegenstander nog heeft.</p>'
      + '<h3>Varianten</h3><ul><li><b>Gelijk schuift door</b>: na gelijke biedingen blijft de prijs liggen en komt hij bij de volgende prijs.</li></ul>'
      + '<p>Samen op één toestel geef je het toestel door als dat gevraagd wordt, zodat de ander je bod niet ziet.</p>'),
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Move between cards and buttons', 'Tussen kaarten en knoppen bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a card', 'Tik op een kaart'), do: T('Choose your bid', 'Je bod kiezen') },
      { keys: 'B', pad: 'X', touch: T('Tap Bid', 'Tik op Bieden'), do: T('Bid the chosen card', 'De gekozen kaart bieden') },
      { keys: 'Enter', pad: 'A', touch: T('Tap Show my cards', 'Tik op Toon mijn kaarten'), do: T('Show your cards on a shared device', 'Je kaarten tonen op een gedeeld toestel') },
    ],
    players: { min: 2, max: 2 },
    options: [
      { key: 'ties', label: T('Equal bids', 'Gelijk bod'), choices: [['discard', T('Prize discarded', 'Prijs weg')], ['carry', T('Prize carries over', 'Prijs schuift door')]], def: 'discard' },
    ],
    tune: TUNE,
    score: { unit: 'points', better: 'max' },
    daily: true,
    achievements: [
      { id: 'landslide', name: T('Landslide', 'Verpletterend'), desc: T('Win by 30 points or more.', 'Win met 30 punten of meer verschil.'), icon: 'crown', test: (e) => !!(e.data && e.data.won && e.data.margin >= 30) },
      { id: 'bargain', name: T('Bargain', 'Koopje'), desc: T('Win the king of diamonds with a bid of 7 or less.', 'Win de ruitenheer met een bod van 7 of lager.'), icon: 'starFill', test: (e) => !!(e.data && e.data.bargain) },
      { id: 'collector', name: T('Collector', 'Verzamelaar'), desc: T('Win 9 or more of the 13 prizes.', 'Win 9 of meer van de 13 prijzen.'), icon: 'medal', test: (e) => !!(e.data && e.data.prizes >= 9) },
      { id: 'streak', name: T('Pure strategy', 'Pure strategie'), desc: T('Beat the computer three times in a row.', 'Win drie keer op rij van de computer.'), icon: 'trophy', test: () => App.records('goofspiel').get('stat:streak', 0) >= 3 },
    ],
    rules,
    css: `
    .gs { width: 100%; max-width: 760px; display: flex; flex-direction: column; align-items: center; gap: 12px; position: relative; }
    .gs-row { display: flex; flex-wrap: wrap; gap: 4px; justify-content: center; align-items: center; max-width: 560px; }
    .gs-last { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px; font-size: 13px; color: var(--muted); max-width: 560px; }
    .gs-last[hidden] { display: none; }
    .gs-last > small { font-size: 12.5px; }
    .gs-vs { display: inline-flex; align-items: center; gap: 3px; color: var(--ink); font-weight: 600; white-space: nowrap; }
    .gs-row > small { width: 100%; text-align: center; color: var(--muted); font-size: 12.5px; }
    .gs-table { width: 100%; max-width: 560px; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; justify-items: center; gap: 10px; padding: 16px 12px; border-radius: 22px; min-height: 170px;
      background: radial-gradient(ellipse at 50% 40%, rgba(255,255,255,.08), transparent 70%), var(--p-felt);
      border: 9px solid var(--p-wood-d); box-shadow: 0 0 0 2px var(--ill-ink), inset 0 0 0 2px var(--ill-ink), inset 0 4px 0 2px rgba(0,0,0,.18), 0 6px 0 2px var(--ill-shadow); }
    .gs-spot { display: flex; flex-direction: column; align-items: center; gap: 6px; min-width: 0; }
    .gs-spot small { color: var(--p-paper); font-size: 12px; font-weight: 650; text-align: center; max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .gs-prize .gs-card { width: 76px; height: 108px; }
    .gs-prize .gs-card .pip b { font-size: 34px; }
    .gs-prize .gs-card.in { animation: gs-in .4s var(--ease) both; }
    .gs-tag { display: inline-flex; align-items: center; gap: 4px; min-height: 24px; padding: 2px 10px; border-radius: 99px; background: var(--p-yellow); border: 2px solid var(--ill-ink); box-shadow: 0 2px 0 rgba(0,0,0,.25); font-size: 12.5px; font-weight: 700; color: var(--ill-ink); white-space: nowrap; }
    .gs-tag.plain { background: var(--p-paper); }
    .gs-card { width: 56px; height: 80px; border-radius: 8px; background: var(--p-paper); border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(35,31,42,.28); color: var(--ill-ink); position: relative; flex: none; padding: 0; font: inherit; user-select: none; }
    .gs-card.red { color: var(--p-red); }
    .gs-card .tl { position: absolute; top: 4px; left: 4px; display: flex; flex-direction: column; align-items: center; line-height: 1; font-weight: 800; font-size: 15px; letter-spacing: -.05em; }
    .gs-card .su { width: 11px; height: 11px; margin-top: 2px; }
    .gs-card .pip { position: absolute; inset: 0; display: grid; place-items: center; padding-top: 6px; }
    .gs-card .pip b { font-size: 26px; font-weight: 850; }
    .gs-card.back { background-color: var(--p-blue); background-image: radial-gradient(circle at 50% 50%, var(--p-yellow) 0 6px, var(--ill-ink) 6.5px 8px, transparent 8.5px), repeating-linear-gradient(45deg, rgba(246,235,211,.35) 0 1.5px, transparent 1.5px 7px);
      box-shadow: inset 0 0 0 3px var(--p-paper), inset 0 0 0 4.5px var(--ill-ink), 0 3px 0 rgba(35,31,42,.28); }
    .gs-card.back.in { animation: gs-in .35s var(--ease) both; }
    .gs-card.empty { background: transparent; border: 2px dashed rgba(255,255,255,.4); box-shadow: none; }
    .gs-card.old { opacity: .78; }
    .gs-card.flip { animation: gs-flip .5s var(--ease) both; }
    .gs-card.won { box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink), 0 3px 0 rgba(35,31,42,.28); }
    .gs-mini { min-width: 26px; height: 30px; padding: 0 3px; border-radius: 5px; background: var(--p-paper); border: 1.5px solid var(--ill-ink); color: var(--ill-ink); display: inline-flex; align-items: center; justify-content: center; gap: 1px; font-weight: 800; font-size: 13px; letter-spacing: -.04em; }
    .gs-mini.red { color: var(--p-red); }
    .gs-mini .su { width: 9px; height: 9px; }
    .gs-mini.gone { opacity: .32; text-decoration: line-through; }
    .gs-hand { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; width: 100%; max-width: 640px; padding: 12px 4px 4px; min-height: 100px; }
    .gs-hand button.gs-card { cursor: pointer; transition: transform .15s var(--ease), box-shadow .15s; }
    @media (hover: hover) { .gs-hand button.gs-card:hover { transform: translateY(-4px); } }
    .gs-hand .gs-card[aria-pressed="true"] { transform: translateY(-12px); box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink), 0 6px 0 3px rgba(35,31,42,.22); }
    .gs-hand.wait .gs-card { filter: saturate(.75) brightness(.95); }
    .gs-actions { display: flex; gap: 8px; justify-content: center; min-height: 40px; }
    .gs-note { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; max-width: 520px; }
    .gs-note b { color: var(--ink); }
    .gs-cover { width: 100%; max-width: 420px; padding: 22px; border-radius: 18px; border: 1px dashed var(--line-2); display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
    .gs-cover .av { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; font-size: 26px; background: color-mix(in srgb, var(--pc) 18%, var(--surface-2)); box-shadow: 0 0 0 3px var(--pc); }
    .gs-cover h3 { margin: 4px 0 0; font-size: 18px; }
    .gs-cover p { margin: 0; color: var(--muted); font-size: 13.5px; }
    @keyframes gs-in { from { transform: translateY(-26px) scale(.9); opacity: 0; } }
    @keyframes gs-flip { from { transform: rotateY(90deg); } }
    @media (max-width: 420px) {
      .gs-table { gap: 6px; padding: 12px 6px; border-width: 7px; }
      .gs-card { width: 46px; height: 66px; }
      .gs-card .pip b { font-size: 21px; }
      .gs-card .tl { font-size: 13px; }
      .gs-prize .gs-card { width: 64px; height: 92px; }
      .gs-hand { gap: 5px; }
      .gs-mini { min-width: 22px; height: 26px; font-size: 12px; }
    }
    @media (prefers-reduced-motion: reduce) { .gs-card.in, .gs-card.flip, .gs-card.back.in, .gs-prize .gs-card.in { animation: none; } }
    `,

    view: {
      mount(el, api) {
        const { h } = api.ctx;
        final = null;
        const wrap = h('div', { class: 'gs' });
        const theirsEl = h('div', { class: 'gs-row', 'aria-label': T('Opponent\'s cards', 'Kaarten van de tegenstander') });
        const table = h('div', { class: 'gs-table', role: 'group', 'aria-label': T('Table', 'Tafel') });
        const prizesEl = h('div', { class: 'gs-row', 'aria-label': T('Prizes', 'Prijzen') });
        const lastEl = h('div', { class: 'gs-last' });
        const note = h('div', { class: 'gs-note', 'aria-live': 'polite' });
        const handEl = h('div', { class: 'gs-hand', 'aria-label': T('Your cards', 'Jouw kaarten') });
        const actions = h('div', { class: 'gs-actions' });
        wrap.append(theirsEl, table, lastEl, prizesEl, note, handEl, actions);
        el.appendChild(wrap);

        let viewer = null, coverFor = null, coverTimer = null, prevS = null, lastInfo = null, picked = null, pickKey = '', canActNow = false;
        const name = (i) => lastInfo.players[i].name;

        function face(v, su, tag) {
          return h(tag || 'div', { class: 'gs-card' + (su === 'h' || su === 'd' ? ' red' : ''), 'aria-label': cardName(v, su) },
            h('span', { class: 'tl', html: show(v) + suitSvg(su) }),
            h('span', { class: 'pip', html: '<b>' + show(v) + '</b>' }));
        }
        const mini = (v, su, gone) => h('span', { class: 'gs-mini' + (su !== 's' ? ' red' : '') + (gone ? ' gone' : ''), 'aria-label': cardName(v, su) + (gone ? T(' (gone)', ' (weg)') : ''), html: show(v) + suitSvg(su) });
        const seatFixed = (info) => {
          if (info.localSeat != null) return info.localSeat;
          const humans = info.players.map((p, i) => (p.ai ? -1 : i)).filter((i) => i >= 0);
          return humans.length === 1 ? humans[0] : null;
        };
        const canAct = () => canActNow && api.myTurn();

        function lastText(s) {
          const L = s.last;
          if (!L) return '';
          if (L.w < 0) return L.carried ? T('Equal bids: the prize carries over.', 'Gelijk bod: de prijs schuift door.') : T('Equal bids: the prize is discarded.', 'Gelijk bod: de prijs gaat weg.');
          return T(name(L.w) + ' wins ' + L.val + (L.val === 1 ? ' point.' : ' points.'), name(L.w) + ' wint ' + L.val + (L.val === 1 ? ' punt.' : ' punten.'));
        }

        function drawTable(s, seat, over) {
          const me = seat == null ? 0 : seat, op = 1 - me;
          const fresh = prevS && prevS !== s && prevS.round !== s.round;
          const L = s.last, start = s.bids[0] == null && s.bids[1] == null;
          const spot = (p) => {
            let card;
            if (s.bids[p] != null) { card = h('div', { class: 'gs-card back' + (prevS && prevS.bids[p] == null ? ' in' : ''), 'aria-label': T('A card face down', 'Een dichte kaart') }); }
            else if (L && (start || over)) { card = face(L.b[p], SEAT_SUIT[p]); card.classList.add(fresh ? 'flip' : 'old'); if (L.w === p) card.classList.add('won'); }
            else card = h('div', { class: 'gs-card empty', 'aria-hidden': 'true' });
            const label = s.bids[p] != null ? T(name(p) + ' has bid', name(p) + ' heeft geboden') : name(p);
            return h('div', { class: 'gs-spot' }, card, h('small', null, label));
          };
          const prize = h('div', { class: 'gs-spot gs-prize' });
          if (!over && s.prize) {
            const pc = face(s.prize, 'd');
            if (fresh || !prevS) pc.classList.add('in');
            prize.append(pc, h('span', { class: 'gs-tag' }, T('Worth ', 'Waarde ') + prizeValue(s)));
            if (s.carry) prize.append(h('span', { class: 'gs-tag plain' }, T('+' + s.carry + ' carried over', '+' + s.carry + ' doorgeschoven')));
          } else if (L) prize.append(face(L.p, 'd'), h('span', { class: 'gs-tag plain' }, T('Last prize', 'Laatste prijs')));
          table.replaceChildren(spot(op), prize, spot(me));
          // public information: the cards the opponent still has, and the prizes still to come
          const all = Array.from({ length: s.size }, (_, i) => i + 1);
          theirsEl.replaceChildren(h('small', null, T(name(op) + ' still has', name(op) + ' heeft nog')), ...all.map((v) => mini(v, SEAT_SUIT[op], !s.hands[op].includes(v))));
          const left = new Set(s.prizes.slice(s.round + 1));
          prizesEl.replaceChildren(h('small', null, T('Prizes to come', 'Prijzen die nog komen')), ...all.map((v) => mini(v, 'd', !left.has(v))));
          // the last reveal stays in view, also when the next bid is already down
          if (L) {
            const res = L.w < 0 ? (L.carried ? T('carried over', 'schuift door') : T('discarded', 'weg')) : name(L.w) + ' +' + L.val;
            lastEl.replaceChildren(h('small', null, T('Last round', 'Vorige ronde')), mini(L.p, 'd'), h('span', { class: 'gs-vs' }, name(op) + ' ', mini(L.b[op], SEAT_SUIT[op]), ' · ', name(me) + ' ', mini(L.b[me], SEAT_SUIT[me])),
              h('span', { class: 'gs-tag' + (L.w < 0 ? ' plain' : '') }, res));
            lastEl.hidden = false;
          } else lastEl.hidden = true;
        }

        function cover(s, info) {
          const p = info.players[s.turn];
          handEl.className = 'gs-hand';
          handEl.replaceChildren(h('div', { class: 'gs-cover', style: { '--pc': p.color } },
            h('div', { class: 'av' }, App.profile.art(p.avatar) || p.name.charAt(0)),
            h('h3', null, T('Hand the device to ', 'Geef het toestel aan ') + p.name),
            h('p', null, T('Only ' + p.name + ' may look now.', 'Alleen ' + p.name + ' mag nu kijken.')),
            h('button', { class: 'btn primary', onclick: () => { viewer = s.turn; coverFor = null; draw(); } }, T('Show my cards', 'Toon mijn kaarten'))));
          actions.replaceChildren();
        }

        function draw() {
          const s = api.state, info = lastInfo;
          if (!info) return;
          const over = !!info.result;
          const last = lastText(s);
          let seat = seatFixed(info);
          if (seat == null) {
            if (!over && viewer !== s.turn) {
              if (coverFor !== s.turn) {
                clearTimeout(coverTimer);
                coverFor = s.turn;
                coverTimer = viewer == null ? null : setTimeout(() => { coverTimer = null; viewer = null; draw(); }, 1100);
              }
              if (!coverTimer || viewer == null) { canActNow = false; drawTable(s, s.turn, over); note.textContent = last; return cover(s, info); }
            }
            seat = viewer == null ? s.turn : viewer;
          }
          drawTable(s, seat, over);
          canActNow = !!info.myTurn && seat === s.turn && !over;
          const key = s.round + ':' + seat;
          if (key !== pickKey) { pickKey = key; picked = null; }
          const hand = s.hands[seat].slice().sort((a, b) => a - b);
          const su = SEAT_SUIT[seat];
          handEl.className = 'gs-hand' + (canActNow ? '' : ' wait');
          const mine = s.bids[seat];
          handEl.replaceChildren(...hand.map((v) => {
            if (!canActNow) { const e = face(v, su); if (mine === v) e.style.outline = '3px dashed var(--ink)'; return e; }
            const e = face(v, su, 'button');
            e.type = 'button';
            e.setAttribute('aria-pressed', String(picked === v));
            e.onclick = () => {
              if (picked === v) return bid();
              picked = v; api.ctx.sfx.tap(); draw();
              const again = [...handEl.children].find((x) => x.getAttribute('aria-pressed') === 'true');
              if (again) again.focus();
            };
            return e;
          }));
          actions.replaceChildren(...(canActNow ? [h('button', { class: 'btn primary gs-bid', type: 'button', disabled: picked == null, onclick: bid }, picked == null ? T('Choose a card', 'Kies een kaart') : T('Bid ', 'Bied ') + show(picked))] : []));
          if (over) {
            const r = info.result;
            note.replaceChildren(last + ' ', h('b', null, r.winner < 0 ? T('A draw: ' + s.tot[0] + ' each.', 'Gelijkspel: ' + s.tot[0] + ' elk.') : T(name(r.winner) + ' wins ' + s.tot[r.winner] + ' to ' + s.tot[1 - r.winner] + '.', name(r.winner) + ' wint met ' + s.tot[r.winner] + ' tegen ' + s.tot[1 - r.winner] + '.')));
          } else if (canActNow) {
            const other = s.bids[1 - seat] != null;
            note.replaceChildren(last ? last + ' ' : '', h('b', null, other ? T(name(1 - seat) + ' has bid. Your bid?', name(1 - seat) + ' heeft geboden. Wat bied jij?') : T('Choose a card to bid for the prize.', 'Kies een kaart om op de prijs te bieden.')));
          } else if (mine != null) note.replaceChildren(last ? last + ' ' : '', T('You bid ' + show(mine) + '. ', 'Jij biedt ' + show(mine) + '. '), h('b', null, name(s.turn)), T(' is bidding…', ' biedt…'));
          else note.replaceChildren(last ? last + ' ' : '', h('b', null, name(s.turn)), T(' is bidding…', ' biedt…'));
        }
        function bid() {
          if (picked == null || !canAct()) return;
          const v = picked;
          picked = null;
          api.move({ b: v });
        }
        api.ctx.keys((e) => {
          if (!canAct()) return;
          if (e.key.toLowerCase() === 'b' && picked != null) { e.preventDefault(); bid(); }
        });
        api.ctx.cleanup(() => clearTimeout(coverTimer));

        return {
          render(s, info) {
            lastInfo = info;
            if (info.over) final = { s, info };
            if (prevS && prevS !== s && prevS.round !== s.round && s.last) {
              const me = seatFixed(info);
              if (me != null && s.last.w === me) api.ctx.sfx.good();
              else if (me != null && s.last.w === 1 - me) api.ctx.sfx.bad();
            }
            draw();
            prevS = s;
          },
        };
      },
    },
  });

  const mount0 = game.mount;
  game.mount = function (root, ctx) {
    const c = Object.create(ctx);
    c.finish = (o) => ctx.finish(Object.assign({}, o, { data: Object.assign({}, o.data, collect(ctx, final)) }));
    return mount0.call(this, root, c);
  };
})(window.App);
