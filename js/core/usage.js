/* Usage: anonymous counts of what is played and searched, for the team's admin page (#/admin, js/shell/admin.js).
   Only totals per day, kind and key ("chess was opened 3 times today", "someone searched for 'pool'"): no player, no
   account, no device id. The counts wait on the device (localStorage, outside "playdeck:", so they never sync) and go
   to Playdeck's own server now and then, without a token (sk_usage_add, server/README.md "Admin page"); an offline
   device sends them later. Nothing is counted when the browser asks not to be tracked (Do Not Track or Global
   Privacy Control), and nothing is sent from localhost (development and the tests). Kinds and keys are the ones
   sk_usage_add accepts; anything else is dropped there too. */
(function (App) {
  'use strict';
  const KEY = 'playdeck-usage';
  const SEEN = 'playdeck-usage-day'; // the day this device last counted itself (kind 'device')
  const SECS = 'playdeck-usage-secs'; // seconds played per game that don't make a whole minute yet
  const GONE = 'playdeck-usage-missing'; // an older server without sk_usage_add: try again a day later
  const MAX_KEYS = 400; // per day, on the device
  const BATCH = 80; // items per call, as on the server
  const SEND_AFTER = 20e3;
  const DAY = 864e5;

  const day = (t) => new Date(t || Date.now()).toISOString().slice(0, 10); // UTC, like the server
  const off = () => {
    try { return navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1'; } catch (e) { return false; }
  };
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && !localStorage.getItem('playdeck-usage-dev');
  const configured = () => { const c = (App.config && App.config.online) || {}; return !!(c.url && c.key); };

  function read() {
    try { const v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; }
  }
  function save(buf) { try { localStorage.setItem(KEY, JSON.stringify(buf)); } catch (e) {} }

  /** Count n (default 1) for a kind and key. */
  function count(kind, key, n) {
    if (off()) return;
    key = String(key == null ? '' : key).toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 40);
    n = Math.round(n == null ? 1 : n);
    if (!key || !(n > 0)) return;
    const buf = read(), d = day(), k = kind + '|' + key;
    const today = (buf[d] = buf[d] || {});
    if (!(k in today) && Object.keys(today).length >= MAX_KEYS) return;
    today[k] = (today[k] || 0) + n;
    // older than a week: the server would count it today, so let it go
    Object.keys(buf).forEach((x) => { if (x < day(Date.now() - 7 * DAY)) delete buf[x]; });
    save(buf);
    later();
  }

  let timer = 0, sending = null;
  function later() {
    if (timer || local || !configured()) return;
    timer = setTimeout(() => { timer = 0; send(); }, SEND_AFTER);
  }
  /** Sends what waits, day by day, in batches; a batch that arrived is taken off the device. */
  function send() {
    if (sending || local || off() || !configured() || !App.online || !(App.link ? App.link.up() : navigator.onLine)) return Promise.resolve();
    const gone = +localStorage.getItem(GONE) || 0;
    if (gone && Date.now() - gone < DAY) return Promise.resolve();
    const buf = read(), batches = [];
    Object.keys(buf).sort().forEach((d) => {
      const items = Object.entries(buf[d]).map(([k, n]) => { const i = k.indexOf('|'); return [k.slice(0, i), k.slice(i + 1), n]; });
      for (let i = 0; i < items.length; i += BATCH) batches.push([d, items.slice(i, i + BATCH)]);
    });
    if (!batches.length) return Promise.resolve();
    sending = batches.reduce((p, [d, items]) => p.then(() => App.online.rpc('sk_usage_add', { p_day: d, p_items: items.map((it) => [it[0], it[1], Math.min(it[2], 600)]) }).then(() => {
      // take off what was sent; counts added in the meantime stay
      const now = read(), left = now[d] || {};
      items.forEach(([kind, key, n]) => { const k = kind + '|' + key; left[k] = (left[k] || 0) - Math.min(n, 600); if (left[k] <= 0) delete left[k]; });
      if (Object.keys(left).length) now[d] = left; else delete now[d];
      save(now);
    })), Promise.resolve()).catch((e) => {
      if (e && (e.status === 404 || /could not find the function|does not exist/i.test(e.message || ''))) localStorage.setItem(GONE, String(Date.now()));
    }).finally(() => { sending = null; if (Object.keys(read()).length) later(); });
    return sending;
  }

  /** Once a day per device: that it was here, its language, installed or not, and its size. */
  function hello() {
    if (off() || localStorage.getItem(SEEN) === day()) return;
    localStorage.setItem(SEEN, day());
    const standalone = navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    const w = Math.min(screen.width || innerWidth, screen.height || innerHeight);
    count('device', 'all');
    count('lang', App.lang || 'en');
    count('platform', standalone ? 'pwa' : 'browser');
    count('form', w < 600 ? 'phone' : w < 1000 ? 'tablet' : 'desktop');
  }

  /* searches: counted once the player stops typing, so "c", "ch", "che" don't count, only "chess" */
  let typed = null, typeTimer = 0;
  function searchDone() {
    clearTimeout(typeTimer);
    const t = typed;
    typed = null;
    if (!t || t.q.length < 2) return;
    count('search', t.q);
    if (!t.n) count('search0', t.q);
  }

  function opened(game, session, at) {
    const mode = (session && (session.sandbox ? 'sandbox' : session.zen ? 'zen' : session.mode)) || 'solo';
    count('open', game.id);
    count('mode', String(mode).replace(/[^a-z0-9-]/g, '') || 'solo');
    count('hour', String(new Date(at || Date.now()).getHours()).padStart(2, '0'));
  }
  /** Time spent in a game: seconds add up per game on the device (a round of 40 seconds is not lost), whole minutes
      are counted. At most an hour per visit. */
  function played(game, start, hidden) {
    const secs = Math.min(3600, Math.max(0, (Date.now() - start - (hidden || 0)) / 1e3));
    if (!game || !game.id || off() || secs < 1) return;
    let rest = {};
    try { rest = JSON.parse(localStorage.getItem(SECS)) || {}; } catch (e) {}
    const total = (rest[game.id] || 0) + secs, mins = Math.floor(total / 60);
    rest[game.id] = Math.round(total - mins * 60);
    try { localStorage.setItem(SECS, JSON.stringify(rest)); } catch (e) {}
    if (mins > 0) count('mins', game.id, mins);
  }

  const waiting = (App.usage && App.usage.q) || []; // counted before this file was in (the stub in js/core/loader.js)
  App.usage = {
    count,
    send,
    played,
    /** A game opens: which, how (session.mode) and at what hour. Returns a function to call when it closes. */
    open(game, session) {
      if (!game || !game.id) return () => {};
      opened(game, session);
      const start = Date.now();
      let hidden = 0, since = 0;
      const vis = () => { if (document.hidden) since = Date.now(); else if (since) { hidden += Date.now() - since; since = 0; } };
      document.addEventListener('visibilitychange', vis);
      return () => {
        document.removeEventListener('visibilitychange', vis);
        if (since) hidden += Date.now() - since;
        played(game, start, hidden);
      };
    },
    /** A round ended (App.progress.record). */
    finish(ev) {
      if (!ev || !ev.game || !App.byId[ev.game]) return;
      count('finish', ev.game);
      if (ev.win) count('win', ev.game);
    },
    /** What is in the search field and how many games it found; counted when typing stops. */
    search(q, n) {
      q = String(q || '').trim();
      clearTimeout(typeTimer);
      typed = q ? { q, n } : null;
      if (typed) typeTimer = setTimeout(searchDone, 1500);
    },
    /** A game opened from the search results. */
    pick(id) { searchDone(); count('pick', id); },
    /** A screen opened (a route without a game). */
    screen(name) { if (name) count('screen', name); },
  };

  waiting.splice(0).forEach(([m, a]) => { if (m === 'open') { if (a[0] && a[0].id) opened(a[0], a[1], a[2]); } else App.usage[m](...a); });

  // the hello once the language is known; what waits goes out a little after the start and when the app goes away
  const start = () => { hello(); later(); };
  if (App.ready) App.ready.then(start, start); else addEventListener('load', start, { once: true });
  addEventListener('online', () => later());
  document.addEventListener('visibilitychange', () => { if (document.hidden) { searchDone(); send(); } });
})(window.App);
