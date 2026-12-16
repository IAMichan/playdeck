/* Game night: 2 to 8 players play a series of rounds on one device.
   - Games with players (board games etc.) are played together (session.mode 'local').
   - Puzzles and arcade games with a score are played by all players in turn with the same seed.
   Points after every round (3/2/1), a podium at the end. S.pickPlayers also lives here.
   Tournaments (#/tournament) and replays (#/replay) are loaded on demand from js/shell/tournament.js and
   js/shell/replay.js (with css/<name>.css), so they cost nothing at startup; their routes and the home screen
   reminder of a tournament in progress live here. */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const PR = App.progress;
  const T = App.T;
  const POINTS = [3, 2, 1];
  const GUEST_AV = ['🐻', '🐰', '🦝', '🐮', '🐷', '🐵', '🐔', '🦦'];

  /* ---------- choosing players ---------- */
  function playerPicker(min, max, initial) {
    const chosen = (initial || []).slice();
    const box = h('div', { class: 'pp' });
    const draw = () => {
      const profiles = App.profile.list();
      const isOn = (p) => chosen.some((c) => c.id === p.id);
      const guests = chosen.filter((c) => c.guest);
      box.replaceChildren(
        h('div', { class: 'pp-list' },
          profiles.map((p) => h('button', { class: 'pf-chip' + (isOn(p) ? ' active' : ''), onclick: () => {
            if (isOn(p)) chosen.splice(chosen.findIndex((c) => c.id === p.id), 1);
            else if (chosen.length < max) chosen.push({ id: p.id, name: p.name, avatar: p.avatar, color: p.color, profile: p.id });
            else App.toast(T(`Up to ${max} players`, 'Maximaal ' + max + ' spelers'));
            draw();
          } }, App.profile.avatar(p, 26), p.name)),
          guests.map((g) => h('button', { class: 'pf-chip active', title: T('Remove', 'Verwijder'), onclick: () => { chosen.splice(chosen.indexOf(g), 1); draw(); } }, App.profile.avatar(g, 26), g.name, icon('x', 'pp-x')))),
        chosen.length < max ? addGuest() : null,
        h('p', { class: 'pg-note' }, T(`${chosen.length} of ${max} players`, chosen.length + ' van ' + max + ' spelers') + (chosen.length < min ? T(` · pick at least ${min}`, ' · kies er minstens ' + min) : '')));
    };
    function addGuest() {
      const input = h('input', { class: 'input', placeholder: T("Guest's name", 'Naam van een gast'), maxlength: 16 });
      const add = () => {
        const n = input.value.trim();
        if (!n) return input.focus();
        const i = chosen.length;
        chosen.push({ id: 'g' + Date.now().toString(36) + i, name: n, avatar: GUEST_AV[i % GUEST_AV.length], color: App.profile.COLORS[(i + 3) % 8], guest: true });
        draw();
        setTimeout(() => { const el = box.querySelector('input'); el && el.focus(); }, 0);
      };
      input.addEventListener('keydown', (e) => e.key === 'Enter' && add());
      return h('div', { class: 'g-row pp-add' }, input, h('button', { class: 'btn', onclick: add }, icon('plus'), T('Guest', 'Gast')));
    }
    draw();
    return { el: box, chosen };
  }

  /** Player selection for a game together on one device. cb(players) with { name, avatar, color, local }.
      initial: optional players ({ name, avatar, color, profile? }) to start from instead of just the active profile. */
  S.pickPlayers = function (game, cb, initial) {
    const pl = game.players || { min: 2, max: 2 };
    const me = App.profile.active();
    const start = Array.isArray(initial) && initial.length
      ? initial.slice(0, pl.max).map((p, i) => (p.profile
        ? { id: p.profile, name: p.name, avatar: p.avatar, color: p.color, profile: p.profile }
        : { id: 'g' + Date.now().toString(36) + i, name: p.name, avatar: p.avatar, color: p.color, guest: true }))
      : [{ id: me.id, name: me.name, avatar: me.avatar, color: me.color, profile: me.id }];
    const pick = playerPicker(pl.min, pl.max, start);
    App.modal((close) => [
      S.art('friends', 'ico-art'),
      h('h2', null, T("Who's playing?", 'Wie spelen er mee?')),
      h('p', { class: 'sub' }, game.name + ' · ' + (pl.min === pl.max ? T(`${pl.min} players`, pl.min + ' spelers') : T(`${pl.min} to ${pl.max} players`, pl.min + ' tot ' + pl.max + ' spelers')) + T('. Pick players on this device or add guests.', '. Kies spelers op dit toestel of voeg gasten toe.')),
      pick.el,
      h('div', { class: 'actions' },
        h('button', { class: 'btn', onclick: close }, T('Cancel', 'Annuleer')),
        h('button', { class: 'btn primary', onclick: () => {
          if (pick.chosen.length < pl.min) return App.toast(T(`Pick at least ${pl.min} players`, 'Kies minstens ' + pl.min + ' spelers'));
          close();
          cb(pick.chosen.map((p) => ({ name: p.name, avatar: p.avatar, color: p.color, local: true, profile: p.profile })));
        } }, 'Start')),
    ]);
  };

  /* ---------- which games fit a game night? ---------- */
  const togetherOk = (g, n) => g.players && g.players.max >= 2 && !(g.multiplayer && g.multiplayer.devicesOnly) && n >= g.players.min && n <= g.players.max;
  const turnsOk = (g) => g.score && g.duel !== false && g.party !== false;
  function partyGames(n) {
    return App.games.filter((g) => togetherOk(g, n) || turnsOk(g));
  }
  S.party = { playerPicker, togetherOk, turnsOk, partyGames };

  /* ---------- loaded on demand: tournaments and replays ---------- */
  const lazy = {};
  S.lazy = function (name) {
    if (lazy[name]) return lazy[name];
    if (!document.querySelector('link[data-lazy="' + name + '"]')) document.head.appendChild(h('link', { rel: 'stylesheet', href: 'css/' + name + '.css', 'data-lazy': name }));
    lazy[name] = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = 'js/shell/' + name + '.js';
      s.onload = () => resolve(!!S[name]);
      s.onerror = () => { s.remove(); resolve(false); };
      document.head.appendChild(s);
    }).then((ok) => ok || (lazy[name] = null));
    return lazy[name];
  };
  const lazyScreen = (name) => function (root, param) {
    if (S[name]) return S[name].screen(root, param);
    const at = location.hash;
    root.replaceChildren(S.topbar(null), h('main', { class: 'game-main' }, h('div', { class: 'empty loading-game', 'aria-busy': 'true' }, h('p', null, T('Loading…', 'Laden…')))));
    S.lazy(name).then((ok) => {
      if (location.hash !== at) return;
      if (ok) return S[name].screen(root, param);
      App.toast(T("This screen couldn't be loaded.", 'Dit scherm kon niet geladen worden.'));
      S.go('#/');
    });
  };
  S.screens.tournament = lazyScreen('tournament');
  S.screens.replay = lazyScreen('replay');
  S.screens.relay = lazyScreen('relay'); // board games passed on via AirDrop or Quick Share (an option in Settings)
  /** A tournament in progress on this device, as a reminder on the home screen (or null). */
  S.tournamentAlert = function () {
    const t = App.store.get('tournament', null);
    if (!t || t.done || !t.players) return null;
    return h('button', { class: 'turn-alert', onclick: () => S.go('#/tournament') }, S.art('trophy', 'mt-art'),
      h('div', null, h('b', null, t.name || T('Tournament', 'Toernooi')), h('small', null, T('Tournament in progress · continue', 'Toernooi bezig · ga verder'))), icon('arrowR', 'chev'));
  };

  /* ---------- the game night screen ---------- */
  let party = null; // { players, rounds: [gameId], round, points: [], log: [] }

  S.screens.party = function (root, param) {
    const g = param ? App.byId[param] : null;
    if (g) return quick(root, g);
    if (party && party.round < party.rounds.length) return between(root);
    setup(root);
  };

  /* ---------- #/party/<game>: one game in turns, straight from Together ----------
     A solo game with a score (a puzzle, an arcade game) played by 2 to 8 players on one device: everyone in turn,
     with exactly the same puzzle, and the best score wins. The game night machinery with a single round. */
  function quick(root, g) {
    if (!turnsOk(g)) return S.go('#/' + g.id);
    const last = App.store.get('party:last', null);
    const want = App.store.get('together:count', 0);
    const me = App.profile.active();
    let start = last && last.players && last.players.length >= 2 ? last.players : [{ id: me.id, name: me.name, avatar: me.avatar, color: me.color, profile: me.id }];
    if (want >= 2) start = start.slice(0, want);
    const pick = playerPicker(2, 8, start);
    S.page(root, g.name, T('Take turns', 'Om de beurt'), [
      h('div', { class: 'party-hero' }, S.gameIcon(g),
        h('div', null, h('b', null, T('Everyone plays the same game', 'Iedereen speelt hetzelfde spel')),
          h('small', null, T('Pass the device on after your turn. Everyone gets exactly the same puzzle, so it is fair: the best score wins.', 'Geef het toestel door na je beurt. Iedereen krijgt precies dezelfde puzzel, dus het is eerlijk: de beste score wint.')))),
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Players', 'Spelers')), pick.el),
      h('button', { class: 'btn primary block lg', onclick: () => {
        const players = pick.chosen.slice();
        if (players.length < 2) return App.toast(T('Pick at least 2 players', 'Kies minstens 2 spelers'));
        App.store.set('party:last', Object.assign({}, last || {}, { players }));
        party = { players, rounds: [g.id], round: 0, points: players.map(() => 0), log: [], quick: g.id };
        playTurns(root, g);
      } }, icon('play'), T('Start', 'Start')),
    ], { back: () => S.go('#/together') });
  }

  /** The end of a quick game: who won, every score, and the same game once more with the same players. */
  function quickDone(root, g, title, detail) {
    const players = party.players;
    party = null;
    App.sfx.win();
    S.page(root, g.name, T('Take turns', 'Om de beurt'), [
      h('div', { class: 'party-last' }, h('b', null, title || g.name + T(' is over', ' is klaar')), detail || null),
      h('div', { class: 'actions' },
        h('button', { class: 'btn', onclick: () => S.go('#/together') }, T('Back', 'Terug')),
        h('button', { class: 'btn primary', onclick: () => {
          party = { players, rounds: [g.id], round: 0, points: players.map(() => 0), log: [], quick: g.id };
          playTurns(root, g);
        } }, icon('play'), T('Play again', 'Nog een keer'))),
    ], { back: () => S.go('#/together') });
  }

  function setup(root) {
    const last = App.store.get('party:last', null);
    const pick = playerPicker(2, 8, last ? last.players : [App.profile.active()].map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, color: p.color, profile: p.id })));
    let count = (last && last.count) || 4;
    let selected = new Set(last ? last.games : []);
    const gamesBox = h('div', { class: 'party-games' });
    const drawGames = () => {
      const n = Math.max(2, pick.chosen.length);
      const list = partyGames(n);
      gamesBox.replaceChildren(...list.map((g) => h('button', { class: 'party-g' + (selected.has(g.id) ? ' on' : ''), onclick: (e) => {
        selected.has(g.id) ? selected.delete(g.id) : selected.add(g.id);
        e.currentTarget.classList.toggle('on');
      } }, S.gameIcon(g, 'sm'), h('div', null, h('b', null, g.name), h('small', null, togetherOk(g, n) ? T('Together', 'Samen') : T('Take turns', 'Om de beurt'))), h('span', { class: 'party-tick' }, icon('check')))));
    };
    pick.el.addEventListener('click', () => setTimeout(drawGames, 0));
    drawGames();

    S.page(root, T('Game night', 'Spelavond'), T('2 to 8 players on one device', '2 tot 8 spelers op één toestel'), [
      h('div', { class: 'party-hero' },
        S.art('trophy', 'ph-art'),
        h('div', null, h('b', null, T("Who'll be tonight's champion?", 'Wie wordt vanavond de kampioen?')),
          h('small', null, T('Play a few rounds. Board games are played together; puzzles and arcade games take turns with exactly the same puzzle. Each round the winner gets 3 points, second place 2, third 1.', 'Speel een paar rondes. Bordspellen speel je samen, puzzels en arcade om de beurt met exact dezelfde puzzel. De winnaar van elke ronde krijgt 3 punten, de tweede 2, de derde 1.')))),
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Players', 'Spelers')), pick.el),
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Number of rounds', 'Aantal rondes')),
        S.seg([[3, '3'], [4, '4'], [5, '5'], [7, '7']], count, (v) => (count = v))),
      h('section', { class: 'pg-sec' },
        h('div', { class: 'pg-h-row' }, h('h2', { class: 'pg-h' }, T('Games', 'Spellen')), h('button', { class: 'btn sm', onclick: () => { selected = new Set(); drawGames(); } }, T('Clear selection', 'Wis keuze'))),
        h('p', { class: 'pg-note' }, T('Pick your favourites, or leave it empty for a surprise.', 'Kies je favorieten, of laat het leeg voor een verrassing.')), gamesBox),
      h('button', { class: 'btn primary block lg', onclick: () => {
        const players = pick.chosen.slice();
        if (players.length < 2) return App.toast(T('Pick at least 2 players', 'Kies minstens 2 spelers'));
        const n = players.length;
        let pool = partyGames(n).filter((g) => !selected.size || selected.has(g.id)).map((g) => g.id);
        if (!pool.length) return App.toast(T(`No suitable games for ${n} players`, 'Geen geschikte spellen voor ' + n + ' spelers'));
        const rounds = [];
        let bag = [];
        while (rounds.length < count) {
          if (!bag.length) bag = App.shuffle(pool.slice());
          const id = bag.pop();
          if (rounds[rounds.length - 1] === id && pool.length > 1) { bag.unshift(id); continue; }
          rounds.push(id);
        }
        App.store.set('party:last', { players, count, games: [...selected] });
        party = { players, rounds, round: 0, points: players.map(() => 0), log: [] };
        between(root);
      } }, icon('play'), T('Start game night', 'Start de spelavond')),
    ]);
  }

  /* ---------- scoreboard between rounds ---------- */
  function standings() {
    return party.players.map((p, i) => ({ p, i, pts: party.points[i] })).sort((a, b) => b.pts - a.pts);
  }
  function board(highlight) {
    const st = standings();
    return h('div', { class: 'party-board' }, st.map((r, k) => h('div', { class: 'pb-row' + (highlight && highlight[r.i] ? ' up' : '') },
      h('span', { class: 'lb-rank' }, k > 0 && st[k - 1].pts === r.pts ? '' : k + 1),
      App.profile.avatar(r.p, 30), h('b', null, r.p.name),
      highlight && highlight[r.i] ? h('span', { class: 'pb-plus' }, '+' + highlight[r.i]) : null,
      h('span', { class: 'lb-sc' }, r.pts + T(' pts', ' pt')))));
  }

  function between(root, highlight, roundText) {
    if (party.round >= party.rounds.length) return podium(root);
    const g = App.byId[party.rounds[party.round]];
    if (!g) { party.round++; return between(root, highlight, roundText); }
    const n = party.players.length;
    const together = togetherOk(g, n);
    S.page(root, T('Game night', 'Spelavond'), T(`Round ${party.round + 1} of ${party.rounds.length}`, 'Ronde ' + (party.round + 1) + ' van ' + party.rounds.length), [
      roundText ? h('div', { class: 'party-last' }, roundText) : null,
      board(highlight),
      h('div', { class: 'party-next' },
        h('small', null, T('Next round', 'Volgende ronde')),
        h('div', { class: 'pn-game' }, S.gameIcon(g), h('div', null, h('b', null, g.name), h('small', null, together ? T('Play together', 'Samen spelen') : T('Take turns, everyone gets the same puzzle', 'Om de beurt, iedereen dezelfde puzzel')))),
        h('div', { class: 'pn-dots' }, party.rounds.map((id, i) => h('i', { class: i < party.round ? 'done' : i === party.round ? 'now' : '' })))),
      h('button', { class: 'btn primary block lg', onclick: () => (together ? playTogether(root, g) : playTurns(root, g)) }, icon('play'), T('Play ', 'Speel ') + g.name),
      h('div', { class: 'actions' },
        h('button', { class: 'btn', onclick: () => { party.round++; between(root); } }, T('Skip round', 'Ronde overslaan')),
        h('button', { class: 'btn', onclick: () => { if (confirm(T('Stop game night? The scores will be lost.', 'Spelavond stoppen? De stand gaat verloren.'))) { party = null; S.go('#/'); } } }, T('Stop', 'Stoppen'))),
    ], { back: () => S.go('#/') });
  }

  /* ---------- playing together ---------- */
  function playTogether(root, g) {
    const players = party.players.map((p) => ({ name: p.name, avatar: p.avatar, color: p.color, local: true }));
    S.mount(g, root, {
      mode: 'local', players, party: true,
      onFinish(o) {
        let order = null;
        if (Array.isArray(o.ranking)) order = o.ranking;
        else if (Array.isArray(o.points)) order = party.players.map((_, i) => i).sort((a, b) => o.points[b] - o.points[a]);
        const plus = party.players.map(() => 0);
        let text;
        if (order) {
          order.slice(0, 3).forEach((pi, k) => { if (pi >= 0) plus[pi] += POINTS[k]; });
          text = party.players[order[0]].name + T(' wins ', ' wint ') + g.name;
        } else if (o.winner != null && o.winner >= 0) {
          plus[o.winner] = POINTS[0];
          text = party.players[o.winner].name + T(' wins ', ' wint ') + g.name;
        } else {
          plus.fill(1);
          text = g.name + T(' ends in a draw: 1 point each', ' eindigt gelijk: iedereen 1 punt');
        }
        roundDone(root, g, plus, text);
      },
    });
  }

  /* ---------- taking turns (same seed) ---------- */
  function playTurns(root, g) {
    const seed = App.randomSeed();
    const results = [];
    let options = null;
    const next = (i) => {
      if (i >= party.players.length) return scoreTurns(root, g, results);
      const p = party.players[i];
      S.unmount();
      S.page(root, party.quick ? g.name : T('Game night', 'Spelavond'), party.quick ? T('Take turns', 'Om de beurt') : g.name, [
        h('div', { class: 'party-handoff' },
          App.profile.avatar(p, 88),
          h('h1', null, T('Pass the device to ', 'Geef het toestel aan ') + p.name),
          h('p', { class: 'sub' }, i === 0 ? T('Everyone plays the same puzzle. No peeking!', 'Iedereen speelt dezelfde puzzel. Niet meekijken!') : T(`Player ${i + 1} of ${party.players.length}`, (i + 1) + 'e van ' + party.players.length + ' spelers')),
          h('button', { class: 'btn primary lg', onclick: () => {
            S.mount(g, root, {
              mode: 'party', seed, options, player: p,
              onFinish(o, ctx) {
                if (!options) options = o.options || null;
                results[i] = { win: o.win !== false, score: o.score };
                App.toast(p.name + ': ' + (o.win === false ? T('not completed', 'niet gehaald') : PR.formatScore(g, o.score)));
                setTimeout(() => next(i + 1), 700);
              },
            });
          } }, T(`I'm ${p.name}, start`, 'Ik ben ' + p.name + ', start'))),
      ], { back: () => (party.quick ? (party = null, S.go('#/together')) : between(root)) });
    };
    next(0);
  }

  function scoreTurns(root, g, results) {
    const min = g.score.better === 'min';
    const order = party.players.map((_, i) => i).sort((a, b) => {
      const ra = results[a] || {}, rb = results[b] || {};
      if (ra.win !== rb.win) return ra.win ? -1 : 1;
      if (ra.score == null || rb.score == null) return 0;
      return min ? ra.score - rb.score : rb.score - ra.score;
    });
    const plus = party.players.map(() => 0);
    let k = 0;
    order.forEach((pi, pos) => {
      const prev = order[pos - 1];
      const tie = pos > 0 && results[prev].win === results[pi].win && results[prev].score === results[pi].score;
      if (!tie) k = pos;
      if (results[pi].win && k < 3) plus[pi] = POINTS[k];
    });
    const best = order[0];
    const text = h('div', { class: 'party-res' }, order.map((pi) => h('div', null,
      App.profile.who(party.players[pi], 22),
      h('b', null, results[pi].win ? PR.formatScore(g, results[pi].score) : T('not completed', 'niet gehaald')))));
    roundDone(root, g, plus, results[best].win ? party.players[best].name + T(' wins ', ' wint ') + g.name : null, text);
  }

  function roundDone(root, g, plus, title, detail) {
    S.unmount();
    if (party.quick) return quickDone(root, g, title, detail);
    plus.forEach((v, i) => (party.points[i] += v));
    party.log.push({ game: g.id, plus });
    party.round++;
    App.sfx.win();
    between(root, plus, h('div', null, title ? h('b', null, title) : h('b', null, g.name + T(' is over', ' is klaar')), detail || null));
  }

  /* ---------- podium ---------- */
  function podium(root) {
    const st = standings();
    const champ = st[0];
    const shared = st.filter((r) => r.pts === champ.pts);
    // progress: every profile player gets the game night credited to them
    const active = App.profile.active().id;
    party.players.forEach((p, i) => {
      if (!p.profile) return;
      App.profile.setActive(p.profile);
      const prog = PR.record({ game: 'party', mode: 'party-end', win: party.points[i] === champ.pts, players: party.players.length });
      if (p.profile === active) S.weekToast(prog);
    });
    App.profile.setActive(active);
    App.confetti(); App.sfx.win(); App.vibrate([10, 40, 10]);
    const order = [st[1], st[0], st[2]].filter(Boolean);
    const done = party;
    party = null;
    S.page(root, T('Game night', 'Spelavond'), T('Final standings', 'Eindstand'), [
      h('div', { class: 'podium' }, order.map((r) => h('div', { class: 'pd pd-' + (st.indexOf(r) + 1) },
        App.profile.avatar(r.p, st.indexOf(r) === 0 ? 72 : 52), h('b', null, r.p.name), h('small', null, r.pts + T(' pts', ' pt')),
        h('div', { class: 'pd-block' }, st.indexOf(r) + 1)))),
      h('h1', { class: 'party-champ' }, shared.length > 1 ? T('Shared victory: ', 'Gedeelde winst: ') + shared.map((r) => r.p.name).join(T(' and ', ' en ')) : champ.p.name + T(' is the champion!', ' is de kampioen!')),
      st.length > 3 ? h('div', { class: 'party-board' }, st.slice(3).map((r, k) => h('div', { class: 'pb-row' }, h('span', { class: 'lb-rank' }, k + 4), App.profile.avatar(r.p, 26), h('b', null, r.p.name), h('span', { class: 'lb-sc' }, r.pts + T(' pts', ' pt'))))) : null,
      h('div', { class: 'party-recap' }, done.log.map((l) => {
        const g = App.byId[l.game];
        const w = l.plus.indexOf(Math.max(...l.plus));
        return h('div', null, h('span', null, g ? g.name : l.game), h('b', null, Math.max(...l.plus) ? App.profile.who(done.players[w]) : T('nobody', 'niemand')));
      })),
      h('div', { class: 'actions' },
        h('button', { class: 'btn', onclick: () => S.go('#/') }, 'Menu'),
        h('button', { class: 'btn primary', onclick: () => S.screens.party(root) }, T('New game night', 'Nieuwe spelavond'))),
      S.groupPrompt ? S.groupPrompt({ source: 'party', names: st.map((r) => r.p.name) }) : null, // keep playing as a group (js/shell/grow.js)
      h('button', { class: 'btn block', onclick: () => App.share({ text: T('🏆 Game night in Playdeck\n', '🏆 Spelavond in Playdeck\n') + st.map((r, k) => (k + 1) + '. ' + r.p.avatar + ' ' + r.p.name + ' · ' + r.pts + T(' pts', ' pt')).join('\n'), url: location.origin + location.pathname }) }, icon('share'), T('Share the results', 'Deel de uitslag')),
    ]);
  }
})(window.App);
