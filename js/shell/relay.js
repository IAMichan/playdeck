/* Pass the link (an option, off by default: Settings → "Take turns via AirDrop"): a board game without any network.
   After every move the player sends a link to the next player with the share sheet: AirDrop on an iPhone, Quick Share
   on Android, or a QR code the other camera scans. The link holds the whole game (seed, options, players and every
   move), so nothing is stored on a server and nothing needs a connection; the moves are replayed through the game's
   own rules (js/core/turnbased.js, mode 'relay'), the same way At your pace works.
   Routes: #/relay (games in progress on this device) · #/relay/<code> (open a received link).
   Loaded on demand (js/shell/party.js), like replays.

   Code = 'B1.' + base64url(JSON { i, g, s, o, p: [[name, avatar, colour]], m }) + '.' + checksum. i is a random id
   for the game, so a device remembers which seats it plays (App.store 'relay:games'); a device that opens a game it
   has no seat in takes the seat whose turn it is. A code is only ever read as data: JSON.parse, every field checked
   and copied, and every move must be legal under the game's rules. Nothing from a link is executed. */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const S = App.shell;
  const T = App.T;
  const VERSION = 'B1';
  const MAX_CODE = 16000, MAX_MOVES = 1000, MAX_MOVE = 2048, QR_MAX = 1800, KEEP = 20;
  const KEY = 'relay:games';

  const b64 = {
    enc(str) { return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
    dec(str) { str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; return decodeURIComponent(escape(atob(str))); },
  };
  const check = (s) => (App.hash('relay:' + s) % 1679616).toString(36).padStart(4, '0');
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const newId = () => App.randomSeed().toString(36) + App.randomSeed().toString(36);

  /** { i, g, s, o, p: [[n, a, c]], m } → code */
  function encode(r) {
    const payload = b64.enc(JSON.stringify({ i: r.i, g: r.g, s: r.s >>> 0, o: r.o || {}, p: r.p, m: r.m }));
    return VERSION + '.' + payload + '.' + check(payload);
  }

  /** Checks and copies a decoded object field by field; null when anything is off. */
  function clean(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
    if (typeof o.i !== 'string' || !/^[0-9a-z]{4,20}$/.test(o.i)) return null;
    const g = typeof o.g === 'string' && o.g.length < 40 ? App.legacy.gameId(o.g) : null;
    if (!g || !App.byId[g] || !Number.isFinite(o.s)) return null;
    const opts = {};
    if (o.o != null) {
      if (typeof o.o !== 'object' || Array.isArray(o.o) || Object.keys(o.o).length > 12) return null;
      for (const k of Object.keys(o.o)) {
        const v = o.o[k];
        if (!/^[a-z][a-z0-9_]{0,23}$/i.test(k) || !['string', 'number', 'boolean'].includes(typeof v) || String(v).length > 40) return null;
        opts[k] = v;
      }
    }
    if (!Array.isArray(o.p) || o.p.length < 2 || o.p.length > 6) return null;
    const p = [];
    for (const x of o.p) {
      if (!Array.isArray(x) || typeof (x[0] || '') !== 'string' || (x[0] || '').length > 24 || typeof (x[1] || '') !== 'string' || (x[1] || '').length > 16) return null;
      p.push([(x[0] || '').slice(0, 20), x[1] || '', typeof x[2] === 'string' && /^#[0-9a-f]{3,8}$/i.test(x[2]) ? x[2] : '']);
    }
    if (!Array.isArray(o.m) || o.m.length > MAX_MOVES) return null;
    for (const m of o.m) if (m == null || JSON.stringify(m).length > MAX_MOVE) return null;
    return { i: o.i, g, s: o.s >>> 0, o: App.legacy.options(g, opts), p, m: o.m };
  }

  /** Code (or a whole link) → { game } or { error: 'long' | 'code' }. Never throws. */
  function decode(code) {
    code = String(code == null ? '' : code).trim().replace(/^.*#\/relay\//, '');
    if (code.length > MAX_CODE) return { error: 'long' };
    const parts = code.split('.');
    if (parts.length !== 3 || parts[0] !== VERSION || !/^[A-Za-z0-9_-]+$/.test(parts[1]) || check(parts[1]) !== parts[2]) return { error: 'code' };
    let json, o;
    try { json = b64.dec(parts[1]); o = JSON.parse(json); } catch (_e) { return { error: 'code' }; }
    if (/"(__proto__|constructor|prototype)"\s*:/.test(json)) return { error: 'code' };
    const r = clean(o);
    return r ? { game: r } : { error: 'code' };
  }

  const link = (code) => location.origin + location.pathname + '#/relay/' + code;

  /* ---------- this device: which seats it plays, per game ---------- */
  const saved = () => { const all = App.store.get(KEY, {}); return all && typeof all === 'object' && !Array.isArray(all) ? all : {}; };
  function remember(r, patch) {
    const all = saved();
    all[r.i] = Object.assign({ seats: [] }, all[r.i], { g: r.g, code: encode(r), t: Date.now() }, patch || {});
    // keep the most recent games only
    const ids = Object.keys(all).sort((a, b) => (all[b].t || 0) - (all[a].t || 0));
    ids.slice(KEEP).forEach((id) => delete all[id]);
    App.store.set(KEY, all);
    return all[r.i];
  }
  const forget = (id) => { const all = saved(); delete all[id]; App.store.set(KEY, all); };

  const playerName = (r, i) => r.p[i][0] || T('Player ', 'Speler ') + (i + 1);

  /** The position after every move; null when a move is not legal (another version of the game). */
  function position(def, r) {
    const rules = def.rules;
    try {
      const tune = Object.fromEntries(App.tune.items(App.byId[r.g]).map((t) => [t.key, t.def]));
      let s = rules.setup(App.makeRng(r.s), Object.assign({}, r.o, { tune }), r.p.length);
      for (const m of r.m) {
        if (rules.result(s)) return null;
        const ok = rules.valid ? rules.moves(s).length > 0 && rules.valid(s, m) : rules.moves(s).some((x) => same(x, m));
        if (!ok) return null;
        s = rules.apply(s, m);
        if (!rules.result(s) && !rules.moves(s).length && rules.autoPass) s = rules.pass ? rules.pass(s) : Object.assign({}, s, { turn: (s.turn + 1) % r.p.length });
      }
      return { state: s, result: rules.result(s) };
    } catch (e) {
      console.warn('[Playdeck] relay game does not fit this game', e);
      return null;
    }
  }

  /* ---------- sending ---------- */
  /** Opens the share sheet with only the link: a link on its own opens straight in the browser on the other side
      (AirDrop, Quick Share); with extra text it may arrive as a note. Without a share sheet: copy it. */
  async function send(url) {
    if (navigator.share) {
      try { await navigator.share({ url }); return 'shared'; }
      catch (e) { if (e && e.name === 'AbortError') return 'aborted'; }
    }
    return App.share({ text: T('Your move in Playdeck:', 'Jouw zet in Playdeck:'), url });
  }

  function showQr(url, to) {
    let qr = null;
    if (url.length <= QR_MAX) try { qr = App.qr && App.qr.svg ? App.qr.svg(url, 3) : null; } catch (_e) { qr = null; }
    App.modal((close) => [
      S.art('phone', 'ico-art'),
      h('h2', null, T('Scan to continue', 'Scan om verder te spelen')),
      h('p', { class: 'sub' }, to + T(' opens the camera and scans this code. Works without a network.', ' opent de camera en scant deze code. Werkt zonder netwerk.')),
      qr ? h('div', { class: 'qr-box', html: qr }) : h('p', { class: 'sub' }, T('This game has become too long for a QR code. Use AirDrop or Quick Share.', 'Dit potje is te lang geworden voor een QR-code. Gebruik AirDrop of Quick Share.')),
      h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: close }, T('Done', 'Klaar'))),
    ]);
  }

  /* ---------- starting ---------- */
  /** A new game of `game` with these options; asks for the number of players when the game allows several. */
  function start(game, options) {
    const min = Math.max(2, game.players.min || 2), max = Math.min(6, game.players.max || 2);
    const go = (n) => {
      const me = App.profile.active();
      const r = { i: newId(), g: game.id, s: App.randomSeed(), o: Object.assign({}, options), p: [], m: [] };
      delete r.o.tune;
      for (let k = 0; k < n; k++) r.p.push(k === 0 ? [me.name, me.avatar, me.color] : ['', '', '']);
      remember(r, { seats: [0] });
      S.go('#/relay/' + encode(r));
    };
    if (min === max) return go(min);
    App.modal((close) => [
      S.art('friends', 'ico-art'),
      h('h2', null, T('How many players?', 'Hoeveel spelers?')),
      h('p', { class: 'sub' }, T('Each on their own device. The link goes round in turn.', 'Ieder op een eigen toestel. De link gaat om de beurt rond.')),
      h('div', { class: 'actions' }, Array.from({ length: max - min + 1 }, (_, k) => h('button', { class: 'btn' + (k === 0 ? ' primary' : ''), onclick: () => { close(); go(min + k); } }, String(min + k)))),
    ]);
  }

  /* ---------- opening a link ---------- */
  function open(root, r, opts) {
    const at = App.nav.hash();
    App.loadGame(r.g).then((game) => {
      if (App.nav.hash() !== at) return;
      if (!game) return showError(root, App.link.up() ? T("This game couldn't be loaded.", 'Dit spel kon niet geladen worden.') : T("This game isn't on this device yet. Connect to the internet once to download it.", 'Dit spel staat nog niet op dit toestel. Maak één keer verbinding met internet om het te downloaden.'));
      const def = App.turnbased.def(game.id);
      if (!def || !game.async || r.p.length < game.players.min || r.p.length > game.players.max) return showError(root, T("This link doesn't hold a game that can be passed on.", 'Deze link bevat geen potje dat je kunt doorgeven.'));
      const pos = position(def, r);
      if (!pos) return showError(root, T("This link doesn't fit this version of the game. Update Playdeck on both devices.", 'Deze link past niet bij deze versie van het spel. Werk Playdeck op beide toestellen bij.'));
      const entry = saved()[r.i] || { seats: [] };
      let seats = (entry.seats || []).filter((x) => Number.isInteger(x) && x >= 0 && x < r.p.length);
      const turn = pos.state.turn;
      if (!pos.result && !seats.includes(turn)) {
        // a device that has no seat in this game yet takes the seat whose turn it is
        if (!seats.length || (opts && opts.take)) seats = seats.concat(turn);
        else return waiting(root, game, r, turn);
      }
      if (!pos.result && !r.p[turn][0]) {
        const me = App.profile.active();
        r.p[turn] = [me.name, me.avatar, me.color];
      }
      const e = remember(r, { seats });
      S.mount(game, root, { mode: 'relay', seed: r.s, options: r.o, relay: { game: r, seats, recorded: !!e.done || !seats.length, hooks: hooks(game, r, seats) } });
    });
  }

  /** It isn't this device's turn: probably its own link, opened again. */
  function waiting(root, game, r, turn) {
    const url = link(encode(r));
    const who = playerName(r, turn);
    S.page(root, game.name, T('Take turns via AirDrop', 'Om de beurt via AirDrop'), [
      S.placeholder({ big: true, art: 'clock', title: T(`Waiting for ${who}`, `Wachten op ${who}`), text: T(`It's ${who}'s move. Haven't sent the link yet? Send it now.`, `${who} is aan zet. Heb je de link nog niet gestuurd? Stuur hem nu.`),
        actions: [
          h('button', { class: 'btn primary', onclick: () => send(url) }, icon('share'), T('Send to ', 'Stuur naar ') + who),
          h('button', { class: 'btn', onclick: () => showQr(url, who) }, T('Show QR code', 'Toon QR-code')),
        ] }),
      h('p', { class: 'pg-note' }, T('Passing one device around? ', 'Geef je één toestel door? '),
        h('button', { class: 'linkish', onclick: () => open(root, r, { take: true }) }, T(`Play here as ${who}`, `Speel hier als ${who}`))),
    ], { back: () => S.go('#/' + game.id) });
  }

  /** Hooks for the board game engine (turnbased.js, startRelay): every move, the send panel and a rematch. */
  function hooks(game, r, seats) {
    const startCode = encode(r);
    const moves = r.m.slice();
    let made = 0, sent = false, ctl = null, panel = null;
    const now = () => Object.assign({}, r, { m: moves });
    const next = () => (ctl ? ctl.state.turn : 0);
    function draw() {
      if (!panel || !ctl) return;
      const over = ctl.over, mine = !over && seats.includes(next());
      panel.hidden = mine || (over && !made);
      if (panel.hidden) return;
      const others = r.p.map((_, i) => i).filter((i) => !seats.includes(i));
      const to = over ? others.map((i) => playerName(r, i)).join(T(' and ', ' en ')) : playerName(r, next());
      const url = link(encode(now()));
      panel.replaceChildren(
        h('b', null, over ? T('Send the result to ', 'Stuur de uitslag naar ') + to : T('Send your move to ', 'Stuur je zet naar ') + to),
        h('small', null, T('Choose AirDrop (iPhone) or Quick Share (Android). No network needed.', 'Kies AirDrop (iPhone) of Quick Share (Android). Er is geen netwerk nodig.')),
        h('div', { class: 'rl-actions' },
          h('button', { class: 'btn primary', onclick: async () => { const x = await send(url); if (x === 'shared' || x === 'copied') { sent = true; draw(); } } }, icon('share'), T('Send', 'Stuur')),
          h('button', { class: 'btn', onclick: () => showQr(url, to) }, T('QR code', 'QR-code')),
          made && !sent && !over ? h('button', { class: 'btn', onclick: () => S.go('#/relay/' + startCode) }, icon('undo'), T('Take back', 'Terugnemen')) : null),
        sent ? h('small', { class: 'rl-sent' }, T('Sent. The game continues on the other device.', 'Verstuurd. Het potje gaat verder op het andere toestel.')) : null);
    }
    return {
      attach(m, root) {
        ctl = m;
        panel = h('div', { class: 'rl-panel', role: 'region', 'aria-label': T('Send', 'Versturen') });
        root.append(panel);
        draw();
      },
      move(mv, _n, _next, winner) {
        moves.push(mv); made++; sent = false;
        const e = remember(now(), winner != null ? { done: true } : null);
        // the address follows the game, so a reload doesn't lose a move that wasn't sent yet
        App.nav.replace('#/relay/' + e.code);
        setTimeout(draw, 0);
      },
      /** The last move of the game came in with the link: this device saw the result. */
      ended() { remember(now(), { done: true }); setTimeout(draw, 0); },
      rematch() {
        // the next game: a new id and seed, everyone one seat on, so someone else starts
        const n = r.p.length;
        const r2 = { i: newId(), g: r.g, s: App.randomSeed(), o: r.o, p: r.p.slice(1).concat([r.p[0]]), m: [] };
        remember(r2, { seats: seats.map((x) => (x - 1 + n) % n) });
        S.go('#/relay/' + encode(r2));
      },
      finishExtra: (close) => made && !sent ? [h('button', { class: 'btn accent block', onclick: async () => { const x = await send(link(encode(now()))); if (x === 'shared' || x === 'copied') { sent = true; close(); draw(); } } }, icon('share'), T('Send the result', 'Stuur de uitslag'))] : [],
    };
  }

  /* ---------- screens ---------- */
  function showError(root, text) {
    S.page(root, T('Take turns via AirDrop', 'Om de beurt via AirDrop'), null, [
      S.placeholder({ big: true, alert: true, art: 'x', title: T("Can't open this game", 'Dit potje kan niet worden geopend'), text,
        actions: [h('button', { class: 'btn primary', onclick: () => S.go('#/') }, T('Back to menu', 'Terug naar menu'))] }),
    ], { back: () => S.go('#/') });
  }

  function list(root) {
    const draw = () => {
      const all = saved();
      const ids = Object.keys(all).sort((a, b) => (all[b].t || 0) - (all[a].t || 0));
      const rows = ids.map((id) => {
        const e = all[id], d = decode(e.code);
        const g = d.game && App.byId[d.game.g];
        if (!g) return null;
        const r = d.game;
        const def = App.turnbased.def(g.id);
        const pos = def ? position(def, r) : null;
        const state = !pos ? '' : pos.result || e.done ? T('Finished', 'Afgelopen') : (e.seats || []).includes(pos.state.turn) ? T('Your move', 'Jij bent aan zet') : T('Waiting for ', 'Wacht op ') + playerName(r, pos.state.turn);
        return h('div', { class: 'rp-item' },
          S.gameIcon(g, 'sm'),
          h('button', { class: 'rp-open', onclick: () => S.go('#/relay/' + e.code) }, h('b', null, g.name), h('small', null, r.p.map((p, i) => playerName(r, i)).join(T(' vs ', ' tegen '))), h('small', null, state)),
          h('button', { class: 'icon-btn', 'aria-label': T('Delete', 'Verwijder'), title: T('Delete', 'Verwijder'), onclick: () => { forget(id); draw(); } }, icon('x')));
      }).filter(Boolean);
      S.page(root, T('Take turns via AirDrop', 'Om de beurt via AirDrop'), T('Board games passed on as a link, without a network', 'Bordspellen die als link worden doorgegeven, zonder netwerk'), [
        rows.length ? h('div', { class: 'rp-list' }, rows) : S.placeholder({ big: true, art: 'clock', title: T('No games yet', 'Nog geen potjes'), text: T('Open a board game and choose "Via AirDrop or Quick Share".', 'Open een bordspel en kies "Via AirDrop of Quick Share".') }),
        h('p', { class: 'pg-note' }, T('Before a flight: open Playdeck once in the browser on every device, so it works offline there too. A received link opens in the browser.', 'Vóór een vlucht: open Playdeck één keer in de browser op elk toestel, zodat het daar ook offline werkt. Een ontvangen link opent in de browser.')),
      ]);
    };
    draw();
  }

  function screen(root, param) {
    if (!param) return list(root);
    const d = decode(param);
    if (d.error) return showError(root, d.error === 'long' ? T('This link is too long.', 'Deze link is te lang.') : T('This link is incomplete or damaged. Ask for it again.', 'Deze link is onvolledig of beschadigd. Vraag hem opnieuw.'));
    open(root, d.game);
  }

  S.relay = { screen, start, encode, decode, link };
})(window.App);
