/* 'You might like this too': which game to suggest on the home screen, and learning from how that went.

   Three signals, each for a game you have not played yet (c):
   1. Taste (content): every game is a vector of what it is (its category, the words in its tags weighted by how rare
      they are, alone or together, how it scores, levels, daily). Your taste is the sum of those vectors, each weighted
      by what you did with that game: a thumbs up counts heavily, a thumbs down pulls the other way, plays and
      favourites count a little (more when recent). taste(c) = cosine of your taste and c.
   2. Players like you (collaborative): the server counts, for every two games, how many players gave both a thumbs
      up (sk_game_related, server/README.md). together(c) = how strongly c goes with the games you like.
   3. Liked by everyone (popularity): c's share of thumbs up, pulled to 50% while it has few votes.
   score(c) = w · [taste, together, liked] − a penalty for days it was shown and ignored, then the day picks one of the
   five best (better scores more often), so the card changes now and then and a new game gets a chance.

   Did it work? Each suggestion is remembered with its signals. Once there is an answer it is a lesson:
   a thumbs up on the game = +1, a thumbs down = −1; without a vote after 14 days: played 3 times or more = +0.5,
   never opened = −0.5 (opened and left = no answer). Each lesson moves w a little towards the signals that predicted it
   (online logistic regression), so the mix learns per player what works. S.suggest.stats() counts the results.
   Everything stays in the profile on this device (not synced, js/core/cloud.js LOCAL); nothing is sent for this.
   Loaded while idle after the start (js/core/loader.js); the home screen shows the card once S.suggest is there. */
