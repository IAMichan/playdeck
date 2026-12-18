/* Tournaments (#/tournament): 3 to 16 players on one device, for a game night that needs a cup.
   - Knockout: a single-elimination bracket; the top seeds get a bye when the number of players is not a power of two.
   - Round robin: everyone plays everyone once (circle method; with an odd number one player sits out each round).
     3 points for a win, 1 for a draw.
   - Mixed: a round robin with a different game every round, from the games two players can play on one device or
     take turns at with the same puzzle (score race).
   A match is played in the app (the result comes straight from ctx.finish: winner, ranking or points) or in real
   life and entered by hand. The tournament is stored on the device (key 'tournament'), so it survives a reload and
   can be continued from the home screen. A podium with confetti and a share image at the end.
   Loaded on demand (js/shell/party.js). App.tournament holds the pure logic (create, record, standings, next). */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const PR = App.progress;
  const T = App.T;
  const KEY = 'tournament';
  const MIN = 3, MAX = 16;
  const BYE = -1; // a slot without a player; null = not decided yet

  /* ---------- logic ---------- */
  /** Standard bracket order for size 2^k: seed 1 meets the last seed, and seeds 1 and 2 can only meet in the final. */
  function bracketOrder(size) {
    let o = [1];
    while (o.length < size) { const m = o.length * 2; o = o.flatMap((x) => [x, m + 1 - x]); }
    return o;
  }
  const levelOf = (p) => (p.profile ? PR.levelInfo((App.profile.getFor(p.profile, 'stats', {}) || {}).xp || 0).level : 0);
  const match = (a, b) => ({ a, b, r: null });
  /** Winner of a played match (a player index, BYE when both sides were empty), or null. */
  function winner(m) {
    if (m.r === 'a') return m.a;
    if (m.r === 'b') return m.b;
    if (m.r === 'bye') return m.a >= 0 ? m.a : m.b;
    return null;
  }

  /** o = { name, format: 'knockout' | 'league' | 'mixed', players: [{ name, avatar, color, profile? }],
             seeding: 'random' | 'level' | 'order', game: id | '' (in real life), pool: [ids] (mixed), seed? } */
  function create(o) {
    const rng = App.makeRng(o.seed != null ? o.seed : App.randomSeed());
    const idx = o.players.map((_, i) => i);
    let order = idx;
    if (o.seeding === 'random') order = rng.shuffle(idx.slice());
    else if (o.seeding === 'level') { const lv = o.players.map(levelOf); order = rng.shuffle(idx.slice()).sort((a, b) => lv[b] - lv[a]); }
    const players = order.map((i) => { const p = o.players[i]; return { name: String(p.name).slice(0, 20), avatar: p.avatar, color: p.color, profile: p.profile || null }; });
    const n = players.length;
    const format = ['knockout', 'league', 'mixed'].includes(o.format) ? o.format : 'knockout';
    const t = { v: 1, name: (o.name || '').trim().slice(0, 40) || T('Tournament', 'Toernooi'), format, seeding: o.seeding, game: format === 'mixed' ? '' : o.game || '', players, rounds: [], created: Date.now(), done: false };
    if (format === 'knockout') {
      const size = 2 ** Math.ceil(Math.log2(n)), ord = bracketOrder(size);
      const first = [];
      for (let k = 0; k < size; k += 2) first.push(match(ord[k] <= n ? ord[k] - 1 : BYE, ord[k + 1] <= n ? ord[k + 1] - 1 : BYE));
      t.rounds.push(first);
      for (let m = size / 4; m >= 1; m /= 2) t.rounds.push(Array.from({ length: m }, () => match(null, null)));
    } else {
      const ids = idx.slice();
      if (n % 2) ids.push(BYE);
      const m = ids.length;
      for (let r = 0; r < m - 1; r++) {
        const round = [];
        for (let k = 0; k < m / 2; k++) {
          const a = ids[k], b = ids[m - 1 - k];
          if (a !== BYE && b !== BYE) round.push(k === 0 && r % 2 ? match(b, a) : match(a, b)); // the fixed player alternates who starts
        }
        t.rounds.push(round);
        ids.splice(1, 0, ids.pop()); // rotate everyone except the first
      }
      if (format === 'mixed') {
        const pool = (o.pool || []).slice();
        let bag = [], prev = null;
        // a shuffled bag: every game once before any game comes back, never the same game twice in a row
        t.games = t.rounds.map(() => {
          if (!pool.length) return '';
          if (!bag.length) bag = rng.shuffle(pool.slice());
          let id = bag.pop();
          if (id === prev && bag.length) { bag.unshift(id); id = bag.pop(); }
          return (prev = id);
        });
      }
    }
    return advance(t);
  }

  /** Byes go through, winners move up the bracket, and done is set when the last match is played. */
  function advance(t) {
    if (t.format !== 'knockout') {
      t.done = t.rounds.every((r) => r.every((m) => !!m.r));
      return t;
    }
    t.rounds.forEach((round, ri) => round.forEach((m, k) => {
      if (!m.r && m.a !== null && m.b !== null && (m.a === BYE || m.b === BYE)) m.r = 'bye';
      const next = t.rounds[ri + 1];
      if (next) next[k >> 1][k % 2 ? 'b' : 'a'] = m.r ? winner(m) : null;
    }));
    t.done = !!t.rounds[t.rounds.length - 1][0].r;
    return t;
  }

  const playable = (m) => !m.r && m.a !== null && m.b !== null && m.a >= 0 && m.b >= 0;
  /** In a knockout a result can change until the next match of the winner is played. */
  function editable(t, ri, mi) {
    const m = t.rounds[ri] && t.rounds[ri][mi];
    if (!m || m.a == null || m.b == null || m.a < 0 || m.b < 0) return false;
    if (t.format !== 'knockout') return true;
    const next = t.rounds[ri + 1];
    return !next || !next[mi >> 1].r;
  }

  /** Records a result: r = 'a' | 'b' | 'draw' (not in a knockout), optional scores sa/sb. Returns false if not allowed. */
  function record(t, ri, mi, r, sa, sb, how) {
    if (!editable(t, ri, mi) || !['a', 'b', 'draw'].includes(r) || (r === 'draw' && t.format === 'knockout')) return false;
    const m = t.rounds[ri][mi];
    m.r = r;
    m.how = how || 'hand';
    if (Number.isFinite(sa) && Number.isFinite(sb)) { m.sa = sa; m.sb = sb; } else { delete m.sa; delete m.sb; }
    delete m.txt;
    advance(t);
    return true;
  }

  /** The first match still to play, as { ri, mi }, or null. */
  function next(t) {
    for (let ri = 0; ri < t.rounds.length; ri++) {
      const mi = t.rounds[ri].findIndex(playable);
      if (mi >= 0) return { ri, mi };
    }
    return null;
  }

  /** Ranking. Round robin: points (3 win, 1 draw), then the points in the matches between the tied players,
      then score difference, then wins, then seed. Knockout: the round a player got knocked out in (champion first).
      Rows: { i, p, rank, played, w, d, l, pts, diff, out } */
  function standings(t) {
    const rows = t.players.map((p, i) => ({ i, p, played: 0, w: 0, d: 0, l: 0, pts: 0, sf: 0, sa: 0, diff: 0, mini: 0, out: Infinity }));
    const each = (fn) => t.rounds.forEach((r, ri) => r.forEach((m) => { if (m.r && m.r !== 'bye' && m.a >= 0 && m.b >= 0) fn(m, ri); }));
    each((m, ri) => {
      const A = rows[m.a], B = rows[m.b];
      A.played++; B.played++;
      if (m.r === 'draw') { A.d++; B.d++; A.pts++; B.pts++; }
      else { const W = m.r === 'a' ? A : B, L = m.r === 'a' ? B : A; W.w++; L.l++; W.pts += 3; L.out = ri; }
      if (m.sa != null && m.sb != null) { A.sf += m.sa; A.sa += m.sb; B.sf += m.sb; B.sa += m.sa; }
    });
    rows.forEach((x) => (x.diff = x.sf - x.sa));
    let key;
    if (t.format === 'knockout') {
      key = (x) => [x.out, x.w];
    } else {
      // head to head: points from the matches among players with the same number of points
      each((m) => {
        const A = rows[m.a], B = rows[m.b];
        if (A.pts !== B.pts) return;
        if (m.r === 'draw') { A.mini++; B.mini++; } else (m.r === 'a' ? A : B).mini += 3;
      });
      key = (x) => [x.pts, x.mini, x.diff, x.w];
    }
    const cmp = (a, b) => { const ka = key(a), kb = key(b); for (let k = 0; k < ka.length; k++) if (ka[k] !== kb[k]) return kb[k] - ka[k]; return 0; };
    const out = rows.slice().sort((a, b) => cmp(a, b) || a.i - b.i);
    out.forEach((x, k) => (x.rank = k > 0 && cmp(out[k - 1], x) === 0 ? out[k - 1].rank : k + 1));
    return out;
  }

  /** The champion(s) of a finished tournament. */
  function champions(t) {
    if (!t.done) return [];
    if (t.format === 'knockout') { const w = winner(t.rounds[t.rounds.length - 1][0]); return w >= 0 ? [w] : []; }
    return standings(t).filter((x) => x.rank === 1).map((x) => x.i);
  }

  App.tournament = { create, record, advance, next, standings, champions, editable, bracketOrder, winner, BYE };

  /* ---------- storage ---------- */
  const load = () => { const t = App.store.get(KEY, null); return t && t.v === 1 && Array.isArray(t.players) && Array.isArray(t.rounds) ? t : null; };
  const save = (t) => App.store.set(KEY, t);

  /* ---------- texts ---------- */
  const FORMATS = {
    knockout: { title: () => T('Knockout', 'Knock-out'), sub: () => T('Lose once and you are out. Top seeds get a bye.', 'Eén keer verliezen en je ligt eruit. De hoogste plaatsingen krijgen een bye.') },
    league: { title: () => T('Round robin', 'Competitie'), sub: () => T('Everyone plays everyone. 3 points for a win, 1 for a draw.', 'Iedereen speelt tegen iedereen. 3 punten voor winst, 1 voor gelijkspel.') },
    mixed: { title: () => T('Mixed', 'Gemengd'), sub: () => T('Round robin with a different game every round.', 'Competitie met elke ronde een ander spel.') },
  };
  function roundName(t, ri) {
    if (t.format !== 'knockout') return T(`Round ${ri + 1}`, `Ronde ${ri + 1}`);
    const left = t.rounds.length - ri;
    return left === 1 ? T('Final', 'Finale') : left === 2 ? T('Semi-finals', 'Halve finales') : left === 3 ? T('Quarter-finals', 'Kwartfinales') : T(`Round ${ri + 1}`, `Ronde ${ri + 1}`);
  }
  const gameOf = (t, ri) => App.byId[t.format === 'mixed' ? (t.games || [])[ri] : t.game] || null;
  const fits = (g) => g && (S.party.togetherOk(g, 2) || S.party.turnsOk(g));
  const howText = (g) => (!g ? T('In real life, enter the result', 'In het echt, vul de uitslag in') : S.party.togetherOk(g, 2) ? T('Play together on this device', 'Samen op dit toestel') : T('Take turns, same puzzle', 'Om de beurt, dezelfde puzzel'));

  /* ---------- setup ---------- */
  function setup(root) {
    const last = App.store.get('tournament:last', null) || {};
    const me = App.profile.active();
    const pick = S.party.playerPicker(MIN, MAX, last.players || [{ id: me.id, name: me.name, avatar: me.avatar, color: me.color, profile: me.id }]);
    let format = last.format || 'knockout', seeding = last.seeding || 'random', game = last.game || '';
    const pool = new Set(last.pool || []);
    const name = h('input', { class: 'input', maxlength: 40, placeholder: T('Tournament', 'Toernooi'), value: last.name || '', 'aria-label': T('Name of the tournament', 'Naam van het toernooi') });
    const formatBox = h('div', { class: 'cup-formats' });
    const gamesBox = h('div', { class: 'party-games cup-games' });
    const gamesNote = h('p', { class: 'pg-note' });
    const drawFormats = () => formatBox.replaceChildren(...Object.keys(FORMATS).map((f) => h('button', { class: 'cup-format' + (f === format ? ' on' : ''), 'aria-pressed': String(f === format), 'data-format': f, onclick: () => { format = f; drawFormats(); drawGames(); } },
      h('b', null, FORMATS[f].title()), h('small', null, FORMATS[f].sub()))));
    const choice = (on, onclick, art, title, sub, id) => h('button', { class: 'party-g' + (on ? ' on' : ''), 'aria-pressed': String(on), 'data-game': id, onclick }, art, h('div', null, h('b', null, title), h('small', null, sub)), h('span', { class: 'party-tick' }, icon('check')));
    const drawGames = () => {
      const list = S.party.partyGames(2).filter(fits);
      if (format === 'mixed') {
        gamesNote.textContent = T('Pick the games for the rounds, or leave it empty for all of them.', 'Kies de spellen voor de rondes, of laat het leeg voor allemaal.');
        gamesBox.replaceChildren(...list.map((g) => choice(pool.has(g.id), () => { pool.has(g.id) ? pool.delete(g.id) : pool.add(g.id); drawGames(); }, S.gameIcon(g, 'sm'), g.name, howText(g), g.id)));
      } else {
        gamesNote.textContent = T('One game for every match, or play in real life (a board game, table tennis…) and enter the results.', 'Eén spel voor elke wedstrijd, of speel in het echt (een bordspel, tafeltennis…) en vul de uitslagen in.');
        gamesBox.replaceChildren(
          choice(!game, () => { game = ''; drawGames(); }, S.art('friends', 'cup-gi'), T('In real life', 'In het echt'), T('Enter every result by hand', 'Vul elke uitslag zelf in'), ''),
          ...list.map((g) => choice(game === g.id, () => { game = g.id; drawGames(); }, S.gameIcon(g, 'sm'), g.name, howText(g), g.id)));
      }
    };
    drawFormats();
    drawGames();

    S.page(root, T('Tournament', 'Toernooi'), T('3 to 16 players on one device', '3 tot 16 spelers op één toestel'), [
      h('div', { class: 'party-hero' }, S.art('flag', 'ph-art'),
        h('div', null, h('b', null, T('Who takes the cup home?', 'Wie neemt de beker mee naar huis?')),
          h('small', null, T('Play the matches in the app and the results fill in themselves, or play in real life and enter them. The tournament is saved on this device, so you can stop and continue later.', 'Speel de wedstrijden in de app en de uitslagen vullen zichzelf in, of speel in het echt en vul ze in. Het toernooi wordt op dit toestel bewaard, dus je kunt stoppen en later verder.')))),
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Name', 'Naam')), name),
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Players', 'Spelers')), pick.el),
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Format', 'Vorm')), formatBox),
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Seeding', 'Plaatsing')),
        S.seg([['random', T('Random', 'Willekeurig')], ['level', T('By level', 'Op niveau')]], seeding, (v) => (seeding = v)),
        h('p', { class: 'pg-note' }, T('By level: players with a higher Playdeck level are seeded first; guests last.', 'Op niveau: spelers met een hoger Playdeck-niveau worden eerst geplaatst; gasten als laatste.'))),
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, format === 'mixed' ? T('Games', 'Spellen') : T('Game', 'Spel')), gamesNote, gamesBox),
      h('button', { class: 'btn primary block lg cup-start', onclick: () => {
        const players = pick.chosen.slice();
        if (players.length < MIN) return App.toast(T(`Pick at least ${MIN} players`, `Kies minstens ${MIN} spelers`));
        const ids = format === 'mixed' ? (pool.size ? [...pool] : S.party.partyGames(2).filter(fits).map((g) => g.id)) : [];
        App.store.set('tournament:last', { players, format, seeding, game, pool: [...pool], name: name.value.trim() });
        const t = create({ name: name.value, format, players, seeding, game: format === 'mixed' ? '' : game, pool: ids });
        save(t);
        App.sfx.good();
        show(root);
      } }, icon('play'), T('Start the tournament', 'Start het toernooi')),
    ]);
  }

  /* ---------- the tournament ---------- */
  const nameOf = (t, i) => (i === BYE ? T('bye', 'bye') : i == null ? '—' : t.players[i].name);
  function side(t, m, s, big) {
    const i = m[s], won = m.r && winner(m) === i && i >= 0;
    const score = m[s === 'a' ? 'sa' : 'sb'];
    return h('div', { class: 'cup-p' + (won ? ' win' : '') + (i === BYE ? ' bye' : '') + (i == null ? ' tbd' : '') },
      i >= 0 && i != null ? App.profile.avatar(t.players[i], big ? 30 : 22) : h('span', { class: 'cup-dot' }),
      h('span', { class: 'cup-name' }, nameOf(t, i)),
      score != null ? h('b', { class: 'cup-sc' }, String(score)) : won ? icon('check', 'cup-tick') : null);
  }
  function matchCard(root, t, ri, mi, cur) {
    const m = t.rounds[ri][mi];
    const open = playable(m) || (m.r && m.r !== 'bye' && editable(t, ri, mi));
    return h(open ? 'button' : 'div', { class: 'cup-m' + (cur ? ' cur' : '') + (m.r ? ' done' : '') + (m.r === 'bye' ? ' is-bye' : ''), onclick: open ? () => sheet(root, t, ri, mi) : null, 'aria-label': open ? nameOf(t, m.a) + T(' vs ', ' tegen ') + nameOf(t, m.b) : null },
      side(t, m, 'a'), side(t, m, 'b'), m.r === 'draw' ? h('small', { class: 'cup-note' }, T('Draw', 'Gelijk')) : m.txt ? h('small', { class: 'cup-note' }, m.txt) : null);
  }

  function nextCard(root, t, n) {
    const m = t.rounds[n.ri][n.mi], g = gameOf(t, n.ri);
    const P = (i) => h('div', { class: 'cup-vs-p' }, App.profile.avatar(t.players[i], 64), h('b', null, t.players[i].name));
    return h('section', { class: 'party-next cup-next', 'aria-label': T('Next match', 'Volgende wedstrijd') },
      h('small', null, T('Next match', 'Volgende wedstrijd') + ' · ' + roundName(t, n.ri)),
      h('div', { class: 'cup-vs' }, P(m.a), h('span', { class: 'cup-vs-x' }, 'vs'), P(m.b)),
      g ? h('div', { class: 'pn-game' }, S.gameIcon(g, 'sm'), h('div', null, h('b', null, g.name), h('small', null, howText(g)))) : h('p', { class: 'pg-note' }, howText(null)),
      h('div', { class: 'cup-next-actions' },
        g ? h('button', { class: 'btn primary lg cup-play', onclick: () => playMatch(root, t, n.ri, n.mi) }, icon('play'), T('Play ', 'Speel ') + g.name) : null,
        h('button', { class: 'btn lg cup-enter' + (g ? '' : ' primary'), onclick: () => sheet(root, t, n.ri, n.mi) }, icon('pencil'), T('Enter result', 'Uitslag invullen'))));
  }

  function bracket(root, t, n) {
    return h('div', { class: 'cup-bracket', role: 'region', 'aria-label': T('Bracket', 'Schema'), tabindex: 0 },
      t.rounds.map((round, ri) => h('div', { class: 'cup-col' },
        h('h3', { class: 'cup-col-h' }, roundName(t, ri)),
        h('div', { class: 'cup-col-m' }, round.map((_, mi) => matchCard(root, t, ri, mi, n && n.ri === ri && n.mi === mi))))));
  }

  function table(t) {
    const st = standings(t);
    return h('table', { class: 'cup-table' },
      h('thead', null, h('tr', null, h('th', null, '#'), h('th', { class: 'cup-left' }, T('Player', 'Speler')), h('th', { title: T('Played', 'Gespeeld') }, T('P', 'Gs')), h('th', { title: T('Won', 'Gewonnen') }, 'W'), h('th', { title: T('Drawn', 'Gelijk') }, T('D', 'Gl')), h('th', { title: T('Lost', 'Verloren') }, T('L', 'V')), h('th', { title: T('Points', 'Punten') }, T('Pts', 'Pt')))),
      h('tbody', null, st.map((x) => h('tr', { 'data-player': x.p.name },
        h('td', null, x.rank), h('td', { class: 'cup-left' }, h('span', { class: 'cup-pl' }, App.profile.avatar(x.p, 24), h('span', { class: 'cup-name' }, x.p.name))),
        h('td', null, x.played), h('td', null, x.w), h('td', null, x.d), h('td', null, x.l), h('td', { class: 'cup-pts' }, x.pts)))));
  }

  function rounds(root, t, n) {
    return h('div', { class: 'cup-rounds' }, t.rounds.map((round, ri) => {
      const g = gameOf(t, ri);
      const busy = new Set(round.flatMap((m) => [m.a, m.b]));
      const rest = t.players.map((_, i) => i).filter((i) => !busy.has(i));
      return h('section', { class: 'cup-round' },
        h('h3', { class: 'cup-col-h' }, roundName(t, ri), g ? h('span', { class: 'cup-round-g' }, ' · ' + g.name) : null),
        h('div', { class: 'cup-round-m' }, round.map((_, mi) => matchCard(root, t, ri, mi, n && n.ri === ri && n.mi === mi))),
        rest.length ? h('small', { class: 'cup-note' }, T('Sits out: ', 'Rust: ') + rest.map((i) => t.players[i].name).join(', ')) : null);
    }));
  }

  function show(root, flash) {
    const t = load();
    if (!t) return setup(root);
    if (t.done) return podium(root, t);
    const n = next(t);
    const g = t.format === 'mixed' ? null : App.byId[t.game];
    const played = t.rounds.reduce((k, r) => k + r.filter((m) => m.r && m.r !== 'bye').length, 0);
    const total = t.rounds.reduce((k, r) => k + r.filter((m) => m.r !== 'bye' && !(m.a === BYE || m.b === BYE)).length, 0);
    S.page(root, t.name, FORMATS[t.format].title() + ' · ' + (t.format === 'mixed' ? T('a different game every round', 'elke ronde een ander spel') : g ? g.name : T('in real life', 'in het echt')), [
      flash ? h('div', { class: 'party-last cup-flash', role: 'status' }, h('b', null, flash)) : null,
      n ? nextCard(root, t, n) : null,
      h('div', { class: 'cup-progress' }, h('span', null, T(`${played} of ${total} matches played`, `${played} van ${total} wedstrijden gespeeld`)), h('div', { class: 'progress' }, h('i', { style: { width: Math.round((played / Math.max(1, total)) * 100) + '%' } }))),
      t.format === 'knockout' ? [h('h2', { class: 'pg-h' }, T('Bracket', 'Schema')), bracket(root, t, n)]
        : [h('h2', { class: 'pg-h' }, T('Standings', 'Stand')), table(t), h('h2', { class: 'pg-h' }, T('Matches', 'Wedstrijden')), rounds(root, t, n)],
      h('div', { class: 'actions' },
        h('button', { class: 'btn', onclick: () => S.go('#/') }, 'Menu'),
        h('button', { class: 'btn', onclick: () => { if (confirm(T('Stop this tournament? The results will be lost.', 'Dit toernooi stoppen? De uitslagen gaan verloren.'))) { App.store.del(KEY); setup(root); } } }, T('Stop tournament', 'Stop het toernooi'))),
    ], { back: () => S.go('#/') });
    // a wide bracket scrolls sideways inside its own box: bring the next match into view
    const cur = root.querySelector('.cup-bracket .cup-m.cur'), br = root.querySelector('.cup-bracket');
    if (cur && br) br.scrollLeft += cur.getBoundingClientRect().left - br.getBoundingClientRect().left - (br.clientWidth - cur.offsetWidth) / 2;
  }

  /* ---------- entering a result by hand ---------- */
  function sheet(root, t, ri, mi) {
    const m = t.rounds[ri][mi], g = gameOf(t, ri), ko = t.format === 'knockout';
    const A = t.players[m.a], B = t.players[m.b];
    const num = (v, label) => h('input', { class: 'input cup-score', type: 'number', inputmode: 'numeric', min: 0, step: 1, value: v != null ? v : '', 'aria-label': label, placeholder: '0' });
    const sa = num(m.sa, T('Score of ', 'Score van ') + A.name), sb = num(m.sb, T('Score of ', 'Score van ') + B.name);
    const scores = () => { const a = sa.value === '' ? NaN : +sa.value, b = sb.value === '' ? NaN : +sb.value; return Number.isFinite(a) && Number.isFinite(b) ? [a, b] : [NaN, NaN]; };
    App.modal((close) => {
      const set = (r) => {
        const [x, y] = scores();
        if (Number.isFinite(x) && r !== 'draw' && ((r === 'a' && x < y) || (r === 'b' && y < x))) App.toast(T('Note: the winner has the lower score', 'Let op: de winnaar heeft de lagere score'));
        if (!record(t, ri, mi, r, x, y, 'hand')) return App.toast(T('This result can no longer be changed', 'Deze uitslag kan niet meer worden gewijzigd'));
        save(t);
        close();
        App.sfx.good();
        show(root, r === 'draw' ? A.name + T(' and ', ' en ') + B.name + T(' draw', ' spelen gelijk') : (r === 'a' ? A : B).name + T(' wins', ' wint'));
      };
      return [
        h('h2', null, A.name + T(' vs ', ' tegen ') + B.name),
        h('p', { class: 'sub' }, roundName(t, ri) + (g ? ' · ' + g.name : '') + (m.r ? ' · ' + T('change the result', 'uitslag wijzigen') : '')),
        g && playable(m) ? h('button', { class: 'btn primary block', onclick: () => { close(); playMatch(root, t, ri, mi); } }, icon('play'), T('Play in the app', 'Speel in de app')) : null,
        h('div', { class: 'cup-sheet-scores' }, h('label', null, App.profile.avatar(A, 26), h('span', null, A.name), sa), h('label', null, App.profile.avatar(B, 26), h('span', null, B.name), sb)),
        h('p', { class: 'pg-note' }, T('Scores are optional. Who won?', 'Scores zijn optioneel. Wie heeft er gewonnen?')),
        h('div', { class: 'cup-who' },
          h('button', { class: 'btn cup-win-a', onclick: () => set('a') }, App.profile.avatar(A, 22), h('span', null, A.name + T(' won', ' won'))),
          ko ? null : h('button', { class: 'btn cup-draw', onclick: () => set('draw') }, T('Draw', 'Gelijkspel')),
          h('button', { class: 'btn cup-win-b', onclick: () => set('b') }, App.profile.avatar(B, 22), h('span', null, B.name + T(' won', ' won')))),
        ko ? h('p', { class: 'pg-note' }, T('A knockout match needs a winner. A draw? Play a deciding round.', 'Een knock-outwedstrijd heeft een winnaar nodig. Gelijk? Speel een beslissende ronde.')) : null,
      ];
    });
  }

  /* ---------- playing a match in the app ---------- */
  function finishMatch(root, t, ri, mi, r, sa, sb, txt) {
    const m = t.rounds[ri][mi], A = t.players[m.a], B = t.players[m.b];
    const here = App.nav.hash() === '#/tournament';
    if (here) S.unmount();
    if (r === 'draw' && t.format === 'knockout') {
      if (!here) return;
      App.sfx.good();
      return show(root, T('Draw! A knockout match needs a winner: play again.', 'Gelijkspel! Een knock-outwedstrijd heeft een winnaar nodig: speel opnieuw.'));
    }
    record(t, ri, mi, r, sa, sb, 'app');
    if (txt) m.txt = txt;
    save(t);
    if (!here) return;
    App.sfx.win();
    show(root, r === 'draw' ? A.name + T(' and ', ' en ') + B.name + T(' draw', ' spelen gelijk') : (r === 'a' ? A : B).name + T(' wins', ' wint'));
  }

  function playMatch(root, t, ri, mi) {
    const m = t.rounds[ri][mi], g = gameOf(t, ri);
    if (!g || !playable(m)) return;
    const ps = [t.players[m.a], t.players[m.b]];
    if (S.party.togetherOk(g, 2)) {
      return S.mount(g, root, {
        mode: 'local', tournament: true,
        players: ps.map((p) => ({ name: p.name, avatar: p.avatar, color: p.color, local: true })),
        onFinish(o) {
          let w = null;
          if (Array.isArray(o.ranking) && o.ranking.length) w = o.ranking[0];
          else if (Array.isArray(o.points) && o.points.length >= 2 && o.points[0] !== o.points[1]) w = o.points[0] > o.points[1] ? 0 : 1;
          else if (o.winner != null && o.winner >= 0) w = o.winner;
          const pts = Array.isArray(o.points) && Number.isFinite(o.points[0]) && Number.isFinite(o.points[1]) ? o.points : [NaN, NaN];
          setTimeout(() => finishMatch(root, t, ri, mi, w === 0 ? 'a' : w === 1 ? 'b' : 'draw', pts[0], pts[1]), 900);
        },
      });
    }
    // a score race: both players get exactly the same puzzle, one after the other
    const seed = App.randomSeed(), res = [];
    let options = null;
    const turn = (k) => {
      if (k > 1) return race();
      const p = ps[k];
      S.unmount();
      S.page(root, t.name, g.name, [
        h('div', { class: 'party-handoff' },
          App.profile.avatar(p, 88),
          h('h1', null, T('Pass the device to ', 'Geef het toestel aan ') + p.name),
          h('p', { class: 'sub' }, k === 0 ? T('Both players get the same puzzle. No peeking!', 'Beide spelers krijgen dezelfde puzzel. Niet meekijken!') : T('Your turn now, same puzzle.', 'Nu jij, dezelfde puzzel.')),
          h('button', { class: 'btn primary lg', onclick: () => S.mount(g, root, {
            mode: 'party', seed, options, player: p,
            onFinish(o) {
              if (!options) options = o.options || null;
              res[k] = { win: o.win !== false, score: o.score };
              App.toast(p.name + ': ' + (o.win === false ? T('not completed', 'niet gehaald') : PR.formatScore(g, o.score)));
              setTimeout(() => turn(k + 1), 700);
            },
          }) }, T(`I'm ${p.name}, start`, 'Ik ben ' + p.name + ', start'))),
      ], { back: () => { S.unmount(); show(root); } });
    };
    const race = () => {
      const [a, b] = res, min = g.score.better === 'min';
      let r = 'draw';
      if (a.win !== b.win) r = a.win ? 'a' : 'b';
      else if (a.win && a.score != null && b.score != null && a.score !== b.score) r = (min ? a.score < b.score : a.score > b.score) ? 'a' : 'b';
      const fmt = (x) => (x.win ? PR.formatScore(g, x.score) : T('not completed', 'niet gehaald'));
      const pts = !min && Number.isFinite(a.score) && Number.isFinite(b.score);
      finishMatch(root, t, ri, mi, r, pts ? a.score : NaN, pts ? b.score : NaN, pts ? null : fmt(a) + ' – ' + fmt(b));
    };
    turn(0);
  }

  /* ---------- podium ---------- */
  function podium(root, t) {
    const st = standings(t);
    const champs = champions(t).map((i) => t.players[i]);
    if (!t.credited) {
      // every profile player gets the tournament credited, like a game night
      t.credited = true;
      save(t);
      const active = App.profile.active().id;
      const top = new Set(champions(t));
      t.players.forEach((p, i) => {
        if (!p.profile || !App.profile.list().some((x) => x.id === p.profile)) return;
        App.profile.setActive(p.profile);
        const prog = PR.record({ game: 'party', mode: 'party-end', win: top.has(i), players: t.players.length });
        if (p.profile === active) S.weekToast(prog);
      });
      App.profile.setActive(active);
      // celebrate once, when the last result comes in (App.confetti stays still with reduced motion)
      App.confetti(); App.sfx.win(); App.vibrate([10, 40, 10]);
    }
    const ko = t.format === 'knockout';
    const label = (x) => (ko ? (x.rank === 1 ? T('Champion', 'Kampioen') : x.rank === 2 ? T('Final', 'Finale') : roundName(t, x.out)) : x.pts + T(' pts', ' pt'));
    const top3 = [st[1], st[0], st[2]].filter(Boolean);
    const g = t.format === 'mixed' ? null : App.byId[t.game];
    const champText = champs.length > 1 ? T('Shared victory: ', 'Gedeelde winst: ') + champs.map((p) => p.name).join(T(' and ', ' en ')) : champs.length ? champs[0].name + T(' is the champion!', ' is de kampioen!') : T('The tournament is over', 'Het toernooi is klaar');
    S.page(root, t.name, T('Final standings', 'Eindstand'), [
      h('div', { class: 'podium cup-podium' }, top3.map((x) => h('div', { class: 'pd pd-' + Math.min(3, st.indexOf(x) + 1) },
        App.profile.avatar(x.p, st.indexOf(x) === 0 ? 72 : 52), h('b', null, x.p.name), h('small', null, label(x)),
        h('div', { class: 'pd-block' }, x.rank)))),
      h('h1', { class: 'party-champ' }, champText),
      h('div', { class: 'party-board' }, st.map((x) => h('div', { class: 'pb-row' }, h('span', { class: 'lb-rank' }, x.rank), App.profile.avatar(x.p, 26), h('b', null, x.p.name), h('span', { class: 'lb-sc' }, label(x))))),
      h('button', { class: 'btn block cup-share', onclick: () => App.shareCard.share({
        game: g, kicker: T('Tournament', 'Toernooi') + ' · ' + FORMATS[t.format].title(), title: t.name,
        big: champs.length ? champs.map((p) => p.name).join(' & ') : T('Finished', 'Klaar'),
        sub: T(`${t.players.length} players`, `${t.players.length} spelers`) + (g ? ' · ' + g.name : t.format === 'mixed' ? ' · ' + T('mixed games', 'gemengde spellen') : ''),
        lines: st.slice(0, 8).map((x) => [x.rank + '. ' + x.p.avatar + ' ' + x.p.name, label(x)]),
        text: T('🏆 Tournament in Playdeck: ', '🏆 Toernooi in Playdeck: ') + champText,
      }) }, icon('image'), T('Share as image', 'Deel als plaatje')),
      S.groupPrompt ? S.groupPrompt({ source: 'tournament', names: t.players.map((p) => p.name), group: t.name }) : null, // keep playing as a group (js/shell/grow.js)
      h('div', { class: 'actions' },
        h('button', { class: 'btn', onclick: () => S.go('#/') }, 'Menu'),
        h('button', { class: 'btn primary', onclick: () => { App.store.del(KEY); setup(root); } }, T('New tournament', 'Nieuw toernooi'))),
    ], { back: () => S.go('#/') });
  }

  S.tournament = { screen: (root) => show(root) };
})(window.App);
