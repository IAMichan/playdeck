/* Cheat (Liegen): the bluffing card game for 2 to 6 players. The whole deck is dealt; on your turn you put 1 to 4 cards
   face down and claim they are all of the required rank (A, 2, 3 … K, A …). You may lie. To keep it turn-based, every
   play is followed by a call phase: the next player (or, with the option "Anyone may call", every other player in turn
   order) chooses Liar! or Believe. A caught liar takes the whole pile, otherwise the caller does. You win when your
   hand is empty and your last play survived the call phase.
   Cards are strings: rank + suit ('Ah', '10c', 'Qs'); suits s h d c, ranks A 2-10 J Q K (shown as B V H in Dutch).
   Moves: { c: [cards], r: rank index } (play), { call: 1 } (Liar!), { ok: 1 } (Believe). There are too many plays to list,
   so rules.valid checks them and rules.moves only returns a few examples. setup and apply are pure. */
(function (App) {
  'use strict';
  const T = App.T;
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const SUITS = ['s', 'h', 'd', 'c'];
  const RANK_NL = { J: 'B', Q: 'V', K: 'H' };
  const ONE = [T('ace', 'aas'), T('two', 'twee'), T('three', 'drie'), T('four', 'vier'), T('five', 'vijf'), T('six', 'zes'), T('seven', 'zeven'), T('eight', 'acht'), T('nine', 'negen'), T('ten', 'tien'), T('jack', 'boer'), T('queen', 'vrouw'), T('king', 'heer')];
  const MANY = [T('aces', 'azen'), T('twos', 'tweeën'), T('threes', 'drieën'), T('fours', 'vieren'), T('fives', 'vijven'), T('sixes', 'zessen'), T('sevens', 'zevens'), T('eights', 'achten'), T('nines', 'negens'), T('tens', 'tienen'), T('jacks', 'boeren'), T('queens', 'vrouwen'), T('kings', 'heren')];
  const SUIT_NAME = { s: T('spades', 'schoppen'), h: T('hearts', 'harten'), d: T('diamonds', 'ruiten'), c: T('clubs', 'klaveren') };
  const rk = (c) => RANKS.indexOf(c.slice(0, -1));
  const suit = (c) => c.slice(-1);
  const isRed = (c) => suit(c) === 'h' || suit(c) === 'd';
  const showRank = (i) => (App.lang === 'nl' && RANK_NL[RANKS[i]]) || RANKS[i];
  const claimText = (k, r) => k + ' ' + (k === 1 ? ONE[r] : MANY[r]);
  const cardName = (c) => T(ONE[rk(c)] + ' of ' + SUIT_NAME[suit(c)], SUIT_NAME[suit(c)] + ' ' + ONE[rk(c)]);
  const sumCards = (pile) => pile.reduce((a, e) => a + e.c.length, 0);

  /* Sandbox values (tune, docs/game-contract.md). The rules are pure: setup copies them into the state (s.tn); a state
     without them (older saves) plays with the defaults. 'reveal' is a feel value the view reads itself. */
  const pct = (v) => Math.round(v * 100) + '%';
  const TUNE = [
    { key: 'max', name: T('Most cards per play', 'Meeste kaarten per beurt'), desc: T('How many cards you may put down at once.', 'Hoeveel kaarten je in één keer mag neerleggen.'), min: 2, max: 4, step: 1, def: 4, restart: true },
    { key: 'bold', name: T('Computer bluffing', 'Bluffen van de computer'), desc: T('How often the computer lies when it does not have to.', 'Hoe vaak de computer liegt als het niet hoeft.'), min: 0.5, max: 2, step: 0.1, def: 1, restart: true, fmt: pct },
    { key: 'doubt', name: T('Computer suspicion', 'Wantrouwen van de computer'), desc: T('How readily the computer calls Liar!', 'Hoe snel de computer Liegen! roept.'), min: 0.5, max: 2, step: 0.1, def: 1, restart: true, fmt: pct },
    { key: 'reveal', name: T('Reveal speed', 'Tempo van het omdraaien'), desc: T('How slowly called cards are turned over.', 'Hoe langzaam betwijfelde kaarten worden omgedraaid.'), min: 0.5, max: 2, step: 0.1, def: 1, feel: true, fmt: pct },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.filter((t) => !t.feel).map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));
  const MAX_PLAYS = 600; // a safety net: after this many plays the fewest cards win

  /** The ranks you may claim now: one fixed rank, or (variant) the same, one higher or one lower than the last claim. */
  const allowed = (s) => (s.rule === 'near' ? [s.rank, (s.rank + 1) % 13, (s.rank + 12) % 13] : [s.rank]);
  const clone = (s) => Object.assign({}, s, { hands: s.hands.map((x) => x.slice()), pile: s.pile.slice(), wait: s.wait.slice(), known: s.known.map((x) => x.slice()), plays: s.plays.slice() });

  /* ---------- the computer ---------- */
  const LF = [0];
  for (let i = 1; i <= 60; i++) LF[i] = LF[i - 1] + Math.log(i);
  const lnC = (n, k) => (k < 0 || k > n ? -Infinity : LF[n] - LF[k] - LF[n - k]);
  /** P(X ≥ k) when n cards are drawn from U cards of which K are of the rank (hypergeometric). */
  function atLeast(U, K, n, k) {
    n = Math.min(n, U);
    const d = lnC(U, n);
    let p = 0;
    for (let x = k; x <= Math.min(K, n); x++) p += Math.exp(lnC(K, x) + lnC(U - K, n - x) - d);
    return Math.min(1, p);
  }
  /** How likely the claim on the table is a lie, from what seat `me` may know: its own hand, the cards it put on the
      pile itself, and the public log of cards that were turned over and picked up. */
  function lieChance(s, me) {
    const cl = s.claim, r = cl.r;
    const mineInPile = s.pile.filter((e) => e.p === me);
    const mine = s.hands[me].filter((c) => rk(c) === r).length + mineInPile.reduce((a, e) => a + e.c.filter((c) => rk(c) === r).length, 0);
    const avail = 4 - mine;
    if (cl.k > avail) return 1; // there are not that many left: certainly a lie
    const U = 52 - s.hands[me].length - sumCards(mineInPile);
    let truth = atLeast(U, avail, s.hands[cl.p].length + cl.k, cl.k);
    const kp = s.known[cl.p].filter((c) => rk(c) === r).length;
    const ko = s.known.reduce((a, k, i) => (i === cl.p || i === me ? a : a + k.filter((c) => rk(c) === r).length), 0);
    if (kp >= cl.k) truth = Math.max(truth, 0.85); // we saw them pick those up
    if (cl.k > avail - ko) truth *= 0.25; // someone else was seen picking them up
    return Math.min(0.97, Math.max(0.02, 1 - truth * 0.92));
  }
  function wantsCall(s, me, level, rng) {
    const cl = s.claim, p = lieChance(s, me);
    if (p >= 1) return level > 0 || rng.chance(0.7);
    // they go out unless someone calls: believing them only makes you lose
    if (!s.hands[cl.p].length) return level > 0 || rng.chance(0.75);
    let thr = 0.55 / tn(s, 'doubt');
    const pileN = sumCards(s.pile);
    if (pileN <= 3) thr -= 0.12; // cheap to be wrong
    if (s.hands[me].length <= 3) thr += 0.1; // close to going out: don't pick up a pile
    if (s.hands[cl.p].length <= 2) thr -= 0.12; // they are almost out
    const noise = [0.3, 0.12, 0.04][level] != null ? [0.3, 0.12, 0.04][level] : 0.12;
    return p + (rng.next() * 2 - 1) * noise > thr;
  }
  function choosePlay(s, me, level, rng) {
    const hand = s.hands[me], max = tn(s, 'max'), bold = tn(s, 'bold');
    const opts = allowed(s);
    const of = (r) => hand.filter((c) => rk(c) === r);
    let r = opts.slice().sort((a, b) => of(b).length - of(a).length || opts.indexOf(a) - opts.indexOf(b))[0];
    if (level === 0 && opts.length > 1 && rng.chance(0.4)) r = rng.pick(opts);
    // junk: the ranks you will need last (furthest away in the cycle), single cards before pairs
    const junkScore = (c) => { const d = (rk(c) - r + 13) % 13; return (s.rule === 'near' ? Math.min(d, 13 - d) : d) * 2 - of(rk(c)).length * 1.5; };
    const junk = hand.filter((c) => rk(c) !== r).sort((a, b) => junkScore(b) - junkScore(a) || (a < b ? -1 : 1));
    const have = of(r).slice(0, max);
    let cards;
    if (have.length) {
      cards = have.slice();
      // now and then an extra card on top, while the claim stays believable
      if (level > 0 && cards.length < Math.min(3, max) && junk.length && hand.length > cards.length + 1 && rng.chance(0.15 * bold * (level === 2 ? 1.2 : 1))) cards.push(junk[0]);
    } else {
      const k = junk.length >= 3 && rng.chance(0.22 * bold) ? 2 : 1;
      cards = (level === 0 ? rng.shuffle(junk.slice()) : junk).slice(0, k);
    }
    // the last few cards: try to go out in one go when at most one of them is a lie
    if (level > 0 && hand.length <= max && cards.length < hand.length) {
      const lies = hand.filter((c) => rk(c) !== r).length;
      if (lies <= 1 && rng.chance(Math.min(1, 0.5 * bold + (level === 2 ? 0.2 : 0)))) cards = hand.slice();
    }
    return { c: cards, r };
  }

  const rules = {
    setup(rng, options, n) {
      n = Math.max(2, Math.min(6, n || 2));
      const deck = [];
      for (const su of SUITS) for (const r of RANKS) deck.push(r + su);
      rng.shuffle(deck);
      const hands = Array.from({ length: n }, () => []);
      deck.forEach((c, i) => hands[i % n].push(c));
      return {
        n, rule: options && options.ranks === 'near' ? 'near' : 'up', callers: options && options.callers === 'all' ? 'all' : 'next',
        hands, pile: [], rank: 0, ph: 'play', turn: 0, claim: null, wait: [], known: hands.map(() => []), plays: hands.map(() => 0),
        total: 0, last: null, log: null, winner: -1, tn: tuneOf(options),
      };
    },
    moves(s) {
      if (rules.result(s)) return [];
      if (s.ph === 'call') return [{ call: 1 }, { ok: 1 }];
      const out = [];
      for (const r of allowed(s)) for (const c of s.hands[s.turn]) out.push({ c: [c], r });
      return out;
    },
    valid(s, m) {
      if (!m || typeof m !== 'object' || rules.result(s)) return false;
      const keys = Object.keys(m);
      if (s.ph === 'call') return keys.length === 1 && (m.call === 1 || m.ok === 1);
      if (keys.length !== 2 || !Array.isArray(m.c) || !allowed(s).includes(m.r)) return false;
      if (m.c.length < 1 || m.c.length > tn(s, 'max')) return false;
      const hand = s.hands[s.turn];
      return new Set(m.c).size === m.c.length && m.c.every((c) => typeof c === 'string' && hand.includes(c));
    },
    apply(s0, m) {
      const s = clone(s0), p = s.turn;
      if (s.ph === 'play') {
        const hand = s.hands[p];
        m.c.forEach((c) => hand.splice(hand.indexOf(c), 1));
        s.pile.push({ p, c: m.c.slice(), r: m.r });
        s.claim = { p, k: m.c.length, r: m.r };
        s.rank = s.rule === 'near' ? m.r : (m.r + 1) % 13;
        s.plays[p]++; s.total++;
        s.wait = [];
        for (let i = 1; i < s.n; i++) { s.wait.push((p + i) % s.n); if (s.callers === 'next') break; }
        s.ph = 'call'; s.turn = s.wait[0];
        s.log = { a: 'play', p, k: m.c.length, r: m.r };
        return s;
      }
      const cl = s.claim;
      const settle = (out) => {
        if (out) s.winner = cl.p;
        s.ph = 'play'; s.wait = []; s.claim = null; s.turn = (cl.p + 1) % s.n;
        return s;
      };
      if (m.ok) {
        s.wait.shift();
        s.log = { a: 'ok', by: p, p: cl.p };
        if (s.wait.length) { s.turn = s.wait[0]; return s; }
        return settle(!s.hands[cl.p].length);
      }
      // Liar!: turn the last play over
      const top = s.pile[s.pile.length - 1];
      const lie = top.c.some((c) => rk(c) !== cl.r);
      const taker = lie ? cl.p : p;
      const all = [].concat(...s.pile.map((e) => e.c));
      s.hands[taker].push(...all);
      s.known = s.known.map((k) => k.filter((c) => !top.c.includes(c)));
      s.known[taker].push(...top.c);
      s.last = { by: p, p: cl.p, lie, c: top.c.slice(), r: cl.r, k: cl.k, taker, n: all.length };
      s.log = Object.assign({ a: 'call' }, s.last);
      s.pile = [];
      return settle(!lie && !s.hands[cl.p].length);
    },
    result(s) {
      if (s.winner >= 0) return { winner: s.winner };
      if (s.total >= MAX_PLAYS && s.ph === 'play') {
        const min = Math.min(...s.hands.map((x) => x.length)), who = s.hands.map((x, i) => (x.length === min ? i : -1)).filter((i) => i >= 0);
        return { winner: who.length === 1 ? who[0] : -1 };
      }
      return null;
    },
    score: (s, i) => s.hands[i].length,
    /** Against the computer: 100 for a win, 3 per card the others still hold and a bonus for a quick win; a loss scores
        the cards you got rid of (always below 100). */
    points(s, seat) {
      const r = rules.result(s);
      const start = Math.ceil(52 / s.n);
      if (r && r.winner === seat) return 100 + 3 * s.hands.reduce((a, x, i) => (i === seat ? a : a + x.length), 0) + Math.max(0, 40 - s.plays[seat]);
      return Math.max(0, start - s.hands[seat].length);
    },
    ai(s, level, rng) {
      if (level == null) level = cpuLevel;
      if (rules.result(s)) return null;
      const me = s.turn;
      if (s.ph === 'call') return wantsCall(s, me, level, rng) ? { call: 1 } : { ok: 1 };
      return choosePlay(s, me, level, rng);
    },
  };
  // for tests and curious players
  rules.lieChance = lieChance;
  rules.allowed = allowed;

  /* ---------- against more computers ---------- */
  let cpuLevel = 1; // the computers' level when the engine passes none (a table with more computers)
  const CPU = [['Computer', '🤖'], ['Robbie', '🦾'], ['Pixel', '👾'], ['Chip', '💾']];
  const RIVALS = ['#D6453D', '#3A78C9', '#4E9F5E', '#EE8E33', '#7B5CC8', '#E0679A'];

  /* ---------- facts for achievements ---------- */
  let track = null, final = null;
  const seatOf = (info) => { const hs = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0); return hs.length === 1 ? hs[0] : null; };
  function follow(prev, s, info) {
    const me = seatOf(info);
    if (me == null || info.replay) return;
    if (!track) track = { lies: 0, caught: 0, catches: 0, big: 0, lastLie: false };
    const L = s.log;
    if (!prev || prev === s || !L || L === prev.log) return;
    if (L.a === 'play' && L.p === me) {
      const lie = s.pile[s.pile.length - 1].c.some((c) => rk(c) !== L.r);
      if (lie) track.lies++;
      track.lastLie = lie;
    }
    if (L.a === 'call') {
      if (L.p === me && L.lie) track.caught++;
      if (L.by === me && L.lie) track.catches++;
      if (L.taker !== me && (L.by === me || L.p === me)) track.big = Math.max(track.big, L.n);
    }
  }
  function collect(ctx, fin) {
    if (!fin) return {};
    const { s, info } = fin, r = info.result || {}, me = seatOf(info);
    const vsAI = info.players.some((p) => p.ai);
    if (me == null) return { vsAI, players: s.n };
    const mine = s.hands[me].length, t = track || { lies: 0, caught: 0, catches: 0, big: 0, lastLie: false };
    const d = { vsAI, players: s.n, won: r.winner === me, rank: 1 + s.hands.filter((x, i) => i !== me && x.length < mine).length,
      lies: t.lies, caught: t.caught, catches: t.catches, big: t.big, lastLie: r.winner === me && t.lastLie };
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
    id: 'cheat',
    name: T('Cheat', 'Liegen'),
    cat: 'cards',
    by: 'IAMichan', // your GitHub username (or a list): shown in the credits and the changelog
    added: '2026-12-13', // the day the game was added
    desc: T('The bluffing card game: play your cards face down and lie with a straight face.', 'Het bluffende kaartspel: leg je kaarten dicht en lieg met een stalen gezicht.'),
    tags: 'kaarten bluffen liegen cheat i doubt it bullshit cards bluff',
    icon: '<rect x="3.5" y="5" width="10" height="14" rx="1.8" transform="rotate(-10 8.5 12)"/><rect x="10" y="4.5" width="10" height="14" rx="1.8" transform="rotate(8 15 11.5)"/><path d="M13.4 9.4a1.7 1.7 0 1 1 2.4 1.6c-.6.3-.9.7-.9 1.4M14.8 14.6v.1"/>',
    art: '<rect x="1" y="1" width="46" height="46" rx="11" fill="#2E9C9A" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/><ellipse cx="24" cy="41" rx="15" ry="2.6" fill="rgba(35,31,42,.24)"/>' +
      '<g transform="rotate(-14 18 38)"><rect x="8" y="12" width="18" height="26" rx="2.6" fill="#B83A33" stroke="#231F2A" stroke-width="2"/><rect x="11" y="15" width="12" height="20" rx="1.2" fill="none" stroke="#FBF6EA" stroke-width="1.3"/><circle cx="17" cy="25" r="3" fill="#F2C641" stroke="#231F2A" stroke-width="1.3"/></g>' +
      '<g transform="rotate(10 30 38)"><rect x="20" y="11" width="19" height="27" rx="2.6" fill="#D9CDB4" stroke="#231F2A" stroke-width="2"/><rect x="20" y="8.5" width="19" height="27" rx="2.6" fill="#FBF6EA" stroke="#231F2A" stroke-width="2"/>' +
      '<path d="M25.6 17.6a3.9 3.9 0 1 1 5.6 3.5c-1.3.7-2 1.5-2 3" fill="none" stroke="#7B5CC8" stroke-width="2.8" stroke-linecap="round"/><circle cx="29.2" cy="28.6" r="1.8" fill="#7B5CC8"/>' +
      '<path d="M22.6 12.5h4" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></g>',
    help: T(
      '<p>Get rid of all your cards. The whole deck is dealt. On your turn put <b>1 to 4 cards</b> face down on the pile and claim they are all of the <b>required rank</b>: aces first, then twos, threes and so on up to kings, and then aces again. The cards do not have to be that rank: you may lie.</p>'
      + '<p>After every play the next player decides: <b>Liar!</b> or <b>Believe</b>. On Liar! the cards just played are turned over. Was it a lie? Then the liar picks up the whole pile. Was it true? Then the caller picks it up. Either way the game goes on with the player after the one who played.</p>'
      + '<p>You win when your hand is empty and your last play survives: if someone calls and it was a lie, you pick up the pile and play on. Believing someone on their last cards means they win, so think twice.</p>'
      + '<p><b>Tips</b>: count what you hold. If you hold three sevens, nobody can honestly play two. Lie with the ranks you will need last.</p>'
      + '<h3>Variants</h3><ul><li><b>Near rank</b>: claim the same rank as the last claim, one higher or one lower.</li><li><b>Anyone may call</b>: after a play every other player in turn order may call Liar!, not just the next one.</li><li><b>More computers</b>: play against 2 to 4 computers at once.</li></ul>'
      + '<p>Playing together on one device, hand the device over when it says so, so nobody sees anyone else\'s cards.</p>',
      '<p>Raak al je kaarten kwijt. Alle kaarten worden gedeeld. Leg in je beurt <b>1 tot 4 kaarten</b> dicht op de stapel en zeg dat ze allemaal van de <b>gevraagde waarde</b> zijn: eerst azen, dan tweeën, drieën en zo verder tot heren, en dan weer azen. De kaarten hoeven niet echt die waarde te hebben: je mag liegen.</p>'
      + '<p>Na elke beurt beslist de volgende speler: <b>Liegen!</b> of <b>Geloven</b>. Bij Liegen! worden de net gelegde kaarten omgedraaid. Was het gelogen? Dan pakt de leugenaar de hele stapel. Was het waar? Dan pakt degene die riep de stapel. Daarna gaat het spel verder bij de speler na degene die legde.</p>'
      + '<p>Je wint als je hand leeg is en je laatste beurt overeind blijft: roept iemand Liegen! en was het gelogen, dan pak je de stapel en speel je door. Geloof je iemand bij zijn laatste kaarten, dan wint die, dus denk goed na.</p>'
      + '<p><b>Tips</b>: tel wat je zelf hebt. Heb jij drie zevens, dan kan niemand eerlijk twee zevens leggen. Lieg met de waarden die je pas het laatst nodig hebt.</p>'
      + '<h3>Varianten</h3><ul><li><b>Waarde ernaast</b>: zeg dezelfde waarde als de vorige, één hoger of één lager.</li><li><b>Iedereen mag roepen</b>: na een beurt mag elke andere speler om de beurt Liegen! roepen, niet alleen de volgende.</li><li><b>Meer computers</b>: speel tegen 2 tot 4 computers tegelijk.</li></ul>'
      + '<p>Samen op één toestel geef je het toestel door als dat gevraagd wordt, zodat niemand elkaars kaarten ziet.</p>'),
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Move between cards and buttons', 'Tussen kaarten en knoppen bewegen') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap cards in your hand', 'Tik kaarten in je hand aan'), do: T('Select or deselect a card', 'Kaart kiezen of terugleggen') },
      { keys: 'P', pad: 'X', touch: T('Tap Play', 'Tik op Leggen'), do: T('Play the selected cards', 'De gekozen kaarten leggen') },
      { keys: 'L', pad: 'Y', touch: T('Tap Liar!', 'Tik op Liegen!'), do: T('Call Liar!', 'Liegen! roepen') },
      { keys: 'B', pad: 'B', touch: T('Tap Believe', 'Tik op Geloven'), do: T('Believe the claim', 'De bewering geloven') },
    ],
    players: { min: 2, max: 6 },
    options: [
      { key: 'ranks', label: T('Ranks', 'Waarden'), choices: [['up', T('One up', 'Eén omhoog')], ['near', T('Near rank', 'Waarde ernaast')]], def: 'up' },
      { key: 'callers', label: T('Who may call', 'Wie mag roepen'), choices: [['next', T('Next player', 'Volgende speler')], ['all', T('Anyone', 'Iedereen')]], def: 'next' },
    ],
    tune: TUNE,
    score: { unit: 'points', better: 'max' },
    tutorial: {
      options: { ranks: 'up', callers: 'next' },
      seed: 2026,
      steps: [
        { target: '.ch-table', text: T('Cards go face down on the pile. The yellow chip says which rank you must claim now.', 'Kaarten gaan dicht op de stapel. Het gele label zegt welke waarde je nu moet melden.') },
        { target: '.ch-hand', waitFor: 'select', text: T('Tap one to four cards. They do not have to be that rank: you may lie.', 'Tik één tot vier kaarten aan. Ze hoeven niet van die waarde te zijn: je mag liegen.') },
        { target: '.ch-play', waitFor: 'play', text: T('Tap Play to put them down and make your claim.', 'Tik op Leggen om ze neer te leggen en je bewering te doen.') },
        { target: '.ch-table', text: T('Now the next player may call Liar! A caught liar picks up the whole pile; if it was true, the caller does.', 'Nu mag de volgende Liegen! roepen. Een betrapte leugenaar pakt de hele stapel; was het waar, dan pakt de roeper hem.') },
        { text: T('When it is your turn to decide, tap Liar! or Believe. Empty your hand first to win. Good luck!', 'Ben jij aan de beurt om te beslissen, tik dan op Liegen! of Geloven. Wie als eerste zijn hand leeg heeft, wint. Succes!') },
      ],
    },
    achievements: [
      { id: 'poker', name: T('Poker face', 'Pokerface'), desc: T('Win after lying at least three times without being caught.', 'Win na minstens drie keer liegen zonder betrapt te worden.'), icon: 'starFill', test: (e) => !!(e.data && e.data.won && e.data.lies >= 3 && e.data.caught === 0) },
      { id: 'honest', name: T('Honest to the end', 'Eerlijk duurt het langst'), desc: T('Win without telling a single lie.', 'Win zonder één keer te liegen.'), icon: 'flag', test: (e) => !!(e.data && e.data.won && e.data.lies === 0) },
      { id: 'detective', name: T('Lie detector', 'Leugendetector'), desc: T('Catch three lies in one game.', 'Betrap drie leugens in één potje.'), icon: 'bolt', test: (e) => !!(e.data && e.data.catches >= 3) },
      { id: 'avalanche', name: T('Avalanche', 'Lawine'), desc: T('Make someone pick up a pile of 15 cards or more.', 'Laat iemand een stapel van 15 kaarten of meer pakken.'), icon: 'flame', test: (e) => !!(e.data && e.data.big >= 15) },
      { id: 'brazen', name: T('Brazen finish', 'Brutaal uit'), desc: T('Go out on a lie.', 'Ga uit met een leugen.'), icon: 'medal', test: (e) => !!(e.data && e.data.lastLie) },
      { id: 'table', name: T('Full table', 'Volle tafel'), desc: T('Beat four computers at once.', 'Win van vier computers tegelijk.'), icon: 'crown', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.players >= 5) },
      { id: 'streak', name: T('Silver tongue', 'Gladde prater'), desc: T('Beat the computer three times in a row.', 'Win drie keer op rij van de computer.'), icon: 'trophy', test: () => App.records('cheat').get('stat:streak', 0) >= 3 },
    ],
    rules,
    css: `
    .ch { width: 100%; max-width: 760px; display: flex; flex-direction: column; align-items: center; gap: 12px; position: relative; --rv: 1; }
    .ch-table { width: 100%; max-width: 560px; display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 16px; padding: 18px 14px; border-radius: 22px; min-height: 150px;
      background: radial-gradient(ellipse at 50% 40%, rgba(255,255,255,.08), transparent 70%), var(--p-felt);
      border: 9px solid var(--p-wood-d); box-shadow: 0 0 0 2px var(--ill-ink), inset 0 0 0 2px var(--ill-ink), inset 0 4px 0 2px rgba(0,0,0,.18), 0 6px 0 2px var(--ill-shadow); }
    .ch-pile { position: relative; width: 56px; height: 80px; flex: none; display: flex; flex-direction: column; align-items: center; }
    .ch-pile .ch-card { position: absolute; top: 0; left: 0; }
    .ch-pile small { position: absolute; bottom: -22px; white-space: nowrap; font-size: 12px; font-weight: 650; color: var(--p-paper); background: rgba(0,0,0,.25); padding: 1px 8px; border-radius: 99px; font-variant-numeric: tabular-nums; }
    .ch-pile .ch-card.in { animation: ch-in .35s var(--ease) both; }
    .ch-side { display: flex; flex-direction: column; gap: 6px; align-items: flex-start; min-width: 0; }
    .ch-chip { display: inline-flex; align-items: center; gap: 6px; min-height: 26px; padding: 2px 10px; border-radius: 99px; background: var(--p-paper); border: 2px solid var(--ill-ink); box-shadow: 0 2px 0 rgba(0,0,0,.25); font-size: 12.5px; font-weight: 650; color: var(--ill-ink); }
    .ch-chip.need { background: var(--p-yellow); font-size: 14px; }
    .ch-chip.claim { animation: pop .25s var(--ease); }
    .ch-chip.old { opacity: .7; box-shadow: none; }
    .ch-reveal { display: flex; flex-direction: column; align-items: center; gap: 6px; }
    .ch-reveal.old { opacity: .55; transform: scale(.85); }
    .ch-reveal .row { display: flex; gap: 4px; perspective: 400px; }
    .ch-reveal .ch-card { width: 44px; height: 64px; }
    .ch-reveal .ch-card .tl { font-size: 13px; }
    .ch-reveal.flip .ch-card { animation: ch-flip calc(.55s * var(--rv)) var(--ease) both; }
    .ch-reveal .ch-card.bad { box-shadow: 0 0 0 3px var(--p-red), 0 3px 0 rgba(35,31,42,.28); }
    .ch-stamp { font-weight: 850; font-size: 15px; letter-spacing: .02em; padding: 2px 10px; border-radius: 8px; border: 2px solid var(--ill-ink); background: var(--p-green); color: var(--p-paper); transform: rotate(-4deg); }
    .ch-stamp.lie { background: var(--p-red); }
    .ch-reveal.flip .ch-stamp { animation: ch-stamp calc(.4s * var(--rv)) var(--ease) both; animation-delay: calc(.45s * var(--rv)); }
    .ch-reveal small { color: var(--p-paper); font-size: 12px; text-align: center; max-width: 180px; }
    .ch-card { width: 56px; height: 80px; border-radius: 8px; background: var(--p-paper); border: 2px solid var(--ill-ink); box-shadow: 0 3px 0 rgba(35,31,42,.28); color: var(--ill-ink); position: relative; flex: none; padding: 0; font: inherit; user-select: none; }
    .ch-card.red { color: var(--p-red); }
    .ch-card .tl { position: absolute; top: 4px; left: 4px; display: flex; flex-direction: column; align-items: center; line-height: 1; font-weight: 800; font-size: 15px; letter-spacing: -.05em; }
    .ch-card .su { width: 11px; height: 11px; margin-top: 2px; }
    .ch-card .pip { position: absolute; inset: 0; display: grid; place-items: center; padding-top: 6px; }
    .ch-card .pip .big { width: 46%; height: auto; }
    .ch-card .pip b { font-size: 24px; font-weight: 850; }
    .ch-card.back { background-color: var(--p-red); background-image: radial-gradient(circle at 50% 50%, var(--p-yellow) 0 6px, var(--ill-ink) 6.5px 8px, transparent 8.5px), repeating-linear-gradient(45deg, rgba(246,235,211,.35) 0 1.5px, transparent 1.5px 7px);
      box-shadow: inset 0 0 0 3px var(--p-paper), inset 0 0 0 4.5px var(--ill-ink), 0 3px 0 rgba(35,31,42,.28); }
    .ch-card.empty { background: transparent; border: 2px dashed rgba(255,255,255,.35); box-shadow: none; }
    .ch-hand { display: flex; flex-wrap: wrap; justify-content: center; row-gap: 14px; width: 100%; max-width: 720px; padding: 14px 8px 4px 34px; min-height: 110px; }
    .ch-hand > .ch-card { margin-left: -28px; transition: transform .15s var(--ease), box-shadow .15s; }
    .ch-hand button.ch-card { cursor: pointer; }
    @media (hover: hover) { .ch-hand button.ch-card:hover { transform: translateY(-4px); } }
    .ch-hand .ch-card[aria-pressed="true"] { transform: translateY(-12px); box-shadow: 0 0 0 3px var(--p-yellow), 0 0 0 5px var(--ill-ink), 0 6px 0 3px rgba(35,31,42,.22); }
    .ch-hand .ch-card.new { animation: ch-deal .4s var(--ease) both; }
    .ch-hand.wait .ch-card { filter: saturate(.8); }
    .ch-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; align-items: center; min-height: 40px; }
    .ch-ranks { display: flex; gap: 4px; }
    .ch-ranks button { min-width: 40px; }
    .ch-ranks button[aria-pressed="true"] { background: var(--p-yellow); color: var(--ill-ink); border-color: var(--ill-ink); }
    .ch-liar { background: var(--p-red); color: var(--p-paper); border-color: var(--ill-ink); }
    .ch-note { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; max-width: 520px; }
    .ch-note b { color: var(--ink); }
    .ch-cover { width: 100%; max-width: 420px; padding: 22px; border-radius: 18px; border: 1px dashed var(--line-2); display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
    .ch-cover .av { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; font-size: 26px; background: color-mix(in srgb, var(--pc) 18%, var(--surface-2)); box-shadow: 0 0 0 3px var(--pc); }
    .ch-cover h3 { margin: 4px 0 0; font-size: 18px; }
    .ch-cover p { margin: 0; color: var(--muted); font-size: 13.5px; }
    @keyframes ch-in { from { transform: translateY(46px) scale(.9); opacity: 0; } }
    @keyframes ch-deal { from { transform: translateY(-24px) scale(.9); opacity: 0; } }
    @keyframes ch-flip { from { transform: rotateY(180deg); background: var(--p-red); color: transparent; } 50% { color: transparent; } }
    @keyframes ch-stamp { from { transform: scale(1.8) rotate(-12deg); opacity: 0; } }
    @media (max-width: 420px) {
      .ch-table { gap: 12px; padding: 14px 10px; }
      .ch-card, .ch-pile { width: 50px; height: 72px; }
      .ch-hand { padding-left: 30px; }
      .ch-hand > .ch-card { margin-left: -26px; }
    }
    @media (prefers-reduced-motion: reduce) { .ch-reveal.flip .ch-card, .ch-reveal.flip .ch-stamp, .ch-pile .ch-card.in, .ch-hand .ch-card.new, .ch-chip.claim { animation: none; } }
    `,

    view: {
      mount(el, api) {
        const { h } = api.ctx;
        track = null; final = null;
        const wrap = h('div', { class: 'ch' });
        const table = h('div', { class: 'ch-table', 'aria-label': T('Table', 'Tafel') });
        const note = h('div', { class: 'ch-note', 'aria-live': 'polite' });
        const handEl = h('div', { class: 'ch-hand', 'aria-label': T('Your cards', 'Jouw kaarten') });
        const actions = h('div', { class: 'ch-actions' });
        wrap.append(table, note, handEl, actions);
        el.appendChild(wrap);
        const rv = api.ctx.tune ? api.ctx.tune('reveal') : 1;
        wrap.style.setProperty('--rv', String(rv || 1));

        let viewer = null, coverFor = null, coverTimer = null, prevS = null, lastInfo = null, shownHand = null, shownSeat = null;
        let picked = [], pickKey = '', pickR = null, canActNow = false;
        const name = (i) => lastInfo.players[i].name;

        function face(c) {
          const r = rk(c), su = suit(c);
          return h('div', { class: 'ch-card' + (isRed(c) ? ' red' : ''), 'aria-label': cardName(c) },
            h('span', { class: 'tl', html: showRank(r) + suitSvg(su) }),
            h('span', { class: 'pip', html: r >= 10 ? '<b>' + showRank(r) + '</b>' : suitSvg(su, 'big') }));
        }
        const back = () => h('div', { class: 'ch-card back', 'aria-hidden': 'true' });
        const seatFixed = (info) => {
          if (info.localSeat != null) return info.localSeat;
          const humans = info.players.map((p, i) => (p.ai ? -1 : i)).filter((i) => i >= 0);
          return humans.length === 1 ? humans[0] : null;
        };
        const canAct = () => canActNow && api.myTurn();
        function doMove(m) {
          if (!canAct()) return;
          if (api.move(m) && m.c) api.ctx.tutorialStep('play');
        }

        function describe(s) {
          const L = s.log;
          if (!L) return '';
          if (L.a === 'play') return name(L.p) + T(' claims ', ' zegt ') + claimText(L.k, L.r) + '.';
          if (L.a === 'ok') return name(L.by) + T(' believes it.', ' gelooft het.');
          const head = name(L.by) + T(' calls Liar! ', ' roept Liegen! ');
          return head + (L.lie ? T('It was a lie: ', 'Het was gelogen: ') : T('It was true: ', 'Het was waar: ')) + name(L.taker) + T(' picks up ', ' pakt ') + L.n + (L.n === 1 ? T(' card.', ' kaart.') : T(' cards.', ' kaarten.'));
        }

        function drawTable(s, info) {
          const n = sumCards(s.pile);
          const fresh = prevS && prevS !== s && s.log && s.log.a === 'play';
          const backs = Array.from({ length: Math.min(4, n) }, (_, i) => { const b = back(); b.style.transform = 'translate(' + i * 2 + 'px,' + -i * 2 + 'px) rotate(' + ((i * 7) % 9 - 4) + 'deg)'; if (fresh && i === Math.min(4, n) - 1) b.classList.add('in'); return b; });
          const pile = h('div', { class: 'ch-pile', 'aria-label': T('Pile: ', 'Stapel: ') + n }, n ? backs : h('div', { class: 'ch-card empty' }), h('small', null, n + (n === 1 ? T(' card', ' kaart') : T(' cards', ' kaarten'))));
          const side = h('div', { class: 'ch-side' });
          const over = !!info.result;
          if (!over) {
            const need = allowed(s).map(showRank).join(' / ');
            if (s.ph === 'play') side.append(h('span', { class: 'ch-chip need' }, T('Claim: ', 'Melden: ') + need));
            else side.append(h('span', { class: 'ch-chip need claim' }, name(s.claim.p) + ': ' + s.claim.k + ' × ' + showRank(s.claim.r)));
          }
          s.pile.slice(s.ph === 'call' ? -4 : -3, s.ph === 'call' ? -1 : undefined).reverse().forEach((e) => side.append(h('span', { class: 'ch-chip old' }, name(e.p) + ': ' + e.c.length + ' × ' + showRank(e.r))));
          const kids = [pile, side];
          if (s.last) {
            const L = s.last, isNew = s.log && s.log.a === 'call';
            const flip = isNew && prevS && prevS !== s && prevS.last !== s.last;
            kids.push(h('div', { class: 'ch-reveal' + (isNew ? '' : ' old') + (flip ? ' flip' : ''), 'aria-label': T('Last call', 'Laatste keer Liegen!') },
              h('div', { class: 'row' }, L.c.map((c, i) => { const e = face(c); if (rk(c) !== L.r) e.classList.add('bad'); e.style.animationDelay = 'calc(' + i * 0.08 + 's * var(--rv))'; return e; })),
              h('span', { class: 'ch-stamp' + (L.lie ? ' lie' : '') }, L.lie ? T('Lie!', 'Gelogen!') : T('True!', 'Waar!')),
              h('small', null, name(L.taker) + T(' picked up ', ' pakte ') + L.n)));
          }
          table.replaceChildren(...kids);
        }

        function cover(s, info) {
          const p = info.players[s.turn];
          handEl.className = 'ch-hand';
          handEl.replaceChildren(h('div', { class: 'ch-cover', style: { '--pc': p.color } },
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
          drawTable(s, info);
          const what = describe(s);
          // who may look?
          let seat = seatFixed(info);
          if (info.replay) seat = s.turn;
          else if (seat == null) {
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
          canActNow = !!info.myTurn && seat === s.turn && !over && !info.replay;
          const playing = canActNow && s.ph === 'play';
          const key = s.total + ':' + seat + ':' + s.ph;
          if (key !== pickKey) { pickKey = key; picked = []; pickR = null; }
          const opts = allowed(s);
          if (pickR == null || !opts.includes(pickR)) pickR = opts[0];
          const max = tn(s, 'max');

          // hand: sorted by rank, then suit
          const hand = s.hands[seat].slice().sort((a, b) => rk(a) - rk(b) || SUITS.indexOf(suit(a)) - SUITS.indexOf(suit(b)));
          picked = picked.filter((c) => hand.includes(c));
          const fresh = new Set(shownSeat === seat && shownHand ? hand.filter((c) => !shownHand.includes(c)) : []);
          handEl.className = 'ch-hand' + (playing ? '' : ' wait');
          handEl.replaceChildren(...hand.map((c, i) => {
            let e;
            if (playing) {
              const on = picked.includes(c);
              e = h('button', { class: 'ch-card' + (isRed(c) ? ' red' : ''), type: 'button', 'aria-label': cardName(c), 'aria-pressed': String(on), onclick: () => {
                if (picked.includes(c)) picked = picked.filter((x) => x !== c);
                else if (picked.length < max) picked = picked.concat(c);
                else { api.ctx.toast(T('At most ' + max + ' cards at once.', 'Hoogstens ' + max + ' kaarten tegelijk.')); return; }
                api.ctx.sfx.tap();
                api.ctx.tutorialStep('select');
                const idx = hand.indexOf(c);
                draw();
                const again = handEl.children[idx];
                if (again) again.focus();
              } }, face(c).childNodes[0], face(c).childNodes[1]);
            } else e = face(c);
            if (fresh.has(c)) { e.classList.add('new'); e.style.animationDelay = Math.min(i, 20) * 0.02 + 's'; }
            return e;
          }));
          shownHand = hand; shownSeat = seat;

          // buttons
          const btns = [];
          if (playing) {
            if (opts.length > 1) {
              btns.push(h('div', { class: 'ch-ranks', role: 'group', 'aria-label': T('Rank to claim', 'Waarde om te melden') }, opts.slice().sort((a, b) => ((a - opts[0] + 14) % 13) - ((b - opts[0] + 14) % 13)).map((r) =>
                h('button', { class: 'btn sm', type: 'button', 'aria-pressed': String(r === pickR), 'aria-label': MANY[r], onclick: () => { pickR = r; draw(); } }, showRank(r)))));
            }
            btns.push(h('button', { class: 'btn primary ch-play', type: 'button', disabled: !picked.length, onclick: () => playPicked() },
              picked.length ? T('Play ', 'Leg ') + claimText(picked.length, pickR) : T('Select cards', 'Kies kaarten')));
          } else if (canActNow && s.ph === 'call') {
            btns.push(h('button', { class: 'btn ch-liar', type: 'button', onclick: () => doMove({ call: 1 }) }, T('Liar!', 'Liegen!')),
              h('button', { class: 'btn ch-ok', type: 'button', onclick: () => doMove({ ok: 1 }) }, T('Believe', 'Geloven')));
          }
          actions.replaceChildren(...btns);

          // explanation
          if (over) note.textContent = what;
          else if (playing) {
            const need = opts.length > 1 ? opts.map((r) => MANY[r]).join(T(' or ', ' of ')) : MANY[opts[0]];
            note.replaceChildren(what ? what + ' ' : '', h('b', null, T('Your turn: put down 1 to ' + max + ' cards as ' + need + '.', 'Jouw beurt: leg 1 tot ' + max + ' kaarten neer als ' + need + '.')));
          } else if (canActNow) {
            const out = !s.hands[s.claim.p].length;
            note.replaceChildren(h('b', null, name(s.claim.p) + T(' claims ', ' zegt ') + claimText(s.claim.k, s.claim.r) + '. '),
              out ? T('Those are their last cards: believe it and they win. ', 'Dat zijn de laatste kaarten: geloof je het, dan wint die. ') : '', T('Liar or believe?', 'Liegen of geloven?'));
          } else note.replaceChildren(what ? what + ' ' : '', h('b', null, name(s.turn)), s.ph === 'call' ? T(' decides…', ' beslist…') : T(' is playing…', ' is aan de beurt…'));
        }
        function playPicked() {
          const s = api.state;
          if (!picked.length || !canAct() || s.ph !== 'play') return;
          const sorted = picked.slice();
          picked = [];
          doMove({ c: sorted, r: pickR });
        }
        api.ctx.keys((e) => {
          if (!canAct()) return;
          const k = e.key.toLowerCase(), s = api.state;
          if (s.ph === 'call' && k === 'l') { e.preventDefault(); doMove({ call: 1 }); }
          else if (s.ph === 'call' && k === 'b') { e.preventDefault(); doMove({ ok: 1 }); }
          else if (s.ph === 'play' && k === 'p') { e.preventDefault(); playPicked(); }
        });
        api.ctx.cleanup(() => clearTimeout(coverTimer));

        return {
          render(s, info) {
            lastInfo = info;
            follow(prevS, s, info);
            if (info.over) final = { s, info };
            // a sound for the outcome of a call, seen from the player on this device
            if (prevS && prevS !== s && s.log && s.log.a === 'call' && s.last !== prevS.last && !info.replay) {
              const me = seatFixed(info);
              if (me != null && me >= 0) {
                if (s.last.taker === me) api.ctx.sfx.bad();
                else if (s.last.by === me || s.last.p === me) api.ctx.sfx.good();
              }
            }
            draw();
            prevS = s;
          },
        };
      },
    },
  });

  /* A custom finish (data for achievements) and playing against 2 to 4 computers. The engine knows one opponent
     against the computer; with more computers the round starts as 'together' with computer players, and the result
     is viewed from the player's side again here (as in js/games/crazy-eights.js). */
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
    // the practice round: you and two easy computers
    if (ctx.session && ctx.session.tutorial) return crowd(root, c, ctx, 2, 0);
    const out = mount0.call(this, root, c);
    if (ctx.mode === 'solo') {
      // an extra choice on the start screen: against 2 to 4 computers
      const setup = root.querySelector('.tb-setup'), first = setup && setup.querySelector('.tb-mode');
      if (setup && first) {
        const { h, icon } = App;
        const saved = +ctx.setting('cpus', 2);
        const n = [2, 3, 4].includes(saved) ? saved : 2;
        const pick = ctx.seg([[2, '2'], [3, '3'], [4, '4']], n, (v) => { ctx.setSetting('cpus', v); ctx.restart(); });
        const btn = h('button', { class: 'tb-mode ch-crowd', onclick: () => { root.replaceChildren(); crowd(root, c, ctx, n, +ctx.option('ai', '1')); } },
          App.shell.art ? App.shell.art('robot', 'tb-art') : h('div', { class: 'gi', style: { '--c': 'var(--c-cards)' } }, icon('users')),
          h('div', null, h('b', null, T('Against more computers', 'Tegen meer computers')), h('small', null, T('You and ' + n + ' computers at the table', 'Jij en ' + n + ' computers aan tafel'))), icon('arrowR', 'chev'));
        first.after(App.settingsCard([[T('Computers at the table', 'Computers aan tafel'), pick]]), btn);
      }
    }
    return out;
  };
})(window.App);