(function (App) {
  'use strict';
  const S = App.shell;
  const P = App.profile;
  const DAY = 864e5;
  const W0 = [1, 1, 0.3]; // taste, players like you, liked by everyone
  const LR = 0.15; // how far one lesson moves the weights
  const WAIT = 14 * DAY; // without a vote, judge a suggestion after this long
  const KEEP = 60; // suggestions remembered
  const FRESH = 6 * 3600e3; // the related games are fetched again after this long

  const today = () => new Date().toDateString();
  /** A number in [0, 1) from text: the same all day, different the next. */
  const hash01 = (k) => { let x = 2166136261; for (let i = 0; i < k.length; i++) x = Math.imul(x ^ k.charCodeAt(i), 16777619); return (x >>> 0) / 4294967296; };
  const together = (g) => !!((g.players && g.players.max >= 3) || g.multiplayer || g.surprise === false);
  // read fresh: the profile can change your votes within the same turn (a sync, another profile)
  const myVote = (id) => (App.votes ? App.votes.mine(id) : (P.get('votes', null) || {})[id] || 0);

  /* ---------- what each game is ---------- */
  let vecs = null, vecKey = '';
  function vectors(games) {
    const key = games.length + ':' + App.lang;
    if (vecs && vecKey === key) return vecs;
    const words = (g) => [...new Set(String(g.tags || '').toLowerCase().split(/[^a-z0-9à-ÿ]+/).filter((w) => w.length > 2))];
    const df = {};
    games.forEach((g) => words(g).forEach((w) => (df[w] = (df[w] || 0) + 1)));
    vecs = {};
    for (const g of games) {
      const v = {};
      v['cat:' + g.cat] = 2;
      v[together(g) ? 'mode:together' : 'mode:solo'] = 1;
      if (g.score && g.score.unit) v['score:' + g.score.unit] = 0.5;
      if (g.levels) v.levels = 0.5;
      if (g.daily) v.daily = 0.3;
      if (g.board) v.board = 1;
      // a word only a few games share says more than one many games have
      for (const w of words(g)) if (df[w] > 1) v['tag:' + w] = Math.log(games.length / df[w]);
      const n = Math.sqrt(Object.values(v).reduce((a, x) => a + x * x, 0)) || 1;
      for (const k in v) v[k] /= n;
      vecs[g.id] = v;
    }
    vecKey = key;
    return vecs;
  }
  const dot = (a, b) => { let s = 0; for (const k in a) if (b[k]) s += a[k] * b[k]; return s; };

  /* ---------- what you did ---------- */
  /** How much each game says about your taste: positive = more like this, negative = less. */
  function signals(games, meta) {
    const now = Date.now(), favs = new Set(S.favs.all()), out = {};
    for (const g of games) {
      const m = meta[g.id], v = myVote(g.id);
      let s = 0;
      if (m && (m.plays || m.last)) {
        const days = m.last ? (now - m.last) / DAY : 60;
        s += Math.min(1.5, 0.4 * Math.log2(1 + (m.plays || 1))) * (0.5 + 0.5 / (1 + days / 14));
      }
      if (favs.has(g.id)) s += 1;
      if (v === 1) s += 2;
      if (v === -1) s = -2; // a thumbs down outweighs how often you played it
      if (s) out[g.id] = s;
    }
    return out;
  }

  /* ---------- players like you (from the server) ---------- */
  // parsed once per text: a write by anyone (another tab, a test) is a new text and is read again
  let relText, relData = {};
  function clearRelMemo() { relText = undefined; }
  const read = () => { try { return JSON.parse(localStorage.getItem('playdeck-cache:related')) || null; } catch (e) { return null; } };
  const related = () => {
    let t = null;
    try { t = localStorage.getItem('playdeck-cache:related'); } catch (e) {}
    if (t !== relText) {
      relText = t;
      let c = null;
      try { c = JSON.parse(t); } catch (e) {}
      relData = (c && c.data) || {};
    }
    return relData;
  };
  function refreshRelated() {
    const c = read();
    if (!(App.online && App.online.enabled()) || (c && c.at && Date.now() - c.at < (c.missing ? DAY : FRESH))) return Promise.resolve(false);
    return App.online.rpc('sk_game_related', {}).then((d) => {
      const data = {};
      if (d && typeof d === 'object') for (const [a, m] of Object.entries(d)) {
        if (!App.byId[a] || !m || typeof m !== 'object') continue;
        for (const [b, s] of Object.entries(m)) if (App.byId[b] && +s > 0) (data[a] = data[a] || {})[b] = Math.min(1, +s);
      }
      try { localStorage.setItem('playdeck-cache:related', JSON.stringify({ at: Date.now(), data })); clearRelMemo(); } catch (e) {}
      return JSON.stringify(data) !== JSON.stringify((c && c.data) || {});
    }, (e) => {
      // an older server without the function: try again tomorrow
      if (e && (e.status === 404 || /could not find the function|does not exist/i.test(e.message || ''))) try { localStorage.setItem('playdeck-cache:related', JSON.stringify({ at: Date.now(), data: {}, missing: true })); } catch (x) {}
      return false;
    });
  }

  /* ---------- the log: what was suggested and how it went ---------- */
  const log = () => Object.assign({ w: W0.slice(), shown: {}, results: { good: 0, bad: 0, none: 0 } }, P.get('suggest', null) || {});
  const save = (l) => P.set('suggest', l);
  /** One lesson: move the weights towards the signals that predicted y (+1 good, −1 bad). */
  function learn(l, x, y) {
    const z = l.w.reduce((a, w, i) => a + w * x[i], 0);
    const p = Math.tanh(z); // the prediction, in (−1, 1)
    l.w = l.w.map((w, i) => Math.max(0.05, Math.min(3, w + LR * (y - p) * x[i])));
  }
  /** Turns suggestions that have an answer by now into lessons. */
  function settle(l, meta) {
    const now = Date.now();
    let changed = false;
    for (const [id, e] of Object.entries(l.shown)) {
      if (!App.byId[id]) { delete l.shown[id]; changed = true; continue; }
      const v = myVote(id), plays = ((meta[id] && meta[id].plays) || 0) - (e.plays || 0);
      let y = null;
      if (v && e.y !== v) y = v; // a vote is the clearest answer, also after an earlier guess
      else if (e.y == null && now - e.at > WAIT) y = plays >= 3 ? 0.5 : plays === 0 && !e.opened ? -0.5 : 0;
      if (y == null) continue;
      if (e.y != null && e.y !== 0) l.results[e.y > 0 ? 'good' : 'bad']--; // a vote replaces the earlier guess
      else if (e.y === 0) l.results.none--;
      if (y) learn(l, e.x, e.y != null && e.y !== 0 ? y - e.y : y); // replacing a guess: learn only the difference
      l.results[y > 0 ? 'good' : y < 0 ? 'bad' : 'none']++;
      e.y = y;
      changed = true;
    }
    // remember only the newest suggestions
    const ids = Object.keys(l.shown).sort((a, b) => l.shown[b].at - l.shown[a].at);
    if (ids.length > KEEP) { ids.slice(KEEP).forEach((id) => delete l.shown[id]); changed = true; }
    return changed;
  }

  /* ---------- the pick ---------- */
  /** All candidates with their signals and score, best first. */
  function rank(games, meta, l) {
    const V = vectors(games), sig = signals(games, meta), rel = related();
    const played = new Set(games.filter((g) => meta[g.id] && (meta[g.id].plays || meta[g.id].last)).map((g) => g.id));
    let pool = games.filter((g) => !played.has(g.id) && g.surprise !== false && myVote(g.id) !== -1);
    if (!pool.length) pool = games.filter((g) => g.surprise !== false && myVote(g.id) !== -1);
    const taste = {}, likes = Object.entries(sig).filter(([, s]) => s > 0);
    for (const [id, s] of Object.entries(sig)) for (const [k, x] of Object.entries(V[id] || {})) taste[k] = (taste[k] || 0) + s * x;
    const tn = Math.sqrt(Object.values(taste).reduce((a, x) => a + x * x, 0)) || 1;
    const likeSum = likes.reduce((a, [, s]) => a + s, 0) || 1;
    const day = today();
    return pool.map((c) => {
      const v = V[c.id] || {};
      const t = dot(taste, v) / tn;
      let co = 0, because = null, top = 0;
      for (const [id, s] of likes) {
        const r = (rel[id] && rel[id][c.id]) || 0;
        co += s * r;
        const why = s * (dot(V[id] || {}, v) + 2 * r);
        if (why > top) { top = why; because = App.byId[id]; }
      }
      co /= likeSum;
      const cnt = App.votes && App.votes.counts(c.id);
      const pop = cnt ? (cnt.up + 2) / (cnt.n + 4) - 0.5 : 0;
      const x = [t, co, pop];
      const e = l.shown[c.id];
      const ignored = e && !e.opened ? Math.max(0, (e.days || 1) - 2) : 0; // after two days on the card without a tap
      const score = l.w.reduce((a, w, i) => a + w * x[i], 0) - 0.15 * ignored + 0.02 * hash01(day + c.id);
      return { game: c, because: likes.length ? because : null, x, score };
    }).sort((a, b) => b.score - a.score);
  }

  /** How well every game fits what you play, for the order of the home shelves (js/shell/home.js): the taste and
      players-like-you signals of rank(), in the same mix, for all games (played ones too), scaled so the best fit is 1
      and anything that doesn't fit is 0. A thumbs down is -1 for that game only: unlike in rank(), it does not pull
      the taste away from its kind, or one thumbs down on a board game would sink every board game you play.
      Null without anything to go on yet. */
  function affinity(games, meta) {
    const V = vectors(games), sig = signals(games, meta), rel = related();
    const likes = Object.entries(sig).filter(([, s]) => s > 0);
    if (!likes.length) return null;
    const taste = {};
    for (const [id, s] of likes) for (const [k, x] of Object.entries(V[id] || {})) taste[k] = (taste[k] || 0) + s * x;
    const tn = Math.sqrt(Object.values(taste).reduce((a, x) => a + x * x, 0)) || 1;
    const likeSum = likes.reduce((a, [, s]) => a + s, 0) || 1;
    const w = log().w, raw = {};
    let max = 0;
    for (const g of games) {
      let co = 0;
      for (const [id, s] of likes) co += s * ((rel[id] && rel[id][g.id]) || 0);
      raw[g.id] = Math.max(0, w[0] * (dot(taste, V[g.id] || {}) / tn) + w[1] * (co / likeSum));
      if (raw[g.id] > max) max = raw[g.id];
    }
    const out = {};
    for (const g of games) out[g.id] = myVote(g.id) === -1 ? -1 : max ? raw[g.id] / max : 0;
    return out;
  }

  let cached = null;
  S.suggest = {
    affinity: (games, meta) => affinity(games || App.games, meta || S.meta.all()),
    /** Today's suggestion: { game, because } (because = the game you play that it is most like, or null). */
    pick(games, meta) {
      games = games || App.games; meta = meta || S.meta.all();
      const l = log();
      const changed = settle(l, meta);
      const list = rank(games, meta, l);
      if (!list.length) { if (changed) save(l); return null; }
      // keep the day's pick while it is still among the five best: the card doesn't jump around between renders,
      // but follows when what you played or liked changes your taste
      const day = today(), top = list.slice(0, 5);
      let p = cached && cached.day === day && top.find((r) => r.game.id === cached.id);
      if (!p) {
        // one of the five best, the better ones more often: a little exploring, steady for the day
        const best = top[0].score;
        const wts = top.map((r) => Math.exp((r.score - best) / 0.12));
        let u = hash01('pick' + day + P.active().id) * wts.reduce((a, b) => a + b, 0), i = 0;
        while (i < top.length - 1 && (u -= wts[i]) > 0) i++;
        p = top[i];
      }
      cached = { day, id: p.game.id };
      const e = l.shown[p.game.id];
      const moved = e && e.y == null && e.x.some((v, i) => Math.abs(v - p.x[i]) > 0.01);
      if (!e) l.shown[p.game.id] = { at: Date.now(), day, days: 1, x: p.x, plays: (meta[p.game.id] && meta[p.game.id].plays) || 0 };
      else if (e.y == null) {
        // the lesson is about the signals as they were the last time it was shown
        if (e.day !== day) Object.assign(e, { day, days: (e.days || 1) + 1 });
        e.x = p.x;
      }
      if (!e || e.day !== day || moved || changed) save(l);
      return { game: p.game, because: p.because };
    },
    /** The suggestion was tapped. */
    opened(id) {
      const l = log();
      if (l.shown[id] && !l.shown[id].opened) { l.shown[id].opened = Date.now(); save(l); }
    },
    /** How the suggestions went: { good, bad, none, waiting, weights }. */
    stats() {
      const l = log();
      if (settle(l, S.meta.all())) save(l);
      return Object.assign({}, l.results, { waiting: Object.values(l.shown).filter((e) => e.y == null).length, weights: l.w.slice() });
    },
    rank: (games, meta) => rank(games || App.games, meta || S.meta.all(), log()),
    refresh: refreshRelated,
  };

  /** Draws the home screen again, only while it is on screen and nobody is typing or in a dialog. */
  function redraw() {
    const typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (document.querySelector('main.home .home-side') && !typing && !document.querySelector('.modal-bg') && S.render) S.render();
  }
  // the card appears as soon as this file is in
  if (!document.querySelector('.feature.suggest')) redraw();
  // the related games a little after the start, and again when the app comes back
  const update = () => refreshRelated().then((changed) => { if (changed) redraw(); });
  (App.ready ? App.ready : Promise.resolve()).then(() => setTimeout(update, 2500));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
})(window.App);
