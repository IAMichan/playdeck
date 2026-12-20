/* Tic-tac-toe: reference implementation of a board game via App.registerBoardGame.
   Variants: 3×3 board (three in a row), 4×4 and 5×5 (four in a row), Ultimate (nine small boards, your move sends
   the other player to a board), and the rules Classic, Reverse (whoever makes a row loses) and Vanishing (your oldest
   piece disappears). */
(function () {
  const T = App.T;
  const GEO = {};
  /** All lines of k cells on an n×n board. */
  function linesFor(n, k) {
    const key = n + ':' + k;
    if (GEO[key]) return GEO[key];
    const out = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        const er = r + dr * (k - 1), ec = c + dc * (k - 1);
        if (er < 0 || er >= n || ec < 0 || ec >= n) continue;
        const l = [];
        for (let j = 0; j < k; j++) l.push((r + dr * j) * n + (c + dc * j));
        out.push(l);
      }
    }
    return (GEO[key] = out);
  }
    const geo = (s) => ({ n: s.n || 3, k: s.k || 3, rule: s.rule || 'classic' });
  const lineOf = (s) => { const g = geo(s); return linesFor(g.n, g.k).find((l) => s.b[l[0]] != null && l.every((i) => s.b[i] === s.b[l[0]])); };
  /* Sandbox values (tune, docs/game-contract.md). The rules are pure, so setup copies them into the state (s.tn); a state
     without them (At your pace replays, older saves) plays with the defaults. */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'row', name: T('Row on big boards', 'Rij op grote borden'), desc: T('How many in a row win on 4×4 and 5×5. 3×3 always needs three.', 'Hoeveel op een rij er winnen op 4×4 en 5×5. Op 3×3 zijn het er altijd drie.'), min: 3, max: 5, step: 1, def: 4, restart: true, fmt: (v) => T(v + ' in a row', v + ' op een rij') },
    { key: 'cap', name: T('Vanishing: moves until a draw', 'Verdwijnen: zetten tot gelijkspel'), min: 10, max: 80, step: 2, def: 40, restart: true },
    { key: 'err', name: T('Computer mistakes', 'Fouten van de computer'), desc: T('How often the computer plays a careless move. Above 100% even the hard computer slips up.', 'Hoe vaak de computer een slordige zet doet. Boven 100% vergist zelfs de moeilijke computer zich.'), min: 0, max: 3, step: 0.1, def: 1, restart: true, fmt: pct(1) },
    { key: 'think', name: T('Thinking time', 'Bedenktijd'), desc: T('How long the computer may think about a move.', 'Hoe lang de computer over een zet mag nadenken.'), min: 0.1, max: 1.3, step: 0.05, def: 1, restart: true, fmt: pct(1) },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));
  const cap = (s) => tn(s, 'cap'); // Vanishing: after this many moves it's a draw (40)
  const WORD = { 3: ['three', 'drie'], 4: ['four', 'vier'], 5: ['five', 'vijf'] };

  /* ---------- Ultimate: nine small 3×3 boards on a big 3×3 board ----------
     s.u = 1, s.b has 81 cells board by board (cell m = board * 9 + square), s.w[board] = null (open), 0/1 (won by that
     player) or -1 (full without a winner), s.nx = the board the player to move must play in, or -1 for a free choice.
     Playing square q sends the other player to board q; when that board is already decided, they may play in any open
     board. Three won boards in a row win; when no open board is left, it's a draw. */
  const UL = linesFor(3, 3);
  const UW = [1.2, 1, 1.2, 1, 1.5, 1, 1.2, 1, 1.2]; // the centre board, then the corners, are worth most
  function smallWinner(b, bi) {
    const o = bi * 9;
    for (const l of UL) { const v = b[o + l[0]]; if (v != null && b[o + l[1]] === v && b[o + l[2]] === v) return v; }
    for (let i = 0; i < 9; i++) if (b[o + i] == null) return null;
    return -1;
  }
  const metaLine = (s) => UL.find((l) => (s.w[l[0]] === 0 || s.w[l[0]] === 1) && s.w[l[1]] === s.w[l[0]] && s.w[l[2]] === s.w[l[0]]);
  const ultimate = {
    setup: (tune) => ({ n: 9, k: 3, rule: 'ultimate', u: 1, b: Array(81).fill(null), w: Array(9).fill(null), nx: -1, turn: 0, ply: 0, tn: tune }),
    /** The boards the player to move may play in. */
    open(s) {
      if (metaLine(s)) return [];
      if (s.nx >= 0 && s.w[s.nx] == null) return [s.nx];
      const out = [];
      for (let i = 0; i < 9; i++) if (s.w[i] == null) out.push(i);
      return out;
    },
    moves(s) {
      const out = [];
      for (const bi of ultimate.open(s)) for (let q = 0; q < 9; q++) if (s.b[bi * 9 + q] == null) out.push(bi * 9 + q);
      return out;
    },
    apply(s, m) {
      const b = s.b.slice(), w = s.w.slice(), bi = Math.floor(m / 9), q = m % 9;
      b[m] = s.turn;
      w[bi] = smallWinner(b, bi);
      const out = { n: 9, k: 3, rule: 'ultimate', u: 1, b, w, nx: w[q] == null ? q : -1, turn: 1 - s.turn, ply: (s.ply || 0) + 1 };
      if (s.tn) out.tn = s.tn;
      return out;
    },
    /** line: the three boards of the winning row. */
    result(s) {
      const l = metaLine(s);
      if (l) return { winner: s.w[l[0]], line: l, boards: true };
      return s.w.every((v) => v != null) ? { winner: -1 } : null;
    },
    evaluate(s, p) {
      // how promising each board is for p: won 1, lost -1, dead 0, open: its own lines
      const pv = s.w.map((v, bi) => {
        if (v === p) return 1;
        if (v === 1 - p) return -1;
        if (v === -1) return 0;
        let x = 0;
        for (const l of UL) {
          let mine = 0, theirs = 0;
          for (const i of l) { const c = s.b[bi * 9 + i]; if (c === p) mine++; else if (c != null) theirs++; }
          if (mine && theirs) continue;
          x += (mine === 2 ? 0.25 : mine * 0.06) - (theirs === 2 ? 0.25 : theirs * 0.06);
        }
        return Math.max(-0.7, Math.min(0.7, x));
      });
      let v = 0;
      pv.forEach((x, bi) => (v += x * UW[bi] * 20));
      for (const l of UL) {
        if (l.some((bi) => s.w[bi] === -1)) continue;
        let mine = 0, theirs = 0, pot = 0;
        for (const bi of l) { if (s.w[bi] === p) mine++; else if (s.w[bi] === 1 - p) theirs++; else pot += pv[bi]; }
        if (mine && theirs) continue;
        if (mine) v += mine === 2 ? 70 + Math.max(0, pot) * 60 : 10 + Math.max(0, pot) * 8;
        if (theirs) v -= theirs === 2 ? 70 + Math.max(0, -pot) * 60 : 10 + Math.max(0, -pot) * 8;
      }
      // a free choice is worth something for whoever has it
      if (s.nx < 0 || s.w[s.nx] != null) v += s.turn === p ? 8 : -8;
      return v;
    },
  };

  const rules = {
    setup(rng, o) {
      if (+(o && o.size) === 9) return ultimate.setup(tuneOf(o));
      const n = [3, 4, 5].includes(+(o && o.size)) ? +o.size : 3;
      const rule = ['classic', 'reverse', 'vanish'].includes(o && o.rule) ? o.rule : 'classic';
      const tune = tuneOf(o);
      return { n, k: n <= 3 ? 3 : Math.min(n, tune.row), rule, b: Array(n * n).fill(null), turn: 0, q: [[], []], ply: 0, tn: tune };
    },
    moves(s) {
      if (s.u) return ultimate.moves(s);
      if (lineOf(s)) return [];
      if (s.rule === 'vanish' && s.ply >= cap(s)) return [];
      return s.b.map((v, i) => (v == null ? i : -1)).filter((i) => i >= 0);
    },
    apply(s, m) {
      if (s.u) return ultimate.apply(s, m);
      const b = s.b.slice(), q = [(s.q || [[], []])[0].slice(), (s.q || [[], []])[1].slice()];
      if (s.rule === 'vanish') {
        if (q[s.turn].length >= (s.k || 3)) b[q[s.turn].shift()] = null;
        q[s.turn].push(m);
      }
      b[m] = s.turn;
      const out = { n: s.n, k: s.k, rule: s.rule, b, turn: 1 - s.turn, q, ply: (s.ply || 0) + 1 };
      if (s.tn) out.tn = s.tn;
      return out;
    },
    result(s) {
      if (s.u) return ultimate.result(s);
      const l = lineOf(s);
      if (l) { const who = s.b[l[0]]; return { winner: s.rule === 'reverse' ? 1 - who : who, line: l }; }
      if (s.rule === 'vanish') return s.ply >= cap(s) ? { winner: -1 } : null;
      return s.b.every((v) => v != null) ? { winner: -1 } : null;
    },
    evaluate(s, p) {
      if (s.u) return ultimate.evaluate(s, p);
      const g = geo(s);
      let v = 0;
      for (const l of linesFor(g.n, g.k)) {
        let mine = 0, theirs = 0;
        for (const i of l) { const x = s.b[i]; if (x === p) mine++; else if (x != null) theirs++; }
        if (mine && theirs) continue;
        const w = (m) => m * m * (m === g.k - 1 ? 3 : 1);
        v += w(mine) - w(theirs);
      }
      // the centre is worth more
      const mid = (g.n - 1) / 2;
      s.b.forEach((x, i) => { if (x == null) return; const d = Math.abs(Math.floor(i / g.n) - mid) + Math.abs((i % g.n) - mid); v += (x === p ? 1 : -1) * (g.n - d) * 0.15; });
      return g.rule === 'reverse' ? -v : v;
    },
    ai(s, level, rng) {
      const ms = rules.moves(s);
      if (!ms.length) return null;
      // Sandbox: err scales the chance of a careless move, think the time budget (both 1 in the real game: same draws)
      const e = tn(s, 'err'), th = tn(s, 'think');
      if (e > 1 && rng.chance((e - 1) / 4)) return rng.pick(ms);
      if (level === 0) return rng.chance(Math.min(1, 0.55 * e)) ? rng.pick(ms) : think(s, 2, 150 * th, rng);
      if (level === 1) return rng.chance(Math.min(1, 0.15 * e)) ? think(s, 1, 100 * th, rng) : think(s, s.n === 3 ? 2 : 3, 350 * th, rng);
      return think(s, 12, 700 * th, rng);
    },
  };

  /** Negamax with alpha-beta and iterative deepening within a time budget. */
  function think(s, maxD, budget, rng) {
    const t0 = performance.now();
    let nodes = 0, aborted = false;
    function nm(st, d, a, b, ply) {
      if ((++nodes & 255) === 0 && performance.now() - t0 > budget) { aborted = true; return 0; }
      const r = rules.result(st);
      if (r) return r.winner === -1 ? 0 : r.winner === st.turn ? 1e5 - ply : -1e5 + ply;
      if (d === 0) return rules.evaluate(st, st.turn);
      let best = -Infinity;
      for (const m of rules.moves(st)) {
        const v = -nm(rules.apply(st, m), d - 1, -b, -a, ply + 1);
        if (aborted) return 0;
        if (v > best) best = v;
        if (v > a) a = v;
        if (a >= b) break;
      }
      return best;
    }
    let order = rng.shuffle(rules.moves(s).slice()), best = order[0];
    for (let d = 1; d <= maxD; d++) {
      let a = -Infinity, bm = null;
      const sc = {};
      for (const m of order) {
        const v = -nm(rules.apply(s, m), d - 1, -Infinity, -a, 1);
        if (aborted) break;
        sc[m] = v;
        if (v > a) { a = v; bm = m; }
      }
      if (aborted || bm == null) break;
      best = bm;
      order = order.slice().sort((x, y) => sc[y] - sc[x]);
      if (Math.abs(a) >= 9e4) break;
    }
    return best;
  }

  /* ---------- levels ---------- */
  // [board, rule, computer, goal] with goal 'win' or 'hold' (win or draw)
  const LV = [];
  const add = (n, size, rule, ai, need) => { for (let i = 0; i < n; i++) LV.push([size, rule, ai, need]); };
  add(4, 3, 'classic', '0', 'win'); add(3, 3, 'classic', '1', 'win'); add(3, 3, 'classic', '2', 'hold');
  add(3, 3, 'reverse', '0', 'win'); add(3, 3, 'reverse', '1', 'hold'); add(2, 3, 'reverse', '2', 'hold');
  add(3, 3, 'vanish', '0', 'win'); add(2, 3, 'vanish', '1', 'win'); add(3, 3, 'vanish', '2', 'hold');
  add(3, 4, 'classic', '0', 'win'); add(3, 4, 'classic', '1', 'hold'); add(1, 4, 'reverse', '1', 'hold'); add(1, 4, 'vanish', '1', 'win'); add(2, 4, 'classic', '2', 'hold');
  add(2, 5, 'classic', '0', 'win'); add(2, 5, 'classic', '1', 'win'); add(1, 5, 'vanish', '1', 'win'); add(1, 5, 'reverse', '1', 'hold'); add(1, 5, 'vanish', '2', 'hold'); add(2, 5, 'classic', '2', 'hold');
  // Ultimate (added later, at the end, so the levels before keep their number)
  add(3, 9, 'classic', '0', 'win'); add(3, 9, 'classic', '1', 'win'); add(2, 9, 'classic', '1', 'hold'); add(2, 9, 'classic', '2', 'hold');
  const RULE_TXT = { classic: '', reverse: T(', reversed', ', omgekeerd'), vanish: T(', vanishing', ', verdwijnen') };
  const AI_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('hard', 'moeilijke') };
  const levels = {
    count: LV.length,
    worlds: [[T('Playground', 'Speelplein'), 1], [T('Upside down', 'Omgekeerde wereld'), 11], [T('Vanishing acts', 'Goochelstukken'), 19], [T('Big board', 'Groot bord'), 27], [T('Grandmaster', 'Grootmeester'), 37], [T('Ultimate', 'Ultiem'), 46]],
    get(n) {
      const [size, rule, ai, need] = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      const where = size === 9 ? T(' (Ultimate)', ' (Ultiem)') : ' (' + size + '×' + size + RULE_TXT[rule] + ')';
      if (need === 'win') return { options: { size, rule, ai }, goal: T('Beat the ' + AI_TXT[ai] + ' computer' + where, 'Win van de ' + AI_TXT[ai] + ' computer' + where) };
      return {
        options: { size, rule, ai },
        goal: T('Don\'t lose to the ' + AI_TXT[ai] + ' computer' + where, 'Verlies niet van de ' + AI_TXT[ai] + ' computer' + where),
        pass: (r) => !!(r.win || r.draw),
        stars: (r) => (r.win ? (r.hints ? 2 : 3) : r.hints ? 1 : 2),
        starsText: T('Draw: 2 stars, win: 3 stars. One star less if you used Undo.', 'Gelijkspel: 2 sterren, winnen: 3 sterren. Met Ongedaan één ster minder.'),
      };
    },
  };

  /* ---------- extra facts for levels and achievements ---------- */
  let final = null; // { s, info } of the last finished game
  const seatOf = (info) => { const hs = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0); return hs.length === 1 ? hs[0] : null; };
  function collect(ctx) {
    if (!final) return {};
    const { s, info } = final, r = info.result || {}, me = seatOf(info);
    const vsAI = info.players.some((p) => p.ai);
    const d = { vsAI, size: s.n, rule: s.rule, draw: r.winner === -1, won: me != null && r.winner === me, myMoves: me == null ? 0 : Math.ceil((s.ply - (me === 0 ? 0 : 1)) / 2) };
    if (vsAI) ctx.setStat('streak', d.won ? ctx.stat('streak', 0) + 1 : 0);
    return d;
  }

  const game = App.registerBoardGame({
    id: 'tic-tac-toe', name: T('Tic-Tac-Toe', 'Boter, kaas en eieren'), cat: 'board',
    by: 'IAMichan', added: '2026-12-07',
    changes: [{ by: 'IAMichan', date: '2026-12-09', what: T('Play with the keyboard or a game controller; the help lists the controls.', 'Speel met toetsenbord of gamecontroller; de uitleg noemt de besturing.') }, { by: 'IAMichan', date: '2026-12-09', what: T('Sandbox: play with the row length on big boards, the Vanishing draw, and the computer\'s mistakes and thinking time.', 'Zandbak: speel met de rij op grote borden, het gelijkspel bij Verdwijnen en de fouten en bedenktijd van de computer.') }, { by: 'IAMichan', date: '2026-12-11', what: T('New variant Ultimate: nine small boards, and your move decides where the other player goes. With its own levels and achievement.', 'Nieuwe variant Ultiem: negen kleine borden, en jouw zet bepaalt waar de ander moet spelen. Met eigen levels en prestatie.') }],
    desc: T('Three in a row. Against the computer or together.', 'Drie op een rij. Tegen de computer of samen.'),
    tags: 'tic tac toe noughts crosses kruisje rondje vier op een rij omgekeerd reversed ultimate ultiem super boter kaas en eieren bke',
    icon: '<path d="M9 3.5v17M15 3.5v17M3.5 9h17M3.5 15h17"/>',
    help: T(
      '<p>Take turns placing a cross or a circle. The first to get three in a row (horizontally, vertically or diagonally) wins. A full board without a row is a draw.</p>'
      + '<h3>Variants</h3><ul><li><b>4×4 and 5×5</b>: a bigger board, and you need four in a row.</li>'
      + '<li><b>Reversed</b>: whoever makes a row first loses. Force the other player to make a row.</li>'
      + '<li><b>Vanishing</b>: you have at most three pieces (four on bigger boards). Place another one and your oldest piece disappears; that piece is already blinking. After 40 moves it\'s a draw.</li>'
      + '<li><b>Ultimate</b>: nine small boards make up one big board. Win a small board with three in a row. The square you pick sends the other player to the matching small board: play the top right square and they must play in the top right board. If that board is already won or full, they may play in any open board. Win three small boards in a row to win the game. Ultimate always uses the classic rules.</li></ul>'
      + '<p>In the levels you play against an ever smarter computer. Against the hard computer, a draw often counts as a pass too.</p>',
      '<p>Om de beurt zet je een kruis of een rondje. Wie als eerste drie op een rij heeft (horizontaal, verticaal of diagonaal) wint. Is het bord vol zonder rij, dan is het gelijkspel.</p>'
        + '<h3>Varianten</h3><ul><li><b>4×4 en 5×5</b>: een groter bord, en je hebt vier op een rij nodig.</li>'
        + '<li><b>Omgekeerd</b>: wie als eerste een rij maakt, verliest. Dwing de ander om een rij te maken.</li>'
        + '<li><b>Verdwijnen</b>: je hebt maximaal drie stuks (op grotere borden vier). Zet je er een bij, dan verdwijnt je oudste stuk; dat stuk knippert al. Na 40 zetten is het gelijkspel.</li>'
        + '<li><b>Ultiem</b>: negen kleine borden vormen samen een groot bord. Een klein bord win je met drie op een rij. Het vak dat je kiest, stuurt de ander naar het kleine bord op dezelfde plek: zet je rechtsboven, dan moet de ander in het bord rechtsboven spelen. Is dat bord al gewonnen of vol, dan mag de ander in elk open bord. Win drie kleine borden op een rij en je wint het spel. Ultiem speelt altijd met de klassieke regels.</li></ul>'
        + '<p>In de levels speel je tegen een steeds slimmere computer. Tegen de moeilijke computer telt een gelijkspel vaak ook als gehaald.</p>'),
    controls: [
      { keys: 'Arrows', pad: 'dpad', do: T('Choose a square', 'Kies een vak') },
      { keys: ['Enter', 'Space'], pad: 'A', touch: T('Tap a square', 'Tik op een vak'), do: T('Place your piece', 'Zet je stuk') },
    ],
    players: { min: 2, max: 2 },
    options: [
      { key: 'size', label: T('Board', 'Bord'), choices: [[3, '3×3'], [4, '4×4'], [5, '5×5'], [9, T('Ultimate', 'Ultiem')]], def: 3 },
      { key: 'rule', label: T('Rules', 'Regels'), choices: [['classic', T('Classic', 'Klassiek')], ['reverse', T('Reversed', 'Omgekeerd')], ['vanish', T('Vanishing', 'Verdwijnen')]], def: 'classic' },
    ],
    levels,
    tune: TUNE,
    achievements: [
      { id: 'rock', name: T('Rock solid', 'Muurvast'), desc: T('Draw against the hard computer on 3×3.', 'Speel gelijk tegen de moeilijke computer op 3×3.'), icon: 'medal', test: (e) => !!(e.data && e.data.vsAI && e.data.draw && e.data.size === 3 && String(e.options && e.options.ai) === '2') },
      { id: 'big', name: T('Big thinker', 'Groot denker'), desc: T('Beat the computer on 4×4.', 'Win op 4×4 van de computer.'), icon: 'trophy', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.size === 4) },
      { id: 'field', name: T('Field marshal', 'Veldheer'), desc: T('Beat the normal or hard computer on 5×5.', 'Win op 5×5 van de normale of moeilijke computer.'), icon: 'crown', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.size === 5 && String(e.options && e.options.ai) !== '0') },
      { id: 'reversed', name: T('Topsy-turvy', 'Andersom'), desc: T('Beat the computer in a game of Reversed.', 'Win een potje Omgekeerd van de computer.'), icon: 'restart', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.rule === 'reverse') },
      { id: 'vanishing', name: T('Magician', 'Goochelaar'), desc: T('Beat the computer in a game of Vanishing.', 'Win een potje Verdwijnen van de computer.'), icon: 'bolt', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.rule === 'vanish') },
      { id: 'lightning', name: T('Lightning', 'Bliksem'), desc: T('Beat the computer on your third move.', 'Win van de computer met je derde zet.'), icon: 'flame', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.myMoves === 3 && e.data.rule === 'classic') },
      { id: 'ultimate', name: T('Board of boards', 'Bord der borden'), desc: T('Beat the computer at Ultimate.', 'Win een potje Ultiem van de computer.'), icon: 'crown', test: (e) => !!(e.data && e.data.vsAI && e.data.won && e.data.rule === 'ultimate') },
      { id: 'streak', name: T('Unbeatable', 'Onverslaanbaar'), desc: T('Beat the computer five times in a row.', 'Win vijf keer op rij van de computer.'), icon: 'starFill', test: () => App.records('tic-tac-toe').get('stat:streak', 0) >= 5 },
    ],
    rules,
    css: `
    .ttt { position: relative; display: grid; grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(3, minmax(0, 1fr)); gap: 9px; width: min(100%, 360px); aspect-ratio: 1; padding: 12px; border-radius: 18px;
      background: repeating-linear-gradient(97deg, transparent 0 11px, rgba(120, 70, 20, .09) 11px 13px, transparent 13px 23px, rgba(255, 230, 190, .12) 23px 25px), var(--p-wood);
      border: 2px solid var(--ill-ink); box-shadow: 0 5px 0 var(--p-wood-d), 0 5px 0 2px var(--ill-ink), 0 12px 0 2px var(--ill-shadow); margin-bottom: 12px; }
    .ttt::before { content: ""; position: absolute; top: 6px; left: 14px; right: 40%; height: 3px; border-radius: 3px; background: rgba(255, 244, 222, .45); pointer-events: none; }
    .ttt button { position: relative; border: 2px solid rgba(35, 31, 42, .55); border-radius: 12px; cursor: pointer; display: grid; place-items: center; padding: 0; min-width: 0; min-height: 0;
      background: repeating-linear-gradient(93deg, transparent 0 9px, rgba(120, 70, 20, .08) 9px 11px, transparent 11px 19px), #C99358;
      box-shadow: inset 0 3px 0 rgba(35, 31, 42, .22), inset 0 -2px 0 rgba(255, 235, 200, .25); transition: background-color .15s, transform .12s; }
    .ttt button:hover:not(:disabled) { background-color: #D6A266; background-image: repeating-linear-gradient(93deg, transparent 0 9px, rgba(120, 70, 20, .08) 9px 11px, transparent 11px 19px), linear-gradient(#D6A266, #D6A266); }
    .ttt button:active:not(:disabled) { transform: translateY(1px); }
    .ttt button:disabled { cursor: default; }
    .ttt svg { width: 70%; height: 70%; overflow: visible; animation: ttt-place .28s var(--ease); }
    /* the piece floats in its square, so placing one never stretches its row (Safari sizes an in-flow svg by its content) */
    .ttt button > svg { position: absolute; inset: 0; margin: auto; }
    .ttt .win { background: repeating-linear-gradient(93deg, transparent 0 9px, rgba(120, 70, 20, .06) 9px 11px, transparent 11px 19px), var(--p-yellow); }
    .ttt .win svg { animation: ttt-hop .9s ease-in-out infinite; }
    .ttt.done button:not(.win) svg { opacity: .45; transition: opacity .4s; }
    @keyframes ttt-place { 0% { transform: translateY(-14%) scale(1.25); opacity: 0; } 60% { transform: translateY(2%) scale(.94); opacity: 1; } 100% { transform: none; } }
    @keyframes ttt-hop { 0%, 100% { transform: none; } 40% { transform: translateY(-6%) rotate(-4deg); } 70% { transform: translateY(0) rotate(3deg); } }
    .ttt.n4 { gap: 7px; width: min(100%, 400px); padding: 10px; }
    .ttt.n5 { gap: 6px; width: min(100%, 430px); padding: 10px; }
    .ttt.n5 button { border-radius: 10px; }
    .ttt .old svg { opacity: .42; animation: ttt-fade 1.4s ease-in-out infinite; }
    .ttt-rule { font-size: 13px; color: var(--muted); text-align: center; max-width: 420px; margin: -4px 0 4px; }
    @keyframes ttt-fade { 0%, 100% { opacity: .55; } 50% { opacity: .25; } }
    .ttt.u { grid-template-columns: repeat(3, 1fr) 5px repeat(3, 1fr) 5px repeat(3, 1fr); grid-template-rows: repeat(3, 1fr) 5px repeat(3, 1fr) 5px repeat(3, 1fr);
      gap: 2px; width: min(100%, 460px); padding: 8px; }
    .ttt.u button { border-width: 1.5px; border-radius: 5px; }
    .ttt.u svg { width: 78%; height: 78%; }
    .ttt.u button.act { background: var(--p-yellow); border-color: var(--ill-ink); }
    .ttt.u.done button svg { opacity: .45; }
    .ttt-big { display: grid; place-items: center; z-index: 1; pointer-events: none; border-radius: 8px; border: 2px solid var(--ill-ink);
      background: color-mix(in srgb, var(--p-wood) 78%, transparent); }
    .ttt-big[hidden] { display: none; }
    .ttt-big svg { width: 84%; height: 84%; }
    .ttt-big.draw { background: color-mix(in srgb, var(--p-wood-d) 70%, transparent); }
    .ttt-big.draw::after { content: ""; width: 46%; height: 9%; border-radius: 4px; background: var(--ill-ink); opacity: .55; }
    .ttt-big.win { background: color-mix(in srgb, var(--p-yellow) 85%, transparent); }
    .ttt-big.win svg { animation: ttt-hop .9s ease-in-out infinite; }
    @media (prefers-reduced-motion: reduce) { .ttt .win svg, .ttt .old svg, .ttt-big svg, .ttt-big.win svg, .ttt.u svg { animation: none; } }
    `,
    view: {
      mount(el, api) {
        const { h } = api.ctx;
        const INK = 'var(--ill-ink)';
        // wooden pieces: dark outline, colour fill, small highlight and a hard shadow
        const X = '<g stroke-linecap="round"><path d="M6 7.2l12 12M18 7.2L6 19.2" stroke="' + INK + '" stroke-opacity=".25" stroke-width="6"/>'
          + '<path d="M6 6l12 12M18 6L6 18" stroke="' + INK + '" stroke-width="6"/><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3.4"/>'
          + '<path d="M6.6 6.1l3 3M17.4 6.1l-2 2" stroke="#fff" stroke-opacity=".55" stroke-width="1.2"/></g>';
        const O = '<circle cx="12" cy="13.2" r="6.6" stroke="' + INK + '" stroke-opacity=".25" stroke-width="6"/>'
          + '<circle cx="12" cy="12" r="6.6" stroke="' + INK + '" stroke-width="6"/><circle cx="12" cy="12" r="6.6" stroke="currentColor" stroke-width="3.4"/>'
          + '<path d="M7.4 9.6a5.4 5.4 0 0 1 3.4-3" stroke="#fff" stroke-opacity=".6" stroke-width="1.2" stroke-linecap="round"/>';
        const piece = (v) => { const s = api.ctx.svg(v === 0 ? X : O); s.setAttribute('stroke-width', '0'); return s; };
        final = null;
        if (api.state.u) return mountUltimate(el, api, piece);
        const s0 = api.state, n = s0.n || 3;
        const board = h('div', { class: 'ttt board n' + n, style: { gridTemplateColumns: 'repeat(' + n + ', 1fr)', gridTemplateRows: 'repeat(' + n + ', minmax(0, 1fr))' } });
        const cells = api.ctx.range(n * n).map((i) => { const b = h('button', { onclick: () => api.move(i), 'aria-label': T('square ', 'vak ') + (i + 1) }); board.appendChild(b); return b; });
        const k0 = s0.k || 3, w = WORD[k0], Up = (x) => x.charAt(0).toUpperCase() + x.slice(1);
        const rowWins = n > 3 ? T(Up(w[0]) + ' in a row wins.', Up(w[1]) + ' op een rij wint.') : '';
        const sub = { classic: rowWins, reverse: T('Reversed: whoever makes ' + w[0] + ' in a row loses.', 'Omgekeerd: wie ' + w[1] + ' op een rij maakt, verliest.'), vanish: T('Vanishing: when you place your ' + (k0 + 1) + 'th piece, your oldest one disappears.', 'Verdwijnen: bij je ' + (k0 + 1) + 'e stuk verdwijnt je oudste.') + (rowWins ? ' ' + rowWins : '') }[s0.rule || 'classic'];
        if (sub) el.appendChild(h('p', { class: 'ttt-rule' }, sub));
        el.appendChild(board);
        if (api.ctx.input) api.ctx.input.grid(board, 'button', { cols: n });
        return {
          render(s, info) {
            const line = info.result && info.result.line;
            if (info.over) final = { s, info };
            board.classList.toggle('done', !!line);
            const q = s.q && s.rule === 'vanish' && !info.over ? s.q[s.turn] : null;
            const old = q && q.length >= (s.k || 3) ? q[0] : -1;
            cells.forEach((c, i) => {
              const v = s.b[i];
              if (c._v !== v) { c.replaceChildren(v == null ? '' : piece(v)); c._v = v; }
              if (v != null) c.firstChild.style.color = info.players[v].color;
              c.disabled = v != null || !info.myTurn;
              c.classList.toggle('win', !!line && line.includes(i));
              c.classList.toggle('old', i === old);
              c.setAttribute('aria-label', T('square ', 'vak ') + (i + 1) + (v == null ? '' : v === 0 ? T(', cross', ', kruisje') : T(', circle', ', rondje')) + (i === old ? T(', disappearing', ', verdwijnt') : ''));
            });
          },
        };
      },
    },
  });

  /* ---------- view of Ultimate: one 9×9 grid in reading order (so the arrow keys walk it), with the boards as
     blocks of 3×3 and a big piece over every decided board ---------- */
  const BOARD_NAME = [T('top left', 'linksboven'), T('top', 'boven'), T('top right', 'rechtsboven'), T('left', 'links'), T('centre', 'midden'), T('right', 'rechts'), T('bottom left', 'linksonder'), T('bottom', 'onder'), T('bottom right', 'rechtsonder')];
  function mountUltimate(el, api, piece) {
    const { h } = api.ctx;
    const track = (i) => i + Math.floor(i / 3) + 1; // grid line of row or column i (0..8), with a gap track between the boards
    const board = h('div', { class: 'ttt board u' });
    const cells = Array(81);
    for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
      const bi = Math.floor(r / 3) * 3 + Math.floor(c / 3), q = (r % 3) * 3 + (c % 3), m = bi * 9 + q;
      const b = h('button', { class: 'ttt-c', onclick: () => api.move(m), style: { gridRow: String(track(r)), gridColumn: String(track(c)) } });
      board.appendChild(b);
      cells[m] = b;
    }
    const bigs = api.ctx.range(9).map((bi) => {
      const d = h('div', { class: 'ttt-big', style: { gridRow: track(Math.floor(bi / 3) * 3) + ' / span 3', gridColumn: track((bi % 3) * 3) + ' / span 3' } });
      board.appendChild(d);
      return d;
    });
    const sub = h('p', { class: 'ttt-rule', 'aria-live': 'polite' });
    el.appendChild(sub);
    el.appendChild(board);
    if (api.ctx.input) api.ctx.input.grid(board, '.ttt-c', { cols: 9, start: (list) => Math.max(0, list.findIndex((x) => !x.disabled)) });
    return {
      render(s, info) {
        const res = info.result, line = res && res.line;
        if (info.over) final = { s, info };
        board.classList.toggle('done', !!line);
        const open = info.over ? [] : ultimate.open(s);
        const free = open.length > 1;
        sub.textContent = info.over ? '' : free ? T('Play in any open board.', 'Speel in een open bord naar keuze.') : T('Play in the ' + BOARD_NAME[open[0]] + ' board.', 'Speel in het bord ' + BOARD_NAME[open[0]] + '.');
        cells.forEach((c, m) => {
          const v = s.b[m], bi = Math.floor(m / 9);
          if (c._v !== v) { c.replaceChildren(v == null ? '' : piece(v)); c._v = v; }
          if (v != null) c.firstChild.style.color = info.players[v].color;
          const playable = v == null && open.includes(bi);
          c.disabled = !playable || !info.myTurn;
          c.classList.toggle('act', playable && !free);
          c.setAttribute('aria-label', T('board ', 'bord ') + BOARD_NAME[bi] + T(', square ', ', vak ') + ((m % 9) + 1) + (v == null ? '' : v === 0 ? T(', cross', ', kruisje') : T(', circle', ', rondje')));
        });
        bigs.forEach((d, bi) => {
          const w = s.w[bi];
          d.hidden = w == null;
          if (d._w !== w) { d.replaceChildren(w === 0 || w === 1 ? piece(w) : ''); d._w = w; }
          if (w === 0 || w === 1) d.firstChild.style.color = info.players[w].color;
          d.classList.toggle('draw', w === -1);
          d.classList.toggle('win', !!line && line.includes(bi));
        });
      },
    };
  }

  /* Pass extra facts to the game on finish (levels and achievements read them as data). */
  const mount0 = game.mount;
  game.mount = function (root, ctx) {
    const c = Object.create(ctx);
    c.finish = (o) => ctx.finish(Object.assign({}, o, { data: Object.assign({}, o && o.data, collect(ctx)) }));
    return mount0.call(this, root, c);
  };
})();
