/* Bluff Dice (Liar's dice, Perudo): 2 to 6 players, each with dice under a cup that only its owner sees.
   Players take turns bidding "at least Q dice show face F" across all cups. Each bid must be higher: more dice, or the
   same number with a higher face. Ones are wild (they count as every face) unless the bid is on ones; switching to ones
   halves the quantity (rounded up), switching back from ones needs double plus one. Instead of raising you call
   "Bluff!": all cups are lifted, and if the bid was met the caller loses a die, otherwise the bidder does. With the
   option "Spot on" you may also claim the bid is exactly right: if it is, everyone else loses a die, if not, you do.
   The loser starts the next round. The last player with dice wins.

   Moves: { q, f } a bid, { call: 1 } Bluff!, { spot: 1 } Spot on. The dice of every round come from state.seed and the
   round number (mulberry32), so apply() stays pure and At your pace, Nearby, Online and replays all see the same game.
   Cups are hidden in the view only (like js/games/toepen.js): other devices show only their own cup, and together on
   one device a hand-over screen covers the dice between turns. The computer only looks at its own cup: it counts its
   own dice and works out the chance of the rest with a binomial distribution. */
(function (App) {
  'use strict';
  const T = App.T;
  const FACES = [1, 2, 3, 4, 5, 6];
  const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const ONE = [T('one', 'een'), T('two', 'twee'), T('three', 'drie'), T('four', 'vier'), T('five', 'vijf'), T('six', 'zes')];
  const MANY = [T('ones', 'enen'), T('twos', 'tweeën'), T('threes', 'drieën'), T('fours', 'vieren'), T('fives', 'vijven'), T('sixes', 'zessen')];
  const faceWord = (f, q) => (q === 1 ? ONE[f - 1] : MANY[f - 1]);
  const bidText = (q, f) => q + ' × ' + faceWord(f, q);

  /* Sandbox values (tune, docs/game-contract.md): the rules copy them into the state (s.tn). */
  const pct = (v) => Math.round(v * 100) + '%';
  const TUNE = [
    { key: 'dice', name: T('Dice per player', 'Stenen per speler'), desc: T('How many dice everyone starts with.', 'Met hoeveel stenen iedereen begint.'), min: 2, max: 6, step: 1, def: 5, restart: true },
    { key: 'bluff', name: T('Computer bluffing', 'Bluffen van de computer'), desc: T('How often the computer bids on a face it does not have.', 'Hoe vaak de computer biedt op een getal dat hij niet heeft.'), min: 0, max: 3, step: 0.25, def: 1, restart: true, fmt: pct },
    { key: 'bold', name: T('Computer daring', 'Durf van de computer'), desc: T('How high the computer dares to bid before it calls Bluff.', 'Hoe hoog de computer durft te bieden voordat hij Bluf roept.'), min: 0.6, max: 1.5, step: 0.1, def: 1, restart: true, fmt: pct },
    { key: 'pace', name: T('Pause after a reveal', 'Pauze na het onthullen'), desc: T('How long the table waits after the cups are lifted.', 'Hoe lang de tafel wacht nadat de bekers zijn opgetild.'), min: 0.3, max: 2.5, step: 0.1, def: 1, feel: true, fmt: pct },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.filter((t) => !t.feel).map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));

  /* deterministic rng (mulberry32), seeded from the state */
  function srng(seed) {
    let s = seed >>> 0;
    return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const active = (s) => s.dice.map((d, i) => (d > 0 ? i : -1)).filter((i) => i >= 0);
  const nextActive = (s, p) => { for (let k = 1; k <= s.n; k++) { const q = (p + k) % s.n; if (s.dice[q] > 0) return q; } return p; };
  const matches = (d, f, wild) => d === f || (wild && f !== 1 && d === 1);
  const count = (cups, f, wild) => cups.reduce((a, c) => a + c.filter((d) => matches(d, f, wild)).length, 0);

  /** Roll every cup for the next round: the dice come from the seed and the round number. */
  function roll(s) {
    s.rd++;
    const r = srng((s.seed ^ Math.imul(s.rd + 1, 0x9e3779b1)) >>> 0);
    s.cups = s.dice.map((k) => Array.from({ length: k }, () => 1 + Math.floor(r() * 6)).sort((a, b) => a - b));
    s.bid = null;
    s.hist = [];
  }

  /** Is the bid (q, f) higher than the current bid? */
  function higher(s, q, f) {
    const b = s.bid;
    if (!b) return !(s.wild && f === 1); // with wild ones you cannot open on ones
    if (!s.wild) return q > b.q || (q === b.q && f > b.f);
    if (b.f !== 1 && f !== 1) return q > b.q || (q === b.q && f > b.f);
    if (b.f !== 1) return q >= Math.ceil(b.q / 2); // to ones: half, rounded up
    if (f === 1) return q > b.q;
    return q >= b.q * 2 + 1; // from ones: double plus one
  }
  /** The lowest legal quantity for face f, or 0 when there is none. */
  function minQ(s, f) {
    const total = sum(s.dice);
    for (let q = 1; q <= total; q++) if (higher(s, q, f)) return q;
    return 0;
  }

  /** Lift the cups: the bid stands or falls, losers lose a die, and the next round starts (or the game ends). */
  function resolve(s, kind) {
    const b = s.bid, me = s.turn, n = count(s.cups, b.f, s.wild);
    let ok, losers;
    if (kind === 'call') { ok = n >= b.q; losers = [ok ? me : b.p]; }
    else { ok = n === b.q; losers = ok ? active(s).filter((i) => i !== me) : [me]; }
    const out = [];
    for (const i of losers) { s.dice[i]--; s.lost[i]++; if (!s.dice[i]) out.push(i); }
    s.last = { rd: s.rd, kind, by: me, bid: { q: b.q, f: b.f, p: b.p }, n, ok, losers, out, cups: s.cups, wild: s.wild };
    s.log.push({ a: kind, p: me, ok, n, losers, out });
    for (const i of out) s.log.push({ a: 'out', p: i });
    const left = active(s);
    if (left.length <= 1) { s.turn = left.length ? left[0] : me; s.log.push({ a: 'win', p: s.turn }); return; }
    let start = kind === 'call' ? losers[0] : me;
    if (!s.dice[start]) start = nextActive(s, start);
    roll(s);
    s.turn = start;
    s.log.push({ a: 'round', p: start });
  }

  const rules = {
    setup(rng, options, n) {
      n = Math.max(2, Math.min(6, n || 2));
      const o = options || {};
      const tune = tuneOf(o);
      const start = Math.max(2, Math.min(6, Math.round(tune.dice)));
      const s = { n, wild: o.wild !== 'plain', spot: o.spot === 'on', tn: tune, start, dice: Array(n).fill(start), lost: Array(n).fill(0), seed: (rng.int(2147483647) + 1) >>> 0, rd: 0, turn: 0, bid: null, hist: [], cups: [], last: null, log: [] };
      roll(s);
      return s;
    },
    moves(s) {
      if (rules.result(s)) return [];
      const out = [], total = sum(s.dice);
      for (let q = 1; q <= total; q++) for (const f of FACES) if (higher(s, q, f)) out.push({ q, f });
      if (s.bid) { out.push({ call: 1 }); if (s.spot) out.push({ spot: 1 }); }
      return out;
    },
    apply(s0, m) {
      const s = clone(s0);
      s.log = [];
      if (m.call || m.spot) { resolve(s, m.call ? 'call' : 'spot'); return s; }
      s.bid = { q: m.q, f: m.f, p: s.turn };
      s.hist.push([s.turn, m.q, m.f]);
      s.log.push({ a: 'bid', p: s.turn, q: m.q, f: m.f });
      s.turn = nextActive(s, s.turn);
      return s;
    },
    result(s) {
      const left = active(s);
      return left.length > 1 ? null : { winner: left.length ? left[0] : -1 };
    },
    score: (s, i) => s.dice[i],
    /** Against the computer: a win scores 100 plus 20 per die left; a loss 5 per die you took (at most 90). */
    points(s, seat) {
      const r = rules.result(s);
      if (r && r.winner === seat) return 100 + 20 * s.dice[seat];
      return Math.min(90, 5 * sum(s.lost.filter((_, i) => i !== seat)));
    },
    ai: (s, level, rng) => think(s, level == null ? cpuLevel : level, rng).move,
    _ld: { higher, minQ, count, roll },
  };

  /* ---------- the computer ----------
     It only looks at its own cup. For a bid on face f it counts its own matching dice (with wild ones) and works out
     the chance that the unknown dice make up the rest: each unknown die matches with chance 1/3 (wild ones) or 1/6,
     so the count is binomial. Normal and hard computers also give the bidder some credit: whoever bids a face
     probably holds one or two. It calls Bluff when the bid is less likely to be true than its own best raise is to
     survive, says Spot on when an exact count is likely, and now and then bids on a face it does not have. */
  let cpuLevel = 1; // used when the engine passes no level (a table with several computers)
  const choose = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1); return r; };
  const pmf = (n, p, k) => (k < 0 || k > n ? 0 : choose(n, k) * p ** k * (1 - p) ** (n - k));
  function tail(n, p, k) { if (k <= 0) return 1; if (k > n) return 0; let t = 0; for (let i = k; i <= n; i++) t += pmf(n, p, i); return Math.min(1, t); }

  function think(s, level, rng) {
    const ms = rules.moves(s);
    if (!ms.length) return { move: null };
    level = Math.max(0, Math.min(2, Math.round(+level) || 0));
    const me = s.turn, mine = s.cups[me], total = sum(s.dice), U = total - mine.length;
    const bold = tn(s, 'bold'), bluffy = tn(s, 'bluff');
    const noise = [0.2, 0.08, 0.03][level];
    const p1 = (f) => (s.wild && f !== 1 ? 1 / 3 : 1 / 6);
    const have = (f) => mine.filter((d) => matches(d, f, s.wild)).length;
    // chance that at least q dice show f, when c of the unknown dice are believed to show f
    const atLeast = (q, f, c) => tail(Math.max(0, U - c), p1(f), q - have(f) - c);
    const exactly = (q, f, c) => pmf(Math.max(0, U - c), p1(f), q - have(f) - c);
    const find = (q, f) => ms.find((m) => m.q === q && m.f === f) || null;
    const bids = ms.filter((m) => m.q);

    if (!s.bid) {
      // open on the face it holds most of, at a little under the expected count
      const faces = FACES.filter((f) => !(s.wild && f === 1));
      let f = faces.reduce((a, b) => (have(b) + rng.next() * 0.9 > have(a) + rng.next() * 0.9 ? b : a));
      let why = 'open';
      if (rng.chance(bluffy * [0.08, 0.12, 0.16][level])) { f = faces.reduce((a, b) => (have(b) < have(a) ? b : a)); why = 'bluff'; }
      const want = (have(f) + U * p1(f)) * [0.6, 0.72, 0.8][level] * bold;
      const q = Math.max(1, Math.min(total, Math.floor(want)));
      return { move: find(q, f) || bids[0], why };
    }

    const b = s.bid;
    const credit = b.p === me ? 0 : [0, 0.5, 1][level] * (s.dice[b.p] >= 2 ? 1 : 0.5);
    const truth = (1 - credit) * atLeast(b.q, b.f, 0) + credit * atLeast(b.q, b.f, 1);
    const pt = Math.max(0, Math.min(1, truth + (rng.next() - 0.5) * 2 * noise));
    // the cheapest raise on each face, and how likely it is to hold
    const cheapest = {};
    for (const m of bids) if (!cheapest[m.f] || m.q < cheapest[m.f].q) cheapest[m.f] = m;
    const cands = Object.values(cheapest).map((m) => ({ m, p: atLeast(m.q, m.f, 0), k: have(m.f) }));
    cands.forEach((c) => (c.score = c.p + 0.03 * c.k + rng.next() * noise));
    cands.sort((x, y) => y.score - x.score);
    let best = cands[0] || null;
    const bestP = best ? best.p : 0;

    if (s.spot) {
      const pe = (1 - credit) * exactly(b.q, b.f, 0) + credit * exactly(b.q, b.f, 1);
      if (pe >= [0.5, 0.4, 0.36][level] && bestP < 0.6) return { move: { spot: 1 }, why: 'spot', p: pe };
    }
    // call when the bid is less likely to be true than a raise is to survive
    const raiseRisk = (1 - bestP) * 0.75 / bold;
    if (!best || pt < raiseRisk) return { move: { call: 1 }, why: 'call', p: pt };

    if (rng.chance(bluffy * [0.08, 0.12, 0.16][level])) {
      const lies = cands.filter((c) => c.k === 0 && c.p >= 0.3);
      if (lies.length) return { move: rng.pick(lies).m, why: 'bluff' };
    }
    if (level === 0 && rng.chance(0.15)) best = rng.pick(cands);
    // a daring computer sometimes pushes one higher on a face it is sure of
    if (best.p > 0.85 && rng.chance(0.25 * bold)) { const up = find(best.m.q + 1, best.m.f); if (up) return { move: up, why: 'push' }; }
    return { move: best.m, why: 'raise', p: best.p };
  }

  /* ---------- levels: ever more and ever stronger computers ---------- */
  const LV = [];
  const add = (k, cpus, ai) => { for (let i = 0; i < k; i++) LV.push([cpus, ai]); };
  add(4, 1, '0'); add(4, 2, '0'); add(4, 1, '1'); add(4, 2, '1'); add(4, 3, '1'); add(3, 3, '2'); add(3, 4, '2'); add(4, 5, '2');
  const AI_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('hard', 'moeilijke') };
  const levels = {
    count: LV.length,
    worlds: [[T('Kitchen table', 'Keukentafel'), 1], [T('Pub table', 'Kroegtafel'), 9], [T('Full table', 'Volle tafel'), 21]],
    get(n) {
      const [cpus, ai] = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      const who = cpus === 1 ? T('the ', 'de ') + AI_TXT[ai] + ' computer' : cpus + ' ' + AI_TXT[ai] + ' computers';
      return {
        options: { cpus, ai, wild: 'wild', spot: 'off' },
        goal: T('Beat ', 'Win van ') + who,
        stars: (r) => (!r.win ? 0 : r.data && r.data.left >= 4 ? 3 : r.data && r.data.left >= 2 ? 2 : 1),
        starsText: T('Win: 1 star. Win with 2 dice left: 2 stars, with 4 dice left: 3 stars.', 'Winnen: 1 ster. Win met 2 stenen over: 2 sterren, met 4 stenen over: 3 sterren.'),
      };
    },
  };

  /* ---------- facts for levels and achievements ---------- */
  let track = null, final = null;
  let hold = 0; // extra pause before the next computer move, set by the view (see game.mount below)
  const seatOf = (info) => { if (info.localSeat === -1) return null; if (info.localSeat != null) return info.localSeat; const hs = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0); return hs.length === 1 ? hs[0] : null; };
  function follow(L, me) {
    if (me == null || !L) return;
    if (!track) track = { caught: 0, trap: 0, spot: 0 };
    if (L.kind === 'call' && L.by === me && !L.ok) track.caught++;
    if (L.kind === 'call' && L.bid.p === me && L.ok) track.trap++;
    if (L.kind === 'spot' && L.by === me && L.ok) track.spot++;
  }
  function collect(ctx, fin) {
    if (!fin) return {};
    const { s, info } = fin, r = info.result || {}, me = seatOf(info);
    const vsAI = info.players.some((p) => p.ai);
    if (me == null) return { vsAI, players: s.n };
    const t = track || {};
    const d = { vsAI, players: s.n, won: r.winner === me, left: s.dice[me], lost: s.lost[me], caught: t.caught || 0, trap: t.trap || 0, spot: t.spot || 0 };
    if (vsAI && !ctx.sandbox) ctx.setStat('streak', d.won ? ctx.stat('streak', 0) + 1 : 0);
    return d;
  }

  const HELP_EN = '<p>Everyone has dice under a cup. You only see your own. Together you bid on <b>all the dice on the table</b>: a bid such as <b>3 × fives</b> means "there are at least three fives under all the cups together".</p>'
    + '<h3>Bidding</h3><p>On your turn you either raise the bid or call <b>Bluff!</b> A raise is more dice (4 × twos after 3 × fives) or the same number with a higher face (3 × sixes after 3 × fives).</p>'
    + '<h3>Ones are wild</h3><p>A one counts as every face, so 2 × fours is met by a four and a one. A bid on ones only counts the ones. To switch to ones you may halve the number, rounded up (5 × sixes → 3 × ones); to switch back you need double plus one (3 × ones → 7 × anything). You cannot open a round on ones. With the option <b>Ones: normal</b> a one is just a one.</p>'
    + '<h3>Bluff!</h3><p>Think the bid is too high? Call Bluff: all cups are lifted and the dice are counted. Is the bid met, the caller loses a die; if not, the bidder does. The loser starts the next round and everyone rolls again.</p>'
    + '<h3>Spot on</h3><p>With this option on you may also say the bid is <b>exactly</b> right. Are there exactly that many, everyone else loses a die; if not, you lose one.</p>'
    + '<p>Without dice you are out. The last player with dice wins.</p>'
    + '<h3>The computer</h3><p>The computer only looks at its own cup. It counts its own dice and works out how many the others probably have (a third of the unknown dice for a face with wild ones). It calls Bluff when a bid is unlikely, and bluffs itself now and then. Hard computers also guess that whoever bids a face holds some of it.</p>'
    + '<p>Playing together on one device, hand the device over when the screen asks, so nobody sees anyone else\'s dice.</p>';
  const HELP_NL = '<p>Iedereen heeft stenen onder een beker. Je ziet alleen je eigen stenen. Samen bied je op <b>alle stenen op tafel</b>: een bod als <b>3 × vijven</b> betekent "onder alle bekers samen liggen minstens drie vijven".</p>'
    + '<h3>Bieden</h3><p>Als je aan de beurt bent, verhoog je het bod of roep je <b>Bluf!</b> Verhogen is meer stenen (4 × tweeën na 3 × vijven) of hetzelfde aantal met een hoger getal (3 × zessen na 3 × vijven).</p>'
    + '<h3>Enen zijn joker</h3><p>Een een telt als elk getal, dus 2 × vieren klopt met een vier en een een. Een bod op enen telt alleen de enen. Naar enen overstappen mag met de helft, naar boven afgerond (5 × zessen → 3 × enen); terug van enen moet het dubbele plus één (3 × enen → 7 × iets anders). Een ronde openen op enen mag niet. Met de optie <b>Enen: gewoon</b> is een een gewoon een een.</p>'
    + '<h3>Bluf!</h3><p>Denk je dat het bod te hoog is? Roep Bluf: alle bekers gaan omhoog en de stenen worden geteld. Klopt het bod, dan verliest wie Bluf riep een steen; anders verliest de bieder er een. Wie verliest, begint de volgende ronde en iedereen gooit opnieuw.</p>'
    + '<h3>Precies</h3><p>Met deze optie aan mag je ook zeggen dat het bod <b>precies</b> klopt. Liggen er precies zoveel, dan verliest iedereen behalve jij een steen; anders verlies jij er een.</p>'
    + '<p>Zonder stenen lig je eruit. Wie als laatste nog stenen heeft, wint.</p>'
    + '<h3>De computer</h3><p>De computer kijkt alleen onder zijn eigen beker. Hij telt zijn eigen stenen en rekent uit hoeveel de anderen er waarschijnlijk hebben (een derde van de onbekende stenen voor een getal met jokerenen). Hij roept Bluf als een bod onwaarschijnlijk is, en bluft zelf af en toe. Moeilijke computers gokken ook dat wie op een getal biedt, er zelf een paar van heeft.</p>'
    + '<p>Samen op één toestel geef je het toestel door als het scherm daarom vraagt, zodat niemand elkaars stenen ziet.</p>';

  /* illustrated tile: a red dice cup tipped over, with two dice in front */
  const K = '#231F2A', O = `stroke="${K}" stroke-width="2" stroke-linejoin="round"`;
  const pip = (x, y) => `<circle cx="${x}" cy="${y}" r="1.6" fill="${K}"/>`;
  const art = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#EE8E33" ${O}/>`
    + '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>'
    + '<ellipse cx="24" cy="41" rx="16" ry="2.6" fill="rgba(35,31,42,.24)"/>'
    + `<g transform="rotate(-18 19 21)"><path d="M10 9.5h18l-3 25H13z" fill="#8E2B25" ${O}/><path d="M10 7h18l-3 25H13z" fill="#D6453D" ${O}/>`
    + `<rect x="8" y="5" width="22" height="5" rx="2" fill="#B83A33" ${O}/><path d="M14 13.5l1.2 14" stroke="rgba(255,255,255,.75)" stroke-width="1.6" stroke-linecap="round"/>`
    + `<path d="M12.5 21h13" stroke="${K}" stroke-width="1.4" opacity=".35"/></g>`
    + `<g transform="rotate(10 33 31)"><rect x="25" y="25.5" width="15" height="15" rx="3.5" fill="#C9BC9F" ${O}/><rect x="25" y="23" width="15" height="15" rx="3.5" fill="#FBF6EA" ${O}/>`
    + pip(29, 27) + pip(36, 27) + pip(32.5, 30.5) + pip(29, 34) + pip(36, 34) + '<path d="M27.5 25.2h3.5" stroke="rgba(255,255,255,.9)" stroke-width="1.3" stroke-linecap="round"/></g>'
    + `<g transform="rotate(-8 15 35)"><rect x="9" y="30.5" width="11" height="11" rx="2.8" fill="#C99A1E" ${O}/><rect x="9" y="28.5" width="11" height="11" rx="2.8" fill="#F2C641" ${O}/>`
    + pip(14.5, 34) + '</g>';

  const game = App.registerBoardGame({
    undo: false,
    id: 'liars-dice',
    name: T('Bluff Dice', 'Blufdobbelen'),
    cat: 'board',
    by: 'IAMichan', // your GitHub username (or a list): shown in the credits and the changelog
    added: '2026-12-13', // the day the game was added
    desc: T('Bid on all the dice under the cups, or call Bluff! The last player with dice wins.', 'Bied op alle stenen onder de bekers, of roep Bluf! Wie als laatste stenen heeft, wint.'),
    tags: 'dice dobbelstenen bluff bluf liars dice perudo beker cup bieden bid',
    icon: '<path d="M4.5 4h10l-1.8 12.5H6.3z"/><path d="M3.5 4h12"/><rect x="13" y="13" width="8" height="8" rx="1.8"/><path d="M15.5 15.5h.01M18.5 18.5h.01"/>',
    art,
    help: T(HELP_EN, HELP_NL),
    players: { min: 2, max: 6 },
    options: [
      { key: 'wild', label: T('Ones', 'Enen'), choices: [['wild', T('Wild', 'Joker')], ['plain', T('Normal', 'Gewoon')]], def: 'wild' },
      { key: 'spot', label: T('Spot on', 'Precies'), choices: [['off', T('Off', 'Uit')], ['on', T('On', 'Aan')]], def: 'off' },
    ],
    controls: [
      { keys: ['Up', 'Down'], pad: 'dpad', touch: T('Tap − or +', 'Tik op − of +'), do: T('More or fewer dice in your bid', 'Meer of minder stenen in je bod') },
      { keys: ['Left', 'Right'], touch: T('Tap a die face', 'Tik op een getal'), do: T('Choose the face of your bid', 'Kies het getal van je bod') },
      { keys: '1-6', do: T('Choose the face directly', 'Kies het getal meteen') },
      { keys: 'Enter', pad: 'A', touch: T('Tap Bid', 'Tik op Bied'), do: T('Place your bid, or go to the next round', 'Plaats je bod, of ga naar de volgende ronde') },
      { keys: 'B', pad: 'X', touch: T('Tap Bluff!', 'Tik op Bluf!'), do: T('Call Bluff on the last bid', 'Roep Bluf over het laatste bod') },
      { keys: 'S', pad: 'Y', touch: T('Tap Spot on', 'Tik op Precies'), do: T('Say the bid is exactly right (option)', 'Zeg dat het bod precies klopt (optie)') },
    ],
    score: { unit: 'points', better: 'max' },
    daily: true,
    levels,
    tune: TUNE,
    tutorial: {
      options: { wild: 'wild', spot: 'off' },
      seed: 2026,
      steps: [
        { target: '.ld-table', text: T('Everyone has dice under a cup. You only see your own; the others only see theirs.', 'Iedereen heeft stenen onder een beker. Jij ziet alleen de jouwe, de anderen alleen die van henzelf.') },
        { target: '.ld-mine', text: T('These are your dice. Ones are wild: they count as every face.', 'Dit zijn jouw stenen. Enen zijn joker: ze tellen als elk getal.') },
        { target: '.ld-box', waitFor: 'bid', text: T('Bid on all dice on the table: pick a number of dice and a face, then tap Bid.', 'Bied op alle stenen op tafel: kies een aantal en een getal, en tik dan op Bied.') },
        { target: '.ld-center', text: T('Each bid must be higher. Think a bid is too high? Call Bluff! and the cups are lifted.', 'Elk bod moet hoger zijn. Vind je een bod te hoog? Roep Bluf! en de bekers gaan omhoog.') },
      ],
    },
    achievements: [
      { id: 'caught', name: T('Lie detector', 'Leugendetector'), desc: T('Call Bluff on a bid that was too high.', 'Roep Bluf bij een bod dat te hoog was.'), icon: 'flag', test: (e) => !!(e.data && e.data.caught > 0) },
      { id: 'trap', name: T('Poker face', 'Pokerface'), desc: T('Get called on a bid that turns out to be true.', 'Krijg Bluf op een bod dat gewoon klopt.'), icon: 'starFill', test: (e) => !!(e.data && e.data.trap > 0) },
      { id: 'spot', name: T('Spot on', 'Precies raak'), desc: T('Win a Spot on call.', 'Win een Precies.'), icon: 'medal', test: (e) => !!(e.data && e.data.spot > 0) },
      { id: 'lastdie', name: T('One die wonder', 'Met één steen'), desc: T('Win with a single die left.', 'Win met nog maar één steen.'), icon: 'flame', test: (e) => !!(e.data && e.data.won && e.data.left === 1) },
      { id: 'flawless', name: T('Untouchable', 'Onaantastbaar'), desc: T('Beat the computer without losing a die.', 'Win van de computer zonder een steen te verliezen.'), icon: 'bolt', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.lost === 0) },
      { id: 'table', name: T('Full table', 'Volle tafel'), desc: T('Beat five computers at once.', 'Win van vijf computers tegelijk.'), icon: 'crown', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.players === 6) },
      { id: 'streak', name: T('Hot hand', 'Gouden hand'), desc: T('Beat the computer three times in a row.', 'Win drie keer op rij van de computer.'), icon: 'trophy', test: () => App.records('liars-dice').get('stat:streak', 0) >= 3 },
    ],
    rules,
    css: `
    .ld { width: 100%; max-width: 640px; display: flex; flex-direction: column; align-items: center; gap: 12px; position: relative; }
    .ld-table { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 12px 10px 14px; border-radius: 22px; box-sizing: border-box;
      background: radial-gradient(ellipse at 50% 40%, rgba(255,255,255,.08), transparent 70%), radial-gradient(rgba(0,0,0,.08) 1px, transparent 1.4px) 0 0 / 5px 5px, var(--p-felt);
      border: 9px solid var(--p-wood-d); box-shadow: 0 0 0 2px var(--ill-ink), inset 0 0 0 2px var(--ill-ink), inset 0 4px 0 2px rgba(0,0,0,.18), 0 6px 0 2px var(--ill-shadow); outline: 2px solid var(--ill-ink); outline-offset: -2px; }
    .ld-top { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
    .ld-chip { display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 10px; border-radius: 99px; background: var(--p-cream); border: 2px solid var(--ill-ink); box-shadow: 0 2px 0 rgba(0,0,0,.25); font-size: 12.5px; font-weight: 650; color: var(--ill-ink); white-space: nowrap; }
    .ld-seats { display: grid; grid-template-columns: repeat(auto-fit, minmax(92px, 1fr)); gap: 10px 8px; width: 100%; }
    .ld-seat { display: flex; flex-direction: column; align-items: center; gap: 5px; min-width: 0; transition: opacity .2s; }
    .ld-seat.gone { opacity: .42; }
    .ld-name { max-width: 100%; padding: 1px 8px; border-radius: 99px; background: rgba(0,0,0,.28); color: var(--p-cream); font-size: 12px; font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; border: 2px solid transparent; box-sizing: border-box; }
    .ld-seat.turn .ld-name { background: var(--p-cream); color: var(--ill-ink); border-color: var(--ill-ink); }
    .ld-seat.lose .ld-name { background: var(--p-red); color: var(--p-cream); border-color: var(--ill-ink); }
    .ld-spot { position: relative; min-height: 46px; width: 100%; display: flex; align-items: flex-end; justify-content: center; }
    .ld-cup { width: 40px; height: 44px; display: block; filter: drop-shadow(0 3px 0 rgba(0,0,0,.25)); }
    .ld-cup .c1 { fill: var(--p-red); stroke: var(--ill-ink); stroke-width: 2; stroke-linejoin: round; }
    .ld-cup .c2 { fill: color-mix(in srgb, var(--p-red) 70%, var(--ill-ink)); stroke: var(--ill-ink); stroke-width: 2; }
    .ld-cup .c3 { fill: none; stroke: rgba(255,255,255,.7); stroke-width: 2; stroke-linecap: round; }
    .ld-spot.mine .ld-cup .c1 { fill: var(--p-blue); }
    .ld-spot.mine .ld-cup .c2 { fill: color-mix(in srgb, var(--p-blue) 70%, var(--ill-ink)); }
    .ld-spot .ld-cup.lift { position: absolute; left: 50%; bottom: 0; margin-left: -20px; animation: ld-lift .6s var(--ease) both; pointer-events: none; }
    .ld-n { position: absolute; right: calc(50% - 30px); top: -2px; min-width: 20px; height: 20px; padding: 0 5px; box-sizing: border-box; border-radius: 99px; background: var(--p-cream); border: 2px solid var(--ill-ink); color: var(--ill-ink); font-size: 11px; font-weight: 800; display: grid; place-items: center; }
    .ld-row { display: flex; flex-wrap: wrap; gap: 3px; justify-content: center; max-width: 100%; }
    .ld-die { --s: 18px; width: var(--s); height: var(--s); display: inline-grid; grid-template: repeat(3, 1fr) / repeat(3, 1fr); padding: calc(var(--s) * .13); border-radius: 24%; box-sizing: border-box; flex: none;
      background: var(--p-paper); border: 1.5px solid var(--ill-ink); box-shadow: 0 2px 0 var(--ill-ink); color: var(--ill-ink); }
    .ld-die i { place-self: center; width: 82%; aspect-ratio: 1; border-radius: 50%; background: currentColor; visibility: hidden; }
    .ld-die i.on { visibility: visible; }
    .ld-die.wild { background: color-mix(in srgb, var(--p-yellow) 45%, var(--p-paper)); }
    .ld-die.hit { background: var(--p-yellow); }
    .ld-die.miss { opacity: .4; }
    .ld-die.pop { animation: ld-pop .35s var(--ease) both; }
    .ld-die.hit.go { animation: ld-hit .4s var(--ease) both; }
    .ld-die.big { --s: 46px; border-width: 2px; box-shadow: inset 0 -3px 0 rgba(35,31,42,.16), 0 3px 0 var(--ill-ink); }
    .ld-die.mid { --s: 30px; border-width: 2px; }
    .ld-center { min-height: 76px; width: 100%; max-width: 420px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; padding: 8px 10px; box-sizing: border-box; border-radius: 16px; background: rgba(0,0,0,.2); color: var(--p-cream); text-align: center; }
    .ld-center small { font-size: 12.5px; opacity: .85; }
    .ld-center .bid { display: inline-flex; align-items: center; gap: 8px; font-size: 26px; font-weight: 800; letter-spacing: -.02em; }
    .ld-center .bid.fresh { animation: pop .3s var(--ease); }
    .ld-center h3 { margin: 0; font-size: 18px; letter-spacing: -.02em; }
    .ld-center .cnt { font-size: 15px; font-weight: 700; }
    .ld-center .cnt b { display: inline-block; min-width: 1.2em; font-size: 22px; color: var(--p-yellow); font-variant-numeric: tabular-nums; }
    .ld-center .verdict { font-size: 14px; font-weight: 700; padding: 3px 10px; border-radius: 99px; background: var(--p-cream); color: var(--ill-ink); border: 2px solid var(--ill-ink); }
    .ld-center .verdict.late { animation: ld-in .3s var(--ease) both; }
    .ld-hist { display: flex; flex-wrap: wrap; gap: 4px; justify-content: center; min-height: 22px; }
    .ld-hist > span { display: inline-flex; align-items: center; gap: 4px; padding: 1px 7px 1px 4px; border-radius: 99px; background: rgba(0,0,0,.24); color: var(--p-cream); font-size: 11.5px; font-weight: 650; }
    .ld-hist > span i.sw { width: 9px; height: 9px; border-radius: 50%; border: 1.5px solid var(--ill-ink); }
    .ld-hist .ld-die { --s: 14px; border-width: 1px; box-shadow: none; padding: 2px; }
    .ld-mine { display: flex; flex-direction: column; align-items: center; gap: 6px; min-height: 22px; }
    .ld-mine > small { font-size: 12px; color: var(--muted); font-weight: 650; text-transform: uppercase; letter-spacing: .06em; }
    .ld-mine .ld-row { gap: 8px; }
    .ld-mine .ld-die.roll { animation: ld-roll .5s cubic-bezier(.3, .7, .3, 1) both; }
    .ld-box { width: 100%; max-width: 420px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .ld-box:empty { display: none; }
    .ld-qty { display: flex; align-items: center; gap: 10px; }
    .ld-qty .btn { width: 44px; height: 44px; padding: 0; font-size: 22px; font-weight: 700; }
    .ld-qty output { min-width: 52px; text-align: center; font-size: 28px; font-weight: 800; font-variant-numeric: tabular-nums; }
    .ld-faces { display: flex; gap: 6px; justify-content: center; flex-wrap: wrap; }
    .ld-face { padding: 4px; border-radius: 12px; border: 2px solid transparent; background: none; cursor: pointer; line-height: 0; }
    .ld-face[aria-pressed="true"] { border-color: var(--ink); background: var(--surface-2); }
    .ld-face:disabled { opacity: .3; cursor: default; }
    .ld-face:focus-visible { outline: 3px solid var(--accent); outline-offset: 1px; }
    .ld-acts { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
    .ld-acts .btn { min-width: 96px; }
    .ld-acts .ld-bluff { background: var(--p-red); color: var(--p-cream); border-color: var(--ill-ink); }
    .ld-note { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; max-width: 520px; display: flex; flex-direction: column; gap: 2px; }
    .ld-note .old { font-size: 12.5px; opacity: .8; }
    .ld-note b { color: var(--ink); }
    .ld-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .ld-cover { width: 100%; max-width: 420px; padding: 22px; border-radius: 18px; border: 1px dashed var(--line-2); display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; animation: fade .25s; box-sizing: border-box; }
    .ld-cover .av { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; font-size: 26px; background: color-mix(in srgb, var(--pc) 18%, var(--surface-2)); box-shadow: 0 0 0 3px var(--pc); }
    .ld-cover h3 { margin: 4px 0 0; font-size: 18px; letter-spacing: -.02em; }
    .ld-cover p { margin: 0; color: var(--muted); font-size: 13.5px; }
    @keyframes ld-lift { 0% { transform: none; opacity: 1; } 60% { opacity: 1; } 100% { transform: translate(14px, -46px) rotate(24deg); opacity: 0; } }
    @keyframes ld-pop { from { transform: translateY(8px) scale(.6); opacity: 0; } }
    @keyframes ld-hit { 0% { transform: none; background: var(--p-paper); } 50% { transform: translateY(-6px) scale(1.18); } 100% { transform: none; } }
    @keyframes ld-in { from { transform: scale(.7); opacity: 0; } }
    @keyframes ld-roll { 0% { transform: translate(-20%, -60%) rotate(-220deg) scale(.7); } 55% { transform: translate(4%, 4%) rotate(20deg); } 100% { transform: none; } }
    @media (prefers-reduced-motion: reduce) { .ld *, .ld-table { animation: none !important; transition: none !important; } }
    @media (max-width: 420px) {
      .ld-table { padding: 10px 6px 12px; border-width: 7px; }
      .ld-seats { grid-template-columns: repeat(auto-fit, minmax(84px, 1fr)); }
      .ld-die.big { --s: 40px; }
      .ld-mine .ld-row { gap: 6px; }
      .ld-center .bid { font-size: 22px; }
    }
    `,
    view: {
      mount(el, api) {
        const { h } = api.ctx;
        track = null; final = null; hold = 0;
        const reduced = App.reducedMotion();
        const wrap = h('div', { class: 'ld' });
        const top = h('div', { class: 'ld-top' });
        const seats = h('div', { class: 'ld-seats' });
        const center = h('div', { class: 'ld-center', 'aria-live': 'off' });
        const hist = h('div', { class: 'ld-hist' });
        const table = h('div', { class: 'ld-table', role: 'group', 'aria-label': T('Dice table', 'Dobbeltafel') }, top, seats, center, hist);
        const mineEl = h('div', { class: 'ld-mine' });
        const box = h('div', { class: 'ld-box' });
        const note = h('div', { class: 'ld-note' });
        const live = h('div', { class: 'ld-sr', 'aria-live': 'polite' });
        wrap.append(table, mineEl, box, note, live);
        el.appendChild(wrap);

        let lastInfo = null, prevS = null, canAct = false;
        let viewer = null, coverFor = null, coverTimer = null;
        let revealRd = null, revealOpen = false, revealT0 = 0, revealTick = null;
        let rolledRd = null, rollShown = false;
        let pq = 1, pf = 2, pickKey = null;
        const lines = [];
        const name = (i) => (lastInfo ? lastInfo.players[i].name : '');
        api.ctx.cleanup(() => { clearTimeout(coverTimer); clearInterval(revealTick); });

        function dieEl(v, cls) {
          return h('span', { class: 'ld-die' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true' }, Array.from({ length: 9 }, (_, i) => h('i', { class: PIPS[v].includes(i) ? 'on' : '' })));
        }
        const CUP = '<svg class="ld-cup" viewBox="0 0 40 44" aria-hidden="true"><path class="c1" d="M8 6h24l-4 34H12z"/><rect class="c2" x="5" y="3" width="30" height="7" rx="3"/><path class="c3" d="M14 15l1.4 18"/></svg>';
        const cupEl = (cls) => { const c = h('span', { html: CUP }).firstChild; c.setAttribute('class', cls || 'ld-cup'); return c; };

        function doMove(m) {
          const want = JSON.stringify(m);
          const legal = api.legal().find((x) => JSON.stringify(x) === want);
          if (!legal || !canAct || !api.myTurn()) { App.sfx.bad(); return false; }
          api.move(legal);
          api.ctx.tutorialStep(legal.q ? 'bid' : 'call');
          return true;
        }

        function describe(L) {
          switch (L.a) {
            case 'bid': return T(name(L.p) + ' bids ' + bidText(L.q, L.f) + '.', name(L.p) + ' biedt ' + bidText(L.q, L.f) + '.');
            case 'call': return T(name(L.p) + ' calls Bluff!', name(L.p) + ' roept Bluf!');
            case 'spot': return T(name(L.p) + ' calls Spot on!', name(L.p) + ' roept Precies!');
            case 'out': return T(name(L.p) + ' is out of dice.', name(L.p) + ' heeft geen stenen meer.');
            case 'round': return T('New round: ' + name(L.p) + ' starts.', 'Nieuwe ronde: ' + name(L.p) + ' begint.');
            case 'win': return T(name(L.p) + ' is the last one with dice.', name(L.p) + ' heeft als laatste nog stenen.');
          }
          return '';
        }
        function verdict(L) {
          const lose = L.losers.map(name).join(', ');
          const there = T(L.n === 1 ? 'There is ' + L.n + '.' : 'There are ' + L.n + '.', 'Er ' + (L.n === 1 ? 'is' : 'zijn') + ' er ' + L.n + '.');
          if (L.kind === 'call') return there + ' ' + (L.ok ? T('The bid holds: ', 'Het bod klopt: ') : T('Bluff! ', 'Bluf! ')) + T(lose + ' loses a die.', lose + ' verliest een steen.');
          return there + ' ' + (L.ok ? T('Spot on! ' + lose + ' each lose a die.', 'Precies! ' + lose + ' verliezen elk een steen.') : T('Not exact: ' + lose + ' loses a die.', 'Niet precies: ' + lose + ' verliest een steen.'));
        }

        /* the reveal: cups lift, matching dice light up one by one, the count runs up and the verdict follows */
        const LIFT = 600;
        function revealPlan(L) {
          const hits = [];
          L.cups.forEach((c, i) => c.forEach((d, j) => { if (matches(d, L.bid.f, L.wild)) hits.push(i + ':' + j); }));
          const step = Math.min(230, 2400 / Math.max(1, hits.length)); // at most about three seconds of counting
          return { hits, step, end: LIFT + hits.length * step + 250 };
        }
        function elapsed() { return reduced ? 1e9 : performance.now() - revealT0; }
        function updateCount() {
          const L = api.state.last;
          const c = center.querySelector('.cnt b'), v = center.querySelector('.verdict');
          if (!L || !c) return;
          const plan = revealPlan(L), t = elapsed();
          const shown = Math.max(0, Math.min(plan.hits.length, Math.floor((t - LIFT) / plan.step) + 1));
          c.textContent = String(t >= plan.end ? L.n : shown);
          if (v) v.hidden = t < plan.end;
          if (t >= plan.end) { clearInterval(revealTick); revealTick = null; }
        }

        function cover(s, info) {
          const p = info.players[s.turn];
          mineEl.replaceChildren(h('div', { class: 'ld-cover', style: { '--pc': p.color } },
            h('div', { class: 'av' }, (App.profile.art && App.profile.art(p.avatar)) || p.name.charAt(0)),
            h('h3', null, T('Hand the device to ', 'Geef het toestel aan ') + p.name),
            h('p', null, T('Only ' + p.name + ' may look under the cup now.', 'Alleen ' + p.name + ' mag nu onder de beker kijken.')),
            h('button', { class: 'btn primary', onclick: () => { viewer = s.turn; coverFor = null; draw(); } }, T('Show my dice', 'Toon mijn stenen'))));
          box.replaceChildren();
        }

        function drawSeats(s, info, seat, rev, showAll) {
          const t = elapsed();
          const plan = rev ? revealPlan(rev) : null;
          seats.replaceChildren(...info.players.map((p, i) => {
            const dice = rev ? rev.cups[i] : showAll ? s.cups[i] : null;
            const has = rev ? dice.length > 0 : s.dice[i] > 0;
            const turn = !rev && !info.result && s.turn === i;
            const lose = rev && rev.losers.includes(i);
            const spot = h('div', { class: 'ld-spot' + (i === seat ? ' mine' : '') });
            const label = [p.name, T(s.dice[i] + (s.dice[i] === 1 ? ' die' : ' dice'), s.dice[i] + (s.dice[i] === 1 ? ' steen' : ' stenen'))];
            if (dice && dice.length) {
              const row = h('div', { class: 'ld-row' }, dice.map((d, j) => {
                let cls = '';
                if (rev) {
                  const k = plan.hits.indexOf(i + ':' + j);
                  if (k >= 0) {
                    cls = 'hit go';
                    const e = dieEl(d, cls);
                    e.style.animationDelay = (LIFT + k * plan.step - t) + 'ms';
                    return e;
                  }
                  cls = t >= LIFT ? 'miss' : '';
                } else if (s.wild && d === 1) cls = 'wild';
                return dieEl(d, cls);
              }));
              spot.append(row);
              if (rev && t < LIFT) { const c = cupEl('ld-cup lift'); c.style.animationDelay = -t + 'ms'; c.addEventListener('animationend', () => c.remove()); spot.append(c); }
              label.push(dice.join(', '));
            } else if (has) {
              spot.append(cupEl('ld-cup'), h('span', { class: 'ld-n', 'aria-hidden': 'true' }, String(s.dice[i])));
            }
            return h('div', { class: 'ld-seat' + (has ? '' : ' gone') + (turn ? ' turn' : '') + (lose ? ' lose' : ''), role: 'group', 'aria-label': label.join(', ') },
              h('span', { class: 'ld-name' }, p.name), spot);
          }));
        }

        function drawCenter(s, info, rev, fresh) {
          if (rev) {
            const t = elapsed(), plan = revealPlan(rev), done = t >= plan.end;
            const by = name(rev.by), bidder = name(rev.bid.p);
            const v = h('span', { class: 'verdict' + (done && !reduced && t < plan.end + 400 ? ' late' : '') }, verdict(rev));
            v.hidden = !done;
            center.replaceChildren(
              h('h3', null, rev.kind === 'call' ? T(by + ' calls Bluff!', by + ' roept Bluf!') : T(by + ' calls Spot on!', by + ' roept Precies!')),
              h('small', null, T(bidder + ' bid ', bidder + ' bood ') + bidText(rev.bid.q, rev.bid.f)),
              h('div', { class: 'cnt' }, T('Count: ', 'Geteld: '), h('b', null, done ? String(rev.n) : '0'), ' ', dieEl(rev.bid.f, 'mid')),
              v);
            if (!done && !revealTick) revealTick = setInterval(updateCount, 60);
            updateCount();
            return;
          }
          if (s.bid) {
            center.replaceChildren(
              h('small', null, T(name(s.bid.p) + ' bids', name(s.bid.p) + ' biedt')),
              h('div', { class: 'bid' + (fresh && !reduced ? ' fresh' : ''), role: 'img', 'aria-label': bidText(s.bid.q, s.bid.f) }, h('span', null, s.bid.q + ' ×'), dieEl(s.bid.f, 'mid')),
              h('small', null, T('Raise it, or call Bluff', 'Verhoog, of roep Bluf')));
          } else {
            center.replaceChildren(h('small', null, T('Round ' + s.rd, 'Ronde ' + s.rd)), h('h3', null, info.result ? '' : T(name(s.turn) + ' opens the bidding', name(s.turn) + ' opent het bieden')));
          }
        }

        function drawBox(s, seat) {
          if (!canAct) { box.replaceChildren(); return; }
          const total = sum(s.dice);
          const key = s.rd + ':' + s.hist.length;
          if (pickKey !== key) {
            // a new decision: start at the cheapest raise on the face you hold most of
            pickKey = key;
            const mine = s.cups[seat] || [];
            const faces = FACES.filter((f) => minQ(s, f));
            const own = (f) => mine.filter((d) => matches(d, f, s.wild)).length;
            pf = s.bid && minQ(s, s.bid.f) ? s.bid.f : faces.reduce((a, b) => (own(b) > own(a) ? b : a), faces[0] || 2);
            pq = minQ(s, pf) || 1;
          }
          const lo = minQ(s, pf);
          const ok = !!lo && pq >= lo && pq <= total;
          const minus = h('button', { class: 'btn', 'aria-label': T('Fewer dice', 'Minder stenen'), disabled: !lo || pq <= lo, onclick: () => setQ(pq - 1) }, '−');
          const plus = h('button', { class: 'btn', 'aria-label': T('More dice', 'Meer stenen'), disabled: pq >= total, onclick: () => setQ(pq + 1) }, '+');
          const faces = h('div', { class: 'ld-faces', role: 'group', 'aria-label': T('Face', 'Getal') }, FACES.map((f) =>
            h('button', { class: 'ld-face', 'aria-pressed': String(f === pf), 'aria-label': MANY[f - 1], disabled: !minQ(s, f), onclick: () => setF(f) }, dieEl(f, 'mid'))));
          const acts = h('div', { class: 'ld-acts' },
            h('button', { class: 'btn primary ld-bid', disabled: !ok, onclick: () => doMove({ q: pq, f: pf }) }, T('Bid ', 'Bied ') + bidText(pq, pf)),
            s.bid ? h('button', { class: 'btn ld-bluff', onclick: () => doMove({ call: 1 }) }, T('Bluff!', 'Bluf!')) : null,
            s.bid && s.spot ? h('button', { class: 'btn ld-spoton', onclick: () => doMove({ spot: 1 }) }, T('Spot on', 'Precies')) : null);
          box.replaceChildren(h('div', { class: 'ld-qty' }, minus, h('output', { 'aria-label': T('Number of dice', 'Aantal stenen') }, String(pq)), plus), faces, acts);
        }
        function setQ(q) {
          const s = api.state, total = sum(s.dice), lo = minQ(s, pf) || 1;
          pq = Math.max(lo, Math.min(total, q));
          draw();
        }
        function setF(f) {
          const s = api.state, lo = minQ(s, f);
          if (!lo) return;
          pf = f;
          if (pq < lo) pq = lo;
          draw();
        }

        function draw() {
          const s = api.state, info = lastInfo;
          if (!info) return;
          const over = !!info.result;
          const watching = info.localSeat === -1;
          const rev = revealOpen && s.last && s.last.rd === revealRd ? s.last : null;
          const showAll = !!info.replay || over;
          let seat = seatOf(info);
          let covered = false;
          if (info.replay || watching) seat = null;
          else if (seat == null && !over && !rev) {
            // together on one device: cover the dice between people
            if (viewer !== s.turn) {
              if (coverFor !== s.turn) {
                clearTimeout(coverTimer);
                coverFor = s.turn;
                coverTimer = viewer == null ? null : setTimeout(() => { coverTimer = null; viewer = null; draw(); }, 1100);
              }
              if (!coverTimer || viewer == null) covered = true;
              else seat = viewer;
            } else seat = viewer;
          } else if (seat == null && rev) seat = null;

          // the chips on top
          const total = sum(s.dice);
          top.replaceChildren(
            h('span', { class: 'ld-chip' }, T('Round ', 'Ronde ') + s.rd),
            h('span', { class: 'ld-chip' }, T(total + ' dice in play', total + ' stenen in het spel')),
            h('span', { class: 'ld-chip' }, s.wild ? T('Ones are wild', 'Enen zijn joker') : T('Ones count as one', 'Enen tellen als een')));
          drawSeats(s, info, seat, rev, showAll);
          drawCenter(s, info, rev, prevS && prevS.bid !== s.bid && !!s.bid);
          hist.replaceChildren(...(rev ? [] : s.hist.slice(-6).map(([p, q, f]) => h('span', null, h('i', { class: 'sw', style: { background: info.players[p].color } }), info.players[p].name.slice(0, 10) + ' ' + q + '×', dieEl(f)))));

          canAct = !!info.myTurn && seat === s.turn && !over && !info.replay && !rev && !covered && !info.players[s.turn].ai;
          // your own cup
          if (covered) cover(s, info);
          else if (rev) {
            mineEl.replaceChildren(info.replay || watching || over ? h('span') : h('button', { class: 'btn primary ld-next', onclick: closeReveal }, T('Next round', 'Volgende ronde')));
          } else if (seat != null && !showAll && s.dice[seat] > 0) {
            const fresh = rolledRd !== s.rd + ':' + seat;
            if (fresh) { rolledRd = s.rd + ':' + seat; rollShown = !reduced; }
            mineEl.replaceChildren(h('small', null, info.players.length > 1 && seatOf(info) == null ? T('Dice of ', 'Stenen van ') + info.players[seat].name : T('Your dice', 'Jouw stenen')),
              h('div', { class: 'ld-row', role: 'img', 'aria-label': T('Your dice: ', 'Jouw stenen: ') + s.cups[seat].join(', ') }, s.cups[seat].map((d, j) => {
                const e = dieEl(d, 'big' + (s.wild && d === 1 ? ' wild' : '') + (fresh && rollShown ? ' roll' : ''));
                if (fresh && rollShown) e.style.animationDelay = j * 0.06 + 's';
                return e;
              })));
          } else mineEl.replaceChildren();
          if (!covered) drawBox(s, seat);

          // the note: the last lines and what to do
          const kids = lines.slice(-2).map((t, i, a) => h('div', { class: i < a.length - 1 ? 'old' : '' }, t));
          if (!over && !rev && !covered) {
            if (canAct) kids.push(h('div', null, h('b', null, s.bid ? T('Your turn: raise the bid or call Bluff.', 'Jij bent: verhoog het bod of roep Bluf.') : T('Your turn: open the bidding.', 'Jij bent: open het bieden.'))));
            else kids.push(h('div', null, h('b', null, name(s.turn)), info.players[s.turn].ai ? T(' is thinking…', ' denkt na…') : T('\'s turn.', ' is aan de beurt.')));
          }
          note.replaceChildren(...kids);
        }
        function closeReveal() {
          if (!revealOpen) return;
          revealOpen = false;
          clearInterval(revealTick); revealTick = null;
          // together on one device: whoever moves next gets the device handed over again
          viewer = null; coverFor = null;
          draw();
        }

        // keys: arrows and 1–6 choose the bid, Enter bids (or closes the reveal), B calls Bluff, S says Spot on
        const keys = { b: 'bluff', B: 'bluff', s: 'spot', S: 'spot' };
        FACES.forEach((f) => (keys[String(f)] = 'f' + f));
        api.ctx.input.on((a) => {
          const focusBtn = document.activeElement && document.activeElement.closest && document.activeElement.closest('button');
          if (a.action === 'confirm' && focusBtn) return false;
          if (revealOpen && a.action === 'confirm' && !lastInfo.result && !lastInfo.replay) { closeReveal(); return; }
          if (!canAct) return false;
          const s = api.state;
          switch (a.action) {
            case 'up': setQ(pq + 1); return;
            case 'down': setQ(pq - 1); return;
            case 'left': case 'right': {
              const ok = FACES.filter((f) => minQ(s, f));
              const i = ok.indexOf(pf);
              const j = i < 0 ? 0 : (i + (a.action === 'right' ? 1 : -1) + ok.length) % ok.length;
              if (ok.length) setF(ok[j]);
              return;
            }
            case 'confirm': return doMove({ q: pq, f: pf }) ? undefined : false;
            case 'bluff': return s.bid ? (doMove({ call: 1 }) ? undefined : false) : false;
            case 'spot': return s.bid && s.spot ? (doMove({ spot: 1 }) ? undefined : false) : false;
          }
          if (/^f[1-6]$/.test(a.action)) { setF(+a.action.slice(1)); return; }
          return false;
        }, { keys });

        return {
          render(s, info) {
            lastInfo = info;
            if (prevS !== s) {
              if (s.log && s.log.length) {
                const said = s.log.map(describe).filter(Boolean);
                if (said.length) { lines.push(...said); if (lines.length > 12) lines.splice(0, lines.length - 12); }
                live.textContent = said.join(' ') + (s.last && s.last.rd !== revealRd && s.log.some((L) => L.a === 'call' || L.a === 'spot') ? ' ' + verdict(s.last) : '');
              }
              hold = 0;
              if (s.last && s.last.rd !== revealRd) {
                // a new reveal: animate it (not when a replay or a reopened game jumps here)
                revealRd = s.last.rd;
                revealOpen = true;
                revealT0 = performance.now();
                clearInterval(revealTick); revealTick = null;
                follow(s.last, seatOf(info));
                if (s.last.ok === false || s.last.losers.length) api.ctx.vibrate && api.ctx.vibrate(30);
                const next = info.players[s.turn];
                if (next && next.ai) hold = Math.round((navigator.webdriver ? 900 : revealPlan(s.last).end + 2200) * api.ctx.tune('pace'));
                if (info.result) hold = Math.round((navigator.webdriver ? 600 : revealPlan(s.last).end + 1500) * api.ctx.tune('pace'));
              }
              // replays and spectators move on by themselves once the next round has begun
              if (revealOpen && (info.replay || info.localSeat === -1) && s.hist.length) revealOpen = false;
            }
            if (info.over) final = { s, info };
            draw();
            prevS = s;
          },
        };
      },
    },
  });
  game.rules = rules; // for tests and tools
  game.think = think;

  /* Custom finish (data for levels and achievements), a pause after each reveal, and playing against 2 to 5
     computers. The engine only knows one opponent against the computer; with more computers the game starts as
     'together' with computer players, and here the result is viewed from the player's side again. */
  const CPU = [['Computer', '🤖'], ['Robbie', '🦾'], ['Pixel', '👾'], ['Dobbel', '🎲'], ['Bliep', '📟']];
  const RIVALS = ['#D6453D', '#3A78C9', '#4E9F5E', '#EE8E33', '#7B5CC8', '#2E9C9A'];
  const mount0 = game.mount;
  function crowd(root, c, ctx, cpus, lvl) {
    const me = App.profile.active();
    const colors = RIVALS.filter((x) => x.toLowerCase() !== String(me.color || '').toLowerCase());
    c.players = [{ name: me.name, avatar: me.avatar, color: me.color, local: true }]
      .concat(CPU.slice(0, cpus).map(([nm, avatar], i) => ({ name: nm, avatar, color: colors[i % colors.length], ai: true })));
    c.__crowd = lvl;
    cpuLevel = lvl;
    let mounting = true;
    Object.defineProperty(c, 'mode', { get: () => (mounting ? 'local' : ctx.mode), configurable: true });
    try { return mount0.call(game, root, c); } finally { mounting = false; }
  }
  game.mount = function (root, ctx) {
    const c = Object.create(ctx);
    // the engine waits before every computer move with ctx.timeout: add the pause the view asked for
    c.timeout = (fn, ms) => { const extra = hold; hold = 0; return ctx.timeout(fn, ms + extra); };
    c.finish = (o) => {
      o = Object.assign({}, o);
      const data = collect(ctx, final);
      if (c.__crowd != null) {
        const w = o.winnerPlayer;
        o.win = !!(w && !w.ai);
        o.title = o.win ? T('You won!', 'Gewonnen!') : w ? w.name + T(' wins', ' wint') : T('Game over', 'Afgelopen');
        o.text = '';
        o.options = Object.assign({}, o.options, { ai: String(c.__crowd), cpus: c.players.length - 1 });
        if (o.win && !ctx.sandbox && !(ctx.session && ctx.session.tutorial)) App.records(game.id).set('stat:aiwins', App.records(game.id).get('stat:aiwins', 0) + 1);
      }
      o.data = Object.assign({}, o.data, data);
      return ctx.finish(o);
    };
    if (ctx.mode === 'level') {
      const cpus = +ctx.option('cpus', 1);
      if (cpus > 1) return crowd(root, c, ctx, Math.min(5, cpus), +ctx.option('ai', '1'));
    }
    // the tutorial: you and two easy computers, and you open the bidding
    if (ctx.session && ctx.session.tutorial) return crowd(root, c, ctx, 2, 0);
    const out = mount0.call(this, root, c);
    if (ctx.mode === 'solo') {
      // extra choice on the start screen: against 2 to 5 computers
      const setup = root.querySelector('.tb-setup'), first = setup && setup.querySelector('.tb-mode');
      if (setup && first) {
        const { h, icon } = App;
        const n = Math.max(2, Math.min(5, +ctx.setting('cpus', 3) || 3));
        const pick = ctx.seg([[2, '2'], [3, '3'], [4, '4'], [5, '5']], n, (v) => { ctx.setSetting('cpus', v); ctx.restart(); });
        const btn = h('button', { class: 'tb-mode', onclick: () => { root.replaceChildren(); crowd(root, c, ctx, n, +ctx.option('ai', '1')); } },
          App.shell.art ? App.shell.art('robot', 'tb-art') : h('div', { class: 'gi', style: { '--c': 'var(--c-board)' } }, icon('users')),
          h('div', null, h('b', null, T('Against more computers', 'Tegen meer computers')), h('small', null, T('You and ' + n + ' computers at the table', 'Jij en ' + n + ' computers aan tafel'))), icon('arrowR', 'chev'));
        first.after(App.settingsCard([[T('Computers', 'Computers'), pick]]), btn);
      }
    }
    return out;
  };
})(window.App);
