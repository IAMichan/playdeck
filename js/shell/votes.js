/* What players think: thumbs up or down per game, stars and quick tags for gallery creations, and the level of the
   week (one gallery creation per ISO week, Europe/Amsterdam, picked by the server: sk_level_week).
   Server: sk_game_vote, sk_game_votes, sk_creation_rate, sk_level_week (server/README.md, "Make and gallery").
   Nothing here is needed to play. Without a server the vote buttons and the level of the week stay hidden; an older
   server without these functions answers 404, after which they stay hidden for a day. The totals and the level of
   the week are cached on the device (outside "playdeck:", so they never sync); your own votes live in the profile,
   and a vote cast offline waits in a queue until there is a connection. No trackers: votes go only to Playdeck's own
   server, as the online player of the profile, like every other online action.
   Loaded while idle after the start (js/core/loader.js) with css/votes.css; code elsewhere checks that S.gameVote,
   S.lotwCard and App.votes are there. */
(function (App) {
  'use strict';
  const { h, icon } = App;
  const T = App.T;
  const S = App.shell;
  const P = App.profile;
  const MIN_VOTES = 10; // the percentage (and the 'Most liked' order) shows from this many votes on; the counts always
  const FRESH = 6 * 3600e3; // the totals and the level of the week are fetched again after this long
  const DAY = 864e5;
  /** The quick tags for a creation: a fixed list (no free text, nothing to moderate), the same as on the server. */
  const TAGS = [['fun', () => T('Fun', 'Leuk')], ['clever', () => T('Clever', 'Slim')], ['hard', () => T('Hard', 'Moeilijk')],
    ['easy', () => T('Too easy', 'Te makkelijk')], ['creative', () => T('Creative', 'Creatief')], ['relaxing', () => T('Relaxing', 'Ontspannend')]];

  const read = (k) => { try { return JSON.parse(localStorage.getItem('playdeck-cache:' + k)); } catch (e) { return null; } };
  const write = (k, v) => { if (k === 'votes') clearVoteCache(); try { localStorage.setItem('playdeck-cache:' + k, JSON.stringify(v)); } catch (e) {} };
  /** The server does not have this function (an older server). */
  const missing = (e) => !!e && (e.status === 404 || /could not find the function|does not exist/i.test(e.message || ''));
  const configured = () => !!(App.online && App.online.configured());
  const enabled = () => !!(App.online && App.online.enabled());
  const gone = (c) => !!(c && c.missing && Date.now() - c.missing < DAY);

  /** Monday of the current ISO week in Amsterdam, as YYYY-MM-DD (the server's week of the level of the week). */
  function week(d) {
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d || new Date());
    const t = new Date(day + 'T12:00:00Z');
    t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
    return t.toISOString().slice(0, 10);
  }

  /* ---------- thumbs up or down per game ---------- */
  let flushing = null;
  let totalsMemo = null, myVotesMemo = null, cacheQueued = false;
  function clearVoteCache() { totalsMemo = null; myVotesMemo = null; cacheQueued = false; }
  function queueVoteClear() { if (!cacheQueued) { cacheQueued = true; queueMicrotask(clearVoteCache); } }
  const totalsCache = () => {
    if (totalsMemo) return totalsMemo;
    totalsMemo = read('votes') || { at: 0, data: {} };
    queueVoteClear();
    return totalsMemo;
  };
  const myVotes = () => {
    if (myVotesMemo) return myVotesMemo;
    myVotesMemo = P.get('votes', null) || {};
    queueVoteClear();
    return myVotesMemo;
  };
  function keepTotals(id, up, down) {
    const c = totalsCache();
    c.data = Object.assign({}, c.data, { [id]: [Math.max(0, up), Math.max(0, down)] });
    write('votes', c);
    clearVoteCache();
  }
  const votes = {
    MIN: MIN_VOTES,
    /** A server is set up and (as far as we know) has the vote functions. */
    available: () => configured() && !gone(totalsCache()),
    /** Your vote on a game in this profile: 1, -1 or 0. */
    mine: (id) => myVotes()[id] || 0,
    /** How many players gave a game a thumbs up and down: { up, down, n }, or null before the first vote. */
    counts(id) {
      const t = totalsCache().data[id];
      if (!Array.isArray(t)) return null;
      const up = Math.max(0, +t[0] || 0), down = Math.max(0, +t[1] || 0), n = up + down;
      return n ? { up, down, n } : null;
    },
    /** The share of thumbs up and down in percent, adding up to 100: { up, down }, or null before the first vote. */
    shares(id) {
      const c = votes.counts(id);
      if (!c) return null;
      const up = Math.round((100 * c.up) / c.n);
      return { up, down: 100 - up };
    },
    /** What players think of a game: { up, down, n, pct }, or null below MIN_VOTES votes (a percentage of a few
        votes says little, so it stays out of the 'Most liked' order). */
    totals(id) {
      const c = votes.counts(id);
      return c && c.n >= MIN_VOTES ? Object.assign(c, { pct: Math.round((100 * c.up) / c.n) }) : null;
    },
    /** Vote (1 or -1) or take your vote back (0). Kept on the device at once, sent when there is a connection. */
    set(id, v) {
      const before = votes.mine(id), mine = Object.assign({}, P.get('votes', null) || {});
      if (v) mine[id] = v; else delete mine[id];
      P.set('votes', mine);
      clearVoteCache();
      const t = totalsCache().data[id] || [0, 0];
      keepTotals(id, t[0] - (before === 1) + (v === 1), t[1] - (before === -1) + (v === -1));
      P.set('voteq', Object.assign({}, P.get('voteq', null) || {}, { [id]: v || 0 }));
      return votes.flush();
    },
    /** Sends the votes that are waiting, one by one. */
    flush() {
      if (flushing) return flushing;
      const q = P.get('voteq', null) || {}, ids = Object.keys(q);
      if (!ids.length || !enabled() || gone(read('votes'))) return Promise.resolve();
      const done = (id) => { const left = Object.assign({}, P.get('voteq', null) || {}); if (left[id] === q[id]) { delete left[id]; P.set('voteq', left); } };
      flushing = ids.reduce((p, id) => p.then(() => App.online.call('sk_game_vote', { p_game: id, p_vote: q[id] }).then((r) => {
        done(id);
        if (r && r.game === id) keepTotals(id, +r.up || 0, +r.down || 0);
      }, (e) => {
        if (missing(e)) { write('votes', Object.assign(totalsCache(), { missing: Date.now() })); throw e; }
        if (e && e.status === 400 && !/too many/.test(e.message || '')) return done(id); // refused for good: drop it
        throw e; // no connection or too many: try again later
      })), Promise.resolve()).catch(() => {}).finally(() => { flushing = null; });
      return flushing;
    },
    /** Fetches the totals (at most every few hours, unless forced). Resolves true when they changed. */
    refresh(force) {
      const c = read('votes');
      if (!enabled() || (!force && c && c.at && Date.now() - c.at < FRESH)) return Promise.resolve(false);
      return App.online.rpc('sk_game_votes', {}).then((d) => {
        const data = {};
        if (d && typeof d === 'object') for (const [k, v] of Object.entries(d)) if (App.byId[k] && Array.isArray(v)) data[k] = [+v[0] || 0, +v[1] || 0];
        write('votes', { at: Date.now(), data });
        return JSON.stringify(data) !== JSON.stringify((c && c.data) || {});
      }, (e) => { if (missing(e)) write('votes', { at: Date.now(), data: {}, missing: Date.now() }); return false; });
    },
  };

  /* ---------- level of the week ---------- */
  const lotw = {
    week,
    /** This week's level: { week, code, game, title, data, author, avatar, plays, finishes, rating, ratings } or null. */
    current() {
      const c = read('lotw'), cur = c && c.data && c.data.current;
      return cur && cur.code && cur.week === week() && App.byId[cur.game] ? cur : null;
    },
    /** Earlier weeks, newest first. */
    archive() {
      const c = read('lotw');
      return ((c && c.data && Array.isArray(c.data.archive) && c.data.archive) || []).filter((a) => a && a.code && App.byId[a.game]);
    },
    /** Fetches it (at most every few hours, and in every new week). Resolves true when it changed. */
    refresh(force) {
      const c = read('lotw');
      if (!enabled() || gone(c) || (!force && c && c.at && Date.now() - c.at < FRESH && c.week === week())) return Promise.resolve(false);
      return App.online.rpc('sk_level_week', { p_limit: 8 }).then((d) => {
        const data = d && typeof d === 'object' && !Array.isArray(d) ? { current: d.current || null, archive: Array.isArray(d.archive) ? d.archive : [] } : null;
        write('lotw', { at: Date.now(), week: week(), data });
        const key = (x) => JSON.stringify(x && [x.current && x.current.code, (x.archive || []).map((a) => a.code)]);
        return key(data) !== key(c && c.data);
      }, (e) => { if (missing(e)) write('lotw', { at: Date.now(), week: week(), data: null, missing: Date.now() }); return false; });
    },
    /** You finished this week's level: true only the first time this week (that is when the bonus counts). */
    claim(code) {
      const cur = lotw.current();
      if (!cur || cur.code !== code) return false;
      const got = P.get('lotw', null) || {};
      if (got[cur.week]) return false;
      P.set('lotw', Object.assign({}, got, { [cur.week]: code }));
      return true;
    },
    /** Finished this week's level already (in this profile). */
    done: () => { const cur = lotw.current(); return !!(cur && (P.get('lotw', null) || {})[cur.week]); },
  };

  App.votes = Object.assign(votes, { lotw, TAGS });

  /* ---------- pieces of screen ---------- */
  /** "Did you like it?" with a thumbs up and a thumbs down (a second tap takes the vote back). Once you voted, each
      button shows the share of players that chose it ("87%" and "13%"), also below MIN_VOTES votes. For the end
      screen of a round and the game's settings. */
  let gvN = 0;
  S.gameVote = function (game, opts) {
    if (!votes.available()) return null;
    const qid = 'gv-q-' + ++gvN;
    const btn = (v, ic) => {
      const pct = h('span', { class: 'gv-pct' });
      const b = h('button', { type: 'button', class: 'gv-btn ' + (v > 0 ? 'up' : 'down'),
        onclick: () => { votes.set(game.id, votes.mine(game.id) === v ? 0 : v).then(draw); draw(); if (App.sfx) App.sfx.tap(); } }, icon(ic), pct);
      b.pct = pct;
      return b;
    };
    const up = btn(1, 'thumbUp'), down = btn(-1, 'thumbDown');
    function draw() {
      const m = votes.mine(game.id), p = m ? votes.shares(game.id) : null;
      const upPct = p ? p.up : null, downPct = p ? p.down : null;
      [[up, 1, T('I like it', 'Vind ik leuk'), upPct], [down, -1, T("I don't like it", 'Vind ik niet leuk'), downPct]].forEach(([b, v, label, pct]) => {
        const shown = pct == null ? '' : pct + '%';
        b.setAttribute('aria-pressed', String(m === v));
        b.setAttribute('aria-label', shown ? label + ' · ' + shown : label);
        b.title = label;
        b.pct.textContent = shown;
        b.classList.toggle('with-pct', !!shown);
      });
    }
    draw();
    return h('div', { class: 'gv' + (opts && opts.compact ? ' compact' : ''), role: 'group', 'aria-labelledby': qid },
      h('span', { class: 'gv-q', id: qid }, T(`Did you like ${game.name}?`, `Vond je ${game.name} leuk?`)),
      h('span', { class: 'gv-btns' }, up, down));
  };
  /** A small "👍 80% 👎 20%" for a game card on the home screen, from the first vote on. */
  S.gameVoteMini = function (game) {
    const p = configured() ? votes.shares(game.id) : null;
    if (!p) return null;
    const label = T(`${p.up}% like it, ${p.down}% don't`, `${p.up}% vindt het leuk, ${p.down}% niet`);
    return h('span', { class: 'gv-mini', title: label, role: 'img', 'aria-label': label },
      h('span', { class: 'gv-n up' }, icon('thumbUp'), p.up + '%'), h('span', { class: 'gv-n down' }, icon('thumbDown'), p.down + '%'));
  };

  /** Five stars as a radio group: arrows move (and choose), Home and End jump. onChange(stars) on every choice. */
  S.starRating = function (value, onChange, label) {
    let cur = value || 0;
    const el = h('div', { class: 'stars', role: 'radiogroup', 'aria-label': label });
    const pick = (n, focus) => { cur = n; sync(); if (focus) btns[n - 1].focus(); onChange(n); };
    const btns = [1, 2, 3, 4, 5].map((n) => h('button', { type: 'button', role: 'radio', class: 'star', 'aria-label': n === 1 ? T('1 star', '1 ster') : T(`${n} stars`, `${n} sterren`),
      onclick: () => pick(n),
      onkeydown: (e) => {
        const to = { ArrowRight: cur + 1, ArrowUp: cur + 1, ArrowLeft: cur - 1, ArrowDown: cur - 1, Home: 1, End: 5 }[e.key];
        if (to == null) return;
        e.preventDefault();
        pick(Math.max(1, Math.min(5, to || 1)), true);
      } }, icon('starFill')));
    function sync() {
      btns.forEach((b, i) => {
        b.classList.toggle('on', i < cur);
        b.setAttribute('aria-checked', String(i + 1 === cur));
        b.tabIndex = (cur ? i + 1 === cur : i === 0) ? 0 : -1;
      });
    }
    el.set = (n) => { cur = n || 0; sync(); };
    sync();
    el.append(...btns);
    return el;
  };

  /** Average stars and how many, for a creation: "★ 4.6 · 7 ratings". Null without ratings. */
  S.ratingLine = function (rating, n, cls) {
    if (!n || rating == null) return null;
    const text = String(Number(rating).toFixed(1));
    return h('span', { class: 'rt-line ' + (cls || '') }, icon('starFill'), h('b', null, text),
      h('span', null, n === 1 ? T(' · 1 rating', ' · 1 beoordeling') : T(` · ${n} ratings`, ` · ${n} beoordelingen`)));
  };

  /** Your rating of a creation: stars, up to 3 quick tags and Remove. save(stars|null, tags) returns a promise with
      the creation's new { rating, ratings, tags }; onSaved gets it. A change waits a moment, so arrowing through
      the stars sends one rating. */
  S.rateBox = function (mine, save, onSaved) {
    let stars = (mine && mine.stars) || 0, tags = ((mine && mine.tags) || []).slice(), timer = null;
    const note = h('small', { class: 'rt-note', 'aria-live': 'polite' });
    const send = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        save(stars || null, stars ? tags : []).then((r) => { note.textContent = stars ? T('Thanks for rating!', 'Bedankt voor je beoordeling!') : T('Rating removed', 'Beoordeling verwijderd'); if (onSaved) onSaved(r); })
          .catch((e) => { note.textContent = /play first/.test((e && e.message) || '') ? T('Play it first, then rate it.', 'Speel hem eerst, beoordeel hem dan.') : /too many/.test((e && e.message) || '') ? T('You rated a lot just now. Try again later.', 'Je hebt net veel beoordeeld. Probeer het later nog eens.') : T('Your rating was not saved. Check your connection.', 'Je beoordeling is niet bewaard. Controleer je verbinding.'); });
      }, 450);
    };
    const tagBtns = TAGS.map(([id, label]) => h('button', { type: 'button', class: 'rt-tag', 'aria-pressed': String(tags.includes(id)), onclick: (e) => {
      const b = e.currentTarget;
      if (tags.includes(id)) tags = tags.filter((t) => t !== id); else if (tags.length < 3) tags.push(id); else return;
      b.setAttribute('aria-pressed', String(tags.includes(id)));
      syncTags();
      if (stars) send();
    } }, label()));
    const syncTags = () => tagBtns.forEach((b, i) => { b.disabled = !stars || (tags.length >= 3 && !tags.includes(TAGS[i][0])); });
    const remove = h('button', { type: 'button', class: 'linkish rt-remove', onclick: () => { stars = 0; tags = []; starsEl.set(0); tagBtns.forEach((b) => b.setAttribute('aria-pressed', 'false')); remove.hidden = true; syncTags(); send(); } }, T('Remove my rating', 'Mijn beoordeling verwijderen'));
    const starsEl = S.starRating(stars, (n) => { stars = n; remove.hidden = false; syncTags(); send(); }, T('Your rating', 'Jouw beoordeling'));
    remove.hidden = !stars;
    syncTags();
    const box = h('div', { class: 'rt-box' },
      h('b', { class: 'rt-h' }, T('Your rating', 'Jouw beoordeling')),
      starsEl,
      h('div', { class: 'rt-tags', role: 'group', 'aria-label': T('Quick tags, up to 3', 'Snelle labels, maximaal 3') }, tagBtns),
      h('div', { class: 'rt-foot' }, note, remove));
    box.set = (m) => {
      stars = (m && m.stars) || 0; tags = ((m && m.tags) || []).slice();
      starsEl.set(stars); remove.hidden = !stars;
      tagBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(tags.includes(TAGS[i][0]))));
      syncTags();
    };
    return box;
  };
  /** The most given quick tags of a creation as small chips ("Fun 5"). */
  S.tagChips = function (counts) {
    const list = TAGS.filter(([id]) => counts && counts[id] > 0).sort((a, b) => counts[b[0]] - counts[a[0]]).slice(0, 4);
    return list.length ? h('div', { class: 'rt-chips' }, list.map(([id, label]) => h('span', { class: 'rt-chip' }, label(), h('b', null, String(counts[id]))))) : null;
  };

  /** The level of the week on the home screen: a toy card from the cached data; nothing without one. */
  S.lotwCard = function () {
    const cur = lotw.current();
    if (!cur) return null;
    const g = App.byId[cur.game], done = lotw.done();
    return h('button', { class: 'lotw-card' + (done ? ' done' : ''), onclick: () => S.go('#/c/' + cur.code) },
      S.gameIcon(g),
      h('span', { class: 'lotw-txt' },
        h('small', { class: 'lotw-kick' }, T('Level of the week', 'Level van de week')),
        h('b', null, cur.title),
        h('small', null, g.name + T(' · by ', ' · door ') + cur.author + ' · ' + (done ? T('finished', 'uitgespeeld') : T(`+${App.progress.LOTW_XP} XP bonus`, `+${App.progress.LOTW_XP} XP bonus`)))),
      icon('arrowR', 'chev'));
  };

  // its styles (css/votes.css), and what is already cached shows on the home screen right away
  if (!document.querySelector('link[data-votes]')) document.head.appendChild(h('link', { rel: 'stylesheet', href: 'css/votes.css', 'data-votes': '' }));
  function redraw() {
    const typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (!typing && !document.querySelector('.modal-bg')) S.render();
  }
  if (lotw.current() || Object.keys(totalsCache().data || {}).length) redraw();
  // fetch the totals and the level of the week a little after the start, send votes that waited, and redraw the
  // home screen when something changed (not while someone types in the search field)
  const update = () => Promise.all([votes.refresh(), lotw.refresh(), votes.flush()]).then(([a, b]) => { if (a || b) redraw(); });
  (App.ready ? App.ready : Promise.resolve()).then(() => setTimeout(update, 1500));
  window.addEventListener('online', () => votes.flush());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
})(window.App);
