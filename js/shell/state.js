/* Shell state: theme, favourites and play stats per game. */
(function (App) {
  'use strict';
  const { store } = App;
  const S = (App.shell = App.shell || {});

  S.theme = {
    current: () => document.documentElement.dataset.theme,
    apply() {
      let t = store.get('theme', 'auto');
      if (t === 'auto') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      document.documentElement.dataset.theme = t;
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', t === 'dark' ? '#131117' : '#F4ECDD'));
    },
    set(v) { store.set('theme', v); S.theme.apply(); },
    toggle() { S.theme.set(S.theme.current() === 'dark' ? 'light' : 'dark'); },
  };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => S.theme.apply());

  S.meta = {
    all: () => store.get('meta', {}),
    update(id, fn) { const m = S.meta.all(); m[id] = m[id] || { plays: 0, wins: 0 }; fn(m[id]); store.set('meta', m); },
    touch(id) { S.meta.update(id, (x) => (x.last = Date.now())); },
    played(id, win) { S.meta.update(id, (x) => { x.plays++; if (win) x.wins++; }); },
  };

  let favSetMemo = null, favQueued = false;
  function clearFavMemo() { favSetMemo = null; favQueued = false; }
  S.favs = {
    all: () => store.get('favs', []),
    has(id) {
      if (!favSetMemo) {
        favSetMemo = new Set(S.favs.all());
        if (!favQueued) { favQueued = true; queueMicrotask(clearFavMemo); }
      }
      return favSetMemo.has(id);
    },
    toggle(id) { clearFavMemo(); const f = S.favs.all(), i = f.indexOf(id); if (i >= 0) f.splice(i, 1); else f.push(id); store.set('favs', f); },
  };
})(window.App);
