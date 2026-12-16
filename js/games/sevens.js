/* Sevens (Zevenen, also known as card dominoes or Fan Tan): the whole deck is dealt; whoever holds the 7 of hearts opens.
   Each suit is a row that starts with its 7 and grows one card at a time, down to the ace and up to the king. On your
   turn you must play a card that fits (another 7, or the card just below or just above a row); if none fits, you pass.
   The first to empty their hand wins. Variant: every pass costs a chip into the pot, and the winner takes the pot plus
   a chip for every card the others still hold.
   Cards are strings: rank + suit ('7h', '10s', 'Qd'); suits s h d c, ranks A 2-10 J Q K (shown as B V H in Dutch).
   Moves: { c: card } or { pass: 1 }. setup and apply are pure. */
(function (App) {
  'use strict';
  const T = App.T;
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const SUITS = ['s', 'h', 'd', 'c'];
  const RANK_NL = { J: 'B', Q: 'V', K: 'H' };
  const ONE = [T('ace', 'aas'), T('two', 'twee'), T('three', 'drie'), T('four', 'vier'), T('five', 'vijf'), T('six', 'zes'), T('seven', 'zeven'), T('eight', 'acht'), T('nine', 'negen'), T('ten', 'tien'), T('jack', 'boer'), T('queen', 'vrouw'), T('king', 'heer')];
  const SUIT_NAME = { s: T('spades', 'schoppen'), h: T('hearts', 'harten'), d: T('diamonds', 'ruiten'), c: T('clubs', 'klaveren') };
  const rk = (c) => RANKS.indexOf(c.slice(0, -1));
  const suit = (c) => c.slice(-1);
  const isRed = (c) => suit(c) === 'h' || suit(c) === 'd';
  const showRank = (i) => (App.lang === 'nl' && RANK_NL[RANKS[i]]) || RANKS[i];
  const cardName = (c) => T(ONE[rk(c)] + ' of ' + SUIT_NAME[suit(c)], SUIT_NAME[suit(c)] + ' ' + ONE[rk(c)]);
  const START = '7h';

  /* Sandbox values (tune, docs/game-contract.md). The rules are pure: setup copies them into the state (s.tn); a state
     without them plays with the defaults. */
  const pct = (v) => Math.round(v * 100) + '%';
  const TUNE = [
    { key: 'pen', name: T('Chips per pass', 'Fiches per keer passen'), desc: T('With chips: how many chips a pass costs.', 'Met fiches: hoeveel fiches passen kost.'), min: 1, max: 3, step: 1, def: 1, restart: true },
    { key: 'free', name: T('Pass at will', 'Vrij passen'), desc: T('1: you may also pass when you could play, to keep a card back.', '1: je mag ook passen als je wel kunt, om een kaart vast te houden.'), min: 0, max: 1, step: 1, def: 0, restart: true },
    { key: 'ace', name: T('Aces high', 'Azen hoog'), desc: T('1: the ace comes after the king instead of below the two.', '1: de aas komt na de heer in plaats van onder de twee.'), min: 0, max: 1, step: 1, def: 0, restart: true },
    { key: 'err', name: T('Computer mistakes', 'Fouten van de computer'), desc: T('How often the computer plays carelessly. Above 100% even the hard computer slips up.', 'Hoe vaak de computer slordig speelt. Boven 100% vergist zelfs de moeilijke computer zich.'), min: 0, max: 3, step: 0.1, def: 1, restart: true, fmt: pct },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));
  const MAX_TURNS = 600; // a safety net for 'pass at will': after this many turns the fewest cards win

  /* Positions in a row: 0..12 from the low end. With aces low that is A 2 … K, with aces high 2 3 … K A. */
  const pos = (c, high) => (high ? (rk(c) + 12) % 13 : rk(c));
  const atPos = (p, su, high) => RANKS[high ? (p + 1) % 13 : p] + su;
  const sevenPos = (high) => (high ? 5 : 6);

  /** The cards that fit on the table now. */
  function fits(s) {
    const high = !!tn(s, 'ace'), out = [];
    if (!s.rows.h) return [START];
    for (const su of SUITS) {
      const r = s.rows[su];
      if (!r) { out.push('7' + su); continue; }
      if (r[0] > 0) out.push(atPos(r[0] - 1, su, high));
      if (r[1] < 12) out.push(atPos(r[1] + 1, su, high));
    }
    return out;
  }
  const clone = (s) => Object.assign({}, s, { hands: s.hands.map((x) => x.slice()), rows: Object.assign({}, s.rows), passes: s.passes.slice(), chips: s.chips.slice() });

  /* ---------- the computer ---------- */
  /** How good it is to play card c now: playing a card opens the way to the cards beyond it. Good when those are your
      own (you can follow), bad when the others hold them (you let them off the hook). End cards give nothing away. */
  function worth(s, me, c, level) {
    const high = !!tn(s, 'ace'), su = suit(c), p = pos(c, high), sp = sevenPos(high);
    const mine = new Set(s.hands[me]);
    const danger = s.hands.some((x, i) => i !== me && x.length && x.length <= 3);
    const harm = danger ? 1.6 : 1;
    const dirs = p === sp ? [-1, 1] : p < sp ? [-1] : [1];
    let v = 0;
    for (const d of dirs) {
      let k = 0;
      for (let q = p + d; q >= 0 && q <= 12; q += d, k++) {
        const w = 1 / (1 + 0.45 * k);
        v += mine.has(atPos(q, su, high)) ? 1.15 * w : -1 * harm * w;
      }
      if (p + d < 0 || p + d > 12) v += 0.6; // an end card: free to play
    }
    if (level === 2) {
      // keep options open: how many cards you could play after this one
      const after = clone(s);
      after.hands[me] = after.hands[me].filter((x) => x !== c);
      after.rows[su] = s.rows[su] ? [Math.min(s.rows[su][0], p), Math.max(s.rows[su][1], p)] : [p, p];
      v += 0.35 * fits(after).filter((x) => mine.has(x) && x !== c).length;
      // the last few cards: get rid of the one that frees the most of your own
      if (s.hands[me].length <= 3) v += 0.5;
    }
    return v;
  }

  /** The hard computer against one opponent: the other holds every card that is not yours or on the table, so play the
      game out many times from every card you could play, both on the normal habit, and pick the card that wins most
      often. (With more players the cards are dealt at random over the others; it plays no better than the habit there,
      so a bigger table uses the habit with a few extra checks.) */
  function lookAhead(s, me, plays, rng) {
    const seen = new Set(s.hands[me]);
    const unseen = [];
    s.hands.forEach((x, i) => { if (i !== me) unseen.push(...x); });
    const K = Math.max(8, Math.min(28, Math.floor(160 / plays.length)));
    let best = plays[0], bv = -Infinity;
    for (const m of plays) {
      let sum = 0;
      for (let k = 0; k < K; k++) {
        let t = clone(s);
        const pool = rng.shuffle(unseen.slice());
        t.hands = t.hands.map((x, i) => (i === me ? x.slice() : pool.splice(0, x.length)));
        t = rules.apply(t, m);
        for (let guard = 0; guard < 400 && t.out < 0; guard++) {
          const ok = new Set(fits(t));
          const can = t.hands[t.turn].filter((c) => ok.has(c));
          if (!can.length) { t = rules.apply(t, { pass: 1 }); continue; }
          let c = can[0];
          if (can.length > 1) { let cv = -Infinity; for (const x of can) { const v = worth(t, t.turn, x, 1) + rng.next() * 0.6; if (v > cv) { cv = v; c = x; } } }
          t = rules.apply(t, { c });
        }
        sum += (t.out === me ? 1 : 0) - 0.004 * t.hands[me].length;
      }
      if (sum > bv) { bv = sum; best = m; }
    }
    return seen.size ? best : plays[0];
  }

  const rules = {
    setup(rng, options, n) {
      n = Math.max(2, Math.min(6, n || 2));
      const deck = [];
      for (const su of SUITS) for (const r of RANKS) deck.push(r + su);
      rng.shuffle(deck);
      const hands = Array.from({ length: n }, () => []);
      // deal from a random player on, so the extra cards (52 does not split evenly) do not always go to the first seats
      const from = rng.int(n);
      deck.forEach((c, i) => hands[(from + i) % n].push(c));
      const turn = hands.findIndex((x) => x.includes(START));
      return {
        n, rule: options && options.pass === 'chips' ? 'chips' : 'free', hands, dealt: hands.map((x) => x.length),
        rows: { s: null, h: null, d: null, c: null }, turn, passes: hands.map(() => 0), chips: hands.map(() => 0), pot: 0,
        turns: 0, out: -1, log: null, tn: tuneOf(options),
      };
    },
    moves(s) {
      if (rules.result(s)) return [];
      const ok = new Set(fits(s));
      const out = s.hands[s.turn].filter((c) => ok.has(c)).map((c) => ({ c }));
      if (!out.length || (tn(s, 'free') && s.rows.h)) out.push({ pass: 1 });
      return out;
    },
    apply(s0, m) {
      const s = clone(s0), p = s.turn;
      s.turns++;
      if (m.pass) {
        s.passes[p]++;
        if (s.rule === 'chips') { const k = tn(s, 'pen'); s.chips[p] -= k; s.pot += k; }
        s.log = { a: 'pass', p };
        s.turn = (p + 1) % s.n;
        return s;
      }
      const c = m.c, su = suit(c), q = pos(c, !!tn(s, 'ace'));
      s.hands[p].splice(s.hands[p].indexOf(c), 1);
      s.rows[su] = s.rows[su] ? [Math.min(s.rows[su][0], q), Math.max(s.rows[su][1], q)] : [q, q];
      s.log = { a: 'play', p, c };
      if (!s.hands[p].length) {
        s.out = p;
        if (s.rule === 'chips') {
          // the winner takes the pot and a chip for every card the others still hold
          let got = s.pot;
          s.hands.forEach((x, i) => { if (i !== p) { s.chips[i] -= x.length; got += x.length; } });
          s.chips[p] += got; s.pot = 0;
          s.log.won = got;
        }
        return s;
      }
      s.turn = (p + 1) % s.n;
      return s;
    },
    result(s) {
      if (s.out >= 0) return { winner: s.out };
      if (s.turns >= MAX_TURNS) {
        const min = Math.min(...s.hands.map((x) => x.length)), who = s.hands.map((x, i) => (x.length === min ? i : -1)).filter((i) => i >= 0);
        return { winner: who.length === 1 ? who[0] : -1 };
      }
      return null;
    },
    score: (s, i) => (s.rule === 'chips' ? s.chips[i] : s.hands[i].length),
    /** Against the computer: a win is worth 100, plus a point for every card the others still hold and a bonus for few
        passes; a loss scores the cards you got rid of (always below 100). */
    points(s, seat) {
      const r = rules.result(s);
      if (r && r.winner === seat) return 100 + s.hands.reduce((a, x, i) => (i === seat ? a : a + x.length), 0) + 2 * Math.max(0, 10 - s.passes[seat]);
      return Math.max(0, s.dealt[seat] - s.hands[seat].length);
    },
    ai(s, level, rng) {
      if (level == null) level = cpuLevel;
      const ms = rules.moves(s);
      if (!ms.length) return null;
      const plays = ms.filter((m) => m.c);
      if (!plays.length) return ms[0];
      if (plays.length === 1 && !tn(s, 'free')) return plays[0];
      const e = tn(s, 'err');
      if (e > 1 && rng.chance((e - 1) / 4)) return rng.pick(plays);
      if (level === 0 && rng.chance(Math.min(1, 0.55 * e))) return rng.pick(plays);
      const me = s.turn;
      if (level === 2 && s.n === 2 && !tn(s, 'free') && plays.length > 1) return lookAhead(s, me, plays, rng);
      let best = null, bv = -Infinity;
      for (const m of plays) {
        const v = worth(s, me, m.c, level) + rng.next() * (level === 2 ? 0.15 : level === 1 ? 0.9 : 1.6) * e;
        if (v > bv) { bv = v; best = m; }
      }
      // pass at will: hold back when every card you could play helps the others a lot
      if (tn(s, 'free') && level > 0 && bv < -2.2 && s.hands[me].length > 2 && ms.some((m) => m.pass)) return { pass: 1 };
      return best;
    },
  };
  rules.fits = fits; // for tests

  /* ---------- against more computers ---------- */
  let cpuLevel = 1; // the computers' level when the engine passes none (a table with more computers)
  const CPU = [['Computer', '🤖'], ['Robbie', '🦾'], ['Pixel', '👾'], ['Chip', '💾'], ['Byte', '🛰️']];
  const RIVALS = ['#D6453D', '#3A78C9', '#4E9F5E', '#EE8E33', '#7B5CC8', '#E0679A'];

  /* ---------- facts for achievements ---------- */
  let final = null;
  const seatOf = (info) => { const hs = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0); return hs.length === 1 ? hs[0] : null; };
  function collect(ctx, fin) {
    if (!fin) return {};
    const { s, info } = fin, r = info.result || {}, me = seatOf(info);
    const vsAI = info.players.some((p) => p.ai);
    if (me == null) return { vsAI, players: s.n };
    const mine = s.hands[me].length;
    const d = { vsAI, players: s.n, won: r.winner === me, rank: 1 + s.hands.filter((x, i) => i !== me && x.length < mine).length, passes: s.passes[me], chips: s.rule === 'chips' ? s.chips[me] : null };
    if (vsAI) ctx.setStat('streak', d.won ? ctx.stat('streak', 0) + 1 : 0);
    return d;
  }

  /* ---------- card drawings ---------- */
  const SUIT_SVG = {
    h: '<path d="M12 21C5 15.6 2.5 12.2 2.5 8.6 2.5 5.7 4.7 3.5 7.4 3.5c1.9 0 3.6 1 4.6 2.7 1-1.7 2.7-2.7 4.6-2.7 2.7 0 4.9 2.2 4.9 5.1 0 3.6-2.5 7-9.5 12.4z"/>',
    d: '<path d="M12 1.8l7.6 10.2L12 22.2 4.4 12z"/>',
    s: '<path d="M12 2C9 6 3 9.5 3 14c0 2.7 2 4.6 4.5 4.6 1.6 0 3-.8 3.7-2L10 21.5h4l-1.2-4.9c.7 1.2 2.1 2 3.7 2 2.5 0 4.5-1.9 4.5-4.6C21 9.5 15 6 12 2z"/>',
    c: '<circle cx="12" cy="7.3" r="4.4"/><circle cx="6.8" cy="14" r="4.4"/><circle cx="17.2" cy="14" r="4.4"/><path d="M12 11l-1.8 10.5h3.6z"/>',
  };
  const suitSvg = (su, cls) => '<svg class="' + (cls || 'su') + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + SUIT_SVG[su] + '</svg>';

  const game = App.registerBoardGame({
    undo: false,
    replay: false,
    id: 'sevens',
    name: T('Sevens', 'Zevenen'),
    cat: 'cards',
    by: 'IAMichan', // your GitHub username (or a list): shown in the credits and the changelog
    added: '2026-12-16', // the day the game was added
    desc: T('Build the suits up and down from the sevens, and hold back the cards the others need.', 'Leg de kleuren op en af vanaf de zevens, en houd de kaarten vast die de anderen nodig hebben.'),
    tags: 'kaarten zevenen sevens fan tan card dominoes domino parliament cards',
    icon: '<rect x="3.5" y="4" width="7" height="10" rx="1.4"/><rect x="13.5" y="4" width="7" height="10" rx="1.4"/><rect x="8.5" y="10" width="7" height="10" rx="1.4"/><path d="M10.6 13.4h2.8l-1.6 4"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#2E9C9A" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="41" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<rect x="4.5" y="14" width="13" height="19" rx="2.2" fill="#FBF6EA" stroke="#231F2A" stroke-width="2" transform="rotate(-10 11 24)"/><path d="M8.6 18.6l2.4 3.4 2.4-3.4" fill="none" stroke="#22324F" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" transform="rotate(-10 11 24)"/>' +
      '<rect x="30.5" y="14" width="13" height="19" rx="2.2" fill="#FBF6EA" stroke="#231F2A" stroke-width="2" transform="rotate(10 37 24)"/><path d="M34.6 22l2.4-3.4 2.4 3.4" fill="none" stroke="#22324F" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" transform="rotate(10 37 24)"/>' +
      '<rect x="14" y="12" width="20" height="28" rx="3" fill="#C9BFA8" stroke="#231F2A" stroke-width="2"/><rect x="14" y="9" width="20" height="28" rx="3" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M18.5 15h11l-6 14" fill="none" stroke="#D6453D" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M24 32.4c-2.6-2-3.6-3.2-3.6-4.4 0-1 .8-1.7 1.7-1.7.8 0 1.4.4 1.9 1.1.5-.7 1.1-1.1 1.9-1.1.9 0 1.7.7 1.7 1.7 0 1.2-1 2.4-3.6 4.4z" fill="#D6453D" stroke="#231F2A" stroke-width="1"/>' +
      '<path d="M17 12h5" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>',
    help: T(
      '<p>Get rid of all your cards. The whole deck is dealt, and whoever holds the <b>7 of hearts</b> opens with it.</p>'
      + '<p>Every suit is a row on the table that starts with its 7. On your turn play <b>one card that fits</b>: another 7 to open a new row, or the card right below or right above a row (the 6 or 8 of hearts next to the 7, and so on, down to the ace and up to the king).</p>'
      + '<p>You must play if you can. If nothing fits, you <b>pass</b>. The first to empty their hand wins.</p>'
      + '<p><b>Tips</b>: a card you hold back blocks everyone who needs the cards beyond it. Play first the cards that free your own cards, and keep the ones that free the cards of others for as long as you can.</p>'
      + '<h3>Variants</h3><ul><li><b>Chips</b>: every pass costs a chip into the pot. The winner takes the pot, plus a chip from the others for every card they still hold.</li><li><b>More computers</b>: play against 2 to 5 computers at once.</li></ul>'
      + '<p>Playing together on one device, hand the device over when it says so, so nobody sees anyone else\'s cards.</p>',
      '<p>Raak al je kaarten kwijt. Alle kaarten worden gedeeld, en wie de <b>harten 7</b> heeft, begint daarmee.</p>'
      + '<p>Elke kleur is een rij op tafel die begint met zijn 7. Leg in je beurt <b>één kaart die past</b>: een andere 7 om een nieuwe rij te openen, of de kaart direct onder of boven een rij (de 6 of 8 van harten naast de 7, enzovoort, omlaag tot de aas en omhoog tot de heer).</p>'
      + '<p>Je moet leggen als het kan. Past er niets, dan <b>pas</b> je. Wie als eerste geen kaarten meer heeft, wint.</p>'
      + '<p><b>Tips</b>: een kaart die je vasthoudt, blokkeert iedereen die de kaarten daarachter nodig heeft. Leg eerst de kaarten die je eigen kaarten vrijmaken, en houd de kaarten die anderen helpen zo lang mogelijk vast.</p>'
      + '<h3>Varianten</h3><ul><li><b>Fiches</b>: elke keer passen kost een fiche in de pot. De winnaar krijgt de pot, plus van de anderen een fiche voor elke kaart die ze nog hebben.</li><li><b>Meer computers</b>: speel tegen 2 tot 5 computers tegelijk.</li></ul>'
      + '<p>Samen op één toestel geef je het toestel door als dat gevraagd wordt, zodat niemand elkaars kaarten ziet.</p>'),
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Move between cards and buttons', 'Tussen kaarten en knoppen bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a card that lights up', 'Tik op een kaart die oplicht'), do: T('Play the card', 'De kaart leggen') },
      { keys: 'P', pad: 'X', touch: T('Tap Pass', 'Tik op Passen'), do: T('Pass when nothing fits', 'Passen als er niets past') },
      { keys: 'Enter', pad: 'A', touch: T('Tap Show my cards', 'Tik op Toon mijn kaarten'), do: T('Show your cards on a shared device', 'Je kaarten tonen op een gedeeld toestel') },
    ],
    players: { min: 2, max: 6 },
    options: [
      { key: 'pass', label: T('Passing', 'Passen'), choices: [['free', T('Free', 'Gratis')], ['chips', T('Costs a chip', 'Kost een fiche')]], def: 'free' },
    ],
    tune: TUNE,
    score: { unit: 'points', better: 'max' },
    daily: true,
    achievements: [
      { id: 'nopass', name: T('Never stuck', 'Nooit vast'), desc: T('Win without passing once.', 'Win zonder één keer te passen.'), icon: 'starFill', test: (e) => !!(e.data && e.data.won && e.data.passes === 0) },
      { id: 'table', name: T('Full table', 'Volle tafel'), desc: T('Beat three or more computers at once.', 'Win van drie of meer computers tegelijk.'), icon: 'crown', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.players >= 4) },
      { id: 'bank', name: T('The bank', 'De bank'), desc: T('Finish a chips game 20 chips or more up.', 'Eindig een spel met fiches met 20 fiches of meer winst.'), icon: 'medal', test: (e) => !!(e.data && e.data.chips != null && e.data.chips >= 20) },
      { id: 'streak', name: T('Lucky seven', 'Geluksvogel'), desc: T('Beat the computer three times in a row.', 'Win drie keer op rij van de computer.'), icon: 'trophy', test: () => App.records('sevens').get('stat:streak', 0) >= 3 },
    ],
    rules,
    css: `
    .sv { width: 100%; max-width: 760px; display: flex; flex-direction: column; align-items: center; gap: 12px; position: relative; --sw: 34px; }
    .sv-table { width: 100%; max-width: 620px; display: flex; flex-direction: column; gap: 8px; padding: 14px 12px; border-radius: 22px;
      background: radial-gradient(ellipse at 50% 40%, rgba(255,255,255,.08), transparent 70%), var(--p-felt);
      border: 9px solid var(--p-wood-d); box-shadow: 0 0 0 2px var(--ill-ink), inset 0 0 0 2px var(--ill-ink), inset 0 4px 0 2px rgba(0,0,0,.18), 0 6px 0 2px var(--ill-shadow); }
    .sv-row { display: grid; grid-template-columns: repeat(13, minmax(0, 1fr)); gap: 3px; }
    .sv-slot { aspect-ratio: 5 / 7; border-radius: 5px; position: relative; min-width: 0; }
    .sv-slot.free { border: 1.5px dashed rgba(255,255,255,.55); background: rgba(255,255,255,.06); }
    .sv-slot.gap { background: rgba(0,0,0,.12); }
    .sv-slot.home { display: grid; place-items: center; color: rgba(255,255,255,.5); }
    .sv-slot.home svg { width: 60%; height: 60%; }
    .sv-mini { position: absolute; inset: 0; border-radius: 5px; background: var(--p-paper); border: 1.5px solid var(--ill-ink); color: var(--ill-ink); box-shadow: 0 2px 0 rgba(35,31,42,.3);
      display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1; font-weight: 800; font-size: 13px; letter-spacing: -.05em; gap: 1px; }
    .sv-mini.red { color: var(--p-red); }
    .sv-mini .su { width: 11px; height: 11px; }
    .sv-mini.seven { background: var(--p-cream); }
    .sv-mini.in { animation: sv-in .35s var(--ease) both; box-shadow: 0 0 0 2px var(--p-yellow), 0 2px 0 rgba(35,31,42,.3); }
    .sv-card { width: 56px; height: 80px; border-radius: 8px; background: var(--p-paper); border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(35,31,42,.28); color: var(--ill-ink); position: relative; flex: none; padding: 0; font: inherit; user-select: none; }
    .sv-card.red { color: var(--p-red); }
    .sv-card .tl { position: absolute; top: 4px; left: 4px; display: flex; flex-direction: column; align-items: center; line-height: 1; font-weight: 800; font-size: 15px; letter-spacing: -.05em; }
    .sv-card .su { width: 11px; height: 11px; margin-top: 2px; }
    .sv-card .pip { position: absolute; inset: 0; display: grid; place-items: center; padding-top: 6px; }
    .sv-card .pip .big { width: 46%; height: auto; }
    .sv-card .pip b { font-size: 24px; font-weight: 850; }
    .sv-hand { display: flex; flex-wrap: wrap; justify-content: center; row-gap: 14px; width: 100%; max-width: 720px; padding: 14px 8px 4px 34px; min-height: 110px; }
    .sv-hand > .sv-card { margin-left: -28px; transition: transform .15s var(--ease), box-shadow .15s, filter .15s; }
    @media (min-width: 721px) { .sv-hand { padding-left: 24px; } .sv-hand > .sv-card { margin-left: -18px; } }
    .sv-hand button.sv-card { cursor: pointer; transform: translateY(-10px); box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink), 0 6px 0 3px rgba(35,31,42,.22); z-index: 1; }
    @media (hover: hover) { .sv-hand button.sv-card:hover { transform: translateY(-16px); } }
    .sv-hand.mine > div.sv-card { filter: brightness(.9) saturate(.75); }
    .sv-hand .sv-card.new { animation: sv-deal .4s var(--ease) both; }
    .sv-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; align-items: center; min-height: 40px; }
    .sv-chips { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
    .sv-chip { display: inline-flex; align-items: center; gap: 6px; min-height: 26px; padding: 2px 10px; border-radius: 99px; background: var(--p-paper); border: 2px solid var(--ill-ink); box-shadow: 0 2px 0 rgba(0,0,0,.25); font-size: 12.5px; font-weight: 650; color: var(--ill-ink); }
    .sv-chip.pot { background: var(--p-yellow); }
    .sv-note { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; max-width: 520px; }
    .sv-note b { color: var(--ink); }
    .sv-cover { width: 100%; max-width: 420px; padding: 22px; border-radius: 18px; border: 1px dashed var(--line-2); display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
    .sv-cover .av { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; font-size: 26px; background: color-mix(in srgb, var(--pc) 18%, var(--surface-2)); box-shadow: 0 0 0 3px var(--pc); }
    .sv-cover h3 { margin: 4px 0 0; font-size: 18px; }
    .sv-cover p { margin: 0; color: var(--muted); font-size: 13.5px; }
    @keyframes sv-in { from { transform: translateY(18px) scale(.8); opacity: 0; } }
    @keyframes sv-deal { from { transform: translateY(-24px) scale(.9); opacity: 0; } }
    @media (max-width: 520px) {
      .sv-table { padding: 10px 6px; border-width: 7px; gap: 6px; }
      .sv-row { gap: 2px; }
      .sv-mini { font-size: 10px; border-width: 1px; border-radius: 3px; }
      .sv-mini .su { width: 8px; height: 8px; }
      .sv-slot, .sv-slot.free { border-radius: 3px; }
      .sv-card { width: 50px; height: 72px; }
      .sv-hand { padding-left: 30px; }
      .sv-hand > .sv-card { margin-left: -26px; }
    }
    @media (prefers-reduced-motion: reduce) { .sv-mini.in, .sv-hand .sv-card.new { animation: none; } }
    `,

    view: {
      mount(el, api) {
        const { h } = api.ctx;
        final = null;
        const wrap = h('div', { class: 'sv' });
        const table = h('div', { class: 'sv-table', role: 'group', 'aria-label': T('Table', 'Tafel') });
        const chips = h('div', { class: 'sv-chips' });
        const note = h('div', { class: 'sv-note', 'aria-live': 'polite' });
        const handEl = h('div', { class: 'sv-hand', 'aria-label': T('Your cards', 'Jouw kaarten') });
        const actions = h('div', { class: 'sv-actions' });
        wrap.append(table, chips, note, handEl, actions);
        el.appendChild(wrap);

        let viewer = null, coverFor = null, coverTimer = null, prevS = null, lastInfo = null, shownHand = null, shownSeat = null, canActNow = false;
        const name = (i) => lastInfo.players[i].name;

        function face(c, tag) {
          const r = rk(c), su = suit(c);
          return h(tag || 'div', { class: 'sv-card' + (isRed(c) ? ' red' : ''), 'aria-label': cardName(c) },
            h('span', { class: 'tl', html: showRank(r) + suitSvg(su) }),
            h('span', { class: 'pip', html: r >= 10 ? '<b>' + showRank(r) + '</b>' : suitSvg(su, 'big') }));
        }
        const seatFixed = (info) => {
          if (info.localSeat != null) return info.localSeat;
          const humans = info.players.map((p, i) => (p.ai ? -1 : i)).filter((i) => i >= 0);
          return humans.length === 1 ? humans[0] : null;
        };
        const canAct = () => canActNow && api.myTurn();
        function doMove(m) { if (canAct()) api.move(m); }

        function describe(s) {
          const L = s.log;
          if (!L) return '';
          if (L.a === 'pass') return name(L.p) + T(' passes.', ' past.');
          let t = T(name(L.p) + ' plays the ' + cardName(L.c) + '.', name(L.p) + ' legt ' + cardName(L.c) + '.');
          if (L.won != null) t += ' ' + T(name(L.p) + ' takes ' + L.won + ' chips.', name(L.p) + ' krijgt ' + L.won + ' fiches.');
          return t;
        }

        function drawTable(s) {
          const high = !!tn(s, 'ace'), ok = new Set(fits(s));
          const fresh = prevS && prevS !== s && s.log && s.log.a === 'play' ? s.log.c : null;
          table.replaceChildren(...SUITS.map((su) => {
            const r = s.rows[su];
            const slots = [];
            for (let p = 0; p < 13; p++) {
              const c = atPos(p, su, high);
              if (r && p >= r[0] && p <= r[1]) {
                const m = h('div', { class: 'sv-mini' + (isRed(c) ? ' red' : '') + (rk(c) === 6 ? ' seven' : '') + (c === fresh ? ' in' : ''), html: showRank(rk(c)) + suitSvg(su) });
                slots.push(h('div', { class: 'sv-slot', 'aria-label': cardName(c) }, m));
              } else if (ok.has(c)) slots.push(h('div', { class: 'sv-slot free' + (r ? '' : ' home'), 'aria-label': T('Fits here: ', 'Past hier: ') + cardName(c), html: r ? '' : suitSvg(su) }));
              else slots.push(h('div', { class: 'sv-slot gap', 'aria-hidden': 'true' }));
            }
            const n = r ? r[1] - r[0] + 1 : 0;
            return h('div', { class: 'sv-row', role: 'group', 'aria-label': SUIT_NAME[su] + ': ' + (n ? n + T(' cards', ' kaarten') : T('not open yet', 'nog niet open')) }, slots);
          }));
        }

        function cover(s, info) {
          const p = info.players[s.turn];
          handEl.className = 'sv-hand';
          handEl.replaceChildren(h('div', { class: 'sv-cover', style: { '--pc': p.color } },
            h('div', { class: 'av' }, App.profile.art(p.avatar) || p.name.charAt(0)),
            h('h3', null, T('Hand the device to ', 'Geef het toestel aan ') + p.name),
            h('p', null, T('Only ' + p.name + ' may look now.', 'Alleen ' + p.name + ' mag nu kijken.')),
            h('button', { class: 'btn primary', onclick: () => { viewer = s.turn; coverFor = null; shownHand = null; draw(); } }, T('Show my cards', 'Toon mijn kaarten'))));
          actions.replaceChildren();
          shownSeat = null;
        }

        function draw() {
          const s = api.state, info = lastInfo;
          if (!info) return;
          const over = !!info.result;
          drawTable(s);
          const cs = [];
          if (s.rule === 'chips') cs.push(h('span', { class: 'sv-chip pot' }, T('Pot: ', 'Pot: ') + s.pot + T(' chips', ' fiches')));
          if (!over) s.hands.forEach((x, i) => { if (x.length && x.length <= 2) cs.push(h('span', { class: 'sv-chip' }, T(name(i) + ': ' + x.length + ' left', name(i) + ': nog ' + x.length))); });
          chips.replaceChildren(...cs);
          const what = describe(s);
          // who may look?
          let seat = seatFixed(info);
          if (seat == null) {
            if (info.players[s.turn].ai) seat = viewer;
            else {
              if (!over && viewer !== s.turn) {
                if (coverFor !== s.turn) {
                  clearTimeout(coverTimer);
                  coverFor = s.turn;
                  coverTimer = viewer == null ? null : setTimeout(() => { coverTimer = null; viewer = null; draw(); }, 1100);
                }
                if (!coverTimer || viewer == null) { canActNow = false; note.textContent = what; return cover(s, info); }
              }
              seat = viewer == null ? s.turn : viewer;
            }
          }
          if (seat == null || seat < 0 || !s.hands[seat]) {
            canActNow = false; handEl.replaceChildren(); actions.replaceChildren();
            note.replaceChildren(what ? what + ' ' : '', over ? '' : h('b', null, name(s.turn)), over ? '' : T(' is next.', ' is aan de beurt.'));
            return;
          }
          canActNow = !!info.myTurn && seat === s.turn && !over;
          const legal = canActNow ? api.legal() : [];
          const playable = new Set(legal.filter((m) => m.c).map((m) => m.c));
          const high = !!tn(s, 'ace');
          const hand = s.hands[seat].slice().sort((a, b) => SUITS.indexOf(suit(a)) - SUITS.indexOf(suit(b)) || pos(a, high) - pos(b, high));
          const fresh = new Set(shownSeat === seat && shownHand ? hand.filter((c) => !shownHand.includes(c)) : []);
          handEl.className = 'sv-hand' + (canActNow ? ' mine' : '');
          handEl.replaceChildren(...hand.map((c, i) => {
            let e;
            if (playable.has(c)) {
              e = face(c, 'button');
              e.type = 'button';
              e.onclick = () => doMove({ c });
            } else e = face(c);
            if (fresh.has(c)) { e.classList.add('new'); e.style.animationDelay = Math.min(i, 20) * 0.02 + 's'; }
            return e;
          }));
          shownHand = hand; shownSeat = seat;

          const btns = [];
          if (canActNow && legal.some((m) => m.pass)) btns.push(h('button', { class: 'btn' + (playable.size ? '' : ' primary') + ' sv-pass', type: 'button', onclick: () => doMove({ pass: 1 }) }, T('Pass', 'Passen')));
          actions.replaceChildren(...btns);

          if (over) note.textContent = what;
          else if (canActNow) {
            const todo = !s.rows.h ? T('You hold the 7 of hearts: open with it.', 'Jij hebt de harten 7: begin daarmee.')
              : playable.size ? T('Your turn: play a card that lights up.', 'Jouw beurt: leg een kaart die oplicht.')
                : T('Nothing fits: you pass.', 'Er past niets: je past.');
            note.replaceChildren(what ? what + ' ' : '', h('b', null, todo));
          } else note.replaceChildren(what ? what + ' ' : '', h('b', null, name(s.turn)), T(' is playing…', ' is aan de beurt…'));
        }
        api.ctx.keys((e) => {
          if (!canAct()) return;
          if (e.key.toLowerCase() === 'p' && api.legal().some((m) => m.pass)) { e.preventDefault(); doMove({ pass: 1 }); }
        });
        api.ctx.cleanup(() => clearTimeout(coverTimer));

        return {
          render(s, info) {
            lastInfo = info;
            if (info.over) final = { s, info };
            if (prevS && prevS !== s && s.log && s.log.a === 'pass' && !info.over) {
              const me = seatFixed(info);
              if (me != null && s.log.p === me) api.ctx.sfx.bad();
            }
            draw();
            prevS = s;
          },
        };
      },
    },
  });

  /* A custom finish (data for achievements) and playing against 2 to 5 computers. The engine knows one opponent against
     the computer; with more computers the round starts as 'together' with computer players, and the result is viewed
     from the player's side again here (as in js/games/cheat.js). */
  const mount0 = game.mount;
  function crowd(root, c, ctx, cpus, lvl) {
    const me = App.profile.active();
    const colors = RIVALS.filter((x) => x.toLowerCase() !== String(me.color || '').toLowerCase());
    c.players = [{ name: me.name, avatar: me.avatar, color: me.color, local: true }]
      .concat(CPU.slice(0, cpus).map(([nm, avatar], i) => ({ name: nm, avatar, color: colors[i], ai: true })));
    c.__crowd = lvl;
    cpuLevel = lvl;
    let mounting = true;
    Object.defineProperty(c, 'mode', { get: () => (mounting ? 'local' : ctx.mode), configurable: true });
    try { return mount0.call(game, root, c); } finally { mounting = false; }
  }
  game.mount = function (root, ctx) {
    const c = Object.create(ctx);
    c.finish = (o) => {
      o = Object.assign({}, o);
      const data = collect(ctx, final);
      if (c.__crowd != null) {
        const w = o.winnerPlayer;
        o.win = o.winner === -1 ? undefined : !!(w && !w.ai);
        o.title = !w ? T('Draw', 'Gelijkspel') : o.win ? T('You won!', 'Gewonnen!') : w.name + T(' wins', ' wint');
        o.text = o.win ? '' : data.rank ? T('You finish ' + data.rank + (['', 'st', 'nd', 'rd'][data.rank] || 'th') + '.', 'Jij eindigt als ' + data.rank + 'e.') : '';
        o.options = Object.assign({}, o.options, { ai: String(c.__crowd), cpus: c.players.length - 1 });
        if (o.win && !ctx.sandbox) App.records(game.id).set('stat:aiwins', App.records(game.id).get('stat:aiwins', 0) + 1);
      }
      o.data = Object.assign({}, o.data, data);
      return ctx.finish(o);
    };
    const out = mount0.call(this, root, c);
    if (ctx.mode === 'solo') {
      // an extra choice on the start screen: against 2 to 5 computers
      const setup = root.querySelector('.tb-setup'), first = setup && setup.querySelector('.tb-mode');
      if (setup && first) {
        const { h, icon } = App;
        const saved = +ctx.setting('cpus', 3);
        const n = [2, 3, 4, 5].includes(saved) ? saved : 3;
        const pick = ctx.seg([[2, '2'], [3, '3'], [4, '4'], [5, '5']], n, (v) => { ctx.setSetting('cpus', v); ctx.restart(); });
        const btn = h('button', { class: 'tb-mode sv-crowd', onclick: () => { root.replaceChildren(); crowd(root, c, ctx, n, +ctx.option('ai', '1')); } },
          App.shell.art ? App.shell.art('robot', 'tb-art') : h('div', { class: 'gi', style: { '--c': 'var(--c-cards)' } }, icon('users')),
          h('div', null, h('b', null, T('Against more computers', 'Tegen meer computers')), h('small', null, T('You and ' + n + ' computers at the table', 'Jij en ' + n + ' computers aan tafel'))), icon('arrowR', 'chev'));
        first.after(App.settingsCard([[T('Computers at the table', 'Computers aan tafel'), pick]]), btn);
      }
    }
    return out;
  };
})(window.App);
