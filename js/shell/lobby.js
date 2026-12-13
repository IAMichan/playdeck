/* Lobby for playing on 2 to 6 devices.
   - Nearby (#/nearby, #/nearby/<id>): WebRTC with QR codes, works over Wi-Fi or hotspot without internet.
     2-player games connect directly and launch immediately; 2..6 player games use a live star lobby (App.room).
   - Online (#/online, #/online/<id>, #/join/<code>): rooms on the Playdeck server (2p rooms + 2..6p party rooms),
     with room code, Share invite and scannable Join QR code.
   - Games with `multiplayer` (ctx.multiplayer) manage their own lobby and receive seamless handovers from
     #/join/<code>, #/online and #/nearby.
   - Turn-based board games (App.registerBoardGame) get 2..6p Nearby & Online via ctx.room.
   - Games with a score play a 2..6p race: the same puzzle at the same time, live standings and rematch. */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const PR = App.progress;
  const T = App.T;
  let active = null; // { net?, room?, cancel? }
  let awake = null; // releases the screen wake lock while a code is shown
  const sleep = () => { if (awake) awake(); awake = null; };
  const stayAwake = () => { sleep(); awake = App.qr.keepAwake(); };

  /** Closes an open connection (called by the router on every screen change). */
  S.lobbyCleanup = function () {
    sleep();
    if (!active) return;
    const a = active;
    active = null;
    try { a.cancel && a.cancel(); } catch (_e) {}
    try { a.room && a.room.close(); } catch (_e) {}
    try { a.net && a.net.close(); } catch (_e) {}
  };

  /** Network capabilities for a game, or null if not playable over Nearby/Online (js/core/registry.js). */
  const netRange = App.netRange;

  const netGames = () => App.games.filter((g) => !!netRange(g));

  /** The active profile's saved option preferences for a game, so all devices play the same. */
  function prefs(game) {
    const pre = App.legacy.PREFIX + App.profile.key('g:' + game.id + ':set:'), out = {};
    Object.keys(localStorage).forEach((k) => {
      if (!k.startsWith(pre)) return;
      const name = k.slice(pre.length);
      if (name === 'ai') return;
      try { out[name] = JSON.parse(localStorage.getItem(k)); } catch (_e) {}
    });
    return out;
  }
  S.gamePrefs = prefs;

  /** The settings a game offers (ctx.optionSeg), found by mounting it briefly off screen.
      Returns [{ key, label, options: [[value, label]], value }]. The computer opponent ('ai', 'play') is left out. */
  function probeOptions(game) {
    if (!App.loaded(game)) return []; // routes with a game id load it first (js/shell/main.js); this is only a safety net
    const stage = h('div', { class: 'stage', style: { position: 'fixed', left: '-10000px', top: '0', width: '480px', visibility: 'hidden' }, 'aria-hidden': 'true' });
    document.body.appendChild(stage);
    const noop = () => {};
    const ctx = App.makeContext(game, stage, { session: { mode: 'solo', probe: true }, restart: noop, home: noop, played: noop, finish: noop });
    const out = [];
    try {
      App.injectCss(game.id, game.css);
      game.mount(stage, ctx);
      stage.querySelectorAll('.choice').forEach((c) => {
        if (!c.optKey || c.optKey === 'ai' || c.optKey === 'play' || !c.options || out.some((o) => o.key === c.optKey)) return;
        out.push({ key: c.optKey, label: c.dataset.label || '', options: c.options, value: c.value });
      });
    } catch (e) { console.warn('[Playdeck] could not read the settings of ' + game.id, e); }
    try { ctx._cleanup(); } catch (_e) {}
    stage.remove();
    return out;
  }
  S.probeOptions = probeOptions;

  /** The host's choices: what the settings picker shows, plus any other saved preference. */
  function hostOptions(game) { return Object.assign(prefs(game), ...probeOptions(game).map((o) => ({ [o.key]: o.value }))); }

  /** Settings (difficulty, size, variant) the host picks before a match; all devices play with them. */
  function optionsPicker(game, onChange) {
    const list = probeOptions(game);
    if (!list.length) return null;
    const key = (k) => App.profile.key('g:' + game.id + ':set:' + k);
    return h('section', { class: 'pg-sec lb-opts' }, h('h2', { class: 'pg-h' }, T('Difficulty and settings', 'Moeilijkheid en instellingen')),
      h('div', { class: 'opt-list' }, list.map((o) => {
        const pills = h('div', { class: 'opt-pills' });
        const draw = () => pills.replaceChildren(...o.options.map(([v, label]) => h('button', {
          type: 'button',
          class: v === o.value ? 'on' : '',
          'aria-pressed': String(v === o.value),
          onclick: () => {
            if (v === o.value) return;
            o.value = v;
            App.store.set(key(o.key), v);
            App.store.del(App.profile.key('g:' + game.id + ':save'));
            draw();
            onChange && onChange(hostOptions(game));
          },
        }, label)));
        draw();
        return h('div', { class: 'opt-group', role: 'group', 'aria-label': o.label || null }, o.label ? h('span', { class: 'opt-label' }, o.label) : null, pills);
      })),
      h('p', { class: 'pg-note' }, T('Everyone plays with the same settings.', 'Iedereen speelt met dezelfde instellingen.')));
  }
  S.optionsPicker = optionsPicker;
  S.hostOptions = hostOptions;
  const meMeta = () => { const p = App.profile.active(); return { n: p.name, a: p.avatar, c: p.color }; };

  /* ---------- Launch a match from a legacy 2-player transport or a multi-player Room ---------- */
  function launchLegacy(root, game, net, o) {
    sleep();
    const range = netRange(game);
    const opts = o.options && Object.keys(o.options).length ? o.options : null;
    if (range && range.kind === 'versus') {
      // Custom 2p games (draw-guess, word-spies, darts, blaster-duel) use raw ctx.net directly
      active = { net };
      S.mount(game, root, { mode: o.mode, net, host: o.host, seed: o.seed, options: opts, opponent: o.opponent, opponentAvatar: o.opponentAvatar });
      return;
    }
    const room = App.room.fromLegacy(net, { mode: o.mode, host: o.host, seed: o.seed, options: opts, opponent: o.opponent, opponentAvatar: o.opponentAvatar });
    launchRoom(root, game, room, { mode: o.mode, seed: o.seed, options: opts });
  }

  function launchRoom(root, game, room, o) {
    sleep();
    active = { room };
    const range = netRange(game);
    const opts = o.options && Object.keys(o.options).length ? o.options : null;
    const other = room.players.find((p) => p.remote) || {};
    const base = {
      mode: o.mode || room.via,
      room,
      net: room,
      host: room.host,
      seed: o.seed != null ? o.seed : room.seed,
      options: opts,
      opponent: other.name || T('Opponent', 'Tegenstander'),
      opponentAvatar: other.avatar || '🙂',
    };
    if (range && (range.kind === 'board' || range.kind === 'versus')) {
      S.mount(game, root, base);
      return;
    }
    race(root, game, room, base);
  }

  /* ---------- Race: 2 to 6 players on the same puzzle at the same time ---------- */
  function race(root, game, room, s) {
    let results = {}; // seat -> { win, score }
    let waitingClose = null;
    let waitingBody = null;
    let shown = false;
    let round = 0;
    let seed0 = s.seed;
    const fmt = (r) => (r.win ? PR.formatScore(game, r.score) : T('not completed', 'niet gehaald'));

    function activeSeats() {
      return room.players.filter((p) => p.connected || results[p.seat]).map((p) => p.seat);
    }
    function allDone() {
      const seats = activeSeats();
      return seats.length > 0 && seats.every((seat) => !!results[seat]);
    }
    function rankedRows() {
      return room.players
        .map((p) => ({ player: p, res: results[p.seat] || null }))
        .sort((a, b) => {
          if (a.res && !b.res) return -1;
          if (!a.res && b.res) return 1;
          if (!a.res && !b.res) return a.player.seat - b.player.seat;
          return -PR.compare(game, a.res, b.res) || a.player.seat - b.player.seat;
        });
    }

    function updateWaiting() {
      if (!waitingBody) return;
      waitingBody.replaceChildren(...rankedRows().map(({ player, res }) => h('div', { class: 'rm-race-row' + (player.local ? ' me' : '') + (!player.connected && !res ? ' off' : '') },
        h('span', { class: 'rm-ava', style: { '--sc': player.seatColor } }, String(player.name || '?').slice(0, 1).toUpperCase()),
        h('b', null, player.name),
        h('span', { class: 'rm-race-val' }, res ? fmt(res) : player.connected ? T('playing…', 'bezig…') : T('left', 'weg')))));
    }

    room.onMessage((m, fromSeat) => {
      if (!m) return;
      if (m.t === 'done' && m.r === round) {
        const seat = fromSeat != null ? fromSeat : (room.players.find((p) => p.remote) || {}).seat;
        if (seat == null) return;
        results[seat] = { win: !!m.win, score: m.score };
        const p = room.players[seat] || { name: s.opponent, avatar: s.opponentAvatar };
        if (!results[room.seat]) {
          App.toast(p.name + T(' is done: ', ' is klaar: ') + fmt(results[seat]));
        } else {
          updateWaiting();
        }
        if (results[room.seat] && allDone() && !shown) show();
      } else if (m.t === 'again' && (m.r > round || (m.r === round && m.seed < seed0))) {
        start(m.seed, m.r);
      }
    });

    room.onLeave((p) => {
      App.toast(p.name + T(' has left the game', ' heeft het spel verlaten'));
      updateWaiting();
      if (results[room.seat] && allDone() && !shown) show();
    });
    room.onClose((reason) => {
      if (reason !== 'local') App.toast(T('Connection lost', 'Verbinding verbroken'));
    });

    function start(seed, r) {
      if (waitingClose) { waitingClose(); waitingClose = null; waitingBody = null; }
      document.querySelectorAll('.modal-bg').forEach((m) => m.remove());
      results = {}; shown = false; round = r; seed0 = seed;
      S.mount(game, root, Object.assign({}, s, { seed, onFinish }));
    }

    function requestRematch() {
      const nextSeed = App.randomSeed();
      room.send({ t: 'again', seed: nextSeed, r: round + 1 });
      start(nextSeed, round + 1);
    }

    function onFinish(o) {
      results[room.seat] = { win: o.win !== false, score: o.score };
      room.send({ t: 'done', r: round, win: results[room.seat].win, score: results[room.seat].score });
      if (allDone()) return show();
      const multi = room.players.length > 2;
      App.modal((close) => {
        waitingClose = close;
        waitingBody = multi ? h('div', { class: 'rm-race-list' }) : null;
        if (waitingBody) updateWaiting();
        return [
          S.art('clock', 'ico-art'),
          h('h2', null, multi ? T('Waiting for the others…', 'Wachten op de rest…') : T('Waiting for ', 'Wachten op ') + s.opponent),
          h('p', { class: 'sub' }, T('Your result: ', 'Jouw resultaat: ') + fmt(results[room.seat]) + (multi ? '' : T(`. Once ${s.opponent} is done, you'll see who wins.`, '. Zodra ' + s.opponent + ' klaar is, zie je wie er wint.'))),
          waitingBody,
        ];
      }, { dismiss: false });
    }

    function show() {
      if (shown) return;
      shown = true;
      if (waitingClose) { waitingClose(); waitingClose = null; waitingBody = null; }
      const mine = results[room.seat] || { win: false, score: null };
      if (room.players.length === 2) {
        const otherSeat = 1 - room.seat;
        const theirs = results[otherSeat] || { win: false, score: null };
        const res = PR.compare(game, mine, theirs);
        const rival = PR.recordRival(s.opponent, res, game.id);
        const prog = PR.record({ game: game.id, mode: s.mode, win: res > 0, score: mine.score, options: s.options, duelResult: res });
        S.weekToast(prog);
        S.meta.played(game.id, res > 0);
        if (res > 0) { App.sfx.win(); App.confetti(); } else if (res < 0) App.sfx.lose(); else App.sfx.good();
        const me = App.profile.active();
        App.modal((close) => [
          S.art(res > 0 ? 'trophy' : res < 0 ? 'x' : 'check', 'ico-art'),
          h('h2', null, res > 0 ? T('You win the race!', 'Je wint de race!') : res < 0 ? s.opponent + T(' wins', ' wint') : T('Draw', 'Gelijkspel')),
          h('div', { class: 'vs' },
            h('div', { class: 'vs-side' + (res > 0 ? ' win' : '') }, App.profile.avatar(me, 40), h('b', null, me.name), h('span', null, fmt(mine))),
            h('div', { class: 'vs-mid' }, 'vs'),
            h('div', { class: 'vs-side' + (res < 0 ? ' win' : '') }, App.profile.avatar(s.opponentAvatar, 40), h('b', null, s.opponent), h('span', null, fmt(theirs)))),
          h('p', { class: 'sub', style: { textAlign: 'center', marginTop: '8px' } }, T('Head to head: you ', 'Onderlinge stand: jij ') + rival.w + ' – ' + rival.l + ' ' + s.opponent),
          h('div', { class: 'xp' }, h('div', { class: 'xp-top' }, h('b', null, '+' + prog.xp + ' XP'), h('span', null, T('Level ', 'Niveau ') + prog.after.level))),
          h('div', { class: 'actions' },
            h('button', { class: 'btn', onclick: () => { close(); S.go('#/'); } }, T('Stop', 'Stoppen')),
            h('button', { class: 'btn primary', onclick: () => { close(); requestRematch(); } }, T('Rematch', 'Revanche'))),
        ]);
        return;
      }

      // 3..6 player ranked standings
      const rows = rankedRows();
      const topRes = rows[0] && rows[0].res;
      const myRank = rows.findIndex((x) => x.player.local) + 1;
      const isWinner = !!(topRes && mine && PR.compare(game, mine, topRes) >= 0 && mine.win);
      const prog = PR.record({ game: game.id, mode: s.mode, win: isWinner, score: mine.score, options: s.options, duelResult: isWinner ? 1 : -1 });
      S.weekToast(prog);
      S.meta.played(game.id, isWinner);
      if (isWinner) { App.sfx.win(); App.confetti(); } else App.sfx.good();

      App.modal((close) => [
        S.art(isWinner ? 'trophy' : 'check', 'ico-art'),
        h('h2', null, isWinner ? T('You win the race!', 'Je wint de race!') : T(`You finished #${myRank}`, `Je eindigde als #${myRank}`)),
        h('div', { class: 'rm-race-list' }, rows.map(({ player, res }, i) => h('div', { class: 'rm-race-row' + (player.local ? ' me' : '') + (i === 0 && res && res.win ? ' win' : '') },
          h('span', { class: 'rm-race-rank' }, '#' + (i + 1)),
          h('span', { class: 'rm-ava', style: { '--sc': player.seatColor } }, String(player.name || '?').slice(0, 1).toUpperCase()),
          h('b', null, player.name),
          h('span', { class: 'rm-race-val' }, res ? fmt(res) : T('left', 'weg'))))),
        h('div', { class: 'xp' }, h('div', { class: 'xp-top' }, h('b', null, '+' + prog.xp + ' XP'), h('span', null, T('Level ', 'Niveau ') + prog.after.level))),
        h('div', { class: 'actions' },
          h('button', { class: 'btn', onclick: () => { close(); S.go('#/'); } }, T('Stop', 'Stoppen')),
          h('button', { class: 'btn primary', onclick: () => { close(); requestRematch(); } }, T('Rematch', 'Revanche'))),
      ]);
    }
    start(s.seed, 0);
  }

  /* ---------- shared bits ---------- */
  function gamePicker(onPick, online) {
    const games = netGames().filter((g) => !(online && netRange(g).nearbyOnly));
    return h('div', { class: 'grid' }, games.map((g, i) => S.gameCard(g, g.desc, () => onPick(g), i)));
  }
  const step = (n, title, ...kids) => h('div', { class: 'lb-step' }, h('span', { class: 'lb-n' }, n), h('div', null, h('b', null, title), ...kids));
  const err = (e) => App.toast(e && e.message ? e.message : T('Something went wrong', 'Er ging iets mis'));
  const airplaneHelp = (game, open) => App.room.airplaneHelp(game, open, S.lobbyCleanup);
  const noNetwork = (game) => App.room.noNetworkBox(game, S.lobbyCleanup);

  function gameSubtitle(game, range) {
    if (range.kind === 'component') return T(`${range.min} to ${range.max} players, each on their own device`, `${range.min} tot ${range.max} spelers, ieder op een eigen toestel`);
    if (range.kind === 'board' && range.max > 2) return T(`${range.min} to ${range.max} devices`, `${range.min} tot ${range.max} toestellen`);
    if (range.kind === 'board' || range.kind === 'versus') return T('Head to head on two devices', 'Tegen elkaar op twee toestellen');
    return T(`Race: 2 to ${range.max} players on the same puzzle`, `Race: 2 tot ${range.max} spelers op dezelfde puzzel`);
  }

  /* ---------- Group lobby (2..6 players, Nearby or Online, for board games & races) ---------- */
  function renderGroupHostLobby(root, game, room, range, backHash) {
    let addFlow = null;
    const body = h('div', { class: 'rm' });
    S.page(root, room.via === 'nearby' ? T('Nearby', 'Dichtbij') : 'Online', game.name, [body], {
      back: () => { S.lobbyCleanup(); S.go(backHash); },
    });

    const stopOffer = () => { if (addFlow) { try { addFlow.offer.cancel(); } catch (_e) {} addFlow = null; sleep(); } };

    function draw() {
      if (room.closed || room.started) return;
      const players = room.players, count = players.length;
      const roster = h('div', { class: 'rm-crew' }, players.map((p) => App.room.playerRow(p, {
        onKick: (pl) => room.kick(pl.seat),
      })));
      const connect = room.via === 'nearby'
        ? h('div', { class: 'rm-add' }, addFlow && addFlow.box
          ? addFlow.box
          : h('button', { class: 'btn block', type: 'button', disabled: count >= range.max, onclick: addNearby }, icon('plus'), T('Add a player', 'Speler toevoegen')))
        : App.room.onlineCodeCard(room.code, game.name);

      const canStart = count >= range.min;
      body.replaceChildren();
      App.append(body, [
        h('div', { class: 'rm-conn-warn', role: 'status', hidden: room.status !== 'reconnecting' }, T('Reconnecting…', 'Opnieuw verbinden…')),
        h('div', { class: 'rm-sec' },
          h('h3', null, T(`Players (${count} of ${range.max})`, `Spelers (${count} van ${range.max})`)),
          roster,
          connect,
          App.social ? App.social.lobbyInfo(room) : null),
        optionsPicker(game, (opts) => room.setOptions(opts)),
        h('button', {
          class: 'btn primary block lg',
          type: 'button',
          disabled: !canStart,
          onclick: () => {
            if (!canStart) return;
            stopOffer();
            const opts = hostOptions(game);
            const info = room.start({ options: opts });
            if (info) launchRoom(root, game, room, { mode: room.via, seed: info.seed, options: info.options });
          },
        }, icon('play'), canStart ? T('Start game', 'Start spel') : T('Waiting for players…', 'Wachten op spelers…')),
      ]);
    }

    async function addNearby() {
      let offer;
      try { offer = await room.createNearbyOffer(); } catch (e) { return err(e); }
      if (!offer || room.closed) return;
      stayAwake();
      const status = h('p', { class: 'rm-note' }, T('Let the new player scan this code, then scan the code on their screen.', 'Laat de nieuwe speler deze code scannen en scan daarna de code op hun scherm.'));
      const scanReply = async () => {
        const scanned = await App.qr.scan({ title: T('Scan the reply', 'Scan het antwoord') });
        if (!scanned || room.closed) return;
        status.textContent = T('Connecting…', 'Verbinden…');
        try {
          await offer.accept(scanned);
          addFlow = null;
          sleep();
          draw();
        } catch (e) {
          status.textContent = (e && e.message) || T('Could not connect', 'Verbinden mislukt');
          err(e);
        }
      };
      addFlow = {
        offer,
        box: h('div', { class: 'rm-qr' },
          h('div', { class: 'qr-box', html: App.qr.svg(offer.code, 4) || '' }),
          offer.noNetwork ? noNetwork(game) : status,
          h('div', { class: 'rm-two' },
            h('button', { class: 'btn', type: 'button', onclick: () => App.share({ text: offer.code }) }, icon('copy'), T('Copy code', 'Kopieer code')),
            h('button', { class: 'btn primary', type: 'button', id: 'lb-scan', onclick: scanReply }, icon('scan'), T('Scan reply', 'Scan antwoord'))),
          h('button', { class: 'btn sm ghost', type: 'button', onclick: () => { stopOffer(); draw(); } }, T('Cancel', 'Annuleren'))),
      };
      draw();
    }

    room.onPlayers(draw);
    room.onLeave((p) => { if (!room.started) App.toast(p.name + T(' left', ' is weg')); });
    room.onStatus((st) => { const w = body.querySelector('.rm-conn-warn'); if (w) w.hidden = st !== 'reconnecting'; });
    room.onClose((reason) => {
      if (reason === 'local' || room.started) return;
      stopOffer();
      App.toast(T('Lost connection to the server', 'Verbinding met de server is weg'));
      S.go(backHash);
    });
    draw();
  }

  function guestRoomWaiting(root, game, room, backHash) {
    active = { room };
    // watching, and games made for the big screen, have their own screens (js/shell/tv.js)
    if (room.spectator && S.watchRoom) return S.watchRoom(root, game, room, backHash);
    if (S.tvGuest && S.tvGuest(root, game, room, backHash)) return;
    const body = h('div', { class: 'rm' });
    S.page(root, room.via === 'nearby' ? T('Nearby', 'Dichtbij') : 'Online', game.name, [body], {
      back: () => { S.lobbyCleanup(); S.go(backHash); },
    });

    function draw() {
      if (room.closed || room.started) return;
      body.replaceChildren();
      App.append(body, [
        h('div', { class: 'rm-conn-warn', role: 'status', hidden: room.status !== 'reconnecting' }, T('Reconnecting…', 'Opnieuw verbinden…')),
        h('div', { class: 'rm-sec' },
          h('h3', null, T('Connected', 'Verbonden')),
          h('p', { class: 'rm-note' }, room.tv
            ? T('Waiting for the game to start on the big screen…', 'Wachten tot het spel start op het grote scherm…')
            : T(`Waiting for ${room.hostName} to start the game…`, `Wachten tot ${room.hostName} het spel start…`)),
          h('div', { class: 'rm-crew' }, room.players.map((p) => App.room.playerRow(p))),
          App.social ? App.social.lobbyInfo(room) : null),
        h('button', { class: 'btn block', type: 'button', onclick: () => { S.lobbyCleanup(); S.go(backHash); } }, T('Leave', 'Verlaten')),
      ]);
    }

    room.onPlayers(draw);
    room.onLobby(draw);
    room.onStart((info) => {
      launchRoom(root, game, room, { mode: room.via, seed: info.seed, options: info.options });
    });
    room.onStatus((st) => { const w = body.querySelector('.rm-conn-warn'); if (w) w.hidden = st !== 'reconnecting'; });
    room.onClose((reason) => {
      if (reason === 'local' || room.started) return;
      if (reason === 'full') App.toast(T('This game is full or has already started', 'Dit spel is vol of al begonnen'));
      else if (reason === 'kicked') App.toast(T('You were removed from the room', 'Je bent uit de kamer verwijderd'));
      else if (reason === 'nospec') App.toast(T('The host has turned spectators off', 'De host heeft toeschouwers uitgezet'));
      else App.toast(T('The host left the game', 'De host heeft het spel verlaten'));
      S.go(backHash);
    });
    draw();
  }

  /* ---------- Nearby ---------- */
  S.screens.nearby = function (root, id) {
    const game = id && App.byId[id];
    if (!App.net.supported()) {
      return S.page(root, T('Nearby', 'Dichtbij'), null, [S.placeholder({ big: true, art: 'nearby', text: T("This browser doesn't support direct connections between devices.", 'Deze browser ondersteunt geen rechtstreekse verbindingen tussen toestellen.') })]);
    }
    if (!game) {
      return S.page(root, T('Nearby', 'Dichtbij'), T('2 to 6 devices, no internet', '2 tot 6 toestellen, geen internet'), [
        h('div', { class: 'party-hero' }, S.art('nearby', 'ph-art'),
          h('div', null, h('b', null, T('Play with people next to you', 'Speel met mensen naast je')), h('small', null, T("Put your devices on the same Wi-Fi network, or let one start a hotspot. Connect by scanning QR codes. After that everything runs directly, without internet.", 'Zet jullie toestellen op hetzelfde wifi-netwerk, of laat er één een hotspot maken. Verbind door QR-codes te scannen. Daarna loopt alles rechtstreeks, zonder internet.')))),
        h('button', { class: 'btn accent block lg', onclick: () => joinNearby(root) }, icon('scan'), T("Join: scan the other player's code", 'Doe mee: scan de code van de ander')),
        airplaneHelp(null, !App.link.up()),
        h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Or pick a game and start it yourself', 'Of kies een spel en start zelf')), gamePicker((g) => S.go('#/nearby/' + g.id))),
      ]);
    }
    const range = netRange(game);
    if (range && range.kind === 'component') {
      S.mount(game, root, { mode: 'solo', hostVia: 'nearby' });
      return;
    }
    const multi = range && range.max > 2;
    S.page(root, T('Nearby', 'Dichtbij'), game.name, [
      h('div', { class: 'pn-game big' }, S.gameIcon(game), h('div', null, h('b', null, game.name), h('small', null, range ? gameSubtitle(game, range) : ''))),
      optionsPicker(game),
      multi
        ? h('button', { class: 'btn primary block lg', onclick: () => hostNearbyGroup(root, game, range) }, icon('qr'), T(`I'll host: room for 2–${range.max} players`, `Ik start: kamer voor 2–${range.max} spelers`))
        : h('button', { class: 'btn primary block lg', onclick: () => hostNearby2p(root, game) }, icon('qr'), T("I'll host: show my code", 'Ik start: toon mijn code')),
      h('button', { class: 'btn block lg', onclick: () => joinNearby(root) }, icon('scan'), T("I'll join: scan the code", 'Ik doe mee: scan de code')),
      S.tvButton ? S.tvButton(game, 'nearby') : null,
      h('p', { class: 'pg-note' }, T('Tip: not working? Check that all devices are on the same network. A hotspot from one device works too, also without mobile data or internet.', 'Tip: werkt het niet? Controleer of alle toestellen op hetzelfde netwerk zitten. Een hotspot van één toestel werkt ook, zonder mobiele data of internet.')),
      airplaneHelp(game, !App.link.up()),
    ], { back: () => S.go('#/nearby') });
  };

  function hostNearbyGroup(root, game, range) {
    S.lobbyCleanup();
    const room = App.room.hostNearby(game, { min: range.min, max: range.max, options: hostOptions(game) });
    active = { room };
    renderGroupHostLobby(root, game, room, range, '#/nearby/' + game.id);
  }

  async function hostNearby2p(root, game) {
    S.lobbyCleanup();
    const seed = App.randomSeed(), options = hostOptions(game);
    const box = h('div', { class: 'qr-box big' }, h('p', { class: 'pg-note' }, T('Creating code…', 'Code maken…')));
    const status = h('p', { class: 'sub lb-status' }, T('Let the other player scan this code.', 'Laat de ander deze code scannen.'));
    S.page(root, T('Nearby', 'Dichtbij'), game.name, [
      step(1, T('Let the other player scan this code', 'Laat de ander deze code scannen'), box),
      step(2, T('Then scan the code that appears on the other device', 'Scan daarna de code die op het andere toestel verschijnt'), h('button', { class: 'btn primary block', id: 'lb-scan', disabled: true, onclick: scan }, icon('scan'), T('Scan reply', 'Scan antwoord'))),
      status,
    ], { back: () => { S.lobbyCleanup(); S.go('#/nearby/' + game.id); } });
    let host;
    try {
      host = await App.net.webrtc.host(Object.assign(meMeta(), { g: game.id, s: seed, o: options }));
    } catch (e) { return err(e); }
    active = { cancel: host.cancel };
    stayAwake();
    if (host.noNetwork) status.replaceWith(noNetwork(game));
    box.innerHTML = App.qr.svg(host.code, 4) || '';
    box.append(h('button', { class: 'btn sm', onclick: () => App.share({ text: host.code }) }, icon('copy'), T('Copy code', 'Kopieer code')));
    const scanBtn = root.querySelector('#lb-scan');
    if (scanBtn) scanBtn.disabled = false;
    async function scan() {
      const code = await App.qr.scan({ title: T('Scan the reply', 'Scan het antwoord') });
      if (!code) return;
      status.textContent = T('Connecting…', 'Verbinden…');
      try {
        const net = await host.accept(code);
        App.sfx.good();
        launchLegacy(root, game, net, { mode: 'nearby', host: true, seed, options, opponent: net.peer.n, opponentAvatar: net.peer.a });
      } catch (e) { status.textContent = e.message; err(e); if (e.timeout && status.isConnected) status.after(airplaneHelp(game, true)); }
    }
  }

  async function joinNearby(root) {
    S.lobbyCleanup();
    App.net.webrtc.warm(); // gather addresses while the camera is scanning
    const code = await App.qr.scan({ title: T("Scan the host's code", 'Scan de code van de gastheer') });
    if (!code) return App.net.webrtc.cool();
    // scanned an Online Join QR code? Route straight to Online join!
    const parsed = App.room.parseJoinCode(code);
    if (parsed && parsed.kind === 'online-code') {
      App.net.webrtc.cool();
      if (!App.online.enabled()) return App.toast(T('Online play is not available while offline', 'Online spelen werkt niet zonder internet'));
      return joinOnline(root, parsed.code);
    }
    let j;
    try { j = await App.net.webrtc.join(code, meMeta()); } catch (e) { return err(e); }
    active = { cancel: j.cancel };
    stayAwake();
    const gameId = (j.meta && j.meta.g) || (j.meta && j.meta.er ? 'escape-room' : null);
    const game = gameId && (await App.loadGame(gameId));
    if (!game) { j.cancel(); active = null; sleep(); return App.toast(T("This game isn't on this device. Update the app.", 'Dit spel staat niet op dit toestel. Werk de app bij.')); }
    if (j.meta && j.meta.sp && S.watchNearby) { active = null; sleep(); return S.watchNearby(j); } // a spectator code
    // Component-managed multiplayer game (Escape Room or any new game using ctx.multiplayer)
    if (game.multiplayer) {
      active = null;
      sleep();
      App.room.setPending({ gameId: game.id, nearby: j });
      return S.go('#/' + game.id);
    }
    const status = h('p', { class: 'sub lb-status' }, T('Waiting for ', 'Wachten op ') + (j.meta.a ? j.meta.a + ' ' : '') + j.meta.n + '…');
    S.page(root, T('Nearby', 'Dichtbij'), game.name, [
      step(2, T(`Let ${j.meta.n} scan this code`, 'Laat ' + j.meta.n + ' deze code scannen'),
        h('div', { class: 'qr-box big', html: App.qr.svg(j.code, 4) || '' }),
        h('button', { class: 'btn sm', style: { marginTop: '8px' }, onclick: () => App.share({ text: j.code }) }, icon('copy'), T('Copy code', 'Kopieer code'))),
      j.noNetwork ? noNetwork(game) : status,
    ], { back: () => { S.lobbyCleanup(); S.go('#/nearby'); } });
    try {
      const net = await j.ready;
      App.sfx.good();
      if (j.meta && j.meta.r) {
        const room = App.room.attachNearbyGuest(j.meta, net);
        guestRoomWaiting(root, game, room, '#/nearby');
        return;
      }
      launchLegacy(root, game, net, { mode: 'nearby', host: false, seed: j.meta.s, options: j.meta.o, opponent: j.meta.n, opponentAvatar: j.meta.a });
    } catch (e) { err(e); if (status.isConnected) { status.textContent = e.message; if (e.timeout) status.after(airplaneHelp(game, true)); } }
  }

  /* ---------- Online ---------- */
  function offlinePage(root) {
    S.page(root, 'Online', null, [S.placeholder({ big: true, art: App.link.up() ? 'online' : 'wifi',
      text: App.link.up() ? T("Online play hasn't been set up on this installation yet.", 'Online spelen is nog niet ingesteld op deze installatie.') : T("You're offline. Play Nearby against people next to you; that works without internet.", 'Je bent offline. Speel Dichtbij tegen mensen naast je, dat werkt zonder internet.'),
      actions: h('button', { class: 'btn', onclick: () => S.go('#/nearby') }, icon('wifi'), T('Go to Nearby', 'Naar Dichtbij')) })]);
  }

  S.screens.online = function (root, id) {
    const game = id && App.byId[id];
    if (game && (netRange(game) || {}).nearbyOnly) return S.go('#/nearby/' + game.id); // real time: only over a direct connection
    if (!App.online.enabled()) return offlinePage(root);
    const codeIn = h('input', { class: 'input code-in', placeholder: T('Room code', 'Kamercode'), inputmode: 'numeric', maxlength: 6, 'aria-label': T('Room code', 'Kamercode') });
    const joinBtn = h('button', { class: 'btn primary', onclick: () => joinOnline(root, codeIn.value) }, T('Join', 'Doe mee'));
    codeIn.addEventListener('keydown', (e) => e.key === 'Enter' && joinBtn.click());
    const scanBtn = h('button', {
      class: 'btn',
      type: 'button',
      title: T('Scan QR code', 'Scan QR-code'),
      'aria-label': T('Scan QR code', 'Scan QR-code'),
      onclick: async () => {
        const raw = await App.qr.scan({ title: T('Scan room QR code', 'Scan kamer-QR-code') });
        if (!raw) return;
        const parsed = App.room.parseJoinCode(raw);
        if (parsed && parsed.kind === 'online-code') return joinOnline(root, parsed.code);
        App.toast(T('This is not an online room code', 'Dit is geen online kamercode'));
      },
    }, icon('scan'));
    const watchBtn = h('button', {
      class: 'btn', type: 'button', title: T('Watch without playing', 'Kijk mee zonder te spelen'),
      onclick: () => {
        const c = String(codeIn.value || '').replace(/\D/g, '');
        if (c.length < 4) return App.toast(T('Enter the room code', 'Vul de kamercode in'));
        S.go('#/watch/' + c);
      },
    }, T('Watch', 'Kijk mee'));
    const joinRow = h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Got a code?', 'Code gekregen?')), h('div', { class: 'g-row', style: { maxWidth: 'none' } }, codeIn, joinBtn, watchBtn, scanBtn));
    if (!game) {
      return S.page(root, 'Online', T('Play remotely', 'Speel op afstand'), [
        h('div', { class: 'party-hero' }, S.art('online', 'ph-art'),
          h('div', null, h('b', null, T('Play with friends, wherever they are', 'Speel met vrienden, waar ze ook zijn')), h('small', null, T('Create a room for 2 to 6 players and share the code or QR, or find an opponent right away.', 'Maak een kamer voor 2 tot 6 spelers en deel de code of QR, of zoek meteen een tegenstander.')))),
        joinRow,
        h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Pick a game', 'Kies een spel')), gamePicker((g) => S.go('#/online/' + g.id), true)),
      ]);
    }
    const range = netRange(game);
    if (range && range.kind === 'component') {
      S.mount(game, root, { mode: 'solo', hostVia: 'online' });
      return;
    }
    const multi = range && range.max > 2;
    S.page(root, 'Online', game.name, [
      h('div', { class: 'pn-game big' }, S.gameIcon(game), h('div', null, h('b', null, game.name), h('small', null, range ? gameSubtitle(game, range) : ''))),
      optionsPicker(game),
      multi
        ? h('button', { class: 'btn primary block lg', onclick: () => hostOnlineGroup(root, game, range) }, icon('users'), T(`Create a room (2–${range.max} players)`, `Maak een kamer (2–${range.max} spelers)`))
        : h('button', { class: 'btn primary block lg', onclick: () => hostOnline2p(root, game, false) }, icon('users'), T('Play against a friend', 'Speel tegen een vriend')),
      h('button', { class: 'btn block lg', onclick: () => hostOnline2p(root, game, true) }, icon('bolt'), T('Find an opponent', 'Zoek een tegenstander')),
      S.tvButton ? S.tvButton(game, 'online') : null,
      joinRow,
    ], { back: () => S.go('#/online') });
  };

  async function hostOnlineGroup(root, game, range) {
    S.lobbyCleanup();
    const status = h('p', { class: 'sub lb-status' }, T('Creating room…', 'Kamer maken…'));
    S.page(root, 'Online', game.name, [status], { back: () => { S.lobbyCleanup(); S.go('#/online/' + game.id); } });
    try {
      const room = await App.room.hostOnline(game, { min: range.min, max: range.max, options: hostOptions(game) });
      active = { room };
      renderGroupHostLobby(root, game, room, range, '#/online/' + game.id);
    } catch (e) {
      if (e && e.partyUnsupported) return hostOnline2p(root, game, false);
      status.textContent = App.room.onlineError(e);
      App.toast(status.textContent);
    }
  }

  async function hostOnline2p(root, game, quick) {
    S.lobbyCleanup();
    const options = hostOptions(game);
    const status = h('p', { class: 'sub lb-status' }, quick ? T('Finding an opponent…', 'Tegenstander zoeken…') : T('Creating room…', 'Kamer maken…'));
    const codeWrap = h('div');
    S.page(root, 'Online', game.name, [codeWrap, status], { back: () => { S.lobbyCleanup(); S.go('#/online/' + game.id); } });
    let r;
    try { r = quick ? await App.online.quickmatch(game, options) : await App.online.createRoom(game, options); }
    catch (e) { status.textContent = T('No connection to the server.', 'Geen verbinding met de server.'); return err(e); }
    active = { net: r.transport };
    const i = r.info;
    if (!i.host) return launchLegacy(root, game, r.transport, { mode: 'online', host: false, seed: i.seed, options: i.options, opponent: i.opponent, opponentAvatar: i.opponentAvatar });
    if (!quick) {
      codeWrap.replaceWith(App.room.onlineCodeCard(i.code, game.name, T(`Play ${game.name} against me in Playdeck! Code: ${i.code}`, 'Speel ' + game.name + ' tegen me in Playdeck! Code: ' + i.code)));
      status.textContent = T('Waiting for your friend to join…', 'Wachten tot je vriend meedoet…');
    } else status.textContent = T("Waiting for an opponent. This usually doesn't take long.", 'Wachten op een tegenstander. Dit duurt meestal niet lang.');
    let started = false;
    r.transport.onMessage((m) => {
      if (m.t !== 'hello' || started) return;
      started = true;
      App.sfx.good();
      launchLegacy(root, game, r.transport, { mode: 'online', host: true, seed: i.seed, options: i.options, opponent: m.name, opponentAvatar: m.avatar });
    });
  }

  async function joinOnline(root, code) {
    const parsed = App.room.parseJoinCode(code);
    const clean = parsed && parsed.kind === 'online-code' ? parsed.code : String(code || '').replace(/\D/g, '');
    if (clean.length < 4) return App.toast(T('Enter the room code', 'Vul de kamercode in'));
    S.lobbyCleanup();
    try {
      const res = await App.online.joinAny(clean);
      const gid = res.info.game || (res.kind === 'party' ? 'escape-room' : null);
      const game = gid && App.byId[gid] ? (await App.loadGame(gid)) || App.byId[gid] : null;
      if (!game) {
        res.transport.close();
        return App.toast(T("This game isn't on this device. Update the app.", 'Dit spel staat niet op dit toestel. Werk de app bij.'));
      }
      if (res.kind === 'party') {
        if (game.multiplayer) {
          App.room.setPending({ gameId: game.id, online: res });
          return S.go('#/' + game.id);
        }
        const room = await App.room.joinOnline(res);
        guestRoomWaiting(root, game, room, '#/online');
        return;
      }
      launchLegacy(root, game, res.transport, { mode: 'online', host: false, seed: res.info.seed, options: res.info.options, opponent: res.info.opponent, opponentAvatar: res.info.opponentAvatar });
    } catch (e) {
      App.toast(App.room.onlineError(e));
    }
  }

  S.screens.join = function (root, code) {
    if (!App.online.enabled()) return offlinePage(root);
    S.screens.online(root);
    joinOnline(root, code);
  };

  S.netRange = netRange;

  /* ---------- big screen and watching: js/shell/tv.js loads on first use (and while idle), these stand in ---------- */
  const tvDef = (g) => (g && g.tv && typeof g.tv === 'object' ? g.tv : null);
  /** 'tv' (own big-screen layout), 'board', 'race' or null. Works on lazy stubs (the tv field is in js/games/meta.js). */
  const tvKind = (g) => (tvDef(g) ? 'tv' : ((netRange(g) || {}).kind === 'board' || (netRange(g) || {}).kind === 'race') ? netRange(g).kind : null);
  let tvLoading = null;
  const loadTv = () => tvLoading || (tvLoading = new Promise((done) => {
    const s = document.createElement('script');
    s.src = 'js/shell/tv.js';
    s.onload = () => done(true);
    s.onerror = () => { tvLoading = null; s.remove(); done(false); };
    document.head.appendChild(s);
  }).then((ok) => (ok ? App.loadScript('js/core/social.js') : false))); // tv.js uses App.social (js/core/social.js) directly
  const later = (name) => (...args) => {
    const own = S[name];
    loadTv().then((ok) => (ok && S[name] !== own ? S[name](...args) : App.toast(T("This part of the app couldn't be loaded.", 'Dit deel van de app kon niet geladen worden.'))));
  };
  App.tv = { kind: tvKind, supports: (g) => !!tvKind(g), load: loadTv };
  S.screens.tv = function (root, param) { root.replaceChildren(S.topbar(null)); const at = location.hash; loadTv().then(() => { if (location.hash === at && S.screens.tv.real) S.screens.tv(root, param); }); };
  S.screens.watch = function (root, param) { root.replaceChildren(S.topbar(null)); const at = location.hash; loadTv().then(() => { if (location.hash === at && S.screens.watch.real) S.screens.watch(root, param); }); };
  S.watchNearby = later('watchNearby');
  /** A spectator's or a big-screen phone's room: true when tv.js takes it (it loads first if needed). */
  S.watchRoom = (...a) => { later('watchRoom')(...a); return true; };
  S.tvGuest = (root, game, room, backHash) => {
    if (!tvDef(game)) return false;
    later('tvGuest')(root, game, room, backHash);
    return true;
  };
  /** "Show on big screen" for a game page. */
  S.tvButton = (game) => (tvKind(game)
    ? h('button', { class: 'btn block lg tv-btn', type: 'button', onclick: () => S.go('#/tv/' + game.id) }, icon('chart'), T('Show on big screen', 'Toon op groot scherm'))
    : null);
  // a play mode on the home screen and in #/together (js/shell/nav.js)
  if (Array.isArray(S.modes)) {
    const at = S.modes.findIndex((m) => m.id === 'turns');
    S.modes.splice(at < 0 ? S.modes.length : at, 0, { id: 'tv', art: 'computer', color: 'var(--c-trivia)', title: () => T('Big screen', 'Groot scherm'), sub: () => T('A TV or laptop as the board', 'Een tv of laptop als bord'), hash: '#/tv', group: 'together', where: 'own' });
  }
  // load it ahead while idle, so a phone that joins a room for the big screen has it at once
  (self.requestIdleCallback || ((fn) => setTimeout(fn, 1500)))(() => loadTv(), { timeout: 5000 });
})(window.App);
