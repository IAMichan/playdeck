/* Big screen and watching (#/tv, #/tv/<game>, #/watch[/<code>]).

   Big screen: a laptop or TV browser hosts the room as the shared board ("Show on big screen"). It holds no seat
   (room.tv, js/core/room.js): the phones join by scanning its QR code and are the players, seats 0..N-1.
   - Board games: the big screen shows the board large and read-only (js/core/turnbased.js, kind 'watch').
   - Races (games with a score): the big screen shows the live standings while everyone plays on their phone.
   - Games with a `tv` contract (Quiz, Imposter, Explain It) have their own layout: the big screen runs the round and
     shows only what everyone may see; each phone gets its private view.
       tv: { min, max, options?: [{ key, label, choices: [[value, label]], def }],
             screen(stage, room, info, api) → { stop?() },   // the big screen (it runs the round)
             phone(stage, room, info, api) → { stop?() } }    // every phone
       api: { options, rng, timeout(fn, ms), interval(fn, ms), cleanup(fn), again(), lobby(), seat }
   Loaded on first use (and while the browser is idle) by the stand-ins at the end of js/shell/lobby.js, which also
   add the "Big screen" mode and the "Show on big screen" button; sw.js keeps it for offline use.
   Watching: a spectator gets the same view as the big screen (board, standings) or, for games whose state lives on
   the players' devices, the room with its players and reactions. */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const T = App.T;

  let active = null; // { room?, cancel?, stop? }
  let pendingWatch = null; // a Nearby spectator code that was just scanned, taken by #/watch

  function cleanup() {
    document.body.classList.remove('tv-big');
    if (!active) return;
    const a = active;
    active = null;
    try { a.stop && a.stop(); } catch (_e) {}
    try { a.cancel && a.cancel(); } catch (_e) {}
    try { a.room && a.room.close(); } catch (_e) {}
  }
  // the router closes the lobby on every screen change (js/shell/main.js): close a big screen or watch room too
  const lobbyCleanup = S.lobbyCleanup;
  S.lobbyCleanup = function () {
    cleanup();
    if (pendingWatch && !/^#\/watch\/?$/.test(App.nav.hash())) { try { pendingWatch.cancel(); } catch (_e) {} pendingWatch = null; }
    return lobbyCleanup && lobbyCleanup();
  };

  /* ---------- which games (the same rules as the stand-ins in js/shell/lobby.js) ---------- */
  const tvDef = (g) => (g && g.tv && typeof g.tv === 'object' ? g.tv : null);
  const kindOf = (g) => App.tv.kind(g);
  const supports = (g) => !!kindOf(g);
  function seats(g) {
    const d = tvDef(g);
    if (d) return { min: Math.max(1, d.min || 3), max: Math.max(2, Math.min(8, d.max || 8)) };
    const r = App.netRange(g);
    return r ? { min: Math.max(2, r.min), max: Math.min(6, r.max) } : { min: 2, max: 6 };
  }

  /* ---------- small context for a tv contract: timers that stop with the round ---------- */
  function roundApi(room, info, extra) {
    const offs = [];
    const api = Object.assign({
      options: Object.assign({}, info.options || {}),
      seat: room.seat,
      rng: App.makeRng((info.seed >>> 0) || App.randomSeed()),
      cleanup(fn) { offs.push(fn); },
      timeout(fn, ms) { const id = setTimeout(fn, ms); offs.push(() => clearTimeout(id)); return id; },
      interval(fn, ms) { const id = setInterval(fn, ms); offs.push(() => clearInterval(id)); return id; },
      on(fn) { const off = room.onMessage(fn); offs.push(off); return off; },
      /** Phones: only what the big screen sends (a phone cannot pose as the host). */
      fromScreen(fn) { return api.on((m, from) => { if (m && typeof m === 'object' && from === -1) fn(m); }); },
      /** Big screen: only what a seated phone sends; fn(msg, seat). */
      fromPhone(fn) { return api.on((m, from) => { if (m && typeof m === 'object' && Number.isInteger(from) && from >= 0 && from < room.players.length) fn(m, from); }); },
      /** A draining time bar with seconds; onEnd() once when it runs out. → { el, stop(), left() } */
      timer(secs, onEnd) {
        const fill = h('i'), num = h('b', null, String(secs));
        const el = h('div', { class: 'tvg-time' }, h('span', { class: 'tvg-bar' }, fill), num);
        const end = Date.now() + secs * 1000;
        let done = false;
        const left = () => Math.max(0, end - Date.now());
        const draw = () => {
          if (done) return;
          const ms = left();
          fill.style.transform = 'scaleX(' + (ms / (secs * 1000)).toFixed(3) + ')';
          num.textContent = String(Math.ceil(ms / 1000));
          el.classList.toggle('low', ms < 5000);
          if (!ms) { done = true; clearInterval(id); onEnd && onEnd(); }
        };
        const id = setInterval(draw, 200);
        offs.push(() => clearInterval(id));
        draw();
        return { el, left, stop() { done = true; clearInterval(id); } };
      },
      /** Scores as a list, highest first: scores[seat]; extra(seat) adds a small note. */
      board(scores, extra) {
        const rows = room.players.map((p) => ({ p, v: scores[p.seat] || 0 })).sort((a, b) => b.v - a.v || a.p.seat - b.p.seat);
        return h('div', { class: 'tvg-board' }, rows.map(({ p, v }, i) => h('div', { class: 'tv-pl' + (i === 0 && v > 0 ? ' win' : '') + (p.connected ? '' : ' off'), 'data-seat': p.seat },
          h('span', { class: 'rm-ava', style: { '--sc': p.seatColor } }, String(p.name || '?').slice(0, 1).toUpperCase()),
          h('span', { class: 'tv-name' }, p.name), extra ? extra(p.seat) : null, h('span', { class: 'tv-val' }, String(v)))));
      },
      name: (seat) => (room.players[seat] ? room.players[seat].name : '?'),
      _stop() { offs.splice(0).forEach((f) => { try { f(); } catch (_e) {} }); },
    }, extra || null);
    return api;
  }

  /* ---------- #/tv: pick a game ---------- */
  S.screens.tv = function (root, id) {
    const game = id && App.byId[id];
    if (game) return tvGamePage(root, game);
    const list = App.games.filter(supports);
    const own = list.filter((g) => kindOf(g) === 'tv'), rest = list.filter((g) => kindOf(g) !== 'tv');
    const grid = (gs) => h('div', { class: 'grid' }, gs.map((g, i) => S.gameCard(g, g.desc, () => S.go('#/tv/' + g.id), i)));
    S.page(root, T('Big screen', 'Groot scherm'), T('A TV or laptop as the shared board', 'Een tv of laptop als gedeeld bord'), [
      h('div', { class: 'party-hero' }, S.art('computer', 'ph-art'),
        h('div', null, h('b', null, T('Everyone looks at one screen', 'Iedereen kijkt naar één scherm')),
          h('small', null, T('Open Playdeck on a laptop or a TV browser and pick a game. The phones join by scanning the QR code and are the players: what is secret stays on each phone, the big screen shows the board, the scores and the reactions.', 'Open Playdeck op een laptop of in de browser van een tv en kies een spel. De telefoons doen mee door de QR-code te scannen en zijn de spelers: wat geheim is blijft op elke telefoon, het grote scherm toont het bord, de scores en de reacties.')))),
      own.length ? h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Made for the big screen', 'Gemaakt voor het grote scherm')), grid(own)) : null,
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Board games and races', 'Bordspellen en races')), grid(rest)),
    ]);
  };

  function tvOptionsPicker(game, values) {
    const d = tvDef(game);
    if (!d || !Array.isArray(d.options) || !d.options.length) return null;
    const key = (k) => App.profile.key('g:' + game.id + ':tv:' + k);
    return h('section', { class: 'pg-sec lb-opts' }, h('h2', { class: 'pg-h' }, T('Settings', 'Instellingen')),
      h('div', { class: 'opt-list' }, d.options.map((o) => {
        const pills = h('div', { class: 'opt-pills' });
        const draw = () => pills.replaceChildren(...o.choices.map(([v, label]) => h('button', {
          type: 'button', class: v === values[o.key] ? 'on' : '', 'aria-pressed': String(v === values[o.key]),
          onclick: () => { values[o.key] = v; App.store.set(key(o.key), v); draw(); },
        }, label)));
        draw();
        return h('div', { class: 'opt-group', role: 'group', 'aria-label': o.label || null }, o.label ? h('span', { class: 'opt-label' }, o.label) : null, pills);
      })));
  }
  function tvOptions(game) {
    const d = tvDef(game), out = {};
    ((d && d.options) || []).forEach((o) => {
      const v = App.store.get(App.profile.key('g:' + game.id + ':tv:' + o.key), o.def);
      out[o.key] = o.choices.some((c) => c[0] === v) ? v : o.def;
    });
    return out;
  }

  function tvGamePage(root, game) {
    if (!supports(game)) return S.go('#/tv');
    const kind = kindOf(game), n = seats(game);
    const values = kind === 'tv' ? tvOptions(game) : null;
    const online = App.online && App.online.enabled();
    S.page(root, T('Big screen', 'Groot scherm'), game.name, [
      h('div', { class: 'pn-game big' }, S.gameIcon(game), h('div', null, h('b', null, game.name),
        h('small', null, T(`${n.min} to ${n.max} players with their phones, this screen shows the game`, `${n.min} tot ${n.max} spelers met hun telefoon, dit scherm toont het spel`)))),
      kind === 'tv' ? tvOptionsPicker(game, values) : S.optionsPicker(game),
      h('button', { class: 'btn primary block lg', type: 'button', disabled: !online, onclick: () => hostTv(root, game, 'online', values) }, icon('globe'), T('Online room (scan to join)', 'Online kamer (scan om mee te doen)')),
      App.net.supported() ? h('button', { class: 'btn block lg', type: 'button', onclick: () => hostTv(root, game, 'nearby', values) }, icon('wifi'), T('Nearby, without internet', 'Dichtbij, zonder internet')) : null,
      h('p', { class: 'pg-note' }, online
        ? T('Online: the phones scan the QR code or enter the room code. Nearby works without internet, but this screen then scans every phone\'s reply with its camera.', 'Online: de telefoons scannen de QR-code of vullen de kamercode in. Dichtbij werkt zonder internet, maar dit scherm scant dan het antwoord van elke telefoon met zijn camera.')
        : T('Not connected: Nearby works without internet; this screen then scans every phone\'s reply with its camera.', 'Niet verbonden: Dichtbij werkt zonder internet; dit scherm scant dan het antwoord van elke telefoon met zijn camera.')),
    ], { back: () => S.go('#/tv') });
  }

  /* ---------- hosting on the big screen ---------- */
  async function hostTv(root, game, via, values) {
    S.lobbyCleanup();
    const real = await App.loadGame(game.id);
    if (!real) return App.toast(T("This game couldn't be loaded.", 'Dit spel kon niet geladen worden.'));
    game = real;
    const kind = kindOf(game), n = seats(game);
    const options = kind === 'tv' ? Object.assign({}, values || tvOptions(game)) : S.hostOptions(game);
    const status = h('p', { class: 'sub lb-status' }, T('Creating room…', 'Kamer maken…'));
    S.page(root, T('Big screen', 'Groot scherm'), game.name, [status], { back: () => { S.lobbyCleanup(); S.go('#/tv/' + game.id); } });
    let room;
    try {
      room = via === 'online'
        ? await App.room.hostOnline(game, { tv: true, min: n.min, max: n.max, options })
        : App.room.hostNearby(game, { tv: true, min: n.min, max: n.max, options });
    } catch (e) {
      status.textContent = App.room.onlineError(e);
      return App.toast(status.textContent);
    }
    active = { room };
    document.body.classList.add('tv-big');
    let addFlow = null, round = null, awake = App.qr.keepAwake ? App.qr.keepAwake() : null;
    const back = () => { S.lobbyCleanup(); S.go('#/tv/' + game.id); };
    active.stop = () => { if (round) round.stop(); if (addFlow) { try { addFlow.offer.cancel(); } catch (_e) {} } if (awake) awake(); };

    function joinCard() {
      if (via === 'online') {
        const link = location.origin + location.pathname + '#/join/' + room.code;
        return h('div', { class: 'tv-join' },
          h('b', { class: 'tv-join-h' }, T('Scan to join', 'Scan om mee te doen')),
          h('div', { class: 'qr-box big', html: App.qr.svg(link, 4) || '' }),
          h('small', null, T('or go to Online in Playdeck and enter', 'of ga in Playdeck naar Online en vul in')),
          h('div', { class: 'tv-code', 'aria-label': T('Room code ', 'Kamercode ') + room.code }, room.code));
      }
      if (addFlow) return h('div', { class: 'tv-join' }, addFlow.box);
      return h('div', { class: 'tv-join' },
        h('b', { class: 'tv-join-h' }, T('Add the phones one by one', 'Voeg de telefoons één voor één toe')),
        h('button', { class: 'btn primary block lg', type: 'button', disabled: room.players.length >= n.max, onclick: addNearby }, icon('plus'), T('Add a player', 'Speler toevoegen')),
        h('p', { class: 'pg-note' }, T('Each phone opens Nearby, taps "Join" and scans the code; then this screen scans the reply.', 'Elke telefoon opent Dichtbij, tikt op "Doe mee" en scant de code; daarna scant dit scherm het antwoord.')));
    }
    async function addNearby() {
      let offer;
      try { offer = await room.createNearbyOffer(); } catch (e) { return App.toast((e && e.message) || T('Could not create code', 'Code maken mislukt')); }
      if (!offer || room.closed) return;
      const note = h('p', { class: 'pg-note' }, T('Scan this with the phone, then scan the code on the phone.', 'Scan dit met de telefoon en scan daarna de code op de telefoon.'));
      addFlow = {
        offer,
        box: h('div', { class: 'rm-qr' },
          h('div', { class: 'qr-box big', html: App.qr.svg(offer.code, 4) || '' }),
          offer.noNetwork ? App.room.noNetworkBox(game, S.lobbyCleanup) : note,
          h('button', {
            class: 'btn primary block', type: 'button', id: 'tv-scan',
            onclick: async () => {
              const code = await App.qr.scan({ title: T('Scan the reply', 'Scan het antwoord') });
              if (!code || room.closed) return;
              note.textContent = T('Connecting…', 'Verbinden…');
              try { await offer.accept(code); addFlow = null; lobby(); } catch (e) { note.textContent = (e && e.message) || T('Could not connect', 'Verbinden mislukt'); }
            },
          }, icon('scan'), T('Scan reply', 'Scan antwoord')),
          h('button', { class: 'btn sm ghost', type: 'button', onclick: () => { offer.cancel(); addFlow = null; lobby(); } }, T('Cancel', 'Annuleren'))),
      };
      lobby();
    }

    function lobby() {
      if (room.closed || room.started) return;
      const players = room.players;
      const canStart = players.length >= n.min;
      S.page(root, T('Big screen', 'Groot scherm'), game.name, [h('div', { class: 'tv-lobby' },
        joinCard(),
        h('div', { class: 'tv-side' },
          h('h2', { class: 'tv-h' }, T(`Players (${players.length} of ${n.max})`, `Spelers (${players.length} van ${n.max})`)),
          players.length
            ? h('div', { class: 'tv-players' }, players.map((p) => h('div', { class: 'tv-pl', 'data-seat': p.seat },
              h('span', { class: 'rm-ava', style: { '--sc': p.seatColor } }, String(p.name || '?').slice(0, 1).toUpperCase()), h('span', null, p.name),
              h('button', { class: 'btn sm ghost', type: 'button', 'aria-label': T('Remove ', 'Verwijder ') + p.name, onclick: () => room.kick(p.seat) }, icon('x')))))
            : h('p', { class: 'tv-wait' }, T('Waiting for the first phone…', 'Wachten op de eerste telefoon…')),
          App.social.lobbyInfo(room),
          h('button', { class: 'btn primary block lg', type: 'button', disabled: !canStart, onclick: start }, icon('play'),
            canStart ? T('Start game', 'Start spel') : T(`Waiting for players (at least ${n.min})…`, `Wachten op spelers (minstens ${n.min})…`))))],
      { back });
    }

    function start() {
      if (room.closed) return;
      if (addFlow) { try { addFlow.offer.cancel(); } catch (_e) {} addFlow = null; }
      const info = room.start({ options });
      if (!info) return;
      showRound(info);
    }

    function showRound(info) {
      if (round) { round.stop(); round = null; }
      if (kind === 'board') {
        // the board, large and read-only; the phones play (js/core/turnbased.js, kind 'watch')
        S.mount(game, root, { mode: room.via, room, net: room, host: true, seed: info.seed, options: info.options, big: true });
        return;
      }
      if (kind === 'race') { round = raceBoard(root, game, room, info, { back }); return; }
      round = tvRound(root, game, room, info, 'screen', {
        back,
        again: () => { const next = room.start({ options }); if (next) showRound(next); },
        lobby: () => { if (round) { round.stop(); round = null; } room.returnToLobby(); lobby(); },
      });
    }

    room.onPlayers(() => { if (!room.started) lobby(); });
    room.onLeave((p) => App.toast(p.name + T(' left', ' is weg')));
    room.onClose((reason) => {
      if (reason === 'local') return;
      App.toast(T('Lost connection to the server', 'Verbinding met de server is weg'));
      back();
    });
    lobby();
  }

  /** A round of a game with a tv contract: the big screen (side 'screen') or a phone (side 'phone'). */
  function tvRound(root, game, room, info, side, opts) {
    const d = tvDef(game);
    App.injectCss(game.id, game.css);
    if (d.css) App.injectCss(game.id + '-tv', d.css);
    const stage = h('div', { class: 'tv-stage' + (side === 'screen' ? ' screen' : ' phone') });
    const sx = App.social.bar(room, { scope: stage, big: side === 'screen' });
    const head = side === 'screen' && room.code ? h('span', { class: 'sx-chip tv-codechip' }, T('Room ', 'Kamer ') + room.code) : null;
    S.page(root, game.name, side === 'screen' ? T('Big screen', 'Groot scherm') : room.tv ? T('Look at the big screen', 'Kijk op het grote scherm') : null,
      [h('div', { class: 'tv-round' }, head, sx.el, stage)], { back: opts.back });
    const api = roundApi(room, info, { again: opts.again || (() => {}), lobby: opts.lobby || (() => {}) });
    let ctl = null;
    try { ctl = d[side](stage, room, info, api) || null; } catch (e) {
      console.error('[Playdeck] ' + game.id + '.tv.' + side + '() failed', e);
      stage.replaceChildren(h('p', { class: 'g-msg' }, T("This game couldn't start.", 'Dit spel kon niet starten.')));
    }
    return { stop() { api._stop(); try { ctl && ctl.stop && ctl.stop(); } catch (_e) {} sx.destroy(); } };
  }

  /* ---------- race standings on the big screen (or for a spectator) ---------- */
  function raceBoard(root, game, room, info, opts) {
    const PR = App.progress;
    let results = {}, r = 0;
    const body = h('div', { class: 'tv-race' });
    const sx = App.social.bar(room, { scope: body, big: true });
    S.page(root, game.name, room.spectator ? T("You're watching", 'Je kijkt mee') : T('Big screen', 'Groot scherm'), [sx.el, body], { back: opts.back });
    const fmt = (res) => (res.win ? PR.formatScore(game, res.score) : T('not completed', 'niet gehaald'));
    function draw() {
      const rows = room.players.map((p) => ({ p, res: results[p.seat] || null })).sort((a, b) => {
        if (a.res && !b.res) return -1;
        if (!a.res && b.res) return 1;
        if (!a.res) return a.p.seat - b.p.seat;
        return -PR.compare(game, a.res, b.res) || a.p.seat - b.p.seat;
      });
      const done = rows.filter((x) => x.res).length;
      body.replaceChildren(
        h('h2', { class: 'tv-h' }, done === rows.length && rows.length ? T('Final standings', 'Eindstand') : T(`Race · ${done} of ${rows.length} done`, `Race · ${done} van ${rows.length} klaar`)),
        h('div', { class: 'tv-standings' }, rows.map(({ p, res }, i) => h('div', { class: 'tv-pl' + (res && i === 0 && res.win ? ' win' : '') + (!p.connected && !res ? ' off' : ''), 'data-seat': p.seat },
          h('span', { class: 'tv-rank' }, res ? '#' + (i + 1) : ''),
          h('span', { class: 'rm-ava', style: { '--sc': p.seatColor } }, String(p.name || '?').slice(0, 1).toUpperCase()),
          h('span', { class: 'tv-name' }, p.name),
          h('span', { class: 'tv-val' }, res ? fmt(res) : p.connected ? T('playing…', 'bezig…') : T('left', 'weg'))))));
    }
    const off = room.onMessage((m, fromSeat) => {
      if (!m) return;
      if (m.t === 'done' && m.r === r && fromSeat != null && fromSeat >= 0) { results[fromSeat] = { win: !!m.win, score: m.score }; draw(); }
      else if (m.t === 'again' && m.r > r) { r = m.r; results = {}; draw(); }
    });
    const offP = room.onPlayers(draw);
    draw();
    return { stop() { off(); offP(); sx.destroy(); } };
  }

  /* ---------- phones in a room made for the big screen ---------- */
  /** Called by the guest lobby (js/shell/lobby.js): true when this game's phones are handled here. */
  S.tvGuest = function (root, game, room, backHash) {
    if (!tvDef(game) || typeof game.tv.phone !== 'function') return false;
    active = { room };
    let round = null;
    const back = () => { S.lobbyCleanup(); S.go(backHash); };
    active.stop = () => { if (round) round.stop(); };
    function waiting() {
      if (room.closed || room.started) return;
      if (round) { round.stop(); round = null; }
      S.page(root, game.name, T('Connected', 'Verbonden'), [h('div', { class: 'rm' }, h('div', { class: 'rm-sec' },
        h('h3', null, T('Look at the big screen', 'Kijk op het grote scherm')),
        h('p', { class: 'rm-note' }, T('The game starts on the big screen. Keep this phone to yourself: it shows what only you may see.', 'Het spel start op het grote scherm. Houd deze telefoon voor jezelf: hij toont wat alleen jij mag zien.')),
        h('div', { class: 'rm-crew' }, room.players.map((p) => App.room.playerRow(p))),
        App.social.lobbyInfo(room)),
      h('button', { class: 'btn block', type: 'button', onclick: back }, T('Leave', 'Verlaten')))], { back });
    }
    room.onPlayers(() => { if (!round) waiting(); });
    room.onLobby(() => { if (!round) waiting(); });
    room.onBack(() => { if (round) { round.stop(); round = null; } waiting(); });
    room.onStart((info) => {
      if (round) round.stop();
      round = tvRound(root, game, room, info, 'phone', { back });
    });
    room.onClose((reason) => {
      if (reason === 'local') return;
      if (reason === 'full') App.toast(T('This game is full or has already started', 'Dit spel is vol of al begonnen'));
      else if (reason === 'kicked') App.toast(T('You were removed from the room', 'Je bent uit de kamer verwijderd'));
      else App.toast(T('The big screen left the game', 'Het grote scherm heeft het spel verlaten'));
      back();
    });
    waiting();
    return true;
  };

  /* ---------- watching ---------- */
  /** A spectator's room: wait in the lobby, then the board, the standings or the room with its reactions. */
  S.watchRoom = function (root, game, room, backHash) {
    active = { room };
    let round = null;
    const kind = kindOf(game);
    const back = () => { S.lobbyCleanup(); S.go(backHash || '#/'); };
    active.stop = () => { if (round) round.stop(); };
    function waiting() {
      if (room.closed || room.started) return;
      if (round) { round.stop(); round = null; }
      S.page(root, game.name, T("You're watching", 'Je kijkt mee'), [h('div', { class: 'rm' }, h('div', { class: 'rm-sec' },
        h('h3', null, T('Waiting for the game to start…', 'Wachten tot het spel start…')),
        h('div', { class: 'rm-crew' }, room.players.map((p) => App.room.playerRow(p))),
        App.social.lobbyInfo(room)),
      h('button', { class: 'btn block', type: 'button', onclick: back }, T('Stop watching', 'Stop met kijken')))], { back });
    }
    function show(info) {
      if (round) { round.stop(); round = null; }
      if (kind === 'board' && App.loaded(game)) {
        S.mount(game, root, { mode: room.via, room, net: room, seed: info.seed, options: info.options, snapshot: info.snapshot });
        round = { stop() { S.unmount(); } };
        return;
      }
      if (kind === 'race') { round = raceBoard(root, game, room, info, { back }); return; }
      // the round runs on the players' devices: show who plays, and their reactions
      const body = h('div', { class: 'tv-watch' });
      const sx = App.social.bar(room, { scope: body });
      S.page(root, game.name, T("You're watching", 'Je kijkt mee'), [sx.el, body], { back });
      const draw = () => body.replaceChildren(
        h('h2', { class: 'tv-h' }, T('The game is on', 'Het spel is bezig')),
        h('p', { class: 'pg-note' }, T('This game is played on the players\' own devices. You see who plays and their reactions.', 'Dit spel speel je op de toestellen van de spelers zelf. Je ziet wie er speelt en hun reacties.')),
        h('div', { class: 'tv-players' }, room.players.map((p) => h('div', { class: 'tv-pl' + (p.connected ? '' : ' off'), 'data-seat': p.seat },
          h('span', { class: 'rm-ava', style: { '--sc': p.seatColor } }, String(p.name || '?').slice(0, 1).toUpperCase()), h('span', null, p.name)))));
      const off = room.onPlayers(draw);
      draw();
      round = { stop() { off(); sx.destroy(); } };
    }
    room.onPlayers(() => { if (!room.started) waiting(); });
    room.onLobby(() => { if (!room.started) waiting(); });
    room.onBack(() => waiting());
    room.onStart(show);
    room.onClose((reason) => {
      if (reason === 'local') return;
      App.toast(reason === 'nospec' ? T('The host has turned spectators off', 'De host heeft toeschouwers uitgezet') : T('The game has ended', 'Het spel is afgelopen'));
      back();
    });
    if (!room.started) waiting();
  };

  /** Nearby: a spectator code was scanned (js/shell/lobby.js, js/core/room.js): show the reply, then watch. */
  S.watchNearby = function (j) {
    pendingWatch = j;
    S.go('#/watch');
  };

  S.screens.watch = async function (root, code) {
    if (!code && pendingWatch) {
      const j = pendingWatch;
      pendingWatch = null;
      active = { cancel: j.cancel };
      const awake = App.qr.keepAwake ? App.qr.keepAwake() : null;
      const host = String((j.meta && j.meta.n) || T('the host', 'de host'));
      S.page(root, T('Watch', 'Meekijken'), null, [
        h('div', { class: 'rm-sec' },
          h('h3', null, T(`Let ${host} scan this code`, `Laat ${host} deze code scannen`)),
          h('div', { class: 'qr-box big', html: App.qr.svg(j.code, 4) || '' }),
          h('button', { class: 'btn sm', type: 'button', onclick: () => App.share({ text: j.code }) }, icon('copy'), T('Copy code', 'Kopieer code'))),
      ], { back: () => { S.lobbyCleanup(); S.go('#/nearby'); } });
      let t;
      try { t = await j.ready; } catch (e) { if (awake) awake(); return App.toast((e && e.message) || T('Could not connect', 'Verbinden mislukt')); }
      if (awake) awake();
      if (!active || active.cancel !== j.cancel) { t.close(); return; }
      const game = (j.meta && j.meta.g && (await App.loadGame(j.meta.g))) || null;
      if (!game) { t.close(); return App.toast(T("This game isn't on this device. Update the app.", 'Dit spel staat niet op dit toestel. Werk de app bij.')); }
      const room = App.room.attachNearbyGuest(j.meta, t);
      return S.watchRoom(root, game, room, '#/nearby');
    }
    if (!code) {
      return S.page(root, T('Watch', 'Meekijken'), null, [S.placeholder({ big: true, art: 'users', color: '#E0679A', title: T('Watch a game', 'Meekijken met een potje'),
        text: T('Online: enter the room code on the Online screen and press Watch. Nearby: ask the host for a spectator code and scan it with "Join" on the Nearby screen.', 'Online: vul de kamercode in op het scherm Online en tik op Kijk mee. Dichtbij: vraag de host om een toeschouwerscode en scan die met "Doe mee" op het scherm Dichtbij.'),
        actions: h('button', { class: 'btn', onclick: () => S.go('#/online') }, icon('globe'), 'Online') })]);
    }
    if (!App.online || !App.online.enabled()) return S.go('#/online');
    const status = h('p', { class: 'sub lb-status' }, T('Joining to watch…', 'Meekijken…'));
    S.page(root, T('Watch', 'Meekijken'), code, [status], { back: () => { S.lobbyCleanup(); S.go('#/online'); } });
    const at = App.nav.hash();
    try {
      const res = await App.online.party.join(String(code).replace(/\D/g, ''));
      const game = (res.info.game && (await App.loadGame(res.info.game))) || null;
      if (App.nav.hash() !== at) { res.transport.close(); return; }
      if (!game) { res.transport.close(); status.textContent = T("This game isn't on this device. Update the app.", 'Dit spel staat niet op dit toestel. Werk de app bij.'); return; }
      const room = await App.room.joinOnline(res, { spectator: true });
      S.watchRoom(root, game, room, '#/online');
    } catch (e) {
      status.textContent = App.room.onlineError(e);
      App.toast(status.textContent);
    }
  };

  S.screens.tv.real = S.screens.watch.real = true;
  App.tv.seats = seats;


  App.injectCss('tv', `
  .tv-btn { margin-top: 2px; }
  .tv-lobby { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; align-items: start; }
  @media (min-width: 860px) { .tv-lobby { grid-template-columns: minmax(300px, 440px) minmax(0, 1fr); } }
  .tv-join { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 18px; text-align: center; border: 2px solid var(--edge, var(--line)); border-radius: 20px; background: var(--surface); box-shadow: var(--toy, none); }
  .tv-join-h { font: 850 20px var(--round, inherit); }
  .tv-join .qr-box { margin: 4px auto; }
  .tv-join .qr-box > svg { max-width: min(360px, 80vw); }
  .tv-code { font: 900 clamp(40px, 7vw, 80px) var(--round, var(--mono)); letter-spacing: .14em; padding-left: .14em; line-height: 1; }
  .tv-side { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
  .tv-h { margin: 0; font: 850 clamp(20px, 2.6vw, 30px) var(--round, inherit); }
  .tv-wait { color: var(--muted); font-size: 15px; }
  .tv-players, .tv-standings { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 190px), 1fr)); gap: 10px; }
  .tv-standings { grid-template-columns: minmax(0, 1fr); }
  .tv-pl { display: flex; align-items: center; gap: 10px; min-width: 0; padding: 10px 12px; border: 2px solid var(--edge, var(--line)); border-radius: 16px; background: var(--surface); box-shadow: var(--toy-sm, none); font: 850 clamp(16px, 2vw, 24px) var(--round, inherit); }
  .tv-pl > span:not(.rm-ava):not(.tv-rank):not(.tv-val), .tv-pl .tv-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tv-pl.off { opacity: .5; }
  .tv-pl.win { background: color-mix(in srgb, var(--p-yellow) 30%, var(--surface)); }
  .tv-pl .btn { height: 32px; width: 32px; padding: 0; justify-content: center; }
  .tv-rank { width: 2.2em; font-variant-numeric: tabular-nums; }
  .tv-val { font-variant-numeric: tabular-nums; color: var(--ink-2); }
  .tv-round { display: flex; flex-direction: column; gap: 10px; }
  .tv-codechip { align-self: flex-end; }
  .tv-stage { display: flex; flex-direction: column; gap: 14px; }
  .tvg-time { display: flex; align-items: center; gap: 10px; font: 900 22px var(--round, inherit); font-variant-numeric: tabular-nums; }
  .tvg-bar { flex: 1; height: 14px; border: 2px solid var(--edge, var(--line)); border-radius: 99px; overflow: hidden; background: var(--surface-2); }
  .tvg-bar i { display: block; height: 100%; background: var(--accent); transform-origin: left; transition: transform .2s linear; }
  .tvg-time.low .tvg-bar i { background: var(--p-red); }
  .tvg-board { display: flex; flex-direction: column; gap: 8px; }
  .tvg-big { margin: 0; font: 850 clamp(22px, 3.4vw, 46px)/1.2 var(--round, inherit); text-wrap: balance; }
  .tvg-sub { margin: 0; color: var(--muted); font-size: clamp(15px, 1.6vw, 22px); }
  .tvg-row { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
  .tvg-cols { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; align-items: start; }
  @media (min-width: 860px) { .tvg-cols { grid-template-columns: minmax(0, 2fr) minmax(240px, 1fr); } }
  .tvg-card { display: flex; flex-direction: column; gap: 14px; padding: 18px; border: 2px solid var(--edge, var(--line)); border-radius: 20px; background: var(--surface); box-shadow: var(--toy, none); }
  .tvg-opts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 10px; }
  .tvg-opt { display: flex; align-items: center; gap: 12px; min-height: 64px; padding: 10px 14px; border: 2px solid var(--edge, var(--line)); border-radius: 16px; background: var(--surface); font: 800 clamp(16px, 2vw, 26px) var(--round, inherit); color: var(--ink); text-align: left; }
  .tvg-opt kbd { flex: none; display: grid; place-items: center; width: 1.8em; height: 1.8em; border-radius: 10px; background: var(--oc, var(--accent)); color: #fff; font: inherit; }
  .tvg-opt.ok { background: color-mix(in srgb, var(--p-green) 28%, var(--surface)); }
  .tvg-opt.dim { opacity: .45; }
  .tvg-opt small { margin-left: auto; color: var(--muted); font-size: .7em; }
  button.tvg-opt { cursor: pointer; min-height: 72px; }
  button.tvg-opt[aria-pressed="true"] { outline: 4px solid var(--ink); outline-offset: 2px; }
  .tvg-phone { display: flex; flex-direction: column; gap: 12px; text-align: center; }
  .tvg-q { margin: 0; font: 800 19px/1.3 var(--round, inherit); text-wrap: balance; }
  .tvg-secret { padding: 22px 14px; border: 2px dashed var(--edge, var(--line)); border-radius: 18px; background: var(--surface-2); font: 900 clamp(24px, 8vw, 40px) var(--round, inherit); }
  body.tv-big .page-wrap { max-width: min(1400px, 96vw); }
  @media (min-width: 900px) { body.tv-big .game-main .stage { zoom: 1.3; } }
  `);
})(window.App);
