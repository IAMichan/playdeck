/* At your pace ("Op je gemak"): turn-based games each player plays at their own moment, with a notification when it's your turn.
   - #/turns                    overview: your turn, waiting for the other player, invitations, finished
   - #/turns/new[/<game>]       new game against a friend or via an invite link
   - #/turns/join/<code>       join via a shared link
   - #/turn/<id>                 play a game
   The server (sk_async_*) only stores the moves; the board game engine (js/core/turnbased.js) replays them.
   Notifications: in the app (home screen, toast), as a system notification while the app is open in the background,
   and via periodic background sync (sw.js) where the browser supports it. */
(function (App) {
  'use strict';
  const { h, icon, store } = App;
  const T = App.T;
  const S = App.shell;
  let live = null; // the open game: { id, m, timer, ... }

  const asyncGames = () => App.games.filter((g) => g.async);
  const link = (code) => location.origin + location.pathname + '#/turns/join/' + code;
  const err = (e) => App.toast(/too many/.test(e && e.message) ? T('You already have 50 games in progress', 'Je hebt al 50 lopende potjes') : /unknown/.test(e && e.message) ? T('Unknown friend code', 'Onbekende vriendcode') : /own code/.test(e && e.message) ? T('That is your own code', 'Dat is je eigen code') : T('No connection to the server', 'Geen verbinding met de server'));
  const ago = (t) => {
    const m = (Date.now() - Date.parse(t)) / 60000;
    if (m < 1) return T('just now', 'zojuist');
    if (m < 60) return Math.round(m) + T(' min ago', ' min geleden');
    if (m < 1440) { const u = Math.round(m / 60); return u + (u === 1 ? T(' hour ago', ' uur geleden') : T(' hours ago', ' uur geleden')); }
    return Math.round(m / 1440) + (m < 2880 ? T(' day ago', ' dag geleden') : T(' days ago', ' dagen geleden'));
  };
  const opp = (r) => r.players[1 - r.seat] || null;

  /* ---------- outbox: moves that still have to reach the server ----------
     A move goes into the outbox first and leaves it once the server has it. The outbox is in localStorage (per player,
     outside "playdeck:", so it isn't synced to other devices), so a move made without a connection survives closing the
     app: it is sent as soon as there is a connection again (on start, when the app comes back into view, when the
     browser goes online, and on a timer). Reopening the game shows your move right away.
     Every move is also copied to IndexedDB (store 'outbox', see js/core/idb.js) with what the service worker needs to
     send it by itself (player id and secret, the server address): where the browser has Background Sync, the move goes
     out as soon as there is a connection, also with the app closed (sw.js, sk_async_move_secret). Whoever sends first
     wins; the server takes the same move only once, and the other side then sees it is already there. */
  const OUTBOX = () => 'playdeck-outbox:' + App.profile.active().id;
  const DB = self.PlaydeckDB;
  const recKey = (id, n) => App.profile.active().id + '|' + id + '|' + n;
  /** The copy for the service worker: only with an online player (id and secret) and a configured server. */
  function mirror(id, q) {
    const a = App.profile.get('online', null), c = (App.config && App.config.online) || {};
    if (!DB || !a || !a.id || !a.secret || !c.url) return;
    DB.set('outbox', recKey(id, q.n), { profile: App.profile.active().id, game: id, n: q.n, mv: q.mv, next: q.next, winner: q.winner,
      player: a.id, secret: a.secret, url: c.url, key: c.key, at: Date.now() }).catch(() => {});
  }
  const unmirror = (id, list) => { if (DB) list.forEach((q) => DB.del('outbox', recKey(id, q.n)).catch(() => {})); };
  const outbox = {
    all() { try { return JSON.parse(localStorage.getItem(OUTBOX())) || {}; } catch (e) { return {}; } },
    save(o) {
      Object.keys(o).forEach((id) => { if (!o[id] || !o[id].length) delete o[id]; });
      try { if (Object.keys(o).length) localStorage.setItem(OUTBOX(), JSON.stringify(o)); else localStorage.removeItem(OUTBOX()); } catch (e) {}
    },
    pending: (id) => outbox.all()[id] || [],
    count: () => Object.values(outbox.all()).reduce((n, q) => n + q.length, 0),
    add(id, q) { const o = outbox.all(); (o[id] = o[id] || []).push(q); outbox.save(o); mirror(id, q); },
    shift(id) { const o = outbox.all(); if (o[id]) unmirror(id, o[id].splice(0, 1)); outbox.save(o); },
    drop(id) { const o = outbox.all(); unmirror(id, o[id] || []); delete o[id]; outbox.save(o); },
  };
  /** Ask the browser to wake the service worker as soon as there is a connection (Background Sync, Chrome and Edge). */
  function backgroundSend() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.ready.then((reg) => reg.sync && reg.sync.register('pd-outbox')).catch(() => {});
  }
  let flushing = null, retryTimer = null, retryMs = 5000;
  const CONFLICT = /out of sync|not your turn|not active|not found/;
  /** Send everything in the outbox, oldest first. Resolves to true when it is empty. */
  function flushOutbox() {
    if (flushing) return flushing;
    clearTimeout(retryTimer);
    flushing = (async () => {
      for (;;) {
        const o = outbox.all(), id = Object.keys(o)[0];
        if (!id) return true;
        if (!App.online.enabled()) return false;
        const q = o[id][0];
        try {
          await App.online.async.move(id, q.n, q.mv, q.next, q.winner);
        } catch (e) {
          if (!CONFLICT.test(e.message)) return false; // no connection: later
          // the server may already have this move (the answer got lost on the way): then it's sent
          const d = await App.online.async.get(id, q.n).catch(() => null);
          if (!d) return false;
          if (!(d.moves && d.moves.length && JSON.stringify(d.moves[0]) === JSON.stringify(q.mv))) {
            outbox.drop(id);
            App.toast(T('This game has changed in the meantime', 'Dit potje is intussen veranderd'));
            if (live && live.id === id) live.reload();
            continue;
          }
        }
        outbox.shift(id);
        retryMs = 5000;
        if (live && live.id === id) live.sent(q);
      }
    })().catch(() => false).then((empty) => {
      flushing = null;
      if (!empty && outbox.count()) { retryTimer = setTimeout(flushOutbox, retryMs); retryMs = Math.min(retryMs * 2, 60000); backgroundSend(); }
      if (S.syncState) S.syncState.update();
      return empty;
    });
    return flushing;
  }
  S.turnsOutbox = { count: outbox.count, flush: flushOutbox, pending: (id) => outbox.pending(id) };

  /* Last known list and games, per player (localStorage, not synced): without a connection you still see your games,
     open them and make your move; it waits in the outbox. */
  const SEEN = () => 'playdeck-turns:' + App.profile.active().id;
  const seen = {
    get() { try { return JSON.parse(localStorage.getItem(SEEN())) || { list: null, games: {} }; } catch (e) { return { list: null, games: {} }; } },
    put(fn) { const d = seen.get(); fn(d); try { localStorage.setItem(SEEN(), JSON.stringify(d)); } catch (e) {} },
    list(rows) { seen.put((d) => { d.list = rows; const ids = new Set(rows.map((r) => r.id)); Object.keys(d.games).forEach((id) => { if (!ids.has(id)) delete d.games[id]; }); }); },
    game(a) { seen.put((d) => { d.games[a.id] = a; }); },
    /** The list as last seen, with what each opened game showed since (newer); null if there is nothing. */
    rows() {
      const d = seen.get(), by = {};
      (d.list || []).forEach((r) => (by[r.id] = r));
      Object.values(d.games).forEach((a) => { if (!by[a.id] || String(a.updated_at) >= String(by[a.id].updated_at)) { const { moves, ...r } = a; by[a.id] = r; } });
      const rows = Object.values(by);
      return rows.length ? rows : null;
    },
  };
  /** The game with the moves that are still in the outbox: you see your own move, also before the server has it. */
  function withPending(a) {
    const moves = (a.moves || []).slice(), keep = [];
    outbox.pending(a.id).forEach((q) => { if (q.n === moves.length) { moves.push(q.mv); keep.push(q); } });
    if (keep.length !== outbox.pending(a.id).length) { const o = outbox.all(); const kept = new Set(keep.map((q) => q.n)); unmirror(a.id, (o[a.id] || []).filter((q) => !kept.has(q.n))); o[a.id] = keep; outbox.save(o); }
    return Object.assign({}, a, { moves, n: moves.length });
  }
  window.addEventListener('online', () => { retryMs = 5000; flushOutbox(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && outbox.count()) flushOutbox(); });
  App.ready.then(() => { if (outbox.count()) setTimeout(flushOutbox, 1000); });

  S.turnsCleanup = function () {
    if (!live) return;
    clearTimeout(live.timer);
    if (live.signal) live.signal.close();
    document.removeEventListener('visibilitychange', live.wake);
    live = null;
  };

  /* ---------- notifications ---------- */
  const N = S.turns = {
    /** Last known inbox (from the cache, so the home screen can draw right away). */
    cached: () => App.profile.get('turns:inbox', null),
    count: () => { const i = N.cached(); return (i && i.my_turn) || 0; },
    can: () => 'Notification' in window && 'serviceWorker' in navigator,
    state: () => (N.can() ? Notification.permission : 'unsupported'),
    async ask() {
      if (!N.can()) return 'unsupported';
      let p = Notification.permission;
      if (p === 'default') p = await Notification.requestPermission();
      if (p === 'granted') await N.background();
      return p;
    },
    /** Data for the service worker (which can't read localStorage) and register periodic sync. */
    async background() {
      const a = App.profile.get('online', null), c = (App.config && App.config.online) || {};
      if (!a || !a.id || !c.url || !('caches' in window)) return;
      try {
        const cache = await caches.open('playdeck-meta');
        const prev = await cache.match('turns').then((r) => (r ? r.json() : {})).catch(() => ({}));
        await cache.put('turns', new Response(JSON.stringify({ url: c.url, key: c.key, id: a.id, secret: a.secret, seen: prev.seen || {}, names: gameNames(), lang: App.lang })));
        const reg = await navigator.serviceWorker.ready;
        if (reg.periodicSync && Notification.permission === 'granted') await reg.periodicSync.register('turns', { minInterval: 15 * 60 * 1000 }).catch(() => {});
        await N.subscribe(reg);
      } catch (e) {}
    },
    /** Web Push: register this device with the push service (server/functions/turn-push), also for when the app is closed.
        On an iPhone that only works from Playdeck on the Home Screen (iOS 16.4 or newer). */
    async subscribe(reg) {
      const key = ((App.config && App.config.online) || {}).vapid;
      if (!key || !reg || !reg.pushManager || Notification.permission !== 'granted' || N._subscribed) return;
      let sub = await reg.pushManager.getSubscription();
      const want = key.replace(/=+$/, '');
      const has = sub && sub.options && sub.options.applicationServerKey ? b64(sub.options.applicationServerKey) : want;
      if (sub && has !== want) { await sub.unsubscribe().catch(() => {}); sub = null; } // new server key
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64(key) });
      const j = sub.toJSON();
      await App.online.call('sk_push_subscribe', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
      N._subscribed = true;
    },
    /** iPhone or iPad in Safari (not from the Home Screen): notifications only work after 'Add to Home Screen'. */
    iosBrowser: () => /iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches,
    /** Fetch the inbox; announces new turns (system notification if the app is in the background, otherwise a toast). */
    async poll() {
      if (!App.online.enabled() || !App.profile.get('online', null)) return null;
      let box;
      try { box = await App.online.async.inbox(); } catch (e) { return null; }
      if (!box || typeof box !== 'object') return null; // a server without the inbox answers nothing
      const before = N.cached();
      const known = {};
      ((before && before.games) || []).forEach((g) => (known[g.id] = g.updated_at));
      App.profile.set('turns:inbox', box);
      const fresh = (box.games || []).filter((g) => known[g.id] !== g.updated_at && !(live && live.id === g.id));
      if (before && fresh.length) fresh.forEach((g) => notify(g));
      if ((before && before.my_turn) !== box.my_turn) { if (S.render) S.render(); badge(box.my_turn); } // the inbox can answer before main.js has loaded
      return box;
    },
  };
  function b64(buf) { let s = ''; new Uint8Array(buf).forEach((b) => (s += String.fromCharCode(b))); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64(str) { const s = str.replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(s + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0)); }
  function gameNames() { const o = {}; App.games.forEach((g) => (o[g.id] = g.name)); return o; }
  function notify(g) {
    const game = App.byId[g.game], title = T('Your move', 'Jij bent aan zet'), body = (g.from || T('Your opponent', 'Je tegenstander')) + T(' made a move in ', ' heeft gezet in ') + (game ? game.name : T('a game', 'een potje'));
    if (document.hidden && N.state() === 'granted') {
      navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, { body, tag: 'turn-' + g.id, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: '#/turn/' + g.id } })).catch(() => {});
      markSeen(g);
    } else if (!document.hidden) {
      App.toast(body + T('. It\'s your move.', '. Jij bent aan zet.'), 3500);
      App.sfx.good && App.sfx.good();
    }
  }
  /** The service worker need not announce a turn the app already announced. */
  function markSeen(g) {
    if (!('caches' in window)) return;
    caches.open('playdeck-meta').then(async (c) => {
      const r = await c.match('turns'); if (!r) return;
      const d = await r.json(); d.seen = d.seen || {}; d.seen[g.id] = g.updated_at;
      await c.put('turns', new Response(JSON.stringify(d)));
    }).catch(() => {});
  }
  function badge(n) { try { if (navigator.setAppBadge) n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } catch (e) {} }

  // background check: every minute while the app is open, and right away on return
  // Realtime: any change in one of your games (RLS only lets your own through) checks the inbox right away;
  // the minute timer is then a slow safety net
  let pollTimer = null, inboxSignal = null, soon = null;
  function loop() {
    clearTimeout(pollTimer);
    if (!inboxSignal && App.realtime && App.profile.get('online', null)) {
      // only games with this player in them (one filter per column: Realtime filters on one column), not every open game
      const me = App.profile.get('online', null).id;
      inboxSignal = App.realtime.listen('pd:inbox:' + me, [{ event: 'UPDATE', table: 'sk_async', filter: 'p0=eq.' + me }, { event: '*', table: 'sk_async', filter: 'p1=eq.' + me }],
        () => { clearTimeout(soon); soon = setTimeout(loop, 300); });
    }
    N.poll().finally(() => { pollTimer = setTimeout(loop, document.hidden ? 120000 : inboxSignal && inboxSignal.live() ? 300000 : 60000); });
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loop(); });
  App.ready.then(() => { if (App.profile.get('online', null)) { loop(); if (N.state() === 'granted') N.background(); } });

  /** Card to turn on notifications (only if that is still possible). */
  function notifyCard() {
    const st = N.state();
    if (st === 'granted') return null;
    if (N.iosBrowser()) return h('div', { class: 'tn-card' }, S.art('bell', 'tn-art', '#F2C641'),
      h('div', null, h('b', null, T('Notifications on your iPhone', 'Meldingen op je iPhone')), h('small', null, T('In Safari, tap Share and choose Add to Home Screen. Then open Playdeck from your Home Screen and turn on notifications here.', 'Tik in Safari op Deel en kies Zet op beginscherm. Open Playdeck daarna vanaf je beginscherm en zet hier meldingen aan.'))));
    if (st === 'unsupported') return h('p', { class: 'pg-note' }, T('This browser can\'t show notifications. The home screen shows when it\'s your turn. On an iPhone it works once you add Playdeck to your Home Screen.', 'Deze browser kan geen meldingen tonen. Je ziet op het startscherm wanneer je aan zet bent. Op een iPhone werkt het als je Playdeck op je beginscherm zet.'));
    if (st === 'denied') return h('p', { class: 'pg-note' }, T('Notifications are off for Playdeck. Turn them on in your browser settings to hear when it\'s your turn.', 'Meldingen staan uit voor Playdeck. Zet ze aan in de instellingen van je browser om te horen wanneer je aan zet bent.'));
    return h('div', { class: 'tn-card' }, S.art('bell', 'tn-art', '#F2C641'),
      h('div', null, h('b', null, T('Get notified when it\'s your turn', 'Melding als je aan zet bent')), h('small', null, T('So you don\'t have to keep checking.', 'Dan hoef je niet steeds te kijken.'))),
      h('button', { class: 'btn primary sm', onclick: async (e) => { const p = await N.ask(); e.target.closest('.tn-card').replaceWith(notifyCard() || h('span')); if (p === 'granted') App.toast(T('Notifications are on', 'Meldingen staan aan')); } }, T('Turn on', 'Zet aan')));
  }

  /* ---------- overview ---------- */
  function offline(root) {
    S.page(root, T('At your pace', 'Op je gemak'), null, [S.placeholder({ big: true, art: App.link.up() ? 'clock' : 'wifi',
      text: App.link.up() ? T('Online play is not set up on this installation yet.', 'Online spelen is nog niet ingesteld op deze installatie.') : T('You\'re offline. Your games are stored on the server; you can carry on as soon as you\'re back online.', 'Je bent offline. Je potjes staan op de server; zodra je weer internet hebt, kun je verder.') })]);
  }

  S.screens.turns = function (root, param) {
    const [sub, arg] = String(param || '').split('/');
    const cached = seen.rows();
    if (!App.online.enabled() && !(App.online.configured() && cached && !sub)) return offline(root);
    if (sub === 'new') return newScreen(root, arg && App.byId[arg]);
    S.turnsOpponent = null; // a challenge from a group that was not started
    if (sub === 'join') return joinScreen(root, arg);
    const list = h('div', { class: 'tn-list' }, h('p', { class: 'pg-note' }, T('Loading…', 'Laden…')));
    S.page(root, T('At your pace', 'Op je gemak'), T('Play whenever it suits you', 'Spelen wanneer het jou uitkomt'), [
      h('div', { class: 'party-hero' }, S.art('clock', 'ph-art'),
        h('div', null, h('b', null, T('Take turns, whenever you like', 'Om de beurt, op je eigen moment')), h('small', null, T('Make your move when it suits you. The other player gets a notification and continues when it suits them.', 'Doe je zet wanneer het uitkomt. De ander krijgt een melding en speelt verder wanneer het uitkomt.')))),
      h('button', { class: 'btn accent block lg', onclick: () => S.go('#/turns/new') }, icon('plus'), T('New game', 'Nieuw potje')),
      notifyCard(),
      list,
    ]);
    // back in the app: refresh the list
    const again = () => { if (!document.hidden && App.nav.hash().replace(/\/$/, '') === '#/turns') S.screens.turns(root); };
    document.removeEventListener('visibilitychange', S.turns._again || again);
    S.turns._again = again;
    document.addEventListener('visibilitychange', again);
    const show = (rows, stale) => {
      // a move in the outbox already counts as made
      rows = rows.map((r) => (outbox.pending(r.id).length && r.my_turn ? Object.assign({}, r, { my_turn: false, sending: true }) : r));
      const mine = rows.filter((r) => r.my_turn), wait = rows.filter((r) => r.status === 'active' && !r.my_turn),
        open = rows.filter((r) => r.status === 'open'), done = rows.filter((r) => r.status === 'done');
      if (!stale) {
        App.profile.set('turns:inbox', { my_turn: mine.length, games: mine.map((r) => ({ id: r.id, game: r.game, updated_at: r.updated_at, from: (opp(r) || {}).name })) });
        badge(mine.length);
      }
      const sec = (title, items) => (items.length ? h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, title), h('div', { class: 'tn-rows' }, items.map(row))) : null);
      list.replaceChildren(...[
        sec(T('Your move', 'Jij bent aan zet'), mine), sec(T('Waiting for the other player', 'Wachten op de ander'), wait), sec(T('Invitations', 'Uitnodigingen'), open), sec(T('Finished', 'Afgelopen'), done.slice(0, 10)),
      ].filter(Boolean));
      if (!rows.length) list.replaceChildren(S.placeholder({ art: 'clock', title: T('No games yet', 'Nog geen potjes'), text: T('Start one against a friend; you\'ll see here when it\'s your turn.', 'Begin er een tegen een vriend; je ziet hier wanneer je aan zet bent.') }));
      if (stale) list.prepend(h('p', { class: 'pg-note tn-stale' }, T('No connection. These are your games as you last saw them; moves you make now are sent as soon as you\'re back online.', 'Geen verbinding. Dit zijn je potjes zoals je ze het laatst zag; zetten die je nu doet gaan zodra je weer verbinding hebt.')));
    };
    if (!App.online.enabled()) return show(cached, true);
    App.online.async.list().then((rows) => { seen.list(rows); show(rows, false); })
      .catch(() => (cached ? show(cached, true) : list.replaceChildren(S.placeholder({ art: 'wifi', alert: true, text: T('Couldn\'t load your games. Check your connection.', 'Kon je potjes niet laden. Controleer je verbinding.') }))));
  };

  function row(r) {
    const g = App.byId[r.game], o = opp(r);
    const status = r.status === 'open' ? T('Code ', 'Code ') + r.code + T(' · waiting for someone to join', ' · wacht tot iemand meedoet')
      : r.status === 'done' ? (r.winner === -1 ? T('Draw', 'Gelijkspel') : r.winner === r.seat ? T('Won', 'Gewonnen') : T('Lost', 'Verloren')) + (r.resigned != null ? (r.resigned === r.seat ? T(', resigned', ', opgegeven') : ', ' + (o ? o.name : T('the other player', 'de ander')) + T(' resigned', ' gaf op')) : '')
      : r.sending ? T('Your move is sent as soon as you\'re online', 'Je zet gaat zodra je online bent')
      : (r.my_turn ? T('Your move', 'Jij bent aan zet') : (o ? o.name : T('The other player', 'De ander')) + T('\'s move', ' is aan zet')) + ' · ' + ago(r.updated_at);
    const open = () => (r.status === 'open' ? shareInvite(g, r) : S.go('#/turn/' + r.id));
    return h('button', { class: 'tn-row' + (r.my_turn ? ' mine' : '') + (r.status === 'done' ? ' done' : ''), onclick: open },
      g ? S.gameIcon(g, 'sm') : h('span'),
      h('div', { class: 'tn-main' }, h('b', null, (g ? g.name : r.game) + (o ? ' · ' + o.name : '')), h('small', null, status)),
      r.unseen && r.status !== 'open' ? h('span', { class: 'tn-dot', 'aria-label': T('New move', 'Nieuwe zet') }) : null,
      icon('arrowR', 'chev'));
  }

  function shareInvite(game, r) {
    App.modal((close) => [
      S.gameIcon(game, 'ico-game'),
      h('h2', null, T('Invitation for ', 'Uitnodiging voor ') + game.name),
      h('p', { class: 'sub' }, T('Send this link to whoever you want to challenge. As soon as they join, you go first.', 'Stuur deze link naar wie je wilt uitdagen. Zodra die meedoet, begin jij.')),
      h('div', { class: 'room-code' }, h('small', null, T('Code', 'Code')), h('b', null, r.code)),
      h('div', { class: 'actions' },
        h('button', { class: 'btn', onclick: () => App.online.async.resign(r.id).then(() => { close(); S.go('#/turns'); App.toast(T('Invitation withdrawn', 'Uitnodiging ingetrokken')); }).catch(err) }, T('Withdraw', 'Intrekken')),
        h('button', { class: 'btn primary', onclick: () => App.share({ text: T('Play ' + game.name + ' against me in Playdeck, whenever it suits you.', 'Speel ' + game.name + ' tegen me in Playdeck, op je eigen moment.'), url: link(r.code) }) }, icon('share'), T('Share link', 'Deel link'))),
    ]);
  }

  /* ---------- new game ---------- */
  function newScreen(root, game) {
    const opp = S.turnsOpponent; // chosen in a group (screens.js): pick a game, then play against them
    if (!game || !game.async) {
      return S.page(root, T('New game', 'Nieuw potje'), opp ? T('Against ', 'Tegen ') + opp.name : T('Choose a game', 'Kies een spel'), [
        opp ? h('div', { class: 'tn-opp' }, h('span', { class: 'lb-av' }, App.profile.avatar(opp.avatar, 28)), h('span', null, T(`Choose a game to challenge ${opp.name}.`, `Kies een spel om ${opp.name} uit te dagen.`)),
          h('button', { class: 'icon-btn', 'aria-label': T('Choose someone else', 'Kies iemand anders'), onclick: () => { S.turnsOpponent = null; newScreen(root, null); } }, icon('x'))) : null,
        h('div', { class: 'grid' }, asyncGames().map((g, i) => S.gameCard(g, g.desc, () => S.go('#/turns/new/' + g.id), i))),
      ], { back: () => S.go('#/turns') });
    }
    const friends = h('div', { class: 'tn-rows' }, h('p', { class: 'pg-note' }, T('Loading friends…', 'Vrienden laden…')));
    const mates = h('section', { class: 'pg-sec', hidden: true });
    const input = h('input', { class: 'input', placeholder: T('Friend code, e.g. K7QX2M', 'Vriendcode, bijv. K7QX2M'), maxlength: 6, style: { textTransform: 'uppercase' } });
    async function start(code) {
      try {
        const options = S.hostOptions ? S.hostOptions(game) : S.gamePrefs ? S.gamePrefs(game) : {};
        const r = await App.online.async.create(game, options, code);
        firstTime();
        S.turnsOpponent = null;
        if (r.status === 'open') { S.go('#/turns'); setTimeout(() => shareInvite(game, r), 60); }
        else S.go('#/turn/' + r.id);
      } catch (e) { err(e); }
    }
    S.page(root, T('New game', 'Nieuw potje'), game.name, [
      h('div', { class: 'pn-game big' }, S.gameIcon(game), h('div', null, h('b', null, game.name), h('small', null, T('You go first. The other player gets a notification.', 'Jij begint. De ander krijgt een melding.')))),
      S.optionsPicker ? S.optionsPicker(game) : null,
      opp ? h('button', { class: 'btn primary block lg', onclick: () => start(opp.code) }, h('span', { class: 'lb-av' }, App.profile.avatar(opp.avatar, 28)), T('Challenge ', 'Daag ') + opp.name + T('', ' uit')) : null,
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Against a friend', 'Tegen een vriend')), friends),
      mates,
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('With a friend code', 'Met een vriendcode')),
        h('div', { class: 'g-row', style: { maxWidth: 'none' } }, input, h('button', { class: 'btn primary', onclick: () => input.value.trim().length >= 6 ? start(input.value) : App.toast(T('Enter a friend code', 'Vul een vriendcode in')) }, T('Challenge', 'Daag uit')))),
      h('section', { class: 'pg-sec' }, h('h2', { class: 'pg-h' }, T('Or send a link', 'Of stuur een link')),
        h('button', { class: 'btn block lg', onclick: () => start('') }, icon('share'), T('Create an invite link', 'Maak een uitnodigingslink'))),
    ], { back: () => S.go('#/turns/new') });
    App.online.account().then(() => App.online.friends()).then((rows) => {
      const me = App.online.friendCode();
      const fr = rows.filter((f) => f.friend_code !== me);
      friends.replaceChildren(...(fr.length ? fr.map((f) => h('button', { class: 'tn-row', onclick: () => start(f.friend_code) },
        h('span', { class: 'lb-av' }, App.profile.avatar(f.avatar, 28)), h('div', { class: 'tn-main' }, h('b', null, f.name), h('small', null, T('Level ', 'Niveau ') + f.level)), icon('arrowR', 'chev')))
        : [S.placeholder({ art: 'friends', text: T('No friends yet. Use a friend code or send a link.', 'Nog geen vrienden. Gebruik een vriendcode of stuur een link.') })]));
      groupMates(fr.map((f) => f.friend_code).concat(me));
    }).catch(() => friends.replaceChildren(S.placeholder({ art: 'x', alert: true, text: T('Couldn\'t load friends.', 'Kon vrienden niet laden.') })));

    /** Everyone in your groups who is not a friend yet, per group. */
    function groupMates(skip) {
      App.online.groups.list().catch(() => App.online.groups.cached()).then((groups) => Promise.all(groups.map((g) => App.online.groups.board(g.id).catch(() => null)))).then((boards) => {
        const shown = new Set(skip);
        const blocks = boards.filter(Boolean).map((b) => {
          const rows = b.members.filter((x) => x.friend_code && !shown.has(x.friend_code));
          rows.forEach((x) => shown.add(x.friend_code));
          return rows.length ? [h('h3', { class: 'tn-gh' }, S.groupLabel(b)), h('div', { class: 'tn-rows' }, rows.map((x) => h('button', { class: 'tn-row', onclick: () => start(x.friend_code) },
            h('span', { class: 'lb-av' }, App.profile.avatar(x.avatar, 28)), h('div', { class: 'tn-main' }, h('b', null, x.name), h('small', null, T('Level ', 'Niveau ') + x.level)), icon('arrowR', 'chev'))))] : [];
        }).flat();
        if (!blocks.length || !mates.isConnected) return;
        mates.replaceChildren(h('h2', { class: 'pg-h' }, T('From your groups', 'Uit je groepen')), ...blocks);
        mates.hidden = false;
      }).catch(() => {});
    }
  }

  /** First game: ask whether notifications may be turned on (must come from a click, hence a button). */
  function firstTime() {
    if (N.state() !== 'default' || store.get('turns:asked')) { N.background(); loop(); return; }
    store.set('turns:asked', true);
    setTimeout(() => App.modal((close) => [
      S.art('bell', 'ico-art', '#F2C641'),
      h('h2', null, T('Get notified when it\'s your turn?', 'Melding als je aan zet bent?')),
      h('p', { class: 'sub' }, T('Then you\'ll know right away when the other player has moved, even when Playdeck is in the background.', 'Dan zie je meteen wanneer de ander gezet heeft, ook als Playdeck op de achtergrond staat.')),
      h('div', { class: 'actions' },
        h('button', { class: 'btn', onclick: close }, T('Not now', 'Niet nu')),
        h('button', { class: 'btn primary', onclick: () => { close(); N.ask().then(() => loop()); } }, T('Turn on', 'Zet aan'))),
    ]), 400);
  }

  function joinScreen(root, code) {
    S.page(root, T('At your pace', 'Op je gemak'), T('Join', 'Meedoen'), [h('p', { class: 'pg-note' }, T('Joining…', 'Meedoen…'))], { back: () => S.go('#/turns') });
    App.online.async.join(code).then((r) => {
      if (!App.byId[r.game]) { App.toast(T('This game isn\'t on this device. Update the app.', 'Dit spel staat niet op dit toestel. Werk de app bij.')); return S.go('#/turns'); }
      firstTime();
      if (r.status === 'open') { App.toast(T('This is your own invitation', 'Dit is je eigen uitnodiging')); return S.go('#/turns'); }
      S.go('#/turn/' + r.id);
    }).catch(() => { App.toast(T('This invitation no longer exists', 'Deze uitnodiging bestaat niet meer')); S.go('#/turns'); });
  }

  /* ---------- a game ---------- */
  S.screens.turn = function (root, id) {
    const cached = seen.get().games[id];
    if (!App.online.enabled() && !(App.online.configured() && cached)) return offline(root);
    S.page(root, T('At your pace', 'Op je gemak'), null, [h('p', { class: 'pg-note' }, T('Loading game…', 'Potje laden…'))], { back: () => S.go('#/turns') });
    const open = (a) => {
      const game = App.byId[a.game];
      if (!game) { App.toast(T('This game isn\'t on this device. Update the app.', 'Dit spel staat niet op dit toestel. Werk de app bij.')); return S.go('#/turns'); }
      if (App.nav.hash() !== '#/turn/' + id) return; // navigated away in the meantime
      play(root, game, withPending(a), a.moves || []);
    };
    // without a connection: the game as you last saw it (the other player's new moves come in once you're online)
    if (!App.online.enabled()) return open(cached);
    App.online.async.get(id, 0).then((a) => { seen.game(a); open(a); })
      .catch(() => { if (cached) return open(cached); App.toast(T('Couldn\'t load the game', 'Kon het potje niet laden')); S.go('#/turns'); });
  };

  function play(root, game, a, confirmed) {
    S.turnsCleanup();
    const L = live = { id: a.id, a, game, m: null, timer: null, warned: false, markDone: () => {} };
    const reload = () => { if (live === L) S.go('#/turn/' + a.id); };
    L.reload = reload;
    // the moves the server has (without the outbox): what the offline copy of this game keeps
    L.confirmed = confirmed.slice();
    L.remember = () => seen.game(Object.assign({}, a, { moves: L.confirmed, n: L.confirmed.length }));
    /** The server has a move from the outbox. */
    L.sent = (q) => {
      L.warned = false;
      L.confirmed.push(q.mv); L.remember();
      if (!outbox.pending(a.id).length && q.winner == null) App.toast(((a.players[1 - a.seat] || {}).name || T('The other player', 'De ander')) + T(' gets a notification', ' krijgt een melding'), 1800);
      schedule(4000);
    };
    const hooks = {
      attach(m, markDone) { L.m = m; L.markDone = markDone; schedule(1500); },
      send(mv, n, next, winner) {
        outbox.add(a.id, { mv, n, next, winner });
        if (winner != null) L.markDone();
        flushOutbox().then((empty) => {
          if (empty || live !== L || L.warned || !outbox.pending(a.id).length) return;
          L.warned = true;
          App.toast(T('Move saved. It will be sent as soon as you\'re back online.', 'Zet bewaard. Hij gaat zodra je weer verbinding hebt.'), 3500);
        });
      },
      rematch() {
        const o = a.players[1 - a.seat];
        if (!o || !o.friend_code) return S.go('#/turns/new/' + game.id);
        App.online.async.create(game, a.options, o.friend_code).then((r) => S.go('#/turn/' + r.id)).catch(err);
      },
    };
    // fetch the other player's new moves while this game is open
    async function check() {
      if (live !== L || !L.m) return;
      if (!L.m.over && !outbox.pending(a.id).length) {
        try {
          const d = await App.online.async.get(a.id, L.m.played);
          if (live !== L) return;
          const before = L.m.played;
          for (const mv of d.moves || []) if (!L.m.receive(mv)) return reload();
          if ((d.moves || []).length) { L.confirmed.push(...d.moves); L.remember(); }
          if (d.resigned != null && !L.m.over) L.m.resign(d.resigned);
          if (L.m.over) L.markDone();
          if (L.m.played > before && !L.m.over) { App.vibrate && App.vibrate(30); }
        } catch (e) {}
      }
      schedule();
    }
    // Realtime: the other player's move arrives right away; the timer is then only a slow safety net
    L.signal = App.realtime ? App.realtime.listen('pd:async:' + a.id, [{ event: 'UPDATE', table: 'sk_async', filter: 'id=eq.' + a.id }], () => schedule(50)) : null;
    function schedule(ms) {
      clearTimeout(L.timer);
      if (live !== L || (L.m && L.m.over)) return;
      L.timer = setTimeout(check, ms || (document.hidden ? 30000 : L.signal && L.signal.live() ? 30000 : 5000));
    }
    L.wake = () => { if (!document.hidden) schedule(200); };
    document.addEventListener('visibilitychange', L.wake);
    S.mount(game, root, { mode: 'async', seed: a.seed, options: a.options || {}, async: a, asyncHooks: hooks, opponent: (a.players[1 - a.seat] || {}).name, opponentAvatar: (a.players[1 - a.seat] || {}).avatar });
  }

  /** Resign from the bar above the game. */
  S.turns.resign = function () {
    const L = live;
    if (!L || !L.m || L.m.over) return;
    App.modal((close) => [
      S.art('flag', 'ico-art'),
      h('h2', null, T('Resign?', 'Opgeven?')),
      h('p', { class: 'sub' }, T('Then ', 'Dan wint ') + ((L.a.players[1 - L.a.seat] || {}).name || T('the other player', 'de ander')) + T(' wins this game.', ' dit potje.')),
      h('div', { class: 'actions' },
        h('button', { class: 'btn', onclick: close }, T('Keep playing', 'Verder spelen')),
        h('button', { class: 'btn primary', onclick: () => {
          close();
          App.online.async.resign(L.a.id).then(() => { L.markDone(); if (live === L) L.m.resign(L.a.seat); }).catch(err);
        } }, T('Resign', 'Opgeven'))),
    ]);
  };
})(window.App);
// a notification was clicked while the app was already open (if the service worker can't navigate by itself)
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => {
  const url = e.data && e.data.go;
  if (typeof url !== 'string' || !url.startsWith(location.origin)) return;
  // only the screen differs: go there in the app (the app on an iPhone home screen keeps its address, js/boot.js)
  const to = new URL(url);
  if (to.pathname === location.pathname && to.search === location.search && to.hash) App.nav.go(to.hash); else location.href = url;
});
