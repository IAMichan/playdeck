/* Ludo via App.registerBoardGame: the cross-shaped race game for 2 to 4 players, humans or computers at every seat.

   Board: a 15×15 grid. The shared track has 52 squares (TRACK, clockwise, index 0 = the square left of red's start);
   colour c starts on TRACK[1 + 13c] and after 51 squares turns into its own home column of 5 squares, then home.
   Colours: 0 red (top left), 1 green (top right), 2 yellow (bottom right), 3 blue (bottom left). Two players get
   red and yellow (opposite corners), three get red, green and yellow.

   State (JSON): tok[seat][k] = -1 in the yard, 0..50 on the track (counted from the seat's own start), 51..55 in the
   home column, 56 home. A turn is { t: 'roll' } and then (when a token can move) { t: 'm', k } for token k.
   The die comes from the seed and a roll counter (die()), so At your pace, replays and levels replay exactly. */
(function (App) {
  'use strict';
  const T = App.T;

  /* ---------- tune ---------- */
  const pct = (d) => (v) => Math.round((v / d) * 100) + '%';
  const TUNE = [
    { key: 'tokens', name: T('Tokens per player', 'Pionnen per speler'), min: 1, max: 4, step: 1, def: 4, restart: true },
    { key: 'exit', name: T('Leave the yard from', 'Uit het hok vanaf'), desc: T('The lowest roll that brings a token out of its yard.', 'De laagste worp waarmee een pion uit zijn hok komt.'), min: 1, max: 6, step: 1, def: 6, restart: true },
    { key: 'err', name: T('Computer mistakes', 'Fouten van de computer'), desc: T('How often the computers play carelessly. Above 100% even the hard computer slips up.', 'Hoe vaak de computers slordig spelen. Boven 100% vergist zelfs de moeilijke computer zich.'), min: 0, max: 3, step: 0.1, def: 1, restart: true, fmt: pct(1) },
    { key: 'speed', name: T('Token speed', 'Snelheid van de pionnen'), desc: T('How fast tokens hop and the die rolls. Only the animation.', 'Hoe snel pionnen springen en de dobbelsteen rolt. Alleen de animatie.'), min: 0.4, max: 3, step: 0.1, def: 1, feel: true, fmt: pct(1) },
  ];
  const TD = Object.fromEntries(TUNE.map((t) => [t.key, t.def]));
  const tn = (s, k) => (s && s.tn && s.tn[k] != null ? s.tn[k] : TD[k]);
  const tuneOf = (o) => Object.fromEntries(TUNE.filter((t) => !t.feel).map((t) => [t.key, Number.isFinite(o && o.tune && o.tune[t.key]) ? o.tune[t.key] : t.def]));

  /* ---------- the board ---------- */
  const TRACK = [];
  const run = (cells) => cells.forEach((c) => TRACK.push(c));
  const line = (r0, c0, dr, dc, n) => Array.from({ length: n }, (_, i) => [r0 + dr * i, c0 + dc * i]);
  run(line(6, 0, 0, 1, 6)); run(line(5, 6, -1, 0, 6)); run([[0, 7]]); run(line(0, 8, 1, 0, 6)); run(line(6, 9, 0, 1, 6)); run([[7, 14]]);
  run(line(8, 14, 0, -1, 6)); run(line(9, 8, 1, 0, 6)); run([[14, 7]]); run(line(14, 6, -1, 0, 6)); run(line(8, 5, 0, -1, 6)); run([[7, 0]]);
  const START = (c) => (1 + 13 * c) % 52;
  const SAFE = new Set([1, 14, 27, 40, 9, 22, 35, 48]); // the four start squares and the four stars
  const HOME_COL = [line(7, 1, 0, 1, 5), line(1, 7, 1, 0, 5), line(7, 13, 0, -1, 5), line(13, 7, -1, 0, 5)];
  const YARD = [[0, 0], [0, 9], [9, 9], [9, 0]];
  const FINISH = [[7.5, 6.85], [6.85, 7.5], [7.5, 8.15], [8.15, 7.5]]; // [row, col] centres in the middle triangles
  const COLS = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
  const END = 56;
  const trackAt = (col, r) => (START(col) + r) % 52;

  function die(seed, k) {
    let x = (seed ^ Math.imul(k + 1, 0x9e3779b1)) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
    x ^= x >>> 16;
    return 1 + ((x >>> 0) % 6);
  }

  /** Where token k of seat p ends with die d, or null when it can't move. */
  function target(s, p, k, d) {
    const pos = s.tok[p][k];
    if (pos === END) return null;
    if (pos < 0) return d >= tn(s, 'exit') ? 0 : null;
    return pos + d <= END ? pos + d : null; // home needs the exact roll
  }
  const movable = (s, p, d) => s.tok[p].map((_, k) => k).filter((k) => target(s, p, k, d) != null);
  const next = (s, p) => (p + 1) % s.np;
  /** Opponent tokens on the track square where seat p lands at relative position r. */
  function victims(s, p, r) {
    if (r < 0 || r > 50) return [];
    const at = trackAt(s.cols[p], r);
    if (s.safe && SAFE.has(at)) return [];
    const out = [];
    for (let q = 0; q < s.np; q++) {
      if (q === p) continue;
      s.tok[q].forEach((x, k) => { if (x >= 0 && x <= 50 && trackAt(s.cols[q], x) === at) out.push([q, k]); });
    }
    return out;
  }

  const rules = {
    setup(rng, o, n) {
      const np = Math.max(2, Math.min(4, n || 2)), tune = tuneOf(o);
      const cnt = Math.max(1, Math.min(4, Math.round(tune.tokens)));
      return {
        v: 1, seed: rng.int(2147483647), n: 0, np, cols: COLS[np], tok: Array.from({ length: np }, () => Array(cnt).fill(-1)),
        turn: 0, phase: 'roll', die: 0, sixes: 0, safe: !o || o.safe !== 'off', three: !o || o.three !== 'off',
        caps: Array(np).fill(0), lost: Array(np).fill(0), streak: Array(np).fill(0), note: null, ply: 0, tn: tune,
      };
    },
    moves(s) {
      if (s.phase === 'over') return [];
      if (s.phase === 'roll') return [{ t: 'roll' }];
      return movable(s, s.turn, s.die).map((k) => ({ t: 'm', k }));
    },
    apply(s, mv) {
      const p = s.turn, o = Object.assign({}, s, { ply: s.ply + 1, note: null });
      if (mv.t === 'roll') {
        const d = die(s.seed, s.n), sixes = d === 6 ? s.sixes + 1 : 0;
        Object.assign(o, { n: s.n + 1, die: d, sixes });
        if (sixes > s.streak[p]) { o.streak = s.streak.slice(); o.streak[p] = sixes; }
        if (s.three && sixes >= 3) return Object.assign(o, { phase: 'roll', turn: next(s, p), sixes: 0, note: { p, d, kind: 'three' } });
        if (!movable(s, p, d).length) {
          return d === 6 ? Object.assign(o, { phase: 'roll', note: { p, d, kind: 'stuck6' } }) : Object.assign(o, { phase: 'roll', turn: next(s, p), sixes: 0, note: { p, d, kind: 'stuck' } });
        }
        return Object.assign(o, { phase: 'move' });
      }
      const k = mv.k, to = target(s, p, k, s.die);
      const tok = s.tok.map((a) => a.slice()), caps = s.caps.slice(), lost = s.lost.slice();
      const hit = victims(s, p, to);
      hit.forEach(([q, j]) => { tok[q][j] = -1; caps[p]++; lost[q]++; });
      tok[p][k] = to;
      Object.assign(o, { tok, caps, lost, note: { p, k, from: s.tok[p][k], to, hit, d: s.die } });
      if (tok[p].every((x) => x === END)) return Object.assign(o, { phase: 'over', winner: p });
      if (s.die === 6) return Object.assign(o, { phase: 'roll' }); // a six: roll again
      return Object.assign(o, { phase: 'roll', turn: next(s, p), sixes: 0 });
    },
    result: (s) => (s.phase === 'over' ? { winner: s.winner } : null),
    score: (s, i) => s.tok[i].filter((x) => x === END).length + '/' + s.tok[i].length,
    ai(s, level, rng) {
      const ms = rules.moves(s);
      if (!ms.length) return null;
      if (ms.length === 1) return ms[0];
      const e = tn(s, 'err'), lv = level == null ? cpuLevel : level;
      if (e > 1 && rng.chance((e - 1) / 4)) return rng.pick(ms);
      if (lv === 0 && rng.chance(Math.min(1, 0.4 * e))) return rng.pick(ms);
      const noise = [14, 4, 0.5][lv] ?? 4;
      let best = ms[0], bv = -Infinity;
      for (const m of ms) {
        const v = scoreMove(s, s.turn, m.k, lv) + (rng.next() - 0.5) * noise * e;
        if (v > bv) { bv = v; best = m; }
      }
      return best;
    },
  };

  /* ---------- the computer: capture, escape danger, get out, progress ---------- */
  /** How many opponent tokens could hit a token of seat p at relative position r with one roll. */
  function threat(s, p, r) {
    if (r < 0 || r > 50) return 0;
    const at = trackAt(s.cols[p], r);
    if (s.safe && SAFE.has(at)) return 0;
    let n = 0;
    for (let q = 0; q < s.np; q++) {
      if (q === p) continue;
      for (const x of s.tok[q]) {
        if (x < 0) { if (at === START(s.cols[q])) n += 0.5; continue; }
        if (x > 50) continue;
        const dist = (at - trackAt(s.cols[q], x) + 52) % 52;
        if (dist >= 1 && dist <= 6 && x + dist <= 50) n++;
      }
    }
    return n;
  }
  function scoreMove(s, p, k, lv) {
    const from = s.tok[p][k], to = target(s, p, k, s.die);
    let v = to / 8;
    const hit = victims(s, p, to);
    hit.forEach(([q, j]) => { v += 80 + s.tok[q][j] / 2; });
    if (from < 0) v += 50;
    if (to === END) v += 45;
    else if (to > 50 && from <= 50) v += 30;
    const before = threat(s, p, from), after = to === END ? 0 : threat(Object.assign({}, s, { tok: s.tok.map((a, q) => (q === p ? a.map((x, i) => (i === k ? to : x)) : a)) }), p, to);
    const weight = lv >= 2 ? 10 + to / 2 : 22;
    v += (before - after) * weight * (before > 0 ? 1.2 : 1);
    if (to <= 50 && s.safe && SAFE.has(trackAt(s.cols[p], to))) v += 12;
    return v;
  }
  let cpuLevel = 1; // the computers' level when the engine passes none (a table with several computers)

  /* ---------- art ---------- */
  const K = '#231F2A', O = `stroke="${K}" stroke-width="2" stroke-linejoin="round"`;
  const pawn = (x, y, c) => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="5" rx="4.6" ry="1.8" fill="rgba(35,31,42,.25)"/><path d="M-3.8 4.6c0-3 1.6-4.4 2-6.4a2.9 2.9 0 1 1 3.6 0c.4 2 2 3.4 2 6.4z" fill="${c}" stroke="${K}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="-.9" cy="-5.6" r=".9" fill="rgba(255,255,255,.7)"/></g>`;
  const ART = `<rect x="1" y="1" width="46" height="46" rx="11" fill="#7B5CC8" ${O}/>`
    + '<path d="M12 2h21L2 33V12A10 10 0 0 1 12 2z" fill="rgba(255,255,255,.12)"/>'
    + '<ellipse cx="24" cy="42" rx="18" ry="2.4" fill="rgba(35,31,42,.24)"/>'
    + `<rect x="6" y="7.5" width="36" height="33" rx="4" fill="#C9BC9F" ${O}/><rect x="6" y="6" width="36" height="33" rx="4" fill="#FBF6EA" ${O}/>`
    + `<rect x="8.5" y="8.5" width="12" height="12" rx="2" fill="#D6453D" stroke="${K}" stroke-width="1.4"/><rect x="27.5" y="8.5" width="12" height="12" rx="2" fill="#4E9F5E" stroke="${K}" stroke-width="1.4"/>`
    + `<rect x="27.5" y="24.5" width="12" height="12" rx="2" fill="#F2C641" stroke="${K}" stroke-width="1.4"/><rect x="8.5" y="24.5" width="12" height="12" rx="2" fill="#3A78C9" stroke="${K}" stroke-width="1.4"/>`
    + `<path d="M24 22.5l-3.5-3.5h7zM24 22.5l3.5 3.5h-7z" fill="#231F2A" opacity=".18"/>`
    + pawn(14.5, 13.5, '#F6EBD3') + pawn(33.5, 30, '#F6EBD3')
    + `<g transform="rotate(12 30 16)"><rect x="25.5" y="11" width="9.5" height="9.5" rx="2.2" fill="#FBF6EA" ${O}/><circle cx="28" cy="13.6" r="1" fill="${K}"/><circle cx="32.5" cy="18" r="1" fill="${K}"/><circle cx="30.25" cy="15.8" r="1" fill="${K}"/></g>`;

  /* ---------- levels ---------- */
  const LV = [];
  const add = (n, cpus, ai, need) => { for (let i = 0; i < n; i++) LV.push([cpus, ai, need || 'win']); };
  add(3, 1, '0'); add(3, 2, '0', 'top2'); add(2, 1, '1'); add(2, 3, '0', 'top2');
  add(3, 2, '1'); add(3, 1, '2'); add(2, 3, '1', 'top2'); add(3, 3, '1'); add(3, 3, '2');
  const AI_TXT = { 0: T('easy', 'makkelijke'), 1: T('normal', 'normale'), 2: T('hard', 'moeilijke') };
  const levels = {
    count: LV.length,
    worlds: [[T('First rolls', 'Eerste worpen'), 1], [T('Busy board', 'Druk bord'), 9], [T('Full table', 'Volle tafel'), 17]],
    get(n) {
      const [cpus, ai, need] = LV[Math.max(0, Math.min(LV.length - 1, n - 1))];
      const who = cpus === 1 ? T('the ', 'de ') + AI_TXT[ai] + ' computer' : cpus + ' ' + AI_TXT[ai] + ' computers';
      const c = {
        options: { cpus, ai, safe: n > 16 && n % 2 ? 'off' : 'on', three: 'on' },
        goal: (need === 'top2' ? T('Win or come second against ', 'Win of word tweede tegen ') : T('Beat ', 'Win van ')) + who + (n > 16 && n % 2 ? T(' (no safe squares)', ' (zonder veilige vakjes)') : ''),
        stars: (r) => (!r.win ? 1 : r.data && r.data.lost === 0 ? 3 : 2),
        starsText: T('Three stars: win without losing a single token to a capture.', 'Drie sterren: win zonder één pion te laten slaan.') + (need === 'top2' ? T(' Coming second: 1 star.', ' Tweede worden: 1 ster.') : ''),
      };
      if (need === 'top2') c.pass = (r) => !!(r.win || (r.data && r.data.rank <= 2));
      return c;
    },
  };

  /* ---------- extra facts for levels and achievements ---------- */
  let final = null;
  const seatOf = (info) => { const hs = info.players.map((p, i) => (p.ai || p.remote ? -1 : i)).filter((i) => i >= 0); return hs.length === 1 ? hs[0] : null; };
  const mySeat = (info) => (info.localSeat != null && info.localSeat >= 0 ? info.localSeat : seatOf(info));
  const progress = (s, p) => s.tok[p].reduce((a, x) => a + (x < 0 ? 0 : x + 1), 0);
  function collect() {
    if (!final) return {};
    const { s, info } = final, me = mySeat(info);
    const d = { vsAI: info.players.some((p) => p.ai), players: s.np, cpus: info.players.filter((p) => p.ai).length };
    if (me == null) return d;
    const rank = 1 + s.tok.filter((_, q) => q !== me && progress(s, q) > progress(s, me)).length;
    return Object.assign(d, { won: s.winner === me, rank: s.winner === me ? 1 : Math.max(2, rank), caps: s.caps[me], lost: s.lost[me], sixes: s.streak[me] });
  }

  const COLOR = ['var(--p-red)', 'var(--p-green)', 'var(--p-yellow)', 'var(--p-blue)'];
  const CNAME = [T('Red', 'Rood'), T('Green', 'Groen'), T('Yellow', 'Geel'), T('Blue', 'Blauw')];
  const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  /** [row, col] centre (in cells) of token k of seat p at position x. */
  function spot(s, p, k, x) {
    const c = s.cols[p];
    if (x < 0) { const [r0, c0] = YARD[c]; return [r0 + (k < 2 ? 1.85 : 4.15), c0 + (k % 2 ? 4.15 : 1.85)]; }
    if (x === END) return FINISH[c];
    if (x > 50) { const [r, cc] = HOME_COL[c][x - 51]; return [r + 0.5, cc + 0.5]; }
    const [r, cc] = TRACK[trackAt(c, x)];
    return [r + 0.5, cc + 0.5];
  }

  const game = App.registerBoardGame({
    id: 'ludo',
    name: T('Ludo', 'Ludo'),
    cat: 'board',
    by: 'IAMichan',
    added: '2026-12-09',
    desc: T('Roll a six to leave your yard, race your tokens around the cross and send others back home.', 'Gooi een zes om uit je hok te komen, race met je pionnen rond het kruis en stuur anderen terug naar huis.'),
    tags: 'ludo pachisi parcheesi dice dobbelsteen pionnen race family familie mens erger je niet',
    icon: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M9.5 3v18M14.5 3v18M3 9.5h18M3 14.5h18"/><circle cx="6.2" cy="6.2" r="1.4"/><circle cx="17.8" cy="17.8" r="1.4"/>',
    art: ART,
    controls: [
      { keys: ['Arrows', 'Tab'], pad: 'dpad', do: T('Move between the tokens that can go', 'Tussen de pionnen die kunnen bewegen') },
      { keys: 'Enter', pad: 'A', touch: T('Tap a glowing token', 'Tik op een oplichtende pion'), do: T('Move the token', 'Pion zetten') },
      { keys: ['R', 'Space'], pad: 'X', touch: T('Tap Roll', 'Tik op Gooi'), do: T('Roll the die', 'Dobbelen') },
    ],
    help: T(`<p>Each player has four tokens in their <b>yard</b>. Take turns rolling the die and race all your tokens once around the board, up your own coloured <b>home column</b> and into the middle. The first to bring all four home wins.</p>
      <ul><li>Roll a <b>6</b> to bring a token out of the yard onto your start square.</li>
      <li>Move one token as many squares as you rolled. A <b>6</b> gives you another roll; three sixes in a row end your turn without a move (you can switch this off). If no token can move, your turn passes, but after a 6 you still roll again.</li>
      <li>Land on a square with an opponent's token to <b>capture</b> it: it goes back to its yard.</li>
      <li>Tokens on a <b>safe square</b> (the start squares and the stars) can't be captured. You can switch safe squares off.</li>
      <li>You need the <b>exact roll</b> to reach home. Your home column is yours alone: nobody can capture you there.</li></ul>
      <p>Tap Roll (or press R or Space), then tap a glowing token. With only one token that can move, it moves by itself. Play against the computer, with 2 or 3 computers, or 2 to 4 players on one device, with computers in any empty seats.</p>`,
    `<p>Iedereen heeft vier pionnen in zijn <b>hok</b>. Gooi om de beurt met de dobbelsteen en race met al je pionnen één keer rond het bord, je eigen gekleurde <b>thuisrij</b> op en het midden in. Wie als eerste alle vier thuis heeft, wint.</p>
      <ul><li>Gooi een <b>6</b> om een pion uit het hok op je startvakje te zetten.</li>
      <li>Verzet één pion zoveel vakjes als je gooide. Een <b>6</b> geeft je nog een worp; drie zessen op rij beëindigen je beurt zonder zet (dat kun je uitzetten). Kan geen pion bewegen, dan gaat de beurt over, maar na een 6 gooi je toch nog een keer.</li>
      <li>Land op een vakje met een pion van een ander om hem te <b>slaan</b>: die gaat terug naar zijn hok.</li>
      <li>Pionnen op een <b>veilig vakje</b> (de startvakjes en de sterren) kun je niet slaan. Veilige vakjes kun je uitzetten.</li>
      <li>Je moet <b>precies</b> uitgooien om thuis te komen. Je thuisrij is alleen van jou: daar slaat niemand je.</li></ul>
      <p>Tik op Gooi (of druk R of Spatie) en tik daarna een oplichtende pion aan. Kan er maar één pion bewegen, dan gaat die vanzelf. Speel tegen de computer, tegen 2 of 3 computers, of met 2 tot 4 spelers op één toestel, met computers op lege plekken.</p>`),
    players: { min: 2, max: 4 },
    options: [
      { key: 'safe', label: T('Safe squares', 'Veilige vakjes'), choices: [['on', T('On', 'Aan')], ['off', T('Off', 'Uit')]], def: 'on' },
      { key: 'three', label: T('Three sixes end the turn', 'Drie zessen: beurt voorbij'), choices: [['on', T('On', 'Aan')], ['off', T('Off', 'Uit')]], def: 'on' },
    ],
    levels,
    tune: TUNE,
    achievements: [
      { id: 'hunter', name: T('Hunter', 'Jager'), desc: T('Capture three tokens in one game.', 'Sla drie pionnen in één potje.'), icon: 'flame', test: (e) => !!(e.data && e.data.caps >= 3) },
      { id: 'untouched', name: T('Untouchable', 'Onaantastbaar'), desc: T('Win without losing a single token to a capture.', 'Win zonder één pion te laten slaan.'), icon: 'medal', test: (e) => !!(e.data && e.data.won && e.data.lost === 0) },
      { id: 'sixes', name: T('Lucky streak', 'Geluksreeks'), desc: T('Roll three sixes in a row.', 'Gooi drie zessen op rij.'), icon: 'starFill', test: (e) => !!(e.data && e.data.sixes >= 3) },
      { id: 'table', name: T('King of the table', 'Tafelkoning'), desc: T('Beat three computers at once.', 'Win van drie computers tegelijk.'), icon: 'crown', test: (e) => !!(e.data && e.data.won && e.data.cpus >= 3) },
      { id: 'master', name: T('Ludo master', 'Ludomeester'), desc: T('Beat the hard computer.', 'Win van de moeilijke computer.'), icon: 'trophy', test: (e) => !!(e.data && e.data.vsAI && e.data.won && String(e.options && e.options.ai) === '2') },
    ],
    rules,
    css: `
    .ludo-wrap { width: min(100%, 520px); display: flex; flex-direction: column; gap: 10px; align-items: stretch; }
    .ludo-board { position: relative; display: grid; grid-template: repeat(15, minmax(0, 1fr)) / repeat(15, minmax(0, 1fr)); aspect-ratio: 1; padding: 0; border-radius: 14px; overflow: hidden;
      background: var(--p-paper); border: 2px solid var(--ill-ink); box-shadow: 0 5px 0 #C9BC9F, 0 5px 0 2px var(--ill-ink), 0 12px 0 2px var(--ill-shadow); margin-bottom: 10px; }
    .ludo-sq { box-shadow: inset 0 0 0 .5px rgba(35, 31, 42, .35); background: var(--p-paper); position: relative; }
    .ludo-sq.st, .ludo-sq.hm { background: var(--c); }
    .ludo-sq.safe::after { content: ""; position: absolute; inset: 16%; background: rgba(35, 31, 42, .22); clip-path: polygon(50% 0, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%); }
    .ludo-sq.st.safe::after { background: rgba(255, 255, 255, .55); }
    .ludo-yard { grid-row: span 6; grid-column: span 6; background: var(--c); box-shadow: inset 0 0 0 1.5px var(--ill-ink); display: grid; place-items: center; }
    .ludo-yard > div { width: 70%; aspect-ratio: 1; border-radius: 18%; background: var(--p-paper); box-shadow: inset 0 0 0 1.5px var(--ill-ink), 0 3px 0 rgba(35, 31, 42, .2); display: grid; grid-template: 1fr 1fr / 1fr 1fr; padding: 6%; gap: 12%; box-sizing: border-box; }
    .ludo-yard i { border-radius: 50%; background: color-mix(in srgb, var(--c) 35%, var(--p-paper)); box-shadow: inset 0 0 0 1.5px rgba(35, 31, 42, .45); }
    .ludo-mid { grid-row: 7 / span 3; grid-column: 7 / span 3; position: relative; box-shadow: inset 0 0 0 1.5px var(--ill-ink); }
    .ludo-mid i { position: absolute; inset: 0; background: var(--c); }
    .ludo-mid i:nth-child(1) { clip-path: polygon(0 0, 50% 50%, 0 100%); } .ludo-mid i:nth-child(2) { clip-path: polygon(0 0, 100% 0, 50% 50%); }
    .ludo-mid i:nth-child(3) { clip-path: polygon(100% 0, 100% 100%, 50% 50%); } .ludo-mid i:nth-child(4) { clip-path: polygon(0 100%, 50% 50%, 100% 100%); }
    .ludo-tok { position: absolute; width: 5.4%; aspect-ratio: 1; padding: 0; margin: 0; border: 0; border-radius: 50% 50% 46% 46%; translate: -50% -62%; z-index: 2; cursor: default;
      background: var(--c); box-shadow: inset 0 0 0 1.6px var(--ill-ink), inset 0 -3px 0 rgba(35, 31, 42, .25), 0 2px 0 var(--ill-ink); transition: left var(--hop, .14s) var(--ease), top var(--hop, .14s) var(--ease); outline: none; }
    .ludo-tok::before { content: ""; position: absolute; left: 24%; top: 16%; width: 26%; height: 26%; border-radius: 50%; background: rgba(255, 255, 255, .6); }
    .ludo-tok.can { cursor: pointer; z-index: 4; animation: ludo-bob .7s ease-in-out infinite alternate; box-shadow: inset 0 0 0 1.6px var(--ill-ink), inset 0 -3px 0 rgba(35, 31, 42, .25), 0 2px 0 var(--ill-ink), 0 0 0 3px var(--p-paper), 0 0 0 5px var(--ill-ink); }
    .ludo-tok:focus-visible { box-shadow: inset 0 0 0 1.6px var(--ill-ink), 0 0 0 3px var(--p-paper), 0 0 0 6px var(--p-blue); z-index: 5; }
    .ludo-tok.hop { animation: ludo-hop var(--hop, .14s) ease-out; }
    .ludo-tok.home { width: 4%; }
    .ludo-bar { display: flex; align-items: center; justify-content: center; gap: 12px; min-height: 54px; }
    .ludo-die { width: 50px; aspect-ratio: 1; display: grid; grid-template: repeat(3, 1fr) / repeat(3, 1fr); padding: 13%; border-radius: 22%; box-sizing: border-box; flex: none;
      background: var(--p-paper); border: 2px solid var(--ill-ink); box-shadow: inset 0 -4px 0 color-mix(in srgb, var(--c, var(--p-paper)) 70%, transparent), 0 3px 0 var(--ill-ink); }
    .ludo-die i { place-self: center; width: 78%; aspect-ratio: 1; border-radius: 50%; background: var(--ill-ink); visibility: hidden; }
    .ludo-die i.on { visibility: visible; }
    .ludo-die.roll { animation: ludo-tumble calc(.5s / var(--ludo-speed, 1)) cubic-bezier(.3, .7, .3, 1) both; }
    .ludo-roll { min-width: 130px; }
    .ludo-status { font-size: 14px; color: var(--muted); text-align: center; min-height: 20px; }
    .ludo-status b { color: var(--ink); }
    .ludo-dot { display: inline-block; width: 11px; height: 11px; border-radius: 50%; background: var(--c); box-shadow: 0 0 0 1.5px var(--ill-ink); margin-right: 5px; vertical-align: -1px; }
    @keyframes ludo-bob { from { translate: -50% -62%; } to { translate: -50% -78%; } }
    @keyframes ludo-hop { 0% { translate: -50% -62%; } 50% { translate: -50% -110%; } 100% { translate: -50% -62%; } }
    @keyframes ludo-tumble { 0% { transform: translate(-30%, -60%) rotate(-260deg) scale(.7); } 55% { transform: translate(5%, 5%) rotate(25deg); } 80% { transform: rotate(-6deg); } 100% { transform: none; } }
    @media (max-width: 420px) { .ludo-tok { width: 6%; } .ludo-die { width: 42px; } }
    @media (prefers-reduced-motion: reduce) { .ludo-tok, .ludo-tok.can, .ludo-tok.hop, .ludo-die.roll { animation: none; transition: none; } }
    `,
    view: {
      mount(el, api) {
        const { h } = api.ctx;
        final = null;
        const s0 = api.state;
        const board = h('div', { class: 'ludo-board board', role: 'group', 'aria-label': T('Ludo board', 'Ludobord') });
        // the board itself: yards, the cross of squares, the home columns and the middle
        const used = s0.cols;
        YARD.forEach(([r, c], col) => board.appendChild(h('div', { class: 'ludo-yard', style: { gridRow: r + 1 + ' / span 6', gridColumn: c + 1 + ' / span 6', '--c': used.includes(col) ? COLOR[col] : 'color-mix(in srgb, ' + COLOR[col] + ' 30%, var(--p-paper))' } }, h('div', null, h('i'), h('i'), h('i'), h('i')))));
        TRACK.forEach(([r, c], i) => {
          const st = [0, 1, 2, 3].find((col) => START(col) === i);
          board.appendChild(h('div', { class: 'ludo-sq' + (st != null ? ' st' : '') + (s0.safe && SAFE.has(i) ? ' safe' : ''), style: { gridRow: String(r + 1), gridColumn: String(c + 1), '--c': st != null ? COLOR[st] : null } }));
        });
        HOME_COL.forEach((cells, col) => cells.forEach(([r, c]) => board.appendChild(h('div', { class: 'ludo-sq hm', style: { gridRow: String(r + 1), gridColumn: String(c + 1), '--c': COLOR[col] } }))));
        board.appendChild(h('div', { class: 'ludo-mid' }, [0, 1, 2, 3].map((col) => h('i', { style: { '--c': COLOR[col] } }))));
        const toks = s0.tok.map((row, p) => row.map((_, k) => {
          const b = h('button', { type: 'button', class: 'ludo-tok', tabindex: '-1', 'data-sym': String(s0.cols[p]), style: { '--c': COLOR[s0.cols[p]] }, onclick: () => tapTok(p, k) });
          board.appendChild(b);
          return b;
        }));
        const dieFace = h('div', { class: 'ludo-die', 'aria-hidden': 'true' }, Array.from({ length: 9 }, () => h('i')));
        const rollBtn = h('button', { type: 'button', class: 'btn primary ludo-roll', onclick: () => roll() }, T('Roll', 'Gooi'));
        const status = h('div', { class: 'ludo-status', 'aria-live': 'polite' });
        el.appendChild(h('div', { class: 'ludo-wrap' }, board, h('div', { class: 'ludo-bar' }, dieFace, rollBtn), status));

        // the player chips above the board get the token colour and symbol of their seat
        const chips = el.parentElement ? el.parentElement.querySelectorAll('.tb-player .sw') : [];
        chips.forEach((sw, p) => { if (s0.cols[p] != null) { sw.style.background = COLOR[s0.cols[p]]; sw.dataset.sym = String(s0.cols[p]); } });

        let S = s0, I = null, busy = false, dead = false, queue = Promise.resolve(), autoT = null;
        api.ctx.cleanup(() => { dead = true; if (autoT) clearTimeout(autoT); });
        const wait = (ms) => new Promise((res) => api.ctx.timeout(res, ms));
        const hopMs = () => Math.round(140 / api.ctx.tune('speed'));
        const names = () => (I ? I.players.map((p) => p.name) : []);

        function place(s, quiet) {
          s.tok.forEach((row, p) => row.forEach((x, k) => {
            const [r, c] = spot(s, p, k, x);
            // tokens sharing a square shift a little, so each stays visible and tappable
            const twins = s.tok.flatMap((rr, q) => rr.map((y, j) => [q, j, y])).filter(([q, j, y]) => y >= 0 && y !== END && (q !== p || j !== k) && (q * 4 + j) < (p * 4 + k) && spot(s, q, j, y).join() === [r, c].join()).length;
            const b = toks[p][k];
            if (quiet) b.style.transition = 'none';
            b.style.left = ((c + twins * 0.28) / 15) * 100 + '%';
            b.style.top = ((r - twins * 0.22) / 15) * 100 + '%';
            b.classList.toggle('home', x === END);
            if (quiet) { void b.offsetWidth; b.style.transition = ''; }
          }));
        }
        function paintDie(v, p, anim) {
          dieFace.querySelectorAll('i').forEach((pip, i) => pip.classList.toggle('on', !!v && PIPS[v].includes(i)));
          dieFace.style.setProperty('--c', p != null ? COLOR[S.cols[p]] : 'var(--p-paper)');
          if (anim && !App.reducedMotion()) { dieFace.classList.remove('roll'); void dieFace.offsetWidth; dieFace.style.setProperty('--ludo-speed', api.ctx.tune('speed')); dieFace.classList.add('roll'); }
        }
        const canMove = () => I && I.myTurn && !busy && S.phase === 'move' && !I.over;
        function marks() {
          const ms = canMove() ? movable(S, S.turn, S.die) : [];
          const nm = names();
          toks.forEach((row, p) => row.forEach((b, k) => {
            const on = p === S.turn && ms.includes(k), x = S.tok[p][k];
            b.classList.toggle('can', on);
            b.tabIndex = on ? 0 : -1;
            b.setAttribute('aria-disabled', on ? 'false' : 'true');
            const where = x < 0 ? T('in the yard', 'in het hok') : x === END ? T('home', 'thuis') : x > 50 ? T(`in the home column, ${END - x} to go`, `in de thuisrij, nog ${END - x}`) : T(`square ${x + 1} of 51`, `vakje ${x + 1} van 51`);
            b.setAttribute('aria-label', CNAME[S.cols[p]] + ' ' + (k + 1) + (nm[p] ? ' (' + nm[p] + ')' : '') + ': ' + where + (on ? T(', can move', ', kan zetten') : ''));
          }));
          rollBtn.disabled = !(I && I.myTurn && !busy && S.phase === 'roll' && !I.over);
          rollBtn.hidden = !!(I && I.over);
        }
        function text() {
          const nm = names(), s = S;
          const dot = (p) => h('span', { class: 'ludo-dot', style: { '--c': COLOR[s.cols[p]] } });
          if (I && I.result) { status.replaceChildren(dot(I.result.winner), h('b', null, nm[I.result.winner]), T(' brings every token home and wins!', ' heeft alle pionnen thuis en wint!')); return; }
          const parts = [];
          const n = s.note;
          if (n && n.kind === 'stuck') parts.push(h('b', null, nm[n.p]), T(` rolled ${n.d}: no move. `, ` gooide ${n.d}: geen zet. `));
          else if (n && n.kind === 'stuck6') parts.push(T('A 6 but no move: roll again. ', 'Een 6 maar geen zet: gooi nog eens. '));
          else if (n && n.kind === 'three') parts.push(h('b', null, nm[n.p]), T(' rolled three sixes: turn over. ', ' gooide drie zessen: beurt voorbij. '));
          else if (n && n.hit && n.hit.length) parts.push(h('b', null, nm[n.p]), T(' captures ', ' slaat ') + n.hit.map(([q]) => nm[q]).join(', ') + '! ');
          parts.push(dot(s.turn), h('b', null, nm[s.turn] || ''));
          if (s.phase === 'roll') parts.push(n && n.d === 6 && n.p === s.turn && n.kind !== 'three' ? T(' rolls again', ' gooit nog eens') : T(' to roll', ' moet gooien'));
          else parts.push(T(` rolled ${s.die}: pick a token`, ` gooide ${s.die}: kies een pion`));
          status.replaceChildren(...parts);
        }
        function roll() { if (I && I.myTurn && !busy && S.phase === 'roll') api.move({ t: 'roll' }); }
        function tapTok(p, k) {
          if (!canMove() || p !== S.turn || !movable(S, p, S.die).includes(k)) return;
          api.move({ t: 'm', k });
        }
        /** Hop a token square by square from one position to another. */
        async function hop(s, p, k, from, to) {
          const b = toks[p][k], path = [];
          if (from < 0) path.push(0); else for (let x = from + 1; x <= to; x++) path.push(x);
          const ms = hopMs();
          b.style.setProperty('--hop', ms + 'ms');
          b.style.zIndex = '6';
          for (const x of path) {
            if (dead) return;
            const [r, c] = spot(s, p, k, x);
            b.style.left = (c / 15) * 100 + '%';
            b.style.top = (r / 15) * 100 + '%';
            if (!App.reducedMotion()) { b.classList.remove('hop'); void b.offsetWidth; b.classList.add('hop'); await wait(ms); }
          }
          b.classList.remove('hop');
          b.style.zIndex = '';
        }

        async function draw(s, info) {
          if (dead) return;
          const prev = S, changed = s !== prev;
          S = s; I = info;
          if (info.over) final = { s, info };
          if (autoT) { clearTimeout(autoT); autoT = null; }
          const L = info.last;
          if (changed && L && L.t === 'm' && s.note && s.note.k === L.k) {
            busy = true; marks();
            await hop(prev, s.note.p, L.k, s.note.from, s.note.to);
            if (s.note.hit.length) { api.ctx.sfx.good(); api.ctx.vibrate(20); } else api.ctx.sfx.tap();
            if (s.note.to === END) api.ctx.sfx.good();
            busy = false;
            if (dead) return;
          }
          place(s, !changed);
          if (changed && L && L.t === 'roll') { paintDie(s.note ? s.note.d : s.die, prev.turn, true); api.ctx.vibrate(8); }
          else if (!changed) paintDie(s.die, s.turn, false);
          marks();
          text();
          // only one token can move (or all that can end up the same): it moves by itself
          if (canMove()) {
            const ms = movable(S, S.turn, S.die), ends = new Set(ms.map((k) => (S.tok[S.turn][k] < 0 ? 'y' : S.tok[S.turn][k])));
            if (ends.size === 1) {
              const at = S;
              autoT = setTimeout(() => { autoT = null; if (S === at && canMove()) api.move({ t: 'm', k: ms[0] }); }, 650 / api.ctx.tune('speed'));
            } else if (!el.contains(document.activeElement) || document.activeElement === rollBtn) toks[S.turn][ms[0]].focus();
          } else if (I.myTurn && S.phase === 'roll' && document.activeElement && el.contains(document.activeElement) && document.activeElement !== rollBtn) rollBtn.focus();
        }

        // arrows: between the tokens that can move
        board.addEventListener('keydown', (e) => {
          if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
          e.preventDefault();
          const list = [...board.querySelectorAll('.ludo-tok.can')];
          if (!list.length) return;
          const i = list.indexOf(document.activeElement), d = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
          list[(i + d + list.length) % list.length].focus();
        });
        api.ctx.keys((e) => {
          if (e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return;
          if (e.key === 'r' || e.key === 'R' || e.key === ' ') { if (I && I.myTurn && S.phase === 'roll') { e.preventDefault(); roll(); } }
        });

        return {
          render(s, info) { queue = queue.then(() => draw(s, info)).catch((e) => console.error(e)); },
        };
      },
    },
  });

  game.rules = Object.assign(rules, { die, TRACK, target, victims, threat }); // for tests and tools

  /* Custom finish (data for levels and achievements) and tables with several computers. The engine only knows one
     opponent against the computer; with more computers the game starts as 'together' with computer players, and the
     result is seen from the player's side again (as in js/games/crazy-eights.js). */
  const CPU = [['Computer', '🤖'], ['Robbie', '🦾'], ['Pixel', '👾']];
  const mount0 = game.mount;
  function crowd(root, c, ctx, humans, cpus, lvl) {
    c.players = humans.concat(CPU.slice(0, cpus).map(([name, avatar]) => ({ name, avatar, ai: true })));
    c.__crowd = lvl;
    cpuLevel = lvl;
    let mounting = true;
    Object.defineProperty(c, 'mode', { get: () => (mounting ? 'local' : ctx.mode), configurable: true });
    try { return mount0.call(game, root, c); } finally { mounting = false; }
  }
  game.mount = function (root, ctx) {
    const me = App.profile.active();
    const meP = { name: me.name, avatar: me.avatar, color: me.color, local: true };
    const c = Object.create(ctx);
    c.finish = (o) => {
      o = Object.assign({}, o);
      const data = collect();
      if (c.__crowd != null && o.winnerPlayer !== undefined) {
        const w = o.winnerPlayer, humans = (c.players || []).filter((p) => !p.ai).length;
        if (humans === 1) {
          o.win = !!(w && !w.ai);
          o.title = o.win ? T('You won!', 'Gewonnen!') : w ? w.name + T(' wins', ' wint') : T('Draw', 'Gelijkspel');
          o.text = o.win || !data.rank ? '' : T(`You finish ${data.rank}${['', 'st', 'nd', 'rd'][data.rank] || 'th'}.`, `Jij eindigt als ${data.rank}e.`);
          o.options = Object.assign({}, o.options, { ai: String(c.__crowd), cpus: c.players.length - 1 });
          if (o.win && !ctx.sandbox) App.records(game.id).set('stat:aiwins', App.records(game.id).get('stat:aiwins', 0) + 1);
        }
      }
      o.data = Object.assign({}, o.data, data);
      return ctx.finish(o);
    };
    if (ctx.mode === 'level') {
      const cpus = +ctx.option('cpus', 1);
      if (cpus > 1) return crowd(root, c, ctx, [meP], Math.min(3, cpus), +ctx.option('ai', '1'));
    }
    cpuLevel = 1;
    const out = mount0.call(this, root, c);
    if (ctx.mode === 'solo') {
      // extra choices on the start screen: a fuller table with computers, or friends with computers in the empty seats
      const setup = root.querySelector('.tb-setup'), first = setup && setup.querySelector('.tb-mode');
      if (setup && first) {
        const { h, icon } = App;
        const n = Math.max(3, Math.min(4, +ctx.setting('seats', 4) || 4));
        const pick = ctx.seg([[3, T('3 seats', '3 plekken')], [4, T('4 seats', '4 plekken')]], n, (v) => { ctx.setSetting('seats', v); ctx.restart(); });
        const art = (k) => (App.shell.art ? App.shell.art(k, 'tb-art') : h('div', { class: 'gi', style: { '--c': 'var(--c-board)' } }, icon('users')));
        const lvl = () => +ctx.option('ai', '1');
        const vsMany = h('button', { class: 'tb-mode', onclick: () => { root.replaceChildren(); crowd(root, c, ctx, [meP], n - 1, lvl()); } },
          art('robot'), h('div', null, h('b', null, T('Against more computers', 'Tegen meer computers')), h('small', null, T(`You and ${n - 1} computers at the table`, `Jij en ${n - 1} computers aan tafel`))), icon('arrowR', 'chev'));
        const mixed = h('button', { class: 'tb-mode', onclick: () => App.shell.pickPlayers({ name: game.name, players: { min: 1, max: n - 1 } }, (ps) => { root.replaceChildren(); crowd(root, c, ctx, ps, n - ps.length, lvl()); }) },
          art('friends'), h('div', null, h('b', null, T('Friends and computers', 'Vrienden en computers')), h('small', null, T(`On this device, computers fill the empty seats (${n} in all)`, `Op dit toestel, computers vullen de lege plekken (${n} in totaal)`))), icon('arrowR', 'chev'));
        first.after(App.settingsCard([[T('At the table', 'Aan tafel'), pick]]), vsMany, mixed);
      }
    }
    return out;
  };
})(window.App);
