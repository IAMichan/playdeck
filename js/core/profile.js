/* Profiles: several players on one device (handy for families).
   All progress (records, XP, achievements) belongs to the active profile.
   With an account the list syncs between devices (js/core/cloud.js). Every player carries "updated", and a removed
   player leaves a tombstone in "profilesRemoved", so a rename on one device and a new player on another are merged
   instead of one overwriting the other. */
(function (App) {
  'use strict';
  const { store } = App;
  const T = App.T;
  const COLORS = ['#2B59FF', '#6E56CF', '#0E9F6E', '#D97706', '#E0383E', '#0891B2', '#DB2777', '#65A30D'];
  let loadingArt = null;
  const AVATARS = ['🦊', '🐼', '🦉', '🐙', '🦁', '🐸', '🐧', '🦄', '🐯', '🐨', '🐳', '🦖', '🐝', '🐢', '🦜', '🐺'];

  function list() {
    let p = store.get('profiles', null);
    if (!p || !p.length) {
      p = [{ id: 'p1', name: T('Player', 'Speler'), avatar: AVATARS[0], color: COLORS[0], created: Date.now() }];
      store.set('profiles', p);
      store.set('activeProfile', 'p1');
    }
    return p;
  }

  /** Merge two player lists: per player the newest version wins, removed players stay removed. */
  function merge(local, remote, removed) {
    const gone = removed || {}, byId = new Map();
    const stamp = (p) => p.updated || p.created || 0;
    [...(remote || []), ...(local || [])].forEach((p) => {
      if (!p || !p.id || (gone[p.id] && gone[p.id] >= stamp(p))) return;
      const had = byId.get(p.id);
      if (!had || stamp(p) >= stamp(had)) byId.set(p.id, p);
    });
    // keep the order of the local list, new players from elsewhere at the end
    const order = (local || []).map((p) => p && p.id);
    return [...byId.values()].sort((a, b) => {
      const ia = order.indexOf(a.id), ib = order.indexOf(b.id);
      return (ia < 0 ? 1e9 + (a.created || 0) : ia) - (ib < 0 ? 1e9 + (b.created || 0) : ib);
    });
  }

  let activeCache = null, activeQueued = false;
  function clearActiveCache() { activeCache = null; activeQueued = false; }
  function getActive() {
    if (activeCache) return activeCache;
    const l = list(), id = store.get('activeProfile', l[0].id);
    activeCache = l.find((x) => x.id === id) || l[0];
    if (!activeQueued) { activeQueued = true; queueMicrotask(clearActiveCache); }
    return activeCache;
  }

  App.profile = {
    merge,
    COLORS, AVATARS,
    list,
    active: getActive,
    setActive(id) { clearActiveCache(); store.set('activeProfile', id); if (App.online) App.online.catchUp(); App.profile.paint(); },
    /** Sticker book reward (js/core/collection.js, loaded later) of the active profile: 'theme' or 'frame', or null.
        Read here, at the start, so the app colour and the avatar frame are there before the first paint. */
    look(kind) { const id = store.get('activeProfile', null), d = id && store.get('p:' + id + ':stickers', null); return (d && d[kind]) || null; },
    /** The app colour: <html data-accent> (css/shell.css). */
    paint() { const t = App.profile.look('theme'), el = document.documentElement; if (t) el.dataset.accent = t; else delete el.dataset.accent; },
    /** Adds the chosen avatar frame (.fr-<id>, css/shell.css) to an avatar element. */
    framed(el) { const f = App.profile.look('frame'); if (f) el.classList.add('fr-' + f); return el; },
    /** Key within the active profile. */
    key(k) { return 'p:' + getActive().id + ':' + k; },
    get(k, d) { return store.get(App.profile.key(k), d); },
    set(k, v) { store.set(App.profile.key(k), v); },
    /** Reads a key of any profile on this device (for the family leaderboard). */
    getFor(id, k, d) { return store.get('p:' + id + ':' + k, d); },
    update(id, patch) { clearActiveCache(); const l = list(); const p = l.find((x) => x.id === id); if (p) Object.assign(p, patch, { updated: Date.now() }); store.set('profiles', l); return p; },
    add(name, avatar, color) {
      clearActiveCache();
      const l = list();
      let id = 'p' + Date.now().toString(36);
      while (l.some((x) => x.id === id)) id += 'x'; // two profiles in the same millisecond must not share their progress
      const p = { id, name: (name || T('Player', 'Speler')).slice(0, 20), avatar: avatar || AVATARS[l.length % AVATARS.length], color: color || COLORS[l.length % COLORS.length], created: Date.now(), updated: Date.now() };
      l.push(p); store.set('profiles', l);
      return p;
    },
    remove(id) {
      clearActiveCache();
      const l = list().filter((x) => x.id !== id);
      if (!l.length) return;
      store.set('profilesRemoved', Object.assign({}, store.get('profilesRemoved', {}), { [id]: Date.now() }));
      store.set('profiles', l);
      store.keys('p:' + id + ':').forEach((k) => store.del(k));
      if (store.get('activeProfile') === id) store.set('activeProfile', l[0].id);
    },
    /** Avatar element: the drawn animal (js/core/avatars.js) in a coloured circle. p is a profile, any { avatar, color }
        (another player, without a colour of their own) or just the avatar emoji. Unknown emoji stay text.
        Before the drawings have loaded (see loadArt) it shows the emoji, marked so loadArt can swap it. */
    avatar(p, size) {
      p = p == null ? App.profile.active() : typeof p === 'string' ? { avatar: p } : p;
      const z = size || 32, art = App.avatarArt ? App.avatarArt(p.avatar) : '';
      return App.h('span', { class: 'avatar' + (art ? ' drawn' : ''), 'aria-hidden': 'true', 'data-av': !art && !App.avatarArt && p.avatar ? p.avatar : null,
        style: { background: p.color || 'var(--surface-3)', width: z + 'px', height: z + 'px', fontSize: Math.round(z * 0.55) + 'px' } },
        art ? App.svg(art, null, '0 0 48 48') : p.avatar || '');
    },
    /** Loads the drawings (js/core/avatars.js) after the first screen, so they don't slow down the start, and swaps
        the emoji shown until then. Once; a failed load (offline before it was cached) keeps the emoji. */
    loadArt() {
      if (App.avatarArt || loadingArt) return loadingArt;
      loadingArt = new Promise((resolve) => {
        const s = document.createElement('script');
        s.src = 'js/core/avatars.js';
        s.onload = () => {
          document.querySelectorAll('.avatar[data-av]').forEach((el) => {
            const art = App.avatarArt(el.dataset.av);
            el.removeAttribute('data-av');
            if (art) { el.classList.add('drawn'); el.replaceChildren(App.svg(art, null, '0 0 48 48')); }
          });
          resolve(true);
        };
        s.onerror = () => { s.remove(); loadingArt = null; resolve(false); };
        document.head.appendChild(s);
      });
      return loadingArt;
    },
    /** Just the drawing of an avatar (an <svg class="av-art"> that fills its box), for games that draw their own
        circle; an emoji without a drawing comes back as itself, no avatar as ''. */
    art(av) {
      const art = av && App.avatarArt ? App.avatarArt(av) : '';
      return art ? App.svg(art, 'av-art', '0 0 48 48') : av || '';
    },
    /** A small avatar and a name side by side, for inside a line of text. */
    who(p, size) {
      return App.h('span', { class: 'av-who' }, App.profile.avatar(p && (p.avatar || p.color) ? p : (p && p.avatar) || '', size || 20), App.h('span', null, (p && p.name) || ''));
    },
  };

  /** Per-game storage within the active profile: App.records(gameId).get('best:normal'). */
  App.records = (gameId) => ({
    get: (k, d) => App.profile.get('g:' + gameId + ':' + k, d),
    set: (k, v) => App.profile.set('g:' + gameId + ':' + k, v),
    del: (k) => store.del(App.profile.key('g:' + gameId + ':' + k)),
  });
  App.profile.paint();
  store.ready.then(App.profile.paint);
})(window.App);
